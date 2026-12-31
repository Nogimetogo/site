window.LOOK_FILES = ["codex/centrum-grow.webp?v=5294710bda", "codex/centrum.webp?v=5294710bda", "codex/grid-grow.webp?v=5294710bda", "codex/grid.webp?v=5294710bda", "codex/landmarks.webp?v=5294710bda", "codex/linea-grow.webp?v=5294710bda", "codex/linea.webp?v=5294710bda", "codex/lumen-grow.webp?v=5294710bda", "codex/lumen.webp?v=5294710bda", "codex/orbis-grow.webp?v=5294710bda", "codex/orbis.webp?v=5294710bda", "codex/rhizoma-grow.webp?v=5294710bda", "codex/rhizoma.webp?v=5294710bda", "codex/void-grow.webp?v=5294710bda", "codex/void.webp?v=5294710bda", "look/white-street-tint.webp?v=5294710bda", "look/white-street.webp?v=5294710bda", "look/white-tint.webp?v=5294710bda", "look/white.webp?v=5294710bda", "planet/altera-id.webp?v=5294710bda", "planet/altera.webp?v=5294710bda", "planet/orders.webp?v=5294710bda", "title/title-tall.webp?v=5294710bda", "title/title.webp?v=5294710bda"];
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
    // 残りの見た目の絵は、遊び始めて落ち着いてから1枚ずつ読んでおく。通信量を節約する設定のときと、携帯の回線のときは読まない
    const net = navigator.connection;
    if (!net?.saveData && net?.type !== 'cellular') setTimeout(async () => { await navigator.serviceWorker.ready; for (const u of window.LOOK_FILES || []) { try { await fetch(u); } catch { return; } } }, 15000);
  }
})();
