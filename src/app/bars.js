/* ----------------------------- bars ----------------------------- */
/* The bars as data (UI-4, phase 1). Every control of the top, bottom and side bars is an item; a layout says, for each of
   the three sizes, which items go in which slot and in what order. Bars.place() puts the buttons there; an item that is in no
   slot is «off»: hidden, and its action is in the ⋮ menu (appMenu asks Bars.off). This replaces the moves that used to be
   spread over fitTopBtns and lowFit; the look is the same as 0.59.
   Sizes, decided by the space and not by the device: «low» (under 500 px high and wider than high: a phone held sideways,
   side bars), «phone» (up to 640 px wide), «wide» (the rest: tablets and computers).
   Slots: in the top bar «top0» (the show), «topA» (after the show), the panel name, «topB» (before ⋮), «topZ» (save, ⋮);
   in the bottom bar «botA» (before the tabs), the tabs, «botB», «botZ» (PARAR); «tp» inside the time bar (after the time);
   «left» and «right», the side bars. The slots are `display:contents`, so they do not change how the bars lay out.
   The show, ⋮ and PARAR are fixed: phase 2 (moving icons in edit mode) will not let them be removed. */
const Bars = (() => {
  // item → element
  const EL = { show:".brand", lib:"#libbtn", add:"#addbtn", st:"#st", undo:"#undobtn", redo:"#redobtn", save:"#savebtn", fs:"#fsbtn",
    edit:"#editbtn", more:"#morebtn", inst:"#instbtn", tport:"#tport", loop:"#loopbtn", uni:"#unibtn", vol:"#volbox", stop:"#stopall" };
  const FIXED = ["show","more","stop"];
  const LAYOUTS = {
    wide:  { top0:["show"], topA:["lib","add"], topB:["st","undo","redo","fs","edit"], topZ:["save","more"],
             botA:[], botB:["inst","tport","vol"], botZ:["stop"], tp:["loop","uni"], left:[], right:[] },
    phone: { top0:["show"], topA:[], topB:["st","edit"], topZ:["save","more"],
             botA:["lib"], botB:["inst","tport"], botZ:["stop"], tp:["loop","uni","vol"], left:[], right:[] },
    low:   { top0:[], topA:[], topB:[], topZ:["save"],
             botA:[], botB:["inst","tport"], botZ:[], tp:[], left:["show","st","lib","loop","uni"], right:["edit","more","vol","stop"] }
  };
  const SLOT = { top0:"#sl-top0", topA:"#sl-topA", topB:"#sl-topB", topZ:"#sl-topZ", botA:"#sl-botA", botB:"#sl-botB", botZ:"#sl-botZ",
    tp:"#sl-tp", left:"#sidel", right:"#sider" };
  let size = "", where = {};
  const sizeNow = () => matchMedia("(max-height:500px) and (orientation:landscape)").matches ? "low"
    : matchMedia("(max-width:640px)").matches ? "phone" : "wide";
  const layout = s => LAYOUTS[s];
  function put(slot, items){
    const box=$(SLOT[slot]); if(!box) return;
    const els=items.map(k=>$(EL[k])).filter(Boolean);
    if(els.length===box.children.length && els.every((e,i)=>box.children[i]===e)) return;   // already there: touch nothing
    box.append(...els);
  }
  /* puts every item in its slot for the current size. In edit mode it only acts when the size changes (the phone is turned):
     nothing moves under the finger while arranging */
  function place(){
    if(!$("#sl-top0")) return;
    const s=sizeNow();
    if(s!==size || !arranging){
      size=s; document.body.classList.toggle("low", s==="low");
      const L=layout(s), off=$("#sl-off"); where={};
      for(const slot of Object.keys(SLOT)){ (L[slot]||[]).forEach(k=>where[k]=slot); put(slot, L[slot]||[]); }
      for(const k of Object.keys(EL)){ const e=$(EL[k]); if(!e) continue; const o=!where[k]; e.classList.toggle("bar-off", o); if(o && e.parentNode!==off) off.appendChild(e); }
      // the Fonoteca and «Añadir» need room next to the show: when the panel name would be left with under 150 px
      // (the Fonoteca dock open, a narrow window) they go to the left of the bottom bar instead of squeezing it
      if(s==="wide" && !arranging){ const pn=$(".top .pagename"); if(pn && pn.clientWidth<150){ const a=$(SLOT.botA); L.topA.forEach(k=>{ const e=$(EL[k]); if(e){ a.appendChild(e); where[k]="botA"; } }); } }
    }
    EditSel.fit();
  }
  return {
    place,
    off: k => !where[k],                     // not in any bar: its action goes in the ⋮ menu
    slot: k => where[k] || "",               // where an item is now
    inTop: k => /^top/.test(where[k]||""),   // hidden in edit mode with the top bar
    size: () => size, FIXED
  };
})();
