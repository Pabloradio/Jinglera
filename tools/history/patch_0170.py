import re,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.16.1"','const APP_VERSION = "0.17.0"')
# ---------- CSS ----------
rep('.lib-ck{flex:none}','''.lib-ck{flex:none}
.lib-row{flex-wrap:wrap}
.lib-pans{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;padding:2px 0 2px 18px}
.pchip{border:1px solid var(--line);border-radius:999px;height:32px;padding:0 12px;background:var(--panel);color:var(--muted);font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.pchip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.pchip.on::before{content:"✓ "}''')
# ---------- Biblioteca: los paneles a la vista ----------
rep('''        r.innerHTML=(selMode?'<input type="checkbox" class="lib-ck">':'')+'<span class="sw0"></span><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button><button class="btn lib-pc" data-a="pan" data-notr></button>';''',
'''        r.innerHTML=(selMode?'<input type="checkbox" class="lib-ck">':'')+'<span class="sw0"></span><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button><div class="lib-pans"></div>';''')
rep('''        r.querySelector(".t span").textContent=(g.pages.length ? g.pages.map(p=>p.name).join(", ") : tr("Sin panel"))+(t.duration?" · "+fmtTime(t.duration):"");
        const pc=r.querySelector('[data-a=pan]'); pc.textContent=(g.pages.length===1 ? tr("1 panel") : g.pages.length ? tr("{1} paneles", g.pages.length) : tr("Sin panel"))+" ▾"; pc.title=tr("Elegir en qué paneles está");''',
'''        r.querySelector(".t span").textContent=(g.pages.length ? "" : tr("Sin panel")+(t.duration?" · ":""))+(t.duration?fmtTime(t.duration):"");
        const pans=r.querySelector(".lib-pans");
        S.pages.forEach(p=>{ const on=g.pages.includes(p); const c=document.createElement("button"); c.className="pchip"+(on?" on":""); c.dataset.a="pc"; c.setAttribute("data-notr",""); c.textContent=p.name;
          c.title = on ? tr("Quitar de «{1}»", p.name) : tr("Añadir a «{1}»", p.name); c.setAttribute("aria-pressed", on?"true":"false");
          c.onclick=()=>{ checkpoint((on?"Quitar de «":"Añadir a «")+p.name+"»");
            if(on) removeAudioFromPage(g.k, p); else placeInPanel(g.t, p);
            touch(); render(); preloadAround(); draw(); };
          pans.appendChild(c); });''')
rep('''          if(a && a.dataset.a==="pan"){ panelsDlg([g.k], draw); return; }''','''          if(a) return;''')
rep('Toca «Paneles» para elegir dónde está cada audio. Mantén pulsado un audio para seleccionar varios.','Toca un panel para poner o quitar el audio. Mantén pulsado un audio para seleccionar varios.')
# ---------- Google Drive: la carpeta Jinglera se reconoce esté donde esté ----------
rep('''    const found=await list("name = "+q(ROOT_NAME)+" and mimeType = '"+FOLDER+"' and 'root' in parents and trashed = false");
    P.rootId = found.length ? found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime)))[0].id : (await create({ name:ROOT_NAME, mimeType:FOLDER, parents:["root"] })).id;''',
'''    // marcada por la app: se encuentra aunque la muevas a otra carpeta de tu Drive
    let found=await list("appProperties has { key='jinglera' and value='root' } and mimeType = '"+FOLDER+"' and trashed = false");
    if(!found.length){ found=await list("name = "+q(ROOT_NAME)+" and mimeType = '"+FOLDER+"' and 'root' in parents and trashed = false");
      if(found.length){ found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime))); try{ await patch(found[0].id, { appProperties:{ jinglera:"root" } }); }catch(e){ if(e.auth) throw e; } } }
    P.rootId = found.length ? found.sort((a,b)=>String(a.modifiedTime).localeCompare(String(b.modifiedTime)))[0].id : (await create({ name:ROOT_NAME, mimeType:FOLDER, parents:["root"], appProperties:{ jinglera:"root" } })).id;''')
rep('''  /* Una sola consulta: fecha del último jinglera.json''','''  /* Dónde está la carpeta Jinglera: "" si está en Mi unidad, o "Carpeta › " / "… › Carpeta › " */
  P.where = async () => {
    await ensureRoot();
    const get = async (id, f) => (await gfetch(API+"/"+encodeURIComponent(id)+"?fields="+f)).json();
    const m=await get(P.rootId, "parents"); const pid=(m.parents||[])[0]; let rid="root";
    try{ rid=(await get("root","id")).id||"root"; }catch(e){ if(e.auth) throw e; }
    if(!pid || pid===rid || pid==="root") return "";
    try{ const p=await get(pid, "name,parents"); const up=(p.parents||[])[0]; return ((up && up!==rid && up!=="root") ? "… › " : "")+p.name+" › "; }
    catch(e){ if(e.auth) throw e; return "… › "; }
  };
  /* Mueve la carpeta Jinglera (con todo dentro) a otra carpeta de tu Drive */
  P.moveRoot = async (parentId) => {
    await ensureRoot();
    const m=await (await gfetch(API+"/"+encodeURIComponent(P.rootId)+"?fields=parents")).json(); const prev=(m.parents||[]).join(",");
    if(prev===parentId) return;
    await patch(P.rootId, {}, "&addParents="+encodeURIComponent(parentId)+(prev?"&removeParents="+encodeURIComponent(prev):""));
  };
  /* Una sola consulta: fecha del último jinglera.json''')
