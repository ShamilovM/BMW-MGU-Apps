'use strict';

/*
 * Shared native provider orchestration for DriveMedia.
 * No browser, iframe, scraper or downloader is started here. Provider-specific
 * adapters are injected by the MGU service layer; the HMI sees normalized
 * catalogue items and short-lived playback descriptors only.
 */

var providers = require('./providers');
var contentModel = require('./content-model');
var Url = require('url').URL;

function providerError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function cleanString(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength || 240);
}

function normalizeItem(item, providerId) {
    var normalized = contentModel.normalizeItem(item, providerId);
    if (!normalized) return null;
    return {
        id: normalized.id,
        providerId: providerId,
        type: normalized.type,
        title: normalized.title,
        subtitle: normalized.subtitle,
        description: normalized.summary,
        summary: normalized.summary,
        thumbnail: normalized.artwork.landscape || normalized.artwork.poster,
        artwork: normalized.artwork,
        durationSeconds: normalized.durationSeconds,
        publishedAt: normalized.publishedAt,
        kind: normalized.type,
        progressSeconds: normalized.progressSeconds === null ? 0 : normalized.progressSeconds,
        ageRating: normalized.ageRating,
        genres: normalized.genres,
        badges: normalized.badges,
        year: normalized.year,
        seasonNumber: normalized.seasonNumber,
        episodeNumber: normalized.episodeNumber,
        views: normalized.views,
        isLive: normalized.isLive,
        isExplicit: normalized.isExplicit,
        requiresSignIn: normalized.requiresSignIn,
        playable: normalized.playable,
        childrenAvailable: normalized.childrenAvailable,
        serviceData: normalized.serviceData
    };
}

function normalizeHttpsUrl(value) {
    var raw = cleanString(value, 2048);
    if (!raw) return '';
    try {
        var parsed = new Url(raw);
        if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) return '';
        return parsed.toString();
    } catch (error) {
        return '';
    }
}

function normalizePlayable(result, providerId) {
    if (!result || typeof result !== 'object' || result.playable !== true) {
        throw providerError('NOT_PLAYABLE', 'Провайдер не вернул подтверждённый воспроизводимый источник.');
    }
    if (result.drm === true) {
        throw providerError('DRM_PROTECTED', 'Для этого материала требуется DRM-поддержка, которая не подтверждена в DriveMedia.');
    }
    var url = normalizeHttpsUrl(result.url || result.manifestUrl);
    if (!url) {
        throw providerError('INVALID_MEDIA_URL', 'Провайдер вернул недопустимый или небезопасный адрес медиапотока.');
    }
    var mediaType = result.mediaType === 'audio' ? 'audio' : 'video';
    return {
        providerId: providerId,
        mediaType: mediaType,
        url: url,
        mimeType: cleanString(result.mimeType, 100),
        container: cleanString(result.container, 24),
        codecs: Array.isArray(result.codecs)
            ? result.codecs.map(function (codec) { return cleanString(codec, 48); }).filter(Boolean).slice(0, 8)
            : [],
        width: Number.isFinite(result.width) && result.width > 0 ? Math.floor(result.width) : null,
        height: Number.isFinite(result.height) && result.height > 0 ? Math.floor(result.height) : null,
        bitrate: Number.isFinite(result.bitrate) && result.bitrate > 0 ? Math.floor(result.bitrate) : null,
        durationSeconds: Number.isFinite(result.durationSeconds) && result.durationSeconds >= 0
            ? result.durationSeconds : null,
        expiresAt: Number.isFinite(result.expiresAt) ? result.expiresAt : null,
        drm: false,
        volatile: true
    };
}

