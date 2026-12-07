'use strict';

/*
 * Non-secret DriveMedia runtime configuration.
 * Never place provider passwords, OAuth tokens, client secrets or encryption keys
 * in this file. Sensitive credentials are supplied by the platform vault.
 */

var fs = require('fs');
var path = require('path');

var ALLOWED = [
    'youtubeApiKey',
    'youtubeOAuthClientId',
    'youtubeRegionCode',
    'youtubeLanguage',
    'rutubeShowcaseSlug',
    'vkIdClientId',
    'vkIdRedirectUri',
    'vkIdDomain',
    'vkIdScope',
    'msxStartParameter',
    'msxPortalUrl',
    'msxAllowedHosts',
    'zonaAllowedHosts'
];

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim().slice(0, maxLength || 240);
}

function normalize(input) {
    input = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    var result = { schemaVersion: 1 };
    ALLOWED.forEach(function (key) {
        if (input[key] === undefined || input[key] === null) return;
        if (key === 'msxAllowedHosts' || key === 'zonaAllowedHosts') {
            if (Array.isArray(input[key])) result[key] = input[key].map(function (host) {
                return clean(host, 180).toLowerCase();
            }).filter(function (host) { return /^[a-z0-9.-]+$/.test(host); }).slice(0, 40);
        } else {
            result[key] = clean(input[key], key.indexOf('ApiKey') >= 0 ? 256 : 2048);
        }
    });
    if (result.youtubeRegionCode) {
        result.youtubeRegionCode = /^[A-Za-z]{2}$/.test(result.youtubeRegionCode)
            ? result.youtubeRegionCode.toUpperCase() : '';
    }
    return result;
}

function readRuntimeConfig(dataDir, overrides) {
    var file = path.join(clean(dataDir || process.cwd(), 1024), 'drivemedia.runtime.json');
    var loaded = {};
    try {
        loaded = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (ignore) {
        loaded = {};
    }
    var normalized = normalize(loaded);
    var override = normalize(overrides || {});
    return Object.assign({}, normalized, override, { schemaVersion: 1 });
}

function exampleConfig() {
    return {
        schemaVersion: 1,
        youtubeApiKey: 'RESTRICTED_YOUTUBE_DATA_API_KEY',
        youtubeOAuthClientId: 'REGISTERED_GOOGLE_TV_OAUTH_CLIENT_ID',
        youtubeRegionCode: 'RU',
        youtubeLanguage: 'ru',
        rutubeShowcaseSlug: 'PARTNER_APPROVED_SHOWCASE_SLUG',
        vkIdClientId: 'REGISTERED_VK_ID_APPLICATION_ID',
        vkIdRedirectUri: 'https://YOUR_AUTH_CALLBACK/vk',
        vkIdDomain: 'id.vk.ru',
        vkIdScope: 'video',
        msxStartParameter: 'menu:https://YOUR-PORTAL.example/start.json',
        zonaAllowedHosts: ['m.zona.ms', 'msx.zona.ms', '.zona.ms']
    };
}

module.exports = {
    ALLOWED: ALLOWED,
    normalize: normalize,
    readRuntimeConfig: readRuntimeConfig,
    exampleConfig: exampleConfig
};
