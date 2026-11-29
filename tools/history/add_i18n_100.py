# Textos de la 0.10.0 (Google Drive en la web)
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = ["no se pudo cargar {1}","Conectando con Google…","Descargando de Google Drive {1}/{2}…","No se pudo descargar «{1}» de Google Drive: {2}",
"{1} audio(s) cargados desde Google Drive","No se pudo usar Google Drive: {1}","Desde Google Drive…","Cuenta de Google",
"Sirve para elegir audios de tu Google Drive. La app solo ve los archivos que eliges en el selector de Google, nunca el resto de tu Drive.",
"Iniciar sesión","Cerrar sesión","Sesión iniciada como {1}","Sin sesión iniciada","Sesión cerrada","Cargar desde Google Drive…"]
T = {
"en":["couldn't load {1}","Connecting to Google…","Downloading from Google Drive {1}/{2}…","Couldn't download “{1}” from Google Drive: {2}",
"{1} audio file(s) loaded from Google Drive","Couldn't use Google Drive: {1}","From Google Drive…","Google account",
"It lets you choose audio from your Google Drive. The app only sees the files you choose in Google's picker, never the rest of your Drive.",
"Sign in","Sign out","Signed in as {1}","Not signed in","Signed out","Load from Google Drive…"],
"pt":["não foi possível carregar {1}","Conectando ao Google…","Baixando do Google Drive {1}/{2}…","Não foi possível baixar «{1}» do Google Drive: {2}",
"{1} áudio(s) carregados do Google Drive","Não foi possível usar o Google Drive: {1}","Do Google Drive…","Conta do Google",
"Serve para escolher áudios do seu Google Drive. O app só vê os arquivos que você escolhe no seletor do Google, nunca o resto do seu Drive.",
"Fazer login","Sair","Conectado como {1}","Sem sessão iniciada","Sessão encerrada","Carregar do Google Drive…"],
"fr":["impossible de charger {1}","Connexion à Google…","Téléchargement depuis Google Drive {1}/{2}…","Impossible de télécharger « {1} » depuis Google Drive : {2}",
"{1} son(s) chargés depuis Google Drive","Impossible d'utiliser Google Drive : {1}","Depuis Google Drive…","Compte Google",
"Permet de choisir des sons dans votre Google Drive. L'application ne voit que les fichiers que vous choisissez dans le sélecteur de Google, jamais le reste de votre Drive.",
"Se connecter","Se déconnecter","Connecté en tant que {1}","Non connecté","Déconnecté","Charger depuis Google Drive…"],
"it":["impossibile caricare {1}","Collegamento a Google…","Download da Google Drive {1}/{2}…","Impossibile scaricare «{1}» da Google Drive: {2}",
"{1} audio caricati da Google Drive","Impossibile usare Google Drive: {1}","Da Google Drive…","Account Google",
"Serve per scegliere audio dal tuo Google Drive. L'app vede solo i file che scegli nel selettore di Google, mai il resto del tuo Drive.",
"Accedi","Esci","Accesso effettuato come {1}","Nessun accesso","Disconnesso","Carica da Google Drive…"],
"de":["{1} konnte nicht geladen werden","Verbindung mit Google…","Download aus Google Drive {1}/{2}…","„{1}“ konnte nicht aus Google Drive geladen werden: {2}",
"{1} Audio(s) aus Google Drive geladen","Google Drive konnte nicht verwendet werden: {1}","Aus Google Drive…","Google-Konto",
"Damit wählst du Audios aus deinem Google Drive. Die App sieht nur die Dateien, die du in der Google-Auswahl wählst, nie den Rest deines Drive.",
"Anmelden","Abmelden","Angemeldet als {1}","Nicht angemeldet","Abgemeldet","Aus Google Drive laden…"],
"ca":["no s'ha pogut carregar {1}","Connectant amb Google…","Baixant de Google Drive {1}/{2}…","No s'ha pogut baixar «{1}» de Google Drive: {2}",
"{1} àudio(s) carregats des de Google Drive","No s'ha pogut fer servir Google Drive: {1}","Des de Google Drive…","Compte de Google",
"Serveix per triar àudios del teu Google Drive. L'aplicació només veu els fitxers que tries al selector de Google, mai la resta del teu Drive.",
"Inicia la sessió","Tanca la sessió","Sessió iniciada com a {1}","Sense sessió iniciada","Sessió tancada","Carrega des de Google Drive…"],
"gl":["non se puido cargar {1}","Conectando con Google…","Descargando de Google Drive {1}/{2}…","Non se puido descargar «{1}» de Google Drive: {2}",
"{1} audio(s) cargados desde Google Drive","Non se puido usar Google Drive: {1}","Desde Google Drive…","Conta de Google",
"Serve para escoller audios do teu Google Drive. A aplicación só ve os ficheiros que escolles no selector de Google, nunca o resto do teu Drive.",
"Iniciar sesión","Pechar sesión","Sesión iniciada como {1}","Sen sesión iniciada","Sesión pechada","Cargar desde Google Drive…"],
"eu":["ezin izan da kargatu: {1}","Googlera konektatzen…","Google Drivetik deskargatzen {1}/{2}…","Ezin izan da «{1}» Google Drivetik deskargatu: {2}",
"{1} audio kargatuta Google Drivetik","Ezin izan da Google Drive erabili: {1}","Google Drivetik…","Google kontua",
"Zure Google Driveko audioak aukeratzeko balio du. Aplikazioak Googleren hautatzailean aukeratzen dituzun fitxategiak bakarrik ikusten ditu, inoiz ez zure Driveko gainerakoa.",
"Hasi saioa","Itxi saioa","Saioa hasita: {1}","Saiorik hasi gabe","Saioa itxita","Kargatu Google Drivetik…"],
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
