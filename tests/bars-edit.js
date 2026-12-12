// 0.61 (UI-4 phase 2): in edit mode, «Barras» lets you drag the bar icons within a bar, to another bar, out to the tray or onto ⋮;
// the layout is kept on this device, per screen size; «Restaurar las barras»; what is out of the bars is in ⋮; PARAR keeps working
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8857);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' });
  await ctx.addInitScript(()=>{ Element.prototype.requestFullscreen=()=>Promise.resolve(); Object.defineProperty(document,'fullscreenEnabled',{get:()=>true}); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8857/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.waitForTimeout(400);
  const c=sel=>page.evaluate(s=>{ const r=document.querySelector(s).getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2, r]; }, sel);
  const drag=async(from, x, y)=>{ const [x0,y0]=await c(from); await page.mouse.move(x0,y0); await page.mouse.down(); for(let i=1;i<=10;i++){ await page.mouse.move(x0+(x-x0)*i/10, y0+(y-y0)*i/10); await page.waitForTimeout(16); } await page.mouse.up(); await page.waitForTimeout(250); };
  const slotOf=id=>page.evaluate(i=>{ const e=document.getElementById(i); const s=e.closest('.slot,.side,#bartray,#sl-off'); return s ? s.id : '?'; }, id);
  const menu=()=>page.evaluate(()=>{ const m=document.querySelector('.menu'); return m && [...m.querySelectorAll('button')].map(x=>x.textContent.trim()); });
  const shut=async()=>{ await page.keyboard.press('Escape'); await page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove())); await page.waitForTimeout(100); };

  await page.click('#editbtn'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>!document.querySelector('#eb-bars').hidden), 'modo edición: botón «Barras» en la barra naranja');
  await page.click('#eb-bars'); await page.waitForTimeout(250);
  let s=await page.evaluate(()=>({ top:getComputedStyle(document.querySelector('.top')).display, tray:getComputedStyle(document.querySelector('#bartray')).display, t:document.querySelector('#eb-t').textContent,
    tileBtns:['eb-opt','eb-pin','eb-mv','eb-rm','eb-all'].every(i=>document.getElementById(i).offsetParent===null), its:[...document.querySelectorAll('.bar-it')].map(e=>e.id).join(','),
    fixed:['morebtn','stopall','tport'].every(i=>!document.getElementById(i).classList.contains('bar-it')) }));
  ok(s.top==='flex' && s.tray==='flex' && /iconos de las barras/.test(s.t) && s.tileBtns, '«Barras»: vuelve la barra de arriba, sale la bandeja, se apartan las acciones de las casillas');
  ok(s.fixed && /libbtn/.test(s.its) && /loopbtn/.test(s.its) && /volbox/.test(s.its), 'se pueden mover los iconos, no ⋮, PARAR ni la barra de tiempo ('+s.its+')');
  await page.screenshot({path:SP+'v61-barras.png'});
  // a tap on an icon does not act while arranging
  await page.click('#fsbtn'); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>!window.__fs && arranging && !document.querySelector('.menu')), 'tocar un icono no hace su acción mientras se ordenan las barras');
  // out to the tray
  let [tx,ty]=await c('#bartray'); await drag('#fsbtn', tx-200, ty);
  ok(await slotOf('fsbtn')==='bartray', 'pantalla completa arrastrada a la bandeja');
  ok(await page.evaluate(()=>/se guardan en este dispositivo/.test(document.body.innerText)), 'la primera vez avisa de que las barras son de este dispositivo');
  // from the time bar to the top bar, before the status
  let [sx,sy,sr]=await c('#st'); await drag('#loopbtn', sr.x+4, sy);
  let order=await page.evaluate(()=>[...document.querySelector('#sl-topB').children].map(e=>e.id).join(','));
  ok(/^loopbtn,st\b/.test(order), 'bucle arrastrado a la barra de arriba, antes del estado ('+order+')');
  // from the top to the bottom bar
  let [bx,by,br]=await c('#tabs'); await drag('#libbtn', br.x+br.width-20, by);
  ok(/^sl-bot/.test(await slotOf('libbtn')), 'Fonoteca arrastrada a la barra de abajo ('+await slotOf('libbtn')+')');
  // onto ⋮
  let [mx,my]=await c('#morebtn'); await drag('#undobtn', mx, my);
  ok(await slotOf('undobtn')==='bartray', 'soltar sobre ⋮ la saca de las barras (Deshacer)');
  // PARAR still works while arranging
  await page.click('#stopall'); ok(await page.evaluate(()=>arranging && Bars.editing()), 'PARAR se puede tocar (no se mueve ni deja de funcionar)');
  // leave edit mode
  await page.click('#eb-ok'); await page.waitForTimeout(250);
  s=await page.evaluate(()=>({ e:document.body.classList.contains('barsedit'), fs:getComputedStyle(document.querySelector('#fsbtn')).display, loop:document.querySelector('#loopbtn').closest('.slot').id, tray:getComputedStyle(document.querySelector('#bartray')).display }));
  ok(!s.e && s.fs==='none' && s.loop==='sl-topB' && s.tray==='none', 'al salir: se queda la disposición nueva y desaparece la bandeja');
  await page.click('#morebtn'); await page.waitForTimeout(200); let m=await menu();
  ok(m && m.includes('Pantalla completa') && m.some(x=>/deshacer/i.test(x)), '⋮ ofrece lo que quedó fuera: '+(m&&m.join(' · '))); await shut();
  await page.screenshot({path:SP+'v61-barras-nuevas.png'});
  // kept on this device
  await page.reload(); await page.waitForTimeout(900);
  if(await page.$('#md-local')){ await page.click('#md-local'); await page.waitForTimeout(200); } if(await page.$('#ws-x')){ await page.click('#ws-x'); await page.waitForTimeout(300); }
  ok(await page.evaluate(()=>document.querySelector('#loopbtn').closest('.slot').id==='sl-topB' && document.querySelector('#fsbtn').classList.contains('bar-off')), 'al volver a abrir la app, las barras siguen igual');
  // each screen size has its own
  await page.setViewportSize({ width:412, height:900 }); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>document.querySelector('#loopbtn').closest('.slot').id==='sl-tp'), 'el tamaño de móvil tiene sus propias barras (bucle sigue junto a la barra de tiempo)');
  await page.setViewportSize({ width:1280, height:800 }); await page.waitForTimeout(400);
  // too many icons in the top bar: the last ones go to ⋮ instead of squeezing it
  await page.setViewportSize({ width:700, height:800 }); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>{ const t=document.querySelector('.top'); return t.scrollWidth<=t.clientWidth+1; }), 'ventana estrecha: la barra de arriba no se desborda (lo que no cabe va a ⋮)');
  await page.setViewportSize({ width:1280, height:800 }); await page.waitForTimeout(400);
  // 0.62: side bars on a big screen: while arranging, two places to drop on; a dropped icon makes the bar, an empty one goes
  await page.click('#editbtn'); await page.click('#eb-bars'); await page.waitForTimeout(300);
  let z=await page.evaluate(()=>['#sidel','#sider'].map(i=>{ const r=document.querySelector(i).getBoundingClientRect(); return r.width>30 && r.height>100; }));
  ok(z[0] && z[1], '0.62: al ordenar las barras salen dos huecos, a izquierda y derecha');
  await page.screenshot({path:SP+'v62-huecos.png'});
  let [lx,ly]=await c('#sidel'); await drag('#unibtn', lx, ly);
  ok(await slotOf('unibtn')==='sidel', '0.62: al soltar «Al unísono» en el hueco izquierdo nace una barra lateral');
  let [rx,ry]=await c('#sider'); await drag('#volbox', rx, ry);
  ok(await slotOf('volbox')==='sider', '0.62: y el volumen en el derecho');
  const bw0=await page.evaluate(()=>document.querySelector('#board').getBoundingClientRect().width);
  await page.click('#eb-ok'); await page.waitForTimeout(400);
  z=await page.evaluate(()=>({ l:getComputedStyle(document.querySelector('#sidel')).display, r:getComputedStyle(document.querySelector('#sider')).display, w:document.querySelector('#board').getBoundingClientRect().width, top:document.querySelector('.top').getBoundingClientRect().width }));
  ok(z.l==='flex' && z.r==='flex' && z.w<z.top-80, '0.62: fuera del modo edición se quedan las dos barras laterales, a los lados de las casillas');
  await page.click('#mutebtn'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>!!document.querySelector('.volpop')), '0.62: el altavoz de la barra lateral abre la ventana del volumen'); await shut();
  await page.screenshot({path:SP+'v62-barras-laterales.png'});
  await page.click('#editbtn'); await page.click('#eb-bars'); await page.waitForTimeout(300);
  [tx,ty]=await c('#bartray'); await drag('#volbox', tx-150, ty); await page.click('#eb-ok'); await page.waitForTimeout(400);
  z=await page.evaluate(()=>[getComputedStyle(document.querySelector('#sider')).display, document.body.classList.contains('side-l')]);
  ok(z[0]==='none' && z[1], '0.62: la barra que se queda vacía desaparece (la otra sigue)');
  // restore
  await page.click('#editbtn'); await page.click('#eb-bars'); await page.waitForTimeout(200); await page.click('#bt-reset'); await page.waitForTimeout(250); await page.click('#eb-ok'); await page.waitForTimeout(250);
  ok(await page.evaluate(()=>document.querySelector('#loopbtn').closest('.slot').id==='sl-tp' && !document.querySelector('#fsbtn').classList.contains('bar-off') && document.querySelector('#libbtn').closest('.slot').id==='sl-topA' && !document.body.classList.contains('sidebars')), '«Restaurar las barras» vuelve a las de serie (sin barras laterales)');
  await ctx.close();

  // phone: drag with the finger
  const pc=await b.newContext({ ...devices['Pixel 7'], serviceWorkers:'block', locale:'es-ES' }); const pp=await pc.newPage(); pp.on('pageerror', e=>errs.push(e.message));
  await pp.goto('http://localhost:8857/'); await pp.waitForTimeout(500); await pp.click('#md-local'); await pp.waitForTimeout(200); await pp.click('#ws-x'); await pp.waitForTimeout(400);
  await pp.tap('#editbtn'); await pp.waitForTimeout(200);
  if(await pp.evaluate(()=>document.querySelector('#eb-bars').hidden)){ await pp.tap('#eb-more'); await pp.waitForTimeout(150); await pp.tap('.menu button:has-text("Barras")'); } else await pp.tap('#eb-bars');
  await pp.waitForTimeout(250);
  const cdp=await pc.newCDPSession(pp);
  const pt=sel=>pp.evaluate(s=>{ const r=document.querySelector(s).getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]; }, sel);
  const [x0,y0]=await pt('#st'), [x1,y1]=await pt('#bartray');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0}]});
  for(let i=1;i<=10;i++){ await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-60-x0)*i/10,y:y0+(y1-y0)*i/10}]}); await pp.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await pp.waitForTimeout(300);
  ok(await pp.evaluate(()=>document.querySelector('#st').closest('#bartray')!==null), 'móvil: con el dedo, el estado arrastrado a la bandeja');
  await pp.screenshot({path:SP+'v61-barras-movil.png'});
  // 0.61.1: «Listo» on the right while arranging the bars; «Barras» visible on the phone's orange bar
  ok(await pp.evaluate(()=>{ const ok=document.querySelector('#eb-ok').getBoundingClientRect(), bb=document.querySelector('#eb-bars').getBoundingClientRect(); return ok.left>bb.right-1; }), '0.61.1: con «Barras», «Listo» queda a la derecha');
  // the same buttons on the phone held sideways
  await pp.setViewportSize({ width:915, height:412 }); await pp.waitForTimeout(400);
  ok(await pp.evaluate(()=>document.querySelector('#st').closest('#bartray')!==null && Bars.size()==='low'), '0.61.1: tumbado, el estado también está fuera de las barras (los mismos botones que en vertical)');
  await pp.setViewportSize({ width:412, height:915 }); await pp.waitForTimeout(400);
  // the pencil ends both modes
  await pp.tap('#editbtn'); await pp.waitForTimeout(250);
  ok(await pp.evaluate(()=>!arranging && !Bars.editing()), '0.61.1: el lápiz cierra a la vez las barras y el modo edición');
  await pp.tap('#morebtn'); await pp.waitForTimeout(200);
  const pm=await pp.evaluate(()=>[...document.querySelectorAll('.menu button')].map(x=>x.textContent.trim()));
  ok(pm.includes('Almacenamiento y sesión…'), 'móvil: ⋮ ofrece «Almacenamiento y sesión…»');
  console.log('    ERRORES: '+(errs.length?errs.join(' | '):'ninguno'));
  await b.close(); srv.close();
})();
