// 0.31.3: received audio already in the Fonoteca is not duplicated (same content, even with another name)
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8799);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8799/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2);
  // a show made elsewhere with the same two audios (one renamed there) plus a new one
  const r=await page.evaluate(async()=>{
    const { zip } = await buildShowZip(PV());
    S.audios[0].file='Base renombrado.wav';   // here it has another name: same content still matches
    await IDB.set('blobs', 'x', new Blob(['x']));
    const p=openCopyFile(new File([zip], 'Recibido.zip', { type:'application/zip' }));
    await new Promise(r=>setTimeout(r,400)); document.querySelector('.scrim [data-a=yes]').click(); await p;
    await new Promise(r=>setTimeout(r,300));
    return [S.audios.length, S.shows.length, [...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / ')];
  });
  ok(r[0]===2 && r[1]===2 && /2 audio\(s\) ya estaban en tu Fonoteca/.test(r[2]), 'show recibido con audios que ya tengo: la Fonoteca sigue con '+r[0]+' audios · «'+r[2].slice(0,140)+'»');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
