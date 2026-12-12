/* ------------------------------- audio ------------------------------- */
const Audio_ = (() => {
  let ctx=null, master=null, keep=null;
  let ran=false, away=false, back=0;   // the context has sounded / went to the background since / when the page came back
  const buffers = new Map();   // blobKey -> AudioBuffer
  const decoding = new Map();  // blobKey -> Promise
  const voices = [];           // {id, tileId, src, g, start, offset, dur, loop, stopping} (+ el, stream for long audio)
  // Audio longer than LONG_SEC is played streamed from the stored file instead of being decoded whole:
  // decoding one hour would take over 1 GB of memory. Starting takes a few hundredths of a second more.
  const unplayable = new Set();   // files that are here but neither the browser nor Codecs can decode
  const LONG_SEC = 300, streams = new Map();   // blobKey -> { url, duration, stream:true }
  // Decoded audio takes ~10 MB per stereo minute: keep a budget and drop the least recently used
  const lastUse = new Map(); let protect = new Set();
  const BUDGET = (() => { const gb=navigator.deviceMemory||4, mobile=/Android|iPhone|iPad/i.test(navigator.userAgent); return Math.round(Math.min(mobile?256:768, Math.max(96, gb*64))*1048576); })();
  const bytesOf = b => b.length*b.numberOfChannels*4;
  function used(){ let n=0; for(const b of buffers.values()) n+=bytesOf(b); return n; }
  function enforce(){
    let total=used(); if(total<=BUDGET) return;
    const keys=[...buffers.keys()].filter(k=>!protect.has(k) && !voices.some(v=>v.key===k)).sort((a,b)=>(lastUse.get(a)||0)-(lastUse.get(b)||0));
    for(const k of keys){ if(total<=BUDGET) break; total-=bytesOf(buffers.get(k)); buffers.delete(k); lastUse.delete(k); }
  }
  function ensure(){
    if(ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint:"interactive" }); ran=false;
    const c=ctx; c.onstatechange=()=>{ if(c!==ctx) return; if(c.state==="running") ran=true; else if(ran) away=true; };
    master = ctx.createGain(); master.gain.value = masterLevel(); master.connect(ctx.destination);
    if(DEV.sinkId && ctx.setSinkId) ctx.setSinkId(DEV.sinkId).catch(()=>{});
    if(set().keepAlive) startKeepAlive();
    return ctx;
  }
  function startKeepAlive(){ try{ if(keep||!ctx) return; const o=ctx.createConstantSource(); const g=ctx.createGain(); g.gain.value=0; o.connect(g).connect(ctx.destination); o.start(); keep={o,g}; }catch(e){} }
  function stopKeepAlive(){ try{ keep&&keep.o.stop(); }catch(e){} keep=null; }
  /* Back from another app (or after a call, Siri, the lock screen), iOS can leave the context «interrupted» or «suspended»
     and refuse resume(), or say «running» with its clock stopped: nothing sounds and the time bars do not move (WebKit bugs
     217606, 273511). The first touch after that builds a new context (it has to be inside a touch to be allowed to sound);
     decoded audio is kept, so nothing is decoded again. What was sounding on the dead context is dropped (it was silent). */
  function rebuild(){
    const old=ctx; stopPreview();
    for(const v of voices.splice(0)){
      try{ if(v.stream){ v.done=true; clearInterval(v.timer); v.el.pause(); v.el.removeAttribute("src"); v.el.load(); } else { v.src.onended=null; v.src.stop(); } }catch(_){}
    }
    ctx=null; master=null; keep=null; away=false;
    if(old){ old.onstatechange=null; try{ old.close().catch(()=>{}); }catch(_){} }
    ensure(); UI.onVoices();
  }
  function unlock(){
    ensure();
    // something sounding on a context that says it runs is left alone until the check below says its clock is stopped
    if(away && !(ctx.state==="running" && voices.some(v=>!v.stopping && !v.paused) && performance.now()-back<700)) rebuild();
    if(ctx.state!=="running") ctx.resume().catch(()=>{});
  }
  /* The page went to the background or came back: resume quietly, then check that the clock really runs */
  function onShown(visible){
    if(!ctx) return;
    if(!visible){ if(ran || ctx.state==="running") away=true; return; }
    back=performance.now();
    if(ctx.state!=="running") ctx.resume().catch(()=>{});
    const c=ctx, t0=c.currentTime;
    setTimeout(()=>{ if(c===ctx && document.visibilityState==="visible" && c.state==="running" && c.currentTime>t0) away=false; }, 600);
  }
  async function decode(key){
    if(!key) return null;
    if(buffers.has(key)) return buffers.get(key);
    if(streams.has(key)) return streams.get(key);
    if(decoding.has(key)) return decoding.get(key);
    const p = (async()=>{
      const blob = await IDB.get("blobs", key);
      if(!blob) return null;
      ensure();
      if(blob.size > 4*1048576){   // big enough to be long: ask the file its duration first (no decoding)
        const d = await mediaDuration(blob);
        if(d > LONG_SEC){ const info={ url:URL.createObjectURL(blob), duration:d, stream:true }; streams.set(key, info); return info; }
      }
      let buf; try{ buf = await Codecs.decode(await blob.arrayBuffer(), ctx); }catch(e){ unplayable.add(key); throw e; }
      unplayable.delete(key); buffers.set(key, buf); lastUse.set(key, performance.now()); enforce(); return buf;
    })().catch(e=>{ console.warn("decode",key,e); return null; }).finally(()=>decoding.delete(key));
    decoding.set(key,p); return p;
  }
  function forget(key){ buffers.delete(key); const st=streams.get(key); if(st && !voices.some(v=>v.key===key)){ URL.revokeObjectURL(st.url); streams.delete(key); } }
  function evictExcept(keep){ for(const k of [...buffers.keys()]) if(!keep.has(k) && !voices.some(v=>v.key===k)) buffers.delete(k); }
  function fadeOut(v, ms){
    if(v.stopping) return; v.stopping=true;
    if(v.ducker) applyDuck();
    if(v.paused){   // already silent: it just goes away
      if(v.stream) v.finish(); else { const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); try{ v.dg.disconnect(); }catch(_){} UI.onVoices(); }
      return;
    }
    const t=ctx.currentTime, d=Math.max(0.004, ms/1000);
    if(v.stream){ try{ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t+d); }catch(e){} setTimeout(()=>v.finish(), d*1000+30); return; }
    try{ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t+d); v.src.stop(t+d+0.02); }catch(e){ try{v.src.stop();}catch(_){} }
  }
  function playing(tileId){ return voices.filter(v=>v.tileId===tileId && !v.stopping); }
  const dbGain = db => Math.pow(10, db/20);
  /* Ducking: what was already sounding when a «ducking» jingle starts goes down to the set level and comes back when it ends.
     A jingle fired afterwards is a deliberate choice and plays at full level (except the bed launched «in unison» with it). */
  function applyDuck(){
    if(!ctx) return;
    const t=ctx.currentTime, st=set(), live=new Set(voices.filter(v=>v.ducker && !v.stopping && !v.paused).map(v=>v.id));
    for(const v of voices){
      if(!v.dg) continue;
      let on=false; for(const id of v.duckedBy||[]) if(live.has(id)){ on=true; break; }
      const want = (!v.ducker && on) ? dbGain(st.duckDb) : 1;
      if(v.duckWant===want) continue;
      v.duckWant=want;
      const tc = Math.max(0.005, (want<1 ? st.duckAttackMs : st.duckReleaseMs)/1000/3);
      try{ v.dg.gain.cancelScheduledValues(t); v.dg.gain.setValueAtTime(v.dg.gain.value, t); v.dg.gain.setTargetAtTime(want, t, tc); }catch(e){}
    }
  }
  function bufferOf(tile){ const b=buffers.get(tile.blobKey) || streams.get(tile.blobKey); if(b) lastUse.set(tile.blobKey, performance.now()); return b; }
  /* Not decoded yet: decodes it and plays it if that was quick; otherwise says it is ready */
  function whenReady(tiles, again){
    const t0=performance.now();
    Promise.all(tiles.map(t=>decode(t.blobKey))).then(bs=>{
      const bad=tiles.find((t,i)=>!bs[i]), last=tiles[tiles.length-1];
      if(!bad){ if(performance.now()-t0<900) again(); else toast("«"+(last.name||last.file)+"» ya está listo: vuelve a tocar"); }
      else toast(loadingKeys.has(bad.blobKey)?"«"+(bad.name||bad.file)+"» todavía se está descargando"
        : unplayable.has(bad.blobKey) ? tr("«{1}» está en un formato de audio que Jinglera no puede reproducir. Conviértelo a MP3 o WAV.", bad.name||bad.file)
        : "No hay audio cargado para «"+(bad.name||bad.file)+"»", true);
    });
  }
  /* What is already sounding when a jingle starts: cut, fade or keep, as set. A «ducking» jingle never cuts: it plays over */
  function handleOthers(tile, except){
    const st=set();
    const others = voices.filter(v=>!except.has(v.tileId) && !v.stopping);
    if(!others.length || tile.mix==="always" || tile.duck || st.others==="mix") return;
    const ms = st.others==="cut" ? 8 : st.crossfadeMs;
    others.forEach(v=>{ const ot=findTile(v.tileId); if(ot && ot.t.mix==="always") return; fadeOut(v, ms); });
    // the fade is fade-out only: the new one starts at full level (unless the tile has its own fade-in)
  }
  function play(tile){
    unlock();
    const buf = bufferOf(tile);
    if(!buf){ whenReady([tile], ()=>play(tile)); return false; }
    notePlayed(tile);
    const st = set();
    const mine = playing(tile.id);
    const pz = mine.find(v=>v.paused); if(pz){ resume(pz); return true; }   // touching a paused jingle carries on
    if(mine.length){
      const mode = tile.retap || st.retap;
      if(mode==="ignore") return true;
      if(mode==="stop"){ mine.forEach(v=>fadeOut(v, tile.fadeOut||st.stopFadeMs)); return true; }
      if(mode==="restart"){ mine.forEach(v=>fadeOut(v, 8)); }
    }
    handleOthers(tile, new Set([tile.id]));
    return !!start(tile, buf, ctx.currentTime);
  }
  /* Several jingles starting at exactly the same moment (a bed and an a cappella «in unison») */
  function playGroup(tiles){
    unlock();
    const bufs = tiles.map(bufferOf);
    if(bufs.some(b=>!b)){ whenReady(tiles, ()=>playGroup(tiles)); return false; }
    const ids = new Set(tiles.map(t=>t.id));
    voices.filter(v=>ids.has(v.tileId) && !v.stopping).forEach(v=>fadeOut(v, 8));
    handleOthers(tiles.find(t=>!t.duck) || tiles[0], ids);
    const when = ctx.currentTime + 0.01, duckIds=[];
    // the ducking ones first: the rest start already lowered under them
    tiles.map((t,i)=>[t,bufs[i]]).sort((x,y)=>(y[0].duck?1:0)-(x[0].duck?1:0)).forEach(([t,b])=>{ const v=start(t, b, when, t.duck ? [] : duckIds); if(v && t.duck) duckIds.push(v.id); });
    return true;
  }
  function start(tile, buf, now, duckedBy){
    { const live=voices.filter(v=>!v.stopping); if(live.length>=32) fadeOut(live[0], 30); }
    const src = buf.stream ? null : ctx.createBufferSource(); if(src) src.buffer = buf;
    const g = ctx.createGain(); const vol = (tile.vol ?? 1) * (tile.norm || 1);
    const dg = ctx.createGain();   // ducking stage
    const ducker = !!tile.duck, w0 = (!ducker && duckedBy && duckedBy.length) ? dbGain(set().duckDb) : 1;
    dg.gain.setValueAtTime(w0, now);
    const offset = clamp(tile.trimStart||0, 0, buf.duration);
    const end = tile.trimEnd>0 ? clamp(tile.trimEnd, offset, buf.duration) : buf.duration;
    const dur = Math.max(0.01, end-offset);
    const fadeInMs = tile.fadeIn||0;
    if(tile.loop && src){ src.loop=true; src.loopStart=offset; src.loopEnd=end; }
    if(fadeInMs>0){ g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now+fadeInMs/1000); } else g.gain.setValueAtTime(vol, now);
    g.connect(dg).connect(master);
    let an=null; if(set().pulse){ try{ an=ctx.createAnalyser(); an.fftSize=256; an.smoothingTimeConstant=0; g.connect(an); }catch(e){ an=null; } }
    const v = { id:uid(), tileId:tile.id, key:tile.blobKey, src, g, dg, an, ducker, duckWant:w0, duckedBy:new Set(ducker ? [] : duckedBy||[]), start:now, offset, dur, loop:!!tile.loop, stopping:false };
    if(ducker) for(const o of voices) if(!o.ducker && !o.stopping) o.duckedBy.add(v.id);   // lowers what is already sounding
    if(buf.stream){ if(armLoop && !tile.duck){ armLoop=false; v.loop=true; } return playStream(v, tile, buf, now, offset, end) && v; }
    src.connect(g);
    v.buf=buf; v.onend = src.onended = () => { const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); try{ dg.disconnect(); if(an) g.disconnect(an); }catch(_){} applyDuck(); UI.onVoices(); };
    if(armLoop && !tile.duck){ armLoop=false; v.loop=true; src.loop=true; }   // loop pressed beforehand
    src.loopStart=offset; src.loopEnd=end; v.end=end;
    src.start(now, offset); if(!v.loop) src.stop(now+dur);   // a later stop() replaces this one (loop on, or fade)
    voices.push(v); applyDuck(); UI.onVoices();
    return v;
  }
  /* Long audio: a media element reads the stored file while it plays; volume, fades, the mixer and the output are the same */
  function playStream(v, tile, info, now, offset, end){
    const el=new Audio(); el.preload="auto"; el.src=info.url;
    let node; try{ node=ctx.createMediaElementSource(el); }catch(e){ console.warn("stream", e); return false; }
    node.connect(v.g);
    Object.assign(v, { src:node, el, stream:true, end });
    v.finish=()=>{ if(v.done) return; v.done=true; clearInterval(v.timer);
      try{ el.pause(); el.removeAttribute("src"); el.load(); }catch(_){} try{ node.disconnect(); v.g.disconnect(); v.dg.disconnect(); }catch(_){}
      const i=voices.indexOf(v); if(i>=0) voices.splice(i,1); applyDuck(); UI.onVoices(); };
    el.addEventListener("playing", ()=>{ v.start = ctx.currentTime - Math.max(0, el.currentTime - offset); }, { once:true });
    el.addEventListener("ended", ()=>{ if(v.loop && !v.stopping){ el.currentTime=v.offset; v.start=ctx.currentTime; el.play().catch(()=>{}); } else v.finish(); });
    el.addEventListener("error", ()=>v.finish());
    v.timer=setInterval(()=>{ if(v.done) return; if(el.currentTime >= end-0.03 && !el.paused){ if(v.loop && !v.stopping){ el.currentTime=v.offset; v.start=ctx.currentTime; } else v.finish(); } }, 40);
    try{ el.currentTime=offset; }catch(_){}
    el.play().catch(e=>{ console.warn("stream play", e); v.finish(); });
    voices.push(v); applyDuck(); UI.onVoices();
    return true;
  }
  /* Position (seconds from its start point) of a voice */
  function posOf(v){ if(v.paused) return v.pausedAt||0; const el=ctx.currentTime-v.start; return v.loop ? ((el%v.dur)+v.dur)%v.dur : clamp(el,0,v.dur); }
  /* Plays a buffer voice again from p (seek, resume): a new source on the same chain (volume, ducking, analyser) */
  function restartAt(v, p){
    const t=ctx.currentTime, old=v.src; old.onended=null; try{ old.stop(t); }catch(_){} try{ old.disconnect(); }catch(_){}
    const src=ctx.createBufferSource(); src.buffer=v.buf; src.loopStart=v.offset; src.loopEnd=v.end; src.loop=!!v.loop;
    src.connect(v.g); src.onended=v.onend; v.src=src;
    src.start(t, v.offset+p); if(!v.loop) src.stop(t+Math.max(0.01, v.dur-p));
    v.start=t-p;
  }
  function pause(v){
    if(!v || v.paused || v.stopping) return;
    v.pausedAt=posOf(v); v.paused=true;
    if(v.stream) v.el.pause(); else { v.src.onended=null; try{ v.src.stop(); }catch(_){} }
    applyDuck(); UI.onVoices();
  }
  function resume(v){
    if(!v || !v.paused) return;
    unlock();
    const p=v.pausedAt||0; v.paused=false;
    if(v.stream){ try{ v.el.currentTime=v.offset+p; }catch(_){} v.start=ctx.currentTime-p; v.el.play().catch(()=>{}); } else restartAt(v, p);
    applyDuck(); UI.onVoices();
  }
  /* A paused voice gets a new start point (in seconds of the file): it carries on from the same place, now counted from there */
  function moveStart(v, at){
    if(!v || !v.paused) return;
    const abs=v.offset+(v.pausedAt||0); at=clamp(at, 0, v.end-0.01);
    v.offset=at; v.dur=Math.max(0.01, v.end-at); v.pausedAt=clamp(abs-at, 0, v.dur);
    UI.onVoices();
  }
  /* Preview of part of an audio (waveform in the tile editor): one at a time, outside the board's voices */
  let pvw=null;
  function stopPreview(){ if(!pvw) return; const x=pvw; pvw=null; try{ x.src.onended=null; x.src.stop(); x.src.disconnect(); x.g.disconnect(); }catch(_){} }
  function preview(buf, from, to, vol){
    unlock();
    stopPreview(); if(!buf || buf.stream) return null;
    from=clamp(from, 0, buf.duration); to=clamp(to, from+0.01, buf.duration);
    const src=ctx.createBufferSource(); src.buffer=buf; const g=ctx.createGain(); g.gain.value=vol??1; src.connect(g).connect(master);
    const t0=ctx.currentTime, h={ t0, onend:null }; pvw={ src, g };
    src.onended=()=>{ if(pvw && pvw.src===src) pvw=null; try{ g.disconnect(); }catch(_){} if(h.onend) h.onend(); };
    src.start(t0, from, to-from); return h;
  }
  function seek(v, p){
    if(!v || v.stopping) return;
    p=clamp(p, 0, Math.max(0, v.dur-0.05));
    if(v.paused){ v.pausedAt=p; UI.onVoices(); return; }
    if(v.stream){ try{ v.el.currentTime=v.offset+p; }catch(_){} v.start=ctx.currentTime-p; } else restartAt(v, p);
    UI.onVoices();
  }
  /* The voice the loop button acts on: the latest one started that is still sounding */
  function current(){ let c=null; for(const v of voices) if(!v.stopping && (!c || v.start>=c.start)) c=v; return c; }
  /* Loop on/off for what is playing now (only this playback; the tile's own «loop» setting is not changed) */
  let armLoop=false;   // pressed with nothing playing: the next jingle fired loops
  const loopArmed = () => armLoop;
  function toggleLoop(){
    const v=current(); if(!v){ armLoop=!armLoop; return armLoop; }
    const t=ctx.currentTime;
    if(!v.loop){
      v.loop=true;
      if(!v.stream){ v.src.loop=true; v.src.stop(t+1e7); }
    } else {
      const el=t-v.start, pos=((el%v.dur)+v.dur)%v.dur;
      v.loop=false; v.start=t-pos;
      if(!v.stream){ v.src.loop=false; v.src.stop(t+Math.max(0.01, v.dur-pos)); }
    }
    return v.loop;
  }
  /* Current level (0…1) of what a tile sounds like, for the movement of the tile */
  const lvBuf = new Float32Array(256);
  function levelOf(tileId){
    let m=0;
    for(const v of voices){ if(v.tileId!==tileId || v.stopping || !v.an) continue;
      v.an.getFloatTimeDomainData(lvBuf); let q=0; for(let i=0;i<lvBuf.length;i++) q+=lvBuf[i]*lvBuf[i];
      const db=10*Math.log10(q/lvBuf.length+1e-12); m=Math.max(m, clamp((db+40)/34, 0, 1)); }
    return m;
  }
  function stopTile(tileId, ms){ playing(tileId).forEach(v=>fadeOut(v, ms ?? set().stopFadeMs)); }
  function stopAll(ms){ armLoop=false; const live=voices.filter(v=>!v.stopping); if(!live.length){ voices.forEach(v=>fadeOut(v,5)); return; } live.forEach(v=>fadeOut(v, ms)); }
  function setMaster(v){ if(master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); }
  function state(){ return voices; }
  function now(){ return ctx ? ctx.currentTime : 0; }
  function latencyInfo(){ if(!ctx) return "El audio se activa con el primer toque."; const b=(ctx.baseLatency||0)*1000, o=(ctx.outputLatency||0)*1000; return "Latencia del navegador: "+b.toFixed(1)+" ms"+(o?" + salida "+o.toFixed(1)+" ms":"")+" · "+ctx.sampleRate+" Hz"; }
  async function setSink(id){ ensure(); if(!ctx.setSinkId) throw new Error("Este navegador no permite elegir la salida"); await ctx.setSinkId(id||""); }
  const anyPlaying = () => voices.some(v=>!v.stopping);
  const full = () => used() >= BUDGET*0.9;
  function setProtect(keys){ protect = new Set(keys); }
  return { LONG_SEC, ensure, unlock, onShown, decode, forget, evictExcept, play, playGroup, levelOf, current, toggleLoop, loopArmed, posOf, pause, resume, moveStart, preview, stopPreview, seek, stopTile, stopAll, anyPlaying, full, setProtect, setMaster, state, now, playing, latencyInfo, setSink, startKeepAlive, stopKeepAlive, buffers, get ctx(){return ctx;} };
})();

