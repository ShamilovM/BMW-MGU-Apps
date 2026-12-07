'use strict';

/*
 * YouTube Data API v3 catalogue/account adapter.
 * Catalogue metadata is intentionally separated from video playback: Data API
 * responses do not authorize a custom decoder to fetch the media stream.
 */

var querystring = require('querystring');

function apiError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function parseIsoDuration(value) {
    var text = clean(value, 64);
    var match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(text);
    if (!match) return null;
    return (Number(match[1] || 0) * 3600) + (Number(match[2] || 0) * 60) + Number(match[3] || 0);
}

function firstThumbnail(snippet) {
    var thumbs = snippet && snippet.thumbnails || {};
    return (thumbs.maxres && thumbs.maxres.url) ||
        (thumbs.standard && thumbs.standard.url) ||
        (thumbs.high && thumbs.high.url) ||
        (thumbs.medium && thumbs.medium.url) ||
        (thumbs.default && thumbs.default.url) || '';
}

function mapSearchItem(item) {
    if (!item || !item.id || !item.snippet) return null;
    var kind = String(item.id.kind || '');
    var contentId = item.id.videoId || item.id.channelId || item.id.playlistId;
    var type = kind.indexOf('video') >= 0 ? 'video' :
        (kind.indexOf('channel') >= 0 ? 'channel' :
            (kind.indexOf('playlist') >= 0 ? 'playlist' : 'unknown'));
    if (!contentId) return null;
    return {
        id: String(contentId),
        type: type,
        title: clean(item.snippet.title, 180),
        subtitle: clean(item.snippet.channelTitle, 160),
        summary: clean(item.snippet.description, 1200),
        thumbnail: firstThumbnail(item.snippet),
        publishedAt: clean(item.snippet.publishedAt, 48),
        playable: false,
        serviceData: {
            resourceKind: type,
            channelId: clean(item.snippet.channelId, 120),
            providerPage: type === 'video' ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(contentId) : ''
        }
    };
}

function mapVideo(item) {
    if (!item || !item.id || !item.snippet) return null;
    return {
        id: String(item.id),
        type: item.snippet.liveBroadcastContent === 'live' ? 'live' : 'video',
        title: clean(item.snippet.title, 180),
        subtitle: clean(item.snippet.channelTitle, 160),
        summary: clean(item.snippet.description, 1200),
        thumbnail: firstThumbnail(item.snippet),
        publishedAt: clean(item.snippet.publishedAt, 48),
        durationSeconds: parseIsoDuration(item.contentDetails && item.contentDetails.duration),
        views: item.statistics && Number.isFinite(Number(item.statistics.viewCount)) ? Number(item.statistics.viewCount) : null,
        isLive: item.snippet.liveBroadcastContent === 'live',
        playable: false,
        serviceData: {
            channelId: clean(item.snippet.channelId, 120),
            providerPage: 'https://www.youtube.com/watch?v=' + encodeURIComponent(item.id),
            playbackNote: 'YouTube Data API provides metadata, not a raw media stream.'
        }
    };
}

function mapPlaylistItem(item) {
    if (!item || !item.snippet || !item.snippet.resourceId) return null;
    var videoId = item.snippet.resourceId.videoId;
    if (!videoId) return null;
    return {
        id: String(videoId),
        type: 'video',
        title: clean(item.snippet.title, 180),
        subtitle: clean(item.snippet.videoOwnerChannelTitle || item.snippet.channelTitle, 160),
        summary: clean(item.snippet.description, 1200),
        thumbnail: firstThumbnail(item.snippet),
        publishedAt: clean(item.snippet.publishedAt, 48),
        playable: false,
        serviceData: { providerPage: 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId) }
    };
}

