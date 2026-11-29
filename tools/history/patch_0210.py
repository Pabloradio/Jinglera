# 0.21.0: scalability — decoded-audio memory budget, storage checks, bounded undo history, paged Fonoteca
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.20.0"','const APP_VERSION = "0.21.0"')
# ---------- 1. decoded audio: memory budget with least-recently-used eviction ----------
rep('''  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping}''','''  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping}
  // Decoded audio takes ~10 MB per stereo minute: keep a budget and drop the least recently used
  const lastUse = new Map(); let protect = new Set();
  const BUDGET = (() => { const gb=navigator.deviceMemory||4, mobile=/Android|iPhone|iPad/i.test(navigator.userAgent); return Math.round(Math.min(mobile?256:768, Math.max(96, gb*64))*1048576); })();
  const bytesOf = b => b.length*b.numberOfChannels*4;
  function used(){ let n=0; for(const b of buffers.values()) n+=bytesOf(b); return n; }
  function enforce(){
    let total=used(); if(total<=BUDGET) return;
    const keys=[...buffers.keys()].filter(k=>!protect.has(k) && !voices.some(v=>v.key===k)).sort((a,b)=>(lastUse.get(a)||0)-(lastUse.get(b)||0));
    for(const k of keys){ if(total<=BUDGET) break; total-=bytesOf(buffers.get(k)); buffers.delete(k); lastUse.delete(k); }
  }''')
rep('''      buffers.set(key, buf); return buf;''','''      buffers.set(key, buf); lastUse.set(key, performance.now()); enforce(); return buf;''')
rep('''    const buf = buffers.get(tile.blobKey);
    if(!buf){''','''    const buf = buffers.get(tile.blobKey);
    if(buf) lastUse.set(tile.blobKey, performance.now());
    if(!buf){''')
rep('''  const anyPlaying = () => voices.some(v=>!v.stopping);''','''  const anyPlaying = () => voices.some(v=>!v.stopping);
  const full = () => used() >= BUDGET*0.9;
  function setProtect(keys){ protect = new Set(keys); }''')
rep('''stopAll, anyPlaying,''','''stopAll, anyPlaying, full, setProtect,''')
rep('''  const idxs = mode==="all" ? S.pages.map((_,i)=>i) : mode==="page" ? [cur] : [cur-1,cur,cur+1];
  for(const i of idxs){ const p=S.pages[i]; if(!p) continue; p.tiles.forEach(t=>t.blobKey&&keys.add(t.blobKey)); }
  // Nearby panels first
  const order = [...keys];
  (async()=>{ for(const k of order){ const b=await Audio_.decode(k); if(b) updateDurationFor(k,b.duration); } })();''','''  // current panel first, then its neighbours (or all); stop when the memory budget is nearly full
  const idxs = mode==="all" ? [cur, ...S.pages.map((_,i)=>i).filter(i=>i!==cur)] : mode==="page" ? [cur] : [cur, cur+1, cur-1];
  for(const i of idxs){ const p=S.pages[i]; if(!p) continue; p.tiles.forEach(t=>t.blobKey&&keys.add(t.blobKey)); }
  const here = new Set((S.pages[cur]||{tiles:[]}).tiles.map(t=>t.blobKey).filter(Boolean));
  Audio_.setProtect(here);
  const order = [...keys];
  (async()=>{ for(const k of order){ if(!here.has(k) && Audio_.full()) break; const b=await Audio_.decode(k); if(b) updateDurationFor(k,b.duration); } })();''')
# ---------- 2. storage: ask the browser to keep our data, check room before adding, stop cleanly when full ----------
rep('''/* ------------------------------ actions ------------------------------ */''','''/* ------------------------------ storage room ------------------------------ */
const fmtMB = n => n>=1073741824 ? (n/1073741824).toFixed(1)+" GB" : Math.max(1,Math.round(n/1048576))+" MB";
let persistAsked=false;
/* Asks the browser not to evict our audio when the disk is short (no prompt in Chrome, Edge or Safari) */
function askPersist(){ if(persistAsked || /Firefox/.test(navigator.userAgent)) return; persistAsked=true; try{ navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(()=>{}); }catch(e){} }
/* Before adding: enough room on this device? Very large files are confirmed first */
async function roomFor(files){
  askPersist();
  const need=files.reduce((a,f)=>a+(f.size||0),0);
  try{ const e=await navigator.storage.estimate(); const free=(e.quota||0)-(e.usage||0);
    if(e.quota && need > free*0.9){ toast(tr("No hay espacio en este dispositivo para guardar estos audios: ocupan {1} y quedan libres {2}.", fmtMB(need), fmtMB(free)), true); return false; } }catch(e){}
  const big=files.filter(f=>(f.size||0) > 150*1048576);
  if(big.length && !await confirmDlg(tr("Audios muy grandes"), tr("{1} archivo(s) ocupan más de 150 MB (por ejemplo «{2}», {3}). Tardarán en cargarse y ocuparán mucha memoria al sonar. ¿Añadirlos igualmente?", big.length, big[0].name, fmtMB(big[0].size)), tr("Añadirlos"), tr("Cancelar"))) return false;
  return true;
}
const isQuota = e => !!e && (e.name==="QuotaExceededError" || /quota/i.test(String(e.message||"")));
function quotaToast(){ toast(tr("Este dispositivo se ha quedado sin espacio para más audios. Libera espacio o quita audios que no uses."), true); }

/* ------------------------------ actions ------------------------------ */''')
rep('''    t.blobKey = "u:"+uid();
    await IDB.set("blobs", t.blobKey, f);
    page.tiles.push(t); pos = fp+1; out.push({ t, sub:f._sub||"" });''','''    t.blobKey = "u:"+uid();
    try{ await IDB.set("blobs", t.blobKey, f); }catch(e){ if(isQuota(e)){ quotaToast(); break; } throw e; }
    page.tiles.push(t); pos = fp+1; out.push({ t, sub:f._sub||"" });''')
