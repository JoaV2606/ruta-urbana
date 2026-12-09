"use strict";
// [B8] Gráficos de la jornada y la comparación.
function chart(id) {
  const canvas = $(id), ctx = canvas.getContext("2d");
  const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
  const dpr = Math.min(2,window.devicePixelRatio || 1);
  const pixelsWide = Math.round(w*dpr), pixelsHigh = Math.round(h*dpr);
  if (canvas.width!==pixelsWide || canvas.height!==pixelsHigh) {
    canvas.width=pixelsWide; canvas.height=pixelsHigh;
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.font = "11px 'Segoe UI', system-ui"; ctx.textAlign = "left"; ctx.fillStyle = "#afc2d1";
  return {ctx,w,h};
}
function chartRule(ctx,x1,x2,y,color="#283c55") {
  ctx.strokeStyle = color; ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();
}
function drawLiveChart() {
  const {ctx,w,h} = chart("live-chart"), left = 29, right = w-34, top = 34, bottom = h-25;
  if (right<=left) return;
  const cap = Math.max(4,Math.ceil(live.done/4)*4), horizon = Math.max(4,live.t);
  const tracks = [["done",cap,"#59cfff","Entregas",12],["fuel",100,"#6ee7a0","Combustible (%)",w/2+8]];
  for (const [,,color,label,x] of tracks) {
    ctx.fillStyle = color;
    ctx.fillText(label,x,16);
  }
  for (let i=0;i<=4;i++) {
    const y = bottom-(bottom-top)*i/4;
    chartRule(ctx,left,right,y);
    ctx.fillStyle = "#aabbd2";ctx.textAlign="right";ctx.fillText(String(cap*i/4),left-5,y+4);
    ctx.textAlign="left";ctx.fillText(String(i*25),right+5,y+4);
  }
  for (const t of new Set([0,Math.floor(horizon/2),horizon])) {
    if (t>live.t) continue;
    const x = left+(right-left)*t/horizon;
    ctx.textAlign = t===0 ? "left" : t===horizon ? "right" : "center";
    ctx.fillText(t+" min",x,h-6);
  }
  const points = history.at(-1).t===live.t ? history : [...history,sample(live)];
  for (const [field,scale,color] of tracks) {
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;ctx.beginPath();
    for (const [i,p] of points.entries()) {
      const x=left+(right-left)*p.t/horizon, y=bottom-(bottom-top)*p[field]/scale;
      if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
      if (points.length===1) {ctx.arc(x,y,2.5,0,Math.PI*2);ctx.fill();}
    }
    ctx.stroke();
  }
}
function drawBars(values) {
  const {ctx,w,h} = chart("bars");
  if (!values.length) {
    ctx.fillStyle="#101a2b";ctx.beginPath();ctx.roundRect(0,38,w,h-62,10);ctx.fill();
    ctx.fillStyle="#aabbd2";ctx.font="13px system-ui";ctx.textAlign="center";
    ctx.fillText("Pulsa «Comparar las 8 estrategias» para ver este gráfico.",w/2,h/2+2,Math.max(1,w-16));
    return;
  }
  const min=Math.min(0,...values), max=Math.max(0,...values), span=max-min||1;
  const interval=10**Math.floor(Math.log10(span/4));
  const unit=[1,2,2.5,5,10].find(n=>n*interval>=span/4)*interval;
  const lo=Math.floor(min/unit)*unit, hi=Math.ceil(max/unit)*unit||unit;
  const left=44, right=w-8, top=27, floor=h-35, slot=(right-left)/values.length;
  if (slot<=0) return;
  const y=v=>floor-(floor-top)*(v-lo)/(hi-lo||1), zero=y(0);
  ctx.fillStyle="#aabbd2";ctx.fillText("S/",5,13);
  for (let j=Math.round(lo/unit);j<=Math.round(hi/unit);j++) {
    const v=j*unit;
    chartRule(ctx,left,right,y(v),j===0?"#62738d":"#283c55");
    ctx.textAlign="right";ctx.fillText(fmt(v,unit<1?1:0),left-5,y(v)+4);
  }
  const labels=MODES.map((_,i)=>modeLabel(i));
  ctx.textAlign="center";
  values.forEach((v,i)=>{
    const x=left+(i+.5)*slot, end=y(v), width=Math.min(46,slot*.63);
    ctx.fillStyle=COLORS[i];ctx.fillRect(x-width/2,Math.min(end,zero),width,Math.max(1,Math.abs(end-zero)));
    ctx.fillStyle="#edf4ff";ctx.fillText(fmt(v,w<460?0:1),x,v<0?Math.min(h-22,end+12):end-6,slot-3);
    ctx.fillStyle="#aabbd2";ctx.fillText(labels[i],x,h-7,slot-2);
  });
}
