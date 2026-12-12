// 0.26: local mode + folder mode (OPFS) — model, Fonoteca, duplicates, shows, share/import, zip, drag&drop
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type', p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.wav')?'audio/wav':'text/html; charset=utf-8'); r.end(fs.readFileSync(p.startsWith('/t50/')?SP+p.slice(1):ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8780);
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES', acceptDownloads:true });
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>{errs.push(e.message);console.log('PE',e.message)}); page.on('console', m=>{ if(m.type()==='error' && !/status of 404/.test(m.text())) errs.push('C '+m.text()); });
  await page.goto('http://localhost:8780/'); await page.waitForTimeout(600); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x');
  await page.evaluate(()=>{ set().confirmDelete=false; set().detectAcapella=false; });
  // add to the panel with the picker (titled)
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ addSheet(PV()[0]); }).then(()=>page.click('#ad-dev'))]);
  ok(await page.$eval('.pickhint', e=>e.textContent)==='Cargar audio(s) a la Fonoteca', 'aviso del selector: «Cargar audio(s) a la Fonoteca»');
  await fc.setFiles(['Base.wav','E.wav','Flojo.wav'].map(f=>D+f));
  await page.waitForFunction(()=>S.audios.length===3 && S.pages[0].tiles.length===3, null, {timeout:15000});
  ok(true, 'añadir al panel: 3 audios en la Fonoteca y 3 casillas');
  const j=await page.evaluate(()=>JSON.parse(panelJSON()));
  ok(j.version===3 && !j.pages && Object.keys(j.shows[0].pages[0].tiles[0]).sort().join()==='audio,id,pinned,pos' && j.audios.length===3, 'jinglera.json v3 (paneles dentro de su show): casillas solo con id/pos/audio/pinned');
  // same audio in a second panel; settings shared
  await page.evaluate(async()=>{ await addPage('Dos'); placeInPanel(S.audios[0], S.pages[1]); goPage(0); render(); });
  await page.evaluate(()=>{ S.pages[0].tiles[0].color='#c92a2a'; render(); });
  ok(await page.evaluate(()=>S.pages[1].tiles[0].color)==='#c92a2a', 'cambiar el color en una casilla lo cambia en la otra (mismo audio)');
  await page.evaluate(()=>duplicateAudio(S.pages[1].tiles[0].id));
  await page.evaluate(()=>{ S.pages[1].tiles[0].color='#2b8a3e'; });
  ok(await page.evaluate(()=>S.pages[0].tiles[0].color==='#c92a2a' && S.pages[1].tiles[0].color==='#2b8a3e' && S.audios.length===4), 'duplicar como audio independiente: ajustes separados, 4 audios');
  // remove vs delete
  await page.evaluate(()=>removeTile(S.pages[0].tiles.find(t=>t.name==='E').id));
  ok(await page.evaluate(()=>S.audios.some(a=>a.name==='E') && !S.pages[0].tiles.some(t=>t.name==='E')), 'quitar del panel: sigue en la Fonoteca');
  await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Base'); deleteAudio(a.id); touch(); render(); });
  ok(await page.evaluate(()=>!S.audios.some(a=>a.name==='Base') && !S.pages[0].tiles.some(t=>t.name==='Base')), 'eliminar de Jinglera: fuera de la Fonoteca y de los paneles');
  await page.evaluate(()=>{ checkpoint('x'); }); await page.evaluate(()=>undo());
  // undo restores tiles as Tile objects bound to S
  await page.evaluate(()=>{ for(let i=0;i<3;i++) undo(); });
  ok(await page.evaluate(()=>S.pages[0].tiles.every(t=>t instanceof Tile && t._st===S && t.A)), 'deshacer: las casillas siguen enlazadas a sus audios');
  // drag & drop onto the Fonoteca
  await page.evaluate(()=>librarySheet()); await page.waitForTimeout(200);
  const n0=await page.evaluate(()=>S.audios.length);
  await page.evaluate(async()=>{ const blob=await (await fetch('/t50/Voz%20acapella.wav')).blob(); const f=new File([blob],'Soltado.wav',{type:'audio/wav'}); const dt=new DataTransfer(); dt.items.add(f); const sh=document.querySelector('.sheet'); sh.dispatchEvent(new DragEvent('dragover',{dataTransfer:dt,bubbles:true,cancelable:true})); sh.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true})); });
  await page.waitForFunction(n0=>S.audios.length===n0+1, n0, {timeout:8000});
  ok(await page.evaluate(()=>S.audios.some(a=>a.name==='Soltado') && !S.pages.some(p=>p.tiles.some(t=>t.name==='Soltado'))), 'arrastrar a la Fonoteca: se carga a la Fonoteca, sin panel');
  await page.screenshot({path:SP+'v26-fonoteca.png'});
  await page.evaluate(()=>closeDock());
  // tile sheet
  await page.evaluate(()=>tileSheet(S.pages[0].tiles[0].id)); await page.waitForTimeout(200);
  ok(await page.$eval('#te-refs', e=>e.textContent.length>10) && !(await page.$('#te-pin')), 'ficha: aviso de casillas, sin «Fijar en esta casilla» (0.55: se fija desde la barra de edición)');
  await page.screenshot({path:SP+'v26-ficha.png'});
  await page.evaluate(()=>document.querySelector('.scrim').remove());
  // share a show and open it
  const [dl]=await Promise.all([page.waitForEvent('download'), page.evaluate(()=>sharePanels([S.pages[0]], 'save'))]);
  await dl.saveAs(SP+'t50/show.zip');
  const before=await page.evaluate(()=>[S.shows.length, S.audios.length]);
  const [fc2]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ openCopyFile(); })]);
  await fc2.setFiles(SP+'t50/show.zip'); await page.waitForSelector('.scrim [data-a=yes]'); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(800);
  const after=await page.evaluate(()=>[S.shows.length, S.audios.length, openShow()&&openShow().name, PV().length, PV()[0].tiles.length]);
  ok(after[0]===before[0]+1 && after[1]===before[1] && after[3]===1 && after[4]>0, 'abrir un show desde archivo: show nuevo, sin audios duplicados: '+JSON.stringify(before)+' → '+JSON.stringify(after));
  // full backup zip and reopen
  const [dl2]=await Promise.all([page.waitForEvent('download'), page.evaluate(()=>exportZip())]);
  await dl2.saveAs(SP+'t50/copia.zip');
  const sig0=await page.evaluate(()=>layoutSig(S));
  await page.evaluate(()=>{ S.pages[0].tiles=[]; render(); });
  const [fc3]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ openCopyFile(); })]);
  await fc3.setFiles(SP+'t50/copia.zip'); await page.waitForSelector('.scrim [data-a=yes]'); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(900);
  ok(await page.evaluate(s=>layoutSig(S)===s && S.pages[0].tiles.every(t=>t._st===S), sig0), 'copia completa .zip: se recupera igual');
  // plays
  const played=await page.evaluate(async()=>{ const t=S.pages[0].tiles[0]; await Audio_.decode(t.blobKey); return Audio_.play(t); });
  ok(played===true, 'una casilla suena');
  await page.evaluate(()=>Audio_.stopAll(1));
  // folder mode with OPFS as the folder
  await page.evaluate(async()=>{ const root=await navigator.storage.getDirectory(); provider=FolderProvider(root); window._sy=syncNow(); });
  await page.waitForTimeout(1200); console.log('DLG', await page.evaluate(()=>[...document.querySelectorAll('.scrim')].map(e=>e.innerText.replace(/\s+/g,' ').slice(0,300)).join(' / ')));
  await page.click('.scrim .sh-f button:has-text("Subir")'); await page.evaluate(()=>window._sy); await page.waitForTimeout(500);
  const disk=await page.evaluate(async()=>{ const root=await navigator.storage.getDirectory(); const out=[]; for await (const e of root.values()){ out.push(e.kind+':'+e.name); if(e.kind==='directory'){ for await (const f of e.values()) out.push('  '+f.name); } } return out; });
  ok(disk.includes('file:jinglera.json') && disk.includes('directory:Fonoteca') && disk.filter(x=>x.startsWith('  ') && /\.(wav|mp3)$/i.test(x)).length===await page.evaluate(()=>new Set(S.audios.map(a=>a.file)).size), 'carpeta: Fonoteca con todos los audios + jinglera.json → '+disk.join(' | '));
  // a file copied into the folder by hand shows up in the Fonoteca
  await page.evaluate(async()=>{ const root=await navigator.storage.getDirectory(); const d=await root.getDirectoryHandle('Fonoteca'); const blob=await (await fetch('/t50/E.wav')).blob(); const fh=await d.getFileHandle('A mano.wav',{create:true}); const w=await fh.createWritable(); await w.write(blob); await w.close(); await syncNow(); });
  ok(await page.evaluate(()=>S.audios.some(a=>a.name==='A mano')), 'carpeta: un audio copiado a mano en Fonoteca aparece en la app');
  // deleting trashes the file into _papelera after 12 s
  await page.evaluate(()=>{ const a=S.audios.find(a=>a.name==='A mano'); deleteAudio(a.id); touch(); });
  await page.waitForTimeout(13000);
  const bin=await page.evaluate(async()=>{ const root=await navigator.storage.getDirectory(); try{ const d=await root.getDirectoryHandle('_papelera'); const o=[]; for await (const f of d.values()) o.push(f.name); return o; }catch(e){ return []; } });
  ok(bin.includes('A mano.wav'), 'carpeta: eliminar lo manda a _papelera a los 12 s');
  console.log('ERRORES:', errs.length?errs:'ninguno');
  await b.close(); srv.close();
})();
