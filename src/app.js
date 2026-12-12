
"use strict";
/* =====================================================================
   JINGLERA — jingle cart wall. Single file, no dependencies.
   Copyright (c) 2026 Juan Pablo Jiménez Carranza. All rights reserved (see LICENSE).
   The MP3 encoder block (lamejs, LGPL-3.0) keeps its own licence.
   Runs on the web at jinglera.com (Google Drive, disk folder or browser storage)
   and as a downloaded file (disk folder or browser storage).
   ===================================================================== */
const APP_VERSION = "0.59.1";
/* Mute (the speaker by the volume): only on this device and until the app is closed, so it never stays silent by surprise */
let muted=false;
function masterLevel(){ return muted ? 0 : set().masterVol; }
function setMuted(on){
  muted=!!on; document.body.classList.toggle("muted", muted);
  const b=document.getElementById("mutebtn");
  if(b){ b.innerHTML = muted ? ICON.mute : ICON.vol; b.setAttribute("aria-pressed", muted ? "true" : "false"); b.title = muted ? tr("Sin sonido: toca para volver a oír") : tr("Silenciar todo"); }
  Audio_.setMaster(masterLevel());
  toast(muted ? tr("Sin sonido: los jingles siguen en marcha pero no se oyen. Toca el altavoz para volver a oírlos.") : tr("Sonido activado"));
}
const DRIVE = "Google Drive";
const ROOT_NAME = "Jinglera";
const AUDIO_EXT = /\.(mp3|wav|wave|bwf|ogg|oga|opus|m4a|aac|mp4|flac|webm|aif|aiff|aifc|weba|mp2|mpa|m2a|mpga)$/i;
const COLORS = ["#c92a2a","#d9480f","#e67700","#5c940d","#2b8a3e","#087f5b","#0b7285","#1864ab","#364fc7","#5f3dc4","#862e9c","#a61e4d","#495057","#212529"];

/* Conditions of a colour category: [type, how it reads in the list] */
const COND_TYPES = [["name","el nombre contiene"],["noname","el nombre NO contiene"],["between","dura entre"],["more","dura más de"],["less","dura menos de"],["acap","es una acapella"],["loop","está en bucle"],["duck","tiene ducking"]];
const DEFAULT_SETTINGS = {
  trigger:"down",          // "down" = plays on touch (lowest latency), "up" = on finger release
  others:"crossfade",      // when firing another one: "crossfade" (fade out) | "cut" | "mix"
  crossfadeMs:300,
  retap:"stop",            // when tapping one that is playing: "stop" | "restart" | "ignore" | "overlap"
  stopFadeMs:150,
  stopAllFadeMs:600,
  warnSec:5,
  timeMode:"remaining",    // "remaining" | "elapsed" | "both" | "none"
  masterVol:1,
  layout:"auto",           // "auto" = fit the available space | "fixed" = fixed rows and columns
  rows:4, cols:4, gap:8,
  dropMode:"swap",         // "swap" | "insert"
  longPressMs:450,
  cancelOnLongPress:true,  // with trigger on touch: cuts the sound if it turns into a long press
  swipeOnTiles:true,
  fontScale:1,
  theme:"auto",            // "auto" | "dark" | "light"
  showEmptyPlus:true,
  showHandles:"corner",    // row/column handles: "all" | "corner" | "none"
  gapMode:"separators",    // huecos: "separators" | "fixed" | "list"
  mp3Mode:"off",           // convert added audio to MP3: "off" | "256" | "320"
  bundleMp3:"320",         // audio inside the HTML copy: "off" | "256" | "320"
  swipeZone:"down",        // strip for swiping between panels: "always" | "down" | "never"
  tileShape:"square",      // "square" | "fill" | "4:3" | "3:2" | "16:9" | "3:4"
  tileRadius:12,
  hotkeys:true,
  fnKeys:true,
  // automatic colours for jingles without a colour of their own; the first rule that matches wins
  colorRules:[{id:"short",name:"Cortos",on:false,c:"#e67700",conds:[{t:"less",a:5}]},{id:"long",name:"Largos",on:false,c:"#1864ab",conds:[{t:"more",a:60}]},{id:"acap",name:"Acapellas",on:false,c:"#862e9c",conds:[{t:"acap"}]}],             // F1–F12 fire tiles 1–12 of the panel on screen
  startFS:false,           // no longer used (0.54): full screen is always by hand, with its button
  escStops:true,
  autosave:true,
  autosaveDelayMs:2000,
  conflict:"newest",       // "newest" | "remote" | "local" | "ask"
  missing:"keep",          // "keep" | "remove"
  preload:"adjacent",      // "adjacent" | "all" | "page"
  keepAlive:true,
  confirmDelete:true,
  tileNumbers:true,        // show each tile's number
  pulse:true,              // tiles move with the sound while they play
  duckDb:-12,              // level of the others while a «ducking» jingle plays
  duckAttackMs:120, duckReleaseMs:600,
  normTarget:-16,          // loudness target for «Normalize» (LUFS)
  autoNorm:false,          // normalize audio when it is added
  normMode:"gain",         // "gain" = a gain stored in the tile | "file" = a normalized copy of the file replaces it
  detectAcapella:true      // offer ducking for audio whose name says it is an a cappella
};
const DEVICE_DEFAULTS = { appInstalled:false, lastVer:"", knownShows:[], knownAudios:[], knownAt:{}, knownSig:null, openShow:"", recentShows:[], sendTo:[], uploadLocal:"ask", gLibraryId:"", mp3AskAt:0, firstUse:0, supportAskAt:0, installAskAt:0, gPath:"", mode:"", pickerOk:false, gEmail:"", gStore:false, srv:false, srvEnd:null, shareDays:30, received:[], gRootId:"", lastRemoteAt:0, lang:"auto", source:"auto", sinkId:"", driveRootId:"", lastPage:0, appCopySig:"", pending:false, unisonHelp:0, activeSet:"" };

/* ------------------------------- utils ------------------------------- */
const $ = (s, el=document) => el.querySelector(s);
const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = s => { if(!isFinite(s)||s<0) s=0; if(s<10) return s.toFixed(1); const m=Math.floor(s/60), r=Math.floor(s%60); return m+":"+String(r).padStart(2,"0"); };
const stripExt = n => n.replace(/\.[^.]+$/,"");
const pageLabel = folder => folder.replace(/^\d+\s*[-_.]?\s*/,"") || folder;
const isAudioName = n => AUDIO_EXT.test(n);
const textColorFor = hex => { const h=hex.replace("#",""); if(h.length<6) return "#fff"; const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); return (0.299*r+0.587*g+0.114*b)>170?"#111":"#fff"; };
function b64ToBytes(b64){ const bin=atob(b64.replace(/\s/g,"")); const u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u; }
async function blobToB64(blob){ const buf=new Uint8Array(await blob.arrayBuffer()); let s=""; const CH=0x8000; for(let i=0;i<buf.length;i+=CH) s+=String.fromCharCode.apply(null, buf.subarray(i,i+CH)); return btoa(s); }
function mimeFor(name){ const e=(name.split(".").pop()||"").toLowerCase(); return ({mp3:"audio/mpeg",wav:"audio/wav",wave:"audio/wav",ogg:"audio/ogg",oga:"audio/ogg",opus:"audio/ogg",m4a:"audio/mp4",mp4:"audio/mp4",aac:"audio/aac",flac:"audio/flac",webm:"audio/webm",weba:"audio/webm",aif:"audio/aiff",aiff:"audio/aiff",aifc:"audio/aiff",bwf:"audio/wav",mp2:"audio/mpeg",mpa:"audio/mpeg",m2a:"audio/mpeg",mpga:"audio/mpeg"})[e]||"application/octet-stream"; }
const IN_FRAME = (()=>{ try{ return window.self!==window.top; }catch(e){ return true; } })();
const HAS_CLAUDE = !!(window.claude && typeof window.claude.use==="function");
const HAS_FSA = typeof window.showDirectoryPicker==="function";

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
          if(k.mimeType===FOLDER){ if(folders.length===1) for(const x of await kids(k.id)) if(x.mimeType!==FOLDER && isAud(x)) docs.push(Object.assign(x, { _sub:k.name })); }
          else if(isAud(k)) docs.push(Object.assign(k, { _sub: folders.length>1 ? fo.name : "" })); } } }
      finally{ hideProgress(); }
      if(docs.length===n0) toast(tr("No he podido ver audios dentro de «{1}». Si los tiene, Google no deja a la app mirar dentro de las carpetas: entra en ella, selecciona sus audios y pulsa «Seleccionar».", folders.map(f=>f.name).join(", ")), true);
    }
    if(docs.length && onPicked) onPicked(docs.length);
    const out=[]; let fail=0;
    try{
      for(let i=0;i<docs.length;i++){
        const txt=tr("Descargando de Google Drive {1}/{2}…", i+1, docs.length);
        setStatus("busy", txt); showProgress(txt, i/docs.length);
        try{ const f=await download(docs[i]); f._sub=docs[i]._sub||""; out.push(f); }catch(e){ fail++; toast(tr("No se pudo descargar «{1}» de Google Drive: {2}", docs[i].name, errMsg(e)), true); }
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

/* ------------------------------ languages ------------------------------ */
/* Texts are written in Spanish in the code. A translator walks the screen and replaces each text
   with its version in the chosen language; texts with variable data («Quitado «X»») are matched by pattern.
   Anything marked with data-notr (jingle and panel names) is never translated. */
const LANGS = { es:"Español", en:"English", pt:"Português", fr:"Français", it:"Italiano", de:"Deutsch", pl:"Polski", ca:"Català", gl:"Galego", eu:"Euskara" };
const LORDER = ["en","pt","fr","it","de","ca","gl","eu","pl"];
const I18N = /*I18N-START*//*I18N-END*/;
let LANG = "es";
const TR = { exact:new Map(), pats:[], cache:new Map() };
function detectLang(pref){
  if(pref && pref!=="auto" && LANGS[pref]) return pref;
  const ls = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language||"en"];
  for(const l of ls){ const b=String(l).toLowerCase().split(/[-_]/)[0]; if(LANGS[b]) return b; }
  return "en";
}
function setupI18n(lang){
  LANG = lang; document.documentElement.lang = lang;
  TR.exact.clear(); TR.pats=[]; TR.cache.clear();
  if(lang==="es") return;
  const li = LORDER.indexOf(lang);
  for(const [k,arr] of Object.entries(I18N)){
    const v = arr && arr[li]; if(!v) continue;
    TR.exact.set(k, v);
    if(!/\{\d+\}/.test(k)) continue;
    const parts = k.split(/(\{\d+\})/); const nums=[]; const noRec=new Set(); let src="^", lit=0;
    parts.forEach((x,i)=>{
      const m=/^\{(\d+)\}$/.exec(x);
      if(m){ nums.push(m[1]); src+="([\\s\\S]+?)"; if(/«$/.test(parts[i-1]||"") || /^»/.test(parts[i+1]||"")) noRec.add(m[1]); }
      else { src+=x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); lit+=x.replace(/\s/g,"").length; }
    });
    TR.pats.push({ re:new RegExp(src+"$"), out:v, nums, noRec, lit });
  }
  TR.pats.sort((a,b)=>b.lit-a.lit);
}
function trCore(sx, depth){
  const key=depth+"|"+sx; if(TR.cache.has(key)) return TR.cache.get(key);
  let r = TR.exact.get(sx);
  if(r==null){
    for(const p of TR.pats){
      const m=p.re.exec(sx); if(!m) continue;
      const caps={};
      p.nums.forEach((n,i)=>{ let c=m[i+1]; if(depth<3 && !p.noRec.has(n)) c=trPiece(c, depth+1); caps[n]=c; });
      r = p.out.replace(/\{(\d+)\}/g, (_,n)=>caps[n]!=null?caps[n]:"");
      break;
    }
  }
  if(r==null) r=sx;
  if(TR.cache.size>5000) TR.cache.clear();
  TR.cache.set(key, r); return r;
}
function trPiece(sx, depth=0){
  if(LANG==="es" || !sx) return sx;
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(sx); const core=m[2].replace(/\s+/g," ");
  if(!core || !/[A-Za-zÀ-ÿ]/.test(core)) return sx;
  const t=trCore(core, depth); return t===core ? sx : m[1]+t+m[3];
}
/* For texts that do not go through the screen (default names, files) */
function tr(es, ...args){ const base = LANG==="es" ? es : (TR.exact.get(es) || es); return base.replace(/\{(\d+)\}/g, (_,n)=>args[n-1]!=null?args[n-1]:""); }
const TR_ATTRS=["title","placeholder","aria-label","data-info","data-tip"];
function trSkip(el){ return !!(el && el.closest && el.closest("[data-notr],script,style,textarea")); }
function trNode(n){
  if(n.nodeType===3){
    if(n._trOut===n.data || trSkip(n.parentElement)) return;
    const v=trPiece(n.data); n._trOut=v; if(v!==n.data) n.data=v;
  } else if(n.nodeType===1){
    if(n.hasAttribute("data-notr") || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return;
    for(const a of TR_ATTRS){ const v=n.getAttribute(a); if(v){ const t=trPiece(v); if(t!==v) n.setAttribute(a,t); } }
    for(const c of n.childNodes) trNode(c);
  }
}
function startI18n(){
  if(LANG==="es") return;
  trNode(document.body);
  new MutationObserver(ms=>{
    for(const m of ms){
      if(m.type==="childList") m.addedNodes.forEach(trNode);
      else if(m.type==="characterData") trNode(m.target);
      else if(m.type==="attributes"){ const el=m.target; if(trSkip(el)) continue; const v=el.getAttribute(m.attributeName); if(v){ const t=trPiece(v); if(t!==v) el.setAttribute(m.attributeName,t); } }
    }
  }).observe(document.body, { childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:TR_ATTRS });
}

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
  trimStart:0, trimEnd:0, retap:"", mix:"", hotkey:"", missing:false, duck:false, norm:0, nf:0, pack:"", srcHash:"" };
/* srcHash: fingerprint of the file as it was added (before any MP3 conversion), to recognise the same file if it is added again */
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
    o.color = /^#[0-9a-f]{3,8}$/i.test(o.color||"") ? o.color : ""; o.hotkey=str(o.hotkey,1); o.retap=str(o.retap,16); o.mix=str(o.mix,16); o.pack=str(o.pack,32); o.srcHash=/^[0-9a-f]{32}$/.test(o.srcHash||"") ? o.srcHash : "";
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
  (st.audios||[]).map(a=>[a.id,a.name,a.file,a.color,a.vol,a.loop,a.hotkey,a.duck,a.norm,a.trimStart,a.trimEnd]).sort()]); }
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

/* ---- audio formats the browser cannot decode ----
   MPEG-1/2 Layer II (MP2: .mp2/.mpa, or inside a broadcast WAV/BWF), AIFF/AIFC, WAV with ADPCM or 64-bit float, RF64/BW64.
   Pure JavaScript, no dependencies: it runs inside a worker (see Codecs) so a long file never blocks the board.
   sniff(bytes) says who decodes a file: null = the browser; {native:[start,length]} = the browser, only that part
   (MP3 inside a WAV); {js:"…"} = this decoder. decode(bytes) returns {sampleRate, channels:[Float32Array…]}, or {native} too.
   It must stay self-contained (no outside names): the worker is built from its source text. */
function AudioCodecs(){
  "use strict";
  const MAX_SAMPLES = 48000*60*60;   // per channel: 1 hour at 48 kHz, so a damaged or hostile file cannot eat the memory
  const MAX_CH = 8;
  const tag = (u, o) => String.fromCharCode(u[o], u[o+1], u[o+2], u[o+3]);
  const le16 = (u, o) => u[o] | (u[o+1]<<8), le32 = (u, o) => (u[o] | (u[o+1]<<8) | (u[o+2]<<16) | (u[o+3]<<24))>>>0;
  const be16 = (u, o) => (u[o]<<8) | u[o+1], be32 = (u, o) => ((u[o]<<24) | (u[o+1]<<16) | (u[o+2]<<8) | u[o+3])>>>0;
  function fail(msg){ throw new Error(msg); }

  /* ---------- MPEG audio frame headers ---------- */
  const BR = [[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384], [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]];   // Layer II kbit/s: MPEG-1, MPEG-2/2.5
  const SR = [44100, 48000, 32000];
  function header(u, o){
    if(o+4 > u.length || u[o]!==0xFF || (u[o+1]&0xE0)!==0xE0) return null;
    const ver=(u[o+1]>>3)&3, layer=(u[o+1]>>1)&3, bri=u[o+2]>>4, sri=(u[o+2]>>2)&3;
    if(ver===1 || layer===0 || bri===15 || sri===3) return null;
    const lsf = ver!==3, sampleRate = SR[sri] >> (ver===3 ? 0 : ver===2 ? 1 : 2);
    const h = { layer:4-layer, lsf, sampleRate, crc:!(u[o+1]&1), pad:(u[o+2]>>1)&1, mode:u[o+3]>>6, ext:(u[o+3]>>4)&3, bri };
    h.channels = h.mode===3 ? 1 : 2;
    if(h.layer===2){ if(!bri) return h.size=0, h; h.kbps=BR[lsf?1:0][bri]; h.size=Math.floor(144000*h.kbps/sampleRate)+h.pad; }
    else if(h.layer===1){ h.size=0; }
    else { const k=[[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]][lsf?1:0][bri]; h.size=bri ? Math.floor((lsf?72000:144000)*k/sampleRate)+h.pad : 0; }
    return h;
  }
  function skipId3(u, o){ while(o+10<=u.length && u[o]===0x49 && u[o+1]===0x44 && u[o+2]===0x33) o += 10 + ((u[o+6]&127)<<21 | (u[o+7]&127)<<14 | (u[o+8]&127)<<7 | (u[o+9]&127)) + (u[o+5]&0x10 ? 10 : 0); return o; }
  /* First frame of a stream: a header whose next frame also starts where it should (so stray 0xFF bytes do not fool it) */
  function firstFrame(u, start, end, maxScan){
    const stop=Math.min(end-4, start+maxScan);
    for(let o=start; o<stop; o++){
      const h=header(u, o); if(!h || !h.size) continue;
      // the next two frames must follow, alike (a short file may end sooner)
      let ok=true, n=o+h.size;
      for(let k=0; k<2 && ok && n+4<=end; k++){ const h2=header(u, n); ok = !!(h2 && h2.size && h2.layer===h.layer && h2.sampleRate===h.sampleRate); if(ok) n+=h2.size; }
      if(ok && (n+4>end ? o===start : true)) return { o, h };
    }
    return null;
  }

  /* ---------- MPEG-1/2 Layer II decoder (ISO/IEC 11172-3 and 13818-3) ---------- */
  // Quantization classes: levels, bits per codeword, grouped (three samples in one codeword)
  const Q = [[3,5,1],[5,7,1],[7,3,0],[9,10,1],[15,4,0],[31,5,0],[63,6,0],[127,7,0],[255,8,0],[511,9,0],[1023,10,0],[2047,11,0],[4095,12,0],[8191,13,0],[16383,14,0],[32767,15,0],[65535,16,0]];
  const q = n => [3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767,65535].indexOf(n);
  // Allocation tables: rows of [nbal, classes…] and how many subbands use each row
  const row = (nbal, levels) => ({ nbal, cls:[-1].concat(levels.map(q)) });
  const HI0=row(4,[3,7,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767,65535]), HI1=row(4,[3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,65535]),
        HI2=row(3,[3,5,7,9,15,31,65535]), HI3=row(2,[3,5,65535]);
  const LO0=row(4,[3,5,9,15,31,63,127,255,511,1023,2047,4095,8191,16383,32767]), LO1=row(3,[3,5,9,15,31,63,127]);
  const LS0=row(4,[3,5,7,9,15,31,63,127,255,511,1023,2047,4095,8191,16383]), LS1=row(3,[3,5,9,15,31,63,127]), LS2=row(2,[3,5,9]);
  const rep = (r, n) => Array(n).fill(r);
  const TABLES = [
    [].concat(rep(HI0,3), rep(HI1,8), rep(HI2,12), rep(HI3,4)),   // B.2a: 27 subbands
    [].concat(rep(HI0,3), rep(HI1,8), rep(HI2,12), rep(HI3,7)),   // B.2b: 30
    [].concat(rep(LO0,2), rep(LO1,6)),                            // B.2c: 8
    [].concat(rep(LO0,2), rep(LO1,10)),                           // B.2d: 12
    [].concat(rep(LS0,4), rep(LS1,7), rep(LS2,19)),               // MPEG-2 low sampling rates (13818-3 B.1): 30
  ];
  function pickTable(h){
    if(h.lsf) return TABLES[4];
    const perCh = h.kbps / h.channels;
    if((h.sampleRate===48000 && perCh>=56) || (perCh>=56 && perCh<=80)) return TABLES[0];
    if(h.sampleRate!==48000 && perCh>=96) return TABLES[1];
    if(h.sampleRate!==32000 && perCh<=48) return TABLES[2];
    return TABLES[3];
  }
  const SCALE = new Float64Array(64); for(let i=0;i<63;i++) SCALE[i]=Math.pow(2, 1-i/3);   // index 63 is not allowed: silence
  // Synthesis window D[i] of the standard (Table 3-B.3), in units of 1/65536
  const WIN = new Float64Array([0,-1,-1,-1,-1,-1,-1,-2,-2,-2,-2,-3,-3,-4,-4,-5,-5,-6,-7,-7,-8,-9,-10,-11,-13,-14,-16,-17,-19,-21,-24,-26,-29,-31,-35,-38,-41,-45,-49,-53,-58,-63,-68,-73,-79,-85,-91,-97,-104,-111,-117,-125,-132,-139,-147,-154,-161,-169,-176,-183,-190,-196,-202,-208,213,218,222,225,227,228,228,227,224,221,215,208,200,189,177,163,146,127,106,83,57,29,-2,-36,-72,-111,-153,-197,-244,-294,-347,-401,-459,-519,-581,-645,-711,-779,-848,-919,-991,-1064,-1137,-1210,-1283,-1356,-1428,-1498,-1567,-1634,-1698,-1759,-1817,-1870,-1919,-1962,-2001,-2032,-2057,-2075,-2085,-2087,-2080,-2063,2037,2000,1952,1893,1822,1739,1644,1535,1414,1280,1131,970,794,605,402,185,-45,-288,-545,-814,-1095,-1388,-1692,-2006,-2330,-2663,-3004,-3351,-3705,-4063,-4425,-4788,-5153,-5517,-5879,-6237,-6589,-6935,-7271,-7597,-7910,-8209,-8491,-8755,-8998,-9219,-9416,-9585,-9727,-9838,-9916,-9959,-9966,-9935,-9863,-9750,-9592,-9389,-9139,-8840,-8492,-8092,-7640,-7134,6574,5959,5288,4561,3776,2935,2037,1082,70,-998,-2122,-3300,-4533,-5818,-7154,-8540,-9975,-11455,-12980,-14548,-16155,-17799,-19478,-21189,-22929,-24694,-26482,-28289,-30112,-31947,-33791,-35640,-37489,-39336,-41176,-43006,-44821,-46617,-48390,-50137,-51853,-53534,-55178,-56778,-58333,-59838,-61289,-62684,-64019,-65290,-66494,-67629,-68692,-69679,-70590,-71420,-72169,-72835,-73415,-73908,-74313,-74630,-74856,-74992,75038,74992,74856,74630,74313,73908,73415,72835,72169,71420,70590,69679,68692,67629,66494,65290,64019,62684,61289,59838,58333,56778,55178,53534,51853,50137,48390,46617,44821,43006,41176,39336,37489,35640,33791,31947,30112,28289,26482,24694,22929,21189,19478,17799,16155,14548,12980,11455,9975,8540,7154,5818,4533,3300,2122,998,-70,-1082,-2037,-2935,-3776,-4561,-5288,-5959,6574,7134,7640,8092,8492,8840,9139,9389,9592,9750,9863,9935,9966,9959,9916,9838,9727,9585,9416,9219,8998,8755,8491,8209,7910,7597,7271,6935,6589,6237,5879,5517,5153,4788,4425,4063,3705,3351,3004,2663,2330,2006,1692,1388,1095,814,545,288,45,-185,-402,-605,-794,-970,-1131,-1280,-1414,-1535,-1644,-1739,-1822,-1893,-1952,-2000,2037,2063,2080,2087,2085,2075,2057,2032,2001,1962,1919,1870,1817,1759,1698,1634,1567,1498,1428,1356,1283,1210,1137,1064,991,919,848,779,711,645,581,519,459,401,347,294,244,197,153,111,72,36,2,-29,-57,-83,-106,-127,-146,-163,-177,-189,-200,-208,-215,-221,-224,-227,-228,-228,-227,-225,-222,-218,213,208,202,196,190,183,176,169,161,154,147,139,132,125,117,111,104,97,91,85,79,73,68,63,58,53,49,45,41,38,35,31,29,26,24,21,19,17,16,14,13,11,10,9,8,7,7,6,5,5,4,4,3,3,2,2,2,2,1,1,1,1,1,1].map(x=>x/65536));
  // 32-point DCT-II (Lee's algorithm): X[m] = sum S[k] cos(m(2k+1)pi/64)
  const DCT_COS = []; for(let n=32;n>=2;n>>=1){ const c=new Float64Array(n/2); for(let i=0;i<n/2;i++) c[i]=0.5/Math.cos((2*i+1)*Math.PI/(2*n)); DCT_COS[n]=c; }
  const SCR = []; for(let n=16;n>=1;n>>=1) SCR[n]=[new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  function dct(x, n, out){
    if(n===2){ const p=x[0], r=x[1]; out[0]=p+r; out[1]=(p-r)*DCT_COS[2][0]; return; }
    const h=n>>1, c=DCT_COS[n], t=SCR[h], a=t[0], b=t[1], A=t[2], B=t[3];
    for(let i=0;i<h;i++){ const p=x[i], r=x[n-1-i]; a[i]=p+r; b[i]=(p-r)*c[i]; }
    dct(a, h, A); dct(b, h, B);
    for(let i=0;i<h-1;i++){ out[2*i]=A[i]; out[2*i+1]=B[i]+B[i+1]; }
    out[n-2]=A[h-1]; out[n-1]=B[h-1];
  }
  function Synth(){
    const V=new Float64Array(1024), X=new Float64Array(32); let off=0;
    // 32 subband samples in, 32 PCM samples out at out[pos]
    this.run = (S, out, pos) => {
      dct(S, 32, X);
      off = (off-64) & 1023;
      for(let i=0;i<16;i++) V[off+i]=X[16+i];
      V[off+16]=0;   // X[32] is always 0
      for(let i=17;i<=48;i++) V[off+i]=-X[48-i];
      for(let i=49;i<64;i++) V[off+i]=-X[i-48];
      for(let j=0;j<32;j++){
        let s=0;
        for(let i=0;i<8;i++){ s += WIN[i*64+j]*V[(off+i*128+j)&1023] + WIN[i*64+32+j]*V[(off+i*128+96+j)&1023]; }
        out[pos+j]=s;
      }
    };
  }
  function Bits(u, o, end){ this.u=u; this.p=o*8; this.end=end*8; }
  Bits.prototype.read = function(n){ let v=0; while(n--){ const p=this.p++; v = (v<<1) | (p<this.end ? (this.u[p>>3]>>(7-(p&7)))&1 : 0); } return v>>>0; };

  function decodeMpeg(u, start, end){
    const first=firstFrame(u, start, end, 65536);
    if(!first) fail("no MPEG audio frames");
    if(first.h.layer!==2) fail("MPEG layer "+first.h.layer+" is not decoded here");
    const sampleRate=first.h.sampleRate, nch=first.h.channels;
    let cap=Math.min(MAX_SAMPLES, Math.ceil((end-start)/Math.max(24, first.h.size-1))*1152+1152);
    let outs=[]; for(let c=0;c<nch;c++) outs.push(new Float32Array(cap));
    const syn=[new Synth(), new Synth()], S=new Float64Array(32), blk=new Float64Array(32);
    const alloc=[new Int8Array(32), new Int8Array(32)], scf=[[],[]], sam=[[],[]];
    for(let c=0;c<2;c++) for(let s=0;s<32;s++){ scf[c].push(new Int8Array(3)); sam[c].push(new Float64Array(3)); }
    let o=first.o, n=0;
    while(o+4<=end){
      const h=header(u, o);
      if(!h || h.layer!==2 || !h.size || h.sampleRate!==sampleRate || o+h.size>end){
        if(h && h.layer===2 && h.size && o+h.size>end) break;   // the last frame is cut short
        o++; continue;                                           // lost: look for the next frame
      }
      if(n+1152 > cap){ if(cap>=MAX_SAMPLES) break; cap=Math.min(MAX_SAMPLES, cap*2); outs=outs.map(a=>{ const b=new Float32Array(cap); b.set(a); return b; }); }
      const b=new Bits(u, o+4+(h.crc?2:0), o+h.size), ch=h.channels, tab=pickTable(h), sbl=tab.length;
      const bound = h.mode===1 ? Math.min(sbl, (h.ext+1)*4) : (ch===1 ? sbl : sbl);
      for(let s=0;s<sbl;s++){
        const r=tab[s];
        if(s<bound) for(let c=0;c<ch;c++) alloc[c][s]=r.cls[b.read(r.nbal)];
        else { const v=r.cls[b.read(r.nbal)]; alloc[0][s]=alloc[1][s]=v; }
      }
      const scfsi=[[],[]];
      for(let s=0;s<sbl;s++) for(let c=0;c<ch;c++) if(alloc[c][s]>=0) scfsi[c][s]=b.read(2);
      for(let s=0;s<sbl;s++) for(let c=0;c<ch;c++) if(alloc[c][s]>=0){
        const f=scf[c][s];
        switch(scfsi[c][s]){
          case 0: f[0]=b.read(6); f[1]=b.read(6); f[2]=b.read(6); break;
          case 1: f[0]=f[1]=b.read(6); f[2]=b.read(6); break;
          case 2: f[0]=f[1]=f[2]=b.read(6); break;
          default: f[0]=b.read(6); f[1]=f[2]=b.read(6);
        }
      }
      const readTriplet = (k, dst) => {
        const [L, nb, grouped] = Q[k];
        if(grouped){ let v=b.read(nb); for(let i=0;i<3;i++){ const code=v%L; v=(v/L)|0; dst[i]=(2*code-(L-1))/L; } }
        else for(let i=0;i<3;i++) dst[i]=(2*b.read(nb)-(L-1))/L;
      };
      for(let gr=0; gr<12; gr++){
        const part=gr>>2;
        for(let s=0;s<sbl;s++){
          if(s<bound){ for(let c=0;c<ch;c++){ const k=alloc[c][s]; if(k>=0) readTriplet(k, sam[c][s]); else sam[c][s].fill(0); } }
          else { const k=alloc[0][s]; if(k>=0){ readTriplet(k, sam[0][s]); sam[1][s].set(sam[0][s]); } else { sam[0][s].fill(0); sam[1][s].fill(0); } }
        }
        for(let c=0;c<nch;c++){
          for(let i=0;i<3;i++){
            for(let s=0;s<32;s++) S[s] = (s<sbl && alloc[c][s]>=0) ? sam[c][s][i]*SCALE[scf[c][s][part]] : 0;
            syn[c].run(S, blk, 0);
            outs[c].set(blk, n+gr*96+i*32);
          }
        }
      }
      n+=1152; o+=h.size;
    }
    if(!n) fail("no MPEG audio frames");
    return { sampleRate, channels:outs.map(a=>a.subarray(0, n)) };
  }

  /* ---------- PCM, A-law, µ-law, ADPCM ---------- */
  function newOut(nch, frames){ if(nch<1 || nch>MAX_CH) fail("channels"); if(frames>MAX_SAMPLES) fail("too long"); const a=[]; for(let c=0;c<nch;c++) a.push(new Float32Array(frames)); return a; }
  function alaw(v){ v^=0x55; const s=v&0x80, e=(v>>4)&7, m=v&15; let x = e ? ((m<<4)+0x108)<<(e-1) : (m<<4)+8; return (s ? x : -x)/32768; }
  function ulaw(v){ v=~v&255; const s=v&0x80, e=(v>>4)&7, m=v&15; const x=(((m<<3)+0x84)<<e)-0x84; return (s ? -x : x)/32768; }
  const ALAW=new Float32Array(256), ULAW=new Float32Array(256); for(let i=0;i<256;i++){ ALAW[i]=alaw(i); ULAW[i]=ulaw(i); }
  /* Interleaved samples: kind int|uint|float|alaw|ulaw, bytes per sample, big-endian or not */
  function pcm(u, start, len, nch, kind, bytes, big){
    if(!(bytes>=1 && bytes<=8) || nch<1 || !(len>0) || start+len>u.length) fail("no samples");
    const frames=Math.floor(len/(bytes*nch)), out=newOut(nch, frames), dv=new DataView(u.buffer, u.byteOffset+start, frames*bytes*nch);
    let p=0;
    for(let i=0;i<frames;i++) for(let c=0;c<nch;c++, p+=bytes){
      let v;
      if(kind==="float"){ v = bytes===8 ? dv.getFloat64(p, !big) : dv.getFloat32(p, !big); v = v>1 ? 1 : v<-1 ? -1 : v===v ? v : 0; }   // a damaged file must not blast the speakers
      else if(kind==="alaw") v=ALAW[dv.getUint8(p)];
      else if(kind==="ulaw") v=ULAW[dv.getUint8(p)];
      else if(bytes===1) v = kind==="uint" ? (dv.getUint8(p)-128)/128 : dv.getInt8(p)/128;
      else if(bytes===2) v=dv.getInt16(p, !big)/32768;
      else if(bytes===3){ const b0=dv.getUint8(p), b1=dv.getUint8(p+1), b2=dv.getUint8(p+2); let x = big ? (b0<<16)|(b1<<8)|b2 : (b2<<16)|(b1<<8)|b0; if(x&0x800000) x-=0x1000000; v=x/8388608; }
      else v=dv.getInt32(p, !big)/2147483648;
      out[c][i]=v;
    }
    return out;
  }
  const IMA_STEP=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
  const IMA_IDX=[-1,-1,-1,-1,2,4,6,8];
  const clamp16 = v => v<-32768 ? -32768 : v>32767 ? 32767 : v;
  function imaAdpcm(u, start, len, nch, align){
    if(align<4*nch) fail("block");
    const per=(align/nch-4)*2+1, blocks=Math.floor(len/align), out=newOut(nch, blocks*per);
    for(let k=0;k<blocks;k++){
      const b=start+k*align, base=k*per;
      for(let c=0;c<nch;c++){
        let pred=(le16(u,b+4*c)<<16)>>16, idx=Math.min(88, u[b+4*c+2]); out[c][base]=pred/32768;
        let n=1;
        for(let g=0; n<per; g++){
          const gp=b+4*nch+(g*nch+c)*4;
          for(let j=0;j<8 && n<per;j++,n++){
            const nib=(u[gp+(j>>1)]>>((j&1)*4))&15, st=IMA_STEP[idx];
            const d=((2*(nib&7)+1)*st)>>3;
            pred=clamp16(nib&8 ? pred-d : pred+d); idx=Math.min(88, Math.max(0, idx+IMA_IDX[nib&7]));
            out[c][base+n]=pred/32768;
          }
        }
      }
    }
    return out;
  }
  const MS_ADAPT=[230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230];
  function msAdpcm(u, start, len, nch, align, fmt, fmtLen){
    const per = fmtLen>=22 ? le16(u, fmt+18) : 0, ncoef = fmtLen>=24 ? le16(u, fmt+20) : 0;
    if(!per || !ncoef || fmtLen<22+ncoef*4 || align<7*nch) fail("ms adpcm");
    const c1=[], c2=[]; for(let i=0;i<ncoef;i++){ c1.push((le16(u,fmt+22+4*i)<<16)>>16); c2.push((le16(u,fmt+24+4*i)<<16)>>16); }
    const blocks=Math.floor(len/align), out=newOut(nch, blocks*per);
    for(let k=0;k<blocks;k++){
      const b=start+k*align, base=k*per, st=[];
      for(let c=0;c<nch;c++){
        const pi=Math.min(ncoef-1, u[b+c]), s16=o=>(le16(u,o)<<16)>>16;
        st.push({ a:c1[pi], b:c2[pi], d:s16(b+nch+2*c), s1:s16(b+3*nch+2*c), s2:s16(b+5*nch+2*c) });
        out[c][base]=st[c].s2/32768; if(per>1) out[c][base+1]=st[c].s1/32768;
      }
      let p=b+7*nch, n=2, c=0;
      while(n<per && p<b+align){
        for(let half=0; half<2; half++){
          const nib=half ? u[p]&15 : u[p]>>4, s=st[c], sn=nib&8 ? nib-16 : nib;
          const v=clamp16(((s.s1*s.a + s.s2*s.b)>>8) + sn*s.d);
          s.s2=s.s1; s.s1=v; s.d=Math.max(16, (MS_ADAPT[nib]*s.d)>>8);
          if(n<per) out[c][base+n]=v/32768;
          if(++c===nch){ c=0; n++; }
        }
        p++;
      }
    }
    return out;
  }

  /* ---------- containers ---------- */
  function riff(u){
    if(u.length<12) return null;
    const id=tag(u,0); if((id!=="RIFF" && id!=="RF64" && id!=="BW64") || tag(u,8)!=="WAVE") return null;
    const r={ big64:id!=="RIFF" }; let o=12, ds64=0;
    while(o+8<=u.length){
      const ck=tag(u,o); let size=le32(u,o+4);
      if(ck==="ds64" && size>=24){ ds64 = le32(u,o+16) + le32(u,o+20)*4294967296; }
      if(ck==="data"){ if(r.big64 && size===0xFFFFFFFF) size=ds64; r.data=o+8; r.len=Math.min(size || u.length, u.length-o-8); if(r.fmt) break; }
      if(ck==="fmt " && size>=16){ r.fmt=o+8; r.fmtLen=size; r.tag=le16(u,o+8); r.nch=le16(u,o+10); r.rate=le32(u,o+12); r.align=le16(u,o+20); r.bits=le16(u,o+22);
        if(r.tag===0xFFFE && size>=40) r.tag=le16(u,o+32); }
      if(r.fmt && r.data) break;
      o += 8 + size + (size&1);
    }
    return r.fmt && r.data!==undefined ? r : null;
  }
  function ext80(u, o){   // IEEE 754 80-bit extended (AIFF sample rate)
    const e=((u[o]&127)<<8)|u[o+1], m=be32(u,o+2)*4294967296+be32(u,o+6);
    return (u[o]&128 ? -1 : 1) * m * Math.pow(2, e-16383-63);
  }
  function aiff(u){
    if(u.length<12 || tag(u,0)!=="FORM" || (tag(u,8)!=="AIFF" && tag(u,8)!=="AIFC")) return null;
    const r={ aifc:tag(u,8)==="AIFC", codec:"NONE" }; let o=12;
    while(o+8<=u.length){
      const ck=tag(u,o), size=be32(u,o+4);
      if(ck==="COMM" && size>=18){ r.nch=be16(u,o+8); r.frames=be32(u,o+10); r.bits=be16(u,o+14); r.rate=ext80(u,o+16); if(r.aifc && size>=22) r.codec=tag(u,o+26); }
      if(ck==="SSND" && size>=8){ r.data=o+16+be32(u,o+8); r.len=Math.max(0, Math.min(size-8, u.length-r.data)); }
      o += 8 + size + (size&1);
    }
    return r.nch && r.data!==undefined ? r : null;
  }

  function sniff(u){
    const w=riff(u);
    if(w){
      if(w.tag===0x55) return { native:[w.data, w.len] };   // MP3 inside a WAV: the browser decodes the MP3 itself
      if(w.tag===0x50 || w.tag===2 || w.tag===0x11 || (w.tag===3 && w.bits===64) || w.big64) return { js:"wav" };
      return null;
    }
    if(aiff(u)) return { js:"aiff" };
    if(u.length<4 || ["fLaC","OggS","\x1aE\xdf\xa3"].includes(tag(u,0)) || (u.length>8 && tag(u,4)==="ftyp")) return null;   // FLAC, Ogg, WebM, MP4
    const f=firstFrame(u, skipId3(u, 0), u.length, 4096);
    if(f && f.h.layer===2) return { js:"mpeg" };
    return null;
  }
  function decode(u){
    const r=decodeAny(u);
    if(r.native) return r;
    if(!(r.sampleRate>=3000 && r.sampleRate<=768000) || !r.channels.length || !r.channels[0].length) fail("not playable");
    return r;
  }
  function decodeAny(u){
    const w=riff(u);
    if(w){
      if(w.tag===0x50){
        const f=firstFrame(u, w.data, w.data+w.len, 65536);
        if(f && f.h.layer!==2) return { native:[w.data, w.len] };
        return decodeMpeg(u, w.data, w.data+w.len);
      }
      const rate=w.rate; let ch;
      if(w.tag===1) ch=pcm(u, w.data, w.len, w.nch, w.bits<=8 ? "uint" : "int", Math.ceil(w.bits/8), false);
      else if(w.tag===3) ch=pcm(u, w.data, w.len, w.nch, "float", w.bits===64 ? 8 : 4, false);
      else if(w.tag===6) ch=pcm(u, w.data, w.len, w.nch, "alaw", 1, false);
      else if(w.tag===7) ch=pcm(u, w.data, w.len, w.nch, "ulaw", 1, false);
      else if(w.tag===0x11) ch=imaAdpcm(u, w.data, w.len, w.nch, w.align);
      else if(w.tag===2) ch=msAdpcm(u, w.data, w.len, w.nch, w.align, w.fmt, w.fmtLen);
      else fail("WAV format "+w.tag);
      return { sampleRate:rate, channels:ch };
    }
    const a=aiff(u);
    if(a){
      const c=a.codec.toLowerCase(), by=Math.ceil(a.bits/8);
      const len=Math.min(a.len, a.frames*a.nch*(c==="alaw"||c==="ulaw" ? 1 : c==="fl32" ? 4 : c==="fl64" ? 8 : by));
      let ch;
      if(c==="none" || c==="twos") ch=pcm(u, a.data, len, a.nch, "int", by, true);
      else if(c==="sowt") ch=pcm(u, a.data, len, a.nch, "int", by, false);
      else if(c==="in24") ch=pcm(u, a.data, len, a.nch, "int", 3, true);
      else if(c==="in32") ch=pcm(u, a.data, len, a.nch, "int", 4, true);
      else if(c==="fl32") ch=pcm(u, a.data, len, a.nch, "float", 4, true);
      else if(c==="fl64") ch=pcm(u, a.data, len, a.nch, "float", 8, true);
      else if(c==="alaw") ch=pcm(u, a.data, len, a.nch, "alaw", 1, true);
      else if(c==="ulaw") ch=pcm(u, a.data, len, a.nch, "ulaw", 1, true);
      else if(c==="raw ") ch=pcm(u, a.data, len, a.nch, "uint", 1, true);
      else fail("AIFF compression "+a.codec);
      return { sampleRate:a.rate, channels:ch };
    }
    return decodeMpeg(u, skipId3(u, 0), u.length);
  }
  return { sniff, decode };
}
/* Decodes a stored file into an AudioBuffer of ctx (an AudioContext or OfflineAudioContext). What the browser cannot
   decode (MP2, broadcast WAV, AIFF in Chrome/Firefox…) goes to AudioCodecs in a worker, so the board never freezes. */
const Codecs = (() => {
  let lib=null, worker=null, seq=0; const jobs=new Map();
  function sniff(u){ try{ return (lib || (lib=AudioCodecs())).sniff(u); }catch(e){ return null; } }
  function getWorker(){
    if(worker) return worker;
    const src = "var C=("+AudioCodecs+")();self.onmessage=function(e){var id=e.data.id,r;"
      + "try{r=C.decode(new Uint8Array(e.data.buf));}catch(x){self.postMessage({id:id,error:String(x&&x.message||x)});return;}"
      + "if(r.native){var u=new Uint8Array(e.data.buf),b=u.slice(r.native[0],r.native[0]+r.native[1]).buffer;self.postMessage({id:id,native:b},[b]);return;}"
      + "self.postMessage({id:id,sampleRate:r.sampleRate,channels:r.channels},r.channels.map(function(c){return c.buffer;}));};";
    worker = new Worker(URL.createObjectURL(new Blob([src], { type:"text/javascript" })));
    worker.onmessage = e => { const j=jobs.get(e.data.id); if(!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data); };
    worker.onerror = e => { for(const j of jobs.values()) j.rej(new Error(e.message||"error del decodificador")); jobs.clear(); worker=null; };
    return worker;
  }
  const native = (ctx, ab) => new Promise((res,rej)=>{ const r=ctx.decodeAudioData(ab, res, rej); if(r && r.then) r.then(res,rej); });
  function toBuffer(ctx, r){
    let rate=r.sampleRate, chans=r.channels, buf;
    try{ buf=ctx.createBuffer(chans.length, chans[0].length, rate); }
    catch(e){   // a browser that refuses this sample rate: resample (linear) to the context's own
      const k=rate/ctx.sampleRate, n=Math.floor(chans[0].length/k);
      chans=chans.map(c=>{ const o=new Float32Array(n); for(let i=0;i<n;i++){ const x=i*k, j=Math.floor(x), f=x-j; o[i]=c[j]*(1-f)+(c[j+1]??c[j])*f; } return o; });
      rate=ctx.sampleRate; buf=ctx.createBuffer(chans.length, n, rate);
    }
    chans.forEach((c,i)=>buf.getChannelData(i).set(c));
    return buf;
  }
  async function decode(ab, ctx){
    const s=sniff(new Uint8Array(ab));
    if(!s) return native(ctx, ab);
    if(s.native) return native(ctx, ab.slice(s.native[0], s.native[0]+s.native[1]));
    const r = await new Promise((res,rej)=>{ const id=++seq; jobs.set(id,{res,rej}); getWorker().postMessage({ id, buf:ab }, [ab]); });
    return r.native ? native(ctx, r.native) : toBuffer(ctx, r);
  }
  return { decode, sniff };
})();

/* ------------------------------- audio ------------------------------- */
const Audio_ = (() => {
  let ctx=null, master=null, keep=null;
  let ran=false, away=false, back=0;   // the context has sounded / went to the background since / when the page came back
  const buffers = new Map();   // blobKey -> AudioBuffer
  const decoding = new Map();  // blobKey -> Promise
  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping} (+ el, stream for long audio)
  // Audio longer than LONG_SEC is played streamed from the stored file instead of being decoded whole:
  // decoding one hour would take over 1 GB of memory. Starting takes a few hundredths of a second more.
  const unplayable = new Set();   // files that are here but neither the browser nor Codecs can decode
  const LONG_SEC = 300, streams = new Map();   // blobKey -> { url, duration, stream:true }
  // Decoded audio takes ~10 MB per stereo minute: keep a budget and drop the least recently used
  const lastUse = new Map(); let protect = new Set();
  const BUDGET = (() => { const gb=navigator.deviceMemory||4, mobile=/Android|iPhone|iPad/i.test(navigator.userAgent); return Math.round(Math.min(mobile?256:768, Math.max(96, gb*64))*1048576); })();
  const bytesOf = b => b.length*b.numberOfChannels*4;
  function used(){ let n=0; for(const b of buffers.values()) n+=bytesOf(b); return n; }
  function enforce(){
    let total=used(); if(total<=BUDGET) return;
    const keys=[...buffers.keys()].filter(k=>!protect.has(k) && !voices.some(v=>v.key===k)).sort((a,b)=>(lastUse.get(a)||0)-(lastUse.get(b)||0));
    for(const k of keys){ if(total<=BUDGET) break; total-=bytesOf(buffers.get(k)); buffers.delete(k); lastUse.delete(k); }
  }
  function ensure(){
    if(ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint:"interactive" }); ran=false;
    const c=ctx; c.onstatechange=()=>{ if(c!==ctx) return; if(c.state==="running") ran=true; else if(ran) away=true; };
    master = ctx.createGain(); master.gain.value = masterLevel(); master.connect(ctx.destination);
    if(DEV.sinkId && ctx.setSinkId) ctx.setSinkId(DEV.sinkId).catch(()=>{});
    if(set().keepAlive) startKeepAlive();
    return ctx;
  }
  function startKeepAlive(){ try{ if(keep||!ctx) return; const o=ctx.createConstantSource(); const g=ctx.createGain(); g.gain.value=0; o.connect(g).connect(ctx.destination); o.start(); keep={o,g}; }catch(e){} }
  function stopKeepAlive(){ try{ keep&&keep.o.stop(); }catch(e){} keep=null; }
  /* Back from another app (or after a call, Siri, the lock screen), iOS can leave the context «interrupted» or «suspended»
     and refuse resume(), or say «running» with its clock stopped: nothing sounds and the time bars do not move (WebKit bugs
     217606, 273511). The first touch after that builds a new context (it has to be inside a touch to be allowed to sound);
     decoded audio is kept, so nothing is decoded again. What was sounding on the dead context is dropped (it was silent). */
  function rebuild(){
    const old=ctx; stopPreview();
    for(const v of voices.splice(0)){
      try{ if(v.stream){ v.done=true; clearInterval(v.timer); v.el.pause(); v.el.removeAttribute("src"); v.el.load(); } else { v.src.onended=null; v.src.stop(); } }catch(_){}
    }
    ctx=null; master=null; keep=null; away=false;
    if(old){ old.onstatechange=null; try{ old.close().catch(()=>{}); }catch(_){} }
    ensure(); UI.onVoices();
  }
  function unlock(){
    ensure();
    // something sounding on a context that says it runs is left alone until the check below says its clock is stopped
    if(away && !(ctx.state==="running" && voices.some(v=>!v.stopping && !v.paused) && performance.now()-back<700)) rebuild();
    if(ctx.state!=="running") ctx.resume().catch(()=>{});
  }
  /* The page went to the background or came back: resume quietly, then check that the clock really runs */
  function onShown(visible){
    if(!ctx) return;
    if(!visible){ if(ran || ctx.state==="running") away=true; return; }
    back=performance.now();
    if(ctx.state!=="running") ctx.resume().catch(()=>{});
    const c=ctx, t0=c.currentTime;
    setTimeout(()=>{ if(c===ctx && document.visibilityState==="visible" && c.state==="running" && c.currentTime>t0) away=false; }, 600);
  }
  async function decode(key){
    if(!key) return null;
    if(buffers.has(key)) return buffers.get(key);
    if(streams.has(key)) return streams.get(key);
    if(decoding.has(key)) return decoding.get(key);
    const p = (async()=>{
      const blob = await IDB.get("blobs", key);
      if(!blob) return null;
      ensure();
      if(blob.size > 4*1048576){   // big enough to be long: ask the file its duration first (no decoding)
        const d = await mediaDuration(blob);
        if(d > LONG_SEC){ const info={ url:URL.createObjectURL(blob), duration:d, stream:true }; streams.set(key, info); return info; }
      }
      let buf; try{ buf = await Codecs.decode(await blob.arrayBuffer(), ctx); }catch(e){ unplayable.add(key); throw e; }
      unplayable.delete(key); buffers.set(key, buf); lastUse.set(key, performance.now()); enforce(); return buf;
    })().catch(e=>{ console.warn("decode",key,e); return null; }).finally(()=>decoding.delete(key));
    decoding.set(key,p); return p;
  }
  function forget(key){ buffers.delete(key); const st=streams.get(key); if(st && !voices.some(v=>v.key===key)){ URL.revokeObjectURL(st.url); streams.delete(key); } }
  function evictExcept(keep){ for(const k of [...buffers.keys()]) if(!keep.has(k) && !voices.some(v=>v.key===k)) buffers.delete(k); }
  function fadeOut(v, ms){
    if(v.stopping) return; v.stopping=true;
    if(v.ducker) applyDuck();
    if(v.paused){   // already silent: it just goes away
      if(v.stream) v.finish(); else { const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); try{ v.dg.disconnect(); }catch(_){} UI.onVoices(); }
      return;
    }
    const t=ctx.currentTime, d=Math.max(0.004, ms/1000);
    if(v.stream){ try{ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t+d); }catch(e){} setTimeout(()=>v.finish(), d*1000+30); return; }
    try{ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t+d); v.src.stop(t+d+0.02); }catch(e){ try{v.src.stop();}catch(_){} }
  }
  function playing(tileId){ return voices.filter(v=>v.tileId===tileId && !v.stopping); }
  const dbGain = db => Math.pow(10, db/20);
  /* Ducking: what was already sounding when a «ducking» jingle starts goes down to the set level and comes back when it ends.
     A jingle fired afterwards is a deliberate choice and plays at full level (except the bed launched «in unison» with it). */
  function applyDuck(){
    if(!ctx) return;
    const t=ctx.currentTime, st=set(), live=new Set(voices.filter(v=>v.ducker && !v.stopping && !v.paused).map(v=>v.id));
    for(const v of voices){
      if(!v.dg) continue;
      let on=false; for(const id of v.duckedBy||[]) if(live.has(id)){ on=true; break; }
      const want = (!v.ducker && on) ? dbGain(st.duckDb) : 1;
      if(v.duckWant===want) continue;
      v.duckWant=want;
      const tc = Math.max(0.005, (want<1 ? st.duckAttackMs : st.duckReleaseMs)/1000/3);
      try{ v.dg.gain.cancelScheduledValues(t); v.dg.gain.setValueAtTime(v.dg.gain.value, t); v.dg.gain.setTargetAtTime(want, t, tc); }catch(e){}
    }
  }
  function bufferOf(tile){ const b=buffers.get(tile.blobKey) || streams.get(tile.blobKey); if(b) lastUse.set(tile.blobKey, performance.now()); return b; }
  /* Not decoded yet: decodes it and plays it if that was quick; otherwise says it is ready */
  function whenReady(tiles, again){
    const t0=performance.now();
    Promise.all(tiles.map(t=>decode(t.blobKey))).then(bs=>{
      const bad=tiles.find((t,i)=>!bs[i]), last=tiles[tiles.length-1];
      if(!bad){ if(performance.now()-t0<900) again(); else toast("«"+(last.name||last.file)+"» ya está listo: vuelve a tocar"); }
      else toast(loadingKeys.has(bad.blobKey)?"«"+(bad.name||bad.file)+"» todavía se está descargando"
        : unplayable.has(bad.blobKey) ? tr("«{1}» está en un formato de audio que Jinglera no puede reproducir. Conviértelo a MP3 o WAV.", bad.name||bad.file)
        : "No hay audio cargado para «"+(bad.name||bad.file)+"»", true);
    });
  }
  /* What is already sounding when a jingle starts: cut, fade or keep, as set. A «ducking» jingle never cuts: it plays over */
  function handleOthers(tile, except){
    const st=set();
    const others = voices.filter(v=>!except.has(v.tileId) && !v.stopping);
    if(!others.length || tile.mix==="always" || tile.duck || st.others==="mix") return;
    const ms = st.others==="cut" ? 8 : st.crossfadeMs;
    others.forEach(v=>{ const ot=findTile(v.tileId); if(ot && ot.t.mix==="always") return; fadeOut(v, ms); });
    // the fade is fade-out only: the new one starts at full level (unless the tile has its own fade-in)
  }
  function play(tile){
    unlock();
    const buf = bufferOf(tile);
    if(!buf){ whenReady([tile], ()=>play(tile)); return false; }
    const st = set();
    const mine = playing(tile.id);
    const pz = mine.find(v=>v.paused); if(pz){ resume(pz); return true; }   // touching a paused jingle carries on
    if(mine.length){
      const mode = tile.retap || st.retap;
      if(mode==="ignore") return true;
      if(mode==="stop"){ mine.forEach(v=>fadeOut(v, tile.fadeOut||st.stopFadeMs)); return true; }
      if(mode==="restart"){ mine.forEach(v=>fadeOut(v, 8)); }
    }
    handleOthers(tile, new Set([tile.id]));
    return !!start(tile, buf, ctx.currentTime);
  }
  /* Several jingles starting at exactly the same moment (a bed and an a cappella «in unison») */
  function playGroup(tiles){
    unlock();
    const bufs = tiles.map(bufferOf);
    if(bufs.some(b=>!b)){ whenReady(tiles, ()=>playGroup(tiles)); return false; }
    const ids = new Set(tiles.map(t=>t.id));
    voices.filter(v=>ids.has(v.tileId) && !v.stopping).forEach(v=>fadeOut(v, 8));
    handleOthers(tiles.find(t=>!t.duck) || tiles[0], ids);
    const when = ctx.currentTime + 0.01, duckIds=[];
    // the ducking ones first: the rest start already lowered under them
    tiles.map((t,i)=>[t,bufs[i]]).sort((x,y)=>(y[0].duck?1:0)-(x[0].duck?1:0)).forEach(([t,b])=>{ const v=start(t, b, when, t.duck ? [] : duckIds); if(v && t.duck) duckIds.push(v.id); });
    return true;
  }
  function start(tile, buf, now, duckedBy){
    { const live=voices.filter(v=>!v.stopping); if(live.length>=32) fadeOut(live[0], 30); }
    const src = buf.stream ? null : ctx.createBufferSource(); if(src) src.buffer = buf;
    const g = ctx.createGain(); const vol = (tile.vol ?? 1) * (tile.norm || 1);
    const dg = ctx.createGain();   // ducking stage
    const ducker = !!tile.duck, w0 = (!ducker && duckedBy && duckedBy.length) ? dbGain(set().duckDb) : 1;
    dg.gain.setValueAtTime(w0, now);
    const offset = clamp(tile.trimStart||0, 0, buf.duration);
    const end = tile.trimEnd>0 ? clamp(tile.trimEnd, offset, buf.duration) : buf.duration;
    const dur = Math.max(0.01, end-offset);
    const fadeInMs = tile.fadeIn||0;
    if(tile.loop && src){ src.loop=true; src.loopStart=offset; src.loopEnd=end; }
    if(fadeInMs>0){ g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now+fadeInMs/1000); } else g.gain.setValueAtTime(vol, now);
    g.connect(dg).connect(master);
    let an=null; if(set().pulse){ try{ an=ctx.createAnalyser(); an.fftSize=256; an.smoothingTimeConstant=0; g.connect(an); }catch(e){ an=null; } }
    const v = { id:uid(), tileId:tile.id, key:tile.blobKey, src, g, dg, an, ducker, duckWant:w0, duckedBy:new Set(ducker ? [] : duckedBy||[]), start:now, offset, dur, loop:!!tile.loop, stopping:false };
    if(ducker) for(const o of voices) if(!o.ducker && !o.stopping) o.duckedBy.add(v.id);   // lowers what is already sounding
    if(buf.stream){ if(armLoop && !tile.duck){ armLoop=false; v.loop=true; } return playStream(v, tile, buf, now, offset, end) && v; }
    src.connect(g);
    v.buf=buf; v.onend = src.onended = () => { const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); try{ dg.disconnect(); if(an) g.disconnect(an); }catch(_){} applyDuck(); UI.onVoices(); };
    if(armLoop && !tile.duck){ armLoop=false; v.loop=true; src.loop=true; }   // loop pressed beforehand
    src.loopStart=offset; src.loopEnd=end; v.end=end;
    src.start(now, offset); if(!v.loop) src.stop(now+dur);   // a later stop() replaces this one (loop on, or fade)
    voices.push(v); applyDuck(); UI.onVoices();
    return v;
  }
  /* Long audio: a media element reads the stored file while it plays; volume, fades, the mixer and the output are the same */
  function playStream(v, tile, info, now, offset, end){
    const el=new Audio(); el.preload="auto"; el.src=info.url;
    let node; try{ node=ctx.createMediaElementSource(el); }catch(e){ console.warn("stream", e); return false; }
    node.connect(v.g);
    Object.assign(v, { src:node, el, stream:true, end });
    v.finish=()=>{ if(v.done) return; v.done=true; clearInterval(v.timer);
      try{ el.pause(); el.removeAttribute("src"); el.load(); }catch(_){} try{ node.disconnect(); v.g.disconnect(); v.dg.disconnect(); }catch(_){}
      const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); applyDuck(); UI.onVoices(); };
    el.addEventListener("playing", ()=>{ v.start = ctx.currentTime - Math.max(0, el.currentTime - offset); }, { once:true });
    el.addEventListener("ended", ()=>{ if(v.loop && !v.stopping){ el.currentTime=v.offset; v.start=ctx.currentTime; el.play().catch(()=>{}); } else v.finish(); });
    el.addEventListener("error", ()=>v.finish());
    v.timer=setInterval(()=>{ if(v.done) return; if(el.currentTime >= end-0.03 && !el.paused){ if(v.loop && !v.stopping){ el.currentTime=v.offset; v.start=ctx.currentTime; } else v.finish(); } }, 40);
    try{ el.currentTime=offset; }catch(_){}
    el.play().catch(e=>{ console.warn("stream play", e); v.finish(); });
    voices.push(v); applyDuck(); UI.onVoices();
    return true;
  }
  /* Position (seconds from its start point) of a voice */
  function posOf(v){ if(v.paused) return v.pausedAt||0; const el=ctx.currentTime-v.start; return v.loop ? ((el%v.dur)+v.dur)%v.dur : clamp(el,0,v.dur); }
  /* Plays a buffer voice again from p (seek, resume): a new source on the same chain (volume, ducking, analyser) */
  function restartAt(v, p){
    const t=ctx.currentTime, old=v.src; old.onended=null; try{ old.stop(t); }catch(_){} try{ old.disconnect(); }catch(_){}
    const src=ctx.createBufferSource(); src.buffer=v.buf; src.loopStart=v.offset; src.loopEnd=v.end; src.loop=!!v.loop;
    src.connect(v.g); src.onended=v.onend; v.src=src;
    src.start(t, v.offset+p); if(!v.loop) src.stop(t+Math.max(0.01, v.dur-p));
    v.start=t-p;
  }
  function pause(v){
    if(!v || v.paused || v.stopping) return;
    v.pausedAt=posOf(v); v.paused=true;
    if(v.stream) v.el.pause(); else { v.src.onended=null; try{ v.src.stop(); }catch(_){} }
    applyDuck(); UI.onVoices();
  }
  function resume(v){
    if(!v || !v.paused) return;
    unlock();
    const p=v.pausedAt||0; v.paused=false;
    if(v.stream){ try{ v.el.currentTime=v.offset+p; }catch(_){} v.start=ctx.currentTime-p; v.el.play().catch(()=>{}); } else restartAt(v, p);
    applyDuck(); UI.onVoices();
  }
  /* A paused voice gets a new start point (in seconds of the file): it carries on from the same place, now counted from there */
  function moveStart(v, at){
    if(!v || !v.paused) return;
    const abs=v.offset+(v.pausedAt||0); at=clamp(at, 0, v.end-0.01);
    v.offset=at; v.dur=Math.max(0.01, v.end-at); v.pausedAt=clamp(abs-at, 0, v.dur);
    UI.onVoices();
  }
  /* Preview of part of an audio (waveform in the tile editor): one at a time, outside the board's voices */
  let pvw=null;
  function stopPreview(){ if(!pvw) return; const x=pvw; pvw=null; try{ x.src.onended=null; x.src.stop(); x.src.disconnect(); x.g.disconnect(); }catch(_){} }
  function preview(buf, from, to, vol){
    unlock();
    stopPreview(); if(!buf || buf.stream) return null;
    from=clamp(from, 0, buf.duration); to=clamp(to, from+0.01, buf.duration);
    const src=ctx.createBufferSource(); src.buffer=buf; const g=ctx.createGain(); g.gain.value=vol??1; src.connect(g).connect(master);
    const t0=ctx.currentTime, h={ t0, onend:null }; pvw={ src, g };
    src.onended=()=>{ if(pvw && pvw.src===src) pvw=null; try{ g.disconnect(); }catch(_){} if(h.onend) h.onend(); };
    src.start(t0, from, to-from); return h;
  }
  function seek(v, p){
    if(!v || v.stopping) return;
    p=clamp(p, 0, Math.max(0, v.dur-0.05));
    if(v.paused){ v.pausedAt=p; UI.onVoices(); return; }
    if(v.stream){ try{ v.el.currentTime=v.offset+p; }catch(_){} v.start=ctx.currentTime-p; } else restartAt(v, p);
    UI.onVoices();
  }
  /* The voice the loop button acts on: the latest one started that is still sounding */
  function current(){ let c=null; for(const v of voices) if(!v.stopping && (!c || v.start>=c.start)) c=v; return c; }
  /* Loop on/off for what is playing now (only this playback; the tile's own «loop» setting is not changed) */
  let armLoop=false;   // pressed with nothing playing: the next jingle fired loops
  const loopArmed = () => armLoop;
  function toggleLoop(){
    const v=current(); if(!v){ armLoop=!armLoop; return armLoop; }
    const t=ctx.currentTime;
    if(!v.loop){
      v.loop=true;
      if(!v.stream){ v.src.loop=true; v.src.stop(t+1e7); }
    } else {
      const el=t-v.start, pos=((el%v.dur)+v.dur)%v.dur;
      v.loop=false; v.start=t-pos;
      if(!v.stream){ v.src.loop=false; v.src.stop(t+Math.max(0.01, v.dur-pos)); }
    }
    return v.loop;
  }
  /* Current level (0…1) of what a tile sounds like, for the movement of the tile */
  const lvBuf = new Float32Array(256);
  function levelOf(tileId){
    let m=0;
    for(const v of voices){ if(v.tileId!==tileId || v.stopping || !v.an) continue;
      v.an.getFloatTimeDomainData(lvBuf); let q=0; for(let i=0;i<lvBuf.length;i++) q+=lvBuf[i]*lvBuf[i];
      const db=10*Math.log10(q/lvBuf.length+1e-12); m=Math.max(m, clamp((db+40)/34, 0, 1)); }
    return m;
  }
  function stopTile(tileId, ms){ playing(tileId).forEach(v=>fadeOut(v, ms ?? set().stopFadeMs)); }
  function stopAll(ms){ armLoop=false; const live=voices.filter(v=>!v.stopping); if(!live.length){ voices.forEach(v=>fadeOut(v,5)); return; } live.forEach(v=>fadeOut(v, ms)); }
  function setMaster(v){ if(master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); }
  function state(){ return voices; }
  function now(){ return ctx ? ctx.currentTime : 0; }
  function latencyInfo(){ if(!ctx) return "El audio se activa con el primer toque."; const b=(ctx.baseLatency||0)*1000, o=(ctx.outputLatency||0)*1000; return "Latencia del navegador: "+b.toFixed(1)+" ms"+(o?" + salida "+o.toFixed(1)+" ms":"")+" · "+ctx.sampleRate+" Hz"; }
  async function setSink(id){ ensure(); if(!ctx.setSinkId) throw new Error("Este navegador no permite elegir la salida"); await ctx.setSinkId(id||""); }
  const anyPlaying = () => voices.some(v=>!v.stopping);
  const full = () => used() >= BUDGET*0.9;
  function setProtect(keys){ protect = new Set(keys); }
  return { LONG_SEC, ensure, unlock, onShown, decode, forget, evictExcept, play, playGroup, levelOf, current, toggleLoop, loopArmed, posOf, pause, resume, moveStart, preview, stopPreview, seek, stopTile, stopAll, anyPlaying, full, setProtect, setMaster, state, now, playing, latencyInfo, setSink, startKeepAlive, stopKeepAlive, buffers, get ctx(){return ctx;} };
})();

function preloadAround(){
  if(!S) return;
  const mode = set().preload; const keys = new Set();
  // current panel first, then its neighbours (or all); stop when the memory budget is nearly full
  const V=PV();
  const idxs = mode==="all" ? [cur, ...V.map((_,i)=>i).filter(i=>i!==cur)] : mode==="page" ? [cur] : [cur, cur+1, cur-1];
  for(const i of idxs){ const p=V[i]; if(!p) continue; p.tiles.forEach(t=>t.blobKey&&keys.add(t.blobKey)); }
  const here = new Set((V[cur]||{tiles:[]}).tiles.map(t=>t.blobKey).filter(Boolean));
  if(LAZY_DL && provider && provider.fetchFile){ clearTimeout(preloadAround._t); preloadAround._t=setTimeout(()=>fetchMissingBlobs(), 600); }
  Audio_.setProtect(here);
  const order = [...keys];
  (async()=>{ for(const k of order){ if(!here.has(k) && Audio_.full()) break; const b=await Audio_.decode(k); if(b) updateDurationFor(k,b.duration); } })();
  if(mode!=="all") Audio_.evictExcept(keys);
}
function updateDurationFor(key, d){
  let changed=false;
  for(const a of S.audios) if(a.blobKey===key && Math.abs((a.duration||0)-d)>0.01){ a.duration=d; changed=true; refreshAudio(a); }
  if(changed) persistLocal();
}
/* Redraws every tile that holds this audio (name, duration, missing…) */
function refreshAudio(a){ for(const p of PV()) for(const t of p.tiles) if(t.audio===a.id) UI.updateTileMeta(t); }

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
    const a=newAudio({ name:stripExt(f.name), file:f.name, size:f.size, srcHash:f._fp||"" }); a.blobKey="u:"+uid();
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
  if(set().mp3Mode!=="off"){ const conv=[]; for(const f of list){ const c=isNew(f) ? await maybeMp3(f) : f; if(c!==f){ c._sub=f._sub; c._fp=f._fp; } conv.push(c); } list=conv; }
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
/* ------------------------------ Fonoteca ------------------------------ */
/* The audio a tile holds, or the audio itself */
const audioKey = x => isTile(x) ? x.audio : x.id;
/* Tiles (in any panel) that hold an audio */
function audioRefs(key){ const out=[]; for(const p of allPages()) for(const t of p.tiles) if(t.audio===key) out.push({p,t}); return out; }
async function tileToLibrary(id){ return removeTile(id); }
/* Puts an audio in the first free slot of a panel */
function placeInPanel(a, page){
  if(isTile(a)) a=a.A; if(!a) return null;
  let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
  if(fp<0){ toast(tr("El panel «{1}» está lleno ({2} casillas).", page.name, MAX_TILES), true); return null; }
  const t=newTile(a, fp); page.tiles.push(t); return t;
}
/* Choose audio of the Fonoteca for an empty tile (the first goes in that tile, the rest in the next free ones) */
function pickFromLibrary(page, pos){
  const sel=[]; let q="";
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Añadir desde la Fonoteca</h2></div><div class="sh-b">
      <input type="text" id="pf-q" placeholder="Buscar…" autocomplete="off" style="width:100%">
      <div class="pagelist" id="pf-l" style="max-height:50vh;overflow:auto"></div></div>
      <div class="sh-f"><span class="note" id="pf-n" style="flex:1"></span><button class="btn" id="pf-x">Cancelar</button><button class="btn pri" id="pf-ok" disabled>Añadir</button></div>`;
    const l=$("#pf-l",sh), ok=$("#pf-ok",sh), n=$("#pf-n",sh);
    const used=new Set(page.tiles.map(t=>t.audio));
    const draw=()=>{ l.innerHTML=""; const qq=q.toLowerCase();
      const list=S.audios.filter(a=>!qq || (a.name||a.file||"").toLowerCase().includes(qq)).sort((a,b)=>(a.name||a.file||"").localeCompare(b.name||b.file||"", LANG)).slice(0,300);
      if(!list.length) l.innerHTML='<div class="note">No hay audios con ese nombre.</div>';
      for(const a of list){ const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
        r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s"></span>';
        r.querySelector(".t").textContent=a.name||a.file; r.querySelector(".s").textContent=used.has(a.id)?tr("ya en este panel"):"";
        const cb=r.querySelector("input"); cb.checked=sel.includes(a.id);
        cb.onchange=()=>{ const i=sel.indexOf(a.id); if(cb.checked && i<0) sel.push(a.id); if(!cb.checked && i>=0) sel.splice(i,1); upd(); };
        l.appendChild(r); } };
    const upd=()=>{ ok.disabled=!sel.length; n.textContent=sel.length ? tr("{1} elegido(s)", sel.length) : ""; };
    $("#pf-q",sh).oninput=e=>{ q=e.target.value.trim(); draw(); };
    $("#pf-x",sh).onclick=close;
    ok.onclick=()=>{ close();
      checkpoint(tr("Añadir desde la Fonoteca a «{1}»", page.name));
      let k=0;
      for(const id of sel){ const a=audioById(id); if(!a) continue;
        let fp = k===0 && !page.tiles.some(t=>t.pos===pos) && pos<capOf(page) ? pos : freePos(page, pos);
        if(fp<0){ ensureRoom(page); fp=freePos(page, pos); }
        if(fp<0){ toast(tr("El panel «{1}» está lleno ({2} casillas).", page.name, MAX_TILES), true); break; }
        page.tiles.push(newTile(a, fp)); k++; }
      if(k){ touch(); render(); preloadAround(); toast(tr("{1} audio(s) añadidos desde la Fonoteca", k), false, { label:"Deshacer", fn:undo }); } };
    draw(); upd(); setTimeout(()=>$("#pf-q",sh).focus(),50);
  }, "small");
}
async function libraryToPanel(id, page){
  page=page||PV()[cur];
  const a=audioById(id); if(!a) return;
  checkpoint("Añadir «"+(a.name||a.file)+"» a «"+page.name+"»");
  placeInPanel(a, page);
  touch(); render(); preloadAround();
  toast("«"+(a.name||a.file)+"» añadido a «"+page.name+"»", false, { label:"Deshacer", fn:undo });
}
/* Takes an audio off a panel (all its tiles there). It stays in the Fonoteca */
function removeAudioFromPage(key, page){
  const gone=page.tiles.filter(t=>t.audio===key); if(!gone.length) return;
  gone.forEach(t=>Audio_.stopTile(t.id,30));
  page.tiles=page.tiles.filter(t=>t.audio!==key);
}
/* «Delete from Jinglera»: off the Fonoteca and every panel; the file goes to the trash after 12 s (can be undone) */
function deleteAudio(key){
  const a=audioById(key); if(!a) return;
  for(const p of allPages()){ p.tiles.filter(t=>t.audio===key).forEach(t=>Audio_.stopTile(t.id,30)); p.tiles=p.tiles.filter(t=>t.audio!==key); }
  Audio_.stopTile(a.id,30);
  S.audios=S.audios.filter(x=>x!==a);
  if(!a.missing && !S.audios.some(x=>fileKey(x) && fileKey(x)===fileKey(a))) trashAudioLater(a);
}
async function deleteFromLibrary(id){
  const a=audioById(id) || ((findTile(id)||{}).t||{}).A; if(!a) return;
  checkpoint("Eliminar «"+(a.name||a.file)+"»");
  deleteAudio(a.id); touch(); render();
  toast("«"+(a.name||a.file)+"» eliminado", false, { label:"Deshacer", fn:undo });
}
/* «Duplicate as an independent audio»: this tile gets its own copy of the audio (same file, its own settings) */
function duplicateAudio(tileId){
  const ft=findTile(tileId); if(!ft) return; const a=ft.t.A; if(!a) return;
  checkpoint("Duplicar «"+(a.name||a.file)+"»");
  const b=newAudio(JSON.parse(JSON.stringify(a))); b.id=uid(); b.name=(a.name||stripExt(a.file||""))+" (2)";
  S.audios.push(b); ft.t.audio=b.id;
  touch(); render();
  toast(tr("Esta casilla tiene ahora su propio audio, «{1}»: sus ajustes ya no cambian las demás casillas.", b.name), false, { label:"Deshacer", fn:undo });
  return b;
}
/* Every audio of the Fonoteca with the panels it is on */
function audioGroups(){
  const on=new Map(); for(const p of allPages()) for(const t of p.tiles){ if(!on.has(t.audio)) on.set(t.audio,[]); const l=on.get(t.audio); if(!l.includes(p)) l.push(p); }
  return S.audios.map(a=>({ k:a.id, t:a, pages:on.get(a.id)||[] }));
}
/* «+ Nuevo panel» from the Fonoteca: a new panel of the open show with these audios (its name is asked, with a default) */
async function newPanelWith(keys, ask=true){
  if(!openShow()) return null;
  let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++;
  const name=(ask ? (await promptDlg(tr("Nuevo panel"), tr("Panel {1}", n), tr("Crear")))||"" : tr("Panel {1}", n)).trim(); if(!name) return null;
  checkpoint("Nuevo panel «"+name+"»");
  const p=newPage(name); S.pages.push(p); let k=0;
  for(const id of keys){ const a=audioById(id); if(a && placeInPanel(a, p)) k++; }
  touch(); render(true); preloadAround();
  toast(tr("Panel «{1}» creado con {2} audio(s)", name, k), false, { label:"Deshacer", fn:undo });
  return p;
}
/* A tile (or the marked ones) dropped on «+» of the panel tabs: a new panel with them, opened. One undo step */
function newPanelFromTiles(ids){
  if(!openShow() || !ids.length) return;
  let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++; const name=tr("Panel {1}", n);
  const snap=snapS(), p=newPage(name); S.pages.push(p); let k=0;
  for(const id of ids){ const ft=findTile(id); if(!ft) continue; let fp=freePos(p); if(fp<0){ ensureRoom(p); fp=freePos(p); } if(fp<0) break;
    if(commitOp({ page:ft.p, tile:ft.t, idx:ft.t.pos }, { mode:"move", page:p, pos:fp })) k++; }
  checkpoint(tr("Nuevo panel «{1}»", name), snap); EditSel.clear(); cur=Math.max(0, PV().indexOf(p)); touch(); render(true); preloadAround();
  toast(tr("Panel «{1}» creado con {2} audio(s). Toca su nombre para cambiarlo.", name, k), false, { label:"Deshacer", fn:undo });
}
/* Checkboxes per panel: ticking adds the audio (or the selected ones) to that panel; unticking takes it off there */
function panelsDlg(keys, after){
  openSheet((sh, close)=>{
    const one = keys.length===1 ? audioById(keys[0]) : null;
    sh.innerHTML='<div class="sh-h"><h2 data-notr></h2></div><div class="sh-b"><p class="note" style="margin:0"></p><div class="pagelist" id="pd-l"></div></div><div class="sh-f">'+(one?'<button class="btn danger" id="pd-del">Eliminar de Jinglera…</button>':'')+'<span style="flex:1"></span><button class="btn" id="pd-new">+ Nuevo panel</button><button class="btn pri" id="pd-ok">Hecho</button></div>';
    $("h2",sh).textContent = one ? (one.name||stripExt(one.file||"")) : tr("{1} audios", keys.length);
    $("p",sh).textContent = one ? "Marca los paneles donde quieres este audio: se coloca en el primer hueco libre. Quitarlo de un panel no lo borra: sigue en la Fonoteca." : "Marca un panel para añadir allí los audios seleccionados o desmárcalo para quitarlos. Quitar de un panel no borra nada.";
    const l=$("#pd-l",sh);
    const draw=()=>{ l.innerHTML="";
      PV().forEach(p=>{
        const n=keys.filter(k=>p.tiles.some(t=>t.audio===k)).length;
        const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
        r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s" data-notr></span>';
        const ck=r.querySelector("input"); ck.checked = n===keys.length; ck.indeterminate = n>0 && n<keys.length;
        r.querySelector(".t").textContent=p.name; if(keys.length>1 && n) r.querySelector(".s").textContent=n+"/"+keys.length;
        ck.onchange=()=>{
          const on=ck.checked;
          checkpoint((on?"Añadir a «":"Quitar de «")+p.name+"»");
          for(const k of keys){ const a=audioById(k); if(!a) continue;
            if(on){ if(!p.tiles.some(t=>t.audio===k)) placeInPanel(a, p); }
            else removeAudioFromPage(k, p); }
          touch(); render(); preloadAround(); draw(); if(after) after();
        };
        l.appendChild(r);
      });
    };
    draw();
    $("#pd-ok",sh).onclick=close;
    $("#pd-new",sh).onclick=async()=>{ if(await newPanelWith(keys)){ draw(); if(after) after(); } };
    const d=$("#pd-del",sh); if(d) d.onclick=async()=>{ close(); if(await confirmDeleteAudios([keys[0]])){ checkpoint("Eliminar «"+(one.name||one.file)+"»"); deleteAudio(keys[0]); touch(); render(); if(after) after(); toast("«"+(one.name||one.file)+"» eliminado", false, { label:"Deshacer", fn:undo }); } };
  }, "small");
}
/* Asks before deleting audio from Jinglera (not needed for «remove from the panel») */
function confirmDeleteAudios(keys){
  const n=keys.length, a=n===1 ? audioById(keys[0]) : null, refs=keys.reduce((s,k)=>s+audioRefs(k).length,0);
  return confirmDlg(a ? tr("Eliminar «{1}» de Jinglera", a.name||a.file) : tr("Eliminar {1} audio(s) de Jinglera", n),
    (refs ? tr("Se quita de la Fonoteca y de sus {1} casilla(s) en los paneles.", refs) : tr("Se quita de la Fonoteca."))+" "+(provider && provider.trashFile ? tr("El archivo va a la papelera de {1} (se puede recuperar).", whereName()) : "")+" "+tr("Puedes deshacerlo."),
    "Eliminar", "Cancelar");
}
/* ---- duplicates: the same file must not end up twice in the Fonoteca ---- */
/* Fingerprint of a file's content: the first 128 bits of its SHA-256, in hex ("" if the browser cannot compute it) */
async function fingerprint(blob){
  try{ const h=new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())); return Array.from(h.slice(0,16), b=>b.toString(16).padStart(2,"0")).join(""); }
  catch(e){ return ""; }
}
/* Fingerprint and size of the copy of an audio stored on this device (null if it is not here). Blob keys never change content, so it is cached */
const storedFps=new Map();
async function storedFingerprint(a){
  if(!a.blobKey) return null;
  if(storedFps.has(a.blobKey)) return storedFps.get(a.blobKey);
  let b=null; try{ b=await IDB.get("blobs", a.blobKey); }catch(e){}
  const r = b ? { fp:await fingerprint(b), size:b.size } : null;
  if(r) storedFps.set(a.blobKey, r);
  return r;
}
/* The audio of the Fonoteca that already holds this file: the same original file (srcHash), or the same size and content,
   or the same name and size when its file is not on this device */
async function findSameAudio(blob, fp, name){
  const live=S.audios.filter(x=>!x.missing);
  if(fp){ const x=live.find(x=>x.srcHash===fp); if(x) return x; }
  for(const x of live){
    if(+x.size!==blob.size) continue;
    const st=await storedFingerprint(x);
    if(st && st.fp){ if(st.fp===fp) return x; continue; }
    if(name && x.file===name) return x;
  }
  return null;
}
/* Marks the files that are already in the Fonoteca (f._same = that audio) or repeated in the same batch (f._twin = fingerprint of the first) */
async function markDuplicates(list){
  const seen=new Set();
  for(const f of list){
    delete f._same; delete f._twin;
    f._fp = await fingerprint(f);
    if(f._fp && seen.has(f._fp)){ f._twin=f._fp; continue; }
    const a=await findSameAudio(f, f._fp, f.name);
    if(a) f._same=a; else if(f._fp) seen.add(f._fp);
  }
  return list.filter(f=>f._same || f._twin).length;
}
const dupNote = n => tr("{1} audio(s) ya estaban en tu Fonoteca y no se han duplicado", n);
/* Settings that make two audios with the same file sound and look the same (what a tile shows) */
const audioLook = a => JSON.stringify([a.name, a.color, a.vol, a.fadeIn, a.fadeOut, a.loop, a.trimStart, a.trimEnd, a.retap, a.mix, a.hotkey, a.duck, a.norm, a.nf]);
/* Audios of the Fonoteca repeated (same file content) that can go: [{keep, drop:[…]}].
   The one on most tiles stays; a copy goes if it is on no tile, or if it looks and sounds exactly like the one that stays
   (copies made on purpose with «Duplicar como audio independiente» have their own name or settings and stay) */
async function findRepeated(){
  const live=S.audios.filter(a=>!a.missing), parent=new Map(live.map(a=>[a,a]));
  const root=a=>{ while(parent.get(a)!==a) a=parent.get(a); return a; };
  const join=(a,b)=>{ const x=root(a), y=root(b); if(x!==y) parent.set(y,x); };
  const bySrc=new Map(); for(const a of live) if(a.srcHash){ if(bySrc.has(a.srcHash)) join(bySrc.get(a.srcHash), a); else bySrc.set(a.srcHash, a); }
  const bySize=new Map(); for(const a of live){ const k=+a.size||0; if(!k) continue; if(!bySize.has(k)) bySize.set(k,[]); bySize.get(k).push(a); }
  for(const same of bySize.values()){ if(same.length<2) continue;
    const info=[]; for(const a of same) info.push([a, await storedFingerprint(a)]);
    for(let i=0;i<info.length;i++) for(let j=i+1;j<info.length;j++){
      const [a,x]=info[i], [b,y]=info[j];
      if(x && y ? (x.fp && x.fp===y.fp) : (a.file && a.file===b.file)) join(a,b);
    } }
  const groups=new Map(); for(const a of live){ const r=root(a); if(!groups.has(r)) groups.set(r,[]); groups.get(r).push(a); }
  const refs=new Map(); for(const p of allPages()) for(const t of p.tiles) refs.set(t.audio, (refs.get(t.audio)||0)+1);
  const out=[];
  for(const g of groups.values()){ if(g.length<2) continue;
    const keep=g.reduce((m,a)=>(refs.get(a.id)||0)>(refs.get(m.id)||0)?a:m, g[0]);
    const drop=g.filter(a=>a!==keep && (!refs.get(a.id) || audioLook(a)===audioLook(keep)));
    if(drop.length) out.push({ keep, drop });
  }
  return out;
}
/* Removes the repeated copies: their tiles (in every show) now use the audio that stays, and their files go to the trash */
async function removeRepeated(groups){
  const n=groups.reduce((s,g)=>s+g.drop.length,0); if(!n) return;
  const ok=await confirmDlg(tr("Quitar {1} audio(s) repetido(s)", n),
    tr("Son copias del mismo archivo. De cada audio se queda uno, y las casillas que usaban las copias pasan a usar el que se queda.")+" "+(provider && provider.trashFile ? tr("Los archivos repetidos van a la papelera de {1} (se pueden recuperar).", whereName()) : "")+" "+tr("Puedes deshacerlo."),
    "Quitar los repetidos", "Cancelar");
  if(!ok) return;
  checkpoint(tr("Quitar {1} audio(s) repetido(s)", n));
  const now=Date.now();
  for(const {keep, drop} of groups) for(const d of drop){
    // a panel that already has the audio that stays loses the copy's tile; elsewhere the tile keeps its place with the audio that stays
    for(const x of S.shows) for(const p of x.pages){ const mine=p.tiles.filter(t=>t.audio===d.id); if(!mine.length) continue;
      mine.forEach(t=>Audio_.stopTile(t.id,30)); x.updatedAt=now;
      if(p.tiles.some(t=>t.audio===keep.id)) p.tiles=p.tiles.filter(t=>!mine.includes(t)); else mine.forEach(t=>{ t.audio=keep.id; }); }
    if(!keep.srcHash && d.srcHash) keep.srcHash=d.srcHash;
    deleteAudio(d.id);
  }
  touch(); render(); preloadAround();
  toast(tr("{1} audio(s) repetido(s) quitados de la Fonoteca", n), false, { label:"Deshacer", fn:undo });
}
/* A panel on the left of the board (the Fonoteca). The board shrinks to make room and stays usable */
function openDock(build){
  const sh=document.createElement("aside"); sh.className="sheet libdock"; sh.id="libdock";
  const close=()=>{ if(!sh.isConnected) return; sh.remove(); document.body.classList.remove("dock-open"); const b=$("#libbtn"); if(b) b.classList.remove("on"); if(sh._onClose) sh._onClose(); window.dispatchEvent(new Event("resize")); };
  sh._close=close;
  document.body.appendChild(sh); document.body.classList.add("dock-open"); { const b=$("#libbtn"); if(b) b.classList.add("on"); }
  build(sh, close);
  window.dispatchEvent(new Event("resize"));   // the board is narrower now: lay it out again (dockFit too)
  return close;
}
/* With the Fonoteca open the board is narrower than the window, so the narrow-screen layout cannot come from @media (window width):
   these classes say how wide the app really is (CSS below, body.dock-open.app-*) */
function dockFit(){ const w=($("#app")||{}).clientWidth||innerWidth, b=document.body.classList, on=b.contains("dock-open"); b.toggle("app-mid", w<1000); b.toggle("app-narrow", on && w<640); }
window.addEventListener("resize", dockFit);
function closeDock(){ const d=document.getElementById("libdock"); if(d) d._close(); }
/* Dragging an audio of the Fonoteca onto the board (mouse, touch or pen): an empty slot gets it, a full tile changes to it,
   a panel's name in the bottom bar puts it in that panel's first free slot (resting on the name opens that panel) */
function libDrag(e, a){
  const ghost=document.createElement("div"); ghost.className="libghost"; ghost.textContent=a.name||stripExt(a.file||"");
  document.body.appendChild(ghost); document.body.classList.add("libdrag");
  let over=null, tabTimer=0;
  const mark=el=>{
    if(el===over) return;
    if(over){ over.classList.remove("dropfile","droptab"); } clearTimeout(tabTimer);
    over=el; if(!el) return;
    if(el.classList.contains("tile")){ el.classList.add("dropfile"); el.dataset.droplabel = el.dataset.id ? tr("Soltar para cambiar su audio") : tr("Soltar para ponerlo aquí"); }
    else { el.classList.add("droptab"); if(el.dataset.i==null) return; const i=+el.dataset.i; if(i!==cur) tabTimer=setTimeout(()=>{ goPage(i); }, 700); }
  };
  const move=ev=>{ ghost.style.transform=`translate(${ev.clientX+14}px,${ev.clientY+14}px)`;
    // under the finger there may be a notice (toast) or the dragged label: look through them
    const el=document.elementsFromPoint(ev.clientX, ev.clientY).find(x=>x.closest("#board .tile, #tabs .tab[data-i], #tabs .tab.add, #libdock, .scrim"));
    mark(el ? el.closest("#board .tile, #tabs .tab[data-i], #tabs .tab.add") : null); };
  const end=ev=>{ window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
    clearTimeout(tabTimer); const target=ev.type==="pointerup" ? over : null; mark(null);
    ghost.remove(); document.body.classList.remove("libdrag");
    if(target) dropLibAudio(a.id, target); };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  move(e);
}
function dropLibAudio(id, el){
  const a=audioById(id); if(!a) return; const nm=a.name||stripExt(a.file||"");
  if(el.classList.contains("add")){ newPanelWith([id], false); return; }
  if(el.classList.contains("tab")){
    const p=PV()[+el.dataset.i]; if(!p) return;
    if(p.tiles.some(t=>t.audio===id)){ toast(tr("«{1}» ya está en «{2}»", nm, p.name)); return; }
    checkpoint("Añadir «"+nm+"» a «"+p.name+"»");
    if(!placeInPanel(a, p)){ hist.pop(); updateUndoBtn(); return; }
  } else {
    const p=PV()[+el.dataset.pi], pos=+el.dataset.pos; if(!p) return;
    const t=tileAt(p, pos);
    if(t && t.audio===id) return;
    checkpoint(t ? tr("Cambiar el audio de la casilla {1}", pos+1) : "Añadir «"+nm+"» a «"+p.name+"»");
    if(t){ Audio_.stopTile(t.id,30); t.audio=id; }
    else p.tiles.push(newTile(a, pos));
  }
  touch(); render(); preloadAround();
  toast(tr("«{1}» puesto en el panel", nm), false, { label:"Deshacer", fn:undo });
}
/* The Fonoteca: a panel on the left of the board (the board stays usable, so audio can be dragged onto its tiles) */
function librarySheet(){
  const open=document.getElementById("libdock"); if(open){ if(open._refresh) open._refresh(); return; }
  let q="", filt="all", sortBy=DEV.libSort==="panel"?"panel":"name", selMode=false, anchor="", shown=[], limit=100; const sel=new Set(), order=new Map(), sticky=new Set();
  openDock((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Fonoteca</h2><span class="note" id="lib-n"></span><button class="ib" id="lib-close" title="Cerrar la Fonoteca" aria-label="Cerrar la Fonoteca">✕</button></div>
      <div class="sh-b">
        <div class="lib-tools"><input type="text" id="lib-q" placeholder="Buscar…" autocomplete="off"><select id="lib-f"><option value="all">Todos</option><option value="free">Sin panel</option><option value="used">En los paneles</option></select><select id="lib-o" title="Orden"><option value="name">Por nombre</option><option value="panel">Por panel</option></select><button class="btn" id="lib-sel">Seleccionar</button><button class="btn" id="lib-add">Añadir…</button><button class="btn" id="lib-sfx" title="20 efectos de sonido de uso libre, en un panel nuevo">Efectos gratis…</button></div>
        <div class="lib-drop" id="lib-drop">Arrastra aquí tus audios (o una carpeta) para cargarlos a la Fonoteca</div>
        <div class="lib-more" id="lib-more" hidden><span data-notr></span>${GDRIVE_OK?'<button class="btn" id="lib-more-gd" data-google>Buscar en Google Drive</button>':''}<button class="btn" id="lib-more-dev">Buscar en este dispositivo</button></div>
        <div class="lib-rep" id="lib-rep" hidden><span data-notr></span><button class="btn" id="lib-rep-go">Quitar los repetidos</button></div>
        <div class="lib-list" id="lib-list"></div>
      </div>
      <div class="sh-f" id="lib-foot"></div>`;
    const list=$("#lib-list",sh), foot=$("#lib-foot",sh);
    // drop files on the Fonoteca to load them
    sh.addEventListener("dragover", e=>{ if(!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); e.dataTransfer.dropEffect="copy"; sh.classList.add("dropping"); });
    sh.addEventListener("dragleave", e=>{ if(!sh.contains(e.relatedTarget)) sh.classList.remove("dropping"); });
    sh.addEventListener("drop", async e=>{ e.preventDefault(); sh.classList.remove("dropping"); const fs=await FileDrop.filesFromDrop(e.dataTransfer); if(fs.length){ await addAudioFiles("lib", fs); draw(); } });
    const drawFoot=()=>{
      if(selMode){
        foot.innerHTML='<span class="note" style="flex:1;align-self:center" data-notr></span><button class="btn" id="lf-all">Todos</button><button class="btn" id="lf-pan">Paneles…</button><button class="btn" id="lf-mp3" title="Convertir a MP3 los seleccionados que estén en WAV, AIFF o FLAC">MP3</button><button class="btn danger" id="lf-del">Eliminar de Jinglera</button><button class="btn pri" id="lf-x">Listo</button>';
        foot.querySelector(".note").textContent=tr("{1} seleccionado(s)", sel.size);
        $("#lf-pan",sh).disabled = $("#lf-del",sh).disabled = !sel.size;
        $("#lf-all",sh).onclick=()=>{ const vis=[...list.querySelectorAll(".lib-row")].map(r=>r.dataset.k); const allOn=vis.length && vis.every(k=>sel.has(k)); vis.forEach(k=>allOn?sel.delete(k):sel.add(k)); draw(); };
        $("#lf-pan",sh).onclick=()=>panelsDlg([...sel], draw);
        $("#lf-mp3",sh).onclick=async()=>{ const ks=[...sel]; close(); await convertExisting(ks); };
        $("#lf-del",sh).onclick=async()=>{ const ks=[...sel];
          if(!await confirmDeleteAudios(ks)) return;
          checkpoint(tr("Eliminar {1} audio(s)", ks.length)); ks.forEach(deleteAudio); sel.clear(); touch(); render(); draw();
          toast(tr("{1} audio(s) eliminados", ks.length), false, { label:"Deshacer", fn:undo }); };
        $("#lf-x",sh).onclick=()=>{ selMode=false; sel.clear(); draw(); };
      } else {
        foot.innerHTML='<span class="note" style="flex:1;align-self:center">Arrastra un audio (⠿) a una casilla o al nombre de un panel, o toca un panel para ponerlo o quitarlo. Para seleccionar varios, mantén pulsado un audio (o usa Ctrl o Mayús al hacer clic).</span><button class="btn" id="lib-zip" title="Un archivo .zip con todos tus shows, la Fonoteca y sus audios, para guardarlo donde quieras o llevarlo a otro equipo">Descargar copia</button><button class="btn pri" id="lib-x">Hecho</button>';
        $("#lib-zip",sh).onclick=()=>exportZip();
        $("#lib-x",sh).onclick=close;
      }
    };
    const draw=()=>{
      // alphabetical order, fixed while the Fonoteca is open: ticking a panel neither moves nor hides the audio
      const all=audioGroups();
      if(all.some(g=>!order.has(g.k))){ const byName=[...all].sort((a,b)=>(a.t.name||a.t.file||"").localeCompare(b.t.name||b.t.file||"", LANG, { numeric:true, sensitivity:"base" })); order.clear(); byName.forEach((g,i)=>order.set(g.k,i)); }
      all.sort((a,b)=>order.get(a.k)-order.get(b.k));
      for(const k of [...sel]) if(!all.some(g=>g.k===k)) sel.delete(k);
      const items=all.filter(g=>(filt==="all" || sticky.has(g.k) || (filt==="free")===!g.pages.length) && (!q || ((g.t.name||"")+" "+(g.t.file||"")).toLowerCase().includes(q)));
      $("#lib-n",sh).textContent = tr("{1} audio(s) · {2} sin panel", all.length, all.filter(g=>!g.pages.length).length);
      $("#lib-sel",sh).hidden = selMode; shown=items.map(g=>g.k);
      list.innerHTML="";
      if(!all.length) list.innerHTML='<div class="note">La Fonoteca está vacía. Aquí están todos tus audios, y cada uno puede estar en los paneles que quieras.</div>';
      else if(!items.length) list.innerHTML='<div class="note">Ningún audio coincide con la búsqueda.</div>';
      const makeRow=g=>{ const t=g.t;
        const r=document.createElement("div"); r.className="lib-row"+(t.missing?" missing":"")+(sel.has(g.k)?" sel":""); r.dataset.k=g.k;
        r.innerHTML=(selMode?'<input type="checkbox" class="lib-ck">':'<span class="lib-grip" title="Arrastra a una casilla del panel">⠿</span>')+'<span class="sw0"></span><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button>'+(selMode?'':'<button class="btn lib-del" data-a="del" title="Eliminar de Jinglera" aria-label="Eliminar de Jinglera">'+ICON.trash+'</button>')+'<div class="lib-pans"></div>';
        if(selMode) r.querySelector(".lib-ck").checked=sel.has(g.k);
        r.querySelector(".sw0").style.background=t.color||"var(--line)";
        r.querySelector("b").textContent=t.name||stripExt(t.file);
        r.querySelector(".t span").textContent=(g.pages.length ? "" : tr("Sin panel")+(t.duration?" · ":""))+(t.duration?fmtTime(t.duration):"");
        const pans=r.querySelector(".lib-pans");
        PV().forEach(p=>{ const on=g.pages.includes(p); const c=document.createElement("button"); c.className="pchip"+(on?" on":""); c.dataset.a="pc"; c.setAttribute("data-notr",""); c.textContent=p.name;
          c.title = on ? tr("Quitar de «{1}»", p.name) : tr("Añadir a «{1}»", p.name); c.setAttribute("aria-pressed", on?"true":"false");
          c.onclick=()=>{ sticky.add(g.k); checkpoint((on?"Quitar de «":"Añadir a «")+p.name+"»");
            if(on) removeAudioFromPage(g.k, p); else placeInPanel(g.t, p);
            touch(); render(); preloadAround(); draw(); };
          pans.appendChild(c); });
        // a new panel of the open show, with this audio
        const np=document.createElement("button"); np.className="pchip pnew"; np.dataset.a="np"; np.textContent=tr("+ Nuevo panel"); np.title=tr("Crear un panel nuevo con este audio");
        np.onclick=async()=>{ sticky.add(g.k); if(await newPanelWith([g.k])) draw(); };
        pans.appendChild(np);
        let lp=0, lpDone=false;
        r.addEventListener("pointerdown", e=>{ if(selMode || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest("[data-a]")) return; lpDone=false; lp=setTimeout(()=>{ lpDone=true; selMode=true; sel.add(g.k); anchor=g.k; draw(); }, 500); });
        ["pointerup","pointerleave","pointercancel"].forEach(ev=>r.addEventListener(ev, ()=>clearTimeout(lp)));
        // drag onto the board: from the grip (touch or mouse), or the whole row with the mouse
        const grip=r.querySelector(".lib-grip"); if(grip) grip.addEventListener("pointerdown", e=>{ e.preventDefault(); e.stopPropagation(); clearTimeout(lp); libDrag(e, t); });
        r.addEventListener("pointerdown", e=>{ if(selMode || e.pointerType!=="mouse" || e.button!==0 || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest("[data-a],.lib-grip,input")) return;
          const x0=e.clientX, y0=e.clientY;
          const off=()=>{ window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", off); };
          const mv=ev=>{ if(Math.hypot(ev.clientX-x0, ev.clientY-y0)>6){ off(); clearTimeout(lp); r._dragged=true; libDrag(ev, t); } };
          window.addEventListener("pointermove", mv); window.addEventListener("pointerup", off); });
        r.addEventListener("click", async e=>{
          if(r._dragged){ r._dragged=false; return; }
          const a=e.target.closest("[data-a]");
          if(a && a.dataset.a==="del"){ if(await confirmDeleteAudios([g.k])){ checkpoint("Eliminar «"+(t.name||t.file)+"»"); deleteAudio(g.k); touch(); render(); draw(); toast("«"+(t.name||t.file)+"» eliminado", false, { label:"Deshacer", fn:undo }); } return; }
          // like a tile: it sounds now, or (if it takes long to load) says it is ready instead of starting later over whatever is on air
          if(a && a.dataset.a==="play"){ if(Audio_.playing(t.id).length) Audio_.stopTile(t.id); else Audio_.play(t); return; }
          if(a) return;
          // Ctrl/Cmd + click toggles, Shift + click selects the range from the last clicked audio
          if(e.shiftKey && anchor && shown.includes(anchor)){ const i0=shown.indexOf(anchor), i1=shown.indexOf(g.k); selMode=true; for(let i=Math.min(i0,i1); i<=Math.max(i0,i1); i++) sel.add(shown[i]); draw(); return; }
          if(e.ctrlKey || e.metaKey){ selMode=true; sel.has(g.k)?sel.delete(g.k):sel.add(g.k); anchor=g.k; draw(); return; }
          if(selMode && !lpDone){ sel.has(g.k)?sel.delete(g.k):sel.add(g.k); anchor=g.k; draw(); }
          else if(!selMode) anchor=g.k;
          lpDone=false;
        });
        return r; };
      let more=items.length-limit;
      if(sortBy==="panel"){
        // one section per panel of this show, in the order of its tiles; then the audio on no panel of this show
        const byKey=new Map(items.map(g=>[g.k,g]));
        const head=txt=>{ const h=document.createElement("div"); h.className="lib-sec"; h.setAttribute("data-notr",""); h.textContent=txt; list.appendChild(h); };
        PV().forEach(p=>{ const gs=[...p.tiles].sort((a,b)=>a.pos-b.pos).map(x=>byKey.get(x.audio)).filter((g,i,l)=>g && l.indexOf(g)===i);
          if(!gs.length) return; head(p.name+" · "+gs.length); gs.forEach(g=>list.appendChild(makeRow(g))); });
        const rest=items.filter(g=>!PV().some(p=>g.pages.includes(p)));
        if(rest.length){ head(tr("Sin panel en este show")+" · "+rest.length); rest.slice(0, limit).forEach(g=>list.appendChild(makeRow(g))); }
        more=rest.length-limit;
      } else for(const g of items.slice(0, limit)) list.appendChild(makeRow(g));
      if(more>0){ const mb=document.createElement("button"); mb.className="btn"; mb.style.alignSelf="center"; mb.textContent=tr("Mostrar {1} más", Math.min(100, more)); mb.onclick=()=>{ limit+=100; draw(); }; list.appendChild(mb); }
      drawFoot();
    };
    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; sticky.clear(); limit=100; draw(); };
    $("#lib-o",sh).value=sortBy; $("#lib-o",sh).onchange=e=>{ sortBy=e.target.value; DEV.libSort=sortBy; persistDev(); limit=100; draw(); };
    $("#lib-close",sh).onclick=close;
    sh._refresh=draw;   // the board changed (a drop, undo, sync…): the list follows it
    // what is not in the Fonoteca yet can be searched for in Google Drive (its picker opens with the words already typed)
    // or on this device (the system's file window, which has its own search box)
    const more=$("#lib-more",sh), typed=()=>$("#lib-q",sh).value.trim();
    const showMore=()=>{ const w=typed(); more.hidden=!w; if(w) $("span",more).textContent=tr("¿No está en la Fonoteca? Busca «{1}» en:", w); };
    const loadFound=async fs=>{ if(fs && fs.length){ await addAudioFiles("lib", fs); draw(); } };
    const gdb=$("#lib-more-gd",sh); if(gdb) gdb.onclick=async()=>loadFound(await fromGoogleDrive(null, typed()));
    $("#lib-more-dev",sh).onclick=async()=>loadFound(await pickFiles(true, tr("Busca «{1}» con la lupa de esta ventana", typed())));
    $("#lib-q",sh).oninput=e=>{ q=e.target.value.trim().toLowerCase(); limit=100; showMore(); draw(); };
    $("#lib-sel",sh).onclick=()=>{ selMode=true; draw(); };
    $("#lib-add",sh).onclick=()=>addSheet("lib", { after:draw });
    $("#lib-sfx",sh).onclick=()=>loadSfxPack();
    // repeated audio (the same file loaded more than once): offer to remove the copies
    let repeated=[];
    const checkRepeated=async()=>{ repeated=await findRepeated(); const n=repeated.reduce((s,g)=>s+g.drop.length,0), b=$("#lib-rep",sh); if(!b) return;
      b.hidden=!n; if(n) $("span",b).textContent=tr("Hay {1} audio(s) repetido(s) en la Fonoteca: el mismo archivo cargado más de una vez.", n); };
    $("#lib-rep-go",sh).onclick=async()=>{ await removeRepeated(repeated); draw(); checkRepeated(); };
    draw(); checkRepeated();
  });
}
async function moveTile(id, toPageIdx, toPos, mode){
  const ft = findTile(id); if(!ft) return;
  const from = ft.p, t = ft.t, to = PV()[toPageIdx];
  if(!to) return;
  if(from===to && t.pos===toPos) return;
  mode = mode || (tileAt(to, toPos) ? "swap" : "move");
  const snap=snapS();
  if(!commitOp({ page:from, tile:t, idx:t.pos }, { mode, page:to, pos:toPos })) return;
  checkpoint("Mover «"+(t.name||t.file)+"»", snap);
  touch(); render();
}
/* A tile dropped on a panel's name in the bottom bar: to the first free slot of that panel (it grows if full) */
async function moveToPanel(id, toPageIdx){
  const ft=findTile(id), to=PV()[toPageIdx];
  if(!ft || !to || ft.p===to) return;
  let fp=freePos(to); if(fp<0){ ensureRoom(to); fp=freePos(to); }
  if(fp<0){ toast(tr("El panel «{1}» está lleno", to.name), true); return; }
  await moveTile(id, toPageIdx, fp, "move");
  toast(tr("«{1}» movido a «{2}»", ft.t.name||stripExt(ft.t.file||""), to.name), false, { label:"Deshacer", fn:undo });
}
async function addPage(name){
  const generic = !(name||"").trim();
  if(generic){ let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++; name=tr("Panel {1}", n); }
  name = name.trim();
  const p = newPage(name);
  checkpoint("Nuevo panel «"+name+"»");
  S.pages.push(p); cur = Math.max(0, PV().indexOf(p)); touch(); render(true);
  if(generic) toast(tr("«{1}» creado. Toca su nombre arriba para cambiarlo o para más opciones.", name), false, { label:"Deshacer", fn:undo });
}
async function renamePage(p, name){
  name=name.trim(); if(!name || name===p.name) return;
  checkpoint("Renombrar «"+p.name+"»");
  p.name = name;
  touch(); render();
}
async function deletePage(p){
  const n=p.tiles.length;
  const ok = await confirmDlg("Eliminar el panel «"+p.name+"»", n ? tr("Sus {1} jingle(s) no se borran: siguen en la Fonoteca y en los demás paneles donde estén.", n) : "El panel está vacío.", "Eliminar panel", "Cancelar");
  if(!ok) return;
  checkpoint("Eliminar el panel «"+p.name+"»");
  p.tiles.forEach(t=>Audio_.stopTile(t.id,30));
  S.pages = S.pages.filter(x=>x!==p);
  if(!S.pages.length) S.pages.push(newPage(tr("Panel {1}",1)));
  cur = clamp(cur,0,PV().length-1);
  touch(); render(true);
  toast("Panel «"+p.name+"» eliminado", false, { label:"Deshacer", fn:undo });
}
function goPage(i, anim=true){
  i = clamp(i, 0, PV().length-1);
  if(i===cur){ UI.positionTrack(anim); return; }
  cur = i; DEV.lastPage=i; persistDev();
  UI.ensurePages(); UI.positionTrack(anim); UI.renderChrome(); preloadAround();
  setTimeout(()=>softSync(), 350);
  setTimeout(()=>UI.placeHandles(), anim?300:0);
}

/* ------------------------------- MP3 -------------------------------- */
const LOSSLESS=/\.(wav|wave|bwf|aif|aiff|aifc|flac)$/i;
const MP3_WORKER=`self.onmessage=function(e){var d=e.data;try{var enc=new lamejs.Mp3Encoder(d.chans.length,d.sampleRate,d.kbps);
function i16(f){var o=new Int16Array(f.length);for(var i=0;i<f.length;i++){var s=f[i];s=s<-1?-1:s>1?1:s;o[i]=s<0?s*32768:s*32767;}return o;}
var L=i16(d.chans[0]),R=d.chans[1]?i16(d.chans[1]):null,out=[],N=1152;
for(var i=0;i<L.length;i+=N){var b=R?enc.encodeBuffer(L.subarray(i,i+N),R.subarray(i,i+N)):enc.encodeBuffer(L.subarray(i,i+N));if(b.length)out.push(new Uint8Array(b.buffer,b.byteOffset,b.length).slice());}
var f=enc.flush();if(f.length)out.push(new Uint8Array(f.buffer,f.byteOffset,f.length).slice());
self.postMessage({id:d.id,blob:new Blob(out,{type:"audio/mpeg"})});}catch(err){self.postMessage({id:d.id,error:String(err&&err.message||err)});}};`;
const Mp3 = (()=>{
  let worker=null, seq=0; const jobs=new Map(); const cache=new Map();
  function getWorker(){
    if(worker) return worker;
    const lib=document.getElementById("jg-lame"); if(!lib) throw new Error("falta el codificador MP3");
    worker=new Worker(URL.createObjectURL(new Blob([lib.textContent+"\n"+MP3_WORKER],{type:"text/javascript"})));
    worker.onmessage=e=>{ const j=jobs.get(e.data.id); if(!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data.blob); };
    worker.onerror=e=>{ for(const j of jobs.values()) j.rej(new Error(e.message||"error del codificador")); jobs.clear(); worker=null; };
    return worker;
  }
  async function encode(blob, kbps){
    const oc=new OfflineAudioContext(2, 2, 44100);
    const buf=await Codecs.decode(await blob.arrayBuffer(), oc);
    const chans=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++) chans.push(buf.getChannelData(c).slice());
    const id=++seq, w=getWorker();
    return new Promise((res,rej)=>{ jobs.set(id,{res,rej}); w.postMessage({ id, chans, sampleRate:buf.sampleRate, kbps:+kbps }, chans.map(c=>c.buffer)); });
  }
  function encodeBuffer(buf, gain, kbps){
    const chans=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++){ const a=buf.getChannelData(c).slice(); if(gain!==1) for(let i=0;i<a.length;i++) a[i]*=gain; chans.push(a); }
    const id=++seq, w=getWorker();
    return new Promise((res,rej)=>{ jobs.set(id,{res,rej}); w.postMessage({ id, chans, sampleRate:buf.sampleRate, kbps:+kbps }, chans.map(c=>c.buffer)); });
  }
  async function cached(key, blob, kbps){ const k=key+"|"+kbps; if(!cache.has(k)) cache.set(k, await encode(blob, kbps)); return cache.get(k); }
  return { encode, encodeBuffer, cached };
})();
async function toMp3File(file, kbps){ const mp3=await Mp3.encode(file, kbps); return new File([mp3], stripExt(file.name)+".mp3", { type:"audio/mpeg" }); }
async function maybeMp3(f){
  const kb=set().mp3Mode; if(!kb || kb==="off" || !LOSSLESS.test(f.name||"")) return f;
  setStatus("busy","Convirtiendo «"+f.name+"» a MP3…");
  try{ const m=await toMp3File(f, kb); setStatus("ok", provider?provider.label:""); return m; }
  catch(e){ setStatus("ok", provider?provider.label:""); toast("No se pudo convertir «"+f.name+"» a MP3; se usa el original ("+errMsg(e)+")", true); return f; }
}
/* Audio in WAV, AIFF or FLAC (each audio once, even if it is on several panels) */
function losslessGroups(){ return audioGroups().filter(g=>!g.t.missing && LOSSLESS.test(g.t.file||"")); }
/* Converts to MP3 every lossless audio (or only those in `keys`). Each audio is converted once and every pad that uses it
   switches to the MP3, keeping its settings; backups are updated too. The original goes to the Drive trash (30 days). */
async function convertExisting(keys){
  const kb = set().mp3Mode!=="off" ? set().mp3Mode : "320";
  let groups=losslessGroups(); if(keys) groups=groups.filter(g=>keys.includes(g.k));
  if(!groups.length){ toast(tr("No hay audios en WAV, AIFF ni FLAC")); return; }
  const now=groups.reduce((a,g)=>a+(g.t.size||0),0), after=now*(+kb)/1411;
  if(!await confirmDlg(tr("Convertir a MP3 {1} kbps", kb), tr("{1} audio(s) en WAV, AIFF o FLAC ocupan {2}; en MP3 ocuparán unos {3}. En antena suenan prácticamente igual. Cada casilla sigue con sus ajustes; los originales van a la papelera de Google Drive (se pueden recuperar durante 30 días).", groups.length, fmtMB(now), fmtMB(after)), tr("Convertir"), tr("Cancelar"))) return;
  let ok=0, fail=0; const swap=new Map();   // old blobKey -> new fields
  try{
    for(const g of groups){
      showProgress(tr("Convirtiendo a MP3: {1} de {2}…", ok+fail+1, groups.length), (ok+fail)/groups.length);
      try{
        const a=audioById(g.k); if(!a || swap.has(a.blobKey)) continue;
        let blob=await IDB.get("blobs", a.blobKey);
        if(!blob && provider && provider.fetchFile) blob=await provider.fetchFile(a);
        if(!blob) throw new Error("audio no descargado");
        const mp3=await toMp3File(new File([blob], a.file), kb);
        await swapAudioFile(a, mp3, swap);
        ok++;
      }catch(e){ fail++; console.warn("mp3", g.t.file, e); }
    }
    await swapInBackups(swap);
  } finally { hideProgress(); }
  clearHistory(); touch(); render(); preloadAround(); gcBlobs();
  toast(tr("{1} audio(s) convertidos a MP3", ok)+(fail?" · "+tr("{1} con error", fail):""), !!fail);
}
/* Replaces the file of an audio (its tiles and settings stay as they are): the new file goes into the Fonoteca folder
   and the old one to the trash (30 days in Drive). Audios that share the file (duplicates) switch with it */
async function swapAudioFile(a, nf, swap){
  const old={...a}; let upd;
  if(provider && provider.addFile){
    const r=await provider.addFile(nf, nf.name);
    upd={ file:r.name, size:r.size||nf.size, mtime:r.mtime||"", driveId:r.id||"", blobKey:blobKeyFor(provider.kind, { id:r.id, name:r.name, size:r.size||nf.size, mtime:r.mtime }), missing:false };
    sessionAdded.add(r.id || r.name);
    await IDB.set("blobs", upd.blobKey, nf);
    const key=fileKey(old); if(key){ if(!S.ignored.includes(key)) S.ignored.push(key); provider.trashFile(old).catch(()=>{}); }
  } else { upd={ file:nf.name, size:nf.size, blobKey:"u:"+uid(), missing:false }; await IDB.set("blobs", upd.blobKey, nf); }
  for(const x of S.audios) if(x===a || (x.blobKey && x.blobKey===old.blobKey)){ Object.assign(x, upd); refreshAudio(x); }
  swap.set(old.blobKey, upd);
  await IDB.del("blobs", old.blobKey).catch(()=>{}); Audio_.forget(old.blobKey);
}
/* Backups point to the new files as well, so the space is really freed and restoring keeps working */
async function swapInBackups(swap){
  if(!swap.size) return;
  for(const b of await backupIndex()){
    const st=await IDB.get("kv", b.key); if(!st) continue; let ch=false;
    for(const a of st.audios||[]) if(swap.has(a.blobKey)){ Object.assign(a, swap.get(a.blobKey)); ch=true; }
    if(ch) await IDB.set("kv", b.key, st);
  }
}
/* Offered when lossless audio takes a lot of room on this device (at most once a month, never while playing) */
async function maybeOfferMp3(force){
  if(isAllEmpty() || (!force && DEV.mp3AskAt && Date.now()-DEV.mp3AskAt < 30*86400000)) return;
  const groups=losslessGroups(); if(!groups.length) return;
  const size=groups.reduce((a,g)=>a+(g.t.size||0),0);
  let tight=false; try{ const e=await navigator.storage.estimate(); tight = e.quota && e.usage/e.quota > 0.7; }catch(e){}
  if(!force && size < 300*1048576 && !(tight && size > 50*1048576)) return;
  whenQuiet(()=>{ DEV.mp3AskAt=Date.now(); persistDev();
    UI.banner(esc(tr("Tus {1} audio(s) en WAV, AIFF o FLAC ocupan {2} en este dispositivo. En MP3 ocuparían unos {3} y en antena sonarían prácticamente igual. Así queda sitio para tener todos tus audios descargados y listos, también sin conexión.", groups.length, fmtMB(size), fmtMB(size*320/1411))),
      [[tr("Convertir…"), ()=>{ UI.banner(null); convertExisting(); }, true], [tr("Ahora no"), ()=>UI.banner(null)]]); });
}

/* ------------------------------ export ------------------------------- */
function appSource(bundleJSON){
  const css = $("#jg-style").textContent;
  const js = $("#jg-script").textContent;
  const bundle = bundleJSON ? '<script id="jg-bundle" type="application/json">'+bundleJSON.replace(/</g,"\\u003c")+'<\/script>' : "";
  const lameEl = document.getElementById("jg-lame");
  const lame = lameEl ? '<!-- Codificador MP3: LAME (lamejs 1.2.1, LGPL-3.0) · lame.sourceforge.net · github.com/zhuker/lamejs --><script id="jg-lame" type="text/plain">'+lameEl.textContent+'<\/script>' : "";
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Jinglera</title><style id="jg-style">'+css+'<\/style></head><body><div id="app"></div>'+bundle+lame+'<script id="jg-script">'+js+'<\/script></body></html>';
}
const CRC_T = (()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c = CRC_T[(c^u8[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
async function makeZip(files){ // files: [{path, data:Uint8Array|Blob|string}]
  const enc = new TextEncoder(); const parts=[]; const central=[]; let offset=0;
  const d=new Date(); const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF, dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  for(const f of files){
    const name = enc.encode(f.path);
    const data = typeof f.data==="string" ? enc.encode(f.data) : f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(8,0,true); h.setUint16(10,dt,true); h.setUint16(12,dd,true);
    h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,name.length,true); h.setUint16(28,0,true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(10,0,true); c.setUint16(12,dt,true); c.setUint16(14,dd,true);
    c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true); c.setUint32(42,offset,true);
    central.push(c.buffer, name);
    offset += 30+name.length+data.length;
  }
  const csize = central.reduce((a,b)=>a+(b.byteLength||b.length),0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,csize,true); e.setUint32(16,offset,true);
  return new Blob([...parts, ...central, e.buffer], { type:"application/zip" });
}
async function collectFiles(){
  const out=[]; const miss=[];
  for(const a of S.audios){
    if(a.missing||!a.blobKey) continue;
    const b = await IDB.get("blobs", a.blobKey);
    if(b) out.push({ a, blob:b }); else miss.push(a.name||a.file);
  }
  return { out, miss };
}
async function saveFile(filename, blob){
  if(HAS_CLAUDE && IN_FRAME){
    const dl = await window.claude.use("downloads").catch(()=>null);
    if(dl){ try{ await dl.save({ filename, data:blob }); toast("Descarga lista: "+filename); return true; }
      catch(e){ if(e&&e.code==="declined") return false; toast("No se pudo descargar: "+errMsg(e), true); return false; } }
  }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();}, 4000);
  return true;
}
async function exportZip(){
  showProgress(tr("Preparando la copia…"));
  try{
  const { out, miss } = await collectFiles();
  const files = [];
  const top = "Jinglera/";
  files.push({ path: top+"Jinglera.html", data: appSource() });
  files.push({ path: top+"jinglera.json", data: panelJSON() });
  files.push({ path: top+"LEEME.txt", data:
["JINGLERA "+APP_VERSION, "", tr("1. Descomprime esta carpeta donde quieras (por ejemplo en Documentos)."), tr("2. Abre Jinglera.html con Edge o Chrome (doble clic)."),
   tr("3. Pulsa «Abrir carpeta Jinglera» y elige ESTA carpeta (la que contiene jinglera.json)."), "   "+tr("Todos los audios están en la subcarpeta Fonoteca. Los que copies allí aparecen en la Fonoteca de la app."), "",
   tr("Si tu navegador no permite abrir carpetas (Firefox), usa «Importar carpeta»: los audios se guardan dentro del navegador."), ""].join("\r\n") });
  const used = new Set(), map = {}, libDir = top+tr("Fonoteca")+"/";
  for(const {a,blob} of out){
    if(Object.values(map).includes(a.blobKey)) continue;   // duplicates share the file
    const f=a.file||((a.name||"jingle")+".mp3");
    let path = libDir+f; let i=2; while(used.has(path)){ path=libDir+stripExt(f)+" ("+(i++)+")"+f.slice(stripExt(f).length); } used.add(path);
    files.push({ path, data: blob }); map[path]=a.blobKey;
  }
  // backup.json lets this same .zip be opened as an exact backup (positions, colours, settings and Library)
  files.push({ path: top+"backup.json", data: JSON.stringify({ app:"jinglera-backup", version:1, savedAt:new Date().toISOString(), state:JSON.parse(JSON.stringify(S)), files:map }) });
  const zip = await makeZip(files);
  const d=new Date(), pad=n=>String(n).padStart(2,"0");
  await saveFile("Jinglera-copia-"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+".zip", zip);
  if(miss.length) toast(tr("Faltan {1} audio(s) que no están en este dispositivo; la copia lleva el resto.", miss.length), true);
  } finally { hideProgress(); }
}
/* Reads a .zip (stored or deflated) and returns [{path, blob}] */
/* Reads a .zip without loading it whole into memory: only the directory and the small entry headers are read;
   stored entries stay as slices of the file. Limits: 20,000 entries, 2 GB per entry and 8 GB in total once unpacked. */
async function readZip(file){
  const MAX_ENTRIES=20000, MAX_ENTRY=2*1073741824, MAX_TOTAL=8*1073741824;
  const bytes = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
  const tailLen=Math.min(file.size, 65557), tail=await bytes(file.size-tailLen, file.size);
  let e=tailLen-22; while(e>=0 && tail.getUint32(e,true)!==0x06054b50) e--;
  if(e<0) throw new Error(tr("No es un archivo .zip"));
  const n=tail.getUint16(e+10,true), dirSize=tail.getUint32(e+12,true), dirOff=tail.getUint32(e+16,true);
  if(n>MAX_ENTRIES) throw new Error(tr("La copia tiene demasiados archivos."));
  if(dirOff+dirSize>file.size) throw new Error(tr("El archivo .zip está dañado."));
  const dir=await bytes(dirOff, dirOff+dirSize); const dec=new TextDecoder(); const out=[]; let o=0, total=0;
  for(let i=0;i<n;i++){
    if(o+46>dir.byteLength || dir.getUint32(o,true)!==0x02014b50) break;
    const method=dir.getUint16(o+10,true), csize=dir.getUint32(o+20,true), usize=dir.getUint32(o+24,true), nl=dir.getUint16(o+28,true), xl=dir.getUint16(o+30,true), cl=dir.getUint16(o+32,true), lo=dir.getUint32(o+42,true);
    const path=dec.decode(new Uint8Array(dir.buffer, dir.byteOffset+o+46, Math.min(nl, dir.byteLength-o-46))); o+=46+nl+xl+cl;
    if(path.endsWith("/") || path.length>1024) continue;
    if(usize>MAX_ENTRY || (total+=usize)>MAX_TOTAL) throw new Error(tr("La copia es demasiado grande para abrirla aquí."));
    if(lo+30>file.size) continue;
    const lh=await bytes(lo, lo+30); if(lh.getUint32(0,true)!==0x04034b50) continue;
    const ds=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true); if(ds+csize>file.size) continue;
    const raw=file.slice(ds, ds+csize);
    let blob;
    if(method===0) blob=raw;
    else if(method===8 && typeof DecompressionStream==="function"){
      // stops if an entry unpacks to more than it declares (zip bomb)
      let seen=0; const guard=new TransformStream({ transform(chunk, ctl){ seen+=chunk.byteLength; if(seen>usize+1048576) ctl.error(new Error(tr("La copia es demasiado grande para abrirla aquí."))); else ctl.enqueue(chunk); } });
      try{ blob=await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw")).pipeThrough(guard)).blob(); }
      catch(err){ throw new Error(seen>usize ? tr("La copia es demasiado grande para abrirla aquí.") : tr("El archivo .zip está dañado.")); }
    }
    else continue;
    out.push({ path, blob });
  }
  return out;
}
/* Choosing a file: the window says what it is for (where the browser allows it) and the app shows it too */
function pickHint(text){
  const el=document.createElement("div"); el.className="pickhint"; el.textContent=text; document.body.appendChild(el);
  let off=false; const done=()=>{ if(off) return; off=true; el.remove(); window.removeEventListener("focus", later); };
  const later=()=>setTimeout(done, 400);
  setTimeout(()=>window.addEventListener("focus", later), 600); setTimeout(done, 180000);
  return done;
}
async function openPicker(title, accept, exts, multiple, id){
  const done=pickHint(title);
  try{
    if(window.showOpenFilePicker && !IN_FRAME){
      try{ const hs=await window.showOpenFilePicker({ id, multiple, types:[{ description:title, accept:Object.fromEntries(accept.split(",").map(m=>[m.trim(), exts])) }] }); return await Promise.all(hs.map(h=>h.getFile())); }
      catch(e){ if(e && e.name==="AbortError") return []; }
    }
    // the input is put in the page (hidden) before the click: a file window opened from an input outside the page was
    // sometimes lost (seen in the automated tests about 1 time in 3; some mobile browsers are stricter about it too)
    return await new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.accept=accept+","+exts.join(","); i.multiple=multiple;
      i.hidden=true; document.body.appendChild(i);
      const end=v=>{ i.remove(); res(v); };
      i.onchange=()=>end([...i.files]); i.addEventListener("cancel", ()=>end([])); i.click(); });
  } finally { done(); }
}
async function pickCopyFile(title){ const fs=await openPicker(title || tr("Abrir una copia o un show (.zip)"), "application/zip,application/json", [".zip",".json"], false, "jinglera-zip"); return fs[0]||null; }
/* Opens a .zip: a full backup (replaces everything, with a prior copy and undo), a shared show (added to yours)
   or any .zip with audio (loaded to the Fonoteca; subfolders can become panels) */
async function openCopyFile(file){
  file = file || await pickCopyFile(); if(!file) return;
  let isZip=false; try{ const h=new Uint8Array(await file.slice(0,4).arrayBuffer()); isZip = h[0]===0x50 && h[1]===0x4b && h[2]===3 && h[3]===4; }catch(e){}
  if(!isZip && (/\.json$/i.test(file.name||"") || /json/.test(file.type||""))) return openShowJson(file);
  let entries;
  showProgress(tr("Abriendo la copia…"));
  try{ entries = await readZip(file); }catch(e){ hideProgress(); toast(tr("No se pudo abrir la copia: {1}", errMsg(e)), true); return; }
  hideProgress();
  const byPath = new Map(entries.map(x=>[x.path,x.blob]));
  // backup.json / show.json; «copia.json» is the name used before 0.35
  const cj = entries.find(x=>/(^|\/)(backup|show|copia)\.json$/.test(x.path));
  let j=null; if(cj){ try{ j=JSON.parse(await cj.blob.text()); }catch(e){} }
  if(j && j.app==="jinglera-show"){ await importShow(j, byPath); return; }
  if(!(j && (j.app==="jinglera-backup" || j.app==="jinglera-copia") && j.state && (j.state.version===2 || j.state.version===3))){
    // not a Jinglera backup: its audio goes to the Fonoteca (folders → panels, if you want)
    const loose=entries.filter(x=>isAudioName(x.path.split("/").pop())).map(x=>{ const parts=x.path.split("/"); const f=new File([x.blob], parts.pop(), { type:mimeFor(x.path) }); f._sub=parts.length ? parts[parts.length-1] : ""; return f; });
    if(!loose.length){ toast("No he encontrado audios en esa carpeta", true); return; }
    const subs=new Set(loose.map(f=>f._sub)); if(subs.size<=1) loose.forEach(f=>{ f._sub=""; });
    await addAudioFiles("lib", loose); librarySheet(); return;
  }
  const state=normalizeState(j.state);
  const wanted=new Set(state.audios.map(a=>a.blobKey).filter(Boolean));
  const blobs=Object.entries(j.files||{}).filter(([path,key])=>typeof key==="string" && key.length<600 && wanted.has(key)).map(([path,key])=>[key, byPath.get(path)]).filter(x=>x[1]);
  if(hasContent(S) && !await confirmDlg("Abrir esta copia", tr("Tus paneles y tu Fonoteca se sustituyen por los de la copia ({1} panel(es), {2} jingle(s)). Antes se guarda una copia de lo que tienes y puedes deshacerlo.", allPages(state).length, state.audios.length), "Abrir la copia", "Cancelar")) return;
  for(const [k,b] of blobs) await IDB.set("blobs", k, b);
  await backupLocal("Antes de abrir una copia"); checkpoint("Abrir una copia");
  const keep={ _origin:S._origin };
  S = Object.assign(state, keep, { updatedAt:Date.now() });
  for(const p of allPages(S)) for(const t of p.tiles) t._st=S;
  const have = new Set((await IDB.keys("blobs"))||[]);
  // what is in the copy but not where the jingles are saved is copied there
  for(const a of S.audios){ if(a.blobKey && have.has(a.blobKey)) a.missing = !!(provider && provider.scan); else a.missing=true; }
  cur=0; persistLocal(); applySettings(); render(); preloadAround();
  const w=document.getElementById("welcome"); if(w) w.remove();
  if(provider && provider.scan) await syncNow({ direction:"push" }); else touch();
  toast(tr("Copia abierta: {1} panel(es), {2} jingle(s)", allPages(S).length, S.audios.length), false, { label:"Deshacer", fn:undo });
}
async function buildBundle(){
  const { out, miss } = await collectFiles();
  const blobs = {};
  const kb=set().bundleMp3||"320"; let i=0;
  for(const {a,blob} of out){
    if(blobs[a.blobKey]) continue;
    let b=blob, name=a.file;
    if(kb!=="off" && LOSSLESS.test(name||"")){
      setStatus("busy","Preparando la copia: MP3 "+(++i)+"…");
      try{ b=await Mp3.cached(a.blobKey, blob, kb); name=stripExt(name)+".mp3"; }catch(e){ console.warn("mp3", e); }
    }
    blobs[a.blobKey] = { name, b64: await blobToB64(b) };
  }
  setStatus("ok", provider?provider.label:"");
  const bundle = JSON.stringify({ id:uid(), createdAt:Date.now(), state:S, blobs });
  return { blob:new Blob([appSource(bundle)], { type:"text/html" }), miss };
}
async function exportBundle(){
  toast("Preparando la app con audios…");
  const { blob, miss } = await buildBundle();
  await saveFile("Jinglera-con-audios.html", blob);
  if(miss.length) toast("Faltan "+miss.length+" audio(s) sin descargar.", true);
}
/* Local copy (Edge/Chrome): put the jingles inside an HTML file that can be kept up to date */
async function saveBundleToFile(reuse){
  try{
    let h = reuse ? await IDB.get("kv","bundleFile") : null;
    if(h){ let perm="prompt"; try{ perm=await h.requestPermission({ mode:"readwrite" }); }catch(e){} if(perm!=="granted") h=null; }
    if(!h){
      if(!window.showSaveFilePicker){ return exportBundle(); }
      h = await window.showSaveFilePicker({ suggestedName:"Jinglera-con-audios.html", types:[{ description:"Página web", accept:{ "text/html":[".html"] } }] });
      await IDB.set("kv","bundleFile", h);
    }
    toast("Metiendo los jingles en «"+h.name+"»…");
    const { blob, miss } = await buildBundle();
    const w = await h.createWritable(); await w.write(blob); await w.close();
    toast("«"+h.name+"» actualizado ("+(blob.size/1048576).toFixed(1)+" MB)"+(miss.length?". Faltan "+miss.length+" audio(s) sin descargar":""));
  }catch(e){ if(e && e.name==="AbortError") return; toast("No se pudo guardar la copia con audios: "+errMsg(e), true); }
}
/* Local copy (Edge/Chrome): the Fonoteca goes to a folder of the computer, which becomes where the jingles are saved */
async function extractToFolder(){
  try{
    const h = await window.showDirectoryPicker({ id:"jinglera-out", mode:"readwrite" });
    toast("Sacando los jingles a «"+h.name+"»…");
    const d = await h.getDirectoryHandle(tr("Fonoteca"), { create:true });
    let n=0, skipped=0; const done=new Map();
    for(const a of S.audios){
      if(a.missing || !a.blobKey) continue;
      if(done.has(a.blobKey)){ a.file=done.get(a.blobKey); continue; }
      const blob = await IDB.get("blobs", a.blobKey); if(!blob){ skipped++; continue; }
      let name=a.file||((a.name||"jingle")+".mp3");
      try{ const ex=await (await d.getFileHandle(name)).getFile(); if(ex.size===blob.size){ done.set(a.blobKey, name); continue; } const b=stripExt(name), x=name.slice(b.length); let i=2; while(true){ try{ await d.getFileHandle(b+" ("+i+")"+x); i++; }catch(_){ name=b+" ("+i+")"+x; break; } } }catch(_){}
      const fh=await d.getFileHandle(name,{create:true}); const w=await fh.createWritable(); await w.write(blob); await w.close();
      a.file=name; done.set(a.blobKey, name); n++;
    }
    try{ const fh=await h.getFileHandle("Jinglera.html",{create:true}); const w=await fh.createWritable(); await w.write(new Blob([appSource()],{type:"text/html"})); await w.close(); }catch(e){}
    S._origin="folder:"+h.name;
    await IDB.set("kv","folder",h); DEV.source="folder"; persistDev();
    provider = FolderProvider(h); UI.banner(null);
    await syncNow({ direction:"push" });
    toast(n+" jingle(s) copiados a «"+h.name+"». La app trabaja ahora con esa carpeta."+(skipped?" "+skipped+" sin audio descargado.":""));
  }catch(e){ if(e && e.name==="AbortError") return; toast("No se pudieron sacar los jingles: "+errMsg(e), true); }
}
async function exportApp(){ await saveFile("Jinglera.html", new Blob([appSource()],{type:"text/html"})); }

/* ------------------------------ UI helpers --------------------------- */
const ICON = {
  more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  addj:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l8-1.5"/><circle cx="6" cy="18" r="3"/><path d="M18 11v8M14 15h8"/></svg>',
  wfile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  wfolder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/></svg>',
  wdrive:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l6 10-4 7H6l-4-7z"/><path d="M8 3l6 10h8M2 13h12l-6 7"/></svg>',
  wlib:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.5l3.8-1 3.2 14.5-3.8 1z"/></svg>',
  wcopy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  shows:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  help:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/></svg>',
  spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>',
  screen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  sliders:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  data:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/></svg>',
  sync:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>',
  left:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  right:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  lib:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3v16H5zM10.5 4h3v16h-3zM16 5.5l2.9-.8 3.6 14.6-2.9.8z"/></svg>',
  redo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  install:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>',
  sets:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  trash:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1"/><rect x="14" y="4" width="4.5" height="16" rx="1"/></svg>',
  loop:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  vol:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>'
};
function toast(msg, err, action){
  let w=$(".toastwrap"); if(!w){ w=document.createElement("div"); w.className="toastwrap"; document.body.appendChild(w); }
  const t=document.createElement("div"); t.className="toast"+(err?" err":"");
  const sp=document.createElement("span"); sp.textContent=msg; t.appendChild(sp);
  if(action){ w.querySelectorAll(".toast").forEach(x=>{ if(x.querySelector(".tact")) x.remove(); }); const b=document.createElement("button"); b.className="tact"; b.textContent=action.label; b.onclick=()=>{ t.remove(); action.fn(); }; t.appendChild(b); }
  w.appendChild(t);
  setTimeout(()=>{ t.style.transition="opacity .3s"; t.style.opacity="0"; setTimeout(()=>t.remove(),320); }, action?7000:err?6000:2600);
  return t;
}
/* ----------------------- info icons ----------------------- */
function infoize(root){
  root.querySelectorAll(".hint:not([id])").forEach(h=>{
    const txt=h.textContent.trim(); if(!txt){ h.remove(); return; }
    const b=document.createElement("button"); b.type="button"; b.className="info"; b.textContent="i"; b.setAttribute("aria-label","Más información"); b.dataset.info=txt;
    const prev=h.previousElementSibling;
    if(prev && prev.classList.contains("hint")){ prev.before(b); h.remove(); } else h.replaceWith(b);
  });
  root.querySelectorAll(".grp > .note:not([id])").forEach(n=>{
    const h3=n.parentElement.querySelector(":scope > h3, :scope > summary"); if(!h3) return;
    const b=document.createElement("button"); b.type="button"; b.className="info"; b.textContent="i"; b.setAttribute("aria-label","Más información"); b.dataset.info=n.textContent.trim();
    h3.appendChild(b); n.remove();
  });
}
function closeInfo(){ const o=document.querySelector(".infopop"); if(o){ if(o._b) o._b.classList.remove("on"); o.remove(); return o._b; } return null; }
document.addEventListener("click", e=>{
  const b=e.target.closest && e.target.closest(".info");
  if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const was=closeInfo(); if(was===b) return;
  const pop=document.createElement("div"); pop.className="infopop"; pop.textContent=b.dataset.info; pop._b=b; b.classList.add("on");
  document.body.appendChild(pop);
  const r=b.getBoundingClientRect(), pr=pop.getBoundingClientRect();
  pop.style.left=clamp(r.left+r.width/2-pr.width/2, 12, innerWidth-pr.width-12)+"px";
  pop.style.top=(r.bottom+8+pr.height<innerHeight ? r.bottom+8 : Math.max(12, r.top-8-pr.height))+"px";
}, true);
document.addEventListener("pointerdown", e=>{ if(!(e.target.closest && (e.target.closest(".infopop")||e.target.closest(".info")))) closeInfo(); }, true);
function openSheet(build, cls=""){
  const scrim=document.createElement("div"); scrim.className="scrim";
  const sh=document.createElement("div"); sh.className="sheet "+cls; scrim.appendChild(sh);
  const close=()=>{ scrim.remove(); document.removeEventListener("keydown", onKey, true); if(sh._onClose) sh._onClose(); };
  const onKey=e=>{ if(e.key==="Escape"){ e.stopPropagation(); e.preventDefault(); close(); } };
  scrim.addEventListener("pointerdown", e=>{ if(e.target===scrim) close(); });
  scrim._close=close;   // the back button closes the window on top (Back)
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(scrim);
  build(sh, close);
  return close;
}
function confirmDlg(title, text, yes="Aceptar", no="Cancelar"){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f"><button class="btn" data-a="no"></button><button class="btn pri" data-a="yes"></button></div>';
      $("h2",sh).textContent=title; $("p",sh).textContent=text; $('[data-a=no]',sh).textContent=no; $('[data-a=yes]',sh).textContent=yes;
      sh.addEventListener("click", e=>{ const a=e.target.closest("[data-a]"); if(!a) return; answered=true; res(a.dataset.a==="yes"); close(); });
      sh._onClose=()=>{ if(!answered) res(false); };
      setTimeout(()=>$('[data-a=yes]',sh).focus(),30);
    }, "small");
  });
}
/* Several answers (the first one is the main one) and an optional «remember» checkbox: resolves {i, remember}; closing it = the first */
function pickDlg(title, text, labels, check){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p>'+(check?'<label class="row" style="justify-content:flex-start;gap:10px;cursor:pointer"><input type="checkbox" id="pk-rem"><span></span></label>':'')+'</div><div class="sh-f"><span style="flex:1"></span></div>';
      $("h2",sh).textContent=title; $("p",sh).textContent=text; if(check) $("label span",sh).textContent=check;
      const f=$(".sh-f",sh);
      labels.forEach((l,i)=>{ const b=document.createElement("button"); b.className="btn"+(i===0?" pri":""); b.textContent=l; b.onclick=()=>{ answered=true; res({ i, remember:check?$("#pk-rem",sh).checked:false }); close(); }; f.appendChild(b); });
      sh._onClose=()=>{ if(!answered) res({ i:0, remember:false }); };
    }, "small");
  });
}
/* Like confirmDlg, with a «remember» checkbox: resolves {ok, remember} */
function choiceDlg(title, text, yes, no, check){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p><label class="row" style="justify-content:flex-start;gap:10px;cursor:pointer"><input type="checkbox" id="cd-rem"><span></span></label></div><div class="sh-f"><button class="btn" data-a="no"></button><button class="btn pri" data-a="yes"></button></div>';
      $("h2",sh).textContent=title; $("p",sh).textContent=text; $("label span",sh).textContent=check; $('[data-a=no]',sh).textContent=no; $('[data-a=yes]',sh).textContent=yes;
      sh.addEventListener("click", e=>{ const a=e.target.closest("[data-a]"); if(!a) return; answered=true; res({ ok:a.dataset.a==="yes", remember:$("#cd-rem",sh).checked }); close(); });
      sh._onClose=()=>{ if(!answered) res({ ok:false, remember:false }); };
    }, "small");
  });
}
function promptDlg(title, value, okText="Guardar"){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><input type="text" id="pd-in"></div><div class="sh-f"><button class="btn" data-a="no">Cancelar</button><button class="btn pri" data-a="yes"></button></div>';
      $("h2",sh).textContent=title; const inp=$("input",sh); inp.value=value||""; $('[data-a=yes]',sh).textContent=okText;
      const done=v=>{ answered=true; res(v); close(); };
      sh.addEventListener("click", e=>{ const a=e.target.closest("[data-a]"); if(!a) return; done(a.dataset.a==="yes"?inp.value:null); });
      inp.addEventListener("keydown", e=>{ if(e.key==="Enter") done(inp.value); });
      sh._onClose=()=>{ if(!answered) res(null); };
      setTimeout(()=>{ inp.focus(); inp.select(); },30);
    }, "small");
  });
}
function setStatus(state, text){ status.state=state; status.text=text; renderStatus(); }
function renderStatus(){
  const c=$("#st"); if(!c) return;
  c.className="chip "+(status.state==="ok"?"ok":status.state==="busy"?"busy":status.state==="err"?"err":"");
  const sh=openShow();
  c.innerHTML='<i></i><span></span>'; $("span",c).textContent = provider && provider.web && (DEV.pending || dirty) && (netDown || !navigator.onLine) ? tr("Sin subir (sin conexión)") : status.text + (dirty && status.state==="ok" && !set().autosave ? " · "+tr("sin guardar") : "");
  const sb=$("#savebtn"); if(sb){ sb.hidden = set().autosave || !provider || !provider.writePanel; sb.classList.toggle("hl", dirty); }
}
function applySettings(){
  const st=set();
  document.body.classList.toggle("t-dark", st.theme==="dark");
  document.body.classList.toggle("t-light", st.theme==="light");
  document.documentElement.style.setProperty("--fs", st.fontScale);
  document.documentElement.style.setProperty("--tr", st.tileRadius+"px");
  document.body.classList.toggle("handles-all", st.showHandles==="all");
  document.body.classList.toggle("handles-corner", st.showHandles==="corner");
  document.body.classList.toggle("swz-off", st.swipeZone==="never" || (st.swipeZone==="down" && st.trigger!=="down"));
  Audio_.setMaster(masterLevel());
}
function pickFiles(multiple=true, title){
  return openPicker(title || tr("Cargar audio(s) a la Fonoteca"), "audio/*", [".mp3",".wav",".bwf",".ogg",".opus",".m4a",".aac",".flac",".webm",".aif",".aiff",".aifc",".mp2",".mpa"], multiple, "jinglera-audio");
}

/* --------------------------------- UI -------------------------------- */
const REDUCED_MOTION = (()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } })();
const UI = (() => {
  let app, board, track, tabs;
  const tileEls = new Map();
  let raf = 0;

  function mount(){
    app = $("#app");
    app.innerHTML = `
      <div id="bannerslot"></div>
      <div class="top">
        <div class="brand"><span class="logo" id="livedot"><svg viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="jglg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f76707"/><stop offset="1" stop-color="#d9480f"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#jglg)"/><rect x="96" y="96" width="148" height="148" rx="30" fill="#14171c"/><rect x="268" y="96" width="148" height="148" rx="30" fill="#fff" opacity=".9"/><rect x="96" y="268" width="148" height="148" rx="30" fill="#fff" opacity=".9"/><rect x="268" y="268" width="148" height="148" rx="30" fill="#fff"/><path d="M150 130 L208 170 L150 210 Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/></svg></span><span class="bt">JINGLERA</span></div>
        <span class="topbtns" id="topbtns"><button class="ib libbtn" id="libbtn" title="Fonoteca: todos tus audios" aria-label="Fonoteca">${ICON.lib}</button><button class="ib libbtn" id="addbtn" title="Añadir audios al panel que estás viendo" aria-label="Añadir audios">${ICON.addj}</button></span>
        <div class="pagename"><button class="ib arrow" id="prevp" aria-label="Panel anterior">${ICON.left}</button><span class="pnw"><button class="shn" id="shn" data-notr hidden></button><button class="pn" id="pn" data-notr title="Menú del panel"></button></span><button class="ib arrow" id="nextp" aria-label="Panel siguiente">${ICON.right}</button></div>
        <button class="chip" id="st" title="Almacenamiento y sesión: dónde se guardan tus jingles y tu sesión de Google Drive"></button>
        <button class="ib" id="undobtn" title="Deshacer" disabled>${ICON.undo}</button><button class="ib" id="redobtn" title="Rehacer" disabled>${ICON.redo}</button>
        <button class="ib" id="savebtn" title="Guardar" hidden>${ICON.save}</button>
        <button class="ib" id="fsbtn" title="Pantalla completa">${ICON.full}</button>
        <button class="ib" id="editbtn" aria-pressed="false" title="Modo edición: mover casillas y cambiar filas y columnas">${ICON.edit}</button>
        <button class="ib" id="morebtn" title="Ajustes, ayuda y más" aria-label="Más opciones">${ICON.more}</button>
      </div>
      <div id="editbar" role="toolbar" aria-label="Modo edición"><button class="btn pri" id="eb-ok">Listo</button><span class="eb-t" id="eb-t"></span><span class="eb-b"><button class="btn eb-i" id="eb-undo" title="Deshacer" aria-label="Deshacer" disabled>${ICON.undo}</button><button class="btn eb-i" id="eb-redo" title="Rehacer" aria-label="Rehacer" disabled>${ICON.redo}</button><button class="btn" id="eb-lib" title="Fonoteca: todos tus audios, para arrastrarlos a las casillas">Fonoteca</button><button class="btn" id="eb-opt" title="Opciones del audio de la casilla marcada">Opciones…</button><button class="btn" id="eb-pin" title="Fijar las casillas marcadas: no se desplazan cuando se mueven las demás">Fijar</button><button class="btn" id="eb-mv" title="Mover las casillas marcadas a otro panel">Mover a…</button><button class="btn" id="eb-rm" title="Quitar las casillas marcadas del panel (los audios siguen en la Fonoteca)">Quitar</button><button class="btn" id="eb-all" title="Marcar todas las casillas de este panel">Todas</button><button class="btn eb-i" id="eb-more" title="Más acciones" aria-label="Más acciones" hidden>${ICON.more}</button></span></div>
      <div class="board" id="board"><div class="edgehint l" id="edgel"></div><div class="edgehint r" id="edger"></div><div class="track" id="track"></div>
        <div class="gh r" id="ghr" title="Arrastra para añadir o quitar columnas"></div><div class="gh b" id="ghb" title="Arrastra para añadir o quitar filas"></div><div class="gh c" id="ghc" title="Arrastra para cambiar filas y columnas"></div><div class="gridlabel" id="glabel"></div></div>
      <div class="swipezone" id="swz" title="Desliza para cambiar de panel; toca a la izquierda o a la derecha para ir al anterior o al siguiente"><i></i><span>Desliza aquí para cambiar de panel</span><i></i></div>
      <div class="bottom">
        <div class="tabs" id="tabs"></div>
        <button class="ib libbtn" id="instbtn" hidden title="Instalar Jinglera en este dispositivo">${ICON.install}<span class="lbl">Instalar</span></button>
        <div class="transport" id="tport"><label class="tp-pin" id="tp-pin" hidden title="Este audio empezará siempre en el punto donde lo has pausado (en todas sus casillas). Se cambia en las opciones de la casilla → Empezar en."><input type="checkbox" id="tp-pinc"><span>Empezar siempre en</span></label><button class="ib" id="tp-play" aria-label="Pausa" title="Pausa" disabled>${ICON.play}</button><input type="range" id="tp-seek" min="0" max="1000" step="1" value="0" aria-label="Posición de la reproducción" title="Arrastra para adelantar o retrasar lo que suena" disabled><span class="tp-time" id="tp-time" data-notr>—</span><button class="ib tipbtn" id="loopbtn" data-tip="Bucle: repite lo que está sonando hasta que lo pares. Si no suena nada, el próximo jingle que lances sonará en bucle" aria-label="Bucle" aria-pressed="false">${ICON.loop}</button><button class="ib tipbtn" id="unibtn" data-tip="Al unísono: dos jingles que empiezan a la vez (por ejemplo, una base y una acapella)" aria-label="Al unísono">${ICON.link}</button></div>
        <div class="vol"><button class="ib mute" id="mutebtn" title="Silenciar todo" aria-label="Silenciar todo" aria-pressed="false">${ICON.vol}</button><span class="mutelbl">SIN SONIDO</span><input type="range" id="mvol" min="0" max="1.5" step="0.01" title="Volumen general" aria-label="Volumen general"></div>
        <button class="stop" id="stopall" title="Parar todo (Esc)"><span class="sq"></span><span class="lbl">PARAR</span></button>
      </div>
      <div class="side l" id="sidel"></div><div class="side r" id="sider"></div>
      <div class="trashzone" id="trashz"><div class="dz lib" id="dzlib">Quitar del panel</div><div class="dz del" id="dzdel" hidden>Eliminar</div></div>`;
    board=$("#board"); track=$("#track"); tabs=$("#tabs");
    bindHandle($("#ghr"),"r"); bindHandle($("#ghb"),"b"); bindHandle($("#ghc"),"c");
    $("#libbtn").onclick=()=>{ if(document.getElementById("libdock")) closeDock(); else librarySheet(); };
    const brand=$(".top .brand"); brand.setAttribute("role","button"); brand.tabIndex=0; brand.title=tr("Shows");
    brand.onclick=()=>showMenu(brand); brand.addEventListener("contextmenu", e=>{ e.preventDefault(); showMenu(brand); }); brand.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); showMenu(brand); } };
    $("#addbtn").onclick=()=>addSheet(PV()[cur]);
    longPress($("#undobtn"), ()=>popMenu($("#undobtn"), "Historial", [
      { label: hist.length ? "Deshacer: "+hist[hist.length-1].label : "Nada que deshacer", disabled:!hist.length, run:undo },
      { label: redoSt.length ? "Rehacer: "+redoSt[redoSt.length-1].label : "Nada que rehacer", disabled:!redoSt.length, run:redo },
      { label: "Historial de tus shows…", run:()=>backupsSheet() }
    ]), ()=>undo());
    $("#redobtn").onclick=()=>redo();
    bindSwipeZone($("#swz"));
    $("#prevp").onclick=()=>goPage(cur-1); $("#nextp").onclick=()=>goPage(cur+1);
    // the panel name opens the panel menu, the same as its tab (tap, long press or right click)
    const panelMenu=()=>{ const p=PV()[cur]; if(p) pageCtx(p, $("#pn")); };
    longPress($("#pn"), panelMenu, panelMenu);
    $("#shn").onclick=()=>showMenu($("#shn"));
    $("#morebtn").onclick=()=>appMenu($("#morebtn"));
    $("#editbtn").onclick=()=>setEditMode(!arranging);
    EditSel.bind();
    $("#fsbtn").onclick=toggleFS;
    $("#savebtn").onclick=()=>saveRemote();
    $("#st").onclick=()=>{ if(provider && provider.web && !GD.signedIn) connectGoogle(); else dataSheet(); };
    $("#unibtn").onclick=()=>unisonButton();
    $("#tp-play").onclick=()=>{ const v=Audio_.current(); if(!v) return; if(v.paused) Audio_.resume(v); else Audio_.pause(v); updateTransport(); };
    $("#tp-pinc").onchange=e=>pinStart(e.target.checked);
    const sk=$("#tp-seek");
    sk.addEventListener("input", ()=>{ seeking=true; updateTransport(); });
    sk.addEventListener("change", ()=>{ const v=Audio_.current(); if(v) Audio_.seek(v, (+sk.value/1000)*v.dur); seeking=false; updateTransport(); });
    $("#loopbtn").onclick=()=>{ Audio_.toggleLoop(); onVoices(); };
    $("#instbtn").onclick=()=>installButton();
    updateInstallBtn();
    $("#stopall").addEventListener("pointerdown", e=>{ e.preventDefault(); unisonCancel(true); const live=Audio_.state().some(v=>!v.stopping); Audio_.stopAll(live?set().stopAllFadeMs:5); });
    const mv=$("#mvol"); mv.value=set().masterVol; mv.oninput=()=>{ set().masterVol=+mv.value; if(muted) setMuted(false); else Audio_.setMaster(masterLevel()); };
    $("#mutebtn").onclick=()=>{ if(getComputedStyle(mv).display==="none") volPop($("#mutebtn")); else setMuted(!muted); }; mv.onchange=()=>touch({ keepShowDate:true });
    document.addEventListener("fullscreenchange", ()=>{ if(!document.fullscreenElement){ fsLostAt=Date.now(); try{ navigator.keyboard && navigator.keyboard.unlock && navigator.keyboard.unlock(); }catch(_){} } $("#fsbtn").innerHTML = document.fullscreenElement?ICON.unfull:ICON.full; setTimeout(()=>positionTrack(false),50); });
    let rz=0; window.addEventListener("resize", ()=>{ fitTopBtns(); positionTrack(false); clearTimeout(rz); rz=setTimeout(()=>{ if(!document.querySelector(".ghost")) render(); }, 150); });
    Gestures.bind(board);
    FileDrop.bind(board);
  }
  /* Fonoteca and «Añadir audios» go in the top bar, next to the logo, when they fit there without squeezing the panel
     name; otherwise (a phone, the Fonoteca dock open) at the left of the bottom bar */
  /* Phone held sideways (0.56): move the bar controls to the side bars and back. Decided by the space (under 500 px high and wider
     than high), not by the device, like the other layouts. Returns true while the side bars are in use */
  function lowFit(){
    const top=$(".top"), bottom=$(".bottom"), L=$("#sidel"), R=$("#sider"), tp=$("#tport"); if(!top || !L || !R || !tp) return false;
    const low=matchMedia("(max-height:500px) and (orientation:landscape)").matches;
    if(low===document.body.classList.contains("low")) return low;
    document.body.classList.toggle("low", low);
    const brand=$(".brand"), st=$("#st"), g=$("#topbtns"), loop=$("#loopbtn"), uni=$("#unibtn"), edit=$("#editbtn"), more=$("#morebtn"), vol=$(".vol"), stop=$("#stopall");
    if(low){ L.append(brand, st, g, loop, uni); R.append(edit, more, vol, stop); }
    else {
      top.insertBefore(brand, top.firstChild); top.insertBefore(st, $("#undobtn")); top.append(edit, more);
      tp.append(loop, uni); bottom.append(vol, stop);   // #topbtns and .vol: fitTopBtns puts them where they fit
    }
    return low;
  }
  function fitTopBtns(){
    const g=$("#topbtns"), top=$(".top"), bottom=$(".bottom"); if(!g || !top || !bottom) return;
    if(lowFit()){ EditSel.fit(); return; }
    // in edit mode the top bar is hidden (the orange bar takes its place): leave them where they are, so nothing moves below
    if(!arranging){
      if(g.parentNode!==top) top.insertBefore(g, $(".top .brand").nextSibling);
      const pn=$(".top .pagename");
      if(pn && pn.clientWidth<150 || matchMedia("(max-width:640px)").matches) bottom.insertBefore(g, bottom.firstChild);
    }
    const vol=$(".bottom .vol"), tp=$("#tport");
    if(vol && tp){ if(matchMedia("(max-width:640px)").matches){ if(vol.parentNode!==tp) tp.appendChild(vol); } else if(vol.parentNode!==bottom) bottom.insertBefore(vol, $("#stopall")); }
    EditSel.fit();
  }
  function renderChrome(){
    const V=PV(), p=V[cur];
    const pn=$("#pn"); pn.innerHTML="";
    { const bt=$(".brand .bt"), o=openShow(); if(bt){ bt.textContent = o ? o.name : "Jinglera"; bt.classList.toggle("app", !o); bt.setAttribute("data-notr",""); bt.parentNode.title = o ? tr("Show: «{1}»", o.name)+" · "+tr("Opciones del show y otros shows") : tr("Shows"); } }
    if(!p){ pn.textContent=tr("Ningún show abierto"); $("#shn").hidden=true; tabs.innerHTML=""; $("#prevp").disabled=$("#nextp").disabled=true; renderStatus(); return; } { const o=openShow(), sn=$("#shn"); sn.hidden=!o; sn.textContent=o ? o.name : ""; sn.title=o ? tr("Show: «{1}»", o.name) : ""; } pn.append(document.createTextNode(p.name)); const s=document.createElement("span"); s.className="pnum"; s.textContent=(cur+1)+"/"+V.length; pn.append(s);
    $("#prevp").disabled = cur===0; $("#nextp").disabled = cur===V.length-1;
    $("#prevp").style.opacity = cur===0?.35:1; $("#nextp").style.opacity = cur===V.length-1?.35:1;
    tabs.innerHTML="";
    V.forEach((pg,i)=>{
      const b=document.createElement("button"); b.className="tab"+(i===cur?" on":""); b.dataset.i=i;
      b.innerHTML='<span class="pl"></span><span data-notr></span>'; b.lastChild.textContent=pg.name;
      longPress(b, ()=>{ goPage(i); pageCtx(V[i], tabs.querySelector(`.tab[data-i="${i}"]`)||b); }, ()=>{ if(i===cur) pageCtx(V[i], b); else goPage(i); });   // tapping the open panel's name opens its menu
      tabs.appendChild(b);
    });
    const add=document.createElement("button"); add.className="tab add"; add.textContent="+"; add.title="Nuevo panel";
    add.onclick=async()=>{ addPage(); };
    tabs.appendChild(add);
    const on=tabs.querySelector(".tab.on"); if(on) on.scrollIntoView({block:"nearest",inline:"nearest"});
    markTabs();
    renderStatus();
    dockFit();
    fitTopBtns();
  }
  function tileHTML(t){
    const st=set();
    const c = tileColor(t);
    const dur = tileDur(t);
    const badges = [t.loop?'<span class="badge">BUCLE</span>':"", t.mix==="always"?'<span class="badge">MEZCLA</span>':"", t.duck?'<span class="badge">DUCKING</span>':""].join("");
    const corner = (st.tileNumbers?`<span class="tno" data-notr>${t.pos+1}</span>`:"")+(t.pinned?`<span class="pin" title="Fija en esta casilla">${ICON.pin}</span>`:"")+(t.hotkey&&st.hotkeys?`<span class="key">${esc(t.hotkey.toUpperCase())}</span>`:"");
    return `<span class="prog"></span>${corner?`<span class="corner">${corner}</span>`:""}<span class="lock">${ICON.link}</span><span class="big" data-notr></span>
      <span class="nm" data-notr>${esc(t.name||stripExt(t.file))}</span>
      <span class="meta"><span class="badges">${badges}</span><span class="dur" data-notr>${dur?fmtTime(dur):""}</span></span>`;
  }
  function tileDur(t){ const d=t.duration||0; const s=t.trimStart||0, e=t.trimEnd>0?t.trimEnd:d; return d? Math.max(0,e-s):0; }
  function hash(s){ let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return Math.abs(h); }
  function fitSwipeZone(){
    const z=$("#swz"); if(!z) return;
    if(document.body.classList.contains("swz-off")){ z.style.height=""; return; }
    const base=30, extra=Math.max(0, z.offsetHeight-base);
    if(set().tileShape==="fill"){ if(extra) z.style.height=base+"px"; return; }
    const total=board.clientHeight+extra, gap=set().gap, ins=arrangeInset();
    let slack=Infinity;
    for(const p of PV()){ const L=layoutFor(p, board.clientWidth, total); slack=Math.min(slack, total-(L.rows*L.ch+gap*(L.rows-1)+4+ins)); }
    const h = base + clamp(Math.floor(slack)-6, 0, Math.round(innerHeight*0.3));
    if(Math.abs(h-z.offsetHeight)>1) z.style.height=h+"px";
  }
  const NEAR = 2;   // panels on each side that are built; the others are empty until reached
  function render(){
    tileEls.clear();
    fitSwipeZone();
    track.innerHTML="";
    if(!openShow()){ const e=document.createElement("div"); e.className="noshow"; e.innerHTML='<b>Ningún show abierto</b><span>Un show es tu botonera para un programa o un DJ: sus paneles con sus jingles. La Fonoteca es común a todos.</span><div><button class="btn pri" data-a="new">Nuevo show</button> <button class="btn" data-a="open">Abrir un show…</button></div>';
      e.onclick=ev=>{ const b=ev.target.closest("[data-a]"); if(!b) return; if(b.dataset.a==="new") newShowDlg(); else showsSheet(); }; track.appendChild(e); }
    PV().forEach((p,pi)=>{
      if(Math.abs(pi-cur)>NEAR){ const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi; el.dataset.lazy="1"; track.appendChild(el); return; }
      track.appendChild(buildPage(p, pi));
    });
    positionTrack(false);
    renderChrome();
    onVoices();
    placeHandles();
  }
  /* Builds the panels around the current one that are still empty (after changing panel) */
  function ensurePages(){
    if(!S || !track) return; let built=false;
    const V=PV();
    for(let pi=Math.max(0,cur-NEAR); pi<=Math.min(V.length-1,cur+NEAR); pi++){
      const el=track.children[pi]; if(el && el.dataset.lazy){ track.replaceChild(buildPage(V[pi], pi), el); built=true; }
    }
    if(built) onVoices();
  }
  function buildPage(p, pi){
      const g=gridOf(p);
      const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi;
      const gap=set().gap, shape=set().tileShape;
      const L=layoutFor(p, board.clientWidth, board.clientHeight); el._lay=L;
      if(shape!=="fill"){
        el.style.gridTemplateColumns=`repeat(${L.cols},${Math.floor(L.cw)}px)`;
        el.style.gridTemplateRows=`repeat(${L.rows},${Math.floor(L.ch)}px)`;
      } else {
        el.style.gridTemplateColumns=`repeat(${L.cols},minmax(0,1fr))`;
        el.style.gridTemplateRows=`repeat(${L.rows},minmax(0,1fr))`;
      }
      const ins=arrangeInset(); if(ins) el.style.padding=`2px ${2+ins}px ${2+ins}px 2px`;
      el.style.setProperty("--gap", gap+"px");
      const minDim = Math.min(L.cw, L.ch)*1.15;
      el.style.setProperty("--tfs", clamp(Math.round(minDim/7.5),11,44)+"px");
      const cap=g.rows*g.cols, at=new Map(p.tiles.map(t=>[t.pos,t]));
      for(let pos=0; pos<cap; pos++){
        const t=at.get(pos);
        const d=document.createElement("div"); d.className="tile"; d.dataset.pi=pi; d.dataset.pos=pos; d.tabIndex=-1;
        if(t){
          d.dataset.id=t.id; const c=tileColor(t);
          const ink=textColorFor(c); d.style.setProperty("--c", c); d.style.setProperty("--tc", ink); if(ink!=="#fff") d.classList.add("ink-dark");
          d.innerHTML=tileHTML(t); if(t.missing){ d.classList.add("missing"); d.dataset.missing=tr("Falta el archivo"); } if(loadingKeys.has(t.blobKey)) d.classList.add("loading");
          tileEls.set(t.id, d);
          if(Unison.locked===t.id) d.classList.add("locked");
        } else { d.classList.add("empty"); if(!set().showEmptyPlus) d.classList.add("hide-empty"); d.innerHTML=(set().tileNumbers?`<span class="corner"><span class="tno" data-notr>${pos+1}</span></span>`:"")+'<span class="plus">+</span>'; }
        el.appendChild(d);
      }
      return el;
  }
  /* ---- resize handles (Arrange mode) ---- */
  function bindSwipeZone(z){
    let st=null;
    z.addEventListener("pointerdown", e=>{ e.preventDefault(); try{ z.setPointerCapture(e.pointerId); }catch(_){} st={ x0:e.clientX, dx:0, t0:performance.now(), active:false }; });
    z.addEventListener("pointermove", e=>{ if(!st) return; st.dx=e.clientX-st.x0; if(Math.abs(st.dx)>6) st.active=true;
      if(st.active){ let d=st.dx; if((cur===0&&d>0)||(cur===PV().length-1&&d<0)) d*=0.3; dragTrack(d); } });
    const end=e=>{ if(!st) return; const s0=st; st=null;
      if(!s0.active){ const r=z.getBoundingClientRect(); if(e.clientX<r.left+r.width/3) goPage(cur-1); else if(e.clientX>r.right-r.width/3) goPage(cur+1); else positionTrack(true); return; }
      const w=board.clientWidth, v=s0.dx/Math.max(1,performance.now()-s0.t0);
      if(s0.dx<-w*0.15 || v<-0.4) goPage(cur+1); else if(s0.dx>w*0.15 || v>0.4) goPage(cur-1); else positionTrack(true); };
    z.addEventListener("pointerup", end); z.addEventListener("pointercancel", end);
  }
  function placeHandles(){
    if(!board) return;
    if(!arranging) return;
    const pg=track.children[cur]; if(!pg) return;
    const tiles=pg.querySelectorAll(".tile"); if(!tiles.length) return;
    const br=board.getBoundingClientRect();
    let L=Infinity,T=Infinity,R=-Infinity,B=-Infinity;
    tiles.forEach(t=>{ const r=t.getBoundingClientRect(); L=Math.min(L,r.left); T=Math.min(T,r.top); R=Math.max(R,r.right); B=Math.max(B,r.bottom); });
    // the panel may be shifted by the animation; correct with its own offset
    const off=pg.getBoundingClientRect().left-br.left;
    L-=br.left+off; R-=br.left+off; T-=br.top; B-=br.top;
    const gr=$("#ghr"), gb=$("#ghb"), gc=$("#ghc");
    gr.style.left=(R+9)+"px"; gr.style.top=(T+(B-T)/2-28)+"px";
    gb.style.left=(L+(R-L)/2-28)+"px"; gb.style.top=(B+9)+"px";
    gc.style.left=(R+7)+"px"; gc.style.top=(B+7)+"px";
  }
  function gridLabel(cols, rows, bad){
    const el=$("#glabel");
    if(cols==null){ el.classList.remove("on","no"); return; }
    const n=cols*rows;
    el.innerHTML = set().layout==="fixed" ? `${cols} × ${rows}<small>${n} casillas</small>` : `${n} casillas<small>${cols} × ${rows} en esta pantalla</small>`;
    el.classList.add("on"); el.classList.toggle("no", !!bad);
  }
  function bindHandle(el, axis){
    el.addEventListener("pointerdown", e=>{
      e.stopPropagation(); e.preventDefault();
      if(el._busy) return; el._busy=true;
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      const p=PV()[cur], pg=track.children[cur]; if(!pg){ el._busy=false; return; }
      const L0=pg._lay, s=GridEdit.begin(p), STEP=40, x0=e.clientX, y0=e.clientY, snap0=snapS();
      let lc=L0.cols, lr=L0.rows, changed=false;
      gridLabel(lc, lr);
      const mv=ev=>{
        if(ev.pointerId!==e.pointerId) return;
        const dc = axis!=="b" ? Math.round((ev.clientX-x0)/STEP) : 0;
        const dr = axis!=="r" ? Math.round((ev.clientY-y0)/STEP) : 0;
        const nc=clamp(L0.cols+dc,1,20), nr=clamp(L0.rows+dr,1,20);
        let bad=false;
        if(nc!==lc || nr!==lr){ if(GridEdit.apply(s, nr, nc)){ lc=nc; lr=nr; changed=true; render(); } else bad=true; }
        gridLabel(lc, lr, bad);
      };
      const up=ev=>{
        if(ev && ev.pointerId!==undefined && ev.pointerId!==e.pointerId) return;
        window.removeEventListener("pointermove",mv,true); window.removeEventListener("pointerup",up,true); window.removeEventListener("pointercancel",up,true); el.removeEventListener("lostpointercapture",up);
        el._busy=false; el.style.transform=""; gridLabel(null);
        if(changed){ checkpoint("Tamaño de «"+p.name+"»", snap0); touch(); }
        render();
      };
      // listen on the window: even if the finger leaves the handle, it is always released and goes back to its place
      window.addEventListener("pointermove",mv,true); window.addEventListener("pointerup",up,true); window.addEventListener("pointercancel",up,true); el.addEventListener("lostpointercapture",up);
    });
  }
  function positionTrack(anim){
    track.classList.toggle("anim", !!anim);
    track.style.transform=`translateX(${-cur*100}%)`;
  }
  function dragTrack(dx){ track.classList.remove("anim"); track.style.transform=`translateX(calc(${-cur*100}% + ${dx}px))`; }
  function updateTileMeta(t){
    const d=tileEls.get(t.id); if(!d) return;
    d.classList.toggle("loading", loadingKeys.has(t.blobKey));
    d.classList.toggle("missing", !!t.missing); if(t.missing) d.dataset.missing=tr("Falta el archivo");
    const du=d.querySelector(".dur"); if(du){ const v=tileDur(t); du.textContent=v?fmtTime(v):""; }
  }
  function markTabs(){
    const live=new Set(Audio_.state().filter(v=>!v.stopping).map(v=>v.tileId));
    PV().forEach((p,i)=>{ const b=tabs.querySelector(`.tab[data-i="${i}"]`); if(b) b.classList.toggle("has-play", p.tiles.some(t=>live.has(t.id))); });
    $("#livedot").classList.toggle("live", live.size>0);
    const lb=$("#loopbtn"); if(lb){ const v=Audio_.current(), on = v ? !!v.loop : Audio_.loopArmed(); lb.classList.toggle("on", on); lb.setAttribute("aria-pressed", on ? "true" : "false"); }
  }
  function onVoices(){ markTabs(); updateTransport(); if(!raf) raf=requestAnimationFrame(tick); }
  /* Time bar: position of what is playing (the latest one), drag to move it; pause / carry on on its left.
     The time is counted in the file, so an audio with «Empezar en» starts at that second, not at 0. */
  let seeking=false;
  /* «Empezar siempre en», shown while paused: the pause point becomes the audio's «Empezar en» (trimStart, the same
     setting as in the tile options, so it applies to every tile of that audio); unticking it while still paused
     puts back the previous one. v.pinPrev keeps that previous value for the voice. */
  function pinStart(on){
    const v=Audio_.current(); if(!v || !v.paused) return;
    const ft=findTile(v.tileId), a=ft && ft.t.A; if(!a){ updateTransport(); return; }
    const abs=+(v.offset+(v.pausedAt||0)).toFixed(3);
    if(on){
      checkpoint("Empezar siempre en "+abs.toFixed(2)+" s");
      if(v.pinPrev==null) v.pinPrev=a.trimStart||0; a.trimStart=abs; Audio_.moveStart(v, abs);
      toast(tr("«{1}» empezará siempre en {2} s", a.name||a.file, abs.toFixed(2)));
    } else if(v.pinPrev!=null){
      checkpoint("Quitar «Empezar siempre en»");
      a.trimStart=v.pinPrev; delete v.pinPrev; Audio_.moveStart(v, a.trimStart);
    }
    touch(); refreshAudio(a); updateTransport();
  }
  function updateTransport(){
    const v=Audio_.current(), b=$("#tp-play"), r=$("#tp-seek"), tt=$("#tp-time"); if(!b) return;
    b.disabled=!v; r.disabled=!v;
    const pin=$("#tp-pin"), pz=!!(v && v.paused && findTile(v.tileId)); if(pin.hidden===pz) pin.hidden=!pz;
    if(pz){ const a=findTile(v.tileId).t.A; $("#tp-pinc").checked = v.pinPrev!=null && !(v.pausedAt>0.0005) && a && Math.abs((a.trimStart||0)-v.offset)<0.0005; }
    if(!v){ if(b._st!=="none"){ b._st="none"; b.innerHTML=ICON.play; r.value=0; tt.textContent="—"; } return; }
    const st=v.paused?"play":"pause";
    if(b._st!==st){ b._st=st; b.innerHTML=v.paused?ICON.play:ICON.pause; b.setAttribute("aria-label", v.paused?tr("Continuar"):tr("Pausa")); b.title=v.paused?tr("Continuar"):tr("Pausa"); }
    const p=Audio_.posOf(v); if(!seeking) r.value=Math.round(p/v.dur*1000);
    const txt=fmtTime(v.offset+(seeking ? (+r.value/1000)*v.dur : p))+" / "+fmtTime(v.offset+v.dur); if(tt.textContent!==txt) tt.textContent=txt;
  }
  function tick(){
    raf=0;
    const vs=Audio_.state(); const now=Audio_.now(); const st=set();
    const pulse = st.pulse && !REDUCED_MOTION && !document.querySelector(".ghost");
    const active=new Map();
    for(const v of vs){ if(v.stopping) continue; const pos=Audio_.posOf(v); const prev=active.get(v.tileId); if(!prev || v.start>prev.start) active.set(v.tileId,{pos, dur:v.dur, loop:v.loop, start:v.start, paused:!!v.paused}); }
    for(const [id,d] of tileEls){
      const a=active.get(id);
      if(a){
        d.classList.add("playing"); d.classList.toggle("paused", a.paused);
        d.firstChild.style.transform=`scaleX(${clamp(a.pos/a.dur,0,1)})`;
        const rem=a.dur-a.pos;
        const big=d.querySelector(".big");
        const txt = st.timeMode==="elapsed" ? fmtTime(a.pos) : st.timeMode==="both" ? fmtTime(a.pos)+" / -"+fmtTime(rem) : st.timeMode==="none" ? "" : "-"+fmtTime(rem);
        if(big.textContent!==txt) big.textContent=txt;
        d.classList.toggle("warn", !a.loop && st.warnSec>0 && rem<=st.warnSec);
        // moves with the sound: like a press, deeper on the loud moments
        if(pulse){ const l=Audio_.levelOf(id), p0=d._lv||0; d._lv = l>p0 ? p0+(l-p0)*0.75 : p0*0.8+l*0.2; const v=d._lv;
          d.style.transform=`scale(${(1-0.14*v).toFixed(4)}) rotate(${(((v*997)%2)-1)*1.2*v}deg)`; d.style.filter=`brightness(${(1+0.22*v).toFixed(3)}) saturate(${(1+0.5*v).toFixed(3)})`;
          d.style.boxShadow=`inset 0 0 ${Math.round(8+26*v)}px ${Math.round(2+6*v)}px rgba(255,255,255,${(0.12+0.3*v).toFixed(2)})`; d._pul=true; }
        else if(d._pul){ d._pul=false; d._lv=0; d.style.transform=""; d.style.filter=""; d.style.boxShadow=""; }
      } else if(d.classList.contains("playing")){
        d.classList.remove("playing","warn","paused"); d.firstChild.style.transform="scaleX(0)";
        if(d._pul){ d._pul=false; d._lv=0; d.style.transform=""; d.style.filter=""; d.style.boxShadow=""; }
      }
    }
    updateTransport();
    if(vs.length) raf=requestAnimationFrame(tick); else markTabs();
  }
  function banner(html, actions){
    const slot=$("#bannerslot"); const had=!!slot.firstChild; slot.innerHTML="";
    if(!html){ if(had) setTimeout(()=>{ if(S) render(); },0); return; }
    const b=document.createElement("div"); b.className="banner"; b.innerHTML="<span>"+html+"</span>";
    for(const [label,fn,pri] of actions||[]){ const x=document.createElement("button"); x.className="btn"+(pri?" pri":""); x.textContent=label; x.onclick=fn; b.appendChild(x); }
    slot.appendChild(b);
    setTimeout(()=>{ if(S) render(); },0);
  }
  return { mount, render, ensurePages, renderChrome, positionTrack, dragTrack, updateTileMeta, onVoices, banner, placeHandles, gridLabel, tileEls, get board(){return board;}, get track(){return track;} };
})();
function render(anim){ if(S) ensureOpenShow(); UI.render(); if(anim) UI.positionTrack(true); if(arranging) EditSel.mark();
  const d=document.getElementById("libdock"); if(d && d._refresh && !d._rq) d._rq=requestAnimationFrame(()=>{ d._rq=0; if(d.isConnected) d._refresh(); }); }

/* ----------------------------- gestures ------------------------------ */
const Gestures = (() => {
  const ptrs = new Map(); // pointerId -> info
  let lastTouch = -1e9;   // phones also send «contextmenu» on a long press: only a mouse's right click counts
  let drag = null;        // {id, ghost, srcEl, edgeTimer, edgeDir, overEl, pid}
  let swipe = null;       // {pid, x0, dx, t0}
  let pinch = null;       // {pts:Map, d0, L0, s, lc, lr, changed}
  const dist = m => { const [a,b]=[...m.values()]; return Math.hypot(a.x-b.x, a.y-b.y); };
  function startPinch(){
    if(drag) cleanupDrag();
    swipe=null;
    const pts=new Map();
    for(const [id,inf] of ptrs){ clearTimeout(inf.lp); inf.cancelled=true; if(inf.tEl) inf.tEl.classList.remove("pressed"); pts.set(id,{x:inf.x, y:inf.y}); }
    const pg=UI.track.children[cur]; if(!pg) return;
    pinch={ pts, d0:Math.max(30, dist(pts)), L0:pg._lay, s:GridEdit.begin(PV()[cur]), lc:pg._lay.cols, lr:pg._lay.rows, changed:false, snap0:snapS() };
    UI.gridLabel(pinch.lc, pinch.lr);
  }
  function movePinch(e){
    pinch.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const sc=dist(pinch.pts)/pinch.d0;
    const nc=clamp(Math.round(pinch.L0.cols/sc),1,20), nr=clamp(Math.round(pinch.L0.rows/sc),1,20);
    let bad=false;
    if(nc!==pinch.lc || nr!==pinch.lr){ if(GridEdit.apply(pinch.s, nr, nc)){ pinch.lc=nc; pinch.lr=nr; pinch.changed=true; render(); } else bad=true; }
    UI.gridLabel(pinch.lc, pinch.lr, bad);
  }
  function endPinch(){ const ch=pinch.changed, sn=pinch.snap0; pinch=null; UI.gridLabel(null); if(ch){ checkpoint("Tamaño de la cuadrícula", sn); touch(); } render(); }
  function tileFrom(el){ return el && el.closest ? el.closest(".tile") : null; }
  function bind(board){
    // right click: a tile's options (never plays); elsewhere on the board, the panel's menu
    board.addEventListener("contextmenu", e=>{ e.preventDefault(); if(drag || pinch || ptrs.size || (e.pointerType && e.pointerType!=="mouse") || performance.now()-lastTouch<1500) return; const tEl=tileFrom(e.target);
      if(!tEl){ const p=PV()[cur]; if(p) pageCtx(p, pointAnchor(e)); return; }
      if(tEl.dataset.id) tileSheet(tEl.dataset.id); else emptyTileMenu(tEl); });
    // edit mode: double click / double tap opens the options too
    board.addEventListener("dblclick", e=>{ if(!arranging) return; const tEl=tileFrom(e.target); if(tEl && tEl.dataset.id){ EditSel.only(tEl.dataset.id); tileSheet(tEl.dataset.id); } });
    board.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, {passive:false});
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  }
  function onDown(e){
    if(e.pointerType!=="mouse") lastTouch=performance.now();
    if(e.button!==undefined && e.button!==0 && e.pointerType==="mouse") return;
    Audio_.unlock();
    const tEl = tileFrom(e.target);
    const st = set();
    const info = { pid:e.pointerId, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, t0:performance.now(), tEl, id:tEl&&tEl.dataset.id, moved:false, fired:false, voiceTile:null, lp:null, cancelled:false };
    ptrs.set(e.pointerId, info);
    if(pinch){ info.cancelled=true; return; }
    if(arranging && ptrs.size===2){ startPinch(); return; }
    try{ e.target.releasePointerCapture && e.target.releasePointerCapture(e.pointerId); }catch(_){}
    if(tEl){ tEl.classList.add("pressed"); }
    // edit mode: nothing sounds; moving drags at once, holding still opens the options, a tap marks
    if(tEl && arranging){ info.lp = setTimeout(()=>longPressMenu(info), st.longPressMs); }
    else if(info.id){
      const ft=findTile(info.id);
      if(st.trigger==="down" && ft && !ft.t.missing){ info.fired=fireTile(ft.t); info.voiceTile=info.fired?ft.t:null; }
    }
    // can it start a swipe?
    const canSwipe = !info.id || (!arranging && st.trigger==="up" && st.swipeOnTiles);
    if(canSwipe && !swipe && ptrs.size===1) swipe = { pid:e.pointerId, x0:e.clientX, y0:e.clientY, dx:0, t0:performance.now(), active:false };
  }
  function onMove(e){
    const info=ptrs.get(e.pointerId);
    if(info){ info.x=e.clientX; info.y=e.clientY; }
    if(pinch && pinch.pts.has(e.pointerId)){ e.preventDefault(); movePinch(e); return; }
    if(drag && drag.pid===e.pointerId){ e.preventDefault(); moveDrag(e); return; }
    if(!info) return;
    const dx=e.clientX-info.x0, dy=e.clientY-info.y0;
    if(arranging && info.tEl && !info.moved && !info.cancelled && Math.hypot(dx,dy)>8){ startDrag(info, e, true); if(drag){ drag.moved=true; moveDrag(e); } return; }
    if(!info.moved && Math.hypot(dx,dy)>10){ info.moved=true; clearTimeout(info.lp); if(info.tEl) info.tEl.classList.remove("pressed"); }
    if(swipe && swipe.pid===e.pointerId){
      swipe.dx=dx;
      if(!swipe.active && Math.abs(dx)>14 && Math.abs(dx)>Math.abs(dy)*1.2){ swipe.active=true; info.cancelled=true; }
      if(swipe.active){
        e.preventDefault();
        let d=dx; if((cur===0&&d>0)||(cur===PV().length-1&&d<0)) d*=0.3;
        UI.dragTrack(d);
      }
    }
  }
  function onUp(e){
    const info=ptrs.get(e.pointerId);
    if(pinch && pinch.pts.has(e.pointerId)){ ptrs.delete(e.pointerId); endPinch(); return; }
    if(drag && drag.pid===e.pointerId){ endDrag(e); ptrs.delete(e.pointerId); return; }
    if(!info) return;
    ptrs.delete(e.pointerId); clearTimeout(info.lp);
    if(info.tEl) info.tEl.classList.remove("pressed");
    if(swipe && swipe.pid===e.pointerId){
      const s=swipe; swipe=null;
      if(s.active){
        const w=UI.board.clientWidth, v=s.dx/Math.max(1,performance.now()-s.t0);
        if(s.dx<-w*0.18 || v<-0.5) goPage(cur+1); else if(s.dx>w*0.18 || v>0.5) goPage(cur-1); else UI.positionTrack(true);
        return;
      }
    }
    if(info.cancelled || info.moved) return;
    // simple tap
    if(info.tEl){
      if(info.id && arranging){ EditSel.toggle(info.id); }
      else if(info.id){ if(set().trigger==="up"){ const ft=findTile(info.id); if(ft && !ft.t.missing) fireTile(ft.t); else if(ft) tileSheet(ft.t.id); } }
      else emptyTileMenu(info.tEl);
    }
  }
  function emptyTileMenu(tEl){
      { const pi=+tEl.dataset.pi, pos=+tEl.dataset.pos, put=fs=>fs.length&&addAudioFiles(PV()[pi], fs, pos), info={ tEl };
        if(!GDRIVE_OK && !S.audios.length) pickFiles(true).then(put);
        else if(!GDRIVE_OK) popMenu(info.tEl, "", [ { label:"Añadir desde la Fonoteca…", run:()=>pickFromLibrary(PV()[pi], pos) }, { label:"Añadir desde este dispositivo…", run: async()=>put(await pickFiles(true)) } ]);
        else popMenu(info.tEl, "", [ ...(S.audios.length ? [{ label:"Añadir desde la Fonoteca…", run:()=>pickFromLibrary(PV()[pi], pos) }] : []), { label:"Añadir desde este dispositivo…", run: async()=>put(await pickFiles(true)) }, { label:"Añadir desde Google Drive…", run: async()=>put(await fromGoogleDrive()) } ]); }
  }
  function onCancel(e){
    const info=ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if(pinch && pinch.pts.has(e.pointerId)){ endPinch(); return; }
    if(info){ clearTimeout(info.lp); if(info.tEl) info.tEl.classList.remove("pressed"); }
    if(drag && drag.pid===e.pointerId) cancelDrag();
    if(swipe && swipe.pid===e.pointerId){ swipe=null; UI.positionTrack(true); }
  }
  /* Long press outside edit mode: the tile's options (an empty tile: what to add), never a move */
  function longPressMenu(info){
    if(info.moved || info.cancelled || drag || !ptrs.has(info.pid)) return;
    if(swipe && swipe.pid===info.pid) swipe=null;
    info.cancelled=true; info.tEl.classList.remove("pressed");
    try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
    if(info.id){ EditSel.only(info.id); tileSheet(info.id); } else emptyTileMenu(info.tEl);
  }
  function startDrag(info, e0, force){
    if((!force && info.moved) || info.cancelled || !ptrs.has(info.pid)) return;
    if(swipe && swipe.pid===info.pid) swipe=null;
    info.cancelled=true;
    if(info.fired && set().cancelOnLongPress && info.voiceTile){
      if(performance.now()-info.t0 < set().longPressMs+200) Audio_.stopTile(info.voiceTile.id, 40);
    }
    try{ navigator.vibrate && navigator.vibrate(12); }catch(_){}
    const src=info.tEl; src.classList.remove("pressed");
    const r=src.getBoundingClientRect();
    const ghost=src.cloneNode(true); ghost.classList.add("ghost"); ghost.classList.remove("playing","warn","pressed","dragsrc","droptarget","shifted","dropfile");
    const gx = info.x ?? info.x0, gy = info.y ?? info.y0;
    ghost.style.width=r.width+"px"; ghost.style.height=r.height+"px"; ghost.style.left=(gx-r.width/2)+"px"; ghost.style.top=(gy-r.height/2)+"px";
    const group = arranging && info.id && EditSel.has(info.id) ? EditSel.ids().length : 0;
    if(group){ const g=document.createElement("span"); g.className="grpn"; g.textContent=group; ghost.appendChild(g);
      for(const x of EditSel.ids()){ const el=document.querySelector(`.tile[data-id="${CSS.escape(x)}"]`); if(el) el.classList.add("dragsrc"); } }
    document.body.appendChild(ghost);
    let bar=$(".insbar"); if(!bar){ bar=document.createElement("div"); bar.className="insbar"; document.body.appendChild(bar); }
    src.classList.add("dragsrc");
    const gapSrc = info.id ? null : { pi:+src.dataset.pi, pos:+src.dataset.pos };
    drag = { id:info.id, gap:gapSrc, pid:info.pid, ghost, src, bar, w:r.width, h:r.height, x:gx, y:gy, x0:info.x0, y0:info.y0, moved:false, target:null, tkey:"init", edgeTimer:null, edgeDir:0, trashHot:false, tab:null, tabTimer:null, group };
    document.body.classList.toggle("tiledrag", !!info.id);
    $("#dzlib").hidden = !!gapSrc; $("#dzdel").hidden = !gapSrc;
    $("#dzdel").textContent = gapSrc ? "Quitar el hueco" : "Eliminar";
    $("#trashz").classList.add("on");
    updateTarget(false);
  }
  function moveDrag(e){
    drag.x=e.clientX; drag.y=e.clientY;
    if(Math.hypot(drag.x-drag.x0, drag.y-drag.y0)>8) drag.moved=true;
    drag.ghost.style.left=(drag.x-drag.w/2)+"px"; drag.ghost.style.top=(drag.y-drag.h/2)+"px";
    // destino
    const inside = el => { if(el.hidden) return false; const r=el.getBoundingClientRect(); return drag.x>=r.left-10 && drag.x<=r.right+10 && drag.y>=r.top-10 && drag.y<=r.bottom+10; };
    const zl=$("#dzlib"), zd=$("#dzdel");
    drag.zone = inside(zl) ? "lib" : inside(zd) ? "del" : null;
    zl.classList.toggle("hot", drag.zone==="lib"); zd.classList.toggle("hot", drag.zone==="del");
    drag.trashHot = !!drag.zone;
    // panel names in the bottom bar: dropping on one moves the tile to that panel; resting on it opens that panel
    const tab = drag.id && !drag.zone ? tabUnder(drag.x, drag.y) : null;
    if(tab!==drag.tab){
      clearTimeout(drag.tabTimer); drag.tab=tab; markDropTab(); drag.ghost.classList.toggle("ontab", tab!=null);
      if(tab!=null && tab>=0 && tab!==cur) drag.tabTimer=setTimeout(()=>{ if(!drag || drag.tab!==tab) return; clearPreview(); drag.tkey=""; drag.target=null; goPage(tab); markDropTab(); }, 700);
    }
    updateTarget(drag.trashHot || tab!=null);
    // edges: change panel
    const br=UI.board.getBoundingClientRect();
    const onBoard = drag.y>=br.top && drag.y<=br.bottom;
    const dir = !onBoard ? 0 : drag.x < br.left+44 ? -1 : drag.x > br.right-44 ? 1 : 0;
    $("#edgel").classList.toggle("on", dir===-1 && cur>0);
    $("#edger").classList.toggle("on", dir===1);
    if(dir!==drag.edgeDir){
      clearTimeout(drag.edgeTimer); drag.edgeDir=dir;
      if(dir) drag.edgeTimer=setTimeout(function flip(){
        if(!drag) return;
        if(dir===1 && cur===PV().length-1){ toast("Suelta en el borde para crear un panel nuevo… (o vuelve atrás)"); return; }
        clearPreview(); drag.tkey=""; drag.target=null; goPage(cur+dir); drag.edgeTimer=setTimeout(flip, 900);
      }, 650);
    }
  }
  /* Panel name of the bottom bar under the pointer (its index), or null. Near the ends of the bar its names scroll */
  function tabUnder(x, y){
    const bar=$("#tabs"); if(!bar) return null;
    const br=bar.getBoundingClientRect();
    if(y<br.top-6 || y>br.bottom+6 || x<br.left || x>br.right) return null;
    if(bar.scrollWidth>bar.clientWidth){ if(x<br.left+28) bar.scrollLeft-=12; else if(x>br.right-28) bar.scrollLeft+=12; }
    for(const b of bar.querySelectorAll(".tab[data-i]")){
      const r=b.getBoundingClientRect();
      if(x>=Math.max(r.left,br.left) && x<=Math.min(r.right,br.right)) return +b.dataset.i;
    }
    const add=bar.querySelector(".tab.add"); if(add){ const r=add.getBoundingClientRect(); if(x>=r.left && x<=r.right) return -1; }   // «+»: a new panel
    return null;
  }
  function markDropTab(){
    document.querySelectorAll("#tabs .tab.droptab").forEach(b=>b.classList.remove("droptab"));
    if(drag && drag.tab!=null){ const b=document.querySelector(drag.tab<0 ? "#tabs .tab.add" : `#tabs .tab[data-i="${drag.tab}"]`); if(b) b.classList.add("droptab"); }
  }
  /* Drop target when dragging: centre of a tile = swap; strip between two tiles = insert */
  function dragSource(){
    if(drag.gap){ const page=PV()[drag.gap.pi]; return page ? { page, tile:null, idx:drag.gap.pos } : null; }
    const f=findTile(drag.id); return f ? { page:f.p, tile:f.t, idx:f.t.pos } : null;
  }
  function updateTarget(overTrash){
    const pg=UI.track.children[cur];
    const src=dragSource(); if(!src) return;
    const page=PV()[cur];
    const here = src.page===page;
    let tg=null;
    if(!overTrash && pg){
      let best=null, bd=Infinity;
      for(const el of pg.querySelectorAll(".tile")){
        const r=el.getBoundingClientRect();
        const dx=Math.max(r.left-drag.x, 0, drag.x-r.right), dy=Math.max(r.top-drag.y, 0, drag.y-r.bottom);
        const d=Math.hypot(dx,dy); if(d<bd){ bd=d; best={el,r}; }
      }
      if(best && bd<=Math.max(12, set().gap+8)){
        const {el,r}=best, pos=+el.dataset.pos, fx=(drag.x-r.left)/r.width;
        const edge=Math.min(0.28, 70/r.width);
        if(fx<edge || fx>1-edge){
          const ip = fx<edge ? pos : pos+1;
          const occ = tileAt(page, ip);
          const side = fx<edge ? "l" : "r";
          if(here && (ip===src.idx || ip===src.idx+1)) tg=null;                 // next to itself: nothing changes
          else if(occ) tg={ mode:"insert", pos:ip, r, side };
          else if(!src.tile) tg=null;                                            // a gap next to another gap: nothing
          else if(ip<capOf(page)) tg={ mode:"move", pos:ip, el: pg.children[ip] };
          else tg={ mode:"insert", pos:ip, r, side:"r" };
        } else {
          const occ=tileAt(page,pos);
          if(here && pos===src.idx) tg=null;
          else if(occ && occ.pinned) tg=null;                                    // a pinned tile is not swapped away
          else if(occ) tg={ mode:"swap", pos, el };
          else if(src.tile) tg={ mode:"move", pos, el };
        }
      }
    }
    const key = tg ? tg.mode+":"+tg.pos+":"+(tg.side||"") : "";
    if(key===drag.tkey) return;
    drag.tkey=key; clearPreview(); drag.target=tg;
    if(tg && tg.el) tg.el.classList.add("droptarget");
    if(tg && tg.mode==="swap") return;
    // preview: how the tiles of this panel will end up
    const plan = planOp(src, tg ? { mode:tg.mode, page, pos:tg.pos } : null);
    if(plan.noop) return;
    const arr = tg ? plan.B : (here ? plan.A : null);
    if(arr && pg){
      arr.forEach((t,k)=>{
        if(!t || t===src.tile || t.pos===k) return;
        const el=UI.tileEls.get(t.id); if(!el) return;
        const from=el.getBoundingClientRect(), dst=pg.children[k];
        let tx, ty;
        if(dst){ const d=dst.getBoundingClientRect(); tx=(d.left-from.left)*0.32; ty=(d.top-from.top)*0.32; }
        else { tx=from.width*0.2; ty=0; }
        if(Math.abs(ty)>2){ tx=from.width*0.18*(k>t.pos?1:-1); ty=0; } // when changing row, only hint the direction
        el.classList.add("shifted"); el.style.transform=`translate(${tx}px,${ty}px)`;
      });
    }
    if(tg && tg.mode==="insert"){
      const r=tg.r, bar=drag.bar, gap=set().gap;
      const x = tg.side==="l" ? r.left-gap/2 : r.right+gap/2;
      bar.style.left=(x-3)+"px"; bar.style.top=(r.top+4)+"px"; bar.style.height=(r.height-8)+"px"; bar.classList.add("on");
    }
  }
  function clearPreview(){
    const pg=UI.track.children[cur];
    if(pg) pg.querySelectorAll(".droptarget,.shifted").forEach(el=>{ el.classList.remove("droptarget","shifted"); el.style.transform=""; });
    if(drag && drag.bar) drag.bar.classList.remove("on");
  }
  function endDrag(e){
    const d=drag; cleanupDrag();
    if(d.gap){
      if(!d.moved) return;
      const page=PV()[d.gap.pi]; if(!page) return;
      const src={ page, tile:null, idx:d.gap.pos };
      const snap=snapS();
      const ok = d.trashHot ? commitOp(src, null) : d.target ? commitOp(src, { mode:d.target.mode, page:PV()[cur], pos:d.target.pos }) : false;
      if(ok){ checkpoint(d.trashHot ? "Quitar un hueco" : "Mover un hueco", snap); touch(); render(); }
      return;
    }
    if(!d.moved){ tileSheet(d.id); return; }
    if(d.tab===-1){ newPanelFromTiles(d.group ? EditSel.ids() : [d.id]); return; }
    if(d.group){
      if(d.zone){ EditSel.removeAll(); return; }
      if(d.tab!=null){ EditSel.moveTo(PV()[d.tab]); return; }
      if(d.target){ EditSel.dropGroup(d.id, d.target); return; }
    }
    if(d.zone==="lib"){ tileToLibrary(d.id); return; }
    if(d.zone==="del"){ removeTile(d.id); return; }
    if(d.tab!=null){ moveToPanel(d.id, d.tab); return; }
    if(d.target){ moveTile(d.id, cur, d.target.pos, d.target.mode); return; }
    // dropped outside a tile on another panel: first free slot
    const ft=findTile(d.id);
    if(ft && PV()[cur]!==ft.p){ const p=PV()[cur]; let fp=freePos(p); if(fp<0){ ensureRoom(p); fp=freePos(p); } moveTile(d.id, cur, fp, "move"); }
  }
  function cancelDrag(){ cleanupDrag(); }
  function cleanupDrag(){
    if(!drag) return;
    clearTimeout(drag.edgeTimer); clearTimeout(drag.tabTimer);
    clearPreview(); drag.ghost.remove(); document.querySelectorAll(".dragsrc").forEach(x=>x.classList.remove("dragsrc"));
    document.querySelectorAll("#tabs .tab.droptab").forEach(b=>b.classList.remove("droptab")); document.body.classList.remove("tiledrag");
    $("#trashz").classList.remove("on"); $("#dzlib").classList.remove("hot"); $("#dzdel").classList.remove("hot"); $("#edgel").classList.remove("on"); $("#edger").classList.remove("on");
    drag=null; render();
  }
  return { bind };
})();

/* ----------------------------- file drop ----------------------------- */
const FileDrop = (() => {
  let last=null;
  function bind(board){
    const clear=()=>{ if(last) last.classList.remove("dropfile"); last=null; };
    board.addEventListener("dragover", e=>{ if(!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); e.dataTransfer.dropEffect="copy";
      const t=e.target.closest(".tile"); if(t!==last){ clear(); last=t; if(t){ t.classList.add("dropfile"); t.dataset.droplabel = t.dataset.id ? "Soltar para reemplazar" : "Soltar para cargar aquí"; } } });
    board.addEventListener("dragleave", e=>{ if(!board.contains(e.relatedTarget)) clear(); });
    board.addEventListener("drop", async e=>{
      e.preventDefault(); const t=e.target.closest(".tile"); clear();
      const files = await filesFromDrop(e.dataTransfer);
      if(!files.length) return;
      const pi = t ? +t.dataset.pi : cur, pos = t ? +t.dataset.pos : 0;
      if(t) addFiles(PV()[pi], files, pos); else addAudioFiles(PV()[pi], files);
    });
    window.addEventListener("dragover", e=>e.preventDefault());
    window.addEventListener("drop", e=>e.preventDefault());
  }
  async function filesFromDrop(dt){
    const items=[...(dt.items||[])]; const out=[];
    const entries = items.map(i=>i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if(entries.length && entries.some(en=>en.isDirectory)){
      const walk = en => new Promise(res=>{
        if(en.isFile) en.file(f=>{ out.push(f); res(); }, ()=>res());
        else if(en.isDirectory){ const r=en.createReader(); const all=[]; const read=()=>r.readEntries(async es=>{ if(!es.length){ for(const x of all) await walk(x); res(); } else { all.push(...es); read(); } }, ()=>res()); read(); }
        else res();
      });
      for(const en of entries) await walk(en);
      return out;
    }
    return [...dt.files];
  }
  return { bind, filesFromDrop };
})();

/* ----------------------------- keyboard ------------------------------ */
document.addEventListener("keydown", e=>{
  if(!S || document.querySelector(".scrim")) return;
  if(e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  // Esc: first stops what is playing; with nothing playing, leaves full screen
  if(e.key==="Escape"){
    if(Unison.armed || Unison.locked){ e.preventDefault(); unisonCancel(); return; }
    if(set().escStops && Audio_.anyPlaying()){ e.preventDefault(); Audio_.stopAll(set().stopAllFadeMs); return; }
    if(document.fullscreenElement){ e.preventDefault(); fsWanted=false; document.exitFullscreen().catch(()=>{}); }
    return;
  }
  const fk=/^F([1-9]|1[0-2])$/.exec(e.key);
  if(fk && set().fnKeys && !e.ctrlKey && !e.metaKey && !e.altKey){
    e.preventDefault(); if(e.repeat) return;
    const p=PV()[cur], t=p && p.tiles.find(t=>t.pos===+fk[1]-1);
    if(t && !t.missing) fireTile(t);
    return;
  }
  if(e.key==="ArrowRight"||e.key==="PageDown"){ goPage(cur+1); e.preventDefault(); return; }
  if(e.key==="ArrowLeft"||e.key==="PageUp"){ goPage(cur-1); e.preventDefault(); return; }
  if((e.ctrlKey||e.metaKey) && !e.altKey){
    const k=e.key.toLowerCase();
    if(k==="z" && !e.shiftKey){ e.preventDefault(); undo(); return; }
    if(k==="y" || (k==="z" && e.shiftKey)){ e.preventDefault(); redo(); return; }
  }
  if(e.repeat || !set().hotkeys || e.ctrlKey || e.metaKey || e.altKey) return;
  const k=e.key.toLowerCase();
  // current panel first, then the others
  const V=PV(), order=[V[cur], ...V.filter((_,i)=>i!==cur)].filter(Boolean);
  for(const p of order){ const t=p.tiles.find(t=>t.hotkey && t.hotkey.toLowerCase()===k); if(t){ fireTile(t); e.preventDefault(); return; } }
});

/* ---------------------- back button (phones, tablets) ---------------------- */
/* The back button of Android (and of the browser) goes back inside the app, one step at a time: an info bubble, the menu
   or window on top, the Fonoteca, the marked tiles and then edit mode. With nothing left to close, the first press says
   «Pulsa Atrás otra vez para salir de Jinglera» and the next one leaves, so the app is never closed by accident on air.
   How: the app keeps up to 3 history entries of its own ({jg:n}) above the page; a back press lands on the one below and
   fires popstate, where the step is done. Entries are added only right after a tap or a key: Chrome makes the back
   button skip the page that added an entry without the user's action (to stop pages trapping people), so adding one
   from popstate itself would make the next press leave. Several presses in a row with no tap use the 3 entries up;
   any tap adds them again. A web page cannot close an installed app by itself, hence «otra vez» instead of a «Salir» button */
const Back = (() => {
  const MAX=3; let lvl=(history.state && history.state.jg)|0, silent=0;
  function arm(){
    if(lvl>=MAX || silent) return;
    if(navigator.userActivation && !navigator.userActivation.isActive) return;
    try{ history.pushState({ jg:lvl+1 }, ""); lvl++; }catch(e){}
  }
  function step(){
    if(closeInfo()) return true;
    const layers=[...document.querySelectorAll(".scrim,.menuscrim")], top=layers[layers.length-1];
    if(top){ if(top._close) top._close(); else top.remove(); return true; }
    if(document.getElementById("libdock")){ closeDock(); return true; }
    if(arranging){ if(EditSel.ids().length) EditSel.clear(); else setEditMode(false); return true; }
    return false;
  }
  window.addEventListener("popstate", e=>{
    const n=(e.state && e.state.jg)|0, was=lvl; lvl=n;
    if(silent){ silent--; return; }
    if(n>=was || !S) return;                 // forward, or the app has not started
    if(document.querySelector(".ghost")) return;   // a drag in progress ends on its own
    if(step()) return;
    toast(tr("Pulsa Atrás otra vez para salir de Jinglera"));
    if(n>0){ silent++; history.go(-n); }     // down to the page's own entry: the next press leaves
  });
  ["pointerup","keydown"].forEach(ev=>document.addEventListener(ev, arm, true));
  return { get level(){ return lvl; }, step };
})();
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

/* ------------------------------ shows ------------------------------ */
/* A show is a layout: its panels with their jingles (a DJ's, a programme's). The Fonoteca is shared by every show.
   Each device has one show open (or none); the recent ones are listed in the menu of the logo. */
function rememberShow(id){ DEV.recentShows=[id, ...(DEV.recentShows||[]).filter(x=>x!==id && S.shows.some(s=>s.id===x))].slice(0,8);
  // when it was opened travels with the show (Google Drive or folder), so recent shows are the same on every device; it does not count as a change to the show
  const x=S.shows.find(s=>s.id===id); if(x && Date.now()-(x.openedAt||0)>60000){ x.openedAt=Date.now(); touch({ keepShowDate:true }); } }
/* Recent shows, newest first: by when they were opened on any device of the account (and, before that existed, on this one) */
function recentShowList(n){
  const r=DEV.recentShows||[], pos=id=>{ const i=r.indexOf(id); return i<0 ? 1e9 : i; };
  return S.shows.filter(x=>x.id!==DEV.openShow && (x.openedAt || r.includes(x.id))).sort((a,b)=>(b.openedAt||0)-(a.openedAt||0) || pos(a.id)-pos(b.id)).slice(0, n||5);
}
function openShowById(id, quiet, page){
  const x=S.shows.find(s=>s.id===id); if(!x) return;
  DEV.openShow=x.id; rememberShow(x.id); persistDev();
  unisonCancel(true); cur=clamp(page|0, 0, Math.max(0, x.pages.length-1)); DEV.lastPage=cur; render(true); preloadAround(); fetchMissingBlobs();
  if(!quiet) toast(tr("Show «{1}» abierto", x.name));
}
/* Every device always works inside a show: the last one used, or a first one if there is none */
function ensureOpenShow(){
  if(openShow()) return;
  if(DEV.openShow==="__closed" && S.shows.length) return;   // closed on purpose: the list of shows is offered
  const latest=[...S.shows].filter(x=>x.openedAt).sort((a,b)=>b.openedAt-a.openedAt)[0];
  const id=(DEV.recentShows||[]).find(x=>S.shows.some(s=>s.id===x)) || (latest||{}).id || (S.shows[0]||{}).id;
  if(id){ DEV.openShow=id; rememberShow(id); persistDev(); return; }
  const x=newShow(tr("Mi show")); S.shows.push(x); DEV.openShow=x.id; rememberShow(x.id); persistDev(); persistLocal();
}
async function newShowDlg(){
  const name=await promptDlg(tr("Nuevo show"), "", tr("Crear"));
  if(name==null) return;
  const nm=name.trim() || tr("Show {1}", S.shows.length+1);
  checkpoint(tr("Nuevo show «{1}»", nm));
  const x=newShow(nm); S.shows.push(x); touch();
  openShowById(x.id, true); toast(tr("Show «{1}» creado: añade tus jingles a sus paneles.", nm));
}
function closeShow(){
  if(!openShow()) return;
  Audio_.stopAll(set().stopAllFadeMs); unisonCancel(true);
  DEV.openShow="__closed"; persistDev(); render(); showsSheet();
}
async function renameShowDlg(x){
  const n=await promptDlg(tr("Nombre del show"), x.name); if(n==null || !n.trim() || n.trim()===x.name) return;
  checkpoint(tr("Renombrar el show «{1}»", x.name)); x.name=n.trim(); x.updatedAt=Date.now(); touch(); render();
}
/* «Guardar como…»: a copy of the show under another name, opened at once (on the same panel) so that what is changed next
   goes to the copy and the original stays as it was. Panels and tiles are copied; the audios are not: both shows point to
   the same audios of the Fonoteca, as every show does (a tile's own settings: «Ajustes propios para esta casilla»). */
async function saveShowAsDlg(x){
  const taken=n=>S.shows.some(s=>s.name.toLowerCase()===n.toLowerCase());
  const base=x.name.replace(/ \(\d+\)$/, ""); let k=2, nm=base+" (2)"; while(taken(nm)) nm=base+" ("+(++k)+")";
  let title=tr("Guardar el show «{1}» como", x.name);
  for(;;){
    const n=await promptDlg(title, nm, tr("Guardar copia")); if(n==null) return;
    nm=n.trim() || nm; if(!taken(nm)) break;
    title=tr("Ya hay un show «{1}»: elige otro nombre", nm);
  }
  if(!S.shows.includes(x)) return;   // deleted meanwhile (another device)
  const page = openShow()===x ? cur : 0;
  checkpoint(tr("Guardar el show «{1}» como «{2}»", x.name, nm));
  const y={ id:uid(), name:nm, updatedAt:Date.now(), pages:x.pages.map(p=>({ id:uid(), name:p.name, rows:p.rows, cols:p.cols, tiles:p.tiles.map(t=>new Tile({ pos:t.pos, audio:t.audio, pinned:t.pinned }, S)) })) };
  S.shows.push(y); touch(); openShowById(y.id, true, page);
  toast(tr("Ahora estás en «{1}». «{2}» queda como estaba.", y.name, x.name));
}
async function deleteShow(x){
  if(!await confirmDlg(tr("Eliminar el show «{1}»", x.name), tr("Se eliminan sus {1} panel(es). Los jingles no se borran: siguen en la Fonoteca y en los demás shows. Puedes deshacerlo.", x.pages.length), "Eliminar", "Cancelar")) return;
  checkpoint(tr("Eliminar el show «{1}»", x.name));
  const wasOpen = openShow()===x;
  S.shows=S.shows.filter(s=>s!==x); DEV.recentShows=(DEV.recentShows||[]).filter(i=>i!==x.id);
  if(wasOpen){ Audio_.stopAll(5); DEV.openShow="__closed"; }
  persistDev(); touch(); render();
  toast(tr("Show «{1}» eliminado", x.name), false, { label:"Deshacer", fn:undo });
}
/* The menu of the logo: the open show, new / open / close, the recent ones */
function showMenu(anchor){
  const o=openShow(), rec=recentShowList(15);
  // the most recent shows right in the menu, as many as fit under the logo (at most 5); the rest in «Recientes»
  const others=(o ? 6 : 0)+4;   // the menu's other lines (about 44 px each), its title and margins
  const fit=clamp(Math.floor((innerHeight-anchor.getBoundingClientRect().bottom-others*44-70)/44), 0, 5);
  const direct=rec.slice(0, fit), more=rec.slice(fit, fit+10);
  popMenu(anchor, o ? tr("Show: «{1}»", o.name) : tr("Ningún show abierto"), [
    ...(o ? [
      { label:tr("Cambiar el nombre del show…"), icon:"edit", run:()=>renameShowDlg(o) },
      { label:tr("Guardar como…"), icon:"wcopy", run:()=>saveShowAsDlg(o) },
      { label:tr("Enviar este show…"), icon:"send", run:()=>sendShowDlg() },
      { label:tr("Cerrar el show"), icon:"close", run:closeShow },
      { label:tr("Eliminar este show…"), icon:"trash", danger:true, run:()=>deleteShow(o) },
      "-" ] : []),
    ...direct.map(x=>({ label:x.name, recent:true, icon:"clock", run:()=>openShowById(x.id) })),
    ...(more.length || !direct.length ? [{ label:tr("Recientes"), icon:"clock", sub: more.length ? more.map(x=>({ label:x.name, run:()=>openShowById(x.id) })) : [{ label:tr("Todavía no hay shows recientes"), disabled:true, run:()=>{} }] }] : []),
    { label:tr("Abrir un show…"), icon:"wfolder", run:()=>showsSheet() },
    ...(DEV.srv || rcvList().length ? [{ label:tr("Shows recibidos"), icon:"send", dot:rcvList().some(r=>r.state==="new"), run:receivedSheet }] : []),
    { label:tr("Nuevo show…"), icon:"plus", run:newShowDlg }
  ]);
}
/* The ⋮ button (top right): what belongs to the app, not to the show — settings, help, installing and updating */
function appMenu(anchor){
  popMenu(anchor, "", [
    ...(updVer ? [{ label:tr("Actualizar a la versión nueva"), icon:"spark", run:applyUpdate }, "-"] : []),
    // phones: undo, redo and full screen do not fit in the top bar, so they are here
    ...(getComputedStyle($("#undobtn")).display==="none" ? [
      { label: hist.length ? tr("Deshacer: {1}", hist[hist.length-1].label) : tr("Nada que deshacer"), icon:"undo", disabled:!hist.length, run:undo },
      { label: redoSt.length ? tr("Rehacer: {1}", redoSt[redoSt.length-1].label) : tr("Nada que rehacer"), icon:"redo", disabled:!redoSt.length, run:redo },
      { label:tr("Historial de tus shows…"), icon:"clock", run:()=>backupsSheet() }, "-" ] : []),
    ...(document.fullscreenEnabled && !IN_FRAME && getComputedStyle($("#fsbtn")).display==="none" ? [{ label: document.fullscreenElement ? tr("Salir de la pantalla completa") : tr("Pantalla completa"), icon: document.fullscreenElement ? "unfull" : "full", run:toggleFS, nofs:true }] : []),
    { label:tr("Ajustes"), icon:"gear", run:()=>settingsSheet() },
    ...(canOfferInstall() ? [{ label:tr("Instalar Jinglera…"), icon:"install", run:installEntry, nofs:true }] : []),
    { label:tr("Ayuda"), icon:"help", sub:[ { label:tr("Ayuda y guía"), icon:"help", run:()=>settingsSheet("help") }, { label:tr("Comprobar actualizaciones"), icon:"refresh", run:checkUpdates }, { label:tr("Versión {1}", APP_VERSION), disabled:true, run:()=>{} } ] }
  ]);
}
/* All the shows: open, rename, save as (copy), delete */
function showsSheet(){
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Shows</h2></div><div class="sh-b"><button class="wcard" id="ss-imp"><i>${ICON.wfile}</i><b>Abrir un show desde un archivo…</b><span>Un show que te han enviado como archivo (.zip), o una copia tuya. Se añade como un show nuevo, sin tocar lo que tienes.</span></button><p class="note" style="margin:0">Cada show es una botonera completa (sus paneles con sus jingles), por ejemplo la de un programa o la de un DJ. La Fonoteca es común a todos los shows. Cada dispositivo abre el show que quieras.</p><div class="pagelist" id="ss-l"></div></div>
      <div class="sh-f">${provider && provider.web && provider.showsFolder ? '<button class="btn" id="ss-drive" data-google>Carpeta Shows de Drive…</button>' : ''}<span style="flex:1"></span><button class="btn" id="ss-new">+ Nuevo show</button><button class="btn pri" id="ss-ok">Hecho</button></div>`;
    const l=$("#ss-l",sh);
    const order=[...S.shows].sort((a,b)=>{ const r=DEV.recentShows||[]; const ia=r.indexOf(a.id), ib=r.indexOf(b.id); return (b.openedAt||0)-(a.openedAt||0) || (ia<0?999:ia)-(ib<0?999:ib) || a.name.localeCompare(b.name, LANG); });
    const draw=()=>{ l.innerHTML="";
      if(!S.shows.length) l.innerHTML='<div class="note">Todavía no hay ningún show.</div>';
      for(const x of order){ if(!S.shows.includes(x)) continue;
        const r=document.createElement("div"); r.className="pl-row shrow"+(openShow()===x?" on":"");
        r.innerHTML='<span class="t" data-notr></span><span class="s" data-notr></span><i class="br"></i><button class="btn pri" data-a="open">Abrir</button><button class="btn" data-a="ren">Nombre</button><button class="btn" data-a="dup">Guardar como…</button>'+'<button class="btn" data-a="send">Enviar…</button>'+'<button class="btn danger" data-a="del">Eliminar</button>';
        r.querySelector(".t").textContent = x.name+(openShow()===x ? " · "+tr("abierto") : "");
        r.querySelector(".s").textContent = tr("{1} panel(es)", x.pages.length);
        if(openShow()===x) r.querySelector('[data-a=open]').disabled=true;
        r.addEventListener("click", async e=>{ const b=e.target.closest("[data-a]"); if(!b) return;
          if(b.dataset.a==="open"){ close(); openShowById(x.id); }
          if(b.dataset.a==="ren"){ await renameShowDlg(x); draw(); }
          if(b.dataset.a==="dup"){ close(); saveShowAsDlg(x); }
          if(b.dataset.a==="send"){ close(); sendShowDlg(x); }
          if(b.dataset.a==="del"){ await deleteShow(x); draw(); } });
        l.appendChild(r); }
    };
    draw();
    $("#ss-new",sh).onclick=()=>{ close(); newShowDlg(); };
    $("#ss-imp",sh).onclick=async()=>{ const f=await pickCopyFile(tr("Abrir un show (.zip)")); if(f){ close(); openCopyFile(f); } };
    const sd=$("#ss-drive",sh); if(sd) sd.onclick=async()=>{ close(); openFromShowsFolder(); };
    $("#ss-ok",sh).onclick=close;
  }, "small");
}
/* Opens a show file from Jinglera › Shows in Google Drive (for example one deleted in the app, from a copy) */
async function openFromShowsFolder(){
  try{
    let dir=""; try{ dir=await provider.showsFolder(); }catch(e){ if(e.auth) throw e; }
    const d=await GD.chooseIn(dir||"root", "application/json", tr("Elige un show de la carpeta Shows"));
    if(!d) return;
    showProgress(tr("Abriendo el show…"));
    let f; try{ f=new File([await (await gfetch(DRIVE_API+"/"+encodeURIComponent(d.id)+"?alt=media")).blob()], d.name||"show.json", { type:"application/json" }); } finally { hideProgress(); }
    await openShowJson(f);
  }catch(e){ if(!e.quiet) toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); }
}
/* Panel checkboxes, shared by «show» and «share» */
function pageChecks(box, checked, pages){
  box.innerHTML="";
  for(const p of pages||S.pages){ const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
    r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s" data-notr></span>'; r.querySelector("input").checked=checked.has(p.id); r.querySelector("input").dataset.id=p.id;
    r.querySelector(".t").textContent=p.name; r.querySelector(".s").textContent=tr("{1} jingle(s)", p.tiles.length); box.appendChild(r); }
  return ()=>[...box.querySelectorAll("input:checked")].map(i=>i.dataset.id);
}
/* Share a show: a .zip with its panels and their audio. «Compartir…» hands it to the system share sheet
   (WhatsApp, Telegram, mail, AirDrop…) where the browser allows sharing that file; otherwise it is saved to send as an attachment */
const canShareZip = () => { try{ return !!(navigator.canShare && navigator.canShare({ files:[new File([""], "show.zip", { type:"application/zip" })] })); }catch(e){ return false; } };
function shareSheet(){
  const sh0=openShow(); if(!sh0){ toast(tr("Abre un show para compartirlo"), true); return; }
  const send=canShareZip();
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="margin:0"></p><div class="pagelist" id="sp-l"></div></div>
      <div class="sh-f"><button class="btn" id="sp-x">Cancelar</button><span style="flex:1"></span>${send?'<button class="btn" id="sp-dl">Guardar el archivo</button><button class="btn pri" id="sp-send">Compartir…</button>':'<button class="btn pri" id="sp-dl">Guardar el archivo</button>'}</div>`;
    $("h2",sh).textContent=tr("Compartir el show «{1}»", sh0.name);
    $(".note",sh).textContent = (send ? tr("Se envía un archivo con los paneles marcados y sus audios por WhatsApp, Telegram, correo… Quien lo reciba lo abre en Jinglera y se le añade como un show nuevo, sin tocar lo suyo.")
      : tr("Se guarda un archivo .zip con los paneles marcados y sus audios: envíalo como adjunto por WhatsApp, Telegram, correo… Quien lo reciba lo abre en Jinglera («Abrir un show que te han pasado») y se le añade como un show nuevo, sin tocar lo suyo."));
    const ids = pageChecks($("#sp-l",sh), new Set(PV().map(p=>p.id)), PV());
    $("#sp-x",sh).onclick=close;
    const go=async how=>{ const sel=PV().filter(p=>ids().includes(p.id)); if(!sel.length){ toast("Marca al menos un panel", true); return; } close(); await sharePanels(sel, how); };
    $("#sp-dl",sh).onclick=()=>go("save");
    const sd=$("#sp-send",sh); if(sd) sd.onclick=()=>go("send");
  }, "small");
}
async function sharePanels(pages, how){
  const { zip, name, miss } = await buildShowZip(pages);
  if(miss) toast(tr("{1} audio(s) no están en este dispositivo y no van en el archivo.", miss), true);
  return sharePanelsOut(zip, name, how);
}
/* The .zip of a show: the chosen panels, their audio and show.json («jinglera-show») */
async function buildShowZip(pages, sx){
  const SX = sx || openShow();
  showProgress(tr("Preparando los paneles…"));
  let zip, name, miss=0;
  try{
    const top="Jinglera-show/", files=[], used=new Set(), map={}, ids=new Set();
    pages.forEach(p=>p.tiles.forEach(t=>ids.add(t.audio)));
    const audios=[];
    for(const a of S.audios.filter(x=>ids.has(x.id))){
      const b = !a.missing && a.blobKey ? await IDB.get("blobs", a.blobKey) : null;
      if(!b){ miss++; continue; }
      let path=top+tr("Fonoteca")+"/"+a.file; let i=2; while(used.has(path)) path=top+tr("Fonoteca")+"/"+stripExt(a.file)+" ("+(i++)+")"+a.file.slice(stripExt(a.file).length);
      used.add(path); files.push({ path, data:b }); map[path]=a.id; audios.push(JSON.parse(JSON.stringify(a)));
    }
    const ok=new Set(audios.map(a=>a.id));
    const state={ version:2, audios, pages:JSON.parse(JSON.stringify(pages)).map(p=>Object.assign(p,{ tiles:p.tiles.filter(t=>ok.has(t.audio)) })) };
    if(SX) state.show=SX.name;
    files.push({ path:top+"show.json", data:JSON.stringify({ app:"jinglera-show", version:2, savedAt:new Date().toISOString(), by:"Jinglera "+APP_VERSION, state, files:map }) });
    files.push({ path:top+"LEEME.txt", data:[tr("Show de Jinglera."), tr("Ábrelo en Jinglera: toca el logo de arriba a la izquierda → «Abrir un show…» → «Abrir un show desde un archivo…» y elige este .zip. Se añade como un show nuevo, sin cambiar nada de lo que tienes."), "", "https://jinglera.com/"].join("\r\n") });
    zip=await makeZip(files);
    name=(SX ? SX.name : pages.length===1 ? pages[0].name : tr("{1} paneles", pages.length)).replace(/[\\/:*?"<>|]/g,"-")+".zip";
  } finally { hideProgress(); }
  return { zip, name, miss };
}
async function sharePanelsOut(zip, name, how){
  if(how==="send"){ const f=new File([zip], name, { type:"application/zip" });
    if(navigator.canShare && navigator.canShare({ files:[f] })){
      const share=()=>navigator.share({ files:[f], title:stripExt(name) });
      try{ await share(); return; }
      catch(e){
        if(e && e.name==="AbortError") return;
        // preparing a big show can outlast the tap that asked for it: one more tap shares it
        if(e && e.name==="NotAllowedError" && await confirmDlg(tr("El show está listo"), tr("«{1}» ya está preparado para enviar.", name), tr("Compartir…"), tr("Guardar el archivo"))){
          try{ await share(); return; }catch(e2){ if(e2 && e2.name==="AbortError") return; } }
      }
    }
  }
  await saveFile(name, zip);
  toast(tr("Guardado «{1}»: envíalo como adjunto a quien quieras.", name));
}
/* ---------- Send a show to a person, through Google Drive (no server of ours) ----------
   The .zip is saved in the sender's Drive (Jinglera › Shows enviados) and shared with the recipient's Google account only.
   Google emails them; the note carries a link to Jinglera (#receive=<id>) that opens Google's picker on that file:
   one tap on «Seleccionar» and the show is theirs. Recent recipients stay on this device only. */
const DRIVE_API="https://www.googleapis.com/drive/v3/files", DRIVE_UP="https://www.googleapis.com/upload/drive/v3/files";
const receiveLink = (id, name) => (GDRIVE_OK ? location.origin+location.pathname : "https://jinglera.com/")+"#receive="+encodeURIComponent(id)+(name ? "&show="+encodeURIComponent(String(name).slice(0,80)) : "");
async function driveUploadNew(meta, blob, mime){
  const b="jg"+uid();
  const body=new Blob(["--"+b+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(meta)+"\r\n--"+b+"\r\nContent-Type: "+mime+"\r\n\r\n", blob, "\r\n--"+b+"--"]);
  if(blob.size <= 4*1024*1024) return (await gfetch(DRIVE_UP+"?uploadType=multipart&fields=id,name", { method:"POST", headers:{ "Content-Type":"multipart/related; boundary="+b }, body })).json();
  const init=await gfetch(DRIVE_UP+"?uploadType=resumable&fields=id,name", { method:"POST", headers:{ "Content-Type":"application/json; charset=UTF-8", "X-Upload-Content-Type":mime }, body:JSON.stringify(meta) });
  const loc=init.headers.get("Location"); if(!loc) throw new Error(tr("Google Drive no aceptó la subida"));
  const r=await fetch(loc, { method:"PUT", headers:{ "Content-Type":mime }, body:blob }); if(!r.ok) throw new Error("Google Drive "+r.status);
  return r.json();
}
async function sentFolder(){
  const FOLDER="application/vnd.google-apps.folder";
  const find=async qq=>((await (await gfetch(DRIVE_API+"?q="+encodeURIComponent(qq+" and mimeType = '"+FOLDER+"' and trashed = false")+"&fields=files(id)&spaces=drive")).json()).files||[])[0];
  const f=await find("appProperties has { key='jinglera' and value='sent' }"); if(f) return f.id;
  const root=await find("appProperties has { key='jinglera' and value='root' }");
  return (await (await gfetch(DRIVE_API+"?fields=id", { method:"POST", headers:{ "Content-Type":"application/json" },
    body:JSON.stringify({ name:tr("Shows enviados"), mimeType:FOLDER, parents:[root ? root.id : "root"], appProperties:{ jinglera:"sent" } }) })).json()).id;
}
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function sendShowDlg(sx){
  const x=sx||openShow(); if(!x){ toast(tr("Abre un show para enviarlo"), true); return; }
  const PG = x===openShow() ? PV() : x.pages, share=canShareZip(), canLink=SRV.on;
  if(GDRIVE_OK) GD.prepare().catch(()=>{});   // so Google's window (and the saved session the link needs) is ready at the tap
  const fileLabel = share ? "Por WhatsApp, Telegram, correo…" : "Como archivo (.zip)";
  const fileText = share ? "Se envía el archivo del show con sus audios. Quien lo recibe lo abre en su Jinglera, con o sin cuenta de Google." : "Se guarda el archivo del show con sus audios para que lo mandes como adjunto. Quien lo recibe lo abre en su Jinglera, con o sin cuenta de Google.";
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b">
      ${canLink?`<button class="wcard pri" id="sv-link" data-google><i>${ICON.wfile}</i><b>Con un enlace</b><span>Para WhatsApp, Telegram, correo… Copias el enlace o eliges la app con la que mandarlo. Quien lo recibe no necesita cuenta de Google.${provider && provider.web ? "" : " Para crearlo tienes que entrar con tu cuenta de Google: el show se guarda en tu Drive."}</span></button>`:''}
      ${GDRIVE_OK?`<button class="wcard${canLink?'':' pri'}" id="sv-g" data-google><i>${ICON.wdrive}</i><b>A su cuenta de Google</b><span>${canLink?"Le aparece en su Jinglera al abrirla y Google le manda un correo con el enlace. Necesitáis cuenta de Google los dos (Gmail u otra).":"Le llega un enlace que abre el show en su Jinglera. Necesitáis cuenta de Google los dos (Gmail u otra)."}</span></button>`:''}
      ${canLink?`<button class="linkbtn" id="sv-app">${share?"…o enviar el archivo con los audios (.zip)":"…o guardar el archivo con los audios (.zip)"}</button>`
        :`<button class="wcard${GDRIVE_OK?'':' pri'}" id="sv-app"><i>${ICON.wfile}</i><b>${fileLabel}</b><span>${fileText}</span></button>${share?'<button class="linkbtn" id="sv-dl">…o guardar el archivo (.zip)</button>':''}`}
      <p class="note" style="margin:6px 0 0">Paneles que se envían:</p><div class="pagelist" id="sv-l"></div>
      ${canLink?`<label class="fld" style="margin-top:6px"><b>Se puede abrir durante</b><select id="sv-days">${SHARE_DAYS.map(([d,l])=>`<option value="${d}">${l}</option>`).join("")}</select></label>`:''}</div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn" id="sv-x">Cancelar</button></div>`;
    $("h2",sh).textContent=tr("Enviar el show «{1}»", x.name);
    const dd=$("#sv-days",sh); if(dd){ dd.value=String(shareDays()); dd.onchange=()=>{ DEV.shareDays=+dd.value; persistDev(); }; }
    const ids=pageChecks($("#sv-l",sh), new Set(PG.map(p=>p.id)), PG);
    const chosen=()=>{ const sel=PG.filter(p=>ids().includes(p.id)); if(!sel.length) toast("Marca al menos un panel", true); return sel.length ? sel : null; };
    const asFile=async how=>{ const sel=chosen(); if(!sel) return; close(); await sendFile(x, sel, how); };
    const lk=$("#sv-link",sh); if(lk) lk.onclick=()=>{ const sel=chosen(); if(!sel) return; close(); sendLink(x, sel, shareDays()); };
    const g=$("#sv-g",sh); if(g) g.onclick=()=>{ const sel=chosen(); if(!sel) return; close(); sendGoogleDlg(x, sel, shareDays()); };
    $("#sv-app",sh).onclick=()=>asFile(share ? "send" : "save");
    const d=$("#sv-dl",sh); if(d) d.onclick=()=>asFile("save");
    $("#sv-x",sh).onclick=close;
  }, "small");
}
async function sendFile(x, pages, how){
  const { zip, name, miss } = await buildShowZip(pages, x);
  if(miss) toast(tr("{1} audio(s) no están en este dispositivo y no van en el archivo.", miss), true);
  if(zip) await sharePanelsOut(zip, name, how);
}
/* ---------- With a link anyone can open (WhatsApp, Telegram, mail…): no Google account needed to receive it ----------
   The .zip goes to the sender's Drive (Shows enviados, like a send to a Google account). Jinglera's server gives a random link
   (only its hash is kept) and, when someone opens it, streams the file with the sender's permission: 7 days, 50 downloads.
   It needs the saved Google session (DEV.srv), because the server reads the file with it */
/* How long a link or a send lasts: chosen in «Enviar», remembered on this device (the server accepts only these) */
const SHARE_DAYS=[[7,"1 semana"],[30,"1 mes"],[90,"3 meses"]];
const shareDays = () => SHARE_DAYS.some(([d])=>d===DEV.shareDays) ? DEV.shareDays : 30;
const daysText = d => tr((SHARE_DAYS.find(([x])=>x===d)||SHARE_DAYS[1])[1]);
const showLink = (token, name) => (GDRIVE_OK ? location.origin+location.pathname : "https://jinglera.com/")+"#link="+encodeURIComponent(token)+(name ? "&show="+encodeURIComponent(String(name).slice(0,80)) : "");
async function copyText(text, input){
  try{ await navigator.clipboard.writeText(text); toast(tr("Enlace copiado")); return; }catch(e){}
  try{ input.focus(); input.select(); if(document.execCommand("copy")){ toast(tr("Enlace copiado")); return; } }catch(e){}
  toast(tr("Mantén pulsado el enlace para copiarlo"), true);
}
async function sendLink(x, pages, days){
  // first thing in the tap: Google may need to open its window to sign in
  try{ await GD.signIn(); }catch(e){ if(!e.quiet) toast(tr("No se pudo conectar con Google: {1}", errMsg(e)), true); return; }
  const asFileInstead = async (title, text) => {
    const share=canShareZip();
    if(await confirmDlg(title, text, share ? tr("Enviar el archivo") : tr("Guardar el archivo"), tr("Cancelar"))) await sendFile(x, pages, share ? "send" : "save"); };
  if(!DEV.srv){ await asFileInstead(tr("No se puede crear el enlace"), tr("Para crear enlaces, Jinglera tiene que poder guardar tu sesión de Google en su servidor, y ahora no lo consigue (sin conexión con el servidor o una red que lo bloquea). Puedes mandar el archivo del show, con sus audios.")); return; }
  const { zip, name, miss } = await buildShowZip(pages, x); if(!zip) return;
  showProgress(tr("Preparando el enlace de «{1}»…", x.name));
  let fileId="", r=null, err="";
  try{
    fileId=(await driveUploadNew({ name, mimeType:"application/zip", parents:[await sentFolder()], appProperties:{ jinglera:"show" }, description:tr("Show de Jinglera") }, zip, "application/zip")).id;
    r=await SRV.call("POST", "/links", { fileId, show:x.name, days }, true);
  }catch(e){ err=e && e.down ? "down" : errMsg(e); }
  hideProgress();
  if(!r || !r.ok || !r.data.token){
    // the file is of no use without its link: it does not stay in Shows enviados
    if(fileId) gfetch(DRIVE_API+"/"+encodeURIComponent(fileId), { method:"DELETE" }).catch(()=>{});
    if(r && r.status===429) await asFileInstead(tr("Hoy ya no se pueden crear más enlaces"), tr("Cada cuenta puede crear 20 enlaces al día. Mañana podrás crear más; mientras, puedes mandar el archivo del show, con sus audios."));
    else if(r && r.status===401) await asFileInstead(tr("No se puede crear el enlace"), tr("Tu sesión de Google guardada ha terminado. Vuelve a conectar con Google y prueba otra vez, o manda el archivo del show."));
    else if(err && err!=="down") toast(tr("No se pudo crear el enlace: {1}", err), true);
    else await asFileInstead(tr("No se puede crear el enlace"), tr("El servidor de Jinglera no responde ahora mismo. Prueba dentro de un rato, o manda el archivo del show, con sus audios."));
    return;
  }
  if(miss) toast(tr("{1} audio(s) no están en este dispositivo y no van en el show.", miss), true);
  linkSheet(x.name, showLink(r.data.token, x.name), days);
}
function linkSheet(showName, link, days){
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>El enlace está listo</h2></div><div class="sh-b">
      <p class="note" style="font-size:14px;color:var(--fg);margin:0"></p><input type="text" id="sl-link" readonly></div>
      <div class="sh-f"><button class="btn" id="sl-copy">Copiar el enlace</button>${navigator.share?'<button class="btn pri" id="sl-sh">Compartir…</button>':''}<span style="flex:1"></span><button class="btn" id="sl-ok">Hecho</button></div>`;
    $(".note",sh).textContent=tr("Mándalo a quien quieras. Al abrirlo, «{1}» entra en su Jinglera como un show nuevo, sin cuenta de Google y sin tocar lo suyo. El enlace funciona {2}.", showName, daysText(days));
    const li=$("#sl-link",sh); li.value=link; li.onfocus=()=>li.select();
    $("#sl-copy",sh).onclick=()=>copyText(link, li);
    const ss=$("#sl-sh",sh); if(ss) ss.onclick=()=>navigator.share({ title:tr("Show de Jinglera: «{1}»", showName), text:tr("Te envío el show «{1}» para Jinglera. Ábrelo con este enlace:", showName), url:link }).catch(()=>{});
    $("#sl-ok",sh).onclick=close;
  }, "small");
}
/* To a Google account: shared in Drive with that account only, and Google emails them the link (one tap for the sender).
   With the saved session the show also goes to their Jinglera's inbox on Jinglera's server: it appears when they open the
   app, and opening it needs no Google picker. Without it (server down, a network that blocks it) only the email goes */
function sendGoogleDlg(x, PG, days){
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b">
      <p class="note" style="margin:0"></p>
      <label class="fld"><b>Correo de Google de quien lo recibe</b><input type="text" inputmode="email" autocomplete="email" id="se-to" list="se-rec" placeholder="nombre@gmail.com" maxlength="200"></label><datalist id="se-rec"></datalist>
      <label class="fld"><b>Mensaje (opcional)</b><input type="text" id="se-msg" maxlength="300"></label></div>
      <div class="sh-f"><button class="btn" id="se-x">Cancelar</button><span style="flex:1"></span><button class="btn pri" id="se-go">Enviar</button></div>`;
    $("h2",sh).textContent=tr("Enviar el show «{1}»", x.name);
    $(".note",sh).textContent = SRV.on
      ? tr("Le aparece en su Jinglera la próxima vez que la abra con esa cuenta de Google, y Google le manda un correo con el enlace. Se abre como un show nuevo, sin tocar lo suyo, durante {1}.", daysText(days))
      : tr("Se comparte solo con esa cuenta de Google (Gmail u otra) y Google le manda un correo con el enlace. Al abrirlo, el show entra en su Jinglera como un show nuevo, sin tocar lo suyo.");
    const dl=$("#se-rec",sh); for(const e of DEV.sendTo||[]){ const o=document.createElement("option"); o.value=e; dl.appendChild(o); }
    const to=$("#se-to",sh); if((DEV.sendTo||[]).length===1) to.value=DEV.sendTo[0];
    $("#se-x",sh).onclick=close;
    const go=()=>{ const em=to.value.trim();
      if(!EMAIL_RE.test(em)){ toast(tr("Escribe un correo válido"), true); to.focus(); return; }
      close(); sendShow(x, PG, em, $("#se-msg",sh).value.trim(), days); };
    $("#se-go",sh).onclick=go; to.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); go(); } };
    if(!matchMedia("(pointer:coarse)").matches) setTimeout(()=>to.focus(), 50);
  }, "small");
}
async function sendShow(x, pages, to, msg, days){
  // first thing in the tap: Google may need to open its window to sign in
  try{ await GD.signIn(); }catch(e){ if(!e.quiet) toast(tr("No se pudo conectar con Google: {1}", errMsg(e)), true); return; }
  const { zip, name, miss } = await buildShowZip(pages, x); if(!zip) return;
  showProgress(tr("Enviando «{1}» a {2}…", x.name, to));
  let link="", inbox=false;
  try{
    const f=await driveUploadNew({ name, mimeType:"application/zip", parents:[await sentFolder()], appProperties:{ jinglera:"show" }, description:tr("Show de Jinglera") }, zip, "application/zip");
    // to their Jinglera first, so the email's link can point at it (opened with the saved session, no picker)
    let inId="";
    if(DEV.srv) try{ const r=await SRV.call("POST", "/inbox", { to, fileId:f.id, show:x.name, message:msg, days:days||shareDays() }, true); if(r.ok && r.data.id){ inId=r.data.id; inbox=true; } }catch(e){}
    link=receiveLink(f.id, stripExt(name))+(inId ? "&in="+encodeURIComponent(inId) : "");
    // shared only with that account; Google's own email carries the message and the link
    const note=[...(msg?[msg,""]:[]), tr("Te envío el show «{1}» para Jinglera. Ábrelo con este enlace, con esta cuenta de Google:", x.name), link].join("\n");
    await gfetch(DRIVE_API+"/"+encodeURIComponent(f.id)+"/permissions?sendNotificationEmail=true&emailMessage="+encodeURIComponent(note)+"&fields=id",
      { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ type:"user", role:"reader", emailAddress:to }) });
  }catch(e){
    hideProgress();
    const m=errMsg(e);
    toast(/invalidSharingRequest|not.*google account|no.*cuenta|400/i.test(m) && link ? tr("Google no deja compartirlo con {1}: ¿tiene cuenta de Google? Para quien no tiene cuenta de Google, envíalo «Con un enlace».", to) : tr("No se pudo enviar: {1}", m), true);
    return;
  }
  hideProgress();
  DEV.sendTo=[to, ...(DEV.sendTo||[]).filter(e=>e!==to)].slice(0,8); persistDev();
  if(miss) toast(tr("{1} audio(s) no están en este dispositivo y no van en el show.", miss), true);
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Enviado</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p>
      <p class="note" style="margin:6px 0 0">Si quieres, también puedes mandarle tú el enlace (solo lo abre su cuenta de Google):</p>
      <input type="text" id="se-link" readonly></div>
      <div class="sh-f"><button class="btn" id="se-copy">Copiar el enlace</button>${navigator.share?'<button class="btn" id="se-sh">Compartir…</button>':''}<span style="flex:1"></span><button class="btn pri" id="se-ok">Hecho</button></div>`;
    $(".note",sh).textContent = inbox
      ? tr("«{1}» le aparecerá a {2} en su Jinglera la próxima vez que la abra, y Google le ha mandado un correo con el enlace.", x.name, to)
      : tr("Google le ha mandado a {2} un correo con el enlace para abrir «{1}» en su Jinglera.", x.name, to);
    const li=$("#se-link",sh); li.value=link; li.onfocus=()=>li.select();
    $("#se-copy",sh).onclick=()=>copyText(link, li);
    const ss=$("#se-sh",sh); if(ss) ss.onclick=()=>navigator.share({ title:tr("Show de Jinglera: «{1}»", x.name), text:tr("Te he enviado el show «{1}» para Jinglera:", x.name), url:link }).catch(()=>{});
    $("#se-ok",sh).onclick=close;
  }, "small");
}
/* Opened from the link of a show someone sent: #receive=<Drive file id> (to a Google account) or #link=<token> (anyone) */
let receiveId="", receiveName="", linkToken="", receiveIn="";
function takeReceiveLink(){
  const h=location.hash||"";
  const m=/[#&](?:receive|recibir)=([\w-]{2,200})/.exec(h), k=/[#&]link=([A-Za-z0-9_-]{43})(?=&|$)/.exec(h); if(!m && !k) return false;   // «recibir» = links sent before 0.35
  receiveId=m ? m[1] : ""; linkToken=k ? k[1] : ""; receiveName="";
  { const i=/[#&]in=([A-Za-z0-9_-]{1,64})(?=&|$)/.exec(h); receiveIn=i ? i[1] : ""; }
  { const n=/[#&]show=([^&]{1,300})/.exec(h); if(n) try{ receiveName=decodeURIComponent(n[1]).slice(0,80); }catch(e){} } try{ history.replaceState(null, "", location.pathname+location.search); }catch(e){}
  return linkToken ? SRV.on : GDRIVE_OK;
}
/* A link needs nothing from the person who opens it: the show is downloaded at once and Jinglera asks before adding it */
async function openLinkShow(){
  const token=linkToken; if(!token) return;
  const nm=receiveName;
  showProgress(nm ? tr("Descargando el show «{1}»…", nm) : tr("Descargando el show…"));
  let f=null, why="";
  try{
    const r=await fetch(SRV.API+"/links/"+token, { cache:"no-store" });
    if(r.ok) f=new File([await r.blob()], (nm||"show").replace(/[\\/:*?"<>|]/g,"-")+".zip", { type:"application/zip" });
    else why = r.status===404 ? "gone" : r.status===410 ? "sender" : "server";
  }catch(e){ why="net"; }
  hideProgress(); linkToken="";
  try{
    if(f) await openCopyFile(f);
    else toast(why==="gone" ? tr("Este enlace ya no funciona: caducó (duran 7 días) o se ha abierto demasiadas veces. Pide que te lo vuelvan a enviar.")
      : why==="sender" ? tr("El show ya no está disponible en la cuenta de quien te lo envió. Pide que te lo vuelvan a enviar.")
      : why==="net" ? tr("No se pudo descargar el show: comprueba la conexión y vuelve a abrir el enlace.")
      : tr("No se pudo descargar el show ahora mismo. Vuelve a abrir el enlace dentro de un rato."), true);
  } finally { if(needModeChoice()) whenIdle(modeSheet); }
}
function receiveSheet(){
  if(linkToken) return openLinkShow();
  const id=receiveId; if(!id) return;
  // sent to their Jinglera too: with the saved session it opens from there, without Google's picker
  if(receiveIn && DEV.srv && SRV.on){ const it={ id:receiveIn, show:receiveName }; receiveId=""; receiveIn="";
    return openInboxItem(it).then(ok=>{ if(ok===null){ receiveId=id; receiveSheet(); } else if(needModeChoice()) whenIdle(modeSheet); }); }
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2></h2></div><div class="sh-b">
      <ol class="steps"><li>Entra con tu cuenta de Google: la del correo donde te llegó el enlace.</li><li></li><li>El show se añade a tu Jinglera como uno nuevo, sin tocar lo tuyo.</li></ol></div>
      <div class="sh-f"><button class="btn" id="rv-x">Ahora no</button><span style="flex:1"></span><button class="btn pri" id="rv-go" data-google>Abrir el show</button></div>`;
    $("h2",sh).textContent = receiveName ? tr("Te han enviado el show «{1}»", receiveName) : tr("Te han enviado un show");
    $(".steps li:nth-child(2)",sh).textContent = tr("Google te enseña el archivo{1}: tócalo y pulsa «Seleccionar». Es su forma de confirmar que quieres abrirlo en Jinglera.", receiveName ? " «"+receiveName+".zip»" : "");
    $("#rv-x",sh).onclick=()=>{ close(); receiveId=""; if(needModeChoice()) modeSheet(); };
    $("#rv-go",sh).onclick=()=>{ close(); receiveShow(id); };
  }, "small");
}
async function receiveShow(id){
  const fetchShow=async fid=>{
    try{ const m=await (await gfetch(DRIVE_API+"/"+encodeURIComponent(fid)+"?fields=name,mimeType,size")).json();
      const b=await (await gfetch(DRIVE_API+"/"+encodeURIComponent(fid)+"?alt=media")).blob();
      return new File([b], m.name||"show.zip", { type:"application/zip" }); }catch(e){ if(e && e.auth) throw e; return null; } };
  try{
    await GD.signIn();
    showProgress(tr("Abriendo el show…")); let f=await fetchShow(id); hideProgress();
    if(!f){ DEV.pickerOk=true; persistDev();
      const d=await GD.chooseShared(id); if(!d) return;
      showProgress(tr("Abriendo el show…")); f=await fetchShow(d.id); hideProgress(); }
    if(!f){ toast(tr("No se pudo abrir el show con la cuenta {1}: ábrelo con la cuenta de Google a la que te lo enviaron.", GD.email||"—"), true); return; }
    receiveId="";
    await openCopyFile(f);
  }catch(e){ hideProgress(); if(!e.quiet) toast(tr("No se pudo abrir el show: {1}", errMsg(e)), true); }
  finally{ if(needModeChoice()) whenIdle(modeSheet); }
}
/* ---------- Shows sent to this person's Jinglera (inbox on Jinglera's server) ----------
   Checked when the app opens and when the user comes back to it (at most every 10 minutes), only with the saved session.
   Nothing interrupts: a new one puts a dot on the show menu (logo and show name), like the dot of a new version, its line
   «Shows recibidos» has the dot too, and one small notice says it once. The window lists what waits (Abrir, Rechazar,
   Bloquear) and what came before. That history is kept on this device only (DEV.received, 3 months after it ends): the server
   forgets a send when it ends on purpose, so an expired one is listed but cannot be opened */
let inboxAt=0, inboxBusy=false;
const RCV_KEEP=90*864e5;
const rcvList = () => Array.isArray(DEV.received) ? DEV.received : (DEV.received=[]);
const rcvWaiting = () => rcvList().filter(r=>r.state==="new" || r.state==="seen");
function rcvDot(){
  const on=rcvList().some(r=>r.state==="new");
  for(const el of [document.querySelector(".top .brand"), document.querySelector("#shn")]) if(el) el.classList.toggle("rcv", on);
}
function rcvSet(id, state, extra){ const r=rcvList().find(x=>x.id===id); if(r){ Object.assign(r, { state, at:Date.now() }, extra||{}); persistDev(); rcvDot(); } }
async function checkInbox(force){
  if(inboxBusy || !DEV.srv || !SRV.on || !navigator.onLine) return;
  if(!force && Date.now()-inboxAt < 600000) return;
  inboxBusy=true; inboxAt=Date.now();
  try{
    const r=await SRV.call("GET", "/inbox"); if(!r.ok || !Array.isArray(r.data.items)) return;
    const list=rcvList(), now=Date.now(), onServer=new Set(), fresh=[];
    for(const it of r.data.items){ if(!it || !it.id) continue; onServer.add(it.id);
      if(!list.some(x=>x.id===it.id)){ const x={ id:String(it.id).slice(0,64), from:String(it.from||"").slice(0,80), show:String(it.show||"").slice(0,120), message:String(it.message||"").slice(0,500), sentAt:+it.sentAt||now, expiresAt:+it.expiresAt||now, state:"new", at:now }; list.unshift(x); fresh.push(x); } }
    // what waited here and is no longer on the server: it ended (expired), or was opened or turned down on another device
    for(const x of list) if((x.state==="new" || x.state==="seen") && !onServer.has(x.id)){ x.state = x.expiresAt<=now ? "expired" : "gone"; x.at=now; }
    DEV.received=list.filter(x=>x.state==="new" || x.state==="seen" || now-Math.max(x.at||0, x.expiresAt||0) < RCV_KEEP).slice(0,60);
    persistDev(); rcvDot();
    if(fresh.length) toast(fresh.length===1 ? (fresh[0].from ? tr("{1} te ha enviado el show «{2}»", fresh[0].from, fresh[0].show) : tr("Te han enviado el show «{1}»", fresh[0].show)) : tr("Te han enviado {1} shows", fresh.length), false, { label:tr("Ver"), fn:receivedSheet });
  }catch(e){}
  finally{ inboxBusy=false; }
}
function receivedSheet(){
  // opening the window is seeing them: the dot goes; what waits stays in «Pendientes» until it is opened or turned down
  for(const r of rcvList()) if(r.state==="new") r.state="seen";
  persistDev(); rcvDot(); checkInbox(true);
  const day = t => new Date(+t||Date.now()).toLocaleDateString(LANG, { day:"numeric", month:"long" });
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Shows recibidos</h2></div><div class="sh-b"><div class="pagelist" id="rc-l"></div></div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="rc-ok">Hecho</button></div>`;
    const l=$("#rc-l",sh);
    const draw=()=>{ l.innerHTML="";
      const wait=rcvWaiting(), past=rcvList().filter(r=>!wait.includes(r));
      const head=t=>{ const h=document.createElement("p"); h.className="note"; h.style.margin="6px 0 0"; h.textContent=t; l.appendChild(h); };
      if(!wait.length && !past.length){ head(DEV.srv ? tr("Todavía no has recibido ningún show. Cuando alguien te envíe uno a tu cuenta de Google, aparecerá aquí.") : tr("Para recibir shows aquí, conecta con tu cuenta de Google.")); return; }
      if(wait.length){ head(tr("Pendientes"));
        for(const r of wait){ const row=document.createElement("div"); row.className="pl-row shrow";
          row.innerHTML='<span class="t" data-notr></span><span class="s"></span><i class="br"></i><span class="s m" data-notr style="flex-basis:100%"></span><button class="btn pri" data-a="open">Abrir</button><button class="btn" data-a="no">Rechazar</button>'+(r.from?'<button class="btn danger" data-a="block">Bloquear</button>':'');
          row.querySelector(".t").textContent="«"+r.show+"»";
          row.querySelector(".s").textContent=(r.from ? tr("De {1}", r.from)+" · " : "")+tr("hasta el {1}", day(r.expiresAt));
          const m=row.querySelector(".m"); if(r.message) m.textContent="«"+r.message+"»"; else m.remove();
          row.addEventListener("click", async e=>{ const b=e.target.closest("[data-a]"); if(!b) return;
            if(b.dataset.a==="open"){ close(); await openInboxItem(r); }
            if(b.dataset.a==="no"){ try{ const x=await SRV.call("POST", "/inbox/"+encodeURIComponent(r.id)+"/dismiss", null, true); if(x.ok || x.status===404){ rcvSet(r.id, "rejected"); draw(); } }catch(e2){ toast(tr("No se pudo conectar con Jinglera: prueba más tarde"), true); } }
            if(b.dataset.a==="block"){
              if(!await confirmDlg(tr("¿Bloquear a {1}?", r.from), tr("Se quita todo lo que te haya enviado y no volverás a recibir shows suyos en Jinglera. No se le avisa."), tr("Bloquear"), tr("Cancelar"))) return;
              try{ const x=await SRV.call("POST", "/blocks", { inboxId:r.id }, true);
                if(x.ok){ for(const y of rcvWaiting()) if(y.from===r.from) rcvSet(y.id, "blocked"); toast(tr("{1} está bloqueado", r.from)); draw(); }
                else toast(tr("No se pudo bloquear: prueba más tarde"), true); }catch(e2){ toast(tr("No se pudo bloquear: prueba más tarde"), true); } } });
          l.appendChild(row); } }
      if(past.length){ head(tr("Anteriores"));
        for(const r of past){ const row=document.createElement("div"); row.className="pl-row shrow";
          const sh2=r.state==="opened" && S.shows.find(x=>x.id===r.showId);
          row.innerHTML='<span class="t" data-notr></span>'+(sh2?'<button class="btn" data-a="go">Ir al show</button>':'')+'<i class="br"></i><span class="s" style="flex-basis:100%"></span>';
          if(r.state!=="opened") row.style.opacity=".55";
          row.querySelector(".t").textContent="«"+r.show+"»";
          const from=r.from ? tr("De {1}", r.from)+" · " : "";
          row.querySelector(".s").textContent = from + (
              r.state==="opened" ? tr("abierto el {1}", day(r.at))
            : r.state==="rejected" ? tr("rechazado el {1}", day(r.at))
            : r.state==="blocked" ? tr("bloqueaste a quien lo envió")
            : r.state==="expired" ? tr("caducó el {1}: pide que te lo vuelvan a enviar", day(r.expiresAt))
            : tr("ya no está pendiente: se abrió o se rechazó en otro dispositivo"));
          const g=row.querySelector("[data-a=go]"); if(g) g.onclick=()=>{ close(); openShowById(sh2.id); };
          l.appendChild(row); } }
    };
    draw();
    $("#rc-ok",sh).onclick=close;
  }, "small");
}
/* Downloads a show of the inbox (the server streams it from the sender's Drive) and opens it; once it is in, it leaves the
   inbox. Resolves true when it came in, false when not, null when the server could not be asked (the caller can fall back) */
async function openInboxItem(it){
  showProgress(it.show ? tr("Descargando el show «{1}»…", it.show) : tr("Descargando el show…"));
  let r=null;
  try{ r=await fetch(SRV.API+"/inbox/"+encodeURIComponent(it.id)+"/file", { credentials:"include", headers:{ "X-Jinglera":"1" }, cache:"no-store" }); }catch(e){}
  if(!r || !r.ok){ hideProgress();
    if(!r || r.status>=500 || r.status===401) return null;
    if(r.status===404 || r.status===410) rcvSet(it.id, (+it.expiresAt||0)<=Date.now() ? "expired" : "gone");
    toast(r.status===410 ? tr("El show ya no está disponible en la cuenta de quien te lo envió. Pide que te lo vuelvan a enviar.")
      : r.status===429 ? tr("Hoy ya has abierto muchos shows recibidos. Mañana podrás seguir.")
      : tr("Este show ya no está disponible: caducó o lo quitaste."), true);
    return false; }
  let f; try{ f=new File([await r.blob()], (it.show||"show").replace(/[\\/:*?"<>|]/g,"-")+".zip", { type:"application/zip" }); }catch(e){ hideProgress(); return null; }
  hideProgress();
  const sig=()=>S.shows.map(x=>x.id+":"+x.pages.length).join(), before=sig(), ids=new Set(S.shows.map(x=>x.id));   // a new show, or panels added to the open one
  await openCopyFile(f);
  if(sig()===before) return false;
  const made=S.shows.find(x=>!ids.has(x.id)) || openShow();
  if(!rcvList().some(x=>x.id===it.id)) rcvList().unshift({ id:it.id, from:it.from||"", show:it.show||"", message:"", sentAt:Date.now(), expiresAt:+it.expiresAt||Date.now(), state:"seen", at:Date.now() });
  rcvSet(it.id, "opened", { showId:made ? made.id : "" });
  SRV.call("POST", "/inbox/"+encodeURIComponent(it.id)+"/dismiss", null, true).catch(()=>{});
  return true;
}
/* A show file from the Shows folder, or a jinglera.json (for example an older version from Drive's «Manage versions»):
   its shows are added as new ones, using the audio of your Fonoteca. Nothing you have changes */
async function openShowJson(file){
  let j=null; try{ j=JSON.parse(await file.text()); }catch(e){}
  let raw=null;
  if(j && j.app==="jinglera-show" && j.version===3 && j.show) raw={ version:3, settings:{}, audios:j.audios||[], shows:[j.show] };
  else if(j && j.app==="jinglera" && (j.version===3 || j.version===2)) raw=j;
  if(!raw){ toast(tr("Este archivo no es un show de Jinglera"), true); return; }
  const st=normalizeState(JSON.parse(JSON.stringify(Object.assign({ settings:{} }, raw))));
  const sigOf = x => JSON.stringify((x.pages||[]).map(p=>[p.name,(p.tiles||[]).map(t=>[t.pos,t.audio]).sort()]));
  const mine=new Map(S.shows.map(x=>[x.id,x]));
  const todo=st.shows.filter(x=>x.pages.some(p=>p.tiles.length) && !(mine.has(x.id) && sigOf(mine.get(x.id))===sigOf(x)));
  if(!todo.length){ toast(tr("Ya tienes todos los shows de este archivo")); return; }
  const ok=await confirmDlg(todo.length===1 ? tr("Abrir el show «{1}»", todo[0].name) : tr("Recuperar {1} shows", todo.length),
    tr("Se añaden como shows nuevos: {1}. Usan los audios de tu Fonoteca; los que ya no estén se quedan fuera. No se cambia nada de lo que ya tienes y se puede deshacer.", todo.map(x=>"«"+x.name+"»").join(", ")), tr("Abrir"), tr("Cancelar"));
  if(!ok) return;
  checkpoint(tr("Abrir el show «{1}»", todo[0].name));
  // each audio of the file: the one of your Fonoteca with the same id, Drive file or name and size; if none, its entry comes back (and stays only if its file is still in the Fonoteca)
  const idOf=new Map();
  for(const a of st.audios){
    const same=S.audios.find(x=>x.id===a.id) || S.audios.find(x=>a.driveId && x.driveId===a.driveId) || S.audios.find(x=>a.file && x.file===a.file && x.size===a.size);
    if(same){ idOf.set(a.id, same.id); continue; }
    const na=JSON.parse(JSON.stringify(a)); na.missing=true; S.audios.push(na); idOf.set(a.id, na.id);
  }
  let first=null;
  for(const x of todo){
    let nm=x.name, k=2; while(S.shows.some(y=>y.name===nm)) nm=x.name+" ("+(k++)+")";
    const nx={ id:uid(), name:nm, updatedAt:Date.now(), pages:x.pages.map(p=>({ id:uid(), name:p.name, rows:p.rows, cols:p.cols, tiles:p.tiles.filter(t=>idOf.has(t.audio)).map(t=>new Tile({ pos:t.pos, audio:idOf.get(t.audio), pinned:t.pinned }, S)) })) };
    S.shows.push(nx); first=first||nx;
  }
  DEV.openShow=first.id; rememberShow(first.id); persistDev(); cur=0;
  persistLocal(); render(true); touch(); render(); preloadAround();
  if(provider && provider.scan) syncNow();
  toast(todo.length===1 ? tr("Show «{1}» abierto", first.name) : tr("{1} shows recuperados", todo.length), false, { label:"Deshacer", fn:undo });
}
/* An audio of your Fonoteca with the same file (see findSameAudio) */
async function sameAudioIn(blob, name){ return findSameAudio(blob, await fingerprint(blob), name); }
/* Opens a shared show: its panels and audio are added to yours (as new ones; nothing you have changes) */
async function importShow(j, byPath){
  const st=normalizeState(Object.assign({ settings:{} }, j.state||{}, { version:2 }));
  const blobOf={}; for(const [path,id] of Object.entries(j.files||{})) if(typeof id==="string" && byPath.get(path)) blobOf[id]=byPath.get(path);
  const audios=st.audios.filter(a=>blobOf[a.id]);
  const pages=allPages(st).filter(p=>p.tiles.length || !st.audios.length);
  if(!audios.length && !pages.some(p=>p.tiles.length)){ toast("Este archivo no trae paneles con audios", true); return; }
  const setName = (j.state && typeof j.state.show==="string" && j.state.show.slice(0,80)) || (pages.length===1 ? pages[0].name : tr("Importados {1}", new Date().toLocaleDateString(LANG)));
  const { ok, remember:intoOpen } = await choiceDlg(tr("Abrir el show «{1}»", setName),
    tr("Se abre como un show nuevo, con {1} panel(es); sus {2} jingle(s) se añaden a tu Fonoteca. No se cambia nada de lo que ya tienes y se puede deshacer.", pages.length, audios.length),
    "Abrir", "Cancelar", openShow() ? tr("Añadir sus paneles al show abierto («{1}») en vez de abrirlo aparte", openShow().name) : "");
  if(!ok) return;
  checkpoint(tr("Abrir el show «{1}»", setName));
  // a first start: the empty show made automatically is replaced by this one instead of staying next to it
  const blank = S.shows.length===1 && !S.audios.length && S.shows[0].pages.length===1 && !S.shows[0].pages[0].tiles.length ? S.shows[0] : null;
  const idOf=new Map(); let reused=0;
  for(const a of audios){
    const b=blobOf[a.id];
    // already in your Fonoteca (same content, or same name and size): reused, not copied again
    const same=await sameAudioIn(b, a.file); if(same){ idOf.set(a.id, same.id); reused++; continue; }
    const na=newAudio(JSON.parse(JSON.stringify(a))); na.id=uid(); idOf.set(a.id, na.id);
    Object.assign(na, { blobKey:"u:"+uid(), driveId:"", mtime:"", hotkey:"", missing:!!(provider && provider.addFile) });
    await IDB.set("blobs", na.blobKey, new File([b], a.file||"audio", { type:mimeFor(a.file||"") }));
    S.audios.push(na);
  }
  const added=[], into = intoOpen && openShow();
  let target = into ? openShow() : null;
  if(!target){ let nm=setName, k=2; while(S.shows.some(x=>x.name===nm)) nm=setName+" ("+(k++)+")"; target={ id:uid(), name:nm, updatedAt:Date.now(), pages:[] }; S.shows.push(target); }
  for(const p of pages){
    let nm=p.name, k=2; while(target.pages.some(x=>x.name===nm)) nm=p.name+" ("+(k++)+")";
    const np={ id:uid(), name:nm, rows:p.rows, cols:p.cols, tiles:[] };
    for(const t of p.tiles){ const aid=idOf.get(t.audio); if(aid) np.tiles.push(new Tile({ pos:t.pos, audio:aid, pinned:t.pinned }, S)); }
    target.pages.push(np); added.push(np);
  }
  if(!target.pages.length) target.pages.push(newPage(tr("Panel {1}",1)));
  if(!into){ if(blank && blank!==target){ S.shows=S.shows.filter(x=>x!==blank); DEV.recentShows=(DEV.recentShows||[]).filter(i=>i!==blank.id); if(target.name===setName+" (2)" && blank.name===setName) target.name=setName; }
    DEV.openShow=target.id; rememberShow(target.id); persistDev(); }
  cur=Math.max(0, PV().indexOf(added[0])); persistLocal(); render(true);
  if(provider && provider.addFile) await healOrphans();
  touch(); render(); preloadAround();
  toast((into ? tr("{1} panel(es) añadidos a «{2}»", added.length, target.name) : tr("Show «{1}» abierto: {2} panel(es)", target.name, added.length))+(reused ? " · "+tr("{1} audio(s) ya estaban en tu Fonoteca y no se han duplicado", reused) : ""), false, { label:"Deshacer", fn:undo });
}

/* ------------------------- audio analysis ------------------------- */
/* Biquad (RBJ cookbook) run over a channel in place */
function biquad(x, sr, type, f0, gainDb, Q){
  const w=2*Math.PI*f0/sr, cw=Math.cos(w), sw=Math.sin(w), A=Math.pow(10,gainDb/40), al=sw/(2*Q);
  let b0,b1,b2,a0,a1,a2;
  if(type==="hs"){ const r=2*Math.sqrt(A)*al; b0=A*((A+1)+(A-1)*cw+r); b1=-2*A*((A-1)+(A+1)*cw); b2=A*((A+1)+(A-1)*cw-r); a0=(A+1)-(A-1)*cw+r; a1=2*((A-1)-(A+1)*cw); a2=(A+1)-(A-1)*cw-r; }
  else if(type==="hp"){ b0=(1+cw)/2; b1=-(1+cw); b2=(1+cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }
  else { b0=(1-cw)/2; b1=1-cw; b2=(1-cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }   // lp
  b0/=a0; b1/=a0; b2/=a0; a1/=a0; a2/=a0;
  let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<x.length;i++){ const v=x[i], y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1; x1=v; y2=y1; y1=y; x[i]=y; }
  return x;
}
/* Integrated loudness (ITU-R BS.1770: K-weighting, 400 ms blocks, gates at −70 LUFS and −10 LU) and sample peak */
function measureLoudness(buf){
  const sr=buf.sampleRate, n=buf.length, hop=Math.max(1, Math.round(sr*0.1));
  const segs=Math.max(1, Math.ceil(n/hop)), z=new Float64Array(segs); let peak=0;
  for(let c=0;c<buf.numberOfChannels;c++){
    const d=buf.getChannelData(c); for(let i=0;i<d.length;i++){ const a=d[i]<0?-d[i]:d[i]; if(a>peak) peak=a; }
    const k=biquad(biquad(Float32Array.from(d), sr, "hs", 1681.97, 4, 0.7071), sr, "hp", 38.13, 0, 0.5);
    for(let i=0;i<n;i++) z[(i/hop)|0]+=k[i]*k[i];
  }
  const blocks=[], L=v=>-0.691+10*Math.log10(v+1e-12);
  if(segs<4) blocks.push(z.reduce((a,b)=>a+b,0)/n);
  else for(let i=0;i+4<=segs;i++) blocks.push((z[i]+z[i+1]+z[i+2]+z[i+3])/(Math.min(n,(i+4)*hop)-i*hop));
  const abs=blocks.filter(b=>L(b)>-70); if(!abs.length) return { lufs:-Infinity, peak };
  const rel=L(abs.reduce((a,b)=>a+b,0)/abs.length)-10, g=abs.filter(b=>L(b)>rel);
  return { lufs:L(g.reduce((a,b)=>a+b,0)/g.length), peak };
}
/* Gain that brings an audio to the chosen level, without its peaks going over −1 dBFS */
function normGainFor(m){
  if(!isFinite(m.lufs) || m.peak<=0) return 1;
  const want=Math.pow(10, (set().normTarget-m.lufs)/20), cap=Math.pow(10,-1/20)/m.peak;
  return clamp(Math.min(want, cap), 0.05, 16);
}
/* Normalizes the given audios (by audio key): a gain stored with each tile; the files are not touched */
async function normalizeKeys(keys, opts={}){
  if(set().normMode==="file") return normalizeFiles(keys, opts);
  let done=0, skipped=0;
  if(!opts.noCheckpoint) checkpoint(keys.length===1 ? "Normalizar" : tr("Normalizar {1} audio(s)", keys.length));
  try{
    for(let i=0;i<keys.length;i++){
      const a=audioById(keys[i]); if(!a || a.missing){ skipped++; continue; }
      if(keys.length>1) showProgress(tr("Normalizando {1}/{2}…", i+1, keys.length), i/keys.length);
      const b=await Audio_.decode(a.blobKey);
      if(!b || b.stream){ skipped++; continue; }
      a.norm=+normGainFor(measureLoudness(b)).toFixed(4); done++;
      await sleep(0);
    }
  } finally { if(keys.length>1) hideProgress(); }
  touch(); render();
  if(!opts.quiet) toast(skipped ? tr("{1} audio(s) normalizados; {2} no se pudieron analizar (no están en este dispositivo o duran más de 5 minutos)", done, skipped) : tr("{1} audio(s) normalizados", done), skipped>0, { label:"Deshacer", fn:undo });
  return done;
}
/* File mode: a copy of each audio with the gain already applied replaces it (WAV for lossless originals, MP3 otherwise) */
function wavBlob(buf, g){
  const ch=Math.min(2, buf.numberOfChannels), n=buf.length, sr=buf.sampleRate, d=[...Array(ch)].map((_,c)=>buf.getChannelData(c));
  const out=new DataView(new ArrayBuffer(44+n*ch*2)), w=(o,s)=>{ for(let i=0;i<s.length;i++) out.setUint8(o+i, s.charCodeAt(i)); };
  w(0,"RIFF"); out.setUint32(4,36+n*ch*2,true); w(8,"WAVEfmt "); out.setUint32(16,16,true); out.setUint16(20,1,true); out.setUint16(22,ch,true);
  out.setUint32(24,sr,true); out.setUint32(28,sr*ch*2,true); out.setUint16(32,ch*2,true); out.setUint16(34,16,true); w(36,"data"); out.setUint32(40,n*ch*2,true);
  let o=44; for(let i=0;i<n;i++) for(let c=0;c<ch;c++){ let v=d[c][i]*g; v=v<-1?-1:v>1?1:v; out.setInt16(o, v<0?v*32768:v*32767, true); o+=2; }
  return new Blob([out.buffer], { type:"audio/wav" });
}
async function normalizeFiles(keys, opts={}){
  let ok=0, skipped=0, fail=0; const swap=new Map(), target=set().normTarget;
  try{
    for(let i=0;i<keys.length;i++){
      showProgress(tr("Normalizando {1}/{2}…", i+1, keys.length), i/keys.length);
      const a=audioById(keys[i]);
      if(!a || a.missing || swap.has(a.blobKey)){ skipped++; continue; }
      const b=await Audio_.decode(a.blobKey);
      if(!b || b.stream){ skipped++; continue; }
      try{
        const g=normGainFor(measureLoudness(b));
        if(Math.abs(20*Math.log10(g))>=0.1){   // already at the level: the file stays as it is
          const base=stripExt(a.file||a.name||"audio").replace(/ \[norm\]$/,"")+" [norm]";
          const kb=set().mp3Mode!=="off" ? set().mp3Mode : "320";
          const f = LOSSLESS.test(a.file||"") ? new File([wavBlob(b,g)], base+".wav", { type:"audio/wav" }) : new File([await Mp3.encodeBuffer(b, g, kb)], base+".mp3", { type:"audio/mpeg" });
          await swapAudioFile(a, f, swap);
        }
        a.norm=0; a.nf=target; ok++;
      }catch(e){ fail++; console.warn("normalize file", a.file, e); }
      await sleep(0);
    }
    await swapInBackups(swap);
  } finally { hideProgress(); }
  if(swap.size) clearHistory();
  touch(); render(); preloadAround(); if(swap.size) gcBlobs();
  if(!opts.quiet || fail || skipped) toast(tr("{1} audio(s) normalizados", ok)+(skipped?" · "+tr("{1} sin analizar (no están en este dispositivo o duran más de 5 minutos)", skipped):"")+(fail?" · "+tr("{1} con error", fail):""), !!(fail||skipped));
  return ok;
}
function unnormalizeAll(){
  const as=S.audios.filter(a=>a.norm);
  if(!as.length){ toast("Ningún audio está normalizado"); return; }
  checkpoint("Quitar la normalización"); as.forEach(a=>{ a.norm=0; }); touch(); render();
  toast(tr("Normalización quitada de {1} audio(s)", as.length), false, { label:"Deshacer", fn:undo });
}
const fmtDb = g => { const d=20*Math.log10(g); return (d>=0?"+":"")+d.toFixed(1)+" dB"; };
/* Where the first hit is: for jingles that open with a rising cymbal or a swell, the moment the rhythm comes in.
   Looks for the strongest sudden rise of energy (above all in the bass) in the first seconds and takes the first one close to it. */
function firstHitAt(buf){
  const sr=buf.sampleRate, n=buf.length, fr=Math.max(1, Math.round(sr*0.01));
  const nf=Math.min(Math.floor(n/fr), Math.round(Math.min(12, buf.duration*0.7)/0.01));
  if(nf<20) return null;
  const mono=new Float32Array(nf*fr);
  for(let c=0;c<buf.numberOfChannels;c++){ const d=buf.getChannelData(c); for(let i=0;i<mono.length;i++) mono[i]+=d[i]/buf.numberOfChannels; }
  const low=biquad(Float32Array.from(mono), sr, "lp", 160, 0, 0.7071);
  const E=new Float64Array(nf), EL=new Float64Array(nf); let emax=0;
  for(let f=0;f<nf;f++){ let a=0,b=0; for(let i=f*fr;i<(f+1)*fr;i++){ a+=mono[i]*mono[i]; b+=low[i]*low[i]; } E[f]=a/fr; EL[f]=b/fr; if(E[f]>emax) emax=E[f]; }
  if(emax<=0) return null;
  const lg=v=>10*Math.log10(v+emax*1e-6), O=new Float64Array(nf); let best=0;
  for(let f=6;f<nf;f++){
    if(E[f]<emax*0.003) continue;   // quieter than −25 dB from the loudest: not a hit
    let pa=0,pb=0; for(let k=f-6;k<f-1;k++){ pa+=E[k]; pb+=EL[k]; } pa/=5; pb/=5;
    O[f]=Math.max(0, lg(EL[f])-lg(pb)) + 0.5*Math.max(0, lg(E[f])-lg(pa));
    if(O[f]>best) best=O[f];
  }
  if(best<6) return null;   // nothing that clearly sounds like a hit
  let f0=-1; for(let f=6;f<nf;f++) if(O[f]>=best*0.6){ f0=f; break; }
  if(f0<0) return null;
  // within that frame, the first sample that rises clearly; a few milliseconds earlier so the attack stays whole
  let m=0; for(let i=(f0-1)*fr;i<(f0+1)*fr;i++) m=Math.max(m, Math.abs(mono[i]));
  let i0=(f0-1)*fr; while(i0<(f0+1)*fr && Math.abs(mono[i0])<m*0.25) i0++;
  return Math.max(0, i0/sr-0.004);
}
/* The categories, edited in the list itself: name, condition, «and» condition…, colour */
function drawColorRules(box){
  const rules=set().colorRules;
  let saveT=0; const save=(now)=>{ clearTimeout(saveT); const go=()=>{ touch({ keepShowDate:true }); render(); counts(); }; if(now) go(); else saveT=setTimeout(go, 400); };
  const counts=()=>{ const n=new Map(); for(const a of S.audios){ if(a.color) continue; const r=ruleFor(a); if(r) n.set(r.id,(n.get(r.id)||0)+1); }
    box.querySelectorAll(".crule").forEach(row=>{ const r=rules.find(x=>x.id===row.dataset.id); const el=row.querySelector(".cr-n"); if(r && el) el.textContent = r.on ? (n.get(r.id)||0)+" ♪" : ""; if(r && el) el.title=tr("{1} jingle(s)", n.get(r.id)||0); }); };
  const numIn=(v, on)=>{ const i=document.createElement("input"); i.type="number"; i.min=0; i.step=0.5; i.className="cr-num"; i.value=v??""; i.oninput=()=>{ const x=parseFloat(String(i.value).replace(",", ".")); on(isFinite(x) && x>0 ? Math.round(x*10)/10 : null); }; return i; };
  const condEl=(r, c)=>{
    const w=document.createElement("span"); w.className="cr-cond";
    const sel=document.createElement("select"); sel.className="cr-sel";
    for(const [k,l] of COND_TYPES){ const o=document.createElement("option"); o.value=k; o.textContent=tr(l); sel.appendChild(o); }
    sel.value=c.t; w.appendChild(sel);
    const fill=()=>{ while(w.childNodes.length>1) w.lastChild.remove();
      if(c.t==="name"||c.t==="noname"){ const i=document.createElement("input"); i.type="text"; i.maxLength=40; i.className="cr-txt"; i.placeholder=tr("cuña"); i.value=c.q||""; i.oninput=()=>{ c.q=i.value.trim(); save(); }; w.appendChild(i); }
      else if(c.t==="between"){ w.appendChild(numIn(c.a, v=>{ if(v==null) delete c.a; else c.a=v; save(); })); w.appendChild(document.createTextNode(" "+tr("y")+" ")); w.appendChild(numIn(c.b, v=>{ if(v==null) delete c.b; else c.b=v; save(); })); w.appendChild(document.createTextNode(" s")); }
      else if(c.t==="more"||c.t==="less"){ w.appendChild(numIn(c.a, v=>{ if(v==null) delete c.a; else c.a=v; save(); })); w.appendChild(document.createTextNode(" s")); }
      if(r.conds.length>1){ const x=document.createElement("button"); x.type="button"; x.className="cr-cx"; x.textContent="×"; x.title=tr("Quitar esta condición"); x.onclick=()=>{ r.conds.splice(r.conds.indexOf(c),1); save(true); draw(); }; w.appendChild(x); } };
    sel.onchange=()=>{ const txt=(c.t==="name"||c.t==="noname") && (sel.value==="name"||sel.value==="noname"); c.t=sel.value; if(!txt) delete c.q; delete c.a; delete c.b; fill(); save(); const f=w.querySelector("input"); if(f) f.focus(); };
    fill(); return w; };
  const draw=()=>{ box.innerHTML="";
    for(const r of rules){
      const row=document.createElement("div"); row.className="crule"+(r.on?" on":""); row.dataset.id=r.id;
      row.innerHTML='<span class="cr-drag" title="Arrastra para cambiar el orden" aria-hidden="true">⠿</span><input type="checkbox" class="cr-on" aria-label="Activar"><input type="text" class="cr-name" maxlength="40" aria-label="Nombre de la categoría"><span class="cr-conds"></span><span class="cr-end"><span class="cr-n"></span><input type="color" class="cr-c" aria-label="Color"><button type="button" class="ib" data-d="-1" aria-label="Subir">↑</button><button type="button" class="ib" data-d="1" aria-label="Bajar">↓</button><button type="button" class="ib cr-del" aria-label="Eliminar la categoría" title="Eliminar la categoría">×</button></span>';
      const nm=row.querySelector(".cr-name"); nm.value=r.name||""; nm.placeholder=tr("Nombre"); nm.oninput=()=>{ r.name=nm.value.trim(); save(); };
      const cw=row.querySelector(".cr-conds");
      r.conds.forEach((c,k)=>{ if(k){ const y=document.createElement("span"); y.className="cr-y"; y.textContent=tr("y"); cw.appendChild(y); } cw.appendChild(condEl(r,c)); });
      if(r.conds.length<4){ const more=document.createElement("button"); more.type="button"; more.className="linkbtn cr-more"; more.textContent=tr("+ y…"); more.title=tr("Añadir otra condición");
        more.onclick=()=>{ const used=new Set(r.conds.map(c=>c.t)); r.conds.push({ t:COND_TYPES.map(k=>k[0]).find(k=>!used.has(k)) || "name" }); draw(); const sels=box.querySelectorAll('.crule[data-id="'+r.id+'"] .cr-sel'); if(sels.length) sels[sels.length-1].focus(); };
        cw.appendChild(more); }
      const on=row.querySelector(".cr-on"); on.checked=r.on; on.onchange=()=>{ r.on=on.checked; row.classList.toggle("on", r.on); save(true); };
      const cc=row.querySelector(".cr-c"); cc.value=r.c; cc.oninput=()=>{ r.c=cc.value; render(); }; cc.onchange=()=>{ r.c=cc.value; save(true); };
      const i0=rules.indexOf(r); row.querySelector('[data-d="-1"]').disabled = i0===0; row.querySelector('[data-d="1"]').disabled = i0===rules.length-1;
      row.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{ const i=rules.indexOf(r), j=i+(+b.dataset.d); if(j<0||j>=rules.length) return; rules.splice(i,1); rules.splice(j,0,r); save(true); draw(); });
      row.querySelector(".cr-del").onclick=()=>{ rules.splice(rules.indexOf(r),1); save(true); draw(); toast(tr("Categoría eliminada"), false, { label:tr("Deshacer"), fn:()=>{ rules.splice(Math.min(i0,rules.length),0,r); save(true); draw(); } }); };
      // drag the handle (mouse or finger): the row follows and the others make room
      const h=row.querySelector(".cr-drag");
      h.onpointerdown=e=>{ e.preventDefault(); row.classList.add("dragging");
        const move=ev=>{ let before=null; for(const o of box.querySelectorAll(".crule")){ if(o===row) continue; const bb=o.getBoundingClientRect(); if(ev.clientY < bb.top+bb.height/2){ before=o; break; } }
          if(before){ if(row.nextSibling!==before) box.insertBefore(row, before); } else if(box.lastElementChild!==row) box.appendChild(row); };
        const up=()=>{ window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); row.classList.remove("dragging");
          const ids=[...box.querySelectorAll(".crule")].map(x=>x.dataset.id); const before=rules.map(x=>x.id).join();
          rules.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)); if(rules.map(x=>x.id).join()!==before){ save(true); draw(); } };
        window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); };
      box.appendChild(row);
    }
    if(!rules.length){ const e=document.createElement("div"); e.className="note"; e.textContent=tr("No hay categorías: crea una con «+ Nueva categoría»."); box.appendChild(e); }
    counts();
  };
  const add=document.createElement("button"); add.type="button"; add.className="btn"; add.textContent=tr("+ Nueva categoría"); add.style.alignSelf="flex-start";
  add.onclick=()=>{ const used=new Set(rules.map(x=>x.c)); const r={ id:"cat-"+uid().slice(0,6), name:"", on:true, c:COLORS.find(x=>!used.has(x)) || COLORS[rules.length%COLORS.length], conds:[{ t:"between" }] };
    rules.push(r); save(true); draw(); const n=box.querySelector('.crule[data-id="'+r.id+'"] .cr-name'); if(n) n.focus(); };
  box.after(add);
  draw();
}
/* Automatic colours by category (Settings → Display): for jingles without a colour of their own */
/* A category matches when the jingle meets all its conditions; an empty condition (no text, no seconds) does not count */
const condReady = c => (c.t==="name"||c.t==="noname") ? !!c.q : c.t==="between" ? (c.a!=null || c.b!=null) : (c.t==="more"||c.t==="less") ? c.a!=null : true;
const ruleHasCriteria = r => (r.conds||[]).some(condReady);
function ruleMatches(r, t){
  const cs=(r.conds||[]).filter(condReady); if(!cs.length) return false;
  const d=t.duration||0, len=d ? Math.max(0, (t.trimEnd>0?t.trimEnd:d)-(t.trimStart||0)) : 0, nm=((t.name||"")+" "+(t.file||"")).toLowerCase();
  return cs.every(c=>{
    if(c.t==="name") return nm.includes(c.q.toLowerCase());
    if(c.t==="noname") return !nm.includes(c.q.toLowerCase());
    if(c.t==="between") return len>0 && (c.a==null || len>=c.a) && (c.b==null || len<=c.b);
    if(c.t==="more") return len>c.a;
    if(c.t==="less") return len>0 && len<c.a;
    if(c.t==="acap") return t.duck || ACAPELLA_RE.test(nm);
    if(c.t==="loop") return !!t.loop;
    if(c.t==="duck") return !!t.duck;
    return false; });
}
function ruleFor(t){ for(const r of set().colorRules||[]) if(r.on && ruleMatches(r, t)) return r; return null; }
function ruleSummary(r){
  const n=v=>String(v).replace(".", ",");
  const p=(r.conds||[]).filter(condReady).map(c=> c.t==="name" ? tr("con «{1}» en el nombre", c.q) : c.t==="noname" ? tr("sin «{1}» en el nombre", c.q)
    : c.t==="between" ? (c.a!=null && c.b!=null ? tr("de {1} a {2} s", n(c.a), n(c.b)) : c.a!=null ? tr("desde {1} s", n(c.a)) : tr("hasta {1} s", n(c.b)))
    : c.t==="more" ? tr("más de {1} s", n(c.a)) : c.t==="less" ? tr("menos de {1} s", n(c.a))
    : c.t==="acap" ? tr("acapellas") : c.t==="loop" ? tr("en bucle") : tr("con ducking"));
  return p.join(" · ");
}
const ruleLabel = r => r.name || ruleSummary(r);
/* The colour a tile shows: its own, else the first automatic rule it matches, else one from its file name */
function tileColor(t){ if(t.color) return t.color; const r=ruleFor(t); if(r) return r.c; const k=t.file||t.id||""; let h=0; for(let i=0;i<k.length;i++) h=(h*31+k.charCodeAt(i))|0; return COLORS[Math.abs(h)%COLORS.length]; }
/* New audio whose name says it is an a cappella: offer ducking (and normalize it if that is set) */
let newTilesQ=[], newTilesT=0;
function onNewTiles(as){
  newTilesQ.push(...as.filter(Boolean)); clearTimeout(newTilesT);
  newTilesT=setTimeout(async()=>{
    const list=newTilesQ.filter(a=>S.audios.includes(a)); newTilesQ=[];
    if(!list.length) return;
    if(set().autoNorm) await normalizeKeys(list.map(a=>a.id), { noCheckpoint:true, quiet:true });
    if(!set().detectAcapella) return;
    const ac=list.filter(a=>!a.duck && ACAPELLA_RE.test((a.name||"")+" "+(a.file||"")));
    if(!ac.length) return;
    const names=ac.slice(0,4).map(a=>"«"+(a.name||a.file)+"»").join(", ")+(ac.length>4?" …":"");
    const { ok, remember } = await choiceDlg(ac.length===1 ? tr("¿Es una acapella?") : tr("¿Son acapellas?"),
      (ac.length===1 ? tr("Por su nombre, {1} parece una acapella.", names) : tr("Por su nombre, {1} parecen acapellas.", names))+" "+tr("¿Activo «Bajar el volumen de los demás mientras suena» (ducking)? Así, si suena mientras suena otro audio, no lo corta: lo baja de volumen mientras se oye la voz."),
      tr("Activar ducking"), tr("No"), tr("No volver a preguntarlo (se puede cambiar en Ajustes → Sonido)"));
    if(remember){ set().detectAcapella=false; touch(); }
    if(!ok) return;
    checkpoint("Activar ducking");
    ac.forEach(a=>{ a.duck=true; });
    touch(); render();
    toast(tr("Ducking activado en {1} audio(s)", ac.length), false, { label:"Deshacer", fn:undo });
  }, 900);
}
const ACAPELLA_RE = /cap+el+a|acap|(^|[^a-z0-9])cap($|[^a-z0-9])/i;

/* ------------------------- waveform (tile editor) ------------------------- */
/* The whole audio drawn as a waveform: tap or drag to put the cursor, ▶ plays from it, «Marcar inicio» / «Marcar final»
   set the audio's «Empezar en» / «Terminar en» (trimStart / trimEnd); the two marks can also be dragged.
   + / − zoom around the cursor to find an exact point; the bar below moves along the zoomed audio. */
function waveEditor(root, a, onTrim){
  const box=$("#te-wave",root), cv=$("canvas",box), note=$(".wv-note",box), bar=$("#wv-bar",root), at=$("#wv-at",bar), pl=$("#wv-play",bar), scr=$("#wv-scroll",root);
  let buf=null, dur=a.duration||0, cur=a.trimStart||0, zoom=1, from=0, peaks=null, peaksKey="", drag=null, raf=0, pv=null;
  const W=()=>Math.max(100, box.clientWidth), H=()=>cv.clientHeight||96;
  const span=()=>dur/zoom, xOf=s=>(s-from)/span()*W(), sOf=x=>clamp(from+x/W()*span(), 0, dur);
  const endOf=()=>a.trimEnd>0 ? Math.min(a.trimEnd, dur) : dur;
  const fmt=s=>s.toFixed(2)+" s";
  function setFrom(f){ from=clamp(f, 0, Math.max(0, dur-span())); if(zoom>1){ scr.max=1000; scr.value=Math.round(from/Math.max(1e-6, dur-span())*1000); } peaks=null; }
  function colours(){ const cs=getComputedStyle(document.documentElement); return { acc:cs.getPropertyValue("--accent").trim()||"#e8590c", fg:cs.getPropertyValue("--fg").trim()||"#14171c", mut:cs.getPropertyValue("--muted").trim()||"#5d6572", ok:cs.getPropertyValue("--ok").trim()||"#2f9e44", air:cs.getPropertyValue("--onair").trim()||"#e03131" }; }
  /* min/max of every pixel column of the visible part (all channels), kept until the view or the size changes */
  function computePeaks(w){
    const n=buf.length, sr=buf.sampleRate, chs=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++) chs.push(buf.getChannelData(c));
    const out=new Float32Array(w*2), s0=from*sr, per=span()*sr/w;
    for(let x=0;x<w;x++){ let lo=0, hi=0; const i0=Math.floor(s0+x*per), i1=Math.min(n, Math.max(i0+1, Math.floor(s0+(x+1)*per)));
      for(const d of chs) for(let i=i0;i<i1;i++){ const v=d[i]; if(v<lo) lo=v; else if(v>hi) hi=v; }
      out[x*2]=lo; out[x*2+1]=hi; }
    return out;
  }
  function draw(){
    const w=W(), h=H(), dpr=window.devicePixelRatio||1;
    if(cv.width!==Math.round(w*dpr) || cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); peaks=null; }
    const g=cv.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,w,h);
    if(!buf) return;
    const key=w+":"+from+":"+zoom; if(!peaks || peaksKey!==key){ peaks=computePeaks(w); peaksKey=key; }
    const c=colours(), mid=h/2, s=a.trimStart||0, e=endOf(), xs=xOf(s), xe=xOf(e);
    for(let x=0;x<w;x++){ const inside=x>=xs && x<=xe; g.fillStyle=inside?c.acc:c.mut; g.globalAlpha=inside?1:.35;
      const lo=peaks[x*2], hi=peaks[x*2+1]; g.fillRect(x, mid-hi*mid*0.95, 1, Math.max(1,(hi-lo)*mid*0.95)); }
    g.globalAlpha=1;
    const mark=(x,col,lbl,right)=>{ if(x<-2||x>w+2) return; g.fillStyle=col; g.fillRect(x-1,0,2,h); g.beginPath(); if(right){ g.moveTo(x,0); g.lineTo(x-9,0); g.lineTo(x,10); } else { g.moveTo(x,0); g.lineTo(x+9,0); g.lineTo(x,10); } g.fill();
      g.font="600 10px system-ui,sans-serif"; g.textBaseline="bottom"; g.textAlign=right?"right":"left"; g.fillText(lbl, x+(right?-4:4), h-2); };
    mark(xs, c.ok, tr("Inicio"), false); mark(xe, c.air, tr("Final"), true);
    const xc=xOf(cur); if(xc>=0 && xc<=w){ g.fillStyle=c.fg; g.fillRect(xc-0.5,0,1,h); }
    if(pv){ const xp=xOf(pvPos()); if(xp>=0&&xp<=w){ g.fillStyle=c.fg; g.globalAlpha=.6; g.fillRect(xp-1,0,2,h); g.globalAlpha=1; } }
  }
  const show=()=>{ at.textContent=fmt(cur); draw(); };
  function moveCursor(s){ cur=clamp(s,0,dur); if(zoom>1 && (cur<from || cur>from+span())) setFrom(cur-span()/2); if(pv) playFrom(cur); show(); }
  /* preview: from the cursor to the end mark (to the end of the file if the cursor is past it) */
  const pvPos=()=>pv ? Math.min(pv.to, pv.from+(Audio_.now()-pv.t0)) : 0;
  function playFrom(s){
    const to = s < endOf()-0.02 ? endOf() : dur;
    const h=Audio_.preview(buf, s, to, (a.vol??1)*(a.norm||1)); if(!h) return;
    pv={ from:s, to, t0:h.t0 }; pl.textContent=tr("■ Parar"); h.onend=()=>{ if(pv && pv.t0===h.t0){ pv=null; pl.textContent=tr("▶ Desde aquí"); draw(); } };
    if(!raf) raf=requestAnimationFrame(function tick(){ raf=0; if(!pv || !box.isConnected) return; const p=pvPos(); if(zoom>1 && (p<from || p>from+span())) setFrom(p); draw(); raf=requestAnimationFrame(tick); });
  }
  function stopPreview(){ if(pv){ pv=null; Audio_.stopPreview(); } pl.textContent=tr("▶ Desde aquí"); draw(); }
  pl.onclick=()=>{ if(!buf) return; Audio_.unlock(); if(pv) stopPreview(); else playFrom(cur); };
  $("#wv-in",bar).onclick=()=>{ if(!buf) return; if(cur>=endOf()-0.01){ toast(tr("El inicio tiene que estar antes del final."), true); return; } a.trimStart=+cur.toFixed(3); onTrim(); show(); };
  $("#wv-out",bar).onclick=()=>{ if(!buf) return; if(cur<=(a.trimStart||0)+0.01){ toast(tr("El final tiene que estar después del inicio."), true); return; } a.trimEnd = cur>=dur-0.005 ? 0 : +cur.toFixed(3); onTrim(); show(); };
  const zoomTo=z=>{ const c=cur; zoom=clamp(z,1,256); scr.disabled=zoom<=1; if(zoom<=1) scr.value=0; setFrom(c-span()/2); show(); $("#wv-zo",bar).disabled=zoom<=1; };
  $("#wv-zi",bar).onclick=()=>zoomTo(zoom*2); $("#wv-zo",bar).onclick=()=>zoomTo(zoom/2);
  scr.oninput=()=>{ from=(+scr.value/1000)*Math.max(0, dur-span()); peaks=null; draw(); };
  /* pointer: near a mark drags it; anywhere else puts (and drags) the cursor */
  const xIn=e=>e.clientX-cv.getBoundingClientRect().left;
  cv.addEventListener("pointerdown", e=>{
    if(!buf) return; e.preventDefault(); cv.focus();
    const x=xIn(e), near=Math.abs(x-xOf(a.trimStart||0))<=12 ? "s" : Math.abs(x-xOf(endOf()))<=12 ? "e" : "c";
    drag={ what:near, id:e.pointerId }; try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    if(near==="c"){ cur=sOf(x); show(); }
  });
  cv.addEventListener("pointermove", e=>{
    if(!drag || e.pointerId!==drag.id) return; const s=sOf(xIn(e));
    if(drag.what==="c"){ cur=s; at.textContent=fmt(cur); draw(); return; }
    if(drag.what==="s") a.trimStart=+clamp(s, 0, endOf()-0.01).toFixed(3);
    else { const v=clamp(s, (a.trimStart||0)+0.01, dur); a.trimEnd = v>=dur-0.005 ? 0 : +v.toFixed(3); }
    cur = drag.what==="s" ? (a.trimStart||0) : endOf(); onTrim(); show();
  });
  const up=e=>{ if(drag && e.pointerId===drag.id){ if(drag.what==="c" && pv) playFrom(cur); drag=null; } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("keydown", e=>{ if(!buf) return; const st=e.shiftKey?0.1:0.01;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){ e.preventDefault(); e.stopPropagation(); moveCursor(cur+(e.key==="ArrowLeft"?-st:st)); }
    else if(e.key===" "){ e.preventDefault(); e.stopPropagation(); pl.click(); } });
  const ro=new ResizeObserver(()=>{ peaks=null; draw(); }); ro.observe(box);
  (async()=>{
    const b=await Audio_.decode(a.blobKey);
    if(!b){ note.textContent=tr("No hay audio cargado para «{1}»", a.name||a.file); return; }
    if(b.stream){ note.textContent=tr("En audios de más de 5 minutos no se puede dibujar la onda: escribe los segundos a mano."); return; }
    buf=b; dur=b.duration; note.hidden=true; bar.querySelectorAll("button").forEach(x=>x.disabled=false); $("#wv-zo",bar).disabled=true; show();
  })();
  return { redraw:()=>{ if(!drag) draw(); }, close:()=>{ ro.disconnect(); if(pv){ pv=null; Audio_.stopPreview(); } } };
}

/* ---------------------------- tile editor ---------------------------- */
function tileSheet(id){
  const ft=findTile(id); if(!ft) return;
  const {p,t}=ft, a=t.A; if(!a) return; const st=set();
  const refs=audioRefs(a.id), others=refs.length-1;
  const before=JSON.stringify(a)+t.pinned, snap0=snapS();
  openSheet((sh, close)=>{
    sh.innerHTML=`
      <div class="sh-h"><h2></h2><button class="btn" id="te-play">▶ Probar</button></div>
      <div class="sh-b">
        <div class="grp">
          <div class="row"><label for="te-name">Nombre</label></div>
          <input type="text" id="te-name">
          <div class="note" id="te-file"></div>
          <div class="note" id="te-refs"></div>
        </div>
        <div class="grp"><h3>Color</h3><div class="swatches" id="te-sw"></div></div>
        <div class="grp"><h3>Sonido</h3>
          <div class="row"><label for="te-vol">Volumen<span class="hint" id="te-volv"></span></label><div class="ctl"><input type="range" id="te-vol" min="0" max="2" step="0.01"></div></div>
          <div class="row"><label for="te-norm">Normalizar<span class="hint">Ajusta el volumen de este audio al nivel elegido en Ajustes (${st.normTarget} LUFS), sin pasar de −1 dB en los picos. En Ajustes eliges si se hace al reproducir (una ganancia, sin tocar el archivo) o creando un archivo normalizado.</span></label><div class="ctl"><span class="note" id="te-normv" data-notr></span><button class="btn" id="te-norm">Normalizar</button><button class="btn" id="te-normx">Quitar</button></div></div>
          <div class="wave" id="te-wave"><canvas tabindex="0" aria-label="Forma de onda del audio: toca para elegir un punto; ← → para afinar"></canvas><div class="wv-note">Cargando la onda…</div></div>
          <input type="range" id="wv-scroll" class="wv-scroll" min="0" max="1000" value="0" disabled aria-label="Moverse por el audio ampliado" title="Amplía con + para moverte por el audio">
          <div class="wv-bar" id="wv-bar"><button class="btn" id="wv-play" disabled>▶ Desde aquí</button><span class="wv-at" id="wv-at" data-notr>—</span><span style="flex:1"></span><button class="btn" id="wv-zo" disabled title="Alejar" aria-label="Alejar">−</button><button class="btn" id="wv-zi" disabled title="Ampliar" aria-label="Ampliar">+</button><button class="btn" id="wv-in" disabled>Marcar inicio</button><button class="btn" id="wv-out" disabled>Marcar final</button></div>
          <div class="row"><label for="te-ts">Empezar en (s)<span class="hint">«Primer golpe» busca dónde entra el ritmo, para saltarse un platillo creciente o un barrido inicial. Pruébalo con ▶: si no acierta, escribe el segundo exacto o vuelve a 0.</span></label><div class="ctl"><input type="number" id="te-ts" min="0" step="0.01"><button class="btn" id="te-hit">Primer golpe</button></div></div>
          <div class="row"><label for="te-loop">Repetir en bucle</label><div class="ctl"><input type="checkbox" id="te-loop"></div></div>
          <div class="row"><label for="te-duck">Bajar el volumen de los demás mientras suena (ducking)<span class="hint">Para acapellas y voces: si ya suena otro audio, no lo corta, sino que suena encima y lo baja (${st.duckDb} dB, se cambia en Ajustes) hasta que termina.</span></label><div class="ctl"><input type="checkbox" id="te-duck"></div></div>
          <div class="row"><label for="te-te">Terminar en (s)<span class="hint">0 = hasta el final</span></label><div class="ctl"><input type="number" id="te-te" min="0" step="0.1"></div></div>
          <div class="row"><label for="te-fi">Fundido de entrada (ms)</label><div class="ctl"><input type="number" id="te-fi" min="0" step="50"></div></div>
          <div class="row"><label for="te-fo">Fundido al parar (ms)<span class="hint">0 = el general (${st.stopFadeMs} ms)</span></label><div class="ctl"><input type="number" id="te-fo" min="0" step="50"></div></div>
        </div>
        <div class="grp"><h3>Comportamiento</h3>
          <div class="row"><label for="te-retap">Al tocarlo mientras suena</label><div class="ctl"><select id="te-retap">
            <option value="">Como en Ajustes</option><option value="stop">Parar</option><option value="restart">Volver a empezar</option><option value="ignore">No hacer nada</option><option value="overlap">Lanzar otra vez encima</option></select></div></div>
          <div class="row"><label for="te-mix">Con otros jingles<span class="hint">«Mezclar siempre» sirve para efectos o camas que no deben cortar ni ser cortados</span></label><div class="ctl"><select id="te-mix">
            <option value="">Como en Ajustes</option><option value="always">Mezclar siempre</option></select></div></div>
          <div class="row"><label for="te-key">Tecla de atajo<span class="hint">Pulsa una tecla en el recuadro</span></label><div class="ctl"><input type="text" id="te-key" style="width:90px" maxlength="1" placeholder="—"><button class="btn" id="te-keyx">Quitar</button></div></div>
        </div>
        ${others ? `<div class="grp"><h3>Esta casilla</h3>
          <div class="row"><span class="lb">Ajustes propios para esta casilla<span class="hint">Crea en la Fonoteca un audio independiente con el mismo archivo, solo para esta casilla: a partir de ahí, cambiar sus ajustes no afecta a las demás casillas.</span></span><div class="ctl"><button class="btn" id="te-dup">Duplicar como audio independiente</button></div></div>
        </div>` : ""}
      </div>
      <div class="sh-f">
        <button class="btn danger" id="te-del">Eliminar de Jinglera…</button>
        <button class="btn" id="te-pan">Paneles…</button><button class="btn" id="te-lib">Quitar del panel</button>
        <button class="btn" id="te-rep">Cambiar audio…</button>
        <span style="flex:1"></span>
        <button class="btn pri" id="te-ok">Hecho</button>
      </div>`;
    $("h2",sh).textContent = a.name||a.file; $("h2",sh).setAttribute("data-notr","");
    $("#te-name",sh).value=a.name;
    $("#te-file",sh).textContent = "Archivo: "+(a.file||"—")+(a.duration?" · "+fmtTime(a.duration):"")+(a.size?" · "+(a.size/1048576).toFixed(2)+" MB":"");
    $("#te-refs",sh).textContent = others ? tr("Este audio está en {1} casillas: lo que cambies aquí cambia en todas.", refs.length) : tr("Lo que cambies aquí es del audio: si lo pones en otras casillas, irá igual.");
    const changed=()=>{ refreshAudio(a); render(); };
    const sw=$("#te-sw",sh);
    const auto=document.createElement("button"); auto.className="sw"+(!a.color?" on":""); auto.title="Automático"; auto.style.background="conic-gradient("+COLORS.slice(0,8).join(",")+")"; auto.dataset.c=""; sw.appendChild(auto);
    COLORS.forEach(c=>{ const b=document.createElement("button"); b.className="sw"+(a.color===c?" on":""); b.style.background=c; b.dataset.c=c; b.title=c; sw.appendChild(b); });
    const custom=document.createElement("input"); custom.type="color"; custom.value=a.color||"#1864ab"; custom.title="Otro color"; custom.style.cssText="width:30px;height:30px;border:0;padding:0;background:none"; sw.appendChild(custom);
    sw.addEventListener("click", e=>{ const b=e.target.closest(".sw"); if(!b) return; a.color=b.dataset.c; sw.querySelectorAll(".sw").forEach(x=>x.classList.toggle("on",x===b)); render(); });
    custom.addEventListener("input", ()=>{ a.color=custom.value; sw.querySelectorAll(".sw").forEach(x=>x.classList.remove("on")); render(); why(); });
    const whyEl=document.createElement("div"); whyEl.id="te-why"; whyEl.className="note"; whyEl.style.cssText="margin-top:4px;font-size:12px"; sw.after(whyEl);
    const why=()=>{ const r=!a.color && ruleFor(a); whyEl.textContent = r ? tr("Automático: «{1}» (Ajustes → Pantalla y paneles → Colores automáticos).", ruleLabel(r)) : ""; };
    sw.addEventListener("click", ()=>setTimeout(why,0)); why();
    const vol=$("#te-vol",sh), volv=$("#te-volv",sh);
    const showVol=()=>{ const v=+vol.value; volv.textContent = v<=0.0001 ? "silencio" : (20*Math.log10(v)>=0?"+":"")+(20*Math.log10(v)).toFixed(1)+" dB"; };
    vol.value=a.vol; showVol(); vol.oninput=()=>{ a.vol=+vol.value; showVol(); };
    const num=(sel,key)=>{ const i=$(sel,sh); i.value=a[key]||0; i.oninput=()=>{ a[key]=Math.max(0,+i.value||0); refreshAudio(a); }; };
    num("#te-fi","fadeIn"); num("#te-fo","fadeOut"); num("#te-ts","trimStart"); num("#te-te","trimEnd");
    const wave=waveEditor(sh, a, ()=>{ $("#te-ts",sh).value=a.trimStart||0; $("#te-te",sh).value=a.trimEnd||0; refreshAudio(a); });
    $("#te-ts",sh).addEventListener("input", ()=>wave.redraw()); $("#te-te",sh).addEventListener("input", ()=>wave.redraw());
    const lp=$("#te-loop",sh); lp.checked=!!a.loop; lp.onchange=()=>{ a.loop=lp.checked; };
    const rt=$("#te-retap",sh); rt.value=a.retap||""; rt.onchange=()=>a.retap=rt.value;
    const mx=$("#te-mix",sh); mx.value=a.mix||""; mx.onchange=()=>a.mix=mx.value;
    const dk=$("#te-duck",sh); dk.checked=!!a.duck; dk.onchange=()=>{ a.duck=dk.checked; };
    const nv=$("#te-normv",sh), showNorm=()=>{ nv.textContent = a.norm ? fmtDb(a.norm) : a.nf ? tr("Archivo a {1} LUFS", a.nf) : tr("No"); $("#te-normx",sh).disabled=!a.norm; };
    showNorm();
    $("#te-norm",sh).onclick=async()=>{
      if(st.normMode==="file"){
        if(!await confirmDlg(tr("Normalizar el archivo"), tr("Se crea una copia de cada audio normalizada a {1} LUFS y las casillas pasan a usarla. Los originales se sustituyen (en Google Drive van a la papelera durante 30 días). Esto no se puede deshacer con Deshacer.", st.normTarget), "Normalizar", "Cancelar")) return;
        close(); await normalizeKeys([a.id]); return; }
      const b=await Audio_.decode(a.blobKey); if(!b){ toast("No hay audio cargado para «"+(a.name||a.file)+"»", true); return; } if(b.stream){ toast(tr("Los audios de más de 5 minutos no se pueden normalizar."), true); return; }
      a.norm=+normGainFor(measureLoudness(b)).toFixed(4); showNorm(); toast(tr("Normalizado: {1}", fmtDb(a.norm))); };
    $("#te-normx",sh).onclick=()=>{ a.norm=0; showNorm(); };
    $("#te-hit",sh).onclick=async()=>{ const b=await Audio_.decode(a.blobKey); if(!b){ toast("No hay audio cargado para «"+(a.name||a.file)+"»", true); return; } if(b.stream){ toast(tr("En audios de más de 5 minutos, escribe el segundo a mano."), true); return; }
      const at=firstHitAt(b); if(at==null){ toast(tr("No he encontrado un golpe claro al principio. Escribe el segundo a mano."), true); return; }
      const before=a.trimStart||0; a.trimStart=+at.toFixed(3); $("#te-ts",sh).value=a.trimStart; refreshAudio(a); wave.redraw();
      toast(tr("Empieza ahora en {1} s (antes, {2} s). Pruébalo con ▶.", a.trimStart.toFixed(2), (+before).toFixed(2))); };
    const ky=$("#te-key",sh); ky.value=a.hotkey||"";
    ky.addEventListener("keydown", e=>{ e.preventDefault(); e.stopPropagation(); if(e.key==="Escape"||e.key==="Tab") return; if(e.key.length===1){ a.hotkey=e.key.toLowerCase(); ky.value=a.hotkey;
      for(const o of S.audios) if(o!==a && o.hotkey===a.hotkey){ o.hotkey=""; toast("La tecla «"+a.hotkey+"» se ha quitado de «"+(o.name||o.file)+"»"); } } });
    $("#te-keyx",sh).onclick=()=>{ a.hotkey=""; ky.value=""; };
    $("#te-name",sh).oninput=e=>{ a.name=e.target.value; $("h2",sh).textContent=a.name||a.file; };
    $("#te-play",sh).onclick=()=>{ Audio_.unlock(); Audio_.play(t); };
    $("#te-ok",sh).onclick=close;
    $("#te-del",sh).onclick=async()=>{ close(); if(await confirmDeleteAudios([a.id])) deleteFromLibrary(a.id); };
    $("#te-pan",sh).onclick=()=>{ close(); panelsDlg([a.id]); };
    $("#te-lib",sh).onclick=()=>{ close(); tileToLibrary(t.id); };
    $("#te-rep",sh).onclick=async()=>{ const fs=await pickFiles(false, tr("Elegir el audio que sustituye a «{1}»", a.name||a.file)); if(fs[0]){ close(); replaceAudio(p,t,fs[0]); } };
    const dup=$("#te-dup",sh); if(dup) dup.onclick=()=>{ sh._onClose=null; wave.close(); close(); if(JSON.stringify(a)+t.pinned!==before) checkpoint("Ajustes de «"+(a.name||a.file)+"»", snap0); duplicateAudio(t.id); setTimeout(()=>tileSheet(t.id), 50); };
    sh._onClose=()=>{ wave.close(); if(JSON.stringify(a)+t.pinned!==before){ checkpoint("Ajustes de «"+(a.name||a.file)+"»", snap0); touch(); changed(); } };
    infoize(sh);
  });
}

/* ------------------------------ account ------------------------------ */
function accountText(){
  if(!provider || provider.kind==="local") return "Ninguna cuenta: los datos están solo en este navegador";
  if(provider.kind==="folder") return "Carpeta «"+provider.root.name+"» de este ordenador";
  if(provider.web) return tr("Google Drive de {1} (carpeta {2})", GD.email || "—", ROOT_NAME);
  return "Google Drive";
}
async function disconnectAccount(){
  const what=accountText();
  if(!await confirmDlg("Desconectar", "La app dejará de usar: "+what+". Tus archivos en Drive o en la carpeta no se tocan.", "Desconectar", "Cancelar")) return;
  const wipe = await confirmDlg("¿Borrar también los datos de este navegador?", "Si vas a usar otra cuenta, conviene borrar la disposición y los audios guardados en este navegador para no mezclarlos. Si los conservas, seguirán sonando sin conexión.", "Borrar", "Conservar");
  if(provider && provider.web) GD.signOut();
  DEV.driveRootId=""; DEV.appCopySig=""; DEV.gStore=false; DEV.gRootId=""; DEV.source="local"; DEV.pending=false; persistDev();
  S._origin="local";
  try{ await IDB.del("kv","folder"); await IDB.del("kv","bundleFile"); }catch(e){}
  provider=LocalProvider; clearHistory(); dirty=false;
  try{ localStorage.setItem("jinglera-disconnected","1"); }catch(e){}
  if(wipe){ await IDB.wipe(); location.reload(); return; }
  persistLocal(); UI.banner(null); setStatus("ok", LocalProvider.label);
  toast("Desconectado");
}

/* --------------------------- sync --------------------------- */
async function backupsSheet(){
  const list = await backupIndex();
  const haveKeys = new Set((await IDB.keys("blobs"))||[]);
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Historial de tus shows</h2></div>
      <div class="sh-b">
        <p class="note" style="font-size:14px;margin:0">Jinglera guarda sola cómo estaban tus shows y la Fonoteca antes de cada cambio importante (no son versiones de la app). Si algo sale mal, elige el momento y pulsa «Recuperar»: lo de ahora también se guarda, y se puede deshacer.</p>
        <div id="bk-list" style="display:flex;flex-direction:column;gap:8px"></div>
      </div>
      <div class="sh-f"><button class="btn" id="bk-open">Abrir una copia (.zip)…</button><span style="flex:1"></span><button class="btn pri" id="bk-x">Cerrar</button></div>`;
    $("#bk-open",sh).onclick=()=>{ close(); openCopyFile(); };
    const box=$("#bk-list",sh);
    if(!list.length){ box.innerHTML='<div class="note">Todavía no hay nada en el historial.</div>'; }
    list.forEach((b,i)=>{
      const n=b.tiles||0;
      const r=document.createElement("div"); r.className="bk-row";
      r.innerHTML='<div class="t"><b></b><span></span></div><button class="btn">Recuperar</button>';
      r.querySelector("b").textContent=new Date(b.at).toLocaleString(LANG);
      r.querySelector("span").textContent=tr(b.reason)+" · "+tr("{1} panel(es), {2} jingle(s)", b.pages||0, n);
      r.querySelector("button").onclick=async()=>{
        if(!await confirmDlg(tr("Recuperar esta versión"), tr("Tus shows y la Fonoteca vuelven a como estaban entonces. Lo de ahora también se guarda y se puede deshacer."),tr("Recuperar"),tr("Cancelar"))) return;
        const saved=await IDB.get("kv", b.key); if(!saved){ toast(tr("Esta versión ya no está en este dispositivo."), true); return; }
        await backupLocal("Antes de recuperar una versión"); checkpoint(tr("Recuperar del historial"));
        const keep={ _origin:S._origin };
        S = Object.assign(normalizeState(saved), keep, { updatedAt:Date.now() });
        for(const p of S.pages) for(const t of p.tiles) t._st=S;
        if(!(provider && provider.scan)) for(const a of S.audios) a.missing = !!a.blobKey && !haveKeys.has(a.blobKey);
        cur=clamp(cur,0,PV().length-1); persistLocal(); applySettings(); render(); close();
        const w=document.getElementById("welcome"); if(w) w.remove();
        if(provider && provider.scan) syncNow({ direction:"push", toast:true }); else { touch(); toast(tr("Versión recuperada"), false, { label:"Deshacer", fn:undo }); }
      };
      box.appendChild(r);
    });
    $("#bk-x",sh).onclick=close;
    infoize(sh);
  });
}

/* ------------------------- status chip menu ------------------------ */
/* ---------------------- «Almacenamiento y sesión»: where everything is saved and the Google session ---------------------- */
function whereNow(){
  const k = provider ? (provider.web ? "gdrive" : provider.kind) : "local";
  if(k==="gdrive") return { k, title: GD.signedIn ? tr("Google Drive · {1}", GD.email||"—") : tr("Google Drive (sin conectar)"),
    hint: GD.signedIn ? tr("Se guarda solo en Mi unidad › {1} y se mantiene al día en todos los dispositivos donde conectes.", (DEV.gPath||"")+ROOT_NAME)+(DEV.srv ? " "+tr("Sesión guardada en este dispositivo: no tendrás que volver a conectar.") : "") : (DEV.srvEnd && DEV.srvEnd.at ? srvEndText()+" " : "")+tr("Tus jingles suenan desde este dispositivo. Conecta para guardar y traer los cambios.") };
  if(k==="folder") return { k, title: tr("Carpeta «{1}»", provider.root ? provider.root.name : ""), hint: tr("Se guarda sola en esa carpeta de este ordenador: los audios en su subcarpeta Fonoteca y jinglera.json con los paneles y los ajustes. Son archivos que puedes ver y copiar, y no se pierden si se borran los datos del navegador.") };
  return { k:"local", title: tr("En este navegador"), hint: GDRIVE_OK ? tr("Se guarda dentro del navegador, sin archivos a la vista. Conecta Google Drive para tenerlo también en tus otros dispositivos y no perderlo si se borran los datos del navegador.") : tr("Se guarda dentro del navegador, sin archivos a la vista. Usa las copias de seguridad para no perderlo si se borran los datos del navegador.") };
}
function dataSheet(){
  openSheet((sh, close)=>{
    const w = whereNow();
    const opts = [ GDRIVE_OK ? ["gdrive","Google Drive"] : null,
      HAS_FSA && !IN_FRAME ? ["folder","Una carpeta de este ordenador"] : null, ["local","En este navegador"] ].filter(Boolean);
    sh.innerHTML=`<div class="sh-h"><h2>Almacenamiento y sesión</h2></div>
      <div class="sh-b">
        <div class="grp"><h3>Dónde se guardan</h3>
          <div class="where"><i class="${w.k==="local"?"":status.state==="err"?"err":"ok"}"></i><div><b data-notr></b><span></span></div></div>
          <div class="row"><span class="lb"></span><div class="ctl" id="dd-acts"></div></div>
          <div class="row"><label for="dd-src">Guardar en<span class="hint">Google Drive: al día en todos los dispositivos donde conectes. Una carpeta de este ordenador: archivos normales que puedes ver y copiar; si la carpeta está dentro de OneDrive o Dropbox, estos la copian también en la nube. En este navegador: se guarda dentro del navegador, sin archivos a la vista, y se pierde si se borran sus datos. Al cambiar, tus shows y audios se llevan al nuevo sitio y no se borra nada del anterior.</span></label><div class="ctl"><select id="dd-src">${opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></div></div>
        </div>
      </div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="dd-x">Cerrar</button></div>`;
    $(".where b",sh).textContent=w.title; $(".where span",sh).textContent=w.hint;
    const acts=$("#dd-acts",sh); const btn=(label, fn, pri)=>{ const b=document.createElement("button"); b.className="btn"+(pri?" pri":""); b.textContent=label; b.onclick=fn; acts.appendChild(b); };
    if(w.k==="gdrive" && !GD.signedIn) btn("Conectar", ()=>{ close(); connectGoogle(); }, true);
    if(w.k==="local" && GDRIVE_OK) btn("Conectar con Google Drive", ()=>{ close(); connectGoogle(); }, true);
    if(w.k==="gdrive" && provider.rootId) btn("Ver la carpeta en Drive ↗", ()=>openDriveFolder(provider.rootId));
    if(w.k==="gdrive" && GD.signedIn) btn("Cambiar de ubicación…", ()=>{ close(); locationSheet(); });
    if(w.k==="gdrive" && GD.signedIn) btn("Cerrar sesión", async()=>{ close(); GD.signOut(); DEV.gStore=false; DEV.source="local"; persistDev(); await connectSource(true); toast("Sesión cerrada. Tus jingles siguen en este dispositivo y en tu Drive."); });
    if(w.k==="gdrive" && GD.signedIn) btn("Cerrar sesión en todos los dispositivos", ()=>{ close(); signOutEverywhere(); });
    if(w.k==="folder") btn("Cambiar de carpeta…", ()=>{ close(); chooseFolder(); });
    if(!acts.children.length) acts.parentElement.remove();
    const src=$("#dd-src",sh); src.value=w.k;
    src.onchange=async()=>{
      const v=src.value; close();
      await backupLocal("Antes de cambiar dónde se guarda");
      if(v==="gdrive"){ DEV.source="auto"; persistDev(); return connectGoogle(); }
      if(v==="folder"){ return chooseFolder(); }
      DEV.source="local"; DEV.gStore=false; DEV.mode="local"; persistDev(); await connectSource(true);
      toast(tr("Ahora se guarda solo en este dispositivo. Lo que había en {1} sigue allí.", w.title));
    };
    $("#dd-x",sh).onclick=close;
    infoize(sh);
  });
}

/* «Cerrar sesión en todos los dispositivos»: for a lost phone, a shared computer or a borrowed one where Jinglera was left
   open. What each device had already saved stays in its browser (it keeps playing offline): only its access to Drive ends */
async function signOutEverywhere(){
  if(!await confirmDlg("¿Cerrar sesión en todos los dispositivos?", "Jinglera dejará de entrar en tu Google Drive en todos los dispositivos donde lo usas, también en este. Desde ellos nadie podrá ver ni cambiar tu carpeta Jinglera hasta que alguien vuelva a conectar con tu cuenta de Google, que pedirá permiso de nuevo. Lo que cada dispositivo ya tenía guardado sigue en su navegador. Si dejaste abierta tu cuenta de Google en un dispositivo ajeno, ciérrala también desde tu cuenta de Google.", "Cerrar en todos", "Cancelar")) return;
  toast("Cerrando la sesión en todos los dispositivos…");
  if(!await GD.signOutAll()) return toast("No se pudo cerrar la sesión en todos los dispositivos. Comprueba la conexión y vuelve a intentarlo.");
  DEV.gStore=false; DEV.source="local"; persistDev(); await connectSource(true);
  toast("Sesión cerrada en todos los dispositivos. Tus jingles siguen en tu Drive.");
}

/* ---------------------- generic long press ---------------------- */
function longPress(el, onLong, onTap){
  let tm=null, x0=0, y0=0, fired=false, down=false;
  // right click = long press; a touch long press also sends «contextmenu» on some phones: ignored there (the timer handles it)
  el.addEventListener("contextmenu", e=>{ e.preventDefault(); if(down || fired || (e.pointerType && e.pointerType!=="mouse")) return; onLong(); });
  el.addEventListener("pointerdown", e=>{ if(e.pointerType==="mouse" && e.button!==0){ fired=false; return; } down=true; fired=false; x0=e.clientX; y0=e.clientY;
    tm=setTimeout(()=>{ fired=true; try{ navigator.vibrate && navigator.vibrate(12); }catch(_){} onLong(); }, set().longPressMs); });
  el.addEventListener("pointermove", e=>{ if(down && Math.hypot(e.clientX-x0,e.clientY-y0)>10){ clearTimeout(tm); down=false; } });
  const end=()=>{ clearTimeout(tm); down=false; };
  el.addEventListener("pointerup", e=>{ const wasDown=down; end(); if(wasDown && !fired && onTap) onTap(); });
  el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
  el.addEventListener("keydown", e=>{ if(e.key==="Enter"||e.key===" "||e.key==="ContextMenu"){ e.preventDefault(); onLong(); } });
}
function popMenu(anchor, title, items, titleIsData){
  const scrim=document.createElement("div"); scrim.className="menuscrim";
  const m=document.createElement("div"); m.className="menu"; m.setAttribute("role","menu");
  if(title){ const h=document.createElement("div"); h.className="mh"; h.textContent=title; if(titleIsData) h.setAttribute("data-notr",""); m.appendChild(h); }
  const close=()=>{ scrim.remove(); m.remove(); document.removeEventListener("keydown", onKey, true); };
  const onKey=e=>{ if(e.key==="Escape"){ e.stopPropagation(); close(); } };
  scrim._close=close;
  const steppers=[];
  for(const it of items){
    if(it==="-"){ m.appendChild(document.createElement("hr")); continue; }
    if(it.stepper){
      const row=document.createElement("div"); row.className="stp";
      row.innerHTML='<span class="l"></span><button aria-label="Menos">−</button><b></b><button aria-label="Más">+</button>';
      row.querySelector(".l").textContent=it.label;
      const val=row.querySelector("b"); const upd=()=>{ val.textContent=it.get(); }; upd(); steppers.push(upd);
      const [minus,plus]=row.querySelectorAll("button");
      minus.onclick=()=>{ it.inc(-1); steppers.forEach(f=>f()); };
      plus.onclick=()=>{ it.inc(1); steppers.forEach(f=>f()); };
      m.appendChild(row); continue;
    }
    const b=document.createElement("button"); b.textContent=it.label+(it.sub?" ›":""); b.setAttribute("role","menuitem"); if(it.danger) b.className="danger"; if(it.recent){ b.className="recent"; b.setAttribute("data-notr",""); b.title=tr("Abrir este show reciente"); }
    if(it.icon && ICON[it.icon]) b.insertAdjacentHTML("afterbegin", ICON[it.icon]); if(it.disabled) b.disabled=true;
    if(it.sub) b.className="sub"; if(it.nofs) b.setAttribute("data-nofs",""); if(it.dot) b.classList.add("ndot");
    b.onclick=()=>{ close(); if(it.sub) popMenu(anchor, it.label, [{ label:"‹ "+tr("Atrás"), run:()=>popMenu(anchor, title, items, titleIsData) }, "-", ...it.sub]); else it.run(); }; m.appendChild(b);
  }
  // the menu opens when the long press is released: ignore that first pointerup
  scrim.addEventListener("pointerdown", e=>{
    close();
    // a tap on the button that opened the menu closes it: swallow the click that follows, or it would open the menu again
    if(anchor instanceof Element && anchor.contains(document.elementFromPoint(e.clientX, e.clientY))){
      const eat=ev=>{ ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener("click", eat, { capture:true, once:true }); setTimeout(()=>document.removeEventListener("click", eat, true), 600);
    }
  });
  document.body.append(scrim, m);
  const r=anchor.getBoundingClientRect(), mr=m.getBoundingClientRect();
  let left=clamp(r.left+r.width/2-mr.width/2, 12, innerWidth-mr.width-12);
  let top = r.bottom+6+mr.height < innerHeight ? r.bottom+6 : Math.max(12, r.top-6-mr.height);
  m.style.left=left+"px"; m.style.top=top+"px";
  document.addEventListener("keydown", onKey, true);
  setTimeout(()=>{ const f=m.querySelector("button:not(:disabled)"); f && f.focus(); },30);
}
/* Phones (and a narrow bar): the volume slider does not fit next to the speaker, so the speaker opens a small window with
   the general volume and the mute button. Same layers as a menu, so a tap outside, Esc or the back button close it */
function volPop(anchor){
  const scrim=document.createElement("div"); scrim.className="menuscrim";
  const m=document.createElement("div"); m.className="menu volpop"; m.setAttribute("role","dialog"); m.setAttribute("aria-label", tr("Volumen general"));
  m.innerHTML=`<div class="mh">${esc(tr("Volumen general"))}</div><div class="vp-row"><input type="range" min="0" max="1.5" step="0.01" aria-label="${esc(tr("Volumen general"))}"><b data-notr></b></div><button class="vp-mute"></button>`;
  const r=$("input",m), v=$("b",m), mb=$(".vp-mute",m), main=$("#mvol");
  const upd=()=>{ v.textContent=Math.round(set().masterVol*100)+" %"; mb.innerHTML=(muted?ICON.vol:ICON.mute)+"<span>"+esc(muted ? tr("Volver a oír") : tr("Silenciar todo"))+"</span>"; mb.classList.toggle("on", muted); };
  r.value=set().masterVol; upd();
  r.oninput=()=>{ set().masterVol=+r.value; if(main) main.value=r.value; if(muted) setMuted(false); else Audio_.setMaster(masterLevel()); upd(); };
  r.onchange=()=>touch({ keepShowDate:true });
  mb.onclick=()=>{ setMuted(!muted); upd(); };
  const close=()=>{ scrim.remove(); m.remove(); document.removeEventListener("keydown", onKey, true); };
  const onKey=e=>{ if(e.key==="Escape"){ e.stopPropagation(); close(); } };
  scrim._close=close;
  // closes on the click, not on pointerdown: otherwise the scrim was gone before the click, which then landed on the speaker
  // under it and opened the window again (only a long press closed it)
  scrim.addEventListener("click", e=>{ e.stopPropagation(); close(); });
  document.body.append(scrim, m);
  const a=anchor.getBoundingClientRect(), mr=m.getBoundingClientRect();
  m.style.left=clamp(a.left+a.width/2-mr.width/2, 12, innerWidth-mr.width-12)+"px";
  m.style.top=(a.bottom+6+mr.height < innerHeight ? a.bottom+6 : Math.max(12, a.top-6-mr.height))+"px";
  document.addEventListener("keydown", onKey, true);
  setTimeout(()=>r.focus(),30);
}
function pageCtx(p, anchor){
  const V=PV(), i=V.indexOf(p);
  popMenu(anchor, p.name, [
    { stepper:true, label:"Filas", get:()=>gridOf(p).rows, inc:d=>resizeGrid(p, gridOf(p).rows+d, gridOf(p).cols) },
    { stepper:true, label:"Columnas", get:()=>gridOf(p).cols, inc:d=>resizeGrid(p, gridOf(p).rows, gridOf(p).cols+d) },
    { label:"Aplicar este tamaño a todos los paneles", run:()=>{ const g=gridOf(p); applyGridAll(g.rows, g.cols); } },
    "-",
    { label:"Cambiar nombre", run: async()=>{ const n=await promptDlg("Nombre del panel", p.name); if(n!=null) renamePage(p, n); } },
    { label:"Añadir audios…", run: async()=>{ const fs=await pickFiles(true); if(fs.length) addFiles(p, fs); } },
    { label:"Cuadrícula y más opciones…", run: ()=>pageMenu(p) },
    "-",
    { label:"Mover panel a la izquierda", disabled:i===0, run: ()=>movePage(p,-1) },
    { label:"Mover panel a la derecha", disabled:i===V.length-1, run: ()=>movePage(p,1) },
    { label:"Nuevo panel", run: async()=>{ addPage(); } },
    "-",
    { label:"Eliminar panel…", danger:true, run: ()=>deletePage(p) }
  ], true);
}
/* Edit mode (the pencil, top right): nothing sounds; dragging a tile moves it at once; a tap marks tiles for the actions
   of the orange bar (options, move to another panel, remove); holding a tile still, a double click or a right click open its
   options; handles and pinching change rows and columns. Not remembered: the app always opens ready to play. */
let arranging=false;
function setEditMode(on){
  arranging=!!on; document.body.classList.toggle("arranging", arranging);
  const b=$("#editbtn"); if(b){ b.classList.toggle("on", arranging); b.setAttribute("aria-pressed", arranging ? "true" : "false"); b.title = arranging ? tr("Terminar de editar") : tr("Modo edición: mover, marcar y quitar casillas, cambiar filas y columnas"); }
  EditSel.clear(); render(); updateUndoBtn(); EditSel.fit();
}
const EditSel = (() => {
  const sel=new Set();
  const live=()=>{ for(const id of [...sel]) if(!findTile(id)) sel.delete(id); return [...sel]; };
  function mark(){
    const ids=live();
    document.querySelectorAll(".tile.sel").forEach(t=>{ if(!sel.has(t.dataset.id)) t.classList.remove("sel"); });
    for(const id of ids){ const t=document.querySelector(`.tile[data-id="${CSS.escape(id)}"]`); if(t) t.classList.add("sel"); }
    const tx=$("#eb-t"); if(!tx) return;
    tx.textContent = ids.length ? tr("{1} marcada(s)", ids.length) : tr("Editando: arrastra para mover, toca para marcar");
    $("#eb-opt").disabled = ids.length!==1; $("#eb-mv").disabled = !ids.length || PV().length<2; $("#eb-rm").disabled = !ids.length;
    const pinned=ids.length && ids.every(id=>findTile(id).t.pinned), pb=$("#eb-pin");
    pb.disabled=!ids.length; pb.textContent = pinned ? tr("Soltar") : tr("Fijar"); pb.classList.toggle("on", !!pinned);
    pb.title = pinned ? tr("Dejar de fijar las casillas marcadas") : tr("Fijar las casillas marcadas: no se desplazan cuando se mueven las demás");
    fit();
  }
  function toggle(id){ if(sel.has(id)) sel.delete(id); else sel.add(id); mark(); }
  function only(id){ sel.clear(); sel.add(id); mark(); }
  function clear(){ sel.clear(); mark(); }
  function removeAll(){
    const ids=live(); if(!ids.length) return;
    const snap=snapS(), names=[];
    for(const id of ids){ const ft=findTile(id); if(!ft) continue; names.push(ft.t.name||ft.t.file); Audio_.stopTile(ft.t.id, 30); commitOp({ page:ft.p, tile:ft.t, idx:ft.t.pos }, null); }
    checkpoint(tr("Quitar {1} casilla(s) del panel", names.length), snap); sel.clear(); touch(); render();
    toast(names.length===1 ? tr("«{1}» quitado del panel; sigue en la Fonoteca", names[0]) : tr("{1} casillas quitadas del panel; siguen en la Fonoteca", names.length), false, { label:"Deshacer", fn:undo });
  }
  function moveTo(to){
    const ids=live().filter(id=>{ const f=findTile(id); return f && f.p!==to; }); if(!ids.length) return;
    const snap=snapS(); let n=0;
    for(const id of ids){ const ft=findTile(id); let fp=freePos(to); if(fp<0){ ensureRoom(to); fp=freePos(to); } if(fp<0) break;
      if(commitOp({ page:ft.p, tile:ft.t, idx:ft.t.pos }, { mode:"move", page:to, pos:fp })) n++; }
    if(!n){ toast(tr("El panel «{1}» está lleno", to.name), true); return; }
    checkpoint(tr("Mover {1} casilla(s) a «{2}»", n, to.name), snap); sel.clear(); touch(); render();
    toast(n<ids.length ? tr("{1} de {2} casillas movidas a «{3}»: no caben más", n, ids.length, to.name) : tr("{1} casilla(s) movidas a «{2}»", n, to.name), n<ids.length, { label:"Deshacer", fn:undo });
  }
  function pin(){
    const ids=live(); if(!ids.length) return;
    const on=!ids.every(id=>findTile(id).t.pinned);
    checkpoint(on ? tr("Fijar {1} casilla(s)", ids.length) : tr("Dejar de fijar {1} casilla(s)", ids.length));
    for(const id of ids) findTile(id).t.pinned=on;
    touch(); render(); toast(on ? tr("{1} casilla(s) fijadas: no se desplazan cuando se mueven las demás", ids.length) : tr("{1} casilla(s) ya no están fijadas", ids.length));
  }
  /* A marked tile dragged with others marked: they all go. On a panel's name or «Quitar del panel», like the bar's buttons;
     on the board, the dragged one where it is dropped and the others right after it, in their order */
  function dropGroup(id, target){
    const ids=live(); if(!ids.includes(id) || ids.length<2) return false;
    const ft=findTile(id); if(!ft) return true;
    const snap=snapS(), to=PV()[cur];
    if(!commitOp({ page:ft.p, tile:ft.t, idx:ft.t.pos }, { mode:target.mode, page:to, pos:target.pos })) return true;
    const PVs=PV(), rank=x=>{ const f=findTile(x); return PVs.indexOf(f.p)*1e4+f.t.pos; };
    const rest=ids.filter(x=>x!==id).sort((a,b)=>rank(a)-rank(b));
    let prev=ft.t, n=1;
    for(const x of rest){ const f=findTile(x); if(!f) continue;
      const slot=prev.pos+1, T=tileAt(to, slot);
      if(T===f.t){ prev=f.t; n++; continue; }
      if(!T && slot<capOf(to)){ f.p.tiles=f.p.tiles.filter(t=>t!==f.t); if(!to.tiles.includes(f.t)) to.tiles.push(f.t); f.t.pos=slot; prev=f.t; n++; continue; }   // free slot: straight there
      if(commitOp({ page:f.p, tile:f.t, idx:f.t.pos }, { mode:"insert", page:to, pos:slot })){ prev=f.t; n++; } }   // taken: inserted before what is there
    checkpoint(tr("Mover {1} casillas", n), snap); touch(); render();
    return true;
  }
  const has=id=>sel.has(id) && sel.size>1;
  /* the bar is one line: the actions that do not fit go into its ⋮, last ones first */
  const OVER=["eb-all","eb-rm","eb-pin","eb-opt","eb-lib","eb-redo"];
  function fit(){
    const bar=$("#editbar"); if(!bar || !arranging) return;
    const more=$("#eb-more"), lib=$("#eb-lib");
    lib.dataset.off = $("#topbtns") && $("#topbtns").parentNode===$(".bottom") ? "1" : "";   // the Fonoteca button is already in the bottom bar
    for(const id of OVER) $("#"+id).hidden = id==="eb-lib" && !!lib.dataset.off;
    more.hidden=true;
    const t=$("#eb-t"), tooTight=()=>bar.scrollWidth>bar.clientWidth+1 || t.clientWidth<70;
    if(!tooTight()) return;
    more.hidden=false;
    for(const id of OVER){ const b=$("#"+id); if(b.hidden) continue; b.hidden=true; if(!tooTight()) break; }
  }
  function moreMenu(){
    const items=OVER.slice().reverse().map(id=>$("#"+id)).filter(b=>b.hidden && !(b.id==="eb-lib" && b.dataset.off))
      .map(b=>({ label:b.getAttribute("aria-label")||b.textContent, disabled:b.disabled, run:()=>b.click() }));
    popMenu($("#eb-more"), "", items);
  }
  function bind(){
    $("#eb-ok").onclick=()=>setEditMode(false);
    $("#eb-undo").onclick=()=>undo(); $("#eb-redo").onclick=()=>redo();
    $("#eb-lib").onclick=()=>{ if(document.getElementById("libdock")) closeDock(); else librarySheet(); };
    $("#eb-more").onclick=moreMenu;
    $("#eb-pin").onclick=pin;
    $("#eb-opt").onclick=()=>{ const ids=live(); if(ids.length===1) tileSheet(ids[0]); };
    $("#eb-rm").onclick=removeAll;
    $("#eb-all").onclick=()=>{ const p=PV()[cur]; if(p) for(const t of p.tiles) if(t.id) sel.add(t.id); mark(); };
    $("#eb-mv").onclick=()=>{ const here=PV()[cur]; popMenu($("#eb-mv"), tr("Mover a"), PV().filter(p=>p!==here).map(p=>({ label:p.name, run:()=>moveTo(p) }))); };
    mark();
  }
  return { bind, mark, fit, toggle, only, clear, has, ids:live, removeAll, moveTo, dropGroup };
})();
/* An anchor for popMenu at the mouse pointer (right click on the board) */
function pointAnchor(e){ const x=e.clientX, y=e.clientY; return { getBoundingClientRect:()=>({ left:x, right:x, top:y, bottom:y, width:0, height:0 }) }; }

/* ----------------------------- page menu ----------------------------- */
function pageMenu(p){
  const V=PV(), i=V.indexOf(p);
  openSheet((sh, close)=>{
    sh.innerHTML=`
      <div class="sh-h"><h2></h2></div>
      <div class="sh-b">
        <div class="grp"><label for="pm-name">Nombre</label><input type="text" id="pm-name"></div>
        <div class="grp"><h3>Cuadrícula de este panel</h3>
          <div class="row"><label for="pm-own">Tamaño propio<span class="hint">Si no, usa el general (${set().rows}×${set().cols})</span></label><div class="ctl"><input type="checkbox" id="pm-own"></div></div>
          <div class="row"><label for="pm-rows">Filas</label><div class="ctl"><input type="number" id="pm-rows" min="1" max="20"></div></div>
          <div class="row"><label for="pm-cols">Columnas</label><div class="ctl"><input type="number" id="pm-cols" min="1" max="20"></div></div>
        </div>
        <div class="grp"><h3>Añadir audios</h3>
          <div class="row"><span class="lb">Elige uno o varios archivos para los huecos libres<span class="hint">También puedes arrastrarlos desde el Explorador sobre la cuadrícula o sobre una casilla</span></span><div class="ctl"><button class="btn" id="pm-add">Elegir archivos…</button>${GDRIVE_OK ? '<button class="btn" id="pm-gd">Desde Google Drive…</button>' : ''}</div></div>
        </div>
        <div class="grp"><h3>Orden</h3>
          <div class="row"><span class="lb">Posición ${i+1} de ${V.length}</span><div class="ctl"><button class="btn" id="pm-l">← Antes</button><button class="btn" id="pm-r">Después →</button></div></div>
        </div>
      </div>
      <div class="sh-f"><button class="btn danger" id="pm-del">Eliminar panel</button><span style="flex:1"></span><button class="btn" id="pm-new">Nuevo panel</button><button class="btn pri" id="pm-ok">Hecho</button></div>`;
    $("h2",sh).textContent=p.name; $("h2",sh).setAttribute("data-notr","");
    const nm=$("#pm-name",sh); nm.value=p.name;
    const own=$("#pm-own",sh), r=$("#pm-rows",sh), c=$("#pm-cols",sh);
    const g=gridOf(p); own.checked=!!(p.rows||p.cols); r.value=g.rows; c.value=g.cols;
    const sync=()=>{ r.disabled=c.disabled=!own.checked; };
    sync();
    const applyGrid=()=>{
      if(own.checked){ if(!resizeGrid(p, +r.value||1, +c.value||1)){ const g=gridOf(p); r.value=g.rows; c.value=g.cols; } }
      else { const s=GridEdit.begin(p); if(GridEdit.apply(s, set().rows, set().cols)){ p.rows=null; p.cols=null; touch(); render(); } else { noRoomMsg(p, set().rows, set().cols); own.checked=true; sync(); } }
    };
    own.onchange=()=>{ sync(); applyGrid(); }; r.onchange=applyGrid; c.onchange=applyGrid;
    $("#pm-add",sh).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ close(); addFiles(p, fs); } };
    const pg=$("#pm-gd",sh); if(pg) pg.onclick=async()=>{ const fs=await fromGoogleDrive(()=>close()); if(fs.length){ close(); addFiles(p, fs); } };
    $("#pm-l",sh).onclick=()=>{ if(movePage(p,-1)){ close(); pageMenu(p); } };
    $("#pm-r",sh).onclick=()=>{ if(movePage(p,1)){ close(); pageMenu(p); } };
    $("#pm-del",sh).onclick=()=>{ close(); deletePage(p); };
    $("#pm-new",sh).onclick=async()=>{ close(); addPage(); };
    $("#pm-ok",sh).onclick=close;
    infoize(sh);
    sh._onClose=()=>{ if(nm.value.trim() && nm.value.trim()!==p.name) renamePage(p, nm.value); };
  });
}

/* ------------------------------ settings ----------------------------- */
function settingsSheet(tab="sound"){
  const st=set();
  openSheet((sh, close)=>{
    sh.innerHTML=`
      <div class="sh-h"><h2>Ajustes</h2><span class="note">v${APP_VERSION}</span></div>
      <div class="stabs">
        <button class="stab" data-t="sound">${ICON.vol}<span>Sonido</span></button><button class="stab" data-t="display">${ICON.screen}<span>Pantalla y paneles</span></button>
        <button class="stab" data-t="controls">${ICON.sliders}<span>Manejo</span></button><button class="stab" data-t="data">${ICON.data}<span>Datos</span></button><button class="stab" data-t="help">${ICON.help}<span>Ayuda</span></button>
      </div>
      <div class="ssearch"><input type="search" id="s-q" placeholder="Buscar en los ajustes…" autocomplete="off" aria-label="Buscar en los ajustes"></div>
      <div class="sh-b" id="sbody"></div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="s-ok">Hecho</button></div>`;
    const body=$("#sbody",sh);
    const before=JSON.stringify(st), snapSet=snapS();
    let prevGrid={ rows:st.rows, cols:st.cols };
    const sel=(k,label,hint,opts)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><select id="s-${k}" data-k="${k}">${opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></div></div>`;
    const num=(k,label,hint,min,max,step)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><input type="number" id="s-${k}" data-k="${k}" data-num="1" min="${min}" max="${max}" step="${step||1}"></div></div>`;
    const chk=(k,label,hint)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><input type="checkbox" id="s-${k}" data-k="${k}"></div></div>`;
    const tabs={
      // Ordered by how often each thing is used; what is set once and forgotten goes into «Más opciones»
      sound:()=>`
        <div class="grp"><h3>Salida de audio</h3>
        <div class="row"><label for="s-sink">Dispositivo<span class="hint" id="s-lat"></span></label><div class="ctl"><select id="s-sink"></select><button class="btn" id="s-sinkscan">Buscar</button></div></div>
        ${chk("keepAlive","Mantener la salida de audio despierta","Evita que el primer jingle tras un silencio largo llegue tarde o cortado")}
        </div>
        <div class="grp"><h3>Al lanzar un jingle</h3>
        ${sel("others","Si lanzas otro jingle, lo que ya suena","",[["cut","Se corta en seco"],["crossfade","Se apaga con un fundido (el nuevo entra directo)"],["mix","Sigue sonando (se mezclan)"]])}
        ${sel("retap","Si tocas un jingle que ya suena","Cada casilla puede tener la suya",[["stop","Pararlo"],["restart","Volver a empezar"],["ignore","No hacer nada"],["overlap","Lanzar otra vez encima"]])}
        </div>
        <div class="grp"><h3>Ducking</h3>
        ${num("duckDb","Volumen de los demás durante el ducking (dB)","Cuánto bajan los demás audios mientras suena un jingle con «Bajar el volumen de los demás mientras suena» (acapellas, voces). Se activa en los ajustes de cada casilla.",-40,0,1)}
        ${chk("detectAcapella","Detectar acapellas al añadir audios","Si el nombre de un audio contiene «acapella», «capella», «acap» o «cap», se ofrece activarle el ducking.")}
        </div>
        <details class="more"><summary>Más opciones de sonido</summary>
        <div class="grp"><h3>Fundidos y ducking</h3>
        ${num("crossfadeMs","Duración del fundido de salida (ms)","Solo con «Se apaga con un fundido»",0,10000,50)}
        ${num("stopFadeMs","Fundido al parar (ms)","",0,10000,50)}
        ${num("stopAllFadeMs","Fundido del botón PARAR (ms)","Pulsarlo dos veces corta al instante",0,10000,50)}
        ${num("duckAttackMs","Bajada del ducking (ms)","",0,3000,10)}${num("duckReleaseMs","Subida al terminar el ducking (ms)","",0,5000,10)}
        </div>
        <div class="grp"><h3>Normalización</h3>
        ${sel("normTarget","Nivel de referencia","Normalizar iguala el volumen percibido de los audios. −16 LUFS suena fuerte y parejo; −23 LUFS es la referencia de emisión europea (EBU R128). Los picos nunca pasan de −1 dB.",[["-14","−14 LUFS (muy fuerte)"],["-16","−16 LUFS"],["-18","−18 LUFS"],["-20","−20 LUFS"],["-23","−23 LUFS (EBU R128)"]])}
        ${sel("normMode","Cómo normalizar","«Al reproducir» guarda una ganancia en la casilla: el archivo no cambia y se puede deshacer. «Creando un archivo normalizado» genera una copia ya normalizada (WAV si el original es WAV, AIFF o FLAC; MP3 si no), las casillas pasan a usarla y el original va a la papelera de Google Drive (30 días); eso no se deshace con Deshacer.",[["gain","Al reproducir (no cambia el archivo)"],["file","Creando un archivo normalizado"]])}
        ${chk("autoNorm","Normalizar los audios al añadirlos")}
        <div class="row"><span class="lb">Todos los audios<span class="hint">Analiza cada audio y lo normaliza de la forma elegida arriba.</span></span><div class="ctl"><button class="btn" id="s-norm">Normalizar todos…</button><button class="btn" id="s-normx">Quitar</button></div></div>
        </div></details>`,
      display:()=>`
        <div class="grp"><h3>Casillas y paneles</h3>
        ${sel("layout","Distribución","«Ajustar al espacio» reparte las casillas para que sean lo más grandes posible en cada pantalla: cuantas menos casillas, más grandes",[["auto","Ajustar al espacio"],["fixed","Filas y columnas fijas"]])}
        ${num("rows","Filas","Filas × columnas = número de casillas de cada panel. Cada panel puede tener su propio tamaño (menú del panel).",1,20,1)}${num("cols","Columnas","",1,20,1)}
        ${chk("tileNumbers","Numerar las casillas","Muestra el número de cada casilla en su esquina")}
        </div>
        <div class="grp"><h3>Lo que se ve en la casilla</h3>
        ${sel("timeMode","Contador en la casilla","",[["remaining","Tiempo restante"],["elapsed","Tiempo transcurrido"],["both","Ambos"],["none","Ninguno"]])}
        ${num("warnSec","Avisar en los últimos (s)","0 = sin aviso",0,120,1)}
        ${chk("pulse","Mover la casilla mientras suena","La casilla late con el sonido, como cuando se pulsa, para ver de un vistazo qué está sonando")}
        </div>
        <div class="grp"><h3>Colores automáticos</h3>
        <p class="note" style="margin:0">Colorea los jingles por tipo, sin ir uno a uno. Solo los que no tienen un color elegido a mano. Escribe el nombre y elige las condiciones; las que dejes vacías no cuentan. Si un jingle encaja en varias, manda la que esté más arriba: ordénalas arrastrando ⠿ o con ↑ ↓.</p>
        <div id="s-crules" class="crules"></div>
        </div>
        <div class="grp"><h3>Aspecto e idioma</h3>
        ${sel("theme","Tema","",[["auto","Como el sistema"],["dark","Oscuro"],["light","Claro"]])}
        <div class="row"><label for="s-fontScale">Tamaño del texto<span class="hint" id="s-fsv"></span></label><div class="ctl"><input type="range" id="s-fontScale" data-k="fontScale" data-num="1" min="0.6" max="2" step="0.05"></div></div>
        <div class="row"><label for="s-lang">Idioma de la app<span class="hint">«Automático» usa el idioma del sistema o del navegador. Si no está disponible, se usa el inglés.</span></label><div class="ctl"><select id="s-lang"><option value="auto">Automático</option>${Object.entries(LANGS).map(([k,n])=>`<option value="${k}" data-notr>${n}</option>`).join("")}</select></div></div>
        </div>
        <details class="more"><summary>Más opciones de pantalla</summary>
        <div class="grp"><h3>Forma y espacio</h3>
        ${sel("tileShape","Forma de las casillas","«Rellenar» estira las casillas para ocupar toda la pantalla",[["square","Cuadradas"],["4:3","Rectangulares 4:3"],["3:2","Rectangulares 3:2"],["16:9","Panorámicas 16:9"],["3:4","Verticales 3:4"],["fill","Rellenar el espacio"]])}
        ${num("tileRadius","Redondeo de las esquinas (px)","0 = esquinas rectas",0,60,1)}
        ${num("gap","Separación (px)","",0,40,1)}
        ${chk("showEmptyPlus","Mostrar «+» en las casillas vacías")}
        </div></details>`,
      controls:()=>`
        <div class="grp"><h3>Tocar las casillas</h3>
        ${sel("trigger","Cuándo suena una casilla","«Al tocar» es lo más rápido. «Al levantar el dedo» permite deslizar sobre las casillas sin dispararlas.",[["down","Al tocar (mínima latencia)"],["up","Al levantar el dedo"]])}
        ${num("longPressMs","Pulsación larga (ms)","En modo edición (botón del lápiz, arriba), mantener una casilla pulsada sin moverla abre sus opciones. También abre el menú de un panel desde su pestaña o su nombre.",200,2000,50)}
        ${chk("confirmDelete","Pedir confirmación al quitar")}
        </div>
        <div class="grp"><h3>Cambiar de panel</h3>
        ${sel("swipeZone","Franja para deslizar entre paneles","Entre la cuadrícula y las pestañas. Útil con «Al tocar», donde deslizar sobre las casillas las haría sonar",[["always","Siempre"],["down","Solo con disparo «Al tocar»"],["never","Nunca"]])}
        ${chk("swipeOnTiles","Deslizar sobre las casillas para cambiar de panel","Solo con «Al levantar el dedo». Con «Al tocar», desliza desde los huecos o usa las pestañas.")}
        </div>
        <div class="grp"><h3>Teclado</h3>
        ${chk("escStops","La tecla Esc para todo","Si no suena nada, Esc sale de la pantalla completa. En pantalla completa con Chrome o Edge, una pulsación corta de Esc para el audio y mantenerla pulsada sale de la pantalla completa.")}
        ${chk("hotkeys","Activar teclas de atajo")}
        ${chk("fnKeys","Teclas F1 a F12 para las casillas 1 a 12","Del panel que tienes delante. A pantalla completa, en Chrome y Edge, el navegador deja de usarlas (F5 ya no recarga, por ejemplo). En el Mac, si las teclas F controlan el brillo o el volumen, pulsa también fn o actívalas en Ajustes del Sistema → Teclado")}
        </div>
        <div class="grp"><h3>Huecos</h3>
        ${sel("gapMode","Comportamiento de los huecos","Qué pasa con los demás jingles al mover, quitar o insertar",[["separators","Separadores: se compacta hasta el siguiente hueco"],["fixed","Fijos: cada jingle conserva su sitio"],["list","Lista continua: se desplaza todo el panel"]])}
        </div>`,
      data:()=>`
        <div class="grp"><h3>Dónde se guardan</h3>
        <div class="row"><span class="lb" id="s-where" data-notr></span><div class="ctl"><button class="btn pri" id="s-data">Almacenamiento y sesión…</button></div></div>
        </div>
        <div class="grp"><h3>Historial y copia</h3>
        <div class="row"><span class="lb">Historial de tus shows<span class="hint">Cómo estaban tus shows y la Fonoteca antes de cada cambio importante, por si algo sale mal</span></span><div class="ctl"><button class="btn" id="s-bk">Ver historial…</button></div></div>
        <div class="row"><span class="lb">Copia completa (.zip)<span class="hint">Tus paneles, la Fonoteca y todos los audios, más la app. Sirve de copia de seguridad (ábrela con «Abrir una copia») y para usar la app sin conexión: descomprime y abre Jinglera.html.</span></span><div class="ctl"><button class="btn pri" id="s-zip">Descargar .zip</button></div></div>
        ${!installPrompt && safariInstallHelp() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">${esc(safariInstallHelp())}</span></span></div>` : ""}
        ${installPrompt && !isStandalone() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">Con su icono, en su propia ventana y funcionando sin conexión.</span></span><div class="ctl"><button class="btn pri" id="s-install">Instalar</button></div></div>` : ""}
        </div>
        <details class="more"><summary>Más opciones de datos</summary>
        <div class="grp"><h3>Formato de audio</h3>
        ${sel("mp3Mode","Convertir a MP3 los audios que añadas","WAV, AIFF y FLAC se convierten antes de guardarlos y subirlos. MP3, OGG o M4A no se tocan. 320 kbps es la máxima calidad del MP3",[["off","No convertir"],["320","MP3 320 kbps"],["256","MP3 256 kbps"]])}
        ${sel("bundleMp3","Audios dentro de la copia HTML","Solo afecta a la copia con audios: tus originales no cambian. Un WAV de 9 MB queda en unos 2 MB a 320 kbps",[["320","MP3 320 kbps"],["256","MP3 256 kbps"],["off","Originales, sin convertir"]])}
        <div class="row"><span class="lb">Convertir los jingles que ya tienes<span class="hint">Crea una versión MP3 de cada WAV, AIFF o FLAC (con la calidad elegida arriba, o 320 kbps si está en «No convertir»), la guarda junto al original y la casilla pasa a usarla con los mismos ajustes</span></span><div class="ctl"><button class="btn" id="s-conv">Convertir…</button></div></div>
        </div>
        <div class="grp"><h3>Guardado y sincronización</h3>
        ${chk("autosave","Guardado automático","Si lo desactivas, aparece un botón Guardar arriba")}
        ${""&&sel("conflict","Si la disposición guardada y la de este dispositivo no coinciden","Pasa cuando este dispositivo tiene cambios sin enviar y, mientras tanto, la disposición guardada también ha cambiado (por ejemplo, desde otro dispositivo). Si no hay cambios sin enviar, siempre se trae la más reciente.",[["newest","Preguntarme"],["remote","Usar siempre la guardada"],["local","Usar siempre la de este dispositivo"]])}
        <div class="row"><label for="s-uplocal">Si este dispositivo tiene shows o audios que no están en Drive o en la carpeta<span class="hint">Por ejemplo, al conectar este dispositivo a otra cuenta o a una carpeta vacía. Es una opción de este dispositivo.</span></label><div class="ctl"><select id="s-uplocal"><option value="ask">Preguntarme</option><option value="yes">Subirlos</option><option value="no">Empezar sin nada allí</option></select></div></div>
        ${sel("missing","Si un audio desaparece de su carpeta","",[["keep","Mantener la casilla marcada"],["remove","Quitar la casilla"]])}
        ${sel("preload","Audios preparados en memoria","Preparados = suenan al instante",[["adjacent","Panel actual y vecinos"],["all","Todos los paneles"],["page","Solo el panel actual"]])}
        </div>
        <div class="grp"><h3>Copias para usar sin conexión</h3>
        <div class="row"><span class="lb">Un solo archivo con todo<span class="hint">Jinglera-con-audios.html: doble clic y suena sin conexión desde el primer momento. Si eliges su carpeta, se sincroniza después con ella y trae solo lo nuevo</span></span><div class="ctl"><button class="btn" id="s-bundle">Descargar</button></div></div>
        <div class="row"><span class="lb">Solo la app<span class="hint">Jinglera.html sin audios ni datos tuyos: puedes dársela a cualquiera</span></span><div class="ctl"><button class="btn" id="s-app">Descargar</button></div></div>
        ${HAS_FSA && !IN_FRAME ? `<div class="row"><span class="lb">Sacar los jingles a una carpeta<span class="hint">Copia la Fonoteca (todos tus audios) a una carpeta del ordenador, con jinglera.json y Jinglera.html, y pasa a trabajar con esa carpeta</span></span><div class="ctl"><button class="btn" id="s-extract">Elegir carpeta…</button></div></div>
        <div class="row"><span class="lb">Meter los jingles en un archivo HTML<span class="hint">Guarda la app con todos los audios dentro. «Actualizar» reescribe ese mismo archivo con la disposición y los audios actuales</span></span><div class="ctl"><button class="btn" id="s-bfile">Guardar como…</button><button class="btn" id="s-bupd">Actualizar</button></div></div>` : ""}
        </div>
        <div class="grp"><h3>Mantenimiento</h3>
        <div class="row"><span class="lb">Archivos ocultos<span class="hint" id="s-ign"></span></span><div class="ctl"><button class="btn" id="s-unign">Mostrar de nuevo</button></div></div>
        <div class="row"><span class="lb">Vaciar los paneles<span class="hint">Todos los jingles pasan a la Fonoteca. Los archivos no se tocan. Se puede deshacer.</span></span><div class="ctl"><button class="btn" id="s-empty">Vaciar…</button></div></div>
        <div class="row"><span class="lb">Vaciar paneles y Fonoteca<span class="hint">Quita todos los jingles de los paneles y de la Fonoteca. Los archivos que subió la app van a la papelera; los demás se quedan donde están, ocultos. Se puede deshacer.</span></span><div class="ctl"><button class="btn danger" id="s-emptyall">Vaciar…</button></div></div>
        <div class="row"><span class="lb">Restaurar los ajustes<span class="hint">Vuelven todos los ajustes generales a sus valores por defecto. Los paneles, los jingles y sus ajustes propios no cambian.</span></span><div class="ctl"><button class="btn" id="s-reset">Restaurar…</button></div></div>
        <div class="row"><span class="lb">Borrar los datos de este navegador<span class="hint">No toca Drive ni la carpeta. Tras borrar, se vuelve a cargar todo desde el origen.</span></span><div class="ctl"><button class="btn danger" id="s-wipe">Borrar…</button></div></div>
        </div></details>`,
      help:()=>`<div class="grp"><div class="row"><span class="lb">Versión ${APP_VERSION}<span class="hint">Cuando hay una versión nueva, Jinglera te avisa y tú decides cuándo actualizar. Aquí puedes buscarla sin esperar.</span></span><div class="ctl"><button class="btn" id="s-upd">Comprobar actualizaciones</button></div></div></div><div class="grp"><div class="row"><span class="lb">Apoya Jinglera<span class="hint">Jinglera es gratis y sin publicidad. Si te resulta útil, puedes invitarme a un café en Ko-fi: ayuda a mantenerla y a seguir mejorándola.</span></span><div class="ctl"><button class="btn pri" id="s-kofi">Apoyar en Ko-fi ♥</button></div></div>
        <div class="row"><span class="lb">Efectos de sonido gratis<span class="hint">20 efectos creados para Jinglera, de uso libre (dominio público, CC0), también para emitir. Se añaden en un panel nuevo.</span></span><div class="ctl"><button class="btn" id="s-sfx">Añadir…</button></div></div>
        <div class="row"><span class="lb">Al unísono<span class="hint">Botón del enlace, abajo, junto a la barra de tiempo: toca «Al unísono», luego el jingle que espera (por ejemplo, la acapella) y luego el otro (la base): empiezan exactamente a la vez.</span></span><div class="ctl"><button class="btn" id="s-uni">Ver la guía</button></div></div></div>
      <div class="grp note" style="font-size:13.5px;line-height:1.6">
        <h3>Uso</h3>
        <div><b>Tocar</b> una casilla: suena. Tocar una vacía: elegir un audio.</div>
        <div><b>Deshacer</b>: botón ↶ de arriba (en el móvil, en el menú ⋮; en modo edición, en la barra naranja) o Ctrl+Z; mantenerlo pulsado o Ctrl+Y para rehacer. Sirve para mover, quitar, añadir, huecos, tamaños, paneles y ajustes. Los archivos quitados esperan 12 s antes de ir a la papelera; después, deshacer recupera la casilla, y el archivo se puede sacar de la papelera de Drive.</div>
        <div><b>Fonoteca</b> (botón de arriba, junto al logo; en pantallas estrechas, abajo a la izquierda): todos tus audios. Cada uno puede estar en los paneles que quieras: toca «Paneles» junto al audio y marca dónde lo quieres; mantén pulsado un audio para seleccionar varios. Quitar un jingle de un panel (arrastrándolo abajo o desde sus ajustes) nunca lo borra: sigue en la Fonoteca. Para borrarlo del todo, «Eliminar de Jinglera» en la Fonoteca o en los ajustes de la casilla. Los ajustes de un jingle (nombre, color, volumen, recorte…) son del audio: valen para todas sus casillas. Para que una casilla tenga los suyos, «Duplicar como audio independiente».</div>
        <div><b>Modo edición</b> (botón del lápiz, arriba): los jingles no suenan. Arrastra una casilla para moverla; toca casillas para marcarlas y usa la barra naranja (opciones del audio, mover a otro panel, quitar del panel); mantén una casilla pulsada sin moverla, o haz doble clic, para abrir sus opciones. Los tiradores naranjas y el pellizco con dos dedos cambian filas y columnas. «Listo» vuelve al modo normal, que es el de antena: ahí tocar solo hace sonar y nada se mueve. La app se abre siempre en modo normal.</div>
        <div><b>Clic derecho</b> (con ratón): en una casilla, sus opciones, sin que suene; en una pestaña, en el nombre del panel o en el fondo del panel, el menú del panel; en el nombre del show, el menú del show.</div>
        <div><b>Casillas vacías</b>: en modo edición, arrástralas para moverlas. Sirven de separadores: llévala entre dos jingles para abrir un hueco, o abajo para quitarla. Lo que pase con el resto depende de Ajustes → Manejo → Comportamiento de los huecos.</div>
        <div><b>Al soltar</b> una casilla que arrastras: en el centro de otra, se intercambian (se marca su borde); entre dos casillas, se inserta y desplaza a las demás hacia la derecha (verás cómo se apartan y una barra naranja).</div>
        <div><b>En modo edición, arrastrar</b>: mover. Para pasarla a otro panel, suéltala sobre su nombre en la barra de abajo (si te detienes encima, se abre ese panel y eliges la casilla) o llévala al borde izquierdo o derecho. Para quitarla, llévala arriba, a «Quitar del panel». </div>
        <div><b>El nombre del panel</b> (arriba; en el móvil, su pestaña de abajo): tócalo, mantenlo pulsado o haz clic derecho para abrir el menú del panel (filas y columnas, nombre, orden…). En las pestañas de abajo, tocar la del panel abierto también abre su menú.</div>
        <div><b>Al unísono</b> (botón del enlace, abajo, junto a la barra de tiempo): tócalo, toca el jingle que debe esperar (por ejemplo, la acapella; se marca con un icono de enlace) y luego el otro (la base): empiezan exactamente a la vez. Si la acapella tiene ducking, la base suena por debajo.</div>
        <div><b>Bucle</b> (abajo, junto a la barra de tiempo): repite en bucle lo que está sonando; si no suena nada, el próximo jingle que lances sonará en bucle. Se quita solo al parar. Para que un jingle suene siempre en bucle, actívalo en sus ajustes.</div>
        <div><b>Ducking</b>: en los ajustes de una casilla, «Bajar el volumen de los demás mientras suena» hace que ese jingle no corte lo que suena, sino que lo baje mientras se oye. Ideal para acapellas y voces.</div>
        <div><b>Fijar casillas</b> (modo edición: márcalas y pulsa «Fijar» en la barra naranja): no se mueven cuando otros jingles se desplazan.</div>
        <div><b>Shows</b> (toca el logo y el nombre del show, arriba a la izquierda): cada show es una botonera completa, con sus paneles, para un programa o un DJ. Ese menú empieza por lo del show abierto: cambiarle el nombre, guardar una copia con otro nombre para hacer otra versión («Guardar como…»), enviarlo por WhatsApp, Telegram, correo… (un archivo .zip que quien lo recibe abre en su Jinglera), cerrarlo o eliminarlo. Debajo, los recientes y abrir o crear otros shows. La Fonoteca es común a todos los shows.</div>
        <div><b>Menú ⋮</b> (arriba a la derecha): Ajustes, Ayuda, instalar Jinglera y actualizar a una versión nueva cuando la haya (el punto verde lo avisa).</div>
        <div><b>Mantener pulsada la pestaña de un panel</b> (abajo), o clic derecho: filas y columnas con + y −, y más opciones.</div>
        <div><b>Franja de deslizar</b> (encima de las pestañas): desliza para cambiar de panel sin tocar las casillas; tocar su tercio izquierdo o derecho va al panel anterior o siguiente. Las pestañas también cambian de panel con un toque.</div>
        <div><b>Indicador de arriba</b> (el punto de color, «Almacenamiento y sesión»): dónde se guardan tus jingles y la sesión de Google Drive. Todo se guarda solo; la app guarda también una copia unos segundos después de cada cambio.</div>
        <div><b>Deslizar</b> a izquierda o derecha: cambiar de panel. También con las pestañas de abajo o con las flechas del teclado.</div>
        <div><b>Arrastrar archivos</b> desde el Explorador sobre una casilla o sobre la cuadrícula para añadirlos.</div>
        <div><span class="kbd">Esc</span> para todo · <span class="kbd">←</span> <span class="kbd">→</span> cambian de panel · cada casilla puede tener su tecla.</div>
        <h3>Carpetas</h3>
        <div>Dentro de la carpeta Jinglera están la subcarpeta Fonoteca, con todos tus audios, y jinglera.json, con los paneles, los shows y los ajustes. Con Google Drive, los audios se añaden desde la app: Google no deja que la app vea los que copies tú directamente a esa carpeta. Con una carpeta del ordenador, los audios que copies a Fonoteca aparecen en la app al sincronizar.</div>
        <h3>Créditos</h3>
        <div><a href="https://jinglera.com/acerca.html" target="_blank" rel="noopener">Qué es Jinglera</a> · <a href="https://jinglera.com/privacidad.html" target="_blank" rel="noopener">Privacidad</a> · <a href="https://jinglera.com/condiciones.html" target="_blank" rel="noopener">Condiciones del servicio</a></div>
        <div data-notr>© 2026 Juan Pablo Jiménez Carranza.</div><div>Todos los derechos reservados.</div>
        <div>Efectos de sonido del paquete gratuito: creados para Jinglera y dedicados al dominio público (CC0).</div>
        <div>Codificación MP3: LAME (lamejs 1.2.1, licencia LGPL-3.0), lame.sourceforge.net. Va como bloque independiente dentro del archivo.</div>
        </div>`
    };
    const SECS=["sound","display","controls","data","help"];
    function show(t){
      sh.querySelectorAll(".stab").forEach(b=>b.classList.toggle("on", b.dataset.t===t));
      body.innerHTML=SECS.map(k=>'<section class="ssec" data-sec="'+k+'">'+tabs[k]()+'</section>').join("");
      infoize(body);
      prevGrid={ rows:st.rows, cols:st.cols };
      body.querySelectorAll("[data-k]").forEach(inp=>{
        const k=inp.dataset.k;
        if(inp.type==="checkbox") inp.checked=!!st[k]; else inp.value=st[k];
        const upd=()=>{ st[k] = inp.type==="checkbox" ? inp.checked : inp.dataset.num ? +inp.value : inp.value; applySettings();
          if(k==="rows"||k==="cols"){
            const old={ rows:k==="rows"?prevGrid.rows:st.rows, cols:k==="cols"?prevGrid.cols:st.cols };
            for(const q of S.pages){ if(q.rows||q.cols) continue; const s=GridEdit.begin(q, old); if(GridEdit.apply(s, st.rows, st.cols)){ q.rows=null; q.cols=null; } else { noRoomMsg(q, st.rows, st.cols); q.rows=old.rows; q.cols=old.cols; s.p.tiles.forEach(t=>t.pos=s.pos.get(t.id)); } }
            prevGrid={ rows:st.rows, cols:st.cols };
          }
          if(["rows","cols","gap","showEmptyPlus","hotkeys","tileShape","layout","showHandles","swipeZone","trigger","tileNumbers"].includes(k)) render();
          if(k==="normTarget") st.normTarget=+inp.value;
          if(k==="normMode") { const r=body.querySelector("#s-normx"); if(r) r.disabled = st.normMode==="file" && !S.pages.some(p=>p.tiles.some(t=>t.norm)); }
          if(k==="preload") preloadAround(); if(k==="keepAlive"){ st.keepAlive?Audio_.startKeepAlive():Audio_.stopKeepAlive(); }
          if(k==="fontScale") $("#s-fsv",sh).textContent=Math.round(st.fontScale*100)+" %";
          renderStatus(); };
        inp.addEventListener(inp.type==="range"?"input":"change", upd);
      });
      if(true){ /* pan */ const f=$("#s-fsv",sh); if(f) f.textContent=Math.round(st.fontScale*100)+" %";
        const sl=$("#s-lang",sh); sl.value=DEV.lang||"auto"; sl.onchange=()=>{ DEV.lang=sl.value; persistDev(); setTimeout(()=>location.reload(), 150); }; }
      if(true){ /* rep */
        { const h=$("#s-lat",sh); if(h){ h.removeAttribute("id"); h.textContent=Audio_.latencyInfo(); infoize(h.parentElement); } }
        const s=$("#s-sink",sh);
        const fill=async(ask)=>{
          try{
            if(ask && navigator.mediaDevices && navigator.mediaDevices.getUserMedia){ try{ const ms=await navigator.mediaDevices.getUserMedia({audio:true}); ms.getTracks().forEach(t=>t.stop()); }catch(e){} }
            const ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="audiooutput" && d.deviceId!=="default");
            s.innerHTML='<option value="">Predeterminado del sistema</option>'+ds.map((d,i)=>`<option value="${esc(d.deviceId)}">${esc(d.label||("Salida "+(i+1)))}</option>`).join("");
            s.value=DEV.sinkId||"";
            if(ask && !ds.some(d=>d.label)) toast("El navegador no muestra los nombres de las salidas aquí", true);
          }catch(e){ toast("No se pueden listar las salidas de audio aquí", true); }
        };
        fill(false);
        $("#s-sinkscan",sh).onclick=()=>fill(true);
        s.onchange=async()=>{ try{ await Audio_.setSink(s.value); DEV.sinkId=s.value; persistDev(); toast("Salida cambiada"); }catch(e){ toast(errMsg(e), true); s.value=DEV.sinkId||""; } };
      }
      if(true){ /* datos */
        const ul=$("#s-uplocal",sh); if(ul){ ul.value=DEV.uploadLocal||"ask"; ul.onchange=()=>{ DEV.uploadLocal=ul.value; persistDev(); }; }
        $("#s-where",sh).textContent=whereNow().title;
        $("#s-data",sh).onclick=()=>{ close(); dataSheet(); };
        $("#s-conv",sh).onclick=()=>{ close(); convertExisting(); };
        $("#s-bk",sh).onclick=()=>{ close(); backupsSheet(); };
        $("#s-ign",sh).textContent = S.ignored.length ? S.ignored.length+" archivo(s) quitados del panel que Drive no dejó borrar" : "Ninguno";
        $("#s-unign",sh).disabled = !S.ignored.length;
        $("#s-unign",sh).onclick=()=>{ S.ignored=[]; touch(); close(); if(provider&&provider.scan) syncNow({toast:true}); };
        const kf=$("#s-kofi",sh); if(kf) kf.onclick=()=>openDonate();
        const cr=$("#s-crules",sh); if(cr) drawColorRules(cr);
        const su=$("#s-upd",sh); if(su) su.onclick=()=>{ close(); checkUpdates(); };
        const sf=$("#s-sfx",sh); if(sf) sf.onclick=()=>{ close(); loadSfxPack(); };
        const si=$("#s-install",sh); if(si) si.onclick=()=>{ close(); installApp(); };
        $("#s-zip",sh).onclick=exportZip; $("#s-bundle",sh).onclick=exportBundle; $("#s-app",sh).onclick=exportApp;
        const sx=$("#s-extract",sh); if(sx) sx.onclick=()=>{ close(); extractToFolder(); };
        const bf=$("#s-bfile",sh); if(bf) bf.onclick=()=>saveBundleToFile(false);
        const bu=$("#s-bupd",sh); if(bu){ IDB.get("kv","bundleFile").then(h=>{ bu.disabled=!h; if(h) bu.title="Reescribir «"+h.name+"»"; }); bu.onclick=()=>saveBundleToFile(true); }
        $("#s-wipe",sh).onclick=async()=>{ if(await confirmDlg("Borrar datos de este navegador","Se borran la disposición y los audios guardados en este navegador. Drive y las carpetas no se tocan.","Borrar","Cancelar")){ try{ GD.signOut(); }catch(_){} try{ Object.keys(localStorage).filter(k=>/^(jinglera|jg-)/.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(_){} await IDB.wipe(); location.reload(); } };
      }
      if(true){ /* pag */
        { const su=$("#s-uni",sh); if(su) su.onclick=()=>unisonGuide(); }
        $("#s-norm",sh).onclick=async()=>{ const ks=audioGroups().map(g=>g.k); if(!ks.length){ toast("La Fonoteca está vacía"); return; }
          if(!await confirmDlg(tr("Normalizar {1} audio(s)", ks.length), st.normMode==="file" ? tr("Se crea una copia de cada audio normalizada a {1} LUFS y las casillas pasan a usarla. Los originales se sustituyen (en Google Drive van a la papelera durante 30 días). Esto no se puede deshacer con Deshacer.", st.normTarget) : tr("Se analiza cada audio y se ajusta su volumen a {1} LUFS. Los archivos no cambian y se puede deshacer.", st.normTarget), "Normalizar", "Cancelar")) return;
          close(); normalizeKeys(ks); };
        $("#s-normx",sh).onclick=()=>{ close(); unnormalizeAll(); };
        $("#s-empty",sh).onclick=()=>{ close(); emptyPanels(); };
        $("#s-emptyall",sh).onclick=()=>{ close(); emptyEverything(); };
      }
    }
    show(tab);
    // search: shows only the options whose text, explanation or choices contain what is typed
    const fold=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const textOf=el=>el.textContent+" "+[...el.querySelectorAll(".info")].map(b=>tr(b.dataset.info)).join(" ");
    const qIn=$("#s-q",sh);
    qIn.addEventListener("input", ()=>{
      const q=fold(qIn.value.trim()); let any=false;
      body.querySelectorAll(".grp").forEach(g=>{
        const h=g.querySelector(":scope > h3"), all=!q || (h && fold(textOf(h)).includes(q));
        let n=0;
        [...g.children].filter(c=>c!==h).forEach(c=>{ const on = all || fold(textOf(c)).includes(q); c.hidden=!on; if(on) n++; });
        g.hidden = !!q && !n && !all; if(!g.hidden) any=true;
      });
      body.querySelectorAll("details.more").forEach(d=>{ if(q){ if(d._was==null) d._was=d.open; d.open=true; d.hidden=!d.querySelector(".grp:not([hidden])"); } else { if(d._was!=null){ d.open=d._was; d._was=null; } d.hidden=false; } });
      body.querySelectorAll(".ssec").forEach(sc=>{ sc.hidden = !!q && !sc.querySelector(".grp:not([hidden])"); });
      let none=body.querySelector(".s-none"); if(!none){ none=document.createElement("p"); none.className="note s-none"; none.textContent=tr("Ningún ajuste coincide con la búsqueda."); body.appendChild(none); }
      none.hidden = any || !q;
      if(q) body.scrollTop=0;
    });
    qIn.addEventListener("keydown", e=>{ if(e.key==="Escape" && qIn.value){ e.stopPropagation(); e.preventDefault(); qIn.value=""; qIn.dispatchEvent(new Event("input")); } });
    const secs=()=>[...body.querySelectorAll(".ssec")];
    const mark=k=>sh.querySelectorAll(".stab").forEach(b=>b.classList.toggle("on", b.dataset.t===k));
    let jumping=0;
    const goSec=(k, smooth)=>{ const el=body.querySelector('[data-sec="'+k+'"]'); if(!el) return; mark(k); clearTimeout(jumping); jumping=setTimeout(()=>{ jumping=0; }, smooth?700:50); body.scrollTo({ top:el.offsetTop-6, behavior:smooth?"smooth":"auto" }); };
    body.addEventListener("scroll", ()=>{ if(jumping) return;
      const y=body.scrollTop+40; let k=SECS[0]; for(const el of secs()) if(el.offsetTop<=y) k=el.dataset.sec;
      if(body.scrollTop+body.clientHeight>=body.scrollHeight-2) k=SECS[SECS.length-1];
      mark(k); });
    sh.querySelectorAll(".stab").forEach(b=>b.onclick=()=>goSec(b.dataset.t, true));
    requestAnimationFrame(()=>goSec(tab, false));
    $("#s-ok",sh).onclick=close;
    $("#s-reset",sh).onclick=async()=>{ if(await confirmDlg("Restaurar ajustes","Vuelven todos los ajustes generales a sus valores por defecto. Los paneles, los jingles y sus ajustes propios no cambian.","Restaurar","Cancelar")){ const keep=S.settings.masterVol; S.settings={...DEFAULT_SETTINGS, masterVol:keep}; applySettings(); render(); touch(); close(); settingsSheet(tab); } };
    sh._onClose=()=>{ if(JSON.stringify(st)!==before){ checkpoint("Cambiar ajustes", snapSet); touch(); render(); } };
  });
}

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
