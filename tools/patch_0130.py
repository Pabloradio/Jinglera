# 0.13.0: la web guarda en Google Drive con la sesión de Google (cloud first)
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

rep('const APP_VERSION = "0.12.0";', 'const APP_VERSION = "0.13.0";')
rep('const DEVICE_DEFAULTS = { gEmail:"",', 'const DEVICE_DEFAULTS = { gEmail:"", gStore:false, gRootId:"", lastRemoteAt:0,')

# ---------------- sesión de Google: el permiso dura una hora; se recuerda en este dispositivo ----------------
rep('''  let token=null, expires=0, tokenClient=null, email="", ready=null;''', '''  let token=null, expires=0, tokenClient=null, email="", ready=null;
  try{ const k=JSON.parse(localStorage.getItem("jinglera-gtok")||"null"); if(k && k.e>Date.now()+60000){ token=k.t; expires=k.e; } }catch(e){}
  const keepTok = () => { try{ localStorage.setItem("jinglera-gtok", JSON.stringify({ t:token, e:expires })); }catch(e){} };''')
rep('''        token=r.access_token; expires=Date.now()+(+r.expires_in||3600)*1000;''', '''        token=r.access_token; expires=Date.now()+(+r.expires_in||3600)*1000; keepTok();''')
rep('''  async function chooseAudio(onPicked){
    await signIn();''', '''  async function chooseAudio(onPicked){
    await signIn();
    await ensureCloud();''')
rep('''    const r=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(doc.id)+"?alt=media",{ headers:{ Authorization:"Bearer "+token } });
    if(!r.ok) throw new Error("HTTP "+r.status);
    const b=await r.blob();
    return new File([b], doc.name, { type:doc.mimeType||mimeFor(doc.name) });''', '''    const r=await fetch("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(doc.id)+"?alt=media",{ headers:{ Authorization:"Bearer "+token } });
    if(!r.ok) throw new Error("HTTP "+r.status);
    const b=await r.blob();
    const f=new File([b], doc.name, { type:doc.mimeType||mimeFor(doc.name) });
    f._gdoc=doc.id;   // si se guarda en Drive, se copia allí mismo en vez de volver a subirlo
    return f;''')
rep('''    token=null; expires=0; email=""; DEV.gEmail=""; persistDev();
  }
  return { prepare, signIn, chooseAudio, signOut, get email(){ return email || DEV.gEmail || ""; }, get signedIn(){ return !!token && Date.now()<expires; } };''', '''    token=null; expires=0; email=""; DEV.gEmail=""; persistDev();
    try{ localStorage.removeItem("jinglera-gtok"); }catch(e){}
  }
  function expire(){ token=null; expires=0; try{ localStorage.removeItem("jinglera-gtok"); }catch(e){} }
  return { prepare, signIn, chooseAudio, signOut, expire, get token(){ return token && Date.now()<expires-30000 ? token : null; }, get email(){ return email || DEV.gEmail || ""; }, get signedIn(){ return !!token && Date.now()<expires-30000; } };''')

