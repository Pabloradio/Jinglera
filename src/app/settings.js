/* ------------------------------ settings ----------------------------- */
function settingsSheet(tab="sound"){
  const st=set();
  openSheet((sh, close)=>{
    sh.innerHTML=`
      <div class="sh-h"><h2>Ajustes</h2><span class="note">v${APP_VERSION}</span></div>
      <div class="stabs">
        <button class="stab" data-t="sound">${ICON.vol}<span>Sonido</span></button><button class="stab" data-t="display">${ICON.screen}<span>Pantalla y paneles</span></button>
        <button class="stab" data-t="controls">${ICON.sliders}<span>Manejo</span></button><button class="stab" data-t="data">${ICON.data}<span>Datos</span></button><button class="stab" data-t="help">${ICON.help}<span>Ayuda</span></button>
      </div>
      <div class="ssearch"><input type="search" id="s-q" placeholder="Buscar en los ajustes…" autocomplete="off" aria-label="Buscar en los ajustes"></div>
      <div class="sh-b" id="sbody"></div>
      <div class="sh-f"><span style="flex:1"></span><button class="btn pri" id="s-ok">Hecho</button></div>`;
    const body=$("#sbody",sh);
    const before=JSON.stringify(st), snapSet=snapS();
    let prevGrid={ rows:st.rows, cols:st.cols };
    const sel=(k,label,hint,opts)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><select id="s-${k}" data-k="${k}">${opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></div></div>`;
    const num=(k,label,hint,min,max,step)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><input type="number" id="s-${k}" data-k="${k}" data-num="1" min="${min}" max="${max}" step="${step||1}"></div></div>`;
    const chk=(k,label,hint)=>`<div class="row"><label for="s-${k}">${label}${hint?`<span class="hint">${hint}</span>`:""}</label><div class="ctl"><input type="checkbox" id="s-${k}" data-k="${k}"></div></div>`;
    const tabs={
      // Ordered by how often each thing is used; what is set once and forgotten goes into «Más opciones»
      sound:()=>`
        <div class="grp"><h3>Salida de audio</h3>
        <div class="row"><label for="s-sink">Dispositivo<span class="hint" id="s-lat"></span></label><div class="ctl"><select id="s-sink"></select><button class="btn" id="s-sinkscan">Buscar</button></div></div>
        ${chk("keepAlive","Mantener la salida de audio despierta","Evita que el primer jingle tras un silencio largo llegue tarde o cortado")}
        </div>
        <div class="grp"><h3>Al lanzar un jingle</h3>
        ${sel("others","Si lanzas otro jingle, lo que ya suena","",[["cut","Se corta en seco"],["crossfade","Se apaga con un fundido (el nuevo entra directo)"],["mix","Sigue sonando (se mezclan)"]])}
        ${sel("retap","Si tocas un jingle que ya suena","Cada casilla puede tener la suya",[["stop","Pararlo"],["restart","Volver a empezar"],["ignore","No hacer nada"],["overlap","Lanzar otra vez encima"]])}
        </div>
        <div class="grp"><h3>Ducking</h3>
        ${num("duckDb","Volumen de los demás durante el ducking (dB)","Cuánto bajan los demás audios mientras suena un jingle con «Bajar el volumen de los demás mientras suena» (acapellas, voces). Se activa en los ajustes de cada casilla.",-40,0,1)}
        ${chk("detectAcapella","Detectar acapellas al añadir audios","Si el nombre de un audio contiene «acapella», «capella», «acap» o «cap», se ofrece activarle el ducking.")}
        </div>
        <details class="more"><summary>Más opciones de sonido</summary>
        <div class="grp"><h3>Fundidos y ducking</h3>
        ${num("crossfadeMs","Duración del fundido de salida (ms)","Solo con «Se apaga con un fundido»",0,10000,50)}
        ${num("stopFadeMs","Fundido al parar (ms)","",0,10000,50)}
        ${num("stopAllFadeMs","Fundido del botón PARAR (ms)","Pulsarlo dos veces corta al instante",0,10000,50)}
        ${num("duckAttackMs","Bajada del ducking (ms)","",0,3000,10)}${num("duckReleaseMs","Subida al terminar el ducking (ms)","",0,5000,10)}
        </div>
        <div class="grp"><h3>Normalización</h3>
        ${sel("normTarget","Nivel de referencia","Normalizar iguala el volumen percibido de los audios. −16 LUFS suena fuerte y parejo; −23 LUFS es la referencia de emisión europea (EBU R128). Los picos nunca pasan de −1 dB.",[["-14","−14 LUFS (muy fuerte)"],["-16","−16 LUFS"],["-18","−18 LUFS"],["-20","−20 LUFS"],["-23","−23 LUFS (EBU R128)"]])}
        ${sel("normMode","Cómo normalizar","«Al reproducir» guarda una ganancia en la casilla: el archivo no cambia y se puede deshacer. «Creando un archivo normalizado» genera una copia ya normalizada (WAV si el original es WAV, AIFF o FLAC; MP3 si no), las casillas pasan a usarla y el original va a la papelera de Google Drive (30 días); eso no se deshace con Deshacer.",[["gain","Al reproducir (no cambia el archivo)"],["file","Creando un archivo normalizado"]])}
        ${chk("autoNorm","Normalizar los audios al añadirlos")}
        <div class="row"><span class="lb">Todos los audios<span class="hint">Analiza cada audio y lo normaliza de la forma elegida arriba.</span></span><div class="ctl"><button class="btn" id="s-norm">Normalizar todos…</button><button class="btn" id="s-normx">Quitar</button></div></div>
        </div></details>`,
      display:()=>`
        <div class="grp"><h3>Casillas y paneles</h3>
        ${sel("layout","Distribución","«Ajustar al espacio» reparte las casillas para que sean lo más grandes posible en cada pantalla: cuantas menos casillas, más grandes",[["auto","Ajustar al espacio"],["fixed","Filas y columnas fijas"]])}
        ${num("rows","Filas","Filas × columnas = número de casillas de cada panel. Cada panel puede tener su propio tamaño (menú del panel).",1,20,1)}${num("cols","Columnas","",1,20,1)}
        ${chk("tileNumbers","Numerar las casillas","Muestra el número de cada casilla en su esquina")}
        </div>
        <div class="grp"><h3>Lo que se ve en la casilla</h3>
        ${sel("timeMode","Contador en la casilla","",[["remaining","Tiempo restante"],["elapsed","Tiempo transcurrido"],["both","Ambos"],["none","Ninguno"]])}
        ${num("warnSec","Avisar en los últimos (s)","0 = sin aviso",0,120,1)}
        ${chk("pulse","Mover la casilla mientras suena","La casilla late con el sonido, como cuando se pulsa, para ver de un vistazo qué está sonando")}
        </div>
        <div class="grp"><h3>Colores automáticos</h3>
        <p class="note" style="margin:0">Colorea los jingles por tipo, sin ir uno a uno. Solo los que no tienen un color elegido a mano. Escribe el nombre y elige las condiciones; las que dejes vacías no cuentan. Si un jingle encaja en varias, manda la que esté más arriba: ordénalas arrastrando ⠿ o con ↑ ↓. También puedes dar una categoría a un audio a mano (en la Fonoteca, tocando su color, o en sus opciones): esa manda sobre las condiciones, y una categoría sin condiciones sirve solo para eso.</p>
        <div id="s-crules" class="crules"></div>
        </div>
        <div class="grp"><h3>Aspecto e idioma</h3>
        ${sel("theme","Tema","",[["auto","Como el sistema"],["dark","Oscuro"],["light","Claro"]])}
        <div class="row"><label for="s-fontScale">Tamaño del texto<span class="hint" id="s-fsv"></span></label><div class="ctl"><input type="range" id="s-fontScale" data-k="fontScale" data-num="1" min="0.6" max="2" step="0.05"></div></div>
        <div class="row"><label for="s-lang">Idioma de la app<span class="hint">«Automático» usa el idioma del sistema o del navegador. Si no está disponible, se usa el inglés.</span></label><div class="ctl"><select id="s-lang"><option value="auto">Automático</option>${Object.entries(LANGS).map(([k,n])=>`<option value="${k}" data-notr>${n}</option>`).join("")}</select></div></div>
        </div>
        <details class="more"><summary>Más opciones de pantalla</summary>
        <div class="grp"><h3>Forma y espacio</h3>
        ${sel("tileShape","Forma de las casillas","«Rellenar» estira las casillas para ocupar toda la pantalla",[["square","Cuadradas"],["4:3","Rectangulares 4:3"],["3:2","Rectangulares 3:2"],["16:9","Panorámicas 16:9"],["3:4","Verticales 3:4"],["fill","Rellenar el espacio"]])}
        ${num("tileRadius","Redondeo de las esquinas (px)","0 = esquinas rectas",0,60,1)}
        ${num("gap","Separación (px)","",0,40,1)}
        ${chk("showEmptyPlus","Mostrar «+» en las casillas vacías")}
        </div></details>`,
      controls:()=>`
        <div class="grp"><h3>Tocar las casillas</h3>
        ${sel("trigger","Cuándo suena una casilla","«Al tocar» es lo más rápido. «Al levantar el dedo» permite deslizar sobre las casillas sin dispararlas.",[["down","Al tocar (mínima latencia)"],["up","Al levantar el dedo"]])}
        ${num("longPressMs","Pulsación larga (ms)","En modo edición (botón del lápiz, arriba), mantener una casilla pulsada sin moverla abre sus opciones. También abre el menú de un panel desde su pestaña o su nombre.",200,2000,50)}
        ${chk("confirmDelete","Pedir confirmación al quitar")}
        </div>
        <div class="grp"><h3>Cambiar de panel</h3>
        ${sel("swipeZone","Franja para deslizar entre paneles","Entre la cuadrícula y las pestañas. Útil con «Al tocar», donde deslizar sobre las casillas las haría sonar",[["always","Siempre"],["down","Solo con disparo «Al tocar»"],["never","Nunca"]])}
        ${chk("swipeOnTiles","Deslizar sobre las casillas para cambiar de panel","Solo con «Al levantar el dedo». Con «Al tocar», desliza desde los huecos o usa las pestañas.")}
        </div>
        <div class="grp"><h3>Teclado</h3>
        ${chk("escStops","La tecla Esc para todo","Si no suena nada, Esc sale de la pantalla completa. En pantalla completa con Chrome o Edge, una pulsación corta de Esc para el audio y mantenerla pulsada sale de la pantalla completa.")}
        ${chk("hotkeys","Activar teclas de atajo")}
        ${chk("fnKeys","Teclas F1 a F12 para las casillas 1 a 12","Del panel que tienes delante. A pantalla completa, en Chrome y Edge, el navegador deja de usarlas (F5 ya no recarga, por ejemplo). En el Mac, si las teclas F controlan el brillo o el volumen, pulsa también fn o actívalas en Ajustes del Sistema → Teclado")}
        </div>
        <div class="grp"><h3>Huecos</h3>
        ${sel("gapMode","Comportamiento de los huecos","Qué pasa con los demás jingles al mover, quitar o insertar",[["separators","Separadores: se compacta hasta el siguiente hueco"],["fixed","Fijos: cada jingle conserva su sitio"],["list","Lista continua: se desplaza todo el panel"]])}
        </div>`,
      data:()=>`
        <div class="grp"><h3>Dónde se guardan</h3>
        <div class="row"><span class="lb" id="s-where" data-notr></span><div class="ctl"><button class="btn pri" id="s-data">Almacenamiento y sesión…</button></div></div>
        </div>
        <div class="grp"><h3>Historial y copia</h3>
        <div class="row"><span class="lb">Historial de tus shows<span class="hint">Cómo estaban tus shows y la Fonoteca antes de cada cambio importante, por si algo sale mal</span></span><div class="ctl"><button class="btn" id="s-bk">Ver historial…</button></div></div>
        <div class="row"><span class="lb">Copia completa (.zip)<span class="hint">Tus paneles, la Fonoteca y todos los audios, más la app. Sirve de copia de seguridad (ábrela con «Abrir una copia») y para usar la app sin conexión: descomprime y abre Jinglera.html.</span></span><div class="ctl"><button class="btn pri" id="s-zip">Descargar .zip</button></div></div>
        ${!installPrompt && safariInstallHelp() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">${esc(safariInstallHelp())}</span></span></div>` : ""}
        ${installPrompt && !isStandalone() ? `<div class="row"><span class="lb">Instalar Jinglera en este dispositivo<span class="hint">Con su icono, en su propia ventana y funcionando sin conexión.</span></span><div class="ctl"><button class="btn pri" id="s-install">Instalar</button></div></div>` : ""}
        </div>
        <details class="more"><summary>Más opciones de datos</summary>
        <div class="grp"><h3>Formato de audio</h3>
        ${sel("mp3Mode","Convertir a MP3 los audios que añadas","WAV, AIFF y FLAC se convierten antes de guardarlos y subirlos. MP3, OGG o M4A no se tocan. 320 kbps es la máxima calidad del MP3",[["off","No convertir"],["320","MP3 320 kbps"],["256","MP3 256 kbps"]])}
        ${sel("bundleMp3","Audios dentro de la copia HTML","Solo afecta a la copia con audios: tus originales no cambian. Un WAV de 9 MB queda en unos 2 MB a 320 kbps",[["320","MP3 320 kbps"],["256","MP3 256 kbps"],["off","Originales, sin convertir"]])}
        <div class="row"><span class="lb">Convertir los jingles que ya tienes<span class="hint">Crea una versión MP3 de cada WAV, AIFF o FLAC (con la calidad elegida arriba, o 320 kbps si está en «No convertir»), la guarda junto al original y la casilla pasa a usarla con los mismos ajustes</span></span><div class="ctl"><button class="btn" id="s-conv">Convertir…</button></div></div>
        </div>
        <div class="grp"><h3>Guardado y sincronización</h3>
        ${chk("autosave","Guardado automático","Si lo desactivas, aparece un botón Guardar arriba")}
        ${chk("autoDedupe","Quitar solos los audios repetidos","Si el mismo archivo está más de una vez en la Fonoteca (por ejemplo, cargado desde dos dispositivos), se queda uno y las casillas pasan a usarlo. Solo cuando el contenido es idéntico; te avisa y puedes deshacerlo")}
        ${""&&sel("conflict","Si la disposición guardada y la de este dispositivo no coinciden","Pasa cuando este dispositivo tiene cambios sin enviar y, mientras tanto, la disposición guardada también ha cambiado (por ejemplo, desde otro dispositivo). Si no hay cambios sin enviar, siempre se trae la más reciente.",[["newest","Preguntarme"],["remote","Usar siempre la guardada"],["local","Usar siempre la de este dispositivo"]])}
        <div class="row"><label for="s-uplocal">Si este dispositivo tiene shows o audios que no están en Drive o en la carpeta<span class="hint">Por ejemplo, al conectar este dispositivo a otra cuenta o a una carpeta vacía. Es una opción de este dispositivo.</span></label><div class="ctl"><select id="s-uplocal"><option value="ask">Preguntarme</option><option value="yes">Subirlos</option><option value="no">Empezar sin nada allí</option></select></div></div>
        ${sel("missing","Si un audio desaparece de su carpeta","",[["keep","Mantener la casilla marcada"],["remove","Quitar la casilla"]])}
        ${sel("preload","Audios preparados en memoria","Preparados = suenan al instante",[["adjacent","Panel actual y vecinos"],["all","Todos los paneles"],["page","Solo el panel actual"]])}
        </div>
        <div class="grp"><h3>Copias para usar sin conexión</h3>
        <div class="row"><span class="lb">Un solo archivo con todo<span class="hint">Jinglera-con-audios.html: doble clic y suena sin conexión desde el primer momento. Si eliges su carpeta, se sincroniza después con ella y trae solo lo nuevo</span></span><div class="ctl"><button class="btn" id="s-bundle">Descargar</button></div></div>
        <div class="row"><span class="lb">Solo la app<span class="hint">Jinglera.html sin audios ni datos tuyos: puedes dársela a cualquiera</span></span><div class="ctl"><button class="btn" id="s-app">Descargar</button></div></div>
        ${HAS_FSA && !IN_FRAME ? `<div class="row"><span class="lb">Sacar los jingles a una carpeta<span class="hint">Copia la Fonoteca (todos tus audios) a una carpeta del ordenador, con jinglera.json y Jinglera.html, y pasa a trabajar con esa carpeta</span></span><div class="ctl"><button class="btn" id="s-extract">Elegir carpeta…</button></div></div>
        <div class="row"><span class="lb">Meter los jingles en un archivo HTML<span class="hint">Guarda la app con todos los audios dentro. «Actualizar» reescribe ese mismo archivo con la disposición y los audios actuales</span></span><div class="ctl"><button class="btn" id="s-bfile">Guardar como…</button><button class="btn" id="s-bupd">Actualizar</button></div></div>` : ""}
        </div>
        <div class="grp"><h3>Mantenimiento</h3>
        <div class="row"><span class="lb">Archivos ocultos<span class="hint" id="s-ign"></span></span><div class="ctl"><button class="btn" id="s-unign">Mostrar de nuevo</button></div></div>
        <div class="row"><span class="lb">Vaciar los paneles<span class="hint">Todos los jingles pasan a la Fonoteca. Los archivos no se tocan. Se puede deshacer.</span></span><div class="ctl"><button class="btn" id="s-empty">Vaciar…</button></div></div>
        <div class="row"><span class="lb">Vaciar paneles y Fonoteca<span class="hint">Quita todos los jingles de los paneles y de la Fonoteca. Los archivos que subió la app van a la papelera; los demás se quedan donde están, ocultos. Se puede deshacer.</span></span><div class="ctl"><button class="btn danger" id="s-emptyall">Vaciar…</button></div></div>
        <div class="row"><span class="lb">Restaurar los ajustes<span class="hint">Vuelven todos los ajustes generales a sus valores por defecto. Los paneles, los jingles y sus ajustes propios no cambian.</span></span><div class="ctl"><button class="btn" id="s-reset">Restaurar…</button></div></div>
        <div class="row"><span class="lb">Borrar los datos de este navegador<span class="hint">No toca Drive ni la carpeta. Tras borrar, se vuelve a cargar todo desde el origen.</span></span><div class="ctl"><button class="btn danger" id="s-wipe">Borrar…</button></div></div>
        </div></details>`,
      help:()=>`<div class="grp"><div class="row"><span class="lb">Versión ${APP_VERSION}<span class="hint">Cuando hay una versión nueva, Jinglera te avisa y tú decides cuándo actualizar. Aquí puedes buscarla sin esperar.</span></span><div class="ctl"><button class="btn" id="s-upd">Comprobar actualizaciones</button></div></div></div><div class="grp"><div class="row"><span class="lb">Apoya Jinglera<span class="hint">Jinglera es gratis y sin publicidad. Si te resulta útil, puedes invitarme a un café en Ko-fi: ayuda a mantenerla y a seguir mejorándola.</span></span><div class="ctl"><button class="btn pri" id="s-kofi">Apoyar en Ko-fi ♥</button></div></div>
        <div class="row"><span class="lb">Efectos de sonido gratis<span class="hint">20 efectos creados para Jinglera, de uso libre (dominio público, CC0), también para emitir. Se añaden en un panel nuevo.</span></span><div class="ctl"><button class="btn" id="s-sfx">Añadir…</button></div></div>
        <div class="row"><span class="lb">Al unísono<span class="hint">Botón del enlace, abajo, junto a la barra de tiempo: toca «Al unísono», luego el jingle que espera (por ejemplo, la acapella) y luego el otro (la base): empiezan exactamente a la vez.</span></span><div class="ctl"><button class="btn" id="s-uni">Ver la guía</button></div></div></div>
      <div class="grp note" style="font-size:13.5px;line-height:1.6">
        <h3>Uso</h3>
        <div><b>Tocar</b> una casilla: suena. Tocar una vacía: elegir un audio.</div>
        <div><b>Deshacer</b>: botón ↶ de arriba (en el móvil, en el menú ⋮; en modo edición, en la barra naranja) o Ctrl+Z; mantenerlo pulsado o Ctrl+Y para rehacer. Sirve para mover, quitar, añadir, huecos, tamaños, paneles y ajustes. Los archivos quitados esperan 12 s antes de ir a la papelera; después, deshacer recupera la casilla, y el archivo se puede sacar de la papelera de Drive.</div>
        <div><b>Fonoteca</b> (botón de arriba, junto al logo; en pantallas estrechas, abajo a la izquierda): todos tus audios. Cada uno puede estar en los paneles que quieras: toca «Paneles» junto al audio y marca dónde lo quieres; mantén pulsado un audio para seleccionar varios. Quitar un jingle de un panel (arrastrándolo abajo o desde sus ajustes) nunca lo borra: sigue en la Fonoteca. Para borrarlo del todo, «Eliminar de Jinglera» en la Fonoteca o en los ajustes de la casilla. Los ajustes de un jingle (nombre, color, volumen, recorte…) son del audio: valen para todas sus casillas. Para que una casilla tenga los suyos, «Duplicar como audio independiente».</div>
        <div><b>Modo edición</b> (botón del lápiz, arriba): los jingles no suenan. Arrastra una casilla para moverla; toca casillas para marcarlas y usa la barra naranja (opciones del audio, mover a otro panel, quitar del panel); mantén una casilla pulsada sin moverla, o haz doble clic, para abrir sus opciones. Los tiradores naranjas y el pellizco con dos dedos cambian filas y columnas. «Listo» vuelve al modo normal, que es el de antena: ahí tocar solo hace sonar y nada se mueve. La app se abre siempre en modo normal.</div>
        <div><b>Barras</b> (modo edición → «Barras» en la barra naranja): arrastra los iconos para cambiarlos de sitio dentro de su barra o a otra, o sácalos a la bandeja «Fuera de las barras» o sobre ⋮; lo que quede fuera sigue en el menú ⋮. En pantallas grandes, suelta un icono en un lado para crear una barra lateral; si la vacías, desaparece. El show, ⋮, PARAR y la barra de tiempo no se mueven. Las barras se guardan en este dispositivo y por tamaño de pantalla (móvil, móvil tumbado, pantallas grandes). «Restaurar las barras» vuelve a las de serie.</div>
        <div><b>Clic derecho</b> (con ratón): en una casilla, sus opciones, sin que suene; en una pestaña, en el nombre del panel o en el fondo del panel, el menú del panel; en el nombre del show, el menú del show.</div>
        <div><b>Casillas vacías</b>: en modo edición, arrástralas para moverlas. Sirven de separadores: llévala entre dos jingles para abrir un hueco, o abajo para quitarla. Lo que pase con el resto depende de Ajustes → Manejo → Comportamiento de los huecos.</div>
        <div><b>Al soltar</b> una casilla que arrastras: en el centro de otra, se intercambian (se marca su borde); entre dos casillas, se inserta y desplaza a las demás hacia la derecha (verás cómo se apartan y una barra naranja).</div>
        <div><b>En modo edición, arrastrar</b>: mover. Para pasarla a otro panel, suéltala sobre su nombre en la barra de abajo (si te detienes encima, se abre ese panel y eliges la casilla) o llévala al borde izquierdo o derecho. Para quitarla, llévala arriba, a «Quitar del panel». </div>
        <div><b>El nombre del panel</b> (arriba; en el móvil, su pestaña de abajo): tócalo, mantenlo pulsado o haz clic derecho para abrir el menú del panel (filas y columnas, nombre, orden…). En las pestañas de abajo, tocar la del panel abierto también abre su menú.</div>
        <div><b>Al unísono</b> (botón del enlace, abajo, junto a la barra de tiempo): tócalo, toca el jingle que debe esperar (por ejemplo, la acapella; se marca con un icono de enlace) y luego el otro (la base): empiezan exactamente a la vez. Si la acapella tiene ducking, la base suena por debajo.</div>
        <div><b>Bucle</b> (abajo, junto a la barra de tiempo): repite en bucle lo que está sonando; si no suena nada, el próximo jingle que lances sonará en bucle. Se quita solo al parar. Para que un jingle suene siempre en bucle, actívalo en sus ajustes.</div>
        <div><b>Ducking</b>: en los ajustes de una casilla, «Bajar el volumen de los demás mientras suena» hace que ese jingle no corte lo que suena, sino que lo baje mientras se oye. Ideal para acapellas y voces.</div>
        <div><b>Fijar casillas</b> (modo edición: márcalas y pulsa «Fijar» en la barra naranja): no se mueven cuando otros jingles se desplazan.</div>
        <div><b>Shows</b> (toca el logo y el nombre del show, arriba a la izquierda): cada show es una botonera completa, con sus paneles, para un programa o un DJ. Ese menú empieza por lo del show abierto: cambiarle el nombre, guardar una copia con otro nombre para hacer otra versión («Guardar como…»), enviarlo por WhatsApp, Telegram, correo… (un archivo .zip que quien lo recibe abre en su Jinglera), cerrarlo o eliminarlo. Debajo, los recientes y abrir o crear otros shows. La Fonoteca es común a todos los shows.</div>
        <div><b>Menú ⋮</b> (arriba a la derecha): Ajustes, Ayuda, instalar Jinglera y actualizar a una versión nueva cuando la haya (el punto verde lo avisa).</div>
        <div><b>Mantener pulsada la pestaña de un panel</b> (abajo), o clic derecho: filas y columnas con + y −, y más opciones.</div>
        <div><b>Franja de deslizar</b> (encima de las pestañas): desliza para cambiar de panel sin tocar las casillas; tocar su tercio izquierdo o derecho va al panel anterior o siguiente. Las pestañas también cambian de panel con un toque.</div>
        <div><b>Indicador de arriba</b> (el punto de color, «Almacenamiento y sesión»): dónde se guardan tus jingles y la sesión de Google Drive. Todo se guarda solo; la app guarda también una copia unos segundos después de cada cambio.</div>
        <div><b>Deslizar</b> a izquierda o derecha: cambiar de panel. También con las pestañas de abajo o con las flechas del teclado.</div>
        <div><b>Arrastrar archivos</b> desde el Explorador sobre una casilla o sobre la cuadrícula para añadirlos.</div>
        <div><span class="kbd">Esc</span> para todo · <span class="kbd">←</span> <span class="kbd">→</span> cambian de panel · cada casilla puede tener su tecla.</div>
        <h3>Carpetas</h3>
        <div>Dentro de la carpeta Jinglera están la subcarpeta Fonoteca, con todos tus audios, y jinglera.json, con los paneles, los shows y los ajustes. Con Google Drive, los audios se añaden desde la app: Google no deja que la app vea los que copies tú directamente a esa carpeta. Con una carpeta del ordenador, los audios que copies a Fonoteca aparecen en la app al sincronizar.</div>
        <h3>Créditos</h3>
        <div><a href="https://jinglera.com/acerca.html" target="_blank" rel="noopener">Qué es Jinglera</a> · <a href="https://jinglera.com/privacidad.html" target="_blank" rel="noopener">Privacidad</a> · <a href="https://jinglera.com/condiciones.html" target="_blank" rel="noopener">Condiciones del servicio</a></div>
        <div data-notr>© 2026 Juan Pablo Jiménez Carranza.</div><div>Todos los derechos reservados.</div>
        <div>Efectos de sonido del paquete gratuito: creados para Jinglera y dedicados al dominio público (CC0).</div>
        <div>Codificación MP3: LAME (lamejs 1.2.1, licencia LGPL-3.0), lame.sourceforge.net. Va como bloque independiente dentro del archivo.</div>
        </div>`
    };
    const SECS=["sound","display","controls","data","help"];
    function show(t){
      sh.querySelectorAll(".stab").forEach(b=>b.classList.toggle("on", b.dataset.t===t));
      body.innerHTML=SECS.map(k=>'<section class="ssec" data-sec="'+k+'">'+tabs[k]()+'</section>').join("");
      infoize(body);
      prevGrid={ rows:st.rows, cols:st.cols };
      body.querySelectorAll("[data-k]").forEach(inp=>{
        const k=inp.dataset.k;
        if(inp.type==="checkbox") inp.checked=!!st[k]; else inp.value=st[k];
        const upd=()=>{ st[k] = inp.type==="checkbox" ? inp.checked : inp.dataset.num ? +inp.value : inp.value; applySettings();
          if(k==="rows"||k==="cols"){
            const old={ rows:k==="rows"?prevGrid.rows:st.rows, cols:k==="cols"?prevGrid.cols:st.cols };
            for(const q of S.pages){ if(q.rows||q.cols) continue; const s=GridEdit.begin(q, old); if(GridEdit.apply(s, st.rows, st.cols)){ q.rows=null; q.cols=null; } else { noRoomMsg(q, st.rows, st.cols); q.rows=old.rows; q.cols=old.cols; s.p.tiles.forEach(t=>t.pos=s.pos.get(t.id)); } }
            prevGrid={ rows:st.rows, cols:st.cols };
          }
          if(["rows","cols","gap","showEmptyPlus","hotkeys","tileShape","layout","showHandles","swipeZone","trigger","tileNumbers"].includes(k)) render();
          if(k==="normTarget") st.normTarget=+inp.value;
          if(k==="normMode") { const r=body.querySelector("#s-normx"); if(r) r.disabled = st.normMode==="file" && !S.pages.some(p=>p.tiles.some(t=>t.norm)); }
          if(k==="preload") preloadAround(); if(k==="keepAlive"){ st.keepAlive?Audio_.startKeepAlive():Audio_.stopKeepAlive(); }
          if(k==="fontScale") $("#s-fsv",sh).textContent=Math.round(st.fontScale*100)+" %";
          renderStatus(); };
        inp.addEventListener(inp.type==="range"?"input":"change", upd);
      });
      if(true){ /* pan */ const f=$("#s-fsv",sh); if(f) f.textContent=Math.round(st.fontScale*100)+" %";
        const sl=$("#s-lang",sh); sl.value=DEV.lang||"auto"; sl.onchange=()=>{ DEV.lang=sl.value; persistDev(); setTimeout(()=>location.reload(), 150); }; }
      if(true){ /* rep */
        { const h=$("#s-lat",sh); if(h){ h.removeAttribute("id"); h.textContent=Audio_.latencyInfo(); infoize(h.parentElement); } }
        const s=$("#s-sink",sh);
        const fill=async(ask)=>{
          try{
            if(ask && navigator.mediaDevices && navigator.mediaDevices.getUserMedia){ try{ const ms=await navigator.mediaDevices.getUserMedia({audio:true}); ms.getTracks().forEach(t=>t.stop()); }catch(e){} }
            const ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="audiooutput" && d.deviceId!=="default");
            s.innerHTML='<option value="">Predeterminado del sistema</option>'+ds.map((d,i)=>`<option value="${esc(d.deviceId)}">${esc(d.label||("Salida "+(i+1)))}</option>`).join("");
            s.value=DEV.sinkId||"";
            if(ask && !ds.some(d=>d.label)) toast("El navegador no muestra los nombres de las salidas aquí", true);
          }catch(e){ toast("No se pueden listar las salidas de audio aquí", true); }
        };
        fill(false);
        $("#s-sinkscan",sh).onclick=()=>fill(true);
        s.onchange=async()=>{ try{ await Audio_.setSink(s.value); DEV.sinkId=s.value; persistDev(); toast("Salida cambiada"); }catch(e){ toast(errMsg(e), true); s.value=DEV.sinkId||""; } };
      }
      if(true){ /* datos */
        const ul=$("#s-uplocal",sh); if(ul){ ul.value=DEV.uploadLocal||"ask"; ul.onchange=()=>{ DEV.uploadLocal=ul.value; persistDev(); }; }
        $("#s-where",sh).textContent=whereNow().title;
        $("#s-data",sh).onclick=()=>{ close(); dataSheet(); };
        $("#s-conv",sh).onclick=()=>{ close(); convertExisting(); };
        $("#s-bk",sh).onclick=()=>{ close(); backupsSheet(); };
        $("#s-ign",sh).textContent = S.ignored.length ? S.ignored.length+" archivo(s) quitados del panel que Drive no dejó borrar" : "Ninguno";
        $("#s-unign",sh).disabled = !S.ignored.length;
        $("#s-unign",sh).onclick=()=>{ S.ignored=[]; touch(); close(); if(provider&&provider.scan) syncNow({toast:true}); };
        const kf=$("#s-kofi",sh); if(kf) kf.onclick=()=>openDonate();
        const cr=$("#s-crules",sh); if(cr) drawColorRules(cr);
        const su=$("#s-upd",sh); if(su) su.onclick=()=>{ close(); checkUpdates(); };
        const sf=$("#s-sfx",sh); if(sf) sf.onclick=()=>{ close(); loadSfxPack(); };
        const si=$("#s-install",sh); if(si) si.onclick=()=>{ close(); installApp(); };
        $("#s-zip",sh).onclick=exportZip; $("#s-bundle",sh).onclick=exportBundle; $("#s-app",sh).onclick=exportApp;
        const sx=$("#s-extract",sh); if(sx) sx.onclick=()=>{ close(); extractToFolder(); };
        const bf=$("#s-bfile",sh); if(bf) bf.onclick=()=>saveBundleToFile(false);
        const bu=$("#s-bupd",sh); if(bu){ IDB.get("kv","bundleFile").then(h=>{ bu.disabled=!h; if(h) bu.title="Reescribir «"+h.name+"»"; }); bu.onclick=()=>saveBundleToFile(true); }
        $("#s-wipe",sh).onclick=async()=>{ if(await confirmDlg("Borrar datos de este navegador","Se borran la disposición y los audios guardados en este navegador. Drive y las carpetas no se tocan.","Borrar","Cancelar")){ try{ GD.signOut(); }catch(_){} try{ Object.keys(localStorage).filter(k=>/^(jinglera|jg-)/.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(_){} await IDB.wipe(); location.reload(); } };
      }
      if(true){ /* pag */
        { const su=$("#s-uni",sh); if(su) su.onclick=()=>unisonGuide(); }
        $("#s-norm",sh).onclick=async()=>{ const ks=audioGroups().map(g=>g.k); if(!ks.length){ toast("La Fonoteca está vacía"); return; }
          if(!await confirmDlg(tr("Normalizar {1} audio(s)", ks.length), st.normMode==="file" ? tr("Se crea una copia de cada audio normalizada a {1} LUFS y las casillas pasan a usarla. Los originales se sustituyen (en Google Drive van a la papelera durante 30 días). Esto no se puede deshacer con Deshacer.", st.normTarget) : tr("Se analiza cada audio y se ajusta su volumen a {1} LUFS. Los archivos no cambian y se puede deshacer.", st.normTarget), "Normalizar", "Cancelar")) return;
          close(); normalizeKeys(ks); };
        $("#s-normx",sh).onclick=()=>{ close(); unnormalizeAll(); };
        $("#s-empty",sh).onclick=()=>{ close(); emptyPanels(); };
        $("#s-emptyall",sh).onclick=()=>{ close(); emptyEverything(); };
      }
    }
    show(tab);
    // search: shows only the options whose text, explanation or choices contain what is typed
    const fold=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const textOf=el=>el.textContent+" "+[...el.querySelectorAll(".info")].map(b=>tr(b.dataset.info)).join(" ");
    const qIn=$("#s-q",sh);
    qIn.addEventListener("input", ()=>{
      const q=fold(qIn.value.trim()); let any=false;
      body.querySelectorAll(".grp").forEach(g=>{
        const h=g.querySelector(":scope > h3"), all=!q || (h && fold(textOf(h)).includes(q));
        let n=0;
        [...g.children].filter(c=>c!==h).forEach(c=>{ const on = all || fold(textOf(c)).includes(q); c.hidden=!on; if(on) n++; });
        g.hidden = !!q && !n && !all; if(!g.hidden) any=true;
      });
      body.querySelectorAll("details.more").forEach(d=>{ if(q){ if(d._was==null) d._was=d.open; d.open=true; d.hidden=!d.querySelector(".grp:not([hidden])"); } else { if(d._was!=null){ d.open=d._was; d._was=null; } d.hidden=false; } });
      body.querySelectorAll(".ssec").forEach(sc=>{ sc.hidden = !!q && !sc.querySelector(".grp:not([hidden])"); });
      let none=body.querySelector(".s-none"); if(!none){ none=document.createElement("p"); none.className="note s-none"; none.textContent=tr("Ningún ajuste coincide con la búsqueda."); body.appendChild(none); }
      none.hidden = any || !q;
      if(q) body.scrollTop=0;
    });
    qIn.addEventListener("keydown", e=>{ if(e.key==="Escape" && qIn.value){ e.stopPropagation(); e.preventDefault(); qIn.value=""; qIn.dispatchEvent(new Event("input")); } });
    const secs=()=>[...body.querySelectorAll(".ssec")];
    const mark=k=>sh.querySelectorAll(".stab").forEach(b=>b.classList.toggle("on", b.dataset.t===k));
    let jumping=0;
    const goSec=(k, smooth)=>{ const el=body.querySelector('[data-sec="'+k+'"]'); if(!el) return; mark(k); clearTimeout(jumping); jumping=setTimeout(()=>{ jumping=0; }, smooth?700:50); body.scrollTo({ top:el.offsetTop-6, behavior:smooth?"smooth":"auto" }); };
    body.addEventListener("scroll", ()=>{ if(jumping) return;
      const y=body.scrollTop+40; let k=SECS[0]; for(const el of secs()) if(el.offsetTop<=y) k=el.dataset.sec;
      if(body.scrollTop+body.clientHeight>=body.scrollHeight-2) k=SECS[SECS.length-1];
      mark(k); });
    sh.querySelectorAll(".stab").forEach(b=>b.onclick=()=>goSec(b.dataset.t, true));
    requestAnimationFrame(()=>goSec(tab, false));
    $("#s-ok",sh).onclick=close;
    $("#s-reset",sh).onclick=async()=>{ if(await confirmDlg("Restaurar ajustes","Vuelven todos los ajustes generales a sus valores por defecto. Los paneles, los jingles y sus ajustes propios no cambian.","Restaurar","Cancelar")){ const keep=S.settings.masterVol; S.settings={...DEFAULT_SETTINGS, masterVol:keep}; applySettings(); render(); touch(); close(); settingsSheet(tab); } };
    sh._onClose=()=>{ if(JSON.stringify(st)!==before){ checkpoint("Cambiar ajustes", snapSet); touch(); render(); } };
  });
}

