'use strict';

/*
 * VK Video catalogue adapter using only documented VK API methods.
 * A user access token is required. The adapter posts credentials in the
 * request body and never exposes VK's files/direct media URLs to the player.
 */

var querystring = require('querystring');

function vkError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function mapPhoto(photos) {
    if (!Array.isArray(photos)) return '';
    var best = null;
    photos.forEach(function (photo) {
        if (!photo || !photo.url) return;
        var width = Number(photo.width) || 0;
        var height = Number(photo.height) || 0;
        var area = width * height;
        if (!best || area > best.area) best = { url: clean(photo.url, 2048), area: area };
    });
    return best ? best.url : '';
}

function mapVideo(item) {
    if (!item || item.owner_id === undefined || item.id === undefined) return null;
    var isLive = item.live_status === 'started' || item.is_live === true || item.type === 'live';
    var duration = Number(item.duration);
    var views = item.views && Number(item.views.count !== undefined ? item.views.count : item.views);
    return {
        id: String(item.owner_id) + '_' + String(item.id),
        type: isLive ? 'live' : 'video',
        title: clean(item.title, 180) || 'Видео VK',
        subtitle: clean(item.owner_name || item.author, 160),
        summary: clean(item.description, 1200),
        thumbnail: mapPhoto(item.image || item.first_frame),
        durationSeconds: Number.isFinite(duration) && duration >= 0 ? duration : null,
        views: Number.isFinite(views) ? views : null,
        isLive: isLive,
        playable: false,
        requiresSignIn: false,
        serviceData: {
            ownerId: Number(item.owner_id),
            videoId: Number(item.id),
            albumId: item.album_id !== undefined ? Number(item.album_id) : null,
            providerPage: 'https://vk.com/video' + String(item.owner_id) + '_' + String(item.id),
            playbackNote: 'VK metadata API does not itself authorize a custom media decoder.'
        }
    };
}

function extractEmbedUrl(html) {
    var source = clean(html, 12000).replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/').replace(/\\\\\\\//g, '/');
                var match = /^(-?\d+)_([0-9]+)$/.exec(id);
    if (!match) throw vkError('VK_OEMBED_INVALID', 'VK oEmbed response contains no iframe player source.');
    var value = match[1];
    try {
        var parsed = new (require('url').URL)(value);
        var host = parsed.hostname.toLowerCase();
        if (parsed.protocol !== 'https:' || ['vk.com', 'vkvideo.ru'].indexOf(host) < 0 || parsed.pathname !== '/video_ext.php') {
            throw new Error('unapproved player URL');
        }
        if (!parsed.searchParams.get('oid') || !parsed.searchParams.get('id')) throw new Error('missing video identity');
        return parsed.toString();
    } catch (error) {
        throw vkError('VK_OEMBED_PLAYER_REJECTED', 'VK returned an unapproved or malformed player URL.');
    }
}

