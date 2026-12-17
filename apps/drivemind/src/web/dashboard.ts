export function dashboardHtml(): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#101316">
  <title>DriveMind — BMW</title>
  <style>
    :root{color-scheme:dark;--bg:#101316;--panel:#191e22;--line:#2b3339;--muted:#9aa6ad;--text:#f2f5f6;--accent:#65b5e8;--warn:#e5b66b}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 Inter,Segoe UI,Arial,sans-serif}
    main{max-width:1080px;margin:0 auto;padding:32px 24px 56px}.top{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:28px}
    .brand{font-size:13px;letter-spacing:.18em;color:var(--muted);text-transform:uppercase}.top h1{font-size:30px;line-height:1.15;margin:7px 0 0;font-weight:600}
    button{border:1px solid var(--line);border-radius:10px;padding:10px 15px;background:#20282e;color:var(--text);font:inherit;cursor:pointer}button.primary{background:#1b4964;border-color:#28658a}
    button:disabled{opacity:.55;cursor:wait}.vehicle{display:flex;justify-content:space-between;gap:20px;align-items:center;padding:22px;border:1px solid var(--line);border-radius:16px;background:linear-gradient(120deg,#1b242a,#171c20)}
    .vehicle h2{margin:0;font-size:23px;font-weight:600}.sub{color:var(--muted);font-size:14px}.status{font-size:13px;color:var(--accent);border:1px solid #31566d;border-radius:999px;padding:6px 10px;white-space:nowrap}
    .section{margin:28px 0 13px;font-size:17px;font-weight:600}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    .metric,.insight{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:17px}.metric .name{color:var(--muted);font-size:13px}.metric .value{font-size:27px;font-weight:600;margin-top:8px;letter-spacing:-.03em}.metric .unit{font-size:13px;color:var(--muted);margin-left:5px}
    .insights{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.insight strong{display:block;margin-bottom:5px}.insight p{margin:0;color:var(--muted);font-size:14px}.insight.warning{border-color:#705b37}
    .actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.foot{margin-top:24px;color:var(--muted);font-size:12px}.error{color:#f0b3a9}
    @media(max-width:720px){main{padding:22px 15px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.insights{grid-template-columns:1fr}.top h1{font-size:25px}.vehicle{align-items:flex-start;flex-direction:column}}
  </style>
</head>
<body>
<main>
  <header class="top">
    <div><div class="brand">DriveMind / BMW companion</div><h1>Состояние автомобиля</h1></div>
    <button id="refresh">Обновить</button>
  </header>
  <section class="vehicle">
    <div><h2 id="vehicle-name">Загрузка автомобиля…</h2><div class="sub" id="vehicle-meta">MGU ID7 · локальная панель</div></div>
    <span class="status" id="connection">Проверка API</span>
  </section>
  <div class="section">Последние показатели</div>
  <section class="metrics" id="metrics"><article class="metric"><div class="name">Статус</div><div class="value">—</div></article></section>
  <div class="section">Анализ DriveMind</div>
  <section class="insights" id="insights"></section>
  <div class="actions">
    <button class="primary" id="demo">Загрузить демоданные</button>
    <button id="history">Обновить показатели</button>
  </div>
  <div class="foot" id="updated">Данные ещё не загружены.</div>
</main>
<script>
const vehicleId = "g20-primary";
const metricNames = {
  battery_voltage:"Напряжение аккумулятора",
  coolant_temperature:"Температура охлаждающей жидкости",
  engine_speed:"Обороты двигателя",
  vehicle_speed:"Скорость автомобиля"
};
const $ = (id) => document.getElementById(id);
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
async function load() {
  $("refresh").disabled = true;
  $("connection").textContent = "Обновление…";
  try {
    const [vehicleResponse, observationsResponse, insightsResponse] = await Promise.all([
      fetch("/api/v1/vehicles/" + vehicleId),
      fetch("/api/v1/vehicles/" + vehicleId + "/observations"),
      fetch("/api/v1/vehicles/" + vehicleId + "/insights")
    ]);
    if (![vehicleResponse, observationsResponse, insightsResponse].every(r => r.ok)) {
      throw new Error("Не удалось получить состояние автомобиля");
    }
    const [vehicle, observationData, insightData] = await Promise.all([
      vehicleResponse.json(), observationsResponse.json(), insightsResponse.json()
    ]);
    $("vehicle-name").textContent = vehicle.displayName;
    $("vehicle-meta").textContent = vehicle.model + " · " + vehicle.chassis + " · " + vehicle.modelYear + " · " + (vehicle.headUnit || "MGU");
    const observations = observationData.observations;
    const latest = new Map();
    for (const item of observations) {
      const previous = latest.get(item.metric);
      if (!previous || Date.parse(item.observedAt) > Date.parse(previous.observedAt)) latest.set(item.metric, item);
    }
    const metrics = $("metrics");
    metrics.replaceChildren();
    if (latest.size === 0) {
      metrics.append(element("article","metric","Пока нет показаний. Загрузите демоданные для просмотра интерфейса."));
    } else {
      for (const item of latest.values()) {
        const card = element("article","metric");
        card.append(element("div","name",metricNames[item.metric] || item.metric));
        const value = element("div","value",String(item.value));
        value.append(element("span","unit",item.unit));
        card.append(value);
        card.append(element("div","sub",item.quality === "simulated" ? "Демонстрационные данные" : new Date(item.observedAt).toLocaleString("ru-RU")));
        metrics.append(card);
      }
    }
    const insights = $("insights");
    insights.replaceChildren();
    for (const item of insightData.insights) {
      const card = element("article","insight" + (item.severity === "warning" ? " warning" : ""));
      card.append(element("strong", "", item.title));
      card.append(element("p","",item.message));
      insights.append(card);
    }
    const isDemo = observations.some(item => item.quality === "simulated");
    $("connection").textContent = isDemo ? "Демо-режим" : "API подключён";
    $("updated").textContent = "Обновлено: " + new Date(insightData.generatedAt).toLocaleString("ru-RU") + " · Показаний: " + observations.length;
  } catch (error) {
    $("connection").textContent = "Нет соединения";
    $("updated").textContent = error instanceof Error ? error.message : "Ошибка загрузки";
    $("updated").className = "foot error";
  } finally {
    $("refresh").disabled = false;
  }
}
$("refresh").addEventListener("click", load);
$("history").addEventListener("click", load);
$("demo").addEventListener("click", async () => {
  $("demo").disabled = true;
  try {
    const response = await fetch("/api/v1/demo/seed/" + vehicleId,{method:"POST"});
    if (!response.ok) throw new Error("Не удалось создать демоданные");
    await load();
  } catch (error) {
    $("updated").textContent = error instanceof Error ? error.message : "Ошибка";
    $("updated").className = "foot error";
  } finally {
    $("demo").disabled = false;
  }
});
load();
</script>
</body>
</html>`;
}
