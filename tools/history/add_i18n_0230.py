# New texts in 0.23.0 · order: en, pt, fr, it, de, ca, gl, eu, pl
import json, os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = {
"No hay audios en WAV, AIFF ni FLAC": ["There's no audio in WAV, AIFF or FLAC","Não há áudios em WAV, AIFF ou FLAC","Aucun son en WAV, AIFF ou FLAC","Non ci sono audio in WAV, AIFF o FLAC","Keine Audios in WAV, AIFF oder FLAC","No hi ha àudios en WAV, AIFF ni FLAC","Non hai audios en WAV, AIFF nin FLAC","Ez dago WAV, AIFF edo FLAC audiorik","Brak dźwięków w WAV, AIFF ani FLAC"],
"{1} audio(s) en WAV, AIFF o FLAC ocupan {2}; en MP3 ocuparán unos {3}. En antena suenan prácticamente igual. Cada casilla sigue con sus ajustes; los originales van a la papelera de Google Drive (se pueden recuperar durante 30 días).": [
 "{1} audio file(s) in WAV, AIFF or FLAC take {2}; in MP3 they'll take about {3}. On air they sound practically the same. Each pad keeps its settings; the originals go to the Google Drive trash (recoverable for 30 days).",
 "{1} áudio(s) em WAV, AIFF ou FLAC ocupam {2}; em MP3 ocuparão cerca de {3}. No ar soam praticamente igual. Cada botão mantém seus ajustes; os originais vão para a lixeira do Google Drive (recuperáveis por 30 dias).",
 "{1} son(s) en WAV, AIFF ou FLAC occupent {2} ; en MP3 ils occuperont environ {3}. À l'antenne, ils sonnent pratiquement pareil. Chaque touche garde ses réglages ; les originaux vont dans la corbeille de Google Drive (récupérables pendant 30 jours).",
 "{1} audio in WAV, AIFF o FLAC occupano {2}; in MP3 occuperanno circa {3}. In onda suonano praticamente uguali. Ogni tasto mantiene le sue impostazioni; gli originali vanno nel cestino di Google Drive (recuperabili per 30 giorni).",
 "{1} Audio(s) in WAV, AIFF oder FLAC belegen {2}; als MP3 etwa {3}. Auf Sendung klingen sie praktisch gleich. Jede Taste behält ihre Einstellungen; die Originale kommen in den Google-Drive-Papierkorb (30 Tage wiederherstellbar).",
 "{1} àudio(s) en WAV, AIFF o FLAC ocupen {2}; en MP3 ocuparan uns {3}. En antena sonen pràcticament igual. Cada casella manté els seus ajustos; els originals van a la paperera de Google Drive (recuperables durant 30 dies).",
 "{1} audio(s) en WAV, AIFF ou FLAC ocupan {2}; en MP3 ocuparán uns {3}. En antena soan practicamente igual. Cada casela mantén os seus axustes; os orixinais van á papeleira de Google Drive (recuperables durante 30 días).",
 "WAV, AIFF edo FLAC formatuko {1} audiok {2} hartzen dute; MP3an {3} inguru hartuko dute. Antenan ia berdin entzuten dira. Lauki bakoitzak bere ezarpenak mantentzen ditu; jatorrizkoak Google Driveko zakarrontzira doaz (30 egunez berreskuragarriak).",
 "{1} plików audio w WAV, AIFF lub FLAC zajmuje {2}; w MP3 zajmą około {3}. Na antenie brzmią praktycznie tak samo. Każde pole zachowuje swoje ustawienia; oryginały trafiają do kosza Google Drive (można je odzyskać przez 30 dni)."],
"Convirtiendo a MP3: {1} de {2}…": ["Converting to MP3: {1} of {2}…","Convertendo para MP3: {1} de {2}…","Conversion en MP3 : {1} sur {2}…","Conversione in MP3: {1} di {2}…","Umwandlung in MP3: {1} von {2}…","Convertint a MP3: {1} de {2}…","Convertendo a MP3: {1} de {2}…","MP3ra bihurtzen: {1}/{2}…","Konwersja do MP3: {1} z {2}…"],
"{1} audio(s) convertidos a MP3": ["{1} audio file(s) converted to MP3","{1} áudio(s) convertidos para MP3","{1} son(s) convertis en MP3","{1} audio convertiti in MP3","{1} Audio(s) in MP3 umgewandelt","{1} àudio(s) convertits a MP3","{1} audio(s) convertidos a MP3","{1} audio MP3ra bihurtuta","Przekonwertowano {1} plików audio do MP3"],
"{1} con error": ["{1} with errors","{1} com erro","{1} en erreur","{1} con errore","{1} mit Fehler","{1} amb error","{1} con erro","{1} errorearekin","{1} z błędem"],
"Tus {1} audio(s) en WAV, AIFF o FLAC ocupan {2} en este dispositivo. En MP3 ocuparían unos {3} y en antena sonarían prácticamente igual. Así queda sitio para tener todos tus audios descargados y listos, también sin conexión.": [
 "Your {1} audio file(s) in WAV, AIFF or FLAC take {2} on this device. In MP3 they would take about {3} and sound practically the same on air. That leaves room to keep all your audio downloaded and ready, offline too.",
 "Seus {1} áudio(s) em WAV, AIFF ou FLAC ocupam {2} neste dispositivo. Em MP3 ocupariam cerca de {3} e no ar soariam praticamente igual. Assim sobra espaço para manter todos os seus áudios baixados e prontos, inclusive sem conexão.",
 "Vos {1} son(s) en WAV, AIFF ou FLAC occupent {2} sur cet appareil. En MP3, ils occuperaient environ {3} et sonneraient pratiquement pareil à l'antenne. Cela laisse de la place pour garder tous vos sons téléchargés et prêts, même hors ligne.",
 "I tuoi {1} audio in WAV, AIFF o FLAC occupano {2} su questo dispositivo. In MP3 occuperebbero circa {3} e in onda suonerebbero praticamente uguali. Così resta spazio per avere tutti i tuoi audio scaricati e pronti, anche offline.",
 "Deine {1} Audio(s) in WAV, AIFF oder FLAC belegen {2} auf diesem Gerät. Als MP3 wären es etwa {3}, und auf Sendung klängen sie praktisch gleich. So bleibt Platz, um alle Audios heruntergeladen und bereit zu haben, auch offline.",
 "Els teus {1} àudio(s) en WAV, AIFF o FLAC ocupen {2} en aquest dispositiu. En MP3 n'ocuparien uns {3} i en antena sonarien pràcticament igual. Així queda lloc per tenir tots els àudios baixats i a punt, també sense connexió.",
 "Os teus {1} audio(s) en WAV, AIFF ou FLAC ocupan {2} neste dispositivo. En MP3 ocuparían uns {3} e en antena soarían practicamente igual. Así queda sitio para ter todos os teus audios descargados e listos, tamén sen conexión.",
 "WAV, AIFF edo FLAC formatuko zure {1} audiok {2} hartzen dute gailu honetan. MP3an {3} inguru hartuko lukete eta antenan ia berdin entzungo lirateke. Horrela lekua geratzen da zure audio guztiak deskargatuta eta prest izateko, konexiorik gabe ere.",
 "Twoje {1} plików audio w WAV, AIFF lub FLAC zajmuje {2} na tym urządzeniu. W MP3 zajęłyby około {3} i na antenie brzmiałyby praktycznie tak samo. Zostanie miejsce, by mieć wszystkie dźwięki pobrane i gotowe, także offline."],
"Convertir a MP3": ["Convert to MP3","Converter para MP3","Convertir en MP3","Converti in MP3","In MP3 umwandeln","Converteix a MP3","Converter a MP3","Bihurtu MP3ra","Konwertuj do MP3"],
"Convertir a MP3 los seleccionados que estén en WAV, AIFF o FLAC": ["Convert the selected WAV, AIFF or FLAC audio to MP3","Converter para MP3 os selecionados em WAV, AIFF ou FLAC","Convertir en MP3 les sons sélectionnés en WAV, AIFF ou FLAC","Converti in MP3 gli audio selezionati in WAV, AIFF o FLAC","Ausgewählte WAV-, AIFF- oder FLAC-Audios in MP3 umwandeln","Converteix a MP3 els seleccionats que siguin WAV, AIFF o FLAC","Converter a MP3 os seleccionados que estean en WAV, AIFF ou FLAC","Bihurtu MP3ra hautatutako WAV, AIFF edo FLAC audioak","Konwertuj do MP3 zaznaczone dźwięki w WAV, AIFF lub FLAC"],
}
ORDER = ["en","pt","fr","it","de","ca","gl","eu","pl"]
keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
K = [k for k in D if k not in keys]
for li, l in enumerate(ORDER):
    f = os.path.join(root, 'i18n', l + '.txt'); txt = open(f, encoding='utf-8').read()
    if not txt.endswith('\n'): txt += '\n'
    open(f, 'w', encoding='utf-8').write(txt + '\n'.join(D[k][li] for k in K) + '\n')
json.dump(keys + K, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('added', len(K))
