"use strict";
// ===== [B9] ESCENA 2.5D · CÁMARA, CIUDAD Y ENTIDADES =====
const WW = 1000, WH = 620, SCL = .86, ZK = .9, TILE = 28, HALF = (SIZE - 1) * TILE / 2;
const iso = (x, y, z) => [WW / 2 + (x - y) * .866 * SCL, WH / 2 + 16 + (x + y) * .5 * SCL - z * ZK];
const worldPoint = id => xy(id).map(v => v * TILE - HALF);
const axis = AVENUES.map(v => v * TILE - HALF), pad = HALF + 14, NEAR = 5;
const camera = {mode:"iso", yaw:0, pitch:.7, zoom:1, x:0, y:0, pilot:0};
let view, drag, lastAlpha = 0, sceneWidth = WW;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const lerp = (a,b,t) => a+(b-a)*t;
const riderLabels = [[-23,-6],[-23,-29],[23,-29],[23,-6]];
const parking = [[-21,15.5,0],[15.5,20,-Math.PI/2],[32,-15.5,Math.PI],[15.5,-26,Math.PI/2]];
const turn = (from,to,t) => from + Math.atan2(Math.sin(to-from),Math.cos(to-from))*t;
function streetPoint(id, heading, i) {
  const [x,y] = worldPoint(id);
  if (id === HUB) return [x+parking[i][0],y+parking[i][1]];
  const lane = 4.9+i*.65;
  return [x+Math.sin(heading)*lane,y-Math.cos(heading)*lane];
}
function curvePoint([x,y], [a,b], from, to, t) {
  const d = Math.hypot(a-x,b-y)*.24, u = 1-t;
  return [
    x*u*u*u + (x+Math.cos(from)*d)*3*u*u*t + (a-Math.cos(to)*d)*3*u*t*t + a*t*t*t,
    y*u*u*u + (y+Math.sin(from)*d)*3*u*u*t + (b-Math.sin(to)*d)*3*u*t*t + b*t*t*t
  ];
}
function pose(r,t) {
  return travelPose(r,t);
}
function makeView(riders) {
  const {mode, yaw, pitch, zoom} = camera, cx = sceneWidth/2 + camera.x, cy = WH/2 + camera.y - (mode==="3d"?86:0);
  if (mode === "2d") return {
    point: ([x,y]) => [cx+x*.88*zoom,cy+y*.88*zoom],
    depth: () => 0, faces: () => false
  };
  if (mode === "iso") {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return {
      point: ([x,y,z]) => {
        const [a,b] = iso(x*c+y*s,-x*s+y*c,z);
        return [cx+(a-WW/2)*zoom,cy+(b-WH/2)*zoom];
      },
      depth: (x,y) => -(x*c+y*s-x*s+y*c),
      sight: () => ({direction:[c-s,c+s,SCL/ZK],limit:Infinity}),
      faces: (nx,ny) => nx*(c-s)+ny*(c+s) > .001
    };
  }
  const driver = riders[camera.pilot];
  const heading = mode === "pov" ? driver.heading : yaw+5*Math.PI/4;
  const tilt = mode === "pov" ? -.08 : -pitch;
  const hx = Math.cos(heading), hy = Math.sin(heading), cp = Math.cos(tilt), sp = Math.sin(tilt);
  const f = [hx*cp,hy*cp,sp], right = [-hy,hx,0], up = [-hx*sp,-hy*sp,cp];
  const eye = mode === "pov" ? [driver.x+hx*3.5,driver.y+hy*3.5,14] : f.map(v => -v*820);
  const focal = (mode === "pov" ? Math.min(528,sceneWidth*.76) : 765) * zoom;
  const toView = ([x,y,z]) => {
    const p = [x-eye[0],y-eye[1],z-eye[2]];
    return [dot(p,right),dot(p,up),dot(p,f)];
  };
  const screen = ([x,y,z]) => [cx+focal*x/z,cy-focal*y/z];
  return {toView, screen, point:p => {
    const q = toView(p);
    return q[2] >= NEAR ? screen(q) : null;
  }, depth:(x,y) => toView([x,y,0])[2],
    sight: p => ({direction:eye.map((n,i)=>n-p[i]),limit:1}),
    faces:(nx,ny,x,y) => (eye[0]-x)*nx+(eye[1]-y)*ny > .001};
}

