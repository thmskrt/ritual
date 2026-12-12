/* Ritual — Einstellungen view. Owns #v-set markup: member header, preferences, backup, demo, wipe, about. */
(function(){
const R=window.R,{$,esc,svg,UI}=R;
const VERSION='0.2';
const root=$('#v-set');
const ic=(p,cls='')=>`<span class="ii${cls}" aria-hidden="true">${svg(p,18,1.8)}</span>`;
const chev=`<span class="chev" aria-hidden="true">${svg(UI.chev,16,2)}</span>`;

root.innerHTML=`<header class="bar"><div><h1>Einstellungen</h1></div></header>
  <section class="member" aria-labelledby="m-head">
    <div class="m-top">
      <div class="coin" aria-hidden="true"><span>R</span></div>
      <div class="m-id">
        <p class="m-k" id="m-head">Mitglied seit</p>
        <p class="m-v" id="m-since"></p>
        <p class="m-sync" id="m-sync"><i class="dot"></i><span></span></p>
      </div>
    </div>
    <dl class="m-stats">
      <div><dt>Abgehakt</dt><dd id="m-total">0</dd></div>
      <div><dt>Gewohnheiten</dt><dd id="m-hab">0</dd></div>
      <div><dt>Tage dabei</dt><dd id="m-days">1</dd></div>
    </dl>
  </section>

  <h2 class="glabel" id="g-gen">Allgemein</h2>
  <div class="group" role="group" aria-labelledby="g-gen">
    <button type="button" class="item" role="switch" id="s-hap" aria-checked="true">${ic(UI.haptic)}<span class="it"><b>Haptik</b><small>Feines Feedback beim Tippen</small></span><span class="switch" aria-hidden="true"></span></button>
  </div>

  <h2 class="glabel" id="g-data">Daten</h2>
  <div class="group" role="group" aria-labelledby="g-data">
    <button type="button" class="item" id="s-copy">${ic(UI.copy)}<span class="it"><b>Backup kopieren</b></span><span class="iv mono">JSON</span></button>
    <button type="button" class="item" id="s-paste">${ic(UI.paste)}<span class="it"><b>Backup einfügen</b></span>${chev}</button>
    <button type="button" class="item" id="s-demo">${ic(UI.layers)}<span class="it"><b>Beispieldaten laden</b></span></button>
  </div>
  <p class="note">Ein Backup ist ein kurzer Text. Bewahr ihn z.&nbsp;B. in deinen Notizen auf.</p>

  <div class="group danger">
    <button type="button" class="item bad" id="s-wipe">${ic(UI.trash,' red')}<span class="it"><b>Alle Daten löschen</b></span></button>
  </div>

  <h2 class="glabel" id="g-about">Über</h2>
  <div class="group" role="group" aria-labelledby="g-about">
    <div class="item ro">${ic(UI.info)}<span class="it"><b>Version</b></span><span class="iv num">${VERSION}</span></div>
    <div class="item ro"><span class="ii" id="s-loc-i" aria-hidden="true"></span><span class="it"><b>Speicherort</b></span><span class="iv" id="s-loc"></span></div>
  </div>
  <p class="note" id="s-about"></p>
  <p class="sig" aria-hidden="true">Ritual</p>`;

/* ---------- member header ---------- */
const shown={};
function tweenNum(id,to){
  const el=$('#'+id),from=shown[id];shown[id]=to;
  if(from==null||from===to||R.reduce||R.state.tab!=='set'){el.textContent=R.num(to);return}
  const t0=performance.now(),dur=520;
  const step=t=>{if(shown[id]!==to)return;const k=Math.min(1,(t-t0)/dur),e=1-(1-k)**3;el.textContent=R.num(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
function sinceKey(){const a=R.prefs?R.prefs.get('since'):null,b=R.stats.since();return [a,b].filter(Boolean).sort()[0]||R.today()}
function render(){
  const hs=R.state.habits,S=R.stats,sync=R.state.mode==='sync';
  const since=sinceKey(),sd=R.P(since);
  $('#m-since').textContent=sd.toLocaleDateString('de-DE',{month:'long',year:'numeric'});
  tweenNum('m-total',hs.reduce((n,h)=>n+S.total(h),0));
  tweenNum('m-hab',hs.length);
  tweenNum('m-days',Math.max(1,Math.round((R.P(R.today())-sd)/864e5)+1));
  const ms=$('#m-sync');ms.classList.toggle('on',sync);ms.querySelector('span').textContent=sync?'Privat in deinem Konto':'Nur in diesem Browser';
  $('#s-loc').textContent=sync?'Dein Konto':'Dieser Browser';
  $('#s-loc-i').innerHTML=svg(sync?UI.lock:UI.device,18,1.8);
  $('#s-about').textContent=sync
    ?'Deine Gewohnheiten liegen privat in deinem Konto. Nur du siehst sie.'
    :'Deine Gewohnheiten liegen nur in diesem Browser. Sichere ab und zu ein Backup.';
  const hap=R.prefs?R.prefs.get('haptics')!==false:true;$('#s-hap').setAttribute('aria-checked',hap);
  const w=$('#s-wipe');w.disabled=!hs.length;
}
R.on('prefs',()=>{if(R.state.tab==='set')render()});
R.on('mode',()=>{if(R.state.tab==='set')render()});

/* ---------- preferences ---------- */
$('#s-hap').addEventListener('click',()=>{
  const on=!(R.prefs.get('haptics')!==false);R.prefs.set('haptics',on);
  $('#s-hap').setAttribute('aria-checked',on);if(on)R.buzz('on');
});

/* ---------- backup ---------- */
const backupText=()=>JSON.stringify({app:'ritual',v:1,habits:R.state.habits.map(R.clean)});
const entries=()=>R.state.habits.reduce((n,h)=>n+R.stats.total(h),0);
const summary=(j=' · ')=>{const n=R.state.habits.length,e=entries();return `${R.num(n)} ${n===1?'Gewohnheit':'Gewohnheiten'}${j}${R.num(e)} ${e===1?'Eintrag':'Einträge'}`};
async function copyText(txt){
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      await Promise.race([navigator.clipboard.writeText(txt),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),1500))]);
      return true;
    }
  }catch(e){}
  return false;
}
function backupSheet(txt){
  R.openSheet(`<h2>Backup</h2><p class="sub">${esc(summary())}. Markiere den Text und kopiere ihn.</p>
    <textarea class="field bk" id="bk" readonly spellcheck="false" aria-label="Backup-Text">${esc(txt)}</textarea>
    <button type="button" class="btn" id="bk-sel">Alles markieren</button>`,sb=>{
    const ta=sb.querySelector('#bk'),b=sb.querySelector('#bk-sel');
    b.addEventListener('click',()=>{
      ta.focus({preventScroll:true});ta.select();try{ta.setSelectionRange(0,ta.value.length)}catch(e){}
      let ok=false;try{ok=document.execCommand('copy')}catch(e){}
      R.buzz(ok?'on':'tap');
      b.innerHTML=ok?`${svg(UI.check,18,2.4)}Kopiert`:'Markiert. Jetzt kopieren.';
    });
  });
}
async function doCopy(){
  if(!R.state.habits.length){R.toast('Noch nichts zu sichern','Leg zuerst eine Gewohnheit an');return false}
  const txt=backupText();
  if(await copyText(txt)){R.buzz('on');R.toast('Backup kopiert',summary(),UI.copy);return true}
  backupSheet(txt);return false;
}
$('#s-copy').addEventListener('click',()=>{R.buzz('tap');doCopy()});

