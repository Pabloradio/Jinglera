// 0.56: a phone held sideways (under 500 px high) puts the bar controls on the sides: left show, status, Fonoteca, loop, unison;
// right edit, ⋮, volume, PARAR; one row at the bottom with the tabs and the time bar. Turning it upright puts everything back.
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8856);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ ...devices['Pixel 7 landscape'], serviceWorkers:'block', locale:'es-ES' });
  await ctx.addInitScript(()=>{ Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8856/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.waitForTimeout(400);
  const menu=()=>page.evaluate(()=>{ const m=document.querySelector('.menu'); return m && [...m.querySelectorAll('button')].map(x=>x.textContent.trim()); });
  const shut=async()=>{ await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu,.scrim').forEach(x=>x.remove())); await page.waitForTimeout(150); };
  const lay=()=>page.evaluate(()=>{ const ids=el=>[...el.children].map(c=>c.id||c.className.split(' ')[0]); const r=s=>document.querySelector(s).getBoundingClientRect();
    return { low:document.body.classList.contains('low'), L:ids(document.querySelector('#sidel')), R:ids(document.querySelector('#sider')), top:getComputedStyle(document.querySelector('.top')).display,
      board:r('#board').height, h:innerHeight, w:innerWidth, stopBottom:r('#stopall').bottom, stopRight:r('#stopall').right, bottomRows:(()=>{ const b=document.querySelector('.bottom'); return Math.round(b.getBoundingClientRect().height); })(),
      tabs:r('#tabs').top, seek:r('#tp-seek').top }; });
  let s=await lay();
  ok(s.low && s.top==='none', 'tumbado ('+s.w+'×'+s.h+'): barras a los lados, sin barra de arriba');
  ok(s.L.join()==='brand,st,libbtn,loopbtn,unibtn', 'izquierda: show, estado, Fonoteca, bucle, unísono ('+s.L.join()+')');
  ok(s.R.join()==='editbtn,morebtn,volbox,stopall', 'derecha: edición, ⋮, volumen, PARAR ('+s.R.join()+')');
  ok(s.stopBottom>s.h-80 && s.stopRight>s.w-90, 'PARAR abajo a la derecha, bajo el pulgar');
  ok(Math.abs(s.tabs-s.seek)<30 && s.bottomRows<70, 'abajo una sola fila con pestañas y barra de tiempo ('+s.bottomRows+' px)');
  ok(s.board>s.h*0.6, 'las casillas usan la mayor parte del alto ('+Math.round(s.board)+' de '+s.h+' px)');
  ok(await page.evaluate(()=>getComputedStyle(document.querySelector('#addbtn')).display==='none'), '«Añadir» no está en la barra (va en el menú del panel)');
  await page.tap('#sidel .brand'); await page.waitForTimeout(250); let m=await menu();
  ok(m && m[0]==='Cambiar el nombre del show…', 'el logo abre el menú del show'); await shut();
  await page.tap('#tabs .tab.on'); await page.waitForTimeout(250); m=await menu();
  ok(m && m.some(x=>/Cambiar nombre/.test(x)), 'la pestaña del panel abierto abre el menú del panel'); await shut();
  await page.tap('#morebtn'); await page.waitForTimeout(250); m=await menu();
  ok(m && m.some(x=>/deshacer/i.test(x)) && m.includes('Pantalla completa') && m.includes('Ajustes'), '⋮ con deshacer, pantalla completa y Ajustes: '+(m&&m.join(' · '))); await shut();
  await page.tap('#mutebtn'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>!!document.querySelector('.menu input[type=range], .volpop input[type=range], .menu #vp-vol') || [...document.querySelectorAll('input[type=range]')].some(i=>i.id!=='mvol'&&i.id!=='tp-seek'&&i.offsetParent)), 'el altavoz abre la ventana del volumen');
  { const r=await page.evaluate(()=>{ const b=document.querySelector('#mutebtn').getBoundingClientRect(); return [b.x+b.width/2, b.y+b.height/2]; });
    await page.touchscreen.tap(r[0], r[1]); await page.waitForTimeout(400);
    ok(await page.evaluate(()=>!document.querySelector('.volpop')), '0.56.1: tocar otra vez el altavoz cierra la ventana del volumen (no hace falta mantenerlo)'); }
  await shut();
  await page.screenshot({path:SP+'v56-tumbado.png'});
  // 0.59.2: the Fonoteca's footer is one compact row (its explanation hid the list)
  await page.tap('#libbtn'); await page.waitForTimeout(500);
  const lib=await page.evaluate(()=>{ const d=document.querySelector('#libdock'), f=d.querySelector('.sh-f'), b=d.querySelector('.sh-b'); return [Math.round(f.getBoundingClientRect().height), Math.round(b.getBoundingClientRect().height), getComputedStyle(f.querySelector('.note')).display, !!f.querySelector('#lib-zip')]; });
  ok(lib[0]<=60 && lib[1]>200 && lib[2]==='none' && lib[3], 'Fonoteca: pie de una fila ('+lib[0]+' px), la lista tiene sitio ('+lib[1]+' px), «Descargar copia» sigue');
  await page.screenshot({path:SP+'v59-tumbado-fonoteca.png'});
  await page.tap('#lib-x'); await page.waitForTimeout(300);
  // edit mode: the orange bar over the board, between the side bars
  await page.tap('#editbtn'); await page.waitForTimeout(300);
  const e=await page.evaluate(()=>{ const r=document.querySelector('#editbar').getBoundingClientRect(), l=document.querySelector('#sidel').getBoundingClientRect(), rr=document.querySelector('#sider').getBoundingClientRect(); return [arranging, r.height, r.left>=l.right-1, r.right<=rr.left+1]; });
  ok(e[0] && e[1]<=40 && e[2] && e[3], 'modo edición: barra naranja de una línea entre las barras laterales');
  await page.screenshot({path:SP+'v56-tumbado-edicion.png'});
  await page.tap('#eb-ok'); await page.waitForTimeout(200);
  // turn it upright: everything goes back
  await page.setViewportSize({ width:412, height:915 }); await page.waitForTimeout(400); s=await lay();
  const back=await page.evaluate(()=>[!!document.querySelector('.top .brand'), document.querySelector('#loopbtn').closest('.transport').id, document.querySelector('#stopall').closest('.bottom').className, !!document.querySelector('.top #editbtn'), !!document.querySelector('.top #morebtn'), !!document.querySelector('.top #st')]);
  ok(!s.low && s.L.length===0 && s.R.length===0 && back.join()==='true,tport,bottom,true,true,true', 'en vertical vuelve todo a su sitio ('+back.join()+')');
  await page.tap('#morebtn'); await page.waitForTimeout(250);
  { const r=await page.evaluate(()=>{ const b=document.querySelector('#morebtn').getBoundingClientRect(); return [b.x+b.width/2, b.y+b.height/2]; });
    await page.touchscreen.tap(r[0], r[1]); await page.waitForTimeout(400); ok(!(await menu()), '0.56.1 (vertical): tocar otra vez ⋮ cierra su menú'); }
  await page.tap('#mutebtn'); await page.waitForTimeout(250);
  { const r=await page.evaluate(()=>{ const b=document.querySelector('#mutebtn').getBoundingClientRect(); return [b.x+b.width/2, b.y+b.height/2]; });
    await page.touchscreen.tap(r[0], r[1]); await page.waitForTimeout(400); ok(await page.evaluate(()=>!document.querySelector('.volpop')), '0.56.1 (vertical): tocar otra vez el altavoz cierra la ventana del volumen'); }
  await page.setViewportSize({ width:915, height:412 }); await page.waitForTimeout(400); s=await lay();
  ok(s.low && s.R.join()==='editbtn,morebtn,volbox,stopall', 'y al tumbarlo otra vez, vuelven a los lados');
  // a computer window is not «low»
  await page.setViewportSize({ width:1280, height:800 }); await page.waitForTimeout(400); s=await lay();
  ok(!s.low && s.top!=='none', 'ordenador: sin barras laterales');
  console.log('    ERRORES: '+(errs.length?errs.join(' | '):'ninguno'));
  await b.close(); srv.close();
})();
