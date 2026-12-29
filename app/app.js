"use strict";
// Fierro Vector on the phone. Shows one driver what to work on, from the laps and practice summary their PC uploads.
// Friends who share the same space show up in Team.
const API="https://ktoacsbiefncbytfxdde.supabase.co/rest/v1/rpc/",KEY="sb_publishable_hW2_xFZ_prAl5tzpxHLrPA_G0r7ajvy";
const VERSION="V44";
const $=q=>document.querySelector(q),M=$("#m");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// The demo (demo/) keeps everything in memory, so it can never touch a real sign-in on the same phone.
const DEMO=window.FV_DEMO,mem=DEMO?{...DEMO.start}:{};const ls=DEMO?{get:k=>mem[k]??null,set(k,v){mem[k]=v},del(k){delete mem[k]}}:{get(k){try{return localStorage.getItem("fv-"+k)}catch(e){return mem[k]??null}},set(k,v){mem[k]=v;try{localStorage.setItem("fv-"+k,v)}catch(e){}},del(k){delete mem[k];try{localStorage.removeItem("fv-"+k)}catch(e){}}};
const str0=v=>typeof v==="string"?v.trim().slice(0,30):"";
const J=(s,d)=>{try{return JSON.parse(s)??d}catch(e){return d}};
let code=ls.get("code"),laps=J(ls.get("laps"),[]),people=J(ls.get("people"),{}),me=ls.get("me")||"",pin=ls.get("pin")||"",prof="",editing=false,want="",view="home",sel={track:"",a:"",b:"",s:""},pickC=null,zi=0,q=null,round=null,run=0,typed="";
let seen=J(ls.get("seen"),null);
// With an account, this phone's sign-in token stands in for both the team code and the PIN. Until the owner lets you in, the token opens nothing.
let acct=ls.get("acct")||"",accts=J(ls.get("accts"),[]),waiting=ls.get("wait")||"",info=null,screen="",making=false,recov="",note="",late="";
const signed=()=>pin.startsWith("fvs_");
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true,iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const readHash=()=>{if(DEMO||!location.hash.startsWith("#code="))return{};const o={};for(const p of location.hash.slice(1).split("&")){const i=p.indexOf("=");try{o[p.slice(0,i)]=decodeURIComponent(p.slice(i+1)).trim()}catch(e){}}return o};
const linkOf=(c,d)=>"#code="+encodeURIComponent(c)+(d?"&me="+encodeURIComponent(d):"");
// An iPhone gives a Home Screen app its own empty storage. Leaving the code in the address (and dropping the
// manifest, whose start page would replace it) lets the Home Screen copy open already connected.
function holdCode(){if(DEMO)return;if(iOS&&!standalone&&!signed()){document.querySelector("link[rel=manifest]")?.remove();if(code)history.replaceState(null,"",linkOf(code,me||as))}else if(location.hash&&location.hash.startsWith("#code="))history.replaceState(null,"",location.pathname)}
// Your PC's code carries your driver name, so a phone that scans it only has to choose a PIN.
let as=str0(ls.get("as")),synced=false;
{const h=readHash(),c=h.code;if(c&&signed())late="You're already signed in";else{if(c&&h.me){as=str0(h.me);ls.set("as",as)}if(c&&c!==code){if(code){laps=[];people={};me="";for(const k of["laps","people","me","seen","dirty","pin","setups"])ls.del(k);pin="";seen=null}code=c;ls.set("code",c)}}}
let installEvt=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;if(view==="me"&&code&&me)draw()});
const COLORS=["#b98aff","#62b0ff","#ff7a70","#4fd18b","#f3c94f","#ff9ad5","#5fd9d4","#ff9f55"];
const inkOf=c=>`var(--p${Math.max(0,COLORS.indexOf(c))})`;
// a picture can't read the page's colors, so it gets the light ones written in
const LIGHT={"ink": "#10162b", "tag": "#ffffff", "bone": "#f4f6f9", "p0": "#5426b0", "p1": "#0f4aa8", "p2": "#a81c0d", "p3": "#075c31", "p4": "#6b4300", "p5": "#a01062", "p6": "#00595f", "p7": "#10162b"},flat=s=>s.replace(/var\(--(\w+)\)/g,(_,k)=>LIGHT[k]);
const nm=d=>people[d]?.name||d,col=d=>inkOf(tone(d)),brandOf=(d,w)=>iron(nm(d),people[d]?.iron??irony(d),col(d),w),tone=d=>{
  if(COLORS.includes(people[d]?.color))return people[d].color; // else the next color nobody picked
  const taken=Object.values(people).map(p=>p.color),free=COLORS.filter(c=>!taken.includes(c)),left=[...new Set(laps.map(l=>l.driver).concat(Object.keys(people),d))].filter(x=>!COLORS.includes(people[x]?.color)).sort();
  const f=free.length?free:COLORS;return f[left.indexOf(d)%f.length]};
const mine=()=>people[me]||{};
const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
function clean(d){d=d&&typeof d==="object"?d:{};const o={name:str(d.name,30),color:str(d.color,9),car:str(d.car,40),wheel:str(d.wheel,40),focus:str(d.focus,200),num:/^\d{1,3}$/.test(d.num)?d.num:"",iron:Number.isInteger(d.iron)&&d.iron>=0&&d.iron<8?d.iron:undefined,photo:typeof d.photo==="string"&&d.photo.length<40000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(d.photo)?d.photo:"",goals:{},notes:{},quiz:{},plan:{}};
  for(const[k,v]of Object.entries(d.plan||{}).slice(0,60))if(v&&typeof v==="object"&&typeof v.n==="string"&&[v.d,v.from,v.at].every(Number.isFinite))o.plan[k]={n:v.n.slice(0,40),d:v.d,from:v.from,at:v.at};
  for(const[k,v]of Object.entries(d.quiz||{}).slice(0,60))if(Number.isInteger(v)&&v>=0&&v<=10)o.quiz[k]=v;
  for(const[k,v]of Object.entries(d.goals||{}).slice(0,60))if(typeof v==="number"&&isFinite(v))o.goals[k]=v;for(const[k,v]of Object.entries(d.notes||{}).slice(0,60))if(typeof v==="string")o.notes[k]=v.slice(0,500);return o}
async function saveMe(ch){people[me]=clean({...mine(),...ch});ls.set("people",JSON.stringify(people));ls.set("dirty","1");return pushMe()}
// true = saved online, false = couldn't reach the server, "pin" = this phone's PIN no longer fits the account
async function pushMe(){if(!me||ls.get("dirty")!=="1")return true;const b=JSON.stringify(mine());try{const r=await rpc("ps_member_save",{p_code:code,p_driver:me,p_pin:pin,p_data:mine()});if(r.status!=="ok")return"pin";if(JSON.stringify(mine())===b)ls.del("dirty");return true}catch(e){return false}}
const savedMsg=r=>r===true?"Saved":r==="pin"?"Saved on this phone only. Sign out and back in to sync it.":"Saved on this phone. It syncs once you have signal.";
const face=(d,z)=>{const p=people[d]||{};return p.photo?`<img class="face" src="${p.photo}" alt="" style="width:${z}px;height:${z}px">`:`<span class="face" style="width:${z}px;height:${z}px">${brandOf(d,z<50?8:6)}</span>`};
async function pullPeople(){try{const r=await rpc("ps_member_list",{p_code:code}),o={};for(const m of r){o[m.driver]=clean(m.data);if(m.keeps?.length)o[m.driver].keeps=m.keeps}accts=r.filter(m=>m.account).map(m=>m.driver);ls.set("accts",JSON.stringify(accts));if(me&&ls.get("dirty")==="1"&&people[me])o[me]=people[me];const ch=JSON.stringify(o)!==JSON.stringify(people);people=o;ls.set("people",JSON.stringify(o));return ch}catch(e){return false}}
let tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),2600)}

