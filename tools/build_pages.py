"""Builds the public pages (about, privacy, terms) in every language from tools/pages_content.py.

Spanish lives at the site root (acerca.html, privacidad.html, condiciones.html: these URLs are
registered in Google Cloud and must not change). Other languages live in <lang>/ with the same
file names. The Spanish pages send visitors whose browser uses another supported language to
their version (English for unsupported languages), unless they picked a language with the switcher (remembered in localStorage).

Usage:  python3 tools/build_pages.py
"""
import os, html
from pages_content import LANGS, NAMES, GHL, GHUB, C, SUPPORT, EXTRA, SUM_NOTE, IP, LIC
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = {"about": "acerca.html", "priv": "privacidad.html", "terms": "condiciones.html"}
SITE = "https://jinglera.com/"

CSS = """:root{--bg:#f6f7f9;--fg:#14171c;--muted:#5d6572;--line:#dfe3e9;--accent:#e8590c;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0d1014;--fg:#e8ecf1;--muted:#8b95a3;--line:#2a323d;--accent:#ff7a2f;--card:#161b22}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 64px}
main.wide{max-width:1040px;font-size:17px}
a{color:var(--accent)}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:18px;font-size:14px}
.top .home{display:flex;align-items:center;gap:8px;color:var(--fg);text-decoration:none;font-weight:700}
.top .home img{width:28px;height:28px;border-radius:7px}
.langs{display:flex;flex-wrap:wrap;gap:4px 10px}
.langs a{color:var(--muted);text-decoration:none}
.langs a[aria-current]{color:var(--fg);font-weight:700}
header{display:flex;align-items:center;gap:14px;margin-bottom:8px}
header img{width:48px;height:48px;border-radius:12px}
h1{font-size:26px;margin:0;line-height:1.2}
h2{font-size:19px;margin:32px 0 6px}
h3{font-size:16px;margin:18px 0 4px}
.meta{color:var(--muted);font-size:14px}
.note{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;font-size:14px;color:var(--muted)}
.box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:4px 18px;margin-top:18px}
nav.links{font-size:14px;margin:10px 0 0}
li{margin:4px 0}
.brand{display:flex;align-items:center;gap:14px}
.brand img{width:64px;height:64px;border-radius:16px}
.brand b{font-size:30px;letter-spacing:.01em}
.wide h1{font-size:clamp(28px,5vw,44px);line-height:1.15;margin:14px 0 10px}
.wide h2{font-size:24px;margin:44px 0 14px}
.lead{font-size:19px;color:var(--muted);margin:0 0 22px;max-width:640px}
.cta{display:inline-flex;align-items:center;gap:8px;background:var(--accent);color:#fff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px;font-size:18px}
.cta:hover{filter:brightness(1.06)}
.sub{font-size:14px;color:var(--muted);margin-top:10px}
.shots{display:grid;grid-template-columns:1fr;gap:16px;margin:34px 0 10px;align-items:end}
.shots img{width:100%;height:auto;border-radius:14px;border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.18);display:block}
.shots .phone{display:none}
@media (min-width:820px){.shots{grid-template-columns:3.2fr 1fr}.shots .phone{display:block}}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.card b{display:block;font-size:17px;margin-bottom:4px}
.card span{color:var(--muted);font-size:15px}
footer{border-top:1px solid var(--line);margin-top:56px;padding-top:18px;font-size:14px;color:var(--muted);display:flex;flex-wrap:wrap;gap:8px 18px}"""

# Spanish pages only: redirect to the visitor's language unless they chose one
REDIRECT = """<script>try{var s=localStorage.getItem("jg-pagelang");var L=["en","pt","fr","it","de","ca","gl","eu","pl"];
var l=s||((navigator.languages&&navigator.languages[0])||navigator.language||"es").toLowerCase().slice(0,2);
if(l!=="es"){if(L.indexOf(l)<0)l="en";location.replace(l+"/"+location.pathname.split("/").pop()+location.hash);}}catch(e){}</script>"""
REMEMBER = """<script>document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[hreflang]");if(a)try{localStorage.setItem("jg-pagelang",a.getAttribute("hreflang"))}catch(_){}});</script>"""

def rel(lang, page_lang, file):
    """Link from a page in page_lang to `file` in `lang`."""
    up = "" if page_lang == "es" else "../"
    return up + ("" if lang == "es" else lang + "/") + file

