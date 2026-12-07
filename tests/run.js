'use strict';

var fs = require('fs');
var EventEmitter = require('events').EventEmitter;
var path = require('path');
var providers = require('../apps/drivemedia/providers');
var providerEngineModule = require('../apps/drivemedia/provider-engine');
var msxJson = require('../apps/drivemedia/msx-json');
var mediaSources = require('../apps/drivemedia/media-sources');
var mediaSessionModule = require('../apps/drivemedia/media-session');
var mediaControllerModule = require('../apps/drivemedia/media-controller');
var ipcProtocol = require('../apps/drivemedia/ipc-protocol');
var platformProfile = require('../apps/drivemedia/platform-profile');
var providerExperience = require('../apps/drivemedia/provider-experience');
var contentModel = require('../apps/drivemedia/content-model');
var accountManagerModule = require('../apps/drivemedia/account-manager');
var rutubeShowcase = require('../apps/drivemedia/rutube-showcase');
var zonaPortal = require('../apps/drivemedia/zona-portal');
var youtubeData = require('../apps/drivemedia/youtube-data');
var youtubeAuthModule = require('../apps/drivemedia/youtube-auth');
var vkVideo = require('../apps/drivemedia/vk-video');
var providerViewModelModule = require('../apps/drivemedia/provider-view-model');
var msxRuntimeModule = require('../apps/drivemedia/msx-runtime');
var msxProviderModule = require('../apps/drivemedia/msx-provider');
var networkHttp = require('../apps/drivemedia/network-http');
var secureVaultModule = require('../apps/drivemedia/secure-vault');
var runtimeConfigModule = require('../apps/drivemedia/runtime-config');
var providerRuntimeModule = require('../apps/drivemedia/provider-runtime');
var vkAuthModule = require('../apps/drivemedia/vk-auth');
var providerPlayerSurfaceModule = require('../apps/drivemedia/provider-player-surface');
var nativeHmiModule = require('../apps/drivemedia/native-hmi');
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

test('provider view model restores the parent catalogue when navigating back from a collection', function () {
    var engine = {
        sections: function () { return Promise.resolve({ sections: [{ id: 'home', title: 'Главная', kind: 'feed' }] }); },
        home: function () { return Promise.resolve({ items: [{ id: 'pl1', title: 'Playlist', type: 'playlist' }] }); },
        collection: function () { return Promise.resolve({ page: { id: 'pl1', title: 'Playlist', items: [{ id: 'v1', title: 'Episode', type: 'video' }] } }); }
    };
    var model = providerViewModelModule.createProviderViewModel('youtube', engine);
    return model.loadSections().then(function () { return model.openSection('home'); })
        .then(function () { return model.openCollection({ id: 'pl1', type: 'playlist', title: 'Playlist' }); })
        .then(function (collection) {
            equal(collection.page.items[0].title, 'Episode');
            return model.back();
        }).then(function (restored) {
            equal(restored.screen, 'catalogue');
            equal(restored.page.items[0].title, 'Playlist');
        });
});

test('every literal UI component referenced by DriveMedia exists in the HMI manifest', function () {
    var source = fs.readFileSync(path.join(__dirname, '../apps/drivemedia/main.js'), 'utf8');
    var components = {};
    appManifest.screens.forEach(function (screen) {
        screen.items.forEach(function (item) { components[item[1]] = true; });
    });
    var missing = [];
    var pattern = /ui\.(?:onClick|text|visible|enabled|cells)\('([^']+)'/g;
    var match;
    while ((match = pattern.exec(source)) !== null) {
        var name = match[1];
        if (name === 'BTN_' || name === 'PROV_SEC_' || name === 'CAT_ITEM_' || name === 'SEARCH_KEY_') continue;
        if (!components[name]) missing.push(name);
    }
    equal(missing.length, 0, 'Unknown HMI components: ' + missing.join(', '));
});


test('runtime config allows only non-secret provider configuration', function () {
    var value = runtimeConfigModule.normalize({ youtubeApiKey: 'key', youtubeOAuthClientSecret: 'must-not-persist', accessToken: 'secret', youtubeRegionCode: 'nl', vkIdClientId: '123' });
    equal(value.youtubeApiKey, 'key'); equal(value.youtubeRegionCode, 'NL'); equal(value.vkIdClientId, '123');
    equal(value.youtubeOAuthClientSecret, undefined); equal(value.accessToken, undefined);
});

test('HTTPS provider transport rejects HTTP, credentials and unapproved hosts', function () {
    var rejected = false;
    try { networkHttp.parseHttpsUrl('http://api.vk.com/method'); } catch (error) { rejected = error.code === 'HTTPS_URL_REJECTED'; }
    equal(rejected, true); rejected = false;
    try { networkHttp.parseHttpsUrl('https://user:pass@api.vk.com/method'); } catch (error) { rejected = error.code === 'HTTPS_URL_REJECTED'; }
    equal(rejected, true); rejected = false;
    try { networkHttp.parseHttpsUrl('https://evil.example/data', ['api.vk.com']); } catch (error) { rejected = error.code === 'HTTPS_HOST_NOT_ALLOWED'; }
    equal(rejected, true);
    equal(networkHttp.parseHttpsUrl('https://api.vk.com/method', ['api.vk.com']).hostname, 'api.vk.com');
});

test('HTTPS JSON transport parses bounded JSON responses', function () {
    var calls = [];
    var fakeHttps = { request: function (options, callback) {
        var req = new EventEmitter(); req.setTimeout = function () {}; req.write = function () {};
        req.end = function () {
            process.nextTick(function () {
                calls.push(options.hostname + options.path);
                var response = new EventEmitter(); response.statusCode = 200; response.headers = {};
                callback(response); response.emit('data', Buffer.from('{"ok":true}')); response.emit('end');
            });
        };
        return req;
    } };
    var http = networkHttp.createHttpTransport({ https: fakeHttps, allowedHosts: ['api.example'] });
    return http.getJson('https://api.example/start').then(function (result) {
        equal(result.ok, true); equal(calls.length, 1); equal(calls[0], 'api.example/start');
    });
});
test('HTTPS JSON transport rejects redirects to hosts outside the allowlist', function () {
    var fakeHttps = { request: function (options, callback) {
        var req = new EventEmitter(); req.setTimeout = function () {}; req.write = function () {};
        req.end = function () {
            process.nextTick(function () {
                var response = new EventEmitter(); response.statusCode = 302;
                response.headers = { location: 'https://evil.example/steal' };
                callback(response); response.emit('end');
            });
        }; return req;
    } };
    var http = networkHttp.createHttpTransport({ https: fakeHttps, allowedHosts: ['api.example'] });
    return http.getJson('https://api.example/start').then(function () {
        throw new Error('Expected cross-host redirect rejection');
    }, function (error) { equal(error.code, 'HTTPS_HOST_NOT_ALLOWED'); });
});

