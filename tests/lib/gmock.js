const fs=require('fs');
const path=require('path'); const D=path.join(__dirname,'..','fixtures')+'/';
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
  // Jinglera's server is «down» by default, so every test checks today's behaviour; server-session.js routes it itself
  await ctx.route('https://api.jinglera.com/**', r=>r.abort());
  await ctx.route('https://accounts.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:'window.google=window.google||{}; google.accounts={oauth2:{initTokenClient:()=>({}),revoke:()=>{}}};' }));
  await ctx.route('https://apis.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:'window.gapi={load:(n,c)=>typeof c==="function"?c():c.callback()};' }));
  await ctx.route('https://www.googleapis.com/**', async r=>{
    const req=r.request(), u=new URL(req.url()), meth=req.method(), path=u.pathname;
    const J=o=>r.fulfill({ status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body:JSON.stringify(o) });
    let m;
    if(meth==='GET' && path==='/drive/v3/about') return J({ user:{ emailAddress:'test@example.com' } });
    if(meth==='GET' && path==='/drive/v3/files'){ const q=u.searchParams.get('q')||''; return J({ files:[...drive.files.values()].filter(f=>matchQ(f,q)).map(pub) }); }
    if(meth==='GET' && (m=/^\/drive\/v3\/files\/([^/]+)$/.exec(path))){ const id=decodeURIComponent(m[1]); if(id==='root') return J({ id:'root' }); const f=drive.files.get(id); if(!f) return r.fulfill({status:404,body:'{}'});
      if(u.searchParams.get('alt')==='media') return r.fulfill({ status:200, contentType:f.mimeType, body:f.data }); return J(pub(f)); }
    if(meth==='POST' && path==='/drive/v3/files'){ const b=JSON.parse(req.postData()); return J(pub(add({ name:b.name, mimeType:b.mimeType, parents:b.parents||['root'], appProperties:b.appProperties||{} }))); }
    if(meth==='POST' && (m=/^\/drive\/v3\/files\/([^/]+)\/copy$/.exec(path))){ const src=drive.files.get(m[1]); const b=JSON.parse(req.postData()); return J(pub(add({ name:b.name, mimeType:src.mimeType, parents:b.parents, data:src.data }))); }
    if(meth==='PATCH' && (m=/^\/drive\/v3\/files\/([^/]+)$/.exec(path))){ const f=drive.files.get(m[1]); const b=JSON.parse(req.postData()||'{}'); Object.assign(f, b);
      const ap=u.searchParams.get('addParents'), rp=u.searchParams.get('removeParents'); if(rp) f.parents=f.parents.filter(x=>!rp.split(',').includes(x)); if(ap) f.parents.push(ap); f.modifiedTime=new Date().toISOString(); return J(pub(f)); }
    if(path==='/upload/drive/v3/files' && meth==='POST'){ const raw=req.postDataBuffer(); const s=raw.toString('latin1'); const bnd=/boundary=(\S+)/.exec(req.headers()['content-type'])[1];
      const parts=s.split('--'+bnd); const meta=JSON.parse(parts[1].split('\r\n\r\n')[1]); const p2=parts[2]; const i=p2.indexOf('\r\n\r\n')+4; const data=Buffer.from(p2.slice(i, p2.length-2),'latin1');
      return J(pub(add({ name:meta.name, mimeType:meta.mimeType||'audio/wav', parents:meta.parents, appProperties:meta.appProperties||{}, data }))); }
    if((m=/^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(path)) && meth==='PATCH'){ const f=drive.files.get(m[1]); f.data=req.postDataBuffer(); f.size=f.data.length; f.modifiedTime=new Date(Date.now()+(++drive.n)).toISOString(); return J(pub(f)); }
    console.log('UNHANDLED', meth, req.url()); return r.fulfill({ status:500, body:'{}' });
  });
}

module.exports={ drive, add, route, FOLDER };
