const CACHE='fort-schritt-2026-12-22-r19'
const core=['/offline.html','/manifest.webmanifest','/style.css','/icon.svg','/wordmark.svg','/favicon.svg','/icon-192.png','/icon-512.png','/icon-mask.png','/postcards.js','/sights.js','/journey.js','/rounds.js','/challenge-cards.js','/earth.js','/history.js','/connect.js','/insights.js','/postcards/atlas.svg','/postcards/delhi-day.webp','/postcards/delhi-night.webp','/postcards/dubai-day.webp','/postcards/dubai-night.webp','/postcards/group.webp','/postcards/month.webp','/postcards/trophy.webp','/postcards/week.webp','/main.js','/share-app.js','/core.js','/network.js','/places.js','/map.js','/world-circle.js','/cosmos.js','/tiles.js','/lib/leaflet.js','/lib/leaflet.css','/lib/400Regular.woff','/lib/700Bold.woff','/lib/icons.js','/lib/maptools.js','/data/labels.json','/data/cities.json','/data/world.json']
const tiles=[]
for(const [z,x1,x2,y1,y2] of [[7,68,71,43,45],[11,1116,1118,709,711],[4,7,9,4,6]])for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)for(const p of ['d','n'])tiles.push('/data/'+[z,x,y].join('_')+p+'.webp')
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  await cache.addAll(core.map(path=>new Request(path,{cache:'reload'})))
  for(let i=0;i<tiles.length;i+=6)await Promise.allSettled(tiles.slice(i,i+6).map(url=>cache.add(url)))
  await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(id=>id.startsWith('fort-schritt-')&&id!==CACHE).map(id=>caches.delete(id)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return
 if(req.mode==='navigate'&&u.pathname==='/'){
  event.respondWith((async()=>{
   try{const res=await fetch(req);if(res.ok)return res}catch{}
   return (await caches.match('/offline.html'))||Response.error()
  })())
 }else if(core.includes(u.pathname)||tiles.includes(u.pathname)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(u.pathname)
   if(cached)return cached
   const response=await fetch(req)
   if(response.ok)await cache.put(u.pathname,response.clone())
   return response
  })())
 }
})

