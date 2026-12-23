"""Turn the download on.   python3 tools/release.py Fierro-Vector.zip
Puts the app in the installer, makes that public, shows every Download button and lets search engines list the site.
Make the zip on Phoenix's PC first:  python app.py --public-zip Fierro-Vector.zip"""
import os, re, struct, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1]
with zipfile.ZipFile(src) as z:
    names = z.namelist()
    bad = [n for n in names if "/data/" in n or "/starter/" in n or n.endswith(("team.json", "publisher.json", "config.json", ".pwlap", ".pwtrack", "private_engineers.py"))]
    if bad: sys.exit("Stop: this zip has private files in it: " + ", ".join(bad))
    for need in ("START.bat", "START-OVERLAY.bat", "app.py", "READ ME FIRST.txt"):
        if "Fierro Vector/" + need not in names: sys.exit("Stop: %s is missing." % need)
    if z.getinfo("Fierro Vector/START-OVERLAY.bat").file_size < 20: sys.exit("Stop: START-OVERLAY.bat is empty. Make the zip on Phoenix's PC.")
os.makedirs(ROOT + "/download", exist_ok=True)
app = open(src, "rb").read()
base = open(ROOT + "/setup/base.exe", "rb").read()
open(ROOT + "/download/Fierro-Vector-Setup.exe", "wb").write(base + app + struct.pack("<Q8s", len(app), b"FVPAYLD1"))
p = ROOT + "/index.html"
s = open(p, encoding="utf-8").read().replace('data-released="no"', 'data-released="yes"')
s = re.sub(r'<!-- Private testing:.*?-->\n<meta name="robots" content="noindex">\n', "", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s)
g = ROOT + "/gate.js"
t = open(g, encoding="utf-8").read().replace("OPEN=false", "OPEN=true")
open(g, "w", encoding="utf-8").write(t)      # the front page and demo open to everyone
print("Released. Check the page, then push.")
