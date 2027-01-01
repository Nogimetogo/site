// 惑星アルテラの20ステージと、7つの秩序。表と、始め方と、評価だけを持つ。画面は globe.js。
const Stages = (() => {
  // 秩序: 国の広がり方。プレイヤーは1つを選び、その秩序で20の領地を征服する。hard は、その秩序で進む難しさの目安(1〜5)
  const ORDERS = [
    { id: 'centrum', name: 'CENTRUM', kana: 'ケントルム', text: '中央から放射状に大きくなる', good: '大きな町と多い税。城壁も固い', bad: '王を失うと大きく乱れる', hard: 1, ink: '#6b5b82' },
    { id: 'orbis', name: 'ORBIS', kana: 'オルビス', text: '円を重ねて広がる', good: '円の重なる所が早く育つ', bad: '重なりを落とされると痛手が大きい', hard: 2, ink: '#a3664a' },
    { id: 'linea', name: 'LINEA', kana: 'リネア', text: '川と道と山のふもとに沿って伸びる', good: '道の上の兵士が速い。遠くまで広がる', bad: '城壁がもろく、攻められると弱い', hard: 4, ink: '#4f7d64' },
    { id: 'grid', name: 'GRID', kana: 'グリッド', text: '同じ間隔で規則正しく広がる', good: '狭い土地に多くの人。税も多い', bad: '村、柵、部隊の費用が高い', hard: 2, ink: '#54739a' },
    { id: 'lumen', name: 'LUMEN', kana: 'ルーメン', text: '色の点のように散らばって広がる', good: 'いちばん遠くまで広がる。村が安い', bad: '往来と技術が育ちにくく、発展が遅い。守りももろい', hard: 5, ink: '#a07c30' },
    { id: 'rhizoma', name: 'RHIZOMA', kana: 'リゾーマ', text: '中心を持たず、つながって広がる', good: '王を失っても乱れにくい。村が安い', bad: '兵士の足が遅い', hard: 3, ink: '#7c8148' },
    { id: 'void', name: 'VOID', kana: 'ヴォイド', text: '空白を囲んで形をつくる', good: '空白を守ると幸福が上がる', bad: '空白に敵が入ると幸福が大きく下がる', hard: 4, ink: '#5d5851' },
  ];
  const LANDS = ['アルデン大陸', 'シノメ大陸', 'ルミエ大陸', 'カルグ大陸'], LAND = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3];    // 20の領地がどの大陸にあるか
  // 難しさは、敵の戦略(wit)、敵の強さ(might)、始まりの地形(rough)の3つ。どれも1〜5。どれが難しいかはステージごとに違う
  const WIT = [null, ['のんびり', 'ほとんど攻めてこない'], ['用心深い', 'はっきり勝てるときだけ攻めてくる'], ['抜け目ない', '主力が遠くへ出ると、すきを突いてくる'], ['同盟', '敵どうしは戦わず、時期を合わせて攻めてくる'], ['名将', '同盟を組み、王族の城と都を早くからねらう']];
  // pow: 敵の徴兵率の倍率、soft: 敵の兵のもろさ、gold: 始めのお金、men: 始めの兵士、boon: 毎日得るお金、know: 武器の知識、easy: 敵の国づくりがゆっくり
  const MIGHT = [null,
    { word: '弱い', pow: .2, soft: 2.6, gold: 60, men: 15, boon: 0, know: 0, easy: true },
    { word: 'やや弱い', pow: .5, soft: 2.1, gold: 260, men: 45, boon: .3, know: 0 },
    { word: 'ふつう', pow: .58, soft: 1.9, gold: 400, men: 60, boon: .5, know: 0 },
    { word: '強い', pow: .66, soft: 1.75, gold: 600, men: 90, boon: .8, know: 400 },
    { word: 'とても強い', pow: .72, soft: 1.65, gold: 1000, men: 150, boon: 1.5, know: 2500 },
  ];
  const ROUGH = [null, '豊かな平野', '平地が多い', '平地が少ない', 'けわしい', 'ほとんど平地がない'];
  const FEATURE = { wood: '森に囲まれる', peak: '山に囲まれる', bog: '沼に囲まれる', water: '川と水辺に囲まれる', open: '' };
  const GROWN = [0, 0, 150, 160, 240, 320, 420, 520, 620, 720, 840], OWN = [0, 600, 400, 300, 300, 260, 260, 260, 260, 260, 260];
  /*TABLE*/
  // 名前、地形番号、形、地勢、自国の都のマス、敵国と都のマスと秩序、都のまわりの地形、難しさ(戦略、強さ、地形)。並びはやさしい順
  const TABLE = [
    ['アルデン', 1037, 0, 6, 47322, [[1, 25248, 'grid']], 'open', [1, 1, 1]],
    ['ソルナ', 1074, 1, 1, 38526, [[3, 21258, 'orbis']], 'open', [1, 1, 1]],
    ['グレイモア', 1111, 5, 6, 18495, [[2, 15555, 'linea']], 'wood', [2, 3, 3]],
    ['オブシディア', 1148, 0, 8, 54927, [[3, 41523, 'void']], 'wood', [3, 3, 1]],
    ['白鳥の渡し', 1185, 7, 6, 88482, [[2, 61629, 'orbis'], [3, 84522, 'grid']], 'water', [3, 3, 1]],
    ['風切り谷', 1222, 0, 7, 75936, [[1, 89328, 'centrum'], [2, 77925, 'rhizoma']], 'open', [2, 3, 2]],
    ['トルンの森', 1259, 0, 9, 76008, [[2, 53928, 'linea'], [3, 91404, 'void']], 'open', [3, 3, 1]],
    ['大岩の門', 1296, 9, 1, 14601, [[2, 46254, 'grid'], [3, 40581, 'lumen']], 'water', [2, 3, 3]],
    ['月見峠', 1333, 2, 1, 57678, [[1, 82644, 'orbis'], [2, 34653, 'linea']], 'open', [3, 4, 2]],
    ['ハルドラ', 1370, 3, 1, 39435, [[3, 83598, 'centrum'], [1, 58710, 'grid']], 'open', [3, 4, 2]],
    ['カラ・ブルー', 1407, 8, 0, 25149, [[3, 27147, 'lumen'], [1, 44370, 'rhizoma'], [2, 11757, 'centrum']], 'wood', [3, 4, 3]],
    ['狼の谷', 2367, 0, 3, 85638, [[1, 67368, 'rhizoma'], [2, 92424, 'void'], [3, 92295, 'linea']], 'wood', [3, 3, 5]],
    ['クルタン', 1692, 11, 6, 43311, [[2, 22221, 'grid'], [3, 66363, 'orbis'], [1, 62472, 'centrum']], 'water', [3, 3, 3]],
    ['星読みの塔', 1518, 10, 1, 48090, [[3, 46266, 'void'], [1, 29904, 'lumen'], [2, 59676, 'linea']], 'peak', [4, 2, 3]],
    ['レオーネ', 1555, 0, 10, 12555, [[2, 12654, 'orbis'], [3, 30840, 'rhizoma'], [1, 30777, 'grid']], 'wood', [4, 4, 3]],
    ['鉄の峠', 3907, 0, 2, 54012, [[2, 75096, 'centrum'], [3, 52965, 'linea'], [1, 37647, 'void']], 'wood', [4, 3, 4]],
    ['暁の宮', 1629, 4, 1, 84564, [[2, 59583, 'linea'], [3, 73131, 'grid'], [1, 92322, 'orbis']], 'peak', [5, 4, 3]],
    ['朝霧の都', 4314, 6, 4, 63645, [[2, 93408, 'rhizoma'], [3, 76059, 'lumen'], [1, 42543, 'centrum']], 'water', [4, 2, 5]],
    ['天空の砦', 3944, 0, 5, 59673, [[3, 75924, 'void'], [1, 33720, 'orbis'], [2, 70296, 'linea']], 'wood', [5, 4, 4]],
    ['白の玉座', 1951, 12, 0, 52044, [[1, 76065, 'centrum'], [2, 81780, 'grid'], [3, 45267, 'void']], 'peak', [5, 5, 3]],
  ];
  /*END*/
  const LIST = TABLE.map(([name, seed, shape, relief, home, foes, feature, [wit, might, rough]], id) => ({ id, name, land: LAND[id], level: id + 1, tier: (id >> 1) + 1, seed, shape, relief, home, foes: foes.map(f => f[0]), seats: foes.map(f => f[1]), kinds: foes.map(f => f[2]), feature, wit, might, rough }));
  // 敵国の秩序。自分と同じ秩序の国は、まだ出ていない別の秩序に替わる
  const rivals = (t, mine) => { const l = [...t.kinds]; l.forEach((k, i) => { if (k === mine) l[i] = ORDERS.map((_, j) => ORDERS[(j + t.id) % 7].id).find(o => o !== mine && !l.includes(o)); }); return l; };
  // 敵国が先に育った日数。難易度が上がるほど、始めから大きな勢力がいる
  const YOUNG = ['', '生まれたばかり', '村ができ始めた', '小さな国', '育ち始めた国', '育った国', '育った国', '大きな国', '大きな国', 'とても大きな国', '大帝国'];
  // 日付を持つ値。先に育てたあと、始まりの日を0日に戻すときに一緒にずらす
  const DATED = new Set(['seen', 'born', 'day', 'since', 'meetTill', 'bridgeAt', 'focusTill', 'rest', 'scoutAt', 'aimTill', 'postTill', 'grudgeTill', 'hitDay', 'praise', 'again', 'went', 'ringAt', 'feteAt', 'fairAt']);
  const shift = (o, d) => { for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (DATED.has(k)) o[k] = v - d; } else if (v && typeof v === 'object') shift(v, d); } };
  // 敵国だけの大地。秩序とステージが同じなら、王を置き直しても、前に育てたものを使う
  let grown = null; const KIND = ['villages', 'units', 'walls', 'royals', 'barracks'];
  const without = (s, gone) => { const ids = new Set(); for (const k of KIND) s[k] = s[k].filter(o => { const x = gone(o, k); if (!x && k === 'villages') ids.add(o.id); return !x; }); s.links = s.links.filter(l => ids.has(l.a) && ids.has(l.b)); for (const k in s.roads) if (!k.split('-').every(i => ids.has(+i))) delete s.roads[k]; };
  // 始まってからの発展は遅い (Sim.RULE.tempo) が、ここで同じ遅さにすると敵国が小さすぎ、元の速さだと追いつけない。間を取って、国力の差を前の版と同じくらいにする
  // 敵国だけを days 日進める。少しずつ進められるように、進み具合を返す
  function* ripen(Sim, s, days, rich) {
    const g = Sim.restore(s); g.tempo = .6; s.nations[0].alive = false; Sim.claim(g); Sim.link(g);
    for (let d = 1; d <= days; d++) { Sim.step(g); s.over = null; if (d % 10 === 0) { for (const n of s.nations) if (n.id && n.alive) { n.gold = Math.max(n.gold, rich); for (const v of s.villages) if (v.n === n.id && n.gold > 60) Sim.develop(g, v); } yield d / days; } }
    s.units = s.units.filter(u => u.kind === 'army'); for (const u of s.units) { u.path = []; u.job = null; u.queue = []; u.mission = null; u.back = false; u.raid = 0; u.scout = 0; u.fight = 0; }
    s.royals = s.royals.filter(r => r.alive); for (const r of s.royals) if (r.at !== 'village' || !s.villages.some(v => v.id === r.ref)) { r.at = 'village'; r.ref = s.villages.find(v => v.n === r.n && v.castle).id; }
    const at = s.day; s.day = 0; shift({ a: s.nations, b: s.villages, c: s.units, d: s.barracks, e: s.walls }, at); for (const k in s.gaps || {}) s.gaps[k].till -= at; s.log = []; delete s.hist; for (const n of s.nations) if (n.id) { n.siege = false; n.lost = 0; }
  }
  // ステージを始める。使わない国は、始めからいなかったことにする
  // create は一度に、begin は進み具合を返しながら作る
  const create = (...a) => { const it = begin(...a); let r; do r = it.next(); while (!r.done); return r.value; };
  function* begin(Sim, id, order = 'centrum') {
    const t = LIST[id], L = MIGHT[t.might], num = k => ORDERS.findIndex(o => o.id === k), foe = rivals(t, order), orders = [num(order), 0, 0, 0]; t.foes.forEach((n, i) => { orders[n] = num(foe[i]); }); for (const n of [1, 2, 3]) if (!t.foes.includes(n)) orders[n] = [0, 1, 2, 3, 4, 5, 6].find(k => !orders.some((o, j) => o === k && (j === 0 || j !== n))) ?? 0;
    const make = () => Sim.create(t.seed, !!L.easy, t.shape, t.relief, 0, 1, map => { map.castles[0] = t.home; t.foes.forEach((n, i) => { map.castles[n] = t.seats[i]; }); }, orders), key = id + order, M = Sim.M;
    if (grown?.key !== key) {
      const s = make().s; for (const n of s.nations) if (n.id && !t.foes.includes(n.id)) { n.alive = false; n.absent = true; } without(s, o => o.n === 0 || s.nations[o.n].absent);
      for (const i of t.foes) { const n = s.nations[i]; n.gold = L.gold; n.know = L.know; n.pow = L.pow; n.soft = L.soft; n.wit = t.wit; const a = s.units.filter(u => u.n === i && u.kind === 'army'); for (const u of a) u.men = L.men / a.length; }
      if (GROWN[t.tier]) { yield* ripen(Sim, s, GROWN[t.tier], 150 * t.tier); for (const i of t.foes) { const n = s.nations[i]; n.gold = Math.max(n.gold, L.gold); n.know = Math.max(n.know, L.know); } }
      s.stage = { id, set: 20, order, rivals: foe, day0: Date.now() }; grown = { key, text: JSON.stringify(s) };
    }
    // 自国を、王を置いた場所から持ってくる。番号は敵国と重ならない大きな数から付ける
    const p = Sim.numbered(100000, make), me = p.s, s = JSON.parse(grown.text), h = me.villages.find(v => v.n === 0 && v.castle).cell; without(me, o => o.n !== 0);
    without(s, (o, k) => (k === 'villages' || k === 'units') && !o.castle && Math.hypot(o.cell % M - h % M, (o.cell / M | 0) - (h / M | 0)) < 20); for (const r of s.royals) if (!s.villages.some(v => v.id === r.ref)) { r.at = 'village'; r.ref = s.villages.find(v => v.n === r.n && v.castle).id; }
    for (let c = 0; c < M * M; c++) if (me.terr[c] !== p.map.T[c]) s.terr[c] = me.terr[c]; for (const k of KIND) s[k] = [...me[k], ...s[k]]; s.links = [...me.links, ...s.links]; Object.assign(s.roads, me.roads); s.nations[0] = { ...me.nations[0], alive: true, gold: OWN[t.tier] }; s.next = Math.max(s.next, me.next);
    s.stage = { id, set: 20, order, rivals: foe, day0: Date.now() }; if (s.fog) s.fog = s.fog.map(f => f & t.foes.reduce((a, i) => a | 1 << i, 1));
    const g = Sim.restore(s); Sim.claim(g); Sim.stepKeeps(g); Sim.link(g);
    // 敵の都の場所は、始めから地図に見えている
    if (s.fog) for (const i of t.foes) { const c = Sim.home(g, i).cell, x0 = c % M, y0 = c / M | 0; for (let y = Math.max(0, y0 - 11); y < Math.min(M, y0 + 12); y++) for (let x = Math.max(0, x0 - 11); x < Math.min(M, x0 + 12); x++) if ((x - x0) ** 2 + (y - y0) ** 2 < 130) s.fog[y * M + x] |= 1; }
    // 難易度2からの敵は、こちらの都の場所を始めから知っている
    if (s.fog && t.wit >= 2) { const c = h, x0 = c % M, y0 = c / M | 0, bits = t.foes.reduce((a, i) => a | 1 << i, 0); for (let y = Math.max(0, y0 - 8); y < Math.min(M, y0 + 9); y++) for (let x = Math.max(0, x0 - 8); x < Math.min(M, x0 + 9); x++) s.fog[y * M + x] |= bits; }
    return g;
  }
  // 王を置く前の大地。大きな敵国がいるときは、その町を見せる
  const vista = (Sim, id) => { if (!grown || LIST[id].tier < 3) return null; const s = JSON.parse(grown.text); s.nations[0].alive = true; const g = Sim.restore(s); Sim.claim(g); Sim.link(g); return g; };
  // 長引いた戦いで、敵国は少しずつ弱る: TIRE 日を過ぎると、2500日ごとに兵のもろさが始めの1倍ぶん増え、徴兵も減る。ステージが終わらなくなるのを防ぐ
  const TIRE = 1500, tired = day => 1 + Math.max(0, day - TIRE) / 2500 + Math.max(0, (day - 3000) / 1500) ** 1.5;
  // 難易度2からは、好戦的で、兵舎や櫓も使う (Sim の ART と dig)
  const artOf = t => t.tier > 1 ? t.tier : 0;
  function step(Sim, g) {
    const s = g.s; if (s.stage?.set === LIST.length && !s.over) { const L = MIGHT[LIST[s.stage.id].might], k = tired(s.day); for (const n of s.nations) if (n.id && n.alive) { n.gold += L.boon; n.soft = L.soft * k; n.pow = L.pow / Math.sqrt(k); n.wit = LIST[s.stage.id].wit; n.art = artOf(LIST[s.stage.id]); } }
    Sim.step(g);
  }
  // 評価: 征服で1つ、王族を一人も失わずに1つ、失った兵より多くの敵の兵を倒して1つ
  const feats = g => { const s = g.s, felled = s.nations.reduce((a, n) => a + (n.id ? n.lost : 0), 0); return { win: s.over === 'win', kin: s.royals.filter(r => r.n === 0).every(r => r.alive), edge: felled > s.nations[0].lost }; };
  const marks = g => { const f = feats(g); return f.win ? 1 + f.kin + f.edge : 0; };
  return { ORDERS, LANDS, WIT, MIGHT, ROUGH, FEATURE, LIST, rivals, create, begin, vista, GROWN, YOUNG, step, marks, feats, TIRE, tired };
})();
if (typeof module !== 'undefined') module.exports = Stages;
