import re,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:80],c); s=s.replace(a,b)
def cut(a,b,new):
    global s; i=s.index(a); j=s.index(b,i); assert s.count(a)==1,a; s=s[:i]+new+s[j:]
rep('const APP_VERSION = "0.15.0"','const APP_VERSION = "0.16.0"')
# ---------- CSS ----------
rep('.lib-row.missing{opacity:.55}','''.lib-row.missing{opacity:.55}
.lib-row.sel{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--panel))}
.lib-row .lib-pc{white-space:nowrap;max-width:44%;overflow:hidden;text-overflow:ellipsis}
.lib-ck{flex:none}
.linkbtn{border:0;background:none;color:var(--accent);font:inherit;font-weight:600;cursor:pointer;padding:2px 4px;align-self:flex-start;text-decoration:underline;text-underline-offset:3px}
#sbody{position:relative}
.ssec{display:flex;flex-direction:column;gap:14px}
.ssec+.ssec{border-top:1px solid var(--line);padding-top:14px}''')
# ---------- dispositivo: modo de uso ----------
rep('const DEVICE_DEFAULTS = { pickerOk:false,','const DEVICE_DEFAULTS = { mode:"", pickerOk:false,')
rep('  try{ const d=await IDB.get("kv","device"); if(d) DEV=Object.assign({...DEVICE_DEFAULTS}, d); }catch(e){}',
    '  try{ const d=await IDB.get("kv","device"); if(d) DEV=Object.assign({...DEVICE_DEFAULTS}, d); }catch(e){}\n  if(!DEV.mode && DEV.gStore) DEV.mode="cloud";\n  if(!DEV.mode && DEV.source==="folder") DEV.mode="local";')
rep('  if(!force && DEV.source!=="auto" && DEV.source!=="gdrive") return;','  if(!force && (DEV.mode==="local" || (DEV.source!=="auto" && DEV.source!=="gdrive"))) return;')
rep('  DEV.gStore=true; DEV.source="auto"; persistDev();\n  showProgress','  DEV.gStore=true; DEV.mode="cloud"; DEV.source="auto"; persistDev();\n  showProgress')
rep('      DEV.source="local"; DEV.gStore=false; persistDev(); await connectSource(true);','      DEV.source="local"; DEV.gStore=false; DEV.mode="local"; persistDev(); await connectSource(true);')
rep('    $("#dd-add",sh).onclick=()=>{ close(); showWelcome(true); };','    $("#dd-add",sh).onclick=()=>{ close(); addSheet(S.pages[cur]); };')
rep('    $("#addbtn").onclick=()=>showWelcome(true);','    $("#addbtn").onclick=()=>addSheet(S.pages[cur]);')
rep('    $("#st").onclick=()=>dataSheet();','    $("#st").onclick=()=>{ if(provider && provider.web && !GD.signedIn) connectGoogle(); else dataSheet(); };')
rep('        else popMenu(info.tEl, "", [ { label:"De este dispositivo…", run: async()=>put(await pickFiles(true)) }, { label:"De Google Drive…", run: async()=>put(await fromGoogleDrive()) } ]); }',
    '        else popMenu(info.tEl, "", [ { label:"Añadir desde este dispositivo…", run: async()=>put(await pickFiles(true)) }, { label:"Añadir desde Google Drive…", run: async()=>put(await fromGoogleDrive()) } ]); }')
# ---------- Google Drive: carpetas en el selector ----------
rep('setIncludeFolders(true).setSelectFolderEnabled(false)','setIncludeFolders(true).setSelectFolderEnabled(true)')
rep('''    const docs=(await pick()).filter(d=>isAudioName(d.name||"") || /^audio\\//.test(d.mimeType||""));''',
'''    const FOLDER="application/vnd.google-apps.folder", isAud=d=>isAudioName(d.name||"") || /^audio\\//.test(d.mimeType||"");
    const picked=await pick(), folders=picked.filter(d=>d.mimeType===FOLDER);
    const docs=picked.filter(d=>d.mimeType!==FOLDER && isAud(d)).map(d=>Object.assign({}, d, { _sub:"" }));
    if(folders.length){
      // Una carpeta: sus audios van al destino y cada subcarpeta puede ser un panel. Varias: cada carpeta puede ser un panel
      const kids=async id=>{ try{ return (await (await gfetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent("'"+id+"' in parents and trashed = false")+"&fields="+encodeURIComponent("files(id,name,mimeType)")+"&pageSize=1000")).json()).files||[]; }catch(e){ if(e.auth) throw e; return []; } };
      showProgress(tr("Leyendo carpetas de Google Drive…")); let n0=docs.length;
      try{ for(const fo of folders){ for(const k of await kids(fo.id)){
          if(k.mimeType===FOLDER){ if(folders.length===1) for(const x of await kids(k.id)) if(x.mimeType!==FOLDER && isAud(x)) docs.push(Object.assign(x, { _sub:k.name })); }
          else if(isAud(k)) docs.push(Object.assign(k, { _sub: folders.length>1 ? fo.name : "" })); } } }
      finally{ hideProgress(); }
      if(docs.length===n0) toast(tr("No he podido ver audios dentro de «{1}». Si los tiene, Google no deja a la app mirar dentro de las carpetas: entra en ella, selecciona sus audios y pulsa «Seleccionar».", folders.map(f=>f.name).join(", ")), true);
    }''')
