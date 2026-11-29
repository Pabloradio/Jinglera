# New texts in 0.24.0 · order: en, pt, fr, it, de, ca, gl, eu, pl
import json, os
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = {
"«{1}» dura {2}{3}. Jinglera está pensada para jingles, cuñas y camas: sonará, pero para programas enteros quizá te convenga otro reproductor. ¿Añadirlo igualmente?": [
 "«{1}» lasts {2}{3}. Jinglera is designed for jingles, spots and beds: it will play, but for whole programmes another player may suit you better. Add it anyway?",
 "«{1}» dura {2}{3}. O Jinglera foi pensado para vinhetas, spots e trilhas: vai tocar, mas para programas inteiros talvez outro reprodutor seja melhor. Adicionar mesmo assim?",
 "«{1}» dure {2}{3}. Jinglera est conçu pour les jingles, spots et tapis : il sera lu, mais pour des émissions entières un autre lecteur vous conviendra peut-être mieux. L'ajouter quand même ?",
 "«{1}» dura {2}{3}. Jinglera è pensata per jingle, spot e basi: suonerà, ma per programmi interi forse ti conviene un altro lettore. Aggiungerlo comunque?",
 "«{1}» dauert {2}{3}. Jinglera ist für Jingles, Spots und Betten gedacht: Es wird abgespielt, aber für ganze Sendungen eignet sich vielleicht ein anderer Player besser. Trotzdem hinzufügen?",
 "«{1}» dura {2}{3}. Jinglera està pensada per a jingles, falques i fons: sonarà, però per a programes sencers potser et convé un altre reproductor. El vols afegir igualment?",
 "«{1}» dura {2}{3}. Jinglera está pensada para cuñas e fondos: soará, pero para programas enteiros quizais che conveña outro reprodutor. Engadilo igualmente?",
 "«{1}» {2}{3} irauten du. Jinglera jingle, iragarki eta hondoetarako pentsatuta dago: joko du, baina saio osoetarako beste erreproduzitzaile bat komeni zaizu agian. Gehitu hala ere?",
 "„{1}” trwa {2}{3}. Jinglera jest stworzona do dżingli, spotów i podkładów: zagra, ale do całych audycji lepszy może być inny odtwarzacz. Dodać mimo to?"],
" (y {1} más)": [" (and {1} more)"," (e mais {1})"," (et {1} de plus)"," (e altri {1})"," (und {1} weitere)"," (i {1} més)"," (e {1} máis)"," (eta beste {1})"," (i {1} więcej)"],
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