test('encrypted credential vault stores ciphertext and rejects tampering', function () {
    var records = {}; var key = Buffer.alloc(32, 7);
    var vault = secureVaultModule.createEncryptedVault({
        keyProvider: { getKey: function () { return Promise.resolve(key); } },
        storage: { read: function (id) { return records[id] || null; }, write: function (id, value) { records[id] = value; }, remove: function (id) { delete records[id]; } }
    });
    return vault.set('youtube', { accessToken: 'sensitive-access-token', refreshToken: 'sensitive-refresh-token' }).then(function () {
        truthy(records.youtube);
        equal(JSON.stringify(records.youtube).indexOf('sensitive-access-token'), -1);
        return vault.get('youtube');
    }).then(function (record) {
        equal(record.accessToken, 'sensitive-access-token');
        records.youtube.ciphertext = Buffer.from('tampered').toString('base64');
        return vault.get('youtube').then(function () { throw new Error('Expected authenticated decryption failure'); }, function (error) { equal(error.code, 'VAULT_DECRYPT_FAILED'); });
    });
});

test('encrypted credential vault fails closed without a platform key provider', function () {
    var vault = secureVaultModule.createEncryptedVault({ storage: { read: function () {}, write: function () {}, remove: function () {} } });
    return vault.get('youtube').then(function () { throw new Error('Expected secure keystore requirement'); }, function (error) { equal(error.code, 'SECURE_KEYSTORE_UNAVAILABLE'); });
});

test('MSX native runtime loads portal JSON and follows nested content without browser', function () {
    var calls = [];
    var http = { getJson: function (url) {
        calls.push(url);
        if (url === 'https://portal.example/start.json') return Promise.resolve({ menu: [{ id: 'movies', title: 'Фильмы', action: 'content:https://portal.example/movies.json' }] });
        if (url === 'https://portal.example/movies.json') return Promise.resolve({ headline: 'Фильмы', pages: [{ title: 'Каталог', items: [{ id: 'film-1', title: 'Фильм один', action: 'video:https://cdn.example/film.mp4' }] }] });
        return Promise.reject(new Error('Unexpected portal URL'));
    } };
    var adapter = msxProviderModule.createMsxProviderAdapter({
        providerId: 'msx', startParameter: 'https://portal.example/start.json',
        runtimeOptions: { http: http, allowedHosts: ['portal.example', 'cdn.example'] }
    });
    return adapter.sections().then(function (result) {
        equal(result.sections.length, 1); equal(result.sections[0].title, 'Фильмы');
        return adapter.catalogue({ sectionId: 'movies' });
    }).then(function (result) {
        equal(result.page.items.length, 1); equal(result.page.items[0].title, 'Фильм один');
        return adapter.details({ id: 'film-1' });
    }).then(function (details) {
        equal(details.playable, true);
        return adapter.resolve({ id: 'film-1' });
    }).then(function (descriptor) {
        equal(descriptor.playable, true); equal(descriptor.providerId, 'msx');
        equal(descriptor.url, 'https://cdn.example/film.mp4');
        equal(calls.length, 2);
    });
});

test('MSX runtime accepts only explicitly allowed subdomains and follows inline JSON start parameters', function () {
    var root = { menu: [{ id: 'sub', title: 'Sub page', action: 'content:https://api.zona.ms/page.json' }] };
    var runtime = msxRuntimeModule.createMsxRuntime({
        allowedHosts: ['.zona.ms'],
        http: { getJson: function (url) {
            if (url === 'https://m.zona.ms' || url === 'https://m.zona.ms/') return Promise.resolve(root);
            if (url === 'https://api.zona.ms/page.json') return Promise.resolve({ headline: 'Zona page', pages: [{ title: 'List', items: [] }] });
            return Promise.reject(new Error('Unexpected URL ' + url));
        } }
    });
    return runtime.start('m.zona.ms').then(function (snapshot) {
        equal(snapshot.current.type, 'menu');
        return runtime.navigate(snapshot.current.data.items[0]);
    }).then(function (snapshot) {
        equal(snapshot.current.type, 'content');
        var inline = Buffer.from(JSON.stringify({ menu: [{ id: 'inline', title: 'Inline', action: 'content:data', data: { headline: 'Next', pages: [{ title: 'Nested', items: [] }] } }] })).toString('base64');
        return runtime.start('menu:json:' + inline);
    }).then(function (snapshot) {
        equal(snapshot.current.type, 'menu'); equal(snapshot.current.data.items[0].title, 'Inline');
    });
});

test('MSX runtime refuses arbitrary plugin execution without a native bridge', function () {
    var runtime = msxRuntimeModule.createMsxRuntime({});
    var item = { id: 'plug', title: 'Plugin', data: null, action: { type: 'player-plugin', supported: false, pluginUrl: 'https://portal.example/plugin.js' } };
    return runtime.navigate(item).then(function () { throw new Error('Expected unavailable plugin bridge'); }, function (error) { equal(error.code, 'MSX_PLUGIN_UNAVAILABLE'); });
});

test('provider runtime composes service adapters but never fabricates authentication or playback', function () {
    var runtime = providerRuntimeModule.createProviderRuntime({
        http: { getJson: function () { return Promise.resolve({ items: [] }); }, postForm: function () { return Promise.resolve({}); } },
        regionCode: '', language: 'ru'
    });
    equal(Object.keys(runtime.adapters).length, 5);
    return runtime.engine.playback('youtube', 'dQw4w9WgXcQ').then(function (result) {
        equal(result.mode, 'provider-owned-player');
        return runtime.engine.authenticate('youtube', {});
    }).then(function () {
        throw new Error('Expected account manager to require secure storage');
    }, function (error) { equal(error.code, 'SECURE_STORAGE_UNAVAILABLE'); });
});

