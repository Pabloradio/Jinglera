// 0.36.0: audio formats browsers do not decode (MP2, MP2 inside a broadcast WAV, MPEG-2 low rates, AIFF, IMA ADPCM)
// are decoded by Jinglera itself, in a worker; ordinary files still go to the browser
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/', FM=D+'formats/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=decodeURIComponent(q.url.split('?')[0]); if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8812);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8812/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  // [file, seconds, sample rate, channels]  (MP2 and ADPCM files end on a whole frame or block)
  const want=[['Jingle MP2.mp2',1.512,48000,2],['Cortinilla BWF.wav',1.512,48000,2],['Voz LSF.mp2',1.2,24000,1],['Tono.aiff',1,44100,1],['Telefono ADPCM.wav',1.018,22050,1],['Base.wav',4,44100,1]];
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]);
  await fc.setFiles(want.map(w=>(w[0]==='Base.wav'?D:FM)+w[0]));
  await page.waitForFunction(n=>S.pages[0].tiles.length===n, want.length);
  const got=await page.evaluate(async()=>{
    const out={};
    for(const a of S.audios){
      const blob=await IDB.get('blobs', a.blobKey), sn=Codecs.sniff(new Uint8Array(await blob.arrayBuffer()));
      const buf=await Audio_.decode(a.blobKey);
      if(!buf){ out[a.file]=null; continue; }
      let s=0; const d=buf.getChannelData(0), n=d.length; for(let i=Math.floor(n*0.2);i<Math.floor(n*0.8);i++) s+=d[i]*d[i];
      out[a.file]={ dur:buf.duration, rate:buf.sampleRate, ch:buf.numberOfChannels, rms:Math.sqrt(s/(n*0.6)), ours:!!(sn&&sn.js) };
    }
    return out;
  });
  for(const [f,sec,rate,ch] of want){
    const g=got[f];
    ok(g && Math.abs(g.dur-sec)<0.01 && g.ch===ch && (Math.abs(g.rms-0.354)<0.03 || f==='Base.wav') && g.rate===rate,
      f+': se decodifica ('+(g?g.dur.toFixed(3)+' s, '+g.rate+' Hz, '+g.ch+' canal(es), nivel '+g.rms.toFixed(3)+(g.ours?', decodificador de Jinglera':', el del navegador'):'nada')+')');
  }
  ok(got['Base.wav'] && !got['Base.wav'].ours && got['Jingle MP2.mp2'] && got['Jingle MP2.mp2'].ours, 'un WAV normal lo sigue decodificando el navegador; el MP2, Jinglera');
  // it plays, and MP3 conversion works from those formats too
  const r=await page.evaluate(async()=>{
    const bwf=S.audios.find(x=>/BWF/.test(x.file));
    const tile=PV()[0].tiles.map(x=>findTile(x.id).t).find(x=>x.blobKey===bwf.blobKey); Audio_.unlock(); fireTile(tile); await new Promise(r=>setTimeout(r,200));
    const playing=Audio_.playing(tile.id).length; Audio_.stopTile(tile.id);
    const a=S.audios.find(x=>/Jingle MP2/.test(x.file)), blob=await IDB.get('blobs', a.blobKey);
    const mp3=await Mp3.encode(blob, '128');
    return [playing, mp3.size];
  });
  ok(r[0]===1, 'la cortinilla BWF con MPEG suena al tocarla');
  ok(r[1]>5000, 'el MP2 se puede convertir a MP3 ('+r[1]+' bytes)');
  // a broken file: a clear failure, not a frozen app
  const bad=await page.evaluate(async()=>{ try{ const u=new Uint8Array(4000); u.set([0xFF,0xFD,0x94,0x00]); await Codecs.decode(u.buffer, new OfflineAudioContext(1,1,44100)); return 'decodificado'; }catch(e){ return 'error: '+e.message; } });
  ok(/^error/.test(bad), 'un MP2 roto da un error ('+bad+')');
  // a file nobody can decode says so when touched (not «no audio loaded»)
  const msg=await page.evaluate(async()=>{
    const f=new File([new Uint8Array(30000).map((_,i)=>(i*7919)%251)], 'Raro.mp3', { type:'audio/mpeg' });
    await addFiles(PV()[0], [f]); await new Promise(r=>setTimeout(r,300));
    const a=S.audios.find(x=>x.file==='Raro.mp3'), tile=PV()[0].tiles.map(x=>findTile(x.id).t).find(x=>x.blobKey===a.blobKey);
    fireTile(tile); await new Promise(r=>setTimeout(r,1200));
    return [...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / ');
  });
  ok(/formato de audio que Jinglera no puede reproducir/.test(msg), 'un archivo que nadie decodifica lo dice al tocarlo («'+msg.slice(-120)+'»)');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
