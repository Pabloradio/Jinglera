// Drive picker from each entry point: welcome step 2, bottom «Añadir», empty tile «+», empty-panel sheet
const { chromium } = require('playwright'); const fs=require('fs');
const path=require('path'); const ROOT=path.resolve(__dirname,'..'), SP=path.join(__dirname,'out')+'/', D=path.join(__dirname,'fixtures')+'/'; fs.mkdirSync(SP,{recursive:true});
const { drive, add, route, FOLDER } = require('./lib/gmock.js');
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m);
// a folder «Cuñas» with 2 audios and a subfolder «Efectos» with 1, plus 2 loose audios (all different files: the same file is never added twice)
const wav=(f,n)=>Buffer.concat([fs.readFileSync(D+f), Buffer.alloc(n*2)]);
const cun=add({ name:'Cuñas', mimeType:FOLDER }); const ef=add({ name:'Efectos', mimeType:FOLDER, parents:[cun.id] });
add({ name:'C1.wav', mimeType:'audio/wav', parents:[cun.id], data:wav('Base.wav',1) });
add({ name:'C2.wav', mimeType:'audio/wav', parents:[cun.id], data:wav('E.wav',1) });
add({ name:'X1.wav', mimeType:'audio/wav', parents:[ef.id], data:fs.readFileSync(D+'Flojo.wav') });
const a1=add({ name:'Suelto 1.wav', mimeType:'audio/wav', data:wav('E.wav',2) });
const a2=add({ name:'Suelto 2.wav', mimeType:'audio/wav', data:wav('Base.wav',2) });
(async()=>{
  const srv=require('http').createServer((q,r)=>{ try{ let p=q.url.split('?')[0]; if(p.endsWith('/')) p+='index.html'; r.setHeader('content-type','text/html; charset=utf-8'); r.end(fs.readFileSync(ROOT+p)); }catch(e){ r.statusCode=404; r.end(); } }).listen(8787);
  const b=await chromium.launch(); const errs=[];
  const PICK=JSON.stringify([{id:a1.id,name:a1.name,mimeType:'audio/wav'},{id:a2.id,name:a2.name,mimeType:'audio/wav'},{id:cun.id,name:'Cuñas',mimeType:FOLDER}]);
  const initial=new Set(drive.files.keys());
  const run=async(label, open)=>{ for(const k of [...drive.files.keys()]) if(!initial.has(k)) drive.files.delete(k);
    const ctx=await b.newContext({ viewport:{width:1280,height:800}, serviceWorkers:'block', locale:'es-ES' }); await route(ctx);
    await ctx.addInitScript(p=>{ delete window.showOpenFilePicker; localStorage.setItem('jinglera-gtok', JSON.stringify({ t:'TOKEN', e:Date.now()+3600e3 }));
      window.__feat=[]; const docs=JSON.parse(p);
      const B=function(){ const self=this; this.cb=null; this.addView=()=>self; this.enableFeature=f=>{ window.__feat.push(f); return self; }; ['setOAuthToken','setDeveloperKey','setAppId','setLocale','setTitle','setOrigin'].forEach(k=>this[k]=()=>self);
        this.setCallback=c=>{ self.cb=c; return self; }; this.build=()=>({ setVisible:()=>setTimeout(()=>self.cb({ action:'picked', docs }), 50) }); };
      const V=function(){ const s=this; ['setIncludeFolders','setSelectFolderEnabled','setMimeTypes','setParent','setMode'].forEach(k=>this[k]=()=>s); this.setQuery=q=>{ window.__query=q; return s; }; };
      Object.defineProperty(window,'google',{ configurable:true, get(){ return window.__g; }, set(v){ window.__g=v; if(v) v.picker={ PickerBuilder:B, DocsView:V, ViewId:{DOCS:'docs',FOLDERS:'folders'}, Feature:{MULTISELECT_ENABLED:'multi'}, Action:{PICKED:'picked',CANCEL:'cancel'} }; } });
      window.google={};
    }, PICK);
    const page=await ctx.newPage(); page.on('pageerror', e=>errs.push(label+': '+e.message));
    await page.goto('http://localhost:8787/'); await page.waitForTimeout(500);
    await page.evaluate(async()=>{ DEV.mode='cloud'; DEV.gStore=true; DEV.source='auto'; DEV.pickerOk=true; persistDev(); document.querySelectorAll('.scrim').forEach(x=>x.remove()); await connectSource(true); });
    await page.waitForTimeout(700);
    await open(page);
    await page.waitForFunction(()=>!document.querySelector('.progress:not([hidden])'), null, {timeout:20000}).catch(()=>{});
    await page.waitForTimeout(2500);
    const dlg=await page.$('.scrim h2') ? await page.textContent('.scrim h2') : '';
    const r=await page.evaluate(()=>({ feat:window.__feat, audios:S.audios.map(a=>a.name).sort().join(','), tiles:S.pages.map(p=>p.name+':'+p.tiles.length).join(' ') }));
    ok(r.feat.includes('multi') && r.audios.split(',').length===5, label+' → selección múltiple: '+r.feat.includes('multi')+' · audios: '+r.audios+' · '+r.tiles+(dlg?' · pregunta: «'+dlg+'»':''));
    await ctx.close();
  };
  if(process.argv[2]!=='tile'){
  await run('bienvenida', async p=>{ await p.evaluate(()=>showStartSheet()); await p.fill('#ws-name','La mañana'); await p.click('#ws-create'); await p.waitForTimeout(200); await p.click('#ad-gd'); });
  await run('botón Añadir', async p=>{ await p.click('#addbtn'); await p.waitForTimeout(200); await p.click('#ad-gd'); });
  }
  await run('Fonoteca: buscar en Drive', async p=>{ await p.evaluate(()=>librarySheet()); await p.waitForTimeout(300);
    const hid0=await p.$eval('#lib-more', e=>e.hidden); await p.fill('#lib-q','Suelto'); await p.waitForTimeout(150);
    const txt=await p.$eval('#lib-more', e=>e.hidden?'(oculto)':e.textContent);
    ok(hid0 && /Busca «Suelto» en:/.test(txt) && /Google Drive/.test(txt) && /este dispositivo/.test(txt), 'Fonoteca: al escribir aparece «'+txt+'» (antes oculto: '+hid0+')');
    await p.click('#lib-more-gd'); await p.waitForTimeout(300);
    ok(await p.evaluate(()=>window.__query)==='Suelto', 'Fonoteca: el selector de Drive se abre buscando «'+await p.evaluate(()=>window.__query)+'»'); });
  await run('casilla +', async p=>{ await p.locator('.page[data-pi="0"] .tile').nth(2).click(); await p.waitForTimeout(300); console.log('MENU', await p.$$eval('.menu button', e=>e.map(x=>x.textContent)), await p.$$eval('.scrim h2', e=>e.map(x=>x.textContent))); await p.click('.menu button:has-text("Google Drive")'); });
  console.log('ERRORES:', errs.length?errs:'ninguno'); await b.close(); srv.close();
})();
