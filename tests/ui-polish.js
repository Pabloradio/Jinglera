// 0.53: text of a playing tile stays readable, phone volume window (slider + mute), edit mode beats, nothing moves when tapped
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8851);
  const b=await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] }); const errs=[];
  for(const [label,opt] of [['ordenador',{ viewport:{width:1280,height:800} }],['móvil',devices['Pixel 7']]]){
  const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8851/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav', D+'E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2); await page.waitForTimeout(800);

  // 1. playing tile: the text gets a halo in the opposite colour and the tile is lightened only a little
  await page.evaluate(()=>{ const t=S.pages[0].tiles.find(t=>t.pos===0); const a=S.audios.find(x=>x.id===t.audio)||t; a.color="#e67700"; render(); });
  await page.waitForTimeout(200);
  const id0=await page.evaluate(()=>S.pages[0].tiles.find(t=>t.pos===0).id), tsel=`.tile[data-id="${id0}"]`;
  await page.evaluate(id=>{ Audio_.unlock(); const t=S.pages[0].tiles.find(t=>t.id===id); Audio_.play(t); }, id0);
  await page.waitForTimeout(500); let maxB=1, halo='';
  for(let i=0;i<15;i++){ await page.waitForTimeout(80); const r=await page.evaluate(s=>{ const d=document.querySelector(s); const m=/brightness\(([\d.]+)\)/.exec(d.style.filter||''); return { b:m?+m[1]:1, sh:getComputedStyle(d.querySelector('.nm')).textShadow, pl:d.classList.contains('playing') }; }, tsel); maxB=Math.max(maxB,r.b); if(r.pl) halo=r.sh; }
  ok(/rgba\(0, 0, 0, 0\.85\)|rgb\(0, 0, 0\)/.test(halo), label+': mientras suena, el texto blanco lleva un halo oscuro ('+halo.slice(0,40)+'…)');
  { const t=await page.evaluate(()=>{ const r=()=>[...document.querySelectorAll('#tabs .tab')].map(x=>Math.round(x.getBoundingClientRect().left)+'/'+Math.round(x.getBoundingClientRect().width)).join(' '); return { r:r(), on:!!document.querySelector('#tabs .tab.has-play') }; });
    await page.evaluate(()=>Audio_.stopAll(0)); await page.waitForTimeout(400);
    const t2=await page.evaluate(()=>[...document.querySelectorAll('#tabs .tab')].map(x=>Math.round(x.getBoundingClientRect().left)+'/'+Math.round(x.getBoundingClientRect().width)).join(' '));
    ok(t.on && t.r===t2, label+': el punto rojo del panel que suena no mueve las pestañas ('+t2+')');
    await page.evaluate(id=>{ Audio_.play(S.pages[0].tiles.find(t=>t.id===id)); }, id0); await page.waitForTimeout(300); }
  ok(maxB<=1.23, label+': la casilla que suena se aclara poco (brillo máximo '+maxB+')');
  { const bb=await page.locator(tsel).boundingBox(); await page.screenshot({path:SP+'v53-suena-'+label+'.png', clip:{x:bb.x-6,y:bb.y-6,width:bb.width+12,height:bb.height+12}}); }
  await page.evaluate(()=>Audio_.stopAll(0)); await page.waitForTimeout(300);

  // 2. volume
  const narrow=await page.evaluate(()=>getComputedStyle(document.querySelector('#mvol')).display==='none');
  if(label==='móvil'){
    ok(narrow, 'móvil: la barra de volumen no cabe junto al altavoz');
    await page.tap('#mutebtn'); await page.waitForTimeout(200);
    const v=await page.evaluate(()=>{ const m=document.querySelector('.volpop'); return m && { r:!!m.querySelector('input[type=range]'), mute:m.querySelector('.vp-mute').textContent, muted:document.body.classList.contains('muted') }; });
    ok(v && v.r && /Silenciar/.test(v.mute) && !v.muted, 'móvil: tocar el altavoz abre la barra de volumen y el botón «Silenciar todo» (sin silenciar aún)');
    await page.screenshot({path:SP+'v53-volumen-movil.png'});
    await page.evaluate(()=>{ const r=document.querySelector('.volpop input'); r.value='0.5'; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
    ok(await page.evaluate(()=>set().masterVol===0.5 && document.querySelector('.volpop b').textContent==='50 %'), 'móvil: la barra cambia el volumen general (50 %)');
    await page.tap('.volpop .vp-mute'); await page.waitForTimeout(150);
    const m1=await page.evaluate(()=>({ muted:document.body.classList.contains('muted'), t:document.querySelector('.volpop .vp-mute').textContent }));
    ok(m1.muted && /Volver a oír/.test(m1.t), 'móvil: «Silenciar todo» silencia y el botón pasa a «Volver a oír»');
    await page.evaluate(()=>{ const r=document.querySelector('.volpop input'); r.value='0.8'; r.dispatchEvent(new Event('input')); });
    ok(await page.evaluate(()=>!document.body.classList.contains('muted') && set().masterVol===0.8), 'móvil: mover la barra estando en silencio vuelve a dar sonido');
    await page.evaluate(()=>history.back()); await page.waitForTimeout(300);
    ok(await page.evaluate(()=>!document.querySelector('.volpop')), 'móvil: el botón Atrás cierra la ventana del volumen');
  } else {
    ok(!narrow, 'ordenador: la barra de volumen está junto al altavoz');
    const mb0=await page.evaluate(()=>document.querySelector('#mutebtn').getBoundingClientRect().left);
    await page.click('#mutebtn'); await page.waitForTimeout(150);
    const mb1=await page.evaluate(()=>document.querySelector('#mutebtn').getBoundingClientRect().left);
    ok(Math.abs(mb1-mb0)<3, 'ordenador: al silenciar, el altavoz no se mueve (se puede volver a tocar en el mismo sitio)');
    await page.screenshot({path:SP+'v53-silencio.png', clip:{x:600,y:730,width:680,height:70}});
    ok(await page.evaluate(()=>document.body.classList.contains('muted') && !document.querySelector('.volpop')), 'ordenador: el altavoz silencia directamente');
    await page.click('#mutebtn',{force:true}); await page.waitForTimeout(150);
  }

  // 3. edit mode: every tile beats at the same time, not while dragging
  await page.evaluate(()=>setEditMode(true)); await page.waitForTimeout(200);
  const an=await page.evaluate(()=>[...document.querySelectorAll('.page[data-pi="0"] .tile')].map(t=>getComputedStyle(t).animationName));
  ok(an.length>2 && an.every(n=>/editbeat/.test(n)), label+': en modo edición todas las casillas laten ('+an.length+')');
  const sc=[]; for(let i=0;i<8;i++){ sc.push(await page.evaluate(s=>document.querySelector(s).getBoundingClientRect().width, tsel)); await page.waitForTimeout(110); }
  ok(Math.max(...sc)-Math.min(...sc)>4, label+': el latido se ve (el ancho varía '+Math.round(Math.max(...sc)-Math.min(...sc))+' px)');
  await page.evaluate(()=>document.body.classList.add('tiledrag'));
  ok(await page.evaluate(s=>getComputedStyle(document.querySelector(s)).animationName==='none', tsel), label+': mientras se arrastra, las casillas se quedan quietas');
  await page.evaluate(()=>{ document.body.classList.remove('tiledrag'); setEditMode(false); }); await page.waitForTimeout(150);
  ok(await page.evaluate(s=>getComputedStyle(document.querySelector(s)).animationName==='none', tsel), label+': fuera del modo edición no laten');
  await ctx.close();
  }
  // reduced motion: no beat (the dashed outline stays)
  const ctx=await b.newContext({ viewport:{width:1000,height:700}, serviceWorkers:'block', locale:'es-ES', reducedMotion:'reduce' }); const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8851/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.evaluate(()=>setEditMode(true)); await page.waitForTimeout(150);
  ok(await page.evaluate(()=>getComputedStyle(document.querySelector('.page .tile')).animationName==='none'), 'con «reducir movimiento» del sistema no laten');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
