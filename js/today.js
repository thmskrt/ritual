/* Ritual — Heute view. Owns #v-today markup: collapsing large-title bar, week pager, habit list
   (check, swipe-to-toggle, long-press reorder), first-run suggestions and the habit sheet (R.habitSheet). */
(function(){
const R=window.R,{$,esc,svg,IC,UI,K,P,add}=R;
const root=$('#v-today');
const EASE='cubic-bezier(.2,.8,.2,1)',SPRING='cubic-bezier(.34,1.56,.64,1)';
const MON=['Jan.','Feb.','März','Apr.','Mai','Juni','Juli','Aug.','Sep.','Okt.','Nov.','Dez.'];
let WEEKS=12;                         /* pages back in the week pager (plus the current week); grows when a day further back is selected */
const UNDO='<path d="M9 14.5L4.5 10 9 5.5"/><path d="M4.5 10h10a5 5 0 0 1 0 10H11"/>';
const ICN={drop:'Wasser',book:'Buch',lift:'Hantel',moon:'Mond',wind:'Atem',phone:'Handy aus',pen:'Stift',sun:'Sonne',walk:'Weg',leaf:'Blatt',heart:'Herz',cash:'Geld',pill:'Kapsel',shake:'Shaker'};
const motion=()=>!R.reduce;
const longDate=d=>d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
const shortDate=d=>`${R.WD[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`;
const yesterday=()=>K(add(P(R.today()),-1));
const titleFor=k=>k===R.today()?'Heute':k===yesterday()?'Gestern':shortDate(P(k));
const plural=(n,one,many)=>n===1?one:many;

root.innerHTML=`
<div class="t-nav" id="t-nav">
  <p class="t-date" id="t-date"></p>
  <button type="button" class="t-back" id="t-back" hidden>${svg(UI.back,16,2.4)}<span>Heute</span></button>
  <p class="t-small" id="t-small" aria-hidden="true"></p>
  <button type="button" class="t-add" id="add" aria-label="Gewohnheit hinzufügen">${svg(UI.plus,22,2.2)}</button>
</div>
<header class="t-lt" id="t-lt"><h1 id="t-title">Heute</h1></header>
<div id="card-slot" class="t-card"></div>
<section class="t-wk" aria-label="Tag wählen">
  <div class="t-wkh"><span id="wk-l">Diese Woche</span><span class="t-wkp" id="wk-p"></span></div>
  <div class="t-wks" id="week"></div>
</section>
<div class="t-sec" id="sec" data-flip="sec"><h2 id="sec-t">Gewohnheiten</h2><span class="t-cnt" id="sec-c"><span class="t-roll" id="sec-n"></span><span id="sec-of"></span></span></div>
<ul class="t-list" id="list" aria-labelledby="sec-t"></ul>
<div id="empty"></div>`;
R.card&&R.card.mount&&R.card.mount($('#card-slot'));

const nav=$('#t-nav'),lt=$('#t-lt'),week=$('#week'),list=$('#list'),empty=$('#empty');
root.addEventListener('touchstart',()=>{},{passive:true});   /* enables :active on iOS */

/* ---------------------------------------------------------------- rolling numbers */
function roll(el,val){
  val=String(val);const cur=el.dataset.v;
  if(cur===val)return;el.dataset.v=val;
  if(cur==null||cur===''||!motion()||!el.isConnected||root.hidden){el.textContent=val;return}
  const dir=(+val)>(+cur)?1:-1;
  const o=document.createElement('span'),n=document.createElement('span');
  o.textContent=cur;n.textContent=val;el.textContent='';el.append(o,n);
  const opt={duration:380,easing:EASE};
  o.animate([{transform:'translateY(0)',opacity:1},{transform:`translateY(${-dir*105}%)`,opacity:0}],opt).onfinish=()=>o.remove();
  n.animate([{transform:`translateY(${dir*105}%)`,opacity:0},{transform:'translateY(0)',opacity:1}],{...opt,delay:40,fill:'backwards'});
}

/* ---------------------------------------------------------------- FLIP */
let extSnap=false;
function snap(){
  const m=new Map();
  for(const el of root.querySelectorAll('[data-flip]')){const r=el.getBoundingClientRect();if(r.height)m.set(el.dataset.flip,{r,el})}
  return m;
}
function play(m,alias={}){
  if(!m||!motion()||root.hidden)return;
  const seen=new Set();let enter=0;
  const lr=list.getBoundingClientRect();
  for(const el of root.querySelectorAll('[data-flip]')){
    const key=el.dataset.flip,from=alias[key]||key,o=m.get(from),r=el.getBoundingClientRect();
    if(!r.height)continue;
    if(o){seen.add(from);const dx=o.r.left-r.left,dy=o.r.top-r.top;
      if(Math.abs(dy)>.5||Math.abs(dx)>.5)el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:alias[key]?440:380,easing:EASE});}
    else if(m.size){el.animate([{opacity:0,transform:'translateY(8px) scale(.98)'},{opacity:1,transform:'none'}],{duration:320,delay:90+Math.min(enter++,6)*45,easing:EASE,fill:'backwards'})}
  }
  /* things that left: a ghost fades out where they were */
  for(const [key,o] of m){if(seen.has(key)||o.el.isConnected)continue;
    const g=o.el.cloneNode(true);g.removeAttribute('data-flip');g.removeAttribute('id');g.classList.add('t-ghost');
    g.style.cssText=`top:${o.r.top-lr.top}px;left:${o.r.left-lr.left}px;width:${o.r.width}px;height:${o.r.height}px`;
    list.append(g);
    g.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.97)'}],{duration:220,easing:EASE,fill:'forwards'}).onfinish=()=>g.remove();
  }
}

