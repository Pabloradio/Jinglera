# New texts in 0.21.0 · order: en, pt, fr, it, de, ca, gl, eu
import json, os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = {
"No hay espacio en este dispositivo para guardar estos audios: ocupan {1} y quedan libres {2}.": ["There isn't enough room on this device for these audio files: they take {1} and {2} is free.","Não há espaço neste dispositivo para guardar estes áudios: ocupam {1} e restam {2} livres.","Il n'y a pas assez de place sur cet appareil pour ces sons : ils occupent {1} et il reste {2} libres.","Non c'è spazio su questo dispositivo per questi audio: occupano {1} e restano liberi {2}.","Auf diesem Gerät ist nicht genug Platz für diese Audios: Sie belegen {1}, frei sind {2}.","No hi ha espai en aquest dispositiu per desar aquests àudios: ocupen {1} i en queden lliures {2}.","Non hai espazo neste dispositivo para gardar estes audios: ocupan {1} e quedan libres {2}.","Ez dago lekurik gailu honetan audio hauek gordetzeko: {1} hartzen dute eta {2} daude libre."],
"Audios muy grandes": ["Very large audio files","Áudios muito grandes","Sons très volumineux","Audio molto grandi","Sehr große Audios","Àudios molt grans","Audios moi grandes","Audio oso handiak"],
"{1} archivo(s) ocupan más de 150 MB (por ejemplo «{2}», {3}). Tardarán en cargarse y ocuparán mucha memoria al sonar. ¿Añadirlos igualmente?": [
 "{1} file(s) are larger than 150 MB (for example «{2}», {3}). They will take a while to load and use a lot of memory when playing. Add them anyway?",
 "{1} arquivo(s) ocupam mais de 150 MB (por exemplo «{2}», {3}). Vão demorar para carregar e ocupar muita memória ao tocar. Adicionar mesmo assim?",
 "{1} fichier(s) dépassent 150 Mo (par exemple «{2}», {3}). Ils mettront du temps à se charger et occuperont beaucoup de mémoire à la lecture. Les ajouter quand même ?",
 "{1} file superano i 150 MB (per esempio «{2}», {3}). Ci metteranno a caricarsi e occuperanno molta memoria quando suonano. Aggiungerli comunque?",
 "{1} Datei(en) sind größer als 150 MB (z. B. «{2}», {3}). Sie laden langsam und belegen beim Abspielen viel Speicher. Trotzdem hinzufügen?",
 "{1} fitxer(s) ocupen més de 150 MB (per exemple «{2}», {3}). Trigaran a carregar-se i ocuparan molta memòria en sonar. Els vols afegir igualment?",
 "{1} ficheiro(s) ocupan máis de 150 MB (por exemplo «{2}», {3}). Tardarán en cargarse e ocuparán moita memoria ao soar. Engadilos igualmente?",
 "{1} fitxategik 150 MB baino gehiago hartzen dute (adibidez «{2}», {3}). Kargatzen denbora beharko dute eta memoria asko hartuko dute jotzean. Gehitu hala ere?"],
"Añadirlos": ["Add them","Adicioná-los","Les ajouter","Aggiungili","Hinzufügen","Afegeix-los","Engadilos","Gehitu"],
"Este dispositivo se ha quedado sin espacio para más audios. Libera espacio o quita audios que no uses.": ["This device has run out of room for more audio. Free up space or remove audio you don't use.","Este dispositivo ficou sem espaço para mais áudios. Libere espaço ou remova áudios que não usa.","Cet appareil n'a plus de place pour d'autres sons. Libérez de l'espace ou retirez les sons que vous n'utilisez pas.","Questo dispositivo ha esaurito lo spazio per altri audio. Libera spazio o togli gli audio che non usi.","Auf diesem Gerät ist kein Platz mehr für weitere Audios. Gib Speicher frei oder entferne Audios, die du nicht nutzt.","Aquest dispositiu s'ha quedat sense espai per a més àudios. Allibera espai o treu àudios que no facis servir.","Este dispositivo quedou sen espazo para máis audios. Libera espazo ou quita audios que non uses.","Gailu honek ez du leku gehiago audio gehiagorentzat. Askatu lekua edo kendu erabiltzen ez dituzun audioak."],
"Mostrar {1} más": ["Show {1} more","Mostrar mais {1}","Afficher {1} de plus","Mostra altri {1}","{1} weitere anzeigen","Mostra'n {1} més","Amosar {1} máis","Erakutsi beste {1}"],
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
