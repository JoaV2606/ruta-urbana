"use strict";
// ===== [B3] ENTORNO / SIMULACIÓN · 1 paso = 1 minuto =====
const AVENUES = [0, 4, 8, 12, 16, 19];
const cell = (x, y) => y * SIZE + x;
const xy = id => [id % SIZE, id / SIZE | 0];
const street = (x, y) => AVENUES.includes(x) || AVENUES.includes(y);
const zoneOf = (x, y) => (y / 5 | 0) * 4 + (x / 5 | 0);
const ZONE = Array.from({length:CELLS}, (_, id) => zoneOf(...xy(id)));
const HUB = cell(8, 8), DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const LINKS = Array.from({length:CELLS}, (_, id) => {
  const [x, y] = xy(id);
  if (!street(x, y)) return [];
  return DIR.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) =>
    a >= 0 && b >= 0 && a < SIZE && b < SIZE && street(a, b)).map(([a, b]) => cell(a, b));
});
const ROAD = LINKS.map((edges, i) => edges.length ? i : -1).filter(i => i >= 0 && i !== HUB);
// Los cruces regulados alternan verde por eje, con una fase amarilla antes del cambio.
const SIGNALS = new Map(AVENUES.slice(1, -1).flatMap((y, j) =>
  AVENUES.slice(1, -1).filter((_, i) => (i + j) % 3 !== 1).map(x => [cell(x, y), (x + 2*y) % 6])));
function signalColor(at, horizontal, t) {
  if (!SIGNALS.has(at)) return "green";
  const phase = (t + SIGNALS.get(at) + (horizontal ? 0 : 3)) % 6;
  return phase < 2.5 ? "green" : phase < 3 ? "yellow" : "red";
}
const canDepart = (at, next, t) => signalColor(at, Math.abs(next - at) === 1, t) === "green";
function distancesFrom(start) {
  const dist = Array(CELLS).fill(Infinity), queue = [start];
  dist[start] = 0;
  for (let i = 0; i < queue.length; i++) for (const v of LINKS[queue[i]]) {
    if (dist[v] === Infinity) { dist[v] = dist[queue[i]] + 1; queue.push(v); }
  }
  return dist;
}
const HUB_DIST = distancesFrom(HUB);
const DIST_TO = new Map([[HUB, HUB_DIST], ...ROAD.map(id => [id, distancesFrom(id)])]);
