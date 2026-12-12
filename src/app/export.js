/* ------------------------------- MP3 -------------------------------- */
const LOSSLESS=/\.(wav|wave|bwf|aif|aiff|aifc|flac)$/i;
const MP3_WORKER=`self.onmessage=function(e){var d=e.data;try{var enc=new lamejs.Mp3Encoder(d.chans.length,d.sampleRate,d.kbps);
function i16(f){var o=new Int16Array(f.length);for(var i=0;i<f.length;i++){var s=f[i];s=s<-1?-1:s>1?1:s;o[i]=s<0?s*32768:s*32767;}return o;}
var L=i16(d.chans[0]),R=d.chans[1]?i16(d.chans[1]):null,out=[],N=1152;
for(var i=0;i<L.length;i+=N){var b=R?enc.encodeBuffer(L.subarray(i,i+N),R.subarray(i,i+N)):enc.encodeBuffer(L.subarray(i,i+N));if(b.length)out.push(new Uint8Array(b.buffer,b.byteOffset,b.length).slice());}
var f=enc.flush();if(f.length)out.push(new Uint8Array(f.buffer,f.byteOffset,f.length).slice());
self.postMessage({id:d.id,blob:new Blob(out,{type:"audio/mpeg"})});}catch(err){self.postMessage({id:d.id,error:String(err&&err.message||err)});}};`;
const Mp3 = (()=>{
  let worker=null, seq=0; const jobs=new Map(); const cache=new Map();
  function getWorker(){
    if(worker) return worker;
    const lib=document.getElementById("jg-lame"); if(!lib) throw new Error("falta el codificador MP3");
    worker=new Worker(URL.createObjectURL(new Blob([lib.textContent+"\n"+MP3_WORKER],{type:"text/javascript"})));
    worker.onmessage=e=>{ const j=jobs.get(e.data.id); if(!j) return; jobs.delete(e.data.id); e.data.error ? j.rej(new Error(e.data.error)) : j.res(e.data.blob); };
    worker.onerror=e=>{ for(const j of jobs.values()) j.rej(new Error(e.message||"error del codificador")); jobs.clear(); worker=null; };
    return worker;
  }
  async function encode(blob, kbps){
    const oc=new OfflineAudioContext(2, 2, 44100);
    const buf=await Codecs.decode(await blob.arrayBuffer(), oc);
    const chans=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++) chans.push(buf.getChannelData(c).slice());
    const id=++seq, w=getWorker();
    return new Promise((res,rej)=>{ jobs.set(id,{res,rej}); w.postMessage({ id, chans, sampleRate:buf.sampleRate, kbps:+kbps }, chans.map(c=>c.buffer)); });
  }
  function encodeBuffer(buf, gain, kbps){
    const chans=[]; for(let c=0;c<Math.min(2,buf.numberOfChannels);c++){ const a=buf.getChannelData(c).slice(); if(gain!==1) for(let i=0;i<a.length;i++) a[i]*=gain; chans.push(a); }
    const id=++seq, w=getWorker();
    return new Promise((res,rej)=>{ jobs.set(id,{res,rej}); w.postMessage({ id, chans, sampleRate:buf.sampleRate, kbps:+kbps }, chans.map(c=>c.buffer)); });
  }
  async function cached(key, blob, kbps){ const k=key+"|"+kbps; if(!cache.has(k)) cache.set(k, await encode(blob, kbps)); return cache.get(k); }
  return { encode, encodeBuffer, cached };
})();
async function toMp3File(file, kbps){ const mp3=await Mp3.encode(file, kbps); return new File([mp3], stripExt(file.name)+".mp3", { type:"audio/mpeg" }); }
async function maybeMp3(f){
  const kb=set().mp3Mode; if(!kb || kb==="off" || !LOSSLESS.test(f.name||"")) return f;
  setStatus("busy","Convirtiendo «"+f.name+"» a MP3…");
  try{ const m=await toMp3File(f, kb); setStatus("ok", provider?provider.label:""); return m; }
  catch(e){ setStatus("ok", provider?provider.label:""); toast("No se pudo convertir «"+f.name+"» a MP3; se usa el original ("+errMsg(e)+")", true); return f; }
}
/* Audio in WAV, AIFF or FLAC (each audio once, even if it is on several panels) */
function losslessGroups(){ return audioGroups().filter(g=>!g.t.missing && LOSSLESS.test(g.t.file||"")); }
/* Converts to MP3 every lossless audio (or only those in `keys`). Each audio is converted once and every pad that uses it
   switches to the MP3, keeping its settings; backups are updated too. The original goes to the Drive trash (30 days). */
