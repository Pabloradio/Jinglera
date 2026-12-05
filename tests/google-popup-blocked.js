// 0.29.2: blocked Google sign-in window
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8790);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ ...devices['Pixel 7'], serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
  // GIS: the first window is blocked by the browser, the second opens and gives a token
  await ctx.route('https://accounts.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:`window.google=window.google||{}; window.__opens=[];
    google.accounts={oauth2:{revoke(){}, initTokenClient(cfg){ const tc={ callback:cfg.callback, requestAccessToken(){ window.__opens.push(navigator.userActivation.isActive);
      if(window.__opens.length===1) setTimeout(()=>tc.error_callback({type:'popup_failed_to_open'}),20); else setTimeout(()=>tc.callback({access_token:'T2',expires_in:3600}),20); } }; return tc; }}};` }));
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8790/'); await page.waitForTimeout(600);
  await page.evaluate(()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); });
  await page.evaluate(()=>GD.prepare());
  // a call without a tap (Google took long to load): asks for one more tap instead of opening a blocked window
  await page.evaluate(()=>{ const real=navigator.userActivation; window.__fake=false; Object.defineProperty(navigator,'userActivation',{configurable:true,get:()=>window.__fake===false?{isActive:false,hasBeenActive:true}:real}); window.__r=GD.signIn().then(()=>'ok',e=>'err:'+e.message); });
  await page.waitForSelector('.scrim h2', {timeout:15000}); const h1=await page.textContent('.scrim h2');
  console.log('DBG', h1, await page.evaluate(()=>[window.__opens, window.__act, navigator.userActivation.isActive, document.querySelectorAll('.scrim').length]));
  ok(h1==='Conectar con Google' && await page.evaluate(()=>window.__opens.length===0), 'sin el toque reciente: pide «Continuar» antes de abrir la ventana');
  await page.evaluate(()=>{ window.__fake=true; }); await page.click('.scrim [data-a=yes]');
  await page.waitForSelector('.scrim h2:has-text("bloqueado")'); const txt=await page.textContent('.scrim .note');
  await page.screenshot({path:SP+'v292-bloqueada.png'});
  ok(/Mostrar siempre/.test(txt) && /Ventanas emergentes y redirecciones/.test(txt), 'ventana bloqueada: explica cómo permitirla en Android → «'+txt.slice(0,90)+'…»');
  await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(300);
  const r=await page.evaluate(()=>window.__r); const opens=await page.evaluate(()=>window.__opens);
  ok(r==='ok' && opens.length===2 && opens.every(x=>x) && await page.evaluate(()=>GD.signedIn), '«Reintentar» abre la ventana con un toque nuevo y conecta: '+r+' '+JSON.stringify(opens));
  // cancel: no extra error toast
  await page.evaluate(()=>{ GD.expire(); window.__opens.length=0; window.__r=GD.signIn().then(()=>'ok',e=>'err:'+e.message+':'+!!e.quiet); });
  await page.waitForSelector('.scrim h2:has-text("bloqueado")'); await page.click('.scrim [data-a=no]'); await page.waitForTimeout(300);
  ok(/quiet|true$/.test(await page.evaluate(()=>window.__r)), 'cancelar: '+await page.evaluate(()=>window.__r));
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
