# 0.9.0: vaciar paneles, pantalla de inicio para cargar jingles, marca «Falta el archivo» discreta y traducida,
# aviso cuando Drive no está disponible dentro de Claude, y limpieza de marcas obsoletas en modo local.
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:90], s.count(a))
    s = s.replace(a, b)

rep('const APP_VERSION = "0.8.1";', 'const APP_VERSION = "0.9.0";')

# ---------- «Falta el archivo»: etiqueta pequeña y traducible ----------
rep('''.tile.missing::after{content:"Falta el archivo";position:absolute;top:6px;left:0;right:0;font-size:10px;font-weight:700;z-index:3}''',
    '''.tile.missing::after{content:attr(data-missing);position:absolute;top:6px;left:6px;max-width:calc(100% - 12px);font-size:10px;font-weight:700;z-index:3;
  background:var(--onair);color:#fff;border-radius:5px;padding:1px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}''')
rep('''d.innerHTML=tileHTML(t); if(t.missing) d.classList.add("missing");''',
    '''d.innerHTML=tileHTML(t); if(t.missing){ d.classList.add("missing"); d.dataset.missing=tr("Falta el archivo"); }''')
rep('''    d.classList.toggle("missing", !!t.missing);''', '''    d.classList.toggle("missing", !!t.missing); if(t.missing) d.dataset.missing=tr("Falta el archivo");''')

# ---------- dentro de Claude sin Drive: avisar en vez de pasar a local en silencio ----------
rep('''    if(want==="drive"){ toast("Google Drive no está disponible en esta vista", true); }
  }''', '''    toast("Google Drive no está disponible en esta vista", true);
    driveUnavailable = true;
  }''')
rep('''  provider = LocalProvider; setStatus("ok", LocalProvider.label);
  if(!HAS_CLAUDE || !IN_FRAME){
    const empty = S.pages.every(p=>!p.tiles.length);
    if(empty) showWelcome();
  }
}''', '''  provider = LocalProvider; setStatus("ok", LocalProvider.label);
  await clearStaleMissing();
  if(driveUnavailable) UI.banner(esc(tr("Google Drive no está disponible en esta vista"))+". "+esc(tr("Se muestran los jingles guardados en este dispositivo.")), [["Reintentar", ()=>{ driveUnavailable=false; connectSource(true); }, true]]);
}
let driveUnavailable = false;
/* En modo local no hay carpeta que comprobar: si el audio está guardado en este dispositivo, la casilla no está perdida */
async function clearStaleMissing(){
  const have = new Set((await IDB.keys("blobs"))||[]); let n=0;
  for(const t of S.pages.flatMap(p=>p.tiles).concat(S.library)) if(t.missing && t.blobKey && have.has(t.blobKey)){ t.missing=false; n++; }
  if(n){ persistLocal(); render(); }
}
const isAllEmpty = () => S.pages.every(p=>!p.tiles.length) && !S.library.length;
function maybeWelcome(){ if(isAllEmpty()) showWelcome(); }''')

