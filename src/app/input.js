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
        if(en.isFile) en.file(f=>{ try{ f._path=(en.fullPath||"").replace(/^\//,""); }catch(e){} out.push(f); res(); }, ()=>res());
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
