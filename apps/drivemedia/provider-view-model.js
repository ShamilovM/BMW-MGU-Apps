'use strict';

/*
 * Provider-specific catalogue navigation state model for the native HMI.
 * Rendering widgets/screens are supplied by each HMI resource profile.
 */

var providers = require('./providers');
var experience = require('./provider-experience');
var contentModel = require('./content-model');

function viewError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
}

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, maxLength || 240);
}

function normalizeListResponse(response, providerId, title, id) {
    var items = response && Array.isArray(response.items) ? response.items : [];
    return contentModel.normalizePage({
        id: id || 'page',
        title: title || '',
        layout: 'grid',
        items: items
    }, providerId);
}

function errorView(error) {
    return {
        code: clean(error && error.code || 'PROVIDER_ERROR', 80),
        message: clean(error && error.message || 'Не удалось загрузить содержимое.', 240)
    };
}

function createProviderViewModel(providerId, engine, options) {
    options = options || {};
    var provider = providers.getProvider(providerId);
    var profile = experience.getExperience(providerId);
    if (!provider || !profile) throw viewError('UNKNOWN_PROVIDER', 'Unknown DriveMedia provider: ' + providerId);
    if (!engine) throw viewError('PROVIDER_ENGINE_REQUIRED', 'Provider engine is required.');

    var state = {
        providerId: providerId,
        providerName: provider.name,
        phase: 'idle',
        screen: 'sections',
        sections: [],
        page: null,
        selectedItem: null,
        account: { state: 'unknown', profile: null },
        searchQuery: '',
        breadcrumbs: [],
        nextPage: '',
        hasMore: false,
        error: null,
        updatedAt: Date.now()
    };
    var listeners = [];
    var lastOperation = null;
    var requestToken = 0;

    function snapshot() {
        return JSON.parse(JSON.stringify(state));
    }

    function emit(reason) {
        state.updatedAt = Date.now();
        var value = snapshot();
        value.reason = reason || 'update';
        listeners.slice().forEach(function (listener) {
            try { listener(value); } catch (ignore) {}
        });
    }

    function begin(screen, operation) {
        requestToken += 1;
        lastOperation = operation || null;
        state.phase = 'loading';
        state.screen = screen;
        state.error = null;
        emit('loading');
        return requestToken;
    }

    function fail(token, error) {
        if (token !== requestToken) return snapshot();
        state.phase = 'error';
        state.error = errorView(error);
        emit('error');
        return snapshot();
    }

    function applyPage(token, page, response, reason) {
        if (token !== requestToken) return snapshot();
        if (!page) return fail(token, viewError('INVALID_PAGE', 'Провайдер вернул пустую страницу.'));
        state.phase = 'ready';
        state.page = page;
        state.nextPage = clean(response && (response.nextPage || page.nextPage), 300);
        state.hasMore = !!(response && response.hasMore || page.hasMore || state.nextPage);
        state.error = null;
        emit(reason || 'page');
        return snapshot();
    }

    function listToPage(response, title, pageId) {
        var normalized = normalizeListResponse(response, providerId, title, pageId);
        if (!normalized) throw viewError('INVALID_PROVIDER_RESPONSE', 'Провайдер вернул некорректный список.');
        normalized.nextPage = clean(response && response.nextPage, 300);
        normalized.hasMore = !!(response && response.nextPage);
        return normalized;
    }

    function pushBreadcrumb(label, screen, id) {
        state.breadcrumbs.push({
            title: clean(label, 100),
            screen: clean(screen, 40),
            id: clean(id, 180),
            previous: {
                screen: state.screen,
                phase: state.phase,
                page: state.page,
                selectedItem: state.selectedItem,
                searchQuery: state.searchQuery,
                nextPage: state.nextPage,
                hasMore: state.hasMore,
                error: state.error,
                lastOperation: lastOperation
            }
        });
        if (state.breadcrumbs.length > 12) state.breadcrumbs.shift();
    }

    return {
        provider: provider,
        experience: profile,
        snapshot: snapshot,
        onChange: function (listener, emitCurrent) {
            if (typeof listener !== 'function') throw new TypeError('listener must be a function');
            listeners.push(listener);
            if (emitCurrent !== false) listener(snapshot());
            return function () {
                var index = listeners.indexOf(listener);
                if (index >= 0) listeners.splice(index, 1);
            };
        },

        loadSections: function (args) {
            var token = begin('sections', { type: 'sections', args: args || {} });
            if (typeof engine.sections !== 'function') return Promise.resolve(fail(token, viewError('SECTIONS_UNAVAILABLE', 'Этот сервис пока не предоставляет разделы.')));
            return Promise.resolve().then(function () { return engine.sections(providerId, args || {}); }).then(function (result) {
                if (token !== requestToken) return snapshot();
                state.sections = result.sections || [];
                state.account = result.account || state.account;
                state.phase = 'ready';
                state.page = null;
                state.error = null;
                emit('sections');
                return snapshot();
            }).catch(function (error) { return fail(token, error); });
        },

        openSection: function (sectionId, args) {
            args = args || {};
            var section = state.sections.filter(function (item) { return item.id === sectionId; })[0];
            if (section && section.kind === 'search') {
                pushBreadcrumb(section.title, 'sections', sectionId);
                state.screen = 'search';
                state.phase = 'ready';
                state.page = null;
                state.searchQuery = '';
                emit('search');
                return Promise.resolve(snapshot());
            }
            pushBreadcrumb(section && section.title || sectionId, 'sections', sectionId);
            var token = begin('catalogue', { type: 'catalogue', sectionId: sectionId, args: args });
            var operation;
            if (sectionId === 'home' || sectionId === 'popular' || section && section.kind === 'feed' && (sectionId === 'home' || sectionId === 'popular')) {
                operation = Promise.resolve(engine.home(providerId, Object.assign({}, args, { sectionId: sectionId }))).then(function (response) {
                    return { response: response, page: listToPage(response, provider.name + ' · Главная', 'home') };
                });
            } else if (section && section.kind === 'account') {
                operation = Promise.resolve(engine.accountPage(providerId, sectionId, args)).then(function (response) {
                    return { response: response, page: response.page };
                });
            } else if (providerId === 'rutube' && section && Array.isArray(section.resources) && section.resources.length) {
                var resources = section.resources.slice(0, 8);
                operation = Promise.all(resources.map(function (resource) {
                    return engine.catalogue(providerId, sectionId, Object.assign({}, args, {
                        resourceId: resource.id || resource.objectId,
                        resourceUrl: resource.url,
                        title: section.title
                    }));
                })).then(function (responses) {
                    var shelves = responses.map(function (result, index) {
                        return {
                            id: resources[index].id || resources[index].objectId || 'resource-' + index,
                            title: resources[index].type || section.title,
                            kind: 'rutube-resource',
                            items: result.page ? result.page.items : [],
                            nextPage: result.page ? result.page.nextPage : '',
                            hasMore: result.page ? result.page.hasMore : false
                        };
                    });
                    var first = responses[0] || {};
                    return {
                        response: {
                            page: {
                                id: section.id,
                                title: section.title,
                                layout: 'pages',
                                shelves: shelves,
                                items: [],
                                nextPage: first.page && first.page.nextPage || '',
                                hasMore: shelves.some(function (shelf) { return shelf.hasMore; })
                            }
                        },
                        page: null
                    };
                }).then(function (result) {
                    result.page = contentModel.normalizePage(result.response.page, providerId);
                    return result;
                });
            } else {
                var catalogueArgs = Object.assign({}, args);
                if (providerId === 'vkvideo') {
                    catalogueArgs.collectionType = sectionId === 'albums' ? 'albums' : 'videos';
                    catalogueArgs.ownerId = catalogueArgs.ownerId === undefined ? 0 : catalogueArgs.ownerId;
                }
                operation = Promise.resolve(engine.catalogue(providerId, sectionId, catalogueArgs)).then(function (response) {
                    return { response: response, page: response.page };
                });
            }
            return operation.then(function (result) {
                return applyPage(token, result.page, result.response, 'catalogue');
            }).catch(function (error) { return fail(token, error); });
        },

        search: function (query, args) {
            var q = clean(query, 160);
            if (q.length < 2) return Promise.resolve(fail(requestToken, viewError('INVALID_QUERY', 'Введите не менее двух символов.')));
            state.searchQuery = q;
            var token = begin('search-results', { type: 'search', query: q, args: args || {} });
            return Promise.resolve(engine.search(providerId, q, args || {})).then(function (response) {
                return applyPage(token, listToPage(response, 'Результаты: ' + q, 'search'), response, 'search-results');
            }).catch(function (error) { return fail(token, error); });
        },

        openCollection: function (item, args) {
            if (!item || !item.id) return Promise.resolve(fail(requestToken, viewError('INVALID_COLLECTION', 'Не выбрана коллекция.')));
            var type = item.type || item.kind;
            if (['channel', 'playlist', 'album', 'collection', 'series'].indexOf(type) < 0) {
                return Promise.resolve(fail(requestToken, viewError('NOT_A_COLLECTION', 'Выбранный материал не является коллекцией.')));
            }
            pushBreadcrumb(item.title, state.screen, item.id);
            var token = begin('collection', { type: 'collection', id: item.id, collectionType: type, args: args || {} });
            return Promise.resolve(engine.collection(providerId, item.id, type, args || {})).then(function (response) {
                return applyPage(token, response.page, response, 'collection');
            }).catch(function (error) { return fail(token, error); });
        },

        openDetails: function (item) {
            if (!item || !item.id) return Promise.resolve(fail(requestToken, viewError('INVALID_ITEM', 'Не выбран материал.')));
            pushBreadcrumb(item.title, state.screen, item.id);
            var token = begin('details', { type: 'details', id: item.id });
            return Promise.resolve(engine.details(providerId, item.id)).then(function (details) {
                if (token !== requestToken) return snapshot();
                state.selectedItem = details;
                state.phase = 'ready';
                state.error = null;
                emit('details');
                return snapshot();
            }).catch(function (error) { return fail(token, error); });
        },

        loadAccount: function (area, args) {
            pushBreadcrumb(area, state.screen, area);
            var token = begin('account', { type: 'account', area: area, args: args || {} });
            return Promise.resolve(engine.accountPage(providerId, area, args || {})).then(function (response) {
                return applyPage(token, response.page, response, 'account');
            }).catch(function (error) { return fail(token, error); });
        },

        loadRelated: function (itemId, args) {
            var token = begin('related', { type: 'related', itemId: itemId, args: args || {} });
            return Promise.resolve(engine.related(providerId, itemId, args || {})).then(function (response) {
                return applyPage(token, response.page, response, 'related');
            }).catch(function (error) { return fail(token, error); });
        },

        loadMore: function () {
            if (!state.hasMore || !lastOperation) return Promise.resolve(snapshot());
            var operation = Object.assign({}, lastOperation, {
                args: Object.assign({}, lastOperation.args || {}, { pageToken: state.nextPage })
            });
            var token = begin(state.screen, operation);
            var promise;
            if (operation.type === 'search') {
                promise = engine.search(providerId, operation.query, operation.args).then(function (response) {
                    return { response: response, page: listToPage(response, 'Результаты: ' + operation.query, 'search') };
                });
            } else if (operation.type === 'account') {
                promise = engine.accountPage(providerId, operation.area, operation.args).then(function (response) {
                    return { response: response, page: response.page };
                });
            } else if (operation.type === 'collection') {
                promise = engine.collection(providerId, operation.id, operation.collectionType, operation.args).then(function (response) {
                    return { response: response, page: response.page };
                });
            } else if (operation.type === 'catalogue') {
                promise = engine.catalogue(providerId, operation.sectionId, operation.args).then(function (response) {
                    return { response: response, page: response.page };
                });
            } else {
                return Promise.resolve(snapshot());
            }
            return Promise.resolve(promise).then(function (result) {
                if (token !== requestToken) return snapshot();
                var previous = state.page || { items: [], shelves: [] };
                var merged = {
                    id: result.page.id,
                    title: result.page.title || previous.title,
                    layout: result.page.layout || previous.layout,
                    items: (previous.items || []).concat(result.page.items || []),
                    shelves: (previous.shelves || []).concat(result.page.shelves || []),
                    nextPage: result.page.nextPage,
                    hasMore: result.page.hasMore
                };
                return applyPage(token, merged, result.response, 'page-more');
            }).catch(function (error) { return fail(token, error); });
        },

        back: function () {
            requestToken += 1;
            var crumb = state.breadcrumbs.pop();
            if (!crumb) {
                state.screen = 'sections';
                state.page = null;
                state.selectedItem = null;
                state.phase = 'ready';
                state.nextPage = '';
                state.hasMore = false;
                state.error = null;
                emit('back-home');
                return Promise.resolve(snapshot());
            }
            var previous = crumb.previous || {};
            state.screen = previous.screen || crumb.screen || 'sections';
            state.phase = previous.phase === 'loading' ? 'ready' : (previous.phase || 'ready');
            state.page = previous.page || null;
            state.selectedItem = previous.selectedItem || null;
            state.searchQuery = previous.searchQuery || '';
            state.nextPage = previous.nextPage || '';
            state.hasMore = !!previous.hasMore;
            state.error = previous.error || null;
            lastOperation = previous.lastOperation || null;
            emit('back');
            return Promise.resolve(snapshot());
        },

        clear: function () {
            requestToken += 1;
            lastOperation = null;
            state.phase = 'idle';
            state.screen = 'sections';
            state.sections = [];
            state.page = null;
            state.selectedItem = null;
            state.searchQuery = '';
            state.breadcrumbs = [];
            state.nextPage = '';
            state.hasMore = false;
            state.error = null;
            emit('clear');
            return snapshot();
        }
    };
}

module.exports = {
    createProviderViewModel: createProviderViewModel,
    normalizeListResponse: normalizeListResponse,
    errorView: errorView
};
