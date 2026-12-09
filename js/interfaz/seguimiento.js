"use strict";
// Seguimiento de la flota. El panel lee el estado de la simulación en vivo.
const orderCode = id => "P"+String(id).padStart(3,"0");
const coordinates = id => "("+xy(id).join(", ")+")";
const timeOfDay = m => String(m/60|0).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const activityNames = {
  esperando:"Esperando pedido", recogido:"Pedido recogido", semaforo:"Espera en semáforo", trafico:"Cede el paso",
  reserva:"Verifica combustible", repostado:"Repostaje completado", entregado:"Entrega completada"
};
const activityReasons = {
  esperando:"Está disponible para tomar otro pedido.",
  recogido:"Acaba de recoger el pedido en el restaurante.",
  semaforo:"La luz de este cruce aún no permite que avance.",
  trafico:"Espera a que pase otro vehículo para evitar un cruce de trayectorias.",
  reserva:"Comprueba cuánto combustible necesita para volver al restaurante.",
  repostado:"Volvió a llenar el tanque en el restaurante.",
  entregado:"El pedido ya está en manos del cliente."
};
function trackingState(r) {
  const {kind,target} = r.activity, {order} = r;
  const home = target === HUB && kind !== "repostado";
  const status = activityNames[kind] || (home ? (order ? "Va a repostar" : "Vuelve al restaurante") :
    target === null ? "Recorrido aleatorio" : "En reparto");
  const delivery = order ? "Cliente "+coordinates(order.at) : "";
  const objective = home ? (order ? "Restaurante para repostar" : "Restaurante") :
    delivery || (kind==="moviendo" || kind==="semaforo" ? "Recorrido sin destino fijo" : "");
  return {status, objective, delivery, home};
}
let riderCards;
function setupDispatch() {
  for(let i=0;i<RANDOM_MODE;i++){
    const entry=document.createElement("span"), dot=document.createElement("i");
    dot.className="dot";dot.style.setProperty("--dot",COLORS[i]);
    entry.append(dot,modeLabel(i));$("policy-key").append(entry);
  }
  riderCards = Array.from({length:FLEET}, (_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = '<span class="rider-card-top"><b>M'+(i+1)+'</b><span class="rider-order"></span></span><span class="rider-policy"></span><small></small>';
    button.onclick = () => selectRider(i);
    $("rider-list").append(button);
    return {button, order:button.querySelector(".rider-order"), policy:button.querySelector(".rider-policy"), status:button.querySelector("small")};
  });
}
function selectRider(i) {
  camera.pilot = i;
  $("pilot").value = i;
  refreshDispatch();
  drawCity(live,lastAlpha);
}
function refreshDispatch() {
  const picked = live.riders.filter(r=>r.order).length, waiting = live.orders.filter(o=>!o.owner&&!o.done).length;
  $("dispatch-queue").textContent = waiting+" por recoger · "+picked+" a bordo";
  $("policy-key").hidden=live.mode!==RANDOM_MODE;
  live.riders.forEach((r,i) => {
    const card = riderCards[i];
    card.button.setAttribute("aria-pressed",String(camera.pilot===i));
    card.button.style.setProperty("--bike",COLORS[r.policy]);
    card.policy.textContent=modeLabel(r.policy);
    card.order.textContent = r.order ? "Pedido "+orderCode(r.order.id) : "Sin pedido";
    card.order.classList.toggle("loaded",Boolean(r.order));
    card.status.textContent = trackingState(r).status;
  });
  const r = live.riders[camera.pilot], {status,objective,delivery,home} = trackingState(r);
  const remaining = r.order ? r.order.due-live.t : null;
  $("rider-objective").textContent = "M"+(camera.pilot+1)+" · "+(objective ? "Destino: "+objective : status)+
    (home && delivery ? " · Luego, "+delivery : "");
  $("rider-deadline").textContent = (r.order ? orderCode(r.order.id)+" · Plazo "+timeOfDay(START+r.order.due)+
    (remaining>=0 ? " ("+remaining+" min restantes)" : " ("+(-remaining)+" min tarde)")+" · " : "")+
    "Combustible "+Math.round(r.fuel/TANK*100)+" %";
  $("rider-last").textContent = r.lastDelivery ? "Última entrega: "+orderCode(r.lastDelivery.id)+
    (r.lastDelivery.ontime ? " a tiempo" : " con retraso") : "";
  $("rider-action").textContent = status;
  $("rider-action").parentElement.dataset.state = r.activity.kind;
  $("rider-reason").textContent = activityReasons[r.activity.kind] || (home
    ? "Se dirige al restaurante para continuar el reparto."
    : r.order ? "Avanza hacia el destino del pedido." : "Recorre la ciudad mientras espera un pedido.");
  $("route-key").hidden = camera.mode==="pov";
}
