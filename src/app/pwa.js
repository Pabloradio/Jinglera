/* ------------------------- free sound-effects pack ------------------------- */
/* Original sounds synthesized for Jinglera (CC0), served next to the app: assets/sfx/pack.json + one MP3 per effect */
const SFX_BASE = IN_FRAME || !/^https?:$/.test(location.protocol) ? "https://jinglera.com/assets/sfx/" : new URL("assets/sfx/", location.href).href;
async function loadSfxPack(){
  const had=S.pages.find(p=>p.tiles.some(t=>t.pack==="sfx1"));
  if(had){ if(PV().includes(had)) goPage(PV().indexOf(had)); toast(tr("Ya tienes los efectos en el panel «{1}».", had.name)); return; }
  let pack; const files=[];
  try{
    showProgress(tr("Descargando los efectos de sonido…"), 0);
    pack=await (await fetch(SFX_BASE+"pack.json", { cache:"no-cache" })).json();
    for(let i=0;i<pack.items.length;i++){
      const it=pack.items[i]; const r=await fetch(SFX_BASE+it.file); if(!r.ok) throw new Error("HTTP "+r.status);
      const name=((it.names||{})[LANG]||it.names.en||it.id).replace(/[\\/:*?"<>|]/g,"-");
      const f=new File([await r.blob()], name+".mp3", { type:"audio/mpeg" }); f._sfx=it; files.push(f);
      showProgress(tr("Descargando los efectos de sonido…"), (i+1)/pack.items.length);
    }
  }catch(e){ hideProgress(); toast(tr("No se pudieron descargar los efectos: {1}", errMsg(e)), true); return; }
  hideProgress();
  const title=(pack.names||{})[LANG]||(pack.names||{}).en||"Efectos";
  let page=PV()[cur];
  if(!(isAllEmpty() && !page.tiles.length)){ await addPage(title); page=S.pages[S.pages.length-1]; }
  else await renamePage(page, title);
  if(!page.rows){ page.rows=4; page.cols=5; }
  const added=(await addFiles(page, files)) || [];
  for(const {a, dup} of added){ if(dup) continue; const f=files.find(x=>stripExt(x.name)===a.name); if(f){ a.color=f._sfx.color; a.pack="sfx1"; } }
  cur=Math.max(0, PV().indexOf(page)); touch(); render(true);
  toast(tr("{1} efectos de sonido añadidos al panel «{2}». Son de uso libre, también para emitir.", added.length, page.name));
}

/* ------------------------------ support (Ko-fi) ------------------------------ */
const DONATE_URL = "https://ko-fi.com/jinglera";
function openDonate(){ const a=document.createElement("a"); a.href=DONATE_URL; a.target="_blank"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); }
/* A gentle reminder: after two weeks of use, at most every four months, never while audio plays */
function maybeAskSupport(){
  if(isAllEmpty()) return;
  if(!DEV.firstUse){ DEV.firstUse=Date.now(); persistDev(); return; }
  if(Date.now()-DEV.firstUse < 14*86400000 || (DEV.supportAskAt && Date.now()-DEV.supportAskAt < 120*86400000)) return;
  whenQuiet(()=>{ DEV.supportAskAt=Date.now(); persistDev();
    UI.banner(esc(tr("¿Te está siendo útil Jinglera? Es gratis para uso personal y sin publicidad. Si quieres, puedes apoyarla invitándome a un café.")),
      [[tr("Apoyar ♥"), ()=>{ UI.banner(null); openDonate(); }, true], [tr("Ahora no"), ()=>UI.banner(null)]]); });
}

/* ------------------------- installable app (PWA) ------------------------- */
/* Only on the published web: the browser offers «Install»; a service worker (sw.js) keeps the app offline
   and fetches new versions in the background. Switching to a new version never happens while audio plays. */
const PWA_OK = !IN_FRAME && "serviceWorker" in navigator && (location.protocol==="https:" || location.hostname==="localhost");
const isStandalone = () => { try{ return ["standalone","fullscreen","minimal-ui","window-controls-overlay"].some(m=>matchMedia("(display-mode: "+m+")").matches) || navigator.standalone===true; }catch(e){ return false; } };
let installPrompt=null, installOffered=false, updating=false;
/* Waits until nothing plays, no dialog is open and no other notice is shown */
function whenQuiet(fn){
  const w=()=>{ const slot=document.getElementById("bannerslot");
    if(!S || Audio_.anyPlaying() || document.querySelector(".scrim") || (slot && slot.firstChild)) return setTimeout(w, 5000);
    fn(); };
  w();
}
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installPrompt=e; updateInstallBtn(); maybeOfferInstall(); });
window.addEventListener("appinstalled", ()=>{ installPrompt=null; DEV.appInstalled=true; persistDev(); updateInstallBtn(); toast(tr("Jinglera está instalada: la tienes con su icono y se abre en su propia ventana.")); });
/* Safari (iPhone, iPad, Mac) has no install prompt: the app explains the two taps instead */
function safariInstallHelp(){
  if(!PWA_OK || isStandalone()) return "";
  const ua=navigator.userAgent, touch=navigator.maxTouchPoints>1;
  if(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return tr("Para instalar Jinglera en este dispositivo: toca el botón Compartir (el cuadrado con la flecha hacia arriba) y elige «Añadir a pantalla de inicio».");
  if(/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return tr("Para instalar Jinglera en este Mac: en el menú Archivo de Safari, elige «Añadir al Dock».");
  return "";
}
function maybeOfferInstall(){
  const help=!installPrompt && safariInstallHelp();
  if(help && !installOffered && !isAllEmpty() && !(DEV.installAskAt && Date.now()-DEV.installAskAt < 30*86400000)){
    installOffered=true;
    whenQuiet(()=>UI.banner(esc(help), [[tr("Entendido"), ()=>{ DEV.installAskAt=Date.now(); persistDev(); UI.banner(null); }, true]]));
    return;
  }
  if(!installPrompt || installOffered || isStandalone() || isAllEmpty() || (DEV.installAskAt && Date.now()-DEV.installAskAt < 30*86400000)) return;
  installOffered=true;
  whenQuiet(()=>{ if(!installPrompt) return;
    UI.banner(esc(tr("Instala Jinglera en este dispositivo: tendrá su icono, se abrirá en su propia ventana y funcionará sin conexión.")),
      [[tr("Instalar"), installApp, true], [tr("Ahora no"), ()=>{ DEV.installAskAt=Date.now(); persistDev(); UI.banner(null); }]]); });
}
/* «Install Jinglera»: the browser's own prompt when there is one; if not, how to do it in this browser */
/* Offered only when it can be done: Chrome/Edge give their prompt only if the app is not installed (and installing is allowed);
   Safari and Firefox give none, so there the steps are shown (they cannot tell whether it is installed) */
const canOfferInstall = () => PWA_OK && !isStandalone() && !DEV.appInstalled && (!!installPrompt || !!safariInstallHelp() || /Firefox/.test(navigator.userAgent) && /Android/.test(navigator.userAgent));
/* Already installed on this device (asked to the browser where it can tell) */
if(PWA_OK && navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(a=>{ if(a && a.length && !DEV.appInstalled){ DEV.appInstalled=true; persistDev(); updateInstallBtn(); } }).catch(()=>{});
/* The install cards of the start screens appear as soon as the browser offers installing (that can come a few seconds later) */
function fillInstallSlots(){
  document.querySelectorAll(".inst-slot").forEach(sl=>{
    if(!canOfferInstall()){ sl.innerHTML=""; return; }
    if(sl.firstChild) return;
    sl.innerHTML=`<button class="wcard" data-nofs><i>${ICON.install}</i><b>Instalar Jinglera en este dispositivo</b><span>Con su icono, en su propia ventana y sin conexión.</span></button>`;
    sl.firstChild.onclick=()=>installEntry(); });
}
function installHelpText(){
  const ua=navigator.userAgent;
  return safariInstallHelp()
    || (/Android/.test(ua) ? tr("En Chrome: menú ⋮ → «Instalar aplicación» (o «Añadir a pantalla de inicio»).")
    : /Firefox/.test(ua) ? tr("Firefox no instala apps web en el ordenador: abre jinglera.com con Chrome o Edge para instalarla.")
    : tr("En Chrome o Edge: el icono de instalar a la derecha de la barra de direcciones, o el menú ⋮ → «Instalar Jinglera…»."));
}
function installEntry(){
  if(installPrompt) return installApp();
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Instalar Jinglera</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p><p class="note" style="margin:0">Así tiene su icono, se abre en su propia ventana y funciona sin conexión.</p></div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="in-ok">Entendido</button></div>`;
    $(".note",sh).textContent=installHelpText(); $("#in-ok",sh).onclick=close;
  }, "small");
}
async function installApp(){
  UI.banner(null); if(!installPrompt) return;
  installPrompt.prompt();
  let r=null; try{ r=await installPrompt.userChoice; }catch(e){}
  installPrompt=null; updateInstallBtn();
  if(!r || r.outcome!=="accepted"){ DEV.installAskAt=Date.now(); persistDev(); }
}
/* Asks the server for a new version: false at once if there is none; if there is, waits for it to download (up to «dl» ms).
   updateFailed: the last new version found could not be installed (the browser tries again at the next check);
   updateUnreachable: jinglera.com could not be asked at all (no network, or a network that blocks it, as some company ones do) */
let updateFailed=false, updateUnreachable=false;
function waitNewVersion(reg, check, dl){
  updateFailed=false; updateUnreachable=false;
  return new Promise(res=>{
    if(reg.waiting) return res(true);
    let t=setTimeout(()=>res(false), check);
    const watch=w=>{ if(!w) return; clearTimeout(t); t=setTimeout(()=>res(!!reg.waiting), dl);
      w.addEventListener("statechange", ()=>{ if(w.state==="installed"){ clearTimeout(t); res(true); } else if(w.state==="redundant"){ clearTimeout(t); updateFailed=true; res(false); } }); };
    reg.addEventListener("updatefound", ()=>watch(reg.installing));
    reg.update().then(()=>{ if(reg.installing) watch(reg.installing); else if(reg.waiting){ clearTimeout(t); res(true); } else { clearTimeout(t); res(false); } }).catch(()=>{ clearTimeout(t); updateUnreachable=true; res(false); });
  });
}
/* Updates are optional (0.51): a new version is downloaded in the background into its own copy («jinglera-VERSION»)
   and kept next to the one in use. The app says so without interrupting (a notice, a dot on the logo, an item in its
   menu) and changes only when the user taps «Actualizar». Which copy opens is written in «jg-meta»/«current»
   (read by the service worker): always the version that ran last, so closing and opening the app never changes it */
const verNum = v => { const m=/(\d+)\.(\d+)\.(\d+)/.exec(String(v||"")); return m ? (+m[1])*1e6+(+m[2])*1e3+(+m[3]) : 0; };
async function setRunningVersion(v){ try{ await (await caches.open("jg-meta")).put("current", new Response(v)); }catch(e){} }
/* The newest version whose copy is complete and newer than this one, or "" */
async function pendingVersion(){
  try{
    let best="";
    for(const k of await caches.keys()){
      const m=/^jinglera-(\d+\.\d+\.\d+)$/.exec(k); if(!m || verNum(m[1])<=verNum(APP_VERSION) || verNum(m[1])<=verNum(best)) continue;
      if(await (await caches.open(k)).match("jg-complete")) best=m[1];
    }
    return best;
  }catch(e){ return ""; }
}
/* At start-up: remember that this version is the one in use, forget older copies, repair a stuck copy (see
   repairMismatch) and offer a version that is already downloaded. Nothing is installed without the user */
async function startupVersion(){
  if(!PWA_OK || !navigator.serviceWorker) return false;
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    if(reg && navigator.serviceWorker.controller && await repairMismatch(reg)) return true;
    await setRunningVersion(APP_VERSION);
    for(const k of await caches.keys()){ const m=/^jinglera-(\d+\.\d+\.\d+)$/.exec(k); if(m && verNum(m[1])<verNum(APP_VERSION)) await caches.delete(k); }
    const v=await pendingVersion(); if(v) offerUpdate(v);
  }catch(e){}
  return false;
}
/* Another device saved with a newer Jinglera: this one saves nothing over it (it could drop what the newer one wrote)
   until the user updates; the jingles keep sounding. The notice offers «Actualizar» */
let forcedUpdate=false;
async function newerElsewhere(savedBy){
  if(verNum(savedBy) <= verNum(APP_VERSION)) return false;
  if(!forcedUpdate){ forcedUpdate=true;
    UI.banner(esc(tr("Otro dispositivo usa una versión más nueva de Jinglera. Hasta que actualices esta, no guarda nada en {1}; tus jingles siguen sonando.", whereName())), [[tr("Actualizar"), updateNow, true]]);
  }
  return true;
}
/* Looks for a new version now and downloads it. «install»: switch to it as soon as it is ready (the user asked to update);
   otherwise only offer it */
async function findUpdate(install){
  if(!navigator.onLine){ toast(tr("No hay conexión a internet."), true); return; }
  let reg=null; try{ reg=PWA_OK && navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); }catch(e){}
  if(!reg){ if(install) location.reload(); else toast(tr("Tienes la versión {1}. Las versiones nuevas llegan al volver a cargar la página.", APP_VERSION)); return; }
  if(await repairMismatch(reg)) return;
  let v=await pendingVersion();
  if(!v){
    showProgress(tr("Buscando una versión nueva…"));
    try{ await waitNewVersion(reg, 10000, 60000); v=await pendingVersion(); } finally { hideProgress(); }
  }
  if(v){ if(install) applyUpdate(); else { offerUpdate(v); toast(tr("Hay una versión nueva de Jinglera ({1}).", v), false, { label:tr("Actualizar"), fn:applyUpdate }); } }
  else if(updateUnreachable) toast(tr("No se ha podido conectar con jinglera.com para buscar versiones nuevas. Si estás en una red de empresa, puede que la bloquee."), true);
  else if(updateFailed) toast(tr("Hay una versión nueva, pero no se ha podido descargar. Inténtalo de nuevo en unos minutos."), true);
  else toast(tr("Tienes la última versión ({1}).", APP_VERSION));
}
/* «Comprobar actualizaciones»: says whether there is a new version and offers it; it does not install it on its own */
function checkUpdates(){ return findUpdate(false); }
function updateNow(){ return findUpdate(true); }
/* Whether jinglera.com answers with Jinglera's own service worker (not an error, a block page or nothing) within 8 s */
async function siteReachable(){
  if(!navigator.onLine) return false;
  const ac=new AbortController(), t=setTimeout(()=>ac.abort(), 8000);
  try{ const r=await fetch("sw.js", { cache:"no-store", signal:ac.signal }); return r.ok && !r.redirected && (await r.text()).includes("Jinglera service worker"); }
  catch(e){ return false; } finally{ clearTimeout(t); }
}
/* The installed copy of the app is a different version from its service worker: up to 0.35.2 GitHub's CDN could hand
   the service worker an older page while it installed, and the device stayed on that page with no update ever found.
   Repair: forget the installed copy and load the app again from the network (at most once every 10 minutes) */
async function repairMismatch(reg){
  try{
    const ks=(await caches.keys()).filter(k=>k.startsWith("jinglera-"));
    if(!ks.length || ks.includes("jinglera-"+APP_VERSION)) return false;
    const last=+(sessionStorage.getItem("jg-repairAt")||0); if(Date.now()-last<600000) return false;
    // Only if jinglera.com answers right now with Jinglera's own files: without the network (or on a network that blocks
    // the site) the copy in use, even if it is not the expected one, is what keeps the app working
    if(!await siteReachable()) return false;
    sessionStorage.setItem("jg-repairAt", String(Date.now()));
    try{ if(dirty) await saveRemote(); }catch(e){}
    showProgress(tr("Actualizando Jinglera a la versión nueva…")); updating=true;
    await Promise.all(ks.map(k=>caches.delete(k))); await reg.unregister();
    location.reload(); return true;
  }catch(e){ return false; }
}
/* A new version is ready: a dot on the logo, «Actualizar a la versión nueva» at the top of its menu and one notice that
   does not wait for other notices. Nothing changes until the user taps one of them */
let updVer="";
function offerUpdate(v){
  const first=!updVer; updVer=v;
  const b=document.querySelector("#morebtn"); if(b) b.classList.add("upd");
  if(first) toast(tr("Hay una versión nueva de Jinglera."), false, { label:tr("Actualizar"), fn:applyUpdate });
}
async function applyUpdate(){
  const v=await pendingVersion(); if(!v){ updateNow(); return; }
  updating=true; showProgress(tr("Actualizando Jinglera a la versión nueva…"));
  try{ if(dirty) await saveRemote(); }catch(e){}
  await setRunningVersion(v);
  location.reload();
}
if(PWA_OK){
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(updating) location.reload(); });
  window.addEventListener("load", ()=>{
    navigator.serviceWorker.register("sw.js").then(reg=>{
      const seen=()=>pendingVersion().then(v=>{ if(v) offerUpdate(v); });
      reg.addEventListener("updatefound", ()=>{ const w=reg.installing; if(w) w.addEventListener("statechange", ()=>{ if(w.state==="installed" || w.state==="activated") seen(); }); });
      setInterval(()=>reg.update().catch(()=>{}), 3600000);   // also checks every hour while open
    }).catch(e=>console.warn("service worker", e));
  });
}

/* ------------------------------ fullscreen --------------------------- */
let fsWanted=false, fsLostAt=0;
/* Chrome/Edge in full screen: Esc and F1–F12 reach the app instead of the browser (holding Esc still leaves full screen) */
async function lockKeys(){ try{ if(navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(["Escape", ...(set().fnKeys ? Array.from({length:12},(_,i)=>"F"+(i+1)) : [])]); }catch(_){} }
async function toggleFS(){
  try{
    if(document.fullscreenElement){ fsWanted=false; await document.exitFullscreen(); }
    else {
      await document.documentElement.requestFullscreen({ navigationUI:"hide" }); fsWanted=true;
      await lockKeys();
    }
  }catch(e){ toast(IN_FRAME ? "Aquí no se permite la pantalla completa. Pulsa F11 en el navegador o usa la copia local." : "No se pudo activar la pantalla completa (F11 también sirve).", true); }
}

/* Signing in to Google opens a window, and the browser leaves full screen: go back to it afterwards */
async function restoreFS(was){
  if(!was || document.fullscreenElement || IN_FRAME) return;
  try{ await document.documentElement.requestFullscreen({ navigationUI:"hide" }); fsWanted=true; await lockKeys(); }
  catch(e){ toast(tr("Conectado. Toca para volver a la pantalla completa."), false, { label:tr("Pantalla completa"), fn:toggleFS }); }
}

/* ----------------------------- in unison ----------------------------- */
/* «Al unísono»: tap the button, tap a jingle (it waits, marked with a link icon), then tap another: both start at exactly the same moment.
   If the waiting one is an a cappella with ducking, the other one plays lowered underneath it. */
const Unison = { armed:false, locked:"" };
function unisonRefresh(){
  document.body.classList.toggle("unison-arm", Unison.armed);
  const b=document.getElementById("unibtn"); if(b) b.classList.toggle("on", Unison.armed || !!Unison.locked);
  UI.tileEls.forEach((d,id)=>d.classList.toggle("locked", Unison.locked===id));
}
let uniToast=null;
function uniSay(msg){ if(uniToast) uniToast.remove(); uniToast = msg ? toast(msg) : null; }
function unisonCancel(silent){ if(!Unison.armed && !Unison.locked) return; Unison.armed=false; Unison.locked=""; unisonRefresh(); uniSay(silent ? "" : tr("Al unísono cancelado")); }
function unisonLock(id){ Unison.armed=false; Unison.locked=id; unisonRefresh(); uniSay(tr("Pulsa otro jingle para lanzarlo al unísono")); }
function unisonButton(){
  if(Unison.armed || Unison.locked){ unisonCancel(); return; }
  const go=()=>{ Unison.armed=true; unisonRefresh(); uniSay(tr("Toca el jingle que se queda esperando (por ejemplo, la acapella) y después el otro")); };
  if(!DEV.unisonHelp) unisonGuide(go); else go();
}
function unisonGuide(then){
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Al unísono</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0">Lanza dos jingles exactamente a la vez, por ejemplo una base (cama) y una acapella.</p>
      <ol class="guide"><li><b>Toca «Al unísono»</b> (el botón del enlace, abajo, junto a la barra de tiempo).</li><li><b>Toca el primer jingle</b>, normalmente la acapella: no suena, se queda esperando, marcada con un icono de enlace.</li><li><b>Toca el segundo</b>, normalmente la base: empiezan los dos a la vez.</li></ol>
      <p class="note" style="margin:0">Si la acapella tiene activado «Bajar el volumen de los demás mientras suena» (ducking), la base suena por debajo mientras habla la voz. Para cancelar: toca otra vez «Al unísono», el jingle enlazado, PARAR o Esc.</p></div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="ug-ok">Entendido</button></div>`;
    $("#ug-ok",sh).onclick=()=>{ DEV.unisonHelp=Date.now(); persistDev(); close(); if(then) then(); };
  }, "small");
}
/* Every tap or key that fires a jingle goes through here; true if it started to sound */
function fireTile(t){
  Audio_.unlock();
  if(Unison.armed){ unisonLock(t.id); return false; }
  if(Unison.locked){
    if(Unison.locked===t.id){ unisonCancel(); return false; }
    const ft=findTile(Unison.locked); Unison.locked=""; unisonRefresh(); uniSay("");
    if(ft && !ft.t.missing) return Audio_.playGroup([ft.t, t]);
  }
  return Audio_.play(t);
}
/* Install button next to the volume: shown whenever this browser can install the app */
function updateInstallBtn(){ const b=document.getElementById("instbtn"); if(b) b.hidden = !canOfferInstall(); fillInstallSlots(); }
function installButton(){
  if(installPrompt) return installApp();
  const h=safariInstallHelp(); if(!h) return;
  openSheet((sh, close)=>{ sh.innerHTML='<div class="sh-h"><h2>Instalar Jinglera</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="ib-ok">Entendido</button></div>';
    $("p",sh).textContent=h; $("#ib-ok",sh).onclick=close; }, "small");
}

