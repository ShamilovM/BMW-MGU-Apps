'use strict';

/*
 * Service-specific UX, catalogue and authentication capabilities.
 * These are requirements/known routes, not declarations that an adapter is live.
 */

var EXPERIENCES = {
    youtube: {
        providerId: 'youtube',
        auth: { mode: 'device-code', status: 'documented', passwordOnDevice: false },
        catalogue: ['home', 'explore', 'subscriptions', 'history', 'watch-later', 'liked', 'playlists', 'channels', 'search', 'shorts', 'live'],
        contentTypes: ['video', 'short', 'live', 'channel', 'playlist'],
        playback: { mode: 'authorization-dependent', customDecoder: 'unverified', providerBranding: true },
        accountFeatures: ['subscriptions', 'history', 'watch-later', 'liked', 'playlists'],
        providerNotes: 'TV device authorization and YouTube Data API provide account/catalogue primitives; Data API access does not itself grant a native video stream.'
    },
    rutube: {
        providerId: 'rutube',
        auth: { mode: 'partner-or-provider-flow', status: 'not-documented-for-general-native-clients', passwordOnDevice: false },
        catalogue: ['showcases', 'home', 'topics', 'tv-shows', 'movies', 'top', 'live', 'channels', 'playlists', 'search'],
        contentTypes: ['video', 'short', 'live', 'tv-show', 'episode', 'movie', 'channel', 'playlist', 'person', 'tag'],
        playback: { mode: 'official-player-integration', customDecoder: 'requires-provider-approval', preserveAds: true },
        accountFeatures: ['subscriptions', 'history', 'playlists', 'watch-later', 'liked'],
        providerNotes: 'Official Showcase API documents partner-facing shelves/tabs/resources and paginated cards; custom integration guidance requires preserving the official player/ad behavior.'
    },
    vkvideo: {
        providerId: 'vkvideo',
        auth: { mode: 'vk-id-oauth', status: 'provider-oauth', passwordOnDevice: false },
        catalogue: ['video-library', 'albums', 'community-videos', 'user-videos', 'clips', 'search', 'comments'],
        contentTypes: ['video', 'clip', 'live', 'channel', 'album', 'playlist'],
        playback: { mode: 'provider-authorized-player', customDecoder: 'unverified', embed: 'provider-specific' },
        accountFeatures: ['video-library', 'albums', 'comments', 'likes'],
        providerNotes: 'VK official schema documents user-token video.get, video.getAlbums and video.getComments; availability/search/playback must be mapped to currently documented methods and permissions.'
    },
    msx: {
        providerId: 'msx',
        auth: { mode: 'portal-managed', status: 'per-portal', passwordOnDevice: false },
        catalogue: ['start-parameter', 'menu', 'content-pages', 'nested-pages', 'search-portal-defined'],
        contentTypes: ['video', 'audio', 'image', 'text', 'link', 'collection', 'menu'],
        playback: { mode: 'action-resolver', customDecoder: 'per-action-and-format', plugins: 'sandbox-required' },
        accountFeatures: ['portal-defined'],
        providerNotes: 'MSX is a JSON media-page runtime rather than a central account/catalogue service; each portal defines its own navigation and authentication.'
    },
    zona: {
        providerId: 'zona',
        auth: { mode: 'msx-portal-managed', status: 'portal-managed', passwordOnDevice: false },
        catalogue: ['zona-msx-home', 'movies', 'series', 'categories', 'search', 'continue-watching', 'favorites'],
        contentTypes: ['movie', 'series', 'episode', 'collection', 'video'],
        playback: { mode: 'msx-portal-action', customDecoder: 'portal-dependent', plugins: 'sandbox-required' },
        accountFeatures: ['profile', 'favorites', 'watch-progress'],
        providerNotes: 'Zona documents an MSX installation/start parameter at m.zona.ms. Treat Zona as a dedicated native MSX portal profile, not as an undocumented generic streaming API.'
    }
};

function getExperience(providerId) {
    return EXPERIENCES[providerId] || null;
}

function listExperiences() {
    return Object.keys(EXPERIENCES).map(function (key) { return EXPERIENCES[key]; });
}

module.exports = {
    EXPERIENCES: EXPERIENCES,
    getExperience: getExperience,
    listExperiences: listExperiences
};
