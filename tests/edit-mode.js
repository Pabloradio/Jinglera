// 0.49: normal mode: tapping only plays, holding does nothing, right click opens options (tile) or the panel menu (tab, board).
// Edit mode (pencil): no sound, tap marks, orange bar actions, drag moves at once, holding still opens options; never remembered. Fonoteca and «Añadir» buttons by the logo; recent shows in the logo menu; «Eliminar este show…»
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
  await page.waitForFunction(()=>S.pages[0].tiles.length===2); await page.waitForTimeout(800); await page.evaluate(async()=>{ await addPage('Cuñas'); goPage(0, false); }); await page.waitForTimeout(500);
  const lp=await page.evaluate(()=>set().longPressMs);
  let cdp=null; if(label==='dedo') cdp=await ctx.newCDPSession(page);
  const down=async(x,y)=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}); else { await page.mouse.move(x,y); await page.mouse.down(); } };
  const up=async()=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); else await page.mouse.up(); };
  const centre=async sel=>{ const r=await page.locator(sel).boundingBox(); return [r.x+r.width/2, r.y+r.height/2]; };
  const id0=await page.evaluate(()=>S.pages[0].tiles.find(t=>t.pos===0).id);
  const sel=`.tile[data-id="${id0}"]`;

  // buttons
  const where=await page.evaluate(()=>[document.querySelector('#libbtn').closest('.top,.bottom').className, !!document.querySelector('#setbtn'), !!document.querySelector('#editbtn'), document.querySelector('#libbtn').textContent.trim()]);
  ok(where[0]===(label==='ratón'?'top':'bottom') && !where[1] && where[2] && where[3]==='', label+': Fonoteca y Añadir solo con icono, en la barra '+(where[0]==='top'?'de arriba':'de abajo')+'; el engranaje ya no está y sí el lápiz');
  await page.screenshot({path:SP+'edit-mode-off-'+label+'.png'});

  // normal mode (default): no handle; holding a tile neither moves it nor opens anything
  const st0=await page.evaluate(()=>[arranging, getComputedStyle(document.querySelector('#ghc')).display]);
  ok(st0[0]===false && st0[1]==='none', label+': se abre en modo normal, sin tiradores ('+st0+')');
  let [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(lp+250);
  const lpState=await page.evaluate(()=>[document.body.classList.contains('tiledrag'), !!document.querySelector('.ghost'), !!document.querySelector('.scrim')]);
  await up(); await page.waitForTimeout(300); await page.evaluate(()=>{ Audio_.stopAll(5); document.querySelectorAll('.scrim').forEach(x=>x.remove()); });
  ok(!lpState[0] && !lpState[1] && !lpState[2] && await page.evaluate(id=>findTile(id).t.pos, id0)===0, label+': en modo normal, mantener pulsado no mueve ni abre nada '+JSON.stringify(lpState));
  if(label==='ratón'){
    await page.click(sel, { button:'right' }); await page.waitForTimeout(300); ok(await page.$('.scrim') && !(await page.evaluate(()=>Audio_.state().length)), label+': clic derecho en una casilla abre sus opciones sin sonar'); await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
    const tb=await page.locator('#tabs .tab[data-i="0"]').boundingBox(); await page.mouse.click(tb.x+tb.width/2, tb.y+tb.height/2, { button:'right' }); await page.waitForTimeout(300);
    const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent)); ok(m.includes('Cambiar nombre') && !m.some(t=>/Organizar/.test(t)), label+': clic derecho en la pestaña abre el menú del panel, sin «Organizar casillas»'); await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
    const pt=await page.evaluate(()=>{ const r=document.querySelector('#board').getBoundingClientRect(); for(let y=r.bottom-6;y>r.top;y-=10) for(let x=r.right-6;x>r.left;x-=10){ const e=document.elementFromPoint(x,y); if(e && e.closest('#board') && !e.closest('.tile') && !e.closest('.gh')) return [x,y]; } return null; }); await page.mouse.click(pt[0], pt[1], { button:'right' }); await page.waitForTimeout(300);
    ok(await page.$('.menu button:has-text("Cambiar nombre")'), label+': clic derecho en el fondo del panel abre su menú'); await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
  }

  // edit mode: bar, handles, no sound, tap marks, drag moves at once, holding still opens options
  await page.click('#editbtn'); await page.waitForTimeout(300);
  const st1=await page.evaluate(()=>[arranging, getComputedStyle(document.querySelector('#ghc')).display, getComputedStyle(document.querySelector('#editbar')).display, document.querySelector('#editbtn').getAttribute('aria-pressed')]);
  ok(st1[0]===true && st1[1]==='block' && st1[2]==='flex' && st1[3]==='true', label+': modo edición: barra naranja y tiradores ('+st1+')');
  [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(80); await up(); await page.waitForTimeout(250);
  const id1=await page.evaluate(()=>S.pages[0].tiles.find(t=>t.pos===1).id);
  let [x1,y1]=await centre(`.tile[data-id="${id1}"]`); await down(x1,y1); await page.waitForTimeout(80); await up(); await page.waitForTimeout(250);
  const m1=await page.evaluate(()=>[document.querySelectorAll('.tile.sel').length, document.querySelector('#eb-t').textContent, document.querySelector('#eb-opt').disabled, document.querySelector('#eb-rm').disabled, Audio_.state().length]);
  ok(m1[0]===2 && /2 marcada/.test(m1[1]) && m1[2] && !m1[3] && m1[4]===0, label+': tocar marca casillas sin sonar '+JSON.stringify(m1));
  await page.screenshot({path:SP+'edit-mode-on-'+label+'.png'});
  await page.click('#eb-mv'); await page.click('.menu button:has-text("Cuñas")'); await page.waitForTimeout(300);
  ok(await page.evaluate(([a,b])=>S.pages[1].tiles.some(t=>t.id===a) && S.pages[1].tiles.some(t=>t.id===b) && !S.pages[0].tiles.length, [id0,id1]), label+': «Mover a otro panel…» pasa las dos casillas marcadas');
  await page.evaluate(()=>undo()); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>S.pages[0].tiles.length===2), label+': deshacer las devuelve');
  [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(lp+250);
  const hold=await page.evaluate(()=>[!!document.querySelector('.scrim'), !!document.querySelector('.ghost')]); await up(); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  ok(hold[0] && !hold[1], label+': mantener pulsada sin mover abre las opciones del audio');
  [x,y]=await centre(sel); const [tx,ty]=await centre('.tile[data-pi="0"][data-pos="5"]');
  await down(x,y); for(let i=1;i<=8;i++){ const px=x+(tx-x)*i/8, py=y+(ty-y)*i/8; if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px,y:py}]}); else await page.mouse.move(px,py); await page.waitForTimeout(16); }
  await page.waitForTimeout(lp+100); const noSheet=!(await page.$('.scrim')); await up(); await page.waitForTimeout(400);
  ok(noSheet && await page.evaluate(id=>findTile(id).t.pos, id0)===5, label+': arrastrar mueve en el acto, sin abrir las opciones');
  // Fijar from the bar; dragging one of several marked tiles moves them all
  await page.evaluate(()=>EditSel.clear()); [x,y]=await centre(sel); await down(x,y); await page.waitForTimeout(80); await up(); await page.waitForTimeout(200);
  const ebClick=async id=>{ if(await page.$eval('#'+id, b=>b.hidden)){ await page.click('#eb-more'); await page.waitForTimeout(150); const t=await page.$eval('#'+id, b=>b.getAttribute('aria-label')||b.textContent); await page.click(`.menu button:has-text("${t}")`); } else await page.click('#'+id); };
  await ebClick('eb-pin'); await page.waitForTimeout(200);
  const pinned=await page.evaluate(id=>[findTile(id).t.pinned, document.querySelector('#eb-pin').textContent], id0);
  await ebClick('eb-pin'); await page.waitForTimeout(200);
  ok(pinned[0]===true && pinned[1]==='Soltar' && await page.evaluate(id=>!findTile(id).t.pinned, id0), label+': «Fijar» en la barra fija y suelta la casilla marcada');
  [x1,y1]=await centre(`.tile[data-id="${id1}"]`); await down(x1,y1); await page.waitForTimeout(80); await up(); await page.waitForTimeout(200);
  const before=await page.evaluate(([a,b])=>[findTile(a).t.pos, findTile(b).t.pos], [id0,id1]);
  [x,y]=await centre(sel); const [gx,gy]=await centre('.tile[data-pi="0"][data-pos="10"]');
  await down(x,y); for(let i=1;i<=8;i++){ const px=x+(gx-x)*i/8, py=y+(gy-y)*i/8; if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px,y:py}]}); else await page.mouse.move(px,py); await page.waitForTimeout(16); }
  const badge=await page.evaluate(()=>{ const g=document.querySelector('.ghost .grpn'); return g && g.textContent; });
  await up(); await page.waitForTimeout(400);
  const gp=await page.evaluate(([a,b])=>[findTile(a).t.pos, findTile(b).t.pos], [id0,id1]);
  ok(badge==='2' && gp[1]===gp[0]+1 && gp[0]>=8, label+': arrastrar una de las marcadas mueve las dos juntas (contador '+badge+', casillas '+gp.map(n=>n+1).join(' y ')+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(300);
  const ub=await page.evaluate(([a,b])=>[findTile(a).t.pos, findTile(b).t.pos, hist.length? hist[hist.length-1].label:''], [id0,id1]); ok(ub[0]===before[0] && ub[1]===before[1], label+': deshacer las devuelve de una vez '+JSON.stringify(ub));
  await page.click('#eb-ok'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>!arranging && !document.querySelector('.tile.sel')), label+': «Listo» vuelve al modo normal');
  await page.click('#editbtn'); await page.waitForTimeout(100);
  await page.reload(); await page.waitForTimeout(800); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  ok(await page.evaluate(()=>!arranging), label+': al volver a abrir, la app está en modo normal');

  // mute: the speaker by the volume
  await page.click('#mutebtn', { force:true }); await page.waitForTimeout(200);
  if(label!=='ratón'){ await page.click('.volpop .vp-mute'); await page.waitForTimeout(200); }   // 0.53: on a phone the speaker opens the volume window
  const mu=await page.evaluate(()=>[muted, document.body.classList.contains('muted'), getComputedStyle(document.querySelector('#mutebtn')).animationName, getComputedStyle(document.querySelector('.mutelbl')).display, masterLevel()]);
  await page.screenshot({path:SP+'mute-'+label+'.png'});
  if(label!=='ratón'){ await page.click('.volpop .vp-mute'); await page.keyboard.press('Escape'); } else await page.click('#mutebtn', { force:true });
  await page.waitForTimeout(200);
  ok(mu[0] && mu[1] && mu[2]==='mutebeat' && (label!=='ratón' || mu[3]!=='none') && mu[4]===0 && await page.evaluate(()=>!muted && masterLevel()>0), label+': el altavoz silencia (late y dice «SIN SONIDO») y vuelve a dar sonido '+JSON.stringify(mu));
  // logo menu: no Fonoteca, every line with an icon
  await page.click('.top .brand'); const lm=await page.$$eval('.menu > button', e=>e.map(x=>[x.textContent, !!x.querySelector('svg')]));
  ok(!lm.some(m=>m[0]==='Fonoteca') && lm.every(m=>m[1]), label+': menú del logo sin Fonoteca y con iconos: '+lm.map(m=>m[0]).join(' · '));
  await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));
  // logo menu: «Eliminar este show…»
  if(label==='ratón'){
    await page.evaluate(()=>{ const x=newShow('Borrable'); S.shows.push(x); openShowById(x.id, true); });
    await page.click('.top .brand'); await page.click('.menu button:has-text("Eliminar este show…")'); await page.waitForTimeout(200);
    await page.click('.scrim .btn:has-text("Eliminar")'); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>!S.shows.some(s=>s.name==='Borrable')), label+': «Eliminar este show…» del menú del show lo elimina tras confirmar');
  }
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
