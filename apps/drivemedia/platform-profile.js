'use strict';

/*
 * Capability-driven BMW App Platform profiles.
 * Compatibility is selected by head-unit HMI/runtime, never by vehicle model or VIN.
 */

var HMI_PROFILES = {
    ID7: {
        id: 'ID7',
        family: 'MGU',
        compatibility: 'reference-profile',
        uiProfile: 'id7-rhmi',
        notes: 'RideTube documents an ID7/MGU installation. Actual renderer, audio and service capabilities are probed independently.'
    },
    ID8: {
        id: 'ID8',
        family: 'MGU',
        compatibility: 'requires-id8-resource-profile',
        uiProfile: '',
        notes: 'The MGU Store deployment metadata recognizes ID8, but DriveMedia RHMI resources and playback adapters require separate qualification.'
    }
};

var CAPABILITY_KEYS = [
    'nativeHmi', 'network', 'rotaryInput', 'touchInput',
    'audioOutput', 'videoSurface', 'videoDecoder',
    'vehicleSpeedSignal', 'gearSignal', 'usbMassStorage',
    'usbMtp', 'localSecureStorage'
];

function clean(value, maxLength) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim().slice(0, maxLength || 120);
}

function bool(value) {
    return value === true;
}

function detectPlatform(input) {
    input = input || {};
    var hmiId = clean(input.hmiId, 12).toUpperCase();
    var profile = HMI_PROFILES[hmiId] || null;
    var capabilities = {};
    CAPABILITY_KEYS.forEach(function (key) {
        capabilities[key] = bool(input.capabilities && input.capabilities[key]);
    });

    var missing = [];
    if (!profile) missing.push('unsupported-hmi-family');
    if (!capabilities.nativeHmi) missing.push('native-hmi-unavailable');
    if (!capabilities.network) missing.push('network-unavailable');
    var installed = profile !== null && !!profile.uiProfile && capabilities.nativeHmi;

    return {
        platformId: profile ? profile.id : 'unknown',
        family: profile ? profile.family : 'unknown',
        profile: profile,
        installable: installed,
        readyForOnlineCatalogues: installed && capabilities.network,
        compatibility: profile ? profile.compatibility : 'unsupported',
        recognizedPlatform: !!profile,
        uiCompatible: installed,
        capabilities: capabilities,
        missingRequirements: missing,
        canRenderVideo: capabilities.videoSurface && capabilities.videoDecoder,
        canPlayAudio: capabilities.audioOutput,
        verifiedForThisDevice: input.qualification === 'passed'
    };
}

function listProfiles() {
    return Object.keys(HMI_PROFILES).map(function (key) {
        return HMI_PROFILES[key];
    });
}

module.exports = {
    HMI_PROFILES: HMI_PROFILES,
    CAPABILITY_KEYS: CAPABILITY_KEYS,
    detectPlatform: detectPlatform,
    listProfiles: listProfiles
};
