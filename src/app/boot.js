/* --------------------------- sources/boot ---------------------------- */
async function chooseFolder(){
  try{
    const h = await window.showDirectoryPicker({ id:"jinglera", mode:"readwrite" });
    await backupLocal("Antes de cambiar dónde se guarda");
    await IDB.set("kv","folder",h);
    DEV.source="folder"; persistDev();
    provider = FolderProvider(h);
    UI.banner(null);
    await syncNow();
    if(status.state==="ok") connectedDlg("Carpeta conectada", tr("«{1}»: tus audios se guardan en su subcarpeta Fonoteca, y los paneles y los ajustes en jinglera.json. Los audios que copies a la subcarpeta Fonoteca aparecen en la app.", h.name));
  }catch(e){ if(e && e.name==="AbortError") return; toast(IN_FRAME?"Aquí no se pueden abrir carpetas del disco. Abre Jinglera en jinglera.com o en la copia descargada.":"No se pudo abrir la carpeta: "+errMsg(e), true); }
}
async function reconnectFolder(){
  const h = await IDB.get("kv","folder");
  if(!h){ return chooseFolder(); }
  try{ const p = await h.requestPermission({ mode:"readwrite" }); if(p==="granted"){ provider=FolderProvider(h); UI.banner(null); await syncNow(); } else toast("Sin permiso no puedo leer la carpeta", true); }
  catch(e){ chooseFolder(); }
}
/* Browsers that cannot open folders (Firefox): a Jinglera folder is read into this browser */
function importFolderInput(){
  const i=document.createElement("input"); i.type="file"; i.webkitdirectory=true; i.multiple=true;
  const done=pickHint(tr("Importar una carpeta Jinglera (con jinglera.json y la subcarpeta Fonoteca)"));
  i.addEventListener("cancel", done);
  i.onchange=async()=>{
    done();
    const files=[...i.files]; if(!files.length) return;
    let panel=null; const audio=[];
    for(const f of files){
      const parts=(f.webkitRelativePath||f.name).split("/");
      if(parts.length===2 && parts[1]==="jinglera.json"){ try{ panel=JSON.parse(await f.text()); }catch(e){} continue; }
      if(isAudioName(f.name)){ f._sub = parts.length>=3 ? parts[parts.length-2] : ""; audio.push(f); }
    }
    if(!audio.length){ toast("No he encontrado audios en esa carpeta", true); return; }
    if(!(panel && (panel.version===2 || panel.version===3))){ await addAudioFiles("lib", audio); return; }   // just a folder of audio
    const libDir=audio.filter(f=>/^fonoteca$/i.test(f._sub) || f._sub===tr("Fonoteca"));
    const scan={ files:libDir.map(f=>({ name:f.name, id:"", size:f.size, mtime:String(f.lastModified) })) };
    const merged = merge(normalizeState(panel), scan, "folder");
    for(const f of libDir) await IDB.set("blobs", blobKeyFor("folder", { name:f.name, size:f.size, mtime:String(f.lastModified) }), f);
    await backupLocal("Antes de importar una carpeta"); checkpoint("Importar una carpeta");
    S=merged; S._origin="local"; DEV.source="local"; persistDev(); provider=LocalProvider; setStatus("ok", provider.label);
    for(const a of S.audios) a.missing=false;
    persistLocal(); applySettings(); render(); preloadAround(); toast(tr("Importados {1} panel(es) y {2} audio(s)", allPages(S).length, S.audios.length));
  };
  i.click();
}
async function connectSource(userAction){
  const want = DEV.source;
  UI.banner(null);
  // 2) Google Drive from the web, with the Google session
  if(GDRIVE_OK && ((want==="auto" && DEV.gStore) || want==="gdrive")){
    provider = GDriveProvider();
    if(!GD.signedIn && !(await GD.renewQuiet())){ setStatus("err", tr("Toca para conectar con Google Drive")); await clearStaleMissing(); googleBanner(); return; }
    setStatus("busy", tr("Conectando con Google Drive…"));
    await syncNow();
    if(status.state==="err") googleOrRetryBanner();
    else if(provider.where) provider.where().then(p=>{ DEV.gPath=p; persistDev(); }).catch(()=>{});
    return;
  }
  // 3) Disk folder
  if((want==="auto"||want==="folder") && HAS_FSA){
    const h = await IDB.get("kv","folder");
    if(h){
      let perm="prompt"; try{ perm = await h.queryPermission({ mode:"readwrite" }); }catch(e){}
      if(perm==="granted"){ provider = FolderProvider(h); await syncNow(); return; }
      provider = FolderProvider(h);
      setStatus("err","Toca para reconectar la carpeta «"+h.name+"»");
      UI.banner("La carpeta <b>"+esc(h.name)+"</b> necesita tu permiso otra vez. Mientras tanto suenan los audios guardados en este navegador.", [["Reconectar", reconnectFolder, true]]);
      return;
    }
  }
  provider = LocalProvider; setStatus("ok", LocalProvider.label);
  await clearStaleMissing();
  if(driveUnavailable) UI.banner(esc(tr("Google Drive no está disponible en esta vista"))+". "+esc(tr("Se muestran los jingles guardados en este dispositivo.")), [["Reintentar", ()=>{ driveUnavailable=false; connectSource(true); }, true]]);
}
let driveUnavailable = false;
function googleOrRetryBanner(){
  if(provider && provider.web && !GD.signedIn) return googleBanner();
  UI.banner(esc(status.text), [["Reintentar", ()=>connectSource(true), true]]);
}
/* A show received from another app: on Android «Compartir → Jinglera» (the service worker keeps the file and opens
   ./?shared=1) or, with the app installed on a computer, «Abrir con → Jinglera» (file handler, launchQueue) */
