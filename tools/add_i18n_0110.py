# Textos de la 0.11.0
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = ["Jinglera-con-audios.html: doble clic y suena sin conexión desde el primer momento. Si eliges su carpeta, se sincroniza después con ella y trae solo lo nuevo",
"Jinglera.html sin audios ni datos tuyos: puedes dársela a cualquiera",
"Cambiar de panel",
"Abre la app en pabloradio.github.io/Jinglera: desde ahí puedes cargar audios de tu Google Drive. Para trabajar sin conexión, descarga la carpeta completa (.zip) en «Datos y Drive», descomprímela y abre Jinglera.html con Edge o Chrome; elige esa carpeta con «Abrir carpeta» y la app trabajará con ella."]
T = {
"en":["Jinglera-con-audios.html: double-click and it plays offline right away. If you choose its folder, it syncs with it later and brings in only what's new",
"Jinglera.html without audio or any of your data: you can give it to anyone",
"Switching panels",
"Open the app at pabloradio.github.io/Jinglera: from there you can load audio from your Google Drive. To work offline, download the full folder (.zip) in “Data & Drive”, unzip it and open Jinglera.html in Edge or Chrome; choose that folder with “Open folder” and the app will work with it."],
"pt":["Jinglera-con-audios.html: clique duas vezes e toca sem conexão desde o primeiro momento. Se você escolher a pasta dele, sincroniza depois com ela e traz só o que for novo",
"Jinglera.html sem áudios nem dados seus: pode dá-lo a qualquer pessoa",
"Mudar de painel",
"Abra o app em pabloradio.github.io/Jinglera: de lá você pode carregar áudios do seu Google Drive. Para trabalhar sem conexão, baixe a pasta completa (.zip) em «Dados e Drive», descompacte e abra Jinglera.html no Edge ou no Chrome; escolha essa pasta com «Abrir pasta» e o app trabalhará com ela."],
"fr":["Jinglera-con-audios.html : double-cliquez et il joue hors ligne dès le départ. Si vous choisissez son dossier, il se synchronise ensuite avec lui et n'apporte que les nouveautés",
"Jinglera.html sans sons ni données personnelles : vous pouvez le donner à n'importe qui",
"Changer de panneau",
"Ouvrez l'application sur pabloradio.github.io/Jinglera : vous pourrez y charger des sons depuis votre Google Drive. Pour travailler hors ligne, téléchargez le dossier complet (.zip) dans « Données et Drive », décompressez-le et ouvrez Jinglera.html avec Edge ou Chrome ; choisissez ce dossier avec « Ouvrir un dossier » et l'application travaillera avec lui."],
"it":["Jinglera-con-audios.html: doppio clic e suona offline fin da subito. Se scegli la sua cartella, si sincronizza poi con essa e porta solo le novità",
"Jinglera.html senza audio né tuoi dati: puoi darla a chiunque",
"Cambiare pannello",
"Apri l'app su pabloradio.github.io/Jinglera: da lì puoi caricare audio dal tuo Google Drive. Per lavorare offline, scarica la cartella completa (.zip) in «Dati e Drive», estraila e apri Jinglera.html con Edge o Chrome; scegli quella cartella con «Apri cartella» e l'app lavorerà con essa."],
"de":["Jinglera-con-audios.html: Doppelklick, und es spielt sofort offline. Wenn du seinen Ordner wählst, synchronisiert es sich später damit und holt nur Neues",
"Jinglera.html ohne Audios und ohne deine Daten: du kannst sie jedem geben",
"Panel wechseln",
"Öffne die App unter pabloradio.github.io/Jinglera: dort kannst du Audios aus deinem Google Drive laden. Um offline zu arbeiten, lade den kompletten Ordner (.zip) unter „Daten & Drive“ herunter, entpacke ihn und öffne Jinglera.html mit Edge oder Chrome; wähle diesen Ordner mit „Ordner öffnen“, dann arbeitet die App damit."],
"ca":["Jinglera-con-audios.html: doble clic i sona sense connexió des del primer moment. Si tries la seva carpeta, se sincronitza després amb ella i porta només el que sigui nou",
"Jinglera.html sense àudios ni dades teves: la pots donar a qualsevol",
"Canviar de panell",
"Obre l'aplicació a pabloradio.github.io/Jinglera: des d'allà pots carregar àudios del teu Google Drive. Per treballar sense connexió, baixa la carpeta completa (.zip) a «Dades i Drive», descomprimeix-la i obre Jinglera.html amb Edge o Chrome; tria aquesta carpeta amb «Obre la carpeta» i l'aplicació hi treballarà."],
"gl":["Jinglera-con-audios.html: dobre clic e soa sen conexión desde o primeiro momento. Se escolles o seu cartafol, sincronízase despois con el e trae só o novo",
"Jinglera.html sen audios nin datos teus: podes darlla a calquera",
"Cambiar de panel",
"Abre a aplicación en pabloradio.github.io/Jinglera: desde aí podes cargar audios do teu Google Drive. Para traballar sen conexión, descarga o cartafol completo (.zip) en «Datos e Drive», descomprímeo e abre Jinglera.html con Edge ou Chrome; escolle ese cartafol con «Abrir cartafol» e a aplicación traballará con el."],
"eu":["Jinglera-con-audios.html: klik bikoitza egin, eta konexiorik gabe jotzen du hasieratik. Bere karpeta aukeratzen baduzu, gero harekin sinkronizatzen da eta berria dena bakarrik ekartzen du",
"Jinglera.html audiorik eta zure daturik gabe: edonori eman diezaiokezu",
"Panelez aldatu",
"Ireki aplikazioa pabloradio.github.io/Jinglera helbidean: hortik zure Google Driveko audioak karga ditzakezu. Konexiorik gabe lan egiteko, deskargatu karpeta osoa (.zip) «Datuak eta Drive» atalean, deskonprimatu eta ireki Jinglera.html Edge edo Chrome-rekin; aukeratu karpeta hori «Ireki karpeta» aukerarekin eta aplikazioak harekin lan egingo du."],
}
keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
assert not any(k in keys for k in K)
for l, arr in T.items():
    assert len(arr) == len(K), (l, len(arr))
    f = os.path.join(root, 'i18n', l + '.txt')
    txt = open(f, encoding='utf-8').read()
    if not txt.endswith('\n'): txt += '\n'
    open(f, 'w', encoding='utf-8').write(txt + '\n'.join(arr) + '\n')
json.dump(keys + K, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('añadidos', len(K))