test('VK ID OAuth authorization checks state and PKCE before exchanging tokens', function () {
    var requests = []; var auth = vkAuthModule.createVkIdAuth({
        clientId: 'vk-client', redirectUri: 'https://auth.example/vk',
        http: { postForm: function (url, body) {
            requests.push({ url: url, body: body });
            var stateMatch = /[?&]state=([^&]+)/.exec(url);
            var state = stateMatch ? decodeURIComponent(stateMatch[1]) : '';
            return Promise.resolve({ state: state, access_token: 'vk-access-secret', refresh_token: 'vk-refresh-secret', user_id: 12345, expires_in: 3600, first_name: 'Test' });
        } }
    });
    return auth.startAuth().then(function (challenge) {
        equal(challenge.mode, 'authorization-code');
        truthy(challenge.privateData.codeVerifier);
        return auth.completeAuth({ flowId: challenge.flowId, code: 'auth-code', state: 'wrong', deviceId: 'device-id', privateData: challenge.privateData })
            .then(function () { throw new Error('Expected state validation'); }, function (error) { equal(error.code, 'VK_OAUTH_STATE_MISMATCH'); })
            .then(function () { return auth.completeAuth({ flowId: challenge.flowId, code: 'auth-code', state: challenge.state, deviceId: 'device-id', privateData: challenge.privateData }); });
    }).then(function (result) {
        equal(result.state, 'authorized'); equal(result.credentials.userId, '12345');
        truthy(requests[0].url.indexOf('/oauth2/auth') >= 0);
        truthy(requests[0].url.indexOf('code_verifier=') >= 0);
        equal(requests[0].body.indexOf('vk-access-secret'), -1);
    });
});


test('platform compatibility is selected by HMI family rather than vehicle model', function () {
    var id7 = platformProfile.detectPlatform({ hmiId: 'ID7', capabilities: { nativeHmi: true, network: true, audioOutput: true, videoSurface: true, videoDecoder: true } });
    equal(id7.platformId, 'ID7'); equal(id7.installable, true); equal(id7.readyForOnlineCatalogues, true);
    equal(id7.canPlayAudio, true); equal(id7.canRenderVideo, true);
    var id8 = platformProfile.detectPlatform({ hmiId: 'ID8', capabilities: { nativeHmi: true, network: true } });
    equal(id8.recognizedPlatform, true); equal(id8.installable, false);
    var id8Ready = platformProfile.detectPlatform({ hmiId: 'ID8', resourceProfile: 'id8-rhmi', capabilities: { nativeHmi: true, network: true } });
    equal(id8Ready.installable, true); equal(id8Ready.resourceProfile, 'id8-rhmi');
    var unknown = platformProfile.detectPlatform({ hmiId: 'UNKNOWN', capabilities: { nativeHmi: true } });
    equal(unknown.installable, false);
});

test('provider experience profiles preserve each service native feature model', function () {
    equal(providerExperience.getExperience('youtube').auth.mode, 'device-code');
    truthy(providerExperience.getExperience('youtube').catalogue.indexOf('subscriptions') >= 0);
    equal(providerExperience.getExperience('rutube').playback.preserveAds, true);
    truthy(providerExperience.getExperience('rutube').catalogue.indexOf('showcases') >= 0);
    equal(providerExperience.getExperience('vkvideo').auth.mode, 'vk-id-oauth');
    equal(providerExperience.getExperience('msx').auth.mode, 'portal-managed');
    equal(providerExperience.getExperience('zona').playback.mode, 'msx-portal-action');
});

test('content model preserves rich media types and metadata', function () {
    var item = contentModel.normalizeItem({ id: 's1', type: 'series', title: 'Series', poster: 'https://img.example/poster.jpg', ageRating: '16+', genres: ['Drama'], seasonNumber: 2, year: 2024 }, 'zona');
    equal(item.providerId, 'zona'); equal(item.type, 'series'); equal(item.ageRating, '16+');
    equal(item.seasonNumber, 2); equal(item.artwork.poster, 'https://img.example/poster.jpg');
    var page = contentModel.normalizePage({ id: 'home', title: 'Home', shelves: [{ id: 'shelf', title: 'Continue', items: [{ id: 'v1', type: 'episode', title: 'Episode 1' }] }] }, 'zona');
    equal(page.shelves.length, 1); equal(page.shelves[0].items[0].type, 'episode');
});

test('content model rejects unsafe artwork and incomplete content records', function () {
    var item = contentModel.normalizeItem({ id: 'v', type: 'video', title: 'Video', thumbnail: 'http://bad.example/x' }, 'youtube');
    equal(item.artwork.landscape, ''); equal(contentModel.normalizeItem({ id: 'no-title' }, 'youtube'), null);
});

test('native HMI QR renderer accepts HTTPS authorization URLs and rejects unsafe payloads', function () {
    var rendered = [];
    var ui = { image: function (name, image) { rendered.push({ name: name, image: image }); return Promise.resolve(); } };
    var hmi = require('../apps/drivemedia/native-hmi').createNativeHmi({
        ui: ui,
        qrRenderer: function (payload, size) {
            rendered.push({ payload: payload, width: size.width, height: size.height });
            return Promise.resolve({ qrMatrix: true });
        }
    });
    return hmi.renderQr('AUTH', 'https://accounts.example/device?user=abc').then(function (ok) {
        equal(ok, true);
        equal(rendered[0].payload, 'https://accounts.example/device?user=abc');
        equal(rendered[1].name, 'AUTH_GFX');
        return hmi.renderQr('AUTH', 'javascript:alert(1)');
    }).then(function (unsafe) {
        equal(unsafe, false);
        equal(rendered.length, 2);
    });
});

test('account manager completes device-code login without exposing credentials', function () {
    var vault = accountManagerModule.createMemoryVault(); var pollCount = 0;
    var manager = accountManagerModule.createAccountManager({ youtube: {
        startAuth: function () { return { mode: 'device-code', flowId: 'flow-1', verificationUri: 'https://accounts.example/device', userCode: 'ABCD-EFGH', expiresAt: 200000, intervalSeconds: 5 }; },
        pollAuth: function () { pollCount += 1; return pollCount === 1 ? { state: 'pending' } : { state: 'authorized', credentials: { accessToken: 'secret-token', refreshToken: 'refresh-secret' }, profile: { displayName: 'Test User', accessToken: 'must-not-leak' } }; },
        profile: function () { return { displayName: 'Test User', email: 'user@example.com', accessToken: 'must-not-leak' }; }
    } }, vault, { now: function () { return 100000; } });
    return manager.start('youtube').then(function (challenge) {
        equal(challenge.mode, 'device-code'); equal(challenge.userCode, 'ABCD-EFGH');
        return manager.poll('youtube');
    }).then(function (pending) {
        equal(pending.state, 'pending'); return manager.poll('youtube');
    }).then(function (authorized) {
        equal(authorized.state, 'authorized'); equal(authorized.profile.accessToken, undefined);
        return vault.get('youtube');
    }).then(function (stored) {
        equal(stored.accessToken, 'secret-token'); return manager.status('youtube');
    }).then(function (status) {
        equal(status.state, 'signed-in'); equal(status.profile.email, 'user@example.com'); equal(status.profile.accessToken, undefined);
    });
});

