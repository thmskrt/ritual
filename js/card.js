/* Ritual — the metal card. Owns: R.card.mount(container), R.card.update(celebrate), R.card.shine(), R.card.tier()

   Status tiers (the card's metal evolves with consistency)
   Measure: total number of perfect days ever (days on which every habit that existed that day was ticked off).
   Perfect days are counted, not required in a row, so one missed day never takes status away.
     Graphit   0+ perfect days   bead-blasted matte graphite, coarse engraving
     Titan     7+ perfect days   brighter brushed titanium, crisp bevel
     Obsidian 30+ perfect days   deep polished black, gloss reflection, finer engraving
   The highest tier ever shown is remembered in localStorage 'ritual.tier'; reaching a higher one plays a one-time reveal. */
(function(){
const R=window.R;
const card=R.card={};
const TIERS=[
  {key:'graphit',name:'Graphit',min:0,dens:.8,sw:.6},
  {key:'titan',name:'Titan',min:7,dens:1,sw:.5},
  {key:'obsidian',name:'Obsidian',min:30,dens:1.45,sw:.36}
];
const TK='ritual.tier';
let el=null,wrap=null,flip=null,flipped=false,curTier=null,num=null,shownV=0,raf=0,revealT=0;
const $c=s=>el&&el.querySelector(s);

/* ---------- guilloché: deterministic security engraving (rosette + wave bands) ---------- */
function guilloche(t){
  const f=n=>n.toFixed(1),P=[],d=t.dens;
  const curve=(fn,steps)=>{let s='';for(let i=0;i<=steps;i++){const [x,y]=fn(i/steps);s+=(i?'L':'M')+f(x)+' '+f(y)}return s};
  const ring=(cx,cy,n,r0,amp,k,amp2,k2,steps)=>{for(let i=0;i<n;i++){const ph=i/n*Math.PI*2/k;
    P.push(curve(u=>{const a=u*Math.PI*2,r=r0+amp*Math.sin(k*(a+ph))+amp2*Math.sin(k2*(a-ph*2));return[cx+Math.cos(a)*r,cy+Math.sin(a)*r]},steps)+'Z')}};
  /* rosette, upper right, bleeding off the edge: two woven rings around a fine core */
  ring(326,92,Math.round(16*d),76,15,8,4,24,240);
  ring(326,92,Math.round(12*d),44,10,6,2.5,18,180);
  ring(326,92,Math.round(7*d),22,7,10,0,1,120);
  /* fond: long low waves across the field */
  for(let j=0,n=Math.round(11*d);j<n;j++){const y0=20+j*(120/n);P.push(curve(u=>{const x=-10+u*420;return[x,y0+15*Math.sin(x/88+j*.55)+4*Math.sin(x/23+j)]},90))}
  /* ribbon: twisted band along the bottom, swelling and pinching */
  for(let j=0,n=Math.round(22*d);j<n;j++){const o=j-(n-1)/2,sp=46/n;
    P.push(curve(u=>{const x=-10+u*420;return[x,200+o*sp*(.55+.45*Math.sin(x/61))+7*Math.sin(x/29+j*.3)]},120));
    P.push(curve(u=>{const x=-10+u*420;return[x,200+o*sp*(.55+.45*Math.sin(x/61))-7*Math.sin(x/29+j*.3)]},120))}
  return `<defs><g id="c-gp" fill="none" stroke-width="${t.sw}">${P.map(p=>`<path d="${p}"/>`).join('')}</g></defs>
    <use href="#c-gp" class="gd" stroke="#000" transform="translate(.35 .6)"/><use href="#c-gp" class="gl" stroke="#fff"/>`;
}

/* ---------- tiers ---------- */
function perfectTotal(){
  const S=R.stats,first=S.since();if(!first)return 0;
  const t=R.today();let n=0;
  for(let d=R.P(first);R.K(d)<=t;d=R.add(d,1)){if(S.dayFrac(R.K(d))===1)n++}
  return n;
}
function tierInfo(){
  const n=perfectTotal();let i=0;
  while(i<TIERS.length-1&&n>=TIERS[i+1].min)i++;
  const T=TIERS[i],N=TIERS[i+1]||null;
  return{i,key:T.key,name:T.name,next:N?N.name:null,progress:N?(n-T.min)/(N.min-T.min):1,count:n,need:N?N.min-n:0,nextAt:N?N.min:T.min};
}
card.tier=()=>{const x=tierInfo();return{name:x.name,next:x.next,progress:x.progress,key:x.key,count:x.count,need:x.need}};
function storedTier(){try{return TIERS.findIndex(t=>t.key===localStorage.getItem(TK))}catch(e){return-1}}
function storeTier(i){try{localStorage.setItem(TK,TIERS[i].key)}catch(e){}}
function applyTier(x){
  if(curTier===x.key)return;
  for(const t of TIERS)el.classList.toggle('t-'+t.key,t.key===x.key);
  $c('.gu').innerHTML=guilloche(TIERS[x.i]);
  curTier=x.key;
}
function visible(){return el&&el.isConnected&&el.offsetParent!==null&&!document.hidden}
function scheduleReveal(x){
  clearTimeout(revealT);let tries=0;
  const go=()=>{
    const toastBusy=document.querySelector('#toast.in');
    if((toastBusy||!visible()||R.sheetOpen&&R.sheetOpen())&&tries++<24){revealT=setTimeout(go,500);return}
    if(!visible())return;  /* try again on the next update */
    storeTier(x.i);
    el.classList.remove('reveal');void el.offsetWidth;el.classList.add('reveal');card.shine();
    R.buzz('success');
    R.toast('Neuer Status: '+x.name,`${x.count} perfekte Tage. Deine Karte ist jetzt ${x.name}.`,R.UI.star);
    setTimeout(()=>el.classList.remove('reveal'),1800);
  };
  revealT=setTimeout(go,450);
}

/* ---------- markup ---------- */
const DIG='<span class="st">'+[0,1,2,3,4,5,6,7,8,9,0].map(n=>`<span>${n}</span>`).join('')+'</span>';
card.mount=container=>{
  container.innerHTML=`<div class="cw" id="cw">
  <button class="card" id="card" type="button" aria-pressed="false" aria-label="Kartenrückseite zeigen" aria-describedby="c-sr">
   <span class="lift"><span class="flip">
    <span class="face front">
      <svg class="gu" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>
      <span class="cin">
        <span class="ctop"><span class="etch mark">Ritual</span><span class="etch tier" id="c-tier"></span></span>
        <span class="cmid">
          <span class="big" aria-hidden="true"><span class="od">${DIG}</span><span class="od">${DIG}</span><span class="od">${DIG}</span><small>%</small></span>
          <span class="clab etch" id="c-lab"></span>
        </span>
        <span class="ctrack" id="c-track"></span>
        <span class="cbot">
          <span><span class="etch">Serie</span><b id="c-perf">0</b></span>
          <span><span class="etch">Woche</span><b id="c-week">0 %</b></span>
          <span class="r"><span class="etch">Tag</span><b id="c-day">001</b></span>
        </span>
      </span>
      <span class="spec"></span><span class="sheen"></span>
    </span>
    <span class="face back">
      <span class="stripe"></span>
      <span class="bin">
        <span class="bs-top">
          <span class="bs-tier"><span class="k">Dein Status</span><b id="c-tl">Graphit</b><span class="s" id="c-tn"></span><span class="tgroove"><i id="c-tp"></i></span></span>
          <span class="panel"><span class="k">Diese Woche</span><span class="bars" id="c-bars"></span></span>
        </span>
        <span class="bs-row">
          <span><b id="c-best">0</b><span class="k">Rekord in Tagen</span></span>
          <span><b id="c-tot">0</b><span class="k">Abgehakt</span></span>
          <span><b id="c-since">Heute</b><span class="k">Dabei seit</span></span>
        </span>
      </span>
      <span class="spec"></span><span class="sheen"></span>
    </span>
    <span class="edge l"></span><span class="edge r"></span>
   </span></span>
  </button>
  <span class="c-sr" id="c-sr"></span>
  </div>`;
  wrap=container.querySelector('.cw');el=wrap.querySelector('.card');flip=el.querySelector('.flip');
  num=[...el.querySelectorAll('.od')];
  bindPointer();
  el.addEventListener('click',e=>{if(e.detail&&moved){moved=false;return}toggleFlip()});
};
/* ---------- odometer: wheels with real carry (the higher wheel only turns while the lower goes 9 -> 0) ---------- */
function setNum(v){
  const m10=x=>x-10*Math.floor(x/10);
  const p1=m10(v),t10=Math.floor(v/10+1e-9)+Math.max(0,p1-9),t100=Math.floor(v/100+1e-9)+Math.max(0,m10(t10)-9);
  const pos=[m10(t100),m10(t10),p1];
  const wH=Math.min(1,Math.max(0,t100)),ws=[wH,Math.max(wH,Math.min(1,t10)),1];
  for(let w=0;w<3;w++){const o=num[w];
    o.firstChild.style.transform=`translate3d(0,${(-pos[w]).toFixed(3)}em,0)`;
    o.style.setProperty('--w',ws[w].toFixed(3));o.style.opacity=ws[w].toFixed(3)}
}
function tweenNum(to){
  cancelAnimationFrame(raf);const from=shownV;
  if(R.reduce||from===to){shownV=to;setNum(to);return}
  const dur=Math.min(1100,520+Math.abs(to-from)*9),t0=performance.now();
  const ease=k=>k<.5?4*k*k*k:1-(-2*k+2)**3/2;   /* engage, run, lock */
  const step=t=>{const k=Math.min(1,(t-t0)/dur);shownV=from+(to-from)*ease(k);setNum(shownV);
    if(k<1)raf=requestAnimationFrame(step);else{shownV=to;setNum(to)}};
  raf=requestAnimationFrame(step);
}
/* small counters tick through integers */
function tick(id,to,fmt=n=>n){
  const e=$c('#'+id);if(!e)return;const from=+e.dataset.v||0;e.dataset.v=to;
  if(R.reduce||from===to){e.textContent=fmt(to);return}
  const dur=480,t0=performance.now();
  const f=t=>{const k=Math.min(1,(t-t0)/dur),v=Math.round(from+(to-from)*(1-(1-k)**3));e.textContent=fmt(v);if(k<1)requestAnimationFrame(f)};
  requestAnimationFrame(f);
}

/* ---------- light & tilt ---------- */
let moved=false,drag=null,box=null,rafL=0,pend=null;
const MAX=6;
function park(){return{x:.22,y:.12,on:false}}
function paint(){
  rafL=0;if(!pend)return;const {x,y,on}=pend;
  const tilt=on&&!R.reduce;
  const rx=tilt?((.5-y)*2*MAX):0,ry=tilt?((x-.5)*2*MAX):0,s=drag?.985:1;
  el.style.transform=`rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${s})`;
  const tr=`translate3d(${((x-.5)*50).toFixed(2)}%,${((y-.5)*50).toFixed(2)}%,0)`;
  el.querySelectorAll('.spec').forEach(sp=>{sp.style.transform=tr;sp.style.opacity=on?'1':''});
  el.classList.toggle('lit',on);
}
function setLight(e,on){
  box=box||wrap.getBoundingClientRect();
  const x=Math.min(1,Math.max(0,(e.clientX-box.left)/box.width)),y=Math.min(1,Math.max(0,(e.clientY-box.top)/box.height));
  pend={x,y,on};if(!rafL)rafL=requestAnimationFrame(paint);
}
function release(){
  drag=null;box=null;
  el.style.transition='transform .62s cubic-bezier(.3,1.35,.5,1)';
  el.querySelectorAll('.spec').forEach(sp=>sp.style.transition='transform .7s var(--ease),opacity .5s');
  pend={...park()};if(!rafL)rafL=requestAnimationFrame(paint);
}
function follow(){
  el.style.transition='transform .14s cubic-bezier(.2,.8,.2,1)';
  el.querySelectorAll('.spec').forEach(sp=>sp.style.transition='transform .1s linear,opacity .25s');
}
function bindPointer(){
  el.addEventListener('pointerdown',e=>{
    if(e.button>0)return;moved=false;box=wrap.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};follow();setLight(e,true);
  });
  el.addEventListener('pointermove',e=>{
    if(drag&&e.pointerId===drag.id){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>9)moved=true;setLight(e,true)}
    else if(!drag&&e.pointerType==='mouse'){follow();box=null;setLight(e,true)}
  });
  el.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id){drag=null;e.pointerType==='mouse'?setLight(e,true):release()}});
  el.addEventListener('pointercancel',()=>{moved=true;release()});    /* page took over (vertical scroll) */
  el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){drag=null;release()}});
  el.addEventListener('contextmenu',e=>e.preventDefault());
}

