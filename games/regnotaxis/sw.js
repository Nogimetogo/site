// 一度開けば電波がなくても遊べるようにする。中身は build.py が毎回作り直す
const PRE = 'regnotaxis-', NAME = PRE + '2fb73d21e0', CORE = ["./", "manifest.json", "icon-192.png", "fonts/zen-500.woff2?v=f99bdd9c40", "fonts/zen-700.woff2?v=f7ef637d78", "fonts/zen-900.woff2?v=4b4b796f81", "terrain.js?v=a634cc464a", "sim.js?v=a4ecb9f612", "look.js?v=41bcee1f33", "street.js?v=47d691748b", "stages.js?v=676e28d00c", "planet.js?v=e29ee2107f", "ui.js?v=efefc1f09e", "app.js?v=d35bef3260", "look/evening-join-tint.webp?v=bee8a619bd", "look/evening-join.webp?v=bee8a619bd", "look/evening-street-tint.webp?v=bee8a619bd", "look/evening-street.webp?v=bee8a619bd", "look/evening-tint.webp?v=bee8a619bd", "look/evening-town-tint.webp?v=bee8a619bd", "look/evening-town.webp?v=bee8a619bd", "look/evening.webp?v=bee8a619bd", "planet/lands.webp?v=bee8a619bd", "planet/planet.webp?v=bee8a619bd", "title/title-tall.webp?v=bee8a619bd", "title/title.webp?v=bee8a619bd"];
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
