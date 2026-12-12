/* Ritual — core: helpers, icons, state, storage, stats, haptics, sheet, toast, navigation.
   Every other file talks to the app only through window.R (see ARCHITECTURE.md). */
(function(){
const R=window.R={};

/* ---------- helpers ---------- */
R.$=s=>document.querySelector(s);
R.$$=s=>Array.from(document.querySelectorAll(s));
R.esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
R.pad=n=>String(n).padStart(2,'0');
R.K=d=>`${d.getFullYear()}-${R.pad(d.getMonth()+1)}-${R.pad(d.getDate())}`;
R.P=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
R.add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
R.today=()=>R.K(new Date());
R.monday=d=>{const x=new Date(d);return R.add(x,-((x.getDay()+6)%7))};
R.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
R.WD=['So','Mo','Di','Mi','Do','Fr','Sa'];
R.uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);

/* ---------- icons (24px grid, 1.8 stroke, round caps) ---------- */
R.svg=(d,s=22,w=1.8)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
R.IC={
 drop:'<path d="M12 3.5c3.2 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.8-6.8 6-11z"/>',
 book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H20v-3"/>',
 lift:'<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
 moon:'<path d="M20 14.6A8 8 0 1 1 9.4 4a6.3 6.3 0 0 0 10.6 10.6z"/>',
 wind:'<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 15.5h14a3 3 0 1 1-3 3M3 12h17"/>',
 phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M3 3l18 18"/>',
 pen:'<path d="M4 20h4.2L19.5 8.7a2.1 2.1 0 0 0-3-3L5.2 17z"/><path d="M14.5 7.7l3 3"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
 walk:'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>',
 leaf:'<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15z"/><path d="M5 19l8-8"/>',
 heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
 pill:'<rect x="3.2" y="8.6" width="17.6" height="6.8" rx="3.4" transform="rotate(-40 12 12)"/><path d="M9.6 9.1l5 5.6"/>',
 shake:'<path d="M8 7h8l-1 13.5H9z"/><path d="M7.5 7V4.5h9V7"/><path d="M8.6 12h6.8"/>',
 cash:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'
};
R.ICONS=Object.keys(R.IC);
R.UI={
 plus:'<path d="M12 5v14M5 12h14"/>',
 check:'<path d="M5.5 12.5l4.2 4.2L18.5 7.8"/>',
 flame:'<path d="M12 3c.8 3.6 5 5.2 5 10a5 5 0 0 1-10 0c0-2.3 1.2-3.5 1.9-5 .9 1.3 1.7 1.9 2.7 2.1-.5-2.5-.4-4.6.4-7.1z"/>',
 today:'<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.6 4.9-5.2"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
 gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 chev:'<path d="M9 5l7 7-7 7"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 haptic:'<rect x="8" y="3.5" width="8" height="17" rx="2.2"/><path d="M4.5 9.5v5M19.5 9.5v5"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/>',
 paste:'<path d="M9 4.5H7.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-12a2 2 0 0 0-2-2H15"/><rect x="9" y="3" width="6" height="3" rx="1"/><path d="M12 10v6.2M9.4 13.8l2.6 2.6 2.6-2.6"/>',
 layers:'<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>',
 trash:'<path d="M4.5 7h15M9.5 7V5.2c0-.4.3-.7.7-.7h3.6c.4 0 .7.3.7.7V7M6.5 7l.8 11.6a1.6 1.6 0 0 0 1.6 1.4h6.2a1.6 1.6 0 0 0 1.6-1.4L17.5 7"/>',
 info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.9v.1"/>',
 lock:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
 device:'<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><path d="M3.5 9h17"/>'
};
/* filled variants (active tab state); same 24px grid, drawn with R.svg (stroke=currentColor) */
R.UIF={
 today:'<circle cx="12" cy="12" r="8.5" fill="currentColor"/><path d="M8.3 12.3l2.6 2.6 4.9-5.2" stroke="#000" stroke-width="2.1"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" fill="currentColor"/>',
 gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.3" fill="currentColor"/><circle cx="9" cy="17" r="2.3" fill="currentColor"/>'
};
R.PRESETS=[['Protein-Ziel','shake'],['Supplements','pill'],['Gym','lift'],['Wasser trinken','drop'],['10 Seiten lesen','book'],['Training','lift'],['Meditieren','wind'],['Vor 23 Uhr ins Bett','moon'],['Kein Handy im Bett','phone'],['Tagebuch','pen'],['10.000 Schritte','walk']];
R.MILES=[3,7,14,21,30,50,75,100,150,200,365];

/* ---------- events ---------- */
const subs={};
R.on=(ev,fn)=>{(subs[ev]=subs[ev]||[]).push(fn)};
R.emit=(ev,data)=>{for(const fn of subs[ev]||[])try{fn(data)}catch(e){console.error(e)}};

/* ---------- state & storage ---------- */
/* habit: {id,name,icon,order,created:'YYYY-MM-DD',done:{'YYYY-MM-DD':1}} */
const LS='ritual.v1';
R.LS=LS;
R.state={habits:[],sel:R.today(),tab:'today',mode:'local'};
try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d&&Array.isArray(d.habits))R.state.habits=d.habits}catch(e){}
R.saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({habits:R.state.habits}))}catch(e){}};
R.clean=h=>{const o={id:h.id,name:h.name,icon:h.icon,order:h.order,created:h.created,done:h.done||{}};if(h.cat)o.cat=h.cat;return o};
R.sync={db:null,base:''};
const q={};
R.persist=h=>{
  R.saveLocal();const {db,base}=R.sync;if(!db)return;
  const data=R.clean(h);
  q[h.id]=(q[h.id]||Promise.resolve()).then(()=>db.doc(base+'/'+h.id).set(data)).catch(()=>R.toast('Nicht synchronisiert','Wird lokal behalten'));
};
R.unpersist=id=>{
  R.saveLocal();const {db,base}=R.sync;if(!db)return;
  q[id]=(q[id]||Promise.resolve()).then(()=>db.doc(base+'/'+id).delete()).catch(()=>{});
};
R.sorted=()=>R.state.habits.slice().sort((a,b)=>(a.order??0)-(b.order??0));
R.find=id=>R.state.habits.find(x=>x.id===id);
R.createHabit=(name,icon)=>{
  const hs=R.state.habits;
  const h={id:R.uid(),name,icon,order:hs.reduce((m,x)=>Math.max(m,x.order??0),0)+1,created:R.today(),done:{}};
  hs.push(h);R.persist(h);R.emit('change');return h;
};
R.removeHabit=id=>{
  const h=R.find(id);if(!h)return null;
  const copy=JSON.parse(JSON.stringify(h));
  R.state.habits=R.state.habits.filter(x=>x.id!==id);R.unpersist(id);R.emit('change');
  return copy;
};
R.restoreHabit=copy=>{R.state.habits.push(copy);R.persist(copy);R.emit('change')};
/* toggle done for day k (default selected day). returns {on,all} */
R.toggle=(id,k=R.state.sel)=>{
  const h=R.find(id);if(!h||k>R.today())return null;
  h.done={...(h.done||{})};const on=!h.done[k];
  if(on)h.done[k]=1;else delete h.done[k];
  R.persist(h);
  const all=on&&R.stats.dayFrac(k)===1;
  const res={h,k,on,all,streak:R.stats.streak(h)};
  R.emit('toggle',res);
  return res;
};

