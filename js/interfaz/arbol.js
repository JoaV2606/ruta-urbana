"use strict";
// [B10] Diagrama interactivo y recorrido de las reglas.
const treeView={zoom:1,x:0,y:0,diagram:null,focus:null,pointer:null,example:true,trail:new Set(),steps:[],step:0};
function splitQuestion(node) {
  if (node.feature===2) return "¿Zona en "+node.zones.slice().sort((a,b)=>a-b).map(z=>"Z"+(z+1)).join(", ")+"?";
  if (node.feature===1) return "¿Día laborable?";
  return "¿Hora hasta "+timeOfDay(node.cut)+"?";
}
function layoutFullTree(root,limit) {
  const nodes=[];
  let leaves=0,maxLevel=0;
  function add(source,answer,parent=null) {
    const node={source,answer,parent,level:source.level,children:[]};
    nodes.push(node);maxLevel=Math.max(maxLevel,node.level);
    if(source.left&&source.level<limit){
      node.children=[add(source.left,"Sí",node),add(source.right,"No",node)];
      node.column=mean(node.children.map(child=>child.column));
    }else node.column=leaves++;
    return node;
  }
  const first=add(root,"");
  return {first,nodes,leaves,maxLevel};
}
function describeTreeNode(node) {
  const {source,children,answer}=node;
  const place=answer?"Nivel "+node.level+", respuesta anterior «"+answer+"».":"Punto de partida del árbol.";
  const rule=children.length?splitQuestion(source):"Resultado final. Se promedia la congestión de los casos que llegaron aquí.";
  $("tree-detail").textContent=place+" "+rule+" Se basa en "+source.n+" casos con una congestión media de "+fmt(source.value,3)+".";
}
const trafficBand=value=>value<1/3?0:value<2/3?1:2;
function readTreeExample() {
  const [hour,minutes]=($("example-hour").value || "18:00").split(":").map(Number);
  return [clamp(hour*60+minutes,START,START+DURATION),Number($("example-day").value),Number($("example-zone").value)];
}
function renderTreeExample() {
  const box=$("tree-answer"), list=$("tree-steps");
  treeView.trail.clear();
  box.hidden=!treeView.example;
  $("tree-clear").disabled=!treeView.example;
  if(!treeView.example)return;
  const values=readTreeExample();
  treeView.steps=[];
  let node=treeView.diagram.first;
  while(node.children.length){
    treeView.trail.add(node);
    const child=node.children[treeLeft(node.source,values)?0:1], {feature}=node.source;
    const observedValue=feature===0?timeOfDay(values[0]):feature===1?(values[1]?"Fin de semana":"Laborable"):"Z"+(values[2]+1);
    treeView.steps.push({node, question:splitQuestion(node.source), reply:"Tu caso: "+observedValue+". Respuesta: "+child.answer+"."});
    node=child;
  }
  treeView.trail.add(node);
  const value=node.source.value, index=trafficBand(value), band=["bajo","medio","alto"][index];
  treeView.steps.push({node, question:"El árbol llega a la estimación", reply:"La congestión promedio de estos "+node.source.n+" casos es "+fmt(value,3)+" de 1."});
  $("tree-result").textContent="Congestión estimada "+fmt(value,3)+" de 1 · Tráfico "+band;
  $("tree-meter").value=value;
  $("tree-meter").dataset.band=index;
  list.replaceChildren(...treeView.steps.slice(0,-1).map(({question,reply},i)=>{
    const entry=document.createElement("li"), button=document.createElement("button");
    button.type="button";button.textContent=question+" "+reply;
    button.onclick=()=>showTreeStep(i);
    entry.append(button);
    return entry;
  }));
  showTreeStep(0);
}

