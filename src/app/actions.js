/* ------------------------------ actions ------------------------------ */
/* If an audio lost its file and a file with the same name is added again, it gets it back (with its settings and tiles) */
async function relinkMissing(list){
  const lost = S.audios.filter(a=>a.missing);
  if(!lost.length) return list;
  const rest=[]; let n=0;
  for(const f of list){
    const a = lost.find(x=>!x._done && (x.file===f.name || stripExt(x.file||"")===stripExt(f.name)));
    if(!a){ rest.push(f); continue; }
    a._done=true; n++;
    a.blobKey="u:"+uid(); a.missing=false; a.size=f.size; a.file=f.name;
    await IDB.set("blobs", a.blobKey, f); Audio_.decode(a.blobKey);
    if(provider && provider.addFile){ try{ await uploadAudio(a, f); }catch(e){ console.warn(e); } }
  }
  lost.forEach(a=>{ delete a._done; });
  if(n){ touch(); render(); toast(tr("{1} jingle(s) recuperados en su sitio", n)); }
  return rest;
}
const isAudioFile = f => isAudioName(f.name) || /^audio\//.test(f.type);
/* Brings audio files into the Fonoteca: stored on this device at once and copied to where the jingles are saved.
   each(audio) is called as soon as each one is ready (to place it on a panel straight away). Returns [{a, sub}] */
async function importFiles(list, each){
  const out=[], made=new Map();
  for(const f of list){
    // already in the Fonoteca (or twice in this batch): that audio is used, nothing is copied again
    const same = f._same || (f._twin && made.get(f._twin));
    if(same){ out.push({ a:same, sub:f._sub||"", dup:true }); if(each) each(same); continue; }
    if(f._twin) continue;
    const a=newAudio({ name:stripExt(f.name), file:f.name, size:f.size, srcHash:f._fp||"", folder:folderPath(f._dir||""), addedAt:Date.now() }); a.blobKey="u:"+uid();
    if(f._fp) made.set(f._fp, a);
    try{ await IDB.set("blobs", a.blobKey, f); }catch(e){ if(isQuota(e)){ quotaToast(); break; } throw e; }
    S.audios.push(a); out.push({ a, sub:f._sub||"" }); persistLocal();
    if(each) each(a);
    Audio_.decode(a.blobKey).then(b=>b&&updateDurationFor(a.blobKey,b.duration));
    if(provider && provider.addFile){
      const k0=a.blobKey; loadingKeys.add(k0); refreshAudio(a);
      try{ await uploadAudio(a, f); Audio_.decode(a.blobKey).then(b=>b&&updateDurationFor(a.blobKey,b.duration)); }
      catch(e){ console.error(e); toast(tr("«{1}» está en la Fonoteca de este dispositivo, pero no se pudo copiar a {2}: {3}", f.name, whereName(), errMsg(e)), true); }
      loadingKeys.delete(k0); refreshAudio(a);
    }
  }
  return out;
}
/* The files to bring in, in order. Those already in the Fonoteca are marked (see markDuplicates) and are not stored again.
   place: they will go on a panel, so even if all of them are already in the Fonoteca there is something to do */
