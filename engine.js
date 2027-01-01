// Feature order mirrors features() in train.py. Keep the raw tree inputs intact.
function components(inputs) {
  const z = inputs.slice();
  z[0] = Math.min(z[0]/30, 1.4);
  const features = [...z, Math.max(z[0]-.35,0), Math.max(z[0]-1,0)];
  for(let i=0;i<6;i++) for(let j=i+1;j<6;j++) features.push(z[i]*z[j]);
  const linear = features.reduce((sum,v,i)=>sum+v*model.coef[i],model.intercept);
  let logit = model.bias;
  for (let node of model.trees) {
    while (Array.isArray(node)) node = inputs[node[0]] <= node[1] ? node[2] : node[3];
    logit += model.rate * node;
  }
  const trees = 1/(1+Math.exp(-logit));
  const logistic = 1/(1+Math.exp(-linear));
  return {trees,logistic,combined:trees*(1-model.weight)+logistic*model.weight};
}
function probability(inputs){
  return components(inputs).combined;
}
function predict(s) {
  const x = [Math.abs(s.pulse-s.baseline), +s.tilt, +s.motion, +(s.light<25), +s.exit, +s.door];
  const parts = components(x);
  const p = parts.combined;
  const names = ['Pulse at baseline','Wrist upright','Motion detected','Brighter room','No bed exit','Door closed'];
  const terms = [0,0,1,0,0,0].map((value,i)=>{
    const alt = x.slice();
    alt[i] = value;
    return {name:names[i], delta:Math.round(100*(probability(alt)-p))};
  }).filter(t=>t.delta).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const score = Math.round(p*100);
  return {score,terms,parts,level:score>=60?2:score>=25?1:0};
}
function greeting(hour) {
  return hour<5 || hour>=18 ? 'Good evening' : hour<12 ? 'Good morning' : 'Good afternoon';
}

