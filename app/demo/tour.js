"use strict";
(()=>{
  const el=q=>document.querySelector(q),tab=v=>el(`nav [data-v=${v}]`).click(),mode=m=>()=>{tab("study");when(`[data-mode=${m}]`,b=>b.click())};
  const when=(q,f,n=40)=>{const e=el(q);if(e)f(e);else if(n)setTimeout(()=>when(q,f,n-1),100)};
  const S=[
    ["This is your home page","You're Alex, a made-up driver at Circuit of the Americas. The corner that costs you the most is at the top, measured against your own best lap, with what to do about it.",()=>tab("home")],
    ["Learn that corner","Study shows where you brake, how slow you get and which gear. Swipe through every corner.",mode("guide")],
    ["See your brake points","Every braking zone up close, with how far out the brakes go on.",mode("brake")],
    ["Quiz yourself","Ten questions on your own lap, for when you're away from the rig.",mode("quiz")],
    ["Race your best lap","Your last lap against your best. Press Race it and watch where it gets away.",()=>tab("cmp")],
    ["Bring friends if you want","You don't need them. If they join, you can see who's fastest through each corner and take it back.",()=>tab("team")]];
  let i=0;
  const show=(go=true)=>{const[t,x,f]=S[i];el("#tt").textContent=t;el("#tx").textContent=x;el("#tn").textContent=`${i+1} of ${S.length}`;el("#bk").disabled=!i;el("#fw").textContent=i===S.length-1?"Start over":"Next";if(go){f();scrollTo(0,0)}};
  const shut=v=>{el("#tour").hidden=v;el("#open").hidden=!v;document.body.classList.toggle("shut",v)};
  el("#bk").onclick=()=>{i--;show()};el("#fw").onclick=()=>{i=(i+1)%S.length;show()};
  el("#hide").onclick=()=>{shut(true);el("#open").focus()};el("#open").onclick=()=>{shut(false);el("#fw").focus()};
  show(false);
})();
