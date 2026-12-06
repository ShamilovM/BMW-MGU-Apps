'use strict';

var providers = require('../apps/drivemedia/providers');
var browserPlatform = require('../apps/drivemedia/browser-platform');
var mediaSources = require('../apps/drivemedia/media-sources');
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

test('all provider tiles point to full websites in the shared browser', function () {
    var expected = {
        youtube: 'https://www.youtube.com/',
        rutube: 'https://rutube.ru/',
        vkvideo: 'https://vkvideo.ru/',
        msx: 'https://msx.benzac.de/',
        zona: 'https://w1.zona.im/'
    };
    providers.PROVIDERS.forEach(function (provider) {
        equal(provider.mode, 'shared-browser');
        equal(provider.home, expected[provider.id]);
        equal(provider.routes[0].kind, 'top-level-browser-navigation');
        equal(provider.routes[0].url, expected[provider.id]);
    });
});

test('provider browsing stays pending until the shared Chromium runtime is verified', function () {
    var capability = providers.createUnverifiedCapabilityRecord('youtube');
    equal(capability.status, 'runtime-pending');
    equal(capability.mode, 'shared-browser');
    equal(capability.supportsWebsiteBrowsing, false);
    equal(capability.supportsInAppPlayback, false);
    equal(providers.isCapabilityAvailable(capability, 'supportsWebsiteBrowsing'), false);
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


test('browser address normalizer accepts HTTP and HTTPS and upgrades bare domains', function () {
    equal(browserPlatform.normalizeAddress('https://rutube.ru/'), 'https://rutube.ru/');
    equal(browserPlatform.normalizeAddress('example.com'), 'https://example.com/');
    equal(browserPlatform.normalizeAddress('http://127.0.0.1:8080/test'), 'http://127.0.0.1:8080/test');
});

test('browser address normalizer turns ordinary text into a search', function () {
    equal(browserPlatform.normalizeAddress('BMW G20 video'), 'https://www.google.com/search?q=BMW%20G20%20video');
});

test('browser address normalizer blocks executable and local schemes', function () {
    ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hi', 'vbscript:msgbox(1)'].forEach(function (url) {
        var rejected = false;
        try { browserPlatform.normalizeAddress(url); } catch (error) { rejected = error.code === 'UNSUPPORTED_SCHEME'; }
        equal(rejected, true);
    });
});

test('browser adapter opens each service through the same navigate method', function () {
    var calls = [];
    var host = {
        navigate: function (url) { calls.push(url); return Promise.resolve(url); },
        back: function () { calls.push('back'); },
        forward: function () { calls.push('forward'); },
        reload: function () { calls.push('reload'); }
    };
    var browser = browserPlatform.createBrowserHost(host);
    browser.openService('youtube');
    browser.openService('rutube');
    browser.openService('vkvideo');
    browser.openService('msx');
    browser.openService('zona');
    equal(calls.length, 5);
    equal(calls[0], 'https://www.youtube.com/');
    equal(calls[4], 'https://w1.zona.im/');
});

test('browser adapter refuses to fake a missing Chromium runtime', function () {
    var rejected = false;
    try { browserPlatform.createBrowserHost(null); } catch (error) {
        rejected = error.code === 'BROWSER_RUNTIME_UNAVAILABLE';
    }
    equal(rejected, true);
});

test('USB and phone media sources are separate read-only capabilities', function () {
    var registry = mediaSources.createSourceRegistry({});
    var sources = registry.describe();
    equal(sources.length, 2);
    equal(sources[0].id, 'usb-mass-storage');
    equal(sources[0].access, 'read-only');
    equal(sources[1].id, 'usb-phone-mtp');
    equal(sources[1].transport, 'MTP / PTP / OEM media provider');
    equal(sources[1].status, 'awaiting-mtp-adapter');
});

test('media library filters known audio and video extensions', function () {
    equal(mediaSources.classifyMedia('movie.mp4'), 'video');
    equal(mediaSources.classifyMedia('clip.avi'), 'video');
    equal(mediaSources.classifyMedia('track.mp3'), 'audio');
    equal(mediaSources.classifyMedia('movie.exe'), null);
    var normalized = mediaSources.normalizeMediaItem({
        id: 'item-1',
        name: 'movie.mp4',
        sizeBytes: 1200,
        handle: { opaque: true }
    }, 'usb-mass-storage');
    equal(normalized.mediaType, 'video');
    equal(normalized.access, 'read-only');
    equal(normalized.sourceId, 'usb-mass-storage');
});

test('USB sources fail clearly when an MGU adapter is unavailable', function () {
    var registry = mediaSources.createSourceRegistry({});
    return registry.scan('usb-mass-storage').then(function () {
        throw new Error('Expected USB scan to be unavailable');
    }, function (error) {
        equal(error.code, 'MEDIA_SOURCE_UNAVAILABLE');
    });
});

test('phone USB MTP reads are isolated behind their own adapter', function () {
    var calls = [];
    var adapter = {
        scanMedia: function (options) {
            calls.push(options.readOnly);
            return Promise.resolve([{ id: 'p1', name: 'phone-video.mp4', handle: 'opaque-phone-handle' }]);
        },
        openReadStream: function (handle, options) {
            calls.push(handle);
            calls.push(options.readOnly);
            return Promise.resolve({ stream: true });
        }
    };
    var registry = mediaSources.createSourceRegistry({ usbPhoneMtp: adapter });
    return registry.scan('usb-phone-mtp').then(function (items) {
        equal(items.length, 1);
        equal(items[0].sourceId, 'usb-phone-mtp');
        equal(items[0].access, 'read-only');
        return registry.open('usb-phone-mtp', items[0]);
    }).then(function (result) {
        equal(result.stream, true);
        equal(calls[0], true);
        equal(calls[1], 'opaque-phone-handle');
        equal(calls[2], true);
    });
});

test('app manifest includes the integrated browser and all five provider shortcuts', function () {
    var names = appManifest.screens[0].items.map(function (item) { return item[1]; });
    ['BTN_BROWSER', 'BTN_YOUTUBE', 'BTN_RUTUBE', 'BTN_VKVIDEO', 'BTN_MSX', 'BTN_ZONA', 'BTN_LIBRARY'].forEach(function (name) {
        truthy(names.indexOf(name) !== -1, 'Missing home action ' + name);
    });
});

Promise.all(pending).then(function () {
    process.stdout.write('\n' + passed + ' passed, ' + failed + ' failed\n');
    if (failed > 0) process.exit(1);
});
