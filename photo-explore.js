(() => {
  'use strict';
  const catalogName = document.body.dataset.catalog || 'pilot';
  const photos = ({ full: window.nogimePhotoTagsFull, site: window.nogimePhotoTagsSite, pilot: window.nogimePhotoTags })[catalogName] || [];
  const form = document.querySelector('#filters');
  const results = document.querySelector('#results');
  const galleryLink = document.querySelector('#view-gallery');
  const groups = document.querySelector('#filter-groups');
  const labels = { series: 'シリーズ', group: '作品', year: '撮影年', place: '場所', photographConcept: 'Photograph Concept', subjects: '被写体', visualMethods: '表現', colorMode: '色' };
  const fields = Object.keys(labels);
  const values = (photo, field) => {
    if (field === 'year') return photo.date ? [photo.date.slice(0, 4)] : [];
    const value = photo[field];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const params = new URLSearchParams(location.search);
  for (const field of fields) {
    const options = [...new Set(photos.flatMap(photo => values(photo, field)))].sort((a, b) => a.localeCompare(b, 'ja'));
    if (!options.length) continue;
    const group = document.createElement('fieldset');
    group.className = 'filter-group';
    const heading = document.createElement('legend');
    heading.textContent = labels[field];
    group.append(heading);
    const buttons = document.createElement('div');
    buttons.className = 'filter-buttons';
    for (const value of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip';
      button.dataset.field = field;
      button.dataset.value = value;
      button.textContent = value;
      button.setAttribute('aria-pressed', String(params.getAll(field).includes(value)));
      buttons.append(button);
    }
    group.append(buttons);
    groups.append(group);
  }
  const render = () => {
    const selected = Object.fromEntries(fields.map(field => [field, [...groups.querySelectorAll(`.filter-chip[data-field="${field}"][aria-pressed="true"]`)].map(button => button.dataset.value)]));
    groups.querySelectorAll('.filter-chip[data-field="group"]').forEach(button => {
      const project = photos.find(photo => photo.group === button.dataset.value);
      button.hidden = Boolean(selected.series.length && project && !selected.series.includes(project.series));
    });
    const filtered = photos.filter(photo => fields.every(field => !selected[field].length || selected[field].some(value => values(photo, field).includes(value))));
    results.replaceChildren();
    for (const photo of filtered) {
      const card = document.createElement('a');
      card.className = 'card';
      const destination = new URL(photo.projectUrl, location.href);
      destination.searchParams.set('photo', String(photo.position));
      destination.searchParams.set('return', location.pathname + location.search);
      card.href = destination.href;
      card.setAttribute('aria-label', `${photo.group} ${photo.position}枚目の作品ページ`);
      const img = document.createElement('img');
      img.src = photo.siteImage;
      img.alt = `${photo.group} ${photo.position}枚目`;
      img.loading = 'lazy';
      const stage = document.createElement('span');
      stage.className = 'thumb-stage';
      const mat = document.createElement('span');
      mat.className = 'mini-mat';
      const windowElement = document.createElement('span');
      windowElement.className = 'mini-mat__window';
      img.addEventListener('load', () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        if (!width || !height) return;
        const portrait = height > width;
        mat.classList.toggle('is-portrait', portrait);
        const matWidth = portrait ? 254 : 305;
        const matHeight = portrait ? 305 : 254;
        const maxWidth = portrait ? 194 : 245;
        const maxHeight = portrait ? 245 : 194;
        const apertureWidth = Math.min(maxWidth, maxHeight * width / height);
        windowElement.style.width = `${apertureWidth / matWidth * 100}%`;
        windowElement.style.height = `${apertureWidth * height / width / matHeight * 100}%`;
      }, { once: true });
      windowElement.append(img);
      mat.append(windowElement);
      stage.append(mat);
      card.append(stage);
      results.append(card);
    }
    const query = new URLSearchParams();
    for (const field of fields) for (const value of selected[field]) query.append(field, value);
    const galleryUrl = new URL('projects/art-press.html', location.href);
    galleryUrl.searchParams.set('slug', 'tag-search');
    if (catalogName !== 'pilot') galleryUrl.searchParams.set('catalog', catalogName);
    for (const [key, value] of query) galleryUrl.searchParams.append(key, value);
    galleryLink.href = galleryUrl.href;
    galleryLink.setAttribute('aria-disabled', String(filtered.length === 0));
    history.replaceState(null, '', location.pathname + (query.size ? `?${query}` : ''));
  };
  groups.addEventListener('click', (event) => {
    const button = event.target.closest('.filter-chip');
    if (!button) return;
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    if (button.dataset.field === 'series') {
      const selectedSeries = [...groups.querySelectorAll('.filter-chip[data-field="series"][aria-pressed="true"]')].map(item => item.dataset.value);
      groups.querySelectorAll('.filter-chip[data-field="group"][aria-pressed="true"]').forEach(item => {
        const project = photos.find(photo => photo.group === item.dataset.value);
        if (!selectedSeries.length || (project && !selectedSeries.includes(project.series))) item.setAttribute('aria-pressed', 'false');
      });
    }
    render();
  });
  form.addEventListener('reset', (event) => {
    event.preventDefault();
    groups.querySelectorAll('.filter-chip').forEach(button => button.setAttribute('aria-pressed', 'false'));
    render();
  });
  render();
})();