# ---------------- proveedor: Google Drive desde la web (API de Drive, permiso drive.file) ----------------
rep('''/* Para los botones: abre la sesión desde el propio toque y avisa de los errores */''', '''/* Google Drive desde la web: la app solo ve su propia carpeta Jinglera y los archivos que eliges en el selector */
function authError(){ const e=new Error(tr("Hay que volver a conectar con Google Drive")); e.auth=true; return e; }
async function gfetch(url, opts={}){
  const tok=GD.token; if(!tok) throw authError();
  let r;
  try{ r=await fetch(url, Object.assign({}, opts, { headers:Object.assign({}, opts.headers||{}, { Authorization:"Bearer "+tok }) })); }
  catch(e){ throw new Error(tr("Sin conexión con Google Drive")); }
  if(r.status===401){ GD.expire(); throw authError(); }
  if(!r.ok){ let m=""; try{ m=(await r.json()).error.message; }catch(_){} throw new Error("Google Drive "+r.status+(m?": "+m:"")); }
  return r;
}
function GDriveProvider(){
  const API="https://www.googleapis.com/drive/v3/files", UP="https://www.googleapis.com/upload/drive/v3/files";
  const FIELDS="id,name,mimeType,size,modifiedTime,parents,trashed";
  const FOLDER="application/vnd.google-apps.folder";
  const P = { kind:"drive", web:true, label:"Google Drive · "+ROOT_NAME, rootId:DEV.gRootId||"", panelIds:[] };
  const q = v => "'"+String(v).replace(/\\\\/g,"\\\\\\\\").replace(/'/g,"\\\\'")+"'";
  const meta = f => ({ name:f.name, id:f.id, size:+f.size||0, mtime:f.modifiedTime||"" });
  async function list(query){
    let out=[], tok="", guard=0;
    do{ const u=API+"?q="+encodeURIComponent(query)+"&fields="+encodeURIComponent("nextPageToken,files("+FIELDS+")")+"&pageSize=1000&spaces=drive"+(tok?"&pageToken="+encodeURIComponent(tok):"");
      const j=await (await gfetch(u)).json(); out=out.concat(j.files||[]); tok=j.nextPageToken||""; } while(tok && ++guard<30);
    return out;
  }
  async function create(m){ return (await gfetch(API+"?fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(m) })).json(); }
  async function patch(id, m, extra=""){ return (await gfetch(API+"/"+encodeURIComponent(id)+"?fields="+FIELDS+extra, { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:JSON.stringify(m||{}) })).json(); }
  async function upload(m, blob, mime){
    if(blob.size <= 4*1024*1024){
      const b="jg"+uid();
      const body=new Blob(["--"+b+"\\r\\nContent-Type: application/json; charset=UTF-8\\r\\n\\r\\n"+JSON.stringify(m)+"\\r\\n--"+b+"\\r\\nContent-Type: "+mime+"\\r\\n\\r\\n", blob, "\\r\\n--"+b+"--"]);
      return (await gfetch(UP+"?uploadType=multipart&fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"multipart/related; boundary="+b }, body })).json();
    }
    const init=await gfetch(UP+"?uploadType=resumable&fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json; charset=UTF-8", "X-Upload-Content-Type":mime }, body:JSON.stringify(m) });
    const loc=init.headers.get("Location"); if(!loc) throw new Error(tr("Google Drive no aceptó la subida"));
    const r=await fetch(loc, { method:"PUT", headers:{ "Content-Type":mime }, body:blob });
    if(!r.ok) throw new Error("Google Drive "+r.status);
    return r.json();
  }
  async function ensureRoot(){
    if(P.rootId){ try{ const m=await (await gfetch(API+"/"+encodeURIComponent(P.rootId)+"?fields=id,trashed")).json(); if(m.id && !m.trashed) return P.rootId; }catch(e){ if(e.auth) throw e; } }
    const found=await list("name = "+q(ROOT_NAME)+" and mimeType = '"+FOLDER+"' and 'root' in parents and trashed = false");
    P.rootId = found.length ? found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime)))[0].id : (await create({ name:ROOT_NAME, mimeType:FOLDER, parents:["root"] })).id;
    DEV.gRootId=P.rootId; persistDev(); return P.rootId;
  }
  P.origin = async () => "gdrive:"+(await ensureRoot());
  P.scan = async () => {
    await ensureRoot();
    const kids = await list(q(P.rootId)+" in parents and trashed = false");
    const folders = kids.filter(f=>f.mimeType===FOLDER && !/^[_.]/.test(f.name));
    const panels = kids.filter(f=>f.name==="jinglera.json").sort((a,b)=>String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
    P.panelIds = panels.map(f=>f.id);
    let panel=null;
    if(panels.length){ try{ panel = await (await gfetch(API+"/"+encodeURIComponent(panels[0].id)+"?alt=media")).json(); }catch(e){ if(e.auth) throw e; console.warn("jinglera.json", e); } }
    const pages = folders.map(f=>({ name:f.name, id:f.id, files:[] }));
    const byId = new Map(pages.map(x=>[x.id,x]));
    for(let i=0;i<pages.length;i+=20){
      const chunk=pages.slice(i,i+20);
      const res=await list("("+chunk.map(x=>q(x.id)+" in parents").join(" or ")+") and trashed = false and mimeType != '"+FOLDER+"'");
      for(const f of res){ const pg=(f.parents||[]).map(id=>byId.get(id)).find(Boolean); if(pg && (isAudioName(f.name) || /^audio\\//.test(f.mimeType||""))) pg.files.push(meta(f)); }
    }
    return { pages, panel };
  };
  P.fetchFile = async (page, t) => new Blob([await (await gfetch(API+"/"+encodeURIComponent(t.driveId)+"?alt=media")).blob()], { type:mimeFor(t.file) });
  P.addFile = async (page, blob, name) => {
    if(!page.driveId) throw new Error("El panel no tiene carpeta en Drive");
    if(blob && blob._gdoc){
      // elegido en Google Drive: se copia dentro de Drive, sin volver a subirlo
      try{ return meta(await (await gfetch(API+"/"+encodeURIComponent(blob._gdoc)+"/copy?fields="+FIELDS, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ name, parents:[page.driveId] }) })).json()); }
      catch(e){ if(e.auth) throw e; }
    }
    return meta(await upload({ name, parents:[page.driveId] }, blob, mimeFor(name)));
  };
  P.moveFile = async (t, from, to) => {
    if(!t.driveId || !to.driveId) return { name:t.file, id:t.driveId };
    let prev = from && from.driveId;
    if(!prev){ const m=await (await gfetch(API+"/"+encodeURIComponent(t.driveId)+"?fields=parents")).json(); prev=(m.parents||[]).join(","); }
    await patch(t.driveId, {}, "&addParents="+encodeURIComponent(to.driveId)+(prev?"&removeParents="+encodeURIComponent(prev):""));
    return { name:t.file, id:t.driveId };
  };
  P.trashFile = async (t) => { if(t.driveId) await patch(t.driveId, { trashed:true }); };
  P.createPage = async (folder) => { await ensureRoot(); const f=await create({ name:folder, mimeType:FOLDER, parents:[P.rootId] }); return { id:f.id, name:f.name||folder }; };
  P.renamePage = async (page, folder) => { if(page.driveId) await patch(page.driveId, { name:folder }); return { id:page.driveId, name:folder }; };
  P.trashPage = async (page) => { if(page.driveId) await patch(page.driveId, { trashed:true }); };
  P.writePanel = async (json) => {
    await ensureRoot();
    const blob=new Blob([json], { type:"application/json" });
    if(P.panelIds[0]){
      try{ await gfetch(UP+"/"+encodeURIComponent(P.panelIds[0])+"?uploadType=media&fields=id", { method:"PATCH", headers:{ "Content-Type":"application/json" }, body:blob }); }
      catch(e){ if(e.auth) throw e; P.panelIds=[]; }
    }
    if(!P.panelIds[0]) P.panelIds=[(await upload({ name:"jinglera.json", parents:[P.rootId], mimeType:"application/json" }, blob, "application/json")).id];
    for(const id of P.panelIds.slice(1)){ try{ await patch(id, { trashed:true }); }catch(e){} }
    P.panelIds=P.panelIds.slice(0,1);
  };
  return P;
}
/* Guardar en Google Drive (web): se activa al iniciar sesión con Google y lo que haya en este dispositivo se copia allí */
async function ensureCloud(){
  if(!GDRIVE_OK || !GD.signedIn) return;
  if(DEV.source!=="auto" && DEV.source!=="gdrive") return;
  if(provider && provider.web && status.state!=="err") return;
  DEV.gStore=true; DEV.source="auto"; persistDev();
  showProgress(tr("Conectando con Google Drive…"));
  try{ await connectSource(true); } finally { hideProgress(); }
}
/* Un toque: vuelve a conectar (Google pide confirmarlo cada hora como mucho) */
async function connectGoogle(){
  try{ await GD.signIn(); }catch(e){ toast(e.message===tr("Conectando con Google…") ? tr("Conectando con Google…")+" "+tr("Vuelve a tocar en un momento.") : tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); return false; }
  if(provider && provider.web){ UI.banner(null); await syncNow({ toast:true }); }
  else await ensureCloud();
  return true;
}
function googleBanner(){
  UI.banner(esc(tr("Tus jingles suenan desde este dispositivo. Conecta para guardar y traer los cambios de Google Drive.")), [[tr("Conectar"), ()=>connectGoogle(), true]]);
}
/* Para los botones: abre la sesión desde el propio toque y avisa de los errores */''')

