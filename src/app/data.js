/* ------------------------------ IndexedDB ---------------------------- */
const IDB = (() => {
  let dbp = null;
  function open(){
    if(dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try{
        const r = indexedDB.open("jinglera", 1);
        /* If another tab holds the database locked (or an old deletion is pending), do not wait forever: the app starts without memory and warns */
        const tm = setTimeout(()=>{ IDB.stuck=true; rej(new Error("blocked")); }, 3000);   // dbp stays rejected: other reads fail immediately
        r.onupgradeneeded = () => { const d=r.result; if(!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); if(!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs"); };
        r.onsuccess = () => { clearTimeout(tm); const d=r.result; d.onversionchange = () => { d.close(); dbp=null; }; IDB.stuck=false; res(d); };
        r.onerror = () => { clearTimeout(tm); dbp=null; rej(r.error); };
      }catch(e){ rej(e); }
    });
    return dbp;
  }
  async function op(store, mode, fn){
    try{ const d=await open(); return await new Promise((res,rej)=>{ const tx=d.transaction(store,mode); const st=tx.objectStore(store); const rq=fn(st); tx.oncomplete=()=>res(rq&&rq.result); tx.onerror=()=>rej(tx.error); tx.onabort=()=>rej(tx.error); }); }
    catch(e){ console.warn("IDB", e); return undefined; }
  }
  /* Empties the database from the open connection: does not depend on the other tabs closing */
  async function wipe(){
    try{ const d=await open(); await new Promise((res,rej)=>{ const tx=d.transaction(["kv","blobs"],"readwrite"); tx.objectStore("kv").clear(); tx.objectStore("blobs").clear(); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); }
    catch(e){ console.warn("IDB wipe", e); try{ indexedDB.deleteDatabase("jinglera"); }catch(_){} }
  }
  const IDB = {
    stuck:false, wipe,
    get:(s,k)=>op(s,"readonly",st=>st.get(k)),
    set:(s,k,v)=>op(s,"readwrite",st=>st.put(v,k)),
    del:(s,k)=>op(s,"readwrite",st=>st.delete(k)),
    keys:(s)=>op(s,"readonly",st=>st.getAllKeys())
  };
  return IDB;
})();

/* ------------------------------- state ------------------------------- */
let S = null;            // documento compartido: {app, version, updatedAt, settings, pages:[...]}
let DEV = {...DEVICE_DEFAULTS}; // settings of this device
let cur = 0;             // current panel
let dirty = false;       // there are unsaved changes in the storage location
let provider = null;     // proveedor activo
const status = { kind:"local", text:"En este navegador", state:"ok" };
const loadingKeys = new Set();

function newState(){ return normalizeState({ app:"jinglera", version:3, updatedAt:0, settings:{...DEFAULT_SETTINGS}, audios:[], shows:[] }); }
function newShow(name){ return { id:uid(), name, updatedAt:Date.now(), pages:[newPage(tr("Panel {1}",1))] }; }
function newPage(name){ return { id:uid(), name, rows:null, cols:null, tiles:[] }; }
/* An audio of the Fonoteca: its file and everything about how it sounds and looks. Every tile that holds it shares all of this */
const AUDIO_DEFAULTS = { name:"", file:"", driveId:"", mtime:"", size:0, blobKey:"", duration:0, color:"", vol:1, fadeIn:0, fadeOut:0, loop:false,
  trimStart:0, trimEnd:0, retap:"", mix:"", hotkey:"", missing:false, duck:false, norm:0, nf:0, pack:"", srcHash:"", cat:"", folder:"", addedAt:0 };
/* folder: the Fonoteca folder it is in, a path like "Cuñas/Navidad" ("" = none); addedAt: when it was added (0 = before 0.66) */
/* cat: id of the colour category (Settings → colorRules) chosen by hand for this audio; "" = none (the conditions decide) */
/* srcHash: fingerprint of the file as it was added (before any MP3 conversion), to recognise the same file if it is added again */
/* A folder path, cleaned: "/"-separated names without empty parts, at most 8 levels */
const folderPath = v => (typeof v==="string" ? v : "").slice(0,400).split("/").map(x=>x.trim().slice(0,60)).filter(Boolean).slice(0,8).join("/");
function newAudio(p){ return Object.assign({ id:uid() }, AUDIO_DEFAULTS, p||{}); }
/* A tile of a panel only says where it is, which audio it holds and whether it is pinned.
   Every other field (name, file, volume…) is read from and written to its audio. Only id/pos/audio/pinned are saved */
class Tile {
  constructor(o, st){ this.id=o.id||uid(); this.pos=o.pos|0; this.audio=o.audio; this.pinned=o.pinned===true; Object.defineProperty(this, "_st", { value:st||S, writable:true }); }
  get A(){ return audioIn(this._st, this.audio); }
}
for(const k of Object.keys(AUDIO_DEFAULTS)) Object.defineProperty(Tile.prototype, k, { get(){ const a=this.A; return a ? a[k] : AUDIO_DEFAULTS[k]; }, set(v){ const a=this.A; if(a) a[k]=v; } });
const isTile = x => x instanceof Tile;
function newTile(audio, pos, st){ return new Tile({ audio:audio.id, pos }, st||S); }
/* Audio of a state by id (index kept with the state) */
function audioIn(st, id){
  let m=st._aidx; if(!m || m._n!==st.audios.length){ m=new Map(st.audios.map(a=>[a.id,a])); m._n=st.audios.length; Object.defineProperty(st, "_aidx", { value:m, writable:true, configurable:true }); }
  let a=m.get(id); if(!a || !st.audios.includes(a)){ a=st.audios.find(x=>x.id===id)||null; if(a) m.set(id,a); }
  return a;
}
const audioById = id => audioIn(S, id);
const set = () => S.settings;
const gridOf = p => ({ rows: p.rows || set().rows, cols: p.cols || set().cols });
const capOf = p => { const g=gridOf(p); return g.rows*g.cols; };
function tileAt(p,pos){ return p.tiles.find(t=>t.pos===pos); }
function freePos(p, from=0){ const cap=capOf(p), used=new Set(p.tiles.map(t=>t.pos)); for(let i=0;i<cap;i++){ const k=(from+i)%cap; if(!used.has(k)) return k; } return -1; }
const MAX_TILES = 400;   // per panel: beyond this the pads become too small to use and the panel too heavy
function arrangeInset(){ return arranging ? 34 : 0; }
function layoutFor(p, Wb, Hb){
  const g=gridOf(p), st=set(), gap=st.gap, cap=g.rows*g.cols, ins=arrangeInset();
  const W=Math.max(60, Wb-4-ins), H=Math.max(60, Hb-4-ins);
  const shape=st.tileShape;
  const ratio = shape==="fill" ? 0 : shape==="square" ? 1 : (()=>{ const [a,b]=shape.split(":").map(Number); return (a/b)||1; })();
  const fit=(c,r)=>{ let cw=(W-gap*(c-1))/c, ch=(H-gap*(r-1))/r; if(ratio){ cw=Math.min(cw, ch*ratio); ch=cw/ratio; } return { cw:Math.max(10,cw), ch:Math.max(10,ch) }; };
  let best={ cols:g.cols, rows:g.rows, ...fit(g.cols,g.rows) };
  if(st.layout!=="fixed"){
    let bestScore=-Infinity;
    for(let c=1;c<=cap;c++){
      const r=Math.ceil(cap/c);
      if(c>1 && (c-1)*r>=cap) continue;
      const f=fit(c,r);
      const score=Math.min(f.cw,f.ch) - (c*r-cap)*0.5 + (c===g.cols&&r===g.rows?0.5:0);
      if(score>bestScore){ bestScore=score; best={ cols:c, rows:r, ...f }; }
    }
  }
  return best;
}
const GridEdit = {
  begin(p, g){ return { p, g: g || gridOf(p), pos:new Map(p.tiles.map(t=>[t.id,t.pos])) }; },
  apply(s, rows, cols){
    rows=clamp(rows,1,20); cols=clamp(cols,1,20);
    const p=s.p, cap=rows*cols;
    if(p.tiles.length>cap) return false;
    p.tiles.forEach(t=>{ t.pos=s.pos.get(t.id); });
    const fixed=set().layout==="fixed", oc=s.g.cols;
    const over=[], used=new Set();
    for(const t of [...p.tiles].sort((a,b)=>a.pos-b.pos)){
      let np;
      if(fixed){ const r=Math.floor(t.pos/oc), c=t.pos%oc; np=(c<cols && r<rows) ? r*cols+c : -1; }
      else np = t.pos<cap ? t.pos : -1;
      if(np<0 || used.has(np)) over.push(t); else { t.pos=np; used.add(np); }
    }
    let k=0; for(const t of over){ while(used.has(k)) k++; t.pos=k; used.add(k); }
    p.rows=rows; p.cols=cols; return true;
  }
};
function noRoomMsg(p, rows, cols){ toast("No caben los "+p.tiles.length+" jingles de «"+p.name+"» en "+(clamp(rows,1,20)*clamp(cols,1,20))+" casillas", true); }
function resizeGrid(p, rows, cols){
  const snap=snapS(), s=GridEdit.begin(p);
  if(!GridEdit.apply(s, rows, cols)){ noRoomMsg(p, rows, cols); return false; }
  checkpoint("Tamaño de «"+p.name+"»", snap);
  touch(); render(); return true;
}
function applyGridAll(rows, cols){
  checkpoint("Tamaño de todos los paneles");
  let skipped=0;
  for(const q of S.pages){ const s=GridEdit.begin(q); if(GridEdit.apply(s, rows, cols)){ q.rows=null; q.cols=null; } else { skipped++; noRoomMsg(q, rows, cols); } }
  set().rows=rows; set().cols=cols;
  touch(); render();
  toast(skipped ? "Aplicado a "+(S.pages.length-skipped)+" panel(es); "+skipped+" no caben" : "Todos los paneles tienen ahora "+rows+" × "+cols);
}
/* Grows a full panel by one row (up to 20), then by one column (up to 20): at most 20 × 20 = 400 pads */
function ensureRoom(p){ if(freePos(p)<0){ const g=gridOf(p); if(g.rows<20){ p.rows=g.rows+1; p.cols=g.cols; } else if(g.cols<20){ p.rows=g.rows; p.cols=g.cols+1; } else return false; } return true; }
/* Panels shown on this device: those of the chosen show (in its order), or all of them */
/* The show open on this device (each device can have a different one). Its panels are S.pages */
function openShow(){ return S && (S.shows||[]).find(x=>x.id===DEV.openShow) || null; }
function PV(){ return S.pages; }
/* Panels of every show (the Fonoteca is shared by all of them) */
const allPages = st => (st||S).shows.flatMap(x=>x.pages);
/* Moves a panel one place left (-1) or right (+1) */
function movePage(p, d){
  const V=S.pages, i=V.indexOf(p), j=i+d; if(i<0 || j<0 || j>=V.length) return false;
  checkpoint("Mover panel");
  V[i]=V[j]; V[j]=p;
  cur=j; touch(); render(); return true;
}
function findTile(id){ for(const p of S.pages){ const t=p.tiles.find(t=>t.id===id); if(t) return {p,t}; } return null; }
function normalizeState(s){
  s.settings = Object.assign({...DEFAULT_SETTINGS}, s.settings||{});
  { const src=Array.isArray(s.settings.colorRules) ? s.settings.colorRules : DEFAULT_SETTINGS.colorRules, seen=new Set();
    const secs=v=>{ const n=+v; return isFinite(n) && n>0 ? Math.min(36000, Math.round(n*10)/10) : null; };
    s.settings.colorRules = src.filter(x=>x && typeof x==="object").slice(0,30).map((g,i)=>{
      // 0.33 (fixed types) and 0.34 (min/max/q/flags) are turned into conditions
      const old={ short:{ name:"Cortos", max:g.n||5 }, long:{ name:"Largos", min:g.n||60 }, acap:{ name:"Acapellas", acap:true }, loop:{ name:"En bucle", loop:true }, duck:{ name:"Con ducking", duck:true }, name:{ name:g.q ? "«"+g.q+"»" : "", q:g.q||"" } }[g.k];
      const r=Object.assign({}, g, old||{});
      let conds=Array.isArray(r.conds) ? r.conds : null;
      if(!conds){ conds=[]; const mn=secs(r.min), mx=secs(r.max);
        if(mn!=null && mx!=null) conds.push({ t:"between", a:mn, b:mx }); else if(mn!=null) conds.push({ t:"more", a:mn }); else if(mx!=null) conds.push({ t:"less", a:mx });
        if(r.q) conds.push({ t:"name", q:r.q }); for(const f of ["acap","loop","duck"]) if(r[f]===true) conds.push({ t:f }); }
      conds=conds.filter(c=>c && COND_TYPES.some(k=>k[0]===c.t)).slice(0,4).map(c=>{ const o={ t:c.t };
        if(c.t==="name"||c.t==="noname") o.q=String(c.q||"").slice(0,40);
        if(c.t==="between"||c.t==="more"||c.t==="less"){ const a=secs(c.a); if(a!=null) o.a=a; }
        if(c.t==="between"){ const b=secs(c.b); if(b!=null) o.b=b; }
        return o; });
      let id=typeof r.id==="string" && r.id ? r.id.slice(0,24) : (g.k||"cat"); while(seen.has(id)) id+="-"+i; seen.add(id);
      return { id, name:String(r.name||"").slice(0,40), on:r.on===true, c:/^#[0-9a-f]{6}$/i.test(r.c||"") ? r.c : "#868e96", conds:conds.length ? conds : [{ t:"between" }] }; }); }
  delete s.settings.scriptUrl; delete s.settings.scriptKey;
  // 0.12: defaults change to «On touch» and «Cut»; whoever still had the old untouched ones gets the new ones
  if(!(s.settings.rev>=2)){ if(s.settings.trigger==="up") s.settings.trigger="down"; if(s.settings.others==="crossfade") s.settings.others="cut"; s.settings.rev=2; }
  if(!(s.settings.rev>=3)){ if(s.settings.others==="cut") s.settings.others="crossfade"; if(s.settings.showHandles==="all") s.settings.showHandles="corner"; s.settings.trigger="down"; s.settings.rev=3; }
  if(!(s.settings.rev>=4)){ if(s.settings.swipeZone==="always") s.settings.swipeZone="down"; if(s.settings.conflict==="ask") s.settings.conflict="newest"; s.settings.rev=4; }
  if(!(s.settings.rev>=5)){ s.settings.tileNumbers=true; s.settings.rev=5; }   // 0.25.2: numbered tiles by default
  // 0.26: new model (one Fonoteca of audios; panels only point to them). Earlier layouts start afresh: their files stay where they were
  // 0.27: the panels belong to shows (documents); the Fonoteca is shared. A 0.26 layout becomes one show; older ones start afresh
  if(s.version===2){ s.shows=[{ id:uid(), name:tr("Mi show"), updatedAt:s.updatedAt||0, pages:Array.isArray(s.pages)?s.pages:[] }]; s.version=3; }
  else if(s.version!==3){ s.version=3; s.audios=[]; s.shows=[]; s.ignored=[]; }
  delete s.pages;
  // untrusted input (Drive, folders, backup files): keep only sane types and sizes
  const str = (v, n) => typeof v==="string" ? v.slice(0, n) : "";
  const num = (v, lo, hi, d) => (typeof v==="number" && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
  const cleanAudio = a => { a = (a && typeof a==="object") ? a : {};
    const o = newAudio(); for(const k of Object.keys(AUDIO_DEFAULTS)) if(k in a) o[k]=a[k];
    o.id=str(a.id,64)||uid(); o.name=str(o.name,200); o.file=str(o.file,255); o.blobKey=str(o.blobKey,600); o.driveId=str(o.driveId,200); o.mtime=str(o.mtime,64);
    o.color = /^#[0-9a-f]{3,8}$/i.test(o.color||"") ? o.color : ""; o.hotkey=str(o.hotkey,1); o.retap=str(o.retap,16); o.mix=str(o.mix,16); o.pack=str(o.pack,32); o.cat=str(o.cat,40); o.folder=folderPath(o.folder); o.addedAt=num(o.addedAt,0,1e14,0); o.srcHash=/^[0-9a-f]{32}$/.test(o.srcHash||"") ? o.srcHash : "";
    o.vol=num(o.vol,0,4,1); o.fadeIn=num(o.fadeIn,0,600000,0); o.fadeOut=num(o.fadeOut,0,600000,0);
    o.trimStart=num(o.trimStart,0,86400,0); o.trimEnd=num(o.trimEnd,0,86400,0); o.duration=num(o.duration,0,86400,0); o.size=num(o.size,0,1e13,0);
    o.norm=num(o.norm,0,16,0); o.nf=num(o.nf,-60,0,0); o.loop=o.loop===true; o.duck=o.duck===true; o.missing=o.missing===true;
    return o; };
  const seen=new Set();
  s.audios = (Array.isArray(s.audios)?s.audios:[]).slice(0, 200000).map(cleanAudio).filter(a=>!seen.has(a.id) && seen.add(a.id));
  Object.defineProperty(s, "_aidx", { value:null, writable:true, configurable:true });
  const ids=new Set(s.audios.map(a=>a.id));
  const cleanPages = pages => (Array.isArray(pages)?pages:[]).filter(p=>p && typeof p==="object").slice(0, 2000).map(p => {
    const o = { id:str(p.id,64)||uid(), name:str(p.name,120)||"Panel", rows:p.rows==null ? null : Math.floor(num(p.rows,1,20,4)), cols:p.cols==null ? null : Math.floor(num(p.cols,1,20,4)), tiles:[] };
    const used=new Set();
    for(const t of (Array.isArray(p.tiles)?p.tiles:[]).slice(0, MAX_TILES*4)){
      if(!t || typeof t!=="object" || !ids.has(t.audio)) continue;
      let pos=Math.floor(num(t.pos,0,MAX_TILES*4,0)); if(used.has(pos)) continue; used.add(pos);
      o.tiles.push(new Tile({ id:str(t.id,64)||uid(), pos, audio:t.audio, pinned:t.pinned===true }, s));
    }
    return o; });
  s.ignored = (Array.isArray(s.ignored) ? s.ignored : []).filter(x=>typeof x==="string").slice(0, 20000);
  // shows: [{id, name, updatedAt, pages}]; which one is open is chosen on each device
  const sids=new Set();
  s.shows = (Array.isArray(s.shows)?s.shows:[]).filter(x=>x && typeof x==="object").slice(0, 500).map(x=>{
    const o={ id:str(x.id,64)||uid(), name:str(x.name,80)||"Show", updatedAt:num(x.updatedAt,0,1e15,0), pages:cleanPages(x.pages) };
    if(x.openedAt) o.openedAt=num(x.openedAt,0,1e15,0);
    if(!o.pages.length) o.pages.push(newPage(tr("Panel {1}",1)));
    return o; }).filter(x=>!sids.has(x.id) && sids.add(x.id));
  // S.pages: the panels of the show open on this device (not saved: they are inside their show)
  Object.defineProperty(s, "pages", { configurable:true, enumerable:false,
    get(){ const o=s.shows.find(x=>x.id===DEV.openShow); return o ? o.pages : []; },
    set(v){ const o=s.shows.find(x=>x.id===DEV.openShow); if(o) o.pages=v; } });
  delete s.library; delete s.libraryFolder; delete s.libraryId; delete s.sets;
  if(s.settings.showHandles===true) s.settings.showHandles="all";
  if(s.settings.showHandles===false) s.settings.showHandles="none";
  return s;
}

/* ----------------------------- persistence --------------------------- */
let saveTimer = null;
function touch(opts={}){
  S.updatedAt = Date.now();
  if(!opts.keepShowDate){ const x=openShow(); if(x) x.updatedAt=S.updatedAt; }
  persistLocal(); scheduleAutoBackup();
  if(opts.noRemote || !provider || !provider.writePanel) return;
  dirty = true; if(!DEV.pending){ DEV.pending=true; persistDev(); } renderStatus();
  if(set().autosave){ clearTimeout(saveTimer); saveTimer=setTimeout(()=>saveRemote(), set().autosaveDelayMs); }
}
let persistBusy=false, persistAgain=false;
function persistLocal(){
  if(persistBusy){ persistAgain=true; return; }
  persistBusy=true;
  const snap=JSON.parse(JSON.stringify(S));
  IDB.set("kv","state",snap).catch(e=>{ if(isQuota(e)) quotaToast(); else console.warn("local save", e); })
    .finally(()=>{ persistBusy=false; if(persistAgain){ persistAgain=false; persistLocal(); } });
}
function persistDev(){ IDB.set("kv","device",{...DEV}); }
let saving = null, saveAgain = false, saveFailed = false;
const whereName = () => provider && provider.kind==="folder" ? "la carpeta" : provider && provider.web ? "Google Drive" : "Drive";
function layoutSig(st){ if(!st) return ""; return JSON.stringify([(st.shows||[]).map(x=>[x.id,x.name,(x.pages||[]).map(p=>[p.name,p.rows,p.cols,(p.tiles||[]).map(t=>[t.pos,t.audio,t.pinned]).sort()])]),
  (st.audios||[]).map(a=>[a.id,a.name,a.file,a.color,a.vol,a.loop,a.hotkey,a.duck,a.norm,a.trimStart,a.trimEnd,a.cat,a.folder]).sort()]); }
const hasContent = st => !!st && ((st.audios||[]).length>0 || (st.shows||[]).some(x=>(x.pages||[]).some(p=>(p.tiles||[]).length)));
/* Automatic backup shortly after each change: the layout is saved here and its audio stays stored on this device */
let autoBackupTimer=0;
function scheduleAutoBackup(){ clearTimeout(autoBackupTimer); autoBackupTimer=setTimeout(()=>backupLocal("Copia automática"), 20000); }
const strHash = str => { let h=5381; for(let i=0;i<str.length;i++) h=((h<<5)+h+str.charCodeAt(i))|0; return (h>>>0).toString(36)+":"+str.length; };
const countTiles = st => (st.audios||[]).length;
/* Index of backups ([{at, reason, key, sig, pages, tiles}]); each layout lives in its own entry "bk:<time>" */
async function backupIndex(){
  let idx=await IDB.get("kv","backups-idx"); if(idx) return idx;
  idx=[]; const old=(await IDB.get("kv","backups"))||[];   // migrate the old single list
  for(const b of old){ const key="bk:"+b.at; await IDB.set("kv", key, b.state); idx.push({ at:b.at, reason:b.reason, key, sig:strHash(layoutSig(b.state)), pages:(Array.isArray(b.state.shows) ? b.state.shows.reduce((n,x)=>n+((x&&x.pages)||[]).length,0) : (b.state.pages||[]).length), tiles:countTiles(b.state) }); }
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
    idx.unshift({ at, reason, key, sig, pages:allPages().length, tiles:countTiles(S) });
    // at most 20, and nothing older than 30 days beyond the 5 most recent (audio is shared, never duplicated)
    const old=Date.now()-30*86400000, keep=idx.filter((b,i)=>i<5 || b.at>old).slice(0,20);
    for(const b of idx) if(!keep.includes(b)) await IDB.del("kv", b.key);
    await IDB.set("kv","backups-idx", keep);
  }catch(e){ if(isQuota(e)) quotaToast(); else console.warn("local copy", e); }
}
/* One show as a file: the show and the Fonoteca audio it uses (the audio stays in the Fonoteca) */
const showFileName = x => (String(x.name||"Show").replace(/[\\/:*?"<>|]/g,"-").trim().slice(0,100)||"Show")+".json";
function showFileJSON(x, st){
  const ids=new Set(); (x.pages||[]).forEach(p=>(p.tiles||[]).forEach(t=>ids.add(t.audio)));
  const audios=(st.audios||[]).filter(a=>ids.has(a.id)).map(a=>{ const o=JSON.parse(JSON.stringify(a)); delete o.missing; return o; });
  return JSON.stringify({ app:"jinglera-show", version:3, savedAt:new Date().toISOString(), by:"Jinglera "+APP_VERSION, show:JSON.parse(JSON.stringify(x)), audios }, null, 1);
}
let showsWriting=Promise.resolve();
function writeShowsLater(){ if(!provider || !provider.writeShows) return; const st=JSON.parse(JSON.stringify(S)), p=provider;
  showsWriting=showsWriting.then(()=>p.writeShows(st)).catch(e=>console.warn("Shows", e)); }
let remoteMoved=false;
async function saveRemote(opts={}){
  if(!provider || !provider.writePanel){ dirty=false; renderStatus(); return; }
  if(saving){ saveAgain=true; return saving; }
  saving = (async()=>{
    setStatus("busy","Guardando…");
    try{
      if(!opts.fresh && provider.stamp && provider.lastStamp){ const st=await provider.stamp(); if(st && st!==provider.lastStamp){ remoteMoved=true; return; } }
      const body=panelJSON(), sent=JSON.parse(body); await provider.writePanel(body); DEV.lastRemoteAt=sent.updatedAt||0; dirty=false; DEV.pending=false; markKnown(normalizeState(sent)); saveFailed=false; setStatus("ok", provider.label); writeShowsLater(); }
    catch(e){ console.error(e);
      if(e.auth){ setStatus("err", tr("Toca para conectar con Google Drive")); googleBanner(); }
      else setStatus("err","No se pudo guardar: "+errMsg(e));
      if(!saveFailed){ saveFailed=true; backupLocal("No se pudo guardar en "+whereName()); } }
  })();
  await saving; saving=null;
  if(remoteMoved){ remoteMoved=false; saveAgain=false; return syncNow(); }   // another device saved meanwhile: merge, then save the result
  if(saveAgain){ saveAgain=false; return saveRemote(); }
}
function panelJSON(){
  const out = JSON.parse(JSON.stringify(S));
  out.savedBy = "Jinglera "+APP_VERSION; out.savedAt = new Date().toISOString();
  return JSON.stringify(out, null, 1);
}
function errMsg(e){ if(!e) return "error desconocido"; if(e.code) return e.code+(e.message?": "+String(e.message).slice(0,160):""); return String(e.message||e).slice(0,200); }

