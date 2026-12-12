// 0.54: one menu per thing — the panel name opens the panel menu (tap, long press, right click), the show name the show menu
// (also its own button on phones), ⋮ the app menu; on a tablet held upright the panel tabs keep a row of their own
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8853);
  const b=await chromium.launch(); const errs=[];
  const open=async opt=>{ const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    await page.goto('http://localhost:8853/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
    await page.evaluate(()=>{ openShow().name='Mañanas'; renamePage(PV()[0],'Cortinillas'); addPage(); renamePage(PV()[1],'Efectos'); addPage(); renamePage(PV()[2],'Bases'); goPage(0); render(); document.querySelectorAll('.toast').forEach(x=>x.remove()); });
    await page.waitForTimeout(300); return [ctx,page]; };
  const menu=page=>page.evaluate(()=>{ const m=document.querySelector('.menu'); return m ? { t:(m.querySelector('.mh')||{}).textContent||'', b:[...m.querySelectorAll('button')].map(x=>x.textContent) } : null; });
  const shut=page=>page.evaluate(()=>document.querySelectorAll('.menuscrim,.menu').forEach(x=>x.remove()));

  // computer
  let [ctx,page]=await open({ viewport:{width:1280,height:800} });
  await page.click('#pn'); await page.waitForTimeout(200); let m=await menu(page);
  ok(m && /Cortinillas/i.test(m.t) && m.b.includes('Cambiar nombre') && m.b.includes('Eliminar panel…') && !m.b.some(x=>/show/i.test(x)), 'ordenador: tocar el nombre del panel abre su menú, sin cosas del show: '+(m&&m.b.join(' · ')));
  await shut(page); await page.click('#pn', { button:'right' }); await page.waitForTimeout(200); m=await menu(page);
  ok(m && /Cortinillas/i.test(m.t), 'ordenador: clic derecho en el nombre del panel, el mismo menú');
  await shut(page); await page.click('.top .brand', { button:'right' }); await page.waitForTimeout(200); m=await menu(page);
  ok(m && m.b[0]==='Cambiar el nombre del show…', 'ordenador: clic derecho en el show abre el menú del show');
  await shut(page); await page.click('#tabs .tab:nth-child(2)', { button:'right' }); await page.waitForTimeout(200); m=await menu(page);
  ok(m && /Efectos/i.test(m.t) && !m.b.some(x=>/show/i.test(x)), 'ordenador: el menú de la pestaña tampoco tiene cosas del show');
  await shut(page); await page.click('#morebtn'); await page.waitForTimeout(200); m=await menu(page);
  ok(m && m.b.includes('Ajustes') && !m.b.includes('Pantalla completa'), 'ordenador: ⋮ con Ajustes; la pantalla completa sigue en su botón: '+(m&&m.b.join(' · ')));
  await ctx.close();

  // phone (0.55): the show name is in the top bar, the panel name only in the bottom bar; full screen goes into ⋮
  [ctx,page]=await open(devices['Pixel 7']);
  const shn=await page.evaluate(()=>{ const s=document.querySelector('.top .brand .bt'); return s && getComputedStyle(s).display!=='none' && s.textContent; });
  ok(shn==='Mañanas', 'móvil: el nombre del show se ve en la barra de arriba ('+shn+')');
  await page.tap('.top .brand'); await page.waitForTimeout(250); m=await menu(page);
  ok(m && m.b[0]==='Cambiar el nombre del show…', 'móvil: tocar el nombre del show abre el menú del show (no el del panel)');
  await shut(page); await page.tap('#tabs .tab.on'); await page.waitForTimeout(250); m=await menu(page);
  ok(m && /Cortinillas/i.test(m.t), 'móvil: tocar el nombre del panel abierto (abajo) abre el menú del panel');
  await shut(page); await page.tap('#morebtn'); await page.waitForTimeout(250); m=await menu(page);
  ok(m && m.b.includes('Ajustes') && await page.evaluate(()=>getComputedStyle(document.querySelector('#fsbtn')).display==='none') === m.b.includes('Pantalla completa'), 'móvil: ⋮ con Ajustes (y pantalla completa si el navegador la permite): '+(m&&m.b.join(' · ')));
  await page.screenshot({path:SP+'v54-movil-menu.png'});
  await ctx.close();

  // tablet held upright: the tabs are not squeezed out by the time bar and the volume
  [ctx,page]=await open({ viewport:{width:820,height:1180}, isMobile:true, hasTouch:true });
  const t=await page.evaluate(()=>{ const tb=document.querySelector('#tabs'), tp=document.querySelector('#tport'); return { w:tb.clientWidth, full:[...tb.querySelectorAll('.tab:not(.add)')].every(x=>{ const r=x.getBoundingClientRect(), R=tb.getBoundingClientRect(); return r.left>=R.left-1 && r.right<=R.right+1; }), rowT:Math.round(tp.getBoundingClientRect().top), rowB:Math.round(tb.getBoundingClientRect().top) }; });
  ok(t.w>=300 && t.full && t.rowT<t.rowB, 'tablet en vertical: las pestañas tienen sitio ('+t.w+' px, las tres enteras) y la barra de tiempo va en su propia fila encima');
  await page.screenshot({path:SP+'v54-tablet-vertical.png'});
  await ctx.close();
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
