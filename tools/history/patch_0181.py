# 0.18.1: «Biblioteca» → «Fonoteca» in Spanish; library folder named once, in the user's language; existing «Biblioteca» folder renamed
import re,os,json
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F=os.path.join(root,'src','Jinglera.artifact.html'); s=open(F,encoding='utf-8').read()
m=re.search(r'/\*I18N-START\*/.*?/\*I18N-END\*/',s,re.S); I=m.group(0); s=s.replace(I,'@@I18N@@')
def rep(a,b,n=1):
    global s; c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)
rep('const APP_VERSION = "0.18.0"','const APP_VERSION = "0.18.1"')
rep('  s.libraryFolder = s.libraryFolder || "Biblioteca";','  s.libraryFolder = s.libraryFolder || tr("Fonoteca");   // named once, in the language of the moment; then found by its id')
rep('/* ------------------------------ biblioteca ------------------------------ */','/* ------------------------------ library ------------------------------ */')
# one-off: the old default folder name becomes the localized one (Drive keeps the id, so nothing breaks)
rep('''    gcBlobs();
    if(status.state!=="err") setStatus("ok", provider.label);''','''    gcBlobs();
    await renameOldLibraryFolder();
    if(status.state!=="err") setStatus("ok", provider.label);''')
rep('''async function refreshAppCopy(){''','''async function renameOldLibraryFolder(){
  const want=tr("Fonoteca");
  if(S.libraryFolder!=="Biblioteca" || want==="Biblioteca" || !S.libraryId || !provider || provider.kind!=="drive" || !provider.renamePage) return;
  try{
    const r=await provider.renamePage({ driveId:S.libraryId, folder:S.libraryFolder }, want);
    const old=S.libraryFolder; S.libraryFolder=r.name||want;
    for(const t of S.pages.flatMap(p=>p.tiles).concat(S.library)) if(t.dir===old) t.dir=S.libraryFolder;
    touch();
  }catch(e){ console.warn("library rename", e); }
}
async function refreshAppCopy(){''')
s=s.replace('Biblioteca','Fonoteca')     # UI texts (Spanish source)
s=s.replace('S.libraryFolder!=="Fonoteca" || want==="Fonoteca"','S.libraryFolder!=="Biblioteca" || want==="Biblioteca"')   # keep the old name in the migration
s=s.replace('const old=S.libraryFolder;','const old=S.libraryFolder;')
s=s.replace('@@I18N@@',I); open(F,'w',encoding='utf-8').write(s)
# translation keys follow the Spanish source
K=os.path.join(root,'i18n','keys.json'); keys=json.load(open(K,encoding='utf-8'))
json.dump([k.replace('Biblioteca','Fonoteca') for k in keys], open(K,'w',encoding='utf-8'), ensure_ascii=False, indent=0)
print('ok')
