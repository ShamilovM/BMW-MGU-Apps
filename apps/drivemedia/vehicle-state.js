'use strict';

/*
 * Read-only BMW vehicle state adapter for the parked-only video gate.
 * Signal names, enums and speed scaling follow the public MGU App Kit examples.
 * This module never writes to the vehicle.
 */
var SPEED_FACTOR_KPH = 0.015625;
var INVALID_SPEED_RAW = 65535;
var MAX_KMH = 1;
var STALE_MS = 10000;
var POLL_MS = 2000;

function stageFromGearbox(value) {
    var raw = value && value.statusActualStageDrive;
    if (raw === 1 || raw === 'P') return 'P';
    if (raw === 2 || raw === 'R') return 'R';
    if (raw === 3 || raw === 'N') return 'N';
    if (raw === 4 || raw === 'D') return 'D';
    return raw === undefined || raw === null ? null : 'UNKNOWN';
}

function stageFromSelection(value) {
    var raw = value && value.statusGearSelectionDrive;
    if (raw === 3 || raw === 'P') return 'P';
    if (raw === 2 || raw === 'R') return 'R';
    if (raw === 1 || raw === 'N') return 'N';
    if (raw === 4 || raw === 'NP') return 'NP';
    if (typeof raw === 'number' && raw >= 5 && raw <= 13) return 'D';
    if (typeof raw === 'string' && /^_[1-9]$/.test(raw)) return 'D';
    return raw === undefined || raw === null ? null : 'UNKNOWN';
}

