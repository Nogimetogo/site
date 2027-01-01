// 一度開けば電波がなくても遊べるようにする。中身は build.py が毎回作り直す
const PRE = 'regnotaxis-', NAME = PRE + '0118939225', CORE = ["./", "manifest.json", "icon-192.png", "fonts/zen-500.woff2?v=51165783e2", "fonts/zen-700.woff2?v=4fe73b134a", "fonts/zen-900.woff2?v=ad78f51a12", "fonts/barlow-500.woff2?v=d8aa090cd9", "fonts/barlow-600.woff2?v=1f56814104", "terrain.js?v=e607ba6fea", "order.js?v=a574d354d8", "sim.js?v=b0c9d62be4", "look.js?v=7353b86c0d", "street.js?v=47d691748b", "stages.js?v=4065fd04ef", "land.js?v=abc1a99679", "brush.js?v=ad02e374bf", "far.js?v=464ef59e09", "globe.js?v=c2f4626448", "codex.js?v=f070fd7f4e", "tutor.js?v=e08f561f81", "wheel.js?v=74ae32eac6", "ui.js?v=7e5b2b7cd5", "app.js?v=482ec9b77e", "look/white-street-tint.webp?v=08f4435095", "look/white-street.webp?v=08f4435095", "look/white-tint.webp?v=08f4435095", "look/white.webp?v=08f4435095", "planet/altera-id.webp?v=08f4435095", "planet/altera.webp?v=08f4435095", "planet/orders.webp?v=08f4435095", "title/title-tall.webp?v=08f4435095", "title/title.webp?v=08f4435095"];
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
