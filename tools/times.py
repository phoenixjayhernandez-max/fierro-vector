"""Writes app/times.js, the LMU target times, from Ohne Speed's lap time sheet.  python3 tools/times.py sheet.csv
sheet.csv is the sheet's Laptimes tab saved as CSV. Only the ~100% race pace is kept; the other columns are 1% steps of it.
Afterwards raise V in tools/build.py and run that."""
import csv,json,os,re,sys
CLS=["LMGT3","LMH","LMP2elms","LMP2wec","LMP3","GTE","NASCAR"]
sec=lambda s:round(int(s.split(":")[0])*60+float(s.split(":")[1]),2)
out={};when=""
for r in csv.reader(open(sys.argv[1],encoding="utf-8")):
    m=re.search(r"Last updated: (\d{4})\.(\d\d)\.(\d\d)"," ".join(r))
    if m:when="-".join(m.groups())
    if len(r)<5:continue
    c=next((c for c in CLS if r[0]==r[1]+c),None)
    if c and re.fullmatch(r"\d:\d\d\.\d\d",r[4]):out.setdefault(r[1],{})[c]=[sec(r[4]),"" if r[2]=="N/A" else r[2]]
assert when and len(out)>30,"This doesn't look like the Laptimes tab."
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","app","times.js")
open(p,"w").write("// LMU race pace by track and class, in seconds, with the game version it's from. From Ohne Speed's lap time sheet, youtube.com/@ohne_speed\nwindow.FV_TIMES="+json.dumps({"when":when,"t":out},separators=(",",":"))+";\n")
print(len(out),"layouts,",sum(map(len,out.values())),"times, updated",when)
