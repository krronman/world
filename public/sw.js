const version='world-1'
self.oninstall=e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(['/', '/index.html','/main.js','/terrain.js','/player.js','/bag.js','/three.module.js','/three.core.js'])))
self.onfetch=e=>e.respondWith(
  fetch(e.request).catch(()=>caches.match(e.request,{ignoreSearch:true}))
)
