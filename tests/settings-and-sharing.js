const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; if(q.method==='POST'){ r.statusCode=405; return r.end(); }
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8786);
  const b=await chromium.launch(); const errs=[];
  const mk=async(opt, init)=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, locale:'es-ES', ...opt }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; }); if(init) await ctx.addInitScript(init);
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); await page.goto('http://localhost:8786/'); await page.waitForTimeout(700);
    await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; }); return [ctx,page]; };
  const addLocal=async(page,files)=>{ const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles(files.map(f=>D+f)); await page.waitForFunction(n=>S.pages[0].tiles.length===n, files.length); };
  // ---------- settings
  let [ctx,page]=await mk({serviceWorkers:'block'});
  await page.click('#morebtn'); await page.click('.menu button:has-text("Ajustes")'); await page.waitForTimeout(300);
  const tabs=await page.$$eval('.stab', e=>e.map(x=>x.textContent)); ok(tabs.join('|')==='Sonido|Pantalla y paneles|Manejo|Datos|Ayuda', 'pestañas: '+tabs.join(' · '));
  const vis=await page.evaluate(()=>[...document.querySelectorAll('.ssec[data-sec=sound] .row')].filter(r=>r.checkVisibility()).map(r=>(r.querySelector('label,.lb')||{}).firstChild.textContent.trim()));
  ok(vis.length<=7, 'Sonido a la vista ('+vis.length+'): '+vis.join(' | '));
  ok(!(await page.$('#s-reset:visible')) && (await page.$$('.sh-f button')).length===1, 'pie: solo «Hecho»; «Restaurar» guardado en Datos → Más opciones');
  await page.screenshot({path:SP+'v28-ajustes.png'});
  await page.fill('#s-q','fundido'); await page.waitForTimeout(150);
  const hits=await page.evaluate(()=>[...document.querySelectorAll('#sbody .row')].filter(r=>r.offsetParent).length);
  ok(hits>=3 && await page.evaluate(()=>[...document.querySelectorAll('details.more')].some(d=>d.open)), 'buscar «fundido»: '+hits+' ajustes, aunque estén en «Más opciones»');
  await page.screenshot({path:SP+'v28-buscar.png'});
  await page.fill('#s-q',''); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>[...document.querySelectorAll('details.more')].every(d=>!d.open)), 'al borrar la búsqueda, «Más opciones» se pliega otra vez');
  await page.click('.stab[data-t=data]'); await page.waitForTimeout(700);
  await page.click('.ssec[data-sec=data] details.more summary'); await page.waitForTimeout(150);
  await page.evaluate(()=>{ set().rows=7; }); await page.click('#s-reset'); await page.waitForTimeout(150); await page.click('.scrim:last-of-type [data-a=yes]'); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>set().rows===DEFAULT_SETTINGS.rows), 'Restaurar los ajustes sigue funcionando');
  await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  await page.click('#morebtn'); await page.click('.menu button:has-text("Ajustes")'); await page.waitForTimeout(300);
  await page.selectOption('#s-others','mix'); await page.selectOption('#s-theme','dark'); await page.selectOption('#s-gapMode','fixed');
  ok(await page.evaluate(()=>set().others==='mix' && set().theme==='dark' && set().gapMode==='fixed'), 'los ajustes movidos se siguen guardando');
  // 0.54: each setting in one place; what the show and panel menus already do is not in Settings
  { const r=await page.evaluate(()=>{ const sec=k=>document.querySelector('.ssec[data-sec='+k+']'), h3=k=>[...sec(k).querySelectorAll('h3')].map(h=>h.textContent.trim());
      return { snd:h3('sound'), dsp:h3('display'), ctl:h3('controls'), trig:!!sec('controls').querySelector('#s-trigger'), esc:!!sec('controls').querySelector('#s-escStops'), crules:!!sec('display').querySelector('#s-crules'),
        gone:['#s-startFS','#s-pl','#s-sets','#s-autosaveDelayMs'].filter(q=>document.querySelector(q)), empty:!!sec('data').querySelector('#s-empty') && !!sec('data').querySelector('#s-emptyall'), uni:!!sec('help').querySelector('#s-uni') }; });
    const dup=a=>a.length!==new Set(a).size;
    ok(!dup(r.snd) && !dup(r.dsp) && !dup(r.ctl) && r.trig && r.esc && r.crules && !r.gone.length && r.empty && r.uni, 'Ajustes reordenados: sin grupos repetidos ('+r.snd.join(', ')+'); «Cuándo suena» y Esc en Manejo; colores en Pantalla y paneles; Vaciar en Datos; sin pantalla completa al empezar ni lista de paneles ('+r.gone.join(',')+')'); }
  await page.click('#s-ok'); await ctx.close();
  [ctx,page]=await mk({...devices['iPhone 13'], serviceWorkers:'block'}); await page.click('#morebtn'); await page.click('.menu button:has-text("Ajustes")'); await page.waitForTimeout(400); await page.screenshot({path:SP+'v28-ajustes-movil.png'}); await ctx.close();
  // ---------- share via the system sheet (mocked), with the tap expiring the first time
  [ctx,page]=await mk({serviceWorkers:'block'}, ()=>{ let n=0; window.__shared=[]; navigator.canShare=d=>!!(d&&d.files); navigator.share=async d=>{ n++; if(n===1){ const e=new Error('x'); e.name='NotAllowedError'; throw e; } window.__shared.push(d.files.map(f=>f.name+':'+f.size)); }; });
  await addLocal(page,['Base.wav','E.wav']);
  await page.evaluate(()=>{ openShow().name='La mañana'; });
  await page.evaluate(()=>shareSheet()); await page.waitForTimeout(200);
  const fbtn=await page.$$eval('.scrim .sh-f button', e=>e.map(x=>x.textContent));
  ok(fbtn.join('|')==='Cancelar|Guardar el archivo|Compartir…' && (await page.textContent('.scrim h2'))==='Compartir el show «La mañana»', 'ventana: '+fbtn.join(' · '));
  await page.screenshot({path:SP+'v28-compartir.png'});
  await page.click('#sp-send'); await page.waitForSelector('.scrim [data-a=yes]'); const t2=await page.textContent('.scrim h2');
  await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(300);
  const shared=await page.evaluate(()=>window.__shared);
  ok(t2==='El show está listo' && shared.length===1 && /^La mañana\.zip:\d+/.test(shared[0][0]), 'si el toque caduca: «El show está listo» → Compartir… → '+JSON.stringify(shared));
  await ctx.close();
  // ---------- no system share: save
  [ctx,page]=await mk({serviceWorkers:'block'});
  await addLocal(page,['Base.wav']); await page.evaluate(()=>shareSheet()); await page.waitForTimeout(200);
  const fb2=await page.$$eval('.scrim .sh-f button', e=>e.map(x=>x.textContent));
  const [dl]=await Promise.all([page.waitForEvent('download'), page.click('#sp-dl')]); await dl.saveAs(SP+'t50/compartido.zip');
  ok(fb2.join('|')==='Cancelar|Guardar el archivo' && dl.suggestedFilename()==='Mi show.zip', 'sin compartir del sistema: '+fb2.join(' · ')+' → '+dl.suggestedFilename());
  await ctx.close();
  // ---------- receive: service worker share target → app opens the show
  [ctx,page]=await mk({serviceWorkers:'allow'});
  await page.waitForTimeout(800); await page.reload(); await page.waitForTimeout(1200);
  const ctl=await page.evaluate(()=>!!navigator.serviceWorker.controller); ok(ctl, 'service worker activo');
  const red=await page.evaluate(async b64=>{ const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)); const fd=new FormData(); fd.append('file', new File([bin],'Tardes.zip',{type:'application/zip'})); const r=await fetch('./share-target',{method:'POST',body:fd,redirect:'manual'}); return [r.type, r.status]; }, fs.readFileSync(SP+'t50/compartido.zip').toString('base64'));
  const inCache=await page.evaluate(async()=>(await (await caches.open('jg-inbox')).keys()).length);
  ok(inCache===1, 'compartir → Jinglera (Android): el service worker guarda el archivo y redirige '+JSON.stringify(red));
  await page.goto('http://localhost:8786/?shared=1'); await page.waitForSelector('.scrim h2', {timeout:8000});
  const h=await page.textContent('.scrim h2');
  ok(/Abrir el show/.test(h) && !/shared/.test(page.url()), 'al abrirse, ofrece el show recibido: «'+h+'»');
  await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(800);
  ok(await page.evaluate(async()=>S.shows.length===1 && openShow().pages[0].tiles.length===1 && (await (await caches.open('jg-inbox')).keys()).length===0), 'show añadido y bandeja vacía');
  await ctx.close();
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
