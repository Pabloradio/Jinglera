// 0.30: shows merged one by one between devices of the same account, Shows folder, recovering from an older jinglera.json
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route, FOLDER } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8792);
  const b=await chromium.launch(); const errs=[];
  const dev=async name=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message));
    await page.goto('http://localhost:8792/'); await page.waitForTimeout(400);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); set().detectAcapella=false; await connectSource(true); });
    await page.waitForTimeout(500); await page.evaluate(()=>document.querySelectorAll('.scrim').forEach(x=>x.remove()));
    return page; };
  const shows=p=>p.evaluate(()=>S.shows.map(x=>x.name+':'+x.pages.reduce((n,pg)=>n+pg.tiles.length,0)).sort().join(' | '));
  const remote=()=>{ const f=[...drive.files.values()].find(f=>f.name==='jinglera.json' && !f.trashed); return f ? JSON.parse(f.data.toString()) : null; };
  const addTo=async(p, showName, files)=>{
    await p.evaluate(n=>{ let x=S.shows.find(s=>s.name===n); if(!x){ x=newShow(n); S.shows.push(x); } openShowById(x.id, true); }, showName);
    const [fc]=await Promise.all([p.waitForEvent('filechooser'), p.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles(files.map(f=>D+f));
    await p.waitForFunction(n=>S.audios.length>=n && S.audios.every(a=>a.driveId), files.length, {timeout:15000});
    await p.evaluate(()=>saveRemote()); await p.waitForTimeout(600); };
  // A (Windows) makes «Tarde»
  const A=await dev('A'); await addTo(A, 'Tarde', ['Base.wav','E.wav']);
  console.log('A:', await shows(A), '· Drive:', remote().shows.map(x=>x.name).join(','));
  // B (Mac), a new device: sees everything, without leaving an empty «Mi show» in the cloud
  const B=await dev('B');
  ok((await shows(B))===(await shows(A)) && remote().shows.length===2, 'B (dispositivo nuevo) ve el show de A: '+await shows(B)+' · en Drive: '+remote().shows.map(x=>x.name).join(','));
  // B makes «Noche» while A, still with the old state, changes «Tarde» and saves: nothing is lost
  await addTo(B, 'Noche', ['Flojo.wav']);
  await A.evaluate(()=>{ openShow().name='Tarde (editada)'; touch(); }); await A.evaluate(()=>saveRemote()); await A.waitForTimeout(1200);
  ok(remote().shows.map(x=>x.name).sort().join(',')==='Noche,Tarde (editada)' && (await shows(A)).includes('Noche'), 'A guarda sin haber visto «Noche»: se juntan, no se pisa → Drive: '+remote().shows.map(x=>x.name).sort().join(', ')+' · A: '+await shows(A));
  await B.evaluate(()=>syncNow()); await B.waitForTimeout(500);
  ok((await shows(B))==='Noche:1 | Tarde (editada):2', 'B recibe el cambio de nombre de A: '+await shows(B));
  // Shows folder
  await A.waitForTimeout(800); await B.waitForTimeout(800);
  const sf=[...drive.files.values()].find(f=>f.mimeType===FOLDER && f.appProperties.jinglera==='shows' && !f.trashed);
  const inF=()=>[...drive.files.values()].filter(f=>sf && f.parents[0]===sf.id && !f.trashed).map(f=>f.name).sort().join(', ');
  ok(sf && sf.name==='Shows' && inF()==='Noche.json, Tarde (editada).json', 'Drive › Jinglera › Shows: '+inF());
  const one=[...drive.files.values()].find(f=>f.name==='Noche.json'); const oj=JSON.parse(one.data.toString());
  ok(oj.app==='jinglera-show' && oj.show.name==='Noche' && oj.audios.length===1, 'cada archivo trae el show y sus audios de la Fonoteca');
  // A deletes «Noche»: B drops it (with a copy) and the file goes to Drive's trash
  await A.evaluate(async()=>{ const x=S.shows.find(s=>s.name==='Noche'); S.shows=S.shows.filter(s=>s!==x); ensureOpenShow(); touch(); await saveRemote(); }); await A.waitForTimeout(1200);
  await B.evaluate(()=>syncNow()); await B.waitForTimeout(800);
  ok((await shows(B))==='Tarde (editada):2' && inF()==='Tarde (editada).json', 'borrado en A → desaparece en B y su archivo va a la papelera de Drive: '+await shows(B)+' · Shows: '+inF());
  // open by hand: the file of «Noche» (from Drive's trash) brings it back
  await B.evaluate(async t=>{ const p=openShowJson(new File([t],'Noche.json',{type:'application/json'})); await new Promise(r=>setTimeout(r,300)); document.querySelector('.scrim [data-a=yes]').click(); await p; }, one.data.toString()); await B.waitForTimeout(800);
  ok((await shows(B))==='Noche:1 | Tarde (editada):2' && remote().shows.length===2, 'abrir a mano «Noche.json» lo recupera (y se sube): '+await shows(B));
  // an older jinglera.json (Drive «Manage versions»): the lost shows come back
  const old=JSON.stringify(Object.assign(remote(), { shows:[...remote().shows, { id:'zz1', name:'Perdido', updatedAt:1, pages:[{ id:'pp', name:'Panel 1', tiles:[{ id:'t1', pos:0, audio:remote().audios[0].id }] }] }] }));
  await B.evaluate(async t=>{ const p=openShowJson(new File([t],'jinglera.json',{type:'application/json'})); await new Promise(r=>setTimeout(r,300)); const h=document.querySelector('.scrim h2').textContent; document.querySelector('.scrim [data-a=yes]').click(); await p; window.__h=h; }, old); await B.waitForTimeout(600);
  ok((await shows(B)).includes('Perdido:1') && (await shows(B)).split('|').length===3, 'abrir una versión anterior de jinglera.json recupera solo lo que falta («'+await B.evaluate(()=>window.__h)+'»): '+await shows(B));
  await B.screenshot({path:SP+'v30-recuperar.png'});
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
