"use strict";
// ===== [B7] EXPERIMENTOS · 30 semillas pareadas =====
let results = null, busy = false;
async function runAll() {
  if (busy) return;
  busy = true;
  const p = parameters(), ml = model;
  if (running) setLiveStatus("Simulación en pausa.","paused");
  pause();
  const controls = document.querySelectorAll(".controls input,.labbar select,.labbar button,.benchmark button");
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
        samples[mode].push({score:net(s), ms, fuel:s.fuel, ontime:s.ontime, expanded:s.expanded});
        progress.value++;
      }
      $("experiment-status").textContent = (n + 1) + " de "+SEEDS+" semillas completadas.";
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    results = {p, runs:samples.reduce((sum,data)=>sum+data.length,0), rows:samples.map(data => {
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

// ===== [B8] UI · CONTROLES, RESULTADOS Y README =====

const improvement = (score, base) => base === 0 ? "—" : fmt(100 * (score - base) / Math.abs(base), 1) + " %";
function showResults() {
  const body = $("results");
  $("result-highlights").hidden = $("see-results").hidden = !results;
  if (!results) {
    body.innerHTML = '<tr><td colspan="8">Ejecuta el experimento para ver resultados.</td></tr>';
    $("protocol").textContent = "";
    drawBars([]);
    return;
  }
  const {rows, p} = results, base = rows[0], best = Math.max(...rows.map(r => r.score));
  const ranked = rows.map((r,i)=>({score:r.score, name:MODES[i]})).sort((a,b)=>b.score-a.score);
  const tied = ranked.filter(r=>r.score===best), margin = best-ranked[1].score;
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
    "Cómputo medio por corrida; excluye la preparación común y el dibujo. Mejor puntuación en verde.";
  drawBars(rows.map(r => r.score));
}
function readme() {
  const p = results?.p || parameters(), rows = results?.rows;
  const table = rows ? ["| Técnica | Ingreso neto medio (S/) | Cómputo (ms) | Corridas |",
    "|---|---:|---:|---:|", ...rows.map((r, i) => "| " + MODES[i] + " | " + r.score.toFixed(2) +
    " | " + r.ms.toFixed(3) + " | 30 |")].join("\n") : "Resultados pendientes. Ejecuta «Correr 30 Semillas» y descarga de nuevo.";
  const text = [
    "# Ruta urbana — Equipo [número]",
    "**Problema.** Los restaurantes con reparto propio pierden tiempo, propinas y combustible al asignar pedidos y escoger rutas.",
    "**Base y técnicas.** Base aleatoria, Reflejo, A*, KNN, K-Means, Híbrido, Árbol y Aleatorio. En Aleatorio cada moto sortea una de las siete políticas al terminar un tramo cuando vence su turno de 8 a 14 minutos.",
    "**Evaluación.** 30 corridas pareadas por técnica. Cada corrida simula 720 minutos con 4 motos y el mismo tráfico inicial. Los vehículos esperan o toman un desvío si su trayectoria se cruza con otra. Ingreso neto = cobros + propinas − 5,50 × litros. Semilla inicial " + p.seed +
      ", λ=" + p.rate + ", k=" + p.k + ", clústeres=" + p.clusters + ", peso ML=" + p.weight + ", horizonte=" + p.horizon + ".",
    table,
    "**Validación del pronóstico en vivo.** Datos sintéticos. Entrenamiento en los días 0–20 y validación en los días 21–27. " + $("validation").textContent,
    "**Modelos de tráfico.** Árbol y KNN se ajustan por separado con los días 21–27 como validación y se comparan por MAE en los días 28–34. La profundidad elegida fue " + modelLab.bestDepth + " y k = " + modelLab.bestK + ".",
    "**Ejecución.** Abre index.html en un navegador. Elige una moto y usa «Avanzar 1 minuto» para explicar su ruta y sus decisiones. Enlace público: " + (/^https?:$/.test(location.protocol) ? location.origin+location.pathname : "[URL de GitHub Pages]") + ".",
    "**Uso de IA.** Codex adaptó la proyección, los prismas y la estructura de la referencia. Generó el entorno de reparto, las políticas, el ML, los experimentos, los semáforos, las cámaras y la iluminación. Cambios y verificaciones del equipo: [completar con trabajo realizado].",
    "**Roles.** [Integrante, aporte y enlace a sus commits]."
  ].join("\n\n") + "\n";
  const url = URL.createObjectURL(new Blob([text], {type:"text/markdown;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url; link.download = "README.md"; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
