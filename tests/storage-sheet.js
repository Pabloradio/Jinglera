// 0.47-0.48: the status chip's window is «Almacenamiento y sesión»: no «Añadir», the full copy (.zip) lives in the Fonoteca, not in the logo menu
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8830);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8830/'); await page.waitForTimeout(800); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.waitForTimeout(300); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  ok(/Almacenamiento y sesión/.test(await page.getAttribute('#st','title')), 'el indicador se llama «Almacenamiento y sesión»');
  await page.click('#st'); await page.waitForSelector('.sheet .sh-h h2');
  const h=await page.textContent('.sheet .sh-h h2'), groups=await page.$$eval('.sheet .grp h3', e=>e.map(x=>x.textContent));
  await page.screenshot({path:SP+'storage-sheet.png'});
  ok(h==='Almacenamiento y sesión', 'título de la ventana: '+h);
  ok(groups.join('|')==='Dónde se guardan' && !(await page.$('#dd-add')) && !(await page.$('#dd-zip')) && !(await page.$('#dd-bk')) && !(await page.$('#dd-sync')) && !(await page.$('.sheet details')), 'solo dónde se guarda y la sesión (sin añadir, descarga, historial ni «Si algo no cuadra»): '+groups.join(' · '));
  await page.click('#dd-x'); await page.waitForTimeout(200);
  await page.click('.top .brand'); const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
  ok(!m.some(x=>/Tus jingles|Almacenamiento/.test(x)), 'el menú del logo ya no la tiene: '+m.join(' · '));
  await page.keyboard.press('Escape');
  // 0.48: the version history is «Historial de tus shows», in Settings → Datos and in Undo's long-press menu
  await page.evaluate(()=>settingsSheet('data')); await page.waitForSelector('#s-bk');
  const sb=await page.$eval('#s-bk', e=>e.closest('.row').querySelector('.lb').firstChild.textContent);
  ok(sb==='Historial de tus shows' && await page.textContent('#s-bk')==='Ver historial…', 'Ajustes → Datos: «'+sb+'»');
  await page.click('#s-bk'); await page.waitForSelector('.sheet .sh-h h2:has-text("Historial de tus shows")'); await page.click('#bk-x'); await page.waitForTimeout(200);
  await page.click('#libbtn'); await page.waitForSelector('#lib-menu'); await page.click('#lib-menu');
  const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}), page.click('.menu button:has-text("Descargar una copia de todo")')]);
  ok(/\.zip$/.test(dl.suggestedFilename()), 'el menú ⋮ de la Fonoteca descarga la copia completa: '+dl.suggestedFilename());
  // 0.62.1: on a phone, the buttons of «Almacenamiento y sesión» wrap into rows at their own width (Google Drive has four)
  { const pc=await b.newContext({ viewport:{width:412,height:915}, isMobile:true, hasTouch:true, serviceWorkers:'block', locale:'es-ES' }); const pp=await pc.newPage(); pp.on('pageerror', e=>errs.push(e.message));
    await pp.goto(page.url()); await pp.waitForTimeout(500); if(await pp.$('#md-local')){ await pp.click('#md-local'); await pp.waitForTimeout(200); } if(await pp.$('#ws-x')){ await pp.click('#ws-x'); await pp.waitForTimeout(300); }
    await pp.tap('#st'); await pp.waitForSelector('#dd-src');
    const r=await pp.evaluate(()=>{ let a=document.querySelector('#dd-acts'); if(!a){ const row=document.createElement('div'); row.className='row'; row.innerHTML='<span class="lb"></span><div class="ctl" id="dd-acts"></div>'; document.querySelector('#dd-src').closest('.row').before(row); a=row.querySelector('#dd-acts'); }
      a.innerHTML=''; for(const t of ['Ver la carpeta en Drive ↗','Cambiar de ubicación…','Cerrar sesión','Cerrar sesión en todos los dispositivos']){ const x=document.createElement('button'); x.className='btn'; x.textContent=t; a.appendChild(x); }
      const sheet=a.closest('.sheet').getBoundingClientRect(); return [...a.children].map(x=>{ const q=x.getBoundingClientRect(); return [Math.round(q.height), q.right<=sheet.right+1]; }); });
    ok(r.every(([h,inside])=>h<=48 && inside), 'móvil: los botones de «Almacenamiento y sesión» van en filas, sin partir palabras ni salirse ('+r.map(x=>x[0]).join(',')+' px)');
    await pp.screenshot({path:SP+'v62-almacenamiento-movil.png'}); await pc.close(); }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