rep('''    await IDB.set("blobs", t.blobKey, f); S.library.unshift(t); out.push({ t, sub:f._sub||"" }); persistLocal();''','''    try{ await IDB.set("blobs", t.blobKey, f); }catch(e){ if(isQuota(e)){ quotaToast(); break; } throw e; }
    S.library.unshift(t); out.push({ t, sub:f._sub||"" }); persistLocal();''')
rep('''  if(!list.length){ toast("No he encontrado archivos de audio", true); return; }
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"»" : "Añadir "+list.length+" audios");''','''  if(!list.length){ toast("No he encontrado archivos de audio", true); return; }
  if(!await roomFor(list)) return [];
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"»" : "Añadir "+list.length+" audios");''')
rep('''  if(!list.length){ toast("No he encontrado archivos de audio", true); return []; }
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"» a la Fonoteca"''','''  if(!list.length){ toast("No he encontrado archivos de audio", true); return []; }
  if(!await roomFor(list)) return [];
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"» a la Fonoteca"''')
# downloads on a new device: stop at the first «disk full» instead of failing file after file
rep('''    catch(e){ fail++; console.warn("download", t.file, e); }''','''    catch(e){ fail++; console.warn("download", t.file, e); if(isQuota(e) && !quotaHit){ quotaHit=true; quotaToast(); idx=todo.length; } }''')
rep('''  let done=0, fail=0;
  const work = async ({p,t}) => {''','''  let done=0, fail=0, quotaHit=false;
  const work = async ({p,t}) => {''')
# ---------- 3. undo history bounded by size, not only by count ----------
rep('''const snapS=()=>JSON.parse(JSON.stringify(S));
function checkpoint(label, state){ hist.push({ label, state: state||snapS() }); if(hist.length>60) hist.shift(); redoSt.length=0; updateUndoBtn(); }''',
'''const snapS=()=>{ const j=JSON.stringify(S), o=JSON.parse(j); Object.defineProperty(o, "_sz", { value:j.length }); return o; };
/* At most 60 steps and about 40 MB of history (large layouts keep fewer steps) */
function checkpoint(label, state){
  const st=state||snapS(); hist.push({ label, state:st, sz: st._sz || JSON.stringify(st).length });
  let total=hist.reduce((a,h)=>a+(h.sz||0),0);
  while(hist.length>5 && (hist.length>60 || total>40e6)){ total-=hist[0].sz||0; hist.shift(); }
  redoSt.length=0; updateUndoBtn();
}''')
# ---------- 4. Fonoteca: show 100 rows at a time ----------
rep('''      for(const g of items){ const t=g.t;
        const r=document.createElement("div"); r.className="lib-row"''','''      for(const g of items.slice(0, limit)){ const t=g.t;
        const r=document.createElement("div"); r.className="lib-row"''')
rep('''          lpDone=false;
        });
        list.appendChild(r);
      }
      drawFoot();''','''          lpDone=false;
        });
        list.appendChild(r);
      }
      if(items.length>limit){ const more=document.createElement("button"); more.className="btn"; more.style.alignSelf="center"; more.textContent=tr("Mostrar {1} más", Math.min(100, items.length-limit)); more.onclick=()=>{ limit+=100; draw(); }; list.appendChild(more); }
      drawFoot();''')
rep('''let q="", filt="all", selMode=false, anchor="", shown=[];''','''let q="", filt="all", selMode=false, anchor="", shown=[], limit=100;''')
rep('''    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; sticky.clear(); draw(); };
    $("#lib-q",sh).oninput=e=>{ q=e.target.value.trim().toLowerCase(); draw(); };''','''    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; sticky.clear(); limit=100; draw(); };
    $("#lib-q",sh).oninput=e=>{ q=e.target.value.trim().toLowerCase(); limit=100; draw(); };''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
