// 0.33.2: create, delete and drag colour categories
const { chromium, devices } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8806);
  const b=await chromium.launch(); const errs=[];
  for(const [label,opt] of [['ratón',{ viewport:{width:1280,height:800} }],['dedo',devices['Pixel 7']]]){
  const ctx=await b.newContext({ ...opt, serviceWorkers:'block', locale:'es-ES' }); await ctx.addInitScript(()=>{ delete window.showOpenFilePicker; Element.prototype.requestFullscreen=()=>Promise.resolve(); });
  const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(e.message));
  await page.goto('http://localhost:8806/'); await page.waitForTimeout(500); await page.click('#md-local'); await page.waitForTimeout(200); await page.click('#ws-x'); await page.evaluate(()=>{ set().detectAcapella=false; });
  const [fc]=await Promise.all([page.waitForEvent('filechooser'), page.evaluate(()=>{ pickFiles(true).then(fs=>addFiles(PV()[0], fs)); })]); await fc.setFiles([D+'E.wav']);
  await page.waitForFunction(()=>S.pages[0].tiles.length===1); await page.waitForTimeout(1200);
  await page.evaluate(()=>{ S.audios[0].name='Cuña verano'; render(); });
  await page.evaluate(()=>settingsSheet('display')); await page.waitForTimeout(500);
  const names=()=>page.$$eval('#s-crules .crule', e=>e.map(x=>x.dataset.id.split('-')[0]).join(','));
  // delete «En bucle»
  await page.locator('#s-crules .crule[data-id="long"] .cr-del').click(); await page.waitForTimeout(150);
  // create «Con … en el nombre» = cuña
  await page.click('text=+ Nueva categoría'); await page.waitForTimeout(200); await page.locator('#s-crules .crule').last().locator('.cr-name').fill('Cuñas'); await page.locator('#s-crules .crule').last().locator('.cr-sel').selectOption('name'); await page.locator('#s-crules .crule').last().locator('.cr-txt').fill('cuña'); await page.waitForTimeout(200);
  const n1=await names();
  // drag the new one (last) to the top
  const h=page.locator('#s-crules .crule').last().locator('.cr-drag'); const hb=await h.boundingBox(); const top=await page.locator('#s-crules .crule').first().boundingBox();
  await page.evaluate(()=>document.querySelector('#s-crules').scrollIntoView({block:'center'}));
  const hb2=await h.boundingBox(); const top2=await page.locator('#s-crules .crule').first().boundingBox();
  await page.mouse.move(hb2.x+hb2.width/2, hb2.y+hb2.height/2); await page.mouse.down(); await page.mouse.move(hb2.x+5, top2.y+5, {steps:8}); await page.mouse.up(); await page.waitForTimeout(300);
  const n2=await names();
  const col=await page.evaluate(()=>getComputedStyle(document.querySelector('.tile[data-id]')).backgroundColor);
  const rule0=await page.evaluate(()=>set().colorRules[0]);
  await page.screenshot({path:SP+'v332-'+label+'.png'});
  ok(!n1.includes('long') && n1.startsWith('short,acap,cat') && n2.startsWith('cat') && JSON.stringify(rule0.conds).includes('cuña') && col!=='rgb(33, 37, 41)', label+': borrar «Largos», crear «Cuñas» y arrastrarla arriba: '+n1+' → '+n2+' · casilla '+col);
  await ctx.close();
  }
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
