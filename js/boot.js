/* Ritual — shell wiring: tab bar, launch moment, day rollover, account sync, first render.
   Sheet gestures, keyboard handling and the toast live in core.js. */
(function(){
const R=window.R,{$}=R;

/* ---------- tab bar ---------- */
const tabs=$('#tabs');
const iconName=p=>Object.keys(R.UI).find(n=>R.UI[n]===p);
tabs.innerHTML=R.TABS.map(([k,l,i])=>{const on=k===R.state.tab,f=R.UIF&&R.UIF[iconName(i)];
  return `<button type="button" class="tab" role="tab" id="tab-${k}" data-t="${k}" aria-controls="v-${k}" aria-selected="${on}" tabindex="${on?0:-1}"><span class="tico">${R.svg(i,26,1.7)}${f?R.svg(f,26,1.7).replace('<svg','<svg class="f"'):''}</span><span class="tl">${l}</span></button>`}).join('');
tabs.addEventListener('click',e=>{const b=e.target.closest('.tab');if(!b)return;R.buzz('tap');R.go(b.dataset.t)});
tabs.addEventListener('keydown',e=>{
  const ks=R.TABS.map(([k])=>k);let i=ks.indexOf(R.state.tab);
  if(e.key==='ArrowRight')i=(i+1)%ks.length;else if(e.key==='ArrowLeft')i=(i-1+ks.length)%ks.length;
  else if(e.key==='Home')i=0;else if(e.key==='End')i=ks.length-1;else return;
  e.preventDefault();R.go(ks[i]);$('#tab-'+ks[i]).focus();
});

/* ---------- launch moment (class set by the inline script in index.html) ---------- */
const html=document.documentElement;
if(html.classList.contains('launch')){
  const done=()=>{html.classList.remove('launch');const l=$('#launch');l&&l.remove()};
  setTimeout(done,900);
}else{const l=$('#launch');l&&l.remove()}

/* ---------- re-render rules ---------- */
let dirty=false;
R.on('change',()=>{if(!R.sheetOpen())R.render();else dirty=true});
R.on('sheetclosed',()=>{if(dirty){dirty=false;R.render()}});

document.addEventListener('visibilitychange',()=>{if(!document.hidden){const t=R.today();if(R.state.sel>t)R.state.sel=t;R.render()}});
let lastDay=R.today();setInterval(()=>{const t=R.today();if(t!==lastDay){if(R.state.sel===lastDay)R.state.sel=t;lastDay=t;R.render()}},60000);

R.render();

/* ---------- per-user sync (claude db) ---------- */
(async()=>{
  if(!window.claude||typeof claude.use!=='function')return;
  try{
    const [d,u]=await Promise.all([claude.use('db'),claude.use('user')]);
    if(!d||!u)return;
    const id=await u.id();if(!id)return;
    R.sync.db=d;R.sync.base='data/users/'+id;R.state.mode='sync';R.emit('mode','sync');if(R.state.tab==='set')R.render();
    const SY=R.LS+'.synced';
    d.collection(R.sync.base).onSnapshot(snap=>{
      const arr=snap.docs.map(s=>{const x=s.data()||{};return{...x,id:x.id||s.id,done:{...(x.done||{})}}});
      const cached=snap.metadata&&snap.metadata.fromCache;
      let synced=false;try{synced=localStorage.getItem(SY)==='1'}catch(e){}
      if(!arr.length&&!cached&&R.state.habits.length&&!synced){for(const h of R.state.habits)R.persist(h);try{localStorage.setItem(SY,'1')}catch(e){}return}
      if(!arr.length&&cached)return;
      if(arr.length){try{localStorage.setItem(SY,'1')}catch(e){}}
      R.state.habits=arr;R.saveLocal();
      if(!R.sheetOpen())R.render();else dirty=true;
    },()=>{R.state.mode='local';R.sync.db=null;R.emit('mode','local');if(R.state.tab==='set')R.render()});
  }catch(e){}
})();
})();
