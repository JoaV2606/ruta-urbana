"use strict";
// ===== [B4] AGENTES BASE, REFLEJO Y UTILIDAD =====
function updateRiderPolicy(s,r) {
  let policy=s.mode;
  if (policy===RANDOM_MODE) {
    if (s.t<r.nextSwitch) return;
    const previous=r.policy;
    const sampled=Math.floor(r.policyRandom()*(RANDOM_MODE-Number(previous>=0)));
    policy=previous>=0&&sampled>=previous ? sampled+1 : sampled;
    r.nextSwitch=s.t+8+r.id*2;
  }
  if (policy===r.policy) return;
  // El nuevo conductor conserva el pedido, la posición y el combustible.
  r.policy=policy;r.goal=-1;r.path=[];
}
const manhattan = (a, b) => Math.abs(a % SIZE - b % SIZE) + Math.abs((a / SIZE | 0) - (b / SIZE | 0));
const randomChoice = (xs, random) => xs[Math.floor(random() * xs.length)];
const move = (next, target=null) => ({kind:"mover", next, target});
function reflexNext(at, target) {
  const [x, y] = xy(at), [tx, ty] = xy(target);
  if (x === tx && AVENUES.includes(x)) return cell(x, y + Math.sign(ty - y));
  if (y === ty && AVENUES.includes(y)) return cell(x + Math.sign(tx - x), y);
  if (AVENUES.includes(x) && AVENUES.includes(y)) {
    // Si el destino está en una calle vertical, primero alcanzar su columna.
    return AVENUES.includes(tx) && x !== tx ? cell(x + Math.sign(tx - x), y) : cell(x, y + Math.sign(ty - y));
  }
  // En un tramo, ir al cruce cuyo rodeo local sea menor.
  const vertical = AVENUES.includes(x), current = vertical ? y : x;
  const before = AVENUES.filter(a => a < current).at(-1), after = AVENUES.find(a => a > current);
  const first = vertical ? cell(x, before) : cell(before, y);
  const second = vertical ? cell(x, after) : cell(after, y);
  const junction = manhattan(at, first) + manhattan(first, target) <= manhattan(at, second) + manhattan(second, target) ? before : after;
  return vertical ? cell(x, y + Math.sign(junction - y)) : cell(x + Math.sign(junction - x), y);
}
function decide(s, r, view) {
  const {at, fuel, orders, order} = view, {policy}=r;
  if (order && at === order.at) return {kind:"entregar"};
  if (at === HUB && fuel < TANK) return {kind:"repostar"};
  if (at !== HUB && fuel < (HUB_DIST[at] + 2) * MAX_BURN) {
    r.path = [];
    return move(LINKS[at].find(v => HUB_DIST[v] < HUB_DIST[at]), HUB);
  }
  if (at === HUB && !order) {
    const free = orders.filter(o => !o.owner && !o.done);
    if (free.length) {
      const chosen = policy === 0 ? randomChoice(free, r.random) : chooseOrder(s, free, view, policy);
      return {kind:"recoger", order:chosen};
    }
  }
  if (policy === 0) return move(randomChoice(LINKS[at], r.random));
  const goal = order ? order.at : HUB;
  if (at === goal) return null;
  if (policy === 1) return move(reflexNext(at, goal), goal);
  if (policy === 3 || policy === 4 || policy === TREE_MODE) return move(learnedNext(s, view, goal, policy), goal);
  if (goal !== r.goal || !r.path.length) {
    const crowds = routeTraffic(s, view, policy);
    const route = astar(at, goal, (v,u) => roadCost(crowds[ZONE[v]], u));
    s.expanded += route.expanded;
    r.goal = goal; r.path = route.path.slice(0, s.p.horizon);
  }
  return move(r.path[0], goal);
}
function chooseOrder(s, free, view, policy) {
  if (policy === 1) return free.reduce((a, b) => HUB_DIST[b.at] < HUB_DIST[a.at] ? b : a);
  const crowds = routeTraffic(s, view, policy);
  const utility = o => {
    const crowd = (crowds[ZONE[HUB]] + crowds[ZONE[o.at]]) / 2, distance = HUB_DIST[o.at];
    const eta = distance * minutes(crowd);
    const tip = s.t + eta <= o.due ? 2.5 : 0;
    return (o.pay + tip - 2 * distance * burn(crowd) * PRICE) / (1 + 2 * eta);
  };
  return free.reduce((a, b) => utility(b) > utility(a) ? b : a);
}
