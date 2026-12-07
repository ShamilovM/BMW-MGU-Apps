'use strict';
var assert=require('node:assert/strict');
var config=require('./preview-config').createPreviewConfig();
var runtime=require('./model-runtime');
assert.equal(config.source,'native-drive-media-models');
assert.deepEqual(config.providers.map(function(p){return p.id;}),['youtube','rutube','vkvideo','msx','zona']);
config.providers.forEach(function(p){assert.ok(p.integration);assert.equal(p.auth.passwordOnDevice,false);assert.equal(p.capabilities.verifiedOnTargetMgu,false);});
assert.equal(config.platformProfiles.length,2);
assert.equal(config.safety.videoRequiresConfirmedPark,true);
Promise.all(config.providers.map(function(p){return runtime.run(p.id,'reset').then(function(s){assert.equal(s.phase,'ready');assert.ok(s.sections.length>0);return runtime.run(p.id,'open',{sectionId:s.sections[0].id});}).then(function(s){assert.equal(s.phase,'ready');assert.ok(s.page);return runtime.run(p.id,'state');}).then(function(s){assert.equal(s.providerId,p.id);});})).then(function(){
 return runtime.run('youtube','search',{query:'BMW'}).then(function(s){assert.equal(s.screen,'search-results');assert.ok(s.page);return runtime.run('youtube','details',{id:'youtube-demo-0',title:'BMW'});}).then(function(s){assert.equal(s.screen,'details');return runtime.run('youtube','back');}).then(function(s){assert.equal(s.screen,'search-results');});
}).then(function(){process.stdout.write('DriveMedia Preview native view-model integration tests passed\n');}).catch(function(error){process.stderr.write(error.stack+'\n');process.exitCode=1;});
