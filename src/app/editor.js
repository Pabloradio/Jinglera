/* ------------------------- audio analysis ------------------------- */
/* Biquad (RBJ cookbook) run over a channel in place */
function biquad(x, sr, type, f0, gainDb, Q){
  const w=2*Math.PI*f0/sr, cw=Math.cos(w), sw=Math.sin(w), A=Math.pow(10,gainDb/40), al=sw/(2*Q);
  let b0,b1,b2,a0,a1,a2;
  if(type==="hs"){ const r=2*Math.sqrt(A)*al; b0=A*((A+1)+(A-1)*cw+r); b1=-2*A*((A-1)+(A+1)*cw); b2=A*((A+1)+(A-1)*cw-r); a0=(A+1)-(A-1)*cw+r; a1=2*((A-1)-(A+1)*cw); a2=(A+1)-(A-1)*cw-r; }
  else if(type==="hp"){ b0=(1+cw)/2; b1=-(1+cw); b2=(1+cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }
  else { b0=(1-cw)/2; b1=1-cw; b2=(1-cw)/2; a0=1+al; a1=-2*cw; a2=1-al; }   // lp
  b0/=a0; b1/=a0; b2/=a0; a1/=a0; a2/=a0;
  let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<x.length;i++){ const v=x[i], y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2; x2=x1; x1=v; y2=y1; y1=y; x[i]=y; }
  return x;
}
/* Integrated loudness (ITU-R BS.1770: K-weighting, 400 ms blocks, gates at −70 LUFS and −10 LU) and sample peak */
function measureLoudness(buf){
  const sr=buf.sampleRate, n=buf.length, hop=Math.max(1, Math.round(sr*0.1));
  const segs=Math.max(1, Math.ceil(n/hop)), z=new Float64Array(segs); let peak=0;
  for(let c=0;c<buf.numberOfChannels;c++){
    const d=buf.getChannelData(c); for(let i=0;i<d.length;i++){ const a=d[i]<0?-d[i]:d[i]; if(a>peak) peak=a; }
    const k=biquad(biquad(Float32Array.from(d), sr, "hs", 1681.97, 4, 0.7071), sr, "hp", 38.13, 0, 0.5);
    for(let i=0;i<n;i++) z[(i/hop)|0]+=k[i]*k[i];
  }
  const blocks=[], L=v=>-0.691+10*Math.log10(v+1e-12);
  if(segs<4) blocks.push(z.reduce((a,b)=>a+b,0)/n);
  else for(let i=0;i+4<=segs;i++) blocks.push((z[i]+z[i+1]+z[i+2]+z[i+3])/(Math.min(n,(i+4)*hop)-i*hop));
  const abs=blocks.filter(b=>L(b)>-70); if(!abs.length) return { lufs:-Infinity, peak };
  const rel=L(abs.reduce((a,b)=>a+b,0)/abs.length)-10, g=abs.filter(b=>L(b)>rel);
  return { lufs:L(g.reduce((a,b)=>a+b,0)/g.length), peak };
}
/* Gain that brings an audio to the chosen level, without its peaks going over −1 dBFS */
function normGainFor(m){
  if(!isFinite(m.lufs) || m.peak<=0) return 1;
  const want=Math.pow(10, (set().normTarget-m.lufs)/20), cap=Math.pow(10,-1/20)/m.peak;
  return clamp(Math.min(want, cap), 0.05, 16);
}
/* Normalizes the given audios (by audio key): a gain stored with each tile; the files are not touched */
async function normalizeKeys(keys, opts={}){
  if(set().normMode==="file") return normalizeFiles(keys, opts);
  let done=0, skipped=0;
  if(!opts.noCheckpoint) checkpoint(keys.length===1 ? "Normalizar" : tr("Normalizar {1} audio(s)", keys.length));
  try{
    for(let i=0;i<keys.length;i++){
      const a=audioById(keys[i]); if(!a || a.missing){ skipped++; continue; }
      if(keys.length>1) showProgress(tr("Normalizando {1}/{2}…", i+1, keys.length), i/keys.length);
      const b=await Audio_.decode(a.blobKey);
      if(!b || b.stream){ skipped++; continue; }
      a.norm=+normGainFor(measureLoudness(b)).toFixed(4); done++;
      await sleep(0);
    }
  } finally { if(keys.length>1) hideProgress(); }
  touch(); render();
  if(!opts.quiet) toast(skipped ? tr("{1} audio(s) normalizados; {2} no se pudieron analizar (no están en este dispositivo o duran más de 5 minutos)", done, skipped) : tr("{1} audio(s) normalizados", done), skipped>0, { label:"Deshacer", fn:undo });
  return done;
}
/* File mode: a copy of each audio with the gain already applied replaces it (WAV for lossless originals, MP3 otherwise) */
function wavBlob(buf, g){
  const ch=Math.min(2, buf.numberOfChannels), n=buf.length, sr=buf.sampleRate, d=[...Array(ch)].map((_,c)=>buf.getChannelData(c));
  const out=new DataView(new ArrayBuffer(44+n*ch*2)), w=(o,s)=>{ for(let i=0;i<s.length;i++) out.setUint8(o+i, s.charCodeAt(i)); };
  w(0,"RIFF"); out.setUint32(4,36+n*ch*2,true); w(8,"WAVEfmt "); out.setUint32(16,16,true); out.setUint16(20,1,true); out.setUint16(22,ch,true);
  out.setUint32(24,sr,true); out.setUint32(28,sr*ch*2,true); out.setUint16(32,ch*2,true); out.setUint16(34,16,true); w(36,"data"); out.setUint32(40,n*ch*2,true);
  let o=44; for(let i=0;i<n;i++) for(let c=0;c<ch;c++){ let v=d[c][i]*g; v=v<-1?-1:v>1?1:v; out.setInt16(o, v<0?v*32768:v*32767, true); o+=2; }
  return new Blob([out.buffer], { type:"audio/wav" });
}
async function normalizeFiles(keys, opts={}){
  let ok=0, skipped=0, fail=0; const swap=new Map(), target=set().normTarget;
  try{
    for(let i=0;i<keys.length;i++){
      showProgress(tr("Normalizando {1}/{2}…", i+1, keys.length), i/keys.length);
      const a=audioById(keys[i]);
      if(!a || a.missing || swap.has(a.blobKey)){ skipped++; continue; }
      const b=await Audio_.decode(a.blobKey);
      if(!b || b.stream){ skipped++; continue; }
      try{
        const g=normGainFor(measureLoudness(b));
        if(Math.abs(20*Math.log10(g))>=0.1){   // already at the level: the file stays as it is
          const base=stripExt(a.file||a.name||"audio").replace(/ \[norm\]$/,"")+" [norm]";
          const kb=set().mp3Mode!=="off" ? set().mp3Mode : "320";
          const f = LOSSLESS.test(a.file||"") ? new File([wavBlob(b,g)], base+".wav", { type:"audio/wav" }) : new File([await Mp3.encodeBuffer(b, g, kb)], base+".mp3", { type:"audio/mpeg" });
          await swapAudioFile(a, f, swap);
        }
        a.norm=0; a.nf=target; ok++;
      }catch(e){ fail++; console.warn("normalize file", a.file, e); }
      await sleep(0);
    }
    await swapInBackups(swap);
  } finally { hideProgress(); }
  if(swap.size) clearHistory();
  touch(); render(); preloadAround(); if(swap.size) gcBlobs();
  if(!opts.quiet || fail || skipped) toast(tr("{1} audio(s) normalizados", ok)+(skipped?" · "+tr("{1} sin analizar (no están en este dispositivo o duran más de 5 minutos)", skipped):"")+(fail?" · "+tr("{1} con error", fail):""), !!(fail||skipped));
  return ok;
}
function unnormalizeAll(){
  const as=S.audios.filter(a=>a.norm);
  if(!as.length){ toast("Ningún audio está normalizado"); return; }
  checkpoint("Quitar la normalización"); as.forEach(a=>{ a.norm=0; }); touch(); render();
  toast(tr("Normalización quitada de {1} audio(s)", as.length), false, { label:"Deshacer", fn:undo });
}
const fmtDb = g => { const d=20*Math.log10(g); return (d>=0?"+":"")+d.toFixed(1)+" dB"; };
/* Where the first hit is: for jingles that open with a rising cymbal or a swell, the moment the rhythm comes in.
   Looks for the strongest sudden rise of energy (above all in the bass) in the first seconds and takes the first one close to it. */
