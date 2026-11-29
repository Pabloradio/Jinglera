# 0.22.0 (part 1, scalability): lazy panel rendering, O(1) slot lookups, panel size cap, voice cap,
# coalesced local saves, backups stored one per key, lazy downloads on mobile data, Drive listing guard
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.21.0"','const APP_VERSION = "0.22.0"')
# ---- slots: O(n) lookups instead of O(n²), and a cap per panel ----
rep('''function freePos(p, from=0){ const cap=capOf(p); for(let i=0;i<cap;i++){ const k=(from+i)%cap; if(!tileAt(p,k)) return k; } return -1; }''',
'''function freePos(p, from=0){ const cap=capOf(p), used=new Set(p.tiles.map(t=>t.pos)); for(let i=0;i<cap;i++){ const k=(from+i)%cap; if(!used.has(k)) return k; } return -1; }
const MAX_TILES = 400;   // per panel: beyond this the pads become too small to use and the panel too heavy''')
rep('''function ensureRoom(p){ if(freePos(p)<0){ const g=gridOf(p); p.rows=g.rows+1; p.cols=g.cols; } }''',
    '''function ensureRoom(p){ if(freePos(p)<0){ const g=gridOf(p); if((g.rows+1)*g.cols > MAX_TILES) return false; p.rows=g.rows+1; p.cols=g.cols; } return true; }''')
# addFiles: when the panel is full, the rest goes to the Fonoteca
rep('''    let fp = freePos(page, pos); if(fp<0){ ensureRoom(page); fp=freePos(page,pos); }
    const t = newTile({ name:stripExt(f.name), file:f.name, pos:fp, size:f.size });''','''    let fp = freePos(page, pos); if(fp<0){ ensureRoom(page); fp=freePos(page,pos); }
    if(fp<0){ overflow.push(f); continue; }
    const t = newTile({ name:stripExt(f.name), file:f.name, pos:fp, size:f.size });''')
rep('''  let pos = startPos ?? 0, firstDone = false; const out=[];''','''  let pos = startPos ?? 0, firstDone = false; const out=[], overflow=[];''')
rep('''      UI.updateTileMeta(t);
    }
  }
  touch(); render();
  return out;''','''      UI.updateTileMeta(t);
    }
  }
  touch(); render();
  if(overflow.length){ toast(tr("El panel «{1}» está lleno ({2} casillas): {3} audio(s) han ido a la Fonoteca.", page.name, MAX_TILES, overflow.length), true); out.push(...((await addToLibrary(overflow))||[])); }
  return out;''')
rep('''  let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
  t.pos=fp; page.tiles.push(t);
  return t;''','''  let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
  if(fp<0){ if(i>=0) S.library.splice(i,0,t); toast(tr("El panel «{1}» está lleno ({2} casillas).", page.name, MAX_TILES), true); return null; }
  t.pos=fp; page.tiles.push(t);
  return t;''')
# ---- rendering: only the current panel and its neighbours are built; the rest are built when reached ----
rep('''  function render(){
    tileEls.clear();
    fitSwipeZone();
    track.innerHTML="";
    S.pages.forEach((p,pi)=>{
      const g=gridOf(p);
      const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi;''','''  const NEAR = 2;   // panels on each side that are built; the others are empty until reached
  function render(){
    tileEls.clear();
    fitSwipeZone();
    track.innerHTML="";
    S.pages.forEach((p,pi)=>{
      if(Math.abs(pi-cur)>NEAR){ const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi; el.dataset.lazy="1"; track.appendChild(el); return; }
      track.appendChild(buildPage(p, pi));
    });
    positionTrack(false);
    renderChrome();
    onVoices();
    placeHandles();
  }
  /* Builds the panels around the current one that are still empty (after changing panel) */
  function ensurePages(){
    if(!S || !track) return; let built=false;
    for(let pi=Math.max(0,cur-NEAR); pi<=Math.min(S.pages.length-1,cur+NEAR); pi++){
      const el=track.children[pi]; if(el && el.dataset.lazy){ track.replaceChild(buildPage(S.pages[pi], pi), el); built=true; }
    }
    if(built) onVoices();
  }
  function buildPage(p, pi){
      const g=gridOf(p);
      const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi;''')
rep('''      const cap=g.rows*g.cols;
      for(let pos=0; pos<cap; pos++){
        const t=tileAt(p,pos);''','''      const cap=g.rows*g.cols, at=new Map(p.tiles.map(t=>[t.pos,t]));
      for(let pos=0; pos<cap; pos++){
        const t=at.get(pos);''')
