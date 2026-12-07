'use strict';
var experiences=require('../../apps/drivemedia/provider-experience');
var titles={
 youtube:['BMW MGU: обзор интерфейса','Технологии и автомобили','Путешествие по Европе','Музыка в дороге','Настройка iDrive 7','Канал BMW Lab','Плейлист: дальняя дорога','Коротко о технологиях'],
 rutube:['Документальный фильм','Новости дня','Автомобильный обзор','Путешествия по России','Канал Автоэксперт','Сериал: Дороги России','Подборка премьер'],
 vkvideo:['Лучшее за неделю','Тест-драйв седана','Научный разбор','Концертная запись','Сообщество Авто','Альбом путешествий'],
 msx:['Медиапортал','Онлайн-кинотеатр','Радио и музыка','Категория: Фильмы','Коллекция для семьи'],
 zona:['Каталог фильмов','Новые сериалы','Семейная коллекция','Серия: Путешествия','Категория: Комедии']
};
function makeItems(providerId,query,pageToken){
 var all=titles[providerId]||[], start=pageToken==='page-2'?4:0, end=pageToken==='page-2'?all.length:Math.min(4,all.length);
 return all.slice(start,end).filter(function(title){return !query||title.toLowerCase().indexOf(String(query).toLowerCase())>=0;}).map(function(title,index){
  var absolute=start+index, type=absolute===2?'collection':absolute===3?'channel':/канал|сообщество/i.test(title)?'channel':/плейлист|альбом|коллекция|подборка|категория/i.test(title)?'collection':/сериал|серия/i.test(title)?'series':'video';
  return {id:providerId+'-demo-'+absolute,title:title,type:type,subtitle:'Демонстрационные данные · '+providerId,summary:'Материал для проверки нативной модели DriveMedia. Реальный источник не подключён.',durationSeconds:600+absolute*120,playable:false,childrenAvailable:type!=='video',badges:['DEMO']};
 });
}
function pageResponse(providerId,args){
 var pageToken=args&&args.pageToken||'', items=makeItems(providerId,args&&args.query,pageToken);
 return {page:{id:(args&&args.sectionId)||'catalogue',title:(args&&args.title)||((args&&args.sectionId)||'Каталог'),layout:'grid',items:items,nextPage:pageToken?'':'page-2',hasMore:!pageToken}};
}
function createAdapters(){
 var adapters={};
 experiences.listExperiences().forEach(function(profile){
  var id=profile.providerId;
  var sections=profile.catalogue.map(function(name){
   var account=['subscriptions','liked','playlists','channels','history','my-videos','albums','comments','favorites','continue-watching'].indexOf(name)>=0;
   return {id:name,title:name.replace(/-/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase();}),kind:name==='search'?'search':account?'account':'feed',childrenAvailable:true};
  });
  adapters[id]={
   sections:function(){return {sections:sections,account:{state:'signed-out',profile:null}};},
   home:function(args){return {items:makeItems(id,args&&args.query,args&&args.pageToken),nextPage:args&&args.pageToken?'':'page-2'};},
   catalogue:function(args){return pageResponse(id,args);},
   search:function(args){return {items:makeItems(id,args&&args.query,args&&args.pageToken),nextPage:args&&args.pageToken?'':'page-2'};},
   details:function(args){var item=makeItems(id,'',args&&args.id&&String(args.id).endsWith('-4')?'page-2':'')[0];return item&&item.id===args.id?item:{id:args.id,title:'Демонстрационный материал',type:'video',playable:false,summary:'Демо-карточка. Реальный источник не подключён.'};},
   collection:function(args){var token=args&&args.pageToken||'';return pageResponse(id,{sectionId:args.collectionType,title:'Содержимое коллекции',pageToken:token});},
   accountPage:function(args){return {page:{id:args.area,title:args.area,layout:'grid',items:[]},account:{state:'signed-out',profile:null}};},
   related:function(){return {page:{id:'related',title:'Похожие материалы',layout:'grid',items:makeItems(id,'').slice(0,3)}};}
  };
 });
 return adapters;
}
module.exports={createAdapters:createAdapters};