# ---------------- conexión: la web usa Google Drive si se conectó alguna vez ----------------
rep('''  // 2) Carpeta del disco
  if((want==="auto"||want==="folder") && HAS_FSA){''', '''  // 2) Google Drive desde la web, con la sesión de Google
  if(GDRIVE_OK && ((want==="auto" && DEV.gStore) || want==="gdrive")){
    provider = GDriveProvider();
    if(!GD.signedIn){ setStatus("err", tr("Toca para conectar con Google Drive")); await clearStaleMissing(); googleBanner(); return; }
    setStatus("busy", tr("Conectando con Google Drive…"));
    await syncNow();
    if(status.state==="err") googleOrRetryBanner();
    return;
  }
  // 3) Carpeta del disco
  if((want==="auto"||want==="folder") && HAS_FSA){''')
rep('''let driveUnavailable = false;''', '''let driveUnavailable = false;
function googleOrRetryBanner(){
  if(provider && provider.web && !GD.signedIn) return googleBanner();
  UI.banner(esc(status.text), [["Reintentar", ()=>connectSource(true), true]]);
}''')
# guardar: si Google pide conectar otra vez, aviso con un botón (los cambios siguen aquí)
rep('''    catch(e){ console.error(e); setStatus("err","No se pudo guardar: "+errMsg(e)); if(!saveFailed){ saveFailed=true; backupLocal("No se pudo guardar en "+whereName()); } }''',
    '''    catch(e){ console.error(e);
      if(e.auth){ setStatus("err", tr("Toca para conectar con Google Drive")); googleBanner(); }
      else setStatus("err","No se pudo guardar: "+errMsg(e));
      if(!saveFailed){ saveFailed=true; backupLocal("No se pudo guardar en "+whereName()); } }''')
