/* ------------------------------ UI helpers --------------------------- */
const ICON = {
  more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  addj:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l8-1.5"/><circle cx="6" cy="18" r="3"/><path d="M18 11v8M14 15h8"/></svg>',
  wfile:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  wfolder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 10h18"/></svg>',
  wdrive:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l6 10-4 7H6l-4-7z"/><path d="M8 3l6 10h8M2 13h12l-6 7"/></svg>',
  wlib:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.5l3.8-1 3.2 14.5-3.8 1z"/></svg>',
  wcopy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  shows:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  help:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/></svg>',
  spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>',
  screen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  sliders:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  data:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/></svg>',
  sync:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>',
  left:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  right:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  lib:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3v16H5zM10.5 4h3v16h-3zM16 5.5l2.9-.8 3.6 14.6-2.9.8z"/></svg>',
  redo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/></svg>',
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  install:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>',
  sets:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  trash:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1"/><rect x="14" y="4" width="4.5" height="16" rx="1"/></svg>',
  loop:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  vol:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>'
};
function toast(msg, err, action){
  let w=$(".toastwrap"); if(!w){ w=document.createElement("div"); w.className="toastwrap"; document.body.appendChild(w); }
  const t=document.createElement("div"); t.className="toast"+(err?" err":"");
  const sp=document.createElement("span"); sp.textContent=msg; t.appendChild(sp);
  if(action){ w.querySelectorAll(".toast").forEach(x=>{ if(x.querySelector(".tact")) x.remove(); }); const b=document.createElement("button"); b.className="tact"; b.textContent=action.label; b.onclick=()=>{ t.remove(); action.fn(); }; t.appendChild(b); }
  w.appendChild(t);
  setTimeout(()=>{ t.style.transition="opacity .3s"; t.style.opacity="0"; setTimeout(()=>t.remove(),320); }, action?7000:err?6000:2600);
  return t;
}
/* ----------------------- info icons ----------------------- */
function infoize(root){
  root.querySelectorAll(".hint:not([id])").forEach(h=>{
    const txt=h.textContent.trim(); if(!txt){ h.remove(); return; }
    const b=document.createElement("button"); b.type="button"; b.className="info"; b.textContent="i"; b.setAttribute("aria-label","Más información"); b.dataset.info=txt;
    const prev=h.previousElementSibling;
    if(prev && prev.classList.contains("hint")){ prev.before(b); h.remove(); } else h.replaceWith(b);
  });
  root.querySelectorAll(".grp > .note:not([id])").forEach(n=>{
    const h3=n.parentElement.querySelector(":scope > h3, :scope > summary"); if(!h3) return;
    const b=document.createElement("button"); b.type="button"; b.className="info"; b.textContent="i"; b.setAttribute("aria-label","Más información"); b.dataset.info=n.textContent.trim();
    h3.appendChild(b); n.remove();
  });
}
function closeInfo(){ const o=document.querySelector(".infopop"); if(o){ if(o._b) o._b.classList.remove("on"); o.remove(); return o._b; } return null; }
document.addEventListener("click", e=>{
  const b=e.target.closest && e.target.closest(".info");
  if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const was=closeInfo(); if(was===b) return;
  const pop=document.createElement("div"); pop.className="infopop"; pop.textContent=b.dataset.info; pop._b=b; b.classList.add("on");
  document.body.appendChild(pop);
  const r=b.getBoundingClientRect(), pr=pop.getBoundingClientRect();
  pop.style.left=clamp(r.left+r.width/2-pr.width/2, 12, innerWidth-pr.width-12)+"px";
  pop.style.top=(r.bottom+8+pr.height<innerHeight ? r.bottom+8 : Math.max(12, r.top-8-pr.height))+"px";
}, true);
document.addEventListener("pointerdown", e=>{ if(!(e.target.closest && (e.target.closest(".infopop")||e.target.closest(".info")))) closeInfo(); }, true);
function openSheet(build, cls=""){
  const scrim=document.createElement("div"); scrim.className="scrim";
  const sh=document.createElement("div"); sh.className="sheet "+cls; scrim.appendChild(sh);
  const close=()=>{ scrim.remove(); document.removeEventListener("keydown", onKey, true); if(sh._onClose) sh._onClose(); };
  const onKey=e=>{ if(e.key==="Escape"){ e.stopPropagation(); e.preventDefault(); close(); } };
  scrim.addEventListener("pointerdown", e=>{ if(e.target===scrim) close(); });
  scrim._close=close;   // the back button closes the window on top (Back)
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(scrim);
  build(sh, close);
  return close;
}
function confirmDlg(title, text, yes="Aceptar", no="Cancelar"){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p></div><div class="sh-f"><button class="btn" data-a="no"></button><button class="btn pri" data-a="yes"></button></div>';
      $("h2",sh).textContent=title; $("p",sh).textContent=text; $('[data-a=no]',sh).textContent=no; $('[data-a=yes]',sh).textContent=yes;
      sh.addEventListener("click", e=>{ const a=e.target.closest("[data-a]"); if(!a) return; answered=true; res(a.dataset.a==="yes"); close(); });
      sh._onClose=()=>{ if(!answered) res(false); };
      setTimeout(()=>$('[data-a=yes]',sh).focus(),30);
    }, "small");
  });
}
/* Several answers (the first one is the main one) and an optional «remember» checkbox: resolves {i, remember}; closing it = the first */
function pickDlg(title, text, labels, check){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><p class="note" style="font-size:14px;color:var(--fg);margin:0"></p>'+(check?'<label class="row" style="justify-content:flex-start;gap:10px;cursor:pointer"><input type="checkbox" id="pk-rem"><span></span></label>':'')+'</div><div class="sh-f"><span style="flex:1"></span></div>';
      $("h2",sh).textContent=title; $("p",sh).textContent=text; if(check) $("label span",sh).textContent=check;
      const f=$(".sh-f",sh);
      labels.forEach((l,i)=>{ const b=document.createElement("button"); b.className="btn"+(i===0?" pri":""); b.textContent=l; b.onclick=()=>{ answered=true; res({ i, remember:check?$("#pk-rem",sh).checked:false }); close(); }; f.appendChild(b); });
      sh._onClose=()=>{ if(!answered) res({ i:0, remember:false }); };
    }, "small");
  });
}
/* Like confirmDlg, with a «remember» checkbox: resolves {ok, remember} */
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
function promptDlg(title, value, okText="Guardar"){
  return new Promise(res=>{
    let answered=false;
    openSheet((sh, close)=>{
      sh.innerHTML='<div class="sh-h"><h2></h2></div><div class="sh-b"><input type="text" id="pd-in"></div><div class="sh-f"><button class="btn" data-a="no">Cancelar</button><button class="btn pri" data-a="yes"></button></div>';
      $("h2",sh).textContent=title; const inp=$("input",sh); inp.value=value||""; $('[data-a=yes]',sh).textContent=okText;
      const done=v=>{ answered=true; res(v); close(); };
      sh.addEventListener("click", e=>{ const a=e.target.closest("[data-a]"); if(!a) return; done(a.dataset.a==="yes"?inp.value:null); });
      inp.addEventListener("keydown", e=>{ if(e.key==="Enter") done(inp.value); });
      sh._onClose=()=>{ if(!answered) res(null); };
      setTimeout(()=>{ inp.focus(); inp.select(); },30);
    }, "small");
  });
}
function setStatus(state, text){ status.state=state; status.text=text; renderStatus(); }
function renderStatus(){
  const c=$("#st"); if(!c) return;
  c.className="chip "+(status.state==="ok"?"ok":status.state==="busy"?"busy":status.state==="err"?"err":"");
  const sh=openShow();
  c.innerHTML='<i></i><span></span>'; $("span",c).textContent = provider && provider.web && (DEV.pending || dirty) && (netDown || !navigator.onLine) ? tr("Sin subir (sin conexión)") : status.text + (dirty && status.state==="ok" && !set().autosave ? " · "+tr("sin guardar") : "");
  const sb=$("#savebtn"); if(sb){ sb.hidden = set().autosave || !provider || !provider.writePanel; sb.classList.toggle("hl", dirty); }
}
function applySettings(){
  const st=set();
  document.body.classList.toggle("t-dark", st.theme==="dark");
  document.body.classList.toggle("t-light", st.theme==="light");
  document.documentElement.style.setProperty("--fs", st.fontScale);
  document.documentElement.style.setProperty("--tr", st.tileRadius+"px");
  document.body.classList.toggle("handles-all", st.showHandles==="all");
  document.body.classList.toggle("handles-corner", st.showHandles==="corner");
  document.body.classList.toggle("swz-off", st.swipeZone==="never" || (st.swipeZone==="down" && st.trigger!=="down"));
  Audio_.setMaster(masterLevel());
}
function pickFiles(multiple=true, title){
  return openPicker(title || tr("Cargar audio(s) a la Fonoteca"), "audio/*", [".mp3",".wav",".bwf",".ogg",".opus",".m4a",".aac",".flac",".webm",".aif",".aiff",".aifc",".mp2",".mpa"], multiple, "jinglera-audio");
}

