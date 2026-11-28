# 0.12.0: nunca perder la disposición; copias automáticas con audios; copia en archivo; menús más claros;
# bienvenida con tarjetas; Biblioteca como catálogo; nuevos valores por defecto de reproducción
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
_a = s.index('/*I18N-START*/'); _b = s.index('/*I18N-END*/')
I18N_BLOCK = s[_a:_b]; s = s[:_a] + '@@I18N@@' + s[_b:]
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:100], s.count(a))
    s = s.replace(a, b)
def cut(start, end):
    global s
    assert s.count(start) == 1, start[:80]
    i = s.index(start); j = s.index(end, i)
    s = s[:i] + s[j:]

rep('const APP_VERSION = "0.11.1";', 'const APP_VERSION = "0.12.0";')

# ===================== reproducción: valores por defecto =====================
rep('''  trigger:"up",            // "down" = suena al tocar (mínima latencia), "up" = al levantar el dedo
  others:"crossfade",      // al lanzar otro: "crossfade" | "cut" | "mix"''', '''  trigger:"down",          // "down" = suena al tocar (mínima latencia), "up" = al levantar el dedo
  others:"cut",            // al lanzar otro: "crossfade" (fundido de salida) | "cut" | "mix"''')
rep('''  delete s.settings.scriptUrl; delete s.settings.scriptKey;''', '''  delete s.settings.scriptUrl; delete s.settings.scriptKey;
  // 0.12: los valores por defecto pasan a «Al tocar» y «Se corta en seco»; quien tenía los antiguos sin tocar recibe los nuevos
  if(!(s.settings.rev>=2)){ if(s.settings.trigger==="up") s.settings.trigger="down"; if(s.settings.others==="crossfade") s.settings.others="cut"; s.settings.rev=2; }''')
rep('''      if(st.others==="crossfade") fadeInMs = Math.max(fadeInMs, st.crossfadeMs);\n''', '''      // el fundido es solo de salida: el nuevo entra directo (salvo que la casilla tenga su propia entrada)\n''')
rep('''[["crossfade","Se funde con el nuevo (fundido cruzado)"],["cut","Se corta en seco"],["mix","Sigue sonando (se mezclan)"]]''',
    '''[["cut","Se corta en seco"],["crossfade","Se apaga con un fundido (el nuevo entra directo)"],["mix","Sigue sonando (se mezclan)"]]''')
rep('''${num("crossfadeMs","Duración del fundido cruzado (ms)","",0,10000,50)}''', '''${num("crossfadeMs","Duración del fundido de salida (ms)","Solo con «Se apaga con un fundido»",0,10000,50)}''')

# ===================== copias automáticas (con sus audios) =====================
rep('''function layoutSig(st){ return JSON.stringify((st&&st.pages||[]).map(p=>[p.name,p.rows,p.cols,p.tiles.map(t=>[t.pos,t.name,t.file,t.color,t.vol,t.loop,t.hotkey]).sort()])); }''',
    '''function layoutSig(st){ return JSON.stringify((st&&st.pages||[]).map(p=>[p.name,p.rows,p.cols,p.tiles.map(t=>[t.pos,t.name,t.file,t.color,t.vol,t.loop,t.hotkey]).sort()]).concat([(st&&st.library||[]).map(t=>t.file).sort()])); }
const hasContent = st => !!st && ((st.pages||[]).some(p=>p.tiles.length) || (st.library||[]).length>0);
/* Copia automática poco después de cada cambio: la disposición se guarda aquí y sus audios siguen guardados en este dispositivo */
let autoBackupTimer=0;
function scheduleAutoBackup(){ clearTimeout(autoBackupTimer); autoBackupTimer=setTimeout(()=>backupLocal("Copia automática"), 20000); }''')
rep('''    if(!S || !S.pages.some(p=>p.tiles.length)) return;
    const list = (await IDB.get("kv","backups")) || [];
    if(list[0] && layoutSig(list[0].state)===layoutSig(S)) return;
    list.unshift({ at:Date.now(), reason, state:JSON.parse(JSON.stringify(S)) });
    await IDB.set("kv","backups", list.slice(0,12));''', '''    if(!hasContent(S)) return;
    const list = (await IDB.get("kv","backups")) || [];
    if(list[0] && layoutSig(list[0].state)===layoutSig(S)) return;
    list.unshift({ at:Date.now(), reason, state:JSON.parse(JSON.stringify(S)) });
    await IDB.set("kv","backups", list.slice(0,40));''')
rep('''  S.updatedAt = Date.now();
  persistLocal();
  if(opts.noRemote''', '''  S.updatedAt = Date.now();
  persistLocal(); scheduleAutoBackup();
  if(opts.noRemote''')
# los audios de las copias y del historial de deshacer nunca se borran
rep('''    const used = new Set(); S.pages.forEach(p=>p.tiles.forEach(t=>t.blobKey&&used.add(t.blobKey))); S.library.forEach(t=>t.blobKey&&used.add(t.blobKey));''',
    '''    const used = new Set();
    const addRefs = st => { if(!st) return; (st.pages||[]).forEach(p=>(p.tiles||[]).forEach(t=>t.blobKey&&used.add(t.blobKey))); (st.library||[]).forEach(t=>t.blobKey&&used.add(t.blobKey)); };
    addRefs(S); hist.forEach(h=>addRefs(h.state)); redoSt.forEach(h=>addRefs(h.state));
    ((await IDB.get("kv","backups"))||[]).forEach(b=>addRefs(b.state));''')

