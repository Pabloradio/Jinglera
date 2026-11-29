# 0.20.0: free sound-effects pack (offered at start and in the Fonoteca) + Ko-fi support
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.19.1"','const APP_VERSION = "0.20.0"')
rep('const DEVICE_DEFAULTS = { installAskAt:0,','const DEVICE_DEFAULTS = { firstUse:0, supportAskAt:0, installAskAt:0,')
rep('''/* ------------------------- installable app (PWA) ------------------------- */''','''/* ------------------------- free sound-effects pack ------------------------- */
/* Original sounds synthesized for Jinglera (CC0), served next to the app: assets/sfx/pack.json + one MP3 per effect */
const SFX_BASE = IN_FRAME || !/^https?:$/.test(location.protocol) ? "https://pabloradio.github.io/Jinglera/assets/sfx/" : new URL("assets/sfx/", location.href).href;
async function loadSfxPack(){
  const had=S.pages.find(p=>p.tiles.some(t=>t.pack==="sfx1"));
  if(had){ goPage(S.pages.indexOf(had)); toast(tr("Ya tienes los efectos en el panel «{1}».", had.name)); return; }
  let pack; const files=[];
  try{
    showProgress(tr("Descargando los efectos de sonido…"), 0);
    pack=await (await fetch(SFX_BASE+"pack.json", { cache:"no-cache" })).json();
    for(let i=0;i<pack.items.length;i++){
      const it=pack.items[i]; const r=await fetch(SFX_BASE+it.file); if(!r.ok) throw new Error("HTTP "+r.status);
      const name=((it.names||{})[LANG]||it.names.en||it.id).replace(/[\\\\/:*?"<>|]/g,"-");
      const f=new File([await r.blob()], name+".mp3", { type:"audio/mpeg" }); f._sfx=it; files.push(f);
      showProgress(tr("Descargando los efectos de sonido…"), (i+1)/pack.items.length);
    }
  }catch(e){ hideProgress(); toast(tr("No se pudieron descargar los efectos: {1}", errMsg(e)), true); return; }
  hideProgress();
  const title=(pack.names||{})[LANG]||(pack.names||{}).en||"Efectos";
  let page=S.pages[cur];
  if(!(isAllEmpty() && !page.tiles.length)){ await addPage(title); page=S.pages[S.pages.length-1]; }
  else await renamePage(page, title);
  if(!page.rows){ page.rows=4; page.cols=5; }
  const added=(await addFiles(page, files)) || [];
  for(const {t} of added){ const f=files.find(x=>stripExt(x.name)===t.name); if(f){ t.color=f._sfx.color; t.pack="sfx1"; } }
  cur=S.pages.indexOf(page); touch(); render(true);
  toast(tr("{1} efectos de sonido añadidos al panel «{2}». Son de uso libre, también para emitir.", added.length, page.name));
}

/* ------------------------------ support (Ko-fi) ------------------------------ */
const DONATE_URL = "https://ko-fi.com/jinglera";
function openDonate(){ const a=document.createElement("a"); a.href=DONATE_URL; a.target="_blank"; a.rel="noopener"; document.body.appendChild(a); a.click(); a.remove(); }
/* A gentle reminder: after two weeks of use, at most every four months, never while audio plays */
function maybeAskSupport(){
  if(isAllEmpty()) return;
  if(!DEV.firstUse){ DEV.firstUse=Date.now(); persistDev(); return; }
  if(Date.now()-DEV.firstUse < 14*86400000 || (DEV.supportAskAt && Date.now()-DEV.supportAskAt < 120*86400000)) return;
  whenQuiet(()=>{ DEV.supportAskAt=Date.now(); persistDev();
    UI.banner(esc(tr("¿Te está siendo útil Jinglera? Es gratis y sin publicidad. Si quieres, puedes apoyarla invitándome a un café.")),
      [[tr("Apoyar ♥"), ()=>{ UI.banner(null); openDonate(); }, true], [tr("Ahora no"), ()=>UI.banner(null)]]); });
}

/* ------------------------- installable app (PWA) ------------------------- */''')
rep('''  setTimeout(maybeOfferInstall, 4000);''','''  setTimeout(maybeOfferInstall, 4000);
  setTimeout(maybeAskSupport, 90000);''')
# Fonoteca: free effects button
rep('''<button class="btn" id="lib-add">Añadir…</button></div>''','''<button class="btn" id="lib-add">Añadir…</button><button class="btn" id="lib-sfx" title="20 efectos de sonido de uso libre, en un panel nuevo">Efectos gratis…</button></div>''')
rep('''    $("#lib-add",sh).onclick=()=>addSheet("lib", { after:draw });''','''    $("#lib-add",sh).onclick=()=>addSheet("lib", { after:draw });
    $("#lib-sfx",sh).onclick=async()=>{ close(); await loadSfxPack(); };''')
# first-run add sheet: offer the pack
rep('''      <p class="note" id="ad-where" style="margin:0" data-notr></p>
    </div><div class="sh-f">${opts.start?''','''      ${opts.start?`<button class="wcard" id="ad-sfx"><i>${ICON.wlib}</i><b>Empezar con efectos de sonido gratis</b><span>20 efectos de uso libre (aplausos, redoble, silbato, señal horaria…) en un panel listo para usar.</span></button>`:''}
      <p class="note" id="ad-where" style="margin:0" data-notr></p>
    </div><div class="sh-f">${opts.start?''')
rep('''    $("#ad-x",sh).onclick=cl;''','''    $("#ad-x",sh).onclick=cl;
    const sx=$("#ad-sfx",sh); if(sx) sx.onclick=()=>{ cl(); loadSfxPack(); };''')
# Settings → Help: support row and credits
rep('''      ayu:()=>`<div class="grp note" style="font-size:13.5px;line-height:1.6">''','''      ayu:()=>`<div class="grp"><div class="row"><span class="lb">Apoya Jinglera<span class="hint">Jinglera es gratis y sin publicidad. Si te resulta útil, puedes invitarme a un café en Ko-fi: ayuda a mantenerla y a seguir mejorándola.</span></span><div class="ctl"><button class="btn pri" id="s-kofi">Apoyar en Ko-fi ♥</button></div></div>
        <div class="row"><span class="lb">Efectos de sonido gratis<span class="hint">20 efectos creados para Jinglera, de uso libre (dominio público, CC0), también para emitir. Se añaden en un panel nuevo.</span></span><div class="ctl"><button class="btn" id="s-sfx">Añadir…</button></div></div></div>
      <div class="grp note" style="font-size:13.5px;line-height:1.6">''')
rep('''        <div>Codificación MP3: LAME''','''        <div>Efectos de sonido del paquete gratuito: creados para Jinglera y dedicados al dominio público (CC0).</div>
        <div>Codificación MP3: LAME''')
rep('''        const si=$("#s-install",sh);''','''        const kf=$("#s-kofi",sh); if(kf) kf.onclick=()=>openDonate();
        const sf=$("#s-sfx",sh); if(sf) sf.onclick=()=>{ close(); loadSfxPack(); };
        const si=$("#s-install",sh);''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
