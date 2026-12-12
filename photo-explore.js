(() => {
  'use strict';
  const catalogName = document.body.dataset.catalog || 'pilot';
  const photos = ({ full: window.nogimePhotoTagsFull, site: window.nogimePhotoTagsSite, pilot: window.nogimePhotoTags })[catalogName] || [];
  const form = document.querySelector('#filters');
  const results = document.querySelector('#results');
  const galleryLink = document.querySelector('#view-gallery');
  const groups = document.querySelector('#filter-groups');
  const dateFrom = document.querySelector("#date-from");
  const dateTo = document.querySelector("#date-to");
  const dateRangeValue = document.querySelector("#date-range-value");
  const dateRangeFill = document.querySelector("#date-range-fill");
  const countNumber = document.querySelector("#match-count-number");
  let previousCount = null;
  const captureDates = [...new Set(photos.map(photo => photo.captureDate).filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date || "")))].sort();
  const captureDateIndex = new Map(captureDates.map((date, index) => [date, index]));
  const displaySeries = series => ['Street', 'Urban'].includes(series) ? 'Street / Urban' : series;
  const shortDate = date => date ? date.slice(2).replaceAll('-', '') : '';
  const labels = { series: 'シリーズ', group: '作品', year: '撮影年', place: '場所', photographConcept: 'Photograph Concept', subjects: '被写体', visualMethods: '表現', colorMode: '色' };
  const fields = Object.keys(labels);
  const values = (photo, field) => {
    if (field === 'year') return photo.date ? [photo.date.slice(0, 4)] : [];
    if (field === 'series') return [displaySeries(photo.series)];
    const value = photo[field];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const params = new URLSearchParams(location.search);
  const legacySeries = params.getAll('series');
  if (legacySeries.some(value => ['Street', 'Urban'].includes(value))) {
    params.delete('series');
    for (const value of [...new Set(legacySeries.map(displaySeries))]) params.append('series', value);
  }
  dateFrom.min = dateTo.min = '0';
  dateFrom.max = dateTo.max = String(Math.max(0, captureDates.length - 1));
  dateFrom.value = params.get('captureFrom') ?? '0';
  dateTo.value = params.get('captureTo') ?? String(Math.max(0, captureDates.length - 1));
  const projectOrder = [...new Set(photos.map(photo => photo.group))];
  for (const field of fields) {
    const options = [...new Set(photos.flatMap(photo => values(photo, field)))].sort((a, b) => field === 'group' ? projectOrder.indexOf(b) - projectOrder.indexOf(a) : a.localeCompare(b, 'ja'));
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
    if (options.length > 6) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'filter-toggle';
      toggle.textContent = 'もっと見る';
      toggle.setAttribute('aria-expanded', 'false');
      group.append(toggle);
    }
    groups.append(group);
  }
  const render = () => {
    const selected = Object.fromEntries(fields.map(field => [field, [...groups.querySelectorAll(`.filter-chip[data-field="${field}"][aria-pressed="true"]`)].map(button => button.dataset.value)]));
    groups.querySelectorAll('.filter-chip').forEach(button => { button.hidden = false; });
    groups.querySelectorAll('.filter-chip[data-field="group"]').forEach(button => {
      const project = photos.find(photo => photo.group === button.dataset.value);
      button.hidden = Boolean(selected.series.length && project && !selected.series.includes(displaySeries(project.series)));
    });
    groups.querySelectorAll('.filter-group').forEach(group => {
      const toggle = group.querySelector('.filter-toggle');
      if (!toggle) return;
      const available = [...group.querySelectorAll('.filter-chip')].filter(button => !button.hidden);
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      let visibleCount = 0;
      available.forEach(button => {
        const selected = button.getAttribute('aria-pressed') === 'true';
        button.hidden = !expanded && !selected && visibleCount >= 6;
        if (!button.hidden && !selected) visibleCount += 1;
      });
      toggle.hidden = available.length <= 6;
      toggle.textContent = expanded ? '閉じる' : 'もっと見る';
    });
    const dateAvailable = captureDates.length > 0;
    dateFrom.disabled = dateTo.disabled = !dateAvailable;
    dateFrom.min = dateTo.min = "0";
    dateFrom.max = dateTo.max = String(Math.max(0, captureDates.length - 1));
    if (dateAvailable) {
      const fromIndex = Math.max(0, Math.min(Number(dateFrom.value), captureDates.length - 1));
      const toIndex = Math.max(fromIndex, Math.min(Number(dateTo.value), captureDates.length - 1));
      dateFrom.value = String(fromIndex); dateTo.value = String(toIndex);
      document.querySelector("#date-min").textContent = shortDate(captureDates[0]);
      document.querySelector("#date-max").textContent = shortDate(captureDates.at(-1));
      dateRangeValue.textContent = `${shortDate(captureDates[fromIndex])} — ${shortDate(captureDates[toIndex])}`;
      const denominator = Math.max(1, captureDates.length - 1);
      dateRangeFill.style.left = `${fromIndex / denominator * 100}%`;
      dateRangeFill.style.width = `${(toIndex - fromIndex) / denominator * 100}%`;
    } else {
      dateRangeValue.textContent = "撮影日なし";
      dateRangeFill.style.left = "0%";
      dateRangeFill.style.width = "0%";
      document.querySelector("#date-min").textContent = document.querySelector("#date-max").textContent = "";
    }
    const filtered = photos.filter(photo => fields.every(field => !selected[field].length || selected[field].some(value => values(photo, field).includes(value))))
      .filter(photo => !dateAvailable || (Number(dateFrom.value) === 0 && Number(dateTo.value) === captureDates.length - 1) || (captureDateIndex.has(photo.captureDate) && captureDateIndex.get(photo.captureDate) >= Number(dateFrom.value) && captureDateIndex.get(photo.captureDate) <= Number(dateTo.value)))
      .sort((a, b) => (a.captureDate || '9999-12-31').localeCompare(b.captureDate || '9999-12-31') || a.group.localeCompare(b.group, 'ja') || a.position - b.position);
    results.replaceChildren();
    if (previousCount !== filtered.length) {
      countNumber.textContent = String(filtered.length);
      countNumber.setAttribute('aria-label', `${filtered.length}点`);
      if (previousCount !== null && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        countNumber.animate([{ transform: 'translateY(5px)', opacity: .35 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
      previousCount = filtered.length;
    }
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
    if (dateAvailable) {
      query.set('captureFrom', dateFrom.value);
      query.set('captureTo', dateTo.value);
    }
    const galleryUrl = new URL('projects/art-press.html', location.href);
    galleryUrl.searchParams.set('slug', 'tag-search');
    if (catalogName !== 'pilot') galleryUrl.searchParams.set('catalog', catalogName);
    for (const [key, value] of query) galleryUrl.searchParams.append(key, value);
    galleryLink.href = galleryUrl.href;
    galleryLink.setAttribute('aria-disabled', String(filtered.length === 0));
    const address = new URLSearchParams(query);
    if (!dateAvailable) { address.delete('captureFrom'); address.delete('captureTo'); }
    history.replaceState(null, '', location.pathname + (address.size ? `?${address}` : ''));
  };
  groups.addEventListener('click', (event) => {
    const toggle = event.target.closest('.filter-toggle');
    if (toggle) { toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true')); render(); return; }
    const button = event.target.closest('.filter-chip');
    if (!button) return;
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    if (button.dataset.field === 'series') {
      const selectedSeries = [...groups.querySelectorAll('.filter-chip[data-field="series"][aria-pressed="true"]')].map(item => item.dataset.value);
      groups.querySelectorAll('.filter-chip[data-field="group"][aria-pressed="true"]').forEach(item => {
        const project = photos.find(photo => photo.group === item.dataset.value);
        if (selectedSeries.length && project && !selectedSeries.includes(displaySeries(project.series))) item.setAttribute('aria-pressed', 'false');
      });
    }
    render();
  });
  const clampDateRange = (changed) => {
    if (Number(dateFrom.value) > Number(dateTo.value)) {
      if (changed === dateFrom) dateTo.value = dateFrom.value; else dateFrom.value = dateTo.value;
    }
    render();
  };
  const updateSliderStack = () => {
    const same = Number(dateFrom.value) === Number(dateTo.value);
    const fromAtTop = same ? false : Number(dateFrom.value) >= Number(dateTo.value) - 1;
    dateFrom.style.zIndex = fromAtTop ? '3' : '2';
    dateTo.style.zIndex = fromAtTop ? '2' : '3';
  };
  dateFrom.addEventListener("input", () => { clampDateRange(dateFrom); updateSliderStack(); });
  dateTo.addEventListener("input", () => { clampDateRange(dateTo); updateSliderStack(); });
  form.addEventListener('reset', (event) => {
    event.preventDefault();
    groups.querySelectorAll('.filter-chip').forEach(button => button.setAttribute('aria-pressed', 'false'));
    render();
  });
  render();
  updateSliderStack();
})();
