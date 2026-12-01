# New and changed texts in 0.25.1 · order: en, pt, fr, it, de, ca, gl, eu, pl
import json, os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORDER = ["en","pt","fr","it","de","ca","gl","eu","pl"]

# «In unison»: the waiting jingle is now marked with a link icon instead of a padlock; normalization can also write the file
CHANGED = {
"Se queda esperando con un candado: el siguiente jingle que toques empieza a la vez":
("Se queda enlazado, esperando: el siguiente jingle que toques empieza a la vez", [
 "It stays linked, waiting: the next jingle you tap starts at the same time",
 "Fica ligada, esperando: a próxima vinheta que tocar começa ao mesmo tempo",
 "Il reste lié, en attente : le prochain jingle que vous touchez démarre en même temps",
 "Resta collegato, in attesa: il prossimo jingle che tocchi parte insieme",
 "Er bleibt verknüpft und wartet: Der nächste Jingle, den du antippst, startet gleichzeitig",
 "Es queda enllaçat, esperant: el següent jingle que toquis comença alhora",
 "Queda enlazada, agardando: a seguinte cuña que toques comeza á vez",
 "Lotuta geratzen da, zain: ukitzen duzun hurrengo jinglea aldi berean hasten da",
 "Zostaje połączony i czeka: następny dotknięty dżingiel startuje w tej samej chwili"]),
", normalmente la acapella: no suena, se queda esperando con un candado.":
(", normalmente la acapella: no suena, se queda esperando, marcada con un icono de enlace.", [
 ", usually the a cappella: it does not play, it waits, marked with a link icon.",
 ", normalmente a a cappella: não toca, fica esperando, marcada com um ícone de ligação.",
 ", en général la voix a cappella : il ne sonne pas, il attend, marqué d'une icône de lien.",
 ", di solito l'a cappella: non suona, resta in attesa, segnata con un'icona di collegamento.",
 ", meist die A-cappella: Er spielt nicht, sondern wartet, markiert mit einem Verknüpfungssymbol.",
 ", normalment l'acapella: no sona, es queda esperant, marcada amb una icona d'enllaç.",
 ", normalmente a a cappella: non soa, queda agardando, marcada cunha icona de ligazón.",
 ", normalean a cappella: ez du jotzen, zain geratzen da, esteka-ikono batekin markatuta.",
 ", zwykle a cappella: nie gra, czeka oznaczona ikoną łącza."]),
"Si la acapella tiene activado «Bajar el volumen de los demás mientras suena» (ducking), la base suena por debajo mientras habla la voz. Para cancelar: toca otra vez «Al unísono», el candado, PARAR o Esc.":
("Si la acapella tiene activado «Bajar el volumen de los demás mientras suena» (ducking), la base suena por debajo mientras habla la voz. Para cancelar: toca otra vez «Al unísono», el jingle enlazado, PARAR o Esc.", [
 "If the a cappella has «Lower the others while it plays» (ducking) turned on, the bed plays underneath while the voice speaks. To cancel: tap «In unison» again, the linked jingle, STOP or Esc.",
 "Se a a cappella tiver ativado «Baixar o volume das outras enquanto toca» (ducking), a trilha toca por baixo enquanto a voz fala. Para cancelar: toque de novo em «Em uníssono», na vinheta ligada, em PARAR ou Esc.",
 "Si la voix a cappella a «Baisser les autres pendant qu'elle joue» (ducking) activé, le tapis passe en dessous pendant que la voix parle. Pour annuler : touchez de nouveau «À l'unisson», le jingle lié, STOP ou Échap.",
 "Se l'a cappella ha attivo «Abbassa gli altri mentre suona» (ducking), la base suona sotto mentre parla la voce. Per annullare: tocca di nuovo «All'unisono», il jingle collegato, STOP o Esc.",
 "Wenn bei der A-cappella «Die anderen absenken, solange er spielt» (Ducking) aktiv ist, läuft das Bett leiser darunter, während die Stimme spricht. Zum Abbrechen: erneut «Gleichzeitig», den verknüpften Jingle, STOPP oder Esc antippen.",
 "Si l'acapella té activat «Abaixa el volum dels altres mentre sona» (ducking), el fons sona per sota mentre parla la veu. Per cancel·lar: toca un altre cop «A l'uníson», el jingle enllaçat, ATURA o Esc.",
 "Se a a cappella ten activado «Baixar o volume das demais mentres soa» (ducking), o fondo soa por debaixo mentres fala a voz. Para cancelar: toca outra vez «Ao unísono», a cuña enlazada, PARAR ou Esc.",
 "A cappellak «Jotzen duen bitartean besteen bolumena jaitsi» (ducking) aktibatuta badu, hondoa azpitik entzuten da ahotsak hitz egiten duen bitartean. Bertan behera uzteko: ukitu berriro «Batera», lotutako jinglea, GELDITU edo Esc.",
 "Jeśli a cappella ma włączone „Ściszaj inne, gdy gra” (ducking), podkład gra ciszej pod spodem, gdy mówi głos. Aby anulować: dotknij ponownie „Jednocześnie”, połączonego dżingla, STOP lub Esc."]),
"(botón de abajo): tócalo, toca el jingle que debe esperar (por ejemplo, la acapella; se marca con un candado) y luego el otro (la base): empiezan exactamente a la vez. Si la acapella tiene ducking, la base suena por debajo.":
("(botón de abajo): tócalo, toca el jingle que debe esperar (por ejemplo, la acapella; se marca con un icono de enlace) y luego el otro (la base): empiezan exactamente a la vez. Si la acapella tiene ducking, la base suena por debajo.", [
 "(button at the bottom): tap it, tap the jingle that should wait (for example, the a cappella; it gets a link icon) and then the other one (the bed): they start at exactly the same time. If the a cappella has ducking, the bed plays underneath.",
 "(botão de baixo): toque nele, toque na vinheta que deve esperar (por exemplo, a a cappella; ganha um ícone de ligação) e depois na outra (a trilha): começam exatamente ao mesmo tempo. Se a a cappella tiver ducking, a trilha toca por baixo.",
 "(bouton du bas) : touchez-le, touchez le jingle qui doit attendre (par exemple, la voix a cappella ; une icône de lien apparaît), puis l'autre (le tapis) : ils démarrent exactement en même temps. Si la voix a cappella a le ducking, le tapis passe en dessous.",
 "(pulsante in basso): toccalo, tocca il jingle che deve aspettare (per esempio, l'a cappella; compare un'icona di collegamento) e poi l'altro (la base): partono esattamente insieme. Se l'a cappella ha il ducking, la base suona sotto.",
 "(Taste unten): Tippe darauf, dann auf den Jingle, der warten soll (zum Beispiel die A-cappella; er bekommt ein Verknüpfungssymbol), und dann auf den anderen (das Bett): Sie starten genau gleichzeitig. Hat die A-cappella Ducking, läuft das Bett leiser darunter.",
 "(botó de baix): toca'l, toca el jingle que ha d'esperar (per exemple, l'acapella; s'hi marca una icona d'enllaç) i després l'altre (el fons): comencen exactament alhora. Si l'acapella té ducking, el fons sona per sota.",
 "(botón de abaixo): tócao, toca a cuña que debe agardar (por exemplo, a a cappella; márcase cunha icona de ligazón) e logo a outra (o fondo): comezan exactamente á vez. Se a a cappella ten ducking, o fondo soa por debaixo.",
 "(beheko botoia): ukitu, ukitu zain egon behar duen jinglea (adibidez, a cappella; esteka-ikono batekin markatzen da) eta gero bestea (hondoa): une berean hasten dira. A cappellak ducking-a badu, hondoa azpitik entzuten da.",
 "(przycisk na dole): dotknij go, dotknij dżingla, który ma czekać (np. a cappella; pojawi się ikona łącza), a potem drugiego (podkład): startują dokładnie w tej samej chwili. Jeśli a cappella ma ducking, podkład gra ciszej pod spodem."]),
"Ajusta el volumen de este audio al nivel elegido en Ajustes ({1} LUFS), sin pasar de −1 dB en los picos. No modifica el archivo: es una ganancia que se suma al volumen de arriba, y se aplica a todas las casillas de este audio.":
("Ajusta el volumen de este audio al nivel elegido en Ajustes ({1} LUFS), sin pasar de −1 dB en los picos, en todas las casillas de este audio. En Ajustes eliges si se hace al reproducir (una ganancia, sin tocar el archivo) o creando un archivo normalizado.", [
 "Sets this audio's volume to the level chosen in Settings ({1} LUFS), without peaks going over −1 dB, on every pad with this audio. In Settings you choose whether it is done on playback (a gain, the file untouched) or by creating a normalized file.",
 "Ajusta o volume deste áudio ao nível escolhido nas Configurações ({1} LUFS), sem passar de −1 dB nos picos, em todos os botões deste áudio. Nas Configurações você escolhe se é feito ao tocar (um ganho, sem mexer no arquivo) ou criando um arquivo normalizado.",
 "Règle le volume de ce son au niveau choisi dans les Réglages ({1} LUFS), sans dépasser −1 dB en crête, sur toutes les touches de ce son. Dans les Réglages, vous choisissez si c'est fait à la lecture (un gain, fichier intact) ou en créant un fichier normalisé.",
 "Porta il volume di questo audio al livello scelto nelle Impostazioni ({1} LUFS), senza superare −1 dB nei picchi, in tutti i tasti di questo audio. Nelle Impostazioni scegli se farlo in riproduzione (un guadagno, senza toccare il file) o creando un file normalizzato.",
 "Bringt die Lautstärke dieses Audios auf den in den Einstellungen gewählten Pegel ({1} LUFS), ohne dass Spitzen −1 dB überschreiten, auf allen Tasten mit diesem Audio. In den Einstellungen wählst du, ob das beim Abspielen geschieht (eine Verstärkung, Datei unverändert) oder durch eine normalisierte Datei.",
 "Ajusta el volum d'aquest àudio al nivell triat a Configuració ({1} LUFS), sense passar de −1 dB als pics, a totes les caselles d'aquest àudio. A Configuració tries si es fa en reproduir (un guany, sense tocar el fitxer) o creant un fitxer normalitzat.",
 "Axusta o volume deste audio ao nivel escollido en Axustes ({1} LUFS), sen pasar de −1 dB nos picos, en todas as caselas deste audio. En Axustes escolles se se fai ao reproducir (unha ganancia, sen tocar o ficheiro) ou creando un ficheiro normalizado.",
 "Audio honen bolumena Ezarpenetan aukeratutako mailara egokitzen du ({1} LUFS), gailurretan −1 dB gainditu gabe, audio honen lauki guztietan. Ezarpenetan aukeratzen duzu erreproduzitzean egiten den (irabazi bat, fitxategia ukitu gabe) edo fitxategi normalizatu bat sortuz.",
 "Ustawia głośność tego dźwięku na poziom wybrany w Ustawieniach ({1} LUFS), bez przekraczania −1 dB w szczytach, we wszystkich polach z tym dźwiękiem. W Ustawieniach wybierasz, czy robić to przy odtwarzaniu (wzmocnienie, plik bez zmian), czy tworząc znormalizowany plik."]),
"Analiza cada audio y guarda su ganancia en la casilla: los archivos no se modifican. Se puede deshacer.":
("Analiza cada audio y lo normaliza de la forma elegida arriba.", [
 "Analyses each audio and normalizes it the way chosen above.",
 "Analisa cada áudio e normaliza-o da forma escolhida acima.",
 "Analyse chaque son et le normalise de la façon choisie ci-dessus.",
 "Analizza ogni audio e lo normalizza nel modo scelto sopra.",
 "Analysiert jedes Audio und normalisiert es auf die oben gewählte Weise.",
 "Analitza cada àudio i el normalitza de la manera triada a dalt.",
 "Analiza cada audio e normalízao da forma escollida arriba.",
 "Audio bakoitza aztertzen du eta goian aukeratutako moduan normalizatzen du.",
 "Analizuje każdy dźwięk i normalizuje go w sposób wybrany powyżej."]),
}

