"use strict";
// [B10] Controles y métricas del laboratorio de modelos.
function drawErrorCurve(id,series,selected,best,caption) {
  const {ctx,w,h}=chart(id), n=series[0].values.length, x0=45, x1=w-14, y0=32, y1=h-36;
  if (x1<=x0) return;
  const points=series.flatMap(s=>s.values), lo=Math.min(...points)*.92, hi=Math.max(...points)*1.08;
  const sx=i=>x0+(x1-x0)*i/(n-1), sy=v=>y1-(y1-y0)*(v-lo)/(hi-lo||1);
  for (let j=0;j<=3;j++){
    const v=lo+(hi-lo)*j/3,y=sy(v);
    chartRule(ctx,x0,x1,y);ctx.fillStyle="#acbed4";ctx.textAlign="right";ctx.fillText(fmt(v,3),x0-6,y+3);
  }
  ctx.textAlign="left";
  series.forEach((s,i)=>{ctx.fillStyle=s.color;ctx.fillText(s.label,x0+i*100,15);});
  ctx.fillStyle="#acbed4";ctx.textAlign="center";
  for (const i of new Set([0,Math.floor(n/3),Math.floor(2*n/3),n-1])) ctx.fillText(String(i+1),sx(i),h-18);
  ctx.fillText(caption,(x0+x1)/2,h-3);
  ctx.beginPath();ctx.setLineDash([3,3]);ctx.strokeStyle="#f8d86e";ctx.moveTo(sx(best-1),y0);ctx.lineTo(sx(best-1),y1);ctx.stroke();ctx.setLineDash([]);
  for (const s of series) {
    ctx.beginPath();ctx.strokeStyle=s.color;ctx.lineWidth=2;
    s.values.forEach((v,i)=>{if(i)ctx.lineTo(sx(i),sy(v));else ctx.moveTo(sx(i),sy(v));});
    ctx.stroke();
    ctx.beginPath();ctx.fillStyle=s.color;ctx.arc(sx(selected-1),sy(s.values[selected-1]),4,0,Math.PI*2);ctx.fill();
  }
}
function renderLabCharts() {
  if (!modelLab) return;
  const {trainCurve,valCurve,knnCurve,bestDepth,bestK}=modelLab, depth=Number($("tree-depth").value), k=Number($("lab-k").value);
  $("depth-display").value=depth;$("lab-k-display").value=k;
  drawErrorCurve("tree-curve",[{values:trainCurve,label:"Entrenamiento",color:"#62d3ff"},{values:valCurve,label:"Validación",color:"#83e6a3"}],depth,bestDepth,"Profundidad máxima");
  drawErrorCurve("knn-curve",[{values:knnCurve,label:"Validación",color:"#a8a1ff"}],k,bestK,"Número de vecinos (k)");
  const d=depth-1, b=bestDepth-1;
  const overfit=depth>bestDepth && trainCurve[d]<trainCurve[b] && valCurve[d]>valCurve[b];
  const trend=Math.abs(valCurve.at(-1)-valCurve.at(-2))<.00001 ? " La curva de validación se estabiliza al final del rango." : "";
  $("tree-note").textContent="Con profundidad "+depth+", el error es "+fmt(trainCurve[d],3)+" al aprender y "+fmt(valCurve[d],3)+
    " al validar con otros datos. El menor error de validación se obtuvo con profundidad "+bestDepth+"."+
    (overfit?" Aquí el árbol mejora con los datos que vio al entrenar y empeora con los de validación.":trend);
  $("knn-note").textContent="Al promediar "+k+" vecinos, el error de validación es "+fmt(knnCurve[k-1],3)+". El menor error se obtuvo con "+bestK+" vecinos.";
}
function renderConfusion() {
  const knnSelected=$("matrix-model").value==="knn", {actual,treeTest,knnTest,bestDepth,bestK}=modelLab;
  const predicted=knnSelected?knnTest:treeTest;
  const counts=Array.from({length:3},()=>[0,0,0]);
  actual.forEach((value,i)=>counts[trafficBand(value)][trafficBand(predicted[i])]++);
  const names=["Baja","Media","Alta"];
  $("matrix-body").replaceChildren(...counts.map((entries,i)=>{
    const row=document.createElement("tr"), heading=document.createElement("th");
    heading.scope="row";heading.textContent=names[i];row.append(heading);
    entries.forEach((n,j)=>{
      const cell=document.createElement("td");cell.textContent=n;
      if (i===j) cell.dataset.diagonal="";
      row.append(cell);
    });
    return row;
  }));
  $("matrix-note").textContent=(knnSelected?"KNN con k = "+bestK:"Árbol con profundidad "+bestDepth)+
    " · "+actual.length.toLocaleString("es-PE")+" casos. La diagonal cuenta aciertos de banda.";
}
function setupModelLab() {
  modelLab=makeModelLab();
  const {counts,bestDepth,bestK,valCurve,knnCurve,actual,treeTest,knnTest}=modelLab;
  $("model-split").textContent="Datos sintéticos · "+counts.join(" / ")+" muestras · entrenamiento (días 0–20), validación (21–27) y prueba (28–34).";
  const comparisons=[
    ["Árbol · profundidad "+bestDepth,valCurve[bestDepth-1],mae(actual,treeTest)],
    ["KNN · k = "+bestK,knnCurve[bestK-1],mae(actual,knnTest)]
  ];
  $("model-compare").replaceChildren(...comparisons.map(([label,validation,testing])=>{
    const row=document.createElement("tr"), name=document.createElement("th");
    name.scope="row";name.textContent=label;row.append(name);
    for (const value of [validation,testing]) {const cell=document.createElement("td");cell.textContent=fmt(value,4);row.append(cell);}
    return row;
  }));
  const [a,b]=comparisons.map(row=>row[2]), margin=Math.abs(a-b);
  $("model-verdict").textContent="Ajustes elegidos en validación. "+(margin<.00005?"Los MAE de prueba coinciden al redondear.":"En prueba, "+(a<b?"Árbol":"KNN")+" obtiene un MAE menor por "+fmt(margin,4)+".");
  $("tree-depth").oninput=()=>{renderTree();renderLabCharts();};
  $("lab-k").oninput=renderLabCharts;
  $("matrix-model").onchange=renderConfusion;
  setupTreeControls();renderTree();renderLabCharts();renderConfusion();
}

function validate(p) {
  const ml = trainML(p);
  const treeCache=new Map(), {root,bestDepth}=modelLab;
  ml.tree=(day,minute)=>{
    const time=clamp(minute,START,1200), weekday=Number(WEEKEND(day)), key=time+1440*weekday;
    if(!treeCache.has(key))treeCache.set(key,Array.from({length:ZONES},(_,zone)=>treePredict(root,[time,weekday,zone],bestDepth)));
    return treeCache.get(key);
  };
  for (const day of [0,5]) for (let m=START;m<=1200;m+=10) ml.predict(day,m);
  const [flat, knnError, kmError] = ml.errors;
  $("validation").textContent = ml.n + " casos de validación · MAE (0–1): promedio por zona " + fmt(flat,3) +
    ", KNN " + fmt(knnError,3) + ", perfil K-Means " + fmt(kmError,3) + " · dispersión interna K-Means (SSE) " + fmt(ml.sse,3) + ".";
  return ml;
}
