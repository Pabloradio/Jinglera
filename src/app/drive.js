/* ------------------------- Google Drive (web) ------------------------- */
/* Only on the published web (https): Google does not allow signing in from a local file or inside a frame.
   drive.file scope: the app only sees the files the user picks in Google's picker. These values are not secrets:
   Google only accepts them from the origins authorized in the project. */
const GOOGLE = { clientId:"994890002977-ddmbg1k7uetm4aqnkcgsgpiqse0ch551.apps.googleusercontent.com", apiKey:"AIzaSyDuz1dqwVei11Bps0N_20v5cqGqn0e8K60", appId:"994890002977" };
const GDRIVE_OK = !IN_FRAME && (location.protocol==="https:" || location.hostname==="localhost");
/* Jinglera's own server (api.jinglera.com, server/ in the repository): it keeps Google's long-lived permission (refresh token)
   so the app gets a new 1-hour Drive token without any Google window. The app works without it: if it is down, slow or over
   its free daily quota, everything falls back to Google's popup as before. Only on jinglera.com (its CORS allows no other
   origin) and localhost (tests). DEV.srv: this device has a server session (an HttpOnly cookie the page cannot read) */
const SRV = (() => {
  const API="https://api.jinglera.com";
  const on = GDRIVE_OK && /^(jinglera\.com|localhost)$/.test(location.hostname);
  let up=null, downUntil=0, wait=60000, health=null; const calls=[];
  const isDown = () => !on || Date.now()<downUntil || !navigator.onLine;
  // No answer, a 5xx or a 429 (free quota used up): leave it alone for a while, 1 min doubling up to 1 hour
  const markDown = () => { up=false; downUntil=Date.now()+wait; wait=Math.min(wait*2, 3600000); };
  /* force: try even inside the waiting time after a failure (the user is looking at the app right now: on returning to it,
     or on tapping «Conectar»). On Android the network often needs a moment after returning, and that first failure must
     not leave the session waiting for a minute */
  async function call(method, path, body, force){
    if(!on || !navigator.onLine || (!force && Date.now()<downUntil)) throw Object.assign(new Error("server"), { down:true });
    const now=Date.now(); while(calls.length && now-calls[0]>3600000) calls.shift();
    if(calls.length>=60) throw Object.assign(new Error("server"), { down:true });   // never more than 60 calls an hour, whatever happens
    calls.push(now);
    const ac=new AbortController(), t=setTimeout(()=>ac.abort(), 10000);
    let r;
    try{ r=await fetch(API+path, { method, credentials:"include", signal:ac.signal, headers:Object.assign({ "X-Jinglera":"1" }, body?{ "Content-Type":"application/json" }:{}), body: body?JSON.stringify(body):undefined }); }
    catch(e){ if(navigator.onLine) markDown(); throw Object.assign(new Error("server"), { down:true }); }
    finally{ clearTimeout(t); }
    let data={}; try{ data=await r.json(); }catch(e){}
    // a daily limit of one kind (links, sends) is an answer, not a server that is down: token renewal must not wait for it
    const limit = r.status===429 && /^limit_/.test(data.error||"") && data.error!=="limit_token";
    if(r.status>=500 || (r.status===429 && !limit)){ markDown(); throw Object.assign(new Error("server"), { down:true }); }
    up=true; wait=60000;
    return { ok:r.ok, status:r.status, data };
  }
  /* When Google is being prepared (also when the pointer goes near a Google button): the code flow is only offered when the
     server is known to answer; after a failure it is asked again only once the waiting time is over */
  function check(){ if(on && up!==true && !isDown() && !health) health=call("GET","/health").catch(()=>{}).finally(()=>{ health=null; }); }
  /* The computer woke up, the network came back or the user returned to the app: failures before that (a computer that wakes
     for a moment without network while asleep keeps failing, and the wait grows to an hour) say nothing about now */
  const reset = () => { downUntil=0; wait=60000; };
  return { call, check, reset, API, get on(){ return on; }, get ready(){ return up===true && !isDown(); } };
})();
const GD = (() => {
  let token=null, expires=0, tokenClient=null, email="", ready=null, askConsent=false;
  /* Only the Drive scope, on purpose: when an app asks for sign-in scopes (openid, email) together with a data scope, Google shows
     a checkbox per permission and people miss the Drive one. With a single data scope Google asks all-or-nothing, with no checkbox.
     include_granted_scopes:false keeps it that way for accounts that granted «openid email» to older versions: by default Google
     adds the scopes granted before to the request, and the mixed request brings the checkboxes back */
  const DRIVE_SCOPE="https://www.googleapis.com/auth/drive.file";
  try{ const k=JSON.parse(localStorage.getItem("jinglera-gtok")||"null"); if(k && k.e>Date.now()+60000){ token=k.t; expires=k.e; } }catch(e){}
  /* With a server session the token is renewed quietly 5 minutes before it expires; at expiry, onGoogleExpired tries once more
     and only then asks for the «Conectar» tap */
  let expT=0, renT=0; const armExp = () => { clearTimeout(expT); clearTimeout(renT); if(!token) return;
    expT=setTimeout(()=>{ if(typeof onGoogleExpired==="function") onGoogleExpired(); }, Math.max(1000, expires-30000-Date.now()));
    if(DEV.srv) renT=setTimeout(()=>{ renewQuiet(); }, Math.max(1000, expires-300000-Date.now())); };
  const setTok = (t, secs) => { token=t; expires=Date.now()+(+secs||3600)*1000; keepTok(); };
  /* The saved session ended: remembered (when and why) so «Almacenamiento y sesión» can say it */
  const endSrv = why => { if(!DEV.srv) return; DEV.srv=false; DEV.srvEnd={ at:Date.now(), why }; persistDev(); };
  /* A new token from the server, without any window. False when there is no server session, the server cannot be reached,
     or it failed less than 30 s ago (10 s when forced), so an expired session never turns into a loop of calls.
     srvFailSince: since when the server cannot be reached while the session is still saved (no answer, 5xx, quota) */
  let renewing=null, renewFailAt=0, srvFailSince=0;
  function renewQuiet(force){
    if(!DEV.srv || !SRV.on) return Promise.resolve(false);
    if(renewing) return renewing;
    if(Date.now()-renewFailAt < (force ? 10000 : 30000)) return Promise.resolve(false);
    renewing=(async()=>{
      try{
        const r=await SRV.call("POST","/auth/token", null, force);
        if(r.ok && r.data.accessToken){ srvFailSince=0; setTok(r.data.accessToken, r.data.expiresIn); return true; }
        // 401: the session ended on the server (no_session) or the user withdrew the permission in Google (reauth): use the popup
        if(r.status===401){ srvFailSince=0; endSrv(r.data.error==="reauth" ? "reauth" : "no_session"); renewFailAt=Date.now(); return false; }
      }catch(e){}
      // The 3 minutes of «Sin conexión» before asking for the tap count from when the token is really missing, not from a
      // failed early renewal while the token still worked
      if(!srvFailSince && !(token && Date.now()<expires-30000)) srvFailSince=Date.now();
      renewFailAt=Date.now(); return false;
    })();
    renewing.finally(()=>{ renewing=null; });
    return renewing;
  }
  /* Back from sleep, from another app or from a network cut: start again, without the waits of earlier failures */
  const fresh = () => { renewFailAt=0; srvFailSince=0; SRV.reset(); };
  const keepTok = () => { armExp(); try{ localStorage.setItem("jinglera-gtok", JSON.stringify({ t:token, e:expires })); }catch(e){} };
  // A script that failed to load (no network) is removed so the next try loads it again; it gives up after 20 s instead of waiting forever
  const loadScript = (src, loaded) => new Promise((res,rej)=>{
    if(loaded()) return res();
    const old=document.querySelector('script[src="'+src+'"]'); if(old) old.remove();
    const sc=document.createElement("script"); sc.src=src; sc.async=true;
    const fail=()=>{ clearTimeout(t); sc.remove(); rej(new Error("no se pudo cargar "+src)); }, t=setTimeout(fail, 20000);
    sc.onload=()=>{ clearTimeout(t); loaded() ? res() : fail(); }; sc.onerror=fail; document.head.appendChild(sc); });
  const loadPicker = () => new Promise((res,rej)=>{ if(window.google && window.google.picker) return res();
    window.gapi.load("picker", { callback:res, onerror:()=>rej(new Error("picker")), timeout:20000, ontimeout:()=>rej(new Error("picker")) }); });
  /* The account's email comes from Drive itself (about.get works with drive.file), so sign-in needs no «openid email» scopes */
  async function fetchEmail(){
    try{ const u=await fetch("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)",{ headers:{ Authorization:"Bearer "+token } });
      if(u.ok){ email=((await u.json()).user||{}).emailAddress||""; if(email){ DEV.gEmail=email; persistDev(); } } }catch(e){}
  }
  function prepare(){
    if(!GDRIVE_OK) return Promise.reject(new Error("unavailable"));
    SRV.check();
    if(!ready) ready = Promise.all([loadScript("https://accounts.google.com/gsi/client", ()=>!!(window.google && window.google.accounts && window.google.accounts.oauth2)), loadScript("https://apis.google.com/js/api.js", ()=>!!(window.gapi && window.gapi.load))])
      .then(loadPicker)
      .then(()=>{ tokenClient = window.google.accounts.oauth2.initTokenClient({ client_id:GOOGLE.clientId, scope:DRIVE_SCOPE, include_granted_scopes:false, callback:()=>{} }); })
      .catch(e=>{ ready=null; throw e; });
    return ready;
  }
  /* Must be called directly from a tap or click: Google opens a window to choose the account.
     When the server answers, the window is Google's «code» flow: the server keeps the long-lived permission and from then on
     renews the token quietly (renewQuiet). Otherwise, or if the server fails after the window, today's 1-hour token flow */
  async function signIn(){
    if(token && Date.now()<expires-60000) return token;
    // if Google's scripts are still loading, wait (the browser keeps counting the tap for a few seconds)
    if(!tokenClient){ try{ await prepare(); }catch(e){ throw new Error(tr("Conectando con Google…")); } }
    return new Promise((res,rej)=>{
      let noCode=false, consentTry=false;
      const quiet = m => { const er=new Error(m); er.quiet=true; return er; };
      // Sessions from before 0.35.1 could have the Drive box unticked: without it nothing can be saved or loaded, so explain and ask again
      const checkGranted = async r => {
        let granted=true; try{ const o=window.google.accounts.oauth2; if(o.hasGrantedAllScopes) granted=o.hasGrantedAllScopes(r, DRIVE_SCOPE); }catch(e){}
        if(granted){ askConsent=false; return true; }
        askConsent=true;
        if(await confirmDlg(tr("Falta el permiso de Google Drive"), tr("Google ha conectado tu cuenta, pero sin el permiso para tus archivos de Jinglera en Drive, y sin él no se puede guardar ni cargar nada. En la ventana de Google marca la casilla de Google Drive («Ver, editar, crear y eliminar solo los archivos específicos de Google Drive que uses con esta aplicación») y pulsa «Continuar». La app solo ve su carpeta Jinglera y los archivos que tú eliges."), tr("Reintentar"), tr("Cancelar"))) open();
        else rej(quiet(tr("Falta el permiso de Google Drive")));
        return false;
      };
      tokenClient.callback = async r=>{
        if(r.error){ return rej(new Error(r.error_description||r.error)); }
        if(!(await checkGranted(r))) return;
        // A token from the popup may be another account than the server session's: then stop renewing from the server.
        // The same account keeps it (the popup was only needed because the server could not be reached at that moment)
        const before=(DEV.gEmail||"").toLowerCase();
        setTok(r.access_token, r.expires_in);
        email=""; await fetchEmail();
        if(DEV.srv && (!email || !before || email.toLowerCase()!==before)) endSrv("account");
        res(token);
      };
      const onCode = async r=>{
        if(r.error){ return rej(new Error(r.error_description||r.error)); }
        if(!(await checkGranted(r))) return;
        let s=null; try{ s=await SRV.call("POST","/auth/google",{ code:r.code }); }catch(e){}
        if(s && s.ok && s.data.accessToken){
          setTok(s.data.accessToken, s.data.expiresIn);
          DEV.srv=true; DEV.srvEnd=null; srvFailSince=0; persistDev(); armExp();
          if(s.data.email){ email=s.data.email; DEV.gEmail=email; persistDev(); } else await fetchEmail();
          return res(token);
        }
        // Google gave no long-lived permission because it skipped its consent screen (the account had already allowed Jinglera):
        // the server has just withdrawn that permission, so Google's window shows the screen this time. One more tap, once
        if(s && s.status===409 && s.data.error==="consent_required" && !consentTry){ consentTry=true;
          if(await confirmDlg(tr("Conectar con Google"), tr("Google ya está listo. Pulsa «Continuar» para abrir su ventana y elegir tu cuenta."), tr("Continuar"), tr("Cancelar"))) open();
          else rej(quiet(tr("Cancelado")));
          return; }
        // The server could not keep the session (down, over quota): Google's code is used up and the tap no longer counts,
        // so one more tap opens today's window
        noCode=true;
        if(await confirmDlg(tr("Conectar con Google"), tr("Google ya está listo. Pulsa «Continuar» para abrir su ventana y elegir tu cuenta."), tr("Continuar"), tr("Cancelar"))) open();
        else rej(quiet(tr("Cancelado")));
      };
      const onError = async e=>{
        const t = e && e.type;
        // The browser blocked Google's window: explain how to allow it; «Reintentar» is a new tap, so the window can open
        if(t==="popup_failed_to_open"){ if(await confirmDlg(tr("El navegador ha bloqueado la ventana de Google"), popupHelp(), tr("Reintentar"), tr("Cancelar"))) return open();
          return rej(quiet(tr("El navegador ha bloqueado la ventana de Google"))); }
        if(t==="popup_closed") return rej(quiet(tr("Se cerró la ventana de Google sin conectar")));
        rej(new Error(e && (e.message||t) || "popup"));
      };
      tokenClient.error_callback = onError;
      const open = () => {
        const o=window.google.accounts.oauth2;
        // The code client has no «prompt» option: asking again for the Drive box (askConsent) always uses the token flow
        if(SRV.ready && !noCode && !askConsent && typeof o.initCodeClient==="function"){
          try{ o.initCodeClient({ client_id:GOOGLE.clientId, scope:DRIVE_SCOPE, include_granted_scopes:false, ux_mode:"popup",
            select_account:!DEV.gEmail, login_hint:DEV.gEmail||undefined, callback:onCode, error_callback:onError }).requestCode(); return; }catch(e){}
        }
        tokenClient.requestAccessToken({ prompt: askConsent ? "consent" : DEV.gEmail ? "" : "select_account", login_hint: DEV.gEmail||undefined });
      };
      // Loading Google took too long and the tap no longer counts: the browser would block the window, so ask for one more tap
      if(navigator.userActivation && !navigator.userActivation.isActive){
        confirmDlg(tr("Conectar con Google"), tr("Google ya está listo. Pulsa «Continuar» para abrir su ventana y elegir tu cuenta."), tr("Continuar"), tr("Cancelar"))
          .then(ok=>{ if(ok) open(); else rej(quiet(tr("Cancelado"))); });
      } else open();
    });
  }
  function pick(query){
    return new Promise((res,rej)=>{
      try{
        const P=window.google.picker;
        const view=new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(true);
        if(query) view.setQuery(query);   // opens the picker already searching the whole Drive for these words
        view.setMimeTypes("audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/wave,audio/vnd.wave,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/opus,audio/flac,audio/x-flac,audio/aiff,audio/x-aiff,audio/x-aifc,audio/webm,audio/mp2,audio/x-mp2,audio/mpa,audio/x-mpeg,audio/vnd.wave");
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
    const f=new File([b], doc.name, { type:doc.mimeType||mimeFor(doc.name) });
    f._gdoc=doc.id;   // if it is saved to Drive, it is copied there instead of being uploaded again
    return f;
  }
  /* Signs in (if needed), opens the picker and returns the chosen audio as files */
  async function chooseAudio(onPicked, query){
    await signIn();
    await ensureCloud();
    const FOLDER="application/vnd.google-apps.folder", isAud=d=>isAudioName(d.name||"") || /^audio\//.test(d.mimeType||"");
    const picked=await pick(query), folders=picked.filter(d=>d.mimeType===FOLDER);
    const docs=picked.filter(d=>d.mimeType!==FOLDER && isAud(d)).map(d=>Object.assign({}, d, { _sub:"" }));
    if(folders.length){
      // One folder: its audio goes to the destination and each subfolder can become a panel. Several: each folder can become a panel
      const kids=async id=>{ try{ return (await (await gfetch("https://www.googleapis.com/drive/v3/files?q="+encodeURIComponent("'"+id+"' in parents and trashed = false")+"&fields="+encodeURIComponent("files(id,name,mimeType)")+"&pageSize=1000")).json()).files||[]; }catch(e){ if(e.auth) throw e; return []; } };
      showProgress(tr("Leyendo carpetas de Google Drive…")); let n0=docs.length;
      try{ for(const fo of folders){ for(const k of await kids(fo.id)){
          if(k.mimeType===FOLDER){ if(folders.length===1) for(const x of await kids(k.id)) if(x.mimeType!==FOLDER && isAud(x)) docs.push(Object.assign(x, { _sub:k.name, _dir:fo.name+"/"+k.name })); }
          else if(isAud(k)) docs.push(Object.assign(k, { _sub: folders.length>1 ? fo.name : "", _dir:fo.name })); } } }
      finally{ hideProgress(); }
      if(docs.length===n0) toast(tr("No he podido ver audios dentro de «{1}». Si los tiene, Google no deja a la app mirar dentro de las carpetas: entra en ella, selecciona sus audios y pulsa «Seleccionar».", folders.map(f=>f.name).join(", ")), true);
    }
    if(docs.length && onPicked) onPicked(docs.length);
    const out=[]; let fail=0;
    try{
      for(let i=0;i<docs.length;i++){
        const txt=tr("Descargando de Google Drive {1}/{2}…", i+1, docs.length);
        setStatus("busy", txt); showProgress(txt, i/docs.length);
        try{ const f=await download(docs[i]); f._sub=docs[i]._sub||""; f._dir=docs[i]._dir||""; out.push(f); }catch(e){ fail++; toast(tr("No se pudo descargar «{1}» de Google Drive: {2}", docs[i].name, errMsg(e)), true); }
        showProgress(txt, (i+1)/docs.length);
      }
    } finally { hideProgress(); }
    setStatus("ok", provider ? provider.label : "");
    if(out.length) toast(tr("{1} audio(s) cargados desde Google Drive", out.length));
    return out;
  }
  function pickFolder(){
    return new Promise((res,rej)=>{
      try{
        const P=window.google.picker;
        const view=new P.DocsView(P.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes("application/vnd.google-apps.folder");
        const picker=new P.PickerBuilder().addView(view).setTitle(tr("Elige la carpeta donde poner Jinglera"))
          .setOAuthToken(token).setDeveloperKey(GOOGLE.apiKey).setAppId(GOOGLE.appId).setLocale(LANG)
          .setCallback(d=>{ if(d.action===P.Action.PICKED) res((d.docs||[])[0]||null); else if(d.action===P.Action.CANCEL) res(null); }).build();
        picker.setVisible(true);
      }catch(e){ rej(e); }
    });
  }
  async function chooseFolder(){ await signIn(); return pickFolder(); }
  /* A show someone sent you: Google only lets the app open it once you pick it (drive.file), so the picker opens on that file */
  async function chooseShared(id){
    await signIn(); await prepare();
    return new Promise((res,rej)=>{
      try{
        const P=window.google.picker; const view=new P.DocsView(P.ViewId.DOCS);
        if(typeof view.setFileIds==="function") view.setFileIds(id);
        else { if(typeof view.setOwnedByMe==="function") view.setOwnedByMe(false); view.setMimeTypes("application/zip,application/x-zip-compressed"); }
        const picker=new P.PickerBuilder().addView(view).setTitle(receiveName ? tr("Toca «{1}» y pulsa «Seleccionar»", receiveName+".zip") : tr("Toca el show y pulsa «Seleccionar»"))
          .setOAuthToken(token).setDeveloperKey(GOOGLE.apiKey).setAppId(GOOGLE.appId).setLocale(LANG)
          .setCallback(d=>{ if(d.action===P.Action.PICKED) res((d.docs||[])[0]||null); else if(d.action===P.Action.CANCEL) res(null); }).build();
        picker.setVisible(true);
      }catch(e){ rej(e); }
    });
  }
  /* A file inside one folder of Drive (for example Jinglera › Shows) */
  async function chooseIn(parent, mimes, title){
    await signIn(); await prepare();
    return new Promise((res,rej)=>{
      try{
        const P=window.google.picker; const view=new P.DocsView(P.ViewId.DOCS).setParent(parent).setMimeTypes(mimes);
        const picker=new P.PickerBuilder().addView(view).setTitle(title)
          .setOAuthToken(token).setDeveloperKey(GOOGLE.apiKey).setAppId(GOOGLE.appId).setLocale(LANG)
          .setCallback(d=>{ if(d.action===P.Action.PICKED) res((d.docs||[])[0]||null); else if(d.action===P.Action.CANCEL) res(null); }).build();
        picker.setVisible(true);
      }catch(e){ rej(e); }
    });
  }
  /* Ends the session on THIS device only. Google's permission is not revoked: it is one for the account, shared by every
     device, and revoking it (as versions up to 0.45.2 did) disconnected all the other devices too. To withdraw it for
     good there is myaccount.google.com/permissions (privacy policy, «Tus controles») */
  function signOut(){
    if(DEV.srv){ SRV.call("POST","/auth/logout", null, true).catch(()=>{}); endSrv("logout"); }
    forgetTok();
  }
  const forgetTok = () => { clearTimeout(expT); clearTimeout(renT); token=null; expires=0; email=""; DEV.gEmail=""; persistDev();
    try{ localStorage.removeItem("jinglera-gtok"); }catch(e){} };
  /* Ends the session on EVERY device, so nobody with Jinglera open elsewhere can reach the user's Drive folder any more.
     What does it is withdrawing Google's permission: it is one per account, so the 1-hour tokens other devices hold stop
     working at once, also on devices connected without the server. Two ways, so it works even when one of them cannot be
     reached: the server deletes all the account's sessions and withdraws it with its refresh token (POST /auth/logout-all),
     and the app withdraws it with its own token (GIS revoke). The server also deletes the sessions when it finds the
     permission withdrawn, so they never come back when the user connects again. False: Google did not confirm (no network) */
  async function signOutAll(){
    let revoked=false;
    if(DEV.srv){ try{ const r=await SRV.call("POST","/auth/logout-all", null, true); if(r.ok){ revoked = r.data.revoked===true; endSrv("logout-all"); } }catch(e){} }
    const t=token;
    if(t){ try{ await prepare(); }catch(e){}
      revoked = (await new Promise(res=>{ const to=setTimeout(()=>res(false), 10000);
        try{ window.google.accounts.oauth2.revoke(t, d=>{ clearTimeout(to); res(!!(d && d.successful)); }); }catch(e){ clearTimeout(to); res(false); } })) || revoked; }
    if(!revoked) return false;
    if(DEV.srv) endSrv("logout-all");
    forgetTok();
    return true;
  }
  async function whoAmI(){
    if(email || !token) return email || DEV.gEmail || "";
    await fetchEmail();
    return email;
  }
  function needConsent(){ askConsent=true; expire(); }
  function expire(){ clearTimeout(expT); clearTimeout(renT); const was=!!token; token=null; expires=0; if(was) setTimeout(()=>{ if(typeof onGoogleExpired==="function") onGoogleExpired(); },0); try{ localStorage.removeItem("jinglera-gtok"); }catch(e){} }
  setTimeout(armExp,0);
  return { prepare, signIn, renewQuiet, fresh, get srvFailSince(){ return srvFailSince; }, needConsent, chooseIn, chooseAudio, chooseFolder, chooseShared, signOut, signOutAll, expire, whoAmI, get token(){ return token && Date.now()<expires-30000 ? token : null; }, get email(){ return email || DEV.gEmail || ""; }, get signedIn(){ return !!token && Date.now()<expires-30000; } };
})();
/* Why the saved session of this device ended, in «Almacenamiento y sesión» (helps to understand an unexpected «Conectar») */
function srvEndText(){
  const e=DEV.srvEnd||{}, d=new Date(e.at);
  const why = e.why==="reauth" ? tr("Google retiró el permiso de Jinglera") : e.why==="account" ? tr("conectaste otra cuenta de Google")
    : e.why==="logout" ? tr("cerraste la sesión") : e.why==="logout-all" ? tr("cerraste la sesión en todos los dispositivos")
    : tr("se cerró la sesión en todos los dispositivos desde otro, o caducó");
  return tr("La sesión guardada terminó el {1}: {2}.", d.toLocaleString(LANG, { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }), why);
}
/* How to allow Google's sign-in window, for the browser in use */
function popupHelp(){
  const ua=navigator.userAgent, ios=/iPhone|iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints>1), android=/Android/i.test(ua);
  const how = ios ? tr("En el iPhone o iPad: Ajustes → Safari → desactiva «Bloquear ventanas emergentes» (o, en otro navegador, permite las ventanas emergentes en sus ajustes).")
    : android ? tr("En Android, con Chrome: si abajo aparece «Ventana emergente bloqueada», toca «Mostrar siempre». Si no, en Chrome: ⋮ → Configuración → Configuración de sitios → Ventanas emergentes y redirecciones, y permite este sitio. Sirve también para la app instalada.")
    : tr("Toca el icono de ventana bloqueada a la derecha de la barra de direcciones y elige permitir siempre las ventanas de este sitio.");
  return tr("Para conectar, Google abre una ventana pequeña donde eliges tu cuenta, y el navegador la ha bloqueado.")+" "+how+" "+tr("Después pulsa «Reintentar».");
}
/* Google Drive from the web: the app only sees its own Jinglera folder and the files you pick in the picker */
let netDown=false;   // the last call to Google failed for lack of network: the app retries on its own
function authError(){ const e=new Error(tr("Hay que volver a conectar con Google Drive")); e.auth=true; return e; }
async function gfetch(url, opts={}){
  const tok=GD.token; if(!tok) throw authError();
  let r;
  try{ r=await fetch(url, Object.assign({}, opts, { headers:Object.assign({}, opts.headers||{}, { Authorization:"Bearer "+tok }) })); }
  catch(e){ netDown=true; throw new Error(tr("Sin conexión con Google Drive")); }
  netDown=false;
  if(r.status===401){ GD.expire(); throw authError(); }
  // A session without the Drive permission (unticked in Google's window): connect again asking for it
  if(r.status===403){ let m=""; try{ m=(await r.clone().json()).error.message||""; }catch(_){} if(/insufficient.*scope/i.test(m)){ GD.needConsent(); throw authError(); } }
  if(!r.ok){ let m=""; try{ m=(await r.json()).error.message; }catch(_){} throw new Error("Google Drive "+r.status+(m?": "+m:"")); }
  return r;
}
/* Drive appProperties that mark Jinglera's folders and files. These values are stored in users' Drives:
   never change them («fonoteca» is the Library folder's tag from before the code was in English) */
const DRIVE_TAG = { root:"root", library:"fonoteca", shows:"shows", show:"show", sent:"sent" };
function GDriveProvider(){
  const API="https://www.googleapis.com/drive/v3/files", UP="https://www.googleapis.com/upload/drive/v3/files";
  const FIELDS="id,name,mimeType,size,modifiedTime,parents,trashed";
  const FOLDER="application/vnd.google-apps.folder";
  const P = { kind:"drive", web:true, label:"Guardado en Google Drive", rootId:DEV.gRootId||"", libraryId:DEV.gLibraryId||"", panelIds:[] };
  const q = v => "'"+String(v).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
  const meta = f => ({ name:f.name, id:f.id, size:+f.size||0, mtime:f.modifiedTime||"" });
  async function list(query){
    let out=[], tok="", guard=0;
    do{ const u=API+"?q="+encodeURIComponent(query)+"&fields="+encodeURIComponent("nextPageToken,files("+FIELDS+")")+"&pageSize=1000&spaces=drive"+(tok?"&pageToken="+encodeURIComponent(tok):"");
      const j=await (await gfetch(u)).json(); out=out.concat(j.files||[]); tok=j.nextPageToken||""; } while(tok && ++guard<200);   // up to 200,000 entries per query
    return out;
  }
  async function create(m){ return (await gfetch(API+"?fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(m) })).json(); }
  async function patch(id, m, extra=""){ return (await gfetch(API+"/"+encodeURIComponent(id)+"?fields="+FIELDS+extra, { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(m||{}) })).json(); }
  async function upload(m, blob, mime){
    if(blob.size <= 4*1024*1024){
      const b="jg"+uid();
      const body=new Blob(["--"+b+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(m)+"\r\n--"+b+"\r\nContent-Type: "+mime+"\r\n\r\n", blob, "\r\n--"+b+"--"]);
      return (await gfetch(UP+"?uploadType=multipart&fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"multipart/related; boundary="+b }, body })).json();
    }
    const init=await gfetch(UP+"?uploadType=resumable&fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json; charset=UTF-8", "X-Upload-Content-Type":mime }, body:JSON.stringify(m) });
    const loc=init.headers.get("Location"); if(!loc) throw new Error(tr("Google Drive no aceptó la subida"));
    const r=await fetch(loc, { method:"PUT", headers:{ "Content-Type":mime }, body:blob });
    if(!r.ok) throw new Error("Google Drive "+r.status);
    return r.json();
  }
  async function ensureRoot(){
    if(P.rootId && P._rootOk) return P.rootId;
    if(P.rootId){ try{ const m=await (await gfetch(API+"/"+encodeURIComponent(P.rootId)+"?fields=id,trashed")).json(); if(m.id && !m.trashed){ P._rootOk=true; return P.rootId; } }catch(e){ if(e.auth) throw e; } }
    // marked by the app: it is found even if you move it to another folder of your Drive
    let found=await list("appProperties has { key='jinglera' and value='root' } and mimeType = '"+FOLDER+"' and trashed = false");
    if(!found.length){ found=await list("name = "+q(ROOT_NAME)+" and mimeType = '"+FOLDER+"' and 'root' in parents and trashed = false");
      if(found.length){ found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime))); try{ await patch(found[0].id, { appProperties:{ jinglera:"root" } }); }catch(e){ if(e.auth) throw e; } } }
    P.rootId = found.length ? found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime)))[0].id : (await create({ name:ROOT_NAME, mimeType:FOLDER, parents:["root"], appProperties:{ jinglera:"root" } })).id;
    DEV.gRootId=P.rootId; persistDev(); P._rootOk=true; return P.rootId;
  }
  P.origin = async () => "gdrive:"+(await ensureRoot());
  /* The Fonoteca folder, inside Jinglera: marked by the app, so it is found whatever its name */
  async function findLibrary(make){
    await ensureRoot();
    if(P.libraryId && P._libraryOk) return P.libraryId;
    const f=await list(q(P.rootId)+" in parents and mimeType = '"+FOLDER+"' and appProperties has { key='jinglera' and value='"+DRIVE_TAG.library+"' } and trashed = false");
    if(f.length) P.libraryId=f[0].id;
    else if(make) P.libraryId=(await create({ name:tr("Fonoteca"), mimeType:FOLDER, parents:[P.rootId], appProperties:{ jinglera:DRIVE_TAG.library } })).id;
    else return "";
    P._libraryOk=true; DEV.gLibraryId=P.libraryId; persistDev(); return P.libraryId;
  }
  P.scan = async () => {
    await ensureRoot();
    const kids = await list(q(P.rootId)+" in parents and trashed = false");
    const panels = kids.filter(f=>f.name==="jinglera.json").sort((a,b)=>String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
    P.panelIds = panels.map(f=>f.id); P.lastStamp = panels.length ? String(panels[0].modifiedTime||"") : "";
    let panel=null;
    if(panels.length){ try{ panel = await (await gfetch(API+"/"+encodeURIComponent(panels[0].id)+"?alt=media")).json(); }catch(e){ if(e.auth) throw e; console.warn("jinglera.json", e); } }
    const libDir=await findLibrary(false);
    const files = libDir ? (await list(q(libDir)+" in parents and trashed = false and mimeType != '"+FOLDER+"'")).filter(f=>isAudioName(f.name) || /^audio\//.test(f.mimeType||"")).map(meta) : [];
    return { files, panel };
  };
  P.fetchFile = async (a) => new Blob([await (await gfetch(API+"/"+encodeURIComponent(a.driveId)+"?alt=media")).blob()], { type:mimeFor(a.file) });
  P.addFile = async (blob, name) => {
    const libDir=await findLibrary(true);
    if(blob && blob._gdoc){
      // picked in Google Drive: copied inside Drive, without uploading it again (the original stays where it is)
      try{ return meta(await (await gfetch(API+"/"+encodeURIComponent(blob._gdoc)+"/copy?fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ name, parents:[libDir] }) })).json()); }
      catch(e){ if(e.auth) throw e; }
    }
    return meta(await upload({ name, parents:[libDir] }, blob, mimeFor(name)));
  };
  P.trashFile = async (a) => { if(a.driveId) await patch(a.driveId, { trashed:true }); };
  /* Where the Jinglera folder is: "" if it is in My Drive, or "Folder › " / "… › Folder › " */
  P.where = async () => {
    await ensureRoot();
    const get = async (id, f) => (await gfetch(API+"/"+encodeURIComponent(id)+"?fields="+f)).json();
    const m=await get(P.rootId, "parents"); const pid=(m.parents||[])[0]; let rid="root";
    try{ rid=(await get("root","id")).id||"root"; }catch(e){ if(e.auth) throw e; }
    if(!pid || pid===rid || pid==="root") return "";
    try{ const p=await get(pid, "name,parents"); const up=(p.parents||[])[0]; return ((up && up!==rid && up!=="root") ? "… › " : "")+p.name+" › "; }
    catch(e){ if(e.auth) throw e; return "… › "; }
  };
  /* Moves the Jinglera folder (with everything inside) to another folder of your Drive */
  P.moveRoot = async (parentId) => {
    await ensureRoot();
    const m=await (await gfetch(API+"/"+encodeURIComponent(P.rootId)+"?fields=parents")).json(); const prev=(m.parents||[]).join(",");
    if(prev===parentId) return;
    await patch(P.rootId, {}, "&addParents="+encodeURIComponent(parentId)+(prev?"&removeParents="+encodeURIComponent(prev):""));
  };
  /* Jinglera › Shows: one file per show, so each one can be seen, copied or opened by hand. The app works from jinglera.json */
  async function showsFolder(){
    await ensureRoot();
    if(P.showsId) return P.showsId;
    const f=await list(q(P.rootId)+" in parents and mimeType = '"+FOLDER+"' and appProperties has { key='jinglera' and value='shows' } and trashed = false");
    P.showsId = f.length ? f[0].id : (await create({ name:tr("Shows"), mimeType:FOLDER, parents:[P.rootId], appProperties:{ jinglera:"shows" } })).id;
    return P.showsId;
  }
  P.showsFolder = showsFolder;
  P.writeShows = async (st) => {
    const dir=await showsFolder();
    const u=API+"?q="+encodeURIComponent(q(dir)+" in parents and trashed = false")+"&fields="+encodeURIComponent("files(id,name,appProperties)")+"&pageSize=1000&spaces=drive";
    const have=((await (await gfetch(u)).json()).files||[]).filter(f=>f.appProperties && f.appProperties.jinglera==="show");
    const byShow=new Map(have.map(f=>[f.appProperties.show, f]));
    for(const x of st.shows||[]){
      const f=byShow.get(x.id), name=showFileName(x), at=String(x.updatedAt||0), props={ jinglera:"show", show:x.id, at };
      if(f && f.appProperties.at===at && f.name===name) continue;
      const blob=new Blob([showFileJSON(x, st)], { type:"application/json" });
      if(f){ await patch(f.id, { name, appProperties:props }); await gfetch(UP+"/"+encodeURIComponent(f.id)+"?uploadType=media&fields=id", { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:blob }); }
      else await upload({ name, parents:[dir], mimeType:"application/json", appProperties:props }, blob, "application/json");
    }
    // a show deleted in the app goes to Drive's trash (recoverable there for 30 days)
    const ids=new Set((st.shows||[]).map(x=>x.id));
    for(const f of have) if(!ids.has(f.appProperties.show)) await patch(f.id, { trashed:true });
  };
  /* A single query: date of the latest jinglera.json, to know whether another device has changed something */
  P.stamp = async () => { await ensureRoot(); const f=await list(q(P.rootId)+" in parents and name = 'jinglera.json' and trashed = false"); return f.map(x=>String(x.modifiedTime||"")).sort().pop()||""; };
  P.writePanel = async (json) => {
    await ensureRoot();
    const blob=new Blob([json], { type:"application/json" });
    if(P.panelIds[0]){
      try{ const j=await (await gfetch(UP+"/"+encodeURIComponent(P.panelIds[0])+"?uploadType=media&fields=id,modifiedTime", { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:blob })).json(); P.lastStamp=String(j.modifiedTime||""); }
      catch(e){ if(e.auth) throw e; P.panelIds=[]; }
    }
    if(!P.panelIds[0]){ const u=await upload({ name:"jinglera.json", parents:[P.rootId], mimeType:"application/json" }, blob, "application/json"); P.panelIds=[u.id]; P.lastStamp=String(u.modifiedTime||""); }
    for(const id of P.panelIds.slice(1)){ try{ await patch(id, { trashed:true }); }catch(e){} }
    P.panelIds=P.panelIds.slice(0,1);
  };
  return P;
}
/* Save to Google Drive (web): enabled when signing in with Google; whatever is on this device is copied there */
async function ensureCloud(force){
  if(!GDRIVE_OK || !GD.signedIn) return;
  if(!force && (DEV.mode==="local" || (DEV.source!=="auto" && DEV.source!=="gdrive"))) return;   // chose «Only this device»: picking audio does not switch it on its own
  if(provider && provider.web && status.state!=="err") return;
  const isNew = !(provider && provider.web);
  DEV.gStore=true; DEV.mode="cloud"; DEV.source="auto"; persistDev();
  showProgress(tr("Conectando con Google Drive…"));
  try{ await connectSource(true); } finally { hideProgress(); }
  if(isNew && provider && provider.web && status.state==="ok"){
    await GD.whoAmI();
    try{ DEV.gPath=await provider.where(); persistDev(); }catch(e){}
    if(force) connectedDlg("Conectado a Google Drive", tr("Cuenta: {1}. Tus paneles, ajustes y audios se guardan en Mi unidad › {2} y se mantienen al día en todos los dispositivos donde conectes.", GD.email||"—", (DEV.gPath||"")+ROOT_NAME), provider.rootId, true);
    else toast(tr("Conectado a Google Drive ({1}): tus jingles se guardan allí.", GD.email||"—"));
  }
}
/* Visible confirmation when connecting an account or a folder */
function connectedDlg(title, text, driveFolderId, canMove){
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f">'+(driveFolderId?'<button class="btn" id="cd-open">Ver la carpeta en Drive ↗</button>':'')+(canMove?'<button class="btn" id="cd-move">Cambiar de ubicación…</button>':'')+'<span style="flex:1"></span><button class="btn pri" id="cd-ok">Entendido</button></div>';
    $("h2",sh).textContent="✓ "+tr(title); $("p",sh).textContent=text;
    $("#cd-ok",sh).onclick=close;
    const o=$("#cd-open",sh); if(o) o.onclick=()=>{ openDriveFolder(driveFolderId); close(); };
    const mv=$("#cd-move",sh); if(mv) mv.onclick=()=>{ close(); locationSheet(); };
  });
}
/* Where the Jinglera folder is in your Drive; it can be moved to another folder with everything inside */
function locationSheet(){
  if(!(provider && provider.web)) return;
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2>Ubicación de la carpeta Jinglera</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0" id="lc-now" data-notr></p><p class="note" style="margin:0">Todo lo de la app (paneles, ajustes, Fonoteca y audios) va dentro de esa carpeta. Puedes moverla a otra carpeta de tu Drive: se mueve con todo dentro y sigue funcionando en todos tus dispositivos.</p></div>'
      +'<div class="sh-f"><button class="btn" id="lc-root">Mover a Mi unidad</button><button class="btn" id="lc-open">Ver en Drive ↗</button><span style="flex:1"></span><button class="btn" id="lc-x">Cerrar</button><button class="btn pri" id="lc-pick">Elegir carpeta…</button></div>';
    const now=$("#lc-now",sh), rb=$("#lc-root",sh);
    const show=()=>{ now.textContent=tr("Ahora está en: Mi unidad › {1}", (DEV.gPath||"")+ROOT_NAME); rb.hidden=!DEV.gPath; };
    show();
    provider.where().then(p=>{ DEV.gPath=p; persistDev(); show(); }).catch(()=>{});
    const move=async parentId=>{
      showProgress(tr("Moviendo la carpeta Jinglera…"));
      try{ await provider.moveRoot(parentId); DEV.gPath=await provider.where(); persistDev(); show(); toast(tr("Carpeta movida a Mi unidad › {1}", (DEV.gPath||"")+ROOT_NAME)); }
      catch(e){ toast(tr("No se pudo mover la carpeta: {1}", errMsg(e)), true); }
      finally{ hideProgress(); }
    };
    $("#lc-pick",sh).onclick=async()=>{ let f=null; try{ f=await GD.chooseFolder(); }catch(e){ if(!e.quiet) toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); return; }
      if(!f) return;
      if(f.id===provider.rootId){ toast("Esa es la propia carpeta Jinglera: elige la carpeta donde quieres ponerla.", true); return; }
      move(f.id); };
    rb.onclick=()=>move("root");
    $("#lc-open",sh).onclick=()=>openDriveFolder(provider.rootId);
    $("#lc-x",sh).onclick=close;
  }, "small");
}
function openDriveFolder(id){ const a=document.createElement("a"); a.href="https://drive.google.com/drive/folders/"+encodeURIComponent(id); a.target="_blank"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); }
/* One tap: reconnects (Google asks to confirm it at most once an hour) */
async function connectGoogle(){
  if(!navigator.onLine){ toast(tr("No hay conexión a internet. En cuanto vuelva, Jinglera se reconecta sola."), true); return false; }
  const wasFS = !!document.fullscreenElement || (fsWanted && Date.now()-fsLostAt<120000);
  // With a server session, «Conectar» first asks the server (it may only have been unreachable a moment ago): no window
  if(DEV.srv && provider && provider.web && await GD.renewQuiet(true)){ UI.banner(null); await syncNow(); if(status.state==="ok") toast(tr("Conectado de nuevo a Google Drive")); return true; }
  try{ await GD.signIn(); }catch(e){ restoreFS(wasFS); if(e && e.quiet) return false; toast(e.message===tr("Conectando con Google…") ? tr("Conectando con Google…")+" "+tr("Vuelve a tocar en un momento.") : tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); return false; }
  restoreFS(wasFS);
  if(provider && provider.web){ UI.banner(null); await syncNow(); if(status.state==="ok") toast(tr("Conectado de nuevo a Google Drive")); }
  else await ensureCloud(true);
  return true;
}
async function onGoogleExpired(force){
  if(!(provider && provider.web) || GD.signedIn) return;
  if(!navigator.onLine) return offlineBanner();
  // With a server session, a new token arrives without any window: carry on as if nothing happened
  if(await GD.renewQuiet(force)){ if(status.state==="err"){ UI.banner(null); await syncNow({ quiet:true }); } return; }
  if(GD.signedIn || !(provider && provider.web)) return;
  // The session is still saved but the server cannot be reached right now (a computer waking up, a phone returning to the
  // app): no «Conectar» yet; the app keeps trying on its own (every 15 s check below) and asks for the tap after 3 minutes
  if(DEV.srv && SRV.on && (!GD.srvFailSince || Date.now()-GD.srvFailSince<180000)){ setStatus("err", tr("Sin conexión con Google Drive")); return; }
  setStatus("err", tr("Toca para conectar con Google Drive")); connectBanner();
}
function offlineBanner(){
  setStatus("err", tr("Sin subir (sin conexión)"));
  UI.banner(esc(tr("Sin conexión a internet. Tus jingles siguen sonando desde este dispositivo y los cambios se guardan aquí; en cuanto vuelva la conexión, Jinglera los sube sola.")), []);
}
/* The network came back (or it is worth trying again): sync quietly, without asking anything if nothing changed */
let netTry=0, netWait=15000;
async function reconnectQuiet(){
  if(!(provider && provider.web) || saving || polling || document.querySelector(".scrim,.ghost,.menu")) return;
  if(!navigator.onLine) return;
  GD.prepare().catch(()=>{});
  if(!GD.signedIn){ onGoogleExpired(true); return; }
  netTry=Date.now();
  await syncNow({ quiet:true });
  if(status.state==="ok"){ netWait=15000; UI.banner(null); toast(tr("Conexión recuperada: al día con {1}", whereName())); }
  else { netWait=Math.min(netWait*2, 120000); if(!netDown) googleOrRetryBanner(); }
}
/* «Conectar» banner. With a saved server session, any lost token (a save, a sync, opening the app) first goes through
   onGoogleExpired: a new token from the server, or «Sin conexión» while it cannot be reached; the tap only when that fails */
