# 0.11.1: borrar los datos del navegador sin borrar la base (se quedaba en negro si otra pestaña la tenía abierta)
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
_a = s.index('/*I18N-START*/'); _b = s.index('/*I18N-END*/')
I18N_BLOCK = s[_a:_b]; s = s[:_a] + '@@I18N@@' + s[_b:]
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:90], s.count(a))
    s = s.replace(a, b)

rep('const APP_VERSION = "0.11.0";', 'const APP_VERSION = "0.11.1";')

rep('''        const r = indexedDB.open("jinglera", 1);
        r.onupgradeneeded = () => { const d=r.result; if(!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); if(!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs"); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);''', '''        const r = indexedDB.open("jinglera", 1);
        /* Si otra pestaña tiene la base bloqueada (o un borrado antiguo está pendiente), no esperar para siempre: la app arranca sin memoria y avisa */
        const tm = setTimeout(()=>{ dbp=null; IDB.stuck=true; rej(new Error("blocked")); }, 4000);
        r.onupgradeneeded = () => { const d=r.result; if(!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); if(!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs"); };
        r.onsuccess = () => { clearTimeout(tm); const d=r.result; d.onversionchange = () => { d.close(); dbp=null; }; IDB.stuck=false; res(d); };
        r.onerror = () => { clearTimeout(tm); dbp=null; rej(r.error); };''')
rep('''  return {
    get:(s,k)=>op(s,"readonly",st=>st.get(k)),''', '''  /* Vacía la base desde la conexión abierta: no depende de que se cierren las demás pestañas */
  async function wipe(){
    try{ const d=await open(); await new Promise((res,rej)=>{ const tx=d.transaction(["kv","blobs"],"readwrite"); tx.objectStore("kv").clear(); tx.objectStore("blobs").clear(); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); }
    catch(e){ console.warn("IDB wipe", e); try{ indexedDB.deleteDatabase("jinglera"); }catch(_){} }
  }
  const IDB = {
    stuck:false, wipe,
    get:(s,k)=>op(s,"readonly",st=>st.get(k)),''')
rep('''    keys:(s)=>op(s,"readonly",st=>st.getAllKeys())
  };
})();''', '''    keys:(s)=>op(s,"readonly",st=>st.getAllKeys())
  };
  return IDB;
})();''')
rep('''  if(wipe){ try{ indexedDB.deleteDatabase("jinglera"); }catch(e){} setTimeout(()=>location.reload(), 300); return; }''',
    '''  if(wipe){ await IDB.wipe(); location.reload(); return; }''')
rep('''try{ indexedDB.deleteDatabase("jinglera"); }catch(e){} location.reload(); } };''', '''await IDB.wipe(); location.reload(); } };''')
rep('''  UI.mount();
  render();''', '''  UI.mount();
  render();
  if(IDB.stuck) UI.banner(esc(tr("Este navegador no deja usar la memoria de la app. Cierra las demás pestañas o ventanas de Jinglera y vuelve a cargar.")), [["Volver a cargar", ()=>location.reload(), true]]);''')

s = s.replace('@@I18N@@', I18N_BLOCK)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