def fill(text, lang):
    up = "" if lang == "es" else "../"
    gh = GHUB.get(lang, "en")
    rep = {
        "{APP}": up + "./" if up else "./", "{ABOUT}": FILES["about"], "{PRIV}": FILES["priv"], "{TERMS}": FILES["terms"],
        "{ES}": up + "{FILE}",
        "{GPRIV}": "https://policies.google.com/privacy?hl=" + GHL[lang],
        "{GTERMS}": "https://policies.google.com/terms?hl=" + GHL[lang],
        "{GHPRIV}": "https://docs.github.com/" + gh + "/site-policy/privacy-policies/github-general-privacy-statement",
        "{UDP}": "https://developers.google.com/terms/api-services-user-data-policy",
        "{PERM}": "https://myaccount.google.com/permissions",
        "{MAIL}": "contact@jinglera.com",
        "{LAME}": "https://github.com/zhuker/lamejs",
        "{LGPL}": "https://www.gnu.org/licenses/lgpl-3.0.html",
    }
    for k, v in rep.items():
        text = text.replace(k, v)
    return text

def page(lang, key, title, body, desc="", wide=False):
    c = C[lang]
    up = "" if lang == "es" else "../"
    file = FILES[key]
    alts = "".join('<link rel="alternate" hreflang="%s" href="%s">' % (l, SITE + ("" if l == "es" else l + "/") + file) for l in LANGS)
    alts += '<link rel="alternate" hreflang="x-default" href="%s">' % (SITE + file)
    langs = "".join('<a href="%s" hreflang="%s" lang="%s"%s>%s</a>' % (rel(l, lang, file), l, l, ' aria-current="page"' if l == lang else "", NAMES[l]) for l in LANGS)
    top = ('<div class="top">' + ('<span></span>' if key == "about" else '<a class="home" href="%s"><img src="%sassets/logo-120.png" alt="">Jinglera</a>') +
           '<nav class="langs" aria-label="%s">%s</nav></div>')
    top = top % ((c["lang_label"], langs) if key == "about" else (FILES["about"], up, c["lang_label"], langs))
    body = body.replace("{FILE}", file)
    return ('<!doctype html>\n<html lang="%s">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n'
            '<title>%s</title>\n%s'
            '<link rel="icon" type="image/svg+xml" href="%sassets/logo.svg">\n<link rel="icon" type="image/png" href="%sassets/logo-120.png">\n'
            '<link rel="apple-touch-icon" href="%sassets/logo-180.png">\n<meta name="theme-color" content="#e8590c">\n%s\n'
            '<style>\n%s\n</style>\n%s\n</head>\n<body>\n<main%s>\n%s\n%s\n</main>\n%s\n</body>\n</html>\n') % (
        lang, html.escape(title),
        ('<meta name="description" content="%s">\n' % html.escape(desc)) if desc else "",
        up, up, up, alts, CSS, REDIRECT if lang == "es" else "", ' class="wide"' if wide else "", top, body, REMEMBER)

def legal_head(lang, key, title):
    c = C[lang]
    links = ['<a href="%s">%s</a>' % (("" if lang == "es" else "../") + "./", c["nav_open"]),
             '<a href="%s">%s</a>' % (FILES["about"], c["nav_about"]),
             '<a href="%s">%s</a>' % (FILES["terms"] if key == "priv" else FILES["priv"], c["nav_terms"] if key == "priv" else c["nav_priv"])]
    note = '<p class="note">%s</p>' % fill(c["note"], lang) if c["note"] else ""
    return ('<header><img src="%sassets/logo-120.png" alt=""><h1>Jinglera · %s</h1></header>\n<p class="meta">%s</p>\n<nav class="links">%s</nav>\n%s') % (
        "" if lang == "es" else "../", title, c["updated"], " · ".join(links), note)