/* ---------------------------------------------------------------- header: large title -> compact bar */
let collapseAt=40,collapsed=false,ticking=false;
function measureHeader(){collapseAt=Math.max(12,lt.offsetHeight*.72)}
function onScroll(){
  ticking=false;const y=root.scrollTop;
  const c=y>collapseAt;if(c!==collapsed){collapsed=c;nav.classList.toggle('c',c)}
  $('#t-date').style.opacity=y<=0?1:Math.max(0,1-y/22);
  lt.style.transform=y<0&&motion()?`scale(${1+Math.min(.08,-y/700)})`:'';
}
root.addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(onScroll)}},{passive:true});
$('#t-small').addEventListener('click',()=>root.scrollTo({top:0,behavior:motion()?'smooth':'auto'}));

/* ---------------------------------------------------------------- week pager */
let wkFor='',wkPage=-1,wkWant=0,ringsOn=false;
function buildWeek(){
  const t=R.today();if(wkFor===t+WEEKS)return false;wkFor=t+WEEKS;
  const m0=R.monday(P(t));let h='';
  for(let w=WEEKS;w>=0;w--){const m=add(m0,-7*w);
    h+=`<div class="t-wkpg" data-w="${w}">`;
    for(let i=0;i<7;i++){const d=add(m,i),k=K(d);
      h+=`<button type="button" class="t-day" data-k="${k}" aria-label="${longDate(d)}"><span class="w">${R.WD[d.getDay()]}</span><span class="n"><b>${d.getDate()}</b></span></button>`}
    h+='</div>'}
  week.innerHTML=h;wkPage=-1;return true;
}
function patchWeek(){
  const t=R.today(),sel=R.state.sel;
  for(const b of week.querySelectorAll('.t-day')){const k=b.dataset.k,fut=k>t,f=fut?0:R.stats.dayFrac(k);
    b.disabled=fut;b.classList.toggle('sel',k===sel);b.classList.toggle('today',k===t);b.classList.toggle('full',f===1);
    b.setAttribute('aria-pressed',k===sel);b.tabIndex=k===sel?0:-1;if(k===t)b.setAttribute('aria-current','date');
    const n=b.lastChild;if(ringsOn&&n.style.getPropertyValue('--rp')!==String(f))n.style.setProperty('--rp',f)}
  weekLabel();
}
const pageOf=k=>Math.round((R.monday(P(R.today()))-R.monday(P(k)))/6048e5);    /* 0 = this week */
function showPage(w,smooth){
  wkWant=w;if(!week.clientWidth)return;
  const x=(WEEKS-w)*week.clientWidth;
  if(Math.abs(week.scrollLeft-x)<2)return;
  const far=Math.abs(week.scrollLeft-x)>week.clientWidth*2.5;   /* long jumps cut instead of blurring past many weeks */
  week.scrollTo({left:x,behavior:smooth&&!far&&motion()?'smooth':'auto'});
}
function weekLabel(){
  const w=week.clientWidth?Math.max(0,WEEKS-Math.round(week.scrollLeft/week.clientWidth)):wkWant;
  const m=add(R.monday(P(R.today())),-7*w),e=add(m,6),t=R.today();
  $('#wk-l').textContent=w===0?'Diese Woche':w===1?'Letzte Woche':m.getMonth()===e.getMonth()?`${m.getDate()}.–${e.getDate()}. ${MON[e.getMonth()]}`:`${m.getDate()}. ${MON[m.getMonth()]} – ${e.getDate()}. ${MON[e.getMonth()]}`;
  let tot=0,ok=0;for(let d=m;R.K(d)<=t&&d<=e;d=add(d,1)){const k=K(d);for(const h of R.stats.active(k)){tot++;if(h.done?.[k])ok++}}
  $('#wk-p').textContent=tot?Math.round(ok/tot*100)+' %':'';
  wkPage=w;
}
/* the pager is laid out late (launch overlay, hidden tab): snap to the wanted page whenever it gets a size,
   and let the rings fill the first time it is actually visible */
