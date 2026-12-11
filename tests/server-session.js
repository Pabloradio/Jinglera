// 0.43.0: persistent Google session through Jinglera's server (api.jinglera.com): code flow, quiet renewal, fallbacks
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/'; fs.mkdirSync(SP,{recursive:true});
const { route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8795);
  const b=await chromium.launch(); const errs=[];
  const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
  // Simulated server: S.mode = 'up' | 'down'; S.token = answer of POST /auth/token; S.google = answer of POST /auth/google
  const S={ mode:'up', calls:[], token:{ status:200, body:{ accessToken:'SRV2', expiresIn:3599, name:'Ana' } }, google:{ status:200, body:{ accessToken:'SRV1', expiresIn:3599, email:'ana@example.com', name:'Ana' } } };
  await ctx.route('https://api.jinglera.com/**', async r=>{
    const q=r.request(), u=new URL(q.url()), h=q.headers();
    const cors={ 'access-control-allow-origin':'http://localhost:8795', 'access-control-allow-credentials':'true', 'access-control-allow-headers':'Content-Type, X-Jinglera', 'access-control-allow-methods':'GET, POST, DELETE' };
    if(q.method()==='OPTIONS') return r.fulfill({ status:204, headers:cors });
    S.calls.push({ m:q.method(), p:u.pathname, app:h['x-jinglera'], body:q.postData() });
    if(S.mode==='down') return r.abort();
    const J=(st,o)=>r.fulfill({ status:st, contentType:'application/json', headers:cors, body:JSON.stringify(o) });
    if(u.pathname==='/health') return J(200,{ ok:true });
    if(u.pathname==='/auth/google'){ const a=S.google; if(S.onGoogle) S.onGoogle(); return J(a.status, a.body); }
    if(u.pathname==='/auth/token') return J(S.token.status, S.token.body);
    if(u.pathname==='/me') return J(200,{ ok:true });
    if(u.pathname==='/auth/logout-all') return J(200,{ ok:true, revoked:S.revoked!==false });
    return J(404,{ error:'not_found' });
  });
  // Google's script: both clients record what they were asked and answer at once
  await ctx.route('https://accounts.google.com/**', r=>r.fulfill({ status:200, contentType:'text/javascript', body:`window.google=window.google||{}; window.__code=[]; window.__tok=[];
    google.accounts={oauth2:{revoke(t,cb){ (window.__rev=window.__rev||[]).push(t); if(cb) setTimeout(()=>cb({ successful:!window.__revFail }),10); }, hasGrantedAllScopes:(t,s)=>(t.scope||'').includes(s),
      initTokenClient(cfg){ const tc={ requestAccessToken(o){ window.__tok.push(o); setTimeout(()=>tc.callback({access_token:'POPUP',expires_in:3600,scope:cfg.scope}),20); } }; return tc; },
      initCodeClient(cfg){ return { requestCode(){ window.__code.push(cfg); setTimeout(()=>cfg.callback({code:'C'+window.__code.length,scope:cfg.scope}),20); } }; } }};` }));
  await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  const start=async()=>{ await page.goto('http://localhost:8795/'); await page.waitForTimeout(500);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await GD.prepare(); await new Promise(r=>setTimeout(r,200)); await connectSource(true); }); await page.waitForTimeout(300); };
  const bannerText=()=>page.evaluate(()=>(document.querySelector('.banner')||{}).textContent||'');
  const tapConnect=async()=>{ await page.click('.banner button:has-text("Conectar")'); };
  const st=()=>page.evaluate(()=>({ signed:GD.signedIn, tok:GD.token, srv:DEV.srv, email:DEV.gEmail, state:status.state, code:window.__code.length, pop:window.__tok.length }));

  // 1) First connection: the server answers, so Google's window is the code flow and the server keeps the session
  await start();
  ok(/Conectar/.test(await bannerText()), 'sin sesión, se pide conectar como siempre');
  await tapConnect(); await page.waitForFunction(()=>status.state==='ok' && GD.signedIn, null, {timeout:10000}).catch(()=>{});
  let s=await st(); const cfg=await page.evaluate(()=>window.__code[0]&&{ scope:window.__code[0].scope, inc:window.__code[0].include_granted_scopes, ux:window.__code[0].ux_mode });
  ok(s.code===1 && s.pop===0 && s.tok==='SRV1' && s.srv && s.state==='ok', 'conectar usa la ventana de Google en modo código y el servidor da el permiso: '+JSON.stringify(s));
  ok(cfg && cfg.scope==='https://www.googleapis.com/auth/drive.file' && cfg.inc===false && cfg.ux==='popup', 'solo se pide drive.file, sin sumar permisos antiguos (así no hay casillas): '+JSON.stringify(cfg));
  const g=S.calls.find(c=>c.p==='/auth/google');
  ok(g && JSON.parse(g.body).code==='C1' && g.app==='1', 'el código va al servidor con la cabecera X-Jinglera');
  ok(s.email==='ana@example.com', 'el correo de la cuenta viene del servidor: '+s.email);

  // 2) The hour ends: a new token arrives from the server, with no window and no banner
  await page.evaluate(()=>GD.expire()); await page.waitForFunction(()=>GD.signedIn, null, {timeout:5000}).catch(()=>{});
  s=await st();
  ok(s.tok==='SRV2' && s.code===1 && s.pop===0 && !/Conectar/.test(await bannerText()), 'al caducar se renueva solo, sin ventana ni aviso: '+JSON.stringify(s));

  // 3) Next day: the stored token has expired; on opening, the app renews it before asking anything
  await page.evaluate(()=>localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'OLD', e:Date.now()-1000 })));
  S.token.body.accessToken='SRV3';
  await start(); s=await st();
  ok(s.tok==='SRV3' && s.state==='ok' && !/Conectar/.test(await bannerText()), 'al abrir la app otro día entra sola con el servidor: '+JSON.stringify(s));

  // 4) The user withdrew the permission in Google: the server says 401 and the app asks for the tap as before
  S.token={ status:401, body:{ error:'reauth' } };
  await page.evaluate(()=>GD.expire()); await page.waitForTimeout(600);
  s=await st();
  ok(!s.signed && !s.srv && /Conectar/.test(await bannerText()), 'si el servidor ya no tiene permiso (401), se vuelve a pedir conectar: '+JSON.stringify(s));
  ok(await page.evaluate(()=>/Google retiró/.test(srvEndText())), 'y se apunta el motivo: '+await page.evaluate(()=>srvEndText()));
  const n401=S.calls.filter(c=>c.p==='/auth/token').length;
  await page.evaluate(()=>onGoogleExpired()); await page.waitForTimeout(200);
  ok(S.calls.filter(c=>c.p==='/auth/token').length===n401, 'sin sesión en el servidor no se insiste');

  // 5) Google skipped its consent screen and gave no long-lived permission: the server withdraws it (409) and, after one more
  // tap, the code window opens again; this time Google shows the screen and the server keeps the session
  S.google={ status:409, body:{ error:'consent_required' } };
  S.onGoogle=()=>{ S.google={ status:200, body:{ accessToken:'SRV4', expiresIn:3599, email:'ana@example.com' } }; S.onGoogle=null; };
  let b5=await st();
  await tapConnect();
  await page.waitForSelector('.scrim h2:has-text("Conectar con Google")', {timeout:5000}).catch(()=>{});
  await page.click('.scrim [data-a=yes]');
  await page.waitForFunction(()=>status.state==='ok' && GD.signedIn, null, {timeout:10000}).catch(()=>{});
  s=await st();
  ok(s.tok==='SRV4' && s.code===b5.code+2 && s.pop===b5.pop && s.srv, 'sin permiso duradero (Google no enseñó su pantalla), «Continuar» repite la ventana en modo código y el servidor guarda la sesión: '+JSON.stringify(s));

  // 5b) The server fails again after that second window: one more tap and today's window
  await page.evaluate(()=>{ DEV.srv=false; persistDev(); GD.expire(); }); await page.waitForTimeout(300);
  S.google={ status:409, body:{ error:'consent_required' } };
  b5=await st();
  await tapConnect();
  for(let i=0;i<2;i++){ await page.waitForSelector('.scrim h2:has-text("Conectar con Google")', {timeout:5000}).catch(()=>{}); await page.click('.scrim [data-a=yes]'); await page.waitForTimeout(300); }
  await page.waitForFunction(()=>status.state==='ok' && GD.signedIn, null, {timeout:10000}).catch(()=>{});
  s=await st();
  ok(s.tok==='POPUP' && s.pop===b5.pop+1 && s.code===b5.code+2 && !s.srv && s.state==='ok', 'si tampoco funciona la segunda vez, la ventana de siempre y conecta: '+JSON.stringify(s));

  // 6) The server goes down: the first window finds out (one more tap, «Continuar»); after that, today's window straight away
  S.mode='down';
  await page.evaluate(()=>{ GD.expire(); }); await page.waitForTimeout(300);
  let before=await st();
  await tapConnect();
  await page.waitForSelector('.scrim h2:has-text("Conectar con Google")', {timeout:5000}).catch(()=>{});
  await page.click('.scrim [data-a=yes]');
  await page.waitForFunction(()=>status.state==='ok' && GD.signedIn, null, {timeout:10000}).catch(()=>{});
  s=await st();
  ok(s.tok==='POPUP' && s.pop===before.pop+1 && s.state==='ok', 'el servidor se cae justo al conectar: «Continuar» y la ventana de siempre: '+JSON.stringify(s));
  await page.evaluate(()=>{ GD.expire(); }); await page.waitForTimeout(300);
  before=await st(); S.calls.length=0;
  await tapConnect(); await page.waitForFunction(()=>status.state==='ok' && GD.signedIn, null, {timeout:10000}).catch(()=>{});
  s=await st();
  ok(s.pop===before.pop+1 && s.code===before.code && s.tok==='POPUP' && S.calls.length===0, 'con el servidor caído, la ventana de siempre, sin pasos de más ni llamadas: '+JSON.stringify(s));

  // 7) A device signed in through the server: «Cerrar sesión» makes the server forget it
  S.mode='up'; S.token={ status:200, body:{ accessToken:'SRV2', expiresIn:3599 } };
  await start(); S.calls.length=0;
  await page.evaluate(()=>{ DEV.srv=true; persistDev(); GD.signOut(); }); await page.waitForTimeout(300);
  ok(S.calls.some(c=>c.m==='POST' && c.p==='/auth/logout') && !S.calls.some(c=>c.p==='/me') && await page.evaluate(()=>!DEV.srv && !GD.signedIn), 'cerrar sesión cierra solo la de este dispositivo (sin borrar la cuenta del servidor)');
  ok(await page.evaluate(()=>/cerraste la sesión/.test(srvEndText())), 'Tus jingles explica cuándo y por qué terminó la sesión guardada: '+await page.evaluate(()=>srvEndText()));

  // 7b) Back to the app (Android): the first try fails because the network is not ready yet; returning again, or tapping
  // «Conectar», asks the server once more instead of waiting, and a popup of the same account keeps the server session
  S.mode='up'; S.token={ status:200, body:{ accessToken:'SRV5', expiresIn:3599 } };
  await start(); await page.evaluate(async()=>{ DEV.srv=true; DEV.gEmail='test@example.com'; persistDev(); await onGoogleExpired(true); });
  ok(await page.evaluate(()=>GD.signedIn), 'con sesión guardada, conecta sin ventana');
  S.mode='down'; await page.evaluate(()=>GD.expire()); await page.waitForTimeout(400);
  let ss=await page.evaluate(()=>status.text);
  ok(!/Conectar/.test(await bannerText()) && /Sin conexión/.test(ss) && await page.evaluate(()=>DEV.srv), 'si el servidor no responde un momento, no se pide conectar ni se pierde la sesión: '+ss);
  // with the server back, the 15 s check reconnects on its own
  S.mode='up'; S.token.body.accessToken='SRV4b';
  await page.waitForFunction(()=>GD.signedIn, null, {timeout:90000}).catch(()=>{});
  ok((await st()).tok==='SRV4b' && !/Conectar/.test(await bannerText()), 'en cuanto el servidor responde, vuelve sola (sin tocar nada)');
  S.token.body.accessToken='SRV5';
  S.mode='down'; await page.evaluate(()=>GD.expire()); await page.waitForTimeout(400);
  S.mode='up'; await page.waitForTimeout(10500);
  await page.evaluate(()=>{ Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true}); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(()=>GD.signedIn, null, {timeout:5000}).catch(()=>{});
  s=await st();
  ok(s.tok==='SRV5' && s.srv && !/Conectar/.test(await bannerText()), 'al volver a la app se pide otra vez al servidor sin esperar al minuto de pausa: '+JSON.stringify(s));
  S.mode='down'; await page.evaluate(()=>GD.expire()); await page.waitForTimeout(400);
  S.mode='up'; S.token.body.accessToken='SRV6'; let b7=await st();
  await page.waitForTimeout(10500);
  await page.click("#st"); await page.waitForFunction(()=>GD.signedIn, null, {timeout:5000}).catch(()=>{});
  s=await st();
  ok(s.tok==='SRV6' && s.code===b7.code && s.pop===b7.pop, '«Conectar» con sesión guardada pide primero al servidor, sin ventana de Google: '+JSON.stringify(s));
  S.mode='down'; await page.evaluate(()=>{ GD.expire(); }); await page.waitForTimeout(400);
  b7=await st();
  ok(!/Conectar/.test(await bannerText()), 'servidor caído con sesión guardada: sin aviso de «Conectar» durante unos minutos');
  await page.click('#st');   // the status («Sin conexión con Google Drive») still lets the user connect by hand
  await page.waitForFunction(()=>GD.signedIn, null, {timeout:10000}).catch(()=>{});
  s=await st();
  ok(s.tok==='POPUP' && s.srv, 'con el servidor caído, la ventana de siempre con la misma cuenta no borra la sesión guardada: '+JSON.stringify(s));
  await page.evaluate(()=>{ DEV.gEmail='otra@example.com'; persistDev(); GD.expire(); }); await page.waitForTimeout(400);
  await page.click('#st'); await page.waitForFunction(()=>GD.signedIn, null, {timeout:10000}).catch(()=>{});
  ok(!(await st()).srv, 'si la ventana conecta otra cuenta, deja de usar la sesión guardada');

  // 7d) 0.50.2: the computer sleeps for hours. While asleep it wakes for a moment now and then without network: every renewal
  // fails and the wait before the next try grows up to an hour. On waking the window was «visible» all along, so nothing says
  // the user is back: the app notices the jump in time and renews at once, without «Conectar»
  S.mode='up'; S.token={ status:200, body:{ accessToken:'SRV8', expiresIn:3599 } };
  await start(); await page.evaluate(async()=>{ DEV.srv=true; persistDev(); await onGoogleExpired(true); });
  S.mode='down';
  let early=await page.evaluate(async()=>{ await GD.renewQuiet(true); return GD.srvFailSince; });
  ok(early===0 && await page.evaluate(()=>GD.signedIn), 'una renovación anticipada que falla con el permiso aún válido no empieza a contar los 3 minutos');
  await page.evaluate(async()=>{ for(let i=0;i<5;i++) await SRV.call("GET","/health",null,true).catch(()=>{}); GD.expire(); });
  await page.waitForTimeout(400);
  S.mode='up'; S.token.body.accessToken='SRV9';
  await page.waitForTimeout(16000);
  ok(!(await page.evaluate(()=>GD.signedIn)), 'sin despertar, la app respeta la espera acumulada (prueba de control)');
  await page.evaluate(()=>{ lastTick=Date.now()-2*3600000; });   // the next 15 s tick sees two hours gone: the computer was asleep
  await page.waitForFunction(()=>GD.signedIn, null, {timeout:20000}).catch(()=>{});
  s=await st();
  ok(s.tok==='SRV9' && s.srv && s.code===0 && s.pop===0 && !/Conectar/.test(await bannerText()), 'al despertar el ordenador se renueva sola, sin «Conectar» ni ventana: '+JSON.stringify(s));

  // 7c) «Cerrar sesión en todos los dispositivos»: the server ends every session and Google's permission is withdrawn
  S.mode='up'; S.token={ status:200, body:{ accessToken:'SRV7', expiresIn:3599 } };
  await start(); await page.evaluate(async()=>{ DEV.srv=true; persistDev(); await onGoogleExpired(true); });
  S.calls.length=0; const tok7=await page.evaluate(()=>GD.token);
  await page.evaluate(()=>dataSheet()); await page.click('#dd-acts button:has-text("Cerrar sesión en todos los dispositivos")');
  await page.waitForSelector('.scrim h2:has-text("todos los dispositivos")', {timeout:5000}).catch(()=>{});
  await page.click('.scrim [data-a=yes]');
  await page.waitForFunction(()=>!GD.signedIn, null, {timeout:5000}).catch(()=>{});
  let out=await page.evaluate(()=>({ srv:DEV.srv, signed:GD.signedIn, rev:window.__rev||[], why:srvEndText(), src:DEV.source }));
  ok(S.calls.some(c=>c.m==='POST' && c.p==='/auth/logout-all') && tok7 && out.rev.includes(tok7) && !out.srv && !out.signed && out.src==='local', 'cerrar en todos: el servidor cierra todas las sesiones y se retira el permiso de Google: '+JSON.stringify(out));
  ok(/todos los dispositivos/.test(out.why), 'la ventana explica que se cerró en todos: '+out.why);
  // a device connected without the server (e.g. a network that blocks api.jinglera.com): Google's permission is withdrawn anyway
  S.mode='down'; await start(); await page.evaluate(()=>{ DEV.srv=false; persistDev(); localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'POP9', e:Date.now()+3000000 })); });
  await start(); await page.evaluate(()=>{ window.__rev=[]; });
  let r=await page.evaluate(()=>GD.signOutAll());
  ok(r===true && await page.evaluate(()=>window.__rev.includes('POP9') && !GD.signedIn), 'sin servidor, también se cierra en todos retirando el permiso con el token del dispositivo');
  // no network: nothing confirms the withdrawal → the app says so and keeps this device connected
  await page.evaluate(()=>{ localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'POP10', e:Date.now()+3000000 })); });
  await start(); await page.evaluate(()=>{ window.__revFail=true; });
  r=await page.evaluate(()=>GD.signOutAll());
  ok(r===false && await page.evaluate(()=>GD.signedIn), 'si Google no confirma, avisa del fallo y este dispositivo sigue conectado');
  await page.evaluate(()=>{ window.__revFail=false; });

  // 8) Never a flood of calls: with the server down, retries wait (at most one call)
  S.mode='up'; await start(); S.mode='down'; S.calls.length=0;
  await page.evaluate(async()=>{ DEV.srv=true; for(let i=0;i<5;i++){ await GD.renewQuiet(); } });
  ok(S.calls.length===1, 'con el servidor caído no se repiten las llamadas: '+S.calls.length);
  await page.screenshot({path:SP+'v043-servidor.png'});
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
