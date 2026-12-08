// 0.42: a show is copied only when both devices really changed its content (fingerprints of what the cloud had, plus times)
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), D=path.join(__dirname,'fixtures')+'/';
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8797);
  const b=await chromium.launch(); const errs=[];
  const dev=async name=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message));
    await page.goto('http://localhost:8797/'); await page.waitForTimeout(400);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); set().detectAcapella=false; await connectSource(true); });
    await page.waitForTimeout(500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove())); return [ctx,page]; };
  const names=p=>p.evaluate(()=>S.shows.map(x=>x.name).sort().join(' | '));
  const offline=(p,fn,arg)=>p.evaluate(([f,a])=>{ new Function('a', f)(a); touch({noRemote:true}); DEV.pending=true; }, [fn,arg]);
  const sync=async p=>{ await p.evaluate(()=>syncNow()); await p.waitForTimeout(600); };
  const [ca,A]=await dev('A');
  await A.evaluate(()=>{ openShow().name='La mañana'; touch(); });
  const [fc]=await Promise.all([A.waitForEvent('filechooser'), A.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await A.waitForFunction(()=>S.audios.length===3 && S.audios.every(a=>a.driveId), null, {timeout:15000});
  await A.evaluate(()=>{ const x=newShow('La tarde'); x.pages[0].tiles.push(newTile(S.audios[0], 0)); S.shows.push(x); touch(); });
  await A.evaluate(()=>saveRemote()); await A.waitForTimeout(500);
  const [cb,B]=await dev('B');
  ok((await names(B))==='La mañana | La tarde', 'B tiene los dos shows');

  // 1) B renames a panel; later A only changes a jingle's settings and a general setting (A's show date is newer)
  await offline(B, "PV()[0].name='Cortinillas'; set().tileNumbers=false;");
  await B.waitForTimeout(30);
  await offline(A, "S.audios[0].vol=0.5; S.audios[1].color='#ff0000';");
  await A.evaluate(()=>{ set().masterVol=0.7; touch({ keepShowDate:true }); });
  ok(await A.evaluate(()=>openShow().updatedAt) > await B.evaluate(()=>openShow().updatedAt), 'la fecha del show en A es más reciente que en B');
  await sync(B); await sync(A); await sync(B);
  ok((await names(A))==='La mañana | La tarde' && (await names(B))==='La mañana | La tarde', 'sin copias: '+await names(A));
  ok(await A.evaluate(()=>PV()[0].name)==='Cortinillas' && await B.evaluate(()=>PV()[0].name)==='Cortinillas', 'el panel renombrado en B llega a A aunque A tenga la fecha más nueva');
  ok(await B.evaluate(()=>S.audios[0].vol===0.5 && S.audios[1].color==='#ff0000'), 'los ajustes de jingle cambiados en A llegan a B');
  ok(await A.evaluate(()=>set().tileNumbers)===false && await B.evaluate(()=>set().tileNumbers)===false, 'el ajuste general cambiado en B se mantiene');

  // 2) both really change the same show: still a copy, as before
  await offline(A, "PV()[0].tiles.pop();");
  await offline(B, "PV()[0].name='Cuñas';");
  await sync(A); await sync(B); await sync(A);
  ok((await names(B))==='La mañana | La mañana (copia de otro dispositivo) | La tarde' && (await names(A))===(await names(B)), 'cambio real en los dos: se guarda la copia → '+await names(B));
  await B.evaluate(()=>{ S.shows=S.shows.filter(x=>!/copia/.test(x.name)); touch(); }); await B.waitForTimeout(800); await sync(B); await sync(A);

  // 3) A pulls a change but its save fails (token expired); later B changes the show again: no copy on A
  await offline(A, "S.shows.find(x=>x.name==='La tarde').name='La tarde 2';");
  await offline(B, "PV()[0].name='Música';");
  await sync(B);
  await A.evaluate(()=>{ const w=provider.writePanel; provider.writePanel=async()=>{ provider.writePanel=w; const e=new Error('expired'); e.auth=true; throw e; }; });
  await sync(A);
  ok(await A.evaluate(()=>PV()[0].name)==='Música', 'A trae el cambio de B aunque no pueda guardar');
  await offline(B, "PV()[0].name='Jingles';");
  await sync(B); await A.evaluate(()=>{ UI.banner(null); }); await sync(A); await sync(B);
  ok(!/copia/.test(await names(A)) && await A.evaluate(()=>PV()[0].name)==='Jingles', 'tras un guardado fallido, el siguiente cambio de B no crea copia: '+await names(A));
  ok((await names(B))==='La mañana | La tarde 2', 'B recibe «La tarde 2» de A: '+await names(B));

  // 4) A deletes a show that B changed meanwhile: the change wins, nothing is lost
  await offline(A, "S.shows=S.shows.filter(x=>x.name!=='La tarde 2');");
  await offline(B, "const x=S.shows.find(x=>x.name==='La tarde 2'); x.pages[0].tiles.push(newTile(S.audios[1], 1)); x.updatedAt=Date.now();");
  await sync(B); await sync(A); await sync(B);
  ok((await names(A))==='La mañana | La tarde 2' && (await names(B))==='La mañana | La tarde 2', 'show eliminado en A pero cambiado en B: se mantiene → '+await names(A));

  // 5) master volume does not change the open show's date
  const before=await A.evaluate(()=>openShow().updatedAt);
  await A.evaluate(()=>{ document.querySelector('#mvol') && 0; set().masterVol=0.4; touch({ keepShowDate:true }); });
  ok(await A.evaluate(()=>openShow().updatedAt)===before, 'el volumen general no cuenta como cambio del show');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