const DK=/^\d{4}-\d\d-\d\d$/;
function parseBackup(txt){
  let d;try{d=JSON.parse(String(txt).trim())}catch(e){return null}
  const list=Array.isArray(d)?d:d&&Array.isArray(d.habits)?d.habits:null;if(!list)return null;
  const out=[];
  for(const r of list){if(!r||typeof r.name!=='string'||!r.name.trim()||r.id==null)continue;
    const h={id:String(r.id),name:r.name.trim().slice(0,40),icon:R.IC[r.icon]?r.icon:'leaf',order:+r.order||0,created:DK.test(r.created)?r.created:R.today(),done:{}};
    for(const k in (r.done&&typeof r.done==='object'?r.done:{}))if(DK.test(k)&&r.done[k])h.done[k]=1;
    out.push(h)}
  return out;
}
$('#s-paste').addEventListener('click',()=>{R.buzz('tap');R.openSheet(`<h2>Backup einfügen</h2>
  <p class="sub">Füge den Text aus deinem Backup ein. Gleiche Gewohnheiten werden ersetzt, alle anderen bleiben.</p>
  <textarea class="field" id="imp" placeholder="Backup-Text hier einfügen" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Backup-Text" aria-describedby="imp-h"></textarea>
  <p class="hint" id="imp-h" aria-live="polite"></p>
  <button type="button" class="btn" id="impb" disabled>Wiederherstellen</button>`,sb=>{
  const ta=sb.querySelector('#imp'),hint=sb.querySelector('#imp-h'),b=sb.querySelector('#impb');let parsed=null;
  const check=()=>{const v=ta.value.trim();parsed=v?parseBackup(v):null;
    if(!v){hint.textContent='';hint.className='hint';b.disabled=true;b.textContent='Wiederherstellen';return}
    if(!parsed||!parsed.length){hint.textContent='Das sieht nicht nach einem Ritual-Backup aus.';hint.className='hint warn';b.disabled=true;b.textContent='Wiederherstellen';return}
    const n=parsed.length;hint.textContent=`${n} ${n===1?'Gewohnheit':'Gewohnheiten'} erkannt`;hint.className='hint ok';b.disabled=false;b.textContent=`${n===1?'Eine Gewohnheit':n+' Gewohnheiten'} wiederherstellen`};
  ta.addEventListener('input',check);
  b.addEventListener('click',()=>{if(!parsed||!parsed.length)return;
    for(const h of parsed){R.state.habits=R.state.habits.filter(x=>x.id!==h.id);R.state.habits.push(h);R.persist(h)}
    const n=parsed.length;R.emit('change');R.closeSheet();R.render();R.buzz('success');
    R.toast('Wiederhergestellt',`${n} ${n===1?'Gewohnheit':'Gewohnheiten'}`,UI.check)});
})});

