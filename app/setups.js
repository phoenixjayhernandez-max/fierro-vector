"use strict";
// ---- Setups: a library of car setup files, private or shared with friends. app.js loads first; this uses its helpers.
const GAMES={LMU:{n:"Le Mans Ultimate",x:".svm",p:"Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\player\\Settings\\(track folder)"},ACC:{n:"Assetto Corsa Competizione",x:".json",p:"Documents\\Assetto Corsa Competizione\\Setups\\(car folder)\\(track folder)"},AC:{n:"Assetto Corsa",x:".ini",p:"Documents\\Assetto Corsa\\setups\\(car folder)\\(track folder)"}},KINDS=["Race","Qualifying","Wet"];
let setups=J(ls.get("setups"),[]),su={v:"list",id:"",trk:"",car:"",cmp:"",from:"home"},suErr="",suAt=0;const suText=new Map();
const suAuth=()=>({p_code:code,p_driver:me,p_pin:pin});
const suMsg=s=>s==="locked"?"Too many PIN tries. Wait 15 minutes, then try again.":s==="full"?"The library is full. Delete an old setup first.":s==="gone"?"That setup was deleted, or the file doesn't match the game.":s==="none"?"Make an account first, then you can use setups.":"Your sign-in changed. Sign out in Me, then sign back in.";
// Readable names for what's in the files. Anything not listed is spelled out from its own name.
const WORD={FW:"Front wing",RW:"Rear wing",FRONTWING:"Front wing",REARWING:"Rear wing",BODYAERO:"Bodywork",LEFTFENDER:"Left fender",RIGHTFENDER:"Right fender",TC:"Traction control",ABS:"ABS",AntilockBrakeSystemMap:"ABS",TractionControlMap:"Traction control",RearBrake:"Brake balance",tC1:"Traction control",tC2:"Traction control 2",abs:"ABS",eCUMap:"Engine map",aRBFront:"Front anti-roll bar",aRBRear:"Rear anti-roll bar",FrontAntiSway:"Front anti-roll bar",RearAntiSway:"Rear anti-roll bar",ARB_FRONT:"Front anti-roll bar",ARB_REAR:"Rear anti-roll bar",brakeBias:"Brake balance",FRONT_BIAS:"Brake balance",tyrePressure:"Tire pressure",Pressure:"Tire pressure",PRESSURE:"Tire pressure",tyreCompound:"Tire compound",TYRES:"Tire compound",Compound:"Tire compound",tyres:"Tires",WING_1:"Wing 1",WING_2:"Wing 2"};
const words=k=>(Object.hasOwn(WORD,k)?WORD[k]:"")||(s=>s?s[0].toUpperCase()+s.slice(1).toLowerCase():k)(k.replace(/_/g," ").replace(/([a-z])([A-Z0-9])/g,"$1 $2").trim());
function readSetup(game,text){ // {car, rows:[{g:group, k:name, v:"one value"}|{g,k,w:[LF,RF,LR,RR]}]}; throws if it isn't that game's file
  const rows=[],W=["LF","RF","LR","RR"],wheel=(g,k,i,v)=>{let r=rows.find(r=>r.g===g&&r.k===k&&r.w);if(!r)rows.push(r={g,k,w:["","","",""]});r.w[i]=v};let car="";
  text=text.replace(/^\uFEFF/,"");
  if(game==="ACC"){
    const d=JSON.parse(text);if(!d||!d.basicSetup)throw new Error("not ACC");car=str(d.carName,80);
    const walk=(o,g)=>{for(const[k,v]of Object.entries(o)){if(Array.isArray(v)){if(!v.length||typeof v[0]==="object")continue;if(v.length===4)v.forEach((x,i)=>wheel(g,words(k),i,String(x)));else rows.push({g,k:words(k),v:v.length===2?`${v[0]} front, ${v[1]} rear`:v.join(", ")})}else if(v&&typeof v==="object")walk(v,words(k));else if(k!=="telemetryLaps")rows.push({g,k:words(k),v:String(v)})}};
    walk(d.basicSetup,"Basics");if(d.advancedSetup)walk(d.advancedSetup,"Advanced");
  }else{
    let sec="";const C=["FRONTLEFT","FRONTRIGHT","REARLEFT","REARRIGHT"];
    for(const line of text.split(/\r?\n/)){
      let m=line.match(/^\s*\[(.+?)\]/);if(m){sec=m[1];continue}
      m=line.match(/^\s*(?:\/\/)?(\w+)\s*=\s*(.*)$/);if(!m)continue;const[,k,raw]=m;
      if(game==="LMU"){
        if(/^VehicleClass/.test(k)){car=raw.replace(/^"|"$/g,"").trim();continue}
        const p=raw.match(/^(-?[\d.]+)\s*\/\/\s*(.*)$/);if(!/Setting$/.test(k)||!p||/^(N\/A|Non-adjustable)?$/i.test(p[2].trim()))continue;
        const n=words(k.replace(/Setting$/,"")),i=C.indexOf(sec);i<0?rows.push({g:words(sec||"General"),k:n,v:p[2].trim()}):wheel("Wheels",n,i,p[2].trim());
      }else{
        if(sec==="CAR"&&k==="MODEL"){car=raw.trim();continue}if(k!=="VALUE")continue;
        const w=sec.match(/^(.+)_(LF|RF|LR|RR)$/);w?wheel("Wheels",words(w[1]),W.indexOf(w[2]),raw.trim()):rows.push({g:"Car",k:words(sec),v:raw.trim()});
      }}
  }
  if(!rows.length)throw new Error("empty");return{car,rows}}
