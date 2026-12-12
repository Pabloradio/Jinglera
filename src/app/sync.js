/* ------------------------------- providers --------------------------- */
/* Common interface:
   label, kind
   scan() -> { files:[{name,id,size,mtime}] (the audio of the Fonoteca folder), panel:obj|null (jinglera.json) }
   fetchFile(audio) -> Blob
   addFile(blob, name) -> {name,id,size,mtime}   (into the Fonoteca folder)
   trashFile(audio)
   writePanel(json) */

const LocalProvider = { kind:"local", label:"En este navegador", writePanel:null, origin:async()=>"local" };

/* ---------- Disk folder (Chrome / Edge, File System Access) ---------- */
function FolderProvider(root){
  const P = { kind:"folder", label:"Guardado en la carpeta «"+root.name+"»", root };
  async function* entries(dir){ for await (const e of dir.values()) yield e; }
  let libraryName="";
  async function libraryDir(make){
    if(libraryName){ try{ return await root.getDirectoryHandle(libraryName, { create:!!make }); }catch(e){} }
    for(const n of [tr("Fonoteca"), "Fonoteca"]){ try{ const d=await root.getDirectoryHandle(n); libraryName=n; return d; }catch(e){} }
    if(!make) return null;
    libraryName=tr("Fonoteca"); return root.getDirectoryHandle(libraryName, { create:true });
  }
  async function uniqueName(dir, name){
    let n=name, i=2; const base=stripExt(name), ext=name.slice(base.length);
    while(true){ try{ await dir.getFileHandle(n); n=base+" ("+(i++)+")"+ext; }catch(e){ return n; } }
  }
  async function writeFile(dir, name, blob){ const fh=await dir.getFileHandle(name,{create:true}); const w=await fh.createWritable(); await w.write(blob); await w.close(); return fh; }
  P.origin = async () => "folder:"+root.name;
  P.scan = async () => {
    let panel=null;
    for await (const e of entries(root)) if(e.kind==="file" && e.name==="jinglera.json"){ try{ panel = JSON.parse(await (await e.getFile()).text()); }catch(err){ toast("jinglera.json de la carpeta no es válido", true); } }
    const files=[], d=await libraryDir(false);
    if(d) for await (const f of entries(d)) if(f.kind==="file" && isAudioName(f.name)){ const file=await f.getFile(); files.push({ name:f.name, id:"", size:file.size, mtime:String(file.lastModified) }); }
    return { files, panel };
  };
  P.fetchFile = async (a) => { const d=await libraryDir(false); if(!d) throw new Error(tr("No encuentro la carpeta Fonoteca")); return (await d.getFileHandle(a.file)).getFile(); };
  P.addFile = async (blob, name) => { const d=await libraryDir(true); const n=await uniqueName(d, name); const fh=await writeFile(d, n, blob); const f=await fh.getFile(); return { name:n, id:"", size:f.size, mtime:String(f.lastModified) }; };
  P.trashFile = async (a) => {
    try{ const d=await libraryDir(false); const fh=await d.getFileHandle(a.file); const file=await fh.getFile();
      const bin=await root.getDirectoryHandle("_papelera",{create:true}); const n=await uniqueName(bin, a.file); await writeFile(bin, n, file); await d.removeEntry(a.file); }catch(e){ console.warn(e); }
  };
  P.writePanel = async (json) => { await writeFile(root, "jinglera.json", new Blob([json],{type:"application/json"})); };
  P.writeShows = async (st) => {
    const dir=await root.getDirectoryHandle("Shows", { create:true }), keep=new Set();
    for(const x of st.shows||[]){ const n=showFileName(x); keep.add(n); await writeFile(dir, n, new Blob([showFileJSON(x, st)], { type:"application/json" })); }
    for await (const e of entries(dir)) if(e.kind==="file" && /\.json$/i.test(e.name) && !keep.has(e.name)){
      try{ const bin=await root.getDirectoryHandle("_papelera",{create:true}); const file=await e.getFile(); await writeFile(bin, await uniqueName(bin, e.name), file); await dir.removeEntry(e.name); }catch(err){ console.warn(err); } }
  };
  return P;
}

