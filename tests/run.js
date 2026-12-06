'use strict';

var providers = require('../apps/drivemedia/providers');
var settings = require('../apps/drivemedia/settings');
var safety = require('../apps/drivemedia/park-gate');
var vehicleStateModule = require('../apps/drivemedia/vehicle-state');
var appManifest = require('../apps/drivemedia/app.json');

var passed = 0;
var failed = 0;

function test(name, fn) {
    try {
        fn();
        passed += 1;
        process.stdout.write('PASS ' + name + '\n');
    } catch (error) {
        failed += 1;
        process.stderr.write('FAIL ' + name + ': ' + (error && error.stack || error) + '\n');
    }
}

function equal(actual, expected, message) {
    if (actual !== expected) {
        throw new Error((message || 'Values differ') + '; expected=' + expected + ', actual=' + actual);
    }
}

function truthy(value, message) {
    if (!value) throw new Error(message || 'Expected a truthy value');
}

test('all requested video providers are registered', function () {
    equal(providers.PROVIDERS.length, 5);
    ['youtube', 'rutube', 'vkvideo', 'msx', 'zona'].forEach(function (id) {
        truthy(providers.getProvider(id), 'Missing provider ' + id);
    });
});

test('provider features remain disabled until verified', function () {
    var capability = providers.createUnverifiedCapabilityRecord('youtube');
    equal(capability.status, 'unverified');
    equal(capability.supportsInAppPlayback, false);
    equal(providers.isCapabilityAvailable(capability, 'supportsInAppPlayback'), false);
});

test('settings default to Russian and safe playback values', function () {
    var value = settings.normalizeSettings({});
    equal(value.language, 'ru');
    equal(value.videoTarget, 'off');
    equal(value.motionBehavior, 'pause');
    equal(Object.prototype.hasOwnProperty.call(value, 'allowVideoWhileDriving'), false);
});

test('settings migration preserves supported legacy values', function () {
    var value = settings.normalizeSettings({ schemaVersion: 0, quality: '720p', subtitles: false });
    equal(value.videoQuality, '720p');
    equal(value.subtitleEnabled, false);
    equal(value.schemaVersion, 1);
});

test('invalid settings are reset to safe defaults', function () {
    var value = settings.normalizeSettings({ language: 'xx', videoTarget: 'anywhere', cacheMb: 9999 });
    equal(value.language, 'ru');
    equal(value.videoTarget, 'off');
    equal(value.cacheMb, 128);
});

test('settings store persists changes and reset', function () {
    var adapter = settings.createMemoryAdapter();
    var store = settings.createSettingsStore(adapter);
    store.set('theme', 'm_red');
    equal(adapter.read().theme, 'm_red');
    store.reset();
    equal(store.get('theme'), 'm_tricolour');
});

test('cluster video is blocked when gear or speed state is missing', function () {
    var result = safety.evaluateVideoAccess('cluster-middle', null, 1000, { oemSupportedDisplayRoute: true });
    equal(result.allowed, false);
    equal(result.reason, 'vehicle-state-missing-or-stale');
});

test('cluster video is blocked outside Park', function () {
    var result = safety.evaluateVideoAccess(
        'cluster-middle',
        { gear: 'D', speedKph: 0, timestamp: 1000 },
        1000,
        { oemSupportedDisplayRoute: true }
    );
    equal(result.allowed, false);
    equal(result.reason, 'selector-not-in-park');
});

test('cluster video is blocked if vehicle is moving', function () {
    var result = safety.evaluateVideoAccess(
        'cluster-middle',
        { gear: 'P', speedKph: 2, timestamp: 1000 },
        1000,
        { oemSupportedDisplayRoute: true }
    );
    equal(result.allowed, false);
    equal(result.reason, 'vehicle-not-confirmed-stationary');
});

test('cluster video is blocked for stale signals or unverified output', function () {
    var stale = safety.evaluateVideoAccess(
        'cluster-middle',
        { gear: 'P', speedKph: 0, timestamp: 1 },
        2000,
        { oemSupportedDisplayRoute: true }
    );
    equal(stale.allowed, false);
    var unverified = safety.evaluateVideoAccess(
        'cluster-middle',
        { gear: 'P', speedKph: 0, timestamp: 1000 },
        1000,
        { oemSupportedDisplayRoute: false }
    );
    equal(unverified.allowed, false);
});

test('parked cluster output requires an authorized route and fresh Park state', function () {
    var result = safety.evaluateVideoAccess(
        'cluster-middle',
        { gear: 'P', speedKph: 0, timestamp: 1000 },
        1000,
        { oemSupportedDisplayRoute: true }
    );
    equal(result.allowed, true);
});

test('audio-only motion mode requires verified image suppression', function () {
    equal(safety.motionAction('audio-only', { supportsAudioOnly: true, canSuppressVideoImage: false }), 'pause');
    equal(safety.motionAction('audio-only', { supportsAudioOnly: true, canSuppressVideoImage: true }), 'audio-only');
});

process.stdout.write('\n' + passed + ' passed, ' + failed + ' failed\n');
if (failed > 0) process.exit(1);