async function convertExisting(keys){
  const kb = set().mp3Mode!=="off" ? set().mp3Mode : "320";
  let groups=losslessGroups(); if(keys) groups=groups.filter(g=>keys.includes(g.k));
  if(!groups.length){ toast(tr("No hay audios en WAV, AIFF ni FLAC")); return; }
  const now=groups.reduce((a,g)=>a+(g.t.size||0),0), after=now*(+kb)/1411;
  if(!await confirmDlg(tr("Convertir a MP3 {1} kbps", kb), tr("{1} audio(s) en WAV, AIFF o FLAC ocupan {2}; en MP3 ocuparán unos {3}. En antena suenan prácticamente igual. Cada casilla sigue con sus ajustes; los originales van a la papelera de Google Drive (se pueden recuperar durante 30 días).", groups.length, fmtMB(now), fmtMB(after)), tr("Convertir"), tr("Cancelar"))) return;
  let ok=0, fail=0; const swap=new Map();   // old blobKey -> new fields
  try{
    for(const g of groups){
      showProgress(tr("Convirtiendo a MP3: {1} de {2}…", ok+fail+1, groups.length), (ok+fail)/groups.length);
      try{
        const a=audioById(g.k); if(!a || swap.has(a.blobKey)) continue;
        let blob=await IDB.get("blobs", a.blobKey);
        if(!blob && provider && provider.fetchFile) blob=await provider.fetchFile(a);
        if(!blob) throw new Error("audio no descargado");
        const mp3=await toMp3File(new File([blob], a.file), kb);
        await swapAudioFile(a, mp3, swap);
        ok++;
      }catch(e){ fail++; console.warn("mp3", g.t.file, e); }
    }
    await swapInBackups(swap);
  } finally { hideProgress(); }
  clearHistory(); touch(); render(); preloadAround(); gcBlobs();
  toast(tr("{1} audio(s) convertidos a MP3", ok)+(fail?" · "+tr("{1} con error", fail):""), !!fail);
}
/* Replaces the file of an audio (its tiles and settings stay as they are): the new file goes into the Fonoteca folder
   and the old one to the trash (30 days in Drive). Audios that share the file (duplicates) switch with it */
