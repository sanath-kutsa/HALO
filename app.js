const $ = id => document.getElementById(id);
const normal = {pulse:76, baseline:70, temp:24, light:72, motion:true, tilt:false, exit:false, door:false, sos:false,fall:false};
let state = {...normal};
const presets = {
  'Usual activity':normal,
  'Night bed exit':{...normal,exit:true,light:9,pulse:88},
  'Tilt and stillness':{...normal,tilt:true,motion:false,pulse:104},
  'SOS button':{...normal,sos:true},
  'Simulated fall':{...normal,fall:true,tilt:true,motion:false,pulse:104}
};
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
    <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#ff987d" stop-opacity=".28"/><stop offset="1" stop-color="#ff987d" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 20H500M0 65H500M0 110H500" stroke="#45425d" stroke-dasharray="4"/>
    <path d="${path} L500 155H0Z" fill="url(#fade)"/>
    <path d="${path}" fill="none" stroke="#ffa58c" stroke-width="3"/>
    <circle cx="500" cy="${y(state.pulse)}" r="6" fill="#ffac90" stroke="#ffe2d6" stroke-width="3"/></svg>
    <div class="ticks"><span>−${n} min</span><span>−${n*2/3} min</span><span>−${n/3} min</span><span>Now</span></div>`;
}
const titles={home:'Overview',weather:'Stability forecast',rhythm:'Rhythm ring',map:'Home hotspots',
  activity:'Activity log',insights:'Model insights',lab:'Simulator',band:'Safety wristband',
  room:'Room monitor',pulse:'Heart rate',elder:'Elder mode',alert:'Fall alert',about:'About HALO',
  terms:'Terms & conditions',disclaimer:'Disclaimer',copyright:'Copyright'};
const icons={
  home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
  rhythm:'M2 12H6L9 4L14 20L17 12H22',
  map:'M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21',
  activity:'M4 7A9 9 0 1 1 3 15M4 2V8H10M12 7V12L16 14',
  lab:'M8 3H16M10 3V10L4 20H20L14 10V3M8 14H16',
  band:'M6 6H18V18H6ZM8 6L9 2H15L16 6M8 18L9 22H15L16 18M7 12H10L12 9L14 14L15 12H17',
  room:'M2 11L12 3L22 11M5 9V21H19V9M10 21V14H14V21',
  moon:'M21 14A9 9 0 0 1 10 3A9 9 0 1 0 21 14Z',
  sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4'
};
const icon=k=>`<svg aria-hidden="true" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
const link=(k,name=titles[k],cls='action')=>`<a class="${cls}" href="#${k}">${name} <span>↗</span></a>`;
const card=(title,html)=>`<article><h3>${title}</h3>${html}</article>`;
const pair=(a,b)=>`<div class="pair"><span>${a}</span><strong>${b}</strong></div>`;
const grid=(a,b)=>`<div class="grid">${a}${b}</div>`;
const now=()=>new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
const log=[];
let timer, deadline=0, alertState='', route='',previous=null;
function record(text){log.unshift({time:now(),text})}
record('Demo session started');
function events(n=log.length){
  return log.slice(0,n).map(e=>`<div class="event"><time>${e.time}</time>${e.text}</div>`).join('');
}
function theme(value){
  document.documentElement.dataset.theme=value;
  $('theme').innerHTML=icon(value==='dark'?'sun':'moon');
  $('theme').title='Switch to '+(value==='dark'?'light':'dark')+' theme';
  $('theme').setAttribute('aria-label',$('theme').title);
  try{localStorage.setItem('halo-theme',value)}catch{}
}
let initial=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';
try{initial=localStorage.getItem('halo-theme')||initial}catch{}
theme(initial);
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
function weatherArt(level) {
  if(!level)return '';
  const rain=Array.from({length:22},(_,i)=>
    `<path d="M${(i*73)%370+15} ${(i*37)%125+30}l-6 13"/>`).join('');
  return `<svg class="sky" aria-hidden="true" viewBox="0 0 400 180">
    ${level===2?`<g stroke="#eeeaff" opacity=".65">${rain}</g>`:
    '<path d="M92 65h84a12 12 0 1 0-12-12M123 76h104a9 9 0 1 1-9 9M260 45h55a9 9 0 1 0-9-9" fill="none" stroke="#fff" stroke-width="2"/>'}
  </svg>`;
}
function hero(){
  const {score,level}=predict(state);
  return `<section class="hero ${state.light<25?'night':''} ${state.fall||state.sos||level===2?'alert':level?'review':''}">
   <div class="scene" aria-hidden="true">${weatherArt(level)}</div>
   <div class="ring" style="--score:${score}%"><div><b>${score}</b><small>OUT OF 100</small></div></div>
   <div class="copy"><span>Stability forecast</span><h2>${state.fall?'Possible fall detected':state.sos?'Manual SOS':['Normal activity','Increased attention','Check-in recommended'][level]}</h2>
   <div>${state.sos?'SOS overrides the score.':['Routine activity','Review the readings','Check-in requested'][level]} · 5 min simulation</div>
   ${link(route==='home'?'weather':'insights','Why this score?')}</div>
   <span class="badge">Simulation</span></section>`;
}
function pulse(){
  return `<article><div class="row"><h3>${route==='pulse'?'Pulse history':link('pulse','<em>♥</em> Heart rate','title')}</h3><select aria-label="Chart window" id="period"><option value="60">Last hour</option><option value="15">Last 15 min</option></select></div>
  <p><b>${state.pulse}</b> bpm · Baseline ${state.baseline} bpm</p><div id="plot"></div></article>`;
}
function device(k,lines){
  return `<a class="device" href="#${k}"><span class="icon">${icon(k)}</span><div><strong>${titles[k]} ↗</strong>${lines}</div></a>`;
}
let displayName='';
try {displayName=(sessionStorage.getItem('halo-name')||'').trim().slice(0,48)} catch {}
function welcome(){
  document.title='Welcome · HALO';
  $('page').innerHTML=`<div class="welcome">
    <div class="panorama" aria-hidden="true"><div class="comet"></div><div class="stars"></div></div>
    <form id="enter">
      <small>Interactive demo</small>
      <h1>Welcome to <span>HALO</span></h1>
      <p>Explore a day of wristband and room readings, or try a simulated fall alert.</p>
      <label for="nickname">What should we call you?</label>
      <input id="nickname" placeholder="Your name" required maxlength="48" autocomplete="off" dir="auto" aria-describedby="hint">
      <button class="primary">Open dashboard <span>→</span></button>
      <p id="hint">A nickname is fine. No account needed. Your name stays in this tab.</p>
    </form></div>`;
  const field=$('nickname');
  field.oninput=()=>field.setCustomValidity('');
  $('enter').onsubmit=e=>{
    e.preventDefault();
    const value=field.value.trim();
    if(!value){
      field.setCustomValidity('Enter a name to continue.');
      field.reportValidity();
      return;
    }
    displayName=value;
    try {sessionStorage.setItem('halo-name',value)} catch {}
    draw();
  };
  scrollTo(0,0);
}
function signOut(){
  clearTimeout(timer);
  try {sessionStorage.removeItem('halo-name')} catch {}
  displayName='';
  state={...normal};
  log.length=0;
  previous=null;
  selectedRoom=0;
  deadline=0;
  alertState='';
  record('Demo session started');
  if(location.hash!=='#home')location.hash='home';
  draw();
}
$('logout').onclick=signOut;

