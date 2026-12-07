'use strict';
var engineModule=require('../../apps/drivemedia/provider-engine');
var viewModel=require('../../apps/drivemedia/provider-view-model');
var mockAdapters=require('./mock-adapters').createAdapters();
var instances={};
var liveEnabled=process.env.DRIVEMEDIA_LIVE_PREVIEW==='1';
var liveRuntime=null;
if(liveEnabled){
 var runtimeModule=require('../../apps/drivemedia/provider-runtime');
 liveRuntime=runtimeModule.createProviderRuntime({
  youtubeApiKey:process.env.DRIVEMEDIA_YOUTUBE_API_KEY||'',
  youtubeOAuthClientId:process.env.DRIVEMEDIA_YOUTUBE_OAUTH_CLIENT_ID||'',
  regionCode:process.env.DRIVEMEDIA_REGION_CODE||'RU',
  language:'ru',
  rutubeShowcaseSlug:process.env.DRIVEMEDIA_RUTUBE_SHOWCASE_SLUG||'',
  vkIdClientId:process.env.DRIVEMEDIA_VK_ID_CLIENT_ID||'',
  vkIdRedirectUri:process.env.DRIVEMEDIA_VK_ID_REDIRECT_URI||'',
  msxStartParameter:process.env.DRIVEMEDIA_MSX_START_PARAMETER||'m.zona.ms',
  msxAllowedHosts:(process.env.DRIVEMEDIA_MSX_ALLOWED_HOSTS||'msx.benzac.de').split(',').map(function(x){return x.trim();}).filter(Boolean),
  zonaAllowedHosts:['m.zona.ms','msx.zona.ms','.zona.ms']
 });
}
function get(id){
 if(!instances[id]){
  var engine=liveEnabled?liveRuntime.engine:engineModule.createProviderEngine(mockAdapters);
  instances[id]=viewModel.createProviderViewModel(id,engine);
 }
 return instances[id];
}
function run(id,action,args){
 var vm=get(id);args=args||{};
 if(action==='sections')return vm.loadSections(args);
 if(action==='open')return vm.openSection(String(args.sectionId||'home'),args);
 if(action==='search')return vm.search(String(args.query||''),args);
 if(action==='details')return vm.openDetails({id:String(args.id||''),title:String(args.title||'Материал')});
 if(action==='collection')return vm.openCollection({id:String(args.id||''),title:String(args.title||'Коллекция'),type:String(args.type||'collection')},args);
 if(action==='account')return vm.loadAccount(String(args.area||'profile'),args);
 if(action==='more')return vm.loadMore();
 if(action==='back')return vm.back();
 if(action==='reset'){vm.clear();return vm.loadSections({});}
 if(action==='state')return Promise.resolve(vm.snapshot());
 return Promise.reject(Object.assign(new Error('Unknown preview action'),{code:'UNKNOWN_ACTION'}));
}
function getMode(){return liveEnabled?'live':'mock';}
module.exports={run:run,getMode:getMode};