const inboxFiles=[]; let inboxReady=false;
if("launchQueue" in window) try{ window.launchQueue.setConsumer(async params=>{
  for(const h of (params && params.files)||[]){ try{ inboxFiles.push(await h.getFile()); }catch(e){} }
  if(inboxReady) openInbox(); }); }catch(e){}
async function takeSharedInbox(){
  if(!/[?&]shared=1\b/.test(location.search)) return;
  try{ history.replaceState(null, "", location.pathname); }catch(e){}
  if(!window.caches) return;
  try{ const c=await caches.open("jg-inbox");
    for(const r of await c.keys()){ const res=await c.match(r); if(res){ const b=await res.blob(); let name="show.zip"; try{ name=decodeURIComponent(res.headers.get("x-name")||name); }catch(e){}
      inboxFiles.push(new File([b], name.slice(0,200), { type:b.type||"application/zip" })); } await c.delete(r); }
  }catch(e){ console.warn("inbox", e); }
}
function openInbox(){ const fs=inboxFiles.splice(0); if(!fs.length) return false;
  whenIdle(async()=>{ for(const f of fs) await openCopyFile(f); }); return true; }
/* In local mode there is no folder to check: if the audio is stored on this device, the tile is not missing */
async function clearStaleMissing(){
  const have = new Set((await IDB.keys("blobs"))||[]); let n=0;
  for(const a of S.audios) if(a.missing && a.blobKey && have.has(a.blobKey)){ a.missing=false; n++; }
  if(n){ persistLocal(); render(); }
}
const isAllEmpty = () => !S.audios.length;
function maybeWelcome(){ if(isAllEmpty() && !receiveId && !linkToken) showWelcome(); }
function showWelcome(manual){ if(!manual && needModeChoice()) return modeSheet(); if(manual) addSheet(PV()[cur]); else showStartSheet(); }
/* Welcome, step 1: the show (create one with its name, or open one). Step 2 is adding its jingles (addSheet with start) */
function showStartSheet(){
  if(document.getElementById("startsheet")) return;
  // the show made automatically on a first start (one, empty) is reused instead of leaving an empty «Mi show» behind
  const placeholder = () => { const x=openShow(); return x && S.shows.length===1 && x.pages.length===1 && !x.pages[0].tiles.length ? x : null; };
  const others = S.shows.filter(x=>x.pages.some(p=>p.tiles.length));
  openSheet((sh, close)=>{
    sh.id="startsheet";
    sh.innerHTML=`<div class="sh-h"><h2>Bienvenido a Jinglera</h2></div><div class="sh-b">
      <p class="note" style="font-size:14px;color:var(--fg);margin:0">Un show es tu botonera para un programa o un DJ: sus paneles con sus jingles. Puedes tener varios; tus audios están en la Fonoteca, común a todos.</p>
      <div class="ws-new"><label for="ws-name"><b>Crea tu show</b></label><input type="text" id="ws-name" maxlength="80" placeholder="Por ejemplo: La mañana"><button class="btn pri" id="ws-create">Crear el show</button></div>
      ${others.length?'<p class="note" style="margin:4px 0 0">…o abre uno de tus shows:</p><div class="pagelist" id="ws-l"></div>':''}
      <button class="wcard" id="ws-file"><i>${ICON.wfile}</i><b>Abrir un show que te han pasado</b><span>Un archivo de show o una copia de Jinglera (.zip).</span></button>
      <div class="inst-slot"></div>
    </div><div class="sh-f"><span style="flex:1"></span><button class="btn" id="ws-x">Ahora no</button></div>`;
    const inp=$("#ws-name",sh), ph=placeholder();
    if(ph && ph.name!==tr("Mi show")) inp.value=ph.name;
    const create=()=>{ const nm=inp.value.trim() || tr("Mi show"); let x=placeholder();
      if(x){ x.name=nm; x.updatedAt=Date.now(); }
      else { checkpoint(tr("Nuevo show «{1}»", nm)); x=newShow(nm); S.shows.push(x); }
      touch(); close(); openShowById(x.id, true); addSheet(PV()[0], { start:true }); };
    $("#ws-create",sh).onclick=create; inp.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); create(); } };
    const l=$("#ws-l",sh);
    if(l) for(const x of others.slice(0,6)){ const r=document.createElement("div"); r.className="pl-row";
      r.innerHTML='<span class="t" data-notr></span><span class="s" data-notr></span><button class="btn pri">Abrir</button>';
      r.querySelector(".t").textContent=x.name; r.querySelector(".s").textContent=tr("{1} panel(es)", x.pages.length);
      r.querySelector("button").onclick=()=>{ close(); openShowById(x.id); }; l.appendChild(r); }
    fillInstallSlots();
    $("#ws-file",sh).onclick=async()=>{ const f=await pickCopyFile(tr("Abrir un show (.zip)")); if(f){ close(); openCopyFile(f); } };
    $("#ws-x",sh).onclick=close;
    if(!matchMedia("(pointer:coarse)").matches) setTimeout(()=>inp.focus(), 50);
  }, "small");
}
const needModeChoice = () => GDRIVE_OK && !DEV.mode;
function whenIdle(fn){ const w=()=>{ if(document.querySelector(".scrim")) return setTimeout(w, 400); fn(); }; setTimeout(w, 300); }
/* First time on the web: cloud or only this device? */
function modeSheet(){
  if(document.getElementById("modesheet")) return;
  openSheet((sh, close)=>{
    sh.id="modesheet";
    sh.innerHTML=`<div class="sh-h"><h2>Bienvenido a Jinglera</h2></div><div class="sh-b"><div class="trust"><b>Tus audios son solo tuyos.</b> Jinglera no los guarda en ningún servidor propio: se quedan en tu Google Drive o en este dispositivo, y solo se comparten si tú lo decides.</div><p class="note" style="font-size:14px;margin:0">¿Dónde quieres guardar tus jingles?</p>
      <button class="wcard pri" id="md-cloud" data-google><i>${ICON.wdrive}</i><b>En tu Google Drive</b><span>Recomendado. Tus paneles, ajustes y audios, al día en todos tus dispositivos.</span></button>
      <button class="wcard" id="md-local"><i>${ICON.wfile}</i><b>En este navegador</b><span>Sin cuenta, sin archivos a la vista. Puedes pasarte a Google Drive cuando quieras desde el indicador de arriba («Almacenamiento y sesión»).</span></button><div class="inst-slot"></div><p class="note legal" style="margin:0;font-size:12px"><a href="https://jinglera.com/acerca.html" target="_blank" rel="noopener">Qué es Jinglera</a> · <a href="https://jinglera.com/privacidad.html" target="_blank" rel="noopener">Privacidad</a> · <a href="https://jinglera.com/condiciones.html" target="_blank" rel="noopener">Condiciones del servicio</a></p></div>`;
    $("#md-cloud",sh).onclick=async()=>{ close(); DEV.mode="cloud"; persistDev();
      const ok=await connectGoogle();
      if(!ok || !GD.signedIn){ DEV.mode=""; persistDev(); return modeSheet(); }
      whenIdle(maybeWelcome); };
    fillInstallSlots();
    $("#md-local",sh).onclick=()=>{ close(); DEV.mode="local"; DEV.gStore=false; persistDev(); maybeWelcome(); };
  }, "small");
}
let addOpen=false;
/* dest: a panel (audio goes into its free slots) or "lib" (goes to the Library) */
function addSheet(dest, opts={}){
  if(addOpen) return;
  if(dest!=="lib" && !dest && !PV()[cur]){ return newShowDlg(); }
  const toLib = dest==="lib", page = toLib ? null : (dest||PV()[cur]);
  const canDir = "webkitdirectory" in document.createElement("input");
  addOpen=true;
  openSheet((sh, close)=>{
    let closed=false; const cl=()=>{ if(!closed){ closed=true; close(); } };
    sh._onClose=()=>{ closed=true; addOpen=false; };
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b">
      <button class="wcard pri" id="ad-dev"><i>${ICON.wfile}</i><b>Añadir desde este dispositivo</b><span>Audios de este ordenador o móvil.</span></button>
      ${canDir?'<button class="linkbtn" id="ad-dir">…o una carpeta entera de este dispositivo</button>':''}
      ${GDRIVE_OK?`<button class="wcard" id="ad-gd" data-google><i>${ICON.wdrive}</i><b>Añadir desde Google Drive</b><span>Audios o carpetas de tu Drive.</span></button>`:''}
      ${opts.start?`<button class="wcard" id="ad-sfx"><i>${ICON.wlib}</i><b>Empezar con efectos de sonido gratis</b><span>20 efectos de uso libre (aplausos, redoble, silbato, señal horaria…) en un panel listo para usar.</span></button>`:''}
      <p class="note" id="ad-where" style="margin:0" data-notr></p>
    </div><div class="sh-f">${opts.start?'<button class="btn" id="ad-back">‹ Atrás</button>':''}<span style="flex:1"></span><button class="btn" id="ad-x">${opts.start?'Ahora no':'Cerrar'}</button></div>`;
    $("h2",sh).textContent = opts.start && openShow() ? tr("Añade jingles a «{1}»", openShow().name) : tr("Añadir jingles");
    $("#ad-where",sh).textContent = (toLib ? tr("Se cargan a la Fonoteca.") : tr("Se cargan a la Fonoteca y ocupan los huecos libres de «{1}».", page.name))+" "+tr("Si eliges una carpeta con subcarpetas, después te propongo un panel por cada una.")+" "+tr("También puedes arrastrar audios desde el ordenador a la Fonoteca o a una casilla.");
    const go = fs => { if(!fs || !fs.length) return; cl(); addAudioFiles(toLib ? "lib" : page, fs).then(()=>opts.after && opts.after()); };
    $("#ad-dev",sh).onclick=()=>pickFiles(true).then(go);
    const dd=$("#ad-dir",sh); if(dd) dd.onclick=()=>pickFolderFiles().then(go);
    const gd=$("#ad-gd",sh); if(gd) gd.onclick=async()=>go(await fromGoogleDrive(cl));
    const bk=$("#ad-back",sh); if(bk) bk.onclick=()=>{ cl(); showStartSheet(); };
    $("#ad-x",sh).onclick=cl;
    const sx=$("#ad-sfx",sh); if(sx) sx.onclick=()=>{ cl(); loadSfxPack(); };
  }, "small");
}
function pickFolderFiles(){
  const done=pickHint(tr("Cargar una carpeta de audios a la Fonoteca"));
  return new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.webkitdirectory=true; i.multiple=true; i.onchange=()=>{ done(); res([...i.files]); }; i.addEventListener("cancel", ()=>{ done(); res([]); }); i.click(); });
}
/* Adds the audio to the destination and, if it came from subfolders, offers one panel per subfolder */
async function addAudioFiles(dest, files, startPos){
  const audio=[...files].filter(f=>isAudioName(f.name) || /^audio\//.test(f.type));
  if(!audio.length){ toast("No he encontrado archivos de audio", true); return; }
  // the folders they came in (a folder picked or dropped) become Fonoteca folders
  for(const f of audio) if(f._dir==null){ const parts=(f.webkitRelativePath||f._path||"").split("/"); parts.pop(); f._dir=parts.join("/"); }
  for(const f of audio) if(f._sub==null){ const parts=(f.webkitRelativePath||"").split("/"); f._sub = parts.length>=3 ? parts[parts.length-2] : ""; }
  const page = dest==="lib" ? null : dest;
  const wasEmpty = !!page && !page.tiles.length;
  const added = (dest==="lib" ? await addToLibrary(audio) : await addFiles(page, audio, startPos)) || [];
  setTimeout(maybeOfferInstall, 3000);
  setTimeout(maybeOfferMp3, 5000);
  const subs=[...new Set(added.map(x=>x.sub).filter(Boolean))];
  if(!subs.length) return;
  const ok = await confirmDlg(subs.length===1 ? tr("¿Crear el panel «{1}»?", subs[0]) : tr("¿Crear {1} paneles?", subs.length),
    tr("Los audios ya están en {1}. Venían de subcarpetas ({2}): ¿quieres un panel con los audios de cada una?", page ? "«"+page.name+"»" : tr("la Fonoteca"), subs.join(", ")),
    subs.length===1 ? "Crear el panel" : tr("Crear {1} paneles", subs.length), "No, dejarlo así");
  if(ok) await splitIntoPanels(added, page, wasEmpty);
}
async function splitIntoPanels(added, from, wasEmpty){
  const groups=new Map(); for(const x of added) if(x.sub){ if(!groups.has(x.sub)) groups.set(x.sub,[]); groups.get(x.sub).push(x.a); }
  const rootLeft = added.some(x=>!x.sub);
  const h0=hist.length; checkpoint("Crear un panel por subcarpeta");
  let firstPage=null;
  for(const [sub, as] of groups){
    let page;
    if(!firstPage && from && wasEmpty && !rootLeft){ page=from; await renamePage(page, sub); }   // the initially empty panel takes the name of the first one
    else { page=S.pages.find(x=>x.name===sub); if(!page){ await addPage(sub); page=S.pages[S.pages.length-1]; } }
    firstPage = firstPage || page;
    for(const a of as){
      if(from && from!==page) removeAudioFromPage(a.id, from);
      if(!page.tiles.some(t=>t.audio===a.id)) placeInPanel(a, page);
    }
  }
  if(from && wasEmpty) [...from.tiles].sort((a,b)=>a.pos-b.pos).forEach((t,i)=>{ t.pos=i; });
  hist.splice(h0+1); updateUndoBtn();   // a single undo step
  cur=Math.max(0, PV().indexOf(firstPage)); touch(); render(true); preloadAround();
  toast(tr("{1} panel(es) creados a partir de las subcarpetas", groups.size), false, { label:"Deshacer", fn:undo });
}
/* ---------- start over ---------- */
async function emptyPanels(){
  const n=S.pages.reduce((a,p)=>a+p.tiles.length,0);
  if(!n){ toast("Los paneles ya están vacíos"); return; }
  if(!await confirmDlg("Vaciar los paneles", tr("Se vacían las {1} casillas de los paneles. Los audios siguen en la Fonoteca.", n), "Vaciar", "Cancelar")) return;
  checkpoint("Vaciar los paneles");
  S.pages.forEach(p=>{ p.tiles=[]; });
  Audio_.stopAll(5); touch(); render();
  toast("Paneles vaciados: los jingles están en la Fonoteca", false, { label:"Deshacer", fn:undo });
}
async function emptyEverything(){
  const n=S.audios.length;
  if(!n){ toast("No hay nada que vaciar"); return; }
  if(!await confirmDlg("Vaciar paneles y Fonoteca", tr("Se eliminan de Jinglera {1} audio(s), con sus casillas. Sus archivos irán a la papelera en unos segundos (se pueden recuperar). Puedes deshacerlo.", n), "Eliminar todo", "Cancelar")) return;
  checkpoint("Vaciar paneles y Fonoteca");
  Audio_.stopAll(5);
  for(const a of [...S.audios]) deleteAudio(a.id);
  touch(); render(); maybeWelcome();
  toast("Paneles y Fonoteca vaciados", false, { label:"Deshacer", fn:undo });
}
async function importBundleIfAny(){
  // Copy with audio: starts with what it contains and, if it can, syncs afterwards with its origin (Drive or folder)
  const el=document.getElementById("jg-bundle"); if(!el) return false;
  let b; try{ b=JSON.parse(el.textContent); }catch(e){ return false; }
  const done = await IDB.get("kv","bundle");
  if(done===b.id) return false;
  const st = normalizeState(b.state);
  const have = new Set((await IDB.keys("blobs"))||[]);
  for(const [k,v] of Object.entries(b.blobs||{})){ if(!have.has(k)) await IDB.set("blobs", k, new Blob([b64ToBytes(v.b64)], { type:mimeFor(v.name) })); }
  let useBundle = true;
  if(S && S.pages.some(p=>p.tiles.length) && layoutSig(S)!==layoutSig(st) && (S.updatedAt||0)>(st.updatedAt||0)){
    useBundle = await confirmDlg("¿Qué disposición quieres usar?",
      "Este archivo trae la disposición del "+new Date(st.updatedAt||0).toLocaleString(LANG)+", pero este navegador tiene una más reciente, del "+new Date(S.updatedAt||0).toLocaleString(LANG)+". Los audios del archivo se cargan igualmente.",
      "Usar la del archivo", "Usar la de este navegador");
  }
  if(useBundle){ await backupLocal("Antes de cargar una copia con audios"); S = st; persistLocal(); }
  await IDB.set("kv","bundle",b.id);
  return true;
}
async function boot(){
  try{ const d=await IDB.get("kv","device"); if(d) DEV=Object.assign({...DEVICE_DEFAULTS}, d); }catch(e){}
  try{ cloudBase=await IDB.get("kv","cloudBase")||null; }catch(e){}
  if(DEV.gFonoId){ if(!DEV.gLibraryId) DEV.gLibraryId=DEV.gFonoId; delete DEV.gFonoId; }   // stored as «gFonoId» before 0.35
  if(!DEV.mode && DEV.gStore) DEV.mode="cloud";
  if(!DEV.mode && DEV.source==="folder") DEV.mode="local";
  setupI18n(detectLang(DEV.lang)); startI18n();
  // Google's scripts only for people who use Google Drive; others load them when they reach for a Google option
  if(GDRIVE_OK && (DEV.mode==="cloud" || DEV.gStore)) GD.prepare().catch(()=>{});
  if(GDRIVE_OK) ["pointerover","pointerdown","focusin"].forEach(ev=>document.addEventListener(ev, e=>{ if(e.target.closest && e.target.closest("[data-google]")) GD.prepare().catch(()=>{}); }, true));
  if(DEV.source==="script"){ DEV.source="auto"; delete DEV.scriptUrl; delete DEV.scriptKey; persistDev(); }
  try{ if(localStorage.getItem("jinglera-disconnected")==="1"){ localStorage.removeItem("jinglera-disconnected"); DEV.source="local"; persistDev(); } }catch(e){}
  let st=null; try{ st=await IDB.get("kv","state"); }catch(e){}
  S = st ? normalizeState(st) : newState();
  const fromBundle = await importBundleIfAny();
  ensureOpenShow();
  cur = clamp(DEV.lastPage||0, 0, PV().length-1);
  applySettings();
  UI.mount();
  render();
  preloadAround();
  if(fromBundle) toast("Jingles cargados desde el archivo");
  askPersist();   // so the browser does not evict the app's copy and the audio when the disk runs short
  if(await startupVersion()) return;   // only when a stuck copy is repaired (the page loads again); updates wait for the user
  if(DEV.lastVer!==APP_VERSION){ if(DEV.lastVer) setTimeout(()=>toast(tr("Jinglera se ha actualizado a la versión {1}.", APP_VERSION)), 1500); DEV.lastVer=APP_VERSION; persistDev(); }
  const gotLink=takeReceiveLink();   // a show someone sent: it goes before the welcome
  await connectSource(false);
  if(IDB.stuck){ UI.banner(esc(tr("Este navegador no deja usar la memoria de la app. Cierra las demás pestañas o ventanas de Jinglera y vuelve a cargar.")), [["Volver a cargar", ()=>location.reload(), true]]); return; }
  await takeSharedInbox(); inboxReady=true;
  if(gotLink) receiveSheet();
  else if(needModeChoice()) modeSheet(); else if(!openInbox()) maybeWelcome();
  rcvDot(); setTimeout(()=>checkInbox(true), 2000);
  setTimeout(maybeOfferInstall, 4000);
  setTimeout(maybeAskSupport, 90000);
  setTimeout(maybeOfferMp3, 45000);
  setTimeout(autoDedupe, 6000);
}
window.addEventListener("beforeunload", e=>{ if(dirty && provider && provider.writePanel){ e.preventDefault(); e.returnValue=""; } });
window.addEventListener("pagehide", ()=>Audio_.onShown(false));
window.addEventListener("pageshow", e=>{ if(e.persisted) Audio_.onShown(true); });
document.addEventListener("visibilitychange", ()=>{
  Audio_.onShown(document.visibilityState==="visible");
  if(document.visibilityState==="hidden" && dirty && set().autosave) saveRemote();
  if(document.visibilityState==="visible" && PWA_OK && navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r=>r && r.update()).catch(()=>{});
  if(document.visibilityState==="visible"){ GD.fresh(); setTimeout(()=>checkInbox(), 1500); if(provider && provider.web && !GD.signedIn) onGoogleExpired(true); else if(provider && provider.web && (netDown || status.state==="err")) reconnectQuiet(); else softSync(true); }
});
/* With Google Drive: checks every 15 s (and when changing panel or returning to the app) whether another device has saved changes, and fetches them */
let polling=false, lastPoll=0;
async function softSync(force){
  if(polling || !provider || !provider.web || !provider.stamp || !GD.signedIn) return;
  if(document.visibilityState!=="visible" || dirty || saving || document.querySelector(".scrim,.ghost,.menu")) return;
  if(!force && Date.now()-lastPoll<4000) return;
  polling=true; lastPoll=Date.now();
  try{
    const st=await provider.stamp();
    if(st && provider.lastStamp && st!==provider.lastStamp && !dirty && !saving){
      // a new save in the cloud is not news by itself (it can be this account's own save, or one that changed nothing):
      // say something only when the content here really changed
      const before=JSON.stringify(stateSigs(S));
      await syncNow();
      if(status.state==="ok" && !syncNow.openChanged && JSON.stringify(stateSigs(S))!==before) toast(tr("Cambios traídos de {1}", whereName()));
    }
    else if(st && !provider.lastStamp) provider.lastStamp=st;
  }catch(e){ if(e && e.auth) onGoogleExpired(); }
  finally{ polling=false; }
}
/* A tick much later than 15 s means the computer was asleep. Its window often stays «visible» all along, so there is no
   return to the app to notice: the session is renewed now, without the waits that failures during sleep piled up */
let lastTick=Date.now();
setInterval(()=>{
  const now=Date.now(), woke=now-lastTick>60000; lastTick=now;
  if(woke){ GD.fresh(); netWait=15000; if(provider && provider.web && !GD.signedIn){ onGoogleExpired(true); return; } }
  if(provider && provider.web && GD.signedIn && (netDown || status.state==="err") && navigator.onLine && document.visibilityState==="visible" && Date.now()-netTry>=netWait) reconnectQuiet();
  else if(provider && provider.web && !GD.signedIn && DEV.srv && navigator.onLine && document.visibilityState==="visible") onGoogleExpired();
  else softSync();
}, 15000);
window.addEventListener("online", ()=>{ netWait=15000; GD.fresh(); setTimeout(reconnectQuiet, 1500); });
window.addEventListener("offline", ()=>{ if(provider && provider.web && !saving) offlineBanner(); });
window.addEventListener("hashchange", ()=>{ if(takeReceiveLink()) whenIdle(receiveSheet); });
boot();
