// 0.31: same show changed on two devices in a way that cannot be joined (0.44) → newest kept, the other as a copy; status texts; versions sheet
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8796);
  const b=await chromium.launch(); const errs=[];
  const dev=async name=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message));
    await page.goto('http://localhost:8796/'); await page.waitForTimeout(400);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); set().detectAcapella=false; await connectSource(true); });
    await page.waitForTimeout(500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove())); return [ctx,page]; };
  const shows=p=>p.evaluate(()=>S.shows.map(x=>x.name+':'+x.pages.reduce((n,pg)=>n+pg.tiles.length,0)).sort().join(' | '));
  const remote=()=>JSON.parse([...drive.files.values()].find(f=>f.name==='jinglera.json' && !f.trashed).data.toString());
  const [ca,A]=await dev('A');
  await A.evaluate(()=>{ openShow().name='La mañana'; touch(); });
  const [fc]=await Promise.all([A.waitForEvent('filechooser'), A.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await A.waitForFunction(()=>S.audios.length===3 && S.audios.every(a=>a.driveId), null, {timeout:15000}); await A.evaluate(()=>{ PV()[0].rows=1; PV()[0].cols=4; touch(); }); await A.waitForTimeout(300); await A.evaluate(()=>saveRemote()); await A.waitForTimeout(500);
  const [cb,B]=await dev('B');
  ok((await shows(B))==='La mañana:3', 'B tiene «La mañana»');
  ok(await A.evaluate(()=>document.querySelector('#st span').textContent)==='Guardado en Google Drive', 'indicador: «'+await A.evaluate(()=>document.querySelector('#st span').textContent)+'»');
  // both offline-edit the same show and their changes cannot be joined: each puts a different jingle on the last free tile of a full panel
  await A.evaluate(()=>{ PV()[0].tiles.push(newTile(S.audios[0], 3)); touch({noRemote:true}); DEV.pending=true; });
  await B.evaluate(()=>{ PV()[0].tiles.push(newTile(S.audios[1], 3)); touch({noRemote:true}); DEV.pending=true; });
  await A.evaluate(()=>syncNow()); await A.waitForTimeout(600);
  await B.evaluate(()=>syncNow()); await B.waitForTimeout(800);
  const tB=await B.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  ok((await shows(B))==='La mañana (copia de otro dispositivo):4 | La mañana:4' && remote().shows.length===2, 'mismo show cambiado en dos dispositivos: se queda el más reciente y el otro como copia → '+await shows(B));
  console.log('   aviso:', tB.slice(0,200));
  await A.evaluate(()=>syncNow()); await A.waitForTimeout(500);
  ok((await shows(A))===(await shows(B)), 'A recibe lo mismo, sin preguntar nada: '+await shows(A));
  // offline status
  await ca.setOffline(true); await A.evaluate(()=>{ netDown=true; openShow().name='Sin red'; touch(); renderStatus(); });
  ok(await A.evaluate(()=>document.querySelector('#st span').textContent)==='Sin subir (sin conexión)', 'sin red: «'+await A.evaluate(()=>document.querySelector('#st span').textContent)+'»');
  await ca.setOffline(false);
  // versions sheet
  await B.evaluate(()=>backupsSheet()); await B.waitForTimeout(300);
  const h=await B.textContent('.scrim h2'), fb=await B.$$eval('.scrim .sh-f button', e=>e.map(x=>x.textContent));
  ok(h==='Recuperar una versión anterior' && fb.join('|')==='Abrir una copia (.zip)…|Cerrar', 'historial: «'+h+'» · '+fb.join(' · '));
  await B.screenshot({path:SP+'v31-versiones.png'});
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
