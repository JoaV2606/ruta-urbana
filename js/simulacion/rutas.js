"use strict";
// ===== [B5] BÚSQUEDA A* =====
// f = g + h. Manhattan es admisible y consistente: cada paso cuesta al menos 1.
function astar(start, goal, cost) {
  const g = Array(CELLS).fill(Infinity), parent = Array(CELLS).fill(-1), open = new Set([start]);
  g[start] = 0;
  let expanded = 0;
  while (open.size) {
    let u = -1, best = Infinity, bestH = Infinity;
    for (const v of open) {
      const h = manhattan(v, goal), f = g[v] + h;
      if (f < best || (f === best && h < bestH)) { u = v; best = f; bestH = h; }
    }
    open.delete(u); expanded++;
    if (u === goal) {
      const path = [];
      for (let v = goal; v !== start; v = parent[v]) path.push(v);
      return {path:path.reverse(), expanded};
    }
    for (const v of LINKS[u]) {
      const next = g[u] + cost(v, u);
      if (next < g[v]) { g[v] = next; parent[v] = u; open.add(v); }
    }
  }
  return {path:[], expanded};
}
function bfsCheck(start, goal) {
  const queue = [start], depth = Array(CELLS).fill(-1);
  depth[start] = 0;
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    if (u === goal) return {length:depth[u], expanded:i + 1};
    for (const v of LINKS[u]) if (depth[v] === -1) { depth[v] = depth[u] + 1; queue.push(v); }
  }
  return {length:Infinity, expanded:queue.length};
}

// ===== [B6] KNN Y K-MEANS INDEPENDIENTES · HÍBRIDO ML + A* =====
const roadCost = (crowd, at) => minutes(crowd) + burn(crowd) * 1.5 + (SIGNALS.has(at) ? .75 : 0);
function learnedNext(s, view, goal, policy) {
  // Las técnicas independientes eligen un vecino que acerca al destino.
  const {at} = view, remaining = DIST_TO.get(goal), crowds = routeTraffic(s, view, policy);
  const options = LINKS[at].filter(v => remaining[v] < remaining[at]);
  const cost = v => roadCost(crowds[ZONE[v]], at) + (canDepart(at, v, s.t) ? 0 : .5);
  return options.reduce((best,v) => cost(v) < cost(best) ? v : best);
}
function routeTraffic(s, view, policy) {
  if (policy < 3 || !s.p.weight) return view.crowd;
  const minute = view.minute + s.p.horizon, day = s.world.day;
  const kn = policy===3||policy===5 ? s.ml.predict(day, minute) : null;
  const km = policy===4||policy===5 ? s.ml.grouped(day, minute) : null;
  const tree = policy===TREE_MODE ? s.ml.tree(day,minute) : null;
  return view.crowd.map((value, z) => {
    const prediction = kn && km ? 0.7 * kn[z] + 0.3 * km[z] : (kn || km || tree)[z];
    return (1 - s.p.weight) * value + s.p.weight * prediction;
  });
}
