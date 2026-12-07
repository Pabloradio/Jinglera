// 0.35.2–0.35.4: a stale copy of the page (GitHub's CDN right after a release) must not leave a device stuck on an old version
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
let stale=false;   // true: «index.html» and «./» (with any ?query) answer with an older page, as GitHub's CDN in the minutes after a release
let badApp=false, swExtra='', blockSw=false;   // badApp: even app-VERSION.html is wrong, so the update cannot install
const V=/APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(ROOT+'/index.html','utf8'))[1];
const OLD=fs.readFileSync(ROOT+'/index.html','utf8').replace('APP_VERSION = "'+V+'"','APP_VERSION = "0.0.1"');
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ const [p0,qs]=q.url.split('?'); let p=p0; if(p.endsWith('/')) p+='index.html';
    r.setHeader('content-type', p.endsWith('.js')?'text/javascript':p.endsWith('.webmanifest')?'application/manifest+json':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.setHeader('cache-control','no-store');
    if(p==='/sw.js' && blockSw){ r.statusCode=503; return r.end(); }
    if(p==='/index.html' && stale) return r.end(OLD);
    if(p==='/app-'+V+'.html' && badApp) return r.end(OLD);
    let body=fs.readFileSync(ROOT+p); if(p==='/sw.js') body=Buffer.concat([body, Buffer.from(swExtra)]); r.end(body); }catch(e){ r.statusCode=404; r.end(); } }).listen(8798);
  const b=await chromium.launch(); const errs=[];
  const ver=p=>p.evaluate(()=>APP_VERSION);
  const installed=p=>p.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active&&r.active.state==='activated'&&!r.installing)), null, {timeout:30000, polling:300}).catch(()=>{});
  // 1. The service worker installs while the CDN still hands out the old page: it must keep the new one
  { const ctx=await b.newContext({ locale:'es-ES' }); const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    stale=true; await page.goto('http://localhost:8798/');
    await installed(page); await page.waitForTimeout(3000); await page.reload(); await page.waitForTimeout(1500);
    const keys=await page.evaluate(()=>caches.keys());
    ok(await ver(page)===V && keys.includes('jinglera-'+V), 'con la página vieja en la red, la app instalada es la '+V+' ('+await ver(page)+', '+keys.join(',')+')');
    await ctx.close(); }
  // 2. A device already stuck (old page inside the new service worker's copy) repairs itself on opening
  { const ctx=await b.newContext({ locale:'es-ES' }); const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    stale=false; await page.goto('http://localhost:8798/');
    await installed(page); await page.waitForTimeout(3000); await page.reload(); await page.waitForTimeout(1000);
    await page.evaluate(async([V,OLD])=>{ const c=await caches.open('jinglera-'+V);
      for(const u of ['./','index.html']) await c.put(u, new Response(OLD,{headers:{'content-type':'text/html; charset=utf-8'}})); }, [V,OLD]);
    await page.reload().catch(()=>{});
    await page.waitForFunction(v=>window.APP_VERSION===v || (typeof APP_VERSION!=='undefined' && APP_VERSION===v), V, {timeout:20000}).catch(()=>{});
    await page.waitForTimeout(2000);
    const keys=await page.evaluate(()=>caches.keys());
    ok(await ver(page)===V, 'un dispositivo atascado con la página vieja se repara solo al abrir: '+await ver(page));
    await installed(page); await page.waitForTimeout(3000); await page.reload(); await page.waitForTimeout(1500);
    ok(await ver(page)===V && await page.evaluate(()=>!!navigator.serviceWorker.controller), 'y sigue en la '+V+' sirviéndose desde la copia instalada ('+keys.join(',')+')');
    await ctx.close(); }
  // 3. A new version that cannot be installed: «Comprobar actualizaciones» says so instead of «you have the latest»
  { const ctx=await b.newContext({ locale:'es-ES' }); const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
    stale=false; await page.goto('http://localhost:8798/'); await installed(page); await page.waitForTimeout(3000); await page.reload(); await page.waitForTimeout(1500);
    badApp=true; swExtra='\n// v-next';
    await page.evaluate(()=>{ checkUpdates(); });
    await page.waitForFunction(()=>/no se ha podido descargar|última versión/.test([...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' ')), null, {timeout:30000}).catch(()=>{});
    const t=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
    ok(/no se ha podido descargar/.test(t), 'si la versión nueva no se puede instalar, «Comprobar actualizaciones» lo dice: «'+t+'»');
    badApp=false; swExtra='';
    // 4. jinglera.com cannot be reached for the check (a company network that blocks it): it says so
    blockSw=true; await page.evaluate(()=>document.querySelectorAll('.toast').forEach(x=>x.remove()));
    await page.evaluate(()=>{ checkUpdates(); });
    await page.waitForFunction(()=>document.querySelector('.toast'), null, {timeout:20000}).catch(()=>{});
    const t2=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
    ok(/No se ha podido conectar con jinglera.com/.test(t2), 'sin poder llegar a jinglera.com, «Comprobar actualizaciones» lo dice: «'+t2+'»');
    blockSw=false; await ctx.close(); }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
