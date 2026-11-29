"""Checks i18n/<lang>.txt files against i18n/keys.json: same number of lines and the same {n} placeholders.

Usage:  python3 i18n/check.py en pt fr it de ca gl eu
"""
import json, re, sys, os
d = os.path.dirname(os.path.abspath(__file__))
keys = json.load(open(os.path.join(d, 'keys.json'), encoding='utf-8'))
ok = True
for lang in sys.argv[1:]:
    lines = open(os.path.join(d, lang + '.txt'), encoding='utf-8').read().split('\n')
    if lines and lines[-1] == '': lines = lines[:-1]
    if len(lines) != len(keys):
        print(lang, 'LINES', len(lines), '≠', len(keys)); ok = False
    bad = 0
    for i, (k, v) in enumerate(zip(keys, lines)):
        pk = re.findall(r'\{\d+\}', k); pv = re.findall(r'\{\d+\}', v)
        if sorted(pk) != sorted(pv) or not v.strip():
            print(lang, i, 'PLACEHOLDERS', repr(k[:50]), '→', repr(v[:50])); bad += 1; ok = False
        # adjacent placeholders ({1}{2}) must stay adjacent and in order
        for m in re.findall(r'(\{\d+\}\{\d+\}(?:\{\d+\})?)', k):
            if m not in v: print(lang, i, 'ADJACENT', m, '→', repr(v[:60])); bad += 1; ok = False
    print(lang, 'ok' if bad == 0 and len(lines) == len(keys) else 'has errors', len(lines))
sys.exit(0 if ok else 1)
