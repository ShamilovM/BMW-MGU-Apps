'use strict';
var assert = require('node:assert/strict');
var config = require('./preview-config').createPreviewConfig();
assert.equal(config.source, 'native-drive-media-models');
assert.deepEqual(config.providers.map(function (p) { return p.id; }), ['youtube', 'rutube', 'vkvideo', 'msx', 'zona']);
config.providers.forEach(function (provider) {
  assert.ok(provider.integration, provider.id + ' missing integration descriptor');
  assert.ok(provider.auth && provider.auth.passwordOnDevice === false, provider.id + ' must not request passwords in the vehicle');
  assert.equal(provider.capabilities.verifiedOnTargetMgu, false);
});
assert.equal(config.platformProfiles.length, 2);
assert.equal(config.platformProfiles.find(function (p) { return p.id === 'ID8'; }).compatibility, 'resource-profile-required');
assert.equal(config.safety.videoRequiresConfirmedPark, true);
assert.equal(config.safety.missingOrStaleSignals, 'blocked');
process.stdout.write('DriveMedia Preview model tests passed\n');
