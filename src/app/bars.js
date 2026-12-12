/* ----------------------------- bars ----------------------------- */
/* The bars as data (UI-4). Every control of the top, bottom and side bars is an item; a layout says, for each of the three
   sizes, which items go in which slot and in what order. Bars.place() puts the buttons there; an item that is in no slot is
   «off»: hidden, and its action is in the ⋮ menu (appMenu asks Bars.off).
   Sizes, decided by the space and not by the device: «low» (under 500 px high and wider than high: a phone held sideways,
   side bars), «phone» (up to 640 px wide), «wide» (the rest: tablets and computers).
   Slots: in the top bar «top0» (the show), «topA» (after the show), the panel name, «topB» (before ⋮), «topZ» (save, ⋮);
   in the bottom bar «botA» (before the tabs), the tabs, «botB», «botZ» (PARAR); «tp» inside the time bar (after the time);
   «left» and «right», the side bars. The slots are `display:contents`, so they do not change how the bars lay out.
   Phase 2 (0.61): in edit mode, «Barras» lets the user drag the icons within a bar, to another bar, or out (to the tray,
   or onto ⋮); the layout is kept per device and per size in DEV.bars (never in jinglera.json: a phone and a computer want
   different bars). The show, ⋮, PARAR and the time bar are fixed. */
