# 0.11.0: opciones de paneles en la pestaña «Paneles»; fuera el puente con Apps Script (la web ya tiene Google)
import os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
_a = s.index('/*I18N-START*/'); _b = s.index('/*I18N-END*/')
I18N_BLOCK = s[_a:_b]; s = s[:_a] + '@@I18N@@' + s[_b:]
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:90], s.count(a))
    s = s.replace(a, b)
def cut(start, end):
    """borra desde start (incluido) hasta end (excluido)"""
    global s
    i = s.index(start); j = s.index(end, i)
    assert s.count(start) == 1
    s = s[:i] + s[j:]

rep('const APP_VERSION = "0.10.1";', 'const APP_VERSION = "0.11.0";')

# ---------- ajustes y dispositivo ----------
rep('''  scriptUrl:"", scriptKey:"",   // puente con Drive para la copia local (se guarda también en jinglera.json)\n''', '')
rep('lastPage:0, scriptUrl:"", scriptKey:"", appCopySig:""', 'lastPage:0, appCopySig:""')
cut('function scriptCfg(){', '\n/* ------------------------------- utils')
rep('''  s.settings = Object.assign({...DEFAULT_SETTINGS}, s.settings||{});''', '''  s.settings = Object.assign({...DEFAULT_SETTINGS}, s.settings||{});
  delete s.settings.scriptUrl; delete s.settings.scriptKey;''')

# ---------- proveedor, código y hoja del script ----------
cut('/* ---------- Google Drive mediante Apps Script (copia local, sin Claude) ---------- */', 'function scriptSheet(){')
cut('function scriptSheet(){', '\n\n')
rep('''    if(!DEV.scriptUrl && S.settings.scriptUrl){ DEV.scriptUrl=S.settings.scriptUrl; DEV.scriptKey=S.settings.scriptKey||""; persistDev(); }\n''', '')
rep('''  // Dentro de Claude: mantener Jinglera/_app/Jinglera.html al día, con la configuración del script incluida''', '''  // Dentro de Claude: mantener Jinglera/_app/Jinglera.html al día''')
rep('''  const sc=scriptCfg(); const sig=APP_VERSION+"|"+sc.url+"|"+sc.key;''', '''  const sig=APP_VERSION;''')
rep('''  next._origin=prev._origin; next.settings.scriptUrl=prev.settings.scriptUrl; next.settings.scriptKey=prev.settings.scriptKey;''', '''  next._origin=prev._origin;''')

# ---------- exportar: ya no hay configuración que incrustar ----------
rep('''  const sc = scriptCfg();
  const cfg = (!opts.clean && (sc.url||sc.key)) ? '<script id="jg-config" type="application/json">'+JSON.stringify({ scriptUrl:sc.url, scriptKey:sc.key }).replace(/</g,"\\\\u003c")+'<\\/script>' : "";\n''', '')
rep('''<div id="app"></div>'+cfg+bundle+lame''', '''<div id="app"></div>'+bundle+lame''')
rep('''function appSource(bundleJSON, opts={}){''', '''function appSource(bundleJSON){''')
rep('''  try{ const c=document.getElementById("jg-config"); if(c){ const j=JSON.parse(c.textContent); if(!DEV.scriptUrl && j.scriptUrl){ DEV.scriptUrl=j.scriptUrl; DEV.scriptKey=j.scriptKey||""; persistDev(); } } }catch(e){}\n''', '')

# ---------- cuenta ----------
rep('''  const u=scriptCfg().url; return "Google Drive mediante tu script ("+(u.length>48?u.slice(0,48)+"…":u)+")";''', '''  return "Google Drive";''')
rep('''  DEV.driveRootId=""; DEV.scriptUrl=""; DEV.scriptKey=""; DEV.appCopySig="";''', '''  DEV.driveRootId=""; DEV.appCopySig="";''')
rep('''  S.settings.scriptUrl=""; S.settings.scriptKey=""; S._origin="local";''', '''  S._origin="local";''')

# ---------- menú del indicador ----------
rep('''  const isScript = provider && provider.label && kind==="drive" && !inClaude;\n''', '')
rep('''    { label:(kind==="drive"?"✓ ":"")+"Abrir carpeta de Google Drive", run: async()=>{
        if(inClaude){ DEV.source="drive"; persistDev(); await connectSource(true); return; }
        if(scriptCfg().url){ DEV.source="script"; persistDev(); await connectSource(true); }
        else { toast("Para usar Drive en la copia local, instala el script: Ajustes → Datos y Drive"); settingsSheet("datos"); }
      } },''', '''    inClaude ? { label:(kind==="drive"?"✓ ":"")+"Abrir carpeta de Google Drive", run: async()=>{ DEV.source="drive"; persistDev(); await connectSource(true); } }
      : GDRIVE_OK ? { label:"Cargar desde Google Drive…", run: async()=>{ const fs=await fromGoogleDrive(); if(fs.length) addFiles(S.pages[cur], fs); } } : null,''')
rep('''  popMenu(anchor, status.text, items);''', '''  popMenu(anchor, status.text, items.filter(Boolean));''')

