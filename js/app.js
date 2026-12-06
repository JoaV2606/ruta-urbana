"use strict";
// [B8] Parámetros, controles y arranque del simulador.
const attrs = {seed:[0, 4294967295, 42], rate:[0, 2, .15], k:[1, 25, 5], clusters:[2, 8, 3], weight:[0, 1, .65], horizon:[1, 12, 4]};
function parameters() {
  return Object.fromEntries(Object.entries(attrs).map(([id, [min, max, initial]]) => {
    const el = $(id), value = clamp(Number.isFinite(el.valueAsNumber) ? el.valueAsNumber : initial, min, max);
    return [id, el.step === "1" ? Math.round(value) : value];
  }));
}

const sample = s => ({t:s.t, done:s.done, fuel:100*mean(s.riders.map(r=>r.fuel))/TANK});
function refresh() {
  const s = live, m = START + s.t, day = ["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"][s.world.day%7];
  $("clock").textContent = day + " " + timeOfDay(m);
  $("elapsed").textContent = s.t ? s.t+" de "+DURATION+" min simulados" : "Inicio de jornada";
  $("cash").textContent = money(net(s)); $("tips").textContent = "Propinas " + money(s.tip);
  $("done").textContent = s.done; $("ontime").textContent = s.ontime + " a tiempo · " + s.expired + " vencidos sin recoger";
  $("fuel").textContent = fmt(sample(s).fuel,0) + " %"; $("used").textContent = fmt(s.fuel) + " L consumidos";
  $("step-once").disabled = busy || s.t===DURATION;
  refreshDispatch(); drawLiveChart();
}

const demoGoal = cell(16,16), testA = astar(HUB,demoGoal,()=>1), testB = bfsCheck(HUB,demoGoal);
$("search-check").textContent = "Búsqueda con costo unitario, de (8, 8) a (16, 16): A* " + testA.path.length + " pasos y " +
  testA.expanded + " nodos expandidos; BFS " + testB.length + " pasos y " + testB.expanded + " nodos expandidos.";
MODES.forEach((name,i) => $("mode").add(new Option(name,i,i===5,i===5)));
let model, live, history, running = false, last = 0, accumulator = 0, speed = 1;
const STEP_MS = 105;
function setLiveStatus(message,state) {
  $("status").textContent = message;
  $("status").dataset.state = state;
}
function pause() {
  running = false;
  $("start").textContent = live?.t > 0 && live.t < DURATION ? "Reanudar Simulación" : "Iniciar Simulación";
}
function resetLive() {
  pause(); accumulator = 0;
  const p = parameters();
  live = simulation(scenario(p.seed,p.rate),Number($("mode").value),p,model);
  history = [sample(live)];
  $("start").textContent = "Iniciar Simulación";
  setLiveStatus("Simulación lista.","ready");
  drawCity(live,0); refresh();
}
function advanceMinute() {
  step(live);
  if (live.t%4 === 0) history.push(sample(live));
}
function frame(ts) {
  const dt = Math.min(100,ts-last)*speed; last = ts;
  if (running) {
    accumulator += dt;
    let changed = false;
    while (accumulator >= STEP_MS && live.t < DURATION) {
      accumulator -= STEP_MS; advanceMinute(); changed = true;
    }
    if (changed) refresh();
    if (live.t === DURATION) { pause(); setLiveStatus("Jornada terminada.","done"); }
    drawCity(live,running?accumulator/STEP_MS:0);
  }
  requestAnimationFrame(frame);
}
$("start").onclick = () => {
  if (running) { pause(); setLiveStatus("Simulación en pausa.","paused"); return; }
  if (live.t === DURATION) resetLive();
  running = true; $("start").textContent = "Pausar Simulación";
  setLiveStatus("En curso · "+MODES[live.mode]+".","running");
};
$("speed").onchange = () => { speed = Number($("speed").value); };
$("step-once").onclick = () => {
  if (live.t===DURATION) return;
  accumulator = 0; advanceMinute(); pause();
  if (live.t===DURATION) setLiveStatus("Jornada terminada.","done");
  else setLiveStatus("Simulación en pausa.","paused");
  drawCity(live,0); refresh();
};
$("reset").onclick = resetLive;
$("mode").onchange = () => {
  live.mode = Number($("mode").value);
  $("mode-help").textContent = MODE_HELP[live.mode];
  // Conserva la jornada, los pedidos y los tramos que las motos ya están recorriendo.
  for(const r of live.riders){
    r.nextSwitch=live.t;
    if(!r.moving)updateRiderPolicy(live,r);
  }
  drawCity(live,lastAlpha); refreshDispatch();
  if (running) setLiveStatus("En curso · "+MODES[live.mode]+".","running");
};
$("batch").onclick = runAll;
$("readme").onclick = readme;
for (const id of Object.keys(attrs)) $(id).onchange = () => {
  const p = parameters();
  Object.keys(p).forEach(key => { $(key).value = p[key]; });
  if (id === "k" || id === "clusters") model = validate(p);
  results = null; $("experiment-status").textContent = ""; showResults(); resetLive();
};
for (const [key,label] of Object.entries({performance:"Rendimiento",environment:"Entorno",actuators:"Actuadores",sensors:"Sensores"})) {
  const term = document.createElement("dt"), description = document.createElement("dd");
  term.textContent = label; description.textContent = PEAS[key]; $("peas").append(term,description);
}
buildCity(); spawnTraffic(); setupDispatch(); setupModelLab();
model = validate(parameters());
resetLive(); showResults(); cameraControls();
$("mode-help").textContent = MODE_HELP[live.mode];
const chartResize = new ResizeObserver(() => {
  drawLiveChart(); drawBars(results ? results.rows.map(r=>r.score) : []);
  renderLabCharts();
  drawFullTree();
  if (camera.mode==="pov" && !running) drawCity(live,lastAlpha);
});
for (const id of ["live-chart","bars","tree-curve","knn-curve","tree-visual"]) chartResize.observe($(id));
chartResize.observe($("city").parentElement);
requestAnimationFrame(frame);
