"""Inserts the translations from i18n/<lang>.txt (one line per text, in the order of i18n/keys.json)
into src/Jinglera.artifact.html.

Usage:  python3 i18n/check.py en pt fr it de ca gl eu pl  # checks line count and {n} placeholders
        python3 tools/merge_i18n.py
        python3 tools/build.py
"""
import json, os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, 'i18n')
ORDER = ["en", "pt", "fr", "it", "de", "ca", "gl", "eu", "pl"]
keys = json.load(open(os.path.join(src, 'keys.json'), encoding='utf-8'))
cols = {}
for l in ORDER:
    f = os.path.join(src, l + '.txt')
    if os.path.exists(f):
        lines = open(f, encoding='utf-8').read().split('\n')
        if lines[-1] == '': lines = lines[:-1]
        assert len(lines) == len(keys), (l, len(lines), len(keys))
        cols[l] = lines
table = {k: [cols[l][i] if l in cols else "" for l in ORDER] for i, k in enumerate(keys)}
js = json.dumps(table, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
p = os.path.join(root, 'src', 'Jinglera.artifact.html')
s = open(p, encoding='utf-8').read()
s, n = re.subn(r'/\*I18N-START\*/.*?/\*I18N-END\*/', lambda m: '/*I18N-START*/' + js + '/*I18N-END*/', s, flags=re.S)
assert n == 1
open(p, 'w', encoding='utf-8').write(s)
print('languages:', ', '.join(cols), '·', len(keys), 'texts')
