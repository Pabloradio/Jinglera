# 0.19.1: install instructions for Safari (iPhone/iPad/Mac), where the browser offers no install prompt
import re,os
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.19.0"','const APP_VERSION = "0.19.1"')
rep('''function maybeOfferInstall(){
  if(!installPrompt || installOffered''','''/* Safari (iPhone, iPad, Mac) has no install prompt: the app explains the two taps instead */
function safariInstallHelp(){
  if(!PWA_OK || isStandalone()) return "";
  const ua=navigator.userAgent, touch=navigator.maxTouchPoints>1;
  if(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return tr("Para instalar Jinglera en este dispositivo: toca el botón Compartir (el cuadrado con la flecha hacia arriba) y elige «Añadir a pantalla de inicio».");
  if(/Macintosh/.test(ua) && /Safari\\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return tr("Para instalar Jinglera en este Mac: en el menú Archivo de Safari, elige «Añadir al Dock».");
  return "";
}
function maybeOfferInstall(){
  const help=!installPrompt && safariInstallHelp();
  if(help && !installOffered && !isAllEmpty() && !(DEV.installAskAt && Date.now()-DEV.installAskAt < 30*86400000)){
    installOffered=true;
    whenQuiet(()=>UI.banner(esc(help), [[tr("Entendido"), ()=>{ DEV.installAskAt=Date.now(); persistDev(); UI.banner(null); }, true]]));
    return;
  }
  if(!installPrompt || installOffered''')
rep('''        ${installPrompt && !isStandalone() ? `<div class="row">''','''        ${!installPrompt && safariInstallHelp() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">${esc(safariInstallHelp())}</span></span></div>` : ""}
        ${installPrompt && !isStandalone() ? `<div class="row">''')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