new ResizeObserver(()=>{if(!week.clientWidth)return;showPage(wkWant,false);weekLabel();
  if(!ringsOn){ringsOn=true;setTimeout(patchWeek,motion()?140:0)}}).observe(week);
let wkT=0;
week.addEventListener('scroll',()=>{cancelAnimationFrame(wkT);wkT=requestAnimationFrame(()=>{const i=Math.round(week.scrollLeft/week.clientWidth);if(WEEKS-i!==wkPage)weekLabel()})},{passive:true});
week.addEventListener('click',e=>{const b=e.target.closest('.t-day');if(!b||b.disabled||b.dataset.k===R.state.sel)return;R.state.sel=b.dataset.k;R.buzz('tap');render()});
/* keyboard: one tab stop, arrows move between days (and pages) */
week.addEventListener('keydown',e=>{
  const d={ArrowLeft:-1,ArrowRight:1,Home:-99,End:99}[e.key];if(!d)return;
  const all=[...week.querySelectorAll('.t-day:not(:disabled)')],i=all.indexOf(document.activeElement);if(i<0)return;
  e.preventDefault();const n=all[Math.max(0,Math.min(all.length-1,i+d))];
  all.forEach(x=>x.tabIndex=x===n?0:-1);n.focus({preventScroll:true});showPage(+n.parentNode.dataset.w,true);
});
function goToday(){if(R.state.sel===R.today())return;R.state.sel=R.today();R.buzz('tap');render();showPage(0,true)}
$('#t-back').addEventListener('click',goToday);

/* ---------------------------------------------------------------- rows */
const visible=()=>R.sorted().filter(h=>(h.created||R.state.sel)<=R.state.sel);
const tile=icon=>`<span class="ico">${svg(IC[icon]||IC.leaf)}</span>`;
function dotsHTML(h,sel){
  const m=R.monday(P(sel)),t=R.today();let s='';
  for(let i=0;i<7;i++){const k=K(add(m,i));s+=`<i class="${h&&h.done?.[k]?'y':''}${k===sel?' s':''}${k>t?' f':''}"></i>`}
  return s;
}
function inner(h,name,icon,sel){
  const s=h?R.stats.streak(h):0;
  return `${tile(icon)}<span class="tx"><b>${esc(name)}</b><span class="meta"><span class="dots" aria-hidden="true">${dotsHTML(h,sel)}</span><span class="streak${s?'':' z'}">${svg(UI.flame,14,2)}<span class="t-roll" data-v="${s}">${s}</span></span>${h&&R.LV?R.LV.badge(h):''}</span></span>`;
}
function rowHTML(h){
  const sel=R.state.sel,on=!!h.done?.[sel],id=esc(h.id);
  return `<li class="t-row${on?' on':''}" style="${R.LV?R.LV.rowStyle(h):''}" data-id="${id}" data-ic="${esc(h.icon)}" data-flip="h:${id}">
<div class="rbg" aria-hidden="true"><span class="plate">${svg(UI.check,20,2.6)}${svg(UNDO,20,2.2)}</span><span class="rlab"><span class="a">Erledigt</span><span class="b">Offen</span></span></div>
<div class="rin"><button type="button" class="hb" data-a="open" aria-label="${esc(h.name)} bearbeiten" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">${inner(h,h.name,h.icon,sel)}</button><button type="button" class="ck" data-a="tog" aria-pressed="${on}" aria-label="${esc(h.name)} erledigt"><span class="ckr"></span><span class="ckc">${svg(UI.check,20,2.6)}</span></button></div></li>`;
}
const rowEl=id=>list.querySelector(`.t-row[data-id="${CSS.escape(id)}"]`);
function patchRow(h,li=rowEl(h.id)){
  if(!li)return;const sel=R.state.sel,on=!!h.done?.[sel];
  li.classList.toggle('on',on);li.querySelector('.ck').setAttribute('aria-pressed',on);
  const nb=li.querySelector('.tx b');
  if(nb.textContent!==h.name){nb.textContent=h.name;li.querySelector('.hb').setAttribute('aria-label',h.name+' bearbeiten');li.querySelector('.ck').setAttribute('aria-label',h.name+' erledigt')}
  if(li.dataset.ic!==h.icon){li.dataset.ic=h.icon;li.querySelector('.ico').innerHTML=svg(IC[h.icon]||IC.leaf)}
  const t=R.today(),m=R.monday(P(sel));
  li.querySelectorAll('.dots i').forEach((i,n)=>{const k=K(add(m,n));i.className=`${h.done?.[k]?'y':''}${k===sel?' s':''}${k>t?' f':''}`});
  if(R.LV){li.querySelector('.lv-risk')?.remove();const lv=li.querySelector('.lv');if(lv)lv.outerHTML=R.LV.badge(h);li.setAttribute('style',R.LV.rowStyle(h))}
  const s=R.stats.streak(h);li.querySelector('.streak').classList.toggle('z',!s);roll(li.querySelector('.streak .t-roll'),s);
}
function count(){
  const l=visible(),d=l.filter(x=>x.done?.[R.state.sel]).length;
  const c=$('#sec-c');c.hidden=!l.length;c.classList.toggle('full',!!l.length&&d===l.length);
  roll($('#sec-n'),d);$('#sec-of').textContent='/'+l.length;
  c.setAttribute('aria-label',`${d} von ${l.length} erledigt`);
}
function celebrateRow(li){
  if(!motion()||!li)return;
  li.querySelector('.ckc').animate([{transform:'scale(.8)'},{transform:'scale(1.1)',offset:.5},{transform:'scale(1)'}],{duration:440,easing:EASE});
  li.querySelector('.ckr').animate([{opacity:.85,transform:'scale(.92)'},{opacity:0,transform:'scale(1.75)'}],{duration:600,easing:EASE});
  li.querySelector('.ico').animate([{transform:'scale(1)'},{transform:'scale(.88)',offset:.3},{transform:'scale(1.06)',offset:.68},{transform:'scale(1)'}],{duration:480,delay:30,easing:EASE});
}
function wave(){
  if(!motion())return;
  [...list.querySelectorAll('.t-row.on')].forEach((li,i)=>{
    li.querySelector('.ckc').animate([{transform:'scale(1)',filter:'brightness(1)'},{transform:'scale(1.12)',filter:'brightness(1.3)',offset:.4},{transform:'scale(1)',filter:'brightness(1)'}],{duration:460,delay:260+i*70,easing:EASE});
    li.querySelector('.ico').animate([{transform:'none'},{transform:'translateY(-2px)',offset:.4},{transform:'none'}],{duration:460,delay:260+i*70,easing:EASE});
  });
}

