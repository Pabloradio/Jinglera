# 0.19.0: installable app (PWA) with «new version» notice
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.18.1"','const APP_VERSION = "0.19.0"')
rep('const DEVICE_DEFAULTS = { gPath:"",','const DEVICE_DEFAULTS = { installAskAt:0, gPath:"",')
rep('''/* ------------------------------ fullscreen --------------------------- */''','''/* ------------------------- installable app (PWA) ------------------------- */
/* Only on the published web: the browser offers «Install»; a service worker (sw.js) keeps the app offline
   and fetches new versions in the background. Switching to a new version never happens while audio plays. */
const PWA_OK = !IN_FRAME && "serviceWorker" in navigator && (location.protocol==="https:" || location.hostname==="localhost");
const isStandalone = () => { try{ return matchMedia("(display-mode: standalone)").matches || navigator.standalone===true; }catch(e){ return false; } };
let installPrompt=null, installOffered=false, updating=false;
/* Waits until nothing plays, no dialog is open and no other notice is shown */
function whenQuiet(fn){
  const w=()=>{ const slot=document.getElementById("bannerslot");
    if(!S || Audio_.anyPlaying() || document.querySelector(".scrim") || (slot && slot.firstChild)) return setTimeout(w, 5000);
    fn(); };
  w();
}
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installPrompt=e; maybeOfferInstall(); });
window.addEventListener("appinstalled", ()=>{ installPrompt=null; toast(tr("Jinglera está instalada: la tienes con su icono y se abre en su propia ventana.")); });
function maybeOfferInstall(){
  if(!installPrompt || installOffered || isStandalone() || isAllEmpty() || (DEV.installAskAt && Date.now()-DEV.installAskAt < 30*86400000)) return;
  installOffered=true;
  whenQuiet(()=>{ if(!installPrompt) return;
    UI.banner(esc(tr("Instala Jinglera en este dispositivo: tendrá su icono, se abrirá en su propia ventana y funcionará sin conexión.")),
      [[tr("Instalar"), installApp, true], [tr("Ahora no"), ()=>{ DEV.installAskAt=Date.now(); persistDev(); UI.banner(null); }]]); });
}
async function installApp(){
  UI.banner(null); if(!installPrompt) return;
  installPrompt.prompt();
  let r=null; try{ r=await installPrompt.userChoice; }catch(e){}
  installPrompt=null;
  if(!r || r.outcome!=="accepted"){ DEV.installAskAt=Date.now(); persistDev(); }
}
function offerUpdate(reg){
  whenQuiet(()=>UI.banner(esc(tr("Hay una versión nueva de Jinglera.")), [
    [tr("Actualizar"), async()=>{ UI.banner(null); updating=true; try{ if(dirty) await saveRemote(); }catch(e){} if(reg.waiting) reg.waiting.postMessage("skipWaiting"); else location.reload(); }, true],
    [tr("Más tarde"), ()=>UI.banner(null)]]));
}
if(PWA_OK){
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(updating) location.reload(); });
  window.addEventListener("load", ()=>{
    navigator.serviceWorker.register("sw.js").then(reg=>{
      if(reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg);
      reg.addEventListener("updatefound", ()=>{ const w=reg.installing; if(w) w.addEventListener("statechange", ()=>{ if(w.state==="installed" && navigator.serviceWorker.controller) offerUpdate(reg); }); });
      setInterval(()=>reg.update().catch(()=>{}), 3600000);   // also checks every hour while open
    }).catch(e=>console.warn("service worker", e));
  });
}

/* ------------------------------ fullscreen --------------------------- */''')
# offer the install once the user has something on the panels
rep('''  if(needModeChoice()) modeSheet(); else maybeWelcome();''','''  if(needModeChoice()) modeSheet(); else maybeWelcome();
  setTimeout(maybeOfferInstall, 4000);''')
rep('''  const added = (dest==="lib" ? await addToLibrary(audio) : await addFiles(page, audio)) || [];''','''  const added = (dest==="lib" ? await addToLibrary(audio) : await addFiles(page, audio)) || [];
  setTimeout(maybeOfferInstall, 3000);''')
# Settings → Data: install row when the browser allows it
rep('''        <div class="row"><span class="lb">Solo la app<span class="hint">''','''        ${installPrompt && !isStandalone() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">Con su icono, en su propia ventana y funcionando sin conexión. Se actualiza sola.</span></span><div class="ctl"><button class="btn pri" id="s-install">Instalar</button></div></div>` : ""}
        <div class="row"><span class="lb">Solo la app<span class="hint">''')
rep('''        $("#s-zip",sh).onclick=exportZip;''','''        const si=$("#s-install",sh); if(si) si.onclick=()=>{ close(); installApp(); };
        $("#s-zip",sh).onclick=exportZip;''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
