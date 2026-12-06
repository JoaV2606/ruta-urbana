"use strict";
// [B9] Caras isométricas, prismas e iluminación.
function poly(ctx, points, fill, edge) {
  if (points.length < 3 || points.every(p => p[0]<0) || points.every(p => p[0]>sceneWidth) ||
      points.every(p => p[1]<0) || points.every(p => p[1]>WH)) return;
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = .7; ctx.stroke(); }
}
function surface(ctx, world, fill, edge) {
  if (!view.toView) { poly(ctx,world.map(view.point),fill,edge); return; }
  // Recorta las caras que cruzan el plano cercano antes de dividir por profundidad.
  const points = world.map(view.toView), clipped = [];
  for (let i=0; i<points.length; i++) {
    const a = points[i], b = points[(i+1)%points.length];
    if (a[2]>=NEAR) clipped.push(a);
    if ((a[2]>=NEAR)!==(b[2]>=NEAR)) {
      const t = (NEAR-a[2])/(b[2]-a[2]);
      clipped.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t),NEAR]);
    }
  }
  poly(ctx,clipped.map(view.screen),fill,edge);
}
const SKY = [
  {time:480,top:"#79aac7",base:"#1c3554",ambient:.92,night:0,warm:.07},
  {time:760,top:"#9ac9de",base:"#27496a",ambient:1,night:0,warm:0},
  {time:990,top:"#648ea9",base:"#233b61",ambient:.92,night:0,warm:.1},
  {time:1080,top:"#d18a83",base:"#221c42",ambient:.68,night:.36,warm:.38},
  {time:1160,top:"#18284e",base:"#080f20",ambient:.4,night:1,warm:.03},
  {time:1200,top:"#162343",base:"#070e1b",ambient:.38,night:1,warm:0}
];
const rgbOf = hex => {
  const n=parseInt(hex.slice(1),16);
  return [n>>16,n>>8&255,n&255];
};
const cssRGB = rgb => "rgb("+rgb.map(n=>clamp(Math.round(n),0,255)).join(",")+")";
const mixColor = (a,b,t) => cssRGB(rgbOf(a).map((n,i)=>lerp(n,rgbOf(b)[i],t)));
let sceneLighting, lightingKey, lightingMode="auto";
const litPalette=new Map();
function refreshLighting(minute) {
  const preset={day:760,sunset:1087,night:1190}[lightingMode];
  const slot=preset ?? clamp(Math.floor(minute/3)*3,480,1200);
  if (slot===lightingKey) return;
  lightingKey=slot;litPalette.clear();
  const j=SKY.findIndex((s,i)=>i>0 && slot<=s.time), a=SKY[j-1], b=SKY[j], t=(slot-a.time)/(b.time-a.time);
  const angle=lerp(-.9,2.2,(slot-480)/720);
  sceneLighting={
    ambient:lerp(a.ambient,b.ambient,t), night:lerp(a.night,b.night,t), warm:lerp(a.warm,b.warm,t),
    top:mixColor(a.top,b.top,t), base:mixColor(a.base,b.base,t), sx:Math.cos(angle), sy:Math.sin(angle)
  };
  const phase=slot>=1140?"Noche":slot>=1020?"Atardecer":"Día";
  $("light-phase").textContent=phase;
  const stage=$("city").parentElement;
  stage.style.background="linear-gradient("+sceneLighting.top+","+sceneLighting.base+")";
}
function shade(hex, factor=1) {
  const tint=Math.round(factor*32), key=hex+":"+tint;
  if (!litPalette.has(key)) {
    const {ambient,night,warm}=sceneLighting, f=tint/32;
    const [r,g,b]=rgbOf(hex);
    litPalette.set(key,cssRGB([r*f*ambient*(1+warm*.45),g*f*ambient*(1+warm*.08)+night*7,b*f*(ambient+night*.16)*(1-warm*.18)+night*13]));
  }
  return litPalette.get(key);
}
function faceLight(nx,ny) {
  const {sx,sy,night}=sceneLighting;
  return .64+.31*Math.max(0,-nx*sx-ny*sy)+night*.12;
}
function bevel(ctx,x,y,length,width,z0,z1,angle,col,taper=.76) {
  const a=length/2,b=width/2, inset=Math.min(a,b)*.33, c=Math.cos(angle), s=Math.sin(angle);
  const outline=[[a,-b+inset],[a,b-inset],[a-inset,b],[-a+inset,b],[-a,b-inset],[-a,-b+inset],[-a+inset,-b],[a-inset,-b]];
  const ring=(z,f)=>outline.map(([u,v])=>[x+(u*c-v*s)*f,y+(u*s+v*c)*f,z]);
  const low=ring(z0,1), high=ring(z1,taper);
  for(let i=0;i<low.length;i++){
    const j=(i+1)%low.length, [u,v]=low[i],nx=low[j][1]-v,ny=u-low[j][0], d=Math.hypot(nx,ny);
    if(view.faces(nx,ny,u,v) || camera.mode==="2d")surface(ctx,[low[i],low[j],high[j],high[i]],shade(col,faceLight(nx/d,ny/d)));
  }
  surface(ctx,high,shade(col,1.13),"rgba(8,18,28,.36)");
}
const tile = (x,y,w,h,z) => [[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
function prism(ctx, x, y, length, width, z0, z1, angle, col, floors = 0) {
  const c = Math.cos(angle), s = Math.sin(angle), a = length/2, b = width/2;
  const corners = [[a,-b],[a,b],[-a,b],[-a,-b]].map(([u,v]) => [x+u*c-v*s,y+u*s+v*c]);
  const normals = [[c,s],[-s,c],[-c,-s],[s,-c]], edge = "rgba(5,12,20,.38)";
  for (let i=0;i<4;i++) {
    const [nx,ny] = normals[i], [ax,ay] = corners[i], [bx,by] = corners[(i+1)%4];
    if (!view.faces(nx,ny,ax,ay)) continue;
    surface(ctx,[[ax,ay,z0],[bx,by,z0],[bx,by,z1],[ax,ay,z1]],shade(col,faceLight(nx,ny)),edge);
    for (let f=0;f<floors;f++) {
      const h = z0+(z1-z0)*(f+.45)/floors, count=Math.hypot(bx-ax,by-ay)>31?3:2;
      const window = (t,z) => [lerp(ax,bx,t),lerp(ay,by,t),z];
      for(let panel=0;panel<count;panel++){
        const left=(panel+.16)/count, right=(panel+.84)/count, size=Math.min(4.1,(z1-z0)/floors*.48);
        const lit=((Math.abs((x*11+y*17)|0)+i*7+f*3+panel*5)%11)<7;
        const glass=lit&&sceneLighting.night>.03?"rgba(255,202,122,"+(.18+.71*sceneLighting.night)+")":shade("#426780",.61);
        surface(ctx,[window(left,h),window(right,h),window(right,h+size),window(left,h+size)],glass,"#10223666");
      }
    }
  }
  surface(ctx,corners.map(([a,b])=>[a,b,z1]),shade(col,1.14),edge);
}
