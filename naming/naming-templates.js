// Nogimetogo Naming Dictionary — 命名テンプレート
// 各テンプレートは、色面を分析した結果 f（naming-engine.js の analyze）を見て、
// 当てはまるときだけ候補 { A, B, C, word, weight } を返す。当てはまらなければ空配列。
// pattern（日本語）と en（英語）の {A}{B}{C} は色名、[key] は naming-dictionary.js の語。
// level: color（色彩）/ relation（配置・関係）/ phenomenon（現象・行為）/ atmosphere（気配・知覚）
(function (root) {
  'use strict';
  const NS = (root.NogimeNaming = root.NogimeNaming || {});
  const one = (binding) => (binding ? [binding] : []);
  const distinct = (...colors) => colors.every(Boolean) && new Set(colors.map((c) => c.hex)).size === colors.length;

  NS.templates = [
    // ---- Level 1: 色彩 ----
    { id: 'T01', level: 'color', pattern: '{A}', en: '{A}', note: '単色、単色に近い構成',
      when: (f) => one(f.ranked.length === 1 || f.ranked[0].share >= 0.9 ? { A: f.ranked[0] } : null) },
    { id: 'T02', level: 'color', pattern: '{A}と{B}', en: '{A} and {B}', note: '主要な二色',
      when: (f) => f.ranked.length < 2 || f.ranked[0].share >= 0.9 ? [] :
        [{ A: f.ranked[0], B: f.ranked[1], weight: f.ranked.length === 2 || f.ranked[2].share < 0.08 ? 1 : 0.4 }] },
    { id: 'T03', level: 'color', pattern: '{A}、{B}、{C}', en: '{A}, {B}, {C}', note: '主要な三色以上',
      when: (f) => one(f.ranked.length >= 3 ? { A: f.ranked[0], B: f.ranked[1], C: f.ranked[2] } : null) },

    // ---- Level 2: 配置・関係 ----
    { id: 'T04', level: 'relation', pattern: '{A}の[margin]', en: '[margin] of {A}', note: '広い地色、余白',
      when: (f, c) => one(f.fields.some((x) => x.color !== f.ground) && f.ground.named && f.ranked[0] === f.ground && f.ground.share >= c.marginShare ? { A: f.ground } : null) },
    { id: 'T05', level: 'relation', pattern: '{A}の[interval]', en: '[interval] of {A}', note: '色面間の隙間',
      when: (f, c) => one(f.ground.named && f.ground.share >= 0.15 &&
        f.pairs.some((p) => p.vertical && p.gap >= c.gapMin && p.upper.color !== f.ground && p.lower.color !== f.ground) ? { A: f.ground } : null) },
    { id: 'T06', level: 'relation', pattern: '{A}の[valley]', en: '[valley] of {A}', note: '二つの色面に挟まれた領域',
      when: (f, c) => {
        const out = [];
        for (let i = 1; i < f.stack.length - 1; i++) {
          const [up, mid, low] = [f.stack[i - 1], f.stack[i], f.stack[i + 1]];
          if (mid.color.named && mid.area <= c.smallShare && up.area >= 2 * mid.area && low.area >= 2 * mid.area &&
            mid.color !== up.color && mid.color !== low.color) out.push({ A: mid.color });
        }
        // 二つの大きな色面のあいだに地色が広く見えるとき
        if (f.ground.named && f.pairs.some((p) => p.vertical && p.gap >= 2 * c.gapMin && p.upper.area >= 0.2 && p.lower.area >= 0.2 &&
          p.upper.color !== f.ground && p.lower.color !== f.ground)) out.push({ A: f.ground });
        return out;
      } },
    { id: 'T07', level: 'relation', pattern: '{A}と{B}の[border]', en: '[border] of {A} and {B}', note: '明確な色彩境界',
      when: (f, c) => f.pairs.filter((p) => p.gap < c.gapMin && distinct(p.upper.color, p.lower.color) &&
        p.upper.color.named && p.lower.color.named && Math.max(p.upper.bleed, p.lower.bleed) < c.hardEdgeBleed &&
        p.upper.area >= 0.15 && p.lower.area >= 0.15 && f.deltaE(p.upper.color, p.lower.color) >= c.boundaryDeltaE)
        .map((p) => { const [A, B] = f.byShare(p.upper.color, p.lower.color); return { A, B }; }) },
    { id: 'T08', level: 'relation', pattern: '{A}の[word]の{B}', en: '{B} [word] {A}', note: 'BがAの上方（上・下・隣・中の派生）',
      when: (f, c) => {
        const out = [];
        for (const p of f.pairs) {
          if (!distinct(p.upper.color, p.lower.color) || !p.upper.color.named || !p.lower.color.named) continue;
          const [A, B] = f.byShare(p.upper.color, p.lower.color);
          if (p.vertical) out.push({ A, B, word: A === p.lower.color ? 'above' : 'below' });
          else if (p.horizontal) out.push({ A, B, word: 'beside' });
        }
        for (const field of f.nested) {
          if (field.color !== f.ground && field.color.named && f.ground.named) out.push({ A: f.ground, B: field.color, word: 'inside', weight: 0.6 });
        }
        return out;
      } },
    { id: 'T19', level: 'relation', pattern: '{A}の[fold]', en: '[fold] of {A}', note: '同系色の反復・積層',
      when: (f, c) => {
        if (f.fields.length < 3) return [];
        const repeated = f.colors.filter((col) => col.named && col.fieldCount >= 2);
        if (repeated.length) return repeated.map((col) => ({ A: col }));
        const hues = f.fields.map((x) => x.color.hue);
        if (hues.every((h) => h !== null) && f.hueSpread(hues) <= c.sameHue) return [{ A: f.ranked[0] }];
        return [];
      } },
    { id: 'T21', level: 'relation', pattern: '{A}と{B}の[layer]', en: '[layer] of {A} and {B}', note: '上下の積層（三段以上を二色で重ねる）',
      when: (f, c) => {
        if (f.stack.length < 3 || f.pairs.some((p) => !p.vertical || p.gap >= c.gapMin)) return [];
        const used = [...new Set(f.stack.map((x) => x.color))].filter((col) => col.named);
        return used.length === 2 ? [{ ...(([A, B]) => ({ A, B }))(f.byShare(used[0], used[1])) }] : [];
      } },

    // ---- Level 3: 現象・行為 ----
    { id: 'T09', level: 'phenomenon', pattern: '{A}に[float]{B}', en: '{B} [float] on {A}', note: '孤立した副色面（柔らかい縁）',
      when: (f, c) => f.isolated.filter((x) => x.area <= c.smallShare && !x.thin && x.bleed >= c.softBleed)
        .map((x) => ({ A: f.ground, B: x.color })) },
    { id: 'T10', level: 'phenomenon', pattern: '{A}に{B}を[draw]', en: '{B} [draw] on {A}', note: '細長い副色面',
      when: (f, c) => f.fields.filter((x) => x.thin && x.color !== f.ground && x.color.named && f.ground.named && x.color.fieldCount === 1)
        .map((x) => ({ A: f.ground, B: x.color })) },
    { id: 'T11', level: 'phenomenon', pattern: '{A}に{B}を[place]', en: '{B} [place] on {A}', note: '独立した矩形（はっきりした縁）',
      when: (f, c) => f.isolated.filter((x) => x.area <= 0.35 && !x.thin && x.bleed < c.softBleed)
        .map((x) => ({ A: f.ground, B: x.color })) },
    { id: 'T12', level: 'phenomenon', pattern: '{A}を[wear]{B}', en: '{B} [wear] {A}', note: 'AがBを包む（入れ子）',
      when: (f, c) => one(f.fields.length === 1 && f.nested.length === 1 && f.ground.named && f.ground.share >= 0.2 &&
        f.nested[0].color !== f.ground && f.nested[0].color.named && f.nested[0].area >= 0.2 && f.nested[0].area <= 0.65
        ? { A: f.ground, B: f.nested[0].color } : null) },
    { id: 'T13', level: 'phenomenon', pattern: '{A}に[bleed]{B}', en: '{B} [bleed] into {A}', note: '境界の強いにじみ',
      when: (f, c) => f.fields.filter((x) => x.bleed >= c.strongBleed && x.color !== f.ground && x.color.named && f.ground.named)
        .map((x) => ({ A: f.ground, B: x.color })) },
    { id: 'T14', level: 'phenomenon', pattern: '[bleed]{A}', en: '[bleed] {A}', note: '主色の強いにじみ',
      when: (f, c) => {
        const A = f.ranked[0];
        const bleed = A === f.ground ? f.avgBleed : Math.max(...f.fields.filter((x) => x.color === A).map((x) => x.bleed));
        return one(bleed >= c.strongBleed ? { A } : null);
      } },
    { id: 'T22', level: 'phenomenon', pattern: '{A}に[kindle]{B}', en: '{B} [kindle] in {A}', note: '暗い地に小さな明るい暖色',
      when: (f, c) => f.ground.lab[0] < 30 && f.ground.named ? f.fields.filter((x) => x.area <= c.smallShare &&
        x.color.lab[0] >= 50 && x.color.warm && x.color.named && x.color !== f.ground).map((x) => ({ A: f.ground, B: x.color })) : [] },

    // ---- Level 4: 気配・知覚（ときどき） ----
    { id: 'T15', level: 'atmosphere', pattern: '{A}の[afterimage]', en: '[afterimage] of {A}', note: '淡く消えかけた色面',
      when: (f, c) => f.fields.filter((x) => x.area <= c.smallShare && x.bleed >= 0.55 && x.color !== f.ground && x.color.named &&
        f.deltaE(x.color, f.ground) < 22).map((x) => ({ A: x.color })) },
    { id: 'T16', level: 'atmosphere', pattern: '{A}の[echo]', en: '[echo] of {A}', note: '緩やかな色彩の移行',
      when: (f, c) => one(f.fields.length && f.avgBleed >= 0.5 && f.fields.every((x) => f.deltaE(x.color, f.ground) < 30) ? { A: f.ranked[0] } : null) },
    { id: 'T17', level: 'atmosphere', pattern: '{A}の[remnant]', en: '[remnant] of {A}', note: '小さく残る色面',
      when: (f, c) => f.fields.filter((x) => x.area <= 0.06 && x.color.fieldCount === 1 && x.color !== f.ground && x.color.named &&
        (x.irregularity >= 0.4 || x.bleed >= 0.5)).map((x) => ({ A: x.color })) },
    { id: 'T18', level: 'atmosphere', pattern: '{A}の[twilight]', en: '[twilight] of {A}', note: '暗色と淡い明色',
      when: (f, c) => one(f.avgL >= c.twilightL[0] && f.avgL <= c.twilightL[1] && f.avgC < c.lowChromaAvg &&
        f.ranked.some((x) => x.lab[0] >= f.avgL + 15) ? { A: f.ranked[0] } : null) },
    { id: 'T20', level: 'atmosphere', pattern: '{A}の[portrait]', en: '[portrait] of {A}', note: '一色が画面を支配',
      when: (f, c) => one(f.ranked[0].share >= c.dominance && f.ranked.length >= 1 ? { A: f.ranked[0] } : null) },
    { id: 'T23', level: 'atmosphere', pattern: '[night]の{A}', en: '{A} at [night]', note: '画面全体が暗い',
      when: (f, c) => {
        if (f.avgL >= c.nightL) return [];
        // 夜の中でいちばん見える（明るい）色を名指す
        const A = [...f.ranked].sort((a, b) => b.lab[0] - a.lab[0])[0];
        return [{ A }];
      } },
    { id: 'T24', level: 'atmosphere', pattern: '[haze]{A}', en: '[haze] {A}', note: '明るく低彩度で強いにじみ',
      when: (f, c) => one(f.avgL >= c.hazeL && f.avgC < c.lowChromaAvg && f.avgBleed >= c.strongBleed ? { A: f.ranked[0] } : null) }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
