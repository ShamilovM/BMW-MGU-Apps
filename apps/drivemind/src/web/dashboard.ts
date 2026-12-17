export function dashboardHtml(): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#101316">
  <title>DriveMind — BMW</title>
  <style>
    :root{color-scheme:dark;--bg:#101316;--panel:#191f23;--panel2:#20282d;--line:#2c363d;--muted:#91a0a8;--text:#f1f4f5;--blue:#79bde7;--blue2:#244b62;--amber:#d8b77c;--green:#8ebca4}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,Segoe UI,Arial,sans-serif}
    .layout{min-height:100vh;display:grid;grid-template-columns:220px minmax(0,1fr);max-width:1440px;margin:0 auto}
    aside{border-right:1px solid var(--line);padding:30px 18px;display:flex;flex-direction:column;gap:34px}
    .brand{display:flex;align-items:center;gap:11px;padding:0 10px}.mark{width:34px;height:34px;border:1px solid #496273;border-radius:50%;display:grid;place-items:center;color:var(--blue);font-size:10px;font-weight:700;letter-spacing:.04em}
    .brand strong{display:block;font-size:15px;letter-spacing:.08em}.brand small{display:block;color:var(--muted);font-size:10px;letter-spacing:.16em;margin-top:2px}
    nav{display:grid;gap:5px}.nav-item{border:0;background:transparent;color:var(--muted);text-align:left;padding:11px 12px;border-radius:9px;font:inherit;font-size:13px;cursor:pointer}
    .nav-item.active{background:#1d2b33;color:#dcebf2}.nav-item:hover{background:#202a30;color:var(--text)}
    .side-note{margin-top:auto;border-top:1px solid var(--line);padding:17px 10px 0;color:var(--muted);font-size:11px}
    main{padding:30px clamp(22px,4vw,58px) 48px;min-width:0}.topbar{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:26px}
    .eyebrow{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}h1{font-size:25px;line-height:1.2;font-weight:550;margin:5px 0 0;letter-spacing:-.025em}
    .clock{font-variant-numeric:tabular-nums;color:#c5d0d5;font-size:13px}
    .hero{position:relative;overflow:hidden;border:1px solid #34434c;border-radius:16px;padding:27px 30px;background:linear-gradient(112deg,#202c33 0%,#192126 62%,#1b252b 100%);display:flex;justify-content:space-between;align-items:center;gap:24px}
    .hero:after{content:"";position:absolute;width:260px;height:260px;border:1px solid #34444c;border-radius:50%;right:9%;top:-150px;opacity:.5}
    .hero-copy{position:relative;z-index:1}.hero h2{font-size:24px;font-weight:550;margin:0 0 7px}.hero p{margin:0;color:#aab8bf;font-size:13px;max-width:520px}
    .hero-state{position:relative;z-index:1;min-width:170px;text-align:right}.state-label{font-size:10px;color:var(--muted);letter-spacing:.12em;text-transform:uppercase}.state-value{font-size:14px;color:#d8eaf3;margin-top:5px}
    .section-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:25px 0 12px}.section-head h3{font-size:14px;font-weight:600;margin:0}.section-head span{font-size:11px;color:var(--muted)}
    .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .card{min-width:0;background:var(--panel);border:1px solid var(--line);border-radius:13px;padding:17px 18px}
    .card-top{display:flex;justify-content:space-between;align-items:center;gap:10px;color:var(--muted);font-size:12px}.dot{width:7px;height:7px;border-radius:50%;background:#68757c;display:inline-block;margin-right:7px}.dot.blue{background:var(--blue)}
    .value{font-size:24px;font-weight:550;letter-spacing:-.03em;margin:12px 0 2px}.unit{font-size:12px;color:var(--muted);margin-left:5px}.hint{font-size:11px;color:var(--muted)}
    .lower{display:grid;grid-template-columns:1.15fr .85fr;gap:12px}.scenario{display:flex;align-items:center;justify-content:space-between;gap:16px}.scenario strong{font-size:14px;font-weight:550}.scenario p{margin:4px 0 0;color:var(--muted);font-size:12px}
    .pill{white-space:nowrap;border:1px solid #3a5668;border-radius:99px;padding:5px 9px;color:#b8d7e8;font-size:10px}
    .progress{height:4px;background:#303a40;border-radius:10px;margin:16px 0 8px;overflow:hidden}.progress span{display:block;height:100%;width:0;background:var(--blue);border-radius:10px}
    .progress-meta{display:flex;justify-content:space-between;color:var(--muted);font-size:10px}
    .automation{display:flex;align-items:center;justify-content:space-between;gap:14px}.automation strong{font-size:14px;font-weight:550}.automation p{margin:5px 0 0;color:var(--muted);font-size:11px}
    .switch{width:38px;height:22px;border-radius:20px;background:#344149;border:1px solid #52616a;position:relative;flex:none}.switch:after{content:"";position:absolute;width:14px;height:14px;left:3px;top:3px;border-radius:50%;background:#a7b3b9}
    .insights{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.insight{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px}.insight strong{display:block;font-size:12px;font-weight:600;margin-bottom:4px}.insight p{margin:0;color:var(--muted);font-size:11px}
    button{font:inherit}.refresh{border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:#1b2328;color:#dce4e8;font-size:11px;cursor:pointer}.refresh:disabled{opacity:.5}
    .foot{margin-top:22px;color:var(--muted);font-size:10px}.error{color:#e5a89e}
    @media(max-width:850px){.layout{grid-template-columns:1fr}aside{border-right:0;border-bottom:1px solid var(--line);padding:15px 18px;gap:14px}.brand{padding:0 4px}nav{display:flex;overflow:auto}.nav-item{white-space:nowrap}.side-note{display:none}main{padding:22px 18px 36px}}
    @media(max-width:620px){.grid{grid-template-columns:1fr}.lower{grid-template-columns:1fr}.hero{padding:22px;align-items:flex-start;flex-direction:column}.hero-state{text-align:left}.insights{grid-template-columns:1fr}.topbar{align-items:flex-start}h1{font-size:22px}}
  </style>
</head>
<body>
<div class="layout">
  <aside>
    <div class="brand"><div class="mark">DM</div><div><strong>DriveMind</strong><small>BMW COMPANION</small></div></div>
    <nav aria-label="Основная навигация">
      <button class="nav-item active" type="button">Главная</button>
      <button class="nav-item" type="button">Профиль водителя</button>
      <button class="nav-item" type="button">Сценарии</button>
      <button class="nav-item" type="button">История</button>
      <button class="nav-item" type="button">Настройки</button>
    </nav>
    <div class="side-note">Персональный помощник<br>BMW MGU · iDrive 7</div>
  </aside>
  <main>
    <header class="topbar">
      <div><div class="eyebrow">Ваш автомобиль · DriveMind</div><h1>Добро пожаловать</h1></div>
      <div><span class="clock" id="clock">—</span> <button class="refresh" id="refresh">Обновить</button></div>
    </header>
    <section class="hero">
      <div class="hero-copy"><h2>Доброе утро!</h2><p id="hero-message">DriveMind готов изучать ваши привычки и помогать с повседневными поездками.</p></div>
      <div class="hero-state"><div class="state-label">Состояние подключения</div><div class="state-value" id="connection">Проверка Core…</div></div>
    </section>
    <div class="section-head"><h3>Ваш привычный комфорт</h3><span>Данные появятся после подключения адаптеров</span></div>
    <section class="grid" id="metrics">
      <article class="card"><div class="card-top"><span><i class="dot"></i>Климат</span></div><div class="value">—</div><div class="hint">Нет подтверждённых данных</div></article>
      <article class="card"><div class="card-top"><span><i class="dot"></i>Мультимедиа</span></div><div class="value">—</div><div class="hint">Источник не подключён</div></article>
      <article class="card"><div class="card-top"><span><i class="dot"></i>Маршрут</span></div><div class="value">—</div><div class="hint">Навигация не подключена</div></article>
    </section>
    <div class="section-head"><h3>Ваши сценарии</h3><span>Персональные рекомендации</span></div>
    <section class="lower">
      <article class="card">
        <div class="scenario"><div><strong>Следующий сценарий</strong><p id="scenario-message">Пока нет настроенных сценариев. DriveMind начнёт с ваших предпочтений.</p></div><span class="pill">Ожидает настройки</span></div>
      </article>
      <article class="card">
        <div class="automation"><div><strong>Автоматизация</strong><p id="automation-message">Максимальный режим выбран. Выполнение заблокировано до проверки адаптеров.</p></div><span class="switch" aria-hidden="true"></span></div>
      </article>
    </section>
    <div class="section-head"><h3>Изучение привычек</h3><span>Только повторяющиеся наблюдения</span></div>
    <article class="card">
      <div class="scenario"><div><strong>Формирование профиля</strong><p id="learning-message">Ручные предпочтения всегда имеют приоритет.</p></div><span class="pill" id="learning-status">Ожидает данных</span></div>
      <div class="progress"><span id="learning-progress"></span></div>
      <div class="progress-meta"><span id="learning-count">0 наблюдений</span><span>Порог: 3 согласованных сигнала</span></div>
    </article>
    <div class="section-head"><h3>Подсказки DriveMind</h3><span>На основе доступных данных</span></div>
    <section class="insights" id="insights"><article class="insight"><strong>Пока нет рекомендаций</strong><p>Они появятся после получения достоверных данных.</p></article></section>
    <div class="foot" id="updated">Данные ещё не загружены. Демонстрационные значения не используются как реальные.</div>
  </main>
</div>
<script>
const vehicleId = "g20-primary";
const metricNames = {battery_voltage:"Напряжение аккумулятора",coolant_temperature:"Температура охлаждающей жидкости",engine_speed:"Обороты двигателя",vehicle_speed:"Скорость автомобиля"};
const $ = id => document.getElementById(id);
function el(tag, cls, value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;}
function tick(){ $("clock").textContent=new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}); }
async function load(){
  $("refresh").disabled=true;$("connection").textContent="Обновление…";
  try{
    const responses=await Promise.all([
      fetch("/api/v1/vehicles/"+vehicleId),
      fetch("/api/v1/vehicles/"+vehicleId+"/observations"),
      fetch("/api/v1/vehicles/"+vehicleId+"/insights"),
      fetch("/api/v1/vehicles/"+vehicleId+"/driver-profile"),
      fetch("/api/v1/vehicles/"+vehicleId+"/scenarios")
    ]);
    if(!responses.every(r=>r.ok))throw new Error("Не удалось получить данные DriveMind Core");
    const [vehicle,observationData,insightData,profileData,scenarioData]=await Promise.all(responses.map(r=>r.json()));
    const observations=observationData.observations||[];
    $("hero-message").textContent="Профиль "+(vehicle.displayName||"автомобиля")+" готов к персонализации. Реальные действия доступны только после проверки интерфейсов.";
    $("connection").textContent="Core подключён";
    const latest=new Map();
    for(const item of observations){const old=latest.get(item.metric);if(!old||Date.parse(item.observedAt)>Date.parse(old.observedAt))latest.set(item.metric,item);}
    const metrics=$("metrics");metrics.replaceChildren();
    const cards=[
      {label:"Состояние автомобиля",key:"vehicle_speed",fallback:"Нет подтверждённых показаний"},
      {label:"Температура двигателя",key:"coolant_temperature",fallback:"Источник не подключён"},
      {label:"Аккумулятор",key:"battery_voltage",fallback:"Источник не подключён"}
    ];
    for(const item of cards){
      const data=latest.get(item.key),card=el("article","card"),top=el("div","card-top");
      top.append(el("span","",item.label));card.append(top);
      const value=el("div","value",data?String(data.value):"—");
      if(data)value.append(el("span","unit",data.unit||""));
      card.append(value);
      card.append(el("div","hint",data?(data.quality==="simulated"?"Демонстрационные данные · не для автоматизации":"Источник: "+(data.source||"не указан")):item.fallback));
      metrics.append(card);
    }
    const preferences=profileData.preferences||[];
    const count=Array.isArray(preferences)?preferences.length:0;
    $("learning-count").textContent=count+" предпочтений в профиле";
    $("learning-progress").style.width=Math.min(100,count/3*100)+"%";
    $("learning-status").textContent=count>=3?"Есть данные":"Ожидает данных";
    const scenarios=scenarioData.scenarios||[];
    $("scenario-message").textContent=scenarios.length?("Настроено сценариев: "+scenarios.length+". Действия доступны только после проверки возможностей."):"Пока нет настроенных сценариев. DriveMind начнёт с ваших предпочтений.";
    const insights=$("insights");insights.replaceChildren();
    const items=insightData.insights||[];
    if(!items.length)insights.append(el("article","insight","Рекомендации появятся после получения достоверных данных."));
    for(const item of items){const card=el("article","insight"),title=el("strong","",item.title),body=el("p","",item.message);card.append(title,body);insights.append(card);}
    $("updated").textContent="Обновлено: "+new Date(insightData.generatedAt||Date.now()).toLocaleString("ru-RU")+" · Показаний: "+observations.length+". Simulated-данные не запускают автоматизацию.";
  }catch(error){$("connection").textContent="Нет соединения";$("updated").textContent=error instanceof Error?error.message:"Ошибка загрузки";$("updated").className="foot error";}
  finally{$("refresh").disabled=false;}
}
$("refresh").addEventListener("click",load);tick();setInterval(tick,30000);load();
</script>
</body>
</html>`;
}
