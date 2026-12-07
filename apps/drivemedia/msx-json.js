'use strict';

/*
 * Safe subset of the Media Station X JSON media-page model.
 *
 * DriveMedia renders native OAP pages, not an MSX website/browser. This module
 * normalizes menu/content objects and classifies documented basic actions.
 * Arbitrary JavaScript/plugin actions are deliberately not executed.
 */

var Url = require('url').URL;

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength || 240);
}

function safeHttpsUrl(value) {
    var raw = clean(value, 2048);
    if (!raw) return '';
    try {
        var parsed = new Url(raw);
        if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) return '';
        return parsed.toString();
    } catch (error) {
        return '';
    }
}

function parseAction(action) {
    var value = clean(action, 4096);
    var index;
    var payload;
    var kind;
    if (!value) return { type: 'none', supported: false };

    if (value === 'data') return { type: 'action-sequence', supported: false, requiresNativeSequenceHandler: true };

    if (value.indexOf('video:') === 0 || value.indexOf('audio:') === 0) {
        kind = value.indexOf('audio:') === 0 ? 'audio' : 'video';
        payload = value.slice(value.indexOf(':') + 1);
        if (payload.indexOf('plugin:') === 0) {
            var pluginTarget = payload.slice('plugin:'.length);
            return {
                type: 'player-plugin',
                supported: false,
                pluginKind: kind,
                pluginUrl: safeHttpsUrl(pluginTarget),
                reason: 'MSX player plugins are handled only by an explicitly registered native compatibility adapter.'
            };
        }
        if (payload.indexOf('resolve:') === 0) {
            payload = payload.slice('resolve:'.length);
            var resolverUrl = safeHttpsUrl(payload);
            return resolverUrl
                ? { type: kind + '-resolve', supported: true, resolverUrl: resolverUrl }
                : { type: 'invalid', supported: false, reason: 'MSX resolver URL must be HTTPS.' };
        }
        var mediaUrl = safeHttpsUrl(payload);
        return mediaUrl
            ? { type: kind, supported: true, mediaUrl: mediaUrl }
            : { type: 'invalid', supported: false, reason: 'MSX media URL must be HTTPS.' };
    }

    var requestMatch = /^(menu|content|panel):request:(interaction|player):([A-Za-z0-9._-]{1,100})(?:@(https:\/\/[^\s]+))?$/.exec(value);
    if (requestMatch) {
        return {
            type: 'plugin-request',
            supported: false,
            target: requestMatch[1],
            pluginKind: requestMatch[2],
            dataId: requestMatch[3],
            pluginUrl: requestMatch[4] ? safeHttpsUrl(requestMatch[4]) : '',
            reason: 'MSX plugin requests require a registered native bridge; arbitrary plugin JavaScript is never executed.'
        };
    }

    if (value.indexOf('menu:') === 0 || value.indexOf('content:') === 0 ||
        value.indexOf('panel:') === 0) {
        kind = value.slice(0, value.indexOf(':'));
        payload = value.slice(value.indexOf(':') + 1);
        if (payload === 'data') return { type: kind + '-data', supported: true };
        if (payload.indexOf('json:') === 0) {
            return { type: kind + '-json', supported: true, encoded: payload.slice(5) };
        }
        if (payload.indexOf('user:') === 0) {
            var userUrl = safeHttpsUrl(payload.slice(5));
            return userUrl
                ? { type: kind + '-user', supported: true, url: userUrl }
                : { type: 'invalid', supported: false, reason: 'MSX user-mode URL must be HTTPS.' };
        }
        var contentUrl = safeHttpsUrl(payload);
        return contentUrl
            ? { type: kind, supported: true, url: contentUrl }
            : { type: 'invalid', supported: false, reason: 'MSX content URL must be HTTPS or use a supported data action.' };
    }

    if (value.indexOf('menu:user:') === 0 || value.indexOf('content:user:') === 0) {
        return { type: 'unsupported', supported: false, reason: 'MSX user-mode action is not supported by this parser.' };
    }

    return {
        type: 'unsupported',
        supported: false,
        reason: 'Действие MSX пока не поддерживается нативным адаптером DriveMedia.'
    };
}

