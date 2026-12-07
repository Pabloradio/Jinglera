// 0.35.7: «Guardar como…» — a copy of a show under another name, opened on the same panel; the original stays as it was
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8812);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['mac',{ viewport:{width:1280,height:800} }],['android',devices['Pixel 7']]]){
    const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    await page.goto('http://localhost:8812/'); await page.waitForTimeout(600);
    await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
    const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
    await page.waitForFunction(()=>S.pages[0].tiles.length===3);
    await page.evaluate(()=>{ openShow().name='Mañanas'; const p=newPage('Cuñas'); p.tiles.push(newTile(S.audios[0], 0)); openShow().pages.push(p); touch(); render(); goPage(1, false); });
    // logo menu → Shows › → «Guardar como…»
    await page.click('.top .brand'); await page.click('.menu button:has-text("Shows")');
    const m=await page.$$eval('.menu button', e=>e.map(x=>x.textContent));
    ok(m.includes('Guardar como…'), label+': Shows › tiene «Guardar como…»: '+m.join(' · '));
    await page.click('.menu button:has-text("Guardar como…")'); await page.waitForTimeout(150);
    const [h,v]=await page.evaluate(()=>[document.querySelector('.scrim h2:last-of-type') && [...document.querySelectorAll('.scrim h2')].pop().textContent, document.querySelector('#pd-in').value]);
    ok(h==='Guardar el show «Mañanas» como' && v==='Mañanas (2)', label+': pide el nombre «'+h+'», propone «'+v+'»');
    await page.screenshot({path:SP+'v357-guardar-como-'+label+'.png'});
    await page.fill('#pd-in','Mañanas verano'); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(300);
    const r=await page.evaluate(()=>{ const o=S.shows.find(s=>s.name==='Mañanas'), c=openShow();
      return { n:S.shows.length, open:c.name, cur, bt:document.querySelector('.top .brand .bt').textContent,
        samePanels:JSON.stringify(o.pages.map(p=>[p.name,p.rows,p.cols,p.tiles.map(t=>[t.pos,t.audio,t.pinned])]))===JSON.stringify(c.pages.map(p=>[p.name,p.rows,p.cols,p.tiles.map(t=>[t.pos,t.audio,t.pinned])])),
        newIds:c.id!==o.id && c.pages.every((p,i)=>p.id!==o.pages[i].id && p.tiles.every((t,j)=>t.id!==o.pages[i].tiles[j].id)), audios:S.audios.length,
        toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ') }; });
    ok(r.n===2 && r.open==='Mañanas verano' && r.bt==='Mañanas verano' && r.cur===1, label+': se abre la copia «'+r.open+'» en el mismo panel ('+(r.cur+1)+')');
    ok(r.samePanels && r.newIds && r.audios===3, label+': la copia tiene los mismos paneles y casillas (ids nuevos) y la Fonoteca no se duplica ('+r.audios+' audios)');
    ok(/Ahora estás en «Mañanas verano»\. «Mañanas» queda como estaba\./.test(r.toast), label+': aviso «'+r.toast+'»');
    // editing the copy leaves the original untouched
    const e=await page.evaluate(()=>{ PV()[0].tiles.pop(); openShow().pages.pop(); touch(); render();
      const o=S.shows.find(s=>s.name==='Mañanas'); return [openShow().pages.length, openShow().pages[0].tiles.length, o.pages.length, o.pages[0].tiles.length]; });
    ok(e.join()==='1,2,2,3', label+': cambiar la copia no toca el original (copia '+e[0]+' panel/'+e[1]+' casillas; original '+e[2]+'/'+e[3]+')');
    // Shows window: «Guardar como…» on another show; a name already used asks again
    await page.evaluate(()=>showsSheet()); await page.waitForTimeout(200);
    const btns=await page.$$eval('#ss-l .pl-row', rows=>rows.map(r=>r.querySelector('.t').textContent+': '+[...r.querySelectorAll('button')].map(x=>x.textContent).join('/')));
    ok(btns.every(x=>x.includes('Guardar como…') && !x.includes('Duplicar')), label+': ventana Shows → '+btns.join(' · '));
    await page.locator('#ss-l .pl-row').filter({ has: page.locator('.t', { hasText:/^Mañanas$/ }) }).locator('[data-a=dup]').click(); await page.waitForTimeout(150);
    ok(await page.inputValue('#pd-in')==='Mañanas (2)', label+': desde la ventana Shows propone «Mañanas (2)»');
    await page.fill('#pd-in','  mañanas VERANO '); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(150);
    const h2=await page.evaluate(()=>[...document.querySelectorAll('.scrim h2')].pop().textContent);
    ok(h2==='Ya hay un show «mañanas VERANO»: elige otro nombre' && await page.$('#pd-in'), label+': nombre repetido → «'+h2+'»');
    await page.fill('#pd-in','Mañanas invierno'); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(300);
    const r2=await page.evaluate(()=>[S.shows.map(s=>s.name).sort().join(','), openShow().name, cur, openShow().pages.length]);
    ok(r2[0]==='Mañanas,Mañanas invierno,Mañanas verano' && r2[1]==='Mañanas invierno' && r2[2]===0 && r2[3]===2, label+': copia de un show cerrado: '+JSON.stringify(r2));
    // undo removes the copy; cancel creates nothing
    await page.evaluate(()=>undo()); await page.waitForTimeout(200);
    const u=await page.evaluate(()=>S.shows.map(s=>s.name).sort().join(','));
    ok(u==='Mañanas,Mañanas verano', label+': Deshacer quita la copia: '+u);
    await page.evaluate(()=>{ saveShowAsDlg(S.shows[0]); }); await page.waitForTimeout(150); await page.click('.scrim [data-a=no]'); await page.waitForTimeout(150);
    ok(await page.evaluate(()=>S.shows.length)===2, label+': Cancelar no crea nada');
    if(label==='mac'){ // saved: it is still there after reloading
      await page.waitForTimeout(1200); await page.reload(); await page.waitForTimeout(1200);
      const z=await page.evaluate(()=>S.shows.map(s=>s.name+':'+s.pages.length+'/'+s.pages[0].tiles.length).sort().join(', '));
      ok(z==='Mañanas verano:1/2, Mañanas:2/3', label+': tras recargar: '+z);
    }
    await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