test('account manager enforces auth state and refreshes and revokes securely', function () {
    var vault = accountManagerModule.createMemoryVault();
    var manager = accountManagerModule.createAccountManager({ vkvideo: {
        startAuth: function () { return { mode: 'authorization-code', flowId: 'vk-flow', state: 'expected-state', verificationUri: 'https://id.vk.com/authorize' }; },
        completeAuth: function () { return { state: 'authorized', credentials: { accessToken: 'vk-secret' }, profile: { username: 'vk-user' } }; },
        refresh: function () { return { credentials: { accessToken: 'vk-refreshed' }, profile: { username: 'vk-user' } }; },
        revoke: function () { return Promise.reject(new Error('remote revoke unavailable')); }
    } }, vault);
    return manager.start('vkvideo').then(function () {
        return manager.complete('vkvideo', { code: 'auth-code', state: 'wrong-state' }).then(function () { throw new Error('Expected state mismatch'); }, function (error) { equal(error.code, 'AUTH_STATE_MISMATCH'); });
    }).then(function () {
        return manager.complete('vkvideo', { code: 'auth-code', state: 'expected-state' });
    }).then(function (authorized) {
        equal(authorized.state, 'authorized'); return manager.refresh('vkvideo');
    }).then(function (refreshed) {
        equal(refreshed.state, 'refreshed'); return manager.signOut('vkvideo');
    }).then(function (signedOut) {
        equal(signedOut.state, 'signed-out'); return vault.get('vkvideo');
    }).then(function (record) { equal(record, null); });
});

test('account manager refuses unsupported login and missing secure storage', function () {
    var noVault = accountManagerModule.createAccountManager({});
    return noVault.start('zona').then(function () { throw new Error('Expected secure storage error'); }, function (error) { equal(error.code, 'SECURE_STORAGE_UNAVAILABLE'); })
        .then(function () {
            var manager = accountManagerModule.createAccountManager({ zona: {} }, accountManagerModule.createMemoryVault());
            return manager.start('zona').then(function () { throw new Error('Expected unsupported auth'); }, function (error) { equal(error.code, 'AUTH_UNSUPPORTED'); });
        });
});

test('RUTUBE showcase parser preserves tabs and rejects external resources', function () {
    var showcase = rutubeShowcase.normalizeShowcase({ id: 1, slug: 'demo', name: 'Demo', tabs: [{ id: 2, name: 'Films', resources: [
        { id: 3, object_id: 'tv-7', content_type: { type: 'tv' }, url: 'https://rutube.ru/api/metainfo/tv/7/video' },
        { id: 4, name: 'unsafe', url: 'https://evil.example/feed' }
    ] }] });
    equal(showcase.tabs.length, 1); equal(showcase.tabs[0].resources.length, 1);
    equal(showcase.tabs[0].resources[0].type, 'tv');
    equal(rutubeShowcase.rutubeApiUrl('http://rutube.ru/api/feeds/demo'), '');
});

test('RUTUBE adapter loads provider showcase and paginated cards', function () {
    var requests = [];
    var http = { getJson: function (url) {
        requests.push(url);
        if (url.indexOf('/api/feeds/demo') >= 0) return Promise.resolve({ slug: 'demo', name: 'Demo', tabs: [{ id: 1, name: 'Главная', resources: [{ id: 2, object_id: 'topic-1', content_type: { type: 'tag' }, url: 'https://rutube.ru/api/metainfo/tags/1/video' }] }] });
        return Promise.resolve({ next: 'https://rutube.ru/api/metainfo/tags/1/video?page=2', has_next: true, results: [{ id: '0123456789abcdef0123456789abcdef', title: 'RUTUBE test video', thumbnail_url: 'https://pic.rutube.ru/video/thumb.jpg', duration: '01:02:03', views: 100 }] });
    } };
    var adapter = rutubeShowcase.createRutubeShowcaseAdapter({ http: http, showcaseSlug: 'demo' });
    return adapter.sections({}).then(function (result) {
        equal(result.sections.length, 1); equal(result.sections[0].resources.length, 1);
        return adapter.catalogue({ resourceId: 'tag-1', resourceUrl: result.sections[0].resources[0].url, title: 'Главная' });
    }).then(function (result) {
        equal(result.page.items.length, 1); equal(result.page.items[0].title, 'RUTUBE test video');
        equal(result.page.items[0].thumbnail, 'https://pic.rutube.ru/video/thumb.jpg');
        equal(result.page.items[0].durationSeconds, 3723); equal(result.page.hasMore, true);
        truthy(requests[1].indexOf('origin__type=rtb,rst') >= 0);
    });
});

test('RUTUBE playback returns official player surface, never a raw stream', function () {
    var adapter = rutubeShowcase.createRutubeShowcaseAdapter({ http: { getJson: function () { return Promise.resolve({}); } } });
    return adapter.playback({ id: '0123456789abcdef0123456789abcdef' }).then(function (result) {
        equal(result.mode, 'provider-owned-player'); equal(result.requiresProviderPlayer, true);
        equal(result.preserveProviderAdvertising, true);
    });
});

test('ZONA tile maps to the official Media Station X portal preset', function () {
    var preset = zonaPortal.getZonaPortalPreset();
    equal(preset.providerId, 'zona'); equal(preset.runtime, 'msx-native');
    equal(preset.startParameter, 'm.zona.ms');
    equal(zonaPortal.normalizeStartParameter('m.zona.ms'), 'm.zona.ms');
    var rejected = false;
    try { zonaPortal.normalizeStartParameter('http://evil.example'); } catch (error) { rejected = true; }
    equal(rejected, true);
});

test('YouTube Data API adapter returns native search cards without pretending they are playable', function () {
    var urls = [];
    var adapter = youtubeData.createYouTubeDataAdapter({
        apiKey: 'restricted-test-key', regionCode: 'NL',
        http: { getJson: function (url, options) {
            urls.push({ url: url, options: options });
            return Promise.resolve({ nextPageToken: 'next-page', items: [{
                id: { kind: 'youtube#video', videoId: 'video-1' },
                snippet: { title: 'BMW media client', channelTitle: 'Example channel', description: 'Description', publishedAt: '2026-12-01T10:00:00Z', thumbnails: { high: { url: 'https://i.ytimg.com/vi/video-1/hq.jpg' } } }
            }] });
        } }
    });
    return adapter.search({ query: 'BMW', pageToken: 'page-1' }).then(function (result) {
        equal(result.items.length, 1); equal(result.items[0].id, 'video-1');
        equal(result.items[0].type, 'video'); equal(result.items[0].playable, false);
        equal(result.items[0].thumbnail, 'https://i.ytimg.com/vi/video-1/hq.jpg');
        equal(result.nextPage, 'next-page');
        truthy(urls[0].url.indexOf('search?') >= 0); truthy(urls[0].url.indexOf('key=restricted-test-key') >= 0);
        equal(urls[0].options.headers.Authorization, undefined);
    });
});