# selector de carpetas
rep('''  function signOut(){''','''  function pickFolder(){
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
  function signOut(){''')
rep('  return { prepare, signIn, chooseAudio, signOut,','  return { prepare, signIn, chooseAudio, chooseFolder, signOut,')
# ruta visible
rep('const DEVICE_DEFAULTS = { mode:"",','const DEVICE_DEFAULTS = { gPath:"", mode:"",')
rep('''tr("Se guarda solo en Mi unidad › {1} y se mantiene al día en todos los dispositivos donde conectes.", ROOT_NAME)''','''tr("Se guarda solo en Mi unidad › {1} y se mantiene al día en todos los dispositivos donde conectes.", (DEV.gPath||"")+ROOT_NAME)''')
rep('''tr("Cuenta: {1}. Tus paneles, ajustes y audios se guardan en Mi unidad › {2} y se mantienen al día en todos los dispositivos donde conectes.", GD.email||"—", ROOT_NAME), provider.rootId);''',
    '''tr("Cuenta: {1}. Tus paneles, ajustes y audios se guardan en Mi unidad › {2} y se mantienen al día en todos los dispositivos donde conectes.", GD.email||"—", (DEV.gPath||"")+ROOT_NAME), provider.rootId, true);''')
rep('''  if(isNew && provider && provider.web && status.state==="ok"){
    await GD.whoAmI();''','''  if(isNew && provider && provider.web && status.state==="ok"){
    await GD.whoAmI();
    try{ DEV.gPath=await provider.where(); persistDev(); }catch(e){}''')
rep('''function connectedDlg(title, text, driveFolderId){
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f">'+(driveFolderId?'<button class="btn" id="cd-open">Ver la carpeta en Drive ↗</button>':'')+''',
'''function connectedDlg(title, text, driveFolderId, canMove){
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f">'+(driveFolderId?'<button class="btn" id="cd-open">Ver la carpeta en Drive ↗</button>':'')+(canMove?'<button class="btn" id="cd-move">Cambiar de ubicación…</button>':'')+''')
rep('''    const o=$("#cd-open",sh); if(o) o.onclick=()=>{ openDriveFolder(driveFolderId); close(); };
  });
}''','''    const o=$("#cd-open",sh); if(o) o.onclick=()=>{ openDriveFolder(driveFolderId); close(); };
    const mv=$("#cd-move",sh); if(mv) mv.onclick=()=>{ close(); locationSheet(); };
  });
}
/* Dónde está la carpeta Jinglera en tu Drive; se puede mover a otra carpeta con todo dentro */
function locationSheet(){
  if(!(provider && provider.web)) return;
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2>Ubicación de la carpeta Jinglera</h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0" id="lc-now" data-notr></p><p class="note" style="margin:0">Todo lo de la app (paneles, ajustes, Biblioteca y audios) va dentro de esa carpeta. Puedes moverla a otra carpeta de tu Drive: se mueve con todo dentro y sigue funcionando en todos tus dispositivos.</p></div>'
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
    $("#lc-pick",sh).onclick=async()=>{ let f=null; try{ f=await GD.chooseFolder(); }catch(e){ toast(tr("No se pudo usar Google Drive: {1}", errMsg(e)), true); return; }
      if(!f) return;
      if(f.id===provider.rootId){ toast("Esa es la propia carpeta Jinglera: elige la carpeta donde quieres ponerla.", true); return; }
      move(f.id); };
    rb.onclick=()=>move("root");
    $("#lc-open",sh).onclick=()=>openDriveFolder(provider.rootId);
    $("#lc-x",sh).onclick=close;
  }, "small");
}''')
rep('''    if((w.k==="gdrive"||w.k==="drive") && provider.rootId) btn("Ver la carpeta en Drive ↗", ()=>openDriveFolder(provider.rootId));''',
    '''    if((w.k==="gdrive"||w.k==="drive") && provider.rootId) btn("Ver la carpeta en Drive ↗", ()=>openDriveFolder(provider.rootId));
    if(w.k==="gdrive" && GD.signedIn) btn("Cambiar de ubicación…", ()=>{ close(); locationSheet(); });''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
