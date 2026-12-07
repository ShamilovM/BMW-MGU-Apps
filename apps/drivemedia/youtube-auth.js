'use strict';

/*
 * Google OAuth device authorization for YouTube on limited-input HMI devices.
 * OAuth client secrets are injected at runtime from a protected companion
 * configuration; they are never committed or placed in app.json.
 */

var querystring = require('querystring');

function authError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim().slice(0, maxLength || 240);
}

function createYouTubeDeviceAuth(options) {
    options = options || {};
    var http = options.http;
    var clientId = clean(options.clientId, 256);
    var getClientSecret = typeof options.getClientSecret === 'function'
        ? options.getClientSecret : function () { return null; };
    var scopes = Array.isArray(options.scopes) && options.scopes.length
        ? options.scopes.slice() : ['https://www.googleapis.com/auth/youtube.readonly'];
    var flows = {};
    var counter = 0;
    var now = typeof options.now === 'function' ? options.now : Date.now;

    function requireHttp() {
        if (!http || typeof http.postForm !== 'function') {
            throw authError('YOUTUBE_AUTH_HTTP_UNAVAILABLE', 'A secure form-POST transport is required for Google device authorization.');
        }
    }

    function post(url, values) {
        requireHttp();
        return http.postForm(url, querystring.stringify(values), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeoutMs: 12000,
            redactFields: ['client_secret', 'device_code', 'refresh_token', 'access_token']
        });
    }

    function requireClient() {
        if (!clientId) throw authError('YOUTUBE_OAUTH_CLIENT_MISSING', 'Google TV/limited-input OAuth client ID has not been configured.');
    }

    function normalizeToken(body, prior) {
        if (!body || !body.access_token) throw authError('YOUTUBE_TOKEN_INVALID', 'Google returned no access token.');
        return {
            accessToken: clean(body.access_token, 4096),
            refreshToken: clean(body.refresh_token || (prior && prior.refreshToken), 4096),
            tokenType: clean(body.token_type || 'Bearer', 24),
            scope: clean(body.scope, 1000),
            expiresAt: now() + (Math.max(60, Number(body.expires_in) || 3600) * 1000)
        };
    }

    return {
        startAuth: function () {
            try { requireClient(); requireHttp(); } catch (error) { return Promise.reject(error); }
            return post('https://oauth2.googleapis.com/device/code', {
                client_id: clientId,
                scope: scopes.join(' ')
            }).then(function (body) {
                if (!body || !body.device_code || !body.user_code || !body.verification_url) {
                    throw authError('YOUTUBE_DEVICE_CODE_INVALID', 'Google returned an incomplete device authorization response.');
                }
                counter += 1;
                var flowId = 'yt-device-' + counter + '-' + Math.floor(Math.random() * 1000000000).toString(36);
                flows[flowId] = {
                    deviceCode: clean(body.device_code, 4096),
                    expiresAt: now() + (Math.max(30, Number(body.expires_in) || 1800) * 1000),
                    intervalSeconds: Math.max(5, Math.min(60, Number(body.interval) || 5))
                };
                return {
                    mode: 'device-code',
                    flowId: flowId,
                    verificationUri: clean(body.verification_url, 2048),
                    userCode: clean(body.user_code, 40),
                    expiresAt: flows[flowId].expiresAt,
                    intervalSeconds: flows[flowId].intervalSeconds,
                    instructions: 'Откройте ссылку на телефоне, введите код и подтвердите доступ к YouTube.'
                };
            });
        },

        pollAuth: function (args) {
            var flowId = clean(args && args.flowId, 120);
            var flow = flows[flowId];
            if (!flow) return Promise.reject(authError('YOUTUBE_AUTH_FLOW_NOT_FOUND', 'YouTube authorization session is no longer available.'));
            if (now() >= flow.expiresAt) {
                delete flows[flowId];
                return Promise.resolve({ state: 'expired' });
            }
            var clientSecret;
            try { clientSecret = getClientSecret(); } catch (error) { return Promise.reject(error); }
            var form = {
                client_id: clientId,
                device_code: flow.deviceCode,
                grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
            };
            if (clientSecret) form.client_secret = clientSecret;
            return post('https://oauth2.googleapis.com/token', form).then(function (body) {
                if (body && body.access_token) {
                    var credentials = normalizeToken(body);
                    delete flows[flowId];
                    return { state: 'authorized', credentials: credentials, profile: null };
                }
                var error = body && body.error;
                if (error === 'authorization_pending') return { state: 'pending' };
                if (error === 'slow_down') {
                    flow.intervalSeconds = Math.min(60, flow.intervalSeconds + 5);
                    return { state: 'slow_down' };
                }
                if (error === 'access_denied') {
                    delete flows[flowId];
                    return { state: 'denied' };
                }
                if (error === 'expired_token') {
                    delete flows[flowId];
                    return { state: 'expired' };
                }
                throw authError('YOUTUBE_DEVICE_AUTH_FAILED', clean(body && body.error_description || error, 220) || 'Google authorization failed.');
            }).catch(function (error) {
                if (error && (error.status === 400 || error.status === 403 || error.statusCode === 400 || error.statusCode === 403)) {
                    var bodyError = error.body && error.body.error;
                    if (bodyError === 'authorization_pending') return { state: 'pending' };
                    if (bodyError === 'slow_down') {
                        flow.intervalSeconds = Math.min(60, flow.intervalSeconds + 5);
                        return { state: 'slow_down' };
                    }
                    if (bodyError === 'access_denied') {
                        delete flows[flowId];
                        return { state: 'denied' };
                    }
                }
                if (error && (error.status === 428 || error.statusCode === 428)) return { state: 'pending' };
                throw error;
            });
        },

        refresh: function (record) {
            if (!record || !record.refreshToken) return Promise.reject(authError('YOUTUBE_REFRESH_TOKEN_MISSING', 'No refresh token is stored for this YouTube account.'));
            var clientSecret = getClientSecret();
            var form = {
                client_id: clientId,
                refresh_token: record.refreshToken,
                grant_type: 'refresh_token'
            };
            if (clientSecret) form.client_secret = clientSecret;
            return post('https://oauth2.googleapis.com/token', form).then(function (body) {
                return { credentials: normalizeToken(body, record), profile: null };
            });
        },

        revoke: function (record) {
            if (!record) return Promise.resolve(true);
            var token = record.refreshToken || record.accessToken;
            if (!token) return Promise.resolve(true);
            return post('https://oauth2.googleapis.com/revoke', { token: token }).then(function () {
                return true;
            });
        },

        profile: function (record) {
            if (!record || !record.accessToken) return Promise.resolve(null);
            if (!http || typeof http.getJson !== 'function') return Promise.resolve(null);
            return http.getJson('https://youtube.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
                headers: { Authorization: 'Bearer ' + record.accessToken },
                timeoutMs: 10000,
                redactHeaders: ['authorization']
            }).then(function (body) {
                var channel = body && body.items && body.items[0];
                if (!channel) return null;
                return {
                    userId: clean(channel.id, 120),
                    displayName: clean(channel.snippet && channel.snippet.title, 120),
                    username: '',
                    avatarUrl: clean(channel.snippet && channel.snippet.thumbnails && channel.snippet.thumbnails.default && channel.snippet.thumbnails.default.url, 2048)
                };
            }).catch(function () { return null; });
        }
    };
}

module.exports = {
    createYouTubeDeviceAuth: createYouTubeDeviceAuth,
    normalizeToken: function (body, prior, now) {
        var time = typeof now === 'function' ? now() : Date.now();
        if (!body || !body.access_token) throw authError('YOUTUBE_TOKEN_INVALID', 'Google returned no access token.');
        return {
            accessToken: clean(body.access_token, 4096),
            refreshToken: clean(body.refresh_token || (prior && prior.refreshToken), 4096),
            tokenType: clean(body.token_type || 'Bearer', 24),
            scope: clean(body.scope, 1000),
            expiresAt: time + (Math.max(60, Number(body.expires_in) || 3600) * 1000)
        };
    }
};
