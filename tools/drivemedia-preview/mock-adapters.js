'use strict';
var experiences = require('../../apps/drivemedia/provider-experience');
var titles = {
 youtube:['BMW MGU: обзор интерфейса','Технологии и автомобили','Путешествие по Европе','Музыка в дороге','Настройка iDrive 7'],
 rutube:['Документальный фильм','Новости дня','Автомобильный обзор','Путешествия по России'],
 vkvideo:['Лучшее за неделю','Тест-драйв седана','Научный разбор','Концертная запись'],
 msx:['Медиапортал','Онлайн-кинотеатр','Радио и музыка'],
 zona:['Каталог фильмов','Новые сериалы','Семейная коллекция']
};
function items(id, query) {
 var list=titles[id]||[];
 return list.filter(function(title){return !query||title.toLowerCase().indexOf(String(query).toLowerCase())>=0;}).map(function(title,index){
  return {id:id+'-demo-'+index,title:title,type:index===0?'video':'collection',subtitle:'Демонстрационные данные · '+id,summary:'Материал для проверки нативной модели DriveMedia. Реальный источник не подключён.',durationSeconds:600+index*120,playable:false,childrenAvailable:true,badges:['DEMO']};
 });
}
function createAdapters() {
 var adapters={};
 experiences.listExperiences().forEach(function(profile){
  var id=profile.providerId;
  var sections=profile.catalogue.map(function(name,index){return {id:name,title:name.replace(/-/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase();}),kind:name==='search'?'search':name==='subscriptions'||name==='liked'||name==='history'?'account':'feed'};});
  adapters[id]={
   sections:function(){return {sections:sections,account:{state:'signed-out',profile:null}};},
   home:function(args){return {items:items(id,args&&args.query)};},
   catalogue:function(args){var list=items(id,args.sectionId);return {page:{id:args.sectionId,title:args.sectionId,layout:'grid',items:list,nextPage:'',hasMore:false}};},
   search:function(args){return {items:items(id,args.query)};},
   details:function(args){return items(id,'').filter(function(item){return item.id===args.id;})[0]||{id:args.id,title:'Демонстрационный материал',type:'video',playable:false};},
   collection:function(args){return {page:{id:args.collectionId,title:'Коллекция',layout:'grid',items:items(id,'')}};},
   accountPage:function(args){return {page:{id:args.area,title:args.area,layout:'grid',items:[]},account:{state:'signed-out',profile:null}};},
   related:function(args){return {page:{id:'related',title:'Похожие материалы',layout:'grid',items:items(id,'')}};}
  };
 });
 return adapters;
}
module.exports={createAdapters:createAdapters};
