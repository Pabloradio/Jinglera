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
    // what is in no bar (Bars.off) is here: on phones undo, redo and full screen
    ...(Bars.off("undo") ? [
      { label: hist.length ? tr("Deshacer: {1}", hist[hist.length-1].label) : tr("Nada que deshacer"), icon:"undo", disabled:!hist.length, run:undo },
      { label: redoSt.length ? tr("Rehacer: {1}", redoSt[redoSt.length-1].label) : tr("Nada que rehacer"), icon:"redo", disabled:!redoSt.length, run:redo },
      { label:tr("Historial de tus shows…"), icon:"clock", run:()=>backupsSheet() }, "-" ] : []),
    ...(!Bars.off("undo") && Bars.off("redo") ? [{ label: redoSt.length ? tr("Rehacer: {1}", redoSt[redoSt.length-1].label) : tr("Nada que rehacer"), icon:"redo", disabled:!redoSt.length, run:redo }, "-"] : []),
    // the other icons that the user took out of the bars (edit mode → Barras): same action as their button
    ...[["lib","Fonoteca","lib"],["add","Añadir audios…","addj"],["loop","Bucle","loop"],["uni","Al unísono","link"],["edit","Modo edición","edit"],["st","Almacenamiento y sesión…",""]]
      .filter(([k])=>Bars.off(k)).map(([k,l,ic])=>({ label:tr(l), icon:ic, run:()=>{ const b=document.querySelector({lib:"#libbtn",add:"#addbtn",loop:"#loopbtn",uni:"#unibtn",edit:"#editbtn",st:"#st"}[k]); if(b) b.click(); } })),
    ...(Bars.off("vol") ? [{ label:tr("Volumen general"), icon:"vol", run:()=>volPop(anchor) }] : []),
    ...(document.fullscreenEnabled && !IN_FRAME && Bars.off("fs") ? [{ label: document.fullscreenElement ? tr("Salir de la pantalla completa") : tr("Pantalla completa"), icon: document.fullscreenElement ? "unfull" : "full", run:toggleFS, nofs:true }] : []),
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

