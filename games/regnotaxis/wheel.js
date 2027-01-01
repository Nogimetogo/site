// コマンドホイール: 地図に触れると開く輪、城の持ち上げ、城壁の四隅の旗、下の案内。規則は sim.js、地図の描画は ui.js。
const Wheel = (() => {
  let E, W = null, G = null, aim = null, lift = null, say = null, sayT = 0, bump = 0, last = { x: 0, y: 0 }, was = 0;   // W: 開いている輪  aim: 行き先を選んでいる命令  lift: 持ち上げている城  G: いま触れている指
  const $ = i => document.getElementById(i), R = 150, C = 54, MID = 104; let K = 1, low = false;
  const S = () => E.g.s, me = () => S().nations[0], M = () => E.M, col = c => c % E.M, row = c => (c / E.M) | 0, now_ = () => performance.now();
  const EX = { fete: 'M4 5c5 3.500 11 3.500 16 0M6.500 6.300l1.500 5 2.200-4M13.800 7.300l2.200 4 1.500-5M12 13v3M7 15l1.500 2M17 15l-1.500 2M12 19v2M8 20h8', fair: 'M4 17c0 2 3.500 3.500 8 3.500s8-1.500 8-3.500-3.500-3.500-8-3.500S4 15 4 17zM12 17V8M12 8c-1-3-4-3-5 0M12 8c1-3 4-3 5 0M12 5V3', tax: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 7l4 5 4-5M12 12v6M9 13h6M9 16h6', star: 'M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z' };
  const RI = { 王: 'court', 王子: 'star', 王族: 'court' }, ORD = { 王: 0, 王子: 1, 王族: 2 }, NAME = r => E.Sim.royalName(r), ri = b => RI[who(b).replace(/\d+$/, '')] || 'army';

  /* ---------- 座標と、触れたもの ---------- */
  const toS = p => ({ x: (p.x - E.cam.x) * E.cam.z + E.cv.clientWidth / 2, y: (p.y - E.cam.y) * E.cam.z + E.cv.clientHeight / 2 }), toW = (x, y) => ({ x: (x - E.cv.clientWidth / 2) / E.cam.z + E.cam.x, y: (y - E.cv.clientHeight / 2) / E.cam.z + E.cam.y }), d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const at = o => o.kind ? (p => ({ x: p[0], y: p[1] }))(E.pos(o)) : { x: E.VX(o), y: E.VY(o) }, spotOf = t => t.k === 'piece' ? pieceAt(t.o) : t.k === 'flag' ? corners().find(c => c.f === t.f) || at(home()) : t.o ? at(t.o) : t.cell >= 0 ? { x: E.X(t.cell), y: E.Y(t.cell) } : null;
  const home = () => E.Sim.home(E.g, 0);
  function hit(px, py) {
    const p = toW(px, py), z = E.cam.z, s = S(), near = (l, r) => { let b = null, bd = 1e9; for (const o of l) { const d = d2(at(o), p) - (typeof r === 'function' ? r(o) : r); if (d < 0 && d < bd) { bd = d; b = o; } } return b; };
    const cell = E.cellAt(px, py), camp = near(s.barracks.filter(E.shownTo), b => b.n ? 24 : Math.max(26, 26 / z, E.Sim.campFar(b) * 13)), foe = near(s.units.filter(u => u.kind === 'army' && u.n && E.shownTo(u)), Math.max(15, 20 / z)); if (foe) return { k: 'unit', o: foe };
    const v = near(s.villages.filter(E.shownTo), v => v.keep === 3 ? 34 : Math.max(E.Sim.big(v) ? 21 : 15, 22 / z)); if (v) return { k: v.n ? 'foe' : 'village', o: v };
    if (camp) return { k: camp.n ? 'foecamp' : 'camp', o: camp };
    const w = near(s.units.filter(u => u.kind === 'worker' && !u.n && !u.done), Math.max(11, 13 / z)); if (w) return { k: 'worker', o: w };
    const u = near(s.units.filter(u => u.kind === 'army' && !u.n), Math.max(13, 16 / z)); if (u) return { k: 'army', o: u };
    return { k: 'ground', cell };
  }
  const cellOf = t => t.o ? t.o.cell : t.cell;
  const nm = t => t.k === 'piece' ? NAME(t.o) + (t.o.fresh ? '(城を持たない)' : 'の城') : t.k === 'foe' ? `${S().nations[t.o.n].name}の${t.o.castle || t.o.keep ? '城' : '村'}` : t.k === 'unit' ? `${S().nations[t.o.n].name}の兵士` : t.k === 'village' ? (t.o.keep ? '城のある' : '') + E.Sim.STAGE[t.o.level] : t.k === 'camp' ? '兵舎' : t.k === 'foecamp' ? '敵の兵舎' : t.k === 'army' ? '自国の兵士' : t.k === 'worker' ? '工事に出た住民' : t.k === 'nation' ? '国' : t.k === 'time' ? '時間' : t.k === 'flag' ? '国政' : t.cell < 0 ? '地図の外' : !E.known(t.cell) ? '霧の中' : S().bridge[t.cell] ? '橋' : S().fence[t.cell] ? E.Sim.FENCE[S().fence[t.cell].lv].name : Terrain.NAMES[S().terr[t.cell]];

  /* ---------- 命令を出す、取り消す ---------- */
  // fn は、できなかった理由の文か、なし(できた)を返す。inv があれば取り消しに使い、なければ命令の前の記録まで戻す
  function act(label, fn, inv) {
    const keep = inv ? null : JSON.stringify(S()), day = S().day, e = (Far.touch(), fn()); if (typeof e === 'string') { tell(e); E.refresh(); return false; }
    tell(typeof label === 'function' ? label() : label, inv ? () => { Far.touch(); inv(); tell('取り消しました'); } : () => { E.replay(JSON.parse(keep), S().day); tell('取り消しました'); }, 0, !!inv); E.refresh(); return true;
  }
  const LATE = 60;   // 命令を取り消せる日数
  function tell(t, undo, ms, any) { say = t ? { t, undo, any, day: E?.g ? S().day : 0 } : null; clearTimeout(sayT); if (t) sayT = setTimeout(() => { say = null; hint(); }, ms || (undo ? 6500 : 3800)); hint(); }

  /* ---------- 軍: 王、王子、王族 ---------- */
  const seats = () => E.Sim.bases(E.g, 0).filter(b => !b.ref.no), camps = () => E.Sim.bases(E.g, 0).filter(b => b.ref.no), who = b => b.ref.no ? '兵舎' + b.ref.no : b.seat ? b.seat[0] : '王', menOf = id => E.Sim.armies(E.g, 0).reduce((a, u) => a + ((u.base || 0) === id ? u.men : 0), 0), baseFor = r => seats().find(b => b.id === (r.role === '王' ? 0 : r.id)) || seats()[0], armyName = b => who(b) + (b.ref.no ? '' : 'の軍');
  const near = (l, c) => l.sort((a, b) => E.Sim.dist(a.cell, c) - E.Sim.dist(b.cell, c)), byNear = (c, max) => { const l = near(seats(), c).slice(0, max - 3); return [...l, ...near(camps(), c).slice(0, max - l.length)]; },   // 王たちの軍を先に、続けて近い兵舎
     stir = o => { o.postTill = 0; E.Sim.command(E.g, me()); };
  const ready = b => E.Sim.spare(E.g, 0, b.id).reduce((a, u) => a + u.men, 0);   // 攻めに出せる兵士
  const raid = (b, v) => act(() => `${armyName(b)}の${E.g.raided}人が攻めに向かいます。残り${Math.round(ready(b))}人`, () => E.Sim.raid(E.g, me(), b.id, v.id) || undefined, () => { const o = E.Sim.baseOf(E.g, 0, b.id); if (o) E.Sim.callOff(E.g, me(), o, v.id); });
  // 攻める先: 敵の村か城、敵の兵士、敵の兵舎、そのほかの好きな場所
  const strike = (b, e) => { if (e.k === 'foe') return raid(b, e.o); if (e.k === 'unit') return meet(b, e.o); const c = cellOf(e); if (E.Sim.dist(c, b.cell) <= 3) return tell('もう少し離れた場所を選んでください'); const id = -c - 1; act(() => `${armyName(b)}の${E.g.raided}人が向かいます。着いたら、まわり${E.Sim.SWEEP.r}マスの敵を攻めます`, () => E.Sim.raid(E.g, me(), b.id, id) || undefined, () => { const o = E.Sim.baseOf(E.g, 0, b.id); if (o) E.Sim.callOff(E.g, me(), o, id); }); };
  const meet = (b, u) => act(() => `${armyName(b)}の${E.g.met.men}人が迎え撃ちます`, () => E.Sim.meet(E.g, b.id, u.id) || undefined);
  const FORM = { ring: ['周囲', '領地の外周に並べる'], spread: ['分散', '領地の中に小さく散らす'], mass: ['駐留', '城か兵舎に集めておく'] }, MODE = { defend: '守り', attack: '攻め' };
  const turn = (b, key, list, name, ic, t, d) => { const v = b.ref[key], n = list[(list.indexOf(v) + 1) % list.length]; return { ic, t, c: name(v), stay: 1, d: `押すと「${name(n)}」に変わる。${d}`, go: () => act(`${armyName(b)}を「${name(n)}」にしました`, () => { b.ref[key] = n; stir(b.ref); }, () => { b.ref[key] = v; stir(b.ref); }) }; };

  const drill = b => [turn(b, 'form', ['ring', 'spread', 'mass'], v => FORM[v][0], b.ref.form, '配置', FORM[b.ref.form][1]), turn(b, 'mode', ['defend', 'attack'], v => MODE[v], b.ref.mode, '動き', b.ref.mode === 'attack' ? '今は範囲の中の敵へ攻めに出る' : '今は近づいた敵を迎え撃つ')];   // 配置と動き。王たちの軍と兵舎で同じ

  /* ---------- 作るもの ---------- */
  const line = (kind, a, b) => {
    if (kind === 'way') { const p = E.Sim.wayEnd(E.g, 0, a), q = E.Sim.wayEnd(E.g, 0, b), bad = '道の端には、急斜面と川と海、ほかの国の土地は選べません'; if (p < 0 || q < 0) return tell(bad); const w = E.Sim.planWay(E.g, 0, p, q); if (w.why) return tell(w.why); return act(`道の工事に向かいます。費用は${w.cost}、着工から約${w.days}日です`, () => E.Sim.buildWay(E.g, 0, p, q) || undefined); }
    const l = E.fenceLine(a, b); if (!l.length) return tell('ここには作れません。柵は、ほかの国の領地のほかの、空いた土地に作れます'); const c = E.Sim.fenceCost(E.g, l); return act(() => `近くの兵士が${E.g.teams}組、${l.length}マスの柵作りに向かいます。費用は${c}です${E.g.missed ? `。${E.g.missed}マスは手が足りません` : ''}`, () => E.Sim.fenceCrew(E.g, 0, l) || undefined);
  };
  const road = t => ({ ic: 'way', t: '道を作る', c: E.cost(E.Sim.WAY[Terrain.PLAIN].cost) + 'から', d: '行き先まで結ぶ。山も越え、川には橋が架かる', off: E.Sim.wayEnd(E.g, 0, cellOf(t)) < 0 && 'ここは道の端にできない', kind: 'way', pull: b => line('way', cellOf(t), cellOf(b)) });
  const mult = k => Order.power(E.g, 0, k);   // 秩序ごとの費用の倍率
  const fence = t => ({ ic: 'fence', t: '柵を作る', c: E.cost(E.Sim.FENCE[1].cost * mult('fence')) + 'から', d: '終点まで柵を並べる。できた柵は石垣、櫓へ強くなる', kind: 'fence', pull: b => line('fence', cellOf(t), cellOf(b)) });
  // 費用のかかる命令。お金だけが足りなければ、予約になる
  const pay = (label, o) => act(() => E.g.booked ? `お金が足りないので予約しました。お金があと${Math.ceil(E.g.booked - me().gold)}たまると始まります` : label(), () => E.Sim.order(E.g, o) || undefined);
  const booked = f => (S().orders || []).find(f), unbook = o => o ? { ic: 'halt', t: '予約をやめる', c: E.Sim.orderFee(E.g, o), d: `「${E.Sim.orderName(E.g, o)}」は、${o.late !== undefined ? '始められるのを待っている' : `お金があと${Math.max(0, Math.ceil(E.Sim.orderFee(E.g, o) - me().gold))}で始まる`}`, go: () => act(`「${E.Sim.orderName(E.g, o)}」の予約をやめました`, () => E.Sim.unorder(E.g, o)) } : null;
  const bookedAt = c => booked(o => o.k === 'seat' || o.k === 'fair' ? E.Sim.orderGoal(E.g, o) === c : E.Sim.dist(o.cell, c) <= 2);
  const call = t => ({ ic: 'army', t: '部隊を作成', c: E.cost((E.Sim.ownCamp(E.g, cellOf(t)) ? E.Sim.RULE.joinCost : E.Sim.RULE.troopCost) * mult('troop')), off: !E.Sim.ownCamp(E.g, cellOf(t)) && !E.Sim.inCourt(E.g, 0, cellOf(t)) && '王たちの影響範囲の外', d: '1つの部隊がここへ来て、兵舎を1つ建てる', go: () => pay(() => E.g.called.old ? `${E.g.called.men}人の部隊が、兵舎${E.g.called.old.no}に加わります` : `${E.g.called.men}人の部隊が向かいます。着くと兵舎が建ちます`, { k: 'troop', cell: cellOf(t) }) });
  // 新しく生まれて、まだ城を持たない王族。予約のない人が先
  const fresh = () => { const l = kings().filter(homeless); return l.find(r => !booked(o => (o.k === 'seat' || o.k === 'found') && o.id === r.id)) || l[0]; };
  const found = (r, c) => pay(() => `${NAME(r)}が出発しました。費用は${E.g.seated?.fee || 0}。着くと城が建ちます`, { k: 'found', id: r.id, cell: c });
  const raise = t => { const r = fresh(); return r ? { ic: 'court', t: '城を構える', c: E.Sim.seatCost(E.g, r, cellOf(t)), d: `${NAME(r)}が来て城を建てる。遠いほど高い`, off: t.o?.keep ? 'ここにはもう城がある' : '', go: () => t.k === 'village' ? settle(r, t.o) : found(r, cellOf(t)) } : null; };
  const makes = t => [call(t), unbook(bookedAt(cellOf(t))), road(t), t.k === 'village' ? plaza(t.o) : null, raise(t), null, fence(t), null];
  const plaza = v => ({ ic: 'fair', t: '広場', c: v.fair ? 'あり' : E.Sim.fairFee(E.g), off: E.Sim.fairSite(E.g, v), d: `まわり${E.Sim.RULE.fairFar}マスの村の幸福が${E.Sim.RULE.fair}上がる`, go: () => pay(() => `広場ができました。${E.g.shared}か所の村の幸福が上がります`, { k: 'fair', id: v.id }) });
  const fete = () => unbook(booked(o => o.k === 'fete')) || (w => ({ ic: 'fete', t: '祭り', c: w ? `あと${w}日` : E.Sim.feteFee(me()), off: !S().day ? '日が進みはじめてから開ける' : w && `次の祭りまで、あと${w}日`, d: '国じゅうの幸福がすぐ上がり、だんだん戻る', go: () => pay(() => '祭りを開きました。国じゅうの幸福が上がります', { k: 'fete' }) }))(E.Sim.feteWait(E.g, me()));
  const SEALED = true;   // 封印: 「村を作る」「発展」「一帯発展」「城下を発展」。false にすると輪に戻る
  // 発展: l の村を、お金の続くかぎり育てる
  const ripe = ok => { const hub = E.Sim.seatsOf(E.g, 0), l = S().villages.filter(v => !v.n && ok(v) && E.Sim.canGrow(E.g, v)).sort((a, b) => E.Sim.seatFar(E.g, a, hub) - E.Sim.seatFar(E.g, b, hub)); return { all: l, l, cost: 0 }; };
  const bloom = (t, d, ok) => { const { all, l, cost } = ripe(ok); return { ic: 'same', t, c: l.length ? cost : '', off: !l.length && (all.length ? 'お金が足りない' : '満員の村がまだない'), d: `${d}${l.length}か所をまとめて育てる`, go: () => act(`${cost}を使い、${l.length}か所で工事を始めました`, () => { l.forEach(v => E.Sim.develop(E.g, v)); }) }; };
  function grow(v) {
    const top = E.Sim.topOf(v), next = v.level < top && E.Sim.STAGE[v.level + 1], c = 0, left = v.build && Math.ceil(v.build / E.Sim.landRate(me()) / E.Sim.bustle(v, 'build') / E.Sim.tempo(E.g));
    const off = v.build ? `${next}へ工事中。あと${left}日ほど` : !next ? (top < 12 ? `${Order.LIST[v.order ?? 0].name}の町は、ここまで` : 'いちばん上の段階') : v.siege ? '攻められている' : !E.Sim.courted(E.g, v) ? '王たちの影響範囲の外なので育てられない' : !E.Sim.isFull(v) ? `住民が${Math.ceil(v.cap * E.Sim.RULE.ripe)}人になると育てられる` : !E.Sim.walked(v) ? `人の往来が足りない。今${Math.floor(E.Sim.flowOf(v) * 100)}、必要${Math.round(E.Sim.walkOf(v) * 100)}` : !E.Sim.canGrow(E.g, v) ? 'まだ育てられない' : me().gold < c ? 'お金が足りない' : '';
    return { ic: 'grow', t: '発展', c: next && !v.build ? c : '', off, d: `「${next}」へ育てる。幸福も上がる`, go: () => act(`「${next}」へ工事を始めました`, () => E.Sim.develop(E.g, v) ? undefined : 'まだ育てられません') };
  }

  /* ---------- 割合を回して決める ---------- */
  const nation = {
    tax: () => ({ ic: 'tax', t: '税率', c: me().tax + '%', d: '輪を回して決める', dial: { get: () => me().tax, set: v => { me().tax = v; }, max: 30, u: '%', f: () => outlook() } }),
    draft: () => ({ ic: 'army', t: '徴兵率', c: me().draft + '%', d: '輪を回して決める', dial: { get: () => me().draft, set: v => { me().draft = v; }, max: 30, u: '%', f: v => `兵士は${Math.round((folk() + troops()) * v / 100)}人へ向かう` } }),
    dev: () => ({ ic: 'clear', t: '開発', c: 100 - me().lean + '%', d: '上げると土地開発、下げると武器作りが進む', dial: { get: () => 100 - me().lean, set: v => { me().lean = 100 - v; }, max: 100, step: 5, u: '%', f: v => `工事 ${E.Sim.landRate(me()).toFixed(1)}倍、残り${100 - v}%は武器` } }),
  };
  const folk = () => S().villages.reduce((a, v) => a + (v.n ? 0 : v.pop), 0), troops = () => E.Sim.armies(E.g, 0).reduce((a, u) => a + u.men, 0);
  const outlook = () => { const b = E.Sim.budget(E.g, me()), k = Math.round((b.income * (1 - E.Sim.RULE.plowShare) - b.spend) * 10); let w = 0, p = 0; for (const v of S().villages) if (!v.n) { w += E.Sim.wantedHappy(E.g, v) * v.pop; p += v.pop; } return `10日で${k < 0 ? '' : '+'}${k}、幸福は${Math.round(w / (p || 1))}へ`; };
  const share = b => ({ ic: 'army', t: '人数', c: Math.round(part(b) * 100) + '%', d: '兵士全体のうち、この軍に置く割合', dial: { get: () => Math.round(part(b) * 100), set: v => E.Sim.setShare(E.g, me(), b.id, v), max: 100, u: '%', f: v => `およそ${Math.round(troops() * v / 100)}人`, save: () => E.Sim.bases(E.g, 0).map(o => [o.ref, o.ref.share]), load: l => l.forEach(([o, v]) => { o.share = v; }), end: () => E.Sim.allot(E.g, me(), true) } });
  const part = b => { const w = E.Sim.wants(E.Sim.bases(E.g, 0)); for (const [o, v] of w) if (o.id === b.id) return v; return 1; };
  const range = b => { const k = b.ref.mode === 'attack' ? 'roam' : 'hunt', [min, max, step] = E.Sim.TUNE[k], get = () => E.Sim.tune(b.ref, k); return { ic: 'sel', t: '範囲', c: get() + 'マス', d: k === 'roam' ? '拠点から攻めに出る距離' : '敵に気づいて迎え撃つ距離', dial: { get, set: v => { (b.ref.set ||= {})[k] = v; }, min, max, step, u: '', f: () => k === 'roam' ? 'マス先まで攻めに出る' : 'マス先まで迎え撃つ', end: () => stir(b.ref) } }; };
  const flip = (t, ic, on, set, d) => ({ ic, t, c: on ? 'オン' : 'オフ', cur: on, stay: 1, d, go: () => act(`${t}を${on ? 'オフ' : 'オン'}にしました`, () => { set(!on); }, () => set(on)) });

  /* ---------- 輪の中身。上、右上、右、右下、下、左下、左、左上の順 ---------- */
  const MENU = {
    village: t => SEALED ? makes(t) : [grow(t.o), road(t), fence(t), call(t), null, null, null, bloom('一帯発展', '近くの', v => E.Sim.dist(v.cell, t.o.cell) <= 12)],
    piece: t => {
      const b = baseFor(t.o); if (!b) return []; const q = E.Sim.raids(b), on = E.Sim.domains(E.g, 0).find(d => d.id === t.o.id), c = on?.cell ?? b.cell, r = on?.r ?? 0, rest = Math.round(ready(b));
      return [{ ic: 'raid', t: '攻める', c: `残り${rest}人`, off: rest < 16 && (q.length ? '手の空いた兵士がもういない' : '攻めに出せる兵士が足りない'), d: q.length ? `いま${q.length}か所を攻めている。続けて別の場所も選べる` : '攻める場所を選ぶ。敵でも、空き地でもよい', pull: e => strike(b, e) },
        SEALED ? null : bloom('城下を発展', 'この城のまわりの', v => Math.hypot(col(v.cell) - col(c), row(v.cell) - row(c)) <= r + E.Sim.RULE.brim), unbook(booked(o => (o.k === 'seat' || o.k === 'found') && o.id === t.o.id)), q.length ? { ic: 'unraid', t: '攻め中止', c: `${q.length}か所`, d: 'この軍の攻めを全部やめて戻る', go: () => act(`${armyName(b)}が戻ります`, () => { E.Sim.callOff(E.g, me(), b); }) } : null, range(b), E.Sim.bases(E.g, 0).length > 1 ? share(b) : null,
        ...drill(b)];
    },
    camp: t => { const b = t.o, no = b.build ? `建設中。あと${Math.ceil(b.build / E.Sim.landRate(me()))}日ほど` : '', k = b.ate?.length, G = E.Sim.baseOf(E.g, 0, b.id), at = !b.build && G?.id === b.id ? G : null, q = at ? E.Sim.raids(at) : [], rest = at ? Math.round(ready(at)) : 0; const on = at && !no; return [
        { ic: 'raid', t: '攻める', c: `残り${rest}人`, off: no || rest < 16 && (q.length ? '手の空いた兵士がもういない' : '攻めに出せる兵士が足りない'), d: q.length ? `いま${q.length}か所を攻めている。続けて別の場所も選べる` : '攻める場所を選ぶ。敵でも、空き地でもよい', pull: e => strike(at, e) },
        unbook(booked(o => o.k === 'camp' && o.id === b.id)) || { ic: 'movebar', t: '移動', c: E.cost(E.Sim.RULE.shiftCost), off: no, d: k ? '行き先を選ぶ。取り込んだ村は元に戻る' : '行き先を選ぶ', kind: 'camp', pull: e => shift(b, e) },
        { ic: 'raze', t: '解体する', off: no, d: `兵舎をなくす。${k ? '取り込んだ村は元に戻り、' : ''}兵士は王の軍へ戻る`, go: () => act(() => `兵舎を解体しました。兵士${E.g.razed.men}人が王の軍へ戻ります`, () => E.Sim.razeCamp(E.g, b.id) || undefined) },
        q.length ? { ic: 'unraid', t: '攻め中止', c: `${q.length}か所`, d: 'この兵舎の攻めを全部やめて戻る', go: () => act(`${armyName(at)}が戻ります`, () => { E.Sim.callOff(E.g, me(), at); }) } : { ic: 'settle', t: '住民になる', off: no, d: '駐屯地が村に戻り、兵士が住み着く', go: () => act(() => `兵士${E.g.settled.men}人が、${E.g.settled.villages}か所の村の住民になりました`, () => E.Sim.settleCamp(E.g, b.id) || undefined) },
        on ? range(at) : null, on ? share(at) : null, ...on ? drill(at) : []]; },
    foe: t => byNear(t.o.cell, 8).map(b => E.Sim.raids(b).some(q => q.v === t.o.id) ? { ic: 'unraid', t: '攻め中止', c: who(b), d: armyName(b) + 'が攻めをやめて戻る', go: () => act(`${armyName(b)}が戻ります`, () => { E.Sim.callOff(E.g, me(), b, t.o.id); }) } : { ic: ri(b), t: b.ref.no ? who(b) : who(b) + 'の軍', c: Math.round(ready(b)) + '人', off: ready(b) < 16 && '攻めに出せる兵士が足りない', d: 'ここへ攻めに向かう。残った兵士で、続けて別の敵も攻められる', go: () => raid(b, t.o) }),
    unit: t => { const l = byNear(t.o.cell, 7), b = l.find(b => E.Sim.meeters(E.g, b.id).length) || l[0]; return [b && { ic: 'defend', t: '迎え撃つ', c: '近い軍', d: `${armyName(b)}が出て、この敵を倒す`, go: () => meet(b, t.o) }, ...l.map(b => ({ ic: ri(b), t: b.ref.no ? who(b) : who(b) + 'の軍', c: Math.round(menOf(b.id)) + '人', off: !E.Sim.meeters(E.g, b.id).length && '出せる兵士がいない', d: 'この敵を迎え撃つ', go: () => meet(b, t.o) }))]; },
    worker: t => [{ ic: 'halt', t: '工事中止', d: '工事をやめて村へ帰る', go: () => act('工事をやめました', () => { E.Sim.cancelWork(E.g, t.o); }) }],
    ground: t => {
      if (t.cell < 0) return []; const c = E.Sim.lotOf(t.cell, E.g), l = me().plots || [], set = v => { me().plots = v; };
      if (l.includes(c)) return [{ ic: 'unplot', t: '指定を外す', d: '村を作る予定をやめる', go: () => act('指定を外しました', () => set(l.filter(o => o !== c)), () => set(l)) }, null, road(t), null, call(t), null, fence(t), null];
      if (SEALED) return makes(t);
      return [{ ic: 'plot', t: '村を作る', c: E.cost(E.Sim.RULE.villageCost * mult('village')), off: E.Sim.plotSite(E.g, 0, c) || '', d: '近い村の住民がここへ来て村を作る', go: () => act(() => { const k = E.Sim.trek(E.g, 0, c); return k >= .95 ? '住民が村を作りに向かいます' : k >= .3 ? `村を作りに向かいます。遠いので住民の約${Math.round((1 - k) * 100)}%が倒れます` : '遠すぎるので、近くに村か道ができてから向かいます'; }, () => { me().plots = [...l, c]; E.Sim.stepPlots(E.g, me()); }) }, road(t), fence(t), call(t)];
    },
    flag: t => [nation[t.f]()],
    nation: () => [nation.tax(), nation.draft(), nation.dev(), null, fete(), null, null, null],
    time: () => { const p = E.playing, k = E.pace(); return [{ ic: p ? 'pause' : 'play', t: p ? '止める' : S().day ? '進める' : '始める', d: '日数を止める、進める', go: () => { p ? E.halt() : E.start(); } }, { ic: 's3', t: '速く', c: E.paces[k], stay: 1, off: k >= E.paces.length - 1 && 'これがいちばん速い', d: '1段階速くする', go: () => E.gear(k + 1) }, null, auto()[0], { ic: 'gear', t: '設定', d: '見た目、新しい地図、ステージ、遊び方', go: () => E.setup(true) }, auto()[2], null, { ic: 's1', t: '遅く', c: E.paces[k], stay: 1, off: k < 2 && 'これがいちばん遅い', d: '1段階遅くする', go: () => E.gear(k - 1) }]; },
  };
  const auto = () => { const n = me(); return [flip('自動開拓', 'clear', !n.idle, on => E.Sim.digging(E.g, 0, on), '王たちの近くの森と沼を平地に変える'), null, flip('自動修復', 'repair', n.repair !== false, on => { n.repair = on ? undefined : false; if (!on) for (const u of E.Sim.armies(E.g, 0)) if (u.job?.mend) { u.job = null; u.work = 0; u.path = []; } }, '壊された柵を兵士が直す')]; };
  const shift = (b, e) => e.k === 'foe' || e.k === 'unit' ? tell('敵を攻めるときは、敵に触れて軍を選んでください') : pay(() => { const m = E.g.moved; m.days = trip(b.cell, cellOf(e)); return `兵士${m.men}人が移動します${m.days ? `。約${m.days}日で着きます` : ''}`; }, { k: 'camp', id: b.id, cell: cellOf(e) });
  const trip = (a, b) => { const k = E.Sim.reach(E.g, a, 0, { goal: b }).cost[b]; return k < 1e9 ? Math.max(1, Math.round(k * 1.2 / E.Sim.RULE.pace)) : 0; };
  // 輪の上の札に出す、触れたもののようす
  const plight = v => { const top = E.Sim.topOf(v, E.g), next = v.level < top && E.Sim.STAGE[v.level + 1]; return v.siege ? '攻められて小さくなっている' : v.build ? `「${next}」へ発展中。あと${Math.ceil(v.build / E.Sim.landRate(me()) / E.Sim.bustle(v, 'build') / E.Sim.tempo(E.g))}日ほど` : !next ? v.level < E.Sim.topOf(v) ? '川、ふもと、太い道から遠くて、ここまで' : `${Order.LIST[v.order ?? 0].name} のいちばん上の段階` : !E.Sim.courted(E.g, v) ? '王たちの影響範囲の外なので育たない' : !E.Sim.isFull(v) ? `住民が${Math.ceil(v.cap * E.Sim.RULE.ripe)}人になると育つ` : !E.Sim.walked(v) ? `人の往来が${Math.round(E.Sim.walkOf(v) * 100)}になると育つ` : 'まもなく育つ'; };   // 自動の発展のようす
  const says = {
    village: t => `住民 ${Math.round(t.o.pop)}/${Math.round(t.o.cap)}人　幸福 ${Math.round(t.o.happy)}　往来 ${Math.floor(E.Sim.flowOf(t.o) * 100)}${t.o.linked === false ? '　道が切れている' : ''}`, piece: t => { const b = baseFor(t.o); return `兵士 ${Math.round(menOf(b?.id || 0))}人　引くと城ごと動く`; },
    camp: t => `${Math.round(E.Sim.campMen(E.g, t.o))}人が駐留　${t.o.lv || 1}段階${t.o.ate?.length ? `　村を${t.o.ate.length}つ取り込み` : ''}`, foe: t => `守り およそ${Math.round(E.Sim.needFor(E.g, t.o))}人　攻める軍を選ぶ`, unit: t => `${Math.round(t.o.men)}人${t.o.rout ? '(敗走中)' : ''}　迎え撃つ軍を選ぶ`,
    worker: t => t.o.wait ? '費用がたまるのを待っている' : t.o.path.length ? '工事の場所へ向かっている' : '工事をしている', flag: () => '国全体の割合を決める', nation: () => { const m = E.Sim.moods(E.g); return `幸福は今${Math.round(m.now)}、${Math.round(m.want)}へ向かう`; }, time: () => `${S().day}日　${E.playing ? E.paces[E.pace()] : '止まっている'}`,
    ground: t => t.cell < 0 ? '' : ({ 0: '王たちの近くなら、住民が村を作る', [Terrain.FOREST]: '兵士が遅くなる', [Terrain.CLIFF]: '道を通すと越えられる', [Terrain.RIVER]: '道を通すと橋が架かる', [Terrain.SEA]: '渡れない' })[S().terr[t.cell]] ?? '命令を選ぶ',
  };
  const menu = t => MENU[t.k]?.(t) || [], alive = t => !t.o || (t.k === 'piece' ? t.o.alive : (t.o.no ? S().barracks : t.o.kind ? S().units : S().villages).includes(t.o));

  /* ---------- 城の駒: 触れるとすぐ持ち上がり、村の上で離すと置く ---------- */
  const PO = new Map(), kings = () => S().royals.filter(r => !r.n && r.alive).sort((a, b) => ORD[a.role] - ORD[b.role]), look = { keep: 2, level: 9, n: 0, look: 0, id: -7, pop: 0, cap: 1, happy: 60, build: 0, raise: 0, wear: 0 };
  // 王たち1人ずつの、城の場所。同じ城にいる人は、王の城の左右に小さな城で立つ
  function seatOf(r) {
    if (r.at !== 'village') { const u = E.Sim.unit(E.g, r.ref); if (!u) return null; const [x, y] = E.pos(u); return { x, y, small: 1, ride: 1, w: 30, h: 26 }; }
    const v = E.Sim.village(E.g, r.ref); if (!v) return null; const l = kings().filter(o => o.at === 'village' && o.ref === r.ref), i = l.indexOf(r), x = E.VX(v), y = E.VY(v), big = v.keep === 3;
    if (!i) return { x, y, main: v.keep > 0, big, small: !v.keep, raise: v.keep ? 1 : .35 + (v.raise || 0) / 160, w: big ? 62 : 44, h: big ? 60 : 46, v }; const d = i > 2 ? [0, -36, 36][i % 3] : (big ? 47 : 34) * (i === 1 ? -1 : 1), e = i > 2 ? (big ? 48 : 34) + 26 * (i / 3 - 1 | 0) : big ? 17 : 10;   /* 4人目からは手前に並ぶ */ return { x: x + d, y: y + e, small: 1, w: 34, h: 40, v };
  }
  const pieceAt = r => { const q = seatOf(r); return q ? { x: q.x, y: q.y - 8 } : at(home()); };
  function markHit(px, py) { if (E.cam.z > .54) return null; let b = null, bd = 17; for (const r of kings()) { const c = r.at === 'village' && crownAt(r); if (!c) continue; const s = toS({ x: c[0], y: c[1] }), d = Math.hypot(px - s.x, py - s.y + 11); if (d < bd) { bd = d; b = r; } } return b; }   // 地図を引いたときは、大きく見せている印そのものに触れられる
  function pieceHit(px, py) { const mk = markHit(px, py); if (mk) return mk; const p = toW(px, py), z = E.cam.z, c = E.cellAt(px, py), on = c >= 0 && E.Sim.villageAt(E.g, c), sat = on && kings().some(r => r.at === 'village' && r.ref === on.id); if (on && !sat) return null; let b = null, bd = 1e9; for (const r of kings()) { const q = seatOf(r); if (!q) continue; const w = Math.max(q.w / 2, 19 / z), dx = Math.abs(p.x - (spread(r) ?? q.x)), up = q.y + Math.max(14, 14 / z) - p.y; if (dx > w || up < 0 || up > Math.max(q.h + 24, 46 / z)) continue; const d = dx + (q.big ? 14 : 0); if (d < bd) { bd = d; b = r; } } return b; }
  function under() { if (!lift?.on) return null; let b = null, bd = Math.max(26, 34 / E.cam.z); for (const v of S().villages) if (!v.n) { const d = d2(at(v), lift) - (v.keep === 3 ? 20 : 0); if (d < bd) { bd = d; b = v; } } return b; }
  function grab(r) { const q = seatOf(r); if (!q) return; lift = { r, x: q.x, y: q.y, on: false }; navigator.vibrate?.(14); hint(); }
  function carry(p) { const w = toW(p.x, p.y); lift.x = w.x; lift.y = w.y; lift.on = true; }
  function drop() { lift = null; $('over').innerHTML = ''; hint(); }
  const homeless = r => !!r.fresh && r.at === 'village';   // まだ城を持たない、新しい王族
  const lotAt = () => { const c = E.Sim.X && lift ? (Math.floor(lift.y / E.CELL / E.tilt) * E.M + Math.floor(lift.x / E.CELL)) : -1; return lift && lift.x > 0 && lift.y > 0 && lift.x < E.M * E.CELL && c < E.M * E.M ? c : -1; };   // 持ち上げた城の真下のマス
  function put() { const v = under(), r = lift.r, on = lift.on, lot = lotAt(); drop(); if (v && !(r.at === 'village' && r.ref === v.id)) settle(r, v); else if (on && !v && homeless(r) && lot >= 0) found(r, lot); else if (on && !v) tell('自国の村の上に置いてください'); }
  const settle = (r, v) => pay(() => S().day ? `${NAME(r)}が${v.keep ? '城' : `「${E.Sim.STAGE[v.level]}」`}へ出発しました。費用は${E.g.seated?.fee || 0}。広い石畳の道を敷きながら進みます` : `${NAME(r)}の城を置きました`, { k: 'seat', id: r.id, v: v.id }) && !E.g.booked && delete r.with;
  // 描く順に並べるための、城の駒。王の城が動いていないときは、村の絵がそのまま城になる
  function pieces() {
    const l = [], dt = Math.min(.05, (now_() - was) / 1000); was = now_();
    for (const r of kings()) {
      const q = seatOf(r); if (!q) continue; let o = PO.get(r.id); if (!o || o.g !== E.g) PO.set(r.id, o = { x: q.x, y: q.y, h: 0, v: 0, dust: 9, g: E.g }); const up = lift?.r === r, hov = W?.t.k === 'piece' && W.t.o === r, v = up && under(), to = up && lift.on ? v ? { x: E.VX(v), y: E.VY(v) } : lift : q, f = 1 - Math.exp(-dt * (up ? 22 : 16)); o.x += (to.x - o.x) * f; o.y += (to.y - o.y) * f; if (!up && Math.hypot(to.x - o.x, to.y - o.y) < .5) { o.x = to.x; o.y = to.y; }
      if (up) { o.h += (1 - o.h) * (1 - Math.exp(-dt * 16)); o.v = 0; } else if (hov) { o.h += (.3 - o.h) * (1 - Math.exp(-dt * 14)); o.v = 0; } else if (o.h > 0) { o.v += dt * 30; o.h -= o.v * dt; if (o.h <= 0) { o.h = 0; o.dust = 0; navigator.vibrate?.(22); } } o.dust += dt;
      o.far = up && lift.on; o.solo = q.main && (o.h > .01 || o.far); if (q.ride && !up) continue; if (q.main && !o.solo) { if (o.dust < .5) l.push([q.y + 40, c => dust(c, o, q.big)]); continue; }
      l.push([o.y + (up ? 4000 : q.big ? 24 : 9), c => { dust(c, o, q.big); const w = (q.big ? 78 : 40) * (1 + o.h * .2); c.fillStyle = `rgba(0,0,0,${.34 - o.h * .1})`; c.beginPath(); c.ellipse(o.x + o.h * 12, o.y + (q.big ? 14 : 7) + o.h * 9, w / 2, w * .24, 0, 0, 7); if (o.h > .02) c.fill();
        c.save(); c.translate(o.x, o.y - o.h * 34); const s = (q.main ? 1 : .82) * (1 + o.h * .12); c.scale(s, s); if (q.raise < 1) c.globalAlpha = q.raise; E.castle({ ...look, keep: q.big ? 3 : 2, level: q.v && q.main ? q.v.level : 9 }); c.restore(); }]);
    }
    for (const r of kings()) if (r.at === 'road') { const u = E.Sim.unit(E.g, r.ref), v = u && u.to?.at === 'village' && E.Sim.village(E.g, u.to.ref); if (v && !v.keep) l.push([E.VY(v) + 9, c => { c.save(); c.globalAlpha = .42; c.translate(E.VX(v), E.VY(v)); c.scale(.9, .9); E.castle(look); c.restore(); }]); }
    return l;
  }
  const dust = (c, o, big) => { if (o.dust > .5) return; const k = big ? 78 : 46; c.save(); c.globalAlpha = 1 - o.dust * 2; c.strokeStyle = '#fff'; c.lineWidth = 7 * (1 - o.dust * 2); c.beginPath(); c.ellipse(o.x, o.y + 6, k * (.5 + o.dust * 1.5), k * (.2 + o.dust * .7), 0, 0, 7); c.stroke(); c.restore(); };
  const moving = v => { const r = kings().find(r => r.at === 'village' && r.ref === v.id); return r && PO.get(r.id)?.solo ? r : null; };   // この城は持ち上がっている
  // 冠を出す場所
  function spread(r) { const k = 1.3 / E.cam.z; if (k <= 2.4 || r.at !== 'village' || lift?.r === r) return null; const l = kings().filter(o => o.at === 'village' && o.ref === r.ref), v = E.Sim.village(E.g, r.ref); return l.length > 1 && v ? E.VX(v) + (l.indexOf(r) - (l.length - 1) / 2) * 24 * k : null; }   // 地図を引いたとき、同じ城にいる王たちの印が重ならないよう横に並べる
  function crownAt(r) { const q = seatOf(r), o = PO.get(r.id), sx = q && spread(r); if (!q) return null; if (sx !== null) return [sx, E.VY(q.v) - E.crown(E.Sim.village(E.g, r.ref).keep === 3 ? 3 : 2)]; if (q.ride && lift?.r !== r) return [q.x, q.y - 16]; return [o?.x ?? q.x, (o?.y ?? q.y) - (o?.h || 0) * 34 - E.crown(q.big ? 3 : 2) * (q.main ? 1 : .74) * (1 + (o?.h || 0) * .12)]; }

  /* ---------- 旗: 王の城の城壁の四隅 ---------- */
  const FL = [['tax', -1, -1, '#ffc933', 'tax'], ['draft', 1, -1, '#ff8466', 'army'], ['dev', -1, 1, '#5bdc9d', 'clear']];
  const kingAt = () => { const r = kings()[0]; if (r?.role !== '王') return null; const v = r.at === 'village' ? E.Sim.village(E.g, r.ref) : home(); return v || null; };
  const corners = () => { const v = kingAt(); if (!v) return []; const k = v.keep === 3 ? 84 : 78, x = E.VX(v), y = E.VY(v); return FL.map(([f, a, b]) => ({ f, x: x + a * k, y: y + b * k * E.tilt })); };
  const flagK = () => Math.min(1.15, 1.12 / E.cam.z) * E.cam.z, flagsOn = () => E.cam.z >= .5 && !lift;
  const flagHit = (x, y) => flagsOn() ? corners().find(c => { const p = toS(c), k = flagK(); return Math.abs(x - p.x) < 25 * k && y < p.y + 4 && y > p.y - 70 * k; }) : null;
  function flags() {
    const box = $('flags'); if (!box.children.length) box.innerHTML = FL.map(([, , , c, ic]) => `<div class="fl"><i></i><div style="background:color-mix(in srgb,color-mix(in srgb,${c} 45%,#fff) 46%,transparent)"><svg viewBox="0 0 24 24"><path d="${icon_(ic)}"/></svg><b></b></div></div>`).join('');
    const l = corners(), on = l.length && flagsOn(); if (box.style.opacity !== (on ? '1' : '0')) box.style.opacity = on ? '1' : '0'; if (!on) return; const n = me(), T = { tax: n.tax + '%', draft: n.draft + '%', dev: 100 - n.lean + '%' }; l.forEach((c, i) => { const e = box.children[i], b = e.querySelector('b'), p = toS(c); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${flagK().toFixed(3)})`; if (b.textContent !== T[c.f]) b.textContent = T[c.f]; });
  }

  /* ---------- 輪の絵 ---------- */
  const icon_ = k => EX[k] || E.icons[k] || '', pt = (r, a) => [r * Math.sin(a), -r * Math.cos(a)], Q = Math.PI / 4;
  const icon = (k, x, y, s = 1) => `<path class="ic" transform="translate(${x - 12 * s} ${y - 12 * s}) scale(${s})" d="${icon_(k)}"${/ring|spread/.test(k) ? ' style="stroke-width:3"' : ''}/>`;
  const TICK = Array.from({ length: 96 }, (_, i) => { const a = i * Math.PI / 48, [x, y] = pt(R + 6, a), [u, v] = pt(R + (i % 12 ? 10 : 15), a); return `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`; }).join('');
  const arc = (r, p, q) => { const [x, y] = pt(r, p), [u, v] = pt(r, q); return `M${x} ${y}A${r} ${r} 0 ${q - p > Math.PI ? 1 : 0} 1 ${u} ${v}`; };
  const sect = i => { const a = (i - .5) * Q, b = a + Q, [x, y] = pt(C, b), [u, v] = pt(C, a), [p, q] = pt(R, a), [m, n] = pt(R, b); return `M${u} ${v}L${p} ${q}A${R} ${R} 0 0 1 ${m} ${n}L${x} ${y}A${C} ${C} 0 0 0 ${u} ${v}Z`; };
  function ringSvg(items, hot = -1) {
    let h = ''; for (let i = 0; i < 8; i++) {
      const o = items[i], [x, y] = pt(MID, i * Q); if (!o) { h += `<path class="s" d="${sect(i)}"/>`; continue; } const c = o.c === undefined ? '' : String(o.c);
      h += `<g class="${o.off ? 'off' : ''} ${o.cur ? 'cur' : ''} ${i === hot ? 'hot' : ''} ${Tutor.wants(o) ? 'want' : ''}"><path class="s" d="${sect(i)}"/><g class="c">${icon(o.ic, x, y - (c ? 18 : 11), 1.1)}<text x="${x}" y="${y + (c ? 13 : 20)}">${o.t}</text>${c ? `<text class="${/^[\d%人]+$/.test(c) ? 'c1' : 'm'}" x="${x}" y="${y + 30}">${c}</text>` : ''}</g></g>`;
    }
    for (let i = 0; i < 8; i++) { const a = (i - .5) * Q, [x, y] = pt(C + 9, a), [u, v] = pt(R - 9, a); if (i !== hot && (i + 7) % 8 !== hot) h += `<path class="ln" d="M${x} ${y}L${u} ${v}"/>`; }
    return `<g class="ro">${h}<circle class="tk" r="${C}" stroke-width="1.5"/></g><path class="tk tr" d="${TICK}"/>${hot < 0 ? '' : `<path class="ac" d="${arc(R + 8, (hot - .42) * Q, (hot + .42) * Q)}"/>`}`;
  }
  function dialSvg(d, name) {
    const v = d.get(), lo = d.min || 0, a0 = -Math.PI * .75, a = a0 + Math.PI * 1.5 * (v - lo) / (d.max - lo); let t = ''; for (let i = 0; i <= 60; i++) { const q = a0 + i * Math.PI / 40, on = q <= a + .001, [x, y] = pt(112, q), [u, w] = pt(on ? 140 : 132, q); t += `<path d="M${x} ${y}L${u} ${w}" stroke="${on ? 'var(--acc)' : 'var(--gl)'}" stroke-width="${on ? 4 : 3}" stroke-linecap="round"/>`; } const [kx, ky] = pt(126, a);
    return `<g class="ro"><circle r="${R}" fill="var(--glass)"/></g><path class="tk tr" d="${TICK}"/>${t}<circle cx="${kx}" cy="${ky}" r="17" fill="var(--pick)" stroke="var(--glass)" stroke-width="4"/><text class="ttl" y="-44">${name}</text><text class="big" y="18">${v}${d.u}</text><text class="m" y="46">${d.f(v)}</text><text class="m" y="116">中央で閉じる</text>`;
  }
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  function paint() {
    if (!W) return; const g = $('glass'), rr = R * K, m = `radial-gradient(circle,#0000 ${C * K}px,#000 ${C * K + 1}px)`; g.hidden = false; g.style.cssText = `width:${2 * rr}px;height:${2 * rr}px;transform:translate(${W.x - rr}px,${W.y - rr}px);` + (W.dial ? '' : `-webkit-mask:${m};mask:${m}`);
    const o = W.items[W.hot]; let b; if (W.dial) b = dialSvg(W.dial.dial, W.dial.t); else { const n = o ? o.t + (o.c !== undefined && o.c !== '' ? '　' + o.c : '') : W.head || nm(W.t), d = o ? o.off || o.d : W.sub || says[W.t.k]?.(W.t) || ''; b = ringSvg(W.items, W.hot) + `<g transform="translate(${low ? `${(W.left ? -1 : 1) * (R + 176)} 0` : `0 ${-R - 50}`})"><rect x="-150" y="${W.t.k === 'village' ? -47 : -29}" width="300" height="${W.t.k === 'village' ? 78 : 60}" rx="30" fill="var(--glass)"/><text style="font-size:17px;font-weight:900" y="${W.t.k === 'village' ? -23 : -4}">${esc(n)}</text><text class="m" y="18"${d.length > 20 ? ' textLength="264" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(d)}</text>${W.t.k === 'village' ? `<text class="m" y="-2">${esc(plight(W.t.o))}</text>` : ''}</g>`; }
    $('ring').innerHTML = `<g class="w${W.fresh ? '' : ' still'}" transform="translate(${W.x} ${W.y}) scale(${K})">${b}</g>`; W.fresh = false;
  }
  function open(t, items) {
    if (t.k === 'army') { const u = t.o; return tell(`自国の兵士${Math.round(u.men)}人、士気${Math.round(u.morale)}${u.rout ? '(敗走中)' : u.job ? '。柵の工事中です' : u.meet ? '。敵を迎え撃ちに向かっています' : u.raid ? '。攻めに向かっています' : u.call !== undefined ? '。兵舎を建てる所へ向かっています' : ''}`); } if (t.k === 'foecamp') return tell(`${S().nations[t.o.n].name}の兵舎です。城か自国の兵舎の「攻める」で、ここを選ぶと攻められます`);
    if (t.k === 'ground' && t.cell < 0) return; const l = items || menu(t); if (!l.some(Boolean)) return tell(nm(t)); E.setup(false); E.info(false);
    const w = E.cv.clientWidth, h = E.cv.clientHeight; low = h < 560; document.body.classList.toggle('low', low); K = Math.min(1, (w - 20) / (2 * R + 34), low ? (h - 12) / (2 * R + 34) : (h - 150) / (2 * R + 80)); const rr = (R + 16) * K, p = spotOf(t), s = p ? toS(p) : { x: w / 2, y: h / 2 + 30 }, aside = low && w > 660 ? 312 * K : 0, left = s.x > w / 2, x = Math.max(rr + 2 + (left ? aside : 0), Math.min(w - rr - 2 - (left ? 0 : aside), s.x)), y = low ? h / 2 : Math.max(rr + 74 * K + 54, Math.min(h - rr - 70, s.y));
    if (p) E.lookAt(E.cam.x + (s.x - x) / E.cam.z, E.cam.y + (s.y - y) / E.cam.z, E.cam.z); W = { t, x, y, items: l, hot: -1, fix: !!items, fresh: true, left }; document.body.classList.add('open'); paint(); hint();
  }
  function shut() { W = null; $('ring').innerHTML = ''; $('glass').hidden = true; document.body.classList.remove('open'); hint(); }
  const spot = (x, y) => { const dx = (x - W.x) / K, dy = (y - W.y) / K; return { r: Math.hypot(dx, dy), a: Math.atan2(dx, -dy) }; }, wedge = a => { const i = ((Math.round(a / Q) % 8) + 8) % 8; return W.items[i] ? i : -1; };
  function choose(i) {
    const o = W.items[i], t = W.t; if (!o) return; if (o.off) { tell(o.off); W.hot = -1; return paint(); }
    if (o.stay) { o.go(); W.items = menu(t); W.hot = i; paint(); } else if (o.dial) { const d = o.dial; W.dial = o; W.old = d.save ? d.save() : d.get(); W.from = d.get(); W.fresh = true; paint(); } else if (o.pull) { shut(); aimAt(t, o); } else { shut(); o.go(); }
  }
  function back() {
    if (W.dial) { const o = W.dial, d = o.dial, v = d.get(), old = W.old, was = W.from; if (v !== was) { d.end?.(); tell(`${o.t}を${v}${d.u || 'マス'}にしました`, () => { d.load ? d.load(old) : d.set(old); d.end?.(); tell('取り消しました'); E.refresh(); }); } } shut(); E.refresh();
  }
  function setDial(a) { const d = W.dial.dial, lo = d.min || 0, st = d.step || 1, k = Math.max(0, Math.min(1, (a + Math.PI * .75) / (Math.PI * 1.5))), v = lo + Math.round(k * (d.max - lo) / st) * st; if (v !== d.get()) { d.set(Math.min(d.max, v)); navigator.vibrate?.(4); } paint(); }

  /* ---------- 行き先を選ぶ ---------- */
  function aimAt(t, item, drag) { aim = { t, item, drag }; const c = cellOf(t); E.tool(item?.kind === 'way' ? { type: 'way', from: E.Sim.wayEnd(E.g, 0, c), to: -1, hover: -1, seen: -1, cells: [] } : item?.kind === 'fence' ? { type: 'fence', from: c, to: -1, hover: -1, seen: -1, cells: [] } : null); E.cv.classList.add('aim'); hint(); }
  function unaim() { aim = null; E.tool(null); E.cv.classList.remove('aim'); $('over').innerHTML = ''; hint(); }
  function finish(px, py) {
    const { t, item } = aim, b = hit(px, py); unaim(); if (!alive(t)) return tell('もうありません'); if (cellOf(b) < 0) return tell('地図の外です'); if (item) return item.pull(b);
    const l = pair(t, b); if (!l.length) return tell('ここへは命令を出せません'); if (l.length === 1) return l[0].go(); open(b, l); if (W) { W.head = nm(t) + 'から' + nm(b) + 'へ'; W.sub = '何でつなぐかを選ぶ'; paint(); }
  }
  // 引っ張った先との組み合わせで、できること
  function pair(a, b) { if (a.k === 'camp') return b.k === 'foe' || b.k === 'unit' ? [] : [{ t: 'ここへ移動', go: () => shift(a.o, b) }]; if (b.k === 'foe' || b.k === 'unit' || cellOf(a) === cellOf(b)) return []; const l = []; if (E.Sim.wayEnd(E.g, 0, cellOf(a)) >= 0 && E.Sim.wayEnd(E.g, 0, cellOf(b)) >= 0) l.push({ ic: 'way', t: '道', d: '2つを道で結ぶ', go: () => line('way', cellOf(a), cellOf(b)) }); l.push({ ic: 'fence', t: '柵', d: 'あいだに柵を並べる', go: () => line('fence', cellOf(a), cellOf(b)) }); return l; }
  const pairable = t => t.k === 'camp' && !t.o.build || t.k === 'village' || t.k === 'ground' && t.cell >= 0;
  let tripFor = '', tripDays = 0;
  function aiming() {
    const p = spotOf(aim.t); if (!p) return; const s = toS(p), e = last, a = Math.atan2(e.y - s.y, e.x - s.x), b = hit(e.x, e.y), T = E.tool(); let t = '';
    if (aim.item) { t = aim.item.t; const c = cellOf(b); if (aim.item.kind === 'way') { const w = T?.trial; t = w ? `道　費用${w.cost}　約${w.days}日` : '道　ここへは結べません'; } else if (aim.item.kind === 'fence') t = T?.trial?.length ? `柵　${T.trial.length}マス　費用${E.Sim.fenceCost(E.g, T.trial)}` : '柵を作る'; else if (aim.item.kind === 'camp') { const k = c + ':' + aim.t.o.id; if (tripFor !== k && c >= 0) { tripFor = k; tripDays = trip(aim.t.o.cell, c); } t = tripDays ? `移動　約${tripDays}日` : '行けません'; } else t += ' → ' + nm(b); }
    else if (aim.t.k === 'camp') { const c = cellOf(b), k = c + ':' + aim.t.o.id; if (tripFor !== k && c >= 0) { tripFor = k; tripDays = trip(aim.t.o.cell, c); } t = tripDays ? `ここへ移動　約${tripDays}日` : '行けません'; } else t = pair(aim.t, b).map(o => o.t).join('、') || '―';
    const w = Math.min(280, t.length * 15 + 26), tx = Math.max(w / 2 + 6, Math.min(E.cv.clientWidth - w / 2 - 6, e.x)), ty = Math.max(84, e.y - 58), x = e.x - 17 * Math.cos(a), y = e.y - 17 * Math.sin(a);
    $('over').innerHTML = `<path d="M${s.x} ${s.y}L${x} ${y}" stroke="#141c19" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/><path d="M${s.x} ${s.y}L${x} ${y}" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/><circle cx="${e.x}" cy="${e.y}" r="17" fill="none" stroke="#141c19" stroke-opacity=".55" stroke-width="7"/><circle cx="${e.x}" cy="${e.y}" r="17" fill="none" stroke="var(--acc)" stroke-width="3.5"/><rect x="${tx - w / 2}" y="${ty - 22}" width="${w}" height="36" rx="18" fill="var(--glass)"/><text x="${tx}" y="${ty + 2}" text-anchor="middle" fill="var(--gi)" font-weight="700" font-size="15">${esc(t)}</text>`;
  }
  function lifting() {
    const v = under(), r = lift.r, fee = E.Sim.seatCost(E.g, r, v ? v.cell : lotAt()), same = v && r.at === 'village' && r.ref === v.id, o = PO.get(r.id), s = toS(o || lift), n = v ? same ? '元の場所に戻す' : `${NAME(r)} → ${v.keep ? '城' : E.Sim.STAGE[v.level]}${fee ? `　費用${fee}` : ''}` : homeless(r) && lift.on ? `ここに城を構える　費用${fee}` : `${NAME(r)}の城`, w = n.length * 15 + 34, y = Math.max(84, s.y - 128 * E.cam.z), x = Math.max(w / 2 + 6, Math.min(E.cv.clientWidth - w / 2 - 6, s.x)), on = v ? !same : homeless(r) && lift.on;
    $('over').innerHTML = `<rect x="${x - w / 2}" y="${y - 24}" width="${w}" height="36" rx="18" fill="${on ? 'var(--pick)' : 'var(--glass)'}"/><text x="${x}" y="${y}" text-anchor="middle" font-size="15" font-weight="700" fill="${on ? 'var(--pi)' : 'var(--gi)'}">${n}</text>`;
  }

  /* ---------- 指とマウス ---------- */
  const P = new Map; let pinch = 0; const xy = e => { const r = E.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function down(e) {
    if (e.button || S().over) return; const p = last = xy(e); try { E.cv.setPointerCapture(e.pointerId); } catch { } P.set(e.pointerId, p); E.setup(false); if (E.info()) { E.info(false); G = { id: e.pointerId, dead: 1, sx: p.x, sy: p.y, slack: 12 }; return; }
    if (E.founding && P.size === 1) { G = { id: e.pointerId, sx: p.x, sy: p.y, slack: e.pointerType === 'mouse' ? 6 : 12, seat0: 1 }; return; }
    if (P.size === 2) { clearTimeout(G?.tm); if (W) shut(); if (lift) drop(); if (aim?.drag) unaim(); G = null; const [a, b] = [...P.values()]; pinch = d2(a, b); return; } if (P.size > 2) return;
    G = { id: e.pointerId, sx: p.x, sy: p.y, slack: e.pointerType === 'mouse' ? 6 : 12 };
    if (W) {
      const s = spot(p.x, p.y); if (W.dial) { if (s.r < R + 24 && s.r > 70) { G.dial = 1; setDial(s.a); } else { back(); G.dead = 1; } return; }
      if (s.r < C) { if (W.t.k === 'piece') { const r = W.t.o; shut(); G.piece = 1; G.again = 1; grab(r); } else G.center = 1; return; } if (s.r < R + 16) { G.wheel = 1; W.hot = wedge(s.a); return paint(); }
      const h = hit(p.x, p.y), r = W.t.k === 'piece' && W.t.o, any = flagHit(p.x, p.y) || pieceHit(p.x, p.y); if (!any && r && h.k === 'village' && !(r.at === 'village' && r.ref === h.o.id)) { G.seat = [r, h.o]; return; } shut(); if (h.k === 'ground' && !any) G.dead = 1;
    }
    if (lift) { G.place = 1; return; } if (aim) { E.hover(p.x, p.y); return; }
    const c = flagHit(p.x, p.y); if (c) { G.flag = c; return; } const r = pieceHit(p.x, p.y); if (r) { G.piece = 1; grab(r); return; }
    G.t = hit(p.x, p.y); const g = G; g.tm = setTimeout(() => { if (G !== g || g.pan || g.dead) return; g.hold = 1; navigator.vibrate?.(12); open(g.t); if (!W) g.dead = 1; }, 260);
  }
  function move(e) {
    const p = xy(e); if (E.founding) E.founding.over = e.pointerType === 'mouse' ? E.cellAt(p.x, p.y) : -1; if (aim) E.hover(p.x, p.y);
    if (!P.has(e.pointerId)) { if (aim || lift) { last = p; if (lift) carry(p); } else if (W && !W.dial && e.pointerType === 'mouse') { const s = spot(p.x, p.y), h = s.r > C && s.r < R + 16 ? wedge(s.a) : -1; if (h !== W.hot) { W.hot = h; paint(); } } return; }
    const o = P.get(e.pointerId); P.set(e.pointerId, p); last = p; if (P.size === 2) { const [a, b] = [...P.values()], d = d2(a, b), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; E.pan((p.x - o.x) / 2, (p.y - o.y) / 2); if (pinch) E.zoom(d / pinch, m.x, m.y); pinch = d; return; } if (!G || G.id !== e.pointerId) return;
    const mx = p.x - G.sx, my = p.y - G.sy, m = Math.hypot(mx, my);
    if (G.piece || G.place && (G.car || d2(toW(G.sx, G.sy), lift) < 70)) { if (lift && (m > G.slack || G.car)) { G.car = 1; carry({ x: p.x, y: p.y + (e.pointerType === 'touch' ? -6 : 10) }); } return; } if (G.seat) { if (m > G.slack) { G.seat = null; shut(); G.pan = 1; } return; } if (G.dial) return setDial(spot(p.x, p.y).a);
    if (G.hold || G.center || G.wheel) {
      if (G.pull) return; if (!W) return; const s = G.hold || G.center ? { r: m / K, a: Math.atan2(mx, -my) } : spot(p.x, p.y); if (G.center && m < G.slack) return;
      if (s.r > R + 22) { const it = G.wheel && W.hot >= 0 && W.items[W.hot].pull && !W.items[W.hot].off ? W.items[W.hot] : null, t = W.t, can = it || !W.fix && pairable(t); shut(); if (!can) { G.dead = 1; G.hold = G.wheel = G.center = 0; return; } G.pull = 1; aimAt(t, it, true); E.hover(p.x, p.y); return; }
      const h = s.r > C ? wedge(s.a) : -1; if (h !== W.hot) { W.hot = h; paint(); } return;
    }
    if (G.pan || m > G.slack) { if (!G.pan) { G.pan = 1; clearTimeout(G.tm); } E.pan(p.x - o.x, p.y - o.y); }
  }
  function up(e) {
    if (!P.delete(e.pointerId)) return; pinch = 0; const g = G; if (!g || g.id !== e.pointerId) return; G = null; clearTimeout(g.tm); const p = xy(e); if (g.seat0) { if (!g.pan && E.founding && e.type !== 'pointercancel') E.pick(E.cellAt(p.x, p.y)); return; } if (e.type === 'pointercancel') { if (lift) drop(); if (aim?.drag) unaim(); return; }
    if (g.piece && lift) { if (g.car) put(); else { const r = lift.r; drop(); if (!g.again) open({ k: 'piece', o: r }); } return; } if (g.seat) { shut(); return settle(...g.seat); } if (g.place && lift) { if (!g.car) carry(p); return put(); }
    if (g.pull) { if (aim) finish(p.x, p.y); return; } if (g.dead || g.dial) return; if (g.pan) return; if (g.flag) { open({ k: 'flag', f: g.flag.f }); choose(0); return; } if (g.center) { if (W) back(); return; } if (g.wheel || g.hold) { if (W && W.hot >= 0) choose(W.hot); return; }
    if (aim) return finish(p.x, p.y); if (g.t) open(g.t);
  }
  function cancel() { if (lift) { drop(); return true; } if (aim) { unaim(); return true; } if (W) { back(); return true; } return false; }

  /* ---------- 下の案内 ---------- */
  function hint() {
    const box = $('hint'), [b, s, u] = box.children, show = (k, t, l, f) => { box.hidden = false; if (b.textContent !== k) b.textContent = k; if (s.textContent !== t) s.textContent = t; u.hidden = !l; if (l && u.textContent !== l) u.textContent = l; u.onclick = f || null; };
    if (!E.g) return; if (lift) return show('', NAME(lift.r) + (homeless(lift.r) ? 'の城を、構えたい場所まで運びます' : 'の城を、置きたい村まで運びます') + (homeless(lift.r) ? '。遠いほど費用が上がります' : E.Sim.seatCost(E.g, lift.r) ? `。費用は${E.Sim.seatCost(E.g, lift.r)}` : ''), G?.piece ? '' : '戻す', cancel); if (aim) return show('→', aim.item ? `${aim.item.t}: 行き先を選んでください` : '相手の上で離してください', aim.drag ? '' : 'やめる', cancel);
    if (Tutor.on && W) return show('', Tutor.ring(W.items.filter(Boolean)), '');
    if (say?.undo && !say.any && S().day - say.day > LATE) say.undo = null;   // 日が進みすぎた命令は、取り消せない
    if (say) return show('', say.t, say.undo ? '取り消す' : '', () => { const f = say?.undo; say = null; if (W) shut(); f?.(); E.refresh(); });
    if (E.founding) return E.founding.pick >= 0 ? show('', '点線の中に町が広がります。別の所に触れて選び直せます', '決定', () => E.settle()) : show('', '王を置く場所を選んでください', 'おまかせ', () => E.pick(E.founding.seat));
    if (Tutor.on) { box.hidden = true; return; }
    if (!S().day) return show('', '王、王子、王族の城をつかんで、好きな村へ運べます', '始める', () => E.start()); if (W?.dial) return show('', '輪を回して決めます。中央か外に触れると閉じます', ''); if (!E.playing && !W) return show('‖', '止まっています', '進める', () => E.start());
    if (S().day < 90 && !W) return show('', '村、空き地、敵、城、旗に触れると、命令の輪が開きます', ''); box.hidden = true;
  }

  /* ---------- 毎コマ ---------- */
  // 地図の上に描く印。ui.js の draw の最後に呼ばれる
  function mark(c) {
    Tutor.mark(c, E.tilt);
    const z = 1 / E.cam.z, ring = (x, y, r, s, w = 2.5, dash) => { c.strokeStyle = s; c.lineWidth = w * Math.max(1, z * .8); c.setLineDash(dash || []); c.beginPath(); c.ellipse(x, y, r, r * E.tilt, 0, 0, 7); c.stroke(); c.setLineDash([]); };
    if (lift) {
      const v = under(); for (const o of S().villages) if (!o.n) { const p = at(o); c.fillStyle = '#ffffff30'; c.beginPath(); c.ellipse(p.x, p.y, o.keep === 3 ? 40 : 19, (o.keep === 3 ? 40 : 19) * E.tilt, 0, 0, 7); c.fill(); ring(p.x, p.y, o.keep === 3 ? 40 : 19, '#fff', 1.8); } if (v) { const p = at(v); ring(p.x, p.y, v.keep === 3 ? 44 : 25, '#ff6a4a', 4); }
    }
    const t = W?.t || aim?.t; if (t && !alive(t)) { if (W) shut(); else unaim(); return; } if (t && t.k !== 'piece' && t.k !== 'flag' && (t.o || t.cell >= 0)) { const p = spotOf(t); ring(p.x, p.y, t.k === 'camp' ? E.Sim.campFar(t.o) * E.CELL + 24 : t.o?.keep === 3 ? 44 : 23, '#fff', 3); }
  }
  function tick(dt) {
    if (aim?.drag && G?.pull || lift && G?.car) { const m = 34, w = E.cv.clientWidth, h = E.cv.clientHeight, dx = last.x < m ? 1 : last.x > w - m ? -1 : 0, dy = last.y < m + 30 ? 1 : last.y > h - m ? -1 : 0; if (dx || dy) { E.pan(dx * 420 * dt, dy * 420 * dt); if (lift) carry(last); else E.hover(last.x, last.y); } }
    flags(); if (aim) aiming(); if (lift) lifting(); if (now_() - bump > 250) { bump = now_(); if (E.g?.begun && !say) { const t = E.g.begun; E.g.begun = ''; tell(t); } hint(); }
  }

  /* ---------- 駐屯地の絵。兵舎と家並みが、通りでつながる ---------- */
  const plans = new Map();
  function camp(b) {                                    // 建物の並び: [y, x, 名前]。村、川、海、急斜面、城を避ける
    const lv = b.lv || 1, key = [b.cell, lv, S().villages.length, S().terr.length, E.g.s.seed].join(), old = plans.get(b.id); if (old?.key === key) return old; const far = Math.max(1.6, E.Sim.campFar(b)), l = [], cx = E.VX(b), cy = E.VY(b), sp = 2.45, ok = (x, y, m) => { for (const [a, d] of m) { const u = Math.floor((x + a) / E.CELL), w = Math.floor((y + d) / E.CELL / E.tilt), c = w * E.M + u; if (u < 1 || w < 1 || u >= E.M - 1 || w >= E.M - 1 || !E.g.spd[c] || E.g.at[c] >= 0 && !(Math.abs(x - cx) < 20 && Math.abs(y - cy) < 20) || S().bridge[c] || S().fence[c] || E.g.wall[c]) return false; } return true; }, box = [[-13, -9], [13, -9], [-13, 12], [13, 12]];
    if (lv > 1) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { if (!i && !j) continue; const x = (i * sp + (j % 2 ? .35 : 0)) * E.CELL, y = (j * 2.3 + (i % 2 ? .25 : 0)) * E.CELL * E.tilt, d = Math.hypot(x, y * 1.05 / E.tilt) / E.CELL; if (d > far + .4 || !ok(cx + x, cy + y, box)) continue; const h = E.hash(b.id * 31 + i * 7 + j * 131, 5); l.push([y, x, h < (lv > 3 ? .3 : .45) ? 'yard' : 'h' + (h * 997 | 0) % 10, d]); }
    const towers = [], n = [0, 0, 3, 4, 6, 8][lv - 1]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .5, x = Math.cos(a) * (far + .3) * E.CELL, y = Math.sin(a) * (far + .1) * E.CELL * E.tilt; if (ok(cx + x, cy + y, [[0, 0]])) towers.push([y, x, 'tower', far]); }
    const o = { key, far, list: [...l, ...towers], rows: [...new Set(l.map(q => Math.round(q[0] / 36.8)))], cells: l, born: old ? now_() : 0 }; plans.set(b.id, o); if (plans.size > 40) plans.delete(plans.keys().next().value); return o;
  }
  // 地面と通り(ほかの建物より先に描く)
  function campGround(c, b, tone) {
    const o = camp(b), x = E.VX(b), y = E.VY(b), r = (o.far + 1.5) * E.CELL; c.save(); c.translate(x, y); if ((b.lv || 1) > 1) { c.save(); c.scale(1, E.tilt); const g = c.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, `rgba(${tone.join()},.82)`); g.addColorStop(.7, `rgba(${tone.join()},.7)`); g.addColorStop(1, `rgba(${tone.join()},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.lineCap = 'round'; const pave = (w, s) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (const j of o.rows) { const q = o.cells.filter(e => Math.round(e[0] / 36.8 / E.tilt) === j).map(e => e[1]); if (q.length < 2) continue; const yy = j * 36.8 + 18; c.moveTo(Math.min(...q) - 14, yy); c.lineTo(Math.max(...q) + 14, yy); } c.moveTo(19, -r * .62); c.lineTo(19, r * .7); if ((b.lv || 1) > 3) { c.moveTo(-60, -r * .5); c.lineTo(-60, r * .56); } c.stroke(); }; pave(6.5, '#8a7a56'); pave(4.6, '#d9c9a3'); c.restore(); } c.restore();
  }

  function bind(e) {
    E = e; const cv = E.cv; cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!P.size) cancel(); }); addEventListener('resize', () => { if (W) shut(); });
    cv.addEventListener('wheel', e => { e.preventDefault(); if (W?.dial) { const d = W.dial.dial, st = d.step || 1; d.set(Math.max(d.min || 0, Math.min(d.max, d.get() - Math.sign(e.deltaY) * st))); return paint(); } if (W) shut(); const p = xy(e); E.zoom(Math.exp(-e.deltaY * .0015), p.x, p.y); }, { passive: false });
  }
  function hud(k) { if (aim) unaim(); if (lift) drop(); if (W) back(); if (k === 'day') return open({ k: 'time' }); open({ k: 'nation' }); if (k !== 'joy') choose({ gold: 0, men: 1, pop: 2 }[k]); }
  function reset() { if (W) shut(); if (aim) unaim(); if (lift) drop(); PO.clear(); plans.clear(); say = null; hint(); }
  return { __act: act, bind, tell, hint, hud, reset, cancel, pieces, moving, crownAt, mark, tick, camp, campGround, get busy() { return !!(W || aim || lift); }, get lift() { return !!lift; }, get zone() { if (lift) { const v = under(); const c = v ? v.cell : lift.on && homeless(lift.r) ? lotAt() : -1; return c >= 0 ? { id: lift.r.id, cell: c } : true; } const t = W?.t || aim?.t; return !!t && (aim ? aim.item?.kind === 'camp' : ['piece', 'ground', 'village', 'camp'].includes(t.k)); }, get army() { return W?.t.k === 'piece' ? baseFor(W.t.o) : W?.t.k === 'camp' && !W.t.o.build ? E.Sim.baseOf(E.g, 0, W.t.o.id) : null; }, get at() { return W; }, get aim() { return aim; }, toS, hit, corners, seatOf, kings };
})();
