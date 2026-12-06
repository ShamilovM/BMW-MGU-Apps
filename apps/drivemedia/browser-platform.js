'use strict';

/*
 * DriveMedia is a browser shell: provider websites are top-level navigations
 * in one shared browser session. This module deliberately has no per-provider
 * API, iframe or raw-stream logic.
 */

var URLConstructor = require('url').URL;

var PROVIDERS = [
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/', domains: ['youtube.com', 'www.youtube.com', 'm.youtube.com'] },
    { id: 'rutube', name: 'Rutube', url: 'https://rutube.ru/', domains: ['rutube.ru', 'www.rutube.ru'] },
    { id: 'vkvideo', name: 'VK Видео', url: 'https://vkvideo.ru/', domains: ['vkvideo.ru', 'www.vkvideo.ru', 'vk.com', 'www.vk.com'] },
    { id: 'msx', name: 'Media Station X', url: 'https://msx.benzac.de/', domains: ['msx.benzac.de'] },
    { id: 'zona', name: 'ZONA', url: 'https://w1.zona.im/', domains: ['w1.zona.im', 'zona.im', 'w1.zona.pub'] }
];

function getProvider(id) {
    for (var i = 0; i < PROVIDERS.length; i += 1) {
        if (PROVIDERS[i].id === id) return PROVIDERS[i];
    }
    return null;
}

function normalizeAddress(input, searchBase) {
    var value = input === undefined || input === null ? '' : String(input).trim();
    var parsed;
    if (!value) {
        var emptyError = new Error('Введите адрес сайта или поисковый запрос.');
        emptyError.code = 'EMPTY_ADDRESS';
        throw emptyError;
    }
    if (/^(?:javascript|data|file|vbscript|about):/i.test(value)) {
        var schemeError = new Error('Этот тип адреса запрещён. Используйте HTTP или HTTPS.');
        schemeError.code = 'UNSUPPORTED_SCHEME';
        throw schemeError;
    }

    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
        if (/^[^\s/]+\.[a-z]{2,}(?::\d{1,5})?(?:[/?#].*)?$/i.test(value)) {
            value = 'https://' + value;
        } else {
            return (searchBase || 'https://www.google.com/search?q=') + encodeURIComponent(value);
        }
    }

    try {
        parsed = new URLConstructor(value);
    } catch (error) {
        var invalidError = new Error('Не удалось разобрать адрес сайта.');
        invalidError.code = 'INVALID_ADDRESS';
        throw invalidError;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        var protocolError = new Error('Разрешены только HTTP- и HTTPS-адреса.');
        protocolError.code = 'UNSUPPORTED_SCHEME';
        throw protocolError;
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
        var hostError = new Error('Адрес содержит недопустимый сервер или данные авторизации.');
        hostError.code = 'INVALID_ADDRESS';
        throw hostError;
    }
    return parsed.toString();
}

function createBrowserHost(host) {
    if (!host || typeof host.navigate !== 'function') {
        var error = new Error('Встроенный Chromium runtime не подключён к этой сборке DriveMedia.');
        error.code = 'BROWSER_RUNTIME_UNAVAILABLE';
        throw error;
    }
    return {
        navigate: function (address) {
            return host.navigate(normalizeAddress(address));
        },
        openService: function (providerId) {
            var provider = getProvider(providerId);
            if (!provider) {
                var providerError = new Error('Неизвестный видеосервис.');
                providerError.code = 'UNKNOWN_PROVIDER';
                throw providerError;
            }
            return host.navigate(provider.url);
        },
        back: function () {
            if (typeof host.back !== 'function') throw new Error('Переход назад не поддерживается runtime.');
            return host.back();
        },
        forward: function () {
            if (typeof host.forward !== 'function') throw new Error('Переход вперёд не поддерживается runtime.');
            return host.forward();
        },
        reload: function () {
            if (typeof host.reload !== 'function') throw new Error('Обновление страницы не поддерживается runtime.');
            return host.reload();
        },
        stop: function () {
            if (typeof host.stop === 'function') return host.stop();
            return Promise.resolve();
        }
    };
}

module.exports = {
    PROVIDERS: PROVIDERS,
    getProvider: getProvider,
    normalizeAddress: normalizeAddress,
    createBrowserHost: createBrowserHost
};
