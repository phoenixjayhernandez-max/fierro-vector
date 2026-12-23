"use strict";
(async()=>{
  const lb=document.querySelector("#look"),isD=()=>look.apply(look.now()),ll=()=>lb.textContent=isD()?"Light":"Dark";lb.onclick=()=>{look.set(isD()?"light":"dark");ll()};ll();
  const $=s=>document.querySelector(s),D=await fetch("hero.json?v=24").then(r=>r.json());
  // the corners that cost this driver the most, worst three in red
  for(let k=0;k<20;k++)D.corners.forEach((a,i)=>D.corners.slice(i+1).forEach(b=>{const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],d=Math.hypot(x,y)||1,g=(58-d)/2;if(g>0){a.p=[a.p[0]-x/d*g,a.p[1]-y/d*g];b.p=[b.p[0]+x/d*g,b.p[1]+y/d*g]}})); // badges never overlap
  $("#cs").innerHTML=D.corners.filter(c=>c.seg).map(c=>`<path class="hot" d="M${c.seg.map(p=>p.join(" ")).join("L")}"/>`).join("")+D.corners.map((c,i)=>`<g class="cn" role="button" tabindex="0" data-i="${i}" aria-pressed="false" aria-label="${c.n}, costs ${c.lost.toFixed(2)} seconds" transform="translate(${c.p[0]} ${c.p[1]})"><circle class="halo" r="30"/><circle class="ring" r="23"/><text y="6" text-anchor="middle">${c.n}</text></g>`).join("");
  const pick=i=>{const c=D.corners[i],todo=c.todo.map(t=>t.replace(/ (\d+ (ft|mph))/," <b>$1</b>")).join(". ");
    document.querySelectorAll(".cn").forEach((e,j)=>e.setAttribute("aria-pressed",j===i));
    $("#held").innerHTML=`<div><h2>${c.n} costs you ${c.lost.toFixed(2)}s a lap</h2><p>${c.what}. ${todo?todo+".":c.fix}</p></div>`};
  document.querySelectorAll(".cn").forEach(e=>{const go=()=>pick(+e.dataset.i);e.onclick=go;e.onkeydown=k=>{if(k.key==="Enter"||k.key===" "){k.preventDefault();go()}}});
  pick(0);
  // your own iron
  const nm=$("#nm"),draw=()=>{const n=nm.value.trim()||"Phoenix";$("#irons").innerHTML=MARKS.map((m,i)=>`<div>${iron(n,i,"currentColor",6)}<span>${m}</span></div>`).join("")};nm.oninput=draw;draw();
})();
