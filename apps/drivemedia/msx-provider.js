'use strict';

/*
 * MSX / ZONA provider bridge for the native DriveMedia provider engine.
 * Portal JSON becomes native sections/cards; supported video/audio actions are
 * resolved through the shared player contract. Portal-defined auth stays in
 * the portal bridge and arbitrary JavaScript is never executed.
 */

var msxRuntimeModule = require('./msx-runtime');

function msxError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function msxItemToProvider(item) {
    var action = item && item.action || {};
    var actionType = clean(action.type, 40);
    var type = actionType === 'audio' || actionType === 'audio-resolve' ? 'audio' :
        (actionType === 'video' || actionType === 'video-resolve' || actionType === 'player-plugin' ? 'video' :
            (actionType.indexOf('content') === 0 || actionType.indexOf('menu') === 0 ? 'collection' : 'unknown'));
    return {
        id: clean(item && item.id, 180),
        type: type,
        title: clean(item && item.title, 180) || 'Без названия',
        subtitle: clean(item && item.description, 160),
        summary: clean(item && item.description, 1200),
        thumbnail: clean(item && item.thumbnail, 2048),
        playable: actionType === 'video' || actionType === 'audio' || actionType === 'video-resolve' || actionType === 'audio-resolve',
        childrenAvailable: actionType === 'content' || actionType === 'menu' || actionType === 'content-data' || actionType === 'menu-data',
        serviceData: { msxItem: item }
    };
}

