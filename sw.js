// Keeps the whole game on the phone. 25376cba59 is filled in by build.mjs, so each release replaces the last one.
const NAME = 'touch-bass-25376cba59', FILES = ['./', 'index.html', 'style.css', 'game.js', 'lilita.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png']
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(n => n.startsWith('touch-bass-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit ?? fetch(e.request))) })