function createVehicleState(options) {
    var now = options && options.now ? options.now : Date.now;
    var state = {
        speedKph: null,
        speedAt: 0,
        gearboxStage: null,
        gearboxAt: 0,
        selectionStage: null,
        selectionAt: 0,
        subscriptions: [],
        listeners: [],
        watchdog: null,
        lastEmission: '',
        started: false,
        errors: []
    };

    function recordSpeed(value) {
        var raw = value && value.speedVehicleCentreOfGravity;
        if (typeof raw !== 'number' || !isFinite(raw) || raw === INVALID_SPEED_RAW || raw < 0) return;
        var kph = raw * SPEED_FACTOR_KPH;
        if (!isFinite(kph) || kph < 0 || kph > 400) return;
        state.speedKph = kph;
        state.speedAt = now();
        notify();
    }

    function recordGearbox(value) {
        var stage = stageFromGearbox(value);
        if (stage === null) return;
        state.gearboxStage = stage;
        state.gearboxAt = now();
        notify();
    }

    function recordSelection(value) {
        var stage = stageFromSelection(value);
        if (stage === null) return;
        state.selectionStage = stage;
        state.selectionAt = now();
        notify();
    }

    function fresh(timestamp, current) {
        return timestamp > 0 && current >= timestamp && current - timestamp <= STALE_MS;
    }

    function snapshot(at) {
        var current = typeof at === 'number' ? at : now();
        var speedFresh = fresh(state.speedAt, current);
        var gearboxFresh = fresh(state.gearboxAt, current);
        var selectionFresh = fresh(state.selectionAt, current);
        var stages = [];

        if (gearboxFresh) stages.push(state.gearboxStage);
        if (selectionFresh) stages.push(state.selectionStage);

        var gear = null;
        if (stages.length) {
            gear = stages.every(function (stage) { return stage === 'P'; }) ? 'P' : 'NOT_CONFIRMED_P';
        }

        var selectorTimestamps = [];
        if (gearboxFresh) selectorTimestamps.push(state.gearboxAt);
        if (selectionFresh) selectorTimestamps.push(state.selectionAt);
        var timestamps = [];
        if (speedFresh) timestamps.push(state.speedAt);
        if (selectorTimestamps.length) timestamps.push(Math.min.apply(Math, selectorTimestamps));

        return {
            speedKph: speedFresh ? state.speedKph : null,
            speedTimestamp: speedFresh ? state.speedAt : null,
            gear: gear,
            gearTimestamp: selectorTimestamps.length ? Math.min.apply(Math, selectorTimestamps) : null,
            timestamp: timestamps.length ? Math.min.apply(Math, timestamps) : null,
            signalFresh: speedFresh && stages.length > 0,
            reason: !speedFresh ? 'speed-missing-or-stale' :
                !stages.length ? 'selector-missing-or-stale' :
                gear !== 'P' ? 'selector-not-confirmed-in-P' : 'fresh-vehicle-state'
        };
    }

    function notify() {
        var current = snapshot();
        var signature = JSON.stringify({
            speedKph: current.speedKph,
            gear: current.gear,
            signalFresh: current.signalFresh,
            reason: current.reason
        });
        if (signature === state.lastEmission) return;
        state.lastEmission = signature;
        state.listeners.slice().forEach(function (listener) {
            try { listener(current); } catch (error) { state.errors.push('listener: ' + ((error && error.message) || String(error))); }
        });
    }

    function onChange(listener, emitNow) {
        if (typeof listener !== 'function') throw new Error('Vehicle-state listener must be a function');
        state.listeners.push(listener);
        if (emitNow !== false) {
            try { listener(snapshot()); } catch (error) { state.errors.push('listener: ' + ((error && error.message) || String(error))); }
        }
        return function () {
            var index = state.listeners.indexOf(listener);
            if (index >= 0) state.listeners.splice(index, 1);
        };
    }

    function start(signals, log) {
        if (state.started) return Promise.resolve(state);
        state.started = true;
        if (!signals || typeof signals.watch !== 'function') {
            state.errors.push('Vehicle signal API is unavailable');
            if (log && log.warn) log.warn('DriveMedia vehicle-state: signal API unavailable');
            return Promise.resolve(state);
        }
        state.watchdog = setInterval(notify, 1000);

        var speedWatch = signals.watch(
            'de.bmw.infotainment.vehicle.Vehicle2',
            '1',
            { statusCarSpeed2: recordSpeed },
            log,
            { pollMs: POLL_MS }
        ).then(function (subscription) {
            state.subscriptions.push(subscription);
            if (subscription && subscription.error) state.errors.push('speed: ' + subscription.error);
        }).catch(function (error) {
            state.errors.push('speed: ' + ((error && error.message) || String(error)));
        });

        var selectorWatch = signals.watch(
            'de.bmw.infrastructure.VehicleInformation',
            '1',
            {
                statusGearboxDrive: recordGearbox,
                DataPowerTrain2: recordSelection
            },
            log,
            { pollMs: POLL_MS }
        ).then(function (subscription) {
            state.subscriptions.push(subscription);
            if (subscription && subscription.error) state.errors.push('selector: ' + subscription.error);
        }).catch(function (error) {
            state.errors.push('selector: ' + ((error && error.message) || String(error)));
        });

        return Promise.all([speedWatch, selectorWatch]).then(function () { return state; });
    }

    function stop() {
        var subscriptions = state.subscriptions.slice();
        state.subscriptions.length = 0;
        state.started = false;
        if (state.watchdog) clearInterval(state.watchdog);
        state.watchdog = null;
        state.listeners.length = 0;
        return Promise.all(subscriptions.map(function (subscription) {
            return subscription && typeof subscription.shutdown === 'function' ?
                Promise.resolve(subscription.shutdown()).catch(function () {}) : Promise.resolve();
        }));
    }

    return {
        start: start,
        stop: stop,
        snapshot: snapshot,
        onChange: onChange,
        recordSpeed: recordSpeed,
        recordGearbox: recordGearbox,
        recordSelection: recordSelection,
        constants: { maxKph: MAX_KMH, staleMs: STALE_MS, pollMs: POLL_MS }
    };
}

module.exports = {
    createVehicleState: createVehicleState,
    stageFromGearbox: stageFromGearbox,
    stageFromSelection: stageFromSelection,
    constants: { speedFactorKph: SPEED_FACTOR_KPH, maxKph: MAX_KMH, staleMs: STALE_MS, pollMs: POLL_MS }
};
