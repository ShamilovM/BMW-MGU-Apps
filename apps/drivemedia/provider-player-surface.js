'use strict';

/*
 * Provider-owned playback surface guard.
 * DriveMedia remains the native navigation shell. A provider player is opened
 * only at a service-specific embed endpoint and only through an injected native
 * surface adapter; arbitrary URLs, popups, downloads and top-level navigation
 * are not permitted.
 */

var providers = {
    youtube: {
        hosts: ['www.youtube.com'],
        path: /^\/embed\/[A-Za-z0-9_-]{11}$/
    },
    rutube: {
        hosts: ['rutube.ru'],
        path: /^\/play\/embed\/[A-Za-z0-9_-]{16,64}$/
    },
    vkvideo: {
        hosts: ['vkvideo.ru', 'vk.com'],
        path: /^\/video_ext\.php$/
    }
};

function playerError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function validatePlayerUrl(providerId, value) {
    var rule = providers[providerId];
    if (!rule) throw playerError('PROVIDER_PLAYER_UNSUPPORTED', 'No provider-owned player route is registered for this service.');
    var parsed;
    try { parsed = new (require('url').URL)(String(value || '')); }
    catch (error) { parsed = null; }
    if (!parsed || parsed.protocol !== 'https:' || !rule.hosts.includes(parsed.hostname.toLowerCase()) ||
        !rule.path.test(parsed.pathname) || parsed.username || parsed.password) {
        throw playerError('PROVIDER_PLAYER_URL_REJECTED', 'Provider player URL does not match the approved service endpoint.');
    }
    return parsed.toString();
}

function createProviderPlayerSurface(adapter) {
    var current = null;
    var paused = false;

    function requireAdapter(method) {
        if (!adapter || typeof adapter[method] !== 'function') {
            throw playerError('PROVIDER_PLAYER_SURFACE_UNAVAILABLE', 'The native provider player surface is not connected on this HMI profile.');
        }
        return adapter[method].bind(adapter);
    }

    return {
        available: !!adapter && typeof adapter.open === 'function',
        snapshot: function () {
            return {
                active: !!current,
                providerId: current ? current.providerId : '',
                paused: paused
            };
        },
        open: function (providerId, playerUrl, metadata) {
            var url = validatePlayerUrl(providerId, playerUrl);
            var open = requireAdapter('open');
            var stop = adapter && typeof adapter.stop === 'function' ? adapter.stop.bind(adapter) : null;
            var viewportPromise = providerId === 'youtube'
                ? Promise.resolve().then(function () { return requireAdapter('getViewport')(); })
                : Promise.resolve(null);
            var config = {
                providerId: providerId,
                playerUrl: url,
                title: metadata && metadata.title ? String(metadata.title).slice(0, 180) : '',
                preserveProviderAdvertising: metadata && metadata.preserveProviderAdvertising === true,
                nativeShell: 'DriveMedia',
                showAddressBar: false,
                allowPopups: false,
                allowDownloads: false,
                allowExternalNavigation: false,
                allowedNavigationHosts: providers[providerId].hosts.slice(),
                overlaysAllowed: false,
                minimumViewport: { width: 200, height: 200 },
                recommendedViewport: { width: 480, height: 270 }
            };
            var close = stop ? Promise.resolve().then(function () { return stop(); }) : Promise.resolve();
            return close.then(function () { return viewportPromise; }).then(function (viewport) {
                if (providerId === 'youtube') {
                    var width = viewport && Number(viewport.width);
                    var height = viewport && Number(viewport.height);
                    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 200 || height < 200) {
                        throw playerError('YOUTUBE_PLAYER_VIEWPORT_TOO_SMALL', 'The native YouTube player surface must be at least 200 × 200 CSS pixels.');
                    }
                    config.viewport = { width: width, height: height };
                }
                return open(config);
            }).then(function (result) {
                current = { providerId: providerId, playerUrl: url, metadata: config };
                paused = false;
                return Object.assign({ active: true, providerId: providerId }, result || {});
            });
        },
        pause: function () {
            if (!current) return Promise.reject(playerError('NO_PROVIDER_PLAYER', 'No provider player is active.'));
            if (paused) return Promise.resolve(this.snapshot());
            var fn = requireAdapter('pause');
            return Promise.resolve(fn()).then(function () {
                paused = true;
                return this.snapshot();
            }.bind(this));
        },
        resume: function () {
            if (!current) return Promise.reject(playerError('NO_PROVIDER_PLAYER', 'No provider player is active.'));
            if (!paused) return Promise.resolve(this.snapshot());
            var fn = requireAdapter('resume');
            return Promise.resolve(fn()).then(function () {
                paused = false;
                return this.snapshot();
            }.bind(this));
        },
        togglePause: function () {
            return paused ? this.resume() : this.pause();
        },
        stop: function () {
            if (!current) return Promise.resolve(this.snapshot());
            var fn = adapter && typeof adapter.stop === 'function' ? adapter.stop.bind(adapter) : null;
            return Promise.resolve(fn ? fn() : null).then(function () {
                current = null;
                paused = false;
                return this.snapshot();
            }.bind(this));
        }
    };
}

module.exports = {
    createProviderPlayerSurface: createProviderPlayerSurface,
    validatePlayerUrl: validatePlayerUrl,
    playerError: playerError
};
