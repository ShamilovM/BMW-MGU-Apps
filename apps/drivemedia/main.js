'use strict';

/*
 * DriveMedia native MGU entry point.
 *
 * The MGU App Kit supplies ./kit/mgu at build time. BMW's oap-sdk is extracted
 * locally from the owner's own head unit and is never committed to this repo.
 * Provider buttons intentionally report "not verified" until a real adapter is
 * implemented and tested on the target firmware.
 */

var mgu = require('./kit/mgu');
var providerModel = require('./providers');
var providerConnectors = require('./provider-connectors');
var safety = require('./park-gate');
var vehicleStateModule = require('./vehicle-state');

function textOr(value, fallback) {
    return value === undefined || value === null ? fallback : String(value);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var log = ctx.log || { info: function () {}, warn: function () {}, error: function () {} };
        var vehicleState = vehicleStateModule.createVehicleState();
        await vehicleState.start(ctx.signals, log);
        var lastSafetyState = '';
        vehicleState.onChange(function (snapshot) {
            var signature = [snapshot.signalFresh, snapshot.gear, snapshot.reason].join(':');
            if (signature !== lastSafetyState) {
                lastSafetyState = signature;
                log.info('vehicle safety state: ' + signature);
            }
        }, true);
        if (ctx.app && typeof ctx.app.on === 'function') {
            ctx.app.on('shutdown', function () {
                vehicleState.stop().catch(function (error) {
                    log.warn('vehicle signal shutdown: ' + ((error && error.message) || String(error)));
                });
            });
        }

        async function showStatus(title, body) {
            await ui.text('STATUS_TITLE', textOr(title, 'DriveMedia'));
            await ui.text('STATUS_BODY', textOr(body, 'No details available.'));
            await ui.open('STATUS');
        }

        function openProvider(id) {
            var provider = providerModel.getProvider(id);
            if (!provider) {
                return showStatus('Provider', 'Unknown provider.');
            }
            var capability = providerModel.createUnverifiedCapabilityRecord(id);
            var connection = providerConnectors.getLaunchInfo(id);
            var message = provider.name + ': official connection route prepared; BMW MGU browser/rendering support is not yet verified.';
            if (id === 'youtube' || id === 'rutube' || id === 'vkvideo') {
                message += ' The connector can build an official iframe URL from a video link or embed code. A browser engine with iframe, JavaScript, TLS, media codecs and provider session support is still required.';
                if (id === 'vkvideo') {
                    message += ' For restricted VK videos, use the full official embed code including its hash.';
                }
            } else if (connection && connection.mode === 'separate-application') {
                message += ' ' + connection.note + ' Launch URL: ' + connection.url;
            } else if (connection && connection.mode === 'official-web-or-msx') {
                message += ' ' + connection.note + ' Web URL: ' + connection.url;
            }
            if (capability && capability.supportsInAppPlayback !== true) {
                message += ' Built-in playback remains disabled until verified on the target firmware.';
            }
            return showStatus(provider.name, message);
        }

        providerModel.PROVIDERS.forEach(function (provider) {
            ui.onClick('BTN_' + provider.id.toUpperCase(), function () {
                return openProvider(provider.id);
            });
        });

        ui.onClick('BTN_LIBRARY', function () {
            return showStatus('Media library', 'Local storage and media-file access are not yet verified on this MGU runtime.');
        });

        ui.onClick('BTN_SAFETY', function () {
            var target = ctx.settings && ctx.settings.get('videoTarget') || 'off';
            var state = vehicleState.snapshot();
            var result = safety.evaluateVideoAccess(target, state, Date.now(), { oemSupportedDisplayRoute: false });
            var speedText = state.speedKph === null ? 'unknown' : state.speedKph.toFixed(1) + ' km/h';
            var gearText = state.gear || 'unknown';
            var message = 'Vehicle state: ' + speedText + ', selector ' + gearText + '. Gate: ' + result.reason + '.';
            message += ' Driver-visible video is always blocked while moving. Cluster output also requires a verified OEM-supported renderer; that capability is not yet enabled.';
            return showStatus('Display safety', message);
        });

        ui.onClick('BTN_BACK', function () {
            return ui.open('MAIN');
        });

        log.info('DriveMedia shell started; provider integrations remain unverified.');
        log.info('Vehicle signal adapter started; initial state: ' + JSON.stringify(vehicleState.snapshot()));
        await ui.open('MAIN');
    }
});
