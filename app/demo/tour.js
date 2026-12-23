"use strict";
(()=>{
  const el=q=>document.querySelector(q),tab=v=>el(`nav [data-v=${v}]`).click(),mode=m=>()=>{tab("study");when(`[data-mode=${m}]`,b=>b.click())};
  const when=(q,f,n=40)=>{const e=el(q);if(e)f(e);else if(n)setTimeout(()=>when(q,f,n-1),100)};
  const S=[
    ["Welcome to the demo team","You're Alex, one of four made-up drivers. This list is everyone's best lap at each track. On a real team it fills in by itself after you drive.",()=>tab("team")],
    ["Look at one lap","Green is fast and red is slow. Drag the slider to move around the track, and scroll down for speed, throttle and brake.",()=>tab("lap")],
    ["Find the time you're missing","Your lap against a teammate's. Red is where you lose time to them. Below the map are the spots that cost the most, with the reason.",()=>tab("cmp")],
    ["Learn the brake points","Every braking zone up close, with how far out the brakes go on.",mode("brake")],
    ["Go spot by spot","The guide takes you around one corner at a time, in driving order.",mode("guide")],
    ["Quiz yourself","Ten questions on this lap. Your best score is saved to your profile, so try one now.",mode("quiz")],
    ["Your profile","Your number, color, goals and quiz scores. You'd also invite teammates from here. Change anything you like, the demo resets when you reload.",()=>tab("me")]];
  let i=0;
  const show=(go=true)=>{const[t,x,f]=S[i];el("#tt").textContent=t;el("#tx").textContent=x;el("#tn").textContent=`${i+1} of ${S.length}`;el("#bk").disabled=!i;el("#fw").textContent=i===S.length-1?"Start over":"Next";if(go){f();scrollTo(0,0)}};
  const shut=v=>{el("#tour").hidden=v;el("#open").hidden=!v;document.body.classList.toggle("shut",v)};
  el("#bk").onclick=()=>{i--;show()};el("#fw").onclick=()=>{i=(i+1)%S.length;show()};
  el("#hide").onclick=()=>{shut(true);el("#open").focus()};el("#open").onclick=()=>{shut(false);el("#fw").focus()};
  show(false);
})();