rep('        try{ out.push(await download(docs[i])); }','        try{ const f=await download(docs[i]); f._sub=docs[i]._sub||""; out.push(f); }')
# ---------- Google Drive: aviso rápido de cambios ----------
rep('  async function ensureRoot(){\n    if(P.rootId){ try{','  async function ensureRoot(){\n    if(P.rootId && P._rootOk) return P.rootId;\n    if(P.rootId){ try{')
rep('if(m.id && !m.trashed) return P.rootId; }catch(e){ if(e.auth) throw e; } }\n    const found=await list("name = "+q(ROOT_NAME)',
    'if(m.id && !m.trashed){ P._rootOk=true; return P.rootId; } }catch(e){ if(e.auth) throw e; } }\n    const found=await list("name = "+q(ROOT_NAME)')
rep('    DEV.gRootId=P.rootId; persistDev(); return P.rootId;','    DEV.gRootId=P.rootId; persistDev(); P._rootOk=true; return P.rootId;')
rep('f.name==="jinglera.json").sort((a,b)=>String(b.modifiedTime).localeCompare(String(a.modifiedTime)));\n    P.panelIds = panels.map(f=>f.id);','f.name==="jinglera.json").sort((a,b)=>String(b.modifiedTime).localeCompare(String(a.modifiedTime)));\n    P.panelIds = panels.map(f=>f.id); P.lastStamp = panels.length ? String(panels[0].modifiedTime||"") : "";')
rep('''      try{ await gfetch(UP+"/"+encodeURIComponent(P.panelIds[0])+"?uploadType=media&fields=id", { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:blob }); }''',
    '''      try{ const j=await (await gfetch(UP+"/"+encodeURIComponent(P.panelIds[0])+"?uploadType=media&fields=id,modifiedTime", { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:blob })).json(); P.lastStamp=String(j.modifiedTime||""); }''')
rep('''    if(!P.panelIds[0]) P.panelIds=[(await upload({ name:"jinglera.json", parents:[P.rootId], mimeType:"application/json" }, blob, "application/json")).id];''',
    '''    if(!P.panelIds[0]){ const u=await upload({ name:"jinglera.json", parents:[P.rootId], mimeType:"application/json" }, blob, "application/json"); P.panelIds=[u.id]; P.lastStamp=String(u.modifiedTime||""); }''')
rep('  P.trashFile = async (t) => { if(t.driveId) await patch(t.driveId, { trashed:true }); };',
    '''  P.trashFile = async (t) => { if(t.driveId) await patch(t.driveId, { trashed:true }); };
  /* Una sola consulta: fecha del último jinglera.json, para saber si otro dispositivo ha cambiado algo */
  P.stamp = async () => { await ensureRoot(); const f=await list(q(P.rootId)+" in parents and name = 'jinglera.json' and trashed = false"); return f.map(x=>String(x.modifiedTime||"")).sort().pop()||""; };''')
rep('''document.addEventListener("visibilitychange", ()=>{
  if(document.visibilityState==="hidden" && dirty && set().autosave) saveRemote();
  if(document.visibilityState==="visible" && provider && provider.web && GD.signedIn && !dirty && !saving && Date.now()-lastAutoSync>30000){ lastAutoSync=Date.now(); syncNow(); }
});
let lastAutoSync=Date.now();''','''document.addEventListener("visibilitychange", ()=>{
  if(document.visibilityState==="hidden" && dirty && set().autosave) saveRemote();
  if(document.visibilityState==="visible"){ if(provider && provider.web && !GD.signedIn) onGoogleExpired(); else softSync(true); }
});
/* Con Google Drive: mira cada 15 s (y al cambiar de panel o volver a la app) si otro dispositivo ha guardado cambios, y los trae */
let polling=false, lastPoll=0;
async function softSync(force){
  if(polling || !provider || !provider.web || !provider.stamp || !GD.signedIn) return;
  if(document.visibilityState!=="visible" || dirty || saving || DEV.pending || arranging || document.querySelector(".scrim,.ghost,.menu")) return;
  if(!force && Date.now()-lastPoll<4000) return;
  polling=true; lastPoll=Date.now();
  try{
    const st=await provider.stamp();
    if(st && provider.lastStamp && st!==provider.lastStamp && !dirty && !saving){ await syncNow(); if(status.state==="ok") toast(tr("Cambios traídos de {1}", whereName())); }
    else if(st && !provider.lastStamp) provider.lastStamp=st;
  }catch(e){ if(e && e.auth) onGoogleExpired(); }
  finally{ polling=false; }
}
setInterval(()=>softSync(), 15000);''')
rep('  cur = i; DEV.lastPage=i; persistDev();\n  UI.positionTrack(anim); UI.renderChrome(); preloadAround();',
    '  cur = i; DEV.lastPage=i; persistDev();\n  UI.positionTrack(anim); UI.renderChrome(); preloadAround();\n  setTimeout(()=>softSync(), 350);')
# ---------- merge: un archivo puede estar en varias casillas ----------
rep('''  const take = f => { if(!f || used.has(fkey(f))) return null; used.add(fkey(f)); return f; };''',
    '''  const take = f => { if(!f || used.has(fkey(f))) return null; used.add(fkey(f)); return f; };
  const use = f => { if(!f) return null; used.add(fkey(f)); return f; };   // la misma casilla en varios paneles comparte archivo''')
