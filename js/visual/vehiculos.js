"use strict";
// [B9] Modelos de vehículos y semáforos.
const vehiclePoint = (x,y,a,u,v) => [x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)];
function vehicleLights(ctx,x,y,angle,length,track,z){
  const {night}=sceneLighting;
  for(const side of track?[track,-track]:[0]){
    for(const [u,color] of [[length*.48,"#fff0c2"],[-length*.48,"#ff726e"]]){
      const p=view.point([...vehiclePoint(x,y,angle,u,side),z]);
      if(p) lampGlow(ctx,p,track? .67 : .91,night,color);
    }
  }
}
function car(ctx,x,y,angle,v) {
  const van=v.kind==="van", width=van?9.5:8.6, col=v.kind==="taxi"?"#e9b45a":v.color;
  const detail=camera.mode==="pov"||camera.zoom>1.22;
  if(detail) for(const u of [-v.size*.31,v.size*.31])for(const side of [-width*.43,width*.43]){
    const p=vehiclePoint(x,y,angle,u,side);
    prism(ctx,...p,3.6,1.5,.15,3.6,angle,"#141b28");
  }
  bevel(ctx,x,y,v.size,width,1.3,4.8,angle,col,.95);
  const cabin=vehiclePoint(x,y,angle,-v.size*.045,0);
  bevel(ctx,...cabin,v.size*(van?.75:.57),width*.82,4.8,van?9.3:7.8,angle,"#4e7390",van?.93:.73);
  prism(ctx,...cabin,v.size*(van?.66:.38),width*.63,van?9.2:7.6,van?10.1:8.3,angle,col);
  if (v.kind==="taxi") prism(ctx,...cabin,3.2,3.8,8.1,9.2,angle,"#fff0ba");
  if (detail) {
    for (const side of [-width*.29,width*.29]) {
      prism(ctx,...vehiclePoint(x,y,angle,v.size*.46,side),1.3,1.8,3.2,4.3,angle,"#e4eef2");
      prism(ctx,...vehiclePoint(x,y,angle,-v.size*.46,side),1.3,1.8,3.2,4.3,angle,"#bc535f");
    }
  }
  if (sceneLighting.night>.04) vehicleLights(ctx,x,y,angle,v.size,width*.36,3.45);
}
function bike(ctx,x,y,angle,col,carrying) {
  const end=(u,v=0)=>vehiclePoint(x,y,angle,u,v);
  for(const u of [-5.7,5.9]){
    bevel(ctx,...end(u),4.7,2.6,.2,4.4,angle,"#141c28",.84);
    const hub=end(u,0);
    prism(ctx,...hub,1.8,2.8,1.6,2.8,angle,"#687c8d");
  }
  bevel(ctx,x,y,13.8,4.3,3.1,6.1,angle,col,.88);
  bevel(ctx,...end(2),6.1,5.1,5.8,8.4,angle,col,.72);
  prism(ctx,...end(-1.5),5.3,3.8,6.2,7.7,angle,"#182534");
  prism(ctx,...end(4.5),1.2,6.4,8.2,9.3,angle,"#38495b");
  bevel(ctx,...end(.7),4.1,4.5,7.3,12.6,angle,"#476786",.76);
  bevel(ctx,...end(1.7),3.7,3.9,12.1,15.7,angle,"#d5e8f4",.64);
  if (carrying) {
    prism(ctx,...end(-5),5.7,5.5,6.9,12.2,angle,"#e5aa42");
    prism(ctx,...end(-5),5.5,1.2,12.1,12.5,angle,"#fff0be");
    if (camera.mode==="pov" || camera.zoom>1.22) {
      prism(ctx,...end(-5),1,5.3,12.1,12.55,angle,"#fff0be");
    }
  }
  if (sceneLighting.night>.04) vehicleLights(ctx,x,y,angle,15,0,4.8);
}
function signalHead(ctx,id,x,y,horizontal,t) {
  const state=signalColor(id,horizontal,t), color={green:"#4ade80",yellow:"#fbbf24",red:"#f87171"}[state];
  prism(ctx,x,y,1.3,1.3,.1,19,0,"#546479");
  prism(ctx,x,y,5,3,17,22,horizontal?0:Math.PI/2,"#172438");
  const p=view.point([x,y,camera.mode==="pov"?20:25]);
  if (!p) return;
  ctx.beginPath();ctx.arc(p[0],p[1],camera.mode==="pov"?clamp(150/view.depth(x,y),2.7,8):2.9,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#102036";ctx.lineWidth=.8;ctx.stroke();
}
