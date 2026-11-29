# 0.24.0: long audio (> 5 min) plays streamed from the stored file (constant memory); notice when adding audio over 15 min
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.23.0"','const APP_VERSION = "0.24.0"')
# ---- streams: long audio is not decoded; it plays through a media element routed into the same mixer ----
rep('''  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping}''','''  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping} (+ el, stream for long audio)
  // Audio longer than LONG_SEC is played streamed from the stored file instead of being decoded whole:
  // decoding one hour would take over 1 GB of memory. Starting takes a few hundredths of a second more.
  const LONG_SEC = 300, streams = new Map();   // blobKey -> { url, duration, stream:true }''')
rep('''    if(buffers.has(key)) return buffers.get(key);
    if(decoding.has(key)) return decoding.get(key);
    const p = (async()=>{
      const blob = await IDB.get("blobs", key);
      if(!blob) return null;
      ensure();''','''    if(buffers.has(key)) return buffers.get(key);
    if(streams.has(key)) return streams.get(key);
    if(decoding.has(key)) return decoding.get(key);
    const p = (async()=>{
      const blob = await IDB.get("blobs", key);
      if(!blob) return null;
      ensure();
      if(blob.size > 4*1048576){   // big enough to be long: ask the file its duration first (no decoding)
        const d = await mediaDuration(blob);
        if(d > LONG_SEC){ const info={ url:URL.createObjectURL(blob), duration:d, stream:true }; streams.set(key, info); return info; }
      }''')
rep('''  function forget(key){ buffers.delete(key); }''','''  function forget(key){ buffers.delete(key); const st=streams.get(key); if(st && !voices.some(v=>v.key===key)){ URL.revokeObjectURL(st.url); streams.delete(key); } }''')
rep('''  function fadeOut(v, ms){
    if(v.stopping) return; v.stopping=true;
    const t=ctx.currentTime, d=Math.max(0.004, ms/1000);''','''  function fadeOut(v, ms){
    if(v.stopping) return; v.stopping=true;
    const t=ctx.currentTime, d=Math.max(0.004, ms/1000);
    if(v.stream){ try{ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t+d); }catch(e){} setTimeout(()=>v.finish(), d*1000+30); return; }''')
rep('''    const buf = buffers.get(tile.blobKey);
    if(buf) lastUse.set(tile.blobKey, performance.now());''','''    const buf = buffers.get(tile.blobKey) || streams.get(tile.blobKey);
    if(buf) lastUse.set(tile.blobKey, performance.now());''')
rep('''    if(fadeInMs>0){ g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now+fadeInMs/1000); } else g.gain.setValueAtTime(vol, now);
    src.connect(g).connect(master);''','''    if(fadeInMs>0){ g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now+fadeInMs/1000); } else g.gain.setValueAtTime(vol, now);
    if(buf.stream) return playStream(tile, buf, g, now, offset, end, dur);
    src.connect(g).connect(master);''')
rep('''    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); const vol = tile.vol ?? 1;''','''    const src = buf.stream ? null : ctx.createBufferSource(); if(src) src.buffer = buf;
    const g = ctx.createGain(); const vol = tile.vol ?? 1;''')
rep('''    if(tile.loop){ src.loop=true; src.loopStart=offset; src.loopEnd=end; }''','''    if(tile.loop && src){ src.loop=true; src.loopStart=offset; src.loopEnd=end; }''')
rep('''  function stopTile(tileId, ms){''','''  /* Long audio: a media element reads the stored file while it plays; volume, fades, the mixer and the output are the same */
  function playStream(tile, info, g, now, offset, end, dur){
    const el=new Audio(); el.preload="auto"; el.src=info.url;
    let node; try{ node=ctx.createMediaElementSource(el); }catch(e){ console.warn("stream", e); return false; }
    node.connect(g).connect(master);
    const v={ id:uid(), tileId:tile.id, key:tile.blobKey, src:node, el, g, start:now, offset, dur, loop:!!tile.loop, stopping:false, stream:true };
    v.finish=()=>{ if(v.done) return; v.done=true; clearInterval(v.timer);
      try{ el.pause(); el.removeAttribute("src"); el.load(); }catch(_){} try{ node.disconnect(); g.disconnect(); }catch(_){}
      const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); UI.onVoices(); };
    el.addEventListener("playing", ()=>{ v.start = ctx.currentTime - Math.max(0, el.currentTime - offset); }, { once:true });
    el.addEventListener("ended", ()=>{ if(v.loop && !v.stopping){ el.currentTime=offset; v.start=ctx.currentTime; el.play().catch(()=>{}); } else v.finish(); });
    el.addEventListener("error", ()=>v.finish());
    v.timer=setInterval(()=>{ if(v.done) return; if(el.currentTime >= end-0.03 && !el.paused){ if(v.loop && !v.stopping){ el.currentTime=offset; v.start=ctx.currentTime; } else v.finish(); } }, 40);
    try{ el.currentTime=offset; }catch(_){}
    el.play().catch(e=>{ console.warn("stream play", e); v.finish(); });
    voices.push(v); UI.onVoices();
    return true;
  }
  function stopTile(tileId, ms){''')
rep('''  return { ensure, unlock, decode, forget,''','''  return { LONG_SEC, ensure, unlock, decode, forget,''')
# duration of a file without decoding it (metadata only)
rep('''/* ------------------------------ storage room ------------------------------ */''','''/* Duration of an audio file from its metadata, without decoding it (NaN if unknown) */
function mediaDuration(blob){
  return new Promise(res=>{
    const url=URL.createObjectURL(blob), a=new Audio(); let done=false;
    const end=d=>{ if(done) return; done=true; a.removeAttribute("src"); try{ a.load(); }catch(_){} URL.revokeObjectURL(url); res(d); };
    a.preload="metadata"; a.onloadedmetadata=()=>end(a.duration); a.onerror=()=>end(NaN); setTimeout(()=>end(NaN), 5000);
    a.src=url;
  });
}
const fmtLen = s => s>=3600 ? Math.floor(s/3600)+" h "+Math.round((s%3600)/60)+" min" : Math.round(s/60)+" min";

/* ------------------------------ storage room ------------------------------ */''')
# notice when adding audio over 15 minutes (it will play, but the app is meant for jingles)
rep('''  const big=files.filter(f=>(f.size||0) > 150*1048576);''','''  const cand=files.filter(f=>(f.size||0) > 5*1048576).slice(0, 40), long=[];
  for(const f of cand){ const d=await mediaDuration(f); if(d > 900) long.push([f, d]); }
  if(long.length && !await confirmDlg(tr("Audios muy largos"), tr("«{1}» dura {2}{3}. Jinglera está pensada para jingles, cuñas y camas: sonará, pero para programas enteros quizá te convenga otro reproductor. ¿Añadirlo igualmente?", long[0][0].name, fmtLen(long[0][1]), long.length>1 ? tr(" (y {1} más)", long.length-1) : ""), tr("Añadirlos"), tr("Cancelar"))) return false;
  const big=files.filter(f=>(f.size||0) > 150*1048576 && !long.some(x=>x[0]===f));''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