const suMine=s=>s.driver===me,suBy=s=>suMine(s)?s.shared?"You, shared":"Only you":nm(s.driver);
async function pullSetups(){suAt=Date.now();const who=me;try{const r=await rpc("ps_setup_list",suAuth());if(who!==me)return;if(r.status!=="ok"){suErr=suMsg(r.status);return}suErr="";setups=r.setups;ls.set("setups",JSON.stringify(setups))}catch(e){suErr=navigator.onLine?"Unable to load setups. Check your signal and try again.":"You're offline. This is the last list you loaded."}}
async function setupText(s){const k=s.id+"|"+s.updated_at;if(suText.has(k))return suText.get(k);const r=await rpc("ps_setup_get",{...suAuth(),p_id:s.id});if(r.status!=="ok"||!r.file)throw new Error(r.status);suText.set(k,r.file);return r.file}
function suClear(){setups=[];suText.clear();suAt=0;suErr="";su={v:"list",id:"",trk:"",car:"",cmp:"",from:"home"}}
function openSetups(from,trk=""){su={v:"list",id:"",trk:setups.some(s=>s.track===trk)?trk:"",want:trk,car:"",cmp:"",from};view="set";draw();scrollTo(0,0)}
function setupsView(){return su.v==="edit"?setupForm():su.v==="one"?setupOne():setupList()}
const suGo=(v,id="")=>{su={...su,v,id,cmp:""};draw();scrollTo(0,0)};
async function setupList(){
  const id=run,paint=()=>{
    const uniq=f=>[...new Set(setups.map(f))].sort(),trks=uniq(s=>s.track),cars=uniq(s=>s.car);
    const none=su.want&&setups.length&&!trks.includes(su.want)?su.want:"";if(su.want&&trks.includes(su.want))su.trk=su.want;if(setups.length)su.want="";if(!trks.includes(su.trk))su.trk="";if(!cars.includes(su.car))su.car="";
    const L=setups.filter(s=>(!su.trk||s.track===su.trk)&&(!su.car||s.car===su.car)),opt=(a,all,v,f)=>`<option value="">${all}</option>`+a.map(x=>`<option value="${esc(x)}"${x===v?" selected":""}>${esc(f(x))}</option>`).join("");
    M.innerHTML=`<button class="tx" id="sb0">Back to ${su.from==="team"?"Team":"Home"}</button><div class="row"><h2 style="margin-top:6px">Setups</h2><button class="p" id="sa">Add setup</button></div>
    ${suErr?`<p class="bad" role="alert">${esc(suErr)}</p>`:""}${none?`<p class="mu">No setups for ${esc(shortTrack(none))} yet. Here are the rest.</p>`:""}
    ${setups.length?`<div class="two su2"><div><label for="ft">Track</label><select id="ft">${opt(trks,"All tracks",su.trk,shortTrack)}</select></div><div><label for="fc">Car</label><select id="fc">${opt(cars,"All cars",su.car,car)}</select></div></div>
    <div class="sus">${L.map(s=>`<button class="rec" data-s="${esc(s.id)}"><span><b>${esc(s.title)}</b><br><span class="sm">${esc(car(s.car))}, ${esc(shortTrack(s.track))}</span><br><span class="mu sm">${esc(s.kind)}. ${esc(suBy(s))}</span></span><span class="num">${s.lap_time?fmt(s.lap_time):""}</span></button>`).join("")||`<p class="mu">No setups for that track and car yet.</p>`}</div>`
    :suErr?"":`<p class="mu">Keep your car setups here, so you can find the right one by track and car, see what's in it, and share it with friends.</p><p class="mu">The setup files are on your PC, so it's easiest to add them there. Open fierrovector.com/app in your PC's browser and sign in.</p>`}`;
    $("#sb0").onclick=()=>{view=su.from;draw();scrollTo(0,0)};$("#sa").onclick=()=>suGo("edit");if($("#ft")){$("#ft").onchange=e=>{su.trk=e.target.value;paint()};$("#fc").onchange=e=>{su.car=e.target.value;paint()}}
    document.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>suGo("one",b.dataset.s))};
  if(setups.length)paint();else M.innerHTML=`<h2>Setups</h2><div class="sk" style="height:180px"></div>`;
  if(Date.now()-suAt>5000||!setups.length){await pullSetups();if(id!==run||view!=="set"||su.v!=="list")return}paint();
}
async function setupOne(){
  const s=setups.find(x=>x.id===su.id),id=run;if(!s)return suGo("list");
  const head=`<button class="tx" id="sb">All setups</button><h2 style="margin-top:6px">${esc(s.title)}</h2><p>${esc(car(s.car))}, ${esc(shortTrack(s.track))}<br><span class="mu">${esc(s.kind)} setup for ${esc(GAMES[s.game].n)}. ${esc(suBy(s))}.${s.lap_time?` Best lap ${fmt(s.lap_time)}.`:""}</span></p>${s.notes?`<p class="note">${esc(s.notes)}</p>`:""}`;
  M.innerHTML=head+`<div class="sk" style="height:260px;margin-top:16px"></div>`;$("#sb").onclick=()=>suGo("list");
  let text,P=null;try{text=await setupText(s)}catch(e){if(id!==run)return;M.innerHTML=head+`<p class="bad">This setup didn't load. Check your signal and try again.</p><button id="again">Try again</button>`;$("#sb").onclick=()=>suGo("list");$("#again").onclick=draw;return}
  if(id!==run)return;try{P=readSetup(s.game,text)}catch(e){}
  const rivals=setups.filter(x=>x.id!==s.id&&x.game===s.game).sort((a,b)=>(b.car===s.car)-(a.car===s.car)||(b.track===s.track)-(a.track===s.track)),G=[...new Set((P?.rows||[]).map(r=>r.g))];
  const four4=w=>w.map((v,i)=>`<span><i>${["LF","RF","LR","RR"][i]}</i>${esc(v||"None")}</span>`).join("");
  const line=r=>r.w?`<div class="wh"><b>${esc(r.k)}</b><div>${four4(r.w)}</div></div>`:`<div class="kv"><span>${esc(r.k)}</span><b>${esc(r.v)}</b></div>`;
  const all=P?G.map(g=>`<details class="gr"${g===G[0]||g==="Wheels"?" open":""}><summary>${esc(g)}</summary>${P.rows.filter(r=>r.g===g).map(line).join("")}</details>`).join("")+(s.game==="LMU"?"":`<p class="mu sm">These are the numbers saved in the file. ${s.game==="ACC"?"ACC saves clicks, so they won't match the units in the garage.":"Some are clicks, so they may not match the units in the garage."}</p>`):`<p class="mu">The file is saved, but its settings can't be shown here. You can still download it.</p>`;
  M.innerHTML=head+`<button class="p wide" id="sd">Download setup</button><details><summary>Where the file goes on your PC</summary><p class="mu">Open fierrovector.com/app in your PC's browser and download it there. Then put it in this folder, using the game's own track folder:</p><p class="path">${esc(GAMES[s.game].p)}</p></details>
  ${P&&rivals.length?`<label for="sc2" style="margin-top:18px">Compare with</label><select id="sc2" class="pick"><option value="">Pick a setup</option>${rivals.map(x=>`<option value="${esc(x.id)}">${esc(x.title)}, ${esc(suMine(x)?"yours":nm(x.driver))}${x.track!==s.track?", "+esc(shortTrack(x.track)):""}</option>`).join("")}</select>`:""}<div id="sv">${all}</div>
  ${suMine(s)?`<div class="sect"><button class="wide" id="se" style="margin-top:0">Edit setup</button><button class="wide bad" id="sx">Delete setup</button></div>`:""}`;
  $("#sb").onclick=()=>suGo("list");
  $("#sd").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/octet-stream"}));a.download=s.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
  if($("#sc2"))$("#sc2").onchange=async e=>{const V=$("#sv"),o=setups.find(x=>x.id===e.target.value),pick=su.cmp=e.target.value;if(!o){V.innerHTML=all;return}V.innerHTML=`<div class="sk" style="height:160px"></div>`;
    let Q;try{Q=readSetup(o.game,await setupText(o))}catch(x){if(id===run&&su.cmp===pick)V.innerHTML=`<p class="bad">That setup didn't load. Pick it again to retry.</p>`;return}
    if(id!==run||su.cmp!==pick)return;
    const nameOf=r=>r.g+"|"+r.k,val=r=>r?r.w?r.w.join("|"):r.v:null,find=(X,k)=>X.rows.find(r=>nameOf(r)===k),keys=[...new Set(P.rows.concat(Q.rows).map(nameOf))],D=keys.filter(k=>val(find(P,k))!==val(find(Q,k)));
    const cell=r=>!r?"Not set":r.w?new Set(r.w).size===1?`${esc(r.w[0])} all round`:four4(r.w):esc(r.v);
    V.innerHTML=`<h3 style="margin:18px 0 4px">${D.length?`${D.length} ${D.length===1?"setting is":"settings are"} different`:"These two are identical"}</h3><p class="mu sm">${keys.length-D.length} match.${o.car!==s.car?" These are for different cars, so some won't carry over.":""}</p>${D.length?`<div class="df hd"><span>This one</span><span>${esc(o.title)}</span></div>`+D.map(k=>`<div class="df"><b>${esc((find(P,k)||find(Q,k)).k)}</b><span>${cell(find(P,k))}</span><span>${cell(find(Q,k))}</span></div>`).join(""):""}`};
  if($("#se"))$("#se").onclick=()=>suGo("edit",s.id);
  if($("#sx"))$("#sx").onclick=async e=>{const b=e.target;if(!b.dataset.sure){b.dataset.sure="1";b.textContent=s.shared?"Tap again to delete it for everyone":"Tap again to delete it";return}b.disabled=true;try{const r=await rpc("ps_setup_delete",{...suAuth(),p_id:s.id});if(r.status!=="ok"&&r.status!=="gone")throw r.status;setups=setups.filter(x=>x.id!==s.id);ls.set("setups",JSON.stringify(setups));suAt=0;suGo("list");toast("Setup deleted")}catch(x){b.disabled=false;toast(typeof x==="string"?suMsg(x):"Unable to connect, so it wasn't deleted")}};
}
function setupForm(){
  const s=setups.find(x=>x.id===su.id&&suMine(x)),all=f=>[...new Set(laps.map(f).concat(setups.map(f)))].sort();let file=null;
  M.innerHTML=`<h2>${s?"Edit setup":"Add a setup"}</h2><form id="sf">
  <label class="btn" for="sfl" id="sfn">${s?"Replace the file":"Choose setup file"}</label><input id="sfl" type="file" class="vh"><p class="mu sm" id="sfi">${s?esc(s.file_name):"LMU saves .svm files, ACC .json and Assetto Corsa .ini."}</p>
  <label for="s1">Name</label><input id="s1" required maxlength="60" autocomplete="off" placeholder="Stable race, full tank" value="${esc(s?.title)}">
  <label for="s2">Track</label><input id="s2" required maxlength="80" autocomplete="off" list="s2l" value="${esc(s?.track??(laps.some(l=>key(l)===sel.track)?sel.track.split("|")[1]:""))}"><datalist id="s2l">${all(l=>l.track).map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  <label for="s3">Car</label><input id="s3" required maxlength="80" autocomplete="off" list="s3l" value="${esc(s?car(s.car):"")}"><datalist id="s3l">${[...new Set(all(l=>l.car).map(brand))].map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  <fieldset><legend>Built for</legend><div class="seg" style="margin:0">${KINDS.map(k=>`<button type="button" data-k="${k}" aria-pressed="${k===(s?.kind||"Race")}">${k}</button>`).join("")}</div></fieldset>
  <label for="s4">Best lap with it (optional)</label><input id="s4" autocomplete="off" placeholder="1:50.000" value="${s?.lap_time?fmt(s.lap_time):""}">
  <label for="s5">Notes (optional)</label><textarea id="s5" rows="3" maxlength="500" placeholder="How it drives, fuel load, track temperature">${esc(s?.notes)}</textarea>
  <label class="ck"><input type="checkbox" id="s6"${s?.shared?" checked":""}><span>Share with friends in your space</span></label><p class="mu sm">Leave it off and only you can see it.</p>
  <p class="sm bad" id="ser" role="alert"></p><button class="p wide">${s?"Save changes":"Add setup"}</button></form><button class="wide" id="sq">Cancel</button>`;
  const err=t=>$("#ser").textContent=t;let kind=s?.kind||"Race";
  $("#sq").onclick=()=>s?suGo("one",s.id):suGo("list");
  document.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{kind=b.dataset.k;document.querySelectorAll("[data-k]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  $("#sfl").onchange=async e=>{const f=e.target.files[0];if(!f)return;const bad=t=>{file=null;$("#sfi").textContent=t;$("#sfi").className="sm bad"};
    const m=f.name.match(/^(.*)\.(svm|json|ini)$/i),x=m?.[2].toLowerCase(),game=Object.keys(GAMES).find(g=>GAMES[g].x==="."+x);
    if(!game)return bad("That isn't a setup file. Pick a .svm, .json or .ini file.");if(f.size>65536)return bad("That file is too big to be a setup.");
    const text=(await f.text()).replace(/\0/g,"");let P;try{P=readSetup(game,text)}catch(z){return bad(`That doesn't look like a ${GAMES[game].n} setup.`)}
    if(new Blob([text]).size>65536)return bad("That file is too big to be a setup.");
    const base=m[1].replace(/[\/\\:*?"<>|\x00-\x1f\x7f]+/g,"_").replace(/\.{2,}/g,".").trim().slice(0,80).replace(/\.+$/,"")||"setup";
    file={game,text,name:base+"."+x};$("#sfi").className="mu sm";$("#sfi").textContent=`${f.name}, ${GAMES[game].n}. ${P.rows.length} settings found.`;
    // fill in what the file tells us, but never over something they typed
    const put=(q,v)=>{const i=$(q);if(!i.value||i.value===i.dataset.auto)i.value=i.dataset.auto=v};
    put("#s1",base.replace(/_/g," ").slice(0,60));put("#s3",P.car.replace(/_/g," ").slice(0,80))};
  $("#sf").onsubmit=async e=>{e.preventDefault();const v=q=>$(q).value.trim(),t=v("#s4")?parseT(v("#s4")):null,b=e.target.querySelector("button.p");
    if(!file&&!s)return err("Choose the setup file first.");if(!v("#s1")||!v("#s2")||!v("#s3"))return err("Fill in the name, track and car.");if(v("#s4")&&!t)return err("Write the lap time like 1:50.000.");
    err("");b.disabled=true;const p_data={title:v("#s1"),game:file?.game||s.game,track:v("#s2"),car:s&&v("#s3")===car(s.car)?s.car:v("#s3"),kind,notes:v("#s5"),lap_time:t,shared:$("#s6").checked};
    try{const r=await rpc("ps_setup_save",{...suAuth(),p_id:s?.id||null,p_data,p_file_name:file?.name||null,p_file:file?.text||null});if(r.status!=="ok"){b.disabled=false;return err(suMsg(r.status))}
      await pullSetups();setups.some(x=>x.id===r.id)?suGo("one",r.id):suGo("list");toast(s?"Changes saved":"Setup added")}
    catch(x){b.disabled=false;err("Unable to save. Check your signal and try again.")}};
}