/* ------------------------------ sync/merge --------------------------- */
function blobKeyFor(kind, f){ return kind==="drive" ? "d:"+f.id+":"+(f.size||0) : "f:"+f.name+":"+(f.size||0)+":"+(f.mtime||""); }
async function chooseLayout(local, remote){
  if(!remote) return local;
  if(!local) return remote;
  const pol = (remote.settings&&remote.settings.conflict) || local.settings.conflict || "newest";
  if(pol==="remote") return remote;
  if(pol==="local") return local;
  if(false && Math.abs((remote.updatedAt||0)-(local.updatedAt||0))>1000){
    const useRemote = await confirmDlg("Hay dos versiones de la disposición",
      "La guardada en "+(provider.kind==="drive"?"Drive":"la carpeta")+" es del "+new Date(remote.updatedAt||0).toLocaleString(LANG)+". La de este dispositivo es del "+new Date(local.updatedAt||0).toLocaleString(LANG)+". ¿Cuál quieres usar?",
      "Usar la de "+(provider.kind==="drive"?"Drive":"la carpeta"), "Usar la de este dispositivo");
    return useRemote ? remote : local;
  }
  return (remote.updatedAt||0) >= (local.updatedAt||0) ? remote : local;
}
function merge(layout, scan, kind){
  // The layout decides what is in the Fonoteca and on which tiles; the Fonoteca folder only provides the files.
  // A file in the folder that the layout does not know (added on another device, or copied into the folder on disk) shows up in the Fonoteca.
  const base = normalizeState(JSON.parse(JSON.stringify(layout)));
  const keep = base.settings.missing==="keep";
  const files = scan.files || [];
  const fkey = f => kind==="drive" ? f.id : f.name;
  const byKey = new Map(files.map(f=>[fkey(f), f]));
  const used = new Set(), ignored = new Set(base.ignored||[]), gone = new Set();
  const apply = (a,f) => { a.file=f.name; a.size=f.size; a.mtime=f.mtime; if(kind==="drive") a.driveId=f.id; a.missing=false; a.blobKey=blobKeyFor(kind, f); };
  for(const a of base.audios){
    const f = kind==="drive" ? (a.driveId ? byKey.get(a.driveId) : null) : (a.file ? byKey.get(a.file) : null);
    if(f){ apply(a,f); used.add(fkey(f)); }
    else if(/^u:/.test(a.blobKey||"")) a.missing=true;   // so far only on this device: it is copied there afterwards
    else if(keep) a.missing=true;
    else gone.add(a.id);
  }
  if(gone.size){ base.audios=base.audios.filter(a=>!gone.has(a.id)); for(const p of allPages(base)) p.tiles=p.tiles.filter(t=>!gone.has(t.audio)); }
  // a file uploaded in the last minutes may belong to another device that has not saved its layout yet (it is adding it with its
  // name, settings and tile): it waits, or it would come in twice, once without them
  const fresh = f => kind==="drive" && f.mtime && Date.now()-Date.parse(f.mtime) < 180000;
  for(const f of files){ const k=fkey(f); if(used.has(k) || ignored.has(k) || fresh(f)) continue; const a=newAudio({ name:stripExt(f.name) }); apply(a,f); base.audios.push(a); used.add(k); }
  base.ignored = [...ignored].filter(k=>files.some(f=>fkey(f)===k));
  return base;
}
async function syncNow(opts={}){
  if(!provider || !provider.scan){ return; }
  const direction = opts.direction || "auto";   // "auto" | "pull" (the cloud wins) | "push" (this device wins)
  setStatus("busy", direction==="pull" ? "Trayendo de "+whereName()+"…" : direction==="push" ? "Enviando a "+whereName()+"…" : "Sincronizando…");
  try{
    const origin = await provider.origin();
    const sameOrigin = S._origin===origin;
    const prevSnap = snapS();
    const openBefore = (()=>{ const x=openShow(); return x ? showSig(x) : null; })();
    const scan = await provider.scan();
    if(scan.panel && await newerElsewhere(scan.panel.savedBy)){ setStatus("err", tr("Hace falta actualizar Jinglera")); return; }
    const remote = scan.panel ? normalizeState(scan.panel) : null;
    let layout;
    if(direction==="pull"){ if(!remote) toast("No hay disposición guardada en "+whereName()+"; se mantiene la de este dispositivo"); layout = remote || S; }
    else if(direction==="push") layout = S;
    else if(sameOrigin) layout = remote ? mergeStates(S, remote) : S;
    else {
      // Different storage location: nothing of this device is uploaded without asking, and nothing is thrown away (a copy is kept)
      if(remote && layoutSig(remote)===layoutSig(S)) layout = S;
      else if(!hasContent(S)) layout = remote || S;
      else if(!remote || !hasContent(remote)){
        let up = DEV.uploadLocal==="yes" ? true : DEV.uploadLocal==="no" ? false : null;
        if(up===null){
          const r = await pickDlg(tr("¿Subir lo de este dispositivo a {1}?", whereName()),
            tr("Este dispositivo tiene {1} show(s) y {2} audio(s) que no están en {3}. ¿Los subes allí o empiezas allí sin nada? En los dos casos se guarda antes una copia de lo que tienes aquí.", (S.shows||[]).length, (S.audios||[]).length, whereName()),
            [tr("Subirlos"), tr("Empezar sin nada")], tr("Hacer siempre lo mismo en este dispositivo (se puede cambiar en Ajustes → Datos)"));
          up = r.i===0; if(r.remember){ DEV.uploadLocal = up ? "yes" : "no"; persistDev(); }
        }
        if(!up){ await backupLocal(tr("Antes de empezar sin nada en {1}", whereName())); layout = remote || newState(); }
        else layout = S;
      }
      else {
        const r = await pickDlg(tr("«{1}» ya tiene sus propios shows", whereName()),
          tr("Allí hay {1} show(s) y {2} audio(s); en este dispositivo, {3} y {4}. ¿Usas solo los de allí o juntas los de este dispositivo con ellos? En los dos casos se guarda antes una copia de lo que tienes aquí y puedes deshacerlo.", remote.shows.length, remote.audios.length, (S.shows||[]).length, (S.audios||[]).length),
          [tr("Usar los de «{1}»", whereName()), tr("Juntar los dos")]);
        if(r.i===1){ await backupLocal(tr("Antes de juntar con {1}", whereName())); layout = unionStates(remote, S); }
        else layout = remote;
      }
    }
    if(layout!==S && layout!==remote && hasContent(S) && layoutSig(layout)!==layoutSig(S)) await backupLocal(tr("Antes de juntar los cambios de {1}", whereName()));
    if(layout!==S && layout!==remote && mergeStates.dropped && mergeStates.dropped.length) toast(tr("Show(s) eliminados en otro dispositivo: {1}. Si hace falta, están en «Historial de tus shows» (Ajustes → Datos).", mergeStates.dropped.join(", ")));
    if(layout!==S && layout!==remote && mergeStates.conflicts && mergeStates.conflicts.length) toast(tr("«{1}» se cambió en dos dispositivos a la vez: se queda la versión más reciente y la otra se guarda como «{2}».", mergeStates.conflicts[0][0], mergeStates.conflicts[0][1]), false, { label:tr("Ver shows"), fn:()=>showsSheet() });
    if(layout===remote && layoutSig(remote)!==layoutSig(S)) await backupLocal(direction==="pull" ? "Antes de traer la disposición de "+whereName() : "Sustituida por la de "+whereName()+" al sincronizar");
    const merged = merge(layout, scan, provider.kind);
    merged._origin = origin;
    const twins = direction==="auto" ? joinTwins(merged) : [];
    if(remote) markKnown(remote);   // this device has now seen what the cloud has, even if the save that follows fails
    let changedFromRemoteForce = false;
    const changedFromRemote = () => changedFromRemoteForce || direction==="push" || !remote || JSON.stringify(stripVolatile(merged)) !== JSON.stringify(stripVolatile(remote));
    if(changedFromRemote()) merged.updatedAt = Math.max(Date.now(), (remote&&remote.updatedAt||0)+1);
    S = merged; ensureOpenShow(); cur = clamp(cur,0,PV().length-1);
    // can be undone: goes back to what there was before loading the outside layout
    if(layout===remote && remote && layoutSig(remote)!==layoutSig(prevSnap) && hasContent(prevSnap)){ hist.push({ label:tr("Cargar la disposición de {1}", whereName()), state:prevSnap }); if(hist.length>60) hist.shift(); redoSt.length=0; updateUndoBtn(); }
    persistLocal(); applySettings(); render();
    // the show open here was changed on another device: say so, by its name (nothing to decide: the changes are already joined)
    syncNow.openChanged = "";
    { const x=openShow(); if(direction==="auto" && sameOrigin && openBefore!=null && x && showSig(x)!==openBefore){ syncNow.openChanged=x.name; toast(tr("«{1}» se ha actualizado con cambios de otro dispositivo", x.name)); } }
    // when changing storage location or when this device pushes, whatever exists only here is copied there
    if(await healOrphans()) changedFromRemoteForce = true;
    await fetchMissingBlobs();
    preloadAround();
    if(changedFromRemote()){ await saveRemote({ fresh:true }); if(twins.length && provider.trashFile && !saveFailed) for(const a of twins){ try{ await provider.trashFile(a); }catch(e){ console.warn("twin", e); } } } else { DEV.pending=false; DEV.lastRemoteAt=(remote&&remote.updatedAt)||0; markKnown(); persistDev(); if(!writeShowsLater.done){ writeShowsLater.done=true; writeShowsLater(); } }
    gcBlobs();
    if(status.state!=="err") setStatus("ok", provider.label);
    setTimeout(autoDedupe, 1500);
    if(opts.toast) toast(direction==="pull" ? "Disposición traída de "+whereName() : direction==="push" ? "Disposición enviada a "+whereName() : tr("Al día con {1}", whereName()));
  }catch(e){
    console.error(e);
    if(!opts.quiet) backupLocal("Sin conexión con "+whereName());
    setStatus("err", e && e.auth ? tr("Toca para conectar con Google Drive") : driveErrText(e));
    if(e && e.auth) googleBanner();
  }
}
/* Copies to the storage location the audio that is on this device but not there (after changing folder, restoring a backup…) */
async function uploadAudio(a, blob){
  const r = await provider.addFile(blob, a.file || ((a.name||"jingle")+".mp3"));
  Object.assign(a, { file:r.name, size:r.size||blob.size, mtime:r.mtime||"", driveId:r.id||"", missing:false });
  sessionAdded.add(fileKey(a));
  const nk = blobKeyFor(provider.kind, { id:r.id, name:r.name, size:r.size||blob.size, mtime:r.mtime });
  await IDB.set("blobs", nk, blob); Audio_.forget(a.blobKey); a.blobKey = nk;   // the old key is kept by the history until it is no longer needed
}
async function healOrphans(){
  if(!provider || !provider.addFile) return false;
  const have = new Set((await IDB.keys("blobs"))||[]);
  const todo = S.audios.filter(a=>a.missing && a.blobKey && have.has(a.blobKey));
  if(!todo.length) return false;
  let n=0, fail=0;
  try{
    for(const a of todo){
      showProgress(tr("Copiando tus jingles a {1}: {2}/{3}…", whereName(), ++n, todo.length), (n-1)/todo.length);
      try{ await uploadAudio(a, await IDB.get("blobs", a.blobKey)); refreshAudio(a); }
      catch(e){ fail++; console.warn("copy", a.file, e); }
    }
  } finally { hideProgress(); }
  persistLocal(); render();
  toast(fail ? tr("{1} jingle(s) copiados a {2}; {3} no se pudieron copiar y siguen sonando desde este dispositivo", n-fail, whereName(), fail) : tr("{1} jingle(s) copiados a {2}", n, whereName()));
  return n>fail;
}
async function gcBlobs(){
  try{
    const keys = (await IDB.keys("blobs"))||[];
    const used = new Set();
    const addRefs = st => { if(st) (st.audios||[]).forEach(a=>a.blobKey&&used.add(a.blobKey)); };
    addRefs(S); hist.forEach(h=>addRefs(h.state)); redoSt.forEach(h=>addRefs(h.state));
    for(const b of await backupIndex()) addRefs(await IDB.get("kv", b.key));
    for(const k of keys) if(!used.has(k) && !loadingKeys.has(k)) await IDB.del("blobs", k);
  }catch(e){}
}
/* «Join both»: the shows and audio of both sides (what is only here is copied there afterwards) */
/* Two devices, one account: each show and each audio is merged on its own, never the whole state.
   DEV.knownShows / DEV.knownAudios hold what this device saw in the cloud at its last sync, to tell
   «created elsewhere» (add it) from «deleted elsewhere» (drop it) and «created here» from «deleted here».
   DEV.knownSig holds a fingerprint of the content of each show, each audio and the general settings as the cloud had them
   then: a side whose content still matches it did not change, so the other side's change is taken without a copy.
   The time (updatedAt) only decides which version stays when both sides really changed. */
