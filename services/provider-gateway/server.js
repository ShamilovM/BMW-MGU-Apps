'use strict';

/*
 * DriveMedia companion provider gateway.
 *
 * Node.js 20+. YouTube Data API credentials and VK access tokens stay on this
 * companion service; never put them in the BMW app bundle or browser storage.
 * Default bind is loopback-only. Do not expose this port to the Internet unless
 * it is behind an authenticated reverse proxy and suitable abuse controls.
 */

var http = require('node:http');
var crypto = require('node:crypto');

var YOUTUBE_ENDPOINT = 'https://www.googleapis.com/youtube/v3/search';
var VK_OEMBED_ENDPOINT = 'https://api.vk.com/method/video.getOembed';

function clamp(value, min, max, fallback) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(parsed)));
}

function cleanText(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength || 500);
}

function getConfig(env) {
    env = env || process.env;
    return {
        host: env.DRIVEMEDIA_GATEWAY_HOST || '127.0.0.1',
        port: clamp(env.DRIVEMEDIA_GATEWAY_PORT, 1, 65535, 8787),
        youtubeApiKey: env.YOUTUBE_API_KEY || '',
        vkAccessToken: env.VK_ACCESS_TOKEN || '',
        vkApiVersion: env.VK_API_VERSION || '5.199',
        regionCode: (env.YOUTUBE_REGION_CODE || 'RU').toUpperCase(),
        relevanceLanguage: env.YOUTUBE_RELEVANCE_LANGUAGE || 'ru',
        cacheTtlMs: clamp(env.GATEWAY_CACHE_TTL_SECONDS, 30, 3600, 300) * 1000,
        rateLimitPerMinute: clamp(env.GATEWAY_RATE_LIMIT_PER_MINUTE, 1, 120, 30),
        allowedOrigins: (env.GATEWAY_CORS_ORIGINS || 'http://localhost:8000,http://127.0.0.1:8000')
            .split(',')
            .map(function (item) { return item.trim(); })
            .filter(Boolean),
        requestTimeoutMs: clamp(env.GATEWAY_REQUEST_TIMEOUT_MS, 2000, 30000, 10000)
    };
}

function validateYoutubeQuery(value) {
    var q = cleanText(value, 120);
    if (q.length < 2) {
        var error = new Error('Search query must contain at least 2 characters.');
        error.code = 'INVALID_QUERY';
        throw error;
    }
    return q;
}

function validateVkVideoUrl(value) {
    var parsed;
    try {
        parsed = new URL(String(value || ''));
    } catch (error) {
        return null;
    }
    if (parsed.protocol !== 'https:') return null;
    if (['vkvideo.ru', 'www.vkvideo.ru', 'vk.com', 'www.vk.com'].indexOf(parsed.hostname.toLowerCase()) === -1) return null;
    if (parsed.username || parsed.password || parsed.port) return null;
    if (!/^\/(?:video_ext\.php|video-?\d+_\d+|clip-?\d+_\d+)(?:\/|$)/i.test(parsed.pathname)) return null;
    return parsed.toString();
}

function mapYoutubeItems(items) {
    return (Array.isArray(items) ? items : []).map(function (item) {
        var snippet = item && item.snippet || {};
        var videoId = item && item.id && item.id.videoId;
        if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
        var thumbnails = snippet.thumbnails || {};
        var thumb = thumbnails.high || thumbnails.medium || thumbnails.default || {};
        return {
            id: videoId,
            provider: 'youtube',
            title: cleanText(snippet.title, 180),
            description: cleanText(snippet.description, 500),
            channelTitle: cleanText(snippet.channelTitle, 100),
            publishedAt: cleanText(snippet.publishedAt, 32),
            thumbnail: /^https:\/\//i.test(thumb.url || '') ? thumb.url : '',
            url: 'https://www.youtube.com/watch?v=' + videoId,
            embeddable: true
        };
    }).filter(Boolean);
}

