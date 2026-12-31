// ノギメトゴウ トップ：方眼の入口（寄ると分かれていくトップページ）
// 依存：top-grid-site.js（window.SITE を今のサイトのデータから組み立てる）
const topGrid = () => {
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const hueOf = (k) => { const c = k.c; if (!c) return 9; const r = parseInt(c.slice(1, 3), 16) / 255, g2 = parseInt(c.slice(3, 5), 16) / 255, b = parseInt(c.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), d = mx - mn; if (d < .08) return 7 + (1 - mx); let h = mx === r ? ((g2 - b) / d) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; return (h + 6) % 6; };
  // 文字は今のサイト（styles.css）と同じ書体
  const SANS = '"Helvetica Neue", Arial, "Yu Gothic", YuGothic, sans-serif', SERIF = 'Georgia, "Times New Roman", "Yu Mincho", YuMincho, serif';
  const INK = '#202020', MUTED = '#77736d';
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- 見え方（平面を拡大縮小・移動するだけ） ----------
  const view = { s: .5, x: 0, y: 0 };            // 画面 = (世界 - x) * s + 画面中央
  let anim = null;                               // 視点の移動
  const sx = (x) => (x - view.x) * view.s + W / 2, sy = (y) => (y - view.y) * view.s + H / 2;
  const wx = (X) => (X - W / 2) / view.s + view.x, wy = (Y) => (Y - H / 2) / view.s + view.y;

  // ---------- ドローイングペンの線（画面上で、ゆるく揺れる） ----------
  function pen(ax, ay, bx, by, alpha, width, seed) {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < .5 || alpha <= .01) return;
    const nx = -dy / len, ny = dx / len;
    // 手で引いた線のように、ゆるく大きな揺れと細かな震えを重ねる
    const amp = .7 + Math.min(2.4, len * .005), p1 = hash(seed) * 6.28, p2 = hash(seed + 3) * 6.28;
    const k1 = .9 + hash(seed + 5) * 1.6, k2 = 4 + hash(seed + 7) * 5;
    const n = Math.max(3, Math.ceil(len / 8));
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i / n, env = Math.pow(Math.sin(t * 3.14), .5);
      const off = amp * env * (.72 * Math.sin(t * k1 * 3.14 + p1) + .28 * Math.sin(t * k2 * 3.14 + p2));
      const x = ax + dx * t + nx * off, y = ay + dy * t + ny * off;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.strokeStyle = `rgba(20,20,22,${Math.min(1, alpha)})`; g.lineWidth = width; g.stroke();
  }
  const wline = (x1, y1, x2, y2, al, w) => pen(sx(x1), sy(y1), sx(x2), sy(y2), al, w, x1 * .013 + y1 * .029 + x2 * .017 + y2 * .023);
  const wpart = (x1, y1, x2, y2, t, al, w) => { if (t > 0) wline(x1, y1, lerp(x1, x2, clamp(t)), lerp(y1, y2, clamp(t)), al, w); };
  const wpartMid = (x1, y1, x2, y2, t, al, w) => {   // 真ん中から両側へのびる線
    if (t <= 0) return; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, u = clamp(t);
    wline(mx, my, lerp(mx, x1, u), lerp(my, y1, u), al, w); wline(mx, my, lerp(mx, x2, u), lerp(my, y2, u), al, w);
  };

  // ---------- 中身（今のサイトの作品データから） ----------
  const tree = window.SITE;
  const imgs = {};
  const getImg = (id) => imgs[id] || (imgs[id] = Object.assign(new Image(), { src: id }));
  (function prep(n, parent, depth) {
    n.parent = parent; n.depth = depth; n.t = 0; n.open = false; n.name = n.name || n.title;
    // 作品の中に、さらに写真が入っている（近づくと分裂して出てくる）
    // Art Photograph は作品の中を4枚に分けず、寄ったらそのまま閲覧ウィンドウ（縦スクロール）へ
    if (parent && parent.name === 'Art Photograph') { n.scrollOnly = true; }   // サムネイルに題名は出さない（Togo 12-19）
    // Conceptual Photograph は写真集。表紙は今のサイトの本の表紙、寄ると閲覧ウィンドウで本がひらく
    if (parent && parent.name === 'Conceptual Photograph' && n.book) n.scrollOnly = true;
    if (parent && (parent.name === 'Art' || parent.name === 'Press')) n.scrollOnly = true;   // 分裂させず、寄るとそのまま作品ページ（Togo 12-20）
    if (n.pics && depth >= 3 && !n.scrollOnly) {
      n.work = true;
      n.children = [n.img, ...n.pics].map((src, k, all) => ({ img: src, c: k ? (n.pc[k - 1] || [])[0] : n.c, cf: k ? (n.pc[k - 1] || [])[1] : n.cf, title: n.title, name: `${k + 1} / ${all.length}`, sub: k + 1, of: all.length, url: n.url, year: n.year }));
    }
    if (n.img && !n.sub) getImg(n.img);
    (n.children || []).forEach((c, i) => { c.idx = i; prep(c, n, depth + 1); });
  })(tree, null, 0);

  // ---------- 正方形の方眼の上に、量に応じたマス数で並べる ----------
  const U = 180, COLS = 4, TILE = U / 2;   // TILE：カテゴリーの中の表紙ひとつの大きさ（世界の単位）
  const worksNode = tree.children[0];
  tree.children = [...worksNode.children, ...tree.children.slice(1)];
  // ---------- 寄るほど細かく分かれるよう、分類と作品のあいだに「まとまり」の段をはさむ ----------
  //   分類 → まとまり（命題の番号・年代・色） → 作品 → 作品の中の写真
  const lum = (k) => { const c = k.c || '#888888'; return (parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11) / 255; };
  const tint = (k) => { const c = k.c || '#888888', r = parseInt(c.slice(1, 3), 16), g2 = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16); return b > r + 6 && b >= g2 ? 'b' : g2 > r + 4 && g2 > b ? 'g' : 'n'; };
  const USE_GROUPS = false;   // まとまりの段は使わない（Togo 12/17）
  const GROUPS = {
    'Conceptual Photograph': (w) => { const k = parseInt(w.title); return k <= 3 ? String(k) : '4–9'; },
    'Architecture': (w) => +w.year <= 2007 ? '2003–2007' : +w.year <= 2009 ? '2008–2009' : '2011–2026',
    'Art Photograph': (w) => lum(w) > .55 ? '明るい面' : tint(w) === 'b' ? '青い暗がり' : tint(w) === 'g' ? '緑の暗がり' : '黒',
  };
  const subj = (t) => { const m = t.replace(/^[\d.]+\s*/, '').match(/^(.+?)(とは|は)/); return m ? m[1] : t; };
  tree.children.forEach((c) => {
    c.count = (c.children || []).length;
    const f = USE_GROUPS && GROUPS[c.name]; if (!f) return;
    const map = new Map(); c.children.forEach((w) => { const k = f(w); if (!map.has(k)) map.set(k, []); map.get(k).push(w); });
    c.children = [...map].map(([k, ws]) => ({
      name: c.name === 'Conceptual Photograph' ? `${k}  ${k === '4–9' ? ws.map((w) => subj(w.title)).join(' / ') : subj(ws[0].title)}` : k,
      group: true, children: ws, t: 0, open: false,
    }));
  });
  const newsNode = tree.children.find((c) => c.name === 'NEWS'); newsNode.children = newsNode.children.slice(0, 8);   // NEWS は新しい8件
  (function reprep(n, parent, depth) { n.parent = parent; n.depth = depth; (n.children || []).forEach((c, i) => { c.idx = i; reprep(c, n, depth + 1); }); })(tree, null, 0);
  tree.children.forEach((c) => { if (!c.children) c.leafEntrance = true; c.jp = c.jp || ''; });
  // 自動のときの分け方：項目ごとに違うパターン
  const AUTO = { 'Conceptual Photograph': 'bisect', 'Architecture': 'grid', 'Art Photograph': 'weave', 'Art': 'mitosis', 'Press': 'fold', 'NEWS': 'strips', 'PROFILE': 'bloom' };
  tree.children.forEach((c) => { if (AUTO[c.name]) c.way = AUTO[c.name]; });
  // 写真の分類は補助線なしで置く。今のサイトでブックマットに入っている分類（Art Photograph・Art）は、元のブックマットのまま
  const PLACE = ['Conceptual Photograph', 'Art Photograph', 'Art'], BOOKMAT = ['Art Photograph', 'Art'];
  tree.children.forEach((c) => {
    if (PLACE.includes(c.name)) c.way = 'place';
    const bm = BOOKMAT.includes(c.name);
    (function down(m) { (m.children || []).forEach((w) => { w.way = c.way; w.mat = bm; if (w.group) w.mat = false; down(w); }); })(c);
  });
  const cellsFor = (c) => ['NEWS', 'PROFILE', 'CONTACT'].includes(c.name) ? 2 : !c.children ? 1 : (c.count || c.children.length) >= 25 ? 8 : (c.count || c.children.length) >= 10 ? 6 : (c.count || c.children.length) >= 4 ? 2 : 1;
  const SHAPE = { 8: [4, 2], 6: [2, 3], 2: [2, 1], 1: [1, 1] };
  // 枠を指で広げたものは、その場所と大きさを固定し、ほかを先に詰めて並べ直す
  let OY = null; const OX = -4 * U;
  function pack(fixed) {
    const occ = [];
    const free = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= COLS || (occ[j] && occ[j][i])) return false; return true; };
    const take = (c) => { const { x, y, w, h } = c.cell; for (let j = y; j < y + h; j++) { occ[j] = occ[j] || []; for (let i = x; i < x + w; i++) occ[j][i] = 1; } };
    // 動かした・広げた枠（pinned）はその場所に留める。今つかんでいる枠が重なったら、重なった枠だけ近くの空きへずらす
    const freeAny = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (occ[j] && occ[j][i]) return false; return true; };
    if (fixed) { fixed.pinned = true; take(fixed); }
    tree.children.forEach((c) => {
      if (!c.pinned || c === fixed) return;
      const { x, y, w, h } = c.cell;
      if (freeAny(x, y, w, h)) { take(c); return; }
      let best = null;
      for (let yy = -6; yy <= 24; yy++) for (let xx = -4; xx <= COLS + 3 - w; xx++) if (freeAny(xx, yy, w, h)) { const d = Math.hypot(xx - x, (yy - y) * 1.1); if (!best || d < best.d) best = { d, xx, yy }; }
      if (best) c.cell = { x: best.xx, y: best.yy, w, h };
      take(c);
    });
    tree.children.forEach((c) => {
      if (c === fixed || c.pinned) return;
      const [w, h] = c.size || SHAPE[cellsFor(c)]; c.cells = w * h;
      for (let y = 0; ; y++) { let done = false; for (let x = 0; x <= COLS - w; x++) if (free(x, y, w, h)) { c.cell = { x, y, w, h }; take(c); done = true; break; } if (done) break; }
    });
    const ROWS = Math.max(occ.length, 1); if (OY === null) OY = -Math.floor(ROWS / 2) * U;
    tree.children.forEach((c) => c.rect = { x: OX + c.cell.x * U, y: OY + c.cell.y * U, w: c.cell.w * U, h: c.cell.h * U });
    const x0 = Math.min(...tree.children.map((c) => c.rect.x)), y0 = Math.min(...tree.children.map((c) => c.rect.y));
    const x1 = Math.max(...tree.children.map((c) => c.rect.x + c.rect.w)), y1 = Math.max(...tree.children.map((c) => c.rect.y + c.rect.h));
    tree.rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  // 最初の枠の配置（Togo 12-20 の見本どおり。マス単位 x, y, w, h）
  const HOME = { 'Conceptual Photograph': [0, 0, 2, 2], 'Architecture': [2, 0, 2, 2], 'Art Photograph': [0, 2, 4, 2], 'RO-SCOPE': [4, 2, 4, 2], 'Ride × Wind': [6, 0, 2, 2],
    'Press': [4, 0, 2, 1], 'Art': [4, 1, 2, 1], 'NEWS': [0, 5, 2, 1], 'PROFILE': [2, 5, 2, 1], 'CONTACT': [4, 5, 2, 1], 'REGNOTAXIS': [8, 0, 2, 2] };
  OY = -3 * U;
  tree.children.forEach((c) => { const h = HOME[c.name || c.title]; if (h) { const [x, y, w, hh] = h; c.cell = { x, y, w, h: hh }; c.pinned = true; } });
  pack(null);
  // 動かす・広げるときは、その枠だけが変わる。ほかの枠は動かさない（重なってもよい。つかんだ枠が上に来る）
  function placeOne(c) {
    c.rect = { x: OX + c.cell.x * U, y: OY + c.cell.y * U, w: c.cell.w * U, h: c.cell.h * U };
    const ks = tree.children, x0 = Math.min(...ks.map((k) => k.rect.x)), y0 = Math.min(...ks.map((k) => k.rect.y));
    tree.rect = { x: x0, y: y0, w: Math.max(...ks.map((k) => k.rect.x + k.rect.w)) - x0, h: Math.max(...ks.map((k) => k.rect.y + k.rect.h)) - y0 };
  }
  // 大枠を動かす・広げる刻み：方眼の1/4マス
  const q4 = (v) => Math.round(v * 4) / 4;
  const catOf = (n) => { let m = n; while (m.parent && m.parent.depth > 0) m = m.parent; return m.depth ? m.name : ''; };
  // 枠どうしは重ねない：重なる位置・大きさには動かない（ひとつ手前で止まる）
  const overlaps = (c, nc) => tree.children.some((k) => k !== c && nc.x < k.cell.x + k.cell.w && k.cell.x < nc.x + nc.w && nc.y < k.cell.y + k.cell.h && k.cell.y < nc.y + nc.h);
  const toTop = (c) => { const ks = tree.children; ks.splice(ks.indexOf(c), 1); ks.push(c); };
  tree.open = true; tree.t = 1;

  // ---------- 分け方 ----------
  const WAYS = { auto: '自動', mitosis: '1 細胞分裂', survey: '2 測量線', crease: '3 折り目', strips: '4 短冊', fold: '5 蛇腹', crack: '6 ひび割れ', bloom: '7 芽吹き',
    scatter: '8 散って集まる', weave: '9 織る', spiral: '10 渦巻き', twopoint: '11 二点の境界', erode: '12 侵食', court: '13 中庭', window: '14 窓抜き', section: '15 断面',
    frames: '16 額縁の連鎖', nest: '17 入れ子', color: '18 色の境界', delay: '19 時間差の分割', trace: '20 履歴の継ぎ目', grid: 'グリッド', bisect: '二分割' };
  let wayMode = 'crease';   // 分け方の初期は「折り目」（Togo 12-20）
  const wayOf = (n) => wayMode === 'auto' ? n.way || 'grid' : wayMode;
  const matOn = (n) => !!n.mat;   // ブックマットは分け方を変えても、元のデザインのまま

  function layout(n) {
    const R = n.rect, m = n.children.length, way = wayOf(n), pad = n.depth === 0 ? 0 : 0;
    n.ops = []; n.layWay = way; n.children.forEach((k) => k.dr = null);
    const GRIDS = ['grid', 'weave', 'bloom', 'scatter', 'place', 'survey', 'section', 'frames', 'nest', 'delay', 'trace', 'crease'], STRIPS = ['strips', 'fold'];
    const top = n.work ? clamp(R.h * .1, 22, 54) : n.depth >= 1 ? clamp(R.h * .14, 34, 80) : 0;            // 上に名前を書く余白
    let box = { x: R.x, y: R.y + top, w: R.w, h: R.h - top };
    if (way === 'nest') { const d = Math.min(box.w, box.h) * .07; box = { x: box.x + d, y: box.y + d, w: box.w - 2 * d, h: box.h - 2 * d }; }
    n.box = box;
    // 作品のカテゴリー：表紙の大きさは変えず、枠に入る数だけ並べる（広げると増え、縮めると減る）
    const all = n.allKids || n.children;
    if (n.depth === 1 && all.length && !all[0].text && !n.leafEntrance && all.some((k) => k.work || k.img)) {
      n.allKids = all;
      box = { x: R.x, y: R.y + U / 4, w: R.w, h: R.h - U / 4 }; n.box = box;   // 名前の帯を1/4マスにして、表紙の区切りを方眼の線にそろえる
      const T = TILE, c = Math.max(1, Math.floor(box.w / T + 1e-6)), r = Math.max(1, Math.floor(box.h / T + 1e-6));
      n.children = all.slice(0, c * r);
      all.slice(c * r).forEach((k) => { k.open = false; k.t = 0; });
      n.hiddenN = all.length - n.children.length;
      const mm = n.children.length, used = Math.ceil(mm / c), cc = Math.min(c, mm);
      n.children.forEach((k, i) => { k.dr = null; k.rect = { x: box.x + (i % c) * T, y: box.y + Math.floor(i / c) * T, w: T, h: T }; });
      n.layWay = GRIDS.includes(way) ? way : 'grid';
      for (let i = 1; i < cc; i++) n.ops.push({ v: 1, x1: box.x + i * T, y1: box.y, x2: box.x + i * T, y2: box.y + used * T });
      for (let j = 1; j < used; j++) n.ops.push({ v: 0, x1: box.x, y1: box.y + j * T, x2: box.x + cc * T, y2: box.y + j * T });
      return;
    }
    if (way === 'court' || way === 'window') {   // 中庭・窓抜き：外周にマスを並べ、真ん中をあける（窓抜きは真ん中に一作品）
      const ring = way === 'window' ? m - 1 : m;
      let best = null;
      for (let c = 3; c <= Math.max(3, ring); c++) for (let r = 3; r <= Math.max(3, ring); r++) {
        const per = 2 * c + 2 * r - 4; if (per < ring) continue;
        const score = Math.abs(Math.log((box.w / c) / (box.h / r) / .85)) + (per - ring) * .3;
        if (!best || score < best.s) best = { s: score, c, r };
      }
      const { c, r } = best || { c: 3, r: 3 }, cw = box.w / c, ch = box.h / r, cells = [];
      for (let i = 0; i < c; i++) cells.push([i, 0]);
      for (let j = 1; j < r; j++) cells.push([c - 1, j]);
      for (let i = c - 2; i >= 0; i--) cells.push([i, r - 1]);
      for (let j = r - 2; j >= 1; j--) cells.push([0, j]);
      const ringKids = way === 'window' ? n.children.slice(1) : n.children;
      ringKids.forEach((k, i) => { const [a, b] = cells[i]; k.rect = { x: box.x + a * cw, y: box.y + b * ch, w: cw, h: ch }; });
      n.inner = { x: box.x + cw, y: box.y + ch, w: box.w - 2 * cw, h: box.h - 2 * ch };
      if (way === 'window') n.children[0].rect = { ...n.inner };
      n.grid0 = { c, r };
      return;
    }
    if (way === 'twopoint') {   // 二点の境界：最初の二作品が境界をはさんで向かい合い、ほかは下に小さく並ぶ
      const tp = n.tp || .5, rest = n.children.slice(2), bandH = rest.length ? Math.min(box.h * .26, box.h * .1 + rest.length * 4) : 0;
      const main = { x: box.x, y: box.y, w: box.w, h: box.h - bandH }, vert = main.w >= main.h * .7;
      const [A, B] = n.children;
      if (!B) { A.rect = { ...main }; n.bound = null; }
      else if (vert) { A.rect = { ...main, w: main.w * tp }; B.rect = { ...main, x: main.x + main.w * tp, w: main.w * (1 - tp) }; n.bound = { v: 1, x1: main.x + main.w * tp, y1: main.y, x2: main.x + main.w * tp, y2: main.y + main.h }; }
      else { A.rect = { ...main, h: main.h * tp }; B.rect = { ...main, y: main.y + main.h * tp, h: main.h * (1 - tp) }; n.bound = { v: 0, x1: main.x, y1: main.y + main.h * tp, x2: main.x + main.w, y2: main.y + main.h * tp }; }
      rest.forEach((k, i) => k.rect = { x: box.x + i * box.w / rest.length, y: box.y + box.h - bandH, w: box.w / rest.length, h: bandH });
      n.mainR = main; n.ops = n.bound ? [n.bound] : [];
      if (rest.length) n.ops.push({ x1: box.x, y1: box.y + box.h - bandH, x2: box.x + box.w, y2: box.y + box.h - bandH });
      return;
    }
    if (way === 'color') {   // 色の境界：色の近いものを隣に、色面の割合に応じて面積を変える
      const kids = [...n.children].sort((a, b) => hueOf(a) - hueOf(b));
      const wt = (k) => .35 + (k.cf || .3) * 1.6;
      (function cut(list, r) {
        if (list.length === 1) { list[0].rect = r; return; }
        const tot = list.reduce((a, k) => a + wt(k), 0); let acc = 0, i = 0;
        while (i < list.length - 1 && acc + wt(list[i]) / 2 < tot / 2) acc += wt(list[i++]);
        i = Math.max(1, i); const f = list.slice(0, i).reduce((a, k) => a + wt(k), 0) / tot, v = r.w > r.h * .85;
        const A = v ? { ...r, w: r.w * f } : { ...r, h: r.h * f }, B = v ? { ...r, x: r.x + r.w * f, w: r.w * (1 - f) } : { ...r, y: r.y + r.h * f, h: r.h * (1 - f) };
        n.ops.push(v ? { x1: B.x, y1: r.y, x2: B.x, y2: r.y + r.h } : { x1: r.x, y1: B.y, x2: r.x + r.w, y2: B.y });
        cut(list.slice(0, i), A); cut(list.slice(i), B);
      })(kids, { ...box });
      return;
    }
    if (GRIDS.includes(way)) {
      let best = null;
      for (let c = 1; c <= m; c++) {
        const r = Math.ceil(m / c), asp = (box.w / c) / (box.h / r), score = Math.abs(Math.log(asp / .85)) + (c * r - m) * .25;
        if (!best || score < best.s) best = { s: score, c, r };
      }
      const { c, r } = best;
      n.children.forEach((k, i) => k.rect = { x: box.x + (i % c) * box.w / c, y: box.y + Math.floor(i / c) * box.h / r, w: box.w / c, h: box.h / r });
      for (let i = 1; i < c; i++) n.ops.push({ v: 1, x1: box.x + i * box.w / c, y1: box.y, x2: box.x + i * box.w / c, y2: box.y + box.h });
      for (let j = 1; j < r; j++) n.ops.push({ v: 0, x1: box.x, y1: box.y + j * box.h / r, x2: box.x + box.w, y2: box.y + j * box.h / r });
    } else if (STRIPS.includes(way)) {
      const horiz = box.h >= box.w || !!n.children[0].text;
      n.children.forEach((k, i) => k.rect = horiz ? { x: box.x, y: box.y + i * box.h / m, w: box.w, h: box.h / m } : { x: box.x + i * box.w / m, y: box.y, w: box.w / m, h: box.h });
      for (let i = 1; i < m; i++) n.ops.push(horiz ? { x1: box.x, y1: box.y + i * box.h / m, x2: box.x + box.w, y2: box.y + i * box.h / m }
                                                    : { x1: box.x + i * box.w / m, y1: box.y, x2: box.x + i * box.w / m, y2: box.y + box.h });
      if (way === 'place') n.ops = [];
    } else if (way === 'spiral') {   // 渦巻き：外側から一枚ずつ切り取り、内へ巻いていく
      let rem = { ...box }; const regs = []; n.splits = [];
      for (let i = 0; i < m - 1; i++) {
        const f = 1 / (m - i), side = i % 4; let A, B, line;
        if (side === 0) { A = { ...rem, w: rem.w * f }; B = { ...rem, x: rem.x + A.w, w: rem.w - A.w }; line = { x1: B.x, y1: rem.y, x2: B.x, y2: rem.y + rem.h }; }
        if (side === 1) { A = { ...rem, h: rem.h * f }; B = { ...rem, y: rem.y + A.h, h: rem.h - A.h }; line = { x1: rem.x + rem.w, y1: B.y, x2: rem.x, y2: B.y }; }
        if (side === 2) { A = { ...rem, x: rem.x + rem.w * (1 - f), w: rem.w * f }; B = { ...rem, w: rem.w - A.w }; line = { x1: A.x, y1: rem.y + rem.h, x2: A.x, y2: rem.y }; }
        if (side === 3) { A = { ...rem, y: rem.y + rem.h * (1 - f), h: rem.h * f }; B = { ...rem, h: rem.h - A.h }; line = { x1: rem.x, y1: A.y, x2: rem.x + rem.w, y2: A.y }; }
        n.splits.push({ r: rem, A, B, line }); regs.push(A); rem = B;
      }
      regs.push(rem);
      n.children.forEach((k, i) => k.rect = regs[i]);
      n.ops = n.splits.map((s) => s.line);
    } else {   // bisect / mitosis / crack：大きい部屋から順に割っていく
      let regs = [{ ...box }];
      n.splits = [];
      while (regs.length < m) {
        let bi = 0; regs.forEach((r, i) => { if (r.w * r.h > regs[bi].w * regs[bi].h + .01) bi = i; });
        const r = regs[bi], ratio = way === 'mitosis' ? .5 : way === 'crack' ? .36 + hash(n.splits.length * 7.3 + m) * .28 : [.62, .5, .38, .55][n.splits.length % 4], v = r.w > r.h * .8;
        const A = v ? { x: r.x, y: r.y, w: r.w * ratio, h: r.h } : { x: r.x, y: r.y, w: r.w, h: r.h * ratio };
        const B = v ? { x: r.x + r.w * ratio, y: r.y, w: r.w * (1 - ratio), h: r.h } : { x: r.x, y: r.y + r.h * ratio, w: r.w, h: r.h * (1 - ratio) };
        n.splits.push({ r, A, B, line: v ? { x1: A.x + A.w, y1: r.y, x2: A.x + A.w, y2: r.y + r.h } : { x1: r.x, y1: A.y + A.h, x2: r.x + r.w, y2: A.y + A.h } });
        regs.splice(bi, 1, A, B);
      }
      // 左上から順に読めるよう並べる
      regs.sort((a, b) => (Math.round(a.y) - Math.round(b.y)) || (a.x - b.x));
      n.children.forEach((k, i) => k.rect = regs[i]);
      n.ops = n.splits.map((s) => s.line);
    }
  }

  // ---------- 描く ----------
  function drawGrid(intro) {
    // 世界全体の方眼。拡大すると細かいマスが現れる
    const levels = [[U, U, .42, 1], [U / 2, U / 2, .18, .8], [U / 4, U / 4, .11, .7], [U / 8, U / 8, .09, .6]];
    const x0 = wx(0), x1 = wx(W), y0 = wy(0), y1 = wy(H), a = ease(clamp(intro / .6));
    levels.forEach(([gx, gy, al, w], li) => {
      const vis = li === 0 ? 1 : clamp((gx * view.s - 34) / 40);
      if (vis <= 0) return;
      for (let x = Math.floor(x0 / gx) * gx; x <= x1; x += gx) {
        if (li && Math.abs(x / (gx * 2) - Math.round(x / (gx * 2))) < 1e-6) continue;
        const t = clamp(a * 1.6 - Math.abs(x) / 3000);
        wpartMid(x, y0 - 10, x, y1 + 10, t, al * vis, w);
      }
      for (let y = Math.floor(y0 / gy) * gy; y <= y1; y += gy) {
        if (li && Math.abs(y / (gy * 2) - Math.round(y / (gy * 2))) < 1e-6) continue;
        const t = clamp(a * 1.6 - Math.abs(y) / 3000);
        wpartMid(x0 - 10, y, x1 + 10, y, t, al * vis, w);
      }
    });
  }

  function rrect(R, rad) {
    const x = sx(R.x), y = sy(R.y), w = R.w * view.s, h = R.h * view.s, r = Math.min(rad, w / 2, h / 2);
    g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, r));
  }
  const lerpR = (A, B, u) => ({ x: lerp(A.x, B.x, u), y: lerp(A.y, B.y, u), w: lerp(A.w, B.w, u), h: lerp(A.h, B.h, u) });
  const inset = (R, d) => ({ x: R.x + d, y: R.y + d, w: R.w - 2 * d, h: R.h - 2 * d });

  function drawDivision(n) {
    const t = n.t;
    const rectLines = (r, al, w = 1.1) => { wline(r.x, r.y, r.x + r.w, r.y, al, w); wline(r.x + r.w, r.y, r.x + r.w, r.y + r.h, al, w); wline(r.x + r.w, r.y + r.h, r.x, r.y + r.h, al, w); wline(r.x, r.y + r.h, r.x, r.y, al, w); };
    const kids = n.children, m = kids.length;
    const cx = n.box.x + n.box.w / 2, cy = n.box.y + n.box.h / 2, D = Math.hypot(n.box.w, n.box.h) / 2;
    if (n.layWay === 'survey') {
      // 測量線：余白から余白へ、区画の外まで長い線が引かれ、横切ったところだけが割れる
      const S = n.ops.length, B = n.box;
      n.ops.forEach((o, i) => {
        const u = clamp(t * (S * .6 + 1.2) - i * .6); if (u <= 0) return;
        const vx = o.x1 === o.x2, ext = (vx ? B.h : B.w) * .35;
        const a = vx ? [o.x1, o.y1 - ext] : [o.x1 - ext, o.y1], b = vx ? [o.x2, o.y2 + ext] : [o.x2 + ext, o.y2];
        const fade = 1 - clamp((u - .7) / .3);
        wpart(a[0], a[1], b[0], b[1], u * 1.4, .35 * fade + .0, .8);
        wpart(o.x1, o.y1, o.x2, o.y2, (u - .25) * 1.6, .85, 1.1);
        // 交点の小さな十字（測点）
        if (fade > .05 && u > .3) { const px = lerp(o.x1, o.x2, .5), py = lerp(o.y1, o.y2, .5), q = 6 / view.s; wline(px - q, py, px + q, py, .6 * fade, .8); wline(px, py - q, px, py + q, .6 * fade, .8); }
      });
      return clamp((t - .55) / .45);
    }
    if (n.layWay === 'crease') {
      // 折り目：屏風をひらくように、一枚ずつ折り目から起きあがる。裏の影が消えると表があらわれる
      const cols = [...new Set(kids.map((k) => Math.round(k.rect.x)))].sort((a, b) => a - b), C = cols.length;
      kids.forEach((k, i) => {
        const ci = cols.indexOf(Math.round(k.rect.x)), u = ease(clamp(t * (C * .7 + 1) - ci * .7)), R = k.rect;
        k.dr = { ...R, w: R.w * u }; k.rv = clamp(u * 1.4 - .3); i = ci;
        if (u <= 0) return;
        const X = sx(R.x), Y = sy(R.y), w = R.w * u * view.s, h = R.h * view.s;
        g.fillStyle = `rgba(40,36,30,${.22 * (1 - u)})`; g.fillRect(X, Y, w, h);
        if (n.name === 'PROFILE') return;   // PROFILE は通しの折り目線を引かず、キーワードごとの L 字（drawLeaf）にする
        wline(R.x + R.w * u, R.y, R.x + R.w * u, R.y + R.h, .85, 1.1);
        if (i === 0) wline(R.x, R.y, R.x, R.y + R.h, .5, .9);
      });
      return 1;
    }
    if (n.layWay === 'twopoint') {
      // 二点の境界：二つの作品の中間に境界が生まれ、両側へのびる
      const o = n.bound, S = n.ops.length;
      if (o) wpartMid(o.x1, o.y1, o.x2, o.y2, t * 1.8, .95, 1.4);
      if (S > 1) { const q = n.ops[1]; wpart(q.x1, q.y1, q.x2, q.y2, t * 1.8 - .6, .7, 1); }
      kids.forEach((k, i) => { if (i < 2) { k.rv = clamp(t * 2.2 - .4); return; } const u = clamp(t * 2 - .8 - i * .03); k.rv = u; if (u > 0 && i > 2) { const R = k.rect; wpart(R.x, R.y, R.x, R.y + R.h, u * 2, .5, .8); } });
      if (o && t > .6 && focus === n) {   // つまみ
        const mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2; g.fillStyle = '#1d1d1d'; g.beginPath(); g.arc(sx(mx), sy(my), 5, 0, 7); g.fill();
      }
      return 1;
    }
    if (n.layWay === 'erode') {
      // 侵食：隣の区画が外縁から一段ずつ削られていく
      kids.forEach((k, i) => {
        const u = clamp(t * 1.5 - i * .5 / m), st = Math.floor(u * 6) / 6, R = k.rect;
        k.dr = lerpR(n.box, R, ease(st)); k.rv = st >= 1 ? 1 : .0;
        if (u > 0 && st < 1) rectLines(k.dr, .45, .9);
      });
      n.ops.forEach((o) => wpart(o.x1, o.y1, o.x2, o.y2, t * 1.4 - .4, .85, 1.1));
      return clamp((t - .7) / .3);
    }
    if (n.layWay === 'court' || n.layWay === 'window') {
      // 中庭：詰まっていたマスが外側へ退き、真ん中に余白がひらく／窓抜き：真ん中に窓があき、奥の作品が見える
      const u = ease(clamp(t * 1.4));
      kids.forEach((k, i) => {
        const R = k.rect;
        if (n.layWay === 'window' && i === 0) {
          const w = ease(clamp(t * 1.6 - .3)), I = n.inner;
          k.dr = { x: I.x + I.w / 2 * (1 - w), y: I.y + I.h / 2 * (1 - w), w: I.w * w, h: I.h * w }; k.rv = w;
          if (w > 0) { rectLines(k.dr, .95, 1.4); rectLines(inset(k.dr, -6 / view.s), .4, .8); }
          return;
        }
        const from = { x: cx + (R.x + R.w / 2 - cx) * .55 - R.w / 2, y: cy + (R.y + R.h / 2 - cy) * .55 - R.h / 2, w: R.w, h: R.h };
        k.dr = lerpR(from, R, u); k.rv = clamp(u * 1.5 - .2);
        rectLines(k.dr, .8 * clamp(u * 3), 1.1);
      });
      if (n.layWay === 'court' && u > .5) { const I = n.inner; g.globalAlpha = (u - .5) * 2 * .5; g.font = `10px ${SANS}`; g.fillStyle = '#999'; g.textAlign = 'center'; g.fillText('中庭', sx(I.x + I.w / 2), sy(I.y + I.h / 2)); g.textAlign = 'left'; g.globalAlpha = 1; }
      return 1;
    }
    if (n.layWay === 'section') {
      // 断面：上から水平に割れていき、下の層があらわれる。割れた縁は階段状に残る
      const rows = [...new Set(kids.map((k) => Math.round(k.rect.y)))].sort((a, b) => a - b), Rn = rows.length;
      kids.forEach((k) => { const ri = rows.indexOf(Math.round(k.rect.y)); const u = ease(clamp(t * (Rn * .6 + 1) - ri * .6)); const R = k.rect; k.dr = { ...R, h: R.h * u }; k.rv = u; });
      rows.forEach((y0, ri) => {
        if (!ri) return; const u = clamp(t * (Rn * .6 + 1) - (ri - 1) * .6 - .6); if (u <= 0) return;
        const row = kids.filter((k) => Math.round(k.rect.y) === y0).sort((a, b) => a.rect.x - b.rect.x), st = 5 / view.s;
        let px = n.box.x, py = y0;
        row.forEach((k, j) => {
          const x2 = k.rect.x + k.rect.w, yy = y0 + (j % 2 ? st : 0);
          if (j) wpart(px, py, px, yy, u * 3, .85, 1.1);
          wpart(px, yy, x2, yy, u * 1.5, .85, 1.1); px = x2; py = yy;
        });
      });
      const V = n.ops.filter((o) => o.v === 1); V.forEach((o) => wpart(o.x1, o.y1, o.x2, o.y2, t * 1.2, .55, 1));
      return 1;
    }
    if (n.layWay === 'frames') {
      // 額縁の連鎖：真ん中から外へ、額が一つずつ生まれ、二重の縁で囲まれる
      const order = kids.map((k, i) => [i, Math.hypot(k.rect.x + k.rect.w / 2 - cx, k.rect.y + k.rect.h / 2 - cy)]).sort((a, b) => a[1] - b[1]);
      order.forEach(([i], j) => {
        const k = kids[i], u = ease(clamp(t * (m * .25 + 1) - j * .25)), R = k.rect;
        k.dr = lerpR({ x: R.x + R.w / 2, y: R.y + R.h / 2, w: 0, h: 0 }, R, u); k.rv = clamp(u * 1.3 - .3);
        if (u > 0) { rectLines(k.dr, .85, 1.1); rectLines(inset(k.dr, Math.min(R.w, R.h) * .045), .45 * u, .8); }
      });
      return 1;
    }
    if (n.layWay === 'nest') {
      // 入れ子：内側だけがさらに分かれる。外側の枠は残る
      rectLines(n.box, .6 * clamp(t * 3), 1);
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * 1.8 - .3 - i * .6 / n.ops.length, .85, 1.1));
      return clamp((t - .55) / .45);
    }
    if (n.layWay === 'color') {
      // 色の境界：まず色面が広がり、その割合のまま作品があらわれる
      kids.forEach((k) => {
        const R = k.rect, u = ease(clamp(t * 1.6)); if (!k.c) return;
        g.globalAlpha = u * (1 - clamp((t - .55) / .45) * .7); g.fillStyle = k.c;
        g.fillRect(sx(R.x), sy(R.y), R.w * view.s, R.h * view.s); g.globalAlpha = 1;
      });
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * 2 - i * .5 / n.ops.length, .85, 1.1));
      return clamp((t - .5) / .5);
    }
    if (n.layWay === 'delay') {
      // 時間差の分割：まず一枚が全体に。しばらく留まると一度だけ割れ、別カットが隣にひらく。それから全体が並ぶ
      const B = n.box, half = B.w >= B.h ? { ...B, w: B.w / 2 } : { ...B, h: B.h / 2 }, other = B.w >= B.h ? { ...B, x: B.x + B.w / 2, w: B.w / 2 } : { ...B, y: B.y + B.h / 2, h: B.h / 2 };
      const p2 = ease(clamp((t - .45) / .15)), p3 = ease(clamp((t - .7) / .3));
      kids.forEach((k, i) => {
        const R = k.rect;
        if (i === 0) { k.dr = lerpR(lerpR(B, half, p2), R, p3); k.rv = clamp(t * 5); }
        else if (i === 1) { k.dr = lerpR(other, R, p3); k.rv = p2; }
        else { k.dr = R; k.rv = p3; }
      });
      if (p2 > 0 && p3 < 1) { const o = B.w >= B.h ? { x1: B.x + B.w / 2, y1: B.y, x2: B.x + B.w / 2, y2: B.y + B.h } : { x1: B.x, y1: B.y + B.h / 2, x2: B.x + B.w, y2: B.y + B.h / 2 }; wpartMid(o.x1, o.y1, o.x2, o.y2, p2, .9 * (1 - p3), 1.2); }
      n.ops.forEach((o) => wpart(o.x1, o.y1, o.x2, o.y2, p3 * 1.3, .85, 1.1));
      return 1;
    }
    if (n.layWay === 'trace' || n.layWay === 'grid') {
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * 1.8 - i * .8 / n.ops.length, .85, 1.1));
      return clamp((t - .55) / .45);
    }
    if (n.layWay === 'place') {
      // 補助線なし：作品が一枚ずつ、少し浮いて置かれていく
      const m = n.children.length;
      n.children.forEach((k, i) => {
        const u = ease(clamp(t * 1.7 - i / m * .7)), R = k.rect;
        k.dr = { ...R, y: R.y + (1 - u) * R.h * .08 }; k.rv = u;
      });
      return 1;
    }
    if (n.layWay === 'mitosis') {
      // 細胞分裂：ひとつの丸い部屋がくびれて二つに分かれ、最後に角がそろってマスになる
      const S = n.splits.length, split = clamp(t / .8) * S, settle = ease(clamp((t - .8) / .2));
      let regs = [{ ...n.box }];
      const k = Math.min(S, Math.floor(split)), u = ease(split - k);
      for (let j = 0; j < k; j++) { const s = n.splits[j]; const i = regs.findIndex((r) => Math.abs(r.x - s.r.x) < .01 && Math.abs(r.y - s.r.y) < .01 && Math.abs(r.w - s.r.w) < .01); regs.splice(i, 1, s.A, s.B); }
      const cur = k < S ? n.splits[k] : null;
      const rad = (1 - settle) * 46 * view.s, gap = (1 - settle) * 5 / Math.max(view.s, .2);
      const shapes = [];
      regs.forEach((r) => {
        if (cur && Math.abs(r.x - cur.r.x) < .01 && Math.abs(r.y - cur.r.y) < .01 && Math.abs(r.w - cur.r.w) < .01) {
          shapes.push(lerpR(r, cur.A, u), lerpR(r, cur.B, u));
        } else shapes.push(r);
      });
      const sh = shapes.map((r) => inset(r, gap));
      g.strokeStyle = 'rgba(20,20,22,.85)'; g.lineWidth = 1.1;
      sh.forEach((r) => { rrect(r, rad); g.stroke(); });
      g.fillStyle = '#fbfaf7';
      sh.forEach((r) => { rrect(inset(r, 1.2 / view.s), rad); g.fill(); });
      return clamp((t - .8) / .2);
    }
    if (n.layWay === 'grid') {
      // グリッドで割れる：縦の線が上から、横の線が左から、順に走る
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * 1.8 - i * .8 / n.ops.length, .85, 1.1));
      return clamp((t - .55) / .45);
    }
    if (n.layWay === 'weave') {
      // 織る：縦糸は上下から、横糸は左右から、交互に通っていく
      const V = n.ops.filter((o) => o.v === 1), Hh = n.ops.filter((o) => o.v === 0), seq = [];
      for (let i = 0; i < Math.max(V.length, Hh.length); i++) { if (V[i]) seq.push([V[i], i]); if (Hh[i]) seq.push([Hh[i], i]); }
      seq.forEach(([o, i], j) => { const rev = i % 2; const u = t * 2 - j * 1 / seq.length; rev ? wpart(o.x2, o.y2, o.x1, o.y1, u, .85, 1.1) : wpart(o.x1, o.y1, o.x2, o.y2, u, .85, 1.1); });
      return clamp((t - .6) / .4);
    }
    if (n.layWay === 'bloom' || n.layWay === 'scatter') {
      // 芽吹き：中心から順にマスがふくらむ／散らばり：ばらばらの場所から、それぞれの場所へ集まる
      kids.forEach((k, i) => {
        const R = k.rect;
        let u, from;
        if (n.layWay === 'bloom') { const d = Math.hypot(R.x + R.w / 2 - cx, R.y + R.h / 2 - cy) / D; u = ease(clamp(t * 1.7 - d * .7)); from = { x: R.x + R.w / 2, y: R.y + R.h / 2, w: 0, h: 0 }; }
        else { u = ease(clamp(t * 1.6 - hash(i * 3.1 + 1) * .6)); from = { x: n.box.x + hash(i * 5.7) * n.box.w * .8, y: n.box.y + hash(i * 9.1 + 2) * n.box.h * .8, w: R.w * .35, h: R.h * .35 }; }
        k.dr = lerpR(from, R, u); k.rv = u;
        if (u > 0) rectLines(k.dr, .8 * Math.min(1, u * 3));
      });
      return 1;
    }
    if (n.layWay === 'fold') {
      // 蛇腹：たたまれた紙が、上から一段ずつ開いていく
      kids.forEach((k, i) => {
        const u = ease(clamp(t * (kids.length * .8 + 1) - i * .8)), R = k.rect;
        k.dr = { x: R.x, y: R.y, w: R.w, h: R.h * u }; k.rv = u;
        if (u > 0) { wline(R.x, R.y + R.h * u, R.x + R.w, R.y + R.h * u, .85, 1.1); wline(R.x, R.y, R.x, R.y + R.h * u, .5, .9); wline(R.x + R.w, R.y, R.x + R.w, R.y + R.h * u, .5, .9); }
      });
      return 1;
    }
    if (n.layWay === 'crack') {
      // ひび割れ：ぎざぎざの割れ目が走り、最後にまっすぐな境界に落ち着く
      const S = n.ops.length, settle = ease(clamp((t - .82) / .18));
      n.ops.forEach((o, i) => {
        const u = clamp(t / .82 * (S + .4) - i); if (u <= 0) return;
        const K = 9, len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1), nx = -(o.y2 - o.y1) / len, ny = (o.x2 - o.x1) / len;
        let px = o.x1, py = o.y1;
        for (let k = 1; k <= K; k++) {
          const f = k / K; if (f - 1 / K > u) break;
          const ff = Math.min(f, u), j = k === K ? 0 : (hash(i * 13 + k) - .5) * len * .08 * (1 - settle);
          const qx = lerp(o.x1, o.x2, ff) + nx * j, qy = lerp(o.y1, o.y2, ff) + ny * j;
          wline(px, py, qx, qy, .85, 1.1); px = qx; py = qy;
        }
      });
      return clamp((t - .8) / .2);
    }
    if (n.layWay === 'spiral') {
      // 渦巻き：外側から内へ、一本ずつ切り取っていく
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * (n.ops.length + 1) - i, .85, 1.1));
      return clamp((t - .65) / .35);
    }
    if (n.layWay === 'strips') {
      // 短冊：上から一本ずつ、引き出しが開くように
      n.ops.forEach((o, i) => wpart(o.x1, o.y1, o.x2, o.y2, t * (n.ops.length + 1) - i, .85, 1.1));
      return clamp((t - .6) / .4);
    }
    // 二分割：大きいほうから、真ん中から両側へ割れていく
    const S = n.ops.length;
    n.ops.forEach((o, i) => wpartMid(o.x1, o.y1, o.x2, o.y2, t * (S + .5) - i, .85, 1.1));
    return clamp((t - .7) / .3);
  }

  function coverImg(src, R, alpha) {
    if (!src || !src.naturalWidth) return;
    const x = sx(R.x), y = sy(R.y), w = R.w * view.s, h = R.h * view.s;
    const sr = src.naturalWidth / src.naturalHeight, dr = w / h;
    let cw = src.naturalWidth, ch = src.naturalHeight, cx = 0, cy = 0;
    if (sr > dr) { cw = ch * dr; cx = (src.naturalWidth - cw) / 2; } else { ch = cw / dr; cy = (src.naturalHeight - ch) / 2; }
    g.globalAlpha = alpha; g.drawImage(src, cx, cy, cw, ch, x, y, w, h); g.globalAlpha = 1;
  }

  function wrapText(text, x, y, maxW, lh, maxLines = 6) {
    let line = '', k = 0;
    for (const ch of text) {
      if (g.measureText(line + ch).width > maxW && line) { g.fillText(line, x, y + k * lh); line = ''; if (++k >= maxLines) return; }
      line += ch;
    }
    g.fillText(line, x, y + k * lh);
  }

  // カーソルをのせたとき（今のサイトの .work-card:hover）：うすく暗くなり、下から題名と「分類 / 年」がせり上がる
  const OLD_HOVER = false;   // 暗くなって題名が出るホバーはやめた（Togo 12-20）。いまは周りが薄くなる
  function drawHover(n, X, Y, Wp, Hp, alpha) {
    const hv = n.hv || 0; if ((!OLD_HOVER && catOf(n) !== 'Art') || hv <= .01 || Wp < 50) return;   // Art は今のサイトの作品カードと同じホバー（Togo 12-20）
    g.save(); g.beginPath(); g.rect(X, Y, Wp, Hp); g.clip();
    g.globalAlpha = alpha; g.fillStyle = `rgba(0,0,0,${.18 * hv})`; g.fillRect(X, Y, Wp, Hp);
    const pad = Math.min(18, Wp * .08), capH = pad * 2 + 33, dy = 8 * (1 - hv);
    const q = g.createLinearGradient(0, Y + Hp, 0, Y + Hp - capH); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha * hv; g.fillStyle = q; g.fillRect(X, Y + Hp - capH + dy, Wp, capH);
    g.fillStyle = '#f5f3ed'; g.font = `bold 12px ${SANS}`; g.fillText(n.title || n.name || '', X + pad, Y + Hp - pad - 17 + dy, Wp - pad * 2);
    g.fillStyle = 'rgba(245,243,237,.76)'; g.font = `11px ${SANS}`; g.fillText([catOf(n), n.year].filter(Boolean).join(' / '), X + pad, Y + Hp - pad + dy, Wp - pad * 2);
    g.restore(); g.globalAlpha = 1;
  }

  function drawLabel(n, alpha) {
    const R = n.dr || n.rect, pw = R.w * view.s, ph = R.h * view.s;
    if (pw < 46 || alpha <= .01) return;
    const x = sx(R.x) + Math.min(10, pw * .06), y = sy(R.y);
    if (x > W - 40 || y > H - 30) return;
    g.globalAlpha = alpha;
    const big = n.depth === 1;
    const fs = clamp(Math.min(pw, ph) / 14, 8, n === focus ? 15 : 12);
    if (Math.min(pw, ph) < 50 && n.depth > 1) return;
    g.fillStyle = INK;
    g.font = `500 ${fs}px ${SANS}`;
    const num = String(n.idx + 1).padStart(2, '0');
    if (!n.text) g.fillText(`${num}  ${n.name}`, x, y + fs + 8, pw - 16);
    if (big && n.jp && !(n.open && n.allKids) && !(n.game && n.ovT > 0)) { g.font = `${fs * .9}px ${SANS}`; g.fillStyle = MUTED; g.fillText(n.jp, x, y + fs * 2.6 + 8, pw - 12); }
    if (big) n.keyBtn = null;
    if (big && ((n.open && n.hiddenN > 0 && !n.search) || (n.search && apOn))) {   // 枠に入りきらない作品の数
      g.font = `${fs * .85}px ${SANS}`; g.fillStyle = MUTED; g.textAlign = 'right';
      if (!(n.search && apOn)) g.fillText(`${n.children.length} / ${n.allKids.length}`, sx(R.x + R.w) - Math.min(14, pw * .06), y + fs + 8); g.textAlign = 'left';
      // 枠を1マス広げるボタン：写真検索のタグ展開と同じグレーの「く」の字。広がる向きの辺の中央に置く
      const gr = growTarget(n);
      if (gr && pw > 120) {
        const X0 = sx(R.x), Y0 = sy(R.y), X1 = X0 + pw, Y1 = Y0 + ph, d = 20, bs = 30;
        const [cx, cy] = [[X1 - d, (Y0 + Y1) / 2], [(X0 + X1) / 2, Y1 - d], [X0 + d, (Y0 + Y1) / 2], [(X0 + X1) / 2, Y0 + d]][gr.dir];
        n.keyBtn = { x: cx - bs / 2 - 4, y: cy - bs / 2 - 4, w: bs + 8, h: bs + 8, cx, cy, bs, dir: gr.dir, a: alpha };   // 描くのは表紙のあと（drawKeys）
      }
    }
    g.globalAlpha = 1;
  }

  function drawKeys() {
    tree.children.forEach((n) => {
      const b = n.keyBtn; if (!b) return;
      g.globalAlpha = b.a; g.fillStyle = 'rgba(251,250,247,.92)'; g.fillRect(b.cx - b.bs / 2, b.cy - b.bs / 2, b.bs, b.bs);
      g.save(); g.translate(b.cx, b.cy); g.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][b.dir]);   // 下向きの「く」を広がる向きへ回す
      const k = 16 / 24; g.strokeStyle = MUTED; g.lineWidth = 1.4; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-7 * k, -3.5 * k); g.lineTo(0, 3.5 * k); g.lineTo(7 * k, -3.5 * k); g.stroke(); g.restore(); g.globalAlpha = 1;
    });
  }
  function drawLeaf(n, alpha) {
    // 末端：写真なら表紙、文字ならその言葉
    if (n.leafEntrance) { drawLabel(n, alpha); return; }
    const R = n.dr || n.rect, pw = R.w * view.s, ph = R.h * view.s;
    if (pw < 14 || alpha <= .01) return;
    const isFocus = n === focus;
    const m = Math.min(R.w, R.h) * (isFocus ? .04 : .07);
    if (false) {   // （NEWS を一行にする組みはやめた：ズームで改行が変わらないように）
      const fs = clamp(ph * .32, 6, 12);
      if (fs < 6.5) return;
      g.globalAlpha = alpha; const x = sx(R.x) + 8, y = sy(R.y) + ph / 2 + fs * .35;
      g.fillStyle = MUTED; g.font = `${fs * .9}px ${SANS}`; g.fillText(n.year, x, y);
      const dw = g.measureText(n.year + '  ').width;
      g.fillStyle = INK; g.font = `${fs}px ${SANS}`; g.fillText(n.title, x + dw, y, pw - dw - 16);
      g.globalAlpha = 1; return;
    }
    if (n.text) {
      // 文字の大きさと改行は枠に対して決め、ズームではそのまま拡大縮小する（改行位置を変えない）
      const prof = n.parent && n.parent.name === 'PROFILE';   // PROFILE のキーワードは小さめ
      const fs = Math.min(R.w / 13, R.h / 4.2, 13) * (prof ? .62 : 1) * view.s, mm = Math.min(R.w, R.h) * (prof ? .14 : .07) * view.s;
      if (fs < 4) return;
      g.globalAlpha = alpha;
      const x = sx(R.x) + mm, y = sy(R.y) + mm;
      if (prof) {   // キーワードの左下にカギかっこの L 字（└）。横線はキーワードの文字の右端まで
        g.font = `${fs}px ${SANS}`;
        const q = fs / view.s, X = wx(x) - q * .7, Yt = wy(y) - q * .1, Yb = wy(y) + q * 1.75;
        const tw = Math.min(g.measureText(n.title || '').width, pw - 2 * mm) / view.s;
        wline(X, Yt, X, Yb, .85, 1); wline(X, Yb, wx(x) + tw, Yb, .85, 1);
      }
      if (n.year) { g.fillStyle = MUTED; g.font = `${fs * .8}px ${SANS}`; g.fillText(n.year, x, y + fs * .9); }
      g.fillStyle = INK; g.font = `${fs}px ${SANS}`;
      const ty = y + (n.year ? fs * 2.3 : fs * 1.1);
      wrapText(n.title, x, ty, pw - 2 * mm, fs * 1.45, 2);
      if (n.summary && ph > fs * 9) { g.fillStyle = MUTED; g.font = `${fs * .78}px ${SANS}`; wrapText(n.summary, x, ty + fs * 2.4, pw - 2 * mm, fs * 1.35, Math.floor((ph - fs * 5) / (fs * 1.35))); }
      g.globalAlpha = 1;
      return;
    }
    if (n.book) { drawBookCover(n, R, alpha); return; }
    if (n.img && matOn(n)) { drawMat(n, R, alpha); return; }
    if (n.img) {
      const showCap = pw > 120 && !n.sub;
      const capH = showCap ? 22 / view.s : 0;
      const IR = { x: R.x + m, y: R.y + m, w: R.w - 2 * m, h: R.h - 2 * m - capH };
      coverImg(getImg(n.img), IR, alpha);
      drawHover(n, sx(IR.x), sy(IR.y), IR.w * view.s, IR.h * view.s, alpha);
      if (showCap) {
        g.globalAlpha = alpha; g.fillStyle = '#333';
        const fs = clamp(pw / 20, 8, 12);
        g.font = `${fs}px ${SANS}`;
        g.fillText(n.title, sx(R.x + m), sy(R.y + R.h - m) - 4, pw - 2 * m * view.s);
        g.globalAlpha = 1;
      }
    }
  }

  // 今のサイトの写真集の表紙（styles.css の .work-card.is-photograph-book と同じ組み方）
  // 254×305 の縦長、写真は全面（彩度を落とす）、布の質感、左に背の影、題名は下の中央
  const cloth = getImg('./assets/textures/book-cloth.webp');
  const BOOK_POS = [[.42, .38], [.58, .5], [.48, .62]], CLOTH_POS = [[.37, .63], [.68, .24], [.14, .82]];
  // 布（::after）：表紙の幅 268px に対して 260px 角の布目を、淡く明るくして不透明度 .72 で重ねる（今のサイトと同じ見え方）
  let clothLayer = null;
  const clothPattern = () => {
    if (!clothLayer && cloth.naturalWidth) {
      clothLayer = document.createElement('canvas'); clothLayer.width = cloth.naturalWidth; clothLayer.height = cloth.naturalHeight;
      const c2 = clothLayer.getContext('2d'); c2.drawImage(cloth, 0, 0);
      const q = c2.createLinearGradient(0, 0, 0, clothLayer.height); q.addColorStop(0, 'rgba(248,246,239,.18)'); q.addColorStop(1, 'rgba(239,236,228,.1)');
      c2.globalCompositeOperation = 'screen'; c2.fillStyle = q; c2.fillRect(0, 0, clothLayer.width, clothLayer.height);
      clothLayer.pat = g.createPattern(clothLayer, 'repeat');
    }
    return clothLayer && clothLayer.pat;
  };
  function drawBookCover(n, R, alpha) {
    const gp = Math.min(R.w, R.h) * (n === focus ? .04 : .1);
    const A = inset(R, gp), k = Math.min(A.w / 254, A.h / 305), bw = 254 * k, bh = 305 * k;
    const hv = n.hv || 0;   // カーソルをのせると 3px 浮き、影が深くなる（.work-card.is-photograph-book:hover）
    const X = sx(A.x + (A.w - bw) / 2), Y = sy(A.y + (A.h - bh) / 2) - 3 * hv, Wp = bw * view.s, Hp = bh * view.s;
    if (Wp < 8) return;
    n.scr = { x: X, y: Y, w: Wp, h: Hp };
    g.globalAlpha = alpha;
    g.save();
    g.shadowColor = `rgba(31,30,28,${.12 + .01 * hv})`; g.shadowOffsetY = 1; g.shadowBlur = 1; g.fillStyle = '#e7e3da'; g.fillRect(X, Y, Wp, Hp);
    g.shadowColor = `rgba(31,30,28,${.08 + .04 * hv})`; g.shadowOffsetY = 13 + 5 * hv; g.shadowBlur = 24 + 6 * hv; g.fillRect(X, Y, Wp, Hp);
    g.restore();
    g.globalAlpha = alpha;
    const im = getImg(n.img);
    if (im.naturalWidth) {   // object-fit:cover、少し拡大（scale 1.04）、位置は表紙ごとに少しずらす
      const [px, py] = BOOK_POS[n.idx % 3], ir = im.naturalWidth / im.naturalHeight, br = Wp / Hp;
      let sw = im.naturalWidth, sh = im.naturalHeight; if (ir > br) sw = sh * br; else sh = sw / br;
      sw /= 1.04; sh /= 1.04;
      g.save(); g.beginPath(); g.rect(X, Y, Wp, Hp); g.clip();
      g.filter = 'saturate(0.6) contrast(0.84) brightness(1.06) sepia(0.06)';
      g.drawImage(im, (im.naturalWidth - sw) * px, (im.naturalHeight - sh) * py, sw, sh, X, Y, Wp, Hp);
      g.filter = 'none';
      const pat = clothPattern();
      if (pat) {   // 布の質感（今のサイトの表紙サムネイルと同じ：260px の布目、不透明度 .72）
        const [cx0, cy0] = CLOTH_POS[n.idx % 3], ts = 260 * Wp / 268;   // 今のサイトの表紙（幅 268px）と同じ布目の比率
        pat.setTransform(new DOMMatrix().translateSelf(X + (Wp - ts) * cx0, Y + (Hp - ts) * cy0).scaleSelf(ts / clothLayer.width));
        g.globalAlpha = alpha * .72; g.fillStyle = pat; g.fillRect(X, Y, Wp, Hp); g.globalAlpha = alpha;
      }
      // 背の影（::before）
      const sx0 = X + Wp * .018, sw0 = Wp * .038, q = g.createLinearGradient(sx0, 0, sx0 + sw0, 0);
      q.addColorStop(0, 'rgba(0,0,0,.01)'); q.addColorStop(.3, 'rgba(0,0,0,.07)'); q.addColorStop(.48, 'rgba(0,0,0,.16)'); q.addColorStop(.67, 'rgba(255,255,255,.045)'); q.addColorStop(1, 'rgba(255,255,255,.01)');
      g.fillStyle = q; g.fillRect(sx0, Y, sw0, Hp);
      g.restore();
    }
    // 題名：下から 9%、幅 80%、中央、白に近い色、細いゴシック
    const lines = (n.book && n.book.lines) || [n.title], fs = clamp(Wp * .055, 4, 14.5);
    if (fs >= 5) {
      g.globalAlpha = alpha; g.fillStyle = 'rgba(250,248,242,.94)'; g.textAlign = 'center';
      g.font = `300 ${fs}px "Helvetica Neue", "Yu Gothic", YuGothic, Arial, sans-serif`;
      g.shadowColor = 'rgba(35,32,28,.28)'; g.shadowBlur = 2; g.shadowOffsetY = 1;
      const lh = fs * 1.55, maxW = Wp * .8, out = [];
      lines.forEach((ln) => {   // 一行の題名は幅で折り返す（2行まで）
        if (lines.length > 1) { out.push(ln); return; }
        let cur = ''; for (const ch of ln) { if (g.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch; } else cur += ch; } if (cur) out.push(cur);
      });
      const L = out.slice(0, 2), y0 = Y + Hp * .91 - lh * (L.length - 1);
      L.forEach((t, i) => g.fillText(t, X + Wp / 2, y0 + i * lh, maxW));
      g.shadowColor = 'transparent'; g.textAlign = 'left';
    }
    g.globalAlpha = 1;
  }

  function drawMat(n, R, alpha) {
    // 今のサイトのブックマット（styles.css の .bookmat / .bookmat__window）をそのまま描く
    // マット 305×254（縦の写真は 254×305）、窓は 245×194 の中に写真の比率で収め、中央に置く
    const im = getImg(n.img), ratio = im.naturalWidth ? im.naturalWidth / im.naturalHeight : 1.5, portrait = ratio < 1;
    const mw0 = portrait ? 254 : 305, mh0 = portrait ? 305 : 254;
    const gp = Math.min(R.w, R.h) * (n === focus ? .03 : .08);
    // 題名を出すもの（Art Photograph）は、マットの下に題名の行をとる
    const capH = n.capTitle && R.w * view.s > 22 ? Math.min(R.h * .24, 26 / view.s) : 0;
    const A = inset({ ...R, h: R.h - capH }, gp);
    const k = Math.min(A.w / mw0, A.h / mh0), mw = mw0 * k, mh = mh0 * k;
    const M = { x: A.x + (A.w - mw) / 2, y: A.y + (A.h - mh) / 2, w: mw, h: mh };
    const X = sx(M.x), Y = sy(M.y), Wp = M.w * view.s, Hp = M.h * view.s;
    if (Wp < 8) return;
    const px = Wp / 400;   // サイトでのおよその大きさに合わせて影をかける
    g.globalAlpha = alpha;
    g.save();
    [[0, 22, 54, .34], [0, 5, 8, .62 * .5], [0, 2, 1, .42]].forEach(([ox, oy, bl, al]) => {
      g.shadowColor = `rgba(0,0,0,${al})`; g.shadowOffsetX = ox; g.shadowOffsetY = oy * px; g.shadowBlur = bl * px;
      g.fillStyle = '#eeece5'; g.fillRect(X, Y, Wp, Hp);
    });
    g.restore();
    g.globalAlpha = alpha;
    let gr = g.createLinearGradient(X, Y, X + Wp * .22, Y + Wp * .22); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(X, Y, Wp, Hp);
    gr = g.createLinearGradient(X + Wp, Y + Hp, X + Wp - Wp * .28, Y + Hp - Wp * .28); gr.addColorStop(0, 'rgba(208,203,193,.42)'); gr.addColorStop(1, 'rgba(208,203,193,0)');
    g.fillStyle = gr; g.fillRect(X, Y, Wp, Hp);
    g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = 1; g.strokeRect(X + .5, Y + .5, Wp - 1, Hp - 1);
    // 窓
    const aw0 = portrait ? 194 : 245, ah0 = portrait ? 245 : 194, aw = Math.min(aw0, ah0 * ratio) * k, ah = aw / ratio;
    const wx0 = sx(M.x + (M.w - aw) / 2), wy0 = sy(M.y + (M.h - ah) / 2), ww = aw * view.s, wh = ah * view.s;
    const bv = clamp(Wp * .0085, 1, 4);
    g.fillStyle = '#f2efe8'; g.fillRect(wx0, wy0, ww, wh);
    const strip = (x, y, w, h, c1, c2, vert) => { const q = vert ? g.createLinearGradient(x, y, x, y + h) : g.createLinearGradient(x, y, x + w, y); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(x, y, w, h); };
    strip(wx0, wy0, ww, bv, '#c4c0b7', '#ece9e1', true);
    strip(wx0, wy0, bv, wh, '#ddd9d0', '#f3f1eb', false);
    strip(wx0, wy0 + wh - bv, ww, bv, '#f1eee7', '#fffefa', true);
    strip(wx0 + ww - bv, wy0, bv, wh, '#efede6', '#fffefa', false);
    if (im.naturalWidth) {
      g.drawImage(im, wx0 + bv, wy0 + bv, ww - 2 * bv, wh - 2 * bv);
      // 窓の内側の影（上と左）
      strip(wx0 + bv, wy0 + bv, ww - 2 * bv, Math.min(8, wh * .1), 'rgba(19,17,14,.30)', 'rgba(19,17,14,0)', true);
      strip(wx0 + bv, wy0 + bv, Math.min(8, ww * .1), wh - 2 * bv, 'rgba(28,25,21,.18)', 'rgba(28,25,21,0)', false);
    }
    g.strokeStyle = 'rgba(74,69,61,.23)'; g.lineWidth = 1; g.beginPath(); g.moveTo(wx0, wy0 - .5); g.lineTo(wx0 + ww, wy0 - .5); g.stroke();
    drawHover(n, X, Y, Wp, Hp, alpha);
    if (capH) {
      const fs = clamp(capH * view.s * .42, 6.5, 13);
      g.fillStyle = '#555'; g.font = `${fs}px ${SERIF}`; g.textAlign = 'center';
      // 小さいときは収まらないので、題名の末尾の番号だけを出す
      let tt = n.title; if (g.measureText(tt).width > R.w * view.s - 4) tt = (tt.match(/\d+$/) || [tt])[0];
      g.fillText(tt, sx(R.x + R.w / 2), sy(R.y + R.h - capH * .45) + fs * .35, R.w * view.s - 4); g.textAlign = 'left';
    }
    g.globalAlpha = 1;
  }

  function drawGroupPeek(c, alpha) {
    const R = c.dr || c.rect, pw = R.w * view.s; if (pw < 40 || alpha <= .01) return;
    const top = clamp(R.h * .14, 34, 80), B = { x: R.x + R.w * .06, y: R.y + top, w: R.w * .88, h: R.h - top - R.h * .06 };
    const ks = c.children, m = ks.length, cols = Math.ceil(Math.sqrt(m * B.w / B.h)), rows = Math.ceil(m / cols);
    const cw = B.w / cols, ch = B.h / rows, s0 = Math.min(cw, ch) * .78;
    ks.forEach((k, i) => {
      const im = getImg(k.img); if (!im.naturalWidth) return;
      const ar = im.naturalWidth / im.naturalHeight, w = ar >= 1 ? s0 : s0 * ar, h = ar >= 1 ? s0 / ar : s0;
      const x = B.x + (i % cols) * cw + (cw - w) / 2, y = B.y + Math.floor(i / cols) * ch + (ch - h) / 2;
      g.globalAlpha = alpha * .9; g.drawImage(im, sx(x), sy(y), w * view.s, h * view.s);
    });
    g.globalAlpha = 1;
  }

  // 最初の画面：閉じた枠の中に、中の作品の表紙をごく薄く敷いておく（寄ってみたくなるように）
  const GROUND = '#e6e5e1', PAPER = '#fbfaf7';
  const GHOST = 0;   // 薄い表紙は外した（Togo 12-17）。戻すなら .16
  function drawGhost(n, alpha) {
    if (!GHOST) return;
    const kids = n.allKids || n.children; if (!kids.length || kids[0].text || !kids.some((k) => k.img) || alpha <= .01) return;
    const R = n.rect, key = [R.x, R.y, R.w, R.h, wayMode].join();
    if (n.ghostKey !== key) { layout(n); n.ghostKey = key; }
    if (R.w * view.s < 40) return;
    g.save(); g.beginPath(); g.rect(sx(R.x), sy(R.y), R.w * view.s, R.h * view.s); g.clip();
    g.globalAlpha = GHOST * alpha; g.filter = 'grayscale(1)';
    n.children.forEach((k) => {
      if (!k.img || !k.rect) return;
      const im = getImg(k.img); if (!im.naturalWidth) return;
      const r = inset(k.rect, Math.min(k.rect.w, k.rect.h) * .12), X = sx(r.x), Y = sy(r.y), w = r.w * view.s, h = r.h * view.s;
      if (X > W || Y > H || X + w < 0 || Y + h < 0) return;
      const ir = im.naturalWidth / im.naturalHeight, fit = ir > w / h ? [w, w / ir] : [h * ir, h];
      g.drawImage(im, X + (w - fit[0]) / 2, Y + (h - fit[1]) / 2, fit[0], fit[1]);
    });
    g.restore(); g.globalAlpha = 1;
  }
  function drawNode(n, alpha) {
    // n の中身（子どもたち）を描く
    if (!n.children) return;
    if (n.search) return;   // Art Photograph の枠の中は、タグ検索（DOM）が占める
    let reveal = 1, clipped = false;
    if (n.depth > 0) {
      if (!n.open || n.t <= 0) { if (n.depth === 1) drawGhost(n, alpha); return; }
      // 分割はその枠の中だけ。線も作品も枠の外へは出さない
      const Rc = n.rect, m = 3; g.save(); g.beginPath(); g.rect(sx(Rc.x) - m, sy(Rc.y) - m, Rc.w * view.s + 2 * m, Rc.h * view.s + 2 * m); g.clip(); clipped = true;
      reveal = drawDivision(n);
    }
    if ((n.layWay === 'place' || PLACE.includes(n.name)) && n.name !== 'Art' && n.depth === 1) {   // 写真の分類の台紙：方眼の補助線を隠す（Art はほかの枠と同じ紙色＋方眼。Togo 12-21）
      const R = n.rect, a = clamp(n.t * 3) * alpha; g.globalAlpha = a; g.fillStyle = '#f3f1ec';
      g.fillRect(sx(R.x) + 1, sy(R.y) + 1, R.w * view.s - 2, R.h * view.s - 2); g.globalAlpha = 1;
      drawLabel(n, a);
    }
    // 寄ると、真ん中のシリーズ（作品の中なら真ん中の一枚）だけが一つの太枠に分かれ、ほかは消えていく
    let solo = null, sep = 0;
    if (n.work || (n.depth === 1 && n.children.some((k) => k.work || k.scrollOnly))) {
      const cx = wx(W / 2), cy = wy(H / 2), held = (moveDrag && moveDrag.c) || (frameDrag && frameDrag.c);
      if (held && held.parent === n) { solo = held; sep = 1; }
      else {
        const inR = (k, x, y) => x >= k.rect.x && x <= k.rect.x + k.rect.w && y >= k.rect.y && y <= k.rect.y + k.rect.h;
        // 閲覧中の作品は画面の上半分に置かれるので、その位置で選ぶ
        const uy = wy((topMargin() + readTop()) / 2);
        solo = focus.parent === n && inR(focus, cx, uy) ? focus : [...n.children].reverse().find((k) => inR(k, cx, cy));
        if (solo) sep = clamp((Math.max(solo.rect.w * view.s / W, solo.rect.h * view.s / (H * .45)) - .3) / .4);   // 寄るほど、真ん中以外が薄くなる
        if (sep <= 0) solo = null;
      }
      if (solo) soloList.push(solo);
    }
    // カーソルをのせたサムネイルは濃度100%のまま、ほかが少し薄くなる
    const hv = hoverLead && hoverLead.parent === n ? hoverLead.hv || 0 : 0;
    n.children.forEach((c) => {
      const R = c.rect, X0 = sx(R.x), Y0 = sy(R.y), X1 = sx(R.x + R.w), Y1 = sy(R.y + R.h);
      if (X1 < 0 || X0 > W || Y1 < 0 || Y0 > H) return;
      let rv = (c.dr ? c.rv : 1) * reveal * alpha;
      // 切り取らずに、濃度を下げていく。カーソルをのせたものは濃度100%に戻り、中央のものも含めてほかが薄くなる
      let d = solo && c !== solo ? .8 * sep : 0;
      if (hv) d = c === hoverLead ? d * (1 - hv) : Math.max(d, (c === solo ? .8 * sep : .45) * hv, .45 * hv);
      rv *= 1 - d;
      if (moveDrag && moveDrag.c === c) { const P = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]]; for (let k = 0; k < 4; k++) wline(P[k][0], P[k][1], P[(k + 1) % 4][0], P[(k + 1) % 4][1], .95, 2.6); }
      if (c.work) {   // 作品：閉じているあいだは表紙、近づくと中の写真に分かれる
        const f = c.open ? clamp(c.t * 3) : 0;
        if (f < 1) drawLeaf(c, rv * (1 - f));
        if (f > 0) { drawLabel(c, rv * f); drawNode(c, alpha); }
      } else if (c.group && !c.open) {   // まだ分かれていないまとまり：中の作品が小さな束で見えている
        drawLabel(c, rv); drawGroupPeek(c, rv);
      } else if (c.children) { drawLabel(c, rv); drawNode(c, alpha); }
      else if (c.leafEntrance) drawLabel(c, rv);
      else drawLeaf(c, rv);
    });
    if (clipped) g.restore();
  }

  let focus = tree, focusT = 1, intro = 0, focusAt = 0;
  let soloList = [];
  function draw() {
    soloList = [];
    tree.children.forEach((c) => { c.keyBtn = null; });
    placeSearch();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 地はグレー、コンテンツの枠の中だけ紙の色
    g.fillStyle = GROUND; g.fillRect(0, 0, W, H);
    g.fillStyle = PAPER; (tree.children || []).forEach((c) => { const R = c.rect; g.fillRect(sx(R.x), sy(R.y), R.w * view.s, R.h * view.s); });
    g.lineCap = 'round'; g.lineJoin = 'round';
    drawGrid(intro);
    if (gameNode && gameNode.ovT > 0) {
      const R = gameNode.rect, b = U / 4, X = sx(R.x), Y = sy(R.y + b);
      g.save(); g.beginPath(); g.rect(X, Y, R.w * view.s * ease(gameNode.ovT), (R.h - b) * view.s); g.clip();
      const m = R.w / 16;   // 枠の線から余白をとって絵を置く（Togo 12-30）
      coverImg(getImg(gameNode.img), { x: R.x + m, y: R.y + b + m, w: R.w - 2 * m, h: R.h - b - 2 * m }, 1); g.restore();
    }
    // 開いた（配置が始まった）まとまりだけ、枠を濃くなぞる。最初の画面はグリッド線のまま
    // コンテンツの大枠（太線）はいつも描く。中のまとまりは開いたときだけ
    (function outline(m) {
      (m.children || []).forEach((c) => {
        if (c.depth > 1 && !c.open) return;
        if (c.depth > 1 && c.layWay === 'place') { outline(c); return; }
        const R = c.rect, P = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]], u = c.depth === 1 ? clamp(intro * 1.6 - .25) * 5 : c.t * 5;
        if (c.depth === 1 && moveDrag && moveDrag.c === c) {   // 長押しでつかんでいる枠：少し浮かせる
          g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 18; g.shadowOffsetY = 6; g.fillStyle = 'rgba(251,250,247,.55)';
          g.fillRect(sx(R.x), sy(R.y), R.w * view.s, R.h * view.s); g.restore();
          for (let k = 0; k < 4; k++) wline(P[k][0], P[k][1], P[(k + 1) % 4][0], P[(k + 1) % 4][1], 1, 2.6);
        }
        if (RESIZABLE && c.depth === 1 && u >= 4) {   // 四隅の印：角を引くと枠が広がる・狭まる
          const q = 9 / view.s, a = frameDrag && frameDrag.c === c ? 1 : .6;
          [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(([fx, fy, dx, dy]) => {
            const X = R.x + R.w * fx + dx * q * .7, Y = R.y + R.h * fy + dy * q * .7;
            wline(X, Y, X + dx * q * 1.5, Y, a, 1.5); wline(X, Y, X, Y + dy * q * 1.5, a, 1.5);
          });
        }
        for (let k = 0; k < 4; k++) wpart(P[k][0], P[k][1], P[(k + 1) % 4][0], P[(k + 1) % 4][1], u - k, c.depth === 1 ? .95 : .85, c.depth === 1 ? 1.5 : 1.3);
        outline(c);
      });
    })(tree);
    drawNode(tree, clamp((intro - .7) / .3));
    drawKeys();
    placeRothko(); placeRide();
    drawOvFolds();
    // 履歴の継ぎ目：一度ひらいた区画の境界が、細い線として残る
    if (wayMode === 'trace') visited.forEach((v) => {
      if (v.open || !v.ops) return;
      const R = v.rect; [[R.x, R.y, R.x + R.w, R.y], [R.x + R.w, R.y, R.x + R.w, R.y + R.h], [R.x + R.w, R.y + R.h, R.x, R.y + R.h], [R.x, R.y + R.h, R.x, R.y]].forEach((q) => wline(...q, .38, .7));
      v.ops.forEach((o) => wline(o.x1, o.y1, o.x2, o.y2, .3, .6));
    });
    // 入れ子：外側の区画が地図のように右上に残る
    if (wayMode === 'nest' && focus !== tree) {
      const T = tree.rect, mw = 74, k = mw / T.w, ox = W - mw - 18, oy = 100;
      g.fillStyle = 'rgba(251,250,247,.92)'; g.fillRect(ox - 4, oy - 4, mw + 8, T.h * k + 8);
      tree.children.forEach((c) => {
        const on = isAncestor(c, focus); g.strokeStyle = on ? '#1d1d1d' : '#b5b5b5'; g.lineWidth = on ? 1.2 : .6;
        g.strokeRect(ox + (c.rect.x - T.x) * k, oy + (c.rect.y - T.y) * k, c.rect.w * k, c.rect.h * k);
      });
      for (let m2 = focus; m2 && m2.depth > 1; m2 = m2.parent) { const r = m2.rect; g.fillStyle = 'rgba(29,29,29,.35)'; g.fillRect(ox + (r.x - T.x) * k, oy + (r.y - T.y) * k, Math.max(1.5, r.w * k), Math.max(1.5, r.h * k)); }
    }
  }
  const visited = new Set();

  // ---------- 移動 ----------
  const sheet = document.getElementById('sheet');
  const isLeaf = (n) => (!n.children && n.depth > 0) || !!n.work;   // 下から説明を出すもの
  const hasPage = (n) => isWorkView(n) || !!n.rothko || !!n.ride;   // 作品ページ（閲覧ウィンドウ）があるもの
  function fitTo(n, ms = 900, forRead = !!readFor, hold = false) {
    const R = n.rect, topM = topMargin(), sideM = 18, botM = forRead && isWorkView(n) ? H - readTop() + 14 : (n.ride || n.game) && sheet.offsetHeight ? sheet.offsetHeight + 14 : isLeaf(n) || hasPage(n) ? Math.min(H * .44, 300) + 16 : 92;
    const s = Math.min((W - sideM * 2) / R.w, (H - topM - botM) / R.h);
    // クリックで選んだとき・作品ページに入るとき（hold）：すでにそれより寄って見ているなら引かない。倍率はそのまま、作品ページでは上端だけ見えるところへ（Togo 12-25）
    const cur = anim ? anim.to : view;
    if (hold && cur.s > s * 1.001 && cur.x >= R.x && cur.x <= R.x + R.w && cur.y >= R.y && cur.y <= R.y + R.h) {
      if (forRead) anim = { from: { ...view }, to: { s: cur.s, x: cur.x, y: Math.max(cur.y, R.y + (H / 2 - topM) / cur.s) }, t0: performance.now(), ms };
      return;
    }
    const cy = R.y + R.h / 2 - ((topM - botM) / 2) / s;
    anim = { from: { ...view }, to: { s, x: R.x + R.w / 2, y: cy }, t0: performance.now(), ms };
    if (!ms) { Object.assign(view, anim.to); anim = null; }
  }
  // ---------- 作品まで分かれたら、その画面のまま下へスクロールして見る ----------
  const read = document.getElementById('read'), rArt = document.getElementById('rArt'), rSpace = document.getElementById('rSpace');
  let readFor = null, readBaseY = 0, pendingScroll = -1;
  // 閲覧ウィンドウで見るもの：作品、作品の写真、NEWS・PROFILE（文字の一覧）、CONTACT
  // 閲覧ウィンドウの上端：画面の半分あたりまで上げ、その上に選んだ作品を残す
  // 上の余白：ヘッダー（今のサイトと同じ高さ 72／62／58px）と現在地の行の下から
  const headerEl = document.querySelector('header');
  function topMargin() { return (headerEl.offsetHeight || 72) + 28; }
  function readTop() { return Math.round(clamp(H * .5, 300, H - 220)); }
  function isWorkView(n) { return !!n.work || !!n.search || (isLeaf(n) && !!n.img && !n.text && !n.sub) || !!n.leafEntrance || (n.depth === 1 && !!n.children && !!n.children[0].text); }
  // リンク先：nogimetogo.com の上では相対パスのまま、プレビューでは今のサイトを開く
  // サイト上では相対パスのまま。確認用プレビュー（Artifact）でだけ今のサイトを開く
  const SITE_BASE = window.TOP_GRID_PREVIEW ? 'https://nogimetogo.com/' : '';
  const abs = (u) => !u ? u : u.startsWith('./') && SITE_BASE ? SITE_BASE + u.slice(2) : u;
  const BOOK_THEME = (slug) => slug.startsWith('roof-') ? 'beige' : ['urban-arrangement', 'urban-arrangement-change', 'urban-wall', 'wall-distance'].includes(slug) ? 'blue-black'
    : slug.startsWith('nogime-') ? 'graphic-charcoal' : slug === 'image-edge-form' ? 'dark-green' : slug === 'window-gaze-knot' ? 'charcoal-brown'
    : slug === 'lingering-undecided-ending' ? 'black-90' : slug === 'photograph-half-phrase' ? 'gray-pink' : 'beige';
  function buildBook(n, images) {
    const wrap = document.createElement('div'); wrap.className = 'photo-book-page book-in-read';
    wrap.innerHTML = `<div class="book-stage">
      <section class="photo-book is-closed" aria-label="写真集">
        <button class="book-cover" type="button" aria-label="表紙を開く"><span class="cover-title"></span><span class="cover-author">Nogime togo</span><span class="cover-image"><img alt=""></span></button>
        <div class="book-spread" aria-live="polite">
          <figure class="book-page book-page--left"><div class="page-photo"><img alt=""></div></figure>
          <figure class="book-page book-page--right"><div class="page-photo"><img alt=""></div></figure>
          <div class="book-spread__full"><img alt=""></div>
          <span class="book-gutter" aria-hidden="true"></span>
        </div>
      </section>
      <nav class="book-controls" aria-label="写真集ページ操作"><button type="button" aria-label="前の見開き">←</button><p><span>表紙</span><span class="control-divider"> / </span><span>0</span></p><button type="button" aria-label="次の見開き">→</button></nav>
      <p class="book-hint">表紙をタップして開く</p></div>`;
    const $ = (q) => wrap.querySelector(q), book = $('.photo-book'), cover = $('.book-cover'), spreadEl = $('.book-spread');
    const [leftImg, rightImg] = wrap.querySelectorAll('.page-photo img'), fullImg = $('.book-spread__full img');
    const [prevB, nextB] = wrap.querySelectorAll('.book-controls button'), [cur, , tot] = wrap.querySelectorAll('.book-controls p span'), hint = $('.book-hint');
    const slug = n.book.slug; book.classList.add(`cover-theme-${BOOK_THEME(slug)}`, `project-${slug}`);
    if (n.book.margin) book.style.setProperty('--book-content-margin', n.book.margin);
    $('.cover-title').replaceChildren(...(n.book.lines || [n.title]).map((t) => Object.assign(document.createElement('span'), { textContent: t })));
    $('.cover-image img').src = n.img;
    const spreads = n.book.spreads && SITE_BASE === '' ? n.book.spreads : Array.from({ length: Math.ceil(images.length / 2) }, (_, i) => ({ left: images[i * 2], right: images[i * 2 + 1] }));
    tot.textContent = spreads.length;
    let sp = -1;
    const setPage = (el, src) => { const pg = el.closest('.book-page'); if (!src) { el.removeAttribute('src'); pg.classList.add('is-blank'); } else { el.src = src; pg.classList.remove('is-blank'); } };
    const render = () => {
      const d = spreads[sp], full = !!(d && d.full), single = !!(d && d.single);
      spreadEl.classList.toggle('is-full-spread', full); spreadEl.classList.toggle('is-single-spread', single);
      spreadEl.classList.toggle('is-single-left', single && d.align === 'left'); spreadEl.classList.toggle('is-single-right', single && d.align === 'right');
      if (full || single) { fullImg.src = d.full || d.single; setPage(leftImg, null); setPage(rightImg, null); }
      else { fullImg.removeAttribute('src'); setPage(leftImg, d && d.left); setPage(rightImg, d && d.right); }
      cur.textContent = sp + 1; prevB.disabled = false; nextB.disabled = sp >= spreads.length - 1;
    };
    const open = () => { if (!book.classList.contains('is-closed')) return; sp = 0; render(); book.classList.add('is-cover-fading'); hint.textContent = '左右をタップしてページをめくる';
      setTimeout(() => book.classList.remove('is-closed', 'is-cover-fading'), 420); };
    const prev = () => { if (sp === 0) { sp = -1; book.classList.add('is-closed'); cur.textContent = '表紙'; prevB.disabled = true; nextB.disabled = false; hint.textContent = '表紙をタップして開く'; return; } if (sp > 0) { sp--; render(); } };
    const next = () => { if (sp < 0) open(); else if (sp < spreads.length - 1) { sp++; render(); } };
    cover.onclick = (e) => { e.stopPropagation(); open(); };
    prevB.onclick = (e) => { e.stopPropagation(); prev(); }; nextB.onclick = (e) => { e.stopPropagation(); next(); };
    spreadEl.onclick = (e) => { e.stopPropagation(); const r = spreadEl.getBoundingClientRect(); if (e.clientX < r.left + r.width / 2) prev(); else next(); };
    prevB.disabled = true;
    if (SITE_BASE !== '' && n.images && n.images.length > images.length) {
      const q = document.createElement('p'); q.className = 'more'; q.textContent = `ほか ${n.images.length - images.length} 枚（サイト上ではこの本に続きます）`; wrap.append(q);
    }
    return wrap;
  }
  // 元サイトの Art Photograph の写真検索と ROTHKOSCOPE（top-grid.html の #site-embeds にある元のままの部品）
  const embedHost = document.getElementById('site-embeds');
  // ROTHKOSCOPE：ラボ（色の帯と色面）は方眼の枠の中に置いて、その場で操作する。合う写真は閲覧ウィンドウに並べる
  const rkFrame = document.getElementById('rkFrame'), rkPanel = document.getElementById('rothkoscope'), rkToggle = document.querySelector('[data-rothkoscope-toggle]');
  const rkResults = document.createElement('div'); rkResults.className = 'rothkoscope rk-results'; embedHost.append(rkResults);
  const rkNode = tree.children.find((c) => c.rothko);
  let rkState = 0;
  function ensureRothko() {
    if (rkState) return; rkState = 1;
    rkFrame.append(rkPanel); rkToggle.click();   // 元の rothkoscope.js で読み込み・起動
    const t = setInterval(() => {
      if (!rkPanel.querySelector('.rothkoscope__swatch')) return;
      clearInterval(t); rkState = 2; setTimeout(rkCapFit, 50);
      rkResults.append(rkPanel.querySelector('.rothkoscope__count'), rkPanel.querySelector('.rothkoscope__photos'));
      rkPanel.querySelector('canvas').click();   // 最初の色面はランダム（色面を押したときと同じ）
      // ボタンは Gradient だけ。Chart の場所に「使い方」（Togo 12-20）
      const views = rkPanel.querySelector('.rothkoscope__views'), help = document.createElement('button'), note = document.createElement('div');
      help.type = 'button'; help.className = 'rk-help-btn'; help.textContent = '使い方'; help.setAttribute('aria-expanded', 'false'); views.append(help);
      note.className = 'rk-help'; note.hidden = true;
      note.innerHTML = '<p>・画をクリックすると自動で色構成が変わります</p><p>・その色に近いphotographが選ばれてギャラリーに並びます</p>';
      rkPanel.append(note);
      const toggleHelp = (o) => { note.hidden = !o; help.setAttribute('aria-pressed', String(o)); help.setAttribute('aria-expanded', String(o)); };
      help.addEventListener('click', (e) => { e.stopPropagation(); toggleHelp(note.hidden); });
      note.addEventListener('click', (e) => { e.stopPropagation(); toggleHelp(false); });
      // どこを触っても閉じる（スマホで閉じないことがあった。Togo 12-22）。閉じる × も付ける
      const x = document.createElement('span'); x.className = 'rk-help-x'; x.textContent = '×'; x.setAttribute('aria-hidden', 'true'); note.prepend(x);
      document.addEventListener('pointerdown', (e) => { if (!note.hidden && !help.contains(e.target)) { e.target.closest('.rk-help') && e.preventDefault(); toggleHelp(false); } }, true);
      rkHelpClose = () => { if (!note.hidden) toggleHelp(false); };
    }, 200);
  }
  // Ride × Wind：枠の中に直近の ride の風マップ（地図と再生）、作品ページにその ride の分析ページ。日付は ride-wind の一覧の先頭
  const RW = 'https://nogimetogo.github.io/ride-wind/', RW_W = 900, RW_MIN = 900;   // 余白の比率の基準と、風マップの最小の組み幅
  const gameNode = tree.children.find((c) => c.game);   // REGNOTAXIS：寄ると帯の下にゲームの地図が「折り目」で現れる
  const rwNode = tree.children.find((c) => c.ride), rwFrame = document.getElementById('rwFrame');
  let rwDate = '2026-12-19', rwReady = false; let rwW0 = 0;
  fetch(RW, { cache: 'no-cache' }).then((r) => r.text()).then((t) => { const m = t.match(/href="(\d{4}-\d{2}-\d{2})\/"/); if (m) rwDate = m[1]; }).catch(() => {}).finally(() => { rwReady = true; });
  // 分析ページは HTML を読み込んで同じオリジンの iframe（srcdoc）に入れ、中身の高さに合わせる。スクロールは閲覧ウィンドウ一本（ほかの作品ページと同じ）
  function rwPage(url) {
    const f = document.createElement('iframe'); f.className = 'rw-page'; f.title = `Ride × Wind ${rwDate}`; f.setAttribute('scrolling', 'no');
    fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw 0; return r.text(); }).then((html) => {
      f.srcdoc = html.replace(/<head([^>]*)>/i, `<head$1><base href="${url}" target="_blank">`);
      f.addEventListener('load', () => {
        const d = f.contentDocument; if (!d) return;
        d.documentElement.style.overflow = 'hidden';
        let last = 0;
        const fit = () => { const h = Math.ceil(Math.max(d.body.scrollHeight, d.body.offsetHeight)); if (Math.abs(h - last) > 2) { last = h; f.style.height = h + 'px'; } };
        fit(); new ResizeObserver(fit).observe(d.body); setTimeout(fit, 800); setTimeout(fit, 2500);
      }, { once: true });
    }).catch(() => { f.removeAttribute('scrolling'); f.classList.add('is-own-scroll'); f.src = url; });   // 読めないときは今までどおり
    return f;
  }
  // 分析ページへは、枠の名前の帯の右端のボタンから入る（自動では入らない。Togo 12-21）
  const rwGo = document.createElement('button'); rwGo.type = 'button'; rwGo.className = 'rw-go'; rwGo.textContent = 'Ride report →';
  rwGo.addEventListener('click', (e) => { e.stopPropagation(); if (readFor || !rwNode) return; if (focus !== rwNode) go(rwNode, true); enterRead(rwNode); });
  if (rwFrame) rwFrame.after(rwGo);
  function placeRideGo(on) {
    const R = rwNode.rect, band = U / 4, bh = band * view.s;
    if (!on || bh < 22 || readFor) { rwGo.style.display = 'none'; return; }
    const sc = clamp(bh / 45, .7, 1.25);
    rwGo.style.display = 'block'; rwGo.style.opacity = ease(rwNode.ovT);
    rwGo.style.transform = `translate(${sx(R.x + R.w) - 12 - rwGo.offsetWidth}px, ${sy(R.y) + bh / 2 - rwGo.offsetHeight / 2}px) scale(${sc})`;
  }
  function placeRide() {
    if (!rwNode || !rwFrame) return;
    const R = rwNode.rect, band = U / 4, pw = R.w * view.s, X = sx(R.x), Y = sy(R.y + band), ph = (R.h - band) * view.s;
    const on = rwNode.ovT > 0 && pw > 120 && X < W && Y < H && X + pw > 0 && Y + ph > 0;   // 寄ると「折り目」で現れる
    rwFrame.style.display = 'block'; rwFrame.style.visibility = on ? 'visible' : 'hidden';   // 隠すときも大きさは残す（地図が大きさ0で始まらないように）
    placeRideGo(on);
    if (!on) return;
    if (!rwFrame.firstChild && rwReady) {
      const f = document.createElement('iframe'); f.title = `Ride × Wind ${rwDate}`; f.src = `${RW}${rwDate}/wind_map.html`; rwFrame.append(f); rwW0 = 0;
      // 読み込み後に一度だけ大きさを1px動かして、地図に大きさを測り直させる（実機で地図が灰色のままになる対策）
      f.addEventListener('load', () => { setTimeout(() => { rwFrame.style.paddingRight = '1px'; setTimeout(() => { rwFrame.style.paddingRight = ''; }, 300); }, 600); }, { once: true });
    }
    // 風マップは画面上の実寸で組む（縮小表示だと実機の Chrome で地図と風の線が描かれないため）。ズーム中だけ一時的に拡大縮小し、止まったら実寸に組み直す
    const want = Math.max(pw, RW_MIN);   // 風マップは 900px 以上の組み幅で（狭いと地図が小さくなる）。画面でそれより大きく見るときは実寸で組む
    if (!rwW0 || (Math.abs(want - rwW0) > rwW0 * .02 && !anim && performance.now() - lastInput > 350)) {
      rwW0 = want; const m = Math.round(want * 28 / RW_W), f = rwFrame.firstChild;
      if (f) { f.style.margin = m + 'px'; f.style.width = `calc(100% - ${2 * m}px)`; f.style.height = `calc(100% - ${2 * m}px)`; }
    }
    const dh = rwW0 * (R.h - band) / R.w;
    rwFrame.style.width = rwW0 + 'px'; rwFrame.style.height = dh + 'px';
    rwFrame.style.transform = `translate(${X}px, ${Y}px) scale(${pw / rwW0})`;
    rwFrame.style.pointerEvents = focus === rwNode && !moveDrag ? 'auto' : 'none';   // 枠に入ったときだけ地図と再生を操作できる
    const p = ease(rwNode.ovT);
    rwFrame.style.clipPath = p < 1 ? `inset(0 ${(1 - p) * 100}% 0 0)` : '';
    rwFrame.style.filter = p < 1 ? `brightness(${1 - .22 * (1 - p)})` : '';
  }
  let rkHelpClose = () => {};
  const RK_W = 720;   // 枠の組み幅（px）。左半分（360px）にラボ、右半分に選ばれた写真（Togo 12-20 16:23）。枠の大きさに合わせて拡大縮小する
  function placeRothko() {
    if (!rkNode) return;
    const R = rkNode.rect, band = U / 4, pw = R.w * view.s, X = sx(R.x), Y = sy(R.y + band), ph = (R.h - band) * view.s;
    const on = rkNode.ovT > 0 && pw > 120 && X < W && Y < H && X + pw > 0 && Y + ph > 0;   // 最初の画面では出さない。寄ると「折り目」で現れる
    if (on) ensureRothko();
    if (rkState && rkPanel.hidden) rkPanel.hidden = false;
    rkFrame.style.display = on ? 'block' : 'none';
    if (!on) return;
    const dh = RK_W * (R.h - band) / R.w;
    rkFrame.style.width = RK_W + 'px'; rkFrame.style.height = dh + 'px'; rkFrame.style.setProperty('--dh', dh + 'px');
    rkFrame.style.transform = `translate(${X}px, ${Y}px) scale(${pw / RK_W})`;
    rkFrame.style.pointerEvents = focus === rkNode && !moveDrag ? 'auto' : 'none';   // 枠に入ったときだけ操作できる（それまでは方眼の移動・拡大）
    rkFrame.classList.toggle('is-live', focus === rkNode);
    if (focus !== rkNode) rkHelpClose();
    const p = ease(rkNode.ovT);
    rkFrame.style.clipPath = p < 1 ? `inset(0 ${(1 - p) * 100}% 0 0)` : '';
    rkFrame.style.filter = p < 1 ? `brightness(${1 - .22 * (1 - p)})` : '';
  }
  // ROTHKOSCOPE の作品ページ：元サイト（art-press.html?slug=rothkoscope）と同じく、1作目に生成した色面、題名は番号と名前
  // 枠の中の名前は元サイトどおり1行。枠の右端に収まらないときだけ、文字ごと少し縮める（切らない）
  function rkCapFit() {
    const cap = rkFrame.querySelector('.rothkoscope__caption'); if (!cap || !rkFrame.offsetWidth) return;
    const fr = rkPanel.getBoundingClientRect(), sc = rkFrame.getBoundingClientRect().width / rkFrame.offsetWidth || 1;
    cap.style.transform = ''; const cr = cap.getBoundingClientRect();
    const k = Math.min(1, (fr.right - cr.left - 8 * sc) / (cap.scrollWidth * sc));
    cap.style.transformOrigin = '0 50%'; cap.style.transform = k < 1 ? `scale(${Math.max(.5, k)})` : '';
  }
  function rkSync() {
    rkCapFit();
    if (!readFor || !readFor.rothko || rkState < 2) return;
    const cap = rkPanel.querySelector('.rothkoscope__caption'), num = cap && cap.querySelector('.rothkoscope__number').textContent.trim(), name = cap && cap.querySelector('.rothkoscope__title').textContent.trim();
    const h = rArt.querySelector('.project-title');
    if (h && name && h.dataset.t !== num + name) {
      h.dataset.t = num + name;
      const a = Object.assign(document.createElement('span'), { className: 'rk-num', textContent: num }), b = Object.assign(document.createElement('span'), { className: 'rk-name', textContent: name });
      h.replaceChildren(a, b); h.setAttribute('aria-label', `${num} ${name}`);
    }
    rkGalleryFill(readFor);
  }
  // 選ばれた写真（rothkoscope465.js が下の結果に並べたもの）
  function rkPicks() {
    const grid = rkResults.querySelector('.rothkoscope__results'); if (!grid) return [];
    return [...grid.querySelectorAll('.card:not(.rk-art):not(.is-leaving)')].map((c) => {
      const img = c.querySelector('img'), m = /^(.*) (\d+)$/.exec(c.getAttribute('aria-label') || '');
      return { img: img ? img.src : '', mat: true, cap: m ? `${m[1]} · ${m[2].padStart(3, '0')}` : '', href: c.href, dots: [...c.querySelectorAll('.rothkoscope__dots i')].map((d) => d.style.background) };
    }).filter((p) => p.img);
  }
  // 枠の右半分：選ばれた写真を小さなブックマットで、入るだけ並べる（Togo 12-20 16:23）
  let rkSideKey = '';
  function rkSideFill() {
    if (rkState < 2) return;
    let side = rkFrame.querySelector('.rk-side');
    if (!side) { side = document.createElement('div'); side.className = 'rk-side'; rkFrame.append(side); }
    const picks = rkPicks(), cols = 4, w = RK_W / 2 - 28, tile = w / cols, rows = Math.max(1, Math.floor((rkFrame.offsetHeight - 28) / (tile * 1.08)));
    const shown = picks.slice(0, cols * rows), key = shown.map((p) => p.img).join('|');
    if (key === rkSideKey) return; rkSideKey = key;
    side.style.setProperty('--tile', tile + 'px');
    side.replaceChildren(...shown.map((p, i) => {
      const t = document.createElement('span'); t.className = 'rk-tile'; t.style.animationDelay = `${Math.min(i, 24) * 35}ms`;
      const win = document.createElement('span'); win.className = 'rk-tile__win';
      const img = document.createElement('img'); img.src = p.img; img.alt = p.cap; img.decoding = 'async';
      win.append(img); t.append(win);
      if (p.dots && p.dots.length) {   // 元サイトと同じ色チップ（写真の色5つ）
        const dots = document.createElement('span'); dots.className = 'rothkoscope__dots'; dots.setAttribute('aria-hidden', 'true');
        p.dots.forEach((bg) => { const d = document.createElement('i'); d.style.background = bg; dots.append(d); }); t.append(dots);
      }
      t.addEventListener('click', (e) => {   // 写真をクリックすると作品ページ（ギャラリー）へ。その写真の位置から見せる（1枚目は生成した抽象画）
        e.stopPropagation(); if (readFor) return;
        if (focus !== rkNode) go(rkNode, true);
        enterRead(rkNode);
        let k = 0; const want = i + 1, seek = () => {
          const f = rArt.querySelector(`figure[data-i="${want}"]`);
          if (!f) { if (++k < 20) setTimeout(seek, 100); return; }
          let y = 0; for (let el = f; el && el !== read; el = el.offsetParent) y += el.offsetTop;
          read.scrollTop = Math.max(0, y - readTop() - 24);
        };
        setTimeout(seek, 150);
      });
      return t;
    }));
  }
  // 作品ページ：Art Photograph と同じギャラリー（黒い壁・大きなブックマット2列）。1枚目は生成した抽象画、2枚目から選ばれた写真
  let rkGalKey = '';
  function rkGalleryFill(n) {
    if (!n || !n.rothko || readFor !== n) return;
    const cap = rkPanel.querySelector('.rothkoscope__caption');
    const t = (q) => (cap && cap.querySelector(q) ? cap.querySelector(q).textContent.trim() : '');
    const picks = rkPicks(), canvas = rkPanel.querySelector('canvas');
    const key = t('.rothkoscope__number') + picks.map((p) => p.img).join('|');
    const sm = rArt.querySelector('.rk-summary'); if (sm) sm.textContent = `検索結果 ${picks.length} 枚`;
    if (key === rkGalKey && rArt.querySelector('.project-images')) return; rkGalKey = key;
    let art = '';
    try { art = canvas.toDataURL('image/jpeg', .9); } catch (e) { /* 描けないときは写真だけ */ }
    const pics = [...(art ? [{ img: art, mat: true, cap: [t('.rothkoscope__number'), t('.rothkoscope__title'), t('.rothkoscope__title-en')].filter(Boolean).join('　') }] : []), ...picks];
    let box = rArt.querySelector('.project-images'); if (!box) { box = document.createElement('div'); box.className = 'project-images'; const copy = rArt.querySelector('.read-copy'); copy ? rArt.insertBefore(box, copy) : rArt.append(box); }
    box.replaceChildren(); buildFigs(box, n, pics);
  }
  const rkObs = new MutationObserver(() => { clearTimeout(rkObs.t); rkObs.t = setTimeout(() => { rkSync(); rkSideFill(); }, 120); clearTimeout(rkObs.t2); rkObs.t2 = setTimeout(() => { rkSync(); rkSideFill(); }, 2300); });   // 色面が広がり終わるのを待ってもう一度
  rkObs.observe(rkFrame, { subtree: true, childList: true, characterData: true }); rkObs.observe(rkResults, { childList: true, subtree: true });
  // Art Photograph：元サイトのタグボタン検索（#photo-search をそのまま）を枠の中に置く。結果の写真は作品ページにも並べる（写し）
  const apFrame = document.getElementById('apFrame'), apPanel = document.getElementById('photo-search'), apToggle = document.querySelector('[data-photo-search-toggle]');
  const apNode = tree.children.find((c) => c.search);
  const apResults = document.createElement('div'); apResults.className = 'photo-search ap-results'; embedHost.append(apResults);
  let apState = 0, apOn = false, apDW = 0, apSc = 0;
  let AP_CELL = 94.5;   // 枠の中のサムネイル1つ分。枠の高さにちょうど3段入る大きさ（apFit で決め、CSS の --ap-cell に渡す。Togo 12-21）
  function ensureSearch() {
    if (apState) return; apState = 1;
    apFrame.append(apPanel); apToggle.click();   // 元の works-photo-search.js / photo-explore.js で読み込み・表示
    apTagsWait();
  }
  // 枠の中のタグ：写真表現（visualMethods）の欄は出さない。テーマの velo は場所タグの先頭へ。場所タグは閉じているとき5つ
  const PLACE_LIMIT = 5;
  function apTagsWait() {
    const fg = apPanel.querySelector('#filter-groups');
    if (!fg || !fg.querySelector('.filter-chip[data-field="place"]')) { setTimeout(apTagsWait, 150); return; }
    const groupOf = (f) => { const b = fg.querySelector(`.filter-chip[data-field="${f}"]`); return b && b.closest('.filter-group'); };
    const vm = groupOf('visualMethods'); if (vm) vm.remove();
    const place = groupOf('place'), placeBtns = place.querySelector('.filter-buttons'), theme = groupOf('theme');
    if (theme && theme !== place) {
      const chips = [...theme.querySelectorAll('.filter-chip')];
      chips.sort((a, b) => (b.dataset.value === 'velo') - (a.dataset.value === 'velo')).reverse().forEach((c) => placeBtns.prepend(c));
      theme.remove();
    }
    const fix = () => {
      const tg = place.querySelector('.filter-toggle'); if (!tg) return;
      const open = tg.getAttribute('aria-expanded') === 'true';
      let n = 0; const chips = [...place.querySelectorAll('.filter-chip')];
      chips.forEach((c) => {
        const sel = c.getAttribute('aria-pressed') === 'true', hide = !open && !sel && n >= PLACE_LIMIT;
        if (!hide && !sel) n++;
        if (c.hidden !== hide) c.hidden = hide;
      });
      const th = chips.length <= PLACE_LIMIT; if (tg.hidden !== th) tg.hidden = th;
      apFitKey = '';
    };
    new MutationObserver(fix).observe(place, { subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-pressed', 'aria-expanded'] });
    fix();
  }
  // 枠の中では、下で見切れる写真は出さない（入りきる段まで。残りは作品ページで見る）
  let apFitKey = '';
  function apFit() {
    const lim = apFrame.clientHeight - 16;
    const cs = [...apPanel.querySelectorAll('#results .card')];
    cs.forEach((c) => c.classList.remove('is-cut'));   // 一度すべて出してから測る（隠したものは高さ0になるため）
    // 写真の段は枚数の行のすぐ下から（方眼の線にはそろえず、余白を詰めて段を多く。Togo 12-21）
    const res = apPanel.querySelector('#results');
    if (res) {
      res.style.marginTop = '6px';
      let top = 0; for (let e = res; e && e !== apFrame; e = e.offsetParent) top += e.offsetTop;
      const cell = clamp(Math.floor((lim - top) / 3), 70, 189);   // 段は3段（細かく分けすぎない）
      if (Math.abs(cell - AP_CELL) > .5) { AP_CELL = cell; apFrame.style.setProperty('--ap-cell', cell + 'px'); apColsDone = false; }
    }
    const cut = cs.map((c) => c.offsetTop + c.offsetHeight > lim);
    cs.forEach((c, i) => { if (cut[i]) c.classList.add('is-cut'); });
  }
  const apSync = () => {
    const cnt = apPanel.querySelector('#match-count'), res = apPanel.querySelector('#results'); if (!res) return;
    const a = cnt.cloneNode(true), b = res.cloneNode(true);
    [a, b, ...a.querySelectorAll('[id]'), ...b.querySelectorAll('[id]')].forEach((el) => el.removeAttribute('id'));
    b.querySelectorAll('.is-cut').forEach((el) => el.classList.remove('is-cut'));
    apResults.replaceChildren(a, b);
  };
  const apObs = new MutationObserver(() => { clearTimeout(apObs.t); apObs.t = setTimeout(() => { apFitKey = ''; apColsDone = false; if (readFor && readFor.search) apGalleryFill(readFor); }, 150); });
  apObs.observe(apPanel, { subtree: true, childList: true, characterData: true });
  apPanel.addEventListener('load', () => { apFitKey = ''; }, true);   // 写真が読み込まれて高さが変わったら合わせ直す
  function placeSearch() {
    if (!apNode) return;
    const R = apNode.rect, band = U / 4, pw = R.w * view.s, X = sx(R.x), Y = sy(R.y + band), ph = (R.h - band) * view.s;
    apOn = apNode.ovT > 0 && pw > 200 && X < W && Y < H && X + pw > 0 && Y + ph > 0;   // 最初の画面では出さない。寄ると「折り目」で現れる
    if (apOn) ensureSearch();
    if (apState && apPanel.hidden) apPanel.hidden = false;   // ROTHKOSCOPE を開くと元のスクリプトが検索を隠すので、枠の中ではいつも出しておく
    apFrame.style.display = apOn ? 'block' : 'none';
    if (!apOn) return;
    // 中の文字が読める大きさで組む：止まっているときに、組み幅を画面上の枠の幅に合わせ直す
    // サムネイルの大きさは一定：枠の中は世界の1単位＝2.1px で組む（表紙の半マス 90 ≒ 190px）。枠を広げると並ぶ数が増える
    apDW = R.w * 2.1;
    // 枠を広げる「く」の字は辺の中央に描くので、その辺だけ 40px あけておく
    const sc = apSc = pw / apDW, gr = growTarget(apNode), dir = gr ? gr.dir : -1, gap = 40;
    const dw = apDW - (dir === 0 || dir === 2 ? gap / sc : 0), dh = apDW * (R.h - band) / R.w - (dir === 1 ? gap / sc : 0);
    apFrame.style.width = dw + 'px'; apFrame.style.height = dh + 'px';
    const key = Math.round(dw) + 'x' + Math.round(dh) + ':' + apPanel.querySelectorAll('#results .card').length;
    if (key !== apFitKey) { apFitKey = key; requestAnimationFrame(apFit); }
    apFrame.style.transform = `translate(${X + (dir === 2 ? gap : 0)}px, ${Y}px) scale(${sc})`;
    apFrame.style.pointerEvents = focus === apNode && !moveDrag ? 'auto' : 'none';   // 写真は枠に入ったときだけ押せる
    apFrame.classList.toggle('chips-live', apNode.ovT >= 1 && pw > 420 && !moveDrag && !frameDrag);   // タグボタンは寄った段階から押せる
    apCrease();
  }
  // 「折り目」：屏風をひらくように、写真が一列ずつ折り目から起きあがる（方眼の作品と同じ動き）
  let apCols = 0, apColsDone = false, apResTop = 0;
  function apCrease() {
    const t = apNode.ovT, cs = [...apPanel.querySelectorAll('#results .card')], tags = apPanel.querySelectorAll('#filters, #match-count, .photo-search__status');
    if (t >= 1 && apColsDone) return;
    const res = apPanel.querySelector('#results'); apResTop = res ? res.offsetTop : 0;
    cs.forEach((c) => { if (c.dataset.col === undefined || t < .02) c.dataset.col = Math.round(c.offsetLeft / AP_CELL); });
    apCols = cs.reduce((m, c) => Math.max(m, +c.dataset.col + 1), 0);
    const C = apCols || 1;
    cs.forEach((c) => {
      const u = ease(clamp(t * (C * .7 + 1) - c.dataset.col * .7));
      c.style.clipPath = u < 1 ? `inset(0 ${(1 - u) * 100}% 0 0)` : ''; c.style.filter = u < 1 ? `brightness(${1 - .22 * (1 - u)})` : '';
    });
    tags.forEach((el) => { el.style.opacity = clamp(t * 3); });
    apColsDone = t >= 1;
  }
  function drawOvFolds() {
    if (apNode && apOn && apNode.ovT < 1 && apCols) {   // 起きあがる写真の折り目の線
      const R = apNode.rect, band = U / 4, t = apNode.ovT, C = apCols, y0 = R.y + band + apResTop / 2.1;
      for (let i = 0; i < C; i++) {
        const u = ease(clamp(t * (C * .7 + 1) - i * .7)); if (u <= 0 || u >= 1) continue;
        const x = R.x + (i + u) * AP_CELL / 2.1; if (x > R.x + R.w) continue;
        wline(x, y0, x, R.y + R.h, .85, 1.1);
      }
    }
    [rkNode, rwNode, gameNode].forEach((n) => {
      if (!n || !(n.ovT > 0 && n.ovT < 1)) return;
      const R = n.rect, x = R.x + R.w * ease(n.ovT);
      wline(x, R.y + U / 4, x, R.y + R.h, .85, 1.1);
    });
  }
  // AP 枠と ROTHKOSCOPE 枠：寄って画面の中心に来たら現れる（ほかの枠が分割されるのと同じ条件）。枠に入っているあいだは出したまま
  function frameWanted(n, homeS) {
    if (isAncestor(n, focus) || readFor === n) return true;
    if (view.s <= homeS * 1.12) return false;
    const R = n.rect, X0 = sx(R.x), X1 = sx(R.x + R.w), Y0 = sy(R.y), Y1 = sy(R.y + R.h);
    return X1 > 0 && X0 < W && Y1 > 0 && Y0 < H;   // 寄ると、見えている枠はほかと同時に現れる
  }
  // AP 枠で、画面の中心にある写真（作品ページはその写真から見せる）
  function apCenterIdx() {
    const cs = [...apPanel.querySelectorAll('#results .card:not(.is-cut)')]; let best = -1, bd = 1e9;
    cs.forEach((c, i) => { const r = c.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - W / 2, r.top + r.height / 2 - H / 2); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  let apStartIdx = -1;
  // タグボタンの上でのホイールは方眼の拡大縮小へ
  apFrame.addEventListener('wheel', (e) => { if (focus === apNode) return; e.preventDefault(); cv.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });
  // 枠からギャラリー（作品ページ）へ：件数のボタンを押すと最初から、写真を押すとその写真の位置から（自動では入らない。Togo 12-21）
  function apOpenGallery(k) {
    if (readFor) return;
    if (focus !== apNode) go(apNode, true);
    apStartIdx = k; enterRead(apNode);
  }
  apFrame.addEventListener('click', (e) => {
    const link = e.target.closest('#view-gallery'), card = !link && e.target.closest('#results .card');
    if (!link && !card) return;
    e.preventDefault(); e.stopPropagation();
    if (link && link.getAttribute('aria-disabled') === 'true') return;
    apOpenGallery(card ? [...apPanel.querySelectorAll('#results .card')].indexOf(card) : -1);
  }, true);
  (function apGoLabel() {   // 「1212 Photographs →」を「1212 Photographs  ギャラリーで見る →」のボタンに
    const link = apPanel.querySelector('#view-gallery'); if (!link) return;
    if (link.querySelector('.ap-go')) return;
    const t = document.createElement('span'); t.className = 'ap-go'; t.textContent = 'ギャラリーで見る';
    link.insertBefore(t, link.querySelector('.count-link-arrow'));
  })();
  const embeds = {
    search: { panel: apResults, toggle: null },
    rothko: { panel: rkResults, toggle: null },
  };
  // 作品の写真をクリックすると大きく見る（art-press.html の image-lightbox と同じ）
  const lightbox = document.getElementById('lightbox'), lightboxContent = lightbox.firstElementChild;
  const openLightbox = (img) => {
    const mat = img.closest('.bookmat'), el = mat ? mat.cloneNode(true) : img.cloneNode();
    if (!mat) el.className = 'image-lightbox__image';
    lightboxContent.replaceChildren(el); lightbox.classList.add('is-open'); lightbox.setAttribute('aria-hidden', 'false');
  };
  lightbox.addEventListener('click', (e) => { e.stopPropagation(); lightbox.classList.remove('is-open'); lightbox.setAttribute('aria-hidden', 'true'); lightboxContent.replaceChildren(); });
  let readOutTimer = 0;
  // 作品ページの写真（ブックマットは art-press.html と同じ組み方）。キャプションがあれば下に（タグ検索のギャラリー）
  function buildFigs(box, n, pics) {
    pics.forEach((k, i) => {
        const fig = document.createElement('figure'); fig.dataset.i = i;
        const img = document.createElement('img'); img.src = k.img; img.alt = `${n.title} ${i + 1}`; img.decoding = 'async'; if (i > 1) img.loading = 'lazy';
        if (n.mat || k.mat) {   // 元のブックマットの組み方（art-press.html の sizeBookmat と同じ計算）
          fig.className = 'bookmat-work';
          const mat = document.createElement('div'); mat.className = 'bookmat'; const win = document.createElement('div'); win.className = 'bookmat__window';
          const size = () => { const w = img.naturalWidth, hh = img.naturalHeight; if (!w || !hh) return; const ratio = w / hh, pm = hh > w; mat.classList.toggle('is-portrait', pm);
            const mw = pm ? 254 : 305, mh = pm ? 305 : 254, amw = pm ? 194 : 245, amh = pm ? 245 : 194, aw = Math.min(amw, amh * ratio), ah = aw / ratio;
            win.style.width = `${aw / mw * 100}%`; win.style.height = `${ah / mh * 100}%`; win.style.aspectRatio = `${w} / ${hh}`; };
          if (img.complete && img.naturalWidth) size(); else img.addEventListener('load', size, { once: true });
          win.append(img); mat.append(win); fig.append(mat);
          img.classList.add('is-zoomable'); img.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(img); });
        } else fig.append(img);
        img.addEventListener('error', () => fig.remove(), { once: true });
        if (k.cap) fig.append(Object.assign(document.createElement('figcaption'), { textContent: k.cap }));
        box.append(fig);
    });
  }
  // Art Photograph：枠の中のタグで選んだ写真を、元サイトのタグ検索ギャラリー（art-press.html?slug=tag-search）と同じ形で
  const TAG_FIELDS = ['series', 'group', 'year', 'theme', 'place', 'photographConcept', 'subjects', 'visualMethods', 'colorMode'];
  function apGallery() {
    const link = apPanel.querySelector('#view-gallery'), all = window.nogimePhotoTagsSite || [];
    const q = link ? new URL(link.href, location.href).searchParams : new URLSearchParams();
    const tv = (ph, f) => {
      if (f === 'year') { const d = /^\d{4}-\d{2}-\d{2}$/.test(ph.captureDate || '') ? ph.captureDate : ph.date; return d ? [d.slice(0, 4), d.slice(0, 7).replace('-', '/')] : []; }
      if (f === 'series') return [['Street', 'Urban', 'Street / Urban', 'Velo'].includes(ph.series) ? 'Art Photograph' : ph.series];
      const v = ph[f]; return Array.isArray(v) ? v : v ? [v] : [];
    };
    const tq = TAG_FIELDS.flatMap((f) => q.getAll(f).filter(Boolean).map((v) => [f, v]));
    const m = all.filter((ph) => TAG_FIELDS.every((f) => { const vs = tq.filter((x) => x[0] === f).map((x) => x[1]); return !vs.length || vs.some((v) => tv(ph, f).includes(v)); }))
      .sort((a, b) => (a.captureDate || '9999-12-31').localeCompare(b.captureDate || '9999-12-31') || a.group.localeCompare(b.group, 'ja') || a.position - b.position);
    return { title: tq.length ? tq.map((x) => x[1]).join(' / ') : 'タグで選んだ写真', pics: m.map((ph) => ({ img: ph.siteImage, mat: true, cap: `${ph.group} · ${String(ph.position).padStart(3, '0')}` })) };
  }
  function apGalleryFill(n) {
    const d = apGallery(), h = rArt.querySelector('.project-title'), sm = rArt.querySelector('.ap-summary');
    if (h) h.textContent = d.title; if (sm) sm.textContent = `検索結果 ${d.pics.length} 枚`;
    let box = rArt.querySelector('.project-images'); if (!box) { box = document.createElement('div'); box.className = 'project-images'; rArt.append(box); }
    box.replaceChildren(); buildFigs(box, n, d.pics);
  }
  const profileTpl = document.querySelector('#site-embeds #profile');
  const outLink = (text, href, className) => Object.assign(document.createElement('a'), { textContent: text, href, className, target: '_blank', rel: 'noopener' });
  // REGNOTAXIS：紹介と「遊ぶ」ボタン。本体は games/regnotaxis/ の独立したページ（サイトの上に重ねず、画面いっぱいで遊ぶ）
  const playLink = (n) => {
    const a = Object.assign(document.createElement('a'), { className: 'game-play', href: n.game, textContent: '遊ぶ →' });
    a.addEventListener('click', (e) => { e.stopPropagation(); if (window.TOP_GRID_PREVIEW) { e.preventDefault(); window.openGamePreview(n.game); } });
    return a;
  };
  function gameHead(n, meta, h, head) {
    const el = (tag, className, textContent) => Object.assign(document.createElement(tag), { className, textContent });
    meta.firstChild.textContent = 'nogimetogo presents';
    h.after(el('p', 'game-kana', 'レグノタクシス'));
    const t = el('p', 'game-tag', '王を置く。国を育てる。'); t.append(Object.assign(el('span', '', 'Place a King. Grow a Kingdom.'), { lang: 'en' }));
    head.querySelector('.game-kana').after(t);
    head.append(playLink(n), el('p', 'game-note', '無料。登録なしで、パソコンとスマホのブラウザで遊べます。続きはこのブラウザに保存されます。'));
    if (n.download) {   // PC 用のダウンロード版（zip）
      const p = el('p', 'game-dl', ''), d = Object.assign(document.createElement('a'), { href: n.download, textContent: 'PC にダウンロードして遊ぶ ↓' });
      d.setAttribute('download', 'REGNOTAXIS-PC.zip');
      p.append(d, el('span', '', 'zip、約4MB。Windows の Edge と Chrome 向け。')); head.append(p);
    }
  }
  function gameBody(n) {   // 遊び方 → ゲームの画面 → 7つの秩序 → イメージ画像 → 名前の由来
    const d = document.createElement('div'), dir = './assets/games/regnotaxis/';
    const block = (title) => {
      const h = Object.assign(document.createElement('h3'), { className: 'game-h', textContent: title }), box = document.createElement('div');
      box.className = 'project-images game-images'; d.append(h, box); return box;
    };
    const fig = (box, im, cap, phone) => {
      const f = document.createElement('figure'), p = document.createElement('picture');
      if (phone) p.append(Object.assign(document.createElement('source'), { media: '(max-width: 700px)', srcset: phone }));
      p.append(im); f.append(p); if (cap) f.append(Object.assign(document.createElement('figcaption'), { textContent: cap })); box.append(f);
    };
    const how = document.createElement('div'); how.className = 'game-about project-summary';
    how.innerHTML = '<p>町は、選んだ秩序の形で自分で育ち、広がります。税率や徴兵率を決め、王、王族、王子の軍に攻めと守りを任せて、敵の国の城をすべて落とすと征服です。</p>';
    d.append(how);
    const shots = block('ゲームの画面');
    n.pics.forEach(([f, cap]) => fig(shots, Object.assign(new Image(), { loading: 'lazy', alt: `REGNOTAXIS のゲームの画面：${cap}`, src: `${dir}${f}.jpg` }), cap));
    const orders = block('7つの秩序');
    fig(orders, Object.assign(new Image(), { loading: 'lazy', alt: 'REGNOTAXIS の秩序を選ぶ画面', src: `${dir}10-orders.jpg` }));
    const dl = document.createElement('dl'); dl.className = 'game-orders';
    n.orders.forEach(([name, kana, text]) => {
      const t = Object.assign(document.createElement('dt'), { textContent: name }); t.append(Object.assign(document.createElement('span'), { textContent: kana }));
      dl.append(t, Object.assign(document.createElement('dd'), { textContent: text }));
    });
    d.append(dl);
    const art = block('イメージ画像');
    n.art.forEach(([f, cap, phone]) => fig(art, Object.assign(new Image(), { loading: 'lazy', alt: `REGNOTAXIS のイメージ画像：${cap}`, src: `${dir}${f}.jpg` }), cap, phone && `${dir}${phone}.jpg`));
    const w = document.createElement('div'); w.className = 'game-origin project-summary';
    w.innerHTML = '<h3>名前の由来</h3><p>Regnum（王国）＋ Taxis（配置・秩序）。</p>';
    d.append(w); return d;
  }
  function rkLinks() {   // RO-SCOPE の作品ページ：リポジトリ（公開後）と寄付ページへのリンク
    const p = Object.assign(document.createElement('p'), { className: 'out-links' }), l = window.SITE_LINKS;
    if (l.roScope) p.append(outLink('RO-SCOPE on GitHub →', l.roScope, ''));
    p.append(outLink('RO-SCOPE を支援する →', l.support, ''));
    return p;
  }
  function enterRead(n) {
    clearTimeout(readOutTimer);
    if (focus === n && !readFor) fitTo(n, 500, true, true);   // 説明カードから入るとき：引かずに、選んだものの上端を見せたまま開く
    readFor = n; readBaseY = anim ? anim.to.y : view.y;   // 寄る動きと同時に開く：着いた位置を基準に
    // 作品ページの中身をそのままここに続ける。サイト上では作品の全写真、プレビューでは手元にある数枚
    const onSite = SITE_BASE === '' && n.images && n.images.length;
    let pics = onSite ? n.images.map((img, i) => ({ img, mat: n.mat, cap: (n.caps || [])[i] || '' })) : n.children && !n.children[0].text ? n.children : n.children ? n.children : [n, ...(n.pics || []).map((img) => ({ img, mat: n.mat }))];
    parkEmbeds();
    rArt.innerHTML = '';
    // Art Photograph の作品ページは、元サイトのギャラリー（art-press.html）と同じ黒い壁
    const cat = n.depth > 1 ? catOf(n) : '';
    rArt.className = cat === 'Art Photograph' || cat === 'Art' || n.search || n.rothko ? 'is-gallery' : n.book ? 'is-book' : cat === 'Architecture' ? 'is-arch' : '';
    document.getElementById('readReturn').classList.toggle('on-dark', /is-gallery|is-book/.test(rArt.className));
    const head = document.createElement('div'); head.className = 'project-meta';
    const meta = document.createElement('div'); meta.className = 'meta';
    meta.innerHTML = `<p class="project-kicker"></p><a class="close" role="button">閉じる ×</a>`;
    meta.lastChild.onclick = (ev) => { ev.stopPropagation(); backFromRead(); };
    const isList = n.children && n.children[0].text;
    meta.firstChild.textContent = isList ? n.jp || '' : n.depth === 1 ? (n.leafEntrance ? n.year || '' : 'Works') : [catOf(n), n.year, pics.length > 1 ? pics.length + ' images' : ''].filter(Boolean).join(' / ');
    const h = document.createElement('h2'); h.className = 'project-title'; h.textContent = n.title || n.name;
    if (cat === 'Art' || cat === 'Architecture') meta.firstChild.textContent = [cat, n.year].filter(Boolean).join(' / ');   // 元サイトの「Art / 2026」
    head.append(meta, h);
    if (n.book) { h.remove(); meta.firstChild.textContent = ''; }   // 写真集は題名が表紙にあるので出さない（Togo 12-20）
    if (n.search) { meta.firstChild.textContent = 'Photograph / Tag Search /'; head.append(Object.assign(document.createElement('div'), { className: 'project-summary' })); head.lastChild.append(Object.assign(document.createElement('p'), { className: 'ap-summary' })); }
    if (n.ride) { meta.firstChild.textContent = `Cycle data / ${rwDate}`; }
    if (n.rothko) { meta.firstChild.textContent = 'Photograph / RO-SCOPE'; head.append(Object.assign(document.createElement('div'), { className: 'project-summary' })); head.lastChild.append(Object.assign(document.createElement('p'), { className: 'rk-summary' })); head.lastChild.append(rkLinks()); }
    const isContact = n.name === 'CONTACT' && n.leafEntrance;
    if (isContact) meta.firstChild.textContent = '';
    const body = n.body || n.summary;
    if (body && !n.rothko && !n.search && !n.book && !isContact && !n.ride) { const d = document.createElement('div'); d.className = 'project-summary'; body.split(/\n+/).filter(Boolean).forEach((t) => d.append(Object.assign(document.createElement('p'), { textContent: t }))); head.append(d); }
    if (n.game) gameHead(n, meta, h, head);
    rArt.append(head);
    const em = n.rothko ? embeds.rothko : null;
    if (n.rothko) ensureRothko();
    if (n.search) apGalleryFill(n);
    else if (n.rothko) { rkGalKey = ''; setTimeout(rkSync, 0); }   // 結果の部品は置かず、ギャラリーに組む（rkGalleryFill）
    else if (em && em.panel) {   // 元のサイトの部品をそのまま置いて、元のボタンで開く
      rArt.append(em.panel); if (em.toggle) em.toggle.click();
    } else if (n.ride) {   // その ride の分析ページ（ride-wind）をそのまま
      rArt.append(rwPage(`${RW}${rwDate}/`));
    } else if (isContact) {   // CONTACT：元サイト contact.html のフォームをそのまま置き、ここで入力・送信する
      rArt.append(contactForm());
    } else if (n.name === 'PROFILE' && profileTpl) {   // PROFILE：今のサイトの #profile（写真と文）をそのまま
      h.remove(); const pc = profileTpl.cloneNode(true); pc.removeAttribute('id'); rArt.append(pc);
    } else if (isList) {   // NEWS・PROFILE：文字の一覧
      n.children.forEach((k) => {
        const art = document.createElement('section'); art.className = 'txt';
        if (k.year) { const t = document.createElement('time'); t.textContent = k.year; art.append(t); }
        const h3 = document.createElement(k.url ? 'a' : 'h3'); h3.textContent = k.title; h3.className = 'ttl'; if (k.url) h3.href = abs(k.url); art.append(h3);
        if (k.summary) { const p = document.createElement('p'); p.textContent = k.summary; art.append(p); }
        rArt.append(art);
      });
    } else if (n.book) {   // 写真集：今のサイトの projects/photograph.html の本をそのまま置く
      rArt.append(buildBook(n, onSite ? n.images : [n.img, ...(n.pics || [])]));
    } else if (n.game) {
      rArt.append(gameBody(n));
    } else if (!n.leafEntrance) {
      const box = document.createElement('div'); box.className = 'project-images'; rArt.append(box);
      buildFigs(box, n, pics);
    }
    if (!onSite && !n.book && !em && !n.search && n.images && n.images.length > pics.length && !n.leafEntrance) {   // プレビューだけの注記
      const q = document.createElement('p'); q.className = 'more'; q.textContent = `ほか ${n.images.length - pics.length} 枚（サイト上ではこのまま続きます）`; rArt.append(q);
    }
    const cp = document.createElement('p'); cp.className = 'read-copy'; cp.textContent = `© ${new Date().getFullYear()} Nogime togo. All rights reserved. `; cp.append(outLink('Support', window.SITE_LINKS.support, 'support-link')); rArt.append(cp);   // 作品はすべてオリジナル：記事の最後にも
    sheet.style.transition = 'none'; sheet.classList.remove('on'); requestAnimationFrame(() => sheet.style.transition = '');
    read.classList.add('on'); read.scrollTop = 0; document.body.classList.add('is-reading');
    rSpace.style.height = readTop() + 'px';
    // 下から作品ページがせり上がってくる
    rArt.style.transition = 'none'; rArt.style.transform = `translateY(${H - readTop()}px)`;
    // Art Photograph のギャラリーは、いきなり開かず下から少しだけのぞく。クリック・上へのドラッグ／スワイプ・下へのスクロールで入る（Togo 12-20）
    readPeek = AP_PEEK && !!n.search; rArt.classList.toggle('is-peek', readPeek); read.classList.toggle('peeking', readPeek);
    rArt.offsetHeight; rArt.style.transition = 'transform .5s cubic-bezier(.2,.7,.2,1)'; rArt.style.transform = readPeek ? `translateY(${peekY()}px)` : '';
    peekStart = -1;
    if (n.search && apStartIdx >= 0) { peekStart = apStartIdx; apStartIdx = -1; }
    if (!readPeek) startAt(n);
    if (pendingScroll > 0) { const f = rArt.querySelector(`figure[data-i="${pendingScroll}"]`); if (f) read.scrollTop = f.offsetTop + rSpace.offsetHeight - 90; }
    pendingScroll = -1;
  }
  let readPeek = false, peekStart = -1, peekDrag = null;
  const AUTO_ENTER_FRAMES = false, AP_PEEK = false, AUTO_ENTER_WORKS = false;   // 作品も自動では入らない。説明カードから（Togo 12-22）
  function sheetEnter() {
    const n = focus; if (readFor || !n || !hasPage(n)) return;
    if (n.search) { apOpenGallery(-1); return; }
    enterRead(n);
  }
  sheet.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); sheetEnter(); });   // 枠からは押して入るので、のぞかずにそのままギャラリーへ（Togo 12-21）
  const PEEK = 132;   // のぞいている高さ（題名と枚数が見えるくらい）
  const peekY = () => Math.max(0, H - readTop() - PEEK);
  function startAt(n) {   // ズームで開いたときは、中心にあった写真の位置から
    if (peekStart >= 0) {
      const k = peekStart; peekStart = -1;
      setTimeout(() => {
        const c = rArt.querySelector(`figure[data-i="${k}"]`); if (!c || readFor !== n) return;
        let y = 0; for (let e = c; e && e !== read; e = e.offsetParent) y += e.offsetTop;   // 下からせり上がる動きの途中なので、位置は offsetTop で測る
        read.scrollTop = Math.max(0, y - readTop() - 24);
      }, 60);
    }
  }
  function expandPeek() {   // のぞいている作品ページを引き上げて、ギャラリーに入る
    if (!readPeek || !readFor) return;
    readPeek = false; peekDrag = null; rArt.classList.remove('is-peek'); read.classList.remove('peeking');
    readBaseY = view.y - read.scrollTop / view.s;
    rArt.style.transition = 'transform .45s cubic-bezier(.2,.7,.2,1)'; rArt.style.transform = '';
    startAt(readFor);
  }
  rArt.addEventListener('click', (e) => { if (readPeek && !e.target.closest('.close')) { e.stopImmediatePropagation(); e.preventDefault(); expandPeek(); } }, true);
  rArt.addEventListener('wheel', (e) => { if (readPeek) { e.preventDefault(); if (e.deltaY > 0) expandPeek(); } }, { passive: false });
  rArt.addEventListener('pointerdown', (e) => { if (readPeek) peekDrag = { y: e.clientY, id: e.pointerId }; });
  rArt.addEventListener('pointermove', (e) => {
    if (!readPeek || !peekDrag || peekDrag.id !== e.pointerId) return;
    const dy = e.clientY - peekDrag.y;
    rArt.style.transition = 'none'; rArt.style.transform = `translateY(${Math.max(0, peekY() + Math.min(0, dy))}px)`;   // 指についてくる
    if (dy < -40) expandPeek();
  });
  const peekUp = () => { if (readPeek && peekDrag) { peekDrag = null; rArt.style.transition = 'transform .3s ease'; rArt.style.transform = `translateY(${peekY()}px)`; } };
  rArt.addEventListener('pointerup', peekUp); rArt.addEventListener('pointercancel', peekUp);
  // 元の部品は閉じるときに隠し場所へ戻す（選んだタグや色はそのまま残る）
  function parkEmbeds() { Object.values(embeds).forEach((em) => { if (em.panel && em.panel.parentNode !== embedHost) embedHost.append(em.panel); }); }
  function exitRead() {
    if (!readFor) return;
    view.y = readBaseY + read.scrollTop / view.s; readFor = null; document.body.classList.remove('is-reading');
    readPeek = false; peekDrag = null; rArt.classList.remove('is-peek'); read.classList.remove('peeking');
    // 作品ページは下へ沈んで消える（そのあいだに方眼がズームアウトする）
    rArt.style.transition = 'transform .45s cubic-bezier(.4,0,.6,1)'; rArt.style.transform = `translateY(${H}px)`;
    clearTimeout(readOutTimer);
    readOutTimer = setTimeout(() => { read.classList.remove('on'); read.scrollTop = 0; parkEmbeds(); rArt.style.transform = ''; }, 450);
  }
  // 作品ページから戻る：そのカテゴリー全体が見えるところまでズームアウト（カテゴリーの一覧からなら入口へ）
  let wheelLock = 0, dismissedCat = null;
  function backFromRead() {
    const n = readFor; if (!n) return;
    dismissed = n; wheelLock = performance.now() + 900;
    let c = n; while (c.parent && c.parent.depth > 0) c = c.parent;
    const tgt = c === n ? tree : c;
    exitRead();
    if (isWorkView(tgt)) dismissedCat = tgt;   // 戻った先では閲覧ウィンドウを開き直さない
    go(tgt);
  }
  // CONTACT のフォーム（contact.html と同じ項目・同じ送信方法：Google フォームへ POST、迷惑送信よけの罠欄・3秒・1分の間隔）
  function contactForm() {
    const wrap = document.createElement('div'); wrap.className = 'contact-form-section';
    wrap.innerHTML = `<form class="contact-form site-contact-form" novalidate>
      <div class="form-field"><label for="tgContactName">お名前</label><input id="tgContactName" name="contactName" type="text" autocomplete="name" maxlength="100" required></div>
      <div class="form-field"><label for="tgContactEmail">メールアドレス</label><input id="tgContactEmail" name="contactEmail" type="email" autocomplete="email" maxlength="254" required></div>
      <div class="form-field"><label for="tgContactMessage">お問い合わせ内容</label><textarea id="tgContactMessage" name="contactMessage" minlength="1" maxlength="5000" required></textarea></div>
      <div class="form-field form-field--trap" aria-hidden="true"><label for="tgContactWebsite">Website</label><input id="tgContactWebsite" name="website" type="text" autocomplete="off" tabindex="-1"></div>
      <div class="form-actions"><a role="button" class="back">Back</a><button type="submit">Send</button></div>
      <p class="form-status" aria-live="polite"></p>
    </form><iframe class="form-target" name="tgFormTarget" title="Google form submission"></iframe>`;
    const form = wrap.querySelector('form'), status = form.querySelector('.form-status'), btn = form.querySelector('button[type=submit]'), target = wrap.querySelector('iframe');
    const $ = (id) => form.querySelector('#' + id);
    let startedAt = Date.now(), pending = false, timer;
    form.querySelector('.back').onclick = (ev) => { ev.stopPropagation(); backFromRead(); };
    const done = () => {
      if (!pending) return; pending = false; clearTimeout(timer);
      form.reset(); startedAt = Date.now(); btn.disabled = false;
      status.textContent = '送信しました。ありがとうございます。';
      sessionStorage.setItem('contactSubmittedAt', String(Date.now()));
    };
    target.addEventListener('load', done);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      const name = $('tgContactName').value.trim(), email = $('tgContactEmail').value.trim(), message = $('tgContactMessage').value.trim(), trap = $('tgContactWebsite').value.trim();
      const last = Number(sessionStorage.getItem('contactSubmittedAt') || 0);
      status.textContent = '';
      if (trap || Date.now() - startedAt < 3000) { status.textContent = '送信できませんでした。少し時間をおいてお試しください。'; return; }
      if (message.length < 1) { status.textContent = 'お問い合わせ内容を入力してください。'; $('tgContactMessage').focus(); return; }
      if (last && Date.now() - last < 60000) { status.textContent = '連続送信はできません。1分後にお試しください。'; return; }
      const text = ['Nogime togo website contact', '', `お名前: ${name}`, `メールアドレス: ${email}`, '', 'お問い合わせ内容:', message].join('\n');
      btn.disabled = true; status.textContent = 'Sending...';
      const gf = document.createElement('form'); gf.method = 'POST'; gf.target = 'tgFormTarget'; gf.hidden = true;
      gf.action = ['https://docs.google.com/forms/d/e/', '1FAIpQLSfXRR-Vg8r_nlWYwngZN1SAe3pnCIyet5YVg3N31ezfEzsHuw', '/formResponse'].join('');
      [['entry.1848378054', email], ['entry.1272481879', text]].forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; gf.append(i); });
      document.body.append(gf); pending = true; gf.submit(); gf.remove();
      timer = setTimeout(done, 6000);
    });
    return wrap;
  }
  // 今のサイトの作品ページと同じく、ページのどこをクリックしても戻る（写真・リンク・ボタン・検索・本の中は除く）
  rArt.addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, label, select, textarea, canvas, .is-zoomable, .photo-search, .rothkoscope, .book-in-read, .txt, .contact-form')) return;
    if (getSelection && String(getSelection()).length) return;
    backFromRead();
  });
  // 閲覧ウィンドウをスクロールすると、上の方眼も同じだけ動く（同じフレームで描き直して、ずれないように）
  read.addEventListener('scroll', () => { if (readFor && !anim) { view.y = readBaseY + read.scrollTop / view.s; draw(); } }, { passive: true });

  function go(n, hold = false) {
    if (n.sub) { pendingScroll = n.idx; n = n.parent; }
    if (n !== dismissedCat) dismissedCat = null;
    exitRead();
    if (focus && focus !== tree) visited.add(focus);
    focus = n; focusT = 0; focusAt = performance.now();
    // 開いている道筋以外は閉じる
    // 一度分かれたものは閉じない（Togo 12-20）
    if (n.children && n.depth > 0 && !n.open) { layout(n); n.open = true; n.t = 0; n.tStart = performance.now() + 200; }
    if (!n.ride && !n.game) fitTo(n, 900, false, hold);
    crumbs();
    // 選んだら、下から説明が出るだけ。作品ページへは説明の「見る →」（説明を押す・もう一度押すでも）から入る（Togo 12-22）
    if (isLeaf(n) || hasPage(n)) {
      const w = n.sub ? n.parent : n, list = w.depth === 1 && w.children && w.children[0].text;
      document.getElementById('sMeta').textContent = list ? w.name : [catOf(w), n.year, n.sub ? `${n.sub} / ${n.of}` : w.n ? w.n + ' images' : ''].filter(Boolean).join('  ·  ');
      n = w;
      document.getElementById('sTitle').textContent = list ? (w.jp || w.name) : n.title || n.name;
      document.getElementById('sText').textContent = list ? (w.name === 'NEWS' ? w.children.slice(0, 3).map((k) => [k.year, k.title].filter(Boolean).join('  ')).join('\n') : w.children[0].summary || '') : n.summary || '';
      const L = document.getElementById('sLink'); L.removeAttribute('href'); L.setAttribute('role', 'button'); L.style.display = hasPage(w) ? '' : 'none';
      L.textContent = n.ride ? 'Ride report →' : n.search || n.rothko ? 'ギャラリーで見る →' : n.name === 'CONTACT' ? 'フォームを開く →' : n.game ? 'ゲームを見る →' : list ? '読む →' : '見る →';
      sheet.classList.add('on');
      if (n.ride || n.game) fitTo(n, 900, false, hold);   // Ride × Wind は正方形の枠なので、説明カードのすぐ上まで大きく寄る（カードの文が入ってから高さを測る。Togo 12-25）
    } else sheet.classList.remove('on');
  }
  const isAncestor = (a, n) => { for (let m = n; m; m = m.parent) if (m === a) return true; return false; };
  function crumbs() {
    const path = []; for (let m = focus; m; m = m.parent) path.unshift(m);
    const el = document.getElementById('crumb'); el.innerHTML = '';
    if (focus === tree) return;
    path.forEach((m, i) => {
      const a = document.createElement('a'); a.textContent = m.depth === 0 ? '入口' : (m.name.length > 16 ? m.name.slice(0, 15) + '…' : m.name);
      if (i < path.length - 1) a.onclick = () => go(m);
      el.appendChild(a); if (i < path.length - 1) el.appendChild(document.createTextNode('  /  '));
    });
  }

  function hitTest(X, Y) {
    const x = wx(X), y = wy(Y);
    const inR = (R) => x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h;
    let n = tree, hit = null;
    while (n && n.children && (n.depth === 0 || n.open) && !n.search) {
      const c = n.children.findLast((k) => inR(k.rect));
      if (!c) break;
      // 画面上で小さすぎるものは、まず一つ上のまとまりへ
      if (hit && isAncestor(focus, hit) && c.rect.w * view.s < 70) break;
      hit = c; n = c;
    }
    return hit;
  }

  // ---------- 指の操作：ドラッグで移動、2本指で拡大縮小、タップで入る ----------
  const pts = new Map(); let last = null, moved = 0, pinch = null;
  let bDrag = null;   // 二点の境界：境界を動かして、二作品の見える面積を変える
  // 枠の右下の角を引くと、方眼のマス単位で大枠が広がる（狭めることもできる）。ほかの項目は詰め直す
  const RESIZABLE = false;   // 四隅を引く拡大縮小は廃止（Togo 12-20）。入りきらない表紙を出す「く」の字の1マス拡張と、長押しの移動は残す
  let frameDrag = null, moveDrag = null, pressTimer = 0, lastInput = 0, dismissed = null;
  ['pointerdown', 'pointermove', 'wheel'].forEach((t) => cv.addEventListener(t, () => { lastInput = performance.now(); }, { passive: true }));
  function relayoutOpen(m) { (m.children || []).forEach((c) => { if (c.open && c.children) { const t = c.t, ts = c.tStart; layout(c); c.t = t; c.tStart = ts; c.children.forEach((k) => { if (!k.dr) k.rv = 1; }); } relayoutOpen(c); }); }
  cv.addEventListener('pointerdown', (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (pts.size === 0) {
      // 枠の辺から 16px 以内なら、その辺（角ならその二辺）をつかむ。点が入っている枠を優先
      const X = e.clientX, Y = e.clientY, T = 16; let best = null;
      if (RESIZABLE) tree.children.forEach((c) => {   // 四隅で広げられるのは大枠9つだけ（作品のサムネイルは拡大縮小しない）
        const R = c.rect, l = sx(R.x), r = sx(R.x + R.w), t = sy(R.y), b = sy(R.y + R.h);
        if (X < l - T || X > r + T || Y < t - T || Y > b + T) return;
        const ed = { l: Math.abs(X - l) < T * 1.4, r: Math.abs(X - r) < T * 1.4, t: Math.abs(Y - t) < T * 1.4, b: Math.abs(Y - b) < T * 1.4 };
        if (!((ed.l || ed.r) && (ed.t || ed.b))) return;   // 四隅だけ
        const inside = X >= l && X <= r && Y >= t && Y <= b;
        if (!best || (inside && !best.inside)) best = { c, ed, inside };
      });
      if (best) { const c = best.c; if (c.depth === 1) toTop(c); frameDrag = { c, id: e.pointerId, ed: best.ed, start: c.depth === 1 ? { ...c.cell } : { ...c.rect } }; anim = null; return; }
      // 長押し：その場所の大枠をつかんで動かす
      clearTimeout(pressTimer);
      const px = wx(X), py = wy(Y), id = e.pointerId;
      pressTimer = setTimeout(() => {
        if (pts.size !== 1 || moved > 8 || !pts.has(id)) return;
        const inK = (k) => px >= k.rect.x && px <= k.rect.x + k.rect.w && py >= k.rect.y && py <= k.rect.y + k.rect.h;
        const c = [...soloList].reverse().find(inK) || tree.children.findLast(inK);
        if (!c) return;
        moveDrag = { c, id, start: c.depth === 1 ? { ...c.cell } : { ...c.rect }, wx: px, wy: py }; last = null; anim = null; if (c.depth === 1) toTop(c);
        if (navigator.vibrate) navigator.vibrate(15);
      }, 450);
    }
    const bn = focus; if (bn.open && bn.layWay === 'twopoint' && bn.bound) { const o = bn.bound, d = o.v ? Math.abs(sx(o.x1) - e.clientX) : Math.abs(sy(o.y1) - e.clientY); if (d < 22) { bDrag = bn; return; } }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); anim = null;
    if (pts.size === 1) { last = { x: e.clientX, y: e.clientY }; moved = 0; }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, wx: wx((a.x + b.x) / 2), wy: wy((a.y + b.y) / 2) }; moved = 99; }
  });
  cv.addEventListener('pointermove', (e) => {
    const F = U / 4, snap = (v) => Math.round(v / F) * F;   // 分かれた枠は、方眼の1/4マス単位で動かす
    const reflow = (c) => { c.dr = null; if (c.open && c.children) { const t = c.t, ts = c.tStart; layout(c); c.t = t; c.tStart = ts; c.children.forEach((k) => { if (!k.dr) k.rv = 1; }); } relayoutOpen(c); };
    if (moveDrag && moveDrag.id === e.pointerId && moveDrag.c.depth > 1) {
      const c = moveDrag.c, S = moveDrag.start;
      c.rect = { ...S, x: S.x + snap(wx(e.clientX) - moveDrag.wx), y: S.y + snap(wy(e.clientY) - moveDrag.wy) }; reflow(c);
      return;
    }
    if (frameDrag && frameDrag.id === e.pointerId && frameDrag.c.depth > 1) {
      const c = frameDrag.c, S = frameDrag.start, ed = frameDrag.ed, gx = snap(wx(e.clientX)), gy = snap(wy(e.clientY));
      let L = S.x, Rr = S.x + S.w, Tt = S.y, B = S.y + S.h;
      if (ed.l) L = Math.min(gx, Rr - 2 * F); if (ed.r) Rr = Math.max(gx, L + 2 * F);
      if (ed.t) Tt = Math.min(gy, B - 2 * F); if (ed.b) B = Math.max(gy, Tt + 2 * F);
      c.rect = { x: L, y: Tt, w: Rr - L, h: B - Tt }; reflow(c);
      return;
    }
    if (moveDrag && moveDrag.id === e.pointerId) {
      const c = moveDrag.c, S = moveDrag.start;
      const nx = S.x + q4((wx(e.clientX) - moveDrag.wx) / U), ny = S.y + q4((wy(e.clientY) - moveDrag.wy) / U);
      const nc = { ...S, x: clamp(nx, -4, COLS + 3), y: clamp(ny, -6, 23) };
      if ((nc.x !== c.cell.x || nc.y !== c.cell.y) && !overlaps(c, nc)) { c.cell = nc; placeOne(c); relayoutOpen(tree); }
      return;
    }
    if (frameDrag && frameDrag.id === e.pointerId) {
      const c = frameDrag.c, S = frameDrag.start, ed = frameDrag.ed;
      const gx = q4((wx(e.clientX) - OX) / U), gy = q4((wy(e.clientY) - OY) / U);
      let L = S.x, Rr = S.x + S.w, Tt = S.y, B = S.y + S.h;
      if (ed.l) L = Math.min(gx, Rr - 1); if (ed.r) Rr = Math.max(gx, L + 1);
      if (ed.t) Tt = Math.min(gy, B - 1); if (ed.b) B = Math.max(gy, Tt + 1);
      L = Math.max(L, -4); Rr = Math.min(Rr, COLS + 4); Tt = Math.max(Tt, -6); B = Math.min(B, 24);
      const nc = { x: L, y: Tt, w: Rr - L, h: B - Tt };
      if ((nc.x !== c.cell.x || nc.y !== c.cell.y || nc.w !== c.cell.w || nc.h !== c.cell.h) && !overlaps(c, nc)) { c.cell = nc; placeOne(c); relayoutOpen(tree); }
      return;
    }
    if (bDrag) { const n = bDrag, M = n.mainR; n.tp = clamp(n.bound.v ? (wx(e.clientX) - M.x) / M.w : (wy(e.clientY) - M.y) / M.h, .12, .88); layout(n); n.children.forEach((k) => k.rv = 1); return; }
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      view.s = clamp(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, .12, 400);
      view.x = pinch.wx - (cx - W / 2) / view.s; view.y = pinch.wy - (cy - H / 2) / view.s;
      if (readFor) readBaseY = view.y - read.scrollTop / view.s;
      return;
    }
    if (last) { view.x -= (e.clientX - last.x) / view.s; view.y -= (e.clientY - last.y) / view.s; if (readFor) readBaseY -= (e.clientY - last.y) / view.s; moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y); last = { x: e.clientX, y: e.clientY }; }
  });
  const up = (e) => {
    clearTimeout(pressTimer);
    if (moveDrag && moveDrag.id === e.pointerId) { moveDrag = null; pts.delete(e.pointerId); last = null; return; }
    if (frameDrag && frameDrag.id === e.pointerId) { frameDrag = null; return; }
    if (bDrag) { bDrag = null; return; }
    pts.delete(e.pointerId);
    if (pinch && pts.size < 2 && readFor && view.s < pinch.s * .8) { pinch = null; backFromRead(); }   // 作品ページで2本指で縮めたら戻る
    if (pts.size < 2) pinch = null;
    if (pts.size === 0) {
      if (last && moved < 8) tap(e.clientX, e.clientY);
      last = null;
    } else { const [a] = [...pts.values()]; last = { x: a.x, y: a.y }; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (performance.now() < wheelLock) return;   // 戻るズームのあいだはホイールを受けない
    if (readFor) { backFromRead(); return; }    // 作品ページを開いているとき、上の方眼でスクロールするとズームアウトして戻る
    anim = null;
    // ホイールの1目盛りで倍率を跳ばさず、目標の倍率へ毎フレームなめらかに近づける（stepZoom）
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, k = Math.exp(-d * (e.ctrlKey ? .012 : .0025)), X = e.clientX, Y = e.clientY;
    if (!zoomTo || zoomTo.X !== X || zoomTo.Y !== Y) zoomTo = { s: zoomTo ? zoomTo.s : view.s, X, Y, ax: wx(X), ay: wy(Y) };
    zoomTo.s = clamp(zoomTo.s * k, .12, 400);
  }, { passive: false });
  let zoomTo = null;
  function stepZoom() {
    if (!zoomTo) return;
    if (anim || pts.size) { zoomTo = null; return; }
    const ls = Math.log(view.s), lt = Math.log(zoomTo.s), nl = Math.abs(lt - ls) < .002 ? lt : lerp(ls, lt, .2);
    view.s = Math.exp(nl); view.x = zoomTo.ax - (zoomTo.X - W / 2) / view.s; view.y = zoomTo.ay - (zoomTo.Y - H / 2) / view.s;
    lastInput = performance.now();
    if (nl === lt) zoomTo = null;
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (lightbox.classList.contains('is-open')) lightbox.click(); else if (readFor) backFromRead(); else if (focus.parent) go(focus.parent);
  });
  // 鍵型ボタン：押すたびに枠を1マス広げる（右→下→左→上の順に、ほかの枠に重ならない向きへ）
  function growTarget(c) {   // 広げられる向き（0右・1下・2左・3上）と、広げたあとの枠
    const { x, y, w, h } = c.cell;
    const tries = [{ x, y, w: w + 1, h }, { x, y, w, h: h + 1 }, { x: x - 1, y, w: w + 1, h }, { x, y: y - 1, w, h: h + 1 }];
    const dir = tries.findIndex((t) => t.x >= -4 && t.x + t.w <= 12 && t.y >= -6 && t.y + t.h <= 24 && !overlaps(c, t));
    return dir < 0 ? null : { dir, nc: tries[dir] };
  }
  function growFrame(c) {
    const gr = growTarget(c); if (!gr) return; const nc = gr.nc;
    c.cell = nc; c.pinned = true; placeOne(c); relayoutOpen(tree);
    if (focus === c) fitTo(c, 500);
  }
  function tap(X, Y) {
    const kb = tree.children.find((c) => c.keyBtn && X >= c.keyBtn.x && X <= c.keyBtn.x + c.keyBtn.w && Y >= c.keyBtn.y && Y <= c.keyBtn.y + c.keyBtn.h);
    if (kb && (!readFor || Y < readTop())) { growFrame(kb); return; }
    if (readFor) {   // 作品ページを開いているとき：上の方眼をクリックすると戻る。カテゴリーの一覧（検索など）を見ているときは、押した作品へ
      const h = hitTest(X, Y);
      if (readFor.depth === 1 && h && h !== readFor && isAncestor(readFor, h)) go(h); else backFromRead();
      return;
    }
    if (wayMode === 'trace' && focus === tree) {   // 履歴の継ぎ目：残った線の区画をタップすると、そのとき見ていたところへ
      const x = wx(X), y = wy(Y); let best = null;
      visited.forEach((v) => { const R = v.rect; if (x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h && (!best || v.depth > best.depth)) best = v; });
      if (best && best.depth > 1) { for (let m = best.parent; m && m.depth > 0; m = m.parent) if (!m.open) { layout(m); m.open = true; m.t = 1; m.tStart = performance.now() - 5000; } go(best); return; }
    }
    const h = hitTest(X, Y);
    if (!h) { if (focus.parent) go(focus.parent); return; }
    if (h === focus && (isLeaf(h) || hasPage(h))) { if (hasPage(h)) sheetEnter(); return; }
    go(h, !isAncestor(h, focus));
  }

  // MENU：今のサイトと同じ4項目＋分け方
  const nav = document.getElementById('primaryNav'), menuBtn = document.querySelector('.menu-button');
  menuBtn.onclick = (e) => { e.stopPropagation(); const o = !nav.classList.contains('is-open'); nav.classList.toggle('is-open', o); menuBtn.setAttribute('aria-expanded', String(o)); };
  nav.querySelectorAll('[data-go]').forEach((a) => a.onclick = (e) => {
    e.preventDefault(); nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); exitRead();
    const k = a.dataset.go, t = k === 'WORKS' ? tree : tree.children.find((c) => c.name === k); go(t || tree);
  });
  document.querySelectorAll('[data-copyright-year]').forEach((e) => { e.textContent = new Date().getFullYear(); });
  // 旧トップへのリンク（#profile など）で来ても寄らず、いつも入口から始める（Togo 12-20）。URL の # だけ消しておく
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  // 分け方の切り替え（PCではメニューの「分け方」で開く。スマホでは MENU の中にいつも出す）
  const ways = document.getElementById('ways'), waysToggle = nav.querySelector('.ways-toggle');
  waysToggle.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const o = !ways.classList.contains('is-open'); ways.classList.toggle('is-open', o); waysToggle.setAttribute('aria-expanded', String(o)); };
  Object.entries(WAYS).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = v; b.dataset.k = k;
    b.onclick = () => {
      wayMode = k; ways.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.k === k));
      (function reset(m) { (m.children || []).forEach((c) => { c.open = false; c.t = 0; reset(c); }); })(tree);
      // 今いる道筋を、選んだ分け方で開き直す
      const path = []; for (let m = focus; m && m.depth > 0; m = m.parent) path.unshift(m);
      const now = performance.now();
      path.forEach((m) => { if (m.children) { layout(m); m.open = true; m.t = 0; m.tStart = now; } });
      if (path.length) fitTo(focus, 400);
    };
    ways.appendChild(b);
  });
  ways.querySelector('[data-k=crease]').classList.add('on');

  // ---------- ループ ----------
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }
  const t0 = performance.now();
  function step(now) {
    intro = clamp((now - t0) / 2600);
    if (anim) {
      const u = ease(clamp((now - anim.t0) / anim.ms));
      view.s = Math.exp(lerp(Math.log(anim.from.s), Math.log(anim.to.s), u));
      view.x = lerp(anim.from.x, anim.to.x, u); view.y = lerp(anim.from.y, anim.to.y, u) + (readFor ? read.scrollTop / view.s : 0);   // 作品ページを開きながら寄る
      if (u >= 1) anim = null;
    }
    focusT = clamp(focusT + .02);
    // 寄って一つのコンテンツが選ばれた状態（太枠で分かれ、指を離して止まった）になったら、そのまま縦スクロールの閲覧ウィンドウを開く
    if (!readFor && !anim && pts.size === 0 && !moveDrag && !frameDrag && now - lastInput > 900) {   // 分割は早く、作品ページは止まって0.9秒で開く
      const pick = [...soloList].reverse().find((k) => (k.sub || (k.work && k.open && k.t >= 1) || k.scrollOnly) && Math.max(k.rect.w * view.s / W, k.rect.h * view.s / (H * .45)) > .8);
      const tgt = pick && (pick.sub ? pick.parent : pick);
      if (pick && tgt !== focus && tgt !== dismissed) go(pick, true);
      if (!pick) dismissed = null;
    }
    if (AUTO_ENTER_WORKS && !readFor && isWorkView(focus) && focus !== rkNode && focus !== apNode && focus !== rwNode && focus !== dismissedCat && now - focusAt > 60 && (!focus.children || (focus.open && focus.t >= 1))) enterRead(focus);
    // 指で拡大して、まとまりが画面いっぱいに近づいたら、そこで分割が始まる
    const homeS = Math.min((W - 36) / tree.rect.w, (H - topMargin() - 92) / tree.rect.h);
    // 寄っていくと、画面の中心にある一つだけが分割される。周りの枠は分割しない（中心から外れたら閉じる）
    if (!anim && !pinch && !moveDrag && !frameDrag && view.s > homeS * 1.12) (function autoOpen(m) {
      const cx = wx(W / 2), cy = wy(H / 2);
      const kids = (m.children || []).filter((c) => c.children);
      const visOf = (c) => { const R = c.rect; return Math.max(0, Math.min(sx(R.x + R.w), W) - Math.max(sx(R.x), 0)) * Math.max(0, Math.min(sy(R.y + R.h), H) - Math.max(sy(R.y), 0)); };
      const openIt = (c) => { layout(c); c.open = true; c.t = 0; c.tStart = now; };
      // 一度分かれたものは閉じない。大枠は、寄ると見えているものすべてが同時に分かれる（Togo 12-20）
      if (m === tree) kids.forEach((c) => { if (!c.open && visOf(c) > 0) openIt(c); });
      const center = [...kids].reverse().find((c) => cx >= c.rect.x && cx <= c.rect.x + c.rect.w && cy >= c.rect.y && cy <= c.rect.y + c.rect.h);
      if (!center) return;
      if (center.open) { autoOpen(center); return; }
      const R = center.rect;
      if (R.w * view.s > W * .45 || visOf(center) > W * H * .28) openIt(center);
    })(tree);
    [apNode, rkNode, rwNode, gameNode].forEach((n) => {
      if (!n) return;
      const want = n.ovT0 ? true : !anim && frameWanted(n, homeS);   // 一度現れたらそのまま
      if (want && !n.ovT0) n.ovT0 = now;
      n.ovT = n.ovT0 ? clamp((now - n.ovT0) / (n === apNode ? 1500 : 900)) : 0;
    });
    // AP・ROTHKOSCOPE・Ride × Wind の枠は自動では作品ページに入らない。枠の中のボタンや写真をクリックして入る（Togo 12-21）
    if (AUTO_ENTER_FRAMES && !readFor && !anim && pts.size === 0 && !moveDrag && !frameDrag && now - lastInput > 900) [apNode, rkNode, rwNode].forEach((n) => {
      if (!n || focus === n || n === dismissedCat || n.ovT < 1 || readFor) return;
      if (n === rkNode) return;   // ROTHKOSCOPE は自動では入らない。ラボで遊び、右の写真をクリックしたら入る（Togo 12-21）
      const R = n.rect, cx = wx(W / 2), cy = wy(H / 2);
      if (!(cx >= R.x && cx <= R.x + R.w && cy >= R.y && cy <= R.y + R.h)) return;
      const big = n === apNode ? Math.max(90 * view.s / W, 90 * view.s / (H * .45)) > .35
        : n === rkNode ? Math.max(R.w * view.s / W, R.h * view.s / H) > .95   // ROTHKOSCOPE は枠が画面いっぱいになるまで寄ってから入る
        : Math.max(R.w * view.s / W, R.h * view.s / (H * .45)) > .6;
      if (!big) return;
      if (n === apNode) apStartIdx = apCenterIdx();
      go(n);
    });
    (function adv(m) { (m.children || []).forEach((c) => { if (c.open && c.tStart !== undefined) c.t = clamp((now - c.tStart) / (c.layWay === 'delay' ? 4200 : Math.min(1500, 560 + c.children.length * 30))); adv(c); }); })(tree);
    document.getElementById('hint').style.opacity = intro >= 1 && focus === tree ? 1 : 0;
    
    draw();
  }
  // カーソルの位置（マウスだけ）。のせた作品のホバーを 180ms（写真集は 220ms）でかける
  let hov = null, hovered = null, hoverLead = null, lastNow = 0; const hvNodes = new Set();
  cv.addEventListener('pointermove', (e) => { hov = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
  cv.addEventListener('pointerleave', () => { hov = null; });
  function hoverStep(now) {
    const dt = Math.min(64, now - (lastNow || now)); lastNow = now;
    let h = null;
    if (hov && pts.size === 0 && !moveDrag && !frameDrag && (!readFor || hov.y < readTop())) h = hitTest(hov.x, hov.y);
    hovered = h && h.parent && h.parent !== tree ? h : null;   // すべてのコンテンツ（分類の中の作品、作品の中の写真、NEWS など）
    cv.style.cursor = moveDrag ? 'grabbing' : readFor || h ? 'pointer' : '';
    if (hovered) { hvNodes.add(hovered); hoverLead = hovered; } else if (hoverLead && !hoverLead.hv) hoverLead = null;
    hvNodes.forEach((k) => { k.hv = clamp((k.hv || 0) + (k === hovered ? 1 : -1) * dt / (k.book ? 220 : 180)); if (!k.hv && k !== hovered) hvNodes.delete(k); });
  }
  function tick(now) { stepZoom(); hoverStep(now); step(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); fitTo(focus, 0); draw(); });
  resize(); fitTo(tree, 0);
  window.__test = { tree, go, view, setWay: (k) => ways.querySelector(`[data-k=${k}]`).click(), step, get focus() { return focus; }, enterRead, get readPeek() { return readPeek; } };
  requestAnimationFrame(tick);
};
(window.SITE_READY || Promise.resolve()).then(topGrid);