function createVkVideoAdapter(options) {
    options = options || {};
    var http = options.http;
    var version = clean(options.apiVersion || '5.199', 16);
    var getAccessToken = typeof options.getAccessToken === 'function' ? options.getAccessToken : function () { return null; };
    var getOwnerId = typeof options.getOwnerId === 'function' ? options.getOwnerId : function () { return null; };

    function call(method, params, needsAuth) {
        if (!/^[a-z][a-zA-Z0-9.]{1,63}$/.test(method)) {
            return Promise.reject(vkError('VK_METHOD_REJECTED', 'VK API method is not in the adapter allowlist.'));
        }
        if (!http || typeof http.postForm !== 'function') {
            return Promise.reject(vkError('VK_HTTP_UNAVAILABLE', 'A POST form transport is required; tokens must not be put into URLs.'));
        }
        return Promise.resolve(needsAuth ? getAccessToken() : null).then(function (token) {
            if (needsAuth && !token) throw vkError('VK_SIGN_IN_REQUIRED', 'Войдите в VK, чтобы открыть видеотеку.');
            var form = Object.assign({}, params || {}, { v: version });
            if (token) form.access_token = token;
            return http.postForm('https://api.vk.com/method/' + method, querystring.stringify(form), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                timeoutMs: 12000
            });
        }).then(function (body) {
            if (body && body.error) {
                var message = body.error.error_msg || body.error.message || 'VK API request failed.';
                throw vkError('VK_API_ERROR_' + clean(body.error.error_code, 16), clean(message, 240));
            }
            return body && body.response ? body.response : {};
        });
    }

    function page(items, offset, total, title, id, count) {
        var next = Number(offset || 0) + (items ? items.length : 0);
        var hasMore = Number.isFinite(Number(total)) && next < Number(total);
        return {
            page: {
                id: id || 'vk-page',
                title: title || 'VK Видео',
                layout: 'grid',
                items: (items || []).map(function (item) { return item && item.owner_id !== undefined ? mapVideo(item) : item; }).filter(Boolean),
                nextPage: hasMore ? String(next) : '',
                hasMore: hasMore
            }
        };
    }

    function parseNext(args) {
        var value = args && args.pageToken;
        var n = value === undefined || value === null || value === '' ? 0 : Number(value);
        if (!Number.isInteger(n) || n < 0 || n > 10000000) {
            throw vkError('VK_INVALID_PAGE_TOKEN', 'VK offset is invalid.');
        }
        return n;
    }

    return {
        sections: function () {
            return Promise.all([getAccessToken(), getOwnerId()]).then(function (values) {
                var signedIn = !!values[0];
                var hasOwner = Number.isInteger(Number(values[1])) && Number(values[1]) !== 0;
                var sections = signedIn && hasOwner ? [
                    { id: 'my-videos', title: 'Мои видео', kind: 'account', requiresSignIn: true },
                    { id: 'albums', title: 'Альбомы', kind: 'account', requiresSignIn: true }
                ] : [];
                return {
                    sections: sections,
                    account: { state: signedIn ? (hasOwner ? 'signed-in' : 'identity-incomplete') : 'signed-out' }
                };
            });
        },

        home: function (args) {
            var adapter = this;
            return Promise.resolve(getOwnerId()).then(function (ownerId) {
                var id = Number(ownerId);
                if (!Number.isInteger(id) || id === 0) {
                    throw vkError('VK_ACCOUNT_ID_UNAVAILABLE', 'VK profile ID is unavailable; complete VK ID sign-in first.');
                }
                return adapter.catalogue({ collectionType: 'videos', ownerId: id, pageToken: args && args.pageToken });
            }).then(function (result) {
                return { items: result.page.items, nextPage: result.page.nextPage };
            });
        },

        catalogue: function (args) {
            args = args || {};
            var offset = parseNext(args);
            var count = Math.max(1, Math.min(100, Number(args.count) || 50));
            var ownerId = Number(args.ownerId);
            if (!Number.isInteger(ownerId) || ownerId === 0) {
                return Promise.reject(vkError('VK_OWNER_ID_REQUIRED', 'A signed-in VK user or an explicit community owner ID is required.'));
            }
            if (args.collectionType === 'albums') {
                return call('video.getAlbums', {
                    owner_id: ownerId,
                    count: count,
                    offset: offset,
                    extended: 1
                }, true).then(function (response) {
                    var items = (response.items || []).map(function (album) {
                        return {
                            id: String(ownerId) + ':' + String(album.id),
                            type: 'album',
                            title: clean(album.title, 180),
                            subtitle: 'Альбом VK Видео',
                            summary: clean(album.description, 600),
                            thumbnail: '',
                            playable: false,
                            childrenAvailable: true,
                            serviceData: { ownerId: ownerId, albumId: Number(album.id) }
                        };
                    });
                    return page(items, offset, response.count, 'Альбомы', 'vk-albums', count);
                }).then(function (result) {
                    return result;
                });
            }

            var params = {
                owner_id: ownerId,
                count: count,
                offset: offset,
                extended: 1
            };
            if (Number.isFinite(Number(args.albumId))) params.album_id = Number(args.albumId);
            if (args.videos) params.videos = clean(args.videos, 2000);
            return call('video.get', params, true).then(function (response) {
                return page(response.items || [], offset, response.count, clean(args.title, 180) || 'Видео VK', 'vk-videos', count);
            });
        },

        collection: function (args) {
            args = args || {};
            var type = clean(args.collectionType, 32);
            var id = clean(args.collectionId, 120);
            if (type !== 'album') {
                return Promise.reject(vkError('VK_COLLECTION_UNSUPPORTED', 'Only VK video albums are currently exposed as collections.'));
            }
            var match = /^(-?\\d+):([0-9]+)$/.exec(id);
            if (!match) {
                return Promise.reject(vkError('VK_ALBUM_ID_INVALID', 'VK album identity is invalid.'));
            }
            return this.catalogue({
                collectionType: 'videos',
                ownerId: Number(match[1]),
                albumId: Number(match[2]),
                pageToken: args.pageToken,
                title: 'Видео альбома'
            });
        },

        details: function (args) {
            args = args || {};
            var ownerId = Number(args.ownerId);
            var videoId = Number(args.videoId);
            if ((!Number.isInteger(ownerId) || !Number.isInteger(videoId)) && args.id) {
                                var parsedId = /^(-?\d+)_([0-9]+)$/.exec(String(args.id));
                if (parsedId) { ownerId = Number(parsedId[1]); videoId = Number(parsedId[2]); }
            }
            if (!Number.isInteger(ownerId) || !Number.isInteger(videoId) || videoId < 0) {
                return Promise.reject(vkError('VK_VIDEO_ID_INVALID', 'VK video owner/id must be valid integers.'));
            }
            return call('video.get', {
                videos: String(ownerId) + '_' + String(videoId),
                extended: 1,
                count: 1
            }, true).then(function (response) {
                var item = response.items && response.items[0];
                if (!item) throw vkError('VK_VIDEO_NOT_FOUND', 'VK video was not found or is not accessible.');
                return mapVideo(item);
            });
        },

        comments: function (args) {
            args = args || {};
            var ownerId = Number(args.ownerId);
            var videoId = Number(args.videoId);
            if (!Number.isInteger(ownerId) || !Number.isInteger(videoId)) {
                return Promise.reject(vkError('VK_VIDEO_ID_INVALID', 'VK video owner/id must be valid integers.'));
            }
            return call('video.getComments', {
                owner_id: ownerId,
                video_id: videoId,
                count: Math.max(1, Math.min(100, Number(args.count) || 50)),
                offset: parseNext(args),
                sort: 'desc',
                extended: 1
            }, true).then(function (response) {
                return {
                    providerId: 'vkvideo',
                    items: (response.items || []).map(function (comment) {
                        return {
                            id: String(comment.id),
                            author: clean(comment.from_id, 80),
                            text: clean(comment.text, 1200),
                            date: Number.isFinite(Number(comment.date)) ? Number(comment.date) : null
                        };
                    })
                };
            });
        },

        accountPage: function (args) {
            var area = clean(args && args.area, 32);
            var adapter = this;
            return Promise.resolve(getOwnerId()).then(function (ownerId) {
                var id = Number(ownerId);
                if (!Number.isInteger(id) || id === 0) {
                    throw vkError('VK_ACCOUNT_ID_UNAVAILABLE', 'VK profile ID is unavailable; complete VK ID sign-in first.');
                }
                if (area === 'albums') return adapter.catalogue({ collectionType: 'albums', ownerId: id, pageToken: args && args.pageToken });
                if (area === 'my-videos' || area === 'videos') return adapter.catalogue({ collectionType: 'videos', ownerId: id, pageToken: args && args.pageToken });
                throw vkError('VK_ACCOUNT_SECTION_UNAVAILABLE', 'This VK account section is not provided by the documented adapter.');
            });
        },

        playback: function (args) {
            args = args || {};
            var id = clean(args.id, 180);
            var match = /^(-?\\d+)_([0-9]+)$/.exec(id);
            if (!match) return Promise.reject(vkError('VK_VIDEO_ID_INVALID', 'VK video identity is invalid.'));
            var videoUrl = 'https://vk.com/video' + match[1] + '_' + match[2];
            return call('video.getOembed', {
                url: videoUrl,
                maxwidth: 1280,
                maxheight: 720
            }, true).then(function (response) {
                var html = response && response.html;
                if (!html) throw vkError('VK_OEMBED_EMPTY', 'VK did not return an embedded player for this video.');
                return {
                    mode: 'provider-owned-player',
                    providerId: 'vkvideo',
                    authorized: true,
                    playerUrl: extractEmbedUrl(html),
                    requiresProviderPlayer: true,
                    preserveProviderAdvertising: true,
                    integration: 'vk-video-getOembed',
                    title: clean(response.title, 180)
                };
            });
        }
    };
}

module.exports = {
    createVkVideoAdapter: createVkVideoAdapter,
    mapVideo: mapVideo,
    mapPhoto: mapPhoto,
    extractEmbedUrl: extractEmbedUrl
};