function parseVkOembed(response) {
    var data = response && response.response;
    if (!data || typeof data.html !== 'string') {
        var error = new Error('VK did not return an embeddable player for this video.');
        error.code = 'VK_OEMBED_UNAVAILABLE';
        throw error;
    }
    var match = data.html.match(/<iframe\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!match) {
        var parseError = new Error('VK oEmbed response does not contain a player iframe.');
        parseError.code = 'VK_OEMBED_INVALID';
        throw parseError;
    }
    var embedUrl;
    try {
        embedUrl = new URL(match[1].replace(/&amp;/g, '&'));
    } catch (error) {
        var urlError = new Error('VK returned an invalid player URL.');
        urlError.code = 'VK_OEMBED_INVALID';
        throw urlError;
    }
    if (embedUrl.protocol !== 'https:' ||
        ['vkvideo.ru', 'www.vkvideo.ru', 'vk.com', 'www.vk.com'].indexOf(embedUrl.hostname.toLowerCase()) === -1 ||
        embedUrl.pathname !== '/video_ext.php') {
        var hostError = new Error('VK returned a player URL outside the approved VK embed route.');
        hostError.code = 'VK_OEMBED_INVALID';
        throw hostError;
    }
    return {
        provider: 'vkvideo',
        title: cleanText(data.title, 180),
        authorName: cleanText(data.author_name, 100),
        thumbnail: /^https:\/\//i.test(data.thumbnail_url || '') ? data.thumbnail_url : '',
        width: clamp(data.width, 426, 15360, 960),
        height: clamp(data.height, 240, 8640, 540),
        embedUrl: embedUrl.toString(),
        externalUrl: cleanText(data.url, 1000)
    };
}

function createCache() {
    var values = Object.create(null);
    return {
        get: function (key) {
            var entry = values[key];
            if (!entry || entry.expiresAt <= Date.now()) {
                delete values[key];
                return null;
            }
            return entry.value;
        },
        set: function (key, value, ttlMs) {
            values[key] = { value: value, expiresAt: Date.now() + ttlMs };
        }
    };
}

function createRateLimiter(limitPerMinute) {
    var buckets = Object.create(null);
    return function allow(key) {
        var now = Date.now();
        var bucket = buckets[key];
        if (!bucket || now - bucket.start >= 60000) {
            buckets[key] = { start: now, count: 1 };
            return true;
        }
        bucket.count += 1;
        return bucket.count <= limitPerMinute;
    };
}

function sendJson(res, status, payload, origin, allowedOrigins) {
    var corsOrigin = '';
    if (origin && allowedOrigins.indexOf('*') !== -1) corsOrigin = '*';
    else if (origin && allowedOrigins.indexOf(origin) !== -1) corsOrigin = origin;

    var body = JSON.stringify(payload);
    var headers = {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Vary': 'Origin'
    };
    if (corsOrigin) {
        headers['Access-Control-Allow-Origin'] = corsOrigin;
        headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
        headers['Access-Control-Allow-Headers'] = 'Accept, Content-Type';
    }
    res.writeHead(status, headers);
    res.end(body);
}

function errorPayload(code, message) {
    return { error: { code: code, message: message } };
}

function requestJson(url, options, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
    var requestOptions = Object.assign({}, options || {}, { signal: controller.signal });
    return fetch(url, requestOptions).then(function (response) {
        return response.text().then(function (text) {
            if (text.length > 2000000) {
                var largeError = new Error('Provider response exceeded the allowed size.');
                largeError.code = 'UPSTREAM_RESPONSE_TOO_LARGE';
                throw largeError;
            }
            var json;
            try {
                json = JSON.parse(text);
            } catch (parseError) {
                var invalidError = new Error('Provider returned an invalid JSON response.');
                invalidError.code = 'UPSTREAM_INVALID_JSON';
                throw invalidError;
            }
            if (!response.ok) {
                var upstreamError = new Error('Provider request failed with HTTP ' + response.status + '.');
                upstreamError.code = 'UPSTREAM_HTTP_' + response.status;
                upstreamError.statusCode = response.status;
                throw upstreamError;
            }
            return json;
        });
    }).finally(function () {
        clearTimeout(timer);
    });
}