async function swapAudioFile(a, nf, swap){
  const old={...a}; let upd;
  if(provider && provider.addFile){
    const r=await provider.addFile(nf, nf.name);
    upd={ file:r.name, size:r.size||nf.size, mtime:r.mtime||"", driveId:r.id||"", blobKey:blobKeyFor(provider.kind, { id:r.id, name:r.name, size:r.size||nf.size, mtime:r.mtime }), missing:false };
    sessionAdded.add(r.id || r.name);
    await IDB.set("blobs", upd.blobKey, nf);
    const key=fileKey(old); if(key){ if(!S.ignored.includes(key)) S.ignored.push(key); provider.trashFile(old).catch(()=>{}); }
  } else { upd={ file:nf.name, size:nf.size, blobKey:"u:"+uid(), missing:false }; await IDB.set("blobs", upd.blobKey, nf); }
  for(const x of S.audios) if(x===a || (x.blobKey && x.blobKey===old.blobKey)){ Object.assign(x, upd); refreshAudio(x); }
  swap.set(old.blobKey, upd);
  await IDB.del("blobs", old.blobKey).catch(()=>{}); Audio_.forget(old.blobKey);
}
/* Backups point to the new files as well, so the space is really freed and restoring keeps working */
async function swapInBackups(swap){
  if(!swap.size) return;
  for(const b of await backupIndex()){
    const st=await IDB.get("kv", b.key); if(!st) continue; let ch=false;
    for(const a of st.audios||[]) if(swap.has(a.blobKey)){ Object.assign(a, swap.get(a.blobKey)); ch=true; }
    if(ch) await IDB.set("kv", b.key, st);
  }
}
/* Offered when lossless audio takes a lot of room on this device (at most once a month, never while playing) */
async function maybeOfferMp3(force){
  if(isAllEmpty() || (!force && DEV.mp3AskAt && Date.now()-DEV.mp3AskAt < 30*86400000)) return;
  const groups=losslessGroups(); if(!groups.length) return;
  const size=groups.reduce((a,g)=>a+(g.t.size||0),0);
  let tight=false; try{ const e=await navigator.storage.estimate(); tight = e.quota && e.usage/e.quota > 0.7; }catch(e){}
  if(!force && size < 300*1048576 && !(tight && size > 50*1048576)) return;
  whenQuiet(()=>{ DEV.mp3AskAt=Date.now(); persistDev();
    UI.banner(esc(tr("Tus {1} audio(s) en WAV, AIFF o FLAC ocupan {2} en este dispositivo. En MP3 ocuparían unos {3} y en antena sonarían prácticamente igual. Así queda sitio para tener todos tus audios descargados y listos, también sin conexión.", groups.length, fmtMB(size), fmtMB(size*320/1411))),
      [[tr("Convertir…"), ()=>{ UI.banner(null); convertExisting(); }, true], [tr("Ahora no"), ()=>UI.banner(null)]]); });
}

