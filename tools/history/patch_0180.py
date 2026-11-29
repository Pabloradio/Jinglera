import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.17.3"','const APP_VERSION = "0.18.0"')
# ---------- logo next to the name (it gets a red ring while something plays) ----------
rep('.brand .dot.live{background:var(--onair);box-shadow:0 0 0 4px color-mix(in srgb,var(--onair) 25%,transparent)}',
    '.brand .dot.live{background:var(--onair);box-shadow:0 0 0 4px color-mix(in srgb,var(--onair) 25%,transparent)}\n'
    '.brand .logo{width:26px;height:26px;flex:none;border-radius:7px;display:block;transition:box-shadow .15s}\n'
    '.brand .logo svg{width:100%;height:100%;display:block}\n'
    '.brand .logo.live{box-shadow:0 0 0 3px var(--onair)}\n'
    '#redobtn:disabled{opacity:.35;cursor:default}\n'
    '@media (max-width:640px){#redobtn:disabled{display:none}}\n'
    '.lib-row{-webkit-user-select:none;user-select:none}')
LOGO=('<svg viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="jglg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f76707"/><stop offset="1" stop-color="#d9480f"/></linearGradient></defs>'
      '<rect width="512" height="512" rx="112" fill="url(#jglg)"/><rect x="96" y="96" width="148" height="148" rx="30" fill="#14171c"/>'
      '<rect x="268" y="96" width="148" height="148" rx="30" fill="#fff" opacity=".9"/><rect x="96" y="268" width="148" height="148" rx="30" fill="#fff" opacity=".9"/>'
      '<rect x="268" y="268" width="148" height="148" rx="30" fill="#fff"/><path d="M150 130 L208 170 L150 210 Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/></svg>')
rep('<div class="brand"><span class="dot" id="livedot"></span><span class="bt">JINGLERA</span></div>',
    '<div class="brand"><span class="logo" id="livedot">'+LOGO+'</span><span class="bt">JINGLERA</span></div>')
# ---------- redo button next to undo ----------
rep('''  undo:'<svg''','''  redo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  undo:'<svg''')
rep('''        <button class="ib" id="undobtn" title="Deshacer" disabled>${ICON.undo}</button>''',
    '''        <button class="ib" id="undobtn" title="Deshacer" disabled>${ICON.undo}</button><button class="ib" id="redobtn" title="Rehacer" disabled>${ICON.redo}</button>''')
rep('''function updateUndoBtn(){
  const b=document.getElementById("undobtn"); if(!b) return;
  b.disabled=!hist.length;
  b.title = hist.length ? "Deshacer: "+hist[hist.length-1].label+" (Ctrl+Z). Mantén pulsado para rehacer" : (redoSt.length ? "Mantén pulsado para rehacer" : "Nada que deshacer");
  if(redoSt.length) b.disabled=false;
}''','''function updateUndoBtn(){
  const b=document.getElementById("undobtn"), r=document.getElementById("redobtn"); if(!b) return;
  b.disabled=!hist.length;
  b.title = hist.length ? tr("Deshacer: {1} (Ctrl+Z)", hist[hist.length-1].label) : tr("Nada que deshacer");
  if(r){ r.disabled=!redoSt.length; r.title = redoSt.length ? tr("Rehacer: {1} (Ctrl+Y)", redoSt[redoSt.length-1].label) : tr("Nada que rehacer"); }
}''')
rep('''    longPress($("#undobtn"), ()=>popMenu($("#undobtn"), "Historial", [
      { label: hist.length ? "Deshacer: "+hist[hist.length-1].label : "Nada que deshacer", disabled:!hist.length, run:undo },
      { label: redoSt.length ? "Rehacer: "+redoSt[redoSt.length-1].label : "Nada que rehacer", disabled:!redoSt.length, run:redo }
    ]), ()=>undo());''','''    longPress($("#undobtn"), ()=>popMenu($("#undobtn"), "Historial", [
      { label: hist.length ? "Deshacer: "+hist[hist.length-1].label : "Nada que deshacer", disabled:!hist.length, run:undo },
      { label: redoSt.length ? "Rehacer: "+redoSt[redoSt.length-1].label : "Nada que rehacer", disabled:!redoSt.length, run:redo },
      { label: "Recuperar una copia…", run:()=>backupsSheet() }
    ]), ()=>undo());
    $("#redobtn").onclick=()=>redo();''')
