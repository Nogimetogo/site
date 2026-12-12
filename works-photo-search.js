// WORKS の「Street / Urban」を押すと、その下に写真検索を開く。
(() => {
  'use strict';
  const toggle = document.querySelector('[data-photo-search-toggle]');
  const panel = document.querySelector('#photo-search');
  const section = document.querySelector('#gallery');
  if (!toggle || !panel || !section) return;
  const status = panel.querySelector('.photo-search__status');
  const categoryButtons = [...document.querySelectorAll('.category-tabs button')];
  const searchKeys = ['series', 'group', 'year', 'place', 'photographConcept', 'subjects', 'subjectGroups', 'visualMethods', 'colorMode', 'captureFrom', 'captureTo'];
  const sources = ['./data/photo-tags-site.js?v=tags-20261212-subject-groups', './data/photo-duplicates-site.js?v=dedupe-20261212', './photo-explore.js?v=works-embed-7'];
  let loading = null;
  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.body.append(script);
  });
  const load = () => {
    if (!loading) {
      status.textContent = '読み込み中…';
      loading = sources.reduce((chain, src) => chain.then(() => loadScript(src)), Promise.resolve())
        .then(() => { status.textContent = ''; })
        .catch((error) => { loading = null; status.textContent = '検索を読み込めませんでした。ページを再読み込みしてください。'; throw error; });
    }
    return loading;
  };
  const open = ({ scroll = false } = {}) => {
    const url = new URL(location.href);
    const alreadyLoaded = Boolean(window.nogimePhotoSearch);
    if (!alreadyLoaded && !searchKeys.some((key) => url.searchParams.has(key))) url.searchParams.set('series', 'Street / Urban');
    url.searchParams.delete('category');
    url.hash = 'photo-search';
    history.replaceState(history.state, '', url);
    categoryButtons.forEach((button) => button.classList.remove('is-active'));
    toggle.classList.add('is-active');
    toggle.setAttribute('aria-expanded', 'true');
    section.classList.add('is-photo-search');
    panel.hidden = false;
    if (alreadyLoaded) window.nogimePhotoSearch.render();
    load().then(() => { if (scroll) panel.scrollIntoView({ behavior: 'instant', block: 'start' }); }).catch(() => {});
  };
  const close = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    section.classList.remove('is-photo-search');
    toggle.classList.remove('is-active');
    toggle.setAttribute('aria-expanded', 'false');
    const url = new URL(location.href);
    for (const key of searchKeys) url.searchParams.delete(key);
    history.replaceState(history.state, '', url);
  };
  toggle.addEventListener('click', (event) => {
    event.preventDefault();
    open();
  });
  categoryButtons.forEach((button) => button.addEventListener('click', close));
  if (location.hash === '#photo-search') open({ scroll: true });
})();