/* ---------- stats ---------- */
const S=R.stats={};
S.active=k=>R.state.habits.filter(h=>(h.created||k)<=k);
/* streak with a grace day: one missed day is bridged if the day before it was done (at most one per 7 counted days).
   So a forgotten day can still be saved by ticking today or by filling it in. */
S.streak=h=>{const D=h.done||{},has=d=>!!D[R.K(d)];let d=new Date(),n=0,joker=-99;
  if(!has(d))d=R.add(d,-1);
  for(;;){if(has(d)){n++;d=R.add(d,-1);continue}
    const p=R.add(d,-1);if(has(p)&&n-joker>=7&&(n>0||R.K(d)===R.K(R.add(new Date(),-1)))){joker=n;d=p;continue}
    break}
  return n};
S.atRisk=h=>{const t=new Date(),y=R.add(t,-1);return !h.done?.[R.K(t)]&&!h.done?.[R.K(y)]&&!!h.done?.[R.K(R.add(t,-2))]};
S.best=h=>{let b=0,c=0,prev=null;for(const k of Object.keys(h.done||{}).sort()){c=(prev&&R.K(R.add(R.P(prev),1))===k)?c+1:1;b=Math.max(b,c);prev=k}return b};
S.total=h=>Object.keys(h.done||{}).length;
S.dayFrac=k=>{const a=S.active(k);if(!a.length)return 0;return a.filter(h=>h.done?.[k]).length/a.length};
S.perfect=()=>{let d=new Date();if(S.dayFrac(R.K(d))<1)d=R.add(d,-1);let n=0;while(S.active(R.K(d)).length&&S.dayFrac(R.K(d))===1){n++;d=R.add(d,-1)}return n};
S.weekPct=()=>{const m=R.monday(new Date()),t=R.today();let tot=0,ok=0;for(let d=m;R.K(d)<=t;d=R.add(d,1)){const k=R.K(d);for(const h of S.active(k)){tot++;if(h.done?.[k])ok++}}return tot?Math.round(ok/tot*100):0};
S.rate=(h,days=30)=>{let ok=0,n=0;for(let i=0;i<days;i++){const k=R.K(R.add(new Date(),-i));if((h.created||k)>k)break;n++;if(h.done?.[k])ok++}return n?Math.round(ok/n*100):0};
S.since=()=>R.state.habits.map(h=>h.created).filter(Boolean).sort()[0]||null;

