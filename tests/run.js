'use strict';

var providers = require('../apps/drivemedia/providers');
var providerConnectors = require('../apps/drivemedia/provider-connectors');
var settings = require('../apps/drivemedia/settings');
var safety = require('../apps/drivemedia/park-gate');
var vehicleStateModule = require('../apps/drivemedia/vehicle-state');
var appManifest = require('../apps/drivemedia/app.json');

var passed = 0;
var failed = 0;
var pending = [];

function test(name, fn) {
    try {
        var result = fn();
        if (result && typeof result.then === 'function') {
            pending.push(Promise.resolve(result).then(function () {
                passed += 1;
                process.stdout.write('PASS ' + name + '\n');
            }, function (error) {
                failed += 1;
                process.stderr.write('FAIL ' + name + ': ' + (error && error.stack || error) + '\n');
            }));
        } else {
            passed += 1;
            process.stdout.write('PASS ' + name + '\n');
        }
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

test('provider registry records official candidate routes but keeps them unverified', function () {
    providers.PROVIDERS.forEach(function (provider) {
        truthy(provider.routes && provider.routes.length > 0, 'No route documented for ' + provider.id);
        var capability = providers.createUnverifiedCapabilityRecord(provider.id);
        equal(capability.status, 'unverified');
        capability.routes.forEach(function (route) {
            equal(route.status, 'not-tested-on-target-mgu');
        });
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
        20000,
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


test('vehicle signal enums are decoded conservatively', function () {
    equal(vehicleStateModule.stageFromGearbox({ statusActualStageDrive: 1 }), 'P');
    equal(vehicleStateModule.stageFromGearbox({ statusActualStageDrive: 4 }), 'D');
    equal(vehicleStateModule.stageFromSelection({ statusGearSelectionDrive: 3 }), 'P');
    equal(vehicleStateModule.stageFromSelection({ statusGearSelectionDrive: 4 }), 'NP');
    equal(vehicleStateModule.stageFromSelection({ statusGearSelectionDrive: 7 }), 'D');
});

test('vehicle snapshot requires a fresh speed and positive Park confirmation', function () {
    var now = 100000;
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return now; } });
    adapter.recordSpeed({ speedVehicleCentreOfGravity: 0 });
    adapter.recordGearbox({ statusActualStageDrive: 1 });
    var snapshot = adapter.snapshot();
    equal(snapshot.speedKph, 0);
    equal(snapshot.gear, 'P');
    equal(snapshot.signalFresh, true);
    equal(safety.evaluateVideoAccess('cluster-middle', snapshot, now, { oemSupportedDisplayRoute: true }).allowed, true);
});

test('ambiguous selector data fails closed even when another signal says Park', function () {
    var now = 100000;
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return now; } });
    adapter.recordSpeed({ speedVehicleCentreOfGravity: 0 });
    adapter.recordGearbox({ statusActualStageDrive: 1 });
    adapter.recordSelection({ statusGearSelectionDrive: 4 });
    equal(adapter.snapshot().gear, 'NOT_CONFIRMED_P');
    equal(safety.evaluateVideoAccess('cluster-middle', adapter.snapshot(), now, { oemSupportedDisplayRoute: true }).allowed, false);
});

test('invalid and stale speed samples fail closed', function () {
    var now = 100000;
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return now; } });
    adapter.recordSpeed({ speedVehicleCentreOfGravity: 65535 });
    adapter.recordGearbox({ statusActualStageDrive: 1 });
    equal(adapter.snapshot().speedKph, null);
    adapter.recordSpeed({ speedVehicleCentreOfGravity: 0 });
    now += 10001;
    equal(adapter.snapshot().signalFresh, false);
});

test('app manifest provider actions and settings match core models', function () {
    var names = appManifest.screens[0].items.map(function (item) { return item[1]; });
    ['BTN_YOUTUBE', 'BTN_RUTUBE', 'BTN_VKVIDEO', 'BTN_MSX', 'BTN_ZONA'].forEach(function (name) {
        truthy(names.indexOf(name) !== -1, 'Missing home action ' + name);
    });
    var keys = appManifest.settings.map(function (item) { return item.key; });
    Object.keys(settings.DEFAULT_SETTINGS).filter(function (key) { return key !== 'schemaVersion'; }).forEach(function (key) {
        truthy(keys.indexOf(key) !== -1, 'Missing setting ' + key);
    });
    equal(keys.indexOf('allowVideoWhileDriving'), -1);
});


