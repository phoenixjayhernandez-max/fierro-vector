// Your space: who's in it, letting someone join, blocking and reporting. The server decides all of it; this only shows it.
const WHY=["Mean or threatening","Sexual or violent","Shares private information","Cheating or fake laps","Something else"];
const JOIN={wrong:"That code doesn't work. Codes let in one person and stop after 7 days, so ask for a new one.",slow:"Too many tries. Wait an hour, then try again.",already:"You're already in this space.",name:"Someone there already drives under the same name as you. Ask them to sort that out first.","same pc":"That space already has laps from your PC. Ask whoever runs it to take those out first.",full:"That space is full.","have people":"There are people in your space. Take them out first, then you can join another one.",owner:"You run Fierro Vector, so your space has to stay put. Invite them to yours instead.",waiting:"You need to be let in first."};
let spc={code:"",ask:null,form:""};
// Everything on this phone came from the old space, so it's cleared before the new one loads.
async function moved(msg){laps=[];people={};accts=[];seen=null;for(const k of["laps","people","seen","accts","setups"])ls.del(k);cache.clear();suClear();spc={code:"",ask:null,form:""};prof="";sel={track:"",a:"",b:"",s:""};for(let n=0;busy&&n<50;n++)await new Promise(z=>setTimeout(z,100));await sync(true);await checkIn();view="team";draw();scrollTo(0,0);toast(msg)}
function spaceBox(){
  if(DEMO)return`<h2>Your space</h2><p class="mu">Only people you invite can see your laps. In the real app, you make a code here and send it to a friend.</p>`;
  if(!signed())return`<h2>Your space</h2><p class="mu">Set up your account in <b>Me</b> to choose who joins you.</p>`;
  const S=info?.space;if(!S)return`<h2>Your space</h2><p class="mu" id="spw">Checking</p>`;
  const F=friends(),A=spc.ask;
  return`<h2>${S.mine?"Your space":esc(S.host)+"'s space"}</h2><p class="mu">${S.mine?F.length?"People in it see each other's laps, profiles and live driving, unless they turn it off. You choose who joins.":"It's just you. Nobody else sees your laps unless you invite them.":`You joined ${esc(S.host)}. People here see each other's laps, profiles and live driving, unless they turn it off.`}</p>
  <button class="tx" id="spv">Choose what they see</button>
  ${S.mine?spc.code?`<p class="rcode num">${esc(spc.code)}</p><p class="mu sm">Send this to one person you know. It works once, and stops after 7 days.</p><button class="p wide" id="spsh">Share code</button><button class="wide" id="spin">Make a new code</button>`:`<button class="p wide" id="spin">Invite someone</button>${S.invite?`<p class="mu sm">Your last code still works. Making a new one turns it off.</p>`:""}`:`<button class="wide" id="splv">Leave this space</button><p class="mu sm">You keep your laps, setups and profile. They go back to a space of your own.</p>`}
  ${A?`<div class="fix"><h3>Join ${esc(A.host)}'s space?</h3><p>${A.people===1?"They'll":`${esc(A.host)} and ${A.people-1} ${A.people===2?"other person":"others"} will`} see your laps, profile, track notes and live driving, and you'll see theirs. To turn any of that off first, go to <b>Me</b>, then <b>Privacy</b>.</p><button class="p wide" id="spgo">Join</button><button class="wide" id="spno">Cancel</button></div>`:info.owner||S.mine&&F.length?"":`<details><summary>I have a code</summary><form id="spj"><label for="spc">Code from your friend</label><input id="spc" required maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX"><p class="sm bad" id="spe" role="alert"></p><button class="wide go2">Look it up</button></form></details>`}
  ${S.blocked.length?`<details><summary>People you blocked</summary>${S.blocked.map(b=>`<div class="rec"><span><b>${esc(b.name)}</b></span><button data-ub="${esc(b.id)}" aria-label="Unblock ${esc(b.name)}">Unblock</button></div>`).join("")}</details>`:""}`;
}
const twice=(b,t)=>{if(b.dataset.sure)return true;b.dataset.sure="1";b.textContent=t;return false};
async function spCall(b,fn,args,done){b.disabled=true;try{const r=await rpc(fn,{p_token:pin,...args});if(r.status==="ok")return await done(r);b.disabled=false;toast(JOIN[r.status]||(r.status==="gone"?"They're not in this space anymore.":NONET));await checkIn()}catch(e){b.disabled=false;if(e.gone)return gone();toast(NONET)}}
function bindSpace(){
  if(DEMO||!signed())return;
  if(!info?.space){const id=run;checkIn().then(()=>{if(id!==run)return;if(info?.space)draw();else if($("#spw"))$("#spw").textContent="Unable to load this right now."});return}
  const on=(i,f)=>{const e=$(i);if(e)e.onclick=()=>f(e)};
  on("#spv",()=>{view="priv";draw();scrollTo(0,0)});
  on("#spin",b=>spCall(b,"ps_space_invite",{},async r=>{spc.code=r.code;await checkIn();draw();$(".rcode")?.scrollIntoView({block:"center"})}));
  on("#spsh",async()=>{const t=`Join my space on Fierro Vector. Make an account at ${new URL("./",location.href).href.replace(/[?#].*/,"")}, open Team, tap "I have a code" and type ${spc.code}`;try{if(navigator.share){await navigator.share({title:"Fierro Vector",text:t});return}}catch(e){if(e.name==="AbortError")return}try{await navigator.clipboard.writeText(t);toast("Copied")}catch(e){toast("Couldn't copy it. Press and hold the code instead.")}});
  on("#splv",b=>twice(b,"Tap again to leave")&&spCall(b,"ps_space_leave",{},()=>moved("You're in your own space")));
  on("#spno",()=>{spc.ask=null;draw()});on("#spgo",b=>spCall(b,"ps_space_join",{p_code:spc.ask.code,p_go:true},r=>moved(`You joined ${r.host}`)));
  if($("#spj"))onForm("#spj","#spe",async()=>{const c=$("#spc").value,r=await rpc("ps_space_join",{p_token:pin,p_code:c});if(r.status!=="ask")return JOIN[r.status]||NONET;spc.ask={...r,code:c};draw();$("#spgo").scrollIntoView({block:"center"})});
  document.querySelectorAll("[data-ub]").forEach(b=>b.onclick=()=>spCall(b,"ps_block",{p_id:b.dataset.ub},async()=>{await checkIn();await sync(true);draw();toast("Unblocked")}));
}
// Under someone else's profile
function personBox(d){
  if(DEMO||!signed())return"";const S=info?.space,acc=accts.includes(d),n=esc(nm(d));
  return`<h2>Something wrong?</h2>${spc.form===d?`<form id="rpf"><label for="rpw">What happened</label><span class="su2"><select id="rpw">${WHY.map(w=>`<option>${w}</option>`).join("")}</select></span><label for="rpn">Anything else we should know</label><textarea id="rpn" rows="3" maxlength="300"></textarea><p class="mu sm">This goes to whoever runs Fierro Vector, with your name and email. ${n} isn't told.</p><p class="sm bad" id="rpe" role="alert"></p><button class="p wide">Send report</button><button type="button" class="wide" id="rpx">Cancel</button></form>`:`<button class="wide" id="rpo">Report ${n}</button>`}
  ${acc?`${S?.mine?`<button class="wide" id="prm">Take ${n} out of your space</button>`:""}<button class="wide bad" id="pbl">Block ${n}</button><p class="mu sm">${S?.mine?`Either way, ${n} keeps their own laps. Blocking also stops them from using a new code.`:"You won't see each other's laps, profiles, setups or live driving, and radio stops both ways. They aren't told."}</p>`:""}`;
}
function bindPerson(d){
  if(DEMO||!signed())return;const on=(i,f)=>{const e=$(i);if(e)e.onclick=()=>f(e)};
  on("#rpo",()=>{spc.form=d;draw();$("#rpf")?.scrollIntoView({block:"start"})});on("#rpx",()=>{spc.form="";draw()});
  if($("#rpf"))onForm("#rpf","#rpe",async()=>{const r=await rpc("ps_report",{p_token:pin,p_driver:d,p_reason:$("#rpw").value,p_note:$("#rpn").value});if(r.status!=="ok")return r.status==="slow"?"That's a lot of reports today. Email us instead.":"They're not in this space anymore.";spc.form="";draw();toast("Report sent")});
  on("#prm",b=>twice(b,"Tap again to take them out")&&spCall(b,"ps_space_remove",{p_driver:d},()=>moved(`${nm(d)} is out`)));
  on("#pbl",b=>twice(b,"Tap again to block")&&spCall(b,"ps_block",{p_driver:d},()=>moved("Blocked")));
}
