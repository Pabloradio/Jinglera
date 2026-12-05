// 0.29.4: Google session without the Drive permission
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8791);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
  let scoped=false;
  await ctx.route(/googleapis\.com\/drive/, r=>scoped?r.fallback():r.fulfill({ status:403, contentType:'application/json', body:'{"error":{"code":403,"message":"Request had insufficient authentication scopes."}}' }));
  await ctx.route('https://accounts.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:`window.google=window.google||{}; window.__req=[];
    google.accounts={oauth2:{revoke(){}, hasGrantedAllScopes:(t,s)=>t.scope.includes(s), initTokenClient(cfg){ const tc={ requestAccessToken(o){ window.__req.push(o.prompt);
      const full=window.__req.length>1; setTimeout(()=>tc.callback({access_token:full?'FULL':'BAD',expires_in:3600,scope:full?'openid email https://www.googleapis.com/auth/drive.file':'openid email'}),20); } }; return tc; }}};` }));
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'OLD', e:Date.now()+3600e3 })); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8791/'); await page.waitForTimeout(500);
  await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; DEV.gEmail='x@example.com'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
  await page.waitForTimeout(500);
  const st=await page.evaluate(()=>[status.text, GD.signedIn, (document.querySelector('.banner')||{}).textContent||'']);
  ok(!st[1] && /Conectar/.test(st[2]), 'un 403 «insufficient scopes» pide volver a conectar en vez de «Error al sincronizar»: '+JSON.stringify(st[0]));
  await page.evaluate(()=>{ for(const x of document.querySelectorAll('.banner button')) if(/Conectar/.test(x.textContent)) x.click(); });
  await page.waitForSelector('.scrim h2:has-text("Falta el permiso")'); await page.screenshot({path:SP+'v294-permiso.png'});
  scoped=true; await page.click('.scrim [data-a=yes]');
  await page.waitForFunction(()=>status.state==='ok', null, {timeout:10000}).catch(()=>{});
  const req=await page.evaluate(()=>window.__req);
  ok(req.length===2 && req.every(p=>p==='consent') && await page.evaluate(()=>status.state==='ok' && GD.signedIn), 'se vuelve a pedir con la casilla de Drive (consent) y conecta: '+JSON.stringify(req)+' · '+await page.evaluate(()=>status.text));
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
