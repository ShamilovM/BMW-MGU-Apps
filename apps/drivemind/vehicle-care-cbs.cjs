'use strict';

function findObjectWithKey(value, key) {
    if (!value || typeof value !== 'object') return null;
    if (Object.prototype.hasOwnProperty.call(value, key)) return value;
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
        var found = findObjectWithKey(value[keys[i]], key);
        if (found) return found;
    }
    return null;
}

function scalar(value) {
    if (value === undefined || value === null) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return value.length ? scalar(value[0]) : '';
    if (typeof value === 'object') {
        if (Object.prototype.hasOwnProperty.call(value, 'value')) return scalar(value.value);
        var keys = Object.keys(value);
        if (keys.length === 1) return scalar(value[keys[0]]);
    }
    return '';
}

function color(value) {
    var raw = scalar(value).toUpperCase();
    if (!raw) return null;
    var names = { DEFAULT: 0, RED: 1, YELLOW: 2, GREEN: 3, ORANGE: 4 };
    if (Object.prototype.hasOwnProperty.call(names, raw)) return names[raw];
    var n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n <= 4 ? n : null;
}

function findArrayContainingKey(value, key) {
    if (Array.isArray(value)) {
        if (value.some(function (item) { return !!findObjectWithKey(item, key); })) return value;
        for (var i = 0; i < value.length; i++) {
            var nested = findArrayContainingKey(value[i], key);
            if (nested) return nested;
        }
        return null;
    }
    if (!value || typeof value !== 'object') return null;
    var keys = Object.keys(value);
    for (var j = 0; j < keys.length; j++) {
        var found = findArrayContainingKey(value[keys[j]], key);
        if (found) return found;
    }
    return null;
}

function parseServiceList(value) {
    var items = findArrayContainingKey(value, 'cBSIdentifier');
    if (!items) {
        var one = findObjectWithKey(value, 'cBSIdentifier');
        items = one ? [one] : [];
    }
    return items.map(function (entry) {
        var source = findObjectWithKey(entry, 'cBSIdentifier') || entry || {};
        var name = scalar(source.cBSServcieName || source.cBSServiceName);
        if (!name) {
            var nameOwner = findObjectWithKey(entry, 'cBSServiceName') || findObjectWithKey(entry, 'cBSServcieName');
            if (nameOwner) name = scalar(nameOwner.cBSServiceName || nameOwner.cBSServcieName);
        }
        return {
            id: scalar(source.cBSIdentifier),
            name: name,
            distance: scalar(source.cBSServiceWay),
            date: scalar(source.cBSServiceDate),
            color: color(source.cBSColor)
        };
    }).filter(function (item) { return item.name.length > 0; }).slice(0, 40);
}

function parseNextService(value) {
    var source = findObjectWithKey(value, 'cBSDataSBAText') || {};
    return {
        name: scalar(source.cBSDataSBAText),
        distance: scalar(source.cBSDataSBADistance),
        date: scalar(source.cBSDataSBADate),
        color: color(source.cBSDataSBAColor)
    };
}

function statusLabel(code) {
    if (code === 1) return 'ТРЕБУЕТСЯ СЕЙЧАС';
    if (code === 2 || code === 4) return 'СКОРО';
    if (code === 3) return 'OK · ПО ДАННЫМ CBS';
    return 'СТАТУС НЕИЗВЕСТЕН';
}

module.exports = { findObjectWithKey, scalar, color, parseServiceList, parseNextService, statusLabel };
