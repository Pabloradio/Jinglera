// 0.36: the same file is never added twice to the Fonoteca; repeated audio can be cleaned up; delete and «+ Nuevo panel» on each audio of the Fonoteca
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8821);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8821/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; set().autoDedupe=false; });   // this test is about the manual button (the automatic pass: library-auto-dedupe)
  const pick=async(fn, files)=>{ const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(fn)]); await fc.setFiles(files.map(f=>D+f)); };
  const toasts=()=>page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  await pick(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); }, ['Base.wav','E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2);
  ok(await page.evaluate(()=>S.audios.every(a=>/^[0-9a-f]{32}$/.test(a.srcHash))), 'cada audio nuevo guarda la huella de su archivo (srcHash)');

  // the same file again, to the Fonoteca (with another name too)
  await page.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  await pick(()=>{ pickFiles(true).then(fs=>addToLibrary(fs)); }, ['Base.wav']); await page.waitForTimeout(500);
  let r=await page.evaluate(async()=>{ const b=await IDB.get('blobs', S.audios[1].blobKey); await addToLibrary([new File([b], 'Otro nombre.wav', { type:'audio/wav' })]); return S.audios.length; });
  ok(r===2 && /ya estaban en tu Fonoteca y no se han duplicado/.test(await toasts()), 'volver a cargar el mismo archivo (también con otro nombre): la Fonoteca sigue con '+r+' audios');

  // the same file to another panel: the audio already in the Fonoteca goes there
  await page.evaluate(async()=>{ await addPage('Dos'); });
  await pick(()=>{ pickFiles(true).then(fs=>addFiles(S.pages[1], fs)); }, ['Base.wav','Flojo.wav']);
  await page.waitForFunction(()=>S.pages[1].tiles.length===2);
  r=await page.evaluate(()=>[S.audios.length, S.pages[1].tiles.map(t=>t.name).sort().join(), S.pages[1].tiles.some(t=>t.audio===S.pages[0].tiles.find(x=>x.name==='Base').audio)]);
  ok(r[0]===3 && r[1]==='Base,Flojo' && r[2], 'mismo archivo a otro panel: usa el audio que ya está en la Fonoteca ('+JSON.stringify(r)+')');
  await pick(()=>{ pickFiles(true).then(fs=>addFiles(S.pages[1], fs)); }, ['Base.wav']); await page.waitForTimeout(600);
  ok(await page.evaluate(()=>S.pages[1].tiles.length===2 && S.audios.length===3), 'otra vez al mismo panel: no se repite la casilla');

  // twice in the same batch
  r=await page.evaluate(async()=>{ const b=await IDB.get('blobs', S.audios[0].blobKey); const x=new Blob([await b.arrayBuffer(), new Uint8Array([1,2,3])], { type:'audio/wav' });
    await addToLibrary([new File([x], 'Uno.wav', { type:'audio/wav' }), new File([x], 'Uno bis.wav', { type:'audio/wav' })]); return S.audios.length; });
  ok(r===4, 'el mismo archivo dos veces en la misma carga: entra una sola vez ('+r+' audios)');

  // repeated audio made by older versions: same content, separate files; one on a panel of another show
  await page.evaluate(async()=>{
    const base=S.audios.find(a=>a.name==='Base'), blob=await IDB.get('blobs', base.blobKey);
    for(let i=0;i<2;i++){ const c=newAudio({ name:'Base', file:'Base.wav', size:blob.size }); c.blobKey='u:'+uid(); await IDB.set('blobs', c.blobKey, blob); S.audios.push(c); if(i===0) placeInPanel(c, S.pages[1]); }
    const own=duplicateAudio(S.pages[0].tiles.find(t=>t.name==='Base').id);   // a copy made on purpose: kept
    S.audios.forEach(a=>{ if(a.name==='Base' && a!==own) a.srcHash=''; }); touch(); render();
  });
  const before=await page.evaluate(()=>S.audios.length);
  await page.evaluate(()=>librarySheet()); await page.waitForSelector('#lib-rep:not([hidden])');
  ok(/Hay 2 audio\(s\) repetido\(s\)/.test(await page.$eval('#lib-rep', e=>e.textContent)), 'la Fonoteca avisa de los audios repetidos: «'+(await page.$eval('#lib-rep span', e=>e.textContent))+'»');
  await page.screenshot({ path:SP+'library-duplicates.png' });
  await page.click('#lib-rep-go'); await page.waitForSelector('.scrim [data-a=yes]'); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(400);
  r=await page.evaluate(()=>{ const ids=new Set(S.audios.map(a=>a.id)); return [S.audios.length, S.audios.filter(a=>a.name==='Base').length, allPages().every(p=>p.tiles.every(t=>ids.has(t.audio))), S.pages[1].tiles.length, S.audios.some(a=>/\(2\)/.test(a.name)), document.querySelector('#lib-rep').hidden]; });
  ok(r[0]===before-2 && r[1]===1 && r[2] && r[3]===2 && r[4] && r[5], 'quitar los repetidos: se quedan '+r[0]+' audios, las casillas usan el que queda, la copia hecha a propósito sigue ('+JSON.stringify(r)+')');
  await page.evaluate(()=>undo()); await page.waitForTimeout(200);
  ok(await page.evaluate(n=>S.audios.length===n, before), 'deshacer devuelve los repetidos');
  await page.evaluate(()=>redo()); await page.waitForTimeout(200);

  // delete one audio from its row
  await page.evaluate(()=>{ document.querySelectorAll('.scrim').forEach(s=>s.remove()); librarySheet(); }); await page.waitForTimeout(300);
  const n0=await page.evaluate(()=>S.audios.length);
  await page.click('.lib-row:has(b:text-is("Flojo")) [data-a=del]'); await page.waitForSelector('.scrim [data-a=yes]');
  ok(/Eliminar «Flojo» de Jinglera/.test(await page.evaluate(()=>[...document.querySelectorAll('.scrim h2')].pop().textContent)), 'cada audio de la Fonoteca tiene su botón de eliminar, con confirmación');
  await page.click('.scrim:last-of-type [data-a=yes]'); await page.waitForTimeout(300);
  ok(await page.evaluate(n=>S.audios.length===n-1 && !S.audios.some(a=>a.name==='Flojo') && !allPages().some(p=>p.tiles.some(t=>t.name==='Flojo')) && !document.querySelector('.lib-row:has(b)')?.textContent.includes('Flojo'), n0), 'eliminado de la Fonoteca y de sus casillas');

  // «+ Nuevo panel» on a row
  const pages0=await page.evaluate(()=>S.pages.length);
  await page.click('.lib-row:has(b:text-is("E")) .pnew'); await page.waitForSelector('#pd-in');
  await page.fill('#pd-in', 'Cortinillas'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  r=await page.evaluate(()=>{ const p=S.pages.find(x=>x.name==='Cortinillas'); return [S.pages.length, p && p.tiles.map(t=>t.name).join(), [...document.querySelectorAll('.lib-row:has(.pchip.on)')].some(r=>r.querySelector('b').textContent==='E' && [...r.querySelectorAll('.pchip.on')].some(c=>c.textContent==='Cortinillas'))]; });
  ok(r[0]===pages0+1 && r[1]==='E' && r[2], '«+ Nuevo panel» crea el panel con ese audio y lo marca en la Fonoteca ('+JSON.stringify(r)+')');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