test('YouTube Data API adapter maps trending and video details including ISO duration', function () {
    var calls = 0;
    var adapter = youtubeData.createYouTubeDataAdapter({ apiKey: 'key', http: { getJson: function (url) {
        calls += 1;
        return Promise.resolve({ items: [{ id: 'video-2', snippet: { title: 'Popular video', channelTitle: 'Channel', description: 'Summary', publishedAt: '2026-12-01', liveBroadcastContent: 'none', thumbnails: {} }, contentDetails: { duration: 'PT1H2M3S' }, statistics: { viewCount: '12345' } }] });
    } } });
    return adapter.home({ sectionId: 'popular' }).then(function (result) {
        equal(result.items.length, 1); equal(result.items[0].title, 'Popular video');
        return adapter.details({ id: 'video-2' });
    }).then(function (details) {
        equal(details.durationSeconds, 3723); equal(details.views, 12345); equal(calls, 2);
        equal(details.playable, false);
    });
});

test('YouTube device authorization uses a phone code and keeps device secret out of HMI', function () {
    var tokenPolls = 0; var forms = [];
    var auth = youtubeAuthModule.createYouTubeDeviceAuth({
        clientId: 'public-client-id',
        getClientSecret: function () { return 'runtime-secret'; },
        now: function () { return 100000; },
        http: { postForm: function (url, body, options) {
            forms.push({ url: url, body: body, options: options });
            if (url.indexOf('/device/code') >= 0) return Promise.resolve({ device_code: 'internal-device-code', user_code: 'ABCD-EFGH', verification_url: 'https://www.google.com/device', expires_in: 1200, interval: 5 });
            if (url.indexOf('/token') >= 0) {
                tokenPolls += 1;
                return Promise.resolve(tokenPolls === 1 ? { error: 'authorization_pending' } : { access_token: 'access-secret', refresh_token: 'refresh-secret', token_type: 'Bearer', expires_in: 3600, scope: 'https://www.googleapis.com/auth/youtube.readonly' });
            }
            return Promise.resolve({});
        } }
    });
    var manager = accountManagerModule.createAccountManager({ youtube: auth }, accountManagerModule.createMemoryVault(), { now: function () { return 100000; } });
    return manager.start('youtube').then(function (challenge) {
        equal(challenge.mode, 'device-code'); equal(challenge.userCode, 'ABCD-EFGH');
        equal(challenge.verificationUri, 'https://www.google.com/device');
        equal(challenge.flowId.indexOf('internal-device-code'), -1);
        return manager.poll('youtube');
    }).then(function (pending) {
        equal(pending.state, 'pending'); return manager.poll('youtube');
    }).then(function (authorized) {
        equal(authorized.state, 'authorized');
        truthy(forms[1].body.indexOf('device_code=internal-device-code') >= 0);
        truthy(forms[1].body.indexOf('client_secret=runtime-secret') >= 0);
        return manager.signOut('youtube');
    }).then(function (result) { equal(result.state, 'signed-out'); });
});

test('YouTube auth rejects when a transport is missing or OAuth client is not configured', function () {
    var auth = youtubeAuthModule.createYouTubeDeviceAuth({ http: { postForm: function () { return Promise.resolve({}); } } });
    return auth.startAuth().then(function () { throw new Error('Expected missing client id'); }, function (error) { equal(error.code, 'YOUTUBE_OAUTH_CLIENT_MISSING'); });
});

test('VK Video adapter uses documented user-token methods over POST and normalizes safe metadata', function () {
    var requests = [];
    var adapter = vkVideo.createVkVideoAdapter({ apiVersion: '5.199', getAccessToken: function () { return 'vk-private-token'; }, http: {
        postForm: function (url, body, options) {
            requests.push({ url: url, body: body, options: options });
            return Promise.resolve({ response: { count: 1, items: [{ id: 8, owner_id: -5, title: 'VK video', description: 'Description', duration: 90, views: { count: 500 }, image: [{ url: 'https://vk.example/photo.jpg', width: 640, height: 360 }], files: { mp4_720: 'https://direct.example/stream.mp4' } }] } });
        }
    } });
    return adapter.catalogue({ collectionType: 'videos', ownerId: -5 }).then(function (result) {
        var item = result.page.items[0];
        equal(item.id, '-5_8'); equal(item.title, 'VK video'); equal(item.thumbnail, 'https://vk.example/photo.jpg');
        equal(item.playable, false); equal(item.serviceData.providerPage, 'https://vk.com/video-5_8');
        truthy(requests[0].url.indexOf('video.get') >= 0);
        truthy(requests[0].body.indexOf('access_token=vk-private-token') >= 0);
        equal(requests[0].url.indexOf('access_token'), -1);
        equal(item.serviceData.files, undefined);
    });
});

test('VK Video album listing remains a native collection rather than disappearing in video mapping', function () {
    var adapter = vkVideo.createVkVideoAdapter({ getAccessToken: function () { return 'token'; }, http: { postForm: function () {
        return Promise.resolve({ response: { count: 1, items: [{ id: 44, title: 'Travel', description: 'Album' }] } });
    } } });
    return adapter.catalogue({ collectionType: 'albums', ownerId: 7 }).then(function (result) {
        equal(result.page.items.length, 1); equal(result.page.items[0].type, 'album'); equal(result.page.items[0].title, 'Travel');
    });
});