/* ---------- preferences ---------- */
/* R.prefs.get(key) / R.prefs.get() -> copy of all; R.prefs.set(key,value) persists to 'ritual.prefs' and emits 'prefs' {key,value}.
   keys: haptics (bool, default true), since ('YYYY-MM-DD', first time this browser opened Ritual) */
const PK='ritual.prefs',PDEF={haptics:true};
const prefs={...PDEF};
const savePrefs=()=>{try{localStorage.setItem(PK,JSON.stringify(prefs))}catch(e){}};
try{const p=JSON.parse(localStorage.getItem(PK)||'null');if(p&&typeof p==='object'&&!Array.isArray(p))Object.assign(prefs,p)}catch(e){}
if(typeof prefs.since!=='string'||!/^\d{4}-\d\d-\d\d$/.test(prefs.since)){prefs.since=R.today();savePrefs()}
R.prefs={KEY:PK,defaults:{...PDEF},
  get:k=>k==null?{...prefs}:(k in prefs?prefs[k]:PDEF[k]),
  set:(k,v)=>{if(prefs[k]===v)return v;prefs[k]=v;savePrefs();R.emit('prefs',{key:k,value:v});return v}};
R.num=n=>Number(n||0).toLocaleString('de-DE');

/* ---------- haptics ---------- */
/* kinds: 'tap' (selection), 'on' (check), 'success' (all done / milestone), 'warn' (destructive). Silent when prefs.haptics is off. */
const hl=document.createElement('label');hl.setAttribute('aria-hidden','true');hl.style.cssText='position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';hl.innerHTML='<input type="checkbox" switch tabindex="-1">';
if(document.body)document.body.append(hl);else document.addEventListener('DOMContentLoaded',()=>document.body.append(hl));
const VIB={tap:8,on:12,success:[14,70,22],warn:[20,40,20]};
R.buzz=(kind='tap')=>{
  if(!prefs.haptics)return;
  if(typeof kind==='boolean')kind=kind?'success':'on';
  try{if(navigator.vibrate&&navigator.vibrate(VIB[kind]||10))return}catch(e){}
  try{hl.click()}catch(e){}
};

/* ---------- sheet ---------- */
/* Physical bottom sheet: JS spring drives sheet, scrim and the scaled-back app from one value (SH.y, px from rest).
   Drag from the grabber (pointer) or anywhere on the sheet while it is scrolled to the top (touch). */
