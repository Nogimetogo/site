/* 7つの秩序。町の並べ方、建て方、大地の染まり方の表と計算。
   前半は規則(sim.js が呼ぶ): どこに村を作るか、征服した町がどう入れ替わるか
   後半は見た目(look.js が呼ぶ): 村の段階から、家を1軒ずつ置く場所を決める。記録は変えない
   村が持つもの: v.order 秩序の番号、v.hub [x, y, 1なら自分が中心] 模様の中心(地図の単位)、v.was {o, hub} 征服される前の秩序、v.turn 入れ替わった割合(0〜100) */
var Order = (() => {
  // way は道のまっすぐさの下限(0 曲がる、2 まっすぐ)。color は国の線と札の色、pale はマークの円の色、roof は屋根、core は町の中の地面、field は町のまわりの地面、tree は木。どれも淡く明るい色にそろえる
  const LIST = [
    { name: 'CENTRUM', way: 2, word: '中央から放射状に', note: '王の城を中心に、街路が放射状に伸びて大きくなる', color: '#85749d', pale: '#cfc3dc', ink: '#6b5b82', roof: ['#938a84', '#a39a92', '#857c78'], core: ['#e0d5cf', '#d3c8c6', '#e6dcd0'], field: ['#dfe2bd', '#cfdab0', '#ece2c4', '#c9d4a8'], tree: ['#bccaa2', '#cdd3ab'] },
    { name: 'ORBIS', way: 0, word: '円と円が重なる', note: '環を描いて町を作る。離れた所にも円ができ、円と円が重なる', color: '#c0785a', pale: '#eec4ac', ink: '#a3664a', roof: ['#e6a98b', '#dd9d7e', '#ecb99e'], core: ['#e6b99f', '#edc9b3', '#deaf95', '#f0d3bf'], field: ['#d5dfb4', '#c8d6a8', '#efdfc2', '#dfe3bf'], tree: ['#bdce9f', '#cfd8ad'] },
    { name: 'LINEA', way: 2, word: 'ふもと、道、川', note: '川と山のふもとを好み、太い道を通して、その両側に町を作る', color: '#5f9477', pale: '#bcd9c4', ink: '#4f7d64', roof: ['#efc591', '#e8b980', '#f2d2a6'], core: ['#efe0bd', '#e8d6ae', '#f3e8cd'], field: ['#c2d9ae', '#d2e2bc', '#efe3bd', '#b9d2a8'], tree: ['#a9c79a', '#bfd4a6'] },
    { name: 'GRID', way: 2, word: '等間隔と、高い塔', note: '同じ間隔で町を置く。育つほど高い塔になり、足元は緑の庭になる', color: '#6485ab', pale: '#bfd0e4', ink: '#54739a', roof: ['#aebdcb', '#a0b1c2', '#bfcbd6'], core: ['#dde3e6', '#d1dadf', '#e8ebea'], field: ['#c0dcb6', '#cfe4c2', '#b6d5ae', '#dcebcf'], tree: ['#a5c79c', '#b8d3a8'] },
    { name: 'LUMEN', way: 0, word: '色の点の濃淡', note: '輪郭を持たず、印象派の絵のように、色の点がにじんで広がる', color: '#a98a4a', pale: '#eadfbf', ink: '#a07c30', old: ['#dcae54', '#e6c47a', '#d99a62', '#e2b48c', '#cf8558', '#ecd6a2', '#dcae54', '#d99a62', '#e6c47a', '#c98a6a', '#e2b48c', '#cf8558', '#ecd6a2', '#d6b98a', '#e2b48c', '#dcae54', '#c98a6a', '#ecd6a2', '#3f69a3', '#7fa9c4', '#4f8a6c', '#e09aa8'], roof: ['#2f4f86', '#4a78ae', '#7fa9c4', '#d9a92f', '#e8c65a', '#3f7d62', '#8fa65a', '#f0e3b8', '#2f4f86', '#4a78ae', '#7fa9c4', '#d9a92f', '#e8c65a', '#e09aa8', '#c9573f'], core: ['#b7c8d3', '#c8d4d4', '#e6d9ad', '#dccf9c', '#c3cfae', '#b7c8d3', '#d5d8cf'], field: ['#c3d3b4', '#b3cdbb', '#c9d8de', '#dfe0b6', '#ebe0b4', '#cfd9b2', '#c3d3b4'], tree: ['#6f9c74', '#93ac68', '#5f9184', '#a9b56a', '#6f9c74', '#93ac68', '#5f9184', '#93ac68', '#dfa3b0'] },
    { name: 'RHIZOMA', way: 0, word: '中心なく、つながる', note: '中心を持たず、小さな集落が網のようにつながる', color: '#8b9354', pale: '#d8dcae', ink: '#7c8148', roof: ['#a9b181', '#b8be93', '#9ba474'], core: ['#dcd9b4', '#e5e0c2', '#d0d1a6'], field: ['#dcd8bf', '#e5e1cc', '#d3d0b3', '#ebe8d8'], tree: ['#a8bf8a', '#bccb9a'] },
    { name: 'VOID', way: 2, word: '空白が、形をつくる', note: '何もない白い広場を残し、そのまわりを四角く囲んで町を作る', color: '#8b8478', pale: '#dedad2', ink: '#5d5851', roof: ['#bfb5a6', '#b2a899', '#cdc4b6'], core: ['#eae1cf', '#e0d6c3', '#f0e9da'], field: ['#efe6d0', '#e3dfc6', '#d8dcbf', '#f2ecdc'], tree: ['#cbd2b0', '#dcd8bb'] },
  ];
  const CENTRUM = 0, ORBIS = 1, LINEA = 2, GRID = 3, LUMEN = 4, RHIZOMA = 5, VOID = 6, CELL = 16, PI = Math.PI, TAU = 2 * PI;
  const RULE = { turn: 240, sack: .45, ring: 4.5, first: 5.5, orb: 8.5, hole: 4, lattice: 6 };   // turn: 征服した町がすっかり入れ替わるまでの日数、sack: 征服のとき残る人口の割合、ring: 環の間隔、first と orb: VOID と ORBIS の最初の環(マス)、hole: VOID の空白の半分の幅、lattice: GRID の間隔
  // 秩序ごとの強さと弱さ。書いていないものは1倍。cap 人口の上限、tax 税収、wall 城壁の丈夫さ、resist 住民の抵抗、heir 王を失ったときの乱れ、pace 兵の速さ、road 道の上の兵の速さ、
  // reach 村を作れる範囲、gap 村と村のあいだ(マス)、wait 次の村を作るまでの長さ、flow 人の往来、know 武器の知識の伸び、village、fence、troop 費用、link 円の重なる所(育つ速さ、抵抗、失ったときの痛手)、calm と broken 空白が無事なときと、敵に入られたときの幸福
  const POWER = [
    { cap: 1.5, tax: 1.3, wall: 1.5, resist: 1.4, heir: 1.5 },
    { link: { grow: 1.4, resist: 1.2, fall: 1.4 } },
    { road: 1.5, reach: 1.3, wait: 1.3, wall: .7, resist: .75 },
    { cap: 1.2, tax: 1.2, village: 1.5, fence: 1.5, troop: 1.5 },
    { flow: 0.6, know: .5, reach: 1.5, gap: 4, wait: 1.2, village: .7, wall: .5, resist: .6, pace: .85 },
    { heir: .5, village: .8, pace: .8 },
    { calm: 1.3, broken: .6, resist: 1.2, fence: 1.3 },
  ];
  const power = (g, n, k) => POWER[g.s.nations[n]?.order]?.[k] ?? 1;
  const sim = () => typeof Sim !== 'undefined' ? Sim : require('./sim.js');
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

  /* ---------- 規則 ---------- */
  // 国ごとの秩序。own はプレイヤーの秩序(なければ地形番号から)で、敵は重ならないように選ぶ。4か国分の並びで渡すと、そのとおりにする
  function deal(seed, own) {
    if (Array.isArray(own) && own.length > 3) return own.slice(0, 4); const l = [0, 1, 2, 3, 4, 5, 6], out = []; if (!(own >= 0)) own = rnd(seed, 501) * 7 | 0; out.push(l.splice(l.indexOf(own), 1)[0]);
    for (let i = 1; i < 4; i++) out.push(l.splice(rnd(seed, 501 + i) * l.length | 0, 1)[0]); return out;
  }
  const dress = (s, own) => deal(s.seed, own).forEach((o, i) => { const n = s.nations[i]; if (n.order === undefined || own >= 0 || Array.isArray(own)) { n.order = o; n.name = LIST[o].name; n.color = LIST[o].color; } });
  const of = (g, n) => LIST[g.s.nations[n]?.order ?? 0], M_ = () => sim().M, mid = (g, v) => { const M = M_(), k = v.keep === 3 || v.castle ? 1.5 : 1; return [v.cell % M + k, (v.cell / M | 0) + k]; };
  // VOID の空白。王たちの城のとなりの、いちばん平らな向きに1つずつ開ける(マス単位の中心)
  function hole(g, v) {
    if (v.hole) return v.hole; const M = M_(), [x, y] = mid(g, v), d = RULE.hole + 6.8; let best = null, top = -1;
    for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const u = x + a * d, w = y + b * d; let k = rnd(v.id, a + 2 * b + 5); for (let q = -6; q <= 6; q++) for (let p = -6; p <= 6; p++) { const i = Math.floor(u + p), j = Math.floor(w + q); if (i > 0 && j > 0 && i < M - 1 && j < M - 1 && g.s.terr[j * M + i] < 3) k++; } if (k > top) { top = k; best = [u, w]; } }
    return v.hole = best;
  }
  const axis = (g, n) => { const o = g.s.nations[n]; return o.axis ??= Math.round((rnd(g.s.seed + n, 77) - .5) * 100) / 100; };   // LINEA の太い道の向き。ほぼ東西
  // 新しい村の場所を、秩序の線の上へ寄せる。[x, y] は村の左上のマス。寄せる線がなければそのまま
  function plan(g, n) {
    if (!g.s.loose) return { o: -1, court: 1, snap: (x, y) => [x, y], score: () => 0 };   // 升目の古い地図は、並べ方を変えない
    const S = sim(), M = S.M, o = g.s.nations[n].order, seats = S.seatsOf(g, n), cap = g.s.villages.find(v => v.n === n && v.castle), hubs = (o === VOID ? seats.map(v => hole(g, v)) : seats.map(v => mid(g, v))), near = (x, y) => { let b = null, t = 1e9; for (const h of hubs) { const d = Math.hypot(h[0] - x, h[1] - y); if (d < t) { t = d; b = h; } } return b; };
    const shy = o === LINEA ? shore(g) : null, c0 = cap && mid(g, cap), turn = o === LINEA ? axis(g, n) : 0;
    return {
      o, court: [1, 1, .3, 1, .2, .5, 1][o],            // 王たちの近くを好む強さの倍率。小さいほど遠くへ伸びる
      snap(x, y) {
        const u = x + 1, w = y + 1, h = near(u, w); if (!h) return [x, y]; let a = u, b = w;
        if (o === CENTRUM && c0) { const dx = u - c0[0], dy = w - c0[1], d = Math.hypot(dx, dy); if (d < 1) return [x, y]; const k = d < 13 ? 8 : 16, t = Math.round(Math.atan2(dy, dx) / TAU * k) / k * TAU; a = c0[0] + Math.cos(t) * d; b = c0[1] + Math.sin(t) * d; }
        else if (o === ORBIS) { const dx = u - h[0], dy = w - h[1], d = Math.hypot(dx, dy) || 1, r = RULE.orb + Math.max(0, Math.round((d - RULE.orb) / RULE.ring)) * RULE.ring; a = h[0] + dx / d * r; b = h[1] + dy / d * r; }
        else if (o === GRID) { const L = RULE.lattice; return [Math.round(x / L) * L, Math.round(y / L) * L]; }
        else if (o === VOID) { const dx = u - h[0], dy = w - h[1], d = Math.max(Math.abs(dx), Math.abs(dy)) || 1, r = RULE.first + Math.max(0, Math.round((d - RULE.first) / RULE.ring)) * RULE.ring; if (Math.abs(dx) > Math.abs(dy)) a = h[0] + Math.sign(dx) * r; else b = h[1] + Math.sign(dy) * r; }
        return [Math.round(a - 1), Math.round(b - 1)];
      },
      // 点の上乗せ。null なら、そこには作らない。kin は4マス以内の自国の村の数
      score(x, y, kin) {
        const u = x + 1, w = y + 1;
        if (o === LINEA) { let k = 0; const d = shy[y * M + x]; if (d < 9) k = 34 - Math.abs(d - 2.5) * 8; if (c0) { const p = Math.abs(-Math.sin(turn) * (u - c0[0]) + Math.cos(turn) * (w - c0[1])); if (p < 4) k = Math.max(k, 38 - p * 7); } return Math.max(0, k); }
        if (o === RHIZOMA) return kin > 1 ? -30 : kin ? 4 : 18;
        if (o === VOID) for (const h of hubs) if (Math.max(Math.abs(u - h[0]), Math.abs(w - h[1])) < RULE.hole + 1) return null;
        return 0;
      },
    };
  }
  // 川、水辺、山のふもとまでのマス数(9まで)
  function shore(g) {
    if (g.shore?.v === g.version) return g.shore.d; const M = M_(), t = g.s.terr, d = new Uint8Array(M * M).fill(9); let edge = []; for (let c = 0; c < M * M; c++) if (t[c] > 6 || t[c] === 3 || t[c] === 4) { d[c] = 0; edge.push(c); }
    for (let k = 1; k < 9; k++) { const next = []; for (const c of edge) for (const e of [c % M ? c - 1 : -1, c % M < M - 1 ? c + 1 : -1, c - M, c + M]) if (e >= 0 && e < M * M && d[e] > k) { d[e] = k; next.push(e); } edge = next; }
    g.shore = { v: g.version, d }; return d;
  }
  // 模様の中心。近くに王たちの城がなければ、その村が自分で新しい円や空白を開く
  function hubOf(g, v) {
    const S = sim(), o = g.s.nations[v.n].order, [x, y] = mid(g, v), at = (p, own = 0) => [Math.round(p[0] * CELL), Math.round(p[1] * CELL), own], far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (o === CENTRUM) { const c = g.s.villages.find(q => q.n === v.n && q.castle); if (c && far(mid(g, c), [x, y]) < 40) return at(mid(g, c)); }
    if (o === ORBIS || o === VOID) { let b = null, t = 23; for (const q of S.seatsOf(g, v.n)) { const p = o === VOID ? hole(g, q) : mid(g, q), d = far(p, [x, y]); if (d < t) { t = d; b = p; } } if (b) return at(b); for (const q of g.s.villages) if (q !== v && q.n === v.n && q.order === o && q.hub?.[2]) { const p = [q.hub[0] / CELL, q.hub[1] / CELL], d = far(p, [x, y]); if (d < 8) return [q.hub[0], q.hub[1], 1]; } }
    return at([x, y], 1);
  }
  const adopt = (g, v) => { v.order = g.s.nations[v.n].order; v.hub = hubOf(g, v); };
  // 征服: 町はそのまま残り、日がたつにつれて、取った国の秩序の家へ1軒ずつ建て替わる
  function seize(g, v, n) {
    const was = { o: v.order ?? g.s.nations[v.n].order, hub: v.hub }; v.n = n; if (v.was && v.was.o === g.s.nations[n].order) { v.was = was; v.turn = 100 - (v.turn || 0); } else { v.was = was; v.turn = 0; } adopt(g, v); if (was.o === v.order) { delete v.was; delete v.turn; v.hub = was.hub || v.hub; }
  }
  const stepTurn = v => { if (v.was && !v.siege && (v.turn = (v.turn || 0) + 100 / RULE.turn) >= 100) { delete v.was; delete v.turn; return true; } return false; };
  const grid = (g, v) => (v.order ?? g.s.nations[v.n].order) === GRID;
  function restore(g) { const s = g.s; if (s.nations.some(n => n.order === undefined)) dress(s); for (const v of s.villages) { if (v.order === undefined) adopt(g, v); if (!v.was && v.level > TOP[v.order]) { v.level = TOP[v.order]; v.build = 0; } } }

  /* ---------- 城壁の形 ---------- */
  // 王たちの居住地(中心)を囲む線。秩序ごとに形が違う。R は中心から線までのマス数。どの形も、縦横 -R〜R+1 マスの中に収まる
  // CENTRUM 星形、ORBIS 円、LINEA 横に長い丸角、GRID 正方形、LUMEN ところどころ途切れた不ぞろいな多角形、RHIZOMA 波打つ輪、VOID 二重の正方形
  const forts = new Map();
  function fort(o, R) {
    const key = o * 100 + R, old = forts.get(key); if (old) return old; const H = R + .5, W = 2 * R + 2, P = [], fit = v => Math.max(-H, Math.min(H, v)), polar = (t, r) => P.push([fit(Math.cos(t) * r), fit(Math.sin(t) * r)]);
    if (o === CENTRUM) for (let k = 0; k < 16; k++) polar(k / 16 * TAU, k % 2 ? H * .86 : k % 4 ? H * 1.27 : H);
    else if (o === ORBIS) for (let k = 0, n = Math.max(28, R * 6); k < n; k++) polar(k / n * TAU, H);
    else if (o === LINEA) { const h = Math.round(H * .74 - .5) + .5, q = h * .8; for (const [x, y, a] of [[H - q, h - q, 0], [q - H, h - q, 1], [q - H, q - h, 2], [H - q, q - h, 3]]) for (let k = 0; k <= 8; k++) { const t = (a + k / 8) * PI / 2; P.push([x + Math.cos(t) * q, y + Math.sin(t) * q]); } }
    else if (o === LUMEN) for (let k = 0; k < 11; k++) polar((k + rnd(k, 91) * .5) / 11 * TAU, H * (.86 + rnd(k, 92) * .26));
    else if (o === RHIZOMA) for (let k = 0, n = Math.max(40, R * 6); k < n; k++) { const t = k / n * TAU; polar(t, H * (.90 + .10 * Math.sin(5 * t + .6) + .05 * Math.sin(3 * t))); }
    else P.push([-H, -H], [H, -H], [H, H], [-H, H]);
    const pts = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]))); for (let k = 0; k < n; k++) pts.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, !k && P.length < 20]); });
    const has = (x, y) => { let r = false; x /= 1 + .2 / H; y /= 1 + .2 / H; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
    const full = new Uint8Array(W * W), rim = new Uint8Array(W * W), tower = new Uint8Array(W * W), segs = new Map(), at = (i, j) => i >= 0 && j >= 0 && i < W && j < W && full[j * W + i]; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) full[j * W + i] = has(i - H, j - H) ? 1 : 0;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (full[j * W + i]) { let e = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (!at(i + a, j + b)) e = 1; rim[j * W + i] = e; }
    const near = (x, y) => { let b = 0, t = 1e9; const u = Math.round(x + H), w = Math.round(y + H); for (let j = Math.max(0, w - 2); j <= Math.min(W - 1, w + 2); j++) for (let i = Math.max(0, u - 2); i <= Math.min(W - 1, u + 2); i++) if (rim[j * W + i]) { const d = Math.hypot(i - H - x, j - H - y); if (d < t) { t = d; b = j * W + i; } } return b; };
    let walk = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], k = near((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), sharp = p[2] && o !== LUMEN; if (sharp || ++walk % 7 === 0) { tower[near(p[0], p[1])] = 1; p.tower = true; walk = 0; } if (!segs.has(k)) segs.set(k, []); segs.get(k).push([p, q]); });
    if (o === LUMEN) for (const k of segs.keys()) if (!tower[k] && rnd(k, 93 + R) < .22) rim[k] = 0;   // 印象派の点のように、壁が途切れる
    const r = { W, full, rim, tower, segs }; forts.set(key, r); return r;
  }
  // LINEA は、川、水辺、山のふもと、国を貫く太い道に寄りかかる。そのどれからも遠い村は、大きな村(3段階)で止まる
  function lined(g, v) { const M = M_(), d = shore(g), x = v.cell % M, y = v.cell / M | 0; for (let b = -1; b < 3; b++) for (let a = -1; a < 3; a++) if (d[Math.max(0, Math.min(M - 1, y + b)) * M + Math.max(0, Math.min(M - 1, x + a))] < 4) return true; if (v.castle || v.keep) return true; return trunk(g, v.n, x + 1, y + 1) < 4 || (g.s.ways || []).some(w => w.royal && w.n === v.n && w.cells.some(c => Math.hypot(c % M - x, (c / M | 0) - y) < 4)); }
  // LINEA の国を貫く太い道。都の手前を通ってほぼ東西へ伸び、山と水をよけてゆるく曲がる。{ p 点の列(地図の単位), at 道のり, L 長さ }
  function trunkOf(g, n) {
    const c = g.s.villages.find(v => v.n === n && v.castle && (v.order ?? g.s.nations[n].order) === LINEA); if (!c) return null; const T_ = g.trunks ||= new Map(), old = T_.get(n); if (old?.c === c.cell && old.terr === g.s.terr) return old;
    const M = M_(), t = g.s.terr, [u, w] = mid(g, c), a = axis(g, n), X = Math.cos(a), Y = Math.sin(a), S = 38, W = 7, at = (k, o) => [u + X * k * 1.5 - Y * o, w + Y * k * 1.5 + X * o], price = (k, o) => { const [x, y] = at(k, o), h = x < 2 || y < 2 || x >= M - 2 || y >= M - 2 ? 9 : t[(y | 0) * M + (x | 0)]; return (h === 0 ? 0 : h === 1 ? .3 : h === 2 ? 1 : h === 3 || h === 4 ? 14 : 6) + Math.abs(o - 3.2) * .16 + (Math.hypot(x - u, y - w) < 3 ? 40 : 0); };
    const way = d => { let cost = new Map([[3, 0]]); const prev = []; for (let k = 1; k <= S; k++) { const next = new Map(), from = new Map(); for (const [o, q] of cost) for (const e of [-1, 0, 1]) { const z = o + e; if (z < -W || z > W + 3) continue; const v = q + price(k * d, z) + Math.abs(e) * .9; if (!(next.get(z) <= v)) { next.set(z, v); from.set(z, o); } } prev.push(from); cost = next; } let o = [...cost].sort((p, q) => p[1] - q[1])[0][0]; const l = []; for (let k = S; k > 0; k--) { l.push(at(k * d, o)); o = prev[k - 1].get(o); } return l; };
    let p = [...way(-1), at(0, 3), ...way(1).reverse()].map(q => q.map(e => e * CELL)); for (let k = 0; k < 10; k++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4] : q);
    const far = [0]; for (let i = 1; i < p.length; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const r = { c: c.cell, terr: t, p, at: far, L: far[far.length - 1], id: 777 + n * 5003, off: 10 }; T_.set(n, r); return r;
  }
  // 王たちが移ったあとに残る、幅の広い石畳の道。通ったマスをならした線
  const ROYAL = 17;   // 道幅(石畳と縁石)。ふつうの石畳の約3倍
  function royals(g) {
    const M = M_(), memo_ = (g.back || g).royalWays ||= new Map(), l = []; for (const w of g.s.ways || []) if (w.royal && w.cells.length > 1) {
      let o = memo_.get(w.id); if (!o || o.k !== w.cells.length || o.e !== w.cells[w.cells.length - 1]) {
        const c = w.cells.map(c => [(c % M + .5) * CELL, ((c / M | 0) + .5) * CELL]), p = c.map((_, i) => { const k = Math.min(5, i, c.length - 1 - i); let x = 0, y = 0; for (let j = i - k; j <= i + k; j++) { x += c[j][0]; y += c[j][1]; } return [x / (2 * k + 1), y / (2 * k + 1)]; }), at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
        memo_.set(w.id, o = { id: w.id, n: w.n, p, at, k: w.cells.length, e: w.cells[w.cells.length - 1] });
      } l.push(o); } return l;
  }
  function trunk(g, n, x, y) { const l = trunkOf(g, n); if (!l) return 99; let d = 1e9; for (const q of l.p) d = Math.min(d, Math.hypot(q[0] / CELL - x, q[1] / CELL - y)); return d; }
  // 太い道のうち、いま町のある所まで。look.js が描く
  function avenues(g) {
    const out = []; for (const o of g.s.nations) { const l = o && o.order === LINEA && o.alive !== false && trunkOf(g, o.id); if (!l) continue; let a = 1e9, b = -1; for (const v of g.s.villages) if (v.n === o.id && !v.was) { const [x, y] = mid(g, v), r = (3.6 + (v.keep ? 3 : 0)); l.p.forEach((q, i) => { if (Math.hypot(q[0] / CELL - x, q[1] / CELL - y) < r) { a = Math.min(a, i); b = Math.max(b, i); } }); } if (b > a) out.push({ n: o.id, p: l.p.slice(a, b + 1), at: l.at.slice(a, b + 1), a, b }); } return out;
  }
  const capAt = (g, v) => (v.order ?? 0) === LINEA && !lined(g, v) ? 3 : TOP[v.order ?? 0];
  const round = o => o !== undefined && o !== GRID;       // 正方形でない城壁

  /* ---------- 見た目: 家の置き場所 ---------- */
  // 段階1〜12の、町でいちばん高い建物の階数。中心から離れるほど低くなる。象徴の建物は数えない
  const FLOORS = [[1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9], [1, 1, 1, 2, 2, 3, 3, 4, 4], [1, 1, 1, 2, 2, 3, 3, 4, 4], [1, 1, 1, 2, 2, 3, 4, 5, 7, 9, 10, 12], [1, 1, 1, 2, 2, 3, 3, 3], [1, 1, 1, 2, 2, 3, 3, 4, 5, 6], [1, 1, 1, 2, 3, 3, 4, 4, 5, 6]];
  const TOP = FLOORS.map(l => l.length), ripe = (o, l) => l < 4 ? l : Math.min(12, Math.round(3 + (l - 3) * 9 / (TOP[o] - 3))), lushOf = v => ripe(v.order ?? 0, Math.min(v.level, TOP[v.order ?? 0]));   // 秩序ごとの発展の上限。ripe は、その上限を12としたときの育ち具合(広場、並木、施設、象徴の目安)
  const HIGH = 6, tallAt = (o, l) => FLOORS[o][Math.min(l, TOP[o]) - 1] >= HIGH, tall = v => tallAt(v.order ?? 0, v.level);   // 6階以上の町は、棟の間隔と道幅を広げる
  const MODEL = { h: [1, 2, 3, 4, 5, 6, 7, 9], t: [3, 4, 5, 6], g: [4, 5, 7, 9, 10, 12] }, fit = (k, f) => MODEL[k].reduce((a, b) => b <= f ? b : a);
  function storey(o, level, d, dice) { const top = FLOORS[o][Math.min(TOP[o], level) - 1], l = ripe(o, Math.min(TOP[o], level)), low = Math.min(top, l < 7 ? 1 : l < 10 ? 2 : 3), k = Math.max(0, Math.min(1, (d - .15) / .8)) * (o === GRID ? .6 : 1); return Math.max(1, Math.min(top, Math.round(top - (top - low) * k + (dice - .5) * 1.2))); }
  // となり合う、同じ国の7段階以上の村を結ぶ。7〜8段階は1つ、9段階からは3つまで。間のマスも家で埋まり、道は路地になる
  function links(g) {
    const kin = new Map(), l = g.s.villages.filter(v => lushOf(v) > 6 && !v.was && (v.order !== undefined)), at = new Map(l.map(v => [v, mid(g, v)]));
    for (const v of l) { const [x, y] = at.get(v), n = l.filter(q => q !== v && q.n === v.n).map(q => [Math.hypot(at.get(q)[0] - x, at.get(q)[1] - y), q]).filter(q => q[0] < 9.5).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, lushOf(v) < 9 ? 2 : 4); for (const [, q] of n) { for (const [a, b] of [[v, q], [q, v]]) { if (!kin.has(a)) kin.set(a, new Set()); kin.get(a).add(b); } } }
    return kin;
  }
  const Q = 2, WIDE = [0, 2.6, 4.4, 5, 5.8, 7], reachOf = v => (1.2 + v.level * .26 + (v.keep === 3 ? 1.6 : v.keep ? .9 : 0)) * CELL;
  let mask = null, memo = { g: null, sign: 0, rows: [], mark: null, day: -1, version: -1 }, job = null, due = 0;
  const point = ([, p, q, r], t) => [0, 1].map(k => p[k] * (1 - t) ** 2 + q[k] * 2 * t * (1 - t) + r[k] * t * t);
  // 村 v の、秩序 o の家の候補。{ x, y, a 向き, k 種類, d 中心からの近さ0〜1, h 乱数の種 }。中心に近い順に返す
  function slots(g, v, o, hub, lines, kin) {
    const M = M_(), [mx, my] = mid(g, v), cx = mx * CELL, cy = my * CELL, R0 = reachOf(v) * [1, 1.05, 1.25, 1.02, 1.5, 1.2, 1.05][o], rival = g.s.villages.filter(q => q !== v && q.n === v.n && q.order === o && q.hub && hub && (q.hub[0] !== hub[0] || q.hub[1] !== hub[1]) && Math.abs(q.cell % M - v.cell % M) < 11 && Math.abs((q.cell / M | 0) - (v.cell / M | 0)) < 11).map(q => mid(g, q).map(p => p * CELL)), arms = [...kin || []].map(q => mid(g, q).map((p, k) => p * CELL - [cx, cy][k])), R = arms.reduce((r, [a, b]) => Math.max(r, Math.hypot(a, b) / 2 + 18), R0), l = [], [hx, hy, own] = hub || [cx, cy, 1];
    const add = (x, y, a, id, k = 'h', near = 1) => {
      const u = x - cx, w = y - cy; let d = Math.hypot(u, w) / R0; if (o < 2 || o === VOID) { const m = Math.hypot(u, w) * .8 - 4; for (const [p, q] of rival) if (Math.hypot(x - p, y - q) < m) return; } if (d > 1) { let ok = false; for (const [p, q] of arms) { const t = (u * p + w * q) / (p * p + q * q); if (t > 0 && t < .56 && Math.abs(u * q - w * p) / Math.hypot(p, q) < R0 * .72) ok = true; } if (!ok) return; d = 1; } l.push({ x, y, a, k, d, z: d * near, h: id | 0 });
    };
    // 4段階から、道に面した家が先に並ぶ
    if (v.level > 3 && o !== LINEA && o !== GRID && (o !== ORBIS || v.level < 7)) for (const p of lines) if (!p.river) for (const [x, y, a, w, id] of p) if (Math.abs(x - cx) < R + 12 && Math.abs(y - cy) < R + 12) for (const e of [-1, 1]) { const f = w + 5; add(x - Math.sin(a) * f * e, y + Math.cos(a) * f * e, a, id * 31 + e, 'h', v.level < 7 || o === LUMEN || o === RHIZOMA ? .5 : 1.15); if (l.length) l[l.length - 1].road = 1; }
    const far = Math.hypot(cx - hx, cy - hy);
    if (o === CENTRUM) {
      const base = Math.max(0, Math.floor((far - R - 14) / 11)), end = Math.ceil((far + R) / 11);
      for (let k = base; k <= end; k++) { const r = 14 + k * 11, n = 8 * 2 ** Math.max(0, Math.ceil(Math.log2(r / 46))), at = Math.atan2(cy - hy, cx - hx) / TAU * n, w = far < R ? n : Math.ceil(Math.asin(Math.min(1, R / far)) / TAU * n) + 1; for (let j = Math.floor(at - w); j <= at + w; j++) { if (far < R && j < at - n / 2) continue; const t = j / n * TAU, c = Math.cos(t), s = Math.sin(t); for (const e of [-1, 1]) add(hx + c * r - s * 7.2 * e, hy + s * r + c * 7.2 * e, t, k * 977 + ((j % n + n) % n) * 31 + e, rnd(k * 977 + ((j % n + n) % n) * 31, 9) < .05 ? 's' : 'h'); } }
    } else if (o === ORBIS) {
      for (let k = Math.max(0, Math.floor((far - R - 16) / 24)); 16 + k * 24 <= far + R; k++) { const r = 16 + k * 24, n = Math.floor(TAU * r / 11); for (let j = 0; j < n; j++) { if (j % Math.max(4, Math.round(n / 4)) === (k * 2) % 4) continue; const t = j / n * TAU; add(hx + Math.cos(t) * r, hy + Math.sin(t) * r, t + PI / 2, hx * 7 + hy * 13 + k * 977 + j * 31); if (v.level > 4 && j % 7) add(hx + Math.cos(t) * (r + 8.8), hy + Math.sin(t) * (r + 8.8), t + PI / 2, hx * 7 + hy * 13 + k * 977 + j * 31 + 500009, 'h', 1.1); } }
      if (own && v.level < 4) add(hx, hy, 0, 1, 'basin');
    } else if (o === LINEA) {
      for (const p of lines) for (const [x, y, a, w, id] of p) if (Math.abs(x - cx) < R + 40 && Math.abs(y - cy) < R + 40) for (const e of [-1, 1]) for (let q = 0; q < (v.level > 8 ? 4 : v.level > 6 ? 3 : v.level > 4 ? 2 : 1); q++) { const f = w + 5.4 + q * (v.level > 8 ? 11.6 : 13.5); add(x - Math.sin(a) * f * e, y + Math.cos(a) * f * e, a, id * 31 + e + q * 7); }
    } else if (o === GRID) {
      const L = 24, b = CELL; for (let j = Math.floor((cy - R - b) / L); j * L + b <= cy + R; j++) for (let i = Math.floor((cx - R - b) / L); i * L + b <= cx + R; i++) add(i * L + b, j * L + b + 3, 0, i * 977 + j, 'g');
    } else if (o === LUMEN) {
      // 大きく育つと、中心から旧市街になる。家は、ゆるく曲がる細い路地に沿って、背中合わせに肩を寄せて並ぶ
      const old = Math.max(0, Math.min(1, (v.level - 3) / 6)), P = 21.5, bow = (u, w) => [u + 9 * Math.sin(w / 47) + 5 * Math.sin(w / 21 + 1), w + 9 * Math.sin(u / 57) + 4 * Math.sin(u / 25 + 2)];
      if (old) for (let j = Math.floor((cy - R - 14) / P); j * P <= cy + R + 14; j++) for (let i = Math.floor((cx - R - 14) / 10.8); i * 10.8 <= cx + R + 14; i++) { const lot = Math.floor((i + (rnd(j, 71) * 7 | 0)) / 7), gate = (i + (rnd(j, 71) * 7 | 0)) - lot * 7; if (!gate) continue; for (const e of [0, 1]) { const h = i * 1954 + j * 14 + e, u = i * 10.8 - gate * .35, [x, y] = bow(u, j * P + e * 8.7), d = Math.hypot(x - cx, y - cy) / R, a = Math.atan2(9 / 57 * Math.cos(u / 57) + 4 / 25 * Math.cos(u / 25 + 2), 1); if (d < old * (.8 + .3 * rnd(lot * 31 + j, 72)) && rnd(h, 73) > .04) add(x, y, a, h, rnd(h, 74) < .012 ? 's' : 'h'); } }
      const L = 9.6; for (let j = Math.floor((cy - R) / L); j * L <= cy + R; j++) for (let i = Math.floor((cx - R) / L); i * L <= cx + R; i++) { const h = i * 977 + j, x = (i + .15 + .7 * rnd(h, 1)) * L, y = (j + .15 + .7 * rnd(h, 2)) * L, d = Math.hypot(x - cx, y - cy) / R; if (rnd(h, 3) < .95 - d * d * .95) add(x, y, rnd(h, 4) * PI, h, 'd'); }
    } else if (o === RHIZOMA) {
      const L = 32; for (let j = Math.floor((cy - R) / L) - 1; j * L <= cy + R; j++) for (let i = Math.floor((cx - R) / L) - 1; i * L <= cx + R; i++) { const h = i * 977 + j, x = (i + .2 + .6 * rnd(h, 1)) * L, y = (j + .2 + .6 * rnd(h, 2)) * L, n = 3 + (rnd(h, 3) * 3 | 0), t0 = rnd(h, 4) * TAU; add(x, y, 0, h, 'y'); for (let k = 0; k < n; k++) { const t = t0 + k / n * TAU, r = 9 + rnd(h, 5 + k) * 2.5; add(x + Math.cos(t) * r, y + Math.sin(t) * r, t + PI / 2 + (rnd(h, 15 + k) - .5) * .7, h * 7 + k); } }
      if (v.level > 4) { const L = 13; for (let j = Math.floor((cy - R) / L); j * L <= cy + R; j++) for (let i = Math.floor((cx - R) / L); i * L <= cx + R; i++) { const h = i * 977 + j + 70001; if (rnd(h, 1) < [.3, .45, .6, .7, .75, .8, .85, .85][v.level - 5]) add((i + .2 + .6 * rnd(h, 2)) * L, (j + .2 + .6 * rnd(h, 3)) * L, rnd(h, 4) * PI, h, 'h', 1.4); } }
    } else {
      const e0 = own ? gap(lushOf(v)) : RULE.hole * CELL + 7; for (let k = Math.max(0, Math.floor((Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) - R - e0) / 18)); e0 + k * 18 <= Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) + R; k++) { const e = e0 + k * 18, n = Math.floor((e - 8) / 10.6); for (let q = 0; q < 4; q++) { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; for (let i = -n; i <= n; i++) if (i % 9 !== (k * 4) % 9 - 4) add(hx + c * e - s * i * 10.6, hy + s * e + c * i * 10.6, c ? PI / 2 : 0, hx * 7 + hy * 13 + k * 977 + q * 211 + i * 3); add(hx + (c - s) * e, hy + (s + c) * e, 0, k * 977 + q, 's'); } }
    }
    return l.sort((a, b) => (a.k === 'd') - (b.k === 'd') || a.z - b.z);
  }
  // 道と川に沿った点の列。[x, y, 向き, 道の半分の幅, 番号]
  function spines(g, lane) {
    const S = sim(), M = S.M, s = g.s, R = g.road, out = [], boss = new Map(s.villages.map(v => [v.id, v])), mine = c => { const v = boss.get(s.land[c]); return v && (v.level > 3 || v.order === LINEA || v.was?.o === LINEA); }, bank = c => { const v = boss.get(s.land[c]); return v && (v.order === LINEA || v.was?.o === LINEA); }, walk = (f, L, w, id, river) => { const n = Math.max(1, Math.round(L / 10.4)), l = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = f(t), q = f(Math.min(1, t + .02)), z = f(Math.max(0, t - .02)); l.push([p[0], p[1], Math.atan2(q[1] - z[1], q[0] - z[0]), w, id * 13 + i]); } l.river = river; out.push(l); };
    const list = []; for (let c = 0; c < M * M; c++) if (R[c] && mine(c)) list.push(c); const curves = typeof Look !== 'undefined' && list.length ? Look.bends(list, R) : [];
    for (const c of curves) { const L = Math.hypot(c[3][0] - c[1][0], c[3][1] - c[1][1]); if (L > 5) { const i = (c[2][1] / CELL | 0) * M + (c[2][0] / CELL | 0); walk(t => point(c, t), L, (bank(i) ? 3.6 : lane[i] === 1 ? 1.7 : WIDE[lane[i] > 1 ? Math.max(4, c[0]) : c[0]] / 2 + .4) + (lane[i] === 3 ? 4 : lane[i] === 2 ? 2.2 : 0), Math.round(c[2][0] * 3 + c[2][1] * 977)); } }
    for (const { a, b, w } of rivers(g)) { const c = (Math.min(M - 1, b[1] / CELL | 0)) * M + Math.min(M - 1, b[0] / CELL | 0); if ([0, 2, -2, 2 * M, -2 * M].some(d => bank(c + d))) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (rnd(Math.round(b[0] * 3 + b[1] * 977), 5) < L / 10.4) walk(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], L, w / 2 + 2.5, Math.round(b[0] * 3 + b[1] * 977), true); } }
    return out;
  }
  // 川。細かいぎざぎざをならした線。look.js も同じ線で描く。{ a, b 両端, w 幅, next 下流 }
  function rivers(g) {
    if (g.map.flow_) return g.map.flow_; const M = M_(), N = g.map.N, k = N / (M * CELL), p = v => (v + .5) / k, l = g.map.rivers.map(([x, y, u, v, f]) => ({ i: y * N + x, j: v * N + u, f, w: Math.min(11, 2.6 + 2.5 * Math.log2(f + .3)) })), P = new Map(), by = new Map(l.map(r => [r.i, r])), up = new Map();
    for (const r of l) { for (const c of [r.i, r.j]) if (!P.has(c)) P.set(c, [p(c % N), p(c / N | 0)]); if (!(up.get(r.j)?.f >= r.f)) up.set(r.j, r); }
    for (let n = 0; n < 14; n++) { const next = new Map(); for (const [c, q] of P) { const d = by.get(c), u = up.get(c); if (!d || !u) { next.set(c, q); continue; } const a = P.get(d.j), b = P.get(u.i); next.set(c, [q[0] * .5 + (a[0] + b[0]) * .25, q[1] * .5 + (a[1] + b[1]) * .25]); } for (const [c, q] of next) P.set(c, q); }
    for (const r of l) { r.a = P.get(r.i); r.b = P.get(r.j); r.next = by.get(r.j); r.head = !up.has(r.i) || up.get(r.i) !== undefined && !up.get(r.i); } return g.map.flow_ = l;
  }
  const CSIZE = { school: [1, .62], bath: [.94, .64], theatre: [1.05, .95], library: [.96, .78], green: [.68, .34], cafe: [.5, .5], clock: [.3, .3], gatehouse: [.7, .3], arbor: [.55, .55], obelisk: [.3, .3], pergola: [.76, .3], play: [.6, .4] };
  const CIVIC = [
    [['school', 7], ['clock', 7], ['bath', 8], ['library', 9], ['theatre', 10], ['statue', 11]], [['arbor', 7], ['bath', 7], ['school', 8], ['theatre', 9], ['library', 11]], [['cafe', 7], ['school', 8], ['clock', 8], ['bath', 9], ['theatre', 10], ['library', 11]], [['school', 7], ['play', 7], ['green', 8], ['library', 9], ['theatre', 11]],
    [['cafe', 6], ['cafe', 7], ['school', 8], ['pergola', 8], ['theatre', 9], ['bath', 10], ['cafe', 10]], [['arbor', 6], ['green', 7], ['play', 7], ['school', 8], ['pergola', 9], ['theatre', 10], ['library', 11]], []]; CSIZE.statue = [.3, .3];
  const THIN = [.30, .42, .62, .62, .78, .92];
  // 広場、噴水、市場、公園、並木、象徴。家より先に場所を取る。ground は地面に塗る形 { k 種類, f 形, x, y, a 向き, w, d, o 秩序, h 乱数の種 }
  const gap = level => level < 7 ? 18 : level < 10 ? 25 : 32;   // 村が自分で開いた空白の、最初の家までの距離。育つほど広い
  function* open(g, { out, ground, kin, lines, free, fill, SIZE }) {
    const S = sim(), M = S.M, s = g.s, vs = s.villages.filter(v => lushOf(v) > 2 && !v.was), seen = new Set(), marks = [], made = [], ROOM = { theatre: 13, library: 11, bath: 9, school: 7, clock: 7, gatehouse: 7, obelisk: 7 };
    const alone = (name, v) => { const m = mid(g, v); return !ROOM[name] || !made.some(q => q[0] === name && q[1] === v.n && Math.hypot(q[2][0] - m[0], q[2][1] - m[1]) < ROOM[name]); };   // 大きな施設は、近くの町どうしで1つを分け合う
    const thing = (name, x, y, v, n = -1, small) => out.push({ name: '/' + name, x, y, n, s: v.id, small }), pick = (l, h, k) => l[rnd(h, k) * l.length | 0];
    const find = (v, w, d, a, from = 0) => { const [mx, my] = mid(g, v), R = reachOf(v) * .85; for (const r of [0, 7, 14, 21, 29, 37, 46]) { if (r < from || r > R) continue; const t0 = rnd(v.id, 201 + from) * TAU; for (let k = 0; k < (r ? 8 : 1); k++) { const x = mx * CELL + Math.cos(t0 + k * PI / 4) * r, y = my * CELL + Math.sin(t0 + k * PI / 4) * r; if (free(x, y, a, [w, d])) return [x, y]; } } return null; };
    const lay = (v, k, f, w, d, a = 0, from = 0) => { const p = find(v, w, d, a, from); if (!p) return null; fill(p[0], p[1], a, [w, d]); ground.push({ k, f, x: p[0], y: p[1], a, w, d, o: v.order, h: v.id * 31 + (w | 0), s: v.id }); return p; };
    const tree = (x, y, v, h) => thing('y' + (rnd(h, 64) * 4 | 0), x, y, v, pick(LIST[v.order].tree, h, 65), true);
    // VOID の空白: 砂、白い石、細い水、水鏡へ
    const voids = new Map(); for (const v of s.villages) if (v.order === VOID && v.hub && !v.was) { const k = v.hub[0] + ',' + v.hub[1]; if (!(voids.has(k) && lushOf(voids.get(k)) >= lushOf(v))) voids.set(k, v); }
    for (const v of voids.values()) if (lushOf(v) > 2) { const e = v.hub[2] ? gap(lushOf(v)) - 7 : RULE.hole * CELL - 5; fill(v.hub[0], v.hub[1], 0, [e * 2, e * 2]); ground.push({ k: lushOf(v) > 10 ? 'mirror' : lushOf(v) > 8 ? 'rill' : lushOf(v) > 5 ? 'white' : 'sand', f: 'rect', x: v.hub[0], y: v.hub[1], a: 0, w: e * 2, d: e * 2, o: VOID, h: v.id, s: v.id }); }
    yield;
    // 12段階の象徴は、14マス以内に1つだけ。王の城がある村には建てない
    // 秩序ごとの候補。-1 は秩序の元からの象徴(LUMEN は闘技場)、0〜19 は look.js の MARKS。国の中では、まだ建っていないものから選ぶ
    const BASE = [[35, 24], [33, 29], [47, 14], [23, 21], [38, 32], [37, 30]], CHOICE = [[-1, 4, 0, 18, 1, 2], [-1, 5, 8, 13, 15, 14], [-1, 9, 7, 6, 17, 1], [-1, 11, 10, 3, 2, 15], [-1, 6, 17, 14, 2, 8], [-1, 19, 8, 16, 5], [12, 3, 14, 13, 16]], used = new Map();
    const SPAN = [[26, 14], [26, 20], [36, 28], [38, 30], [28, 34], [33, 20], [24, 16], [50, 9], [39, 22], [44, 32], [17, 15], [34, 21], [35, 33], [29, 32], [29, 36], [33, 14], [24, 24], [42, 30], [46, 28], [27, 24]];
    for (const v of vs.filter(v => lushOf(v) > 11 && !v.keep).sort((a, b) => a.id - b.id)) {
      const [x, y] = mid(g, v), L = LIST[v.order]; if (marks.some(m => m.n === v.n && Math.hypot(m.x - x, m.y - y) < 12)) continue; const list = CHOICE[v.order], had = used.get(v.n) || []; used.set(v.n, had); const from = rnd((s.seed || 0) + v.n * 7 + v.order, 841) * list.length | 0, tries = list.map((_, k) => list[(k + from) % list.length]).sort((a, b) => had.filter(q => q === a).length - had.filter(q => q === b).length);
      for (const kind of tries.slice(0, 3)) {
        const [w, d] = kind < 0 ? BASE[v.order] : SPAN[kind], f = v.order === ORBIS || v.order === LUMEN || v.order === RHIZOMA ? 'oval' : 'rect', c = v.order === ORBIS && v.hub?.[2] && w < 34 && free(v.hub[0], v.hub[1], 0, [w, d]) ? [v.hub[0], v.hub[1]] : null; if (c) fill(c[0], c[1], 0, [w + 2, d + 2]); const p = c || lay(v, 'plaza', f, w + 12, d + 14) || lay(v, 'plaza', f, w + 3, d + 4); if (!p) continue; marks.push({ n: v.n, x, y }); seen.add(v.id); had.push(kind);
        if (kind < 0) thing('L' + v.order, p[0], p[1] - 2, v, (L.old || L.roof)[0]); else out.push({ name: '*' + kind, x: p[0], y: p[1], n: (L.old || L.roof)[0], s: v.id }); if (v.order !== LINEA && v.order !== VOID) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tree(p[0] + a * (w / 2 + 2.6), p[1] + b * (d / 2 + 4), v, v.id * 7 + a + 3 * b); break;
      }
    }
    yield;
    yield 'build';
    // 並木道: 7段階から、大きな道の両側に街路樹、9段階から街灯も。LINEA の川には舟
    const stout = vs.filter(v => lushOf(v) > 6), slim = { [LUMEN]: 1 };
    for (const p of lines) for (const [x, y, a, w, id] of p) {
      if (p.river) { if (rnd(id, 216) < .09) { const v = vs.find(v => v.order === LINEA && lushOf(v) > 4 && Math.hypot(...mid(g, v).map((p, k) => p * CELL - [x, y][k])) < reachOf(v) * 1.2); if (v) thing('boat', x, y + 1, v, LIST[LINEA].roof[0], true); } continue; }
      if (w < 4 && rnd(id, 220) > .4) continue; const v = stout.find(v => { const [mx, my] = mid(g, v); return Math.hypot(mx * CELL - x, my * CELL - y) < reachOf(v) * 1.1; }); if (!v || w < 4 && lushOf(v) < 8 || (v.order === LINEA && v.level < 8 || v.order === GRID && v.level < 10) && rnd(id, 222) > .16) continue;
      for (const e of [-1, 1]) { const f = w < 4 ? w + 1.2 : w - 1, X = x - Math.sin(a) * f * e, Y = y + Math.cos(a) * f * e; if (lushOf(v) > 8 && id % 3 === 1) thing('lamp', X, Y, v, -1, true); else thing('i' + ((slim[v.order] && id % 2 ? 2 : 0) + (rnd(id * 5 + e, 64) * 2 | 0)), X, Y + .5, v, pick(LIST[v.order].tree, id * 5 + e, 65), true); }
    }
    yield;
    for (const v of vs) {
      const o = v.order, L = LIST[o], h = v.id * 131, lv = lushOf(v), l = kin.get(v), lead = !l || [...l].every(q => lushOf(q) < lv || lushOf(q) === lv && q.id > v.id), f = [, 'oval', , , 'blob', 'blob'][o] || 'rect', shape = o === CENTRUM ? 'oval' : f; if (o === VOID) { if (lv > 6) for (const [k, [name, from]] of [['school', 7], ['obelisk', 8], ['bath', 8], ['gatehouse', 9], ['library', 10], ['theatre', 11]].entries()) if (lv >= from && (ROOM[name] ? alone(name, v) : lead || rnd(h + k, 217) < .4)) { const [w, d] = CSIZE[name], p = lay(v, 'plaza', 'rect', w * CELL + 4, d * CELL * 1.25 + 4, 0, 7 + k * 7 % 22); if (p) made.push([name, v.n, mid(g, v)]), thing(name, p[0], p[1] - 1, v, pick(L.roof, h + k, 218)); } continue; }
      if (seen.has(v.id)) { if (lv > (o === GRID ? 10 : 9)) park(v); continue; }
      if (lv === 3) { const p = find(v, 9, 8, 0); if (!p) continue; fill(p[0], p[1], 0, [9, 8]); if (o === ORBIS) ground.push({ k: 'pool', f: 'oval', x: p[0], y: p[1], a: 0, w: 11, d: 9, o, h, s: v.id }); else if (o === LUMEN || o === RHIZOMA) { ground.push({ k: 'lawn', f: 'blob', x: p[0], y: p[1], a: 0, w: 13, d: 11, o, h, s: v.id }); tree(p[0], p[1], v, h); tree(p[0] + 4, p[1] + 2, v, h + 1); } else thing(o === CENTRUM ? 'bell' : o === LINEA ? 'mill' : 'barn', p[0], p[1], v, L.roof[0]); continue; }
      const roof = L.old || L.roof;
      if (lv < 7) { const w = 9 + (lv - 4) * 3, p = lay(v, 'plaza', shape, w * (o === LINEA ? 1.5 : 1), w * (o === LINEA ? .8 : .9)); if (p) thing(lv === 6 && lead ? 'chapel' : lv === 6 && o === ORBIS ? 'basin' : 'well', p[0], p[1] + (lv === 6 ? -1 : 0), v, roof[0]); continue; }
      // 暮らしの場所: 学校、浴場、カフェ、図書館、劇場など。育つほど増える
      for (const [k, [name, from]] of CIVIC[o].entries()) if (lv >= from && (ROOM[name] ? alone(name, v) : lead || rnd(h + k, 217) < .4)) { const [w, d] = CSIZE[name], p = lay(v, 'plaza', 'rect', w * CELL + 4, d * CELL * 1.25 + 5, 0, 7 + k * 7 % 22); if (p) { made.push([name, v.n, mid(g, v)]); thing(name, p[0], p[1] - 1.5, v, pick(roof, h + k, 218)); if (lv > 7) for (const e of [-1, 1]) thing(k % 2 ? 'i' + (k % 4) : 'lamp', p[0] + e * (w * CELL / 2 + 1), p[1] + d * CELL * .62 + 1.5, v, k % 2 ? L.tree[0] : -1, true); } }
      // 市場
      if (lv > 7 && lead && o !== RHIZOMA || lv === 7 || o === RHIZOMA && lv > 6) { const n = o === LINEA ? [30, 11] : lv > 7 ? [22, 17] : [15, 12], p = lay(v, 'plaza', shape, ...n, 0, lv > 8 ? 14 : 0); if (p) for (let j = 0; j < 2; j++) for (let i = 0; i < Math.floor(n[0] / 7.4); i++) if (rnd(h + i * 7 + j, 211) < .8) thing('m' + (rnd(h + i + j * 5, 212) * 2 | 0), p[0] + (i + .5) * 7.2 - Math.floor(n[0] / 7.4) * 3.6, p[1] + (j - .5) * n[1] * .5 + 1, v, pick(o === LUMEN ? L.roof : [...L.roof, L.pale], h + i * 3 + j, 213)); }
      // 噴水の広場
      if (lv > 8 && (lead || rnd(h, 215) < .45)) { if (o === RHIZOMA) { for (let k = 0; k < (lead ? 1 : 0); k++) { const p = lay(v, 'plaza', 'blob', 13, 12, 0, k * 14); if (p) thing('f0', p[0], p[1], v); } } else { const w = lead ? 23 : 15, strip = o === LINEA && lead, p = lay(v, 'plaza', shape, strip ? 32 : w, strip ? 11 : w * .88); if (p && strip) for (const e of [-10, 10]) thing('f0', p[0] + e, p[1], v); else if (p) { thing(o === GRID ? 'f2' : lead && o !== LUMEN ? 'f1' : 'f0', p[0], p[1], v); if (lead) for (let k = 0; k < 8; k++) { const t = (k + .5) / 8 * TAU, q = o === GRID ? 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) : 1; const X = p[0] + Math.cos(t) * w * .41 * q, Y = p[1] + Math.sin(t) * w * .36 * q; if (k % 2) thing('i' + (k >> 1) % 2, X, Y, v, L.tree[0], true); else thing(k % 4 ? 'bed' : 'bench', X, Y, v, pick([...L.roof, L.pale], h + k, 219), true); } } } }
      if (lv > (o === GRID ? 10 : 9) && (lead || o === GRID || rnd(h, 214) < .45)) park(v);
    }
    function park(v) { const from = v.order === ORBIS ? 29 : 7; const o = v.order, big = lushOf(v) > 10 ? 1.25 : 1, [w, d] = [[28, 22], [26, 23], [34, 11], [30, 26], [24, 20], [24, 20]][o].map(q => q * big), f = ['tri', 'oval', 'rect', 'rect', 'blob', 'blob'][o], a = o === CENTRUM && v.hub ? Math.atan2(mid(g, v)[1] * CELL - v.hub[1], mid(g, v)[0] * CELL - v.hub[0]) : 0; for (let k = 0; k < (o === GRID || o === RHIZOMA ? 2 : 1); k++) { const p = lay(v, 'lawn', f, w, d, a, from) || lay(v, 'lawn', f, w * .65, d * .65, a, from); if (!p) return; const G = ground[ground.length - 1]; for (let j = 0; j < 9; j++) { const t = (j + rnd(v.id + j, 221) * .5) / 9 * TAU, q = f === 'tri' ? .28 : .37, x = Math.cos(t) * G.w * q, y = Math.sin(t) * G.d * q; tree(p[0] + x * Math.cos(a) - y * Math.sin(a), p[1] + x * Math.sin(a) + y * Math.cos(a), v, v.id * 17 + j + k * 50); } const toy = ['arbor', 'play', 'pergola', 'statue', 'green', 'bed'][(v.id + k * 3) % (lushOf(v) > 10 ? 6 : 3)]; thing(toy, p[0] + (f === 'tri' ? G.w * .12 * Math.cos(a) : 0), p[1] + (f === 'tri' ? G.w * .12 * Math.sin(a) : 0), v, pick(LIST[o].roof, v.id + k, 222)); } }
  }
  // 農村の畑。家の間と外側に広がり、町になるにつれて減る。形は秩序ごと: 扇、弧、川へ向かう帯、正方形、花の色、小さな菜園、外側だけの四角
  function* farms(g, { out, ground, free, fill }) {
    const M = M_();
    for (const v of g.s.villages) {
      const o = v.order, want = v.core ? 0 : v.wild ? [0, 0, 0, 0, 13, 13, 12, 10, 8, 4, 2][v.wild] : [5, 8, 11, 9, 5, 3, v.order === CENTRUM ? 2 : 0][v.level - 1]; if (!want || o === undefined) continue; yield; const [mx, my] = mid(g, v), cx = mx * CELL, cy = my * CELL, R = reachOf(v) * [1.2, 1.2, 1.35, 1.15, 1.3, 1.2, 1.3][o] + 12, [hx, hy] = v.hub || [cx, cy, 1]; let n = 0;
      if (v.level > 1 && v.level < 7 && rnd(v.id, 237) < .4) for (let k = 0; k < 12; k++) { const t = rnd(v.id * 7 + k, 238) * TAU, x = cx + Math.cos(t) * R * .8, y = cy + Math.sin(t) * R * .8; if (!free(x, y, 0, [8, 9])) continue; fill(x, y, 0, [8, 9]); out.push({ name: '/windmill', x, y: y + 1, n: LIST[o].roof[0], s: v.id }); break; }
      for (let k = 0; k < want * 7 && n < want; k++) {
        const h = v.id * 977 + k, t = rnd(h, 231) * TAU, r = R * (.2 + .8 * Math.sqrt(rnd(h, 232))); let x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r, a = 0, w = 17 + rnd(h, 233) * 10, d = 11 + rnd(h, 234) * 6, f = 'rect'; const to = Math.atan2(y - hy, x - hx);
        if (o === CENTRUM) { a = v.hub?.[2] ? Math.atan2(y - cy, x - cx) : to; f = 'fan'; } else if (o === ORBIS) { a = to + PI / 2; f = 'arc'; d *= .8; } else if (o === LINEA) { w = 9; d = 24 + rnd(h, 235) * 8; } else if (o === GRID) { x = Math.round(x / 24) * 24; y = Math.round(y / 24) * 24 + 4; w = d = 19; } else if (o === LUMEN) a = (rnd(h, 236) - .5) * .9; else if (o === RHIZOMA) { a = t; w = 13 + rnd(h, 233) * 4; d = 10; f = 'blob'; } else { x = Math.round(x / 9) * 9; y = Math.round(y / 9) * 9; if (Math.max(Math.abs(x - hx), Math.abs(y - hy)) < Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) - 8) continue; }
        const c = (y / CELL | 0) * M + (x / CELL | 0); if (g.s.terr[c] > 1 || !free(x, y, a, [w, d])) continue; fill(x, y, a, [w + 1, d + 1]); ground.push({ k: 'field', f, x, y, a, w, d, o, h, s: v.id }); n++;
      }
    }
  }
  /* ---------- 見た目: 街区と、つながる建物 ---------- */
  // 4段階からの建物。秩序の形をした街区を、約8.5の升に分け、升ごとの階数を決める。となりの升が同じ高さなら1つの建物になる。描くのは look.js の raise
  // 育つほど: 離れた家 → 2〜3軒の長屋 → L字やコの字 → 中庭を囲む街区 → 街路をまたいで2街区が1つの塊。6階以上は、間を空けて立つ棟
  const UNIT = 8.5, STREET = 5.5, BOULEVARD = 10, JOIN = [0, 0, 0, 0, 0, 0, .12, .3, .45, .55, .62, .7];
  // 道をつないで長い線にする (LINEA)
  function chains(list, R) {
    if (typeof Look === 'undefined') return [];
    const ends = new Map(), key = p => Math.round(p[0] * 2) * 20011 + Math.round(p[1] * 2), L = Look.bends(list, R), used = new Set(), out = []; L.forEach((c, i) => { for (const p of [c[1], c[3]]) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
    const run = (i, back) => { const l = []; let c = L[i], a = back ? c[3] : c[1]; while (c && !used.has(i)) { used.add(i); const flip = key(c[1]) !== key(a), [p, q, r] = flip ? [c[3], c[2], c[1]] : [c[1], c[2], c[3]]; for (let k = 0; k < 4; k++) l.push(point([0, p, q, r], k / 4)); a = r; const n = ends.get(key(r)); if (n.length !== 2) { l.push(r); break; } const j = n.find(j => !used.has(j)); if (j === undefined) { l.push(r); break; } i = j; c = L[i]; } return l; };
    L.forEach((c, i) => { for (const [p, b] of [[c[1], 0], [c[3], 1]]) if (!used.has(i) && ends.get(key(p)).length !== 2) out.push(run(i, b)); }); L.forEach((c, i) => { if (!used.has(i)) out.push(run(i, 0)); });
    return out.map(p => { for (let k = 0; k < 6; k++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4] : q); const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, at, L: at[at.length - 1], id: Math.round(p[0][0] * 3 + p[0][1] * 977 + p[p.length - 1][0] * 7) }; }).filter(c => c.L > 14);
  }
  // 川の線と、山のふもとの線 (LINEA)。ふもとは、岩山から2マス離れた所をなぞる
  function edges(g, near) {
    if (g.banks?.v === g.version && g.banks.n === near.length) return g.banks.l; const M = M_(), t = g.s.terr, l = [], line = (p, off, id) => { for (let k = 0; k < 8; k++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4] : q); const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); if (at[at.length - 1] > 24) l.push({ p, at, L: at[at.length - 1], id, off }); };
    const rs = rivers(g), used = new Set(); for (const r of rs) if (r.head && !used.has(r)) { let p = [r.a], q = r, w = 0; while (q && !used.has(q)) { used.add(q); p.push(q.b); w = Math.max(w, q.w); q = q.next; if (p.length > 40) { line(p, w / 2 + 6, Math.round(p[0][0] * 5 + p[0][1] * 977)); p = [p[p.length - 1]]; w = 0; } } if (p.length > 2) line(p, w / 2 + 6, Math.round(p[0][0] * 5 + p[0][1] * 977)); }
    const high = c => t[c] === 3 || t[c] === 4, d = new Uint8Array(M * M).fill(9); let e = []; for (let c = 0; c < M * M; c++) if (high(c)) { d[c] = 0; e.push(c); } for (let k = 1; k < 3; k++) { const n = []; for (const c of e) for (const a of [c - 1, c + 1, c - M, c + M]) if (a >= 0 && a < M * M && d[a] > k) { d[a] = k; n.push(a); } e = n; }
    const next = new Map(), on = (x, y) => x >= 0 && y >= 0 && x < M && y < M && d[y * M + x] < 2, box = new Uint8Array(M * M); for (const c of near) box[c] = 1;   // 境目の辺を、高い側を左に見てたどる
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (on(x, y)) for (const [a, b, p, q] of [[0, -1, [x + 1, y], [x, y]], [-1, 0, [x, y], [x, y + 1]], [0, 1, [x, y + 1], [x + 1, y + 1]], [1, 0, [x + 1, y + 1], [x + 1, y]]]) if (!on(x + a, y + b)) next.set(p[0] + p[1] * 1000, q);
    while (next.size) { let k = next.keys().next().value; const p = [[k % 1000 * CELL, (k / 1000 | 0) * CELL]]; while (next.has(k)) { const q = next.get(k); next.delete(k); p.push([q[0] * CELL, q[1] * CELL]); k = q[0] + q[1] * 1000; if (p.length > 40) { line(p.splice(0, p.length - 1), 2, p.length * 7 + k); } } if (p.length > 4) line(p, 2, k * 3 + p.length); }
    g.banks = { v: g.version, n: near.length, l }; return l;
  }
  const along = ({ p, at, L }, t) => { t = Math.max(0, Math.min(L, t)); let i = 1; while (i < at.length - 1 && at[i] < t) i++; const k = (t - at[i - 1]) / (at[i] - at[i - 1] || 1), a = p[i - 1], b = p[i], u = p[Math.max(0, i - 4)], w = p[Math.min(p.length - 1, i + 3)], d = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (w[0] - u[0]) / d, (w[1] - u[1]) / d]; };
  // LUMEN の渦。約270ごとに中心があり、近いほど大きく回る。向きは交互。back で逆に戻す
  const swirl = (x, y, back) => { const P = 270, i = Math.round(x / P), j = Math.round(y / P), u = i * P, w = j * P, X = x - u, Y = y - w, r = Math.hypot(X, Y) / 132; if (r >= 1) return [x, y]; const a = (1 - r * r) ** 2 * 1.05 * ((i + j) & 1 ? -1 : 1) * (back ? -1 : 1), c = Math.cos(a), s = Math.sin(a); return [u + X * c - Y * s, w + X * s + Y * c]; };
  // RHIZOMA の根。村の中心から、となりの村へ、そして空いている方へ伸び、途中で枝分かれする
  function roots(v, cx, cy, arms, R, lv) {
    const out = [], dirs = [], add = (a, L) => { if (dirs.every(d => Math.abs(Math.atan2(Math.sin(d[0] - a), Math.cos(d[0] - a))) > .62)) dirs.push([a, L]); }; for (const [x, y] of arms) add(Math.atan2(y, x), Math.min(R * 1.5, Math.hypot(x, y) / 2 + 4)); const t0 = rnd(v.id, 801) * TAU; for (let k = 0; k < 7; k++) add(t0 + k / 7 * TAU, R * (.8 + rnd(v.id + k, 802) * .3));
    const deep = lv < 6 ? 0 : lv < 9 ? 1 : 2, grow = (x, y, a, L, gen, id) => { if (L < 26) return; const n = Math.max(4, Math.ceil(L / 7)), A = L * (.1 + rnd(id, 803) * .12) * (rnd(id, 804) < .5 ? -1 : 1), c = Math.cos(a), s = Math.sin(a), p = [], at = [0]; for (let k = 0; k <= n; k++) { const t = k / n, q = A * Math.sin(t * PI) + A * .5 * Math.sin(t * TAU); p.push([x + c * L * t - s * q, y + s * L * t + c * q]); if (k) at.push(at[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); } out.push({ p, at, L: at[n], id, gen, off: gen ? 0 : 2.6 }); if (gen >= deep) return; let side = rnd(id, 805) < .5 ? 1 : -1; for (let t = .34, k = 0; t < .96; t += (v.core ? 46 : 60) / L, k++, side = -side) { const i = Math.round(t * n), q = p[Math.min(n, i)]; grow(q[0], q[1], a + side * (1 + rnd(id + k, 806) * .35), Math.max(30, L * (.62 - t * .2)), gen + 1, id * 7 + k + 1); } };
    dirs.forEach(([a, L], k) => grow(cx, cy, a, L, 0, v.id * 331 + k)); return out.sort((a, b) => a.gen - b.gen);
  }
  // 街区の一覧。{ id, W, D 縦横の幅(街路を含む), map 街区の中の座標から地図へ, x, y }。(u, w) は中心から。join(k) は、となりの街区と1つになるか
  function* lots(o, lv, cx, cy, R, hub, own, e0, roads, join) {
    const [hx, hy] = hub, far = Math.hypot(cx - hx, cy - hy), hit = (x, y) => Math.hypot(x - cx, y - cy) < R + 30;
    const row = function* (n, make, id) { for (let j = 0; j < n; j++) { const two = j % 2 === 0 && j + 1 < n && join(id + j * 31); const b = make(j + (two ? .5 : 0), two ? 2 : 1); b.id = id + j * 31 + (two ? 7 : 0); [b.x, b.y] = b.map(0, 0); if (hit(b.x, b.y)) yield b; if (two) j++; } };
    if (o === CENTRUM) { const D = lv < 9 ? 62 : 84, wide = lv < 9 ? 72 : 100; for (let k = 0; ; k++) { const r = 28 + D / 2 + k * D, n = 8 * 2 ** Math.max(0, Math.ceil(Math.log2(TAU * r / 8 / wide))), W = TAU * r / n; if (r > far + R + D) break; if (r < far - R - D) continue; for (let j = 0; j < n; j++) { const map = (u, w) => { const t = j / n * TAU + u / r; return [hx + Math.cos(t) * (r + w), hy + Math.sin(t) * (r + w)]; }, [x, y] = map(0, 0); if (hit(x, y)) yield { id: k * 9973 + j * 31 + (lv < 9 ? 1 : 2), W, D, map, x, y }; } } }
    else if (o === ORBIS) { const D = lv < 8 ? 34 : 43, c0 = lv < 6 ? 15 : lv < 8 ? 19 : 25; for (let k = 0; ; k++) { const r = c0 + D / 2 + k * D, n = Math.max(3, Math.round(TAU * r / 84)), W = TAU * r / n; if (r > far + R + D) break; if (r < far - R - D) continue; for (let j = 0; j < n; j++) { const map = (u, w) => { const t = (j + .5) / n * TAU + k * .7 + u / r; return [hx + Math.cos(t) * (r + w), hy + Math.sin(t) * (r + w)]; }, [x, y] = map(0, 0), id = k * 9973 + j * 31 + (lv < 8 ? 1 : 2); if (hit(x, y)) yield { id, W, D, map, x, y, gate: lv < 6 ? 5.5 : rnd(id + hx * 3 + hy, 346) < (lv < 8 ? .5 : .2) ? 6 : 0 }; } } }
    else if (o === GRID) { const m = lv > 8 ? 2 : 1, P = 48 * m, O = 32 + (m - 1) * 24; for (let j = Math.floor((cy - R - P) / P); j * P < cy + R + P; j++) for (let i = Math.floor((cx - R - P) / P / 2) * 2; i * P < cx + R + P; i++) { const id = i * 977 + j * 31337 + m * 3, two = m < 2 && !(i & 1) && rnd(id, 340) < [0, 0, 0, 0, 0, .22, .4, .6][lv - 1]; const X = (i + (two ? .5 : 0)) * P + O, Y = j * P + O; yield { id: id + (two ? 7 : 0), W: P * (two ? 2 : 1), D: P, x: X, y: Y, i, j, map: (u, w) => [X + u, Y + w] }; if (two) i++; } }
    else if (o === RHIZOMA) { const D = lv < 6 ? 23 : lv < 9 ? 27 : 33, W0 = lv < 6 ? 38 : lv < 8 ? 56 : 74; for (const p of roads) { const n = Math.max(1, Math.round(p.L / W0)), W = p.L / n; for (let j = 0; j < n; j++) for (const e of [-1, 1]) { const map = (u, w) => { const [x, y, a, b] = along(p, (j + .5) * W + u), f = p.off + D / 2 + w; return [x - b * f * e, y + a * f * e]; }, [x, y] = map(0, 0), id = p.id * 61 + j * 4 + (e > 0 ? 1 : 0); yield { id, W, D, map, x, y, gate: rnd(id, 346) < (lv < 6 ? .7 : .18) ? 6 : 0, gen: p.gen }; } } }
    else if (o === LUMEN) {
      const A = 43, B = 35, c_ = swirl(cx, cy, true), bow = (u, w) => [u + 7 * Math.sin(w / 47) + 4 * Math.sin(w / 21 + 1), w + 7 * Math.sin(u / 57) + 3 * Math.sin(u / 25 + 2)];
      for (let j = Math.floor((c_[1] - R - 50) / B); j * B < c_[1] + R + 50; j++) { const s = rnd(j, 71) * A; for (let i = Math.floor((c_[0] - R - 50 - s) / A / 2) * 2; i * A + s < c_[0] + R + 50; i++) { const id = i * 977 + j * 31337, two = !(i & 1) && join(id), X = (i + (two ? 1 : .5)) * A + s, Y = (j + .5) * B, map = (u, w) => swirl(...bow(X + u, Y + w)), [x, y] = map(0, 0); if (hit(x, y)) yield { id: id + (two ? 7 : 0), W: A * (two ? 2 : 1), D: B, x, y, map }; if (two) i++; } }
    } else if (o === VOID) for (let k = 0, D = lv < 7 ? 37 : lv < 9 ? 44 : lv < 10 ? 68 : 86, W0 = lv < 7 ? 45 : lv < 9 ? 62 : lv < 10 ? 88 : 106; ; k++) { const e = e0 + k * D, L = 2 * e + D, n = Math.max(1, Math.round(L / W0)); if (e > Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) + R + 30) break; if (e + D < Math.max(Math.abs(cx - hx), Math.abs(cy - hy)) - R - 30) continue; for (let q = 0; q < 4; q++) { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; yield* row(n, (j, m) => ({ W: L / n * m, D, map: (u, w) => { const a = -e + (j + .5) / n * L + u, b = e + D / 2 + w; return [hx + s * a + c * b, hy - c * a + s * b]; } }), k * 9973 + q * 2003 + (lv < 7 ? 1 : lv < 9 ? 2 : lv < 10 ? 3 : 4)); } }
    else if (o === LINEA && lv > 7) {                    // 太い道、川、ふもとの線に平行な帯を重ねる。街区どうしはつながり、ところどころに抜け道
      const D = lv < 9 ? 45 : 66, W0 = lv < 9 ? 78 : 104, band = function* (p, k) { if (!p.p.some(q => Math.hypot(q[0] - cx, q[1] - cy) < R + 40 + (k + 1) * D)) return; const n = Math.max(1, Math.round(p.L / W0)), W = p.L / n; for (const e of [-1, 1]) for (let j = 0; j < n; j++) { const map = (u, w) => { const [x, y, a, b] = along(p, (j + .5) * W + u), f = p.off + D * (k + .5) + w; return [x - b * f * e, y + a * f * e]; }, [x, y] = map(0, 0), id = p.id * 13 + e * 5003 + k * 90007 + j * 31 + lv, bent = [-D / 2, D / 2].some(w => { const [a, b, m] = [-W / 2, W / 2, 0].map(u => map(u, w)), q = Math.hypot(a[0] - b[0], a[1] - b[1]) / W; return q < .6 || q > 1.45 || Math.hypot((a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1]) > W * .22; }); if (!bent && hit(x, y)) yield { id, W, D, map, x, y, gate: rnd(id, 346) < .22 ? 6 : 0, south: map(0, D / 2)[1] > map(0, -D / 2)[1] }; } };
      const T_ = roads.filter(p => p.c !== undefined), B = roads.filter(p => p.bank), C = roads.filter(p => p.c === undefined && !p.bank); for (const p of T_) yield* band(p, 0); for (const p of B) yield* band(p, 0); for (let k = 1; k < 5; k++) for (const p of T_) yield* band(p, k); for (const p of B) yield* band(p, 1); for (const p of C) yield* band(p, 0);
    }
    else for (const p of roads) { if (!p.p.some(q => hit(q[0], q[1]))) continue; const n = Math.max(1, Math.round(p.L / (lv < 7 ? 52 : 74))), D = lv < 5 ? 27 : lv < 8 ? 31 : 48; for (const e of [-1, 1]) yield* row(n, (j, m) => ({ W: p.L / n * m, D, map: (u, w) => { const [x, y, a, b] = along(p, (j + .5) / n * p.L + u), f = p.off + D / 2 + w; return [x - b * f * e, y + a * f * e]; } }), p.id * 13 + e * 5003 + (lv < 5 ? 0 : lv < 8 ? 2 : 4)); }
  }
  // 升ごとの階数。h 種、top 階数の上限、l 育ち具合(4〜12)。返すのは [階数, 色の番号] の並び。0 は空き
  function figure(o, lv, l, top, nu, nv, h, high, lot) {
    const H = new Int8Array(nu * nv), K = new Int16Array(nu * nv), r = k => rnd(h, k), at = (i, j) => j * nu + i, box = (a, b, c, d, f, k = 0) => { for (let j = Math.max(0, b); j < Math.min(nv, d); j++) for (let i = Math.max(0, a); i < Math.min(nu, c); i++) { H[at(i, j)] = Math.max(0, f); K[at(i, j)] = k; } }, put_ = (i, j, f) => { if (i >= 0 && j >= 0 && i < nu && j < nv) { H[at(i, j)] = f; K[at(i, j)] = 0; } };
    if (o === GRID) {                                  // 8段階まではユニテ型の板と、向かいの低い棟。9段階から高層と低層で街区を作り、11段階で基壇、12段階で緑の屋上へ
      if (lv < 9) {
        const thick = lv < 5 ? 1 : 2, len = lv < 5 ? 3 : lv < 6 ? 4 : lv < 7 ? 5 : lv < 8 ? Math.max(5, nu - 1) : nu, turn = nu < 7 && r(301) < .38, L = Math.min(turn ? nv : nu, len), a = r(302) * Math.max(1, nu - L + 1) | 0, x = r(303) < .5 ? 0 : nu - thick, foot = lv < 8 ? 1 : 2;
        if (turn) box(x, 0, x + thick, L, top); else box(a, 0, a + L, thick, top);
        if (lv > 6 && r(306) < (lv < 8 ? .5 : .85)) { const u = x ? 0 : nu - 1; if (turn) box(u, r(307) < .5 ? 0 : 1, u + 1, nv, foot); else { const q = r(307) < .6; box(q ? 0 : nu >> 1, nv - 1, q && lv < 8 ? nu >> 1 : nu, nv, foot); if (lv > 7 && r(308) < .6) box(r(309) < .5 ? 0 : nu - 1, thick, r(309) < .5 ? 1 : nu, nv, foot); } }   // 低い棟が向かいと横に付いて、中庭を囲む
        return [H, K];
      }
      const kind = lot ? ((lot[0] + lot[1] * 2) % 4 + 4) % 4 : r(301) * 4 | 0, w = 2, a = nu - w - 1, b = nv - w - 1, m = nu - w >> 1, n = nv - w >> 1, X1 = nu - 1, Y1 = nv - 1, side = r(302) * 4 | 0, base = lv > 10 ? 4 : lv > 9 ? 3 : 2;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const rim = !i || !j || i === X1 || j === Y1, q = r(410 + (i / 3 | 0) + (j / 3 | 0) * 5); if (q < (lv > 11 ? 1 : lv > 10 ? .86 : rim ? lv > 9 ? .72 : .5 : lv > 9 ? .16 : 0)) { H[at(i, j)] = base; K[at(i, j)] = lv > 11 || r(520 + (i / 3 | 0) + (j / 3 | 0) * 5) < (lv > 10 ? .5 : lv > 9 ? .1 : 0) ? 4 : 0; } }
      const tower = (a, b, c, d, f) => box(a, b, c, d, f, 0), low = k => lv < 10 ? 4 + (r(303 + k) * 2 | 0) : r(303 + k) < .5 ? top : Math.max(5, top - 3); if (kind === 0) { tower(m, 1, m + w, Y1, top); tower(1, n, X1, n + w, low(0)); tower(m, n, m + w, n + w, top); } else if (kind === 1) { const e = side & 1 ? a : 1; tower(1, side & 2 ? b : 1, X1, (side & 2 ? b : 1) + w, low(1)); tower(e, 1, e + w, Y1, top); }
      else if (kind === 2) { const f = low(2); if (lv > 9) tower(1, b, X1, Y1, Math.max(5, top - 3)); tower(1, 1, 1 + w, Y1, f); tower(a, 1, X1, Y1, f); tower(1, 1, X1, 1 + w, top); } else { tower(1, side & 1 ? 1 : b, X1, (side & 1 ? 1 : b) + w, lv < 10 ? 3 : Math.max(5, top - 2)); tower(1, 1, 1 + w, Y1, top); tower(a, 1, X1, Y1, low(3)); }
      if (lv > 11) for (const [x, y] of [[3, 3], [nu - 5, nv - 5], [3, nv - 5], [nu - 5, 3]]) if (H[at(x, y)] === base && H[at(x + 1, y + 1)] === base && r(320 + x + y * 3) < .45) box(x, y, x + 2, y + 2, 0);   // 基壇をくり抜いた中庭
      return [H, K];
    }
    if (o === CENTRUM) {                               // ハの字の街区: 城へ向かう2本の長い棟を、両端の低い棟がつなぐ
      const p = [0, 0, 0, .5, .74, .94, .97, 1, 1, 1, 1][lv - 1], w = lv < 9 ? 1 : lv < 11 ? 2 : 3, seg = lv < 5 ? 1 : lv < 6 ? 2 : lv < 7 ? 5 : lv < 8 ? 7 : 99, low = lv < 7 || lv < 8 && r(307) < .5 ? 1 : lv < 9 ? 2 : 3, off = r(301) * 3 | 0, step = 3 + (r(302) * 2 | 0), green = k => lv > 9 || lv > 8 && r(620 + k) < .13;   // 屋上庭園: 9段階はまばら、10段階から多く
      for (const e of [0, 1]) for (let j = 0; j < nv; j++) { if ((j + off + e) % (seg + 1) === seg || r(410 + e * 40 + ((j + off + e) / (seg + 1) | 0)) > p) continue; const f = Math.max(1, Math.min(top, top + (lv < 5 ? 0 : [-1, 0, 0][r(330 + e * 9 + (j / step | 0)) * 3 | 0]))); for (let q = 0; q < Math.min(w, nu >> 1); q++) { const i = e ? nu - 1 - q : q, terrace = w > 1 && q === w - 1; H[at(i, j)] = terrace ? Math.min(f, 4) : f; K[at(i, j)] = terrace && f > 4 && green(e * 50 + 60 + (j / step | 0)) || lv > 9 && !terrace && r(520 + e * 20 + (j / step | 0)) < .3 ? 4 : 0; } }
      if (lv > 5) for (const j of [0, nv - 1]) for (let i = 1; i < nu - 1; i++) if (!H[at(i, j)] && (lv > 7 || r(420 + j) < (lv < 7 ? .6 : .85))) { H[at(i, j)] = low; K[at(i, j)] = green(j) ? 4 : 0; }
      if (lv > 7 && nu > 4) { const j = nv >> 1; if (r(303) < .55) for (let i = w; i < nu - w; i++) { H[at(i, j)] = low; K[at(i, j)] = green(j) ? 4 : 0; } else if (nu > 5) for (let q = 2; q < nv - 2; q++) put_(nu >> 1, q, Math.max(1, low - 1)); }
      if (lv > 8) { const n = r(304) < .5 ? 1 : r(304) < .8 ? 2 : 0; for (let k = 0; k < n; k++) { const e = (r(305) * 2 | 0) ^ k, j = r(306 + k) < .5 ? 0 : nv - 2; box(e ? nu - 2 : 0, j, e ? nu : 2, j + 2, FLOORS[o][lv - 1] + 2, 3); } } else if (lv > 5 && r(304) < .3) { const e = r(305) < .5 ? 0 : nu - 1; if (H[at(e, 0)]) { H[at(e, 0)] = top + 1; K[at(e, 0)] = 3; } }
      return [H, K];
    }
    if (o === ORBIS) {                                 // 環: 外側の列は、いつも同じ円の上に並ぶ。つながって輪になり、内へ厚みを増す
      const seg = lv < 5 ? 2 : lv < 6 ? 4 : lv < 7 ? 8 : 99, off = r(301) * seg | 0, out = nv - 1, all = FLOORS[o][lv - 1], shape = r(302);
      for (let i = 0; i < nu; i++) { if ((i + off) % (seg + 1) === seg || lv < 6 && r(410 + ((i + off) / (seg + 1) | 0)) > (lv < 5 ? .72 : .85)) continue; put_(i, out, lv > 6 ? all : Math.max(1, all - (r(420 + (i / 4 | 0)) < .3 ? 1 : 0))); if (lv > 5 && nv > 1 && (lv > 7 || r(430 + (i / 3 | 0)) < (lv < 7 ? .35 : .6))) put_(i, out - 1, Math.max(1, lv > 7 ? all : all - 1)); }
      if (lv > 7 && nv > 2) for (let i = 0; i < nu; i++) { const court = shape < .55 && i % 6 > 1; if (!court) { H[at(i, out - 2)] = all - 1; K[at(i, out - 2)] = 4; } if (nv > 3 && (lv > 8 || !court)) { H[at(i, 0)] = Math.max(1, all - 2); K[at(i, 0)] = lv > 8 ? 4 : 0; } }
      if (lv > 7 && r(303) < .45) for (let k = 1 + (r(304) * (nu - 3) | 0), i = k; i < k + 3; i++) if (H[at(i, out - 1)]) { H[at(i, out - 1)] = all - 1; K[at(i, out - 1)] = 4; }
      if (lv > 6 && r(305) < (lv > 7 ? .55 : .3)) { const i = 1 + (r(306) * (nu - 2) | 0); H[at(i, out)] = all + 3; K[at(i, out)] = 3; }
      return [H, K];
    }
    if (o === LINEA) {                                 // はじめは線に妻を向けて直交に。やがて線に沿ってつながり、二重の列と中庭になる
      const wide = nv < 5, back = nv - 1, all = FLOORS[o][lv - 1];
      if (lv > 8 && nv > 5) {                          // 3列の段々: 北から南へ1階ずつ低くなり、列の間に細長い中庭。低い2列の屋根は、ところどころ庭になる
        const rows = [0, nv >> 1, nv - 1], cross = [0, nu >> 1]; rows.forEach((j, q) => { const f = Math.max(1, all - (lot ? q : 2 - q)); for (let i = 0; i < nu; i++) for (const y of q === 1 ? [j] : q ? [j - 1, j] : [j, j + 1]) { put_(i, y, f); if (f < all && r(460 + q * 40 + (i / 4 | 0)) < .3) K[at(i, y)] = 4; } });
        for (let j = 0; j < nv; j++) for (const i of cross) if (!H[at(i, j)]) put_(i, j, Math.max(1, all - 2)); return [H, K];
      }
      if (lv < 7) { const deep = i => 2 + (r(410 + i) < .55 && nv > 2 ? 1 : 0), off = r(301) < .5 ? 0 : 1; for (let i = off; i < nu; i += 2) { if (r(420 + i) > (lv < 5 ? .8 : .95)) continue; const f = Math.max(1, top - (r(430 + i) < .35 ? 1 : 0)); for (let j = 0; j < deep(i); j++) put_(i, j, f); if (lv > 4 && i + 1 < nu && r(440 + i) < (lv < 6 ? .5 : .85)) put_(i + 1, 0, f); } return [H, K]; }
      for (let i = 0; i < nu; i++) { put_(i, 0, Math.max(1, top - (r(410 + (i / 3 | 0)) < .3 ? 1 : 0))); if (lv > 7 && !wide) put_(i, back, Math.max(1, top - (r(420 + (i / 3 | 0)) < .4 ? 1 : 0))); }
      const ends = lv > 7 ? [0, nu - 1, ...nu > 7 ? [nu >> 1] : []] : [r(302) * nu | 0, (r(302) * nu | 0) + 3]; for (const i of ends) if (i < nu) for (let j = 1; j < (lv > 7 ? back : nv); j++) { put_(i, j, Math.max(1, all - 1)); if (lv > 8 && r(303) < .5) K[at(i, j)] = 4; }
      if (lv > 8) for (let i = 0; i < nu; i++) if (r(450 + (i / 4 | 0)) < .4) put_(i, 1, all);
      return [H, K];
    }
    if (o === RHIZOMA) {                               // 根に沿って続く帯。高さは波のようにうねり、裏側はところどころ欠けて緑が入りこむ
      const p = [0, 0, 0, .55, .74, .9, 1, 1, 1, 1][lv - 1], seg = lv < 5 ? 2 : 3, ph = r(301) * TAU, back = lv < 6 ? .3 : lv < 8 ? .62 : .8;
      for (let i = 0; i < nu; i++) { if (r(410 + (i / seg | 0)) > p) continue; const f = Math.max(1, Math.min(FLOORS[o][lv - 1], Math.round((lot[1] >= 0 ? 1 + (FLOORS[o][lv - 1] - 1) * Math.max(0, 1.2 - lot[1] * .95) + .2 : lot[0] ? top - lot[0] * .8 : Math.max(top, FLOORS[o][lv - 1] - .6)) - .3 + Math.sin(ph + i * .62) * (lot[1] >= 0 ? .55 : lv < 6 ? .5 : .9)))); for (let j = 0; j < nv; j++) if (!j || r(440 + j * 40 + (i / 2 | 0)) < back) { const e = Math.max(1, f - (j > 1 ? 1 : 0)); H[at(i, j)] = e; K[at(i, j)] = lv > 7 && r(520 + (i / 3 | 0) + j * 30) < [.15, .4, .65][lv - 8] ? 4 : 0; } }
      return [H, K];
    }
    if (o === VOID) {                                  // 石の塊を四角くくり抜く。lot は、空白の側がどちらか
      const all = FLOORS[o][lv - 1], kind = r(323), f = Math.max(1, Math.min(all, top)), low = Math.max(1, f - (lv < 7 ? 1 : 2)), X = nu - 1, Y = nv - 1;
      if (lv < 6) { const n = lv < 5 ? 2 : 3; box(0, 0, Math.min(nu, n + (kind < .5 ? 1 : 0)), Math.min(nv, 2), f); if (kind > .3) box(nu - (kind < .65 ? 1 : 2), nv - 2, nu, nv, low); if (lv > 4 && kind > .5) box(0, nv - 1, 2, nv, low); return [H, K]; }
      if (lv > 8) {                                    // 9段階から: 大きな中庭へ向かって1段ずつ下がる、屋上庭園の段々。lot は升の向き(地図の東と南)
        const [ix, iy, jx, jy] = lot, flat = Math.abs(ix) > Math.abs(iy), w = flat ? nu : nv, t = flat ? nv : nu, cell = (x, y) => flat ? [ix > 0 ? x : nu - 1 - x, jy > 0 ? y : nv - 1 - y] : [iy > 0 ? y : nu - 1 - y, jx > 0 ? x : nv - 1 - x], put_ = (x, y, h, k) => { const [i, j] = cell(x, y); H[at(i, j)] = h; K[at(i, j)] = k; };
        const st = [all, Math.max(2, all - 2), Math.max(2, all - 4)], deep = t > 7 ? 3 : 2, tall_ = r(328) < .5, N = kind < .62 ? st.slice(0, deep) : st.slice(1, 1 + Math.max(1, deep - 1)), W = kind < .62 ? w > 7 ? st.slice(1) : st.slice(2) : st.slice(0, w > 8 ? 3 : 2), E = kind < .62 ? w > 9 && tall_ ? st.slice(1) : st.slice(2) : kind < .8 ? [] : st.slice(2), S = st.slice(2);   // 北、西、東、南の段
        const mid_ = kind > .3 && kind < .5 && w > 9 ? w >> 1 : -1, zig = kind > .9; for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) { const h = zig ? st[Math.max(0, 2 - Math.min(x, y, w - 1 - x, t - 1 - y))] : Math.max(N[y] || 0, W[x] || 0, E[w - 1 - x] || 0, S[t - 1 - y] || 0, x === mid_ ? st[2] : 0); put_(x, y, h, h && (h < all ? lv > 9 || r(540 + (x / 3 | 0) + (y / 2 | 0) * 7) < .6 : r(560 + (x / 3 | 0) + y * 5) < (lv > 9 ? .55 : .15)) ? 4 : 0); }
        const court = (a, b, c, d) => { if (c - a < 2 || d - b < 1) return; const [p, q] = [cell(a, b), cell(c - 1, d - 1)]; (H.court ||= []).push([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]) + 1, Math.max(p[1], q[1]) + 1]); }; if (!zig) { if (mid_ > 0) { court(W.length, N.length, mid_, t - S.length); court(mid_ + 1, N.length, w - E.length, t - S.length); } else court(W.length, N.length, w - E.length, t - S.length); }
        return [H, K];
      }
      box(0, 0, nu, nv, f); const a = nu > 7 ? 2 : 1, hw = Math.max(1, nu - a * 2 - (r(325) * 2 | 0)), hh = Math.max(1, nv - 2);
      if (kind < .4) box(a, 1, a + hw, 1 + hh, 0);                                         // 真ん中の四角い空白
      else if (kind < .62) box(a, 0, a + hw, nv - 1, 0);                                   // 空白へ開いたコの字
      else if (kind < .8) { const m = nu >> 1; box(m - 1, 1, m + 1, nv, 0); box(m + 1, 0, nu, nv, low); box(m + 2, 1, Math.max(m + 3, X), Math.max(2, Y), lv > 8 ? 0 : low); }   // 細い切れ目と、低い塊
      else { box(0, 0, nu, nv, low); box(0, nv >> 1, nu, nv, f); box(1, nv >> 1, 1 + (nu >> 1), Math.max((nv >> 1) + 1, Y), 0); }   // 空白へ向かって下がる段
      if (lv > 8 && r(326) < .4) { const i = r(327) < .5 ? 0 : nu - 2; if (H[at(i, Y)]) box(i, nv - 2, i + 2, nv, all); }
      return [H, K];
    }
    if (high) {                                        // 間を空けて立つ高い棟
      const k = r(301) * 7 | 0, f = top, m = Math.max(2, Math.round(top * .6)), x = Math.max(0, nu - 3 >> 1), z = Math.max(0, nv - 2 >> 1);
      if (k === 0) { box(x, z, x + 2, z + 2, f); box(x + 2, z, x + 3, z + 2, m); } else if (k === 1) { box(0, z, nu, z + 1, m); box(x, z, x + 1, z + 2, f); box(x + 1, z, x + 2, z + 2, f); } else if (k === 2) { box(0, 0, 1, nv, m); box(0, 0, 2, 2, f); } else if (k === 3) { box(x, 0, x + 1, nv, f - 1); box(0, z, nu, z + 1, f - 1); box(x, z, x + 1, z + 1, f); } else if (k === 4) { box(0, 0, nu, nv, 1, o ? 1 : 0); box(x, z, x + 2, z + 2, f); } else if (k === 5) { box(0, 0, 2, 1, f); box(0, 0, 1, 2, f); box(nu - 2, nv - 1, nu, nv, m); box(nu - 1, nv - 2, nu, nv, m); } else { box(x, 0, x + 2, nv, m); box(x, 0, x + 2, Math.max(1, nv - 1), Math.round((f + m) / 2)); box(x, 0, x + 2, 1, f); }
      return [H, K];
    }
    const p = [0, 0, 0, 0, .34, .5, .66, .84, .95, 1, 1, 1, 1][l], ring = []; for (let i = 0; i < nu; i++) ring.push([i, 0]); for (let j = 1; j < nv; j++) ring.push([nu - 1, j]); for (let i = nu - 2; i >= 0; i--) if (nv > 1) ring.push([i, nv - 1]); for (let j = nv - 2; j > 0; j--) if (nu > 1) ring.push([0, j]);
    const step = 2 + (r(302) * 3 | 0), wave = k => l < 6 ? (r(310 + (k / step | 0)) < .4 ? -1 : 0) : [-1, 0, 0, 0, 1][r(310 + (k / step | 0)) * 5 | 0], put = (i, j, f, k) => { H[at(i, j)] = Math.max(1, Math.min(top, f)); K[at(i, j)] = k; };
    if (o === LUMEN) {                                 // 色の点の寄せ集め。1升ごとに高さも色も違う家が、すき間なく固まる
      const holes = l > 6 ? 1 + (nu > 6 ? 1 : 0) : 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (r(400 + at(i, j)) < [.34, .55, .76, .92, 1.02][Math.min(8, lv) - 4]) put(i, j, top - (r(500 + at(i, j)) * 2.4 | 0), 6 + (r(600 + at(i >> (r(601 + j) < .4 ? 1 : 0), j)) * 90 | 0)); for (let k = 0; k < holes; k++) { const i = 1 + (r(701 + k) * (nu - 2) | 0), j = 1 + (r(703 + k) * Math.max(1, nv - 2) | 0); H[at(i, Math.min(nv - 1, j))] = 0; if (r(705 + k) < .5 && i + 1 < nu) H[at(i + 1, Math.min(nv - 1, j))] = 0; }
      return [H, K];
    }
    if (o === RHIZOMA) {                               // 根のように伸びる塊。1か所から、となりへとなりへと育つ
      const want = Math.round(nu * nv * [0, 0, 0, 0, .2, .3, .4, .5, .56, .62, .64, .66, .66][l]), seeds = l < 6 ? 2 : 1, grown = []; for (let k = 0; k < seeds; k++) { const c = [r(801 + k) * nu | 0, r(803 + k) * nv | 0]; grown.push(c); put(...c, top, 0); }
      for (let k = 0, n = grown.length; n < want && k < 400; k++) { const [i, j] = grown[r(810 + k) ** .6 * grown.length | 0], [a, b] = [[1, 0], [-1, 0], [0, 1], [0, -1]][r(1300 + k) * 4 | 0], x = i + a, y = j + b; if (x < 0 || y < 0 || x >= nu || y >= nv || H[at(x, y)]) continue; let q = 0; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + e >= 0 && y + f >= 0 && x + e < nu && y + f < nv && H[at(x + e, y + f)]) q++; if (q > 1 && r(1800 + k) < .6) continue; put(x, y, H[at(i, j)] + [0, 0, 0, -1, 1][r(2300 + k) * 5 | 0], 0); grown.push([x, y]); n++; }
      return [H, K];
    }
    // CENTRUM、GRID、VOID: 街区の縁に沿って家が並び、つながって、中庭を囲む
    const cut = r(309), skip = l < 8 ? (cut < .3 ? 1 : cut < .55 ? 2 : 0) : cut < .16 ? 1 : 0, side0 = r(320) * 4 | 0, sideOf = ([i, j]) => j === 0 ? 0 : i === nu - 1 ? 1 : j === nv - 1 ? 2 : 3;
    ring.forEach((c, k) => { const s = sideOf(c); if (skip && s === side0 && !(c[0] === 0 || c[0] === nu - 1) || skip === 2 && s === (side0 + 1) % 4 && !(c[1] === 0 || c[1] === nv - 1)) return; if (r(430 + (l < 7 ? k : k >> 1)) > p) return; put(...c, top + wave(k), 0); });
    if (l > 7) {
      const kind = r(321), f = Math.max(1, top - 1), m = nu >> 1, n = nv >> 1; if (kind < .2) for (let j = 0; j < nv; j++) put(m, j, f, 0); else if (kind < .32) for (let i = 0; i < nu; i++) put(i, n, f, 0); else if (kind < .44 && nu > 4) for (let j = 1; j < nv - 1; j++) for (let i = 1; i < nu - 1; i++) put(i, j, 1, 1);
      else if (kind < .56) { for (let i = 1; i < nu - 1; i += 2) for (let j = 0; j < nv - 1; j++) put(i, j, f, 0); } if (r(322) < .5) H[at(side0 & 1 ? 0 : m, side0 & 1 ? n : nv - 1)] = 0;   // 中庭への入口
    }
    if (o === VOID && l > 6) { const kind = r(323); if (kind < .5) { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const e = Math.min(i, j, nu - 1 - i, nv - 1 - j); put(i, j, top - (r(324) < .5 ? e : Math.max(0, (side0 & 1 ? i : j))), 0); } const a = 1 + (r(325) * Math.max(1, nu - 3) | 0), b = nv > 2 ? 1 : 0; box(a, b, a + (nu > 5 ? 3 : 2), Math.max(b + 1, nv - 1), 0); } }   // 段々の石の塊を、四角くくり抜く
    if (o === CENTRUM && l > 5) for (const [i, j] of [[0, 0], [nu - 1, 0], [0, nv - 1], [nu - 1, nv - 1]]) if (H[at(i, j)] && r(330 + i + j * 9) < .4) { H[at(i, j)] = Math.min(top + 1, H[at(i, j)] + 1); K[at(i, j)] = 3; }   // 角の塔
    return [H, K];
  }
  // クラスターの間: 塊どうしを結ぶゆるい道、田園、9段階からはところどころに小さな公園。緑は控えめ
  function* meadow(g, { out, ground, block, free, fill }) {
    const M = M_(), at = v => mid(g, v).map(q => q * CELL), L = LIST[RHIZOMA], wet = rivers(g), done = new Set(), bad = (x, y) => x < 0 || y < 0 || x >= M * CELL || y >= M * CELL || block((y / CELL | 0) * M + (x / CELL | 0)) || wet.some(r => Math.abs(r.a[0] - x) < 14 && Math.abs(r.a[1] - y) < 14);
    const tree = (x, y, h) => { if (free(x, y, 0, [2.4, 2.4])) { fill(x, y, 0, [2.6, 2.6]); out.push({ name: '/' + (rnd(h, 71) < .7 ? 'y' : 'i') + (rnd(h, 64) * (rnd(h, 71) < .7 ? 4 : 2) | 0), x, y: y + 1, n: L.tree[rnd(h, 65) * L.tree.length | 0], s: 0, small: true }); } };
    for (const v of g.heads) { yield; const [x, y] = at(v), near = g.heads.filter(q => q !== v && q.n === v.n).map(q => [Math.hypot(at(q)[0] - x, at(q)[1] - y), q]).sort((a, b) => a[0] - b[0]).slice(0, 3); for (const [d, q] of near) { const id = Math.min(v.id, q.id) * 7919 + Math.max(v.id, q.id); if (d > 420 || done.has(id)) continue; done.add(id); const [a, b] = v.id < q.id ? [v, q] : [q, v], [p0, p1] = [at(a), at(b)], n = Math.ceil(d / 8), A = d * (.1 + rnd(id, 811) * .1) * (rnd(id, 812) < .5 ? -1 : 1), nx = -(p1[1] - p0[1]) / d, ny = (p1[0] - p0[0]) / d, lv = Math.min(a.level, b.level); let run = []; const flush = () => { if (run.length > 3) { const c = run[run.length >> 1]; ground.push({ k: 'root', f: 'poly', x: c[0], y: c[1], a: 0, w: d, d: d * .4, o: RHIZOMA, h: id + run.length, s: 0, lv, p: run.map(e => [e[0] - c[0], e[1] - c[1]]) }); } run = []; };
      for (let k = 0; k <= n; k++) { const t = k / n, w = A * Math.sin(t * PI) + A * .45 * Math.sin(t * TAU), X = p0[0] + (p1[0] - p0[0]) * t + nx * w, Y = p0[1] + (p1[1] - p0[1]) * t + ny * w; if (bad(X, Y)) { flush(); continue; } run.push([X, Y]); if (d * t > a.core * .92 && d * (1 - t) > b.core * .92) { if (lv > 6 && k % 6 === 0) for (const e of [-1, 1]) tree(X + nx * 6.6 * e, Y + ny * 6.6 * e, id + k * 2 + e); if (lv > 8 && k % 5 === 2) out.push({ name: '/lamp', x: X + nx * 5, y: Y + ny * 5, n: -1, s: 0, small: true }); fill(X, Y, 0, [9, 9]); } } flush(); } }
    for (const v of g.s.villages) if (v.wild > 6) {    // 小さな公園
      yield; const [x, y] = at(v), clear = (X, Y) => !g.heads.some(q => Math.hypot(at(q)[0] - X, at(q)[1] - Y) < q.core + 7), big = v.wild > 8, spots = big && rnd(v.id, 829) < .3 ? 1 : 0;
      for (let k = 0; k < spots; k++) { const t = (k + rnd(v.id + k, 821)) / spots * TAU, r = 16 + rnd(v.id + k, 822) * 26, X = x + Math.cos(t) * r, Y = y + Math.sin(t) * r; if (!clear(X, Y) || bad(X, Y)) continue; const park = true, w = 24 + rnd(v.id + k, 823) * 16, h = v.id * 53 + k; if (park && free(X, Y, 0, [w * .6, w * .5])) { ground.push({ k: 'lawn', f: 'blob', x: X, y: Y, a: 0, w, d: w * .78, o: RHIZOMA, h, s: v.id }); if (rnd(h, 824) < .5) { ground.push({ k: 'pool', f: 'blob', x: X, y: Y, a: 0, w: w * .46, d: w * .32, o: RHIZOMA, h, s: v.id }); fill(X, Y, 0, [w * .5, w * .36]); } else { fill(X, Y, 0, [8, 7]); out.push({ name: '/' + ['arbor', 'play', 'pergola', 'green'][rnd(h, 825) * 4 | 0], x: X, y: Y, n: L.roof[0], s: v.id }); } for (let q = 0; q < 5; q++) { const a = (q + rnd(h + q, 826) * .6) / 5 * TAU; tree(X + Math.cos(a) * w * .47, Y + Math.sin(a) * w * .37, h * 3 + q); } fill(X, Y, 0, [w * .8, w * .6]); }
      }
    }
  }
  function* build(g, { out, base, yard, kin, ink, near, block, key, free, fill, ground }) {
    const M = M_(), s = g.s, done = new Set(), S = M * CELL, open_ = (x, y) => x >= 0 && y >= 0 && x < S && y < S && !mask[key(x, y)] && !block((y / CELL | 0) * M + (x / CELL | 0));
    if (g.heads) yield* meadow(g, { out, ground, block, free, fill });
    const towns = s.villages.filter(v => v.level > 3).sort((a, b) => b.level - a.level || a.id - b.id), boss = new Map(s.villages.map(v => [v.id, v])); const megas = new Map(), later = [], seenHub = new Set(); let ways = null, n = 0;
    for (const v of towns) for (const [o, hub_, part] of v.was ? [[v.order, v.hub, 0], [v.was.o, v.was.hub, 1]] : [[v.order, v.hub, -1]]) {
      yield; const [mx, my] = mid(g, v), cx = mx * CELL, cy = my * CELL, hub = hub_ || [cx, cy, 1], lv = Math.min(v.level, TOP[o]), l = ripe(o, lv), high = tallAt(o, lv), st = high ? o === GRID ? 15 : BOULEVARD : STREET, L = LIST[o], hues = o === RHIZOMA ? ['#d3cba8', '#ddd5b6', '#c8c09c'] : L.old || L.roof, R = v.core || reachOf(v) * [1.05, 1.12, lv > 7 ? 1.38 : 1.2, high ? 1.25 : 1.05, 1.3, 1.15, lv > 9 ? 1.55 : lv > 8 ? 1.4 : 1.08][o], turn = Math.round((v.turn || 0) / 5) / 20, arms = [...(part < 0 && !v.core && kin.get(v) || [])].map(q => mid(g, q).map((p, k) => p * CELL - [cx, cy][k])), reach = arms.reduce((r, [a, b]) => Math.max(r, Math.hypot(a, b) / 2 + 24), R);
      const rival = o === ORBIS || o === VOID ? s.villages.filter(q => q !== v && q.n === v.n && q.order === o && q.hub && (q.hub[0] !== hub[0] || q.hub[1] !== hub[1]) && Math.hypot(q.hub[0] - cx, q.hub[1] - cy) < 220).map(q => q.hub) : [];
      if (o === LINEA && !ways) ways = [...s.nations.map(n => n && n.order === LINEA && trunkOf(g, n.id)).filter(Boolean), ...chains(near.filter(c => { const b = boss.get(s.land[c]); return b && (b.order === LINEA || b.was?.o === LINEA); }), g.road).map(c => ({ ...c, off: 5 })), ...edges(g, near).map(e => ({ ...e, bank: 1 }))];
      const peers = o === RHIZOMA ? towns.filter(q => q !== v && q.order === o && Math.hypot(q.cell % M - v.cell % M, (q.cell / M | 0) - (v.cell / M | 0)) < 16).map(q => mid(g, q).map(p => p * CELL)) : [], web = o === RHIZOMA ? roots(v, cx, cy, arms, R * 1.04, lv) : null, wet = web ? rivers(g).filter(r => Math.hypot(r.a[0] - cx, r.a[1] - cy) < R * 1.7) : null;
      if (web && !v.core && l > 5) for (const p of web) if (p.gen < 1) { let n = 0; while (n < p.p.length && p.at[n] < p.L - 9 && !block((p.p[n][1] / CELL | 0) * M + (p.p[n][0] / CELL | 0)) && !wet.some(r => Math.hypot(r.a[0] - p.p[n][0], r.a[1] - p.p[n][1]) < 13)) n++; if (n > 3) ground.push({ k: 'root', f: 'poly', x: cx, y: cy, a: 0, w: R * 3.2, d: R * 3.2, o, h: p.id, s: v.id, lv, p: p.p.slice(0, n).map(q => [q[0] - cx, q[1] - cy]) }); }
      const e0 = o === VOID ? hub[2] ? gap(l) - 4 : RULE.hole * CELL - 2 : 0, sign = o * 7 + hub[0] * 3 + hub[1] * 5;
      for (const b of lots(o, lv, cx, cy, reach, hub, hub[2], e0, web || ways || [], id => o !== VOID && !high && rnd(id + sign, 340) < JOIN[l - 1])) {
        if (!(++n % 12)) yield; const h = (o === ORBIS || o === VOID || o === CENTRUM ? Math.imul(sign, 101) : o * 7919) + b.id | 0; if (done.has(h)) continue; if (part >= 0 && (rnd(h, 40) < turn) === !!part) continue;
        const u = b.x - cx, w = b.y - cy, far = Math.hypot(u, w); let d = far / R; if (d > 1) { if (!arms.some(([p, q]) => { const t = (u * p + w * q) / (p * p + q * q); return t > 0 && t < .6 && Math.abs(u * q - w * p) / Math.hypot(p, q) < R * .8; })) continue; d = 1; }
        const mine = Math.hypot(b.x - hub[0], b.y - hub[1]); if (rival.some(q => Math.hypot(b.x - q[0], b.y - q[1]) < mine - 6)) continue; if (o === RHIZOMA && peers.some(q => Math.hypot(b.x - q[0], b.y - q[1]) < far - 5)) continue; if (o === LUMEN && lv < 8 && rnd(h, 341) < [.42 + d * .3, .2 + d * .35, d * .34, (d - .5) * .4][lv - 4] || o === RHIZOMA && !v.core && lv < 8 && rnd(h, 341) < [.5 + d * .2, .28 + d * .25, .06 + d * .3, d * .2][lv - 4]) continue; if (o === GRID && lv === 7 && rnd(h, 341) < (d - .4) * .5) continue; if (o === CENTRUM && lv > 5 && lv < 8 ? rnd(h, 341) < (d - .45) * (lv < 7 ? .5 : .62) : l < 7 && rnd(h, 341) < (d - .45) * (l < 6 ? 1.1 : .7)) continue; done.add(h);
        const W = b.W - (b.gate ?? st), D = b.D - (o === ORBIS ? 6 : st), nu = Math.max(2, Math.round(W / UNIT)), nv = Math.max(1, Math.round(D / UNIT)), dice = rnd(h, 342), top = high ? Math.max(3, storey(o, lv, d * .8, dice)) : storey(o, lv, d, dice), tower = high && top > 4, full = FLOORS[o][lv - 1];
        const [H, K] = figure(o, lv, l, o < 4 && (o === GRID || lv > 6) ? Math.max(top, full - (dice < (o === CENTRUM && lv < 8 ? .3 + d * .6 : .3) ? 1 : 0)) : o === CENTRUM && lv === 6 ? Math.max(top, full - (dice < .5 ? 1 : 0)) : top, nu, nv, h, tower && o !== VOID && o !== RHIZOMA, o === VOID ? (() => { const [a, c, e] = [b.map(0, 0), b.map(1, 0), b.map(0, 1)]; return [c[0] - a[0], c[1] - a[1], e[0] - a[0], e[1] - a[1]]; })() : o === RHIZOMA ? [b.gen, v.core ? d : -1] : o === LINEA ? b.south ? [1] : null : b.i === undefined ? null : [b.i, b.j]), P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(b.map((i / nu - .5) * W, (j / nv - .5) * D)); const p = (i, j) => P[j * (nu + 1) + i]; let all = 0, ok = 0;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = j * nu + i, q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], x = (q[0][0] + q[2][0]) / 2, y = (q[0][1] + q[2][1]) / 2; all++; const area = Math.abs((q[2][0] - q[0][0]) * (q[3][1] - q[1][1]) - (q[2][1] - q[0][1]) * (q[3][0] - q[1][0])) / 2, bent = o === LINEA && (area < 30 || area > 120 || Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) < 3.6 || Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]) < 3.6 || (q[1][0] - q[0][0]) * (q[2][0] - q[3][0]) + (q[1][1] - q[0][1]) * (q[2][1] - q[3][1]) < 0); if (!bent && open_(x, y) && q.every(e => open_(x + (e[0] - x) * .82, y + (e[1] - y) * .82))) ok++; else { H[c] = 0; K[c] = -1; } }
        if (o === RHIZOMA && ok < all * (v.core ? .3 : .5)) continue; if (!ok || o === LINEA && lv > 7 && ok < all * .3) { if (o === LINEA) H.fill(0); if (!ok || o === LINEA) continue; } const poly = (a, z) => { const r = [], e = Math.max(2, Math.ceil(b.W / 14)), f = Math.max(1, Math.ceil(b.D / 14)); for (let i = 0; i < e; i++) r.push(b.map((i / e - .5) * a, -z / 2)); for (let j = 0; j < f; j++) r.push(b.map(a / 2, (j / f - .5) * z)); for (let i = 0; i < e; i++) r.push(b.map((.5 - i / e) * a, z / 2)); for (let j = 0; j < f; j++) r.push(b.map(-a / 2, (.5 - j / f) * z)); return r.map(q => [q[0] - b.x, q[1] - b.y]); }, size = Math.hypot(b.W, b.D) * .75;
        if (l > 5) { const at = { f: 'poly', x: b.x, y: b.y, a: 0, w: size, d: size, o, h, s: v.id, l: o === LINEA && lv < 8 ? 7 : l, high }; base.push({ ...at, k: 'street', p: poly(b.W + .6, b.D + .6) }); yard.push({ ...at, k: 'yard', p: poly(W + (b.gate === 0 ? .4 : 1.6), D + 1.6) }); if (o === GRID && lv > 10) megas.set(b.i + ',' + b.j, { b, H, nu, nv, W, D, v, lv, h }); }
        const hue = rnd(h, 43) * hues.length | 0;
        if (H.court) for (const [k, [a, z, c, e]] of H.court.entries()) {   // VOID の中庭: 水鏡、水路、石の広場、芝と木、木立、砂庭
          let bad = 0; for (let j = z; j < e; j++) for (let i = a; i < c; i++) if (K[j * nu + i] < 0) bad++; if (bad > (c - a) * (e - z) * .12) continue; const q = [p(a, z), p(c, e)], x = (q[0][0] + q[1][0]) / 2, y = (q[0][1] + q[1][1]) / 2, w = Math.abs(q[0][0] - q[1][0]) - 1.6, t = Math.abs(q[0][1] - q[1][1]) - 1.6, kind = ['mirror', 'lawn', 'plaza', 'grove', 'rill', 'sand', 'pond'][rnd(h + k, 831) * 7 | 0], put = (n, X, Y, tint, small) => out.push({ name: '/' + n, x: X, y: Y, n: tint, s: v.id, small }), leaf = i => L.tree[i % L.tree.length], g_ = (k, w_, d_, f = 'rect') => ground.push({ k, f, x, y, a: 0, w: w_, d: d_, o, h: h + k.length, s: v.id });
          g_(kind === 'grove' || kind === 'lawn' || kind === 'pond' ? 'lawn' : kind === 'plaza' ? 'white' : kind, w, t); fill(x, y, 0, [w, t]);
          const row = (n, X, Y, dx, dy, b = 'i') => { for (let i = 0; i < n; i++) put(b + (rnd(h + i + X, 64) * 2 | 0), X + dx * i, Y + dy * i, leaf(i), true); };
          if (kind === 'plaza') { put(w > 30 ? 'f1' : 'f0', x, y + 2, -1); for (const m of [-1, 1]) { put('bench', x + m * w * .3, y + 1, L.roof[0], true); row(3, x + m * (w / 2 - 3), y - t * .3, 0, t * .3); } }
          else if (kind === 'lawn') { for (let i = 0; i < 9; i++) put('y' + (rnd(h + i, 64) * 4 | 0), x + (rnd(h + i, 832) - .5) * (w - 7), y + (rnd(h + i, 833) - .5) * (t - 7) + 2, leaf(i), true); put('statue', x, y + 1, L.roof[0]); }
          else if (kind === 'grove') { const m = Math.max(2, Math.floor((w - 4) / 7)), n = Math.max(2, Math.floor((t - 3) / 7)); for (let j = 0; j < n; j++) row(m, x - (m - 1) * 3.5, y - (n - 1) * 3.5 + j * 7 + 2, 7, 0); }
          else if (kind === 'pond') { g_('mirror', w * .55, t * .5); for (const m of [-1, 1]) row(Math.max(2, Math.floor(w / 9)), x - w / 2 + 5, y + m * (t / 2 - 3) + 1.5, 9, 0); }
          else if (kind === 'mirror') { if (rnd(h, 834) < .5) { put('obelisk', x, y + 2, L.roof[0]); } }
          else if (kind === 'sand') { row(1, x - w * .25, y + 1, 0, 0, 'y'); row(1, x + w * .3, y - t * .2, 0, 0, 'y'); }
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const c = j * nu + i, f = H[c], q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], x = (q[0][0] + q[2][0]) / 2, y = (q[0][1] + q[2][1]) / 2;
          if (!f) { if (K[c] >= 0 && l > 6 && ok > 5) { const t = rnd(h + c, 343); if (t < (o === GRID ? [.05, .07, .08, .13, .28, .38][lv - 7] : high && o !== VOID ? .34 : o === LINEA && lv < 8 ? .05 : o === VOID ? .07 : .26)) later.push({ name: '/' + (high && t < .2 ? 'i' : 'y') + (rnd(h + c, 64) * 4 | 0), x, y: y + 1, n: L.tree[rnd(h + c, 65) * L.tree.length | 0], s: v.id, small: true }); else if (l > 8 && t > .95) later.push({ name: '/' + ['bed', 'bench', 'bed', 'green'][rnd(h + c, 66) * 4 | 0], x, y: y + 1, n: L.roof[0], s: v.id, small: true }); } continue; }
          const get = (a, z) => a < 0 || z < 0 || a >= nu || z >= nv ? 0 : H[z * nu + a], N = [get(i, j - 1), get(i + 1, j), get(i, j + 1), get(i - 1, j)], X = [get(i - 1, j - 1), get(i + 1, j - 1), get(i + 1, j + 1), get(i - 1, j + 1)], same = e => e === f, fat = same(N[0]) && same(N[1]) && same(X[1]) || same(N[1]) && same(N[2]) && same(X[2]) || same(N[2]) && same(N[3]) && same(X[3]) || same(N[3]) && same(N[0]) && same(X[0]);
          for (const e of q) ink(e[0], e[1], 2); for (let e = 1; e < 4; e++) for (let z = 1; z < 4; z++) { const a = q[0], m = q[1], r = q[2], t = q[3], U = e / 4, V = z / 4; ink(a[0] * (1 - U) * (1 - V) + m[0] * U * (1 - V) + r[0] * U * V + t[0] * (1 - U) * V, a[1] * (1 - U) * (1 - V) + m[1] * U * (1 - V) + r[1] * U * V + t[1] * (1 - U) * V, 2); }
          out.push({ name: '#', x, y: y + 1.5, n: K[c] === 1 ? '#d3e2e0' : hues[(K[c] > 5 ? K[c] : hue) % hues.length], s: v.id, q: q.flat(), f, N, fat, o, t: K[c] === 3 || K[c] === 2 ? 1 : 0, g: K[c] === 4 ? 1 : 0, J: b.gate === 0 ? (i === nu - 1 ? 2 : 0) + (i === 0 ? 8 : 0) : 0, lv, high: o === GRID || tower && o > 4, h: h + c * 17 | 0, B: h, m: Math.imul(f * 7 + (fat ? 3 : 0) + N[0] + N[1] * 13 + N[2] * 169 + N[3] * 2197, 2654435) + K[c] | 0 });
        }
        if (l > 6) {                                   // 街路はここで確保する。8段階から街路樹、広い通りは両側に
          const e = (o === ORBIS ? 6 : st) / 2; for (let k = -b.W / 2; k <= b.W / 2; k += 2) for (const z of [-1, 1]) { for (let t = 0; t < e; t += 2) ink(...b.map(k, z * (b.D / 2 - t)), 3); } for (let k = -b.D / 2; k <= b.D / 2; k += 2) for (const z of [-1, 1]) for (let t = 0; t < e; t += 2) ink(...b.map(z * (b.W / 2 - t), k), 3);
          if (l > 7 && !(o === LINEA && lv < 8) && !(o === VOID && rnd(h, 347) < .6)) { const gap_ = 8.6, plant = (x, y, k) => { if (x < 0 || y < 0 || x >= S || y >= S || mask[key(x, y)] === 1 || block((y / CELL | 0) * M + (x / CELL | 0))) return; if (high && k % 4 === 1) out.push({ name: '/lamp', x, y, n: -1, s: v.id, small: true }); else out.push({ name: '/i' + (rnd(h + k, 64) * 2 | 0), x, y: y + .5, n: L.tree[rnd(h + k, 65) * L.tree.length | 0], s: v.id, small: true }); };
            const a = W / 2 + 2.6, z = D / 2 + 2.6, sides = o === GRID && lv < 11 ? lv < 9 ? rnd(h, 344) < .35 ? [2] : [] : lv < 10 ? [2] : [0, 2] : high ? [0, 1, 2, 3] : rnd(h, 344) < [0, 0, 0, 0, 0, 0, 0, .45, .6, .75, .85, .9][l - 1] ? [o === ORBIS || o === LINEA ? 2 : rnd(h, 345) * 4 | 0] : []; for (const e of sides) { const len = e & 1 ? D : W, m = Math.floor(len / gap_); for (let k = 0; k <= m; k++) { const t = (k - m / 2) * gap_; plant(...(e & 1 ? b.map(e === 1 ? a : -a, t) : b.map(t, e ? z : -z)), k + e * 40); } } }
        }
      }
    }
    for (const [k, a] of megas) for (const [dx, dy] of [[1, 0], [0, 1]]) {   // 屋上庭園の橋: 4階の高さで、街路をまたぐ
      const [i, j] = k.split(',').map(Number), z = megas.get(i + dx + ',' + (j + dy)); if (!z || Math.min(a.lv, z.lv) < 12 && rnd(a.h, 361) < .5) continue; const [X, Y] = [a.b.x, a.b.y], G = dx ? a.b.W - a.W : a.b.D - a.D, L = 3;
      const spans = [2, 6].map(q => [q, (dx ? a.H[q * a.nu + a.nu - 1] : a.H[(a.nv - 1) * a.nu + q]), (dx ? z.H[q * z.nu] : z.H[q])]).filter(q => q[1] >= 4 && q[2] >= 4); for (const [q, f1, f2] of spans) for (let e = 0; e < 2; e++) { const s0 = (dx ? a.D / a.nv : a.W / a.nu), p0 = q * s0 - (dx ? a.D : a.W) / 2 + e * s0 * .9, p1 = p0 + s0 * .9, o0 = (dx ? a.W : a.D) / 2, o1 = o0 + G, Q_ = dx ? [[X + o0, Y + p0], [X + o1, Y + p0], [X + o1, Y + p1], [X + o0, Y + p1]] : [[X + p0, Y + o0], [X + p1, Y + o0], [X + p1, Y + o1], [X + p0, Y + o1]]; out.push({ name: '#', x: (Q_[0][0] + Q_[2][0]) / 2, y: (Q_[0][1] + Q_[2][1]) / 2 + (dx ? 2 : 6), n: LIST[GRID].roof[0], s: a.v.id, q: Q_.flat(), f: 4, b: 3.3, N: dx ? [e ? 4 : 0, f2, e ? 0 : 4, f1] : [f1, e ? 0 : 4, f2, e ? 4 : 0], fat: true, o: GRID, t: 0, g: 1, J: 0, lv: 12, high: true, h: a.h + q * 7 + e, m: 77 + f1 * 3 + f2 }); }
    }
    const calm = s.villages.filter(v => v.order === LINEA && v.level < 8).map(v => [...mid(g, v).map(q => q * CELL), reachOf(v) * 1.2]);
    for (const l of out.royals || []) { const z = { p: l.p, at: l.at, L: l.at[l.at.length - 1] }; for (let k = 1; k * 13 < z.L; k++) { const [x, y, a, b] = along(z, k * 13), c = (y / CELL | 0) * M + (x / CELL | 0); if (s.terr[c] > 4 || g.at[c] >= 0) continue; for (const e of [-1, 1]) out.push({ name: k % 2 ? '/lamp' : '/i' + (rnd(k * 3 + e, 66) * 2 | 0), x: x - b * 9.6 * e, y: y + a * 9.6 * e + .5, n: k % 2 ? -1 : LIST[s.nations[l.n].order].tree[0], s: 0, small: true }); } }   // 王たちの道の街灯と並木
    for (const l of out.trunks || []) { const L = LIST[LINEA], T0 = l.at[0], T1 = l.at[l.at.length - 1], z = { p: l.p, at: l.at.map(q => q - T0), L: T1 - T0 }; for (let k = 1; k * 8 < z.L; k++) { const [x, y, a, b] = along(z, k * 8), c = (y / CELL | 0) * M + (x / CELL | 0); if (s.terr[c] > 4 || k % 3 && calm.some(([u, w, r]) => Math.hypot(u - x, w - y) < r)) continue; for (const e of [-1, 1]) out.push({ name: k % 5 === 2 ? '/lamp' : '/i' + (rnd(k * 3 + e, 64) * 2 | 0), x: x - b * 6.4 * e, y: y + a * 6.4 * e + .5, n: k % 5 === 2 ? -1 : L.tree[k % 2], s: 0, small: true }); } }
    for (const e of later) if (free(e.x, e.y, 0, [2, 2])) { fill(e.x, e.y, 0, [2.4, 2.4]); out.push(e); }
    // ORBIS の中心の広場: 段階とともに、泉、花壇、木の輪、街灯が増える
    for (const v of towns) if (v.order === ORBIS && v.hub?.[2] && !v.was) { const [x, y] = v.hub, lv = Math.min(v.level, TOP[ORBIS]), r = lv < 6 ? 12 : lv < 8 ? 16 : 22; if (seenHub.has(x + ',' + y)) continue; seenHub.add(x + ',' + y); ground.push({ k: 'plaza', f: 'oval', x, y, a: 0, w: r * 2, d: r * 2, o: ORBIS, h: v.id, s: v.id }); const L = LIST[ORBIS], ringOf = (n, q, name, tint) => { for (let k = 0; k < n; k++) { const t = (k + .5) / n * TAU, X = x + Math.cos(t) * q, Y = y + Math.sin(t) * q; if (free(X, Y, 0, [2, 2])) { fill(X, Y, 0, [2, 2]); out.push({ name: '/' + name, x: X, y: Y + 1, n: tint ? L.tree[k % 2] : -1, s: v.id, small: true }); } } };
      if (free(x, y, 0, [9, 8])) { fill(x, y, 0, lv > 7 ? [15, 13] : [10, 9]); out.push({ name: lv > 7 ? '/f1' : lv > 5 ? '/f0' : '/basin', x, y, n: -1, s: v.id }); } ringOf(lv < 6 ? 5 : lv < 8 ? 9 : 14, r - 2, 'i0', 1); if (lv > 5) ringOf(lv < 8 ? 4 : 7, r - 6, 'bench'); if (lv > 6) ringOf(lv < 8 ? 4 : 8, r - 4.4, 'lamp'); }
  }
  // RHIZOMA のクラスター。約11マスおきに1つの村が塊の中心になり、町の建物はそこへ集まる。ほかの村は、間をつなぐ田園(緑は控えめ)として描く。村の規則は変わらない
  const PACK = [0, 0, 0, 0, 40, 50, 59, 67, 75, 82, 90];
  function packs(g) {
    const S = g.s, M = M_(), all = S.villages.filter(v => v.order === RHIZOMA && !v.was); if (!all.some(v => v.level > 3)) return g; const heads = [], cap = new Map(), way = new Map(), gone = (a, b) => Math.hypot(a.cell % M - b.cell % M, (a.cell / M | 0) - (b.cell / M | 0));
    for (const v of [...all].sort((a, b) => (b.castle ? 1 : 0) - (a.castle ? 1 : 0) || a.id - b.id)) if (!heads.some(q => q.n === v.n && gone(q, v) < 11.5)) heads.push(v); for (const v of all) { let k = heads.find(q => q === v), d = 1e9; if (!k) for (const q of heads) if (q.n === v.n && gone(q, v) < d) { d = gone(q, v); k = q; } if (k) { way.set(v.id, k); cap.set(k.id, Math.max(cap.get(k.id) || 0, Math.min(TOP[RHIZOMA], v.level))); } }
    const list = S.villages.map(v => { const k = way.get(v.id); if (!k) return v; const l = cap.get(k.id); if (k === v) return l > 3 ? Object.create(v, { level: { value: l }, core: { value: PACK[l] } }) : v; return v.level > 3 ? Object.create(v, { level: { value: l > 8 ? 2 : 3 }, wild: { value: l } }) : v; });
    g.trunks ||= new Map(); const m = Object.create(g, { s: { value: Object.create(S, { villages: { value: list } }) } }); m.heads = heads.map(h => list.find(v => v.id === h.id)).filter(v => v.core); m.back = g; return m;
  }
  function* layout(g) {
    g = packs(g);
    const S = sim(), M = S.M, s = g.s, N = M * CELL / Q, out = [], ground = out.ground = [], lane = out.lane = new Uint8Array(M * M), kin = links(g); mask = mask?.length === N * N ? mask.fill(0) : new Uint8Array(N * N); if (!s.villages.length) return out;
    const block = i => i < 0 || i >= M * M || s.terr[i] > 2 || g.wall[i] || s.fence[i] || g.bar.has(i) || s.bridge[i], key = (x, y) => (y / Q | 0) * N + (x / Q | 0), ink = (x, y, k) => { if (x >= 0 && y >= 0 && x < M * CELL && y < M * CELL) mask[key(x, y)] = k; };
    const near = []; const box = new Uint8Array(M * M); for (const v of s.villages) { const r = Math.ceil(reachOf(v) / CELL) + 2, x = v.cell % M, y = v.cell / M | 0; for (let b = Math.max(0, y - r); b <= Math.min(M - 1, y + r); b++) box.fill(1, b * M + Math.max(0, x - r), b * M + Math.min(M - 1, x + r) + 1); } for (let c = 0; c < M * M; c++) if (box[c] && g.road[c]) near.push(c);
    for (const [v, l] of kin) if (v.order !== LINEA) { const [x, y] = mid(g, v); for (const q of l) { if (Math.min(lushOf(v), lushOf(q)) > 8 && rnd(Math.min(v.id, q.id) * 31 + Math.max(v.id, q.id), 48) > .4) continue; const [u, w] = mid(g, q), L = Math.hypot(u - x, w - y), r = 2.6; for (let j = Math.floor(Math.min(y, w) - r); j <= Math.max(y, w) + r; j++) for (let i = Math.floor(Math.min(x, u) - r); i <= Math.max(x, u) + r; i++) if (i >= 0 && j >= 0 && i < M && j < M && g.road[j * M + i]) { const a = i + .5 - x, b = j + .5 - y, t = (a * (u - x) + b * (w - y)) / L / L; if (t > .1 && t < .9 && Math.abs(a * (w - y) - b * (u - x)) / L < r) lane[j * M + i] = 1; } } }   // 街区の中を通る道は、細い路地にする。9段階からは、一部が並木道に広がる
    yield; let n = 0; const boss = new Map(s.villages.map(v => [v.id, v])); for (const c of near) if (!lane[c] && boss.get(s.land[c]) && lushOf(boss.get(s.land[c])) > 6) lane[c] = boss.get(s.land[c]).order === LINEA && boss.get(s.land[c]).level > 7 ? 1 : 2;
    { const big = c => { const b = near_[c] && boss.get(s.land[c]); return b && b.order !== LINEA && b.order !== VOID && b.order !== RHIZOMA && tall(b); }, near_ = new Uint8Array(M * M), done = new Uint8Array(M * M); for (const c of near) near_[c] = 1; for (const c of near) if (!done[c] && big(c)) { const l = [c]; done[c] = 1; for (let k = 0; k < l.length; k++) for (const d of [1, -1, M, -M, M + 1, M - 1, 1 - M, -1 - M]) { const e = l[k] + d; if (!done[e] && big(e)) { done[e] = 1; l.push(e); } } for (const e of l) lane[e] = l.length > 9 ? 3 : 1; } }   // 6階以上の町の道は、どれも広い大通り
    for (const v of s.villages) if (v.order === VOID && v.hub && v.level > 2) { const e = (v.hub[2] ? gap(lushOf(v)) - 7 : RULE.hole * CELL - 5) / CELL, [x, y] = v.hub.map(p => p / CELL); for (let j = Math.floor(y - e - .6); j <= y + e + .6; j++) for (let i = Math.floor(x - e - .6); i <= x + e + .6; i++) if (i >= 0 && j >= 0 && i < M && j < M && lane[j * M + i] > 1) lane[j * M + i] = 1; }
    { const done = new Uint8Array(M * M); for (const c of near) if (lane[c] === 2 && !done[c]) { const l = [c]; done[c] = 1; for (let k = 0; k < l.length; k++) for (const d of [1, -1, M, -M, M + 1, M - 1, 1 - M, -1 - M]) { const e = l[k] + d; if (lane[e] === 2 && !done[e]) { done[e] = 1; l.push(e); } } if (l.length < 7) for (const e of l) if (boss.get(s.land[e])?.order !== LINEA) lane[e] = 1; } }   // 短い切れはしは並木道にしない
    for (const c of typeof Look !== 'undefined' ? Look.bends(near, g.road) : []) { if (!(++n % 200)) yield; const o = boss.get(s.land[(c[2][1] / CELL | 0) * M + (c[2][0] / CELL | 0)])?.order, way = lane[(c[2][1] / CELL | 0) * M + (c[2][0] / CELL | 0)], w = (way === 1 ? 3 : o === LINEA ? 6 : WIDE[way > 1 ? Math.max(4, c[0]) : c[0]]) / 2 + (way === 3 ? 4.6 : way === 2 ? 2.6 : .4), L = Math.hypot(c[3][0] - c[1][0], c[3][1] - c[1][1]), m = Math.max(1, Math.ceil(L / 1.8)); for (let k = 0; k <= m; k++) { const [x, y] = point(c, k / m); for (let b = -w; b <= w; b += Q) for (let a = -w; a <= w; a += Q) if (a * a + b * b < w * w) ink(x + a, y + b, 1); } }
    { for (const { a, b, w: wide } of rivers(g)) { if (!(++n % 400)) yield; if (!box[Math.min(M - 1, b[1] / CELL | 0) * M + Math.min(M - 1, b[0] / CELL | 0)]) continue; const w = wide / 2 + 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / 2)); for (let q = 0; q <= m; q++) for (let d = -w; d <= w; d += Q) for (let e = -w; e <= w; e += Q) ink(a[0] + (b[0] - a[0]) * q / m + e, a[1] + (b[1] - a[1]) * q / m + d, 1); } }
    for (const v of s.villages) if (v.keep) { const e = v.keep === 3 ? 3 : 2, x = v.cell % M * CELL, y = (v.cell / M | 0) * CELL; for (let b = y - 5; b < y + e * CELL + 5; b += Q) for (let a = x - 4; a < x + e * CELL + 4; a += Q) ink(a, b, 1); }
    const SIZE = { h1: [6.4, 5.2], h2: [9.3, 6.8], h3: [9.9, 7.4], q: [10.4, 9.4], t: [10.8, 9.4], g: [12.5, 10.5], d: [4.6, 4], s: [6, 6], y: [3, 3], basin: [9.5, 7] };
    const free = (x, y, a, [w, d]) => { const p = Math.cos(a), q = Math.sin(a), nu = Math.ceil(w / 1.9), nv = Math.ceil(d / 1.9); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu - .5) * w, v = (j / nv - .5) * d, X = x + p * u - q * v, Y = y + q * u + p * v; if (X < 0 || Y < 0 || X >= M * CELL || Y >= M * CELL || mask[key(X, Y)] || block((Y / CELL | 0) * M + (X / CELL | 0))) return false; } return true; };
    const fill = (x, y, a, [w, d]) => { const p = Math.cos(a), q = Math.sin(a), nu = Math.ceil(w / 1.5), nv = Math.ceil(d / 1.5); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu - .5) * w, v = (j / nv - .5) * d; ink(x + p * u - q * v, y + q * u + p * v, 2); } };
    for (const l of out.trunks = avenues(g)) for (let i = 0; i < l.p.length - 1; i++) { const [x, y] = l.p[i], [u, w] = l.p[i + 1], m = Math.ceil(Math.hypot(u - x, w - y) / 2); for (let k = 0; k <= m; k++) for (let b = -8; b <= 8; b += Q) for (let a = -8; a <= 8; a += Q) if (a * a + b * b < 68) { const X = x + (u - x) * k / m + a, Y = y + (w - y) * k / m + b; if (X >= 0 && Y >= 0 && X < M * CELL && Y < M * CELL && mask[key(X, Y)] !== 1) ink(X, Y, 1); } }   // LINEA の太い道
    for (const l of out.royals = royals(g)) for (let i = 0; i < l.p.length - 1; i++) { const [x, y] = l.p[i], [u, w] = l.p[i + 1], m = Math.max(1, Math.ceil(Math.hypot(u - x, w - y) / 2)), r = ROYAL / 2 + 1.5; for (let k = 0; k <= m; k++) for (let b = -r; b <= r; b += Q) for (let a = -r; a <= r; a += Q) if (a * a + b * b < r * r) ink(x + (u - x) * k / m + a, y + (w - y) * k / m + b, 1); }   // 王たちの道
    const base = [], yard = [], tall_ = [9.9, 7.7], sizeOf = f => SIZE['h' + f] || tall_, lines = spines(g, lane), rings = s.villages.filter(v => v.order === ORBIS && v.hub).map(v => v.hub); yield;
    const rest = open(g, { out, ground, kin, lines, free, fill, SIZE }); for (let e; !(e = rest.next()).done && e.value !== 'build';) yield;
    yield* build(g, { out, base, yard, kin, ink, near, block, key, voids: s.villages.filter(v => v.order === VOID && v.hub), free, fill, ground });
    yield* rest;
    for (const late of [false, true]) for (const v of s.villages) {   // LUMEN の点の家は、どの町の並んだ家よりも後に、残った所へ置く
      if (late && v.order !== LUMEN && v.was?.o !== LUMEN) continue;
      yield; for (const [o, hub, part] of v.was ? [[v.order, v.hub, 0], [v.was.o, v.was.hub, 1]] : [[v.order, v.hub, -1]]) {
        const L = LIST[o], turn = Math.round((v.turn || 0) / 5) / 20, full = v.level > 1 ? 1 : .35 + .65 * Math.min(1, Math.round(v.pop / v.cap * 4) / 4);
        for (const e of slots(g, v, o, hub, lines, part < 0 ? kin.get(v) : null)) {
          if ((e.k === 'd') !== late) continue;
          if (part >= 0 && (rnd(e.h, 40) < turn) === !!part) continue; if (e.d > full) continue;   // 建て替えの途中では、新しい家が増えたぶん、古い家が減る
          if (v.level > 3 && (part >= 0 || !e.road || v.level > (o === VOID || o === GRID || o === RHIZOMA ? 4 : 5)) && e.k !== 'basin') continue;   // 4段階からは街区の建物(build)が主役
          if (!e.road && v.level < 7 && rnd(e.h, 44) > (o === LINEA && v.level > 3 ? 1 : THIN[v.level - 1])) continue;   // 農村のうちは家がまばら。街道の町になっても、道から離れた所はまだ空いている
          let k = e.k, name, size; const dice = rnd(e.h, 41); let tier = storey(o, v.level, e.d, dice);
if (k === 's' && v.level < 5) k = 'h'; if (o === ORBIS && k === 'h' && v.level > 4 && dice < .4 && rings.some(q => { const d = Math.hypot(q[0] - e.x, q[1] - e.y); return (q[0] !== hub[0] || q[1] !== hub[1]) && d < 170 && Math.abs((d - 16) % 24) < 2.5; })) k = 's';
          if (k === 'h' && o === RHIZOMA && tier > 2 && dice < .7 && free(e.x, e.y, 0, SIZE.t)) { k = 't'; name = 't' + fit('t', tier) + (rnd(e.h, 42) * 4 | 0); size = SIZE.t; }
          if (k === 'h') { tier = fit('h', tier); if (o === LUMEN || o === RHIZOMA || e.road) while (tier > 1 && !free(e.x, e.y, e.a, sizeOf(tier))) tier = fit('h', tier - 1); size = sizeOf(tier); name = 'h' + tier + (((Math.round(e.a / PI * 8) % 8) + 8) % 8) + (tier < 7 ? 'ab'[rnd(e.h, 42) * 2 | 0] : 'a'); }
          else if (k === 'g') { if (tier < 2) { name = 'h1' + (dice < .5 ? 0 : 4) + 'a'; size = SIZE.h1; } else if (tier < 4) { name = 'q' + tier; size = SIZE.q; } else { name = 'g' + MODEL.g.indexOf(fit('g', tier)); size = SIZE.g; } }
          else if (k === 'd') { name = 'd' + ((Math.round(e.a / PI * 4) % 4 + 4) % 4) + 'abc'[Math.min(2, dice * (v.level > 6 ? 3 : 2) | 0)]; size = SIZE.d; }
          else if (k === 's') { name = 's' + Math.max(0, Math.min(2, (v.level - 4) / 3 | 0)); size = SIZE.s; } else if (k === 'y') { name = 'y' + (dice * 4 | 0); size = SIZE.y; } else if (k === 'basin') { if (lushOf(v) > 11) continue; name = lushOf(v) > 8 ? 'f1' : 'basin'; size = SIZE.basin; }
          if (!free(e.x, e.y, k === 'h' ? e.a : 0, size)) continue; fill(e.x, e.y, k === 'h' ? e.a : 0, [size[0] + (k === 'd' ? .5 : .2), size[1] + (o === LUMEN && k === 'h' ? .4 : 1)]);
          const list = k === 'y' ? L.tree : o === LUMEN && k !== 'd' ? L.old : L.roof, hue = k === 'd' ? (Math.sin(e.x * .031 + Math.sin(e.y * .023) * 2) + Math.sin(e.y * .037 + 1) + 2) / 4 * .7 + dice * .3 : rnd(e.h, 43); out.push({ name: '/' + name, x: e.x, y: e.y + size[1] * (k === 'h' ? .1 : .3), n: k === 'basin' ? -1 : list[Math.min(list.length - 1, hue * list.length | 0)], s: v.id, small: k === 'y' });
        }
      }
    }
    yield* farms(g, { out, ground, free, fill });
    // 庭の木。空いた所に、秩序の色の葉で
    for (const v of s.villages) { yield; const L = LIST[v.order], [mx, my] = mid(g, v), R = reachOf(v) * 1.15, p = [.10, .16, .20, .42, .16, .2, .06][v.order] * (v.wild ? .3 : lushOf(v) > 8 ? 1.7 : 1), [hx, hy, own] = v.hub || [0, 0, 1]; for (let j = Math.floor((my * CELL - R) / 11); j * 11 <= my * CELL + R; j++) for (let i = Math.floor((mx * CELL - R) / 11); i * 11 <= mx * CELL + R; i++) { const h = i * 977 + j; if (rnd(h, 61) > p) continue; const x = (i + rnd(h, 62)) * 11, y = (j + rnd(h, 63)) * 11; if (Math.hypot(x - mx * CELL, y - my * CELL) > R || v.order === VOID && Math.max(Math.abs(x - hx), Math.abs(y - hy)) < (own ? 12 : RULE.hole * CELL) || !free(x, y, 0, SIZE.y)) continue; fill(x, y, 0, SIZE.y); out.push({ name: '/y' + (rnd(h, 64) * 4 | 0), x, y, n: L.tree[rnd(h, 65) * L.tree.length | 0], s: v.id, small: true }); } }
    ground.unshift(...base, ...yard); return out.sort((a, b) => a.y - b.y);
  }
  const signOf = g => { const s = g.s, M = M_(); let h = 0; for (const v of s.villages) h = Math.imul(h ^ v.id * 64 + v.level * 4 + (v.keep || 0) + (v.order || 0) * 5003 + Math.round((v.turn || 0) / 5) * 91 + (v.level < 2 ? Math.round(v.pop / v.cap * 4) * 7 : 0), 16777619) + v.cell | 0; for (let i = 0; i < M * M; i++) h = Math.imul(h, 31) + g.road[i] + (g.wall[i] ? 3 : 0) + (s.fence[i] ? 5 : 0) | 0; return h; };
  function pack(g, sign, list) { const M = M_(), rows = Array.from({ length: M }, () => []), mark = new Int32Array(M * M); for (const o of list) { const y = Math.min(M - 1, o.y / CELL | 0), x = Math.min(M - 1, o.x / CELL | 0); rows[y].push(o); mark[y * M + x] = Math.imul(mark[y * M + x], 31) + (o.m || 0) + o.name.charCodeAt(1) * 7 + o.name.charCodeAt(2) * 3 + (o.name.charCodeAt(3) || 0) * 11 + (o.x * 4 | 0) + (o.y * 4 | 0) * 5 + (o.n.length ? parseInt(o.n.slice(1), 16) : 0) | 0; } for (const o of list.ground || []) { const r = Math.hypot(o.w, o.d) / 2, k = Math.imul((o.x * 4 | 0) * 31 + (o.y * 4 | 0), 31) + o.w * 8 + o.k.charCodeAt(1) + (o.k.charCodeAt(0) << 5) | 0; for (let y = Math.max(0, (o.y - r) / CELL | 0); y <= Math.min(M - 1, (o.y + r) / CELL); y++) for (let x = Math.max(0, (o.x - r) / CELL | 0); x <= Math.min(M - 1, (o.x + r) / CELL); x++) { const u = (x + .5) * CELL - o.x, w = (y + .5) * CELL - o.y, c = Math.cos(o.a), q = Math.sin(o.a); if (Math.abs(u * c + w * q) < o.w / 2 + 6 && Math.abs(w * c - u * q) < o.d / 2 + 6) mark[y * M + x] = Math.imul(mark[y * M + x], 31) + k | 0; } } for (const l of [...list.trunks || [], ...list.royals || []]) for (const q of l.p) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const i = ((q[1] / CELL | 0) + y) * M + (q[0] / CELL | 0) + x; if (i >= 0 && i < M * M) mark[i] = Math.imul(mark[i], 31) + 99 + l.n | 0; } if (list.lane) for (let i = 0; i < M * M; i++) if (list.lane[i]) mark[i] = Math.imul(mark[i], 31) + 7 * list.lane[i] | 0; memo = { ...memo, g, sign, rows, mark, ground: list.ground || [], lane: list.lane, trunks: list.trunks || [], royals: list.royals || [] }; }
  const now = () => performance.now();
  function fresh(g, whole) {                           // 最初の1回はすぐに、遊んでいる間は1回4ミリ秒までに分けて計算する
    if (whole || memo.g !== g) { job = null; const it = layout(g); let e; while (!(e = it.next()).done); pack(g, signOf(g), e.value); memo.day = g.s.day; memo.version = g.version; due = now() + 1200; return memo; }
    if (job) { const t = now(); let e; do e = job.it.next(); while (!e.done && now() - t < 4); if (e.done) { pack(g, job.sign, e.value); job = null; due = now() + 1200; } return memo; }
    if (memo.day === g.s.day && memo.version === g.version || now() < due) return memo; memo.day = g.s.day; memo.version = g.version; due = now() + 1200; const sign = signOf(g); if (sign !== memo.sign) job = { sign, it: layout(g) }; return memo;
  }
  // 裏の側: 変わっていれば、いちどに並べ直す
  function tidy(g) { if (memo.g !== g) { if (!memo.g) return fresh(g, true); memo.g = g; memo.day = -1; } if (memo.day === g.s.day && memo.version === g.version) return; memo.day = g.s.day; memo.version = g.version; due = 1e15; const sign = signOf(g); if (sign === memo.sign) return; const it = layout(g); let e; while (!(e = it.next()).done); pack(g, sign, e.value); }
  const at = (g, X0, Y0, X1, Y1) => { const m = fresh(g), l = [], x0 = X0 * CELL, x1 = (X1 + 1) * CELL; for (let y = Math.max(0, Y0); y <= Math.min(m.rows.length - 1, Y1); y++) for (const o of m.rows[y]) if (o.x >= x0 && o.x < x1) l.push(o); return l; };

  /* ---------- 見た目: 大地の染まり方 ---------- */
  // 村ごとの染まった半径。look.js が少しずつ広げ、三角の小片を1枚ずつ塗り替える
  const stainOf = v => reachOf(v) * 1.4 + 18 + (v.level < 3 ? Math.min(1, v.pop / (v.cap || 1)) * 8 : 6);
  /* ---------- マーク ---------- */
  // 白い円、細い線のマーク、細い線の冠。1つの印に使う色は1色だけ。形は worldview/icons/icons.py と同じ
  let glyphs = null; const CROWN = { '王': 'M-7 0L-8 -9L-3.5 -5L0 -11L3.5 -5L8 -9L7 0Z', '王子': 'M-7 0L-7 -5L7 -5L7 0ZM0 -16.5L1.7 -12.6L5.9 -12.2L2.7 -9.4L3.7 -5.2L0 -7.5L-3.7 -5.2L-2.7 -9.4L-5.9 -12.2L-1.7 -12.6Z', '王族': 'M-7 0L-8.4 -5.2A2.7 2.7 0 1 1 -4.6 -5.6L-1.8 -8A2.9 2.9 0 1 1 1.8 -8L4.6 -5.6A2.7 2.7 0 1 1 8.4 -5.2L7 0Z' };
  const GLYPH = (() => {                               // [線, 塗り] の SVG の道筋。100×100 の枠
    const f = v => +v.toFixed(2), ci = (x, y, r) => `M${f(x - r)} ${f(y)}A${r} ${r} 0 1 0 ${f(x + r)} ${f(y)}A${r} ${r} 0 1 0 ${f(x - r)} ${f(y)}Z`, ln = (a, b, c, d) => `M${f(a)} ${f(b)}L${f(c)} ${f(d)}`, bx = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`, at = (r, a) => [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
    let rays = '', dots = '', net = '', cells = ''; for (let k = 0; k < 8; k++) rays += ln(...at(20, PI / 4 * k), ...at(k % 2 ? 38 : 46, PI / 4 * k)); for (let k = 0; k < 20; k++) { const r = 9.9 * Math.sqrt(k + .2); dots += ci(...at(r, k * 2.39996 - 1.1), f(Math.max(2.1, 5.4 - r * .075))); }
    const P = [[17, 24], [55, 13], [86, 38], [44, 52], [14, 76], [73, 81]]; for (const [i, j] of [[0, 1], [1, 2], [0, 3], [3, 4], [3, 5], [2, 5]]) { const [x, y] = P[i], [u, v] = P[j], d = Math.hypot(u - x, v - y), e = (u - x) / d * 6.5, w = (v - y) / d * 6.5; net += ln(x + e, y + w, u - e, v - w); } for (const [x, y] of P) net += ci(x, y, 6.5);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (!(i === 1 && j < 2)) cells += bx(10 + i * 33, 14 + j * 32, 14, 14);
    return [[rays, ci(50, 50, 6.5)], [ci(37, 61, 33) + ci(37, 61, 15.5) + ci(68, 33, 27), ''], ['M4 38L28 10L45 31L60 17L96 38M4 55H96M4 80C18 68 32 68 50 79S82 90 96 78', ''], ['', cells + bx(43, 6, 14, 54)], ['', dots], [net, ''], ['', bx(8, 8, 66, 7) + 'M92 8v66h-7v-66ZM92 92h-66v-7h66ZM8 92v-66h7v66Z']];
  })();
  function badge(c, x, y, k, o, role) {                 // (x, y) は印の下の中央
    glyphs ||= { g: GLYPH.map(l => l.map(d => d && new Path2D(d))), c: Object.fromEntries(Object.entries(CROWN).map(([k, d]) => [k, new Path2D(d)])) }; const ink = LIST[o].ink, [line, body] = glyphs.g[o], R = role === '王' ? 8 : 6.8;
    c.save(); c.translate(x, y - R); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = c.fillStyle = ink; c.lineWidth = .7; c.beginPath(); c.arc(0, 0, R, 0, 7); c.save(); c.fillStyle = '#fffefb'; c.fill(); c.restore(); c.stroke();
    c.save(); const q = R * 1.24 / 100; c.scale(q, q); c.translate(-50, -50); c.lineWidth = 5; if (line) c.stroke(line); if (body) c.fill(body); c.restore();
    if (role) { c.translate(0, -R - 1.6); c.scale(.42, .42); c.fillStyle = '#fffefb'; c.lineWidth = 1.7; c.fill(glyphs.c[role]); c.stroke(glyphs.c[role]); } c.restore();
  }
  const svg = (o, size = 22) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="${GLYPH[o][0]}" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="${GLYPH[o][1]}" fill="currentColor"/></svg>`;
  return { POWER, power, capAt, lined, fort, round, badge, svg, rivers, LIST, RULE, CENTRUM, ORBIS, LINEA, GRID, LUMEN, RHIZOMA, VOID, deal, dress, of, plan, hubOf, adopt, seize, stepTurn, restore, grid, hole, at, FLOORS, TOP, HIGH, ripe, lushOf, tall, gap: l => gap(l), ground: g => fresh(g).ground, lane: g => fresh(g).lane, trunks: g => fresh(g).trunks || [], royals, ROYAL, mark: g => fresh(g).mark, tidy, settle: g => fresh(g, true), stainOf, mid, rnd };
})();
if (typeof module !== 'undefined') module.exports = Order;
