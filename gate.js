"use strict";
// The front page and demo are open to everyone. With OPEN=false the demo is only for testers and people who are signed in.
// This hides the pages. The download and everyone's laps are protected by the server.
(()=>{
  const OPEN=true,html=document.documentElement,show=()=>html.classList.remove("lock");
  if(OPEN)return show();
  const door=new URL("testers/",document.currentScript.src),get=k=>{try{return localStorage.getItem(k)||""}catch(e){return""}},key=get("fv-tester"),code=get("fv-code");
  const ask=(fn,body)=>fetch("https://lpedwlvhaqjpeimgpbzx.supabase.co/rest/v1/rpc/"+fn,{method:"POST",headers:{"Content-Type":"application/json",apikey:"sb_publishable_jrEOVDLKlOaqmJ_Kut4SSQ_iNoaDcuz"},body:JSON.stringify(body)}).then(r=>r.ok);
  (async()=>{
    try{if(key&&await ask("ps_tester_open",{p_key:key,p_full:false})||code&&await ask("ps_member_list",{p_code:code}))return show()}catch(e){}
    location.replace(door);
  })();
})();
