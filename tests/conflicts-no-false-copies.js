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

  // 2) both really change the same show (0.44): joined panel by panel and tile by tile, no copy
  const tiles=p=>p.evaluate(()=>openShow().pages.map(pg=>pg.name+':'+pg.tiles.map(t=>t.pos+'='+S.audios.findIndex(a=>a.id===t.audio)).sort().join(',')).join(' / '));
  console.log('   antes:', await tiles(A));
  await offline(A, "PV()[0].tiles=PV()[0].tiles.filter(t=>t.pos!==1); PV()[0].tiles.push(newTile(S.audios[2], 5));");
  await offline(B, "PV()[0].name='Cuñas'; PV()[0].tiles.push(newTile(S.audios[0], 5)); const p=newPage('Nuevo'); p.tiles.push(newTile(S.audios[1], 0)); openShow().pages.push(p);");
  await sync(A);
  await sync(B); await sync(A);
  ok((await names(B))==='La mañana | La tarde' && (await names(A))==='La mañana | La tarde', 'cambios en los dos dispositivos: sin copia → '+await names(B));
  ok((await tiles(A))===(await tiles(B)) && (await tiles(A))==='Cuñas:0=0,1=2,2=2,5=0 / Nuevo:0=1', 'se juntan: casilla 1 quitada en A, casillas añadidas en la 5 en los dos (la de A, más antigua, va al primer hueco), panel renombrado y panel nuevo de B → '+await tiles(A));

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
  // 6) Pablo's case: adding audio to the same panel on one device, then on the other, while both keep syncing
  const OUT=path.join(__dirname,'out')+'/'; fs.mkdirSync(OUT,{recursive:true});
  for(const [i,n] of ['Uno','Dos','Tres','Cuatro','Cinco'].entries()){ const w=fs.readFileSync(D+'Base.wav'); w[w.length-2-i*2]^=0x55; fs.writeFileSync(OUT+n+'.wav', w); }
  const add=async(p,f)=>{ const [fc]=await Promise.all([p.waitForEvent('filechooser'), p.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([OUT+f]); await p.waitForTimeout(250); };
  const tick=async n=>{ for(let i=0;i<n;i++){ await A.evaluate(()=>softSync(true)); await B.evaluate(()=>softSync(true)); await A.waitForTimeout(150); } };
  const n0=await A.evaluate(()=>PV()[0].tiles.length);
  await add(A,'Uno.wav'); await tick(2); await add(B,'Dos.wav'); await tick(2); await add(A,'Tres.wav'); await tick(1); await add(B,'Cuatro.wav');
  await A.waitForTimeout(2500); await tick(6); await A.waitForTimeout(2500); await tick(6);
  ok(!/copia/.test(await names(A)) && !/copia/.test(await names(B)), 'añadiendo audios en los dos dispositivos: ninguna copia → '+await names(A));
  ok(await A.evaluate(()=>PV()[0].tiles.length)===n0+4 && (await tiles(A))===(await tiles(B)), 'no desaparece ninguna casilla y los dos ven lo mismo: '+await tiles(A));
  // 7) the same file added on both devices before they sync: one audio stays, the other's file goes to the trash
  const nA=await A.evaluate(()=>S.audios.length);
  await Promise.all([add(A,'Cinco.wav'), add(B,'Cinco.wav')]);
  await A.waitForFunction(()=>S.audios.every(a=>a.driveId), null, {timeout:15000}); await B.waitForFunction(()=>S.audios.every(a=>a.driveId), null, {timeout:15000});
  await A.waitForTimeout(2500); await tick(4); await A.waitForTimeout(2500); await tick(4);
  const cinco=p=>p.evaluate(()=>S.audios.filter(a=>a.name==='Cinco').map(a=>a.id).join(','));
  const live=[...drive.files.values()].filter(f=>f.name==='Cinco.wav' && !f.trashed).length;
  ok(await A.evaluate(()=>S.audios.length)===nA+1 && (await cinco(A))===(await cinco(B)) && (await cinco(A)).split(',').length===1 && live===1, 'el mismo archivo añadido en los dos: queda uno ('+await cinco(A)+' / '+await cinco(B)+'), archivos en Drive: '+live);
  ok(await A.evaluate(()=>{ const id=S.audios.find(a=>a.name==='Cinco').id; return PV()[0].tiles.filter(t=>t.audio===id).length; })===1 && (await tiles(A))===(await tiles(B)), 'una sola casilla con él y los dos ven lo mismo: '+await tiles(A));
  // 8) the open show changed on the other device: the notice names it
  await B.evaluate(()=>{ PV()[0].name='Avisos'; touch(); }); await B.waitForTimeout(2600); await tick(2);
  const tA=await A.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  ok(/«La mañana» se ha actualizado con cambios de otro dispositivo/.test(tA), 'aviso con el nombre del show: '+tA.slice(0,120));
  // 9) another device saves but nothing really changes: no notice at all; a real change in a show not open here: «Cambios traídos»
  const toasts=p=>p.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / '));
  await A.evaluate(()=>document.querySelectorAll('.toast').forEach(x=>x.remove()));
  const st0=await A.evaluate(()=>provider.lastStamp);
  await B.evaluate(()=>{ touch(); }); await B.waitForTimeout(2600);
  ok(await B.evaluate(()=>provider.lastStamp)!==st0, 'B ha guardado de nuevo (sin cambiar nada)');
  await tick(2);
  ok((await toasts(A))==='', 'un guardado de otro dispositivo sin cambios reales no muestra ningún aviso: «'+(await toasts(A))+'»');
  await B.evaluate(()=>{ S.shows.find(x=>x.name==='La tarde 2').name='La noche'; touch(); }); await B.waitForTimeout(2600); await tick(2);
  ok(/Cambios traídos de Google Drive/.test(await toasts(A)) && (await names(A))==='La mañana | La noche', 'un cambio real en otro show sí se avisa: «'+(await toasts(A))+'»');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
