'use strict';
var providers = require('../../apps/drivemedia/providers');
var experiences = require('../../apps/drivemedia/provider-experience');
var platform = require('../../apps/drivemedia/platform-profile');
var runtime = require('./model-runtime');
function createPreviewConfig() {
  return {
    source: 'native-drive-media-models',
    mode: runtime.getMode(),
    providers: providers.listProviders().map(function (provider) {
      var experience = experiences.getExperience(provider.id);
      return {
        id: provider.id, name: provider.name, family: provider.family,
        integration: provider.integration, status: provider.status, notes: provider.notes,
        auth: experience ? experience.auth : null,
        catalogue: experience ? experience.catalogue : [],
        playback: experience ? experience.playback : null,
        capabilities: providers.capabilityRecord(provider.id)
      };
    }),
    platformProfiles: platform.listProfiles().map(function (profile) {
      return { id: profile.id, family: profile.family, compatibility: profile.compatibility, uiProfile: profile.uiProfile, notes: profile.notes };
    }),
    safety: { videoRequiresConfirmedPark: true, movingState: 'blocked', missingOrStaleSignals: 'blocked', previewOnly: true }
  };
}
module.exports = { createPreviewConfig: createPreviewConfig };