/* ---------------------------------------------------------------- first run & suggestions */
function sugHTML(){
  const hs=R.state.habits,sel=R.state.sel,t=R.today();
  if(hs.length&&visible().length===0)return `<p class="t-none" data-flip="e:none">An diesem Tag gab es noch keine Gewohnheiten.</p>`;
  if(hs.length>=3||sel!==t)return '';
  const taken=new Set(hs.map(h=>h.name.toLowerCase()));
  const pre=R.PRESETS.filter(([n,i])=>!taken.has(n.toLowerCase())&&IC[i]).slice(0,hs.length?3:4);
  if(!pre.length&&hs.length)return '';
  const rows=pre.map(([n,i])=>`<li class="t-sug" data-flip="p:${esc(n)}"><button type="button" class="sb" data-n="${esc(n)}" data-i="${i}" aria-label="${esc(n)} hinzufügen">${tile(i)}<span class="tx"><b>${esc(n)}</b></span><span class="sadd">${svg(UI.plus,18,2.2)}</span></button></li>`).join('');
  if(!hs.length)return `<div class="t-intro" data-flip="e:intro"><h2>Womit fängst du an?</h2><p>Eine Gewohnheit reicht für den Anfang. Tipp sie an, sie landet sofort in deiner Liste.</p></div>
<ul class="t-sugs">${rows}<li class="t-sug" data-flip="e:own"><button type="button" class="sb own" id="t-own">${tile('leaf').replace(/<svg[\s\S]*<\/svg>/,svg(UI.plus,20,2.2))}<span class="tx"><b>Eigene Gewohnheit</b></span><span class="sadd">${svg(UI.chev,16,2.2)}</span></button></li></ul>
<button type="button" class="t-demo" id="demo2" data-flip="e:demo">Mit Beispieldaten ausprobieren</button>`;
  return `<h3 class="t-sugh" data-flip="e:lab">Vorschläge</h3><ul class="t-sugs">${rows}</ul>`;
}

/* ---------------------------------------------------------------- render */
let listSel=null,lastEmpty=null,drag=null,pending=false,first=true;
function render(){
  if(drag){pending=true;return}
  const t=R.today();if(R.state.sel>t)R.state.sel=t;
  const sel=R.state.sel,hs=R.state.habits;
  const isT=sel===t,title=titleFor(sel);
  $('#t-title').textContent=title;$('#t-small').textContent=title;
  $('#t-date').textContent=isT?longDate(P(sel)):'';$('#t-date').hidden=!isT;$('#t-back').hidden=isT;
  root.classList.toggle('past',!isT);
  const need=Math.min(80,Math.max(12,pageOf(sel)));if(need>WEEKS)WEEKS=need;
  const built=buildWeek();patchWeek();
  if(built)showPage(pageOf(sel),false);else if(pageOf(sel)!==wkPage)showPage(pageOf(sel),true);
  R.card&&R.card.update&&R.card.update();

  const vis=visible(),keys=vis.map(h=>h.id).join('|'),cur=[...list.children].filter(x=>x.dataset.id).map(x=>x.dataset.id).join('|');
  const sameDay=listSel===sel,eh=sugHTML();
  const m=!extSnap&&!first&&sameDay&&!root.hidden&&(keys!==cur||eh!==lastEmpty)?snap():null;
  if(keys!==cur)list.innerHTML=vis.map(rowHTML).join('');
  else for(const h of vis)patchRow(h);
  if(eh!==lastEmpty){empty.innerHTML=eh;lastEmpty=eh}
  $('#sec-t').textContent=isT?'Gewohnheiten':'Nachtragen';
  $('#sec').hidden=!vis.length;
  count();
  listSel=sel;first=false;
  if(m)play(m);
  requestAnimationFrame(measureHeader);
}

