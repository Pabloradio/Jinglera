// 0.27: device B has its own content and Drive already has A's → asks; «Juntar los dos»
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8784);
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const errs=[];
  const mk=async(name)=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message)); await page.goto('http://localhost:8784/'); await page.waitForTimeout(500); return page; };
  const addLocal=async(page,files)=>{ const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles(files.map(f=>D+f)); };
  // A: cloud, empty Drive (nothing local) → no question
  const A=await mk('A');
  await A.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
  await A.waitForTimeout(600);
  ok(!(await A.$('.scrim h2')) || !/Subir/.test(await A.textContent('.scrim h2')), 'A sin nada: no pregunta nada');
  await A.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
  await addLocal(A,['Base.wav']); await A.waitForFunction(()=>S.audios.length===1 && S.audios[0].driveId, null, {timeout:15000});
  await A.evaluate(()=>{ openShow().name='Mañanas'; touch(); }); await A.evaluate(()=>saveRemote()); await A.waitForTimeout(400);
  // B: local mode with its own show, then switches to Drive
  const B=await mk('B'); await B.click('#md-local'); await B.waitForTimeout(200); await B.click('#ws-x');
  await addLocal(B,['Flojo.wav']); await B.waitForFunction(()=>S.pages[0].tiles.length===1);
  await B.evaluate(()=>{ openShow().name='Tardes'; touch(); });
  const p=B.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); await connectSource(true); });
  await B.waitForSelector('.scrim .sh-f button:has-text("Juntar")', {timeout:8000});
  const btns=await B.$$eval('.scrim .sh-f button', e=>e.map(x=>x.textContent));
  ok(btns.some(t=>/Usar los de/.test(t)), 'B con contenido y Drive con contenido: pregunta → '+btns.join(' | '));
  await B.screenshot({path:SP+'v27-juntar.png'});
  await B.click('.scrim .sh-f button:has-text("Juntar")'); await p; await B.waitForTimeout(1500);
  await B.evaluate(()=>saveRemote()); await B.waitForTimeout(600);
  const st=await B.evaluate(()=>[S.shows.map(x=>x.name).sort().join(), S.audios.map(a=>a.name).sort().join(), S.audios.every(a=>a.driveId)]);
  ok(st[0]==='Mañanas,Tardes' && st[1]==='Base,Flojo' && st[2], 'juntar: los dos shows y los dos audios, todo en Drive → '+JSON.stringify(st));
  const json=JSON.parse([...drive.files.values()].find(f=>f.name==='jinglera.json' && !f.trashed).data.toString());
  ok(json.shows.length===2 && json.audios.length===2, 'jinglera.json en Drive: 2 shows, 2 audios');
  await A.evaluate(()=>syncNow()); await A.waitForTimeout(500);
  ok(await A.evaluate(()=>S.shows.length===2 && openShow().name==='Mañanas'), 'A recibe el show nuevo y sigue en «Mañanas»');
  console.log('ERRORES:', errs.length?errs:'ninguno');
  await b.close(); srv.close();
})();