function firstHitAt(buf){
  const sr=buf.sampleRate, n=buf.length, fr=Math.max(1, Math.round(sr*0.01));
  const nf=Math.min(Math.floor(n/fr), Math.round(Math.min(12, buf.duration*0.7)/0.01));
  if(nf<20) return null;
  const mono=new Float32Array(nf*fr);
  for(let c=0;c<buf.numberOfChannels;c++){ const d=buf.getChannelData(c); for(let i=0;i<mono.length;i++) mono[i]+=d[i]/buf.numberOfChannels; }
  const low=biquad(Float32Array.from(mono), sr, "lp", 160, 0, 0.7071);
  const E=new Float64Array(nf), EL=new Float64Array(nf); let emax=0;
  for(let f=0;f<nf;f++){ let a=0,b=0; for(let i=f*fr;i<(f+1)*fr;i++){ a+=mono[i]*mono[i]; b+=low[i]*low[i]; } E[f]=a/fr; EL[f]=b/fr; if(E[f]>emax) emax=E[f]; }
  if(emax<=0) return null;
  const lg=v=>10*Math.log10(v+emax*1e-6), O=new Float64Array(nf); let best=0;
  for(let f=6;f<nf;f++){
    if(E[f]<emax*0.003) continue;   // quieter than −25 dB from the loudest: not a hit
    let pa=0,pb=0; for(let k=f-6;k<f-1;k++){ pa+=E[k]; pb+=EL[k]; } pa/=5; pb/=5;
    O[f]=Math.max(0, lg(EL[f])-lg(pb)) + 0.5*Math.max(0, lg(E[f])-lg(pa));
    if(O[f]>best) best=O[f];
  }
  if(best<6) return null;   // nothing that clearly sounds like a hit
  let f0=-1; for(let f=6;f<nf;f++) if(O[f]>=best*0.6){ f0=f; break; }
  if(f0<0) return null;
  // within that frame, the first sample that rises clearly; a few milliseconds earlier so the attack stays whole
  let m=0; for(let i=(f0-1)*fr;i<(f0+1)*fr;i++) m=Math.max(m, Math.abs(mono[i]));
  let i0=(f0-1)*fr; while(i0<(f0+1)*fr && Math.abs(mono[i0])<m*0.25) i0++;
  return Math.max(0, i0/sr-0.004);
}
/* The categories, edited in the list itself: name, condition, «and» condition…, colour */
function drawColorRules(box){
  const rules=set().colorRules;
  let saveT=0; const save=(now)=>{ clearTimeout(saveT); const go=()=>{ touch({ keepShowDate:true }); render(); counts(); }; if(now) go(); else saveT=setTimeout(go, 400); };
  const counts=()=>{ const n=new Map(); for(const a of S.audios){ if(a.color) continue; const r=ruleFor(a); if(r) n.set(r.id,(n.get(r.id)||0)+1); }
    box.querySelectorAll(".crule").forEach(row=>{ const r=rules.find(x=>x.id===row.dataset.id); const el=row.querySelector(".cr-n"); if(r && el) el.textContent = r.on ? (n.get(r.id)||0)+" ♪" : ""; if(r && el) el.title=tr("{1} jingle(s)", n.get(r.id)||0); }); };
  const numIn=(v, on)=>{ const i=document.createElement("input"); i.type="number"; i.min=0; i.step=0.5; i.className="cr-num"; i.value=v??""; i.oninput=()=>{ const x=parseFloat(String(i.value).replace(",", ".")); on(isFinite(x) && x>0 ? Math.round(x*10)/10 : null); }; return i; };
  const condEl=(r, c)=>{
    const w=document.createElement("span"); w.className="cr-cond";
    const sel=document.createElement("select"); sel.className="cr-sel";
    for(const [k,l] of COND_TYPES){ const o=document.createElement("option"); o.value=k; o.textContent=tr(l); sel.appendChild(o); }
    sel.value=c.t; w.appendChild(sel);
    const fill=()=>{ while(w.childNodes.length>1) w.lastChild.remove();
      if(c.t==="name"||c.t==="noname"){ const i=document.createElement("input"); i.type="text"; i.maxLength=40; i.className="cr-txt"; i.placeholder=tr("cuña"); i.value=c.q||""; i.oninput=()=>{ c.q=i.value.trim(); save(); }; w.appendChild(i); }
      else if(c.t==="between"){ w.appendChild(numIn(c.a, v=>{ if(v==null) delete c.a; else c.a=v; save(); })); w.appendChild(document.createTextNode(" "+tr("y")+" ")); w.appendChild(numIn(c.b, v=>{ if(v==null) delete c.b; else c.b=v; save(); })); w.appendChild(document.createTextNode(" s")); }
      else if(c.t==="more"||c.t==="less"){ w.appendChild(numIn(c.a, v=>{ if(v==null) delete c.a; else c.a=v; save(); })); w.appendChild(document.createTextNode(" s")); }
      if(r.conds.length>1){ const x=document.createElement("button"); x.type="button"; x.className="cr-cx"; x.textContent="×"; x.title=tr("Quitar esta condición"); x.onclick=()=>{ r.conds.splice(r.conds.indexOf(c),1); save(true); draw(); }; w.appendChild(x); } };
    sel.onchange=()=>{ const txt=(c.t==="name"||c.t==="noname") && (sel.value==="name"||sel.value==="noname"); c.t=sel.value; if(!txt) delete c.q; delete c.a; delete c.b; fill(); save(); const f=w.querySelector("input"); if(f) f.focus(); };
    fill(); return w; };
  const draw=()=>{ box.innerHTML="";
    for(const r of rules){
      const row=document.createElement("div"); row.className="crule"+(r.on?" on":""); row.dataset.id=r.id;
      row.innerHTML='<span class="cr-drag" title="Arrastra para cambiar el orden" aria-hidden="true">⠿</span><input type="checkbox" class="cr-on" aria-label="Activar"><input type="text" class="cr-name" maxlength="40" aria-label="Nombre de la categoría"><span class="cr-conds"></span><span class="cr-end"><span class="cr-n"></span><input type="color" class="cr-c" aria-label="Color"><button type="button" class="ib" data-d="-1" aria-label="Subir">↑</button><button type="button" class="ib" data-d="1" aria-label="Bajar">↓</button><button type="button" class="ib cr-del" aria-label="Eliminar la categoría" title="Eliminar la categoría">×</button></span>';
      const nm=row.querySelector(".cr-name"); nm.value=r.name||""; nm.placeholder=tr("Nombre"); nm.oninput=()=>{ r.name=nm.value.trim(); save(); };
      const cw=row.querySelector(".cr-conds");
      r.conds.forEach((c,k)=>{ if(k){ const y=document.createElement("span"); y.className="cr-y"; y.textContent=tr("y"); cw.appendChild(y); } cw.appendChild(condEl(r,c)); });
      if(r.conds.length<4){ const more=document.createElement("button"); more.type="button"; more.className="linkbtn cr-more"; more.textContent=tr("+ y…"); more.title=tr("Añadir otra condición");
        more.onclick=()=>{ const used=new Set(r.conds.map(c=>c.t)); r.conds.push({ t:COND_TYPES.map(k=>k[0]).find(k=>!used.has(k)) || "name" }); draw(); const sels=box.querySelectorAll('.crule[data-id="'+r.id+'"] .cr-sel'); if(sels.length) sels[sels.length-1].focus(); };
        cw.appendChild(more); }
      const on=row.querySelector(".cr-on"); on.checked=r.on; on.onchange=()=>{ r.on=on.checked; row.classList.toggle("on", r.on); save(true); };
      const cc=row.querySelector(".cr-c"); cc.value=r.c; cc.oninput=()=>{ r.c=cc.value; render(); }; cc.onchange=()=>{ r.c=cc.value; save(true); };
      const i0=rules.indexOf(r); row.querySelector('[data-d="-1"]').disabled = i0===0; row.querySelector('[data-d="1"]').disabled = i0===rules.length-1;
      row.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{ const i=rules.indexOf(r), j=i+(+b.dataset.d); if(j<0||j>=rules.length) return; rules.splice(i,1); rules.splice(j,0,r); save(true); draw(); });
      row.querySelector(".cr-del").onclick=()=>{ rules.splice(rules.indexOf(r),1); save(true); draw(); toast(tr("Categoría eliminada"), false, { label:tr("Deshacer"), fn:()=>{ rules.splice(Math.min(i0,rules.length),0,r); save(true); draw(); } }); };
      // drag the handle (mouse or finger): the row follows and the others make room
      const h=row.querySelector(".cr-drag");
      h.onpointerdown=e=>{ e.preventDefault(); row.classList.add("dragging");
        const move=ev=>{ let before=null; for(const o of box.querySelectorAll(".crule")){ if(o===row) continue; const bb=o.getBoundingClientRect(); if(ev.clientY < bb.top+bb.height/2){ before=o; break; } }
          if(before){ if(row.nextSibling!==before) box.insertBefore(row, before); } else if(box.lastElementChild!==row) box.appendChild(row); };
        const up=()=>{ window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); row.classList.remove("dragging");
          const ids=[...box.querySelectorAll(".crule")].map(x=>x.dataset.id); const before=rules.map(x=>x.id).join();
          rules.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)); if(rules.map(x=>x.id).join()!==before){ save(true); draw(); } };
        window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); };
      box.appendChild(row);
    }
    if(!rules.length){ const e=document.createElement("div"); e.className="note"; e.textContent=tr("No hay categorías: crea una con «+ Nueva categoría»."); box.appendChild(e); }
    counts();
  };
  const add=document.createElement("button"); add.type="button"; add.className="btn"; add.textContent=tr("+ Nueva categoría"); add.style.alignSelf="flex-start";
  add.onclick=()=>{ const used=new Set(rules.map(x=>x.c)); const r={ id:"cat-"+uid().slice(0,6), name:"", on:true, c:COLORS.find(x=>!used.has(x)) || COLORS[rules.length%COLORS.length], conds:[{ t:"between" }] };
    rules.push(r); save(true); draw(); const n=box.querySelector('.crule[data-id="'+r.id+'"] .cr-name'); if(n) n.focus(); };
  box.after(add);
  draw();
}
/* Automatic colours by category (Settings → Display): for jingles without a colour of their own */
/* A category matches when the jingle meets all its conditions; an empty condition (no text, no seconds) does not count */
const condReady = c => (c.t==="name"||c.t==="noname") ? !!c.q : c.t==="between" ? (c.a!=null || c.b!=null) : (c.t==="more"||c.t==="less") ? c.a!=null : true;
const ruleHasCriteria = r => (r.conds||[]).some(condReady);
function ruleMatches(r, t){
  const cs=(r.conds||[]).filter(condReady); if(!cs.length) return false;
  const d=t.duration||0, len=d ? Math.max(0, (t.trimEnd>0?t.trimEnd:d)-(t.trimStart||0)) : 0, nm=((t.name||"")+" "+(t.file||"")).toLowerCase();
  return cs.every(c=>{
    if(c.t==="name") return nm.includes(c.q.toLowerCase());
    if(c.t==="noname") return !nm.includes(c.q.toLowerCase());
    if(c.t==="between") return len>0 && (c.a==null || len>=c.a) && (c.b==null || len<=c.b);
    if(c.t==="more") return len>c.a;
    if(c.t==="less") return len>0 && len<c.a;
    if(c.t==="acap") return t.duck || ACAPELLA_RE.test(nm);
    if(c.t==="loop") return !!t.loop;
    if(c.t==="duck") return !!t.duck;
    return false; });
}
/* The category of a jingle: the one chosen by hand (if it still exists and is active), else the first whose conditions it meets */
function ruleFor(t){ const rs=set().colorRules||[];
  if(t.cat){ const r=rs.find(x=>x.id===t.cat); if(r && r.on) return r; }
  for(const r of rs) if(r.on && ruleMatches(r, t)) return r; return null; }