function shortcuts(){
  const items=[
    ['rhythm','24-hour comparison','<circle cx="32" cy="32" r="26" stroke-dasharray="3 4"/><circle cx="32" cy="32" r="17" stroke-dasharray="68 12" stroke-width="6"/>'],
    ['map',incidents.length+' sample events','<path d="M6 14L24 7L42 14L58 7V50L42 57L24 50L6 57ZM24 7V50M42 14V57"/><circle cx="34" cy="30" r="8" fill="currentColor"/>'],
    ['insights',predict(state).score+'/100 check-in score','<path d="M9 50V38M21 50V24M33 50V31M45 50V12M57 50V19" stroke-width="7"/>'],
    ['elder','Large controls','<path d="M32 55C3 36 1 21 12 13Q22 6 32 18Q42 6 52 13C63 21 61 36 32 55Z"/><path d="M15 31H25L30 23L36 40L41 31H49"/>'],
    ['alert',alertState==='pending'?'Awaiting response':alertState==='elapsed'?'Time expired':'20-second demo','<path d="M9 47H55L49 37V26A17 17 0 0 0 15 26V37ZM25 53Q32 63 39 53M32 20V30M32 36V37"/>']
  ];
  return '<div class="deck">'+items.map(([k,detail,art])=>
    `<a href="#${k}"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>
    <strong>${titles[k]}</strong><span>${detail}</span></a>`).join('')+'</div>';
}

