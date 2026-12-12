// 0.30.2: logo menu with submenus; «Check for updates»
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const next=require('./lib/nextver.js')(ROOT);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html';
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
    const alt=next.body(p); r.end(alt!=null ? alt : fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8795);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, locale:'es-ES' });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8795/'); await page.waitForTimeout(800); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.reload(); await page.waitForTimeout(1500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  await page.evaluate(()=>{ for(const n of ['Tarde','Noche']){ const x=newShow(n); S.shows.push(x); rememberShow(x.id); } render(); });
  // 0.54: the show name opens the show's own options first, then the other shows; settings and help are in the ⋮ menu
  await page.click('.top .brand'); const m1=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  await page.screenshot({path:SP+'v54-menu-show.png'});
  ok(m1[0]==='Cambiar el nombre del show…' && m1.includes('Guardar como…') && m1.includes('Enviar este show…') && m1.includes('Eliminar este show…') && m1.indexOf('Noche')>m1.indexOf('Eliminar este show…') && m1.includes('Tarde') && !m1.includes('Recientes ›') && m1.includes('Abrir un show…') && m1.includes('Nuevo show…') && !m1.includes('Ajustes') && !m1.includes('Ayuda ›'), 'menú del show: primero lo del show abierto, luego los recientes y los demás shows, sin Ajustes ni Ayuda: '+m1.join(' · '));
  // 0.59.1: «Abrir un show desde un archivo…» is at the top of the «Abrir un show…» window, not in the menu
  ok(!m1.some(x=>/desde un archivo/.test(x)), 'el menú ya no lleva «Abrir un show desde un archivo…»');
  await page.click('.menu button:has-text("Abrir un show…")'); await page.waitForSelector('.scrim h2:has-text("Shows")');
  const first=await page.$eval('.scrim .sh-b > *', e=>e.id+':'+e.textContent);
  ok(/^ss-imp:Abrir un show desde un archivo…/.test(first), 'arriba de la ventana «Shows»: '+first.slice(0,60));
  await page.screenshot({path:SP+'v591-abrir.png'});
  await page.evaluate(()=>{ window.__pick=0; window.pickCopyFile=async()=>{ window.__pick++; return null; }; });
  await page.click('#ss-imp'); await page.waitForTimeout(200); ok(await page.evaluate(()=>window.__pick)===1, 'abre el selector de archivos');
  await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  await page.keyboard.press('Escape');
  await page.click('#morebtn'); const m2=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  await page.screenshot({path:SP+'v54-menu-app.png'});
  ok(m2.includes('Ajustes') && m2.includes('Ayuda ›') && !m2.some(x=>/show/i.test(x)), 'menú ⋮: Ajustes y Ayuda: '+m2.join(' · '));
  await page.click('.menu button:has-text("Ayuda ›")'); await page.click('.menu button:has-text("Comprobar actualizaciones")');
  await page.waitForSelector('.toast', {timeout:15000}); const t1=await page.textContent('.toast');
  ok(t1.includes('última versión ('+(await page.evaluate(()=>APP_VERSION))+')'), 'sin versión nueva: «'+t1.trim()+'»');
  next.on=true; await page.evaluate(()=>document.querySelectorAll('.toast').forEach(x=>x.remove()));
  await page.evaluate(()=>checkUpdates());
  await page.waitForFunction(()=>/Hay una versión nueva/.test([...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' ')), null, {timeout:30000}).catch(()=>{});
  const t2=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  ok(t2.includes('Hay una versión nueva de Jinglera ('+next.N+')') && await page.evaluate(()=>APP_VERSION)===next.V, 'con versión nueva: la ofrece sin instalarla: «'+t2+'»');
  const nav=page.waitForNavigation({timeout:20000}).then(()=>true).catch(()=>false);
  await page.click('.toast:has-text("('+next.N+')") button.tact'); const reloaded=await nav; await page.waitForTimeout(1500);
  ok(reloaded && await page.evaluate(()=>APP_VERSION)===next.N, 'pulsando «Actualizar» se instala y la app se vuelve a cargar en la '+next.N);
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