function showTreeStep(index) {
  const count=treeView.steps.length-1;
  index=clamp(index,0,count);
  const {node,question,reply}=treeView.steps[index];
  treeView.step=index;
  $("tree-step-count").textContent=index===count?"Resultado":"Pregunta "+(index+1)+" de "+count;
  $("tree-question").textContent=question;
  $("tree-reply").textContent=reply;
  $("tree-prev").disabled=index===0;
  $("tree-next").disabled=index===count;
  $("tree-next").textContent=index===count || index===count-1?"Ver estimación":"Siguiente pregunta";
  for (const [i,button] of Array.from($("tree-steps").querySelectorAll("button")).entries()) {
    button.setAttribute("aria-current",i===index?"step":"false");
  }
  treeView.focus=node;
  describeTreeNode(node);
  drawFullTree();
}
function drawFullTree() {
  if(!treeView.diagram)return;
  const {ctx,w,h}=chart("tree-visual"), {nodes,leaves,maxLevel}=treeView.diagram;
  const {zoom,x,y,trail}=treeView, height=Math.max(40,h-78);
  $("tree-visual").toggleAttribute("data-zoomed",zoom>1);
  const vertical=Math.sqrt(zoom);
  const fitWidth=clamp((w-32)*.88/Math.max(1,leaves),3.2,136), nodeWidth=clamp(fitWidth*zoom,3.2,136);
  const width=Math.max(32,w-fitWidth-24);
  const nodeHeight=nodeWidth<23?clamp(nodeWidth,4,12):clamp(height*vertical/Math.max(1,maxLevel)*.47,17,39);
  for(const n of nodes){
    const fraction=leaves>1?n.column/(leaves-1):.5;
    n.screenX=w/2+x+(fraction-.5)*width*zoom;
    n.screenY=h/2+y+(n.level/Math.max(maxLevel,1)-.5)*height*vertical;
  }
  const edgeColor=n=>n.answer==="Sí"?"#59c794":"#639ee2";
  ctx.save();ctx.lineWidth=1;
  for(const n of nodes){
    if(!n.parent)continue;
    const a=n.parent, top=a.screenY+nodeHeight/2,bottom=n.screenY-nodeHeight/2,middle=(top+bottom)/2;
    const highlighted=trail.has(n);
    ctx.globalAlpha=trail.size&&!highlighted?.5:1;
    ctx.strokeStyle=highlighted?"#ffd57d":edgeColor(n);ctx.lineWidth=highlighted?2.5:1;ctx.beginPath();ctx.moveTo(a.screenX,top);
    ctx.lineTo(a.screenX,middle);ctx.lineTo(n.screenX,middle);ctx.lineTo(n.screenX,bottom);ctx.stroke();
    if(nodeWidth>=34 && Math.abs(a.screenX-n.screenX)>=24 && bottom-top>=19){
      const labelX=(a.screenX+n.screenX)/2;
      ctx.fillStyle=highlighted?"#ffe2a3":edgeColor(n);ctx.textAlign="center";ctx.font="bold 11px 'Segoe UI', system-ui";
      ctx.fillText(n.answer,labelX,middle-4);
    }
  }
  ctx.textAlign="center";
  for(const n of nodes){
    const {screenX:px,screenY:py,children,source}=n;
    if(px< -75||px>w+75||py< -30||py>h+30)continue;
    ctx.beginPath();ctx.roundRect(px-nodeWidth/2,py-nodeHeight/2,nodeWidth,nodeHeight,Math.min(6,nodeWidth/3));
    const highlighted=trail.has(n), focused=n===treeView.focus;
    ctx.globalAlpha=trail.size&&!highlighted&&!focused?.67:1;
    ctx.fillStyle=highlighted?(children.length?"#44361f":"#514022"):children.length?"#183553":"#164332";ctx.fill();
    ctx.strokeStyle=focused?"#bdf5ff":highlighted?"#ffd57d":n.parent?edgeColor(n):"#9ccbf4";
    ctx.lineWidth=focused?3:highlighted?2:1;ctx.stroke();
    if(nodeWidth<26)continue;
    ctx.fillStyle="#f1f7ff";ctx.font="bold 11px 'Segoe UI', system-ui";
    const compact=children.length?(source.feature===0?"Hasta "+timeOfDay(source.cut):source.feature===1?"Día laborable":"Grupo de zonas"):fmt(source.value,3);
    ctx.fillText(compact,px,py+(nodeHeight>=30?-1:4),nodeWidth-5);
    if(nodeHeight>=30){
      ctx.fillStyle="#bfd0e4";ctx.font="10px 'Segoe UI', system-ui";
      ctx.fillText(source.n+" casos",px,py+13,nodeWidth-5);
    }
  }
  ctx.restore();
}
function fitTreeView() {
  Object.assign(treeView,{zoom:1,x:0,y:0});drawFullTree();
}
function renderTree() {
  const limit=Number($("tree-depth").value), diagram=layoutFullTree(modelLab.root,limit);
  treeView.diagram=diagram;treeView.focus=diagram.first;
  $("tree-context").textContent=diagram.nodes.length+" nodos · "+diagram.leaves+
    " hojas · profundidad visible "+diagram.maxLevel+". Las hojas muestran la congestión estimada.";
  describeTreeNode(diagram.first);renderTreeExample();fitTreeView();
  const totals=trafficImportance(modelLab.root,limit), sum=totals.reduce((a,b)=>a+b,0);
  $("feature-importance").replaceChildren(...FEATURES.map((label,i)=>{
    const row=document.createElement("div"), name=document.createElement("span"), meter=document.createElement("meter"), number=document.createElement("b");
    const value=sum?totals[i]/sum:0;
    row.className="feature-row";name.textContent=label;meter.min=0;meter.max=1;meter.value=value;
    meter.setAttribute("aria-label",label);number.textContent=fmt(100*value,1)+" %";row.append(name,meter,number);
    return row;
  }));
}
function setupTreeControls() {
  const canvas=$("tree-visual");
  for(let zone=0;zone<ZONES;zone++)$("example-zone").add(new Option("Z"+(zone+1),zone,zone===2,zone===2));
  $("tree-example").onsubmit=e=>{
    e.preventDefault();treeView.example=true;treeView.focus=treeView.diagram.first;
    describeTreeNode(treeView.focus);renderTreeExample();fitTreeView();
  };
  $("tree-clear").onclick=()=>{
    treeView.example=false;
    treeView.focus=treeView.diagram.first;
    describeTreeNode(treeView.focus);renderTreeExample();drawFullTree();
  };
  $("tree-prev").onclick=()=>showTreeStep(treeView.step-1);
  $("tree-next").onclick=()=>showTreeStep(treeView.step+1);
  function zoomTree(factor,anchorX=canvas.clientWidth/2,anchorY=canvas.clientHeight/2){
    const zoom=clamp(treeView.zoom*factor,1,36), ratio=zoom/treeView.zoom;
    const dx=anchorX-canvas.clientWidth/2,dy=anchorY-canvas.clientHeight/2;
    treeView.x=dx+(treeView.x-dx)*ratio;treeView.y=dy+(treeView.y-dy)*Math.sqrt(ratio);
    treeView.zoom=zoom;drawFullTree();
  }
  $("tree-in").onclick=()=>zoomTree(1.4);
  $("tree-out").onclick=()=>zoomTree(1/1.4);
  $("tree-fit").onclick=fitTreeView;
  $("tree-full").onclick=()=>{
    $("tree-depth").value=LAB_DEPTH;renderTree();renderLabCharts();
  };
  canvas.addEventListener("wheel",e=>{
    if(!e.ctrlKey&&!e.altKey)return;
    e.preventDefault();
    const box=canvas.getBoundingClientRect();
    zoomTree(e.deltaY<0?1.2:1/1.2,e.clientX-box.left,e.clientY-box.top);
  },{passive:false});
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0)return;
    treeView.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    const p=treeView.pointer;
    if(p?.id!==e.pointerId)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.distance+=Math.hypot(dx,dy);p.x=e.clientX;p.y=e.clientY;
    treeView.x+=dx;treeView.y+=dy;drawFullTree();
  });
  canvas.addEventListener("pointerup",e=>{
    if(treeView.pointer?.id!==e.pointerId || treeView.pointer.distance>6)return;
    const box=canvas.getBoundingClientRect(), x=e.clientX-box.left,y=e.clientY-box.top;
    let selected=null,best=36;
    for(const n of treeView.diagram.nodes){
      const distance=Math.hypot(n.screenX-x,n.screenY-y);
      if(distance<best){selected=n;best=distance;}
    }
    if(selected){treeView.focus=selected;describeTreeNode(selected);drawFullTree();}
  });
  canvas.addEventListener("lostpointercapture",()=>{treeView.pointer=null;});
  canvas.addEventListener("keydown",e=>{
    const p={ArrowLeft:[38,0],ArrowRight:[-38,0],ArrowUp:[0,38],ArrowDown:[0,-38]}[e.key];
    if(p){treeView.x+=p[0];treeView.y+=p[1];drawFullTree();}
    else if(e.key==="+"||e.key==="=")zoomTree(1.4);
    else if(e.key==="-")zoomTree(1/1.4);
    else if(e.key==="Home")fitTreeView();
    else return;
    e.preventDefault();
  });
}