/* Options of a «Categoría» dropdown: «Automática» (by conditions) and every category, the disabled ones marked */
function catOptions(sel, cur){
  sel.innerHTML=""; const add=(v, txt)=>{ const o=document.createElement("option"); o.value=v; o.textContent=txt; sel.appendChild(o); return o; };
  add("", tr("Sin categoría (automática)"));
  for(const r of set().colorRules||[]) add(r.id, "● "+(ruleLabel(r)||tr("Sin nombre"))+(r.on?"":" "+tr("(desactivada)"))).style.color=r.c;
  if(cur && ![...sel.options].some(o=>o.value===cur)) cur="";
  sel.value=cur||"";
}
/* Gives audios a category by hand: its colour shows at once (a colour chosen by hand would hide it, so it goes). One undo step */
function setAudiosCat(keys, cat){
  const as=keys.map(audioById).filter(a=>a && (a.cat!==cat || (cat && a.color))); if(!as.length) return;
  const r=(set().colorRules||[]).find(x=>x.id===cat);
  checkpoint(r ? tr("Categoría «{1}»", ruleLabel(r)) : tr("Quitar la categoría"));
  as.forEach(a=>{ a.cat=cat; if(cat) a.color=""; });
  touch(); render();
}
function ruleSummary(r){
  const n=v=>String(v).replace(".", ",");
  const p=(r.conds||[]).filter(condReady).map(c=> c.t==="name" ? tr("con «{1}» en el nombre", c.q) : c.t==="noname" ? tr("sin «{1}» en el nombre", c.q)
    : c.t==="between" ? (c.a!=null && c.b!=null ? tr("de {1} a {2} s", n(c.a), n(c.b)) : c.a!=null ? tr("desde {1} s", n(c.a)) : tr("hasta {1} s", n(c.b)))
    : c.t==="more" ? tr("más de {1} s", n(c.a)) : c.t==="less" ? tr("menos de {1} s", n(c.a))
    : c.t==="acap" ? tr("acapellas") : c.t==="loop" ? tr("en bucle") : tr("con ducking"));
  return p.join(" · ");
}
const ruleLabel = r => r.name || ruleSummary(r);
/* The colour a tile shows: its own, else the first automatic rule it matches, else one from its file name */
function tileColor(t){ if(t.color) return t.color; const r=ruleFor(t); if(r) return r.c; const k=t.file||t.id||""; let h=0; for(let i=0;i<k.length;i++) h=(h*31+k.charCodeAt(i))|0; return COLORS[Math.abs(h)%COLORS.length]; }
/* New audio whose name says it is an a cappella: offer ducking (and normalize it if that is set) */
let newTilesQ=[], newTilesT=0;
function onNewTiles(as){
  newTilesQ.push(...as.filter(Boolean)); clearTimeout(newTilesT);
  newTilesT=setTimeout(async()=>{
    const list=newTilesQ.filter(a=>S.audios.includes(a)); newTilesQ=[];
    if(!list.length) return;
    if(set().autoNorm) await normalizeKeys(list.map(a=>a.id), { noCheckpoint:true, quiet:true });
    if(!set().detectAcapella) return;
    const ac=list.filter(a=>!a.duck && ACAPELLA_RE.test((a.name||"")+" "+(a.file||"")));
    if(!ac.length) return;
    const names=ac.slice(0,4).map(a=>"«"+(a.name||a.file)+"»").join(", ")+(ac.length>4?" …":"");
    const { ok, remember } = await choiceDlg(ac.length===1 ? tr("¿Es una acapella?") : tr("¿Son acapellas?"),
      (ac.length===1 ? tr("Por su nombre, {1} parece una acapella.", names) : tr("Por su nombre, {1} parecen acapellas.", names))+" "+tr("¿Activo «Bajar el volumen de los demás mientras suena» (ducking)? Así, si suena mientras suena otro audio, no lo corta: lo baja de volumen mientras se oye la voz."),
      tr("Activar ducking"), tr("No"), tr("No volver a preguntarlo (se puede cambiar en Ajustes → Sonido)"));
    if(remember){ set().detectAcapella=false; touch(); }
    if(!ok) return;
    checkpoint("Activar ducking");
    ac.forEach(a=>{ a.duck=true; });
    touch(); render();
    toast(tr("Ducking activado en {1} audio(s)", ac.length), false, { label:"Deshacer", fn:undo });
  }, 900);
}
const ACAPELLA_RE = /cap+el+a|acap|(^|[^a-z0-9])cap($|[^a-z0-9])/i;