/* ---------------------------------------------------------------- toggle reaction */
R.on('toggle',({h,k,on,all,streak})=>{
  if(R.state.tab!=='today')return;   /* other views give their own feedback; boot re-renders on tab switch */
  const ms=on&&k===R.today()&&R.MILES.includes(streak);
  R.buzz(all||ms?'success':on?'on':'tap');
  if(k!==R.state.sel){render();return}
  const li=rowEl(h.id);patchRow(h,li);count();patchWeek();
  R.card&&R.card.update&&R.card.update(all);
  if(on)celebrateRow(li);
  if(all)wave();
  if(on&&(all||ms)){
    const n=R.stats.active(k).length,pf=R.stats.perfect();
    setTimeout(()=>{
      if(ms)R.toast(`${streak} Tage in Folge`,h.name+(all?' · Tag komplett':''),UI.flame);
      else if(k===R.today())R.toast('Alles erledigt',pf>1?`${pf} perfekte Tage in Folge`:`${n} von ${n} für heute`,UI.check);
      else R.toast(`${titleFor(k)} komplett`,`${n} von ${n} nachgetragen`,UI.check);
    },motion()?380:0);
  }
});

/* ---------------------------------------------------------------- gestures: tap, swipe, long-press reorder */
let g=null,noClickUntil=0;
const rb=(d,c)=>c*(1-1/(d*.55/c+1));
list.addEventListener('contextmenu',e=>{if(e.target.closest('.t-row'))e.preventDefault()});
list.addEventListener('pointerdown',e=>{
  if(drag||g||(e.pointerType==='mouse'&&e.button!==0))return;
  const li=e.target.closest('.t-row');if(!li||li.classList.contains('t-ghost'))return;
  g={li,id:li.dataset.id,pid:e.pointerType+e.pointerId,ptr:e.pointerId,x0:e.clientX,y0:e.clientY,cy:e.clientY,mode:'wait',
     hold:setTimeout(()=>g&&g.mode==='wait'&&li.classList.add('hold'),160),lp:setTimeout(()=>lift(),450)};
});
function clearWait(){if(!g)return;clearTimeout(g.hold);clearTimeout(g.lp);g.li.classList.remove('hold')}
list.addEventListener('pointermove',e=>{
  if(!g||e.pointerId!==g.ptr)return;
  const dx=e.clientX-g.x0,dy=e.clientY-g.y0;g.cy=e.clientY;
  if(g.mode==='wait'){
    if(Math.hypot(dx,dy)<9)return;
    clearWait();
    if(Math.abs(dx)>Math.abs(dy)*1.25&&dx>-60)swipeStart(e);else{g=null;return}
  }
  if(g.mode==='swipe')swipeMove(dx);
  else if(g.mode==='drag'){dragUpdate();}
});
list.addEventListener('touchmove',e=>{if(g&&(g.mode==='drag'||g.mode==='swipe')&&e.cancelable)e.preventDefault()},{passive:false});
const up=cancel=>e=>{
  if(!g||e.pointerId!==g.ptr)return;
  clearWait();
  if(g.mode==='swipe')swipeEnd(cancel);
  else if(g.mode==='drag')drop(cancel);
  g=null;
};
list.addEventListener('pointerup',up(false));
list.addEventListener('pointercancel',up(true));
list.addEventListener('lostpointercapture',e=>{if(g&&g.mode==='drag'&&e.pointerId===g.ptr){drop(false);g=null}});
list.addEventListener('click',e=>{if(performance.now()<noClickUntil){e.stopPropagation();e.preventDefault()}},true);

