# 0.10.0: «Cargar desde Google Drive» con inicio de sesión de Google (solo en la web, no en Claude ni en archivo local)
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:90], s.count(a))
    s = s.replace(a, b)

rep('const APP_VERSION = "0.9.1";', 'const APP_VERSION = "0.10.0";')

rep('''const HAS_FSA = typeof window.showDirectoryPicker==="function";''', '''const HAS_FSA = typeof window.showDirectoryPicker==="function";

/* ------------------------- Google Drive (web) ------------------------- */
/* Solo en la web publicada (https): Google no permite iniciar sesión desde un archivo local, y dentro de Claude ya está el conector.
   Permiso drive.file: la app solo ve los archivos que el usuario elige en el selector de Google. Estos datos no son secretos:
   Google solo los acepta desde los orígenes autorizados en el proyecto. */
const GOOGLE = { clientId:"994890002977-ddmbg1k7uetm4aqnkcgsgpiqse0ch551.apps.googleusercontent.com", apiKey:"AIzaSyDuz1dqwVei11Bps0N_20v5cqGqn0e8K60", appId:"994890002977" };
const GDRIVE_OK = !IN_FRAME && (location.protocol==="https:" || location.hostname==="localhost");
const GD = (() => {
  let token=null, expires=0, tokenClient=null, email="", ready=null;
  const loadScript = src => new Promise((res,rej)=>{ if(document.querySelector('script[src="'+src+'"]')) return res(); const sc=document.createElement("script"); sc.src=src; sc.async=true; sc.onload=res; sc.onerror=()=>rej(new Error("no se pudo cargar "+src)); document.head.appendChild(sc); });
  function prepare(){
    if(!GDRIVE_OK) return Promise.reject(new Error("unavailable"));
    if(!ready) ready = Promise.all([loadScript("https://accounts.google.com/gsi/client"), loadScript("https://apis.google.com/js/api.js")])
      .then(()=>new Promise(r=>window.gapi.load("picker", r)))
      .then(()=>{ tokenClient = window.google.accounts.oauth2.initTokenClient({ client_id:GOOGLE.clientId, scope:"https://www.googleapis.com/auth/drive.file openid email", callback:()=>{} }); })
      .catch(e=>{ ready=null; throw e; });
    return ready;
  }
  /* Debe llamarse directamente desde un toque o clic: Google abre una ventana para elegir la cuenta */
  function signIn(){
    return new Promise((res,rej)=>{
      if(token && Date.now()<expires-60000) return res(token);
      if(!tokenClient){ prepare().catch(()=>{}); return rej(new Error(tr("Conectando con Google…"))); }
      tokenClient.callback = async r=>{
        if(r.error){ return rej(new Error(r.error_description||r.error)); }
        token=r.access_token; expires=Date.now()+(+r.expires_in||3600)*1000;
        try{ const u=await fetch("https://www.googleapis.com/oauth2/v3/userinfo",{ headers:{ Authorization:"Bearer "+token } }); if(u.ok){ email=(await u.json()).email||""; DEV.gEmail=email; persistDev(); } }catch(e){}
        res(token);
      };
      tokenClient.error_callback = e=>rej(new Error(e && (e.message||e.type) || "popup"));
      tokenClient.requestAccessToken({ prompt: DEV.gEmail ? "" : "select_account", login_hint: DEV.gEmail||undefined });
    });
  }
  function pick(){
    return new Promise((res,rej)=>{
      try{
        const P=window.google.picker;
        const view=new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false)
          .setMimeTypes("audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/wave,audio/vnd.wave,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/opus,audio/flac,audio/x-flac,audio/aiff,audio/x-aiff,audio/webm");
        const picker=new P.PickerBuilder().addView(view).enableFeature(P.Feature.MULTISELECT_ENABLED)
          .setOAuthToken(token).setDeveloperKey(GOOGLE.apiKey).setAppId(GOOGLE.appId).setLocale(LANG)
          .setCallback(d=>{ if(d.action===P.Action.PICKED) res(d.docs||[]); else if(d.action===P.Action.CANCEL) res([]); }).build();
        picker.setVisible(true);
      }catch(e){ rej(e); }
    });
  }
  async function download(doc){
    const r=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(doc.id)+"?alt=media",{ headers:{ Authorization:"Bearer "+token } });
    if(!r.ok) throw new Error("HTTP "+r.status);
    const b=await r.blob();
    return new File([b], doc.name, { type:doc.mimeType||mimeFor(doc.name) });
  }
  /* Inicia sesión (si hace falta), abre el selector y devuelve los audios elegidos como archivos */
  async function chooseAudio(){
    await signIn();
    const docs=(await pick()).filter(d=>isAudioName(d.name||"") || /^audio\\//.test(d.mimeType||""));
    const out=[]; let fail=0;
    for(let i=0;i<docs.length;i++){
      setStatus("busy", tr("Descargando de Google Drive {1}/{2}…", i+1, docs.length));
      try{ out.push(await download(docs[i])); }catch(e){ fail++; toast(tr("No se pudo descargar «{1}» de Google Drive: {2}", docs[i].name, errMsg(e)), true); }
    }
    setStatus("ok", provider ? provider.label : "");
    if(out.length) toast(tr("{1} audio(s) cargados desde Google Drive", out.length));
    return out;
  }
  function signOut(){
    try{ if(token && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(token, ()=>{}); }catch(e){}
    token=null; expires=0; email=""; DEV.gEmail=""; persistDev();
  }
  return { prepare, signIn, chooseAudio, signOut, get email(){ return email || DEV.gEmail || ""; }, get signedIn(){ return !!token && Date.now()<expires; } };
})();
/* Para los botones: abre la sesión desde el propio toque y avisa de los errores */
async function fromGoogleDrive(){
  try{ return await GD.chooseAudio(); }
  catch(e){ setStatus("ok", provider ? provider.label : ""); toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); return []; }
}''')

