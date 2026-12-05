// 0.31.1: update notices while the app is open
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
let swExtra='';
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html';
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
    let body=fs.readFileSync(ROOT+p); if(p==='/sw.js') body=Buffer.concat([body, Buffer.from(swExtra)]); r.end(body); }catch(e){ r.statusCode=404; r.end(); } }).listen(8797);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, locale:'es-ES' });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8797/'); await page.waitForTimeout(800); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.reload(); await page.waitForTimeout(1500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  // another notice is on screen (as with «Connect»): the update notice must still show
  await page.evaluate(()=>UI.banner('Otro aviso fijo', []));
  swExtra='\n// v-next';
  await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
  await page.waitForFunction(()=>document.querySelector('.top .brand.upd'), null, {timeout:15000}).catch(()=>{});
  const t=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  ok(/Hay una versión nueva/.test(t) && await page.$('.top .brand.upd'), 'con la app abierta (y otro aviso en pantalla): aviso «'+t+'» y punto en el logo');
  await page.screenshot({path:SP+'v311-aviso.png', clip:{x:0,y:0,width:1280,height:120}});
  await page.click('.top .brand'); const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  ok(m[0]==='✦ Actualizar a la versión nueva', 'menú del logo: '+m.slice(0,2).join(' · '));
  await page.click('.menu button:has-text("Ayuda ›")'); const m2=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  const V=await page.evaluate(()=>APP_VERSION); ok(m2.includes('Versión '+V), 'Ayuda ›: '+m2.join(' · '));
  await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
  await page.evaluate(()=>{ DEV.lastVer='0.0.1'; persistDev(); });
  const nav=page.waitForNavigation({timeout:20000}).then(()=>true).catch(()=>false);
  await page.click('.toast button'); const re=await nav; await page.waitForTimeout(2500);
  const t2=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  ok(re && t2.includes('se ha actualizado a la versión '+V), 'pulsando «Actualizar»: se recarga y dice «'+t2+'»');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
