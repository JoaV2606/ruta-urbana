"use strict";
// Las reservas son compartidas por los repartidores y el tráfico de fondo.
const MOTION_STEPS=8, TRAFFIC_CELL=30, MOTION_PAD=.18;
const bikeShape={length:8.35,width:3.24};
const bikeSegments=new Map();
function footprint(x,y,heading,length,width) {
  const c=Math.cos(heading),s=Math.sin(heading),dx=Math.abs(c)*length+Math.abs(s)*width,dy=Math.abs(s)*length+Math.abs(c)*width;
  return {x,y,heading,c,s,length,width,minX:x-dx,maxX:x+dx,minY:y-dy,maxY:y+dy};
}
function boundsMeet(a,b) {
  return a.minX<b.maxX&&b.minX<a.maxX&&a.minY<b.maxY&&b.minY<a.maxY;
}
function separatedOn(a,b,dx,dy) {
  const along=Math.abs(a.c*b.c+a.s*b.s), across=Math.abs(a.c*b.s-a.s*b.c);
  return Math.abs(dx*a.c+dy*a.s)>=a.length+b.length*along+b.width*across ||
    Math.abs(dy*a.c-dx*a.s)>=a.width+b.length*across+b.width*along;
}
function footprintsMeet(a,b) {
  if(!boundsMeet(a,b))return false;
  const dx=b.x-a.x,dy=b.y-a.y;
  return !separatedOn(a,b,dx,dy)&&!separatedOn(b,a,dx,dy);
}
function motionSegment(a,b,from,to,duration,shape,isRider) {
  const count=duration*MOTION_STEPS, points=[], sweeps=[];
  for(let i=0;i<=count;i++){
    const f=i/count,r=isRider?clamp(f*1.55,0,1):f;
    const [x,y]=curvePoint(a,b,from,to,f), heading=i===count?to:turn(from,to,isRider?r*r*(3-2*r):r);
    points.push({x,y,heading});
  }
  // La envolvente contiene ambos extremos y la rotación entre muestras.
  for(let i=0;i<count;i++){
    const a=points[i],b=points[i+1], heading=turn(a.heading,b.heading,.5),c=Math.cos(heading),s=Math.sin(heading);
    const rotation=Math.abs(Math.sin(a.heading-heading)), dx=(b.x-a.x)/2,dy=(b.y-a.y)/2;
    const length=shape.length+shape.width*rotation+Math.abs(c*dx+s*dy)+MOTION_PAD;
    const width=shape.width+shape.length*rotation+Math.abs(c*dy-s*dx)+MOTION_PAD;
    sweeps.push(footprint((a.x+b.x)/2,(a.y+b.y)/2,heading,length,width));
  }
  const bounds=sweeps.reduce((a,b)=>({minX:Math.min(a.minX,b.minX),maxX:Math.max(a.maxX,b.maxX),
    minY:Math.min(a.minY,b.minY),maxY:Math.max(a.maxY,b.maxY)}));
  const last=points.at(-1);
  return {points,sweeps,bounds,held:footprint(last.x,last.y,last.heading,shape.length+MOTION_PAD,shape.width+MOTION_PAD)};
}
function riderSegment(r,next,heading,duration) {
  const key=[r.id,r.at,next,r.heading,duration].join("/");
  if (!bikeSegments.has(key)) bikeSegments.set(key,motionSegment(
    streetPoint(r.at,r.heading,r.id),streetPoint(next,heading,r.id),r.heading,heading,duration,bikeShape,true));
  return bikeSegments.get(key);
}
const roadHeading=(from,to)=>Math.atan2((to/SIZE|0)-(from/SIZE|0),to%SIZE-from%SIZE);
function startRiderMotion(s,r,next,crowd){
  const heading=next===HUB?parking[r.id][2]:roadHeading(r.at,next),fromHeading=r.heading;
  const duration=minutes(crowd[ZONE[next]]),segment=riderSegment(r,next,heading,duration);
  if(!reserveMotion(s,r,{from:r.at,to:next,fromHeading,start:s.t,end:s.t+duration,segment}))return false;
  r.heading=heading;
  return true;
}
function detourNeighbors(at,goal,previous){
  const distances=DIST_TO.get(goal);
  const cost=id=>distances[id]+(id===previous?3:0);
  return LINKS[at].slice().sort((a,b)=>cost(a)-cost(b));
}
function travelPose(actor,t) {
  const m=actor.moving;
  if(!m)return actor.held;
  const points=m.segment.points,n=points.length-1,progress=clamp((t-m.start)*MOTION_STEPS,0,n),i=Math.floor(progress);
  if(i===n)return points[n];
  const a=points[i],b=points[i+1],f=progress-i;
  return {x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f),heading:turn(a.heading,b.heading,f)};
}
function eachBucket(b,f) {
  const x0=Math.floor(b.minX/TRAFFIC_CELL), x1=Math.floor(b.maxX/TRAFFIC_CELL);
  const y0=Math.floor(b.minY/TRAFFIC_CELL), y1=Math.floor(b.maxY/TRAFFIC_CELL);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)f(y*64+x);
}
function registerTraffic(s,actor,area) {
  for(const key of actor.buckets)s.trafficGrid.get(key).delete(actor);
  actor.buckets.length=0;
  eachBucket(area,key=>{
    if(!s.trafficGrid.has(key))s.trafficGrid.set(key,new Set());
    s.trafficGrid.get(key).add(actor);actor.buckets.push(key);
  });
}
function reserveMotion(s,actor,proposal) {
  const {segment,start,end}=proposal, nearby=new Set();
  eachBucket(segment.bounds,k=>{for(const other of s.trafficGrid.get(k)||[])if(other!==actor)nearby.add(other);});
  for(const other of nearby){
    const moving=other.moving;
    if(!boundsMeet(segment.bounds,moving?moving.segment.bounds:other.held))continue;
    const offset=moving?(start-moving.start)*MOTION_STEPS:0;
    for(let i=0;i<segment.sweeps.length;i++){
      const theirs=moving?(moving.segment.sweeps[i+offset]||moving.segment.held):other.held;
      if(footprintsMeet(segment.sweeps[i],theirs)) return false;
    }
    const finalOffset=moving?(end-moving.start)*MOTION_STEPS:0;
    if(moving) for(let i=finalOffset;i<moving.segment.sweeps.length;i++){
      if(footprintsMeet(segment.held,moving.segment.sweeps[i]))return false;
    }
  }
  actor.moving=proposal;registerTraffic(s,actor,segment.bounds);return true;
}
function spawnTraffic() {
  const occupied=parking.map(([, , heading],i)=>footprint(...streetPoint(HUB,heading,i),heading,bikeShape.length+MOTION_PAD,bikeShape.width+MOTION_PAD));
  for (const v of vehicles) {
    v.shape={length:v.size/2,width:(v.kind==="van"?9.5:8.6)/2};
    const n=v.path.length;
    for(let i=0;i<n;i++){
      const cursor=(Math.floor(v.start)+i)%n, at=v.path[cursor], shape=v.shape, previous=v.path[(cursor+n-1)%n];
      const heading=roadHeading(previous,at);
      const held=footprint(...carPoint(at,heading),heading,shape.length+MOTION_PAD,shape.width+MOTION_PAD);
      if(occupied.some(other=>footprintsMeet(held,other)))continue;
      v.spawn={at,held,previous,cursor:(cursor+1)%n};occupied.push(held);break;
    }
  }
}
function initializeTraffic(s) {
  s.cars=vehicles.filter(v=>v.spawn).map(v=>({v,...v.spawn,moving:null,buckets:[],blocked:0}));
  s.actors=[...s.riders,...s.cars];s.trafficGrid=new Map();
  for(const r of s.riders){
    r.held=footprint(...streetPoint(HUB,r.heading,r.id),r.heading,bikeShape.length+MOTION_PAD,bikeShape.width+MOTION_PAD);
    r.buckets=[];
  }
  for(const actor of s.actors)registerTraffic(s,actor,actor.held);
}
function settleTraffic(s) {
  for(const actor of s.actors){
    const m=actor.moving;
    if(!m || s.t<m.end)continue;
    actor.previous=actor.at;actor.at=m.to;actor.held=m.segment.held;actor.moving=null;
    if(actor.v && actor.at===actor.v.path[actor.cursor])actor.cursor=(actor.cursor+1)%actor.v.path.length;
    registerTraffic(s,actor,actor.held);
  }
}
const carSegments=new Map();
function carPoint(id,heading){
  const [x,y]=worldPoint(id);
  return [x+6.35*Math.sin(heading),y-6.35*Math.cos(heading)];
}
function startCarMotion(s,car,next,crowd){
  if(!canDepart(car.at,next,s.t))return false;
  const from=car.held.heading,to=roadHeading(car.at,next), duration=Math.ceil(1/(.54-crowd[ZONE[next]]*.24));
  const key=[car.v.size,car.at,from,next,duration].join("/");
  if(!carSegments.has(key))carSegments.set(key,motionSegment(
    [car.held.x,car.held.y],carPoint(next,to),from,to,duration,car.v.shape,false));
  return reserveMotion(s,car,{to:next,start:s.t,end:s.t+duration,segment:carSegments.get(key)});
}
function advanceTraffic(s) {
  const crowd=observed(s);
  for(let i=0;i<s.cars.length;i++){
    const car=s.cars[(s.t+i)%s.cars.length], {v,at}=car;
    if(car.moving)continue;
    const goal=v.path[car.cursor];
    let neighbors;
    const next=LINKS[at].includes(goal)?goal:(neighbors=detourNeighbors(at,goal,car.previous))[0];
    if(startCarMotion(s,car,next,crowd)){car.blocked=0;continue;}
    if(++car.blocked<3)continue;
    neighbors??=detourNeighbors(at,goal,car.previous);
    if(neighbors.some(id=>id!==next&&startCarMotion(s,car,id,crowd)))car.blocked=0;
  }
}