# ===================== sincronización que nunca tira lo que tienes =====================
rep('''    let migrated = false;
    if(!sameOrigin && S.pages.some(p=>p.tiles.some(t=>!t.missing&&t.blobKey))) migrated = await maybeMigrate(S);
    const scan = await provider.scan();''', '''    const prevSnap = snapS();
    const scan = await provider.scan();''')
rep('''    else if(migrated) layout = remote || S;
    else layout = remote || Object.assign(newState(), { settings:{...S.settings}, pages:[] });
    if(layout===remote && layoutSig(remote)!==layoutSig(S)) clearHistory();
    if(layout===remote''', '''    else {
      // Otro lugar de guardado: lo que tienes aquí no se tira nunca
      if(!remote || !hasContent(remote) || layoutSig(remote)===layoutSig(S)) layout = S;
      else if(!hasContent(S)) layout = remote;
      else {
        const useRemote = await confirmDlg(tr("«{1}» ya tiene sus propios paneles", whereName()),
          tr("¿Abres los paneles guardados en «{1}» o llevas allí los de este dispositivo? En los dos casos se guarda antes una copia de lo que tienes y puedes deshacerlo.", whereName()),
          tr("Abrir los de «{1}»", whereName()), "Llevar los míos");
        layout = useRemote ? remote : S;
      }
    }
    if(layout===remote''')
rep('''    S = merged; cur = clamp(cur,0,S.pages.length-1);
    persistLocal(); applySettings(); render();
    await fetchMissingBlobs();''', '''    S = merged; cur = clamp(cur,0,S.pages.length-1);
    // se puede deshacer: vuelve a lo que había antes de cargar la disposición de fuera
    if(layout===remote && remote && layoutSig(remote)!==layoutSig(prevSnap) && hasContent(prevSnap)){ hist.push({ label:tr("Cargar la disposición de {1}", whereName()), state:prevSnap }); if(hist.length>60) hist.shift(); redoSt.length=0; updateUndoBtn(); }
    persistLocal(); applySettings(); render();
    if(await healOrphans()) changedFromRemoteForce = true;
    await fetchMissingBlobs();''')
rep('''    const changedFromRemote = direction==="push" ||''', '''    let changedFromRemoteForce = false;
    const changedFromRemote = () => changedFromRemoteForce || direction==="push" ||''')
rep('''    if(changedFromRemote) merged.updatedAt = Math.max(Date.now(), (remote&&remote.updatedAt||0)+1);''', '''    if(changedFromRemote()) merged.updatedAt = Math.max(Date.now(), (remote&&remote.updatedAt||0)+1);''')
rep('''    if(changedFromRemote){ await saveRemote(); } else { DEV.pending=false; persistDev(); }''', '''    if(changedFromRemote()){ await saveRemote(); } else { DEV.pending=false; persistDev(); }''')
rep('''    if(opts.toast) toast(direction==="pull" ? "Disposición traída de "+whereName() : direction==="push" ? "Disposición enviada a "+whereName() : "Sincronizado");''',
    '''    if(opts.toast) toast(direction==="pull" ? "Disposición traída de "+whereName() : direction==="push" ? "Disposición enviada a "+whereName() : tr("Al día con {1}", whereName()));''')
# maybeMigrate desaparece: lo sustituye healOrphans, que copia sola cualquier jingle que falte fuera y sí esté aquí
cut('async function maybeMigrate(old){', 'async function gcBlobs(){')
rep('async function gcBlobs(){', '''/* Sube al lugar de guardado los jingles cuya copia está en este dispositivo pero no allí (al cambiar de carpeta, al restaurar una copia…) */
async function uploadTileTo(t, page, blob){
  const r = await provider.addFile(page, blob, t.file || (t.name+".mp3"));
  Object.assign(t, { file:r.name, dir:page.folder, size:r.size||blob.size, mtime:r.mtime||"", driveId:r.id||"", missing:false });
  sessionAdded.add(fileKey(t,page));
  const nk = blobKeyFor(provider.kind, page.folder, { id:r.id, name:r.name, size:r.size, mtime:r.mtime });
  await IDB.set("blobs", nk, blob); Audio_.forget(t.blobKey); t.blobKey = nk;   // la clave antigua la conserva el historial hasta que no haga falta
}
async function healOrphans(){
  if(!provider || !provider.addFile) return false;
  const have = new Set((await IDB.keys("blobs"))||[]);
  const todo = [];
  for(const p of S.pages) for(const t of p.tiles) if(t.missing && t.blobKey && have.has(t.blobKey)) todo.push({p,t});
  for(const t of S.library) if(t.missing && t.blobKey && have.has(t.blobKey)) todo.push({p:null,t});
  if(!todo.length) return false;
  let n=0, fail=0;
  try{
    for(const {p,t} of todo){
      showProgress(tr("Copiando tus jingles a {1}: {2}/{3}…", whereName(), ++n, todo.length), (n-1)/todo.length);
      try{
        const blob = await IDB.get("blobs", t.blobKey);
        if(p){ await ensurePageFolder(p); await uploadTileTo(t, p, blob); }
        else { await ensureLibraryFolder(); await uploadTileTo(t, libRef(), blob); }
      }catch(e){ fail++; console.warn("copiar", t.file, e); }
    }
  } finally { hideProgress(); }
  persistLocal(); render();
  toast(fail ? tr("{1} jingle(s) copiados a {2}; {3} no se pudieron copiar y siguen sonando desde este dispositivo", n-fail, whereName(), fail) : tr("{1} jingle(s) copiados a {2}", n, whereName()));
  return n>fail;
}
async function gcBlobs(){''')

