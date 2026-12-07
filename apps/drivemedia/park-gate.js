'use strict';

var DRIVER_VISIBLE_TARGETS = ['mgu', 'cluster-middle', 'cluster-full'];
var MAX_SIGNAL_AGE_MS = 10000;
var MAX_STATIONARY_SPEED_KPH = 1;

function evaluateVideoAccess(target, vehicleState, now, routeCapabilities) {
    var caps = routeCapabilities || {};
    var state = vehicleState || {};
    var currentTime = typeof now === 'number' ? now : Date.now();

    if (DRIVER_VISIBLE_TARGETS.indexOf(target) === -1) {
        if (target === 'passenger-display' && caps.separatePassengerDisplayVerified === true &&
            caps.notVisibleToDriver === true) {
            return { allowed: true, reason: 'verified-passenger-display' };
        }
        return { allowed: false, reason: 'display-route-not-verified' };
    }

    if (caps.oemSupportedDisplayRoute !== true) {
        return { allowed: false, reason: 'oem-display-route-not-verified' };
    }
    if (state.signalFresh === false || typeof state.timestamp !== 'number' ||
        currentTime - state.timestamp > MAX_SIGNAL_AGE_MS || currentTime < state.timestamp) {
        return { allowed: false, reason: 'vehicle-state-missing-or-stale' };
    }
    if (state.gear !== 'P') {
        return { allowed: false, reason: 'selector-not-in-park' };
    }
    if (typeof state.speedKph !== 'number' || !isFinite(state.speedKph) ||
        state.speedKph < 0 || state.speedKph >= MAX_STATIONARY_SPEED_KPH) {
        return { allowed: false, reason: 'vehicle-not-confirmed-stationary' };
    }

    return { allowed: true, reason: 'parked-and-oem-route-verified' };
}

function motionAction(preference, providerCapabilities) {
    var caps = providerCapabilities || {};
    if (preference === 'audio-only' && caps.supportsAudioOnly === true &&
        caps.canSuppressVideoImage === true) {
        return 'audio-only';
    }
    return 'pause';
}

module.exports = {
    DRIVER_VISIBLE_TARGETS: DRIVER_VISIBLE_TARGETS,
    MAX_SIGNAL_AGE_MS: MAX_SIGNAL_AGE_MS,
    evaluateVideoAccess: evaluateVideoAccess,
    motionAction: motionAction
};
