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
  if(!on && Bars.editing()) Bars.setEditing(false);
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
    tx.textContent = Bars.editing() ? tr("Arrastra los iconos de las barras") : ids.length ? tr("{1} marcada(s)", ids.length) : tr("Editando: arrastra para mover, toca para marcar");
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
  const OVER=["eb-all","eb-rm","eb-pin","eb-opt","eb-lib","eb-redo","eb-bars"];   // «Barras» the last to go
  function fit(){
    const bar=$("#editbar"); if(!bar || !arranging) return;
    const more=$("#eb-more"), lib=$("#eb-lib");
    lib.dataset.off = Bars.off("lib") || Bars.inTop("lib") ? "" : "1";   // the Fonoteca button is already in sight (bottom or side bar)
    const be=Bars.editing(), TILE=["eb-all","eb-rm","eb-pin","eb-opt","eb-mv","eb-lib"];
    for(const id of OVER) $("#"+id).hidden = id==="eb-lib" && !!lib.dataset.off || be && TILE.includes(id);
    $("#eb-mv").hidden = be;   // arranging the bars: the tiles' actions step aside
    more.hidden=true;
    const t=$("#eb-t"), tooTight=()=>bar.scrollWidth>bar.clientWidth+1 || t.clientWidth<70;
    if(!tooTight()) return;
    more.hidden=false;
    for(const id of OVER){ const b=$("#"+id); if(b.hidden) continue; b.hidden=true; if(!tooTight()) break; }
  }
  function moreMenu(){
    const items=OVER.slice().reverse().map(id=>$("#"+id)).filter(b=>b.hidden && !(b.id==="eb-lib" && b.dataset.off) && !(Bars.editing() && ["eb-all","eb-rm","eb-pin","eb-opt","eb-lib"].includes(b.id)))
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

