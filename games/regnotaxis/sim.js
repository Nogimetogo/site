// ゲームの規則。画面には触れない。1 step = 1日。
const Sim = (() => {
  const T = typeof module !== 'undefined' ? require('./terrain.js') : Terrain, Od = typeof module !== 'undefined' ? require('./order.js') : Order;   // Od: 7つの秩序(order.js)
  const M = T.M;
  //            平地 丘   森   山   崖  湿地  浅瀬 川
  const SPEED = [1, .8, .6, .4, 0, .5, .4, 0, 0];
  const TIRE = [1, 1.2, 1.3, 3, 0, 2.5, 1.5, 0];
  // 難所: 道路と橋の外を通る兵士が1日に失う人数の割合と士気
  const WEAR = [0, .0002, .0005, .004, 0, .0025, .0015, 0, 0], GLOOM = [0, .05, .2, .9, 0, .7, .4, 0, 0];
  // 景観: 砂漠と雪原は、自国の領地の外を歩く兵士にこたえる。tire は疲れの倍率、wear と gloom は道路の外で1日に減る人数の割合と士気、pace は道路の外を歩く速さの倍率。どの国にも同じ
  const SCAPES = ['標準', '砂の王国', '北方の森'], CLIME = [{ tire: 1, wear: 0, gloom: 0, pace: 1 }, { tire: 2, wear: .0008, gloom: .25, pace: 1 }, { tire: 1, wear: 0, gloom: 0, pace: .7 }];
  const GUARD = [1, 1.2, 1.3, 1.5, 1, .8, .6, 1, 1];
  const FERTILE = [12, 6, 4, 1, 0, 2, 3, 0, 0];
  const RULE = {
    pace: .75, wind: 60, faint: .03, goldMax: 1000000, domain: { 王: 24, 王族: 16, 王子: 16, 兵舎: 3 }, brim: .7, along: 4, forge: .0008, inflate: .001, villageCost: 15, bridgeCost: 80, barrackCost: 150, moveCost: 75, peace: 20, glory: 15, fete: 12, feteDays: 180, feteFee: .2, fair: 8, fairFar: 8, fairGap: 10, fairCost: 300, win: 3, winSeat: 10, near: 12, levelTax: .1, peaceUp: .05, peaceDown: .2, barrackDays: 60, barracks: 10, share: 50, court: 8, bounty: 30, fort: 1.5, tough: 1, stand: 35, income: .024, upkeep: .016, plowShare: .3, plowMax: 720, roam: 30, roamFar: 90, group: 50, scout: 10, teams: 4, debt: 600, unpaid: .014, broke: -300, grief: 30, calm: .986, gloom: 20, ruin: 60, clearShare: .3,
    hit: .022, narrow: 70, front: 800, royalRange: 13, bridgeDays: 40,
    cap: [0, 70, 110, 160, 210, 270, 330, 400, 480, 560, 660, 770, 890], tempo: .12, buildDays: [0, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160], seat: { 王: 12000, 王族: 4000, 王子: 3000 }, troopCost: 300, joinCost: 100, shiftCost: 200, found: 200, foundFar: 20, birth: 5000, captive: 3000, cheer: 5, born: .0095, crowd: 2000, ripe: .9, wide: 3, plow: 3, slow: .2, office: 16000, officeMax: .35,   // 村の段階ごとの上限人口、建設日数、人口がいっぱいとみなす割合(ここから発展と土地開発ができる)、建設中の人口の増え方、4マスになる段階、1回に開拓するマス数
  };
  // 城壁: 王族のいる村や城を、まわりの区画ごと囲む。reach は村の区画から外へのマス数、hp は王族の力1あたりの強さ
  const WALL = { reach: 4, hp: 130, days: 60, guard: 1.7 };
  // 町の城壁: 自動の土地開発の範囲を囲む。範囲の中の村の part 以上が level に届くと、柵、石垣、櫓付き石垣の順にできる。櫓は gap マスおき
  const TOWN = { part: .8, level: [0, 4, 8, 12], gap: 6, every: 10 };
  // 柵の3段階。hp は丈夫さ、guard は後ろの兵が受ける損害を割る数、days は50人の部隊で1マスにかかる日数
  const FENCE = [null, { name: '柵', hp: 100, cost: 60, days: 6, guard: 1 }, { name: '石垣', hp: 300, cost: 120, days: 13, guard: 1.25 }, { name: '櫓付き石垣', hp: 550, cost: 240, days: 20, guard: 1.4 }];
  const TOWER = { every: 4, range: 4, base: 3, part: .01, most: 4, fear: 1.2 };                    // 櫓の弓矢: 何日ごと、射程、1回の損害、士気の低下
  const CLEAR = { [T.FOREST]: { cost: 60, days: 30 }, [T.MARSH]: { cost: 120, days: 60 } };       // 開拓
  // 武器の4段階。know は開発に要る知識の合計、cost は1つの値段、bonus は全員に行き渡ったときに増える強さ
  const ARMS = [{ name: '竹槍', know: 800, cost: .3, bonus: .1 }, { name: '鉄の槍', know: 12000, cost: .6, bonus: .3 }, { name: '弓と鎧', know: 45000, cost: 1, bonus: .5 }, { name: '鉄砲', know: 110000, cost: 1.6, bonus: .8 }];
  // 負傷兵: 倒れた兵の一部は、自国の村や兵舎で休むと部隊に戻る。heal と calm は村の段階ごとの1日の回復(人数の割合、士気の戻りやすさ)
  const CARE = { share: .4, march: .5, heal: [0, .02, .023, .026, .03, .034, .039, .044, .049, .055, .06, .066, .072], calm: [1, 1.2, 1.35, 1.5, 1.7, 1.9, 2.1, 2.3, 2.55, 2.8, 3, 3.25, 3.5] };
  const PAVE = { days: [0, 60, 90, 120, 180], need: [1, 2, 4, 6, 9], every: 10 };      // 道路の段階ごとの工事日数、その段階に要る村の段階、工事を進める間隔
  const ROAD = [1, 1.2, 1.45, 1.75, 2.1, 2.5];           // 道なし、けもの道、土の道、砂利道、石畳、立派な石畳の速さ
  const STAGE = ['', '小さな村', '村', '大きな村', '宿場町', '小さな町', '町', '大きな町', '小さな都市', '都市', '大きな都市', '大都市', '巨大都市'], PAVED = ['', 'けもの道', '土の道', '砂利道', '石畳', '立派な石畳'];
  const NATIONS = [
    { name: '紅の国', color: '#c23b2e' }, { name: '蒼の国', color: '#2f62b5' },
    { name: '琥珀の国', color: '#d39a1c' }, { name: '紫の国', color: '#7d4aa3' }];
  const ROYALS = [['王', 1.5], ['王子', 1], ['王族', 1]];
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const X = c => c % M, Y = c => (c / M) | 0;
  const dist = (a, b) => Math.max(Math.abs(X(a) - X(b)), Math.abs(Y(a) - Y(b)));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), far = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b));   // far はまっすぐ測った距離

  // プレイヤーが選んだ場所に都を置いて、f の中の create を行う(ステージの表に書いた都の場所より優先する)
  let idFrom = 1; const numbered = (k, f) => { idFrom = k; try { return f(); } finally { idFrom = 1; } };   // ステージ: 先に育てた敵国と番号が重ならないように、k から付ける
  let homeAt = -1; const founded = (cell, f) => { homeAt = cell; try { return f(); } finally { homeAt = -1; } };
  // まだだれも住んでいない、同じ地形の大地
  const barren = g => { const s = JSON.parse(JSON.stringify(g.s)); Object.assign(s, { villages: [], units: [], walls: [], royals: [], links: [], roads: {}, barracks: [], land: s.land.map(() => 0) }); return restore(s); };
  function create(seed, easy = false, shape = 0, relief = 0, scape = 0, loose = 0, tweak = null, own = -1) {
    const map = T.generate(seed, shape, relief); tweak?.(map); if (homeAt >= 0) map.castles[0] = homeAt;   // tweak: ステージが都の場所を決める
    const s = {
      seed, shape, relief, scape, loose, easy, day: 0, rnd: seed * 7919 + 1, next: idFrom, over: null, log: [],
      ver: 6, lanes: 1, barracks: [], roads: {}, terr: map.T.slice(), bridge: {}, fence: {}, ruins: {}, links: [], walls: [], land: new Array(M * M).fill(0), 
      nations: NATIONS.map((n, i) => ({ id: i, ...n, gold: 260, tax: 12, draft: 8, alive: true, auto: i > 0, mode: 'defend', form: 'ring', lean: 30, tech: 0, know: 0, stock: [0, 0, 0, 0], rally: 0, till: 120, income: 0, spend: 0, lost: 0, bridgeAt: 0 })),
      villages: [], units: [], royals: [], fine: 1,
    };
    Od.dress(s, own); const g = { s, map, H: map.H }; pave(g); cliffs(g, map.castles);
    map.castles.forEach((c, i) => {
      const v = addVillage(g, i, c, 170, 3); v.castle = true; if (loose && c === gridLot(c)) v.sq = 1; s.nations[i].rally = c;
      s.units.push(army(g, i, c, 40));
      ROYALS.forEach(([role, power]) => s.royals.push({ id: s.next++, n: i, role, power, at: 'village', ref: v.id, alive: true })); Od.adopt(g, v);
    });
    claim(g);
    for (const n of s.nations) for (let k = 0; k < 3; k++) {
      const c = site(g, home(g, n.id)); if (c) connect(g, home(g, n.id), addVillage(g, n.id, c.cell, 45), path(g, home(g, n.id).cell, c.cell, n.id));
    }
    claim(g);
    s.nations.forEach(n => { if (n.id) placeAiRoyals(g, n); });
    stepWalls(g); stepKeeps(g); link(g); clearFog(g); trio(g); return g;
  }
  // 霧: 国ごとに、見た土地を記録する。村・兵舎・歩く人のまわりが晴れ、一度晴れた所は晴れたまま
  const SIGHT = { castle: 15, village: 10, unit: 6 };
  const known = (g, n, c) => !n || !!(g.s.fog[c] & 1 << n);   // プレイヤーは、ほかの王の秩序も含めて地図の全部が見える。敵国はこれまでどおり、見た土地しか知らない
  function light(g, n, cell, r) {
    const f = g.s.fog, x0 = X(cell), y0 = Y(cell), bit = 1 << n, rr = r * r + r;
    for (let y = Math.max(0, y0 - r); y <= Math.min(M - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(M - 1, x0 + r); x++) { const c = y * M + x; if (!(f[c] & bit) && (x - x0) ** 2 + (y - y0) ** 2 <= rr) { f[c] |= bit; if (!n) g.fogs = (g.fogs || 0) + 1; } }
  }
  function clearFog(g) {
    const s = g.s; s.fog ||= new Array(M * M).fill(0);
    for (const v of s.villages) { const r = v.castle ? SIGHT.castle : SIGHT.village + (v.level >> 2), k = v.n * 100 + r; if (v.lit !== k) { v.lit = k; light(g, v.n, v.cell, r); } }
    for (const b of s.barracks) if (!b.build && !b.lit) { b.lit = 1; light(g, b.n, b.cell, SIGHT.village); }
    for (const u of s.units) if (u.lit !== u.cell) { u.lit = u.cell; light(g, u.n, u.cell, SIGHT.unit); }
  }
  // 道路が3段階だったころの記録: 土は土の道、石畳は石畳、アスファルトは立派な石畳として続ける
  function lanes(g) {
    const s = g.s, to = [0, 2, 4, 5]; s.lanes = 1; for (const o of Object.values(s.roads)) { o.lv = to[o.lv]; if (o.build) o.build = Math.min(o.build, PAVE.days[o.lv] || 0); }
    for (const e of g.segs) s.roads[e.key] ||= { lv: 2, build: 0 }; pave(g);
  }
  // 滅びた国の柵、石垣、櫓は、国といっしょに崩れる
  const relics = s => { for (const k of ['fence', 'ruins', 'gaps']) for (const c in s[k] || {}) if (!s.nations[s[k][c].n].alive) delete s[k][c]; };
  function restore(s) { relics(s); const map = T.generate(s.seed, s.shape || 0, s.relief || 0), g = { s, map, H: map.H }; g.fenced = Object.keys(s.fence).length > 0; pave(g); cliffs(g, s.villages.filter(v => v.castle).map(v => v.cell)); for (const v of s.villages) v.look ??= lookFor(s, v); if (!s.ruins) { s.ruins = {}; for (const c in s.gaps || {}) if (!s.fence[c]) s.ruins[c] = { n: s.gaps[c].n, lv: s.gaps[c].lv }; } if (!s.lanes) lanes(g); if (!s.fog) clearFog(g); if (!s.fine) { s.fine = 1; for (const o of [...s.nations, ...s.barracks]) if (o.share !== undefined) o.share *= 10; } if (!s.trio) { for (const k of ['royals', 'log', 'walls']) if (s[k]) s[k] = JSON.parse(JSON.stringify(s[k]).replaceAll('世継ぎ', '王子')); trio(g); } Od.restore(g); return g; }

  const random = g => { const s = g.s; s.rnd = (Math.imul(s.rnd, 1664525) + 1013904223) >>> 0; return s.rnd / 4294967296; };
  const say = (g, n, text, cell) => { g.s.log.push({ day: g.s.day, n, text, cell }); if (g.s.log.length > 60) g.s.log.shift(); };
  const village = (g, id) => g.s.villages.find(v => v.id === id);
  const unit = (g, id) => g.s.units.find(u => u.id === id);
  const home = (g, n) => g.s.villages.find(v => v.n === n && v.castle);
  const villageAt = (g, c) => g.at[c] >= 0 ? g.s.villages[g.at[c]] : undefined;
  const royalsAt = (g, at, ref) => g.s.royals.filter(r => r.alive && r.at === at && r.ref === ref);
  const royalCell = (g, r) => r.at === 'village' ? village(g, r.ref)?.cell : unit(g, r.ref)?.cell;

  /* ---------- 地形と経路 ---------- */
  const terrain = (g, c) => g.s.terr[c];
  const speed = (g, c) => g.spd[c], clime = g => CLIME[g.s.scape || 0];
  // 村は3マスごとの区画に建つ。区画は2×2で、残りの1マスが道路になる
  const LOT = [0, 1, M, M + 1], gridLot = c => ((Y(c) / 3) | 0) * 3 * M + ((X(c) / 3) | 0) * 3, nearGrid = (g, c) => g.s.villages.some(v => v.sq > 1 && v.level >= ORDER.level[3] && dist(v.cell, c) < 6), lotOf = (c, g) => g?.s.loose && !nearGrid(g, c) ? c : gridLot(c);
  // 街路の整い方: 村は自由な場所に生まれ、道は曲がっている。育つほど道がまっすぐになり、最後は区画ごと碁盤の目に組み直す(v.sq が2。1は、城や城壁に合わせて位置だけそろえた村)。0 曲がった道、1 ゆるい道、2 まっすぐな街路、3 碁盤の目
  const ORDER = { level: [0, 3, 5, 7], every: 10, moves: 14 }, squared = (g, v) => !g.s.loose || v.sq > 1, orderOf = (g, v) => squared(g, v) ? 3 : Math.max(Od.LIST[v.order ?? 0].way, v.level >= ORDER.level[2] ? 2 : v.level >= ORDER.level[1] ? 1 : 0);   // まっすぐな道を好む秩序は、始めからまっすぐに引く
  const big = v => v.level >= RULE.wide || v.keep > 0;   // 4マスの村か城
  // 城: 王のいる所は9マス、王族と王子のいる所は4マス。keep はできている城の1辺のマス数(なければ0)
  const YARD = [0, 1, 2, M, M + 1, M + 2, 2 * M, 2 * M + 1, 2 * M + 2];
  const cells = v => v.keep === 3 ? YARD.map(d => v.cell + d) : big(v) ? LOT.map(d => v.cell + d) : [v.cell];
  const bastion = v => v.castle ? 1 : v.keep ? .5 * (1 - (v.wear || 0) / 100) : 0;   // 守りの固さ: 都の城は1、王族の城は半分。風化すると弱くなる
  // 急斜面: 左右か上下を急斜面にはさまれた1マスのすきまもふさぐ。城どうしを結ぶ道と、すでに使われているマスは残す
  function cliffs(g, homes) {
    const t = g.s.terr, steep = c => t[c] === T.CLIFF, keep = new Set([...homes, ...g.s.units.map(u => u.cell), ...Object.keys(g.s.fence).map(Number)]); g.rim = rims(t); if (g.s.sealed) return; g.s.sealed = true;
    if (homes.length) { const p = reach(g, homes[0], 0, { wade: true }); for (const h of homes.slice(1)) for (let c = h; c >= 0 && c !== homes[0]; c = p.prev[c]) keep.add(c); }
    for (let pass = 0; pass < 2; pass++) for (let c = M; c < M * M - M; c++) if (g.spd[c] && !steep(c) && !keep.has(c) && !g.s.bridge[c] && !g.road[c] && g.at[c] < 0 && !g.bar.has(c) && X(c) > 0 && X(c) < M - 1 && (steep(c - 1) && steep(c + 1) || steep(c - M) && steep(c + M))) t[c] = T.CLIFF;
    g.rim = rims(t); pave(g);
  }
  // 急斜面のとなり: 通れるが、ほかに道があれば避ける
  const rims = t => { const o = new Uint8Array(M * M); for (let c = M; c < M * M - M; c++) if (t[c] !== T.CLIFF && [-1, 1, -M, M].some(d => t[c + d] === T.CLIFF)) o[c] = 1; return o; };
  // 斜めに動くとき、急斜面の角や川の角をすり抜けない
  const corner = (g, a, b) => g.s.terr[a] === T.CLIFF || g.s.terr[b] === T.CLIFF || !g.spd[a] && !g.spd[b];
  function pave(g) {                                   // 村、道路、橋から、各マスの速さを決める
    const s = g.s, road = g.road = new Uint8Array(M * M); g.at = new Int32Array(M * M).fill(-1);
    s.villages.forEach((v, i) => { for (const c of cells(v)) g.at[c] = i; });
    g.bar = new Map(); for (const b of s.barracks) for (const d of LOT) g.bar.set(b.cell + d, b);
    for (const b of s.barracks) if ((b.lv || 1) > 1) for (const c of campCells(g, b)) if (!g.bar.has(c)) g.bar.set(c, b);   // 駐屯地の街並み
    g.resv = new Set(); for (const b of s.barracks) if (b.move) for (const d of LOT) g.resv.add(b.move.cell + d);   // 兵舎の移り先
    // 道路の区間: となり合う村の間の1マス幅と、離れた集落へ続く道。段階は区間ごとに s.roads に持つ
    const lot = new Map(s.villages.filter(v => squared(g, v)).map(v => [v.cell, v])), byId = new Map(s.villages.map(v => [v.id, v])); g.segs = [];
    const seg = (a, b, list, tidy = 3) => {
      const key = a.id < b.id ? a.id + '-' + b.id : b.id + '-' + a.id, o = s.roads[key], use = list.filter(c => SPEED[s.terr[c]] && g.at[c] < 0);
      if (!use.length) return; g.segs.push({ key, a, b, cells: use }); for (const c of use) { road[c] = Math.max(road[c], o ? o.lv : 1); if (tidy > g.tidy[c]) g.tidy[c] = tidy; }
    };
    g.tidy = new Uint8Array(M * M); g.bend = new Float32Array(M * M * 2);   // 道のマスの整い具合と、マスの中心からのずれ(マス単位)
    for (const v of s.villages) if (squared(g, v)) {
      const c = v.cell, x = X(c), e = lot.get(c + 3), d = lot.get(c + 3 * M), at = (a, b) => x + a < 0 || x + a >= M || Y(c) + b < 0 || Y(c) + b >= M ? -1 : c + a + b * M, ok = l => l.filter(c => c >= 0);
      if (e) seg(v, e, ok([-1, 0, 1, 2].map(k => at(2, k)))); if (d) seg(v, d, ok([-1, 0, 1, 2].map(k => at(k, 2))));
      const p = lot.get(c + 3 * M + 3), q = lot.get(c + 3 * M - 3), w = lot.get(c - 3);
      if (p && !e && !d) seg(v, p, ok([at(2, 2)])); if (q && !w && !d) seg(v, q, ok([at(-1, 2)]));
      if (s.loose && v.level >= ORDER.level[2]) seg(v, v, ok([-1, 0, 1, 2, 2, 2, 2, 1, 0, -1, -1, -1].map((a, i) => at(a, [-1, -1, -1, -1, 0, 1, 2, 2, 2, 2, 1, 0][i]))));   // 育った町は、四方を街路で囲む
    }
    for (const l of s.links) { const a = byId.get(l.a), b = byId.get(l.b); if (a && b) { seg(a, b, l.cells, l.o || 0); smooth(g, a, b, l); } else for (const c of l.cells) if (g.at[c] < 0) road[c] = Math.max(road[c], 1); }
    g.king = new Set(); for (const l of s.ways?.length ? Od.royals(g) : []) for (const [x, y] of l.p) g.king.add((y / 16 | 0) * M + (x / 16 | 0));   // 王たちの道の上には、村を作らない
    for (const w of s.ways || []) {                    // 「道を作る」で通した道。急斜面の上にも通る
      const key = 'w' + w.id, by = c => s.villages.filter(v => dist(v.cell, c) <= 4).sort((p, q) => dist(p.cell, c) - dist(q.cell, c))[0], l = w.cells.filter(c => g.at[c] < 0); if (!l.length) continue;
      const lv = Math.max(w.royal ? 5 : 2, s.roads[key]?.lv || 0); for (const c of l) { road[c] = Math.max(road[c], lv); if (!g.tidy[c]) g.tidy[c] = 1; } smooth(g, { cell: w.cells[0] }, { cell: w.cells.at(-1) }, { o: 1, cells: w.cells });
      const a = w.done && by(w.from), b = a && by(w.to); if (b && a.n === b.n) g.segs.push({ key, a, b, cells: l });
    }
    const spd = g.spd = new Float64Array(M * M), terr = s.terr, at = g.at; for (let c = 0; c < M * M; c++) spd[c] = at[c] >= 0 ? 1.2 : road[c] ? Math.max(.6, SPEED[terr[c]]) * ROAD[road[c]] : SPEED[terr[c]];
    for (const k of Object.keys(s.bridge)) spd[k] = ROAD[Math.max(1, road[k])];
    g.version = (g.version || 0) + 1; g.trod = null; ring(g);
  }
  // 道のマスの中心を、前後のマスとならして、曲線や斜めのまっすぐな道にする。整うほど長くならす
  const blur = [1, 2, 6], sway = c => { const h = Math.sin(c * 12.9898 + 4.1) * 43758.5453; return h - Math.floor(h) - .5; };
  function smooth(g, a, b, l) {
    const o = l.o || 0; if (o > 2) return; const mid = v => [X(v.cell) + (big(v) ? .5 : 0), Y(v.cell) + (big(v) ? .5 : 0)], p = [mid(a), ...l.cells.filter(c => g.at[c] < 0).map(c => [X(c), Y(c), c]), mid(b)], n = p.length;
    for (let i = 1; i < n - 1; i++) {
      const c = p[i][2]; if (g.tidy[c] !== o || g.bend[c * 2] || g.bend[c * 2 + 1]) continue; const k = Math.min(blur[o], i, n - 1 - i); let x = 0, y = 0; for (let j = i - k; j <= i + k; j++) { x += p[j][0]; y += p[j][1]; }
      const q = [.3, .12, 0][o], lim = v => clamp(v, -.7, .7); g.bend[c * 2] = lim(x / (2 * k + 1) - X(c) + sway(c) * q) || .001; g.bend[c * 2 + 1] = lim(y / (2 * k + 1) - Y(c) + sway(c + 7777) * q);
    }
  }
  /* 城壁 */
  function ring(g) {                                   // 壁のあるマス(wall)と、壁の内側(yard)
    const s = g.s, own = new Map(s.villages.map(v => [v.id, v.n])); g.wall = new Array(M * M).fill(null); g.yard = new Array(M * M).fill(null); g.towers = [];
    for (const w of [...s.walls].sort((a, b) => (a.R || 0) - (b.R || 0))) {   // 城の城壁が先、町の城壁は内側から
      const x = X(w.cell), y = Y(w.cell), R = w.R || WALL.reach;
      for (let b = -R; b <= R + 1; b++) for (let a = -R; a <= R + 1; a++) {
        const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= M || v >= M) continue; const c = v * M + u, o = g.at[c]; if (Od.round(w.o) && !inWall(w, c)) continue;
        if (o >= 0 && s.villages[o].n !== w.n) continue;                     // 中の村を敵に取られたら、そこは守れない
        const alien = w.R && s.land[c] && own.get(s.land[c]) !== w.n; if (!alien) g.yard[c] ||= w; if (!onRim(w.o, R, a, b)) continue;
        if (alien && w.out?.includes(c)) continue;                             // 築いたときに他国の領地だった所には作らない。あとから近くに村ができても、建っている壁は残る
        if (g.spd[c] && o < 0 && !g.bar.has(c) && (!g.wall[c] || wallMax(g.wall[c]) < wallMax(w))) g.wall[c] = w;
      }
    }
    for (const w of s.walls) if (w.lv === 3) { const R = w.R, x = X(w.cell), y = Y(w.cell); for (let b = -R; b <= R + 1; b++) for (let a = -R; a <= R + 1; a++) { if (!onRim(w.o, R, a, b)) continue; const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= M || v >= M) continue; const c = v * M + u; if (g.wall[c] === w && towered(w, c)) g.towers.push(c); } }
    g.towers = [...new Set(g.towers)];
  }
  // 城の城壁は強さ×できあがり。町の城壁は、前の段階から次の段階へ少しずつ丈夫になる
  const wallMax = w => w.lv ? (w.k || 1) * wallBase(w) : wallBase(w);
  const wallBase = w => w.lv ? (FENCE[w.lv - 1]?.hp || 0) + (FENCE[w.lv].hp - (FENCE[w.lv - 1]?.hp || 0)) * w.build / 100 : w.hp * w.build / 100;
  const wallHp = (w, c) => wallMax(w) - (w.hurt[c] || 0);
  const wallAt = (g, c) => { const w = g.wall[c]; return w && wallHp(w, c) > 0 ? w : null; };
  const inWall = (w, c) => { const R = w.R || WALL.reach, a = X(c) - X(w.cell), b = Y(c) - Y(w.cell); return a >= -R && b >= -R && a <= R + 1 && b <= R + 1 && (!Od.round(w.o) || !!Od.fort(w.o, R).full[(b + R) * (2 * R + 2) + a + R]); };
  const onRim = (o, R, a, b) => a >= -R && b >= -R && a <= R + 1 && b <= R + 1 && (Od.round(o) ? !!Od.fort(o, R).rim[(b + R) * (2 * R + 2) + a + R] : a === -R || b === -R || a === R + 1 || b === R + 1), wallForm = (g, n) => g.s.loose ? g.s.nations[n].order : undefined;   // 城壁の形は秩序で決まる(order.js の fort)
  const shield = w => w.lv ? 1 + ((FENCE[w.lv - 1]?.guard || 1) - 1) * (1 - w.build / 100) + (FENCE[w.lv].guard - 1) * w.build / 100 : 1 + (WALL.guard - 1) * w.build / 100;
  const towered = (w, c) => { if (Od.round(w.o)) return !!Od.fort(w.o, w.R).tower[(Y(c) - Y(w.cell) + w.R) * (2 * w.R + 2) + X(c) - X(w.cell) + w.R]; const a = X(c) - X(w.cell) + w.R, b = Y(c) - Y(w.cell) + w.R, e = 2 * w.R + 1; return (a === 0 || a === e) && (b === 0 || b === e) || (a === 0 || a === e ? b : a) % TOWN.gap === 2; };   // 角と、等間隔の櫓
  // 町の城壁の中心ごとに、範囲の村のうち次の段階に届いた割合を調べる
  function townWalls(g, n) {
    const l = new Map(), mine = g.s.villages.filter(v => v.n === n);
    for (const d of domains(g, n)) {
      const R = Math.floor(d.r / 3) * 3 + 1, id = d.cell + '-' + R; if (l.has(id)) continue; const v = mine.filter(v => within([d], v.cell)), w = g.s.walls.find(w => w.id === id && w.n === n), lv = w ? w.lv : 0;
      const next = !w ? 1 : w.build >= 100 && lv < 3 ? lv + 1 : 0, up = next ? v.filter(v => v.level >= Math.round(topOf(v, g) * TOWN.level[next] / 12)).length : 0;
      l.set(id, { id, cell: d.cell, r: d.r, R, name: d.name, wall: w, lv, next, total: v.length, up, ok: !!next && v.length > 0 && up >= v.length * TOWN.part });
    }
    return [...l.values()];
  }
  function stepWalls(g) {
    const s = g.s, want = new Map(); let changed = false;
    for (const r of s.royals) if (r.alive && r.at === 'village') { const v = village(g, r.ref); if (v && v.n === r.n) want.set(v.id, [v, (want.get(v.id)?.[1] || 0) + r.power]); }
    for (const [id, [v, p]] of want) {
      let w = s.walls.find(w => w.id === id); if (!w && s.loose) { regrid(g, v, 1); clearLine(g, v.n, v.cell, WALL.reach); }   // 王族の城は碁盤の目の区画に建て、城壁の線の上の村は内か外へ移す
      if (w && w.n !== v.n) { s.walls.splice(s.walls.indexOf(w), 1); w = null; }
      if (!w) { s.walls.push(w = { id, n: v.n, o: wallForm(g, v.n), cell: v.cell, hp: 0, build: s.day ? 1 : 100, hurt: {} }); changed = true; }
      const top = WALL.hp * p * Od.power(g, v.n, 'wall'); if (w.hp !== top) { w.hp = top; changed = true; }
      w.build = Math.min(100, w.build + 100 / WALL.days);
    }
    changed = stepTown(g) || changed;
    for (const w of [...s.walls]) if (!w.lv) {
      const v = village(g, w.id);
      if (!v || v.n !== w.n || !want.has(w.id) && !v.keep && (w.build -= 100 / WALL.days) <= 0 || !s.day && !want.has(w.id)) { s.walls.splice(s.walls.indexOf(w), 1); changed = true; continue; }   // 城の城壁は、王族が去っても城があるかぎり残る
      mend(g, w);
    }
    if (changed) ring(g);
  }
  function mend(g, w) {                                // 敵がいなくなると、破られた所が直っていく
    const hurt = Object.keys(w.hurt), R = (w.R || WALL.reach) + 5;
    if (hurt.length && !g.s.units.some(u => u.kind === 'army' && u.n !== w.n && dist(u.cell, w.cell) < R)) for (const c of hurt) if ((w.hurt[c] -= 3) <= 0) delete w.hurt[c];
  }
  // 町の城壁を築くとき、線の上で他国の領地になっているマス
  function abroad(g, n, o) {
    const s = g.s, own = new Map(s.villages.map(v => [v.id, v.n])), l = [], e = o.R + 1;
    for (let b = -o.R; b <= e; b++) for (let a = -o.R; a <= e; a++) { if (!onRim(wallForm(g, n), o.R, a, b)) continue; const u = X(o.cell) + a, v = Y(o.cell) + b, c = v * M + u; if (u >= 0 && v >= 0 && u < M && v < M && s.land[c] && own.get(s.land[c]) !== n) l.push(c); }
    return l;
  }
  function clearLine(g, n, cell, R) { for (const v of [...g.s.villages]) if (v.n === n && !v.sq && onLine({ cell, r: 0, o: wallForm(g, n) }, v.cell, R)) regrid(g, v, 1); }
  function stepTown(g) {
    const s = g.s; let changed = false;
    if (s.day % TOWN.every === 0) for (const n of s.nations) if (n.alive) {
      const l = townWalls(g, n.id), ids = new Set(l.map(o => o.id));
      for (const o of l) if (o.ok) { const w = o.wall; if (s.loose && !w) clearLine(g, n.id, o.cell, o.R); if (w) { w.lv = o.next; w.build = 1; } else s.walls.push({ id: o.id, n: n.id, o: wallForm(g, n.id), cell: o.cell, R: o.R, lv: 1, build: 1, k: Od.power(g, n.id, 'wall'), hurt: {}, out: abroad(g, n.id, o) }); changed = true; }
      for (const w of s.walls) if (w.lv && w.n === n.id) w.gone = !ids.has(w.id);
    }
    for (const w of [...s.walls]) if (w.lv) {
      w.k = Od.power(g, w.n, 'wall');
      const drop = () => { s.walls.splice(s.walls.indexOf(w), 1); changed = true; };
      if (!s.nations[w.n].alive) { drop(); continue; }
      if (w.gone && (w.R > RULE.domain.兵舎 + 1 ? villageAt(g, w.cell)?.n === w.n : s.villages.some(v => v.n === w.n && inWall(w, v.cell)))) { mend(g, w); continue; }   // 町の柵や石垣は、中心の人や兵舎がいなくなっても残る
      if (w.gone) { if ((w.build -= 100 / WALL.days) <= 0) { if (w.lv === 1) { drop(); continue; } w.lv--; w.build = 100; changed = true; } }   // 中心の城が落とされたり、中に自国の村がなくなると、少しずつ崩れる
      else if (w.build < 100 && (w.build = Math.min(100, w.build + 100 / WALL.days)) >= 100) { changed = true; say(g, w.n, `${s.nations[w.n].name}の町を囲む${FENCE[w.lv].name}ができた`, w.cell); }
      mend(g, w);
    }
    return changed;
  }
  // 王の城は必ず9マス。まわりの川や急斜面はならして平地にし、柵や橋は取り払う
  function level(g, v) {
    const s = g.s; for (const d of YARD) { const c = v.cell + d; if (s.fence[c]) delete s.fence[c]; if (SPEED[s.terr[c]] && !s.bridge[c]) continue; delete s.bridge[c]; s.terr[c] = T.PLAIN; (g.fresh ||= []).push(c); }
    if (g.rim) g.rim = rims(s.terr);
  }
  const keepFor = (g, v, king) => king ? 3 : Math.max(2, v.keep || 0);
  // 王、王族、王子のいる村に城を建てる。王の城ができると、そこが都になる。みんなが去っても城は残り、敵に攻め落とされるとふつうの町に戻る
  // 王たちが去っても、城も城壁も町もそのまま残る。前の版の記録で風化していた城は、少しずつ直る (v.wear)
  function stepKeeps(g) {
    const s = g.s, now = !s.day || !s.keeps; let changed = false; s.keeps = 1;
    for (const v of s.villages) {
      const l = royalsAt(g, 'village', v.id).filter(r => r.n === v.n), king = l.some(r => r.role === '王'), done = k => { if (k === 3) level(g, v); v.keep = k; v.raise = 0; if (g.s.day) Od.adopt(g, v); changed = true; };
      if (!l.length && !v.castle) { v.raise = 0; if (v.wear) v.wear = Math.max(0, v.wear - 100 / WALL.days); continue; }
      if (v.wear) v.wear = Math.max(0, v.wear - 100 / WALL.days);
      const want = keepFor(g, v, king);
      if (now) { if (v.keep !== want) done(want); }
      else if ((v.keep || 0) < want && !v.siege && (v.raise = (v.raise || 0) + 100 / WALL.days) >= 100) { done(want); say(g, v.n, `${s.nations[v.n].name}の${v.castle ? '都' : king ? '王' : l[0].role + 'のいる村'}に城ができた`, v.cell); }
      if (king && !v.castle && v.keep === want && !v.siege) {
        const old = home(g, v.n), n = s.nations[v.n]; if (old) old.castle = false; v.castle = true; n.rally = v.cell; for (const o of [n, ...s.barracks]) o.postTill = 0; changed = true;
        if (s.day) say(g, v.n, `${n.name}が都を移した`, v.cell);
      }
    }
    if (changed) claim(g);
  }
  const guard = (g, c) => g.s.bridge[c] ? .7 : GUARD[terrain(g, c)];
  const NEAR = [], neighbours = c => NEAR[c] ||= DIR.map(([a, b]) => [X(c) + a, Y(c) + b, a && b ? 1.414 : 1]).filter(([u, v]) => u >= 0 && v >= 0 && u < M && v < M).map(([u, v, l]) => [v * M + u, l]);
  const FLAT = new Int32Array(M * M * 8).fill(-1); for (let c = 0; c < M * M; c++) DIR.forEach(([a, b], k) => { const u = X(c) + a, v = Y(c) + b; if (u >= 0 && v >= 0 && u < M && v < M) FLAT[c * 8 + k] = v * M + u; });
  const SIDE = DIR.map(([a, b]) => [a, b * M]);
  function canStep(g, a, b) {
    if (!g.spd[b]) return false; if (a === b) return true;
    const dx = X(b) - X(a), dy = Y(b) - Y(a);
    return !(dx && dy) || !corner(g, a + dx, a + dy * M);
  }
  // from からの所要日数。goal があればそこへ向けて探す。wade なら川も「橋を架ければ渡れる」として探す
  const hk = new Float64Array(M * M * 8), hv = new Int32Array(M * M * 8);
  // 結果の入れ物は使い回す。直近16回分だけが有効なので、長く持ち続けない
  const POOL = []; let turn = 0, NEED = null, mark = 0;
  function tray() {
    const o = POOL[turn = (turn + 1) % 16] ||= { cost: new Float64Array(M * M).fill(Infinity), prev: new Int32Array(M * M).fill(-1), done: new Uint8Array(M * M), hit: new Int32Array(M * M), n: 0 };
    for (let i = 0; i < o.n; i++) { const c = o.hit[i]; o.cost[c] = Infinity; o.prev[c] = -1; o.done[c] = 0; } o.n = 0; return o;
  }
  function reach(g, from, n, { limit = 1e9, goal = -1, wade = false, stop = null, need = null } = {}) {   // need: 並べたマスがすべて決まったら、その先は調べない。stop: いちばん近い印のマスが決まったら、その先は調べない
    const o = tray(), { cost, prev, done, hit } = o, spd = g.spd, terr = g.s.terr, fence = g.s.fence, br = g.s.bridge, fenced = Object.keys(fence).length > 0, wall = g.wall, rim = g.rim, road = g.road;
    const RIVER = T.RIVER, CLIFF = T.CLIFF, gx = X(goal), gy = Y(goal), aim = goal >= 0 && !wade, guess = c => aim ? Math.max(Math.abs(c % M - gx), Math.abs(((c / M) | 0) - gy)) * .36 : 0;
    let size = 0, wait = 0; if (need) { NEED ||= new Int32Array(M * M); mark++; for (const c of need) if (NEED[c] !== mark) { NEED[c] = mark; wait++; } }
    const push = (k, v) => { let i = size++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const top = hv[0], k = hk[--size], v = hv[size]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= size) break; if (c + 1 < size && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; return top; };
    cost[from] = 0; hit[o.n++] = from; push(guess(from), from);
    while (size) {
      const c = pop(); if (done[c]) continue; done[c] = 1; if (c === goal || cost[c] > limit) break; if (need && NEED[c] === mark && !--wait) break; if (stop && stop[c] && cost[c] < limit) limit = cost[c];
      for (let q = 0; q < 8; q++) {
        const d = FLAT[c * 8 + q]; if (d < 0 || done[d]) continue; let k;
        if (wade && terr[d] === RIVER && !br[d]) k = 30;
        else if (!spd[d]) continue;
        else if (wade && terr[c] === RIVER) k = 1 / spd[d];
        else { if (q > 3) { const a = c + SIDE[q][0], b = c + SIDE[q][1]; if (terr[a] === CLIFF || terr[b] === CLIFF || !spd[a] && !spd[b]) continue; } k = (q > 3 ? 1.414 : 1) / spd[d] * (rim && rim[d] ? 1.6 : 1) * (.7 + .3 * (road[d] ? 1 : TIRE[terr[d]])); }
        if (fenced && fence[d] && fence[d].n !== n) k += 14 * fence[d].lv;
        if (wall[d] && wall[d].n !== n && wallHp(wall[d], d) > 0) k += wall[d].lv ? 14 * wall[d].lv : 22;
        if (cost[c] + k < cost[d]) { if (cost[d] === Infinity) hit[o.n++] = d; cost[d] = cost[c] + k; prev[d] = c; push(cost[d] + guess(d), d); }
      }
    }
    return { cost, prev };
  }
  function path(g, from, to, n, opt) {
    if (from === to) return [];
    const r = reach(g, from, n, { goal: to, ...opt }); if (r.cost[to] === Infinity) return null;
    const p = []; for (let c = to; c !== from; c = r.prev[c]) p.push(c);
    return p.reverse();
  }

  /* ---------- 村 ---------- */
  // 建物の型 0〜9。場所から決まる順に見て、近くの村がまだ使っていないものを選ぶ。村が育っても変わらない
  function lookFor(s, v) {
    let h = Math.imul(v.cell + 1, 2654435761) ^ Math.imul(s.seed + v.id * 7 + 3, 1597334677); h = (h ^ h >>> 15) >>> 0; const used = new Set(); for (const o of [...s.villages].filter(o => o !== v && o.look !== undefined && dist(o.cell, v.cell) <= 12).sort((a, b) => dist(b.cell, v.cell) - dist(a.cell, v.cell)).slice(-8)) used.add(o.look);
    for (let i = 0; i < 10; i++) { const k = (h + i * 3) % 10; if (!used.has(k)) return k; } return h % 10;
  }
  function addVillage(g, n, cell, pop, level = 1) {
    const v = { id: g.s.next++, n, cell, pop, level, build: 0, happy: 60, castle: false, cap: 0, wait: 40 + Math.floor(random(g) * 40) + (g.s.day ? sizeOf(g, n) * RULE.scout / 2 : 0), siege: 0, by: -1, linked: true, levy: 0 };
    v.look = lookFor(g.s, v); g.s.villages.push(v); Od.adopt(g, v); return v;
  }
  function capOf(g, v) {                               // 養える人口: 段階と、まわりの土地の肥え方で決まる
    const s = g.s, x = X(v.cell), y = Y(v.cell); let f = 0;
    for (let b = -3; b <= 4; b++) for (let a = -3; a <= 4; a++) { const u = x + a, w = y + b; if (u >= 0 && w >= 0 && u < M && w < M) f += FERTILE[s.terr[w * M + u]]; }
    return RULE.cap[v.level] * (.45 + .6 * f / 768) * (v.castle || v.keep === 3 ? 1.25 : 1) * (Od.grid(g, v) ? 1.25 : 1) * (Od.POWER[v.order ?? 0].cap ?? 1);   // GRID は間隔が広いぶん、高い塔に多く住む
  }
  const SPAN = [0, .5].flatMap(m => Array.from({ length: 100 }, (_, i) => Math.hypot(i % 10 - 4 - m, (i / 10 | 0) - 4 - m)));   // claim で使う距離の表
  function claim(g) {                                 // 領地: いちばん近い村のもの。発展するほど広い
    const s = g.s, best = new Float64Array(M * M).fill(99), land = s.land, terr = s.terr; land.fill(0);
    for (const v of s.villages) {
      const r = 2.43 + v.level * .175, x = X(v.cell), y = Y(v.cell), mid = big(v) ? .5 : 0;
      for (let b = -4; b <= 5; b++) for (let a = -4; a <= 5; a++) {
        const d = SPAN[(mid ? 100 : 0) + (b + 4) * 10 + a + 4]; if (d > r) continue; const u = x + a, w = y + b; if (u < 0 || w < 0 || u >= M || w >= M) continue;
        const c = w * M + u; if (d < best[c] && SPEED[terr[c]]) { best[c] = d; land[c] = v.id; }
      }
      v.cap = capOf(g, v);
    }
    pave(g);
  }
  const isFull = v => v.pop >= v.cap * RULE.ripe;
  // 発展: 人口がいっぱいになった村で始められ、建設が終わるまで人口が増えにくい
  // 人口に加えて、人の往来も要る。段階が上がるほど、にぎやかでないと進めない。だれも歩かない村は、始めの段階のまま
  const walkOf = v => BUSY.need[v.level] || 0, walked = v => flowOf(v) >= walkOf(v);
  const topOf = (v, g) => g ? Od.capAt(g, v) : Od.TOP[v.order ?? 0];               // 秩序ごとの発展の上限。これより先へは育たない
  const canGrow = (g, v) => v.level < topOf(v, g) && !v.build && isFull(v) && walked(v) && !v.siege && courted(g, v);
  // 発展できるのは、王、王族、王子のいる城の周りだけ。王たちが去った城と、兵舎の周りは入らない
  const courted = (g, v) => g.s.royals.some(o => { if (!o.alive || o.n !== v.n || o.at !== 'village') return false; const c = village(g, o.ref); return !!c && c.n === v.n && (c.keep > 0 || c.castle) && far(c.cell, v.cell) <= reachOf(g, v.n, o.role) + RULE.brim; }) || inBand(court(g, v.n).band, v.cell);
  // 王たちの居住地: いちばん近い所までの、まっすぐな距離。土地開発と発展は、ここから外へ円く広がる
  const seatsOf = (g, n) => { const l = new Map(); for (const o of g.s.royals) if (o.alive && o.n === n && o.at === 'village') { const v = village(g, o.ref); if (v && v.n === n) l.set(v.id, v); } return [...l.values()]; };
  const seatFar = (g, v, l = seatsOf(g, v.n)) => l.reduce((d, o) => Math.min(d, far(o.cell, v.cell)), 999);
  // 発展は自動で、お金はかからない。建設が終わると、その村の幸福が上がる
  // 物価: 日がたつほど、作るもの全部の費用が上がる。1000日で2倍、2000日で3倍
  const rise = g => 1 + g.s.day * RULE.inflate, price = (g, k) => Math.round(k * rise(g));
  function develop(g, v) { if (!canGrow(g, v)) return false; v.build = RULE.buildDays[v.level]; return true; }
  // 自動の発展: どの国も、育てられる村から城に近い順に工事を始める。敵がそばにいる村は後にする。most は同時に工事できる村の割合
  function growAll(g, n, most) {
    const mine = g.s.villages.filter(v => v.n === n.id), hub = seatsOf(g, n.id); let going = mine.filter(v => v.build).length;
    for (const v of mine.filter(v => canGrow(g, v)).sort((a, b) => seatFar(g, a, hub) - seatFar(g, b, hub))) { if (going >= 1 + mine.length * most) break; if (!strengthNear(g, n.id, v.cell, 6)) { develop(g, v); going++; } }
  }
  // 攻められた町は、攻め落とされるまでの進み具合に合わせて段階が下がる。0 で元の段階、100 で最後の小さな村
  function shrink(g, v, u) {
    if (!(v.from >= v.level)) v.from = v.level; const lv = Math.max(1, Math.ceil(v.from * (1 - v.siege / 100))); if (lv >= v.level) return;
    if (v.level === v.from) say(g, v.n, `${g.s.nations[u.n].name}に攻められ、${g.s.nations[v.n].name}の${STAGE[v.level]}が小さくなっていく`, v.cell);
    v.level = lv; v.build = 0; v.sad = 0; claim(g); v.pop = Math.min(v.pop, v.cap);
  }
  // 道路の発展: 両隣が同じ国で、低いほうの村の段階まで上げられる
  const roadOf = (g, e) => g.s.roads[e.key] || { lv: e.key[0] === 'w' ? 2 : 1, build: 0 };
  const paveMax = v => PAVE.need.filter(k => v.level >= k).length;   // 土の道は村、砂利道は宿場町、石畳は町、立派な石畳は都市から
  const canPave = (g, e) => { const o = roadOf(g, e); return e.a.n === e.b.n && !o.build && o.lv < Math.min(paveMax(e.a), paveMax(e.b)) && !e.a.siege && !e.b.siege; };
  const paved = (g, e) => { const o = roadOf(g, e); return o.build ? Math.floor(e.cells.length * clamp(1 - o.build / PAVE.days[o.lv], 0, 1)) : 0; };   // 工事中の区間で、もう舗装したマス数
  function improve(g, e) { if (!canPave(g, e)) return false; const o = g.s.roads[e.key] ||= roadOf(g, e); o.build = PAVE.days[o.lv]; return true; }
  // 道路は自動。両隣の村が育つと、つながる道を端から少しずつ舗装する。効き目は区間が終わったときに出る
  function stepRoads(g) {
    if (g.s.day % PAVE.every) return; let done = false;
    for (const e of g.segs) {
      const o = roadOf(g, e); if (e.a.n !== e.b.n) { o.build = 0; continue; }   // 片側を取られたら工事は止まる
      if (!o.build) { improve(g, e); continue; } if (e.a.siege || e.b.siege) continue;
      if ((o.build -= PAVE.every * landRate(g.s.nations[e.a.n]) * lerp(BUSY.build, Math.min(1, runOf(g, e) / BUSY.full))) <= 0) { o.build = 0; o.lv++; done = true; }
    }
    if (done) pave(g);
  }
  /* 往来: 自国の兵士、住民、王族が歩いた街道は人の行き来が残り、60日ほどで薄れる。にぎやかな街道の村は早く育ち、だれも通らない街道の村は育ちにくい */
  const BUSY = { full: 2.2, fresh: 1.4, fade: .85, every: 10, born: [.35, 1.25], build: [.4, 1.15], visit: 9, reach: 30, most: 2, crowd: 2, load: 3, need: [0, .3, .35, .4, .45, .5, .55, .6, .65, .7, .75, .8], stride: 6 };   // にぎやかとみなす量、新しい道の始めの量、10日ごとの残り方、人口と工事の速さ(静か、にぎやか)、居住地への訪問の間隔(日)と届く距離、1つの居住地へ向かう組の上限、村どうしの行き来の上限。load 描く人数を減らしたぶん、1組を何組ぶんの往来に数えるか
  const lerp = ([a, b], k) => a + (b - a) * k, flowOf = v => v.flow ?? .7, bustle = (v, k) => lerp(BUSY[k], flowOf(v));   // 新しい村は、開いた人たちの行き来があるところから始まる
  const runOf = (g, e) => g.s.roads[e.key]?.run ?? BUSY.fresh;
  function tread(g, u, c) {                            // 歩いたマスの区間に、1回通るごとに約1を足す
    if (!g.trod) { g.trod = new Map(); g.segs.forEach((e, i) => { for (const c of e.cells) { const l = g.trod.get(c); l ? l.push(i) : g.trod.set(c, [i]); } }); }
    for (const i of g.trod.get(c) || []) { const e = g.segs[i]; if (e.a.n !== u.n && e.b.n !== u.n) continue; const o = g.s.roads[e.key] ||= roadOf(g, e); o.run = Math.min(BUSY.full * 4, (o.run ?? BUSY.fresh) + (u.kind === 'traveler' ? BUSY.load : 1) / e.cells.length); }
  }
  // 道の外でも、村の土地を歩いた自国の人と兵士を数える。stride マスで1回
  function pass(g, u, c) { const id = g.s.land[c]; if (!id) return; if (g.bossDay !== g.s.day) { g.bossDay = g.s.day; g.boss = new Map(g.s.villages.map(v => [v.id, v])); } const v = g.boss.get(id); if (v && v.n === u.n) v.foot = Math.min(BUSY.full * 4, (v.foot || 0) + (u.kind === 'traveler' ? BUSY.load : 1) / BUSY.stride); }
  function stepFlow(g) {
    const s = g.s, top = new Map(); if (s.day % BUSY.every) return;
    for (const e of g.segs) { const o = s.roads[e.key] ||= roadOf(g, e); o.run = Math.round((o.run ?? BUSY.fresh) * BUSY.fade * 1000) / 1000; for (const v of [e.a, e.b]) top.set(v, Math.max(top.get(v) || 0, o.run)); }
    for (const v of s.villages) if (v.foot) { v.foot = Math.round(v.foot * BUSY.fade * 1000) / 1000; top.set(v, Math.max(top.get(v) || 0, v.foot)); }
    const side = new Map(); for (const e of g.segs) if (e.a !== e.b) { side.set(e.a, Math.max(side.get(e.a) || 0, top.get(e.b))); side.set(e.b, Math.max(side.get(e.b) || 0, top.get(e.a))); }   // にぎやかな村のとなりにも、にぎわいが少し及ぶ
    for (const v of s.villages) v.flow = Math.round(clamp(flowOf(v) * .6 + Math.min(1, Math.max(top.get(v) || 0, (side.get(v) || 0) * .5) / BUSY.full) * Od.power(g, v.n, 'flow') * .4, 0, 1) * 1000) / 1000;
    if (s.day % 200 === 0) { const ids = new Set(s.villages.map(v => v.id)); for (const k in s.roads) if (k[0] !== 'w' && !k.split('-').some(i => ids.has(+i))) delete s.roads[k]; }
  }
  // 王たちの居住地へ、まわりの村の住民が順番に訪ねてくる
  function visits(g, n) {
    const s = g.s; for (const h of seatsOf(g, n.id)) {
      if (h.siege || s.units.reduce((k, u) => k + (u.hub === h.id), 0) >= BUSY.most) continue;
      const v = s.villages.filter(v => v.n === n.id && v !== h && !v.siege && v.pop >= 20 && far(v.cell, h.cell) <= BUSY.reach).sort((a, b) => (a.went || 0) - (b.went || 0) || far(b.cell, h.cell) - far(a.cell, h.cell))[0]; if (!v || s.day - (v.went || -99) < 30) continue;
      v.went = s.day; const p = path(g, v.cell, h.cell, n.id); if (!p?.length || p.length > 50) continue;
      v.pop -= 3; s.units.push({ id: s.next++, kind: 'traveler', n: n.id, cell: v.cell, men: 3, path: p, prog: 0, from: v.id, to: h.id, hub: h.id, move: false, rest: 0 });
    }
  }
  /* 自由な配置(試験): 村は升目にそろえず、道は村と村を曲がりながら結ぶ */
  const swirl = c => { const x = X(c) / 3.7, y = Y(c) / 3.7; return .5 + .25 * Math.sin(x * 1.9 + Math.sin(y * 1.3) * 1.7) + .25 * Math.sin(y * 2.1 + Math.sin(x * 1.1 + 2) * 1.9); };   // 道が少し曲がるように、通りにくさにむらを付ける
  function lane(g, a, b, o = 0) {                      // a から b への道。ほかの村の敷地をよけ、すでにある道になるべく合流する。o は整い方
    const s = g.s, pad = 9, x0 = Math.max(0, Math.min(X(a.cell), X(b.cell)) - pad), x1 = Math.min(M - 1, Math.max(X(a.cell), X(b.cell)) + pad), y0 = Math.max(0, Math.min(Y(a.cell), Y(b.cell)) - pad), y1 = Math.min(M - 1, Math.max(Y(a.cell), Y(b.cell)) + pad);
    const shut = new Set(), mark = (v, l) => { for (const d of l) shut.add(v.cell + d); }; for (const v of s.villages) if (v !== a && v !== b && X(v.cell) >= x0 - 3 && X(v.cell) <= x1 && Y(v.cell) >= y0 - 3 && Y(v.cell) <= y1) mark(v, v.keep === 3 || v.castle ? YARD : LOT); for (const o of s.barracks) { mark(o, LOT); if (o.move) mark(o.move, LOT); }
    const cost = new Map([[a.cell, 0]]), prev = new Map(), done = new Set(), h = new T.Heap(), len = Math.hypot(X(b.cell) - X(a.cell), Y(b.cell) - Y(a.cell)) || 1, off = c => Math.abs((X(b.cell) - X(a.cell)) * (Y(c) - Y(a.cell)) - (Y(b.cell) - Y(a.cell)) * (X(c) - X(a.cell))) / len; h.push(0, a.cell);
    const shape = [d => .6 + 1.1 * swirl(d), d => .85 + .4 * swirl(d), d => 1 + .05 * off(d), (d, l) => (X(d) % 3 === 2 || Y(d) % 3 === 2 ? 1 : 6) * (l > 1 ? 3 : 1)][o];   // 碁盤の目では、区画の間の線だけを通る
    while (h.size) {
      const c = h.pop(); if (done.has(c)) continue; done.add(c); if (c === b.cell) { const p = []; for (let k = c; k !== a.cell; k = prev.get(k)) p.push(k); return p.reverse(); }
      for (const [d, l] of neighbours(c)) { if (done.has(d) || shut.has(d) || X(d) < x0 || X(d) > x1 || Y(d) < y0 || Y(d) > y1 || !canStep(g, c, d)) continue; const k = cost.get(c) + l * (g.road[d] && g.tidy[d] >= o ? o === 3 && l > 1 ? 1.4 : .45 : (.4 + .6 / (SPEED[s.terr[d]] || .5)) * shape(d, l)); if (k < (cost.get(d) ?? 1e9)) { cost.set(d, k); prev.set(d, c); h.push(k, d); } }
    }
    return null;
  }
  // 道を、両側の村の育ち方に合わせて引き直す。舗装の段階はそのまま残る
  function relane(g, l) {
    const s = g.s, a = village(g, l.a), b = village(g, l.b); if (!a || !b) return; const o = Math.min(orderOf(g, a), orderOf(g, b));
    if (o === 3 && dist(a.cell, b.cell) <= 3) { l.cells = []; l.o = 3; return; }                                  // となりの区画どうしは、間の1マスがそのまま道になる
    const p = lane(g, a, b, o) || path(g, a.cell, b.cell, a.n); if (p) l.cells = p.filter(c => SPEED[s.terr[c]] && !s.bridge[c]); l.o = o;
  }
  // 町の組み直し: 村を碁盤の目の区画へ移す。ぶつかる村も一緒に移す。もとの村どうしは3マス以上離れているので、移った先は重ならない
  function regrid(g, v, kind = 2) {
    const s = g.s; if (!s.loose || v.sq >= kind) return true; const all = [v], to = new Map();
    for (const w of all) {
      const c = gridLot(w.cell); if (w.n !== v.n || all.length > ORDER.moves || w.siege || c !== w.cell && (w.keep || w.castle || s.walls.some(o => o.id === w.id || o.cell === w.cell)) || !(X(c) < M - 3 && Y(c) < M - 3)) return false;
      if (LOT.some(d => { const k = c + d; return !(s.terr[k] <= T.MOUNTAIN || s.terr[k] === T.MARSH) || s.bridge[k] || s.fence[k] || g.bar.has(k) || g.resv.has(k) || g.wall[k] || g.king?.has(k) || g.staked?.has(k); }) || s.units.some(u => u.kind === 'army' && u.n !== v.n && dist(u.cell, c) < 6)) return false;
      to.set(w, c); for (const o of s.villages) if (!to.has(o) && !all.includes(o) && dist(o.cell, c) < 3) all.push(o);
    }
    const lots = new Set(); for (const [w, c] of to) {
      const old = w.cell; w.cell = c; w.sq = Math.max(w.sq || 0, kind); for (const d of LOT) { lots.add(c + d); if (s.terr[c + d] > T.FOREST) { s.terr[c + d] = T.PLAIN; (g.fresh ||= []).push(c + d); } } if (old === c) continue; const n = s.nations[w.n]; if (n.rally === old) n.rally = c; if (n.plots) n.plots = n.plots.filter(p => dist(p, c) >= 3);
      for (const u of s.units) { if (u.cell === old && !u.path.length) u.cell = c; if (u.path.length && u.path.at(-1) === old) { u.moved = 1; if (u.goal === old) u.goal = c; } }
    }
    claim(g); const ids = new Set([...to.keys()].map(w => w.id)); for (const l of s.links) if (ids.has(l.a) || ids.has(l.b) || l.cells.some(c => lots.has(c))) relane(g, l);
    pave(g); for (const u of s.units) if (u.moved) { delete u.moved; const end = to.size && [...to].find(([w]) => dist(w.cell, u.path.at(-1)) < 3)?.[1]; if (end !== undefined) u.path = path(g, u.cell, end, u.n) || []; }
    return true;
  }
  // 発展に合わせて、10日ごとに少しずつ道を引き直し、育った町から碁盤の目に組み直す
  function stepOrder(g) {
    const s = g.s; if (!s.loose || s.day % ORDER.every) return; let left = 2, tries = 12, done = false;
    for (const v of s.villages) if (!(v.sq > 1) && (!s.loose || Od.grid(g, v)) && v.level >= ORDER.level[3] && s.day >= (v.again || 0) && left > 0 && tries > 0) { if (!regrid(g, v)) { tries--; v.again = s.day + 150; } else { left--; say(g, v.n, `${s.nations[v.n].name}の${STAGE[v.level]}の街路が、碁盤の目に整えられた`, v.cell); } }
    const by = new Map(s.villages.map(v => [v.id, v])), grid = s.villages.filter(v => v.sq > 1); left = 6;
    s.links = s.links.filter(l => { const a = by.get(l.a), b = by.get(l.b); if (a && b || !l.cells.some(c => grid.some(v => dist(v.cell, c) < 5))) return true; done = true; return false; });   // なくなった村へ続いていた跡は、整った町のまわりでは消える
    for (const l of s.links) { if (!left) break; const a = by.get(l.a), b = by.get(l.b); if (!a || !b) continue; if (Math.min(orderOf(g, a), orderOf(g, b)) > (l.o || 0) || !l.stuck && l.cells.some(c => g.bar.has(c))) { relane(g, l); l.stuck = l.cells.some(c => g.bar.has(c)); left--; done = true; } }
    if (done) pave(g);
  }
  function weave(g, from, b, trail) {                  // 新しい村を、いちばん近い村と、遠回りになる近くの村に結ぶ
    const s = g.s, near = s.villages.filter(v => v !== b && v.n === b.n && dist(v.cell, b.cell) <= 14).sort((p, q) => Math.hypot(X(p.cell) - X(b.cell), Y(p.cell) - Y(b.cell)) - Math.hypot(X(q.cell) - X(b.cell), Y(q.cell) - Y(b.cell))), put = (a, cells) => { if (cells) { s.links.push({ a: a.id, b: b.id, o: ord(a), cells: cells.filter(c => SPEED[s.terr[c]] && !s.bridge[c]) }); pave(g); } }, ord = a => Math.min(orderOf(g, a), orderOf(g, b));
    const a = near[0]; if (!a) return put(from, trail); if (!(ord(a) === 3 && dist(a.cell, b.cell) <= 3)) put(a, lane(g, a, b, ord(a)) || path(g, a.cell, b.cell, b.n));
    const hops = new Map([[b.id, 0]]), l = [b.id]; for (const i of l) if (hops.get(i) < 4) for (const o of s.links) { const j = o.a === i ? o.b : o.b === i ? o.a : 0; if (j && !hops.has(j)) { hops.set(j, hops.get(i) + 1); l.push(j); } }
    const c = near.slice(1, 7).find(v => dist(v.cell, b.cell) <= 9 && !hops.has(v.id)); if (c && !(ord(c) === 3 && dist(c.cell, b.cell) <= 3)) put(c, lane(g, c, b, ord(c)));
  }
  const onLine = (d, c, R = 0) => { const e = R => LOT.some(k => { const a = X(c + k) - X(d.cell), b = Y(c + k) - Y(d.cell); return onRim(d.o, R, a, b); }); return R ? e(R) : e(WALL.reach) || d.r > 3 && e(Math.floor(d.r / 3) * 3 + 1); };   // 城壁ができる線の上には村を作らない
  const free = (g, c, tent = false, own = false) => X(c) < M - 3 && Y(c) < M - 3 && X(c) > 0 && Y(c) > 0 && LOT.every(d => g.s.terr[c + d] <= T.FOREST && !g.s.fence[c + d] && !g.bar.has(c + d) && !g.resv?.has(c + d) && !g.king?.has(c + d) && (own || !g.staked?.has(c + d))) && (!g.s.loose || LOT.every(d => (tent || !g.road[c + d]) && !g.wall[c + d]) && !g.s.barracks.some(b => dist(b.cell, c) < 3));
  // 隣の区画でなければ、歩いた跡が道路になる
  function connect(g, a, b, trail) {
    if (g.s.loose) return a && weave(g, a, b, trail || []);
    if (!a || !trail || dist(a.cell, b.cell) <= 3) return;
    g.s.links.push({ a: a.id, b: b.id, cells: trail.filter(c => SPEED[g.s.terr[c]] && !g.s.bridge[c]) });
  }
  // いちばん近い王族までの距離。同じくらいの土地なら、王族に近いほうを選ぶ
  function courtFar(g, n, cell) { let d = 60; for (const r of g.s.royals) if (r.alive && r.n === n && (r.at === 'village' || r.at === 'army')) { const c = royalCell(g, r); if (c >= 0) d = Math.min(d, dist(c, cell)); } return d; }
  // 村のまわりを探索して、新しい村を作れる区画を選ぶ。まず近くを、なければ遠くまで探す
  // 近くに空き地がなければ、すぐにあきらめる。空き地はあるのに着けない村は、休む日数を60日から最長480日まで延ばす
  const site = (g, v) => {
    if (v.dry > g.s.day || !vacant(g, v, 22)) return null; const a = vacant(g, v, 7) && scan(g, v, RULE.roam, 7) || scan(g, v, RULE.roamFar, 22);
    if (!a) { v.arid = Math.min(8, (v.arid || .5) * 2); v.dry = g.s.day + 60 * v.arid; } else delete v.arid; return a;
  };
  // 国ごとの空き地の地図。村を作れるマスに印をつけ、国の全部の村で使い回す。sum は左上からの合計で、範囲の中の数がすぐ分かる。村、居住地、道、地形が変わったときだけ作り直す。柵と霧は、村を置くときに確かめる
  function room(g, n) {
    const s = g.s, o = (g.rooms ||= [])[n]; if (o && o.day === s.day && o.count === s.villages.length && o.v === g.version && o.s === s) return o;
    const lands = domains(g, n); let key = 0; for (const v of s.villages) key = Math.imul(key ^ v.cell * 4 + v.n, 16777619) >>> 0; key += '|' + g.version + '|' + lands.map(d => d.cell + ':' + d.r).join() + '|' + (lands.band?.key || '');
    if (o && o.key === key && o.s === s) { o.day = s.day; o.count = s.villages.length; return o; }
    const ok = o?.ok || new Uint8Array(M * M), sum = o?.sum || new Int32Array((M + 1) * (M + 1)), gap = Od.POWER[s.nations[n].order]?.gap ?? 3; ok.fill(0); if (lands.band) for (let c = 0; c < M * M; c++) ok[c] = lands.band.m[c] ? 1 : 0;
    for (const d of lands) { const R = Math.ceil(d.r + 1), x = X(d.cell), y = Y(d.cell); for (let j = Math.max(0, y - R); j <= Math.min(M - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(M - 1, x + R); i++) if (!ok[j * M + i] && far(j * M + i, d.cell) <= d.r + RULE.brim) ok[j * M + i] = 1; }
    for (const v of s.villages) { const k = (v.n === n ? s.loose ? gap : 3 : s.loose ? 7 : 3) - 1, x = X(v.cell), y = Y(v.cell); for (let j = Math.max(0, y - k); j <= Math.min(M - 1, y + k); j++) ok.fill(0, j * M + Math.max(0, x - k), j * M + Math.min(M - 1, x + k) + 1); }
    for (let c = 0; c < M * M; c++) if (ok[c] && !(X(c) > 0 && Y(c) > 0 && X(c) < M - 3 && Y(c) < M - 3 && LOT.every(d => s.terr[c + d] <= T.FOREST && !g.bar.has(c + d) && !g.resv?.has(c + d) && !g.king?.has(c + d) && (!s.loose || !g.road[c + d] && !g.wall[c + d])) && rich(s, c) > 200 && !(s.loose && lands.some(d => onLine(d, c))))) ok[c] = 0;
    const net = netOf(g, n, o?.net), sig = lands.map(d => d.cell + ':' + d.r).join() + '|' + (lands.band?.key || '').length, N = s.nations[n]; if (N.reachSig !== sig) { if (N.reachSig !== undefined) for (const v of s.villages) if (v.n === n) { delete v.dry; delete v.arid; delete v.stony; } N.reachSig = sig; }   // 影響範囲が変わったら、休んでいる村もすぐに探し直す
    for (let y = 0; y < M; y++) { let k = 0; for (let x = 0; x < M; x++) { k += ok[y * M + x]; sum[(y + 1) * (M + 1) + x + 1] = sum[y * (M + 1) + x + 1] + k; } }
    return g.rooms[n] = { key, v: g.version, day: s.day, count: s.villages.length, s, ok, sum, net };
  }
  // 道からの近さの地図: 自国の村とつながる道の上を0として、道から何マス離れているか(40まで)
  function netOf(g, n, m) {
    const s = g.s, own = new Map(s.villages.map(v => [v.id, v.n])); (m ||= new Uint8Array(M * M)).fill(40); let now = []; for (const v of s.villages) if (v.n === n && v.linked !== false) { m[v.cell] = 0; now.push(v.cell); }
    for (let d = 0; d < 40 && now.length; d++) { const next = []; for (let i = 0; i < now.length; i++) { const c = now[i]; if (m[c] !== d) continue; for (let k = 0; k < 8; k++) { const e = FLAT[c * 8 + k]; if (e < 0 || !g.spd[e] || m[e] <= d || k > 3 && corner(g, c + SIDE[k][0], c + SIDE[k][1])) continue; const o = s.land[e] ? own.get(s.land[e]) : n; if (o !== undefined && o !== n) continue; const w = g.road[e] ? 0 : 1; if (m[e] <= d + w) continue; m[e] = d + w; (w ? next : now).push(e); } } now = next; }
    return m;
  }
  const rich = (s, c) => { let f = 0; for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) f += FERTILE[s.terr[c + b * M + a]] || 0; return f; };   // まわりの土地の肥え方
  function vacant(g, v, R) { const { sum } = room(g, v.n), k = 3 * R + 16, N = M + 1, x0 = Math.max(0, X(v.cell) - k), y0 = Math.max(0, Y(v.cell) - k), x1 = Math.min(M, X(v.cell) + k + 1), y1 = Math.min(M, Y(v.cell) + k + 1); return sum[y1 * N + x1] - sum[y0 * N + x1] - sum[y1 * N + x0] + sum[y0 * N + x0]; }
  // 自動の土地開発の範囲: 王、王族、王子のいる村や城と、兵舎のまわりだけ。この順に狭くなる
  function domains(g, n) {
    const l = court(g, n); for (const b of g.s.barracks) if (b.n === n && !b.build) l.push({ cell: b.cell, r: RULE.domain.兵舎, name: '兵舎' + b.no, o: wallForm(g, n) }); return l;
  }
  // 王たちの影響範囲: 居住地を中心にした円と、居住地を結んだ内側と、居住地を結ぶ街道の両わき。swap は { id, cell }: その人が、その場所へ移ったとしたら
  function court(g, n, swap) {
    const l = []; for (const o of g.s.royals) if (o.alive && o.n === n && (o.at === 'village' || swap?.id === o.id)) { const v = swap?.id === o.id ? swap : village(g, o.ref); if (v && (v === swap || v.n === n)) l.push({ cell: v.cell, r: reachOf(g, n, o.role), name: o.role, id: o.id, o: wallForm(g, n) }); }
    l.band = band(g, n, l, swap); return l;
  }
  const hubsOf = l => { const h = []; for (const d of l) if (!h.some(c => far(c, d.cell) < 3)) h.push(d.cell); return h; }, pairsOf = h => h.flatMap((a, i) => h.slice(i + 1).map(b => [a, b]));
  const courtWay = (g, n, a, b) => (g.s.ways || []).find(w => w.n === n && (w.court || w.royal && w.done) && (dist(w.from, a) <= 4 && dist(w.to, b) <= 4 || dist(w.from, b) <= 4 && dist(w.to, a) <= 4));   // 2つの居住地を結ぶ街道。引っ越しの石畳も数える
  // 結んだ内側と街道沿いを、マスの印にする。居住地か街道が変わったときだけ作り直す
  function band(g, n, l, swap) {
    const h = hubsOf(l); if (h.length < 2) return null; const ways = pairsOf(h).map(([a, b]) => courtWay(g, n, a, b)).filter(Boolean), key = h.join() + '|' + ways.map(w => w.id + ':' + w.cells.length).join(), slot = swap ? 's' + n : n, old = (g.bands ||= {})[slot]; if (old?.key === key) return old;
    const m = new Uint8Array(M * M), R = Math.ceil(RULE.along); for (const w of ways) for (const c of w.cells) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = X(c) + i, y = Y(c) + j; if (x >= 0 && y >= 0 && x < M && y < M && i * i + j * j <= (R + .5) ** 2) m[y * M + x] = 1; }
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) for (let k = j + 1; k < h.length; k++) {
      const [p, q, r] = [h[i], h[j], h[k]].map(c => [X(c), Y(c)]), side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (!side(p, q, r[0], r[1])) continue;
      for (let y = Math.min(p[1], q[1], r[1]); y <= Math.max(p[1], q[1], r[1]); y++) for (let x = Math.min(p[0], q[0], r[0]); x <= Math.max(p[0], q[0], r[0]); x++) { const a = side(p, q, x, y), b = side(q, r, x, y), c = side(r, p, x, y); if (a >= 0 && b >= 0 && c >= 0 || a <= 0 && b <= 0 && c <= 0) m[y * M + x] = 1; }
    }
    return g.bands[slot] = { key, m, segs: pairsOf(h).map(p => p.flatMap(c => [X(c), Y(c)])) };
  }
  const nearSeg = ([ax, ay, bx, by], x, y) => { const u = bx - ax, v = by - ay, t = clamp(((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(ax + u * t - x, ay + v * t - y); }, inBand = (b, c, more = 0) => !!b && (!!b.m[c] || more > 0 && b.segs.some(s => nearSeg(s, X(c), Y(c)) <= more));
  const within = (l, c, more = 0) => l.some(d => far(c, d.cell) <= d.r + RULE.brim + more) || inBand(l.band, c, more), inCourt = (g, n, c) => within(court(g, n), c);
  function zone(g, n, swap) {                           // 影響範囲の全体を、マスの印で(画面に出すため)
    const l = court(g, n, swap), key = l.map(d => d.cell + ':' + d.r).join() + '|' + (l.band?.key || ''), slot = 'z' + (swap ? 's' : '') + n, old = (g.bands ||= {})[slot]; if (old?.key === key) return old;
    const m = l.band ? l.band.m.slice() : new Uint8Array(M * M); for (const d of l) { const R = Math.ceil(d.r + 1); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = X(d.cell) + i, y = Y(d.cell) + j; if (x >= 0 && y >= 0 && x < M && y < M && far(y * M + x, d.cell) <= d.r + RULE.brim) m[y * M + x] = 1; } } return g.bands[slot] = { key, m };
  }
  // 居住地と居住地のあいだに、街道が自動で1マスずつ伸びる。費用はかからない。山を越え、川には橋を架ける
  function stepCourt(g) {
    const s = g.s; let plan = true, laid = false, open = false;
    for (const n of s.nations) if (n.alive) for (const [a, b] of pairsOf(hubsOf(court(g, n.id)))) {
      if (far(a, b) < 8) continue; const w = courtWay(g, n.id, a, b);
      if (!w) { const t = n.survey ||= {}, k = a + '-' + b; if (!plan || t[k] > s.day) continue; plan = false; const p = planWay(g, n.id, a, b); if (!p.list) { if (Object.keys(t).length > 20) n.survey = {}; n.survey[k] = s.day + 90; continue; } const id = s.next++; (s.ways ||= []).push({ id, n: n.id, from: p.list[0], to: p.list.at(-1), cells: [p.list[0]], plan: p.list.slice(1), court: 1 }); s.roads['w' + id] = { lv: 2, build: 0 }; continue; }
      if (!w.plan) continue; w.work = (w.work || 0) + 1; const n0 = w.cells.length;
      while (w.plan.length) { const c = w.plan[0], done = g.road[c] || g.at[c] >= 0 || s.bridge[c]; if (!paveable(g, n.id, c)) { if ((w.stuck = (w.stuck || 0) + 1) > 60) { s.ways.splice(s.ways.indexOf(w), 1); delete s.roads['w' + w.id]; laid = true; (n.survey ||= {})[a + '-' + b] = s.day + 90; } break; } const k = done ? .25 : WAY[s.terr[c]].days; if (w.work < k) break; w.work -= k; w.stuck = 0; if (s.terr[c] === T.RIVER && !s.bridge[c]) { s.bridge[c] = 1; open = laid = true; } w.cells.push(c); w.plan.shift(); }
      if (!w.plan.length) { delete w.plan; w.done = 1; laid = open = true; say(g, n.id, `${n.name}の、居住地を結ぶ街道ができた`, w.to); } else if (w.cells.length >> 3 !== n0 >> 3) laid = true;
    }
    if (laid) pave(g); if (open) { claim(g); link(g); shortcut(g); }
  }
  const ROADSIDE = { side: 3, far: 14, off: 40, outer: .6 };   // 道を基準にした村作り: side 線から外れても作れる道からの近さ、far 道からいちばん遠くて何マス、off 線から外れたときの減点、outer 線から外れて作れるのは半径のこの割合より外だけ
  function scan(g, v, roam, R) {
    const lands = domains(g, v.n); if (!within(lands, v.cell, roam)) return null; const od = Od.plan(g, v.n);
    const s = g.s, { ok, net } = room(g, v.n), taken = new Map(s.villages.map(o => [o.cell, o.n])); let best = null, r = null;   // r は歩いて行ける範囲。置けそうな所が見つかってから調べる
    for (const u of s.units) if (u.kind === 'settler' && u.path.length) taken.set(u.path.at(-1), u.n);
    for (const c of s.nations[v.n].plots || []) taken.set(c, v.n);   // 指定された場所は、指定の分に取っておく
    const vx = X(v.cell), vy = Y(v.cell), wide = 3 * R + 16, x0 = vx - wide, y0 = vy - wide, W = 2 * wide + 1;
    const near = [], tidy = s.loose ? new Uint8Array(W * W) : null;   // 計算を軽くするため、探す範囲の近くの村だけを見る。tidy は整った町から5マス以内
    if (s.loose) {
      for (const [o, n] of taken) { const x = X(o), y = Y(o); if (Math.abs(x - vx) <= wide && Math.abs(y - vy) <= wide) near.push(x, y, n); }
      for (const o of s.villages) if (o.sq > 1 && o.level >= ORDER.level[3]) { const x = X(o.cell) - x0, y = Y(o.cell) - y0; if (x < -5 || y < -5 || x > W + 4 || y > W + 4) continue; for (let b = Math.max(0, y - 5); b <= Math.min(W - 1, y + 5); b++) tidy.fill(1, b * W + Math.max(0, x - 5), b * W + Math.min(W - 1, x + 5) + 1); }
    }
    if (s.loose) {   // 空き地の地図から直接選ぶ。秩序の線の上ならどこでも、線から外れた所は、道のすぐ近くだけに作る
      const foes = s.units.filter(u => u.kind === 'army' && u.men > 0 && !u.rout && u.n !== v.n && !ally(g, u.n, v.n) && dist(u.cell, v.cell) <= wide + 8).map(u => u.cell);   // 敵の部隊のそばには作らない
      const gap = Od.POWER[od.o]?.gap ?? 3; for (let y = Math.max(0, y0); y <= Math.min(M - 1, y0 + W - 1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x0 + W - 1); x++) {
        const c = y * M + x; if (!ok[c] || net[c] > ROADSIDE.far || s.day && !known(g, v.n, c) || !free(g, c)) continue; const [p, q] = od.snap(x, y), off = Math.max(Math.abs(p - x), Math.abs(q - y));
        if (off && (net[c] > ROADSIDE.side || lands.some(d => d.r > 9 && far(d.cell, c) < d.r * ROADSIDE.outer) || od.o === Od.GRID && p !== x && q !== y && !(tidy[(y - y0) * W + x - x0] && !(x % 3) && !(y % 3)))) continue;
        let kin = 0, foe = false; for (let k = 0; k < near.length; k += 3) { const d = Math.max(Math.abs(near[k] - x), Math.abs(near[k + 1] - y)); if (d < gap || near[k + 2] !== v.n && d < 7) { foe = true; break; } if (d <= 4) kin++; } if (foe || foes.some(e => dist(e, c) < 8)) continue;
        const more = od.score(x, y, kin); if (more === null) continue; const ring = lands.reduce((a, d) => Math.min(a, far(d.cell, c) + (d.r < 10 ? 6 : 0)), 99), walk = net[c] + Math.max(Math.abs(x - vx), Math.abs(y - vy)) * .5;   // 居住地と道に近い所から埋める
        const score = rich(s, c) / 6 - ring * RULE.court * od.court - walk * 1.6 * od.court - (off ? ROADSIDE.off : 0) + (od.o === Od.RHIZOMA ? 0 : Math.min(2, kin) * 8) + more + random(g) * (od.o === Od.LUMEN ? 40 : 8);
        if (!best || score > best.score) best = { cell: c, score };
      }
      return best;
    }
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = vx + 3 * i, y = vy + 3 * j; if (x < 0 || y < 0 || x >= M || y >= M) continue;
      const c = y * M + x; if (!ok[c] || taken.has(c) || !within(lands, c) || s.day && !known(g, v.n, c) || !free(g, c)) continue; let kin = 0, foe = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const o = taken.get(c + 3 * (b * M + a)); if (o === undefined) continue; if (o !== v.n) foe++; else if (Math.abs(a) + Math.abs(b) === 1) kin++; }
      if (foe) continue; const f = rich(s, c); if (f <= 200) continue; if ((r ||= reach(g, v.cell, v.n, { limit: roam }).cost)[c] > roam) continue;
      const ring = lands.reduce((a, d) => Math.min(a, far(d.cell, c) + (d.r < 10 ? 6 : 0)), 99), score = f / 6 - ring * RULE.court - r[c] * .8 + Math.min(2, kin) * 8 + random(g) * 8;
      if (!best || score > best.score) best = { cell: c, score };
    }
    return best;
  }
  // 村を作る場所の指定。c は区画の角。だめな理由か null を返す
  function plotSite(g, n, c) {
    if (!known(g, n, c)) return '霧の中です。近くに村を作るか、部隊を進めると見えるようになります';
    if (!free(g, c)) return 'ここには作れません。平地、丘、森の空いた区画を選んでください';
    const near = k => Math.min(999, ...g.s.villages.filter(k).map(v => dist(v.cell, c)));
    if (near(() => true) < 3) return 'もう村があります'; if (near(v => v.n !== n) < 6) return '敵の村に近すぎます';
    const h = home(g, n); if (!h || !(reach(g, h.cell, n).cost[c] < 1e9)) return '城から歩いて行けません。川なら橋を架けてください';
    return null;
  }
  // 「村を作る」で指定した場所へ、近い村からすぐに人を出す。満員の村が自分で探すより先に行う
  function stepPlots(g, n) {
    const s = g.s; if (!n.plots?.length || !s.day) return;
    const mine = s.villages.filter(v => v.n === n.id), h = home(g, n.id); n.plots = n.plots.filter(c => free(g, c) && !s.villages.some(v => dist(v.cell, c) < (v.n === n.id ? 3 : 6))); if (!h) return;
    const cost = Float64Array.from(reach(g, h.cell, n.id).cost), going = new Set(s.units.filter(u => u.kind === 'settler' && u.n === n.id).map(u => u.trail.at(-1))), near = c => Math.min(...mine.map(v => dist(v.cell, c))), sent = new Set();
    for (const c of n.plots.filter(c => cost[c] < 1e9 && !going.has(c)).sort((a, b) => near(a) - near(b))) {
      // 直線の近さではなく、橋を通って実際に歩く道のりで、いちばん早く着ける村を選ぶ
      if (n.gold < feeOf(g, n.id, 'village', RULE.villageCost)) break;       // お金がたまるまで待つ
      const from = reach(g, c, n.id).cost, walk = v => from[v.cell] - (isFull(v) ? 6 : 0), v = mine.filter(v => !sent.has(v) && v.pop > Math.max(25, v.cap * .4) && !v.siege && v.happy > RULE.gloom && from[v.cell] < 1e9).sort((a, b) => walk(a) - walk(b))[0], p = v && path(g, v.cell, c, n.id);
      if (p?.length && alive(g, p) >= .3) { sent.add(v); settle(g, n, v, p); }   // 着くまでにほとんど倒れる遠さなら、近くに村か道路ができるまで待つ
    }
  }
  // 兵舎を囲む村: 兵舎(駐屯地)のすぐ外を、道の1マスをはさんで1周する。細い道の上にも建ち、道は村を通り抜ける。空いている所へ、歩いて行ける近い村から1組ずつ出す。費用は開拓費から
  function campRing(g, b) {
    const R = campFar(b), l = [], x = X(b.cell), y = Y(b.cell), k = Math.ceil(R) + 4;
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
      const u = x + i, v = y + j, q = Math.max(Math.abs(i), Math.abs(j)); if (u < 1 || v < 1 || u >= M - 3 || v >= M - 3 || q < 3 || (R ? Math.hypot(i - .5, j - .5) > R + 3.4 : q > 3)) continue;
      const c = v * M + u; if (R && LOT.some(d => inCamp(b, c + d, R + .9))) continue; l.push([c, (i % 3 ? 1 : 0) + (j % 3 ? 1 : 0) + Math.hypot(i, j) / 10]);
    }
    return l.sort((p, q) => p[1] - q[1]).map(o => o[0]);
  }
  function stepRings(g) {
    const s = g.s; for (const b of s.barracks) {
      const n = s.nations[b.n]; if (b.build || b.move || b.ringAt > s.day || !n.alive || (n.till || 0) < feeOf(g, n.id, 'village', RULE.villageCost)) continue;
      const ends = s.units.filter(u => u.kind === 'settler' && u.path.length).map(u => [u.path.at(-1), u.n]), near = [...s.villages.map(v => [v.cell, v.n]), ...ends].filter(o => dist(o[0], b.cell) < 24);
      if (ends.some(o => o[1] === b.n && dist(o[0], b.cell) <= campFar(b) + 5)) continue;   // 1つの兵舎に、1度に1組
      const open = campRing(g, b).filter(c => free(g, c, true) && known(g, b.n, c) && !near.some(o => dist(o[0], c) < (o[1] === b.n ? 3 : 7))); if (!open.length) continue;
      const from = reach(g, b.cell, b.n).cost, v = s.villages.filter(v => v.n === b.n && v.pop > Math.max(25, v.cap * .4) && !v.siege && v.happy > RULE.gloom && from[v.cell] < 1e9).sort((p, q) => from[p.cell] - from[q.cell])[0]; let sent = false;
      if (v) for (const c of open.slice(0, 4)) { const p = path(g, v.cell, c, b.n); if (p?.length && alive(g, p) >= .3) { const w = v.wait; settle(g, n, v, p, true); s.units.at(-1).ring = true; v.wait = w; sent = true; break; } }
      // 遠くて住民が着けない兵舎では、駐留している兵士の16人が最初の村を作る
      const u = !sent && !near.some(o => o[1] === b.n && dist(o[0], b.cell) <= campFar(b) + 5) && campMen(g, b) >= 60 && troops(g, b).filter(u => !u.path.length && !u.fight && !u.job && u.men >= 40 && dist(u.cell, b.cell) <= campFar(b) + 2).sort((p, q) => q.men - p.men)[0], c = u && open.find(c => path(g, u.cell, c, b.n)?.length);
      if (c) { const p = path(g, u.cell, c, b.n); u.men -= 16; n.till -= feeOf(g, n.id, 'village', RULE.villageCost); s.units.push({ id: s.next++, kind: 'settler', n: b.n, cell: u.cell, men: 16, path: p, trail: [u.cell, ...p], prog: 0, from: 0, troop: true, ring: true }); }
      else if (!sent) b.ringAt = s.day + 40;   // 空き地はあるのに、だれも着けない。毎日は調べず、40日休む
    }
  }
  const sizeOf = (g, n) => g.s.villages.reduce((k, v) => k + (v.n === n), 0);
  function settle(g, n, v, p, own = false) {                        // 村から住民を送り出す
    const s = g.s, men = Math.min(RULE.group, Math.max(12, v.pop * .25)), size = sizeOf(g, n.id);
    n[own ? 'till' : 'gold'] -= feeOf(g, n.id, 'village', RULE.villageCost); v.pop -= men; v.wait = (20 + size * RULE.scout) * (courtFar(g, n.id, v.cell) <= 20 ? .7 : 1.1) * Od.power(g, n.id, 'wait');     // 国が大きいほど、次の土地を探すのに日数がかかる。王族の近くの村は早い
    s.units.push({ id: s.next++, kind: 'settler', n: v.n, cell: v.cell, men, path: p, trail: [v.cell, ...p], prog: 0, from: v.id });
  }
  function royalBoost(g, n, cell) {
    let b = 0;
    for (const r of g.s.royals) if (r.alive && r.n === n && r.at === 'village') {
      const c = royalCell(g, r), d = Math.hypot(X(c) - X(cell), Y(c) - Y(cell));
      if (d <= RULE.royalRange) b += 22 * r.power * (1 - d / (RULE.royalRange * 1.5));
    }
    return Math.min(45, b);
  }
  const seatGap = (g, v, h) => { let d = dist(h.cell, v.cell); if (d > 20) for (const o of g.s.villages) if (o.keep && o.n === v.n) d = Math.min(d, dist(o.cell, v.cell)); return d; };
  // 広場: 作った村と、まわり fairFar マスの自国の村の幸福が上がる。重なっても1つ分。場所は1日に1回だけ集める
  const fairs = g => { if (g.fairDay !== g.s.day) { g.fairDay = g.s.day; g.fairs = g.s.nations.map(() => []); for (const v of g.s.villages) if (v.fair) g.fairs[v.n].push(v.cell); } return g.fairs; };
  const byFair = (g, v) => { const l = fairs(g)[v.n]; if (l.length) for (const c of l) if (far(c, v.cell) <= RULE.fairFar) return true; return false; };
  function fairSite(g, v, n = 0) { return !v || v.n !== n ? '自分の村ではありません' : v.fair ? 'ここには、もう広場がある' : v.siege ? '攻められている' : !courted(g, v) ? '王たちの影響範囲の外' : g.s.villages.some(o => o.n === n && o.fair && far(o.cell, v.cell) < RULE.fairGap) ? `別の広場が近い。${RULE.fairGap}マス離す` : ''; }
  const fairFee = g => price(g, RULE.fairCost);
  function makeFair(g, id, n = 0) {
    const v = village(g, id), e = fairSite(g, v, n), N = g.s.nations[n], fee = fairFee(g); if (e) return e; if (N.gold < fee) return short(g, fee);
    N.gold -= fee; v.fair = 1; g.fairDay = -1; g.shared = g.s.villages.reduce((k, o) => k + (o.n === n && far(o.cell, v.cell) <= RULE.fairFar), 0); return null;
  }
  // 祭り: お金を払うと、国じゅうの幸福がすぐ上がり、約50日で半分に戻る。費用は住民の数で決まる
  const feteFee = n => Math.max(150, Math.round((n.pop || 0) * slack(n) * RULE.feteFee / 10) * 10), feteWait = (g, n) => Math.max(0, (n.feteAt || 0) - g.s.day);
  function holdFete(g, n) {
    const fee = feteFee(n), w = feteWait(g, n); if (w) return `次の祭りまで、あと${w}日`; if (n.gold < fee) return short(g, fee);
    n.gold -= fee; n.feteAt = g.s.day + RULE.feteDays; const k = RULE.fete * slack(n); n.fete = (n.fete || 0) + k; for (const v of g.s.villages) if (v.n === n.id) v.happy = Math.min(100, v.happy + k);
    if (!n.id) joy(g, home(g, 0)?.cell, k); return null;
  }
  const joy = (g, cell, k) => { (g.joys ||= []).push([cell, k]); if (g.joys.length > 30) g.joys.shift(); };
  // コンピュータの国: 落ちこんだときに祭りを開き、余裕があれば、村の多い所に広場を作る
  function please(g, n) {
    if (n.art >= 2 && !feteWait(g, n) && n.gold > feteFee(n) * 2 + 150) { let a = 0, k = 0; for (const v of g.s.villages) if (v.n === n.id) { a += v.happy; k++; } if ((n.grief || 0) > 6 || k && a / k < 45) holdFete(g, n); }
    if (n.art < 4 || n.gold < fairFee(g) * 2 + 300 || (n.fairAt || 0) > g.s.day) return; n.fairAt = g.s.day + 120;
    let best = null, bk = 5; const l = g.s.villages.filter(v => v.n === n.id); for (const v of l) { let k = 0; for (const o of l) if (far(o.cell, v.cell) <= RULE.fairFar) k++; if (k > bk && !fairSite(g, v, n.id)) { bk = k; best = v; } } if (best) makeFair(g, best.id, n.id);
  }
  // 幸福の内訳: 住民の数で重みをつけた平均。情勢に出す
  function moods(g, id = 0) {
    const n = g.s.nations[id], h = home(g, id), o = { base: 76, tax: -n.tax * 1.5, draft: -n.draft * 1.1, royal: 0, fair: 0, peace: n.peace || 0, glory: n.glory || 0, fete: n.fete || 0, far: 0, grief: -(n.grief || 0), debt: n.gold < 0 ? -(4 + 12 * debt(n)) : 0 }; let p = 0, now = 0, want = 0;
    for (const v of g.s.villages) if (v.n === id) { p += v.pop; now += v.happy * v.pop; want += wantedHappy(g, v) * v.pop; o.royal += royalBoost(g, id, v.cell) * v.pop; if (byFair(g, v)) o.fair += RULE.fair * v.pop; if (h) o.far -= clamp((seatGap(g, v, h) - 20) * .5, 0, 24) * v.pop; }
    p ||= 1; for (const k of ['royal', 'fair', 'far']) o[k] /= p; return { parts: o, now: now / p, want: want / p };
  }
  const wantedHappy = (g, v) => {
    const n = g.s.nations[v.n], h = home(g, v.n), far = h ? clamp((seatGap(g, v, h) - 20) * .5, 0, 24) : 0;   // 城から遠い村ほど治めにくい。王たちが去った城も数える
    return clamp((n.order !== Od.VOID ? 1 : holed(g, v.n) ? Od.POWER[Od.VOID].broken : Od.POWER[Od.VOID].calm) * (76 - far - n.tax * 1.5 - n.draft * 1.1 + royalBoost(g, v.n, v.cell) - (n.gold < 0 ? 4 + 12 * debt(n) : 0) - (n.grief || 0) + (n.glory || 0) + (n.peace || 0) + (n.fete || 0) + (byFair(g, v) ? RULE.fair : 0)), 0, 100);
  };
  // すべての軍が守りモードで、攻めの命令も出していない
  const guarding = (g, n) => bases(g, n.id).every(b => b.ref.mode === 'defend' && !b.ref.raid);
  const debt = n => n.gold < 0 ? Math.min(1, -n.gold / RULE.debt) : 0;   // 借金の重さ 0〜1。重いほど幸福と士気が下がり、兵士が逃げる
  const slack = n => Math.min(1, Math.sqrt(RULE.crowd / Math.max(1, n.pop || 0)));   // 国の住民が crowd 人を超えると、幸福の上がり方が緩やかになる。4倍で半分。下がる速さは変わらない
  const tempo = g => g.tempo ?? RULE.tempo;               // 町の発展の工事の速さ。g.tempo は、ステージの前に敵国を育てるときだけ使う
  const landRate = n => 1.4 - .008 * n.lean;            // 土地の工事と分村の速さ。生産に寄せるほど遅い
  const growth = h => clamp((h - RULE.gloom) / 40, -.5, 2);      // 幸福による人口の伸び。60で1倍、100で2倍、20を下回ると減る
  // 負け戦: その国の幸福がすぐ下がり、しばらく戻らない。k は国の兵のうちどれだけを失ったかで決まる
  function defeat(g, id, k, cell) {
    const n = g.s.nations[id]; if (!n.alive) return; k = Math.min(k, RULE.grief - (n.grief || 0)); if (k <= 0) return;
    n.grief = (n.grief || 0) + k; for (const v of g.s.villages) if (v.n === id) v.happy = Math.max(0, v.happy - k);
    if (!id) { (g.woes ||= []).push([cell, k]); if (g.woes.length > 30) g.woes.shift(); }
  }
  // 自国の村の近くで敵の部隊を倒すか、敗走させるか、引き上げさせると、守った国の幸福が上がり、しばらく続く。同じ部隊では60日に1回まで
  function repel(g, u, by) {
    const n = g.s.nations[by]; if (!n?.alive || by === u.n || g.s.day - (u.praise ?? -99) < 60) return; if (!g.s.villages.some(v => v.n === by && dist(v.cell, u.cell) <= RULE.near)) return;
    u.praise = g.s.day; const all = armies(g, by).reduce((a, o) => a + o.men, 0), k = Math.min(clamp((u.men + u.hurt / CARE.share) / Math.max(60, all) * 12, 1, 5), RULE.glory - (n.glory || 0)) * slack(n); glorify(g, by, k, u.cell);
  }
  function glorify(g, by, k, cell) { if (k <= 0) return; const n = g.s.nations[by]; n.glory = (n.glory || 0) + k; for (const v of g.s.villages) if (v.n === by) v.happy = Math.min(100, v.happy + k); if (!by) joy(g, cell, k); }
  // 敵の村か城を落とすと、国じゅうがわく。撃退の喜びと合わせて glory まで
  const triumph = (g, by, k, cell) => { const n = g.s.nations[by]; if (n?.alive) glorify(g, by, Math.min(k, RULE.glory - (n.glory || 0)) * slack(n), cell); };
  const beaten = (g, u, by) => { repel(g, u, by); if (u.shame) return; u.shame = true; const all = armies(g, u.n).reduce((a, o) => a + o.men, 0); defeat(g, u.n, clamp((u.men + u.hurt / CARE.share) / Math.max(60, all) * 25, .5, 8), u.cell); };
  function stepVillage(g, v) {
    const s = g.s, n = s.nations[v.n]; if (Od.stepTurn(v) && (v.level > topOf(v) && (v.level = topOf(v), v.build = 0, claim(g), v.pop = Math.min(v.pop, v.cap)), true)) say(g, v.n, `征服した${STAGE[v.level]}が、すっかり${n.name}の町並みになった`, v.cell);
    { const k = wantedHappy(g, v) - v.happy; v.happy += k * .02 * (k > 0 ? slack(n) : 1); }
    const quick = linked(g, v) ? Od.POWER[Od.ORBIS].link.grow : 1, room = 1 - v.pop / v.cap, f = growth(v.happy), born = v.pop * RULE.born * (f < 0 ? f : room < 0 ? room : Math.min(1, room * 1.5) * f);
    v.pop = Math.max(4, v.pop + (born > 0 ? born * quick * (v.build ? RULE.slow : 1) * bustle(v, 'born') : born));
    // 幸福が低いままだと、住民が去り、町は1つ前の段階に戻る。持ち直すと、数えた日数は倍の早さで減る
    if (v.happy < RULE.gloom && v.level > 1) {
      v.sad = (v.sad || 0) + 1;                            // この間は工事も進まない
      if (v.sad >= RULE.ruin) { v.sad = 0; v.build = 0; v.level--; claim(g); v.pop = Math.min(v.pop, v.cap); say(g, v.n, `${n.name}の${v.castle ? '城下' : '村'}がさびれ、${STAGE[v.level]}に戻った`, v.cell); }
    } else if (v.sad) v.sad = Math.max(0, v.sad - 2);
    if (v.build && !v.siege && v.happy >= RULE.gloom && (v.build -= landRate(n) * quick * bustle(v, 'build') * tempo(g)) <= 0) { v.build = 0; v.level++; v.happy = Math.min(100, v.happy + RULE.cheer * slack(n)); claim(g); say(g, v.n, `${n.name}の${v.castle ? '城下' : '村'}が${STAGE[v.level]}に発展した`, v.cell); }
    travel(g, v);
    // 徴兵: 国全体の兵の割合が目標に届くまで、村から少しずつ出る。住民が少ない村からは取らない
    if (v.happy > 18 && n.short > 0 && (n.id || n.gold > RULE.broke) && v.pop > Math.max(25, v.cap * .45)) {
      const k = v.pop * .0045; v.pop -= k; v.levy += k;
      if (v.levy >= 20) { const u = army(g, v.n, v.cell, v.levy); v.levy = 0; s.units.push(u); muster(g, u); }
    }
    // 土地開発: 満員になった村は、それぞれ自分のまわりを探索し、空いた土地に新しい村を作る。土地がなければ、近くの森と沼を開拓する
    if ((v.wait -= landRate(n)) <= 0) {
      v.wait = 4;
      if (isFull(v) && v.happy > RULE.gloom && !v.siege && !(s.easy && v.n && sizeOf(g, v.n) >= 60) && !(v.n && sizeOf(g, v.n) >= 150)) {
        if (n.plots?.length) { const w = v.wait; stepPlots(g, n); if (v.wait !== w) return; }   // 「村を作る」の指定が先
        if ((n.till || 0) < feeOf(g, n.id, 'village', RULE.villageCost)) { v.wait = 8; return; }   // 自動の村作りは、開拓費から払う。たまるまで待つ
        const at = site(g, v), p = at && path(g, v.cell, at.cell, v.n); if (p?.length && alive(g, p) >= .8) return settle(g, n, v, p, true);
        v.wait = plow(g, n, v) ? 60 : 90;
      }
    }
    if (v.id % 30 === s.day % 30 && isFull(v) && !v.siege) plow(g, n, v);   // 森と沼の開拓は、収入から取り分けたお金で進める
  }
  function plow(g, n, v) {
    if (v.stony > g.s.day) return false;                             // 村のまわりの森と沼を平地にする。開拓費がたまった分だけ
    const s = g.s, budget = n.till || 0; if (n.idle || budget < price(g, 60) || s.units.reduce((k, u) => k + (u.kind === 'worker' && u.n === n.id && !!u.auto && !u.done), 0) >= RULE.teams) return false;
    const lands = domains(g, n.id); if (!within(lands, v.cell, 8)) return false; const l = [], x = X(v.cell), y = Y(v.cell); let left = budget;
    for (let b = -5; b <= 6; b++) for (let a = -5; a <= 6; a++) { const c = (y + b) * M + x + a; if (x + a >= 0 && x + a < M && y + b >= 0 && y + b < M && CLEAR[s.terr[c]] && within(lands, c) && canClear(g, n.id, c)) l.push(c); }
    const ringOf = c => lands.reduce((k, d) => Math.min(k, far(d.cell, c)), 99) + far(c, v.cell) * .5;   // 居住地に近い所から
    l.sort((a, b) => ringOf(a) - ringOf(b) || CLEAR[s.terr[a]].cost - CLEAR[s.terr[b]].cost);
    const pick = []; for (const c of l) { const k = price(g, CLEAR[s.terr[c]].cost); if (pick.length < RULE.plow && k <= left) { pick.push(c); left -= k; } }
    const p = pick.length && path(g, v.cell, pick[0], n.id, { limit: 60 }); if (!p || p.length > 25) { v.stony = s.day + 120; return false; }
    const fund = budget - left; n.till -= fund; v.pop -= 10;
    s.units.push({ id: s.next++, kind: 'worker', n: n.id, cell: v.cell, men: 10, path: p, prog: 0, from: v.id, work: 0, task: 'clear', list: pick, fund, auto: true }); return true;
  }
  // 住民の行き来: 近い自国の村を訪ねて帰る。混んだ村からすいた村へは、そのまま移り住む
  function travel(g, v) {
    const s = g.s; v.trip = (v.trip ?? 5 + v.id * 7 % 60) - 1; if (v.trip > 0) return; v.trip = 45 + Math.floor(random(g) * 45);
    if (v.siege || v.pop < 14 || s.units.reduce((k, u) => k + (u.kind === 'traveler' && u.n === v.n && !u.hub && !u.stroll), 0) >= BUSY.crowd) return;
    const near = s.villages.filter(o => o !== v && o.n === v.n && !o.siege && dist(o.cell, v.cell) <= 20).sort((a, b) => dist(a.cell, v.cell) - dist(b.cell, v.cell)).slice(0, 5); if (!near.length) return;
    const roomy = near.reduce((a, b) => a.pop / a.cap < b.pop / b.cap ? a : b), mine = v.pop / v.cap, theirs = roomy.pop / roomy.cap, move = mine - theirs > .3 && (mine > .88 || theirs < .35), to = move ? roomy : near[Math.floor(random(g) * near.length)], p = path(g, v.cell, to.cell, v.n);
    if (!p?.length || p.length > 40) return; const men = move ? Math.min(15, v.pop * .08) : 3; v.pop -= men;
    s.units.push({ id: s.next++, kind: 'traveler', n: v.n, cell: v.cell, men, path: p, prog: 0, from: v.id, to: to.id, move, rest: 0 });
  }
  // 税が城へ届く村を調べる(道が切れた村、敵にさえぎられた村からは入らない)
  function link(g) {
    const s = g.s, by = new Map(s.villages.map(v => [v.id, v.n])), spd = g.spd;
    const land = s.land, owner = new Int8Array(M * M).fill(-1), fences = Object.keys(s.fence).map(Number), q = new Int32Array(M * M); for (let c = 0; c < M * M; c++) if (land[c]) owner[c] = by.get(land[c]) ?? -1;
    for (const n of s.nations) {
      const h = n.alive && home(g, n.id); if (!h) continue;
      const seen = new Uint8Array(M * M); for (let c = 0; c < seen.length; c++) if (!spd[c] || owner[c] >= 0 && owner[c] !== n.id) seen[c] = 2;
      for (const u of s.units) if (u.kind === 'army' && u.n !== n.id) seen[u.cell] = 2;
      for (const c of fences) if (s.fence[c].n !== n.id) seen[c] = 2;
      let end = 1; q[0] = h.cell; seen[h.cell] = 1;
      let left = s.villages.reduce((k, v) => k + (v.n === n.id), 0) - 1;   // 自国の村にすべて届いたら終わる
      for (let i = 0; i < end && left > 0; i++) { const c = q[i]; if (g.at[c] >= 0 && s.villages[g.at[c]].cell === c && owner[c] === n.id && c !== h.cell) left--; for (let k = 0; k < 8; k++) {
        const d = FLAT[c * 8 + k]; if (d < 0 || seen[d] || k > 3 && corner(g, c + SIDE[k][0], c + SIDE[k][1])) continue;
        seen[d] = 1; q[end++] = d;
      } }
      for (const v of s.villages) if (v.n === n.id) v.linked = seen[v.cell] === 1;
    }
  }
  const feeOf = (g, n, k, c) => price(g, c * Od.power(g, n, k));   // 秩序ごとに違う費用
  const reachOf = (g, n, role) => RULE.domain[role] * (role === '兵舎' ? 1 : Od.power(g, n, 'reach'));
  // ORBIS の、王たちの円が2つ以上重なる所にある村
  const linked = (g, v) => { if (g.s.nations[v.n].order !== Od.ORBIS) return false; let a = -1; for (const o of g.s.royals) if (o.alive && o.n === v.n && o.at === 'village') { const h = village(g, o.ref); if (!h || h.n !== v.n || h.cell === a || far(h.cell, v.cell) > reachOf(g, v.n, o.role) + RULE.brim) continue; if (a >= 0) return true; a = h.cell; } return false; };
  // VOID の空白に敵の部隊がいるか。1日に1回だけ調べる
  function holed(g, n) { if (g.holeDay !== g.s.day) { g.holeDay = g.s.day; g.holed = {}; } return g.holed[n] ??= seatsOf(g, n).some(v => { const [x, y] = Od.hole(g, v), R = Od.RULE.hole + 1; return g.s.units.some(u => u.kind === 'army' && u.n !== n && !ally(g, u.n, n) && Math.abs(X(u.cell) + .5 - x) <= R && Math.abs(Y(u.cell) + .5 - y) <= R); }); }
  const resistOf = (g, v) => Od.power(g, v.n, 'resist') * (linked(g, v) ? Od.POWER[Od.ORBIS].link.resist : 1);
  const taxOf = lv => 1 + RULE.levelTax * (lv - 1);     // 村の発展の段階が1つ上がるごとに、税収が1割増える
  function budget(g, n) {
    const king = g.s.royals.find(r => r.n === n.id && r.role === '王' && r.alive), h = home(g, n.id);
    const seat = king && h && king.at === 'village' && king.ref === h.id ? 1 : .5;
    let pop = 0, tax = 0, men = 0;
    for (const v of g.s.villages) if (v.n === n.id) { pop += v.pop + v.levy; if (v.linked) tax += v.pop * (.4 + .6 * clamp(v.happy / 60, 0, 1)) * taxOf(v.level); }
    for (const u of g.s.units) if (u.n === n.id) { if (u.kind === 'army') men += u.men; else pop += u.men; }
    const income = tax * n.tax / 100 * RULE.income * seat * Od.power(g, n.id, 'tax'), hard = g.s.nations.some(o => o.art), rest = income * (1 - RULE.plowShare) - men * RULE.upkeep, office = n.id ? 0 : Math.max(0, Math.min(income * Math.min(RULE.officeMax, pop / RULE.office) * (hard ? 1 : .5), rest * (hard ? .8 : .5)));   // 役所の費用: 難易度1は半分。開拓と兵士の費用を引いた残りの、8割まで (難易度1は半分まで)
    return { pop, men, income, office, spend: men * RULE.upkeep + office, seat };
  }

  /* ---------- 部隊 ---------- */
  function army(g, n, cell, men) { return { id: g.s.next++, kind: 'army', n, cell, men, morale: 60, path: [], prog: 0, job: null, rout: false, fight: 0, mission: null, work: 0, base: 0, arm: [0, 0, 0, 0], hurt: 0 }; }
  function go(g, u, to, job = null) {
    const near = job && job.type !== 'merge';          // 工事は隣のマスから
    let p;
    if (near && terrain(g, to) === T.RIVER) {
      p = null; const r = reach(g, u.cell, u.n); let best = Infinity, at = -1;
      for (const [d] of neighbours(to)) if (r.cost[d] < best) { best = r.cost[d]; at = d; }
      if (at >= 0) p = path(g, u.cell, at, u.n);
    } else p = path(g, u.cell, to, u.n);
    if (!p) return false;
    u.path = p; u.prog = 0; u.job = job; u.work = 0; u.goal = to; u.levy = u.levy && to === baseCell(g, u); return true;
  }
  // 兵の集まる所: 本城(王の軍、id 0)、王子の軍、王族の軍、できあがった兵舎。ref に攻守モードと配置を持つ
  const bases = (g, n) => { const h = home(g, n), o = h ? [{ id: 0, cell: h.cell, ref: g.s.nations[n] }] : []; if (!n && h) seats(g, o, h); for (const b of g.s.barracks) if (b.n === n && !b.build) o.push({ id: b.id, cell: b.cell, ref: b }); return o; };
  function seats(g, o, h) {                            // 王子と王族の軍はいつもある。拠点はその人の城で、自分の城がないときと、城ができるまでは本城。設定は人に付くので、城を移しても引き継ぐ
    const N = g.s.nations[0], own = v => v && !v.n && v.keep;
    for (const r of g.s.royals) if (r.n === 0 && r.alive && r.role !== '王') {
      const b = r.base ||= { mode: N.mode, form: N.form }, v = r.at === 'village' && village(g, r.ref); if (own(v)) b.v = v.id; const w = b.v === undefined || b.v === h.id ? h : village(g, b.v);
      o.push({ id: r.id, cell: own(w) ? w.cell : h.cell, ref: b, seat: [royalName(r)] });
    }
  }
  // 本城の軍を、王、王子、王族の3つに分ける。新しい地図と、分ける前の記録の続きで1度だけ行う。兵舎へ置く割合は変えない
  function trio(g) {
    g.s.trio = 1; const N = g.s.nations[0], l = bases(g, 0); if (!N.alive || !l.length) return; const all = [N, ...l.filter(b => b.seat && !(b.ref.share > 0)).map(b => b.ref)], k = (N.share ?? RULE.share) / all.length; for (const o of all) o.share = k; allot(g, N, true);
  }
  const baseOf = (g, n, id) => bases(g, n).find(b => b.id === (id || 0));
  // なくなった拠点の部隊を、近い拠点の軍に入れる
  function regroup(g, n) {
    const all = bases(g, n.id); if (!all.length) return; for (const r of g.s.royals) if (r.n === n.id && r.base?.raid && !all.some(b => b.id === r.id)) r.base.raid = null;
    for (const u of armies(g, n.id)) if (u.base && !all.some(b => b.id === u.base)) { const to = nearBase(g, n.id, u.cell).id; if (u.hold || u.fight || u.rout) { u.base = to; u.raid = 0; u.post = -1; } else rebase(g, u, to); }
  }
  const nearBase = (g, n, cell) => bases(g, n).reduce((a, b) => !a || dist(b.cell, cell) < dist(a.cell, cell) ? b : a, null);
  const baseCell = (g, u) => (u.base && baseOf(g, u.n, u.base))?.cell ?? home(g, u.n)?.cell ?? u.cell;
  // 拠点ごとの細かい設定: 迎え撃つ範囲(マス)、攻めるのに必要な人数(相手の何%か)、1部隊の人数、攻めの命令で出す割合(%)。決めていないものは配置に合わせた標準
  const TUNE = { hunt: [4, 60, 1], roam: [10, 320, 5], odds: [80, 300, 5], size: [10, 200, 5], sortie: [10, 100, 1] };
  const tune = (o, k) => o.set?.[k] ?? { hunt: o.form === 'mass' ? 60 : 22, roam: 150, odds: o.form === 'mass' ? 115 : 140, size: o.form === 'ring' ? 20 : 25, sortie: 80 }[k];
  function setShare(g, n, id, pct) {                   // 選んだ拠点をpct%にし、残りをほかの拠点へ今の比のまま分ける
    const all = bases(g, n.id), w = wants(all), me_ = all.find(b => b.id === id); if (!me_ || all.length < 2) return; const rest = 1 - w.get(me_), k = clamp(pct, 0, 100);
    const next = all.map(b => [b, b === me_ ? k : (100 - k) * (rest > .0001 ? w.get(b) / rest : 1 / (all.length - 1))]); for (const [b, v] of next) b.ref.share = v;
  }
  const shareOf = b => b.ref.share ?? RULE.share, wants = all => { const k = all.reduce((a, b) => a + shareOf(b), 0); return new Map(all.map(b => [b, k ? shareOf(b) / k : b.id ? 0 : 1])); };   // 拠点ごとの兵士の割合。全部0なら城に集める
  function muster(g, u) {                              // 新しい兵は、割り当てに足りない拠点のうち、近い所へ
    const all = bases(g, u.n), want = wants(all), mine = armies(g, u.n), men = b => mine.reduce((a, o) => a + (o !== u && o.base === b.id ? o.men : 0), 0), sum = mine.reduce((a, o) => a + o.men, 1), far = new Map(all.map(b => [b, want.get(b) ? dist(b.cell, u.cell) + (all.length > 1 ? 60 * men(b) / sum / want.get(b) : 0) : 1e6]));
    for (const b of all.sort((a, b) => far.get(a) - far.get(b))) { u.base = b.id; u.levy = true; if (go(g, u, b.cell)) return; }
    u.base = 0; u.levy = false;
  }
  // 振り分け: 割り当てより多い拠点から足りない拠点へ、近い部隊を移す。now は、兵舎の完成や割合の変更のとき。すぐに、少ない差でも移す
  function allot(g, n, now = false) {
    const all = bases(g, n.id); if (all.length < 2) return; const want = wants(all), mine = armies(g, n.id).filter(u => u.men > 0), by = id => all.find(b => b.id === id) || all[0], have = new Map(all.map(b => [b, 0])); let sum = 0;
    for (const u of mine) { const b = by(u.base); have.set(b, have.get(b) + u.men); sum += u.men; }
    const slack = now ? Math.max(4, sum * .02) : Math.max(15, sum * .06), lack = b => want.get(b) * sum - have.get(b);
    for (const to of [...all].sort((a, b) => lack(b) - lack(a))) {
      if (lack(to) < slack) continue; const r = reach(g, to.cell, n.id).cost, far = new Map(mine.map(u => [u, r[u.cell]]));
      for (const u of [...mine].sort((a, b) => far.get(a) - far.get(b))) {
        const need = lack(to), from = by(u.base), extra = -lack(from); if (need < slack) break;
        if (from === to || extra < slack || !(far.get(u) < 1e9) || u.men < 1 || u.hold || u.rout || u.fight || u.job || u.mission || u.raid || u.scout || !now && from.ref.mode === 'manual') continue;
        const k = Math.min(need, extra), o = u.men > k * 1.2 && u.men >= 16 && k >= 6 ? split(g, u, k / u.men) || u : u; if (o === u && u.men > extra + slack) continue;
        have.set(from, have.get(from) - o.men); have.set(to, have.get(to) + o.men); rebase(g, o, to.id);
      }
    }
  }
  function rebase(g, u, id) { u.base = id; u.post = -1; u.mission = null; u.raid = u.scout = 0; u.hold = false; u.queue = []; u.path = []; u.job = null; u.levy = true; if (!go(g, u, baseCell(g, u))) u.levy = false; }
  /* 武器 */
  const strong = u => u.arm.reduce((a, f, t) => a + f * ARMS[t].bonus, 1);     // arm は段階ごとの行き渡った割合
  const armed = u => u.arm.reduce((a, f) => a + f, 0);
  function supply(g, u, n) {                           // 拠点では早く、領地ではゆっくり受け取る。良い武器から配り、余った古い武器は戻す
    if (!n.tech) return; let cap = u.men * (bases(g, u.n).some(b => dist(u.cell, b.cell) <= 2) ? .2 : .03);
    for (let t = 3; t >= 0 && cap > .01; t--) {
      if (n.stock[t] < .01) continue; let hi = 0; for (let i = t; i < 4; i++) hi += u.arm[i];
      const k = Math.min(n.stock[t], u.men * (1 - hi), cap); if (k < .01) continue;
      n.stock[t] -= k; cap -= k; u.arm[t] += k / u.men;
      let over = armed(u) - 1; for (let i = 0; i < t && over > 0; i++) { const x = Math.min(over, u.arm[i]); u.arm[i] -= x; over -= x; n.stock[i] += x * u.men; }
    }
  }
  function craft(g, n) {                               // 開発と生産: 生産に寄せるほど多く作り、早く新しくなる
    const p = n.lean / 100; n.know += p * Math.sqrt(n.pop) * Od.power(g, n.id, 'know');
    if (n.tech < 4 && n.know >= ARMS[n.tech].know) { n.tech++; say(g, n.id, `${n.name}が${ARMS[n.tech - 1].name}を開発した`, home(g, n.id)?.cell); }
    n.made = 0; if (!n.tech || n.gold < 40) return;
    const t = n.tech - 1; let want = 20 + n.men * .1 - n.stock[t]; for (const u of armies(g, n.id)) want += u.men * (1 - u.arm[t]);
    n.made = clamp(n.pop * p * RULE.forge, 0, Math.max(0, want)); n.stock[t] += n.made; n.gold -= n.made * ARMS[t].cost * rise(g);
  }
  function moraleGoal(g, u) {
    const n = g.s.nations[u.n], lead = royalsAt(g, 'army', u.id).reduce((a, r) => a + r.power, 0);
    const near = royalBoost(g, u.n, u.cell) > 8 ? 10 : 0, own = village(g, g.s.land[u.cell])?.n === u.n ? 35 : 0;   // 自国の領地では士気が80前後まで上がる
    return clamp(45 + Math.min(45, 28 * lead) + near + own + (resting(g, u) ? 10 : 0) - (n.gold < 0 ? 8 + 32 * debt(n) : 0), 0, 100);
  }
  const resting = (g, u) => !u.path.length && g.s.barracks.some(b => b.n === u.n && !b.build && dist(b.cell, u.cell) <= 4);
  // 自国の兵舎の中(2×2マス)にいる兵士は、人数も士気も減らない。攻められると、代わりに兵舎が傷む
  const inside = (g, u) => { const b = g.bar.get(u.cell); return b && b.n === u.n && !b.build ? b : null; };
  const garrison = (g, b) => armies(g, b.n).reduce((k, u) => k + (inside(g, u) === b ? u.men : 0), 0);
  function batter(g, b, u) {                           // 兵舎を崩す。100で壊れ、中の兵士は守りを失う。中の兵士が多いほど崩れにくい
    b.siege = (b.siege || 0) + clamp(u.men / 40, .2, 3) * 2.5 / (RULE.tough + Math.min(5, garrison(g, b) / RULE.stand)); b.seen = g.s.day; u.fight = 4; u.foe = u.cell;
    if (b.siege >= 100) { say(g, u.n, `${g.s.nations[u.n].name}が${g.s.nations[b.n].name}の兵舎を壊した`, b.cell); razeBarrack(g, b.id); }
  }
  // 手当ての良さ: 自国の領地にいれば受けられ、村の段階が高いほど良い。兵舎のそばは小さな町と同じ
  const care = (g, u) => { const v = village(g, g.s.land[u.cell]); return Math.max(v && v.n === u.n && !v.siege ? v.level : 0, resting(g, u) ? 5 : 0); };
  const ownLand = (g, u) => village(g, g.s.land[u.cell])?.n === u.n;
  const wild = (g, c) => !g.road[c] && !g.s.bridge[c] && g.at[c] < 0, rough = (g, c) => wild(g, c) && WEAR[terrain(g, c)] + clime(g).wear > 0;
  const armies = (g, n) => g.s.units.filter(u => u.kind === 'army' && (n === undefined || u.n === n));
  const narrow = (g, c) => { if (g.s.bridge[c] || terrain(g, c) === T.FORD) return true; let k = 0; for (const [d] of neighbours(c)) if (canStep(g, c, d)) k++; return k <= 4; };
  // 敵の戦略(ステージ): 1 のんびり、2 用心深い、3 すきを突く、4 同盟、5 名将。grace: プレイヤーを攻め始める日、siege: 都を狙い始める日、rest: 次の遠征までの日数、edge: 攻めるのに要る兵力の倍率
  const WIT = { grace: [0, 2000, 900, 600, 500, 350], siege: [0, 4000, 2600, 2000, 1600, 1100], rest: [150, 300, 150, 130, 120, 90], edge: [1.5, 2.4, 1.6, 1.45, 1.35, 1.25] };
  // 敵の好戦の度合い art (ステージの難易度2〜10、なしは0)。高いほど早く、間を置かず、少ない兵力の差でも攻める。wit の値より控えめにはならない
  const ART = { grace: [750, 45], siege: [2300, 140], rest: [105, 7], edge: [1.5, .025] }, mood = (n, k) => n.art ? Math.min(WIT[k][n.wit || 0], ART[k][0] - ART[k][1] * n.art) : WIT[k][n.wit || 0];
  const ally = (g, a, b) => a !== b && a > 0 && b > 0 && g.s.nations[a].wit >= 4 && g.s.nations[b].wit >= 4;   // 同盟: 敵国どうしは戦わない
  // すき: プレイヤーの兵の45%以上が、どの城からも遠くへ出ている
  function gap(g) { if (g.gapDay === g.s.day) return g.gapNow; g.gapDay = g.s.day; const seats = g.s.villages.filter(v => !v.n && (v.castle || v.keep)); let all = 0, out = 0; for (const u of armies(g, 0)) { all += u.men; if (!seats.some(v => dist(v.cell, u.cell) < 26)) out += u.men; } return g.gapNow = all > 60 && out > all * .45; }
  const hostile = (g, u) => armies(g).filter(o => o.n !== u.n && !ally(g, o.n, u.n) && dist(o.cell, u.cell) <= 1 && (o.cell === u.cell || canStep(g, u.cell, o.cell) || canStep(g, o.cell, u.cell)));
  function fenceGuard(g, u) { let k = 1; if (g.fenced) for (const c of [u.cell, ...neighbours(u.cell).map(o => o[0])]) { const f = g.s.fence[c]; if (f && f.n === u.n) k = Math.max(k, FENCE[f.lv].guard); } return k; }
  function power(g, a, b) {                            // a が b に1日で与える損害
    const men = Math.min(a.men, narrow(g, a.cell) || narrow(g, b.cell) ? RULE.narrow : RULE.front);
    const dh = g.H[a.cell] - g.H[b.cell], high = dh > .025 ? 1.2 : dh < -.025 ? .8 : 1;
    const v = villageAt(g, b.cell), yard = g.yard[b.cell], wood = fenceGuard(g, b), in_ = yard && yard.n === b.n && !inWall(yard, a.cell) ? shield(yard) : 1;   // 城壁の外から内を攻めると不利
    const wall = (v && v.n === b.n ? (1.25 + .05 * bastion(v)) : 1) * in_ * wood;
    return men * RULE.hit * (inside(g, a) ? RULE.fort : 1) * (.4 + a.morale / 100) * high * strong(a) / Math.sqrt(strong(b)) / (guard(g, b.cell) * wall) * (g.s.nations[b.n].soft || 1);   // soft: ステージの難しさ。敵国の兵がもろくなる倍率
  }
  const hurtBy = (g, u, n) => { u.hitBy = n; u.hitDay = g.s.day; };
  function killUnit(g, u, by) {
    if (by < 0 && u.hitBy !== undefined && g.s.day - u.hitDay <= 12) by = u.hitBy;   // 矢や城壁で弱って倒れたときは、弱らせた国の手柄
    if (u.kind === 'army' && by >= 0 && by !== u.n && g.s.nations[by].alive) { g.s.nations[by].gold += RULE.bounty; if (!by) { (g.gains ||= []).push(u.cell); if (g.gains.length > 30) g.gains.shift(); } }   // 敵の部隊を倒すとお金が入る
    if (u.kind === 'army' && by >= 0 && by !== u.n) beaten(g, u, by);
    if (u.task === 'barrack' && !u.done) razeBarrack(g, u.ref); if (u.task === 'move' && !u.done) unmove(g, u.ref);
    u.men = 0;
    for (const r of royalsAt(g, u.kind === 'royal' ? 'road' : 'army', u.id)) {
      const h = home(g, r.n);
      if (u.kind === 'army' && h && random(g) < .5) {
        const e = { id: g.s.next++, kind: 'royal', n: r.n, cell: u.cell, men: 1, path: path(g, u.cell, h.cell, r.n) || [], prog: 0, to: { at: 'village', ref: h.id } };
        if (e.path.length) { g.s.units.push(e); r.at = 'road'; r.ref = e.id; say(g, r.n, `${g.s.nations[r.n].name}の${royalName(r)}が戦場から逃れた`, u.cell); continue; }
      }
      loseRoyal(g, r, by, u.cell);
    }
  }
  // 捕らえた王たち: 3000日たつと、捕らえた国の王族になり、費用を払うと城を構えられる
  function hold(g, r, by) { if (!(by >= 0) || by === r.n || !g.s.nations[by].alive) return; r.held = { by, day: g.s.day }; if (!by) g.begun = `${g.s.nations[r.n].name}の${royalName(r)}を捕らえました。${RULE.captive}日たつと、味方の王族になります`; }
  function serve(g) { for (const r of g.s.royals) if (r.held && g.s.day - r.held.day >= RULE.captive) { const by = r.held.by; if (birth(g, by, r)) { delete r.held; r.served = 1; } } }
  function loseRoyal(g, r, by, cell) {
    if (!r.alive) return;
    r.alive = false; const n = g.s.nations[r.n]; hold(g, r, by);
    say(g, r.n, `${n.name}の${royalName(r)}が${by >= 0 ? g.s.nations[by].name + 'に' : ''}捕らえられた`, cell);
    const rest = g.s.royals.filter(o => o.n === r.n && o.alive);
    if (!rest.length) return fall(g, n, by);
    if (r.role === '王') {
      const heir = rest.find(o => o.role === '王子') || rest[0]; heir.role = '王'; heir.power = 1.5; delete heir.fresh;
      for (const v of g.s.villages) if (v.n === r.n) v.happy = Math.max(0, v.happy - 25 * Od.power(g, r.n, 'heir'));
      for (const u of armies(g, r.n)) if (!inside(g, u)) u.morale = Math.max(20, u.morale - 20 * Od.power(g, r.n, 'heir'));
      say(g, r.n, `${n.name}で王位が継がれた。国がしばらく揺らぐ`, cell);
    }
  }
  function fall(g, n, by) {
    if (!n.alive) return; n.alive = false;
    say(g, n.id, `${n.name}が滅びた`, home(g, n.id)?.cell);
    for (const r of g.s.royals) if (r.n === n.id) { if (r.alive && r.role === '王') hold(g, r, by); r.alive = false; }
    for (const r of g.s.royals) if (r.held?.by === n.id) { if (by >= 0 && g.s.nations[by].alive) r.held.by = by; else delete r.held; }   // 捕らえていた王たちは、滅ぼした国へ移る
    for (const u of g.s.units) if (u.n === n.id) u.men = 0;
    g.s.barracks = g.s.barracks.filter(b => b.n !== n.id); relics(g.s); g.fenced = Object.keys(g.s.fence).length > 0;
    const w = by >= 0 && g.s.nations[by].alive ? by : -1;
    if (w >= 0) { g.s.nations[w].gold += Math.max(0, n.gold); for (const v of g.s.villages) if (v.n === n.id) { Od.seize(g, v, w); v.castle = false; v.keep = v.raise = v.wear = 0; v.happy = 30; v.levy = 0; v.siege = 0; delete v.from; delete v.fair; } }
    else g.s.villages = g.s.villages.filter(v => v.n !== n.id);
    claim(g); link(g);
    const left = g.s.nations.filter(o => o.alive);
    if (!g.s.nations[0].alive) g.s.over = 'lose'; else if (left.length === 1) g.s.over = 'win';
  }
  // 攻め落とされた村は消えて空き地に戻る。城は取った国のものになる。城は崩れてふつうの町に戻り、町並みは取った国の秩序へ少しずつ入れ替わる
  function capture(g, v, u) {
    const old = g.s.nations[v.n], wasCastle = v.castle, seat = v.castle || v.keep > 0, held = royalsAt(g, 'village', v.id), ache = linked(g, v) ? Od.POWER[Od.ORBIS].link.fall : 1;
    say(g, u.n, `${g.s.nations[u.n].name}が${old.name}の${seat ? '城を征服した' : '村を滅ぼした'}`, v.cell);
    delete v.from; if (!seat) { g.s.villages.splice(g.s.villages.indexOf(v), 1); for (const k in g.s.roads) if (k.split('-').includes(String(v.id))) delete g.s.roads[k]; g.s.walls = g.s.walls.filter(w => w.id !== v.id); v.pop = v.siege = 0; claim(g); }
    else { g.s.walls = g.s.walls.filter(w => w.id !== v.id); v.pop = Math.max(6, v.pop * Od.RULE.sack); v.siege = v.build = v.levy = v.keep = v.raise = v.wear = 0; v.by = -1; v.castle = false; v.happy = 30; Od.seize(g, v, u.n); claim(g); }
    triumph(g, u.n, seat ? RULE.winSeat : RULE.win, v.cell); delete v.fair; g.fairDay = -1;
    if (wasCastle) { const loot = Math.max(0, old.gold) * .5; old.gold -= loot; g.s.nations[u.n].gold += loot; }
    held.sort((a, b) => (a.role === '王') - (b.role === '王')).forEach(r => loseRoyal(g, r, u.n, v.cell));
    if (!old.alive) return;
    if (wasCastle && g.s.stage && old.id) { say(g, old.id, `都が落ち、${old.name}が降伏した`, v.cell); return fall(g, old, u.n); }   // ステージ: 都の城が落ちた敵国は降伏する
    defeat(g, old.id, (wasCastle ? 12 : 4) * ache, v.cell); old.grudge = u.n; old.grudgeTill = g.s.day + 300; u.raids = (u.raids || 0) + 1; u.since = g.s.day;
    if (wasCastle) {                                   // 王族が残っていれば、いちばん大きい村へ遷都
      const next = g.s.villages.filter(o => o.n === old.id).sort((a, b) => b.pop - a.pop)[0];
      if (!next) return fall(g, old, u.n);
      next.castle = true; if (!royalsAt(g, 'village', next.id).length && !next.keep) next.raise = 0; old.rally = next.cell; say(g, old.id, `${old.name}が都を移した`, next.cell);
      for (const a of armies(g, old.id)) if (!inside(g, a)) a.morale = Math.max(0, a.morale - 20);
    } else if (!g.s.villages.some(o => o.n === old.id)) return fall(g, old, u.n);
    if (old.rally === v.cell) old.rally = home(g, old.id).cell;
    claim(g); link(g);
  }
  function merge(g, big, small) {
    const s = g.s;
    big.morale = (big.morale * big.men + small.morale * small.men) / (big.men + small.men); big.men += small.men; big.hurt += small.hurt; small.was = small.men; small.men = 0; small.mergedInto = big.id;
    big.arm = big.arm.map((f, t) => (f * (big.men - small.was) + small.arm[t] * small.was) / big.men);
    big.levy = false; if (small.mission && !big.mission) big.mission = small.mission;
    for (const r of royalsAt(g, 'army', small.id)) r.ref = big.id;
    for (const e of s.units) if (e.kind === 'royal' && e.to.at === 'army' && e.to.ref === small.id) e.to.ref = big.id;
  }
  // 同じ軍で、どちらも同じ命令の下にあるときだけ合流する
  const kin = (g, a, b) => a.base === b.base && (a.raid || 0) === (b.raid || 0) && !a.scout === !b.scout && (!a.hold === !b.hold || baseOf(g, a.n, a.base)?.ref.mode === 'manual');
  function stepArmy(g, u) {
    const s = g.s, n = s.nations[u.n];
    const own = village(g, s.land[u.cell])?.n === u.n, tire = k => { u.men -= k; u.hurt += k * CARE.share; };   // 疲れて離れた兵士の一部も、領地に戻ると部隊に帰る
    const safe = inside(g, u), goal = moraleGoal(g, u); if (safe) u.morale += (100 - u.morale) * (u.fight ? .01 : .03); else u.morale += (goal - u.morale) * (u.fight ? .004 : .018 * CARE.calm[care(g, u)]);   // 兵舎の中では、士気が100まで回復する
    if (u.hurt > .05 && !u.fight) { const k = u.hurt * CARE.heal[care(g, u)] * (u.path.length ? CARE.march : 1); u.hurt -= k; u.arm = u.arm.map(f => f * u.men / (u.men + k)); u.men += k; }
    if (!own && !safe) tire(u.men * .0003 * clime(g).tire * (s.bridge[u.cell] || g.at[u.cell] >= 0 ? 1 : g.road[u.cell] ? .7 : TIRE[terrain(g, u.cell)]) * (1 + Math.min(u.men, 600) / 400));
    if (n.gold < 0) { const k = u.men * (n.id ? safe ? 0 : .0004 + .0036 * debt(n) : .0004 + RULE.unpaid * debt(n)), v = village(g, s.land[u.cell]) || home(g, u.n); u.men -= k; if (v && v.n === u.n) v.pop += k; }   // 逃げた兵士は村に戻って住民になる
    if (own || bases(g, u.n).some(b => dist(u.cell, b.cell) <= 2)) supply(g, u, n);
    if (!safe && !own && rough(g, u.cell)) { const t = terrain(g, u.cell); tire(u.men * (WEAR[t] + clime(g).wear)); u.morale = Math.max(5, u.morale - GLOOM[t] - clime(g).gloom); }
    if (u.rout && u.call !== undefined) { delete u.call; u.hold = false; }
    if (u.rout && u.morale > 38) u.rout = u.shame = false;
    if (u.fight) u.fight--;
    if (u.men < 3) return killUnit(g, u, -1);

    // 同じマスで足を止めた味方は、戦いの最中でも一つになる
    if (!u.rout && !u.path.length && !u.job && !u.queue?.length) { const o = s.units.find(o => o !== u && o.kind === 'army' && o.n === u.n && o.men >= u.men && !o.path.length && !o.job && !o.rout && o.cell === u.cell && kin(g, o, u)); if (o) return merge(g, o, u); }
    const foes = hostile(g, u);
    if (foes.length) {
      const e = foes.sort((a, b) => dist(a.cell, u.cell) - dist(b.cell, u.cell) || b.men - a.men)[0];
      const fort = inside(g, e);
      if (!u.rout && fort) { batter(g, fort, u); e.fight = 6; e.foe = u.cell; u.foe = e.cell; }
      else if (!u.rout) {
        const d = power(g, u, e) * (.8 + random(g) * .4);
        e.men -= d; e.hurt += d * CARE.share; e.morale = Math.max(0, e.morale - d / Math.max(8, e.men) * 55); e.fight = u.fight = 6; e.foe = u.cell; u.foe = e.cell; n.lost += 0; s.nations[e.n].lost += d; e.arm.forEach((f, t) => { n.stock[t] += d * f * .25; });   // 倒した敵の武器の一部を奪う
       
        if (s.stage) for (const o of foes.slice(1, 5)) if (o.men >= 3 && u.men > o.men * 1.5 && !inside(g, o)) { const k = power(g, u, o) * .7; o.men -= k; o.hurt += k * CARE.share; o.morale = Math.max(0, o.morale - k / Math.max(8, o.men) * 40); o.fight = 6; o.foe = u.cell; s.nations[o.n].lost += k; if (o.men < 3) killUnit(g, o, u.n); }   // ステージ: 大軍は、囲んできた小さな部隊とも同時に戦う
        if (e.men < 3) { killUnit(g, e, u.n); }
        else if (e.morale < 14 && !e.rout) {
          const h = s.villages.filter(v => v.n === e.n).sort((a, b) => dist(a.cell, e.cell) - dist(b.cell, e.cell)).find(v => dist(v.cell, e.cell) > 2);
          if (h && villageAt(g, e.cell)?.n !== e.n && go(g, e, h.cell)) { e.rout = true; beaten(g, e, u.n); say(g, e.n, `${s.nations[e.n].name}の兵が敗走`, e.cell); } else e.morale = 14;
        }
      }
      const mob = foes.reduce((k, f) => k + f.men, 0), into = c => { const v = c !== undefined && villageAt(g, c); return v && v.n !== u.n && !ally(g, v.n, u.n); }, press = s.stage && !u.rout && (into(u.cell) && u.men > 2 * mob || into(u.path[0]) && u.men > 3 * mob);   // ステージ: 倍を超える大軍で城や村に入れば、守備兵が残っていても攻め落とせる。3倍を超えれば、橋や門の前で足止めされずに押し入る
      if (!press) if (!u.path.length || !u.back && !u.rout && foes.some(f => dist(f.cell, u.path[0]) <= dist(f.cell, u.cell))) return;   // 離れる向きにだけ動ける
    }
    // 無防備な住民・王族を襲う
    for (const o of s.units) if (o.n !== u.n && !ally(g, o.n, u.n) && o.kind !== 'army' && o.men && dist(o.cell, u.cell) <= 1) killUnit(g, o, u.n);

    const v = villageAt(g, u.cell);
    if (v && v.n !== u.n && !ally(g, v.n, u.n) && !u.rout) {
      const militia = (v.pop * .16 + 6 + 39 * bastion(v)) * resistOf(g, v);
      if (v.by !== u.n) { v.siege = 0; v.by = u.n; delete v.from; }
      v.siege += clamp(u.men / militia, .15, 3) * (2.6 - 1.4 * bastion(v)); v.seen = s.day;
      u.men -= militia * (.009 + .003 * bastion(v)); v.happy = Math.max(0, v.happy - .3); u.fight = 4; u.foe = u.cell;
      if (u.men < 3) return killUnit(g, u, v.n);
      if (v.siege >= 100) capture(g, v, u); else shrink(g, v, u);
      return;
    }
    const b = g.bar.get(u.cell);
    if (b && b.n !== u.n && !ally(g, b.n, u.n) && !u.rout) { batter(g, b, u); return; }
    if (u.job?.type === 'fence' && dist(u.cell, u.job.cell) <= 1) u.path = [];
    if (u.path.length) return walk(g, u);
    if (u.job) return doJob(g, u);
    if (!u.rout && u.queue?.length && nextOrder(g, u)) return;
    if (u.temp) { u.temp = false; u.hold = false; }     // 任された柵作りが終わった
    u.levy = false;
    // 合流: 目的地で待つ味方と一つになる
    const o = s.units.find(o => o !== u && o.kind === 'army' && o.n === u.n && o.men && !o.path.length && !o.job && o.cell === u.cell && kin(g, o, u));
    if (o && !u.rout) {
      o.men >= u.men ? merge(g, o, u) : merge(g, u, o);
      return;
    }
    // 徴兵率を下げたら、村にいる兵は住民に戻る
    const near = v || village(g, s.land[u.cell]);
    if (!safe && u.call === undefined && near && near.n === u.n && n.short < -4 && u.men > 8 && near.pop < near.cap) { const k = Math.min(u.men * .01, 1); u.arm.forEach((f, t) => { n.stock[t] += k * f; }); u.men -= k; near.pop += k; }
  }
  // 敵の城壁や柵の内側からは、破った穴からでも簡単には出られない。囲みを抜けるまで足止めされ、兵が減る。敗走中はさらに苦しい
  const PEN = { days: [25, 10, 20, 30], loss: .01, gap: 300 };
  function pen(g, u, c) {                              // u が次に c へ動くとき、外へ出ることになる囲い。なければ null
    if (g.yard[u.cell]) for (const w of g.s.walls) if (w.n !== u.n && g.s.nations[w.n].alive && inWall(w, u.cell) && !inWall(w, c)) { const days = w.lv ? (PEN.days[w.lv - 1] * (w.lv > 1) * (1 - w.build / 100) + PEN.days[w.lv] * w.build / 100) : PEN.days[0] * w.build / 100; if (days >= 1) return { key: 'w' + w.id, n: w.n, days, name: w.lv ? FENCE[w.lv].name : '城壁' }; }
    const p = g.s.gaps?.[c]; if (!p || p.n === u.n || p.till < g.s.day || g.s.fence[c]) return null;
    let a = 1e9, b = 1e9; for (const v of g.s.villages) if (v.n === p.n) { a = Math.min(a, Math.hypot(X(v.cell) - X(u.cell), Y(v.cell) - Y(u.cell))); b = Math.min(b, Math.hypot(X(v.cell) - X(c), Y(v.cell) - Y(c))); }
    return b > a && a < 40 ? { key: 'f' + c, n: p.n, days: PEN.days[p.lv], name: FENCE[p.lv].name } : null;   // 村のほうから外へ向かうときだけ
  }
  function penned(g, u, c) {
    const p = pen(g, u, c); if (!p) return false; if (u.pen?.key !== p.key) u.pen = { key: p.key, k: 0 }; if (u.pen.out === u.cell) return false;   // 抜けたあとは、となりのマスへ歩き終わるまで止めない
   
    u.pen.k += clamp(u.men / 150, .6, 1.4) * (u.rout ? .6 : 1); u.pen.all = p.days; if (u.pen.k >= p.days) { u.pen.out = u.cell; return false; }
    u.men -= u.men * PEN.loss * (u.rout ? 1.8 : 1); hurtBy(g, u, p.n); u.fight = 3; u.foe = c; return true;
  }
  // 敵の囲いの中にいるか。画面の説明用
  const caged = (g, u) => { let best = null; if (g.yard[u.cell]) for (const w of g.s.walls) if (w.n !== u.n && g.s.nations[w.n].alive && inWall(w, u.cell) && (w.lv || w.build >= 5)) { const days = PEN.days[w.lv || 0]; if (!best || days > best.days) best = { days, name: w.lv ? FENCE[w.lv].name : '城壁' }; } return best; };
  const pound = (g, u, c) => Math.min(u.men, towerAt(g, c) ? PREY.crew : 300) * .05;   // 1日に壊す量。櫓は大きな部隊ほど早く壊せる
  function walk(g, u) {
    const c = u.path[0];
    if (!canStep(g, u.cell, c)) { if (u.kind === 'army' && !go(g, u, u.goal ?? u.path.at(-1), u.job)) { u.path = []; u.job = null; } else if (u.kind !== 'army') { u.path = path(g, u.cell, u.path.at(-1), u.n) || []; u.prog = 0; } return; }
    const f = g.s.fence[c];
    if (f && f.n !== u.n && !ally(g, f.n, u.n)) { if (u.kind !== 'army') return; f.hp -= pound(g, u, c); u.fight = 3; u.foe = c; if (f.hp <= 0) { delete g.s.fence[c]; (g.s.gaps ||= {})[c] = { n: f.n, lv: f.lv, till: g.s.day + PEN.gap }; (g.s.ruins ||= {})[c] = { n: f.n, lv: f.lv }; say(g, u.n, `${g.s.nations[u.n].name}が${g.s.nations[f.n].name}の${FENCE[f.lv].name}を破った`, c); } return; }
    const w = wallAt(g, c);
    if (w && w.n !== u.n && !ally(g, w.n, u.n) && g.wall[u.cell] !== w) {                         // 城壁: 崩すまで入れない。その間、守る住民に討たれる
      if (u.kind !== 'army') { if (!w.lv) return; } else {
      const v = w.lv ? villageAt(g, w.cell) : village(g, w.id); w.hurt[c] = (w.hurt[c] || 0) + pound(g, u, c); u.men -= Math.min(u.men * .02, (v ? v.pop * .16 : 0) * .006 + .2); hurtBy(g, u, w.n); u.fight = 3; u.foe = c;
      if (wallHp(w, c) <= 0) say(g, u.n, `${g.s.nations[u.n].name}が${g.s.nations[w.n].name}の${w.lv ? '町を囲む' + FENCE[w.lv].name : '城壁'}を破った`, c);
      return;
      }
    }
    if (u.kind === 'army' && penned(g, u, c)) return;
    const len = X(c) !== X(u.cell) && Y(c) !== Y(u.cell) ? 1.414 : 1;
    u.prog += RULE.pace * speed(g, c) / len * (u.kind === 'royal' ? 1.5 : u.rout ? 1.25 : 1) * (u.kind === 'army' ? Od.power(g, u.n, 'pace') * (g.road[c] ? Od.power(g, u.n, 'road') : 1) : 1) * (u.kind === 'army' && wild(g, c) ? clime(g).pace : 1);
    if (u.prog >= 1) { u.prog = 0; u.cell = c; u.path.shift(); if (g.road[c]) tread(g, u, c); pass(g, u, c); if (u.way) layRoyal(g, u); if (u.pen?.out !== undefined) u.pen = null; }
  }
  function doJob(g, u) {
    const s = g.s, { type, cell } = u.job, n = s.nations[u.n];
    if (type === 'fence') return doFence(g, u);
    if (dist(u.cell, cell) > 1) { u.job = null; return; }
    if (type === 'break') {
      if (!s.bridge[cell]) { u.job = null; return; }
      if (++u.work >= 15) { delete s.bridge[cell]; claim(g); u.job = null; for (const o of s.units) if (o.cell === cell) { const d = [...neighbours(cell)].find(([d]) => speed(g, d)); if (d) o.cell = d[0]; } say(g, u.n, `${n.name}が橋を落とした`, cell); link(g); }
    } else u.job = null;
  }
  // 柵: 何もない所には柵を作り、自国の柵は次の段階へ。1マスずつ順に進め、費用は手を付けるときに払う
  const lotted = (g, c) => LOT.some(d => { const o = g.at[c - d]; return o >= 0 && g.s.villages[o].cell === c - d; });   // 小さな村が大きくなるときに使う場所
  const homely = (g, n, c) => { const v = village(g, g.s.land[c]); return !v || v.n === n; };   // 新しい柵は、ほかの国の領地のほかなら、どこにでも作れる
  const canFence = (g, n, c) => { const f = g.s.fence[c]; return (f || homely(g, n, c)) && !!g.spd[c] && !g.s.bridge[c] && g.at[c] < 0 && !g.bar.has(c) && (f ? f.n === n && f.lv < 3 : !lotted(g, c)); };
  // 自動修復: 壊された柵と傷んだ柵を、手の空いた近くの兵士が元の段階まで直す。費用と日数は、作るときの半分
  const MEND = { every: 10, part: .5, fee: 1 / 6, safe: 8, teams: 3 };
  const canMend = (g, n, c) => { const f = g.s.fence[c], r = g.s.ruins?.[c]; return !!g.spd[c] && !g.s.bridge[c] && g.at[c] < 0 && !g.bar.has(c) && (f ? f.n === n && f.hp < FENCE[f.lv].hp : r?.n === n); };
  function mendWork(g, c) {                            // 直すのにかかる費用と日数
    const f = g.s.fence[c], lv = f?.lv || g.s.ruins?.[c]?.lv || 1; let cost = 0, days = 0; for (let k = 1; k <= lv; k++) { cost += FENCE[k].cost; days += FENCE[k].days; }
    const part = MEND.part * (f ? 1 - f.hp / FENCE[lv].hp : 1); return { lv, cost: price(g, cost * part * MEND.fee / MEND.part), days: Math.max(1, days * part) };
  }
  function stepMend(g, n) {
    const s = g.s; if (s.day % MEND.every || n.repair === false) return; const l = [];
    for (const k in s.ruins || {}) { const c = +k; if (s.fence[c] || g.at[c] >= 0 || g.bar.has(c) || s.bridge[c]) delete s.ruins[k]; else if (s.ruins[k].n === n.id) l.push(c); }
    for (const k in s.fence) { const f = s.fence[k]; if (f.n === n.id && f.hp < FENCE[f.lv].hp) l.push(+k); }
    if (!l.length || n.gold < 0) return; const foes = armies(g).filter(u => u.n !== n.id && u.men > 0), homes = s.villages.filter(v => v.n === n.id);
    const todo = l.filter(c => canMend(g, n.id, c) && !foes.some(u => dist(u.cell, c) <= MEND.safe) && homes.some(v => dist(v.cell, c) <= 40) && n.gold >= mendWork(g, c).cost).sort((a, b) => a - b), row = []; if (!todo.length) return;
    let at = todo.shift(); while (at !== undefined) { row.push(at); let b = -1, k = 1e9; todo.forEach((c, i) => { const d = dist(c, at); if (d < k) { k = d; b = i; } }); at = b < 0 ? undefined : todo.splice(b, 1)[0]; }   // 隣どうしが続くように並べる
    fenceCrew(g, n.id, row, true);
  }
  // 命令: go=移動と攻撃、fence=柵、break=橋を壊す。more なら今の命令の後に予約する。だめな理由か null を返す
  const lastCell = u => { const o = u.queue?.at(-1); return o ? (o.list ? o.list.at(-1) : o.cell) : u.job?.list ? u.job.list.at(-1) : u.path.length ? u.path.at(-1) : u.cell; };
  function give(g, u, o, more = false) {
    const v = villageAt(g, u.cell), busy = u.path.length || u.job || u.queue?.length || u.fight || v && v.n !== u.n;
    if (more && busy) {
      if ((u.queue ||= []).length >= 12) return '予約できる命令は12個までです';
      if (o.type === 'fence') { o = { ...o, list: o.list.filter(c => canFence(g, u.n, c)) }; if (!o.list.length) return 'ここには作れません。自国の近くの空いた土地を選んでください'; o.cell = o.list[0]; }
      if (dist(lastCell(u), o.cell) > 1 && !way(g, lastCell(u), o.cell, u.n)) return 'そこへ行く道がありません。橋を架けると渡れることがあります';
      u.queue.push(o); u.temp = false; u.hold = true; return null;
    }
    const e = start(g, u, o); if (!e) { u.queue = []; u.temp = false; u.hold = true; u.rout = false; u.mission = null; u.raid = u.scout = 0; } return e;
  }
  function way(g, from, to, n) {                       // 川のマス(壊す橋の手前など)は、となりまで行ければよい
    return terrain(g, to) === T.RIVER ? neighbours(to).some(([d]) => speed(g, d) && path(g, from, d, n)) : path(g, from, to, n);
  }
  function start(g, u, o) {
    if (o.type === 'fence') return orderFence(g, u, o.list);
    if (o.type === 'settle') return homestead(g, u);
    if (o.type === 'break' && !g.s.bridge[o.cell]) return '橋がもうありません';
    if (o.type === 'go' && u.cell === o.cell) { u.path = []; u.job = null; return null; }
    return go(g, u, o.cell, o.type === 'break' ? { type: 'break', cell: o.cell } : null) ? null : '道がありません。橋を架けると渡れることがあります';
  }
  function nextOrder(g, u) {                           // 予約した命令を順に始める。できないものは飛ばす
    while (u.queue?.length) { const o = u.queue.shift(), e = start(g, u, o); if (!e) { u.hold = true; u.mission = null; return true; } say(g, u.n, `部隊が予約した命令を1つ飛ばした。${e}`, o.cell); }
    return false;
  }
  function stop(g, u, last = false) {                  // 取り消し。last なら予約の最後の1つだけ
    if (last && u.queue?.length) { u.queue.pop(); return true; } u.queue = []; u.path = []; u.prog = 0; u.job = null; u.mission = null; u.raid = u.scout = 0; u.hold = false; return false;
  }
  const fenceCost = (g, list, n = 0) => list.reduce((a, c) => a + feeOf(g, n, 'fence', FENCE[(g.s.fence[c]?.lv || 0) + 1]?.cost || 0), 0);
  // 柵作りを、近くの手の空いた兵士に任せる。大きな部隊からは60人ほどを出し、終わるとモードの動きに戻る。だめな理由か null を返す
  function fenceCrew(g, n, list, mend) {
    const s = g.s, busy = new Set(armies(g, n).flatMap(u => u.job?.list || [])), todo = list.filter(c => (mend ? canMend : canFence)(g, n, c) && !busy.has(c)); g.teams = 0; g.missed = 0;
    if (!todo.length) return 'ここには作れません。空いた土地か、できている柵を選んでください';
    const free = () => armies(g, n).filter(u => u.men >= 8 && !u.rout && !u.fight && !u.job && !u.raid && !u.queue?.length && !(u.hold && (mend || u.path.length))); if (!free().length) return '手の空いた兵士がいません';
    const size = Math.max(6, Math.ceil(todo.length / 4)); let l = [];
    const send = () => {                               // 1組分: いちばん近い部隊へ
      const r = reach(g, l[0], n).cost, near = u => r[u.cell] + (u.men < 20 ? 8 : 0) + (u.hold ? 12 : 0); let u = free().filter(u => r[u.cell] < 1e9).sort((a, b) => near(a) - near(b))[0];
      if (u && u.men > 130) u = split(g, u, 60 / u.men) || u;
      if (u && !orderFence(g, u, l, mend)) { u.queue = []; u.temp = true; u.levy = false; u.post = -1; g.teams++; } else g.missed += l.length; l = [];
    };
    for (const c of todo) { if (l.length && (l.length >= size || dist(l.at(-1), c) > 3)) { send(); if (mend && g.teams >= MEND.teams) break; } l.push(c); } if (l.length) send();
    return g.teams ? null : 'そこへ行ける兵士がいません';
  }
  function orderFence(g, u, list, mend) {
    const l = list.filter(c => (mend ? canMend : canFence)(g, u.n, c)); if (!l.length) return 'そこには柵を作れません';
    if (dist(u.cell, l[0]) > dist(u.cell, l.at(-1))) l.reverse();
    const job = { type: 'fence', cell: l[0], list: l, mend }; if (dist(u.cell, l[0]) <= 1) { u.path = []; u.prog = 0; u.job = job; u.work = 0; } else if (!go(g, u, l[0], job)) return 'そこへ行く道がありません';
    u.hold = true; u.rout = false; u.mission = null; return null;
  }
  function doFence(g, u) {
    const s = g.s, n = s.nations[u.n], j = u.job, c = j.cell, next = () => { j.list.shift(); u.work = 0; if (j.list.length) j.cell = j.list[0]; else u.job = null; };
    if (j.mend && g.s.units.some(e => e.kind === 'army' && e.n !== u.n && e.men > 0 && dist(e.cell, u.cell) <= 5)) { u.job = null; u.work = 0; return; }   // 敵が来たら修復をやめて、いつもの動きに戻る
    if (!(j.mend ? canMend : canFence)(g, u.n, c)) return next();
    if (dist(u.cell, c) > 1) { if (!go(g, u, c, j)) next(); return; }
    const f = s.fence[c], W = j.mend ? mendWork(g, c) : null, lv = W ? W.lv : f ? f.lv + 1 : 1, F = FENCE[lv]; if (!u.work) u.span = W ? W.days : F.days;
    if (!u.work) { const fee = W ? W.cost : feeOf(g, u.n, 'fence', F.cost); if (n.gold < fee) { if (!u.poor) say(g, u.n, `お金が足りず、${F.name}の工事が止まっている`, c); u.poor = true; return; } u.poor = false; n.gold -= fee; }
    u.work += clamp(u.men / 50, .5, 3);                // 人数が多いほど早い
    if (u.work >= (u.span || F.days)) { s.fence[c] = { n: u.n, lv, hp: F.hp }; if (s.ruins) delete s.ruins[c]; g.fenced = true; next(); }
  }
  // 櫓: TOWER.range マス以内でいちばん近い敵の部隊へ矢を射る。1部隊が一度に受けるのは TOWER.most 基分まで
  const towerAt = (g, c) => { const f = g.s.fence[c], w = g.wall[c]; return f?.lv === 3 ? f : w?.lv === 3 && w.build >= 100 && towered(w, c) && wallHp(w, c) > 0 ? w : null; };   // 立っている櫓の持ち主。なければ null
  function shoot(g) {
    const s = g.s, keys = Object.keys(s.fence); g.fenced = keys.length > 0; if (!g.fenced && !s.barracks.length && !g.towers.length) return;
    const foes = s.units.filter(u => u.kind === 'army' && u.men > 0), hits = new Map(), shot = (c, n, u, d) => { d = Math.min(u.men, d); u.men -= d; u.hurt += d * CARE.share; u.morale = Math.max(0, u.morale - TOWER.fear); s.nations[u.n].lost += d; hurtBy(g, u, n); (g.arrows ||= []).push([c, u.id]); if (g.arrows.length > 60) g.arrows.shift(); };
    for (const b of s.barracks) {                      // 兵舎に入った兵士も、近づいた敵へ矢を射る。人数が多いほど矢も多い
      const men = b.build ? 0 : garrison(g, b); if (men < 10) continue;
      const u = foes.filter(u => u.n !== b.n && !inside(g, u) && dist(b.cell, u.cell) <= TOWER.range).sort((a, o) => dist(a.cell, b.cell) - dist(o.cell, b.cell))[0]; if (u) shot(b.cell, b.n, u, TOWER.base + Math.min(300, men) * .03);
    }
    if (!foes.length) return;
    for (const k of [...keys, ...g.towers]) {                       // 櫓付き石垣と、町の城壁の櫓
      const c = +k, f = towerAt(g, c); if (!f) continue;
      const u = foes.filter(u => u.n !== f.n && !inside(g, u) && dist(c, u.cell) <= TOWER.range && (hits.get(u) || 0) < TOWER.most).sort((a, b) => dist(a.cell, c) - dist(b.cell, c))[0]; if (!u) continue;
      hits.set(u, (hits.get(u) || 0) + 1); shot(c, f.n, u, TOWER.base + u.men * TOWER.part);
    }
    for (const u of hits.keys()) nest(g, u);
  }
  function razeBarrack(g, id) {
    const s = g.s, i = s.barracks.findIndex(b => b.id === id); if (i < 0) return; const b = s.barracks[i]; s.barracks.splice(i, 1);
    for (const u of s.units) { if (u.kind === 'army' && u.base === id) { const to = nearBase(g, u.n, u.cell); u.base = to ? to.id : 0; u.post = -1; } if ((u.task === 'barrack' || u.task === 'move') && u.ref === id) { u.done = true; u.path = homeward(g, u); } }
    pave(g);
  }
  const unmove = (g, id) => { const b = g.s.barracks.find(b => b.id === id); if (b?.move) { delete b.move; pave(g); } };
  const homeward = (g, u) => { const v = village(g, u.from); return v && v.n === u.n && path(g, u.cell, v.cell, u.n) || []; };
  // 住民の体力: 歩くほど減る。道路では半分、山や沼では多く減る。60マス分を使い切ると、歩くたびに人が倒れ、やがて全員いなくなる
  const strain = (g, c) => g.road[c] || g.s.bridge[c] || g.at[c] >= 0 ? .5 : TIRE[terrain(g, c)] || 1;
  const wind = u => clamp(1 - (u.toil || 0) / RULE.wind, 0, 1);
  const alive = (g, p) => { let t = 0; for (const c of p) t += strain(g, c); return clamp(1 - (t - RULE.wind) * RULE.faint, 0, 1); };   // その道を歩き切れる人の割合
  function weary(g, u) {
    const was = u.cell; walk(g, u); if (u.cell === was) return; u.toil = (u.toil || 0) + strain(g, u.cell); if (u.toil <= RULE.wind) return;
    u.all ??= u.men; u.men -= u.all * RULE.faint * Math.min(u.toil - RULE.wind, strain(g, u.cell)); if (u.men >= 1) return; u.men = 0;
    say(g, u.n, `${g.s.nations[u.n].name}の住民が、遠くまで歩いて倒れた`, u.cell); if (u.task === 'barrack' && !u.done) { const b = g.s.barracks.find(b => b.id === u.ref); if (b?.build) razeBarrack(g, b.id); }
    if (u.task === 'move' && !u.done) unmove(g, u.ref);
  }
  // 「村を作る」の場所へ、いちばん早く着ける村から行くと何人が残るか
  function trek(g, n, c) {
    const from = reach(g, c, n).cost, v = g.s.villages.filter(v => v.n === n && from[v.cell] < 1e9).sort((a, b) => from[a.cell] - from[b.cell])[0]; return v ? alive(g, path(g, v.cell, c, n) || []) : 0;
  }
  // 道ぞいの村: 王たちの影響範囲の外でも、村人が歩いている道のそばには、ときどき村ができる。歩く人が多い道ほど、できやすい
  const WAYSIDE = { odds: .012, near: 3, most: 1, walkers: 2 };
  function wayside(g, u) {
    const s = g.s, c = u.cell; if (!s.day || !s.loose || !g.road[c] || random(g) >= WAYSIDE.odds) return; const n = s.nations[u.n], v = village(g, u.from);
    if (!n.alive || n.idle || !v || v.n !== u.n || v.siege || v.pop < 25 || v.happy <= RULE.gloom || inCourt(g, u.n, c) || (n.till || 0) < feeOf(g, u.n, 'village', RULE.villageCost)) return;
    const gap = Od.POWER[n.order]?.gap ?? 3, ends = s.units.filter(o => o.kind === 'settler' && o.path.length), near = [...s.villages.map(o => [o.cell, o.n]), ...ends.map(o => [o.path.at(-1), o.n])].filter(o => dist(o[0], c) < 12); if (ends.filter(o => o.n === u.n && o.way).length >= WAYSIDE.most) return;
    if (s.units.some(o => o.kind === 'army' && o.n !== u.n && o.men > 0 && !o.rout && !ally(g, o.n, u.n) && dist(o.cell, c) < 8)) return;
    let best = -1, bd = 1e9; for (let j = -WAYSIDE.near; j <= WAYSIDE.near; j++) for (let i = -WAYSIDE.near; i <= WAYSIDE.near; i++) { const x = X(c) + i, y = Y(c) + j; if (x < 1 || y < 1 || x >= M - 3 || y >= M - 3) continue; const q = y * M + x, d = Math.hypot(i + .5, j + .5) - rich(s, q) / 400; if (d < bd && rich(s, q) > 200 && !inCourt(g, u.n, q) && known(g, u.n, q) && free(g, q) && !near.some(o => dist(o[0], q) < (o[1] === u.n ? gap : 7))) { bd = d; best = q; } }
    if (best < 0) return; const p = path(g, v.cell, best, u.n); if (!p?.length || alive(g, p) < .3) return; const w = v.wait; settle(g, n, v, p, true); s.units.at(-1).way = true; v.wait = w;
  }
  // 影響範囲の外へのびる道にも、いちばん近い村の住民がときどき出かけて、帰ってくる
  function strolls(g, n) {
    const s = g.s, l = s.day && !n.idle ? (s.ways || []).filter(w => w.n === n.id && w.done) : []; if (!l.length || s.units.reduce((k, u) => k + (u.n === n.id && !!u.stroll), 0) >= WAYSIDE.walkers) return;
    const w = l[Math.floor(random(g) * l.length)], c = w.cells[Math.floor(random(g) * w.cells.length)]; if (inCourt(g, n.id, c) || !g.spd[c]) return;
    const v = s.villages.filter(v => v.n === n.id && !v.siege && v.pop >= 25 && dist(v.cell, c) <= 40).sort((a, b) => dist(a.cell, c) - dist(b.cell, c))[0], p = v && path(g, v.cell, c, n.id); if (!p?.length || p.length > 60 || alive(g, p) < .5) return;
    v.pop -= 3; s.units.push({ id: s.next++, kind: 'traveler', n: n.id, cell: v.cell, men: 3, path: p, prog: 0, from: v.id, to: v.id, stroll: true, move: false, rest: 0 });
  }
  function stepOther(g, u) {
    const s = g.s; if (u.kind === 'traveler' && u.path.length) wayside(g, u);
    if (u.path.length) return u.kind === 'royal' ? walk(g, u) : weary(g, u); u.toil = 0;      // 着いた所で休む
    if (u.kind === 'settler') {
      if (!s.villages.some(v => v.cell === u.cell || dist(v.cell, u.cell) < (v.n !== u.n ? 6 : s.loose ? 3 : 0)) && (s.loose || u.cell === lotOf(u.cell)) && free(g, u.cell, !!u.ring)) { const from = village(g, u.from), v = addVillage(g, u.n, u.cell, u.men); if (s.loose && u.cell === gridLot(u.cell) && nearGrid(g, u.cell)) v.sq = 2; connect(g, from, v, u.troop ? from && path(g, from.cell, u.cell, u.n) : u.trail); claim(g); }
      else { const v = s.villages.filter(v => v.n === u.n).sort((a, b) => dist(a.cell, u.cell) - dist(b.cell, u.cell))[0]; if (v) v.pop += u.men; }
      u.men = 0;
    } else if (u.kind === 'traveler') {
      const at = villageAt(g, u.cell), back = village(g, u.from), join = v => { v.pop += u.men; u.men = 0; };
      if (at && at.n === u.n) { if (u.move || at.id === u.from || !back || back.n !== u.n) return join(at); if (u.rest++ < 5) return; u.path = path(g, u.cell, back.cell, u.n) || []; if (!u.path.length) join(at); return; }
      const v = s.villages.filter(v => v.n === u.n && !v.siege).sort((a, b) => dist(a.cell, u.cell) - dist(b.cell, u.cell))[0]; u.move = true; u.path = v && path(g, u.cell, v.cell, u.n) || []; if (!u.path.length) u.men = 0;   // 行き先を失ったら近い村へ
    } else if (u.kind === 'worker') {
      if (u.done) { const v = villageAt(g, u.cell); if (v && v.n === u.n) v.pop += u.men; u.men = 0; return; }
      const n = s.nations[u.n], back = () => { u.done = true; u.path = homeward(g, u); if (!u.path.length) { const v = villageAt(g, u.cell); if (v && v.n === u.n) v.pop += u.men; u.men = 0; } };
      if (u.task === 'clear') {
        const c = u.list[0]; if (c === undefined) return back();
        if (!CLEAR[s.terr[c]]) { u.list.shift(); return; }
        if (u.cell !== c) { u.path = path(g, u.cell, c, u.n) || []; if (!u.path.length) u.list.shift(); return; }
        if (!u.paid) { const all = price(g, CLEAR[s.terr[c]].cost), k = Math.max(0, all - (u.fund || 0)); u.wait = k > 0 && n.gold < k; if (u.wait) return; n.gold -= k; u.fund = Math.max(0, (u.fund || 0) - all); u.paid = true; }   // 費用は1マスずつ、手を付けるときに払う。足りなければたまるまで待つ
        u.work += landRate(n); if (u.work < CLEAR[s.terr[c]].days) return;
        u.paid = false; u.work = 0; u.list.shift(); s.terr[c] = T.PLAIN; (g.fresh ||= []).push(c); if (!s.bridge[c] && g.at[c] < 0) g.spd[c] = g.road[c] ? ROAD[g.road[c]] : SPEED[T.PLAIN]; g.version++; for (const o of s.villages) if (dist(o.cell, c) < 6) o.cap = capOf(g, o);
        if (u.list.length > 1) { const r = reach(g, c, u.n, { limit: 150, need: u.list }).cost; u.list.sort((a, b) => r[a] - r[b] || 0); } return;
      }
      if (u.task === 'way') {                           // 道を作る: できた所を歩いて進み、先の1マスずつを切り開く
        const w = s.ways.find(w => w.id === u.ref), c = u.list[0]; if (!w) return back();
        const end = () => { w.done = 1; w.to = w.cells.at(-1); pave(g); link(g); say(g, u.n, `${n.name}の道ができた`, w.to); back(); shortcut(g); }; if (c === undefined) return end();
        if (u.cell === c) { if (w.cells.at(-1) !== c) w.cells.push(c); u.list.shift(); return; }
        if (g.spd[c] && (g.road[c] || g.at[c] >= 0 || s.bridge[c])) { u.path = canStep(g, u.cell, c) && dist(u.cell, c) === 1 ? [c] : path(g, u.cell, c, u.n) || []; if (!u.path.length) back(); return; }
        const t = WAY[s.terr[c]]; if (!t) return back();
        if (!u.paid) { const all = price(g, t.cost), k = Math.max(0, all - (u.fund || 0)); u.wait = k > 0 && n.gold < k; if (u.wait) return; n.gold -= k; u.fund = Math.max(0, (u.fund || 0) - all); u.paid = true; }
        u.work += landRate(n); if (u.work < t.days) return; u.paid = false; u.work = 0; w.cells.push(c); if (s.terr[c] === T.RIVER) s.bridge[c] = 1; pave(g); return;
      }
      u.work += landRate(n);
      if (u.task === 'barrack') {
        const b = s.barracks.find(b => b.id === u.ref); if (!b) return back();
        b.build = Math.max(1, RULE.barrackDays - u.work); if (u.work < RULE.barrackDays) return;
        b.build = 0; say(g, u.n, `${n.name}の兵舎ができた`, b.cell); allot(g, n, true); return back();
      }
      if (u.task === 'move') {                          // 新しい兵舎ができるまで、元の兵舎を使い続ける
        const b = s.barracks.find(b => b.id === u.ref); if (!b?.move) return back();
        b.move.left = Math.max(1, RULE.barrackDays - u.work); if (u.work < RULE.barrackDays) return;
        const c = b.move.cell; delete b.move; pave(g);
        if (!free(g, c) || LOT.some(d => g.at[c + d] >= 0)) { n.gold += u.fee / 2; say(g, u.n, `${n.name}の兵舎${b.no}は、移り先がふさがって移れなかった`, c); return back(); }
        b.cell = c; b.siege = 0; b.lit = 0; n.postTill = b.postTill = 0; for (const a of armies(g, u.n)) if (a.base === b.id && !a.hold && !a.raid) a.post = -1;
        pave(g); say(g, u.n, `${n.name}の兵舎${b.no}が移った`, c); return back();
      }
      if (u.work >= RULE.bridgeDays) { s.bridge[u.target] = 1; claim(g); say(g, u.n, `${n.name}の住民が橋を架けた`, u.target); link(g); back(); shortcut(g); }
    } else {                                            // 移動中の王族
      const r = s.royals.find(r => r.at === 'road' && r.ref === u.id); if (!r) { u.men = 0; return; }
      const a = u.to.at === 'army' && unit(g, u.to.ref), v = u.to.at === 'village' && village(g, u.to.ref);
      const t = a && a.men ? a.cell : v && v.n === u.n ? v.cell : -1;
      if (t === u.cell) { r.at = u.to.at; r.ref = u.to.ref; u.men = 0; if (r.fresh && v && v.id !== home(g, u.n)?.id) delete r.fresh; return; }
      if (t < 0) { const h = home(g, u.n); if (h) u.to = { at: 'village', ref: h.id }; }
      u.path = path(g, u.cell, t < 0 ? home(g, u.n)?.cell ?? u.cell : t, u.n) || []; if (a) u.path = u.path.slice(0, 4);
    }
  }

  /* ---------- 命令(画面とコンピュータの国が共通で使う) ---------- */
  // 橋ができたら、歩いている途中の人も、近くなる道に乗り換える
  function shortcut(g) {
    for (const u of g.s.units) if (u.path?.length > 8 && !u.rout) {
      const p = path(g, u.cell, u.path.at(-1), u.n), time = l => { let k = 0; for (const c of l) k += 1 / (g.spd[c] || .1); return k; };
      if (p?.length && time(p) < time(u.path) * .9) { if (u.trail) { const at = u.trail.lastIndexOf(u.cell); u.trail = [...u.trail.slice(0, at + 1), ...p]; } u.path = p; }
    }
  }
  function buildBridge(g, n, cell) {
    const s = g.s, N = s.nations[n];
    if (terrain(g, cell) !== T.RIVER || s.bridge[cell]) return 'ここには橋を架けられません';
    if (s.units.some(u => u.task === 'bridge' && u.target === cell && !u.done && u.n === n)) return 'もう工事が始まっています';
    if (N.gold < price(g, RULE.bridgeCost)) return `お金が足りません(${price(g, RULE.bridgeCost)}必要)`;
    const r = reach(g, cell, n, { limit: 120 }); let best = null;
    const src = s.villages.filter(v => v.n === n && v.pop > 25);
    // 川のマスからは歩き出せないので、岸のマスを起点に村を探す
    for (const [d] of neighbours(cell)) if (speed(g, d)) { const q = reach(g, d, n, { limit: 120 }); for (const v of src) if (q.cost[v.cell] < (best?.k ?? 1e9)) best = { k: q.cost[v.cell], v, d }; }
    if (!best) return '工事の住民がたどり着けません'; if (alive(g, path(g, best.v.cell, best.d, n) || []) < .3) return '遠すぎて、着く前に住民が倒れます。近くに村を作ってください';
    const fee = price(g, RULE.bridgeCost); N.gold -= fee; best.v.pop -= 10;
    s.units.push({ id: s.next++, kind: 'worker', task: 'bridge', fee, n, cell: best.v.cell, men: 10, path: path(g, best.v.cell, best.d, n), prog: 0, target: cell, from: best.v.id, work: 0 });
    return null;
  }
  // 工事の住民を、いちばん近い村から出す
  function crew(g, n, cell, more, skip = new Set(), limit = 700, least = 25) {
    const s = g.s, stop = new Uint8Array(M * M); for (const v of s.villages) if (v.n === n && v.pop > least && !skip.has(v)) stop[v.cell] = 1; const r = reach(g, cell, n, { limit, stop }).cost, v = s.villages.filter(v => v.n === n && v.pop > least && r[v.cell] < 1e9).sort((a, b) => r[a.cell] + (skip.has(a) ? 40 : 0) - r[b.cell] - (skip.has(b) ? 40 : 0))[0];
    const p = v && path(g, v.cell, cell, n); if (!p || alive(g, p) < .5) return null; skip.add(v); v.pop -= 10;
    const u = { id: s.next++, kind: 'worker', n, cell: v.cell, men: 10, path: p, prog: 0, from: v.id, work: 0, ...more }; s.units.push(u); return u;
  }
  function barrackSite(g, n, cell, move) {                   // 建てられない理由。建てられるなら null
    const s = g.s, N = s.nations[n], c = gridLot(cell), cost = price(g, move ? RULE.moveCost : RULE.barrackCost);
    if (!move && s.barracks.filter(b => b.n === n).length >= RULE.barracks) return `兵舎は${RULE.barracks}か所までです`; if (!known(g, n, c)) return '霧の中には建てられません';
    if (!free(g, c, true) || LOT.some(d => g.at[c + d] >= 0) || s.loose && s.villages.some(v => dist(v.cell, c) < 3)) return 'ここには建てられません。平地、丘、森の空いた区画を選んでください';
    if (!s.villages.some(v => v.n === n && dist(v.cell, c) <= 12) || s.villages.some(v => v.n !== n && dist(v.cell, c) < 5)) return '自国の村から12マス以内で、敵の村から離れた所を選んでください';
    if (N.gold < cost) return `お金が足りません(${cost}必要)`;
    return null;
  }
  function buildBarrack(g, n, cell) {
    const s = g.s, N = s.nations[n], c = gridLot(cell), no_ = barrackSite(g, n, cell); if (no_) return no_;
    const id = s.next++; if (!crew(g, n, c, { task: 'barrack', ref: id, fee: price(g, RULE.barrackCost) }, undefined, 90)) return 'ここは村から歩いて遠すぎます';
    N.gold -= price(g, RULE.barrackCost); const no = Array.from({ length: RULE.barracks }, (_, i) => i + 1).find(k => !s.barracks.some(b => b.n === n && b.no === k));
    s.barracks.push({ id, no, n, cell: c, build: RULE.barrackDays, siege: 0, mode: 'defend', form: 'mass' }); pave(g); return null;
  }
  // 兵舎の移動: 住民が新しい場所に建て、できあがったら兵士も設定もそのまま移る
  function moveBarrack(g, id, cell) {
    const s = g.s, b = s.barracks.find(b => b.id === id), c = gridLot(cell); if (!b || b.build) return 'まだ建設中の兵舎は移せません'; if (b.move) return 'もう移動の工事をしています';
    const e = barrackSite(g, b.n, cell, true); if (e) return e; const fee = price(g, RULE.moveCost);
    if (!crew(g, b.n, c, { task: 'move', ref: id, fee }, undefined, 90)) return 'ここは村から歩いて遠すぎます';
    s.nations[b.n].gold -= fee; b.move = { cell: c, left: RULE.barrackDays }; pave(g); return null;
  }
  function stayBarrack(g, id) { const u = g.s.units.find(u => u.task === 'move' && u.ref === id && !u.done && u.men > 0); if (u) return cancelWork(g, u); unmove(g, id); return 0; }
  // 開拓: 領地と、そのすぐ外側の森と湿地
  function canClear(g, n, c) {
    const s = g.s; if (!CLEAR[s.terr[c]] || s.bridge[c] || s.units.some(u => u.task === 'clear' && u.list.includes(c))) return false;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const x = X(c) + a, y = Y(c) + b; if (x >= 0 && y >= 0 && x < M && y < M && village(g, s.land[y * M + x])?.n === n) return true; }
    return false;
  }
  function clearable(g, n) {                           // 開拓できるマスの一覧(画面の目印用)
    const s = g.s, out = new Uint8Array(M * M), own = new Set(s.villages.filter(v => v.n === n).map(v => v.id));
    for (let c = 0; c < M * M; c++) if (own.has(s.land[c])) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const x = X(c) + a, y = Y(c) + b, d = y * M + x; if (x >= 0 && y >= 0 && x < M && y < M && CLEAR[s.terr[d]] && !s.bridge[d]) out[d] = 1; }
    for (const u of s.units) if (u.task === 'clear') for (const c of u.list) out[c] = 0;
    const h = home(g, n), r = h && reach(g, h.cell, n).cost; if (r) out.forEach((v, c) => { if (v && !(r[c] < 500)) out[c] = 0; }); return out;   // 川の向こうは橋を架けるまで選べない
  }
  const clearCost = (g, list) => list.reduce((a, c) => a + price(g, CLEAR[g.s.terr[c]]?.cost || 0), 0);
  function clear(g, n, list) {
    const s = g.s, todo = list.filter(c => canClear(g, n, c)); if (!todo.length) return '自国の近くの森か沼を選んでください';
    const teams = Math.min(4, Math.ceil(todo.length / 5)), size = Math.ceil(todo.length / teams), used = new Set(); let sent = 0, c = todo[0]; g.teams = 0;
    while (todo.length) {                              // 近いマスどうしを1組にまとめる
      const l = [], r = reach(g, c, n, { limit: 150 }).cost, far = a => Math.min(r[a], 1e6 + dist(a, c)); todo.sort((a, b) => far(a) - far(b));
      while (l.length < size && todo.length && (!l.length || far(todo[0]) < 25)) l.push(todo.shift()); c = todo[0];   // 川の向こうなど、歩いて遠いマスは別の組にする
      if (crew(g, n, l[0], { task: 'clear', list: l }, used, 700, 12)) { sent += l.length; g.teams = (g.teams || 0) + 1; }
    }
    g.missed = list.length - sent; return sent ? null : '工事の住民がたどり着けません';
  }
  // 自動の開拓を止めるか、また始める。止めると、作業中の人も帰り、残りの費用は戻る
  function digging(g, n, on) { const N = g.s.nations[n]; N.idle = !on; if (!on) for (const u of g.s.units) if (u.n === n && u.task === 'clear' && !u.done) { const k = u.auto ? u.fund || 0 : 0; cancelWork(g, u); if (k) { N.gold -= k; N.till = (N.till || 0) + k; } } }
  /* 道を作る: 始点と終点を、急斜面も川も越えて結ぶ */
  // 地形ごとの1マスの費用と日数。ease は道筋を選ぶときの通しにくさ
  const WAY = { [T.PLAIN]: { cost: 9, days: 1, ease: 1 }, [T.HILL]: { cost: 12, days: 1, ease: 1.2 }, [T.FOREST]: { cost: 18, days: 2, ease: 1.4 }, [T.MARSH]: { cost: 30, days: 3, ease: 1.8 }, [T.FORD]: { cost: 30, days: 3, ease: 1.8 }, [T.MOUNTAIN]: { cost: 45, days: 3, ease: 1.8 }, [T.CLIFF]: { cost: 120, days: 8, ease: 2.6 }, [T.RIVER]: { cost: 240, days: 20, ease: 6 } };
  const paveable = (g, n, c) => { const s = g.s, v = villageAt(g, c), o = s.land[c] && village(g, s.land[c]); return !!WAY[s.terr[c]] && known(g, n, c) && !(v && v.n !== n) && !(o && o.n !== n) && !g.bar.has(c) && !(s.fence[c] && s.fence[c].n !== n); };
  // 端になれるマス: 村や道のそばなら、そこへ寄せる
  function wayEnd(g, n, c) {
    const v = villageAt(g, c); if (v) return v.n === n ? v.cell : -1; let best = -1, k = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = X(c) + a, y = Y(c) + b, d = y * M + x; if (x < 0 || y < 0 || x >= M || y >= M || !paveable(g, n, d) || !g.spd[d]) continue; const q = Math.hypot(a, b) - (g.road[d] ? 1.1 : 0); if (q < k) { k = q; best = d; } }
    return best;
  }
  function planWay(g, n, a, b) {                       // 道筋と、費用、日数。結べなければ理由
    const s = g.s, cost = new Map([[a, 0]]), prev = new Map(), done = new Set(), h = new T.Heap(), pad = 24, x0 = Math.min(X(a), X(b)) - pad, x1 = Math.max(X(a), X(b)) + pad, y0 = Math.min(Y(a), Y(b)) - pad, y1 = Math.max(Y(a), Y(b)) + pad, hard = c => s.terr[c] === T.CLIFF || !SPEED[s.terr[c]] && !s.bridge[c];
    if (a === b) return { why: '始点と終点を離してください' }; h.push(0, a);
    while (h.size) {
      const c = h.pop(); if (done.has(c)) continue; done.add(c); if (c === b) break;
      for (const [d, l] of neighbours(c)) {
        if (done.has(d) || X(d) < x0 || X(d) > x1 || Y(d) < y0 || Y(d) > y1 || !paveable(g, n, d)) continue; if (l > 1 && (hard(Y(c) * M + X(d)) || hard(Y(d) * M + X(c)))) continue;   // 急斜面と川の角は、ななめに抜けない
        const k = cost.get(c) + l * (g.road[d] || g.at[d] >= 0 || s.bridge[d] ? .7 : WAY[s.terr[d]].ease); if (k < (cost.get(d) ?? 1e9)) { cost.set(d, k); prev.set(d, c); h.push(k, d); }
      }
    }
    if (!prev.has(b)) return { why: '結べません。霧の中、海、ほかの国の領地は通れません' };
    let list = [b]; while (list[0] !== a) list.unshift(prev.get(list[0])); const work = list.filter(c => !g.road[c] && g.at[c] < 0 && !s.bridge[c]);
    const o = home(g, n), r = o && reach(g, o.cell, n).cost; if (!r || !(r[a] < 1e9) && !(r[b] < 1e9)) return { why: 'どちらの端へも、城から歩いて行けません' }; if (!(r[a] < 1e9)) list = list.reverse();
    if (!work.length) return { list, work, why: 'もう道でつながっています' }; const sum = k => work.reduce((t, c) => t + (k === 'cost' ? price(g, WAY[s.terr[c]].cost) : WAY[s.terr[c]].days), 0);
    return { list, work, cost: sum('cost'), days: Math.ceil(sum('days') / landRate(s.nations[n]) + work.length * 1.3), cliffs: work.filter(c => s.terr[c] === T.CLIFF).length, spans: work.filter(c => s.terr[c] === T.RIVER).length };
  }
  function buildWay(g, n, a, b) {
    const s = g.s, p = planWay(g, n, a, b); if (p.why) return p.why; if (s.units.filter(u => u.n === n && u.task === 'way' && !u.done).length >= RULE.teams) return `道の工事は、同時に${RULE.teams}か所までです`;
    const id = s.next++, list = p.list; if (!crew(g, n, list[0], { task: 'way', ref: id, list: list.slice() }, undefined, 700, 14)) return '工事の住民がたどり着けません。近くに村を作ってください';
    (s.ways ||= []).push({ id, n, from: list[0], to: list.at(-1), cells: [] }); return null;
  }
  function cancelWork(g, u) {                          // 開拓は1マスずつ払うので積み立てた分だけ、ほかは半額が戻る
    if (u.kind !== 'worker' || u.done) return 0; const N = g.s.nations[u.n]; let back = 0;
    if (u.task === 'clear' || u.task === 'way') back = u.fund || 0; else back = (u.fee ?? (u.task === 'barrack' ? RULE.barrackCost : RULE.bridgeCost)) / 2;
    N.gold += back; if (u.task === 'barrack') razeBarrack(g, u.ref); if (u.task === 'move') unmove(g, u.ref); u.done = true; u.fund = 0; u.path = homeward(g, u); return back;
  }
  function removeBarrack(g, id) { const w = g.s.units.find(u => u.task === 'barrack' && u.ref === id && !u.done); if (w) cancelWork(g, w); else razeBarrack(g, id); }
  /* ---------- 命令の予約: お金だけが足りないときは覚えておき、たまったら始める ---------- */
  // s.orders は予約した順。払えるものから始める。o.k は troop(部隊を作成) camp(兵舎の移動) seat(王たちの引っ越し) found(新しい王族の城) fete(祭り) fair(広場)
  const short = (g, fee) => { g.lack = fee; return `お金が足りません。${fee}必要です`; }, LATE = 60;
  const same = (a, b) => (a.k === 'found' ? 'seat' : a.k) === (b.k === 'found' ? 'seat' : b.k) && (a.k === 'troop' ? dist(a.cell, b.cell) <= 4 : a.id === b.id);
  const orderFee = (g, o) => o.k === 'fete' ? feteFee(g.s.nations[0]) : o.k === 'fair' ? fairFee(g) : o.k === 'troop' ? feeOf(g, 0, 'troop', ownCamp(g, o.cell) ? RULE.joinCost : RULE.troopCost) : o.k === 'camp' ? price(g, RULE.shiftCost) : (r => r ? seatCost(g, r, orderGoal(g, o)) : 0)(g.s.royals.find(r => r.id === o.id));
  const orderGoal = (g, o) => o.k === 'fete' ? home(g, 0)?.cell ?? -1 : o.k === 'fair' ? (v => v && !v.n ? v.cell : -1)(village(g, o.id)) : o.k === 'seat' ? village(g, o.v)?.cell ?? -1 : o.cell, orderFrom = (g, o) => o.k === 'seat' || o.k === 'found' ? (r => r ? royalCell(g, r) : -1)(g.s.royals.find(r => r.id === o.id)) : o.k === 'camp' ? g.s.barracks.find(b => b.id === o.id)?.cell ?? -1 : -1;
  const orderName = (g, o) => o.k === 'fete' ? '祭り' : o.k === 'fair' ? '広場' : o.k === 'troop' ? '部隊を作成' : o.k === 'camp' ? `兵舎${g.s.barracks.find(b => b.id === o.id)?.no ?? ''}の移動` : (r => (r ? royalName(r) : '王たち') + (o.k === 'found' || r?.fresh ? 'の築城' : 'の引っ越し'))(g.s.royals.find(r => r.id === o.id));
  const carry = (g, o) => o.k === 'fete' ? holdFete(g, g.s.nations[0]) : o.k === 'fair' ? makeFair(g, o.id) : o.k === 'troop' ? callTroops(g, o.cell) : o.k === 'camp' ? moveCamp(g, o.id, o.cell) : o.k === 'found' ? foundSeat(g, o.id, o.cell) : moveSeat(g, o.id, o.v);
  const unorder = (g, o) => { g.s.orders = (g.s.orders || []).filter(q => !same(q, o)); };
  // 命令する。お金だけが足りなければ予約し、g.booked に費用を入れる。ほかの理由でできなければ、その文を返す
  function order(g, o) { g.lack = g.booked = 0; const e = carry(g, o); if (e && !g.lack) return e; unorder(g, o); if (e) { g.s.orders.push({ ...o, day: g.s.day }); g.booked = g.lack; } return null; }
  function stepOrders(g) {
    const s = g.s; if (!s.nations[0].alive) { s.orders = []; return; }
    for (const o of [...s.orders]) {
      const name = orderName(g, o), at = orderGoal(g, o); if (at < 0 || !['troop', 'fete', 'fair'].includes(o.k) && orderFrom(g, o) < 0 || o.k === 'seat' && village(g, o.v).n) { say(g, 0, `${name}の予約は、行き先がなくなったので取り消した`, at < 0 ? home(g, 0)?.cell : at); unorder(g, o); continue; }
      if (s.nations[0].gold < orderFee(g, o)) { delete o.late; continue; } g.lack = 0; const e = carry(g, o); if (e && g.lack) continue;
      if (!e) { say(g, 0, `お金がたまり、予約した「${name}」を始めた`, at); unorder(g, o); g.begun = `お金がたまり、「${name}」を始めました`; }
      else { o.late ??= s.day; o.why = e; if (s.day - o.late >= LATE) { say(g, 0, `予約した「${name}」を取り消した。${e}`, at); unorder(g, o); g.begun = `「${name}」の予約を取り消しました。${e}`; } }   // 戦いの最中など、お金のほかの理由でできないときは、しばらく待つ
    }
  }
  // 王たちの居住地を移す: 莫大な費用を払い、通ったあとに幅の広い石畳の道を敷きながら進む。旅の途中で行き先を変えるのは無料
  // 新しい王族の城は、今いる城から cell までが遠いほど高い
  const seatCost = (g, r, cell = -1) => g.s.day && r.at !== 'road' ? price(g, r.fresh ? RULE.found + (cell >= 0 ? Math.round(far(royalCell(g, r), cell)) * RULE.foundFar : 0) : RULE.seat[r.role]) : 0;
  /* ---------- 新しい王族: 5000日ごとに王の城で生まれ、費用を払うと好きな場所に城を構える ---------- */
  const royalName = r => r.role + (r.role === '王族' && r.no ? r.no : '');   // 2人目からは「王族2」のように番号が付く
  function birth(g, id = 0, was = null) {
    const s = g.s, n = s.nations[id], h = home(g, id); if (!n.alive || !h) return; const no = Math.max(1, ...s.royals.filter(r => r.n === id).map(r => r.no || 1)) + 1, r = { id: s.next++, n: id, role: '王族', power: 1, at: 'village', ref: h.id, alive: true, no, fresh: 1 }, tale = was ? `捕らえていた${s.nations[was.n].name}の${royalName(was)}が、${id ? n.name + 'の' : ''}${royalName(r)}として仕え始めた` : `${id ? n.name : '王'}の城で${royalName(r)}が生まれた`; if (was) r.from = { n: was.n, role: was.role };
    if (!id) r.base = { mode: n.mode, form: n.form, share: 0 }; s.royals.push(r); say(g, id, tale, h.cell); if (!id) g.begun = `${s.day}日。${was ? tale.replace('仕え始めた', '仕え始めました') : `王の城で${royalName(r)}が生まれました`}。空き地に触れると、城を構えられます`; return r;
  }
  function foundSite(g, cell, n = 0) {                         // 城を構えられる、いちばん近い区画。なければ -1
    let best = -1, bd = 1e9; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const x = X(cell) + i, y = Y(cell) + j; if (x < 1 || y < 1 || x >= M - 3 || y >= M - 3) continue; const c = lotOf(y * M + x, g), d = far(c, cell); if (d < bd && free(g, c) && !LOT.some(k => g.at[c + k] >= 0) && !g.s.villages.some(v => dist(v.cell, c) < (v.n !== n ? 7 : 3)) && !g.s.barracks.some(b => b.n !== n && dist(b.cell, c) < 7)) { bd = d; best = c; } } return best;
  }
  // コンピュータの国: 城を持たない王族がいれば、同じ費用を払って、手持ちの8割までで届く平地に城を構える
  // 上手な国: 地図じゅうの空き地を見くらべ、自分の町と重ならず、新しい村をいちばん多く作れる所を選ぶ。開けた土地の数だけでなく、遠さの費用と、敵の近さも数える
  // from 難易度、save 生まれる何日前からためるか、part 収入のうちためる割合、R 見くらべる広さ、foe 敵から離すマス
  const NEST = { from: 6, save: 1200, part: .15, R: 14, foe: 22 };
  function nestSpots(g, n, r, purse) {
    const s = g.s, hub = royalCell(g, r), h = home(g, n.id), cost = reach(g, h.cell, n.id).cost, lands = court(g, n.id), W = M + 1, sum = new Int32Array(W * W), foes = s.villages.filter(v => v.n !== n.id).map(v => v.cell).concat(s.barracks.filter(b => b.n !== n.id).map(b => b.cell)), l = [];
    for (let y = 0; y < M; y++) { let k = 0; for (let x = 0; x < M; x++) { const c = y * M + x; if (s.terr[c] <= T.FOREST && !s.land[c] && cost[c] < 1e9) k += s.terr[c] === T.PLAIN ? 3 : 1; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + k; } }
    const near = new Uint8Array(M * M); for (const f of foes) { const x = X(f), y = Y(f), R = NEST.foe; for (let j = Math.max(0, y - R); j <= Math.min(M - 1, y + R); j++) near.fill(1, j * M + Math.max(0, x - R), j * M + Math.min(M - 1, x + R) + 1); }
    for (let y = NEST.R + 1; y < M - NEST.R - 1; y += 3) for (let x = NEST.R + 1; x < M - NEST.R - 1; x += 3) { const c = y * M + x, R = NEST.R; if (near[c] || !(cost[c] < 1e9) || s.terr[c] > T.FOREST || lands.some(d => far(d.cell, c) < d.r * .8 + R * .7)) continue; const fee = seatCost(g, r, c); if (fee > purse) continue; l.push([sum[(y + R + 1) * W + x + R + 1] - sum[(y - R) * W + x + R + 1] - sum[(y + R + 1) * W + x - R] + sum[(y - R) * W + x - R] - fee / purse * 500, c]); }
    return l.sort((a, b) => b[0] - a[0]).slice(0, 5).map(o => o[1]);
  }
  function settleHeir(g, n) {
    if (n.art >= NEST.from) { const s = g.s, r = s.royals.find(r => r.n === n.id && r.alive && r.fresh && r.at === 'village'); if (!r || n.seek > s.day || royalCell(g, r) < 0 || !home(g, n.id)) return; n.seek = s.day + 60; const all = (n.nest || 0) + Math.max(0, n.gold) * .8; if (all < seatCost(g, r, royalCell(g, r)) * 2.2) return; for (const c of nestSpots(g, n, r, all)) { const was = n.gold, put = n.nest || 0; n.gold += put; n.nest = 0; if (!foundSeat(g, r.id, c)) return; n.gold = was; n.nest = put; } return; }
    const s = g.s, h = home(g, n.id), r = s.royals.find(r => r.n === n.id && r.alive && r.fresh && r.at === 'village'); if (!r || !h || n.seek > s.day || royalCell(g, r) < 0 || n.gold * .8 < seatCost(g, r, royalCell(g, r)) * 2) return;
    n.seek = s.day + 60; const cost = reach(g, h.cell, n.id).cost, lands = court(g, n.id), hub = royalCell(g, r), l = [];
    for (let k = 0; k < 160; k++) { const a = random(g) * 6.2832, d = 18 + random(g) * 50, x = Math.round(X(hub) + Math.cos(a) * d), y = Math.round(Y(hub) + Math.sin(a) * d), c = y * M + x; if (x < 12 || y < 12 || x > M - 13 || y > M - 13 || !(cost[c] < 1e9) || seatCost(g, r, c) > n.gold * .8 || s.villages.some(v => v.n !== n.id && dist(v.cell, c) < 16)) continue; let p = 0; for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) p += s.terr[c + j * M + i] === T.PLAIN ? 1 : 0; l.push([p / 81 + (within(lands, c) ? 0 : .5), c]); }
    for (const [, c] of l.sort((a, b) => b[0] - a[0]).slice(0, 4)) if (!foundSeat(g, r.id, c)) return;
  }
  function foundSeat(g, id, cell) {
    const s = g.s, r = s.royals.find(r => r.id === id); if (!r || !r.alive) return 'この王族はもういません'; if (!r.fresh) return '城を構えられるのは、まだ城を持たない王族だけです'; if (r.at !== 'village') return `${royalName(r)}は、もう向かっています`;
    const c = foundSite(g, cell, r.n), n = s.nations[r.n]; if (c < 0) return s.villages.some(v => v.n !== r.n && dist(v.cell, cell) < 9) ? '敵の村に近すぎます。7マスは離してください' : 'ここには城を構えられる空き地がありません'; if (!path(g, royalCell(g, r), c, r.n)) return 'そこへ行く道がありません';
    const fee = seatCost(g, r, cell); if (n.gold < fee) return short(g, fee); const v = addVillage(g, r.n, c, 45); claim(g); const e = moveSeat(g, id, v.id, fee); if (e) { s.villages = s.villages.filter(o => o !== v); claim(g); return e; } link(g); g.settledAt = c; return null;
  }
  function moveSeat(g, id, vid, paid) {
    const s = g.s, r = s.royals.find(r => r.id === id); if (!r || !r.alive) return 'この王族はもういません'; const n = s.nations[r.n], fee = paid ?? seatCost(g, r, village(g, vid)?.cell); if (n.gold < fee) { const v = village(g, vid); return !v || v.n !== r.n ? '自国の村を選んでください' : r.at === 'village' && r.ref === vid ? 'もうその村にいます' : !path(g, royalCell(g, r), v.cell, r.n) ? 'そこへ行く道がありません' : short(g, fee); }
    const from = royalCell(g, r), e = placeRoyal(g, id, 'village', vid); if (e || !s.day) return e; n.gold -= fee; const u = r.at === 'road' && unit(g, r.ref);
    if (u && !u.way) { u.way = s.next++; (s.ways ||= []).push({ id: u.way, n: r.n, from, to: from, cells: [from], royal: 1 }); s.roads['w' + u.way] = { lv: 5, build: 0 }; } g.seated = { fee }; return null;
  }
  function layRoyal(g, u) { const w = g.s.ways?.find(w => w.id === u.way); if (!w) return; if (w.cells.at(-1) !== u.cell) w.cells.push(u.cell); w.to = u.cell; const end = !u.path.length; if (end) w.done = true; if (end || w.cells.length % 3 === 0) pave(g); if (end || w.cells.length % 6 === 0) realign(g, w, end ? 1e9 : w.cells.length - 7, u.to.at === 'village' ? u.to.ref : 0); }
  // 王たちの道の途中にある村を、道の両側に並べ直す。段階と人口はそのまま。並ぶ所がない村は近くの空き地へ、それもなければ近い村と一つになる
  function realign(g, w, upto, dest) {
    const s = g.s, line = Od.royals(g).find(l => l.id === w.id)?.p.map(p => [p[0] / 16, p[1] / 16]); if (!line) return; const from = w.did || 0, to = Math.min(upto, line.length - 1); if (to <= from && upto < 1e9) return; w.did = to;
    const gap = (x, y) => { let d = 1e9, k = 0; for (let i = 0; i < line.length; i++) { const q = Math.hypot(line[i][0] - x, line[i][1] - y); if (q < d) { d = q; k = i; } } return [d, k]; }, bound = new Set(s.units.filter(u => u.kind === 'royal' && u.to.at === 'village').map(u => u.to.ref)), move = [];
    for (const v of s.villages) if (v.n === w.n && v.id !== dest && !v.castle && !(v.keep > 0) && !(v.raise > 0) && !v.siege && !bound.has(v.id) && !royalsAt(g, 'village', v.id).length) { const [d, k] = gap(X(v.cell) + 1, Y(v.cell) + 1); if (d < 4.2 && k >= from && k <= to) move.push([v, k, d]); }
    if (!move.length) return; const gone = new Set(move.map(m => m[0])), stay = s.villages.filter(v => !gone.has(v)), taken = [], ok = c => X(c) > 1 && Y(c) > 1 && X(c) < M - 3 && Y(c) < M - 3 && LOT.every(d => { const k = c + d; return s.terr[k] <= T.FOREST && !s.fence[k] && !g.bar.has(k) && !g.resv.has(k) && !g.wall[k] && !g.staked?.has(k) && gap(X(k) + .5, Y(k) + .5)[0] >= .95; }) && !s.barracks.some(b => dist(b.cell, c) < 3) && !stay.some(v => dist(v.cell, c) < (v.n === w.n ? big(v) && v.keep === 3 ? 4 : 3 : 7)) && !taken.some(o => dist(o, c) < 3);
    const lots = [], a0 = Math.max(0, from - 6), a1 = Math.min(line.length - 1, to + 6); for (let i = a0; i <= a1; i++) { const [px, py] = line[Math.max(0, i - 2)], [qx, qy] = line[Math.min(line.length - 1, i + 2)], L = Math.hypot(qx - px, qy - py) || 1; for (const e of [-1, 1]) lots.push(Math.round(line[i][1] + (qx - px) / L * 1.9 * e - 1) * M + Math.round(line[i][0] - (qy - py) / L * 1.9 * e - 1)); }
    const near = (v, l) => l.filter(c => far(c, v.cell) <= 9 && ok(c)).sort((p, q) => far(p, v.cell) - far(q, v.cell))[0], put = new Map(), lost = [];
    for (const [v, , d] of move.sort((p, q) => p[1] - q[1])) {
      let c = near(v, lots); if (c === undefined) { if (d >= 1.5 && ok(v.cell)) c = v.cell; else { const l = []; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) l.push(v.cell + b * M + a); c = near(v, l); } }
      if (c === undefined) lost.push(v); else { taken.push(c); put.set(v, c); }
    }
    const n = s.nations[w.n], ids = new Set(move.map(m => m[0].id)); let moved = 0;
    for (const [v, c] of put) { const old = v.cell; if (old === c) continue; moved++; v.cell = c; delete v.sq; v.again = s.day + 150; for (const d of LOT) if (s.terr[c + d] !== T.PLAIN) { s.terr[c + d] = T.PLAIN; (g.fresh ||= []).push(c + d); } if (n.rally === old) n.rally = c; for (const u of s.units) { if (u.cell === old && !u.path.length) u.cell = c; if (u.path.length && u.path.at(-1) === old) { u.moved = c; if (u.goal === old) u.goal = c; } } }
    for (const v of lost) { const o = stay.concat([...put.keys()]).filter(o => o.n === w.n).sort((p, q) => dist(p.cell, v.cell) - dist(q.cell, v.cell))[0]; if (o) o.pop += v.pop + v.levy; } if (lost.length) drop(g, lost);
    if (!moved && !lost.length) return; for (const v of put.keys()) if (!v.was) v.hub = Od.hubOf(g, v);
    claim(g); pave(g); for (const l of s.links) if (ids.has(l.a) || ids.has(l.b)) relane(g, l); pave(g); link(g); for (const u of s.units) if (u.moved !== undefined) { const c = u.moved; delete u.moved; u.path = path(g, u.cell, c, u.n) || []; }
    w.moved = (w.moved || 0) + moved; say(g, w.n, `王たちの道に沿って、村を${moved}か所並べ直した`, w.to);
  }
  function placeRoyal(g, id, at, ref) {
    const r = g.s.royals.find(r => r.id === id); if (!r || !r.alive) return 'この王族はもういません';
    const t = at === 'village' ? village(g, ref) : unit(g, ref);
    if (!t || t.n !== r.n || (at === 'army' && t.kind !== 'army')) return '自国の村・城・部隊を選んでください';
    if (g.s.day === 0) { r.at = at; r.ref = ref; stepWalls(g); stepKeeps(g); stepWalls(g); link(g); return null; }       // 開始前はその場で配置
    if (r.at === at && r.ref === ref) return null;
    const from = royalCell(g, r), p = path(g, from, t.cell, r.n); if (!p) return 'そこへ行く道がありません';
    if (r.at === 'road') { const u = unit(g, r.ref); u.to = { at, ref }; u.path = p; u.prog = 0; return null; }
    const u = { id: g.s.next++, kind: 'royal', n: r.n, cell: from, men: 1, path: p, prog: 0, to: { at, ref } };
    g.s.units.push(u); r.at = 'road'; r.ref = u.id; return null;
  }
  function split(g, u, part = .5) {
    if (u.men < 16) return null;
    const o = army(g, u.n, u.cell, u.men * part); o.morale = u.morale; o.base = u.base; o.raid = u.raid; o.arm = [...u.arm]; o.hurt = u.hurt * part; u.hurt -= o.hurt; u.men -= o.men; g.s.units.push(o); return o;
  }
  // 住民になる: 部隊はその場で解散する。自国の村にいれば村に入り、入りきらない人は近くの空き地に村を作る
  function homestead(g, u) {
    const s = g.s, n = s.nations[u.n]; if (u.fight) return '戦っている間は住民になれません';
    const here = villageAt(g, u.cell), mine = s.villages.filter(v => v.n === u.n && !v.siege), next = [...mine].sort((a, b) => dist(a.cell, u.cell) - dist(b.cell, u.cell))[0]; let men = u.men + u.hurt; const all = men;
    const join = here && here.n === u.n ? Math.min(men, Math.max(0, here.cap - here.pop)) : 0; men -= join;
    const r = reach(g, u.cell, u.n, { limit: 60 }).cost, taken = new Set(s.units.filter(o => o.kind === 'settler' && o.path.length).map(o => o.path.at(-1))), lots = [];
    if (men >= 1) for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const o = s.loose ? [random(g) * 3 | 0, random(g) * 3 | 0] : [0, 0], x = ((X(u.cell) / 3) | 0) * 3 + 3 * i + o[0], y = ((Y(u.cell) / 3) | 0) * 3 + 3 * j + o[1], c = y * M + x; if (x < 0 || y < 0 || x >= M || y >= M || !(r[c] < 60) || taken.has(c) || !free(g, c) || s.villages.some(v => dist(v.cell, c) < (v.n === u.n ? 3 : 6))) continue; lots.push([r[c], c]); }
    lots.sort((a, b) => a[0] - b[0]); const fee = feeOf(g, n.id, 'village', RULE.villageCost), rich = Math.max(0, Math.floor(n.gold / fee)), teams = Math.min(lots.length, rich, Math.ceil(men / RULE.group)), to = (s.loose ? lots.reduce((l, o) => (l.every(p => dist(p[1], o[1]) >= 3) && l.push(o), l), []) : lots).slice(0, teams).map(l => [l[1], path(g, u.cell, l[1], u.n)]).filter(l => l[1]), each = to.length ? Math.min(RULE.group * 1.2, men / to.length) : 0, rest = men - each * to.length;
    if (!join && lots.length && !rich) return `村を作るお金が足りません(1つ${fee}必要)`;
    if (!join && !to.length) return '近くに村を作れる土地がありません。平地、丘、森のそばで命令してください';
    const p = rest >= 1 && next && !(here && here === next) ? path(g, u.cell, next.cell, u.n) : null;
    if (here && here.n === u.n) here.pop += join; n.gold -= fee * to.length;
    for (const [, way] of to) s.units.push({ id: s.next++, kind: 'settler', n: u.n, cell: u.cell, men: each, path: way, trail: [u.cell, ...way], prog: 0, from: next?.id, troop: true });
    if (rest >= 1) { if (p?.length) s.units.push({ id: s.next++, kind: 'traveler', n: u.n, cell: u.cell, men: rest, path: p, prog: 0, from: next.id, to: next.id, move: true, rest: 0 }); else if (next) next.pop += rest; }
    u.arm.forEach((f, t) => { n.stock[t] += f * u.men; });
    for (const o of royalsAt(g, 'army', u.id)) { if (here && here.n === u.n) { o.at = 'village'; o.ref = here.id; } else { const h = home(g, u.n), way = path(g, u.cell, h.cell, u.n) || []; const e = { id: s.next++, kind: 'royal', n: u.n, cell: u.cell, men: 1, path: way, prog: 0, to: { at: 'village', ref: h.id } }; s.units.push(e); o.at = 'road'; o.ref = e.id; } }
    u.men = 0; u.queue = []; u.path = []; g.settled = { men: Math.round(all), villages: to.length }; sweep(g); return null;
  }
  function disband(g, u) {
    const v = villageAt(g, u.cell); if (!v || v.n !== u.n) return '自国の村か城で解散できます';
    v.pop += u.men + u.hurt; u.arm.forEach((f, t) => { g.s.nations[u.n].stock[t] += f * u.men; }); u.men = 0; for (const r of royalsAt(g, 'army', u.id)) { r.at = 'village'; r.ref = v.id; } sweep(g); return null;
  }
  const sweep = g => { g.s.units = g.s.units.filter(u => u.men > 0); };

  /* ---------- 部隊を作成、兵舎、駐屯地 ---------- */
  // men: 駐屯地の段階ごとの人数。reach: 段階ごとの広さ(兵舎の中心からのマス数)。この中の自国の村を取り込む。call: 1つの部隊の人数の目安
  const CAMP = { men: [100, 500, 1000, 3000, 5000, 10000], reach: [0, 3.2, 4.5, 6, 7.5, 9], call: 110, half: 200 };
  const campLv = men => Math.max(1, CAMP.men.filter(k => men >= k).length), campFar = b => CAMP.reach[(b.lv || 1) - 1];
  const troops = (g, b) => armies(g, b.n).filter(u => (u.base || 0) === b.id && !u.raid && u.men > 0), campMen = (g, b) => troops(g, b).reduce((a, u) => a + u.men, 0);
  const inCamp = (b, c, R = campFar(b)) => Math.hypot(X(c) - X(b.cell) - .5, Y(c) - Y(b.cell) - .5) <= R;
  function campCells(g, b) {                            // 駐屯地が占めるマス。村、川、海、急斜面は除く
    const l = [], R = Math.ceil(campFar(b)) + 1, x = X(b.cell), y = Y(b.cell); for (let j = -R; j <= R + 1; j++) for (let i = -R; i <= R + 1; i++) { const u = x + i, v = y + j; if (u < 1 || v < 1 || u >= M - 1 || v >= M - 1) continue; const c = v * M + u; if (inCamp(b, c) && g.at[c] < 0 && SPEED[g.s.terr[c]] && !g.s.bridge[c]) l.push(c); } return l;
  }
  function campSite(g, cell) {                          // 兵舎を建てられる、いちばん近い区画。なければ -1
    const seen = new Set([cell]), q = [[cell, 0]]; for (let i = 0; i < q.length; i++) { const [c, k] = q[i]; if (k < 14) for (const d of [1, -1, M, -M]) if (g.spd[c + d] && !seen.has(c + d)) { seen.add(c + d); q.push([c + d, k + 1]); } }   // 川や崖の向こうの区画は選ばない
    const lands = court(g, 0); let best = -1, bd = 1e9; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const x = X(cell) + i, y = Y(cell) + j; if (x < 1 || y < 1 || x >= M - 3 || y >= M - 3) continue; const c = lotOf(y * M + x, g), d = far(c, cell); if (d < bd && seen.has(c) && within(lands, c) && known(g, 0, c) && free(g, c, true, true) && !LOT.some(k => g.at[c + k] >= 0) && !g.s.villages.some(v => dist(v.cell, c) < (v.n ? 5 : 3))) { bd = d; best = c; } } return best;
  }
  const ownCamp = (g, cell, more = 2) => g.s.barracks.filter(b => !b.n && !b.build && inCamp(b, cell, campFar(b) + more)).sort((a, b) => far(a.cell, cell) - far(b.cell, cell))[0];
  // 部隊を作成: 近い兵士を110人ほど集めて部隊を1つ作り、その場所へ向かわせる。着いたら兵舎を1つ建てる。200人以上の駐屯地からは半分まで、それより小さい駐屯地からは出さない
  const OUTSIDE = '王たちの影響範囲の外には、兵舎を置けません';
  function callTroops(g, cell) {
    const s = g.s; if (!g.spd[cell]) return 'そこへは部隊を送れません'; const old = ownCamp(g, cell), going = new Set(waiting(g).map(u => u.call));
    if ([...going].some(c => dist(c, cell) <= 4)) return 'ここへはもう部隊が向かっています。着くと兵舎が建ちます';
    if (!old && !inCourt(g, 0, cell)) return OUTSIDE;
    if (!old) { if (s.barracks.filter(b => !b.n).length + going.size >= RULE.barracks) return `兵舎は${RULE.barracks}か所までです。兵舎のそばになら送れます`; if (campSite(g, cell) < 0) return '近くに兵舎を建てられる空き地がありません'; }
    const fee = feeOf(g, 0, 'troop', old ? RULE.joinCost : RULE.troopCost), N = s.nations[0];
    const r = reach(g, cell, 0).cost, spare = new Map(s.barracks.filter(b => !b.n && !b.build).map(b => { const k = campMen(g, b); return [b.id, b === old ? 0 : k >= CAMP.half ? k / 2 : 0]; })), part = []; let men = 0;
    for (const u of armies(g, 0).filter(u => u.men >= 3 && !u.rout && !u.fight && !u.job && !u.raid && !u.meet && u.call === undefined && r[u.cell] < 1e9 && !royalsAt(g, 'army', u.id).length).sort((a, b) => r[a.cell] - r[b.cell])) {
      let k = Math.min(u.men, CAMP.call - men), left = spare.get(u.base || 0); if (k < 1) break; if (left !== undefined) { k = Math.min(k, left); if (k < 8) continue; spare.set(u.base, left - k); }
      part.push([u, k]); men += k;
    }
    if (men < 16) return armies(g, 0).length ? '手の空いた兵士が足りません' : '兵士がまだいません。徴兵率を上げると集まります'; if (N.gold < fee) return short(g, fee);
    const l = part.map(([u, k]) => u.men > k * 1.15 ? split(g, u, k / u.men) : u).filter(Boolean).sort((a, b) => b.men - a.men), host = l[0]; if (!host) return '手の空いた兵士が足りません';
    for (const u of l) if (u !== host) merge(g, host, u);
    if (start(g, host, { type: 'go', cell })) return 'そこへ行く道がありません';
    Object.assign(host, { base: old ? old.id : nearBase(g, 0, cell)?.id || 0, call: cell, hold: true, queue: [], mission: null, raid: 0, scout: 0, levy: false, temp: false, post: -1 }); N.gold -= fee; sweep(g); g.called = { fee, men: Math.round(host.men), old }; return null;
  }
  const waiting = g => armies(g, 0).filter(u => u.call !== undefined && !u.rout && u.men > 0);
  function stepCamps(g) {
    const s = g.s, N = s.nations[0]; if (!N.alive) return;
    const back = (u, why) => { delete u.call; delete u.lost; u.hold = false; rebase(g, u, nearBase(g, 0, u.cell)?.id || 0); say(g, 0, why, u.cell); };
    for (const u of waiting(g)) {
      if (!u.men || u.path.length || u.fight || u.job) continue;
      if (dist(u.cell, u.call) > 2) { if (!start(g, u, { type: 'go', cell: u.call }) && u.path.length) continue; if ((u.lost = (u.lost || 0) + 1) >= 10) back(u, '道がふさがり、部隊が拠点へ戻る'); continue; }   // 途中で止まった所には兵舎を建てない
      const old = s.barracks.find(b => !b.n && !b.build && b.site === u.call && dist(b.cell, u.call) <= 14) || ownCamp(g, u.cell); if (old) { enter(g, old, u); continue; }   // 1つの場所に兵舎は1つ。遅れて着いた兵士もそこへ入る
      const c = campSite(g, u.call); if (c < 0 || s.barracks.filter(b => !b.n).length >= RULE.barracks) { back(u, '兵舎を建てられず、部隊が拠点へ戻る'); continue; }
      const no = Array.from({ length: RULE.barracks }, (_, i) => i + 1).find(k => !s.barracks.some(b => !b.n && b.no === k)), b = { id: s.next++, no, n: 0, cell: c, site: u.call, build: 0, siege: 0, mode: 'defend', form: 'mass', lv: 1, ate: [], share: 0, set: { hunt: 24 }, born: s.day };
      s.barracks.push(b); pave(g); enter(g, b, u); say(g, 0, '部隊が駐留し、兵舎が建った', c); (g.camped ||= []).push([b.id, 1, 0]);
    }
    sweep(g);
    for (const b of s.barracks) if (!b.n && !b.build && !b.move) {
      const now = b.lv || 1, men = campMen(g, b), up = campLv(men); let to = now; if (up > now) { to = now + 1; b.low = 0; } else if (now > 1 && men < CAMP.men[now - 1] / 2) { b.low = (b.low || 0) + 2; if (b.low >= 60) { to = now - 1; b.low = 0; } } else b.low = 0;
      if (to === now) continue; b.lv = to; const k = to > now ? absorb(g, b) : 0; if (to < now) restoreVillages(g, b, p => !inCamp(b, p.cell)); claim(g); link(g); (g.camped ||= []).push([b.id, to, k]);
    }
  }
  function enter(g, b, u) {                             // 部隊が兵舎に入る。割り当ても、今の人数に合わせる
    const all = armies(g, 0).reduce((a, o) => a + o.men, 0); delete u.call; delete u.lost; u.base = b.id; const k = campMen(g, b) / Math.max(1, all) * 100; setShare(g, g.s.nations[0], b.id, clamp(k, 0, 100)); rebase(g, u, b.id);
  }
  function absorb(g, b) {                               // 周りの村を取り込む。住民は兵士に加わる。城と、王たちのいる村、王たちが向かっている村は残す
    const s = g.s, bound = new Set(s.units.filter(u => u.kind === 'royal' && !u.n && u.to.at === 'village').map(u => u.to.ref)), l = s.villages.filter(v => !v.n && !v.castle && !v.keep && !v.fair && !(v.raise > 0) && !v.siege && inCamp(b, v.cell + 0, campFar(b) + .3) && !royalsAt(g, 'village', v.id).length && !bound.has(v.id)); if (!l.length) return 0;
    let host = troops(g, b).sort((p, q) => (inCamp(b, q.cell) - inCamp(b, p.cell)) || q.men - p.men)[0]; if (!host) return 0; const men = l.reduce((a, v) => a + v.pop + v.levy, 0);
    host.arm = host.arm.map(f => f * host.men / (host.men + men)); host.morale = (host.morale * host.men + 60 * men) / (host.men + men); host.men += men;
    (b.ate ||= []).push(...l.map(v => ({ id: v.id, cell: v.cell, level: v.level, look: v.look, sq: v.sq }))); drop(g, l); say(g, 0, `駐屯地が大きくなり、村を${l.length}つ取り込んだ`, b.cell); return l.length;
  }
  function drop(g, l) { const s = g.s, ids = new Set(l.map(v => v.id)); s.villages = s.villages.filter(v => !ids.has(v.id)); for (const k in s.roads) if (k.split('-').some(q => ids.has(+q))) delete s.roads[k]; s.walls = s.walls.filter(w => !ids.has(w.id)); }
  // 取り込んだ村を戻す。pick に当たるものだけ。住民は駐屯地の兵士から分ける
  function restoreVillages(g, b, pick = () => true, give = true) {
    const s = g.s, back = [], stay = []; for (const p of b.ate || []) (pick(p) ? back : stay).push(p); b.ate = stay; const made = [];
    for (const p of back) {
      if (s.villages.some(v => dist(v.cell, p.cell) < (v.n ? 5 : 2)) || !LOT.every(d => SPEED[s.terr[p.cell + d]] && !s.fence[p.cell + d])) continue; const v = addVillage(g, 0, p.cell, 0, give ? 1 : p.level); v.id = p.id; v.look = p.look; if (p.sq) v.sq = p.sq; made.push(v);
      if (give) { const l = troops(g, b), all = l.reduce((a, u) => a + u.men, 0), k = Math.min(45, Math.max(0, all - (all > 130 ? 105 : all - 5)) / 1); for (const u of l) u.men -= k * u.men / all; v.pop = Math.max(4, k); }
    }
    return made;
  }
  // 駐屯地をたたんで移る: 村を戻し、部隊は1つになって行き先へ向かう。着くと、そこにまた兵舎が建つ
  function moveCamp(g, id, cell) {
    const s = g.s, b = s.barracks.find(b => b.id === id && !b.n && !b.build); if (!b) return 'この兵舎はまだ動かせません'; const l = troops(g, b); if (!l.length) return 'この兵舎には、いま兵士がいません';
    if (!known(g, 0, cell)) return '霧の中へは移せません'; if (inCamp(b, cell, campFar(b) + 1)) return '今の駐屯地から離れた所を選んでください'; const v = villageAt(g, cell); if (v && v.n) return '敵を攻めるときは、敵に触れて軍を選んでください'; if (!g.spd[cell]) return 'そこへは移せません'; if (!ownCamp(g, cell) && !inCourt(g, 0, cell)) return OUTSIDE; if (!ownCamp(g, cell) && campSite(g, cell) < 0) return '近くに兵舎を建てられる空き地がありません';
    const fee = price(g, RULE.shiftCost); if (l.some(u => u.fight)) return '戦っている間は移せません'; if (!path(g, b.cell, cell, 0)) return 'そこへ行く道がありません'; if (s.nations[0].gold < fee) return short(g, fee);
    const n = (b.ate || []).length; s.barracks = s.barracks.filter(o => o !== b); pave(g); const made = restoreVillages(g, b); s.barracks.push(b); const host = l.filter(u => u.men > 0).sort((p, q) => q.men - p.men)[0];
    const late = l.filter(u => u !== host && u.men > 0 && dist(u.cell, host.cell) > 12); for (const u of l) if (u !== host && u.men > 0 && !late.includes(u)) merge(g, host, u); for (const u of [host, ...late]) Object.assign(u, { call: cell, hold: true, job: null, queue: [], mission: null, levy: false }); sweep(g); claim(g); razeBarrack(g, id); const all = [host, ...late]; for (const u of all) { u.base = nearBase(g, 0, cell)?.id || 0; if (start(g, u, { type: 'go', cell })) { delete u.call; u.hold = false; } } link(g); s.nations[0].gold -= fee; g.moved = { fee, men: Math.round(all.reduce((a, u) => a + u.men, 0)), villages: made.length, lost: n - made.length }; return null;
  }
  // 住民になる: 村を元の段階で戻し、兵士全員が住み着く。入りきらない分は村を育て、それでも余れば近くの自国の村へ移る
  function settleCamp(g, id) {
    const s = g.s, b = s.barracks.find(b => b.id === id && !b.n && !b.build), n = s.nations[0]; if (!b) return 'この兵舎はまだ動かせません'; const l = troops(g, b); if (l.some(u => u.fight)) return '戦っている間は住民になれません'; const men = l.reduce((a, u) => a + u.men + u.hurt, 0);
    s.barracks = s.barracks.filter(o => o !== b); pave(g); let made = restoreVillages(g, b, undefined, false); if (!made.length && men >= 1) { const c = !LOT.some(d => g.at[b.cell + d] >= 0) && !s.villages.some(v => dist(v.cell, b.cell) < 3) ? b.cell : -1; if (c >= 0) made = [addVillage(g, 0, c, 0, 1)]; }
    for (const u of l) { u.arm.forEach((f, t) => { n.stock[t] += f * u.men; }); for (const o of royalsAt(g, 'army', u.id)) { const v = made[0] || home(g, 0); o.at = 'village'; o.ref = v.id; delete o.with; } u.men = 0; } sweep(g);
    for (const p of made) for (const q of made) if (p !== q && !s.links.some(k => k.a === p.id && k.b === q.id || k.a === q.id && k.b === p.id) && dist(p.cell, q.cell) <= 4) connect(g, p, q, path(g, p.cell, q.cell, 0)); s.barracks.push(b); razeBarrack(g, id); claim(g);
    let left = men; const top = new Map(made.map(v => [v, Math.min(topOf(v, g), v.level + 3)])); for (;;) { const room = made.reduce((a, v) => a + v.cap, 0), v = made.filter(v => v.level < top.get(v)).sort((p, q) => p.level - q.level)[0]; if (room >= left || !v) break; v.level++; v.cap = capOf(g, v); }
    const sum = made.reduce((a, v) => a + v.cap, 0) || 1, fill = Math.min(1, left / sum); for (const v of made) { v.pop = Math.max(4, v.cap * fill); left -= v.cap * fill; }
    for (const v of s.villages.filter(v => !v.n && !v.siege && !made.includes(v)).sort((p, q) => dist(p.cell, b.cell) - dist(q.cell, b.cell))) { if (left < 1) break; const k = Math.min(left, Math.max(0, v.cap - v.pop)); v.pop += k; left -= k; } if (left >= 1) { const l = made.length ? made : [home(g, 0)]; for (const v of l) if (v) v.pop += left / l.length; }
    const h = home(g, 0); for (const v of made) if (h && !s.links.some(k => k.a === v.id || k.b === v.id)) { const o = s.villages.filter(o => !o.n && !made.includes(o)).sort((p, q) => dist(p.cell, v.cell) - dist(q.cell, v.cell))[0], p = o && path(g, o.cell, v.cell, 0); if (p) connect(g, o, v, p); }
    claim(g); link(g); say(g, 0, `駐屯地の兵士${Math.round(men)}人が住民になった`, b.cell); g.settled = { men: Math.round(men), villages: made.length }; return null;
  }
  // 解体する: 兵舎をなくす。取り込んだ村は元の段階で戻り(住民は少ない所から育ち直す)、兵士は減らずに王の城へ帰って王の軍に入る
  function razeCamp(g, id) {
    const s = g.s, b = s.barracks.find(b => b.id === id && !b.n && !b.build && !b.move), n = s.nations[0], h = home(g, 0); if (!b) return 'この兵舎はまだ動かせません'; if (!h) return '兵士の帰る城がありません';
    const l = armies(g, 0).filter(u => u.base === id && u.men > 0); if (l.some(u => u.fight)) return '戦っている間は解体できません'; const G = baseOf(g, 0, id); if (G) callOff(g, n, G);
    const k = (b.ate || []).length; s.barracks = s.barracks.filter(o => o !== b); pave(g); const made = restoreVillages(g, b, undefined, false); for (const v of made) v.pop = Math.max(4, v.cap * .1); s.barracks.push(b); razeBarrack(g, id);
    claim(g); for (const u of l) if (u.men > 0) { delete u.call; rebase(g, u, 0); }
    for (const v of made) if (!s.links.some(q => q.a === v.id || q.b === v.id)) { const o = s.villages.filter(o => !o.n && o !== v).sort((p, q) => dist(p.cell, v.cell) - dist(q.cell, v.cell))[0], p = o && path(g, o.cell, v.cell, 0); if (p) connect(g, o, v, p); }
    claim(g); link(g); const men = Math.round(l.reduce((a, u) => a + u.men, 0)); say(g, 0, `兵舎${b.no}を解体し、兵士${men}人が王の城へ戻る`, b.cell); g.razed = { men, villages: made.length, lost: k - made.length }; return null;
  }
  // 迎え撃つ: 選んだ軍が、敵の部隊1つを追って倒しに行く。相手の1.5倍を、近い部隊から集める
  const meeters = (g, id) => armies(g, 0).filter(u => (u.base || 0) === id && u.men >= 5 && !u.rout && !u.raid && !u.job && !u.meet && u.call === undefined);
  function meet(g, id, eid) {
    const e = unit(g, eid); if (!e || !(e.men > 0) || !known(g, 0, e.cell)) return 'その敵は、もう見えません'; const r = reach(g, e.cell, 0).cost, l = meeters(g, id).filter(u => r[u.cell] < 1e9).sort((a, b) => r[a.cell] - r[b.cell]); if (!l.length) return '出せる兵士がいません'; let men = 0, days = 0;
    for (const u of l) { const need = e.men * 1.5 - men; if (need < 3) break; const o = u.men > need * 1.2 && u.men >= 16 ? split(g, u, need / u.men) || u : u; if (!go(g, o, e.cell)) continue; Object.assign(o, { meet: eid, meetTill: g.s.day + 90, hold: true, queue: [], mission: null, scout: 0, levy: false, post: -1 }); men += o.men; }
    if (!men) return 'そこへ行く道がありません'; g.met = { men: Math.round(men), foe: Math.round(e.men) }; return null;
  }
  function stepMeets(g) {
    for (const u of armies(g, 0)) if (u.meet) {
      const e = unit(g, u.meet), to = u.path.at(-1) ?? u.cell; if (u.rout) { u.meet = 0; u.hold = false; continue; }
      if (!e || !(e.men > 0) || g.s.day > u.meetTill || !known(g, 0, e.cell)) { u.meet = 0; u.hold = false; if (!u.fight) { u.levy = true; if (!go(g, u, baseCell(g, u))) u.levy = false; } continue; }
      if (u.fight || dist(to, e.cell) < 1 || dist(u.cell, e.cell) <= 1 || u.path.length && dist(to, e.cell) <= dist(u.cell, e.cell) / 5) continue; const p = u.path[0], k = u.prog; if (go(g, u, e.cell) && u.path[0] === p) u.prog = k;
    }
  }
  // 取り消し: 命令を出す前の記録に戻す
  // 別の側で直した記録をそのまま使う。地形の元の表 map は作り直さない
  function adopt(s, map) { const g = { s, map, H: map.H }; g.fenced = Object.keys(s.fence).length > 0; pave(g); g.rim = rims(s.terr); return g; }
  function rewind(g, s) { g.s = s; g.fenced = Object.keys(s.fence).length > 0; g.rim = rims(s.terr); g.gapDay = -1; g.fogs = (g.fogs || 0) + 1; pave(g); link(g); }

  /* ---------- コンピュータの国 ---------- */
  function placeAiRoyals(g, n) {
    const far = g.s.villages.filter(v => v.n === n.id && !v.castle).sort((a, b) => b.pop - a.pop)[0];
    const heir = g.s.royals.find(r => r.n === n.id && r.role === '王子' && r.alive);
    if (far && heir && heir.at === 'village' && village(g, heir.ref)?.castle) placeRoyal(g, heir.id, 'village', far.id);
  }
  function strengthNear(g, n, cell, r) { return armies(g).filter(u => u.n !== n && dist(u.cell, cell) <= r).reduce((a, u) => a + u.men, 0); }
  const needFor = (g, v) => armies(g, v.n).filter(u => dist(u.cell, v.cell) <= 4).reduce((a, u) => a + u.men, 0) * (1.15 + .25 * bastion(v)) * (g.yard[v.cell]?.n === v.n ? 1 + (shield(g.yard[v.cell]) - 1) / 2 : 1) + v.pop * .16 + 8 + 52 * bastion(v);
  // 攻めの目標にする敵の櫓。柵と石垣だけの所は目標にせず、通り道をふさいでいるときだけ壊す(walk)。目標の番号は -(マス+1)
  const PREY = { far: 6, most: 3, near: 90, crew: 1000 };
  const enemyTowers = (g, n) => { const l = []; for (const c of new Set([...Object.keys(g.s.fence).map(Number), ...g.towers])) { const f = towerAt(g, c); if (f && f.n !== n && g.s.nations[f.n].alive && known(g, n, c)) l.push({ id: -c - 1, n: f.n, cell: c, tower: true }); } return l; };
  const target = (g, id) => { if (!(id < 0)) return village(g, id); const f = towerAt(g, -id - 1); return f && { id, n: f.n, cell: -id - 1, tower: true }; };
  // 櫓を壊すのに要る人数: 壊し終わるまでに矢で失う兵を4割までに抑え、近くの守備兵にも勝てる数
  function needTower(g, t, all) {
    const f = g.s.fence[t.cell], hp = f ? f.hp : wallHp(g.wall[t.cell], t.cell), k = Math.min(TOWER.most, all.filter(o => o.n === t.n && dist(o.cell, t.cell) <= TOWER.range).length) * hp * 20 / .4 / TOWER.every, b = k * TOWER.part, c = k * TOWER.base;
    return Math.max(40, (b + Math.sqrt(b * b + 4 * c)) / 2) + armies(g, t.n).filter(u => dist(u.cell, t.cell) <= 4).reduce((a, u) => a + u.men, 0) * 1.4;
  }
  // 他国の軍がすでに入っている国は攻めない(寄ってたかって攻めない)
  const mobbed = (g, n, id) => armies(g).some(u => u.n !== n && u.n !== id && (village(g, g.s.land[u.cell])?.n === id || u.mission && village(g, u.mission)?.n === id));
  // 攻めの部隊が櫓に射られたら、歩いて近い櫓から先に壊す。人数が足りないときは進み続ける
  function nest(g, u) {
    if (!(u.mission || u.raid) || u.rout || u.job || u.hold || !(u.men > 0) || unit(g, u.foe) && u.fight) return;
    const all = enemyTowers(g, u.n), near = all.filter(t => dist(t.cell, u.cell) <= TOWER.range + 1); if (!near.length || near.some(t => t.cell === u.path.at(-1))) return;
    const r = reach(g, u.cell, u.n, { limit: PREY.near }).cost, t = near.filter(t => r[t.cell] < PREY.near && u.men >= needTower(g, t, all) * .6).sort((a, b) => r[a.cell] - r[b.cell])[0];
    if (t && go(g, u, t.cell) && !u.raid) u.mission = t.id;
  }
  function pickTarget(g, n, from, men, siege = false) {
    const wit = g.s.nations[n].wit || 0, edge = g.s.nations[n].grudgeTill > g.s.day && wit !== 1 ? 1.2 : wit >= 3 && gap(g) ? 1.1 : wit ? mood(g.s.nations[n], 'edge') : g.s.easy ? 1.8 : 1.5, busy = g.s.nations.map(o => ally(g, n, o.id) || o.id !== n && o.alive && !(wit >= 4 && !o.id) && mobbed(g, n, o.id)), grace = wit ? mood(g.s.nations[n], 'grace') : g.s.easy ? 1000 : 500;   // はっきり勝てるときだけ攻める
    const all = enemyTowers(g, n); if (!all.length && !g.s.villages.some(v => v.n !== n && known(g, n, v.cell)) && !g.s.barracks.some(b => b.n !== n && known(g, n, b.cell))) return;   // まだどの国も見つけていない
    let far_ = null; const cost = c => (far_ ||= reach(g, from, n, { limit: 450 }).cost)[c], s0 = id => g.s.nations[id].men || 0; let best = null;
    for (const v of g.s.villages) {
      if (v.n === n || !known(g, n, v.cell) || busy[v.n] || v.castle && !siege && men < 900 || !v.n && g.s.day < grace) continue;
      const need = needFor(g, v);
      if (men < need * edge || cost(v.cell) === Infinity) continue;
      const score = cost(v.cell) + need * .1 + s0(v.n) * .012 - (wit >= 5 && !v.n && v.keep && !v.castle ? 70 : 0) - (wit >= 3 && !v.n && gap(g) ? 50 : 0) - (v.castle ? (siege ? 250 : men > 300 ? 60 : 20) : 0) - (g.s.nations[n].focus === v.n ? g.s.nations[n].art ? !v.n && exposed(g.s.nations[0]) ? 260 : 90 : 25 : 0) - (g.s.nations[n].art && !v.n ? 4 * g.s.nations[n].art : 0) - (g.s.nations[n].grudgeTill > g.s.day && g.s.nations[n].grudge === v.n ? 60 : 0) + random(g) * 15;
      if (!best || score < best.score) best = { v, score };
    }
    for (const t of all) {                             // 櫓も狙う
      if (busy[t.n] || !t.n && g.s.day < grace || men <= needTower(g, t, all) * edge || cost(t.cell) === Infinity) continue;
      const score = cost(t.cell) + PREY.far + 15; if (best && score >= best.score) continue; best = { v: t, score };
    }
    for (const b of g.s.barracks) {                    // 兵舎も狙う
      if (b.n === n || !known(g, n, b.cell) || busy[b.n] || !b.n && g.s.day < grace) continue;
      const need = 20 + armies(g, b.n).filter(u => dist(u.cell, b.cell) <= 4).reduce((a, u) => a + u.men, 0) * 1.15; if (men <= need * edge || cost(b.cell) === Infinity) continue; const score = cost(b.cell) + need * .1 + 15;
      if (!best || score < best.score) best = { v: b, score };
    }
    return best?.v;
  }
  // 斥候: 霧の中を見に行く小さな部隊。まだ見ていない土地のうち、方角を変えながら遠くへ進む
  function scout(g, n, u) {
    const r = reach(g, u.cell, n.id, { limit: 130 }).cost; let best = -1, top = -1e9, a = u.scout ? u.way + random(g) - .5 : random(g) * Math.PI * 2; const off = a => { const x = X(u.cell) + Math.cos(a) * 70, y = Y(u.cell) + Math.sin(a) * 70; return x < 0 || y < 0 || x >= M || y >= M; }; for (let k = 0; k < 8 && off(a); k++) a += .8;   // 地図の外へは向かわない
    const dx = Math.cos(a), dy = Math.sin(a), x0 = X(u.cell), y0 = Y(u.cell);
    for (let c = (random(g) * 7) | 0; c < M * M; c += 7) { if (!(r[c] < 130) || known(g, n.id, c)) continue; const x = X(c) - x0, y = Y(c) - y0, k = x * dx + y * dy - r[c] * .1; if (k > top) { top = k; best = c; } }
    if (best < 0) return false; const o = u.men > 30 ? split(g, u, 12 / u.men) || u : u; if (!go(g, o, best)) return false; o.scout = u.scout || 4; o.way = a; o.levy = false; o.mission = null; o.post = -1; return true;
  }
  function scouts(g, n, from) {                        // 出ている斥候を進め、いなければ1組出す。どこかの国の村を2つ見つけたら終える
    const met = g.s.villages.reduce((k, v) => k + ((n.art ? !v.n : v.n !== n.id) && known(g, n.id, v.cell)), 0) >= (n.art ? 4 : 2), out = armies(g, n.id).filter(u => u.scout);
    for (const u of out) if (!u.path.length && !u.fight || u.rout || u.hold) { if (met || u.rout || u.hold || --u.scout <= 0 || !scout(g, n, u)) u.scout = 0; }
    if (met || out.length >= 3 || g.s.day < 200 || g.s.day < (n.scoutAt || 0)) return; const u = from.filter(u => u.men >= 24 && !u.fight && !u.job && !u.raid && !u.path.length).sort((a, b) => b.men - a.men)[0]; if (u && scout(g, n, u)) n.scoutAt = g.s.day + 40;
  }
  // 総攻め: 難易度3からの敵は、ときどき、城と兵舎の軍を相手にいちばん近い拠点へ集め、休ませてから、全軍で1つの目標へ向かう。n.war は { v 目標, at 集まる所, go 出発したか, till }
  const WAR = { from: 3, pace: .4, rest: [560, 34], part: .72, edge: 1.35, wait: 70, calm: 68 };
  function campaign(g, n, mine, h, weary, threat) {
    const s = g.s, art = n.art, W = n.war, host = mine.filter(u => u.war), quit = () => { for (const u of host) { delete u.war; if (!u.mission && !u.fight) { u.back = true; go(g, u, baseCell(g, u)); } } delete n.war; n.warAt = s.day + pause(n); }, pause = n => WAR.rest[0] - WAR.rest[1] * n.art, sum = l => l.reduce((a, u) => a + u.men, 0);
    if (W) {
      const t = village(g, W.v); if (!t || t.n === n.id || !host.length || weary || threat && threat.men > 60 && dist(threat.cell, h.cell) < 16) return quit();
      const here = host.filter(u => dist(u.cell, W.at) <= 2), late = s.day >= W.till; if (!late && (sum(here) < sum(host) * .85 || here.some(u => u.morale < WAR.calm))) { for (const u of host) if (!u.path.length && !u.fight && dist(u.cell, W.at) > 2) go(g, u, W.at); return; }
      if ((n.wit || 0) >= 4 && !late) { W.walk ??= (path(g, W.at, t.cell, n.id)?.length || 0) / WAR.pace; const pals = s.nations.filter(o => o !== n && o.war && o.alive && ally(g, o.id, n.id) && village(g, o.war.v)?.n === t.n && !(o.war.walk <= W.walk)); if (pals.length) return; }   // 同盟国の軍が遠くから来るなら、着く日がそろうまで待つ
      if (sum(here) < needFor(g, t) * 1.15) return quit();
      for (const u of host) { delete u.war; if (!here.includes(u) || !go(g, u, t.cell)) { u.back = true; go(g, u, baseCell(g, u)); continue; } u.mission = t.id; u.sent = u.men; u.since = s.day; u.raids = 0; u.back = false; u.leg = Math.max(60, u.path.length * 2 - 60); }
      delete n.war; n.warAt = s.day + pause(n); n.rest = s.day + mood(n, 'rest'); if (!t.n) say(g, 0, `${n.name}の大軍が攻めてくる`, W.at); return;
    }
    if (weary || threat || s.day < Math.max(mood(n, 'grace') + 150, n.warAt || 0)) return; const p = s.nations[n.focus ?? 0]; if (!p?.alive || p.id === n.id || ally(g, p.id, n.id)) return;
    if ((n.wit || 0) < 4 && mobbed(g, n.id, p.id)) return;
    const free = mine.filter(u => !u.mission && !u.fight && !u.levy && !u.job && !u.path.length && u.men >= 30 && u.cell === baseCell(g, u)), can = sum(free) * WAR.part; if (can < 150) return;
    const goals = s.villages.filter(v => v.n === p.id && known(g, n.id, v.cell) && (v.castle || v.keep || v.level > 3)).map(v => ({ v, need: needFor(g, v) })).filter(o => can >= o.need * WAR.edge); if (!goals.length) { n.warAt = s.day + 60; return; }
    const posts = [h.cell, ...s.barracks.filter(b => b.n === n.id && !b.build && !b.siege).map(b => b.cell)]; let best = null;
    for (const { v, need } of goals.sort((a, b) => dist(a.v.cell, h.cell) - dist(b.v.cell, h.cell)).slice(0, 3)) { const c = reach(g, v.cell, n.id, { limit: 500 }).cost; for (const at of posts) { const k = c[at] + need * .15 - (v.castle ? 90 : v.keep ? 45 : 0); if (c[at] < 500 && (!best || k < best.k)) best = { k, v, at }; } }
    if ((n.wit || 0) >= 4 && !p.id) for (const o of s.nations) if (o !== n && o.alive && ally(g, o.id, n.id) && !o.war) { o.focus = 0; o.focusTill = s.day + 300; o.warAt = Math.min(o.warAt || 0, s.day); }   // 同盟国にも声をかける
    if (!best) { n.warAt = s.day + 90; return; }
    let far = 0; for (const u of free) { const o = split(g, u, WAR.part) || u; if (o.cell !== best.at && !go(g, o, best.at)) continue; o.war = 1; o.mission = null; far = Math.max(far, o.path.length); } n.war = { v: best.v.id, at: best.at, till: s.day + WAR.wait + far * 2 };
  }
  const exposed = o => o.pop > 500 && o.men < o.pop * .035;
  function commandArmies(g, n) {
    const s = g.s, h = home(g, n.id); if (!h) return;
    scouts(g, n, armies(g, n.id).filter(u => u.cell === n.rally)); const art = n.art || 0, hub = u => baseCell(g, u), camp = u => u.base && s.barracks.find(b => b.id === u.base) || n, mine = armies(g, n.id).filter(u => u.men && !u.rout && !u.hold && !u.scout);
    const wit = n.wit || 0, threat = armies(g).filter(e => e.n !== n.id && !ally(g, e.n, n.id) && village(g, s.land[e.cell])?.n === n.id).sort((a, b) => dist(a.cell, h.cell) - dist(b.cell, h.cell))[0];
    if (threat) {
      const near = mine.filter(u => !u.levy && !u.fight && dist(u.cell, threat.cell) < 24).sort((a, b) => dist(a.cell, threat.cell) - dist(b.cell, threat.cell)); let sum = 0;
      if (near.reduce((a, u) => a + u.men, 0) > threat.men * .8 || dist(threat.cell, h.cell) < 6) for (const u of near) { if (sum > threat.men * 1.4) break; if (go(g, u, threat.cell)) { u.mission = null; sum += u.men; } }
    }
    // すきを突く国からは、都が危なくなると遠征軍が戻って守る
    if (wit >= 3 && threat && dist(threat.cell, h.cell) < 22 && threat.men > mine.reduce((a, u) => a + (dist(u.cell, h.cell) < 22 ? u.men : 0), 0)) for (const u of mine) if (u.mission && !u.fight && dist(u.cell, h.cell) < 90 && go(g, u, hub(u))) { u.mission = null; u.back = true; }
    if (art >= 3) { const p = s.nations[0]; p.crest = Math.max(p.men || 0, (p.crest || 0) * (1 - .0015 * 12)); if (p.alive && p.men < p.crest * .62 && s.day > (n.pounce || 0)) { n.pounce = s.day + 200; n.focus = 0; n.focusTill = s.day + 150; n.rest = Math.min(n.rest || 0, s.day); n.warAt = Math.min(n.warAt || 0, s.day); for (const b of s.barracks) if (b.n === n.id) b.rest = Math.min(b.rest || 0, s.day); } }   // 兵を大きく失った直後をねらう
    if (art && !n.siege && s.day > 300 && s.nations[0].alive && exposed(s.nations[0]) && s.day % 48 < 12) { n.focusTill = 0; n.rest = Math.min(n.rest || 0, s.day); }   // 守りが薄いと気づいたら、休みを切り上げる
    if (s.day >= (n.focusTill || 0)) {                  // 当面の相手を一国にしぼる: 近くて弱い国
      const c = reach(g, h.cell, n.id).cost, foe = s.nations.filter(o => o.alive && o.id !== n.id && !ally(g, o.id, n.id)).sort((a, b) => Math.min(520, c[home(g, a.id).cell]) + a.men * .08 - Math.min(520, c[home(g, b.id).cell]) - b.men * .08)[0];
      const bare = art && s.nations.filter(o => o.alive && !o.id && exposed(o))[0];   // 兵士のほとんどいない国があれば、そこをねらって都まで攻める
      n.focus = bare ? bare.id : art && s.nations[0].alive && random(g) < .4 + .05 * art ? 0 : foe?.id; n.focusTill = s.day + (bare ? 150 : art ? 300 : 500); n.siege = bare ? true : s.day > (wit ? mood(n, 'siege') : s.easy ? 3000 : 2200) && !n.siege;   // 村を削る時期と、兵をためて都を攻める時期を交互に
    }
    // 兵舎の軍は、本城の軍とは別に攻める。難易度が高い国の本城は、同時に2か所まで攻める
    const waves = art >= 5 ? 2 : 1, sorties = u => mine.filter(o => o.mission && o.base === u.base && o.cell !== hub(o)).length;
    const easy = art && n.siege && !n.focus && s.nations[0].alive && exposed(s.nations[0]) && home(g, 0);
    const enough = easy ? Math.max(90, needFor(g, easy) * 1.7) : art && !n.siege ? Math.max(40, Math.min(500, n.men * .22)) : n.siege ? n.men * .5 : Math.min(700, Math.max(60 + Math.min(120, s.day * .06), n.men * .3));
    // 遠征は一度に1つ。帰ったら休む。負けたり、暮らしが悪かったりするときは攻めない。村を滅ぼされた国だけは、早めに取り返しに来る
    const angry = n.grudgeTill > s.day, out = mine.some(u => u.mission && u.cell !== hub(u)), weary = (n.grief || 0) > 8 || n.gold < 0;
    if (art) { for (const u of mine) if (u.mission && u.cell !== hub(u)) camp(u).rest = s.day + (angry ? Math.min(60, mood(n, 'rest')) : mood(n, 'rest')); } else if (out) n.rest = s.day + (angry && wit !== 1 ? 60 : wit ? WIT.rest[wit] : s.easy ? 240 : 150);
    if (art >= WAR.from) campaign(g, n, mine, h, weary, threat);
    for (const u of mine) if (u.sent && !u.back && (u.men < u.sent * (s.easy ? .65 : .5) || s.day - u.since > (s.easy ? 120 : 200) + (u.leg || 0))) { if (u.hitBy !== undefined && s.day - u.hitDay <= 30) repel(g, u, u.hitBy); u.back = true; u.mission = null; u.sent = 0; go(g, u, hub(u)); }   // 損害が大きいか、長引いたら引き上げる
    for (const u of mine) {
      if (u.back && u.cell !== hub(u)) { if (!u.path.length) go(g, u, hub(u)); continue; }
      if (u.path.length || u.fight || u.levy || u.job || u.war) continue;
      const atHome = u.cell === hub(u);
      if (atHome) { u.raids = u.sent = 0; u.back = false; }
      const busy = art ? sorties(u) : out ? 1 : 0; if (atHome && (u.men < (u.base ? 40 : enough) || busy >= (u.base ? 1 : waves) || weary || s.day < (camp(u).rest || 0) && !(art && busy) && !(wit >= 3 && gap(g)))) continue;
      if (!atHome && (!u.mission || weary || (u.raids || 0) >= 2 + (art >> 1))) { u.mission = null; go(g, u, hub(u)); continue; }   // 村を2つ滅ぼしたら引き上げる
      const part = waves > 1 && !u.base && !n.siege ? Math.min(.6, 900 / u.men) : n.siege ? .85 : Math.min(.82, 900 / u.men);        // 大きすぎる遠征軍は消耗が激しいので分ける
      const t = pickTarget(g, n.id, u.cell, atHome ? u.men * part : u.men, !!n.siege);
      if (t) {
        const force = atHome ? split(g, u, part) || u : u;
        if (go(g, force, t.cell)) {
          force.mission = t.id; if (atHome) { camp(u).rest = s.day + mood(n, 'rest'); if (wit >= 4 && !t.n) for (const o of s.nations) if (ally(g, o.id, n.id) && o.alive) { o.rest = Math.min(o.rest || 0, s.day); o.focus = 0; o.focusTill = s.day + 300; o.siege = n.siege; } force.sent = force.men; force.since = s.day; force.leg = art ? Math.max(0, force.path.length * 2 - 100) : 0;   // 遠い国へ向かう軍は、着く前に引き返さないように、歩く日数の分だけ長く出られる
            }
          const lead = n.auto && s.royals.find(r => r.n === n.id && r.alive && r.role === '王族' && r.at === 'village' && village(g, r.ref)?.cell === force.cell);
          if (lead) { lead.at = 'army'; lead.ref = force.id; }
        }
      } else if (!atHome) go(g, u, hub(u));
    }
  }
  function seekBridge(g, n) {                          // 攻める相手がいない、または遠回りすぎるなら橋を架ける
    const h = home(g, n.id); if (!h || n.gold < price(g, RULE.bridgeCost) + 60 || g.s.day < n.bridgeAt) return;
    const stop = new Uint8Array(M * M); for (const v of g.s.villages) if (v.n !== n.id) stop[v.cell] = 1; const wet = reach(g, h.cell, n.id, { wade: true, stop }); let best = null;
    for (const v of g.s.villages) if (v.n !== n.id && wet.cost[v.cell] < (best?.k ?? 1e9)) best = { k: wet.cost[v.cell], v };
    if (!best || reach(g, h.cell, n.id, { limit: best.k + 25 }).cost[best.v.cell] < best.k + 25) { n.bridgeAt = g.s.day + 200; return; }
    for (let c = best.v.cell, first = -1; ; c = wet.prev[c]) {
      if (terrain(g, c) === T.RIVER && !g.s.bridge[c]) first = c;
      if (c === h.cell || wet.prev[c] < 0) { if (first >= 0) buildBridge(g, n.id, first); break; }
    }
    n.bridgeAt = g.s.day + 90;
  }
  // 敵の砦: 攻める相手に近い自分の村のそばに兵舎を建て、兵を置く。兵舎の四隅に櫓を立てる。強い国は、都の四隅にも立てる
  function dig(g, n) {
    const s = g.s, h = home(g, n.id), mine = s.villages.filter(v => v.n === n.id), foes = s.villages.filter(v => v.n !== n.id && !ally(g, v.n, n.id) && known(g, n.id, v.cell)), own = s.barracks.filter(b => b.n === n.id), near = c => foes.reduce((a, v) => Math.min(a, dist(v.cell, c) - (v.n === n.focus ? 12 : 0)), 1e9); if (!h || !foes.length || n.gold < 0) return;
    if (own.length < Math.min(1 + (n.art >> 2), mine.length / 8) && !own.some(b => b.build) && n.gold > price(g, RULE.barrackCost) + 60 && n.men > 60 + 50 * own.length) {
      for (const v of mine.filter(v => !v.siege && !own.some(b => dist(b.cell, v.cell) < 26)).sort((a, b) => near(a.cell) - near(b.cell)).slice(0, 5)) { let done = false; for (let k = 0; k < 24 && !done; k++) { const a = random(g) * 6.3, d = 4 + random(g) * 6, x = X(v.cell) + Math.round(Math.cos(a) * d), y = Y(v.cell) + Math.round(Math.sin(a) * d); if (x > 3 && y > 3 && x < M - 4 && y < M - 4 && !buildBarrack(g, n.id, y * M + x)) { s.barracks.at(-1).share = 30; done = true; } } if (done) break; }
    }
    if (n.art < 3 || n.gold < price(g, 300) + 150 || armies(g, n.id).some(u => u.job)) return;
    for (const [c, R] of [...own.filter(b => !b.build).map(b => [b.cell, 3]), ...(n.art > 5 ? [[h.cell, 8]] : [])]) {
      if (strengthNear(g, n.id, c, 12)) continue; const l = [];
      for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let e = -1; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) { const x = X(c) + i * (R + a), y = Y(c) + j * (R + b), q = y * M + x; if (x < 1 || y < 1 || x >= M - 1 || y >= M - 1) continue; if (s.fence[q]?.n === n.id) { e = q; break; } if (e < 0 && !g.road[q] && canFence(g, n.id, q)) e = q; } if (e >= 0 && (s.fence[e]?.lv || 0) < 3) l.push(e); }
      if (l.length && !fenceCrew(g, n.id, l)) return;
    }
  }
  function think(g, n) {
    const b = budget(g, n), day = g.s.day;
    if (n.art >= NEST.from && n.gold > 150 && (day % RULE.birth > RULE.birth - NEST.save || g.s.royals.some(r => r.n === n.id && r.alive && r.fresh))) { const k = Math.min(n.gold - 150, b.income * 12 * NEST.part); n.gold -= k; n.nest = (n.nest || 0) + k; }   // 次の王族の城のために、少しずつためておく
    n.tax = n.gold < -100 ? 24 : n.gold < 60 ? 20 : n.gold > 500 ? 8 : 14;
    const near = strengthNear(g, n.id, home(g, n.id).cell, 14);
    n.draft = day < 300 ? 6 : near > b.men ? 28 : 11 + Math.min(6, day / 500);
    if (b.income < b.spend && n.gold < (near > b.men * .6 ? -250 : 80)) n.draft = n.gold < 0 ? 4 : 7;   // 敵が迫っていれば、借金をしてでも兵を集める
    if (g.s.easy) n.draft *= .7; else if (!near && !(n.grudgeTill > day)) n.draft *= .85;   // 平時は兵を控えめにする
    if (n.pow) n.draft *= n.pow; if (n.art) { n.draft *= 1 + Math.min(.6, Math.max(0, n.gold) / 4000); if (day % 36 < 12) dig(g, n); }                       // ステージの難しさ: 敵国の徴兵率に掛ける
    n.lean = near ? 50 : g.s.easy ? 20 : 35;
    if (day > 300) seekBridge(g, n); settleHeir(g, n); please(g, n);
    if (n.gold > 700) {                                // 余裕があれば、村のそばの森と湿地を開拓する
      const v = g.s.villages.filter(v => v.n === n.id && v.linked)[Math.floor(random(g) * 12)], l = [];
      if (v) for (let b = -3; b <= 4 && l.length < 5; b++) for (let a = -3; a <= 4 && l.length < 5; a++) { const c = v.cell + b * M + a; if (X(v.cell) + a >= 0 && X(v.cell) + a < M && canClear(g, n.id, c)) l.push(c); }
      if (l.length) clear(g, n.id, l);
    }
    // 発展: 敵が近くにいない村から、同時に進める数をしぼって建設する
    growAll(g, n, g.s.easy ? .05 : .25);
    if (day % 144 < 12) placeAiRoyals(g, n);
  }

  /* ---------- 攻守モードと配置(プレイヤーの軍) ---------- */
  // 持ち場を決める。ring: 領地の外周に等間隔、spread: 領地の中に均等、mass: 1つの拠点に集中
  // from から歩いて行けるマス。通れる所が変わるまで、前の結果を使い回す
  function flood(g, from) {
    let sig = 0; for (let c = 0; c < M * M; c++) if (!g.spd[c]) sig = (sig * 31 + c) | 0; if (g.floodOf !== sig) { g.floodOf = sig; g.flood = new Map(); } let m = g.flood.get(from); if (m) return m;
    m = new Uint8Array(M * M); const q = [from]; m[from] = 1; while (q.length) { const c = q.pop(); for (let k = 0; k < 4; k++) { const d = FLAT[c * 8 + k]; if (d >= 0 && !m[d] && g.spd[d]) { m[d] = 1; q.push(d); } } } g.flood.set(from, m); return m;
  }
  function posts(g, n, G, mine, men) {
    if (G.ref.form === 'mass' || !mine.length) return [G.cell];
    const s = g.s, out = [];
    const way = flood(g, G.cell), open = c => c >= 0 && c < M * M && g.spd[c] && g.at[c] < 0 && way[c];   // 川の向こうなど、城から歩いて行けない所は選ばない
    if (G.ref.form === 'ring') {
      // 外周のマスを並べ、敵にいちばん近い所から、互いに最も離れるように選ぶ
      const ids = new Set(mine.map(v => v.id)), own = new Set(s.villages.filter(v => v.n === n.id).map(v => v.id)), foes = s.villages.filter(v => v.n !== n.id), edge = [];
      for (let c = 0; c < M * M; c++) if (ids.has(s.land[c]) && open(c) && [-1, 1, -M, M].some(d => c + d < 0 || c + d >= M * M || !own.has(s.land[c + d]))) edge.push(c);
      const want = Math.max(1, Math.min(40, edge.length, Math.floor(men / tune(G.ref, 'size')))), far = edge.map(() => 1e9); let k = 0, bk = 1e9;
      edge.forEach((c, i) => { const d = Math.min(...foes.map(f => dist(f.cell, c))); if (d < bk) { bk = d; k = i; } });
      while (edge.length && out.length < want) { const c = edge[k]; out.push(c); far[k] = -1; let b = 0; edge.forEach((e, i) => { far[i] = Math.min(far[i], Math.hypot(X(e) - X(c), Y(e) - Y(c))); if (far[i] > far[b]) b = i; }); if (far[b] < 2) break; k = b; }
    } else {
      const want = Math.max(1, Math.min(mine.length, 30, Math.floor(men / tune(G.ref, 'size')))), far = new Map(mine.map(v => [v, 1e9])); let v = [...mine].sort((a, b) => dist(a.cell, G.cell) - dist(b.cell, G.cell))[0];
      while (v && out.length < want) {
        const c = [-1, -M, 2, 2 * M, -M - 1].map(d => v.cell + d).find(open); out.push(c ?? v.cell);
        far.delete(v); let next = null; for (const [o, d] of far) { const k = Math.min(d, dist(o.cell, v.cell)); far.set(o, k); if (!next || k > far.get(next)) next = o; } v = next;
      }
    }
    return out.length ? out : [G.cell];
  }
  const send = (g, u, c) => u.cell === c && !u.path.length || u.path.length && u.path.at(-1) === c || go(g, u, c);
  // 軍に加わった王族: その拠点の部隊に同行する。攻めの命令中は、攻める部隊についていく
  function escort(g, n) {
    if (!g.s.day) return;
    for (const r of g.s.royals) {
      if (r.with === undefined || r.n !== n.id || !r.alive) continue; const G = bases(g, n.id).find(b => b.id === r.with); if (!G) { delete r.with; continue; }
      const raid = !!G.ref.raid, ok = u => u && u.men >= 8 && u.kind === 'army' && u.base === G.id && !u.rout && (!raid || u.raid), now = unit(g, r.at === 'army' ? r.ref : r.at === 'road' ? unit(g, r.ref)?.to.ref : -1); if (ok(now)) continue;
      const c = royalCell(g, r), l = armies(g, n.id).filter(ok), far = u => dist(u.cell, G.cell) - Math.min(40, u.men / 5), to = l.find(u => r.at === 'army' && u.cell === c) || l.sort((a, b) => far(a) - far(b))[0];
      if (to) { if (r.at === 'army' && to.cell === c) r.ref = to.id; else placeRoyal(g, r.id, 'army', to.id); }
    }
  }
  function join(g, id, base) {                         // base が null なら城へ戻す
    const r = g.s.royals.find(r => r.id === id); if (!r || !r.alive) return 'この王族はもういません'; const seat = r.base && village(g, r.base.v), h = seat && seat.n === r.n && seat.keep ? seat : home(g, r.n);
    if (base === null) { delete r.with; return h && r.at !== 'village' ? placeRoyal(g, id, 'village', h.id) : null; }
    r.with = base; escort(g, g.s.nations[r.n]); return null;
  }
  function command(g, n) { regroup(g, n); escort(g, n); if (bases(g, n.id).some(b => b.ref.mode === 'attack') || armies(g, n.id).some(u => u.scout)) scouts(g, n, armies(g, n.id).filter(u => !u.hold)); allot(g, n); for (const G of bases(g, n.id)) { march(g, n, G); if (G.ref.mode !== 'manual') lead(g, n, G); } }
  // 拠点ごとの攻めの命令: 所属する兵士の一部が拠点に集まり、そろってから、選んだ村か城を攻める。残りは守りにつく
  // 1つの軍が、手の空いた兵士のいるかぎり、いくつもの目標を同時に攻められる。始めの目標は ref.raid、続きは ref.raid.more に並ぶ。部隊の u.raid が目標の番号
  const raids = G => { const q = G.ref.raid; return q ? [q, ...q.more || []] : []; }, setRaids = (G, l) => { const [q, ...more] = l; if (q) { delete q.more; if (more.length) q.more = more; for (const o of more) delete o.more; } G.ref.raid = q || null; };
  const spare = (g, n, id) => armies(g, n).filter(u => (u.base || 0) === id && u.men >= 8 && !u.raid && !u.rout && !u.job && !(u.hold && (u.path.length || u.queue?.length)));   // まだ攻めに出せる部隊
  // 好きな場所への攻め: 目標の番号は -(マス+1)。着いたら SWEEP.r マス以内の敵を近い順に倒し、SWEEP.stay 日のあいだ敵がいなければ戻る
  const SWEEP = { r: 8, stay: 60 }, spotOf = vid => vid < 0 ? -vid - 1 : -1;
  const preyAt = (g, n, c) => { const s = g.s, ok = o => o.n !== n && dist(o.cell, c) <= SWEEP.r && known(g, n, o.cell); return [...armies(g).filter(u => u.men > 0 && ok(u)), ...s.villages.filter(ok), ...s.barracks.filter(b => !b.build && ok(b)), ...enemyTowers(g, n).filter(ok)]; };
  const needAt = (g, n, c) => { const l = preyAt(g, n, c); return Math.max(l.reduce((k, o) => k + (o.kind === 'army' ? o.men * 1.15 : 0), 0) + 8, ...l.map(o => o.pop === undefined ? o.tower ? needTower(g, o, l.filter(t => t.tower)) : 0 : needFor(g, o))); };
  function raid(g, n, id, vid) {
    const G = bases(g, n.id).find(b => b.id === id), c = spotOf(vid), v = c >= 0 ? { cell: c, n: -1 } : village(g, vid); if (!G) return 'この拠点はまだ使えません'; if (!v || v.n === n.id) return '敵の村か城を選んでください'; if (!known(g, n.id, v.cell)) return '霧の中です。まだ見えていません';
    if (!(reach(g, G.cell, n.id).cost[v.cell] < 1e9)) return 'そこへ行く道がありません。橋を架けると渡れることがあります';
    const l = spare(g, n.id, id).sort((a, b) => dist(b.cell, G.cell) - dist(a.cell, G.cell)), all = l.reduce((k, u) => k + u.men, 0); if (all < 16) return raids(G).length ? 'この軍に、もう攻めに出せる兵士がいません' : '攻めに出せる兵士がいません';
    // 割合を決めていなければ、目標の守りの2倍を目安に送り、次の命令の分を残す
    let left = all * tune(G.ref, 'sortie') / 100, men = 0; if (G.ref.set?.sortie === undefined) left = Math.min(left, Math.max(all * .4, (c >= 0 ? needAt(g, n.id, c) : needFor(g, v)) * 2, 16)); if (all - left < 16 && raids(G).length) left = all;
    for (const u of l) { if (left < 6) break; const o = u.men > left * 1.15 && u.men >= 16 ? split(g, u, left / u.men) || u : u; o.raid = vid; o.hold = false; o.mission = null; o.levy = false; o.post = -1; left -= o.men; men += o.men; }
    const on = raids(G), old = on.find(q => q.v === vid); if (old) { old.go = false; old.till = g.s.day + 60; } else setRaids(G, [...on, { v: vid, go: false, till: g.s.day + 60 }]); escort(g, n); g.raided = Math.round(men); march(g, n, G); return null;
  }
  // 攻めをやめて戻る。vid を渡すと、その目標への攻めだけをやめる
  function callOff(g, n, G, vid) { setRaids(G, vid ? raids(G).filter(q => q.v !== vid) : []); for (const u of armies(g, n.id)) if (u.raid && u.base === G.id && (!vid || u.raid === vid)) { u.raid = 0; if (!u.fight) { u.path = []; if (go(g, u, G.cell)) u.levy = true; } } }
  function march(g, n, G) {
    const on = raids(G), mine = armies(g, n.id).filter(u => u.raid && u.men > 0 && u.base === G.id); for (const u of mine) if (u.rout || !on.some(q => q.v === u.raid)) u.raid = 0;
    for (const q of on) charge(g, n, G, q, mine.filter(u => u.raid === q.v && u.men > 0));
  }
  function charge(g, n, G, q, l) {                     // 1つの目標へ向かう部隊を動かす
    const c = spotOf(q.v); let v = village(g, q.v);
    if (c >= 0) {                                      // 好きな場所: 近くの敵を1つずつ目標にし、いなければその場所で待つ
      v = { cell: c, n: -1 }; const foe = q.go && l.length && preyAt(g, n.id, c).sort((a, b) => dist(a.cell, c) - dist(b.cell, c)), r = foe?.length && reach(g, l[0].cell, n.id).cost, t = r && foe.find(o => r[o.cell] < 1e9);
      if (t) { v = { cell: t.cell, n: t.n }; delete q.rest; } else if (l.some(u => dist(u.cell, c) <= 2)) { q.rest ??= g.s.day + SWEEP.stay; if (g.s.day >= q.rest) { say(g, n.id, '攻めた場所に敵がいなくなり、部隊が拠点へ戻る', c); return callOff(g, n, G, q.v); } }
    }
    if (!v || v.n === n.id) { say(g, n.id, '攻めの命令を果たし、部隊が拠点へ戻る', v?.cell ?? G.cell); return callOff(g, n, G, q.v); }
    if (!l.length) { say(g, n.id, '攻めの部隊が敗れた', v.cell); setRaids(G, raids(G).filter(o => o !== q)); return; }
    for (const u of l) if (u.men > 0 && !u.fight) for (const e of l) if (e !== u && e.men > 0 && !e.fight && e.men <= u.men && dist(e.cell, u.cell) <= 1) merge(g, u, e);
    const on = l.filter(u => u.men > 0), sum = o => o.reduce((k, u) => k + u.men, 0);
    if (!q.go && (g.s.day >= q.till || sum(on.filter(u => dist(u.cell, G.cell) <= 4)) >= sum(on) * .85)) q.go = true;
    const nests = q.go ? enemyTowers(g, n.id) : [];
    for (const u of on) if (!u.fight) { const t = u.path.length && nests.find(t => t.cell === u.path.at(-1) && dist(t.cell, u.cell) <= TOWER.range + 1), to = t ? t.cell : q.go ? v.cell : G.cell; if (u.cell !== to && u.path.at(-1) !== to) go(g, u, to); }
  }
  function lead(g, n, G) {                             // 1つの軍(城か兵舎)を動かす。受け持ちは、その拠点にいちばん近い村
    const s = g.s, o = G.ref, h = G, all_ = bases(g, n.id).filter(b => b.id === G.id || armies(g, n.id).some(u => (u.base || 0) === b.id)), kin_ = all_.filter(b => b.cell === h.cell && (b.id === h.id || b.ref.mode !== 'manual')), near_ = c => all_.reduce((a, b) => dist(b.cell, c) < dist(a.cell, c) ? b : a).cell === h.cell;
    const ours = c => near_(c) && (kin_.length < 2 || kin_[Math.floor((Math.atan2(Y(c) - Y(h.cell), X(c) - X(h.cell)) / Math.PI / 2 + 1) % 1 * kin_.length)].id === h.id);   // 同じ城に集まる軍は、方角で受け持ちを分ける
    const all = armies(g, n.id).filter(u => u.men > 0 && !u.rout && !u.hold && !u.raid && !u.scout && !u.job && !u.fight && u.base === G.id && !(u.levy && u.path.length));
    for (const u of all) if (u.men > 0) for (const e of all) if (e !== u && e.men > 0 && e.men <= u.men && dist(e.cell, u.cell) <= 1 && (u.mission ? e.mission === u.mission : !e.mission && (e.post === u.post || o.mode === 'attack'))) merge(g, u, e);   // 同じ目的で並んだ部隊は一つになる
    const free = all.filter(u => u.men > 0), used = new Set(); if (!free.length) return;
    const men = free.reduce((a, u) => a + u.men, 0), mine = s.villages.filter(v => v.n === n.id && ours(v.cell)), sum = l => l.reduce((a, u) => a + u.men, 0);
    // 近い順に、必要な人数になるまで集める
    const gather = (cell, need, far, held = null) => { const l = []; let k = 0; for (const u of free.filter(u => !used.has(u) && u !== held && dist(u.cell, cell) <= far).sort((a, b) => dist(a.cell, cell) - dist(b.cell, cell))) { if (k >= need) break; l.push(u); k += u.men; } return [l, k]; };
    const push = o.mode === 'attack', host = push && o.form === 'mass' ? [...free].sort((a, b) => b.men - a.men)[0] : null;   // 攻めの本隊は小競り合いに戻らない
    // 迎撃: 領地に入った敵と、村のすぐそばの敵
    const threats = armies(g).filter(e => e.n !== n.id && near_(e.cell) && (village(g, s.land[e.cell])?.n === n.id || g.bar.get(e.cell)?.n === n.id || s.villages.some(v => v.n === n.id && dist(v.cell, e.cell) <= 5))).sort((a, b) => dist(a.cell, h.cell) - dist(b.cell, h.cell));
    // 同じ城のほかの軍が、もう向かわせた人数(sent)と、出せる人数(more)も数えて、力を合わせて迎え撃つ
    const pals = kin_.length > 1 ? armies(g, n.id).filter(u => u.men > 0 && (u.base || 0) !== G.id && kin_.some(b => b.id === (u.base || 0)) && !u.rout && !u.hold && !u.raid && !u.scout && !u.job) : [];
    for (const e of threats.slice(0, 8)) {
      let sent = 0, more = 0; for (const u of pals) if (u.path.at(-1) === e.cell || u.cell === e.cell) sent += u.men; else if (!u.fight && !u.mission && dist(u.cell, e.cell) <= tune(o, 'hunt')) more += u.men; if (sent >= e.men * 1.35) continue;
      const [l, k] = gather(e.cell, e.men * 1.35 - sent, push ? 14 : tune(o, 'hunt'), dist(e.cell, h.cell) < 7 && e.men > 150 ? null : host);
      if (k + sent + more < e.men * .7 && dist(e.cell, h.cell) > 6) continue;      // 勝ち目がなければ持ち場で守る
      const need = e.men * 1.5; for (const w of l) { const u = o.ate && w.men > need * 1.6 && w.men >= 16 ? split(g, w, need / w.men) || w : w; if (u !== w) used.add(w); if (send(g, u, e.cell)) { used.add(u); u.mission = null; } }   // 駐屯地からは、要る人数だけを出す
    }
    if (o.mode === 'attack') {                         // 遠征: 拠点から決めた範囲の中にある、見えている敵の村、城、櫓を攻める
      const roam = tune(o, 'roam'), towers = enemyTowers(g, n.id), prey = [...s.villages.filter(v => v.n !== n.id && known(g, n.id, v.cell)), ...towers].filter(v => dist(h.cell, v.cell) <= roam);
      for (const u of free) if (u.mission) { const t = target(g, u.mission); if (t && t.n !== n.id && u.path.length && dist(h.cell, t.cell) <= roam) used.add(u); else u.mission = null; }
      const main = host, busy = main && (used.has(main) || armies(g, n.id).some(u => u.base === G.id && u !== main && u.mission && u.men > men * .25)), way = main && !busy && reach(g, main.cell, n.id).cost;   // 集中配置で攻めるのは本隊だけ
      if (!s.nations[o.aim]?.alive || o.aim === n.id || s.day >= (o.aimTill || 0)) {   // しばらく一国にしぼって攻める: 近くて弱い国
        const c = reach(g, h.cell, n.id).cost, foe = s.nations.filter(e => e.alive && e.id !== n.id).map(e => [e.id, Math.min(400, c[home(g, e.id).cell]) + (e.men || 0) * .05]).sort((a, b) => a[1] - b[1])[0]; o.aim = foe?.[0]; o.aimTill = s.day + 1200;
      }
      const aim = v => (v.n === o.aim ? (main ? 60 : 18) : 0) - (v.tower ? PREY.far : 0); let few = 0;
      const near = busy ? [] : main ? prey.filter(v => way[v.cell] < 1e9).map(v => [v, way[v.cell] - (v.castle && men > 400 ? 40 : 0) - aim(v)]).sort((a, b) => a[1] - b[1]) : prey.map(v => [v, Math.min(...free.filter(u => !used.has(u)).map(u => dist(u.cell, v.cell))) - (v.castle && men > 400 ? 12 : 0) - aim(v)]).sort((a, b) => a[1] - b[1]);
      for (const [v] of near.filter(([v]) => !v.tower || few++ < PREY.most).slice(0, o.form === 'mass' ? 5 : 8)) {
        const need = Math.max(v.tower ? needTower(g, v, towers) : needFor(g, v), v.castle ? (s.nations[v.n].men || 0) * .45 : 0) * tune(o, 'odds') / 100, [l, k] = main ? (l => [l, sum(l)])(free.filter(u => !used.has(u) && dist(u.cell, main.cell) <= 2)) : gather(v.cell, need, Math.max(40, roam + 30)); if (!l.length || k < need || main && k < men * .5) continue;
        const r = reach(g, v.cell, n.id).cost, able = l.filter(u => r[u.cell] < 1e9); if (sum(able) < need) continue;
        for (const u of able) if (go(g, u, v.cell)) { u.mission = v.id; used.add(u); }
        if (o.form === 'mass') break;
      }
    }
    // 配置: 残りの部隊を持ち場へ
    const rest = free.filter(u => !used.has(u)); if (!rest.length) return;
    const size = sum(rest), key = o.form + '/' + all_.length + '/' + mine.length + '/' + Math.round(Math.log2(size + 1) * 2) + '/' + tune(o, 'size');
    if (o.postKey !== key || s.day >= (o.postTill || 0)) { o.posts = posts(g, n, G, mine, size); o.postKey = key; o.postTill = s.day + 160; }
    const got = new Map(o.posts.map(c => [c, 0]));
    const each = size / o.posts.length;
    for (const u of rest) if (got.has(u.post) && got.get(u.post) < each) got.set(u.post, got.get(u.post) + u.men); else u.post = -1;
    for (const u of [...rest].sort((a, b) => b.men - a.men)) {
      while (u.men > each * (o.mode === 'attack' ? 4 : 1.7) && each >= 10 && u.men >= 24) {      // 大きすぎる部隊は分けて、空いた持ち場へ
        const half = split(g, u, Math.min(.5, each / u.men)); if (!half) break; if (got.has(u.post)) got.set(u.post, got.get(u.post) - half.men); post(g, half, got, each);
      }
      if (u.post < 0) post(g, u, got, each); else send(g, u, u.post);
    }
  }
  function post(g, u, got, each) {
    let best = -1, bk = 1e9; for (const [c, k] of got) { const v = dist(u.cell, c) + (k >= each * .9 ? 200 + 100 * k / each : k / each * 10); if (v < bk) { bk = v; best = c; } }
    u.post = best; u.levy = false; got.set(best, got.get(best) + u.men); send(g, u, best);
  }

  // グラフ用の記録: 自国のお金、住民、兵士、幸福。長くなったら1つおきに間引く
  function record(g) {
    const s = g.s, n = s.nations[0], h = s.hist ||= { every: 5, rows: [] }; if (s.day % h.every) return; let a = 0, b = 0; for (const v of s.villages) if (!v.n) { a += v.happy * v.pop; b += v.pop; }
    const now = budget(g, n); h.rows.push([s.day, Math.round(n.gold), Math.round(now.pop), Math.round(now.men), Math.round(b ? a / b : 0)]);
    if (h.rows.length > 240) { h.every *= 2; h.rows = h.rows.filter(r => r[0] % h.every === 0); }
  }
  // 柵を作る予定の場所には、村を作らない
  function stakes(g) { const s = g.s; g.staked = new Set(); for (const u of s.units) for (const j of [u.job, ...(u.queue || [])]) if (j?.type === 'fence') for (const c of j.list) g.staked.add(c); for (const u of s.units) if (u.call !== undefined) for (let j = -2; j <= 3; j++) for (let i = -2; i <= 3; i++) g.staked.add(u.call + i + j * M); }
  function step(g) {
    const s = g.s; if (s.over) return; s.day++;
    stakes(g);
    if (s.day % 10 === 1) link(g);
    if (s.day % 5 === 0) for (const n of s.nations) if (n.alive) stepPlots(g, n); if (s.day && s.day % 5 === 0) stepRings(g); if (s.day) stepCourt(g);
    if (s.day % RULE.birth === 0) for (const n of s.nations) birth(g, n.id);
    serve(g);
    stepFlow(g); if (s.day % BUSY.visit === 0) for (const n of s.nations) if (n.alive) { visits(g, n); strolls(g, n); }
    if (s.gaps && s.day % 50 === 0) for (const c in s.gaps) if (s.gaps[c].till < s.day || s.fence[c]) delete s.gaps[c];
    stepWalls(g); stepKeeps(g); stepRoads(g); stepOrder(g); if (s.day % 5 === 0) record(g); if (s.day % TOWER.every === 0) shoot(g);
    for (const b of s.barracks) if (b.siege && s.day - b.seen > 3) b.siege = Math.max(0, b.siege - 2);
    for (const n of s.nations) if (n.alive) {
      const b = budget(g, n); n.income = b.income; n.spend = b.spend; n.pop = b.pop; n.men = b.men;
      // 開拓費: 収入の一部を先に取り分け、兵士の維持費に使わせない。徴兵を増やしても分村と開拓が止まらない
      const w = s.units.find(u => u.n === n.id && u.wait && !u.done), dig = w ? b.income * RULE.clearShare : 0;
      const till = Math.min(b.income * RULE.plowShare, Math.max(0, price(g, RULE.plowMax) - (n.till || 0))); n.till = (n.till || 0) + till; if (w) w.fund = (w.fund || 0) + dig;
      n.gold = clamp(n.gold + b.income - till - dig - b.spend, -9999, RULE.goldMax); n.short = (b.pop + b.men) * n.draft / 100 - b.men;
      if (!n.id) n.peace = clamp((n.peace || 0) + (guarding(g, n) ? RULE.peaceUp : -RULE.peaceDown), 0, RULE.peace);   // 守りモードを続けると、400日かけて幸福が20まで上がる
      if (n.fete) n.fete = n.fete < .1 ? 0 : n.fete * RULE.calm;
      if (n.glory) n.glory = n.glory < .1 ? 0 : n.glory * RULE.calm;
      if (n.grief) n.grief = n.grief < .1 ? 0 : n.grief * RULE.calm;
      if ((s.day + n.id * 3) % 12 === 0) { if (n.id) think(g, n); else growAll(g, n, .34); if (n.auto) commandArmies(g, n); }
      stepMend(g, n);
      if (!n.auto && s.day % 8 === 0) command(g, n);
      craft(g, n);
    }
    for (const v of [...s.villages]) { stepVillage(g, v); if (v.siege && s.day - v.seen > 3) v.siege = Math.max(0, v.siege - 2); if (!v.siege && v.from) delete v.from; }
    for (const u of [...s.units]) if (u.men > 0) (u.kind === 'army' ? stepArmy : stepOther)(g, u);
    if (s.day % 2 === 0) { stepMeets(g); stepCamps(g); } if (s.orders?.length) stepOrders(g);
    sweep(g); clearFog(g);
  }
  return { WAYSIDE, loseRoyal, fall, moods, fairSite, fairFee, makeFair, byFair, feteFee, feteWait, holdFete, triumph, nestSpots, stakes, adopt, rims, pave, tempo, settler: addVillage, topOf, numbered, founded, barren, CAMP, campFar, campCells, campMen, inCamp, ownCamp, campSite, callTroops, moveCamp, settleCamp, razeCamp, campRing, seatCost, moveSeat, royalName, birth, foundSite, foundSeat, order, unorder, orderFee, orderGoal, orderFrom, orderName, spotOf, SWEEP, feeOf, reachOf, linked, holed, resistOf, meet, meeters, stepCamps, rewind, orderFence, seatsOf, seatFar, far, raids, spare, BUSY, flowOf, walkOf, walked, bustle, WAY, wayEnd, planWay, buildWay, digging, claim, link, fall, SCAPES, CLIME, courted, isFull, price, rise, squared, orderOf, regrid, relane, stepOrder, gridLot, ORDER, bastion, keepFor, stepKeeps, isKeep: v => v.castle || v.keep > 0, big, paveMax, plow, armies, ownLand, power, inside, courtFar, domains, within, court, inCourt, zone, courtWay, alive, wind, trek, plotSite, debt, FENCE, TOWER, CLEAR, ARMS, CARE, care, PEN, taxOf, lookFor, repel, pen, caged, bases, baseOf, guarding, TUNE, tune, setShare, shareOf, wants, allot, nearBase, rebase, strong, armed, canFence, pickTarget, towerAt, enemyTowers, needTower, target, MEND, canMend, mendWork, fenceCost, fenceCrew, give, stop, lastCell, buildBarrack, moveBarrack, stayBarrack, barrackSite, removeBarrack, clearable, canClear, clear, clearCost, cancelWork, landRate, lotOf, LOT, improve, canPave, roadOf, paved, PAVE, command, raid, known, callOff, needFor, develop, canGrow, cells, ROAD, STAGE, PAVED, create, restore, step, think, go, path, reach, budget, buildBridge, placeRoyal, join, escort, split, disband, homestead, stepPlots, wantedHappy, growth, moraleGoal, royalBoost, royalCell, royalsAt, home, village, unit, villageAt, terrain, speed, dist, X, Y, RULE, WALL, wallAt, wallHp, wallMax, townWalls, towered, TOWN, SPEED, TIRE, GUARD, WEAR, GLOOM, rough, narrow, T, M };
})();
if (typeof module !== 'undefined') module.exports = Sim;
