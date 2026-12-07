'use strict';

/*
 * Provider-neutral catalogue model preserving service-specific content semantics.
 */

var Url = require('url').URL;
var TYPES = ['video', 'short', 'live', 'movie', 'series', 'episode', 'channel', 'playlist', 'album', 'collection', 'person', 'tag', 'audio', 'image', 'text', 'link', 'menu', 'unknown'];

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function safeUrl(value) {
    var raw = clean(value, 2048);
    if (!raw) return '';
    try {
        var parsed = new Url(raw);
        if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) return '';
        return parsed.toString();
    } catch (ignore) { return ''; }
}

function finite(value, minimum) {
    return Number.isFinite(value) && value >= (minimum || 0) ? value : null;
}

function normalizeItem(item, providerId) {
    if (!item || typeof item !== 'object') return null;
    var type = TYPES.indexOf(item.type) >= 0 ? item.type : 'unknown';
    var id = clean(item.id || item.key, 180);
    var title = clean(item.title || item.name, 180);
    if (!id || !title) return null;
    var badges = Array.isArray(item.badges) ? item.badges.map(function (v) { return clean(v, 32); }).filter(Boolean).slice(0, 12) : [];
    var genres = Array.isArray(item.genres) ? item.genres.map(function (v) { return clean(v, 48); }).filter(Boolean).slice(0, 20) : [];
    return {
        id: id,
        providerId: providerId,
        type: type,
        title: title,
        subtitle: clean(item.subtitle || item.author || item.channel, 160),
        summary: clean(item.summary || item.description, 1200),
        artwork: {
            poster: safeUrl(item.poster || item.posterUrl || item.thumbnail),
            landscape: safeUrl(item.landscape || item.thumbnailUrl || item.image || item.thumbnail),
            logo: safeUrl(item.logo)
        },
        durationSeconds: finite(item.durationSeconds),
        progressSeconds: finite(item.progressSeconds),
        publishedAt: clean(item.publishedAt, 48),
        year: finite(item.year, 1888),
        ageRating: clean(item.ageRating, 24),
        genres: genres,
        badges: badges,
        seasonNumber: finite(item.seasonNumber, 1),
        episodeNumber: finite(item.episodeNumber, 1),
        views: finite(item.views),
        rating: finite(item.rating),
        isLive: item.isLive === true || type === 'live',
        isExplicit: item.isExplicit === true,
        requiresSignIn: item.requiresSignIn === true,
        playable: item.playable === true,
        childrenAvailable: item.childrenAvailable === true,
        serviceData: item.serviceData && typeof item.serviceData === 'object' ? item.serviceData : null
    };
}

function normalizeShelf(shelf, providerId) {
    if (!shelf || typeof shelf !== 'object') return null;
    var items = Array.isArray(shelf.items) ? shelf.items : [];
    return {
        id: clean(shelf.id, 100),
        title: clean(shelf.title || shelf.name, 180),
        kind: clean(shelf.kind || 'standard', 40),
        items: items.map(function (item) { return normalizeItem(item, providerId); }).filter(Boolean),
        nextPage: clean(shelf.nextPage || shelf.next, 300),
        hasMore: shelf.hasMore === true || !!shelf.nextPage || !!shelf.next
    };
}

function normalizePage(page, providerId) {
    if (!page || typeof page !== 'object') return null;
    var shelves = Array.isArray(page.shelves) ? page.shelves : [];
    var items = Array.isArray(page.items) ? page.items : [];
    return {
        id: clean(page.id, 120),
        title: clean(page.title || page.name, 180),
        layout: clean(page.layout || 'grid', 32),
        shelves: shelves.map(function (shelf) { return normalizeShelf(shelf, providerId); }).filter(Boolean),
        items: items.map(function (item) { return normalizeItem(item, providerId); }).filter(Boolean),
        nextPage: clean(page.nextPage || page.next, 300),
        hasMore: page.hasMore === true || !!page.nextPage || !!page.next
    };
}

module.exports = {
    TYPES: TYPES,
    safeUrl: safeUrl,
    normalizeItem: normalizeItem,
    normalizeShelf: normalizeShelf,
    normalizePage: normalizePage
};