# ===================== recuperar en su sitio al volver a añadir un audio =====================
rep('''async function addFiles(page, files, startPos){
  let list = [...files].filter(f=>isAudioName(f.name) || /^audio\\//.test(f.type));
  if(!list.length){ toast("No he encontrado archivos de audio", true); return; }
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"»" : "Añadir "+list.length+" audios");''', '''/* Si una casilla perdió su audio y se vuelve a añadir un archivo con el mismo nombre, vuelve a su sitio con sus ajustes */
async function relinkMissing(list){
  const lost = S.pages.flatMap(p=>p.tiles.filter(t=>t.missing).map(t=>({p,t}))).concat(S.library.filter(t=>t.missing).map(t=>({p:null,t})));
  if(!lost.length) return list;
  const rest=[]; let n=0;
  for(const f of list){
    const m = lost.find(x=>!x.done && (x.t.file===f.name || stripExt(x.t.file||"")===stripExt(f.name)));
    if(!m){ rest.push(f); continue; }
    m.done=true; n++;
    const t=m.t; t.blobKey="u:"+uid(); t.missing=false; t.size=f.size; t.file=f.name;
    await IDB.set("blobs", t.blobKey, f); Audio_.decode(t.blobKey);
    if(provider && provider.addFile){ try{ const pg=m.p||libRef(); if(m.p) await ensurePageFolder(m.p); else await ensureLibraryFolder(); await uploadTileTo(t, pg, f); }catch(e){ console.warn(e); } }
  }
  if(n){ touch(); render(); toast(tr("{1} jingle(s) recuperados en su sitio", n)); }
  return rest;
}
async function addFiles(page, files, startPos){
  let list = [...files].filter(f=>isAudioName(f.name) || /^audio\\//.test(f.type));
  if(!list.length){ toast("No he encontrado archivos de audio", true); return; }
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"»" : "Añadir "+list.length+" audios");
  if(startPos==null){ list = await relinkMissing(list); if(!list.length) return; }''')
rep('''  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"» a la Biblioteca" : "Añadir "+list.length+" audios a la Biblioteca");''', '''  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"» a la Biblioteca" : "Añadir "+list.length+" audios a la Biblioteca");
  list = await relinkMissing(list); if(!list.length) return;''')

# ===================== copia en un archivo (.zip): guardar y abrir =====================
rep('''async function exportZip(){
  toast("Preparando la copia…");''', '''async function exportZip(){
  showProgress(tr("Preparando la copia…"));
  try{''')
