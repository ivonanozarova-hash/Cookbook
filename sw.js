const CACHE='cookbook-shell-v17';
const SHELL=['./inventory.js','./pantry.js','./index.html','./style.css?v=7','./app.js?v=9','./manifest.webmanifest','./icon.svg','./sync.js','./migration.js?v=9'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    for(const path of SHELL){
      const req=new Request(new URL(path,self.registration.scope),{cache:'reload'})
      const response=await fetch(req)
      if(!response.ok||response.redirected||response.headers.has('Cross-Origin-Opener-Policy'))throw Error('Přihlaste se znovu')
      await cache.put(req,response)
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('cookbook-shell-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  if(event.request.mode==='navigate'&&['/','/index.html'].includes(url.pathname)){
    event.respondWith((async()=>{
      try{return await fetch(event.request,{cache:'no-cache'});}
      catch{return (await caches.match(new URL('./index.html',self.registration.scope).href))||Response.error();}
    })());
    return;
  }
  if(SHELL.some(path=>new URL(path,self.registration.scope).href===url.href)){
    event.respondWith((async()=>{
      try{const response=await fetch(event.request,{cache:'no-cache'});if(response.ok&&!response.redirected&&!response.headers.has("Cross-Origin-Opener-Policy")){const cache=await caches.open(CACHE);await cache.put(event.request,response.clone());return response;}return response;}
      catch{return (await caches.match(event.request))||Response.error();}
    })());
  }
});