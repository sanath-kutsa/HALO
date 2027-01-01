// Lightweight DOM doubles for the offline dashboard. Run with node test.cjs.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const nodes = {};
function getElementById(id) {
  return nodes[id] ??= {style:{}, value:id==='period'?'60':'',
    showModal(){this.open=true}, close(){this.open=false}};
}
const form = {elements:new Proxy({}, {get:(obj,k)=>obj[k]??={}})};
const ctx = vm.createContext({document:{getElementById,querySelector:id=>
  id==='form'?form:getElementById(id)}});
for(const file of ['model.js','app.js']) vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
for(const [name,status] of [
  ['Usual activity','Routine activity'],['Night bed exit','Check-in alert'],
  ['Tilt and stillness','Check-in alert'],['SOS button','SOS activated']
]){
  ctx.controls();
  nodes.preset.value=name;
  nodes.preset.onchange({target:nodes.preset});
  form.onsubmit({preventDefault(){}});
  console.log(name,nodes.score.textContent,nodes.status.textContent);
  assert.equal(nodes.status.textContent,status);
  assert.equal(nodes.hero.className.includes("night"),name==="Night bed exit");
  assert.equal(nodes.hero.className.includes("alert"),name!=="Usual activity");
  ctx.explain();
  assert.match(nodes.panel.innerHTML,/logistic regression/i);
  ctx.historyView();
  assert.ok(nodes.panel.innerHTML.includes(name));
}
nodes.period.value='15';
nodes.period.onchange();
assert.match(nodes.plot.innerHTML,/15 min/);
assert.doesNotMatch(nodes.plot.innerHTML,/NaN/);

