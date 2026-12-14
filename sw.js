"use strict";
const name="lumina-fictional-preview-v4";
const allowed=["./","./index.html","./demo.js?v=20261214-3","./manifest.webmanifest","./icon-192.png","./icon-512.png","./Lumina_Handwriting_Sample_Sheets.pdf","./Lumina_Handwriting_Labels.json"].map(x=>new URL(x,self.registration.scope).href);
self.addEventListener("install",e=>e.waitUntil(caches.open(name).then(c=>c.addAll(allowed))));
self.addEventListener("activate",e=>e.waitUntil(caches.delete("lumina-fictional-preview-v3")));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET" || !allowed.includes(e.request.url))return;
 e.respondWith(fetch(e.request,{cache:"no-cache"}).then(async response=>{if(response.ok){try{const c=await caches.open(name);await c.put(e.request,response.clone());}catch{}}return response;}).catch(()=>caches.open(name).then(c=>c.match(e.request))));
});