const byId=id=>document.getElementById(id);
const appEl=()=>byId('app')||R.$('.app');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const SH={state:'closed',y:0,h:0,raf:0,safety:0,trigger:null};
const SPR={open:{k:430,z:.9},back:{k:520,z:.74},close:{k:560,z:1}};
function paint(y){
  SH.y=y;const sheet=byId('sheet'),scrim=byId('scrim');if(!sheet)return;
  const h=SH.h||sheet.offsetHeight||1,p=clamp(1-y/h,0,1);
  sheet.style.transform=`translate3d(0,${y.toFixed(2)}px,0)`;
  if(scrim)scrim.style.opacity=p.toFixed(3);
  const a=appEl();if(a&&!R.reduce){
    if(p>.001){a.style.transform=`scale(${(1-.04*p).toFixed(4)})`;a.style.borderRadius=(16*p).toFixed(1)+'px'}
    else{a.style.transform='';a.style.borderRadius=''}}
}
function spring(to,v0,o,done){
  cancelAnimationFrame(SH.raf);SH.raf=0;
  if(R.reduce){paint(to);done&&done();return}
  let x=SH.y,v=v0||0,last=performance.now();const k=o.k,c=2*o.z*Math.sqrt(k);
  const step=t=>{
    const dt=clamp((t-last)/1000,0,.05);last=t;const n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;
    for(let i=0;i<n;i++){v+=(-k*(x-to)-c*v)*h;x+=v*h}
    if(Math.abs(x-to)<.5&&Math.abs(v)<14){SH.raf=0;paint(to);done&&done();return}
    paint(x);SH.raf=requestAnimationFrame(step);
  };
  SH.raf=requestAnimationFrame(step);
}
function labelSheet(){
  const sheet=byId('sheet'),hd=byId('sb').querySelector('h1,h2,h3');
  sheet.removeAttribute('aria-labelledby');sheet.removeAttribute('aria-label');
  if(hd){if(!hd.id)hd.id='sheet-title';sheet.setAttribute('aria-labelledby',hd.id)}else sheet.setAttribute('aria-label','Dialog');
}
R.openSheet=(html,after)=>{
  const sw=byId('sw'),sheet=byId('sheet'),sb=byId('sb');
  clearTimeout(SH.safety);
  const was=SH.state;
  if(was==='closed'){const ae=document.activeElement;SH.trigger=ae&&ae!==document.body&&!sheet.contains(ae)?ae:null}
  sb.innerHTML=html;labelSheet();
  sw.hidden=false;SH.state='open';sw.classList.add('open');
  const a=appEl();if(a)a.inert=true;
  try{if(!sheet.contains(document.activeElement))sheet.focus({preventScroll:true})}catch(e){}
  sheet.scrollTop=0;
  after&&after(sb);
  SH.h=sheet.offsetHeight||SH.h;
  if(was==='closed')paint(SH.h+24);
  if(was==='open'&&!R.reduce&&sb.animate)sb.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'});
  spring(0,0,SPR.open);
};
R.closeSheet=v0=>{
  if(SH.state!=='open')return;
  SH.state='closing';
  const sw=byId('sw'),sheet=byId('sheet');sw.classList.remove('open');
  try{document.activeElement&&sheet.contains(document.activeElement)&&document.activeElement.blur()}catch(e){}
  SH.h=sheet.offsetHeight||SH.h;
  const fin=()=>{
    if(SH.state!=='closing')return;
    cancelAnimationFrame(SH.raf);SH.raf=0;clearTimeout(SH.safety);SH.state='closed';
    sw.hidden=true;byId('sb').innerHTML='';sheet.style.transform='';byId('scrim').style.opacity='';
    const a=appEl();if(a){a.style.transform='';a.style.borderRadius='';a.inert=false}
    const t=SH.trigger;SH.trigger=null;
    if(t&&t.isConnected&&!t.closest('[hidden]'))try{t.focus({preventScroll:true})}catch(e){}
    R.emit('sheetclosed');
  };
  if(R.reduce){paint(SH.h+24);setTimeout(fin,0);return}
  spring(SH.h+24,typeof v0==='number'?v0:0,SPR.close,fin);
  SH.safety=setTimeout(fin,800);
};
R.sheetOpen=()=>SH.state==='open';
/* R.sheetEl() -> the sheet body element (#sb) while a sheet is open, else null */
R.sheetEl=()=>SH.state==='open'?byId('sb'):null;

