/* 街路に沿った建物、公園、街路樹、街灯の置き場所。
   道と村の状態を読むだけで、記録は変えない。アーケードも模型も、同じ一覧を見て描く。
   Street.at(g, X0, Y0, X1, Y1)  マスの範囲(両端を含む)にある物を、奥から手前の順に返す
   1件は { k, x, y, a, v, n, s }
     k: h2 h3 h4 = 2階、3階、5階の家(間口10、奥行8)、p1 = 1×1マスの公園、p2 = 2×2マスの公園、t1 t2 = 街路樹、lamp = 街灯
     x, y: 足元の中心(地図の単位、1マス16)   a: 街路の向き(ラジアン、東から時計回り)。家は a の左手の側が街路(表)
     v: 0〜9の形の番号   n: 国   s: 属する村の id
   Street.all(g)   すべての一覧。中身が変わったときだけ、別の配列になる
   Street.form(g, v)  碁盤の目になる前の町(段階5から)の形。0〜9 目印のある形、10〜21 家並みだけの形、22 四角い囲み、23 円い広場
   Street.join(g, v)  碁盤の目の町がとなりとつながる側。東1、南2、西4、北8 の和で、つながらなければ0
   Street.settle(g)  小分けにせず、すぐに計算し直す(試験用)
   Street.mark(g)  マスごとの目印の数。変わったマスだけを描き直すのに使う */
