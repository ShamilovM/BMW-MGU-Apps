'use strict';

/*
 * Capability-driven BMW App Platform profiles.
 * No vehicle model/VIN assumptions. HMI family and installed RHMI resource pack
 * are resolved independently; unknown families can opt in only with a known
 * compatible resource profile supplied by the platform bootstrap.
 */

var HMI_PROFILES = {
    ID7: {
        id: 'ID7', family: 'MGU', compatibility: 'reference-profile',
        uiProfile: 'id7-rhmi',
        notes: 'RideTube documents ID7/MGU. Playback and optional hardware services are probed independently.'
    },
    ID8: {
        id: 'ID8', family: 'MGU', compatibility: 'resource-profile-required',
        uiProfile: '',
        notes: 'ID8 requires an explicitly installed and qualified RHMI resource profile.'
    }
};

var RESOURCE_PROFILES = {
    'id7-rhmi': { id: 'id7-rhmi', family: 'MGU', hmiFamily: 'ID7' },
    'id8-rhmi': { id: 'id8-rhmi', family: 'MGU', hmiFamily: 'ID8' }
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

function detectPlatform(input) {
    input = input || {};
    var hmiId = clean(input.hmiId, 24).toUpperCase();
    var declared = HMI_PROFILES[hmiId] || null;
    var requestedResource = clean(input.resourceProfile || (declared && declared.uiProfile), 64).toLowerCase();
    var resource = RESOURCE_PROFILES[requestedResource] || null;
    var profile = declared ? Object.assign({}, declared) : null;

    if (!profile && resource) {
        profile = {
            id: hmiId || resource.hmiFamily,
            family: resource.family,
            compatibility: 'explicit-resource-profile',
            uiProfile: resource.id,
            notes: 'Unknown HMI family using an explicitly declared RHMI resource profile; qualify before release.'
        };
    } else if (profile && resource && (!resource.hmiFamily || resource.hmiFamily === profile.id)) {
        profile.uiProfile = resource.id;
        profile.compatibility = 'explicit-resource-profile';
    }

    var capabilities = {};
    CAPABILITY_KEYS.forEach(function (key) {
        capabilities[key] = !!(input.capabilities && input.capabilities[key] === true);
    });

    var missing = [];
    if (!profile) missing.push('unsupported-hmi-family-or-resource-profile');
    if (!resource && !(profile && profile.uiProfile)) missing.push('rhmi-resource-profile-unavailable');
    if (!capabilities.nativeHmi) missing.push('native-hmi-unavailable');
    if (!capabilities.network) missing.push('network-unavailable');

    var uiCompatible = !!(profile && profile.uiProfile && capabilities.nativeHmi && resource);
    var installable = uiCompatible && input.packageRuntime !== false;
    return {
        platformId: profile ? profile.id : 'unknown',
        family: profile ? profile.family : 'unknown',
        profile: profile,
        resourceProfile: resource ? resource.id : '',
        installable: installable,
        readyForOnlineCatalogues: installable && capabilities.network,
        compatibility: profile ? profile.compatibility : 'unsupported',
        recognizedPlatform: !!profile,
        uiCompatible: uiCompatible,
        capabilities: capabilities,
        missingRequirements: missing,
        canRenderVideo: capabilities.videoSurface && capabilities.videoDecoder,
        canPlayAudio: capabilities.audioOutput,
        verifiedForThisDevice: input.qualification === 'passed'
    };
}

function listProfiles() {
    return Object.keys(HMI_PROFILES).map(function (key) { return HMI_PROFILES[key]; });
}

function listResourceProfiles() {
    return Object.keys(RESOURCE_PROFILES).map(function (key) { return RESOURCE_PROFILES[key]; });
}

module.exports = {
    HMI_PROFILES: HMI_PROFILES,
    RESOURCE_PROFILES: RESOURCE_PROFILES,
    CAPABILITY_KEYS: CAPABILITY_KEYS,
    detectPlatform: detectPlatform,
    listProfiles: listProfiles,
    listResourceProfiles: listResourceProfiles
};
