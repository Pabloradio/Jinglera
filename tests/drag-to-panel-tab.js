// 0.36.1: drag a tile onto a panel's name in the bottom bar (mouse and touch)
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8807);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['ratón',{ viewport:{width:1280,height:800} }],['dedo',devices['Pixel 7']]]){
  const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8807/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; setEditMode(true); });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'E.wav', D+'Flojo.wav', D+'Base.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===3); await page.waitForTimeout(1000);
  await page.evaluate(async()=>{ await addPage("Cuñas"); goPage(0, false); }); await page.waitForTimeout(600);
  const lp=await page.evaluate(()=>set().longPressMs);
  // pointer: mouse, or touch through the DevTools protocol (real touch events, pointerType "touch")
  let cdp=null; if(label==='dedo') cdp=await ctx.newCDPSession(page);
  const down=async(x,y)=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}); else { await page.mouse.move(x,y); await page.mouse.down(); } };
  const move=async(x0,y0,x,y,steps=10)=>{ for(let i=1;i<=steps;i++){ const px=x0+(x-x0)*i/steps, py=y0+(y-y0)*i/steps; if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:px,y:py}]}); else await page.mouse.move(px,py); await page.waitForTimeout(16); } };
  const up=async()=>{ if(cdp) await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); else await page.mouse.up(); };
  const centre=async sel=>{ const r=await page.locator(sel).boundingBox(); return [r.x+r.width/2, r.y+r.height/2]; };
  const idOf=n=>page.evaluate(n=>S.pages[0].tiles.find(t=>t.pos===n).id, n);
  const onPage=(id)=>page.evaluate(id=>{ const f=findTile(id); return f ? S.pages.indexOf(f.p)+':'+f.t.pos : ''; }, id);

  // 1) drop straight on the name «Cuñas»: first free slot of that panel, still on panel 1
  const id1=await idOf(0);
  let [x,y]=await centre(`.tile[data-id="${id1}"]`); let [tx,ty]=await centre('#tabs .tab[data-i="1"]');
  await down(x,y); await move(x,y,x+14,y,2); await page.waitForTimeout(150);
  const dashed=await page.evaluate(()=>document.body.classList.contains('tiledrag') && getComputedStyle(document.querySelector('#tabs .tab[data-i="1"]')).borderStyle);
  const tz=await page.locator('#trashz').boundingBox(), tb=await page.locator('#tabs').boundingBox();
  await move(x,y,tx,ty); await page.waitForTimeout(100);
  const hot=await page.evaluate(()=>document.querySelector('#tabs .tab[data-i="1"]').classList.contains('droptab'));
  await page.screenshot({path:SP+'drag-tab-hover-'+label+'.png'});
  await up(); await page.waitForTimeout(400);
  const toast1=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | '));
  ok(dashed==='dashed' && hot && await onPage(id1)==='1:0' && await page.evaluate(()=>cur)===0 && /movido a «Cuñas»/.test(toast1),
     label+': soltar sobre el nombre del panel lo mueve a su primera casilla libre ('+await onPage(id1)+', '+toast1.slice(0,60)+')');
  ok(tz.y+tz.height <= tb.y, label+': «Quitar del panel» no tapa los nombres de los paneles');
  // undo puts it back
  await page.evaluate(()=>undo()); await page.waitForTimeout(300);
  ok(await onPage(id1)==='0:0', label+': Deshacer lo devuelve a su sitio');

  // 2) rest on the name: the panel opens, then drop on a chosen slot
  await page.evaluate(()=>{ goPage(0,false); }); await page.waitForTimeout(400);
  const id2=await idOf(1);
  [x,y]=await centre(`.tile[data-id="${id2}"]`); [tx,ty]=await centre('#tabs .tab[data-i="1"]');
  await down(x,y); await move(x,y,x+14,y,2); await page.waitForTimeout(150);
  await move(x,y,tx,ty); await page.waitForTimeout(1100);
  const curNow=await page.evaluate(()=>cur);
  const [sx,sy]=await centre('.page[data-pi="1"] .tile[data-pos="2"]');
  await move(tx,ty,sx,sy,14); await page.waitForTimeout(150); await up(); await page.waitForTimeout(400);
  ok(curNow===1 && await onPage(id2)==='1:2', label+': al detenerse sobre el nombre se abre ese panel y se suelta en la casilla elegida ('+curNow+', '+await onPage(id2)+')');
  await page.screenshot({path:SP+'drag-tab-'+label+'.png'});

  // 3) dropping on the bar outside any name, or on its own panel's name, changes nothing; the board edges do not fire from the bar
  await page.evaluate(()=>{ goPage(0,false); }); await page.waitForTimeout(400);
  const id3=await page.evaluate(()=>S.pages[0].tiles[0].id), where3=await onPage(id3);
  [x,y]=await centre(`.tile[data-id="${id3}"]`); [tx,ty]=await centre('#tabs .tab[data-i="0"]');
  await down(x,y); await move(x,y,x+14,y,2); await page.waitForTimeout(150); await move(x,y,tx,ty); await page.waitForTimeout(1000); await up(); await page.waitForTimeout(400);
  ok(await onPage(id3)===where3 && await page.evaluate(()=>cur)===0, label+': soltar sobre el nombre de su propio panel no cambia nada');
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
