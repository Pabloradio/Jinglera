# Textos de la 0.11.1
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = ["Volver a cargar", "Este navegador no deja usar la memoria de la app. Cierra las demás pestañas o ventanas de Jinglera y vuelve a cargar."]
T = {
"en":["Reload","This browser won't let the app use its storage. Close any other Jinglera tabs or windows and reload."],
"pt":["Recarregar","Este navegador não deixa o app usar a memória dele. Feche as outras abas ou janelas do Jinglera e recarregue."],
"fr":["Recharger","Ce navigateur ne laisse pas l'application utiliser sa mémoire. Fermez les autres onglets ou fenêtres de Jinglera et rechargez."],
"it":["Ricarica","Questo browser non lascia usare all'app la sua memoria. Chiudi le altre schede o finestre di Jinglera e ricarica."],
"de":["Neu laden","Dieser Browser lässt die App ihren Speicher nicht nutzen. Schließe die anderen Jinglera-Tabs oder -Fenster und lade neu."],
"ca":["Torna a carregar","Aquest navegador no deixa que l'aplicació faci servir la seva memòria. Tanca les altres pestanyes o finestres de Jinglera i torna a carregar."],
"gl":["Volver cargar","Este navegador non deixa que a aplicación use a súa memoria. Pecha as outras lapelas ou xanelas de Jinglera e volve cargar."],
"eu":["Kargatu berriro","Nabigatzaile honek ez dio aplikazioari bere memoria erabiltzen uzten. Itxi Jinglerako beste fitxa edo leihoak eta kargatu berriro."],
}
keys = json.load(open(os.path.join(root, 'i18n', 'keys.json'), encoding='utf-8'))
assert not any(k in keys for k in K)
for l, arr in T.items():
    assert len(arr) == len(K)
    f = os.path.join(root, 'i18n', l + '.txt'); txt = open(f, encoding='utf-8').read()
    if not txt.endswith('\n'): txt += '\n'
    open(f, 'w', encoding='utf-8').write(txt + '\n'.join(arr) + '\n')
json.dump(keys + K, open(os.path.join(root, 'i18n', 'keys.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('añadidos', len(K))
