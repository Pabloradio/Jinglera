// 0.32.1: install offered only when possible; its tap is not taken by full screen; recent shows always there and shared by account
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8803);
  const b=await chromium.launch(); const errs=[];
  // --- install
  let ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' });
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; window.__fs=0; window.__prompt=[]; Element.prototype.requestFullscreen=function(){ window.__fs++; return Promise.resolve(); };
    setTimeout(()=>{ const e=new Event('beforeinstallprompt'); e.prompt=()=>{ window.__prompt.push(navigator.userActivation.isActive); }; e.userChoice=Promise.resolve({outcome:'accepted'}); window.dispatchEvent(e); }, 1200); });
  let page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8803/'); await page.waitForTimeout(400);
  const before=await page.$$eval('.inst-slot button', e=>e.length); await page.waitForTimeout(1200);
  const after=await page.$$eval('.inst-slot button', e=>e.length);
  ok(before===0 && after===1, 'sin aviso del navegador no se ofrece; aparece en cuanto el navegador permite instalar ('+before+' → '+after+')');
  await page.click('.inst-slot button'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>window.__fs)===0 && (await page.evaluate(()=>window.__prompt)).join()==='true', 'primer toque en «Instalar»: sale la confirmación del navegador a la primera (sin pantalla completa): '+JSON.stringify(await page.evaluate(()=>[window.__fs, window.__prompt])));
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled'))); await page.waitForTimeout(100);
  await page.reload(); await page.waitForTimeout(2000);
  ok(await page.$$eval('.inst-slot button', e=>e.length)===0, 'después de instalarla, ya no se ofrece (aunque el navegador vuelva a avisar)');
  await ctx.close();
  // --- recent shows across devices
  const dev=async name=>{ const c=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(c);
    await c.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const p=await c.newPage(); p.on('pageerror', e=>errs.push(name+': '+e.message)); await p.goto('http://localhost:8803/'); await p.waitForTimeout(400);
    await p.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
    await p.waitForTimeout(500); await p.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove())); return p; };
  const A=await dev('A');
  await A.click('.top .brand'); await A.click('.menu button:has-text("Recientes")'); const m0=await A.$$eval('.menu button', e=>e.map(x=>x.textContent));
  ok(m0.includes('Todavía no hay shows recientes'), 'sin recientes, el submenú está igualmente: '+m0.join(' · '));
  await A.keyboard.press('Escape'); await A.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
  await A.evaluate(async()=>{ openShow().name='Mañana'; for(const n of ['Tarde','Noche']){ const x=newShow(n); S.shows.push(x); } touch(); await saveRemote();
    for(const n of ['Tarde','Noche','Mañana']){ const x=S.shows.find(s=>s.name===n); x.openedAt=0; openShowById(x.id, true); await new Promise(r=>setTimeout(r,20)); } await saveRemote(); });
  await A.waitForTimeout(600);
  const B=await dev('B');
  const st=await B.evaluate(()=>[openShow()&&openShow().name, recentShowList().map(x=>x.name).join(',')]);
  ok(st[0]==='Mañana' && st[1]==='Noche,Tarde', 'dispositivo nuevo con la misma cuenta: abre el último show usado («'+st[0]+'») y sus recientes son '+st[1]);
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
