// Fierro Vector: network first, saved copy when offline. Only touches its own cache.
const C="fierro-42",F=["./","app.css?v=42","app.js?v=42","times.js?v=42","setups.js?v=42","spaces.js?v=42","privacy.js?v=42","../irons.js?v=42","../theme.js?v=42","manifest.webmanifest","icon-192.png","../fonts/archivo.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("fierro-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request).then(m=>m||(e.request.mode==="navigate"?caches.match("./"):Response.error()))))});
