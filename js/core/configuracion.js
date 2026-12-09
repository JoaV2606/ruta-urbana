"use strict";
// ===== [B1] PEAS =====
const PEAS = {
  performance: "Ingreso neto, puntualidad, propinas y ahorro de combustible",
  environment: "Ciudad de 20 × 20 con calles, semáforos, clientes, tráfico y restaurante",
  actuators: "Moverse por cuatro direcciones, recoger, entregar y repostar",
  sensors: "Pedidos, posiciones, tráfico observado, semáforos y combustible"
};
const SIZE = 20, CELLS = SIZE * SIZE, START = 480, DURATION = 720, FLEET = 4;
const TANK = 3, PRICE = 5.5, MAX_BURN = 0.032, LIMIT = 65;
const TREE_MODE = 6, RANDOM_MODE = 7, SEEDS = 30;
const MODES = ["Base", "Reflejo", "A*", "KNN", "K-Means", "Híbrido (A* + ML)", "Árbol", "Aleatorio"];
const modeLabel = index => index===5 ? "Híbrido" : MODES[index];
const MODE_HELP = [
  "Escoge pedidos y calles al azar.", "Escoge el pedido más cercano y sigue reglas de giro.",
  "A* planea la ruta teniendo en cuenta el tráfico que hay en ese momento.", "KNN consulta ejemplos parecidos para estimar el tráfico antes de elegir la próxima calle.",
  "K-Means usa el historial de zonas parecidas para elegir la próxima calle.", "Híbrido combina dos pronósticos de tráfico y los usa para planear una ruta con A*.",
  "El árbol estima el tráfico con preguntas sobre la hora, el día y la zona.",
  "Cada moto sortea una técnica cada 8–14 min simulados, al terminar su tramo en curso."
];
const COLORS = ["#a7b6c9", "#4ade80", "#38bdf8", "#9d8cff", "#fbbf24", "#f472b6", "#ff946d", "#55e3cb"];
