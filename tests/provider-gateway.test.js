'use strict';

var assert = require('node:assert/strict');
var gateway = require('../services/provider-gateway/server');

function test(name, fn) {
    return Promise.resolve().then(fn).then(function () {
        process.stdout.write('PASS ' + name + '\n');
    }).catch(function (error) {
        process.stderr.write('FAIL ' + name + ': ' + (error && error.stack || error) + '\n');
        throw error;
    });
}

async function main() {
    await test('gateway defaults to loopback-only binding', function () {
        var config = gateway.getConfig({});
        assert.equal(config.host, '127.0.0.1');
        assert.equal(config.port, 8787);
        assert.equal(config.youtubeApiKey, '');
        assert.equal(config.vkAccessToken, '');
    });

    await test('YouTube query validation trims and bounds input', function () {
        assert.equal(gateway.validateYoutubeQuery('  BMW MGU  '), 'BMW MGU');
        assert.throws(function () { gateway.validateYoutubeQuery('x'); }, { code: 'INVALID_QUERY' });
    });

    await test('VK URL validator allows only secure official video routes', function () {
        assert.equal(
            gateway.validateVkVideoUrl('https://vkvideo.ru/video-123_456'),
            'https://vkvideo.ru/video-123_456'
        );
        assert.equal(gateway.validateVkVideoUrl('http://vkvideo.ru/video-123_456'), null);
        assert.equal(gateway.validateVkVideoUrl('https://vkvideo.ru.attacker.example/video-123_456'), null);
        assert.equal(gateway.validateVkVideoUrl('https://vkvideo.ru.evil/video_ext.php?oid=1&id=2'), null);
        assert.equal(gateway.validateVkVideoUrl('https://user@vkvideo.ru/video-123_456'), null);
        assert.equal(gateway.validateVkVideoUrl('https://vkvideo.ru:8443/video-123_456'), null);
        assert.equal(gateway.validateVkVideoUrl('https://vkvideo.ru/'), null);
    });

    await test('YouTube response mapper returns normalized embeddable items only', function () {
        var items = gateway.mapYoutubeItems([
            {
                id: { videoId: 'M7lc1UVf-VE' },
                snippet: {
                    title: ' BMW   MGU ',
                    description: 'Demo\u0000 video',
                    channelTitle: 'Channel',
                    publishedAt: '2026-01-01T00:00:00Z',
                    thumbnails: { high: { url: 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg' } }
                }
            },
            { id: { videoId: 'not-valid' }, snippet: {} }
        ]);
        assert.equal(items.length, 1);
        assert.equal(items[0].title, 'BMW MGU');
        assert.equal(items[0].embeddable, true);
        assert.equal(items[0].url, 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
    });

    await test('VK oEmbed parser accepts only official video_ext player iframe', function () {
        var result = gateway.parseVkOembed({
            response: {
                title: 'VK Demo',
                author_name: 'VK Author',
                width: 720,
                height: 405,
                url: 'https://vkvideo.ru/video-123_456',
                html: '<iframe src="https://vkvideo.ru/video_ext.php?oid=-123&amp;id=456&amp;hash=abc"></iframe>'
            }
        });
        assert.equal(result.title, 'VK Demo');
        assert.equal(result.embedUrl, 'https://vkvideo.ru/video_ext.php?oid=-123&id=456&hash=abc');
        assert.throws(function () {
            gateway.parseVkOembed({
                response: { html: '<iframe src="https://attacker.example/player"></iframe>' }
            });
        }, { code: 'VK_OEMBED_INVALID' });
    });

    await test('gateway exposes cached YouTube search and VK oEmbed without exposing credentials', async function () {
        var calls = [];
        var fakeRequest = async function (requestUrl, requestOptions) {
            calls.push({ url: requestUrl, options: requestOptions });
            if (requestUrl.indexOf('youtube/v3/search') !== -1) {
                return {
                    items: [{
                        id: { videoId: 'M7lc1UVf-VE' },
                        snippet: {
                            title: 'BMW iDrive',
                            description: 'Test',
                            channelTitle: 'Demo',
                            publishedAt: '2026-01-01T00:00:00Z',
                            thumbnails: { default: { url: 'https://i.ytimg.com/thumb.jpg' } }
                        }
                    }],
                    nextPageToken: 'next-page'
                };
            }
            return {
                response: {
                    title: 'VK Demo',
                    author_name: 'VK Author',
                    width: 960,
                    height: 540,
                    url: 'https://vkvideo.ru/video-123_456',
                    html: '<iframe src="https://vkvideo.ru/video_ext.php?oid=-123&amp;id=456&amp;hash=abc"></iframe>'
                }
            };
        };

        var server = gateway.createProviderGateway({
            config: {
                host: '127.0.0.1',
                port: 0,
                youtubeApiKey: 'test-youtube-secret',
                vkAccessToken: 'test-vk-secret',
                vkApiVersion: '5.199',
                regionCode: 'RU',
                relevanceLanguage: 'ru',
                cacheTtlMs: 60000,
                rateLimitPerMinute: 20,
                allowedOrigins: ['http://localhost:8000'],
                requestTimeoutMs: 2000
            },
            requestJson: fakeRequest
        });

        await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
        var address = server.address();
        var base = 'http://127.0.0.1:' + address.port;

        try {
            var health = await fetch(base + '/health');
            var healthJson = await health.json();
            assert.equal(health.status, 200);
            assert.equal(healthJson.providers.youtubeSearch, true);
            assert.equal(healthJson.providers.vkOembed, true);

            var ytResponse = await fetch(base + '/v1/providers/youtube/search?q=BMW%20MGU', {
                headers: { Origin: 'http://localhost:8000' }
            });
            var ytJson = await ytResponse.json();
            assert.equal(ytResponse.status, 200);
            assert.equal(ytResponse.headers.get('access-control-allow-origin'), 'http://localhost:8000');
            assert.equal(ytJson.items[0].id, 'M7lc1UVf-VE');
            assert.equal(JSON.stringify(ytJson).indexOf('test-youtube-secret'), -1);
            assert.equal(calls.length, 1);

            await fetch(base + '/v1/providers/youtube/search?q=BMW%20MGU');
            assert.equal(calls.length, 1, 'cached search should not spend a second upstream call');

            var vkResponse = await fetch(base + '/v1/providers/vk/oembed?url=' + encodeURIComponent('https://vkvideo.ru/video-123_456'));
            var vkJson = await vkResponse.json();
            assert.equal(vkResponse.status, 200);
            assert.equal(vkJson.embedUrl, 'https://vkvideo.ru/video_ext.php?oid=-123&id=456&hash=abc');
            assert.equal(JSON.stringify(vkJson).indexOf('test-vk-secret'), -1);
            assert.equal(calls.length, 2);
            assert.ok(calls[1].options.body.indexOf('test-vk-secret') !== -1);

            var badOrigin = await fetch(base + '/health', {
                headers: { Origin: 'https://untrusted.example' }
            });
            assert.equal(badOrigin.status, 403);

            var invalidUrl = await fetch(base + '/v1/providers/vk/oembed?url=' + encodeURIComponent('https://attacker.example/video'));
            assert.equal(invalidUrl.status, 400);
        } finally {
            await new Promise(function (resolve, reject) {
                server.close(function (error) { if (error) reject(error); else resolve(); });
            });
        }
    });

    await test('gateway reports missing API configuration instead of inventing data', async function () {
        var server = gateway.createProviderGateway({
            config: {
                host: '127.0.0.1', port: 0, youtubeApiKey: '', vkAccessToken: '',
                vkApiVersion: '5.199', regionCode: 'RU', relevanceLanguage: 'ru',
                cacheTtlMs: 1000, rateLimitPerMinute: 20, allowedOrigins: [],
                requestTimeoutMs: 1000
            },
            requestJson: function () { throw new Error('must not call upstream'); }
        });
        await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
        try {
            var base = 'http://127.0.0.1:' + server.address().port;
            var yt = await fetch(base + '/v1/providers/youtube/search?q=test');
            var ytJson = await yt.json();
            assert.equal(yt.status, 503);
            assert.equal(ytJson.error.code, 'YOUTUBE_API_KEY_NOT_CONFIGURED');

            var vk = await fetch(base + '/v1/providers/vk/oembed?url=' + encodeURIComponent('https://vkvideo.ru/video-123_456'));
            var vkJson = await vk.json();
            assert.equal(vk.status, 503);
            assert.equal(vkJson.error.code, 'VK_ACCESS_TOKEN_NOT_CONFIGURED');
        } finally {
            await new Promise(function (resolve, reject) {
                server.close(function (error) { if (error) reject(error); else resolve(); });
            });
        }
    });
}

main().then(function () {
    process.stdout.write('\nProvider gateway tests passed.\n');
}).catch(function () {
    process.exitCode = 1;
});