rep('''      const f = take(kind==="drive" && t.driveId ? byId.get(t.driveId) : null)
             || take(byPath.get((t.dir||p.folder)+"/"+t.file))''','''      const f = use(kind==="drive" && t.driveId ? byId.get(t.driveId) : null)
             || use(byPath.get((t.dir||p.folder)+"/"+t.file))''')
rep('''  for(const t of base.library){
    const f = take(''','''  for(const t of base.library){
    const f0 = (kind==="drive" && t.driveId ? byId.get(t.driveId) : null) || byPath.get((t.dir||base.libraryFolder)+"/"+t.file);
    if(f0 && used.has(fkey(f0))) continue;   // ya está en algún panel
    const f = take(''')
# ---------- copias de audios que faltan en la nube: una sola subida por audio ----------
rep('''        const blob = await IDB.get("blobs", t.blobKey);
        if(p){ await ensurePageFolder(p); await uploadTileTo(t, p, blob); }
        else { await ensureLibraryFolder(); await uploadTileTo(t, libRef(), blob); }''','''        const k0=t.blobKey; if(upl.has(k0)){ Object.assign(t, upl.get(k0)); continue; }
        const blob = await IDB.get("blobs", k0);
        if(p){ await ensurePageFolder(p); await uploadTileTo(t, p, blob); }
        else { await ensureLibraryFolder(); await uploadTileTo(t, libRef(), blob); }
        upl.set(k0, { file:t.file, dir:t.dir, size:t.size, mtime:t.mtime, driveId:t.driveId, missing:false, blobKey:t.blobKey });''')
rep('  if(!todo.length) return false;\n  let n=0, fail=0;','  if(!todo.length) return false;\n  let n=0, fail=0; const upl=new Map();')
rep('''  const lr=libRef(); for(const t of S.library) if(t.blobKey && !t.missing && !have.has(t.blobKey)) todo.push({p:lr,t});
  if(!todo.length) return;''','''  const lr=libRef(); for(const t of S.library) if(t.blobKey && !t.missing && !have.has(t.blobKey)) todo.push({p:lr,t});
  { const sk=new Set(), u=todo.filter(x=>!sk.has(x.t.blobKey) && sk.add(x.t.blobKey)); todo.length=0; todo.push(...u); }
  if(!todo.length) return;''')
rep('      if(old.file && !old.missing) trashTileLater(old, page);','      if(old.file && !old.missing && !audioRefs(audioKey(old), t).length) trashTileLater(old, page);')
rep('  for(const p of S.pages){ for(const t of [...p.tiles].sort((a,b)=>a.pos-b.pos)) if(!t.missing){ t.pos=-1; S.library.push(t); } p.tiles=[]; }',
    '  for(const p of S.pages){ for(const t of [...p.tiles].sort((a,b)=>a.pos-b.pos)) if(!t.missing && !S.library.some(x=>audioKey(x)===audioKey(t))){ t.pos=-1; S.library.push(t); } p.tiles=[]; }')
# ---------- addFiles: devuelve lo añadido y conserva la subcarpeta ----------
rep('''  if(set().mp3Mode!=="off"){ const conv=[]; for(const f of list) conv.push(await maybeMp3(f)); list=conv; }
  let pos = startPos ?? 0, firstDone = false;''','''  if(set().mp3Mode!=="off"){ const conv=[]; for(const f of list){ const c=await maybeMp3(f); if(c!==f) c._sub=f._sub; conv.push(c); } list=conv; }
  let pos = startPos ?? 0, firstDone = false; const out=[];''')
rep('''    page.tiles.push(t); pos = fp+1;
    render();''','''    page.tiles.push(t); pos = fp+1; out.push({ t, sub:f._sub||"" });
    render();''')
