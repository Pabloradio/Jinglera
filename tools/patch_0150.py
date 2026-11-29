import re,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:70],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.14.1"','const APP_VERSION = "0.15.0"')
rep('others:"cut",            // al lanzar otro','others:"crossfade",      // al lanzar otro')
rep('showHandles:"all",       // tiradores','showHandles:"corner",    // tiradores')
rep('s.settings.rev=2; }','s.settings.rev=2; }\n  if(!(s.settings.rev>=3)){ if(s.settings.others==="cut") s.settings.others="crossfade"; if(s.settings.showHandles==="all") s.settings.showHandles="corner"; s.settings.trigger="down"; s.settings.rev=3; }')
# aviso en cuanto caduca la sesión de Google
rep('const keepTok = () => { try{','let expT=0; const armExp = () => { clearTimeout(expT); if(token) expT=setTimeout(()=>{ if(typeof onGoogleExpired==="function") onGoogleExpired(); }, Math.max(1000, expires-30000-Date.now())); };\n  const keepTok = () => { armExp(); try{')
rep('return { prepare, signIn, chooseAudio, signOut, expire,','setTimeout(armExp,0);\n  return { prepare, signIn, chooseAudio, signOut, expire,')
rep('  function expire(){ token=null; expires=0;','  function expire(){ clearTimeout(expT); const was=!!token; token=null; expires=0; if(was) setTimeout(()=>{ if(typeof onGoogleExpired==="function") onGoogleExpired(); },0);')
rep('function googleBanner(){','function onGoogleExpired(){\n  if(!(provider && provider.web) || GD.signedIn) return;\n  setStatus("err", tr("Toca para conectar con Google Drive")); googleBanner();\n}\nfunction googleBanner(){')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s); print('ok')
