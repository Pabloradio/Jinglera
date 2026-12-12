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