rep('''  const used = new Set();
  for(const {page,tile,blob} of out){
    let path = top+page.folder+"/"+tile.file; let i=2; while(used.has(path)){ path=top+page.folder+"/"+stripExt(tile.file)+" ("+(i++)+")"+tile.file.slice(stripExt(tile.file).length); } used.add(path);
    files.push({ path, data: blob });
  }
  for(const p of S.pages) if(!p.tiles.length) files.push({ path: top+p.folder+"/.carpeta", data:"" });
  const zip = await makeZip(files);
  await saveFile("Jinglera.zip", zip);
  if(miss.length) toast("Faltan "+miss.length+" audio(s) sin descargar; sincroniza y vuelve a exportar.", true);
}''', '''  const used = new Set(), map = {};
  for(const {page,tile,blob} of out){
    let path = top+page.folder+"/"+tile.file; let i=2; while(used.has(path)){ path=top+page.folder+"/"+stripExt(tile.file)+" ("+(i++)+")"+tile.file.slice(stripExt(tile.file).length); } used.add(path);
    files.push({ path, data: blob }); map[path]=tile.blobKey;
  }
  for(const p of S.pages) if(!p.tiles.length) files.push({ path: top+p.folder+"/.carpeta", data:"" });
  // copia.json permite abrir este mismo .zip como copia exacta (posiciones, colores, ajustes y Biblioteca)
  files.push({ path: top+"copia.json", data: JSON.stringify({ app:"jinglera-copia", version:1, savedAt:new Date().toISOString(), state:JSON.parse(JSON.stringify(S)), files:map }) });
  const zip = await makeZip(files);
  const d=new Date(), pad=n=>String(n).padStart(2,"0");
  await saveFile("Jinglera-copia-"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+".zip", zip);
  if(miss.length) toast(tr("Faltan {1} audio(s) que no están en este dispositivo; la copia lleva el resto.", miss.length), true);
  } finally { hideProgress(); }
}
/* Lee un .zip (guardado o comprimido) y devuelve [{path, blob}] */
async function readZip(file){
  const buf=new Uint8Array(await file.arrayBuffer()); const dv=new DataView(buf.buffer);
  let e=buf.length-22; while(e>=0 && dv.getUint32(e,true)!==0x06054b50) e--;
  if(e<0) throw new Error(tr("No es un archivo .zip"));
  const n=dv.getUint16(e+10,true); let o=dv.getUint32(e+16,true); const out=[]; const dec=new TextDecoder();
  for(let i=0;i<n;i++){
    if(dv.getUint32(o,true)!==0x02014b50) break;
    const method=dv.getUint16(o+10,true), csize=dv.getUint32(o+20,true), nl=dv.getUint16(o+28,true), xl=dv.getUint16(o+30,true), cl=dv.getUint16(o+32,true), lo=dv.getUint32(o+42,true);
    const path=dec.decode(buf.subarray(o+46,o+46+nl)); o+=46+nl+xl+cl;
    if(path.endsWith("/")) continue;
    const ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true); const raw=buf.slice(ds, ds+csize);
    let blob;
    if(method===0) blob=new Blob([raw]);
    else if(method===8 && typeof DecompressionStream==="function") blob=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    else continue;
    out.push({ path, blob });
  }
  return out;
}
function pickCopyFile(){ return new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.accept=".zip,application/zip"; i.onchange=()=>res(i.files[0]||null); i.click(); }); }
/* Abre una copia: sustituye paneles y Biblioteca por los de la copia, con copia previa y deshacer */
async function openCopyFile(file){
  file = file || await pickCopyFile(); if(!file) return;
  let entries;
  showProgress(tr("Abriendo la copia…"));
  try{ entries = await readZip(file); }catch(e){ hideProgress(); toast(tr("No se pudo abrir la copia: {1}", errMsg(e)), true); return; }
  hideProgress();
  const byPath = new Map(entries.map(x=>[x.path,x.blob]));
  const cj = entries.find(x=>/(^|\\/)copia\\.json$/.test(x.path));
  let state=null, blobs=[];
  if(cj){
    try{ const j=JSON.parse(await cj.blob.text()); state=normalizeState(j.state); blobs=Object.entries(j.files||{}).map(([path,key])=>[key, byPath.get(path)]).filter(x=>x[1]); }catch(e){}
  }
  if(!state){
    // .zip de carpetas: cada subcarpeta es un panel (y jinglera.json, si está, coloca los jingles)
    const jj = entries.find(x=>/(^|\\/)jinglera\\.json$/.test(x.path));
    let panel=null; if(jj){ try{ panel=JSON.parse(await jj.blob.text()); }catch(e){} }
    const pages=new Map();
    for(const x of entries){ const parts=x.path.split("/"); const name=parts[parts.length-1]; if(!isAudioName(name) || parts.length<2) continue; const pg=parts[parts.length-2]; if(/^[_.]/.test(pg)) continue; if(!pages.has(pg)) pages.set(pg,[]); pages.get(pg).push({ name, blob:x.blob }); }
    if(!pages.size){ const loose=entries.filter(x=>isAudioName(x.path.split("/").pop())).map(x=>new File([x.blob], x.path.split("/").pop(), { type:mimeFor(x.path) })); if(loose.length){ await addToLibrary(loose); librarySheet(); } else toast("No he encontrado audios en esa carpeta", true); return; }
    const scan={ pages:[...pages].map(([name,fs])=>({ name, id:"", files:fs.map(f=>({ name:f.name, id:"", size:f.blob.size, mtime:"" })) })) };
    state = merge(panel ? normalizeState(panel) : Object.assign(newState(), { pages:[] }), scan, "folder");
    for(const [name,fs] of pages) for(const f of fs) blobs.push([blobKeyFor("folder", name, { name:f.name, size:f.blob.size, mtime:"" }), f.blob]);
  }
  const nj = state.pages.reduce((a,p)=>a+p.tiles.length,0) + state.library.length;
  if(hasContent(S) && !await confirmDlg("Abrir esta copia", tr("Tus paneles y tu Biblioteca se sustituyen por los de la copia ({1} panel(es), {2} jingle(s)). Antes se guarda una copia de lo que tienes y puedes deshacerlo.", state.pages.length, nj), "Abrir la copia", "Cancelar")) return;
  for(const [k,b] of blobs) await IDB.set("blobs", k, b);
  await backupLocal("Antes de abrir una copia"); checkpoint("Abrir una copia");
  const keep={ _origin:S._origin };
  S = Object.assign(state, keep, { updatedAt:Date.now() });
  const have = new Set((await IDB.keys("blobs"))||[]);
  for(const t of S.pages.flatMap(p=>p.tiles).concat(S.library)){ if(t.blobKey && have.has(t.blobKey)) t.missing=false; else if(!provider || !provider.scan) t.missing=true; }
  cur=0; persistLocal(); applySettings(); render(); preloadAround();
  const w=document.getElementById("welcome"); if(w) w.remove();
  if(provider && provider.scan){
    // los que no estén en el lugar de guardado se copian allí solos
    for(const t of S.pages.flatMap(p=>p.tiles).concat(S.library)) if(have.has(t.blobKey)) t.missing=true;
    await syncNow({ direction:"push" });
  } else touch();
  toast(tr("Copia abierta: {1} panel(es), {2} jingle(s)", S.pages.length, nj), false, { label:"Deshacer", fn:undo });
}''')