test('vehicle-state adapter emits state transitions to subscribers', function () {
    var now = 100000;
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return now; } });
    var reasons = [];
    var unsubscribe = adapter.onChange(function (snapshot) { reasons.push(snapshot.reason); }, false);
    adapter.recordSpeed({ speedVehicleCentreOfGravity: 0 });
    adapter.recordGearbox({ statusActualStageDrive: 1 });
    truthy(reasons.indexOf('selector-missing-or-stale') !== -1);
    truthy(reasons.indexOf('fresh-vehicle-state') !== -1);
    unsubscribe();
});


test('vehicle signal adapter subscribes to BMW fields and shuts down cleanly', function () {
    var now = 100000;
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return now; } });
    var shutdowns = 0;
    var signalCalls = [];
    var signals = {
        watch: function (iface, instance, handlers, log, options) {
            signalCalls.push({ iface: iface, instance: instance, pollMs: options && options.pollMs });
            if (iface === 'de.bmw.infotainment.vehicle.Vehicle2') {
                handlers.statusCarSpeed2({ speedVehicleCentreOfGravity: 0 });
            } else {
                handlers.statusGearboxDrive({ statusActualStageDrive: 1 });
                handlers.DataPowerTrain2({ statusGearSelectionDrive: 3 });
            }
            return Promise.resolve({
                available: true,
                shutdown: function () { shutdowns += 1; return Promise.resolve(); }
            });
        }
    };
    return adapter.start(signals).then(function () {
        equal(signalCalls.length, 2);
        equal(signalCalls[0].pollMs, 2000);
        equal(adapter.snapshot().gear, 'P');
        equal(adapter.snapshot().speedKph, 0);
        return adapter.stop();
    }).then(function () {
        equal(shutdowns, 2);
    });
});

test('missing vehicle signal API does not keep a watchdog timer alive', function () {
    var adapter = vehicleStateModule.createVehicleState({ now: function () { return 100000; } });
    return adapter.start(null, { warn: function () {} }).then(function () {
        equal(adapter.snapshot().signalFresh, false);
        return adapter.stop();
    });
});


test('YouTube official embed route accepts standard video URLs and IDs', function () {
    var fromWatch = providerConnectors.buildEmbed('youtube', 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=9');
    var fromShort = providerConnectors.buildEmbed('youtube', 'https://youtu.be/M7lc1UVf-VE');
    equal(fromWatch.url, 'https://www.youtube.com/embed/M7lc1UVf-VE?playsinline=1&enablejsapi=1');
    equal(fromShort.videoId, 'M7lc1UVf-VE');
});

test('YouTube connector rejects non-provider domains', function () {
    var rejected = false;
    try {
        providerConnectors.buildEmbed('youtube', 'https://notyoutube.example/M7lc1UVf-VE');
    } catch (error) {
        rejected = true;
    }
    equal(rejected, true);
});

test('RUTUBE embed route preserves official link-only access key', function () {
    var result = providerConnectors.buildEmbed(
        'rutube',
        'https://rutube.ru/video/caafe83ff1c6ed38d394635b83ece578/?p=IBgzQQrKH4qB1bqm_91x7Q'
    );
    equal(result.url, 'https://rutube.ru/play/embed/caafe83ff1c6ed38d394635b83ece578/?p=IBgzQQrKH4qB1bqm_91x7Q');
});

test('VK Video connector accepts official iframe source and preserves hash', function () {
    var result = providerConnectors.buildEmbed(
        'vkvideo',
        '<iframe src="https://vkvideo.ru/video_ext.php?oid=-139157852&amp;id=456239750&amp;hash=d79c769f2d5d3f53&amp;hd=3"></iframe>'
    );
    equal(result.url, 'https://vkvideo.ru/video_ext.php?oid=-139157852&id=456239750&hash=d79c769f2d5d3f53&hd=3');
});

test('VK Video connector accepts public video links without inventing a hash', function () {
    var result = providerConnectors.buildEmbed('vkvideo', 'https://vkvideo.ru/video-139157852_456239750');
    equal(result.url, 'https://vkvideo.ru/video_ext.php?oid=-139157852&id=456239750');
    truthy(result.note);
});

test('MSX and ZONA expose official app hand-off instructions, not fake native playback', function () {
    var msx = providerConnectors.getLaunchInfo('msx');
    var zona = providerConnectors.getLaunchInfo('zona');
    equal(msx.mode, 'separate-application');
    equal(zona.mode, 'official-web-or-msx');
    equal(zona.msxStartParameter, 'm.zona.ms');
});

test('provider connector rejects unsupported unified-player services', function () {
    var rejected = false;
    try {
        providerConnectors.buildEmbed('msx', 'https://msx.benzac.de');
    } catch (error) {
        rejected = true;
    }
    equal(rejected, true);
});

Promise.all(pending).then(function () {
    process.stdout.write('\n' + passed + ' passed, ' + failed + ' failed\n');
    if (failed > 0) process.exit(1);
});