/* ------------------------- waveform (tile editor) ------------------------- */
/* The whole audio drawn as a waveform: tap or drag to put the cursor, ▶ plays from it, «Marcar inicio» / «Marcar final»
   set the audio's «Empezar en» / «Terminar en» (trimStart / trimEnd); the two marks can also be dragged.
   + / − zoom around the cursor to find an exact point; the bar below moves along the zoomed audio. */
function waveEditor(root, a, onTrim){
  const box=$("#te-wave",root), cv=$("canvas",box), note=$(".wv-note",box), bar=$("#wv-bar",root), at=$("#wv-at",bar), pl=$("#wv-play",bar), scr=$("#wv-scroll",root);
  let buf=null, dur=a.duration||0, cur=a.trimStart||0, zoom=1, from=0, peaks=null, peaksKey="", drag=null, raf=0, pv=null;
  const W=()=>Math.max(100, box.clientWidth), H=()=>cv.clientHeight||96;
  const span=()=>dur/zoom, xOf=s=>(s-from)/span()*W(), sOf=x=>clamp(from+x/W()*span(), 0, dur);
  const endOf=()=>a.trimEnd>0 ? Math.min(a.trimEnd, dur) : dur;
  const fmt=s=>s.toFixed(2)+" s";
  function setFrom(f){ from=clamp(f, 0, Math.max(0, dur-span())); if(zoom>1){ scr.max=1000; scr.value=Math.round(from/Math.max(1e-6, dur-span())*1000); } peaks=null; }
  function colours(){ const cs=getComputedStyle(document.documentElement); return { acc:cs.getPropertyValue("--accent").trim()||"#e8590c", fg:cs.getPropertyValue("--fg").trim()||"#14171c", mut:cs.getPropertyValue("--muted").trim()||"#5d6572", ok:cs.getPropertyValue("--ok").trim()||"#2f9e44", air:cs.getPropertyValue("--onair").trim()||"#e03131" }; }
  /* min/max of every pixel column of the visible part (all channels), kept until the view or the size changes */
  function computePeaks(w){
    const n=buf.length, sr=buf.sampleRate, chs=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++) chs.push(buf.getChannelData(c));
    const out=new Float32Array(w*2), s0=from*sr, per=span()*sr/w;
    for(let x=0;x<w;x++){ let lo=0, hi=0; const i0=Math.floor(s0+x*per), i1=Math.min(n, Math.max(i0+1, Math.floor(s0+(x+1)*per)));
      for(const d of chs) for(let i=i0;i<i1;i++){ const v=d[i]; if(v<lo) lo=v; else if(v>hi) hi=v; }
      out[x*2]=lo; out[x*2+1]=hi; }
    return out;
  }
  function draw(){
    const w=W(), h=H(), dpr=window.devicePixelRatio||1;
    if(cv.width!==Math.round(w*dpr) || cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); peaks=null; }
    const g=cv.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,w,h);
    if(!buf) return;
    const key=w+":"+from+":"+zoom; if(!peaks || peaksKey!==key){ peaks=computePeaks(w); peaksKey=key; }
    const c=colours(), mid=h/2, s=a.trimStart||0, e=endOf(), xs=xOf(s), xe=xOf(e);
    for(let x=0;x<w;x++){ const inside=x>=xs && x<=xe; g.fillStyle=inside?c.acc:c.mut; g.globalAlpha=inside?1:.35;
      const lo=peaks[x*2], hi=peaks[x*2+1]; g.fillRect(x, mid-hi*mid*0.95, 1, Math.max(1,(hi-lo)*mid*0.95)); }
    g.globalAlpha=1;
    const mark=(x,col,lbl,right)=>{ if(x<-2||x>w+2) return; g.fillStyle=col; g.fillRect(x-1,0,2,h); g.beginPath(); if(right){ g.moveTo(x,0); g.lineTo(x-9,0); g.lineTo(x,10); } else { g.moveTo(x,0); g.lineTo(x+9,0); g.lineTo(x,10); } g.fill();
      g.font="600 10px system-ui,sans-serif"; g.textBaseline="bottom"; g.textAlign=right?"right":"left"; g.fillText(lbl, x+(right?-4:4), h-2); };
    mark(xs, c.ok, tr("Inicio"), false); mark(xe, c.air, tr("Final"), true);
    const xc=xOf(cur); if(xc>=0 && xc<=w){ g.fillStyle=c.fg; g.fillRect(xc-0.5,0,1,h); }
    if(pv){ const xp=xOf(pvPos()); if(xp>=0&&xp<=w){ g.fillStyle=c.fg; g.globalAlpha=.6; g.fillRect(xp-1,0,2,h); g.globalAlpha=1; } }
  }
  const show=()=>{ at.textContent=fmt(cur); draw(); };
  function moveCursor(s){ cur=clamp(s,0,dur); if(zoom>1 && (cur<from || cur>from+span())) setFrom(cur-span()/2); if(pv) playFrom(cur); show(); }
  /* preview: from the cursor to the end mark (to the end of the file if the cursor is past it) */
  const pvPos=()=>pv ? Math.min(pv.to, pv.from+(Audio_.now()-pv.t0)) : 0;
  function playFrom(s){
    const to = s < endOf()-0.02 ? endOf() : dur;
    const h=Audio_.preview(buf, s, to, (a.vol??1)*(a.norm||1)); if(!h) return;
    pv={ from:s, to, t0:h.t0 }; pl.textContent=tr("■ Parar"); h.onend=()=>{ if(pv && pv.t0===h.t0){ pv=null; pl.textContent=tr("▶ Desde aquí"); draw(); } };
    if(!raf) raf=requestAnimationFrame(function tick(){ raf=0; if(!pv || !box.isConnected) return; const p=pvPos(); if(zoom>1 && (p<from || p>from+span())) setFrom(p); draw(); raf=requestAnimationFrame(tick); });
  }
  function stopPreview(){ if(pv){ pv=null; Audio_.stopPreview(); } pl.textContent=tr("▶ Desde aquí"); draw(); }
  pl.onclick=()=>{ if(!buf) return; Audio_.unlock(); if(pv) stopPreview(); else playFrom(cur); };
  $("#wv-in",bar).onclick=()=>{ if(!buf) return; if(cur>=endOf()-0.01){ toast(tr("El inicio tiene que estar antes del final."), true); return; } a.trimStart=+cur.toFixed(3); onTrim(); show(); };
  $("#wv-out",bar).onclick=()=>{ if(!buf) return; if(cur<=(a.trimStart||0)+0.01){ toast(tr("El final tiene que estar después del inicio."), true); return; } a.trimEnd = cur>=dur-0.005 ? 0 : +cur.toFixed(3); onTrim(); show(); };
  const zoomTo=z=>{ const c=cur; zoom=clamp(z,1,256); scr.disabled=zoom<=1; if(zoom<=1) scr.value=0; setFrom(c-span()/2); show(); $("#wv-zo",bar).disabled=zoom<=1; };
  $("#wv-zi",bar).onclick=()=>zoomTo(zoom*2); $("#wv-zo",bar).onclick=()=>zoomTo(zoom/2);
  scr.oninput=()=>{ from=(+scr.value/1000)*Math.max(0, dur-span()); peaks=null; draw(); };
  /* pointer: near a mark drags it; anywhere else puts (and drags) the cursor */
  const xIn=e=>e.clientX-cv.getBoundingClientRect().left;
  cv.addEventListener("pointerdown", e=>{
    if(!buf) return; e.preventDefault(); cv.focus();
    const x=xIn(e), near=Math.abs(x-xOf(a.trimStart||0))<=12 ? "s" : Math.abs(x-xOf(endOf()))<=12 ? "e" : "c";
    drag={ what:near, id:e.pointerId }; try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    if(near==="c"){ cur=sOf(x); show(); }
  });
  cv.addEventListener("pointermove", e=>{
    if(!drag || e.pointerId!==drag.id) return; const s=sOf(xIn(e));
    if(drag.what==="c"){ cur=s; at.textContent=fmt(cur); draw(); return; }
    if(drag.what==="s") a.trimStart=+clamp(s, 0, endOf()-0.01).toFixed(3);
    else { const v=clamp(s, (a.trimStart||0)+0.01, dur); a.trimEnd = v>=dur-0.005 ? 0 : +v.toFixed(3); }
    cur = drag.what==="s" ? (a.trimStart||0) : endOf(); onTrim(); show();
  });
  const up=e=>{ if(drag && e.pointerId===drag.id){ if(drag.what==="c" && pv) playFrom(cur); drag=null; } };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("keydown", e=>{ if(!buf) return; const st=e.shiftKey?0.1:0.01;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){ e.preventDefault(); e.stopPropagation(); moveCursor(cur+(e.key==="ArrowLeft"?-st:st)); }
    else if(e.key===" "){ e.preventDefault(); e.stopPropagation(); pl.click(); } });
  const ro=new ResizeObserver(()=>{ peaks=null; draw(); }); ro.observe(box);
  (async()=>{
    const b=await Audio_.decode(a.blobKey);
    if(!b){ note.textContent=tr("No hay audio cargado para «{1}»", a.name||a.file); return; }
    if(b.stream){ note.textContent=tr("En audios de más de 5 minutos no se puede dibujar la onda: escribe los segundos a mano."); return; }
    buf=b; dur=b.duration; note.hidden=true; bar.querySelectorAll("button").forEach(x=>x.disabled=false); $("#wv-zo",bar).disabled=true; show();
  })();
  return { redraw:()=>{ if(!drag) draw(); }, close:()=>{ ro.disconnect(); if(pv){ pv=null; Audio_.stopPreview(); } } };
}