const Bars = (() => {
  // item → element
  const EL = { show:".brand", lib:"#libbtn", add:"#addbtn", st:"#st", undo:"#undobtn", redo:"#redobtn", save:"#savebtn", fs:"#fsbtn",
    edit:"#editbtn", more:"#morebtn", inst:"#instbtn", tport:"#tport", loop:"#loopbtn", uni:"#unibtn", vol:"#volbox", stop:"#stopall" };
  const FIXED = ["show","more","stop","save","tport"];
  const MOVABLE = ["lib","add","st","undo","redo","fs","edit","inst","loop","uni","vol"];
  const DEFAULTS = {
    wide:  { top0:["show"], topA:["lib","add"], topB:["st","undo","redo","fs","edit"], topZ:["save","more"],
             botA:[], botB:["inst","tport","vol"], botZ:["stop"], tp:["loop","uni"], left:[], right:[] },
    phone: { top0:["show"], topA:[], topB:["st","edit"], topZ:["save","more"],
             botA:["lib"], botB:["inst","tport"], botZ:["stop"], tp:["loop","uni","vol"], left:[], right:[] },
    low:   { top0:[], topA:[], topB:[], topZ:["save"],
             botA:[], botB:["inst","tport"], botZ:[], tp:[], left:["show","st","lib","loop","uni"], right:["edit","more","vol","stop"] }
  };
  const SLOT = { top0:"#sl-top0", topA:"#sl-topA", topB:"#sl-topB", topZ:"#sl-topZ", botA:"#sl-botA", botB:"#sl-botB", botZ:"#sl-botZ",
    tp:"#sl-tp", left:"#sidel", right:"#sider" };
  // the slots the user arranges, per size (the others hold only fixed items)
  const EDITABLE = { wide:["topA","topB","botA","botB","tp","left","right"], phone:["topA","topB","botA","botB","tp"], low:["left","right","botA","botB","tp"] };
  let size = "", where = {}, editing = false;
  const sizeNow = () => matchMedia("(max-height:500px) and (orientation:landscape)").matches ? "low"
    : matchMedia("(max-width:640px)").matches ? "phone" : "wide";
  const clone = L => Object.fromEntries(Object.entries(L).map(([k,v])=>[k,[...v]]));
  /* the layout for a size: the default, with the user's arrangement of the editable slots on top. Anything the saved layout
     does not mention (an item added in a later version) stays where the default puts it; fixed items cannot be lost */
  function layout(s){
    const L=clone(DEFAULTS[s]), all=DEV.bars||{}, u=all[s] && typeof all[s]==="object" ? all[s] : null;
    // a phone upright and sideways shows the same buttons (only their places differ): one «off» list for both
    const shared = s!=="wide" && Array.isArray(all.mobileOff) ? all.mobileOff : null;
    if(!u && !shared) return L;
    const seen=new Set(), off=new Set(((shared || (u && u.off)) || []).filter(k=>MOVABLE.includes(k)));
    for(const slot of EDITABLE[s]){
      const list=u && Array.isArray(u[slot]) ? u[slot] : DEFAULTS[s][slot];
      L[slot]=list.filter(k=>MOVABLE.includes(k) && !seen.has(k) && !off.has(k) && seen.add(k));
    }
    // fixed items keep their default slot and their place in it
    for(const slot of EDITABLE[s]) DEFAULTS[s][slot].forEach((k,i)=>{ if(FIXED.includes(k)) L[slot].splice(Math.min(i, L[slot].length), 0, k); });
    if(s==="low"){ L.left=["show", ...L.left.filter(k=>k!=="show")]; L.right=[...L.right.filter(k=>k!=="stop"), "stop"]; }
    // new items, unknown to the saved layout: where the default has them
    for(const slot of EDITABLE[s]) DEFAULTS[s][slot].forEach(k=>{ if(MOVABLE.includes(k) && !seen.has(k) && !off.has(k)){ L[slot].push(k); seen.add(k); } });
    // shown on the other phone layout but in no slot of this one: at the end of the main bar (top on a phone, left side bar sideways)
    if(shared) for(const k of MOVABLE) if(!seen.has(k) && !off.has(k)){ const sl = s==="low" ? "left" : "topB"; L[sl].push(k); seen.add(k); }
    if(s==="low"){ L.left=["show", ...L.left.filter(k=>k!=="show")]; L.right=[...L.right.filter(k=>k!=="stop"), "stop"]; }
    return L;
  }
  function put(slot, items){
    const box=$(SLOT[slot]); if(!box) return;
    const els=items.map(k=>$(EL[k])).filter(Boolean);
    if(els.length===box.children.length && els.every((e,i)=>box.children[i]===e)) return;   // already there: touch nothing
    box.append(...els);
  }
  /* puts every item in its slot for the current size. In edit mode (tiles) it only acts when the size changes (the phone is
     turned): nothing moves under the finger while arranging. `force`: after the user moved an icon */
  function place(force){
    if(!$("#sl-top0")) return;
    const s=sizeNow();
    if(force || s!==size || !arranging){
      size=s; document.body.classList.toggle("low", s==="low");
      const L=layout(s), off=$("#sl-off"); where={};
      sides(s, L);
      for(const slot of Object.keys(SLOT)){ (L[slot]||[]).forEach(k=>where[k]=slot); put(slot, L[slot]||[]); }
      for(const k of Object.keys(EL)){ const e=$(EL[k]); if(!e) continue; const o=!where[k]; e.classList.toggle("bar-off", o); if(o && e.parentNode!==off) off.appendChild(e); }
      if(!editing) overflow(s, L);
      if(editing) tray();
    }
    EditSel.fit();
  }
  /* side bars on big screens (phase 3, 0.62): a side with icons is a bar beside the board; while arranging, both sides show,
     an empty one as a place to drop an icon («Suelta aquí…»), so a bar is born by dropping and goes when emptied */
  function sides(s, L){
    const b=document.body.classList, was=b.contains("sidebars");
    const l=s==="wide" && (L.left.length>0 || editing), r=s==="wide" && (L.right.length>0 || editing);
    b.toggle("sidebars", l || r); b.toggle("side-l", l); b.toggle("side-r", r);
    for(const id of ["#sidel","#sider"]){ const e=$(id); if(e) e.dataset.hint = tr("Suelta aquí un icono para crear una barra"); }
    if(was!==(l || r)) setTimeout(()=>window.dispatchEvent(new Event("resize")), 0);   // the board changed width: lay the tiles out again
  }
  /* what does not fit goes into ⋮, never squeezed: first the Fonoteca and «Añadir» move from next to the show to the bottom
     bar when the panel name would be left with under 150 px (as before 0.60), then the top bar's last icons go to ⋮ */
  function overflow(s, L){
    if(s==="low" || arranging) return;
    const top=$(".top"), pn=$(".top .pagename"); if(!top) return;
    if(s==="wide" && pn && pn.clientWidth<150 && L.topA.length){ const a=$(SLOT.botA); L.topA.forEach(k=>{ const e=$(EL[k]); if(e){ a.prepend(e); where[k]="botA"; } }); }
    const tooWide=()=>top.scrollWidth>top.clientWidth+1;
    const order=[...L.topB].reverse().concat([...L.topA].reverse()).filter(k=>MOVABLE.includes(k) && /^top/.test(where[k]||""));
    for(const k of order){ if(!tooWide()) break; const e=$(EL[k]); e.classList.add("bar-off"); $("#sl-off").appendChild(e); delete where[k]; }
  }

  /* ---------- arranging the bars (edit mode → «Barras») ---------- */
  function save(L){
    const u={ off:MOVABLE.filter(k=>!Object.values(L).some(v=>v.includes(k))) };
    for(const slot of EDITABLE[size]) u[slot]=L[slot].filter(k=>MOVABLE.includes(k));
    DEV.bars={ ...(DEV.bars||{}), [size]:u }; if(size!=="wide") DEV.bars.mobileOff=u.off; persistDev();
    if(!DEV.barsTold){ DEV.barsTold=1; persistDev(); toast(tr("Las barras se guardan en este dispositivo: el móvil y el ordenador pueden tener las suyas.")); }
  }
  function restore(){
    if(DEV.bars){ const b={...DEV.bars}; delete b[size]; if(size!=="wide") delete b.mobileOff; DEV.bars=b; persistDev(); }
    place(true); toast(tr("Barras como al principio"));
  }
  function tray(){
    const t=$("#bartray"), box=$("#bt-items"); if(!t || !box) return;
    const offs=MOVABLE.filter(k=>!where[k]).map(k=>$(EL[k])).filter(Boolean);
    offs.forEach(e=>{ e.classList.remove("bar-off"); box.appendChild(e); });
    $("#bt-empty").hidden=offs.length>0;
    document.querySelectorAll(".bar-it").forEach(e=>e.classList.remove("bar-it"));
    for(const k of MOVABLE){ const e=$(EL[k]); if(e && (where[k] ? EDITABLE[size].includes(where[k]) : true)) e.classList.add("bar-it"); }
  }
  function setEditing(on){
    editing=!!on; document.body.classList.toggle("barsedit", editing);
    const b=$("#eb-bars"); if(b){ b.classList.toggle("on", editing); b.setAttribute("aria-pressed", editing?"true":"false"); }
    if(!editing){ document.querySelectorAll(".bar-it").forEach(e=>e.classList.remove("bar-it")); }
    place(true); EditSel.mark();
  }
  const keyOf = el => Object.keys(EL).find(k=>$(EL[k])===el);
  // where an icon dropped at (x, y) goes: { off:true } or { slot, i }; null for nowhere
  function target(x, y, dragged){
    const at=document.elementFromPoint(x, y); if(!at) return null;
    if(at.closest("#bartray") || at.closest("#morebtn")) return { off:true };
    const bar=at.closest(".top,.bottom,.side"); if(!bar) return null;
    const vertical=bar.classList.contains("side");
    const slots=EDITABLE[size].filter(sl=>bar.contains($(SLOT[sl])) || $(SLOT[sl])===bar);
    if(!slots.length) return null;
    // the nearest icon of this bar (not the dragged one), and before or after it
    let best=null;
    for(const sl of slots) [...$(SLOT[sl]).children].forEach((e,i)=>{
      if(e===dragged || !e.getClientRects().length) return;
      const r=e.getBoundingClientRect(), c=vertical ? r.top+r.height/2 : r.left+r.width/2, d=Math.abs((vertical?y:x)-c);
      if(!best || d<best.d) best={ d, slot:sl, i, after:(vertical?y:x)>c, r };
    });
    if(!best){ const sl=slots.includes("topB") ? "topB" : slots.includes("botB") ? "botB" : slots[0]; return { slot:sl, i:$(SLOT[sl]).children.length, r:null, vertical }; }
    return { slot:best.slot, i:best.i+(best.after?1:0), r:best.r, after:best.after, vertical };
  }
  function drop(k, to){
    const L=layout(size);
    for(const sl of Object.keys(L)) L[sl]=L[sl].filter(x=>x!==k);
    if(!to.off){
      // the index counted the dragged icon itself when it was before the drop point in the same slot
      const cur=$(SLOT[to.slot]), kids=[...cur.children], from=kids.indexOf($(EL[k]));
      let i=to.i; if(from>=0 && from<i) i--;
      L[to.slot].splice(Math.max(0, Math.min(i, L[to.slot].length)), 0, k);
    }
    save(L); place(true);
  }
  function bindDrag(){
    let d=null;
    const mark=$("#barmark");
    const clear=()=>{ mark.hidden=true; $("#bartray").classList.remove("drop"); $("#morebtn").classList.remove("drop"); };
    document.addEventListener("pointerdown", e=>{
      if(!editing) return;
      const it=e.target.closest(".bar-it"); if(!it) return;
      e.preventDefault(); e.stopPropagation();
      d={ el:it, k:keyOf(it), x:e.clientX, y:e.clientY, id:e.pointerId, on:false, ghost:null };
    }, true);
    document.addEventListener("pointermove", e=>{
      if(!d || e.pointerId!==d.id) return;
      if(!d.on){ if(Math.hypot(e.clientX-d.x, e.clientY-d.y)<5) return;
        d.on=true; const r=d.el.getBoundingClientRect(); d.ghost=d.el.cloneNode(true); d.ghost.removeAttribute("id"); d.ghost.className+=" barghost";
        d.ghost.style.width=r.width+"px"; d.ghost.style.height=r.height+"px"; d.dx=d.x-r.left; d.dy=d.y-r.top;
        document.body.appendChild(d.ghost); d.el.classList.add("bar-dragging"); }
      e.preventDefault();
      d.ghost.style.left=(e.clientX-d.dx)+"px"; d.ghost.style.top=(e.clientY-d.dy)+"px";
      clear(); const t=d.t=target(e.clientX, e.clientY, d.el);
      if(!t) return;
      if(t.off){ $("#bartray").classList.add("drop"); if(document.elementFromPoint(e.clientX,e.clientY)?.closest("#morebtn")) $("#morebtn").classList.add("drop"); return; }
      if(t.r){ const r=t.r; mark.hidden=false; mark.classList.toggle("v", !!t.vertical);
        if(t.vertical){ mark.style.left=r.left+"px"; mark.style.width=r.width+"px"; mark.style.height="3px"; mark.style.top=(t.after ? r.bottom+2 : r.top-5)+"px"; }
        else { mark.style.top=r.top+"px"; mark.style.height=r.height+"px"; mark.style.width="3px"; mark.style.left=(t.after ? r.right+2 : r.left-5)+"px"; } }
    }, { capture:true, passive:false });
    const end=e=>{
      if(!d || e.pointerId!==d.id) return;
      const dd=d; d=null; clear();
      if(dd.ghost) dd.ghost.remove(); dd.el.classList.remove("bar-dragging");
      if(dd.on && dd.t && e.type==="pointerup") drop(dd.k, dd.t);
    };
    document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true);
    // while arranging the bars, the icons are things to move, not buttons
    // (the pencil still ends edit mode, bars included: the way in is the way out)
    document.addEventListener("click", e=>{ if(editing && e.target.closest(".bar-it") && !e.target.closest("#editbtn")){ e.preventDefault(); e.stopPropagation(); } }, true);
  }
  function bind(){
    $("#eb-bars").onclick=()=>setEditing(!editing);
    $("#bt-reset").onclick=restore;
    bindDrag();
  }
  return {
    place, bind, setEditing,
    editing: () => editing,
    off: k => !where[k],                     // not in any bar: its action goes in the ⋮ menu
    slot: k => where[k] || "",               // where an item is now
    inTop: k => /^top/.test(where[k]||""),   // hidden in edit mode with the top bar
    size: () => size, FIXED
  };
})();