function itemTitle(item) {
    return clean(item && (item.title || item.name || item.headline || item.text), 180);
}

function normalizeItem(item, index) {
    if (!item || typeof item !== 'object') return null;
    var action = parseAction(item.action);
    var id = clean(item.id || item.flag || 'msx-item-' + index, 100);
    var title = itemTitle(item);
    var image = safeHttpsUrl(item.image || item.background || item.thumbnail);
    var description = clean(item.description || item.subtitle, 400);
    return {
        id: id,
        providerId: 'msx',
        title: title || 'Без названия',
        description: description,
        thumbnail: image,
        kind: action.type,
        action: action,
        supported: action.supported,
        rawType: clean(item.type, 40),
        data: item.data && typeof item.data === 'object' && !Array.isArray(item.data) ? item.data : null,
        playerLabel: clean(item.playerLabel, 120),
        properties: item.properties && typeof item.properties === 'object' && !Array.isArray(item.properties) ? item.properties : null
    };
}

function getPages(root) {
    if (!root || typeof root !== 'object') return [];
    if (Array.isArray(root.pages)) {
        return root.pages.map(function (page, index) {
            return { id: 'page-' + index, title: clean(page && (page.title || page.name), 180), items: Array.isArray(page && page.items) ? page.items : [] };
        });
    }
    if (Array.isArray(root.items)) {
        return [{ id: 'page-0', title: clean(root.headline || root.name, 180), items: root.items }];
    }
    return [];
}

function parseMenu(root) {
    if (!root || typeof root !== 'object' || !Array.isArray(root.menu)) {
        var error = new Error('Некорректное меню MSX: ожидается массив menu.');
        error.code = 'MSX_INVALID_MENU';
        throw error;
    }
    return {
        providerId: 'msx',
        type: 'menu',
        title: clean(root.headline || root.name || 'Media Station X', 180),
        version: clean(root.version, 40),
        logo: safeHttpsUrl(root.logo),
        background: safeHttpsUrl(root.background),
        reference: clean(root.reference, 2048),
        items: root.menu.map(function (item, index) {
            var normalized = normalizeItem(item, index);
            if (!normalized && item && typeof item === 'object') {
                normalized = {
                    id: 'msx-menu-' + index,
                    providerId: 'msx',
                    title: itemTitle(item) || 'Без названия',
                    kind: 'menu-reference',
                    action: { type: 'menu-data', supported: true, data: item.data || null },
                    supported: true
                };
            }
            return normalized;
        }).filter(Boolean)
    };
}

function parseContent(root) {
    if (!root || typeof root !== 'object') {
        var error = new Error('Некорректная страница контента MSX.');
        error.code = 'MSX_INVALID_CONTENT';
        throw error;
    }
    var pages = getPages(root);
    if (!pages.length) {
        var contentError = new Error('Страница MSX не содержит pages или items.');
        contentError.code = 'MSX_INVALID_CONTENT';
        throw contentError;
    }
    return {
        providerId: 'msx',
        type: 'content',
        title: clean(root.headline || root.name || 'Media Station X', 180),
        layout: root.type === 'list' ? 'list' : 'pages',
        background: safeHttpsUrl(root.background),
        logo: safeHttpsUrl(root.logo),
        header: root.header && typeof root.header === 'object' ? root.header : null,
        footer: root.footer && typeof root.footer === 'object' ? root.footer : null,
        pages: pages.map(function (page) {
            return {
                id: page.id,
                title: page.title,
                items: page.items.map(function (item, index) {
                    return normalizeItem(item, index);
                }).filter(Boolean)
            };
        })
    };
}

module.exports = {
    safeHttpsUrl: safeHttpsUrl,
    parseAction: parseAction,
    normalizeItem: normalizeItem,
    parseMenu: parseMenu,
    parseContent: parseContent
};