const fmt=t=>{const ms=Math.round(t*1000),m=Math.floor(ms/60000);return m+":"+((ms%60000)/1000).toFixed(3).padStart(6,"0")};
const TEAMS=[["Iron Lynx","Mercedes-AMG"],["Garage 59","McLaren"],["The Bend Manthey","Porsche"]];
const car=c=>{const t=TEAMS.find(x=>c.startsWith(x[0]));return t?t[1]+" "+(c.match(/#\d+/)||[""])[0]:c.replace(/:\w+$/,"")};
const brand=c=>car(c).replace(/ #\d+$/,"");
const parseT=v=>{const m=String(v).trim().match(/^(?:(\d{1,2}):)?(\d{1,3}(?:\.\d{1,3})?)$/);if(!m)return null;const t=(+m[1]||0)*60+ +m[2];return t>20&&t<1200&&(!m[1]||+m[2]<60)?t:null};
const shortTrack=t=>t.replace(/ International( Circuit)?$| Speedway$|^Circuit de /g,"");
const mph=k=>Math.round(k*.621371),ft=m=>Math.round(m*3.28084/5)*5;
const ord=n=>n<1?"Neutral":n+(["th","st","nd","rd"][n]||"th");

// Tells the owner page what broke. No name, email or lap goes with it, and each problem is sent once per visit.
const told1=new Set;function oops(where,what){if(DEMO)return;const w=String(what||"unknown").replace(/[^\s@]+@[^\s@]+/g,"(email)").replace(/\b(fvs_)?[0-9a-f]{12,}\b/gi,"(id)").slice(0,160),k=where+w;if(told1.has(k)||told1.size>9||!navigator.onLine)return;told1.add(k);rpc("ps_problem",{p_where:String(where).slice(0,40),p_what:w,p_version:VERSION}).catch(()=>{})}
addEventListener("error",e=>{if(e.message&&(!e.filename||e.filename.startsWith(location.origin)))oops("app",e.message+(e.lineno?" line "+e.lineno:""))});addEventListener("unhandledrejection",e=>{if(!/fetch|network|load failed/i.test(e.reason?.message||""))oops("app",e.reason?.message)});
async function rpc(fn,body){if(DEMO)return DEMO.rpc(fn,body);
  const r=await fetch(API+fn,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
  if(!r.ok){const j=await r.json().catch(()=>({}));if(fn!=="ps_problem"&&!/bad team code|signed out/.test(j.message||""))oops(fn,j.message||"HTTP "+r.status);throw Object.assign(new Error(j.message||"HTTP "+r.status),{bad:/bad team code/.test(j.message||""),gone:/signed out/.test(j.message||"")})}
  return r.json();
}
// Lap traces are kept on the phone so they open with no signal.
const idb=DEMO?Promise.resolve(null):new Promise(res=>{try{const r=indexedDB.open("fierro-vector",1);r.onupgradeneeded=()=>r.result.createObjectStore("laps");r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
const store=async(op,...a)=>{const d=await idb;if(!d)return;return new Promise(res=>{try{const r=d.transaction("laps",op==="get"||op==="getAllKeys"?"readonly":"readwrite").objectStore("laps")[op](...a);r.onsuccess=()=>res(r.result);r.onerror=()=>res()}catch(e){res()}})};
const cache=new Map();
async function raw(l){if(l.locked)throw new Error("locked");const k=l.id+"|"+l.rev;let b=await store("get",k);if(!b){b=await rpc("ps_sync_get",{p_code:code,p_id:l.id});if(!b)throw new Error("gone");await store("put",b,k)}return b}
const lasts={},told={};
// Corner names come from the PC when it knows this track, so T5 is T5 on every screen. Otherwise corners count up.
function names(g,track=sel.track){const C=told[track];if(!C)return{full:g.zones.map((z,j)=>"Corner "+(j+1)),short:g.zones.map((z,j)=>j+1)};
  // each stretch takes the name of the PC's corner that's closest to its slowest point, and no name is used twice
  const o=g.zones.map(()=>null),P=[];g.zones.forEach((z,j)=>{const m=z.i/N*g.L;C.forEach((c,k)=>{const d=Math.abs(c.d-m);if(d<90||m>=c.a&&m<=c.b)P.push([d,j,k])})});
  const used=new Set;P.sort((a,b)=>a[0]-b[0]).forEach(([,j,k])=>{if(!o[j]&&!used.has(k)){o[j]=C[k].n;used.add(k)}});
  const full=o.map((n,j)=>{if(n)return n;let k=j-1;while(k>=0&&!o[k])k--;return k<0?"Before "+(o.find(Boolean)||"the first corner"):"After "+o[k]});
  return{full,short:o.map(n=>n&&/^T\d+[A-Z]?$/i.test(n)?n.slice(1):"")}}
const mineOn=t=>best().find(T=>T.game+"|"+T.track===t)?.d[me];
async function practice(t){const l=mineOn(t);if(!l)return null;const g=await load(l),p=g.meta.practice;if(!p||!Array.isArray(p.corners))return null;told[t]=p.corners;
  if(p.last?.ch?.d?.length>50&&lasts[t]?.of!==l.id+l.rev)lasts[t]={...l,id:"last:"+l.id,of:l.id+l.rev,lap_time:p.last.lap_time,last:1};return p}
async function load(l){if(l.locked)throw new Error("locked");
  if(l.last){const k=l.id+"|"+l.rev;if(!cache.has(k)){const g=await load(laps.find(x=>"last:"+x.id===l.id)),p=g.meta.practice.last;cache.set(k,prep({meta:{...g.meta,practice:null,lap_time:p.lap_time},ch:p.ch}))}return cache.get(k)}
  const k=l.id+"|"+l.rev;if(cache.has(k))return cache.get(k);
  const b=await raw(l),u=Uint8Array.from(atob(b.replace(/\s/g,"")),c=>c.charCodeAt(0));
  const o=JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  const x=prep(o);cache.set(k,x);return x;
}
// Put the lap on an even grid of points so two laps line up by position on track.
const N=1200;
function prep(o){
  const c=o.ch,L=o.meta.track_len||c.d[c.d.length-1],g={L,meta:o.meta,raw:{d:c.d,brk:c.brk},t:[],spd:[],thr:[],brk:[],gear:[],x:[],z:[]};let i=0;const n=c.d.length;
  for(let k=0;k<N;k++){const d=k/N*L;while(i<n-2&&c.d[i+1]<d)i++;
    const f=Math.min(1,Math.max(0,(d-c.d[i])/((c.d[i+1]-c.d[i])||1)));
    for(const m of["t","spd","thr","brk","x","z"])g[m][k]=c[m][i]+(c[m][i+1]-c[m][i])*f;
    if(o.meta.game==="LMU")g.x[k]=-g.x[k]; // LMU's x axis runs the other way, so flip it or the map is mirrored
    g.gear[k]=c.gear[f<.5?i:i+1];for(const m of["rpm","str"])if(c[m])(g[m]??=[])[k]=c[m][i]+(c[m][i+1]-c[m][i])*f;if(c.lat&&c.edge){(g.lat??=[])[k]=c.lat[i]+(c.lat[i+1]-c.lat[i])*f;(g.edge??=[])[k]=c.edge[f<.5?i:i+1]}}
  g.zones=zones(g);return g;
}
// Slow spots: dips in speed of at least 12 km/h. These are numbered by us, not official turn numbers.
function zones(g){
  const s=g.spd.map((_,i)=>{let a=0;for(let j=-3;j<=3;j++)a+=g.spd[(i+j+N)%N];return a/7}),mins=[];
  let hi=s[0],hiI=0,lo=s[0],loI=0,down=true;
  for(let i=1;i<N;i++){if(down){if(s[i]<lo){lo=s[i];loI=i}else if(s[i]>lo+12){if(hi-lo>12)mins.push({i:loI,from:hiI});down=false;hi=s[i];hiI=i}}
    else{if(s[i]>hi){hi=s[i];hiI=i}else if(s[i]<hi-12){down=true;lo=s[i];loI=i}}}
  return mins.map((m,j)=>({i:m.i,from:j?m.from:0,to:j+1<mins.length?mins[j+1].from:N-1}));
}
// The gear held longest around the slowest point, so a half-finished downshift or neutral doesn't count.
function settled(g,m){const w=Math.round(25/g.L*N),c={};for(let i=m-w;i<=m+w;i++){const x=g.gear[(i+N)%N];if(x>0)c[x]=(c[x]||0)+1}return+(Object.entries(c).sort((a,b)=>b[1]-a[1])[0]||[g.gear[m]])[0]}
function facts(g,z){
  const near=Math.max(2,Math.round(25/g.L*N));let mi=z.i;
  for(let i=z.from;i<=z.to;i++)if(g.spd[i]<g.spd[mi])mi=i;
  // Some drivers press more than once. The braking point is the first press that does real work: at least 40% of the biggest one's slowing.
  let st=null,e0=null,last=0;const hits=[];const done=()=>{if(e0===null)return;const d=g.spd[e0]-g.spd[Math.min(N-1,last+1)];if(d>0)hits.push([e0,d]);e0=null};
  for(let i=z.from;i<=Math.min(N-1,mi+near);i++)if(g.brk[i]>.1){if(e0===null)e0=i;last=i}else if(e0!==null&&i-last>near)done();done();
  {const big=Math.max(0,...hits.map(h=>h[1])),h=hits.find(h=>h[1]>=big*.4);if(h)st=h[0]}
  if(st!==null&&st>=mi)st=null;
  let th=null;for(let i=mi;i<=z.to;i++)if(g.thr[i]>.5){th=i;break}
  const M1=g.L/N; // the grid is about 13 ft a step, so take the exact spot from the lap itself
  let at=st===null?null:st*M1;if(st!==null&&g.raw){const{d,brk}=g.raw;for(let i=1;i<d.length&&d[i]<=(st+2)*M1;i++)if(d[i]>=(st-2)*M1&&brk[i]>.1&&brk[i-1]<=.1){at=d[i];break}}
  return{mi,at,min:g.spd[mi],gear:settled(g,mi),brake:st,entry:st===null?null:g.spd[st],dist:st===null?null:Math.max(0,mi*M1-at),thr:th,thrDist:th===null?null:(th-mi)*M1,time:g.t[z.to]-g.t[z.from]};
}

const best=()=>{const o={};for(const l of laps){const T=o[l.game+"|"+l.track]??={track:l.track,game:l.game,d:{}};const c=T.d[l.driver];if(!c||l.lap_time<c.lap_time)T.d[l.driver]=l}
  return Object.values(o).map(T=>({...T,rows:Object.values(T.d).sort((a,b)=>a.lap_time-b.lap_time)}))};
const key=l=>l.game+"|"+l.track,byId=i=>laps.find(l=>l.id===i)||Object.values(lasts).find(l=>l.id===i),open1=()=>laps.filter(l=>!l.locked),onTrack=()=>open1().concat(lasts[sel.track]||[]).filter(l=>key(l)===sel.track).sort((a,b)=>a.lap_time-b.lap_time);
const friends=()=>[...new Set(laps.map(l=>l.driver).concat(Object.keys(people)))].filter(d=>d!==me).sort();
function fix(){ // keep the picks valid: race your last clean lap against your best, or your best against the fastest friend's
  if(!open1().length)return;if(!open1().some(l=>key(l)===sel.track))sel.track=key(laps.filter(l=>l.driver===me).pop()||open1().pop());
  const on=onTrack(),my=mineOn(sel.track),z=lasts[sel.track];
  if(!on.some(l=>l.id===sel.a))sel.a=(z||my||on[0]).id;
  if(!on.some(l=>l.id===sel.s))sel.s=(my||on[0]).id;
  if(!on.some(l=>l.id===sel.f))sel.f=(my||on[0]).id;
  if(!on.some(l=>l.id===sel.b)||sel.b===sel.a)sel.b=(sel.a===z?.id&&my||on.find(l=>l.id!==sel.a&&l.driver!==byId(sel.a).driver)||on.find(l=>l.id!==sel.a)||{id:""}).id;
}
const lapName=l=>`${l.driver===me?l.last?"Your last lap":"Your best":nm(l.driver)}, ${fmt(l.lap_time)}, ${car(l.car)}`;
const pickTrack=()=>`<div><select id="st" aria-label="Track">${best().filter(T=>T.rows.some(l=>!l.locked)).map(T=>{const k=T.game+"|"+T.track;return`<option value="${esc(k)}"${k===sel.track?" selected":""}>${esc(shortTrack(T.track))}</option>`}).join("")}</select></div>`;
const pickLap=(id,lab,w,brief)=>`<div><label for="${id}">${lab}</label><select id="${id}" data-w="${w}">${onTrack().map(l=>`<option value="${esc(l.id)}"${l.id===sel[w]?" selected":""}>${esc(brief?`${l.driver===me?l.last?"Last":"Best":nm(l.driver)} ${fmt(l.lap_time)}`:lapName(l))}</option>`).join("")}</select></div>`;

function mapSVG(g,o={}){
  const x0=Math.min(...g.x),x1=Math.max(...g.x),z0=Math.min(...g.z),z1=Math.max(...g.z),turn=(z1-z0)>(x1-x0)*1.1,E=o.pad??44;
  const W=turn?z1-z0:x1-x0,H=turn?x1-x0:z1-z0,k=Math.min(600/W,400/H),at=(g,i)=>{const a=g.x[i]-x0,b=g.z[i]-z0;return turn?[b*k+E,(H-a)*k+E]:[a*k+E,b*k+E]},P=i=>at(g,i);
  const pts=(a,b,st=4)=>{let d="";for(let i=a;i<=b;i+=st){const p=P(i%N);d+=(d?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)}return d},line=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  let s=line(pts(0,N-(g.open?1:0))+(g.open?"":"Z"),"var(--ink)",o.w||(o.focus?5:8));
  if(o.col){let run=null,c0="";for(let i=0;i<=N;i+=4){const c=i<N?o.col(i):"";if(c!==c0){if(run!==null&&c0)s+=line(pts(run,i),c0,o.thin?6:8);run=i;c0=c}}}
  if(o.focus)s+=line(pts(o.focus.from,o.focus.to),"var(--ink)",13)+line(pts(o.focus.from,o.focus.to),"var(--btn)",6);
  const q=P(0),v=P(6),n=Math.hypot(v[0]-q[0],v[1]-q[1])||1,nx=-(v[1]-q[1])/n*13,ny=(v[0]-q[0])/n*13;if(!o.bare&&!g.open)s+=`<path d="M${q[0]-nx} ${q[1]-ny}L${q[0]+nx} ${q[1]+ny}" stroke="var(--ink)" stroke-width="3"/>`;
  (o.zones||[]).forEach((z,j)=>{if(o.only!=null&&o.only!==j||!o.irons&&o.names&&o.names[j]==="")return;const p=P(z.i);
    s+=o.irons?`<g class="cn" role="button" tabindex="0" data-c="${j}" aria-pressed="${j===pickC}" style="color:${col(o.irons[j])}" aria-label="${esc(o.names?o.names[j]:"Corner "+(j+1))}, ${esc(nm(o.irons[j]))}" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})${o.zones.length>11?" scale(.64)":""}"><circle class="halo" r="31"/><circle class="ring" r="24" fill="${col(o.irons[j])}"/><g transform="translate(-15.5 -15.5) scale(.31)">${iron(nm(o.irons[j]),people[o.irons[j]]?.iron??irony(o.irons[j]),"var(--bone)",8).replace("<svg",'<svg width="100" height="100"')}</g></g>`
    :`<circle cx="${p[0]}" cy="${p[1]}" r="15" fill="var(--ink)"/><text x="${p[0]}" y="${p[1]+6}" text-anchor="middle" font-size="17" fill="var(--tag)">${o.names?o.names[j]:j+1}</text>`});
  if(!o.bare)s+=`<g id="dot2" visibility="hidden"><circle r="13" fill="var(--tag)" stroke="${o.c2||"var(--ink)"}" stroke-width="6"/></g><g id="dot" visibility="hidden"><circle r="14" fill="${o.c1||"var(--ink)"}" stroke="var(--bone)" stroke-width="4"/></g>`;
  mapSVG.P=P;mapSVG.at=at;return`${o.bare?"":'<div class="map">'}<svg viewBox="0 0 ${(W*k+E*2).toFixed(0)} ${(H*k+E*2).toFixed(0)}" ${o.irons?'aria-label="Track map with the driver who holds each corner"':'role="img" aria-label="Track map"'}>${s}</svg>${o.bare?"":"</div>"}`;
}
function chart(title,series,h,unit){
  let lo=Math.min(...series.flatMap(s=>s.v)),hi=Math.max(...series.flatMap(s=>s.v));if(unit==="s"){lo=Math.min(lo,0);hi=Math.max(hi,0)}const Y=v=>6+(h-12)*(1-(v-lo)/((hi-lo)||1));
  const lab=v=>unit==="s"?(v>0?"+":"")+v.toFixed(2):Math.round(v);
  return`<div class="row sm mu"><span>${title}</span><span class="num">${lab(lo)} to ${lab(hi)}${unit==="s"?" s":unit}</span></div><svg class="ch" viewBox="0 0 600 ${h}" preserveAspectRatio="none" style="height:${h*.66}px;margin-bottom:16px" role="img" aria-label="${title}">${unit==="s"?`<line x1="0" x2="600" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--edge)" stroke-dasharray="5 5"/>`:""}${series.map(s=>`<path d="${s.v.filter((_,i)=>i%2===0).map((v,i)=>(i?"L":"M")+(i/N*1200).toFixed(1)+" "+Y(v).toFixed(1)).join("")}" fill="none" stroke="${s.c}" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`).join("")}<line class="cur" y1="0" y2="${h}" x1="-9" x2="-9" stroke="var(--ink)" vector-effect="non-scaling-stroke"/></svg>`;
}
function scrub(say,on){stopRace();const r=$("#sc");if(!r)return;scrub.on=on;const go=()=>{const i=+r.value,p=mapSVG.P(i),d=$("#dot");d.setAttribute("transform",`translate(${p[0]} ${p[1]})`);d.setAttribute("visibility","visible");scrub.on?.(i);document.querySelectorAll(".cur").forEach(c=>{c.setAttribute("x1",i/N*600);c.setAttribute("x2",i/N*600)});$("#rd").textContent=say(i)};r.oninput=go;go();document.querySelectorAll("svg.ch").forEach(c=>{const mv=e=>{const b=c.getBoundingClientRect();r.value=Math.max(0,Math.min(N-1,Math.round((e.clientX-b.left)/b.width*N)));go()};c.onpointerdown=e=>{mv(e);c.onpointermove=mv};c.onpointerup=c.onpointercancel=()=>{c.onpointermove=null}})}

async function draw(){
  const id=++run;stopRace();$("#nav").hidden=!code||!me||!!want||!!recov||making||!!waiting;document.querySelectorAll("nav button").forEach(b=>b.dataset.v===(view==="owner"||view==="priv"?"me":view==="set"?su.from:view==="own"||view==="radio"?"team":view)?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  if(recov)return showRecovery();
  if(!code)return screen==="forgot"?askForgot():screen==="new"?askNew(""):askCode();
  if(waiting)return waitView();
  if(want)return accts.includes(want)?screen==="forgot"?askForgot():askCode():askPin();
  if(making&&me)return askNew(me,true);
  if(!me&&as&&!synced){M.innerHTML=`<h2>Connecting</h2><div class="sk" style="height:120px"></div>`;return}
  if(!me&&as){if(people[as]){want=as;return draw()}return askNew(as)}
  if(!me)return askWho();
  if(view==="me")return meView();
  if(view==="team")return team();
  if(view==="radio")return radioView();
  if(view==="set")return setupsView();
  if(view==="owner")return ownerView();
  if(view==="priv")return privacyView();
  if(!laps.length)return firstLap();
  if(view==="home")return home(id);
  if(!open1().length)return firstLap();
  try{await practice(sel.track||key(laps.filter(l=>l.driver===me).pop()||open1()[0]))}catch(e){}if(id!==run)return;
  fix();
  if(view==="own"){M.innerHTML=`<div class="field">${pickTrack()}<div class="sk" style="height:300px;margin-top:14px"></div></div>`;try{const o=await holders(sel.track);if(id===run)ownView(o)}catch(e){if(id===run)noLoad()}return}
  M.innerHTML=`<div class="field"><div class="sk" style="height:52px"></div><div class="sk" style="height:300px;margin-top:14px"></div></div>`;
  try{const a=await load(byId(view==="study"?sel.s:view==="data"?sel.f:sel.a)),b=view==="cmp"&&sel.b?await load(byId(sel.b)):null;if(id!==run)return;
    view==="data"?dataView(a):view==="cmp"?cmpView(a,b):studyView(a)}
  catch(e){console.error(e);if(!(e instanceof TypeError&&/fetch|load failed/i.test(e.message)))oops("open "+view,e.message);if(id===run)noLoad()}
}
function noLoad(){M.innerHTML=`<div class="field">${pickTrack()}</div><h2>This lap didn't load</h2><p class="mu">${navigator.onLine?"Try again in a moment.":"You're offline and this lap isn't saved on your phone yet."}</p><button id="again">Try again</button>`;bind();$("#again").onclick=draw}
const pwBox=(id,lab,ac,min)=>`<label for="${id}">${lab}</label><span class="pw"><input id="${id}" type="password" required maxlength="72"${min?` minlength="${min}"`:""} autocomplete="${ac}" autocapitalize="off" spellcheck="false"><button type="button" class="eye" data-eye="${id}" aria-pressed="false" aria-label="Show password">Show</button></span>`;
const mailBox=(id,v="")=>`<label for="${id}">Email</label><input id="${id}" name="email" type="email" inputmode="email" required maxlength="254" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(v)}">`;
function bindEyes(){document.querySelectorAll("[data-eye]").forEach(b=>b.onclick=()=>{const i=$("#"+b.dataset.eye),on=i.type==="password";i.type=on?"text":"password";b.textContent=on?"Hide":"Show";b.setAttribute("aria-pressed",on);b.setAttribute("aria-label",on?"Hide password":"Show password")})}
const NONET="Unable to connect. Check your signal and try again.";
const SAY={wrong:"That email and password don't match. Try again.",locked:"Too many tries. Wait 15 minutes, then try again.",taken:"That email already has an account. Sign in with it instead.",short:"Use at least 8 characters.",long:"Use 72 characters or fewer.",easy:"That password is too easy to guess. Try another one.","bad name":"Enter the name you use on your PC, up to 30 characters.","bad email":"Check your email address and try again.","not open":"Sign-ups open once Phoenix sets up his own account. If that's you, open fierrovector.com/app in Safari, where you're already signed in.",full:"Too many people are waiting right now. Try again later.",closed:"This account was closed. If you think that's a mistake, message whoever invited you.",owner:"You let people in, so your account can't be deleted from here.",account:"This driver already has an account. Sign in with it instead."};
const device=()=>(/iPhone/.test(navigator.userAgent)?"iPhone":/iPad/.test(navigator.userAgent)||iOS?"iPad":/Android/.test(navigator.userAgent)?"Android":/Windows/.test(navigator.userAgent)?"Windows PC":/Mac/.test(navigator.userAgent)?"Mac":"Browser")+(standalone?", Home Screen":"");
// One button, one request at a time. The message shows under the form.
function onForm(id,err,fn){$(id).onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("button.p,button.go2"),t=b.textContent,E=$(err);if(b.disabled)return;b.disabled=true;b.textContent="One moment";E.textContent="";let m;try{m=await fn()}catch(x){m=x.bad?"That link stopped working. Get a new one and try again.":x.gone?"You were signed out. Sign in again.":NONET}if(b.isConnected){b.disabled=false;b.textContent=t}if(m&&E.isConnected)E.textContent=m}}
const KEYS=["code","laps","me","people","seen","dirty","pin","as","acct","accts","wait","setups"];
async function forget(){for(const k of KEYS)ls.del(k);code=null;me=pin=as=want=acct=recov=screen=note=waiting="";info=null;dot();making=false;laps=[];people={};accts=[];seen=null;live=null;lasts0();cache.clear();suClear();view="home";$("#sync").textContent="";history.replaceState(null,"",location.pathname);await store("clear")}
const lasts0=()=>{for(const k in lasts)delete lasts[k]};
async function adopt(r){ // this phone is now signed in to an account
  if(me!==r.driver&&(me||code)){laps=[];people={};seen=null;for(const k of["laps","people","seen","dirty","setups"])ls.del(k);suClear()}
  code=pin=r.token;acct=r.email;recov=r.recovery||"";screen=note="";making=false;ls.set("code",code);ls.set("pin",pin);ls.set("acct",acct);as="";ls.del("as");
  waiting=r.driver?"":r.name;if(waiting){ls.set("wait",waiting);me="";ls.del("me");history.replaceState(null,"",location.pathname);draw();scrollTo(0,0);return}ls.del("wait");
  for(let n=0;busy&&n<50;n++)await new Promise(z=>setTimeout(z,100));await sync(true);enter(r.driver);if(!recov)goNext()}
// The download page sends people here to sign in, then they go back to it.
function goNext(){try{if(sessionStorage.getItem("fv-next")!=="get")return;sessionStorage.removeItem("fv-next");location.href="../get/"}catch(e){}}
function askCode(){
  const d=want;
  M.innerHTML=`<div class="field hi">${LOGO}<h2>${d?`Welcome back, ${esc(nm(d))}`:"Sign in"}</h2>${d?`<p>You have an account now. Sign in with it.</p>`:ls.get("tester")?`<p>See which corners cost you the most, learn how to fix them, and check that you're getting faster.</p>`:`<p>Fierro Vector is in private testing.</p>`}</div>
  ${note||draw.err?`<p class="bad" role="alert">${esc(note||draw.err)}</p>`:""}
  <form id="sf">${mailBox("su",acct)}${pwBox("sp","Password","current-password")}<p id="se" class="sm bad" role="alert"></p><button class="p wide">Sign in</button></form><button class="tx" id="fg">Forgot your password?</button>
  ${d?`<button class="wide" id="nb">I'm not ${esc(nm(d))}</button>`:`<div class="sect"><h3>New here?</h3><p class="mu">Make an account with your email. Phoenix lets you in while we're testing.</p><button class="wide" id="nn">Create account</button></div>
  <p class="or">Just looking?</p><a class="btn wide mid" href="demo/">Try the demo</a>`}`;
  bindEyes();$("#fg").onclick=()=>{typedUser=$("#su").value.trim();screen="forgot";draw();scrollTo(0,0)};if($("#nn"))$("#nn").onclick=()=>{typedUser=$("#su").value.trim();note=draw.err="";screen="new";draw();scrollTo(0,0)};if($("#nb"))$("#nb").onclick=async()=>{await forget();draw()};
  onForm("#sf","#se",async()=>{const r=await rpc("ps_account_login",{p_email:$("#su").value,p_password:$("#sp").value,p_device:device()});if(r.status!=="ok"){$("#sp").select();return SAY[r.status]}draw.err="";await adopt(r)});
}
let typedUser="";
function askForgot(){
  M.innerHTML=`<h2>Reset your password</h2><p class="mu">Use the recovery code you saved when you made your account. This signs you out on your other phones.</p><form id="ff">${mailBox("fu",typedUser||acct)}<label for="fr">Recovery code</label><input id="fr" required autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX">${pwBox("fp","New password, 8 characters or more","new-password",8)}<p id="fe" class="sm bad" role="alert"></p><button class="p wide">Reset password</button></form><button class="wide" id="fb">Back</button>
  <details><summary>I lost my recovery code</summary><p class="mu">If another phone is still signed in, open <b>Me</b> there. You can make a new code with your password. Otherwise, ask whoever gave you Fierro Vector for help. Your laps are safe on your PC.</p></details>`;
  bindEyes();$("#fb").onclick=()=>{screen="";draw()};
  onForm("#ff","#fe",async()=>{const r=await rpc("ps_account_reset",{p_email:$("#fu").value,p_recovery:$("#fr").value,p_new:$("#fp").value,p_device:device()});if(r.status!=="ok")return r.status==="wrong"?"That email and recovery code don't match. Check both and try again.":SAY[r.status];await adopt(r)});
}
function showRecovery(){
  M.innerHTML=`<h2>Save your recovery code</h2><p class="mu">It's the only way back in if you forget your password, because we can't email you a reset yet. Keep it in your notes or password manager.</p><p class="rcode num">${esc(recov)}</p><button class="wide" id="rcp">Copy code</button><button class="p wide" id="rok">I saved it</button><p class="mu sm">You can make a new one any time in Me.</p>`;
  $("#rcp").onclick=async()=>{try{await navigator.clipboard.writeText(recov);toast("Recovery code copied")}catch(e){toast("Couldn't copy it. Press and hold the code instead.")}};
  $("#rok").onclick=()=>{recov="";draw();scrollTo(0,0);if(me)goNext()};
}
// Signed up, not in yet. Checks on its own, so the app opens by itself once they're let in.
function waitView(){
  M.innerHTML=`<div class="field hi">${LOGO}<h2>You're almost in, ${esc(waiting)}</h2><p>${esc(info?.by||"Phoenix")} has to let you in. This opens by itself once that happens.</p></div><p class="mu" style="margin-top:18px">Signed up as <b>${esc(acct)}</b>. You can close the app and come back later.</p><button class="wide" id="wc">Check now</button><button class="wide" id="wo">Sign out</button>`;
  $("#wc").onclick=async()=>{await checkIn();if(waiting)toast("Not yet")};$("#wo").onclick=async()=>{const t=pin;await forget();draw();rpc("ps_account_out",{p_token:t}).catch(()=>{})};
}
function dot(){const b=document.querySelector("nav [data-v=me]"),n=(info?.people||[]).filter(p=>!p.driver).length+(info?.reports||0);if(!b)return;b.classList.toggle("dot",n>0);n?b.setAttribute("aria-label",`Me, ${n} to look at`):b.removeAttribute("aria-label")}
async function checkIn(){if(!signed()||DEMO)return;const t=pin;try{const r=await rpc("ps_account_me",{p_token:t});if(t!==pin)return;info=r;dot();
    if(waiting&&r.driver){waiting="";ls.del("wait");await sync(true);if(recov){me=r.driver;ls.set("me",me);draw()}else enter(r.driver);toast("You're in")}}
  catch(e){if(e.gone&&t===pin){const w=waiting;await forget();note=w?"Your request was turned down or ran out. Ask Phoenix.":"You were signed out. Sign in again.";draw()}}}
const nameForm=open=>`<details${open?" open":""}><summary>I'm not on the list</summary><form id="wf" style="margin-top:8px"><label for="wn">Your name in Fierro Vector</label><input id="wn" maxlength="30" required autocomplete="off"><p class="mu sm">Type it exactly as it is on your PC, capitals too. Your laps link up once you drive.</p><button class="wide">Use this name</button></form></details>`;
function askWho(){
  const ds=[...new Set(laps.map(l=>l.driver).concat(Object.keys(people)))].sort();
  M.innerHTML=`<h2>Which driver are you?</h2><p class="mu">Pick the name you use in Fierro Vector on your PC. That links your laps to this phone.</p>${ds.map(d=>{const n=laps.filter(l=>l.driver===d).length;return`<button class="who" data-d="${esc(d)}">${face(d,44)}<span><b>${esc(nm(d))}</b>${nm(d)!==d?` <span class="mu sm">${esc(d)} on the PC</span>`:""}<br><span class="mu sm">${accts.includes(d)?"Has an account":people[d]?"Signed up. Needs the PIN":n?`Tracks with a lap: ${n}`:"No laps yet"}</span></span></button>`}).join("")}
  ${nameForm(!ds.length)}`;
  const go=d=>{if(people[d]){want=d;draw();scrollTo(0,0);return}as=d;draw();scrollTo(0,0)};
  document.querySelectorAll(".who").forEach(b=>b.onclick=()=>go(b.dataset.d));$("#wf").onsubmit=e=>{e.preventDefault();const v=$("#wn").value.trim();if(v)go(v)};
}
function enter(d){me=d;want=as="";ls.del("as");ls.set("me",d);sel={track:"",a:"",b:"",s:""};prof="";editing=false;view="home";holdCode();draw();scrollTo(0,0)}
const PIN='inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" autocomplete="off" type="password" required';
const pinErr=st=>st==="locked"?"Too many tries. Wait 15 minutes, then try again.":"That PIN doesn't match. Try again.";
function askPin(){const d=want;
  M.innerHTML=`<h2>Sign in</h2><div class="hero">${face(d,56)}<h3>${esc(nm(d))}</h3></div><form id="lf"><label for="lp">Your PIN</label><input id="lp" ${PIN}><p class="sm bad" id="le" role="alert"></p><button class="p wide">Sign in</button></form><button class="wide" id="lb">Back</button><p class="mu sm">Forgot it? Your laps are safe on your PC. Ask whoever gave you Fierro Vector to reset it.</p>`;
  $("#lb").onclick=()=>{want=as="";ls.del("as");draw()};
  $("#lf").onsubmit=async e=>{e.preventDefault();const v=$("#lp").value;$("#le").textContent="Checking…";try{const r=await rpc("ps_member_login",{p_code:code,p_driver:d,p_pin:v});if(r.status==="ok"||r.status==="none"){pin=v;ls.set("pin",v);enter(d);if(r.status==="none")ls.set("dirty","1");else making=true;draw();pushMe()}else if(r.status==="account"){accts.push(d);draw()}else{$("#le").textContent=pinErr(r.status);$("#lp").select()}}catch(x){$("#le").textContent="Unable to connect. Check your signal and try again."}};
}
let shot=null;
const infoFields=()=>{const p=mine();shot=p.photo||"";return`<div style="display:flex;align-items:center;gap:14px"><span id="fp">${face(me,72)}</span><div><label class="btn" for="ph" style="margin:0">${p.photo?"Change photo":"Add a photo"}</label><input id="ph" type="file" accept="image/*" class="vh"></div><button type="button" id="phx"${p.photo?"":" hidden"}>Remove</button></div>
  <div class="two" style="grid-template-columns:2fr 1fr;margin:0"><div><label for="pn">Name your friends see</label><input id="pn" maxlength="30" required autocomplete="off" value="${esc(p.name||me)}"></div><div><label for="pu">Number</label><input id="pu" inputmode="numeric" pattern="[0-9]{1,3}" maxlength="3" autocomplete="off" value="${esc(p.num||"")}"></div></div>
  <label for="pc">Main car</label><input id="pc" maxlength="40" autocomplete="off" placeholder="Mercedes-AMG GT3" value="${esc(p.car||"")}">
  <label for="pw">Wheel and pedals</label><input id="pw" maxlength="40" autocomplete="off" placeholder="Wheel base, pedals" value="${esc(p.wheel||"")}">
  <label for="pf">What you're working on</label><input id="pf" maxlength="200" autocomplete="off" placeholder="Trail braking into slow corners" value="${esc(p.focus||"")}">
  <fieldset><legend>Your iron. It goes on every corner you win.</legend><div class="irons" id="irs">${MARKS.map((m,i)=>`<label><input type="radio" name="piron" value="${i}"${i===(p.iron??irony(me))?" checked":""}><span class="ir"></span>${m}</label>`).join("")}</div></fieldset>
  <fieldset><legend>Your color</legend><div class="cols">${COLORS.map((c,i)=>`<label class="sw"><input type="radio" name="pcol" value="${c}"${c===tone(me)?" checked":""} aria-label="Color ${i+1}"><i style="background:${inkOf(c)}"></i></label>`).join("")}</div></fieldset>`};
const readInfo=()=>({name:$("#pn").value.trim()||me,num:$("#pu").value.trim(),photo:shot||"",car:$("#pc").value.trim(),wheel:$("#pw").value.trim(),focus:$("#pf").value.trim(),color:$("[name=pcol]:checked")?.value||"",iron:+($("[name=piron]:checked")?.value??irony(me))});
function bindPhoto(){ // shrink to a small square so it loads fast and drops the photo's location data
  const show=()=>{$("#fp").innerHTML=shot?`<img class="face" src="${shot}" alt="Your photo" style="width:72px;height:72px">`:`<span class="face" style="width:72px;height:72px">${iron($("#pn").value||me,+($("[name=piron]:checked")?.value??0),inkOf($("[name=pcol]:checked")?.value),6)}</span>`;$("#phx").hidden=!shot};
  const irs=()=>{document.querySelectorAll(".ir").forEach((e,i)=>e.innerHTML=iron($("#pn").value||me,i,"currentColor",7));if(!shot)show()};irs();$("#pn").oninput=irs;document.querySelectorAll("[name=piron],[name=pcol]").forEach(e=>e.onchange=irs);
  $("#phx").onclick=()=>{shot="";show()};
  $("#ph").onchange=e=>{const f=e.target.files[0];if(!f)return;const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const z=Math.min(i.naturalWidth,i.naturalHeight),c=document.createElement("canvas");c.width=c.height=200;c.getContext("2d").drawImage(i,(i.naturalWidth-z)/2,(i.naturalHeight-z)/2,z,z,0,0,200,200);shot=c.toDataURL("image/jpeg",.78);if(shot.length>39000)shot=c.toDataURL("image/jpeg",.5);URL.revokeObjectURL(u);show()};i.onerror=()=>{URL.revokeObjectURL(u);toast("That photo didn't open. Try another one.")};i.src=u};
}
// Making an account: someone new (d empty), a driver whose PC code is on this phone, or someone moving on from a PIN (up=true)
function askNew(d,up){
  M.innerHTML=`<h2>${up?"Set up your account":d?`Hi, ${esc(d)}`:"Create account"}</h2><p class="mu">${up?"Sign in on any phone with your email, even with your PC off. This replaces your PIN. Your laps, goals and notes stay put.":d?"Make an account and you're in. It works on any phone, even with your PC off.":"It works on any phone, even with your PC off."}</p><form id="pf1">${mailBox("nu",acct||typedUser)}${pwBox("np","Password, 8 characters or more","new-password",8)}<p class="mu sm">Don't reuse one from your email or bank.</p>${d?"":`<label for="nd">Your driver name</label><input id="nd" required maxlength="30" autocomplete="off"><p class="mu sm">Use the name you have in Fierro Vector on your PC.</p>`}<p class="sm bad" id="pe" role="alert"></p><label class="ck legal"><input type="checkbox" id="n13" required><span>I'm 13 or older, and I agree to the <a href="../terms/">terms</a>. If I'm under 18, a parent or guardian agrees too.</span></label><p class="mu sm legal">The <a href="../privacy/">privacy page</a> says what we store.</p><button class="p wide">Create account</button></form><button class="wide" id="nw">${up?"Not now":d?`I'm not ${esc(d)}`:"Back"}</button>`;
  bindEyes();$("#nw").onclick=()=>{making=false;screen=as="";ls.del("as");draw()};
  onForm("#pf1","#pe",async()=>{const n=d||$("#nd").value.trim();if(up)await pushMe();
    const r=await rpc("ps_account_new",{p_email:$("#nu").value,p_password:$("#np").value,p_name:n,p_device:device(),...(d?{p_code:code,p_pin:up?pin:"",p_data:clean({name:d,color:tone(d),iron:irony(d)})}:{})});
    if(r.status==="ok"){await adopt(r);return}
    if(r.status==="account"){accts.push(d);want=d;draw();return}
    if(r.status==="bad pin"&&!up){await pullPeople();want=d;draw();return}
    return r.status==="bad pin"?"Your PIN changed. Sign out, sign back in with the new one, then try again.":SAY[r.status]||NONET});
}
// ---- Home: one driver, one track, what to work on
const HOW=`<ol class="how"><li><b>Pick one corner.</b> The one at the top costs you the most.</li><li><b>Learn it.</b> Study shows where you brake, how slow you get and which gear.</li><li><b>Drive it, then come back.</b> Your numbers update after every run.</li></ol>`;
function firstLap(){
  M.innerHTML=`<h2>Drive your first laps</h2><p class="mu">On your PC, open Fierro Vector as <b>${esc(me)}</b>, start your game and drive. Your first clean lap shows up here about a minute after you stop.</p><p class="mu">After 4 clean laps at a track, this page shows where you lose time.</p><button id="ck">Check again</button><h2>How to use it</h2>${HOW}`;
  $("#ck").onclick=async()=>{await sync();draw()};
}
const LOWER=t=>t[0].toLowerCase()+t.slice(1);
function todoOf(c){const w=[],b=c.brk==null?0:ft(Math.abs(c.brk)),v=c.min==null?0:mph(c.min),t=c.thr==null?0:ft(c.thr);
  if(b>=10)w.push(`Brake ${b} ft ${c.brk<0?"later":"earlier"}`);if(v<=-1)w.push(`Carry ${-v} mph more through the middle`);if(t>=10)w.push(`Get on the gas ${t} ft sooner`);return w}
// ---- Stint Check: did your pace hold from the start of a run to the end? Tested by tools/test-stint.mjs.
// L is a run's laps, newest first: {no,t,ok,at,at_worst,lost}. Returns null until one stretch has 8 clean laps.
function stintOf(L){
  const A=(L||[]).filter(x=>Number.isFinite(x?.t)&&x.t>0).slice().sort((a,b)=>a.no-b.no),good=A.filter(x=>x.ok);if(good.length<8)return null;
  const mid=v=>v.slice().sort((a,b)=>a-b)[v.length>>1],M0=mid(good.map(x=>x.t)),parts=[[]];
  A.forEach((x,i)=>{const p=A[i-1];
    // A missing lap or a long wait means you left the track. 20s lost could be a pit stop, so tires and fuel may have changed. Both start a new stretch.
    if(p&&(x.no!==p.no+1||x.at&&p.at&&x.at-p.at-x.t>15))parts.push([]);
    if(x.t>M0+20){parts.push([]);return}
    if(x.ok&&x.t<=M0*1.04)parts[parts.length-1].push(x)}); // spins, traffic and laps that don't count are left out
  const s=parts.filter(x=>x.length>=8).pop();if(!s)return null;
  const n=Math.min(5,Math.floor(s.length/2)),E=s.slice(0,n),Z=s.slice(-n),avg=v=>v.reduce((a,x)=>a+x.t,0)/v.length,va=v=>{const m=avg(v);return v.reduce((a,x)=>a+(x.t-m)**2,0)/(v.length-1)};
  const early=avg(E),late=avg(Z),d=late-early,need=Math.max(.15,1.5*Math.sqrt((va(E)+va(Z))/n)); // smaller than your normal lap-to-lap wobble says nothing
  const count=v=>{const c={};v.forEach(x=>{if(x.at_worst)c[x.at_worst]=(c[x.at_worst]||0)+1});return c},cz=count(Z),ce=count(E),w=Object.keys(cz).sort((a,b)=>cz[b]-cz[a])[0];
  return{laps:s,n,early,late,d,is:d>need?"faded":d<-need?"faster":"held",E,Z,corner:w&&cz[w]>=2&&cz[w]*2>=n&&cz[w]>(ce[w]||0)?{n:w,late:cz[w],early:ce[w]||0}:null};
}
function stintSVG(s){
  const W=600,H=150,v=s.laps.map(x=>x.t),lo=Math.min(...v),hi=Math.max(...v),a=s.laps[0].no,b=s.laps[s.laps.length-1].no,X=no=>14+(no-a)*(W-28)/(b-a),Y=t=>16+(H-32)*(1-(t-lo)/((hi-lo)||1)),
  bar=(p,t)=>`<path d="M${X(p[0].no).toFixed(1)} ${Y(t).toFixed(1)}H${X(p[p.length-1].no).toFixed(1)}" stroke="var(--acc)" stroke-width="5" stroke-linecap="round"/>`;
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lap times for laps ${a} to ${b}. The first ${s.n} average ${fmt(s.early)}, the last ${s.n} average ${fmt(s.late)}."><path d="${s.laps.map((x,i)=>(i?"L":"M")+X(x.no).toFixed(1)+" "+Y(x.t).toFixed(1)).join("")}" fill="none" stroke="var(--edge)" stroke-width="3" stroke-linejoin="round"/>${s.laps.map(x=>`<circle cx="${X(x.no).toFixed(1)}" cy="${Y(x.t).toFixed(1)}" r="5" fill="var(--edge)"/>`).join("")}${bar(s.E,s.early)}${bar(s.Z,s.late)}</svg><div class="lg"><span><i style="background:var(--edge)"></i>Each lap</span><span><i style="background:var(--acc)"></i>Average</span><span class="mu">Lower is faster</span></div>`;
}
function stintHTML(s,corners,day){
  if(!s)return"";
  const nos=v=>`${+v[0].no} to ${+v[v.length-1].no}`,k=s.is==="faded"&&s.corner,z=k&&(corners||[]).find(c=>c.n===k.n);
  return`<section class="lead stint"><div class="row"><h2>${s.is==="faded"?"You faded late in the run":s.is==="faster"?"You got quicker as the run went on":"Your pace held up"}</h2><b class="num big${s.is==="faded"?" bad":s.is==="faster"?" good":""}">${s.d>=0?"+":"-"}${Math.abs(s.d).toFixed(2)}s</b></div>
  <p class="mu">Stint Check, ${esc(day)}</p>${stintSVG(s)}
  <div class="stats" style="margin-top:12px"><div><span>Laps ${nos(s.E)}</span><b class="num">${fmt(s.early)}</b></div><div><span>Laps ${nos(s.Z)}</span><b class="num">${fmt(s.late)}</b></div></div>
  ${k?`<p><b>${esc(k.n)}</b> was your worst corner on ${k.late} of those last ${s.n} laps${k.early?`, up from ${k.early} of the first ${s.n}`:""}.</p>`:""}<p class="mu sm">Averages leave out spins, slow laps and laps that don't count.</p>${z?`<div class="btns"><button data-study="${z.d}">Study ${esc(k.n)}</button></div>`:""}</section>`;
}
function runsSVG(R){
  const W=600,H=170,v=R.flatMap(r=>[r.best,r.avg]),lo=Math.min(...v),hi=Math.max(...v),X=i=>14+i*(W-28)/(R.length-1),Y=t=>16+(H-32)*(1-(t-lo)/((hi-lo)||1)),
  ln=(k,c,w)=>`<path d="${R.map((r,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(r[k]).toFixed(1)).join("")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>${R.map((r,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(r[k]).toFixed(1)}" r="5" fill="${c}"/>`).join("")}`;
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Average and best lap for your last ${R.length} sessions. Average went from ${fmt(R[0].avg)} to ${fmt(R[R.length-1].avg)}.">${ln("avg","var(--edge)",3)}${ln("best","var(--acc)",4)}</svg><div class="lg"><span><i style="background:var(--acc)"></i>Best lap</span><span><i style="background:var(--edge)"></i>Average lap</span><span class="mu">Lower is faster</span></div>`;
}
// ---- Owner page: only for the person who runs Fierro Vector. The server checks that, not this page.
async function ownerView(){
  const id=run,top=`<button class="tx" id="ob">Back to Me</button><h2 style="margin-top:6px">Owner page</h2>`,back=()=>$("#ob").onclick=()=>{view="me";draw();scrollTo(0,0)};
  M.innerHTML=top+`<div class="sk" style="height:220px"></div>`;back();
  let o;try{o=await rpc("ps_owner_stats",{p_token:pin})}catch(e){if(id!==run)return;M.innerHTML=top+`<p class="bad">${e.gone?"Only the owner can open this.":"This didn't load. Check your signal and try again."}</p><button id="again">Try again</button>`;back();$("#again").onclick=draw;return}
  if(id!==run)return;
  const ago=t=>t?agoText(t).replace("Active now","Just now"):"Never",cell=(n,v,x="")=>`<div><span>${n}</span><b>${v}</b><span>${x}</span></div>`,pct=(a,b)=>Math.min(100,Math.round(a/b*100)),bar=(n,a,b,t)=>`<div class="use"><div class="row"><span>${n}</span><span class="num sm">${t}</span></div><div class="ub"><i style="width:${Math.max(1,pct(a,b))}%${pct(a,b)>=80?";background:var(--rd)":""}"></i></div></div>`,mb=v=>(v/1e6).toFixed(1);
  M.innerHTML=top+`<div class="facts">${cell("Accounts",`${o.accounts}`,o.new_week?`${o.new_week} new this week`:"none new this week")}${cell("Waiting to get in",o.waiting,o.waiting?"answer in Me":"nobody")}${cell("Laps saved",o.all_laps,`${o.laps_week} updated this week`)}${cell("Active this week",o.active_week,`of ${o.accounts} ${o.accounts===1?"account":"accounts"}`)}</div>
  ${o.reports.length?`<h2>Reports</h2>${o.reports.map(x=>`<div class="ask" data-rp="${esc(x.id)}"${x.about_id?` data-ab="${esc(x.about_id)}"`:""}><p><b>${esc(x.reason)}</b><br>About ${esc(x.about)}${x.about_email?`, ${esc(x.about_email)}`:""}</p>${x.note?`<p style="margin:8px 0">${esc(x.note)}</p>`:""}<p class="mu sm">From ${esc(x.by||"a deleted account")}${x.by_email?`, ${esc(x.by_email)}`:""}. ${ago(x.at)}</p><div class="btns"><button data-oa="done">Mark as handled</button>${x.about_id?`<button class="bad" data-oa="close">Close their account</button>`:""}</div></div>`).join("")}<p class="mu sm">Closing an account signs them out everywhere and keeps them out. Nothing is deleted, and you can undo it.</p>`:""}
  <h2>Problems</h2>${o.problems.length?`<div class="list own">${o.problems.map(p=>`<div class="ln"><b class="num">${p.times}x</b><span><b>${esc(OWHERE[p.where]||p.where)}</b><br><span class="mu sm">${esc(p.what)}</span></span><span class="mu sm">${ago(p.last_at)}<br>${esc(p.version)}</span></div>`).join("")}</div><p class="mu sm">From the last 30 days. These come from phones and browsers for now. PC problems will show here once the PC app reports them.</p>`:`<p class="good"><b>Nothing broke in the last 30 days</b></p>`}
  <h2>Drivers</h2><div class="list own">${o.drivers.map(d=>`<div class="ln"><span class="num">${d.laps}</span><span><b>${esc(d.here?nm(d.driver):d.driver)}</b><br><span class="mu sm">${d.here?"In your space":d.space===d.driver?"In their own space":`In ${esc(d.space||"an old")}${d.space?"'s":""} space`}${d.account?"":", no account yet"}</span></span><span class="mu sm">${d.last_lap?"Lap "+ago(d.last_lap).toLowerCase():"No laps"}</span></div>`).join("")||`<p class="mu">No drivers yet.</p>`}</div><p class="mu sm">The number is laps saved online.</p>
  ${o.closed.length?`<h2>Closed accounts</h2>${o.closed.map(x=>`<div class="rec" data-ab="${esc(x.id)}"><span><b>${esc(x.name)}</b><br><span class="mu sm">${esc(x.email)}</span></span><button data-oa="reopen">Reopen</button></div>`).join("")}`:""}
  <h2>Space used</h2>${bar("Your lap storage",o.lap_bytes,1e8,`${mb(o.lap_bytes)} of 100 MB`)}${bar("Your laps",o.laps,800,`${o.laps} of 800`)}${bar("Your setups",o.setups,500,`${o.setups} of 500`)}${o.db_bytes?bar("Whole database",o.db_bytes,5e8,`${mb(o.db_bytes)} of 500 MB`):""}<button class="wide" id="orf">Refresh</button>`;
  back();$("#orf").onclick=draw;
  document.querySelectorAll("[data-oa]").forEach(b=>b.onclick=async()=>{const a=b.dataset.oa;if(a==="close"&&!twice(b,"Tap again to close it"))return;b.disabled=true;try{await rpc("ps_owner_act",{p_token:pin,p_act:a,p_id:a==="done"?b.closest("[data-rp]").dataset.rp:b.closest("[data-ab]").dataset.ab});await checkIn();draw();toast({done:"Marked as handled",close:"Account closed",reopen:"Account reopened"}[a])}catch(e){b.disabled=false;toast(NONET)}});
}
const OWHERE={app:"The app",ps_account_login:"Signing in",ps_account_new:"Creating an account",ps_account_reset:"Resetting a password",ps_sync_list:"Loading laps",ps_sync_get:"Opening a lap",ps_member_save:"Saving a profile",ps_member_list:"Loading profiles",ps_setup_save:"Saving a setup",ps_setup_list:"Loading setups",ps_setup_get:"Opening a setup",ps_live_team:"Live team",ps_live_get:"Live laps",ps_live_watch:"Watching live",ps_call_send:"Team radio",ps_privacy:"Saving privacy choices",ps_my_data:"Getting a copy of your data",ps_space_invite:"Making an invite",ps_space_join:"Joining a space",ps_space_leave:"Leaving a space",ps_space_remove:"Removing someone",ps_block:"Blocking",ps_report:"Sending a report","open data":"Data page","open study":"Study page","open cmp":"Race page"};
// ---- Target times: how your best compares with race pace in the same class
const CLS={LMGT3:"LMGT3",LMH:"Hypercar",LMP2elms:"LMP2 (ELMS)",LMP2wec:"LMP2 (WEC)",LMP3:"LMP3",GTE:"GTE",NASCAR:"NASCAR"};
const RUNGS=[[100,"Alien"],[101,"Competitive"],[103,"Good"],[105,"Midpack"],[106,"Tail-ender"]];
// Track name, then its layouts: [sheet name, length in meters, words in the game's name that settle it]. The first one is the usual one.
const LAYS=[[/bahrain/i,["Bahrain (wec)",5400],["Bahrain (endurance)",6290,/endurance/i],["Bahrain (outer)",3540,/outer/i],["Bahrain (paddock)",3700,/paddock/i]],[/barcelona|catalunya/i,["Barcelona"]],[/sarthe|le mans/i,["Circuit de la Sarthe"],["Circuit de la Sarthe (straight)",0,/straight|mulsanne|chicane/i]],[/americas|cota/i,["COTA",5500],["COTA (national)",3700,/national/i]],[/daytona/i,["Daytona"]],[/fuji/i,["Fuji (chicane)"],["Fuji (classic)",0,/classic/i]],[/imola|enzo e dino/i,["Imola"]],[/indianapolis/i,["Indianapolis"]],[/interlagos|carlos pace/i,["Interlagos"]],[/laguna/i,["Laguna Seca"]],[/long beach/i,["Long Beach"]],[/monza/i,["Monza"],["Monza (curvagrande)",0,/curva ?grande/i]],[/ricard/i,["Paul Ricard",0,/^$/],["Paul Ricard (1A)",0,/1a(?!.*v2)/i],["Paul Ricard (1A v2)",0,/1a.*v2(?!.*short)/i],["Paul Ricard (1A v2 short)",0,/1a.*v2.*short/i],["Paul Ricard (3A)",0,/3a/i]],[/algarve|portim/i,["Portimao"]],[/lusail|losail|qatar/i,["Qatar",5400],["Qatar (short)",3700,/short/i]],[/road atlanta/i,["Road Atlanta"]],[/silverstone/i,["Silverstone (GP)",5880],["Silverstone (National)",2640,/national(?! circuit gp)/i],["Silverstone (International)",2980,/international layout/i]],[/sebring/i,["Sebring",5950],["Sebring (school)",3200,/school/i]],[/spa/i,["Spa"]],[/watkins/i,["Watkins Glen",5450],["Watkins Glen (short)",3930,/short/i]]];
function layoutOf(track,L){const T=LAYS.find(t=>t[0].test(track));if(!T)return null;const O=T.slice(1),all=O.map(o=>o[0]),own=J(ls.get("lay"),{})[track];if(all.includes(own))return{all,name:own};
  const word=O.find(o=>o[2]?.test(track));if(word)return{all,name:word[0]};
  if(O.every(o=>o[1])){const n=O.slice().sort((a,b)=>Math.abs(a[1]-L)-Math.abs(b[1]-L))[0];return{all,name:Math.abs(n[1]-L)<n[1]*.05?n[0]:""}}
  return{all,name:/ricard/i.test(track)?"":all[0]}}
// The PC sends the team's name, not the class. Only teams that run one class are listed; for the rest the driver picks once.
const TEAMCLS=[[/gt3|^iron lynx 202[56]|manthey|^garage 59|akkodis asp/i,"LMGT3"],[/aston martin thor|toyota gazoo|porsche penske|cadillac hertz|peugeot totalenergies|alpine endurance|genesis magma|isotta fraschini/i,"LMH"]];
const carKey=c=>c.replace(/:\w+$/,""),clsOf=c=>J(ls.get("cls"),{})[carKey(c)]||TEAMCLS.find(t=>t[0].test(c))?.[1]||"";
const remember=(k,a,b)=>{const o=J(ls.get(k),{});o[a]=b;ls.set(k,JSON.stringify(o))};
const paceName=(t,a)=>RUNGS.find(r=>t<=a*r[0]/100+.005)?.[1]||"Practice";
const fmt2=t=>{const c=Math.round(t*100),m=Math.floor(c/6000);return m+":"+((c%6000)/100).toFixed(2).padStart(5,"0")};
// The next whole percent down, so the step is never much more than 1% of a lap.
const nextT=(t,a)=>{let k=Math.ceil(t/a*100)-1;if(t-a*k/100<.1)k--;return k<100?null:Math.round(a*k)/100};
let viewCls="";
function targets(l,L){if(l.game!=="LMU"&&l.game!=="DEMO")return null;const lay=layoutOf(l.track,L);if(!lay||!window.FV_TIMES)return null;
  const own=clsOf(l.car),cls=viewCls||own,T=FV_TIMES.t[lay.name]?.[cls];
  const lap=cls===own?l:laps.filter(x=>x.driver===me&&key(x)===key(l)&&clsOf(x.car)===cls).sort((a,b)=>a.lap_time-b.lap_time)[0];
  return{lay,own,cls,a:T?.[0],patch:T?.[1],lap}}
let tab="corners";
async function home(id){
  const T=best().filter(t=>t.d[me]);if(!T.length)return firstLap();
  if(!T.some(t=>t.game+"|"+t.track===sel.track))sel={track:key(laps.filter(l=>l.driver===me).pop()),a:"",b:"",s:""};
  const pick=`<div><select id="st" aria-label="Track">${T.map(t=>{const k=t.game+"|"+t.track;return`<option value="${esc(k)}"${k===sel.track?" selected":""}>${esc(shortTrack(t.track))}</option>`}).join("")}</select></div>`;
  M.innerHTML=`<div class="field">${pick}<div class="sk" style="height:280px;margin-top:14px"></div></div>`;
  const l=mineOn(sel.track);let g,p;try{g=await load(l);p=await practice(sel.track)}catch(e){console.error(e);if(id===run)noLoad();return}
  if(id!==run)return;
  if(home.of!==sel.track){home.of=sel.track;viewCls=""}
  const top=p?p.corners.filter(c=>c.lost>=.02).sort((a,b)=>b.lost-a.lost).slice(0,5):[],hot=top.slice(0,3),at=d=>Math.min(N-1,Math.round(d/g.L*N)),plan=mine().plan?.[sel.track],now=plan&&p?.corners.find(c=>Math.abs(c.d-plan.d)<60);
  const tn=hot.every(c=>/^T\d+[A-Z]?$/i.test(c.n));
  const map=mapSVG(g,{c1:"var(--acc)",zones:hot.map(c=>({i:at(c.d)})),names:tn?hot.map(c=>c.n.slice(1)):null,col:i=>hot.some(c=>i>=at(c.a)&&i<=at(c.b))?"var(--lose)":""});
  const c=(now&&now.lost>=.02?now:null)||top[0],mineNow=c&&c===now,step=mineNow&&p.at>plan.at?`You started at ${plan.from.toFixed(2)}s.`:mineNow?`Get it under ${(plan.from/2).toFixed(2)}s.`:"";
  const lead=c?`<section class="lead"><div class="row"><h2>${mineNow?`Your focus: ${esc(c.n)}`:`Work on ${esc(c.n)}`}</h2><b class="num bad big">+${c.lost.toFixed(2)}s</b></div><p class="mu">${esc(c.what||"Your biggest loss here")}. ${step}</p>${todoOf(c).length?`<ul>${todoOf(c).slice(0,2).map(t=>`<li>${t}</li>`).join("")}</ul>`:c.fix?`<p>${esc(c.fix)}</p>`:""}<div class="btns"><button class="p" data-study="${c.d}">Study ${esc(c.n)}</button>${mineNow?`<button class="tx" id="pdone">Stop focusing</button>`:`<button class="tx" id="pset">Make it my focus</button>`}</div></section>`
    :p?`<section class="lead"><h2>You're consistent here</h2><p class="mu">No corner costs you much. Try braking a little later at one corner and see if it sticks.</p></section>`
    :`<section class="lead"><h2>A few more laps</h2><p class="mu">After 4 clean laps here, you'll see which corners cost you the most.</p></section>`;
  const when=t=>{const d=new Date(t*1e3),n=new Date,y=new Date(n-864e5),c=d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});return(d.toDateString()===n.toDateString()?"Today":d.toDateString()===y.toDateString()?"Yesterday":d.toLocaleDateString([],{month:"short",day:"numeric"}))+", "+c};
  const off=t=>{const d=t-l.lap_time;return Math.abs(d)<.0005?"your best":(d>0?"+":"-")+Math.abs(d).toFixed(2)+"s"};
  // laps from the run you just finished show right away; the PC's version, with corners, replaces them
  const S=p?.session,Q=p?.runs?.[p.runs.length-1],R=p?.runs||[],L0=live&&!liveOn()&&live.game+"|"+live.track===sel.track&&live.laps.length&&!(S&&S.at>=live.laps[0].at-2)?{at:live.laps[0].at,laps:live.laps}:S;
  const lastBest=L0?.laps?.length?Math.min(...L0.laps.filter(x=>x.ok).map(x=>x.t)):Q?.best,ideal=p&&l.lap_time-p.ideal>.02,df=R.length>1?R[0].avg-R[R.length-1].avg:0;
  const stat=(n,v)=>`<div><span>${n}</span><b class="num">${v}</b></div>`;
  const tabs={corners:top.length?`<div class="list" style="--w:${tn?"46px":"112px"}">${top.map(x=>`<button class="ln" data-study="${x.d}"><b>${esc(x.n)}</b><span class="mu">${esc(x.what||"")}</span><span class="num bad">+${x.lost.toFixed(2)}s</span></button>`).join("")}</div><p class="mu sm">Usual loss against your best, over your last ${p.laps} clean laps.</p>`:`<p class="mu">Your corners show up here after 4 clean laps.</p>`,
    laps:L0?.laps?.length?`<p class="mu sm">${when(L0.at)}</p><div class="list" style="--w:84px">${L0.laps.slice(0,10).map(x=>`<div class="ln${x.ok?"":" out"}"><b class="num">${fmt(x.t)}</b><span class="mu">${x.ok?x.at_worst?`Lost most at ${esc(x.at_worst)}`:x.best||Math.abs(x.t-l.lap_time)<.0005?"Your best":"":"Doesn't count"}</span><span class="num">${x.ok&&Math.abs(x.t-l.lap_time)>.0005?off(x.t):""}</span></div>`).join("")}</div>`
      :Q?`<p class="mu sm">${when(Q.at)}</p><div class="list" style="--w:84px"><div class="ln"><b class="num">${fmt(Q.best)}</b><span class="mu">Best that run</span><span class="num">${Math.abs(Q.best-l.lap_time)>.0005?off(Q.best):""}</span></div><div class="ln"><b class="num">${fmt(Q.avg)}</b><span class="mu">Average of ${Q.laps}</span><span class="num">${off(Q.avg)}</span></div></div>`:`<p class="mu">Your laps show up here after your next run.</p>`,
    progress:R.length>1?`<p><b>${df>.05?`Your average is ${df.toFixed(2)}s quicker`:df<-.05?`Your average is ${(-df).toFixed(2)}s slower`:"Your pace is steady"}</b> <span class="mu">over ${R.length} runs here</span></p>${runsSVG(R)}${ideal?`<p class="mu sm">Possible is your best run through every corner, put together. It's ${(l.lap_time-p.ideal).toFixed(2)}s under your best.</p>`:""}`:`<p class="mu">Your progress shows up here after 2 runs.</p>`};
  tabs.targets="";
  if(lasts[sel.track])tabs.laps+=`<button class="tx" id="lastcmp">Race your last clean lap against your best</button>`;
  M.innerHTML=`<div class="field home">${pick}${map}<div class="stats">${stat("Best",fmt(l.lap_time))}${Number.isFinite(lastBest)?stat("Last run",fmt(lastBest)):""}${ideal?stat("Possible",fmt(p.ideal)):""}</div><div id="pace"></div><button class="pace" id="sus1"><span><b>Setups</b><span class="mu"> for this track</span></span><span aria-hidden="true">&#8250;</span></button><button class="wide" id="alld">See all the data from this lap</button></div>${lead}${stintHTML(stintOf(L0?.laps),p?.corners,L0?when(L0.at):"")}
  <div class="seg four" role="group" aria-label="Show">${[["corners","Corners"],["laps","Laps"],["progress","Progress"],["targets","Targets"]].map(([k,n])=>`<button data-tab="${k}" aria-pressed="${k===tab}">${n}</button>`).join("")}</div>${Object.keys(tabs).map(k=>`<div data-pane="${k}"${k===tab?"":" hidden"}>${tabs[k]}</div>`).join("")}`;
  const showTab=k=>{tab=k;document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.tab===tab));document.querySelectorAll("[data-pane]").forEach(x=>x.hidden=x.dataset.pane!==tab)};
  document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
  // the run average only counts when every car you've driven here is the same class
  const one=new Set(laps.filter(x=>x.driver===me&&key(x)===sel.track).map(x=>clsOf(x.car))).size===1;
  paintTargets(l,g.L,one&&Q?Q.avg:null,showTab);
  bind();
  document.querySelectorAll("[data-study]").forEach(b=>b.onclick=()=>{const d=+b.dataset.study,z=g.zones.map((z,j)=>[Math.abs(z.i-at(d)),j]).sort((a,b)=>a[0]-b[0])[0];zi=z?z[1]:0;sel.s=l.id;mode="guide";q=round=null;view="study";draw();scrollTo(0,0)});
  if($("#pset"))$("#pset").onclick=async()=>{const r=await saveMe({plan:{...mine().plan,[sel.track]:{n:c.n,d:c.d,from:c.lost,at:p.at}}});draw();scrollTo(0,0);toast(r===true?`${c.n} is your focus`:savedMsg(r))};
  if($("#pdone"))$("#pdone").onclick=async()=>{const pl={...mine().plan};delete pl[sel.track];await saveMe({plan:pl});draw();scrollTo(0,0)};
  $("#sus1").onclick=()=>openSetups("home",sel.track.split("|")[1]);
  $("#alld").onclick=()=>{sel.f=l.id;view="data";draw();scrollTo(0,0)};
  if($("#lastcmp"))$("#lastcmp").onclick=()=>{sel.a=lasts[sel.track].id;sel.b=l.id;view="cmp";draw();scrollTo(0,0)};
}
function paintTargets(l,L,avg,showTab){
  const box=$('[data-pane="targets"]'),line=$("#pace"),T=targets(l,L);if(!box)return;const again=()=>paintTargets(l,L,avg,showTab);
  if(!T){line.innerHTML="";box.innerHTML=`<p class="mu">There are no target times for this track. They're only for Le Mans Ultimate right now.</p>`;return}
  const{lay,own,cls,a,lap}=T,goal=mine().goals?.[sel.track],t=lap?.lap_time,next=a&&t?nextT(t,a):null,home0=cls===own;
  if(home0)line.innerHTML=a&&t?`<button class="pace"><span><b>${paceName(t,a)} pace</b><span class="mu"> ${goal&&t>goal?`${(t-goal).toFixed(2)}s to your goal`:next?`next target ${fmt2(next)}`:"nothing left to chase"}</span></span><span aria-hidden="true">&#8250;</span></button>`:`<button class="pace"><span><b>Set a target time</b></span><span aria-hidden="true">&#8250;</span></button>`;
  const op=(v,n,x)=>`<option value="${esc(v)}"${v===x?" selected":""}>${esc(n)}</option>`;
  const picks=`<div class="two tg"><div><label for="tc">Class</label><select id="tc">${cls?"":op("","Pick your class","")}${Object.entries(CLS).map(([k,n])=>op(k,n,cls)).join("")}</select></div><div><label${lay.all.length>1?' for="tl"':""}>Layout</label>${lay.all.length>1?`<select id="tl">${lay.name?"":op("","Pick the layout","")}${lay.all.map(n=>op(n,n,lay.name)).join("")}</select>`:`<p class="fixed">${esc(lay.name)}</p>`}</div></div>`;
  const row=(k,n)=>{const v=Math.round(a*k)/100,got=t&&t<=v+.005,isG=goal&&Math.abs(goal-v)<.006;return`<div class="ln${got?" got":""}"><b>${n}</b><span class="num">${fmt2(v)}</span>${got?`<span class="good sm">Done</span>`:isG?`<span class="sm"><b>Your goal</b></span>`:`<button class="tx" data-goal="${v}" aria-label="Make ${fmt2(v)} my goal">Set goal</button>`}</div>`};
  const G=goal?`<p class="sm">Goal: <b class="num">${fmt(goal)}</b> ${t?t<=goal?`<span class="good">beaten</span>`:`<span class="mu">${(t-goal).toFixed(2)}s to go</span>`:""} <button class="tx in" id="gx">Remove</button></p>`:"";
  box.innerHTML=picks+(!cls||!lay.name?`<p class="mu">${!cls?`Your PC doesn't send the class of the ${esc(brand(l.car))}, so pick it once and this phone remembers.`:"This track has more than one layout. Pick the one you drove."}</p>`
    :!a?"":`${t?`<div class="tnow"><h3>${paceName(t,a)} pace${home0?"":` in ${esc(CLS[cls])}`}</h3><p class="mu">Your best is <span class="num">${fmt(t)}</span>, ${t>a?`${(t/a*100-100).toFixed(1)}% off alien pace`:"alien pace or better"}.${avg&&home0?` Your last run averaged <span class="num">${fmt(avg)}</span>, ${paceName(avg,a).toLowerCase()} pace.`:""}</p>${next&&!(goal&&goal<t&&goal>=next-.006)?`<button class="p wide" data-goal="${next}">Make ${fmt2(next)} my goal</button>`:""}</div>`:`<p class="mu">You haven't set a lap here in this class yet.</p>`}${G}
    <div class="list tl">${RUNGS.map(([k,n])=>row(k,n)).join("")}</div><p class="mu sm">Race pace, so hold it lap after lap, not just once.${T.patch==="1.5+"?"":T.patch?` These times are from game version ${T.patch.replace("+","")} or later.`:" The sheet estimates this one."} Times by <a href="https://www.youtube.com/@ohne_speed" target="_blank" rel="noopener">Ohne Speed</a>, updated ${new Date(FV_TIMES.when+"T12:00").toLocaleDateString([],{month:"short",day:"numeric",year:"numeric"})}.</p>`);
  const lb=line.querySelector("button");if(lb)lb.onclick=()=>{showTab("targets");$(".seg.four").scrollIntoView({behavior:"smooth",block:"start"})};
  $("#tc").onchange=e=>{const v=e.target.value;if(!own&&v){remember("cls",carKey(l.car),v);viewCls=""}else viewCls=v===own?"":v;again();$("#tc").focus({preventScroll:true})};
  if($("#tl"))$("#tl").onchange=e=>{remember("lay",l.track,e.target.value);again();$("#tl").focus({preventScroll:true})};
  const save=async v=>{const goals={...mine().goals};if(v)goals[sel.track]=v;else delete goals[sel.track];const k=sel.track,w=saveMe({goals});again();const ok=await w;toast(ok===true?v?`Goal set: ${fmt2(v)}`:"Goal removed":savedMsg(ok));if(k===sel.track&&view==="home")again()};
  box.querySelectorAll("[data-goal]").forEach(b=>b.onclick=()=>save(+b.dataset.goal));if($("#gx"))$("#gx").onclick=()=>save(0);
}
// ---- Who holds each corner
// The fastest lap decides where the corners start and end, then everyone is timed over the same stretch.
async function holders(track){
  const T=best().find(t=>t.game+"|"+t.track===track),L=[];for(const l of T.rows)try{L.push({l,g:await load(l)})}catch(e){}
  if(!L.length)throw new Error("no laps");
  await practice(track).catch(()=>{});const ref=L[0],Z=ref.g.zones,F=names(ref.g,track).full,C=Z.map((z,j)=>{const r=L.map(x=>({d:x.l.driver,l:x.l,g:x.g,t:x.g.t[z.to]-x.g.t[z.from]})).sort((a,b)=>a.t-b.t);return{j,z,r,d:r[0].d,n:F[j]}});
  const dream=ref.l.lap_time-C.reduce((a,c)=>a+Math.max(0,c.r.find(x=>x.d===ref.l.driver).t-c.r[0].t),0);
  return{T,L,Z,C,g:ref.g,dream,n:d=>C.filter(c=>c.d===d).length};
}
// What one lap does differently from another through a stretch of track.
function why(a,b,z){
  const fa=facts(a,z),fb=facts(b,z),m=a.L/N,w=[],todo=[],loss=fa.time-fb.time;let head="Small differences";
  const early=fa.brake!==null&&fb.brake!==null?(fb.brake-fa.brake)*m:0,late=fa.thr!==null&&fb.thr!==null?(fa.thr-fb.thr)*m:0,dv=mph(fa.min)-mph(fb.min);
  head=dv<=-2?"Slower through the middle":early>8?"Braking early":early<-8?"Braking too late":late>10?"Late on the throttle":dv>=2?"Quicker in the middle, still loses":head;
  if(Math.abs(early)>8)w.push(`brakes ${ft(Math.abs(early))} ft ${early>0?"earlier":"later"}`);{if(Math.abs(early)>2.3)todo.push(`Brake ${ft(Math.abs(early))} ft ${early>0?"later":"earlier"}`)}
  if(Math.abs(dv)>=2)w.push(`${Math.abs(dv)} mph ${dv>0?"faster":"slower"} at the slowest point`);{if(Math.abs(dv)>=1)todo.push(dv<0?`Carry ${-dv} mph more through the middle`:`Slow down ${dv} mph more in the middle`)}
  if(Math.abs(late)>10)w.push(`on throttle ${ft(Math.abs(late))} ft ${late>0?"later":"sooner"}`);{if(late>2.3)todo.push(`Get on the gas ${ft(late)} ft sooner`)}
  if(fa.gear!==fb.gear){w.push(`${ord(fa.gear)} gear, not ${ord(fb.gear)}`);todo.push(`Try ${ord(fb.gear)} gear`)}
  return{loss,w,head,todo};
}
const gapS=v=>v<.0095?v.toFixed(3):v.toFixed(2);
function nextUp(o){ // the corner you're closest to taking
  return o.C.filter(c=>c.d!==me&&c.r.some(x=>x.d===me)).map(c=>{const m=c.r.find(x=>x.d===me);return{c,m,gap:m.t-c.r[0].t}}).sort((a,b)=>a.gap-b.gap)[0];
}
const bindWho=()=>document.querySelectorAll(".who[data-d]").forEach(b=>b.onclick=()=>{prof=b.dataset.d;view="me";draw();scrollTo(0,0)});
const drivers=fr=>`<h2>Drivers</h2>${fr.map(d=>`<button class="who" data-d="${esc(d)}">${face(d,44)}<span><b>${esc(nm(d))}</b><br><span class="mu sm">${esc(people[d]?people[d].focus||people[d].car||"Signed in":"Hasn't signed in on a phone yet")}</span></span></button>`).join("")}`;
function team(){
  const isNew=l=>seen&&!seen.includes(l.id+"|"+l.rev)&&l.driver!==me,id=run,fr=friends();
  if(!fr.length||!laps.length){M.innerHTML=`<h2>${fr.length?"No laps yet":"Race your friends"}</h2><div id="ot"></div><p class="mu">You don't need anyone else to use Fierro Vector. If you do race with friends, bring them in and:</p><ul class="how"><li>See who's fastest through each corner.</li><li>Race their best lap on the map.</li><li>Take corners off each other. The fastest driver's mark goes on it.</li></ul>${fr.length?drivers(fr):""}${spaceBox()}`;bindWho();return bindSpace()}
  const list=best().reverse();
  M.innerHTML=`<div id="ot"></div><div class="field"><div id="nx1"><div class="sk" style="height:114px"></div></div></div><h2>Tracks</h2>`+list.map((T,n)=>{const g=mine().goals?.[T.game+"|"+T.track],my=T.d[me];
    return`<button class="trk" data-t="${esc(T.game+"|"+T.track)}"><span class="shape" data-n="${n}"></span><span><span class="row"><h3>${esc(shortTrack(T.track))}</h3>${T.rows.some(isNew)?'<span class="new">New lap</span>':""}</span><span class="lb">${T.rows.map((l,i)=>`<span class="dn">${brandOf(l.driver,8)}<b>${esc(nm(l.driver))}</b></span><span class="num">${fmt(l.lap_time)}</span><span class="num mu">${i?"+"+(l.lap_time-T.rows[0].lap_time).toFixed(2):""}</span>`).join("")}</span>${my?g?`<p class="sm ${my.lap_time<=g?"good":"mu"}">${my.lap_time<=g?"Goal of "+fmt(g)+" beaten":(my.lap_time-g).toFixed(3)+"s to your goal of "+fmt(g)}</p>`:"":`<p class="sm mu">You haven't set a lap here yet</p>`}</span></button>`}).join("")+`<h2>Setups</h2><button class="pace" id="sus2" style="margin-top:0"><span><b>Shared setups</b><span class="mu"> and your own</span></span><span aria-hidden="true">&#8250;</span></button>${drivers(fr)}${spaceBox()}`;bindSpace();
  bindWho();
  $("#sus2").onclick=()=>openSetups("team");
  seen=laps.map(l=>l.id+"|"+l.rev);ls.set("seen",JSON.stringify(seen));
  const open=(t,c=null)=>{sel={track:t,a:"",b:"",s:""};pickC=c;zi=0;q=round=null;view="own";draw();scrollTo(0,0)};
  document.querySelectorAll(".trk").forEach(b=>b.onclick=()=>list.find(T=>T.game+"|"+T.track===b.dataset.t).rows.some(l=>!l.locked)?open(b.dataset.t):toast("These lap details are private"));
  (async()=>{let top=null,have=0,all=0;
    for(const[n,T]of list.entries()){let o;try{o=await holders(T.game+"|"+T.track)}catch(e){continue}
      if(id!==run||view!=="team")return;const box=$(`.shape[data-n="${n}"]`);if(box)box.innerHTML=mapSVG(o.g,{bare:true,w:26,pad:20});
      if(o.L.length>1){have+=o.n(me);all+=o.C.length}
      const x=nextUp(o);if(x&&(!top||x.gap<top.gap))top={...x,T,o}}
    const el=$("#nx1");if(!el)return;
    if(!top){el.innerHTML=all?`<div class="next">${brandOf(me,6).replace(/stroke="var[^"]*"/,'stroke="currentColor"')}<span><h3>Every corner is yours</h3><p>All ${all} of them. Go defend them.</p></span></div>`:`<p style="margin:0 0 4px">Once a friend drives the same track as you, this shows the next corner you can take.</p>`;return}
    el.innerHTML=`<button class="next">${brandOf(top.c.d,6).replace(/stroke="var[^"]*"/,'stroke="currentColor"')}<span><h3>Take ${esc(top.c.n)} from ${esc(nm(top.c.d))}</h3><p>${esc(shortTrack(top.T.track))}. You're ${gapS(top.gap)}s away.</p></span></button><p style="margin:10px 0 0">You hold <b>${have} of ${all}</b> corners.</p>`;
    $(".next").onclick=()=>open(top.T.game+"|"+top.T.track,top.c.j)})();
}
function ownView(o){
  const names=[...new Set(o.C.map(c=>c.d))].sort((a,b)=>o.n(b)-o.n(a)),solo=o.L.length<2,x=nextUp(o);if(pickC===null||pickC>=o.C.length)pickC=x?x.c.j:0;
  const paint=()=>{const y=scrollY;M.innerHTML=`<div class="field">${pickTrack()}${mapSVG(o.g,{zones:o.Z,names:o.C.map(c=>c.n),irons:o.C.map(c=>c.d)})}<div class="tally">${names.map(d=>`<span>${brandOf(d,8)}<b>${o.n(d)}</b> ${esc(nm(d))}</span>`).join("")}</div></div>${solo?`<h2>Nobody to beat yet</h2><p class="mu">These corners are ${esc(nm(o.L[0].l.driver))}'s until a friend sets a lap here.</p>`:card()}
    ${solo?"":`<div class="sect"><h3>The lap you could all do</h3><p>Everyone's best corners in one lap.</p><p class="num" style="font-size:44px;line-height:1;margin:10px 0">${fmt(o.dream)}</p><p class="mu">That's ${(o.L[0].l.lap_time-o.dream).toFixed(3)}s quicker than ${esc(nm(o.L[0].l.driver))}'s best.</p></div>`}
    <div class="sect"><button class="p wide" id="shr" style="margin:0">Share this map</button><p class="mu sm">Tap any iron on the map to see that corner.${/^Corner /.test(o.C[0].n)?" Corners go in driving order, so the numbers aren't official turn numbers.":""}</p></div>`;
    bind();document.querySelectorAll(".cn").forEach(e=>{const go=()=>{pickC=+e.dataset.c;paint();$(`.cn[data-c="${pickC}"]`)?.focus({preventScroll:true})};e.onclick=go;e.onkeydown=k=>{if(k.key==="Enter"||k.key===" "){k.preventDefault();go()}}});
    const r=$("#rc");if(r)r.onclick=()=>{const c=o.C[pickC];sel.a=(o.L.find(l=>l.l.driver===me)||o.L[1]).l.id;sel.b=(c.d===me?c.r[1]:c.r[0]).l.id;zi=0;view="cmp";cmpAt=c.z.from;draw();scrollTo(0,0)};
    $("#shr").onclick=()=>shareMap(o,names);scrollTo(0,y)};
  const card=()=>{const c=o.C[pickC],m=c.r.find(x=>x.d===me),own=c.d===me,gap=own?c.r[1].t-c.r[0].t:m?m.t-c.r[0].t:0,t=!own&&m?why(m.g,c.r[0].g,c.z):null;
    return`<div class="held">${brandOf(c.d,6)}<div><h2>${esc(c.n)} is ${own?"yours":esc(nm(c.d))+"'s"}</h2><p>${own?`You have it by ${gapS(gap)}s over ${esc(nm(c.r[1].d))}.`:m?`You're ${gapS(gap)}s away.`:"You haven't set a lap here yet."}</p></div></div>
    ${t?`<div class="fix"><h3>To take it</h3>${t.todo.length?`<ul>${t.todo.slice(0,3).map(w=>`<li>${esc(w)}</li>`).join("")}</ul>`:`<p>You both drive it almost the same. One clean run and it's yours.</p>`}<button class="p" id="rc">Race ${esc(nm(c.d))} here</button></div>`:own?`<p><button id="rc">Watch ${esc(nm(c.r[1].d))} chase you</button></p>`:""}
    <div class="rank">${c.r.map((x,i)=>`<span class="dn">${brandOf(x.d,8)}<b>${esc(nm(x.d))}</b></span><span class="num">${x.t.toFixed(3)}s</span><span class="num mu">${i?"+"+(x.t-c.r[0].t).toFixed(3):""}</span>`).join("")}</div>`};
  paint();
}
async function shareMap(o,names){ // a square picture for the group chat
  const S=1080,c=document.createElement("canvas");c.width=c.height=S;const x=c.getContext("2d"),was=pickC;pickC=-1;
  const raw0=mapSVG(o.g,{zones:o.Z,irons:o.C.map(k=>k.d)}),[,W,H]=raw0.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number),svg=raw0.replace(/^<div class="map">|<\/div>$/g,"").replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="${Math.round(1400*H/W)}"'.replace("${Math.round(1400*H/W)}",Math.round(1400*H/W))).replace(/<circle class="halo"[^>]*>/g,"");pickC=was;
  const load=s=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src="data:image/svg+xml,"+encodeURIComponent(flat(s))});
  try{await document.fonts.load('600 90px Archivo');x.fillStyle="#ffffff";x.fillRect(0,0,S,S);x.fillStyle="#10162b";
    let z=92;const t=shortTrack(o.T.track);do{x.font=`600 ${z}px Archivo`;z-=4}while(x.measureText(t).width>960);x.fillText(t,60,132);
    const k=Math.min(980/W,650/H);x.drawImage(await load(svg),(S-W*k)/2,165+(650-H*k)/2,W*k,H*k);
    let px=60;for(const d of names.slice(0,4)){x.drawImage(await load(brandOf(d,8).replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"')),px,842,84,84);x.font='600 60px Archivo';x.fillText(o.n(d),px+98,906);x.font='500 34px Archivo';x.fillText(nm(d).slice(0,11),px,968);px+=250}
    x.font='500 32px Archivo';x.fillText("fierrovector.com",60,1038);
    const b=await new Promise(r=>c.toBlob(r,"image/png")),f=new File([b],"fierro-vector-corners.png",{type:"image/png"});
    if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}
    const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Picture saved")}
  catch(e){if(e.name!=="AbortError"){console.error(e);toast("The picture didn't work. Try again.")}}
}
let raf=0,cmpAt=null;
function stopRace(){cancelAnimationFrame(raf);raf=0;const b=document.querySelector("#play");if(b)b.textContent="Race it"}
function stats(d){const T=best(),on=T.filter(t=>t.d[d]),p=people[d]||{};return{on,first:on.filter(t=>t.rows.length>1&&t.rows[0].driver===d).length,shared:on.filter(t=>t.rows.length>1).length,goals:on.filter(t=>p.goals?.[t.game+"|"+t.track]>=t.d[d].lap_time).length,set:Object.keys(p.goals||{}).length,quiz:Object.values(p.quiz||{})}}
function profile(d){
  const p=people[d]||{},S=stats(d),self=d===me,id=run;
  const h2h=self?[]:S.on.filter(t=>t.d[me]),won=h2h.filter(t=>t.d[me].lap_time<t.d[d].lap_time).length;
  (async()=>{await null;let h=0,a=0;for(const t of S.on)if(t.rows.length>1)try{const o=await holders(t.game+"|"+t.track);h+=o.n(d);a+=o.C.length}catch(e){}const e=$("#hc");if(e&&id===run)e.textContent=a?`${h} of ${a}`:"0"})();
  return`<div class="field"><div class="hero">${face(d,104)}<div><h2>${esc(nm(d))}${p.num?` ${esc(p.num)}`:""}</h2>${p.car?`<p style="margin:4px 0 0">${esc(p.car)}</p>`:""}${p.wheel?`<p class="sm" style="margin:0">${esc(p.wheel)}</p>`:""}</div></div>
  <div class="nums">${friends().length?`<div>${keptBy(d,"detail")?"<b>Private</b>":`<b id="hc">...</b>`}<span>corners held</span></div><div><b>${keptBy(d,"laps")?"Private":`${S.first} of ${S.shared}`}</b><span>fastest laps</span></div>`:`<div><b>${S.on.length}</b><span>${S.on.length===1?"track":"tracks"}</span></div><div><b>${S.quiz.length?Math.max(...S.quiz)+" of 10":"None"}</b><span>best quiz</span></div>`}<div>${self||S.set?`<b>${S.set?S.goals+" of "+S.set:"None"}</b><span>${S.set?"goals beaten":"goals set"}</span>`:`<b>${keptBy(d,"notes")?"Private":S.quiz.length?Math.max(...S.quiz):0}</b><span>best quiz of 10</span>`}</div></div></div>
  ${p.focus?`<p style="margin-top:16px"><b>Working on:</b> ${esc(p.focus)}</p>`:""}
  ${!self&&h2h.length?`<h2>You vs ${esc(nm(d))}</h2><p class="mu">You're quicker at ${won} of ${h2h.length} shared ${h2h.length===1?"track":"tracks"}</p>${h2h.map(t=>{const g=t.d[me].lap_time-t.d[d].lap_time;const x=t.d[d].locked?"div":"button";return`<${x} class="rec"${x==="div"?"":` data-c="${esc(t.game+"|"+t.track)}"`}><span>${esc(shortTrack(t.track))}</span><span class="num ${g<0?"good":"bad"}">${g<0?"-":"+"}${Math.abs(g).toFixed(3)}</span></${x}>`}).join("")}`:""}
  <h2>${self?"Your":"Personal"} bests</h2>${S.on.length?S.on.map(t=>{const l=t.d[d],g=l.lap_time-t.rows[0].lap_time;const x=l.locked?"div":"button";return`<${x} class="rec"${x==="div"?"":` data-l="${esc(l.id)}"`}><span><b>${esc(shortTrack(t.track))}</b><br><span class="mu sm">${esc(brand(l.car))}${p.quiz?.[t.game+"|"+t.track]!=null?`, quiz ${p.quiz[t.game+"|"+t.track]} of 10`:""}</span></span><span class="num">${fmt(l.lap_time)}<br><span class="mu sm">${g?"+"+g.toFixed(3):t.rows.length>1?"fastest":""}</span></span></${x}>`}).join("")+(keptBy(d,"detail")?`<p class="mu sm">${esc(nm(d))} keeps lap details private, so you can see the times but not open the laps.</p>`:""):`<p class="mu">${self?`Set your name to "${esc(me)}" in Fierro Vector on your PC, then drive a clean lap.`:keptBy(d,"laps")?`${esc(nm(d))} keeps their laps private.`:"No laps uploaded yet."}</p>`}`;
}
function bindProfile(){
  document.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{const l=byId(b.dataset.l);sel={track:key(l),a:l.id,f:l.id,b:"",s:""};zi=0;q=round=null;view="data";draw();scrollTo(0,0)});
  document.querySelectorAll("button[data-c]").forEach(b=>b.onclick=()=>{const T=best().find(t=>t.game+"|"+t.track===b.dataset.c);sel={track:b.dataset.c,a:T.d[me].id,f:T.d[me].id,b:T.d[prof].id,s:""};zi=0;q=round=null;view="cmp";draw();scrollTo(0,0)});
}
function meView(){
  if(prof&&prof!==me){M.innerHTML=`<button id="bk" style="margin:4px 0 12px">Back</button>${profile(prof)}${personBox(prof)}`;bindPerson(prof);$("#bk").onclick=()=>{prof=spc.form="";view="team";draw();scrollTo(0,0)};return bindProfile()}
  if(editing){M.innerHTML=`<h2>Edit profile</h2><form id="pf2">${infoFields()}<button class="p wide">Save</button><button type="button" class="wide" id="ec">Cancel</button></form>`;bindPhoto();$("#ec").onclick=()=>{editing=false;draw();scrollTo(0,0)};$("#pf2").onsubmit=async e=>{e.preventDefault();const r=await saveMe(readInfo());editing=false;draw();scrollTo(0,0);toast(savedMsg(r))};return}
  const n=laps.filter(l=>l.driver===me).length;
  M.innerHTML=profile(me)+`<button class="wide" id="ed" style="margin-top:0">Edit profile</button>
  <h2>Look</h2><div class="seg" role="group" aria-label="Look">${["Auto","Light","Dark"].map(x=>`<button data-look="${x.toLowerCase()}" aria-pressed="${x.toLowerCase()===look.now()}">${x}</button>`).join("")}</div><p class="mu sm">Auto follows your phone.</p>
  <h2>Help</h2><details style="margin:0"><summary>How to use Fierro Vector</summary>${HOW}</details>${standalone?"":`<details style="margin:0"><summary>Put it on your Home Screen</summary><p class="mu">${iOS?"In Safari, tap Share, then Add to Home Screen.":"In your browser menu, tap Add to Home screen."}</p>${installEvt?`<button class="p" id="ins">Install</button>`:""}</details>`}
  <h2>Privacy</h2><button class="pace" id="pvo" style="margin:0"><span><b>What people can see</b><br><span class="mu sm">Sharing, and a copy of your data</span></span><span aria-hidden="true">&#8250;</span></button>
  <h2>Account</h2>${signed()?acctBox(n):`${DEMO?"":`<div class="fix"><h3>Set up your account</h3><p>Sign in on any phone with your email. No code from your PC, and no more PIN.</p><button class="p" id="mk" style="margin-top:8px">Set up</button></div>`}<div><p><b>${n?"Connected to your PC":"Waiting for your first lap"}</b><br><span class="mu sm">Signed in as ${esc(me)}, the name on your PC</span></p>
  <details style="margin:0"><summary>Change PIN</summary><form id="cp"><label for="c0">Current PIN</label><input id="c0" ${PIN}><label for="c1">New PIN, 4 to 8 numbers</label><input id="c1" ${PIN}><p class="sm bad" id="cpe" role="alert"></p><button class="wide">Change PIN</button></form></details>
  <button id="sw" class="wide">Sign out</button><button id="out" class="wide">Disconnect this phone</button><p class="mu sm">Neither one deletes your account or laps.</p></div>`}`;
  bindProfile();document.querySelectorAll("[data-look]").forEach(b=>b.onclick=()=>{look.set(b.dataset.look);document.querySelectorAll("[data-look]").forEach(x=>x.setAttribute("aria-pressed",x===b))});$("#ed").onclick=()=>{editing=true;draw();scrollTo(0,0)};$("#pvo").onclick=()=>{view="priv";draw();scrollTo(0,0)};
  const unsent=async b=>{const r=await pushMe();if(r===true||b.dataset.sure)return false;b.dataset.sure="1";b.textContent="Changes not synced yet. Tap again to lose them";return true};
  if($("#ins"))$("#ins").onclick=async()=>{const e=installEvt;installEvt=null;e.prompt();await e.userChoice;draw()};
  if(signed())return bindAcct(unsent);if($("#mk"))$("#mk").onclick=()=>{making=true;draw();scrollTo(0,0)};
  $("#sw").onclick=async e=>{if(await unsent(e.target))return;for(const k of["dirty","me","pin"])ls.del(k);me=pin="";await pullPeople();draw();scrollTo(0,0)};
  $("#cp").onsubmit=async e=>{e.preventDefault();const a=$("#c0").value,b=$("#c1").value;try{const r=await rpc("ps_member_pin",{p_code:code,p_driver:me,p_pin:a,p_new:b});if(r.status==="ok"){pin=b;ls.set("pin",b);pushMe();draw();toast("PIN changed")}else $("#cpe").textContent=r.status==="none"?"Your sign-in hasn't synced yet. Try again when you have signal.":pinErr(r.status)}catch(x){$("#cpe").textContent="Unable to connect, so your PIN didn't change. Check your signal and try again."}};
  let armed=false;$("#out").onclick=async e=>{if(await unsent(e.target))return;if(!armed&&!e.target.dataset.sure){armed=true;$("#out").textContent="Tap again to disconnect";return}await forget();draw()};
}
const acctBox=n=>`<p><b>${esc(acct)}</b><br><span class="mu sm">${n?"Connected to your PC":"Waiting for your first lap"} as ${esc(me)}</span></p><div id="pp"></div><p><a href="../get/" style="color:var(--acc);font-weight:600">Get the PC app</a></p>
  <h3 style="margin-top:18px">Where you're signed in</h3><div id="dv"><p class="mu sm">Checking</p></div>
  <details><summary>Change email</summary><form id="af0">${mailBox("a5")}${pwBox("a6","Password","current-password")}<p class="sm bad" id="ae0" role="alert"></p><button class="wide go2">Change email</button></form></details>
  <details style="margin:0"><summary>Change password</summary><form id="af1"><input type="text" name="email" autocomplete="username" value="${esc(acct)}" hidden>${pwBox("a0","Current password","current-password")}${pwBox("a1","New password, 8 characters or more","new-password",8)}<p class="mu sm">This signs you out everywhere except here.</p><p class="sm bad" id="ae1" role="alert"></p><button class="wide go2">Change password</button></form></details>
  <details style="margin:0"><summary>Get a new recovery code</summary><form id="af2"><p class="mu sm">Your old code stops working.</p>${pwBox("a2","Password","current-password")}<p class="sm bad" id="ae2" role="alert"></p><button class="wide go2">Get a new code</button></form></details>
  ${info?.owner?"":`<details style="margin:0"><summary>Delete account</summary><form id="af3"><p class="mu sm">This deletes your sign-in, profile, goals, notes and setups for good. Laps saved on your PC stay there. ${friends().length?"":"Your laps online are deleted too."}</p><label class="ck"${friends().length?"":" hidden"}><input type="checkbox" id="a4"> Also delete my laps online</label>${pwBox("a3","Password","current-password")}<p class="sm bad" id="ae3" role="alert"></p><button class="wide go2 bad">Delete my account</button></form></details>`}
  <button id="sw" class="wide">Sign out</button>`;
const agoText=t=>{const m=(Date.now()-new Date(t))/6e4;return m<10?"Active now":m<60?Math.round(m)+" minutes ago":m<1440?(h=>h+(h===1?" hour ago":" hours ago"))(Math.round(m/60)):(d=>d+(d===1?" day ago":" days ago"))(Math.round(m/1440))};
// The owner's list: who's asking to get in, and who's in. Pick whose laps are theirs, since some people race under another name.
function paintPeople(){const E=$("#pp");if(!E||!info?.owner)return;const W=info.people.filter(p=>!p.driver);
  E.innerHTML=`<button class="pace" id="own1" style="margin:8px 0 14px"><span><b>Owner page</b><span class="mu"> ${info.reports?`${info.reports} ${info.reports===1?"report":"reports"} to read`:"sign-ups, laps and problems"}</span></span><span aria-hidden="true">&#8250;</span></button>`+(W.length?`<div class="fix"><h3>Waiting to get in</h3><p class="mu sm">Emails aren't checked, so only let in people you know.</p>${W.map((p,i)=>{const same=info.free.find(d=>d.toLowerCase()===p.name.toLowerCase());return`<div class="ask" data-id="${esc(p.id)}"><p><b>${esc(p.name)}</b><br><span class="mu sm">${esc(p.email)}</span></p><label for="as${i}">Where they go</label><select id="as${i}"><option value="*">A private space of their own</option>${same?"":`<option value="${esc(p.name)}">In my space, no laps yet</option>`}${info.free.map(d=>`<option value="${esc(d)}"${d===same?" selected":""}>In my space, with ${esc(d)}'s laps</option>`).join("")}</select><div class="btns"><button class="p" data-in>Let in</button><button data-no>Turn away</button></div></div>`}).join("")}</div>`:"");
  $("#own1").onclick=()=>{view="owner";draw();scrollTo(0,0)};
  const act=async(b,d)=>{b.disabled=true;const id=b.closest("[data-id]").dataset.id,own=d==="*",who=info.people.find(p=>p.id===id)?.name;try{const r=await rpc("ps_account_decide",{p_token:pin,p_id:id,p_driver:own?who:d,p_own:own});if(r.status!=="ok"&&r.status!=="gone"){b.disabled=false;return toast(SAY[r.status]||NONET)}toast(d?`${own?who:d} is in`:"Turned away");await checkIn();await pullPeople();paintPeople()}catch(e){b.disabled=false;toast(NONET)}};
  E.querySelectorAll("[data-in]").forEach(b=>b.onclick=()=>act(b,b.closest(".ask").querySelector("select").value));
  E.querySelectorAll("[data-no]").forEach(b=>b.onclick=()=>{if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tap again";return}act(b,null)})}
const gone=async()=>{await forget();note="You were signed out. Sign in again.";draw()};
async function paintDevices(){const id=run;try{const r=await rpc("ps_account_me",{p_token:pin});if(id!==run||!$("#dv"))return;const was=info?.owner;info=r;dot();if(!!was!==!!r.owner)return draw();paintPeople();
    $("#dv").innerHTML=r.devices.map(x=>`<div class="rec"><span><b>${esc(x.device||"Phone")}</b><br><span class="mu sm">${x.here?"This one":agoText(x.last_at)}</span></span>${x.here?"":`<button data-x="${esc(x.id)}" aria-label="Sign out ${esc(x.device||"phone")}">Sign out</button>`}</div>`).join("");
    document.querySelectorAll("[data-x]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await rpc("ps_account_out",{p_token:pin,p_id:b.dataset.x});toast("Signed out there");paintDevices()}catch(e){b.disabled=false;toast(NONET)}})}
  catch(e){if(e.gone)return gone();if($("#dv"))$("#dv").innerHTML=`<p class="mu sm">Unable to load this right now.</p>`}}
function bindAcct(unsent){
  bindEyes();paintPeople();paintDevices();
  $("#sw").onclick=async e=>{if(await unsent(e.target))return;const t=pin;await forget();draw();scrollTo(0,0);rpc("ps_account_out",{p_token:t}).catch(()=>{})};
  onForm("#af0","#ae0",async()=>{const r=await rpc("ps_account_email",{p_token:pin,p_password:$("#a6").value,p_new:$("#a5").value});if(r.status!=="ok")return r.status==="wrong"?"That password isn't right. Try again.":r.status==="taken"?"Another account uses that email.":SAY[r.status];acct=r.email;ls.set("acct",acct);draw();toast("Email changed")});
  onForm("#af1","#ae1",async()=>{const r=await rpc("ps_account_password",{p_token:pin,p_password:$("#a0").value,p_new:$("#a1").value});if(r.status!=="ok")return r.status==="wrong"?"That isn't your current password. Try again.":SAY[r.status];draw();toast("Password changed")});
  onForm("#af2","#ae2",async()=>{const r=await rpc("ps_account_recovery",{p_token:pin,p_password:$("#a2").value});if(r.status!=="ok")return r.status==="wrong"?"That password isn't right. Try again.":SAY[r.status];recov=r.recovery;draw();scrollTo(0,0)});
  if($("#af3"))onForm("#af3","#ae3",async()=>{const r=await rpc("ps_account_delete",{p_token:pin,p_password:$("#a3").value,p_laps:$("#a4").checked});if(r.status!=="ok")return r.status==="wrong"?"That password isn't right. Try again.":SAY[r.status];await forget();draw();scrollTo(0,0);toast("Account deleted")});
}
function bind(){
  const t=$("#st");if(t)t.onchange=()=>{pickC=null;sel={track:t.value,a:"",b:"",s:""};zi=0;q=round=null;draw()};
  document.querySelectorAll("select[data-w]").forEach(s=>s.onchange=()=>{sel[s.dataset.w]=s.value;zi=0;q=round=null;draw()});
}
function mineHere(){const p=mine(),g=p.goals?.[sel.track],others=Object.keys(people).filter(d=>d!==me&&people[d].notes?.[sel.track]);
  return`<form class="sect" id="gf"><h3>Your notes for this track</h3><label for="gl">Goal lap time</label><input id="gl" autocomplete="off" placeholder="1:50.000" value="${g?fmt(g):""}"><label for="gn">Notes</label><textarea id="gn" rows="3" maxlength="500" placeholder="What to remember next time">${esc(p.notes?.[sel.track]||"")}</textarea><p class="sm bad" id="ge" role="alert"></p><button class="p wide">Save</button>${others.map(d=>`<p style="margin-top:14px"><b style="color:${col(d)}">${esc(nm(d))}</b><br>${esc(people[d].notes[sel.track])}</p>`).join("")}</form>`}
function bindHere(){$("#gf").onsubmit=async e=>{e.preventDefault();const v=$("#gl").value.trim(),t=v?parseT(v):null;if(v&&!t){$("#ge").textContent="Write the time like 1:50.000";$("#gl").focus();return}$("#ge").textContent="";const goals={...mine().goals},notes={...mine().notes},n=$("#gn").value.trim();if(t)goals[sel.track]=t;else delete goals[sel.track];if(n)notes[sel.track]=n;else delete notes[sel.track];toast(savedMsg(await saveMe({goals,notes})))}}
// ---- Everything recorded about one lap
let dtab="charts";
const F=c=>Math.round(c*1.8+32),nice=(v,d=0)=>v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}),secT=t=>t>=60?fmt(t):t.toFixed(3);
const isNum=v=>typeof v==="number"&&Number.isFinite(v),four=a=>Array.isArray(a)&&a.length===4&&a.every(isNum);
// Between gears the game reports neutral for a moment, so hold the last gear instead.
const gears=g=>{let k=g.gear.find(x=>x>0)||0;return g.gear.map(x=>x>0?k=x:k)};
function dataView(g){
  const l=byId(sel.f),m=l.last?{}:g.meta,own=l.driver===me,home=l.last?laps.find(x=>"last:"+x.id===l.id):l,p=own?cache.get(home.id+"|"+home.rev)?.meta.practice:null,nms=names(g),gr=gears(g);
  const lostAt=j=>p?.corners?.find(c=>c.n===nms.full[j])?.lost,anyLost=g.zones.some((_,j)=>isNum(lostAt(j)));
  const cell=(n,v,x="")=>`<div><span>${n}</span><b>${v}</b>${x?`<span>${x}</span>`:""}</div>`,S=Array.isArray(m.sectors)&&m.sectors.length===3&&m.sectors.every(isNum)?m.sectors:null;
  const T=four(m.tyre_temp),P=four(m.tyre_psi),W=four(m.tyre_wear),tires=T||P||W?`<h3>Tires</h3><div class="tires">${["Front left","Front right","Rear left","Rear right"].map((n,i)=>{const v=[T&&F(m.tyre_temp[i])+"°F",P&&m.tyre_psi[i].toFixed(1)+" psi",W&&Math.round(m.tyre_wear[i]*100)+"% tread left"].filter(Boolean);return`<div><span>${n}</span><b>${v[0]}</b>${v.slice(1).map(x=>`<span>${x}</span>`).join("")}</div>`}).join("")}</div><p class="mu sm">${[T&&"Temperature is the average over the lap.",(P||W)&&`${P&&W?"Pressure and tread are":P?"Pressure is":"Tread is"} from the end of it.`].filter(Boolean).join(" ")}</p>`:"";
  const fuel=[isNum(m.fuel_used)&&cell("Fuel used",nice(m.fuel_used/3.78541,2)+" gal"),isNum(m.ve_used)&&cell("Energy used",(m.ve_used*100).toFixed(1)+"%"),isNum(m.fuel_cap)&&cell("Tank size",nice(m.fuel_cap/3.78541,1)+" gal")].filter(Boolean).join("");
  const sky=[isNum(m.air)&&cell("Air",F(m.air)+"°F"),isNum(m.road)&&cell("Track",F(m.road)+"°F"),isNum(m.wet)&&cell("Surface",m.wet>.02?Math.round(m.wet*100)+"% wet":"Dry"),typeof m.kind==="string"&&m.kind&&cell("Session",esc(m.kind[0].toUpperCase()+m.kind.slice(1)),isNum(m.recorded_at)?new Date(m.recorded_at*1e3).toLocaleDateString([],{month:"short",day:"numeric",year:"numeric"}):"")].filter(Boolean).join("");
  const R=p?.session?.laps||[],runs=p?.runs||[],day=t=>new Date(t*1e3).toLocaleDateString([],{month:"short",day:"numeric"});
  const panes={
    charts:chart("Speed",[{v:g.spd.map(v=>v*.621371),c:"var(--ink)"}],150," mph")+chart("Gas",[{v:g.thr.map(v=>v*100),c:"var(--gr)"}],90,"%")+chart("Brake",[{v:g.brk.map(v=>v*100),c:"var(--rd)"}],90,"%")+chart("Gear",[{v:gr,c:"var(--ink)"}],90,"")+(g.rpm?chart("Engine speed",[{v:g.rpm,c:"var(--ink)"}],100," rpm"):"")+(g.str?chart("Steering (up is right)",[{v:g.str.map(v=>v*100),c:"var(--ink)"}],100,"%"):"")+`<p class="mu sm">Left is the start of the lap, right is the finish. Drag on a chart to move around the lap.</p>`,
    corners:g.zones.length?`<table class="tb"><thead><tr><th scope="col">Corner</th><th scope="col">Brake</th><th scope="col">Slowest</th><th scope="col">Gear</th><th scope="col">Time</th>${anyLost?'<th scope="col">Lost</th>':""}</tr></thead><tbody>${g.zones.map((z,j)=>{const f=facts(g,z),x=lostAt(j);return`<tr><th scope="row"><button data-c="${j}" aria-label="Study ${esc(nms.full[j])}">${esc(nms.full[j].replace(/^Corner /,""))}</button></th><td>${f.dist>3?ft(f.dist)+" ft":"None"}</td><td>${mph(f.min)} mph</td><td>${f.gear}</td><td>${f.time.toFixed(2)}</td>${anyLost?`<td class="${x>=.02?"bad":"mu"}">${isNum(x)?Math.abs(x)<.005?"0.00":(x>0?"+":"-")+Math.abs(x).toFixed(2):""}</td>`:""}</tr>`}).join("")}</tbody></table><p class="mu sm">Brake is how far before the slowest point. Time is in seconds.${anyLost?" Lost is your usual loss against your best. A minus means you're usually quicker there than on your best lap.":""} Tap a corner to study it.</p>`:`<p class="mu">No slow corners found on this lap.</p>`,
    car:tires||fuel||sky?`${tires}${fuel?`<h3>Fuel</h3><div class="facts">${fuel}</div>`:""}${sky?`<h3>Conditions</h3><div class="facts">${sky}</div>`:""}`:`<p class="mu">Your PC didn't save tire or fuel numbers for this lap.${l.last?" It keeps them for your best lap, so pick that one above.":""}</p>`,
    laps:R.length||runs.length?`${R.length?`<h3>Last run, ${day(p.session.at)}</h3><div class="list" style="--w:58px">${R.map(x=>`<div class="ln${x.ok?"":" out"}"><span class="mu">Lap ${+x.no}</span><b class="num">${fmt(x.t)}</b><span class="mu sm">${!x.ok?"Doesn't count":x.best?"Your best":x.at_worst?`+${(+x.lost).toFixed(2)}s at ${esc(x.at_worst)}`:""}</span></div>`).join("")}</div>`:""}${runs.length?`<h3>Your runs here</h3><table class="tb"><thead><tr><th scope="col">Date</th><th scope="col">Laps</th><th scope="col">Best</th><th scope="col">Average</th></tr></thead><tbody>${runs.slice().reverse().map(x=>`<tr><th scope="row">${day(x.at)}</th><td>${+x.laps}</td><td>${fmt(x.best)}</td><td>${fmt(x.avg)}</td></tr>`).join("")}</tbody></table>`:""}`:`<p class="mu">${own?"Your lap list shows up here after a few clean laps in this car.":"Only your own lap list shows here."}</p>`};
  panes.laps+=mineHere();
  M.innerHTML=`<div class="field">${pickTrack()}<div style="margin-top:12px">${pickLap("sf","Lap","f")}</div>${S?`<div class="stats" style="margin-top:14px">${S.map((t,i)=>`<div><span>Sector ${i+1}</span><b class="num">${secT(t)}</b></div>`).join("")}</div>`:""}${mapSVG(g,{zones:g.zones,names:nms.short,c1:col(l.driver)})}
  <input type="range" id="sc" min="0" max="${N-1}" value="0" aria-label="Move around the lap"><p id="rd" class="mu sm num" style="margin:0"></p><div class="now">${["mph","gear","rpm","gas","brake","steer"].map((n,i)=>`<div><b id="n${i}">-</b><span>${n}</span></div>`).join("")}</div></div>
  <div class="seg four" role="group" aria-label="Show">${[["charts","Charts"],["corners","Corners"],["car","Tires &amp; fuel"],["laps","Laps"]].map(([k,n])=>`<button data-tab="${k}" aria-pressed="${k===dtab}">${n}</button>`).join("")}</div>${Object.keys(panes).map(k=>`<div class="pane" data-pane="${k}"${k===dtab?"":" hidden"}>${panes[k]}</div>`).join("")}`;
  bind();
  document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{dtab=b.dataset.tab;document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-pressed",x===b));document.querySelectorAll("[data-pane]").forEach(x=>x.hidden=x.dataset.pane!==dtab)});
  bindHere();
  document.querySelectorAll(".tb [data-c]").forEach(b=>b.onclick=()=>{zi=+b.dataset.c;sel.s=l.id;mode="guide";q=round=null;view="study";draw();scrollTo(0,0)});
  const set=(i,v)=>$("#n"+i).textContent=v,turn=v=>Math.abs(v)<.01?"0%":Math.round(Math.abs(v)*100)+"% "+(v>0?"R":"L");
  scrub(i=>`${fmt(g.t[i])} into the lap`,i=>{set(0,mph(g.spd[i]));set(1,gr[i]);set(2,g.rpm?nice(Math.round(g.rpm[i])):"-");set(3,Math.round(g.thr[i]*100)+"%");set(4,Math.round(g.brk[i]*100)+"%");set(5,g.str?turn(g.str[i]):"-")});
}
function cmpView(a,b){
  const A=byId(sel.a),B=byId(sel.b);
  if(!b){M.innerHTML=`<div class="field">${pickTrack()}${mapSVG(a,{zones:a.zones})}</div><h2>Only one lap here</h2><p class="mu">Drive a few more clean laps here and you can race your last one against your best.</p>`;bind();return}
  const nA=A.driver===me?A.last?"Your last lap":"Your best":nm(A.driver),nB=B.driver===me?B.last?"Your last lap":"Your best":nm(B.driver),who=B.driver===me?B.last?"your last lap":"your best lap":nm(B.driver),df=a.t.map((t,i)=>t-b.t[i]);
  const ls2=b.zones.map((z,j)=>({j,...why(a,b,z)})).filter(x=>x.loss>.03).sort((x,y)=>y.loss-x.loss).slice(0,5);
  const cA=col(A.driver),cB=A.driver===B.driver?"var(--alt)":col(B.driver);
  M.innerHTML=`<div class="field">${pickTrack()}<div class="two">${pickLap("sa",`<i class="sw1" style="background:${cA}"></i>This lap`,"a",1)}${pickLap("sb",`<i class="sw1" style="border:3px solid ${cB}"></i>Against`,"b",1)}</div>
  ${mapSVG(b,{zones:b.zones,names:names(b).short,c1:cA,c2:cB,col:i=>{const d=df[Math.min(N-1,i+18)]-df[Math.max(0,i-18)];return d>.015?"var(--lose)":d<-.015?"var(--gain)":""}})}
  <div class="race"><button class="p" id="play">Race it</button><p id="rd" class="num"></p></div><input type="range" id="sc" min="0" max="${N-1}" value="${cmpAt||0}" aria-label="Move around the lap">
  <p class="sm mu">Red is time lost. Green is time gained.</p></div>
  <h2>${A.lap_time>B.lap_time?`${(A.lap_time-B.lap_time).toFixed(3)}s to find`:"Where time is still lost"}</h2><div class="list" style="--w:${names(b).short.every((x,j)=>x||/^(Before|After)/.test(names(b).full[j]))?"74px":"112px"}">${ls2.length?ls2.map(x=>`<button class="ln" data-z="${x.j}"><b>${esc(names(b).full[x.j])}</b><span class="mu">${x.w.length?esc(x.w[0][0].toUpperCase()+x.w[0].slice(1)):x.head}</span><span class="num bad">+${x.loss.toFixed(2)}s</span></button>`).join(""):`<p class="mu">This lap doesn't lose much to ${esc(who)} at any one corner.</p>`}</div>
  <details class="more"><summary>Speed, brake and gas charts</summary>${chart("Gap (up is time lost)",[{v:df,c:"var(--ink)"}],100,"s")}${chart("Speed",[{v:b.spd.map(v=>v*.621371),c:cB},{v:a.spd.map(v=>v*.621371),c:cA}],150," mph")}${chart("Brake",[{v:b.brk.map(v=>v*100),c:cB},{v:a.brk.map(v=>v*100),c:cA}],90,"%")}${chart("Throttle",[{v:b.thr.map(v=>v*100),c:cB},{v:a.thr.map(v=>v*100),c:cA}],90,"%")}<button class="tx" id="one">See all the data from this lap</button></details>`;
  // The other car is drawn where it was at the same moment on the clock, like a ghost.
  const at=mapSVG.at,idx=(g,t)=>{let l=0,h=N-1;while(l<h){const m=(l+h)>>1;g.t[m]<t?l=m+1:h=m}return l};
  bind();$("#one").onclick=()=>{sel.f=sel.a;view="data";draw();scrollTo(0,0)};
  scrub(i=>`${df[i]>=0?"+":"-"}${Math.abs(df[i]).toFixed(2)}s, ${mph(a.spd[i])} vs ${mph(b.spd[i])} mph`,i=>{const p=at(b,idx(b,a.t[i])),q=at(a,i);$("#dot2").setAttribute("transform",`translate(${p[0]} ${p[1]})`);$("#dot2").setAttribute("visibility","visible");$("#dot").setAttribute("transform",`translate(${q[0]} ${q[1]})`)});
  $("#play").onclick=()=>{if(raf)return stopRace();const r=$("#sc");if(+r.value>=N-2)r.value=0;$("#play").textContent="Pause";let t=a.t[+r.value],last=performance.now();
    const go=now=>{t+=Math.min(.1,(now-last)/1000)*3;last=now;const i=idx(a,t);r.value=i;r.oninput();if(i>=N-1)return stopRace();raf=requestAnimationFrame(go)};raf=requestAnimationFrame(go)};
  cmpAt=null;
  document.querySelectorAll(".ln[data-z]").forEach(x=>x.onclick=()=>{const r=$("#sc");r.value=b.zones[+x.dataset.z].i;r.oninput();$(".map").scrollIntoView({behavior:"smooth",block:"center"})});
}
function ask(g){
  const c=[];g.zones.forEach((z,j)=>{const f=facts(g,z);c.push({j,k:"gear",a:f.gear},{j,k:"min",a:Math.round(mph(f.min)/5)*5});if(f.dist>15)c.push({j,k:"brake",a:Math.round(f.dist*3.28084/50)*50})});
  const p=c.filter(x=>!q||x.j!==q.j||x.k!==q.k),n=p[Math.floor(Math.random()*p.length)];
  const step=n.k==="gear"?1:n.k==="min"?10:n.a>400?150:100,lo=n.k==="gear"?1:n.k==="min"?20:50,hi=n.k==="gear"?7:999;
  // Four evenly spaced choices with the right one in a random place, staying inside sensible limits.
  const spots=[0,1,2,3].filter(k=>n.a-k*step>=lo&&n.a+(3-k)*step<=hi),k0=spots.length?spots[Math.floor(Math.random()*spots.length)]:0;
  const o=[0,1,2,3].map(i=>n.a+(i-k0)*step);const say=v=>n.k==="gear"?ord(v)+" gear":n.k==="min"?v+" mph":v?v+" ft":"Under 25 ft";
  return{...n,o,say,done:null,text:n.k==="gear"?"What gear at the slowest point?":n.k==="min"?"About how slow does it get?":"How far before the slowest point does braking start?"};
}
// ---- Braking points, drawn from the laps themselves
// The sim reports how far the car is from the middle of the road and where the edge is on its side.
// The edge on the far side is taken as the same distance, so that side is close but not exact.
function road(g){
  if(!g.lat)return null;const W=i=>(i+N)%N,c=[],o=[];
  for(let i=0;i<N;i++){const dx=g.x[W(i+1)]-g.x[W(i-1)],dz=g.z[W(i+1)]-g.z[W(i-1)],n=Math.hypot(dx,dz)||1,nx=-dz/n,nz=dx/n;c[i]=[g.x[i]-nx*g.lat[i],g.z[i]-nz*g.lat[i]];o[i]=[nx,nz]}
  const hw=g.edge.map((_,i)=>{const a=[];for(let j=-4;j<=4;j++)a.push(Math.abs(g.edge[W(i+j)]));return Math.min(12,Math.max(3.5,a.sort((x,y)=>x-y)[4]))});
  return{c,o,hw};
}
function brakes(g){return g.zones.map((z,j)=>{const f=facts(g,z);let off=f.brake;if(off!==null)for(let i=f.brake,miss=0;i<=Math.min(N-1,f.mi+6)&&miss*g.L/N<25;i++)if(g.brk[i]>.1){off=i;miss=0}else miss++;
  let mx=0;if(off!==null)for(let i=f.brake;i<=off;i++)mx=Math.max(mx,g.brk[i]);return{j,z,f,off,mx}}).filter(b=>b.f.brake!==null&&b.f.dist>12)}
// Where the road starts to bend: the first spot after the braking point that points 5 degrees away from the straight.
function bend(g,R,b){const P=R?R.c:g.x.map((x,i)=>[x,g.z[i]]),w=3,h=i=>{const p=P[Math.max(0,i-w)],q=P[Math.min(N-1,i+w)];return Math.atan2(q[1]-p[1],q[0]-p[0])},h0=h(b.f.brake),off=i=>Math.abs(Math.atan2(Math.sin(h(i)-h0),Math.cos(h(i)-h0)));
  for(let i=b.f.brake+1;i<b.f.mi-3;i++)if(off(i)>.087&&off(i+2)>.087&&off(i+3)>.087)return(i-b.f.brake)*g.L/N>12?i:null;return null}
// Every driver's brake pedal over the same stretch of road, one row each, first to brake on top.
function brakeRows(g,b,D,turn){
  const m=g.L/N,end=b.f.mi*m,feet=d=>ft(b.f.dist)-Math.sign(d.d)*ft(Math.abs(d.d)),A=D.slice().sort((x,y)=>x.at-y.at),x0=A[0].at-25,x1=Math.max(end,...D.map(d=>d.mi*m))+12,X=d=>(d-x0)/(x1-x0)*360,f1=v=>v.toFixed(1),RH=74,H=A.length*RH+26;let o="";
  const gap=(x1-x0)*3.28084,step=gap>900?200:gap>350?100:50;
  for(let q=0;;q+=step){const x=X(end-q*.3048);if(x<12)break;o+=`<line x1="${f1(x)}" x2="${f1(x)}" y1="0" y2="${H-22}" stroke="var(--rule)"/><text x="${f1(Math.min(x,350))}" y="${H-6}" text-anchor="middle" font-size="12" fill="var(--soot)">${q}</text>`}
  A.forEach((d,k)=>{const y=(k+1)*RH-6,h=42,P=[];d.raw.d.forEach((v,i)=>{if(v>=x0&&v<=x1)P.push(f1(X(v))+" "+f1(y-d.raw.brk[i]*h))});if(!P.length)return;const xs=P[0].split(" ")[0],xe=P[P.length-1].split(" ")[0],bx=X(d.at);
    o+=`<path d="M${xs} ${y}L${P.join("L")}L${xe} ${y}Z" fill="${d.c}" fill-opacity=".22"/><path d="M${P.join("L")}" fill="none" stroke="${d.c}" stroke-width="2" stroke-linejoin="round"/><line x1="${f1(bx)}" x2="${f1(bx)}" y1="${y-h-4}" y2="${y+4}" stroke="${d.c}" stroke-width="3"/><text x="2" y="${y-h-10}" font-size="14" fill="${d.c}">${esc(d.n)}</text><text x="358" y="${y-h-10}" text-anchor="end" font-size="13" fill="var(--soot)">${feet(d)} ft at ${mph(d.v)} mph</text>`});
  if(turn!==null)A.forEach((_,k)=>{const y=(k+1)*RH-6;o+=`<line x1="${f1(X(turn*m))}" x2="${f1(X(turn*m))}" y1="${y-46}" y2="${y+4}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 4"/>`});
  return`<svg viewBox="0 0 360 ${H}" role="img" aria-label="${esc(A.map(d=>`${d.n}: brake ${feet(d)} feet before the slowest point`).join(". "))}">${o}</svg>`}
function cornerSVG(g,R,b,mates,you="You",turn=null){
  const m=g.L/N,a=Math.max(0,b.f.brake-Math.round(55/m)),e=Math.min(N-1,Math.max(b.f.mi+Math.round(60/m),(b.f.thr??b.f.mi)+Math.round(45/m)));
  const i0=Math.max(1,b.f.brake),ang=Math.atan2(g.z[i0+2]-g.z[i0-2],g.x[i0+2]-g.x[i0-2]),r=-Math.PI/2-ang,co=Math.cos(r),si=Math.sin(r),rot=(x,z)=>[x*co-z*si,x*si+z*co];
  const side=(i,k)=>rot(R.c[i][0]+R.o[i][0]*R.hw[i]*k,R.c[i][1]+R.o[i][1]*R.hw[i]*k),L=[],Q=[],car=[];
  for(let i=a;i<=e;i++){L.push(side(i,-1));Q.push(side(i,1));car.push(rot(g.x[i],g.z[i]))}
  const all=L.concat(Q),x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0])),y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1])),k=Math.min(200/(x1-x0),290/(y1-y0),2.6),H=(y1-y0)*k+36,ox=(360-(x1-x0)*k)/2,T=q=>[(q[0]-x0)*k+ox,(q[1]-y0)*k+18],f1=v=>v.toFixed(1),pt=q=>T(q).map(f1).join(" ");
  const across=(i,c,w,ext,d)=>{const u=T(side(i,-ext)),v=T(side(i,ext));return`<line x1="${f1(u[0])}" y1="${f1(u[1])}" x2="${f1(v[0])}" y2="${f1(v[1])}" stroke="${c}" stroke-width="${w}"${d?` stroke-dasharray="${d}"`:""}/>`};
  let o=`<polygon points="${L.concat(Q.slice().reverse()).map(pt).join(" ")}" fill="var(--road)"/><polyline points="${L.map(pt).join(" ")}" fill="none" stroke="var(--edge)" stroke-width="1.5"/><polyline points="${Q.map(pt).join(" ")}" fill="none" stroke="var(--edge)" stroke-width="1.5"/>`;
  for(let q=1;q*30.48<b.f.dist-4;q++){const i=Math.round(b.f.mi-q*30.48/m);if(i>a)o+=across(i,"var(--hint)",1,1,"2 5")}
  for(let i=a;i<e;i++){const u=T(car[i-a]),v=T(car[i-a+1]),c=g.brk[i]>.1?"var(--rd)":g.thr[i]>.5?"var(--gr)":"var(--ink)";o+=`<line x1="${f1(u[0])}" y1="${f1(u[1])}" x2="${f1(v[0])}" y2="${f1(v[1])}" stroke="${c}" stroke-width="${g.brk[i]>.1?3+2*g.brk[i]:2.5}" stroke-linecap="round"/>`}
  for(const t of mates)if(t.i>a&&t.i<e)o+=across(t.i,t.c,3,1.12);
  o+=across(b.f.brake,"var(--rd)",4,1.12);
  if(turn!==null&&turn>a)o+=across(turn,"var(--ink)",1.5,1.12,"3 4");
  const marks=[[b.f.brake,mates.length?esc(you):"Brake","var(--rd)",`${mph(b.f.entry)} mph`],...mates.filter(t=>t.i>a&&t.i<e).map(t=>[t.i,esc(t.n),t.c,`${mph(t.v)} mph`]),[b.f.mi,`${mph(b.f.min)} mph`,"var(--ink)",`${ord(b.f.gear)} gear`]];
  if(b.f.thr!==null&&b.f.thr<=e&&b.f.thrDist>18)marks.push([b.f.thr,"Gas","var(--gr)",""]);
  const pm=T(rot(g.x[b.f.mi],g.z[b.f.mi]));o+=`<circle cx="${f1(pm[0])}" cy="${f1(pm[1])}" r="6" fill="var(--tag)" stroke="var(--ink)" stroke-width="2"/>`;
  // Labels sit beside the road, on whichever side has clear space.
  const pts=[];for(let i=0;i<L.length;i+=2)pts.push(T(L[i]),T(Q[i]),T(car[i]));const used=[];
  for(const[i,t,c,u]of marks){const w=Math.max(t.length*8,u.length*6.5)+6,h=u?30:17;let best=null;const p=T(rot(g.x[i],g.z[i]));
    for(let r2=26;r2<150;r2+=6)for(let q=0;q<16;q++){const cx=p[0]+Math.cos(q*Math.PI/8)*(r2+w/2),cy=p[1]+Math.sin(q*Math.PI/8)*(r2+h/4),B=[cx-w/2,cy-h/2,cx+w/2,cy+h/2];
      if(B[0]<2||B[2]>358||B[1]<0||B[3]>H)continue;if(pts.some(z=>z[0]>B[0]-5&&z[0]<B[2]+5&&z[1]>B[1]-4&&z[1]<B[3]+4)||used.some(z=>z[0]<B[2]&&z[2]>B[0]&&z[1]<B[3]&&z[3]>B[1]))continue;
      const d=Math.hypot(cx-p[0],cy-p[1]);if(!best||d<best.d)best={d,B,cx,cy}}
    if(!best)continue;used.push(best.B);const ex=Math.max(best.B[0],Math.min(best.B[2],p[0])),ey=Math.max(best.B[1],Math.min(best.B[3],p[1]));
    o+=`<line x1="${f1(p[0])}" y1="${f1(p[1])}" x2="${f1(ex)}" y2="${f1(ey)}" stroke="${c}" stroke-width="1" stroke-opacity=".5"/><text x="${f1(best.cx)}" y="${f1(best.B[1]+14)}" text-anchor="middle" font-size="15" fill="${c}">${t}</text>${u?`<text x="${f1(best.cx)}" y="${f1(best.B[1]+28)}" text-anchor="middle" font-size="13" fill="var(--soot)">${u}</text>`:""}`}
  return`<svg viewBox="0 0 360 ${H.toFixed(0)}" role="img" aria-label="Close-up of corner ${b.j+1}. Brake at ${mph(b.f.entry)} mph, ${ft(b.f.dist)} feet before the slowest point.">${o}</svg>`;
}
// The road up close at one corner, with friends' brake points if they've driven here.
async function closeUp(g,b,z,l){
  const id=run,j=zi,mates=[];let R=road(g);for(const r of onTrack()){if(R)break;try{R=road(await load(r))}catch(e){}}
  const T=best().find(t=>t.game+"|"+t.track===sel.track),press=(h,f)=>{let v=0;const{d,brk}=h.raw,e=f.mi*h.L/N;for(let i=0;i<d.length&&d[i]<=e;i++)if(d[i]>=f.at)v=Math.max(v,brk[i]);return v},
  one=(r,h,f,c)=>({i:f.brake,at:f.at,mi:f.mi,v:f.entry,raw:h.raw,top:press(h,f),c,n:r.driver===me?"You":nm(r.driver),d:Math.abs(f.at-b.f.at)<1.5?0:f.at-b.f.at,car:brand(r.car)}),M0=one(l,g,b.f,"var(--rd)");
  for(const r of T?T.rows.filter(r=>r.driver!==l.driver):[])try{const h=await load(r),f=facts(h,z);if(f.brake!==null)mates.push(one(r,h,f,col(r.driver)))}catch(e){}
  if(id!==run||zi!==j||!$("#cs"))return;const turn=bend(g,R,b),self=l.driver===me;if(R)$("#cs").innerHTML=cornerSVG(g,R,b,mates,M0.n,turn);if(!mates.length)return;
  // One plain sentence per friend: how far apart, in something you can picture, and what their pedal does differently.
  const say=x=>{const D=Math.abs(x.d),u=x.n==="You",n=Math.round(D/4.6),p=x.top-M0.top,w=u?"You brake":esc(x.n)+" brakes";
    return`<p class="mate"><i style="background:${x.c}"></i><span>${!D?`${w} at about the same spot.`:`${w} <b>${ft(D)} ft ${x.d>0?"later":"earlier"}</b>${n>1?`, about ${n} car lengths`:""}.`}${Math.abs(p)>.1?` ${u?"You press":esc(x.n)+" presses"} the pedal to ${Math.round(x.top*100)}%, ${self?"you":esc(M0.n)} to ${Math.round(M0.top*100)}%.`:""}${x.car!==brand(l.car)?` <span class="mu">Different car: ${esc(x.car)}.</span>`:""}</span></p>`};
  $("#mt").innerHTML=`<h3>Braking side by side</h3>${mates.map(say).join("")}${brakeRows(g,b,[M0,...mates],turn)}<p class="mu sm">Taller means a harder press. Feet count down to ${self?"your":esc(M0.n)+"'s"} slowest point.${turn!==null?" The dashed line is where the turn starts.":""}</p>`}
let mode="guide";
function swipe(el,next,prev){let x=null,y=0;el.addEventListener("touchstart",e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});el.addEventListener("touchend",e=>{if(x===null)return;const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;x=null;if(Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))dx<0?next():prev()},{passive:true})}
function studyView(g){
  const Z=g.zones;if(zi>=Z.length)zi=0;const l=byId(sel.s);
  const top=`<div class="field">${pickTrack()}<div class="seg two2"><button data-mode="guide" aria-pressed="${mode==="guide"}">Corners</button><button data-mode="quiz" aria-pressed="${mode==="quiz"}">Quiz</button></div><!--map--></div>`,withMap=m=>top.replace("<!--map-->",m);
  if(!Z.length){M.innerHTML=top+`<p class="mu">No slow corners found on this lap.</p>`}
  else if(mode==="guide"){const z=Z[zi],f=facts(g,z),b=brakes(g).find(x=>x.j===zi),nms=names(g),n=nms.full[zi];
    M.innerHTML=withMap(mapSVG(g,{focus:z,zones:Z,only:zi,names:nms.short}))+`<div id="gc"><div class="cnav"><button id="pv" aria-label="Previous corner">&#8249;</button><div><h2>${esc(n)}</h2><span class="mu sm">${zi+1} of ${Z.length}</span></div><button id="nx" aria-label="Next corner">&#8250;</button></div><div id="cs"></div>
    <div class="facts">${f.dist>3?`<div><span>Brake</span><b>${ft(f.dist)} ft before</b><span>at ${mph(f.entry)} mph</span></div>`:`<div><span>Brake</span><b>Not needed</b><span>lift or hold steady</span></div>`}<div><span>Slowest point</span><b>${mph(f.min)} mph</b><span>${ord(f.gear)} gear</span></div><div><span>Back on the gas</span><b>${f.thrDist===null?"After this":f.thrDist<3?"Right away":ft(f.thrDist)+" ft after"}</b></div><div><span>Time through here</span><b>${f.time.toFixed(2)}s</b></div></div><div id="mt"></div></div>
    ${onTrack().length>1?`<details class="more"><summary>Learn from another lap</summary>${pickLap("ss","Lap","s")}</details>`:""}`;
    const go=d=>{zi=(zi+Z.length+d)%Z.length;studyView(g)};$("#pv").onclick=()=>go(-1);$("#nx").onclick=()=>go(1);swipe($("#gc"),()=>go(1),()=>go(-1));swipe($(".map"),()=>go(1),()=>go(-1));
    if(b)closeUp(g,b,z,l)}
  else{if(!round)round={n:0,ok:0};
    if(round.n>=10&&q===null){const was=mine().quiz?.[sel.track],b=Math.max(was??0,round.ok);if(was==null||b>was)saveMe({quiz:{...mine().quiz,[sel.track]:b}});M.innerHTML=top+`<div style="padding:28px 0"><p class="mu">You got</p><h2 style="font-size:64px;margin:0">${round.ok} of 10</h2><p class="mu">Your best here is ${b}</p><button class="p wide" id="rg">Go again</button></div>`;$("#rg").onclick=()=>{round=null;studyView(g)}}
    else{if(!q)q=ask(g);
    M.innerHTML=withMap(mapSVG(g,{focus:Z[q.j],zones:Z,only:q.j,names:names(g).short}))+`<div style="padding-top:14px"><p class="mu sm" role="status">Question ${round.n+(q.done===null?1:0)} of 10, ${round.ok} right</p><h3>${esc(names(g).full[q.j])}: ${q.text}</h3>${q.o.map(v=>`<button class="opt${q.done!==null?(v===q.a?" ok":v===q.done?" no":""):""}" data-a="${v}"${q.done!==null?" disabled":""}>${q.say(v)}${q.done!==null&&v===q.a?" (correct)":""}</button>`).join("")}${q.done!==null?`<button class="p wide" id="nq" style="margin-top:12px">${round.n>=10?"See your score":"Next question"}</button>`:""}</div>`;
    document.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{q.done=+b.dataset.a;round.n++;if(q.done===q.a)round.ok++;studyView(g);$("#nq").scrollIntoView({block:"nearest",behavior:"smooth"})});if($("#nq"))$("#nq").onclick=()=>{q=round.n>=10?null:ask(g);studyView(g)}}}
  bind();bindModes(g);
}
function bindModes(g){document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;studyView(g)})}
let busy=false;
async function sync(first){
  if(waiting){await checkIn();return false}if(!code||busy)return false;busy=true;const mine0=code;
  try{const r=await rpc("ps_sync_list",{p_code:code});if(mine0!==code)return false;const s=JSON.stringify(r),changed=s!==JSON.stringify(laps);laps=r;ls.set("laps",s);draw.err="";
    $("#sync").textContent="Updated "+new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
    await pushMe();const pc=await pullPeople();if(!first)checkIn();if(mine0!==code)return false;
    if(!first&&me&&!want&&!making&&!signed()&&accts.includes(me)){want=me;draw();return true} // they made an account on another phone
    if((changed||pc)&&!first&&!want&&!editing&&!making&&!recov&&!M.contains(document.activeElement)&&(!me||view==="team"||view==="home"||(laps.length&&view!=="me"&&view!=="set"&&view!=="owner"&&view!=="priv"&&!byId(sel.a))))draw();
    (async()=>{const keep=new Set(r.filter(l=>!l.locked).map(l=>l.id+"|"+l.rev));for(const k of cache.keys())if(!k.startsWith("last:")&&!keep.has(k))cache.delete(k);for(const k of await store("getAllKeys")||[])if(!keep.has(k))store("delete",k);for(const l of r)if(!l.locked)try{await raw(l)}catch(e){break}})();
    return true}
  catch(e){if(mine0!==code)return false;if(e.bad&&signed()){busy=false;await gone();return false}if(e.bad){draw.err="That link didn't work. Get a new one from your PC and try again.";code=null;laps=[];ls.del("code");ls.del("laps");history.replaceState(null,"",location.pathname);draw()}
    else{$("#sync").textContent=navigator.onLine?"Unable to connect":"Offline, saved laps";if(first&&!ls.get("code")){code=null;draw.err="Unable to connect. Check your signal and try again.";draw()}}return false}
  finally{busy=false;if(!synced){synced=true;if(!me&&as&&code)draw()}}
}
// The track's shape from the PC, for a track this phone has no lap on. Turned into the same form as a lap.
let shapeKey="",shapeG=null;
function shapeOf(d){
  const src=d?.map||(d?.on&&d.path)||"";if(!src)return null;if(src===shapeKey)return shapeG;shapeKey=src;shapeG=null;
  const p=src.split(";").map(x=>x.split(",").map(Number)).filter(x=>x.length>1&&x.every(Number.isFinite)),n=p.length;if(n<20)return null;
  const open=!d.map,g={L:+d.L||1,open,x:[],z:[],t:[],zones:[]},end=d.laps[0]?.t||0,f=d.game==="LMU"?-1:1;
  for(let k=0;k<N;k++){const u=open?k/(N-1)*(n-1):k/N*n,i=Math.min(n-1,Math.floor(u)),q=u-i,a=p[i],b=p[i+1]||(open?a:p[0]);
    g.x[k]=f*(a[0]+(b[0]-a[0])*q);g.z[k]=a[1]+(b[1]-a[1])*q;g.t[k]=open?0:p[i+1]?a[2]+(b[2]-a[2])*q:a[2]+q*(p[1][2]-p[0][2])}
  return shapeG=g}
// ---- Team radio: watch a teammate live and send short calls. Their engineer reads them out.
let racing=[],rd=null;
const CALLS=["Box this lap","Stay out","Push now","Save fuel","Save your tires","Let the car behind by","Yellow flag ahead","Track is clear","Last lap","Nice lap"];
function paintRacing(){const E=$("#ot");if(!E)return;const h=racing.map(x=>`<button class="who" data-r="${esc(x.driver)}">${face(x.driver,44)}<span><b>${esc(nm(x.driver))} is on track</b><br><span class="mu sm">${esc(shortTrack(x.track||""))}${x.lap?`, lap ${+x.lap}`:""}</span></span><span class="go">Get on the radio</span></button>`).join("");
  if(E.dataset.h===h)return;E.dataset.h=h;E.innerHTML=h;E.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{const x=racing.find(y=>y.driver===b.dataset.r);rd={who:b.dataset.r,k:x.game+"|"+x.track,q:[],last:0,d:null};view="radio";draw();scrollTo(0,0)})}
function radioView(){
  if(!rd){view="team";return draw()}const R=rd,n=esc(nm(R.who));
  M.innerHTML=`<div class="field"><div class="row"><h2 style="margin:0">${n} <span class="mu" id="rw"></span></h2><button class="tx" id="rb">Leave</button></div><p class="mu sm" id="rn" style="margin:0"></p>
  <div class="lv"><b class="num" id="rt">Connecting</b><span class="num" id="rg"></span></div><p class="mu sm" id="rs" role="status"></p><div id="rm"></div>
  <div class="tel"><div><b class="num" id="rv">-</b><span>mph</span></div><div><b class="num" id="rr">-</b><span>gear</span></div><div class="bars" aria-label="Gas and brake"><span>Gas<i><i id="r1"></i></i></span><span>Brake<i><i id="r2"></i></i></span></div></div></div>
<div class="calls">${CALLS.map(c=>`<button data-call="${c}">${c}</button>`).join("")}</div><div id="rtip"></div>
  <form id="rq"><label class="vh" for="rx">Say something else</label><div class="row"><input id="rx" maxlength="80" autocomplete="off" enterkeyhint="send" required placeholder="Say something else"><button class="p">Send</button></div></form><p class="mu sm" id="ri"></p><div id="rl" role="log" aria-label="Calls sent"></div><canvas id="rc" height="70" role="img" aria-label="Gas and brake over the last 12 seconds"></canvas><div class="facts" id="rf"></div><div id="rh"></div>`;
  $("#rb").onclick=()=>{rd=null;view="team";draw();scrollTo(0,0)};
  M.querySelectorAll("[data-call]").forEach(b=>b.onclick=()=>say(b.dataset.call));$("#rq").onsubmit=e=>{e.preventDefault();const x=$("#rx"),v=x.value.trim();if(v)say(v).then(ok=>{if(ok)x.value=""})};
  const T=best().find(t=>t.game+"|"+t.track===R.k),l=T&&[T.d[R.who],...T.rows].find(x=>x&&!x.locked);R.has=!!l;if(l)load(l).then(g=>{if(rd!==R||view!=="radio"||!$("#rm"))return;R.g=g;R.best=T.d[R.who]?.lap_time;$("#rm").innerHTML=mapSVG(g,{c1:"var(--acc)"})}).catch(()=>{});
  clearTimeout(R.t);R.id=(R.id||0)+1;watch(R,R.id)}
async function say(text){const R=rd;if(!R)return false;const now=Date.now();if(text===R.lastSay&&now-R.sentAt<1500)return false;R.sentAt=now;R.lastSay=text; // a double tap sends once

  try{const r=await rpc("ps_call_send",{p_code:code,p_from:me,p_pin:pin,p_to:R.who,p_text:text});
    const m={ok:"Sent","off track":`${nm(R.who)} isn't on track right now`,"slow down":"That's a lot at once. Give it a few seconds.",locked:"Too many wrong PINs. Wait 15 minutes."}[r?.status]||"Your PIN changed. Sign out in Me, then sign back in.";toast(m);return r?.status==="ok"}
  catch(e){toast("That didn't send. Check your signal and try again.");return false}}
async function watch(R,id){
  if(rd!==R||R.id!==id||view!=="radio")return;
  if(!document.hidden)try{const t0=Date.now(),r=await rpc("ps_live_watch",{p_code:code,p_driver:R.who,p_from:me});if(rd!==R||view!=="radio")return;
    R.err=0;R.d=r?.data||null;if(R.d){const d=R.d;R.at=(t0+Date.now())/2-(+r.age||0)*1000;
      if(Array.isArray(d.h)&&d.h.length&&R.batch!==d.lap+":"+d.h[d.h.length-1][0]){const e=d.h[d.h.length-1][0];R.batch=d.lap+":"+e;for(const p of d.h){const w=R.at-(e-p[0])*1000;if(w>R.last){R.q.push({w,t:p[0],d:p[1],v:p[2],g:p[5],th:p[3],br:p[4]});R.last=w}}R.q=R.q.filter(x=>x.w>Date.now()-20000)}
      if(!R.has){const g=shapeOf(R.d);if(g&&g!==R.g&&$("#rm")){R.g=g;$("#rm").innerHTML=mapSVG(g,{c1:"var(--acc)"})}}
      paintRadio(R,r.calls||[])}else paintRadio(R,[])}
  catch(e){if((R.err=(R.err||0)+1)>2&&$("#rs"))$("#rs").textContent="Lost connection. Trying again."}
  R.t=setTimeout(()=>watch(R,id),2000)}
const radioOn=R=>R.d?.on&&Date.now()-R.at<45000;
function paintRadio(R,calls){
  const d=R.d,on=radioOn(R),put=(q,h)=>{const e=$(q);if(e&&e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h}},ref=d?.ref;
  put("#rn",d?esc(shortTrack(d.track||""))+(on&&d.lap?`, lap ${+d.lap}`:""):"");put("#rw",on&&d.place?`P${+d.place}`:"");
  put("#rs",!d?`${esc(nm(R.who))} isn't sharing live right now.`:!on?"Stopped. Calls work again once they're driving.":d.pit?"In the pits":d.bad?"This lap won't count":ref?`Gap to ${R.best&&Math.abs(ref-R.best)<.002?"their best, "+fmt(ref):fmt(ref)}`:"");
  put("#rf",on?[d.fuel!=null&&[(+d.fuel).toFixed(1),"laps of fuel left"],d.ve!=null&&[(+d.ve).toFixed(1),"laps of energy left"],d.tw!=null&&[Math.round(d.tw*100)+"%","left on the most worn tire"]].filter(Boolean).map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join(""):"");
  const tip=on&&d.tip;put("#rtip",tip?`<button class="p wide" style="margin:0 0 10px">${esc(tip.n)}, ${esc(LOWER(tip.say))} <span class="sm">(+${(+tip.lost).toFixed(2)}s last lap)</span></button>`:"");
  const tb=$("#rtip button");if(tb)tb.onclick=()=>say(`${tip.n}, ${LOWER(tip.say)}`);
  M.querySelectorAll("[data-call],#rq button,#rtip button").forEach(b=>b.disabled=!on);
  put("#ri",on&&d.voice===false?`${esc(nm(R.who))}'s voice is off, so calls only show on their screen.`:`${esc(nm(R.who))} hears it about 3 seconds later. Don't use it for cars right alongside.`);
  put("#rl",calls.map(c=>`<div class="lap sm"><span>${esc(c.text)}${c.from!==me?`<br><span class="mu sm">${esc(nm(c.from))}</span>`:""}</span><span class="mu sm">${{heard:"Delivered",sent:"Sending",missed:"Missed"}[c.state]||""}</span></div>`).join(""));
  put("#rh",d?.laps?.length?`<h2>This run</h2>`+`<div class="list" style="--w:58px">`+d.laps.slice(0,5).map(x=>`<div class="ln${x.ok?"":" out"}"><span class="mu">Lap ${+x.no}</span><b class="num">${fmt(x.t)}</b><span class="mu">${x.ok?"":"Doesn't count"}</span></div>`).join("")+`</div>`:"")}
// Plays the pedals and speed back a few seconds late, so it moves smoothly instead of jumping every 2 seconds.
function tickRadio(){
  const R=rd,T=$("#rt");if(!R||view!=="radio"||!T)return;const on=radioOn(R),G=$("#rg"),dot=$("#dot");
  if(!on){T.textContent=R.d?"Stopped":"No signal";G.textContent="";dot?.setAttribute("visibility","hidden");return}
  const d=R.d,at=Date.now()-3400,j=R.q.findLastIndex(x=>x.w<=at),a=R.q[j],b=R.q[j+1];
  if(d.pit){T.textContent="In pits";G.textContent=""}else{const dl=d.delta;G.textContent=dl==null?"":(dl>0?"+":dl<0?"-":"")+Math.abs(dl).toFixed(2);G.className="num "+(dl>0?"bad":dl<0?"good":"")}
  if(!a){if(!d.pit)T.textContent=Math.floor((d.t||0)/60)+":"+((d.t||0)%60).toFixed(1).padStart(4,"0");return}
  const f=b?Math.min(1,(at-a.w)/(b.w-a.w||1)):0,mix=k=>a[k]+((b?b[k]:a[k])-a[k])*f,wrap=b&&b.t<a.t,lt=wrap?a.t:mix("t");
  if(!d.pit)T.textContent=Math.floor(lt/60)+":"+(lt%60).toFixed(1).padStart(4,"0");
  $("#rv").textContent=mph(mix("v"));$("#rr").textContent=a.g>0?a.g:a.g<0?"R":"N";$("#r1").style.width=mix("th")*100+"%";$("#r2").style.width=mix("br")*100+"%";
  if(dot&&R.g?.open){const p=mapSVG.P(N-1);dot.setAttribute("transform",`translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);dot.setAttribute("visibility","visible")}
  else if(dot&&R.g){const i=Math.min(N-1,Math.max(0,Math.round((wrap?a.d:mix("d"))/R.g.L*N))),p=mapSVG.P(i);dot.setAttribute("transform",`translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);dot.setAttribute("visibility","visible")}
  const c=$("#rc"),z=devicePixelRatio||1,W=c.clientWidth,H=70;if(c.width!==Math.round(W*z)){c.width=Math.round(W*z);c.height=H*z}const x=c.getContext("2d"),css=getComputedStyle(document.documentElement);x.setTransform(z,0,0,z,0,0);x.clearRect(0,0,W,H);x.lineWidth=2;x.lineJoin="round";
  for(const[k,v]of[["th","--gr"],["br","--rd"]]){x.strokeStyle=css.getPropertyValue(v);x.beginPath();let up=true;for(const p of R.q.slice(0,j+2)){if(p.w<at-12000)continue;const X=W-(at-p.w)/12000*W,Y=H-3-(H-6)*p[k];up?x.moveTo(X,Y):x.lineTo(X,Y);up=false}x.stroke()}}
// ---- Live: while you drive, your PC sends where you are and each lap as you cross the line
let liveNew=false,others="",live=null,liveAt=0,liveKey="",liveWas=false,liveTrack="",liveG=null,liveMap="",liveP=null,awake=null;
const liveOn=()=>live?.on&&Date.now()-liveAt<45000;
// Driving takes over Home. A run at a track with no clean lap yet stays up, because Home has nothing else for it.
const liveShown=()=>!!(live&&code&&me&&!want&&view==="home"&&(liveOn()||live.laps.length&&!mineOn(live.game+"|"+live.track)));
async function pollLive(){
  let next=12000;
  if(!document.hidden&&code&&me&&!want&&view==="team"){try{const r=await rpc("ps_live_team",{p_code:code,p_driver:me});racing=Array.isArray(r)?r:[];paintRacing()}catch(e){}return setTimeout(pollLive,8000)}
  if(document.hidden||!code||!me||want||view!=="home")next=1500;
  else try{const t0=Date.now(),r=await rpc("ps_live_get",{p_code:code,p_driver:me}),d=r?.data;
    if(d&&Array.isArray(d.laps)){live={...d,laps:d.laps.filter(x=>Number.isFinite(x.t)&&Number.isFinite(x.at))};liveAt=(t0+Date.now())/2-(+r.age||0)*1000}else live=null;
    const on=liveOn(),k=live&&live.game+"|"+live.track;
    if(on)next=3000;if(live&&liveTrack!==live.s&&mineOn(k)){liveTrack=live.s;if(sel.track!==k){sel={track:k,a:"",b:"",s:""};draw()}}
    if(liveWas&&!on&&live&&mineOn(k)){tab="laps";draw()}if(liveWas&&!on)for(const w of[20000,40000,80000])setTimeout(()=>sync(),w);
    liveWas=on;
    if(on&&!awake&&navigator.wakeLock)navigator.wakeLock.request("screen").then(w=>{awake=w;w.onrelease=()=>awake=null}).catch(()=>{});if(!on&&awake)awake.release();
    const l=live&&mineOn(k);liveG=l?await load(l).catch(()=>null):shapeOf(live);liveNew=!!live&&!l;paintLive()}
  catch(e){next=30000}
  setTimeout(pollLive,next)}
function paintLive(){
  const E=$("#live"),show=liveShown();E.hidden=!show;document.body.classList.toggle("driving",show&&!!laps.length&&others!==live.s);if(!show){liveKey="";return}
  const on=liveOn(),best=mineOn(live.game+"|"+live.track)?.lap_time,k=JSON.stringify([on,live.laps,live.lap,live.pit,live.bad,live.s,live.ref,best,others]);
  if(k!==liveKey){liveKey=k;liveMap="";
    const off=x=>{if(!x.ok)return"Doesn't count";if(!best)return"";const d=x.t-best;return d<-.0005?"New best":Math.abs(d)<.0005?"Your best":"+"+d.toFixed(2)+"s"};
    E.innerHTML=`<div class="row"><h2>${esc(shortTrack(live.track||""))}</h2><span class="mu">${on?live.lap?`Lap ${+live.lap}`:"":"Run finished"}</span></div>
    ${on?`<div class="lv"><b class="num" id="lt">0:00.0</b><span class="num" id="ld"></span></div><p class="mu sm">${live.pit?"In the pits":live.bad?"This lap won't count":live.ref?`Against ${fmt(live.ref)}${best&&Math.abs(live.ref-best)<.002?", your best":""}`:"First lap here"}</p>`:`<p class="mu sm">You get a corner breakdown here after 4 clean laps.</p>`}
    <div id="lm"></div><div class="list" style="--w:58px">${live.laps.slice(0,4).map(x=>`<div class="ln${x.ok?"":" out"}"><span class="mu">Lap ${+x.no}</span><b class="num">${fmt(x.t)}</b><span class="num${off(x)==="New best"?" good":""}">${off(x)}</span></div>`).join("")}</div>
    ${laps.length?`<button class="tx" id="ot2">${others===live.s?"Hide my stats":"Show my stats"}</button>`:""}`;
    if($("#ot2"))$("#ot2").onclick=()=>{others=others===live.s?"":live.s;paintLive()}}
  const m=liveG?live.track+(liveNew?shapeKey:""):"";if(m!==liveMap&&$("#lm")){const keep=mapSVG.P;liveMap=m;$("#lm").innerHTML=m?mapSVG(liveG,{c1:"var(--acc)"}).replace('id="dot"','id="ldot"').replace('id="dot2"',""):"";liveP=m?mapSVG.P:null;mapSVG.P=keep}
}
function tickLive(){
  if($("#live").hidden!==!liveShown())paintLive();
  if(view!=="home")return;if(!liveOn()){$("#ldot")?.setAttribute("visibility","hidden");return}
  const ago=Math.min(6,(Date.now()-liveAt)/1000),t=(live.t||0)+ago,T=$("#lt"),D=$("#ld");if(!T)return paintLive();
  T.textContent=live.pit?"In pits":Math.floor(t/60)+":"+(t%60).toFixed(1).padStart(4,"0");
  const dl=live.delta;D.textContent=live.pit||dl==null?"":(dl>0?"+":dl<0?"-":"")+Math.abs(dl).toFixed(2);D.className="num "+(dl>0?"bad":dl<0?"good":"");
  const dot=$("#ldot"),at=liveP;if(!dot||!liveG||!at||live.d==null)return;
  if(liveG.open){const p=at(N-1);dot.setAttribute("transform",`translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);dot.setAttribute("visibility","visible");return}
  // between messages the dot keeps moving at the pace of your best lap
  let i=Math.min(N-1,Math.max(0,Math.round(live.d/liveG.L*N)));const to=liveG.t[i]+ago;while(i<N-1&&liveG.t[i]<to)i++;
  const p=at(i);dot.setAttribute("transform",`translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);dot.setAttribute("visibility",live.pit?"hidden":"visible")}
$("#nav").onclick=e=>{const v=e.target.closest("button")?.dataset.v;if(v){view=v;pickC=null;prof="";editing=false;draw();scrollTo(0,0)}};
if(me&&pin&&!signed()&&!DEMO)making=true; // a phone with a PIN gets asked to set up its account when it opens
setInterval(()=>{if(waiting&&!document.hidden)checkIn()},10000);
let landed="";try{landed=sessionStorage.getItem("fv-moved")||"";sessionStorage.removeItem("fv-moved")}catch(e){}if(["study","data","cmp","team","me"].includes(landed))view=landed; // it just moved to a new version: open where you were
addEventListener("DOMContentLoaded",()=>{holdCode();draw();if(late)toast(late);else if(landed)toast("Updated to the newest version");if(code)sync()}); // after setups.js has loaded
if(!DEMO||DEMO.live){pollLive();setInterval(()=>{if(!document.hidden){tickLive();tickRadio()}},100)}
setInterval(()=>{if(!document.hidden)sync()},60000);addEventListener("online",()=>sync());document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
// A phone keeps the app asleep instead of closing it, so it looks for a new version each time it's opened and moves to it by itself.
// Never while you're typing, in a quiz or waiting on your data: then it moves when you next change tabs.
if(!DEMO&&"serviceWorker"in navigator){
  const SW=navigator.serviceWorker;let reg,ready=false,woke=Date.now(),asked=0;const had=!!SW.controller;
  const busy=()=>editing||making||want||recov||view==="study"&&round||typeof mine2!=="undefined"&&mine2||$("#pvg")?.disabled||[...document.querySelectorAll("#m input,#m textarea")].some(e=>e===document.activeElement||!["checkbox","radio","file"].includes(e.type)&&e.value!==e.defaultValue||e.type==="file"&&e.files.length);
  const move=()=>{if(!ready||busy())return;ready=false;try{sessionStorage.setItem("fv-moved",view)}catch(e){}location.reload()};
  const look=()=>{if(reg&&Date.now()-asked>15000){asked=Date.now();reg.update().catch(()=>{})}};
  SW.addEventListener("controllerchange",()=>{if(!had&&!ready&&!asked)return;ready=true;if(document.hidden||Date.now()-woke<15000)move()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){woke=Date.now();move();look()}});
  addEventListener("pageshow",e=>{if(e.persisted){woke=Date.now();look()}});setInterval(()=>{if(!document.hidden)look()},300000);
  $("#nav").addEventListener("click",()=>setTimeout(move));
  SW.register("sw.js",{updateViaCache:"none"}).then(r=>{reg=r;if(had)look()}).catch(()=>{});
}
