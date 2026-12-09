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
  refreshDispatch(); drawLiveChart(); refreshDemo();
}

const demoGoal = cell(16,16), testA = astar(HUB,demoGoal,()=>1), testB = bfsCheck(HUB,demoGoal);
$("search-check").textContent = "Búsqueda con costo unitario, de (8, 8) a (16, 16): A* " + testA.path.length + " pasos y " +
  testA.expanded + " nodos expandidos; BFS " + testB.length + " pasos y " + testB.expanded + " nodos expandidos.";
MODES.forEach((name,i) => $("mode").add(new Option(name,i,i===5,i===5)));
let model, live, history, running = false, last = 0, accumulator = 0, speed = 1;
let demoOrder = null;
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
  demoOrder = null;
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
  demoOrder = null;
  refreshDemo();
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
$("csv").onclick = downloadRuns;
function updateScenario(id) {
  const p = parameters();
  Object.keys(p).forEach(key => { $(key).value = p[key]; });
  if (id === "k" || id === "clusters") model = validate(p);
  results = null; $("experiment-status").textContent = ""; showResults(); resetLive();
}
for (const id of Object.keys(attrs)) $(id).onchange = () => updateScenario(id);
$("demo").onclick = () => {
  if (busy) return;
  const previous = parameters();
  for (const [id, [, , initial]] of Object.entries(attrs)) $(id).value = initial;
  $("mode").value = MODES.indexOf("Híbrido (A* + ML)");
  const changed = Object.entries(previous).filter(([id, value]) => value !== attrs[id][2]);
  if (changed.length) updateScenario(changed.some(([id]) => id === "k" || id === "clusters") ? "k" : null);
  else resetLive();
  for (let i = 0; i < 4; i++) advanceMinute();
  pause();
  demoOrder = live.riders[0].order;
  $("mode-help").textContent = MODE_HELP[live.mode];
  document.querySelector('button[data-view="2d"]').click();
  selectRider(0);
  refresh();
  setLiveStatus("Ejemplo en pausa · M1 lleva el pedido P001.", "paused");
  $("simulador").scrollIntoView({block:"start"});
  $("live-title").focus({preventScroll:true});
};

function refreshDemo() {
  $("demo-panel").hidden = !demoOrder;
  if (!demoOrder) return;
  const code = orderCode(demoOrder.id);
  const message = demoOrder.done
    ? "M1 entregó "+code+". Consulta la última entrega en la tarjeta de la moto."
    : "M1 lleva "+code+". Puedes avanzar minuto a minuto o ir a la entrega.";
  if ($("demo-progress").textContent !== message) $("demo-progress").textContent = message;
  $("demo-next").hidden = demoOrder.done || live.t === DURATION;
}

$("demo-next").onclick = () => {
  if (busy || !demoOrder || demoOrder.done) return;
  pause();
  accumulator = 0;
  while (live.t < DURATION && !demoOrder.done) advanceMinute();
  selectRider(0);
  drawCity(live,0);
  refresh();
  setLiveStatus(demoOrder.done ? "Ejemplo en pausa · entrega completada." : "Jornada terminada.",
    live.t === DURATION ? "done" : "paused");
  $("rider-objective").scrollIntoView({block:"nearest"});
  $("rider-objective").focus({preventScroll:true});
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
