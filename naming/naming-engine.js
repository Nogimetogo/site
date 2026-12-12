// ROTHKOSCOPE 自動命名システム — 命名処理本体（Nogimetogo Naming Dictionary）
// 描画処理からは「描いた状態」を受け取るだけで、描画には一切触れない。
// 外部API・外部サーバーを使わず、Math.random() も使わない。同じ描画状態には同じ番号と名前を返す。
//
//   const result = NogimeNaming.nameArtwork(state);
//   state = { palette, colors: [hex,...], fields: [{left,right,top,bottom,softness,parameters}], area: Map(hex → 可視面積比),
//             complexity, seed, layoutSeed }
//   result = { number: '0021000003-2B', body: '群青に黄丹を引く', bodyEn, title, titleEn, templateId, level, key }
//
// colors[0] が地色、fields[k] の色は colors[(k + 1) % colors.length]（rothkoscope.js の paint() と同じ規則）。
(function (root) {
  'use strict';
  const NS = (root.NogimeNaming = root.NogimeNaming || {});

  // ---- 決定論的な乱数 ----
  function hash32(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // ---- 作品番号 ----
  // 色の組（パレット番号 0〜119 の集合、1〜6色、順不同）に 1 から通し番号を振る。
  // 1色の組 120 通り → 2色 7,140 通り → … → 6色 3,652,745,460 通り の順に並べ、同じ色数の中は組合せの辞書順（combinadic）。
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  function colorSetNumber(indices, n = 120) {
    const set = [...new Set(indices)].sort((a, b) => a - b);
    const k = set.length;
    let rank = 0;
    for (let j = 1; j < k; j++) rank += choose(n, j);                 // 色数の少ない組をすべて先に数える
    let prev = -1;
    set.forEach((c, i) => { for (let v = prev + 1; v < c; v++) rank += choose(n - 1 - v, k - 1 - i); prev = c; });
    return rank + 1;
  }
  // 構図の記号：裏で動いている描画パラメーターから。色面の数（1〜5）＋ 複雑さ（S / B / C）
  function compositionCode(state, cfg) {
    const c = state.complexity ?? 0.5;
    return `${state.fields.length}${c <= cfg.complexity.simple ? 'S' : c <= cfg.complexity.balanced ? 'B' : 'C'}`;
  }
  const round = (v, d = 4) => (typeof v === 'number' ? Math.round(v * 10 ** d) / 10 ** d : v);

  // 作品識別キー：表示サイズや再描画では変わらない、描画パラメーターの確定値だけで作る
  function artworkKey(state) {
    const fields = state.fields.map((f) => {
      const p = f.parameters || {};
      return [f.left, f.right, f.top, f.bottom, f.softness, p.bleed, p.irregularity, p.margin, p.size, p.ratio, p.placement]
        .map((v) => round(v)).concat(p.pattern || '');
    });
    return JSON.stringify({ c: state.colors.map((h) => h.toLowerCase()), f: fields, x: round(state.complexity), s: state.seed ?? 0 });
  }

  // ---- 色彩・可視面積・構図の分析 ----
  function analyze(state, cfg) {
    const paletteIndex = new Map(state.palette.map((c, i) => [c.hex.toLowerCase(), i]));
    const hexes = state.colors.map((h) => h.toLowerCase());
    const fieldCount = state.fields.length;

    // 色面ごとの見えている面積（後から描く色面が上に重なる。にじみは描画側の色面積で補う）
    const GX = 60, GY = 90, owner = new Int16Array(GX * GY).fill(-1);
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
      const u = (x + 0.5) / GX, v = (y + 0.5) / GY;
      for (let k = fieldCount - 1; k >= 0; k--) {
        const f = state.fields[k];
        if (u >= f.left && u <= f.right && v >= f.top && v <= f.bottom) { owner[y * GX + x] = k; break; }
      }
    }
    const fieldArea = new Float64Array(fieldCount);
    owner.forEach((k) => { if (k >= 0) fieldArea[k] += 1 / (GX * GY); });

    // 色（同じ色は一つにまとめる）
    const byHex = new Map();
    const colorOf = (hex) => {
      if (!byHex.has(hex)) {
        const index = paletteIndex.get(hex);
        const entry = state.palette[index] || { name: hex, lab: [50, 0, 0] };
        const [L, a, b] = entry.lab;
        const chroma = Math.hypot(a, b);
        const hue = chroma >= cfg.lowChroma ? (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 : null;
        byHex.set(hex, { hex, name: entry.name, nameEn: (NS.dictionary.colorsEn || {})[entry.name] || entry.name, id: index ?? 999, lab: entry.lab, chroma, hue,
          warm: hue === null ? false : hue <= 100 || hue >= 340, share: 0, fieldCount: 0, geometric: 0 });
      }
      return byHex.get(hex);
    };
    const ground = colorOf(hexes[0]);
    ground.geometric = 1 - fieldArea.reduce((s, v) => s + v, 0);
    const fields = state.fields.map((f, k) => {
      const color = colorOf(hexes[(k + 1) % hexes.length]);
      color.fieldCount++;
      color.geometric += fieldArea[k];
      const w = f.right - f.left, h = f.bottom - f.top;
      const p = f.parameters || {};
      return { index: k, color, left: f.left, right: f.right, top: f.top, bottom: f.bottom, w, h,
        aspect: Math.max(w, h) / Math.max(1e-6, Math.min(w, h)), area: fieldArea[k],
        bleed: p.bleed ?? 0, irregularity: p.irregularity ?? 0 };
    });
    const colors = [...byHex.values()];
    // 可視面積：描画側が測った色面積を優先し、無ければ幾何学的な面積
    const measured = state.area instanceof Map ? state.area : new Map(Object.entries(state.area || {}));
    let total = 0;
    for (const c of colors) {
      const m = [...measured].find(([hex]) => hex.toLowerCase() === c.hex);
      c.share = m ? m[1] : c.geometric;
      total += c.share;
    }
    for (const c of colors) { c.share /= total || 1; c.named = c.share >= cfg.minNamedShare; }
    const order = (a, b) => b.share - a.share || a.id - b.id;
    let ranked = colors.filter((c) => c.named).sort(order);
    if (!ranked.length) ranked = [...colors].sort(order);
    for (const f of fields) { f.thin = f.aspect >= cfg.thinRatio; f.small = f.area <= cfg.smallShare; }

    // 隣り合う色面（上から順に並べたとき）
    const stack = [...fields].filter((f) => f.area > 0.002).sort((a, b) => a.top - b.top || a.left - b.left);
    const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
    const pairs = [];
    for (let i = 0; i < stack.length - 1; i++) {
      const upper = stack[i], lower = stack[i + 1];
      const xo = overlap(upper.left, upper.right, lower.left, lower.right) / Math.min(upper.w, lower.w);
      const yo = overlap(upper.top, upper.bottom, lower.top, lower.bottom) / Math.min(upper.h, lower.h);
      pairs.push({ upper, lower, gap: Math.max(0, lower.top - upper.bottom), vertical: xo >= 0.5 && yo < 0.5, horizontal: yo >= 0.5 && xo < 0.5 });
    }
    // 地色に囲まれた色面（四辺に地色が残り、ほかの色面と離れている）
    const m = cfg.nestMargin;
    const nested = fields.filter((f) => f.area > 0.002 && f.left >= m && 1 - f.right >= m && f.top >= m && 1 - f.bottom >= m &&
      fields.every((g) => g === f || g.top - f.bottom >= cfg.gapMin || f.top - g.bottom >= cfg.gapMin ||
        g.left - f.right >= cfg.gapMin || f.left - g.right >= cfg.gapMin));
    const isolated = nested.filter((f) => f.color !== ground && f.color.named && ground.named && f.color.fieldCount === 1);

    const avg = (fn) => colors.reduce((s, c) => s + fn(c) * c.share, 0);
    return {
      colors, ranked, ground, fields, stack, pairs, nested, isolated,
      complexity: state.complexity ?? 0.5,
      avgL: avg((c) => c.lab[0]), avgC: avg((c) => c.chroma),
      avgBleed: fields.length ? fields.reduce((s, f) => s + f.bleed, 0) / fields.length : 0,
      avgIrregularity: fields.length ? fields.reduce((s, f) => s + f.irregularity, 0) / fields.length : 0,
      deltaE: (a, b) => Math.hypot(a.lab[0] - b.lab[0], a.lab[1] - b.lab[1], a.lab[2] - b.lab[2]),
      byShare: (a, b) => [a, b].sort(order),
      hueSpread: (hues) => {
        let worst = 0;
        for (const h1 of hues) for (const h2 of hues) { const d = Math.abs(h1 - h2) % 360; worst = Math.max(worst, Math.min(d, 360 - d)); }
        return worst;
      }
    };
  }

  // ---- 候補の組み立てと検証 ----
  function renderPattern(pattern, binding, words, lang = 'ja') {
    const text = pattern
      .replace(/\{([ABC])\}/g, (_, k) => (lang === 'en' ? binding[k].nameEn : binding[k].name))
      .replace(/\[(\w+)\]/g, (_, k) => { const w = words[k === 'word' ? binding.word : k]; return lang === 'en' ? w.en : w.word; });
    return lang === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }
  function validCandidate(binding, body, cfg) {
    const named = ['A', 'B', 'C'].map((k) => binding[k]).filter(Boolean);
    if (!named.length || named.length > cfg.maxColorsInName) return false;
    if (named.some((c) => !c.named)) return false;                                 // 使われていない（見えない）色は使わない
    if (new Set(named.map((c) => c.hex)).size !== named.length) return false;      // 同じ色を二度呼ばない
    if ([...body].length > cfg.maxBodyLength) return false;
    if (/[!?！？]/.test(body)) return false;
    return true;
  }
  function weightedPick(items, weightOf, random) {
    const total = items.reduce((s, it) => s + weightOf(it), 0);
    let r = random() * total;
    for (const it of items) { r -= weightOf(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }

  function candidatesFor(f) {
    const cfg = NS.config, words = NS.dictionary.words, out = [];
    for (const t of NS.templates) {
      let bindings;
      try { bindings = t.when(f, cfg) || []; } catch (e) { bindings = []; }
      const seen = new Set();
      for (const b of bindings) {
        if (!b || !b.A) continue;
        const body = renderPattern(t.pattern, b, words);
        if (seen.has(body) || !validCandidate(b, body, cfg)) continue;
        seen.add(body);
        out.push({ templateId: t.id, level: t.level, body, bodyEn: renderPattern(t.en || t.pattern, b, words, 'en'), weight: b.weight ?? 1 });
      }
    }
    return out;
  }

  function nameArtwork(state) {
    const cfg = NS.config;
    const key = artworkKey(state);
    const random = seededRandom(hash32(key + ':naming:' + cfg.version));
    const paletteIndex = new Map(state.palette.map((c, i) => [c.hex.toLowerCase(), i]));
    const setNumber = colorSetNumber(state.colors.map((h) => paletteIndex.get(h.toLowerCase())));
    const number = `${String(setNumber).padStart(cfg.numberDigits, '0')}-${compositionCode(state, cfg)}`;
    const f = analyze(state, cfg);
    const candidates = candidatesFor(f);

    // 抽象度（色彩・関係・現象・気配）を複雑さに応じた確率で選ぶ。候補の無い分類は確率を再配分
    const cls = f.complexity <= cfg.complexity.simple ? 'simple' : f.complexity <= cfg.complexity.balanced ? 'balanced' : 'complex';
    const table = cfg.levelWeights[cls];
    const levels = Object.keys(table).filter((lv) => candidates.some((c) => c.level === lv));
    let chosen;
    if (levels.length) {
      const level = weightedPick(levels, (lv) => table[lv], random);
      const pool = candidates.filter((c) => c.level === level);
      // テンプレートごとに均すため、同じテンプレートの候補が多くても重みを分け合う
      const perTemplate = new Map();
      pool.forEach((c) => perTemplate.set(c.templateId, (perTemplate.get(c.templateId) || 0) + c.weight));
      chosen = weightedPick(pool, (c) => c.weight / perTemplate.get(c.templateId), random);
    } else {
      // フォールバック：単色 A／二色 AとB／三色以上 A、B、C
      const r = f.ranked;
      const body = r.length >= 3 ? `${r[0].name}、${r[1].name}、${r[2].name}` : r.length === 2 ? `${r[0].name}と${r[1].name}` : r[0].name;
      const en = r.map((c) => c.nameEn);
      const bodyEn = r.length >= 3 ? `${en[0]}, ${en[1]}, ${en[2]}` : r.length === 2 ? `${en[0]} and ${en[1]}` : en[0];
      chosen = { templateId: 'fallback', level: 'color', body, bodyEn };
    }
    return { number, body: chosen.body, bodyEn: chosen.bodyEn, title: `No.${number}　${chosen.body}`, titleEn: `No.${number}  ${chosen.bodyEn}`, templateId: chosen.templateId, level: chosen.level, key, candidates };
  }

  // ---- 表示（美術館のキャプションのように、番号と作品名を二段で） ----
  let renderToken = 0;
  function render(panel, state, { instant = false } = {}) {
    const canvas = panel.querySelector('canvas');
    if (!canvas) return null;
    let caption = panel.querySelector('.rothkoscope__caption');
    if (!caption) {
      caption = document.createElement('p');
      caption.className = 'rothkoscope__caption';
      caption.setAttribute('aria-live', 'polite');
      caption.innerHTML = '<span class="rothkoscope__number"></span><span class="rothkoscope__title"></span><span class="rothkoscope__title-en" lang="en"></span>';
      canvas.after(caption);
    }
    // 色を選ぶ前の灰色の画面（パレット外の色）には名前を付けない
    const known = new Set(state.palette.map((c) => c.hex.toLowerCase()));
    if (!state.colors.every((h) => known.has(h.toLowerCase()))) {
      ++renderToken;
      caption.querySelectorAll('span').forEach((s) => { s.textContent = ''; });
      return null;
    }
    let result;
    try { result = nameArtwork(state); } catch (error) { console.warn('ROTHKOSCOPE naming failed', error); return null; }
    const apply = () => {
      caption.querySelector('.rothkoscope__number').textContent = `No.${result.number}`;
      caption.querySelector('.rothkoscope__title').textContent = result.body;
      caption.querySelector('.rothkoscope__title-en').textContent = result.bodyEn;
      caption.dataset.template = result.templateId;
      canvas.setAttribute('aria-label', `${result.title} / ${result.bodyEn}. Randomize colors and composition`);
    };
    const token = ++renderToken;
    if (instant || !caption.textContent) { apply(); caption.classList.remove('is-changing'); return result; }
    // 色面が広がる間（約2.1秒）に、前の名前が薄れ、新しい名前がにじみ出る
    caption.classList.add('is-changing');
    setTimeout(() => {
      if (token !== renderToken) return;
      apply();
      caption.classList.remove('is-changing');
    }, 700);
    return result;
  }

  NS.hash32 = hash32;
  NS.colorSetNumber = colorSetNumber;
  NS.artworkKey = artworkKey;
  NS.analyze = (state) => analyze(state, NS.config);
  NS.nameArtwork = nameArtwork;
  NS.render = render;
})(typeof window !== 'undefined' ? window : globalThis);
