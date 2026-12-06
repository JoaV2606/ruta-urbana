"use strict";
// ===== [B2] ML · KNN REGRESIÓN Y K-MEANS =====
// 16 zonas; el generador sintético desplaza los picos según la zona y el tipo de día.
const ZONES = 16, SLOTS = [480, 540, 600, 660, 720, 780, 840, 900, 960, 1020, 1080, 1140, 1200];
const TRAIN = [0, 21], VALIDATION = [21, 28], WEEKEND = day => day % 7 >= 5;
const peak = (minute, center, width) => Math.exp(-(((minute - center) / width) ** 2));
function traffic(seed, day, minute, zone) {
  const jitter = rng(seed ^ Math.imul(day + 1, 1597334677) ^ Math.imul((minute / 10 | 0) + 1, 3812015801) ^ Math.imul(zone + 1, 2654435761))();
  const morning = peak(minute, 535 + (zone % 4) * 24, 78);
  const lunch = peak(minute, 765 + (zone % 3) * 22, 85);
  const evening = peak(minute, 1030 + (zone >> 2) * 24, 96);
  return clamp(0.08 + (zone * 7 % 11) * 0.034 + (WEEKEND(day) ? 0.07 : 0.42) * morning +
    (WEEKEND(day) ? 0.41 : 0.21) * lunch + 0.35 * evening + (jitter - 0.5) * 0.28, 0, 1);
}
function nearestRows(rows, day, minute) {
  const distance = r => Math.abs(r.minute - minute) / 60 + (r.weekend === WEEKEND(day) ? 0 : 6);
  return rows.map(r => ({value:r.value,d:distance(r)})).sort((a,b)=>a.d-b.d);
}
function knn(rows, day, minute, k) {
  const near = nearestRows(rows,day,minute).slice(0,k);
  const weights = near.map(r => 1 / (1 + r.d));
  return near.reduce((sum, r, i) => sum + r.value * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
}
const sqDist = (a, b) => a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0);
function kmeans(profiles, count) {
  // Inicialización determinista por el punto más lejano; conserva centroides vacíos.
  let centers = [profiles[0]];
  while (centers.length < count) {
    const distances = profiles.map(p => Math.min(...centers.map(c => sqDist(p, c))));
    centers.push(profiles[distances.indexOf(Math.max(...distances))]);
  }
  const assign = () => profiles.map(p => {
    const d = centers.map(c => sqDist(p, c));
    return d.indexOf(Math.min(...d));
  });
  for (let round = 0; round < 30; round++) {
    const groups = assign();
    const next = centers.map((c, i) => {
      const members = profiles.filter((_, z) => groups[z] === i);
      return members.length ? c.map((_, j) => mean(members.map(p => p[j]))) : c;
    });
    const delta = next.reduce((sum, c, i) => sum + sqDist(c, centers[i]), 0);
    centers = next;
    if (delta < 1e-10) break;
  }
  return {centers, groups:assign()};
}
const profileIndex = (day, minute) => Number(WEEKEND(day)) * 3 + (minute < 660 ? 0 : minute < 930 ? 1 : 2);
function trainML(p) {
  const rows = Array.from({length:ZONES}, () => []);
  for (let day = TRAIN[0]; day < TRAIN[1]; day++) for (const minute of SLOTS) {
    rows.forEach((zone, z) => zone.push({minute, weekend:WEEKEND(day), band:profileIndex(day, minute), value:traffic(1751, day, minute, z)}));
  }
  const profiles = rows.map(zone => Array.from({length:6}, (_, i) => mean(zone.filter(r => r.band === i).map(r => r.value))));
  const cluster = kmeans(profiles, p.clusters);
  const typical = rows.map(zone => mean(zone.map(r => r.value)));
  const cache = new Map();
  function predict(day, minute) {
    const slot = clamp(Math.round(minute / 10) * 10, START, 1200);
    const key = Number(WEEKEND(day)) * 1440 + slot;
    if (!cache.has(key)) cache.set(key, rows.map(zone => knn(zone, day, slot, p.k)));
    return cache.get(key);
  }
  const grouped = (day, minute) => cluster.groups.map(g => cluster.centers[g][profileIndex(day, minute)]);
  const actual = [], nearest = [], groupedTest = [], flat = [];
  for (let day = VALIDATION[0]; day < VALIDATION[1]; day++) for (const minute of SLOTS) {
    const est = predict(day, minute), group = grouped(day, minute);
    for (let z = 0; z < ZONES; z++) {
      actual.push(traffic(1751, day, minute, z));
      nearest.push(est[z]); groupedTest.push(group[z]); flat.push(typical[z]);
    }
  }
  return {predict, grouped, n:actual.length, errors:[mae(actual, flat), mae(actual, nearest), mae(actual, groupedTest)],
    sse:profiles.reduce((sum, v, z) => sum + sqDist(v, cluster.centers[cluster.groups[z]]), 0)};
}