function swipeStart(e){
  const li=g.li,h=R.find(g.id);if(!h){g=null;return}
  g.mode='swipe';g.rin=li.querySelector('.rin');g.rin.style.transition='none';g.on=!!h.done?.[R.state.sel];g.over=false;
  g.T=Math.round(Math.min(116,Math.max(84,li.offsetWidth*.27)));
  li.classList.add('swiping');li.classList.toggle('undo',g.on);
  try{list.setPointerCapture(e.pointerId)}catch(_){}
}
function swipeMove(dx){
  const x=dx<0?-rb(-dx,28):dx<=g.T?dx:g.T+rb(dx-g.T,70);
  g.x=x;g.rin.style.transform=`translate3d(${x.toFixed(1)}px,0,0)`;
  g.li.style.setProperty('--sp',Math.max(0,Math.min(1,x/g.T)).toFixed(3));
  const over=x>=g.T;
  if(over!==g.over){g.over=over;g.li.classList.toggle('arm',over);R.buzz('tap')}
}
function swipeEnd(cancel){
  const {li,rin,over,id}=g;noClickUntil=performance.now()+350;
  rin.style.transition=`transform ${motion()?(over?.44:.3):0}s ${over?'cubic-bezier(.3,1.25,.5,1)':EASE}`;rin.style.transform='';
  li.style.setProperty('--sp',0);
  const done=()=>{rin.style.transition='';li.classList.remove('swiping','arm','undo')};
  motion()?setTimeout(done,420):done();
  if(over&&!cancel)R.toggle(id);
}

function lift(){
  if(!g||g.mode!=='wait'||!g.li.isConnected)return;
  const li=g.li,rows=[...list.querySelectorAll(':scope > .t-row')];
  if(rows.length<2){li.classList.remove('hold');g.mode='none';return}
  g.mode='drag';noClickUntil=Infinity;
  li.classList.remove('hold');
  const idx=rows.indexOf(li);
  drag={li,rows,idx,to:idx,tops:rows.map(r=>r.offsetTop),hs:rows.map(r=>r.offsetHeight),h:li.offsetHeight,y0:g.y0,s0:root.scrollTop,raf:0};
  li.classList.add('lift');list.classList.add('dragging');
  li.style.transform='translate3d(0,0,0)';
  try{list.setPointerCapture(g.ptr)}catch(_){}
  R.buzz('tap');
  const loop=()=>{if(!drag)return;
    const vr=root.getBoundingClientRect(),top=vr.top+nav.offsetHeight+24,bot=vr.bottom-24,y=g?g.cy:0;
    let v=0;if(y<top+40)v=-Math.min(14,(top+40-y)/4);else if(y>bot-40)v=Math.min(14,(y-(bot-40))/4);
    if(v){const s=root.scrollTop;root.scrollTop=s+v;if(root.scrollTop!==s)dragUpdate()}
    drag.raf=requestAnimationFrame(loop)};
  drag.raf=requestAnimationFrame(loop);
}
function dragUpdate(){
  const d=drag;if(!d||!g)return;
  let dy=g.cy-d.y0+(root.scrollTop-d.s0);
  const min=d.tops[0]-d.tops[d.idx],max=d.tops[d.rows.length-1]-d.tops[d.idx];
  if(dy<min)dy=min-rb(min-dy,16);else if(dy>max)dy=max+rb(dy-max,16);
  d.dy=dy;d.li.style.transform=`translate3d(0,${dy.toFixed(1)}px,0)`;
  const c=d.tops[d.idx]+dy+d.h/2;let to=0;
  d.rows.forEach((r,j)=>{if(j!==d.idx&&c>d.tops[j]+d.hs[j]/2)to++});
  if(to===d.to)return;d.to=to;R.buzz('tap');
  d.rows.forEach((r,j)=>{if(j===d.idx)return;
    const s=d.idx<j&&j<=to?-d.h:to<=j&&j<d.idx?d.h:0;
    r.style.transform=s?`translate3d(0,${s}px,0)`:''});
}
function drop(cancel){
  const d=drag;if(!d)return;cancelAnimationFrame(d.raf);
  const to=cancel?d.idx:d.to,final=to>d.idx?d.tops[to]+d.hs[to]-d.h-d.tops[d.idx]:d.tops[to]-d.tops[d.idx];
  if(cancel)d.rows.forEach((r,j)=>{if(j!==d.idx)r.style.transform=''});
  d.li.classList.remove('lift');d.li.classList.add('settle');
  d.li.style.transform=`translate3d(0,${final}px,0)`;
  const finish=()=>{
    list.classList.remove('dragging');
    for(const r of d.rows){r.style.transition='none';r.style.transform=''}
    d.li.classList.remove('settle');
    if(to!==d.idx){const ref=d.rows.filter(r=>r!==d.li)[to]||null;list.insertBefore(d.li,ref);commitOrder()}
    void list.offsetHeight;for(const r of d.rows)r.style.transition='';
    drag=null;noClickUntil=performance.now()+300;
    if(pending){pending=false;render()}
  };
  motion()?setTimeout(finish,260):finish();
}
function commitOrder(){
  const ids=[...list.querySelectorAll(':scope > .t-row')].map(r=>r.dataset.id),set=new Set(ids);let i=0;
  const all=R.sorted().map(h=>set.has(h.id)?R.find(ids[i++]):h);
  all.forEach((h,n)=>{if(h&&h.order!==n+1){h.order=n+1;R.persist(h)}});
}
/* keyboard reorder: Alt + arrow on a row */
list.addEventListener('keydown',e=>{
  if(!e.altKey||(e.key!=='ArrowUp'&&e.key!=='ArrowDown'))return;
  const li=e.target.closest('.t-row');if(!li)return;e.preventDefault();
  const rows=[...list.querySelectorAll(':scope > .t-row')],i=rows.indexOf(li),j=i+(e.key==='ArrowUp'?-1:1);
  if(j<0||j>=rows.length)return;
  const m=snap();list.insertBefore(li,e.key==='ArrowUp'?rows[j]:rows[j].nextSibling);commitOrder();play(m);
  R.buzz('tap');li.querySelector('.hb').focus();
});