function cameraControls() {
  const canvas = $("city"), buttons = [...document.querySelectorAll("[data-view]")];
  const render = () => drawCity(live,lastAlpha);
  function resetCamera() {
    Object.assign(camera,{yaw:0,pitch:.7,zoom:1,x:0,y:0});
    render();
  }
  function changeZoom(factor) {
    camera.zoom = clamp(camera.zoom*factor,.55,3.2);
    render();
  }
  function selectMode(mode) {
    camera.mode = mode;
    canvas.dataset.view = mode;
    buttons.forEach(b => b.setAttribute("aria-pressed",String(b.dataset.view===mode)));
    $("pilot-field").hidden = mode!=="pov";
    $("tracking-field").hidden = mode==="pov" || mode==="2d";
    $("camera-help").textContent = mode==="2d" ? "Arrastra o usa las flechas para desplazar el mapa. Rueda o +/− para zoom." :
      mode==="pov" ? "La cámara sigue el rumbo y los giros de la moto. Rueda o +/− para zoom." :
      "Arrastra o usa las flechas para girar. Con Mayús desplazas el mapa. Rueda o +/− para zoom.";
    refreshDispatch();
    resetCamera();
  }
  function moveCamera(dx,dy,pan) {
    if (camera.mode==="pov") return;
    if (camera.mode==="2d" || pan) { camera.x += dx; camera.y += dy; }
    else {
      camera.yaw = (camera.yaw+dx*.009)%(2*Math.PI);
      if (camera.mode==="3d") camera.pitch = clamp(camera.pitch-dy*.007,.2,1.35);
    }
    render();
  }
  buttons.forEach(b => b.onclick = () => selectMode(b.dataset.view));
  $("pilot").onchange = e => selectRider(Number(e.target.value));
  $("track-cars").onchange = render;
  $("lighting").onchange = e => {lightingMode=e.target.value;lightingKey=undefined;render();};
  $("zoom-in").onclick = () => changeZoom(1.2);
  $("zoom-out").onclick = () => changeZoom(1/1.2);
  $("camera-reset").onclick = resetCamera;
  canvas.addEventListener("wheel",e => { e.preventDefault(); changeZoom(Math.exp(-clamp(e.deltaY,-250,250)*.002)); },{passive:false});
  canvas.addEventListener("contextmenu",e => e.preventDefault());
  canvas.addEventListener("pointerdown",e => {
    if (camera.mode==="pov" || drag || (e.button!==0 && e.button!==2)) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.button===2};
  });
  canvas.addEventListener("pointermove",e => {
    if (!drag || drag.id!==e.pointerId) return;
    const scale = WW/canvas.getBoundingClientRect().width;
    moveCamera((e.clientX-drag.x)*scale,(e.clientY-drag.y)*scale,drag.pan||e.shiftKey);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  canvas.addEventListener("lostpointercapture",e => { if (drag?.id===e.pointerId) drag = null; });
  canvas.addEventListener("keydown",e => {
    const directions = {ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,-18],ArrowDown:[0,18]};
    if (directions[e.key] && camera.mode!=="pov") moveCamera(...directions[e.key],e.shiftKey);
    else if (e.key==="+" || e.key==="=") changeZoom(1.2);
    else if (e.key==="-" || e.key==="−") changeZoom(1/1.2);
    else if (e.key==="Home") resetCamera();
    else return;
    e.preventDefault();
  });
  selectMode("iso");
}
