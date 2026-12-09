// 0.30.1: show name next to the logo, Shows window names, Recent submenu, empty tile → Fonoteca, update guard
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8793);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['mac',{ viewport:{width:1280,height:800} }],['android',devices['Pixel 7']]]){
    const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    await page.goto('http://localhost:8793/'); await page.waitForTimeout(600);
    await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
    await page.waitForFunction(()=>S.pages[0].tiles.length===3);
    await page.evaluate(()=>{ openShow().name='La mañana de los viernes'; for(const n of ['Tarde','Noche','Fin de semana']){ const x=newShow(n); S.shows.push(x); rememberShow(x.id); } touch(); render(); });
    const bt=await page.textContent('.top .brand .bt'), chip=await page.textContent('#st');
    ok(bt==='La mañana de los viernes' && !chip.includes('«'), label+': junto al logo, el show abierto «'+bt+'»; el indicador ya no lo repite: «'+chip+'»');
    await page.screenshot({path:SP+'v301-barra-'+label+'.png', clip:{x:0,y:0,width:page.viewportSize().width,height:70}});
    // Shows window
    await page.evaluate(()=>showsSheet()); await page.waitForTimeout(200);
    const names=await page.$$eval('#ss-l .pl-row .t', e=>e.map(x=>[x.textContent, x.getBoundingClientRect().width]));
    ok(names.length===4 && names.every(n=>n[1]>60), label+': ventana Shows con los nombres visibles '+JSON.stringify(names.map(n=>n[0]+' ('+Math.round(n[1])+'px)')));
    await page.screenshot({path:SP+'v301-shows-'+label+'.png'}); await page.click('#ss-ok');
    // Recent submenu
    await page.click('.top .brand'); const want=await page.evaluate(()=>recentShowList(15).map(x=>x.name));
    const m1=await page.$$eval('.menu button.recent', e=>e.map(x=>x.textContent)); let m2=[];
    if(await page.$('.menu button:has-text("Recientes")')){ await page.click('.menu button:has-text("Recientes")'); m2=await page.$$eval('.menu button', e=>e.map(x=>x.textContent)).then(a=>a.slice(1)); }
    ok(want.length>=3 && [...m1, ...m2].join('|')===want.join('|') && m1.length<=5, label+': recientes a la vista ('+m1.join(', ')+') y el resto en «Recientes ›» ('+m2.join(', ')+')');
    await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
    // empty tile → Fonoteca
    await page.evaluate(()=>{ const x=S.shows.find(s=>s.name==='Tarde'); openShowById(x.id, true); render(); }); await page.waitForTimeout(200);
    await page.locator('.page[data-pi="0"] .tile').nth(4).click(); await page.waitForTimeout(250);
    const tm=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
    await page.click('.menu button:has-text("Fonoteca")'); await page.waitForTimeout(200);
    await page.fill('#pf-q','e'); await page.waitForTimeout(100);
    await page.locator('#pf-l input').first().check(); await page.locator('#pf-l input').nth(1).check();
    await page.screenshot({path:SP+'v301-fonoteca-'+label+'.png'});
    await page.click('#pf-ok'); await page.waitForTimeout(200);
    const tiles=await page.evaluate(()=>PV()[0].tiles.map(t=>t.pos+':'+t.A.name).join(', '));
    ok(tm[0]==='Añadir desde la Fonoteca…' && /^4:/.test(tiles) && tiles.split(',').length===2, label+': casilla vacía → «Añadir desde la Fonoteca…» ('+tm.join(' · ')+') → '+tiles);
    await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
