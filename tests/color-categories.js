// 0.34.1: categories edited in the list: name, condition, «y», condition, colour
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8808);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['ordenador',{ viewport:{width:1280,height:800} }],['movil',devices['Pixel 7']]]){
  const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8808/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'Base.wav',D+'E.wav',D+'Flojo.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===3); await page.waitForTimeout(1500);
  await page.evaluate(()=>{ const [a,b2,c]=S.audios; a.duration=3; b2.duration=12; b2.name='Cuña verano'; c.duration=25; c.name='Cuña otoño'; render(); });
  if(label==='ordenador'){ const mig=await page.evaluate(()=>normalizeState({ version:3, settings:{ colorRules:[{id:'m',name:'Medianos',on:true,c:'#5c940d',min:5,max:20,q:'cuña'},{k:'short',on:true,c:'#e67700',n:4}] }, audios:[], shows:[] }).settings.colorRules.map(r=>r.name+': '+JSON.stringify(r.conds)).join(' | '));
    ok(/Medianos: \[\{"t":"between","a":5,"b":20\},\{"t":"name","q":"cuña"\}\]/.test(mig) && /Cortos: \[\{"t":"less","a":4\}\]/.test(mig), 'las de antes se convierten: '+mig); }
  await page.evaluate(()=>settingsSheet('display')); await page.waitForTimeout(500);
  await page.click('text=+ Nueva categoría'); await page.waitForTimeout(200);
  const row=page.locator('#s-crules .crule').last();
  await row.locator('.cr-name').fill('Cuñas medianas');
  await row.locator('.cr-sel').first().selectOption('between'); await row.locator('.cr-num').nth(0).fill('5'); await row.locator('.cr-num').nth(1).fill('20');
  await row.locator('.cr-more').click(); await page.waitForTimeout(100);
  const row2=page.locator('#s-crules .crule').last();
  await row2.locator('.cr-sel').nth(1).selectOption('name'); await row2.locator('.cr-txt').fill('cuña'); await page.waitForTimeout(700);
  const r=await page.evaluate(()=>{ const x=set().colorRules[set().colorRules.length-1]; return [x.name, JSON.stringify(x.conds)]; });
  const cols=await page.evaluate(()=>PV()[0].tiles.sort((x,y)=>x.pos-y.pos).map(t=>tileColor(t)));
  const mine=await page.evaluate(()=>set().colorRules[set().colorRules.length-1].c);
  await page.evaluate(()=>document.querySelector('#s-crules').scrollIntoView({block:'center'})); await page.waitForTimeout(150); await page.screenshot({path:SP+'v341-'+label+'.png'});
  ok(r[0]==='Cuñas medianas' && r[1]==='[{"t":"between","a":5,"b":20},{"t":"name","q":"cuña"}]' && cols[1]===mine && cols[2]!==mine && cols[0]!==mine, label+': «'+r[0]+'» '+r[1]+' → solo la cuña de 12 s toma su color');
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
