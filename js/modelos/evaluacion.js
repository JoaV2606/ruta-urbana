"use strict";
// ===== [B10] EVALUACIÓN DEL ÁRBOL Y KNN =====
const LAB_DEPTH = 16, LAB_K = 25, LAB_SEED = 1751, LAB_TEST = [28,35];
const FEATURES = ["Hora","Tipo de día","Zona"];
function trafficSamples([start,end]) {
  const data = [];
  for (let day=start; day<end; day++) for (const minute of SLOTS) for (let z=0; z<ZONES; z++) {
    data.push({day,minute,weekend:WEEKEND(day),x:[minute,Number(WEEKEND(day)),z],value:traffic(LAB_SEED,day,minute,z)});
  }
  return data;
}
const squaredError = (n,sum,squares) => Math.max(0,squares-sum*sum/n);
function fitTrafficTree(rows, level=0) {
  const n=rows.length, sum=rows.reduce((a,r)=>a+r.value,0), squares=rows.reduce((a,r)=>a+r.value*r.value,0);
  const node={n,level,value:sum/n}, error=squaredError(n,sum,squares);
  if (level===LAB_DEPTH || n<12 || error<1e-10) return node;
  let best=null, bestError=error-1e-10;
  for (let feature=0;feature<FEATURES.length;feature++) {
    // Se ordenan las zonas por su media en el nodo para buscar un corte categórico.
    const zoneMeans=new Map();
    if (feature===2) for (const r of rows) {
      const z=r.x[2];
      if (!zoneMeans.has(z)) zoneMeans.set(z,{sum:0,n:0});
      const a=zoneMeans.get(z);a.sum+=r.value;a.n++;
    }
    const zones=[...zoneMeans].sort(([,a],[,b])=>a.sum/a.n-b.sum/b.n).map(([z])=>z);
    const rank=new Map(zones.map((z,i)=>[z,i]));
    const key=r=>feature===2?rank.get(r.x[2]):r.x[feature];
    const ordered=rows.slice().sort((a,b)=>key(a)-key(b));
    let left=0, leftSq=0;
    for (let i=1;i<n;i++) {
      const v=ordered[i-1].value;
      left+=v;leftSq+=v*v;
      const a=key(ordered[i-1]), b=key(ordered[i]);
      if (i<6 || n-i<6 || a===b) continue;
      const cost=squaredError(i,left,leftSq)+squaredError(n-i,sum-left,squares-leftSq);
      if (cost>=bestError) continue;
      bestError=cost;
      best={feature,cut:(a+b)/2,zones:feature===2?zones.slice(0,a+1):null};
    }
  }
  if (!best) return node;
  const left=[],right=[];
  for (const row of rows) (treeLeft(best,row.x)?left:right).push(row);
  return {...node,...best,gain:error-bestError,left:fitTrafficTree(left,level+1),right:fitTrafficTree(right,level+1)};
}
function treeLeft(node,x) {
  return node.zones ? node.zones.includes(x[2]) : x[node.feature]<=node.cut;
}
function treePredict(root,x,limit) {
  let node=root;
  while (node.left && node.level<limit) node=treeLeft(node,x)?node.left:node.right;
  return node.value;
}
function trafficImportance(node,limit,totals=[0,0,0]) {
  if (!node.left || node.level>=limit) return totals;
  totals[node.feature]+=node.gain;
  trafficImportance(node.left,limit,totals);
  return trafficImportance(node.right,limit,totals);
}
function makeModelLab() {
  const training=trafficSamples(TRAIN), validation=trafficSamples(VALIDATION), testing=trafficSamples(LAB_TEST);
  const root=fitTrafficTree(training), groups=Array.from({length:ZONES},()=>[]);
  for (const r of training) groups[r.x[2]].push(r);
  const cached=new Map();
  function knnChoices(row) {
    const zone=row.x[2], key=row.minute+1440*(Number(row.weekend)+zone*2);
    if (!cached.has(key)) {
      let weighted=0, weights=0;
      const values=nearestRows(groups[zone],row.day,row.minute).slice(0,LAB_K).map(({value,d})=>{
        const w=1/(1+d);weighted+=value*w;weights+=w;return weighted/weights;
      });
      cached.set(key,values);
    }
    return cached.get(key);
  }
  const valueList=rows=>rows.map(r=>r.value);
  const trainActual=valueList(training), valActual=valueList(validation), actual=valueList(testing);
  const depths=Array.from({length:LAB_DEPTH},(_,i)=>i+1), neighbors=Array.from({length:LAB_K},(_,i)=>i+1);
  const trainCurve=depths.map(d=>mae(trainActual,training.map(r=>treePredict(root,r.x,d))));
  const valCurve=depths.map(d=>mae(valActual,validation.map(r=>treePredict(root,r.x,d))));
  const knnCurve=neighbors.map(k=>mae(valActual,validation.map(r=>knnChoices(r)[k-1])));
  const best=curve=>curve.indexOf(Math.min(...curve))+1;
  // El conjunto de prueba se evalúa con profundidad y k escogidos solo en validación.
  const bestDepth=best(valCurve), bestK=best(knnCurve);
  const treeTest=testing.map(r=>treePredict(root,r.x,bestDepth)), knnTest=testing.map(r=>knnChoices(r)[bestK-1]);
  return {root,trainCurve,valCurve,knnCurve,bestDepth,bestK,actual,treeTest,knnTest,counts:[training.length,validation.length,testing.length]};
}
let modelLab;
