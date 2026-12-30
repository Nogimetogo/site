window.LOOK_FILES = ["look/evening-tint.webp?v=8183fd1787", "look/evening-town-tint.webp?v=8183fd1787", "look/evening-town.webp?v=8183fd1787", "look/evening.webp?v=8183fd1787", "look/ink-tint.webp?v=8183fd1787", "look/ink-town-tint.webp?v=8183fd1787", "look/ink-town.webp?v=8183fd1787", "look/ink.webp?v=8183fd1787", "look/morning-tint.webp?v=8183fd1787", "look/morning-town-tint.webp?v=8183fd1787", "look/morning-town.webp?v=8183fd1787", "look/morning.webp?v=8183fd1787", "look/north-tint.webp?v=8183fd1787", "look/north-town-tint.webp?v=8183fd1787", "look/north-town.webp?v=8183fd1787", "look/north.webp?v=8183fd1787", "look/plan-tint.webp?v=8183fd1787", "look/plan-town-tint.webp?v=8183fd1787", "look/plan-town.webp?v=8183fd1787", "look/plan.webp?v=8183fd1787", "look/sand-tint.webp?v=8183fd1787", "look/sand-town-tint.webp?v=8183fd1787", "look/sand-town.webp?v=8183fd1787", "look/sand.webp?v=8183fd1787"];
// ホーム画面への追加と、電波がないときの起動
(() => {
  const box = document.getElementById('install'), btn = document.getElementById('installb'), how = document.getElementById('installh');
  const inside = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (!inside) { box.hidden = btn.hidden = false; how.hidden = true; } });
  addEventListener('appinstalled', () => { box.hidden = true; });
  btn.onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; box.hidden = true; };
  if (ios && !inside && self === top) box.hidden = false;
  if ('serviceWorker' in navigator && self === top) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // 残りの見た目の絵は、遊び始めて落ち着いてから1枚ずつ読んでおく。通信量を節約する設定のときは読まない
    if (!navigator.connection?.saveData) setTimeout(async () => { await navigator.serviceWorker.ready; for (const u of window.LOOK_FILES || []) { try { await fetch(u); } catch { return; } } }, 15000);
  }
})();
