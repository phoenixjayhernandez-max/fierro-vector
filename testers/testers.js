"use strict";
(()=>{
  const $=s=>document.querySelector(s),say=$("#say"),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const lb=$("#look"),isD=()=>look.apply(look.now()),ll=()=>lb.textContent=isD()?"Light":"Dark";lb.onclick=()=>{look.set(isD()?"light":"dark");ll()};ll();
  const URL0="https://lpedwlvhaqjpeimgpbzx.supabase.co/rest/v1/rpc/ps_tester_open",PUB="sb_publishable_jrEOVDLKlOaqmJ_Kut4SSQ_iNoaDcuz";
  let key=new URLSearchParams(location.hash.slice(1)).get("key")||"";
  try{if(key)localStorage.setItem("fv-tester",key);else key=localStorage.getItem("fv-tester")||""}catch(e){}
  const link=()=>location.origin+location.pathname+"#key="+encodeURIComponent(key),win=/Windows/.test(navigator.userAgent);
  const page=(h,p,rest="")=>{say.innerHTML=`<h1>${h}</h1><p>${p}</p>${rest}`};
  const open=async full=>{let r;try{r=await fetch(URL0,{method:"POST",headers:{"Content-Type":"application/json",apikey:PUB},body:JSON.stringify({p_key:key,p_full:full})})}catch(e){throw new Error("offline")}
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||"server");return j};
  const closed=()=>{$("#more").hidden=true;try{localStorage.removeItem("fv-tester")}catch(e){}
    page("This link is off","Ask Phoenix for a new one.")};
  const retry=()=>{page("Couldn’t check your link","Check your connection and try again.",'<div class="acts"><button class="btn" id="again">Try again</button></div>');$("#again").onclick=start};
  async function start(){
    if(!key)return page("Private testing","Fierro Vector isn’t out yet. Testers each get their own link from Phoenix. If you have one, open it here.");
    let t;try{t=await open(false)}catch(e){return e.message==="link is off"?closed():retry()}
    $("#more").hidden=false;const hi=`You’re in, ${esc(t.name)}`,what="Fierro Vector shows which corners cost you the most and what to change. You’re one of the first to try it.";
    if(!t.uploaded_at)return page(hi,"The download isn’t up yet. Try this link again later.",'<div class="acts"><a class="btn" href="../app/demo/">Try the demo</a></div>');
    if(!win){page(hi,"It runs on your Windows PC, so open this link there to download it.",`<div class="acts"><button class="btn" id="send">${navigator.share?"Send the link to my PC":"Copy the link"}</button><a class="link un" href="../app/demo/">Try the demo</a><a class="link un" href="../">See what it does</a></div><p class="works" id="msg" role="status">It’s your own link, so keep it to yourself.</p>`);
      $("#send").onclick=async()=>{if(navigator.share){try{await navigator.share({title:"Fierro Vector",url:link()})}catch(e){}return}
        try{await navigator.clipboard.writeText(link());$("#msg").textContent="Copied. Open it on your PC."}catch(e){$("#msg").textContent="Couldn’t copy it. Copy it from the address bar."}};return}
    page(hi,what,`<div class="acts"><button class="btn" id="dl">Download for Windows</button><a class="link un" href="../app/demo/">Try the demo</a><a class="link un" href="../">See what it does</a></div><p class="works" id="msg" role="status"></p>`);
    const b=$("#dl"),msg=$("#msg"),left=n=>n===1?"1 download":n+" downloads",base="It puts you on Phoenix’s team. This link is only for you.";
    if(t.left<1){b.disabled=true;msg.textContent="This link has used all its downloads. Ask Phoenix for a new one.";return}
    msg.textContent=base;
    // Their app comes from the server, the installer around it is a plain file. Put together here, so the app itself is never public.
    const give=(parts,type,name)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(parts,{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
    b.onclick=async()=>{b.disabled=true;b.textContent="Downloading";
      try{const q=await fetch("../setup/base.exe?v=1");if(!q.ok)throw new Error("base");const base=await q.arrayBuffer();
        const f=await open(true),app=Uint8Array.from(atob(f.data.replace(/\s/g,"")),c=>c.charCodeAt(0)),end=new Uint8Array(16);
        new DataView(end.buffer).setBigUint64(0,BigInt(app.length),true);end.set(new TextEncoder().encode("FVPAYLD1"),8);
        give([base,app,end],"application/octet-stream","Fierro Vector Setup.exe");
        t.left=f.left;msg.innerHTML=`It’s in your Downloads folder. ${f.left?`This link has ${left(f.left)} left.`:"That was this link’s last download."} <button class="link un" id="zip" type="button">Get the zip instead</button>`;
        $("#zip").onclick=()=>give([app],"application/zip","Fierro Vector.zip")}
      catch(e){if(e.message==="link is off")return closed();msg.textContent=e.message==="no downloads left"?"This link has used all its downloads. Ask Phoenix for a new one.":"Couldn’t download it. Check your connection and try again."}
      b.textContent="Download for Windows";b.disabled=t.left<1}}
  addEventListener("hashchange",()=>location.reload());start();
})();
