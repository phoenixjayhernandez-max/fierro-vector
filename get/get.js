"use strict";
// The Windows download. The server only hands it to people who are signed in and let in, so there's nothing here to unlock.
(()=>{
  const $=s=>document.querySelector(s),say=$("#say"),esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const lb=$("#look"),isD=()=>look.apply(look.now()),ll=()=>lb.textContent=isD()?"Light":"Dark";if(lb){lb.onclick=()=>{look.set(isD()?"light":"dark");ll()};ll()}
  const win=/Windows/.test(navigator.userAgent),page=(h,p,rest="")=>{say.innerHTML=`<h1>${h}</h1><p>${p}</p>${rest}`};
  const key=()=>{try{const k=localStorage.getItem("fv-pin")||"";return k.startsWith("fvs_")?k:""}catch(e){return""}};
  const open=async full=>{const r=await fetch("https://lpedwlvhaqjpeimgpbzx.supabase.co/rest/v1/rpc/ps_account_download",{method:"POST",headers:{"Content-Type":"application/json",apikey:"sb_publishable_jrEOVDLKlOaqmJ_Kut4SSQ_iNoaDcuz"},body:JSON.stringify({p_token:key(),p_full:full})}),j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.message||"server");return j};
  const demo='<a class="link un" href="../app/demo/">Try the demo</a>';
  function signIn(){$("#more").hidden=true;page("Sign in to download","Fierro Vector is in private testing, so you need an account that’s been let in.",`<div class="acts"><button class="btn" id="si">Sign in or create an account</button>${demo}</div>`);
    $("#si").onclick=()=>{try{sessionStorage.setItem("fv-next","get")}catch(e){}location.href="../app/"}}
  async function start(){
    if(!key())return signIn();
    let t;try{t=await open(false)}catch(e){if(e.message==="signed out")return signIn();page("Couldn’t check your account","Check your connection and try again.",'<div class="acts"><button class="btn" id="again">Try again</button></div>');$("#again").onclick=start;return}
    if(t.status==="waiting")return page(`You’re almost in, ${esc(t.name)}`,"Phoenix has to let you in first. Then you can download it here.",`<div class="acts">${demo}</div>`);
    if(t.status==="not up")return page("The download isn’t up yet",`You’re signed in, ${esc(t.name)}. Check back here later.`,'<div class="acts"><a class="btn" href="../app/">Open the app</a></div>');
    $("#more").hidden=false;
    if(!win)return page("Open this on your PC","Fierro Vector runs on Windows. On your PC, go to fierrovector.com, select Sign in to download and use this same account.",'<div class="acts"><a class="btn" href="../app/">Open the app</a></div>');
    page(`You’re in, ${esc(t.name)}`,"Download it, open the setup file, then do a few laps.",'<div class="acts"><button class="btn" id="dl">Download for Windows</button><a class="link un" href="../app/">Open the app</a></div><p class="works" id="msg" role="status">This copy is for you, so don’t pass it on.</p>');
    // The app comes from the server and the installer around it is a plain file. They're put together here, so the app itself is never public.
    const give=(parts,type,name)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(parts,{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)},b=$("#dl"),msg=$("#msg");
    b.onclick=async()=>{b.disabled=true;b.textContent="Downloading";
      try{const q=await fetch("../setup/base.exe?v=1");if(!q.ok)throw new Error("base");const base=await q.arrayBuffer(),f=await open(true);
        if(f.status!=="ok")msg.textContent=f.status==="limit"?"This account has used all its downloads. Ask Phoenix for more.":"The download isn’t available right now. Try again later.";
        else{const app=Uint8Array.from(atob(f.data.replace(/\s/g,"")),c=>c.charCodeAt(0)),end=new Uint8Array(16);new DataView(end.buffer).setBigUint64(0,BigInt(app.length),true);end.set(new TextEncoder().encode("FVPAYLD1"),8);
          give([base,app,end],"application/octet-stream","Fierro Vector Setup.exe");msg.innerHTML='It’s in your Downloads folder. <button class="link un" id="zip" type="button">Get the zip instead</button>';$("#zip").onclick=()=>give([app],"application/zip","Fierro Vector.zip")}}
      catch(e){if(e.message==="signed out")return signIn();msg.textContent="Couldn’t download it. Check your connection and try again."}
      b.disabled=false;b.textContent="Download for Windows"}}
  start();
})();
