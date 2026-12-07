(function(){
'use strict';
const providers=[{id:'youtube',name:'YouTube',icon:'▶'},{id:'rutube',name:'Rutube',icon:'R'},{id:'vkvideo',name:'VK Видео',icon:'VK'},{id:'msx',name:'Media Station X',icon:'MS'},{id:'zona',name:'ZONA',icon:'Z'}];
let config=null,model=null,selected=0,searchTimer=null,vehicle='parked',mode='browser',profile='id7',screen='sections',item=null,playing=false,busy=false;
const $=id=>document.getElementById(id), current=()=>providers.find(p=>p.id===providerId)||providers[0];
let providerId='youtube';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function call(action,args){busy=true;render();return fetch('/api/model?'+new URLSearchParams(Object.assign({provider:providerId,action},args||{}))).then(r=>r.json().then(d=>{if(!r.ok)throw Error(d.error&&d.error.message||'Ошибка модели');return d;})).then(d=>{model=d;screen=d.screen||screen;busy=false;render();return d;}).catch(e=>{busy=false;$('screenContent').innerHTML='<div class="notice">'+esc(e.message)+'</div>';});}
function itemCard(x,i){return '<article class="tile '+(i===selected?'selected':'')+'" data-item="'+i+'" tabindex="0"><div class="thumb">'+(x.type==='channel'?'◉':x.type==='collection'||x.type==='playlist'||x.type==='series'?'▤':'▶')+'</div><div class="tile-body"><div class="tile-title">'+esc(x.title)+'</div><div class="tile-meta">'+esc(x.subtitle||x.type)+' · '+esc((x.badges||[]).join(' '))+'</div></div></article>';}
function itemsHtml(items){return items&&items.length?'<div class="tile-grid">'+items.map(itemCard).join('')+'</div>':'<div class="empty">В этом разделе пока нет демонстрационных материалов</div>';}
function render(){
 const p=current(), native=config&&config.providers.find(x=>x.id===providerId);
 $('screenProvider').textContent=p.name;$('screenProfile').textContent=(mode==='native'?'Native Preview · '+profile.toUpperCase():'Browser Preview');
 $('screen').className='screen '+(mode==='native'?'native-screen '+profile:'browser-screen');
 $('providerNav').innerHTML=providers.map(x=>'<button class="provider-link '+(x.id===providerId?'active':'')+'" data-provider="'+x.id+'"><span class="provider-icon">'+x.icon+'</span>'+x.name+'</button>').join('');
 let html='',page=model&&model.page,sections=model&&model.sections||[],dataItems=page&&page.items||[];
 if(screen==='details'&&model&&model.selectedItem){const x=model.selectedItem;html='<div class="detail"><div class="detail-art">'+(x.type==='channel'?'◉':'▶')+'</div><div><span class="chip">'+esc(p.name)+' · '+esc(x.type)+' · DEMO</span><h2>'+esc(x.title)+'</h2><p>'+esc(x.subtitle)+'</p><p>'+esc(x.summary||x.description||'Демонстрационные метаданные.')+'</p><p><b>Доступно воспроизведение:</b> нет · демонстрационный объект</p><p><b>Авторизация:</b> '+esc(native&&native.auth.mode||'неизвестно')+' · пароль на устройстве не запрашивается</p><div class="actions"><button id="backBtn" class="action secondary">← Назад</button></div></div></div>';}
 else if(screen==='player'){html='<div class="empty">Демо-плеер не воспроизводит видео и не подключён к медиадекодеру.<div class="actions"><button id="backBtn" class="action secondary">← Назад</button></div></div>';}
 else {html='<div class="provider-hero"><div><h1 class="section-title">'+esc(page&&page.title||p.name)+'</h1><p class="section-subtitle">Нативная модель каталога · демонстрационные данные</p></div><span class="chip">'+(busy?'ЗАГРУЗКА…':'VIEW MODEL · '+(model&&model.phase||'IDLE').toUpperCase())+'</span></div>';
 html+='<div class="tabs">'+sections.map(s=>'<button class="tab '+(page&&page.id===s.id?'active':'')+'" data-section="'+esc(s.id)+'" data-kind="'+esc(s.kind)+'">'+esc(s.title)+'</button>').join('')+'</div>';
 html+='<div class="toolbar-row"><input id="searchBox" class="search" placeholder="Поиск по '+esc(p.name)+'…" value="'+esc(model&&model.searchQuery||'')+'"><span class="chip">'+dataItems.length+' материалов</span></div>';
 if(model&&model.error)html+='<div class="notice">'+esc(model.error.message)+'</div>';
 html+=itemsHtml(dataItems);
 if(model&&model.hasMore)html+='<div class="actions"><button id="moreBtn" class="action secondary">Загрузить ещё</button></div>';
 }
 html+='<div class="model-strip"><b>NATIVE VIEW MODEL</b><span>Экран: '+esc(screen)+'</span><span>Фаза: '+esc(model&&model.phase||'—')+'</span><span>Объекты: '+dataItems.length+'</span><span>Источник: mock adapter</span></div>';
 $('screenContent').innerHTML=html;$('footerHint').textContent=screen==='details'?'Карточка материала':'↑ ↓ Навигация · Enter OK · Esc назад';
 document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>{providerId=b.dataset.provider;selected=0;item=null;call('reset').then(()=>call('sections'));});
 document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{selected=0;call(b.dataset.kind==='account'?'account':'open',b.dataset.kind==='account'?{area:b.dataset.section}:{sectionId:b.dataset.section});});
 document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.item);const x=(model&&model.page&&model.page.items||[])[selected];if(!x)return;if(['channel','playlist','album','collection','series'].includes(x.type))call('collection',{id:x.id,title:x.title,type:x.type});else call('details',{id:x.id,title:x.title});});
 if($('searchBox'))$('searchBox').oninput=e=>{const q=e.target.value;if(searchTimer)clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(q.trim().length>=2)call('search',{query:q.trim()});},250);};
 if($('moreBtn'))$('moreBtn').onclick=()=>call('more');
 if($('backBtn'))$('backBtn').onclick=()=>call('back');
 updateSafety();
}
function updateSafety(){const ok=vehicle==='parked';$('safetyTitle').textContent=ok?'Видео разрешено · стоянка':'Видео заблокировано';$('safetyText').textContent=ok?'Симуляция: подтверждена стоянка':vehicle==='moving'?'Симуляция: автомобиль движется':'Симуляция: сигнал скорости / передачи отсутствует';$('safety').classList.toggle('blocked',!ok);}
function move(delta){const count=model&&model.page&&model.page.items?model.page.items.length:0;if(count){selected=(selected+delta+count)%count;render();const node=document.querySelector('[data-item="'+selected+'"]');if(node)node.focus();}}
function choose(){const x=model&&model.page&&model.page.items&&model.page.items[selected];if(!x)return;if(['channel','playlist','album','collection','series'].includes(x.type))call('collection',{id:x.id,title:x.title,type:x.type});else call('details',{id:x.id,title:x.title});}
$('viewMode').onchange=e=>{mode=e.target.value;render();};$('profile').onchange=e=>{profile=e.target.value;render();};$('vehicleState').onchange=e=>{vehicle=e.target.value;updateSafety();};
document.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();move(1);}else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();move(-1);}else if(e.key==='Enter'){e.preventDefault();choose();}else if(e.key==='Escape'){e.preventDefault();if(screen==='player')screen='details';call('back');}});
fetch('/api/config').then(r=>r.json()).then(d=>{config=d;return call('reset');}).then(()=>call('sections')).then(()=>{const first=(model&&model.sections||[]).find(s=>s.kind!=='search');if(first)call('open',{sectionId:first.id});}).catch(e=>{$('screenContent').innerHTML='<div class="notice">'+esc(e.message)+'</div>';});
render();
})();