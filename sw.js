"use strict";
const name="lumina-fictional-preview-v1";
const allowed=["./","./index.html","./demo.js","./manifest.webmanifest","./icon-192.png","./icon-512.png","./Lumina_Handwriting_Sample_Sheets.pdf","./Lumina_Handwriting_Labels.json"].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener("install",e=>e.waitUntil(caches.open(name).then(c=>c.addAll(allowed))));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET" || !allowed.includes(e.request.url))return;
 e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))));
});
