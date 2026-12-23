// Light, dark, or whatever the phone is set to. Runs before the page draws so it never flashes the wrong one.
const look={now(){try{const t=localStorage.getItem("fv-look");return t==="light"||t==="dark"?t:"auto"}catch(e){return"auto"}},
  apply(t){const r=document.documentElement;t==="auto"?delete r.dataset.theme:r.dataset.theme=t;const d=t==="dark"||t==="auto"&&matchMedia("(prefers-color-scheme:dark)").matches;document.querySelector("meta[name=theme-color]")?.setAttribute("content",d?"#1c33b0":"#9ab6ff");return d},
  set(t){try{localStorage.setItem("fv-look",t)}catch(e){}this.apply(t)}};
look.apply(look.now());matchMedia("(prefers-color-scheme:dark)").addEventListener("change",()=>look.apply(look.now()));