function initSheet(){
  const sheet=byId('sheet'),gz=byId('gz'),scrim=byId('scrim');if(!sheet||sheet.dataset.ready)return;sheet.dataset.ready='1';
  scrim.addEventListener('click',()=>R.closeSheet());
  const rub=o=>{const d=Math.min(SH.h||400,360);return -(1-1/(-o*.55/d+1))*d};
  let d=null,gzMoved=false;
  const begin=y=>{cancelAnimationFrame(SH.raf);SH.raf=0;SH.h=sheet.offsetHeight||SH.h;d={y0:y,base:Math.max(0,SH.y),s:[[performance.now(),y]],moved:false};const a=appEl();if(a)a.style.willChange='transform'};
  const move=y=>{if(!d)return;const raw=d.base+(y-d.y0);if(Math.abs(y-d.y0)>4)d.moved=true;paint(raw<0?rub(raw):raw);d.s.push([performance.now(),y]);if(d.s.length>8)d.s.shift()};
  const end=()=>{
    if(!d)return;const s=d.s,now=performance.now();gzMoved=d.moved;d=null;
    const a=appEl();if(a)a.style.willChange='';
    let i=s.length-1;while(i>0&&(now-s[i-1][0]<100||i===s.length-1))i--;
    const dt=(s[s.length-1][0]-s[i][0])||1,v=s.length>1?(s[s.length-1][1]-s[i][1])/dt*1000:0; /* px/s */
    const y=SH.y,h=SH.h||1;
    if(SH.state!=='open')return;
    if((v>480&&y>6)||(y+Math.max(v,0)*.12>h*.42&&v>-250)){R.buzz('tap');R.closeSheet(Math.max(v,0))}
    else spring(0,y<0?0:Math.min(v,0),SPR.back);
  };
  /* grabber: any pointer type */
  gz.addEventListener('pointerdown',e=>{if(SH.state!=='open'||e.button>0)return;begin(e.clientY);try{gz.setPointerCapture(e.pointerId)}catch(_){}});
  gz.addEventListener('pointermove',e=>{if(d)move(e.clientY)});
  gz.addEventListener('pointerup',end);gz.addEventListener('pointercancel',end);
  gz.addEventListener('click',()=>{if(gzMoved){gzMoved=false;return}R.closeSheet()});
  /* body: touch, only when scrolled to the top and pulling down (or when nothing scrolls) */
  let tr=null;
  sheet.addEventListener('touchstart',e=>{
    tr=null;if(SH.state!=='open'||e.touches.length>1||gz.contains(e.target))return;
    const ta=e.target.closest&&e.target.closest('textarea,input[type=range],[data-nodrag]');
    if(ta&&(ta.matches('input[type=range],[data-nodrag]')||ta.scrollHeight>ta.clientHeight+1))return;
    const t=e.touches[0];tr={x:t.clientX,y:t.clientY,mode:'maybe'};
  },{passive:true});
  sheet.addEventListener('touchmove',e=>{
    if(!tr)return;const t=e.touches[0],dx=t.clientX-tr.x,dy=t.clientY-tr.y;
    if(tr.mode==='maybe'){
      if(Math.abs(dy)<6&&Math.abs(dx)<6)return;
      const scrollable=sheet.scrollHeight>sheet.clientHeight+1;
      if(Math.abs(dx)>Math.abs(dy)||!(sheet.scrollTop<=0&&(dy>0||!scrollable))){tr=null;return}
      tr.mode='drag';begin(t.clientY);
    }
    if(e.cancelable)e.preventDefault();move(t.clientY);
  },{passive:false});
  const tend=()=>{if(tr&&tr.mode==='drag')end();tr=null};
  sheet.addEventListener('touchend',tend);sheet.addEventListener('touchcancel',tend);
  /* keyboard: Escape closes, Tab stays inside */
  document.addEventListener('keydown',e=>{
    if(SH.state!=='open')return;
    if(e.key==='Escape'){e.preventDefault();R.closeSheet();return}
    if(e.key!=='Tab')return;
    const f=Array.from(sheet.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(x=>x.getClientRects().length);
    const ae=document.activeElement;
    if(!f.length){e.preventDefault();sheet.focus();return}
    if(!sheet.contains(ae)||ae===sheet){e.preventDefault();(e.shiftKey?f[f.length-1]:f[0]).focus();return}
    if(e.shiftKey&&ae===f[0]){e.preventDefault();f[f.length-1].focus()}
    else if(!e.shiftKey&&ae===f[f.length-1]){e.preventDefault();f[0].focus()}
  });
  /* keyboard avoidance: --kb (px hidden by the software keyboard) and --vvh (visible height) */
  const root=document.documentElement;
  if(window.visualViewport){const vv=window.visualViewport;
    const f=()=>{root.style.setProperty('--kb',Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop))+'px');root.style.setProperty('--vvh',Math.round(vv.height)+'px')};
    vv.addEventListener('resize',f);vv.addEventListener('scroll',f);f()}
  sheet.addEventListener('focusin',e=>{
    const t=e.target;if(!t.matches||!t.matches('input,textarea,select'))return;
    setTimeout(()=>{if(document.activeElement!==t)return;const r=t.getBoundingClientRect(),vv=window.visualViewport,top=vv?vv.offsetTop:0,bot=vv?vv.offsetTop+vv.height:innerHeight;
      if(r.bottom>bot-16||r.top<top+8)t.scrollIntoView({block:'center',behavior:R.reduce?'auto':'smooth'})},360);
  });
}