rep('''      UI.updateTileMeta(t);
    }
  }
  touch(); render();
}
async function replaceAudio(''','''      UI.updateTileMeta(t);
    }
  }
  touch(); render();
  return out;
}
async function replaceAudio(''')
# ---------- quitar una casilla: nunca borra el audio ----------
cut('async function removeTile(id){','/* ------------------------- motor de huecos','''async function removeTile(id){
  const ft = findTile(id); if(!ft) return;
  const {p,t} = ft;
  checkpoint("Quitar «"+(t.name||t.file)+"» de «"+p.name+"»");
  Audio_.stopTile(t.id, 30);
  commitOp({ page:p, tile:t, idx:t.pos }, null);
  const left = audioRefs(audioKey(t)).length;
  if(!t.missing && !left){ t.pos=-1; S.library.unshift(t); }
  touch(); render();
  toast(t.missing ? "Quitado «"+(t.name||t.file)+"»" : left ? tr("«{1}» quitado de «{2}»; sigue en otros paneles", t.name||t.file, p.name) : tr("«{1}» quitado de «{2}»; sigue en la Biblioteca", t.name||t.file, p.name), false, { label:"Deshacer", fn:undo });
}
''')
# ---------- moveTile: el archivo no se mueve (los paneles son accesos a la Biblioteca) ----------
cut('  // a otro panel: se intenta mover también el archivo a su carpeta','function insertPlan(','}\n')
# ---------- biblioteca ----------
cut('async function tileToLibrary(id){','let moveNoticeShown=false;', r'''/* Un mismo audio puede estar en varios paneles: cada casilla es un acceso con sus propios ajustes */
const audioKey = t => t.blobKey || (t.driveId ? "d:"+t.driveId : (t.dir||"")+"/"+(t.file||"")+"#"+t.id);
function audioRefs(key, except){
  const out=[];
  for(const p of S.pages) for(const t of p.tiles) if(t!==except && audioKey(t)===key) out.push({p,t});
  for(const t of S.library) if(t!==except && audioKey(t)===key) out.push({p:null,t});
  return out;
}
async function tileToLibrary(id){ return removeTile(id); }
/* Coloca un audio en el primer hueco de un panel: si estaba sin panel pasa allí; si ya está en otro, se crea otra casilla con sus mismos ajustes */
function placeInPanel(src, page){
  const i=S.library.indexOf(src); let t;
  if(i>=0){ S.library.splice(i,1); t=src; }
  else { t=newTile(JSON.parse(JSON.stringify(src))); t.id=uid(); }
  let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
  t.pos=fp; page.tiles.push(t);
  return t;
}
async function libraryToPanel(id, page){
  page=page||S.pages[cur];
  const src=S.library.find(x=>x.id===id) || (findTile(id)||{}).t; if(!src) return;
  checkpoint("Añadir «"+(src.name||src.file)+"» a «"+page.name+"»");
  placeInPanel(src, page);
  touch(); render(); preloadAround();
  toast("«"+(src.name||src.file)+"» añadido a «"+page.name+"»", false, { label:"Deshacer", fn:undo });
}
/* Quita un audio de un panel (todas sus casillas allí). Si no queda en ningún panel, sigue en la Biblioteca */
function removeAudioFromPage(key, page){
  const gone=page.tiles.filter(t=>audioKey(t)===key); if(!gone.length) return;
  gone.forEach(t=>Audio_.stopTile(t.id,30));
  page.tiles=page.tiles.filter(t=>audioKey(t)!==key);
  if(!audioRefs(key).length && !gone[0].missing){ const t=gone[0]; t.pos=-1; S.library.unshift(t); }
}
/* Borra el audio de la Biblioteca y de todos los paneles; el archivo va a la papelera a los 12 s (se puede deshacer) */
function deleteAudio(key){
  const refs=audioRefs(key); if(!refs.length) return;
  for(const p of S.pages){ p.tiles.filter(t=>audioKey(t)===key).forEach(t=>Audio_.stopTile(t.id,30)); p.tiles=p.tiles.filter(t=>audioKey(t)!==key); }
  S.library=S.library.filter(t=>audioKey(t)!==key);
  const r0=refs[0]; if(!r0.t.missing) trashTileLater(r0.t, r0.p||libRef());
}
async function deleteFromLibrary(id){
  const t=S.library.find(x=>x.id===id) || (findTile(id)||{}).t; if(!t) return;
  checkpoint("Eliminar «"+(t.name||t.file)+"»");
  deleteAudio(audioKey(t)); touch(); render();
  toast("«"+(t.name||t.file)+"» eliminado", false, { label:"Deshacer", fn:undo });
}
async function addToLibrary(files){
  let list=[...files].filter(f=>isAudioName(f.name) || /^audio\//.test(f.type));
  if(!list.length){ toast("No he encontrado archivos de audio", true); return []; }
  checkpoint(list.length===1 ? "Añadir «"+stripExt(list[0].name)+"» a la Biblioteca" : "Añadir "+list.length+" audios a la Biblioteca");
  list = await relinkMissing(list); if(!list.length) return [];
  if(set().mp3Mode!=="off"){ const conv=[]; for(const f of list){ const c=await maybeMp3(f); if(c!==f) c._sub=f._sub; conv.push(c); } list=conv; }
  const out=[];
  for(const f of list){
    const t=newTile({ name:stripExt(f.name), file:f.name, pos:-1, size:f.size }); t.blobKey="u:"+uid();
    await IDB.set("blobs", t.blobKey, f); S.library.unshift(t); out.push({ t, sub:f._sub||"" }); persistLocal();
    if(provider && provider.addFile){
      try{ await ensureLibraryFolder(); const lr=libRef(); const r=await provider.addFile(lr, f, f.name);
        Object.assign(t,{ file:r.name, dir:lr.folder, size:r.size, mtime:r.mtime, driveId:r.id||"" }); sessionAdded.add(fileKey(t,lr));
        const nk=blobKeyFor(provider.kind, lr.folder, { id:r.id, name:r.name, size:r.size, mtime:r.mtime }); await IDB.set("blobs",nk,f); await IDB.del("blobs",t.blobKey); t.blobKey=nk;
      }catch(e){ toast("«"+f.name+"» está en la Biblioteca de este navegador, pero no se pudo copiar a "+whereName()+": "+errMsg(e), true); }
    }
  }
  touch(); render();
  toast(tr("{1} audio(s) añadidos a la Biblioteca", out.length), false, { label:"Deshacer", fn:undo });
  return out;
}
/* Todos los audios, cada uno una vez, con los paneles donde está */
function audioGroups(){
  const m=new Map();
  const add=(t,p)=>{ const k=audioKey(t); let g=m.get(k); if(!g){ g={ k, t, pages:[] }; m.set(k,g); } if(p && !g.pages.includes(p)){ if(!g.pages.length) g.t=t; g.pages.push(p); } };
  S.library.forEach(t=>add(t,null)); S.pages.forEach(p=>p.tiles.forEach(t=>add(t,p)));
  return [...m.values()];
}
/* Casillas por panel: marcar añade el audio (o los seleccionados) a ese panel; desmarcar lo quita de allí */
function panelsDlg(keys, after){
  openSheet((sh, close)=>{
    const one = keys.length===1 ? (audioRefs(keys[0])[0]||{t:{}}).t : null;
    sh.innerHTML='<div class="sh-h"><h2 data-notr></h2></div><div class="sh-b"><p class="note" style="margin:0"></p><div class="pagelist" id="pd-l"></div></div><div class="sh-f">'+(one?'<button class="btn danger" id="pd-del">Eliminar el audio</button>':'')+'<span style="flex:1"></span><button class="btn pri" id="pd-ok">Hecho</button></div>';
    $("h2",sh).textContent = one ? (one.name||stripExt(one.file||"")) : tr("{1} audios", keys.length);
    $("p",sh).textContent = one ? "Marca los paneles donde quieres este audio: se coloca en el primer hueco libre. Quitarlo de un panel no lo borra." : "Marca un panel para añadir allí los audios seleccionados o desmárcalo para quitarlos. Quitar de un panel no borra nada.";
    const l=$("#pd-l",sh);
    const draw=()=>{ l.innerHTML="";
      S.pages.forEach(p=>{
        const n=keys.filter(k=>p.tiles.some(t=>audioKey(t)===k)).length;
        const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
        r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s" data-notr></span>';
        const ck=r.querySelector("input"); ck.checked = n===keys.length; ck.indeterminate = n>0 && n<keys.length;
        r.querySelector(".t").textContent=p.name; if(keys.length>1 && n) r.querySelector(".s").textContent=n+"/"+keys.length;
        ck.onchange=()=>{
          const on=ck.checked;
          checkpoint((on?"Añadir a «":"Quitar de «")+p.name+"»");
          for(const k of keys){ const refs=audioRefs(k); if(!refs.length) continue;
            if(on){ if(!p.tiles.some(t=>audioKey(t)===k)) placeInPanel((refs.find(x=>!x.p)||refs[0]).t, p); }
            else removeAudioFromPage(k, p); }
          touch(); render(); preloadAround(); draw(); if(after) after();
        };
        l.appendChild(r);
      });
    };
    draw();
    $("#pd-ok",sh).onclick=close;
    const d=$("#pd-del",sh); if(d) d.onclick=()=>{ close(); checkpoint("Eliminar «"+(one.name||one.file)+"»"); deleteAudio(keys[0]); touch(); render(); if(after) after(); toast("«"+(one.name||one.file)+"» eliminado", false, { label:"Deshacer", fn:undo }); };
  }, "small");
}
function librarySheet(){
  let q="", filt="all", selMode=false; const sel=new Set();
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Biblioteca</h2><span class="note" id="lib-n"></span></div>
      <div class="sh-b">
        <div class="lib-tools"><input type="text" id="lib-q" placeholder="Buscar…" autocomplete="off"><select id="lib-f"><option value="all">Todos</option><option value="free">Sin panel</option><option value="used">En los paneles</option></select><button class="btn" id="lib-sel">Seleccionar</button><button class="btn" id="lib-add">Añadir…</button></div>
        <div class="lib-list" id="lib-list"></div>
      </div>
      <div class="sh-f" id="lib-foot"></div>`;
    const list=$("#lib-list",sh), foot=$("#lib-foot",sh);
    const drawFoot=()=>{
      if(selMode){
        foot.innerHTML='<span class="note" style="flex:1;align-self:center" data-notr></span><button class="btn" id="lf-all">Todos</button><button class="btn" id="lf-pan">Paneles…</button><button class="btn danger" id="lf-del">Eliminar</button><button class="btn pri" id="lf-x">Listo</button>';
        foot.querySelector(".note").textContent=tr("{1} seleccionado(s)", sel.size);
        $("#lf-pan",sh).disabled = $("#lf-del",sh).disabled = !sel.size;
        $("#lf-all",sh).onclick=()=>{ const vis=[...list.querySelectorAll(".lib-row")].map(r=>r.dataset.k); const allOn=vis.length && vis.every(k=>sel.has(k)); vis.forEach(k=>allOn?sel.delete(k):sel.add(k)); draw(); };
        $("#lf-pan",sh).onclick=()=>panelsDlg([...sel], draw);
        $("#lf-del",sh).onclick=async()=>{ const ks=[...sel];
          if(!await confirmDlg(tr("Eliminar {1} audio(s)", ks.length), "Se quitan de la Biblioteca y de todos los paneles. Puedes deshacerlo.", "Eliminar", "Cancelar")) return;
          checkpoint(tr("Eliminar {1} audio(s)", ks.length)); ks.forEach(deleteAudio); sel.clear(); touch(); render(); draw();
          toast(tr("{1} audio(s) eliminados", ks.length), false, { label:"Deshacer", fn:undo }); };
        $("#lf-x",sh).onclick=()=>{ selMode=false; sel.clear(); draw(); };
      } else {
        foot.innerHTML='<span class="note" style="flex:1;align-self:center">Toca «Paneles» para elegir dónde está cada audio. Mantén pulsado un audio para seleccionar varios.</span><button class="btn pri" id="lib-x">Hecho</button>';
        $("#lib-x",sh).onclick=close;
      }
    };
    const draw=()=>{
      const all=audioGroups();
      for(const k of [...sel]) if(!all.some(g=>g.k===k)) sel.delete(k);
      const items=all.filter(g=>(filt==="all" || (filt==="free")===!g.pages.length) && (!q || ((g.t.name||"")+" "+(g.t.file||"")).toLowerCase().includes(q)));
      $("#lib-n",sh).textContent = tr("{1} audio(s) · {2} sin panel", all.length, all.filter(g=>!g.pages.length).length);
      $("#lib-sel",sh).hidden = selMode;
      list.innerHTML="";
      if(!all.length) list.innerHTML='<div class="note">La Biblioteca está vacía. Aquí están todos tus audios, y cada uno puede estar en los paneles que quieras.</div>';
      else if(!items.length) list.innerHTML='<div class="note">Ningún audio coincide con la búsqueda.</div>';
      for(const g of items){ const t=g.t;
        const r=document.createElement("div"); r.className="lib-row"+(t.missing?" missing":"")+(sel.has(g.k)?" sel":""); r.dataset.k=g.k;
        r.innerHTML=(selMode?'<input type="checkbox" class="lib-ck">':'')+'<span class="sw0"></span><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button><button class="btn lib-pc" data-a="pan" data-notr></button>';
        if(selMode) r.querySelector(".lib-ck").checked=sel.has(g.k);
        r.querySelector(".sw0").style.background=t.color||"var(--line)";
        r.querySelector("b").textContent=t.name||stripExt(t.file);
        r.querySelector(".t span").textContent=(g.pages.length ? g.pages.map(p=>p.name).join(", ") : tr("Sin panel"))+(t.duration?" · "+fmtTime(t.duration):"");
        const pc=r.querySelector('[data-a=pan]'); pc.textContent=(g.pages.length ? tr("{1} panel(es)", g.pages.length) : tr("Sin panel"))+" ▾"; pc.title=tr("Elegir en qué paneles está");
        let lp=0, lpDone=false;
        r.addEventListener("pointerdown", e=>{ if(selMode || e.target.closest("[data-a]")) return; lpDone=false; lp=setTimeout(()=>{ lpDone=true; selMode=true; sel.add(g.k); draw(); }, 500); });
        ["pointerup","pointerleave","pointercancel"].forEach(ev=>r.addEventListener(ev, ()=>clearTimeout(lp)));
        r.addEventListener("click", async e=>{
          const a=e.target.closest("[data-a]");
          if(a && a.dataset.a==="play"){ Audio_.unlock(); if(Audio_.playing(t.id).length) Audio_.stopTile(t.id); else { await Audio_.decode(t.blobKey); Audio_.play(t); } return; }
          if(a && a.dataset.a==="pan"){ panelsDlg([g.k], draw); return; }
          if(selMode && !lpDone){ sel.has(g.k)?sel.delete(g.k):sel.add(g.k); draw(); }
          lpDone=false;
        });
        list.appendChild(r);
      }
      drawFoot();
    };
    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; draw(); };
    $("#lib-q",sh).oninput=e=>{ q=e.target.value.trim().toLowerCase(); draw(); };
    $("#lib-sel",sh).onclick=()=>{ selMode=true; draw(); };
    $("#lib-add",sh).onclick=()=>addSheet("lib", { after:draw });
    draw();
  });
}
''')
# ---------- eliminar un panel: sus audios siguen en la Biblioteca ----------
cut('async function deletePage(p){','function goPage(','''async function deletePage(p){
  const n=p.tiles.length;
  const ok = await confirmDlg("Eliminar el panel «"+p.name+"»", n ? tr("Sus {1} jingle(s) no se borran: siguen en la Biblioteca y en los demás paneles donde estén.", n) : "El panel está vacío.", "Eliminar panel", "Cancelar");
  if(!ok) return;
  checkpoint("Eliminar el panel «"+p.name+"»"); sessionPages.add(p.id);
  p.tiles.forEach(t=>Audio_.stopTile(t.id,30));
  S.pages = S.pages.filter(x=>x!==p);
  for(const t of [...p.tiles].sort((a,b)=>a.pos-b.pos)) if(!t.missing && !audioRefs(audioKey(t)).length){ t.pos=-1; S.library.push(t); }
  if(!S.pages.length) S.pages.push(newPage(tr("Panel {1}",1),"01 "+tr("Panel {1}",1)));
  cur = clamp(cur,0,S.pages.length-1);
  touch(); render(true);
  if(provider && provider.trashPage) scheduleTrash("page:"+p.id, ()=>emptyAndTrashPage(p));
  toast("Panel «"+p.name+"» eliminado", false, { label:"Deshacer", fn:undo });
}
/* Antes de tirar la carpeta del panel, los audios suyos que se siguen usando pasan a la carpeta de la Biblioteca */
async function emptyAndTrashPage(p){
  const mine=new Set(p.tiles.filter(t=>!t.dir || t.dir===p.folder).map(audioKey));
  const keep=S.pages.flatMap(q=>q.tiles).concat(S.library).filter(t=>!t.missing && (t.dir===p.folder || mine.has(audioKey(t))));
  if(keep.length && provider.moveFile){
    await ensureLibraryFolder(); const lr=libRef(); const done=new Map();
    for(const t of keep){ const k=audioKey(t);
      if(!done.has(k)){
        const r=await provider.moveFile(t, p, lr); const upd={ file:r.name, dir:lr.folder }; if(r.id) upd.driveId=r.id;
        if(provider.kind==="folder"){ const nk=blobKeyFor("folder", lr.folder, { name:r.name, size:t.size, mtime:t.mtime }); const b=await IDB.get("blobs", t.blobKey); if(b) await IDB.set("blobs", nk, b); upd.blobKey=nk; }
        done.set(k, upd);
      }
      Object.assign(t, done.get(k));
    }
    touch();
  }
  await provider.trashPage(p);
}
''')
# ---------- añadir: dos botones, destino según desde dónde se añade ----------
cut('function showWelcome(manual){','/* ---------- empezar de nuevo ---------- */',r'''function showWelcome(manual){ if(!manual && needModeChoice()) return modeSheet(); addSheet(S.pages[cur], { start:!manual }); }
const needModeChoice = () => GDRIVE_OK && !DEV.mode;
function whenIdle(fn){ const w=()=>{ if(document.querySelector(".scrim")) return setTimeout(w, 400); fn(); }; setTimeout(w, 300); }
/* Primera vez en la web: ¿nube o solo este dispositivo? */
function modeSheet(){
  if(document.getElementById("modesheet")) return;
  openSheet((sh, close)=>{
    sh.id="modesheet";
    sh.innerHTML=`<div class="sh-h"><h2>Bienvenido a Jinglera</h2></div><div class="sh-b"><p class="note" style="font-size:14px;margin:0">¿Dónde guardamos tus jingles?</p>
      <button class="wcard pri" id="md-cloud"><i>${ICON.wdrive}</i><b>En tu Google Drive</b><span>Recomendado. Tus paneles, ajustes y audios, al día en todos tus dispositivos.</span></button>
      <button class="wcard" id="md-local"><i>${ICON.wfile}</i><b>Solo en este dispositivo</b><span>Sin cuenta. Puedes pasarte a Google Drive cuando quieras desde «Tus jingles».</span></button></div>`;
    $("#md-cloud",sh).onclick=async()=>{ close(); DEV.mode="cloud"; persistDev();
      const ok=await connectGoogle();
      if(!ok || !GD.signedIn){ DEV.mode=""; persistDev(); return modeSheet(); }
      whenIdle(maybeWelcome); };
    $("#md-local",sh).onclick=()=>{ close(); DEV.mode="local"; DEV.gStore=false; persistDev(); maybeWelcome(); };
  }, "small");
}
let addOpen=false;
/* dest: un panel (los audios van a sus huecos libres) o "lib" (van a la Biblioteca) */
function addSheet(dest, opts={}){
  if(addOpen) return;
  const toLib = dest==="lib", page = toLib ? null : (dest||S.pages[cur]);
  const canDir = "webkitdirectory" in document.createElement("input");
  addOpen=true;
  openSheet((sh, close)=>{
    let closed=false; const cl=()=>{ if(!closed){ closed=true; close(); } };
    sh._onClose=()=>{ closed=true; addOpen=false; };
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b">
      <button class="wcard pri" id="ad-dev"><i>${ICON.wfile}</i><b>Añadir desde este dispositivo</b><span>Audios de este ordenador o móvil.</span></button>
      ${canDir?'<button class="linkbtn" id="ad-dir">…o una carpeta entera de este dispositivo</button>':''}
      ${GDRIVE_OK?`<button class="wcard" id="ad-gd"><i>${ICON.wdrive}</i><b>Añadir desde Google Drive</b><span>Audios o carpetas de tu Drive.</span></button>`:''}
      <p class="note" id="ad-where" style="margin:0"></p>
    </div><div class="sh-f">${opts.start?'<button class="btn" id="ad-copy">Abrir una copia…</button>':''}<span style="flex:1"></span><button class="btn" id="ad-x">Cerrar</button></div>`;
    $("h2",sh).textContent = opts.start ? "Empieza añadiendo tus jingles" : "Añadir jingles";
    $("#ad-where",sh).textContent = (toLib ? "Irán a la Biblioteca." : tr("Irán a los huecos libres de «{1}».", page.name))+" "+"Si eliges una carpeta con subcarpetas, después te propongo un panel por cada una.";
    const go = fs => { if(!fs || !fs.length) return; cl(); addAudioFiles(toLib ? "lib" : page, fs).then(()=>opts.after && opts.after()); };
    $("#ad-dev",sh).onclick=()=>pickFiles(true).then(go);
    const dd=$("#ad-dir",sh); if(dd) dd.onclick=()=>pickFolderFiles().then(go);
    const gd=$("#ad-gd",sh); if(gd) gd.onclick=async()=>go(await fromGoogleDrive(cl));
    const cp=$("#ad-copy",sh); if(cp) cp.onclick=async()=>{ const f=await pickCopyFile(); if(f){ cl(); openCopyFile(f); } };
    $("#ad-x",sh).onclick=cl;
  }, "small");
}
function pickFolderFiles(){
  return new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.webkitdirectory=true; i.multiple=true; i.onchange=()=>res([...i.files]); i.click(); });
}
/* Añade los audios al destino y, si venían de subcarpetas, propone un panel por cada una */
async function addAudioFiles(dest, files){
  const audio=[...files].filter(f=>isAudioName(f.name) || /^audio\//.test(f.type));
  if(!audio.length){ toast("No he encontrado archivos de audio", true); return; }
  for(const f of audio) if(f._sub==null){ const parts=(f.webkitRelativePath||"").split("/"); f._sub = parts.length>=3 ? parts[parts.length-2] : ""; }
  const page = dest==="lib" ? null : dest;
  const wasEmpty = !!page && !page.tiles.length;
  const added = (dest==="lib" ? await addToLibrary(audio) : await addFiles(page, audio)) || [];
  const subs=[...new Set(added.map(x=>x.sub).filter(Boolean))];
  if(!subs.length) return;
  const ok = await confirmDlg(subs.length===1 ? tr("¿Crear el panel «{1}»?", subs[0]) : tr("¿Crear {1} paneles?", subs.length),
    tr("Los audios ya están en {1}. Venían de subcarpetas ({2}): ¿quieres un panel con los audios de cada una?", page ? "«"+page.name+"»" : tr("la Biblioteca"), subs.join(", ")),
    subs.length===1 ? "Crear el panel" : tr("Crear {1} paneles", subs.length), "No, dejarlo así");
  if(ok) await splitIntoPanels(added, page, wasEmpty);
}
async function splitIntoPanels(added, from, wasEmpty){
  const groups=new Map(); for(const x of added) if(x.sub){ if(!groups.has(x.sub)) groups.set(x.sub,[]); groups.get(x.sub).push(x.t); }
  const rootLeft = added.some(x=>!x.sub);
  const h0=hist.length; checkpoint("Crear un panel por subcarpeta");
  let firstPage=null;
  for(const [sub, ts] of groups){
    let page;
    if(!firstPage && from && wasEmpty && !rootLeft){ page=from; await renamePage(page, sub); }   // el panel vacío de partida toma el nombre de la primera
    else { page=S.pages.find(x=>x.name===sub); if(!page){ await addPage(sub); page=S.pages[S.pages.length-1]; } }
    firstPage = firstPage || page;
    for(const t of ts){
      if(page.tiles.includes(t)) continue;
      const li=S.library.indexOf(t); if(li>=0) S.library.splice(li,1);
      for(const q of S.pages){ const i=q.tiles.indexOf(t); if(i>=0) q.tiles.splice(i,1); }
      let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
      t.pos=fp; page.tiles.push(t);
    }
  }
  if(from && wasEmpty) [...from.tiles].sort((a,b)=>a.pos-b.pos).forEach((t,i)=>{ t.pos=i; });
  hist.splice(h0+1); updateUndoBtn();   // un solo paso para deshacer
  cur=Math.max(0, S.pages.indexOf(firstPage)); touch(); render(true); preloadAround();
  toast(tr("{1} panel(es) creados a partir de las subcarpetas", groups.size), false, { label:"Deshacer", fn:undo });
}
''')
# arranque: elegir modo la primera vez
rep('''  if(IDB.stuck){ UI.banner(esc(tr("Este navegador no deja usar la memoria de la app. Cierra las demás pestañas o ventanas de Jinglera y vuelve a cargar.")), [["Volver a cargar", ()=>location.reload(), true]]); return; }
  maybeWelcome();''','''  if(IDB.stuck){ UI.banner(esc(tr("Este navegador no deja usar la memoria de la app. Cierra las demás pestañas o ventanas de Jinglera y vuelve a cargar.")), [["Volver a cargar", ()=>location.reload(), true]]); return; }
  if(needModeChoice()) modeSheet(); else maybeWelcome();''')
