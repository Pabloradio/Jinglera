// 0.52: the back button (Android, browser) goes back inside the app one step at a time and asks before leaving it
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), D=path.join(__dirname,'fixtures')+'/';
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type', p.endsWith('.js')?'text/javascript':'text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8788);
  const b=await chromium.launch(); const errs=[];
  for(const dev of [{ name:'móvil', o:{ viewport:{width:390,height:800}, hasTouch:true, isMobile:true } }, { name:'ordenador', o:{ viewport:{width:1280,height:800} } }]){
    const ctx=await b.newContext({ ...dev.o, serviceWorkers:'block', locale:'es-ES' });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    const tap=sel=>dev.o.hasTouch ? page.tap(sel) : page.click(sel);
    const back=async()=>{ await page.goBack({timeout:3000}).catch(()=>{}); await page.waitForTimeout(400); };
    const open=()=>page.evaluate(()=>({ menu:!!document.querySelector('.menu'), sheet:!!document.querySelector('.scrim'), dock:!!document.getElementById('libdock'), edit:arranging, marked:EditSel.ids().length, url:location.href }));
    await page.goto('about:blank'); await page.goto('http://localhost:8788/'); await page.waitForTimeout(800); await tap('#md-local'); await page.waitForTimeout(200); await tap('#ws-x');
    await page.waitForTimeout(300);
    await page.evaluate(async()=>{ const fs=[]; for(const n of ['E.wav','Flojo.wav']) fs.push(new File([await (await fetch('/tests/fixtures/'+n)).blob()], n, { type:'audio/wav' })); await addFiles(PV()[0], fs); });
    await page.waitForTimeout(1500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
    // logo menu → Settings: back closes the window, then the menu if still open
    await tap('.top .brand'); await page.waitForTimeout(300);
    ok((await open()).menu, dev.name+': menú del logo abierto (nivel '+await page.evaluate(()=>Back.level)+')');
    await back(); let s=await open();
    ok(!s.menu && /localhost/.test(s.url), dev.name+': Atrás cierra el menú y sigue en la app');
    await tap('.top .brand'); await page.waitForTimeout(300); await tap('.menu button:has-text("Ajustes")'); await page.waitForTimeout(500);
    ok((await open()).sheet, dev.name+': Ajustes abiertos');
    await back(); s=await open(); ok(!s.sheet && !s.menu && /localhost/.test(s.url), dev.name+': Atrás cierra Ajustes');
    // a confirmation window over a menu: one press closes only the top one
    await tap('.top .brand'); await page.waitForTimeout(300);
    await page.evaluate(()=>{ window._ans='?'; confirmDlg('Prueba','¿Seguro?','Sí','No').then(x=>window._ans=x); });
    await page.waitForTimeout(300); await back(); s=await open();
    ok(!s.sheet && s.menu && await page.evaluate(()=>window._ans)===false, dev.name+': con una ventana sobre un menú, Atrás cierra solo la de arriba (y cuenta como «No»)');
    await back(); ok(!(await open()).menu, dev.name+': y otra vez Atrás cierra el menú');
    // Fonoteca
    await page.evaluate(()=>{ const b=document.getElementById('libbtn'); if(b) b.click(); else libraryOpen && libraryOpen(); }); await page.waitForTimeout(400);
    await tap('.top .brand').catch(()=>{}); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok((await open()).dock, dev.name+': Fonoteca abierta');
    await back(); ok(!(await open()).dock, dev.name+': Atrás cierra la Fonoteca');
    // edit mode with marked tiles: first the marks, then edit mode
    await page.evaluate(()=>{ setEditMode(true); const t=PV()[cur].tiles; if(t.length) EditSel.toggle(t[0].id); });
    const hadTile=await page.evaluate(()=>EditSel.ids().length>0);
    await tap('.top .brand'); await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove())); await page.waitForTimeout(200);
    ok(hadTile, dev.name+': una casilla marcada en modo edición');
    if(hadTile){ await back(); s=await open(); ok(s.edit && !s.marked, dev.name+': en modo edición, Atrás primero desmarca las casillas'); }
    await back(); s=await open(); ok(!s.edit && /localhost/.test(s.url), dev.name+': y después sale del modo edición');
    // nothing open: the first press warns, the second leaves
    await tap('.top .brand'); await page.waitForTimeout(200); await back();   // closes that menu (and re-arms with the tap)
    await back(); s=await open();
    const t=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
    ok(/localhost/.test(s.url) && /Pulsa Atrás otra vez para salir/.test(t), dev.name+': sin nada abierto, Atrás avisa y no sale: «'+t+'»');
    await back(); const u=page.url();
    ok(!/localhost/.test(u), dev.name+': la segunda vez sale de la app ('+u+')');
    await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
