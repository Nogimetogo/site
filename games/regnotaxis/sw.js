// 一度開けば電波がなくても遊べるようにする。中身は build.py が毎回作り直す
const PRE = 'regnotaxis-', NAME = PRE + '865e597213', CORE = ["./", "manifest.json", "icon-192.png", "fonts/zen-500.woff2?v=50a2124444", "fonts/zen-700.woff2?v=0dd967c037", "fonts/zen-900.woff2?v=a3c3864230", "terrain.js?v=a634cc464a", "sim.js?v=f038a14e4a", "look.js?v=43df59d178", "ui.js?v=f128985c3f", "app.js?v=d9f76ce90a", "look/evening.webp?v=8183fd1787", "look/evening-tint.webp?v=8183fd1787", "look/evening-town.webp?v=8183fd1787", "look/evening-town-tint.webp?v=8183fd1787"];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))));
// 同じサイトのほかのページのキャッシュには触らない
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PRE) && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || !q.url.startsWith(self.registration.scope)) return;
  if (q.mode === 'navigate') {   // ページは新しいものを優先し、つながらないときだけ保存した版を使う
    e.respondWith(fetch(q.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put('./', k))); } return r; }).catch(async () => (await (await caches.open(NAME)).match('./')) || Response.error()));
    return;
  }
  e.respondWith(caches.open(NAME).then(async c => { const hit = await c.match(q); if (hit) return hit; const r = await fetch(q); if (r.ok) e.waitUntil(c.put(q, r.clone())); return r; }));
});
