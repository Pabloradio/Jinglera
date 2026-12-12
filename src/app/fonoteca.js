/* ------------------------------ Fonoteca ------------------------------ */
/* When each audio last sounded, on this device (DEV.played): for «Sonados hace poco». Kept on the device so playing a jingle
   never rewrites the saved file in Drive; saved a few seconds later, not on every tap */
let playedT=0;
function notePlayed(x){ const k=audioKey(x); if(!k) return; const m=DEV.played||(DEV.played={}); m[k]=Date.now();
  clearTimeout(playedT); playedT=setTimeout(()=>{ const ks=Object.keys(m); if(ks.length>3000) ks.sort((a,b)=>m[a]-m[b]).slice(0, ks.length-3000).forEach(k=>delete m[k]); persistDev(); }, 5000); }
/* The audio a tile holds, or the audio itself */
const audioKey = x => isTile(x) ? x.audio : x.id;
/* Tiles (in any panel) that hold an audio */
function audioRefs(key){ const out=[]; for(const p of allPages()) for(const t of p.tiles) if(t.audio===key) out.push({p,t}); return out; }
async function tileToLibrary(id){ return removeTile(id); }
/* Puts an audio in the first free slot of a panel */
function placeInPanel(a, page){
  if(isTile(a)) a=a.A; if(!a) return null;
  let fp=freePos(page); if(fp<0){ ensureRoom(page); fp=freePos(page); }
  if(fp<0){ toast(tr("El panel «{1}» está lleno ({2} casillas).", page.name, MAX_TILES), true); return null; }
  const t=newTile(a, fp); page.tiles.push(t); return t;
}
/* Choose audio of the Fonoteca for an empty tile (the first goes in that tile, the rest in the next free ones) */
function pickFromLibrary(page, pos){
  const sel=[]; let q="";
  openSheet((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Añadir desde la Fonoteca</h2></div><div class="sh-b">
      <input type="text" id="pf-q" placeholder="Buscar…" autocomplete="off" style="width:100%">
      <div class="pagelist" id="pf-l" style="max-height:50vh;overflow:auto"></div></div>
      <div class="sh-f"><span class="note" id="pf-n" style="flex:1"></span><button class="btn" id="pf-x">Cancelar</button><button class="btn pri" id="pf-ok" disabled>Añadir</button></div>`;
    const l=$("#pf-l",sh), ok=$("#pf-ok",sh), n=$("#pf-n",sh);
    const used=new Set(page.tiles.map(t=>t.audio));
    const draw=()=>{ l.innerHTML=""; const qq=q.toLowerCase();
      const list=S.audios.filter(a=>!qq || (a.name||a.file||"").toLowerCase().includes(qq)).sort((a,b)=>(a.name||a.file||"").localeCompare(b.name||b.file||"", LANG)).slice(0,300);
      if(!list.length) l.innerHTML='<div class="note">No hay audios con ese nombre.</div>';
      for(const a of list){ const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
        r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s"></span>';
        r.querySelector(".t").textContent=a.name||a.file; r.querySelector(".s").textContent=used.has(a.id)?tr("ya en este panel"):"";
        const cb=r.querySelector("input"); cb.checked=sel.includes(a.id);
        cb.onchange=()=>{ const i=sel.indexOf(a.id); if(cb.checked && i<0) sel.push(a.id); if(!cb.checked && i>=0) sel.splice(i,1); upd(); };
        l.appendChild(r); } };
    const upd=()=>{ ok.disabled=!sel.length; n.textContent=sel.length ? tr("{1} elegido(s)", sel.length) : ""; };
    $("#pf-q",sh).oninput=e=>{ q=e.target.value.trim(); draw(); };
    $("#pf-x",sh).onclick=close;
    ok.onclick=()=>{ close();
      checkpoint(tr("Añadir desde la Fonoteca a «{1}»", page.name));
      let k=0;
      for(const id of sel){ const a=audioById(id); if(!a) continue;
        let fp = k===0 && !page.tiles.some(t=>t.pos===pos) && pos<capOf(page) ? pos : freePos(page, pos);
        if(fp<0){ ensureRoom(page); fp=freePos(page, pos); }
        if(fp<0){ toast(tr("El panel «{1}» está lleno ({2} casillas).", page.name, MAX_TILES), true); break; }
        page.tiles.push(newTile(a, fp)); k++; }
      if(k){ touch(); render(); preloadAround(); toast(tr("{1} audio(s) añadidos desde la Fonoteca", k), false, { label:"Deshacer", fn:undo }); } };
    draw(); upd(); setTimeout(()=>$("#pf-q",sh).focus(),50);
  }, "small");
}
async function libraryToPanel(id, page){
  page=page||PV()[cur];
  const a=audioById(id); if(!a) return;
  checkpoint("Añadir «"+(a.name||a.file)+"» a «"+page.name+"»");
  placeInPanel(a, page);
  touch(); render(); preloadAround();
  toast("«"+(a.name||a.file)+"» añadido a «"+page.name+"»", false, { label:"Deshacer", fn:undo });
}
/* Takes an audio off a panel (all its tiles there). It stays in the Fonoteca */
function removeAudioFromPage(key, page){
  const gone=page.tiles.filter(t=>t.audio===key); if(!gone.length) return;
  gone.forEach(t=>Audio_.stopTile(t.id,30));
  page.tiles=page.tiles.filter(t=>t.audio!==key);
}
/* «Delete from Jinglera»: off the Fonoteca and every panel; the file goes to the trash after 12 s (can be undone) */
function deleteAudio(key){
  const a=audioById(key); if(!a) return;
  for(const p of allPages()){ p.tiles.filter(t=>t.audio===key).forEach(t=>Audio_.stopTile(t.id,30)); p.tiles=p.tiles.filter(t=>t.audio!==key); }
  Audio_.stopTile(a.id,30);
  S.audios=S.audios.filter(x=>x!==a);
  if(!a.missing && !S.audios.some(x=>fileKey(x) && fileKey(x)===fileKey(a))) trashAudioLater(a);
}
async function deleteFromLibrary(id){
  const a=audioById(id) || ((findTile(id)||{}).t||{}).A; if(!a) return;
  checkpoint("Eliminar «"+(a.name||a.file)+"»");
  deleteAudio(a.id); touch(); render();
  toast("«"+(a.name||a.file)+"» eliminado", false, { label:"Deshacer", fn:undo });
}
/* «Duplicate as an independent audio»: this tile gets its own copy of the audio (same file, its own settings) */
function duplicateAudio(tileId){
  const ft=findTile(tileId); if(!ft) return; const a=ft.t.A; if(!a) return;
  checkpoint("Duplicar «"+(a.name||a.file)+"»");
  const b=newAudio(JSON.parse(JSON.stringify(a))); b.id=uid(); b.name=(a.name||stripExt(a.file||""))+" (2)";
  S.audios.push(b); ft.t.audio=b.id;
  touch(); render();
  toast(tr("Esta casilla tiene ahora su propio audio, «{1}»: sus ajustes ya no cambian las demás casillas.", b.name), false, { label:"Deshacer", fn:undo });
  return b;
}
/* Every audio of the Fonoteca with the panels it is on */
function audioGroups(){
  const on=new Map(); for(const p of allPages()) for(const t of p.tiles){ if(!on.has(t.audio)) on.set(t.audio,[]); const l=on.get(t.audio); if(!l.includes(p)) l.push(p); }
  return S.audios.map(a=>({ k:a.id, t:a, pages:on.get(a.id)||[] }));
}
/* «+ Nuevo panel» from the Fonoteca: a new panel of the open show with these audios (its name is asked, with a default) */
async function newPanelWith(keys, ask=true){
  if(!openShow()) return null;
  let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++;
  const name=(ask ? (await promptDlg(tr("Nuevo panel"), tr("Panel {1}", n), tr("Crear")))||"" : tr("Panel {1}", n)).trim(); if(!name) return null;
  checkpoint("Nuevo panel «"+name+"»");
  const p=newPage(name); S.pages.push(p); let k=0;
  for(const id of keys){ const a=audioById(id); if(a && placeInPanel(a, p)) k++; }
  touch(); render(true); preloadAround();
  toast(tr("Panel «{1}» creado con {2} audio(s)", name, k), false, { label:"Deshacer", fn:undo });
  return p;
}
/* A tile (or the marked ones) dropped on «+» of the panel tabs: a new panel with them, opened. One undo step */
function newPanelFromTiles(ids){
  if(!openShow() || !ids.length) return;
  let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++; const name=tr("Panel {1}", n);
  const snap=snapS(), p=newPage(name); S.pages.push(p); let k=0;
  for(const id of ids){ const ft=findTile(id); if(!ft) continue; let fp=freePos(p); if(fp<0){ ensureRoom(p); fp=freePos(p); } if(fp<0) break;
    if(commitOp({ page:ft.p, tile:ft.t, idx:ft.t.pos }, { mode:"move", page:p, pos:fp })) k++; }
  checkpoint(tr("Nuevo panel «{1}»", name), snap); EditSel.clear(); cur=Math.max(0, PV().indexOf(p)); touch(); render(true); preloadAround();
  toast(tr("Panel «{1}» creado con {2} audio(s). Toca su nombre para cambiarlo.", name, k), false, { label:"Deshacer", fn:undo });
}
/* Checkboxes per panel: ticking adds the audio (or the selected ones) to that panel; unticking takes it off there */
function panelsDlg(keys, after){
  openSheet((sh, close)=>{
    const one = keys.length===1 ? audioById(keys[0]) : null;
    sh.innerHTML='<div class="sh-h"><h2 data-notr></h2></div><div class="sh-b"><p class="note" style="margin:0"></p><div class="pagelist" id="pd-l"></div></div><div class="sh-f">'+(one?'<button class="btn danger" id="pd-del">Eliminar de Jinglera…</button>':'')+'<span style="flex:1"></span><button class="btn" id="pd-new">+ Nuevo panel</button><button class="btn pri" id="pd-ok">Hecho</button></div>';
    $("h2",sh).textContent = one ? (one.name||stripExt(one.file||"")) : tr("{1} audios", keys.length);
    $("p",sh).textContent = one ? "Marca los paneles donde quieres este audio: se coloca en el primer hueco libre. Quitarlo de un panel no lo borra: sigue en la Fonoteca." : "Marca un panel para añadir allí los audios seleccionados o desmárcalo para quitarlos. Quitar de un panel no borra nada.";
    const l=$("#pd-l",sh);
    const draw=()=>{ l.innerHTML="";
      PV().forEach(p=>{
        const n=keys.filter(k=>p.tiles.some(t=>t.audio===k)).length;
        const r=document.createElement("label"); r.className="pl-row"; r.style.cursor="pointer";
        r.innerHTML='<input type="checkbox"><span class="t" data-notr></span><span class="s" data-notr></span>';
        const ck=r.querySelector("input"); ck.checked = n===keys.length; ck.indeterminate = n>0 && n<keys.length;
        r.querySelector(".t").textContent=p.name; if(keys.length>1 && n) r.querySelector(".s").textContent=n+"/"+keys.length;
        ck.onchange=()=>{
          const on=ck.checked;
          checkpoint((on?"Añadir a «":"Quitar de «")+p.name+"»");
          for(const k of keys){ const a=audioById(k); if(!a) continue;
            if(on){ if(!p.tiles.some(t=>t.audio===k)) placeInPanel(a, p); }
            else removeAudioFromPage(k, p); }
          touch(); render(); preloadAround(); draw(); if(after) after();
        };
        l.appendChild(r);
      });
    };
    draw();
    $("#pd-ok",sh).onclick=close;
    $("#pd-new",sh).onclick=async()=>{ if(await newPanelWith(keys)){ draw(); if(after) after(); } };
    const d=$("#pd-del",sh); if(d) d.onclick=async()=>{ close(); if(await confirmDeleteAudios([keys[0]])){ checkpoint("Eliminar «"+(one.name||one.file)+"»"); deleteAudio(keys[0]); touch(); render(); if(after) after(); toast("«"+(one.name||one.file)+"» eliminado", false, { label:"Deshacer", fn:undo }); } };
  }, "small");
}
/* Asks before deleting audio from Jinglera (not needed for «remove from the panel») */
function confirmDeleteAudios(keys){
  const n=keys.length, a=n===1 ? audioById(keys[0]) : null, refs=keys.reduce((s,k)=>s+audioRefs(k).length,0);
  return confirmDlg(a ? tr("Eliminar «{1}» de Jinglera", a.name||a.file) : tr("Eliminar {1} audio(s) de Jinglera", n),
    (refs ? tr("Se quita de la Fonoteca y de sus {1} casilla(s) en los paneles.", refs) : tr("Se quita de la Fonoteca."))+" "+(provider && provider.trashFile ? tr("El archivo va a la papelera de {1} (se puede recuperar).", whereName()) : "")+" "+tr("Puedes deshacerlo."),
    "Eliminar", "Cancelar");
}
/* ---- duplicates: the same file must not end up twice in the Fonoteca ---- */
/* Fingerprint of a file's content: the first 128 bits of its SHA-256, in hex ("" if the browser cannot compute it) */
async function fingerprint(blob){
  try{ const h=new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())); return Array.from(h.slice(0,16), b=>b.toString(16).padStart(2,"0")).join(""); }
  catch(e){ return ""; }
}
/* Fingerprint and size of the copy of an audio stored on this device (null if it is not here). Blob keys never change content, so it is cached */
const storedFps=new Map();
async function storedFingerprint(a){
  if(!a.blobKey) return null;
  if(storedFps.has(a.blobKey)) return storedFps.get(a.blobKey);
  let b=null; try{ b=await IDB.get("blobs", a.blobKey); }catch(e){}
  const r = b ? { fp:await fingerprint(b), size:b.size } : null;
  if(r) storedFps.set(a.blobKey, r);
  return r;
}
/* The audio of the Fonoteca that already holds this file: the same original file (srcHash), or the same size and content,
   or the same name and size when its file is not on this device */
async function findSameAudio(blob, fp, name){
  const live=S.audios.filter(x=>!x.missing);
  if(fp){ const x=live.find(x=>x.srcHash===fp); if(x) return x; }
  for(const x of live){
    if(+x.size!==blob.size) continue;
    const st=await storedFingerprint(x);
    if(st && st.fp){ if(st.fp===fp) return x; continue; }
    if(name && x.file===name) return x;
  }
  return null;
}
/* Marks the files that are already in the Fonoteca (f._same = that audio) or repeated in the same batch (f._twin = fingerprint of the first) */
async function markDuplicates(list){
  const seen=new Set();
  for(const f of list){
    delete f._same; delete f._twin;
    f._fp = await fingerprint(f);
    if(f._fp && seen.has(f._fp)){ f._twin=f._fp; continue; }
    const a=await findSameAudio(f, f._fp, f.name);
    if(a) f._same=a; else if(f._fp) seen.add(f._fp);
  }
  return list.filter(f=>f._same || f._twin).length;
}
const dupNote = n => tr("{1} audio(s) ya estaban en tu Fonoteca y no se han duplicado", n);
/* Settings that make two audios with the same file sound and look the same (what a tile shows) */
const audioLook = a => JSON.stringify([a.name, a.color, a.vol, a.fadeIn, a.fadeOut, a.loop, a.trimStart, a.trimEnd, a.retap, a.mix, a.hotkey, a.duck, a.norm, a.nf, a.cat]);
/* Audios of the Fonoteca repeated (same file content) that can go: [{keep, drop:[…]}].
   The one on most tiles stays; a copy goes if it is on no tile, or if it looks and sounds exactly like the one that stays
   (copies made on purpose with «Duplicar como audio independiente» have their own name or settings and stay) */
async function findRepeated(sure){
  const live=S.audios.filter(a=>!a.missing), parent=new Map(live.map(a=>[a,a]));
  const root=a=>{ while(parent.get(a)!==a) a=parent.get(a); return a; };
  const join=(a,b)=>{ const x=root(a), y=root(b); if(x!==y) parent.set(y,x); };
  const bySrc=new Map(); for(const a of live) if(a.srcHash){ if(bySrc.has(a.srcHash)) join(bySrc.get(a.srcHash), a); else bySrc.set(a.srcHash, a); }
  const bySize=new Map(); for(const a of live){ const k=+a.size||0; if(!k) continue; if(!bySize.has(k)) bySize.set(k,[]); bySize.get(k).push(a); }
  for(const same of bySize.values()){ if(same.length<2) continue;
    const info=[]; for(const a of same) info.push([a, await storedFingerprint(a)]);
    for(let i=0;i<info.length;i++) for(let j=i+1;j<info.length;j++){
      const [a,x]=info[i], [b,y]=info[j];
      // with both files on this device their content decides; otherwise the same name and size (a good guess, not proof: never automatic)
      if(x && y ? (x.fp && x.fp===y.fp) : (!sure && a.file && a.file===b.file)) join(a,b);
    } }
  const groups=new Map(); for(const a of live){ const r=root(a); if(!groups.has(r)) groups.set(r,[]); groups.get(r).push(a); }
  const refs=new Map(); for(const p of allPages()) for(const t of p.tiles) refs.set(t.audio, (refs.get(t.audio)||0)+1);
  const out=[];
  for(const g of groups.values()){ if(g.length<2) continue;
    const keep=g.reduce((m,a)=>(refs.get(a.id)||0)>(refs.get(m.id)||0)?a:m, g[0]);
    const drop=g.filter(a=>a!==keep && (!refs.get(a.id) || audioLook(a)===audioLook(keep)));
    if(drop.length) out.push({ keep, drop });
  }
  return out;
}
/* Removes the repeated copies: their tiles (in every show) now use the audio that stays, and their files go to the trash.
   auto: without asking (setting «Quitar solos los audios repetidos»); the notice offers to undo, and an undone copy is kept from then on */
async function removeRepeated(groups, auto){
  const n=groups.reduce((s,g)=>s+g.drop.length,0); if(!n) return;
  const ok=auto || await confirmDlg(tr("Quitar {1} audio(s) repetido(s)", n),
    tr("Son copias del mismo archivo. De cada audio se queda uno, y las casillas que usaban las copias pasan a usar el que se queda.")+" "+(provider && provider.trashFile ? tr("Los archivos repetidos van a la papelera de {1} (se pueden recuperar).", whereName()) : "")+" "+tr("Puedes deshacerlo."),
    "Quitar los repetidos", "Cancelar");
  if(!ok) return;
  checkpoint(tr("Quitar {1} audio(s) repetido(s)", n));
  const now=Date.now();
  for(const {keep, drop} of groups) for(const d of drop){
    // a panel that already has the audio that stays loses the copy's tile; elsewhere the tile keeps its place with the audio that stays
    for(const x of S.shows) for(const p of x.pages){ const mine=p.tiles.filter(t=>t.audio===d.id); if(!mine.length) continue;
      mine.forEach(t=>Audio_.stopTile(t.id,30)); x.updatedAt=now;
      if(p.tiles.some(t=>t.audio===keep.id)) p.tiles=p.tiles.filter(t=>!mine.includes(t)); else mine.forEach(t=>{ t.audio=keep.id; }); }
    if(!keep.srcHash && d.srcHash) keep.srcHash=d.srcHash;
    deleteAudio(d.id);
  }
  touch(); render(); preloadAround();
  if(!auto){ toast(tr("{1} audio(s) repetido(s) quitados de la Fonoteca", n), false, { label:"Deshacer", fn:undo }); return; }
  const ids=groups.flatMap(g=>g.drop.map(d=>d.id)), lvl=hist.length;
  toast(tr("Había {1} audio(s) repetido(s) en la Fonoteca (el mismo archivo más de una vez): se ha quedado uno de cada.", n), false, { label:"Deshacer", fn:()=>{
    if(hist.length===lvl) undo();
    DEV.dupKeep=[...new Set([...(DEV.dupKeep||[]), ...ids])].slice(-500); persistDev();
    toast(tr("Los repetidos se quedan. Para que no se quiten solos: Ajustes → Datos → «Quitar solos los audios repetidos»."));
  } });
}
/* ---- folders of the Fonoteca: a path on each audio ("Cuñas/Navidad"); a folder exists while some audio is in it ---- */
function allFolders(){ const set_=new Set(); for(const a of S.audios){ if(!a.folder) continue; const ps=a.folder.split("/"); for(let i=1;i<=ps.length;i++) set_.add(ps.slice(0,i).join("/")); }
  return [...set_].sort((a,b)=>a.localeCompare(b, LANG, { numeric:true, sensitivity:"base" })); }
const folderLabel = f => { const ps=f.split("/"); return "\u2003".repeat(ps.length-1)+"📁 "+ps[ps.length-1]; };
/* Moves audios to a folder ("" = none). One undo step */
function setAudiosFolder(keys, path){
  const as=keys.map(audioById).filter(a=>a && a.folder!==path); if(!as.length) return;
  checkpoint(path ? tr("Mover {1} audio(s) a «{2}»", as.length, path) : tr("Sacar {1} audio(s) de su carpeta", as.length));
  as.forEach(a=>{ a.folder=path; }); touch(); render();
  toast(path ? tr("{1} audio(s) en «{2}»", as.length, path.split("/").pop()) : tr("{1} audio(s) sin carpeta", as.length), false, { label:"Deshacer", fn:undo });
}
/* Renames a folder (its subfolders follow); to its parent ("" = none) to remove it. One undo step */
function renameFolder(from, to, remove){
  const as=S.audios.filter(a=>a.folder===from || (a.folder||"").startsWith(from+"/")); if(!as.length) return;
  checkpoint(remove ? tr("Quitar la carpeta «{1}»", from) : tr("Carpeta «{1}» → «{2}»", from, to));
  as.forEach(a=>{ a.folder=folderPath(to+a.folder.slice(from.length)); }); touch(); render();
  toast(!remove ? tr("Carpeta renombrada") : tr("Carpeta quitada: sus audios siguen en la Fonoteca"), false, { label:"Deshacer", fn:undo });
}
/* «Ver los repetidos»: each audio that stays, with the copies that would go and how many tiles use each */
function repeatedSheet(groups, onRemove){
  const refs=new Map(); for(const x of S.shows) for(const p of x.pages) for(const t of p.tiles) refs.set(t.audio, (refs.get(t.audio)||0)+1);
  const nm=a=>(a.name||stripExt(a.file||""))+" · "+(refs.get(a.id) ? tr("{1} casilla(s)", refs.get(a.id)) : tr("sin casillas"));
  openSheet((sh, close)=>{
    sh.innerHTML='<div class="sh-h"><h2>Ver los repetidos</h2></div><div class="sh-b"><p class="note" style="margin:0">Cada grupo es el mismo archivo cargado más de una vez. Se queda el primero, y las casillas de las copias pasan a usarlo.</p><div class="pagelist" id="rp-l"></div></div><div class="sh-f"><span style="flex:1"></span><button class="btn" id="rp-x">Cerrar</button><button class="btn pri" id="rp-go">Quitar los repetidos</button></div>';
    const l=$("#rp-l",sh);
    for(const g of groups){ const box=document.createElement("div"); box.className="rp-g";
      const k=document.createElement("div"); k.className="rp-k"; k.setAttribute("data-notr",""); k.textContent="✓ "+nm(g.keep); box.appendChild(k);
      for(const d of g.drop){ const r=document.createElement("div"); r.className="rp-d"; r.setAttribute("data-notr",""); r.textContent="✕ "+nm(d); box.appendChild(r); }
      l.appendChild(box); }
    $("#rp-x",sh).onclick=close; $("#rp-go",sh).onclick=()=>{ close(); onRemove(); };
  }, "small");
}
/* The automatic pass: only copies whose content is certainly the same, never while something is on air (a copy's tile may be sounding),
   never with a window open (the user is in the middle of something), and not the copies the user brought back with «Deshacer» */
let dedupeBusy=false;
async function autoDedupe(){
  if(dedupeBusy || !set().autoDedupe || !S || !S.audios || S.audios.length<2) return;
  if(Audio_.anyPlaying() || document.querySelector(".scrim, .menuscrim") || (typeof arranging!=="undefined" && arranging)){ clearTimeout(autoDedupe.t); autoDedupe.t=setTimeout(autoDedupe, 20000); return; }
  dedupeBusy=true;
  try{
    const keep=new Set(DEV.dupKeep||[]);
    const groups=(await findRepeated(true)).map(g=>({ keep:g.keep, drop:g.drop.filter(d=>!keep.has(d.id)) })).filter(g=>g.drop.length);
    if(groups.length && !Audio_.anyPlaying()) await removeRepeated(groups, true);
  } finally { dedupeBusy=false; }
}
/* A panel on the left of the board (the Fonoteca). The board shrinks to make room and stays usable */
function openDock(build){
  const sh=document.createElement("aside"); sh.className="sheet libdock"; sh.id="libdock";
  const close=()=>{ if(!sh.isConnected) return; sh.remove(); document.body.classList.remove("dock-open"); const b=$("#libbtn"); if(b) b.classList.remove("on"); if(sh._onClose) sh._onClose(); window.dispatchEvent(new Event("resize")); };
  sh._close=close;
  document.body.appendChild(sh); document.body.classList.add("dock-open"); { const b=$("#libbtn"); if(b) b.classList.add("on"); }
  build(sh, close);
  dockWidth(sh);
  window.dispatchEvent(new Event("resize"));   // the board is narrower now: lay it out again (dockFit too)
  return close;
}
/* The Fonoteca's width: its right edge can be dragged (mouse, finger or pen) to see long names; saved on this device (DEV.libW).
   Not on narrow screens (phone held upright), where the board needs what is left. Double click or double tap: the usual width */
function applyDockW(){ const w=+DEV.libW||0, st=document.documentElement.style;
  if(w){ st.setProperty("--dockw-user", w+"px"); document.documentElement.classList.add("dockw-set"); }
  else { st.removeProperty("--dockw-user"); document.documentElement.classList.remove("dockw-set"); } }
function dockWidth(sh){
  applyDockW();
  const h=document.createElement("div"); h.className="lib-resize"; h.title=tr("Arrastra para cambiar el ancho de la Fonoteca (doble clic: ancho normal)"); h.setAttribute("aria-hidden","true");
  sh.appendChild(h);
  let raf=0; const relayout=()=>{ if(raf) return; raf=requestAnimationFrame(()=>{ raf=0; window.dispatchEvent(new Event("resize")); }); };
  h.addEventListener("pointerdown", e=>{ if(e.button>0) return; e.preventDefault(); e.stopPropagation();
    try{ h.setPointerCapture(e.pointerId); }catch(_){}
    const x0=e.clientX, w0=sh.getBoundingClientRect().width; document.body.classList.add("dock-resizing");
    const mv=ev=>{ DEV.libW=Math.round(Math.max(260, Math.min(innerWidth-320, 900, w0+ev.clientX-x0))); applyDockW(); relayout(); };
    const up=()=>{ h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
      document.body.classList.remove("dock-resizing"); persistDev(); relayout(); };
    h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up); });
  h.addEventListener("dblclick", ()=>{ DEV.libW=0; persistDev(); applyDockW(); relayout(); });
}
/* With the Fonoteca open the board is narrower than the window, so the narrow-screen layout cannot come from @media (window width):
   these classes say how wide the app really is (CSS below, body.dock-open.app-*) */
function dockFit(){ const w=($("#app")||{}).clientWidth||innerWidth, b=document.body.classList, on=b.contains("dock-open"); b.toggle("app-mid", w<1000); b.toggle("app-narrow", on && w<640); }
window.addEventListener("resize", dockFit);
function closeDock(){ const d=document.getElementById("libdock"); if(d) d._close(); }
/* Dragging an audio of the Fonoteca onto the board (mouse, touch or pen): an empty slot gets it, a full tile changes to it,
   a panel's name in the bottom bar puts it in that panel's first free slot (resting on the name opens that panel) */
function libDrag(e, a, keys){
  keys = keys && keys.length>1 ? keys : [a.id];
  const ghost=document.createElement("div"); ghost.className="libghost"; ghost.textContent = keys.length>1 ? tr("{1} audios", keys.length) : a.name||stripExt(a.file||"");
  document.body.appendChild(ghost); document.body.classList.add("libdrag");
  let over=null, tabTimer=0;
  const mark=el=>{
    if(el===over) return;
    if(over){ over.classList.remove("dropfile","droptab"); } clearTimeout(tabTimer);
    over=el; if(!el) return;
    if(el.classList.contains("tile")){ el.classList.add("dropfile"); el.dataset.droplabel = keys.length>1 ? tr("Soltar para ponerlos desde aquí") : el.dataset.id ? tr("Soltar para cambiar su audio") : tr("Soltar para ponerlo aquí"); }
    else { el.classList.add("droptab"); if(el.dataset.i==null) return; const i=+el.dataset.i; if(i!==cur) tabTimer=setTimeout(()=>{ goPage(i); }, 700); }
  };
  const move=ev=>{ ghost.style.transform=`translate(${ev.clientX+14}px,${ev.clientY+14}px)`;
    // under the finger there may be a notice (toast) or the dragged label: look through them
    const el=document.elementsFromPoint(ev.clientX, ev.clientY).find(x=>x.closest("#board .tile, #tabs .tab[data-i], #tabs .tab.add, #libdock, .scrim"));
    mark(el ? el.closest("#board .tile, #tabs .tab[data-i], #tabs .tab.add") : null); };
  const end=ev=>{ window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
    clearTimeout(tabTimer); const target=ev.type==="pointerup" ? over : null; mark(null);
    ghost.remove(); document.body.classList.remove("libdrag");
    if(target){ if(keys.length>1) dropLibAudios(keys, target); else dropLibAudio(a.id, target); } };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  move(e);
}
/* Several marked audios dropped at once: on a tile, from that slot on (the free ones; full tiles keep theirs); on a panel's
   name, in its free slots; on «+», a new panel with them. Audio already in that panel is not repeated. One undo step */
function dropLibAudios(keys, el){
  if(el.classList.contains("add")){ newPanelWith(keys, false); return; }
  const p = el.classList.contains("tab") ? PV()[+el.dataset.i] : PV()[+el.dataset.pi]; if(!p) return;
  const from = el.classList.contains("tab") ? 0 : +el.dataset.pos;
  const todo=keys.map(audioById).filter(a=>a && !p.tiles.some(t=>t.audio===a.id));
  if(!todo.length){ toast(tr("Ya están todos en «{1}»", p.name)); return; }
  checkpoint(tr("Añadir {1} audio(s) a «{2}»", todo.length, p.name));
  let k=0;
  for(const a of todo){ let fp=freePos(p, from); if(fp<0){ ensureRoom(p); fp=freePos(p, from); }
    if(fp<0){ toast(tr("El panel «{1}» está lleno ({2} casillas).", p.name, MAX_TILES), true); break; }
    p.tiles.push(newTile(a, fp)); k++; }
  if(!k){ hist.pop(); updateUndoBtn(); return; }
  touch(); render(); preloadAround();
  toast(tr("{1} audio(s) puestos en «{2}»", k, p.name)+(k<keys.length && k===todo.length ? " "+tr("(los demás ya estaban)") : ""), false, { label:"Deshacer", fn:undo });
}
function dropLibAudio(id, el){
  const a=audioById(id); if(!a) return; const nm=a.name||stripExt(a.file||"");
  if(el.classList.contains("add")){ newPanelWith([id], false); return; }
  if(el.classList.contains("tab")){
    const p=PV()[+el.dataset.i]; if(!p) return;
    if(p.tiles.some(t=>t.audio===id)){ toast(tr("«{1}» ya está en «{2}»", nm, p.name)); return; }
    checkpoint("Añadir «"+nm+"» a «"+p.name+"»");
    if(!placeInPanel(a, p)){ hist.pop(); updateUndoBtn(); return; }
  } else {
    const p=PV()[+el.dataset.pi], pos=+el.dataset.pos; if(!p) return;
    const t=tileAt(p, pos);
    if(t && t.audio===id) return;
    checkpoint(t ? tr("Cambiar el audio de la casilla {1}", pos+1) : "Añadir «"+nm+"» a «"+p.name+"»");
    if(t){ Audio_.stopTile(t.id,30); t.audio=id; }
    else p.tiles.push(newTile(a, pos));
  }
  touch(); render(); preloadAround();
  toast(tr("«{1}» puesto en el panel", nm), false, { label:"Deshacer", fn:undo });
}
/* The Fonoteca: a panel on the left of the board (the board stays usable, so audio can be dragged onto its tiles) */
function librarySheet(){
  const open=document.getElementById("libdock"); if(open){ if(open._refresh) open._refresh(); return; }
  let q="", filt="all", fold=DEV.libFolder||"*", sortBy=["panel","size","added","played"].includes(DEV.libSort)?DEV.libSort:"name", selMode=false, anchor="", shown=[], limit=100; const sel=new Set(), order=new Map(), sticky=new Set();
  openDock((sh, close)=>{
    sh.innerHTML=`<div class="sh-h"><h2>Fonoteca</h2><button type="button" class="info" id="lib-info" aria-label="Más información">i</button><span class="note" id="lib-n"></span><button class="ib" id="lib-menu" title="Más opciones de la Fonoteca" aria-label="Más opciones de la Fonoteca">${ICON.more}</button><button class="ib" id="lib-close" title="Cerrar la Fonoteca" aria-label="Cerrar la Fonoteca">✕</button></div>
      <div class="sh-b">
        <div class="lib-tools"><input type="text" id="lib-q" placeholder="Buscar…" autocomplete="off"><select id="lib-f"><option value="all">Todos</option><option value="free">Sin panel</option><option value="used">En los paneles</option><optgroup label="Categoría" id="lib-fc"></optgroup></select><select id="lib-d" title="Carpeta" aria-label="Carpeta"></select><select id="lib-o" title="Orden"><option value="name">Por nombre</option><option value="panel">Por panel</option><option value="size">Por tamaño</option><option value="added">Añadidos hace poco</option><option value="played">Sonados hace poco</option></select><button class="btn" id="lib-sel">Seleccionar</button><button class="btn" id="lib-add">Añadir…</button></div>
        <div class="lib-more" id="lib-more" hidden><span data-notr></span>${GDRIVE_OK?'<button class="btn" id="lib-more-gd" data-google>Buscar en Google Drive</button>':''}<button class="btn" id="lib-more-dev">Buscar en este dispositivo</button></div>
        <div class="lib-rep" id="lib-rep" hidden><span data-notr></span><button class="btn" id="lib-rep-see">Ver los repetidos</button><button class="btn" id="lib-rep-go">Quitar los repetidos</button></div>
        <div class="lib-list" id="lib-list"></div>
      </div>
      <div class="sh-f" id="lib-foot"></div>`;
    const list=$("#lib-list",sh), foot=$("#lib-foot",sh);
    // drop files on the Fonoteca to load them
    sh.addEventListener("dragover", e=>{ if(!e.dataTransfer || ![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); e.dataTransfer.dropEffect="copy"; sh.classList.add("dropping"); });
    sh.addEventListener("dragleave", e=>{ if(!sh.contains(e.relatedTarget)) sh.classList.remove("dropping"); });
    sh.addEventListener("drop", async e=>{ e.preventDefault(); sh.classList.remove("dropping"); const fs=await FileDrop.filesFromDrop(e.dataTransfer); if(fs.length){ await addAudioFiles("lib", fs); draw(); } });
    const drawFoot=()=>{
      if(selMode){
        foot.innerHTML='<span class="note" style="flex:1;align-self:center" data-notr></span><button class="btn" id="lf-all">Todos</button><button class="btn" id="lf-pan">Paneles…</button><button class="btn" id="lf-cat">Categoría…</button><button class="btn" id="lf-dir">Carpeta…</button><button class="btn" id="lf-mp3" title="Convertir a MP3 los seleccionados que estén en WAV, AIFF o FLAC">MP3</button><button class="btn danger" id="lf-del" title="Eliminar de Jinglera los audios seleccionados">Eliminar…</button><button class="btn pri" id="lf-x">Listo</button>';
        foot.querySelector(".note").textContent=tr("{1} seleccionado(s)", sel.size);
        $("#lf-pan",sh).disabled = $("#lf-del",sh).disabled = $("#lf-cat",sh).disabled = $("#lf-dir",sh).disabled = !sel.size;
        $("#lf-dir",sh).onclick=()=>{ const ks=[...sel];
          const to=async path=>{ if(path==null) return; setAudiosFolder(ks, path); if(fold!=="*" && fold!=="" && path!==fold && !path.startsWith(fold+"/")) ks.forEach(k=>sticky.add(k)); draw(); };
          popMenu($("#lf-dir",sh), tr("Carpeta de {1} audio(s)", ks.length), [
            { label:tr("Nueva carpeta…"), run:async()=>{ const v=folderPath(await promptDlg(tr("Nueva carpeta"), fold!=="*" && fold ? fold+"/" : "", tr("Crear"))||""); if(v) to(v); } },
            ...allFolders().map(f=>({ label:folderLabel(f), run:()=>to(f) })),
            "-", { label:tr("Sin carpeta"), run:()=>to("") } ]); };
        $("#lf-cat",sh).onclick=()=>{ const ks=[...sel];
          popMenu($("#lf-cat",sh), tr("Categoría de {1} audio(s)", ks.length), [ ...(set().colorRules||[]).filter(r=>r.on).map(r=>({ label:"● "+(ruleLabel(r)||tr("Sin nombre")), run:()=>{ setAudiosCat(ks, r.id); draw(); toast(tr("{1} audio(s) en «{2}»", ks.length, ruleLabel(r)), false, { label:"Deshacer", fn:undo }); } })),
            "-", { label:tr("Sin categoría (automática)"), run:()=>{ setAudiosCat(ks, ""); draw(); } } ]); };
        $("#lf-all",sh).onclick=()=>{ const vis=[...list.querySelectorAll(".lib-row")].map(r=>r.dataset.k); const allOn=vis.length && vis.every(k=>sel.has(k)); vis.forEach(k=>allOn?sel.delete(k):sel.add(k)); draw(); };
        $("#lf-pan",sh).onclick=()=>panelsDlg([...sel], draw);
        $("#lf-mp3",sh).onclick=async()=>{ const ks=[...sel]; close(); await convertExisting(ks); };
        $("#lf-del",sh).onclick=async()=>{ const ks=[...sel];
          if(!await confirmDeleteAudios(ks)) return;
          checkpoint(tr("Eliminar {1} audio(s)", ks.length)); ks.forEach(deleteAudio); sel.clear(); touch(); render(); draw();
          toast(tr("{1} audio(s) eliminados", ks.length), false, { label:"Deshacer", fn:undo }); };
        $("#lf-x",sh).onclick=()=>{ selMode=false; sel.clear(); draw(); };
      }
      // outside selection there is no footer: ✕ closes, the help is behind ⓘ and the rest in ⋮ (room kept for what comes next)
      foot.hidden=!selMode; foot.classList.toggle("lib-selfoot", selMode);
    };
    const draw=()=>{
      fillCats();
      // the chosen order, fixed while the Fonoteca is open: ticking a panel (or playing an audio) neither moves nor hides it
      const all=audioGroups();
      if(all.some(g=>!order.has(g.k))){ const byName=(a,b)=>(a.t.name||a.t.file||"").localeCompare(b.t.name||b.t.file||"", LANG, { numeric:true, sensitivity:"base" });
        const pl=DEV.played||{}, val = sortBy==="size" ? g=>+g.t.size||0 : sortBy==="added" ? g=>+g.t.addedAt||0 : sortBy==="played" ? g=>pl[g.k]||0 : null;
        // biggest / newest first; what has no date (added before 0.66, never played here) goes last, by name
        const sorted=[...all].sort(val ? (a,b)=>(val(b)-val(a)) || byName(a,b) : byName); order.clear(); sorted.forEach((g,i)=>order.set(g.k,i)); }
      all.sort((a,b)=>order.get(a.k)-order.get(b.k));
      for(const k of [...sel]) if(!all.some(g=>g.k===k)) sel.delete(k);
      const fcat = filt.startsWith("cat:") ? filt.slice(4) : null;
      const okF = g => filt==="all" || sticky.has(g.k) || (fcat!=null ? ((ruleFor(g.t)||{}).id||"")===fcat : (filt==="free")===!g.pages.length);
      if(fold!=="*" && fold!=="" && !allFolders().includes(fold)) fold="*";
      fillFolders();
      const okD = g => fold==="*" || sticky.has(g.k) || (fold==="" ? !g.t.folder : g.t.folder===fold || (g.t.folder||"").startsWith(fold+"/"));
      const items=all.filter(g=>okF(g) && okD(g) && (!q || ((g.t.name||"")+" "+(g.t.file||"")).toLowerCase().includes(q)));
      $("#lib-n",sh).textContent = tr("{1} audio(s) · {2} sin panel", all.length, all.filter(g=>!g.pages.length).length);
      $("#lib-sel",sh).hidden = selMode; shown=items.map(g=>g.k);
      list.innerHTML="";
      if(!all.length){ list.innerHTML='<div class="note">La Fonoteca está vacía. Aquí están todos tus audios, y cada uno puede estar en los paneles que quieras.</div><div class="lib-empty"><button class="btn pri" data-e="add">Añadir audios…</button><button class="btn" data-e="sfx" title="20 efectos de sonido de uso libre, en un panel nuevo">Efectos de sonido gratis…</button></div>';
        list.querySelector('[data-e="add"]').onclick=()=>addSheet("lib", { after:draw }); list.querySelector('[data-e="sfx"]').onclick=()=>loadSfxPack(); }
      else if(!items.length) list.innerHTML='<div class="note">Ningún audio coincide con la búsqueda.</div>';
      const makeRow=g=>{ const t=g.t;
        const r=document.createElement("div"); r.className="lib-row"+(t.missing?" missing":"")+(sel.has(g.k)?" sel":""); r.dataset.k=g.k;
        r.innerHTML=(selMode?'<input type="checkbox" class="lib-ck">':'')+'<span class="lib-grip" title="Arrastra a una casilla del panel">⠿</span>'+'<label class="sw0" title="Categoría"><select class="lib-cat" data-a="cat" aria-label="Categoría"></select></label><div class="t"><b data-notr></b><span data-notr></span></div><button class="btn" data-a="play" title="Probar">▶</button>'+(selMode?'':'<button class="btn lib-del" data-a="del" title="Eliminar de Jinglera" aria-label="Eliminar de Jinglera">'+ICON.trash+'</button>')+'<div class="lib-pans"></div>';
        if(selMode) r.querySelector(".lib-ck").checked=sel.has(g.k);
        { const rc=ruleFor(t); r.querySelector(".sw0").style.background=tileColor(t);
          const cs=r.querySelector(".lib-cat"); catOptions(cs, t.cat); r.querySelector(".sw0").title=tr("Categoría")+": "+(rc ? ruleLabel(rc) : tr("ninguna"))+" · "+tr("toca para cambiarla");
          cs.onchange=()=>{ sticky.add(g.k); setAudiosCat(selMode && sel.has(g.k) ? [...sel] : [g.k], cs.value); draw(); }; }
        { const nm=t.name||stripExt(t.file); r.querySelector("b").textContent=nm; r.querySelector("b").title = t.file && t.file!==nm ? nm+"\n"+t.file : nm; }
        { const bits=[]; if(t.folder && t.folder!==fold) bits.push("▸ "+(fold!=="*" && fold && t.folder.startsWith(fold+"/") ? t.folder.slice(fold.length+1) : t.folder));
          if(!g.pages.length) bits.push(tr("Sin panel")); if(t.duration) bits.push(fmtTime(t.duration));
          if(sortBy==="size" && t.size) bits.push((t.size/1048576).toFixed(1)+" MB");
          if(sortBy==="added" && t.addedAt) bits.push(new Date(t.addedAt).toLocaleDateString(LANG));
          if(sortBy==="played"){ const w=(DEV.played||{})[g.k]; if(w) bits.push(new Date(w).toLocaleString(LANG, { dateStyle:"short", timeStyle:"short" })); }
          r.querySelector(".t span").textContent=bits.join(" · "); }
        const pans=r.querySelector(".lib-pans");
        PV().forEach(p=>{ const on=g.pages.includes(p); const c=document.createElement("button"); c.className="pchip"+(on?" on":""); c.dataset.a="pc"; c.setAttribute("data-notr",""); c.textContent=p.name;
          c.title = on ? tr("Quitar de «{1}»", p.name) : tr("Añadir a «{1}»", p.name); c.setAttribute("aria-pressed", on?"true":"false");
          c.onclick=()=>{ sticky.add(g.k); checkpoint((on?"Quitar de «":"Añadir a «")+p.name+"»");
            if(on) removeAudioFromPage(g.k, p); else placeInPanel(g.t, p);
            touch(); render(); preloadAround(); draw(); };
          pans.appendChild(c); });
        // a new panel of the open show, with this audio
        const np=document.createElement("button"); np.className="pchip pnew"; np.dataset.a="np"; np.textContent=tr("+ Nuevo panel"); np.title=tr("Crear un panel nuevo con este audio");
        np.onclick=async()=>{ sticky.add(g.k); if(await newPanelWith([g.k])) draw(); };
        pans.appendChild(np);
        let lp=0, lpDone=false;
        r.addEventListener("pointerdown", e=>{ if(selMode || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest("[data-a]")) return; lpDone=false; lp=setTimeout(()=>{ lpDone=true; selMode=true; sel.add(g.k); anchor=g.k; draw(); }, 500); });
        ["pointerup","pointerleave","pointercancel"].forEach(ev=>r.addEventListener(ev, ()=>clearTimeout(lp)));
        // drag onto the board: from the grip (touch or mouse), or the whole row with the mouse
        const many=()=>selMode && sel.has(g.k) ? [...sel] : [g.k];
        const grip=r.querySelector(".lib-grip"); if(grip) grip.addEventListener("pointerdown", e=>{ e.preventDefault(); e.stopPropagation(); clearTimeout(lp); libDrag(e, t, many()); });
        r.addEventListener("pointerdown", e=>{ if(e.pointerType!=="mouse" || e.button!==0 || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest("[data-a],.lib-grip,input")) return;
          const x0=e.clientX, y0=e.clientY;
          const off=()=>{ window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", off); };
          const mv=ev=>{ if(Math.hypot(ev.clientX-x0, ev.clientY-y0)>6){ off(); clearTimeout(lp); r._dragged=true; libDrag(ev, t, many()); } };
          window.addEventListener("pointermove", mv); window.addEventListener("pointerup", off); });
        r.addEventListener("click", async e=>{
          if(r._dragged){ r._dragged=false; return; }
          const a=e.target.closest("[data-a]");
          if(a && a.dataset.a==="del"){ if(await confirmDeleteAudios([g.k])){ checkpoint("Eliminar «"+(t.name||t.file)+"»"); deleteAudio(g.k); touch(); render(); draw(); toast("«"+(t.name||t.file)+"» eliminado", false, { label:"Deshacer", fn:undo }); } return; }
          // like a tile: it sounds now, or (if it takes long to load) says it is ready instead of starting later over whatever is on air
          if(a && a.dataset.a==="play"){ if(Audio_.playing(t.id).length) Audio_.stopTile(t.id); else Audio_.play(t); return; }
          if(a) return;
          // Ctrl/Cmd + click toggles, Shift + click selects the range from the last clicked audio
          if(e.shiftKey && anchor && shown.includes(anchor)){ const i0=shown.indexOf(anchor), i1=shown.indexOf(g.k); selMode=true; for(let i=Math.min(i0,i1); i<=Math.max(i0,i1); i++) sel.add(shown[i]); draw(); return; }
          if(e.ctrlKey || e.metaKey){ selMode=true; sel.has(g.k)?sel.delete(g.k):sel.add(g.k); anchor=g.k; draw(); return; }
          if(selMode && !lpDone){ sel.has(g.k)?sel.delete(g.k):sel.add(g.k); anchor=g.k; draw(); }
          else if(!selMode) anchor=g.k;
          lpDone=false;
        });
        return r; };
      let more=items.length-limit;
      if(sortBy==="panel"){
        // one section per panel of this show, in the order of its tiles; then the audio on no panel of this show
        const byKey=new Map(items.map(g=>[g.k,g]));
        const head=txt=>{ const h=document.createElement("div"); h.className="lib-sec"; h.setAttribute("data-notr",""); h.textContent=txt; list.appendChild(h); };
        PV().forEach(p=>{ const gs=[...p.tiles].sort((a,b)=>a.pos-b.pos).map(x=>byKey.get(x.audio)).filter((g,i,l)=>g && l.indexOf(g)===i);
          if(!gs.length) return; head(p.name+" · "+gs.length); gs.forEach(g=>list.appendChild(makeRow(g))); });
        const rest=items.filter(g=>!PV().some(p=>g.pages.includes(p)));
        if(rest.length){ head(tr("Sin panel en este show")+" · "+rest.length); rest.slice(0, limit).forEach(g=>list.appendChild(makeRow(g))); }
        more=rest.length-limit;
      } else for(const g of items.slice(0, limit)) list.appendChild(makeRow(g));
      if(more>0){ const mb=document.createElement("button"); mb.className="btn"; mb.style.alignSelf="center"; mb.textContent=tr("Mostrar {1} más", Math.min(100, more)); mb.onclick=()=>{ limit+=100; draw(); }; list.appendChild(mb); }
      drawFoot();
    };
    // the category filter lists the categories as they are now (they can change in Settings while the Fonoteca is open)
    const fillCats=()=>{ const og=$("#lib-fc",sh); og.innerHTML=""; for(const r of set().colorRules||[]){ if(!r.on) continue; const o=document.createElement("option"); o.value="cat:"+r.id; o.textContent="● "+(ruleLabel(r)||tr("Sin nombre")); o.style.color=r.c; og.appendChild(o); }
      const o=document.createElement("option"); o.value="cat:"; o.textContent=tr("Sin categoría"); og.appendChild(o);
      if(![...$("#lib-f",sh).options].some(o=>o.value===filt)) filt="all"; $("#lib-f",sh).value=filt; };
    $("#lib-f",sh).onchange=e=>{ filt=e.target.value; sticky.clear(); limit=100; draw(); };
    $("#lib-o",sh).value=sortBy; $("#lib-o",sh).onchange=e=>{ sortBy=e.target.value; DEV.libSort=sortBy; persistDev(); order.clear(); limit=100; draw(); };
    // folders: «Todas las carpetas», «Sin carpeta» and every folder (subfolders indented under theirs); a folder shows its subfolders' audio too
    const fillFolders=()=>{ const d=$("#lib-d",sh); d.innerHTML=""; const add=(v,t)=>{ const o=document.createElement("option"); o.value=v; o.textContent=t; d.appendChild(o); };
      add("*", tr("Todas las carpetas")); const fs=allFolders(); if(fs.length) add("", tr("Sin carpeta")); fs.forEach(f=>add(f, folderLabel(f)));
      d.value=fold; d.hidden=!fs.length && fold==="*"; };
    $("#lib-d",sh).onchange=e=>{ fold=e.target.value; DEV.libFolder=fold; persistDev(); sticky.clear(); limit=100; draw(); };
    $("#lib-close",sh).onclick=close;
    sh._refresh=draw;   // the board changed (a drop, undo, sync…): the list follows it
    // what is not in the Fonoteca yet can be searched for in Google Drive (its picker opens with the words already typed)
    // or on this device (the system's file window, which has its own search box)
    const more=$("#lib-more",sh), typed=()=>$("#lib-q",sh).value.trim();
    const showMore=()=>{ const w=typed(); more.hidden=!w; if(w) $("span",more).textContent=tr("¿No está en la Fonoteca? Busca «{1}» en:", w); };
    const loadFound=async fs=>{ if(fs && fs.length){ await addAudioFiles("lib", fs); draw(); } };
    const gdb=$("#lib-more-gd",sh); if(gdb) gdb.onclick=async()=>loadFound(await fromGoogleDrive(null, typed()));
    $("#lib-more-dev",sh).onclick=async()=>loadFound(await pickFiles(true, tr("Busca «{1}» con la lupa de esta ventana", typed())));
    $("#lib-q",sh).oninput=e=>{ q=e.target.value.trim().toLowerCase(); limit=100; showMore(); draw(); };
    $("#lib-sel",sh).onclick=()=>{ selMode=true; draw(); };
    $("#lib-add",sh).onclick=()=>addSheet("lib", { after:draw });
    $("#lib-info",sh).dataset.info=tr("Arrastra un audio (⠿) a una casilla o al nombre de un panel, o toca un panel para ponerlo o quitarlo. Toca el color de un audio para elegir su categoría. Para seleccionar varios, mantén pulsado un audio (o usa Ctrl o Mayús al hacer clic); con varios marcados, arrastra uno de ellos para llevarlos todos, o usa los botones de abajo. Para cargar audios desde el ordenador, suéltalos sobre la Fonoteca: si sueltas carpetas, se crean las mismas carpetas aquí. Para meter audios en una carpeta, márcalos y pulsa «Carpeta…».");
    $("#lib-menu",sh).onclick=()=>popMenu($("#lib-menu",sh), tr("Fonoteca"), [
      ...(fold!=="*" && fold ? [
        { label:tr("Cambiar el nombre de «{1}»…", fold.split("/").pop()), run:async()=>{ const v=folderPath(await promptDlg(tr("Nombre de la carpeta"), fold, tr("Guardar"))||""); if(v && v!==fold){ renameFolder(fold, v); fold=v; DEV.libFolder=v; persistDev(); draw(); } } },
        { label:tr("Quitar la carpeta «{1}» (los audios se quedan)", fold.split("/").pop()), run:()=>{ const up=fold.split("/").slice(0,-1).join("/"); renameFolder(fold, up, true); fold=up||"*"; DEV.libFolder=fold; persistDev(); draw(); } }, "-" ] : []),
      { label:tr("Efectos de sonido gratis…"), run:()=>loadSfxPack() },
      { label:tr("Descargar una copia de todo (.zip)"), run:()=>exportZip() } ]);
    // repeated audio (the same file loaded more than once): offer to remove the copies
    let repeated=[];
    const checkRepeated=async()=>{ repeated=await findRepeated(); const n=repeated.reduce((s,g)=>s+g.drop.length,0), b=$("#lib-rep",sh); if(!b) return;
      b.hidden=!n; if(n) $("span",b).textContent=tr("Hay {1} audio(s) repetido(s) en la Fonoteca: el mismo archivo cargado más de una vez.", n); };
    $("#lib-rep-go",sh).onclick=async()=>{ await removeRepeated(repeated); draw(); checkRepeated(); };
    $("#lib-rep-see",sh).onclick=()=>repeatedSheet(repeated, async()=>{ await removeRepeated(repeated); draw(); checkRepeated(); });
    draw(); checkRepeated();
  });
}
async function moveTile(id, toPageIdx, toPos, mode){
  const ft = findTile(id); if(!ft) return;
  const from = ft.p, t = ft.t, to = PV()[toPageIdx];
  if(!to) return;
  if(from===to && t.pos===toPos) return;
  mode = mode || (tileAt(to, toPos) ? "swap" : "move");
  const snap=snapS();
  if(!commitOp({ page:from, tile:t, idx:t.pos }, { mode, page:to, pos:toPos })) return;
  checkpoint("Mover «"+(t.name||t.file)+"»", snap);
  touch(); render();
}
/* A tile dropped on a panel's name in the bottom bar: to the first free slot of that panel (it grows if full) */
async function moveToPanel(id, toPageIdx){
  const ft=findTile(id), to=PV()[toPageIdx];
  if(!ft || !to || ft.p===to) return;
  let fp=freePos(to); if(fp<0){ ensureRoom(to); fp=freePos(to); }
  if(fp<0){ toast(tr("El panel «{1}» está lleno", to.name), true); return; }
  await moveTile(id, toPageIdx, fp, "move");
  toast(tr("«{1}» movido a «{2}»", ft.t.name||stripExt(ft.t.file||""), to.name), false, { label:"Deshacer", fn:undo });
}
async function addPage(name){
  const generic = !(name||"").trim();
  if(generic){ let n=S.pages.length+1; while(S.pages.some(x=>x.name===tr("Panel {1}", n))) n++; name=tr("Panel {1}", n); }
  name = name.trim();
  const p = newPage(name);
  checkpoint("Nuevo panel «"+name+"»");
  S.pages.push(p); cur = Math.max(0, PV().indexOf(p)); touch(); render(true);
  if(generic) toast(tr("«{1}» creado. Toca su nombre arriba para cambiarlo o para más opciones.", name), false, { label:"Deshacer", fn:undo });
}
async function renamePage(p, name){
  name=name.trim(); if(!name || name===p.name) return;
  checkpoint("Renombrar «"+p.name+"»");
  p.name = name;
  touch(); render();
}
async function deletePage(p){
  const n=p.tiles.length;
  const ok = await confirmDlg("Eliminar el panel «"+p.name+"»", n ? tr("Sus {1} jingle(s) no se borran: siguen en la Fonoteca y en los demás paneles donde estén.", n) : "El panel está vacío.", "Eliminar panel", "Cancelar");
  if(!ok) return;
  checkpoint("Eliminar el panel «"+p.name+"»");
  p.tiles.forEach(t=>Audio_.stopTile(t.id,30));
  S.pages = S.pages.filter(x=>x!==p);
  if(!S.pages.length) S.pages.push(newPage(tr("Panel {1}",1)));
  cur = clamp(cur,0,PV().length-1);
  touch(); render(true);
  toast("Panel «"+p.name+"» eliminado", false, { label:"Deshacer", fn:undo });
}
function goPage(i, anim=true){
  i = clamp(i, 0, PV().length-1);
  if(i===cur){ UI.positionTrack(anim); return; }
  cur = i; DEV.lastPage=i; persistDev();
  UI.ensurePages(); UI.positionTrack(anim); UI.renderChrome(); preloadAround();
  setTimeout(()=>softSync(), 350);
  setTimeout(()=>UI.placeHandles(), anim?300:0);
}

