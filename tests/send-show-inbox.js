// 0.58/0.59: send a show to a Google account with the saved session: a dot on the show menu and «Shows recibidos» in their
// Jinglera (Abrir / Rechazar / Bloquear, history of earlier ones), Google emails the link, and the link opens it without the picker
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const PORT=8798;
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(PORT);
  const b=await chromium.launch(); const errs=[];
  // Simulated server: one inbox shared by everybody in this test (the recipient is whoever asks)
  const S={ calls:[], inbox:[], blocked:false, n:0 }; const perms=[];
  const mk=async(name)=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.route(/\/drive\/v3\/files\/[^/]+\/permissions/, r=>{ const u=new URL(r.request().url()); perms.push({ notify:u.searchParams.get('sendNotificationEmail'), msg:u.searchParams.get('emailMessage'), body:JSON.parse(r.request().postData()) }); r.fulfill({ status:200, contentType:'application/json', body:'{"id":"p1"}' }); });
    await ctx.route('https://api.jinglera.com/**', async r=>{
      const q=r.request(), u=new URL(q.url()), p=u.pathname;
      const cors={ 'access-control-allow-origin':'http://localhost:'+PORT, 'access-control-allow-credentials':'true', 'access-control-allow-headers':'Content-Type, X-Jinglera', 'access-control-allow-methods':'GET, POST, DELETE' };
      if(q.method()==='OPTIONS') return r.fulfill({ status:204, headers:cors });
      S.calls.push({ who:name, m:q.method(), p, body:q.postData() });
      const J=(st,o)=>r.fulfill({ status:st, contentType:'application/json', headers:cors, body:JSON.stringify(o) });
      let m;
      if(p==='/health') return J(200,{ ok:true });
      if(p==='/auth/token') return J(200,{ accessToken:'SRV2', expiresIn:3599 });
      if(p==='/inbox' && q.method()==='POST'){ const bd=JSON.parse(q.postData()); const it={ id:'IN'+(++S.n), from:'Ana', show:bd.show, message:bd.message, fileId:bd.fileId, sentAt:Date.now(), expiresAt:Date.now()+bd.days*864e5 }; if(!S.blocked) S.inbox.push(it); return J(200,{ ok:true, id:it.id, expiresAt:it.expiresAt }); }
      if(p==='/inbox' && q.method()==='GET') return J(200,{ items:S.inbox.map(({fileId,...x})=>x) });
      if((m=/^\/inbox\/([^/]+)\/file$/.exec(p))){ const it=S.inbox.find(x=>x.id===m[1]); if(!it) return J(404,{ error:'not_found' }); return r.fulfill({ status:200, contentType:'application/zip', headers:cors, body:drive.files.get(it.fileId).data }); }
      if((m=/^\/inbox\/([^/]+)\/dismiss$/.exec(p))){ S.inbox=S.inbox.filter(x=>x.id!==m[1]); return J(200,{ ok:true }); }
      if(p==='/blocks'){ S.blocked=true; S.inbox=[]; return J(200,{ ok:true }); }
      return J(404,{ error:'not_found' });
    });
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message)); return [ctx,page]; };
  const signedIn=async(P)=>{ await P.goto('http://localhost:'+PORT+'/'); await P.waitForTimeout(400);
    await P.evaluate(()=>{ localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; DEV.srv=true; persistDev(); });
    await P.reload(); await P.waitForTimeout(800); await P.evaluate(()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); set().detectAcapella=false; }); };

  // ---- A sends to Bea's Google account
  const [ca,A]=await mk('A'); await signedIn(A);
  const [fc]=await Promise.all([A.waitForEvent('filechooser'), A.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav']);
  await A.waitForFunction(()=>S.pages[0].tiles.length===2 && S.audios.every(a=>a.driveId), null, {timeout:15000});
  const send=async(show, days)=>{ await A.evaluate(n=>{ openShow().name=n; touch(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); sendShowDlg(); }, show); await A.waitForTimeout(200);
    if(days) await A.selectOption('#sv-days', String(days));
    await A.click('#sv-g'); await A.waitForTimeout(150);
    const note=await A.textContent('.scrim .note'); await A.fill('#se-to','bea@gmail.com'); await A.fill('#se-msg','Para el lunes'); await A.click('#se-go');
    await A.waitForSelector('.scrim h2:has-text("Enviado")', {timeout:15000}); const out={ note, done:await A.textContent('.scrim .note'), link:await A.inputValue('#se-link') }; await A.click('#se-ok'); return out; };
  const s1=await send('La mañana', 90);
  ok(/Le aparece en su Jinglera/.test(s1.note) && /3 meses/.test(s1.note), 'la ventana explica que le aparece en su Jinglera, durante el plazo elegido: '+s1.note);
  await A.screenshot({path:SP+'v58-enviado.png'});
  const post=JSON.parse(S.calls.find(c=>c.p==='/inbox' && c.m==='POST').body);
  ok(post.to==='bea@gmail.com' && post.show==='La mañana' && post.message==='Para el lunes' && post.days===90 && post.fileId, 'el show va a su bandeja en Jinglera: '+JSON.stringify(post));
  ok(/le aparecerá a bea@gmail.com en su Jinglera/.test(s1.done), 'al terminar: '+s1.done);
  ok(perms[0].notify==='true' && perms[0].msg.includes(s1.link) && /&in=IN1/.test(s1.link), 'Google le manda el correo, con el enlace que apunta a su bandeja: '+s1.link);

  // ---- Bea opens her Jinglera: nothing pops up; a dot, one small notice and «Shows recibidos»
  const [cb,B]=await mk('B'); await signedIn(B);
  await B.waitForFunction(()=>document.querySelector('.top .brand').classList.contains('rcv'), null, {timeout:10000});
  const t1=await B.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | '));
  ok(!(await B.$('.scrim')) && /Ana te ha enviado el show «La mañana»/.test(t1) && /Ver/.test(t1), 'al abrir la app: sin ventanas, punto en el menú de shows y un aviso pequeño: '+t1);
  await B.screenshot({path:SP+'v59-punto.png'});
  await B.click('.top .brand'); await B.waitForTimeout(200);
  const line=await B.$('.menu button:has-text("Shows recibidos")');
  ok(line && await line.evaluate(e=>e.classList.contains('ndot')), 'menú de shows: «Shows recibidos» con su punto');
  await B.screenshot({path:SP+'v59-menu.png'});
  await line.click(); await B.waitForSelector('.scrim h2:has-text("Shows recibidos")');
  ok(/Pendientes/.test(await B.textContent('.scrim')) && /De Ana/.test(await B.textContent('.scrim')) && /Para el lunes/.test(await B.textContent('.scrim')), 'la ventana lista lo pendiente, de quién y su mensaje');
  ok(!(await B.evaluate(()=>document.querySelector('.top .brand').classList.contains('rcv'))), 'al abrir la ventana, el punto se va');
  await B.screenshot({path:SP+'v59-recibidos.png'});
  await B.click('.scrim [data-a=open]'); await B.waitForSelector('.scrim h2:has-text("Abrir el show «La mañana»")', {timeout:10000});
  await B.click('.scrim [data-a=yes]'); await B.waitForTimeout(1200);
  const st=await B.evaluate(()=>[openShow().name, openShow().pages[0].tiles.length]);
  ok(st[0]==='La mañana' && st[1]===2, 'se abre sin el selector de Google: '+JSON.stringify(st));
  await B.waitForTimeout(300);
  ok(S.inbox.length===0 && S.calls.some(c=>c.who==='B' && /\/dismiss$/.test(c.p)), 'una vez dentro, sale de la bandeja del servidor');

  // ---- «Rechazar» and «Bloquear» from the window; earlier ones stay listed
  await send('La tarde'); await send('La noche');
  await B.evaluate(()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); return checkInbox(true); }); await B.waitForTimeout(300);
  const t2=await B.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | '));
  ok(/Te han enviado 2 shows/.test(t2), 'dos nuevos: un solo aviso: '+t2);
  await B.evaluate(()=>receivedSheet()); await B.waitForSelector('.scrim h2:has-text("Shows recibidos")');
  await B.click('.scrim .pl-row:has-text("La tarde") [data-a=no]'); await B.waitForTimeout(400);
  ok(S.inbox.length===1 && /rechazado el/.test(await B.textContent('.scrim .pl-row:has-text("La tarde")')), '«Rechazar»: sale del servidor y queda en Anteriores como rechazado');
  await B.click('.scrim .pl-row:has-text("La noche") [data-a=block]'); await B.waitForSelector('.scrim h2:has-text("¿Bloquear a Ana?")'); await B.click('.scrim [data-a=yes]'); await B.waitForTimeout(400);
  ok(S.blocked && S.inbox.length===0 && /bloqueaste/.test(await B.textContent('.scrim .pl-row:has-text("La noche")')), 'bloquear pide confirmación, avisa al servidor y queda anotado');
  const lm=await B.$('.scrim .pl-row:has-text("La mañana") [data-a=go]');
  ok(!!lm, 'el abierto antes ofrece «Ir al show»');
  await B.screenshot({path:SP+'v59-anteriores.png'});
  await B.click('#rc-ok'); S.blocked=false;

  // ---- one that ends before it is opened: listed as expired, cannot be opened
  await send('El lunes'); await B.evaluate(()=>checkInbox(true)); await B.waitForTimeout(300);
  S.inbox=[]; await B.evaluate(()=>{ DEV.received[0].expiresAt=Date.now()-1000; return checkInbox(true); }); await B.waitForTimeout(300);
  await B.evaluate(()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); receivedSheet(); }); await B.waitForSelector('.scrim h2:has-text("Shows recibidos")');
  const ex=await B.textContent('.scrim .pl-row:has-text("El lunes")');
  ok(/caducó el/.test(ex) && !(await B.$('.scrim .pl-row:has-text("El lunes") [data-a=open]')), 'caducado: se ve en la lista, sin «Abrir»: '+ex);
  await B.click('#rc-ok');

  // ---- the link of Google's email, opened with the saved session: straight from the inbox, no picker
  const s4=await send('El finde');
  const [cc,C]=await mk('C'); await signedIn(C);
  await C.goto(s4.link.replace(/^https?:\/\/[^/]+/,'http://localhost:'+PORT)); await C.waitForSelector('.scrim h2:has-text("Abrir el show «El finde»")', {timeout:10000});
  ok(!(await C.evaluate(()=>window.__fileIds)), 'el enlace del correo lo abre directamente, sin el selector de Google');
  await C.click('.scrim [data-a=yes]'); await C.waitForTimeout(1000);
  ok(await C.evaluate(()=>openShow().name)==='El finde' && S.inbox.length===0 && await C.evaluate(()=>DEV.received.some(r=>r.show==='El finde' && r.state==='opened')), 'show abierto, fuera de la bandeja y anotado como abierto');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
