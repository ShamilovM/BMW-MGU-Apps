'use strict';

/*
 * Provider catalogue for DriveMedia's single shared Chromium browser.
 * Each tile opens the provider's complete official website as a top-level
 * navigation in the same browser session. Provider-owned UI, login, search,
 * playback and settings remain inside that website.
 */

var browserPlatform = require('./browser-platform');

var PROVIDERS = browserPlatform.PROVIDERS.map(function (provider) {
    return {
        id: provider.id,
        name: provider.name,
        home: provider.url,
        mode: 'shared-browser',
        routes: [{
            id: 'top-level-site',
            kind: 'top-level-browser-navigation',
            url: provider.url,
            requires: ['chromium-browser-runtime', 'driveMedia-browser-session']
        }]
    };
});

function getProvider(id) {
    for (var i = 0; i < PROVIDERS.length; i += 1) {
        if (PROVIDERS[i].id === id) return PROVIDERS[i];
    }
    return null;
}

function createUnverifiedCapabilityRecord(id) {
    var provider = getProvider(id);
    if (!provider) return null;
    return {
        providerId: id,
        status: 'runtime-pending',
        reason: 'Official website is configured for top-level navigation, but the shared Chromium runtime is not yet integrated into this DriveMedia build.',
        mode: 'shared-browser',
        routeStatus: 'not-tested-on-target-mgu',
        supportsWebsiteBrowsing: false,
        supportsExternalLaunch: false,
        supportsInAppPlayback: false,
        playbackOwner: 'provider-website',
        supportsProviderLogin: false,
        supportsProviderSearch: false,
        supportsProviderPlayback: false,
        supportsOfflineMode: false
    };
}

function listProviders() {
    return PROVIDERS.map(function (provider) {
        return {
            id: provider.id,
            name: provider.name,
            home: provider.home,
            mode: provider.mode,
            routes: provider.routes,
            capability: createUnverifiedCapabilityRecord(provider.id)
        };
    });
}

function isCapabilityAvailable(record, key) {
    return !!(record && record.status === 'verified' && record[key] === true);
}

module.exports = {
    PROVIDERS: PROVIDERS,
    getProvider: getProvider,
    listProviders: listProviders,
    createUnverifiedCapabilityRecord: createUnverifiedCapabilityRecord,
    isCapabilityAvailable: isCapabilityAvailable
};
