// 0.64: acting on several Fonoteca audios at once: drag all the marked ones (to a tile, a panel name, «+»), «Categoría…»
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8852);
  const b=await chromium.launch(); const errs=[];
  for(const vp of [{width:1280,height:800,name:'ordenador'},{width:390,height:844,name:'móvil',touch:true}]){
  const ctx=await b.newContext({ viewport:{width:vp.width,height:vp.height}, hasTouch:!!vp.touch, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8852/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addToLibrary(fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await page.waitForFunction(()=>S.audios.length===3);
  await page.evaluate(async()=>{ await addPage('Dos'); goPage(0, false); });
  await page.click('#libbtn'); await page.waitForSelector('#libdock .lib-row'); await page.waitForTimeout(300);
  const key=n=>page.evaluate(n=>S.audios.find(a=>a.name===n).id, n), row=async n=>'#libdock .lib-row[data-k="'+await key(n)+'"]';
  // mark two
  await page.click('#lib-sel'); await page.waitForTimeout(100);
  await page.click(await row('Base')+' .t'); await page.click(await row('Flojo')+' .t'); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>!!document.querySelector('#lib-cat') || !!document.querySelector('#lf-cat')), vp.name+': con audios marcados, el pie ofrece «Categoría…»');
  const drag=async(fromSel, target)=>{
    const g=await page.$(fromSel); await g.scrollIntoViewIfNeeded(); const te=await page.$(target); await te.scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
    const gb=await g.boundingBox(); const tb=await te.boundingBox();
    if(vp.touch){ await page.evaluate(({gx,gy,tx,ty})=>{ const grip=document.elementFromPoint(gx,gy); grip.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,clientX:gx,clientY:gy,pointerType:'touch',isPrimary:true,pointerId:7}));
        for(let i=1;i<=5;i++) window.dispatchEvent(new PointerEvent('pointermove',{clientX:gx+(tx-gx)*i/5,clientY:gy+(ty-gy)*i/5,pointerType:'touch',pointerId:7}));
        window.dispatchEvent(new PointerEvent('pointerup',{clientX:tx,clientY:ty,pointerType:'touch',pointerId:7})); }, { gx:gb.x+gb.width/2, gy:gb.y+gb.height/2, tx:tb.x+tb.width/2, ty:tb.y+tb.height/2 });
    } else { await page.mouse.move(gb.x+gb.width/2, gb.y+gb.height/2); await page.mouse.down(); await page.mouse.move(tb.x+tb.width/2, tb.y+tb.height/2, { steps:8 }); await page.mouse.up(); }
    await page.waitForTimeout(250); };
  // onto an empty tile: both, from that slot on
  await drag(await row('Flojo')+' .lib-grip', '#board .tile[data-pi="0"][data-pos="5"]');
  let r=await page.evaluate(()=>S.pages[0].tiles.map(t=>t.pos+':'+t.name).sort().join(','));
  ok(r==='5:Base,6:Flojo' || r==='5:Flojo,6:Base', vp.name+': arrastrar uno de los marcados lleva los dos a la casilla y a la siguiente libre ('+r+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>S.pages[0].tiles.length===0), vp.name+': un solo «Deshacer» los quita a los dos');
  // onto a panel name
  await drag(await row('Base')+' .lib-grip', '#tabs .tab[data-i="1"]');
  r=await page.evaluate(()=>S.pages[1].tiles.map(t=>t.name).sort().join(','));
  ok(r==='Base,Flojo', vp.name+': soltarlos en el nombre de un panel los pone allí ('+r+')');
  await drag(await row('Base')+' .lib-grip', '#tabs .tab[data-i="1"]');
  ok(await page.evaluate(()=>S.pages[1].tiles.length===2), vp.name+': no se repiten si ya estaban');
  // onto «+»: a new panel
  await drag(await row('Base')+' .lib-grip', '#tabs .tab.add');
  r=await page.evaluate(()=>[S.pages.length, (S.pages[2]||{tiles:[]}).tiles.map(t=>t.name).sort().join(',')]);
  ok(r[0]===3 && r[1]==='Base,Flojo', vp.name+': soltarlos en «+» crea un panel con ellos ('+r+')');
  // an unmarked row drags only itself
  await drag(await row('E')+' .lib-grip', '#board .tile[data-pi="0"][data-pos="0"]');
  r=await page.evaluate(()=>S.pages[0].tiles.map(t=>t.name).join(','));
  ok(r==='E', vp.name+': un audio sin marcar se arrastra solo ('+r+')');
  // «Categoría…» for the marked ones
  await page.evaluate(()=>{ set().colorRules.find(x=>x.id==='long').on=true; touch(); render(); });
  await page.click('#lf-cat'); await page.waitForSelector('.menu');
  await page.click('.menu button:has-text("Largos")'); await page.waitForTimeout(150);
  r=await page.evaluate(()=>S.audios.map(a=>a.name+':'+a.cat).sort().join(','));
  ok(r==='Base:long,E:,Flojo:long', vp.name+': «Categoría…» la pone a todos los marcados ('+r+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>S.audios.every(a=>!a.cat)), vp.name+': y se deshace de una vez');
  await page.screenshot({ path:SP+'library-bulk-'+vp.width+'.png' });
  await ctx.close();
  }
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close(); srv.close();
})();