def about(lang):
    c = C[lang]; up = "" if lang == "es" else "../"; f = lambda t: fill(t, lang)
    cards = "".join('<div class="card"><b>%s</b><span>%s</span></div>' % (b, s) for b, s in c["a_cards"])
    steps = "".join("<li>%s</li>" % f(x) for x in c["a_start"])
    body = ('<section><div class="brand"><img src="{up}assets/logo-120.png" alt="{logo}"><b>Jinglera</b></div>'
            '<h1>{h1}</h1><p class="lead">{lead}</p><a class="cta" href="{app}">{cta}</a><div class="sub">{sub}</div></section>\n'
            '<div class="shots"><img src="{up}assets/captura.png" width="1280" height="760" alt="{s1}">'
            '<img class="phone" src="{up}assets/captura-movil.png" width="412" height="860" alt="{s2}"></div>\n'
            '<h2>{what}</h2><div class="grid">{cards}</div>\n<h2>{dh}</h2><p>{data}</p>\n<h2>{sh}</h2><ol>{steps}</ol>\n'
            '<h2>{suph}</h2><p>{supp}</p><a class="cta" href="https://ko-fi.com/jinglera" rel="noopener">{supb}</a>\n'
            '<footer><span>Jinglera</span><a href="{app}">{open}</a><a href="{priv}">{np}</a><a href="{terms}">{nt}</a><a href="mailto:contact@jinglera.com">{nc}</a><a href="https://ko-fi.com/jinglera" rel="noopener">Ko-fi ♥</a><span>© 2026 Juan Pablo Jiménez Carranza</span></footer>').format(
        suph=SUPPORT[lang][0], supp=SUPPORT[lang][1], supb=SUPPORT[lang][2],
        up=up, logo=c["a_logo"], h1=c["a_h1"], lead=c["a_lead"], app=up + "./" if up else "./", cta=c["a_cta"], sub=c["a_sub"],
        s1=html.escape(c["a_shot1"]), s2=html.escape(c["a_shot2"]), what=c["a_what"], cards=cards, dh=c["a_data_h"], data=f(c["a_data"]),
        sh=c["a_start_h"], steps=steps, open=c["nav_open"], priv=FILES["priv"], np=c["nav_priv"], terms=FILES["terms"], nt=c["nav_terms"], nc=c["nav_contact"])
    return page(lang, "about", c["a_title"], body, c["a_desc"], wide=True)

def privacy(lang):
    c = C[lang]; f = lambda t: fill(t, lang)
    ul = lambda items: "<ul>%s</ul>" % "".join("<li>%s</li>" % f(x) for x in items)
    body = legal_head(lang, "priv", c["p_title"]) + (
        '<div class="box"><h2>%s</h2><p>%s %s</p></div>\n' % (c["p_sum_h"], f(c["p_sum"]), SUM_NOTE[lang]) +
        "<h2>%s</h2>%s\n" % (c["p1_h"], ul(c["p1"])) +
        "<h2>%s</h2><p>%s</p><p>%s</p>\n<h3>%s</h3><p>%s</p>\n" % (c["p2_h"], f(c["p2"]), f(EXTRA[lang]["offline"]), c["pc_h"], f(c["pc"])) +
        "<h2>%s</h2><p>%s</p>\n" % (c["p3_h"], f(c["p3"])) +
        "<h2>%s</h2>%s\n" % (c["p4_h"], ul(c["p4"] + [EXTRA[lang]["g_only"], EXTRA[lang]["kofi"]])) +
        "<h2>%s</h2><p>%s</p>\n" % (c["p5_h"], f(c["p5"])) +
        "<h2>%s</h2>%s\n<h3>%s</h3><p>%s</p>\n" % (c["p6_h"], ul(c["p6"]), EXTRA[lang]["rights_h"], f(EXTRA[lang]["rights"])) +
        "".join("<h2>%s</h2><p>%s</p>\n" % (c[k + "_h"], f(c[k])) for k in ("p7", "p8", "p9")))
    body += '<p class="meta" style="margin-top:32px">© 2026 Juan Pablo Jiménez Carranza</p>\n'
    return page(lang, "priv", "Jinglera · " + c["p_title"], body)

def terms(lang):
    c = C[lang]
    items = list(c["t"]); items.insert(6, (EXTRA[lang]["don_h"], EXTRA[lang]["don"]))
    if lang in IP: items.insert(8, IP[lang])
    if lang in LIC: items[2:2] = LIC[lang]   # personal (free) and professional (paid) use, after «2. El servicio»
    items = [("%d. %s" % (i + 1, re.sub(r"^\d+\.\s*", "", h)), t) for i, (h, t) in enumerate(items)]   # renumber
    body = legal_head(lang, "terms", c["t_title"]) + "".join("<h2>%s</h2><p>%s</p>\n" % (h, fill(t, lang)) for h, t in items)
    body += '<p class="meta" style="margin-top:32px">© 2026 Juan Pablo Jiménez Carranza</p>\n'
    return page(lang, "terms", "Jinglera · " + c["t_title"], body)

for lang in LANGS:
    d = ROOT if lang == "es" else os.path.join(ROOT, lang)
    os.makedirs(d, exist_ok=True)
    for key, fn in (("about", about), ("priv", privacy), ("terms", terms)):
        open(os.path.join(d, FILES[key]), "w", encoding="utf-8").write(fn(lang))
print("pages:", len(LANGS), "languages ×", len(FILES))
