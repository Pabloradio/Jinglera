// The website as Cloudflare serves it (site/: Workers static assets, tools/build_site.py): same addresses as GitHub Pages
// (no «.html» redirects), security headers, nothing but the website published, the app and its service worker work.
// Without SITE_URL it runs the site locally with Wrangler (needs `cd server && npm ci` once).
// SITE_URL=https://jinglera.com node tests/site-cloudflare.js   checks the real site (after a release or the move).
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
const { spawn, execFileSync } = require('child_process');
const ROOT=path.resolve(__dirname,'..');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
let V, META;
const readPage=html=>{ V=/APP_VERSION = "([^"]+)"/.exec(html)[1];
  META=/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)[1]; };
(async()=>{
  // A published site is checked against its own page (another release may have gone out since this checkout)
  readPage(process.env.SITE_URL ? await (await fetch(process.env.SITE_URL.replace(/\/$/,'')+'/index.html')).text()
                                 : fs.readFileSync(ROOT+'/index.html','utf8'));
  let base=process.env.SITE_URL, dev=null;
  if(!base){
    execFileSync('python3', [ROOT+'/tools/build_site.py'], { stdio:'ignore' });
    const port=8797; base='http://127.0.0.1:'+port;
    dev=spawn(ROOT+'/server/node_modules/.bin/wrangler', ['dev','--port',String(port),'--ip','127.0.0.1'],
      { cwd:ROOT+'/site', stdio:'ignore', env:{ ...process.env, NO_PROXY:'*', no_proxy:'*' }, detached:true });
    process.on('exit', ()=>{ try{ process.kill(-dev.pid); }catch(e){} });   // also when a check throws
    for(let i=0;i<60;i++){ try{ await fetch(base+'/sw.js'); break; }catch(e){ await new Promise(r=>setTimeout(r,500)); } }
  }
  base=base.replace(/\/$/,'');
  const get=u=>fetch(base+u, { redirect:'manual' });
  // 1. Every address the app, its links and the service worker use answers directly (no redirect)
  for(const u of ['/','/?shared=1','/index.html','/app-'+V+'.html','/sw.js','/manifest.webmanifest','/acerca.html',
                  '/privacidad.html','/condiciones.html','/en/privacidad.html','/eu/acerca.html','/assets/logo.svg',
                  '/assets/icon-512.png','/assets/sfx/applause.mp3']){
    const r=await get(u); ok(r.status===200, u+' → '+r.status); await r.arrayBuffer(); }
  // 2. Only the website is published, not sources, tests, tools or the server's code
  for(const u of ['/src/Jinglera.artifact.html','/tests/run.sh','/tools/build.py','/server/src/index.js','/server/wrangler.toml',
                  '/i18n/keys.json','/.github/workflows/server.yml','/site/wrangler.toml']){
    const r=await get(u); ok(r.status===404, u+' no se publica ('+r.status+')'); await r.arrayBuffer(); }
  // 3. Security headers; the CSP header is the page's own policy plus frame-ancestors
  { const r=await get('/'); const h=r.headers; await r.arrayBuffer();
    // wrangler dev rewrites the site's own address (https://jinglera.com, a route of the Worker) to the local one
    const cspH=(h.get('content-security-policy')||'').split(dev?base:'\0').join('https://jinglera.com');
    ok(cspH===META+"; frame-ancestors 'none'", 'CSP de la cabecera = la de la página + frame-ancestors');
    ok(/max-age=\d+/.test(h.get('strict-transport-security')||''), 'HSTS: '+h.get('strict-transport-security'));
    ok(h.get('x-content-type-options')==='nosniff', 'nosniff');
    ok(!!h.get('referrer-policy') && !!h.get('permissions-policy'), 'Referrer-Policy y Permissions-Policy');
    ok(/microphone=\(self\)/.test(h.get('permissions-policy')||''), 'micrófono permitido a la propia página («Buscar salidas»)');
    ok(h.get('access-control-allow-origin')===null, 'sin Access-Control-Allow-Origin: * (GitHub lo ponía)');
    ok(/no-transform/.test(h.get('cache-control')||''), 'no-transform: Cloudflare no cambia la página ('+h.get('cache-control')+')');
    { const t=await (await fetch(base+'/', { headers:{ accept:'text/html', 'user-agent':'Mozilla/5.0 Chrome/140' } })).text();
      ok(!/cloudflareinsights/.test(t), 'sin el contador de visitas de Cloudflare en la página'); }
    const s=await get('/sw.js'); await s.arrayBuffer();
    ok(/no-cache/.test(s.headers.get('cache-control')||''), 'sw.js sin caché: '+s.headers.get('cache-control')); }
  // 4. In a browser: the app starts with no CSP complaints, the service worker installs and the app opens offline
  const b=await chromium.launch(); const errs=[], csp=[];
  const ctx=await b.newContext({ locale:'es-ES' }); const page=await ctx.newPage();
  page.on('pageerror', e=>errs.push(e.message));
  page.on('console', m=>{ if(/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
  // the app installs its service worker only on https or «localhost» (not 127.0.0.1)
  await page.goto(base.replace('//127.0.0.1:','//localhost:')+'/'); await page.waitForTimeout(2500);
  ok(await page.evaluate(()=>APP_VERSION)===V, 'la app arranca ('+V+')');
  ok(await page.evaluate(()=>document.querySelector('#app').children.length>0), 'la app se dibuja');
  const active=await page.waitForFunction(()=>navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active&&r.active.state==='activated')),
    null, {timeout:30000, polling:300}).then(()=>true, ()=>false);
  ok(active && (await page.evaluate(()=>caches.keys())).includes('jinglera-'+V), 'service worker instalado con la caché '+V);
  await ctx.setOffline(true); await page.reload(); await page.waitForTimeout(1500);
  ok(await page.evaluate(()=>APP_VERSION)===V, 'sin red, la app abre desde la caché');
  ok(csp.length===0, 'ningún bloqueo de la CSP'+(csp.length?': '+csp.slice(0,3).join(' | '):''));
  await b.close();
  console.log('ERRORES: '+(errs.length?errs.join(' | '):'ninguno'));
  process.exit(0);
})().catch(e=>{ console.log('FAIL '+e.stack); process.exit(1); });
