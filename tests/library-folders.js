// 0.66: Fonoteca folders (a path on each audio), folders kept from a dropped/picked folder tree and written as real folders in the .zip, new orders
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8854);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES', acceptDownloads:true }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8854/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  // a folder tree dropped on the Fonoteca (as a drop gives it: entries with their full path)
  await page.click('#libbtn'); await page.waitForSelector('#libdock');
  ok(await page.evaluate(()=>document.querySelector('#lib-d').hidden), 'sin carpetas, el selector de carpeta no ocupa sitio');
  const bufs={}; for(const n of ['Base.wav','E.wav','Flojo.wav']) bufs[n]=[...fs.readFileSync(D+n)];
  await page.evaluate(async bufs=>{
    const file=(n,p)=>{ const f=new File([new Uint8Array(bufs[n])], n, { type:'audio/wav' }); f._path=p; return f; };
    await addAudioFiles('lib', [file('Base.wav','Mis jingles/Cuñas/Navidad/Base.wav'), file('E.wav','Mis jingles/Cuñas/E.wav'), file('Flojo.wav','Mis jingles/Flojo.wav')]);
  }, bufs);
  await page.waitForFunction(()=>S.audios.length===3); await page.waitForTimeout(300);
  // the «create panels?» question for subfolders may appear: answer no
  if(await page.$('.scrim [data-a=no]')) await page.click('.scrim [data-a=no]');
  let r=await page.evaluate(()=>S.audios.map(a=>a.name+'='+a.folder).sort().join(', '));
  ok(r==='Base=Mis jingles/Cuñas/Navidad, E=Mis jingles/Cuñas, Flojo=Mis jingles', 'soltar un árbol de carpetas crea las mismas carpetas en la Fonoteca ('+r+')');
  ok(await page.evaluate(()=>S.audios.every(a=>a.addedAt>Date.now()-60000)), 'cada audio nuevo guarda cuándo se añadió');
  r=await page.evaluate(()=>[...document.querySelectorAll('#lib-d option')].map(o=>o.textContent.trim()).join('|'));
  ok(/Todas las carpetas\|Sin carpeta\|📁 Mis jingles\|.*📁 Cuñas\|.*📁 Navidad/.test(r), 'el selector lista las carpetas con sus subcarpetas: '+r);
  await page.selectOption('#lib-d', 'Mis jingles/Cuñas'); await page.waitForTimeout(150);
  r=await page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-row')].map(x=>x.querySelector('b').textContent+'('+x.querySelector('.t span').textContent+')').join(', '));
  ok(/^Base\(▸ Navidad/.test(r) && /E\(/.test(r) && !/Flojo/.test(r), 'una carpeta enseña sus audios y los de sus subcarpetas: '+r);
  // move to a new folder with «Carpeta…»
  await page.selectOption('#lib-d', '*'); await page.waitForTimeout(100);
  const key=n=>page.evaluate(n=>S.audios.find(a=>a.name===n).id, n);
  await page.click('#lib-sel'); await page.click('#libdock .lib-row[data-k="'+await key('Flojo')+'"] .t'); await page.click('#lf-dir'); await page.waitForSelector('.menu');
  await page.click('.menu button:has-text("Nueva carpeta")'); await page.waitForSelector('.scrim input'); await page.fill('.scrim input', 'Bases'); await page.click('.scrim .btn.pri'); await page.waitForTimeout(200);
  ok(await page.evaluate(()=>S.audios.find(a=>a.name==='Flojo').folder==='Bases'), '«Carpeta…» → «Nueva carpeta…» mete los marcados en ella');
  await page.evaluate(()=>undo()); await page.waitForTimeout(100);
  ok(await page.evaluate(()=>S.audios.find(a=>a.name==='Flojo').folder==='Mis jingles'), 'y se deshace');
  await page.click('#lf-x');
  // rename and remove a folder from ⋮
  await page.selectOption('#lib-d', 'Mis jingles/Cuñas'); await page.click('#lib-menu'); await page.click('.menu button:has-text("Cambiar el nombre")');
  await page.waitForSelector('.scrim input'); await page.fill('.scrim input', 'Mis jingles/Promos'); await page.click('.scrim .btn.pri'); await page.waitForTimeout(200);
  r=await page.evaluate(()=>S.audios.map(a=>a.name+'='+a.folder).sort().join(', '));
  ok(r==='Base=Mis jingles/Promos/Navidad, E=Mis jingles/Promos, Flojo=Mis jingles', 'renombrar una carpeta lleva sus subcarpetas ('+r+')');
  await page.click('#lib-menu'); await page.click('.menu button:has-text("Quitar la carpeta")'); await page.waitForTimeout(200);
  r=await page.evaluate(()=>S.audios.map(a=>a.name+'='+a.folder).sort().join(', '));
  ok(r==='Base=Mis jingles/Navidad, E=Mis jingles, Flojo=Mis jingles', 'quitar una carpeta deja sus audios en la de arriba ('+r+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(100);
  // orders
  await page.selectOption('#lib-d', '*');
  await page.evaluate(()=>{ const t=Date.now(); S.audios.find(a=>a.name==='E').addedAt=t+5000; S.audios.find(a=>a.name==='Flojo').addedAt=0; DEV.played={}; DEV.played[S.audios.find(a=>a.name==='Flojo').id]=t; });
  const names=()=>page.evaluate(()=>[...document.querySelectorAll('#libdock .lib-row b')].map(x=>x.textContent).join(','));
  await page.selectOption('#lib-o', 'added'); await page.waitForTimeout(100); r=await names();
  ok(r==='E,Base,Flojo', 'añadidos hace poco: el más nuevo primero, los sin fecha al final ('+r+')');
  await page.selectOption('#lib-o', 'played'); await page.waitForTimeout(100); r=await names();
  ok(r.startsWith('Flojo'), 'sonados hace poco: primero el último que sonó ('+r+')');
  await page.selectOption('#lib-o', 'size'); await page.waitForTimeout(100); r=await names();
  const bySize=await page.evaluate(()=>[...S.audios].sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name)).map(a=>a.name).join(','));
  ok(r===bySize, 'por tamaño: el más grande primero ('+r+')');
  await page.evaluate(()=>{ Audio_.play(S.audios.find(a=>a.name==='Base')); }); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>!!DEV.played[S.audios.find(a=>a.name==='Base').id]), 'al sonar, se apunta cuándo (en este dispositivo)');
  await page.evaluate(()=>Audio_.stopAll(0));
  // the .zip: real folders
  await page.click('#lib-menu');
  const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}), page.click('.menu button:has-text("Descargar una copia de todo")')]);
  const zp=SP+'folders.zip'; await dl.saveAs(zp);
  const list=require('child_process').execSync('python3 -c "import zipfile,sys; print(\'\\n\'.join(zipfile.ZipFile(sys.argv[1]).namelist()))" '+zp).toString();
  ok(/Jinglera\/Fonoteca\/Mis jingles\/Promos\/Navidad\/Base\.wav/.test(list) && /Jinglera\/Fonoteca\/Mis jingles\/Promos\/E\.wav/.test(list) && /Jinglera\/Fonoteca\/Mis jingles\/Flojo\.wav/.test(list), 'la copia .zip lleva las carpetas como carpetas de verdad:\n'+list.split('\n').filter(x=>/wav/.test(x)).join('\n'));
  // the same .zip opened elsewhere restores the folders
  r=await page.evaluate(async()=>{ const st=JSON.parse(JSON.stringify(S)); const c={...st}; normalizeState(c); return c.audios.map(a=>a.name+'='+a.folder).sort().join(', '); });
  ok(/Base=Mis jingles\/Promos\/Navidad/.test(r), 'la carpeta se guarda con el audio ('+r+')');
  await page.screenshot({ path:SP+'library-folders.png' });
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close(); srv.close();
})();