rep('''    try{ await provider.writePanel(panelJSON()); dirty=false;''', '''    try{ await provider.writePanel(panelJSON()); DEV.lastRemoteAt=S.updatedAt||0; dirty=false;''')
rep('''    setStatus("err", driveErrText(e));
  }
}''', '''    setStatus("err", e && e.auth ? tr("Toca para conectar con Google Drive") : driveErrText(e));
    if(e && e.auth) googleBanner();
  }
}''')
# cambios pendientes: solo se pregunta si Drive también cambió desde la última vez
rep('''      if(DEV.pending && remote && layoutSig(remote)!==layoutSig(S) && set().conflict!=="remote" && set().conflict!=="local"){''',
    '''      if(DEV.pending && remote && (remote.updatedAt||0) <= (DEV.lastRemoteAt||0)) layout = S;   // solo cambió este dispositivo
      else if(DEV.pending && remote && layoutSig(remote)!==layoutSig(S) && set().conflict!=="remote" && set().conflict!=="local"){''')
rep('''    if(changedFromRemote()){ await saveRemote(); } else { DEV.pending=false; persistDev(); }''', '''    if(changedFromRemote()){ await saveRemote(); } else { DEV.pending=false; DEV.lastRemoteAt=(remote&&remote.updatedAt)||0; persistDev(); }''')
rep('''const whereName = () => provider && provider.kind==="folder" ? "la carpeta" : "Drive";''', '''const whereName = () => provider && provider.kind==="folder" ? "la carpeta" : provider && provider.web ? "Google Drive" : "Drive";''')
# al volver a la app, traer lo que haya cambiado en otro dispositivo
rep('''document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="hidden" && dirty && set().autosave) saveRemote(); });''',
    '''document.addEventListener("visibilitychange", ()=>{
  if(document.visibilityState==="hidden" && dirty && set().autosave) saveRemote();
  if(document.visibilityState==="visible" && provider && provider.web && GD.signedIn && !dirty && !saving && Date.now()-lastAutoSync>30000){ lastAutoSync=Date.now(); syncNow(); }
});
let lastAutoSync=Date.now();''')
rep('''  if(GDRIVE_OK) setTimeout(()=>GD.prepare().catch(()=>{}), 1500);''', '''  if(GDRIVE_OK) setTimeout(()=>GD.prepare().catch(()=>{}), DEV.gStore ? 0 : 1500);''')

