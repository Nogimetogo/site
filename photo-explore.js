(() => {
  'use strict';
  const root = document.querySelector('[data-catalog]');
  const catalogName = root?.dataset.catalog || 'pilot';
  // トップページ（WORKS の Art Photograph）に組み込んだときは、戻り先を photo-explore.html（トップへ転送）にする
  const embedded = Boolean(root && root !== document.body);
  const returnPath = embedded ? location.pathname.replace(/[^/]*$/, '') + 'photo-explore.html' : location.pathname;
  // 2026-12-13 Art Photograph 1シリーズにまとめ、同じ写真は1枚だけになった（重複表 photo-duplicates-site.js は廃止）
  const duplicates = {};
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
  // 旧シリーズ（Street / Urban / Velo）の指定は Art Photograph として扱う
  const legacySeriesNames = ['Street', 'Urban', 'Street / Urban', 'Velo'];
  const displaySeries = series => legacySeriesNames.includes(series) ? 'Art Photograph' : series;
  const shortDate = date => date ? date.slice(2).replaceAll('-', '') : '';
  const labels = { series: 'シリーズ', group: '作品', year: '撮影日', theme: 'テーマ', place: '場所', photographConcept: 'Photograph Concept', subjects: '被写体', visualMethods: '表現', colorMode: '色' };
  const fields = Object.keys(labels);
  // トップページの検索では「シリーズ」「作品」の欄を出さない。URLで指定された条件は絞り込みに使う
  const hiddenFields = embedded ? ['series', 'group'] : [];
  const subjectGroupOrder = ['人', '建物', '乗り物', '自然', '道・線路'];
  const subjectGroupOf = { 人物: '人', 人影: '人', 建物: '建物', 屋根: '建物', 窓: '建物', 階段: '建物', 自転車: '乗り物', 車: '乗り物', バス: '乗り物', 樹木: '自然', 草木: '自然', 花: '自然', 水面: '自然', 空: '自然', 動物: '自然', 道: '道・線路', 線路: '道・線路', 橋: '道・線路' };
  const groupRank = value => { const index = subjectGroupOrder.indexOf(subjectGroupOf[value] ?? value); return index < 0 ? subjectGroupOrder.length : index; };
  const sortOptions = (field, a, b) => {
    if (field === 'group') return projectOrder.indexOf(b) - projectOrder.indexOf(a);
    if (field === 'place') return (placeCount.get(b)?.size || 0) - (placeCount.get(a)?.size || 0) || a.localeCompare(b, 'ja');
    if (field === 'subjects') return groupRank(a) - groupRank(b) || a.localeCompare(b, 'ja');
    // 撮影日：西暦（古い順）を先に、年月 YYYY/MM（新しい順）をその後に
    if (field === 'year') return (a.length - b.length) || (a.length > 4 ? b.localeCompare(a) : a.localeCompare(b));
    return a.localeCompare(b, 'ja');
  };
  const values = (photo, field) => {
    // トップページでは撮影年を台帳で確定した撮影日（captureDate）から作る。撮影日がない写真は年タグに入れない
    if (field === 'year' && embedded) return /^\d{4}-\d{2}-\d{2}$/.test(photo.captureDate || '') ? [photo.captureDate.slice(0, 4), photo.captureDate.slice(0, 7).replace('-', '/')] : [];
    if (field === 'year') return photo.date ? [photo.date.slice(0, 4)] : [];
    if (field === 'series') return [displaySeries(photo.series)];
    // 色の欄では「カラー」タグは出さない（モノクロや色味・明るさのタグは残す）
    if (field === 'colorMode') return (Array.isArray(photo.colorMode) ? photo.colorMode : photo.colorMode ? [photo.colorMode] : []).filter(value => value !== 'カラー');
    const value = photo[field];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const params = new URLSearchParams(location.search);
  // トップページでは「作品」の欄を出さないので、作品ページの戻りリンクなどで付いた group 指定は使わない
  // （見えない作品の絞り込みが残り、年タグなどを選んでも0枚になるため）
  if (embedded) params.delete('group');
  const legacySeries = params.getAll('series');
  if (legacySeries.some(value => legacySeriesNames.includes(value))) {
    params.delete('series');
    for (const value of [...new Set(legacySeries.map(displaySeries))]) params.append('series', value);
    // 旧 Velo シリーズは、自転車に乗りながら撮影した写真のタグ「velo」で絞り込む
    if (legacySeries.includes('Velo') && !params.getAll('theme').includes('velo')) params.append('theme', 'velo');
  }
  // トップページで絞り込みの指定がないときは、直近の撮影月（YYYY/MM）を選んだ状態で開く
  if (embedded && !fields.some(field => !hiddenFields.includes(field) && params.has(field)) && !params.has('subjectGroups')) {
    const scope = photos.filter(photo => hiddenFields.every(field => !params.getAll(field).length || params.getAll(field).some(value => values(photo, field).includes(value))));
    const months = scope.flatMap(photo => values(photo, 'year').filter(value => value.length > 4)).sort();
    if (months.length) params.append('year', months.at(-1));
  }
  dateFrom.min = dateTo.min = '0';
  dateFrom.max = dateTo.max = String(Math.max(0, captureDates.length - 1));
  dateFrom.value = params.get('captureFrom') ?? '0';
  dateTo.value = params.get('captureTo') ?? String(Math.max(0, captureDates.length - 1));
  const projectOrder = [...new Set(photos.map(photo => photo.group))];
  // 場所タグは写真の枚数が多い順（URLの条件で決まる範囲、同じ写真の重複は1枚として数える）
  // （そのタグを選んだときに出る枚数と同じ数え方。重複の代表側に場所タグがないことがあるため、タグごとに写真のキーを集める）
  const placeCount = new Map();
  for (const photo of photos) {
    if (!hiddenFields.every(field => !params.getAll(field).length || params.getAll(field).some(value => values(photo, field).includes(value)))) continue;
    const key = duplicates[photo.id] || photo.id;
    for (const value of values(photo, 'place')) {
      if (!placeCount.has(value)) placeCount.set(value, new Set());
      placeCount.get(value).add(key);
    }
  }
  for (const field of fields) {
    if (hiddenFields.includes(field)) continue;
    const options = [...new Set(photos.flatMap(photo => values(photo, field)))].sort((a, b) => sortOptions(field, a, b));
    if (!options.length) continue;
    const group = document.createElement('fieldset');
    group.className = 'filter-group';
    const heading = document.createElement('legend');
    heading.textContent = labels[field];
    group.append(heading);
    if (field === 'subjects') {
      // 被写体：最初は大分類だけを出し、大分類を選ぶとその下の語が出る
      const majors = document.createElement('div');
      majors.className = 'filter-buttons';
      const requested = new Set([...params.getAll('subjectGroups'), ...params.getAll('subjects').map(value => subjectGroupOf[value])]);
      for (const value of subjectGroupOrder.filter(major => options.some(option => subjectGroupOf[option] === major))) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'filter-chip';
        button.dataset.field = 'subjectGroups';
        button.dataset.value = value;
        button.textContent = value;
        button.setAttribute('aria-pressed', String(requested.has(value)));
        majors.append(button);
      }
      group.append(majors);
    }
    const buttons = document.createElement('div');
    buttons.className = field === 'subjects' ? 'filter-buttons filter-buttons--sub' : 'filter-buttons';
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
    if (options.length > 4 && field !== 'subjects') {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'filter-toggle';
      toggle.setAttribute('aria-expanded', 'false');
      if (embedded) {
        // トップページでは矢印だけのボタンを、タグの並びの右端に置く
        toggle.classList.add('filter-toggle--chevron');
        toggle.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
        buttons.append(toggle);
      } else {
        toggle.textContent = 'もっと見る';
        group.append(toggle);
      }
    }
    groups.append(group);
  }
  const narrow = matchMedia('(max-width: 600px)');
  const render = () => {
    const selected = Object.fromEntries(fields.map(field => [field, hiddenFields.includes(field) ? params.getAll(field) : [...groups.querySelectorAll(`.filter-chip[data-field="${field}"][aria-pressed="true"]`)].map(button => button.dataset.value)]));
    groups.querySelectorAll('.filter-chip').forEach(button => { button.hidden = false; });
    groups.querySelectorAll('.filter-chip[data-field="group"]').forEach(button => {
      const project = photos.find(photo => photo.group === button.dataset.value);
      button.hidden = Boolean(selected.series.length && project && !selected.series.includes(displaySeries(project.series)));
    });
    const selectedGroups = [...groups.querySelectorAll('.filter-chip[data-field="subjectGroups"][aria-pressed="true"]')].map(button => button.dataset.value);
    groups.querySelectorAll('.filter-chip[data-field="subjects"]').forEach(button => {
      button.hidden = !selectedGroups.includes(subjectGroupOf[button.dataset.value]);
    });
    const subPanel = groups.querySelector('.filter-buttons--sub');
    if (subPanel) subPanel.hidden = !selectedGroups.length;
    // 絞り込みに使う被写体：選んだ語。語を選んでいない大分類は、その下の語すべて
    const chosenSubjects = selected.subjects;
    const subjectFilter = [...chosenSubjects, ...Object.keys(subjectGroupOf).filter(value => selectedGroups.includes(subjectGroupOf[value]) && !chosenSubjects.some(chosen => subjectGroupOf[chosen] === subjectGroupOf[value]))];
    groups.querySelectorAll('.filter-group').forEach(group => {
      const toggle = group.querySelector('.filter-toggle');
      if (!toggle) return;
      const available = [...group.querySelectorAll('.filter-chip')].filter(button => !button.hidden);
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      let visibleCount = 0;
      // 閉じているときに出すタグの数：スマホでは1行に収まる4つまで
      const limit = narrow.matches ? 4 : 6;
      // 撮影日は、閉じているときは西暦だけ（選んだ年月は出す）
      const isMonth = button => embedded && button.dataset.field === 'year' && button.dataset.value.length > 4;
      const hasMonths = available.some(isMonth);
      available.forEach(button => {
        const selected = button.getAttribute('aria-pressed') === 'true';
        button.hidden = !expanded && !selected && (hasMonths ? isMonth(button) : visibleCount >= limit);
        if (!button.hidden && !selected) visibleCount += 1;
      });
      toggle.hidden = hasMonths ? false : available.length <= limit;
      if (embedded) toggle.setAttribute('aria-label', expanded ? 'タグを閉じる' : 'ほかのタグを見る');
      else toggle.textContent = expanded ? '閉じる' : 'もっと見る';
    });
    // トップページでは撮影日のバーを使わず、撮影年タグで絞り込む
    const dateAvailable = !embedded && captureDates.length > 0;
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
    const filterValues = { ...selected, subjects: subjectFilter };
    const filtered = photos.filter(photo => fields.every(field => !filterValues[field].length || filterValues[field].some(value => values(photo, field).includes(value))))
      .filter(photo => !dateAvailable || (Number(dateFrom.value) === 0 && Number(dateTo.value) === captureDates.length - 1) || (captureDateIndex.has(photo.captureDate) && captureDateIndex.get(photo.captureDate) >= Number(dateFrom.value) && captureDateIndex.get(photo.captureDate) <= Number(dateTo.value)))
      .sort((a, b) => (a.captureDate || '9999-12-31').localeCompare(b.captureDate || '9999-12-31') || a.group.localeCompare(b.group, 'ja') || a.position - b.position)
      .filter((seen => photo => { const key = duplicates[photo.id] || photo.id; if (seen.has(key)) return false; seen.add(key); return true; })(new Set()));
    const address = new URLSearchParams();
    for (const value of selectedGroups) address.append('subjectGroups', value);
    for (const field of fields) for (const value of selected[field]) address.append(field, value);
    if (dateAvailable) {
      address.set('captureFrom', dateFrom.value);
      address.set('captureTo', dateTo.value);
    }
    const returnUrl = returnPath + (address.size ? `?${address}` : '');
    results.replaceChildren();
    if (previousCount !== filtered.length) {
      countNumber.textContent = String(filtered.length);
      countNumber.setAttribute('aria-label', `${filtered.length} Photographs`);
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
      destination.searchParams.set('return', returnUrl);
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
    for (const field of fields) for (const value of filterValues[field]) query.append(field, value);
    if (dateAvailable) {
      query.set('captureFrom', dateFrom.value);
      query.set('captureTo', dateTo.value);
    }
    const galleryUrl = new URL('projects/art-press.html', location.href);
    galleryUrl.searchParams.set('slug', 'tag-search');
    if (catalogName !== 'pilot') galleryUrl.searchParams.set('catalog', catalogName);
    for (const [key, value] of query) galleryUrl.searchParams.append(key, value);
    galleryUrl.searchParams.set('return', returnUrl);
    galleryLink.href = galleryUrl.href;
    galleryLink.setAttribute('aria-disabled', String(filtered.length === 0));
    if (!dateAvailable) { address.delete('captureFrom'); address.delete('captureTo'); }
    if (embedded) history.replaceState(history.state, '', location.pathname + (address.size ? `?${address}` : '') + '#photo-search');
    else history.replaceState(null, '', location.pathname + (address.size ? `?${address}` : ''));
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
    if (button.dataset.field === 'subjectGroups' && button.getAttribute('aria-pressed') === 'false') {
      groups.querySelectorAll('.filter-chip[data-field="subjects"][aria-pressed="true"]').forEach(item => {
        if (subjectGroupOf[item.dataset.value] === button.dataset.value) item.setAttribute('aria-pressed', 'false');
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
  narrow.addEventListener('change', render);
  window.nogimePhotoSearch = { render };
})();
