'use strict';

/*
 * RUTUBE official Showcase API catalogue adapter.
 * This module handles feed tabs/resources and paginated catalogue cards.
 * It does not extract stream URLs or replace the official RUTUBE player.
 */

var Url = require('url').URL;
var contentModel = require('./content-model');

function adapterError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function rutubeApiUrl(value) {
    var raw = clean(value, 2048);
    if (!raw) return '';
    try {
        var parsed = new Url(raw);
        var host = parsed.hostname.toLowerCase();
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
            !(host === 'rutube.ru' || host.slice(-10) === '.rutube.ru')) return '';
        return parsed.toString();
    } catch (ignore) { return ''; }
}

function parseDuration(value) {
    if (Number.isFinite(value) && value >= 0) return value;
    var text = clean(value, 32);
    if (!text) return null;
    if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
    var parts = text.split(':');
    if (parts.length < 2 || parts.length > 3) return null;
    var seconds = 0;
    for (var i = 0; i < parts.length; i += 1) {
        if (!/^\d+(\.\d+)?$/.test(parts[i])) return null;
        seconds = seconds * 60 + Number(parts[i]);
    }
    return seconds;
}

function safeSlug(value) {
    var slug = clean(value, 100);
    return /^[a-zA-Z0-9_-]+$/.test(slug) ? slug : '';
}

function normalizeResource(resource) {
    if (!resource || typeof resource !== 'object') return null;
    var url = rutubeApiUrl(resource.url);
    if (!url) return null;
    var type = resource.content_type && (resource.content_type.type || resource.content_type.name);
    return {
        id: clean(resource.id || resource.object_id, 120),
        objectId: clean(resource.object_id, 120),
        type: clean(type, 48),
        url: url
    };
}

function normalizeShowcase(root) {
    if (!root || typeof root !== 'object' || !Array.isArray(root.tabs)) {
        throw adapterError('RUTUBE_INVALID_SHOWCASE', 'RUTUBE showcase response must contain tabs.');
    }
    return {
        id: clean(root.id, 100),
        slug: clean(root.slug, 100),
        title: clean(root.name || root.title, 180),
        description: clean(root.meta_description, 600),
        tabs: root.tabs.map(function (tab, index) {
            var resources = Array.isArray(tab && tab.resources) ? tab.resources : [];
            return {
                id: clean(tab && tab.id || 'tab-' + index, 100),
                slug: clean(tab && tab.slug, 100),
                title: clean(tab && tab.name, 180),
                sort: clean(tab && tab.sort, 40),
                resources: resources.map(normalizeResource).filter(Boolean),
                externalLink: rutubeApiUrl(tab && tab.link)
            };
        }).filter(function (tab) { return !!tab.title; })
    };
}

function mapCard(card, index) {
    if (!card || typeof card !== 'object') return null;
    var id = clean(card.id || card.video_id || card.uuid, 180);
    var title = clean(card.title || card.name, 180);
    if (!id || !title) return null;
    var type = card.is_live === true || card.video_type === 'live' ? 'live' : 'video';
    var author = card.author && typeof card.author === 'object'
        ? (card.author.name || card.author.username) : card.author;
    var embedId = /^[a-f0-9]{16,64}$/i.test(id) ? id : '';
    return {
        id: id,
        type: type,
        title: title,
        subtitle: clean(author || card.channel_name, 160),
        summary: clean(card.description, 1200),
        thumbnail: clean(card.thumbnail_url || card.picture, 2048),
        durationSeconds: parseDuration(card.duration),
        publishedAt: clean(card.publication_ts || card.created_ts || card.created, 48),
        views: Number.isFinite(card.views) ? card.views : (Number.isFinite(card.view_count) ? card.view_count : null),
        playable: !!embedId,
        serviceData: {
            resourceIndex: index,
            officialPlayerUrl: embedId ? 'https://rutube.ru/play/embed/' + embedId : '',
            requiresProviderPlayer: true
        }
    };
}

function appendOriginFilter(url) {
    if (!url) return '';
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'origin__type=rtb,rst';
}