rep('''        el.appendChild(d);
      }
      track.appendChild(el);
    });
    positionTrack(false);
    renderChrome();
    onVoices();
    placeHandles();
  }''','''        el.appendChild(d);
      }
      return el;
  }''')
rep('''  return { mount, render, renderChrome,''','''  return { mount, render, ensurePages, renderChrome,''')
rep('''  cur = i; DEV.lastPage=i; persistDev();
  UI.positionTrack(anim); UI.renderChrome(); preloadAround();''','''  cur = i; DEV.lastPage=i; persistDev();
  UI.ensurePages(); UI.positionTrack(anim); UI.renderChrome(); preloadAround();''')
# ---- at most 32 voices at once (overlap mode could otherwise pile up without limit) ----
rep('''    const src = ctx.createBufferSource(); src.buffer = buf;''','''    { const live=voices.filter(v=>!v.stopping); if(live.length>=32) fadeOut(live[0], 30); }
    const src = ctx.createBufferSource(); src.buffer = buf;''')
# ---- local saves: coalesced (one write at a time, the latest state wins) and flushed when the app is hidden ----
rep('''let persistQ = Promise.resolve();
function persistLocal(){ const snap=JSON.parse(JSON.stringify(S)); persistQ = persistQ.then(()=>IDB.set("kv","state",snap)); }''',
'''let persistBusy=false, persistAgain=false;
function persistLocal(){
  if(persistBusy){ persistAgain=true; return; }
  persistBusy=true;
  const snap=JSON.parse(JSON.stringify(S));
  IDB.set("kv","state",snap).catch(e=>{ if(isQuota(e)) quotaToast(); else console.warn("local save", e); })
    .finally(()=>{ persistBusy=false; if(persistAgain){ persistAgain=false; persistLocal(); } });
}''')
# ---- backups: one IndexedDB entry per backup + a small index (no rewriting of every backup on each change) ----
rep('''async function backupLocal(reason){
  try{
    if(!hasContent(S)) return;
    const list = (await IDB.get("kv","backups")) || [];
    if(list[0] && layoutSig(list[0].state)===layoutSig(S)) return;
    list.unshift({ at:Date.now(), reason, state:JSON.parse(JSON.stringify(S)) });
    // at most 20, and nothing older than 30 days beyond the 5 most recent (audio is shared, never duplicated)
    const old=Date.now()-30*86400000;
    await IDB.set("kv","backups", list.filter((b,i)=>i<5 || b.at>old).slice(0,20));
  }catch(e){ console.warn("local copy", e); }
}''','''const strHash = str => { let h=5381; for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))|0; return (h>>>0).toString(36)+":"+str.length; };
const countTiles = st => (st.pages||[]).reduce((a,p)=>a+(p.tiles||[]).length,0) + (st.library||[]).length;
/* Index of backups ([{at, reason, key, sig, pages, tiles}]); each layout lives in its own entry "bk:<time>" */
async function backupIndex(){
  let idx=await IDB.get("kv","backups-idx"); if(idx) return idx;
  idx=[]; const old=(await IDB.get("kv","backups"))||[];   // migrate the old single list
  for(const b of old){ const key="bk:"+b.at; await IDB.set("kv", key, b.state); idx.push({ at:b.at, reason:b.reason, key, sig:strHash(layoutSig(b.state)), pages:(b.state.pages||[]).length, tiles:countTiles(b.state) }); }
  await IDB.set("kv","backups-idx", idx); if(old.length) await IDB.del("kv","backups");
  return idx;
}
async function backupLocal(reason){
  try{
    if(!hasContent(S)) return;
    const idx=await backupIndex(), sig=strHash(layoutSig(S));
    if(idx[0] && idx[0].sig===sig) return;
    const at=Date.now(), key="bk:"+at;
    await IDB.set("kv", key, JSON.parse(JSON.stringify(S)));
    idx.unshift({ at, reason, key, sig, pages:S.pages.length, tiles:countTiles(S) });
    // at most 20, and nothing older than 30 days beyond the 5 most recent (audio is shared, never duplicated)
    const old=Date.now()-30*86400000, keep=idx.filter((b,i)=>i<5 || b.at>old).slice(0,20);
    for(const b of idx) if(!keep.includes(b)) await IDB.del("kv", b.key);
    await IDB.set("kv","backups-idx", keep);
  }catch(e){ if(isQuota(e)) quotaToast(); else console.warn("local copy", e); }
}''')
rep('''    ((await IDB.get("kv","backups"))||[]).forEach(b=>addRefs(b.state));''','''    for(const b of await backupIndex()) addRefs(await IDB.get("kv", b.key));''')
rep('''  const list = (await IDB.get("kv","backups")) || [];''','''  const list = await backupIndex();''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
