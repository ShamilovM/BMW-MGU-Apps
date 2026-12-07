'use strict';

/*
 * Native Media Station X JSON runtime.
 * It renders MSX data through a DriveMedia HMI and only delegates explicitly
 * registered native plugin bridges. No arbitrary JavaScript from portals runs
 * in the MGU app or media service.
 */

var msxJson = require('./msx-json');

function runtimeError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function decodeInline(encoded) {
    var value = clean(encoded, 65536);
    if (!value || !/^[A-Za-z0-9+/=_-]+$/.test(value)) {
        throw runtimeError('MSX_INVALID_INLINE_JSON', 'MSX inline JSON is not valid base64.');
    }
    try {
        var normalized = value.replace(/-/g, '+').replace(/_/g, '/');
        var parsed = JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'));
        if (!parsed || typeof parsed !== 'object') throw new Error('root');
        return parsed;
    } catch (error) {
        throw runtimeError('MSX_INVALID_INLINE_JSON', 'MSX inline action does not contain valid JSON.');
    }
}

function createMsxRuntime(options) {
    options = options || {};
    var http = options.http || null;
    var portalBootstrap = options.portalBootstrap || null;
    var pluginBridges = options.pluginBridges || {};
    var resolvers = options.resolvers || {};
    var allowedHosts = Array.isArray(options.allowedHosts)
        ? options.allowedHosts.map(function (host) { return clean(host, 180).toLowerCase(); })
        : [];
    var rootHost = '';
    var MAX_START_REDIRECTS = 5;
    var maxDepth = Number.isInteger(options.maxDepth) ? Math.max(2, Math.min(24, options.maxDepth)) : 12;
    var stack = [];
    var current = null;
    var portal = null;
    var busy = false;

    function trustedUrl(value) {
        var safe = msxJson.safeHttpsUrl(value);
        if (!safe) throw runtimeError('MSX_URL_REJECTED', 'MSX resource must use HTTPS and cannot contain credentials.');
        var parsed = new (require('url').URL)(safe);
        var host = parsed.hostname.toLowerCase();
        var explicitlyAllowed = allowedHosts.some(function (allowed) {
            var candidate = String(allowed || '').toLowerCase();
            return host === candidate || (candidate.charAt(0) === '.' && host.slice(-candidate.length) === candidate);
        });
        var rootAllowed = rootHost && host === rootHost;
        if (!explicitlyAllowed && !rootAllowed) {
            throw runtimeError('MSX_HOST_NOT_ALLOWED', 'MSX resource host is not in the portal allowlist: ' + parsed.hostname);
        }
        return safe;
    }

    function fetchJson(url) {
        var safe;
        try { safe = trustedUrl(url); } catch (error) { return Promise.reject(error); }
        if (!http || typeof http.getJson !== 'function') {
            return Promise.reject(runtimeError('MSX_HTTP_UNAVAILABLE', 'No HTTPS JSON transport is connected to the MSX runtime.'));
        }
        return Promise.resolve().then(function () {
            return http.getJson(safe, { timeoutMs: 12000, maxResponseBytes: 1048576 });
        }).then(function (root) {
            if (!root || typeof root !== 'object' || Array.isArray(root)) {
                throw runtimeError('MSX_INVALID_JSON_ROOT', 'MSX server returned an invalid JSON root object.');
            }
            if (root.reference) {
                return fetchJson(root.reference);
            }
            return root;
        });
    }

    function setRootHost(address) {
        var parsed = new (require('url').URL)(address);
        var host = parsed.hostname.toLowerCase();
        if (!rootHost) rootHost = host;
        if (allowedHosts.indexOf(host) < 0) allowedHosts.push(host);
    }

    function resolveStartParameter(parameter, redirects) {
        var value = clean(parameter, 4096);
        redirects = redirects || 0;
        if (!value || redirects > MAX_START_REDIRECTS) {
            return Promise.reject(runtimeError('MSX_START_REDIRECT_LIMIT', 'MSX Start Parameter is empty or redirects too many times.'));
        }
        if (value.indexOf('redirect:') === 0) {
            var redirectUrl = msxJson.safeHttpsUrl(value.slice('redirect:'.length));
            if (!redirectUrl) return Promise.reject(runtimeError('MSX_START_URL_INVALID', 'MSX redirect Start Parameter must use HTTPS.'));
            return fetchJson(redirectUrl).then(function (root) {
                if (root && typeof root.parameter === 'string') {
                    return resolveStartParameter(root.parameter, redirects + 1);
                }
                return openRoot(root, redirectUrl, false);
            });
        }
        if (value.indexOf('menu:json:') === 0 || value.indexOf('content:json:') === 0) {
            var jsonKind = value.slice(0, value.indexOf(':'));
            var inline = value.slice(value.indexOf(':json:') + 6);
            try {
                return Promise.resolve(openRoot(decodeInline(inline), '', false));
            } catch (error) {
                return Promise.reject(error);
            }
        }
        if (value.indexOf('menu:') === 0 || value.indexOf('content:') === 0) {
            var targetUrl = msxJson.safeHttpsUrl(value.slice(value.indexOf(':') + 1));
            if (!targetUrl) return Promise.reject(runtimeError('MSX_START_URL_INVALID', 'MSX Start Parameter URL must use HTTPS.'));
            setRootHost(targetUrl);
            return openUrl(targetUrl, false);
        }
        if (value.indexOf('https://') === 0) {
            var startUrl = msxJson.safeHttpsUrl(value);
            if (!startUrl) return Promise.reject(runtimeError('MSX_START_URL_INVALID', 'MSX Start Parameter URL must use HTTPS.'));
            setRootHost(startUrl);
            return fetchJson(startUrl).then(function (root) {
                if (root && typeof root.parameter === 'string') {
                    return resolveStartParameter(root.parameter, redirects + 1);
                }
                return openRoot(root, startUrl, false);
            });
        }
        // Zona's documented MSX Start Parameter is the host alias m.zona.ms.
        // Resolve it as an HTTPS Start Object; no hidden API or browser fallback.
        if (/^[a-z0-9.-]+(?::[0-9]+)?(?:\/[^\s]*)?$/i.test(value)) {
            var aliasUrl = 'https://' + value;
            setRootHost(aliasUrl);
            return fetchJson(aliasUrl).then(function (root) {
                if (root && typeof root.parameter === 'string') {
                    return resolveStartParameter(root.parameter, redirects + 1);
                }
                return openRoot(root, aliasUrl, false);
            });
        }
        return Promise.reject(runtimeError(
            'MSX_START_PARAMETER_UNSUPPORTED',
            'DriveMedia supports HTTPS MSX Start Objects and menu:/content: parameters. This Start Parameter needs a dedicated resolver.'
        ));
    }

    function renderRoot(root, origin) {
        if (root && Array.isArray(root.menu)) {
            current = {
                type: 'menu',
                data: msxJson.parseMenu(root),
                origin: origin || '',
                raw: {
                    action: root.action || null,
                    data: root.data || null,
                    ready: root.ready || null,
                    options: root.options || null
                }
            };
        } else {
            current = {
                type: 'content',
                data: msxJson.parseContent(root),
                origin: origin || '',
                raw: {
                    action: root && root.action || null,
                    data: root && root.data || null,
                    ready: root && root.ready || null,
                    options: root && root.options || null
                }
            };
        }
        busy = false;
        return snapshot();
    }

    function snapshot() {
        return {
            providerId: 'msx',
            portal: portal ? { id: portal.id, startParameter: portal.startParameter, title: portal.title } : null,
            current: current ? {
                type: current.type,
                data: current.data,
                origin: current.origin
            } : null,
            depth: stack.length,
            busy: busy
        };
    }

    function openRoot(root, origin, push) {
        if (push && current) {
            if (stack.length >= maxDepth) throw runtimeError('MSX_NAVIGATION_LIMIT', 'MSX portal navigation depth limit was reached.');
            stack.push(current);
        }
        return renderRoot(root, origin);
    }

    function openUrl(url, push) {
        busy = true;
        var safe;
        try { safe = trustedUrl(url); } catch (error) { busy = false; return Promise.reject(error); }
        return fetchJson(safe).then(function (root) {
            return openRoot(root, safe, push !== false);
        }).catch(function (error) {
            busy = false;
            throw error;
        });
    }

    function callPlugin(pluginKind, args) {
        var bridge = pluginBridges[pluginKind];
        if (!bridge || typeof bridge.execute !== 'function') {
            return Promise.reject(runtimeError(
                'MSX_PLUGIN_UNAVAILABLE',
                'В портале запрошен MSX-модуль "' + pluginKind + '", но совместимый нативный мост не зарегистрирован.'
            ));
        }
        return Promise.resolve().then(function () {
            return bridge.execute(args);
        }).then(function (result) {
            if (!result || typeof result !== 'object') {
                throw runtimeError('MSX_PLUGIN_INVALID_RESPONSE', 'Нативный MSX-модуль вернул некорректный результат.');
            }
            if (result.root) return openRoot(result.root, current && current.origin || '', true);
            if (result.playback) return { type: 'playback', playback: result.playback };
            if (result.page) return { type: 'plugin-page', page: result.page };
            return result;
        });
    }

    function navigate(item) {
        if (!item || !item.action) return Promise.reject(runtimeError('MSX_ITEM_INVALID', 'MSX menu/content item has no action.'));
        var action = item.action;
        if (!action.supported && action.type !== 'plugin-request' && action.type !== 'player-plugin') {
            return Promise.reject(runtimeError('MSX_ACTION_UNSUPPORTED', action.reason || 'MSX action is not supported.'));
        }
        var data = item.data || null;

        if (action.type === 'menu-data' || action.type === 'content-data' || action.type === 'panel-data') {
            if (!data || typeof data !== 'object') return Promise.reject(runtimeError('MSX_ACTION_DATA_MISSING', 'MSX data action has no embedded data object.'));
            return Promise.resolve(openRoot(data, current && current.origin || '', true));
        }
        if (action.type === 'menu-json' || action.type === 'content-json' || action.type === 'panel-json') {
            try { return Promise.resolve(openRoot(decodeInline(action.encoded), current && current.origin || '', true)); }
            catch (error) { return Promise.reject(error); }
        }
        if (action.type === 'menu' || action.type === 'content' || action.type === 'panel' ||
            action.type === 'menu-user' || action.type === 'content-user') {
            return openUrl(action.url, true);
        }
        if (action.type === 'video' || action.type === 'audio') {
            var mediaUrl;
            try { mediaUrl = trustedUrl(action.mediaUrl); } catch (error) { return Promise.reject(error); }
            return Promise.resolve({
                type: 'playback',
                playback: {
                    providerId: 'msx',
                    mediaType: action.type,
                    url: mediaUrl,
                    title: clean(item.title, 180),
                    playerLabel: clean(item.playerLabel, 120),
                    properties: item.properties || null,
                    drm: false,
                    authorization: 'portal-action'
                }
            });
        }
        if (action.type === 'video-resolve' || action.type === 'audio-resolve') {
            var resolver;
            try { resolver = trustedUrl(action.resolverUrl); } catch (error) { return Promise.reject(error); }
            var key = new (require('url').URL)(resolver).hostname.toLowerCase();
            var resolverBridge = resolvers[key] || resolvers['*'];
            if (!resolverBridge || typeof resolverBridge.resolve !== 'function') {
                return Promise.reject(runtimeError('MSX_RESOLVER_UNAVAILABLE', 'No approved native resolver is registered for this portal.'));
            }
            return Promise.resolve(resolverBridge.resolve({ url: resolver, mediaType: action.type === 'audio-resolve' ? 'audio' : 'video', item: item }))
                .then(function (playback) {
                    if (!playback || playback.playable !== true || playback.drm === true) {
                        throw runtimeError('MSX_RESOLVER_REJECTED', 'MSX resolver did not return an authorized non-DRM source.');
                    }
                    return { type: 'playback', playback: playback };
                });
        }
        if (action.type === 'plugin-request') {
            return callPlugin(action.pluginKind, {
                action: action,
                data: data,
                item: item,
                portal: portal
            });
        }
        if (action.type === 'player-plugin') {
            return callPlugin('player', {
                action: action,
                data: data,
                item: item,
                portal: portal
            });
        }
        return Promise.reject(runtimeError('MSX_ACTION_UNSUPPORTED', 'MSX action "' + action.type + '" is not supported in DriveMedia.'));
    }

    return {
        snapshot: snapshot,
        current: function () { return current ? current.data : null; },
        start: function (startParameter) {
            var parameter = clean(startParameter, 2048);
            if (!parameter) return Promise.reject(runtimeError('MSX_START_PARAMETER_REQUIRED', 'MSX Start Parameter is empty.'));
            portal = {
                id: parameter === 'm.zona.ms' ? 'zona' : 'custom',
                startParameter: parameter,
                title: parameter === 'm.zona.ms' ? 'ZONA' : parameter
            };
            stack = [];
            current = null;

            if (portalBootstrap && typeof portalBootstrap.open === 'function') {
                busy = true;
                return Promise.resolve(portalBootstrap.open(parameter)).then(function (result) {
                    if (!result || !result.root) throw runtimeError('MSX_PORTAL_BOOTSTRAP_INVALID', 'MSX portal bootstrap did not return a JSON root.');
                    if (Array.isArray(result.allowedHosts)) {
                        allowedHosts = result.allowedHosts.map(function (host) { return clean(host, 180).toLowerCase(); });
                    }
                    if (result.origin) {
                        var originUrl = msxJson.safeHttpsUrl(result.origin);
                        if (!originUrl) throw runtimeError('MSX_PORTAL_ORIGIN_INVALID', 'Portal bootstrap origin must be HTTPS.');
                        setRootHost(originUrl);
                    }
                    return openRoot(result.root, result.origin || '', false);
                }).catch(function (error) {
                    busy = false;
                    throw error;
                });
            }

            busy = true;
            return resolveStartParameter(parameter, 0).catch(function (error) {
                busy = false;
                throw error;
            });
        },
        navigate: navigate,
        open: function (url) { return openUrl(url, true); },
        back: function () {
            if (!stack.length) {
                current = null;
                return Promise.resolve(snapshot());
            }
            current = stack.pop();
            return Promise.resolve(snapshot());
        },
        clear: function () {
            stack = [];
            current = null;
            portal = null;
            busy = false;
            return snapshot();
        }
    };
}

module.exports = {
    createMsxRuntime: createMsxRuntime,
    decodeInline: decodeInline,
    runtimeError: runtimeError
};
