'use strict';

/*
 * Provider route metadata is research, not a claim of working support.
 * Every route remains unverified until tested on the exact MGU firmware.
 */
var PROVIDERS = [
    {
        id: 'youtube',
        name: 'YouTube',
        home: 'https://www.youtube.com',
        routes: [
            { id: 'official-iframe', kind: 'browser-embed', reference: 'https://developers.google.com/youtube/iframe_api_reference', requires: ['browser', 'iframe', 'javascript', 'postMessage'], note: 'Official IFrame Player API; never extract raw streams.' }
        ]
    },
    {
        id: 'rutube',
        name: 'Rutube',
        home: 'https://rutube.ru',
        routes: [
            { id: 'official-embed', kind: 'browser-embed', reference: 'https://rutube.ru/info/embed/', requires: ['browser', 'iframe', 'javascript', 'postMessage'], note: 'Official /play/embed/{video_id}; public or link-only content; q quality parameter documented.' }
        ]
    },
    {
        id: 'vkvideo',
        name: 'VK Video',
        home: 'https://vkvideo.ru',
        routes: [
            { id: 'official-oembed', kind: 'browser-embed', reference: 'https://github.com/VKCOM/vk-api-schema/blob/master/video/methods.json', requires: ['browser', 'iframe', 'vk-api-access'], note: 'VK video.getOembed returns an official player embed.' }
        ]
    },
    {
        id: 'msx',
        name: 'Media Station X',
        home: 'https://msx.benzac.de',
        routes: [
            { id: 'official-msx-app', kind: 'separate-web-experience', reference: 'https://msx.benzac.de/', requires: ['msx-compatible-runtime'], note: 'White-label JSON media-page application; not itself a video catalogue or universal stream API.' }
        ]
    },
    {
        id: 'zona',
        name: 'ZONA',
        home: 'https://w1.zona.im',
        routes: [
            { id: 'official-web', kind: 'browser-web', reference: 'https://az1.zona.pub/faq', requires: ['browser', 'html5-media'], note: 'Officially documented HTML5 web version; codec/auth/runtime compatibility must be tested.' },
            { id: 'msx-start', kind: 'separate-web-experience', reference: 'https://az1.zona.pub/faq', requires: ['msx-compatible-runtime'], note: 'ZONA documents an MSX start-parameter route for supported TV platforms.' }
        ]
    }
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
        reason: 'Official provider routes are documented, but no route has been validated on the target MGU firmware.',
        routes: provider.routes.map(function (route) {
            return {
                id: route.id,
                kind: route.kind,
                status: 'not-tested-on-target-mgu',
                requires: route.requires.slice()
            };
        }),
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
