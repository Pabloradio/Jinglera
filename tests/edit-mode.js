// 0.48: edit mode (off by default): long press / right click open the tile's options, nothing moves, no grid handle;
// on: long press moves and the corner handle shows. Fonoteca and «Añadir» buttons by the logo; recent shows in the logo menu; «Eliminar este show…»
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8824);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['ratón',{ viewport:{width:1280,height:800} }],['dedo',devices['Pixel 7']]]){
  const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8824/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'E.wav', D+'Flojo.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2); await page.waitForTimeout(800);
  const lp=await page.evaluate(()=>set().longPressMs);
  let cdp=null; if(label==='dedo') cdp=await ctx.newCDPSession(page);
  const down=async(x,y)=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}); else { await page.mouse.move(x,y); await page.mouse.down(); } };
  const up=async()=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); else await page.mouse.up(); };
  const centre=async sel=>{ const r=await page.locator(sel).boundingBox(); return [r.x+r.width/2, r.y+r.height/2]; };
  const id0=await page.evaluate(()=>S.pages[0].tiles.find(t=>t.pos===0).id);
  const sel=`.tile[data-id="${id0}"]`;

  // buttons
  const where=await page.evaluate(()=>[document.querySelector('#topbtns').parentNode.className, !!document.querySelector('#setbtn'), !!document.querySelector('#editbtn'), document.querySelector('#libbtn').textContent.trim()]);
  ok(where[0]===(label==='ratón'?'top':'bottom') && !where[1] && where[2] && where[3]==='', label+': Fonoteca y Añadir solo con icono, en la barra '+(where[0]==='top'?'de arriba':'de abajo')+'; el engranaje ya no está y sí el lápiz');
  await page.screenshot({path:SP+'edit-mode-off-'+label+'.png'});

  // off by default: no handle, long press opens the options and nothing moves
  const st0=await page.evaluate(()=>[DEV.editMode, getComputedStyle(document.querySelector('#ghc')).display]);
  ok(st0[0]===false && st0[1]==='none', label+': modo edición desactivado por defecto, sin punto para redimensionar ('+st0+')');
  let [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(lp+200);
  const lpState=await page.evaluate(()=>[document.body.classList.contains('tiledrag'), !!document.querySelector('.ghost'), !!document.querySelector('.scrim')]);
  await up(); await page.waitForTimeout(300);
  ok(!lpState[0] && !lpState[1] && lpState[2] && await page.evaluate(id=>findTile(id).t.pos, id0)===0, label+': mantener pulsado abre las opciones del audio y no lo mueve '+JSON.stringify(lpState));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  if(label==='ratón'){ await page.click(sel, { button:'right' }); await page.waitForTimeout(300); ok(await page.$('.scrim') && !(await page.evaluate(()=>Audio_.state().length)), label+': clic derecho abre las opciones sin sonar'); await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove())); }

  // on: handle visible, long press drags; remembered on the device
  await page.click('#editbtn'); await page.waitForTimeout(300);
  const st1=await page.evaluate(()=>[DEV.editMode, getComputedStyle(document.querySelector('#ghc')).display, document.querySelector('#editbtn').getAttribute('aria-pressed')]);
  ok(st1[0]===true && st1[1]==='block' && st1[2]==='true', label+': al activarlo aparece el punto de la esquina ('+st1+')');
  await page.screenshot({path:SP+'edit-mode-on-'+label+'.png'});
  [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(lp+200);
  const dragging=await page.evaluate(()=>document.body.classList.contains('tiledrag') && !!document.querySelector('.ghost'));
  await up(); await page.waitForTimeout(400); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  ok(dragging, label+': en modo edición, mantener pulsado empieza a mover la casilla');
  await page.reload(); await page.waitForTimeout(800); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  ok(await page.evaluate(()=>DEV.editMode && document.body.classList.contains('editing')), label+': el dispositivo recuerda el modo edición al volver a abrir');
  await page.click('#editbtn'); await page.waitForTimeout(200);

  // logo menu: «Eliminar este show…»
  if(label==='ratón'){
    await page.evaluate(()=>{ const x=newShow('Borrable'); S.shows.push(x); openShowById(x.id, true); });
    await page.click('.top .brand'); await page.click('.menu button:has-text("Shows ›")'); await page.click('.menu button:has-text("Eliminar este show…")'); await page.waitForTimeout(200);
    await page.click('.scrim .btn:has-text("Eliminar")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>!S.shows.some(s=>s.name==='Borrable')), label+': «Shows › Eliminar este show…» lo elimina tras confirmar');
  }
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
