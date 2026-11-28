# 0.14.0: un solo panel «Tus jingles» (dónde se guardan, añadir, copias); confirmación al conectar;
# arreglo: «Iniciar sesión» no conectaba si antes se había elegido «Solo este navegador»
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
def cut(start, end):
    global s
    assert s.count(start) == 1, start[:80]
    i = s.index(start); j = s.index(end, i)
    s = s[:i] + s[j:]

rep('const APP_VERSION = "0.13.0";', 'const APP_VERSION = "0.14.0";')

# ---------------- conectar con Google: explícito siempre conecta, y se confirma ----------------
rep('''async function ensureCloud(){
  if(!GDRIVE_OK || !GD.signedIn) return;
  if(DEV.source!=="auto" && DEV.source!=="gdrive") return;
  if(provider && provider.web && status.state!=="err") return;''', '''async function ensureCloud(force){
  if(!GDRIVE_OK || !GD.signedIn) return;
  if(!force && DEV.source!=="auto" && DEV.source!=="gdrive") return;   // eligió «Solo este dispositivo»: al elegir audios no se cambia solo
  if(provider && provider.web && status.state!=="err") return;
  const isNew = !(provider && provider.web);''')
rep('''  showProgress(tr("Conectando con Google Drive…"));
  try{ await connectSource(true); } finally { hideProgress(); }
}''', '''  showProgress(tr("Conectando con Google Drive…"));
  try{ await connectSource(true); } finally { hideProgress(); }
  if(isNew && provider && provider.web && status.state==="ok"){
    if(force) connectedDlg("Conectado a Google Drive", tr("Cuenta: {1}. Tus paneles, ajustes y audios se guardan en Mi unidad › {2} y se mantienen al día en todos los dispositivos donde conectes.", GD.email||"—", ROOT_NAME), provider.rootId);
    else toast(tr("Conectado a Google Drive ({1}): tus jingles se guardan allí.", GD.email||"—"));
  }
}
/* Confirmación visible al conectar una cuenta o una carpeta */
function connectedDlg(title, text, driveFolderId){
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f">'+(driveFolderId?'<button class="btn" id="cd-open">Ver la carpeta en Drive ↗</button>':'')+'<span style="flex:1"></span><button class="btn pri" id="cd-ok">Entendido</button></div>';
    $("h2",sh).textContent="✓ "+tr(title); $("p",sh).textContent=text;
    $("#cd-ok",sh).onclick=close;
    const o=$("#cd-open",sh); if(o) o.onclick=()=>{ openDriveFolder(driveFolderId); close(); };
  });
}
function openDriveFolder(id){ const a=document.createElement("a"); a.href="https://drive.google.com/drive/folders/"+encodeURIComponent(id); a.target="_blank"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); }''')
rep('''  if(provider && provider.web){ UI.banner(null); await syncNow({ toast:true }); }
  else await ensureCloud();
  return true;''', '''  if(provider && provider.web){ UI.banner(null); await syncNow(); if(status.state==="ok") toast(tr("Conectado de nuevo a Google Drive")); }
  else await ensureCloud(true);
  return true;''')
# carpeta del disco: confirmación
rep('''    provider = FolderProvider(h);
    UI.banner(null);
    await syncNow({toast:true});''', '''    provider = FolderProvider(h);
    UI.banner(null);
    await syncNow();
    if(status.state==="ok") connectedDlg("Carpeta conectada", tr("«{1}»: tus paneles y audios se guardan en esta carpeta, una subcarpeta por panel, más jinglera.json con la disposición y los ajustes.", h.name));''')

