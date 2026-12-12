/* Ritual — Verlauf view. Owns #v-hist markup: overview, month calendar, 12-week trend, habit list,
   and a pushed habit-detail screen (navigation stack inside the tab, edge-swipe back). */
(function(){
const R=window.R,{$,esc,svg,IC,UI,K,P,add}=R;
const S=R.stats;
const root=$('#v-hist');
const MON=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const MS=['Jan','Feb','März','Apr','Mai','Juni','Juli','Aug','Sep','Okt','Nov','Dez'];
const WDL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
const WD2=['Mo','Di','Mi','Do','Fr','Sa','So'];
const NB=' ';
const pct=(a,b)=>b?Math.round(a/b*100):0;
const mi=d=>(d.getDay()+6)%7;                      /* Monday-based weekday index */
const done=(h,k)=>!!(h.done&&h.done[k]);
const live=(h,k)=>(h.created||k)<=k;               /* habit exists on day k */
const dLong=k=>{const d=P(k),y=d.getFullYear()!==new Date().getFullYear();return d.getDate()+'. '+MON[d.getMonth()]+(y?' '+d.getFullYear():'')};
const ico=(h,s=22)=>svg(IC[h.icon]||IC.leaf,s);
const ARR={up:'<path d="M12 19V5M6 11l6-6 6 6"/>',dn:'<path d="M12 5v14M6 13l6 6 6-6"/>'};

root.classList.add('vl');
root.innerHTML=`<div class="vl-pg vl-l" id="vl-l"><header class="bar"><div><h1>Verlauf</h1><p id="vl-sub"></p></div></header><div id="vl-b"></div></div>
<div class="vl-shade" id="vl-sh" aria-hidden="true"></div>
<div class="vl-pg vl-d" id="vl-d" hidden>
  <nav class="vl-nav" id="vl-nav"><button class="vl-back" id="vl-back" aria-label="Zurück zum Verlauf">${svg(UI.back,24,2.2)}<span>Verlauf</span></button><span class="vl-nt" id="vl-nt"></span><button class="vl-edit" id="vl-edit">Bearbeiten</button></nav>
  <div class="vl-ds" id="vl-ds"></div>
</div>`;
const L=$('#vl-l'),B=$('#vl-b'),D=$('#vl-d'),DS=$('#vl-ds'),SH=$('#vl-sh'),NAV=$('#vl-nav');

/* ---------- aggregate stats ---------- */
function span(from,days,hs=R.state.habits){        /* ok/tot over [from, from+days), never past today */
  const t=R.today();let ok=0,tot=0;
  for(let i=0;i<days;i++){const k=K(add(from,i));if(k>t)break;for(const h of hs)if(live(h,k)){tot++;if(done(h,k))ok++}}
  return{ok,tot};
}
function insight(){
  const hs=R.state.habits,t=R.today(),out=[];
  /* strongest weekday over the last 8 full days-of-week (today excluded: it is not over yet) */
  const n=Array(7).fill(0),ok=Array(7).fill(0);let days=0;
  for(let i=1;i<=56;i++){const d=add(new Date(),-i),k=K(d);let a=0,o=0;for(const h of hs)if(live(h,k)){a++;if(done(h,k))o++}
    if(!a)continue;days++;n[mi(d)]+=a;ok[mi(d)]+=o}
  if(days>=14){const r=n.map((x,i)=>x?ok[i]/x:-1);let b=0,w=0;r.forEach((x,i)=>{if(x>r[b])b=i;if(x>=0&&(r[w]<0||x<r[w]))w=i});
    if(r[b]-r[w]>=.05)out.push(`Dein stärkster Tag: ${WDL[(b+1)%7]} · ${Math.round(r[b]*100)}${NB}%`)}
  /* most consistent habit (needs a second habit to compare with and a week of history) */
  const old=hs.filter(h=>(h.created||t)<=K(add(new Date(),-7)));
  if(old.length>=2){const r=old.map(h=>[h,S.rate(h,30)]).sort((a,b)=>b[1]-a[1]);
    if(r[0][1]>r[1][1])out.push(`Am beständigsten: ${r[0][0].name} · ${r[0][1]}${NB}% in 30 Tagen`)}
  /* clear improvement: last 14 days vs the 14 before, only for habits older than 28 days */
  let up=null;for(const h of hs){if((h.created||t)>K(add(new Date(),-29)))continue;
    const a=span(add(new Date(),-14),14,[h]),b=span(add(new Date(),-28),14,[h]);
    const d=pct(a.ok,a.tot)-pct(b.ok,b.tot);if(d>=15&&(!up||d>up[1]))up=[h,d,pct(a.ok,a.tot),pct(b.ok,b.tot)]}
  if(up)out.push(`${up[0].name} legt zu: ${up[2]}${NB}% statt ${up[3]}${NB}% in zwei Wochen`);
  if(!out.length){
    const since=S.since();
    if(since&&since>K(add(new Date(),-7)))return'Nach ein paar Tagen zeigen sich hier deine Muster.';
    const m=span(add(new Date(),-29),30);return m.tot?`Ø ${pct(m.ok,m.tot)}${NB}% in den letzten 30 Tagen`:'';
  }
  const doy=Math.floor((P(t)-new Date(P(t).getFullYear(),0,1))/864e5);
  return out[doy%out.length];
}

/* ---------- overview ---------- */
function overviewHTML(){
  const hs=R.state.habits,now=new Date(),m=R.monday(now),dow=mi(now),t0=R.today();
  const tw=span(m,7),lw=span(add(m,-7),dow+1),p=pct(tw.ok,tw.tot);
  let delta='';
  if(lw.tot&&tw.tot){const d=p-pct(lw.ok,lw.tot);
    delta=d===0?'Gleich wie letzte Woche':`${svg(d>0?ARR.up:ARR.dn,14,2.2)}${Math.abs(d)} Prozentpunkte ${d>0?'über':'unter'} Vorwoche`}
  else{const since=S.since()||t0,first=since>K(m)?P(since):m;
    delta=since===t0?'Dein erster Tag':K(first)===t0?'Die Woche beginnt heute':`Seit ${WDL[first.getDay()]}`}
  const perf=S.perfect(),best=hs.reduce((n,h)=>Math.max(n,S.best(h)),0),tot=hs.reduce((n,h)=>n+S.total(h),0);
  const ins=insight(),t=R.today();let wb='';
  for(let i=0;i<7;i++){const d=add(m,i),k=K(d),fut=k>t,f=fut?0:S.dayFrac(k);
    wb+=`<span class="${fut?'fu':''}${k===t?' td':''}${!fut&&f===1?' full':''}"><i><b style="height:${Math.round(f*100)}%"></b></i><em>${WD2[i][0]}</em></span>`}
  return `<section class="vl-ov" aria-label="Überblick">
    <div class="vl-hr"><div><p class="vl-k">Diese Woche</p>
    <p class="vl-hero"><b>${p}</b><span>%</span></p></div>
    <div class="vl-wbars" aria-hidden="true">${wb}</div></div>
    <p class="vl-dl">${delta}</p>
    <dl class="vl-led">
      <div><dt>Perfekte Tage in Folge</dt><dd>${perf}</dd></div>
      <div><dt>Längste Serie</dt><dd>${best}<small>${best===1?'Tag':'Tage'}</small></dd></div>
      <div><dt>Abgehakt gesamt</dt><dd>${tot.toLocaleString('de-DE')}</dd></div>
    </dl>
    ${ins?`<p class="vl-ins">${esc(ins)}</p>`:''}
  </section>`;
}

/* ---------- month calendar ---------- */
let mon=null;                                     /* {y,m} shown month */
const mKey=(y,m)=>y*12+m;
function mBounds(){const s=S.since()||R.today(),a=P(s),n=new Date();return[mKey(a.getFullYear(),a.getMonth()),mKey(n.getFullYear(),n.getMonth())]}
function clampMon(){const[lo,hi]=mBounds();if(!mon){const n=new Date();mon={y:n.getFullYear(),m:n.getMonth()}}
  let v=Math.min(hi,Math.max(lo,mKey(mon.y,mon.m)));mon={y:Math.floor(v/12),m:v%12}}
function monthGrid(){
  const{y,m}=mon,t=R.today(),since=S.since()||t,first=new Date(y,m,1),n=new Date(y,m+1,0).getDate(),lead=mi(first);
  let c='',sum=0,cnt=0,perf=0;
  for(let i=0;i<lead;i++)c+='<span class="vl-cd e"></span>';
  for(let d=1;d<=n;d++){const dt=new Date(y,m,d),k=K(dt),fut=k>t,pre=k<since,off=fut||pre;
    const a=off?[]:S.active(k),o=a.filter(h=>done(h,k)).length,f=a.length?o/a.length:0;
    if(!off&&a.length){sum+=f;cnt++;if(f===1)perf++}
    const cls=(fut?' fu':'')+(pre?' pr':'')+(!off&&f===1?' full':'')+(k===t?' td':'');
    const lab=`${WDL[dt.getDay()]}, ${d}. ${MON[m]}${off?'':`: ${o} von ${a.length}`}`;
    c+=`<button class="vl-cd${cls}" data-k="${k}" ${off?'disabled':''} aria-label="${lab}"><span class="vl-rg" style="--p:${f.toFixed(3)}">${d}</span></button>`}
  for(let i=lead+n;i<42;i++)c+='<span class="vl-cd e"></span>';   /* always 6 rows: no layout jump when paging */
  const avg=cnt?Math.round(sum/cnt*100):null;
  const meta=avg==null?'':`Ø ${avg}${NB}%${perf?` · ${perf} ${perf===1?'perfekter Tag':'perfekte Tage'}`:''}`;
  return{c,meta};
}
function calHTML(){
  clampMon();const[lo,hi]=mBounds(),v=mKey(mon.y,mon.m),g=monthGrid();
  return `<section class="vl-sec vl-cal" aria-label="Monat">
    <div class="vl-sh"><div><h2 id="vl-mt">${MON[mon.m]} ${mon.y}</h2><p id="vl-mm">${g.meta}</p></div>
      <div class="vl-arr"><button class="vl-ab" data-dir="-1" aria-label="Voriger Monat" ${v<=lo?'disabled':''}>${svg(UI.back,22,2)}</button><button class="vl-ab" data-dir="1" aria-label="Nächster Monat" ${v>=hi?'disabled':''}>${svg(UI.chev,22,2)}</button></div></div>
    <div class="vl-wk" aria-hidden="true">${WD2.map(x=>`<span>${x}</span>`).join('')}</div>
    <div class="vl-cvp" id="vl-cvp"><div class="vl-cg" id="vl-cg">${g.c}</div></div>
  </section>`;
}
function pageMonth(dir){
  const[lo,hi]=mBounds(),v=mKey(mon.y,mon.m)+dir;if(v<lo||v>hi)return false;
  mon={y:Math.floor(v/12),m:v%12};
  const g=monthGrid(),cg=$('#vl-cg');
  $('#vl-mt').textContent=`${MON[mon.m]} ${mon.y}`;$('#vl-mm').textContent=g.meta;
  const ab=B.querySelectorAll('.vl-ab');ab[0].disabled=v<=lo;ab[1].disabled=v>=hi;
  cg.innerHTML=g.c;
  if(!R.reduce){cg.style.transition='none';cg.style.transform=`translate3d(${dir*48}px,0,0)`;cg.style.opacity='0';void cg.offsetWidth;
    cg.style.transition='transform .34s var(--ease),opacity .26s var(--ease)';cg.style.transform='';cg.style.opacity=''}
  else cg.style.transform='';
  R.buzz('tap');return true;
}

/* ---------- 12-week trend ---------- */
function trendHTML(){
  const W=12,H=112,m0=add(R.monday(new Date()),-(W-1)*7),wk=[];
  for(let i=0;i<W;i++){const m=add(m0,i*7),s=span(m,7);let lab='';
    for(let j=0;j<7;j++){const d=add(m,j);if(d.getDate()===1){lab=MS[d.getMonth()];break}}
    wk.push({p:s.tot?pct(s.ok,s.tot):null,lab,cur:i===W-1})}
  const vals=wk.filter(w=>w.p!=null).map(w=>w.p);
  if(!vals.length)return'';
  const past=wk.slice(0,-1).filter(w=>w.p!=null).map(w=>w.p);
  const avg=past.length?Math.round(past.reduce((a,b)=>a+b,0)/past.length):null;
  const mx=Math.max(...vals);
  const cols=wk.map(w=>w.p==null?'<div class="vl-tc nil"><i style="height:2px"></i></div>'
    :`<div class="vl-tc${w.cur?' cur':''}${w.p===mx&&!w.cur?' mx':''}"><span>${w.p}</span><i style="height:${Math.max(3,Math.round(w.p/100*H))}px"></i></div>`).join('');
  return `<section class="vl-sec" aria-label="Zwölf Wochen">
    <div class="vl-sh"><div><h2>12 Wochen</h2><p>Erledigt pro Woche in Prozent${avg!=null&&past.length>=2?` · Ø ${avg}${NB}%`:''}</p></div></div>
    <div class="vl-tr" style="--h:${H}px">
      <div class="vl-tp">${avg!=null&&past.length>=2?`<div class="vl-avg" style="bottom:${Math.round(avg/100*H)}px"></div>`:''}${cols}</div>
      <div class="vl-tx">${wk.map(w=>`<span>${w.lab}</span>`).join('')}</div>
    </div>
  </section>`;
}

/* ---------- habit list ---------- */
function miniHeat(h){
  const t=R.today(),m0=add(R.monday(new Date()),-7*7);let c='';
  for(let i=0;i<56;i++){const k=K(add(m0,i));c+=`<i class="${k>t?'f':!live(h,k)?'p':done(h,k)?'y':''}"></i>`}
  return c;
}
function listHTML(){
  return `<section class="vl-sec vl-hs" aria-label="Gewohnheiten">
    <div class="vl-sh"><div><h2>Gewohnheiten</h2></div><span class="vl-col">30 Tage</span></div>
    <ul class="vl-ul">${R.sorted().map(h=>{const s=S.streak(h),b=S.best(h);
      return `<li><button class="vl-h" data-id="${esc(h.id)}" aria-label="${esc(h.name)}, ${S.rate(h)} Prozent in 30 Tagen, Serie ${s}">
        <span class="vl-ic">${ico(h)}</span>
        <span class="vl-ht"><b>${esc(h.name)}</b><span class="vl-hm"><span class="vl-fl">${svg(UI.flame,14,2)}${s}</span><span>Rekord ${b}</span></span></span>
        <span class="vl-mh" aria-hidden="true">${miniHeat(h)}</span>
        <span class="vl-hp">${S.rate(h)}<small>%</small></span>
        <span class="vl-cv">${svg(UI.chev,16,2.2)}</span></button></li>`}).join('')}</ul>
  </section>`;
}

function emptyHTML(){
  let rings='';for(let i=0;i<14;i++)rings+='<i></i>';
  return `<div class="vl-empty"><div class="vl-ghost" aria-hidden="true">${rings}</div>
    <h2>Noch kein Verlauf</h2><p>Sobald du Gewohnheiten abhakst, siehst du hier Wochen, Monate und deine Serien.</p>
    <button class="vl-cta" id="vl-go">${typeof R.habitSheet==='function'?'Gewohnheit anlegen':'Zu Heute'}</button></div>`;
}

function renderList(){
  const hs=R.state.habits;
  if(!hs.length){$('#vl-sub').textContent='';B.innerHTML=emptyHTML();return}
  const since=S.since();
  $('#vl-sub').textContent=`${hs.length} ${hs.length===1?'Gewohnheit':'Gewohnheiten'}${since?' · seit '+dLong(since):''}`;
  B.innerHTML=overviewHTML()+calHTML()+trendHTML()+listHTML();
}

/* ---------- habit detail ---------- */
let cur=null;                                     /* id of habit in the pushed detail, or null */
const YW=53;
function yStart(){return add(R.monday(new Date()),-(YW-1)*7)}
function hStats(h){
  const t=R.today(),s0=yStart(),n=Array(7).fill(0),ok=Array(7).fill(0);let yr=0;
  for(let i=0;i<YW*7;i++){const d=add(s0,i),k=K(d);if(k>t)break;if(!live(h,k))continue;const on=done(h,k);if(on)yr++;
    if(k===t&&!on)continue;n[mi(d)]++;if(on)ok[mi(d)]++}
  const enough=Math.min(...n)>=2;   /* weekday pattern only once every weekday has been seen twice */
  return{streak:S.streak(h),best:S.best(h),r30:S.rate(h,30),r90:S.rate(h,90),total:S.total(h),yr,wd:n.map((x,i)=>enough&&x?Math.round(ok[i]/x*100):null),enough};
}
function statsHTML(st){
  const c=(l,v,u='')=>`<div><dt>${l}</dt><dd>${v}${u?`<small>${u}</small>`:''}</dd></div>`;
  return c('Serie',st.streak)+c('Rekord',st.best)+c('30 Tage',st.r30,'%')+c('90 Tage',st.r90,'%')+c('Gesamt',st.total.toLocaleString('de-DE'));
}
function wdHTML(st){
  const v=st.wd.filter(x=>x!=null),mx=v.length?Math.max(...v):0;
  const bars=st.wd.map((p,i)=>`<div class="vl-wb${p!=null&&p===mx&&mx>0?' mx':''}"><span>${p==null?'–':p}</span><i style="height:${p?Math.max(3,Math.round(p*.84)):2}px"></i><em>${WD2[i]}</em></div>`).join('');
  let note='';
  if(!st.enough)note='Nach zwei Wochen siehst du hier dein Muster';
  else if(mx>0){const b=st.wd.indexOf(mx);note=`Am stärksten am ${WDL[(b+1)%7]}`}
  return{bars,note};
}
function streakLab(st){
  const a=`${st.streak===1?'Tag':'Tage'} in Folge`;let b;
  if(!st.streak)b=st.best?`Rekord: ${st.best} ${st.best===1?'Tag':'Tage'}`:'Hake heute ab, um zu starten';
  else if(st.streak>=st.best)b=st.best>=3?'Dein Rekord':'Läuft';
  else b=`Noch ${st.best-st.streak} bis zum Rekord`;
  return `<b>${a}</b><span>${b}</span>`;
}
function yearHTML(h){
  const t=R.today(),s0=yStart();let g='';const labs=[];
  for(let w=0;w<YW;w++){let lab='';
    for(let j=0;j<7;j++){const d=add(s0,w*7+j),k=K(d);
      if(d.getDate()===1)lab=MS[d.getMonth()];
      if(k>t){g+='<i class="f"></i>';continue}
      if(!live(h,k)){g+='<i class="p"></i>';continue}
      g+=`<i data-k="${k}" class="${done(h,k)?'y':''}${k===t?' t':''}"></i>`}
    labs.push(lab);
  }
  if(!labs[0]&&!labs[1]&&!labs[2])labs[0]=MS[s0.getMonth()];   /* label the partial first month if there is room */
  return{g,ml:labs.map(l=>`<span>${l}</span>`).join('')};
}
function detailHTML(h){
  const st=hStats(h),y=yearHTML(h),wd=wdHTML(st);
  return `<header class="vl-dh"><span class="vl-ic lg">${ico(h,26)}</span><div><h1>${esc(h.name)}</h1><p>Seit ${dLong(h.created||R.today())}</p></div></header>
  <div class="vl-big"><b id="vl-sn">${st.streak}</b><div class="vl-bc" id="vl-sl">${streakLab(st)}</div></div>
  ${R.LV?`<div id="lv-panel" data-id="${esc(h.id)}">${R.LV.panel(h)}</div>`:''}
  <dl class="vl-st" id="vl-st">${statsHTML(st)}</dl>
  <section class="vl-sec" aria-label="Letzte zwölf Monate">
    <div class="vl-sh"><div><h2>12 Monate</h2><p id="vl-yc">${st.yr} ${st.yr===1?'Tag':'Tage'} erledigt</p></div></div>
    <div class="vl-yr"><div class="vl-yl" aria-hidden="true"><span></span><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div>
      <div class="vl-ysc" id="vl-ysc"><div class="vl-ym" aria-hidden="true">${y.ml}</div><div class="vl-yg" id="vl-yg">${y.g}</div></div></div>
    <p class="vl-leg"><span><i class="y"></i>Erledigt</span><span><i></i>Offen</span><span class="vl-hint">Tippe auf einen Tag zum Nachtragen</span></p>
  </section>
  <section class="vl-sec" aria-label="Wochentage">
    <div class="vl-sh"><div><h2>Wochentage</h2><p id="vl-wn">${wd.note||'Wie oft an welchem Tag'}</p></div></div>
    <div class="vl-wd" id="vl-wd">${wd.bars}</div>
  </section>`;
}
function renderDetail(h,keep){
  const top=DS.scrollTop,yl=$('#vl-ysc')?.scrollLeft;
  $('#vl-nt').textContent=h.name;
  DS.innerHTML=detailHTML(h);
  const ys=$('#vl-ysc');
  if(keep){DS.scrollTop=top;ys.scrollLeft=yl==null?ys.scrollWidth:yl}else{DS.scrollTop=0;ys.scrollLeft=ys.scrollWidth}
  navState();
}
function navState(){const sc=DS.scrollTop>60;NAV.classList.toggle('sc',sc)}
DS.addEventListener('scroll',navState,{passive:true});

let tw=0;
function countTo(el,to){
  const from=+el.textContent||0;cancelAnimationFrame(tw);if(R.reduce||from===to){el.textContent=to;return}
  const t0=performance.now(),dur=420;
  const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-(1-k)**3;el.textContent=Math.round(from+(to-from)*e);if(k<1)tw=requestAnimationFrame(step)};
  tw=requestAnimationFrame(step);
}
function patchDetail(h,k,on){
  const c=$('#vl-yg')?.querySelector(`[data-k="${k}"]`);
  if(c){c.classList.toggle('y',on);if(!R.reduce){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
  const st=hStats(h),wd=wdHTML(st);
  countTo($('#vl-sn'),st.streak);$('#vl-sl').innerHTML=streakLab(st);
  $('#vl-st').innerHTML=statsHTML(st);
  $('#vl-yc').textContent=`${st.yr} ${st.yr===1?'Tag':'Tage'} erledigt`;
  $('#vl-wd').innerHTML=wd.bars;$('#vl-wn').textContent=wd.note||'Wie oft an welchem Tag';
}

/* ---------- navigation stack (push / pop / interactive swipe-back) ---------- */
let busy=false,listTop=0;
function setP(p,ms){
  const tr=ms?`transform ${ms}ms var(--ease)`:'none';
  D.style.transition=L.style.transition=tr;SH.style.transition=ms?`opacity ${ms}ms var(--ease)`:'none';
  D.style.transform=`translate3d(${((1-p)*100).toFixed(3)}%,0,0)`;
  L.style.transform=p?`translate3d(${(-28*p).toFixed(3)}%,0,0)`:'';
  SH.style.opacity=p.toFixed(3);
}
function push(id){
  const h=R.find(id);if(!h||cur||busy)return;
  cur=id;listTop=L.scrollTop;busy=true;R.buzz('tap');
  D.hidden=false;SH.hidden=false;renderDetail(h,false);
  setP(0,0);void D.offsetWidth;
  const ms=R.reduce?0:440;setP(1,ms);
  setTimeout(()=>{busy=false;L.inert=true;L.setAttribute('aria-hidden','true');$('#vl-back').focus({preventScroll:true})},ms);
}
function pop(from=1,v=0){
  if(!cur||(busy&&from===1))return;busy=true;
  L.inert=false;L.removeAttribute('aria-hidden');L.scrollTop=listTop;
  const ms=R.reduce?0:Math.round(Math.max(180,Math.min(380,380*from/(1+Math.max(0,v)*1.5))));
  setP(0,ms);
  setTimeout(()=>{cur=null;busy=false;D.hidden=true;SH.hidden=true;L.style.transform='';L.style.transition='';DS.innerHTML='';L.scrollTop=listTop},ms);
}
function popNow(){cur=null;busy=false;D.hidden=true;SH.hidden=true;L.inert=false;L.removeAttribute('aria-hidden');L.style.transform='';DS.innerHTML=''}
SH.hidden=true;

/* horizontal drag helper with direction lock; cb.move(dx) / cb.end(dx,vx) / cb.cancel() */
function hdrag(el,ok,cb){
  let g=null;
  el.addEventListener('pointerdown',e=>{if(e.button>0||!ok(e))return;g={id:e.pointerId,x0:e.clientX,y0:e.clientY,on:false,lx:e.clientX,lt:e.timeStamp,v:0}});
  el.addEventListener('pointermove',e=>{
    if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x0,dy=e.clientY-g.y0;
    if(!g.on){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
      if(Math.abs(dx)>Math.abs(dy)*1.2&&cb.dir(dx)){g.on=true;try{el.setPointerCapture(e.pointerId)}catch(_){};cb.start&&cb.start()}else{g=null;return}}
    const dt=e.timeStamp-g.lt;if(dt>0){const v=(e.clientX-g.lx)/dt;g.v=g.v*.4+v*.6;g.lx=e.clientX;g.lt=e.timeStamp}
    e.preventDefault();cb.move(dx);
  });
  const end=e=>{if(!g||e.pointerId!==g.id)return;const x=g;g=null;if(!x.on)return;
    eatClick=performance.now()+350;
    if(e.type==='pointercancel')cb.cancel();else cb.end(e.clientX-x.x0,e.timeStamp-x.lt>80?0:x.v)};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}
let eatClick=0;
root.addEventListener('click',e=>{if(performance.now()<eatClick){e.stopPropagation();e.preventDefault()}},true);

/* swipe back: from anywhere on the detail screen, except inside the year scroller (unless at the left edge) */
hdrag(D,e=>{if(!cur||busy)return false;const x=e.clientX-D.getBoundingClientRect().left;return x<28||!e.target.closest('.vl-ysc')},{
  dir:dx=>dx>0,
  start:()=>{busy=true;D.classList.add('drag')},
  move:dx=>setP(1-Math.max(0,dx)/D.clientWidth,0),
  end:(dx,v)=>{D.classList.remove('drag');const w=D.clientWidth;busy=false;
    if(dx>w*.4||(v>.55&&dx>30)){pop(1-dx/w,v)}else{busy=true;setP(1,R.reduce?0:260);setTimeout(()=>busy=false,R.reduce?0:260)}},
  cancel:()=>{D.classList.remove('drag');busy=false;setP(1,R.reduce?0:220)}
});

/* month swipe */
hdrag(B,e=>!!e.target.closest('#vl-cvp'),{
  dir:()=>true,
  move:dx=>{const cg=$('#vl-cg');const[lo,hi]=mBounds(),v=mKey(mon.y,mon.m);
    const blocked=(dx>0&&v<=lo)||(dx<0&&v>=hi);cg.style.transition='none';cg.style.transform=`translate3d(${blocked?dx*.25:dx*.85}px,0,0)`;cg.style.opacity=blocked?'':String(Math.max(.3,1-Math.abs(dx)/400))},
  end:(dx,v)=>{const cg=$('#vl-cg');const go=Math.abs(dx)>56||(Math.abs(v)>.4&&Math.abs(dx)>16);
    if(!(go&&pageMonth(dx<0?1:-1))){cg.style.transition='transform .28s var(--ease),opacity .2s';cg.style.transform='';cg.style.opacity=''}},
  cancel:()=>{const cg=$('#vl-cg');cg.style.transition='transform .28s var(--ease)';cg.style.transform='';cg.style.opacity=''}
});

/* ---------- events ---------- */
B.addEventListener('click',e=>{
  const h=e.target.closest('.vl-h');if(h){push(h.dataset.id);return}
  const a=e.target.closest('.vl-ab');if(a){if(!a.disabled)pageMonth(+a.dataset.dir);return}
  const d=e.target.closest('.vl-cd[data-k]');if(d&&!d.disabled){R.buzz('tap');R.state.sel=d.dataset.k;R.go('today');return}
  if(e.target.closest('#vl-go')){R.buzz('tap');if(typeof R.habitSheet==='function')R.habitSheet(null);else R.go('today')}
});
$('#vl-back').addEventListener('click',()=>{R.buzz('tap');pop()});
$('#vl-edit').addEventListener('click',()=>{const h=cur&&R.find(cur);if(h&&typeof R.habitSheet==='function'){R.buzz('tap');R.habitSheet(h)}});
DS.addEventListener('click',e=>{
  const c=e.target.closest('#vl-yg i[data-k]');if(!c||!cur)return;
  const k=c.dataset.k;if(k>R.today())return;
  R.buzz('tap');R.toggle(cur,k);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&cur&&R.state.tab==='hist'&&!(R.sheetOpen&&R.sheetOpen()))pop()});
/* re-tap on the Verlauf tab: pop to root, then scroll to top (runs before boot's handler) */
$('#tabs').addEventListener('click',e=>{
  const b=e.target.closest('.tab');if(!b||b.dataset.t!=='hist'||R.state.tab!=='hist')return;
  if(cur)pop();else L.scrollTo({top:0,behavior:R.reduce?'auto':'smooth'});
});

R.on('toggle',({h,k,on})=>{
  if(R.state.tab!=='hist')return;   /* R.go re-renders when the tab is shown */
  if(cur===h.id)patchDetail(h,k,on);
  const top=L.scrollTop;renderList();L.scrollTop=top;
});

function render(){
  const top=L.scrollTop;renderList();L.scrollTop=top;
  if(cur){const h=R.find(cur);if(h)renderDetail(h,true);else if(R.state.tab==='hist'&&!busy&&!R.reduce)pop();else popNow()}
}
R.views.hist={render};
})();
