const $ = id => document.getElementById(id);
const normal = {pulse:76, baseline:70, temp:24, light:72, motion:true, tilt:false, exit:false, door:false, sos:false};
let state = {...normal};
const presets = {
  'Usual activity':normal,
  'Night bed exit':{...normal,exit:true,light:9,pulse:88},
  'Tilt and stillness':{...normal,tilt:true,motion:false,pulse:104},
  'SOS button':{...normal,sos:true}
};
const activities = [];
function record(text, minutes=0){
  const stamp = new Date(Date.now()-minutes*60000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  activities.unshift('<div class="event"><time>'+stamp+'</time>'+text+'</div>');
}
record('Room monitor initialized',18);
record('Wristband connected to simulator',16);
record('Demo baseline set to 70 bpm',14);

function predict(s){
  const dark = s.light < 25;
  const features = [Math.abs(s.pulse-s.baseline)/10,+s.tilt,s.tilt*!s.motion,
    dark*s.motion,+s.exit,s.exit*dark,s.door*dark];
  const names = ['Pulse deviation','Wrist tilt','Tilt without motion','Motion in dim light',
    'Bed exit','Bed exit in dim light','Open door in dim light'];
  const terms = features.map((x,i)=>({name:names[i],value:x*model.weights[i]}));
  const logit = terms.reduce((v,t)=>v+t.value,model.bias);
  return {score:Math.round(100/(1+Math.exp(-logit))),terms:terms.filter(t=>t.value).sort((a,b)=>b.value-a.value)};
}
function show(html){
  $('panel').innerHTML=html;
  if(!$('modal').open) $('modal').showModal();
  $('modal').scrollTop=0;
}
function historyView(){
  show('<h3>Activity log</h3><p>Simulated session · newest first</p>'+activities.join(''));
}
function explain(){
  const {score,terms}=predict(state);
  show('<h3>Model insights</h3><p>Logistic regression · '+score+'/100</p>'+
    '<p>Each active signal adds to the starting log-odds of '+model.bias.toFixed(2)+'. Larger values have more influence.</p>'+
    (terms.map(t=>'<label>'+t.name+'<span>+'+t.value.toFixed(2)+'</span></label>').join('')||'No active signals.')+
    '<p>Below 25 is routine, 25–59 prompts review and 60+ triggers a demo alert. SOS overrides the status independently.</p><p>Trained on synthetic check-in labels. This score does not predict actual falls. Temperature is displayed only.</p>');
}
function controls(){
  const numbers = [['pulse','Pulse (bpm)',40,180],['baseline','Typical pulse (bpm)',50,110],
    ['temp','Room temperature (°C)',0,55],['light','Light level (%)',0,100]];
  const flags = {motion:'Room motion',tilt:'Wrist tilted',exit:'Bed exit',door:'Door open',sos:'SOS pressed'};
  show('<h3>Sensor simulator</h3><p>Choose a scenario or adjust the readings.</p><form><label>Scenario<select id="preset"><option value="">Custom</option>'+
    Object.keys(presets).map(k=>'<option>'+k+'</option>').join('')+'</select></label>'+
    numbers.map(([k,name,min,max])=>`<label>${name}<input required name="${k}" type="number" min="${min}" max="${max}"></label>`).join('')+
    Object.entries(flags).map(([k,name])=>`<label>${name}<input name="${k}" type="checkbox"></label>`).join('')+
    '<button class="primary">Apply readings</button></form>');
  const form=document.querySelector('form');
  function fill(s){
    numbers.forEach(([k])=>form.elements[k].value=s[k]);
    Object.keys(flags).forEach(k=>form.elements[k].checked=s[k]);
  }
  fill(state);
  $('preset').onchange=e=>fill(presets[e.target.value]||state);
  form.oninput=e=>{if(e.target.id!=='preset') $('preset').value=''};
  form.onsubmit=e=>{
    e.preventDefault();
    numbers.forEach(([k])=>state[k]=Number(form.elements[k].value));
    Object.keys(flags).forEach(k=>state[k]=form.elements[k].checked);
    $('modal').close();
    render($('preset').value||'Custom readings');
  };
}
function chart(){
  const n=Number($('period').value);
  const data=Array.from({length:n},(_,i)=>{
    const t=i-n;
    return Math.round(71+4*Math.sin(t*.45)+3*Math.cos(t*1.3)+
      2*Math.sin(t*2.7)+12*Math.exp(-((t+19)**2)/10));
  });
  data.push(state.pulse);
  const low=Math.min(55,...data)-2, high=Math.max(95,...data)+2;
  const y=v=>145-138*(v-low)/(high-low);
  let path='M0 '+y(data[0]);
  data.slice(1).forEach((v,i)=>{
    const mid=(i+.5)*500/n;
    path+=` C${mid} ${y(data[i])} ${mid} ${y(v)} ${(i+1)*500/n} ${y(v)}`;
  });
  $('plot').innerHTML=`<svg viewBox="-5 0 515 155" preserveAspectRatio="none" role="img" aria-label="Example pulse history, range ${Math.min(...data)} to ${Math.max(...data)} bpm">
    <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#00b697" stop-opacity=".28"/><stop offset="1" stop-color="#00b697" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 20H500M0 65H500M0 110H500" stroke="#dcebea" stroke-dasharray="4"/>
    <path d="${path} L500 155H0Z" fill="url(#fade)"/>
    <path d="${path}" fill="none" stroke="#00a68e" stroke-width="3"/>
    <circle cx="500" cy="${y(state.pulse)}" r="6" fill="teal" stroke="#b3f6de" stroke-width="3"/></svg>
    <div class="ticks"><span>−${n} min</span><span>−${n*2/3} min</span><span>−${n/3} min</span><span>Now</span></div>`;
}
function device(name,path,lines){
  return `<div class="device"><div class="icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="${path}"/></svg></div><div><strong>${name}</strong>${lines}</div></div>`;
}
function render(source){
  const s=state,{score,terms}=predict(s);
  $('score').textContent=score;
  document.querySelector('.ring').style.background=`conic-gradient(#73ffcf ${score}%,#ffffff35 0)`;
  $('status').textContent=s.sos?'SOS activated':score>=60?'Check-in alert':score>=25?'Review readings':'Routine activity';
  $('summary').textContent=s.sos?'Manual SOS overrides the model. Demo only.':
    score<25?'Low check-in score across both devices.':terms.slice(0,2).map(t=>t.name).join(' · ');
  $('bpm').textContent=s.pulse;
  $('base').textContent='Baseline '+s.baseline+' bpm';
  $('devices').innerHTML=device('Safety wristband','M6 6H18V18H6Z M8 6L9 2H15L16 6M8 18L9 22H15L16 18M7 12H10L12 9L14 14L15 12H17',
    `${s.pulse} bpm · ${s.tilt?'Tilt detected':'No tilt'}<br>SOS ${s.sos?'active':'idle'}`)+
    device('Room monitor','M2 11L12 3L22 11M5 9V21H19V9M10 21V14H14V21',
    `${s.temp}°C · ${s.light}% light · ${s.motion?'Motion':'Still'}<br>${s.exit?'Bed exit':'No bed exit'} · Door ${s.door?'open':'closed'}`);
  chart();
  record(source+' · '+$('status').textContent+' · '+score+'/100');
  $('recent').innerHTML=activities.slice(0,3).join('');
}
$('waves').innerHTML=Array.from({length:44},(_,i)=>
  `<path d="M350 270 C670 ${280-i*4} 730 ${-140+i*8} 900 ${95+i*3} S1100 ${90-i*5} 1200 50" fill="none" stroke="#86ffda" opacity=".34"/>`).join('');
$('period').onchange=chart;
render('Usual activity');
