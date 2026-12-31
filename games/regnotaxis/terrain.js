// 架空の地形を番号(seed)から作る。隆起 → 川の侵食 → 地形分類 → 城の位置決め。
const Terrain = (() => {
  const M = 320, N = 640, C = M / 2;                      // 盤面のマス数 / 標高の細かさ
  const PLAIN = 0, HILL = 1, FOREST = 2, MOUNTAIN = 3, CLIFF = 4, MARSH = 5, FORD = 6, RIVER = 7, SEA = 8;
  const NAMES = ['平地', '丘', '森', '山', '急斜面', '沼', '浅瀬', '川', '海・湖'];

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Heap {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    push(key, val) {
      const { k, v } = this; let i = k.length; k.push(key); v.push(val);
      while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
      k[i] = key; v[i] = val;
    }
    pop() {
      const { k, v } = this, top = v[0]; this.key = k[0];
      const key = k.pop(), val = v.pop(), n = k.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1; if (c >= n) break;
          if (c + 1 < n && k[c + 1] < k[c]) c++;
          if (k[c] >= key) break;
          k[i] = k[c]; v[i] = v[c]; i = c;
        }
        k[i] = key; v[i] = val;
      }
      return top;
    }
  }

  function normalise(z) {
    let s = 0, q = 0; for (const v of z) s += v; s /= z.length;
    for (const v of z) q += (v - s) ** 2; q = Math.sqrt(q / z.length) || 1;
    return z.map(v => (v - s) / q);
  }
  function noise(R, f, ridge, oct = 5, N = M) {
    const out = new Float64Array(N * N); let amp = 1;
    for (let o = 0; o < oct; o++, amp *= .5) {
      const g = f * 2 ** o; if (g > N / 2) break;
      const w = g + 2, lat = Float64Array.from({ length: w * w }, () => R() + R() + R() - 1.5);
      const layer = new Float64Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * g, v = y / N * g, i = u | 0, j = v | 0;
        let a = u - i, b = v - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10);
        const p = j * w + i;
        layer[y * N + x] = (lat[p] * (1 - a) + lat[p + 1] * a) * (1 - b) + (lat[p + w] * (1 - a) + lat[p + w + 1] * a) * b;
      }
      const n = normalise(layer);
      for (let i = 0; i < out.length; i++) out[i] += amp * (ridge ? 1 - Math.abs(n[i]) : n[i]);
    }
    return normalise(out);
  }
  function warp(R, z, s, N = M) {
    const a = noise(R, 4, false, 3), b = noise(R, 4, false, 3), out = new Float64Array(N * N);
    const at = (x, y) => z[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x + s * a[y * N + x], v = y + s * b[y * N + x], i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j;
      out[y * N + x] = (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
    }
    return out;
  }
  function blur(z, n, k) {
    const o = z.slice();
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
      const i = y * n + x; o[i] = z[i] * (1 - k) + k * (z[i - 1] + z[i + 1] + z[i - n] + z[i + n]) / 4;
    }
    return o;
  }
  const NB = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414]];
  // 低い所から水位を上げ、全マスの流れ先と上流の広さを求める
  function flow(z, R, N, sea) {
    const F = z.slice(), par = new Int32Array(N * N).fill(-1), seen = new Uint8Array(N * N), order = [], h = new Heap();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if (!x || !y || x === N - 1 || y === N - 1 || sea && sea[y * N + x]) { const i = y * N + x; seen[i] = 1; h.push(F[i], i); }
    while (h.size) {
      const c = h.pop(), x = c % N, y = (c / N) | 0; order.push(c);
      for (const [a, b] of NB) {
        const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= N) continue;
        const p = v * N + u; if (seen[p]) continue;
        seen[p] = 1; F[p] = Math.max(F[p], F[c] - Math.log(1 - R() * .999) * 2e-5); par[p] = c; h.push(F[p], p);
      }
    }
    const A = new Float64Array(N * N).fill(1);
    for (let i = order.length - 1; i >= 0; i--) if (par[order[i]] >= 0) A[par[order[i]]] += A[order[i]];
    return { F, par, order, A };
  }
  const quantile = (a, q) => { const s = Float64Array.from(a).sort(); return s[Math.floor(q * (s.length - 1))]; };

  // 陸の形。0 は端まで陸。1〜4 は海に囲まれる。5 と 6 は大陸の一部で、陸が地図の端まで続く。どれも陸は必ずひと続きで、船がなくても全部の国へ歩いて行ける
  const SHAPES = ['大陸', '島', '三日月の島', '四つの半島', '内海', '海沿いの大陸', '内海のある大陸', '砂州でつながる島々', '入り江の海岸', '砂時計の島', '星の島', '渦巻きの島', '二重の輪の島'], CONTINENTS = [0, 5, 6], OPEN = [5, 6, 8];   // CONTINENTS: 大陸の形
  // 地勢。陸の形とは別に選ぶ。地形の割合を決める: hill・mt・cl は傾きの順位で、ここから上が丘・山・急斜面。f1 と f2 は森になりにくさ、riv は川の少なさ
  const RELIEFS = ['標準', '平原', '山岳', '深い森', '湖沼', '峡谷', '大平原', '大きな谷', '輪の山', '森の迷路', '水玉の湖'];
  const MIX = [{}, { hill: .68, mt: .92, cl: .97, f2: 1.3 }, { hill: .25, mt: .5, cl: .76, f1: .4 }, { f1: -1, f2: -.15 }, { hill: .55, mt: .82, cl: .92, lake: 1.15 }, { hill: .5, mt: .78, cl: .9, riv: .98, gorge: .45 },
    { hill: .84, mt: .978, cl: .993, f1: .5, f2: 1.05 }, { hill: .62, mt: .84, cl: .92, art: 'vale' }, { hill: .68, mt: .87, cl: .925, art: 'crown' }, { hill: .8, mt: .97, cl: .99, f1: 3, f2: 3, art: 'maze' }, { hill: .76, mt: .965, cl: .988, f2: 1.2, art: 'dots' }];
  const ISLES = [[-.6, .55, .3], [-.55, -.58, .32], [.6, -.52, .31], [.55, .6, .3], [0, .02, .27], [.02, -.78, .13], [-.8, -.02, .13], [.8, .06, .14], [-.02, .8, .14]], SPITS = [[0, 4], [1, 4], [2, 4], [3, 4], [1, 5], [5, 2], [1, 6], [6, 0], [2, 7], [7, 3], [0, 8], [8, 3]];   // 島と、島をつなぐ砂州
  // 絵のように決めた地勢。hard は起伏の倍率、wood は森 (1 森、-1 森なし)、pond は湖。座標は端から端までを -1〜1
  function sketch(kind, seed) {
    const R = rng(seed * 17 + 5), turn = R() * Math.PI * 2, cs = Math.cos(turn), sn = Math.sin(turn), n1 = noise(R, 4, false, 2), n2 = noise(R, 13, false, 2), none = { hard: 1, wood: 0, pond: false }, off = R() * 6.28;
    const rooms = [0, 1, 2, 3, 4].map(k => [R() * 6.28, R() * 6.28, k]);
    return (x, y) => {
      const i = y * M + x, u = (x + .5) / M * 2 - 1, v = (y + .5) / M * 2 - 1, a = u * cs + v * sn, b = v * cs - u * sn, w = n1[i], q = n2[i], d = Math.hypot(u, v) + .035 * w + .012 * q;
      if (kind === 'vale') { const c = Math.abs(b + .16 * Math.sin(a * 3.2 + off) + .03 * w); return { ...none, hard: c < .3 ? .22 : c < .42 ? 2.1 : .75 }; }      // まっすぐ抜ける広い谷。両側に山の壁
      if (kind === 'crown') { const t = Math.atan2(v, u) + off, gate = Math.abs(((t / (Math.PI * 2) * 5 % 1) + 1) % 1 - .5) > .39; return { ...none, hard: Math.abs(d - .56) < .07 ? .2 : d < .5 ? .3 : .6, wall: gate ? 0 : Math.abs(d - .56) < .032 + .012 * q ? 2 : Math.abs(d - .56) < .055 + .02 * q ? 1 : 0 }; }   // 山の輪。5か所に門
      if (kind === 'maze') { const l = Math.max(0, d * 6.5), k = Math.floor(l), [p, s] = rooms[k % 5], t = Math.atan2(v, u), open = [p, s].some(o => Math.abs(Math.atan2(Math.sin(t - o), Math.cos(t - o))) * d < .055); return { ...none, wood: l - k < .24 && k > 0 && k < 8 && !open ? 1 : -1 }; }   // 森の生け垣が輪になり、ところどころ切れている
      if (kind === 'dots') { const g = .4, row = Math.floor(v / g + 50), p = ((u / g + (row % 2 ? .5 : 0) + 50) % 1 - .5) * g, s = ((v / g + 50) % 1 - .5) * g, r = Math.hypot(p, s) + .006 * q; return { ...none, pond: r < .092 && Math.max(Math.abs(u), Math.abs(v)) < .95, wood: r > .092 && r < .122 ? 1 : 0 }; }   // まるい湖が並ぶ
      return none;
    };
  }
  function coast(seed, shape) {                        // 正が陸、負が海。端から端までを -1〜1 として形を決め、海岸線を揺らす
    const R = rng(seed * 31 + shape), big = noise(R, 5, false, 2, C), small = noise(R, 16, false, 3, C), turn = R() * Math.PI * 2, cs = Math.cos(turn), sn = Math.sin(turn), F = new Float64Array(C * C);
    const band = (u, v, a, b) => { const k = Math.max(0, Math.min(1, (u * a + v * b) / (a * a + b * b))); return Math.hypot(u - a * k, v - b * k); };
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const u = (x + .5) / C * 2 - 1, v = (y + .5) / C * 2 - 1, i = y * C + x, d = Math.hypot(u, v), a = u * cs + v * sn, b = v * cs - u * sn; let f;
      if (shape === 1) f = .84 - (Math.abs(u) ** 2.6 + Math.abs(v) ** 2.6) ** (1 / 2.6);
      else if (shape === 2) f = Math.min(.9 - d, Math.hypot(a - .5, b) - .5);
      else if (shape === 3) { f = .27 - d; for (const [p, q] of [[.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5]]) f = Math.max(f, .4 - Math.hypot(u - p, v - q), .13 - band(u, v, p, q)); }
      else if (shape === 5) f = .5 - a + .16 * Math.sin(b * 4 + turn * 3) + .13 * big[i];   // 片側だけが海
      else if (shape === 6) f = Math.hypot(a * .72, b) - .27 + .06 * big[i];
      else if (shape === 7) { f = -1; for (const [p, q, r] of ISLES) f = Math.max(f, r - Math.hypot(u - p, v - q)); for (const [i, j] of SPITS) f = Math.max(f, .042 - band(u - ISLES[i][0], v - ISLES[i][1], ISLES[j][0] - ISLES[i][0], ISLES[j][1] - ISLES[i][1])); }
      else if (shape === 8) { const bay = Math.max(0, Math.sin(b * 8.5 + turn * 2)) ** 1.6; f = .74 - a - 1.05 * bay * Math.max(0, Math.min(1, (a + .55) / .7)) + .05 * big[i]; }   // 細長い入り江がいくつも切れこむ
      else if (shape === 9) f = Math.min(.9 - Math.abs(a), .13 + .72 * Math.abs(a) ** 1.25 - Math.abs(b) * .98, .98 - d);
      else if (shape === 10) { const t = ((Math.atan2(v, u) - turn) / (Math.PI * 2) * 5 % 1 + 1) % 1, k = Math.abs(t - .5) * 2; f = .44 + .5 * k ** 1.5 - d; }
      else if (shape === 11) { const t = ((Math.atan2(v, u) - turn) / (Math.PI * 2) % 1 + 1) % 1, r = [0, 1].map(k => .06 + (t + k) * .42).filter(r => r < .78); f = Math.max(.13 - d, ...r.map(r => .14 - Math.abs(d - r))); }
      else if (shape === 12) { const t = Math.atan2(v, u) - turn, spoke = [0, 1, 2, 3].some(k => Math.abs(Math.atan2(Math.sin(t - k * Math.PI / 2), Math.cos(t - k * Math.PI / 2))) * d < .055); f = Math.max(.31 - d, .185 - Math.abs(d - .73), spoke && d < .8 ? .06 : -1); }
      else f = Math.min(.92 - d, d - .3);
      const e = Math.min(x, y, C - 1 - x, C - 1 - y) / C * 2; F[i] = OPEN.includes(shape) ? f + .03 * small[i] : Math.min(f + (shape > 10 ? .018 : .05) * big[i] + .022 * small[i], e - .07 + .025 * small[i], e - .02);   // 端は必ず海
      if (shape === 3 && (d < .16 || [[.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5]].some(([p, q]) => band(u, v, p, q) < .07))) F[i] = Math.max(F[i], .05);   // 半島の付け根は必ずつなぐ
    }
    if (shape === 7) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const u = (x + .5) / C * 2 - 1, v = (y + .5) / C * 2 - 1; if (SPITS.some(([i, j]) => band(u - ISLES[i][0], v - ISLES[i][1], ISLES[j][0] - ISLES[i][0], ISLES[j][1] - ISLES[i][1]) < .034)) F[y * C + x] = Math.max(F[y * C + x], .045); }   // 砂州は必ずつなぐ
    // いちばん大きい陸だけを残す。離れ小島は海にする
    const seen = new Uint8Array(C * C); let best = [];
    for (let i = 0; i < C * C; i++) { if (seen[i] || F[i] <= 0) continue; const l = [i]; seen[i] = 1; for (let k = 0; k < l.length; k++) { const c = l[k], x = c % C; for (const d of [x ? c - 1 : -1, x < C - 1 ? c + 1 : -1, c - C, c + C]) if (d >= 0 && d < C * C && !seen[d] && F[d] > 0) { seen[d] = 1; l.push(d); } } if (l.length > best.length) best = l; }
    const main = new Uint8Array(C * C); for (const c of best) main[c] = 1; for (let i = 0; i < C * C; i++) if (F[i] > 0 && !main[i]) F[i] = -.02;
    const at = n => { if (n === C) return F; const k = C / n; return Float64Array.from({ length: n * n }, (_, i) => { const x = Math.max(0, Math.min(C - 1.001, (i % n + .5) * k - .5)), y = Math.max(0, Math.min(C - 1.001, (((i / n) | 0) + .5) * k - .5)), u = x | 0, v = y | 0, a = x - u, b = y - v, p = v * C + u; return (F[p] * (1 - a) + F[p + 1] * a) * (1 - b) + (F[p + C] * (1 - a) + F[p + C + 1] * a) * b; }); };
    const turned = l => l.map(([a, b]) => [a * cs - b * sn, a * sn + b * cs]), spots = shape === 1 ? [[-.38, .38], [-.38, -.38], [.38, -.38], [.38, .38]] : shape === 3 ? [[-.5, .5], [-.5, -.5], [.5, -.5], [.5, .5]] : shape === 4 ? [[-.44, .44], [-.44, -.44], [.44, -.44], [.44, .44]] : shape === 6 ? [[-.56, .56], [-.56, -.56], [.56, -.56], [.56, .56]] : shape === 7 ? [[-.6, .55], [-.55, -.58], [.6, -.52], [.55, .6]] : shape === 8 ? turned([[-.1, .62], [-.1, -.62], [-.68, -.3], [-.68, .35]]) : shape === 9 ? turned([[-.62, .3], [-.62, -.3], [.62, -.3], [.62, .3]]) : shape === 10 ? [0, 1, 2, 3].map(k => { const t = turn + k * Math.PI * .4; return [Math.cos(t) * .6, Math.sin(t) * .6]; }) : shape === 11 ? [0, .75, 1.2, 1.62].map(k => { const t = turn + k * Math.PI * 2, r = .06 + k * .42; return [Math.cos(t) * r, Math.sin(t) * r]; }) : shape === 12 ? [[0, 0], [45, .72], [165, .72], [285, .72]].map(([q, r]) => { const t = turn + q * Math.PI / 180; return [Math.cos(t) * r, Math.sin(t) * r]; }) : shape === 5 ? [[.05, .5], [.05, -.5], [-.55, -.42], [-.55, .42]].map(([a, b]) => [a * cs - b * sn, a * sn + b * cs]) : [75, 150, 210, 285].map(q => { const t = turn + q * Math.PI / 180; return [Math.cos(t) * .56, Math.sin(t) * .56]; });
    return { at, spots };
  }

  function generate(seed, shape = 0, relief = 0) {
    const mix = { hill: .47, mt: .75, cl: .87, f1: .05, f2: .9, riv: .966, ...MIX[relief] };
    const R = rng(seed), shore = shape ? coast(seed, shape) : null, seas = {}; if (shore) for (const n of [C, M, N]) seas[n] = Uint8Array.from(shore.at(n), v => v <= 0 ? 1 : 0);
    const sink = n => { if (shore) for (let i = 0; i < n * n; i++) if (seas[n][i]) Z[i] = 0; };   // 海の高さは 0 にそろえる
    const land = warp(R, noise(R, 10, false, 2, C), 5, C), ridge = warp(R, noise(R, 16, true, 4, C), 4, C), rough = noise(R, 20, false, 3, C);
    let Z = Float64Array.from({ length: C * C }, (_, i) => 1 / (1 + Math.exp(-2.6 * (land[i] - .15))) * (.75 + .3 * ridge[i]) + .07 * rough[i]);
    if (shore) { const F = shore.at(C); Z = Z.map((v, i) => F[i] <= 0 ? 0 : (v + .25) * Math.min(1, .12 + F[i] / .16) + .02); }
    const level = z => { let lo = Infinity, hi = -Infinity; for (const v of z) { if (v < lo) lo = v; if (v > hi) hi = v; } return z.map(v => (v - lo) / (hi - lo)); };
    const erode = (n, times, k0) => {
      const U = Z.slice();
      for (let it = 0; it < times; it++) {
        const f = flow(Z, R, n, seas[n]); Z = f.F;
        for (const c of f.order) {
          const p = f.par[c]; if (p < 0) continue;
          const k = k0 * f.A[c] ** .45; Z[c] = (Z[c] + .015 * U[c] ** 2 + k * Z[p]) / (1 + k);
        }
        Z = blur(Z, n, .35); sink(n);
      }
    };
    // 倍の細かさにして、小さな起伏を足す
    const finer = (n, f, k) => {
      const m = n * 2, fine = noise(R, f, false, 2, m), z = Z;
      Z = Float64Array.from({ length: m * m }, (_, i) => {
        const x = Math.max(0, Math.min(n - 1.001, (i % m) / 2 - .25)), y = Math.max(0, Math.min(n - 1.001, ((i / m) | 0) / 2 - .25)), u = x | 0, v = y | 0, a = x - u, b = y - v, p = v * n + u;
        const h = (z[p] * (1 - a) + z[p + 1] * a) * (1 - b) + (z[p + n] * (1 - a) + z[p + n + 1] * a) * b;
        return h + fine[i] * k * (.25 + h);
      });
    };
    Z = level(Z); erode(C, 13, .06);                  // 粗い盤で大きな谷を作り、2回細かくして仕上げる
    Z = level(Z); finer(C, 60, .02); sink(M); erode(M, 4, .055);
    Z = level(Z); finer(M, 80, .012); sink(N);
    const f = flow(Z, R, N, seas[N]); Z = level(blur(f.F, N, .35)); sink(N);

    const H = new Float64Array(M * M), Af = new Float64Array(M * M);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
      const i = (2 * y + b) * N + 2 * x + a; H[y * M + x] += Z[i] / 4; Af[y * M + x] = Math.max(Af[y * M + x], f.A[i]);
    }
    const Hs = blur(H, M, .5), slope = new Float64Array(M * M), wet = noise(R, 18, false, 4);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const g = (u, v) => { const i = Math.max(0, Math.min(M - 1, v)) * M + Math.max(0, Math.min(M - 1, u)); return Hs[shore && seas[M][i] ? y * M + x : i]; };
      slope[y * M + x] = Math.hypot(g(x + 1, y) - g(x - 1, y), g(x, y + 1) - g(x, y - 1));
    }
    const art = mix.art && sketch(mix.art, seed), ink = art && Array.from({ length: M * M }, (_, i) => art(i % M, i / M | 0)); if (ink) for (let i = 0; i < M * M; i++) slope[i] *= ink[i].hard;
    const dry = a => shore ? a.filter((_, i) => !seas[M][i]) : a, hill = dry(slope), s1 = quantile(hill, mix.hill), s2 = quantile(hill, mix.mt), s3 = quantile(hill, mix.cl), mid = quantile(dry(Af), mix.riv);
    const T = new Array(M * M).fill(PLAIN);
    for (let i = 0; i < M * M; i++) {
      const w = wet[i];
      if (slope[i] >= s3) T[i] = CLIFF; else if (slope[i] >= s2) T[i] = MOUNTAIN;
      else if (slope[i] >= s1) T[i] = w > mix.f1 ? FOREST : HILL; else T[i] = w > mix.f2 ? FOREST : PLAIN;
      if (ink?.[i].wall) T[i] = ink[i].wall > 1 ? CLIFF : MOUNTAIN; if (ink && T[i] < MOUNTAIN) { if (ink[i].wood > 0) T[i] = FOREST; else if (ink[i].wood < 0 && T[i] === FOREST) T[i] = PLAIN; }
      if (shore && seas[M][i]) T[i] = SEA; else if (Af[i] >= mid) T[i] = RIVER;                   // 川はどこも橋がないと渡れない
    }
    for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) {
      const i = y * M + x; if (T[i] !== PLAIN || slope[i] > s1 * .6 || wet[i] < .25) continue;
      if ([-1, 1, -M, M].some(d => T[i + d] === RIVER)) T[i] = MARSH;
    }
    if (mix.lake) {                                    // 湖: 平らな所のくぼみ。海や地図の端からは離すので、陸は分かれない
      const L = noise(R, 9, false, 3), wavy = noise(R, 26, false, 3), F = shore && shore.at(M);
      for (let y = 5; y < M - 5; y++) for (let x = 5; x < M - 5; x++) { const i = y * M + x; if (L[i] + .22 * wavy[i] - .35 * slope[i] / s2 > mix.lake && !(F && F[i] < .07)) T[i] = SEA; }
      const seen = new Uint8Array(M * M); let best = [];   // 湖の中の小島は湖にする
      for (let i = 0; i < M * M; i++) { if (seen[i] || T[i] === SEA) continue; const l = [i]; seen[i] = 1; for (let k = 0; k < l.length; k++) { const c = l[k], x = c % M; for (const d of [x ? c - 1 : -1, x < M - 1 ? c + 1 : -1, c - M, c + M]) if (d >= 0 && d < M * M && !seen[d] && T[d] !== SEA) { seen[d] = 1; l.push(d); } } if (l.length > best.length) best = l; }
      const main = new Uint8Array(M * M); for (const c of best) main[c] = 1; for (let i = 0; i < M * M; i++) if (!main[i]) T[i] = SEA;
    }
    const rim = ink && shore && shore.at(M); if (ink) for (let i = 0; i < M * M; i++) if (ink[i].pond && T[i] !== SEA && !(shore && rim[i] < .07)) T[i] = SEA;
    if (mix.gorge) {                                   // 峡谷: 川の両岸を崖にする。ところどころ切れていて、そこなら橋を架けられる
      const L = noise(R, 14, false, 2), was = T.slice();
      for (let y = 3; y < M - 3; y++) for (let x = 3; x < M - 3; x++) {
        const i = y * M + x; if (was[i] === RIVER || was[i] === SEA || L[i] > mix.gorge) continue;
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (was[i + b * M + a] === RIVER) T[i] = CLIFF;
      }
    }
    // 大きい川は、マスの角どうしで途切れないように線としてつなぐ
    const rivers = [];
    for (let i = 0; i < N * N; i++) if (f.A[i] >= mid && f.par[i] >= 0 && !(shore && seas[N][i]) && !((mix.lake || mix.art === 'dots') && T[((i / N) >> 1) * M + (i % N >> 1)] === SEA)) rivers.push([i % N, (i / N) | 0, f.par[i] % N, (f.par[i] / N) | 0, f.A[i] / mid]);
    // 城: 四方それぞれで、まわりの平地がいちばん広い区画
    const castles = [];
    if (shore) for (const [u, v] of shore.spots) for (const gap of [75, 45, 0]) {     // 海のある地図: 形ごとに決めた4か所の近くで、平地の広い区画
      const px = (u + 1) / 2 * M, py = (v + 1) / 2 * M; let best = -1e9, at = -1;
      for (let y = 15; y < M - 15; y += 3) for (let x = 15; x < M - 15; x += 3) {
        const c = y * M + x, d = Math.hypot(x - px, y - py); if (d > 60 || castles.some(o => Math.hypot(o % M - x, ((o / M) | 0) - y) < gap) || [0, 1, M, M + 1].some(d => T[c + d] !== PLAIN)) continue; let s = -d * 2.5;
        for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) { const t = T[(y + b) * M + x + a]; s += t === PLAIN ? 1 : t === HILL || t === FOREST ? .6 : 0; }
        if (s > best) { best = s; at = c; }
      }
      if (at >= 0) { castles.push(at); break; }
    }
    if (shore && castles.length < 4) return { ...generate(seed + 10007, shape, relief), seed };   // 城を4つ置けない形なら、次の番号の地形を使う
    const passes = () => {                             // 急斜面で行き来が切れないように、城と城の間に山道を通す
      const D = new Float64Array(M * M).fill(Infinity), from = new Int32Array(M * M).fill(-1), h = new Heap(); D[castles[0]] = 0; h.push(0, castles[0]);
      while (h.size) { const c = h.pop(); if (h.key > D[c]) continue; for (const d of [-1, 1, -M, M]) { const e = c + d; if (e < 0 || e >= M * M || Math.abs(e % M - c % M) > 1 || T[e] === SEA) continue; const k = D[c] + (T[e] === CLIFF ? 40 : T[e] === RIVER ? 12 : 1); if (k < D[e]) { D[e] = k; from[e] = c; h.push(k, e); } } }
      for (const c of castles.slice(1)) for (let e = c; e >= 0; e = from[e]) for (const d of [0, 1, M, M + 1]) if (T[e + d] === CLIFF) T[e + d] = MOUNTAIN;
    };
    if (shore) passes();
    if (!shore)
    for (const [qx, qy] of [[0, 1], [0, 0], [1, 0], [1, 1]]) {
      let best = -1e9, at = 0;
      for (let y = 15; y < M / 2 - 30; y += 3) for (let x = 15; x < M / 2 - 30; x += 3) {   // 四方のうち、中央寄りに置く。外側にも広い土地が残る
        const cx = Math.floor((qx ? M - 1 - x : x) / 3) * 3, cy = Math.floor((qy ? M - 1 - y : y) / 3) * 3, c = cy * M + cx;
        if ([0, 1, M, M + 1].some(d => T[c + d] !== PLAIN)) continue;
        let s = 0;
        for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) { const t = T[(cy + b) * M + cx + a]; s += t === PLAIN ? 1 : t === HILL || t === FOREST ? .6 : 0; }
        s -= Math.hypot(x - M * .32, y - M * .32) * 2.5;
        if (s > best) { best = s; at = c; }
      }
      if (relief && !at) return { ...generate(seed + 10007, shape, relief), seed };
      castles.push(at);
    }
    if (!shore && relief) passes();
    return { seed, shape, relief, M, N, Z, H: Array.from(H), T, rivers, castles };
  }
  return { generate, rng, Heap, NAMES, SHAPES, CONTINENTS, RELIEFS, M, N, PLAIN, HILL, FOREST, MOUNTAIN, CLIFF, MARSH, FORD, RIVER, SEA };
})();
if (typeof module !== 'undefined') module.exports = Terrain;
