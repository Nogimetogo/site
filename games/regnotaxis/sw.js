// 一度開けば電波がなくても遊べるようにする。中身は build.py が毎回作り直す
const PRE = 'regnotaxis-', NAME = PRE + '82c5199903', CORE = ["./", "manifest.json", "icon-192.png", "fonts/zen-500.woff2?v=93d0a989b4", "fonts/zen-700.woff2?v=7d34551762", "fonts/zen-900.woff2?v=5c19185644", "fonts/barlow-500.woff2?v=d8aa090cd9", "fonts/barlow-600.woff2?v=1f56814104", "terrain.js?v=e607ba6fea", "order.js?v=852bac3be0", "sim.js?v=69c15c3abf", "look.js?v=b5d2f70487", "street.js?v=47d691748b", "stages.js?v=6b861d6e80", "far.js?v=374184b9d2", "globe.js?v=ab3947f682", "codex.js?v=9a61ff239d", "tutor.js?v=1ce24f2651", "wheel.js?v=fd276a35ae", "ui.js?v=68eaccb210", "app.js?v=b3d1a6c2d0", "look/white-street-tint.webp?v=5294710bda", "look/white-street.webp?v=5294710bda", "look/white-tint.webp?v=5294710bda", "look/white.webp?v=5294710bda", "planet/altera-id.webp?v=5294710bda", "planet/altera.webp?v=5294710bda", "planet/orders.webp?v=5294710bda", "title/title-tall.webp?v=5294710bda", "title/title.webp?v=5294710bda"];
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
