// Abre sin internet. Primero busca lo nuevo en la red; si no hay, usa lo guardado.
const V = 'ibudget-24', FILES = ['./','style.css','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','js/app.js','js/core.js','js/ai.js','js/files.js','js/xlsx.js','js/drive.js','js/config.js','js/rates.js','js/lang.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f,{cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^(mio|ibudget)-/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), mine = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(mine || font)) return;
  e.respondWith((mine ? fetch(e.request.url,{cache:'no-cache'}) : fetch(e.request)).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await caches.match(e.request, {ignoreSearch:mine})) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
