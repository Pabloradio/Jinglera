// 0.57: send a show with a link (WhatsApp, Telegram…): the recipient needs no Google account; copy, share menu, failures
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, route } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
const PORT=8797, TOKEN='T'.repeat(20)+'abcdefghijklmnopqrstuvw';   // 43 characters, like the server's
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(PORT);
  const b=await chromium.launch(); const errs=[];
  // Simulated server: S.mode 'up' | 'down' | 'limit'; links[token] = Drive file id
  const S={ mode:'up', calls:[], links:{}, deleted:[] };
  const mk=async(name, opt)=>{ const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES', ...(opt||{}) }); await route(ctx);
    await ctx.route(/\/drive\/v3\/files\/[^/?]+(\?|$)/, r=>{ if(r.request().method()!=='DELETE') return r.fallback(); const id=new URL(r.request().url()).pathname.split('/').pop(); S.deleted.push(id); drive.files.delete(id); r.fulfill({ status:204, body:'' }); });
    await ctx.route('https://api.jinglera.com/**', async r=>{
      const q=r.request(), u=new URL(q.url());
      const cors={ 'access-control-allow-origin':'http://localhost:'+PORT, 'access-control-allow-credentials':'true', 'access-control-allow-headers':'Content-Type, X-Jinglera', 'access-control-allow-methods':'GET, POST, DELETE' };
      if(q.method()==='OPTIONS') return r.fulfill({ status:204, headers:cors });
      S.calls.push({ m:q.method(), p:u.pathname, cred:!!q.headers()['x-jinglera'], body:q.postData() });
      if(S.mode==='down') return r.abort();
      const J=(st,o)=>r.fulfill({ status:st, contentType:'application/json', headers:cors, body:JSON.stringify(o) });
      if(u.pathname==='/health') return J(200,{ ok:true });
      if(u.pathname==='/auth/token') return J(200,{ accessToken:'SRV2', expiresIn:3599 });
      if(u.pathname==='/links' && q.method()==='POST'){ if(S.mode==='limit') return J(429,{ error:'limit_link' }); const bd=JSON.parse(q.postData()); S.links[TOKEN]=bd.fileId; return J(200,{ ok:true, token:TOKEN, url:'https://jinglera.com/#link='+TOKEN }); }
      let m; if(q.method()==='GET' && (m=/^\/links\/(.+)$/.exec(u.pathname))){ const f=drive.files.get(S.links[m[1]]); if(!f) return J(404,{ error:'not_found' });
        return r.fulfill({ status:200, contentType:'application/zip', headers:cors, body:f.data }); }
      return J(404,{ error:'not_found' });
    });
    await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; window.__shared=[]; navigator.share=d=>{ window.__shared.push(d); return Promise.resolve(); }; });
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(name+': '+e.message)); return [ctx,page]; };

  // ---- A sends, with its Google session saved on Jinglera's server (DEV.srv)
  const [ca,A]=await mk('A', { ...devices['Pixel 7'], permissions:['clipboard-read','clipboard-write'] });
  await A.goto('http://localhost:'+PORT+'/'); await A.waitForTimeout(500);
  await A.evaluate(async()=>{ localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 })); DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; DEV.srv=true; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); });
  await A.reload(); await A.waitForTimeout(800);
  await A.evaluate(async()=>{ document.querySelectorAll('.scrim').forEach(x=>x.remove()); if(!GD.signedIn) await connectSource(true); set().detectAcapella=false; });
  await A.waitForTimeout(500);
  const [fc]=await Promise.all([A.waitForEvent('filechooser'), A.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav']);
  await A.waitForFunction(()=>S.pages[0].tiles.length===2 && S.audios.every(a=>a.driveId), null, {timeout:15000});
  await A.evaluate(()=>{ openShow().name='La mañana'; touch(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); sendShowDlg(); }); await A.waitForTimeout(300);
  const opts=await A.$$eval('.scrim .wcard b, .scrim .linkbtn', e=>e.map(x=>x.textContent));
  ok(opts[0]==='Con un enlace' && opts[1]==='A su cuenta de Google' && /archivo/.test(opts[2]||'') && opts.length===3, 'ventana «Enviar»: primero «Con un enlace», luego su cuenta de Google y el archivo: '+opts.join(' · '));
  ok(/no necesita cuenta de Google/.test(await A.textContent('#sv-link')), 'la opción explica que quien lo recibe no necesita Google');
  const daysOpts=await A.$$eval('#sv-days option', e=>e.map(x=>x.value+'='+x.textContent));
  ok(daysOpts.join(',')==='7=1 semana,30=1 mes,90=3 meses' && await A.inputValue('#sv-days')==='30', 'plazo a elegir (1 mes por defecto): '+daysOpts.join(', '));
  await A.screenshot({path:SP+'v57-enviar.png'});
  await A.click('#sv-link');
  await A.waitForSelector('.scrim h2:has-text("El enlace está listo")', {timeout:15000});
  await A.screenshot({path:SP+'v57-enlace.png'});
  const link=await A.inputValue('#sl-link');
  const zipf=[...drive.files.values()].find(f=>/\.zip$/.test(f.name)), sent=[...drive.files.values()].find(f=>f.appProperties.jinglera==='sent');
  const post=S.calls.find(c=>c.p==='/links');
  ok(zipf && sent && zipf.parents[0]===sent.id && post && JSON.parse(post.body).fileId===zipf.id && JSON.parse(post.body).show==='La mañana' && JSON.parse(post.body).days===30 && post.cred, 'el show va a Shows enviados y el servidor crea el enlace de ese archivo, para 1 mes');
  ok(/funciona 1 mes/.test(await A.textContent('.scrim .note')), 'la ventana dice cuánto dura el enlace');
  ok(link==='http://localhost:'+PORT+'/#link='+TOKEN+'&show=La%20ma%C3%B1ana', 'enlace: '+link);
  const btns=await A.$$eval('.scrim .sh-f button', e=>e.map(x=>x.textContent));
  ok(btns.includes('Copiar el enlace') && btns.includes('Compartir…'), 'botones: '+btns.join(' · '));
  await A.click('#sl-copy'); await A.waitForTimeout(200);
  ok((await A.evaluate(()=>navigator.clipboard.readText()))===link, '«Copiar el enlace» lo deja en el portapapeles');
  await A.click('#sl-sh'); await A.waitForTimeout(200);
  const sh=await A.evaluate(()=>window.__shared[0]);
  ok(sh && sh.url===link && /La mañana/.test(sh.text), '«Compartir…» abre el menú del móvil con el enlace: '+JSON.stringify(sh));
  await A.click('#sl-ok');

  // ---- B opens the link: a phone with nothing set up and no Google account
  const [cb,B]=await mk('B', devices['Pixel 7']);
  await B.goto(link); await B.waitForSelector('.scrim h2:has-text("Abrir el show")', {timeout:10000});
  ok((await B.textContent('.scrim h2'))==='Abrir el show «La mañana»' && !/link=/.test(B.url()), 'B: se descarga solo y pregunta «Abrir el show «La mañana»» (el enlace se limpia de la barra)');
  const dl=S.calls.filter(c=>c.p==='/links/'+TOKEN);
  ok(dl.length===1 && !dl[0].cred, 'una sola descarga, sin sesión ni cabeceras de la app');
  await B.screenshot({path:SP+'v57-recibir.png'});
  await B.click('.scrim [data-a=yes]'); await B.waitForTimeout(1200);
  const st=await B.evaluate(()=>[openShow()&&openShow().name, openShow()&&openShow().pages[0].tiles.length, S.audios.length]);
  ok(st[0]==='La mañana' && st[1]===2 && st[2]===2, 'B tiene el show «La mañana» con sus 2 jingles → '+JSON.stringify(st));
  ok(!!(await B.$('#modesheet')), 'después, como es su primera vez, B elige dónde guardar sus jingles');

  // ---- an old link: clear message
  const [cc,C]=await mk('C', devices['Pixel 7']);
  await C.goto('http://localhost:'+PORT+'/#link='+'X'.repeat(43)+'&show=Viejo'); await C.waitForTimeout(1500);
  const t=await C.evaluate(()=>[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | '));
  ok(/ya no funciona/.test(t), 'un enlace caducado lo dice claro: '+t);

  // ---- the sender picks 3 months: remembered on this device for the next time
  await A.evaluate(()=>sendShowDlg()); await A.waitForTimeout(200); await A.selectOption('#sv-days','90'); await A.click('#sv-link');
  await A.waitForSelector('.scrim h2:has-text("El enlace está listo")', {timeout:15000});
  const post2=S.calls.filter(c=>c.p==='/links' && c.m==='POST').pop();
  ok(JSON.parse(post2.body).days===90 && /funciona 3 meses/.test(await A.textContent('.scrim .note')), 'enlace de 3 meses');
  await A.click('#sl-ok'); await A.evaluate(()=>sendShowDlg()); await A.waitForTimeout(200);
  ok(await A.inputValue('#sv-days')==='90', 'el plazo elegido se recuerda');
  await A.click('#sv-x');

  // ---- daily limit: an honest message, the file is offered instead, and the session is not treated as «server down»
  S.mode='limit'; const before=drive.files.size;
  await A.evaluate(()=>sendShowDlg()); await A.waitForTimeout(200); await A.click('#sv-link');
  await A.waitForSelector('.scrim h2:has-text("Hoy ya no se pueden crear más enlaces")', {timeout:15000});
  const lim=await A.$$eval('.scrim button', e=>e.map(x=>x.textContent));
  ok(lim.some(x=>/archivo/.test(x)), 'límite diario: se ofrece mandar el archivo: '+lim.join(' · '));
  ok(await A.evaluate(()=>SRV.ready), 'el límite no deja el servidor «caído» (la sesión se sigue renovando)');
  ok(drive.files.size===before && S.deleted.length===1, 'el .zip sin enlace no se queda en Shows enviados');
  await A.click('.scrim [data-a=no]');

  // ---- server down
  S.mode='down'; await A.waitForTimeout(100);
  await A.evaluate(()=>sendShowDlg()); await A.waitForTimeout(200); await A.click('#sv-link');
  await A.waitForSelector('.scrim h2:has-text("No se puede crear el enlace")', {timeout:20000});
  ok(/no responde/.test(await A.textContent('.scrim')), 'sin servidor: lo dice y ofrece el archivo');
  await A.click('.scrim [data-a=no]');

  // ---- without a saved session: no upload at all, the file is offered
  S.mode='up'; await A.evaluate(()=>{ DEV.srv=false; persistDev(); }); const n0=S.calls.length, f0=drive.files.size;
  await A.evaluate(()=>sendShowDlg()); await A.waitForTimeout(200); await A.click('#sv-link');
  await A.waitForSelector('.scrim h2:has-text("No se puede crear el enlace")', {timeout:10000});
  ok(drive.files.size===f0 && !S.calls.slice(n0).some(c=>c.p==='/links'), 'sin sesión guardada no se sube nada y se ofrece el archivo');
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