async function prepareFiles(files, label, place){
  let list=[...files].filter(isAudioFile);
  if(!list.length){ toast("No he encontrado archivos de audio", true); return null; }
  const dups=await markDuplicates(list);
  const isNew=f=>!f._same && !f._twin;
  if(dups===list.length && !place) return list;
  if(!await roomFor(list.filter(isNew))) return null;
  checkpoint(label(list));
  const wel=document.getElementById("welcome"); if(wel) wel.remove();
  const rest=new Set(await relinkMissing(list.filter(isNew)));
  list=list.filter(f=>!isNew(f) || rest.has(f)); if(!list.length) return null;
  if(set().mp3Mode!=="off"){ const conv=[]; for(const f of list){ const c=isNew(f) ? await maybeMp3(f) : f; if(c!==f){ c._sub=f._sub; c._fp=f._fp; c._dir=f._dir; } conv.push(c); } list=conv; }
  return list;
}
/* To the Fonoteca only */
async function addToLibrary(files){
  const list = await prepareFiles(files, l=>l.length===1 ? "Añadir «"+stripExt(l[0].name)+"» a la Fonoteca" : tr("Añadir {1} audios a la Fonoteca", l.length));
  if(!list) return [];
  const out = await importFiles(list), fresh=out.filter(x=>!x.dup), dups=list.filter(f=>f._same||f._twin).length;
  if(fresh.length){ touch(); render(); }
  if(!fresh.length) toast(dupNote(dups), false);
  else toast(tr("{1} audio(s) añadidos a la Fonoteca", fresh.length)+(dups ? ". "+dupNote(dups) : ""), false, { label:"Deshacer", fn:undo });
  onNewTiles(fresh.map(x=>x.a));
  return out;
}
/* To the Fonoteca and to the free slots of a panel (from startPos, when dropped on a tile) */
async function addFiles(page, files, startPos){
  let list = await prepareFiles(files, l=>l.length===1 ? "Añadir «"+stripExt(l[0].name)+"»" : "Añadir "+l.length+" audios", true);
  if(!list) return [];
  let pos = startPos ?? 0; const overflow=[];
  // dropped on a full tile: the first file replaces its audio
  if(startPos!=null && tileAt(page,startPos) && !list[0]._same && !list[0]._twin){ await replaceAudio(page, tileAt(page,startPos), list[0], list.length, true); list=list.slice(1); pos++; }
  const dups=list.filter(f=>f._same||f._twin).length;
  const out = await importFiles(list, a=>{
    if(page.tiles.some(t=>t.audio===a.id)) return;   // already in this panel
    let fp=freePos(page, pos); if(fp<0){ ensureRoom(page); fp=freePos(page, pos); }
    if(fp<0){ overflow.push(a); return; }
    page.tiles.push(newTile(a, fp)); pos=fp+1; render();
  });
  touch(); render();
  if(overflow.length) toast(tr("El panel «{1}» está lleno ({2} casillas): {3} audio(s) se han quedado solo en la Fonoteca.", page.name, MAX_TILES, overflow.length), true);
  else if(dups) toast(dupNote(dups));
  onNewTiles(out.filter(x=>!x.dup).map(x=>x.a));
  return out;
}
/* «Change audio»: the audio gets a new file and keeps its settings, on all its tiles */
async function replaceAudio(page, t, f, total, noCheckpoint){
  const a = isTile(t) ? t.A : t; if(!a) return;
  const n = audioRefs(a.id).length;
  const ok = await confirmDlg("Reemplazar audio", tr("¿Sustituir «{1}» por «{2}»? Se conservan sus ajustes", a.name||a.file, f.name)+(n>1 ? " "+tr("en sus {1} casillas", n) : "")+"."+(total===2?" El otro archivo irá a un hueco libre.":total>2?" Los otros "+(total-1)+" archivos irán a los huecos libres.":""), "Reemplazar", "Mantener el actual");
  if(!ok) return;
  if(!noCheckpoint) checkpoint("Cambiar el audio de «"+(a.name||a.file)+"»");
  f = await maybeMp3(f);
  const old = {...a};
  if(!a.name || a.name===stripExt(a.file||"")) a.name = stripExt(f.name);
  Object.assign(a, { blobKey:"u:"+uid(), file:f.name, size:f.size, missing:false, duration:0, driveId:"", mtime:"", norm:0, nf:0 });
  await IDB.set("blobs", a.blobKey, f); Audio_.decode(a.blobKey).then(b=>b&&updateDurationFor(a.blobKey,b.duration));
  if(provider && provider.addFile){
    try{ await uploadAudio(a, f); }catch(e){ toast("No se pudo copiar el nuevo audio: "+errMsg(e), true); }
    if(old.file && !old.missing && !S.audios.some(x=>x!==a && fileKey(x)===fileKey(old))) trashAudioLater(old);
  }
  touch(); render();
}
/* «Remove from the panel»: the tile is emptied; the audio stays in the Fonoteca */
async function removeTile(id){
  const ft = findTile(id); if(!ft) return;
  const {p,t} = ft, name = t.name||t.file;
  checkpoint("Quitar «"+name+"» de «"+p.name+"»");
  Audio_.stopTile(t.id, 30);
  commitOp({ page:p, tile:t, idx:t.pos }, null);
  touch(); render();
  toast(tr("«{1}» quitado de «{2}»; sigue en la Fonoteca", name, p.name), false, { label:"Deshacer", fn:undo });
}
/* ------------------------- gap engine ------------------------- */
/* A panel is a row of tiles (full or empty). Depending on the «Gap behaviour» setting:
   - separators: removing something shifts what follows to the left up to the next gap; inserting pushes up to the next gap
   - fixed: removing leaves a gap; inserting pushes up to the next gap
   - list: removing or inserting shifts everything after it (gaps included) */
