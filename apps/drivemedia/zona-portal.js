'use strict';

/*
 * ZONA is exposed through its documented Media Station X start parameter.
 * No hidden Zona API or standalone stream extractor is assumed.
 */

var DEFAULT_START_PARAMETER = 'm.zona.ms';

function normalizeStartParameter(value) {
    var text = String(value || DEFAULT_START_PARAMETER).trim();
    if (text === DEFAULT_START_PARAMETER) return DEFAULT_START_PARAMETER;
    if (/^https:\/\//i.test(text)) {
        try {
            var parsed = new (require('url').URL)(text);
            if (parsed.protocol === 'https:' && parsed.hostname) return parsed.toString();
        } catch (ignore) {}
    }
    throw new Error('ZONA Start Parameter must be the documented m.zona.ms portal or a verified HTTPS MSX portal.');
}

function getZonaPortalPreset() {
    return {
        providerId: 'zona',
        runtime: 'msx-native',
        portalHost: 'm.zona.ms',
        startParameter: DEFAULT_START_PARAMETER,
        accountMode: 'portal-managed',
        navigationMode: 'native-msx-pages',
        playbackMode: 'portal-defined-msx-actions'
    };
}

module.exports = {
    DEFAULT_START_PARAMETER: DEFAULT_START_PARAMETER,
    normalizeStartParameter: normalizeStartParameter,
    getZonaPortalPreset: getZonaPortalPreset
};
