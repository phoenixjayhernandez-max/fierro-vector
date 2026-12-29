// Fierro Vector: network first, saved copy when offline. Only touches its own cache.
const C="fierro-44",F=["./","app.css?v=44","app.js?v=44","times.js?v=44","setups.js?v=44","spaces.js?v=44","privacy.js?v=44","../irons.js?v=44","../theme.js?v=44","manifest.webmanifest","icon-192.png","../fonts/archivo.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("fierro-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
  // the page itself is always checked with the site, so a saved copy can't hold back an update
  e.respondWith((e.request.mode==="navigate"?fetch(e.request.url,{cache:"no-cache"}).then(r=>r.redirected?fetch(e.request):r):fetch(e.request)).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request).then(m=>m||(e.request.mode==="navigate"?caches.match("./"):Response.error()))))});
