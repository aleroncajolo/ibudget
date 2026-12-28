// Abre sin internet. Primero busca lo nuevo en la red; si no hay, usa lo guardado.
const V = 'ibudget-32', FILES = ['./','style.css','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','js/app.js','js/core.js','js/ai.js','js/files.js','js/xlsx.js','js/drive.js','js/config.js','js/rates.js','js/lang.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f,{cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^(mio|ibudget)-/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Android: lo que llega desde "Compartir" se guarda aquí un momento; la app lo lee al abrir y lo borra
async function shared(req) {
  const home = new URL('./', self.registration.scope).href;
  try {
    const l = (await req.formData()).getAll('files').filter(f => f && typeof f !== 'string' && f.size); await caches.delete('compartido'); const c = await caches.open('compartido');
    await Promise.all(l.map((f,i) => c.put(`${home}_compartido/${i}`, new Response(f, {headers:{'content-type':f.type || 'application/octet-stream', 'x-name':encodeURIComponent(f.name || ''), 'x-t':String(Date.now())}}))));
    return Response.redirect(home + (l.length ? '?compartido=1' : '?compartido=no'), 303);
  } catch { return Response.redirect(home + '?compartido=no', 303); }
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && e.request.url === new URL('./compartir', self.registration.scope).href) return e.respondWith(shared(e.request));
  const u = new URL(e.request.url), mine = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || !(mine || font)) return;
  e.respondWith((mine ? fetch(e.request.url,{cache:'no-cache'}) : fetch(e.request)).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await caches.match(e.request, {ignoreSearch:mine})) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())));
});
