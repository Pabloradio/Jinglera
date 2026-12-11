// 0.51.1: once opened, the app keeps working when jinglera.com cannot be reached (no answer, or a network that answers
// with its own block page): it opens from its copy, a block page never replaces it, and it is never deleted to «repair» it
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const next=require('./lib/nextver.js')(ROOT), V=next.V;
let mode='ok';   // ok | reset (connection cut) | block (a filter's own page for every address, as some company networks do)
const BLOCK='<html><body><h1>Acceso bloqueado</h1><p>Categoría web no permitida.</p></body></html>';
(async()=>{
  const srv=require('http').createServer((q,r)=>{
    if(mode==='reset') return q.socket.destroy();
    if(mode==='block'){ r.setHeader('content-type','text/html'); return r.end(BLOCK); }
    try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html';
      r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
      const alt=next.body(p); r.end(alt!=null ? alt : fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8789);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, locale:'es-ES' });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  const state=()=>page.evaluate(async()=>({ v:typeof APP_VERSION!=='undefined' ? APP_VERSION : '', board:!!document.querySelector('.top .brand'), keys:await caches.keys(), sw:!!(await navigator.serviceWorker.getRegistration()) })).catch(()=>({ v:'', keys:[] }));
  await page.goto('http://localhost:8789/'); await page.waitForTimeout(800); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>r&&r.active&&r.active.state==='activated'), null, {timeout:20000});
  await page.reload(); await page.waitForTimeout(1500);
  for(const m of ['reset','block']){
    mode=m; await page.reload({timeout:15000}).catch(()=>{}); await page.waitForTimeout(2500);
    const s=await state();
    ok(s.v===V && s.board, (m==='reset'?'sin respuesta de jinglera.com':'con una página de bloqueo en su lugar')+': la app se abre desde su copia ('+s.v+', '+s.keys.join(',')+')');
    await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>{})); await page.waitForTimeout(2000);
    await page.evaluate(()=>checkUpdates()); await page.waitForFunction(()=>document.querySelector('.toast'), null, {timeout:30000}).catch(()=>{});
    const t=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
    ok(/No se ha podido conectar con jinglera.com/.test(t) || (m==='block' && /última versión/.test(t)), '«Comprobar actualizaciones» no estropea nada: «'+t+'»');
    await page.reload({timeout:15000}).catch(()=>{}); await page.waitForTimeout(2000);
    const s2=await state(); ok(s2.v===V && s2.board && s2.keys.includes('jinglera-'+V), 'y sigue abriéndose después ('+s2.keys.join(',')+')');
  }
  // a new release while the network swaps every image for its block page: the new copy is not kept
  mode='ok'; next.on=true; let blockAssets=true;
  srv.removeAllListeners('request');
  srv.on('request',(q,r)=>{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html';
    if(blockAssets && /\.(svg|png|webmanifest)$/.test(p)){ r.setHeader('content-type','text/html'); return r.end(BLOCK); }
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
    try{ const alt=next.body(p); r.end(alt!=null ? alt : fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } });
  await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>{})); await page.waitForTimeout(4000);
  const s3=await state(); ok(!s3.keys.includes('jinglera-'+next.N) && s3.keys.includes('jinglera-'+V), 'una versión nueva descargada con la página de bloqueo en lugar de sus imágenes no se guarda ('+s3.keys.join(',')+')');
  // the copy is not the page's version («repair» case) while jinglera.com is blocked: nothing is deleted
  next.on=false; mode='block'; srv.removeAllListeners('request'); srv.on('request',(q,r)=>{ r.setHeader('content-type','text/html'); r.end(BLOCK); });
  const rep=await page.evaluate(async V=>{ const c=await caches.open('jinglera-0.0.1'), o=await caches.open('jinglera-'+V);
    for(const k of await o.keys()) await c.put(k, await o.match(k)); await caches.delete('jinglera-'+V);
    sessionStorage.removeItem('jg-repairAt'); const r=await repairMismatch(await navigator.serviceWorker.getRegistration());
    return { r, keys:await caches.keys(), sw:!!(await navigator.serviceWorker.getRegistration()) }; }, V);
  ok(rep.r===false && rep.sw && rep.keys.includes('jinglera-0.0.1'), 'con jinglera.com bloqueada no se borra la copia para «repararla» ('+rep.keys.join(',')+')');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close(); process.exit(0);
})();
