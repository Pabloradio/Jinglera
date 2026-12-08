// 0.39: the Fonoteca as a panel on the left of the board: drag audio onto tiles and panel names, list by panel
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8822);
  const b=await chromium.launch(); const errs=[];
  for(const vp of [{width:1280,height:800,name:'ordenador'},{width:390,height:844,name:'móvil',touch:true}]){
  const ctx=await b.newContext({ viewport:{width:vp.width,height:vp.height}, hasTouch:!!vp.touch, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8822/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addToLibrary(fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await page.waitForFunction(()=>S.audios.length===3);
  await page.evaluate(async()=>{ await addPage('Dos'); goPage(0, false); placeInPanel(S.audios.find(a=>a.name==='Flojo'), S.pages[0]); touch(); render(); });
  await page.click('#libbtn'); await page.waitForSelector('#libdock .lib-row'); await page.waitForTimeout(300);
  const lay=await page.evaluate(()=>{ const d=document.querySelector('#libdock').getBoundingClientRect(), bd=document.querySelector('#board').getBoundingClientRect(); return { dockR:d.right, boardL:bd.left, boardW:bd.width, scrim:!!document.querySelector('.scrim') }; });
  ok(!lay.scrim && lay.boardL>=lay.dockR-1 && lay.boardW>100, vp.name+': la Fonoteca se abre a la izquierda y el tablero sigue a la vista ('+JSON.stringify(lay)+')');
  await page.screenshot({ path:SP+'library-dock-'+vp.width+'.png' });
  const drag=async(name, target)=>{
    const g=await page.$('.lib-row:has(b:text-is("'+name+'")) .lib-grip'); await g.scrollIntoViewIfNeeded(); const te=await page.$(target); await te.scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
    const gb=await g.boundingBox(); const tb=await te.boundingBox();
    if(vp.touch){ // touch: pointer events on the grip, as a finger would send them
      await page.evaluate(({gx,gy,tx,ty})=>{ const ev=(t,x,y,el)=>(el||document.elementFromPoint(x,y)).dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerType:'touch',isPrimary:true,pointerId:7}));
        const grip=document.elementFromPoint(gx,gy); ev('pointerdown',gx,gy,grip); for(let i=1;i<=5;i++) window.dispatchEvent(new PointerEvent('pointermove',{clientX:gx+(tx-gx)*i/5,clientY:gy+(ty-gy)*i/5,pointerType:'touch',pointerId:7}));
        window.dispatchEvent(new PointerEvent('pointerup',{clientX:tx,clientY:ty,pointerType:'touch',pointerId:7})); }, { gx:gb.x+gb.width/2, gy:gb.y+gb.height/2, tx:tb.x+tb.width/2, ty:tb.y+tb.height/2 });
    } else { await page.mouse.move(gb.x+gb.width/2, gb.y+gb.height/2); await page.mouse.down(); await page.mouse.move(tb.x+tb.width/2, tb.y+tb.height/2, { steps:8 }); await page.mouse.up(); }
    await page.waitForTimeout(250);
  };
  // onto an empty slot
  await drag('Base', '#board .tile[data-pi="0"][data-pos="3"]');
  let r=await page.evaluate(()=>{ const t=S.pages[0].tiles.find(t=>t.pos===3); return t && t.name; });
  ok(r==='Base', vp.name+': arrastrar un audio a una casilla vacía lo pone ahí ('+r+')');
  ok(await page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-row')].some(x=>x.querySelector('b').textContent==='Base' && [...x.querySelectorAll('.pchip.on')].some(c=>c.textContent==='Panel 1'))), vp.name+': la Fonoteca se actualiza sola (Base marcado en «Panel 1»)');
  // onto a full tile: the tile changes to that audio
  const fpos=await page.evaluate(()=>S.pages[0].tiles.find(t=>t.name==='Flojo').pos);
  await drag('E', '#board .tile[data-pi="0"][data-pos="'+fpos+'"]');
  r=await page.evaluate(p=>[S.pages[0].tiles.find(t=>t.pos===p).name, S.audios.length], fpos);
  ok(r[0]==='E' && r[1]===3, vp.name+': arrastrar sobre una casilla llena cambia su audio; el anterior sigue en la Fonoteca ('+JSON.stringify(r)+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(150);
  ok(await page.evaluate(p=>S.pages[0].tiles.find(t=>t.pos===p).name==='Flojo', fpos), vp.name+': deshacer devuelve el audio anterior');
  // onto a panel name in the bottom bar
  await drag('E', '#tabs .tab[data-i="1"]');
  ok(await page.evaluate(()=>S.pages[1].tiles.some(t=>t.name==='E')), vp.name+': arrastrar al nombre de un panel lo pone en su primer hueco libre');
  // by panel
  await page.selectOption('#lib-o', 'panel'); await page.waitForTimeout(150);
  r=await page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-list > *')].map(x=>x.classList.contains('lib-sec') ? '#'+x.textContent : x.querySelector('b').textContent).join('|'));
  ok(r==='#Panel 1 · 2|Flojo|Base|#Dos · 1|E', vp.name+': ordenados por panel, en el orden de sus casillas: '+r);
  await page.evaluate(()=>{ removeAudioFromPage(S.audios.find(a=>a.name==='E').id, S.pages[1]); touch(); render(); }); await page.waitForTimeout(150);
  r=await page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-list > *')].map(x=>x.classList.contains('lib-sec') ? '#'+x.textContent : x.querySelector('b').textContent).join('|'));
  ok(r==='#Panel 1 · 2|Flojo|Base|#Sin panel en este show · 1|E', vp.name+': y al final los que no están en ningún panel de este show: '+r);
  ok(await page.evaluate(()=>DEV.libSort==='panel'), vp.name+': el orden elegido se recuerda en este dispositivo');
  await page.screenshot({ path:SP+'library-dock-panel-'+vp.width+'.png' });
  // ▶ on an audio that takes long to load: it must not start later on its own (over what is on air); it says it is ready instead
  await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='E'); Audio_.stopAll && Audio_.stopAll(); Audio_.forget(a.blobKey);
    const g=IDB.get; window._slowKey=a.blobKey; IDB.get=(st,k)=>st==='blobs' && k===window._slowKey ? new Promise(r=>setTimeout(()=>r(g.call(IDB,st,k)), 2000)) : g.call(IDB,st,k); });
  await page.click('.lib-row:has(b:text-is("E")) [data-a="play"]');
  await page.waitForTimeout(300);
  const flojo=await page.evaluate(()=>{ const t=S.pages[0].tiles.find(t=>t.name==='Flojo'); Audio_.play(t); return t.id; });
  await page.waitForTimeout(2600);
  r=await page.evaluate(id=>({ lib:Audio_.playing(S.audios.find(a=>a.name==='E').id).length, tile:Audio_.playing(id).length, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ') }), flojo);
  ok(r.lib===0 && r.tile>0 && /ya está listo/.test(r.toast), vp.name+': ▶ en la Fonoteca de un audio que tarda en cargar no suena después por su cuenta; avisa de que ya está listo ('+JSON.stringify(r)+')');
  await page.click('.lib-row:has(b:text-is("E")) [data-a="play"]'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>Audio_.playing(S.audios.find(a=>a.name==='E').id).length>0), vp.name+': al volver a tocar ▶, suena');
  await page.evaluate(()=>{ window._slowKey=null; Audio_.stopAll(); });
  // the button closes it again
  if(vp.touch) await page.click('#lib-close'); else await page.click('#libbtn');
  await page.waitForTimeout(200);
  ok(await page.evaluate(()=>!document.querySelector('#libdock') && document.querySelector('#board').getBoundingClientRect().left<40), vp.name+': cerrar la Fonoteca devuelve el ancho al tablero');
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
