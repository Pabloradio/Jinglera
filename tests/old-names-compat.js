// 0.35: English names in the code; what users already have (links, backup and show .zip files, device settings) still works
const fs=require('fs'); const { chromium } = require('playwright');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8810);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8810/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===2);
  // links: new and old
  const links=await page.evaluate(()=>{ const r=[]; for(const h of ['#receive=AbC123&show=La%20ma%C3%B1ana','#recibir=XyZ789']){ history.replaceState(null,'',location.pathname+h); takeReceiveLink(); r.push(receiveId+'|'+receiveName); } receiveId=''; return r; });
  ok(links[0]==='AbC123|La mañana' && links[1]==='XyZ789|', 'enlaces nuevos (#receive=) y antiguos (#recibir=): '+links.join(' · '));
  // a show .zip written today has show.json; one from before 0.35 has copia.json: both open
  const r=await page.evaluate(async()=>{
    const out=[];
    const { zip } = await buildShowZip(PV());
    const names=(await readZip(zip)).map(e=>e.path); out.push(names.some(n=>/show\.json$/.test(n)));
    // rewrite it the old way
    const entries=await readZip(zip); const files=[];
    for(const e of entries) files.push({ path:e.path.replace(/show\.json$/,'copia.json'), data:e.blob });
    const old=await makeZip(files);
    const p=openCopyFile(new File([old],'Viejo.zip',{type:'application/zip'})); await new Promise(r=>setTimeout(r,400)); document.querySelector('.scrim [data-a=yes]').click(); await p;
    out.push(S.shows.length);
    return out; });
  ok(r[0]===true && r[1]===2, 'show.zip nuevo con show.json; uno antiguo con copia.json se abre igual (shows: '+r[1]+')');
  // device setting stored under the old name
  const g=await page.evaluate(async()=>{ await IDB.set('kv','device', Object.assign({}, DEV, { gFonoId:'OLD1', gLibraryId:'' })); return true; });
  await page.reload(); await page.waitForTimeout(800);
  ok(await page.evaluate(()=>DEV.gLibraryId==='OLD1' && !('gFonoId' in DEV)), 'el ajuste de este dispositivo guardado con el nombre antiguo se lee con el nuevo');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
