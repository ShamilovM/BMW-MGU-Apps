(function(){
'use strict';
const providers=[
{id:'youtube',name:'YouTube',icon:'▶',sections:['Главная','Популярное','Подписки','История'],items:[['Обзор технологий 2026','Технологии · 18:42','▶'],['BMW MGU: возможности системы','Авто · 12:08','BMW'],['Путешествие по горам','Путешествия · 24:10','⌁'],['Музыка для дороги','Музыка · 46:20','♫'],['Обзор нового интерфейса','Технологии · 09:31','UI'],['Большой тест автомобиля','Авто · 31:05','M']]},
{id:'rutube',name:'Rutube',icon:'R',sections:['Главная','В тренде','Фильмы','Сериалы'],items:[['Документальный фильм','Документальное · 52:14','R'],['Новости дня','Новости · 14:32','NEWS'],['Автомобильный обзор','Авто · 21:07','AUTO'],['Путешествия по России','Путешествия · 33:40','⌁']]},
{id:'vkvideo',name:'VK Видео',icon:'VK',sections:['Рекомендации','Клипы','Сообщества','Подборки'],items:[['Лучшее за неделю','Подборка · 28 видео','VK'],['Тест-драйв седана','Авто · 16:22','CAR'],['Научный разбор','Наука · 19:45','LAB'],['Концертная запись','Музыка · 58:00','♫']]},
{id:'msx',name:'Media Station X',icon:'MS',sections:['Портал','Категории','Избранное'],items:[['Медиапортал','Портал · меню','MS'],['Онлайн-кинотеатр','Видео · каталог','▶'],['Радио и музыка','Аудио · каталог','♫']]},
{id:'zona',name:'ZONA',icon:'Z',sections:['Главная','Фильмы','Сериалы','Мультфильмы'],items:[['Каталог фильмов','Фильмы · каталог','Z'],['Новые сериалы','Сериалы · подборка','TV'],['Семейная коллекция','Подборка · каталог','★']]}
];
let nativeConfig=null;
fetch('/api/config').then(r=>{if(!r.ok)throw new Error('config unavailable');return r.json()}).then(data=>{nativeConfig=data;render()}).catch(()=>{nativeConfig=null});
const state={provider:'youtube',section:'Главная',screen:'home',item:null,query:'',playing:false,selected:0,mode:'browser',profile:'id7',vehicle:'parked'};
const $=id=>document.getElementById(id);
function current(){return providers.find(p=>p.id===state.provider)}
function nativeProvider(){return nativeConfig&&nativeConfig.providers.find(p=>p.id===state.provider)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setProvider(id){state.provider=id;state.section=current().sections[0];state.screen='home';state.item=null;state.query='';state.selected=0;render()}
function nav(){ $('providerNav').innerHTML=providers.map(p=>'<button class="provider-link '+(p.id===state.provider?'active':'')+'" data-provider="'+p.id+'"><span class="provider-icon">'+p.icon+'</span>'+p.name+'</button>').join('');document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>setProvider(b.dataset.provider))}
function tiles(items){return '<div class="tile-grid">'+items.map((it,i)=>'<article class="tile '+(i===state.selected?'selected':'')+'" data-item="'+i+'" tabindex="0"><div class="thumb">'+it[2]+'</div><div class="tile-body"><div class="tile-title">'+esc(it[0])+'</div><div class="tile-meta">'+esc(it[1])+'</div></div></article>').join('')+'</div>'}
function render(){
nav();const p=current();$('screenProvider').textContent=p.name;$('screenProfile').textContent=state.mode==='native'?'Native Preview · '+state.profile.toUpperCase():'Browser Preview';$('screen').className='screen '+(state.mode==='native'?'native-screen '+state.profile:'browser-screen');
let html='';
if(state.screen==='home'){
let shown=p.items.filter(x=>(x[0]+' '+x[1]).toLowerCase().includes(state.query.toLowerCase()));
html='<div class="provider-hero"><div><h1 class="section-title">'+p.name+'</h1><p class="section-subtitle">Персональная медиатека и подборки · демонстрационный каталог</p></div><span class="chip">ПРОВАЙДЕР · '+(nativeProvider()?esc(nativeProvider().integration):'MOCK')+'</span></div><div class="tabs">'+p.sections.map(s=>'<button class="tab '+(s===state.section?'active':'')+'" data-section="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div><div class="toolbar-row"><input id="searchBox" class="search" placeholder="Поиск по демонстрационному каталогу…" value="'+esc(state.query)+'"><span class="chip">'+shown.length+' материалов</span></div>'+tiles(shown);
}else if(state.screen==='details'){
const it=state.item;html='<div class="detail"><div class="detail-art">'+it[2]+'</div><div><span class="chip">'+p.name+' · DEMO</span><h2>'+esc(it[0])+'</h2><p>'+esc(it[1])+'</p><p>Карточка демонстрационного материала. '+(nativeProvider()?esc(nativeProvider().notes):'Метаданные native-модели недоступны.')+'</p><p><b>Авторизация:</b> '+(nativeProvider()?esc(nativeProvider().auth.mode)+' · '+esc(nativeProvider().auth.status):'неизвестно')+'</p><p><b>Playback:</b> '+(nativeProvider()?esc(nativeProvider().playback.mode):'неизвестно')+' · hardware qualification: '+(nativeProvider()&&nativeProvider().capabilities.verifiedOnTargetMgu?'passed':'не пройдена')+'</p><p></p><div class="actions"><button id="playBtn" class="action" '+(state.vehicle!=='parked'?'disabled':'')+'>▶ Смотреть (симуляция)</button><button id="backBtn" class="action secondary">← Назад</button></div>'+(state.vehicle!=='parked'?'<div class="notice">Видеовывод заблокирован: '+(state.vehicle==='moving'?'обнаружено движение':'сигнал автомобиля недоступен')+'.</div>':'')+'</div></div>';
}else if(state.screen==='player'){
html='<div class="player"><div><div class="player-art">'+(state.playing?'▶':'Ⅱ')+'</div><div class="actions"><button id="pauseBtn" class="action">'+(state.playing?'Ⅱ Пауза':'▶ Продолжить')+'</button><button id="stopBtn" class="action secondary">Остановить</button></div></div><div class="player-side"><span class="chip">PLAYER · SIMULATION</span><h2>'+esc(state.item[0])+'</h2><p><b>Источник:</b> '+p.name+'</p><p><b>Состояние:</b> '+(state.playing?'условное воспроизведение':'пауза')+'</p><p>Реальный видеодекодер и аудиотракт автомобиля не используются.</p></div></div>';
}else if(state.screen==='account'){html='<h1 class="section-title">Аккаунт · '+p.name+'</h1><p class="section-subtitle">Статус демонстрационного профиля</p><div class="notice">Не авторизован · реальная OAuth / Device Code авторизация не подключена.</div><button class="action secondary" id="backBtn">← Назад</button>'}
$('screenContent').innerHTML=html;$('footerHint').textContent=state.screen==='player'?'Демо-плеер':state.screen==='details'?'Карточка материала':'Выберите материал';
document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{state.section=b.dataset.section;state.query='';render()});
document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{const shown=p.items.filter(x=>(x[0]+' '+x[1]).toLowerCase().includes(state.query.toLowerCase()));state.item=shown[Number(b.dataset.item)];state.screen='details';render()});
const sb=$('searchBox');if(sb)sb.oninput=e=>{state.query=e.target.value;const pos=sb.selectionStart;render();const next=$('searchBox');next.focus();next.setSelectionRange(pos,pos)};
if($('backBtn'))$('backBtn').onclick=()=>{state.screen='home';render()};
if($('playBtn'))$('playBtn').onclick=()=>{if(state.vehicle==='parked'){state.screen='player';state.playing=true;render()}};
if($('pauseBtn'))$('pauseBtn').onclick=()=>{state.playing=!state.playing;render()};
if($('stopBtn'))$('stopBtn').onclick=()=>{state.playing=false;state.screen='details';render()};
updateSafety();
}
function updateSafety(){const ok=state.vehicle==='parked';$('safetyTitle').textContent=ok?'Видео разрешено · стоянка':'Видео заблокировано';$('safetyText').textContent=state.vehicle==='parked'?'Симуляция: подтверждена стоянка':state.vehicle==='moving'?'Симуляция: автомобиль движется':'Симуляция: сигнал скорости / передачи отсутствует';$('safety').classList.toggle('blocked',!ok);if(!ok&&state.screen==='player'){state.playing=false;state.screen='details';render()}}
$('viewMode').onchange=e=>{state.mode=e.target.value;render()};$('profile').onchange=e=>{state.profile=e.target.value;render()};$('vehicleState').onchange=e=>{state.vehicle=e.target.value;updateSafety();render()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(state.screen==='player'){state.playing=false;state.screen='details'}else if(state.screen!=='home')state.screen='home';render()}else if(e.key==='ArrowRight'||e.key==='ArrowDown'){state.selected=(state.selected+1)%Math.max(1,current().items.length);render()}else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){state.selected=(state.selected-1+current().items.length)%current().items.length;render()}else if(e.key==='Enter'&&state.screen==='home'){const filtered=current().items.filter(x=>(x[0]+' '+x[1]).toLowerCase().includes(state.query.toLowerCase()));if(filtered[state.selected]){state.item=filtered[state.selected];state.screen='details';render()}}});
render();
})();