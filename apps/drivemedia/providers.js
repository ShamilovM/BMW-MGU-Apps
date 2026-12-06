'use strict';

var PROVIDERS = [
    { id: 'youtube', name: 'YouTube', home: 'https://www.youtube.com' },
    { id: 'rutube', name: 'Rutube', home: 'https://rutube.ru' },
    { id: 'vkvideo', name: 'VK Video', home: 'https://vkvideo.ru' },
    { id: 'msx', name: 'Media Station X', home: 'https://msx.benzac.de' },
    { id: 'zona', name: 'ZONA', home: 'https://zona.ru' }
];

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
        status: 'unverified',
        reason: 'Runtime and provider integration have not been tested on the target MGU firmware.',
        supportsExternalLaunch: false,
        supportsInAppPlayback: false,
        supportsAudioTrackSelection: false,
        supportsSubtitleSelection: false,
        supportsSubtitleStyling: false,
        supportsManualResolution: false,
        supportsPlaybackSpeed: false,
        supportsResume: false,
        supportsAutoplay: false,
        supportsOfflineMode: false
    };
}

function listProviders() {
    return PROVIDERS.map(function (provider) {
        return {
            id: provider.id,
            name: provider.name,
            home: provider.home,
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