# ===================== menús: «Guardado y copias» en vez de «Sincronizar» =====================
rep('''function syncMenu(anchor){
  const w = whereName(), can = provider && provider.scan;
  popMenu(anchor, "Sincronizar con "+(w==="Drive"?"Google Drive":w), [
    { label:"Combinar (manda la más reciente)", disabled:!can, run:()=>syncNow({ toast:true }) },
    { label:"Traer de "+w+": "+w+" manda", disabled:!can, run:()=>syncNow({ direction:"pull", toast:true }) },
    { label:"Enviar a "+w+": este dispositivo manda", disabled:!can, run:()=>syncNow({ direction:"push", toast:true }) },
    "-",
    { label:"Copias locales de la disposición…", run:()=>backupsSheet() }
  ]);
}''', '''function syncMenu(anchor){
  const w = whereName(), can = provider && provider.scan;
  popMenu(anchor, w==="Drive" ? "Google Drive" : w, [
    { label:tr("Comprobar cambios en {1}", w), disabled:!can, run:()=>syncNow({ toast:true }) },
    { label:tr("Volver a cargar lo guardado en {1}", w), disabled:!can, run:()=>syncNow({ direction:"pull", toast:true }) },
    { label:tr("Guardar en {1} lo de este dispositivo", w), disabled:!can, run:()=>syncNow({ direction:"push", toast:true }) },
    "-",
    { label:"Copias de seguridad…", run:()=>backupsSheet() }
  ]);
}''')
rep('''    sh.innerHTML=`<div class="sh-h"><h2>Copias locales de la disposición</h2></div>
      <div class="sh-b">
        <div class="note">Se guardan solas en este dispositivo cuando la app sustituye tu disposición por la de ${esc(whereName())}, cuando no puede guardar o cuando no hay conexión. Al restaurar una, se envía a ${esc(whereName())}.</div>
        <div id="bk-list" style="display:flex;flex-direction:column;gap:8px"></div>
      </div>
      <div class="sh-f"><button class="btn" id="bk-now">Guardar una copia ahora</button><span style="flex:1"></span><button class="btn pri" id="bk-x">Cerrar</button></div>`;
    const box=$("#bk-list",sh);''', '''    sh.innerHTML=`<div class="sh-h"><h2>Copias de seguridad</h2></div>
      <div class="sh-b">
        <div class="note">La app guarda sola una copia de tus paneles y tu Biblioteca unos segundos después de cada cambio, y otra antes de sustituirlos. Se guardan en este dispositivo con sus audios (las 40 últimas). Al restaurar una, lo que tienes ahora queda como otra copia.</div>
        <div class="row"><span class="lb">Copia en un archivo<span class="hint">Un .zip con tus paneles, la Biblioteca y todos los audios. Guárdalo donde quieras (otro disco, Drive, un pendrive) y ábrelo aquí o en otro equipo para recuperarlo todo.</span></span><div class="ctl"><button class="btn pri" id="bk-file">Guardar en un archivo…</button><button class="btn" id="bk-open">Abrir una copia…</button></div></div>
        <div id="bk-list" style="display:flex;flex-direction:column;gap:8px"></div>
      </div>
      <div class="sh-f"><button class="btn" id="bk-now">Guardar una copia ahora</button><span style="flex:1"></span><button class="btn pri" id="bk-x">Cerrar</button></div>`;
    $("#bk-file",sh).onclick=()=>exportZip();
    $("#bk-open",sh).onclick=()=>{ close(); openCopyFile(); };
    const box=$("#bk-list",sh);''')
rep('''  const list = (await IDB.get("kv","backups")) || [];
  openSheet((sh, close)=>{''', '''  const list = (await IDB.get("kv","backups")) || [];
  const haveKeys = new Set((await IDB.keys("blobs"))||[]);
  openSheet((sh, close)=>{''')
rep('''      const n=b.state.pages.reduce((a,p)=>a+p.tiles.length,0);''', '''      const all=b.state.pages.flatMap(p=>p.tiles).concat(b.state.library||[]); const n=all.length;
      const lost=all.filter(t=>t.blobKey && !haveKeys.has(t.blobKey)).length;''')
rep('''      r.querySelector("span").textContent=b.reason+" · "+b.state.pages.length+" panel(es), "+n+" jingle(s)";''', '''      r.querySelector("span").textContent=tr(b.reason)+" · "+tr("{1} panel(es), {2} jingle(s)", b.state.pages.length, n)+(lost && !(provider&&provider.scan) ? " · "+tr("sin el audio de {1}", lost) : "");''')
rep('''        S = Object.assign(normalizeState(JSON.parse(JSON.stringify(b.state))), keep, { updatedAt:Date.now() });
        cur=clamp(cur,0,S.pages.length-1); persistLocal(); applySettings(); render(); close();''', '''        S = Object.assign(normalizeState(JSON.parse(JSON.stringify(b.state))), keep, { updatedAt:Date.now() });
        if(!(provider && provider.scan)) for(const t of S.pages.flatMap(p=>p.tiles).concat(S.library)) t.missing = !!t.blobKey && !haveKeys.has(t.blobKey);
        cur=clamp(cur,0,S.pages.length-1); persistLocal(); applySettings(); render(); close();
        const w=document.getElementById("welcome"); if(w) w.remove();''')
rep('''        if(provider && provider.scan) syncNow({ direction:"push", toast:true }); else { touch(); toast("Copia restaurada"); }''', '''        if(provider && provider.scan) syncNow({ direction:"push", toast:true }); else { touch(); toast("Copia restaurada", false, { label:"Deshacer", fn:undo }); }''')