# ---------- welcome ----------
rep('''      <button class="btn" id="w-lib">Añadirlos a la Biblioteca…</button>''', '''      ${GDRIVE_OK ? '<button class="btn" id="w-gd">Cargar desde Google Drive…</button>' : ''}
      <button class="btn" id="w-lib">Añadirlos a la Biblioteca…</button>''')
rep('''  $("#w-lib",w).onclick=async()=>{''', '''  const wg=$("#w-gd",w); if(wg) wg.onclick=async()=>{ const fs=await fromGoogleDrive(); if(fs.length){ rm(); addFiles(S.pages[cur], fs); } };
  $("#w-lib",w).onclick=async()=>{''')
# ---------- library ----------
rep('''<button class="btn" id="lib-add">Añadir audios…</button></div>''', '''<button class="btn" id="lib-add">Añadir audios…</button>${GDRIVE_OK ? '<button class="btn" id="lib-gd">Desde Google Drive…</button>' : ''}</div>''')
rep('''    $("#lib-add",sh).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ await addToLibrary(fs); draw(); } };''', '''    $("#lib-add",sh).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ await addToLibrary(fs); draw(); } };
    const lg=$("#lib-gd",sh); if(lg) lg.onclick=async()=>{ const fs=await fromGoogleDrive(); if(fs.length){ await addToLibrary(fs); draw(); } };''')
# ---------- settings: Google account ----------
rep('''        <div class="grp"><h3>Cuenta y conexión</h3>''', '''        ${GDRIVE_OK ? `<div class="grp"><h3>Cuenta de Google</h3>
        <div class="row"><span class="lb">Google Drive<span class="hint" id="s-gacc"></span><span class="hint">Sirve para elegir audios de tu Google Drive. La app solo ve los archivos que eliges en el selector de Google, nunca el resto de tu Drive.</span></span><div class="ctl"><button class="btn" id="s-gin">Iniciar sesión</button><button class="btn" id="s-gout">Cerrar sesión</button></div></div>
        </div>` : ""}
        <div class="grp"><h3>Cuenta y conexión</h3>''')
rep('''        $("#s-disc",sh).onclick=()=>{ close(); disconnectAccount(); };''', '''        $("#s-disc",sh).onclick=()=>{ close(); disconnectAccount(); };
        const ga=$("#s-gacc",sh);
        if(ga){
          const drawG=()=>{ ga.textContent = GD.email ? tr("Sesión iniciada como {1}", GD.email) : tr("Sin sesión iniciada"); $("#s-gout",sh).disabled=!GD.email; };
          drawG();
          $("#s-gin",sh).onclick=async()=>{ try{ await GD.signIn(); drawG(); }catch(e){ toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); } };
          $("#s-gout",sh).onclick=()=>{ GD.signOut(); drawG(); toast("Sesión cerrada"); };
        }''')
# ---------- prepare the Google scripts in the background so the first tap opens the window straight away ----------
rep('''  setupI18n(detectLang(DEV.lang)); startI18n();''', '''  setupI18n(detectLang(DEV.lang)); startI18n();
  if(GDRIVE_OK) setTimeout(()=>GD.prepare().catch(()=>{}), 1500);''')
rep('const DEVICE_DEFAULTS = { lang:"auto",', 'const DEVICE_DEFAULTS = { gEmail:"", lang:"auto",')

open(p, 'w', encoding='utf-8').write(s)
print('ok')
