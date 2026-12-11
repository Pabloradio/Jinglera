// 0.31.1, 0.51: update notices while the app is open; updates are optional (nothing changes until «Actualizar»)
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const next=require('./lib/nextver.js')(ROOT), V=next.V, N=next.N;
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html';
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
    const alt=next.body(p); r.end(alt!=null ? alt : fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8797);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, locale:'es-ES' });
  let page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  const ver=()=>page.evaluate(()=>APP_VERSION);
  const toasts=()=>page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  await page.goto('http://localhost:8797/'); await page.waitForTimeout(800); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.waitForFunction(()=>navigator.serviceWorker.controller || navigator.serviceWorker.getRegistration().then(r=>r&&r.active), null, {timeout:20000});
  await page.reload(); await page.waitForTimeout(1500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  // another notice is on screen (as with «Connect»): the update notice must still show
  await page.evaluate(()=>UI.banner('Otro aviso fijo', []));
  next.on=true;
  await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
  await page.waitForFunction(()=>document.querySelector('.top .brand.upd'), null, {timeout:20000}).catch(()=>{});
  const t=await toasts();
  ok(/Hay una versión nueva/.test(t) && await page.$('.top .brand.upd') && await ver()===V, 'con la app abierta (y otro aviso en pantalla): aviso «'+t+'», punto en el logo, y sigue en la '+V);
  await page.screenshot({path:SP+'v311-aviso.png', clip:{x:0,y:0,width:1280,height:120}});
  // closing and opening the app does not install it: the user decides
  await page.close(); page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8797/'); await page.waitForTimeout(2500);
  ok(await ver()===V && await page.$('.top .brand.upd') && /Hay una versión nueva/.test(await toasts()), 'al cerrar y volver a abrir sigue en la '+V+' y vuelve a avisar ('+await ver()+')');
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
  ok(await ver()===V, 'tampoco se instala sola al pasar a segundo plano');
  await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  await page.click('.top .brand'); const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  ok(m[0]==='Actualizar a la versión nueva', 'menú del logo: '+m.slice(0,2).join(' · '));
  await page.click('.menu button:has-text("Ayuda ›")'); const m2=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  ok(m2.includes('Versión '+V), 'Ayuda ›: '+m2.join(' · '));
  await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
  // «Actualizar»: the new version opens
  const nav=page.waitForNavigation({timeout:20000}).then(()=>true).catch(()=>false);
  await page.click('.toast button.tact'); const re=await nav; await page.waitForTimeout(2500);
  const t2=await toasts();
  ok(re && await ver()===N && t2.includes('se ha actualizado a la versión '+N), 'pulsando «Actualizar»: se recarga en la '+N+' y dice «'+t2+'»');
  await page.reload(); await page.waitForTimeout(1500);
  const keys=await page.evaluate(()=>caches.keys());
  ok(await ver()===N && !keys.includes('jinglera-'+V), 'y se queda en la '+N+'; la copia de la '+V+' se borra ('+keys.join(',')+')');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