function gapMode(){ return set().gapMode || "separators"; }
function slotsOf(p){
  let n=capOf(p); for(const t of p.tiles) n=Math.max(n, t.pos+1);
  const a=new Array(n).fill(null);
  for(const t of p.tiles){ if(t.pos>=0 && !a[t.pos]) a[t.pos]=t; else a.push(t); }
  return a;
}
function nextNull(a,i){ for(let k=i;k<a.length;k++) if(a[k]===null) return k; return -1; }
/* Pinned tiles never move when others shift: the shift works on the other slots and skips theirs */
function viaFree(a, i, fn){
  const idx=[]; for(let k=0;k<a.length;k++) if(!(a[k] && a[k].pinned)) idx.push(k);
  let j=idx.findIndex(k=>k>=i); if(j<0) j=idx.length;
  const b=idx.map(k=>a[k]); fn(b, j);
  for(let m=0;m<Math.max(b.length, idx.length);m++){ const v = m<b.length ? b[m] : null; if(m<idx.length) a[idx[m]]=v; else a.push(v); }
}
function closeAt(a,i,mode){ if(mode==="fixed") return; viaFree(a, i, (b,j)=>closeAtRaw(b,j,mode)); }
function openAt(a,i,mode){
  if(i>=a.length){ while(a.length<=i) a.push(null); return; }
  if(a[i]===null) return;
  viaFree(a, i, (b,j)=>openAtRaw(b,j,mode));
}
function closeAtRaw(a,i,mode){
  if(mode==="fixed") return;
  let end = a.length;
  if(mode!=="list"){ const j=nextNull(a,i+1); if(j>=0) end=j; }
  for(let k=i;k<end-1;k++) a[k]=a[k+1];
  a[end-1]=null;
}
function openAtRaw(a,i,mode){
  if(i>=a.length){ while(a.length<=i) a.push(null); return; }
  if(a[i]===null) return;
  if(mode==="list"){ a.splice(i,0,null); if(a[a.length-1]===null) a.pop(); return; }
  let j=nextNull(a,i); if(j<0){ a.push(null); j=a.length-1; }
  for(let k=j;k>i;k--) a[k]=a[k-1];
  a[i]=null;
}
/* src: {page, tile|null (null = gap), idx};  tg: null | {mode:"insert"|"swap"|"move", page, pos} */
function planOp(src, tg){
  const mode=gapMode();
  const closeMode = (!src.tile && mode==="fixed") ? "separators" : mode;
  const openMode = mode==="list" ? "list" : "carry";
  const A=slotsOf(src.page);
  const same = !!tg && tg.page===src.page;
  const B = tg ? (same ? A : slotsOf(tg.page)) : null;
  if(tg && tg.mode==="move" && !src.tile) return { A, B, noop:true };
  if(tg && tg.mode==="swap"){
    const T=B[tg.pos]; if(!T || T===src.tile || T.pinned) return { A, B, noop:true };
    const ti=B.indexOf(T);
    if(src.tile){ B[ti]=src.tile; A[src.idx]=T; } else { A[src.idx]=T; B[ti]=null; }
    return { A, B };
  }
  const T = tg ? (B[tg.pos]||null) : null;
  A[src.idx]=null; closeAt(A, src.idx, closeMode);
  if(!tg) return { A, B };
  if(tg.mode==="insert"){
    let idx = T ? B.indexOf(T) : tg.pos;
    if(!T && same && closeMode!=="fixed" && src.idx<tg.pos) idx=Math.max(0, tg.pos-1);
    while(B[idx] && B[idx].pinned) idx++;   // never in a pinned tile's slot
    openAt(B, idx, openMode);
    B[idx] = src.tile || null;
  } else if(tg.mode==="move"){
    let idx=tg.pos; while(idx<B.length && B[idx]!==null) idx++;
    while(B.length<=idx) B.push(null);
    B[idx]=src.tile;
  }
  return { A, B };
}
function growToFit(p){ while(p.tiles.some(t=>t.pos>=capOf(p))){ const g=gridOf(p); p.rows=g.rows+1; p.cols=g.cols; } }
function commitOp(src, tg){
  const r=planOp(src, tg); if(r.noop) return false;
  const apply=(page, arr)=>{ page.tiles = arr.filter(Boolean); arr.forEach((t,k)=>{ if(t) t.pos=k; }); growToFit(page); };
  apply(src.page, r.A);
  if(tg && tg.page!==src.page) apply(tg.page, r.B);
  return true;
}
/* -------------------------------- undo -------------------------------- */
const hist=[], redoSt=[];
const sessionAdded=new Set(), sessionDeleted=new Set();
const pendingTrash=new Map();
const snapS=()=>{ const j=JSON.stringify(S), o=JSON.parse(j); Object.defineProperty(o, "_sz", { value:j.length }); return o; };
/* At most 60 steps and about 40 MB of history (large layouts keep fewer steps) */
function checkpoint(label, state){
  const st=state||snapS(); hist.push({ label, state:st, sz: st._sz || JSON.stringify(st).length });
  let total=hist.reduce((a,h)=>a+(h.sz||0),0);
  while(hist.length>5 && (hist.length>60 || total>40e6)){ total-=hist[0].sz||0; hist.shift(); }
  redoSt.length=0; updateUndoBtn();
}
function clearHistory(){ hist.length=0; redoSt.length=0; updateUndoBtn(); }
function updateUndoBtn(){
  const eu=document.getElementById("eb-undo"), er=document.getElementById("eb-redo"); if(eu){ eu.disabled=!hist.length; er.disabled=!redoSt.length; }
  const b=document.getElementById("undobtn"), r=document.getElementById("redobtn"); if(!b) return;
  b.disabled=!hist.length;
  b.title = hist.length ? tr("Deshacer: {1} (Ctrl+Z)", hist[hist.length-1].label) : tr("Nada que deshacer");
  if(r){ r.disabled=!redoSt.length; r.title = redoSt.length ? tr("Rehacer: {1} (Ctrl+Y)", redoSt[redoSt.length-1].label) : tr("Nada que rehacer"); }
}
/* Identity of the file of an audio in the storage location ("" if it is only on this device) */
function fileKey(a){
  if(!a || a.missing || !provider) return "";
  if(provider.kind==="drive") return a.driveId||"";
  if(provider.kind==="folder") return a.file||"";
  return "";
}
function scheduleTrash(key, fn){ cancelTrash(key); pendingTrash.set(key, setTimeout(async()=>{ pendingTrash.delete(key); try{ await fn(); }catch(e){ console.warn("trash", e); } }, 12000)); }
function cancelTrash(key){ const h=pendingTrash.get(key); if(h){ clearTimeout(h); pendingTrash.delete(key); } }
/* The file is hidden at once and goes to the trash after 12 s, so it can be undone without losing anything */
function trashAudioLater(a){
  const key=fileKey(a); if(!key || !provider || !provider.trashFile) return;
  if(!S.ignored.includes(key)) S.ignored.push(key);
  sessionDeleted.add(key);
  const copy={...a};
  scheduleTrash(key, ()=>provider.trashFile(copy));
}
function reconcile(prev, next){
  const keys = st => { const m=new Map(); (st.audios||[]).forEach(a=>{ const k=fileKey(a); if(k) m.set(k,a); }); return m; };
  const a=keys(prev), b=keys(next);
  for(const [k] of b) if(!a.has(k)) cancelTrash(k);
  next.ignored = (next.ignored||[]).filter(k=>!b.has(k));
  for(const [k,v] of a) if(!b.has(k) && (sessionAdded.has(k) || sessionDeleted.has(k)) && provider && provider.trashFile){
    if(!next.ignored.includes(k)) next.ignored.push(k);
    const copy={...v}; scheduleTrash(k, ()=>provider.trashFile(copy));
  }
}
function restoreState(st){
  const prev=S;
  const next=normalizeState(JSON.parse(JSON.stringify(st)));
  next._origin=prev._origin;
  reconcile(prev, next);
  S=next; cur=clamp(cur,0,PV().length-1);
  applySettings(); touch(); render(); fetchMissingBlobs(); preloadAround();
  const wel=document.getElementById("welcome"); if(wel && !isAllEmpty()) wel.remove();
}
function undo(){
  if(!hist.length){ toast("No hay nada que deshacer"); return; }
  const e=hist.pop(); redoSt.push({ label:e.label, state:snapS() });
  restoreState(e.state); updateUndoBtn();
  toast("Deshecho: "+e.label, false, { label:"Rehacer", fn:redo });
}
function redo(){
  if(!redoSt.length){ toast("No hay nada que rehacer"); return; }
  const e=redoSt.pop(); hist.push({ label:e.label, state:snapS() });
  restoreState(e.state); updateUndoBtn();
  toast("Rehecho: "+e.label, false, { label:"Deshacer", fn:undo });
}
