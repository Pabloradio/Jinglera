# New texts in 0.22.0 · order: en, pt, fr, it, de, ca, gl, eu
import json, os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = {
"El archivo .zip está dañado.": ["The .zip file is damaged.","O arquivo .zip está danificado.","Le fichier .zip est endommagé.","Il file .zip è danneggiato.","Die .zip-Datei ist beschädigt.","El fitxer .zip està malmès.","O ficheiro .zip está danado.",".zip fitxategia hondatuta dago."],
"El panel «{1}» está lleno ({2} casillas).": ["The «{1}» panel is full ({2} pads).","O painel «{1}» está cheio ({2} botões).","Le panneau «{1}» est plein ({2} touches).","Il pannello «{1}» è pieno ({2} tasti).","Das Panel «{1}» ist voll ({2} Tasten).","El panell «{1}» és ple ({2} caselles).","O panel «{1}» está cheo ({2} caselas).","«{1}» panela beteta dago ({2} lauki)."],
"El panel «{1}» está lleno ({2} casillas): {3} audio(s) han ido a la Fonoteca.": ["The «{1}» panel is full ({2} pads): {3} audio file(s) went to the Library.","O painel «{1}» está cheio ({2} botões): {3} áudio(s) foram para a Biblioteca.","Le panneau «{1}» est plein ({2} touches) : {3} son(s) sont allés dans la Bibliothèque.","Il pannello «{1}» è pieno ({2} tasti): {3} audio sono andati nella Libreria.","Das Panel «{1}» ist voll ({2} Tasten): {3} Audio(s) sind in die Bibliothek gegangen.","El panell «{1}» és ple ({2} caselles): {3} àudio(s) han anat a la Biblioteca.","O panel «{1}» está cheo ({2} caselas): {3} audio(s) foron á Biblioteca.","«{1}» panela beteta dago ({2} lauki): {3} audio Liburutegira joan dira."],
"Esta copia ya no está en este dispositivo.": ["This backup is no longer on this device.","Esta cópia já não está neste dispositivo.","Cette sauvegarde n'est plus sur cet appareil.","Questo backup non è più su questo dispositivo.","Diese Sicherung ist nicht mehr auf diesem Gerät.","Aquesta còpia ja no és en aquest dispositiu.","Esta copia xa non está neste dispositivo.","Kopia hau ez dago jada gailu honetan."],
"La copia es demasiado grande para abrirla aquí.": ["The backup is too large to open here.","A cópia é grande demais para abrir aqui.","La sauvegarde est trop volumineuse pour être ouverte ici.","Il backup è troppo grande per aprirlo qui.","Die Sicherung ist zu groß, um sie hier zu öffnen.","La còpia és massa gran per obrir-la aquí.","A copia é demasiado grande para abrila aquí.","Kopia handiegia da hemen irekitzeko."],
"La copia tiene demasiados archivos.": ["The backup has too many files.","A cópia tem arquivos demais.","La sauvegarde contient trop de fichiers.","Il backup contiene troppi file.","Die Sicherung enthält zu viele Dateien.","La còpia té massa fitxers.","A copia ten demasiados ficheiros.","Kopiak fitxategi gehiegi ditu."],
"{1} audio(s) no se pudieron descargar. Se volverá a intentar en la próxima sincronización.": ["{1} audio file(s) couldn't be downloaded. It will be retried at the next sync.","{1} áudio(s) não puderam ser baixados. Será tentado de novo na próxima sincronização.","{1} son(s) n'ont pas pu être téléchargés. Nouvel essai à la prochaine synchronisation.","{1} audio non sono stati scaricati. Si riproverà alla prossima sincronizzazione.","{1} Audio(s) konnten nicht heruntergeladen werden. Beim nächsten Abgleich wird es erneut versucht.","{1} àudio(s) no s'han pogut baixar. Es tornarà a provar a la propera sincronització.","{1} audio(s) non se puideron descargar. Volverase tentar na próxima sincronización.","Ezin izan dira {1} audio deskargatu. Hurrengo sinkronizazioan berriro saiatuko da."],
}
ORDER = ["en","pt","fr","it","de","ca","gl","eu"]
keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
K = [k for k in D if k not in keys]
for li, l in enumerate(ORDER):
    f = os.path.join(root, 'i18n', l + '.txt'); txt = open(f, encoding='utf-8').read()
    if not txt.endswith('\n'): txt += '\n'
    open(f, 'w', encoding='utf-8').write(txt + '\n'.join(D[k][li] for k in K) + '\n')
json.dump(keys + K, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('added', len(K))