function createYouTubeDataAdapter(options) {
    options = options || {};
    var http = options.http;
    var apiKey = clean(options.apiKey, 256);
    var accessToken = typeof options.getAccessToken === 'function' ? options.getAccessToken : function () { return null; };
    var regionCode = /^[A-Z]{2}$/.test(clean(options.regionCode, 2).toUpperCase())
        ? clean(options.regionCode, 2).toUpperCase() : '';
    var language = /^[a-z]{2}(?:-[A-Z]{2})?$/.test(clean(options.language, 5))
        ? clean(options.language, 5) : 'ru';

    function request(path, params, requiresAuth) {
        if (!http || typeof http.getJson !== 'function') {
            return Promise.reject(apiError('YOUTUBE_HTTP_UNAVAILABLE', 'No HTTP JSON transport was supplied.'));
        }
        var query = Object.assign({ part: 'snippet', maxResults: 25, hl: language }, params || {});
        Object.keys(query).forEach(function (key) {
            if (query[key] === undefined || query[key] === null || query[key] === '') delete query[key];
        });
        var headers = {};
        return Promise.resolve(requiresAuth ? accessToken() : null).then(function (token) {
            if (requiresAuth && !token) throw apiError('YOUTUBE_SIGN_IN_REQUIRED', 'Войдите в YouTube, чтобы открыть этот раздел.');
            if (token) headers.Authorization = 'Bearer ' + token;
            else if (apiKey) query.key = apiKey;
            else throw apiError('YOUTUBE_API_KEY_REQUIRED', 'Для публичного каталога YouTube не настроен ограниченный API key.');
            var url = 'https://youtube.googleapis.com/youtube/v3/' + path + '?' + querystring.stringify(query);
            return http.getJson(url, { headers: headers, timeoutMs: 12000 });
        }).then(function (response) {
            if (response && response.error) {
                var detail = response.error.message || 'YouTube Data API request failed.';
                throw apiError('YOUTUBE_API_ERROR', clean(detail, 240));
            }
            return response || {};
        });
    }

    function pageResponse(items, nextPageToken, pageTitle, pageId) {
        return {
            page: {
                id: pageId || 'youtube-page',
                title: pageTitle || 'YouTube',
                layout: 'grid',
                items: items.filter(Boolean),
                nextPage: clean(nextPageToken, 300),
                hasMore: !!nextPageToken
            }
        };
    }

    return {
        sections: function () {
            return Promise.resolve(accessToken()).then(function (token) {
                var sections = [
                    { id: 'home', title: 'Популярное', kind: 'feed' },
                    { id: 'popular', title: 'В тренде', kind: 'feed' },
                    { id: 'search', title: 'Поиск', kind: 'search' }
                ];
                if (token) {
                    sections.push(
                        { id: 'subscriptions', title: 'Подписки', kind: 'account', requiresSignIn: true },
                        { id: 'playlists', title: 'Плейлисты', kind: 'account', requiresSignIn: true },
                        { id: 'liked', title: 'Понравившиеся', kind: 'account', requiresSignIn: true },
                        { id: 'channels', title: 'Каналы', kind: 'account', requiresSignIn: true }
                    );
                }
                return { sections: sections, account: { state: token ? 'signed-in' : 'signed-out' } };
            });
        },

        home: function (args) {
            args = args || {};
            return request('videos', {
                chart: 'mostPopular',
                regionCode: regionCode,
                videoCategoryId: clean(args.categoryId, 20) || undefined,
                pageToken: clean(args.pageToken, 300) || undefined,
                maxResults: 25,
                part: 'snippet,contentDetails,statistics'
            }, false).then(function (response) {
                return {
                    items: (response.items || []).map(mapVideo).filter(Boolean),
                    nextPage: clean(response.nextPageToken, 300)
                };
            });
        },

        search: function (args) {
            args = args || {};
            var query = clean(args.query, 160);
            if (query.length < 2) throw apiError('INVALID_QUERY', 'Введите не менее двух символов.');
            return request('search', {
                q: query,
                type: clean(args.type, 40) || 'video,channel,playlist',
                order: clean(args.order, 20) || 'relevance',
                regionCode: regionCode,
                pageToken: clean(args.pageToken, 300) || undefined,
                maxResults: 25
            }, false).then(function (response) {
                return {
                    items: (response.items || []).map(mapSearchItem).filter(Boolean),
                    nextPage: clean(response.nextPageToken, 300)
                };
            });
        },

        details: function (args) {
            var id = clean(args && args.id, 180);
            if (!id) throw apiError('YOUTUBE_VIDEO_ID_REQUIRED', 'Не указан идентификатор видео.');
            return request('videos', {
                id: id,
                part: 'snippet,contentDetails,statistics,liveStreamingDetails,status'
            }, false).then(function (response) {
                var item = response.items && response.items[0];
                if (!item) throw apiError('YOUTUBE_VIDEO_NOT_FOUND', 'Видео не найдено или недоступно.');
                return mapVideo(item);
            });
        },

        collection: function (args) {
            args = args || {};
            var kind = clean(args.collectionType, 32);
            var id = clean(args.collectionId, 180);
            if (kind === 'playlist') {
                return request('playlistItems', {
                    playlistId: id,
                    pageToken: clean(args.pageToken, 300) || undefined,
                    part: 'snippet,contentDetails',
                    maxResults: 25
                }, false).then(function (response) {
                    return pageResponse((response.items || []).map(mapPlaylistItem), response.nextPageToken, clean(args.title, 180) || 'Плейлист', id);
                });
            }
            if (kind === 'channel') {
                return request('channels', { id: id, part: 'snippet,contentDetails,statistics' }, false).then(function (response) {
                    var channel = response.items && response.items[0];
                    if (!channel) throw apiError('YOUTUBE_CHANNEL_NOT_FOUND', 'Канал не найден.');
                    var uploads = channel.contentDetails && channel.contentDetails.relatedPlaylists && channel.contentDetails.relatedPlaylists.uploads;
                    if (!uploads) throw apiError('YOUTUBE_UPLOADS_UNAVAILABLE', 'У канала отсутствует доступный список публикаций.');
                    return request('playlistItems', {
                        playlistId: uploads,
                        pageToken: clean(args.pageToken, 300) || undefined,
                        part: 'snippet,contentDetails',
                        maxResults: 25
                    }, false).then(function (items) {
                        return pageResponse((items.items || []).map(mapPlaylistItem), items.nextPageToken, channel.snippet && channel.snippet.title, id);
                    });
                });
            }
            throw apiError('YOUTUBE_COLLECTION_UNSUPPORTED', 'Этот тип коллекции YouTube пока не поддерживается.');
        },

        accountPage: function (args) {
            var area = clean(args && args.area, 40);
            if (area === 'subscriptions' || area === 'channels') {
                return request('subscriptions', {
                    mine: true, order: 'alphabetical', part: 'snippet,contentDetails',
                    pageToken: clean(args && args.pageToken, 300) || undefined
                }, true).then(function (response) {
                    var items = (response.items || []).map(function (item) {
                        var channel = item.snippet && item.snippet.resourceId;
                        return channel ? {
                            id: clean(channel.channelId, 140), type: 'channel',
                            title: clean(item.snippet.title, 180),
                            subtitle: 'Подписка', thumbnail: firstThumbnail(item.snippet),
                            playable: false
                        } : null;
                    }).filter(Boolean);
                    return pageResponse(items, response.nextPageToken, 'Подписки', 'subscriptions');
                });
            }
            if (area === 'playlists') {
                return request('playlists', {
                    mine: true, part: 'snippet,contentDetails',
                    pageToken: clean(args && args.pageToken, 300) || undefined
                }, true).then(function (response) {
                    return pageResponse((response.items || []).map(function (item) {
                        return {
                            id: clean(item.id, 120), type: 'playlist',
                            title: clean(item.snippet && item.snippet.title, 180),
                            subtitle: 'Плейлист',
                            thumbnail: firstThumbnail(item.snippet),
                            summary: clean(item.snippet && item.snippet.description, 600),
                            playable: false
                        };
                    }).filter(Boolean), response.nextPageToken, 'Мои плейлисты', 'my-playlists');
                });
            }
            if (area === 'liked') {
                return request('videos', {
                    myRating: 'like', part: 'snippet,contentDetails,statistics',
                    pageToken: clean(args && args.pageToken, 300) || undefined
                }, true).then(function (response) {
                    return pageResponse((response.items || []).map(mapVideo), response.nextPageToken, 'Понравившиеся', 'liked');
                });
            }
            return Promise.reject(apiError('YOUTUBE_ACCOUNT_SECTION_UNAVAILABLE', 'Этот раздел не предоставляется YouTube Data API для DriveMedia.'));
        },

        playback: function (args) {
            var id = clean(args && args.id, 32);
            if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
                return Promise.reject(apiError('YOUTUBE_VIDEO_ID_INVALID', 'YouTube video id is invalid.'));
            }
            return Promise.resolve({
                mode: 'provider-owned-player',
                providerId: 'youtube',
                authorized: true,
                playerUrl: 'https://www.youtube.com/embed/' + encodeURIComponent(id) + '?playsinline=1',
                requiresProviderPlayer: true,
                preserveProviderAdvertising: true,
                integration: 'official-embedded-player',
                note: 'YouTube Data API supplies catalogue metadata; video playback remains inside the official embedded YouTube player.'
            });
        }
    };
}

module.exports = {
    createYouTubeDataAdapter: createYouTubeDataAdapter,
    parseIsoDuration: parseIsoDuration,
    mapSearchItem: mapSearchItem,
    mapVideo: mapVideo
};
