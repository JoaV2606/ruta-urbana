"use strict";
// [B3] Estado y avance de una jornada.
const minutes = crowd => 1 + Math.floor(crowd * 3);
const burn = crowd => 0.012 + 0.020 * crowd;
function scenario(seed, rate) {
  // Demanda y congestión exógenas, idénticas para todas las técnicas de una semilla.
  const random = rng(seed ^ 2654435769), day = seed % 7 + 28;
  let nextOrder = 1;
  const events = Array.from({length:DURATION}, (_, born) => Array.from({length:poisson(rate, random)}, () => {
    const at = ROAD[Math.floor(random() * ROAD.length)];
    return {id:nextOrder++, at, born, due:born + LIMIT, pay:9 + 0.12 * HUB_DIST[at]};
  }));
  const trafficByMinute = events.map((_, t) => Array.from({length:ZONES}, (_, z) => traffic(seed, day, START + t, z)));
  return {seed, day, events, trafficByMinute};
}
function simulation(world, mode, p, ml) {
  const riders = Array.from({length:FLEET}, (_, i) => ({
    id:i, at:HUB, fuel:TANK, moving:null, heading:parking[i][2], order:null, goal:-1, path:[], blocked:0, previous:-1,
    activity:{kind:"esperando", target:null}, lastDelivery:null, random:rng(world.seed ^ Math.imul(i + 1, 755517)),
    policy:-1, nextSwitch:0, policyRandom:rng(world.seed ^ Math.imul(i + 1, 0x9e3779b9))
  }));
  const s = {world, mode, p, ml, riders, orders:[], t:0, done:0, ontime:0, expired:0, fuel:0, tip:0, gross:0, expanded:0};
  for (const r of riders) updateRiderPolicy(s,r);
  initializeTraffic(s);
  return s;
}
const net = s => s.gross + s.tip - PRICE * s.fuel;
const observed = s => s.world.trafficByMinute[clamp(s.t - 1, 0, DURATION - 1)];
function perceive(s, r) {
  return {at:r.at, fuel:r.fuel, orders:s.orders, crowd:observed(s), order:r.order, minute:START + s.t - 1};
}
function act(s, r, action, view) {
  if (action.kind === "repostar") {
    r.fuel = TANK; r.activity = {kind:"repostado", target:HUB}; return;
  }
  if (action.kind === "recoger") {
    action.order.owner = r; r.order = action.order; r.activity = {kind:"recogido", target:r.order.at}; return;
  }
  if (action.kind === "entregar") {
    const order = r.order, ontime = s.t <= order.due;
    s.gross += order.pay;
    s.tip += ontime ? 2.5 : 0;
    s.ontime += Number(ontime); s.done++;
    r.lastDelivery = {id:order.id, ontime};
    r.activity = {kind:"entregado", target:order.at};
    order.done = true; r.order = null; r.path = []; return;
  }
  let {next, target} = action;
  if (!LINKS[r.at].includes(next)) return;
  if (!canDepart(r.at, next, s.t)) { r.activity = {kind:"semaforo", target}; return; }
  let used = burn(view.crowd[ZONE[next]]);
  // Se reserva combustible para volver al restaurante por un camino sin desvíos.
  if (used + HUB_DIST[next] * MAX_BURN > r.fuel + 1e-8) {
    r.path = []; r.activity = {kind:"reserva", target}; return;
  }
  if (!startRiderMotion(s,r,next,view.crowd)) {
    r.blocked++;
    const goal=target ?? r.order?.at ?? HUB;
    const detour=r.blocked<2 ? undefined : detourNeighbors(r.at,goal,r.previous).find(v=>
      v!==next && canDepart(r.at,v,s.t) && burn(view.crowd[ZONE[v]])+HUB_DIST[v]*MAX_BURN<=r.fuel+1e-8 &&
      startRiderMotion(s,r,v,view.crowd));
    if (detour===undefined) {r.activity={kind:"trafico",target};return;}
    next=detour; used=burn(view.crowd[ZONE[next]]);r.path=[];
  }
  r.blocked=0;
  r.fuel -= used; s.fuel += used;
  if (r.path[0] === next) r.path.shift();
  r.activity = {kind:"moviendo", target};
}
function step(s) {
  const arrivals = s.world.events[s.t];
  if (!arrivals) return;
  s.t++;
  settleTraffic(s);
  for (const order of arrivals) s.orders.push({...order, owner:null, done:false});
  s.orders = s.orders.filter(o => {
    if (o.done) return false;
    if (!o.owner && s.t > o.due + 30) { s.expired++; return false; }
    return true;
  });
  for (const r of s.riders) {
    if (r.moving) continue;
    updateRiderPolicy(s,r);
    const view = perceive(s, r);
    const action = decide(s, r, view);
    if (action) act(s, r, action, view);
    else r.activity = {kind:"esperando", target:null};
  }
  advanceTraffic(s);
}
