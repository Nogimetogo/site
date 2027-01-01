// 画面と操作。規則は sim.js、地形は terrain.js。
{
  const $ = id => document.getElementById(id), M = Terrain.M, CELL = 16, SIZE = M * CELL, KEY = 'regnotaxis-save-6';
  const cv = $('view'), mini = $('mini'); mini.width = mini.height = M;
  let ctx = cv.getContext('2d'), base = null, baseCtx = null, baseKey = '';
  let coins = [], span = false, g, landKey = '', landNext = 0, cam = { x: SIZE / 2, y: SIZE / 2, z: 1 }, tool = null, playing = false, rate = 14, lens = false, debt = 0, savedDay = 0;
  const X = c => (c % M + .5) * CELL, KY = () => Look.tilt, Y = c => (((c / M) | 0) + .5) * CELL * KY(), me = () => g.s.nations[0];
  const mid = v => v.keep === 3 ? CELL : Sim.big(v) || v.no ? CELL / 2 : 0, VX = v => X(v.cell) + mid(v), VY = v => Y(v.cell) + mid(v) * KY();   // 4マスの村は区画の中心
  const layer = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  /* ---------- 地形を絵にする ---------- */
  // 盤面が広いので、一枚の絵にはしない。全体の粗い絵(OV分の1)を下に敷き、見えている16×16マスの区画だけを細かく描いてためておく
  const TILE = 16, TN = Math.ceil(M / TILE), TPX = TILE * CELL, OV = 4, KEEP = 110; let far = null, farLand = null, chunks = new Map(), frameNo = 0, bucket = null;
  const COLOR = [[184, 193, 124], [161, 172, 104], [112, 145, 82], [141, 130, 101], [92, 86, 86], [128, 158, 118], [176, 188, 126], [150, 172, 118], [84, 138, 170]];
  let shade = null, grain = null;
  function paintTerrain(cv, ox, oy, area, q0) {        // cv: 左上が(ox, oy)で、1/q0 の大きさの絵。area の範囲だけを描く
    const c = cv.getContext('2d'), { Z, N, rivers } = g.map, T = g.s.terr, k = N / SIZE, [X0, Y0, X1, Y1] = area, W = (X1 - X0) / q0, img = c.createImageData(W, (Y1 - Y0) / q0), d = img.data;
    const at = (x, y) => Z[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))];
    if (!shade) {
      const sh = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) sh[y * N + x] = (at(x + 1, y) - at(x - 1, y) + at(x, y + 1) - at(x, y - 1)) + .5 * (at(x + 2, y) - at(x - 2, y) + at(x, y + 2) - at(x, y - 2));
      let q = 0, land = 0; for (const v of sh) if (v) { q += v * v; land++; } for (let i = 0; i < sh.length; i++) if (g.map.shape && !Z[i] || g.map.relief && T[(i / N >> 1) * M + (i % N >> 1)] === Terrain.SEA) sh[i] = 0; shade = { sh, q: Math.sqrt(q / land) }; grain ||= Float32Array.from({ length: 256 * 256 }, (_, i) => hash(i, 7) - .5);
    }
    const { sh, q } = shade;
    const soft = (x, y, s) => { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, r = (p, w) => grain[((w & 255) << 8) + (p & 255)]; return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b; };
    for (let y = Y0; y < Y1; y += q0) for (let x = X0; x < X1; x += q0) {
      const u = x * k - .5, v = y * k - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, i0 = Math.max(0, i), j0 = Math.max(0, j), i1 = Math.min(N - 1, i + 1), j1 = Math.min(N - 1, j + 1);
      const mix = f => (f[j0 * N + i0] * (1 - a) + f[j0 * N + i1] * a) * (1 - b) + (f[j1 * N + i0] * (1 - a) + f[j1 * N + i1] * a) * b;
      // マスの境目を揺らして、四角い縁を消す
      const wx = x + 17 * soft(x, y, 13) + 7 * soft(x + 900, y, 5), wy = y + 17 * soft(x, y + 700, 13) + 7 * soft(x, y + 300, 5);
      const cu = wx / CELL - .5, cw = wy / CELL - .5, ci = Math.floor(cu), cj = Math.floor(cw); let ca = cu - ci, cb = cw - cj; ca = ca * ca * (3 - 2 * ca); cb = cb * cb * (3 - 2 * cb);
      const kind = (p, w) => { const t = T[Math.max(0, Math.min(M - 1, w)) * M + Math.max(0, Math.min(M - 1, p))]; return t === 8 && Look.SEA ? Look.SEA.deep : COLOR[t === 4 ? 3 : t]; };
      const A = kind(ci, cj), B = kind(ci + 1, cj), C = kind(ci, cj + 1), D = kind(ci + 1, cj + 1), h = mix(Z);
      let l = 1 + mix(sh) / q * .19; l = Math.max(.58, Math.min(1.34, l)) * (1 + .1 * soft(x, y, 2.3) + .1 * soft(x, y, 21)) * (.93 + .16 * h);
      // 急斜面の色は、通れないマスの中だけに塗る。通れるマスへはにじませない
      const cx = (x / CELL) | 0, cy = (y / CELL) | 0, me = cy * M + cx; let cliff = 0;
      if (T[me] === 4) { const px = x - cx * CELL, py = y - cy * CELL, rag = 1.5 + 3 * (soft(x, y, 5) + .5); let e = 99; if (cx && T[me - 1] !== 4) e = Math.min(e, px); if (cx < M - 1 && T[me + 1] !== 4) e = Math.min(e, CELL - 1 - px); if (cy && T[me - M] !== 4) e = Math.min(e, py); if (cy < M - 1 && T[me + M] !== 4) e = Math.min(e, CELL - 1 - py); cliff = Math.max(0, Math.min(1, (e - rag + 2) / 3)); }
      const o = ((y - Y0) / q0 * W + (x - X0) / q0) * 4;
      for (let n = 0; n < 3; n++) d[o + n] = (((A[n] * (1 - ca) + B[n] * ca) * (1 - cb) + (C[n] * (1 - ca) + D[n] * ca) * cb) * (1 - cliff) + COLOR[4][n] * cliff) * l;
      d[o + 3] = 255;
    }
    c.putImageData(img, (X0 - ox) / q0, (Y0 - oy) / q0); c.save(); c.setTransform(1 / q0, 0, 0, 1 / q0, -ox / q0, -oy / q0); c.beginPath(); c.rect(X0, Y0, X1 - X0, Y1 - Y0); c.clip();
    // 川: 流れの線を中点でつなぎ、滑らかにする
    const p = v => (v + .5) / k; c.lineCap = c.lineJoin = 'round';
    if (!bucket) {                                      // 川の線を区画ごとに分けておく
      const next = new Map(rivers.map(r => [r[1] * N + r[0], r])); bucket = Array.from({ length: TN * TN }, () => []);
      for (const r of rivers) bucket[Math.min(TN - 1, (p(r[1]) / TPX) | 0) * TN + Math.min(TN - 1, (p(r[0]) / TPX) | 0)].push([...r, next.get(r[3] * N + r[2])]);
    }
    const near = []; for (let v = Math.max(0, Math.floor((Y0 - 40) / TPX)); v <= Math.min(TN - 1, (Y1 + 40) / TPX); v++) for (let u = Math.max(0, Math.floor((X0 - 40) / TPX)); u <= Math.min(TN - 1, (X1 + 40) / TPX); u++) near.push(...bucket[v * TN + u]);
    for (const [col, add] of [['#4c6f62', 3], ['#5b93b4', 0]]) {
      c.strokeStyle = col;
      for (const [x, y, u, v, f, n] of near) {
        c.lineWidth = Math.min(11, 2.6 + 2.5 * Math.log2(f + .3)) + add; if (c.lineWidth < 1.5) c.lineWidth = 1.5;
        c.beginPath(); c.moveTo((p(x) + p(u)) / 2, (p(y) + p(v)) / 2);
        if (n) c.quadraticCurveTo(p(u), p(v), (p(u) + p(n[2])) / 2, (p(v) + p(n[3])) / 2); else c.lineTo(p(u), p(v)); c.stroke();
      }
    }
    // 森の木、山の岩、浅瀬の石、湿地の草
    for (let b = Math.max(0, Math.floor(Y0 / CELL) - 2); b < Math.min(M, Y1 / CELL + 2); b++) for (let a = Math.max(0, Math.floor(X0 / CELL) - 2); a < Math.min(M, X1 / CELL + 2); a++) {
      const c0 = b * M + a, t = T[c0], x0 = a * CELL, y0 = b * CELL;
      const n = t === 2 ? 6 : t === 3 ? 1 : t === 4 ? 2 : t === 1 ? (hash(c0, 3) < .3 ? 1 : 0) : t === 6 ? 4 : t === 5 ? 5 : 0;
      for (let i = 0; i < n; i++) {
        const x = x0 + hash(c0, i * 2 + 11) * CELL, y = y0 + (i + hash(c0, i * 2 + 12)) / n * CELL;
        if ((t === 2 || t === 1) && q0 >= OV) { const s = 3.4 + hash(c0, i + 40) * 2; c.fillStyle = hash(c0, i + 60) < .5 ? '#3f6b3b' : '#5b8b4b'; c.fillRect(x - s / 2, y - s / 2, s, s); }
        else if (t === 2 || t === 1) tree(c, x, y, 2.6 + hash(c0, i + 40) * 1.5, hash(c0, i + 60));
        else if (t === 3) { if (hash(c0, 5) < .3) { c.fillStyle = '#0002'; c.fillRect(x + 1, y + 1, 4, 2); c.fillStyle = '#b8ae98'; c.beginPath(); c.moveTo(x - 2, y + 2); c.lineTo(x + 1, y - 3); c.lineTo(x + 4, y + 2); c.fill(); } }
        else if (t === 4) { const w = 4 + hash(c0, i + 5) * 3, x = x0 + w + hash(c0, i * 2 + 11) * (CELL - 2 * w), y = y0 + 6.5 + (i + hash(c0, i * 2 + 12)) / n * 5.5;   // 岩は通れないマスからはみ出さない
          c.fillStyle = '#2b2829'; c.beginPath(); c.moveTo(x - w, y + 4); c.lineTo(x, y - 6); c.lineTo(x + w, y + 4); c.fill(); c.fillStyle = '#a9a3a0'; c.beginPath(); c.moveTo(x - w, y + 4); c.lineTo(x, y - 6); c.lineTo(x - 1, y + 4); c.fill(); }   // 通れない急斜面は尖った岩で示す
        else if (t === 6) { c.fillStyle = '#d8dccb'; c.beginPath(); c.ellipse(x, y, 1.7, 1.1, 0, 0, 7); c.fill(); }
        else { c.strokeStyle = '#4f7a58'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 4); c.moveTo(x, y); c.lineTo(x + 1.5, y - 4); c.stroke(); }
      }
    }
    c.restore();
  }
  function tree(c, x, y, r, v) {
    c.fillStyle = '#16301e55'; c.beginPath(); c.ellipse(x + r * .7, y + r * .7, r * 1.1, r * .7, 0, 0, 7); c.fill();
    c.fillStyle = v < .5 ? '#3f6b3b' : '#4a7741'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = v < .5 ? '#639152' : '#74a05c'; c.beginPath(); c.arc(x - r * .28, y - r * .32, r * .55, 0, 7); c.fill();
  }
  // 領地の色、国境、畑、道路、橋、柵、城壁。16×16マスの区画に分け、変わった区画だけを1フレームに少しずつ描き直す
  let miniDue = false, miniNext = 0, sig = null, bent = null, dirty = new Set(), who = null, digs = new Set(), paveLook = null, paveOld = null;
  function paintLand() {
    const s = g.s, now = performance.now();
    if (!sig || now >= landNext) {
      landNext = now + (going() ? 700 : 260); const own = new Map(s.villages.map(v => [v.id, v.n])), next = new Int32Array(M * M), first = !sig;
      who = new Int8Array(M * M).fill(-1); { const land = s.land; let id = 0, n = -1; for (let i = 0; i < M * M; i++) { const l = land[i]; if (!l) continue; if (l !== id) { id = l; n = own.get(l) ?? -1; } who[i] = n; } } digs = new Set(); paveLook = g.road.slice();
      for (const e of g.segs) { const o = Sim.roadOf(g, e), k = Sim.paved(g, e); if (o.build && e.a.n === e.b.n) e.cells.forEach((c, i) => { if (i < k) paveLook[c] = Math.max(paveLook[c], o.lv + 1); else if (i === k) digs.add(c); }); }   // 舗装は端から1マスずつ進んで見える
      paveOld = paveLook.map(k => [0, 1, 1, 1, 2, 2][k]);   // 5段階をまだ描かない look.js のための値
      { const at = g.at, terr = s.terr, W = who, P = paveLook; for (let i = 0; i < M * M; i++) next[i] = W[i] + 1 | (at[i] >= 0) << 3 | (P[i] & 3) << 4 | P[i] >> 2 << 24 | terr[i] << 12; }
      for (const i of digs) next[i] |= 1 << 6; for (const i in s.bridge) if (s.bridge[i]) next[i] |= 1 << 7; for (const i in s.fence) { const f = s.fence[i]; if (f) next[i] |= (f.lv | f.n << 2) << 8; }   // 数の少ない物は、ある所だけを足す
      const walls_ = g.wall; for (let i = 0; i < M * M; i++) { const w = walls_[i]; if (w) next[i] |= (w ? 1 + (w.build / 20 | 0) + (Sim.wallHp(w, i) > 0 ? 8 : 0) + w.n * 16 + (w.lv || 0) * 64 : 0) << 16; }
      const bend = new Int16Array(M * M), road_ = g.road; for (let i = 0; i < M * M; i++) if (road_[i]) bend[i] = g.tidy[i] + 4 * (32 + Math.round(g.bend[i * 2] * 32)) + 256 * (32 + Math.round(g.bend[i * 2 + 1] * 32));   // 道が引き直されたところ
      let any = first; for (let i = 0; i < M * M; i++) if (first || next[i] !== sig[i] || bend[i] !== bent[i]) { any = true; if (Look.on) { if (Brush.on) break; Look.spot(i); continue; } const x = i % M, y = (i / M) | 0; for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = Math.floor((x + a) / TILE), v = Math.floor((y + b) / TILE); if (u >= 0 && v >= 0 && u < TN && v < TN) { dirty.add(v * TN + u); Look.touch(v * TN + u); } } }
      sig = next; bent = bend; if (any) miniDue = true;
    }
    if (miniDue && who && (!going() || now >= miniNext)) { miniDue = false; miniNext = now + 2000; paintMini(who); }   // 小さい地図は、進行中は2秒に1回まで
    if (Look.on) { landKey = 'ok'; return; }
    let k = 0; const all = landKey === ''; landKey = 'ok'; for (const t of dirty) { paintTile(farLand, 0, 0, t, OV); for (const q of [1, 2]) { const o = chunks.get(t * 4 + q); if (o) o.land = landOf(t, q, o.land); } dirty.delete(t); if (!all && ++k >= 5) break; }
  }
  const tileCells = t => { const tx = t % TN * TILE, ty = ((t / TN) | 0) * TILE, list = []; for (let y = Math.max(0, ty - 1); y < Math.min(M, ty + TILE + 1); y++) for (let x = Math.max(0, tx - 1); x < Math.min(M, tx + TILE + 1); x++) list.push(y * M + x); return list; };
  function landOf(t, q, old) {                         // 区画の領地の絵。何もない区画は作らない
    if (!old && !tileCells(t).some(i => who[i] >= 0 || g.road[i] || g.s.bridge[i] || g.s.fence[i] || g.wall[i])) return null;
    const cv = old || layer(TPX / q); paintTile(cv, t % TN * TPX, ((t / TN) | 0) * TPX, t, q); return cv;
  }
  function chunk(t, q) { const x = t % TN * TPX, y = ((t / TN) | 0) * TPX, o = { base: layer(TPX / q), land: null, used: frameNo }; paintTerrain(o.base, x, y, [x, y, x + TPX, y + TPX], q); o.land = landOf(t, q); chunks.set(t * 4 + q, o); return o; }
  function retouch(X0, Y0, X1, Y1) { Look.fresh(X0, Y0, X1, Y1); if (Look.on) return;                  // 開拓で変わったマスのまわりだけを描き直す
    paintTerrain(far, 0, 0, [X0, Y0, X1, Y1], OV);
    for (const [key, o] of chunks) { const q = key % 4, t = (key - q) / 4, x = t % TN * TPX, y = ((t / TN) | 0) * TPX, a = [Math.max(X0, x), Math.max(Y0, y), Math.min(X1, x + TPX), Math.min(Y1, y + TPX)]; if (a[0] < a[2] && a[1] < a[3]) paintTerrain(o.base, x, y, a, q); }
  }
  // 地面を描く。まだ細かい絵がない区画は粗い絵で見せておき、画面の中央に近い区画から少しずつ仕上げる
  // 広場の印: 噴水
  function fountain(t) { ctx.save(); ctx.translate(0, 21); ctx.fillStyle = '#16211c55'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 6.500, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#57b4d8'; ctx.beginPath(); ctx.ellipse(0, -.5, 9, 4.500, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; const h = 11 + Math.sin(t / 260) * 1.2; ctx.beginPath(); for (const k of [-6, 6]) { ctx.moveTo(0, -1); ctx.quadraticCurveTo(k * .3, -h - 2, k, -1.5); } ctx.moveTo(0, -1); ctx.lineTo(0, -h); ctx.stroke(); ctx.restore(); }
  function drawGround(k) {
    const W = cv.width, H = cv.height, q = k >= .6 ? 1 : k >= .27 ? 2 : 0, sx = v => Math.round((v - cam.x) * k + W / 2), sy = v => Math.round((v - cam.y) * k + H / 2); frameNo++;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high'; const lack = [];
    const show = (a, b, x, y, s, X0, Y0, X1, Y1) => { ctx.drawImage(a, x, y, s, s, X0, Y0, X1 - X0, Y1 - Y0); if (b) ctx.drawImage(b, x, y, s, s, X0, Y0, X1 - X0, Y1 - Y0); };
    if (!q) return show(far, farLand, 0, 0, SIZE / OV, sx(0), sy(0), sx(SIZE), sy(SIZE));
    const u0 = Math.max(0, Math.floor((cam.x - W / 2 / k) / TPX)), u1 = Math.min(TN - 1, Math.floor((cam.x + W / 2 / k) / TPX)), v0 = Math.max(0, Math.floor((cam.y - H / 2 / k) / TPX)), v1 = Math.min(TN - 1, Math.floor((cam.y + H / 2 / k) / TPX));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const t = v * TN + u; if (!chunks.has(t * 4 + q)) lack.push([Math.hypot((u + .5) * TPX - cam.x, (v + .5) * TPX - cam.y), t]); }
    lack.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); for (const [, t] of lack) { chunk(t, q); if (performance.now() - t0 > 9) break; }
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      const x = u * TPX, y = v * TPX, o = chunks.get((v * TN + u) * 4 + q), at = [sx(x), sy(y), sx(x + TPX), sy(y + TPX)];
      if (o) { o.used = frameNo; show(o.base, o.land, 0, 0, TPX / q, ...at); } else show(far, farLand, x / OV, y / OV, TPX / OV, ...at);
    }
    const most = Math.max(KEEP * q, (u1 - u0 + 1) * (v1 - v0 + 1) + 20); if (chunks.size > most) for (const [key] of [...chunks].filter(o => o[1].used < frameNo).sort((a, b) => a[1].used - b[1].used).slice(0, chunks.size - most)) chunks.delete(key);
  }
  function paintTile(cv, ox, oy, t, q) {
    const s = g.s, c = cv.getContext('2d'), tx = t % TN * TILE, ty = ((t / TN) | 0) * TILE, list = tileCells(t);
    c.save(); c.setTransform(1 / q, 0, 0, 1 / q, -ox / q, -oy / q); c.beginPath(); c.rect(tx * CELL, ty * CELL, TILE * CELL, TILE * CELL); c.clip(); c.clearRect(tx * CELL, ty * CELL, TILE * CELL, TILE * CELL);
    for (const i of list) {
      if (who[i] >= 0) farm(c, i, q);
    }
    if (q < OV) for (const i of list) if (who[i] >= 0) grove(c, i);
    c.lineWidth = 2.4; c.lineCap = 'round';
    for (const i of list) if (who[i] >= 0) {
      const x = i % M, y = (i / M) | 0; c.strokeStyle = s.nations[who[i]].color; c.beginPath();
      for (const [a, b, x1, y1, x2, y2] of [[1, 0, 15, 1, 15, 15], [-1, 0, 1, 1, 1, 15], [0, 1, 1, 15, 15, 15], [0, -1, 1, 1, 15, 1]]) {
        const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < M && v < M && who[v * M + u] === who[i]) continue;
        c.moveTo(x * CELL + x1, y * CELL + y1); c.lineTo(x * CELL + x2, y * CELL + y2);
      }
      c.globalAlpha = .8; c.stroke(); c.globalAlpha = 1;
    }
    paintRoads(c, list);
    for (const i of list) if (s.bridge[i]) {
      const wet = [[1, 0], [0, 1], [1, 1], [1, -1]].map(([a, b]) => [Math.atan2(b, a), (s.terr[i + b * M + a] >= 6) + (s.terr[i - b * M - a] >= 6)]).sort((a, b) => b[1] - a[1])[0][0];
      c.save(); c.translate(X(i), Y(i)); c.rotate(wet + Math.PI / 2); c.fillStyle = '#2a1d1266'; c.fillRect(-12, -2, 26, 9); c.fillStyle = '#8b6238'; c.fillRect(-13, -5, 26, 10); c.fillStyle = '#b98a54'; for (let q = -12; q < 13; q += 4) c.fillRect(q, -4, 2.6, 8); c.restore();
    }
    for (const i of list) if (s.fence[i]) paintFence(c, i, s.fence[i]);
    paintWalls(c, list); c.restore();
  }
  // 田園: 村の土地を、水田、実った稲、野菜畑、菜の花、れんげ、茶畑で埋める。となり合う2マスが1枚の田畑になる
  const CROPS = [['#8fb9a6', '#5f9a5c'], ['#9cc3b0', '#74a95f'], ['#d9bd55', '#b8953a'], ['#a9c25f', '#7fa143'], ['#93ad55', '#6d5a35'], ['#e6cf4a', '#8fae3c'], ['#d6a3b4', '#8fb35f'], ['#b5cf6e', '#8ab04c']];
  function farm(c, i, q) {
    const s = g.s, t = s.terr[i], cx = i % M, cy = (i / M) | 0, x = cx * CELL, y = cy * CELL, id = s.land[i]; if (t > 1) return;
    const road = g.road[i] > 0, lot = g.at[i], v = lot >= 0 ? s.villages[lot] : null;
    if (road || v && Sim.big(v)) {                      // 道ばたの草地と、町の庭
      c.fillStyle = v && v.level > 5 ? '#b9bd97' : '#a9c274'; c.globalAlpha = .75; c.fillRect(x, y, CELL, CELL); c.globalAlpha = 1;
      if (road && q < OV) for (let k = 0; k < 4; k++) { const h = hash(i, k + 70), side = hash(i, k + 80) < .5 ? 1.6 : 14; c.fillStyle = ['#f3e27a', '#f2f0e4', '#e39db4', '#7da24d'][(hash(i, k + 90) * 4) | 0]; const [a, b] = hash(i, k + 95) < .5 ? [h * 15, side] : [side, h * 15]; c.fillRect(x + a, y + b, 1.3, 1.3); }
      if (road && cy % 6 === 2 && t === 0) { c.fillStyle = '#6fa3b8'; c.fillRect(x, y + 12.8, CELL, 2.4); c.fillStyle = '#d7ecec99'; if (q < OV) c.fillRect(x + hash(i, 61) * 10, y + 13.6, 5, .6); }   // 用水路
      return;
    }
    const flat = hash(id, 41) < .5, u = flat ? cx + (id & 1) >> 1 : cx, w = flat ? cy : cy + (id & 1) >> 1, key = u * 641 + w, kind = t === 1 ? 3 + (hash(key, 43) < .6 ? 4 : 0) : v ? 7 : [0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 5, 6, 7, 7][(hash(key, 43) * 13.99) | 0], [base, line] = CROPS[kind];
    c.fillStyle = base; c.globalAlpha = t === 1 ? .66 : .84; c.fillRect(x, y, CELL, CELL); c.globalAlpha = 1;
    if (q < OV) {
      const across = hash(key, 44) < .5, step = kind === 4 ? 3.2 : 2.7;
      c.strokeStyle = line; c.lineWidth = kind === 4 ? 1.5 : 1; c.globalAlpha = .62; if (kind !== 4 && kind !== 7) c.setLineDash(kind > 4 ? [1.2, 1.3] : [1.6, 1]); c.beginPath();
      if (kind !== 7 || !v) for (let k = 1.8; k < CELL; k += step) { if (across) { c.moveTo(x, y + k); c.lineTo(x + CELL, y + k); } else { c.moveTo(x + k, y); c.lineTo(x + k, y + CELL); } } c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      if (kind < 2) { c.fillStyle = '#eef7f4'; c.globalAlpha = .5; c.fillRect(x + 2 + hash(i, 45) * 6, y + 3 + hash(i, 46) * 8, 5, .8); c.fillRect(x + 4 + hash(i, 47) * 6, y + 2 + hash(i, 48) * 11, 3, .7); c.globalAlpha = 1; }   // 水面の光
    }
    // あぜ道: 田畑の境だけに引く
    const same = d => s.land[i + d] === id && !g.road[i + d] && g.at[i + d] < 0 && s.terr[i + d] === t && (flat ? ((i + d) % M + (id & 1) >> 1) * 641 + (((i + d) / M) | 0) : (i + d) % M * 641 + ((((i + d) / M) | 0) + (id & 1) >> 1)) === key;
    c.fillStyle = '#c6cf8a'; if (!same(1)) c.fillRect(x + CELL - 1.1, y, 1.1, CELL); if (!same(-1)) c.fillRect(x, y, 1.1, CELL); if (!same(M)) c.fillRect(x, y + CELL - 1.1, CELL, 1.1); if (!same(-M)) c.fillRect(x, y, CELL, 1.1);
  }
  // 並木、庭の木、わら束
  function grove(c, i) {
    const s = g.s, t = s.terr[i], x = i % M * CELL, y = ((i / M) | 0) * CELL, lot = g.at[i]; if (t > 1) return;
    if (g.road[i]) { if (g.s.loose || [-1, 1, -M, M].some(d => g.at[i + d] >= 0 && g.s.villages[g.at[i + d]].level > 3)) return;   // 育った町の並木は street.js が置く
      const h = g.road[i - 1] && g.road[i + 1], v = g.road[i - M] && g.road[i + M]; if (h !== v && hash(i, 51) < .62) for (const k of [4, 12]) { if (hash(i, k + 52) < .3) continue; if (h) tree(c, x + k, y + 2.2, 1.9, hash(i, k)); else tree(c, x + 2.2, y + k, 1.9, hash(i, k)); } return; }
    if (lot >= 0) { const v = s.villages[lot]; if (!Sim.big(v)) { tree(c, x + 2.5, y + 3, 2.1, hash(i, 53)); if (hash(i, 54) < .6) tree(c, x + 14, y + 13.5, 1.8, hash(i, 55)); } else if (hash(i, 56) < .5) tree(c, x + 2 + hash(i, 57) * 12, y + 3, 1.8, hash(i, 58)); return; }
    const h = hash(i, 59); if (h < .07) { tree(c, x + 12, y + 5, 2.6, .2); tree(c, x + 8, y + 4, 2, .8); }
    else if (h < .13) for (const [a, b] of [[5, 6], [10, 7], [7, 11]]) { c.fillStyle = '#5a45202e'; c.fillRect(x + a - 1, y + b + 1, 4, 1.6); c.fillStyle = '#cfa748'; c.beginPath(); c.moveTo(x + a - 1.8, y + b + 2); c.lineTo(x + a, y + b - 2.4); c.lineTo(x + a + 1.8, y + b + 2); c.fill(); }
  }
  // 柵、石垣、櫓付き石垣。となりの柵とつなぐ
  function paintFence(c, i, f, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g.s.fence[i + a + b * M]?.n === f.n)) {
    const x = X(i), y = Y(i), col = g.s.nations[f.n].color; if (!near.length) near = [[1, 0], [-1, 0]];
    if (f.lv === 1) { for (const [a, b] of near) for (const q of [1, 5]) { const u = x + a * q, v = y + b * q; c.fillStyle = '#5d3f22'; c.fillRect(u - 1.4, v - 7, 3.2, 12); c.fillStyle = '#a37a49'; c.fillRect(u - 1.4, v - 7, 1.7, 11); } c.strokeStyle = f.plain ? '#8a6238' : col; c.lineWidth = 2; c.beginPath(); for (const [a, b] of near) { c.moveTo(x, y - 2); c.lineTo(x + a * 8, y + b * 8 - 2); } c.stroke(); return; }
    for (const [a, b] of near) {
      if (a) { const u = a > 0 ? x : x - 8; c.fillStyle = '#10181455'; c.fillRect(u, y + 4, 8, 4); c.fillStyle = '#77766f'; c.fillRect(u, y - 3, 8, 8); c.fillStyle = '#a3a296'; c.fillRect(u, y - 5, 8, 3); c.fillStyle = '#5b5a54'; c.fillRect(u + 3, y - 2, 1, 6); c.fillRect(u, y + 1, 8, 1); }
      else { const v = b > 0 ? y : y - 8; c.fillStyle = '#10181455'; c.fillRect(x + 4, v, 3, 8); c.fillStyle = '#8b8a81'; c.fillRect(x - 4, v, 8, 8); c.fillStyle = '#a3a296'; c.fillRect(x - 3, v, 5, 8); c.fillStyle = '#5b5a54'; c.fillRect(x - 4, v + 4, 8, 1); }
    }
    if (f.lv === 3) { c.fillStyle = '#10181466'; c.fillRect(x - 4, y + 4, 13, 4); c.fillStyle = '#6b4a2b'; c.fillRect(x - 5, y - 12, 2.4, 17); c.fillRect(x + 3, y - 12, 2.4, 17); c.fillStyle = '#9a7042'; c.fillRect(x - 6, y - 13, 12, 5); c.fillStyle = '#2f2418'; c.fillRect(x - 4, y - 17, 8, 4); c.fillStyle = col; c.beginPath(); c.moveTo(x - 8, y - 16); c.lineTo(x, y - 23); c.lineTo(x + 8, y - 16); c.fill(); }
    else if (!f.plain) { c.fillStyle = col; c.fillRect(x - 2, y - 7, 4, 3); }
  }
  // 町の城壁: 今の段階の柵、石垣、櫓付き石垣で描く。道路が通る所は門にする
  function paintTown(c, i, w) {
    const W = g.wall, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => W[i + a + b * M]?.n === w.n), x = X(i), y = Y(i), col = g.s.nations[w.n].color, line = near.length === 2 && near[0][0] === -near[1][0] && near[0][1] === -near[1][1];
    const lv = w.build >= 100 ? w.lv : w.lv - 1; c.globalAlpha = lv ? 1 : .35 + w.build / 200;
    const a = near[0]?.[0], out = a ? M : 1, gate = line && g.road[i + out] && g.road[i - out];
    if (!gate) paintFence(c, i, { lv: lv === 3 && !Sim.towered(w, i) ? 2 : lv || 1, n: w.n, plain: true }, near);
    else {                                             // 門: 両側の柱と、上にわたした梁
      const post = (u, v) => { if (lv < 2) { c.fillStyle = '#5d3f22'; c.fillRect(u - 2, v - 9, 4, 14); c.fillStyle = '#a37a49'; c.fillRect(u - 2, v - 9, 2, 13); } else { c.fillStyle = '#77766f'; c.fillRect(u - 3, v - 8, 6, 13); c.fillStyle = '#a3a296'; c.fillRect(u - 3, v - 10, 6, 4); } };
      if (a) { post(x - 6, y); post(x + 6, y); c.fillStyle = col; c.fillRect(x - 8, y - 11, 16, 3); } else { post(x, y - 5); post(x, y + 7); c.fillStyle = col; c.fillRect(x - 1.5, y - 12, 3, 14); }
    }
    if (lv && w.build < 100) { c.fillStyle = '#e8c27a'; c.fillRect(x - 6, y - 8, 1.2, 12); c.fillRect(x + 5, y - 8, 1.2, 12); c.fillRect(x - 6, y - 8, 12, 1.2); }   // 建て替え中の足場
    c.globalAlpha = 1;
  }

  // 道路: けもの道、土の道、砂利道、石畳、立派な石畳。となりの道路のマスとつなぐ
  function paintRoads(c, list) {
    const R = paveLook, on = i => R[i] || g.s.bridge[i], segs = [[], [], [], [], [], []], free = g.s.loose; if (free) for (const b of Look.bends(list, R)) segs[b[0]].push(b); else
    for (const i of list) {
      if (!R[i] || g.at[i] >= 0) continue; const x = i % M, y = (i / M) | 0; let any = false;
      const e = x < M - 1 && on(i + 1), d = y < M - 1 && on(i + M), w = x > 0 && on(i - 1), n = y > 0 && on(i - M);
      if (e) { segs[Math.min(R[i], R[i + 1] || 9)].push([i, i + 1]); any = true; } if (d) { segs[Math.min(R[i], R[i + M] || 9)].push([i, i + M]); any = true; }
      if (y < M - 1 && x < M - 1 && on(i + M + 1) && !e && !d) { segs[Math.min(R[i], R[i + M + 1] || 9)].push([i, i + M + 1]); any = true; }
      if (y < M - 1 && x > 0 && on(i + M - 1) && !w && !d) { segs[Math.min(R[i], R[i + M - 1] || 9)].push([i, i + M - 1]); any = true; }
      if (!any && !w && !n) segs[R[i]].push([i, i]);
    }
    const run = (list, width, col, dash) => { c.strokeStyle = col; c.lineWidth = width; c.setLineDash(dash || []); if (free) { Look.trace(c, list); return c.setLineDash([]); } c.beginPath(); for (const [a, b] of list) { c.moveTo(X(a), Y(a)); c.lineTo(X(b) + (a === b ? .1 : 0), Y(b)); } c.stroke(); c.setLineDash([]); };
    c.lineCap = c.lineJoin = 'round';
    // 区間に沿って粒をまく: n個、道の幅w、draw(x, y, 乱数)
    const strew = (list, n, w, draw) => { if (free) { for (const b of list) for (let k = 0; k < n; k++) { const r = i => hash(b[2][0] * 3 + b[2][1] * 7 | 0, k * 5 + i), t = r(1), p = Look.along(b, t), q = Look.along(b, Math.min(1, t + .05)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = (r(2) - .5) * w; draw(p[0] - (q[1] - p[1]) / l * u, p[1] + (q[0] - p[0]) / l * u, r(3)); } return; } for (const [a, b] of list) for (let k = 0; k < n; k++) { const t = hash(a, k + b), u = (hash(a, k + 31) - .5) * w, dx = X(b) - X(a), dy = Y(b) - Y(a), l = Math.hypot(dx, dy) || 1; draw(X(a) + dx * t - dy / l * u, Y(a) + dy * t + dx / l * u, hash(b, k + 57)); } };
    c.globalAlpha = .75; run(segs[1], 2.2, '#a98f5c', [5, 2.6]); c.globalAlpha = 1; strew(segs[1], 4, 5, (x, y, r) => { c.fillStyle = r < .5 ? '#6f8f45' : '#87a557'; c.fillRect(x, y - 1.6, .9, 2.2); });
    run(segs[2], 4, '#8d7044'); run(segs[2], 2.7, '#cbaa73');
    run(segs[3], 4.8, '#7d7462'); run(segs[3], 3.6, '#b9ad94'); strew(segs[3], 12, 3.2, (x, y, r) => { c.fillStyle = r < .5 ? '#8f8674' : '#ddd4bf'; c.fillRect(x, y, 1, .9); });
    run(segs[4], 5.8, '#76726a'); run(segs[4], 4.4, '#bdb9ab'); strew(segs[4], 9, 3.4, (x, y, r) => { c.fillStyle = r < .5 ? '#86826f' : '#9b9786'; c.fillRect(x, y, 1.7, .8); });
    run(segs[5], 7.4, '#5f5b52'); run(segs[5], 6.6, '#efe9d6'); run(segs[5], 4.8, '#a7a18f'); c.lineCap = 'butt';   // 立派な石畳: 明るい縁石と、並んだ敷石
    if (free) { c.strokeStyle = '#d3cdba'; c.lineWidth = 1.5; for (const [d, k] of [[-1.15, 0], [1.15, 1.3]]) { c.lineDashOffset = k; c.setLineDash([2.1, .57]); Look.trace(c, segs[5], d * .7, -d * .7); } c.setLineDash([]); c.lineDashOffset = 0; }
    else for (const [a, b] of segs[5]) { const dx = X(b) - X(a), dy = Y(b) - Y(a), l = Math.hypot(dx, dy) || 1, p = dx / l, q = dy / l; for (let t = 1.3, k = 0; t < l; t += 2.67, k++) for (const u of [-1.15, 1.15]) { const o = t + (u > 0 ? 1.3 : 0); c.fillStyle = ['#cdc7b4', '#d9d3c1', '#c2bca9'][hash(a, k + (u > 0 ? 90 : 9)) * 3 | 0]; c.save(); c.transform(p, q, -q, p, X(a) + p * o, Y(a) + q * o); c.fillRect(-1, u - .9, 2.1, 1.8); c.restore(); } }
    c.fillStyle = '#edc152'; for (const i of list) if (digs.has(i)) { c.fillRect(X(i) - 6, Y(i) - 6, 4, 4); c.fillRect(X(i) + 2, Y(i) + 2, 4, 4); }   // 工事中
  }
  // 城壁: 石の壁と角の塔。破られたマスは瓦礫になり、道路と交わる所は門になる
  function paintWalls(c, list) {
    const W = g.wall, up = i => W[i] && Sim.wallHp(W[i], i) > 0; c.lineCap = 'butt';
    for (const i of list) {
      const w = W[i]; if (!w) continue; const x = X(i), y = Y(i), col = g.s.nations[w.n].color;
      if (!up(i)) { c.fillStyle = '#8f8878'; for (let k = 0; k < 7; k++) c.fillRect(x - 7 + hash(i, k) * 12, y - 5 + hash(i, k + 9) * 10, 3.5, 2.6); continue; }
      if (w.lv) { paintTown(c, i, w); continue; }
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => W[i + a + b * M] === w), raw = w.build < 60;
      c.globalAlpha = .45 + .55 * w.build / 100;
      for (const [a, b] of near) {
        if (a) { const x0 = a > 0 ? x : x - 8; c.fillStyle = '#10181455'; c.fillRect(x0, y + 5, 8, 4); c.fillStyle = raw ? '#8a6a42' : '#8d8778'; c.fillRect(x0, y - 4, 8, 10); c.fillStyle = raw ? '#b48b58' : '#d9d3c2'; c.fillRect(x0, y - 7, 8, 4); c.fillStyle = '#6f695b'; c.fillRect(x0 + 1, y - 7, 2, 1.6); c.fillRect(x0 + 5, y - 7, 2, 1.6); }
        else { const y0 = b > 0 ? y : y - 8; c.fillStyle = '#10181455'; c.fillRect(x + 4, y0, 3, 8); c.fillStyle = raw ? '#8a6a42' : '#aaa392'; c.fillRect(x - 4, y0, 8, 8); c.fillStyle = raw ? '#b48b58' : '#d9d3c2'; c.fillRect(x - 3, y0, 5, 8); c.fillStyle = '#6f695b'; c.fillRect(x - 4, y0 + 2, 1.6, 3); c.fillRect(x + 2.4, y0 + 2, 1.6, 3); }
      }
      c.globalAlpha = 1;
      const straight = near.length === 2 && near[0][0] === -near[1][0] && near[0][1] === -near[1][1];
      if (!straight) { c.fillStyle = '#10181466'; c.fillRect(x - 5, y + 5, 15, 5); c.fillStyle = '#c4bdab'; c.fillRect(x - 7, y - 10, 14, 17); c.fillStyle = '#958e7d'; c.fillRect(x + 2, y - 10, 5, 17); c.fillStyle = '#e6e0cf'; c.fillRect(x - 8, y - 13, 16, 4); c.fillStyle = col; c.fillRect(x - 3, y - 20, 9, 5); c.fillStyle = '#3a2b1e'; c.fillRect(x - 4, y - 20, 1.5, 8); }
      else { const [a, b] = near[0], p = i + (a ? M : 1), q = i - (a ? M : 1); if (g.road[p] && g.road[q] && (g.yard[p] === w) !== (g.yard[q] === w)) { c.fillStyle = '#c4bdab'; c.fillRect(x - 7, y - 9, 14, 16); c.fillStyle = '#3a2b1e'; c.beginPath(); c.arc(x, y, 4, Math.PI, 0); c.fill(); c.fillRect(x - 4, y, 8, 7); c.fillStyle = col; c.fillRect(x - 7, y - 11, 14, 3); } }
    }
  }
  function paintMini(who) {
    const own = Look.theme?.mini;
    const c = mini.getContext('2d'), img = c.createImageData(M, M), rgb = g.s.nations.map(n => [1, 3, 5].map(k => parseInt(n.color.substr(k, 2), 16)));
    // 色は、国と地形の組み合わせごとに先に決めておく
    const tone = [], clip = new Uint8ClampedArray(4), d = new Uint32Array(img.data.buffer), terr = g.s.terr, at = g.at, one = new Uint32Array(clip.buffer); for (let n = -1; n < rgb.length; n++) for (let t = 0; t < 9; t++) { const k = t === 8 && Look.SEA ? Look.SEA.deep.map(v => v / .8) : own ? own[t] : t === 7 ? [91, 147, 180] : COLOR[t]; for (let h = 0; h < 2; h++) { for (let q = 0; q < 3; q++) clip[q] = h ? 245 : n >= 0 ? k[q] * .3 + rgb[n][q] * .7 : k[q] * .8; clip[3] = 255; tone[(n + 1) * 18 + t * 2 + h] = one[0]; } }
    for (let i = 0; i < M * M; i++) d[i] = tone[(who[i] + 1) * 18 + terr[i] * 2 + (at[i] >= 0)];
    c.putImageData(img, 0, 0);
    if (founding) for (const f of founding.rivals) { const x = f.cell % M + 1, y = ((f.cell / M) | 0) + 1; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = f.color; c.fill(); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#2b3230'; c.beginPath(); c.arc(x, y, 16, 0, 7); c.stroke(); }   // 王を置く前に、敵の都を印で示す
  }

  /* ---------- 動くもの ---------- */
  const dark = (h, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function house(x, y, s, col) {
    ctx.fillStyle = '#1a201866'; ctx.fillRect(x - s * .3, y + s * .1, s * 1.5, s * .6);
    ctx.fillStyle = '#ece2c6'; ctx.fillRect(x - s * .6, y - s * .1, s * 1.2, s * .75); ctx.fillStyle = '#c9bb97'; ctx.fillRect(x + s * .1, y - s * .1, s * .5, s * .75);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - s * .85, y); ctx.lineTo(x - s * .1, y - s * .85); ctx.lineTo(x + s * .85, y); ctx.fill();
    ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.moveTo(x - s * .1, y - s * .85); ctx.lineTo(x + s * .85, y); ctx.lineTo(x + s * .1, y); ctx.fill();
  }
  // 町の建物: 上から見た屋上と窓のある壁
  function block(x, y, w, h, col, n, wall = ['#d5d2c8', '#c7b8a0']) {
    ctx.fillStyle = '#1a201877'; ctx.fillRect(x - w / 2 + 2, y - 1, w + 2, 4);
    ctx.fillStyle = wall[n % 2]; ctx.fillRect(x - w / 2, y - h, w, h + 1); ctx.fillStyle = '#0002'; ctx.fillRect(x + w / 2 - 2, y - h, 2, h + 1);
    ctx.fillStyle = '#42576a'; for (let q = -h + 4.5; q < -1; q += 3.2) for (let p = -w / 2 + 1.3; p < w / 2 - 2; p += 3) ctx.fillRect(x + p, y + q, 1.7, 1.7);
    ctx.fillStyle = col; ctx.fillRect(x - w / 2 - .5, y - h - 2, w + 1, 3.6);
  }
  // 建物の型: 段階ごとに10種類。並び方5つと左右の向きで10通りにし、家の形、目印、高い建物の屋上を型ごとに変える
  const SMALL = [[[-3.5, -3], [4, 0], [-2.5, 5], [4.5, 5.5], [0, -6]], [[0, -4.5], [-4.8, 1], [4.8, 1], [0, 6], [-5, 6.5]], [[-5, -4], [0, -2.5], [5, -1], [-1, 5.5], [5, 6]], [[4.5, -5], [-4, -5], [4.5, .5], [4.5, 6], [-4.5, 6]], [[-4.5, -1.5], [2, 3], [5, -4.5], [-3, 6], [-1, -6]]];
  const MIDDLE = [[[-9, -9], [2, -10], [11, -6], [-10, 1], [0, 2], [10, 5], [-5, 11], [5, 12]], [[0, -11], [-9, -7], [9, -7], [-12, 2], [12, 2], [-8, 10], [8, 10], [0, 12]], [[-11, -10], [-4, -10], [4, -10], [11, -10], [-11, 8], [-4, 9], [4, 9], [11, 8]], [[-11, -9], [-11, -1], [-11, 7], [-2, -8], [6, -10], [12, -3], [0, 11], [9, 10]], [[8, -11], [1, -7], [-6, -3], [-12, 2], [12, -2], [5, 3], [-3, 8], [9, 11]]];
  const HOUSE = [[0, 0, 1], [1, 1, 0], [2, 0, 2], [0, 3, 0], [3, 3, 1], [4, 0, 4], [1, 2, 1], [5, 5, 0], [4, 4, 1], [2, 5, 3]], WALLS = [['#d5d2c8', '#c7b8a0'], ['#c98f6e', '#b5775a'], ['#e6e0d0', '#d2c7ae'], ['#a9b3b5', '#c4cbca'], ['#dcc48f', '#cbb079'], ['#d5d2c8', '#b5775a'], ['#b8c4b0', '#d9dccd'], ['#c7b8a0', '#a08f7a'], ['#e9ddd0', '#d9b9a4'], ['#9fa6ae', '#c9bba6']];
  const tri = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.fill(); }, box_ = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }, disc = (c, x, y, r, a = 0, b = 7) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, a, b); ctx.fill(); };
  function cottage(k, x, y, s, col) {                    // 家の形: 0 切妻 1 寄せ棟 2 長屋 3 丸いわら屋根 4 平らな屋根 5 高い急な屋根
    if (!k) return house(x, y, s, col); const w = k === 2 ? 1.5 : 1; box_('#1a201866', x - s * .3 * w, y + s * .1, s * 1.5 * w, s * .6);
    if (k === 3) { box_('#e2d3b0', x - s * .6, y, s * 1.2, s * .6); disc('#c79a4b', x, y, s * .85, Math.PI, 0); disc('#0002', x + s * .1, y, s * .75, -1.5, 0); return box_(col, x - s * .15, y - s * 1.05, s * .3, s * .3); }
    box_('#ece2c6', x - s * .6 * w, y - s * .1, s * 1.2 * w, s * .75); box_('#c9bb97', x + s * .1 * w, y - s * .1, s * .5 * w, s * .75);
    if (k === 4) { box_(col, x - s * .75, y - s * .6, s * 1.5, s * .6); box_('#0003', x - s * .75, y - s * .12, s * 1.5, s * .12); return box_('#fff5', x - s * .5, y - s * .48, s * .45, s * .25); }
    if (k === 5) { tri(col, x - s * .8, y, x, y - s * 1.45, x + s * .8, y); return tri('#0003', x, y - s * 1.45, x + s * .8, y, x + s * .1, y); }
    const a = s * .85 * w, b = k === 2 ? a * .82 : a * .4; tri(col, x - a, y, x - b, y - s * .75, x + b, y - s * .75, x + a, y); tri('#0003', x + b * .4, y - s * .75, x + b, y - s * .75, x + a, y, x + a * .5, y);
    if (k === 2) box_('#3a2b1e', x - s * .15, y + s * .15, s * .35, s * .5);
  }
  function emblem(k, x, y, s, col) {                     // 型ごとの目印。s はだいたいの高さ
    const w = '#efe8d4', d = '#4a3a2a';
    if (k === 0) { tri(w, x - s * .22, y, x - s * .13, y - s * .7, x + s * .13, y - s * .7, x + s * .22, y); disc(col, x, y - s * .7, s * .15, Math.PI, 0); ctx.strokeStyle = '#fff'; ctx.lineWidth = s * .07; ctx.beginPath(); for (const q of [.5, 2.07]) { ctx.moveTo(x - Math.cos(q) * s * .5, y - s * .68 - Math.sin(q) * s * .5); ctx.lineTo(x + Math.cos(q) * s * .5, y - s * .68 + Math.sin(q) * s * .5); } ctx.stroke(); }   // 風車
    else if (k === 1) { box_(w, x - s * .15, y - s * .65, s * .3, s * .65); tri(col, x - s * .22, y - s * .65, x, y - s * 1.1, x + s * .22, y - s * .65); box_(d, x - s * .05, y - s * .45, s * .1, s * .18); }   // 鐘の塔
    else if (k === 2) for (const a of [-.2, .16]) { box_('#c9ced0', x + s * (a - .15), y - s * .6, s * .3, s * .6); disc('#8e989c', x + s * a, y - s * .6, s * .15, Math.PI, 0); }   // 穀物の塔
    else if (k === 3) { box_('#9aa09a', x - s * .22, y - s * .2, s * .44, s * .2); box_('#3f7fa5', x - s * .15, y - s * .2, s * .3, s * .09); box_(d, x - s * .22, y - s * .55, s * .05, s * .4); box_(d, x + s * .17, y - s * .55, s * .05, s * .4); tri(col, x - s * .34, y - s * .5, x, y - s * .75, x + s * .34, y - s * .5); }   // 井戸
    else if (k === 4) { for (const a of [-.2, .16]) box_('#c23b2a', x + s * a, y - s * .6, s * .06, s * .6); box_('#c23b2a', x - s * .35, y - s * .68, s * .7, s * .09); box_('#c23b2a', x - s * .24, y - s * .48, s * .48, s * .06); }   // 鳥居
    else if (k === 5) { for (const a of [-.35, 0]) { tri(a ? '#f4efe0' : col, x + s * a, y - s * .28, x + s * (a + .17), y - s * .5, x + s * (a + .35), y - s * .28); box_('#d7b26a', x + s * (a + .04), y - s * .28, s * .27, s * .26); } }   // 市場の天幕
    else if (k === 6) for (const [a, b] of [[-.25, -.1], [.2, -.05], [-.02, -.35]]) { box_(d, x + s * a - s * .03, y + s * b, s * .06, s * .14); disc('#4f8a45', x + s * a, y + s * b - s * .08, s * .19); disc('#e9a23b', x + s * a + s * .06, y + s * b - s * .1, s * .045); }   // 果樹
    else if (k === 7) { for (const a of [-.17, .13]) box_(d, x + s * a, y - s * .7, s * .05, s * .7); box_('#8a6a45', x - s * .24, y - s * .85, s * .48, s * .24); tri(col, x - s * .3, y - s * .85, x, y - s * 1.1, x + s * .3, y - s * .85); }   // 見張り台
    else if (k === 8) { ctx.fillStyle = '#4d93b8'; ctx.beginPath(); ctx.ellipse(x, y - s * .12, s * .42, s * .2, 0, 0, 7); ctx.fill(); box_('#fff8', x - s * .2, y - s * .18, s * .2, s * .04); disc('#5e9450', x + s * .36, y - s * .22, s * .12); }   // 池
    else for (const [a, r] of [[-.2, .2], [.18, .16]]) { disc('#d9b04c', x + s * a, y - s * .02, s * r, Math.PI, 0); tri('#e7c56a', x + s * (a - r), y, x + s * a, y - s * r * 1.9, x + s * (a + r), y); }   // わらの山
  }
  function top(k, x, y, w, col) {                      // 高い建物の屋上。y は屋上の高さ
    const h = w / 2;
    if (k === 0) { disc(col, x, y, h * .8, Math.PI, 0); box_('#efe8d4', x - .5, y - h * .8 - 3, 1, 3); }
    else if (k === 1) tri(col, x - h * .8, y, x, y - w * 1.1, x + h * .8, y);
    else if (k === 2) { box_('#d5d2c8', x - h * .6, y - 3.5, h * 1.2, 3.5); box_(col, x - h * .7, y - 5, h * 1.4, 2); box_('#d5d2c8', x - h * .25, y - 7.5, h * .5, 2.5); }
    else if (k === 3) { box_('#8d9698', x - .5, y - 8, 1, 8); box_('#8d9698', x - 2, y - 5.5, 4, .8); disc('#ff6a4d', x, y - 8, .9); }
    else if (k === 4) { tri(col, x - h - 1.5, y, x - h * .4, y - 3, x + h * .4, y - 3, x + h + 1.5, y); tri(col, x - h * .8, y - 3, x, y - 6.5, x + h * .8, y - 3); }
    else if (k === 5) { for (const a of [-h * .6, 0, h * .6]) disc('#5b9150', x + a, y - .8, h * .34); }
    else if (k === 6) { box_('#c7b8a0', x - h * .5, y - 7, h, 7); disc('#fff', x, y - 3.8, h * .34); box_('#333', x - .3, y - 5, .6, 1.4); tri(col, x - h * .6, y - 7, x, y - 10.5, x + h * .6, y - 7); }
    else if (k === 7) for (const a of [-h * .6, h * .15]) { box_('#a5604a', x + a, y - 7, h * .4, 7); box_('#efe8d4', x + a, y - 7, h * .4, 1.2); }
    else if (k === 8) { box_('#6d5a48', x - h * .5, y - 2, .8, 2); box_('#6d5a48', x + h * .4, y - 2, .8, 2); box_('#9a7350', x - h * .6, y - 6, h * 1.2, 4); tri(col, x - h * .7, y - 6, x, y - 8.5, x + h * .7, y - 6); }
    else { tri('#9fd0dc', x - h, y, x + h, y - 6, x + h, y); tri('#0002', x + h * .3, y - 4, x + h, y - 6, x + h, y); }
  }
  function town(v, col, full) {
    const lv = v.level, k = v.look ?? v.id % 10, m = k % 5, f = k > 4 ? -1 : 1, kinds = HOUSE[k], dye = dark(col, .78), h = ([a, b], i, s) => cottage(kinds[i % 3], a * f, b, s, i % 4 === 3 ? dye : col), order = (a, b) => a[1] - b[1];
    if (lv < 3) { const l = SMALL[m].slice(0, lv === 1 ? full < .3 ? 1 : full < .6 ? 2 : 3 : 4), p = lv === 1 ? SMALL[m][3] : SMALL[m][4]; l.sort(order).forEach((q, i) => h(q, i, lv === 1 ? 4.6 : 4.2)); return emblem(k, p[0] * f, p[1] + 2, lv === 1 ? 6 : 6.5, col); }
    if (lv < 5) {                                      // 家の並びの中に、2階建て、3階建てが混じっていく
      const l = MIDDLE[m], tall = lv - 3, at = [4, 1, 6], n = lv === 3 ? 5 + Math.round(full * 2) : 7;
      l.slice(0, n).map((q, i) => [...q, i]).sort(order).forEach(([a, b, i]) => { const t = at.indexOf((i + k) % 7); if (t >= 0 && t < tall) { const H = 7 + lv + t; block(a * f, b + 3, 9, H - 4, col, i + k, WALLS[k]); } else h([a, b], i, 5.2); });
      return emblem(k, l[7][0] * f, l[7][1] + 3, 11, col);
    }
    // 段階5から: 街路に面した町並み。同じ絵は使い回す
    const z = cam.z * res() > 2.55 ? 5 : 2.5, neat = Sim.squared?.(g, v) ?? true, q = neat ? Street.join?.(g, v) || 0 : Street.form?.(g, v) ?? formOf(v), u = neat ? q ? 0 : v.id * 7 % 4 : 0, k2 = neat ? k : k % 4 + (f < 0 ? 5 : 0), key = [lv, k2, col, z, neat, q, u].join('|'); let p = blocks.get(key);
    if (p) blocks.delete(key); else { p = document.createElement('canvas'); p.width = 60 * z; p.height = 84 * z; const o = ctx; ctx = p.getContext('2d'); ctx.setTransform(z, 0, 0, z, 28 * z, 60 * z); try { if (neat) quarter(lv, k, f, col, dye, q, u); else if (q === 23) core(lv, k2, f, col, dye); else ward(q, lv, k2, f, col, dye); } finally { ctx = o; } if (blocks.size > (z > 3 ? 120 : 360)) blocks.delete(blocks.keys().next().value); }
    blocks.set(key, p); ctx.drawImage(p, -28, -60, 60, 84);
  }
  const formOf = v => { const h = hash(v.id, 41); return h < .02 ? 23 : h < .07 ? 22 : Math.floor(hash(v.id, 43) * 22); };   // 町の形の割り振り(street.js にまだ無いときの代わり)
  const blocks = new Map(), RANK = [6, 6.8, 7.8, 8.6, 9.4, 10.2, 11, 11.8], SPIRE = [0, 0, 13, 15, 18, 20.5, 23, 26];   // 段階5から12の、北側の建物の高さ
  // 1区画の町: 四方の街路沿いに建物が並び、真ん中が中庭になる。奥から順に描く
  function quarter(lv, k, f, col, dye, open = 0, u = 0) {
    const H = RANK[lv - 5], T = SPIRE[lv - 5], full = lv > 6, wall = WALLS[k], tile = ['#a5604a', '#8f5540', '#7a6a58'], pick = (i, a) => hash(k * 17 + i, a * 7 + 5), roofOf = i => i % 3 === 1 ? tile[(i + k) % 3] : i % 2 ? dye : col;
    ctx.fillStyle = '#1a201855'; ctx.fillRect(-18, -12, open & 1 ? 37.5 : 41, open & 2 ? 31 : 33); box_('#d3c8ab', -19.5, -19, 39, 38.5); box_('#c4b896', -19.5, 18, 39, 1.5);
    const E = open & 1, S = open & 2 || u === 1, W = open & 4, N = open & 8, x0 = W ? -19.5 : -12, x1 = E ? 19.5 : 12, y0 = N ? -19 : -8, y1 = S ? 18 : 14, side = s => (s > 0 ? !E : !W) && u !== 2 && (u !== 3 || s === f);
    box_(lv < 7 ? '#8fb35d' : '#9cbd6a', x0, y0, x1 - x0, y1 - y0);
    if (u > 1) for (const s of [-1, 1]) if (!side(s)) { box_('#86b256', s < 0 ? -18.5 : 12, -8, 6.5, 21); for (let q = 0; q < 3; q++) box_(['#e58aa8', '#f2d27a', '#7fae4c'][(q + k) % 3], s < 0 ? -17.6 : 12.9, -5 + q * 6.4, 4.6, 3.4); }
    if (open) { ctx.fillStyle = '#ddd0ab'; if (E) ctx.fillRect(4, .4, 15.5, 2.2); if (W) ctx.fillRect(-19.5, .4, 15.5, 2.2); if (S) ctx.fillRect(-1.1, 6, 2.2, 13); if (N) ctx.fillRect(-1.1, -19, 2.2, 14); }
    // 街路に向いた建物: 壁、窓、奥へ下がる屋根
    const house = (x, y, w, h, i, shop) => {
      box_('#1a201855', x + 1, y - .6, w + 1.2, 1.8); box_(wall[i % 2], x, y - h, w, h); box_('#0002', x + w - 1.3, y - h, 1.3, h);
      for (let q = y - h + 1.6; q < y - (shop ? 4.4 : 2.4); q += 2.9) for (let a = x + 1; a < x + w - 1.4; a += 2.3) box_(pick(i, a | 0) < .16 ? '#ffd98a' : '#42576a', a, q, 1.2, 1.6);
      if (shop) { box_('#5a4330', x + .8, y - 2.8, w - 1.6, 2.8); box_('#ffd98a', x + 1.3, y - 2.3, w * .32, 1.5); const n = Math.max(3, Math.round(w / 1.3)); for (let a = 0; a < n; a++) box_(a % 2 ? '#f6efdc' : roofOf(i + 1), x + .4 + a * (w - .8) / n, y - 4, (w - .8) / n, 1.4); }
      const r = roofOf(i); tri(r, x - .5, y - h + .3, x + .7, y - h - 4, x + w - .7, y - h - 4, x + w + .5, y - h + .3); box_('#fff3', x + .7, y - h - 4, w - 1.4, .8); if (pick(i, 3) < .55) { box_('#8d6a55', x + w * .68, y - h - 6, 1.4, 2.8); }
    };
    // 横の街路に向いた棟: 上から見える長い屋根と、手前の壁
    const wing = (side, y0, y1, h, i) => {
      const x = side < 0 ? -19 : 12, w = 7, a = y0 - h, b = y1 - h, r = roofOf(i), lo = dark(r, .74); box_('#1a201844', x + 1, y1 - .5, w + 2, 1.6); box_(wall[i % 2], x, b, w, h);
      for (let q = b + 1.4; q < y1 - 2; q += 2.9) for (const u of [1.1, 3.1, 5]) box_('#42576a', x + u, q, 1.1, 1.5);
      box_(r, x - .5, a - 1, w / 2 + .5, b - a + 1.4); box_(lo, x + w / 2, a - 1, w / 2 + .5, b - a + 1.4); box_('#fff4', x + w / 2 - .4, a - 1, .8, b - a + 1.4);
      for (let q = a + 1.5; q < b - 1.5; q += 3.6) box_('#efe8d4', side < 0 ? x + .7 : x + w - 1.9, q, 1.2, 1.5);
    };
    const row = (y, h, cut, skip, shop) => cut.slice(1).forEach((x1, i) => { if (!skip.includes(i)) house(cut[i], y, x1 - cut[i] - .15, h * (.86 + pick(i, y + 40) * .3), i + (shop ? 4 : 0), shop); });
    const hi = full ? (k % 3) : -1, tower = (x, y, w, h, kind) => { block(x, y, w, h, col, k, wall); top(kind, x, y - h - 2, w, col); };
    if (!N) row(-8, H, [-19, -12.5, -5.5, 1.5, 8, 19], lv === 5 ? [f > 0 ? 1 : 3] : [], false);                                    // 北の街路
    if (full && !N) tower([-13, 0, 13][hi], -8.5, 8, T, k);
    const wh = H * .85; for (const s of [-1, 1]) if (!side(s)) { for (const y of [-4, 4, 11]) leafy(s * 17.4, y, 2.1, k + y & 3); } else if (lv === 5) wing(s, s === f ? -8 : 1, s === f ? 3 : 12, wh, s + 3); else if (lv === 6) { wing(s, -8, 0, wh, s + 3); wing(s, 5, 13, wh * .9, s + 4); } else { wing(s, -9, 2, wh, s + 3); wing(s, 2, 13, wh * .92, s + 6); }
    yard(k, f, col, lv);
    if (S) { if (N) for (const x of [-15, 15]) leafy(x, -14, 2.2, k); for (const x of [-15.5, -9, 9, 15.5]) leafy(x, 17.4, 2.3, x + 16 & 3); if (u === 1) { for (const x of [-19, 3]) { box_('#efe8d4', x, 17.6, 16, .7); for (let q = 0; q < 6; q++) box_('#efe8d4', x + .4 + q * 3, 16.4, .8, 2.6); } } if (lv === 12 && !N) { const x = [-13, 0, 13][hi], y = -10.5 - T; box_('#ffd34d', x - .6, y - 14, 1.2, 12); box_(col, x + .6, y - 14, 7, 4.4); } return; }
    row(19, H * .68 + .6, [-19, -12, -3.2, 3.2, 11, 19], lv < 7 ? lv === 5 ? [2, f > 0 ? 3 : 1] : [2] : [2], true);          // 南の街路。真ん中は中庭への門
    if (full) { const h = H * .68 + .6; box_(wall[1], -3.2, 19 - h, 6.4, h); box_(dye, -3.6, 18 - h, 7.2, 2.2); disc('#3a2b1e', 0, 14.6, 2.1, Math.PI, 0); box_('#3a2b1e', -2.1, 14.5, 4.2, 4.5); box_('#9cbd6a', -1.5, 15.5, 3, 1.2); }
    if (lv > 8) tower(f * 15, 19, 7.4, T * .72, (k + 3) % 10); if (lv > 10) tower(-f * 15, 19, 7, T * .56, (k + 6) % 10);
    if (lv === 12 && !N) { const x = [-13, 0, 13][hi], y = -8.5 - T - 2; box_('#ffd34d', x - .6, y - 14, 1.2, 12); box_(col, x + .6, y - 14, 7, 4.4); }
  }
  // 中庭: 型ごとに違う暮らしの場。範囲は横が-12から12、縦が-7から10くらい
  function yard(k, f, col, lv) {
    const top = lv > 9 ? 5 : 7, cy = lv > 9 ? -1 : 1, bush = (x, y, r = 1.8, c = '#4f8a45') => { disc('#1a201844', x + .7, y + .6, r * .9); disc(c, x, y - r * .5, r); disc('#fff2', x - r * .3, y - r * .9, r * .45); }, man = (x, y, c) => { box_('#1a201844', x - .2, y - .2, 1.8, .6); box_(c, x - .6, y - 2, 1.3, 2); disc('#f0cfa0', x, y - 2.6, .75); };
    if (k === 0) { box_('#d9cfb4', -9, cy - 5, 18, 10); disc('#a7a18f', 0, cy, 4.4); disc('#7fc0dc', 0, cy, 3.5); disc('#d9d3c1', 0, cy - .5, 1.3); disc('#e9f7ff', 0, cy - 2.4, .9); bush(-9.5, cy - 4); bush(9.5, cy - 4); }                               // 噴水
    else if (k === 1) { box_('#8d8778', -2.4, cy, 4.8, 2.8); box_('#2f4a58', -1.7, cy + .4, 3.4, 1.2); box_('#6d4a30', -2.3, cy - 4.4, .7, 4.6); box_('#6d4a30', 1.6, cy - 4.4, .7, 4.6); tri(col, -3.4, cy - 4, 0, cy - 6.6, 3.4, cy - 4); for (const s of [-1, 1]) { box_('#6d5a48', s * 7 - 3.5, cy - 4, 7, .4); ['#f4efe0', '#8fb6d6', '#e8a2a2', '#f2d27a'].forEach((c, i) => box_(c, s * 7 - 3 + i * 1.6, cy - 3.7, 1.2, 1.9)); } }   // 井戸と洗濯物
    else if (k === 2) { box_('#e2d6b6', -1, -7, 2, 17); box_('#e2d6b6', -11, cy - .8, 22, 1.8); for (const [a, b] of [[-8, -4], [-4.4, -2.6], [5, -3.4], [8.8, -4.4], [-7, top - 1], [6.8, top - 1]]) bush(a, b + 1, 2.3, (a | 0) % 2 ? '#4f8a45' : '#6ba052'); }   // 木立の庭
    else if (k === 3) { box_('#d9cfb4', -11, -6, 22, 14); [[-8, -2.4], [-2, -3], [4.5, -2.4], [-5, 3.6], [2.6, 3.8], [8.4, 3]].forEach(([a, b], i) => { box_('#7a5738', a - 2, b, 4, 1.6); for (let q = 0; q < 4; q++) box_(q % 2 ? '#f6efdc' : ['#d2554a', '#4a86b8', '#e0a63c'][i % 3], a - 2.4 + q * 1.2, b - 2.4, 1.2, 1.7); box_('#e8b04a', a - 1.4, b + .1, 1, .8); box_('#7fae4c', a + .3, b + .1, 1, .8); }); }   // 市場
    else if (k === 4) { ctx.fillStyle = '#6fb4cf'; ctx.beginPath(); ctx.ellipse(0, cy, 7.6, 3.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c9f0ff66'; ctx.fillRect(-4, cy - 1.4, 5, .6); box_('#a3623f', -1.1, cy - 4.4, 2.2, 8.8); box_('#d8895f', -1.1, cy - 4.4, .5, 8.8); disc('#e6a5bd', 5, cy + 1, .8); bush(-9.6, -3); bush(9.4, 2.6, 2, '#d98aa4'); }   // 池と橋
    else if (k === 5) { for (const x of [-10.5, -3.3, 4]) for (const [y, i] of [[-5.6, 0], [1.2, 1]]) { box_('#7b5a3a', x, y, 6, 5); for (let q = 0; q < 3; q++) for (let r = 0; r < 4; r++) disc([['#7fae4c', '#5f9440', '#e07a4a'], ['#a7cf66', '#d2554a', '#7fae4c']][i][q], x + .9 + r * 1.4, y + .9 + q * 1.6, .62); } }   // 菜園
    else if (k === 6) { box_('#d9cfb4', -8, cy - 5, 16, 10); box_('#a7a18f', -2.6, cy + 1, 5.2, 2.2); box_('#d9d3c1', -1.7, cy - 2, 3.4, 3); box_('#5f8f86', -.9, cy - 6, 1.8, 4.2); disc('#5f8f86', 0, cy - 6.8, 1.1); for (const s of [-1, 1]) { box_('#d2554a', s * 6 - 1.4, cy - 4, 2.8, 1.2); box_('#f2d27a', s * 6 - 1.4, cy + 3, 2.8, 1.2); } }   // 像のある広場
    else if (k === 7) { box_('#d9cfb4', -11, -6, 22, 14); [[-7, -2], [0, -3.6], [7, -2], [-4, 3.6], [4, 3.6]].forEach(([a, b], i) => { disc('#1a201844', a + .7, b + .8, 2.2); disc(i % 2 ? '#f6efdc' : col, a, b - 1, 2.4); tri(i % 2 ? col : '#f6efdc', a, b - 1, a - 2.2, b - 2, a - 2.2, b); tri(i % 2 ? col : '#f6efdc', a, b - 1, a + 2.2, b - 2, a + 2.2, b); box_('#6d5a48', a - 3, b + 1.2, 1, 1); box_('#6d5a48', a + 2, b + 1.2, 1, 1); }); }   // 日よけのある食堂
    else if (k === 8) { for (const [x, y, c] of [[-8, -4, '#e58aa8'], [0, -4, '#f2d27a'], [8, -4, '#b58ad0'], [-8, 3, '#f2d27a'], [0, 3, '#e06a5a'], [8, 3, '#e58aa8']]) { box_('#4f8a45', x - 3, y - 1.8, 6, 4); for (let q = 0; q < 8; q++) disc(c, x - 2.3 + q % 4 * 1.5, y - .9 + (q >> 2) * 1.8, .7); } }   // 花壇
    else { box_('#e6d49a', -10, -4, 8, 6); box_('#d2554a', 3, -5, .7, 5); box_('#d2554a', 8.4, -5, .7, 5); box_('#d2554a', 3, -5.4, 6.1, .7); for (const x of [4.6, 6.9]) { box_('#6d5a48', x, -4.8, .3, 3); box_('#4a86b8', x - .6, -2, 1.5, .6); } tri('#4a86b8', -8.6, 1.6, -6, -2.6, -4.4, 1.6); bush(9, 4.4, 2.2); bush(-9.6, 5, 1.8); }   // 子どもの遊び場
    const wear = ['#d2554a', '#4a86b8', '#f2d27a', '#7a5fa8', '#f4efe0']; for (let i = 0; i < 2 + (lv > 6) + (lv > 8) * 2; i++) man((hash(k, i + 11) - .5) * 20, -4 + hash(k, i + 23) * (top + 3), wear[(i + k) % 5]);
  }
  /* ---------- 斜めの街路に沿った家並み、公園、街路樹 ---------- */
  const bits = new Map();                                // 描いた部品の使い回し
  // 切妻の建物を、どの向きでも描く。u は街路に沿う向き、v は奥行き(負が街路の側)、a は街路の向き
  function gable(cx, cy, a, u0, u1, v0, v1, H, rise, along, wall, roof, seed, shop) {
    const p = Math.cos(a), q = Math.sin(a), P = (u, v, z) => [cx + p * u - q * v, cy + q * u + p * v - z], um = (u0 + u1) / 2, vm = (v0 + v1) / 2, face = (c, l) => { ctx.fillStyle = c; ctx.beginPath(); l.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); }, lit = nx => 1 - .24 * Math.max(0, nx) - (nx < 0 ? 0 : .03);
    const sides = [[u1, v0, u0, v0, q, -p, 0], [u0, v1, u1, v1, -q, p, 1], [u0, v0, u0, v1, -p, -q, 2], [u1, v1, u1, v0, p, q, 3]];   // 表、裏、両わき
    const planes = along ? [[[u0, v0], [u1, v0], [u1, vm], [u0, vm], q, -p], [[u0, v1], [u1, v1], [u1, vm], [u0, vm], -q, p]] : [[[u0, v0], [u0, v1], [um, v1], [um, v0], -p, -q], [[u1, v0], [u1, v1], [um, v1], [um, v0], p, q]];
    for (const [a1, b1, a2, b2, nx, ny, id] of sides) {
      if (ny <= .04) continue; const A = P(a1, b1, 0), B = P(a2, b2, 0), gab = along ? id > 1 : id < 2, L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .5) continue; const flip = A[0] > B[0], S = flip ? B : A, dx = (flip ? A[0] - B[0] : B[0] - A[0]), dy = flip ? A[1] - B[1] : B[1] - A[1], len = id < 2 ? u1 - u0 : v1 - v0, c = dark(wall, lit(nx));
      const T = [[A[0], A[1]], [B[0], B[1]], [B[0], B[1] - H], ...(gab ? [[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - H - rise]] : []), [A[0], A[1] - H]]; face(c, T);
      ctx.save(); ctx.transform(dx / len, dy / len, 0, 1, S[0], S[1]); const n = Math.max(1, Math.round((len - .8) / 2.3)), gap = (len - .8) / n, front = id === 0 && shop;
      for (let z = H - 1.7, r = 0; z > (front ? 3.6 : 1.4); z -= 2.7, r++) for (let i = 0; i < n; i++) { ctx.fillStyle = hash(seed + r * 9 + id, i) < .16 ? '#ffd98a' : '#42576a'; ctx.fillRect(.4 + gap * (i + .5) - .6, -z, 1.2, 1.6); }
      if (gab && rise > 2.4) { ctx.fillStyle = '#42576a'; ctx.fillRect(len / 2 - .5, -H - rise * .45, 1, 1.3); }
      if (front) { ctx.fillStyle = '#5a4330'; ctx.fillRect(.5, -2.5, len - 1, 2.5); ctx.fillStyle = '#ffd98a'; ctx.fillRect(1, -2, len * .3, 1.4); const m = Math.max(3, Math.round(len / 1.3)); for (let i = 0; i < m; i++) { ctx.fillStyle = i % 2 ? '#f6efdc' : roof; ctx.fillRect(.2 + i * (len - .4) / m, -3.7, (len - .4) / m, 1.4); } }
      else if (id === 1) { ctx.fillStyle = '#5a4330'; ctx.fillRect(len * .6, -2.3, 1.3, 2.3); }
      ctx.restore();
    }
    planes.sort((s, t) => s[5] - t[5]).forEach(l => { const o = .55, out = ([u, v], i) => { const w = i > 1 ? 0 : 1; return P(along ? u + (u === u0 ? -.3 : .3) : u + (w ? (u === u0 ? -o : o) : 0), along ? v + (w ? (v === v0 ? -o : o) : 0) : v + (v === v0 ? -.3 : .3), i > 1 ? H + rise : H - .3); }; face(dark(roof, 1.04 - .3 * Math.max(0, l[4]) - (l[5] > 0 ? .06 : 0)), l.slice(0, 4).map(out)); });
    const e = along ? [P(u0, vm, H + rise), P(u1, vm, H + rise)] : [P(um, v0, H + rise), P(um, v1, H + rise)]; ctx.strokeStyle = '#fff5'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(...e[0]); ctx.lineTo(...e[1]); ctx.stroke();
    if (hash(seed, 31) < .6) { const [x, y] = along ? P(u0 + (u1 - u0) * .75, vm, H + rise) : P(um, v0 + (v1 - v0) * .7, H + rise); box_('#8d6a55', x - .6, y - 1.6, 1.3, 2.4); box_('#6d4d3c', x - .6, y - 1.6, 1.3, .6); }
  }
  // 街路沿いの1軒。floors は 2、3、5。形は v で10通り
  function terrace(floors, v, a, col, dye) {
    const w = 5, d = 4, H = floors * 2.35 + .8, wall = WALLS[v], tile = ['#a5604a', '#8f5540', '#7a6a58'], R = i => [col, tile[v % 3], dye, tile[(v + 1) % 3]][(v + i) % 4], p = Math.cos(a), q = Math.sin(a), at = (u, y) => [p * u - q * y, q * u + p * y], l = [];
    ctx.fillStyle = '#1a201850'; ctx.beginPath(); for (const [u, y] of [[-w, -d], [w, -d], [w, d], [-w, d]]) { const [x, z] = at(u, y); ctx.lineTo(x + 1.6, z + 1); } ctx.fill();
    const add = (u0, u1, h, rise, along, i) => l.push([at((u0 + u1) / 2, 0)[1], () => gable(0, 0, a, u0, u1, -d, d, h, rise, along, wall[i % 2], R(i), v * 13 + i, true)]), kind = v % 5;
    if (kind === 0) add(-w, w, H, 3.2, true, 0);                                             // 街路に沿った長い屋根
    else if (kind === 1) { add(-w, 0, H, 3, false, 0); add(0, w, H * .88, 3, false, 1); }      // 街路に三角の壁を向けた2軒
    else if (kind === 2) { add(-w, 1, H * .9, 3, true, 0); add(1, w, H * 1.06, 3.4, false, 1); }
    else if (kind === 3) { add(-w, -1.6, H * .92, 2.6, false, 0); add(-1.6, 1.8, H * 1.08, 2.8, false, 1); add(1.8, w, H * .84, 2.6, false, 2); }   // 細い3軒
    else { add(-w, -1, H * 1.04, 3.2, false, 0); add(-1, w, H * .86, 2.8, true, 1); }
    l.sort((s, t) => s[0] - t[0]).forEach(e => e[1]());
    if (floors > 4 && v % 3 === 0) { const [x, y] = at(v % 2 ? -3.4 : 3.4, -2.4), h = H + 3; box_('#e6e0d0', x - 1.7, y - h, 3.4, h - H * .5); box_('#0002', x + .5, y - h, 1.2, h - H * .5); box_('#42576a', x - .6, y - h + 1.4, 1.1, 1.7); tri(col, x - 2.3, y - h, x, y - h - 5.5, x + 2.3, y - h); tri('#0003', x, y - h - 5.5, x + 2.3, y - h, x + .3, y - h); }   // 角の小塔
  }
  const leafy = (x, y, r, k) => { ctx.fillStyle = '#16301e55'; ctx.beginPath(); ctx.ellipse(x + r * .6, y + .3, r * 1.05, r * .5, 0, 0, 7); ctx.fill(); box_('#6b4a30', x - .4, y - r * .9, .8, r * .9 + .3); disc(['#3f6b3b', '#4a7741', '#55803f', '#6d7f35'][k % 4], x, y - r * 1.5, r); disc(['#639152', '#74a05c', '#83ab58', '#97a64c'][k % 4], x - r * .28, y - r * 1.8, r * .58); };
  function lawn(x, y, w, h) { ctx.fillStyle = '#cfc4a4'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill(); ctx.fillStyle = '#86b256'; ctx.beginPath(); ctx.roundRect(x + .8, y + .8, w - 1.6, h - 1.6, 1.6); ctx.fill(); ctx.fillStyle = '#9ac468'; for (let k = 0; k < w * h / 9; k++) ctx.fillRect(x + 1.4 + hash(k, w) * (w - 3.4), y + 1.4 + hash(k, w + 9) * (h - 2.8), 1, .5); }
  const seat = (x, y) => { box_('#1a201840', x - 1.6, y + .7, 3.8, .7); box_('#8a5a34', x - 1.8, y - .8, 3.6, .7); box_('#a8733f', x - 1.8, y, 3.6, .8); }, bed = (x, y, w, h, c) => { box_('#4f8a45', x, y, w, h); for (let k = 0; k < w * h / 1.7; k++) disc(c, x + .6 + hash(k, 3 + x | 0) * (w - 1.2), y + .5 + hash(k, 8 + y | 0) * (h - 1), .48); };
  const pool = (x, y, r) => { ctx.fillStyle = '#b9b29c'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7fc0dc'; ctx.beginPath(); ctx.ellipse(x, y - .2, r - .7, r * .72 - .6, 0, 0, 7); ctx.fill(); }, jet = (x, y, r) => { pool(x, y, r); box_('#d9d3c1', x - .7, y - r * .6, 1.4, r * .6); disc('#d9d3c1', x, y - r * .6, r * .3); disc('#e9f7ff', x, y - r * .85, r * .22); box_('#e9f7ffaa', x - r * .42, y - r * .7, .5, r * .5); box_('#e9f7ffaa', x + r * .3, y - r * .7, .5, r * .5); };
  const figure = (x, y, s) => { box_('#a7a18f', x - s * .5, y - s * .35, s, s * .45); box_('#d9d3c1', x - s * .33, y - s * .9, s * .66, s * .55); box_('#5f8f86', x - s * .17, y - s * 1.75, s * .34, s * .85); disc('#5f8f86', x, y - s * 1.9, s * .22); };
  function park(two, v) {
    const F = ['#e58aa8', '#f2d27a', '#e06a5a', '#b58ad0', '#f4efe0'];
    if (!two) { lawn(-7.4, -7.4, 14.8, 14.8); const k = v % 5; box_('#ddd0ab', -1, 1.5, 2, 5.2);
      if (k === 0) { leafy(-4, -1.6, 2.4, v); jet(1.6, .6, 3.2); seat(-4.2, 4.4); bed(3.2, 3.8, 3.2, 2.2, F[v % 4]); }
      else if (k === 1) { leafy(-3.8, -1.4, 2.6, 1); leafy(3.6, -2.2, 2.3, 2); seat(0, 1); bed(-6.2, 3.4, 4, 2.4, F[1]); bed(2.4, 3.4, 4, 2.4, F[0]); }
      else if (k === 2) { ctx.fillStyle = '#6fb4cf'; ctx.beginPath(); ctx.ellipse(-.6, -1.6, 4.8, 2.7, .1, 0, 7); ctx.fill(); box_('#dff5ff88', -3, -2.4, 3, .5); leafy(4.6, .4, 2.1, 0); seat(-3.6, 4.2); disc('#e6a5bd', 1.4, -.8, .6); }
      else if (k === 3) { figure(0, .4, 3.4); for (const s of [-1, 1]) { bed(s * 4.2 - 1.8, -5.4, 3.6, 2, F[v % 5]); leafy(s * 4.6, 2.6, 1.9, v + s + 1); } }
      else { box_('#e6d49a', -5.8, -5, 5, 4); box_('#d2554a', 1.4, -5.2, .6, 4.6); box_('#d2554a', 5.4, -5.2, .6, 4.6); box_('#d2554a', 1.4, -5.6, 4.6, .6); box_('#6d5a48', 3.5, -5, .3, 2.6); box_('#4a86b8', 2.8, -2.6, 1.6, .6); leafy(-4.4, 4.8, 2.2, 3); seat(4, 3.6); }
      return; }
    lawn(-15, -15, 30, 30); const k = v % 5; box_('#ddd0ab', -1.4, -14.4, 2.8, 28.8); box_('#ddd0ab', -14.4, -1.4, 28.8, 2.8); disc('#ddd0ab', 0, 0, 6.4);
    for (const x of [-11.6, -5.4, 5.4, 11.6]) leafy(x, -8.6, 2.5, x + 12 | 0);
    for (const s of [-1, 1]) { bed(s * 8.4 - 3, -6.6, 6, 2.4, F[(v + s + 5) % 5]); seat(s * 9, -2.2); }
    if (k === 0) jet(0, 0, 4.8); else if (k === 1) { box_('#e9e2cd', -4, -.4, 8, 1.6); for (const x of [-3.6, -1.2, 1.2, 3.2]) box_('#f3eedf', x, -5.4, .7, 5.4); tri('#6f8fa8', -5, -5.2, 0, -9.4, 5, -5.2); disc('#e9c25a', 0, -9.6, .7); }   // あずまや
    else if (k === 2) figure(0, 1.6, 5); else if (k === 3) { ctx.fillStyle = '#b9b29c'; ctx.beginPath(); ctx.ellipse(0, 0, 9.4, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6fb4cf'; ctx.beginPath(); ctx.ellipse(0, -.2, 8.6, 4.3, 0, 0, 7); ctx.fill(); box_('#a3623f', -1, -5, 2, 9.6); box_('#d8895f', -1, -5, .5, 9.6); for (const x of [-5, 5.4]) { box_('#fff', x - 1, -.6, 2, .8); box_('#f0a23c', x + 1, -.8, .6, .5); } }
    else { for (const [x, y, i] of [[-3, -2, 0], [3, -2, 1], [0, 2.4, 2]]) { disc('#1a201844', x + .6, y + .8, 2.1); disc(F[i], x, y - 1, 2.2); tri('#f6efdc', x, y - 1, x - 2, y - 2, x - 2, y); tri('#f6efdc', x, y - 1, x + 2, y - 2, x + 2, y); } }
    for (const s of [-1, 1]) { bed(s * 8.4 - 3, 5, 6, 2.4, F[(v + s + 7) % 5]); seat(s * 8.4, 4); } for (const x of [-11.8, -5.6, 5.6, 11.8]) leafy(x, 13, 2.6, x + 13 | 0);
  }
  const lantern = () => { box_('#1a201844', .2, -.2, 2.2, .6); box_('#3a3f3d', -.3, -6.6, .6, 6.6); box_('#3a3f3d', -.8, -.5, 1.6, .6); disc('#ffe9a844', 0, -7.4, 2.2); box_('#ffe08a', -.75, -8.4, 1.5, 1.8); tri('#3a3f3d', -1.1, -8.3, 0, -9.5, 1.1, -8.3); };
  // 一覧の1件を描く。向きは32段階に丸め、同じ絵を使い回す
  function scenery(o) {
    const col = g.s.nations[o.n].color, z = cam.z * res() > 2.55 ? 5 : 2.5, home = o.k[0] === 'h', t = home ? Math.round(o.a * 16 / Math.PI) & 31 : 0, key = o.k + o.v + '|' + t + (home ? col : '') + z, [w, h, y0] = home ? [22, 34, 25] : o.k === 'p2' ? [32, 34, 18] : o.k === 'p1' ? [16, 20, 12] : [10, 14, 11]; let p = bits.get(key);
    if (p) { if (bits.size > 500) { bits.delete(key); bits.set(key, p); } }
    else { p = document.createElement('canvas'); p.width = w * z; p.height = h * z; const c = ctx; ctx = p.getContext('2d'); ctx.setTransform(z, 0, 0, z, w / 2 * z, y0 * z); if (home) terrace({ h2: 2, h3: 3, h4: 5 }[o.k], o.v, t * Math.PI / 16, col, dark(col, .78)); else if (o.k[0] === 'p') park(o.k === 'p2', o.v); else if (o.k === 'lamp') lantern(); else leafy(0, 0, (o.k === 't2' ? 2.5 : 1.7) + o.v * .03, o.v); ctx = c; bits.set(key, p); if (bits.size > 700) bits.delete(bits.keys().next().value); }
    ctx.drawImage(p, o.x - w / 2, o.y - y0, w, h);
  }
  // 街路の絵は16×16マスの区画ごとに1枚へまとめて描いておく。すぐ北の町に重なる物だけは、町の後に描けるよう別にする(小さく見るときは、見分けがつかないので全部まとめる)
  const plats = new Map(), TALL = { h: 21, l: 10, t: 8, p: 0 }; let platOf = null, platSig = [], fronts = [];
  function sortStreet() {
    const l = Street.all(g); if (l === platOf) return; platOf = l; const back = new Map(), full = new Map(), near = new Map(), key = (x, y) => (y / 48 | 0) * 999 + (x / 48 | 0); fronts = []; platSig = [];
    for (const v of g.s.villages) { const q = key(VX(v), VY(v)); near.has(q) ? near.get(q).push(v) : near.set(q, [v]); }
    for (const o of l) {
      const h = TALL[o.k[0]], w = o.k[0] === 'h' ? 27 : 22; let hit = false; if (h) for (let b = -1; b <= 0 && !hit; b++) for (let a = -1; a <= 1 && !hit; a++) hit = near.get(key(o.x + a * 48, o.y + b * 48))?.some(v => { const d = o.y - VY(v); return d > 0 && d < h + (v.keep === 3 ? 26 : 20) && Math.abs(o.x - VX(v)) < w + (v.keep === 3 ? 8 : 0); });
      const t = (o.y / TPX | 0) * TN + (o.x / TPX | 0); for (const m of hit ? [full] : [full, back]) m.has(t) ? m.get(t).push(o) : m.set(t, [o]); if (hit) fronts.push(o);
    }
    for (const [t, l] of full) { let q = 7; for (const o of l) q = Math.imul(q, 31) + (o.x * 9 | 0) + (o.y * 9 | 0) * 4099 + o.k.charCodeAt(1) * 77 + o.k.charCodeAt(0) + o.v * 13 + o.n * 5 + (o.a * 9 | 0) * 3 | 0; platSig[t] = { l: back.get(t) || [], all: l, q }; }
  }
  function drawStreet(k, L, Tp, Rr, Bt) {               // 大きく拡大したときは数が少ないので、まとめずに描く
    sortStreet(); const z = k <= 1.3 ? 1.25 : 2.5, w = TPX + 24, h = TPX + 36, t0 = performance.now();
    for (let v = Math.max(0, Tp / TPX | 0); v <= Math.min(TN - 1, Bt / TPX | 0); v++) for (let u = Math.max(0, L / TPX | 0); u <= Math.min(TN - 1, Rr / TPX | 0); u++) {
      const t = v * TN + u, s = platSig[t], x = u * TPX, y = v * TPX; if (!s) continue;
      if (k > 2.7) { for (const o of s.l) if (o.x > L && o.x < Rr && o.y > Tp && o.y < Bt) scenery(o); continue; }
      let p = plats.get(t); if (!p || (p.q !== s.q || p.z !== z || p.g !== g) && (p.g !== g || performance.now() - t0 < 6)) {
        p ||= { c: document.createElement('canvas') }; if (p.z !== z) { p.c.width = Math.ceil(w * z); p.c.height = Math.ceil(h * z); } Object.assign(p, { q: s.q, z, g }); const own = ctx; ctx = p.c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, p.c.width, p.c.height); ctx.setTransform(z, 0, 0, z, (12 - x) * z, (28 - y) * z); try { for (const o of z < 2 ? s.all : s.l) scenery(o); } finally { ctx = own; }
      }
      plats.delete(t); plats.set(t, p); if (plats.size > 48) plats.delete(plats.keys().next().value); ctx.drawImage(p.c, x - 12, y - 28, p.c.width / p.z, p.c.height / p.z);
    }
  }
  // そろっていない町の形。家は [横, 縦, 向き(度), 間口, 奥行, 高さの割合, 屋根が街路に沿うか]。0〜9 は目印のある形、10〜21 は家並みだけの形、22 は傾いた四角の囲み
  const WARD = [
    [[-9, -9, 8, 10, 7, .9, 1], [10, 7, -70, 9, 6.6, .8, 1], [-9.5, 9, -12, 9, 6.6, .8, 0]],                                        // 0 聖堂
    [[-9, -9, -8, 11, 7, 1, 1], [3, -10.6, -8, 9.6, 7, .9, 0], [-4, 10.6, -8, 9.6, 7, .75, 0], [7, 9, -8, 10, 7, .8, 1]],               // 1 市場通り
    [[11, 9, -80, 8.6, 6.4, .7, 1]],                                                                                                 // 2 館
    [[-8.6, -7, 24, 10, 7, .85, 1], [-6, 8.6, -18, 10, 7, .8, 0], [9.6, 9, 14, 8.6, 6.6, .75, 1]],                                    // 3 塔
    [[-9, 8.4, 6, 11, 7, .75, 1], [9.4, 9.4, -24, 9, 6.6, .75, 0]],                                                                  // 4 風車
    [[-11, 8, 82, 9, 6.6, .75, 1], [11, 8, -82, 9, 6.6, .75, 1]],                                                                    // 5 町役場
    [[9, -9, 14, 9.6, 7, .85, 0], [10, 6, 74, 9.6, 6.6, .8, 1]],                                                                     // 6 倉
    [[-8, -9, -10, 11, 7, .9, 1], [-11, 5, 80, 9, 6.6, .8, 0]],                                                                      // 7 果樹園の家
    [[-9.6, -8.6, 20, 10, 7, .85, 0], [9, -9.4, -14, 10.6, 7, .9, 1], [10.6, 8.4, 60, 8.6, 6.4, .75, 0]],                             // 8 池のほとり
    [[-9.4, -8.4, 4, 9.6, 7, .85, 0], [-8, 9, -8, 11, 7, .75, 1]],                                                                   // 9 工房
    [[-10, -4, 86, 13, 7, 1, 1], [-8, 9.4, 4, 12, 7, .85, 1], [5, 10, 4, 10, 6.8, .75, 0]],                                          // 10 L字
    [[-10.6, 2, 88, 14, 7, .85, 1], [0, -10.4, 0, 13, 7, 1, 1], [10.6, 2, -88, 14, 7, .85, 1]],                                       // 11 コの字
    [[-7.6, -8, 6, 11, 7, .95, 1], [4.4, -6.8, 6, 10, 7, 1.05, 0], [-6, 8, 6, 10, 7, .8, 0], [5.6, 9.2, 6, 11, 7, .85, 1]],             // 12 2列の通り
    [[-10, -1, 48, 10, 6.8, .9, 1], [-2, -10, 48, 9.6, 6.8, 1, 0], [2, 9.6, 48, 10, 6.8, .8, 1], [10.4, 1.6, 48, 9.6, 6.8, .85, 0]],     // 13 斜めの2列
    [[-10.4, -10, 0, 8.6, 6.8, .8, 0], [-3.4, -3, 0, 8.6, 6.8, .9, 0], [3.8, 4, 0, 8.6, 6.8, .85, 0], [10.6, 11, 0, 8, 6.6, .75, 0]],    // 14 段々の家
    [[-8.6, -9, -4, 11, 7, 1, 1], [3.4, -9.8, -4, 11, 7, .9, 0], [12, -9.6, -4, 6, 7, 1.05, 1]],                                      // 15 1列と前庭
    [[-9, -9.6, 0, 10, 7, .9, 1], [1.4, -9.6, 0, 10, 7, 1, 0], [11.4, -9.6, 0, 9, 7, .85, 1], [1, 5, 90, 13, 7, .8, 1]],                 // 16 T字
    [[-8.6, 2, -38, 13, 7, .9, 1], [8.6, 2, 38, 13, 7, .9, 1]],                                                                      // 17 八の字
    [[-9.6, -8.6, 12, 8.6, 7, .85, 0], [6, -9.4, -16, 9, 7, .9, 1], [-3, 1, 30, 8.6, 6.8, .75, 1], [-9.8, 10.6, -10, 8, 6.4, .7, 0], [9.6, 8, 8, 9, 6.8, .8, 0]],   // 18 ばらばらの家
    [[-4, -8, -14, 18, 7.4, 1, 1], [8.6, 7, -14, 9, 6.8, .75, 0]],                                                                   // 19 長い家と離れ
    [[-9.6, -9, 30, 9.6, 7, .9, 1], [9.6, -9, -30, 9.6, 7, .9, 1], [-9.6, 9.4, -30, 9.6, 7, .75, 0], [9.6, 9.4, 30, 9.6, 7, .75, 0]],    // 20 四つ辻の家
    [[-10.4, 0, 84, 15, 6.8, .9, 1], [0, 1.4, 84, 15, 6.8, .8, 1], [10.4, 2.6, 84, 15, 6.8, .85, 1]],                                 // 21 3列の長屋
    [[-7, -8, -28, 12, 6.4, 1, 1], [8, -6.4, 62, 12, 6.4, .9, 1], [-8, 6.4, 62, 12, 6.4, .8, 1], [7, 8, -28, 12, 6.4, .75, 1]]];
  // 地面の道すじ。家の並びに合わせた小道で、石畳の広場は作らない
  const LANE = { 0: [-14, 15, -2, 4, 14, -3], 1: [-16, 2, 16, -2], 2: [0, 16, 0, 4], 3: [-15, 1, 2, 1, 15, 13], 4: [-15, 14, 2, 3, 14, 14], 5: [0, 16, 0, 2], 6: [2, 16, 1, -14], 7: [-15, -3, -3, -2, 3, 15], 8: [-14, 15, -9, 0, 0, -4, 14, 0], 9: [-15, 0, 15, 2], 10: [-3, -15, -3, 3, 15, 4], 11: [0, 16, 0, -3], 12: [-16, -1, 16, 2], 13: [-12, 13, 12, -13], 14: [-15, -3, 6, 15], 15: [-16, -3, 16, -4], 16: [-15, -2, 15, -2], 17: [0, 16, 0, -10], 18: [-15, -2, 2, -4, 5, 15], 19: [-15, 3, 2, 1, 4, 15], 20: [-15, 0, 15, 0, 0, 0, 0, 15, 0, -15], 21: [-5, 15, -5, -14, 5, -12, 5, 15], 22: [-1, 0, 1, 0] };
  function ward(q, lv, k, f, col, dye) {
    const H = [6, 7.4, 8.8, 10, 11, 12, 13, 14][lv - 5], T = [13, 17, 20, 23, 26, 29, 32, 35][lv - 5], wall = WALLS[(k * 3 + q) % 10], tile = ['#a5604a', '#8f5540', '#7a6a58'], roof = i => [col, tile[(q + k) % 3], dye, tile[(q + k + 1) % 3]][(i + k) % 4], l = [], put = (x, y, fn) => l.push([y, () => { ctx.save(); ctx.translate(x * f, y); fn(); ctx.restore(); }]);
    const lane = LANE[q] || []; for (const [w, c] of [[5, '#b9ad8a'], [4, '#d6cbad']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < lane.length; i += 2) i ? ctx.lineTo(lane[i] * f, lane[i + 1]) : ctx.moveTo(lane[i] * f, lane[i + 1]); ctx.stroke(); }
    WARD[q].forEach(([x, y, a, w, d, h, along], i) => put(x, y, () => { const t = (a * f + 180) * Math.PI / 180; ctx.fillStyle = '#1a201840'; ctx.beginPath(); for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) ctx.lineTo(Math.cos(t) * u - Math.sin(t) * v + 1.5, Math.sin(t) * u + Math.cos(t) * v + 1); ctx.fill(); gable(0, 0, t, -w / 2, w / 2, -d / 2, d / 2, H * h, 3.2, !!along, wall[i % 2], roof(i), q * 9 + i, y < 0); }));
    const tree = (x, y, r = 2, c = q + k) => put(x, y, () => leafy(0, 0, r, c & 3)), plot = (x, y, w, h, c) => { ctx.save(); ctx.scale(f, 1); bed(x, y, w, h, c); ctx.restore(); }, F = ['#e58aa8', '#f2d27a', '#e06a5a', '#f4efe0'][k % 4], stall = (x, y, c) => put(x, y, () => { box_('#1a201840', -2.4, .2, 6, .9); box_('#7a5738', -2.4, -1.4, 5, 1.8); for (let i = 0; i < 5; i++) box_(i % 2 ? '#f6efdc' : c, -2.8 + i * 1.2, -4, 1.2, 1.9); });
    if (q === 0) { put(1.5, 1, () => { gable(0, 0, Math.PI / 2, -7, 7, -4, 4, H * 1.05, 4.6, true, '#ece5d4', '#6f6a72', 5, false); }); put(1.5, 9, () => { box_('#ece5d4', -2.8, -T, 5.6, T); box_('#0002', 1.2, -T, 1.6, T); box_('#4a3a2a', -1.1, -3.4, 2.2, 3.4); disc('#4a3a2a', 0, -3.4, 1.1, Math.PI, 0); box_('#42576a', -.7, -T + 2, 1.4, 2.4); tri(col, -3.5, -T, 0, -T - 8, 3.5, -T); tri('#0003', 0, -T - 8, 3.5, -T, .4, -T); box_('#ffd34d', -.3, -T - 11, .7, 3.4); box_('#ffd34d', -1.2, -T - 10, 2.5, .7); }); tree(-3, 13); tree(6, 13.6, 1.7); }
    else if (q === 1) { stall(-9, 1.6, '#d2554a'); stall(-1.4, .6, '#4a86b8'); stall(6.4, -.4, '#e0a63c'); tree(13.6, -5); tree(-13.6, 7.6, 1.8); }
    else if (q === 2) { plot(-12, 5, 8, 3, F); plot(3, 5, 5, 3, F); put(-9.6, -3, () => gable(0, 0, Math.PI / 2, -6, 6, -3.6, 3.6, H * .95, 3.6, true, wall[0], dye, 21, false)); put(9.6, -3, () => gable(0, 0, -Math.PI / 2, -6, 6, -3.6, 3.6, H * .95, 3.6, true, wall[0], dye, 22, false)); put(0, -7, () => { gable(0, 0, Math.PI, -7, 7, -3.8, 3.8, H * 1.2, 4, true, wall[0], col, 23, false); box_('#efe8d4', -1.8, -H * .3, 3.6, H * .3 + 4); box_('#4a3a2a', -1, 0, 2, 4); }); tree(-4, 12); tree(4, 12); tree(-12.6, 13, 1.8); }
    else if (q === 3) { put(6.4, -5, () => { block(0, 0, 7, T, col, k, wall); top([1, 6, 2, 4][k % 4], 0, -T - 2, 7, col); }); tree(1, 7.6); tree(-13, 2, 1.7); }
    else if (q === 4) { plot(-13, -12, 11, 4, '#e7c56a'); plot(-13, -6.6, 11, 4, '#a7cf66'); put(6, 0, () => emblem(0, 0, 0, T * .92, col)); tree(-1.6, 13, 1.8); }
    else if (q === 5) { put(0, -6, () => { gable(0, 0, Math.PI, -10, 10, -4.4, 4.4, H * 1.1, 4.2, true, wall[0], col, 25, false); box_('#efe8d4', -3, -T * .9, 6, T * .9 + 4.4); box_('#0002', 1.4, -T * .9, 1.6, T * .9 + 4.4); disc('#fff', 0, -T * .9 + 3.4, 1.9); box_('#333', -.25, -T * .9 + 1.9, .5, 1.7); box_('#333', 0, -T * .9 + 3.2, 1.2, .5); box_('#4a3a2a', -1.2, .6, 2.4, 3.8); tri(dye, -3.8, -T * .9, 0, -T * .9 - 6, 3.8, -T * .9); }); put(0, 8, () => figure(0, 0, 3)); tree(-5, 13); tree(5, 13); }
    else if (q === 6) { put(-7, -2, () => { gable(0, 0, Math.PI / 2 + .06 * f, -10, 10, -4.6, 4.6, H * 1.1, 4.4, true, '#b5775a', '#6d5a4a', 27, false); }); put(-7, 11.4, () => { for (const [x, y] of [[-3.4, 0], [0, .8], [3, -.2]]) { box_('#9a7350', x - 1.3, y - 2.4, 2.6, 2.6); box_('#c79a5b', x - 1.3, y - 2.4, 2.6, .8); } }); tree(5, 13.6); tree(13.4, -2, 1.8); }
    else if (q === 7) for (const [x, y] of [[3, -5], [8.4, -8], [13, -4.4], [4, 3], [9.4, 1], [6, 10.4], [12, 8]]) put(x, y, () => { leafy(0, 0, 1.9, 1); for (const [a, b] of [[-.8, -3], [.7, -2.4], [.2, -3.9]]) disc('#e9863b', a, b, .5); });
    else if (q === 8) { ctx.fillStyle = '#b9b29c'; ctx.beginPath(); ctx.ellipse(-1 * f, 4.4, 7.4, 4.8, .2, 0, 7); ctx.fill(); ctx.fillStyle = '#6fb4cf'; ctx.beginPath(); ctx.ellipse(-1 * f, 4.2, 6.6, 4.1, .2, 0, 7); ctx.fill(); box_('#dff5ff88', -3.6, 2.6, 3.6, .6); put(3, 6, () => { box_('#8a5a34', -1.6, -.6, 3.2, 1); }); tree(-11, 7); tree(-6, 13, 1.8); tree(4.4, 13.6, 1.7); }
    else if (q === 9) { put(6.4, -3, () => { gable(0, 0, Math.PI, -7, 7, -5, 5, H * .9, 3, false, '#a9b3b5', '#6d6a64', 29, false); for (const x of [-3.4, 3]) { box_('#a5604a', x, -T * .95, 2.2, T * .95 - H * .6); box_('#efe8d4', x, -T * .95, 2.2, 1); } }); put(7, 9, () => { for (let i = 0; i < 3; i++) box_('#8a5a34', -4, -i * 1.4, 8 - i * 2, 1.2); }); tree(-1, 13.4); }
    else {                                                // 家並みだけの形: 空いた所を庭と木で埋める
      const G = { 10: [[4, -10, 9, 5], [4, -3.6, 9, 3]], 11: [[-6, -4, 4, 10], [2.4, -4, 4, 10]], 12: [], 13: [], 14: [[3, -11, 10, 5], [-13, 6, 9, 5]], 15: [[-13, 1, 11, 4], [0, 1, 11, 4], [-13, 7, 11, 4], [0, 7, 11, 4]], 16: [[-13, 2, 9, 4], [6, 2, 8, 4]], 17: [[-5, -12, 10, 4]], 18: [], 19: [[-13, 7, 11, 5]], 20: [], 21: [], 22: [[-2.6, -1.6, 5, 4]] }[q] || [], A = { 10: [[12, 2]], 11: [[-13, 12.4], [13, 12.4]], 12: [[13, 0], [-13.4, 1]], 13: [[-12, -10], [12, 11.6]], 14: [[12, 1], [-2, 13]], 15: [[-14, 14], [-1.4, 14], [12.6, 14]], 16: [[-9, 12], [9, 12]], 17: [[-7, 13], [7, 13], [12, -9]], 18: [[2.4, 10], [13, -1]], 19: [[-13, 0], [12, -4], [2.4, 13]], 20: [[0, -4], [-13, 0], [13, 0]], 21: [[-5, 13.6], [5, 14]], 22: [[-13, -12], [13, 13]] }[q] || [];
      G.forEach(([x, y, w, h], i) => plot(x, y, w, h, i % 2 ? '#a7cf66' : F)); A.forEach(([x, y], i) => tree(x, y, 1.9 + i % 2 * .4, i + k)); if (q === 20 || q === 11) put(0, 3, () => q === 20 ? figure(0, 0, 2.6) : emblem(3, 0, 1, 8, col));
      if (lv > 7) { const b = WARD[q][0]; put(b[0], b[1] + .2, () => { const h = H * b[5] + 5.5; box_('#e6e0d0', -1.8, -h, 3.6, 6); box_('#42576a', -.6, -h + 1.4, 1.2, 1.7); tri(col, -2.5, -h, 0, -h - 5.4, 2.5, -h); }); }
    }
    l.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  }
  // 円い広場の町。数は少しだけ: 石畳の広場と、それを見下ろす教会や塔
  function core(lv, k, f, col, dye) {
    const H = [6, 7.4, 8.8, 10, 11, 12, 13, 14][lv - 5], T = [13, 17, 21, 24, 27, 30, 33, 36][lv - 5], wall = WALLS[k];
    ctx.fillStyle = '#c4b896'; ctx.beginPath(); ctx.ellipse(0, .6, 15.4, 14.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d6cbad'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 14.2, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#b7ab88'; ctx.lineWidth = .5; for (const r of [5, 9, 12.6]) { ctx.beginPath(); ctx.ellipse(0, 1, r, r * .93, 0, 0, 7); ctx.stroke(); }
    const l = [], put = (x, y, fn) => l.push([y, () => { ctx.save(); ctx.translate(x, y); fn(); ctx.restore(); }]), m5 = k % 5, turn = [0, 18, -14, 26, -24][m5] * f, ring = [[-90, 1], [-140, 1], [-40, 1], [-185, .8], [5, .8]].slice(0, lv === 5 ? 3 : 5).filter((e, i) => m5 !== 1 || i).map(([d, m]) => [d + turn, m]), tx = [-6, 0, 7, -2, 4][m5] * f, hx = [-1.5, 6, -2, 5, -5][m5] * f, ha = [.12, -.5, .1, .55, -.35][m5] * f;
    ring.forEach(([d, m], i) => { const t = d * Math.PI / 180, x = Math.cos(t) * 11, y = Math.sin(t) * 9.6; put(x, y, () => { ctx.scale(.86, .86); gable(0, 0, t - Math.PI / 2 + Math.PI, -5, 5, -3.6, 3.6, H * m, 3, i % 2 === 0, wall[i % 2], i % 2 ? dye : ['#a5604a', col, '#8f5540'][(i + k) % 3], k * 9 + i, i > 0); }); });
    put(hx, 1, () => { gable(0, 0, ha, -5, 5, -3.2, 3.2, H * .8, 3.8, true, '#e6e0d0', dye, k + 70, false); }); put(tx, [2.4, -4, 2.4, 0, -2][m5], () => { block(0, 0, [6, 7, 5.4, 6.6, 5.8][m5], T, col, k, ['#e6e0d0', '#e6e0d0']); top(k, 0, -T - 2, 6, col); if (lv === 12) { box_('#ffd34d', -.5, -T - 16, 1, 12); box_(col, .5, -T - 16, 6.4, 4.2); } });
    put([5, 0, -5, 0, 6][m5] * f, 10, () => k % 3 ? jet(0, 0, 3) : figure(0, 0, 3.4)); if (lv > 5) for (const x of [[-10, -5], [-9, 9], [10, 5], [-8, 8], [-9, -4]][m5]) put(x * f, 11 + x * .1, () => leafy(0, 0, 1.9, k)); l.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  }
  function drawBarrack(b, col, need = 2) {
    ctx.fillStyle = '#141b1766'; ctx.fillRect(-13, 8, 32, 6);
    if (b.build) { ctx.strokeStyle = '#e8c27a'; ctx.lineWidth = 1.4; ctx.strokeRect(-14, -9, 28, 20); ctx.beginPath(); for (let k = -7; k < 14; k += 7) { ctx.moveTo(k, -9); ctx.lineTo(k, 11); } ctx.moveTo(-14, 1); ctx.lineTo(14, 1); ctx.stroke(); ctx.fillStyle = '#16211c'; ctx.fillRect(-14, -17, 28, 5); ctx.fillStyle = '#edc152'; ctx.fillRect(-13, -16, 26 * (1 - b.build / Sim.RULE.barrackDays), 3); return; }
    if (Look.on) { Look.barrack(ctx, b, need); ctx.fillStyle = '#16211ccc'; ctx.fillRect(9, 5, 11, 11); ctx.fillStyle = '#fff'; ctx.font = '900 9px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.no, 14.5, 13.8); }
    else { ctx.fillStyle = '#7d5a38'; ctx.fillRect(-14, -4, 28, 14); ctx.fillStyle = '#5d4128'; for (let k = -14; k < 14; k += 4) ctx.fillRect(k, -4, 1, 14); ctx.fillStyle = '#2f2015'; ctx.fillRect(-4, 1, 8, 9);
    ctx.fillStyle = dark(col, .75); ctx.beginPath(); ctx.moveTo(-17, -3); ctx.lineTo(-11, -13); ctx.lineTo(11, -13); ctx.lineTo(17, -3); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(-11, -14, 22, 3);
    ctx.fillStyle = '#3a2b1e'; ctx.fillRect(9, -27, 1.6, 15); ctx.fillStyle = col; ctx.fillRect(10.5, -27, 12, 9); ctx.fillStyle = '#fff'; ctx.font = '900 9px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.no, 16.5, -19.4); }
    if (b.siege > 0) { ctx.fillStyle = '#16211c'; ctx.fillRect(-12, 13, 24, 4); ctx.fillStyle = '#ff7a4d'; ctx.fillRect(-12, 13, .24 * Math.min(100, b.siege), 4); }
  }
  // 2段階目までは1マス、3段階目からは4マスに建つ(原点は建物の中心)
  function drawVillage(v, col, need = 2) {
    const full = v.pop / v.cap, old = v.keep ? v.keep === 3 ? 1 - Math.min(50, v.wear || 0) * .004 : 1 - Math.max(0, (v.wear || 0) - 50) * .008 : 1;   // 風化するほど小さくなり、消えずに残る
    if (old < 1) { ctx.save(); ctx.scale(old, old); }
    if (Look.on) Look.village(ctx, v, need); else if (v.keep) {                                       // 城: 王は9マスの巨大な城、王族と王子は4マスの城
      if (v.keep === 3) palace(col);
      else { ctx.save(); ctx.scale(1.12, 1.12); castle(0, 3, col); ctx.restore(); }
    }
    else town(v, col, full);
    if (v.keep && v.wear > 3) weather(v); if (old < 1) ctx.restore();
    const frame = (r, part, col) => {                   // 建設中: 足場と進み具合
      if (Look.theme?.orders) { ctx.lineCap = 'round'; ctx.lineWidth = 2.2; ctx.strokeStyle = '#fffdf8'; ctx.beginPath(); ctx.moveTo(-9, r - 3); ctx.lineTo(9, r - 3); ctx.stroke(); ctx.lineWidth = 1.1; ctx.strokeStyle = '#a08a68'; ctx.beginPath(); ctx.moveTo(-9, r - 3); ctx.lineTo(-9 + 18 * Math.max(.02, part), r - 3); ctx.stroke(); return; }
      ctx.strokeStyle = col; ctx.lineWidth = Look.on ? .8 : 1.3; ctx.beginPath(); for (let k = -r; k <= r; k += r * 2 / 3) { ctx.moveTo(k, -r); ctx.lineTo(k, r); } for (const k of [-r, 0, r]) { ctx.moveTo(-r, k); ctx.lineTo(r, k); } ctx.stroke();
      ctx.fillStyle = '#16211c'; ctx.fillRect(-14, -r - 7, 28, 5); ctx.fillStyle = col; ctx.fillRect(-13, -r - 6, 26 * part, 3);
    };
    if (v.raise > 0) frame(v.keep === 3 ? 22 : 15, v.raise / 100, '#f4efe0'); else if (v.build) frame(v.keep === 3 ? 22 : v.level > 4 && !v.keep ? 19 : Sim.big(v) ? 15 : 9, 1 - v.build / Sim.RULE.buildDays[v.level], '#e8c27a');
  }
  // 風化した城: つた、ひび、崩れた石が、進むほど増える
  function weather(v) {
    const big = v.keep === 3, R = big ? 21 : 13, H = big ? 44 : 25, wear = v.wear / 100, pale = Look.theme?.orders, C = pale ? ['#a3ad93', '#bcc4ab', '#8f9a82'] : Look.on ? ['#3a4327', '#4a5230', '#2c3520'] : ['#3f5a2e', '#55733a', '#2f4726'];
    for (let k = 0; k < (big ? 16 : 9) * (.3 + wear) * (pale ? .55 : 1); k++) {      // つた: 根元から上へ、細かい葉の列
      const x = (hash(v.id, k + 3) - .5) * 2 * R, top = H * (.25 + .75 * hash(v.id, k + 71)) * (.25 + wear * .75);
      for (let y = 0, q = 0; y < top; y += 1.5, q++) { const a = hash(k + v.id, q + 143), b = hash(k + v.id, q + 311), w = 1 - y / top * .6; ctx.fillStyle = C[(k + q) % 3]; ctx.fillRect(x + (a - .5) * 5 * w, R * .7 - y, 1.7 * w + .5, 1.6); ctx.fillRect(x + (b - .5) * 6 * w, R * .7 - y - 1, 1.3, 1.3); }
    }
    for (let k = 0; k < (big ? 26 : 14) * wear; k++) { const x = (hash(v.id, k + 500) - .5) * 2.3 * R, y = R * .75 + hash(v.id, k + 600) * 6, z = 1.4 + hash(v.id, k + 700) * 2; ctx.fillStyle = '#1a1d1866'; ctx.fillRect(x + .8, y + z * .6, z + 1, z * .5); ctx.fillStyle = pale ? k % 2 ? '#e4e2dd' : '#c6c4be' : k % 2 ? '#8f8a7c' : '#6f6b60'; ctx.fillRect(x, y, z, z * .8); }   // 崩れた石
  }
  function castle(x, y, col) {
    ctx.fillStyle = '#141b1766'; ctx.fillRect(x - 11, y + 5, 30, 8); const low = dark(col, .6);
    ctx.fillStyle = '#d9d3c0'; ctx.fillRect(x - 13, y - 5, 26, 15); ctx.fillStyle = '#a89f8a'; ctx.fillRect(x + 3, y - 5, 10, 15);
    for (const a of [-14, 7]) { ctx.fillStyle = '#e8e2cf'; ctx.fillRect(x + a, y - 13, 7, 23); ctx.fillStyle = '#b0a78f'; ctx.fillRect(x + a + 4, y - 13, 3, 23); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + a - 2, y - 12); ctx.lineTo(x + a + 3.5, y - 22); ctx.lineTo(x + a + 9, y - 12); ctx.fill(); ctx.fillStyle = low; ctx.beginPath(); ctx.moveTo(x + a + 3.5, y - 22); ctx.lineTo(x + a + 9, y - 12); ctx.lineTo(x + a + 4, y - 12); ctx.fill(); }
    ctx.fillStyle = '#efe9d8'; ctx.fillRect(x - 5, y - 17, 10, 20); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 7, y - 16); ctx.lineTo(x, y - 28); ctx.lineTo(x + 7, y - 16); ctx.fill();
    ctx.fillStyle = '#3a2b1e'; ctx.beginPath(); ctx.arc(x, y + 5, 3.4, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 3.4, y + 5, 6.8, 5);
  }
  // 王の城: 9マスいっぱいの石垣と四隅の塔に囲まれた、ひときわ高い天守
  function palace(col) {
    const low = dark(col, .6), box = (x, y, w, h, a, b) => { ctx.fillStyle = a; ctx.fillRect(x, y, w, h); ctx.fillStyle = b; ctx.fillRect(x + w * .6, y, w * .4, h); }, roof = (x, y, w, h) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y - h); ctx.lineTo(x + w / 2, y); ctx.fill(); ctx.fillStyle = low; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w * .1, y); ctx.fill(); };
    const tower = (x, y, w, h) => { box(x - w / 2, y - h, w, h, '#ece6d4', '#b0a78f'); ctx.fillStyle = '#3a3a34'; ctx.fillRect(x - 1, y - h * .7, 2, 4); roof(x, y - h + 1, w + 5, w * 1.25); };
    ctx.fillStyle = '#141b1766'; ctx.fillRect(-22, 18, 56, 10);
    tower(-19, -4, 9, 22); tower(19, -4, 9, 22);
    box(-23, -10, 46, 20, '#d9d3c0', '#a89f8a'); box(-16, -36, 32, 40, '#e3dcc8', '#b5ac96'); roof(0, -35, 40, 12);
    for (const x of [-15, 15]) tower(x, 2, 9, 42);
    box(-9, -62, 18, 30, '#f3eedf', '#beb59d'); roof(0, -61, 25, 21); ctx.fillStyle = '#42576a'; for (const [x, y] of [[-5, -55], [2, -55], [-5, -46], [2, -46], [-11, -28], [-4, -28], [3, -28], [9, -28], [-11, -18], [-4, -18], [3, -18], [9, -18]]) ctx.fillRect(x, y, 2.6, 4.5);
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(-.8, -94, 1.6, 13); ctx.fillStyle = col; ctx.fillRect(.8, -94, 11, 7);
    box(-24, 6, 48, 17, '#c9c2ad', '#9c947f'); ctx.fillStyle = '#e4deca'; for (let x = -24; x < 24; x += 6) ctx.fillRect(x, 3, 3.6, 4); ctx.fillStyle = '#7d7664'; for (let y = 11; y < 22; y += 4) ctx.fillRect(-24, y, 48, .8);
    tower(-20, 24, 10, 27); tower(20, 24, 10, 27);
    box(-8, 1, 16, 22, '#e3dcc8', '#b5ac96'); ctx.fillStyle = '#3a2b1e'; ctx.beginPath(); ctx.arc(0, 14, 4.6, Math.PI, 0); ctx.fill(); ctx.fillRect(-4.6, 14, 9.2, 9); ctx.fillStyle = '#c99a3a'; ctx.fillRect(-.5, 11, 1, 12);
  }
  let pen = null;                                       // 見た目が模型のとき: 描いている部隊の国、向き、細かさ
  function man(x, y, col, spear, kind = spear ? 'man' : 'folk') {
    if (Look.on && pen) return Look.man(ctx, kind, x, y, pen.need, pen.n, pen.side);
    ctx.fillStyle = '#10181455'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 4, 3.4, 1.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 2.6, y + 4); ctx.lineTo(x - 1.8, y - 2); ctx.lineTo(x + 1.8, y - 2); ctx.lineTo(x + 2.6, y + 4); ctx.fill();
    ctx.fillStyle = '#eec9a0'; ctx.beginPath(); ctx.arc(x, y - 3.6, 2, 0, 7); ctx.fill();
    if (spear) { ctx.fillStyle = '#59636b'; ctx.beginPath(); ctx.arc(x, y - 4.2, 2.2, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#4b3a26'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(x + 3, y + 4); ctx.lineTo(x + 3, y - 8); ctx.stroke(); }
    else { ctx.fillStyle = '#c8a45c'; ctx.beginPath(); ctx.ellipse(x, y - 4.8, 3, 1.1, 0, 0, 7); ctx.fill(); }
  }
  // 王族の印。色と形の両方で見分ける: 王=金の冠、王子=緑の冠に星、王族=桃色の丸い飾りの冠。原点は印の下の中央
  const MARK = {
    '王': ['#ffd34d', 'M-7 0L-8 -9L-3.5 -5L0 -11L3.5 -5L8 -9L7 0Z'],
    '王子': ['#3fe0a0', 'M-7 0L-7 -5L7 -5L7 0ZM0 -16.5L1.7 -12.6L5.9 -12.2L2.7 -9.4L3.7 -5.2L0 -7.5L-3.7 -5.2L-2.7 -9.4L-5.9 -12.2L-1.7 -12.6Z'],
    '王族': ['#ff9fcb', 'M-7 0L-8.4 -5.2A2.7 2.7 0 1 1 -4.6 -5.6L-1.8 -8A2.9 2.9 0 1 1 1.8 -8L4.6 -5.6A2.7 2.7 0 1 1 8.4 -5.2L7 0Z'],
  };
  for (const k in MARK) MARK[k].push(new Path2D(MARK[k][1]));
  const crest = () => Math.max(1, 1.3 / cam.z), rise = k => Math.max(0, k - 1.5) * 7;          // 王たちの印の倍率。地図を引いても、画面の上では同じ大きさに見せる
  function crown(x, y, role, k = 1, order) {
    if (Look.theme?.orders && order !== undefined) return Order.badge(ctx, x, y, k, order, role); const [col, , shape] = MARK[role]; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1d0a'; ctx.lineWidth = 3; ctx.stroke(shape); ctx.fillStyle = col; ctx.fill(shape); ctx.restore();
  }
  // なめらかな動き: 前の日と今の日の位置の間を描き、さらに少し遅れて追いかけることで角を丸める
  const before = new Map(), seenAt = new Map(); let ghosts = [], flying = [], drawn = 0;
  const remember = () => { before.clear(); for (const u of g.s.units) before.set(u.id, place(u)); };
  const pos = u => { const v = seenAt.get(u.id); return v ? [v.x, v.y] : place(u); };
  function glide(now) {
    const dt = Math.min(.1, (now - drawn) / 1000), f = Math.min(1, debt), k = 1 - Math.exp(-dt * 11), live = new Set(); drawn = now;
    for (const u of g.s.units) {
      live.add(u.id); const b = place(u), a = before.get(u.id) || b, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; let v = seenAt.get(u.id);
      if (!v) { seenAt.set(u.id, { x: a[0], y: a[1], u, step: 0 }); continue; }
      v.u = u; const dx = x - v.x, dy = y - v.y, d = Math.hypot(dx, dy); if (d > CELL * 7) { v.x = x; v.y = y; } else { v.x += dx * k; v.y += dy * k; v.step += d * k; }
    }
    for (const [id, v] of seenAt) if (!live.has(id)) { seenAt.delete(id); ghosts.push({ ...v, t: now }); }
    ghosts = ghosts.filter(o => now - o.t < 420); for (const o of ghosts) { const m = o.u.mergedInto && seenAt.get(o.u.mergedInto); if (m) { o.x += (m.x - o.x) * k; o.y += (m.y - o.y) * k; } }
  }
  const place = u => { const p = u.path[0]; const k = p === undefined ? 0 : Math.min(1, u.prog); return p === undefined ? [X(u.cell), Y(u.cell)] : [X(u.cell) + (X(p) - X(u.cell)) * k, Y(u.cell) + (Y(p) - Y(u.cell)) * k]; };
  const mood = h => h >= 60 ? '#58b368' : h >= 35 ? '#e2b33d' : '#dd4b39';
  function badge(x, y, text, col, frac, fcol) {
    ctx.font = '900 10px "Zen Kaku Gothic New",sans-serif'; const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = '#10181499'; ctx.fillRect(x - w / 2 + 1, y - 6, w, 15); ctx.fillStyle = col; ctx.fillRect(x - w / 2, y - 7, w, 12); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 2.6);
    ctx.fillStyle = '#16211c'; ctx.fillRect(x - w / 2, y + 5, w, 3); ctx.fillStyle = fcol; ctx.fillRect(x - w / 2, y + 5, w * frac, 3);
  }
  // 絵の細かさ。スマホでは1.5倍から始め、それでも重ければ1.25倍、1倍まで下げる。軽い間は変えない
  let sharp = matchMedia('(pointer:coarse)').matches ? 1.5 : 2, slowed = 0, calmed = 0, ease = 1; const small = sharp < 2, going = () => playing && !Wheel.busy, res = () => Math.min(small && playing ? 1 : sharp, devicePixelRatio || 1);   // スマホで時間が進んでいる間は1倍。止めると元の細かさに戻る
  function pace_(ms) {                                 // 1コマの間隔を見張る。重いコマが続いたら軽くする
    if (ms > 400) return; calmed = calmed * .97 + ms * .03; if (small && playing) { if (calmed > 42 && ++slowed > 90 && ease < 2.5) { slowed = 0; calmed = 0; ease = ease < 1.5 ? 1.5 : 2.5; Look.ease?.(ease); } else if (calmed <= 42) slowed = 0; return; }
    if (calmed > 42 && ++slowed > 90 && sharp > 1) { slowed = 0; calmed = 0; sharp = sharp > 1.5 ? 1.5 : sharp > 1.25 ? 1.25 : 1; Look.ease?.(sharp > 1.25 ? 1.5 : 2.5); } else if (calmed <= 42) slowed = 0;
  }
  function fit() { const r = res(), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } }
  // 視点: 操作に合わせて目標へなめらかに寄せる
  let aimCam = null; const lookAt = (x, y, z = (aimCam || cam).z) => { aimCam = { x, y, z }; };
  const least = () => Math.max(cv.clientWidth, cv.clientHeight / KY()) / SIZE;
  function clampCam(cam) { cam.z = Math.max(least(), Math.min(4, cam.z)); const w = cv.clientWidth / 2 / cam.z, h = cv.clientHeight / 2 / cam.z; cam.x = Math.max(w, Math.min(SIZE - w, cam.x)); cam.y = Math.max(h, Math.min(SIZE * KY() - h, cam.y)); }
  // 霧: まだ見ていない土地を、もやで覆う。1マス1点の絵をなめらかに引きのばすので、境目はやわらかい
  const known = c => Sim.known(g, 0, c), shownTo = o => o.n === 0 || known(o.cell); let mist = null, mistOf = null, mistAt = -1, mistNext = 0, mistKey = '', mistFor = null, mistOn = true;
  const haze = (() => { const h = (x, y) => hash(x * 7 + y * 613, 11), at = (x, y, q) => { const a = x / q, b = y / q, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, f = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - t) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * t; }, a = new Float32Array(M * M); for (let c = 0; c < a.length; c++) a[c] = at(c % M, (c / M) | 0, 13) * .65 + at(c % M, (c / M) | 0, 5) * .35; return a; })();
  function drawMist(now) {
    if (mistOf !== g || mistAt !== (g.fogs || 0) && now > mistNext) {
      mistOf = g; mistAt = g.fogs || 0; mistNext = now + 220; mist ||= Object.assign(document.createElement('canvas'), { width: M, height: M }); const m = mist.getContext('2d'), img = m.createImageData(M, M), d = img.data, f = g.s.fog, F = Look.theme?.fog || [112, 126, 132], vary = Look.theme?.fogVary || 46;
      for (let c = 0; c < f.length; c++) { const x = c % M, k = haze[c] * vary, dim = !(f[c] & 1), edge = !dim && (x > 0 && !(f[c - 1] & 1) || x < M - 1 && !(f[c + 1] & 1) || c >= M && !(f[c - M] & 1) || c < f.length - M && !(f[c + M] & 1)); d[c * 4] = F[0] + k; d[c * 4 + 1] = F[1] + k; d[c * 4 + 2] = F[2] + k; d[c * 4 + 3] = dim ? 255 : edge ? 105 : 0; }
      m.putImageData(img, 0, 0); const o = $('mist'); if (o.width !== M) o.width = o.height = M; const q = o.getContext('2d'); q.clearRect(0, 0, M, M); q.drawImage(mist, 0, 0);
    }
    const w = cv.clientWidth / 2 / cam.z / CELL, h = cv.clientHeight / 2 / cam.z / CELL, x0 = Math.max(0, Math.floor(cam.x / CELL - w) - 1), y0 = Math.max(0, Math.floor(cam.y / CELL - h) - 1), x1 = Math.min(M, Math.ceil(cam.x / CELL + w) + 1), y1 = Math.min(M, Math.ceil(cam.y / CELL + h) + 1);
    // 見えている範囲だけを描く。霧がまったくない範囲では何も描かない
    const key = x0 + ',' + y0 + ',' + x1 + ',' + y1 + ',' + mistAt; if (mistKey !== key || mistFor !== g) { mistKey = key; mistFor = g; mistOn = false; for (let y = y0; y < y1 && !mistOn; y++) for (let x = x0; x < x1; x++) if (!(g.s.fog[y * M + x] & 1)) { mistOn = true; break; } }
    if (mistOn) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low'; ctx.drawImage(mist, x0, y0, x1 - x0, y1 - y0, x0 * CELL, y0 * CELL, (x1 - x0) * CELL, (y1 - y0) * CELL); }
  }
  // 王たちの影響範囲: 外側を暗くして見せる。線は引かない
  let veil = null, veilOf = null;
  function drawZone(z) {
    if (veilOf !== z || !veil) { veilOf = z; veil ||= Object.assign(document.createElement('canvas'), { width: M, height: M }); const c = veil.getContext('2d'), img = c.createImageData(M, M); for (let i = 0; i < M * M; i++) { img.data[i * 4] = 24; img.data[i * 4 + 1] = 28; img.data[i * 4 + 2] = 44; img.data[i * 4 + 3] = z.m[i] ? 0 : 112; } c.putImageData(img, 0, 0); }
    ctx.imageSmoothingEnabled = true; ctx.drawImage(veil, 0, 0, SIZE, SIZE * KY());
  }
  function draw(now) {
    fit(); Look.run?.(going()); const ease = 1 - Math.exp(-Math.min(.1, (now - drawn) / 1000) * 13);
    if (aimCam) { clampCam(aimCam); for (const k of ['x', 'y', 'z']) cam[k] += (aimCam[k] - cam[k]) * ease; if (Math.abs(aimCam.z - cam.z) < .002 && Math.hypot(aimCam.x - cam.x, aimCam.y - cam.y) * cam.z < .4) { Object.assign(cam, aimCam); aimCam = null; } }
    clampCam(cam); glide(now);
    if (g.fresh?.length) { const l = g.fresh.splice(0), xs = l.map(c => c % M), ys = l.map(c => (c / M) | 0); retouch(Math.max(0, Math.min(...xs) - 2) * CELL, Math.max(0, Math.min(...ys) - 2) * CELL, Math.min(M, Math.max(...xs) + 3) * CELL, Math.min(M, Math.max(...ys) + 3) * CELL); }
    paintLand(); const s = g.s, r = res(), k = cam.z * r;
    if (Look.on) {      // 地面は下の1枚に描き、視点と地面が変わったコマだけ描き直す。動く物は上の1枚に描く
      if (!base) { base = document.createElement('canvas'); base.id = 'ground'; base.setAttribute('aria-hidden', 'true'); base.style.cssText = 'position:absolute;pointer-events:none'; cv.before(base); if (getComputedStyle(cv).position === 'static') cv.style.position = 'relative'; }
      const l = cv.offsetLeft + 'px', t = cv.offsetTop + 'px', w = cv.offsetWidth + 'px', h = cv.offsetHeight + 'px', b = base.style; if (b.left !== l) b.left = l; if (b.top !== t) b.top = t; if (b.width !== w) b.width = w; if (b.height !== h) b.height = h;
      if (base.width !== cv.width || base.height !== cv.height) { base.width = cv.width; base.height = cv.height; baseKey = ''; }
      const key = cam.x + ',' + cam.y + ',' + k + ',' + (Look.id); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      if (key !== baseKey || Look.news || !Brush.on) { baseKey = key; Look.ground(baseCtx ||= base.getContext('2d', { alpha: false }), cv, cam, k); } else Look.idle();
    } else drawGround(k); ctx.setTransform(k, 0, 0, k, cv.width / 2 - cam.x * k, cv.height / 2 - cam.y * k);
    // 自動の土地開発が届く範囲。王族の欄を開いているときと、場所を選ぶときに出す
    const show = span || Wheel.zone; if (show && !founding) drawZone(Sim.zone(g, 0, show.id ? show : undefined));
    const scale = Math.max(1.2, Math.min(1.8, 1.4 / cam.z));
    const L = cam.x - cv.clientWidth / 2 / cam.z - 60, Rr = cam.x + cv.clientWidth / 2 / cam.z + 60, Tp = cam.y - cv.clientHeight / 2 / cam.z - 60, Bt = cam.y + cv.clientHeight / 2 / cam.z + 80, seen = ([x, y]) => x > L && x < Rr && y > Tp && y < Bt;
    const streets = !Look.on && cam.z >= .5; if (streets) drawStreet(k, L, Tp, Rr, Bt);
    const garrison = s.barracks.filter(b => !b.n && !b.build && b.lv && seen([VX(b), VY(b)])), tone = (Look.theme?.ground[0] || [176, 160, 116]).map((v, i) => Math.round(v * [.86, .8, .74][i])); for (const b of garrison) Wheel.campGround(ctx, b, tone);
    const indoors = u => u.base && !u.n && !u.path.length && !u.fight && garrison.some(b => b.id === u.base && Sim.inCamp(b, u.cell, Math.max(1.8, Sim.campFar(b))));   // 駐屯地の中の兵士は、まとめて1つの札で出す
    const at = { has: c => g.at[c] >= 0 }, things = [...Wheel.pieces().map(([y, f]) => [y, f, 3]), ...garrison.flatMap(b => Wheel.camp(b).list.map(([y, x, name]) => [VY(b) + y + (name === 'tower' ? 0 : 8), () => campPart(name, VX(b) + x, VY(b) + y, k, b), 3])), ...s.villages.filter(v => shownTo(v) && seen([VX(v), VY(v)])).map(v => [VY(v), v, 0]), ...s.barracks.map(b => [VY(b), b, 0]), ...(streets && k > 1.3 ? fronts.filter(o => seen([o.x, o.y])) : []).map(o => [o.y - (o.k[0] === 'h' ? 3 : 0), o, 2]), ...ghosts.filter(o => shownTo(o.u)).map(o => [o.y + 2, o.u, 1, o]), ...s.units.filter(u => shownTo(u) && seen(pos(u)) && !(u.kind === 'army' && indoors(u))).map(u => [pos(u)[1] + 2, u, 1])].sort((a, b) => a[0] - b[0]);
    for (const [, o, isUnit, gone] of things) {
      if (isUnit === 2) { scenery(o); continue; } if (isUnit === 3) { o(ctx); continue; }
      const col = s.nations[o.n].color, [x, y] = gone ? [gone.x, gone.y] : isUnit ? pos(o) : [VX(o), VY(o)];
      ctx.save(); ctx.translate(x, y); if (gone) ctx.globalAlpha = Math.max(0, 1 - (now - gone.t) / 420); if (isUnit) ctx.scale(scale, scale); if (isUnit && o.kind === 'army' && !o.path.length && at.has(o.cell)) ctx.translate(0, 15);
      if (isUnit && Look.on) pen = { n: o.n, need: k * scale, side: Look.turn(o) };
      if (o.no) {
        drawBarrack(o, col, k);
      } else if (!isUnit) {
        if (lens) { ctx.fillStyle = mood(o.happy); ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        if (o.keep && Wheel.moving(o)) ctx.globalAlpha = .32; drawVillage(o, col, k); ctx.globalAlpha = 1;
        if (o.siege > 0) { ctx.fillStyle = '#16211c'; ctx.fillRect(-12, 13, 24, 4); ctx.fillStyle = '#ff7a4d'; ctx.fillRect(-12, 13, .24 * Math.min(100, o.siege), 4); }
        if (o.fair) fountain(playing ? now : 0);
        if (!o.linked && o.n === 0) { ctx.fillStyle = '#16211c'; ctx.fillRect(9, -15, 5, 11); ctx.fillStyle = '#ffd34d'; ctx.fillRect(10.5, -14, 2, 5); ctx.fillRect(10.5, -7.5, 2, 2); }
      } else if (o.kind === 'army') {
        const n = o.men < 25 ? 1 : o.men < 70 ? 2 : o.men < 150 ? 3 : o.men < 350 ? 5 : 7, bob = o.path.length && playing ? Math.sin((seenAt.get(o.id)?.step || 0) / 3.2 + o.id) * 1.1 : 0;
        [[0, 0], [-6, 2], [6, 2], [-3, -5], [4, -5], [-9, -3], [9, -4]].slice(0, n).sort((a, b) => a[1] - b[1]).forEach(([a, b], i) => man(a, b + (i % 2 ? bob : -bob), col, true));
        if (o.fight && o.foe !== undefined && playing) { const dx = (X(o.foe) - x) / 2, dy = (Y(o.foe) - y) / 2, f = Math.sin(now / 70 + o.id); ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(dx - 4, dy - 4 * f); ctx.lineTo(dx + 4, dy + 4 * f); ctx.moveTo(dx - 4 * f, dy + 4); ctx.lineTo(dx + 4 * f, dy - 4); ctx.stroke(); }
        if (!gone && o.men >= 24) badge(0, at.has(o.cell) && !o.path.length ? 12 : -17, Math.round(o.men), o.rout ? '#6d6d6d' : col, o.morale / 100, mood(o.morale));
      } else if (o.kind === 'royal' && Look.on) man(0, -1, col, false, 'rider'); else if (o.kind === 'royal') { ctx.fillStyle = '#6b4a2f'; ctx.beginPath(); ctx.ellipse(0, 3, 6, 3, 0, 0, 7); ctx.fill(); ctx.fillRect(4, -3, 3, 6); man(0, -3, col, false); }
      else if (o.kind === 'traveler' && Look.on) man(0, 1, col, false, o.move ? 'cart' : 'folk'); else if (o.kind === 'traveler') { man(0, 1, '#efe2bd', false); if (o.move) { ctx.fillStyle = '#8a5a2e'; ctx.fillRect(-6.5, -3, 4.5, 5); man(5, 3, '#efe2bd', false); } }
      else { man(-3, 0, dark(col, 1), false); man(4, 2, dark(col, 1), false); if (o.kind === 'worker' && !o.path.length && !o.done && !gone) { ctx.fillStyle = '#16211c'; ctx.fillRect(-9, -13, 18, 3); ctx.fillStyle = '#ffd34d'; ctx.fillRect(-9, -13, 18 * Math.min(1, o.work / (o.task === 'clear' ? Sim.CLEAR[s.terr[o.list[0]]]?.days || 30 : o.task === 'barrack' ? Sim.RULE.barrackDays : Sim.RULE.bridgeDays)), 3); } }
      ctx.restore();
    }
    for (const b of garrison) { const m = Sim.campMen(g, b); if (m >= 1) { ctx.save(); ctx.translate(VX(b), VY(b) - 34 - (b.lv > 1 ? Sim.campFar(b) * CELL * .82 * KY() : 0)); ctx.scale(scale, scale); badge(0, 0, Math.round(m), s.nations[0].color, 1, '#58b368'); ctx.restore(); } }
    for (const o of s.royals) if (o.alive) {
      if (!o.n) { const p = Wheel.crownAt(o); if (p) { const k = o.at === "road" ? Math.max(scale * .95, crest()) : crest(); crown(p[0], p[1] - rise(k), o.role, k, s.nations[0].order); } continue; }
      const c = Sim.royalCell(g, o); if (c === undefined || o.n && !known(c)) continue; const u = o.at === 'village' ? null : Sim.unit(g, o.ref), [x, y] = u ? pos(u) : (v => [VX(v), VY(v)])(Sim.village(g, o.ref));
      const kin = s.royals.filter(q => q.alive && q.at === o.at && q.ref === o.ref), i = kin.indexOf(o), big = Math.max(scale * .95, crest()); crown(x + (i - (kin.length - 1) / 2) * 24 * big, y - (u?.kind === 'royal' ? 16 : (!u && Look.crown?.(Sim.village(g, o.ref))) || (!u && Sim.village(g, o.ref)?.keep === 3 ? Look.on ? 46 : 92 : 31)) * (u ? scale : 1.05) - rise(big), o.role, big, s.nations[o.n].order);
    }
    for (const b of s.barracks) if (b.move && !b.n) {      // 兵舎の移り先
      const c = b.move.cell, x = c % M * CELL, y = ((c / M) | 0) * CELL * KY(), k = 1 - b.move.left / Sim.RULE.barrackDays; ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]); ctx.strokeRect(x + 1, y + 1, CELL * 2 - 2, CELL * 2 * KY() - 2); ctx.beginPath(); ctx.moveTo(VX(b), VY(b)); ctx.lineTo(x + CELL, y + CELL * KY()); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#16211c'; ctx.fillRect(x + 2, y - 7, CELL * 2 - 4, 4); ctx.fillStyle = '#ffd34d'; ctx.fillRect(x + 2, y - 7, (CELL * 2 - 4) * k, 4);
    }
    for (const c of s.nations[0].plots || []) {        // 村の予定地
      const x = c % M * CELL, y = ((c / M) | 0) * CELL * KY(); ctx.fillStyle = '#fff3c499'; ctx.fillRect(x + 1, y + 1, CELL * 2 - 2, CELL * 2 * KY() - 2); ctx.strokeStyle = '#7a3b1e'; ctx.lineWidth = 1.8; ctx.setLineDash([4, 3]); ctx.strokeRect(x + 1, y + 1, CELL * 2 - 2, CELL * 2 * KY() - 2); ctx.setLineDash([]);
      ctx.fillStyle = '#7a3b1e'; ctx.beginPath(); ctx.moveTo(x + 7, y + 16); ctx.lineTo(x + 16, y + 7); ctx.lineTo(x + 25, y + 16); ctx.fill(); ctx.fillRect(x + 10, y + 16, 12, 8);
    }
    for (const o of s.orders || []) {                  // 予約した命令: 始まりの場所から行き先への点線と、札
      const a = Sim.orderFrom(g, o), c = Sim.orderGoal(g, o); if (c < 0) continue; const v = o.k === 'seat' && Sim.village(g, o.v), x = v ? VX(v) : X(c) + CELL / 2, y = v ? VY(v) : Y(c) + CELL / 2 * KY(), z = Math.max(1, .8 / cam.z), t = '予約　あと' + Math.max(0, Math.ceil(Sim.orderFee(g, o) - s.nations[0].gold)).toLocaleString('en'); ctx.save(); ctx.setLineDash([5 * z, 5 * z]); for (const [col, w] of [['#16211c', 4.6], ['#ffd34d', 2.4]]) { ctx.strokeStyle = col; ctx.lineWidth = w * z; if (a >= 0) { ctx.beginPath(); ctx.moveTo(X(a) + CELL / 2, Y(a) + CELL / 2 * KY()); ctx.lineTo(x, y); ctx.stroke(); } ctx.beginPath(); ctx.ellipse(x, y, 24 * z, 24 * z * KY(), 0, 0, 7); ctx.stroke(); } ctx.setLineDash([]);
      ctx.font = `700 ${12 * z}px "Zen Kaku Gothic New",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(o.late === undefined ? t : '予約　待機中').width + 14 * z; ctx.fillStyle = '#16211ce6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y + 24 * z, w, 20 * z, 10 * z); ctx.fill(); ctx.fillStyle = '#ffd34d'; ctx.fillText(o.late === undefined ? t : '予約　待機中', x, y + 34 * z); ctx.restore();
    }
    if (Wheel.army) { const b = Wheel.army; if (b?.ref.mode === 'attack') { const r = Sim.tune(b.ref, 'roam'); ctx.strokeStyle = '#ff6a4d'; ctx.lineWidth = 2 / cam.z; ctx.setLineDash([10 / cam.z, 7 / cam.z]); ctx.strokeRect((b.cell % M - r) * CELL, (((b.cell / M) | 0) - r) * CELL * KY(), (2 * r + 1) * CELL, (2 * r + 1) * CELL * KY()); ctx.setLineDash([]); } }   // 遠征の範囲
    for (const b of Sim.bases(g, 0)) for (const q of Sim.raids(b)) {     // 攻めの命令: 拠点から目標への線と印
      const c = Sim.spotOf(q.v), v = c < 0 && Sim.village(g, q.v); if (c < 0 && !v) continue; const x = v ? VX(v) : X(c) + CELL / 2, y = v ? VY(v) : Y(c) + CELL / 2 * KY(), z = Math.max(1, .8 / cam.z); ctx.save(); ctx.strokeStyle = '#ff6a4d'; ctx.lineWidth = 2.4 * z; ctx.setLineDash([9 * z, 7 * z]); ctx.beginPath(); ctx.moveTo(X(b.cell), Y(b.cell)); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(x, y, 20 * z, 0, 7); ctx.moveTo(x - 27 * z, y); ctx.lineTo(x - 13 * z, y); ctx.moveTo(x + 13 * z, y); ctx.lineTo(x + 27 * z, y); ctx.moveTo(x, y - 27 * z); ctx.lineTo(x, y - 13 * z); ctx.moveTo(x, y + 13 * z); ctx.lineTo(x, y + 27 * z); ctx.stroke(); ctx.restore();
    }
    for (const c of g.gains?.splice(0) || []) coins.push([c, performance.now(), '+' + Sim.RULE.bounty, '#ffd34d', 0]);        // 敵の部隊を倒して入ったお金
    for (const [c, k] of g.woes?.splice(0) || []) if (k >= .5) coins.push([c, performance.now(), '幸福-' + Math.round(k), '#ff9a86', 20]);        // 負け戦で下がった幸福
    for (const [c, k] of g.joys?.splice(0) || []) if (k >= .5) coins.push([c, performance.now(), '幸福+' + Math.round(k), '#9be08a', 20]);        // 敵を退けて上がった幸福
    coins = coins.filter(o => performance.now() - o[1] < 1600); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const [c, t, label, col, dy] of coins) { const k = (performance.now() - t) / 1600, z = Math.max(1, 1 / cam.z); ctx.globalAlpha = Math.min(1, 2 - 2 * k); ctx.font = `900 ${15 * z}px "Zen Kaku Gothic New",sans-serif`; ctx.lineWidth = 4 * z; ctx.strokeStyle = '#2a1d0a'; ctx.strokeText(label, X(c), Y(c) - 14 + (dy - 22 * k) * z); ctx.fillStyle = col; ctx.fillText(label, X(c), Y(c) - 14 + (dy - 22 * k) * z); } ctx.globalAlpha = 1;
    // 道を作る: 選んだ始点と、見込みの道筋。急斜面を切り開く所は濃い色にする
    const track = (l, col, dash) => { if (l.length < 2) return; ctx.strokeStyle = col; ctx.lineWidth = 4 / Math.min(1.6, cam.z); ctx.lineJoin = ctx.lineCap = 'round'; ctx.setLineDash(dash.map(k => k / cam.z)); ctx.beginPath(); l.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](X(c), Y(c))); ctx.stroke(); ctx.setLineDash([]); };
    if (tool?.type === 'fence') {
      if (tool.from >= 0 && !tool.cells.length && tool.hover >= 0 && tool.seen !== tool.hover) { tool.seen = tool.hover; tool.trial = fenceLine(tool.from, tool.hover); }
      for (const c of [tool.from, tool.to]) if (c >= 0) { ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#16211c'; ctx.lineWidth = 2 / Math.min(1.6, cam.z); ctx.beginPath(); ctx.arc(X(c), Y(c), 7 / Math.min(1.6, cam.z), 0, 7); ctx.fill(); ctx.stroke(); }
    }
    if (tool?.type === 'way') {
      if (tool.from >= 0 && !tool.plan && tool.hover >= 0 && tool.seen !== tool.hover) { tool.seen = tool.hover; const c = Sim.wayEnd(g, 0, tool.hover), p = c >= 0 && c !== tool.from ? Sim.planWay(g, 0, tool.from, c) : null; tool.trial = p?.list ? p : null; }
      const p = tool.plan || tool.trial; if (p) { track(p.list, '#16211c', []); track(p.list, '#ffd34d', tool.plan ? [] : [9, 7]); const t = new Set(p.work); ctx.fillStyle = '#ff7a3d'; for (const c of p.list) if (t.has(c) && [Terrain.CLIFF, Terrain.RIVER].includes(s.terr[c])) { ctx.beginPath(); ctx.arc(X(c), Y(c), 3.4, 0, 7); ctx.fill(); } }
      for (const c of [tool.from, tool.to]) if (c >= 0) { ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#16211c'; ctx.lineWidth = 2 / Math.min(1.6, cam.z); ctx.beginPath(); ctx.arc(X(c), Y(c), 7 / Math.min(1.6, cam.z), 0, 7); ctx.fill(); ctx.stroke(); }
    }
    for (const u of s.units) if (u.n === 0 && u.task === 'way' && !u.done) track(u.path.length ? u.list : [u.cell, ...u.list], '#ffd34d', [5, 7]);
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.6; for (const u of s.units) if (u.n === 0 && (u.task === 'clear' && !u.done || u.job?.type === 'fence')) for (const c of u.list || u.job.list) ctx.strokeRect(c % M * CELL + 2, ((c / M) | 0) * CELL * KY() + 2, CELL - 4, CELL * KY() - 4);   // 開拓の予定地
    const plan = tool?.type !== 'way' && (tool?.cells?.length ? tool.cells : tool?.trial) || null;   // 選んだ所、工事の予定
    if (plan) { ctx.fillStyle = '#ffd34dbb'; ctx.strokeStyle = '#1b2219'; ctx.lineWidth = 1; for (const c of plan) { ctx.fillRect(X(c) - 5, Y(c) - 5, 10, 10); ctx.strokeRect(X(c) - 5, Y(c) - 5, 10, 10); } }
    if (g.arrows?.length) for (const [c, id] of g.arrows.splice(0)) for (let k = 0; k < 3; k++) flying.push({ c, id, t: now + k * 90 + hash(c, k) * 120, dx: (hash(c + k, 3) - .5) * 14, dy: (hash(c + k, 4) - .5) * 10 });
    flying = flying.filter(a => now - a.t < 620);        // 櫓の矢: 弧を描いて飛ぶ
    for (const a of flying) {
      const p = seenAt.get(a.id); if (p) { a.x = p.x; a.y = p.y; } const q = (now - a.t) / 480; if (q < 0 || a.x === undefined) continue;
      const at = q => [X(a.c) + (a.x + a.dx - X(a.c)) * q, Y(a.c) - 16 + (a.y + a.dy - 4 - Y(a.c) + 16) * q - Math.sin(Math.PI * q) * 20], [x, y] = at(Math.min(1, q)), [u, v] = at(Math.min(1, q) - .12), z = Math.max(1, .9 / cam.z);
      ctx.globalAlpha = q > 1 ? Math.max(0, 1 - (q - 1) / .29) : 1; ctx.strokeStyle = '#2b1c10'; ctx.lineWidth = 2.6 * z; ctx.beginPath(); ctx.moveTo(u, v); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 1.2 * z; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (spanned()) {      // 町の城壁の進み具合
      ctx.font = `800 ${13 / cam.z}px "Zen Kaku Gothic New",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const o of Sim.townWalls(g, 0)) { const t = `${o.name} ${townText(o)}`, y = Y(o.cell) - (o.r + .5) * CELL * KY() + 12 / cam.z; ctx.lineWidth = 4 / cam.z; ctx.strokeStyle = '#16211cdd'; ctx.strokeText(t, X(o.cell) + CELL / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(t, X(o.cell) + CELL / 2, y); }
      ctx.textBaseline = 'alphabetic';
    }
    const m = $('eye').style, w = cv.clientWidth / cam.z / SIZE * 100, h = cv.clientHeight / cam.z / SIZE / KY() * 100; m.left = cam.x / SIZE * 100 - w / 2 + '%'; m.top = cam.y / SIZE / KY() * 100 - h / 2 + '%'; m.width = w + '%'; m.height = h + '%';
    const R = Wheel.army, raids = R && R.ref.mode === 'attack', frame = $('reach'); if (frame.hidden === !!raids) frame.hidden = !raids; if (raids) { const r = Sim.tune(R.ref, 'roam'), k = 100 / M; frame.style.left = (R.cell % M - r) * k + '%'; frame.style.top = (((R.cell / M) | 0) - r) * k + '%'; frame.style.width = frame.style.height = (2 * r + 1) * k + '%'; }
    if (founding) drawSeat(now); Wheel.mark(ctx);
  }
  // 駐屯地の建物を1つ描く
  function campPart(name, x, y, need, b) {
    ctx.save(); ctx.translate(x, y); if (Look.on) Look.part(ctx, name === 'yard' ? 'barrack' : name === 'tower' ? 'tw' : Look.towns ? 't' + (b.lv > 4 ? 5 : b.lv > 2 ? 4 : 3) + 'abcdefghij'[+name[1]] : 'v4' + 'ab'[+name[1] % 2], 0, 0, need, 1, b.n);
    else if (name === 'yard') drawBarrack({ no: '', siege: 0 }, g.s.nations[b.n].color, need); else if (name !== 'tower') town({ id: b.id + +name[1], level: 4, look: +name[1], n: b.n, cell: b.cell, pop: 1, cap: 1 }, g.s.nations[b.n].color, 1); ctx.restore();
  }
  const spanned = () => span;   // 自動の土地開発の範囲を出すか
  // アイコン(24×24の線画)
  const ICON = {
    pause: 'M8 5v14M16 5v14', play: 'M7 4l13 8-13 8z', s1: 'M10 7l5 5-5 5', s2: 'M8 5l9 7-9 7z', s3: 'M4 6l8 6-8 6zM12 6l8 6-8 6z', s4: 'M2 7l6 5-6 5zM9 7l6 5-6 5zM16 7l6 5-6 5z',
    grow: 'M4 20V12l5-4 5 4v8M4 20h16M9 20v-4M18 16V5M14.5 8.5L18 5l3.5 3.5', make: 'M4 20l9-9M11 5l8 8M9.5 6.5L13 3l8 8-3.5 3.5z', army: 'M5 3l13 13M19 3L6 16M4 14l6 6M20 14l-6 6M3 21l3-3M21 21l-3-3',
    gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM10.300 3h3.400l.5 2.700 2 1.200 2.600-1 1.700 3-2.100 1.700v2.800l2.100 1.700-1.700 3-2.600-1-2 1.200-.5 2.700h-3.400l-.5-2.700-2-1.200-2.600 1-1.700-3 2.100-1.700v-2.800L3.500 8.900l1.700-3 2.600 1 2-1.200z', info: 'M4 20V10M9 20V5M14 20v-8M19 20V8', court: 'M4 18h16M4 18L3 7l5 4 4-7 4 7 5-4-1 11', sel: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 9v6M9 12h6', more: 'M5 12h.01M12 12h.01M19 12h.01', undo: 'M9 6L4 11l5 5M4 11h10a5 5 0 010 10h-3', ok: 'M4 13l5 5L20 6',
    bridge: 'M2 10h20M4 10v8M20 10v8M4 14c4-5 12-5 16 0M9 10v1M15 10v1', barrack: 'M4 20V9h16v11zM4 9V5h3v2h3V5h4v2h3V5h3v4M10 20v-5h4v5', fence: 'M5 20V8l2-3 2 3v12M15 20V8l2-3 2 3v12M2 11h20M2 16h20', way: 'M8 21c0-5 6-5 6-9s-5-4-5-9M14 21c0-4 6-5 6-9s-5-4-5-9M2 21l3-5 2 3', clear: 'M8 3l5 8H3zM8 11v4M14 20h8M18 20V9M14.5 12.5L18 9l3.5 3.5M3 20h7', plot: 'M3 12l6-6 6 6M5 11v8h8v-8M19 4v6M16 7h6', unplot: 'M3 12l6-6 6 6M5 11v8h8v-8M16 4l5 5M21 4l-5 5',
    attack: 'M20 4l-11 11M20 4h-5M20 4v5M6 12l6 6M4 20l4-4', defend: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', manual: 'M8 12V5a1.6 1.6 0 013.2 0v6M11.200 10a1.600 1.600 0 013.200 0v2M14.400 11.500a1.600 1.600 0 013.200 0V15c0 4-2 6-5.500 6S7 19 5 14.500c-.6-1.600 1.500-2.500 2.500-1L8 14.500',
    ring: 'M12 3h.01M18.500 6h.01M21 12h.01M18.500 18h.01M12 21h.01M5.500 18h.01M3 12h.01M5.500 6h.01M9 14v-4l3-2 3 2v4z', spread: 'M5 5h.01M12 8h.01M19 5h.01M7 13h.01M17 13h.01M5 20h.01M12 17h.01M19 20h.01', mass: 'M3 3l5 5M8 4v4H4M21 3l-5 5M16 4v4h4M3 21l5-5M8 20v-4H4M21 21l-5-5M16 20v-4h4M12 12h.01',
    raid: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 6.500a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM12 12h.01', unraid: 'M5 21V4M5 4h12l-3 4 3 4H5M15 16l5 5M20 16l-5 5', same: 'M4 8h12M13 5l3 3-3 3M20 16H8M11 13l-3 3 3 3',
    zoomin: 'M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5M10 7.500v5M7.500 10h5', zoomout: 'M10 4a6 6 0 100 12 6 6 0 000-12zM15 15l5 5M7.500 10h5', lens: 'M12 4a8 8 0 100 16 8 8 0 000-16zM8.500 14c2 2.500 5 2.500 7 0M9 10h.01M15 10h.01', help: 'M9 9a3 3 0 114.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 18h.01', world: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3.500 3 3.500 15 0 18M12 3c-3.500 3-3.500 15 0 18', annals: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6', totitle: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6', newmap: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    r0: 'M3 18c3-6 5-6 8-2 2-4 5-4 10 2M3 21h18', c0: 'M12 3a5 5 0 0 0-3 9M12 3a5 5 0 0 1 3 9M9 12h6M12 12v8M6 20h12', c1: 'M2 19c4-6 7-6 11 0M10 15c4-5 8-4 12 4M2 19h20M17 5a2 2 0 1 0 .1 0', c2: 'M12 3v18M4.500 7.500l15 9M19.500 7.500l-15 9M9 4l3 3 3-3M9 20l3-3 3 3', r1: 'M3 17h18M5 13h5M13 13h6M8 9h8', r2: 'M2 20L9 6l4 8 3-5 6 11z', r3: 'M8 3L3 12h3l-3 5h10l-3-5h3zM17 8l-3 6h2l-2 4h7l-2-4h2zM8 17v4M17.500 18v3', r4: 'M5 9c3-4 11-4 14 0s1 8-4 9-9 1-11-2-1-5 1-7zM8 13c2-1 3 1 5 0s2-1 3 0', r5: 'M3 4h5l2 6-2 5 2 6H3zM21 4h-5l-2 6 2 5-2 6h7z',
    m5: 'M4 4h16v16H4zM14 4c-3 3 2 5-1 8s2 5 0 8', m6: 'M4 4h16v16H4zM12 8.500c3 0 4.500 1.500 4.500 3.500s-2 3.500-4.500 3.500-4.500-1.500-4.500-3.500 1.500-3.500 4.500-3.500z', m0: 'M4 4h16v16H4zM4 14l5-5 4 4 3-3 4 4', m1: 'M7 6c4-3 9-1 11 2s2 8-2 10-9 1-11-2-1-8 2-10z', m2: 'M16 4a8.500 8.500 0 100 16 10 10 0 010-16z', m3: 'M7 3.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM17 3.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM7 13.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM17 13.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM9.500 9.500l5 5M14.500 9.500l-5 5', m4: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 9a3 3 0 100 6 3 3 0 000-6z',
    chain: 'M5 6h.01M5 12h.01M5 18h.01M9 6h11M9 12h11M9 18h6M19 16v5M16.500 18.500h5', clearq: 'M5 6h.01M5 12h.01M5 18h.01M9 6h11M9 12h11M9 18h4M16 16l5 5M21 16l-5 5', mode: 'M4 12a8 8 0 108-8H7M10 1L7 4l3 3', repair: 'M5 20V9l2-3 2 3v11M2 12h9M2 17h9M13 20l5-5M21 8a4 4 0 01-5 5M16 13a4 4 0 014-6l-2 3 1 1z', halt: 'M4 20l8-8M10 6l7 7M9 7l3-3 7 7-2 2M4 4l16 16', split: 'M12 21v-7M12 14L5 7M12 14l7-7M5 12V7h5M19 12V7h-5', stop: 'M6 6h12v12H6z', break: 'M2 10h7l1 3M22 10h-7l-1 3M4 10v8M20 10v8M12 3v5M9 5l1.500 3M15 5l-1.500 3', settle: 'M12 3a3 3 0 100 6 3 3 0 000-6zM6 21v-4c0-4 2-6 6-6s6 2 6 6v4M9 21h6', movebar: 'M3 20V11l5-4 5 4v9zM15 14h6M18.500 11l3 3-3 3', raze: 'M4 20V11h5M20 20V9h-4M4 20h16M4 11V7h3M20 9V5h-3M10 9l3 4-2 3 3 4',
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"${/more|ring|spread/.test(k) ? ' stroke-width="3" style="stroke-width:3"' : ''}><path d="${ICON[k]}"/></svg>`;


  /* ---------- パネル ---------- */
  let held = false; addEventListener('pointerdown', () => { held = true; if (g) Far.settle(g, true); }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { held = false; if (g) panel(); }, 0), true);
  const put = (el, html) => { if (el._h !== html && !(held && el._h !== undefined)) {   // 押している間は描き直さない(押したボタンが消えないように)
      el._h = html; el.innerHTML = html; } };
  const cost = k => Sim.price(g, k);                    // 今の物価での費用
  const average = n => { let a = 0, b = 0; for (const v of g.s.villages) if (v.n === n) { a += v.happy * v.pop; b += v.pop; } return b ? a / b : 0; };
  // 1つのグラフに、お金、住民、兵士、幸福を重ねる。桁が違うので、高さは線ごとにいちばん高い所へ合わせる
  const LINES = [['お金', '#ffc933', '#a87400'], ['住民', '#4fd394', '#0c7a4b'], ['兵士', '#ff7a5c', '#cf3a20'], ['幸福', '#74b4ff', '#2566c4']]; let plotted = '', skin = 0;   // 線の名前と、黒いガラスと白いガラスでの色
  const css = k => getComputedStyle($('charts')).getPropertyValue(k), sheet = c => { const W = c.clientWidth, H = c.clientHeight, k = Math.min(3, devicePixelRatio || 1), x = c.getContext('2d'); c.width = W * k; c.height = H * k; x.scale(k, k); return x; };
  function chart(now) {
    const c = $('graph'), W = c.clientWidth, H = c.clientHeight, s = g.s, old = s.hist?.rows || [], rows = [...old, [s.day, ...now]], key = [W, H, s.day, old.length, skin, s.seed, now.map(Math.round)].join(); if (!W || key === plotted) return; plotted = key;
    const x = sheet(c), T = 4, B = H - 3, d0 = rows[0][0], d1 = Math.max(rows.at(-1)[0], d0 + 1), px = d => 1 + (W - 6) * (d - d0) / (d1 - d0); x.strokeStyle = css('--gl'); x.lineWidth = 1; x.beginPath(); x.moveTo(0, H - .5); x.lineTo(W, H - .5); x.stroke(); x.lineJoin = x.lineCap = 'round'; x.lineWidth = 2;
    LINES.forEach((L, i) => { const v = rows.map(r => r[i + 1]), hi = i === 3 ? 100 : Math.max(1, ...v), lo = Math.min(0, ...v), y = q => B - (B - T) * (q - lo) / (hi - lo); x.strokeStyle = x.fillStyle = L[skin + 1]; x.beginPath(); rows.forEach((r, j) => x[j ? 'lineTo' : 'moveTo'](px(r[0]), y(v[j]))); x.stroke(); x.beginPath(); x.arc(px(rows.at(-1)[0]), y(v.at(-1)), 3, 0, 7); x.fill(); });
    c.setAttribute('aria-label', `${d0}日から${d1}日までの変化。今は` + LINES.map(([t], i) => t + Math.round(now[i])).join('、'));
  }
  // 各国の勢力(住民と兵士の合計)の円グラフ。見つけていない国は入れない
  let pied = ''; const TINT = ['#ff7a5c', '#74b4ff', '#ffc933', '#c39af0'], hue = i => skin || Look.theme?.orders ? (Look.theme?.orders ? Order.LIST[g.s.nations[i].order].color : g.s.nations[i].color) : TINT[i] || g.s.nations[i].color;
  function pie(force, met) {
    const c = $('pie'), W = c.clientWidth, H = c.clientHeight, l = g.s.nations.map((o, i) => [o, met[i] ? force[i] : 0]).filter(q => q[1] > 0), sum = l.reduce((a, q) => a + q[1], 0) || 1, key = [W, H, skin, ...l.map(q => q[0].id + ':' + (q[1] / sum * 1000 | 0))].join(); if (!W || key === pied) return; pied = key;
    const x = sheet(c), R = Math.min(W, H) / 2 - 1; let a = -Math.PI / 2; for (const [o, v] of l) { const b = a + v / sum * Math.PI * 2; x.fillStyle = hue(o.id); x.beginPath(); x.moveTo(W / 2, H / 2); x.arc(W / 2, H / 2, R, l.length > 1 ? a + .02 : a, l.length > 1 ? Math.max(a + .03, b - .02) : b); x.fill(); a = b; }
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(W / 2, H / 2, R * .56, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = css('--gi'); x.font = `600 ${Math.round(R * .5)}px "Barlow Condensed","Zen Kaku Gothic New",sans-serif`; x.fillText(Math.round((met[0] ? force[0] : 0) / sum * 100) + '%', W / 2, H / 2 + 1);
    put($('pkey'), g.s.nations.map((o, i) => o.absent ? '' : `<li${met[i] && o.alive ? '' : ' class="no"'}><i style="background:${hue(i)}"></i>${o.name.replace('の国', '')}<b>${!met[i] ? '不明' : !o.alive ? '滅亡' : Math.round(force[i] / sum * 100) + '%'}</b></li>`).join(''));
    c.setAttribute('aria-label', '見つけた国の勢力。' + l.map(([o, v]) => `${o.name}${Math.round(v / sum * 100)}%`).join('、'));
  }
  function panel() {
    const s = g.s, n = me(), b = Sim.budget(g, n), own = Sim.armies(g, 0), men = own.reduce((a, u) => a + u.men, 0), now = [n.gold, b.pop, men, average(0)];
    const hud = $('hud'); ['gold', 'pop', 'men', 'joy'].forEach((k, i) => { const e = hud.querySelector(`[data-k=${k}] span`), t = Math.round(now[i]).toLocaleString('en'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('debt', now[i] < 0); }); { const e = hud.querySelector('[data-k=day] span'), t = s.day + '日'; if (e.textContent !== t) e.textContent = t; const q = playing ? 'play' : 'pause'; if (hud._q !== q) { hud._q = q; $('run').innerHTML = icon(q); } } showPace();
    const force = s.nations.map(o => o.alive ? s.villages.filter(v => v.n === o.id).reduce((a, v) => a + v.pop, 0) + s.units.filter(u => u.n === o.id).reduce((a, u) => a + u.men, 0) : 0), met = s.nations.map(o => !o.id || !o.alive || s.villages.some(v => v.n === o.id && known(v.cell)));
    if (!$('charts').hidden) { chart(now); pie(force, met); } if ($('info').hidden) return;
    let want = 0, pop = 0, cut = 0, bad = 0; for (const v of s.villages) if (v.n === 0) { if (v.happy < Sim.RULE.gloom) bad++; want += Sim.wantedHappy(g, v) * v.pop; pop += v.pop; if (!v.linked) cut++; }
    const net = b.income * (1 - Sim.RULE.plowShare) - b.spend, busy = s.villages.filter(v => v.n === 0 && v.build).length, dig = g.segs.filter(e => e.a.n === 0 && Sim.roadOf(g, e).build).length;
    put($('forecast'), [`収支は10日で${net >= 0 ? '+' : ''}${(net * 10).toFixed(0)}です。開拓費は${Math.round(n.till || 0)}たまっています。${n.gold < 0 ? `借金で幸福と士気が下がり、兵士が逃げます。${net > 0 ? `約${Math.ceil(-n.gold / net)}日で返せます。` : '借金は増え続けています。'}` : net < 0 ? `約${Math.ceil(n.gold / -net)}日でお金がマイナスになります。` : ''}${b.seat < 1 ? '王が城にいないため、税は半分です。' : ''}${cut ? `${cut}つの村は道が切れ、税が届きません。` : ''}`,
      `兵士は${Math.round((b.pop + b.men) * n.draft / 100)}人へ向かいます。${bad ? `${bad}つの村で住民が去っています。` : ''}`,
      `工事中は村${busy}、道路${dig}です。ものの値段は、始めの${Sim.rise(g).toFixed(2)}倍です。兵舎は${s.barracks.filter(b => !b.n).length}/${Sim.RULE.barracks}です。`, ...(s.orders?.length ? [`予約した命令: ${s.orders.map(o => `${Sim.orderName(g, o)}(費用${Sim.orderFee(g, o)})`).join('、')}`] : [])].map(t => `<p>${t}</p>`).join(''));
    courtiers(); feelings();
    const stock = n.stock.reduce((a, b) => a + b, 0), cover = men ? own.reduce((a, u) => a + Sim.armed(u) * u.men, 0) / men : 0, str = men ? own.reduce((a, u) => a + Sim.strong(u) * u.men, 0) / men : 1, nx = Sim.ARMS[n.tech], from = n.tech ? Sim.ARMS[n.tech - 1].know : 0;
    put($('arms'), `<p>${nx ? `${nx.name}を開発中です(${Math.floor((n.know - from) / (nx.know - from) * 100)}%)。` : 'すべての武器を開発しました。'}兵士の${Math.round(cover * 100)}%に武器が行き渡り、強さは${str.toFixed(2)}倍です。在庫は${Math.round(stock)}、生産は10日で${((n.made || 0) * 10).toFixed(0)}です。</p>` + Sim.townWalls(g, 0).map(o => `<p>${o.name}の町の城壁: ${townText(o)}</p>`).join(''));
    const seen_ = force.reduce((a, v, i) => a + (met[i] ? v : 0), 0) || 1;
    put($('nations'), s.nations.map((o, i) => o.absent ? '' : `<div><span><i style="background:${hue(i)}"></i>${o.name}</span>${!met[i] ? '<span></span><span>未発見</span>' : !o.alive ? '<span></span><span>滅亡</span>' : `<b>${Math.round(force[i] / seen_ * 100)}%</b><span>${Math.round(force[i])}人 ${s.villages.filter(v => v.n === i).length}村<small${o.gold < 0 ? ' class="debt"' : ''}>お金 ${Math.round(o.gold)}</small></span>`}</div>`).join(''));
    put($('log'), s.log.filter(l => (l.n === 0 || l.cell === undefined || known(l.cell) || /滅び/.test(l.text)) && (l.n === 0 || /滅び|王位|捕ら|城を|城壁/.test(l.text) || l.text.includes(n.name))).slice(-8).reverse().map(l => `<li><button data-cell="${l.cell ?? ''}">${l.day}日 ${l.text}</button></li>`).join('') || '<li>まだ何も起きていません。</li>');
  }
  // 王たちの情報: 居場所、軍の人数と動き、影響範囲の中の村。触れるとその場所へ行く
  function courtiers() {
    const s = g.s, ORD = { 王: 0, 王子: 1, 王族: 2 }, base = Sim.bases(g, 0), dom = Sim.domains(g, 0), army = Sim.armies(g, 0), mine = s.villages.filter(v => !v.n);
    put($('court'), s.royals.filter(r => !r.n).sort((a, b) => ORD[a.role] - ORD[b.role] || (a.no || 1) - (b.no || 1)).map(r => {
      const name = Sim.royalName(r); if (!r.alive) return `<div class="gone"><b>${name}</b><span>捕らえられた</span><small>${r.held ? `${s.nations[r.held.by].name}にいる` : ''}</small></div>`;
      const c = Sim.royalCell(g, r), v = r.at === 'village' && Sim.village(g, r.ref), own = v && (r.role === '王' || !v.castle), id = r.role === '王' ? 0 : r.id, b = base.find(o => o.id === id), men = b ? army.reduce((a, u) => a + ((u.base || 0) === id ? u.men : 0), 0) : 0, d = dom.find(o => o.id === r.id), hold = d ? mine.filter(o => Math.hypot(o.cell % M - d.cell % M, ((o.cell / M) | 0) - ((d.cell / M) | 0)) <= d.r + Sim.RULE.brim) : [];
      const place = r.at === 'road' ? '移動中' : r.fresh ? '王の城。城を構えられる' : r.role === '王' ? (v?.castle ? `都(${Sim.STAGE[v.level]})` : `${Sim.STAGE[v.level]}の城`) : own ? `${Sim.STAGE[v.level]}の城` : '王の城';
      return `<button data-cell="${c ?? ''}"><b>${name}</b><span>${place}　兵士${Math.round(men)}人${b ? '、' + (b.ref.mode === 'attack' ? '攻め' : '守り') : ''}</span><small>${d ? `範囲に村${hold.length}、住民${Math.round(hold.reduce((a, o) => a + o.pop, 0))}人、` : ''}${r.at === 'village' ? `幸福+${Math.round(22 * r.power)}まで` : '着くまで、幸福は上がらない'}</small></button>`;
    }).join('') + s.royals.filter(r => r.held && !r.held.by).map(r => `<div class="gone"><b>${Sim.royalName(r)}</b><span>${s.nations[r.n].name}から捕らえている</span><small>あと${Math.max(1, Sim.RULE.captive - s.day + r.held.day)}日で、味方の王族になる</small></div>`).join(''));
  }
  // 幸福の内訳: 国じゅうの平均が、何で上がり、何で下がっているか
  const MOODS = { base: 'もとの幸福', royal: '王たちのそば', fair: '広場', peace: '守りを続けている', glory: '撃退と戦勝', fete: '祭り', tax: '税率', draft: '徴兵率', far: '城から遠い村', grief: '負け戦', debt: '借金' };
  function feelings() {
    const m = Sim.moods(g), row = (k, v, c = '') => `<li class="${c}"><span>${k}</span><b>${v}</b></li>`;
    put($('mood'), `<p>いま${Math.round(m.now)}、これから${Math.round(m.want)}へ向かいます。</p><ul>${Object.keys(MOODS).map(k => { const v = Math.round(m.parts[k]); return row(MOODS[k], (v > 0 && k !== 'base' ? '+' : '') + v, v < 0 ? 'dn' : v ? '' : 'no'); }).join('')}</ul>`);
  }
  const toast = (t, ms) => Wheel.tell(t, null, ms);

  /* ---------- 操作 ---------- */
  let touch = matchMedia('(pointer:coarse)').matches; const mark = () => document.body.classList.toggle('touch', touch); mark(); addEventListener('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; mark(); } }, true);
  document.querySelectorAll('[data-ic]').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.ic)));
  const setup = on => { if ($('set').hidden === !on) return; $('set').hidden = !on; $('gear').setAttribute('aria-expanded', on); if (on) info(false); }; $('gear').onclick = () => setup($('set').hidden);
  const info = on => { if ($('info').hidden === !on) return; $('info').hidden = !on; document.body.classList.toggle('reading', on); if (on) { setup(false); $('info').scrollTop = 0; panel(); } };
  $('charts').onclick = () => info($('info').hidden); $('shut').onclick = () => info(false);
  const SHOW = 'regnotaxis-charts', SKIN = 'regnotaxis-skin', keepAt = (k, v) => { try { localStorage.setItem(k, v); } catch { } }, kept = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const charts = on => { $('charts').hidden = !on; $('cht').setAttribute('aria-pressed', on); $('pace').classList.toggle('up', on); if (!on) info(false); plotted = pied = ''; if (g) panel(); }; $('cht').onclick = () => { const on = $('charts').hidden; charts(on); keepAt(SHOW, on ? '1' : '0'); };
  const wearSkin = k => { skin = k; document.body.dataset.skin = k ? 'light' : 'dark'; $('skin').setAttribute('aria-pressed', !!k); $('skinn').textContent = k ? '白' : '黒'; for (const [i, e] of [...$('gkey').children].entries()) e.firstChild.style.background = LINES[i][k + 1]; ['gold', 'pop', 'men', 'joy'].forEach((q, i) => { $('hud').querySelector(`[data-k=${q}] i`).style.background = LINES[i][k + 1]; }); plotted = pied = ''; if (g) panel(); }; $('skin').onclick = () => { wearSkin(skin ? 0 : 1); keepAt(SKIN, skin); };
  $('gkey').innerHTML = LINES.map(([t]) => `<li><i></i>${t}</li>`).join('');
  $('span').onclick = () => { span = !span; $('span').setAttribute('aria-pressed', span); $('spann').textContent = span ? 'オン' : 'オフ'; };
  // 町の城壁の今と、次の段階までの進み具合
  const townText = o => { const F = Sim.FENCE, now = o.lv ? F[o.lv].name : ''; return o.wall && o.wall.build < 100 ? `${now}を建設中 ${Math.round(o.wall.build)}%` : !o.next ? `${now}で完成` : `${now ? now + '、' : ''}${F[o.next].name}まで ${o.up}/${Math.ceil(o.total * Sim.TOWN.part) || 1}村`; };
  const cellAt = (px, py) => { const u = Math.floor(((px - cv.clientWidth / 2) / cam.z + cam.x) / CELL), v = Math.floor(((py - cv.clientHeight / 2) / cam.z + cam.y) / CELL / KY()); return u >= 0 && v >= 0 && u < M && v < M ? v * M + u : -1; };
  // 柵の始点から終点まで、縦横につながるまっすぐな線。作れないマスは飛ばす
  function fenceLine(a, b) {
    const l = [], x1 = b % M, y1 = (b / M) | 0; let x = a % M, y = (a / M) | 0; const dx = Math.abs(x1 - x), dy = Math.abs(y1 - y), sx = Math.sign(x1 - x), sy = Math.sign(y1 - y); let i = 0, j = 0;
    for (;;) { const d = y * M + x; if (known(d) && Sim.canFence(g, 0, d)) l.push(d); if (x === x1 && y === y1) return l; if (j === dy || i < dx && (i + .5) * dy <= (j + .5) * dx) { x += sx; i++; } else { y += sy; j++; } }
  }
  function zoom(k, px = cv.clientWidth / 2, py = cv.clientHeight / 2) { const o = aimCam || cam, z = Math.max(least(), Math.min(4, o.z * k)), a = 1 / o.z - 1 / z; lookAt(o.x + (px - cv.clientWidth / 2) * a, o.y + (py - cv.clientHeight / 2) * a, z); Object.assign(cam, aimCam); aimCam = null; clampCam(cam); }
  const pan = (dx, dy) => { aimCam = null; cam.x -= dx / cam.z; cam.y -= dy / cam.z; };
  const start = () => { if (founding || Tutor.early()) return; if (!g.s.over) { playing = true; Wheel.hint(); panel(); } }, halt = () => { playing = false; Wheel.hint(); panel(); };
  // 速さは4段階
  const RATES = [2, 6, 14, 40], PACE = ['停止', 'とても遅い', '遅い', '普通', '速い'], pace = () => RATES.reduce((a, v, i) => Math.abs(v - rate) < Math.abs(RATES[a - 1] - rate) ? i + 1 : a, 1);
  // 速さのアイコン。止めるの右に、遅い順に矢印が1つから4つ。押したあともスペースキーで止められるように、選択を外す
  const paceBox = $('pace'); PACE.forEach((t, i) => { const b = document.createElement('button'), n = i - 1; b.title = i ? `速さ: ${t} (${i}キー)` : '止める (スペースキー)'; b.setAttribute('aria-label', i ? '速さ: ' + t : '止める'); b.innerHTML = `<svg viewBox="0 0 26 20" aria-hidden="true"><path d="${i ? Array.from({ length: i }, (_, j) => `M${10.5 - n * 2.75 + j * 5.5} 5l5 5-5 5`).join('') : 'M9.5 5v10M16.5 5v10'}"/></svg>`; b.onclick = e => { if (e.detail) b.blur(); if (i) { gear(i); start(); } else halt(); };  paceBox.append(b); });
  function showPace() { const k = playing ? pace() : 0; if (paceBox._k === k) return; paceBox._k = k; [...paceBox.children].forEach((b, i) => b.setAttribute('aria-pressed', i === k)); }
  const gear = k => { if (k < 1) return halt(); rate = RATES[Math.min(k, RATES.length) - 1]; };
  $('zoomin').onclick = () => zoom(1.4); $('zoomout').onclick = () => zoom(1 / 1.4); $('lens').onclick = e => { lens = !lens; e.currentTarget.setAttribute('aria-pressed', lens); };
  const look = e => { const b = $('map').getBoundingClientRect(); lookAt((e.clientX - b.left) / b.width * SIZE, (e.clientY - b.top) / b.height * SIZE * KY()); };
  $('map').addEventListener('pointerdown', e => { $('map').setPointerCapture(e.pointerId); look(e); }); $('map').addEventListener('pointermove', e => { if (e.buttons) look(e); });
  $('court').onclick = e => { const c = e.target.closest('[data-cell]')?.dataset.cell; if (c) { info(false); lookAt(X(+c), Y(+c)); } };
  $('log').onclick = e => { const c = e.target.closest('[data-cell]')?.dataset.cell; if (c) lookAt(X(+c), Y(+c)); };
  addEventListener('keydown', e => {
    if (e.target.matches('input') || document.querySelector('dialog[open]') || !$('title').hidden) return;
    if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); playing ? halt() : start(); } else if (e.key === 'Escape') { if (founding?.pick >= 0) { founding.pick = -1; Wheel.hint(); } else if (!Wheel.cancel()) { setup(false); info(false); } }
    else if ('1234'.includes(e.key)) { gear(+e.key); start(); toast('速さ: ' + PACE[pace()]); }
    else { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && !e.target.matches('#info *, #set *, #hud *')) { const o = aimCam || cam; lookAt(o.x + d[0] * 90 / o.z, o.y + d[1] * 90 / o.z); } }
  });
  // 取り消し: 命令の前の記録に戻す
  // 命令を取り消す: 命令の前の記録に戻し、その命令がなかったものとして、同じ日まで進め直す。日付は戻らない
  function replay(s, day) { if (day - s.day > 12) wait(() => replays(s, day)); else replays(s, day); }
  function replays(s, day) {
    const me = g.s.nations[0], late = day - s.day, keep = ['tax', 'draft', 'lean'].map(k => [k, me[k]]); rewound(s); if (late > 0) for (const [k, v] of keep) s.nations[0][k] = v;
    for (let i = 0; i < late && !g.s.over; i++) Stages.step(Sim, g); g.gains = []; g.joys = []; g.woes = []; g.arrows = []; before.clear(); Far.touch(); panel();
  }
  function rewound(s) { Far.touch(); const old = g.s.terr; Sim.rewind(g, s); const l = []; for (let c = 0; c < s.terr.length; c++) if (s.terr[c] !== old[c]) l.push(c); if (l.length) (g.fresh ||= []).push(...l); seenAt.clear(); before.clear(); ghosts = []; flying = []; tool = null; plotted = ''; landNext = 0; debt = 0; panel(); }
  const tie = {
    get founding() { return founding; }, settle: c => settle(c), pick: c => pick(c), M, CELL, X, Y, VX, VY, get tilt() { return KY(); }, cv, Sim, hash, icons: ICON, known, shownTo, cost, pos: u => pos(u), cellAt, fenceLine, lookAt, zoom, pan, start, halt, gear, pace, setup, refresh: panel, rewind: rewound, replay, paces: PACE,
    get g() { return g; }, get cam() { return cam; }, get playing() { return playing; }, tool: t => t === undefined ? tool : (tool = t), hover: (x, y) => { if (tool) tool.hover = cellAt(x, y); }, info: on => on === undefined ? !$('info').hidden : info(on),
    castle: v => drawVillage(v, g.s.nations[0].color, cam.z * res()), crown: keep => Look.crown?.({ keep }) ?? (keep === 3 ? 92 : 31),
  }; Wheel.bind(tie);
  $('hud').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k && !g.s.over) Wheel.hud(k); };
  const fresh = () => 1 + Math.floor(Math.random() * 9999), stage = () => g?.s.stage?.set === Stages.LIST.length ? Stages.LIST[g.s.stage.id] : null, ownOrder = () => Stages.ORDERS.find(o => o.id === g.s.stage?.order) || Stages.ORDERS[0];
  const mapName = () => stage() ? `ステージ${stage().level}「${stage().name}」、難易度${stage().tier}、${ownOrder().name}` : `${Terrain.SHAPES[g.s.shape || 0]}・${Terrain.RELIEFS[g.s.relief || 0]}${g.s.scape ? '・' + Sim.SCAPES[g.s.scape] : ''}`;
  // 惑星の地図(globe.js)とのつなぎ
  const tint = () => { const c = document.createElement('canvas'); c.width = c.height = 80; const x = c.getContext('2d'); x.drawImage($('mini'), 0, 0, 80, 80); return c.toDataURL('image/webp', .7); };
  let leaving = false;   // 惑星の地図を閉じて別のステージか続きを始めるところ。前の終わりの画面を開き直さない
  const painted = () => new Promise(f => { let n = 0; const go = () => { if (!n++) f(); }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 400); });   // 画面が1枚描かれるまで待つ
  const battle = (id, order = 'centrum') => { playing = false; leaving = true; growing = true; document.body.classList.add('growing'); front(false); $('end').close(); wait(async () => { leaving = false; const says = $('wait').textContent; let r; try { await painted(); const it = Stages.begin(Sim, id, order); for (;;) { const t = performance.now(); do r = it.next(); while (!r.done && performance.now() - t < 90); if (r.done) break; $('wait').textContent = `敵の国が育っています… ${Math.round(r.value * 100)}%`; await painted(); } } finally { growing = false; $('wait').textContent = says; document.body.classList.remove('growing'); } const kept = keep(); if (kept) try { localStorage.removeItem(KEY); } catch { } found(() => Stages.create(Sim, id, order), () => Stages.vista(Sim, id)); }); };
  const keep = () => { if (g?.s.day && !g.s.over && !g.s.tutor) return g.s; try { const k = JSON.parse(localStorage.getItem(KEY)); return k?.ver === 6 && !k.over ? k : null; } catch { return null; } };
  const planet = (view, id) => { playing = false; panel(); for (const d of ['intro', 'end']) $(d).close(); setup(false); Planet.open(view, id ?? stage()?.id); };
  window.Realm = { battle, kept: keep, resume: () => { const k = keep(); if (!k) return; if (k === g.s) { front(false); panel(); return; } leaving = true; front(false); wait(() => { leaving = false; load(Sim.restore(k)); }); }, closed: () => { if (leaving) return; if (!$('title').hidden) front(true); else if (g.s.over) $('end').showModal(); else panel(); } };
  $('toplanet').onclick = () => planet('orders'); $('world').onclick = () => planet('stage'); $('annals').onclick = $('tannals').onclick = () => planet('rec'); $('totitle').onclick = () => { playing = false; if (g.s.day) save(); setup(false); panel(); front(true); };
  // タイトル画面。出ている間は、うしろのゲームを操作できない
  const front = on => { $('title').hidden = !on; document.querySelectorAll('body>:not(#title):not(dialog):not(script)').forEach(e => { e.inert = on; }); if (!on) return; const k = keep(), t = k?.stage?.set === Stages.LIST.length && Stages.LIST[k.stage.id]; $('toplanet').textContent = '新しい秩序で始める'; for (const b of $('tbtn').children) b.disabled = false; $('tcont').hidden = !k; if (k) $('tcont').textContent = `続きから(${t ? t.name : '自由な地図'}、${k.day}日)`; };
  // 続きは、惑星の画面で前回の領地を選んだところから。領地のない自由な地図の続きだけは、そのまま始める
  $('tcont').onclick = () => { const k = keep(); if (k?.stage?.set === Stages.LIST.length) return planet('keep', k.stage.id); front(false); if (k && k !== g.s) wait(() => load(Sim.restore(k))); }; $('tcodex').onclick = () => Codex.open();
  $('ttutor').onclick = () => { if (g.s.day) save(); playing = false; front(false); wait(() => found(() => Tutor.land(Sim))); }; $('tuskip').onclick = () => Tutor.skip();
  const leave = () => { $('tdone').close(); playing = false; Wheel.cancel(); setup(false); panel(); front(true); }; $('tuquit').onclick = $('tdt').onclick = leave; $('tdn').onclick = () => { leave(); planet('orders'); };
  $('again2').onclick = () => planet('stage');
  $('again').onclick = () => { $('end').close(); if (stage()) battle(stage().id, g.s.stage.order); else wait(() => begin(g.s.seed, g.s.shape, g.s.relief, g.s.scape)); };
  $('help').onclick = () => { playing = false; $('go').textContent = '閉じる'; $('resume').hidden = true; panel(); $('intro').showModal(); };
  $('go').onclick = () => { $('intro').close(); if ($('go').textContent !== '閉じる') front(false); if (!g.s.day && !stage()) { $('seed').textContent = `${mapName()}、地形番号 ${g.s.seed}、敵の強さ ${g.s.easy ? 'やさしい' : '普通'}`; } };
