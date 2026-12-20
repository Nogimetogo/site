// ROTHKOSCOPE 和色465 命名（プレビュー版）
// Togo「ROTHKOSCOPE｜和色465 命名規則」(2026-12-20) に沿う：
//  - 主役色1＋相手役1〜2色。作品名には主役の正式和名か連想語を必ず入れる（相手役だけの命名は不可）。25字以内。
//  - 4群（素朴・直接／建築・構成／質感・境界／詩的・象徴）61解釈。有効条件と仮説的適合スコア（閾値0.25）。
//  - 知覚補正 P(x)=ln(1+αx)/ln(1+α)、α=9。存在感 = P(寄与率)×[1+.45·ΔE背景/80+.20·彩度/100+.15·(1−L/100)]。
//  - 既視感対策：直近70候補の解釈・語型・構文の露出を新しいほど重く減点、直近14件の語型は除外。
// 計算はすべて裏で行い、画面には番号と名前だけを出す。
(function (root) {
  'use strict';
  const NS = (root.NogimeNaming465 = root.NogimeNaming465 || {});
  const ALPHA = 9, THRESHOLD = 0.25, MAX_LEN = 25, HISTORY = 70, BLOCK = 14;
  const STORE = 'nogime-rothkoscope465-naming';
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const P = (x) => Math.log(1 + ALPHA * clamp(x)) / Math.log(1 + ALPHA);
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const KANJI = ['', '一', '二', '三', '四', '五', '六'];

  // ---- 連想語（暫定）：「〜色」の色を除いた語。単漢字の色名（赤・青…）は除く。登録語が整えば差し替える ----
  const SKIP = new Set('赤青黄白黒緑紫茶灰紅藍朱金銀'.split(''));
  function associations(name) {
    const out = [];
    if (name.length >= 3 && name.endsWith('色')) {
      const w = name.slice(0, -1);
      if (!(w.length === 1 && SKIP.has(w))) out.push(w);
    }
    return out;
  }

  // ---- 履歴 ----
  function loadHistory() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } }
  function saveHistory(h) { try { localStorage.setItem(STORE, JSON.stringify(h.slice(0, HISTORY))); } catch (e) { /* 保存できなくても続ける */ } }
  // 構文の型：{a}の位置と助詞で大まかに分ける
  function syntaxOf(pattern) {
    if (/\{a\}.*\{b\}|\{b\}.*\{a\}/.test(pattern)) return 'pair';
    if (/^\{a\}、/.test(pattern)) return 'a-comma';
    if (/・\{a\}$/.test(pattern)) return 'dot-a';
    if (/^\{a\}の/.test(pattern)) return 'a-no';
    if (/^\{a\}(を|に|は|が|と)/.test(pattern)) return 'a-particle';
    if (/^\{a\}$/.test(pattern) || /^\{a\}[^\s]{1,3}$/.test(pattern)) return 'a-suffix';
    if (/\{a\}$/.test(pattern)) return 'modifier-a';
    return 'other';
  }

  // ---- 作品番号：主役＋相手役の色の組（452色から2〜3色、順不同）の通し番号＋構図記号 ----
  function choose(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  function setNumber(indices, n) {
    const set = [...new Set(indices)].sort((a, b) => a - b), k = set.length;
    let rank = 0;
    for (let j = 1; j < k; j++) rank += choose(n, j);
    let prev = -1;
    set.forEach((c, i) => { for (let v = prev + 1; v < c; v++) rank += choose(n - 1 - v, k - 1 - i); prev = c; });
    return rank + 1;
  }

  // ---- 造形の分析（生成パラメーターから） ----
  function analyze(state) {
    const pal = state.palette, index = new Map(pal.map((c, i) => [c.hex.toLowerCase(), i]));
    const hexes = state.colors.map((h) => h.toLowerCase());
    const colorOf = new Map();
    for (const h of hexes) if (!colorOf.has(h)) {
      const c = pal[index.get(h)];
      colorOf.set(h, { hex: h, index: index.get(h), name: c.names ? c.names[0] : c.name, nameEn: NS.colorEn ? NS.colorEn(c.names ? c.names[0] : c.name, c.readings ? c.readings[0] : '') : '', lab: c.lab, chroma: Math.hypot(c.lab[1], c.lab[2]), share: 0 });
    }
    const colors = [...colorOf.values()];
    const area = state.area instanceof Map ? state.area : new Map();
    let tot = 0;
    for (const c of colors) { c.share = area.get(c.hex) ?? area.get(c.hex.toUpperCase()) ?? 0; tot += c.share; }
    colors.forEach((c) => { c.share /= tot || 1; });
    const ground = colorOf.get(hexes[0]);
    const main = colorOf.get((state.main || hexes[0]).toLowerCase()) || ground;
    const others = colors.filter((c) => c !== main);
    // 存在感
    colors.forEach((c) => {
      c.presence = P(c.share) * (1 + .45 * clamp(dE(c.lab, ground.lab) / 80) + .20 * clamp(c.chroma / 100) + .15 * (1 - c.lab[0] / 100));
    });
    const psum = colors.reduce((s, c) => s + c.presence, 0) || 1;
    colors.forEach((c) => { c.presenceN = c.presence / psum; });
    // 色面
    const fields = state.fields.map((f, k) => {
      const w = f.right - f.left, h = f.bottom - f.top;
      return { k, color: colorOf.get(hexes[(k + 1) % hexes.length]), left: f.left, right: f.right, top: f.top, bottom: f.bottom, w, h,
        area: Math.max(0, w * h), cx: (f.left + f.right) / 2, cy: (f.top + f.bottom) / 2, p: f.parameters || {} };
    }).filter((f) => f.area > 0.0005);
    const n = fields.length;
    const occupancy = clamp(fields.reduce((s, f) => s + f.area, 0));
    const areas = fields.map((f) => f.area);
    const logAreaRatio = n > 1 ? Math.log(Math.max(...areas) / Math.min(...areas)) : 0;
    const logAspects = fields.map((f) => Math.log((f.w * 420) / (f.h * 630)));
    const aspect = n ? logAspects.reduce((s, v) => s + v, 0) / n : 0;
    const aspectSpread = n > 1 ? Math.max(...logAspects) - Math.min(...logAspects) : 0;
    const A = areas.reduce((s, v) => s + v, 0) || 1;
    const gx = fields.reduce((s, f) => s + f.cx * f.area, 0) / A, gy = fields.reduce((s, f) => s + f.cy * f.area, 0) / A;
    const ecc = n ? Math.hypot(gx - .5, gy - .5) : 0;
    const xs = fields.map((f) => f.cx), xMean = xs.reduce((s, v) => s + v, 0) / (n || 1);
    const xShift = n > 1 ? Math.sqrt(xs.reduce((s, v) => s + (v - xMean) ** 2, 0) / n) : 0;
    const widths = fields.map((f) => f.w);
    const widthVar = n > 1 ? (Math.max(...widths) - Math.min(...widths)) / Math.max(...widths) : 0;
    const bleed = n ? fields.reduce((s, f) => s + (f.p.bleed || 0), 0) / n : 0;
    const irregular = n ? fields.reduce((s, f) => s + (f.p.irregularity || 0), 0) / n : 0;
    const margin = n ? fields.reduce((s, f) => s + (f.p.margin || 0), 0) / n : 0;
    const patternShare = (key) => n ? fields.filter((f) => f.p.pattern === key).length / n : 0;
    // 上下に並ぶ色面の組
    const stack = [...fields].sort((a, b) => a.top - b.top);
    const pairs = [];
    for (let i = 0; i < stack.length - 1; i++) {
      const u = stack[i], l = stack[i + 1];
      const ov = Math.max(0, Math.min(u.right, l.right) - Math.max(u.left, l.left)) / Math.min(u.w, l.w);
      pairs.push({ u, l, gap: l.top - u.bottom, overlap: ov, dE: dE(u.color.lab, l.color.lab) });
    }
    const gaps = pairs.map((p) => p.gap);
    const gapMean = gaps.length ? gaps.reduce((s, v) => s + v, 0) / gaps.length : 0;
    const gapEven = gaps.length > 1 ? 1 - clamp((Math.max(...gaps) - Math.min(...gaps)) / (Math.abs(gapMean) * 2 + .02)) : 0;
    const overlaps = pairs.filter((p) => p.gap < 0).length;
    const strongest = [...pairs].sort((a, b) => b.dE - a.dE)[0];
    const mainIn = (p) => p && (p.u.color === main || p.l.color === main || (main === ground));
    // 上下の明度変化
    const lTop = stack.length ? stack[0].color.lab[0] : ground.lab[0], lBottom = stack.length ? stack[stack.length - 1].color.lab[0] : ground.lab[0];
    const shares = colors.map((c) => c.share).filter((s) => s > 0);
    const entropy = shares.length > 1 ? -shares.reduce((s, p) => s + p * Math.log(p), 0) / Math.log(shares.length) : 0;
    const maxDE = Math.max(0, ...colors.flatMap((a) => colors.map((b) => dE(a.lab, b.lab))));
    const minDE = colors.length > 1 ? Math.min(...colors.flatMap((a, i) => colors.slice(i + 1).map((b) => dE(a.lab, b.lab)))) : 0;
    const partner = others.sort((a, b) => b.share - a.share)[0] || ground;
    return { colors, ground, main, partner, others, fields, n, occupancy, logAreaRatio, aspect, aspectSpread, gx, gy, ecc, xShift, widthVar,
      bleed, irregular, margin, patternShare, pairs, gapMean, gapEven, overlaps, strongest, mainIn, lTop, lBottom, entropy, maxDE, minDE,
      complexity: state.complexity ?? .5, mainBgDE: dE(main.lab, ground.lab) };
  }

  // ---- 61解釈（有効条件と適合スコア、語型） ----
  const darkLight = (f, dark, light, mid) => f.main.lab[0] < 38 ? dark : f.main.lab[0] > 70 ? light : mid;
  const R = [
    // 素朴・直接
    { id: '配色', g: '素朴・直接', ok: () => true, s: (f) => .45 + .2 * f.entropy, t: () => ['{a}と{b}', '{b}、{a}', '{a} / {b}', '{a}に{b}', '{a}を添えて', '{a}', '{a}の習作'] },
    { id: '数と配列', g: '素朴・直接', ok: (f) => f.n >= 2, s: (f) => .3 + .08 * f.n, t: () => ['#面の{a}', '{a}の配列', '{a}色面'] },
    { id: '明度', g: '素朴・直接', ok: (f) => f.main.lab[0] < 38 || f.main.lab[0] > 70, s: (f) => .3 + .5 * clamp(Math.abs(f.main.lab[0] - 54) / 46),
      t: (f) => darkLight(f, ['濃い{a}', '暮れゆく{a}', '{a}、暗く', '深い{a}'], ['淡い{a}', '明るい{a}', '{a}を明るく', 'ほのかな{a}'], []) },
    { id: '彩度', g: '素朴・直接', ok: (f) => f.main.chroma > 45 || f.main.chroma < 18, s: (f) => .3 + .4 * (f.main.chroma > 45 ? clamp((f.main.chroma - 45) / 40) : clamp((18 - f.main.chroma) / 18)),
      t: (f) => f.main.chroma > 45 ? ['鮮やかな{a}', '冴える{a}', '{a}の鮮色', '濃彩・{a}'] : ['くすんだ{a}', '淡彩・{a}', 'おとなしい{a}', '{a}の淡調'] },
    { id: '余白の量', g: '素朴・直接', ok: (f) => f.occupancy < .45, s: (f) => .3 + .5 * clamp((.45 - f.occupancy) / .35), t: () => ['余白に{a}', '{a}を少し', '{a}と空き', 'まばらな{a}'] },
    { id: '色調近接', g: '素朴・直接', ok: (f) => f.minDE < 20, s: (f) => .3 + .5 * clamp((20 - f.minDE) / 20), t: () => ['近い色、{a}', '{a}の濃淡', '{a}と似た色', '{a}の色調'] },
    // 建築・構成
    { id: '界面', g: '建築・構成', ok: (f) => f.mainBgDE > 20 && f.bleed < .5, s: (f) => .25 + .4 * clamp(f.mainBgDE / 60) + .2 * (1 - f.bleed), t: () => ['{a}界面', '{a}を境に', '{a}の切れ目', '境をなす{a}', '{a}の内と外'] },
    { id: '水平性', g: '建築・構成', ok: (f) => f.aspect > .35, s: (f) => .25 + .6 * clamp(f.aspect / 1.6), t: () => ['横たわる{a}', '水平断面・{a}', '{a}を敷く', '{a}に沿う水平線', '横架する{a}'] },
    { id: '垂直性', g: '建築・構成', ok: (f) => f.aspect < -.35, s: (f) => .25 + .6 * clamp(-f.aspect / 1.6), t: () => ['{a}を建てる', '立ち上がる{a}', '{a}立面', '縦に延びる{a}', '{a}を垂直に'] },
    { id: '余地', g: '建築・構成', ok: (f) => f.occupancy < .6, s: (f) => .25 + .45 * clamp((.6 - f.occupancy) / .4), t: () => ['{a}のための余地', '間を置く{a}', '{a}を寄せずに', '{a}と空白の寸法', '余白へ退く{a}'] },
    { id: '面積差', g: '建築・構成', ok: (f) => f.n > 1 && f.logAreaRatio > .35, s: (f) => .30 + .62 * clamp(f.logAreaRatio / 3), t: () => ['{a}の領分', '{a}、異なる尺度', '面積の序列・{a}', '尺度の異なる{a}', '{a}の大小'] },
    { id: '均衡', g: '建築・構成', ok: (f) => f.n > 1 && f.logAreaRatio < .4 && f.ecc < .08, s: (f) => .3 + .3 * (1 - f.logAreaRatio / .4) + .2 * (1 - f.ecc / .08), t: () => ['{a}の釣り合い', '揃えて置く{a}', '{a}の間合い', '天秤の{a}', '{a}、均等に'] },
    { id: '偏心', g: '建築・構成', ok: (f) => f.ecc > .08, s: (f) => .25 + .6 * clamp(f.ecc / .3), t: () => ['{a}の偏心', '中心を外れて、{a}', '傍らの{a}', '{a}を片側へ', '{a}の重心はここに'] },
    { id: '積層', g: '建築・構成', ok: (f) => f.n >= 3 && f.aspect > .2, s: (f) => .3 + .1 * f.n + .2 * clamp(f.aspect), t: () => ['{a}の重ね', '積み上げる{a}', '{a}と層位', '{a}積層断面', '段をなす{a}'] },
    { id: '整列', g: '建築・構成', ok: (f) => f.n >= 2 && f.xShift < .03, s: (f) => .3 + .5 * clamp((.03 - f.xShift) / .03), t: () => ['{a}を揃える', '{a}の通り芯', '垂直軸と{a}', '列する{a}', '{a}、同じ軸上に'] },
    { id: 'ずれ', g: '建築・構成', ok: (f) => f.n >= 2 && f.xShift > .05, s: (f) => .25 + .6 * clamp(f.xShift / .15), t: () => ['ずれる{a}', '{a}の雁行', '{a}を少しずつずらす', '不揃いな{a}', '{a}の軸ずれ'] },
    { id: '縮尺', g: '建築・構成', ok: (f) => f.n >= 2 && f.widthVar > .25, s: (f) => .25 + .55 * clamp(f.widthVar), t: () => ['{a}の伸縮', '幅を変える{a}', '{a}の縮尺', '{a}の段差', '伸び縮みする{a}'] },
    { id: '疎開', g: '建築・構成', ok: (f) => f.n >= 2 && f.gapMean > .04, s: (f) => .25 + .55 * clamp(f.gapMean / .12), t: () => ['{a}を離して置く', '離隔・{a}', '{a}までの間隔', '間隔を広げる{a}', '{a}の離散'] },
    { id: '隣接', g: '建築・構成', ok: (f) => f.pairs.some((p) => p.gap >= 0 && p.gap < .03), s: () => .4, t: () => ['{a}の隣に{b}', '寄り添う{a}', '{a}まであと僅か', '{a}の隣接面', '間近の{a}'] },
    { id: '重なり', g: '建築・構成', ok: (f) => f.overlaps > 0, s: (f) => .3 + .15 * f.overlaps, t: () => ['{a}に重なる{b}', '重層する{a}', '{a}、重ね代', '{a}の隠された面', '{a}の覆い'] },
    { id: '分節', g: '建築・構成', ok: (f) => f.n >= 3, s: (f) => .25 + .1 * f.n, t: () => ['{a}を分けて', '{a}の分節', '色の割付・{a}', '{a}を幾つかの面へ', '{a}の区画'] },
    { id: '反復', g: '建築・構成', ok: (f) => f.n >= 3 && f.gapEven > .6 && f.xShift < .05, s: (f) => .3 + .5 * f.gapEven, t: () => ['{a}の拍節', '繰り返す{a}', '{a}、等間隔', '{a}のリズム', '{a}を重ねる拍子'] },
    { id: '開口', g: '建築・構成', ok: (f) => f.occupancy < .35 && f.n <= 2, s: (f) => .25 + .4 * clamp((.35 - f.occupancy) / .3), t: () => ['{a}に穿つ空間', '開口・{a}', '{a}の間に開く', '{a}を囲む空間', '{a}の空所'] },
    { id: '額縁', g: '建築・構成', ok: (f) => f.margin > .08, s: (f) => .3 + .5 * clamp(f.margin / .25), t: () => ['{a}を縁取る', '{a}の見切り', '{a}の周縁', '内に収まる{a}', '{a}を囲う余白'] },
    { id: '縦横の異質', g: '建築・構成', ok: (f) => f.n >= 2 && f.aspectSpread > 1, s: (f) => .25 + .5 * clamp(f.aspectSpread / 2.5), t: () => ['{a}、異なる向き', '伸長と圧縮・{a}', '{a}の方向差', '縦横の交わりに{a}'] },
    { id: '集積', g: '建築・構成', ok: (f) => f.n >= 4 && f.occupancy > .5, s: (f) => .3 + .4 * clamp(f.occupancy), t: () => ['集まる{a}', '{a}の集積', '{a}を寄せ集めて', '凝集する{a}', '密なる{a}'] },
    // 質感・境界
    { id: '浸透', g: '質感・境界', ok: (f) => f.bleed > .12, s: (f) => .22 + .73 * P(f.bleed), t: () => ['{a}が沁みる', '染みわたる{a}', '{b}に滲む{a}', '{a}の浸潤', '{a}が境を越える'] },
    { id: '輪郭の揺らぎ', g: '質感・境界', ok: (f) => f.irregular > .3, s: (f) => .2 + .7 * P(f.irregular), t: () => ['ふるえる{a}', '{a}のほつれ', '縁を解く{a}', '波打つ{a}', '{a}の微振動'] },
    { id: '輪郭の明瞭さ', g: '質感・境界', ok: (f) => f.bleed < .15 && f.irregular < .2, s: (f) => .3 + .5 * (1 - f.bleed / .15) * (1 - f.irregular / .2), t: () => ['{a}を裁つ', '截面・{a}', '端正な{a}', '{a}の鋭い縁', '{a}の輪郭線'] },
    { id: '霧・雲', g: '質感・境界', ok: (f) => f.patternShare('cloud') > .5 && f.bleed > .3, s: (f) => .25 + .5 * f.patternShare('cloud') * f.bleed, t: () => ['{a}の霧層', '{a}、雲間に', '漂泊する{a}', '霧化する{a}', '{a}の靄'] },
    { id: '刷毛', g: '質感・境界', ok: (f) => f.patternShare('brush') > 0, s: (f) => .25 + .55 * f.patternShare('brush'), t: () => ['{a}を摺る', '刷り重ねた{a}', '横糸の{a}', '擦過・{a}', '刷毛目に残る{a}'] },
    { id: '繊維', g: '質感・境界', ok: (f) => f.patternShare('fiber') > 0, s: (f) => .25 + .55 * f.patternShare('fiber'), t: () => ['{a}を織る', '繊層・{a}', '{a}の経糸', '織り目をなす{a}', '{a}の織地'] },
    { id: '粒子', g: '質感・境界', ok: (f) => f.patternShare('speckle') > 0, s: (f) => .25 + .55 * f.patternShare('speckle'), t: () => ['{a}の粒子', '砂目に{a}', '{a}、粒立つ', '細粒・{a}', '粉をまいたような{a}'] },
    { id: '溶解', g: '質感・境界', ok: (f) => f.bleed > .55, s: (f) => .25 + .65 * P((f.bleed - .55) / .45), t: () => ['融けゆく{a}', '{a}の融け際', '{a}は形を失う', '溶界・{a}', '輪郭なき{a}'] },
    { id: '風化', g: '質感・境界', ok: (f) => f.irregular > .3 && f.bleed > .3, s: (f) => .2 + .7 * P(f.irregular * f.bleed * 2), t: () => ['風化する{a}', '{a}の摩耗', '剝がれかけた{a}', '{a}の古層', '歳月を纏う{a}'] },
    { id: '斑紋', g: '質感・境界', ok: (f) => f.irregular > .35 && f.patternShare('speckle') + f.patternShare('cloud') > 0, s: (f) => .25 + .5 * P(f.irregular), t: () => ['{a}の斑紋', 'まだらな{a}', '斑に浮かぶ{a}', '{a}に斑を打つ', '{a}の斑'] },
    { id: '浸食', g: '質感・境界', ok: (f) => f.mainBgDE > 25 && f.bleed > .35, s: (f) => .25 + .35 * clamp(f.mainBgDE / 60) + .3 * f.bleed, t: () => ['{b}を侵す{a}', '{a}の侵食域', '{a}が染めかえる', '{a}の食い込み', '{a}、境を崩す'] },
    { id: '凝縮', g: '質感・境界', ok: (f) => f.occupancy < .4 && f.bleed < .25, s: (f) => .3 + .4 * (1 - f.occupancy) * (1 - f.bleed), t: () => ['凝る{a}', '{a}の凝縮', '{a}の芯', '詰まった{a}', '{a}の凝塊'] },
    { id: '混交', g: '質感・境界', ok: (f) => f.maxDE > 30 && f.bleed > .5, s: (f) => .25 + .3 * clamp(f.maxDE / 70) + .35 * f.bleed, t: () => ['{a}と{b}の交染', '{a}に混じる{b}', '交わる{a}', '{a}の混融', '色を解く{a}'] },
    { id: '滲まない面', g: '質感・境界', ok: (f) => f.bleed < .1, s: (f) => .3 + .5 * (1 - f.bleed / .1), t: () => ['留まる{a}', '{a}の膜面', '{a}を封じる', '封じられた{a}', '{a}の密閉'] },
    // 詩的・象徴
    { id: '反力', g: '詩的・象徴', ok: (f) => f.main.share > .005 && f.main.share < .35 && f.mainBgDE > 12 && f.main !== f.ground, s: (f) => .3 + .5 * clamp(f.mainBgDE / 60) * (1 - f.main.share / .35), t: () => ['{a}の反力', '{a}は退かない', '{a}、押し返す', '一片の{a}が抗う', '{a}だけは譲らず'] },
    { id: '存在感の逆転', g: '詩的・象徴', ok: (f) => f.main.share < .35 && f.mainBgDE > 12 && f.main.presenceN - f.main.share > .015, s: (f) => .3 + .6 * clamp((f.main.presenceN - f.main.share) / .2), t: () => ['小さな{a}の支配', '{a}、量を超えて', 'わずかな{a}が占める', '{a}の逆転', '小面積の{a}'] },
    { id: '対面', g: '詩的・象徴', ok: (f) => f.strongest && f.strongest.gap < .09 && f.strongest.overlap > .3 && f.strongest.dE > 20 && f.mainIn(f.strongest), s: (f) => .3 + .5 * clamp(f.strongest.dE / 70), t: () => ['{a}と{b}の対面', '{a}は{b}と向き合う', '{a}の対岸に{b}', '{b}を見据える{a}', '{a}、相対す'] },
    { id: '隔絶', g: '詩的・象徴', ok: (f) => f.strongest && f.strongest.gap > .045 && f.strongest.dE > 15 && f.mainIn(f.strongest), s: (f) => .3 + .3 * clamp(f.strongest.gap / .15) + .2 * clamp(f.strongest.dE / 60), t: () => ['{a}と{b}の隔たり', '{a}から{b}まで', '遠ざかる{a}', '{a}の彼岸', '届かない{a}'] },
    { id: '同調', g: '詩的・象徴', ok: (f) => f.maxDE < 25, s: (f) => .3 + .5 * clamp((25 - f.maxDE) / 25), t: () => ['呼応する{a}', '{a}の余音', '{a}と{b}、同じ調べ', '{a}の共鳴', '{a}に馴染む色'] },
    { id: '静止', g: '詩的・象徴', ok: (f) => f.irregular < .15 && f.ecc < .06, s: (f) => .3 + .4 * (1 - f.irregular / .15), t: () => ['凪ぐ{a}', '{a}の沈黙', '時の止まる{a}', '静層・{a}', 'ひと息の{a}'] },
    { id: '浮遊', g: '詩的・象徴', ok: (f) => f.n && f.gy < .42, s: (f) => .25 + .6 * clamp((.5 - f.gy) / .25), t: () => ['{a}は宙に', '浮かぶ{a}', '{a}、浮上', '重さを離れた{a}', '浮遊する{a}'] },
    { id: '沈降', g: '詩的・象徴', ok: (f) => f.n && f.gy > .58, s: (f) => .25 + .6 * clamp((f.gy - .5) / .25), t: () => ['{a}、沈む', '降り積もる{a}', '{a}の沈殿', '沈みきらぬ{a}', '{a}は下方へ'] },
    { id: '重さ', g: '詩的・象徴', ok: (f) => f.main.lab[0] < 35 && f.main.share > .2, s: (f) => .3 + .3 * clamp((35 - f.main.lab[0]) / 30) + .2 * f.main.share, t: () => ['{a}の重量', '持ち上がらない{a}', '{a}、重力を纏う', '重い{a}の底', '{a}の加重'] },
    { id: '軽さ', g: '詩的・象徴', ok: (f) => f.main.lab[0] > 75, s: (f) => .3 + .5 * clamp((f.main.lab[0] - 75) / 25), t: () => ['軽やかな{a}', '{a}の浮力', 'ふわりと{a}', '{a}を軽く置く', '重さのない{a}'] },
    { id: '明滅', g: '詩的・象徴', ok: (f) => Math.abs(f.lTop - f.lBottom) > 25, s: (f) => .25 + .55 * clamp(Math.abs(f.lTop - f.lBottom) / 70),
      t: (f) => f.lTop > f.lBottom ? ['宵へ向かう{a}', '{a}の明滅', '{a}が明暗を渡る', '{a}、明と暗のあいだ'] : ['明けてゆく{a}', '{a}の光度差', '{a}が明暗を渡る', '{a}、明と暗のあいだ'] },
    { id: '残像', g: '詩的・象徴', ok: (f) => f.bleed > .45, s: (f) => .2 + .5 * P(f.bleed), t: () => ['残映・{a}', '{a}の残り香', '消え際の{a}', '{a}の余韻', '{a}のあとに'] },
    { id: '気配', g: '詩的・象徴', ok: (f) => f.occupancy < .5 && f.bleed > .3, s: (f) => .25 + .3 * (1 - f.occupancy) + .3 * f.bleed, t: () => ['{a}の気配', 'かすかに{a}', 'まだ見えない{a}', '{a}のほのめき', '{a}を感じる間'] },
    { id: '孤立', g: '詩的・象徴', ok: (f) => f.n === 1 || (f.main.share < .15 && f.occupancy < .4), s: (f) => .3 + .3 * (1 - f.occupancy), t: () => ['ひとひらの{a}', '{a}、ただ一つ', '孤影・{a}', 'ひとりの{a}', '{a}の孤島'] },
    { id: '連続性', g: '詩的・象徴', ok: (f) => f.n >= 2 && f.gapMean < .025 && f.xShift < .05, s: (f) => .3 + .4 * clamp((.025 - f.gapMean) / .025), t: () => ['{a}は続く', '途切れない{a}', '{a}の連なり', '{a}を辿る', '{a}の続き'] },
    { id: '断続', g: '詩的・象徴', ok: (f) => f.n >= 2 && f.gapMean > .05, s: (f) => .25 + .5 * clamp(f.gapMean / .15), t: () => ['途切れた{a}', '{a}を断つ間', 'とぎれとぎれの{a}', '{a}、中断', '{a}のあいま'] },
    { id: '生成', g: '詩的・象徴', ok: (f) => f.bleed > .3 && f.irregular > .25, s: (f) => .2 + .6 * P((f.bleed + f.irregular) / 2), t: () => ['生まれかけの{a}', '{a}が形を得る', '{a}の端緒', 'おのずと{a}', '{a}の萌し'] },
    { id: '共存', g: '詩的・象徴', ok: (f) => f.entropy > .75, s: (f) => .25 + .6 * clamp((f.entropy - .75) / .25), t: () => ['{a}と{b}の共在', '{a}は{b}を許す', '{a}、色の群れの中に', '同じ場に{a}', '{a}の隣人'] },
    { id: '複数性', g: '詩的・象徴', ok: (f) => f.colors.length >= 3, s: (f) => .3 + .3 * f.entropy, t: () => ['異なる声と{a}', '{a}、多声', '{a}の合奏', '幾色ものうちの{a}', '色の群像・{a}'] },
    { id: 'ゆらぐ秩序', g: '詩的・象徴', ok: (f) => f.n >= 2 && f.logAreaRatio < .6 && f.irregular > .3, s: (f) => .25 + .3 * (1 - f.logAreaRatio / .6) + .3 * f.irregular, t: () => ['{a}、秩序の外縁', 'ゆらぎながら整う{a}', '{a}の不確かな秩序', '揃わずに揃う{a}'] }
  ];
  NS.rules = R;

  // ---- 候補の生成と選択 ----
  function candidates(f) {
    const aWords = [{ word: f.main.name, kind: '和名' }, ...associations(f.main.name).map((w) => ({ word: w, kind: '連想語' }))];
    const b = f.partner && f.partner !== f.main ? f.partner.name : null;
    const bEn = b ? f.partner.nameEn : null;
    const out = [];
    for (const r of R) {
      let ok = false;
      try { ok = !!r.ok(f); } catch (e) { ok = false; }
      if (!ok) continue;
      const base = r.s(f);
      if (!(base >= THRESHOLD)) continue;
      // 主役色の存在感で補正（存在感が小さいほど少し下げる。反力・存在感の逆転は小ささが根拠なので補正しない）
      const score = ['反力', '存在感の逆転'].includes(r.id) ? base : base * (.75 + .5 * Math.min(1, f.main.presenceN * 2));
      for (const pattern of r.t(f)) {
        if (pattern.includes('{b}') && !b) continue;
        for (const a of aWords) {
          const body = pattern.replace('#', KANJI[Math.min(f.n, 6)]).replace(/\{a\}/g, a.word).replace(/\{b\}/g, b || '');
          if (body.length > MAX_LEN) continue;
          const en = ((NS.patternsEn || {})[pattern] || '').replace('{n}', ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][Math.min(f.n, 6)])
            .replace(/\{a\}/g, f.main.nameEn).replace(/\{b\}/g, bEn || '');
          out.push({ rule: r.id, group: r.g, pattern, syntax: syntaxOf(pattern), body, bodyEn: en, score, kind: a.kind });
        }
      }
    }
    return out;
  }
  function pick(list, history, random) {
    const recent = new Set(history.slice(0, BLOCK).map((h) => h.pattern));
    let pool = list.filter((c) => !recent.has(c.pattern) && !history.some((h) => h.body === c.body));
    if (pool.length < 5) pool = list.filter((c) => !history.slice(0, 3).some((h) => h.pattern === c.pattern));
    if (!pool.length) pool = list;
    const weighted = pool.map((c) => {
      let pen = 0;
      history.forEach((h, i) => {
        const w = 1 - i / HISTORY;           // 新しい履歴ほど重い
        if (h.rule === c.rule) pen += .22 * w;
        if (h.pattern === c.pattern) pen += .5 * w;
        if (h.syntax === c.syntax) pen += .05 * w;
        if (h.group === c.group) pen += .02 * w;
      });
      // 同じ解釈の語型が多くても均す
      const same = pool.filter((d) => d.rule === c.rule).length;
      return { c, w: Math.max(.001, c.score - pen) ** 3 / Math.sqrt(same) };
    });
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = random() * total;
    for (const x of weighted) { r -= x.w; if (r <= 0) return x.c; }
    return weighted[weighted.length - 1].c;
  }

  function nameArtwork(state) {
    const f = analyze(state);
    const list = candidates(f);
    const history = loadHistory();
    const chosen = pick(list, history, Math.random);
    history.unshift({ rule: chosen.rule, pattern: chosen.pattern, syntax: chosen.syntax, group: chosen.group, body: chosen.body });
    saveHistory(history);
    const idx = new Map(state.palette.map((c, i) => [c.hex.toLowerCase(), i]));
    const set = state.colors.map((h) => idx.get(h.toLowerCase()));
    const digits = 8;
    const number = `${String(setNumber(set, state.palette.length)).padStart(digits, '0')}-${state.fields.length}${f.complexity <= 1 / 3 ? 'S' : f.complexity <= 2 / 3 ? 'B' : 'C'}`;
    return { number, body: chosen.body, bodyEn: chosen.bodyEn, rule: chosen.rule, group: chosen.group, title: `No.${number}　${chosen.body}`, candidates: list.length, analysis: f };
  }

  // ---- 表示（今のサイトと同じキャプションの組み） ----
  let token = 0;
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
    let result;
    try { result = nameArtwork(state); } catch (e) { console.warn('ROTHKOSCOPE 465 naming failed', e); return null; }
    const apply = () => {
      caption.querySelector('.rothkoscope__number').textContent = `No.${result.number}`;
      caption.querySelector('.rothkoscope__title').textContent = result.body;
      caption.querySelector('.rothkoscope__title-en').textContent = result.bodyEn || '';
      caption.dataset.rule = result.rule;
      canvas.setAttribute('aria-label', `${result.title} / ${result.bodyEn}。クリックで新しい色面`);
    };
    const t = ++token;
    if (instant || !caption.textContent) { apply(); caption.classList.remove('is-changing'); return result; }
    caption.classList.add('is-changing');
    setTimeout(() => { if (t !== token) return; apply(); caption.classList.remove('is-changing'); }, 700);
    return result;
  }
  NS.analyze = analyze;
  NS.candidates = (state) => candidates(analyze(state));
  NS.nameArtwork = nameArtwork;
  NS.render = render;
  NS.render.last = null;
})(typeof window !== 'undefined' ? window : globalThis);