function createProviderEngine(adapters, options) {
    adapters = adapters || {};
    options = options || {};

    function getAdapter(providerId) {
        var provider = providers.getProvider(providerId);
        if (!provider) throw providerError('UNKNOWN_PROVIDER', 'Неизвестный видеосервис: ' + providerId);
        var adapter = adapters[providerId];
        if (!adapter) {
            throw providerError('ADAPTER_UNAVAILABLE', 'Адаптер ' + provider.name + ' ещё не подключён.');
        }
        return adapter;
    }

    function invoke(providerId, operation, args) {
        var adapter;
        try {
            adapter = getAdapter(providerId);
        } catch (error) {
            return Promise.reject(error);
        }
        if (!adapter || typeof adapter[operation] !== 'function') {
            return Promise.reject(providerError(
                'CAPABILITY_UNAVAILABLE',
                'Операция "' + operation + '" не поддерживается адаптером ' + providerId + '.'
            ));
        }
        return Promise.resolve().then(function () {
            return adapter[operation](args || {});
        });
    }

    function listItems(providerId, operation, args) {
        return invoke(providerId, operation, args).then(function (response) {
            var items = Array.isArray(response) ? response : (response && response.items);
            if (!Array.isArray(items)) {
                throw providerError('INVALID_PROVIDER_RESPONSE', 'Провайдер вернул некорректный список.');
            }
            return {
                providerId: providerId,
                items: items.map(function (item) { return normalizeItem(item, providerId); }).filter(Boolean),
                nextPage: response && !Array.isArray(response) ? cleanString(response.nextPage, 300) : '',
                fetchedAt: Date.now()
            };
        });
    }

    function page(providerId, operation, args) {
        return invoke(providerId, operation, args).then(function (response) {
            var raw = response && response.page ? response.page : response;
            var normalized = contentModel.normalizePage(raw, providerId);
            if (!normalized) {
                throw providerError('INVALID_PROVIDER_RESPONSE', 'Провайдер вернул некорректную страницу каталога.');
            }
            return {
                providerId: providerId,
                page: normalized,
                account: response && response.account ? response.account : null,
                fetchedAt: Date.now()
            };
        });
    }

    function sectionList(providerId, operation, args) {
        return invoke(providerId, operation, args).then(function (response) {
            var sections = Array.isArray(response) ? response : (response && response.sections);
            if (!Array.isArray(sections)) {
                throw providerError('INVALID_PROVIDER_RESPONSE', 'Провайдер вернул некорректную структуру разделов.');
            }
            return {
                providerId: providerId,
                sections: sections.map(function (section, index) {
                    return {
                        id: cleanString(section && section.id || 'section-' + index, 120),
                        title: cleanString(section && (section.title || section.name), 180),
                        kind: cleanString(section && section.kind || 'catalogue', 40),
                        badge: cleanString(section && section.badge, 32),
                        requiresSignIn: !!(section && section.requiresSignIn),
                        childrenAvailable: !!(section && section.childrenAvailable),
                        resources: Array.isArray(section && section.resources) ? section.resources.map(function (resource) {
                            return {
                                id: cleanString(resource && resource.id, 120),
                                objectId: cleanString(resource && resource.objectId, 120),
                                type: cleanString(resource && resource.type, 48),
                                url: normalizeHttpsUrl(resource && resource.url)
                            };
                        }).filter(function (resource) { return !!resource.url; }) : []
                    };
                }).filter(function (section) { return !!section.title; }),
                fetchedAt: Date.now()
            };
        });
    }

    return {
        providers: providers.listProviders(),

        status: function (providerId) {
            var provider = providers.getProvider(providerId);
            if (!provider) return null;
            var adapter = adapters[providerId];
            var operations = adapter ? Object.keys(adapter).filter(function (key) {
                return typeof adapter[key] === 'function';
            }).sort() : [];
            return {
                providerId: providerId,
                status: adapter ? 'adapter-loaded-unverified' : provider.status,
                operations: operations,
                capabilities: providers.capabilityRecord(providerId, adapter),
                verifiedOnTargetMgu: false
            };
        },

        home: function (providerId, args) {
            return listItems(providerId, 'home', args);
        },

        sections: function (providerId, args) {
            return sectionList(providerId, 'sections', args);
        },

        catalogue: function (providerId, sectionId, args) {
            return page(providerId, 'catalogue', Object.assign({}, args || {}, { sectionId: cleanString(sectionId, 120) }));
        },

        collection: function (providerId, collectionId, collectionType, args) {
            return page(providerId, 'collection', Object.assign({}, args || {}, {
                collectionId: cleanString(collectionId, 180),
                collectionType: cleanString(collectionType, 40)
            }));
        },

        accountPage: function (providerId, area, args) {
            return page(providerId, 'accountPage', Object.assign({}, args || {}, { area: cleanString(area, 80) }));
        },

        related: function (providerId, itemId, args) {
            return page(providerId, 'related', Object.assign({}, args || {}, { itemId: cleanString(itemId, 180) }));
        },

        search: function (providerId, query, args) {
            var q = cleanString(query, 160);
            if (q.length < 2) return Promise.reject(providerError('INVALID_QUERY', 'Введите не менее двух символов.'));
            return listItems(providerId, 'search', Object.assign({}, args || {}, { query: q }));
        },

        details: function (providerId, itemId) {
            var id = cleanString(itemId, 180);
            if (!id) return Promise.reject(providerError('INVALID_ITEM_ID', 'Не указан идентификатор материала.'));
            return invoke(providerId, 'details', { id: id }).then(function (item) {
                var normalized = normalizeItem(item, providerId);
                if (!normalized) throw providerError('INVALID_PROVIDER_RESPONSE', 'Провайдер вернул некорректную карточку.');
                return normalized;
            });
        },

        playback: function (providerId, itemId, preferences) {
            var id = cleanString(itemId, 180);
            if (!id) return Promise.reject(providerError('INVALID_ITEM_ID', 'Не указан идентификатор материала.'));
            return invoke(providerId, 'playback', {
                id: id,
                preferences: preferences || {},
                noPersist: true
            }).then(function (result) {
                if (!result || typeof result !== 'object') {
                    throw providerError('INVALID_PLAYBACK_RESPONSE', 'Провайдер вернул некорректный режим воспроизведения.');
                }
                var mode = cleanString(result.mode, 48);
                if (mode === 'provider-owned-player') {
                    var playerUrl = normalizeHttpsUrl(result.playerUrl);
                    if (!playerUrl) throw providerError('INVALID_PLAYER_URL', 'Официальный адрес плеера не прошёл проверку HTTPS.');
                    return {
                        mode: mode,
                        providerId: providerId,
                        playerUrl: playerUrl,
                        requiresProviderPlayer: true,
                        preserveProviderAdvertising: result.preserveProviderAdvertising === true,
                        authorized: result.authorized === true
                    };
                }
                if (mode === 'unavailable') {
                    return {
                        mode: mode,
                        providerId: providerId,
                        authorized: false,
                        reason: cleanString(result.reason, 100),
                        message: cleanString(result.message, 240)
                    };
                }
                if (result.playable === true) {
                    return {
                        mode: 'shared-media-pipeline',
                        descriptor: normalizePlayable(result, providerId)
                    };
                }
                throw providerError('UNSUPPORTED_PLAYBACK_MODE', 'Провайдер вернул неподдерживаемый режим плеера.');
            });
        },

        resolve: function (providerId, itemId, preferences) {
            var id = cleanString(itemId, 180);
            if (!id) return Promise.reject(providerError('INVALID_ITEM_ID', 'Не указан идентификатор материала.'));
            return invoke(providerId, 'resolve', {
                id: id,
                preferences: preferences || {},
                noPersist: true
            }).then(function (result) {
                return normalizePlayable(result, providerId);
            });
        },

        authenticate: function (providerId, args) {
            return invoke(providerId, 'authenticate', args);
        },

        pollAuthentication: function (providerId) {
            return invoke(providerId, 'pollAuthentication', {});
        },

        completeAuthentication: function (providerId, payload) {
            return invoke(providerId, 'completeAuthentication', payload || {});
        },

        refreshAuthentication: function (providerId) {
            return invoke(providerId, 'refreshAuthentication', {});
        },

        authenticationStatus: function (providerId) {
            return invoke(providerId, 'authenticationStatus', {});
        },

        signOut: function (providerId) {
            return invoke(providerId, 'signOut', {});
        }
    };
}

module.exports = {
    createProviderEngine: createProviderEngine,
    normalizeItem: normalizeItem,
    normalizePlayable: normalizePlayable,
    normalizeHttpsUrl: normalizeHttpsUrl,
    cleanString: cleanString,
    providerError: providerError
};