# ---------------- cuenta y ajustes ----------------
rep('''  if(HAS_CLAUDE && IN_FRAME) return "Google Drive de tu cuenta de Claude (carpeta "+ROOT_NAME+")";''', '''  if(HAS_CLAUDE && IN_FRAME) return "Google Drive de tu cuenta de Claude (carpeta "+ROOT_NAME+")";
  if(provider.web) return tr("Google Drive de {1} (carpeta {2})", GD.email || "—", ROOT_NAME);''')
rep('''  DEV.driveRootId=""; DEV.appCopySig="";''', '''  if(provider && provider.web) GD.signOut();
  DEV.driveRootId=""; DEV.appCopySig=""; DEV.gStore=false; DEV.gRootId="";''')
rep('''<span class="hint">Sirve para elegir audios de tu Google Drive. La app solo ve los archivos que eliges en el selector de Google, nunca el resto de tu Drive.</span>''',
    '''<span class="hint">Con la sesión iniciada, tus paneles, ajustes y audios se guardan en la carpeta Jinglera de tu Drive y aparecen en todos los dispositivos donde inicies sesión. La app solo ve esa carpeta y los archivos que eliges en el selector de Google, nunca el resto de tu Drive.</span>''')
rep('''          $("#s-gin",sh).onclick=async()=>{ try{ await GD.signIn(); drawG(); }catch(e){ toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); } };
          $("#s-gout",sh).onclick=()=>{ GD.signOut(); drawG(); toast("Sesión cerrada"); };''', '''          $("#s-gin",sh).onclick=async()=>{ if(await connectGoogle()){ drawG(); close(); } };
          $("#s-gout",sh).onclick=async()=>{ GD.signOut(); drawG(); if(provider && provider.web){ DEV.gStore=false; DEV.source="local"; persistDev(); close(); await connectSource(true); } toast(tr("Sesión cerrada. Tus jingles siguen en este dispositivo y en tu Drive.")); };''')
rep('''<option value="auto">Automático</option>${HAS_CLAUDE&&IN_FRAME?'<option value="drive">Google Drive (dentro de Claude)</option>':\'\'}''',
    '''<option value="auto">Automático</option>${HAS_CLAUDE&&IN_FRAME?'<option value="drive">Google Drive (dentro de Claude)</option>':GDRIVE_OK?'<option value="gdrive">Google Drive</option>':\'\'}''')
rep('''if(so.value==="folder" && !(await IDB.get("kv","folder"))) return chooseFolder(); await connectSource(true); };''',
    '''if(so.value==="folder" && !(await IDB.get("kv","folder"))) return chooseFolder(); if(so.value==="gdrive"){ DEV.source="auto"; persistDev(); return connectGoogle(); } await connectSource(true); };''')

# ---------------- menú de arriba ----------------
rep('''  const toLib = async fs => { if(fs.length){ await addToLibrary(fs); librarySheet(); } };
  const items = [''', '''  const toLib = async fs => { if(fs.length){ await addToLibrary(fs); librarySheet(); } };
  const needG = provider && provider.web && !GD.signedIn;
  const items = [
    needG ? { label:"Conectar con Google Drive", run: ()=>connectGoogle() } : null,
    GDRIVE_OK && !(provider && provider.web) ? { label:"Guardar todo en Google Drive…", run: ()=>connectGoogle() } : null,
    needG || (GDRIVE_OK && !(provider && provider.web)) ? "-" : null,''')