/* --------------------------------- UI -------------------------------- */
const REDUCED_MOTION = (()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } })();
const UI = (() => {
  let app, board, track, tabs;
  const tileEls = new Map();
  let raf = 0;

  function mount(){
    app = $("#app");
    app.innerHTML = `
      <div id="bannerslot"></div>
      <div class="top">
        <div class="brand"><span class="logo" id="livedot"><svg viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="jglg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f76707"/><stop offset="1" stop-color="#d9480f"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#jglg)"/><rect x="96" y="96" width="148" height="148" rx="30" fill="#14171c"/><rect x="268" y="96" width="148" height="148" rx="30" fill="#fff" opacity=".9"/><rect x="96" y="268" width="148" height="148" rx="30" fill="#fff" opacity=".9"/><rect x="268" y="268" width="148" height="148" rx="30" fill="#fff"/><path d="M150 130 L208 170 L150 210 Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/></svg></span><span class="bt">JINGLERA</span></div>
        <span class="topbtns" id="topbtns"><button class="ib libbtn" id="libbtn" title="Fonoteca: todos tus audios" aria-label="Fonoteca">${ICON.lib}</button><button class="ib libbtn" id="addbtn" title="Añadir audios al panel que estás viendo" aria-label="Añadir audios">${ICON.addj}</button></span>
        <div class="pagename"><button class="ib arrow" id="prevp" aria-label="Panel anterior">${ICON.left}</button><span class="pnw"><button class="shn" id="shn" data-notr hidden></button><button class="pn" id="pn" data-notr title="Menú del panel"></button></span><button class="ib arrow" id="nextp" aria-label="Panel siguiente">${ICON.right}</button></div>
        <button class="chip" id="st" title="Almacenamiento y sesión: dónde se guardan tus jingles y tu sesión de Google Drive"></button>
        <button class="ib" id="undobtn" title="Deshacer" disabled>${ICON.undo}</button><button class="ib" id="redobtn" title="Rehacer" disabled>${ICON.redo}</button>
        <button class="ib" id="savebtn" title="Guardar" hidden>${ICON.save}</button>
        <button class="ib" id="fsbtn" title="Pantalla completa">${ICON.full}</button>
        <button class="ib" id="editbtn" aria-pressed="false" title="Modo edición: mover casillas y cambiar filas y columnas">${ICON.edit}</button>
        <button class="ib" id="morebtn" title="Ajustes, ayuda y más" aria-label="Más opciones">${ICON.more}</button>
      </div>
      <div id="editbar" role="toolbar" aria-label="Modo edición"><button class="btn pri" id="eb-ok">Listo</button><span class="eb-t" id="eb-t"></span><span class="eb-b"><button class="btn eb-i" id="eb-undo" title="Deshacer" aria-label="Deshacer" disabled>${ICON.undo}</button><button class="btn eb-i" id="eb-redo" title="Rehacer" aria-label="Rehacer" disabled>${ICON.redo}</button><button class="btn" id="eb-lib" title="Fonoteca: todos tus audios, para arrastrarlos a las casillas">Fonoteca</button><button class="btn" id="eb-opt" title="Opciones del audio de la casilla marcada">Opciones…</button><button class="btn" id="eb-pin" title="Fijar las casillas marcadas: no se desplazan cuando se mueven las demás">Fijar</button><button class="btn" id="eb-mv" title="Mover las casillas marcadas a otro panel">Mover a…</button><button class="btn" id="eb-rm" title="Quitar las casillas marcadas del panel (los audios siguen en la Fonoteca)">Quitar</button><button class="btn" id="eb-all" title="Marcar todas las casillas de este panel">Todas</button><button class="btn eb-i" id="eb-more" title="Más acciones" aria-label="Más acciones" hidden>${ICON.more}</button></span></div>
      <div class="board" id="board"><div class="edgehint l" id="edgel"></div><div class="edgehint r" id="edger"></div><div class="track" id="track"></div>
        <div class="gh r" id="ghr" title="Arrastra para añadir o quitar columnas"></div><div class="gh b" id="ghb" title="Arrastra para añadir o quitar filas"></div><div class="gh c" id="ghc" title="Arrastra para cambiar filas y columnas"></div><div class="gridlabel" id="glabel"></div></div>
      <div class="swipezone" id="swz" title="Desliza para cambiar de panel; toca a la izquierda o a la derecha para ir al anterior o al siguiente"><i></i><span>Desliza aquí para cambiar de panel</span><i></i></div>
      <div class="bottom">
        <div class="tabs" id="tabs"></div>
        <button class="ib libbtn" id="instbtn" hidden title="Instalar Jinglera en este dispositivo">${ICON.install}<span class="lbl">Instalar</span></button>
        <div class="transport" id="tport"><label class="tp-pin" id="tp-pin" hidden title="Este audio empezará siempre en el punto donde lo has pausado (en todas sus casillas). Se cambia en las opciones de la casilla → Empezar en."><input type="checkbox" id="tp-pinc"><span>Empezar siempre en</span></label><button class="ib" id="tp-play" aria-label="Pausa" title="Pausa" disabled>${ICON.play}</button><input type="range" id="tp-seek" min="0" max="1000" step="1" value="0" aria-label="Posición de la reproducción" title="Arrastra para adelantar o retrasar lo que suena" disabled><span class="tp-time" id="tp-time" data-notr>—</span><button class="ib tipbtn" id="loopbtn" data-tip="Bucle: repite lo que está sonando hasta que lo pares. Si no suena nada, el próximo jingle que lances sonará en bucle" aria-label="Bucle" aria-pressed="false">${ICON.loop}</button><button class="ib tipbtn" id="unibtn" data-tip="Al unísono: dos jingles que empiezan a la vez (por ejemplo, una base y una acapella)" aria-label="Al unísono">${ICON.link}</button></div>
        <div class="vol"><button class="ib mute" id="mutebtn" title="Silenciar todo" aria-label="Silenciar todo" aria-pressed="false">${ICON.vol}</button><span class="mutelbl">SIN SONIDO</span><input type="range" id="mvol" min="0" max="1.5" step="0.01" title="Volumen general" aria-label="Volumen general"></div>
        <button class="stop" id="stopall" title="Parar todo (Esc)"><span class="sq"></span><span class="lbl">PARAR</span></button>
      </div>
      <div class="side l" id="sidel"></div><div class="side r" id="sider"></div>
      <div class="trashzone" id="trashz"><div class="dz lib" id="dzlib">Quitar del panel</div><div class="dz del" id="dzdel" hidden>Eliminar</div></div>`;
    board=$("#board"); track=$("#track"); tabs=$("#tabs");
    bindHandle($("#ghr"),"r"); bindHandle($("#ghb"),"b"); bindHandle($("#ghc"),"c");
    $("#libbtn").onclick=()=>{ if(document.getElementById("libdock")) closeDock(); else librarySheet(); };
    const brand=$(".top .brand"); brand.setAttribute("role","button"); brand.tabIndex=0; brand.title=tr("Shows");
    brand.onclick=()=>showMenu(brand); brand.addEventListener("contextmenu", e=>{ e.preventDefault(); showMenu(brand); }); brand.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); showMenu(brand); } };
    $("#addbtn").onclick=()=>addSheet(PV()[cur]);
    longPress($("#undobtn"), ()=>popMenu($("#undobtn"), "Historial", [
      { label: hist.length ? "Deshacer: "+hist[hist.length-1].label : "Nada que deshacer", disabled:!hist.length, run:undo },
      { label: redoSt.length ? "Rehacer: "+redoSt[redoSt.length-1].label : "Nada que rehacer", disabled:!redoSt.length, run:redo },
      { label: "Historial de tus shows…", run:()=>backupsSheet() }
    ]), ()=>undo());
    $("#redobtn").onclick=()=>redo();
    bindSwipeZone($("#swz"));
    $("#prevp").onclick=()=>goPage(cur-1); $("#nextp").onclick=()=>goPage(cur+1);
    // the panel name opens the panel menu, the same as its tab (tap, long press or right click)
    const panelMenu=()=>{ const p=PV()[cur]; if(p) pageCtx(p, $("#pn")); };
    longPress($("#pn"), panelMenu, panelMenu);
    $("#shn").onclick=()=>showMenu($("#shn"));
    $("#morebtn").onclick=()=>appMenu($("#morebtn"));
    $("#editbtn").onclick=()=>setEditMode(!arranging);
    EditSel.bind();
    $("#fsbtn").onclick=toggleFS;
    $("#savebtn").onclick=()=>saveRemote();
    $("#st").onclick=()=>{ if(provider && provider.web && !GD.signedIn) connectGoogle(); else dataSheet(); };
    $("#unibtn").onclick=()=>unisonButton();
    $("#tp-play").onclick=()=>{ const v=Audio_.current(); if(!v) return; if(v.paused) Audio_.resume(v); else Audio_.pause(v); updateTransport(); };
    $("#tp-pinc").onchange=e=>pinStart(e.target.checked);
    const sk=$("#tp-seek");
    sk.addEventListener("input", ()=>{ seeking=true; updateTransport(); });
    sk.addEventListener("change", ()=>{ const v=Audio_.current(); if(v) Audio_.seek(v, (+sk.value/1000)*v.dur); seeking=false; updateTransport(); });
    $("#loopbtn").onclick=()=>{ Audio_.toggleLoop(); onVoices(); };
    $("#instbtn").onclick=()=>installButton();
    updateInstallBtn();
    $("#stopall").addEventListener("pointerdown", e=>{ e.preventDefault(); unisonCancel(true); const live=Audio_.state().some(v=>!v.stopping); Audio_.stopAll(live?set().stopAllFadeMs:5); });
    const mv=$("#mvol"); mv.value=set().masterVol; mv.oninput=()=>{ set().masterVol=+mv.value; if(muted) setMuted(false); else Audio_.setMaster(masterLevel()); };
    $("#mutebtn").onclick=()=>{ if(getComputedStyle(mv).display==="none") volPop($("#mutebtn")); else setMuted(!muted); }; mv.onchange=()=>touch({ keepShowDate:true });
    document.addEventListener("fullscreenchange", ()=>{ if(!document.fullscreenElement){ fsLostAt=Date.now(); try{ navigator.keyboard && navigator.keyboard.unlock && navigator.keyboard.unlock(); }catch(_){} } $("#fsbtn").innerHTML = document.fullscreenElement?ICON.unfull:ICON.full; setTimeout(()=>positionTrack(false),50); });
    let rz=0; window.addEventListener("resize", ()=>{ fitTopBtns(); positionTrack(false); clearTimeout(rz); rz=setTimeout(()=>{ if(!document.querySelector(".ghost")) render(); }, 150); });
    Gestures.bind(board);
    FileDrop.bind(board);
  }
  /* Fonoteca and «Añadir audios» go in the top bar, next to the logo, when they fit there without squeezing the panel
     name; otherwise (a phone, the Fonoteca dock open) at the left of the bottom bar */
  /* Phone held sideways (0.56): move the bar controls to the side bars and back. Decided by the space (under 500 px high and wider
     than high), not by the device, like the other layouts. Returns true while the side bars are in use */
  function lowFit(){
    const top=$(".top"), bottom=$(".bottom"), L=$("#sidel"), R=$("#sider"), tp=$("#tport"); if(!top || !L || !R || !tp) return false;
    const low=matchMedia("(max-height:500px) and (orientation:landscape)").matches;
    if(low===document.body.classList.contains("low")) return low;
    document.body.classList.toggle("low", low);
    const brand=$(".brand"), st=$("#st"), g=$("#topbtns"), loop=$("#loopbtn"), uni=$("#unibtn"), edit=$("#editbtn"), more=$("#morebtn"), vol=$(".vol"), stop=$("#stopall");
    if(low){ L.append(brand, st, g, loop, uni); R.append(edit, more, vol, stop); }
    else {
      top.insertBefore(brand, top.firstChild); top.insertBefore(st, $("#undobtn")); top.append(edit, more);
      tp.append(loop, uni); bottom.append(vol, stop);   // #topbtns and .vol: fitTopBtns puts them where they fit
    }
    return low;
  }
  function fitTopBtns(){
    const g=$("#topbtns"), top=$(".top"), bottom=$(".bottom"); if(!g || !top || !bottom) return;
    if(lowFit()){ EditSel.fit(); return; }
    // in edit mode the top bar is hidden (the orange bar takes its place): leave them where they are, so nothing moves below
    if(!arranging){
      if(g.parentNode!==top) top.insertBefore(g, $(".top .brand").nextSibling);
      const pn=$(".top .pagename");
      if(pn && pn.clientWidth<150 || matchMedia("(max-width:640px)").matches) bottom.insertBefore(g, bottom.firstChild);
    }
    const vol=$(".bottom .vol"), tp=$("#tport");
    if(vol && tp){ if(matchMedia("(max-width:640px)").matches){ if(vol.parentNode!==tp) tp.appendChild(vol); } else if(vol.parentNode!==bottom) bottom.insertBefore(vol, $("#stopall")); }
    EditSel.fit();
  }
  function renderChrome(){
    const V=PV(), p=V[cur];
    const pn=$("#pn"); pn.innerHTML="";
    { const bt=$(".brand .bt"), o=openShow(); if(bt){ bt.textContent = o ? o.name : "Jinglera"; bt.classList.toggle("app", !o); bt.setAttribute("data-notr",""); bt.parentNode.title = o ? tr("Show: «{1}»", o.name)+" · "+tr("Opciones del show y otros shows") : tr("Shows"); } }
    if(!p){ pn.textContent=tr("Ningún show abierto"); $("#shn").hidden=true; tabs.innerHTML=""; $("#prevp").disabled=$("#nextp").disabled=true; renderStatus(); return; } { const o=openShow(), sn=$("#shn"); sn.hidden=!o; sn.textContent=o ? o.name : ""; sn.title=o ? tr("Show: «{1}»", o.name) : ""; } pn.append(document.createTextNode(p.name)); const s=document.createElement("span"); s.className="pnum"; s.textContent=(cur+1)+"/"+V.length; pn.append(s);
    $("#prevp").disabled = cur===0; $("#nextp").disabled = cur===V.length-1;
    $("#prevp").style.opacity = cur===0?.35:1; $("#nextp").style.opacity = cur===V.length-1?.35:1;
    tabs.innerHTML="";
    V.forEach((pg,i)=>{
      const b=document.createElement("button"); b.className="tab"+(i===cur?" on":""); b.dataset.i=i;
      b.innerHTML='<span class="pl"></span><span data-notr></span>'; b.lastChild.textContent=pg.name;
      longPress(b, ()=>{ goPage(i); pageCtx(V[i], tabs.querySelector(`.tab[data-i="${i}"]`)||b); }, ()=>{ if(i===cur) pageCtx(V[i], b); else goPage(i); });   // tapping the open panel's name opens its menu
      tabs.appendChild(b);
    });
    const add=document.createElement("button"); add.className="tab add"; add.textContent="+"; add.title="Nuevo panel";
    add.onclick=async()=>{ addPage(); };
    tabs.appendChild(add);
    const on=tabs.querySelector(".tab.on"); if(on) on.scrollIntoView({block:"nearest",inline:"nearest"});
    markTabs();
    renderStatus();
    dockFit();
    fitTopBtns();
  }
  function tileHTML(t){
    const st=set();
    const c = tileColor(t);
    const dur = tileDur(t);
    const badges = [t.loop?'<span class="badge">BUCLE</span>':"", t.mix==="always"?'<span class="badge">MEZCLA</span>':"", t.duck?'<span class="badge">DUCKING</span>':""].join("");
    const corner = (st.tileNumbers?`<span class="tno" data-notr>${t.pos+1}</span>`:"")+(t.pinned?`<span class="pin" title="Fija en esta casilla">${ICON.pin}</span>`:"")+(t.hotkey&&st.hotkeys?`<span class="key">${esc(t.hotkey.toUpperCase())}</span>`:"");
    return `<span class="prog"></span>${corner?`<span class="corner">${corner}</span>`:""}<span class="lock">${ICON.link}</span><span class="big" data-notr></span>
      <span class="nm" data-notr>${esc(t.name||stripExt(t.file))}</span>
      <span class="meta"><span class="badges">${badges}</span><span class="dur" data-notr>${dur?fmtTime(dur):""}</span></span>`;
  }
  function tileDur(t){ const d=t.duration||0; const s=t.trimStart||0, e=t.trimEnd>0?t.trimEnd:d; return d? Math.max(0,e-s):0; }
  function hash(s){ let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return Math.abs(h); }
  function fitSwipeZone(){
    const z=$("#swz"); if(!z) return;
    if(document.body.classList.contains("swz-off")){ z.style.height=""; return; }
    const base=30, extra=Math.max(0, z.offsetHeight-base);
    if(set().tileShape==="fill"){ if(extra) z.style.height=base+"px"; return; }
    const total=board.clientHeight+extra, gap=set().gap, ins=arrangeInset();
    let slack=Infinity;
    for(const p of PV()){ const L=layoutFor(p, board.clientWidth, total); slack=Math.min(slack, total-(L.rows*L.ch+gap*(L.rows-1)+4+ins)); }
    const h = base + clamp(Math.floor(slack)-6, 0, Math.round(innerHeight*0.3));
    if(Math.abs(h-z.offsetHeight)>1) z.style.height=h+"px";
  }
  const NEAR = 2;   // panels on each side that are built; the others are empty until reached
  function render(){
    tileEls.clear();
    fitSwipeZone();
    track.innerHTML="";
    if(!openShow()){ const e=document.createElement("div"); e.className="noshow"; e.innerHTML='<b>Ningún show abierto</b><span>Un show es tu botonera para un programa o un DJ: sus paneles con sus jingles. La Fonoteca es común a todos.</span><div><button class="btn pri" data-a="new">Nuevo show</button> <button class="btn" data-a="open">Abrir un show…</button></div>';
      e.onclick=ev=>{ const b=ev.target.closest("[data-a]"); if(!b) return; if(b.dataset.a==="new") newShowDlg(); else showsSheet(); }; track.appendChild(e); }
    PV().forEach((p,pi)=>{
      if(Math.abs(pi-cur)>NEAR){ const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi; el.dataset.lazy="1"; track.appendChild(el); return; }
      track.appendChild(buildPage(p, pi));
    });
    positionTrack(false);
    renderChrome();
    onVoices();
    placeHandles();
  }
  /* Builds the panels around the current one that are still empty (after changing panel) */
  function ensurePages(){
    if(!S || !track) return; let built=false;
    const V=PV();
    for(let pi=Math.max(0,cur-NEAR); pi<=Math.min(V.length-1,cur+NEAR); pi++){
      const el=track.children[pi]; if(el && el.dataset.lazy){ track.replaceChild(buildPage(V[pi], pi), el); built=true; }
    }
    if(built) onVoices();
  }
  function buildPage(p, pi){
      const g=gridOf(p);
      const el=document.createElement("div"); el.className="page"; el.dataset.pi=pi;
      const gap=set().gap, shape=set().tileShape;
      const L=layoutFor(p, board.clientWidth, board.clientHeight); el._lay=L;
      if(shape!=="fill"){
        el.style.gridTemplateColumns=`repeat(${L.cols},${Math.floor(L.cw)}px)`;
        el.style.gridTemplateRows=`repeat(${L.rows},${Math.floor(L.ch)}px)`;
      } else {
        el.style.gridTemplateColumns=`repeat(${L.cols},minmax(0,1fr))`;
        el.style.gridTemplateRows=`repeat(${L.rows},minmax(0,1fr))`;
      }
      const ins=arrangeInset(); if(ins) el.style.padding=`2px ${2+ins}px ${2+ins}px 2px`;
      el.style.setProperty("--gap", gap+"px");
      const minDim = Math.min(L.cw, L.ch)*1.15;
      el.style.setProperty("--tfs", clamp(Math.round(minDim/7.5),11,44)+"px");
      const cap=g.rows*g.cols, at=new Map(p.tiles.map(t=>[t.pos,t]));
      for(let pos=0; pos<cap; pos++){
        const t=at.get(pos);
        const d=document.createElement("div"); d.className="tile"; d.dataset.pi=pi; d.dataset.pos=pos; d.tabIndex=-1;
        if(t){
          d.dataset.id=t.id; const c=tileColor(t);
          const ink=textColorFor(c); d.style.setProperty("--c", c); d.style.setProperty("--tc", ink); if(ink!=="#fff") d.classList.add("ink-dark");
          d.innerHTML=tileHTML(t); if(t.missing){ d.classList.add("missing"); d.dataset.missing=tr("Falta el archivo"); } if(loadingKeys.has(t.blobKey)) d.classList.add("loading");
          tileEls.set(t.id, d);
          if(Unison.locked===t.id) d.classList.add("locked");
        } else { d.classList.add("empty"); if(!set().showEmptyPlus) d.classList.add("hide-empty"); d.innerHTML=(set().tileNumbers?`<span class="corner"><span class="tno" data-notr>${pos+1}</span></span>`:"")+'<span class="plus">+</span>'; }
        el.appendChild(d);
      }
      return el;
  }
  /* ---- resize handles (Arrange mode) ---- */
  function bindSwipeZone(z){
    let st=null;
    z.addEventListener("pointerdown", e=>{ e.preventDefault(); try{ z.setPointerCapture(e.pointerId); }catch(_){} st={ x0:e.clientX, dx:0, t0:performance.now(), active:false }; });
    z.addEventListener("pointermove", e=>{ if(!st) return; st.dx=e.clientX-st.x0; if(Math.abs(st.dx)>6) st.active=true;
      if(st.active){ let d=st.dx; if((cur===0&&d>0)||(cur===PV().length-1&&d<0)) d*=0.3; dragTrack(d); } });
    const end=e=>{ if(!st) return; const s0=st; st=null;
      if(!s0.active){ const r=z.getBoundingClientRect(); if(e.clientX<r.left+r.width/3) goPage(cur-1); else if(e.clientX>r.right-r.width/3) goPage(cur+1); else positionTrack(true); return; }
      const w=board.clientWidth, v=s0.dx/Math.max(1,performance.now()-s0.t0);
      if(s0.dx<-w*0.15 || v<-0.4) goPage(cur+1); else if(s0.dx>w*0.15 || v>0.4) goPage(cur-1); else positionTrack(true); };
    z.addEventListener("pointerup", end); z.addEventListener("pointercancel", end);
  }
  function placeHandles(){
    if(!board) return;
    if(!arranging) return;
    const pg=track.children[cur]; if(!pg) return;
    const tiles=pg.querySelectorAll(".tile"); if(!tiles.length) return;
    const br=board.getBoundingClientRect();
    let L=Infinity,T=Infinity,R=-Infinity,B=-Infinity;
    tiles.forEach(t=>{ const r=t.getBoundingClientRect(); L=Math.min(L,r.left); T=Math.min(T,r.top); R=Math.max(R,r.right); B=Math.max(B,r.bottom); });
    // the panel may be shifted by the animation; correct with its own offset
    const off=pg.getBoundingClientRect().left-br.left;
    L-=br.left+off; R-=br.left+off; T-=br.top; B-=br.top;
    const gr=$("#ghr"), gb=$("#ghb"), gc=$("#ghc");
    gr.style.left=(R+9)+"px"; gr.style.top=(T+(B-T)/2-28)+"px";
    gb.style.left=(L+(R-L)/2-28)+"px"; gb.style.top=(B+9)+"px";
    gc.style.left=(R+7)+"px"; gc.style.top=(B+7)+"px";
  }
  function gridLabel(cols, rows, bad){
    const el=$("#glabel");
    if(cols==null){ el.classList.remove("on","no"); return; }
    const n=cols*rows;
    el.innerHTML = set().layout==="fixed" ? `${cols} × ${rows}<small>${n} casillas</small>` : `${n} casillas<small>${cols} × ${rows} en esta pantalla</small>`;
    el.classList.add("on"); el.classList.toggle("no", !!bad);
  }
  function bindHandle(el, axis){
    el.addEventListener("pointerdown", e=>{
      e.stopPropagation(); e.preventDefault();
      if(el._busy) return; el._busy=true;
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      const p=PV()[cur], pg=track.children[cur]; if(!pg){ el._busy=false; return; }
      const L0=pg._lay, s=GridEdit.begin(p), STEP=40, x0=e.clientX, y0=e.clientY, snap0=snapS();
      let lc=L0.cols, lr=L0.rows, changed=false;
      gridLabel(lc, lr);
      const mv=ev=>{
        if(ev.pointerId!==e.pointerId) return;
        const dc = axis!=="b" ? Math.round((ev.clientX-x0)/STEP) : 0;
        const dr = axis!=="r" ? Math.round((ev.clientY-y0)/STEP) : 0;
        const nc=clamp(L0.cols+dc,1,20), nr=clamp(L0.rows+dr,1,20);
        let bad=false;
        if(nc!==lc || nr!==lr){ if(GridEdit.apply(s, nr, nc)){ lc=nc; lr=nr; changed=true; render(); } else bad=true; }
        gridLabel(lc, lr, bad);
      };
      const up=ev=>{
        if(ev && ev.pointerId!==undefined && ev.pointerId!==e.pointerId) return;
        window.removeEventListener("pointermove",mv,true); window.removeEventListener("pointerup",up,true); window.removeEventListener("pointercancel",up,true); el.removeEventListener("lostpointercapture",up);
        el._busy=false; el.style.transform=""; gridLabel(null);
        if(changed){ checkpoint("Tamaño de «"+p.name+"»", snap0); touch(); }
        render();
      };
      // listen on the window: even if the finger leaves the handle, it is always released and goes back to its place
      window.addEventListener("pointermove",mv,true); window.addEventListener("pointerup",up,true); window.addEventListener("pointercancel",up,true); el.addEventListener("lostpointercapture",up);
    });
  }
  function positionTrack(anim){
    track.classList.toggle("anim", !!anim);
    track.style.transform=`translateX(${-cur*100}%)`;
  }
  function dragTrack(dx){ track.classList.remove("anim"); track.style.transform=`translateX(calc(${-cur*100}% + ${dx}px))`; }
  function updateTileMeta(t){
    const d=tileEls.get(t.id); if(!d) return;
    d.classList.toggle("loading", loadingKeys.has(t.blobKey));
    d.classList.toggle("missing", !!t.missing); if(t.missing) d.dataset.missing=tr("Falta el archivo");
    const du=d.querySelector(".dur"); if(du){ const v=tileDur(t); du.textContent=v?fmtTime(v):""; }
  }
  function markTabs(){
    const live=new Set(Audio_.state().filter(v=>!v.stopping).map(v=>v.tileId));
    PV().forEach((p,i)=>{ const b=tabs.querySelector(`.tab[data-i="${i}"]`); if(b) b.classList.toggle("has-play", p.tiles.some(t=>live.has(t.id))); });
    $("#livedot").classList.toggle("live", live.size>0);
    const lb=$("#loopbtn"); if(lb){ const v=Audio_.current(), on = v ? !!v.loop : Audio_.loopArmed(); lb.classList.toggle("on", on); lb.setAttribute("aria-pressed", on ? "true" : "false"); }
  }
  function onVoices(){ markTabs(); updateTransport(); if(!raf) raf=requestAnimationFrame(tick); }
  /* Time bar: position of what is playing (the latest one), drag to move it; pause / carry on on its left.
     The time is counted in the file, so an audio with «Empezar en» starts at that second, not at 0. */
  let seeking=false;
  /* «Empezar siempre en», shown while paused: the pause point becomes the audio's «Empezar en» (trimStart, the same
     setting as in the tile options, so it applies to every tile of that audio); unticking it while still paused
     puts back the previous one. v.pinPrev keeps that previous value for the voice. */
  function pinStart(on){
    const v=Audio_.current(); if(!v || !v.paused) return;
    const ft=findTile(v.tileId), a=ft && ft.t.A; if(!a){ updateTransport(); return; }
    const abs=+(v.offset+(v.pausedAt||0)).toFixed(3);
    if(on){
      checkpoint("Empezar siempre en "+abs.toFixed(2)+" s");
      if(v.pinPrev==null) v.pinPrev=a.trimStart||0; a.trimStart=abs; Audio_.moveStart(v, abs);
      toast(tr("«{1}» empezará siempre en {2} s", a.name||a.file, abs.toFixed(2)));
    } else if(v.pinPrev!=null){
      checkpoint("Quitar «Empezar siempre en»");
      a.trimStart=v.pinPrev; delete v.pinPrev; Audio_.moveStart(v, a.trimStart);
    }
    touch(); refreshAudio(a); updateTransport();
  }
  function updateTransport(){
    const v=Audio_.current(), b=$("#tp-play"), r=$("#tp-seek"), tt=$("#tp-time"); if(!b) return;
    b.disabled=!v; r.disabled=!v;
    const pin=$("#tp-pin"), pz=!!(v && v.paused && findTile(v.tileId)); if(pin.hidden===pz) pin.hidden=!pz;
    if(pz){ const a=findTile(v.tileId).t.A; $("#tp-pinc").checked = v.pinPrev!=null && !(v.pausedAt>0.0005) && a && Math.abs((a.trimStart||0)-v.offset)<0.0005; }
    if(!v){ if(b._st!=="none"){ b._st="none"; b.innerHTML=ICON.play; r.value=0; tt.textContent="—"; } return; }
    const st=v.paused?"play":"pause";
    if(b._st!==st){ b._st=st; b.innerHTML=v.paused?ICON.play:ICON.pause; b.setAttribute("aria-label", v.paused?tr("Continuar"):tr("Pausa")); b.title=v.paused?tr("Continuar"):tr("Pausa"); }
    const p=Audio_.posOf(v); if(!seeking) r.value=Math.round(p/v.dur*1000);
    const txt=fmtTime(v.offset+(seeking ? (+r.value/1000)*v.dur : p))+" / "+fmtTime(v.offset+v.dur); if(tt.textContent!==txt) tt.textContent=txt;
  }
  function tick(){
    raf=0;
    const vs=Audio_.state(); const now=Audio_.now(); const st=set();
    const pulse = st.pulse && !REDUCED_MOTION && !document.querySelector(".ghost");
    const active=new Map();
    for(const v of vs){ if(v.stopping) continue; const pos=Audio_.posOf(v); const prev=active.get(v.tileId); if(!prev || v.start>prev.start) active.set(v.tileId,{pos, dur:v.dur, loop:v.loop, start:v.start, paused:!!v.paused}); }
    for(const [id,d] of tileEls){
      const a=active.get(id);
      if(a){
        d.classList.add("playing"); d.classList.toggle("paused", a.paused);
        d.firstChild.style.transform=`scaleX(${clamp(a.pos/a.dur,0,1)})`;
        const rem=a.dur-a.pos;
        const big=d.querySelector(".big");
        const txt = st.timeMode==="elapsed" ? fmtTime(a.pos) : st.timeMode==="both" ? fmtTime(a.pos)+" / -"+fmtTime(rem) : st.timeMode==="none" ? "" : "-"+fmtTime(rem);
        if(big.textContent!==txt) big.textContent=txt;
        d.classList.toggle("warn", !a.loop && st.warnSec>0 && rem<=st.warnSec);
        // moves with the sound: like a press, deeper on the loud moments
        if(pulse){ const l=Audio_.levelOf(id), p0=d._lv||0; d._lv = l>p0 ? p0+(l-p0)*0.75 : p0*0.8+l*0.2; const v=d._lv;
          d.style.transform=`scale(${(1-0.14*v).toFixed(4)}) rotate(${(((v*997)%2)-1)*1.2*v}deg)`; d.style.filter=`brightness(${(1+0.22*v).toFixed(3)}) saturate(${(1+0.5*v).toFixed(3)})`;
          d.style.boxShadow=`inset 0 0 ${Math.round(8+26*v)}px ${Math.round(2+6*v)}px rgba(255,255,255,${(0.12+0.3*v).toFixed(2)})`; d._pul=true; }
        else if(d._pul){ d._pul=false; d._lv=0; d.style.transform=""; d.style.filter=""; d.style.boxShadow=""; }
      } else if(d.classList.contains("playing")){
        d.classList.remove("playing","warn","paused"); d.firstChild.style.transform="scaleX(0)";
        if(d._pul){ d._pul=false; d._lv=0; d.style.transform=""; d.style.filter=""; d.style.boxShadow=""; }
      }
    }
    updateTransport();
    if(vs.length) raf=requestAnimationFrame(tick); else markTabs();
  }
  function banner(html, actions){
    const slot=$("#bannerslot"); const had=!!slot.firstChild; slot.innerHTML="";
    if(!html){ if(had) setTimeout(()=>{ if(S) render(); },0); return; }
    const b=document.createElement("div"); b.className="banner"; b.innerHTML="<span>"+html+"</span>";
    for(const [label,fn,pri] of actions||[]){ const x=document.createElement("button"); x.className="btn"+(pri?" pri":""); x.textContent=label; x.onclick=fn; b.appendChild(x); }
    slot.appendChild(b);
    setTimeout(()=>{ if(S) render(); },0);
  }
  return { mount, render, ensurePages, renderChrome, positionTrack, dragTrack, updateTileMeta, onVoices, banner, placeHandles, gridLabel, tileEls, get board(){return board;}, get track(){return track;} };
})();
function render(anim){ if(S) ensureOpenShow(); UI.render(); if(anim) UI.positionTrack(true); if(arranging) EditSel.mark();
  const d=document.getElementById("libdock"); if(d && d._refresh && !d._rq) d._rq=requestAnimationFrame(()=>{ d._rq=0; if(d.isConnected) d._refresh(); }); }