# ---------------- panel «Tus jingles» ----------------
cut('function syncMenu(anchor){', 'async function backupsSheet(){')
cut('function sourceMenu(anchor){', '/* ---------------------- pulsación larga genérica ---------------------- */')
rep('''/* ---------------------- pulsación larga genérica ---------------------- */''', '''/* ---------------------- «Tus jingles»: dónde se guardan, añadir y copias ---------------------- */
function whereNow(){
  const inClaude = HAS_CLAUDE && IN_FRAME;
  const k = provider ? (provider.web ? "gdrive" : provider.kind) : "local";
  if(k==="gdrive") return { k, title: GD.signedIn ? tr("Google Drive · {1}", GD.email||"—") : tr("Google Drive (sin conectar)"),
    hint: GD.signedIn ? tr("Se guarda solo en Mi unidad › {1} y se mantiene al día en todos los dispositivos donde conectes.", ROOT_NAME) : tr("Tus jingles suenan desde este dispositivo. Conecta para guardar y traer los cambios.") };
  if(k==="drive") return { k, title:"Google Drive (desde Claude)", hint: tr("Se guarda solo en Mi unidad › {1} con el Google Drive conectado a tu cuenta de Claude.", ROOT_NAME) };
  if(k==="folder") return { k, title: tr("Carpeta «{1}»", provider.root ? provider.root.name : ""), hint: tr("Se guarda sola en esa carpeta de este ordenador: una subcarpeta por panel y jinglera.json con la disposición.") };
  return { k:"local", title: tr("Solo en este dispositivo"), hint: GDRIVE_OK ? tr("Se guarda en este navegador. Conecta Google Drive para tenerlo también en tus otros dispositivos y no perderlo si se borra el navegador.") : tr("Se guarda en este navegador. Usa las copias de seguridad para no perderlo si se borra el navegador.") };
}
function dataSheet(){
  const inClaude = HAS_CLAUDE && IN_FRAME;
  openSheet((sh, close)=>{
    const w = whereNow();
    const opts = [ inClaude ? ["drive","Google Drive (desde Claude)"] : GDRIVE_OK ? ["gdrive","Google Drive"] : null,
      HAS_FSA && !inClaude ? ["folder","Una carpeta de este ordenador"] : null, ["local","Solo este dispositivo"] ].filter(Boolean);
    sh.innerHTML=`<div class="sh-h"><h2>Tus jingles</h2></div>
      <div class="sh-b">
        <div class="grp"><h3>Dónde se guardan</h3>
          <div class="where"><i class="${w.k==="local"?"":status.state==="err"?"err":"ok"}"></i><div><b data-notr></b><span></span></div></div>
          <div class="row"><span class="lb"></span><div class="ctl" id="dd-acts"></div></div>
          <div class="row"><label for="dd-src">Guardar en<span class="hint">Al cambiar, tus paneles y audios se llevan al nuevo sitio y no se borra nada del anterior. Antes se guarda una copia.</span></label><div class="ctl"><select id="dd-src">${opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></div></div>
        </div>
        <div class="grp"><h3>Añadir jingles</h3>
          <div class="row"><span class="lb">A un panel o a la Biblioteca<span class="hint">Desde este dispositivo, una carpeta${GDRIVE_OK?" o Google Drive":""}, o abriendo una copia. Las mismas opciones que al empezar.</span></span><div class="ctl"><button class="btn pri" id="dd-add">Añadir…</button></div></div>
        </div>
        <div class="grp"><h3>Copias de seguridad</h3>
          <div class="row"><span class="lb">Automáticas<span class="hint">La app guarda una copia sola unos segundos después de cada cambio, con sus audios, en este dispositivo.</span></span><div class="ctl"><button class="btn" id="dd-bk">Ver copias…</button></div></div>
          <div class="row"><span class="lb">En un archivo<span class="hint">Un .zip con tus paneles, la Biblioteca y todos los audios, para guardarlo donde quieras o llevarlo a otro equipo.</span></span><div class="ctl"><button class="btn" id="dd-zip">Guardar…</button><button class="btn" id="dd-open">Abrir…</button></div></div>
        </div>
        ${provider && provider.scan ? `<details class="grp adv"><summary>Si algo no cuadra entre dispositivos</summary>
          <div class="note">Normalmente no hace falta: la app guarda cada cambio y trae lo nuevo al abrirse y al volver a ella.</div>
          <div class="row"><span class="lb">Comprobar ahora</span><div class="ctl"><button class="btn" id="dd-sync">Comprobar</button></div></div>
          <div class="row"><span class="lb">Quedarme con lo guardado allí<span class="hint">Sustituye lo de este dispositivo (antes se guarda una copia)</span></span><div class="ctl"><button class="btn" id="dd-pull">Recargar</button></div></div>
          <div class="row"><span class="lb">Quedarme con lo de este dispositivo<span class="hint">Lo guarda allí encima de lo que haya</span></span><div class="ctl"><button class="btn" id="dd-push">Guardar aquí allí</button></div></div>
        </details>` : ""}
      </div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="dd-x">Cerrar</button></div>`;
    $(".where b",sh).textContent=w.title; $(".where span",sh).textContent=w.hint;
    const acts=$("#dd-acts",sh); const btn=(label, fn, pri)=>{ const b=document.createElement("button"); b.className="btn"+(pri?" pri":""); b.textContent=label; b.onclick=fn; acts.appendChild(b); };
    if(w.k==="gdrive" && !GD.signedIn) btn("Conectar", ()=>{ close(); connectGoogle(); }, true);
    if(w.k==="local" && GDRIVE_OK) btn("Conectar con Google Drive", ()=>{ close(); connectGoogle(); }, true);
    if((w.k==="gdrive"||w.k==="drive") && provider.rootId) btn("Ver la carpeta en Drive ↗", ()=>openDriveFolder(provider.rootId));
    if(w.k==="gdrive" && GD.signedIn) btn("Cerrar sesión", async()=>{ close(); GD.signOut(); DEV.gStore=false; DEV.source="local"; persistDev(); await connectSource(true); toast("Sesión cerrada. Tus jingles siguen en este dispositivo y en tu Drive."); });
    if(w.k==="folder") btn("Cambiar de carpeta…", ()=>{ close(); chooseFolder(); });
    if(w.k==="drive") btn("Permisos de esta app…", async()=>{ try{ const pm=await window.claude.use("permissions"); if(!pm) throw 0; await pm.manage(); }catch(e){ toast("Abre los permisos desde el menú del artefacto en Claude", true); } });
    if(!acts.children.length) acts.parentElement.remove();
    const src=$("#dd-src",sh); src.value=w.k;
    src.onchange=async()=>{
      const v=src.value; close();
      await backupLocal("Antes de cambiar dónde se guarda");
      if(v==="gdrive"){ DEV.source="auto"; persistDev(); return connectGoogle(); }
      if(v==="drive"){ DEV.source="drive"; persistDev(); return connectSource(true); }
      if(v==="folder"){ return chooseFolder(); }
      DEV.source="local"; DEV.gStore=false; persistDev(); await connectSource(true);
      toast(tr("Ahora se guarda solo en este dispositivo. Lo que había en {1} sigue allí.", w.title));
    };
    $("#dd-add",sh).onclick=()=>{ close(); showWelcome(true); };
    $("#dd-bk",sh).onclick=()=>{ close(); backupsSheet(); };
    $("#dd-zip",sh).onclick=()=>exportZip();
    $("#dd-open",sh).onclick=()=>{ close(); openCopyFile(); };
    const d1=$("#dd-sync",sh); if(d1) d1.onclick=()=>{ close(); syncNow({ toast:true }); };
    const d2=$("#dd-pull",sh); if(d2) d2.onclick=()=>{ close(); syncNow({ direction:"pull", toast:true }); };
    const d3=$("#dd-push",sh); if(d3) d3.onclick=()=>{ close(); syncNow({ direction:"push", toast:true }); };
    $("#dd-x",sh).onclick=close;
  });
}

/* ---------------------- pulsación larga genérica ---------------------- */''')
rep('''.wcard:hover{border-color:var(--accent)}''', '''.wcard:hover{border-color:var(--accent)}
.where{display:flex;gap:12px;align-items:flex-start;padding:4px 0 8px}
.where i{flex:none;width:12px;height:12px;border-radius:50%;margin-top:5px;background:var(--muted)}
.where i.ok{background:#2b8a3e}.where i.err{background:#e67700}
.where b{display:block;font-size:16px}.where span{color:var(--muted);font-size:13px;line-height:1.4}
details.adv summary{cursor:pointer;color:var(--muted);font-size:13px;padding:6px 0}''')
# barra de arriba: un solo indicador, sin botón de sincronizar
rep('''        <button class="ib" id="syncbtn" title="Comprobar cambios y más opciones" hidden>${ICON.sync}</button>\n''', '')
rep('''  const syb=$("#syncbtn"); if(syb) syb.hidden = !(provider && provider.scan);\n''', '')
rep('''    $("#syncbtn").onclick=()=>syncMenu($("#syncbtn"));\n''', '')
rep('''    $("#st").onclick=()=>sourceMenu($("#st"));''', '''    $("#st").onclick=()=>dataSheet();''')
rep('''<button class="chip" id="st" title="Dónde se guarda, añadir audios y copias de seguridad"></button>''', '''<button class="chip" id="st" title="Tus jingles: dónde se guardan, añadir y copias de seguridad"></button>''')

