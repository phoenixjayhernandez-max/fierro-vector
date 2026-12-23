"use strict";
(()=>{
  const el=q=>document.querySelector(q),tab=v=>el(`nav [data-v=${v}]`).click(),mode=m=>()=>{tab("study");when(`[data-mode=${m}]`,b=>b.click())};
  const when=(q,f,n=40)=>{const e=el(q);if(e)f(e);else if(n)setTimeout(()=>when(q,f,n-1),100)};
  const S=[
    ["You're Alex","This is a made-up team of four. At the top is the next corner you could take, and who has it now.",()=>tab("team")],
    ["Whoever's fastest brands it","Every corner carries the iron of the driver who's quickest through it. Tap one to see who's behind them, and what you'd change to take it.",()=>tab("own")],
    ["Race their ghost","Press Race it. Your lap and theirs start together, so you can see where they pull away.",()=>tab("cmp")],
    ["Learn the brake points","Every braking zone up close, with how far out the brakes go on.",mode("brake")],
    ["Quiz yourself","Ten questions on this lap. Your best score is saved to your profile.",mode("quiz")],
    ["Make it yours","This is your profile. Tap Edit profile to pick your iron and color. Nothing here is saved, so mess around.",()=>tab("me")]];
  let i=0;
  const show=(go=true)=>{const[t,x,f]=S[i];el("#tt").textContent=t;el("#tx").textContent=x;el("#tn").textContent=`${i+1} of ${S.length}`;el("#bk").disabled=!i;el("#fw").textContent=i===S.length-1?"Start over":"Next";if(go){f();scrollTo(0,0)}};
  const shut=v=>{el("#tour").hidden=v;el("#open").hidden=!v;document.body.classList.toggle("shut",v)};
  el("#bk").onclick=()=>{i--;show()};el("#fw").onclick=()=>{i=(i+1)%S.length;show()};
  el("#hide").onclick=()=>{shut(true);el("#open").focus()};el("#open").onclick=()=>{shut(false);el("#fw").focus()};
  show(false);
})();