function createRutubeShowcaseAdapter(options) {
    options = options || {};
    var http = options.http;
    var configuredSlug = safeSlug(options.showcaseSlug);
    var cardCache = Object.create(null);

    function getJson(url) {
        var safe = rutubeApiUrl(url);
        if (!safe) return Promise.reject(adapterError('RUTUBE_URL_REJECTED', 'RUTUBE API URL is outside the approved HTTPS host.'));
        if (!http || typeof http.getJson !== 'function') {
            return Promise.reject(adapterError('RUTUBE_HTTP_UNAVAILABLE', 'No HTTP JSON transport was supplied to the RUTUBE adapter.'));
        }
        return Promise.resolve().then(function () { return http.getJson(safe, { timeoutMs: 12000 }); });
    }

    return {
        sections: function (args) {
            var slug = safeSlug(args && args.showcaseSlug) || configuredSlug;
            if (!slug) return Promise.reject(adapterError('RUTUBE_SHOWCASE_REQUIRED', 'Set a provider-approved RUTUBE showcase slug before loading its catalogue.'));
            return getJson('https://rutube.ru/api/feeds/' + encodeURIComponent(slug) + '?format=json')
                .then(function (root) { return normalizeShowcase(root); })
                .then(function (showcase) {
                    return {
                        showcase: showcase,
                        sections: showcase.tabs.map(function (tab) {
                            return {
                                id: tab.id,
                                title: tab.title,
                                kind: 'showcase-tab',
                                childrenAvailable: tab.resources.length > 0,
                                resources: tab.resources
                            };
                        })
                    };
                });
        },

        catalogue: function (args) {
            var resourceUrl = rutubeApiUrl(args && args.pageToken) || rutubeApiUrl(args && args.resourceUrl);
            if (!resourceUrl) {
                return Promise.reject(adapterError('RUTUBE_RESOURCE_REQUIRED', 'A resource URL from an approved Showcase API response is required.'));
            }
            var requestUrl = resourceUrl.indexOf('origin__type=') >= 0 ? resourceUrl : appendOriginFilter(resourceUrl);
            return getJson(requestUrl).then(function (response) {
                var results = response && Array.isArray(response.results) ? response.results : null;
                if (!results) throw adapterError('RUTUBE_INVALID_RESOURCE', 'RUTUBE resource response has no results array.');
                var cards = results.map(mapCard).filter(Boolean);
                cards.forEach(function (card) { cardCache[card.id] = card; });
                return {
                    page: {
                        id: clean(args && args.resourceId, 120),
                        title: clean(args && args.title, 180),
                        layout: 'grid',
                        items: cards,
                        next: rutubeApiUrl(response.next) || '',
                        hasMore: response.has_next === true && !!rutubeApiUrl(response.next)
                    },
                    nextPage: rutubeApiUrl(response.next) || ''
                };
            });
        },

        details: function (args) {
            var id = clean(args && args.id, 180);
            var card = cardCache[id];
            if (!card) return Promise.reject(adapterError('RUTUBE_CARD_NOT_CACHED', 'Откройте карточку из загруженного каталога RUTUBE.'));
            return Promise.resolve(card);
        },

        playback: function (args) {
            var id = clean(args && args.id, 180);
            if (!/^[a-f0-9]{16,64}$/i.test(id)) {
                return Promise.reject(adapterError('RUTUBE_VIDEO_ID_INVALID', 'RUTUBE video id is invalid.'));
            }
            return Promise.resolve({
                mode: 'provider-owned-player',
                providerId: 'rutube',
                playerUrl: 'https://rutube.ru/play/embed/' + id,
                requiresProviderPlayer: true,
                preserveProviderAdvertising: true
            });
        }
    };
}

module.exports = {
    createRutubeShowcaseAdapter: createRutubeShowcaseAdapter,
    rutubeApiUrl: rutubeApiUrl,
    normalizeShowcase: normalizeShowcase,
    mapCard: mapCard,
    parseDuration: parseDuration,
    appendOriginFilter: appendOriginFilter
};
