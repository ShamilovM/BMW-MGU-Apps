'use strict';

/*
 * Native provider registry. Status describes code integration, never guarantees
 * that provider authorization or playback is available on every HMI.
 */

var PROVIDERS = [
    {
        id: 'youtube', name: 'YouTube', family: 'video-platform', adapter: 'youtube',
        integration: 'official-data-api-and-device-oauth', status: 'catalogue-auth-implemented-playback-provider-player-required',
        discovery: 'youtube-data-api', notes: 'Official Data API and limited-input OAuth cover catalogue/account metadata. Video playback must use an allowed YouTube player route; Data API does not expose media streams.'
    },
    {
        id: 'rutube', name: 'Rutube', family: 'video-platform', adapter: 'rutube',
        integration: 'showcase-api', status: 'partner-catalogue-implemented-account-and-player-partner-dependent',
        discovery: 'rutube-showcase-api', notes: 'Showcase tabs/resources/cards and pagination are implemented. General consumer OAuth and approved native playback require provider/partner authorization.'
    },
    {
        id: 'vkvideo', name: 'VK Видео', family: 'video-platform', adapter: 'vkvideo',
        integration: 'vk-api-and-vk-id-oauth', status: 'documented-catalogue-and-oauth-implemented-player-limited',
        discovery: 'vk-api-schema', notes: 'Documented video library/albums/comments and VK ID OAuth are implemented. Search availability and playback are restricted to verified documented methods and provider player support.'
    },
    {
        id: 'msx', name: 'Media Station X', family: 'json-media-platform', adapter: 'msx',
        integration: 'native-msx-json-runtime', status: 'native-json-runtime-implemented-portal-dependent',
        discovery: 'msx-json-api', notes: 'Native menus, content pages and registered actions are rendered by the MSX runtime. Authentication and content availability are defined by each portal.'
    },
    {
        id: 'zona', name: 'ZONA', family: 'msx-portal', adapter: 'zona',
        integration: 'native-msx-portal-profile', status: 'portal-bridge-implemented-portal-dependent',
        discovery: 'zona-msx-start-parameter', notes: 'ZONA is integrated as an MSX portal profile using its documented start parameter. Portal login, catalogue and playback depend on the portal implementation and its permitted actions.'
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

function capabilityRecord(id, adapter) {
    var provider = getProvider(id);
    if (!provider) return null;
    adapter = adapter || {};
    function has(name) { return typeof adapter[name] === 'function'; }
    return {
        providerId: id,
        status: provider.status,
        supportsHomeFeed: has('home'),
        supportsSections: has('sections'),
        supportsCatalogue: has('catalogue'),
        supportsSearch: has('search'),
        supportsDetails: has('details'),
        supportsAuthentication: has('authenticate'),
        supportsAuthenticationStatus: has('authenticationStatus'),
        supportsSignOut: has('signOut'),
        supportsVideoPlayback: has('playback') || has('resolve'),
        supportsAudioTrackSelection: false,
        supportsSubtitleSelection: false,
        supportsQualitySelection: false,
        supportsResume: false,
        supportsPlaylists: has('collection'),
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
