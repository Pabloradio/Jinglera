// 0.37: waveform in the tile options: cursor, ▶ from here, «Marcar inicio» / «Marcar final», dragging the marks, zoom
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8813);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:900}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8813/'); await page.waitForTimeout(700);
  await page.click('#md-local'); await page.waitForTimeout(300); await page.click('#ws-x');
  await page.evaluate(()=>{ set().detectAcapella=false; set().fullscreen=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===1); await page.waitForTimeout(800);
  await page.locator('.page[data-pi="0"] .tile').first().click({button:'right'}); await page.waitForTimeout(800);
  const cv=page.locator('#te-wave canvas'); const bb=await cv.boundingBox();
  const drawn=await page.evaluate(()=>{ const c=document.querySelector('#te-wave canvas'), g=c.getContext('2d'), d=g.getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]) n++; return { n, note:document.querySelector('#te-wave .wv-note').hidden }; });
  ok(drawn.n>1000 && drawn.note, 'la onda completa se dibuja en las opciones del audio ('+drawn.n+' píxeles)');
  await page.screenshot({path:SP+'v37-onda.png'});
  // tap at 25 % → cursor ≈ 1.0 s of 4 s
  await page.mouse.click(bb.x+bb.width*0.25, bb.y+bb.height/2); await page.waitForTimeout(100);
  const c1=await page.textContent('#wv-at'); ok(Math.abs(parseFloat(c1)-1)<0.05, 'tocar la onda pone el cursor: «'+c1+'»');
  await page.click('#wv-in'); await page.waitForTimeout(100);
  const r1=await page.evaluate(()=>({ ts:S.audios[0].trimStart, inp:+document.querySelector('#te-ts').value }));
  ok(Math.abs(r1.ts-1)<0.05 && r1.inp===r1.ts, '«Marcar inicio» pone «Empezar en» = '+r1.ts+' s (y el campo lo muestra)');
  await page.mouse.click(bb.x+bb.width*0.75, bb.y+bb.height/2); await page.click('#wv-out'); await page.waitForTimeout(100);
  const r2=await page.evaluate(()=>({ te:S.audios[0].trimEnd, inp:+document.querySelector('#te-te').value }));
  ok(Math.abs(r2.te-3)<0.05 && r2.inp===r2.te, '«Marcar final» pone «Terminar en» = '+r2.te+' s');
  await page.mouse.click(bb.x+bb.width*0.10, bb.y+bb.height/2); await page.click('#wv-out'); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>Math.abs(S.audios[0].trimEnd-3)<0.05), 'un final antes del inicio no se acepta');
  // ▶ from here
  await page.mouse.click(bb.x+bb.width*0.5, bb.y+bb.height/2); await page.click('#wv-play'); await page.waitForTimeout(400);
  const p1=await page.evaluate(()=>document.querySelector('#wv-play').textContent); await page.click('#wv-play'); await page.waitForTimeout(100);
  const p2=await page.evaluate(()=>document.querySelector('#wv-play').textContent);
  ok(p1==='■ Parar' && p2==='▶ Desde aquí', '«▶ Desde aquí» reproduce desde el cursor y se puede parar ('+p1+' → '+p2+')');
  await page.click('#wv-play'); await page.waitForTimeout(1700);
  ok(await page.evaluate(()=>document.querySelector('#wv-play').textContent)==='▶ Desde aquí', 'la escucha se para sola en el final marcado (de 2 s a 3 s)');
  // drag the start mark from 1 s to 0.5 s
  const xs=bb.x+bb.width*0.25; await page.mouse.move(xs, bb.y+20); await page.mouse.down(); await page.mouse.move(xs-bb.width*0.0625, bb.y+20, {steps:5}); await page.mouse.up();
  const ts=await page.evaluate(()=>S.audios[0].trimStart); ok(Math.abs(ts-0.75)<0.05, 'arrastrar la marca de inicio la mueve: '+ts+' s');
  // keyboard fine tuning
  await cv.focus(); await page.mouse.click(bb.x+bb.width*0.5, bb.y+bb.height/2); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  const c2=await page.textContent('#wv-at'); ok(Math.abs(parseFloat(c2)-2.11)<0.03, '← → afinan el cursor (0,01 s; con Mayús 0,1 s): «'+c2+'»');
  // zoom: the bar under the wave is always there (greyed out without zoom), so nothing moves when + or − is tapped
  const pos=()=>page.evaluate(()=>['#wv-zi','#wv-zo','#wv-in','#wv-out','#wv-play','#te-ts'].map(q=>{ const r=document.querySelector(q).getBoundingClientRect(); return Math.round(r.left)+','+Math.round(r.top); }).join(' '));
  const z0=await page.evaluate(()=>{ const s=document.querySelector('#wv-scroll'); return { vis:!s.hidden && s.getBoundingClientRect().height>0, dis:s.disabled }; });
  ok(z0.vis && z0.dis, 'sin zoom la barra de desplazamiento se ve, deshabilitada');
  const p0=await pos();
  await page.click('#wv-zi'); await page.click('#wv-zi'); await page.waitForTimeout(100);
  const z=await page.evaluate(()=>({ scr:!document.querySelector('#wv-scroll').disabled, zo:!document.querySelector('#wv-zo').disabled }));
  ok(z.scr && z.zo, 'con + se amplía y la barra se habilita para moverse por el audio');
  ok(await pos()===p0, 'al ampliar no se mueve ningún botón');
  await page.click('#wv-play'); await page.waitForTimeout(100); const p1b=await pos(); await page.click('#wv-play');
  ok(p1b===p0, '«▶ Desde aquí» / «■ Parar» no mueve los botones');
  await page.mouse.click(bb.x+bb.width*0.5, bb.y+bb.height/2); const c3=await page.textContent('#wv-at');
  ok(Math.abs(parseFloat(c3)-parseFloat(c2))<0.05, 'ampliado, el centro sigue siendo el cursor: «'+c3+'»');
  await page.screenshot({path:SP+'v37-zoom.png'});
  // close → undo restores everything
  await page.click('#te-ok'); await page.waitForTimeout(200);
  await page.evaluate(()=>undo()); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>S.audios[0].trimStart===0 && S.audios[0].trimEnd===0), 'Deshacer devuelve el inicio y el final de antes');
  // mobile
  await page.setViewportSize({width:390,height:800}); await page.waitForTimeout(200);
  await page.locator('.page[data-pi="0"] .tile').first().click({button:'right'}); await page.waitForTimeout(800);
  const m=await page.evaluate(()=>{ const w=document.querySelector('#te-wave').getBoundingClientRect(), bars=[...document.querySelectorAll('#wv-bar .btn')].map(x=>x.getBoundingClientRect()); return { w:w.width, fit:bars.every(r=>r.right<=w.right+1) }; });
  ok(m.w>250 && m.fit, 'en el móvil la onda ocupa el ancho ('+Math.round(m.w)+' px) y los botones caben');
  await page.screenshot({path:SP+'v37-movil.png'});
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