function createMsxProviderAdapter(options) {
    options = options || {};
    var startParameter = clean(options.startParameter, 2048);
    var runtime = options.runtime || msxRuntimeModule.createMsxRuntime(options.runtimeOptions || {});
    var providerId = options.providerId === 'zona' ? 'zona' : 'msx';
    var items = {};
    var sections = [];
    var currentTitle = providerId === 'zona' ? 'ZONA' : 'Media Station X';

    function indexCurrentItems() {
        items = {};
        var current = runtime.current();
        var result = [];
        if (!current) return result;
        var pages = Array.isArray(current.pages) ? current.pages : [];
        pages.forEach(function (page) {
            (page.items || []).forEach(function (item) {
                items[item.id] = item;
                result.push(msxItemToProvider(item));
            });
        });
        return result;
    }

    function getCurrentPage(title) {
        var current = runtime.current();
        if (!current) throw msxError('MSX_PAGE_NOT_LOADED', 'MSX portal has no active page.');
        var providerItems = indexCurrentItems();
        return {
            page: {
                id: clean(current.title, 120) || 'msx-content',
                title: clean(title || current.title, 180) || currentTitle,
                layout: current.layout || 'pages',
                items: providerItems,
                shelves: [],
                nextPage: '',
                hasMore: false
            }
        };
    }

    function loadRoot(parameter) {
        return runtime.start(parameter || startParameter).then(function (snapshot) {
            var current = snapshot.current;
            if (!current) throw msxError('MSX_EMPTY_START', 'MSX Start Parameter did not produce a menu or content page.');
            if (current.type === 'menu') {
                sections = (current.data.items || []).map(function (item) {
                    items[item.id] = item;
                    return {
                        id: item.id,
                        title: item.title,
                        kind: item.action && item.action.type || 'portal-action',
                        badge: item.supported === false ? 'unsupported' : '',
                        childrenAvailable: true,
                        requiresSignIn: false
                    };
                });
                return { sections: sections, account: { state: 'portal-managed' } };
            }
            sections = (current.data.pages || []).map(function (page, index) {
                return { id: page.id || 'page-' + index, title: page.title || 'Страница ' + (index + 1), kind: 'content-page' };
            });
            return { sections: sections, account: { state: 'portal-managed' } };
        });
    }

    return {
        sections: function () {
            return loadRoot(startParameter);
        },

        home: function () {
            return getCurrentPage(currentTitle);
        },

        catalogue: function (args) {
            args = args || {};
            var item = items[clean(args.sectionId, 180)];
            if (!item) {
                var current = runtime.current();
                if (current && current.pages) {
                    var page = current.pages.filter(function (candidate) { return candidate.id === args.sectionId; })[0];
                    if (page) {
                        var mapped = (page.items || []).map(function (portalItem) {
                            items[portalItem.id] = portalItem;
                            return msxItemToProvider(portalItem);
                        });
                        return Promise.resolve({ page: {
                            id: page.id,
                            title: page.title || currentTitle,
                            layout: current.layout || 'pages',
                            items: mapped,
                            shelves: []
                        } });
                    }
                }
                return Promise.reject(msxError('MSX_MENU_ITEM_NOT_FOUND', 'MSX menu item was not found.'));
            }
            var actionType = item.action && item.action.type;
            if (actionType === 'video' || actionType === 'audio' || actionType === 'video-resolve' || actionType === 'audio-resolve' || actionType === 'player-plugin') {
                return Promise.resolve({ page: {
                    id: 'msx-item-' + item.id,
                    title: item.title,
                    layout: 'list',
                    items: [msxItemToProvider(item)],
                    shelves: []
                } });
            }
            return runtime.navigate(item).then(function (result) {
                if (result && result.type === 'playback') {
                    var playable = result.playback || {};
                    var synthetic = {
                        id: item.id + ':playback',
                        type: playable.mediaType === 'audio' ? 'audio' : 'video',
                        title: item.title,
                        playable: true,
                        serviceData: { playback: playable, msxItem: item }
                    };
                    items[synthetic.id] = {
                        id: synthetic.id,
                        title: synthetic.title,
                        action: { type: 'resolved-playback' },
                        providerData: synthetic
                    };
                    return { page: { id: 'msx-playback', title: item.title, layout: 'list', items: [synthetic] } };
                }
                return getCurrentPage(item.title);
            });
        },

        collection: function (args) {
            args = args || {};
            var id = clean(args.collectionId, 180);
            var item = items[id];
            if (!item) return Promise.reject(msxError('MSX_COLLECTION_NOT_FOUND', 'MSX collection is no longer available.'));
            return runtime.navigate(item).then(function () {
                return getCurrentPage(item.title);
            });
        },

        details: function (args) {
            var id = clean(args && args.id, 180);
            var item = items[id];
            if (!item) return Promise.reject(msxError('MSX_ITEM_NOT_FOUND', 'MSX item is no longer available.'));
            if (item.providerData && item.providerData.serviceData) return Promise.resolve(item.providerData);
            return Promise.resolve(msxItemToProvider(item));
        },

        resolve: function (args) {
            var id = clean(args && args.id, 180);
            var item = items[id];
            if (!item) return Promise.reject(msxError('MSX_ITEM_NOT_FOUND', 'MSX item is no longer available.'));
            if (item.providerData && item.providerData.serviceData && item.providerData.serviceData.playback) {
                return Promise.resolve(Object.assign({ playable: true, drm: false, providerId: providerId }, item.providerData.serviceData.playback));
            }
            return runtime.navigate(item).then(function (result) {
                if (!result || result.type !== 'playback' || !result.playback) {
                    throw msxError('MSX_NOT_PLAYABLE', 'MSX action did not resolve to a playable media source.');
                }
                var playback = result.playback;
                return {
                    playable: true,
                    drm: playback.drm === true,
                    providerId: providerId,
                    mediaType: playback.mediaType,
                    url: playback.url,
                    mimeType: playback.mimeType || '',
                    title: playback.title || item.title
                };
            });
        },

        authenticate: function () {
            return Promise.resolve({ providerId: providerId, state: 'portal-managed', message: 'Авторизация управляется самим MSX-порталом.' });
        },

        authenticationStatus: function () {
            return Promise.resolve({ providerId: providerId, state: 'portal-managed' });
        },

        signOut: function () {
            return Promise.resolve({ providerId: providerId, state: 'portal-managed', message: 'Для выхода используйте функцию самого портала.' });
        },

        runtime: runtime,
        reload: loadRoot
    };
}

module.exports = {
    createMsxProviderAdapter: createMsxProviderAdapter,
    msxItemToProvider: msxItemToProvider
};