/* ---------- flip ---------- */
let flipT=0;
function toggleFlip(){
  flipped=!flipped;R.buzz('tap');
  el.setAttribute('aria-pressed',flipped);
  if(R.reduce){                                   /* crossfade, no rotation */
    el.classList.add('xf');el.classList.toggle('flipped',flipped);
    const [a,b]=flipped?['.front','.back']:['.back','.front'],o={duration:240,easing:'ease'};
    $c(a).animate([{opacity:1},{opacity:0}],o);
    $c(b).animate([{opacity:0},{opacity:1}],o).onfinish=()=>el.classList.remove('xf');
  }else{
    clearTimeout(flipT);
    if(!el.classList.contains('f3d')){flip.style.transition='none';el.classList.add('f3d');void flip.offsetWidth;flip.style.transition=''}
    el.classList.toggle('flipped',flipped);
    flipT=setTimeout(()=>{flip.style.transition='none';el.classList.remove('f3d');void flip.offsetWidth;flip.style.transition=''},700);
  }
  describe();
}

/* ---------- data ---------- */
const DE={day:'numeric',month:'long',year:'numeric'};
let last={};
function describe(){
  const L=last;if(!L.lab)return;
  wrap.querySelector('#c-sr').textContent=flipped
    ?`Rückseite. Rekord ${L.best} Tage, ${L.tot} abgehakt, Mitglied seit ${L.since}. Status ${L.tier.name}${L.tier.next?`, noch ${L.tier.need} perfekte Tage bis ${L.tier.next}`:''}.`
    :`Status ${L.tier.name}. ${L.pct} Prozent. ${L.lab}. Serie ${L.perf} perfekte Tage, Woche ${L.week} Prozent.`;
}
card.shine=()=>{if(R.reduce||!el)return;el.classList.remove('shine');void el.offsetWidth;el.classList.add('shine');
  clearTimeout(card.shine.t);card.shine.t=setTimeout(()=>el.classList.remove('shine'),1500)};
