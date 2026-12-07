'use strict';

var DEFAULT_SETTINGS = {
    schemaVersion: 1,
    language: 'ru',
    theme: 'm_tricolour',
    subtitleEnabled: true,
    subtitleLanguage: 'ru',
    subtitleSize: 22,
    subtitleBackground: 'semi',
    videoQuality: 'auto',
    frameRate: 'auto',
    aspectRatio: 'auto',
    hdr: false,
    audioLanguage: 'auto',
    autoplay: false,
    resume: true,
    seekSeconds: 10,
    history: true,
    cacheMb: 128,
    motionBehavior: 'pause',
    videoTarget: 'off'
};

var CHOICES = {
    language: ['ru', 'en', 'system'],
    theme: ['m_tricolour', 'm_red', 'ice', 'amber'],
    subtitleLanguage: ['ru', 'en', 'original', 'off'],
    subtitleBackground: ['none', 'semi', 'solid'],
    videoQuality: ['auto', '360p', '480p', '720p', '1080p', '1440p', '2160p'],
    frameRate: ['auto', '24', '30', '60'],
    aspectRatio: ['auto', 'fit', 'fill'],
    audioLanguage: ['auto', 'ru', 'en', 'original'],
    motionBehavior: ['pause', 'audio-only'],
    videoTarget: ['off', 'mgu', 'cluster-middle', 'cluster-full']
};

function copyObject(input) {
    var out = {};
    Object.keys(input || {}).forEach(function (key) { out[key] = input[key]; });
    return out;
}

function normalizeSettings(input) {
    var source = copyObject(input);
    var result = copyObject(DEFAULT_SETTINGS);
    if (source.schemaVersion === 0) {
        if (source.quality && !source.videoQuality) result.videoQuality = source.quality;
        if (source.subtitles !== undefined && source.subtitleEnabled === undefined) result.subtitleEnabled = !!source.subtitles;
    }
    Object.keys(DEFAULT_SETTINGS).forEach(function (key) {
        if (key === 'schemaVersion' || source[key] === undefined) return;
        result[key] = source[key];
    });
    result.schemaVersion = DEFAULT_SETTINGS.schemaVersion;

    Object.keys(CHOICES).forEach(function (key) {
        if (CHOICES[key].indexOf(result[key]) === -1) result[key] = DEFAULT_SETTINGS[key];
    });

    ['subtitleEnabled', 'hdr', 'autoplay', 'resume', 'history'].forEach(function (key) {
        result[key] = result[key] === true;
    });

    result.subtitleSize = clampNumber(result.subtitleSize, 16, 32, DEFAULT_SETTINGS.subtitleSize);
    result.seekSeconds = [5, 10, 15, 30].indexOf(Number(result.seekSeconds)) !== -1 ? Number(result.seekSeconds) : DEFAULT_SETTINGS.seekSeconds;
    result.cacheMb = [64, 128, 256, 512].indexOf(Number(result.cacheMb)) !== -1 ? Number(result.cacheMb) : DEFAULT_SETTINGS.cacheMb;

    // There is deliberately no allowVideoWhileDriving setting.
    return result;
}

function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
}

function createSettingsStore(adapter) {
    if (!adapter || typeof adapter.read !== 'function' || typeof adapter.write !== 'function') {
        throw new Error('A read/write settings adapter is required');
    }
    var current = normalizeSettings(adapter.read());

    return {
        get: function (key) {
            return current[key];
        },
        all: function () {
            return copyObject(current);
        },
        set: function (key, value) {
            var next = copyObject(current);
            next[key] = value;
            next = normalizeSettings(next);
            if (next[key] !== value && String(next[key]) !== String(value)) {
                throw new Error('Invalid value for setting: ' + key);
            }
            current = next;
            adapter.write(copyObject(current));
            return current[key];
        },
        reset: function () {
            current = copyObject(DEFAULT_SETTINGS);
            adapter.write(copyObject(current));
            return copyObject(current);
        }
    };
}

function createMemoryAdapter(initial) {
    var stored = copyObject(initial || {});
    return {
        read: function () { return copyObject(stored); },
        write: function (value) { stored = copyObject(value); }
    };
}

module.exports = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    normalizeSettings: normalizeSettings,
    createSettingsStore: createSettingsStore,
    createMemoryAdapter: createMemoryAdapter
};
