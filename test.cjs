// Run from the repository root with node test.cjs. DOM doubles test logic, not layout.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const nodes = {};
const input = new Proxy({}, {get:(obj,k)=>obj[k]??={}});
function node(id){
  return nodes[id]??={value:id==='period'?'60':'17',selectedIndex:0,
    setCustomValidity(msg){this.error=msg},reportValidity(){},focus(){}, setAttribute(){}, parentNode:{setAttribute(){}}, elements:input,
    querySelectorAll(){return []},innerHTML:''};
}
const document={querySelectorAll(){return []},documentElement:{dataset:{}},getElementById(id){
  return ['page','links','theme','logout'].includes(id)||node('page').innerHTML.includes('id="'+id+'"')?node(id):null;
}};
let pending;
const saved=new Map();
const ctx=vm.createContext({sessionStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},document,window:{},location:{hash:'#home'},scrollTo(){},
  localStorage:{getItem(){},setItem(){}},matchMedia:()=>({matches:false}),
  setInterval(){},setTimeout(fn){pending=fn},clearTimeout(){pending=null}});
const run=code=>vm.runInContext(code,ctx);
for(const f of ['model.js','engine.js','app.js'])run(fs.readFileSync(f,'utf8'));
assert.match(nodes.page.innerHTML,/Open dashboard/);
function enter(value){
  node('nickname').value=value;
  node('nickname').oninput();
  node('enter').onsubmit({preventDefault(){}});
}
enter('    ');
assert.ok(nodes.nickname.error);
assert.equal(saved.size,0);
enter('  Sanath  ');
assert.match(nodes.greet.textContent,/, Sanath$/);
assert.equal(saved.get('halo-name'),'Sanath');
assert.equal(nodes.links.hidden,false);
for(const [x,p] of require('./parity.json'))assert.ok(Math.abs(ctx.probability(x)-p)<1e-7);
assert.deepEqual([8,14,22].map(ctx.greeting),['Good morning','Good afternoon','Good evening']);
function visit(route){
  ctx.location.hash='#'+route;
  ctx.window.onhashchange();
  assert.equal(run('route'),route);
  assert.doesNotMatch(nodes.page.innerHTML,/undefined|NaN|<dialog/);
}
for(const theme of ['light','dark']){
  nodes.theme.onclick();
  assert.equal(document.documentElement.dataset.theme,theme);
  for(const key of run('Object.keys(titles)'))visit(key);
}
for(const [name,score,target] of [['Usual activity',7,'weather'],['Night bed exit',61,'alert'],
    ['Tilt and stillness',74,'alert'],['Simulated fall',74,'alert'],['SOS button',7,'alert']]){
  visit('lab');
  const selected={dataset:{preset:name},setAttribute(){}};
  nodes.sim.querySelectorAll=()=>[selected];
  ctx.setupLab();
  selected.onclick();
  nodes.sim.onsubmit({preventDefault(){}});
  assert.match(nodes.page.innerHTML,/Combining/);
  pending();
  assert.equal(ctx.location.hash,target);
  visit(target);
  assert.equal(run('predict(state).score'),score);
  if(target==='alert'){
    if(name==='SOS button'){run('deadline=0;tick()');assert.equal(run('alertState'),'elapsed')}
    ctx.resolveAlert();
    assert.equal(run('alertState'),'resolved');
  }
}
visit('map');nodes.filter.selectedIndex=2;ctx.roomInfo(2);
assert.equal(nodes.r2.textContent,2);
visit('rhythm');nodes.hour.value='2';ctx.compareHour();assert.match(nodes.compare.innerHTML,/16 min/);
visit('pulse');nodes.period.value='15';ctx.chart();assert.match(nodes.plot.innerHTML,/15 min/);
console.log('Passed',run('Object.keys(titles).length'),'routes in both themes, 64 parity cases, greetings, scenarios, alerts, map, rhythm and pulse.');


nodes.logout.onclick();
assert.equal(saved.size,0);
assert.equal(nodes.links.hidden,true);
assert.match(nodes.page.innerHTML,/Open dashboard/);
assert.equal(run('log.length'),1);
assert.equal(run('alertState'),'');
ctx.location.hash='#home';
enter('<b>Ravi</b>');
assert.ok(nodes.greet.textContent.endsWith('<b>Ravi</b>'));
assert.ok(!nodes.page.innerHTML.includes('<b>Ravi</b>'));
console.log('Demo sign-in, whitespace, session reset and literal text checks passed.');

visit('about');
assert.match(nodes.page.innerHTML,/Gradient boosting/);
assert.match(nodes.page.innerHTML,/78.41%/);
visit('insights');
assert.match(nodes.page.innerHTML,/75% weight/);
assert.match(nodes.page.innerHTML,/25% weight/);
for (const deviation of [0,10.5,30,42,100]) {
  for(let flags=0;flags<32;flags++){
    const x=[deviation,...Array.from({length:5},(_,i)=>(flags>>i)&1)];
    const parts=ctx.components(x);
    assert.ok(parts.combined>=0 && parts.combined<=1);
    assert.equal(parts.combined,.75*parts.logistic+.25*parts.trees);
  }
}
console.log('About, Insights and 160 feature combinations passed.');
