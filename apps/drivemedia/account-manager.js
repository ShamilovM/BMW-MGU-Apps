'use strict';

/*
 * Provider-specific sign-in coordinator.
 * Tokens stay inside the injected secure vault and are never included in HMI status.
 */

function authError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength || 160);
}

function sanitizeProfile(profile) {
    if (!profile || typeof profile !== 'object') return null;
    function safeHttps(value) {
        var text = clean(value, 2048);
        return text.indexOf('https://') === 0 ? text : '';
    }
    return {
        userId: clean(profile.userId || profile.id, 120),
        displayName: clean(profile.displayName || profile.name, 120),
        username: clean(profile.username, 80),
        email: clean(profile.email, 160),
        avatarUrl: safeHttps(profile.avatarUrl || profile.avatar)
    };
}

function createMemoryVault() {
    var records = {};
    return {
        get: function (providerId) { return Promise.resolve(records[providerId] || null); },
        set: function (providerId, credentials) { records[providerId] = credentials; return Promise.resolve(true); },
        remove: function (providerId) { delete records[providerId]; return Promise.resolve(true); }
    };
}

function createAccountManager(adapters, vault, options) {
    adapters = adapters || {};
    vault = vault || null;
    options = options || {};
    var pending = {};
    var now = typeof options.now === 'function' ? options.now : Date.now;

    function adapterFor(providerId) {
        var adapter = adapters[providerId];
        if (!adapter) throw authError('AUTH_UNAVAILABLE', 'Для этого сервиса ещё не подключён модуль авторизации.');
        return adapter;
    }

    function vaultReady() {
        if (!vault || typeof vault.get !== 'function' || typeof vault.set !== 'function' || typeof vault.remove !== 'function') {
            throw authError('SECURE_STORAGE_UNAVAILABLE', 'Защищённое хранилище учётных данных на этой платформе недоступно.');
        }
    }

    function publicChallenge(providerId, challenge) {
        var mode = challenge && challenge.mode;
        if (['device-code', 'qr', 'authorization-code'].indexOf(mode) < 0) {
            throw authError('INVALID_AUTH_CHALLENGE', 'Провайдер вернул неизвестный сценарий входа.');
        }
        var uri = clean(challenge.verificationUri, 2048);
        if (uri && uri.indexOf('https://') !== 0) {
            throw authError('INVALID_AUTH_CHALLENGE', 'Адрес авторизации должен использовать HTTPS.');
        }
        var flowId = clean(challenge.flowId, 100);
        if (!flowId) throw authError('INVALID_AUTH_CHALLENGE', 'Не указан идентификатор сеанса авторизации.');
        var expiresAt = Number.isFinite(challenge.expiresAt) ? challenge.expiresAt : now() + 300000;
        var intervalSeconds = Number.isFinite(challenge.intervalSeconds)
            ? Math.max(2, Math.min(30, challenge.intervalSeconds)) : 5;
        return {
            providerId: providerId,
            mode: mode,
            flowId: flowId,
            verificationUri: uri,
            userCode: clean(challenge.userCode, 32),
            qrPayload: clean(challenge.qrPayload, 2048),
            expiresAt: expiresAt,
            intervalSeconds: intervalSeconds,
            state: clean(challenge.state, 180),
            instructions: clean(challenge.instructions, 240)
        };
    }

    return {
        status: function (providerId) {
            var adapter = adapters[providerId];
            if (!adapter) return Promise.resolve({ providerId: providerId, state: 'not-configured', profile: null });
            vaultReady();
            return vault.get(providerId).then(function (record) {
                if (!record) return { providerId: providerId, state: 'signed-out', profile: null };
                return Promise.resolve(typeof adapter.profile === 'function' ? adapter.profile(record) : null)
                    .then(function (profile) {
                        return { providerId: providerId, state: 'signed-in', profile: sanitizeProfile(profile) };
                    });
            });
        },

        start: function (providerId, args) {
            var adapter;
            try {
                vaultReady();
                adapter = adapterFor(providerId);
            } catch (error) { return Promise.reject(error); }
            if (typeof adapter.startAuth !== 'function') {
                return Promise.reject(authError('AUTH_UNSUPPORTED', 'Этот сервис не предоставляет подтверждённый сценарий входа для DriveMedia.'));
            }
            return Promise.resolve().then(function () {
                return adapter.startAuth(args || {});
            }).then(function (challenge) {
                var safe = publicChallenge(providerId, challenge);
                pending[providerId] = {
                    flowId: safe.flowId,
                    expiresAt: safe.expiresAt,
                    intervalSeconds: safe.intervalSeconds,
                    state: clean(challenge.state, 180),
                    privateData: challenge.privateData && typeof challenge.privateData === 'object' ? challenge.privateData : null
                };
                return safe;
            });
        },

        poll: function (providerId) {
            var adapter = adapters[providerId];
            var flow = pending[providerId];
            if (!adapter || !flow || typeof adapter.pollAuth !== 'function') {
                return Promise.reject(authError('NO_PENDING_AUTH', 'Для этого сервиса нет активного входа.'));
            }
            if (now() >= flow.expiresAt) {
                delete pending[providerId];
                return Promise.resolve({ providerId: providerId, state: 'expired' });
            }
            return Promise.resolve().then(function () {
                return adapter.pollAuth({ flowId: flow.flowId });
            }).then(function (result) {
                var state = result && result.state;
                if (state === 'pending' || state === 'slow_down') {
                    if (state === 'slow_down') flow.intervalSeconds = Math.min(30, flow.intervalSeconds + 5);
                    return { providerId: providerId, state: state, intervalSeconds: flow.intervalSeconds };
                }
                if (state === 'denied' || state === 'expired') {
                    delete pending[providerId];
                    return { providerId: providerId, state: state };
                }
                if (state !== 'authorized' || !result.credentials || typeof result.credentials !== 'object') {
                    throw authError('INVALID_AUTH_RESPONSE', 'Провайдер вернул некорректный результат авторизации.');
                }
                return vault.set(providerId, result.credentials).then(function () {
                    delete pending[providerId];
                    return { providerId: providerId, state: 'authorized', profile: sanitizeProfile(result.profile) };
                });
            });
        },

        complete: function (providerId, payload) {
            var adapter = adapters[providerId];
            var flow = pending[providerId];
            if (!adapter || !flow || typeof adapter.completeAuth !== 'function') {
                return Promise.reject(authError('AUTH_COMPLETION_UNAVAILABLE', 'Этот сценарий входа нельзя завершить в текущей конфигурации.'));
            }
            if (now() >= flow.expiresAt) {
                delete pending[providerId];
                return Promise.resolve({ providerId: providerId, state: 'expired' });
            }
            payload = payload || {};
            if (flow.state && clean(payload.state, 180) !== flow.state) {
                return Promise.reject(authError('AUTH_STATE_MISMATCH', 'Проверка state не пройдена.'));
            }
            return Promise.resolve().then(function () {
                return adapter.completeAuth({
                    flowId: flow.flowId,
                    code: clean(payload.code, 2048),
                    state: clean(payload.state, 180),
                    deviceId: clean(payload.deviceId, 240),
                    privateData: flow.privateData
                });
            }).then(function (result) {
                if (!result || result.state !== 'authorized' || !result.credentials || typeof result.credentials !== 'object') {
                    throw authError('INVALID_AUTH_RESPONSE', 'Провайдер вернул некорректный результат авторизации.');
                }
                return vault.set(providerId, result.credentials).then(function () {
                    delete pending[providerId];
                    return { providerId: providerId, state: 'authorized', profile: sanitizeProfile(result.profile) };
                });
            });
        },

        refresh: function (providerId) {
            var adapter = adapters[providerId];
            try { vaultReady(); } catch (error) { return Promise.reject(error); }
            if (!adapter || typeof adapter.refresh !== 'function') {
                return Promise.reject(authError('TOKEN_REFRESH_UNAVAILABLE', 'Обновление авторизации для этого сервиса не настроено.'));
            }
            return vault.get(providerId).then(function (record) {
                if (!record) throw authError('NOT_SIGNED_IN', 'Сначала войдите в аккаунт сервиса.');
                return adapter.refresh(record);
            }).then(function (result) {
                if (!result || !result.credentials || typeof result.credentials !== 'object') {
                    throw authError('INVALID_REFRESH_RESPONSE', 'Провайдер вернул некорректные данные обновления токена.');
                }
                return vault.set(providerId, result.credentials).then(function () {
                    return { providerId: providerId, state: 'refreshed', profile: sanitizeProfile(result.profile) };
                });
            });
        },

        signOut: function (providerId) {
            var adapter = adapters[providerId];
            try { vaultReady(); } catch (error) { return Promise.reject(error); }
            delete pending[providerId];
            return vault.get(providerId).then(function (record) {
                var revoke = adapter && typeof adapter.revoke === 'function'
                    ? Promise.resolve(adapter.revoke(record)) : Promise.resolve();
                return revoke.catch(function () {}).then(function () {
                    return vault.remove(providerId);
                }).then(function () {
                    return { providerId: providerId, state: 'signed-out' };
                });
            });
        }
    };
}

module.exports = {
    createAccountManager: createAccountManager,
    createMemoryVault: createMemoryVault,
    sanitizeProfile: sanitizeProfile,
    authError: authError
};
