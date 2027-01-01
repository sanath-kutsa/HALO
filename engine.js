function probability(inputs) {
  let logit = model.bias;
  for (let node of model.trees) {
    while (Array.isArray(node)) node = inputs[node[0]] <= node[1] ? node[2] : node[3];
    logit += model.rate * node;
  }
  return 1 / (1 + Math.exp(-logit));
}
function predict(s) {
  const x = [Math.abs(s.pulse-s.baseline), +s.tilt, +s.motion, +(s.light<25), +s.exit, +s.door];
  const p = probability(x);
  const names = ['Pulse at baseline','Wrist upright','Motion detected','Brighter room','No bed exit','Door closed'];
  const terms = [0,0,1,0,0,0].map((value,i)=>{
    const alt = x.slice();
    alt[i] = value;
    return {name:names[i], delta:Math.round(100*(probability(alt)-p))};
  }).filter(t=>t.delta).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const score = Math.round(p*100);
  return {score,terms,level:score>=60?2:score>=25?1:0};
}
function greeting(hour) {
  return hour<5 || hour>=18 ? 'Good evening' : hour<12 ? 'Good morning' : 'Good afternoon';
}