/* ---------------------------- tile editor ---------------------------- */
function tileSheet(id){
  const ft=findTile(id); if(!ft) return;
  const {p,t}=ft, a=t.A; if(!a) return; const st=set();
  const refs=audioRefs(a.id), others=refs.length-1;
  const before=JSON.stringify(a)+t.pinned, snap0=snapS();
  openSheet((sh, close)=>{
    sh.innerHTML=`
      <div class="sh-h"><h2></h2><button class="btn" id="te-play">▶ Probar</button></div>
      <div class="sh-b">
        <div class="grp">
          <div class="row"><label for="te-name">Nombre</label></div>
          <input type="text" id="te-name">
          <div class="note" id="te-file"></div>
          <div class="note" id="te-refs"></div>
        </div>
        <div class="grp"><h3>Color</h3><div class="row"><label for="te-cat">Categoría</label><div class="ctl"><select id="te-cat"></select></div></div><div class="swatches" id="te-sw"></div></div>
        <div class="grp"><h3>Sonido</h3>
          <div class="row"><label for="te-vol">Volumen<span class="hint" id="te-volv"></span></label><div class="ctl"><input type="range" id="te-vol" min="0" max="2" step="0.01"></div></div>
          <div class="row"><label for="te-norm">Normalizar<span class="hint">Ajusta el volumen de este audio al nivel elegido en Ajustes (${st.normTarget} LUFS), sin pasar de −1 dB en los picos. En Ajustes eliges si se hace al reproducir (una ganancia, sin tocar el archivo) o creando un archivo normalizado.</span></label><div class="ctl"><span class="note" id="te-normv" data-notr></span><button class="btn" id="te-norm">Normalizar</button><button class="btn" id="te-normx">Quitar</button></div></div>
          <div class="wave" id="te-wave"><canvas tabindex="0" aria-label="Forma de onda del audio: toca para elegir un punto; ← → para afinar"></canvas><div class="wv-note">Cargando la onda…</div></div>
          <input type="range" id="wv-scroll" class="wv-scroll" min="0" max="1000" value="0" disabled aria-label="Moverse por el audio ampliado" title="Amplía con + para moverte por el audio">
          <div class="wv-bar" id="wv-bar"><button class="btn" id="wv-play" disabled>▶ Desde aquí</button><span class="wv-at" id="wv-at" data-notr>—</span><span style="flex:1"></span><button class="btn" id="wv-zo" disabled title="Alejar" aria-label="Alejar">−</button><button class="btn" id="wv-zi" disabled title="Ampliar" aria-label="Ampliar">+</button><button class="btn" id="wv-in" disabled>Marcar inicio</button><button class="btn" id="wv-out" disabled>Marcar final</button></div>
          <div class="row"><label for="te-ts">Empezar en (s)<span class="hint">«Primer golpe» busca dónde entra el ritmo, para saltarse un platillo creciente o un barrido inicial. Pruébalo con ▶: si no acierta, escribe el segundo exacto o vuelve a 0.</span></label><div class="ctl"><input type="number" id="te-ts" min="0" step="0.01"><button class="btn" id="te-hit">Primer golpe</button></div></div>
          <div class="row"><label for="te-loop">Repetir en bucle</label><div class="ctl"><input type="checkbox" id="te-loop"></div></div>
          <div class="row"><label for="te-duck">Bajar el volumen de los demás mientras suena (ducking)<span class="hint">Para acapellas y voces: si ya suena otro audio, no lo corta, sino que suena encima y lo baja (${st.duckDb} dB, se cambia en Ajustes) hasta que termina.</span></label><div class="ctl"><input type="checkbox" id="te-duck"></div></div>
          <div class="row"><label for="te-te">Terminar en (s)<span class="hint">0 = hasta el final</span></label><div class="ctl"><input type="number" id="te-te" min="0" step="0.1"></div></div>
          <div class="row"><label for="te-fi">Fundido de entrada (ms)</label><div class="ctl"><input type="number" id="te-fi" min="0" step="50"></div></div>
          <div class="row"><label for="te-fo">Fundido al parar (ms)<span class="hint">0 = el general (${st.stopFadeMs} ms)</span></label><div class="ctl"><input type="number" id="te-fo" min="0" step="50"></div></div>
        </div>
        <div class="grp"><h3>Comportamiento</h3>
          <div class="row"><label for="te-retap">Al tocarlo mientras suena</label><div class="ctl"><select id="te-retap">
            <option value="">Como en Ajustes</option><option value="stop">Parar</option><option value="restart">Volver a empezar</option><option value="ignore">No hacer nada</option><option value="overlap">Lanzar otra vez encima</option></select></div></div>
          <div class="row"><label for="te-mix">Con otros jingles<span class="hint">«Mezclar siempre» sirve para efectos o camas que no deben cortar ni ser cortados</span></label><div class="ctl"><select id="te-mix">
            <option value="">Como en Ajustes</option><option value="always">Mezclar siempre</option></select></div></div>
          <div class="row"><label for="te-key">Tecla de atajo<span class="hint">Pulsa una tecla en el recuadro</span></label><div class="ctl"><input type="text" id="te-key" style="width:90px" maxlength="1" placeholder="—"><button class="btn" id="te-keyx">Quitar</button></div></div>
        </div>
        ${others ? `<div class="grp"><h3>Esta casilla</h3>
          <div class="row"><span class="lb">Ajustes propios para esta casilla<span class="hint">Crea en la Fonoteca un audio independiente con el mismo archivo, solo para esta casilla: a partir de ahí, cambiar sus ajustes no afecta a las demás casillas.</span></span><div class="ctl"><button class="btn" id="te-dup">Duplicar como audio independiente</button></div></div>
        </div>` : ""}
      </div>
      <div class="sh-f">
        <button class="btn danger" id="te-del">Eliminar de Jinglera…</button>
        <button class="btn" id="te-pan">Paneles…</button><button class="btn" id="te-lib">Quitar del panel</button>
        <button class="btn" id="te-rep">Cambiar audio…</button>
        <span style="flex:1"></span>
        <button class="btn pri" id="te-ok">Hecho</button>
      </div>`;
    $("h2",sh).textContent = a.name||a.file; $("h2",sh).setAttribute("data-notr","");
    $("#te-name",sh).value=a.name;
    $("#te-file",sh).textContent = "Archivo: "+(a.file||"—")+(a.duration?" · "+fmtTime(a.duration):"")+(a.size?" · "+(a.size/1048576).toFixed(2)+" MB":"");
    $("#te-refs",sh).textContent = others ? tr("Este audio está en {1} casillas: lo que cambies aquí cambia en todas.", refs.length) : tr("Lo que cambies aquí es del audio: si lo pones en otras casillas, irá igual.");
    const changed=()=>{ refreshAudio(a); render(); };
    const sw=$("#te-sw",sh);
    const auto=document.createElement("button"); auto.className="sw"+(!a.color?" on":""); auto.title="Automático"; auto.style.background="conic-gradient("+COLORS.slice(0,8).join(",")+")"; auto.dataset.c=""; sw.appendChild(auto);
    COLORS.forEach(c=>{ const b=document.createElement("button"); b.className="sw"+(a.color===c?" on":""); b.style.background=c; b.dataset.c=c; b.title=c; sw.appendChild(b); });
    const custom=document.createElement("input"); custom.type="color"; custom.value=a.color||"#1864ab"; custom.title="Otro color"; custom.style.cssText="width:30px;height:30px;border:0;padding:0;background:none"; sw.appendChild(custom);
    sw.addEventListener("click", e=>{ const b=e.target.closest(".sw"); if(!b) return; a.color=b.dataset.c; sw.querySelectorAll(".sw").forEach(x=>x.classList.toggle("on",x===b)); render(); });
    custom.addEventListener("input", ()=>{ a.color=custom.value; sw.querySelectorAll(".sw").forEach(x=>x.classList.remove("on")); render(); why(); });
    const whyEl=document.createElement("div"); whyEl.id="te-why"; whyEl.className="note"; whyEl.style.cssText="margin-top:4px;font-size:12px"; sw.after(whyEl);
    const why=()=>{ const r=!a.color && ruleFor(a); whyEl.textContent = r && r.id===a.cat ? tr("Color de su categoría «{1}».", ruleLabel(r)) : r ? tr("Automático: «{1}» (Ajustes → Pantalla y paneles → Colores automáticos).", ruleLabel(r)) : ""; };
    sw.addEventListener("click", ()=>setTimeout(why,0)); why();
    // a category chosen by hand: its colour shows (the colour chosen by hand goes back to «Automático»)
    const cs=$("#te-cat",sh); catOptions(cs, a.cat);
    cs.onchange=()=>{ a.cat=cs.value; if(a.cat){ a.color=""; sw.querySelectorAll(".sw").forEach(x=>x.classList.toggle("on", x===auto)); } render(); why(); };
    const vol=$("#te-vol",sh), volv=$("#te-volv",sh);
    const showVol=()=>{ const v=+vol.value; volv.textContent = v<=0.0001 ? "silencio" : (20*Math.log10(v)>=0?"+":"")+(20*Math.log10(v)).toFixed(1)+" dB"; };
    vol.value=a.vol; showVol(); vol.oninput=()=>{ a.vol=+vol.value; showVol(); };
    const num=(sel,key)=>{ const i=$(sel,sh); i.value=a[key]||0; i.oninput=()=>{ a[key]=Math.max(0,+i.value||0); refreshAudio(a); }; };
    num("#te-fi","fadeIn"); num("#te-fo","fadeOut"); num("#te-ts","trimStart"); num("#te-te","trimEnd");
    const wave=waveEditor(sh, a, ()=>{ $("#te-ts",sh).value=a.trimStart||0; $("#te-te",sh).value=a.trimEnd||0; refreshAudio(a); });
    $("#te-ts",sh).addEventListener("input", ()=>wave.redraw()); $("#te-te",sh).addEventListener("input", ()=>wave.redraw());
    const lp=$("#te-loop",sh); lp.checked=!!a.loop; lp.onchange=()=>{ a.loop=lp.checked; };
    const rt=$("#te-retap",sh); rt.value=a.retap||""; rt.onchange=()=>a.retap=rt.value;
    const mx=$("#te-mix",sh); mx.value=a.mix||""; mx.onchange=()=>a.mix=mx.value;
    const dk=$("#te-duck",sh); dk.checked=!!a.duck; dk.onchange=()=>{ a.duck=dk.checked; };
    const nv=$("#te-normv",sh), showNorm=()=>{ nv.textContent = a.norm ? fmtDb(a.norm) : a.nf ? tr("Archivo a {1} LUFS", a.nf) : tr("No"); $("#te-normx",sh).disabled=!a.norm; };
    showNorm();
    $("#te-norm",sh).onclick=async()=>{
      if(st.normMode==="file"){
        if(!await confirmDlg(tr("Normalizar el archivo"), tr("Se crea una copia de cada audio normalizada a {1} LUFS y las casillas pasan a usarla. Los originales se sustituyen (en Google Drive van a la papelera durante 30 días). Esto no se puede deshacer con Deshacer.", st.normTarget), "Normalizar", "Cancelar")) return;
        close(); await normalizeKeys([a.id]); return; }
      const b=await Audio_.decode(a.blobKey); if(!b){ toast("No hay audio cargado para «"+(a.name||a.file)+"»", true); return; } if(b.stream){ toast(tr("Los audios de más de 5 minutos no se pueden normalizar."), true); return; }
      a.norm=+normGainFor(measureLoudness(b)).toFixed(4); showNorm(); toast(tr("Normalizado: {1}", fmtDb(a.norm))); };
    $("#te-normx",sh).onclick=()=>{ a.norm=0; showNorm(); };
    $("#te-hit",sh).onclick=async()=>{ const b=await Audio_.decode(a.blobKey); if(!b){ toast("No hay audio cargado para «"+(a.name||a.file)+"»", true); return; } if(b.stream){ toast(tr("En audios de más de 5 minutos, escribe el segundo a mano."), true); return; }
      const at=firstHitAt(b); if(at==null){ toast(tr("No he encontrado un golpe claro al principio. Escribe el segundo a mano."), true); return; }
      const before=a.trimStart||0; a.trimStart=+at.toFixed(3); $("#te-ts",sh).value=a.trimStart; refreshAudio(a); wave.redraw();
      toast(tr("Empieza ahora en {1} s (antes, {2} s). Pruébalo con ▶.", a.trimStart.toFixed(2), (+before).toFixed(2))); };
    const ky=$("#te-key",sh); ky.value=a.hotkey||"";
    ky.addEventListener("keydown", e=>{ e.preventDefault(); e.stopPropagation(); if(e.key==="Escape"||e.key==="Tab") return; if(e.key.length===1){ a.hotkey=e.key.toLowerCase(); ky.value=a.hotkey;
      for(const o of S.audios) if(o!==a && o.hotkey===a.hotkey){ o.hotkey=""; toast("La tecla «"+a.hotkey+"» se ha quitado de «"+(o.name||o.file)+"»"); } } });
    $("#te-keyx",sh).onclick=()=>{ a.hotkey=""; ky.value=""; };
    $("#te-name",sh).oninput=e=>{ a.name=e.target.value; $("h2",sh).textContent=a.name||a.file; };
    $("#te-play",sh).onclick=()=>{ Audio_.unlock(); Audio_.play(t); };
    $("#te-ok",sh).onclick=close;
    $("#te-del",sh).onclick=async()=>{ close(); if(await confirmDeleteAudios([a.id])) deleteFromLibrary(a.id); };
    $("#te-pan",sh).onclick=()=>{ close(); panelsDlg([a.id]); };
    $("#te-lib",sh).onclick=()=>{ close(); tileToLibrary(t.id); };
    $("#te-rep",sh).onclick=async()=>{ const fs=await pickFiles(false, tr("Elegir el audio que sustituye a «{1}»", a.name||a.file)); if(fs[0]){ close(); replaceAudio(p,t,fs[0]); } };
    const dup=$("#te-dup",sh); if(dup) dup.onclick=()=>{ sh._onClose=null; wave.close(); close(); if(JSON.stringify(a)+t.pinned!==before) checkpoint("Ajustes de «"+(a.name||a.file)+"»", snap0); duplicateAudio(t.id); setTimeout(()=>tileSheet(t.id), 50); };
    sh._onClose=()=>{ wave.close(); if(JSON.stringify(a)+t.pinned!==before){ checkpoint("Ajustes de «"+(a.name||a.file)+"»", snap0); touch(); changed(); } };
    infoize(sh);
  });
}