/* ---------- toast (top banner) ---------- */
let undoFn=null,tAnim=null,tTimer=0;
function toastHide(){
  const el=byId('toast');if(!el)return;undoFn=null;
  if(tAnim){tAnim.onfinish=null;tAnim.cancel();tAnim=null}clearTimeout(tTimer);
  el.style.transition='';el.style.transform='';el.classList.remove('in');
}
R.toastHide=toastHide;
R.toast=(title,sub,icon,undo)=>{
  const el=byId('toast');if(!el)return;
  const ti=byId('toast-i'),bar=byId('toast-bar');
  ti.innerHTML=icon?R.svg(icon,18,2):'';el.classList.toggle('noi',!icon);
  byId('toast-t').innerHTML=`<b>${R.esc(title)}</b>${sub?`<small>${R.esc(sub)}</small>`:''}`;
  undoFn=typeof undo==='function'?undo:null;byId('toast-b').hidden=!undoFn;el.classList.toggle('undo',!!undoFn);
  const dur=undoFn?5000:2600,was=el.classList.contains('in');
  el.style.transition='';el.style.transform='';el.classList.add('in');
  if(was&&!R.reduce&&el.animate)el.animate([{transform:'scale(.96)'},{transform:'none'}],{duration:340,easing:'cubic-bezier(.34,1.56,.64,1)'});
  if(tAnim){tAnim.onfinish=null;tAnim.cancel();tAnim=null}clearTimeout(tTimer);
  if(bar&&bar.animate){tAnim=bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:dur,easing:'linear',fill:'forwards'});tAnim.onfinish=toastHide}
  else tTimer=setTimeout(toastHide,dur);
};
function initToast(){
  const el=byId('toast');if(!el||el.dataset.ready)return;el.dataset.ready='1';
  byId('toast-b').addEventListener('click',()=>{const f=undoFn;R.buzz('tap');toastHide();f&&f()});
  let d=null;
  el.addEventListener('pointerdown',e=>{if(!el.classList.contains('in')||e.target.closest('button')||e.button>0)return;
    d={y0:e.clientY,s:[[performance.now(),e.clientY]]};el.style.transition='none';tAnim&&tAnim.pause();try{el.setPointerCapture(e.pointerId)}catch(_){}});
  el.addEventListener('pointermove',e=>{if(!d)return;const dy=e.clientY-d.y0;el.style.transform=`translateY(${dy<0?dy:Math.sqrt(dy)*2.4}px)`;d.s.push([performance.now(),e.clientY]);if(d.s.length>6)d.s.shift()});
  const end=()=>{if(!d)return;const s=d.s,dy=s[s.length-1][1]-d.y0,dt=(s[s.length-1][0]-s[0][0])||1,v=(s[s.length-1][1]-s[0][1])/dt*1000;d=null;
    if(dy<-26||(v<-450&&dy<0))toastHide();else{el.style.transition='';el.style.transform='';tAnim&&tAnim.play()}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}

/* ---------- navigation ---------- */
R.views={};  /* each: {title, icon, render()} registered by its own file */
R.TABS=[['today','Heute',R.UI.today],['hist','Verlauf',R.UI.grid],['set','Einstellungen',R.UI.gear]];
R.render=()=>{const v=R.views[R.state.tab];v&&v.render()};
const scrollMem={},tabIdx=t=>R.TABS.findIndex(([k])=>k===t);
/* scroll offsets of a view and every nested scroller (views may scroll inside their own pages) */
function scrollers(v){const out=[];if(!v)return out;const w=document.createTreeWalker(v,NodeFilter.SHOW_ELEMENT);let n=v;
  while(n){if(n.scrollTop>0||n.scrollLeft>0)out.push([n,n.scrollTop,n.scrollLeft]);n=w.nextNode()}return out}
R.go=t=>{
  const st=R.state,to=R.$('#v-'+t);if(!to)return;
  if(t===st.tab){
    /* tapping the active tab: back to the top (view and visible nested vertical scrollers) */
    const b=R.reduce?'auto':'smooth';
    for(const [el,top] of scrollers(to))if(top>0&&el.getClientRects().length)el.scrollTo({top:0,behavior:b});
    R.emit('tabreselect',t);return}
  const prev=st.tab,from=R.$('#v-'+prev);
  if(from&&!from.hidden)scrollMem[prev]=scrollers(from);
  st.tab=t;
  for(const [k] of R.TABS){const v=R.$('#v-'+k),b=R.$(`.tab[data-t="${k}"]`);
    if(v){if(v.getAnimations)v.getAnimations().forEach(a=>a.cancel());v.classList.remove('leaving');if(k!==t&&k!==prev)v.hidden=true}
    if(b){b.setAttribute('aria-selected',k===t);b.tabIndex=k===t?0:-1}}
  to.hidden=false;R.render();
  for(const [el,top,left] of scrollMem[t]||[])if(el.isConnected&&to.contains(el)){el.scrollTop=top;el.scrollLeft=left}
  if(!from||R.reduce||!to.animate){if(from)from.hidden=true}
  else{
    from.classList.add('leaving');
    const out=from.animate([{opacity:1},{opacity:0}],{duration:110,easing:'ease-out'});
    out.onfinish=()=>{from.hidden=true;from.classList.remove('leaving')};
    const dir=tabIdx(t)>tabIdx(prev)?1:-1;
    to.animate([{opacity:0,transform:`translate3d(${dir*10}px,0,0)`},{opacity:1,transform:'none'}],{duration:200,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  R.emit('tab',t);
};

function initShell(){initSheet();initToast()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initShell);else initShell();

/* ---------- demo data ---------- */
R.loadDemo=()=>{
  const spec=[['Wasser trinken','drop',.92,9],['10 Seiten lesen','book',.78,5],['Training','lift',.6,2],['Meditieren','wind',.72,12],['Vor 23 Uhr ins Bett','moon',.55,0]];
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const start=R.K(R.add(new Date(),-84));
  for(const [n,i,p,run] of spec){if(R.state.habits.some(h=>h.name===n))continue;const h=R.createHabit(n,i);h.created=start;
    for(let d=1;d<=84;d++){const k=R.K(R.add(new Date(),-d));if(d<=run||(d>run+1&&rnd()<p))h.done[k]=1}
    if(n==='Wasser trinken')h.done[R.today()]=1;R.persist(h)}
  R.state.sel=R.today();R.emit('change');
};
})();