/* ---------- demo ---------- */
$('#s-demo').addEventListener('click',()=>{
  const before=R.state.habits.length;R.loadDemo();
  if(R.state.habits.length===before){R.buzz('tap');R.toast('Beispieldaten sind schon da',null,UI.layers);return}
  R.buzz('success');R.go('today');R.render();R.toast('Beispieldaten geladen','12 Wochen Verlauf',UI.check);
});

/* ---------- wipe: two-step confirm in a sheet, undo afterwards ---------- */
$('#s-wipe').addEventListener('click',()=>{
  if(!R.state.habits.length)return;
  R.buzz('tap');
  const sync=R.state.mode==='sync';
  R.openSheet(`<div class="wipe-ic" aria-hidden="true">${svg(UI.trash,24,1.8)}</div>
    <h2 class="center">Alle Daten löschen?</h2>
    <p class="sub center">${esc(summary(' und '))} werden${sync?' auch aus deinem Konto':''} entfernt. Kopiere vorher ein Backup, wenn du sie behalten willst.</p>
    <button type="button" class="btn sec2" id="w-bk">${svg(UI.copy,18,1.8)}Erst Backup kopieren</button>
    <button type="button" class="btn bad arm" id="wy"><span class="arm-t">Alle Daten löschen</span><i class="arm-bar" aria-hidden="true"></i></button>
    <button type="button" class="btn sec2 plain" id="wn">Abbrechen</button>`,sb=>{
    const y=sb.querySelector('#wy'),t=y.querySelector('.arm-t');let armed=false,timer=0,anim=null;
    const disarm=()=>{armed=false;y.classList.remove('armed');t.textContent='Alle Daten löschen';anim&&anim.cancel()};
    sb.querySelector('#wn').addEventListener('click',()=>R.closeSheet());
    sb.querySelector('#w-bk').addEventListener('click',async e=>{const b=e.currentTarget;R.buzz('tap');
      const txt=backupText();if(await copyText(txt)){R.buzz('on');b.innerHTML=`${svg(UI.check,18,2.4)}Backup kopiert`}else backupSheet(txt)});
    y.addEventListener('click',()=>{
      if(!armed){armed=true;R.buzz('warn');y.classList.add('armed');t.textContent='Zum Bestätigen erneut tippen';
        clearTimeout(timer);timer=setTimeout(disarm,4000);
        const bar=y.querySelector('.arm-bar');if(bar.animate&&!R.reduce)anim=bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:4000,easing:'linear',fill:'forwards'});
        return}
      clearTimeout(timer);
      const copy=JSON.parse(JSON.stringify(R.state.habits)),n=copy.length;
      for(const h of copy)R.unpersist(h.id);
      R.state.habits=[];R.state.sel=R.today();R.saveLocal();R.emit('change');R.closeSheet();R.buzz('warn');R.render();
      R.toast('Alles gelöscht',`${n} ${n===1?'Gewohnheit':'Gewohnheiten'} entfernt`,UI.trash,()=>{
        for(const h of copy){R.state.habits=R.state.habits.filter(x=>x.id!==h.id);R.state.habits.push(h);R.persist(h)}
        R.emit('change');R.render();R.toast('Wiederhergestellt',`${n} ${n===1?'Gewohnheit':'Gewohnheiten'}`,UI.check)});
    });
  });
});

R.views.set={render};
})();