# ---------- swipe strip: by default only with trigger «on touch» ----------
rep('swipeZone:"always",      // strip','swipeZone:"down",        // strip')
rep('if(s.settings.showHandles==="all") s.settings.showHandles="corner"; s.settings.trigger="down"; s.settings.rev=3; }',
    'if(s.settings.showHandles==="all") s.settings.showHandles="corner"; s.settings.trigger="down"; s.settings.rev=3; }\n'
    '  if(!(s.settings.rev>=4)){ if(s.settings.swipeZone==="always") s.settings.swipeZone="down"; if(s.settings.conflict==="ask") s.settings.conflict="newest"; s.settings.rev=4; }')
# ---------- real conflicts: ask the first time, with «make it the default» ----------
rep('''        const local = await confirmDlg("Tienes cambios sin enviar",''','''        const { ok:local, remember } = await choiceDlg("Tienes cambios sin enviar",''')
rep('''          "Usar la de este dispositivo", "Usar la de "+whereName());
        layout = local ? S : remote;''','''          "Usar la de este dispositivo", "Usar la de "+whereName(), "Hacer siempre lo mismo (se puede cambiar en Ajustes → Datos y Drive)");
        layout = local ? S : remote;
        if(remember){ S.settings.conflict = local ? "local" : "remote"; if(remote) remote.settings.conflict = S.settings.conflict; }''')
rep('''  if(pol==="ask" && Math.abs(''','''  if(false && Math.abs(''')
rep('''${sel("conflict","Si la disposición guardada y la de este dispositivo no coinciden","",[["newest","Usar la más reciente"],["remote","Manda siempre la nube o la carpeta"],["local","Manda siempre este dispositivo"],["ask","Preguntarme"]])}''',
    '''${sel("conflict","Si la disposición guardada y la de este dispositivo no coinciden","Pasa cuando este dispositivo tiene cambios sin enviar y, mientras tanto, la disposición guardada también ha cambiado (por ejemplo, desde otro dispositivo). Si no hay cambios sin enviar, siempre se trae la más reciente.",[["newest","Preguntarme"],["remote","Usar siempre la guardada"],["local","Usar siempre la de este dispositivo"]])}''')
rep('''function promptDlg(title, value, okText="Guardar"){''','''/* Like confirmDlg, with a «remember» checkbox: resolves {ok, remember} */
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
function promptDlg(title, value, okText="Guardar"){''')
# ---------- backups: fewer, clearer, easier to recover ----------
rep('''    list.unshift({ at:Date.now(), reason, state:JSON.parse(JSON.stringify(S)) });
    await IDB.set("kv","backups", list.slice(0,40));''','''    list.unshift({ at:Date.now(), reason, state:JSON.parse(JSON.stringify(S)) });
    // at most 20, and nothing older than 30 days beyond the 5 most recent (audio is shared, never duplicated)
    const old=Date.now()-30*86400000;
    await IDB.set("kv","backups", list.filter((b,i)=>i<5 || b.at>old).slice(0,20));''')
rep('''    sh.innerHTML=`<div class="sh-h"><h2>Copias de seguridad</h2></div>
      <div class="sh-b">
        <div class="note">La app guarda sola una copia de tus paneles y tu Biblioteca unos segundos después de cada cambio, y otra antes de sustituirlos. Se guardan en este dispositivo con sus audios (las 40 últimas). Al restaurar una, lo que tienes ahora queda como otra copia.</div>
        <div class="row"><span class="lb">Copia en un archivo<span class="hint">Un .zip con tus paneles, la Biblioteca y todos los audios. Guárdalo donde quieras (otro disco, Drive, un pendrive) y ábrelo aquí o en otro equipo para recuperarlo todo.</span></span><div class="ctl"><button class="btn pri" id="bk-file">Guardar en un archivo…</button><button class="btn" id="bk-open">Abrir una copia…</button></div></div>
        <div id="bk-list" style="display:flex;flex-direction:column;gap:8px"></div>''','''    sh.innerHTML=`<div class="sh-h"><h2>Recuperar una copia</h2></div>
      <div class="sh-b">
        <p class="note" style="font-size:14px;margin:0">Sirven para volver atrás si algo sale mal, incluso después de cerrar la app, cuando ya no se puede deshacer. Elige una y pulsa «Recuperar»: tus paneles y la Biblioteca vuelven a como estaban entonces, y lo que tienes ahora se guarda antes como otra copia.</p>
        <div class="row"><span class="lb">Desde un archivo de copia (.zip)<span class="hint">El que guardaste con «Guardar una copia en un archivo», en este equipo o en otro.</span></span><div class="ctl"><button class="btn" id="bk-open">Abrir archivo…</button></div></div>
        <h3 style="margin:6px 0 0;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)">Copias automáticas de este dispositivo</h3>
        <p class="note" style="margin:0">La app guarda una sola unos segundos después de cada cambio y antes de sustituir tu disposición. Se quedan las 20 últimas (las de más de 30 días se borran solas); no ocupan casi nada porque no duplican los audios.</p>
        <div id="bk-list" style="display:flex;flex-direction:column;gap:8px"></div>''')
