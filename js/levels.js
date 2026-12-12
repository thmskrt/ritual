/* Ritual — per-habit levels. Each habit has a category (h.cat) that decides its emblem and tint;
   the current streak decides the level (0–5). Owns: R.LV, the level badge in rows, the level panel
   in the Verlauf detail (#lv-panel), level-up toasts. */
(function(){
const R=window.R;
const STEPS=[3,7,14,30,50,75,100];
const MAX=STEPS.length;
/* metal finish per level, like the main card's tiers */
const METALS=[
 {n:'Graphit',a:'#8d8a84',bg:'linear-gradient(118deg,#1d1d20,#131315 55%,#0c0c0e)',e:'#232327'},
 {n:'Stahl',a:'#9fb6d0',bg:'linear-gradient(118deg,#26303c,#151b22 55%,#0d1116)',e:'#33404f'},
 {n:'Bronze',a:'#e0995f',bg:'linear-gradient(118deg,#4a2f1c,#24170e 55%,#150d08)',e:'#5e3c24'},
 {n:'Silber',a:'#f1f3f6',bg:'linear-gradient(118deg,#565960,#2c2e33 55%,#1a1b1f)',e:'#6a6d75'},
 {n:'Gold',a:'#f0cc6a',bg:'linear-gradient(118deg,#5a4519,#2b210b 55%,#181306)',e:'#7a5f22'},
 {n:'Platin',a:'#ffffff',bg:'linear-gradient(118deg,#6e6f72,#3a3b3e 50%,#232427)',e:'#86878b'},
 {n:'Obsidian',a:'#ffffff',bg:'linear-gradient(118deg,#26262b,#050506 40%,#16161a 68%,#020202)',e:'#45454c'},
 {n:'Onyx Gold',a:'#f0cc6a',bg:'linear-gradient(118deg,#2a2414,#050504 40%,#1a160b 68%,#020202)',e:'#8a6c28'}
];
const CATS={
 kraft:{name:'Kraft',c:'#d9a273',ranks:['Fundament','Griff','Eisen','Stahl','Unbeugsam','Monolith','Legende'],
   kw:['protein','gym','training','kraft','workout','muskel','liegest','push','pull','squat','hantel','fitness','eiweiß']},
 energie:{name:'Energie',c:'#7cc6f2',ranks:['Funke','Strom','Spannung','Hochstrom','Kraftwerk','Fusion','Legende'],
   kw:['wasser','trink','hydr','früh','aufsteh','kalt','dusch','sonne','licht','frisch']},
 gesundheit:{name:'Gesundheit',c:'#ec8e9d',ranks:['Basis','Schutz','Vital','Robust','Unverwüstlich','Eisern','Legende'],
   kw:['supplement','vitamin','kreatin','omega','magnes','gemüse','obst','zucker','alkohol','essen','ernähr','rauch','tablette','pille']},
 fokus:{name:'Fokus',c:'#e6c46a',ranks:['Ruhig','Klar','Scharf','Tief','Meister','Zen','Legende'],
   kw:['lesen','buch','seite','lern','sprach','handy','social','arbeit','tagebuch','journal','schreib','plan','fokus']},
 ruhe:{name:'Ruhe',c:'#a3b5de',ranks:['Abend','Stille','Tiefschlaf','Balance','Gelassen','Harmonie','Legende'],
   kw:['schlaf','bett','medit','atem','yoga','dehn','stretch','ruhe','entspann']},
 ausdauer:{name:'Ausdauer',c:'#ef8a63',ranks:['Schritt','Tempo','Strecke','Distanz','Unermüdlich','Marathon','Legende'],
   kw:['schritt','lauf','jogg','rad','spazier','schwimm','cardio','walk','geh','wander']}
};
const ORDER=['kraft','energie','gesundheit','fokus','ruhe','ausdauer'];
const BYICON={lift:'kraft',drop:'energie',sun:'energie',heart:'gesundheit',leaf:'gesundheit',pill:'gesundheit',shake:'kraft',book:'fokus',pen:'fokus',phone:'fokus',moon:'ruhe',wind:'ruhe',walk:'ausdauer'};
const OFF='#2c2c31';

/* emblems on a 24px grid; each fills step by step with the level */
function inner(cat,l){
  const c=CATS[cat]?.c||'#dcd9d1',on=i=>i<l?c:OFF;let s='';
  if(cat==='energie'){ /* battery */
    s=`<rect x="2.5" y="7" width="17.5" height="10" rx="2.2" fill="none" stroke="${l?c:'#4a4a50'}" stroke-width="1.4"/><rect x="20.6" y="10" width="1.9" height="4" rx=".8" fill="${l?c:'#4a4a50'}"/>`;
    for(let i=0;i<5;i++)s+=`<rect x="${4.2+i*3.1}" y="8.7" width="2.4" height="6.6" rx=".6" fill="${on(i)}"/>`;
  }else if(cat==='kraft'){ /* barbell gains plates */
    s=`<rect x="1.5" y="11.3" width="21" height="1.4" rx=".7" fill="${l?c:'#4a4a50'}"/>`;
    const H=[13,11,9,7.4,6];
    for(let i=0;i<5;i++){const h=H[i],y=12-h/2;s+=`<rect x="${7.2-i*1.45}" y="${y}" width="1.15" height="${h}" rx=".5" fill="${on(i)}"/><rect x="${15.65+i*1.45}" y="${y}" width="1.15" height="${h}" rx=".5" fill="${on(i)}"/>`}
  }else if(cat==='gesundheit'){ /* cross built from five blocks */
    const B=[[9,9],[9,3],[15,9],[9,15],[3,9]];
    B.forEach(([x,y],i)=>{s+=`<rect x="${x}" y="${y}" width="6" height="6" rx="1.3" fill="${on(i)}"/>`});
  }else if(cat==='fokus'){ /* target rings light up from the centre */
    for(let i=4;i>=0;i--)s+=i?`<circle cx="12" cy="12" r="${i*2.3+1.6}" fill="none" stroke="${on(i)}" stroke-width="1.3"/>`:`<circle cx="12" cy="12" r="1.9" fill="${on(0)}"/>`;
  }else if(cat==='ruhe'){ /* moon waxes to full */
    const f=l/5,r=9,rx=(r*Math.abs(1-2*f)).toFixed(2),sw=f<.5?0:1;
    s=`<circle cx="12" cy="12" r="${r}" fill="${OFF}"/>`+(l?`<path d="M12 3A${r} ${r} 0 0 1 12 21A${rx} ${r} 0 0 ${sw} 12 3Z" fill="${c}"/>`:'');
  }else{ /* ausdauer: rising steps */
    for(let i=0;i<5;i++){const h=4+i*3.6;s+=`<rect x="${2+i*4.2}" y="${21-h}" width="3.2" height="${h}" rx=".8" fill="${on(i)}"/>`}
  }
  return `<g stroke="none">${s}</g>`;
}
const e5=l=>Math.ceil(l*5/MAX);
const emblem=(cat,l,size=24)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${inner(cat,e5(l))}</svg>`;

function guess(name,icon){
  const n=String(name||'').toLowerCase();
  for(const k of ORDER)if(CATS[k].kw.some(w=>n.includes(w)))return k;
  return BYICON[icon]||'gesundheit';
}
const catOf=h=>CATS[h.cat]?h.cat:guess(h.name,h.icon);
const levelFor=s=>STEPS.filter(x=>s>=x).length;
function info(h){
  const cat=catOf(h),C=CATS[cat],s=R.stats.streak(h),l=levelFor(s);
  const next=l<MAX?STEPS[l]:null,prev=l?STEPS[l-1]:0,M=METALS[l];
  return {cat,name:C.name,c:C.c,level:l,max:MAX,metal:M.n,a:M.a,bg:M.bg,edge:M.e,rank:l?C.ranks[l-1]:'Am Start',streak:s,next,
    nextRank:l<MAX?C.ranks[l]:null,left:next?next-s:0,progress:next?(s-prev)/(next-prev):1,risk:R.stats.atRisk?R.stats.atRisk(h):false};
}
/* level as segmented strokes (like the main card's day track); a 1-day grace warning when the streak is at risk */
const segs=(x)=>{let s='';for(let i=0;i<MAX;i++)s+=`<i${i<x.level?' class="on"':''}></i>`;return s};
const badge=h=>{const x=info(h);return `<span class="lv" style="--lva:${x.a}" role="img" aria-label="Stufe ${x.level} von ${MAX}, ${x.metal}">${segs(x)}</span>${x.risk?'<span class="lv-risk">Gestern offen · heute retten</span>':''}`};
const rowStyle=h=>{const x=info(h);return `--lvbg:${x.bg};--lvedge:${x.edge};--lva:${x.a}`};
function panel(h){
  const x=info(h);
  const sub=x.next?`Noch ${x.left} ${x.left===1?'Tag':'Tage'} bis Stufe ${x.level+1} · ${x.nextRank}`:'Höchste Stufe erreicht';
  return `<div class="lvp" style="--lc:${x.a};--lvbg:${x.bg};--lvedge:${x.edge};--lva:${x.a}"><div class="lvp-e">${emblem(x.cat,x.level,60)}</div>
   <div class="lvp-t"><span class="lvp-k">${x.metal} · Stufe ${x.level} von ${MAX} · ${x.name}</span><b>${x.rank}</b><span class="lvp-s">${sub}</span>
   <span class="lv lv-lg">${segs(x)}</span></div></div>`;
}
function picker(sel){
  return ORDER.map(k=>`<button type="button" role="radio" class="lv-opt" data-cat="${k}" aria-checked="${k===sel}" style="--lc:${CATS[k].c}">${emblem(k,3,22)}<span>${CATS[k].name}</span></button>`).join('');
}
R.LV={CATS,ORDER,STEPS,METALS,emblem,inner,guess,catOf,info,badge,rowStyle,panel,picker};

/* level-up moment: replaces the generic milestone toast when a step is reached today */
R.on('toggle',({h,k,on,streak})=>{
  if(!on||k!==R.today()||!STEPS.includes(streak))return;
  const x=info(h);
  setTimeout(()=>R.toast(`Stufe ${x.level}: ${x.metal}`,`${h.name} · ${x.rank} · ${streak} Tage in Folge`,inner(x.cat,e5(x.level))),R.reduce?30:420);
});
/* keep the Verlauf detail panel current */
R.on('toggle',({h})=>{const p=document.getElementById('lv-panel');if(p&&p.dataset.id===h.id)p.innerHTML=panel(h)});
})();