rep('''  const items = [
    { label:(kind==="folder"?"✓ ":"")+(inClaude?"Abrir carpeta local (solo en la copia descargada)":"Abrir carpeta local…"), disabled:inClaude || !HAS_FSA,
      run: ()=>{ if(kind==="folder" && status.state==="err") reconnectFolder(); else chooseFolder(); } },
    inClaude ? { label:(kind==="drive"?"✓ ":"")+"Abrir carpeta de Google Drive", run: async()=>{ DEV.source="drive"; persistDev(); await connectSource(true); } }
      : GDRIVE_OK ? { label:"Cargar desde Google Drive…", run: async()=>{ const fs=await fromGoogleDrive(); if(fs.length) addFiles(S.pages[cur], fs); } } : null,
    { label:(kind==="local"?"✓ ":"")+"Usar solo este navegador", run: ()=>{ DEV.source="local"; persistDev(); connectSource(true); } },
    "-",
    { label:"Sincronizar…", disabled:!(provider && provider.scan), run: ()=>syncMenu(anchor) },
    { label:"Copias locales de la disposición…", run: ()=>backupsSheet() },''', '''  const toLib = async fs => { if(fs.length){ await addToLibrary(fs); librarySheet(); } };
  const items = [
    { label:"Añadir audios a la Biblioteca…", run: async()=>toLib(await pickFiles(true)) },
    { label:"Añadir una carpeta a la Biblioteca…", run: async()=>toLib(await pickFolderFiles()) },
    GDRIVE_OK ? { label:"Añadir desde Google Drive a la Biblioteca…", run: async()=>toLib(await fromGoogleDrive()) } : null,
    "-",
    { label:"Copias de seguridad…", run: ()=>backupsSheet() },
    { label:"Guardar una copia en un archivo…", run: ()=>exportZip() },
    { label:"Abrir una copia desde un archivo…", run: ()=>openCopyFile() },
    (provider && provider.scan) ? "-" : null,
    (provider && provider.scan) ? { label:tr("Comprobar cambios en {1}", whereName()), run: ()=>syncNow({ toast:true }) } : null,
    (provider && provider.scan) ? { label:tr("Más opciones de {1}…", whereName()), run: ()=>syncMenu(anchor) } : null,
    kind==="folder" && status.state==="err" ? { label:"Reconectar la carpeta", run: ()=>reconnectFolder() } : null,''')
rep('''    { label:"Más opciones de datos…", run: ()=>settingsSheet("datos") }
  ];''', '''    "-",
    { label:"Dónde se guarda y más opciones…", run: ()=>settingsSheet("datos") }
  ];''')
rep('''{ label:"Ver la carpeta en Google Drive ↗", disabled:!rootId,''', '''rootId && { label:"Ver la carpeta en Google Drive ↗",''')
rep('''<button class="chip" id="st" title="Estado de la sincronización"></button>
        <button class="ib" id="syncbtn" title="Sincronizar" hidden>''', '''<button class="chip" id="st" title="Dónde se guarda, añadir audios y copias de seguridad"></button>
        <button class="ib" id="syncbtn" title="Comprobar cambios y más opciones" hidden>''')

# ===================== ajustes · Datos =====================
rep('''<div class="ctl"><button class="btn" id="s-sync">${ICON.sync.replace('<svg','<svg width="16" height="16"')} Sincronizar</button></div></div>''',
    '''<div class="ctl">${provider&&provider.scan?`<button class="btn" id="s-sync">${ICON.sync.replace('<svg','<svg width="16" height="16"')} Comprobar cambios</button>`:""}<button class="btn" id="s-bkp">Copias de seguridad…</button></div></div>''')
rep('''<label for="s-source">Origen de los datos<span class="hint">Cada subcarpeta es un panel; los audios de dentro, sus casillas</span></label>''',
    '''<label for="s-source">Guardar en<span class="hint">«Carpeta del disco»: la app guarda allí tus paneles (una subcarpeta por panel) y copia tus jingles. Lo que ya tienes no se pierde al cambiar.</span></label>''')
rep('''<option value="folder">Carpeta del disco</option>''', '''<option value="folder">Una carpeta del disco</option>''')
rep('''<span class="lb">Carpeta Jinglera<span class="hint" id="s-fname">—</span><span class="hint">El navegador no deja que la app abra por su cuenta la carpeta desde la que se ejecuta: hay que elegirla una vez y después la recuerda.</span></span>''',
    '''<span class="lb">Carpeta del disco<span class="hint" id="s-fname">—</span><span class="hint">Elígela una vez y la app la recuerda. Tus paneles y jingles se copian a ella; lo que haya dentro se añade.</span></span>''')
rep('''        <div class="row"><span class="lb">Importar una carpeta<span class="hint">Copia sus audios y su jinglera.json dentro de este navegador</span></span><div class="ctl"><button class="btn" id="s-import">Importar…</button></div></div>\n''', '')
rep('''        $("#s-import",sh).onclick=()=>{ close(); importFolderInput(); };\n''', '''        $("#s-bkp",sh).onclick=()=>{ close(); backupsSheet(); };\n''')
rep('''        $("#s-sync",sh).onclick=()=>{ if(provider&&provider.scan) syncNow({toast:true}); else toast("Este modo no tiene origen externo que sincronizar"); };''',
    '''        const ssy=$("#s-sync",sh); if(ssy) ssy.onclick=()=>syncNow({toast:true});''')
rep('''<span class="lb">Carpeta completa (.zip)<span class="hint">La app, jinglera.json y una subcarpeta por panel con sus audios. Descomprime y abre Jinglera.html.</span></span><div class="ctl"><button class="btn pri" id="s-zip">Descargar .zip</button></div>''',
    '''<span class="lb">Copia completa (.zip)<span class="hint">Tus paneles, la Biblioteca y todos los audios, más la app. Sirve de copia de seguridad (ábrela con «Abrir una copia») y para usar la app sin conexión: descomprime y abre Jinglera.html.</span></span><div class="ctl"><button class="btn pri" id="s-zip">Descargar .zip</button></div>''')
# cambiar de lugar de guardado con la carpeta ya elegida: antes, una copia
rep('''const so=$("#s-source",sh); so.value=DEV.source; so.onchange=async()=>{ DEV.source=so.value; persistDev(); close(); await connectSource(true); };''',
    '''const so=$("#s-source",sh); so.value=DEV.source; so.onchange=async()=>{ await backupLocal("Antes de cambiar dónde se guarda"); DEV.source=so.value; persistDev(); close(); if(so.value==="folder" && !(await IDB.get("kv","folder"))) return chooseFolder(); await connectSource(true); };''')