rep('function maybeWelcome(){ if(isAllEmpty()) showWelcome(); }','function maybeWelcome(){ if(isAllEmpty()) showWelcome(); }')
# ---------- ajustes: una sola página, las pestañas hacen de índice ----------
rep('      body.innerHTML=tabs[t]();','      body.innerHTML=SECS.map(k=>\'<section class="ssec" data-sec="\'+k+\'">\'+tabs[k]()+\'</section>\').join("");')
for k in ['pan','rep','datos','pag']:
    rep('      if(t==="%s"){'%k,'      if(true){ /* %s */'%k)
rep('''    sh.querySelectorAll(".stab").forEach(b=>b.onclick=()=>show(b.dataset.t));
    show(tab);''','''    show(tab);
    const secs=()=>[...body.querySelectorAll(".ssec")];
    const mark=k=>sh.querySelectorAll(".stab").forEach(b=>b.classList.toggle("on", b.dataset.t===k));
    let jumping=0;
    const goSec=(k, smooth)=>{ const el=body.querySelector('[data-sec="'+k+'"]'); if(!el) return; mark(k); clearTimeout(jumping); jumping=setTimeout(()=>{ jumping=0; }, smooth?700:50); body.scrollTo({ top:el.offsetTop-6, behavior:smooth?"smooth":"auto" }); };
    body.addEventListener("scroll", ()=>{ if(jumping) return;
      const y=body.scrollTop+40; let k=SECS[0]; for(const el of secs()) if(el.offsetTop<=y) k=el.dataset.sec;
      if(body.scrollTop+body.clientHeight>=body.scrollHeight-2) k=SECS[SECS.length-1];
      mark(k); });
    sh.querySelectorAll(".stab").forEach(b=>b.onclick=()=>goSec(b.dataset.t, true));
    requestAnimationFrame(()=>goSec(tab, false));''')
rep('    function show(t){','    const SECS=["rep","pan","datos","pag","ayu"];\n    function show(t){')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