test('provider view model loads real section lists, catalogue pages and search results', function () {
    var calls = [];
    var engine = {
        sections: function (id) { calls.push('sections:' + id); return Promise.resolve({ sections: [{ id: 'home', title: 'Главная', kind: 'feed' }, { id: 'search', title: 'Поиск', kind: 'search' }] }); },
        home: function (id, args) { calls.push('home:' + args.sectionId); return Promise.resolve({ items: [{ id: 'h1', title: 'Home item', type: 'video' }] }); },
        search: function (id, query) { calls.push('search:' + query); return Promise.resolve({ items: [{ id: 's1', title: 'Search item', type: 'video' }], nextPage: 'p2' }); }
    };
    var model = providerViewModelModule.createProviderViewModel('youtube', engine);
    return model.loadSections().then(function (result) {
        equal(result.sections.length, 2);
        return model.openSection('home');
    }).then(function (home) {
        equal(home.phase, 'ready'); equal(home.page.items[0].title, 'Home item');
        return model.search('BMW');
    }).then(function (search) {
        equal(search.screen, 'search-results'); equal(search.page.items[0].title, 'Search item');
        equal(search.hasMore, true); equal(search.nextPage, 'p2');
        truthy(calls.indexOf('home:home') >= 0); truthy(calls.indexOf('search:BMW') >= 0);
    });
});

test('native HMI has raster glyphs for every Russian alphabet character', function () {
    var alphabet = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
    Array.from(alphabet).forEach(function (character) {
        var glyph = nativeHmiModule.CYRILLIC[character];
        truthy(glyph, 'Missing Cyrillic glyph ' + character);
        equal(glyph.length, 7);
        glyph.forEach(function (row) { equal(row.length, 5); truthy(/^[01]{5}$/.test(row)); });
    });
    equal(nativeHmiModule.drawText instanceof Function, true);
});

test('provider player surface accepts only official embed URLs and blocks arbitrary navigation', function () {
    var youtube = providerPlayerSurfaceModule.validatePlayerUrl('youtube', 'https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1');
    truthy(youtube.indexOf('youtube.com/embed/') >= 0);
    var rutube = providerPlayerSurfaceModule.validatePlayerUrl('rutube', 'https://rutube.ru/play/embed/0123456789abcdef01234567');
    truthy(rutube.indexOf('rutube.ru/play/embed/') >= 0);
    var vk = providerPlayerSurfaceModule.validatePlayerUrl('vkvideo', 'https://vkvideo.ru/video_ext.php?oid=-5&id=8&hash=abc123');
    truthy(vk.indexOf('vkvideo.ru/video_ext.php') >= 0);
    var rejected = false;
    try { providerPlayerSurfaceModule.validatePlayerUrl('youtube', 'https://evil.example/embed/dQw4w9WgXcQ'); } catch (error) { rejected = error.code === 'PROVIDER_PLAYER_URL_REJECTED'; }
    equal(rejected, true);
    rejected = false;
    try { providerPlayerSurfaceModule.validatePlayerUrl('rutube', 'https://rutube.ru/watch/0123456789abcdef01234567'); } catch (error) { rejected = error.code === 'PROVIDER_PLAYER_URL_REJECTED'; }
    equal(rejected, true);
});

test('provider player surface opens inside DriveMedia without browser controls or external navigation', function () {
    var calls = [];
    var surface = providerPlayerSurfaceModule.createProviderPlayerSurface({
        getViewport: function () { return { width: 800, height: 450 }; },
        open: function (config) { calls.push(['open', config]); return Promise.resolve({ ready: true }); },
        pause: function () { calls.push(['pause']); return Promise.resolve(); },
        resume: function () { calls.push(['resume']); return Promise.resolve(); },
        stop: function () { calls.push(['stop']); return Promise.resolve(); }
    });
    return surface.open('youtube', 'https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1', { title: 'Video' })
        .then(function () {
            equal(surface.snapshot().active, true);
            var openCall = calls.filter(function (call) { return call[0] === 'open'; })[0];
            truthy(openCall);
            equal(openCall[1].nativeShell, 'DriveMedia');
            equal(openCall[1].showAddressBar, false);
            equal(openCall[1].allowExternalNavigation, false);
            equal(openCall[1].allowPopups, false);
            equal(openCall[1].allowDownloads, false);
            return surface.pause();
        }).then(function () {
            equal(surface.snapshot().paused, true); return surface.resume();
        }).then(function () {
            equal(surface.snapshot().paused, false); return surface.stop();
        }).then(function () {
            equal(surface.snapshot().active, false);
            truthy(calls.some(function (call) { return call[0] === 'stop'; }));
        });
});

test('provider player surface blocks YouTube when native viewport is too small or unknown', function () {
    var small = providerPlayerSurfaceModule.createProviderPlayerSurface({
        getViewport: function () { return { width: 180, height: 180 }; },
        open: function () { throw new Error('Must not open a too-small YouTube surface.'); }
    });
    return small.open('youtube', 'https://www.youtube.com/embed/dQw4w9WgXcQ', {}).then(function () {
        throw new Error('Expected player viewport validation failure');
    }, function (error) { equal(error.code, 'YOUTUBE_PLAYER_VIEWPORT_TOO_SMALL'); });
});

test('VK Video extracts only the official oEmbed iframe returned by video.getOembed', function () {
    var valid = '<iframe src="https://vkvideo.ru/video_ext.php?oid=-5&amp;id=8&amp;hash=abc123" width="640"></iframe>' ;
    var url = vkVideo.extractEmbedUrl(valid);
    truthy(url.indexOf('https://vkvideo.ru/video_ext.php?oid=-5&id=8&hash=abc123') === 0);
    var rejected = false;
    try { vkVideo.extractEmbedUrl('<iframe src="https://evil.example/video_ext.php?oid=-5&id=8"></iframe>'); } catch (error) { rejected = error.code === 'VK_OEMBED_PLAYER_REJECTED'; }
    equal(rejected, true);
    rejected = false;
    try { vkVideo.extractEmbedUrl('<iframe src="http://vkvideo.ru/video_ext.php?oid=-5&id=8"></iframe>'); } catch (error) { rejected = error.code === 'VK_OEMBED_PLAYER_REJECTED'; }
    equal(rejected, true);
});

test('VK Video playback uses the documented oEmbed API and does not expose a raw media URL', function () {
    var requests = [];
    var adapter = vkVideo.createVkVideoAdapter({
        getAccessToken: function () { return 'vk-token'; },
        http: { postForm: function (url, body) {
            requests.push({ url: url, body: body });
            return Promise.resolve({ response: { html: '<iframe src="https://vkvideo.ru/video_ext.php?oid=-5&amp;id=8&amp;hash=abc"></iframe>', title: 'VK title' } });
        } }
    });
    return adapter.playback({ id: '-5_8' }).then(function (result) {
        equal(result.mode, 'provider-owned-player');
        equal(result.providerId, 'vkvideo');
        equal(result.preserveProviderAdvertising, true);
        truthy(result.playerUrl.indexOf('vkvideo.ru/video_ext.php') >= 0);
        truthy(requests[0].url.indexOf('video.getOembed') >= 0);
        truthy(requests[0].body.indexOf('access_token=vk-token') >= 0);
        equal(requests[0].body.indexOf('direct.example'), -1);
    });
});