function overview(){
  const s=state;
  return hero()+grid(pulse(),card('Your devices',
    device('band',`${s.pulse} bpm · ${s.tilt?'Tilt detected':'No tilt'} · SOS ${s.sos?'on':'idle'}`)+
    device('room',`${s.temp}°C · ${s.light}% light · ${s.motion?'Motion':'Still'}<br>${s.exit?'Bed exit':'No bed exit'} · Door ${s.door?'open':'closed'}`)))+
    shortcuts()+
    card('Recent activity',events(3)+link('activity','All events'));
}
function reasons(){
  const {score,terms}=predict(state);
  return card('What changes the score?',
    '<p>Each row changes one reading and holds the others fixed. Scores can move together, so these differences don’t add up.</p>'+
    (terms.map(t=>pair(t.name,(t.delta>0?'+':'')+t.delta+' points')).join('')||'<p>All signals match the reference settings.</p>')+
    pair('Current score',score+'/100')+(previous!==null?pair('Previous run',previous+'/100'):'')+link('lab','Try another scenario'));
}
function modelSummary(){
  return `<p>HALO combines two estimates of a simulated check-in within five minutes. Logistic regression learns how signals work together, such as leaving bed in a dim room. Gradient boosting uses ${model.trees.length} small decision trees, each correcting earlier errors.</p>
  <div class="mix" aria-hidden="true"><div style="width:${model.weight*100}%"></div></div>
  ${pair('Logistic regression',model.weight*100+'% weight')}
  ${pair('Boosted trees',Math.round(100*(1-model.weight))+'% weight')}
  <p>We chose these weights by testing five blends across four groups of training profiles and keeping the one with the smallest average squared probability error.</p>`;
}
function benchmarks(){
  const {Original:a,Updated:b}=model.metrics;
  const pct=v=>(100*v).toFixed(2)+'%';
  return card('What changed on the test set?',`
    <p>Original trees → updated blend. Both used the same 8,000 synthetic examples from 40 profiles excluded from training.</p>
    ${pair('Accuracy at 50%',pct(a.accuracy)+' → '+pct(b.accuracy))}
    ${pair('AUROC',a.auc.toFixed(4)+' → '+b.auc.toFixed(4))}
    ${pair('Recall at 60 points',pct(a.alertRecall)+' → '+pct(b.alertRecall))}
    <p>Accuracy counts correct yes and no predictions at a 50% cutoff. The app uses a stricter 60-point alert threshold. The blend got five extra cases right at 50%, but caught fewer simulated events at the alert threshold.</p>
    <p>These scores describe an artificial scenario. They cannot establish whether a person will fall.</p>`);
}
function insights(){
  const {parts,score}=predict(state);
  const points=v=>(100*v).toFixed(1)+' / 100';
  return grid(reasons(),card('How this score was calculated',
    pair('Logistic estimate',points(parts.logistic))+pair('Tree estimate',points(parts.trees))+
    pair('Weighted result',score+' / 100')+modelSummary()))+
    benchmarks();
}
function aboutPage(){
  return '<div class="aboutPage">'+
    card('Hazard-Anticipating Longitudinal Observer',`<p>HALO is a student project exploring how caregivers could combine a wearable and a room monitor to decide when to check in on an older adult. You can change fictional readings, compare scores and rehearse a response without connecting any devices.</p>
    <p>Try a night-time bed exit, then turn on the simulated night-light. The difference shows how lighting affects the model while the wristband readings stay the same.</p>`)+
    grid(card('01 · Safety wristband',`<p>A pulse dial represents heart rate. HALO compares it with a manually chosen baseline. A tilt switch shows wrist position. The SOS button can request a check-in at any score.</p>`),
    card('02 · Room monitor',`<p>Movement, light, bed pressure and the door switch give context to wrist readings. Below 25% light, the room counts as dim. Temperature is displayed separately.</p>`))+
    grid(card('03 · Five-minute model',modelSummary()),card('04 · Understanding an alert',`
      ${pair('0–24','Normal activity')}${pair('25–59','Increased attention')}${pair('60–100','Check-in recommended')}
      <p>Model Insights changes one reading at a time so you can explore which signals matter. A simulated fall or manual SOS also starts the 20-second timer independently of the score. Elder Mode provides a large “I’m OK” button.</p>
      <p>These are demonstration thresholds. No caregiver or emergency service is contacted.</p>`))+
    grid(card('Explore the dashboard',`<p>Heart Rate shows an example trace ending at your chosen pulse. Rhythm Ring compares a sample day with a usual day. The hotspot map groups fictional near-falls by room, time and lighting. The activity log records your own runs and acknowledgments.</p>
    <p>The ring and map use separate sample histories. They do not feed the model.</p>`),
    card('Privacy and limits',`<p>Python and scikit-learn train the model offline. JavaScript scores readings in your browser. No login server, camera, microphone or live sensor feed is involved.</p>
    <p>Your name lasts for the tab session. Sign out to clear it and reset the demo. Reloading clears readings and alerts. The theme preference stays on this device.</p>
    <p>Educational prototype only. Never rely on HALO for monitoring, diagnosis or emergency response.</p>`))+
    benchmarks()+link(displayName?'lab':'home',displayName?'Open simulator':'Enter the demo')+'</div>';
}
function details(k){
  const s=state;
  if(k==='pulse') return grid(pulse(),card('Pulse comparison',pair('Difference from baseline',Math.abs(s.pulse-s.baseline)+' bpm')+'<p>Only the last point uses your simulator input. Earlier points are an illustrative trace.</p>'+link('lab','Adjust pulse')));
  const band=k==='band';
  return grid(card(band?'Wrist signals':'Room signals',band?
    pair('Pulse',s.pulse+' bpm')+pair('Usual pulse',s.baseline+' bpm')+pair('Tilt',s.tilt?'Detected':'Upright')+pair('SOS',s.sos?'Pressed':'Idle')+link('pulse'):
    pair('Light',s.light+'%')+pair('Temperature',s.temp+'°C')+pair('PIR motion',s.motion?'Detected':'Still')+pair('Bed exit',s.exit?'Yes':'No')+pair('Door',s.door?'Open':'Closed')+link('map')),
    card(band?'Wristband simulator':'Room simulator','<div class="bigIcon">'+icon(k)+'</div><p>'+(band?'The dial represents pulse. The tilt switch and SOS button supply separate signals.':'Below 25% light the model switches to dim conditions. Temperature is shown for context only.')+'</p>'+link('lab','Edit readings')));
}
const usual=[2,2,1,2,1,3,12,25,35,18,30,22,16,10,8,18,34,43,33,20,14,9,4,2];
const sample=[3,2,17,1,2,4,15,31,30,15,28,19,13,9,6,20,18,22,31,18,10,7,4,1];
function rhythm(){
  const rings=[usual,sample].map((data,j)=>data.map((v,h)=>
    `<rect x="146" y="${42+j*50-v*.8}" height="${v*.8+5}" width="8" rx="4" transform="rotate(${h*15} 150 150)" fill="var(--${j?Math.abs(v-usual[h])>12?'peach':'mint':'violet'})"/>`).join('')).join('');
  return grid(card('24 hours of movement',`<svg class="dial" viewBox="0 0 300 300" role="img" aria-label="Outer ring is usual activity and inner ring shows sample minutes"><circle cx="150" cy="150" r="103" fill="none" stroke="var(--line)"/>${rings}<text x="150" y="156" fill="currentColor" text-anchor="middle" id="hourLabel"></text></svg>`),
    card('Compare an hour','<p>Illustrative day · Violet shows the usual pattern. Mint shows sample activity. Peach marks a difference over 12 minutes.</p><label>Hour <input id="hour" type="range" min="0" max="23" value="17"></label><div id="compare"></div>'+link('activity')));
}
function compareHour(){
  const h=+$('hour').value;
  $('hourLabel').textContent=String(h).padStart(2,'0')+':00';
  $('compare').innerHTML=pair('Usual activity',usual[h]+' min')+pair('Sample activity',sample[h]+' min')+pair('Difference',sample[h]-usual[h]+' min');
}
const rooms=['Bedroom','Hall','Bathroom','Living room'];
const incidents=[[0,2,8],[0,4,15],[1,8,55],[1,22,14],[2,3,16],[2,7,65],[2,23,10],[3,15,78]];
function hotspots(){
  return grid(card('Sample floor plan','<div class="floor">'+rooms.map((r,i)=>`<button onclick="roomInfo(${i})">${r}<b class="hotspot-circle" id="r${i}"></b></button>`).join('')+'</div>'),
   card('Near-fall examples','<p>Circle size represents the number of fictional near-fall events. Larger circles mean more events. This sample floor plan is separate from the single monitor. Select a room to see its events.</p><label>Filter <select id="filter"><option>All hours</option><option>Night</option><option>Dim light</option></select></label><div id="roomInfo"></div>'+link('room')));
}
let selectedRoom=0;
function roomInfo(i){
  selectedRoom=i;
  const rows=incidents.filter(([,h,l])=>[true,h<6||h>=18,l<25][$('filter').selectedIndex]);
  rooms.forEach((r,j)=>{
    const count=rows.filter(row=>row[0]===j).length;
    $('r'+j).textContent=count;
    $('r'+j).setAttribute('style',`display:grid;place-items:center;margin:auto;width:${44+count*12}px;height:${44+count*12}px;border-radius:50%;background:${count?'#ffad9066':'#72e5c633'};border:2px solid ${count?'#ffad90':'#72e5c6'};font-size:24px;box-shadow:0 0 0 6px #ffad901c`);
    $('r'+j).parentNode.setAttribute('aria-pressed',i===j);
  });
  $('roomInfo').innerHTML='<h3>'+rooms[i]+'</h3>'+(rows.filter(row=>row[0]===i).map(([,h,l])=>pair(h+':00',l+'% light')).join('')||'<p>No matching examples.</p>');
}
const fields=[['pulse','Pulse (bpm)',40,180],['baseline','Typical pulse (bpm)',50,110],
    ['temp','Room temperature (°C)',0,55],['light','Light level (%)',0,100]];
