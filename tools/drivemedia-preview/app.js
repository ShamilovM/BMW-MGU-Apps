(function(){
'use strict';
const providers=[
 {id:'youtube',name:'YouTube',mark:'▶',desc:'Видео, каналы и подписки',tone:'youtube'},
 {id:'rutube',name:'Rutube',mark:'R',desc:'Российская видеоплатформа',tone:'rutube'},
 {id:'vkvideo',name:'VK Видео',mark:'VK',desc:'Видео и сообщества VK',tone:'vk'},
 {id:'msx',name:'Media Station X',mark:'MS',desc:'Медиакаталоги и порталы',tone:'msx'},
 {id:'zona',name:'ZONA',mark:'Z',desc:'Каталог через портал MSX',tone:'zona'}
];
let config=null,model=null,selected=0,searchTimer=null,screen='home',providerId=null,busy=false;
const $=id=>document.getElementById(id),current=()=>providers.find(p=>p.id===providerId)||providers[0];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function call(action,args){
 busy=true;render();
 return fetch('/api/model?'+new URLSearchParams(Object.assign({provider:providerId,action},args||{})))
 .then(r=>r.json().then(d=>{if(!r.ok)throw Error(d.error&&d.error.message||'Ошибка сервиса');return d;}))
 .then(d=>{model=d;screen=d.screen||screen;busy=false;render();return d;})
 .catch(e=>{busy=false;$('screenContent').innerHTML='<div class="notice">'+esc(e.message)+'</div>';});
}
function serviceCards(){
 return '<div class="launcher-head"><div><p class="eyebrow">BMW MULTIMEDIA EXPERIENCE</p><h1>Выберите сервис</h1><p>Ваши видеосервисы в одном нативном интерфейсе</p></div><span class="launcher-mark">M PERFORMANCE</span></div>'+
 '<div class="service-grid">'+providers.map((p,i)=>'<button class="service-card '+p.tone+(i===selected?' selected':'')+'" data-provider="'+p.id+'"><span class="service-mark">'+p.mark+'</span><span class="service-copy"><b>'+p.name+'</b><small>'+p.desc+'</small></span><span class="service-arrow">›</span></button>').join('')+'</div>'+
 '<p class="launcher-footnote">Доступность каталога, входа и воспроизведения зависит от подключения и разрешений каждого сервиса.</p>';
}
function itemCard(x,i){return '<article class="tile '+(i===selected?'selected':'')+'" data-item="'+i+'" tabindex="0"><div class="thumb">'+(x.thumbnail?'<img src="'+esc(x.thumbnail)+'" alt="">':(x.type==='channel'?'◉':x.type==='collection'||x.type==='playlist'||x.type==='album'||x.type==='series'?'▤':'▶'))+'</div><div class="tile-body"><div class="tile-title">'+esc(x.title)+'</div><div class="tile-meta">'+esc(x.subtitle||x.type)+'</div></div></article>';}
function itemsHtml(items){return items&&items.length?'<div class="tile-grid">'+items.map(itemCard).join('')+'</div>':'<div class="empty">В этом разделе пока нет материалов.</div>';}
function render(){
 const p=current();$('screenProvider').textContent=screen==='home'?'DriveMedia':p.name;
 $('screenProfile').textContent='BMW MGU';$('screenStatus').textContent=busy?'ЗАГРУЗКА':'МУЛЬТИМЕДИА';
 let html='',page=model&&model.page,sections=model&&model.sections||[],dataItems=page&&page.items||[];
 if(screen==='home'){
  $('connectionState').textContent='5 СЕРВИСОВ';
  html=serviceCards();
 }else if(screen==='details'&&model&&model.selectedItem){
  const x=model.selectedItem;
  html='<div class="detail"><div class="detail-art">'+(x.thumbnail?'<img src="'+esc(x.thumbnail)+'" alt="">':'▶')+'</div><div><span class="chip">'+esc(p.name)+'</span><h2>'+esc(x.title)+'</h2><p>'+esc(x.subtitle)+'</p><p>'+esc(x.summary||x.description||'')+'</p><div class="actions"><button id="backBtn" class="action secondary">← Назад</button></div></div></div>';
 }else if(screen==='player'){
  html='<div class="empty">Воспроизведение станет доступно после подключения и квалификации нативного плеера этого сервиса.<div class="actions"><button id="backBtn" class="action secondary">← Назад</button></div></div>';
 }else{
  $('connectionState').textContent='СЕРВИС: '+p.name.toUpperCase();
  html='<div class="provider-hero"><div><button id="homeBtn" class="back-home">← Все сервисы</button><h1 class="section-title">'+esc(page&&page.title||p.name)+'</h1></div></div>';
  html+='<div class="tabs">'+sections.map(s=>'<button class="tab '+(page&&page.id===s.id?'active':'')+'" data-section="'+esc(s.id)+'" data-kind="'+esc(s.kind)+'">'+esc(s.title)+'</button>').join('')+'</div>';
  html+='<div class="toolbar-row"><input id="searchBox" class="search" placeholder="Поиск по '+esc(p.name)+'…" value="'+esc(model&&model.searchQuery||'')+'">'+(dataItems.length?'<span class="result-count">'+dataItems.length+'</span>':'')+'</div>';
  if(model&&model.error)html+='<div class="notice">'+esc(model.error.message)+'</div>';
  html+=itemsHtml(dataItems);
  if(model&&model.hasMore)html+='<div class="actions"><button id="moreBtn" class="action secondary">Загрузить ещё</button></div>';
 }
 $('screenContent').innerHTML=html;
 $('footerHint').textContent=screen==='home'?'Выберите сервис':screen==='details'?'Информация о материале':'↑ ↓ Навигация · Enter OK · Esc назад';
 document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>openProvider(b.dataset.provider));
 document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{selected=0;call(b.dataset.kind==='account'?'account':'open',b.dataset.kind==='account'?{area:b.dataset.section}:{sectionId:b.dataset.section});});
 document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>openItem(Number(b.dataset.item)));
 if($('searchBox'))$('searchBox').oninput=e=>{const q=e.target.value;if(searchTimer)clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(q.trim().length>=2)call('search',{query:q.trim()});},300);};
 if($('moreBtn'))$('moreBtn').onclick=()=>call('more');
 if($('backBtn'))$('backBtn').onclick=back;
 if($('homeBtn'))$('homeBtn').onclick=goHome;
}
function openProvider(id){
 providerId=id;selected=0;screen='sections';model=null;
 call('reset').then(()=>call('sections')).then(()=>{
  const first=(model&&model.sections||[]).find(s=>s.kind!=='search');
  if(first)call(first.kind==='account'?'account':'open',first.kind==='account'?{area:first.id}:{sectionId:first.id});
 });
}
function openItem(i){
 selected=i;const x=model&&model.page&&model.page.items&&model.page.items[i];if(!x)return;
 if(['channel','playlist','album','collection','series'].includes(x.type))call('collection',{id:x.id,title:x.title,type:x.type});
 else call('details',{id:x.id,title:x.title});
}
function goHome(){providerId=null;model=null;screen='home';selected=0;render();}
function back(){
 if(screen==='home')return;
 if(screen==='details'||screen==='player'){call('back');return;}
 goHome();
}
function move(delta){
 if(screen==='home'){selected=(selected+delta+providers.length)%providers.length;render();const n=document.querySelectorAll('[data-provider]')[selected];if(n)n.focus();return;}
 const count=model&&model.page&&model.page.items?model.page.items.length:0;
 if(count){selected=(selected+delta+count)%count;render();const n=document.querySelector('[data-item="'+selected+'"]');if(n)n.focus();}
}
function choose(){if(screen==='home'){openProvider(providers[selected].id);return;}openItem(selected);}
document.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();move(1);}
 else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();move(-1);}
 else if(e.key==='Enter'){e.preventDefault();choose();}
 else if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();back();}
});
render();
fetch('/api/config').then(r=>r.json()).then(d=>{config=d;$('connectionState').textContent=d.mode==='live'?'LIVE API · ДОСТУПНОСТЬ ПО СЕРВИСАМ':'PREVIEW · ДЕМО-ДАННЫЕ';}).catch(()=>{$('connectionState').textContent='НЕТ СВЯЗИ С ЛОКАЛЬНЫМ СЕРВЕРОМ';});
})();