list.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const id=b.closest('.t-row').dataset.id;
  if(b.dataset.a==='tog')R.toggle(id);else{R.buzz('tap');habitSheet(R.find(id))}
});

/* ---------------------------------------------------------------- empty state actions */
empty.addEventListener('click',e=>{
  const s=e.target.closest('.sb');
  if(s&&s.id==='t-own'){R.buzz('tap');habitSheet(null);return}
  if(s){const name=s.dataset.n,m=snap();extSnap=true;let h;
    try{h=R.createHabit(name,s.dataset.i)}finally{extSnap=false}
    render();play(m,{['h:'+h.id]:'p:'+name});R.buzz('on');return}
  if(e.target.closest('#demo2')){R.loadDemo();R.buzz('success');R.toast('Beispieldaten geladen','12 Wochen Verlauf',UI.check)}
});
$('#add').addEventListener('click',()=>{R.buzz('tap');habitSheet(null)});

/* ---------------------------------------------------------------- habit sheet */
function habitSheet(h){
  if(h&&!R.find(h.id))h=null;
  const isNew=!h,S=R.stats,sel=R.today();let icon=h?.icon&&IC[h.icon]?h.icon:'leaf';
  let cat=R.LV?(h?R.LV.catOf(h):R.LV.guess('',icon)):null,catManual=!!h?.cat;
  const taken=new Set(R.state.habits.map(x=>x.name.toLowerCase()));
  const pre=isNew?R.PRESETS.filter(([n,i])=>!taken.has(n.toLowerCase())&&IC[i]).slice(0,4):[];
  const tot=h?S.total(h):0;
  const stats=h?`<dl class="hx-st"><div><dt>Serie</dt><dd>${S.streak(h)}</dd></div><div><dt>Rekord</dt><dd>${S.best(h)}</dd></div><div><dt>30 Tage</dt><dd>${S.rate(h)} %</dd></div></dl>`:'';
  R.openSheet(`<div class="hx">
  <h2 class="hx-h">${isNew?'Neue Gewohnheit':'Bearbeiten'}</h2>
  <div class="hx-prev${h&&h.done?.[sel]?' on':''}" id="hx-prev" aria-hidden="true">${inner(h,h?h.name:'',icon,sel)}<span class="ck"><span class="ckc">${svg(UI.check,20,2.6)}</span></span></div>
  ${stats}
  <form id="hf" autocomplete="off" novalidate>
    <label class="hx-l" for="hn">Name</label>
    <input class="field hx-in" id="hn" maxlength="40" enterkeyhint="done" placeholder="z. B. Spazieren gehen" value="${h?esc(h.name):''}">
    ${pre.length?`<p class="hx-l" id="pre-l">Vorschläge</p><div class="hx-pre" id="pre" role="group" aria-labelledby="pre-l">${pre.map(([n,i])=>`<button type="button" class="hx-chip" data-n="${esc(n)}" data-i="${i}">${svg(IC[i],16,2)}<span>${esc(n)}</span></button>`).join('')}</div>`:''}
    ${R.LV?`<p class="hx-l" id="cat-l">Kategorie <span class="hx-lh">bestimmt Symbol und Stufen</span></p><div class="lv-pick" id="cats" role="radiogroup" aria-labelledby="cat-l">${R.LV.picker(cat)}</div>`:''}
    <p class="hx-l" id="ic-l">Symbol</p>
    <div class="hx-ics" id="ics" role="radiogroup" aria-labelledby="ic-l">${R.ICONS.map(i=>`<button type="button" role="radio" data-ic="${i}" aria-label="${ICN[i]||i}" aria-checked="${i===icon}" tabindex="${i===icon?0:-1}">${svg(IC[i],22)}</button>`).join('')}</div>
    <div class="hx-foot"><button class="btn hx-go" id="hs" type="submit" ${h?'':'disabled'}>${isNew?'Hinzufügen':'Sichern'}</button></div>
  </form>
  ${h?`<div class="hx-del" id="hdz"><button type="button" class="hx-dbtn" id="hd">Gewohnheit löschen</button></div>`:''}
  </div>`,body=>{
    const n=body.querySelector('#hn'),s=body.querySelector('#hs'),prev=body.querySelector('#hx-prev'),pn=prev.querySelector('.tx b'),pi=prev.querySelector('.ico'),ics=body.querySelector('#ics');
    const sync=()=>{const v=n.value.trim();pn.textContent=v||'Name';prev.classList.toggle('blank',!v);s.disabled=!v};
    const setIcon=(i,anim)=>{if(!IC[i])return;const ch=i!==icon;icon=i;pi.innerHTML=svg(IC[i]);
      ics.querySelectorAll('[data-ic]').forEach(x=>{const on=x.dataset.ic===i;x.setAttribute('aria-checked',on);x.tabIndex=on?0:-1});
      if(ch&&anim&&motion())pi.animate([{transform:'scale(.82)',opacity:.4},{transform:'scale(1.06)',offset:.6},{transform:'none',opacity:1}],{duration:340,easing:EASE})};
    const cats=body.querySelector('#cats');
    const setCat=c=>{cat=c;cats&&cats.querySelectorAll('[data-cat]').forEach(x=>x.setAttribute('aria-checked',x.dataset.cat===c))};
    const auto=()=>{if(!catManual&&R.LV)setCat(R.LV.guess(n.value,icon))};
    cats&&cats.addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(!b)return;catManual=true;R.buzz('tap');setCat(b.dataset.cat)});
    sync();
    n.addEventListener('input',()=>{sync();auto()});
    ics.addEventListener('click',e=>{const b=e.target.closest('[data-ic]');if(!b)return;R.buzz('tap');setIcon(b.dataset.ic,true);auto()});
    ics.addEventListener('keydown',e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();
      const L=R.ICONS,i=(L.indexOf(icon)+k+L.length)%L.length;setIcon(L[i],true);ics.querySelector(`[data-ic="${L[i]}"]`).focus()});
    body.querySelector('#pre')?.addEventListener('click',e=>{const b=e.target.closest('.hx-chip');if(!b)return;
      n.value=b.dataset.n;setIcon(b.dataset.i,true);sync();auto();R.buzz('tap');
      body.querySelectorAll('.hx-chip').forEach(x=>x.setAttribute('aria-pressed',x===b));
      if(motion())pn.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:240,easing:EASE})});
    body.querySelector('#hf').addEventListener('submit',e=>{e.preventDefault();const name=n.value.trim();if(!name)return;
      R.buzz('on');
      if(h){h.name=name;h.icon=icon;if(cat)h.cat=cat;R.persist(h);R.closeSheet();R.render();return}
      const nh=R.createHabit(name,icon);if(nh&&cat){nh.cat=cat;R.persist(nh)}R.closeSheet();
      if(R.state.tab==='today'&&R.state.sel!==R.today())R.state.sel=R.today();
      setTimeout(()=>{R.render();const li=nh&&rowEl(nh.id);li&&li.scrollIntoView({block:'nearest',behavior:motion()?'smooth':'auto'})},motion()?200:0)});
    if(h){
      const z=body.querySelector('#hdz');
      z.addEventListener('click',e=>{
        if(e.target.closest('#hd')){R.buzz('tap');
          z.innerHTML=`<p class="hx-dq">${tot?`Der Verlauf mit ${tot} ${plural(tot,'erledigten Tag','erledigten Tagen')} wird ebenfalls gelöscht.`:'Die Gewohnheit wird entfernt.'}</p><div class="hx-drow"><button type="button" class="btn sec2" id="hdn">Behalten</button><button type="button" class="btn bad" id="hdy">Löschen</button></div>`;
          z.classList.add('ask');if(motion())z.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,easing:EASE});
          const sh=$('#sheet');sh&&sh.scrollTo({top:sh.scrollHeight,behavior:motion()?'smooth':'auto'});
          z.querySelector('#hdn').focus({preventScroll:true});return}
        if(e.target.closest('#hdn')){R.buzz('tap');z.classList.remove('ask');z.innerHTML='<button type="button" class="hx-dbtn" id="hd">Gewohnheit löschen</button>';z.querySelector('#hd').focus();return}
        if(e.target.closest('#hdy')){R.buzz('warn');R.closeSheet();const id=h.id,name=h.name;
          setTimeout(()=>{const m=R.state.tab==='today'?snap():null;extSnap=true;let copy;try{copy=R.removeHabit(id)}finally{extSnap=false}
            R.render();play(m);
            copy&&R.toast('Gelöscht',name,null,()=>{const m2=R.state.tab==='today'?snap():null;extSnap=true;try{R.restoreHabit(copy)}finally{extSnap=false}R.render();play(m2)})},motion()?260:0)}
      });
    }
    if(isNew&&matchMedia('(hover:hover)').matches)setTimeout(()=>n.focus(),320);
  });
}
R.habitSheet=habitSheet;

R.views.today={render};
})();
