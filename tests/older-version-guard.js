// 0.30.1: a device with an older Jinglera does not save over what a newer one saved
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8794);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8794/'); await page.waitForTimeout(400);
  await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
  await page.waitForTimeout(500);
  await page.evaluate(async()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); openShow().name='Mío'; touch(); await saveRemote(); });
  const f=[...drive.files.values()].find(f=>f.name==='jinglera.json'); const j=JSON.parse(f.data.toString()); j.savedBy='Jinglera 9.1.0'; j.shows[0].name='De la versión nueva'; f.data=Buffer.from(JSON.stringify(j)); f.modifiedTime=new Date(Date.now()+5000).toISOString();
  await page.evaluate(async()=>{ openShow().name='Pisando'; touch(); await saveRemote(); }); await page.waitForTimeout(800);
  const now=JSON.parse(f.data.toString());
  const ban=await page.evaluate(()=>(document.querySelector('.banner')||{}).textContent||'');
  const btn=await page.evaluate(()=>[...document.querySelectorAll('.banner button')].map(x=>x.textContent).join(','));
  ok(now.shows[0].name==='De la versión nueva' && /versión más nueva/.test(ban) && /Actualizar/.test(btn), 'la versión antigua no pisa lo guardado por una nueva y ofrece actualizar sin forzarlo: «'+ban.slice(0,110)+'…» ['+btn+']');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