# ---------- pantalla de inicio ----------
old = s[s.index('function showWelcome(){'):s.index('async function importBundleIfAny(){')]
new = '''function showWelcome(){
  if(document.getElementById("welcome")) return;
  const board=UI.board;
  const w=document.createElement("div"); w.className="empty-state"; w.id="welcome";
  w.innerHTML=`<div class="welcome" style="background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow)">
    <h1>Empieza cargando tus jingles</h1>
    <p>Elige audios de tu dispositivo: irán a los huecos de este panel. Si eliges una carpeta con subcarpetas, cada subcarpeta será un panel. También puedes arrastrarlos aquí desde el explorador de archivos.</p>
    <div class="acts">
      <button class="btn pri" id="w-files">Elegir archivos…</button>
      <button class="btn" id="w-dir">Elegir una carpeta…</button>
      <button class="btn" id="w-lib">Añadirlos a la Biblioteca…</button>
      ${HAS_FSA && !(HAS_CLAUDE&&IN_FRAME) ? '<button class="btn" id="w-folder">Abrir carpeta Jinglera…</button>' : ''}
      <button class="btn" id="w-close">Cerrar</button>
    </div>
  </div>`;
  board.appendChild(w);
  const rm=()=>w.remove();
  const f=$("#w-folder",w); if(f) f.onclick=()=>{ rm(); chooseFolder(); };
  $("#w-files",w).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ rm(); addFiles(S.pages[cur], fs); } };
  $("#w-dir",w).onclick=async()=>{ const fs=await pickFolderFiles(); if(fs.length){ rm(); addFolderFiles(fs); } };
  $("#w-lib",w).onclick=async()=>{ const fs=await pickFiles(true); if(fs.length){ rm(); await addToLibrary(fs); librarySheet(); } };
  $("#w-close",w).onclick=rm;
}
function pickFolderFiles(){
  return new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.webkitdirectory=true; i.multiple=true; i.onchange=()=>res([...i.files]); i.click(); });
}
/* Una carpeta elegida: si tiene subcarpetas con audios, cada una va a su propio panel */
async function addFolderFiles(files){
  const audio=files.filter(f=>isAudioName(f.name));
  if(!audio.length){ toast("No he encontrado audios en esa carpeta", true); return; }
  const groups=new Map();
  for(const f of audio){ const parts=(f.webkitRelativePath||f.name).split("/"); const sub=parts.length>=3 ? parts[parts.length-2] : ""; if(!groups.has(sub)) groups.set(sub,[]); groups.get(sub).push(f); }
  if(groups.size===1){ await addFiles(S.pages[cur], [...groups.values()][0]); return; }
  let first=true;
  for(const [sub,fs] of groups){
    let page;
    if(!sub) page=S.pages[cur];
    else if(first && !S.pages[cur].tiles.length){ page=S.pages[cur]; await renamePage(page, sub); }
    else { page=S.pages.find(x=>x.name===sub); if(!page){ await addPage(sub); page=S.pages[S.pages.length-1]; } }
    first=false;
    await addFiles(page, fs);
  }
}
/* ---------- empezar de nuevo ---------- */
async function emptyPanels(){
  const n=S.pages.reduce((a,p)=>a+p.tiles.filter(t=>!t.missing).length,0);
  if(!n){ toast("Los paneles ya están vacíos"); return; }
  if(!await confirmDlg("Vaciar los paneles", tr("Los {1} jingles de los paneles pasarán a la Biblioteca.", n), "Vaciar", "Cancelar")) return;
  checkpoint("Vaciar los paneles");
  for(const p of S.pages){ for(const t of [...p.tiles].sort((a,b)=>a.pos-b.pos)) if(!t.missing){ t.pos=-1; S.library.push(t); } p.tiles=[]; }
  Audio_.stopAll(5); touch(); render();
  toast("Paneles vaciados: los jingles están en la Biblioteca", false, { label:"Deshacer", fn:undo });
}
async function emptyEverything(){
  const all=S.pages.flatMap(p=>p.tiles.map(t=>[t,p])).concat(S.library.map(t=>[t,libRef()]));
  if(!all.length){ toast("No hay nada que vaciar"); return; }
  if(!await confirmDlg("Vaciar paneles y Biblioteca", tr("Se quitarán {1} jingle(s). Los archivos que subió la app irán a la papelera en unos segundos; los demás se quedarán donde están, ocultos.", all.length), "Quitar todo", "Cancelar")) return;
  checkpoint("Vaciar paneles y Biblioteca");
  Audio_.stopAll(5);
  for(const [t,p] of all){
    if(t.missing) continue;
    const key=fileKey(t,p);
    if(key && sessionAdded.has(key)) trashTileLater(t,p);
    else if(key && !S.ignored.includes(key)) S.ignored.push(key);
  }
  S.pages.forEach(p=>{ p.tiles=[]; }); S.library=[];
  touch(); render(); maybeWelcome();
  toast("Paneles y Biblioteca vaciados", false, { label:"Deshacer", fn:undo });
}
'''
s = s.replace(old, new)
rep('''  await connectSource(false);''', '''  await connectSource(false);
  maybeWelcome();''')

# ---------- ajustes: grupo «Empezar de nuevo» ----------
rep('''        <div class="grp"><h3>Mantenimiento</h3>''', '''        <div class="grp"><h3>Empezar de nuevo</h3>
        <div class="row"><span class="lb">Vaciar los paneles<span class="hint">Todos los jingles pasan a la Biblioteca. Los archivos no se tocan. Se puede deshacer.</span></span><div class="ctl"><button class="btn" id="s-empty">Vaciar…</button></div></div>
        <div class="row"><span class="lb">Vaciar paneles y Biblioteca<span class="hint">Quita todos los jingles de los paneles y de la Biblioteca. Los archivos que subió la app van a la papelera; los demás se quedan donde están, ocultos. Se puede deshacer.</span></span><div class="ctl"><button class="btn danger" id="s-emptyall">Vaciar…</button></div></div>
        </div>
        <div class="grp"><h3>Mantenimiento</h3>''')
rep('''        $("#s-bk",sh).onclick=()=>{ close(); backupsSheet(); };''', '''        $("#s-bk",sh).onclick=()=>{ close(); backupsSheet(); };
        $("#s-empty",sh).onclick=()=>{ close(); emptyPanels(); };
        $("#s-emptyall",sh).onclick=()=>{ close(); emptyEverything(); };''')

open(p, 'w', encoding='utf-8').write(s)
print('ok')