const flags={motion:'Room motion',tilt:'Wrist tilted',exit:'Bed exit',door:'Door open',sos:'SOS pressed',fall:'Simulated fall event'};
function lab(){
  return `<form id="sim"><div class="shortcuts">${Object.keys(presets).map(k=>`<button type="button" data-preset="${k}">${k}</button>`).join('')}</div>`+
    grid(card('Adjust readings',fields.map(([k,n,min,max])=>`<label>${n}<input required name="${k}" type="number" min="${min}" max="${max}"></label>`).join('')+
      '<button type="button" id="lightSwitch">Toggle night-light</button>'),
      card('Sensor switches',Object.entries(flags).map(([k,n])=>`<label>${n}<input name="${k}" type="checkbox"></label>`).join('')))+
    '<button class="primary run">Run prediction →</button></form>';
}
function setupLab(){
  const form=$('sim');
  let name='Custom readings';
  function fill(s){
    fields.forEach(([k])=>form.elements[k].value=s[k]);
    Object.keys(flags).forEach(k=>form.elements[k].checked=s[k]);
  }
  fill(state);
  form.oninput=()=>{name='Custom readings';form.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed','false'))};
  form.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{
    form.oninput(); name=b.dataset.preset; b.setAttribute('aria-pressed','true'); fill(presets[name]);
  });
  $('lightSwitch').onclick=()=>{form.oninput();form.elements.light.value=+form.elements.light.value<25?65:9};
  form.onsubmit=e=>{
    e.preventDefault();
    const next={};
    fields.forEach(([k])=>next[k]=Number(form.elements[k].value));
    Object.keys(flags).forEach(k=>next[k]=form.elements[k].checked);
    $('page').innerHTML='<div class="scan" role="status"><div class="orb">'+icon('rhythm')+'</div><h2>Combining sensor readings</h2><p>Logistic regression + boosted trees · Five-minute estimate</p></div>';
    const result=predict(next);
    timer=setTimeout(()=>{
      previous=predict(state).score;
      state=next;
      record(name+' · '+result.score+'/100'+(next.sos?' · Manual SOS':''));
      alertState=next.fall||next.sos||result.level===2?'pending':'';
      deadline=Date.now()+20000;
      location.hash=alertState?'alert':'weather';
    },matchMedia('(prefers-reduced-motion: reduce)').matches?0:1450);
  };
}
function resolveAlert(){
  alertState='resolved'; state.sos=false; state.fall=false;
  record('Check-in acknowledged · I’m OK');
  draw();
}
function checkin(){
  return '<article class="check"><small>Simulation only</small><h2 id="count"></h2><button class="primary" onclick="resolveAlert()">I’m OK</button><p>No messages are sent.</p></article>';
}
function tick(){
  const remaining=Math.ceil((deadline-Date.now())/1000);
  if(alertState==='pending'&&remaining<=0){
    alertState='elapsed';record('Demo countdown ended · No messages sent');draw();return;
  }
  if($('count')) $('count').textContent=alertState==='pending'?(state.fall?'Possible fall detected':state.sos?'SOS':'Check-in recommended')+' · '+remaining+'s':
    alertState==='elapsed'?'Demo alert elapsed':alertState==='resolved'?'Check-in acknowledged':'No active check-in';
  if($('greet')) {
    const text=greeting(new Date().getHours())+', '+displayName;
    if($('greet').textContent!==text)$('greet').textContent=text;
  }
}
const info={
  about:aboutPage,
  terms:['Using the demo','Use this educational prototype with fictional inputs. Keep real patient details out of the simulator. It provides no monitoring service or emergency response.','The demo can change or be interrupted. Refreshing clears the active session, including any pending countdown.'],
  disclaimer:['Simulation limits','HALO has no live sensor connection. Its examples and training data are synthetic. Scores are not clinical assessments or validated predictions of falls.','Do not rely on this website for medical decisions, emergency alerts or supervision. The SOS and check-in controls only update the demo.'],
  copyright:['© '+new Date().getFullYear()+' HALO project contributors','Original code, interface and landscape artwork are credited to the HALO project contributors. Third-party tools and libraries remain subject to their own licenses.','For reuse questions, contact the project maintainers.']
};
const featureGuide={
home:'The wristband supplies pulse and tilt readings; the room monitor supplies movement, light, bed-exit and door context. The dashboard combines these simulated inputs.',
weather:'The gradient boosting model combines wristband pulse and tilt with room motion, light, bed exit and door readings to estimate a simulated check-in event in the next five minutes.',
rhythm:'The intended wristband tracks movement while room sensors record activity and transitions. The rings compare usual and sample hourly activity. This demo uses fictional history.',
map:'The intended wristband flags instability events; room sensors provide room and lighting context. Circles show fictional event counts, not live location tracking.',
pulse:'The wristband potentiometer represents pulse; the room monitor provides context but does not measure pulse. Earlier chart points are illustrative.',
band:'The wristband tilt switch and pulse dial provide simulated body signals. SOS is a separate manual event. Room readings add context.',
room:'The room monitor uses PIR motion, light, pressure and door inputs to complement wristband readings. Temperature is display-only.',
insights:'The model combines both devices and changes one input at a time to explain differences in the simulated score.',
activity:'This log records simulator runs and acknowledgments from the combined device workflow.',
elder:'The intended wristband can request a check-in; the room monitor adds context. The large button acknowledges the demo alert.',
alert:'A simulated fall event or manual wristband SOS starts a 20-second acknowledgment window. Room readings provide context. Tilt alone cannot confirm a fall; no real notifications are sent.',
lab:'Choose a preset or adjust the wristband pulse, tilt and SOS plus room motion, light, bed exit and door readings. Run the model to see the forecast, or select Simulated fall to test the separate alert flow.'
};
function content(){
  if(route==='about')return aboutPage();
  if(Object.hasOwn(info,route)){
    const [name,a,b]=info[route];
    return card(name,'<p>'+a+'</p><p>'+b+'</p>'+link('home','Return to overview'));
  }
  switch(route){
    case 'home':return overview();
    case 'weather':return hero()+grid(reasons(),card('Five-minute outlook','<p>Normal activity, increased attention and check-in recommended describe increasing simulated check-in scores. This snapshot covers one forecast window.</p>'+link('insights','Explore model')+link('alert','Check-in status')));
    case 'rhythm':return rhythm();
    case 'map':return hotspots();
    case 'lab':return lab();
    case 'activity':return card('This session',events()+link('lab','Simulate an event'));
    case 'elder':return checkin();
    case 'alert':return checkin()+reasons();
    case 'insights':return insights();
    default:return details(route);
  }
}
function draw(){
  clearTimeout(timer);
  const key=location.hash.slice(1);
  route=Object.hasOwn(titles,key)?key:'home';
  $('logout').hidden=!displayName;
  $('links').hidden=!displayName;
  if(!displayName&&!Object.hasOwn(info,route))return welcome();
  document.title=titles[route]+' · HALO';
  $('links').innerHTML=['home','rhythm','map','activity','lab'].map((k,i)=>
    `<a href="#${k}" class="${route===k?'active':''}">${icon(k)}${['Home','Rhythm','Map','Activity','Simulator'][i]}</a>`).join('');
  const heading=route==='home'?'<small>'+Intl.DateTimeFormat().resolvedOptions().timeZone+'</small><h1 id="greet"></h1>':
    '<a href="#home">← Overview</a><h1>'+titles[route]+'</h1>';
  $('page').innerHTML='<div class="row heading"><div>'+heading+'</div>'+
    (route==='lab'||route==='elder'?'':link('lab','Simulator','primary'))+'</div>'+
    (['pending','elapsed'].includes(alertState)&&!['alert','elder'].includes(route)?link('alert','Review demo alert','notice'):'')+ (featureGuide[route]?'<details class="guide" '+(route==='lab'?'open':'')+'><summary>How it works</summary><p>'+featureGuide[route]+'</p></details>':'')+content();
  if($('period')){$('period').onchange=chart;chart()}
  if(route==='lab')setupLab();
  document.querySelectorAll('#links a').forEach(a=>{if(a.classList.contains('active'))a.setAttribute('aria-current','page')});
  if(route==='map'){$('filter').onchange=()=>roomInfo(selectedRoom);roomInfo(selectedRoom)}
  if(route==='rhythm'){$('hour').oninput=compareHour;compareHour()}
  tick();
  $('page').focus({preventScroll:true});scrollTo(0,0);
}
window.onhashchange=draw;
draw();
setInterval(tick,1000);