# ---------------- bienvenida: primero la nube ----------------
rep('''      <button class="wcard pri" id="w-files"><i>${ICON.wfile}</i><b>Elegir archivos</b><span>Audios de este dispositivo. Van a los huecos libres de este panel.</span></button>
      <button class="wcard" id="w-dir"><i>${ICON.wfolder}</i><b>Elegir una carpeta</b><span>Si tiene subcarpetas, cada una se convierte en un panel con sus audios.</span></button>
      ${GDRIVE_OK ? `<button class="wcard" id="w-gd"><i>${ICON.wdrive}</i><b>Desde Google Drive</b><span>Inicia sesión y elige audios de tu Drive. Van a este panel.</span></button>` : ''}
      <button class="wcard" id="w-lib"><i>${ICON.wlib}</i><b>A la Biblioteca</b><span>Guárdalos sin colocarlos todavía y pásalos luego a los paneles que quieras.</span></button>''', '''      ${GDRIVE_OK && !(provider && provider.web && GD.signedIn) ? `<button class="wcard pri" id="w-cloud"><i>${ICON.wdrive}</i><b>Conectar con Google Drive</b><span>Tus paneles, ajustes y audios se guardan en tu Drive y aparecen en todos tus dispositivos. Solo hay que hacerlo una vez en cada uno.</span></button>` : ''}
      <button class="wcard${GDRIVE_OK && !(provider && provider.web && GD.signedIn) ? '' : ' pri'}" id="w-files"><i>${ICON.wfile}</i><b>Añadir a este panel</b><span>${GDRIVE_OK ? 'Audios de este dispositivo o de tu Google Drive. Van a los huecos libres.' : 'Audios de este dispositivo. Van a los huecos libres de este panel.'}</span></button>
      <button class="wcard" id="w-lib"><i>${ICON.wlib}</i><b>A la Biblioteca</b><span>Guárdalos sin colocarlos todavía y pásalos luego a los paneles que quieras.</span></button>
      <button class="wcard" id="w-dir"><i>${ICON.wfolder}</i><b>Elegir una carpeta</b><span>Si tiene subcarpetas, cada una se convierte en un panel con sus audios.</span></button>''')
rep('''  $("#w-files",w).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ rm(); addFiles(S.pages[cur], fs); } };''', '''  // con Google Drive disponible, cada opción deja elegir de dónde vienen los audios
  const from = (el, done, folder) => {
    if(!GDRIVE_OK) return pickFiles(true).then(fs=>{ if(fs.length) done(fs); });
    popMenu(el, "", [
      { label:"De este dispositivo…", run: async()=>{ const fs=await pickFiles(true); if(fs.length) done(fs); } },
      folder ? { label:"Una carpeta de este dispositivo…", run: async()=>{ const fs=await pickFolderFiles(); if(fs.length) done(fs); } } : null,
      { label:"De Google Drive…", run: async()=>{ const fs=await fromGoogleDrive(()=>rm()); if(fs.length) done(fs); } }
    ].filter(Boolean));
  };
  $("#w-files",w).onclick=e=>from(e.currentTarget, fs=>{ rm(); addFiles(S.pages[cur], fs); });
  const wc=$("#w-cloud",w); if(wc) wc.onclick=async()=>{ if(await connectGoogle()){ rm(); maybeWelcome(); } };''')
rep('''  const wg=$("#w-gd",w); if(wg) wg.onclick=async()=>{ const fs=await fromGoogleDrive(()=>rm()); if(fs.length){ rm(); addFiles(S.pages[cur], fs); } };\n''', '')
rep('''  $("#w-lib",w).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ rm(); await addToLibrary(fs); librarySheet(); } };''',
    '''  $("#w-lib",w).onclick=e=>from(e.currentTarget, async fs=>{ rm(); await addToLibrary(fs); librarySheet(); }, true);''')

s = s.replace('@@I18N@@', I18N_BLOCK)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