card.update=celebrate=>{
  if(!el)return;
  const S=R.stats,k=R.state.sel,t=R.today(),hs=R.state.habits,a=S.active(k),ok=a.filter(h=>h.done?.[k]).length;
  const pct=a.length?Math.round(ok/a.length*100):0,isT=k===t,full=pct===100&&a.length>0;
  tweenNum(pct);

  /* tier */
  const x=tierInfo();applyTier(x);
  const st=storedTier();
  if(st<0&&x.i===0)storeTier(0);
  else if(x.i>st)scheduleReveal(x);
  $c('#c-tier').textContent=x.name;

  /* label + track */
  const lab=!hs.length?'Noch keine Gewohnheiten':!a.length?'An diesem Tag noch nichts geplant':full?(isT?'Heute komplett':'Tag komplett'):`${ok} von ${a.length} ${isT?'heute':'an diesem Tag'}`;
  const le=$c('#c-lab');if(le.textContent!==lab){le.textContent=lab;if(!R.reduce&&celebrate!==undefined){le.classList.remove('swap');void le.offsetWidth;le.classList.add('swap')}}
  const tr=$c('#c-track'),n=a.length,seg=n>0&&n<=14;
  if(tr.dataset.n!==String(seg?n:0)){tr.dataset.n=seg?n:0;tr.classList.toggle('seg',seg);tr.innerHTML=seg?'<i></i>'.repeat(n):'<i></i>'}
  if(seg)tr.querySelectorAll('i').forEach((s,j)=>s.classList.toggle('on',j<ok));
  else tr.firstChild.style.transform=`scaleX(${pct/100})`;
  el.classList.toggle('done',full);

  /* front stats */
  const first=S.since(),dayN=first?Math.round((R.P(t)-R.P(first))/864e5)+1:0;
  tick('c-perf',S.perfect());tick('c-week',S.weekPct(),v=>v+' %');tick('c-day',dayN,v=>v?String(v).padStart(3,'0'):'000');

  /* back */
  const best=hs.reduce((m,h)=>Math.max(m,S.best(h)),0),tot=hs.reduce((m,h)=>m+S.total(h),0);
  tick('c-best',best);tick('c-tot',tot);
  const since=first?R.P(first).toLocaleDateString('de-DE',{month:'short',year:'numeric'}):'Heute';
  $c('#c-since').textContent=since;
  const m=R.monday(new Date());let bars='';
  for(let i=0;i<7;i++){const d=R.add(m,i),dk=R.K(d),fut=dk>t,f=fut?0:S.dayFrac(dk);
    bars+=`<span class="bar${fut?' fut':''}${f===1?' full':''}${dk===t?' now':''}"><i style="--h:${fut?0:Math.max(.06,f)}"></i><em>${R.WD[d.getDay()][0]}</em></span>`}
  $c('#c-bars').innerHTML=bars;
  $c('#c-tl').textContent=x.name;
  $c('#c-tn').textContent=x.next?`Noch ${x.nextAt-x.count} perfekte ${x.nextAt-x.count===1?'Tag':'Tage'} bis ${x.next}`:`${x.count} perfekte Tage · höchster Status`;
  $c('#c-tp').style.transform=`scaleX(${Math.max(0,Math.min(1,x.progress))})`;

  last={pct,lab,perf:S.perfect(),week:S.weekPct(),best,tot,since,tier:x};describe();
  if(celebrate)card.shine();
};
})();
