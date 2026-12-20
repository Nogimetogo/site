// ROTHKOSCOPE 和色465（プレビュー）: 色は選ばない。色面を押すたびに主役1＋相手役1〜2色で自動生成し、近い色の写真を下に並べる。
// パレットは見せるだけで、いま使っている色に印が付く。命名は naming/naming465.js。
(() => {
  'use strict';
  const toggle = document.querySelector('[data-rothkoscope-toggle]');
  const panel = document.querySelector('#rothkoscope');
  const section = document.querySelector('#gallery');
  if (!toggle || !panel || !section) return;
  const status = panel.querySelector('.rothkoscope__status');
  const DATA_SRC = './data/photo-colors-465.js?v=washoku465-v1';
  const TAGS_SRC = './data/photo-tags-site.js?v=tags-ap-20261213';
  const MAX_RESULTS = 60;
  const MAX_COLORS = 6;
  let loading = null;
  let started = false;

  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src; script.onload = resolve; script.onerror = reject;
    document.body.append(script);
  });
  const load = () => {
    if (!loading) {
      status.textContent = 'Loading…';
      const tags = window.nogimePhotoTagsSite ? Promise.resolve() : loadScript(TAGS_SRC);
      loading = Promise.all([tags, loadScript(DATA_SRC)])
        .then(() => { status.textContent = ''; })
        .catch((error) => { loading = null; status.textContent = 'Could not load. Please reload the page.'; throw error; });
    }
    return loading;
  };

  // ---- open / close with the other WORKS tabs ----
  const searchPanel = document.querySelector('#photo-search');
  const searchToggle = document.querySelector('[data-photo-search-toggle]');
  const otherTabs = [...document.querySelectorAll('.category-tabs button, [data-photo-search-toggle]')];
  const open = () => {
    if (searchPanel && !searchPanel.hidden) {
      searchPanel.hidden = true;
      section.classList.remove('is-photo-search');
      searchToggle?.classList.remove('is-active');
      searchToggle?.setAttribute('aria-expanded', 'false');
      const url = new URL(location.href);
      url.search = '';
      history.replaceState(history.state, '', url);
    }
    document.querySelectorAll('.category-tabs button').forEach((b) => b.classList.remove('is-active'));
    toggle.classList.add('is-active');
    toggle.setAttribute('aria-expanded', 'true');
    section.classList.add('is-rothkoscope');
    panel.hidden = false;
    const url = new URL(location.href); url.hash = 'rothkoscope';
    history.replaceState(history.state, '', url);
    load().then(start).catch(() => {});
  };
  const close = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    section.classList.remove('is-rothkoscope');
    toggle.classList.remove('is-active');
    toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', (event) => { event.preventDefault(); open(); });
  otherTabs.forEach((tab) => tab.addEventListener('click', close));

  // ---- tool ----
  function start() {
    if (started) return;
    started = true;
    const { palette, photos: colorsById, complexity: complexityById = {} } = window.nogimeRothko;
    // 色面の複雑さ（0=Simple, 1=Complex）。写真の complexity と近いものを優先して並べる
    let complexity = .5;
    const complexityLabel = (c) => c < 1 / 3 ? 'Simple' : c < 2 / 3 ? 'Balanced' : 'Complex';
    const tagged = new Map((window.nogimePhotoTagsSite || []).map((p) => [p.id, p]));
    const photos = Object.entries(colorsById).filter(([id]) => tagged.has(id)).map(([id, colors]) => ({ ...tagged.get(id), colors, complexity: complexityById[id] ?? .5 }));
    const hexIndex = new Map(palette.map((c, i) => [c.hex, i]));

    // 近い色も少し拾うための類似度（Lab 距離）
    const sim = palette.map((a) => palette.map((b) => {
      const d2 = (a.lab[0] - b.lab[0]) ** 2 * .6 + (a.lab[1] - b.lab[1]) ** 2 + (a.lab[2] - b.lab[2]) ** 2;
      return Math.exp(-d2 / (2 * 16 ** 2));   // 465色は細かいので、近い色を120色版（12）より広く拾う
    }));

    const chroma = (c) => Math.hypot(c.lab[1], c.lab[2]);
    const order = palette.map((c, i) => i).sort((a, b) => (palette[a].lab[0] + .6 * chroma(palette[a])) - (palette[b].lab[0] + .6 * chroma(palette[b])));
    const half = Math.ceil(order.length / 2);
    const groups = { muted: order.slice(0, half), bright: order.slice(half) };
    const hue = (c) => (Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI + 360) % 360;
    const rgbHue = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (!d) return -1;
      const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return h * 60;
    };
    const gradientOrder = (list) => {
      const chromatic = list.filter((i) => !palette[i].neutral).sort((a, b) => rgbHue(palette[a].hex) - rgbHue(palette[b].hex) || palette[a].lab[0] - palette[b].lab[0]);
      const neutral = list.filter((i) => palette[i].neutral).sort((a, b) => palette[a].lab[0] - palette[b].lab[0]);
      return [...chromatic, ...neutral];
    };
    const shuffled = (items) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    };

    const selected = new Set();
    const swatches = new Map();
    const strips = panel.querySelectorAll('.rothkoscope__strip');
    const viewButtons = panel.querySelectorAll('.rothkoscope__views button');
    function renderPalettes(view) {
      swatches.clear();
      for (const strip of strips) {
        strip.replaceChildren();
        const list = groups[strip.dataset.tone];
        for (const i of view === 'gradient' ? gradientOrder(list) : shuffled(list)) {
          const color = palette[i];
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'rothkoscope__swatch';
          button.style.setProperty('--swatch', color.hex);
          button.style.setProperty('--weight', view === 'gradient' ? 1 : .79 + Math.random() * .42);
          button.title = color.names ? color.names.map((n, k) => `${n}（${color.readings[k]}）`).join('・') : color.name;
          button.setAttribute('aria-label', color.name);
          button.setAttribute('aria-pressed', selected.has(i));
          button.tabIndex = -1;
          button.setAttribute('aria-hidden', 'true');
          swatches.set(i, button);
          strip.append(button);
        }
      }
      viewButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
    }
    const sync = () => { for (const [i, b] of swatches) b.setAttribute('aria-pressed', selected.has(i)); };
    viewButtons.forEach((b) => b.addEventListener('click', () => renderPalettes(b.dataset.view)));

    // ---- results ----
    const results = panel.querySelector('.rothkoscope__results');
    const count = panel.querySelector('.rothkoscope__count');
    // 色面が描き始めてから0.75秒で写真を入れ替える（Togo指示）。前の写真は溶けるように消え、新しい写真はじんわり現れる
    let photoRun = 0;
    const PHOTO_DELAY = 750;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function afterPainting(painting) {
      const run = ++photoRun;
      Promise.race([painting, wait(PHOTO_DELAY)]).then(async () => {
        if (run !== photoRun) return;
        const old = [...results.children];
        if (old.length && !reducedMotion.matches) {
          old.forEach((card) => card.classList.add('is-leaving'));
          await wait(900);
          if (run !== photoRun) return;
        }
        showPhotos(true);
      });
    }
    function showPhotos(fade = false) {
      results.replaceChildren();
      if (!selected.size) { count.textContent = complexityLabel(complexity); return; }
      const chosen = [...selected];
      // 画の中で面積の大きい色ほど重く見る（面積の3乗で、支配色の写真が先に来る。描く前は均等）
      const weights = chosen.map((s) => Math.max(paintedArea.get(palette[s].hex) ?? 1 / chosen.length, .03) ** 3);
      const weightSum = weights.reduce((a, b) => a + b, 0);
      // 色ごとの一致度は、その色でいちばん合う写真を1として揃える（少ない色も多い色と同じ土俵にする）
      const bests = photos.map((photo) => chosen.map((s) => {
        let best = 0;
        for (const [i, share, accent] of photo.colors) best = Math.max(best, (accent ? share * .5 : share) * sim[s][i]);
        return best;
      }));
      const maxima = chosen.map((_, n) => Math.max(...bests.map((b) => b[n]), 1e-6));
      const scored = [], all = [];
      photos.forEach((photo, k) => {
        const raw = bests[k].reduce((sum, best, n) => sum + best * weights[n], 0) / weightSum;
        const score = bests[k].reduce((sum, best, n) => sum + Math.sqrt(best / maxima[n]) * weights[n], 0) / weightSum;
        all.push([score, photo, raw]);
      });
      // 写真に少ない色（鮮やかな和色など）でも、いちばん近い写真から最低12枚は並べる
      all.sort((x, y) => y[2] - x[2]);
      all.forEach(([sc, p, raw], k) => { if (raw >= .06 || (k < 12 && raw >= .005)) scored.push([sc, p]); });
      // 写真の複雑さスコアで絞る：色面の複雑さ ±0.15 から始め、12枚に満たなければ幅を広げる
      let band = .15;
      const near = () => scored.filter(([, p]) => Math.abs(complexity - p.complexity) <= band);
      while (near().length < 12 && band < 1) band += .1;
      scored.splice(0, scored.length, ...near().map(([sc, p]) => [sc * (1 - .6 * Math.abs(complexity - p.complexity) / band), p]));
      scored.sort((a, b) => b[0] - a[0]);
      const shown = scored.slice(0, MAX_RESULTS);
      // 「N Photographs →」から、今の結果をまとめて作品ページで見られる
      const link = document.createElement('a');
      link.className = 'rothkoscope__gallery-link';
      link.innerHTML = `<span></span> Photographs<span class="rothkoscope__gallery-arrow" aria-hidden="true">→</span>`;
      link.firstChild.textContent = String(shown.length);
      const ids = shown.map(([, photo]) => photo.id.replace(/^site-/, ''));
      const updateHref = () => {
        const url = new URL('projects/art-press.html', location.href);
        url.searchParams.set('slug', 'rothkoscope');
        const caption = panel.querySelector('.rothkoscope__caption');
        const number = caption?.querySelector('.rothkoscope__number')?.textContent.trim();
        const title = caption?.querySelector('.rothkoscope__title')?.textContent.trim();
        if (title) url.searchParams.set('title', [number, title].filter(Boolean).join(' '));
        url.searchParams.set('ids', ids.join(','));
        link.href = url.href;
      };
      updateHref();
      ['pointerenter', 'focus', 'click'].forEach((type) => link.addEventListener(type, updateHref));
      // まとめて見るページで、いま生成した色面を1枚目に出す（同じ結果の ids と組にして保存）
      link.addEventListener('click', () => {
        try {
          const art = panel.querySelector('canvas');
          localStorage.setItem('nogime-rothkoscope-art', JSON.stringify({ ids: ids.join(','), src: art.toDataURL('image/jpeg', 0.9) }));
        } catch (error) { /* 保存できないときは色面なしで開く */ }
      });
      link.setAttribute('aria-disabled', String(!shown.length));
      count.replaceChildren(link, ` · ${complexityLabel(complexity)}`);
      for (const [, photo] of shown) {
        const card = document.createElement('a');
        card.className = 'card';
        const destination = new URL(photo.projectUrl, location.href);
        destination.searchParams.set('photo', String(photo.position));
        card.href = destination.href;
        card.setAttribute('aria-label', `${photo.group} ${photo.position}`);
        const stage = document.createElement('span'); stage.className = 'thumb-stage';
        const mat = document.createElement('span'); mat.className = 'mini-mat';
        const win = document.createElement('span'); win.className = 'mini-mat__window';
        const img = document.createElement('img');
        img.src = photo.siteImage; img.alt = `${photo.group} ${photo.position}`; img.loading = 'lazy';
        img.addEventListener('load', () => {
          const w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) return;
          const portrait = h > w;
          mat.classList.toggle('is-portrait', portrait);
          const matW = portrait ? 254 : 305, matH = portrait ? 305 : 254;
          const maxW = portrait ? 194 : 245, maxH = portrait ? 245 : 194;
          const aw = Math.min(maxW, maxH * w / h);
          win.style.width = `${aw / matW * 100}%`;
          win.style.height = `${aw * h / w / matH * 100}%`;
        }, { once: true });
        const dots = document.createElement('span'); dots.className = 'rothkoscope__dots'; dots.setAttribute('aria-hidden', 'true');
        for (const [i] of photo.colors.slice(0, 5)) { const d = document.createElement('i'); d.style.background = palette[i].hex; dots.append(d); }
        win.append(img); mat.append(win); stage.append(mat); card.append(stage, dots); results.append(card);
        if (fade && !reducedMotion.matches) {
          card.classList.add('is-entering');
          card.style.transitionDelay = `${Math.min(results.children.length - 1, 24) * 45}ms`;
        }
      }
      if (fade) requestAnimationFrame(() => requestAnimationFrame(() => results.querySelectorAll('.is-entering').forEach((c) => c.classList.remove('is-entering'))));
    }

    // ---- painting (from COLOR FIELD) ----
    const canvas = panel.querySelector('canvas');
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    const surface = () => { const c = document.createElement('canvas'); c.width = width; c.height = height; return c.getContext('2d'); };
    const previous = surface(), next = surface(), wet = surface();
    const mask = document.createElement('canvas'); mask.width = 96; mask.height = 144;
    const maskContext = mask.getContext('2d');
    const maskPixels = maskContext.createImageData(mask.width, mask.height);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let seed = 39, frame = 0, layoutSeed = Math.floor(Math.random() * 1e6), fields;
    let paintingColors = ['#7d7d7d'];
    let paintedArea = new Map();
    const specs = [['bleed', 60, 100], ['placement', 65, 100], ['irregularity', 55, 100], ['margin', 3, 25], ['size', 85, 100], ['ratio', 50, 100]];
    const patternKeys = ['cloud', 'brush', 'fiber', 'speckle'];
    const settings = Array.from({ length: 5 }, () => Object.fromEntries([...specs.map(([k, v]) => [k, v / 100]), ['pattern', 'cloud']]));
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const smooth = (v) => { const a = clamp(v); return a * a * (3 - 2 * a); };
    const mix = (a, b, t) => a + (b - a) * t;
    function grain(x, y, salt) {
      let v = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 144664877);
      v = Math.imul(v ^ (v >>> 13), 1274126177);
      return ((v ^ (v >>> 16)) >>> 0) / 4294967295;
    }
    function noise(x, y, salt) {
      const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy);
      return mix(mix(grain(ix, iy, salt), grain(ix + 1, iy, salt), u), mix(grain(ix, iy + 1, salt), grain(ix + 1, iy + 1, salt), u), v);
    }
    function paint() {
      const colors = paintingColors.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
      const picture = next.createImageData(width, height);
      const inks = new Float32Array(fields.length);
      const area = new Float64Array(colors.length);
      const patterns = fields.map(({ parameters: { pattern } }) => ({ cloud: [8, 8], brush: [5, 35], fiber: [40, 6], speckle: [45, 58] })[pattern]);
      const profiles = fields.map(({ parameters: { bleed, irregularity } }) => ({
        feather: (.5 + bleed * .5) / .6, dissolution: smooth((bleed - .18) / .82), amplitude: irregularity * (.05 + .13 * irregularity)
      }));
      for (let y = 0; y < height; y++) {
        const v = y / height;
        for (let x = 0; x < width; x++) {
          const u = x / width;
          const cloud = noise(u * 5, v * 7, seed), scumble = noise(u * 18, v * 24, seed + 1), streak = noise(u * 33, v * 9, seed + 2);
          const fibers = grain(x, y, seed) - .5, edgeGrain = noise(u * 85, v * 115, seed + 4) - .5;
          let rim = 0;
          for (let k = 0; k < fields.length; k++) {
            const field = fields[k], { margin } = field.parameters, { feather, dissolution, amplitude } = profiles[k], [fx, fy] = patterns[k];
            const drift = noise(u * fx, v * fy, seed + 3 + k) - .5;
            const edge = (drift + (scumble - .5) * .35 + edgeGrain * .28) * amplitude;
            const distance = Math.min(u - field.left, field.right - u, v - field.top, field.bottom - v) + edge;
            const boundary = smooth((Math.min(u, 1 - u, v, 1 - v) - margin) / mix(.018, .12, dissolution));
            const softness = Math.max(.001, field.softness * feather * (.45 + scumble * 1.15));
            const body = smooth((distance + softness * .58) / (softness * 1.6));
            const reach = softness * 2.2 + dissolution * (.12 + cloud * .12);
            const stain = smooth((distance + reach) / (reach + softness + dissolution * .1));
            const broken = mix(1, .45 + scumble * .55, smooth(amplitude / .18));
            const ink = (body * mix(.83, .035, dissolution) + stain * mix(.17, .62, dissolution)) * boundary * broken;
            inks[k] = ink;
            rim = Math.max(rim, 4 * ink * (1 - ink) * mix(1, .16, dissolution));
          }
          const tone = (cloud - .5) * 41 + (scumble - .5) * 24 + (streak - .5) * 21 + fibers * 31 + ((x % 3 === 0) + (y % 3 === 0) - .66) * 4 - rim * 29;
          const wash = (cloud - .5) * 24 + (streak - .5) * 13;
          const falloff = Math.max(Math.abs(u - .5) * 2, Math.abs(v - .5) * 2) ** 5;
          const shading = tone + wash * .75 - falloff * 17;
          const p = (y * width + x) * 4;
          if ((x + y * 7) % 9 === 0) {
            // 重ね塗りの順に、各色が最終的に残る割合を足す（陰影は除いて色面の面積として数える）
            const share = new Float64Array(colors.length);
            share[0] = 1;
            for (let k = 0; k < fields.length; k++) {
              const a = clamp(inks[k] * (.85 + cloud * .14));
              for (let j = 0; j < share.length; j++) share[j] *= 1 - a;
              share[(k + 1) % colors.length] += a;
            }
            for (let j = 0; j < share.length; j++) area[j] += share[j];
          }
          for (let ch = 0; ch < 3; ch++) {
            let color = colors[0][ch];
            for (let k = 0; k < fields.length; k++) {
              const pigment = colors[(k + 1) % colors.length][ch];
              color = mix(color, mix(pigment, k % 2 === 0 ? 0 : 255, .14), inks[k] * (.85 + cloud * .14));
            }
            picture.data[p + ch] = mix(color, shading < 0 ? 0 : 255, clamp(Math.abs(shading) / 150));
          }
          picture.data[p + 3] = 255;
        }
      }
      next.putImageData(picture, 0, 0);
      // 描いた画の中で各色が占める面積
      const total = area.reduce((a, b) => a + b, 0) || 1;
      paintedArea = new Map();
      paintingColors.forEach((hex, k) => paintedArea.set(hex, (paintedArea.get(hex) || 0) + area[k] / total));
    }
    function update(instant = false, painted = false) {
      return new Promise((resolve) => {
      cancelAnimationFrame(frame);
      previous.drawImage(canvas, 0, 0);
      if (!painted) paint();
      // 作品名（命名は naming/ の別ファイル。ここでは描いた状態を渡して表示するだけ）
      window.NogimeNaming465?.render(panel, { palette, colors: paintingColors, main: mainHex, fields, area: paintedArea, complexity, seed, layoutSeed }, { instant: instant || reducedMotion.matches });
      if (instant || reducedMotion.matches) { context.drawImage(next.canvas, 0, 0); resolve(); return; }
      const thresholds = Array.from({ length: mask.width * mask.height }, (_, i) => {
        const x = (i % mask.width) / mask.width, y = Math.floor(i / mask.width) / mask.height;
        return noise(x * 4, y * 6, seed + 19) * .44 + y * .22 + noise(x * 12, y * 15, seed + 20) * .2;
      });
      let t0;
      const spread = (now) => {
        t0 ??= now;
        const elapsed = clamp((now - t0) / 2100);
        if (elapsed === 1) { context.drawImage(next.canvas, 0, 0); resolve(); return; }
        const front = smooth(elapsed) * 1.25;
        for (let i = 0; i < thresholds.length; i++) maskPixels.data[i * 4 + 3] = 255 * smooth((front - thresholds[i]) / .38);
        maskContext.putImageData(maskPixels, 0, 0);
        wet.globalCompositeOperation = 'copy'; wet.drawImage(next.canvas, 0, 0);
        wet.globalCompositeOperation = 'destination-in'; wet.drawImage(mask, 0, 0, width, height);
        context.drawImage(previous.canvas, 0, 0); context.drawImage(wet.canvas, 0, 0);
        frame = requestAnimationFrame(spread);
      };
      frame = requestAnimationFrame(spread);
      });
    }
    function layoutFields(count, salt) {
      let sample = 0;
      const random = () => grain(sample++, 0, salt);
      const weights = Array.from({ length: count }, () => .45 + random() * .9);
      if (count > 1) {
        const accent = Math.floor(random() * count);
        weights[accent] = .045 + random() * .2;
        const main = (accent + 1 + Math.floor(random() * (count - 1))) % count;
        weights[main] *= 1.5 + random() * 2;
      }
      const adjusted = weights.map((w, k) => mix(1, w, settings[k].placement * (.15 + .85 * complexity)));
      const total = adjusted.reduce((a, b) => a + b, 0);
      const gap = .003 + random() * .022, top0 = .007 + random() * .067;
      const available = .987 - top0 - gap * (count - 1);
      let position = top0;
      return adjusted.map((w, k) => {
        const parameters = settings[k], { margin, placement, size, ratio } = parameters;
        const fieldHeight = available * w / total, extent = 1 - 2 * margin;
        const widthLimit = mix(.93, .68 + random() ** .55 * .308, placement * (.15 + .85 * complexity));
        const slotLeft = mix((1 - widthLimit) / 2, .004 + random() * (.992 - widthLimit), placement);
        const scale = .22 + .78 * size;
        const fieldWidth = widthLimit * scale * mix(.32, 1, Math.min(1, ratio * 2));
        const h = fieldHeight * scale * mix(1, .3, Math.max(0, ratio * 2 - 1));
        const left = slotLeft + (widthLimit - fieldWidth) / 2, top = position + (fieldHeight - h) / 2;
        position += fieldHeight + gap;
        return { left: margin + left * extent, right: margin + (left + fieldWidth) * extent, top: margin + top * extent, bottom: margin + (top + h) * extent,
          softness: Math.min(h * .26, .012 + random() ** 1.5 * .06), parameters };
      });
    }
    // 毎回少しだけ揺らす（以前の Simple / Complex の中間）
    function jitter() {
      const c = complexity;
      for (const s of settings) {
        for (const [k, v, max] of specs) {
          const restrained = ['bleed', 'placement', 'irregularity'].includes(k);
          const mid = mix(restrained ? max * .12 : v, v * .45 + max * .275, c);
          const range = (restrained ? .055 + .445 * c : .035 + .465 * c) * max;
          s[k] = Math.max(0, Math.min(max, mid + (Math.random() * 2 - 1) * range)) / 100;
        }
        s.pattern = patternKeys[Math.floor(Math.random() * (1 + c * (patternKeys.length - 1)))];
      }
    }
    // ---- 配色の自動生成（命名規則：主役1＋相手役1〜2、計2〜3色。主役の描画寄与は3%以上） ----
    let mainHex = null;
    const dE = (a, b) => Math.hypot(a.lab[0] - b.lab[0], a.lab[1] - b.lab[1], a.lab[2] - b.lab[2]);
    const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
    function scheme() {
      const main = Math.floor(Math.random() * palette.length);
      const total = Math.random() < .55 ? 2 : 3;
      const mode = pickOne(['near', 'value', 'accent']);   // 近似色・微差／明度差・対比／小色面を主役に
      const rest = palette.map((c, i) => i).filter((i) => i !== main);
      const test = {
        near: (i) => { const d = dE(palette[i], palette[main]); return d > 6 && d < 24; },
        value: (i) => Math.abs(palette[i].lab[0] - palette[main].lab[0]) > 28,
        accent: (i) => dE(palette[i], palette[main]) > 30
      }[mode];
      const pool = shuffled(rest.filter(test));
      const partners = (pool.length >= total - 1 ? pool : shuffled(rest)).slice(0, total - 1);
      return { main, partners, mode };
    }
    function advanceComposition(targetCount) {
      seed++; layoutSeed++;
      jitter();
      const { main, partners, mode } = scheme();
      const count = targetCount ?? 1 + Math.floor(Math.random() * (2 + 3 * complexity));
      // 小色面を主役に：主役は地色にしない（色面のどれかに入る）。それ以外は主役を地か最初の色面に
      const order = mode === 'accent' ? [...shuffled(partners), main] : Math.random() < .5 ? [main, ...shuffled(partners)] : [partners[0], main, ...shuffled(partners.slice(1))];
      selected.clear(); [main, ...partners].forEach((i) => selected.add(i));
      mainHex = palette[main].hex;
      paintingColors = order.map((i) => palette[i].hex);
      fields = layoutFields(Math.max(count, paintingColors.length - 1), layoutSeed);
      return { main, mode };
    }
    // 主役の描画寄与が3%に満たない画は描き直す（最大8回）
    function generate(targetCount) {
      for (let tries = 0; tries < 8; tries++) {
        advanceComposition(targetCount);
        paint();
        if ((paintedArea.get(mainHex) || 0) >= .03) break;
      }
      sync();
      return update(false, true);
    }
    // 色面を押すと、配色・構図・複雑さがすべて変わる
    function randomizeAll() {
      complexity = Math.random();
      afterPainting(generate());
    }
    canvas.addEventListener('click', randomizeAll);
    canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); randomizeAll(); } });
    fields = layoutFields(3, layoutSeed);
    renderPalettes('gradient');
    complexity = Math.random();
    for (let tries = 0; tries < 8; tries++) { advanceComposition(); paint(); if ((paintedArea.get(mainHex) || 0) >= .03) break; }
    sync();
    update(true, true);
    showPhotos();
  }

  if (location.hash === '#rothkoscope') open();
})();
