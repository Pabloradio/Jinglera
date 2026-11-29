# 0.22.0 (part 2, security & privacy)
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
# ---- 1. data coming from Drive, a folder or a backup file is validated (types, sizes, colours) ----
rep('''  s.pages = (s.pages||[]).map(p => Object.assign(newPage(p.name||pageLabel(p.folder||"Panel")), p, { tiles:(p.tiles||[]).map(t=>newTile(t)) }));''',
'''  // untrusted input (Drive, folders, backup files): keep only sane types and sizes
  const str = (v, n) => typeof v==="string" ? v.slice(0, n) : "";
  const num = (v, lo, hi, d) => (typeof v==="number" && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
  const cleanTile = t => { t = (t && typeof t==="object") ? t : {};
    const o = newTile(t);
    o.name=str(o.name,200); o.file=str(o.file,255); o.dir=str(o.dir,255); o.id=str(o.id,64)||uid(); o.blobKey=str(o.blobKey,600); o.driveId=str(o.driveId,200);
    o.color = /^#[0-9a-f]{3,8}$/i.test(o.color||"") ? o.color : ""; o.hotkey=str(o.hotkey,1);
    o.pos=Math.floor(num(o.pos,-1,MAX_TILES*4,0)); o.vol=num(o.vol,0,4,1); o.fadeIn=num(o.fadeIn,0,600000,0); o.fadeOut=num(o.fadeOut,0,600000,0);
    o.trimStart=num(o.trimStart,0,86400,0); o.trimEnd=num(o.trimEnd,0,86400,0); o.duration=num(o.duration,0,86400,0); o.size=num(o.size,0,1e13,0);
    return o; };
  s.pages = (Array.isArray(s.pages)?s.pages:[]).filter(p=>p && typeof p==="object").slice(0, 2000).map(p => {
    const o = Object.assign(newPage(str(p.name,120)||pageLabel(str(p.folder,255)||"Panel")), p, { tiles:(Array.isArray(p.tiles)?p.tiles:[]).slice(0, MAX_TILES*4).map(cleanTile) });
    o.name=str(o.name,120)||"Panel"; o.folder=str(o.folder,255)||o.name; o.driveId=str(o.driveId,200);
    o.rows = o.rows==null ? null : Math.floor(num(o.rows,1,20,4)); o.cols = o.cols==null ? null : Math.floor(num(o.cols,1,20,4));
    return o; });''')
rep('''  s.library = (s.library||[]).map(t=>newTile(t));''','''  s.library = (Array.isArray(s.library)?s.library:[]).slice(0, 200000).map(cleanTile);''')
rep('''  s.libraryFolder = s.libraryFolder || tr("Fonoteca");''','''  s.libraryFolder = (typeof s.libraryFolder==="string" && s.libraryFolder.slice(0,255)) || tr("Fonoteca");''')
# ---- 2. Google's scripts are loaded only for people who use Google Drive (not for «only this device») ----
rep('''  if(GDRIVE_OK) GD.prepare().catch(()=>{});''','''  // Google's scripts only for people who use Google Drive; others load them when they reach for a Google option
  if(GDRIVE_OK && (DEV.mode==="cloud" || DEV.gStore)) GD.prepare().catch(()=>{});
  if(GDRIVE_OK) ["pointerover","pointerdown","focusin"].forEach(ev=>document.addEventListener(ev, e=>{ if(e.target.closest && e.target.closest("[data-google]")) GD.prepare().catch(()=>{}); }, true));''')
rep('''<button class="wcard pri" id="md-cloud">''','''<button class="wcard pri" id="md-cloud" data-google>''')
rep('''<button class="wcard" id="ad-gd">''','''<button class="wcard" id="ad-gd" data-google>''')
# ---- 3. «Delete this browser's data» also ends the Google session kept in the browser ----
rep('''Drive y las carpetas no se tocan.","Borrar","Cancelar")){ await IDB.wipe();''','''Drive y las carpetas no se tocan.","Borrar","Cancelar")){ try{ GD.signOut(); }catch(_){} try{ Object.keys(localStorage).filter(k=>/^(jinglera|jg-)/.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(_){} await IDB.wipe();''')
# ---- 4. backup files (.zip): read lazily (no full copy in memory) and with limits against oversized or malicious archives ----
rep('''async function readZip(file){
  const buf=new Uint8Array(await file.arrayBuffer()); const dv=new DataView(buf.buffer);
  let e=buf.length-22; while(e>=0 && dv.getUint32(e,true)!==0x06054b50) e--;
  if(e<0) throw new Error(tr("No es un archivo .zip"));
  const n=dv.getUint16(e+10,true); let o=dv.getUint32(e+16,true); const out=[]; const dec=new TextDecoder();
  for(let i=0;i<n;i++){
    if(dv.getUint32(o,true)!==0x02014b50) break;
    const method=dv.getUint16(o+10,true), csize=dv.getUint32(o+20,true), nl=dv.getUint16(o+28,true), xl=dv.getUint16(o+30,true), cl=dv.getUint16(o+32,true), lo=dv.getUint32(o+42,true);
    const path=dec.decode(buf.subarray(o+46,o+46+nl)); o+=46+nl+xl+cl;
    if(path.endsWith("/")) continue;
    const ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true); const raw=buf.slice(ds, ds+csize);
    let blob;
    if(method===0) blob=new Blob([raw]);
    else if(method===8 && typeof DecompressionStream==="function") blob=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    else continue;
    out.push({ path, blob });
  }
  return out;
}''','''/* Reads a .zip without loading it whole into memory: only the directory and the small entry headers are read;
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
      blob=await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw")).pipeThrough(guard)).blob();
    }
    else continue;
    out.push({ path, blob });
  }
  return out;
}''')
# copia.json: only audio keys that the backup's own pads use, in the app's key format
rep('''    try{ const j=JSON.parse(await cj.blob.text()); state=normalizeState(j.state); blobs=Object.entries(j.files||{}).map(([path,key])=>[key, byPath.get(path)]).filter(x=>x[1]); }catch(e){}''',
'''    try{ const j=JSON.parse(await cj.blob.text()); state=normalizeState(j.state);
      const wanted=new Set(state.pages.flatMap(p=>p.tiles).concat(state.library).map(t=>t.blobKey).filter(Boolean));
      blobs=Object.entries(j.files||{}).filter(([path,key])=>typeof key==="string" && key.length<600 && /^[a-z]:/i.test(key) && wanted.has(key)).map(([path,key])=>[key, byPath.get(path)]).filter(x=>x[1]); }catch(e){}''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
