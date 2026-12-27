"""Writes app/index.html and app/demo/index.html from one template, so they can't drift apart.  python3 tools/build.py
Raise V after any change to the app, so browsers don't mix old and new files."""
import os,re
V=42
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
LOGO=re.search(r"const LOGO='(.*?)'",open("irons.js").read()).group(1)
ICON=dict(data='<path d="M4 4v16h16M8 15l3.500-5 3 3L19 6"/>',home='<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',team='<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.7-4 3-5.500 6.500-5.500s5.800 1.500 6.500 5.500M16 4.800a3.500 3.500 0 010 6.400M18 14.800c2 .7 3.200 2.300 3.600 5.200"/>',cmp='<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>',study='<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14"/>',me='<circle cx="12" cy="8" r="4.500"/><path d="M4 21c1-5 4-6.500 8-6.500s7 1.500 8 6.500"/>')
NAMES=dict(home="Home",study="Study",data="Data",cmp="Race",team="Team",me="Me")
def page(demo):
    nav="".join(f'<button data-v="{k}"><svg viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>{NAMES[k]}</button>' for k in NAMES)
    return f'''<!doctype html>
<html lang="en"{' class="lock"' if demo else ''}><head><meta charset="utf-8">{'<base href="../">' if demo else ''}
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Fierro Vector{' demo' if demo else ''}</title>
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#1f35c9"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="Fierro Vector">
{'' if demo else '<link rel="manifest" href="manifest.webmanifest">'}<link rel="icon" href="../icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icon-192.png">
{'<style>.lock body{visibility:hidden}</style><script src="../gate.js?v='+str(V)+'"></script>' if demo else ''}<script src="../theme.js?v={V}"></script>
<link rel="stylesheet" href="app.css?v={V}">{f'<link rel="stylesheet" href="demo/tour.css?v={V}">' if demo else ''}</head><body>
<header><h1>{LOGO}Fierro Vector</h1><span id="sync" role="status"></span></header>
<section id="live" hidden aria-label="Live laps"></section>
<main id="m"></main>
<nav id="nav" hidden aria-label="Main">{nav}</nav><div id="toast" role="status"></div>
{'<section id="tour" aria-label="Guide"><button class="x" id="hide">Hide</button><h3 id="tt"></h3><p id="tx"></p><div class="row"><button id="bk">Back</button><button class="p" id="fw">Next</button><span class="sm" id="tn"></span></div></section><button id="open" hidden>Show guide</button>'+chr(10) if demo else ''}<script src="../irons.js?v={V}"></script>{f'<script src="demo/demo.js?v={V}"></script>' if demo else ''}<script src="times.js?v={V}"></script><script src="app.js?v={V}"></script><script src="setups.js?v={V}"></script><script src="spaces.js?v={V}"></script><script src="privacy.js?v={V}"></script>{f'<script src="demo/tour.js?v={V}"></script>' if demo else ''}
</body></html>
'''
open("app/index.html","w").write(page(False));open("app/demo/index.html","w").write(page(True))
sw=open("app/sw.js").read()
sw=re.sub(r'const C="fierro-\d+",F=\[.*?\];',f'const C="fierro-{V}",F=["./","app.css?v={V}","app.js?v={V}","times.js?v={V}","setups.js?v={V}","spaces.js?v={V}","privacy.js?v={V}","../irons.js?v={V}","../theme.js?v={V}","manifest.webmanifest","icon-192.png","../fonts/archivo.woff2"];',sw,flags=re.S)
open("app/sw.js","w").write(sw)
js=open("app/app.js").read();open("app/app.js","w").write(re.sub(r'const VERSION="V\d+"',f'const VERSION="V{V}"',js,count=1))
