'use strict';

/*
 * DriveMedia provider composition root.
 * Provider modules are instantiated independently and injected into the common
 * engine. All credentials are read from the platform vault; no token is written
 * into manifests, settings or logs.
 */

var httpModule = require('./network-http');
var accountModule = require('./account-manager');
var vaultModule = require('./secure-vault');
var youtubeDataModule = require('./youtube-data');
var youtubeAuthModule = require('./youtube-auth');
var rutubeModule = require('./rutube-showcase');
var vkModule = require('./vk-video');
var vkAuthModule = require('./vk-auth');
var msxModule = require('./msx-provider');
var engineModule = require('./provider-engine');

function runtimeError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function rejected(code, message) {
    return Promise.reject(runtimeError(code, message));
}

function createProviderRuntime(options) {
    options = options || {};
    var http = options.http || httpModule.createHttpTransport({
        timeoutMs: 12000,
        maxResponseBytes: 1024 * 1024,
        allowedHosts: options.allowedHosts || [
            'youtube.googleapis.com',
            'oauth2.googleapis.com',
            'rutube.ru',
            '.rutube.ru',
            'api.vk.com',
            'm.zona.ms',
            'msx.zona.ms',
            '.zona.ms',
            'msx.benzac.de'
        ]
    });
    var vault = options.vault || (options.keyProvider && options.vaultStorage
        ? vaultModule.createEncryptedVault({ keyProvider: options.keyProvider, storage: options.vaultStorage })
        : null);

    function tokenFor(providerId) {
        if (!vault) return Promise.resolve(null);
        return vault.get(providerId).then(function (record) {
            return record && record.accessToken ? record.accessToken : null;
        });
    }

    var youtubeAuth = youtubeAuthModule.createYouTubeDeviceAuth({
        http: http,
        clientId: options.youtubeOAuthClientId,
        getClientSecret: options.getYouTubeOAuthClientSecret,
        scopes: options.youtubeScopes,
        now: options.now
    });
    var vkAuth = vkAuthModule.createVkIdAuth({
        http: http,
        clientId: options.vkIdClientId,
        redirectUri: options.vkIdRedirectUri,
        domain: options.vkIdDomain,
        scope: options.vkIdScope,
        now: options.now
    });
    var accounts = accountModule.createAccountManager({
        youtube: youtubeAuth,
        vkvideo: vkAuth
    }, vault, { now: options.now });

    var youtube = youtubeDataModule.createYouTubeDataAdapter({
        http: http,
        apiKey: options.youtubeApiKey,
        getAccessToken: function () { return tokenFor('youtube'); },
        regionCode: options.regionCode,
        language: options.language
    });
    youtube.authenticate = function (args) { return accounts.start('youtube', args); };
    youtube.authenticationStatus = function () { return accounts.status('youtube'); };
    youtube.pollAuthentication = function () { return accounts.poll('youtube'); };
    youtube.completeAuthentication = function (payload) { return accounts.complete('youtube', payload); }
    youtube.signOut = function () { return accounts.signOut('youtube'); };
    youtube.refreshAuthentication = function () { return accounts.refresh('youtube'); };

    var rutube = rutubeModule.createRutubeShowcaseAdapter({
        http: http,
        showcaseSlug: options.rutubeShowcaseSlug
    });
    rutube.home = function (args) {
        return rutube.sections(args || {}).then(function (result) {
            var first = result.sections[0];
            var resource = first && first.resources && first.resources[0];
            if (!resource) return { items: [], nextPage: '' };
            return rutube.catalogue({
                resourceId: resource.id || resource.objectId,
                resourceUrl: resource.url,
                title: first.title
            }).then(function (page) {
                return { items: page.page.items, nextPage: page.page.nextPage };
            });
        });
    };
    rutube.authenticate = function () {
        return rejected('RUTUBE_AUTH_NOT_CONFIGURED', 'Для RUTUBE требуется одобренный партнёрский сценарий авторизации.');
    };
    rutube.authenticationStatus = function () {
        return Promise.resolve({ providerId: 'rutube', state: 'provider-managed-or-public' });
    };
    rutube.signOut = function () {
        return Promise.resolve({ providerId: 'rutube', state: 'no-local-account' });
    };

    var vk = vkModule.createVkVideoAdapter({
        http: http,
        getAccessToken: function () { return tokenFor('vkvideo'); },
        getOwnerId: function () {
            if (!vault) return Promise.resolve(null);
            return vault.get('vkvideo').then(function (record) { return record ? Number(record.userId) : null; });
        },
        apiVersion: options.vkApiVersion
    });
    vk.authenticate = function (args) { return accounts.start('vkvideo', args); };
    vk.completeAuthentication = function (payload) { return accounts.complete('vkvideo', payload); };
    vk.refreshAuthentication = function () { return accounts.refresh('vkvideo'); };
    vk.authenticationStatus = function () {
        return tokenFor('vkvideo').then(function (token) {
            return { providerId: 'vkvideo', state: token ? 'signed-in' : 'signed-out' };
        });
    };
    vk.signOut = function () {
        return vault ? accounts.signOut('vkvideo') : rejected('SECURE_STORAGE_UNAVAILABLE', 'Защищённое хранилище VK отсутствует.');
    };

    var msx = msxModule.createMsxProviderAdapter({
        providerId: 'msx',
        startParameter: options.msxStartParameter || options.msxPortalUrl,
        runtimeOptions: {
            http: http,
            portalBootstrap: options.msxPortalBootstrap,
            pluginBridges: options.msxPluginBridges,
            resolvers: options.msxResolvers,
            allowedHosts: options.msxAllowedHosts
        }
    });
    var zona = msxModule.createMsxProviderAdapter({
        providerId: 'zona',
        startParameter: 'm.zona.ms',
        runtimeOptions: {
            http: http,
            portalBootstrap: options.zonaPortalBootstrap || options.msxPortalBootstrap,
            pluginBridges: options.zonaPluginBridges || options.msxPluginBridges,
            resolvers: options.zonaResolvers || options.msxResolvers,
            allowedHosts: options.zonaAllowedHosts || options.msxAllowedHosts || ['m.zona.ms', 'msx.zona.ms', '.zona.ms']
        }
    });

    var adapters = {
        youtube: youtube,
        rutube: rutube,
        vkvideo: vk,
        msx: msx,
        zona: zona
    };
    var engine = engineModule.createProviderEngine(adapters);

    return {
        engine: engine,
        adapters: adapters,
        accounts: accounts,
        vaultAvailable: !!vault,
        http: http,
        status: function () {
            return engine.providers.map(function (provider) {
                var info = engine.status(provider.id);
                return Object.assign({}, info, {
                    authenticated: false,
                    note: provider.notes
                });
            });
        }
    };
}

module.exports = {
    createProviderRuntime: createProviderRuntime,
    runtimeError: runtimeError
};
