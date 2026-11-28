# Textos de la 0.13.0 · orden: en, pt, fr, it, de, ca, gl, eu
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = {
"Hay que volver a conectar con Google Drive": ["You need to reconnect to Google Drive","É preciso reconectar ao Google Drive","Il faut se reconnecter à Google Drive","Devi ricollegarti a Google Drive","Google Drive muss erneut verbunden werden","Cal tornar a connectar amb Google Drive","Hai que volver conectar con Google Drive","Google Drivera berriro konektatu behar da"],
"Sin conexión con Google Drive": ["No connection to Google Drive","Sem conexão com o Google Drive","Pas de connexion à Google Drive","Nessuna connessione a Google Drive","Keine Verbindung zu Google Drive","Sense connexió amb Google Drive","Sen conexión con Google Drive","Ez dago Google Driverekin konexiorik"],
"Google Drive no aceptó la subida": ["Google Drive didn't accept the upload","O Google Drive não aceitou o envio","Google Drive n'a pas accepté l'envoi","Google Drive non ha accettato il caricamento","Google Drive hat den Upload nicht angenommen","Google Drive no ha acceptat la pujada","Google Drive non aceptou a subida","Google Drivek ez du igoera onartu"],
"Tus jingles suenan desde este dispositivo. Conecta para guardar y traer los cambios de Google Drive.": [
 "Your jingles play from this device. Connect to save and fetch changes from Google Drive.",
 "Suas vinhetas tocam a partir deste dispositivo. Conecte para guardar e trazer as alterações do Google Drive.",
 "Vos jingles sont lus depuis cet appareil. Connectez-vous pour enregistrer et récupérer les modifications de Google Drive.",
 "I tuoi jingle suonano da questo dispositivo. Collegati per salvare e ricevere le modifiche da Google Drive.",
 "Deine Jingles spielen von diesem Gerät. Verbinde dich, um Änderungen in Google Drive zu speichern und abzurufen.",
 "Els teus jingles sonen des d'aquest dispositiu. Connecta't per desar i portar els canvis de Google Drive.",
 "As túas cuñas soan desde este dispositivo. Conecta para gardar e traer os cambios de Google Drive.",
 "Zure jingleak gailu honetatik jotzen dira. Konektatu Google Driveko aldaketak gordetzeko eta ekartzeko."],
"Toca para conectar con Google Drive": ["Tap to connect to Google Drive","Toque para conectar ao Google Drive","Touchez pour vous connecter à Google Drive","Tocca per collegarti a Google Drive","Tippe, um Google Drive zu verbinden","Toca per connectar amb Google Drive","Toca para conectar con Google Drive","Ukitu Google Drivera konektatzeko"],
"Google Drive de {1} (carpeta {2})": ["Google Drive of {1} ({2} folder)","Google Drive de {1} (pasta {2})","Google Drive de {1} (dossier {2})","Google Drive di {1} (cartella {2})","Google Drive von {1} (Ordner {2})","Google Drive de {1} (carpeta {2})","Google Drive de {1} (cartafol {2})","{1}-ren Google Drive ({2} karpeta)"],
"Conectar con Google Drive": ["Connect to Google Drive","Conectar ao Google Drive","Se connecter à Google Drive","Collegati a Google Drive","Mit Google Drive verbinden","Connecta amb Google Drive","Conectar con Google Drive","Konektatu Google Drivera"],
"Guardar todo en Google Drive…": ["Save everything to Google Drive…","Guardar tudo no Google Drive…","Tout enregistrer dans Google Drive…","Salva tutto su Google Drive…","Alles in Google Drive speichern…","Desa-ho tot a Google Drive…","Gardar todo en Google Drive…","Gorde dena Google Driven…"],
"Con la sesión iniciada, tus paneles, ajustes y audios se guardan en la carpeta Jinglera de tu Drive y aparecen en todos los dispositivos donde inicies sesión. La app solo ve esa carpeta y los archivos que eliges en el selector de Google, nunca el resto de tu Drive.": [
 "While signed in, your panels, settings and audio are saved in the Jinglera folder of your Drive and show up on every device where you sign in. The app only sees that folder and the files you choose in Google's picker, never the rest of your Drive.",
 "Com a sessão iniciada, os seus painéis, ajustes e áudios são guardados na pasta Jinglera do seu Drive e aparecem em todos os dispositivos onde fizer login. O app só vê essa pasta e os arquivos que você escolhe no seletor do Google, nunca o resto do seu Drive.",
 "Une fois connecté, vos panneaux, réglages et sons sont enregistrés dans le dossier Jinglera de votre Drive et apparaissent sur tous les appareils où vous vous connectez. L'application ne voit que ce dossier et les fichiers que vous choisissez dans le sélecteur de Google, jamais le reste de votre Drive.",
 "Con l'accesso effettuato, i tuoi pannelli, impostazioni e audio vengono salvati nella cartella Jinglera del tuo Drive e compaiono su tutti i dispositivi dove accedi. L'app vede solo quella cartella e i file che scegli nel selettore di Google, mai il resto del tuo Drive.",
 "Wenn du angemeldet bist, werden deine Panels, Einstellungen und Audios im Ordner Jinglera deines Drive gespeichert und erscheinen auf allen Geräten, auf denen du dich anmeldest. Die App sieht nur diesen Ordner und die Dateien, die du in der Google-Auswahl wählst, nie den Rest deines Drive.",
 "Amb la sessió iniciada, els teus panells, ajustos i àudios es desen a la carpeta Jinglera del teu Drive i apareixen a tots els dispositius on iniciïs la sessió. L'aplicació només veu aquesta carpeta i els fitxers que tries al selector de Google, mai la resta del teu Drive.",
 "Coa sesión iniciada, os teus paneis, axustes e audios gárdanse no cartafol Jinglera do teu Drive e aparecen en todos os dispositivos onde inicies sesión. A aplicación só ve ese cartafol e os ficheiros que escolles no selector de Google, nunca o resto do teu Drive.",
 "Saioa hasita, zure panelak, ezarpenak eta audioak zure Driveko Jinglera karpetan gordetzen dira eta saioa hasten duzun gailu guztietan agertzen dira. Aplikazioak karpeta hori eta Googleren hautatzailean aukeratzen dituzun fitxategiak bakarrik ikusten ditu, inoiz ez zure Driveko gainerakoa."],
"Sesión cerrada. Tus jingles siguen en este dispositivo y en tu Drive.": ["Signed out. Your jingles are still on this device and in your Drive.","Sessão encerrada. Suas vinhetas continuam neste dispositivo e no seu Drive.","Déconnecté. Vos jingles restent sur cet appareil et dans votre Drive.","Disconnesso. I tuoi jingle restano su questo dispositivo e nel tuo Drive.","Abgemeldet. Deine Jingles bleiben auf diesem Gerät und in deinem Drive.","Sessió tancada. Els teus jingles continuen en aquest dispositiu i al teu Drive.","Sesión pechada. As túas cuñas seguen neste dispositivo e no teu Drive.","Saioa itxita. Zure jingleak gailu honetan eta zure Driven jarraitzen dute."],
"Tus paneles, ajustes y audios se guardan en tu Drive y aparecen en todos tus dispositivos. Solo hay que hacerlo una vez en cada uno.": [
 "Your panels, settings and audio are saved in your Drive and show up on all your devices. You only need to do this once on each one.",
 "Seus painéis, ajustes e áudios são guardados no seu Drive e aparecem em todos os seus dispositivos. Só é preciso fazer isto uma vez em cada um.",
 "Vos panneaux, réglages et sons sont enregistrés dans votre Drive et apparaissent sur tous vos appareils. Il suffit de le faire une fois sur chacun.",
 "I tuoi pannelli, impostazioni e audio vengono salvati nel tuo Drive e compaiono su tutti i tuoi dispositivi. Basta farlo una volta su ciascuno.",
 "Deine Panels, Einstellungen und Audios werden in deinem Drive gespeichert und erscheinen auf all deinen Geräten. Das ist auf jedem nur einmal nötig.",
 "Els teus panells, ajustos i àudios es desen al teu Drive i apareixen a tots els teus dispositius. Només cal fer-ho una vegada a cadascun.",
 "Os teus paneis, axustes e audios gárdanse no teu Drive e aparecen en todos os teus dispositivos. Só hai que facelo unha vez en cada un.",
 "Zure panelak, ezarpenak eta audioak zure Driven gordetzen dira eta zure gailu guztietan agertzen dira. Gailu bakoitzean behin bakarrik egin behar da."],
"Audios de este dispositivo o de tu Google Drive. Van a los huecos libres.": ["Audio from this device or your Google Drive. It goes into the free slots.","Áudios deste dispositivo ou do seu Google Drive. Vão para os espaços livres.","Sons de cet appareil ou de votre Google Drive. Ils vont dans les emplacements libres.","Audio di questo dispositivo o del tuo Google Drive. Vanno negli spazi liberi.","Audios von diesem Gerät oder aus deinem Google Drive. Sie kommen in die freien Plätze.","Àudios d'aquest dispositiu o del teu Google Drive. Van als buits lliures.","Audios deste dispositivo ou do teu Google Drive. Van aos ocos libres.","Gailu honetako edo zure Google Driveko audioak. Hutsune libreetara doaz."],
"Añadir a este panel": ["Add to this panel","Adicionar a este painel","Ajouter à ce panneau","Aggiungi a questo pannello","Zu diesem Panel hinzufügen","Afegeix a aquest panell","Engadir a este panel","Gehitu panel honetara"],
"De este dispositivo…": ["From this device…","Deste dispositivo…","Depuis cet appareil…","Da questo dispositivo…","Von diesem Gerät…","D'aquest dispositiu…","Deste dispositivo…","Gailu honetatik…"],
"Una carpeta de este dispositivo…": ["A folder on this device…","Uma pasta deste dispositivo…","Un dossier de cet appareil…","Una cartella di questo dispositivo…","Ein Ordner auf diesem Gerät…","Una carpeta d'aquest dispositiu…","Un cartafol deste dispositivo…","Gailu honetako karpeta bat…"],
"De Google Drive…": ["From Google Drive…","Do Google Drive…","Depuis Google Drive…","Da Google Drive…","Aus Google Drive…","De Google Drive…","De Google Drive…","Google Drivetik…"],
}
ORDER = ["en","pt","fr","it","de","ca","gl","eu"]
keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
K = [k for k in D if k not in keys]
for li, l in enumerate(ORDER):
    f = os.path.join(root, 'i18n', l + '.txt'); txt = open(f, encoding='utf-8').read()
    if not txt.endswith('\n'): txt += '\n'
    open(f, 'w', encoding='utf-8').write(txt + '\n'.join(D[k][li] for k in K) + '\n')
json.dump(keys + K, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('añadidos', len(K))
