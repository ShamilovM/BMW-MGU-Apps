'use strict';
var engineModule=require('../../apps/drivemedia/provider-engine');
var viewModel=require('../../apps/drivemedia/provider-view-model');
var adapters=require('./mock-adapters').createAdapters();
var instances={};
function get(id){if(!instances[id]){var engine=engineModule.createProviderEngine(adapters);instances[id]=viewModel.createProviderViewModel(id,engine);}return instances[id];}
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
module.exports={run:run};
