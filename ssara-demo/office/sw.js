/* S-Sara Office: opens instantly from the copy kept on this device, and refreshes it in the background.
   Data never goes through here (it comes live from the cloud database). */
const CACHE = 'ssd-office-v4';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ssd-office') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || /firebasedatabase\.app|firebaseio\.com/.test(u.host) || r.headers.get('accept') === 'text/event-stream') return;
  const okHost = u.origin === location.origin || /cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com|unpkg\.com/.test(u.host);
  if (!okHost) return;
  // libraries with a fixed version never change: take the saved copy
  if (u.origin !== location.origin) {
    e.respondWith(caches.open(CACHE).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }))));
    return;
  }
  // our own pages: newest version when the internet answers quickly, saved copy otherwise (and when offline)
  e.respondWith(caches.open(CACHE).then(c => {
    const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; });
    const saved = c.match(r, { ignoreSearch: true });
    return new Promise(done => {
      let over = false; const finish = x => { if (!over && x) { over = true; done(x); } };
      net.then(finish).catch(() => saved.then(h => finish(h || Response.error())));
      setTimeout(() => saved.then(h => finish(h)), 2500);
    });
  }));
});