var Street = (() => {
  const CELL = 16, Q = 2, WIDE = [0, 2.2, 4, 4.8, 5.8, 7.4], W = 10, D = 8, LOT = [0, 1], PI = Math.PI;
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  let memo = { g: null, version: -1, sign: 0, list: [], rows: [], mark: null }, bend = null;
  const sim = () => typeof Sim !== 'undefined' ? Sim : require('./sim.js');
  const point = ([, p, q, r], t) => [0, 1].map(k => p[k] * (1 - t) ** 2 + q[k] * 2 * t * (1 - t) + r[k] * t * t);
  const slope = ([, p, q, r], t) => { let x = (q[0] - p[0]) * (1 - t) + (r[0] - q[0]) * t, y = (q[1] - p[1]) * (1 - t) + (r[1] - q[1]) * t; if (Math.abs(x) + Math.abs(y) < 1e-6) { x = r[0] - p[0]; y = r[1] - p[1]; } return Math.atan2(y, x); };
  /* 町の形。近い町を2〜4つで1組にし、目印のある形は組に1つだけにする。番号の若い村から決めるので、あとから村ができても変わりにくい */
  let plan = { g: null, version: -1 };
  function shapes(g) {
    if (plan.g === g && plan.version === g.version) return plan; const S = sim(), M = S.M, s = g.s, form = new Map(), join = new Map(), pair = new Map(), heads = [], X = v => v.cell % M, Y = v => v.cell / M | 0, far = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));
    const loose = s.villages.filter(v => !S.squared(g, v)).sort((a, b) => a.id - b.id), size = new Map(), near = new Map();   // near は16マスごとの索引
    const cell = (v, a = 0, b = 0) => ((Y(v) >> 4) + b) * 64 + (X(v) >> 4) + a, about = (v, r) => { const l = [], k = Math.ceil(r / 16); for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) for (const o of near.get(cell(v, a, b)) || []) if (far(o, v) <= r) l.push(o); return l; };
    for (const v of loose) {
      const l = about(v, 30), kin = l.filter(o => o.n === v.n && far(o, v) <= 5 && !v.keep && !o.keep).sort((a, b) => far(a, v) - far(b, v) || a.id - b.id), seed = v.id * 31 + s.seed; let head = null, to = null;
      for (const o of kin) { const h = pair.get(o.id)?.head || o; if (size.get(h.id) < 4) { head = h; to = o; break; } }
      const used = new Set(l.filter(o => far(o, v) <= 10).map(o => form.get(o.id))), rare = rnd(seed, 71), pick = (from, n) => { const k = rnd(seed, 72) * n | 0; for (let i = 0; i < n; i++) { const f = from + (k + i * 5) % n; if (n % 5 && !used.has(f)) return f; } for (let i = 0; i < n; i++) { const f = from + (k + i) % n; if (!used.has(f)) return f; } return from + k; };
      if (head) { size.set(head.id, size.get(head.id) + 1); pair.set(v.id, { head, to }); } else size.set(v.id, 1);
      form.set(v.id, rare < .02 && !l.some(o => form.get(o.id) === 23) ? 23 : rare > .95 && !used.has(22) ? 22 : head ? pick(10, 12) : pick(0, 10));
      const c = cell(v); near.has(c) ? near.get(c).push(v) : near.set(c, [v]);
    }
    // 碁盤の目の町: 場所から決まる順に見て、まだ組のない町を4つ組か2つ組にする。およそ半分は1つのまま残す
    const lots = new Map(); for (const v of s.villages) if (v.level >= 7 && !v.keep && !v.castle && S.squared(g, v)) lots.set(v.cell, v);
    const open = (v, dx, dy) => { const o = lots.get(v.cell + 3 * dx + 3 * dy * M); if (!o || o.n !== v.n) return null; for (const k of [0, 1]) { const c = v.cell + (dx ? 2 + k * M : 2 * M + k); if (g.wall[c] || s.fence[c] || s.terr[c] > 2 || g.at[c] >= 0) return null; } return o; }, tie = (v, b) => join.set(v.id, (join.get(v.id) || 0) | b);
    const order = [...lots.values()].map(v => [rnd(v.cell, s.seed + 91), v]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id), idle = v => v && !join.has(v.id) ? v : null, SIDES = [[1, 0, 1, 4], [0, 1, 2, 8], [-1, 0, 4, 1], [0, -1, 8, 2]];
    const step = (v, [dx, dy]) => dx + dy > 0 ? open(v, dx, dy) : (o => o && open(o, -dx, -dy) === v ? o : null)(lots.get(v.cell + 3 * dx + 3 * dy * M));
    for (const [, v] of order) {
      if (join.has(v.id)) continue; const turn = rnd(v.cell, s.seed + 92), from = turn * 4 | 0, kind = rnd(v.cell, s.seed + 93); if (kind > .6) continue;
      let done = false; if (kind < .3) for (let i = 0; i < 4 && !done; i++) {
        const p = SIDES[(from + i) % 4], q = SIDES[(from + i + 1) % 4], a = idle(step(v, p)), b = idle(step(v, q)), c = a && b && idle(step(a, q)); if (!c || step(b, p) !== c) continue;
        tie(v, p[2]); tie(a, p[3]); tie(v, q[2]); tie(b, q[3]); tie(a, q[2]); tie(c, q[3]); tie(b, p[2]); tie(c, p[3]); done = true;
      }
      for (let i = 0; i < 4 && !done; i++) { const p = SIDES[(from + i) % 4], a = idle(step(v, p)); if (a) { tie(v, p[2]); tie(a, p[3]); done = true; } }
    }
    return plan = { g, version: g.version, form, join, pair };
  }
  function* layout(g) {                                 // 計算を小分けにできるよう、区切りごとに yield する
    const S = sim(), M = S.M, s = g.s, R = g.road, N = M * CELL / Q, grid = new Uint8Array(N * N), out = [], byId = new Map(s.villages.map(v => [v.id, v])), neat = new Map(), squared = v => { let q = neat.get(v.id); if (q === undefined) neat.set(v.id, q = S.squared ? !!S.squared(g, v) : true); return q; };
    const big = v => S.cells(v).length > 1, town = v => v.level >= 5 && !v.keep, lord = i => byId.get(s.land[i]);
    const block = i => i < 0 || i >= M * M || s.terr[i] > 1 || g.wall[i] || s.fence[i] || g.bar.has(i) || g.at[i] >= 0 || s.bridge[i], cellAt = (x, y) => (y / CELL | 0) * M + (x / CELL | 0);
    const key = (x, y) => (y / Q | 0) * N + (x / Q | 0), ink = (x, y, k) => { if (x >= 0 && y >= 0 && x < M * CELL && y < M * CELL) grid[key(x, y)] = k; }, fill = (x0, y0, x1, y1, k) => { for (let y = y0 + Q / 2; y < y1; y += Q) for (let x = x0 + Q / 2; x < x1; x += Q) ink(x, y, k); };
    // 1. 村の段階4から先の道だけを見る
    const seeds = []; for (let i = 0; i < M * M; i++) if (R[i] && g.at[i] < 0) { const v = lord(i); if (v && v.level >= 4) seeds.push(i); } if (!seeds.length) return out;
    const near = new Set(); for (const i of seeds) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const j = i + a + b * M; if (j >= 0 && j < M * M && R[j]) near.add(j); }
    const curves = (bend || Look.bends)([...near].sort((a, b) => a - b), R).filter(c => Math.hypot(c[3][0] - c[1][0], c[3][1] - c[1][1]) > 1);
    // 2. 道と敷地を、使えない所として塗る
    yield; let n = 0; for (const c of curves) { if (!(++n % 100)) yield; const w = WIDE[c[0]] / 2 + .3, L = Math.hypot(c[3][0] - c[1][0], c[3][1] - c[1][1]), m = Math.ceil(L / 1.6); for (let k = 0; k <= m; k++) { const [x, y] = point(c, k / m); for (let b = Math.floor((y - w) / Q); b <= (y + w) / Q; b++) for (let a = Math.floor((x - w) / Q); a <= (x + w) / Q; a++) if (((a + .5) * Q - x) ** 2 + ((b + .5) * Q - y) ** 2 < w * w) ink((a + .5) * Q, (b + .5) * Q, 1); } }
    for (const v of s.villages) if (v.level >= 3 || v.keep) { const e = v.keep === 3 ? 3 : big(v) ? 2 : 1, p = v.keep ? 5 : town(v) && squared(v) ? 3 : 0, x = v.cell % M * CELL, y = (v.cell / M | 0) * CELL; fill(x - p, y - p - (v.keep ? 0 : 0), x + e * CELL + p, y + e * CELL + p, 2); }
    const free = (x, y) => !grid[key(x, y)] && !block(cellAt(x, y));
    const rect = (x, y, a, w, d) => { const p = Math.cos(a), q = Math.sin(a), l = [], nu = Math.ceil(w / 1.7), nv = Math.ceil(d / 1.7); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = (i / nu - .5) * w, v = (j / nv - .5) * d; l.push([x + p * u - q * v, y + q * u + p * v]); } return l; };
    const put = (k, x, y, a, v, o) => out.push({ k, x, y, a, v, n: o.n, s: o.id });
    // 3. 公園。1マスも2×2マスも、道に面した空き地に置く
    for (const v of s.villages) if (town(v) && v.level >= 6) {
      yield;
      const x0 = v.cell % M, y0 = v.cell / M | 0, l = []; for (let b = -4; b <= 5; b++) for (let a = -4; a <= 5; a++) if (x0 + a > 1 && y0 + b > 1 && x0 + a < M - 3 && y0 + b < M - 3) l.push(v.cell + a + b * M);
      const own = i => s.land[i] === v.id && !R[i] && !block(i), sort = q => l.map(i => [rnd(i, q), i]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      if (v.level >= 7) {                               // 道に2マス以上面した、2×2マスの空き地。四方が道に近い所を選ぶ
        const kin = i => lord(i)?.n === v.n && !R[i] && !block(i), RIM = [[0, -1], [1, -1], [0, 2], [1, 2], [-1, 0], [-1, 1], [2, 0], [2, 1]], ways = i => RIM.filter(([a, b]) => R[i + a + b * M]).length; let best = -1, top = 1;
        for (const i of sort(3)) { if (!own(i) || !LOT.every(a => LOT.every(b => kin(i + a + b * M)))) continue; const w = ways(i); if (w > top && rect((i % M + 1) * CELL, ((i / M | 0) + 1) * CELL, 0, 24, 24).every(p => free(...p))) { top = w; best = i; } }
        if (best >= 0) { const x = (best % M + 1) * CELL, y = ((best / M | 0) + 1) * CELL; put('p2', x, y, 0, rnd(best, 5) * 10 | 0, v); fill(x - 16, y - 16, x + 16, y + 16, 3); }
      }
      let left = v.level >= 9 ? 2 : 1; for (const i of sort(4)) { if (!left) break; if (!own(i) || ![1, -1, M, -M].some(d => R[i + d])) continue; const x = (i % M + .5) * CELL, y = ((i / M | 0) + .5) * CELL; if (!rect(x, y, 0, 12, 12).every(p => free(...p))) continue; put('p1', x, y, 0, rnd(i, 5) * 10 | 0, v); fill(x - 8, y - 8, x + 8, y + 8, 3); left--; }
    }
    // 4. 曲線を端どうしでつないで1本の街路にし、長さに沿って両側に家を並べる
    const ends = new Map(), name = p => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4); curves.forEach((c, i) => { for (const e of [1, 3]) { const n = name(c[e]); ends.has(n) ? ends.get(n).push([i, e]) : ends.set(n, [[i, e]]); } });
    const used = new Set(), ways = [], grow = (l, end) => { for (;;) { const last = l[l.length - 1], n = (ends.get(name(last[3])) || []).find(([i]) => !used.has(i)); if (!n) return; used.add(n[0]); const c = curves[n[0]]; l.push(n[1] === 1 ? c : [c[0], c[3], c[2], c[1]]); } };
    curves.forEach((c, i) => { if (used.has(i)) return; used.add(i); const l = [c]; grow(l); const back = [[c[0], c[3], c[2], c[1]]]; grow(back); ways.push([...back.slice(1).reverse().map(c => [c[0], c[3], c[2], c[1]]), ...l]); });
    yield; const lines = ways.map(l => { const p = []; for (const c of l) for (let k = 0; k < 10; k++) { const t = k / 10, [x, y] = point(c, t); p.push([x, y, slope(c, t), c[0]]); } let d = 0; p.forEach((q, i) => { if (i) d += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); q.push(d); }); return p; });
    for (const p of lines) for (const side of [-1, 1]) { yield; let next = 0;
      for (const [x, y, , lv, d] of p) {
        if (d < next) continue; const v = lord(cellAt(x, y)); if (!v || !town(v) || squared(v)) continue;
        const e = p.find(q => q[4] >= d + W * .5 - .1), f = p.find(q => q[4] >= d + W - .1) || p[p.length - 1]; if (!e || f[4] - d < W * .6) continue;
        const a = Math.atan2(f[1] - y, f[0] - x), off = WIDE[lv] / 2 + 1.3 + D / 2, hx = e[0] - Math.sin(a) * off * side, hy = e[1] + Math.cos(a) * off * side, seed = Math.round(hx * 5) * 7919 + Math.round(hy * 5);
        if (v.level === 5 && rnd(seed, 2) < .28 || !rect(hx, hy, a, W - 2, D - 1.6).every(q => free(...q))) continue;
        for (const [q, r] of rect(hx, hy, a, W - 2, D - 1.6)) ink(q, r, 4);
        put(v.level >= 8 ? 'h4' : v.level >= 6 ? 'h3' : 'h2', hx, hy, (side > 0 ? a : a + PI) % (2 * PI), rnd(seed, 3) * 10 | 0, v); next = d + W - .2;
      } }
    // 組になった町の間を家で埋めて、1つの大きな居住地に見せる
    const { pair } = shapes(g); for (const v of s.villages) { const o = pair.get(v.id)?.to; if (!o || !town(v) || !town(o) || squared(v) || squared(o)) continue; yield;
      const mid = v => [(v.cell % M + 1) * CELL, ((v.cell / M | 0) + 1) * CELL], [x0, y0] = mid(v), [x1, y1] = mid(o), L = Math.hypot(x1 - x0, y1 - y0) || 1, a0 = Math.atan2(y1 - y0, x1 - x0); let left = 5;
      for (let k = 0; k < 24 && left; k++) { const seed = v.id * 53 + k, t = .2 + .6 * rnd(seed, 81), u = (rnd(seed, 82) - .5) * 44, x = x0 + (x1 - x0) * t - Math.sin(a0) * u, y = y0 + (y1 - y0) * t + Math.cos(a0) * u, a = a0 + (rnd(seed, 83) < .5 ? 0 : PI / 2) + (rnd(seed, 84) - .5) * .5, l = rect(x, y, a, W - 1, D - 1); if (!l.every(q => free(...q))) continue;
        for (const [q, r] of l) ink(q, r, 4); put(v.level >= 8 ? 'h4' : v.level >= 6 ? 'h3' : 'h2', x, y, (a + (rnd(seed, 85) < .5 ? PI : 0) + 2 * PI) % (2 * PI), rnd(seed, 86) * 10 | 0, v); left--; }
    }
    // 5. 街路樹と街灯。家のない所へ、道の両側に互いちがいに
    for (const p of lines) for (const side of [-1, 1]) { yield; let next = side > 0 ? 3 : 7, k = 0;
      for (const [x, y, a, lv, d] of p) {
        if (d < next) continue; const v = lord(cellAt(x, y)); if (!v || v.level < 4) continue; const tight = town(v) && squared(v), off = tight ? Math.max(4.4, WIDE[lv] / 2 + .9) : WIDE[lv] / 2 + 1.8, tx = x - Math.sin(a) * off * side, ty = y + Math.cos(a) * off * side; next = d + (v.level < 6 ? 11 : 8); if (!free(tx, ty)) { next = d + 2; continue; }
        const seed = Math.round(tx * 5) * 7919 + Math.round(ty * 5); if (v.level < 6 && rnd(seed, 6) < .3) continue; ink(tx, ty, 5); put(v.level >= 7 && k % 3 === 1 ? 'lamp' : v.level >= 6 && !tight ? 't2' : 't1', tx, ty, a, rnd(seed, 7) * 10 | 0, v); k++;
      } }
    return out.sort((a, b) => a.y - b.y);
  }
  const signOf = g => { const s = g.s, M = sim().M; let h = 0; for (const v of s.villages) h = Math.imul(h ^ v.id * 64 + v.level * 4 + (v.keep || 0), 16777619) + v.cell | 0; for (let i = 0; i < M * M; i++) h = Math.imul(h, 31) + g.road[i] + s.land[i] * 7 + (g.wall[i] ? 3 : 0) + (s.fence[i] ? 5 : 0) | 0; return h; };
  const pack = (g, sign, list) => { const M = sim().M, rows = Array.from({ length: M }, () => []), mark = new Uint16Array(M * M); for (const o of list) { const y = Math.min(M - 1, o.y / CELL | 0), x = Math.min(M - 1, o.x / CELL | 0); rows[y].push(o); mark[y * M + x] = mark[y * M + x] * 31 + o.k.charCodeAt(0) * 7 + o.k.charCodeAt(1) + (o.x * 4 | 0) + (o.y * 4 | 0) * 5; } memo = { ...memo, g, sign, list, rows, mark }; };
  let job = null, due = 0; const now = () => performance.now();
  // 最初の1回と settle ではすぐに全部を計算する。遊んでいる間は1回4ミリ秒までに分け、終わるまで前の一覧を返す
  function fresh(g, whole) {
    if (whole || memo.g !== g) { job = null; const sign = signOf(g); let e, it = layout(g); while (!(e = it.next()).done); pack(g, sign, e.value); memo.version = g.version; memo.day = g.s.day; due = now() + 400; return memo; }
    if (job) { const t = now(); let e; do e = job.it.next(); while (!e.done && now() - t < 4); if (e.done) { pack(g, job.sign, e.value); job = null; due = now() + 400; } return memo; }
    if (memo.version === g.version && memo.day === g.s.day || now() < due) return memo;
    memo.version = g.version; memo.day = g.s.day; due = now() + 400; const sign = signOf(g); if (sign !== memo.sign) job = { sign, it: layout(g) }; return memo;
  }
  const at = (g, X0, Y0, X1, Y1) => { const m = fresh(g), l = [], x0 = X0 * CELL, x1 = (X1 + 1) * CELL; for (let y = Math.max(0, Y0); y <= Math.min(m.rows.length - 1, Y1); y++) for (const o of m.rows[y]) if (o.x >= x0 && o.x < x1) l.push(o); return l; };
  return { at, form: (g, v) => shapes(g).form.get(v.id) ?? v.id % 22, join: (g, v) => shapes(g).join.get(v.id) || 0, all: g => fresh(g).list, mark: g => fresh(g).mark, settle: g => fresh(g, true), use: f => { bend = f; }, W, D };
})();
if (typeof module !== 'undefined') module.exports = Street;
