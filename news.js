// NEWS：直近3件だけを出し、残りは下向き矢印のボタンで開く（2026-12-12）
(() => {
  'use strict';
  const list = document.querySelector('.news-list');
  if (!list) return;
  const items = [...list.querySelectorAll('article')];
  const shown = 3;
  if (items.length <= shown) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'news-more';
  button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
  const update = (expanded) => {
    items.forEach((item, index) => { item.hidden = !expanded && index >= shown; });
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', expanded ? 'NEWSを閉じる' : 'ほかのNEWSを見る');
  };
  button.addEventListener('click', () => update(button.getAttribute('aria-expanded') !== 'true'));
  list.after(button);
  update(false);
})();
