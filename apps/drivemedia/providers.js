'use strict';

/*
 * Native provider registry for DriveMedia.
 *
 * The HMI is a custom OAP application (RideTube-style), not a web browser.
 * Each adapter supplies catalogue/search/details/auth and a permitted playable
 * media descriptor to the shared DriveMedia player pipeline.
 *
 * Capability declarations are intentionally conservative until an adapter
 * and its playback route have passed target-MGU tests.
 */

var PROVIDERS = [
    {
        id: 'youtube',
        name: 'YouTube',
        family: 'video-platform',
        adapter: 'youtube',
        integration: 'native-provider-adapter',
        status: 'adapter-not-integrated',
        discovery: 'rideTube-reference',
        notes: 'RideTube demonstrates a native HMI client, feed/search client and car-side media service. Its extraction/sign-in implementation is unofficial and needs a separate terms/security review before reuse.'
    },
    {
        id: 'rutube',
        name: 'Rutube',
        family: 'video-platform',
        adapter: 'rutube',
        integration: 'native-provider-adapter',
        status: 'extractor-candidate',
        discovery: 'yt-dlp-extractor-candidate',
        notes: 'The current yt-dlp extractor index lists Rutube videos, channels, playlists, tags and related routes. Availability must be tested per URL and region.'
    },
    {
        id: 'vkvideo',
        name: 'VK Видео',
        family: 'video-platform',
        adapter: 'vkvideo',
        integration: 'native-provider-adapter',
        status: 'extractor-candidate-unstable',
        discovery: 'yt-dlp-extractor-candidate',
        notes: 'The current extractor index includes VK video routes, but issue reports include regional/site-specific extractor failures. Treat authentication and playback as unverified.'
    },
    {
        id: 'msx',
        name: 'Media Station X',
        family: 'json-media-platform',
        adapter: 'msx',
        integration: 'native-msx-json-adapter',
        status: 'json-adapter-not-integrated',
        discovery: 'msx-json-api',
        notes: 'MSX is a JSON-defined media-page platform, not a video catalogue. DriveMedia needs an MSX-compatible menu/content renderer and action resolver that feeds supported media to the shared player.'
    },
    {
        id: 'zona',
        name: 'ZONA',
        family: 'online-cinema',
        adapter: 'zona',
        integration: 'native-provider-adapter',
        status: 'provider-api-unverified',
        discovery: 'provider-specific',
        notes: 'The official TV help documents the ZONA web route, but no documented public catalogue/playback API or supported yt-dlp extractor is established in this project. A native adapter needs a permitted integration route.'
    }
];

function getProvider(id) {
    for (var i = 0; i < PROVIDERS.length; i += 1) {
        if (PROVIDERS[i].id === id) return PROVIDERS[i];
    }
    return null;
}

function listProviders() {
    return PROVIDERS.slice();
}

function capabilityRecord(id) {
    var provider = getProvider(id);
    if (!provider) return null;
    return {
        providerId: id,
        status: provider.status,
        supportsHomeFeed: false,
        supportsSearch: false,
        supportsAuthentication: false,
        supportsVideoPlayback: false,
        supportsAudioTrackSelection: false,
        supportsSubtitleSelection: false,
        supportsQualitySelection: false,
        supportsResume: false,
        supportsPlaylists: false,
        supportsOfflineMode: false,
        verifiedOnTargetMgu: false,
        reason: provider.notes
    };
}

module.exports = {
    PROVIDERS: PROVIDERS,
    getProvider: getProvider,
    listProviders: listProviders,
    capabilityRecord: capabilityRecord
};