D = {
"No volver a preguntarlo (se puede cambiar en Ajustes → Reproducción)": [
 "Don't ask again (can be changed in Settings → Playback)",
 "Não perguntar de novo (pode mudar em Configurações → Reprodução)",
 "Ne plus demander (modifiable dans Réglages → Lecture)",
 "Non chiederlo più (si può cambiare in Impostazioni → Riproduzione)",
 "Nicht mehr fragen (änderbar unter Einstellungen → Wiedergabe)",
 "No ho tornis a preguntar (es pot canviar a Configuració → Reproducció)",
 "Non volver preguntalo (pódese cambiar en Axustes → Reprodución)",
 "Ez galdetu berriro (Ezarpenak → Erreprodukzioa atalean alda daiteke)",
 "Nie pytaj ponownie (można zmienić w Ustawienia → Odtwarzanie)"],
"Detectar acapellas al añadir audios": ["Detect a cappellas when adding audio","Detetar a cappellas ao adicionar áudios","Détecter les voix a cappella à l'ajout","Rileva le a cappella quando aggiungi audio","A-cappellas beim Hinzufügen erkennen","Detecta acapelles en afegir àudios","Detectar a cappellas ao engadir audios","Hauteman a cappellak audioak gehitzean","Wykrywaj nagrania a cappella przy dodawaniu"],
"Si el nombre de un audio contiene «acapella», «capella», «acap» o «cap», se ofrece activarle el ducking.": [
 "If an audio's name contains «acapella», «capella», «acap» or «cap», you are offered to turn on ducking for it.",
 "Se o nome de um áudio contiver «acapella», «capella», «acap» ou «cap», é oferecido ativar o ducking.",
 "Si le nom d'un son contient «acapella», «capella», «acap» ou «cap», il est proposé d'activer le ducking.",
 "Se il nome di un audio contiene «acapella», «capella», «acap» o «cap», viene proposto di attivare il ducking.",
 "Enthält der Name eines Audios «acapella», «capella», «acap» oder «cap», wird angeboten, Ducking zu aktivieren.",
 "Si el nom d'un àudio conté «acapella», «capella», «acap» o «cap», s'ofereix activar-hi el ducking.",
 "Se o nome dun audio contén «acapella», «capella», «acap» ou «cap», ofrécese activarlle o ducking.",
 "Audio baten izenak «acapella», «capella», «acap» edo «cap» badu, ducking-a aktibatzea eskaintzen da.",
 "Jeśli nazwa dźwięku zawiera „acapella”, „capella”, „acap” lub „cap”, pojawi się propozycja włączenia duckingu."],
"Cómo normalizar": ["How to normalize","Como normalizar","Méthode de normalisation","Come normalizzare","Art der Normalisierung","Com normalitzar","Como normalizar","Nola normalizatu","Sposób normalizacji"],
"«Al reproducir» guarda una ganancia en la casilla: el archivo no cambia y se puede deshacer. «Creando un archivo normalizado» genera una copia ya normalizada (WAV si el original es WAV, AIFF o FLAC; MP3 si no), las casillas pasan a usarla y el original va a la papelera de Google Drive (30 días); eso no se deshace con Deshacer.": [
 "«On playback» stores a gain in the pad: the file does not change and it can be undone. «By creating a normalized file» makes an already normalized copy (WAV if the original is WAV, AIFF or FLAC; MP3 otherwise), the pads switch to it and the original goes to the Google Drive trash (30 days); Undo cannot reverse that.",
 "«Ao tocar» guarda um ganho no botão: o arquivo não muda e é possível desfazer. «Criando um arquivo normalizado» gera uma cópia já normalizada (WAV se o original for WAV, AIFF ou FLAC; MP3 se não), os botões passam a usá-la e o original vai para a lixeira do Google Drive (30 dias); isso não se desfaz com Desfazer.",
 "«À la lecture» enregistre un gain dans la touche : le fichier ne change pas et c'est annulable. «En créant un fichier normalisé» produit une copie déjà normalisée (WAV si l'original est en WAV, AIFF ou FLAC ; MP3 sinon), les touches l'utilisent et l'original va dans la corbeille de Google Drive (30 jours) ; Annuler ne le défait pas.",
 "«In riproduzione» salva un guadagno nel tasto: il file non cambia e si può annullare. «Creando un file normalizzato» genera una copia già normalizzata (WAV se l'originale è WAV, AIFF o FLAC; altrimenti MP3), i tasti passano a usarla e l'originale va nel cestino di Google Drive (30 giorni); Annulla non lo ripristina.",
 "«Beim Abspielen» speichert eine Verstärkung in der Taste: Die Datei bleibt gleich, und es lässt sich rückgängig machen. «Normalisierte Datei erstellen» erzeugt eine bereits normalisierte Kopie (WAV, wenn das Original WAV, AIFF oder FLAC ist; sonst MP3), die Tasten verwenden sie, und das Original kommt in den Google-Drive-Papierkorb (30 Tage); Rückgängig macht das nicht ungeschehen.",
 "«En reproduir» desa un guany a la casella: el fitxer no canvia i es pot desfer. «Creant un fitxer normalitzat» genera una còpia ja normalitzada (WAV si l'original és WAV, AIFF o FLAC; MP3 si no), les caselles passen a fer-la servir i l'original va a la paperera de Google Drive (30 dies); això no es desfà amb Desfés.",
 "«Ao reproducir» garda unha ganancia na casela: o ficheiro non cambia e pódese desfacer. «Creando un ficheiro normalizado» xera unha copia xa normalizada (WAV se o orixinal é WAV, AIFF ou FLAC; MP3 se non), as caselas pasan a usala e o orixinal vai á papeleira de Google Drive (30 días); iso non se desfai con Desfacer.",
 "«Erreproduzitzean» irabazi bat gordetzen du laukian: fitxategia ez da aldatzen eta desegin daiteke. «Fitxategi normalizatu bat sortuz» kopia normalizatu bat sortzen du (WAV jatorrizkoa WAV, AIFF edo FLAC bada; bestela MP3), laukiek hura erabiltzen dute eta jatorrizkoa Google Driveko zakarrontzira doa (30 egun); hori ezin da Desegin erabiliz desegin.",
 "„Przy odtwarzaniu” zapisuje wzmocnienie w polu: plik się nie zmienia i można to cofnąć. „Tworząc znormalizowany plik” robi już znormalizowaną kopię (WAV, jeśli oryginał to WAV, AIFF lub FLAC; w przeciwnym razie MP3), pola zaczynają jej używać, a oryginał trafia do kosza Google Drive (30 dni); tego nie cofnie Cofnij."],
"Al reproducir (no cambia el archivo)": ["On playback (the file does not change)","Ao tocar (o arquivo não muda)","À la lecture (le fichier ne change pas)","In riproduzione (il file non cambia)","Beim Abspielen (Datei bleibt gleich)","En reproduir (el fitxer no canvia)","Ao reproducir (o ficheiro non cambia)","Erreproduzitzean (fitxategia ez da aldatzen)","Przy odtwarzaniu (plik się nie zmienia)"],
"Creando un archivo normalizado": ["By creating a normalized file","Criando um arquivo normalizado","En créant un fichier normalisé","Creando un file normalizzato","Normalisierte Datei erstellen","Creant un fitxer normalitzat","Creando un ficheiro normalizado","Fitxategi normalizatu bat sortuz","Tworząc znormalizowany plik"],
"Se crea una copia de cada audio normalizada a {1} LUFS y las casillas pasan a usarla. Los originales se sustituyen (en Google Drive van a la papelera durante 30 días). Esto no se puede deshacer con Deshacer.": [
 "A copy of each audio normalized to {1} LUFS is created and the pads switch to it. The originals are replaced (in Google Drive they go to the trash for 30 days). Undo cannot reverse this.",
 "É criada uma cópia de cada áudio normalizada a {1} LUFS e os botões passam a usá-la. Os originais são substituídos (no Google Drive vão para a lixeira por 30 dias). Isto não se desfaz com Desfazer.",
 "Une copie de chaque son normalisée à {1} LUFS est créée et les touches l'utilisent. Les originaux sont remplacés (dans Google Drive, ils vont dans la corbeille pendant 30 jours). Annuler ne peut pas le défaire.",
 "Viene creata una copia di ogni audio normalizzata a {1} LUFS e i tasti passano a usarla. Gli originali vengono sostituiti (in Google Drive vanno nel cestino per 30 giorni). Annulla non può ripristinarli.",
 "Von jedem Audio wird eine auf {1} LUFS normalisierte Kopie erstellt, und die Tasten verwenden sie. Die Originale werden ersetzt (in Google Drive kommen sie für 30 Tage in den Papierkorb). Rückgängig kann das nicht ungeschehen machen.",
 "Es crea una còpia de cada àudio normalitzada a {1} LUFS i les caselles passen a fer-la servir. Els originals se substitueixen (a Google Drive van a la paperera durant 30 dies). Això no es pot desfer amb Desfés.",
 "Créase unha copia de cada audio normalizada a {1} LUFS e as caselas pasan a usala. Os orixinais substitúense (en Google Drive van á papeleira durante 30 días). Isto non se pode desfacer con Desfacer.",
 "Audio bakoitzaren kopia bat sortzen da {1} LUFS-era normalizatuta, eta laukiek hura erabiltzen dute. Jatorrizkoak ordezkatzen dira (Google Driven zakarrontzira doaz 30 egunez). Hau ezin da Desegin erabiliz desegin.",
 "Powstanie kopia każdego dźwięku znormalizowana do {1} LUFS, a pola zaczną jej używać. Oryginały zostaną zastąpione (w Google Drive trafią do kosza na 30 dni). Tego nie da się cofnąć przyciskiem Cofnij."],
"Archivo a {1} LUFS": ["File at {1} LUFS","Arquivo a {1} LUFS","Fichier à {1} LUFS","File a {1} LUFS","Datei auf {1} LUFS","Fitxer a {1} LUFS","Ficheiro a {1} LUFS","Fitxategia {1} LUFS-era","Plik na {1} LUFS"],
"Normalizar el archivo": ["Normalize the file","Normalizar o arquivo","Normaliser le fichier","Normalizza il file","Datei normalisieren","Normalitza el fitxer","Normalizar o ficheiro","Normalizatu fitxategia","Normalizuj plik"],
"{1} sin analizar (no están en este dispositivo o duran más de 5 minutos)": [
 "{1} not analysed (not on this device or longer than 5 minutes)",
 "{1} sem analisar (não estão neste dispositivo ou duram mais de 5 minutos)",
 "{1} non analysé(s) (absents de cet appareil ou de plus de 5 minutes)",
 "{1} non analizzati (non sono su questo dispositivo o durano più di 5 minuti)",
 "{1} nicht analysiert (nicht auf diesem Gerät oder länger als 5 Minuten)",
 "{1} sense analitzar (no són en aquest dispositiu o duren més de 5 minuts)",
 "{1} sen analizar (non están neste dispositivo ou duran máis de 5 minutos)",
 "{1} aztertu gabe (ez daude gailu honetan edo 5 minutu baino gehiago irauten dute)",
 "Nieprzeanalizowane: {1} (nie ma ich na tym urządzeniu lub trwają ponad 5 minut)"],
}
for k, v in D.items(): assert len(v) == 9, k
for k, (nk, v) in CHANGED.items(): assert len(v) == 9, k

keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
lines = {l: open(os.path.join(root, 'i18n', l + '.txt'), encoding='utf-8').read().split('\n') for l in ORDER}
for l in ORDER:
    if lines[l] and lines[l][-1] == '': lines[l].pop()
    assert len(lines[l]) == len(keys), (l, len(lines[l]), len(keys))
ch = 0
for old, (new, tv) in CHANGED.items():
    if old in keys:
        i = keys.index(old); keys[i] = new; ch += 1
        for li, l in enumerate(ORDER): lines[l][i] = tv[li]
K = [k for k in D if k not in keys]
for k in K:
    keys.append(k)
    for li, l in enumerate(ORDER): lines[l].append(D[k][li])
for l in ORDER: open(os.path.join(root, 'i18n', l + '.txt'), 'w', encoding='utf-8').write('\n'.join(lines[l]) + '\n')
json.dump(keys, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('changed', ch, '· added', len(K))