test('YouTube playback uses the official embedded player, not an extracted media URL', function () {
    var adapter = youtubeData.createYouTubeDataAdapter({ apiKey: 'key', http: { getJson: function () { return Promise.resolve({}); } } });
    return adapter.playback({ id: 'dQw4w9WgXcQ' }).then(function (result) {
        equal(result.mode, 'provider-owned-player');
        equal(result.integration, 'official-embedded-player');
        equal(result.preserveProviderAdvertising, true);
        equal(result.playerUrl, 'https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1');
    });
});

test('media controller blocks video when no verified safety policy is supplied', function () {
    var controller = mediaControllerModule.createMediaController({ adapter: { open: function () {}, play: function () {} } });
    return controller.load({ playable: true, url: 'https://cdn.example/v.mp4', mediaType: 'video' }, { title: 'Blocked' }).then(function () {
        throw new Error('Expected video safety block');
    }, function (error) { equal(error.code, 'VIDEO_BLOCKED'); });
});

test('media controller drives one shared audio session through native adapter methods', function () {
    var calls = [];
    var adapter = {
        open: function (request) { calls.push('open:' + request.mediaType); return Promise.resolve(); },
        play: function () { calls.push('play'); return Promise.resolve(); },
        pause: function () { calls.push('pause'); return Promise.resolve(); },
        seek: function (seconds) { calls.push('seek:' + seconds); return Promise.resolve(); },
        stop: function () { calls.push('stop'); return Promise.resolve(); }
    };
    var controller = mediaControllerModule.createMediaController({ adapter: adapter });
    return controller.load({ playable: true, providerId: 'local', mediaType: 'audio', url: 'https://media.example/song.mp3', durationSeconds: 180 }, { title: 'Audio file' })
        .then(function () { equal(controller.session.snapshot().state, 'playing'); return controller.pause(); })
        .then(function () { equal(controller.session.snapshot().state, 'paused'); return controller.resume(); })
        .then(function () { equal(controller.session.snapshot().state, 'playing'); return controller.seek(30); })
        .then(function () { equal(controller.session.snapshot().positionSeconds, 30); return controller.stop(); })
        .then(function () { equal(controller.session.snapshot().state, 'idle'); truthy(calls.indexOf('seek:30') >= 0); });
});

test('media session follows shared playback lifecycle', function () {
    var session = mediaSessionModule.createMediaSession({ now: function () { return 1000; } });
    var events = [];
    session.onChange(function (value) { events.push(value.reason); }, false);
    session.prepare({ playable: true, drm: false, providerId: 'rutube', mediaType: 'video', url: 'https://cdn.example/movie.m3u8', durationSeconds: 100 }, { title: 'Test video' });
    equal(session.snapshot().state, 'preparing');
    session.buffering(); session.playing(); session.pause();
    equal(session.snapshot().state, 'paused');
    session.resume(); equal(session.snapshot().state, 'buffering');
    session.playing(); session.beginSeek(45);
    equal(session.snapshot().state, 'seeking');
    session.completeSeek(true);
    equal(session.snapshot().state, 'playing'); equal(session.snapshot().positionSeconds, 45);
    session.end(); equal(session.snapshot().state, 'ended');
    truthy(events.indexOf('pause') >= 0);
});

test('media session rejects DRM and invalid transitions', function () {
    var session = mediaSessionModule.createMediaSession(); var rejected = false;
    try { session.prepare({ playable: true, drm: true, url: 'https://cdn.example/x' }); }
    catch (error) { rejected = error.code === 'INVALID_MEDIA_DESCRIPTOR'; }
    equal(rejected, true); rejected = false;
    try { session.playing(); } catch (error) { rejected = error.code === 'NO_ACTIVE_SESSION'; }
    equal(rejected, true);
});

test('media session stop clears transient stream URL and metadata', function () {
    var session = mediaSessionModule.createMediaSession();
    session.prepare({ playable: true, providerId: 'youtube', url: 'https://cdn.example/a.mp4' }, { title: 'Private title' });
    truthy(session.getPlaybackRequest().url); session.stop();
    equal(session.snapshot().state, 'idle'); equal(session.snapshot().title, ''); equal(session.snapshot().sessionId, '');
});

test('IPC JSONL protocol decodes bounded messages across chunks', function () {
    var frame = ipcProtocol.encode({ version: 1, type: 'request', id: 'r1', name: 'player.play', payload: { sessionId: 'dm-1' } });
    var decoder = ipcProtocol.createDecoder();
    equal(decoder.push(frame.slice(0, 12)).length, 0);
    var messages = decoder.push(frame.slice(12));
    equal(messages.length, 1); equal(messages[0].name, 'player.play'); equal(messages[0].payload.sessionId, 'dm-1');
});

test('IPC decoder preserves UTF-8 when a multibyte character is split across chunks', function () {
    var frame = ipcProtocol.encode({ version: 1, type: 'event', name: 'player.status', payload: { title: 'Привет, DriveMedia' } });
    var bytes = Buffer.from(frame);
    var split = bytes.indexOf(Buffer.from('р')) + 1;
    var decoder = ipcProtocol.createDecoder();
    equal(decoder.push(bytes.slice(0, split)).length, 0);
    var result = decoder.push(bytes.slice(split));
    equal(result[0].payload.title, 'Привет, DriveMedia');
});

test('IPC protocol rejects malformed envelopes and oversized frames', function () {
    var invalid = false;
    try { ipcProtocol.encode({ version: 2, type: 'request', id: 'r1', name: 'player.play' }); }
    catch (error) { invalid = error.code === 'UNSUPPORTED_VERSION'; }
    equal(invalid, true); invalid = false;
    try { ipcProtocol.createDecoder({ maxFrameBytes: 32 }).push(new Array(80).join('x')); }
    catch (error) { invalid = error.code === 'FRAME_TOO_LARGE'; }
    equal(invalid, true);
});


test('all requested video providers are registered', function () {
    equal(providers.PROVIDERS.length, 5);
    ['youtube', 'rutube', 'vkvideo', 'msx', 'zona'].forEach(function (id) {
        truthy(providers.getProvider(id), 'Missing provider ' + id);
    });
});

test('provider registry declares five native client adapters, not website launchers', function () {
    providers.PROVIDERS.forEach(function (provider) {
        truthy(provider.integration);
        truthy(provider.adapter);
        truthy(provider.notes);
    });
    equal(providers.getProvider('msx').integration, 'native-msx-json-runtime');
    equal(providers.getProvider('zona').integration, 'native-msx-portal-profile');
});