rep('''    const h = await window.showDirectoryPicker({ id:"jinglera", mode:"readwrite" });
    await IDB.set("kv","folder",h);''', '''    const h = await window.showDirectoryPicker({ id:"jinglera", mode:"readwrite" });
    await backupLocal("Antes de cambiar dónde se guarda");
    await IDB.set("kv","folder",h);''')

# ===================== nuevo panel: nombre genérico, sin preguntar =====================
rep('''const n=await promptDlg("Nuevo panel",tr("Panel {1}",S.pages.length+1),"Crear"); if(n!=null) addPage(n);''', '''addPage();''', 4)

# ===================== menú del panel: también desde Google Drive =====================
rep('''<div class="ctl"><button class="btn" id="pm-add">Elegir archivos…</button></div></div>''', '''<div class="ctl"><button class="btn" id="pm-add">Elegir archivos…</button>${GDRIVE_OK ? '<button class="btn" id="pm-gd">Desde Google Drive…</button>' : ''}</div></div>''')
rep('''    $("#pm-add",sh).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ close(); addFiles(p, fs); } };''', '''    $("#pm-add",sh).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ close(); addFiles(p, fs); } };
    const pg=$("#pm-gd",sh); if(pg) pg.onclick=async()=>{ const fs=await fromGoogleDrive(()=>close()); if(fs.length){ close(); addFiles(p, fs); } };''')

# ===================== Biblioteca: todos los audios =====================
rep('''        <div class="lib-tools"><input type="text" id="lib-q" placeholder="Buscar…" autocomplete="off"><button class="btn" id="lib-add">Añadir audios…</button>''',
    '''        <div class="lib-tools"><input type="text" id="lib-q" placeholder="Buscar…" autocomplete="off"><select id="lib-f"><option value="all">Todos</option><option value="free">Sin panel</option><option value="used">En los paneles</option></select><button class="btn" id="lib-add">Añadir audios…</button>''')
rep('''    const draw=()=>{
      const items=S.library.filter(t=>!q || (t.name+" "+t.file).toLowerCase().includes(q));
      $("#lib-n",sh).textContent = S.library.length+" audio(s)";
      $("#lib-hint",sh).textContent = "«Al panel» lo coloca en el primer hueco de «"+S.pages[cur].name+"».";
      list.innerHTML="";
      if(!S.library.length){ list.innerHTML='<div class="note">La Biblioteca está vacía. Al quitar un jingle de un panel puedes guardarlo aquí en lugar de eliminarlo. También puedes añadir audios directamente.</div>'; return; }
      if(!items.length){ list.innerHTML='<div class="note">Ningún audio coincide con la búsqueda.</div>'; return; }
      for(const t of items){
        const r=document.createElement("div"); r.className="lib-row"+(t.missing?" missing":"");
        r.innerHTML='<span class="sw0"></span><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button><button class="btn" data-a="add">Al panel</button><button class="btn danger" data-a="del">Eliminar</button>';
        r.querySelector(".sw0").style.background=t.color||"var(--line)";
        r.querySelector("b").textContent=t.name||stripExt(t.file);
        r.querySelector(".t span").textContent=(t.file||"")+(t.duration?" · "+fmtTime(t.duration):"");
        r.addEventListener("click", async e=>{ const a=e.target.closest("[data-a]"); if(!a) return;
          if(a.dataset.a==="play"){ Audio_.unlock(); if(Audio_.playing(t.id).length) Audio_.stopTile(t.id); else { await Audio_.decode(t.blobKey); Audio_.play(t); } }
          if(a.dataset.a==="add"){ await libraryToPanel(t.id); draw(); }
          if(a.dataset.a==="del"){ await deleteFromLibrary(t.id); draw(); } });
        list.appendChild(r);
      }
    };''', '''    let filt="all";
    const draw=()=>{
      // La Biblioteca muestra todos tus audios: los que están en un panel y los que no
      const all = S.library.map(t=>({t,p:null})).concat(S.pages.flatMap(p=>p.tiles.map(t=>({t,p}))));
      const items=all.filter(({t,p})=>(filt==="all" || (filt==="free")===!p) && (!q || ((t.name||"")+" "+(t.file||"")).toLowerCase().includes(q)));
      $("#lib-n",sh).textContent = tr("{1} audio(s) · {2} sin panel", all.length, S.library.length);
      $("#lib-hint",sh).textContent = tr("«Añadir a» lo coloca en el primer hueco libre del panel que estás viendo («{1}»).", S.pages[cur].name);
      list.innerHTML="";
      if(!all.length){ list.innerHTML='<div class="note">La Biblioteca está vacía. Aquí aparecen todos tus audios, estén o no en un panel. Al quitar un jingle de un panel se queda aquí.</div>'; return; }
      if(!items.length){ list.innerHTML='<div class="note">Ningún audio coincide con la búsqueda.</div>'; return; }
      for(const {t,p} of items){
        const r=document.createElement("div"); r.className="lib-row"+(t.missing?" missing":"");
        r.innerHTML='<span class="sw0"></span><div class="t"><b data-notr></b><span></span></div><button class="btn" data-a="play" title="Probar">▶</button>'
          + (p ? '<button class="btn" data-a="out"></button>' : '<button class="btn" data-a="add"></button><button class="btn danger" data-a="del">Eliminar</button>');
        r.querySelector(".sw0").style.background=t.color||"var(--line)";
        r.querySelector("b").textContent=t.name||stripExt(t.file);
        const info=r.querySelector(".t span"); info.setAttribute("data-notr","");
        info.textContent=(p ? tr("En «{1}»", p.name)+" · " : tr("Sin panel")+" · ")+(t.file||"")+(t.duration?" · "+fmtTime(t.duration):"");
        if(p){ const b=r.querySelector('[data-a=out]'); b.textContent=tr("Quitar de «{1}»", p.name); b.setAttribute("data-notr",""); b.title=tr("Se queda en la Biblioteca, sin panel"); }
        else { const b=r.querySelector('[data-a=add]'); b.textContent=tr("Añadir a «{1}»", S.pages[cur].name); b.setAttribute("data-notr",""); }
        r.addEventListener("click", async e=>{ const a=e.target.closest("[data-a]"); if(!a) return;
          if(a.dataset.a==="play"){ Audio_.unlock(); if(Audio_.playing(t.id).length) Audio_.stopTile(t.id); else { await Audio_.decode(t.blobKey); Audio_.play(t); } }
          if(a.dataset.a==="add"){ await libraryToPanel(t.id); draw(); }
          if(a.dataset.a==="out"){ await tileToLibrary(t.id); draw(); }
          if(a.dataset.a==="del"){ await deleteFromLibrary(t.id); draw(); } });
        list.appendChild(r);
      }
    };
    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; draw(); };''')

