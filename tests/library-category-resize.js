// 0.63: Fonoteca you can widen (its right edge), long names on two lines, and a category chosen by hand for each audio
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8851);
  const b=await chromium.launch(); const errs=[];
  for(const vp of [{width:1280,height:800,name:'ordenador'},{width:390,height:844,name:'móvil',touch:true}]){
  const ctx=await b.newContext({ viewport:{width:vp.width,height:vp.height}, hasTouch:!!vp.touch, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8851/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  // 0.63.1: no footer; help behind ⓘ, copy and free effects in ⋮; an empty Fonoteca offers to add audio or the free effects
  await page.click('#libbtn'); await page.waitForSelector('#libdock');
  let e0=await page.evaluate(()=>({ foot:document.querySelector('#lib-foot').hidden, add:!!document.querySelector('.lib-empty [data-e="add"]'), sfx:!!document.querySelector('.lib-empty [data-e="sfx"]') }));
  ok(e0.foot && e0.add && e0.sfx, vp.name+': Fonoteca vacía: sin pie, con «Añadir audios…» y «Efectos de sonido gratis…» ('+JSON.stringify(e0)+')');
  await page.click('#lib-info'); await page.waitForSelector('.infopop');
  ok(/Arrastra un audio/.test(await page.textContent('.infopop')), vp.name+': la explicación está en el icono ⓘ');
  await page.click('#lib-menu'); await page.waitForSelector('.menu');
  e0=await page.evaluate(()=>[...document.querySelectorAll('.menu button')].map(b=>b.textContent).join('|'));
  ok(/Efectos de sonido gratis/.test(e0) && /Descargar una copia de todo/.test(e0), vp.name+': el menú ⋮ de la Fonoteca: '+e0);
  await page.keyboard.press('Escape'); await page.click('#lib-close'); await page.waitForTimeout(150);
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addToLibrary(fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await page.waitForFunction(()=>S.audios.length===3);
  await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Flojo'); a.name='Cuña de la campaña de Navidad del patrocinador principal'; placeInPanel(a, S.pages[0]); placeInPanel(S.audios.find(a=>a.name==='E'), S.pages[0]); touch(); render(); });
  await page.click('#libbtn'); await page.waitForSelector('#libdock .lib-row'); await page.waitForTimeout(300);
  // long names: up to two lines, the whole name on hover
  let r=await page.evaluate(()=>{ const bb=[...document.querySelectorAll('#libdock .lib-row b')].find(x=>x.textContent.startsWith('Cuña')); const lh=parseFloat(getComputedStyle(bb).lineHeight); return { h:bb.clientHeight, lh, title:bb.title, cut:bb.scrollHeight>bb.clientHeight+1 }; });
  ok(r.h>r.lh*1.5 && r.h<r.lh*2.5 && r.title.startsWith('Cuña de la') && r.title.includes('Navidad'), vp.name+': un nombre largo ocupa dos líneas y se ve entero al pasar el ratón ('+JSON.stringify(r)+')');
  // resizing
  const hb=await page.$('#libdock .lib-resize'); const vis=hb && await hb.isVisible();
  if(!vp.touch){
    ok(vis, vp.name+': el borde derecho de la Fonoteca tiene tirador');
    const w0=await page.evaluate(()=>document.querySelector('#libdock').getBoundingClientRect().width), box=await hb.boundingBox();
    await page.mouse.move(box.x+box.width/2, box.y+box.height/2); await page.mouse.down(); await page.mouse.move(box.x+box.width/2+200, box.y+box.height/2, { steps:6 }); await page.mouse.up(); await page.waitForTimeout(250);
    r=await page.evaluate(()=>({ w:document.querySelector('#libdock').getBoundingClientRect().width, board:document.querySelector('#board').getBoundingClientRect().left, saved:DEV.libW }));
    ok(Math.abs(r.w-(w0+200))<6 && r.board>=r.w-1 && Math.abs(r.saved-r.w)<2, vp.name+': arrastrar el borde ensancha la Fonoteca, el tablero se aparta y el ancho se guarda ('+Math.round(w0)+' → '+JSON.stringify(r)+')');
    r=await page.evaluate(()=>{ const bb=[...document.querySelectorAll('#libdock .lib-row b')].find(x=>x.textContent.startsWith('Cuña')); return bb.clientHeight/parseFloat(getComputedStyle(bb).lineHeight); });
    ok(r<1.5, vp.name+': con la Fonoteca más ancha el nombre cabe en una línea ('+r.toFixed(2)+' líneas)');
    const box2=await hb.boundingBox(); await page.mouse.move(box2.x+box2.width/2, box2.y+box2.height/2); await page.mouse.down(); await page.mouse.move(box2.x+2000, box2.y+box2.height/2, { steps:4 }); await page.mouse.up(); await page.waitForTimeout(200);
    r=await page.evaluate(()=>({ w:document.querySelector('#libdock').getBoundingClientRect().width, board:document.querySelector('#board').getBoundingClientRect().width }));
    ok(r.w<=900 && r.board>=250, vp.name+': no se puede ensanchar tanto que el tablero desaparezca ('+JSON.stringify(r)+')');
    await page.click('#lib-close'); await page.click('#libbtn'); await page.waitForTimeout(200);
    r=await page.evaluate(()=>document.querySelector('#libdock').getBoundingClientRect().width);
    ok(Math.abs(r-Math.min(900,1280-320))<3, vp.name+': al volver a abrirla conserva el ancho ('+r+')');
    await page.dblclick('#libdock .lib-resize'); await page.waitForTimeout(200);
    r=await page.evaluate(()=>({ w:document.querySelector('#libdock').getBoundingClientRect().width, saved:DEV.libW }));
    ok(Math.abs(r.w-420)<3 && !r.saved, vp.name+': doble clic en el borde vuelve al ancho normal ('+JSON.stringify(r)+')');
  } else ok(!vis, vp.name+': en el móvil en vertical no hay tirador (no queda sitio)');
  await page.screenshot({ path:SP+'library-category-'+vp.width+'.png' });
  // category by hand from the Fonoteca: the colour strip is a dropdown
  await page.evaluate(()=>{ set().colorRules.forEach(r=>r.on=true); set().colorRules.push({ id:'cat-cunas', name:'Cuñas', on:true, c:'#2b8a3e', conds:[{t:'between'}] }); touch(); render(); });
  await page.waitForTimeout(150);
  const row='.lib-row[data-k="'+await page.evaluate(()=>S.audios.find(a=>a.name==='Base').id)+'"]';
  r=await page.evaluate(sel=>[...document.querySelector(sel+' .lib-cat').options].map(o=>o.textContent).join('|'), row);
  ok(r.includes('Sin categoría') && r.includes('Cuñas') && r.includes('Cortos'), vp.name+': el color de cada audio abre la lista de categorías ('+r+')');
  await page.evaluate(()=>{ S.audios.find(a=>a.name==='Base').color='#c92a2a'; touch(); render(); });
  await page.selectOption(row+' .lib-cat', 'cat-cunas'); await page.waitForTimeout(150);
  r=await page.evaluate(sel=>{ const a=S.audios.find(a=>a.name==='Base'); return { cat:a.cat, color:a.color, sw:getComputedStyle(document.querySelector(sel+' .sw0')).backgroundColor, tile:tileColor(a) }; }, row);
  ok(r.cat==='cat-cunas' && r.color==='' && r.sw==='rgb(43, 138, 62)' && r.tile==='#2b8a3e', vp.name+': elegir «Cuñas» le da su color (el color a mano se quita) ('+JSON.stringify(r)+')');
  ok(await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Base'); return ruleFor(a).id==='cat-cunas'; }), vp.name+': una categoría sin condiciones sirve para asignarla a mano');
  // filter
  await page.selectOption('#lib-f', 'cat:cat-cunas'); await page.waitForTimeout(150);
  r=await page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-row b')].map(x=>x.textContent).join('|'));
  ok(r==='Base', vp.name+': el filtro «Cuñas» muestra solo los de esa categoría ('+r+')');
  await page.selectOption('#lib-f', 'all'); await page.waitForTimeout(100);
  await page.evaluate(()=>undo()); await page.waitForTimeout(150);
  r=await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Base'); return [a.cat, a.color]; });
  ok(r[0]==='' && r[1]==='#c92a2a', vp.name+': deshacer devuelve la categoría y el color de antes ('+r+')');
  // disabled category: the hand-picked one does not apply
  await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Base'); a.cat='cat-cunas'; a.color=''; set().colorRules.find(x=>x.id==='cat-cunas').on=false; touch(); render(); });
  ok(await page.evaluate(()=>{ const r=ruleFor(S.audios.find(a=>a.name==='Base')); return !r || r.id!=='cat-cunas'; }), vp.name+': una categoría desactivada no colorea');
  await page.evaluate(()=>{ set().colorRules.find(x=>x.id==='cat-cunas').on=true; touch(); render(); });
  // the jingle's options: «Categoría»
  await page.click('#lib-close');
  await page.evaluate(()=>{ tileSheet(S.pages[0].tiles.find(t=>t.name==='E').id); }); await page.waitForSelector('#te-cat');
  await page.selectOption('#te-cat', 'cat-cunas'); await page.waitForTimeout(100);
  r=await page.evaluate(()=>document.querySelector('#te-why').textContent);
  ok(/categoría «Cuñas»/.test(r), vp.name+': en las opciones del jingle se elige la categoría y dice de dónde sale el color ('+r+')');
  await page.click('#te-ok'); await page.waitForTimeout(150);
  r=await page.evaluate(()=>{ const t=S.pages[0].tiles.find(t=>t.name==='E'); const el=document.querySelector('#board .tile[data-id="'+t.id+'"]'); return { cat:t.A.cat, json:(()=>{ const c=JSON.parse(JSON.stringify({ app:'jinglera', version:3, settings:S.settings, audios:S.audios, shows:S.shows })); normalizeState(c); return JSON.stringify(c.audios.find(a=>a.id===t.audio).cat); })() }; });
  ok(r.cat==='cat-cunas' && r.json==='"cat-cunas"', vp.name+': la categoría se guarda con el audio ('+JSON.stringify(r)+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>S.pages[0].tiles.find(t=>t.name==='E').A.cat===''), vp.name+': y se puede deshacer');
  await ctx.close();
  }
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close(); srv.close();
})();