rep('''      <div class="sh-f"><button class="btn" id="bk-now">Guardar una copia ahora</button><span style="flex:1"></span><button class="btn pri" id="bk-x">Cerrar</button></div>`;
    $("#bk-file",sh).onclick=()=>exportZip();''','''      <div class="sh-f"><button class="btn" id="bk-now">Guardar una copia ahora</button><button class="btn" id="bk-file">Guardar en un archivo…</button><span style="flex:1"></span><button class="btn pri" id="bk-x">Cerrar</button></div>`;
    $("#bk-file",sh).onclick=()=>exportZip();''')
rep('''r.innerHTML='<div class="t"><b></b><span></span></div><button class="btn">Restaurar</button>';''','''r.innerHTML='<div class="t"><b></b><span></span></div><button class="btn">Recuperar</button>';''')
rep('''        if(!await confirmDlg("Restaurar esta copia","Tu disposición actual quedará guardada como otra copia.","Restaurar","Cancelar")) return;''',
    '''        if(!await confirmDlg("Recuperar esta copia","Tus paneles y la Biblioteca vuelven a como estaban en esta copia. Lo que tienes ahora se guarda antes como otra copia, y también puedes deshacerlo.","Recuperar","Cancelar")) return;''')
rep('''          <div class="row"><span class="lb">Automáticas<span class="hint">La app guarda una copia sola unos segundos después de cada cambio, con sus audios, en este dispositivo.</span></span><div class="ctl"><button class="btn" id="dd-bk">Ver copias…</button></div></div>
          <div class="row"><span class="lb">En un archivo<span class="hint">Un .zip con tus paneles, la Biblioteca y todos los audios, para guardarlo donde quieras o llevarlo a otro equipo.</span></span><div class="ctl"><button class="btn" id="dd-zip">Guardar…</button><button class="btn" id="dd-open">Abrir…</button></div></div>''',
'''          <div class="row"><span class="lb">Recuperar una copia<span class="hint">Vuelve a como estaban tus paneles antes de un cambio: desde las copias que la app guarda sola en este dispositivo o desde un archivo de copia.</span></span><div class="ctl"><button class="btn pri" id="dd-bk">Recuperar…</button></div></div>
          <div class="row"><span class="lb">Guardar una copia en un archivo<span class="hint">Un .zip con tus paneles, la Biblioteca y todos los audios, para guardarlo donde quieras o llevarlo a otro equipo.</span></span><div class="ctl"><button class="btn" id="dd-zip">Guardar…</button></div></div>''')
rep('''    $("#dd-open",sh).onclick=()=>{ close(); openCopyFile(); };\n''','')
rep('''<div class="row"><span class="lb">Copias locales de la disposición<span class="hint">Se guardan solas antes de sustituir tu disposición y cuando falla la conexión</span></span><div class="ctl"><button class="btn" id="s-bk">Ver copias…</button></div></div>''',
    '''<div class="row"><span class="lb">Recuperar una copia<span class="hint">Copias que la app guarda sola en este dispositivo después de cada cambio, o un archivo de copia (.zip)</span></span><div class="ctl"><button class="btn" id="s-bk">Recuperar…</button></div></div>''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
