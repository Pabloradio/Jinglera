# 0.23.0: MP3 conversion per audio (shared pads, Fonoteca, backups) + automatic offer when lossless audio takes a lot of space
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
def cut(a,b,new):
    global s; i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
rep('const APP_VERSION = "0.22.0"','const APP_VERSION = "0.23.0"')
rep('const DEVICE_DEFAULTS = { firstUse:0,','const DEVICE_DEFAULTS = { mp3AskAt:0, firstUse:0,')
cut('async function convertExisting(){','/* ------------------------------ export ------------------------------- */', r'''/* Audio in WAV, AIFF or FLAC (each audio once, even if it is on several panels) */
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
        const refs=audioRefs(g.k); if(!refs.length) continue;
        const src=refs[0].t, page=refs[0].p || libRef();
        let blob=await IDB.get("blobs", src.blobKey);
        if(!blob && provider && provider.fetchFile) blob=await provider.fetchFile(page, src);
        if(!blob) throw new Error("audio no descargado");
        const mp3=await toMp3File(new File([blob], src.file), kb);
        const old={...src}; let upd;
        if(provider && provider.addFile){
          if(page.id==="__lib") await ensureLibraryFolder(); else await ensurePageFolder(page);
          const r=await provider.addFile(page, mp3, mp3.name);
          upd={ file:r.name, dir:page.folder, size:r.size||mp3.size, mtime:r.mtime||"", driveId:r.id||"", blobKey:blobKeyFor(provider.kind, page.folder, { id:r.id, name:r.name, size:r.size, mtime:r.mtime }), missing:false };
          await IDB.set("blobs", upd.blobKey, mp3);
          const key=fileKey(old, page); if(key){ if(!S.ignored.includes(key)) S.ignored.push(key); provider.trashFile(old, page).catch(()=>{}); }
        } else { upd={ file:mp3.name, size:mp3.size, blobKey:"u:"+uid(), missing:false }; await IDB.set("blobs", upd.blobKey, mp3); }
        for(const {t} of refs) Object.assign(t, upd);
        swap.set(old.blobKey, upd);
        await IDB.del("blobs", old.blobKey).catch(()=>{}); Audio_.forget(old.blobKey);
        ok++; refs.forEach(({t})=>UI.updateTileMeta(t));
      }catch(e){ fail++; console.warn("mp3", g.t.file, e); }
    }
    // backups point to the MP3 as well, so the space is really freed and restoring keeps working
    for(const b of await backupIndex()){
      const st=await IDB.get("kv", b.key); if(!st) continue; let ch=false;
      for(const t of (st.pages||[]).flatMap(p=>p.tiles||[]).concat(st.library||[])) if(swap.has(t.blobKey)){ Object.assign(t, swap.get(t.blobKey)); ch=true; }
      if(ch) await IDB.set("kv", b.key, st);
    }
  } finally { hideProgress(); }
  clearHistory(); touch(); render(); preloadAround(); gcBlobs();
  toast(tr("{1} audio(s) convertidos a MP3", ok)+(fail?" · "+tr("{1} con error", fail):""), !!fail);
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

''')
rep('''  setTimeout(maybeAskSupport, 90000);''','''  setTimeout(maybeAskSupport, 90000);
  setTimeout(maybeOfferMp3, 45000);''')
# also offered right after adding lossless audio that pushes the total over the threshold, and when the disk is full
rep('''  setTimeout(maybeOfferInstall, 3000);''','''  setTimeout(maybeOfferInstall, 3000);
  setTimeout(maybeOfferMp3, 5000);''')
rep('''function quotaToast(){ toast(tr("Este dispositivo se ha quedado sin espacio para más audios. Libera espacio o quita audios que no uses."), true); }''',
    '''function quotaToast(){ const lossy=losslessGroups().length; toast(tr("Este dispositivo se ha quedado sin espacio para más audios. Libera espacio o quita audios que no uses."), true, lossy ? { label:tr("Convertir a MP3"), fn:()=>convertExisting() } : null); }''')
# Fonoteca selection: convert the selected audio
rep('''<button class="btn" id="lf-pan">Paneles…</button>''','''<button class="btn" id="lf-pan">Paneles…</button><button class="btn" id="lf-mp3" title="Convertir a MP3 los seleccionados que estén en WAV, AIFF o FLAC">MP3</button>''')
rep('''        $("#lf-pan",sh).onclick=()=>panelsDlg([...sel], draw);''','''        $("#lf-pan",sh).onclick=()=>panelsDlg([...sel], draw);
        $("#lf-mp3",sh).onclick=async()=>{ const ks=[...sel]; close(); await convertExisting(ks); };''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
