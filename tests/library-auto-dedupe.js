// 0.65: repeated audio removed on its own (setting on by default) only when the content is certainly the same; «Deshacer» keeps them; «Ver los repetidos»
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8853);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message)); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8853/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  ok(await page.evaluate(()=>set().autoDedupe===true), '«Quitar solos los audios repetidos» viene activado');
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2);
  // as older versions left them: two copies with the same content on this device (one on a tile of another show), one with only the same name and size
  const make=()=>page.evaluate(async()=>{ document.querySelectorAll('.toast').forEach(t=>t.remove());
    const base=S.audios.find(a=>a.name==='Base'), blob=await IDB.get('blobs', base.blobKey), ids=[];
    for(let i=0;i<2;i++){ const c=newAudio({ name:'Base', file:'Base.wav', size:blob.size }); c.blobKey='u:'+uid(); await IDB.set('blobs', c.blobKey, blob); S.audios.push(c); ids.push(c.id); }
    const other=newShow('Otro'); other.pages[0].tiles.push(new Tile({ audio:ids[0], pos:0 })); S.shows.push(other);
    const g=newAudio({ name:'Base', file:'Base.wav', size:blob.size, blobKey:'' }); S.audios.push(g);
    S.audios.forEach(a=>{ if(a.name==='Base') a.srcHash=''; }); touch(); render(); return ids; });
  const ids=await make();
  // not while something sounds
  await page.evaluate(()=>{ Audio_.play(S.pages[0].tiles.find(t=>t.name==='E')); }); await page.waitForTimeout(200);
  await page.evaluate(()=>autoDedupe()); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>S.audios.filter(a=>a.name==='Base').length===4), 'mientras suena algo no se quita nada (se deja para luego)');
  await page.evaluate(()=>{ Audio_.stopAll(0); clearTimeout(autoDedupe.t); }); await page.waitForTimeout(300);
  await page.evaluate(()=>autoDedupe()); await page.waitForTimeout(500);
  let r=await page.evaluate(ids=>{ const live=new Set(S.audios.map(a=>a.id)); return { base:S.audios.filter(a=>a.name==='Base').length, gone:ids.every(i=>!live.has(i)), other:S.shows.find(x=>x.name==='Otro').pages[0].tiles[0].audio===S.pages[0].tiles.find(t=>t.name==='Base').audio, toast:[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / ') }; }, ids);
  ok(r.base===2 && r.gone && r.other, 'las copias con contenido idéntico se quitan solas; la casilla del otro show pasa al que se queda; la de solo nombre y tamaño sigue ('+JSON.stringify(r)+')');
  ok(/Había 2 audio\(s\) repetido\(s\)/.test(r.toast), 'avisa: «'+r.toast+'»');
  // «Deshacer» brings them back and keeps them
  await page.click('.toast .tact'); await page.waitForTimeout(300);
  r=await page.evaluate(ids=>({ base:S.audios.filter(a=>a.name==='Base').length, keep:ids.every(i=>DEV.dupKeep.includes(i)) }), ids);
  ok(r.base===4 && r.keep, 'Deshacer los recupera y se recuerda ('+JSON.stringify(r)+')');
  await page.evaluate(()=>autoDedupe()); await page.waitForTimeout(400);
  ok(await page.evaluate(()=>S.audios.filter(a=>a.name==='Base').length===4), 'y no se vuelven a quitar solos');
  // the Fonoteca still offers them by hand, with «Ver los repetidos»
  await page.evaluate(()=>librarySheet()); await page.waitForSelector('#lib-rep:not([hidden])');
  await page.click('#lib-rep-see'); await page.waitForSelector('.rp-g');
  r=await page.evaluate(()=>[...document.querySelectorAll('.rp-g')].map(g=>g.textContent).join(' || '));
  ok(/✓ Base/.test(r) && (r.match(/✕ Base/g)||[]).length>=2, '«Ver los repetidos» los enseña antes de quitarlos: '+r);
  await page.screenshot({ path:SP+'library-auto-dedupe.png' });
  await page.click('#rp-x'); await page.click('#lib-close');
  // setting off: nothing on its own
  await page.evaluate(()=>{ DEV.dupKeep=[]; set().autoDedupe=false; }); await page.evaluate(()=>autoDedupe()); await page.waitForTimeout(300);
  ok(await page.evaluate(()=>S.audios.filter(a=>a.name==='Base').length===4), 'con el ajuste desactivado no se quita nada solo');
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close(); srv.close();
})();