function preloadAround(){
  if(!S) return;
  const mode = set().preload; const keys = new Set();
  // current panel first, then its neighbours (or all); stop when the memory budget is nearly full
  const V=PV();
  const idxs = mode==="all" ? [cur, ...V.map((_,i)=>i).filter(i=>i!==cur)] : mode==="page" ? [cur] : [cur, cur+1, cur-1];
  for(const i of idxs){ const p=V[i]; if(!p) continue; p.tiles.forEach(t=>t.blobKey&&keys.add(t.blobKey)); }
  const here = new Set((V[cur]||{tiles:[]}).tiles.map(t=>t.blobKey).filter(Boolean));
  if(LAZY_DL && provider && provider.fetchFile){ clearTimeout(preloadAround._t); preloadAround._t=setTimeout(()=>fetchMissingBlobs(), 600); }
  Audio_.setProtect(here);
  const order = [...keys];
  (async()=>{ for(const k of order){ if(!here.has(k) && Audio_.full()) break; const b=await Audio_.decode(k); if(b) updateDurationFor(k,b.duration); } })();
  if(mode!=="all") Audio_.evictExcept(keys);
}
function updateDurationFor(key, d){
  let changed=false;
  for(const a of S.audios) if(a.blobKey===key && Math.abs((a.duration||0)-d)>0.01){ a.duration=d; changed=true; refreshAudio(a); }
  if(changed) persistLocal();
}
/* Redraws every tile that holds this audio (name, duration, missing…) */
function refreshAudio(a){ for(const p of PV()) for(const t of p.tiles) if(t.audio===a.id) UI.updateTileMeta(t); }