# ---------------- bienvenida también a mano ----------------
rep('''function maybeWelcome(){ if(isAllEmpty()) showWelcome(); }
function showWelcome(){''', '''function maybeWelcome(){ if(isAllEmpty()) showWelcome(); }
function showWelcome(manual){''')
rep('''    <h1>Empieza cargando tus jingles</h1>''', '''    <h1>${manual ? "Añadir jingles" : "Empieza cargando tus jingles"}</h1>''')

# ---------------- Ajustes · Datos: lo de guardar pasa a «Tus jingles» ----------------
cut('''        ${GDRIVE_OK ? `<div class="grp"><h3>Cuenta de Google</h3>''', '''        <div class="grp"><h3>Formato de audio</h3>''')
rep('''        <div class="grp"><h3>Formato de audio</h3>''', '''        <div class="grp"><h3>Dónde se guardan</h3>
        <div class="row"><span class="lb" id="s-where" data-notr></span><div class="ctl"><button class="btn pri" id="s-data">Tus jingles…</button></div></div>
        </div>
        <div class="grp"><h3>Formato de audio</h3>''')
cut('''        <div class="grp"><h3>Dónde se guarda</h3>''', '''        <div class="grp"><h3>Guardado</h3>''')
cut('''        $("#s-where",sh).textContent=provider?provider.label:"—";''', '''        $("#s-conv",sh).onclick''')
rep('''        $("#s-conv",sh).onclick''', '''        $("#s-where",sh).textContent=whereNow().title;
        $("#s-data",sh).onclick=()=>{ close(); dataSheet(); };
        $("#s-conv",sh).onclick''')

# ---------------- ayuda ----------------
rep('''        <div><b>Indicador de arriba</b> (dónde se guarda): añadir audios a la Biblioteca y copias de seguridad. La app guarda sola una copia unos segundos después de cada cambio; desde ahí puedes volver a cualquiera, guardar todo en un archivo .zip o abrir uno.</div>''',
    '''        <div><b>Indicador de arriba</b> («Tus jingles»): dónde se guardan, añadir jingles y copias de seguridad. Todo se guarda solo; la app guarda también una copia unos segundos después de cada cambio.</div>''')

s = s.replace('@@I18N@@', I18N_BLOCK)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