function createProviderGateway(options) {
    options = options || {};
    var config = options.config || getConfig(options.env);
    var fetchJson = options.requestJson || requestJson;
    var cache = createCache();
    var allowRequest = createRateLimiter(config.rateLimitPerMinute);

    var server = http.createServer(function (req, res) {
        var origin = req.headers.origin || '';
        var pathname;
        var url;

        try {
            url = new URL(req.url, 'http://127.0.0.1');
            pathname = url.pathname;
        } catch (error) {
            sendJson(res, 400, errorPayload('INVALID_REQUEST', 'Invalid request URL.'), origin, config.allowedOrigins);
            return;
        }

        if (req.method === 'OPTIONS') {
            var optionsHeaders = {
                'Access-Control-Allow-Methods': 'GET, OPTIONS',
                'Access-Control-Allow-Headers': 'Accept, Content-Type',
                'Vary': 'Origin'
            };
            if (origin && config.allowedOrigins.indexOf(origin) !== -1) {
                optionsHeaders['Access-Control-Allow-Origin'] = origin;
            }
            res.writeHead(204, optionsHeaders);
            res.end();
            return;
        }

        if (req.method !== 'GET') {
            sendJson(res, 405, errorPayload('METHOD_NOT_ALLOWED', 'Only GET requests are supported.'), origin, config.allowedOrigins);
            return;
        }

        if (origin && config.allowedOrigins.indexOf('*') === -1 && config.allowedOrigins.indexOf(origin) === -1) {
            sendJson(res, 403, errorPayload('ORIGIN_NOT_ALLOWED', 'This browser origin is not allowed by the gateway CORS policy.'), '', config.allowedOrigins);
            return;
        }

        var clientIp = (req.socket && req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
        if (!allowRequest(clientIp)) {
            sendJson(res, 429, errorPayload('RATE_LIMITED', 'Too many requests. Please retry in one minute.'), origin, config.allowedOrigins);
            return;
        }

        if (pathname === '/health') {
            sendJson(res, 200, {
                service: 'drivemedia-provider-gateway',
                status: 'ok',
                providers: {
                    youtubeSearch: !!config.youtubeApiKey,
                    vkOembed: !!config.vkAccessToken,
                    rutube: 'official-embed-route-only',
                    mediaStationX: 'start-parameter-json-portal',
                    zona: 'official-web-or-msx-handoff'
                }
            }, origin, config.allowedOrigins);
            return;
        }

        if (pathname === '/v1/providers/youtube/search') {
            var query;
            try {
                query = validateYoutubeQuery(url.searchParams.get('q'));
            } catch (error) {
                sendJson(res, 400, errorPayload(error.code || 'INVALID_QUERY', error.message), origin, config.allowedOrigins);
                return;
            }
            if (!config.youtubeApiKey) {
                sendJson(res, 503, errorPayload('YOUTUBE_API_KEY_NOT_CONFIGURED', 'Configure YOUTUBE_API_KEY on the companion gateway to enable catalogue search.'), origin, config.allowedOrigins);
                return;
            }
            var maxResults = clamp(url.searchParams.get('maxResults'), 1, 15, 12);
            var order = ['relevance', 'date', 'viewCount', 'rating'].indexOf(url.searchParams.get('order')) !== -1 ? url.searchParams.get('order') : 'relevance';
            var cacheKey = 'youtube:' + query.toLowerCase() + ':' + maxResults + ':' + order + ':' + config.regionCode;
            var cached = cache.get(cacheKey);
            if (cached) {
                sendJson(res, 200, cached, origin, config.allowedOrigins);
                return;
            }
            var ytUrl = new URL(YOUTUBE_ENDPOINT);
            ytUrl.searchParams.set('part', 'snippet');
            ytUrl.searchParams.set('type', 'video');
            ytUrl.searchParams.set('q', query);
            ytUrl.searchParams.set('maxResults', String(maxResults));
            ytUrl.searchParams.set('order', order);
            ytUrl.searchParams.set('safeSearch', 'moderate');
            ytUrl.searchParams.set('videoEmbeddable', 'true');
            ytUrl.searchParams.set('regionCode', config.regionCode);
            ytUrl.searchParams.set('relevanceLanguage', config.relevanceLanguage);
            ytUrl.searchParams.set('key', config.youtubeApiKey);

            fetchJson(ytUrl.toString(), { method: 'GET', headers: { Accept: 'application/json' } }, config.requestTimeoutMs)
                .then(function (data) {
                    var result = {
                        provider: 'youtube',
                        query: query,
                        items: mapYoutubeItems(data.items),
                        nextPageToken: cleanText(data.nextPageToken, 300),
                        fetchedAt: new Date().toISOString()
                    };
                    cache.set(cacheKey, result, config.cacheTtlMs);
                    sendJson(res, 200, result, origin, config.allowedOrigins);
                })
                .catch(function (error) {
                    var status = error.statusCode === 403 ? 502 : 502;
                    var code = error.statusCode === 403 ? 'YOUTUBE_API_QUOTA_OR_ACCESS' : (error.code || 'YOUTUBE_UPSTREAM_ERROR');
                    sendJson(res, status, errorPayload(code, 'YouTube catalogue request failed. Check API key, API enablement and quota in Google Cloud.'), origin, config.allowedOrigins);
                });
            return;
        }

        if (pathname === '/v1/providers/vk/oembed') {
            var vkUrl = validateVkVideoUrl(url.searchParams.get('url'));
            if (!vkUrl) {
                sendJson(res, 400, errorPayload('INVALID_VK_VIDEO_URL', 'Use an HTTPS VK Video URL from vkvideo.ru or vk.com.'), origin, config.allowedOrigins);
                return;
            }
            if (!config.vkAccessToken) {
                sendJson(res, 503, errorPayload('VK_ACCESS_TOKEN_NOT_CONFIGURED', 'Configure VK_ACCESS_TOKEN on the companion gateway to enable VK oEmbed lookup.'), origin, config.allowedOrigins);
                return;
            }
            var vkCacheKey = 'vk-oembed:' + crypto.createHash('sha256').update(vkUrl).digest('hex');
            var vkCached = cache.get(vkCacheKey);
            if (vkCached) {
                sendJson(res, 200, vkCached, origin, config.allowedOrigins);
                return;
            }
            var vkBody = new URLSearchParams();
            vkBody.set('url', vkUrl);
            vkBody.set('maxwidth', '960');
            vkBody.set('maxheight', '540');
            vkBody.set('access_token', config.vkAccessToken);
            vkBody.set('v', config.vkApiVersion);

            fetchJson(VK_OEMBED_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: vkBody.toString()
            }, config.requestTimeoutMs).then(function (data) {
                if (data && data.error) {
                    var vkApiError = new Error('VK API returned error ' + cleanText(data.error.error_code, 30) + '.');
                    vkApiError.code = 'VK_API_ERROR';
                    throw vkApiError;
                }
                var result = parseVkOembed(data);
                cache.set(vkCacheKey, result, config.cacheTtlMs);
                sendJson(res, 200, result, origin, config.allowedOrigins);
            }).catch(function (error) {
                sendJson(res, 502, errorPayload(error.code || 'VK_UPSTREAM_ERROR', 'VK oEmbed lookup failed. Check the token scope, video availability and API access.'), origin, config.allowedOrigins);
            });
            return;
        }

        sendJson(res, 404, errorPayload('NOT_FOUND', 'No provider gateway route matches this path.'), origin, config.allowedOrigins);
    });

    return server;
}

if (require.main === module) {
    var config = getConfig(process.env);
    var server = createProviderGateway({ config: config });
    server.listen(config.port, config.host, function () {
        process.stdout.write('DriveMedia provider gateway listening at http://' + config.host + ':' + config.port + '\n');
        process.stdout.write('Configured providers: YouTube search=' + (!!config.youtubeApiKey) + ', VK oEmbed=' + (!!config.vkAccessToken) + '\n');
    });
}

module.exports = {
    YOUTUBE_ENDPOINT: YOUTUBE_ENDPOINT,
    VK_OEMBED_ENDPOINT: VK_OEMBED_ENDPOINT,
    getConfig: getConfig,
    validateYoutubeQuery: validateYoutubeQuery,
    validateVkVideoUrl: validateVkVideoUrl,
    mapYoutubeItems: mapYoutubeItems,
    parseVkOembed: parseVkOembed,
    createProviderGateway: createProviderGateway
};
