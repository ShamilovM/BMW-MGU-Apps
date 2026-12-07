'use strict';

/*
 * DriveMedia native OAP application.
 *
 * The same app shell is selected by HMI profile. Provider pages are driven by
 * real service adapters and never replaced with a browser/web-site launcher.
 * Playback is delegated to a verified platform player adapter or an official
 * provider-owned player bridge.
 */

var mgu = require('./kit/mgu');
var providerModel = require('./providers');
var platformProfileModule = require('./platform-profile');
var providerRuntimeModule = require('./provider-runtime');
var providerViewModelModule = require('./provider-view-model');
var runtimeConfigModule = require('./runtime-config');
var nativeHmiModule = require('./native-hmi');
var mediaControllerModule = require('./media-controller');
var providerPlayerSurfaceModule = require('./provider-player-surface');
var mediaSourcesModule = require('./media-sources');
var safety = require('./park-gate');
var vehicleStateModule = require('./vehicle-state');

function ascii(value, fallback) {
    var result = String(value === undefined || value === null ? '' : value)
        .replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
    return result || String(fallback || ' ');
}

function providerLabel(id) {
    return {
        youtube: 'YouTube',
        rutube: 'RUTUBE',
        vkvideo: 'VK VIDEO',
        msx: 'MEDIA STATION X',
        zona: 'ZONA'
    }[id] || 'DriveMedia';
}

function errorMessage(error) {
    return (error && error.message) ? String(error.message) : 'Не удалось выполнить операцию.';
}

function durationText(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '';
    var total = Math.floor(seconds);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
        : m + ':' + String(s).padStart(2, '0');
}

