// 0.55: one-line edit bar in place of the top bar (undo/redo, overflow ⋮ on phones), tick boxes on tiles, «Fijar» only there,
// dropping tiles (or a Fonoteca audio) on «+» makes a new panel; phone top bar: show, status, pencil, ⋮ (undo inside), loop and unison by the time bar
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8854);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['ordenador',{ viewport:{width:1280,height:800} }],['móvil',devices['Pixel 7']]]){
    const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    await page.goto('http://localhost:8854/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'E.wav', D+'Flojo.wav', D+'Base.wav']);
    await page.waitForFunction(()=>S.pages[0].tiles.length===3); await page.waitForTimeout(800);
    await page.evaluate(()=>{ openShow().name='Mañanas'; render(); document.querySelectorAll('.toast').forEach(x=>x.remove()); });
    const vis=sel=>page.evaluate(s=>{ const e=document.querySelector(s); return !!e && getComputedStyle(e).display!=='none' && e.getBoundingClientRect().width>0; }, sel);

    // normal mode bars
    ok(await page.evaluate(()=>document.querySelector('#loopbtn').closest('#tport') && document.querySelector('#unibtn').closest('#tport')), label+': Bucle y Al unísono están junto a la barra de tiempo');
    if(label==='móvil'){
      const r=await page.evaluate(()=>({ bt:getComputedStyle(document.querySelector('.top .brand .bt')).display!=='none' && document.querySelector('.top .brand .bt').textContent, undo:getComputedStyle(document.querySelector('#undobtn')).display, pn:getComputedStyle(document.querySelector('.top .pnw')).display, vol:!!document.querySelector('.vol').closest('#tport'), add:getComputedStyle(document.querySelector('#addbtn')).display }));
      ok(r.bt==='Mañanas' && r.undo==='none' && r.pn==='none' && r.add==='none' && r.vol, 'móvil: arriba se lee el show junto al logo; deshacer, el nombre del panel y Añadir salen de la barra; el altavoz va con la barra de tiempo');
      await page.evaluate(()=>{ renamePage(PV()[0], 'Cortinillas'); }); await page.tap('#morebtn'); await page.waitForTimeout(200);
      const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
      ok(m.some(x=>/^Deshacer: /.test(x)) && m.some(x=>/Rehacer|Nada que rehacer/.test(x)) && m.includes('Ajustes'), 'móvil: ⋮ tiene Deshacer y Rehacer: '+m.join(' · '));
      await page.click('.menu button:has-text("Deshacer")'); await page.waitForTimeout(200);
      ok(await page.evaluate(()=>PV()[0].name!=='Cortinillas'), 'móvil: Deshacer desde ⋮ funciona');
    }

    // edit mode
    const topH=await page.evaluate(()=>document.querySelector('.top').getBoundingClientRect().height);
    await page.click('#editbtn'); await page.waitForTimeout(300);
    const eb=await page.evaluate(()=>{ const e=document.querySelector('#editbar'), r=e.getBoundingClientRect(); return { h:r.height, top:getComputedStyle(document.querySelector('.top')).display, one:e.scrollHeight<=e.clientHeight+1 }; });
    ok(eb.top==='none' && eb.h<=40 && eb.one, label+': la barra de edición ocupa el sitio de la de arriba, en una línea ('+Math.round(eb.h)+' px; la de arriba medía '+Math.round(topH)+')');
    const ids=await page.evaluate(()=>PV()[0].tiles.map(t=>t.id));
    const box=await page.evaluate(id=>getComputedStyle(document.querySelector(`.tile[data-id="${id}"]`),'::after').content, ids[0]);
    await page.click(`.tile[data-id="${ids[0]}"]`); await page.click(`.tile[data-id="${ids[1]}"]`); await page.waitForTimeout(200);
    const box2=await page.evaluate(id=>getComputedStyle(document.querySelector(`.tile[data-id="${id}"]`),'::after').content, ids[0]);
    ok(box==='""' && /✓/.test(box2), label+': cada casilla tiene una casilla de marcar; las marcadas salen con ✓');
    await page.screenshot({path:SP+'v55-edicion-'+label+'.png'});
    if(label==='móvil'){
      ok(await vis('#eb-more') && !(await vis('#eb-all')), 'móvil: lo que no cabe en la barra pasa a su ⋮');
      await page.tap('#eb-more'); await page.waitForTimeout(200); const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
      ok(m.includes('Fijar') && m.includes('Todas'), 'móvil: ⋮ de la barra de edición: '+m.join(' · '));
      await page.click('.menu button:has-text("Fijar")'); await page.waitForTimeout(200);
    } else { ok(!(await vis('#eb-more')) && await vis('#eb-lib') && await vis('#eb-undo'), 'ordenador: todo cabe en la barra (con Fonoteca y Deshacer)'); await page.click('#eb-pin'); await page.waitForTimeout(200); }
    ok(await page.evaluate(ids=>ids.slice(0,2).every(id=>findTile(id).t.pinned), ids), label+': «Fijar» fija las marcadas');
    ok(await page.evaluate(()=>!document.querySelector('#eb-undo').disabled), label+': Deshacer de la barra de edición se activa tras un cambio');
    await page.evaluate(id=>tileSheet(id), ids[2]); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>!document.querySelector('#te-pin')), label+': las opciones de la casilla ya no tienen «Fijar»');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));

    // drag the two marked tiles onto «+»
    const c=async sel=>{ const r=await page.locator(sel).boundingBox(); return [r.x+r.width/2, r.y+r.height/2]; };
    let cdp=label==='móvil' ? await ctx.newCDPSession(page) : null;
    const down=async(x,y)=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}); else { await page.mouse.move(x,y); await page.mouse.down(); } };
    const mv=async(x0,y0,x,y,n=12)=>{ for(let i=1;i<=n;i++){ const px=x0+(x-x0)*i/n, py=y0+(y-y0)*i/n; if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px,y:py}]}); else await page.mouse.move(px,py); await page.waitForTimeout(16); } };
    const up=async()=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); else await page.mouse.up(); };
    await page.evaluate(()=>{ document.querySelector('#tabs').scrollLeft=1e4; });
    let [x,y]=await c(`.tile[data-id="${ids[0]}"]`), [tx,ty]=await c('#tabs .tab.add');
    const np0=await page.evaluate(()=>PV().length);
    await down(x,y); await mv(x,y,x+14,y,2); await page.waitForTimeout(120); await mv(x+14,y,tx,ty); await page.waitForTimeout(120);
    const hot=await page.evaluate(()=>document.querySelector('#tabs .tab.add').classList.contains('droptab'));
    await up(); await page.waitForTimeout(500);
    const r=await page.evaluate(ids=>({ n:PV().length, cur, on:ids.slice(0,2).map(id=>{ const f=findTile(id); return f && PV().indexOf(f.p); }), t:[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ') }), ids);
    ok(hot && r.n===np0+1 && r.cur===r.n-1 && r.on.every(i=>i===r.n-1) && /creado con 2 audio/.test(r.t), label+': soltar las marcadas en «+» crea un panel con ellas y lo abre ('+JSON.stringify(r.on)+', '+r.t.slice(0,50)+')');
    await page.evaluate(()=>undo()); await page.waitForTimeout(300);
    ok(await page.evaluate(np0=>PV().length===np0, np0), label+': un solo Deshacer lo devuelve todo');
    await page.evaluate(()=>setEditMode(false));
    // a Fonoteca audio dropped on «+»
    await page.evaluate(()=>{ dropLibAudio(S.audios[0].id, document.querySelector('#tabs .tab.add')); }); await page.waitForTimeout(400);
    ok(await page.evaluate(np0=>PV().length===np0+1 && PV()[PV().length-1].tiles.length===1, np0), label+': un audio de la Fonoteca soltado en «+» crea un panel con él');
    await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
