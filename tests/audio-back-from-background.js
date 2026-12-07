// 0.41.1: back from another app (iPhone), the audio context can be «interrupted», refuse resume() or say «running» with its
// clock stopped: the first touch builds a new one and the jingle sounds. A healthy context is kept, and what plays goes on.
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8831);
  const b=await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] }); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' });
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker;
    // lets the test say whether the page is in the background
    window.__vis='visible'; Object.defineProperty(document, 'visibilityState', { get:()=>window.__vis, configurable:true });
    window.__show=v=>{ window.__vis=v?'visible':'hidden'; document.dispatchEvent(new Event('visibilitychange')); }; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8831/'); await page.waitForTimeout(700);
  await page.click('#md-local'); await page.waitForTimeout(300); await page.click('#ws-x');
  await page.evaluate(()=>{ set().detectAcapella=false; set().fullscreen=false; set().others='mix'; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length>=1); await page.waitForTimeout(800);
  const tile=page.locator('.page[data-pi="0"] .tile').first();
  const sounding=()=>page.evaluate(async()=>{ const v=Audio_.current(); if(!v) return { v:false }; const a=Audio_.posOf(v); await new Promise(r=>setTimeout(r,300)); return { v:true, state:Audio_.ctx.state, moved:Audio_.posOf(v)-a }; });

  await tile.click(); await page.waitForTimeout(400);
  let r=await sounding(); ok(r.v && r.state==='running' && r.moved>0.2, 'suena al principio (avanza '+(r.moved||0).toFixed(2)+' s)');
  await page.evaluate(()=>Audio_.stopAll(0)); await page.waitForTimeout(300);

  // 1. back from another app with the context «interrupted» and resume() that never answers (iOS)
  await page.evaluate(async()=>{ window.__c1=Audio_.ctx; window.__show(false); await Audio_.ctx.suspend(); Audio_.ctx.resume=()=>new Promise(()=>{}); window.__show(true); });
  await tile.click(); await page.waitForTimeout(400);
  r=await sounding(); const n1=await page.evaluate(()=>Audio_.ctx!==window.__c1);
  ok(n1 && r.v && r.state==='running' && r.moved>0.2, 'contexto interrumpido: el primer toque crea uno nuevo y el jingle suena y avanza');
  ok(await page.evaluate(()=>Audio_.buffers.size>0), 'el audio ya decodificado se conserva (no se vuelve a decodificar)');
  await page.evaluate(()=>Audio_.stopAll(0)); await page.waitForTimeout(300);

  // 2. «running» but its clock stopped
  await page.evaluate(()=>{ const c=Audio_.ctx; window.__c2=c; window.__show(false); const t=c.currentTime; Object.defineProperty(c, 'currentTime', { get:()=>t }); window.__show(true); });
  await page.waitForTimeout(800);
  await tile.click(); await page.waitForTimeout(400);
  r=await sounding(); const n2=await page.evaluate(()=>Audio_.ctx!==window.__c2);
  ok(n2 && r.v && r.moved>0.2, 'contexto «running» con el reloj parado: se crea uno nuevo y suena');
  await page.evaluate(()=>Audio_.stopAll(0)); await page.waitForTimeout(300);

  // 3. healthy return: same context, what plays carries on when another tile is touched
  await tile.click(); await page.waitForTimeout(300);
  await page.evaluate(()=>{ window.__c3=Audio_.ctx; window.__v3=Audio_.current(); window.__show(false); window.__show(true); });
  await page.waitForTimeout(800);
  await page.mouse.click(5, 790); await page.evaluate(()=>Audio_.unlock()); await page.waitForTimeout(200);
  const k=await page.evaluate(()=>({ same:Audio_.ctx===window.__c3, alive:Audio_.state().includes(window.__v3) }));
  ok(k.same && k.alive, 'vuelta normal: se mantiene el mismo contexto y lo que sonaba sigue sonando');
  // 4. touching right after coming back while something sounds: not cut
  await page.evaluate(()=>{ window.__show(false); window.__show(true); Audio_.unlock(); });
  ok(await page.evaluate(()=>Audio_.ctx===window.__c3 && Audio_.state().includes(window.__v3)), 'un toque nada más volver no corta lo que está sonando');
  await page.evaluate(()=>Audio_.stopAll(0));
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
