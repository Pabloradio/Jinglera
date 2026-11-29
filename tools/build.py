"""Genera index.html (la web autónoma) a partir de src/Jinglera.artifact.html (la versión de artefacto de Claude).

Uso:  python3 tools/build.py
"""
import os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(root, 'src', 'Jinglera.artifact.html'), encoding='utf-8').read()
css = re.search(r'<style id="jg-style">(.*?)</style>', s, re.S).group(1)
js = re.search(r'<script id="jg-script">(.*?)</script>', s, re.S).group(1)
ver = re.search(r'APP_VERSION = "([^"]+)"', js).group(1)
m = re.search(r'<script id="jg-lame" type="text/plain">(.*?)</script>', s, re.S)
lame = ('<!-- Codificador MP3: LAME (lamejs 1.2.1, LGPL-3.0) · lame.sourceforge.net · github.com/zhuker/lamejs -->'
        '<script id="jg-lame" type="text/plain">' + m.group(1) + '</script>') if m else ''
out = ('<!doctype html><html lang="es"><head><meta charset="utf-8">'
       '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
       '<title>Jinglera</title>'
       '<link rel="icon" type="image/svg+xml" href="assets/logo.svg"><link rel="icon" type="image/png" sizes="120x120" href="assets/logo-120.png">'
       '<link rel="apple-touch-icon" href="assets/logo-180.png"><meta name="theme-color" content="#e8590c">'
       '<style id="jg-style">' + css + '</style></head><body><div id="app"></div>'
       + lame + '<script id="jg-script">' + js + '</script></body></html>')
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(out)
print('index.html', ver, len(out), 'bytes')
