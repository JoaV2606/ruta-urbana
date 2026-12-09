"use strict";
// [B9] Dibujo de la escena, rutas y marcadores.
const reducedMapMotion = matchMedia("(prefers-reduced-motion: reduce)");
function pin(ctx,x,y,label,color,z,offset=[0,0],carrying=false) {
  const a=view.point([x,y,z]), b=view.point([x,y,6]), w=Math.max(18,label.length*7+8);
  if (!a || !b || a[0]<0 || a[0]>sceneWidth || a[1]<0 || a[1]>WH) return;
  a[0]=clamp(a[0]+offset[0],w/2,sceneWidth-w/2);
  a[1]=clamp(a[1]+offset[1],9,WH-9);
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.stroke();
  ctx.beginPath();ctx.roundRect(a[0]-w/2,a[1]-9,w,18,4);ctx.fillStyle=color;ctx.fill();
  ctx.lineWidth=1.5;ctx.strokeStyle="#0b1220";ctx.stroke();
  ctx.fillStyle="#0b1220";ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.fillText(label,a[0],a[1]+4);
  if (carrying) {
    ctx.fillStyle="#fbbf24";ctx.fillRect(a[0]+w/2-3,a[1]-11,7,7);ctx.strokeRect(a[0]+w/2-3,a[1]-11,7,7);
  }
}
function cockpit(ctx,r) {
  const {status,objective} = trackingState(r);
  const center=sceneWidth/2, span=Math.min(sceneWidth*.31,275);
  ctx.save();ctx.translate(center,0);
  for(const side of [-1,1]){
    ctx.beginPath();ctx.moveTo(side*42,607);ctx.quadraticCurveTo(side*112,585,side*span,573);
    ctx.lineWidth=13;ctx.strokeStyle="#111a28";ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle="#526879";ctx.stroke();
    ctx.beginPath();ctx.moveTo(side*span,573);ctx.lineTo(side*(span-38),580);
    ctx.lineWidth=17;ctx.lineCap="round";ctx.strokeStyle="#080f18";ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(-139,WH);ctx.lineTo(-104,568);ctx.quadraticCurveTo(0,523,104,568);ctx.lineTo(139,WH);
  ctx.fillStyle="#172839";ctx.fill();ctx.lineWidth=2;ctx.strokeStyle="#5da3c4";ctx.stroke();
  ctx.fillStyle="#08121f";ctx.beginPath();ctx.roundRect(-124,548,248,58,10);ctx.fill();
  ctx.textAlign="center";ctx.fillStyle=COLORS[r.policy];ctx.font="bold 16px system-ui";
  ctx.fillText("M"+(camera.pilot+1)+" · "+modeLabel(r.policy),0,568,230);
  ctx.font="13px system-ui";ctx.fillStyle=r.order?"#ffe192":"#e6edf7";ctx.fillText(
    (r.order?orderCode(r.order.id)+" · ":"")+(r.activity.kind==="trafico"||r.activity.kind==="semaforo"?status:(objective || status)),0,590,230);
  ctx.restore();
}
function trackingMark(ctx,{x,y,heading},color) {
  const a=view.point([x,y,7]), b=view.point([x+Math.cos(heading)*7,y+Math.sin(heading)*7,7]);
  if (!a || !b || a[0]<0 || a[0]>sceneWidth || a[1]<0 || a[1]>WH) return;
  ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
  ctx.fillStyle="#162438"; ctx.strokeStyle=color; ctx.lineWidth=1.15;
  ctx.beginPath(); ctx.roundRect(-6,-3,12,6,2); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawTrackedRoute(ctx,r,t) {
  const active = r.moving ? Array.from({length:6},(_,k)=>{
    const {x,y} = pose(r,lerp(t,r.moving.end,k/5));
    return [x,y];
  }) : [];
  const end = active.at(-1) ?? worldPoint(r.at);
  const style = [
    {points:active, dash:[], width:3},
    {points:[end,...r.path.map(worldPoint)], dash:[6,6], width:2}
  ];
  for (const {points,dash,width} of style) {
    if (points.length<2) continue;
    ctx.beginPath();
    points.forEach(([a,b],k) => {
      const p=view.point([a,b,2]);
      if (k) ctx.lineTo(...p); else ctx.moveTo(...p);
    });
    ctx.setLineDash(dash);ctx.lineWidth=width+2;ctx.strokeStyle="#0b1220";ctx.stroke();
    ctx.lineWidth=width;ctx.strokeStyle="#67e8f9";ctx.stroke();
  }
  ctx.setLineDash([]);
}
function targetRing(ctx,x,y,color,phase=null) {
  const p=view.point([x,y,6]);
  if (phase!==null && !reducedMapMotion.matches) {
    ctx.save();
    ctx.globalAlpha=.45*(1-phase);
    ctx.strokeStyle=color;ctx.lineWidth=1.7;
    ctx.beginPath();ctx.arc(p[0],p[1],13+phase*11,0,2*Math.PI);ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();ctx.arc(p[0],p[1],10,0,2*Math.PI);
  ctx.fillStyle="#0b12206b";ctx.fill();
  ctx.beginPath();ctx.arc(p[0],p[1],12,0,2*Math.PI);
  ctx.lineWidth=4;ctx.strokeStyle="#0b1220";ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();
}
function drawCity(s,alpha) {
  lastAlpha=alpha;
  const canvas=$("city"), t=s.t+alpha;
  sceneWidth=camera.mode==="pov"?Math.max(1,Math.round(WH*canvas.clientWidth/Math.max(1,canvas.clientHeight))):WW;
  if(canvas.width!==sceneWidth)canvas.width=sceneWidth;
  const ctx=canvas.getContext("2d"), riders=s.riders.map(r=>pose(r,t));
  view=makeView(riders);
  refreshLighting(START+t);
  const sky=ctx.createLinearGradient(0,0,0,WH);
  sky.addColorStop(0,sceneLighting.top);sky.addColorStop(1,sceneLighting.base);ctx.fillStyle=sky;ctx.fillRect(0,0,sceneWidth,WH);
  prism(ctx,0,0,2*pad+5,2*pad+5,-14,0,0,"#2a3e55");
  for (const {points,color} of ground) surface(ctx,points,shade(color));
  for (const b of buildings) buildingShadow(ctx,b);
  if (sceneLighting.night>.02) for (const [x,y] of lamps) {
    pool(ctx,x,y,13,"rgba(255,202,128,"+(.10*sceneLighting.night)+")");
    pool(ctx,x,y,8,"rgba(255,215,147,"+(.14*sceneLighting.night)+")");
    pool(ctx,x,y,4,"rgba(255,225,169,"+(.10*sceneLighting.night)+")");
  }
  const objects=scenery.slice(), hiddenCars=[];
  const overview=camera.mode==="iso" || camera.mode==="3d", track=overview && $("track-cars").checked;
  for (const carState of s.cars) {
    const {v}=carState, p=travelPose(carState,t), {x,y,heading}=p;
    vehicleShadow(ctx,x,y,heading,v.size,8.4);
    objects.push({x,y,paint:g=>car(g,x,y,heading,v)});
    if (track && hidesVehicle(p)) hiddenCars.push(p);
  }
  for (const [id] of SIGNALS) {
    const [x,y]=worldPoint(id);
    objects.push({x:x-12.5,y:y+12.5,paint:g=>signalHead(g,id,x-12.5,y+12.5,true,t)});
    objects.push({x:x+12.5,y:y-12.5,paint:g=>signalHead(g,id,x+12.5,y-12.5,false,t)});
  }
  riders.forEach(({x,y,heading},i)=>{
    const r=s.riders[i];
    vehicleShadow(ctx,x,y,heading,15.9,6);
    if (camera.mode!=="pov" || i!==camera.pilot) objects.push({x,y,paint:g=>bike(g,x,y,heading,COLORS[r.policy],Boolean(r.order))});
  });
  objects.map(o=>({o,d:view.depth(o.x,o.y)})).sort((a,b)=>b.d-a.d).forEach(({o})=>o.paint(ctx));
  for (const p of hiddenCars) trackingMark(ctx,p,"#aabed4");
  if (overview) riders.forEach((p,i)=>{ if (hidesVehicle(p)) trackingMark(ctx,p,COLORS[s.riders[i].policy]); });
  const focus=s.riders[camera.pilot], focusPoint=riders[camera.pilot], mapView=camera.mode!=="pov";
  if (mapView) drawTrackedRoute(ctx,focus,t);
  const packages=new Map();
  for (const o of s.orders) if (!o.done) packages.set(o.at,(packages.get(o.at)||0)+1);
  for (const [id,n] of packages) {
    if (mapView && focus.order?.at===id) continue;
    pin(ctx,...worldPoint(id),n>9?"9+":String(n),"#fbbf24",32);
  }
  if (mapView && focus.order) {
    const [x,y]=worldPoint(focus.order.at);
    targetRing(ctx,x,y,"#fbbf24",alpha>0?(t%12)/12:null);
    pin(ctx,x,y,orderCode(focus.order.id),"#fbbf24",32,[16,-7]);
  }
  if (mapView && trackingState(focus).home) targetRing(ctx,...worldPoint(HUB),"#4ade80");
  pin(ctx,...worldPoint(HUB),"R","#4ade80",32);
  if (mapView) targetRing(ctx,focusPoint.x,focusPoint.y,"#67e8f9");
  riders.forEach(({x,y},i)=>{
    if (mapView || i!==camera.pilot) pin(ctx,x,y,"M"+(i+1),COLORS[s.riders[i].policy],22,riderLabels[i],Boolean(s.riders[i].order));
  });
  if (!mapView) cockpit(ctx,focus);
}