const hashStr = str => { let h1=0xdeadbeef, h2=0x41c6ce57;   // 53-bit, enough to tell two versions apart
  for(let i=0;i<str.length;i++){ const c=str.charCodeAt(i); h1=Math.imul(h1^c, 2654435761); h2=Math.imul(h2^c, 1597334677); }
  h1=Math.imul(h1^(h1>>>16), 2246822507)^Math.imul(h2^(h2>>>13), 3266489909); h2=Math.imul(h2^(h2>>>16), 2246822507)^Math.imul(h1^(h1>>>13), 3266489909);
  return (4294967296*(2097151&h2)+(h1>>>0)).toString(36); };
// what a show is: its name and its panels (not when it was opened, not ids that differ between copies)
const showSig = x => JSON.stringify([x.name, (x.pages||[]).map(p=>[p.name,p.rows,p.cols,(p.tiles||[]).map(t=>[t.pos,t.audio,t.pinned]).sort()])]);
// an audio's own settings (not what each device fills in by itself: duration, the key of its stored copy, «missing here»)
const stableStr = v => JSON.stringify(v, (k,x)=>x && typeof x==="object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])) : x);
const audioSig = a => { const o=Object.assign({}, a); delete o.duration; delete o.blobKey; delete o.missing; delete o._done; return stableStr(o); };
// the rest of the state: general settings, colour rules…
const restOf = st => { const o=Object.assign({}, st); for(const k of ["shows","audios","ignored","updatedAt","savedAt","savedBy","_origin","pages"]) delete o[k]; return o; };
const restSig = st => stableStr(restOf(st));
function stateSigs(st){ return { s:Object.fromEntries((st.shows||[]).map(x=>[x.id, hashStr(showSig(x))])), a:Object.fromEntries((st.audios||[]).map(a=>[a.id, hashStr(audioSig(a))])), r:hashStr(restSig(st)) }; }
const isBlankShow = x => !!x && (x.pages||[]).length<=1 && !((x.pages||[])[0]||{tiles:[]}).tiles.length;
/* The shows as the cloud had them at this device's last sync (kept on the device, «cloudBase» in IndexedDB): with them, a show
   changed on both devices is joined panel by panel and tile by tile, like a document edited by two people, instead of copied */
let cloudBase=null;
function mergeShow(b, l, r){
  const rNewer=(r.updatedAt||0)>=(l.updatedAt||0), J=JSON.stringify;
  const pick=(bv,lv,rv)=>J(lv)===J(rv) ? lv : J(lv)===J(bv) ? rv : J(rv)===J(bv) ? lv : rNewer ? rv : lv;   // the side that changed it; both: the newest
  const tileSig=t=>J([t.pos,t.audio,!!t.pinned]), pageSig=p=>J([p.name,p.rows,p.cols,(p.tiles||[]).map(tileSig).sort()]);
  const byId=a=>new Map((a||[]).map(x=>[x.id,x]));
  // keeps what exists on one side only: new there, or deleted on the other side (dropped, unless this side changed it since)
  const oneSide=(x, bx, sig)=> !bx || sig(x)!==sig(bx);
  function mergePage(bp, lp, rp){
    bp=bp||{ name:undefined, rows:undefined, cols:undefined, tiles:[] };
    const out={ id:rp.id, name:pick(bp.name,lp.name,rp.name), rows:pick(bp.rows,lp.rows,rp.rows), cols:pick(bp.cols,lp.cols,rp.cols), tiles:[] };
    const TB=byId(bp.tiles), TL=byId(lp.tiles), TR=byId(rp.tiles), tiles=[];
    for(const id of new Set([...TR.keys(), ...TL.keys()])){ const tb=TB.get(id), tl=TL.get(id), tr=TR.get(id);
      if(tl && tr){ const bb=tb||(rNewer?tr:tl); tiles.push({ id, pos:pick(bb.pos,tl.pos,tr.pos), audio:pick(bb.audio,tl.audio,tr.audio), pinned:pick(!!bb.pinned,!!tl.pinned,!!tr.pinned), stay:!!tb && tb.pos===pick(bb.pos,tl.pos,tr.pos), mine:true }); }
      else if(tr){ if(oneSide(tr, tb, tileSig)) tiles.push({ id, pos:tr.pos, audio:tr.audio, pinned:!!tr.pinned, stay:!!tb && tb.pos===tr.pos, mine:rNewer }); }
      else if(oneSide(tl, tb, tileSig)) tiles.push({ id, pos:tl.pos, audio:tl.audio, pinned:!!tl.pinned, stay:!!tb && tb.pos===tl.pos, mine:!rNewer });
    }
    // two tiles on the same place: the one that was already there, then the newest side's, keeps it; the other goes to the first free place
    tiles.sort((a,b)=>(b.stay-a.stay) || (b.mine-a.mine));
    const cap=capOf(out), used=new Set(), moved=[];
    for(const t of tiles){ if(used.has(t.pos)) moved.push(t); else used.add(t.pos); }
    for(const t of moved){ let k=0; while(k<cap && used.has(k)) k++; if(k>=cap) return null; t.pos=k; used.add(k); }
    out.tiles=tiles.map(t=>({ id:t.id, pos:t.pos, audio:t.audio, pinned:t.pinned }));
    return out;
  }
  const PB=byId(b.pages), PL=byId(l.pages), PR=byId(r.pages);
  // panel order: of the side that reordered them; then the panels new on the other side, after the panel they follow there
  const order=x=>J((x.pages||[]).map(p=>p.id).filter(id=>PL.has(id)&&PR.has(id)));
  const first = order(l)!==order(b) && order(r)===order(b) ? l : r, second = first===l ? r : l;
  const ids=(first.pages||[]).map(p=>p.id);
  (second.pages||[]).forEach((p,i)=>{ if(ids.includes(p.id)) return; const prev=i ? second.pages[i-1].id : null, k=prev ? ids.indexOf(prev) : -1; ids.splice(k+1, 0, p.id); });
  const pages=[];
  for(const id of ids){ const bp=PB.get(id), lp=PL.get(id), rp=PR.get(id);
    if(lp && rp){ const m=mergePage(bp, lp, rp); if(!m) return null; pages.push(m); }
    else if(rp){ if(oneSide(rp, bp, pageSig)) pages.push(JSON.parse(J(rp))); }
    else if(oneSide(lp, bp, pageSig)) pages.push(JSON.parse(J(lp)));
  }
  if(!pages.length) return null;
  const out=JSON.parse(J(rNewer ? r : l));
  out.name=pick(b.name, l.name, r.name); out.pages=pages; out.updatedAt=Math.max(l.updatedAt||0, r.updatedAt||0);
  const oa=Math.max(l.openedAt||0, r.openedAt||0); if(oa) out.openedAt=oa;
  return out;
}
function mergeStates(local, remote){
  const kS=new Set(DEV.knownShows||[]), kA=new Set(DEV.knownAudios||[]), kAt=DEV.knownAt||{}, kSig=DEV.knownSig||null;
  const newer = (remote.updatedAt||0) >= (local.updatedAt||0) ? remote : local;
  const cl = x => JSON.parse(JSON.stringify(x));
  // which side changed something since this device last saw the cloud: true / false, or null when it cannot be told (older device data)
  const changed = (kind, id, sig) => !kSig || !kSig[kind] || kSig[kind][id]==null ? null : hashStr(sig)!==kSig[kind][id];
  // settings and the rest: from the side that changed them; from the newest when both did (or it cannot be told)
  const rl = kSig && kSig.r ? hashStr(restSig(local))!==kSig.r : null, rr = kSig && kSig.r ? hashStr(restSig(remote))!==kSig.r : null;
  const restFrom = rl===false && rr===true ? remote : rr===false && rl===true ? local : newer;
  const out = Object.assign(cl(newer), cl(restOf(restFrom)));
  // shows
  const L=new Map((local.shows||[]).map(x=>[x.id,x])), R=new Map((remote.shows||[]).map(x=>[x.id,x]));
  const ids=[...R.keys(), ...[...L.keys()].filter(id=>!R.has(id))], shows=[]; mergeStates.dropped=[]; mergeStates.conflicts=[]; mergeStates.joined=[];
  for(const id of ids){ const l=L.get(id), r=R.get(id);
    if(l && r){
      const sl=showSig(l), sr=showSig(r), cL=changed("s", id, sl), cR=changed("s", id, sr);
      const byTime = (r.updatedAt||0) >= (l.updatedAt||0) ? r : l;
      // only one side really changed the show: that side, whatever the clocks say
      const win = sl===sr ? byTime : cL===false && cR===true ? r : cR===false && cL===true ? l : byTime, lose = win===r ? l : r;
      { const w=cl(win), oa=Math.max(l.openedAt||0, r.openedAt||0); if(oa) w.openedAt=oa; w.updatedAt=Math.max(l.updatedAt||0, r.updatedAt||0); shows.push(w); }
      // both changed since this device last synced, and differently: nothing is lost, the other version stays as a copy.
      // With fingerprints: both contents differ from what the cloud had. Without them (data of an older version): both times are newer
      const base=kAt[id];
      const both = cL!==null && cR!==null ? cL && cR : base!=null && (l.updatedAt||0)>base && (r.updatedAt||0)>base;
      const bs = both && sl!==sr && cloudBase && (cloudBase.shows||[]).find(x=>x.id===id);
      const joined = bs ? mergeShow(bs, l, r) : null;
      if(joined){ shows[shows.length-1]=joined; mergeStates.joined.push(joined.name); }
      else if(both && sl!==sr){
        const c=cl(lose); c.id=uid(); c.name=tr("{1} (copia de {2})", lose.name, lose===l ? tr("este dispositivo") : tr("otro dispositivo")); c.updatedAt=Date.now();
        for(const p of c.pages||[]){ p.id=uid(); for(const t of p.tiles||[]) t.id=uid(); }
        shows.push(c); mergeStates.conflicts.push([win.name, c.name]); }
    }
    else if(r){ if(!kS.has(id) || changed("s", id, showSig(r))===true) shows.push(cl(r)); }   // known but gone here: deleted on this device, unless the other changed it since (a change wins over a deletion)
    else if(!kS.has(id) || changed("s", id, showSig(l))===true) shows.push(cl(l));           // new on this device (or changed here after another device deleted it)
    else mergeStates.dropped.push(l.name);                      // deleted on another device
  }
  // the empty show a new device makes by itself is not uploaded next to real ones
  const real=shows.filter(x=>!isBlankShow(x));
  const auto = x => isBlankShow(x) && (x.name===tr("Mi show") || x.name==="Mi show");
  out.shows = real.length ? shows.filter(x=>!auto(x)) : shows.slice(0,1);
  // audios: the side that changed an audio's settings keeps them; when both did, the newest
  const LA=new Map((local.audios||[]).map(a=>[a.id,a])), RA=new Map((remote.audios||[]).map(a=>[a.id,a])), audios=[];
  for(const id of [...RA.keys(), ...[...LA.keys()].filter(id=>!RA.has(id))]){ const l=LA.get(id), r=RA.get(id);
    if(l && r){ const cL=changed("a", id, audioSig(l)), cR=changed("a", id, audioSig(r));
      audios.push(cl(cL===false && cR===true ? r : cR===false && cL===true ? l : newer===remote ? r : l)); }
    else if(r){ if(!kA.has(id)) audios.push(cl(r)); }
    else if(!kA.has(id)) audios.push(cl(l)); }
  out.audios = audios;
  const have=new Set(audios.map(a=>a.id));
  for(const x of out.shows) for(const p of x.pages||[]) p.tiles=(p.tiles||[]).filter(t=>have.has(t.audio));
  out.ignored=[...new Set([...(local.ignored||[]), ...(remote.ignored||[])])];
  out.updatedAt=Math.max(local.updatedAt||0, remote.updatedAt||0);
  return out;
}
/* The same file added on two devices before they synced ends up twice in the Fonoteca, each copy with its own file in the
   cloud. They are the same audio when the fingerprint of the original file (srcHash: SHA-256 of its content, so two different
   files never share it in practice) and everything a tile shows and plays (audioLook) are equal, and both files are already
   uploaded and different. Copies made on purpose («Duplicar como audio independiente») have another name and share the file,
   so they never match. Every device keeps the same one (smallest id), so two devices joining at once agree.
   The tiles of the other one move to it (a panel that already has it loses the extra tile); returns the audios to remove */
function joinTwins(st){
  const groups=new Map();
  for(const a of st.audios||[]) if(a.srcHash && a.driveId && !a.missing){ const k=a.srcHash+"|"+audioLook(a); if(!groups.has(k)) groups.set(k,[]); groups.get(k).push(a); }
  const gone=[];
  for(const g of groups.values()){ if(g.length<2) continue;
    g.sort((a,b)=>a.id<b.id?-1:1); const keep=g[0];
    for(const d of g.slice(1)){ if(d.driveId===keep.driveId) continue;
      for(const x of st.shows||[]) for(const p of x.pages||[]){ const mine=(p.tiles||[]).filter(t=>t.audio===d.id); if(!mine.length) continue;
        if(p.tiles.some(t=>t.audio===keep.id)) p.tiles=p.tiles.filter(t=>!mine.includes(t)); else mine.forEach(t=>{ t.audio=keep.id; }); }
      gone.push(d); } }
  if(gone.length){ const ids=new Set(gone.map(a=>a.id)); st.audios=st.audios.filter(a=>!ids.has(a.id)); }
  // a file still used by another audio (a copy made on purpose) is not thrown away
  return gone.filter(d=>!st.audios.some(a=>a.driveId===d.driveId));
}
/* What this device and the cloud agree on, after a sync or a save */
function markKnown(st){ st=st||S; DEV.knownShows=(st.shows||[]).map(x=>x.id); DEV.knownAudios=(st.audios||[]).map(a=>a.id); DEV.knownAt=Object.fromEntries((st.shows||[]).map(x=>[x.id, x.updatedAt||0])); DEV.knownSig=stateSigs(st); persistDev();
  cloudBase={ shows:JSON.parse(JSON.stringify(st.shows||[])) }; IDB.set("kv","cloudBase",cloudBase).catch(()=>{}); }
function unionStates(remote, local){
  const r=JSON.parse(JSON.stringify(remote)), l=JSON.parse(JSON.stringify(local));
  const ids=new Set(r.audios.map(a=>a.id)); for(const a of l.audios||[]) if(!ids.has(a.id)){ if(/^d:/.test(a.blobKey||"")) a.missing=true; r.audios.push(a); }
  const sids=new Set(r.shows.map(x=>x.id)); for(const x of l.shows||[]) if(!sids.has(x.id)) r.shows.push(x);
  return normalizeState(r);
}
function stripVolatile(s){ const c=JSON.parse(JSON.stringify(s||{})); delete c.updatedAt; delete c.savedAt; delete c.savedBy; (c.audios||[]).forEach(a=>{ delete a.duration; }); return c; }
function driveErrText(e){
  if(e && e.name==="NotAllowedError") return "Sin permiso para la carpeta · toca para reconectar";
  if(e && e.name==="NotFoundError") return "No encuentro la carpeta · toca para elegirla";
  return "Error al sincronizar: "+errMsg(e);
}
/* On mobile data or «data saver», only the panels around the current one are downloaded; the rest when you reach them */
const LAZY_DL = (()=>{ try{ const c=navigator.connection; return !!c && (!!c.saveData || c.type==="cellular"); }catch(e){ return false; } })();
let fetchRun=null, fetchAgain=false;
function fetchMissingBlobs(opts={}){
  if(fetchRun){ fetchAgain=true; return fetchRun; }
  fetchRun = fetchMissingBlobsNow(opts).finally(()=>{ fetchRun=null; if(fetchAgain){ fetchAgain=false; fetchMissingBlobs(); } });
  return fetchRun;
}
async function fetchMissingBlobsNow(opts){
  if(!provider || !provider.fetchFile || !S) return;
  const have = new Set((await IDB.keys("blobs"))||[]);
  const near = LAZY_DL && !opts.all, V=PV();
  const order = near ? [V[cur], V[cur+1], V[cur-1]].filter(Boolean) : [V[cur], ...V];
  const todo=[], seen=new Set();
  const push = a => { if(a && a.blobKey && !a.missing && !have.has(a.blobKey) && !seen.has(a.blobKey)){ seen.add(a.blobKey); todo.push(a); } };
  for(const p of order) for(const t of p.tiles) push(t.A);   // what you see first
  if(!near) for(const a of S.audios) push(a);               // then the rest of the Fonoteca
  if(!todo.length) return;
  let done=0, fail=0, quotaHit=false, idx=0;
  const work = async a => {
    loadingKeys.add(a.blobKey); refreshAudio(a);
    try{ const blob = await provider.fetchFile(a); await IDB.set("blobs", a.blobKey, blob); done++; }
    catch(e){ fail++; console.warn("download", a.file, e); if(isQuota(e) && !quotaHit){ quotaHit=true; quotaToast(); idx=todo.length; } }
    loadingKeys.delete(a.blobKey); refreshAudio(a);
    setStatus("busy","Descargando audios "+(done+fail)+"/"+todo.length+"…");
  };
  const conc = provider.kind==="drive" ? 3 : 6;
  await Promise.all(Array.from({length:conc}, async()=>{ while(idx<todo.length){ await work(todo[idx++]); } }));
  if(near && done) preloadAround();   // prepare what just arrived
  if(fail && !quotaHit) toast(tr("{1} audio(s) no se pudieron descargar. Se volverá a intentar en la próxima sincronización.", fail), true);
}

/* Duration of an audio file from its metadata, without decoding it (NaN if unknown) */
function mediaDuration(blob){
  return new Promise(res=>{
    const url=URL.createObjectURL(blob), a=new Audio(); let done=false;
    const end=d=>{ if(done) return; done=true; a.removeAttribute("src"); try{ a.load(); }catch(_){} URL.revokeObjectURL(url); res(d); };
    a.preload="metadata"; a.onloadedmetadata=()=>end(a.duration); a.onerror=()=>end(NaN); setTimeout(()=>end(NaN), 5000);
    a.src=url;
  });
}
const fmtLen = s => s>=3600 ? Math.floor(s/3600)+" h "+Math.round((s%3600)/60)+" min" : Math.round(s/60)+" min";

/* ------------------------------ storage room ------------------------------ */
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
  const cand=files.filter(f=>(f.size||0) > 5*1048576).slice(0, 40), long=[];
  for(const f of cand){ const d=await mediaDuration(f); if(d > 900) long.push([f, d]); }
  if(long.length && !await confirmDlg(tr("Audios muy largos"), tr("«{1}» dura {2}{3}. Jinglera está pensada para jingles, cuñas y camas: sonará, pero para programas enteros quizá te convenga otro reproductor. ¿Añadirlo igualmente?", long[0][0].name, fmtLen(long[0][1]), long.length>1 ? tr(" (y {1} más)", long.length-1) : ""), tr("Añadirlos"), tr("Cancelar"))) return false;
  const big=files.filter(f=>(f.size||0) > 150*1048576 && !long.some(x=>x[0]===f));
  if(big.length && !await confirmDlg(tr("Audios muy grandes"), tr("{1} archivo(s) ocupan más de 150 MB (por ejemplo «{2}», {3}). Tardarán en cargarse y ocuparán mucha memoria al sonar. ¿Añadirlos igualmente?", big.length, big[0].name, fmtMB(big[0].size)), tr("Añadirlos"), tr("Cancelar"))) return false;
  return true;
}
const isQuota = e => !!e && (e.name==="QuotaExceededError" || /quota/i.test(String(e.message||"")));
function quotaToast(){ const lossy=losslessGroups().length; toast(tr("Este dispositivo se ha quedado sin espacio para más audios. Libera espacio o quita audios que no uses."), true, lossy ? { label:tr("Convertir a MP3"), fn:()=>convertExisting() } : null); }