mgu.run({
    async start(ctx) {
        var ui = ctx.ui;
        var log = ctx.log || { info: function () {}, warn: function () {}, error: function () {} };
        var settings = ctx.settings || { get: function () { return undefined; } };
        var vehicleState = vehicleStateModule.createVehicleState();
        var capabilities = ctx.drivemediaCapabilities || {};
        var platformInput = Object.assign({}, ctx.drivemediaPlatform || {}, { capabilities: capabilities });
        var platformProfile = platformProfileModule.detectPlatform(platformInput);
        var vehicleStarted = false;
        if (platformProfile.installable) {
            log.info('DriveMedia HMI profile: ' + platformProfile.platformId + ' / ' + platformProfile.resourceProfile);
        } else {
            log.warn('DriveMedia HMI profile is not fully qualified: ' + platformProfile.missingRequirements.join(', '));
        }

        try {
            await vehicleState.start(ctx.signals, log);
            vehicleStarted = true;
        } catch (error) {
            log.warn('vehicle state adapter unavailable: ' + errorMessage(error));
        }

        var suppliedOverrides = ctx.drivemediaRuntimeOptions || {};
        var config = runtimeConfigModule.readRuntimeConfig(ctx.dataDir, ctx.drivemediaConfig || {});
        var runtimeOptions = Object.assign({}, config, suppliedOverrides, {
            regionCode: config.youtubeRegionCode,
            language: config.youtubeLanguage,
            youtubeOAuthClientId: config.youtubeOAuthClientId,
            vkIdClientId: config.vkIdClientId,
            vkIdRedirectUri: config.vkIdRedirectUri,
            vkIdDomain: config.vkIdDomain,
            vkIdScope: config.vkIdScope,
            rutubeShowcaseSlug: config.rutubeShowcaseSlug,
            msxStartParameter: config.msxStartParameter || config.msxPortalUrl,
            msxAllowedHosts: config.msxAllowedHosts,
            zonaAllowedHosts: config.zonaAllowedHosts,
            vault: ctx.drivemediaVault || ctx.secureVault || suppliedOverrides.vault || null,
            keyProvider: ctx.secureKeyProvider || suppliedOverrides.keyProvider,
            vaultStorage: ctx.secureVaultStorage || suppliedOverrides.vaultStorage,
            msxPortalBootstrap: ctx.msxPortalBootstrap || suppliedOverrides.msxPortalBootstrap,
            zonaPortalBootstrap: ctx.zonaPortalBootstrap || suppliedOverrides.zonaPortalBootstrap,
            msxPluginBridges: ctx.msxPluginBridges || suppliedOverrides.msxPluginBridges,
            msxResolvers: ctx.msxResolvers || suppliedOverrides.msxResolvers
        });
        if (!runtimeOptions.getYouTubeOAuthClientSecret && ctx.secureConfig &&
            typeof ctx.secureConfig.get === 'function') {
            runtimeOptions.getYouTubeOAuthClientSecret = function () {
                return ctx.secureConfig.get('youtubeOAuthClientSecret');
            };
        }

        runtimeOptions.platformProfile = platformProfile;
        var providerRuntime = providerRuntimeModule.createProviderRuntime(runtimeOptions);
        var mediaSources = mediaSourcesModule.createSourceRegistry({});
        var nativeHmi = nativeHmiModule.createNativeHmi({
            ui: ui,
            theme: settings.get('theme') || 'm_tricolour',
            width: capabilities.screenWidth || 1280,
            height: capabilities.screenHeight || 480,
            qrRenderer: ctx.qrCodeRenderer || (ctx.drivemediaPlatform && ctx.drivemediaPlatform.qrCodeRenderer) || null
        });
        var providerPlayerSurface = providerPlayerSurfaceModule.createProviderPlayerSurface(
            ctx.providerPlayerAdapter || (ctx.drivemediaPlatform && ctx.drivemediaPlatform.providerPlayer) || null
        );
        var mediaController = mediaControllerModule.createMediaController({
            adapter: ctx.nativeMediaPlayer || (ctx.drivemediaPlatform && ctx.drivemediaPlatform.mediaPlayer) || null,
            authorizeVideo: function () {
                var target = settings.get('videoTarget') || 'off';
                return safety.evaluateVideoAccess(
                    target,
                    vehicleState.snapshot(),
                    Date.now(),
                    {
                        oemSupportedDisplayRoute: capabilities.videoSurface === true &&
                            capabilities.videoDecoder === true &&
                            capabilities.oemSupportedDisplayRoute === true
                    }
                );
            }
        });

        var activeProvider = null;
        var activeModel = null;
        var activeScreen = 'MAIN';
        var visibleItems = [];
        var catalogAllItems = [];
        var catalogVisibleOffset = 0;
        var selectedItem = null;
        var authChallenge = null;
        var authProviderId = '';
        var authSignedIn = false;
        var authCode = '';
        var authDeviceId = '';
        var authState = '';
        var keyboardContext = 'search';
        var keyboardValue = '';
        var keyboardPage = 0;
        var keyboardLanguage = 'ru';
        var lastCatalogScreen = 'CATALOG';
        var activePlayback = false;
        var activeProviderPlayback = false;

        var hmi = nativeHmi;
        function setScreen(name) {
            activeScreen = name;
            return ui.open(name);
        }

        async function renderStatus(title, body) {
            activeScreen = 'STATUS';
            await ui.text('STATUS_TITLE', ascii(title, 'DriveMedia'));
            await ui.text('STATUS_BODY', ascii(body, 'See details on the phone or in DriveMedia logs.'));
            if (hmi.available) {
                await hmi.render('STATUS', title, String(body || '').split('\n').slice(0, 6), -1, 'DriveMedia');
            }
            await ui.open('STATUS');
        }

        function flattenPage(page) {
            if (!page) return [];
            var result = Array.isArray(page.items) ? page.items.slice() : [];
            if (Array.isArray(page.shelves)) {
                page.shelves.forEach(function (shelf) {
                    (shelf.items || []).forEach(function (item) {
                        result.push(Object.assign({ shelfTitle: shelf.title }, item));
                    });
                });
            }
            return result;
        }

        async function renderProvider(snapshot) {
            snapshot = snapshot || (activeModel && activeModel.snapshot());
            if (!snapshot) return;
            var provider = providerModel.getProvider(activeProvider);
            var title = provider ? provider.name : providerLabel(activeProvider);
            var lines = (snapshot.sections || []).slice(0, 8).map(function (section) {
                return { title: section.title, subtitle: section.badge || section.kind };
            });
            visibleItems = [];
            await ui.text('PROV_TITLE', ascii(title, providerLabel(activeProvider)));
            await ui.text('PROV_INFO', ascii(snapshot.error && snapshot.error.message ||
                (snapshot.phase === 'loading' ? 'Loading service catalogue...' : 'Select a service section.'),
                snapshot.phase === 'loading' ? 'Loading...' : 'Native catalogue'));
            for (var i = 0; i < 8; i += 1) {
                var component = 'PROV_SEC_' + (i + 1);
                var section = snapshot.sections && snapshot.sections[i];
                await ui.visible(component, !!section);
                if (section) {
                    await ui.cells(component, 0, {
                        Text1stRow: ascii(section.title, 'SECTION ' + (i + 1)),
                        Text2ndRow: ascii(section.badge || section.kind || '', '')
                    });
                } else {
                    await ui.cells(component, 0, { Text1stRow: '', Text2ndRow: '' });
                }
            }
            await ui.visible('PROV_ACCOUNT', true);
            await ui.visible('PROV_SIGNIN', activeProvider === 'youtube' || activeProvider === 'vkvideo');
            if (hmi.available) await hmi.render('PROVIDER', title, lines, -1,
                snapshot.phase === 'error' ? 'Provider error' : 'Native service catalogue');
            await setScreen('PROVIDER');
        }

        async function renderCatalog(snapshot) {
            if (!snapshot) return;
            var page = snapshot.page;
            catalogAllItems = flattenPage(page);
            var maxOffset = Math.max(0, Math.ceil(catalogAllItems.length / 8) - 1) * 8;
            catalogVisibleOffset = Math.max(0, Math.min(catalogVisibleOffset, maxOffset));
            visibleItems = catalogAllItems.slice(catalogVisibleOffset, catalogVisibleOffset + 8);
            var title = page && page.title || providerLabel(activeProvider);
            var lines = visibleItems.map(function (item) {
                var duration = durationText(item.durationSeconds);
                return {
                    title: item.title,
                    subtitle: [item.type || item.kind, item.subtitle, duration].filter(Boolean).join(' · ')
                };
            });
            var firstIndex = catalogAllItems.length ? catalogVisibleOffset + 1 : 0;
            var lastIndex = catalogVisibleOffset + visibleItems.length;
            await ui.text('CAT_TITLE', ascii(title, providerLabel(activeProvider)));
            await ui.text('CAT_INFO', ascii(
                snapshot.error && snapshot.error.message ||
                (snapshot.phase === 'loading' ? 'Loading...' :
                    (firstIndex + '-' + lastIndex + ' / ' + catalogAllItems.length + (snapshot.hasMore ? ' +' : ''))),
                'Catalogue'
            ));
            for (var i = 0; i < 8; i += 1) {
                var component = 'CAT_ITEM_' + (i + 1);
                var item = visibleItems[i];
                await ui.visible(component, !!item);
                if (item) {
                    await ui.cells(component, 0, {
                        Text1stRow: ascii(item.title, (item.type || 'ITEM').toUpperCase() + ' ' + (firstIndex + i)),
                        Text2ndRow: ascii([item.subtitle, durationText(item.durationSeconds)].filter(Boolean).join(' · '), item.type || '')
                    });
                } else {
                    await ui.cells(component, 0, { Text1stRow: '', Text2ndRow: '' });
                }
            }
            var adapter = providerRuntime.adapters[activeProvider] || {};
            await ui.visible('CAT_SEARCH', typeof adapter.search === 'function');
            await ui.visible('CAT_PAGE_PREV', catalogVisibleOffset > 0);
            await ui.visible('CAT_PAGE_NEXT', catalogVisibleOffset + 8 < catalogAllItems.length);
            await ui.visible('CAT_MORE', !!snapshot.hasMore);
            if (hmi.available) await hmi.render('CATALOG', title, lines, -1,
                snapshot.error ? 'Catalog unavailable' : ('Items ' + firstIndex + '-' + lastIndex + ' · iDrive paging'));
            lastCatalogScreen = 'CATALOG';
            await setScreen('CATALOG');
        }

        async function renderDetails(item) {
            selectedItem = item || selectedItem;
            if (!selectedItem) return;
            var title = selectedItem.title || 'Content';
            var duration = durationText(selectedItem.durationSeconds);
            var body = [
                selectedItem.subtitle,
                selectedItem.type || selectedItem.kind,
                selectedItem.year,
                selectedItem.ageRating,
                (selectedItem.genres || []).join(', '),
                duration,
                selectedItem.summary || selectedItem.description
            ].filter(Boolean).join('\n');
            await ui.text('DETAIL_TITLE', ascii(title, 'Content details'));
            await ui.text('DETAIL_BODY', ascii(body, 'No additional details'));
            await ui.visible('DETAIL_COLLECTION',
                ['channel', 'playlist', 'album', 'collection', 'series'].indexOf(selectedItem.type || selectedItem.kind) >= 0);
            if (hmi.available) await hmi.render('DETAILS', title, body.split('\n').slice(0, 6), -1, selectedItem.type || 'Content');
            await setScreen('DETAILS');
        }

        async function renderAuth(message) {
            var title = activeProvider ? providerLabel(activeProvider) + ' · Account' : 'Account';
            var body = message || (authChallenge
                ? [
                    authChallenge.instructions,
                    authChallenge.verificationUri,
                    authChallenge.userCode ? 'Код: ' + authChallenge.userCode : '',
                    authChallenge.mode === 'authorization-code' ? 'После входа введите code и device_id из callback.' : '',
                    'Состояние: ' + authChallenge.mode
                ].filter(Boolean).join('\n')
                : 'No active authorization challenge.');
            await ui.text('AUTH_TITLE', ascii(title, 'Account'));
            await ui.text('AUTH_BODY', ascii(body, 'Authorization details on the native screen.'));
            var callbackInput = !!authChallenge && authChallenge.mode === 'authorization-code';
            await ui.visible('AUTH_CODE_INPUT', callbackInput);
            await ui.visible('AUTH_DEVICE_INPUT', callbackInput);
            await ui.visible('AUTH_STATE_INPUT', callbackInput);
            if (callbackInput) {
                await ui.cells('AUTH_CODE_INPUT', 0, { Text1stRow: ascii(authCode || 'Enter OAuth code', 'Enter code'), Text2ndRow: ' ' });
                await ui.cells('AUTH_DEVICE_INPUT', 0, { Text1stRow: ascii(authDeviceId || 'Enter device id', 'Enter device id'), Text2ndRow: ' ' });
                await ui.cells('AUTH_STATE_INPUT', 0, { Text1stRow: ascii(authState || 'Enter callback state', 'Enter state'), Text2ndRow: ' ' });
            }
            await ui.visible('AUTH_OPEN', !!authChallenge && !!authChallenge.verificationUri);
            await ui.visible('AUTH_CHECK', !!authChallenge);
            await ui.visible('AUTH_SIGNOUT', authSignedIn);
            if (hmi.available) {
                await hmi.render('AUTH', title, String(body).split('\n').slice(0, 6), -1, authChallenge ? 'Sign-in in progress' : 'Account status');
                var qrPayload = authChallenge && (authChallenge.qrPayload || authChallenge.verificationUri);
                var qrShown = qrPayload && typeof hmi.renderQr === 'function'
                    ? await hmi.renderQr('AUTH', qrPayload) : false;
                if (authChallenge && qrPayload && !qrShown) {
                    await ui.text('AUTH_BODY', ascii(String(body) + '\nQR недоступен на этой платформе. Откройте ссылку на телефоне.', 'Open the secure sign-in link on your phone.'));
                }
            }
            await setScreen('AUTH');
        }

        function alphabet() {
            if (keyboardContext === 'auth-code' || keyboardContext === 'auth-device' || keyboardContext === 'auth-state') {
                return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.~';
            }
            return keyboardLanguage === 'ru'
                ? 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'
                : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        }

        async function renderKeyboard() {
            var all = alphabet().split('');
            var pageSize = 12;
            var pages = Math.ceil(all.length / pageSize);
            keyboardPage = Math.max(0, Math.min(keyboardPage, pages - 1));
            var keys = all.slice(keyboardPage * pageSize, (keyboardPage + 1) * pageSize);
            var heading = keyboardContext === 'search' ? 'Поиск: ' + providerLabel(activeProvider) :
                (keyboardContext === 'auth-code' ? 'Authorization code' :
                    (keyboardContext === 'auth-device' ? 'VK device id' : 'OAuth state'));
            await ui.text('SEARCH_TITLE', ascii(heading, 'Keyboard'));
            await ui.text('SEARCH_BODY', ascii(keyboardValue, ''));
            for (var i = 0; i < 12; i += 1) {
                var component = 'SEARCH_KEY_' + (i + 1);
                var key = keys[i];
                await ui.visible(component, !!key);
                if (key) await ui.cells(component, 0, { Text1stRow: ascii(key, 'KEY'), Text2ndRow: '' });
                else await ui.cells(component, 0, { Text1stRow: '', Text2ndRow: '' });
            }
            await ui.text('SEARCH_PREV', 'PREV');
            await ui.text('SEARCH_NEXT', 'NEXT');
            if (hmi.available) await hmi.render('SEARCH', heading,
                [{ title: 'Ввод', subtitle: keyboardValue }].concat(keys.map(function (key) { return { title: key, subtitle: '' }; })),
                -1, 'iDrive virtual keyboard');
            await setScreen('SEARCH');
        }

        function openKeyboard(purpose) {
            keyboardContext = purpose;
            keyboardValue = '';
            keyboardPage = 0;
            return renderKeyboard();
        }

        async function handleKeyboardKey(index) {
            var all = alphabet().split('');
            var key = all[keyboardPage * 12 + index];
            if (!key) return;
            keyboardValue += key;
            if (keyboardValue.length > 160) keyboardValue = keyboardValue.slice(0, 160);
            await renderKeyboard();
        }

        async function finishKeyboard() {
            if (keyboardContext === 'search') {
                if (keyboardValue.trim().length < 2) {
                    await renderKeyboard();
                    return;
                }
                catalogVisibleOffset = 0;
                var result = await activeModel.search(keyboardValue.trim());
                await renderCatalog(result);
                return;
            }
            if (keyboardContext === 'auth-code') authCode = keyboardValue.trim();
            if (keyboardContext === 'auth-device') authDeviceId = keyboardValue.trim();
            if (keyboardContext === 'auth-state') authState = keyboardValue.trim();
            await renderAuth();
        }

        async function openProvider(id) {
            activeProvider = id;
            selectedItem = null;
            catalogVisibleOffset = 0;
            authChallenge = null;
            authCode = '';
            authDeviceId = '';
            authState = '';
            authProviderId = id;
            activeModel = providerViewModelModule.createProviderViewModel(id, providerRuntime.engine);
            var state = await activeModel.loadSections();
            await renderProvider(state);
        }

        async function openSection(index) {
            if (!activeModel) return;
            var state = activeModel.snapshot();
            var section = state.sections && state.sections[index];
            if (!section) return;
            catalogVisibleOffset = 0;
            var result = await activeModel.openSection(section.id);
            if (result.screen === 'search') {
                await openKeyboard('search');
            } else if (result.error) {
                await renderProvider(result);
            } else {
                await renderCatalog(result);
            }
        }

        async function openItem(index) {
            if (!activeModel || !visibleItems[index]) return;
            var item = visibleItems[index];
            var type = item.type || item.kind;
            if (['channel', 'playlist', 'album', 'collection', 'series'].indexOf(type) >= 0 &&
                !(activeProvider === 'msx' || activeProvider === 'zona')) {
                catalogVisibleOffset = 0;
                var collectionState = await activeModel.openCollection(item);
                if (collectionState.error) await renderCatalog(collectionState);
                else await renderCatalog(collectionState);
                return;
            }
            var detailState = await activeModel.openDetails(item);
            if (detailState.error) await renderCatalog(detailState);
            else await renderDetails(detailState.selectedItem);
        }

        async function showAccount() {
            try {
                var status = await providerRuntime.engine.authenticationStatus(activeProvider);
                var profile = status && status.profile;
                authSignedIn = status && status.state === 'signed-in';
                var message = 'Состояние аккаунта: ' + (status && status.state || 'unknown');
                if (profile) message += '\n' + [profile.displayName, profile.username, profile.email].filter(Boolean).join('\n');
                if (activeProvider === 'msx' || activeProvider === 'zona') {
                    message += '\nАвторизация задаётся порталом.';
                }
                await renderAuth(message);
            } catch (error) {
                await renderAuth('Статус входа недоступен: ' + errorMessage(error));
            }
        }

        async function signIn() {
            try {
                authProviderId = activeProvider;
                authChallenge = await providerRuntime.engine.authenticate(activeProvider, {});
                authSignedIn = false;
                authCode = '';
                authDeviceId = '';
                authState = '';
                await renderAuth();
                if (ctx.openExternalUrl && authChallenge.verificationUri) {
                    try { await ctx.openExternalUrl(authChallenge.verificationUri); } catch (ignore) {}
                }
            } catch (error) {
                await renderAuth('Не удалось начать вход: ' + errorMessage(error));
            }
        }

        async function checkAuthentication() {
            if (!authChallenge || !activeProvider) return;
            try {
                var result;
                if (authChallenge.mode === 'device-code') {
                    result = await providerRuntime.engine.pollAuthentication(activeProvider);
                    if (result.state === 'pending' || result.state === 'slow_down') {
                        await renderAuth('Ожидание подтверждения. Код: ' + (authChallenge.userCode || '') +
                            '\n' + (authChallenge.verificationUri || ''));
                        return;
                    }
                    if (result.state !== 'authorized') {
                        await renderAuth('Авторизация завершилась: ' + result.state);
                        return;
                    }
                } else if (authChallenge.mode === 'authorization-code') {
                    if (!authCode || !authDeviceId || !authState) {
                        await renderAuth('Введите code, device_id и state из OAuth callback.');
                        return;
                    }
                    result = await providerRuntime.engine.completeAuthentication(activeProvider, {
                        code: authCode,
                        deviceId: authDeviceId,
                        state: authState
                    });
                } else {
                    await renderAuth('Этот сервис использует собственную авторизацию портала.');
                    return;
                }
                authChallenge = null;
                authSignedIn = true;
                authCode = '';
                authDeviceId = '';
                authState = '';
                if (activeModel) await renderProvider(await activeModel.loadSections());
                else await renderAuth('Вход выполнен.');
            } catch (error) {
                await renderAuth('Не удалось завершить вход: ' + errorMessage(error));
            }
        }

        async function signOut() {
            try {
                var result = await providerRuntime.engine.signOut(activeProvider);
                authChallenge = null;
                authSignedIn = false;
                authCode = '';
                authDeviceId = '';
                authState = '';
                await renderAuth('Состояние: ' + (result.state || 'signed-out'));
                if (activeModel) await renderProvider(await activeModel.loadSections());
            } catch (error) {
                await renderAuth('Не удалось выйти: ' + errorMessage(error));
            }
        }

        async function playSelected() {
            if (!selectedItem || !activeProvider) return;
            var message = '';
            try {
                var player = await providerRuntime.engine.playback(activeProvider, selectedItem.id, {
                    quality: settings.get('videoQuality') || 'auto',
                    subtitleLanguage: settings.get('subtitleLanguage') || 'ru'
                });
                if (player.mode === 'provider-owned-player') {
                    var videoPolicy = safety.evaluateVideoAccess(
                        settings.get('videoTarget') || 'off',
                        vehicleState.snapshot(),
                        Date.now(),
                        { oemSupportedDisplayRoute: capabilities.videoSurface === true &&
                            capabilities.videoDecoder === true && capabilities.oemSupportedDisplayRoute === true }
                    );
                    if (!videoPolicy.allowed) {
                        await renderStatus('Безопасность', 'Видеовоспроизведение заблокировано: ' + videoPolicy.reason);
                        return;
                    }
                    if (!providerPlayerSurface.available) {
                        await renderStatus('Официальный плеер', 'Этот сервис требует собственный официальный плеер. На данном HMI его адаптер ещё не подключён. DriveMedia не откроет сайт в обычном браузере.');
                        return;
                    }
                    await providerPlayerSurface.open(activeProvider, player.playerUrl, {
                        title: selectedItem.title,
                        preserveProviderAdvertising: player.preserveProviderAdvertising
                    });
                    activeProviderPlayback = true;
                    activePlayback = true;
                    await ui.text('PLAYER_TITLE', ascii(selectedItem.title, 'Player'));
                    await ui.text('PLAYER_BODY', 'Provider-owned player surface is active.');
                    if (hmi.available) await hmi.render('PLAYER', selectedItem.title, ['Официальный плеер сервиса', 'Реклама и элементы управления сохраняются'], -1, providerLabel(activeProvider));
                    await setScreen('PLAYER');
                    return;
                }
                if (player.mode === 'shared-media-pipeline') {
                    await mediaController.load(Object.assign({ playable: true, drm: false }, player.descriptor), { title: selectedItem.title });
                } else {
                    await renderStatus('Воспроизведение', player.message || 'Воспроизведение недоступно для этого материала.');
                    return;
                }
            } catch (error) {
                try {
                    var descriptor = await providerRuntime.engine.resolve(activeProvider, selectedItem.id, {
                        quality: settings.get('videoQuality') || 'auto'
                    });
                    await mediaController.load(Object.assign({ playable: true }, descriptor), { title: selectedItem.title });
                } catch (resolveError) {
                    message = errorMessage(resolveError || error);
                    await renderStatus('Воспроизведение', message);
                    return;
                }
            }
            activePlayback = true;
            var playerState = mediaController.session.snapshot();
            await ui.text('PLAYER_TITLE', ascii(selectedItem.title, 'Player'));
            await ui.text('PLAYER_BODY', ascii('State: ' + playerState.state + ' · ' +
                (playerState.durationSeconds ? durationText(playerState.durationSeconds) : 'LIVE'), 'Player'));
            if (hmi.available) await hmi.render('PLAYER', selectedItem.title,
                ['Состояние: ' + playerState.state, 'Общее воспроизведение DriveMedia'], -1, providerLabel(activeProvider));
            await setScreen('PLAYER');
        }

        async function backFromDetails() {
            if (!activeModel) return renderProvider();
            var state = await activeModel.back();
            if (state.screen === 'sections') await renderProvider(state);
            else await renderCatalog(state);
        }

        providerModel.PROVIDERS.forEach(function (provider) {
            ui.onClick('BTN_' + provider.id.toUpperCase(), function () {
                return openProvider(provider.id);
            });
        });

        for (var sectionIndex = 0; sectionIndex < 8; sectionIndex += 1) {
            (function (index) {
                ui.onClick('PROV_SEC_' + (index + 1), function () { return openSection(index); });
                ui.onClick('CAT_ITEM_' + (index + 1), function () { return openItem(index); });
            })(sectionIndex);
        }

        ui.onClick('PROV_ACCOUNT', showAccount);
        ui.onClick('PROV_SIGNIN', signIn);
        ui.onClick('PROV_BACK', function () { activeModel = null; activeProvider = null; return ui.open('MAIN'); });
        ui.onClick('CAT_MORE', async function () {
            if (!activeModel) return;
            return renderCatalog(await activeModel.loadMore());
        });
        ui.onClick('CAT_PAGE_PREV', async function () {
            catalogVisibleOffset = Math.max(0, catalogVisibleOffset - 8);
            return renderCatalog(activeModel && activeModel.snapshot());
        });
        ui.onClick('CAT_PAGE_NEXT', async function () {
            var previousLength = catalogAllItems.length;
            var targetOffset = catalogVisibleOffset + 8;
            var state = activeModel && activeModel.snapshot();
            if (targetOffset >= previousLength && state && state.hasMore) {
                state = await activeModel.loadMore();
                var refreshedItems = flattenPage(state.page);
                if (refreshedItems.length > previousLength) catalogVisibleOffset = Math.min(targetOffset, refreshedItems.length - 1);
            } else {
                catalogVisibleOffset = Math.min(targetOffset, Math.max(0, previousLength - 1));
            }
            return renderCatalog(state);
        });
        ui.onClick('CAT_SEARCH', function () { return openKeyboard('search'); });
        ui.onClick('CAT_BACK', backFromDetails);
        ui.onClick('DETAIL_PLAY', playSelected);
        ui.onClick('DETAIL_COLLECTION', async function () {
            if (!selectedItem || !activeModel) return;
            var state = await activeModel.openCollection(selectedItem);
            if (state.error) await renderDetails(selectedItem);
            else await renderCatalog(state);
        });
        ui.onClick('DETAIL_BACK', backFromDetails);
        ui.onClick('AUTH_OPEN', async function () {
            if (!authChallenge || !authChallenge.verificationUri) return;
            if (ctx.openExternalUrl) {
                try { await ctx.openExternalUrl(authChallenge.verificationUri); } catch (error) {}
            }
            return renderAuth();
        });
        ui.onClick('AUTH_CHECK', checkAuthentication);
        ui.onClick('AUTH_SIGNOUT', signOut);
        ui.onClick('AUTH_CODE_INPUT', function () { return openKeyboard('auth-code'); });
        ui.onClick('AUTH_DEVICE_INPUT', function () { return openKeyboard('auth-device'); });
        ui.onClick('AUTH_STATE_INPUT', function () { return openKeyboard('auth-state'); });
        ui.onClick('AUTH_BACK', function () { return renderProvider(); });

        for (var keyIndex = 0; keyIndex < 12; keyIndex += 1) {
            (function (index) {
                ui.onClick('SEARCH_KEY_' + (index + 1), function () { return handleKeyboardKey(index); });
            })(keyIndex);
        }
        ui.onClick('SEARCH_PREV', async function () { keyboardPage = Math.max(0, keyboardPage - 1); return renderKeyboard(); });
        ui.onClick('SEARCH_NEXT', async function () { keyboardPage += 1; return renderKeyboard(); });
        ui.onClick('SEARCH_LANG', async function () {
            if (keyboardContext !== 'search') return;
            keyboardLanguage = keyboardLanguage === 'ru' ? 'en' : 'ru';
            keyboardPage = 0;
            return renderKeyboard();
        });
        ui.onClick('SEARCH_SPACE', async function () { keyboardValue += ' '; return renderKeyboard(); });
        ui.onClick('SEARCH_BACKSPACE', async function () { keyboardValue = keyboardValue.slice(0, -1); return renderKeyboard(); });
        ui.onClick('SEARCH_CLEAR', async function () { keyboardValue = ''; return renderKeyboard(); });
        ui.onClick('SEARCH_RUN', finishKeyboard);
        ui.onClick('SEARCH_BACK', function () {
            if (keyboardContext === 'search') return renderCatalog(activeModel && activeModel.snapshot());
            return renderAuth();
        });

        ui.onClick('PLAYER_PAUSE', async function () {
            try {
                if (activeProviderPlayback) {
                    await providerPlayerSurface.togglePause();
                    return ui.text('PLAYER_BODY', ascii('State: ' + (providerPlayerSurface.snapshot().paused ? 'paused' : 'playing'), 'Player'));
                }
                if (mediaController.session.snapshot().state === 'paused') await mediaController.resume();
                else await mediaController.pause();
                return ui.text('PLAYER_BODY', ascii('State: ' + mediaController.session.snapshot().state, 'Player'));
            } catch (error) { return renderStatus('Player', errorMessage(error)); }
        });
        ui.onClick('PLAYER_STOP', async function () {
            try { if (activeProviderPlayback) await providerPlayerSurface.stop(); } catch (error) {}
            try { await mediaController.stop(); } catch (error) {}
            activeProviderPlayback = false;
            activePlayback = false;
            return renderStatus('Player', 'Воспроизведение остановлено.');
        });
        ui.onClick('PLAYER_BACK', function () {
            return selectedItem ? renderDetails(selectedItem) : renderCatalog(activeModel && activeModel.snapshot());
        });

        ui.onClick('BTN_LIBRARY', function () {
            var sources = mediaSources.describe();
            var message = [
                'USB Mass Storage: ' + (sources[0] && sources[0].status || 'not connected'),
                sources[0] && sources[0].note || '',
                'USB phone MTP/PTP: ' + (sources[1] && sources[1].status || 'not connected'),
                sources[1] && sources[1].note || '',
                'Все локальные источники работают только для чтения. Реальное обнаружение накопителей ещё зависит от адаптера HMI.'
            ].filter(Boolean).join('\n');
            return renderStatus('Локальная медиатека', message);
        });

        ui.onClick('BTN_SAFETY', function () {
            var target = settings.get('videoTarget') || 'off';
            var state = vehicleState.snapshot();
            var result = safety.evaluateVideoAccess(target, state, Date.now(), {
                oemSupportedDisplayRoute: capabilities.videoSurface === true &&
                    capabilities.videoDecoder === true && capabilities.oemSupportedDisplayRoute === true
            });
            var message = [
                'Video target: ' + target,
                'Speed: ' + (state.speedKph === null ? 'unknown' : state.speedKph.toFixed(1) + ' km/h'),
                'Gear: ' + (state.gear || 'unknown'),
                'Gate: ' + result.reason,
                'Video remains blocked unless Park, zero speed and a verified output route are all confirmed.'
            ].join('\n');
            return renderStatus('Safety', message);
        });

        ui.onClick('BTN_SETTINGS', function () { return ui.open('SETTINGS'); });

        if (ctx.app && typeof ctx.app.on === 'function') {
            ctx.app.on('shutdown', function () {
                if (activeProviderPlayback) providerPlayerSurface.stop().catch(function () {});
                if (activePlayback) mediaController.stop().catch(function () {});
                if (vehicleStarted) vehicleState.stop().catch(function () {});
            });
        }

        log.info('DriveMedia started; hmi-profile=' + (ctx.drivemediaProfileId || 'unqualified-profile'));
        log.info('Provider adapters loaded; live provider data requires valid service configuration and an available platform vault.');
        log.info('Secure credential vault available=' + providerRuntime.vaultAvailable);
        log.info('Native Russian glyph renderer=' + nativeHmi.available);
        await ui.open('MAIN');
    }
});