test('providers remain unverified until real native adapters pass target tests', function () {
    providers.PROVIDERS.forEach(function (provider) {
        var capability = providers.capabilityRecord(provider.id);
        equal(capability.verifiedOnTargetMgu, false);
        equal(capability.supportsVideoPlayback, false);
    });
});

test('provider capability status reflects implemented adapter operations without claiming hardware validation', function () {
    var capability = providers.capabilityRecord('youtube', { home: function () {}, search: function () {}, authenticate: function () {}, authenticationStatus: function () {}, playback: function () {} });
    equal(capability.supportsHomeFeed, true); equal(capability.supportsSearch, true);
    equal(capability.supportsAuthentication, true); equal(capability.supportsVideoPlayback, true);
    equal(capability.verifiedOnTargetMgu, false);
});
test('provider engine rejects absent provider adapters explicitly', function () {
    var engine = providerEngineModule.createProviderEngine({});
    return engine.search('youtube', 'cars').then(function () {
        throw new Error('Expected missing adapter error');
    }, function (error) {
        equal(error.code, 'ADAPTER_UNAVAILABLE');
    });
});

test('provider engine normalizes native search results', function () {
    var adapter = {
        search: function (args) {
            equal(args.query, 'BMW MGU');
            return { items: [
                { id: 'yt-1', title: 'BMW MGU video', channel: 'Channel', thumbnail: 'https://img.example/thumb.jpg', durationSeconds: 120 },
                { id: '', title: 'Invalid item' },
                { id: 'unsafe', title: 'Unsafe image', thumbnail: 'http://img.example/a.jpg' }
            ], nextPage: 'next-2' };
        }
    };
    var engine = providerEngineModule.createProviderEngine({ youtube: adapter });
    return engine.search('youtube', '  BMW MGU  ').then(function (result) {
        equal(result.items.length, 2);
        equal(result.items[0].providerId, 'youtube');
        equal(result.items[0].title, 'BMW MGU video');
        equal(result.items[0].thumbnail, 'https://img.example/thumb.jpg');
        equal(result.items[1].thumbnail, '');
        equal(result.nextPage, 'next-2');
    });
});

test('provider engine rejects empty or too-short search queries', function () {
    var engine = providerEngineModule.createProviderEngine({ youtube: { search: function () { return []; } } });
    return engine.search('youtube', 'x').then(function () {
        throw new Error('Expected invalid query');
    }, function (error) {
        equal(error.code, 'INVALID_QUERY');
    });
});

test('common player descriptor accepts secure non-DRM media only', function () {
    var result = providerEngineModule.normalizePlayable({
        playable: true,
        drm: false,
        url: 'https://cdn.example/video.m3u8',
        mimeType: 'application/vnd.apple.mpegurl',
        mediaType: 'video',
        codecs: ['avc1.4d401f', 'mp4a.40.2'],
        durationSeconds: 123
    }, 'rutube');
    equal(result.providerId, 'rutube');
    equal(result.volatile, true);
    equal(result.drm, false);
    equal(result.codecs.length, 2);
    equal(result.url, 'https://cdn.example/video.m3u8');
});

test('common player descriptor refuses DRM and non-HTTPS media locations', function () {
    var drmRejected = false;
    var urlRejected = false;
    try {
        providerEngineModule.normalizePlayable({ playable: true, drm: true, url: 'https://cdn.example/protected' }, 'youtube');
    } catch (error) { drmRejected = error.code === 'DRM_PROTECTED'; }
    try {
        providerEngineModule.normalizePlayable({ playable: true, drm: false, url: 'http://cdn.example/video.mp4' }, 'rutube');
    } catch (error) { urlRejected = error.code === 'INVALID_MEDIA_URL'; }
    equal(drmRejected, true);
    equal(urlRejected, true);
});

test('MSX is declared as JSON media platform, not a film catalogue', function () {
    var msx = providers.getProvider('msx');
    equal(msx.family, 'json-media-platform');
    equal(msx.discovery, 'msx-json-api');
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


test('MSX native adapter parses basic HTTPS video/audio actions', function () {
    var video = msxJson.parseAction('video:https://cdn.example/movie.mp4');
    var audio = msxJson.parseAction('audio:https://cdn.example/track.mp3');
    equal(video.type, 'video');
    equal(video.supported, true);
    equal(video.mediaUrl, 'https://cdn.example/movie.mp4');
    equal(audio.type, 'audio');
    equal(audio.supported, true);
});

test('MSX adapter refuses plugin execution and insecure media URLs', function () {
    var plugin = msxJson.parseAction('video:plugin:https://portal.example/player.html');
    var insecure = msxJson.parseAction('video:http://cdn.example/movie.mp4');
    equal(plugin.type, 'player-plugin');
    equal(plugin.supported, false);
    equal(insecure.type, 'invalid');
    equal(insecure.supported, false);
});

test('MSX native adapter normalizes menu and content item pages', function () {
    var menu = msxJson.parseMenu({
        name: 'DriveMedia Portal',
        menu: [{ title: 'Movies', action: 'content:https://portal.example/movies.json' }]
    });
    equal(menu.items.length, 1);
    equal(menu.items[0].title, 'Movies');
    equal(menu.items[0].action.type, 'content');
    var content = msxJson.parseContent({
        headline: 'Movies',
        type: 'pages',
        pages: [{
            items: [
                { title: 'Film A', action: 'video:https://cdn.example/a.mp4', image: 'https://cdn.example/a.jpg' },
                { title: 'Audio B', action: 'audio:https://cdn.example/b.mp3' }
            ]
        }]
    });
    equal(content.pages[0].items.length, 2);
    equal(content.pages[0].items[0].kind, 'video');
    equal(content.pages[0].items[1].kind, 'audio');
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

test('app manifest includes five native service tiles and local library, without a browser tile', function () {
    var names = appManifest.screens[0].items.map(function (item) { return item[1]; });
    ['BTN_YOUTUBE', 'BTN_RUTUBE', 'BTN_VKVIDEO', 'BTN_MSX', 'BTN_ZONA', 'BTN_LIBRARY'].forEach(function (name) {
        truthy(names.indexOf(name) !== -1, 'Missing home action ' + name);
    });
    equal(names.indexOf('BTN_BROWSER'), -1);
});

Promise.all(pending).then(function () {
    process.stdout.write('\n' + passed + ' passed, ' + failed + ' failed\n');
    if (failed > 0) process.exit(1);
});