const per = (v, k) => v ? (v * k).toFixed(1).replace(/\.0$/, '') : '0';
  const terrTable = () => { const C = Sim.CLIME[g.s.scape || 0], v = k => +(k * C.pace).toFixed(2), gl = i => Sim.GLOOM[i] + C.gloom, we = i => Sim.WEAR[i] + C.wear; $('terr').innerHTML = '<tr><th>地形</th><th>速さ</th><th>守り</th><th>士気/10日</th><th>兵/10日</th></tr>' + Terrain.NAMES.map((n, i) => i === Terrain.FORD ? '' : `<tr><td>${n}</td>${Sim.SPEED[i] ? `<td>${v(Sim.SPEED[i])}</td><td>${Sim.GUARD[i]}</td><td>${gl(i) ? '-' + per(gl(i), 10) : 0}</td><td>${we(i) ? '-' + per(we(i), 1000) + '%' : 0}</td>` : `<td colspan="4">${i === Terrain.RIVER ? '橋がないと通れない' : '通れない'}</td>`}</tr>`).join('') + [1, 2, 3].map(k => `<tr><td>${Sim.PAVED[k]}</td><td>${Sim.ROAD[k]}</td><td>地形と同じ</td><td>0</td><td>0</td></tr>`).join('') + '<tr><td>橋</td><td>道路と同じ</td><td>0.7</td><td>0</td><td>0</td></tr>'; };

  /* ---------- 開始・保存・進行 ---------- */
  /* ---------- マップの見た目(look.js) ---------- */
  Look.bind({ M, CELL, SIZE, TILE, TN, TPX, X, Y: c => (((c / M) | 0) + .5) * CELL, hash, Sim, get who() { return who; }, get pave() { return paveOld; }, get pave5() { return paveLook; }, get digs() { return digs; } });
  async function wear(id) {
    try { await Look.use(id); } catch { toast('見た目の絵を読み込めませんでした。簡単な絵で表示します', 6000); if (Look.id !== 'arcade') await Look.use('arcade'); }
    mistOf = null; if (g) { landKey = ''; sig = null; chunks = new Map(); }
  }
  async function dress() { if (Look.id !== 'white') await wear('white'); }
  /* 始まり: だれも住んでいない白い大地から、王を置く場所を選ぶ。触れると下見になり、「決定」で町が生まれ、日が進みはじめる */
  let founding = null;   // { make, seat すすめる場所, foes 敵の都, cost 歩いて行けるか, over 指している場所, pick 下見している場所 }
  function found(make, vista) {
    const first = make(), castles = first.s.villages.filter(v => v.castle), seat = castles.find(v => !v.n).cell, foes = castles.filter(v => v.n).map(v => v.cell), blank = vista?.() || Sim.barren(first);
    load(blank); founding = { make, seat, foes, rivals: castles.filter(v => v.n).map(v => ({ cell: v.cell, n: v.n, name: first.s.nations[v.n].name, color: first.s.nations[v.n].color, order: first.s.nations[v.n].order })), cost: Sim.reach(blank, foes[0] ?? seat, 0, { wade: true }).cost, over: -1, pick: -1 }; document.body.classList.add('founding'); cam.x = X(seat); cam.y = Y(seat); cam.z = Math.max(least(), .9); plotted = ''; if (who) paintMini(who); Tutor.loaded(tie); Wheel.hint(); panel();
  }
  // 触れた所にいちばん近い、城の建てられる場所。9マスと、そのまわりに村を作れる土地が要る
  function groundFor(c) {
    const T = g.s.terr, F = founding, cx = c % M, cy = (c / M) | 0; let best = -1, near = 99; if (c < 0) return -1;
    for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) {
      const x = cx + a, y = cy + b, d = Math.hypot(a, b); if (d >= near || x < 8 || y < 8 || x > M - 10 || y > M - 10) continue; const i = y * M + x; if (!(F.cost[i] < 1e9) || F.foes.some(o => Math.hypot(o % M - x, ((o / M) | 0) - y) < 45) || g.s.villages.some(o => Math.hypot(o.cell % M - x, ((o.cell / M) | 0) - y) < 22)) continue;
      let ok = true, land = 0; for (let v = -1; v < 3 && ok; v++) for (let u = -1; u < 3; u++) if (T[i + v * M + u] > 2) { ok = false; break; } if (!ok) continue; for (let v = -7; v < 9; v++) for (let u = -7; u < 9; u++) if (T[i + v * M + u] < 3) land++; if (land > 150) { best = i; near = d; }
    }
    return best;
  }
  function pick(c) {
    const F = founding, at = groundFor(c); if (at < 0) { toast(F.foes.some(o => Sim.dist(o, c) < 45) || g.s.villages.some(o => Sim.dist(o.cell, c) < 22) ? 'ほかの王の土地に近すぎます。もっと離れた所を選んでください' : 'ここには置けません。平地や丘の広がる所を選んでください'); return; }
    // 町の広がる範囲がすべて見える大きさにして、下見を出す
    F.pick = at; F.over = -1; toast(''); navigator.vibrate?.(12); const R = kingSpan(), W = cv.clientWidth, H = cv.clientHeight - 90, z = Math.max(least(), Math.min(cam.z, W / (R * 2.12), H / (R * 2.12 * KY()))); lookAt(X(at) + CELL / 2, Y(at) + CELL / 2 * KY() + 35 / z, z); Wheel.hint();
  }
  const kingSpan = () => (Sim.reachOf(g, 0, '王') + .7) * CELL;
  function settle(c = founding.pick) {
    const F = founding, at = groundFor(c); if (at < 0) return;
    const z = cam.z; wait(() => { load(Sim.founded(at, F.make)); cam.x = X(at) + CELL / 2; cam.y = Y(at) + CELL / 2 * KY(); cam.z = Math.max(z, 1.1); navigator.vibrate?.(22); if (g.s.tutor) Tutor.loaded(tie); start(); if (stage()) toast(`${mapName()}。敵の都の城をすべて落とすと征服です`, 6000); });
  }
  // 敵の都。まだ町のない敵は城だけを、画面の外の敵は向きを端に示す
  function drawRivals() {
    const z = cam.z, W = cv.clientWidth, H = cv.clientHeight, k = Math.max(1, 1.2 / z), low = W < 681 ? 92 : 100;
    for (const f of founding.rivals) {
      const x = X(f.cell) + CELL / 2, y = Y(f.cell) + CELL / 2 * KY(), px = (x - cam.x) * z + W / 2, py = (y - cam.y) * z + H / 2;
      if (px > 24 && px < W - 24 && py > 30 && py < H - low + 30) {
        if (!g.s.villages.some(v => v.cell === f.cell)) { ctx.save(); ctx.translate(x, y); drawVillage({ n: f.n, keep: 3, level: 1, castle: true, pop: 1, cap: 1, order: f.order }, f.color, z * res()); ctx.restore(); }
        crown(x, y - 58, '王', k, f.order); ctx.save(); ctx.translate(x, y + 40); ctx.scale(1 / z, 1 / z); tag(0, 0, `敵の都 ${f.name}`, f.color); ctx.restore(); continue;
      }
      const left = 46, top = 50, a = Math.atan2(py - H / 2, px - W / 2), t = Math.min((px > W / 2 ? W / 2 - left : left - W / 2) / Math.cos(a) || 1e9, (py > H / 2 ? H / 2 - low : top - H / 2) / Math.sin(a) || 1e9), ex = W / 2 + Math.cos(a) * t, ey = H / 2 + Math.sin(a) * t;
      ctx.save(); ctx.translate(cam.x + (ex - W / 2) / z, cam.y + (ey - H / 2) / z); ctx.scale(1 / z, 1 / z); ctx.save(); ctx.translate(0, -2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(25, -7); ctx.lineTo(29, 0); ctx.lineTo(25, 7); ctx.closePath(); ctx.fillStyle = f.color; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
      crown(0, 12, '王', 1.25, f.order); const w = Math.max(0, 48 - ex) + Math.min(0, W - 48 - ex); tag(w, 20, f.name, f.color); ctx.restore();
    }
  }
  function tag(x, y, t, col) { ctx.font = '700 12px "Zen Kaku Gothic New",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width + 14; ctx.fillStyle = '#fffefaf0'; ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 19, 5); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = '#26302c'; ctx.fillText(t, x, y + 10); }
  function drawSeat(now) {
    drawRivals();
    const F = founding, ink = Order.LIST[me().order].ink, mouse = F.over >= 0 && (F.pick < 0 || Sim.dist(F.over, F.pick) > 6);
    if (F.pick >= 0) {   // 下見: 城と、町の広がる範囲
      const x = X(F.pick) + CELL / 2, y = Y(F.pick) + CELL / 2 * KY(), R = kingSpan(), z = cam.z; ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, R, R * KY(), 0, 0, 7); ctx.globalAlpha = .13; ctx.fillStyle = me().color; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = 2.5 / z; ctx.strokeStyle = ink; ctx.setLineDash([10 / z, 8 / z]); ctx.lineDashOffset = -now / 60 / z; ctx.stroke(); ctx.setLineDash([]);
      ctx.translate(x, y); drawVillage({ n: 0, keep: 3, level: 3, castle: true, pop: 1, cap: 1, order: me().order }, me().color, z * res()); ctx.restore(); crown(x, y - 58, '王', Math.max(1, 1.2 / z), me().order); if (!mouse) return;
    }
    const c = mouse ? groundFor(F.over) : F.seat, k = 1 + .06 * Math.sin(now / 320); if (c < 0) return; const x = X(c) + CELL / 2, y = Y(c) + CELL / 2 * KY();
    ctx.save(); ctx.lineWidth = 2 / Math.min(1.4, cam.z); ctx.strokeStyle = ink; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.ellipse(x, y, 74 * k, 74 * k * KY(), 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = mouse ? .75 : .4; ctx.translate(x, y); drawVillage({ n: 0, keep: 3, level: 1, castle: true, pop: 1, cap: 1, order: me().order }, me().color, cam.z * res()); ctx.restore(); crown(x, y - 58, '王', Math.max(1, 1.2 / cam.z), me().order);
  }
  function load(next) { founding = null; document.body.classList.remove('founding'); g = next; for (const o of [g.s.nations[0], ...g.s.barracks, ...g.s.royals.map(r => r.base || {})]) if (o.mode === 'manual') o.mode = 'defend'; for (const r of g.s.royals) if (!r.n) delete r.with; Wheel.reset(); Look.reset(g); plotted = ''; landKey = ''; landNext = 0; sig = null; dirty = new Set(); seenAt.clear(); before.clear(); ghosts = []; flying = []; aimCam = null; tool = null; playing = false; debt = 0; chunks = new Map(); shade = bucket = null; far = layer(SIZE / OV); farLand = layer(SIZE / OV); paintTerrain(far, 0, 0, [0, 0, SIZE, SIZE], OV); span = false; $('span').setAttribute('aria-pressed', false); $('spann').textContent = 'オフ'; pied = ''; const c = Sim.home(g, 0)?.cell ?? M * M / 2; cam = { x: X(c), y: Y(c), z: Math.max(least(), 1.25) }; $('seed').textContent = `${mapName()}、地形番号 ${g.s.seed}、敵の強さ ${g.s.easy ? 'やさしい' : '普通'}`; document.querySelectorAll('[data-shape]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.shape === (g.s.shape || 0))); document.querySelectorAll('[data-relief]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.relief === (g.s.relief || 0))); document.querySelectorAll('[data-scape]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.scape === (g.s.scape || 0))); document.querySelectorAll('[data-loose]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.loose === (g.s.loose || 0))); document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-disabled', !!(g.s.scape || g.s.stage))); terrTable(); dress(); panel(); if (!g.s.tutor) Tutor.loaded(tie); }
  function begin(seed, shape = 0, relief = 0, scape = 0, loose = 1) { const easy = true, make = () => Sim.create(seed, easy, shape, relief, scape, loose); if (loose) found(make); else load(make()); }
  const landform = now => { const l = Terrain.CONTINENTS.filter(i => i !== now); return l[Math.floor(Math.random() * l.length)]; };   // タイトルの後ろの地図は大陸の形だけ
  function save() { if (g.s.tutor) { savedDay = g.s.day; return; } try { if (g.s.over) localStorage.removeItem(KEY); else if (g.s.day) localStorage.setItem(KEY, JSON.stringify(g.s)); } catch { } savedDay = g.s.day; }
  document.addEventListener('visibilitychange', () => { if (document.hidden && g) save(); });
  let last = 0, lastPanel = 0;
  function stageEnd() {
    playing = false; save(); panel(); const t = stage(), win = g.s.over === 'win', f = Stages.feats(g); let map = ''; try { map = tint(); } catch { } const { run, first, total, saved, order, cup, complete, cups } = Planet.finish(g, map);
    $('endt').textContent = win ? complete ? 'コンプリート' : cup ? `${order.name}で星を征服` : `${t.name}を征服` : `${order.name}は滅びた`; $('endp').textContent = win ? `${run.day}日で「${t.name}」を征服しました。${complete ? '7つの秩序すべてで、星を征服しました。' : cup ? `20の領地がすべて${order.name}の色に染まりました。トロフィーは7つのうち${cups}です。` : first ? `${order.name}の領地は、これで20のうち${total}です。` : ''}` : `${run.day}日で国が絶えました。王族を分けて置くと、城が落ちても国が残ります。`;
    $('endc').innerHTML = cup ? Planet.cup(order.id) : ''; $('endr').textContent = (win ? `${Planet.stars(run.marks)} 征服${f.kin ? '、王族を守った' : ''}${f.edge ? '、失うより多くの兵を倒した' : ''}\n` : '') + (saved ? '秩序の軌跡に残しました。' : '記録を保存できませんでした。'); $('again').textContent = 'このステージをもう一度'; $('again2').textContent = '惑星の地図へ'; $('end').showModal();
  }
  let growing = false;   // 敵の国を育てている間は、隠れている地図を描かない
  const seenCam = { x: 0, y: 0, z: 0, t: 0 };
  function frame(now) {
    if (growing) { last = now; return requestAnimationFrame(frame); } const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (Wheel.busy) { Far.touch(); Far.settle(g, true); }   // 命令を選んでいる間は止まる。閉じたら、裏の計算は今の記録からやり直す
    if (playing && !Wheel.busy) {
      debt += dt * rate; const t = performance.now(); if (Far.ready(g)) { debt = Math.min(debt, 6); debt -= Far.take(g, Math.floor(debt), dt, remember); if (debt > 2) debt = 2; } else while (debt >= 1 && performance.now() - t < 10) { remember(); Stages.step(Sim, g); debt--; if (g.s.over) break; } if (debt > 2) debt = 2;
      if (g.s.day - savedDay >= 100 || savedDay > g.s.day) save();
      if (g.s.over && stage()) stageEnd(); else if (g.s.over) { playing = false; save(); $('endr').textContent = ''; $('again2').textContent = 'ステージを選ぶ'; $('again').textContent = '同じ地形でもう一度'; $('endt').textContent = g.s.over === 'win' ? '三国を取った' : `${g.s.nations[0].name}は滅びた`; $('endp').textContent = g.s.over === 'win' ? `${g.s.day}日で統一しました。` : `${g.s.day}日で国が絶えました。王族を分けて置くと、城が落ちても国が残ります。`; $('end').showModal(); }
    }
    if (now - lastPanel > 200) { lastPanel = now; panel(); }
        // 止まっていて、地図も動いていないときは、1秒に12回だけ描き直す
    const still = !playing && !aimCam && !held && !founding && !Wheel.at && !Wheel.lift && !Wheel.aim && !Tutor.on && !Look.busy && cam.x === seenCam.x && cam.y === seenCam.y && cam.z === seenCam.z; if (!still || now - seenCam.t > 80) { if (!still) pace_(dt * 1000); Object.assign(seenCam, cam, { t: now }); draw(now); }
    Wheel.tick(dt); if ($('title').hidden) Tutor.tick(now); requestAnimationFrame(frame);
  }
  const wait = f => { $('wait').hidden = false; setTimeout(async () => { try { await f(); } finally { $('wait').hidden = true; } }, 60); };   // 数秒かかるので先に知らせる
  const boot = data => wait(async () => { await wear('white'); start0(data); });
  wearSkin(kept(SKIN) === '1' ? 1 : 0); charts(kept(SHOW) !== '0');
  function start0(data) {
    if (data?.s?.ver === 6) { load(Sim.restore(data.s)); cam = data.cam; if ((data.tilt || 1) !== KY()) cam.y *= KY() / (data.tilt || 1); rate = data.rate; if (g.s.tutor && !g.s.villages.length) front(true); else { front(false); if (g.s.tutor) Tutor.loaded(tie); } }
    else {
      const ask = /^#(\d+)-(\d+)(?:-(\d+))?(?:-([0-2]))?(?:-([01]))?$/.exec(location.hash), any = l => Math.floor(Math.random() * l.length); ask ? begin(+ask[1], +ask[2], +(ask[3] || 0), +(ask[4] || 0), +(ask[5] ?? 1)) : begin(fresh(), landform(), any(Terrain.RELIEFS)); let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { }
      if (kept?.ver === 6) { $('resume').hidden = false; $('resume').onclick = () => { $('intro').close(); front(false); wait(() => load(Sim.restore(kept))); }; }
      if (ask) { front(false); $('intro').showModal(); } else front(true);   // 番号つきで開いたときは、その地図で始める
    }
    requestAnimationFrame(frame);
  }
  const hot = window.claude?.hot; hot?.snapshot?.(() => g ? { s: g.s, cam, rate, tilt: KY() } : {});
  window.__game = { town: (c, v, col) => { const o = ctx; ctx = c; try { town(v, col, .95); } finally { ctx = o; } }, get g() { return g; }, get cam() { return cam; }, pos: u => pos(u), get flying() { return flying.length; }, panel, start, halt, X, Y };
  hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