# ===================== bienvenida con tarjetas =====================
rep('''    <h1>Empieza cargando tus jingles</h1>
    <p>Elige audios de tu dispositivo: irán a los huecos de este panel. Si eliges una carpeta con subcarpetas, cada subcarpeta será un panel. También puedes arrastrarlos aquí desde el explorador de archivos.</p>
    <div class="acts">
      <button class="btn pri" id="w-files">Elegir archivos…</button>
      <button class="btn" id="w-dir">Elegir una carpeta…</button>
      ${GDRIVE_OK ? '<button class="btn" id="w-gd">Cargar desde Google Drive…</button>' : ''}
      <button class="btn" id="w-lib">Añadirlos a la Biblioteca…</button>
      ${HAS_FSA && !(HAS_CLAUDE&&IN_FRAME) ? '<button class="btn" id="w-folder">Abrir carpeta Jinglera…</button>' : ''}
      <button class="btn" id="w-close">Cerrar</button>
    </div>''', '''    <h1>Empieza cargando tus jingles</h1>
    <p>También puedes arrastrar audios aquí desde el explorador de archivos.</p>
    <div class="acts">
      <button class="wcard pri" id="w-files"><i>${ICON.wfile}</i><b>Elegir archivos</b><span>Audios de este dispositivo. Van a los huecos libres de este panel.</span></button>
      <button class="wcard" id="w-dir"><i>${ICON.wfolder}</i><b>Elegir una carpeta</b><span>Si tiene subcarpetas, cada una se convierte en un panel con sus audios.</span></button>
      ${GDRIVE_OK ? `<button class="wcard" id="w-gd"><i>${ICON.wdrive}</i><b>Desde Google Drive</b><span>Inicia sesión y elige audios de tu Drive. Van a este panel.</span></button>` : ''}
      <button class="wcard" id="w-lib"><i>${ICON.wlib}</i><b>A la Biblioteca</b><span>Guárdalos sin colocarlos todavía y pásalos luego a los paneles que quieras.</span></button>
      <button class="wcard" id="w-copy"><i>${ICON.wcopy}</i><b>Abrir una copia</b><span>Recupera paneles, Biblioteca y audios desde un archivo de copia de Jinglera (.zip).</span></button>
    </div>
    <button class="btn" id="w-close" style="align-self:center">Cerrar</button>''')
rep('''  const f=$("#w-folder",w); if(f) f.onclick=()=>{ rm(); chooseFolder(); };\n''', '''  $("#w-copy",w).onclick=async()=>{ const f=await pickCopyFile(); if(f){ rm(); openCopyFile(f); } };\n''')
rep('''.welcome .btn{height:48px;justify-content:flex-start}''', '''.wcard{display:grid;grid-template-columns:36px 1fr;grid-template-rows:auto auto;column-gap:12px;row-gap:2px;align-items:center;text-align:left;width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--fg);font:inherit;cursor:pointer}
.wcard:hover{border-color:var(--accent)}
.wcard.pri{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,var(--panel))}
.wcard i{grid-row:1/3;display:flex;align-items:center;justify-content:center;color:var(--accent)}
.wcard i svg{width:26px;height:26px}
.wcard b{font-size:16px}
.wcard span{color:var(--muted);font-size:13px;line-height:1.35}''')
rep('''const ICON = {''', '''const ICON = {
  wfile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  wfolder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/></svg>',
  wdrive:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l6 10-4 7H6l-4-7z"/><path d="M8 3l6 10h8M2 13h12l-6 7"/></svg>',
  wlib:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.5l3.8-1 3.2 14.5-3.8 1z"/></svg>',
  wcopy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',''')

# ===================== ayuda =====================
rep('''        <div><b>Botón de sincronizar</b> (arriba): combinar, traer de Drive (Drive manda) o enviar a Drive (este dispositivo manda). Antes de sustituir tu disposición se guarda una copia local.</div>''',
    '''        <div><b>Indicador de arriba</b> (dónde se guarda): añadir audios a la Biblioteca y copias de seguridad. La app guarda sola una copia unos segundos después de cada cambio; desde ahí puedes volver a cualquiera, guardar todo en un archivo .zip o abrir uno.</div>''')

s = s.replace('@@I18N@@', I18N_BLOCK)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