/* ------------------------------ export ------------------------------- */
function appSource(bundleJSON){
  const css = $("#jg-style").textContent;
  const js = $("#jg-script").textContent;
  const bundle = bundleJSON ? '<script id="jg-bundle" type="application/json">'+bundleJSON.replace(/</g,"\\u003c")+'<\/script>' : "";
  const lameEl = document.getElementById("jg-lame");
  const lame = lameEl ? '<!-- Codificador MP3: LAME (lamejs 1.2.1, LGPL-3.0) · lame.sourceforge.net · github.com/zhuker/lamejs --><script id="jg-lame" type="text/plain">'+lameEl.textContent+'<\/script>' : "";
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Jinglera</title><style id="jg-style">'+css+'<\/style></head><body><div id="app"></div>'+bundle+lame+'<script id="jg-script">'+js+'<\/script></body></html>';
}
const CRC_T = (()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c = CRC_T[(c^u8[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
async function makeZip(files){ // files: [{path, data:Uint8Array|Blob|string}]
  const enc = new TextEncoder(); const parts=[]; const central=[]; let offset=0;
  const d=new Date(); const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF, dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
  for(const f of files){
    const name = enc.encode(f.path);
    const data = typeof f.data==="string" ? enc.encode(f.data) : f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(8,0,true); h.setUint16(10,dt,true); h.setUint16(12,dd,true);
    h.setUint32(14,crc,true); h.setUint32(18,data.length,true); h.setUint32(22,data.length,true); h.setUint16(26,name.length,true); h.setUint16(28,0,true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(10,0,true); c.setUint16(12,dt,true); c.setUint16(14,dd,true);
    c.setUint32(16,crc,true); c.setUint32(20,data.length,true); c.setUint32(24,data.length,true); c.setUint16(28,name.length,true); c.setUint32(42,offset,true);
    central.push(c.buffer, name);
    offset += 30+name.length+data.length;
  }
  const csize = central.reduce((a,b)=>a+(b.byteLength||b.length),0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,csize,true); e.setUint32(16,offset,true);
  return new Blob([...parts, ...central, e.buffer], { type:"application/zip" });
}
async function collectFiles(){
  const out=[]; const miss=[];
  for(const a of S.audios){
    if(a.missing||!a.blobKey) continue;
    const b = await IDB.get("blobs", a.blobKey);
    if(b) out.push({ a, blob:b }); else miss.push(a.name||a.file);
  }
  return { out, miss };
}
async function saveFile(filename, blob){
  if(HAS_CLAUDE && IN_FRAME){
    const dl = await window.claude.use("downloads").catch(()=>null);
    if(dl){ try{ await dl.save({ filename, data:blob }); toast("Descarga lista: "+filename); return true; }
      catch(e){ if(e&&e.code==="declined") return false; toast("No se pudo descargar: "+errMsg(e), true); return false; } }
  }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();}, 4000);
  return true;
}
/* A folder name that every system accepts (Windows forbids some characters and a trailing dot or space) */
const safeName = s => String(s).replace(/[<>:"\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "") || "_";
async function exportZip(){
  showProgress(tr("Preparando la copia…"));
  try{
  const { out, miss } = await collectFiles();
  const files = [];
  const top = "Jinglera/";
  files.push({ path: top+"Jinglera.html", data: appSource() });
  files.push({ path: top+"jinglera.json", data: panelJSON() });
  files.push({ path: top+"LEEME.txt", data:
["JINGLERA "+APP_VERSION, "", tr("1. Descomprime esta carpeta donde quieras (por ejemplo en Documentos)."), tr("2. Abre Jinglera.html con Edge o Chrome (doble clic)."),
   tr("3. Pulsa «Abrir carpeta Jinglera» y elige ESTA carpeta (la que contiene jinglera.json)."), "   "+tr("Todos los audios están en la subcarpeta Fonoteca, en las mismas carpetas que tienen en la app. Los que copies allí aparecen en la Fonoteca de la app."), "",
   tr("Si tu navegador no permite abrir carpetas (Firefox), usa «Importar carpeta»: los audios se guardan dentro del navegador."), ""].join("\r\n") });
  const used = new Set(), map = {}, libDir = top+tr("Fonoteca")+"/";
  for(const {a,blob} of out){
    if(Object.values(map).includes(a.blobKey)) continue;   // duplicates share the file
    const f=a.file||((a.name||"jingle")+".mp3");
    // the Fonoteca's folders become real folders in the .zip, so the audio is where the user expects it
    const dir = libDir+(a.folder ? a.folder.split("/").map(safeName).join("/")+"/" : "");
    let path = dir+f; let i=2; while(used.has(path)){ path=dir+stripExt(f)+" ("+(i++)+")"+f.slice(stripExt(f).length); } used.add(path);
    files.push({ path, data: blob }); map[path]=a.blobKey;
  }
  // backup.json lets this same .zip be opened as an exact backup (positions, colours, settings and Library)
  files.push({ path: top+"backup.json", data: JSON.stringify({ app:"jinglera-backup", version:1, savedAt:new Date().toISOString(), state:JSON.parse(JSON.stringify(S)), files:map }) });
  const zip = await makeZip(files);
  const d=new Date(), pad=n=>String(n).padStart(2,"0");
  await saveFile("Jinglera-copia-"+d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())+".zip", zip);
  if(miss.length) toast(tr("Faltan {1} audio(s) que no están en este dispositivo; la copia lleva el resto.", miss.length), true);
  } finally { hideProgress(); }
}
/* Reads a .zip (stored or deflated) and returns [{path, blob}] */
/* Reads a .zip without loading it whole into memory: only the directory and the small entry headers are read;
   stored entries stay as slices of the file. Limits: 20,000 entries, 2 GB per entry and 8 GB in total once unpacked. */
async function readZip(file){
  const MAX_ENTRIES=20000, MAX_ENTRY=2*1073741824, MAX_TOTAL=8*1073741824;
  const bytes = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
  const tailLen=Math.min(file.size, 65557), tail=await bytes(file.size-tailLen, file.size);
  let e=tailLen-22; while(e>=0 && tail.getUint32(e,true)!==0x06054b50) e--;
  if(e<0) throw new Error(tr("No es un archivo .zip"));
  const n=tail.getUint16(e+10,true), dirSize=tail.getUint32(e+12,true), dirOff=tail.getUint32(e+16,true);
  if(n>MAX_ENTRIES) throw new Error(tr("La copia tiene demasiados archivos."));
  if(dirOff+dirSize>file.size) throw new Error(tr("El archivo .zip está dañado."));
  const dir=await bytes(dirOff, dirOff+dirSize); const dec=new TextDecoder(); const out=[]; let o=0, total=0;
  for(let i=0;i<n;i++){
    if(o+46>dir.byteLength || dir.getUint32(o,true)!==0x02014b50) break;
    const method=dir.getUint16(o+10,true), csize=dir.getUint32(o+20,true), usize=dir.getUint32(o+24,true), nl=dir.getUint16(o+28,true), xl=dir.getUint16(o+30,true), cl=dir.getUint16(o+32,true), lo=dir.getUint32(o+42,true);
    const path=dec.decode(new Uint8Array(dir.buffer, dir.byteOffset+o+46, Math.min(nl, dir.byteLength-o-46))); o+=46+nl+xl+cl;
    if(path.endsWith("/") || path.length>1024) continue;
    if(usize>MAX_ENTRY || (total+=usize)>MAX_TOTAL) throw new Error(tr("La copia es demasiado grande para abrirla aquí."));
    if(lo+30>file.size) continue;
    const lh=await bytes(lo, lo+30); if(lh.getUint32(0,true)!==0x04034b50) continue;
    const ds=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true); if(ds+csize>file.size) continue;
    const raw=file.slice(ds, ds+csize);
    let blob;
    if(method===0) blob=raw;
    else if(method===8 && typeof DecompressionStream==="function"){
      // stops if an entry unpacks to more than it declares (zip bomb)
      let seen=0; const guard=new TransformStream({ transform(chunk, ctl){ seen+=chunk.byteLength; if(seen>usize+1048576) ctl.error(new Error(tr("La copia es demasiado grande para abrirla aquí."))); else ctl.enqueue(chunk); } });
      try{ blob=await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw")).pipeThrough(guard)).blob(); }
      catch(err){ throw new Error(seen>usize ? tr("La copia es demasiado grande para abrirla aquí.") : tr("El archivo .zip está dañado.")); }
    }
    else continue;
    out.push({ path, blob });
  }
  return out;
}
/* Choosing a file: the window says what it is for (where the browser allows it) and the app shows it too */
function pickHint(text){
  const el=document.createElement("div"); el.className="pickhint"; el.textContent=text; document.body.appendChild(el);
  let off=false; const done=()=>{ if(off) return; off=true; el.remove(); window.removeEventListener("focus", later); };
  const later=()=>setTimeout(done, 400);
  setTimeout(()=>window.addEventListener("focus", later), 600); setTimeout(done, 180000);
  return done;
}
async function openPicker(title, accept, exts, multiple, id){
  const done=pickHint(title);
  try{
    if(window.showOpenFilePicker && !IN_FRAME){
      try{ const hs=await window.showOpenFilePicker({ id, multiple, types:[{ description:title, accept:Object.fromEntries(accept.split(",").map(m=>[m.trim(), exts])) }] }); return await Promise.all(hs.map(h=>h.getFile())); }
      catch(e){ if(e && e.name==="AbortError") return []; }
    }
    // the input is put in the page (hidden) before the click: a file window opened from an input outside the page was
    // sometimes lost (seen in the automated tests about 1 time in 3; some mobile browsers are stricter about it too)
    return await new Promise(res=>{ const i=document.createElement("input"); i.type="file"; i.accept=accept+","+exts.join(","); i.multiple=multiple;
      i.hidden=true; document.body.appendChild(i);
      const end=v=>{ i.remove(); res(v); };
      i.onchange=()=>end([...i.files]); i.addEventListener("cancel", ()=>end([])); i.click(); });
  } finally { done(); }
}
async function pickCopyFile(title){ const fs=await openPicker(title || tr("Abrir una copia o un show (.zip)"), "application/zip,application/json", [".zip",".json"], false, "jinglera-zip"); return fs[0]||null; }
/* Opens a .zip: a full backup (replaces everything, with a prior copy and undo), a shared show (added to yours)
   or any .zip with audio (loaded to the Fonoteca; subfolders can become panels) */
async function openCopyFile(file){
  file = file || await pickCopyFile(); if(!file) return;
  let isZip=false; try{ const h=new Uint8Array(await file.slice(0,4).arrayBuffer()); isZip = h[0]===0x50 && h[1]===0x4b && h[2]===3 && h[3]===4; }catch(e){}
  if(!isZip && (/\.json$/i.test(file.name||"") || /json/.test(file.type||""))) return openShowJson(file);
  let entries;
  showProgress(tr("Abriendo la copia…"));
  try{ entries = await readZip(file); }catch(e){ hideProgress(); toast(tr("No se pudo abrir la copia: {1}", errMsg(e)), true); return; }
  hideProgress();
  const byPath = new Map(entries.map(x=>[x.path,x.blob]));
  // backup.json / show.json; «copia.json» is the name used before 0.35
  const cj = entries.find(x=>/(^|\/)(backup|show|copia)\.json$/.test(x.path));
  let j=null; if(cj){ try{ j=JSON.parse(await cj.blob.text()); }catch(e){} }
  if(j && j.app==="jinglera-show"){ await importShow(j, byPath); return; }
  if(!(j && (j.app==="jinglera-backup" || j.app==="jinglera-copia") && j.state && (j.state.version===2 || j.state.version===3))){
    // not a Jinglera backup: its audio goes to the Fonoteca (folders → panels, if you want)
    const loose=entries.filter(x=>isAudioName(x.path.split("/").pop())).map(x=>{ const parts=x.path.split("/"); const f=new File([x.blob], parts.pop(), { type:mimeFor(x.path) }); f._sub=parts.length ? parts[parts.length-1] : ""; f._dir=parts.join("/"); return f; });
    if(!loose.length){ toast("No he encontrado audios en esa carpeta", true); return; }
    const subs=new Set(loose.map(f=>f._sub)); if(subs.size<=1) loose.forEach(f=>{ f._sub=""; });
    await addAudioFiles("lib", loose); librarySheet(); return;
  }
  const state=normalizeState(j.state);
  const wanted=new Set(state.audios.map(a=>a.blobKey).filter(Boolean));
  const blobs=Object.entries(j.files||{}).filter(([path,key])=>typeof key==="string" && key.length<600 && wanted.has(key)).map(([path,key])=>[key, byPath.get(path)]).filter(x=>x[1]);
  if(hasContent(S) && !await confirmDlg("Abrir esta copia", tr("Tus paneles y tu Fonoteca se sustituyen por los de la copia ({1} panel(es), {2} jingle(s)). Antes se guarda una copia de lo que tienes y puedes deshacerlo.", allPages(state).length, state.audios.length), "Abrir la copia", "Cancelar")) return;
  for(const [k,b] of blobs) await IDB.set("blobs", k, b);
  await backupLocal("Antes de abrir una copia"); checkpoint("Abrir una copia");
  const keep={ _origin:S._origin };
  S = Object.assign(state, keep, { updatedAt:Date.now() });
  for(const p of allPages(S)) for(const t of p.tiles) t._st=S;
  const have = new Set((await IDB.keys("blobs"))||[]);
  // what is in the copy but not where the jingles are saved is copied there
  for(const a of S.audios){ if(a.blobKey && have.has(a.blobKey)) a.missing = !!(provider && provider.scan); else a.missing=true; }
  cur=0; persistLocal(); applySettings(); render(); preloadAround();
  const w=document.getElementById("welcome"); if(w) w.remove();
  if(provider && provider.scan) await syncNow({ direction:"push" }); else touch();
  toast(tr("Copia abierta: {1} panel(es), {2} jingle(s)", allPages(S).length, S.audios.length), false, { label:"Deshacer", fn:undo });
}
async function buildBundle(){
  const { out, miss } = await collectFiles();
  const blobs = {};
  const kb=set().bundleMp3||"320"; let i=0;
  for(const {a,blob} of out){
    if(blobs[a.blobKey]) continue;
    let b=blob, name=a.file;
    if(kb!=="off" && LOSSLESS.test(name||"")){
      setStatus("busy","Preparando la copia: MP3 "+(++i)+"…");
      try{ b=await Mp3.cached(a.blobKey, blob, kb); name=stripExt(name)+".mp3"; }catch(e){ console.warn("mp3", e); }
    }
    blobs[a.blobKey] = { name, b64: await blobToB64(b) };
  }
  setStatus("ok", provider?provider.label:"");
  const bundle = JSON.stringify({ id:uid(), createdAt:Date.now(), state:S, blobs });
  return { blob:new Blob([appSource(bundle)], { type:"text/html" }), miss };
}
async function exportBundle(){
  toast("Preparando la app con audios…");
  const { blob, miss } = await buildBundle();
  await saveFile("Jinglera-con-audios.html", blob);
  if(miss.length) toast("Faltan "+miss.length+" audio(s) sin descargar.", true);
}
/* Local copy (Edge/Chrome): put the jingles inside an HTML file that can be kept up to date */
async function saveBundleToFile(reuse){
  try{
    let h = reuse ? await IDB.get("kv","bundleFile") : null;
    if(h){ let perm="prompt"; try{ perm=await h.requestPermission({ mode:"readwrite" }); }catch(e){} if(perm!=="granted") h=null; }
    if(!h){
      if(!window.showSaveFilePicker){ return exportBundle(); }
      h = await window.showSaveFilePicker({ suggestedName:"Jinglera-con-audios.html", types:[{ description:"Página web", accept:{ "text/html":[".html"] } }] });
      await IDB.set("kv","bundleFile", h);
    }
    toast("Metiendo los jingles en «"+h.name+"»…");
    const { blob, miss } = await buildBundle();
    const w = await h.createWritable(); await w.write(blob); await w.close();
    toast("«"+h.name+"» actualizado ("+(blob.size/1048576).toFixed(1)+" MB)"+(miss.length?". Faltan "+miss.length+" audio(s) sin descargar":""));
  }catch(e){ if(e && e.name==="AbortError") return; toast("No se pudo guardar la copia con audios: "+errMsg(e), true); }
}
/* Local copy (Edge/Chrome): the Fonoteca goes to a folder of the computer, which becomes where the jingles are saved */
async function extractToFolder(){
  try{
    const h = await window.showDirectoryPicker({ id:"jinglera-out", mode:"readwrite" });
    toast("Sacando los jingles a «"+h.name+"»…");
    const d = await h.getDirectoryHandle(tr("Fonoteca"), { create:true });
    let n=0, skipped=0; const done=new Map();
    for(const a of S.audios){
      if(a.missing || !a.blobKey) continue;
      if(done.has(a.blobKey)){ a.file=done.get(a.blobKey); continue; }
      const blob = await IDB.get("blobs", a.blobKey); if(!blob){ skipped++; continue; }
      let name=a.file||((a.name||"jingle")+".mp3");
      try{ const ex=await (await d.getFileHandle(name)).getFile(); if(ex.size===blob.size){ done.set(a.blobKey, name); continue; } const b=stripExt(name), x=name.slice(b.length); let i=2; while(true){ try{ await d.getFileHandle(b+" ("+i+")"+x); i++; }catch(_){ name=b+" ("+i+")"+x; break; } } }catch(_){}
      const fh=await d.getFileHandle(name,{create:true}); const w=await fh.createWritable(); await w.write(blob); await w.close();
      a.file=name; done.set(a.blobKey, name); n++;
    }
    try{ const fh=await h.getFileHandle("Jinglera.html",{create:true}); const w=await fh.createWritable(); await w.write(new Blob([appSource()],{type:"text/html"})); await w.close(); }catch(e){}
    S._origin="folder:"+h.name;
    await IDB.set("kv","folder",h); DEV.source="folder"; persistDev();
    provider = FolderProvider(h); UI.banner(null);
    await syncNow({ direction:"push" });
    toast(n+" jingle(s) copiados a «"+h.name+"». La app trabaja ahora con esa carpeta."+(skipped?" "+skipped+" sin audio descargado.":""));
  }catch(e){ if(e && e.name==="AbortError") return; toast("No se pudieron sacar los jingles: "+errMsg(e), true); }
}
async function exportApp(){ await saveFile("Jinglera.html", new Blob([appSource()],{type:"text/html"})); }

