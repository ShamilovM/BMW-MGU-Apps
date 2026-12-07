'use strict';

/*
 * VK ID OAuth 2.1 / PKCE adapter based on the official VK ID web SDK flow.
 * Authorization runs outside the DriveMedia shell. The registered callback
 * must return code + state + device_id to the app/companion bridge.
 */

var crypto = require('crypto');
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

function base64Url(buffer) {
    return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createVkIdAuth(options) {
    options = options || {};
    var http = options.http;
    var clientId = clean(options.clientId, 120);
    var redirectUri = clean(options.redirectUri, 2048);
    var domain = clean(options.domain || 'id.vk.ru', 180).toLowerCase();
    var scope = clean(options.scope || 'video', 240);
    var now = typeof options.now === 'function' ? options.now : Date.now;
    var flows = {};
    var counter = 0;

    function validateConfig() {
        if (!clientId) throw authError('VK_OAUTH_CLIENT_MISSING', 'VK ID client ID is not configured.');
        if (!redirectUri || redirectUri.indexOf('https://') !== 0) {
            throw authError('VK_OAUTH_REDIRECT_INVALID', 'A registered HTTPS VK ID redirect URI is required.');
        }
        if (!/^[a-z0-9.-]+$/.test(domain)) throw authError('VK_OAUTH_DOMAIN_INVALID', 'VK ID OAuth domain is invalid.');
        if (!http || typeof http.postForm !== 'function') {
            throw authError('VK_OAUTH_HTTP_UNAVAILABLE', 'A secure POST transport is required for VK ID OAuth.');
        }
    }

    function endpoint(path, query) {
        return 'https://' + domain + path + (query ? '?' + querystring.stringify(query) : '');
    }

    function post(path, query, body) {
        return http.postForm(endpoint(path, query), querystring.stringify(body || {}), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeoutMs: 12000,
            redactFields: ['code', 'code_verifier', 'refresh_token', 'access_token']
        });
    }

    function tokenRecord(response, prior, deviceId) {
        if (!response || !response.access_token) {
            throw authError('VK_OAUTH_TOKEN_INVALID', 'VK ID returned no access token.');
        }
        return {
            accessToken: clean(response.access_token, 4096),
            refreshToken: clean(response.refresh_token || (prior && prior.refreshToken), 4096),
            idToken: clean(response.id_token || (prior && prior.idToken), 8192),
            tokenType: clean(response.token_type || 'Bearer', 24),
            scope: clean(response.scope, 1000),
            userId: clean(response.user_id || response.userId || (prior && prior.userId), 120),
            deviceId: clean(response.device_id || deviceId || (prior && prior.deviceId), 240),
            expiresAt: now() + Math.max(60, Number(response.expires_in) || 3600) * 1000
        };
    }

    return {
        startAuth: function () {
            try { validateConfig(); } catch (error) { return Promise.reject(error); }
            var verifier = base64Url(crypto.randomBytes(32));
            var challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
            var state = base64Url(crypto.randomBytes(24));
            var query = {
                client_id: clientId,
                redirect_uri: redirectUri,
                response_type: 'code',
                code_challenge: challenge,
                code_challenge_method: 's256',
                state: state,
                scope: scope
            };
            counter += 1;
            var flowId = 'vkid-' + counter + '-' + base64Url(crypto.randomBytes(8));
            var authorizationUrl = endpoint('/authorize', query);
            flows[flowId] = {
                codeVerifier: verifier,
                state: state,
                expiresAt: now() + 10 * 60 * 1000
            };
            return Promise.resolve({
                mode: 'authorization-code',
                flowId: flowId,
                verificationUri: authorizationUrl,
                state: state,
                expiresAt: flows[flowId].expiresAt,
                instructions: 'Откройте ссылку VK ID на телефоне. После входа передайте DriveMedia параметры code, state и device_id из callback.',
                privateData: { codeVerifier: verifier }
            });
        },

        completeAuth: function (args) {
            args = args || {};
            try { validateConfig(); } catch (error) { return Promise.reject(error); }
            var flow = flows[clean(args.flowId, 120)];
            if (!flow) return Promise.reject(authError('VK_OAUTH_FLOW_NOT_FOUND', 'VK ID login flow is not active.'));
            if (now() >= flow.expiresAt) {
                delete flows[args.flowId];
                return Promise.reject(authError('VK_OAUTH_FLOW_EXPIRED', 'VK ID authorization session expired.'));
            }
            if (clean(args.state, 180) !== flow.state) {
                return Promise.reject(authError('VK_OAUTH_STATE_MISMATCH', 'VK ID callback state does not match.'));
            }
            var deviceId = clean(args.deviceId, 240);
            if (!deviceId) return Promise.reject(authError('VK_OAUTH_DEVICE_ID_MISSING', 'VK ID callback did not include device_id.'));
            var verifier = clean(args.privateData && args.privateData.codeVerifier, 256);
            if (!verifier || verifier !== flow.codeVerifier) {
                return Promise.reject(authError('VK_OAUTH_VERIFIER_MISSING', 'VK ID PKCE verifier is missing or does not match.'));
            }
            var query = {
                grant_type: 'authorization_code',
                redirect_uri: redirectUri,
                client_id: clientId,
                code_verifier: verifier,
                state: flow.state,
                device_id: deviceId
            };
            return post('/oauth2/auth', query, { code: clean(args.code, 2048) }).then(function (response) {
                if (response && response.error) throw authError('VK_OAUTH_EXCHANGE_FAILED', clean(response.error_description || response.error, 240));
                if (!response || response.state !== flow.state) {
                    throw authError('VK_OAUTH_STATE_MISMATCH', 'VK ID token response state does not match the authorization session.');
                }
                var credentials = tokenRecord(response, null, deviceId);
                delete flows[args.flowId];
                return {
                    state: 'authorized',
                    credentials: credentials,
                    profile: {
                        userId: credentials.userId,
                        displayName: clean(response.first_name && response.last_name
                            ? response.first_name + ' ' + response.last_name : response.first_name || '', 120)
                    }
                };
            });
        },

        refresh: function (record) {
            try { validateConfig(); } catch (error) { return Promise.reject(error); }
            if (!record || !record.refreshToken || !record.deviceId) {
                return Promise.reject(authError('VK_REFRESH_DATA_MISSING', 'VK ID refresh token or device_id is missing.'));
            }
            var state = base64Url(crypto.randomBytes(24));
            var query = {
                grant_type: 'refresh_token',
                redirect_uri: redirectUri,
                client_id: clientId,
                device_id: record.deviceId,
                state: state
            };
            return post('/oauth2/auth', query, { refresh_token: record.refreshToken }).then(function (response) {
                if (response && response.error) throw authError('VK_OAUTH_REFRESH_FAILED', clean(response.error_description || response.error, 240));
                if (!response.state || response.state !== state) throw authError('VK_OAUTH_STATE_MISMATCH', 'VK ID refresh state does not match.');
                return {
                    credentials: tokenRecord(response, record, record.deviceId),
                    profile: null
                };
            });
        },

        revoke: function (record) {
            try { validateConfig(); } catch (error) { return Promise.resolve(false); }
            if (!record || !record.accessToken) return Promise.resolve(true);
            return post('/oauth2/logout', { client_id: clientId }, { access_token: record.accessToken })
                .then(function () { return true; })
                .catch(function () { return false; });
        },

        profile: function (record) {
            try { validateConfig(); } catch (error) { return Promise.resolve(null); }
            if (!record || !record.accessToken) return Promise.resolve(null);
            return post('/oauth2/user_info', { client_id: clientId }, { access_token: record.accessToken })
                .then(function (profile) {
                    return {
                        userId: clean(profile.user_id || profile.id, 120),
                        displayName: clean([profile.first_name, profile.last_name].filter(Boolean).join(' '), 120),
                        username: clean(profile.screen_name, 80),
                        email: clean(profile.email, 160),
                        avatarUrl: clean(profile.avatar, 2048)
                    };
                }).catch(function () { return null; });
        }
    };
}

module.exports = {
    createVkIdAuth: createVkIdAuth,
    base64Url: base64Url
};