# ---------- conexión ----------
cut('  // 2) Google Drive mediante el script de Apps Script (copia local)', '  // 3) Carpeta del disco')
rep('  // 3) Carpeta del disco', '  // 2) Carpeta del disco')

# ---------- pestaña Pantalla: lo de cambiar de panel pasa a Paneles ----------
SWZ = '''        ${sel("swipeZone","Franja para deslizar entre paneles","Entre la cuadrícula y las pestañas. Útil con «Al tocar», donde deslizar sobre las casillas las haría sonar",[["always","Siempre"],["down","Solo con disparo «Al tocar»"],["never","Nunca"]])}\n'''
SWT = '''        ${chk("swipeOnTiles","Deslizar sobre las casillas para cambiar de panel","Solo con «Al levantar el dedo». Con «Al tocar», desliza desde los huecos o usa las pestañas.")}\n'''
rep(SWZ, ''); rep(SWT, '')

# ---------- pestaña Datos ----------
rep('''          : `<div class="row"><span class="lb">Usar otra cuenta de Google<span class="hint">Desconecta la actual, instala el script en la otra cuenta («Ver el script y los pasos», más abajo) y pega su dirección y su clave.</span></span></div>`}''', '''          : ""}''')
rep('''        <div class="row"><span class="lb">Versión para compartir<span class="hint">Jinglera.html sin tus datos de conexión ni tus jingles: quien la abra empieza de cero y conecta su propia carpeta o su propio Drive. No compartas las otras copias: llevan la dirección y la clave de tu script.</span></span><div class="ctl"><button class="btn" id="s-share">Descargar</button></div></div>\n''', '')
rep(''''<option value="drive">Google Drive (dentro de Claude)</option>':'<option value="script">Google Drive (con script)</option>\'''', ''''<option value="drive">Google Drive (dentro de Claude)</option>':\'\'''')
cut('        <div class="grp"><h3>Google Drive sin Claude</h3>', '        <div class="grp"><h3>Guardado</h3>')
EMPTY_START = '        <div class="grp"><h3>Empezar de nuevo</h3>'
i = s.index(EMPTY_START); j = s.index('        <div class="grp"><h3>Mantenimiento</h3>', i)
EMPTY = s[i:j]; s = s[:i] + s[j:]
rep('''Si puede, se sincroniza después con Drive o con su carpeta y trae solo lo nuevo''', '''Si eliges su carpeta, se sincroniza después con ella y trae solo lo nuevo''')
rep('''Jinglera.html sin audios, con tus datos de conexión. Para dársela a otra persona usa «Versión para compartir»''', '''Jinglera.html sin audios ni datos tuyos: puedes dársela a cualquiera''')

# ---------- pestaña Paneles ----------
rep('''      pag:()=>`<div class="grp"><h3>Paneles</h3><div class="pagelist" id="s-pl"></div><div><button class="btn" id="s-addp">+ Nuevo panel</button></div></div>`,''',
'''      pag:()=>`<div class="grp"><h3>Paneles</h3><div class="pagelist" id="s-pl"></div><div><button class="btn" id="s-addp">+ Nuevo panel</button></div></div>
        <div class="grp"><h3>Cambiar de panel</h3>
''' + SWZ + SWT + '''        </div>
''' + EMPTY.rstrip('\n') + '`,')

# ---------- manejadores ----------
cut('''        const su=$("#s-surl",sh), sk=$("#s-skey",sh);''', '''        $("#s-import",sh).onclick''')
rep('''        $("#s-share",sh).onclick=()=>saveFile("Jinglera.html", new Blob([appSource(null,{clean:true})],{type:"text/html"}));\n''', '')
rep('''        $("#s-empty",sh).onclick=()=>{ close(); emptyPanels(); };
        $("#s-emptyall",sh).onclick=()=>{ close(); emptyEverything(); };\n''', '')
rep('''      if(t==="pag"){
        const pl=$("#s-pl",sh);''', '''      if(t==="pag"){
        $("#s-empty",sh).onclick=()=>{ close(); emptyPanels(); };
        $("#s-emptyall",sh).onclick=()=>{ close(); emptyEverything(); };
        const pl=$("#s-pl",sh);''')

# ---------- ayuda ----------
rep('''        <div>Descarga la carpeta completa (.zip) en «Datos y Drive», descomprímela y abre Jinglera.html con Edge o Chrome. Elige esa carpeta con «Abrir carpeta» y la app trabajará con ella.</div>''',
'''        <div>Abre la app en pabloradio.github.io/Jinglera: desde ahí puedes cargar audios de tu Google Drive. Para trabajar sin conexión, descarga la carpeta completa (.zip) en «Datos y Drive», descomprímela y abre Jinglera.html con Edge o Chrome; elige esa carpeta con «Abrir carpeta» y la app trabajará con ella.</div>''')

assert 'scriptCfg' not in s and 'ScriptProvider' not in s and 'SCRIPT_GS' not in s and 'jg-config' not in s, [m.start() for m in re.finditer('scriptCfg|ScriptProvider|jg-config', s)]
s = s.replace('@@I18N@@', I18N_BLOCK)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
