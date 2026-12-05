// 0.29.1: losing and getting back the network with Google Drive
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8789);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ ...devices['Pixel 7'], serviceWorkers:'block', locale:'es-ES' });
  // Google's script fails the first time (no network at start), then loads
  let gsiHits=0, OFF=false; await route(ctx); await ctx.route(/googleapis\.com/, r=>OFF?r.abort('internetdisconnected'):r.fallback());
  await ctx.route('https://accounts.google.com/**', r=>{ if(++gsiHits===1) return r.abort(); return r.fallback(); });
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8789/'); await page.waitForTimeout(500);
  await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
  await page.waitForTimeout(600); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  const p1=await page.evaluate(()=>GD.prepare().then(()=>'ok',e=>'fail'));
  const p2=await page.evaluate(()=>GD.prepare().then(()=>'ok',e=>'fail:'+e.message));
  ok(p1==='fail' && p2==='ok' && gsiHits===2, 'si Google no cargó (sin red), el siguiente intento lo vuelve a cargar: '+p1+' → '+p2);
  ok(await page.evaluate(()=>status.state==='ok'), 'conectado: '+await page.evaluate(()=>status.text));
  // offline
  OFF=true; await ctx.setOffline(true); await page.waitForTimeout(300);
  const ban=await page.evaluate(()=>(document.querySelector('.banner')||{}).textContent||'');
  ok(/Sin conexión a internet/.test(ban) && await page.evaluate(()=>/Sin subir \(sin conexión\)|Sin conexión/.test(status.text)), 'sin red: aviso claro → «'+ban.slice(0,70)+'…»');
  await page.evaluate(()=>{ openShow().name='Cambiado sin red'; touch(); });
  await page.waitForTimeout(2500);
  ok(await page.evaluate(()=>DEV.pending), 'el cambio queda pendiente en el dispositivo: '+await page.evaluate(()=>status.text));
  await page.evaluate(()=>{ for(const x of document.querySelectorAll('.banner button')) if(/Conectar/.test(x.textContent)) x.click(); });
  // back online: reconnects alone
  OFF=false; await ctx.setOffline(false);
  await page.waitForFunction(()=>status.state==='ok' && !DEV.pending, null, {timeout:10000}).catch(()=>{});
  const st=await page.evaluate(()=>[status.state, status.text, DEV.pending, !!document.querySelector('.banner')]);
  const remote=[...drive.files.values()].find(f=>f.name==='jinglera.json');
  ok(st[0]==='ok' && !st[2] && !st[3] && remote && String(remote.data).includes('Cambiado sin red'), 'vuelve la red: se reconecta sola y sube el cambio '+JSON.stringify(st));
  // connection drops without the browser noticing (fetch fails while «online»): retries by itself
  OFF=true; setTimeout(()=>{ OFF=false; }, 3000);
  await page.evaluate(()=>{ openShow().name='Corte breve'; touch(); saveRemote(); }); await page.waitForTimeout(800);
  ok(await page.evaluate(()=>netDown && status.state==='err'), 'corte sin aviso del sistema: '+await page.evaluate(()=>status.text));
  await page.evaluate(()=>{ netTry=0; }); 
  await page.waitForFunction(()=>status.state==='ok' && !DEV.pending, null, {timeout:40000}).catch(()=>{});
  const remote2=[...drive.files.values()].find(f=>f.name==='jinglera.json');
  ok(await page.evaluate(()=>status.state==='ok') && String(remote2.data).includes('Corte breve'), 'y se recupera solo en el siguiente intento');
  const nBack=await page.evaluate(async()=>(await IDB.keys('backups')||[]).length).catch(()=>'?');
  console.log('copias locales:', nBack);
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
