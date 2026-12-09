"use strict";
// ===== [B7] EXPERIMENTOS · 30 semillas pareadas =====
let results = null, busy = false;
async function runAll() {
  if (busy) return;
  busy = true;
  const p = parameters(), ml = model;
  if (running) setLiveStatus("Simulación en pausa.","paused");
  pause();
  const controls = document.querySelectorAll(".controls input,.labbar select,.labbar button,.benchmark button,#demo,#demo-next");
  controls.forEach(el => { el.disabled = true; });
  const progress = $("progress");
  progress.max=SEEDS*MODES.length;progress.hidden = false; progress.value = 0;
  $("experiment-status").textContent = "Preparando el experimento.";
  const samples = MODES.map(() => []);
  try {
    for (let n = 0; n < SEEDS; n++) {
      const world = scenario((p.seed + n) >>> 0, p.rate);
      for (let i = 0; i < MODES.length; i++) {
        const mode = (n + i) % MODES.length; // Rota el orden de medición entre semillas.
        const s = simulation(world, mode, p, ml), start = performance.now();
        while (s.t < DURATION) step(s);
        const ms = performance.now() - start;
        samples[mode].push({seed:world.seed, score:net(s), ms, fuel:s.fuel, ontime:s.ontime,
          done:s.done, expired:s.expired, expanded:s.expanded});
        progress.value++;
      }
      $("experiment-status").textContent = (n + 1) + " de "+SEEDS+" semillas completadas.";
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    results = {p, samples, runs:samples.reduce((sum,data)=>sum+data.length,0), rows:samples.map(data => {
      const scores = data.map(row => row.score);
      return {score:mean(scores), sd:sd(scores), ms:mean(data.map(x => x.ms)),
        fuel:mean(data.map(x => x.fuel)), ontime:mean(data.map(x => x.ontime)), expanded:mean(data.map(x => x.expanded))};
    })};
    showResults();
    $("experiment-status").textContent = results.runs + " corridas completadas.";
  } catch (err) {
    $("experiment-status").textContent = "El experimento se interrumpió. Puedes volver a ejecutarlo.";
    console.error(err);
  } finally {
    busy = false; progress.hidden = true;
    controls.forEach(el => { el.disabled = false; });
    $("step-once").disabled = live.t===DURATION;
  }
}

// ===== [B8] RESULTADOS Y EXPORTACIÓN =====

const improvement = (score, base) => base === 0 ? "—" : fmt(100 * (score - base) / Math.abs(base), 1) + " %";
function showResults() {
  const body = $("results");
  $("result-highlights").hidden = $("see-results").hidden = $("csv").hidden = !results;
  $("go-to-batch").hidden = Boolean(results);
  if (!results) {
    $("results-summary").textContent = "La comparación aparece después de ejecutar el experimento en el panel de la ciudad.";
    body.innerHTML = '<tr><td colspan="8">Ejecuta el experimento para ver resultados.</td></tr>';
    $("protocol").textContent = "";
    drawBars([]);
    return;
  }
  const {rows, p} = results, base = rows[0], best = Math.max(...rows.map(r => r.score));
  const ranked = rows.map((r,i)=>({score:r.score, name:MODES[i]})).sort((a,b)=>b.score-a.score);
  const tied = ranked.filter(r=>r.score===best), margin = best-ranked[1].score;
  $("results-summary").textContent = tied.length > 1
    ? "Varias estrategias comparten el mayor ingreso neto promedio en este escenario simulado."
    : ranked[0].name+" obtuvo el mayor ingreso neto promedio en este escenario simulado. Revisa también las entregas a tiempo y el combustible.";
  $("lead-score").textContent = money(best);
  $("lead-name").textContent = tied.length===1 ? ranked[0].name : "Empate entre "+tied.length+" técnicas";
  $("lead-gap").textContent = margin===0 ? "Empate" : margin<.01 ? "Menos de "+money(.01) : money(margin);
  $("run-count").textContent = results.runs;
  body.replaceChildren(...rows.map((r, i) => {
    const tr = document.createElement("tr");
    if (r.score === best) tr.className = "best";
    const fields = [MODES[i], fmt(r.score), fmt(r.sd), fmt(r.ms, 3), improvement(r.score, base.score),
      fmt(r.ontime, 1), fmt(r.fuel), fmt(base.fuel - r.fuel)];
    fields.forEach((value, j) => {
      const td = document.createElement(j ? "td" : "th");
      if (!j) td.scope = "row";
      td.textContent = value; tr.append(td);
    });
    return tr;
  }));
  $("protocol").textContent = "Semilla inicial " + p.seed + " · λ " + p.rate + " · k " + p.k + " · clústeres " +
    p.clusters + " · peso " + p.weight + " · horizonte " + p.horizon + " · 30 corridas por técnica. " +
    "El tiempo de cómputo excluye la preparación del escenario y el dibujo. La fila verde marca el mayor ingreso medio.";
  drawBars(rows.map(r => r.score));
}
function downloadRuns() {
  if (!results || busy) return;
  const {p, samples} = results;
  const header = ["semilla", "tecnica", "pedidos_por_minuto", "vecinos_knn", "clusters",
    "peso_ml", "horizonte", "ingreso_neto_soles", "entregas", "entregas_a_tiempo",
    "pedidos_vencidos_sin_recoger", "consumo_litros", "computo_ms", "nodos_expandidos"];
  const rows = samples.flatMap((runs, mode) => runs.map(run => [
    run.seed, MODES[mode], p.rate, p.k, p.clusters, p.weight, p.horizon,
    run.score.toFixed(6), run.done, run.ontime, run.expired, run.fuel.toFixed(6),
    run.ms.toFixed(3), run.expanded
  ]));
  const csv = [header, ...rows].map(row => row.join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url; link.download = "ruta-urbana-semilla-" + p.seed + ".csv";
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
