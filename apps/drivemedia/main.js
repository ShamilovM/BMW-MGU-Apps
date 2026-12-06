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
var safety = require('./park-gate');

function textOr(value, fallback) {
    return value === undefined || value === null ? fallback : String(value);
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var log = ctx.log || { info: function () {}, warn: function () {}, error: function () {} };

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
            var message = provider.name + ': integration is not yet verified on this MGU firmware.';
            if (capability && capability.supportsExternalLaunch !== true) {
                message += ' Service launch and in-app playback are disabled until a supported route is confirmed.';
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
            var result = safety.evaluateVideoAccess('cluster-middle', null, Date.now(), {});
            return showStatus(
                'Display safety',
                'Driver-visible video is parked-only. Cluster output requires confirmed P, fresh speed data and an OEM-supported display route. Current state: ' + result.reason + '.'
            );
        });

        ui.onClick('BTN_SETTINGS', function () {
            return ui.open('SETTINGS');
        });

        ui.onClick('BTN_BACK', function () {
            return ui.open('MAIN');
        });

        log.info('DriveMedia shell started; provider integrations remain unverified.');
        await ui.open('MAIN');
    }
});
