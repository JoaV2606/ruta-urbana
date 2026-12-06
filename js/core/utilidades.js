"use strict";
// ===== [B0] UTILIDADES =====
const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = xs => { const avg = mean(xs); return Math.sqrt(mean(xs.map(x => (x - avg) ** 2))); };
const mae = (actual, predicted) => mean(actual.map((x, i) => Math.abs(x - predicted[i])));
const fmt = (x, digits = 2) => x.toLocaleString("es-PE", {minimumFractionDigits: digits, maximumFractionDigits: digits});
const money = x => "S/ " + fmt(x);
function rng(seed) { // Mulberry32, retomado del simulador de semáforos.
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function poisson(lambda, random) {
  const limit = Math.exp(-lambda);
  let product = 1, count = 0;
  do { product *= random(); count++; } while (product > limit);
  return count - 1;
}
