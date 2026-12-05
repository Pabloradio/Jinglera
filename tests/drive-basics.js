// 0.26 with a simulated Google Drive (REST): Jinglera/Fonoteca + jinglera.json, two devices, copies from the picker, trash
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const FOLDER='application/vnd.google-apps.folder';
const drive={ files:new Map(), n:0 };   // id -> {id,name,mimeType,parents,trashed,appProperties,data:Buffer,modifiedTime,size}
const add=(o)=>{ const id='F'+(++drive.n); const f=Object.assign({ id, trashed:false, parents:['root'], appProperties:{}, modifiedTime:new Date(Date.now()+drive.n).toISOString() }, o); f.size=f.data?f.data.length:0; drive.files.set(id,f); return f; };
add({ name:'Original del usuario.wav', mimeType:'audio/wav', parents:['root'], data:fs.readFileSync(D+'E.wav') });   // a file the user picks
const pub=f=>({ id:f.id, name:f.name, mimeType:f.mimeType, size:String(f.size||0), modifiedTime:f.modifiedTime, parents:f.parents, trashed:f.trashed, appProperties:f.appProperties });
function matchQ(f, q){
  if(/trashed = false/.test(q) && f.trashed) return false;
  let m;
  if((m=/'([^']+)' in parents/.exec(q)) && !f.parents.includes(m[1])) return false;
  if((m=/appProperties has \{ key='jinglera' and value='([a-z]+)' \}/.exec(q)) && f.appProperties.jinglera!==m[1]) return false;
  if((m=/name = '([^']+)'/.exec(q)) && f.name!==m[1]) return false;
  if(/mimeType = 'application\/vnd.google-apps.folder'/.test(q) && f.mimeType!==FOLDER) return false;
  if(/mimeType != 'application\/vnd.google-apps.folder'/.test(q) && f.mimeType===FOLDER) return false;
  return true;
}
async function route(ctx){
  await ctx.route('https://accounts.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:'window.google=window.google||{}; google.accounts={oauth2:{initTokenClient:()=>({}),revoke:()=>{}}};' }));
  await ctx.route('https://apis.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:'window.gapi={load:(n,cb)=>cb()};' }));
  await ctx.route('https://www.googleapis.com/oauth2/**', r=>r.fulfill({ status:200, contentType:'application/json', body:'{"email":"test@example.com"}' }));
  await ctx.route('https://www.googleapis.com/**', async r=>{
    const req=r.request(), u=new URL(req.url()), meth=req.method(), path=u.pathname;
    const J=o=>r.fulfill({ status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(o) });
    let m;
    if(meth==='GET' && path==='/drive/v3/files'){ const q=u.searchParams.get('q')||''; return J({ files:[...drive.files.values()].filter(f=>matchQ(f,q)).map(pub) }); }
    if(meth==='GET' && (m=/^\/drive\/v3\/files\/([^/]+)$/.exec(path))){ const id=decodeURIComponent(m[1]); if(id==='root') return J({ id:'root' }); const f=drive.files.get(id); if(!f) return r.fulfill({status:404,body:'{}'});
      if(u.searchParams.get('alt')==='media') return r.fulfill({ status:200, contentType:f.mimeType, body:f.data }); return J(pub(f)); }
    if(meth==='POST' && path==='/drive/v3/files'){ const b=JSON.parse(req.postData()); return J(pub(add({ name:b.name, mimeType:b.mimeType, parents:b.parents||['root'], appProperties:b.appProperties||{} }))); }
    if(meth==='POST' && (m=/^\/drive\/v3\/files\/([^/]+)\/copy$/.exec(path))){ const src=drive.files.get(m[1]); const b=JSON.parse(req.postData()); return J(pub(add({ name:b.name, mimeType:src.mimeType, parents:b.parents, data:src.data }))); }
    if(meth==='PATCH' && (m=/^\/drive\/v3\/files\/([^/]+)$/.exec(path))){ const f=drive.files.get(m[1]); const b=JSON.parse(req.postData()||'{}'); Object.assign(f, b);
      const ap=u.searchParams.get('addParents'), rp=u.searchParams.get('removeParents'); if(rp) f.parents=f.parents.filter(x=>!rp.split(',').includes(x)); if(ap) f.parents.push(ap); f.modifiedTime=new Date().toISOString(); return J(pub(f)); }
    if(path==='/upload/drive/v3/files' && meth==='POST'){ const raw=req.postDataBuffer(); const s=raw.toString('latin1'); const bnd=/boundary=(\S+)/.exec(req.headers()['content-type'])[1];
      const parts=s.split('--'+bnd); const meta=JSON.parse(parts[1].split('\r\n\r\n')[1]); const p2=parts[2]; const i=p2.indexOf('\r\n\r\n')+4; const data=Buffer.from(p2.slice(i, p2.length-2),'latin1');
      return J(pub(add({ name:meta.name, mimeType:meta.mimeType||'audio/wav', parents:meta.parents, data }))); }
    if((m=/^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(path)) && meth==='PATCH'){ const f=drive.files.get(m[1]); f.data=req.postDataBuffer(); f.size=f.data.length; f.modifiedTime=new Date(Date.now()+(++drive.n)).toISOString(); return J(pub(f)); }
    console.log('UNHANDLED', meth, req.url()); return r.fulfill({ status:500, body:'{}' });
  });
}
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type', p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8781);
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const errs=[];
  const device=async(name)=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' });
    await route(ctx);
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message)); page.on('console', m=>{ if(m.type()==='error' && !/404/.test(m.text())) errs.push(name+' C '+m.text()); });
    await page.goto('http://localhost:8781/'); await page.waitForTimeout(500);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
    await page.waitForTimeout(800); await page.evaluate(()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); set().detectAcapella=false; });
    return page; };
  const A=await device('A');
  ok(await A.evaluate(()=>provider && provider.web && status.state==='ok'), 'A conectado a Drive (simulado)');
  const [fc]=await Promise.all([A.waitForEvent('filechooser'), A.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]);
  await fc.setFiles(['Base.wav','Flojo.wav'].map(f=>D+f));
  await A.waitForFunction(()=>S.audios.length===2 && S.audios.every(a=>a.driveId), null, {timeout:15000});
  // a file picked in Drive: copied inside Drive into the Fonoteca (the original stays where it was)
  await A.evaluate(async()=>{ const blob=await (await fetch('/index.html')).blob(); });
  await A.evaluate(async()=>{ const r=await fetch('https://www.googleapis.com/drive/v3/files/F1?alt=media'); const b=await r.blob(); const f=new File([b],'Original del usuario.wav',{type:'audio/wav'}); f._gdoc='F1'; await addToLibrary([f]); });
  await A.waitForTimeout(500);
  await A.evaluate(()=>saveRemote()); await A.waitForTimeout(500);
  const root=[...drive.files.values()].find(f=>f.appProperties.jinglera==='root'), fono=[...drive.files.values()].find(f=>f.appProperties.jinglera==='fonoteca');
  const inFono=[...drive.files.values()].filter(f=>fono && f.parents.includes(fono.id) && !f.trashed).map(f=>f.name);
  const inRoot=[...drive.files.values()].filter(f=>root && f.parents.includes(root.id) && !f.trashed).map(f=>f.name+(f.mimeType===FOLDER?'/':''));
  ok(root && fono && fono.parents[0]===root.id, 'Drive: Jinglera/'+(fono&&fono.name));
  ok(inRoot.sort().join()==='Fonoteca/,Shows/,jinglera.json', 'dentro de Jinglera: '+inRoot.join(', '));
  ok(inFono.length===3 && drive.files.get('F1').parents[0]==='root', 'Fonoteca en Drive: '+inFono.join(', ')+' · el original elegido sigue en su sitio');
  const json=JSON.parse([...drive.files.values()].find(f=>f.name==='jinglera.json' && !f.trashed).data.toString());
  ok(json.version===3 && json.audios.length===3 && json.shows[0].pages[0].tiles.length===2, 'jinglera.json en Drive: v3, 3 audios, 2 casillas');
  // second device
  const B=await device('B');
  await B.waitForFunction(()=>S.audios.length===3, null, {timeout:10000});
  await B.waitForTimeout(1500);
  const bs=await B.evaluate(async()=>{ const have=new Set(await IDB.keys('blobs')); return S.audios.map(a=>a.name+(have.has(a.blobKey)?' ✓':' ✗')).join(', ')+' · casillas '+S.pages[0].tiles.length; });
  ok(!/✗/.test(bs), 'B trae la Fonoteca y descarga los audios: '+bs);
  // B changes a setting; A gets it
  await B.evaluate(()=>{ S.audios[0].color='#c92a2a'; touch(); }); await B.evaluate(()=>saveRemote()); await B.waitForTimeout(300);
  await A.evaluate(()=>syncNow()); await A.waitForTimeout(300);
  ok(await A.evaluate(()=>S.audios.some(a=>a.color==='#c92a2a')), 'un cambio en B llega a A');
  // delete in A → file to trash after 12 s; undo before that keeps it
  await A.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Flojo'); checkpoint('x'); deleteAudio(a.id); touch(); });
  await A.waitForTimeout(500); await A.evaluate(()=>undo()); await A.waitForTimeout(12500);
  ok(![...drive.files.values()].find(f=>f.name==='Flojo.wav').trashed, 'eliminar y deshacer antes de 12 s: el archivo no va a la papelera');
  await A.evaluate(()=>{ const a=S.audios.find(a=>a.name==='Flojo'); deleteAudio(a.id); touch(); });
  await A.waitForTimeout(12800);
  ok([...drive.files.values()].find(f=>f.name==='Flojo.wav').trashed, 'eliminar: a los 12 s el archivo va a la papelera de Drive');
  // panels are not folders any more
  await A.evaluate(()=>addPage('Tarde')); await A.evaluate(()=>saveRemote()); await A.waitForTimeout(300);
  ok(![...drive.files.values()].some(f=>f.mimeType===FOLDER && f.name==='Tarde'), 'un panel nuevo no crea carpeta en Drive');
  console.log('ERRORES:', errs.length?errs:'ninguno');
  await b.close(); srv.close();
})();
