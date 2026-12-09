"use strict";
// [B9] Calles, manzanas, edificios y mobiliario.
const ground = [], scenery = [], vehicles = [], buildings = [], lamps = [];
const patch = (x,y,w,h,color,z=.15) => ground.push({points:tile(x,y,w,h,z),color});
const block = (x,y,paint) => scenery.push({x,y,paint});
function building(x,y,w,h,z,paint) {
  buildings.push({min:[x-w/2,y-h/2,0],max:[x+w/2,y+h/2,z]});
  block(x,y,paint);
}
function hidesVehicle({x,y}) {
  const p = [x,y,7], {direction,limit} = view.sight(p);
  return buildings.some(({min,max})=>{
    let lo=1e-7, hi=limit;
    for (let i=0;i<3;i++) {
      if (Math.abs(direction[i])<1e-8) {
        if (p[i]<min[i] || p[i]>max[i]) return false;
        continue;
      }
      const a=(min[i]-p[i])/direction[i], b=(max[i]-p[i])/direction[i];
      lo=Math.max(lo,Math.min(a,b)); hi=Math.min(hi,Math.max(a,b));
      if (lo>=hi) return false;
    }
    return true;
  });
}
function tree(ctx,x,y) {
  prism(ctx,x,y,3,3,0,12,0,"#897057");
  bevel(ctx,x,y,18,17,8,20,Math.PI/7,"#32775b",.89);
  bevel(ctx,x-1,y+1,14,13,17,27,Math.PI/7,"#5aab7c",.43);
}
function pool(ctx,x,y,radius,color) {
  const points=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6;
    return [x+radius*Math.cos(a),y+radius*Math.sin(a),.22];
  });
  surface(ctx,points,color);
}
function streetLamp(ctx,x,y) {
  prism(ctx,x,y,1.7,1.7,0,16,0,"#7189a0");
  prism(ctx,x,y,6,2.7,15,17,0,"#60778b");
  const p=view.point([x,y,17]);
  if (sceneLighting.night>.02 && p) lampGlow(ctx,p,1.4,sceneLighting.night,"#ffe5a0");
}
function lampGlow(ctx,[x,y],size,power,color) {
  if (x<0||x>sceneWidth||y<0||y>WH)return;
  const glow=ctx.createRadialGradient(x,y,0,x,y,size*4.8);
  glow.addColorStop(0,color);glow.addColorStop(1,"transparent");
  ctx.save();ctx.globalAlpha=clamp(power*.42,0,1);ctx.fillStyle=glow;
  ctx.fillRect(x-size*5,y-size*5,size*10,size*10);ctx.restore();
  ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function buildingShadow(ctx,{min,max}) {
  const {sx,sy,ambient,night}=sceneLighting, spread=lerp(.72,.26,ambient)*(1-night*.74);
  const dx=sx*max[2]*spread,dy=sy*max[2]*spread, z=.24;
  const [u,v]=dx<0?[max[0],min[0]]:[min[0],max[0]];
  const [a,b]=dy<0?[max[1],min[1]]:[min[1],max[1]];
  const swept=[[u,a],[v,a],[v+dx,a+dy],[v+dx,b+dy],[u+dx,b+dy],[u,b]];
  surface(ctx,swept.map(([x,y])=>[clamp(x,-pad,pad),clamp(y,-pad,pad),z]),"rgba(6,15,31,"+(.32-night*.11)+")");
}
function vehicleShadow(ctx,x,y,heading,length,width) {
  const c=Math.cos(heading),s=Math.sin(heading), {sx,sy,night}=sceneLighting;
  const points=Array.from({length:8},(_,i)=>{
    const angle=i*Math.PI/4, u=Math.cos(angle)*length*.61, v=Math.sin(angle)*width*.66;
    return [x+u*c-v*s+sx*(1-night)*1.8,y+u*s+v*c+sy*(1-night)*1.8,.27];
  });
  surface(ctx,points,"rgba(5,12,23,.46)");
}
function buildCity() {
  const random = rng(912);
  patch(-pad,-pad,2*pad,2*pad,"#2b3b4b",0);
  for (const a of axis) {
    patch(a-12,-pad,24,2*pad,"#354256");
    patch(-pad,a-12,2*pad,24,"#354256");
    for (const side of [-10.6,10.6]) for (let i=0;i<axis.length-1;i++) {
      const start=axis[i]+14, length=axis[i+1]-start-14;
      patch(a+side,start,.48,length,"#687888",.216);
      patch(start,a+side,length,.48,"#687888",.216);
    }
    for (let t=-pad+8;t<pad-8;t+=22) if (axis.every(b=>Math.abs(t-b)>14)) {
      patch(a-.6,t,1.2,8,"#958f79",.21); patch(t,a-.6,8,1.2,"#958f79",.21);
    }
  }
  const [hubX,hubY] = worldPoint(HUB);
  for (const [dx,dy,heading] of parking) {
    const vertical=Math.abs(Math.sin(heading))>.5, w=vertical?8:18,h=vertical?18:8;
    patch(hubX+dx-w/2,hubY+dy-h/2,w,h,"#63778b",.23);
    patch(hubX+dx-w/2+1,hubY+dy-h/2+1,w-2,h-2,"#354256",.24);
  }
  for (const [id] of SIGNALS) {
    const [x,y] = worldPoint(id);
    for (const offset of [-12,9]) for (let stripe=-8;stripe<=8;stripe+=4) {
      patch(x+offset,y+stripe,3,1.9,"#c1c6c6",.22); patch(x+stripe,y+offset,1.9,3,"#c1c6c6",.22);
    }
  }
  for (let j=0;j<axis.length-1;j++) for (let i=0;i<axis.length-1;i++) {
    const l=axis[i]+13,t=axis[j]+13,w=axis[i+1]-l-13,h=axis[j+1]-t-13;
    const x=l+w/2,y=t+h/2, kind=i===1&&j===1?0:(i*3+j*7)%8;
    patch(l,t,w,h,"#647587");
    patch(l+3,t+3,w-6,h-6,kind===2?"#315a4a":kind===0?"#646b73":"#44546a",.2);
    const lampX=l-2, lampY=t+17;
    lamps.push([lampX,lampY]);block(lampX,lampY,g=>streetLamp(g,lampX,lampY));
    if (kind===0 || kind===2) {
      if (kind===0) block(x,y,g=>{
        bevel(g,x,y,31,31,.3,3,Math.PI/4,"#aab9ba",.9);
        bevel(g,x,y,24,24,3,4,Math.PI/4,"#37adca",.92);
        bevel(g,x,y,7,7,4,9,0,"#a1e4e7",.38);
      });
      for (const u of [-.31,.31]) for (const v of [-.31,.31]) {
        const a=x+w*u,b=y+h*v;
        if (i===1&&j===1&&u>0&&v>0) continue;
        block(a,b,g=>tree(g,a,b));
      }
    } else if (kind===4) {
      building(x,y,w*.76,h*.63,26,g=>{
        prism(g,x,y,w*.72,h*.55,.3,18,0,"#9f806c",1);
        bevel(g,x,y,w*.76,h*.62,18,24,0,"#e4b16c",.85);
        prism(g,x,y,w*.23,h*.15,24,26,0,"#708b9d");
        for (const offset of [-.23,-.11,.01,.13,.25]) bevel(g,x+w*offset,y+h*.3,w*.115,h*.16,10,13,0,offset<0?"#cf785b":"#f1be88",.94);
      });
    } else {
      for (const u of [-.23,.23]) for (const v of [-.23,.23]) {
        const a=x+w*u,b=y+h*v, low=kind===1||kind===5;
        const z=(low?12:28)+random()*(low?14:45), col=["#8ea2b5","#a58fa0","#718ca7","#a7afb7","#86a38e"][Math.floor(random()*5)];
        building(a,b,w*(low?.40:.37),h*(low?.40:.36),z+7,g=>{
          const bw=w*.37,bh=h*.36;
          prism(g,a,b,bw,bh,.3,z,0,col,Math.max(1,Math.floor(z/11)));
          if (low) {
            bevel(g,a,b,bw+2,bh+2,z,z+7,0,"#b36f58",.57);
            prism(g,a+bw*.17,b-bh*.1,4,4,z+5,z+9,0,"#8c8d9b");
          } else {
            prism(g,a,b,bw+1,bh+1,z,z+1.5,0,"#91a3b1");
            if (kind===3 || kind===6) {
              for (const offset of [-.23,.01]) {
                const sx=a+bw*offset,sy=b+bh*.12;
                prism(g,sx,sy,bw*.19,bh*.42,z+1.5,z+3,0,"#304c70");
                surface(g,tile(sx-bw*.085,sy-.27,bw*.17,.54,z+3.02),shade("#77a3bc",1.02));
              }
            } else {
              bevel(g,a-bw*.14,b+bh*.08,bw*.34,bh*.35,z+1.5,z+6,0,"#68899c",.88);
            }
            prism(g,a+bw*.24,b-bh*.2,bw*.25,bh*.22,z+1.5,z+3.5,0,"#577488");
          }
        });
      }
    }
  }
  const [x,y] = worldPoint(HUB);
  building(x-26,y-24,33,27,24,g=>{
    prism(g,x-26,y-24,30,25,.3,17,0,"#29866e",2);
    bevel(g,x-26,y-24,33,27,17,23,0,"#4cb88d",.79);
    prism(g,x-26,y-24,15,11,23,25,0,"#3b9074");
    prism(g,x-26,y-24,8,5,25,26.5,0,"#e1ce92");
    for(const offset of [-9,0,9]) prism(g,x-26+offset,y-10,8,4,8,10,0,offset?"#d9bd79":"#318266");
  });
  for (const [a,b,c,d] of [[0,0,19,19],[0,4,16,16],[4,0,12,19],[4,4,12,12],[8,8,16,16],[0,8,8,19],[12,4,19,12]]) {
    const loop = [];
    for(let x=a;x<c;x++) loop.push(cell(x,b));
    for(let y=b;y<d;y++) loop.push(cell(c,y));
    for(let x=c;x>a;x--) loop.push(cell(x,d));
    for(let y=d;y>b;y--) loop.push(cell(a,y));
    for (const path of [loop,loop.slice().reverse()]) {
      for (let i=0;i<4;i++) {
        const start = (i+.45*random())*path.length/4;
        vehicles.push({path,start,
          size:i===3?20:15,kind:i===3?"van":i===2?"taxi":"sedan",
          color:["#b4c5d8","#dca66f","#d17e85","#879fca","#91b7a0"][Math.floor(random()*5)]});
      }
    }
  }
}
