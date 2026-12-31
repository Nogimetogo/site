// 一度開けば電波がなくても遊べるようにする。中身は build.py が毎回作り直す
const PRE = 'regnotaxis-', NAME = PRE + '7f33e8cfbd', CORE = ["./", "manifest.json", "icon-192.png", "fonts/zen-500.woff2?v=775ae9512e", "fonts/zen-700.woff2?v=a6ea71a617", "fonts/zen-900.woff2?v=ca0b023baa", "fonts/barlow-500.woff2?v=d8aa090cd9", "fonts/barlow-600.woff2?v=1f56814104", "terrain.js?v=96a1521a6b", "order.js?v=5e33517845", "sim.js?v=8103c5fa62", "look.js?v=a05552f8bd", "street.js?v=47d691748b", "stages.js?v=6a9414f6a4", "globe.js?v=1fc7684d46", "codex.js?v=9ce3fb1733", "tutor.js?v=005a93c137", "wheel.js?v=7d5a23931a", "ui.js?v=ef1d765a1e", "app.js?v=b3d1a6c2d0", "look/white-street-tint.webp?v=5294710bda", "look/white-street.webp?v=5294710bda", "look/white-tint.webp?v=5294710bda", "look/white.webp?v=5294710bda", "planet/altera-id.webp?v=5294710bda", "planet/altera.webp?v=5294710bda", "planet/orders.webp?v=5294710bda", "title/title-tall.webp?v=5294710bda", "title/title.webp?v=5294710bda"];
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
