// What the people in your space can see, and a copy of everything kept about you. The server leaves out what you turn off; this only sets it.
const SHOWS=[["laps","Lap times","Your best lap on each track."],["detail","Lap details","Pedals, speed and your line. This lets them race your lap."],["live","Live driving","Where you are on track while you drive, and team radio. You still see it on your own phone."],["notes","Goals and notes","What you're working on, goals, track notes and quiz scores."]];
let keepsD=[],mine2=null;   // choices in the demo, and a finished download waiting to be saved
const keepsNow=()=>DEMO?keepsD:info?.keeps||[];
const keptBy=(d,k)=>d!==me&&(people[d]?.keeps||[]).includes(k);
function privacyView(){
  const id=run,K=keepsNow(),F=friends().length,ready=DEMO||signed()&&info?.keeps;
  M.innerHTML=`<button class="tx" id="pvb">Back to Me</button><h2 style="margin-top:6px">Privacy</h2>${!DEMO&&!signed()?`<p class="mu">Set up your account in <b>Me</b> to use these.</p>`:!ready?`<p class="mu" id="pvw">Checking</p>`:`
  <p class="mu">${F?`${F===1?"1 other person is":F+" other people are"} in your space. Choose what they can see.`:"It's just you in your space, so nobody sees any of this. These apply if you invite someone."}</p>
  <div class="sws">${SHOWS.map(([k,t,x])=>{const off=k==="detail"&&K.includes("laps");return`<label class="swr"><span><b>${t}</b><span class="mu sm" id="pd-${k}">${off?"Off because lap times are off.":x}</span></span><input type="checkbox" role="switch" data-k="${k}" aria-describedby="pd-${k}"${K.includes(k)?"":" checked"}${off?" disabled":""}></label>`}).join("")}</div>
  <p class="mu sm">People in your space always see your driver name, photo, car and gear. Setups stay private until you share one.</p>
  <h2>Your data</h2><p class="mu">Get a copy of your profile, laps, setups and everything else we keep about you.</p><div id="pvd"><button class="wide" id="pvg">Get my data</button></div><p class="sm" id="pvs" role="status"></p>
  <p class="mu sm">To delete it all instead, go back to Me and open <b>Delete account</b>.</p>`}
  <p class="legal"><a href="../privacy/">What we store</a> and the <a href="../terms/">terms</a></p>`;
  $("#pvb").onclick=()=>{mine2=null;view="me";draw();scrollTo(0,0)};
  if(!ready){if(signed())checkIn().then(()=>{if(id!==run)return;if(info?.keeps)draw();else if($("#pvw"))$("#pvw").textContent="Unable to load this right now."});return}
  document.querySelectorAll("[data-k]").forEach(b=>b.onchange=async()=>{
    const k=b.dataset.k,was=keepsNow(),want=b.checked?was.filter(x=>x!==k):[...was,k],all=document.querySelectorAll("[data-k]");
    if(DEMO)keepsD=want.includes("laps")?[...new Set([...want,"detail"])]:want;
    else{all.forEach(x=>x.disabled=true);
      try{const r=await rpc("ps_privacy",{p_token:pin,p_keeps:want});info.keeps=r.keeps}catch(e){if(e.gone)return gone();if(id===run){draw();toast("Unable to connect, so nothing changed")}return}}
    if(id!==run)return;const y=scrollY;draw();scrollTo(0,y);$(`[data-k="${k}"]`)?.focus({preventScroll:true});toast(b.checked?"They can see this now":"Hidden from your space")});
  const say=t=>{const e=$("#pvs");if(e&&id===run)e.textContent=t},save=()=>{$("#pvd").innerHTML=`<button class="p wide" id="pvf">Save the file</button>`;$("#pvf").onclick=saveMine};
  if(mine2)save();
  if($("#pvg"))$("#pvg").onclick=async()=>{if(DEMO)return toast("This works in the real app");const b=$("#pvg");b.disabled=true;
    try{say("Getting your profile and setups");const r=await gather((n,t)=>say(`Getting lap ${n} of ${t}`));if(id!==run)return;mine2=r.file;save();say(r.missed?`Ready, but ${r.missed} ${r.missed===1?"lap":"laps"} didn't load. Try again later for ${r.missed===1?"that one":"those"}.`:"Your copy is ready.")}
    catch(e){if(e.gone)return gone();if(id===run){b.disabled=false;say("That didn't finish. Check your signal and try again.")}}};
}
async function saveMine(){
  if(iOS&&navigator.canShare?.({files:[mine2]}))try{return await navigator.share({files:[mine2]})}catch(e){if(e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(mine2);a.download=mine2.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
async function gather(step){
  const d=await rpc("ps_my_data",{p_token:pin}),F=[],used=new Set(),T=s=>new TextEncoder().encode(s),un=s=>Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0));let missed=0;
  const add=(n,b)=>{let m=n,i=2;while(used.has(m.toLowerCase()))m=n.replace(/(\.\w+)?$/,x=>` (${i++})${x}`);used.add(m.toLowerCase());F.push([m,b])},safe=s=>String(s).normalize("NFKD").replace(/[^\w .-]+/g,"").replace(/\s+/g," ").trim().replace(/^\.+|\.+$/g,"").slice(0,50)||"item";
  const {setups:S,laps:L,...rest}=d,photo=rest.profile?.photo;if(photo?.startsWith("data:image/jpeg;base64,")){add("Profile photo.jpg",un(photo.split(",")[1]));rest.profile={...rest.profile,photo:"See Profile photo.jpg"}}
  for(const s of S)add("Setups/"+safe(s.title)+" - "+safe(s.file_name.replace(/\.\w+$/,""))+s.file_name.match(/\.\w+$/)[0],T(s.file));
  for(const[i,l]of L.entries()){step(i+1,L.length);try{const b=await rpc("ps_sync_get",{p_code:code,p_id:l.id});if(!b)throw 0;add(`Laps/${safe(l.driver)} - ${safe(l.track)} - ${safe(l.car)} - ${fmt(l.lap_time).replace(":","-")}.pwlap`,un(b))}catch(e){if(e.gone)throw e;missed++}}
  add("Everything else.json",T(JSON.stringify({...rest,laps:L.map(({id,...l})=>l),setups:S.map(({file,...s})=>s)},null,2)));
  add("READ ME.txt",T(`YOUR FIERRO VECTOR DATA\r\n${new Date().toLocaleString()}\r\n\r\nLaps: open these in Fierro Vector on a PC, in the Team tab.\r\nSetups: the same files you added.\r\nEverything else.json: your account, profile, goals, notes, where you're signed in, live driving, team radio, blocks and reports you sent. It opens in any text app.\r\n\r\nPasswords and recovery codes aren't in here, because we only keep scrambled copies we can't read.\r\nIf someone reported you, that isn't in here either, to protect them. Laps and settings on your PC stay on your PC.\r\n${missed?`\r\n${missed} of your laps didn't load this time. Get your data again later to include them.\r\n`:""}`));
  return{missed,file:new File([zip(F)],"My Fierro Vector data.zip",{type:"application/zip"})}}
// A plain zip with nothing squeezed: laps are already small.
function zip(F){
  const X=zip.t??=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n}),crc=b=>{let c=-1;for(const v of b)c=X[(c^v)&255]^c>>>8;return(c^-1)>>>0};
  const D=new Date(),time=D.getHours()<<11|D.getMinutes()<<5|D.getSeconds()>>1,day=D.getFullYear()-1980<<9|D.getMonth()+1<<5|D.getDate(),out=[],end=[];let at=0;
  const rec=(sig,f)=>{const b=new DataView(new ArrayBuffer(4+f.reduce((a,x)=>a+x[1],0)));let o=4;b.setUint32(0,sig,true);for(const[v,n]of f){n===2?b.setUint16(o,v,true):b.setUint32(o,v,true);o+=n}return new Uint8Array(b.buffer)};
  for(const[name,b]of F){const n=new TextEncoder().encode(name),h=[[20,2],[0x800,2],[0,2],[time,2],[day,2],[crc(b),4],[b.length,4],[b.length,4],[n.length,2],[0,2]],l=rec(0x04034b50,h);
    out.push(l,n,b);end.push(rec(0x02014b50,[[20,2],...h,[0,2],[0,2],[0,2],[0,4],[at,4]]),n);at+=l.length+n.length+b.length}
  const z=end.reduce((a,b)=>a+b.length,0);return new Blob([...out,...end,rec(0x06054b50,[[0,2],[0,2],[F.length,2],[F.length,2],[z,4],[at,4],[0,2]])])}
