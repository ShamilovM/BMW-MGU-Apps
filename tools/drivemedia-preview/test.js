'use strict';
var assert=require('node:assert/strict');
var config=require('./preview-config').createPreviewConfig();
var runtime=require('./model-runtime');
assert.equal(config.source,'native-drive-media-models');
assert.deepEqual(config.providers.map(function(p){return p.id;}),['youtube','rutube','vkvideo','msx','zona']);
config.providers.forEach(function(p){assert.ok(p.integration);assert.equal(p.auth.passwordOnDevice,false);assert.equal(p.capabilities.verifiedOnTargetMgu,false);});
assert.equal(config.platformProfiles.length,2);
assert.equal(config.safety.videoRequiresConfirmedPark,true);
Promise.all(config.providers.map(function(p){return runtime.run(p.id,'reset').then(function(s){assert.equal(s.phase,'ready');assert.ok(s.sections.length>0);var first=s.sections.filter(function(x){return x.kind!=='search';})[0];return runtime.run(p.id,'open',{sectionId:first.id});}).then(function(s){assert.equal(s.phase,'ready');assert.ok(s.page);assert.ok(s.page.items.every(function(x){return x.providerId===p.id&&x.badges.indexOf('DEMO')>=0;}));return runtime.run(p.id,'state');}).then(function(s){assert.equal(s.providerId,p.id);});})).then(function(){
 return runtime.run('youtube','search',{query:'BMW'}).then(function(s){assert.equal(s.screen,'search-results');assert.ok(s.page);assert.ok(s.hasMore);return runtime.run('youtube','more');}).then(function(s){assert.equal(s.reason,'page-more');assert.equal(s.page.items.length,8);assert.equal(s.hasMore,false);return runtime.run('youtube','reset');}).then(function(s){var collection=s.sections.find(function(x){return x.id==='playlists';});return runtime.run('youtube','open',{sectionId:'popular'}).then(function(p){var c=p.page.items.find(function(x){return x.type==='collection'||x.type==='channel';});assert.ok(c);return runtime.run('youtube','collection',{id:c.id,title:c.title,type:c.type});});}).then(function(s){assert.equal(s.screen,'collection');assert.ok(s.page.items.length>0);return runtime.run('youtube','back');}).then(function(s){assert.equal(s.screen,'catalogue');});
}).then(function(){process.stdout.write('DriveMedia Preview native content, pagination and collection tests passed\n');}).catch(function(error){process.stderr.write(error.stack+'\n');process.exitCode=1;});
