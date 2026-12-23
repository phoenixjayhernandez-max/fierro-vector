"use strict";
(async()=>{
  const lb=document.querySelector("#look"),isD=()=>look.apply(look.now()),ll=()=>lb.textContent=isD()?"Light":"Dark";lb.onclick=()=>{look.set(isD()?"light":"dark");ll()};ll();
  const $=s=>document.querySelector(s),D=await fetch("hero.json?v=16").then(r=>r.json());
  const mark={Sam:[0,"var(--sam)"],Riley:[3,"var(--riley)"],Jordan:[5,"var(--jordan)"],Alex:[1,"var(--alex)"]},st=(d,w)=>iron(d,mark[d][0],"currentColor",w);
  // who holds each corner
  $("#cs").innerHTML=D.corners.map((c,i)=>`<g class="cn" role="button" tabindex="0" data-i="${i}" aria-pressed="false" aria-label="Corner ${i+1}, held by ${c.r[0][0]}" style="color:${mark[c.r[0][0]][1]}" transform="translate(${c.p[0]} ${c.p[1]})"><circle class="halo" r="30"/><circle class="ring" r="24"/><g transform="translate(-15.5 -15.5) scale(.31)" color="var(--mark)">${st(c.r[0][0],8).replace("<svg",'<svg width="100" height="100"')}</g></g>`).join("");
  const pick=i=>{const c=D.corners[i],[d,t]=c.r[0],m=c.r.find(x=>x[0]==="Alex"),g=m[1]-t;
    document.querySelectorAll(".cn").forEach((e,j)=>e.setAttribute("aria-pressed",j===i));
    $("#held").innerHTML=`<span style="color:${mark[d][1]}">${st(d,6)}</span><div><h2>Corner ${i+1} is ${d}’s</h2><p>${m===c.r[0]?`${c.r[1][0]} is ${(c.r[1][1]-t).toFixed(3)}s behind.`:`Alex is <b>${g.toFixed(3)}s</b> away. ${c.todo.length?"To take it: <b>"+c.todo.map((x,k)=>k?x[0].toLowerCase()+x.slice(1):x).join("</b>, and <b>")+"</b>.":"One clean run would do it."}`}</p></div>`};
  document.querySelectorAll(".cn").forEach(e=>{const go=()=>pick(+e.dataset.i);e.onclick=go;e.onkeydown=k=>{if(k.key==="Enter"||k.key===" "){k.preventDefault();go()}}});
  pick(5);
  // your own iron
  const nm=$("#nm"),draw=()=>{const n=nm.value.trim()||"Phoenix";$("#irons").innerHTML=MARKS.map((m,i)=>`<div>${iron(n,i,"currentColor",6)}<span>${m}</span></div>`).join("")};nm.oninput=draw;draw();
  // the race: a point every quarter second, joined up by the clock
  const put=(id,P,t)=>{const k=Math.min(P.length-1.001,t*4),i=Math.floor(k),f=k-i,a=P[i],b=P[i+1];$(id).setAttribute("transform",`translate(${a[0]+(b[0]-a[0])*f} ${a[1]+(b[1]-a[1])*f})`)};
  let raf=0,t=0;const END=86,go=$("#go"),show=()=>{put("#a",D.you,t);put("#b",D.them,t);$("#gap").firstChild.data=t.toFixed(1)+"s"};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;go.textContent=t>=END?"Race it again":"Race it"};
  go.onclick=()=>{if(raf)return stop();if(t>=END)t=0;go.textContent="Pause";let last=performance.now();const f=n=>{t=Math.min(END,t+Math.min(.1,(n-last)/1000)*4);last=n;show();if(t>=END)return stop();raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)};show();
})();