function googleBanner(){
  if(DEV.srv && provider && provider.web && !GD.signedIn){ setStatus("err", tr("Sin conexión con Google Drive")); onGoogleExpired(); return; }
  connectBanner();
}
function connectBanner(){
  UI.banner(esc(tr("Sin conexión con Google Drive: puede haber cambios de otros dispositivos que aún no están aquí. Tus jingles suenan desde este dispositivo. Conecta para guardar y traer los cambios.")), [[tr("Conectar"), ()=>connectGoogle(), true]]);
}
/* For buttons: opens the session from the tap itself and reports errors */
/* Prominent loading indicator, at the top and above everything */
function showProgress(text, frac){
  let el=document.getElementById("progress");
  if(!el){ el=document.createElement("div"); el.id="progress"; el.className="progress"; el.setAttribute("role","status"); el.innerHTML='<span></span><div class="bar"><i></i></div>'; document.body.appendChild(el); }
  el.querySelector("span").textContent=text;
  el.classList.toggle("ind", frac==null);
  if(frac!=null) el.querySelector(".bar i").style.width=Math.round(clamp(frac,0,1)*100)+"%";
}
function hideProgress(){ const el=document.getElementById("progress"); if(el) el.remove(); }
async function fromGoogleDrive(onPicked, query){
  if(!DEV.pickerOk){
    const ok = await confirmDlg("Selector de Google Drive",
      "Vas a ver el selector de archivos de Google Drive. Google lo sirve desde docs.google.com, por eso la primera vez el navegador puede pedirte que permitas sus cookies: pulsa «Permitir cookies» y luego «Permitir». Solo sirve para que el selector sepa qué cuenta de Google usas; la app no ve nada más."
      + (/Android|iPhone|iPad/i.test(navigator.userAgent) ? " "+tr("En él puedes marcar varios audios o carpetas enteras.") : ""),
      "Continuar", "Cancelar");
    if(!ok) return [];
    DEV.pickerOk=true; persistDev();
  }
  try{ return await GD.chooseAudio(onPicked, query); }
  catch(e){
    setStatus("ok", provider ? provider.label : "");
    if(e && e.quiet) {}
    else if(e && e.message===tr("Conectando con Google…")) toast(tr("Conectando con Google…")+" "+tr("Vuelve a tocar en un momento."));
    else toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true);
    return [];
  }
}

