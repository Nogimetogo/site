// チュートリアル: 練習用の大地と、1つずつ進む案内。できたことを国のようすから見分けて、次へ進む。
const Tutor = (() => {
  const SEED = 21, $ = i => document.getElementById(i); let E = null, i = -1, m = {}, lastAt = 0, near = false;   // i: いまの段  m: 段の始まりのようす
  // 練習用の大地: 敵は1国だけ。その都は遠く、王を置いた場所の近くに、守りの弱い敵の村が1つある
  function land(Sim) {
    const g = Sim.create(SEED, true, 0, 1, 0, 1, null, [0, 3, 1, 2]), s = g.s, M = Sim.M, gone = o => o.n > 1, ids = new Set(s.villages.filter(v => !gone(v)).map(v => v.id));
    for (const n of s.nations) if (n.id > 1) { n.alive = false; n.absent = true; } for (const k of ['villages', 'units', 'walls', 'royals', 'barracks']) s[k] = s[k].filter(o => !gone(o));
    s.links = s.links.filter(l => ids.has(l.a) && ids.has(l.b)); for (const k in s.roads) if (!k.split('-').every(i => ids.has(+i))) delete s.roads[k];
    s.tutor = 1; s.nations[0].gold = 600; for (const u of s.units) if (!u.n && u.kind === 'army') u.men = 200; const h = Sim.home(g, 0).cell, r = Sim.reach(g, h, 0).cost; let at = -1, best = 1e9;
    for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) { const d = Math.hypot(x, y), c = h + y * M + x; if (d < 16 || d > 20 || Sim.X(c) < 3 || Sim.Y(c) < 3 || Sim.X(c) > M - 5 || Sim.Y(c) > M - 5 || !(r[c] < 1e9) || !Sim.LOT.every(q => s.terr[c + q] <= 1) || s.villages.some(v => Sim.dist(v.cell, c) < 7)) continue; const k = r[c] + Math.abs(x) * .6; if (k < best) { best = k; at = c; } }
    const m = Sim.restore(s); if (at >= 0) { const v = Sim.settler(m, 1, at, 24); v.practice = 1; } Sim.claim(m); Sim.link(m); return m;
  }

  /* ---------- 案内の段。done になると次へ進む。wait は見て待つ段で、日を進める。それ以外は日を止めて待つ ---------- */
  const S = () => E.g.s, me = () => S().nations[0], own = () => S().villages.filter(v => !v.n), king = () => E.Sim.home(E.g, 0), who = r => S().royals.find(o => !o.n && o.alive && o.role === r), foe = () => S().villages.find(v => v.practice && v.n), at = v => v && { x: E.VX(v), y: E.VY(v) }, cell = c => c >= 0 ? { x: E.X(c), y: E.Y(c) } : null, seat = r => { const q = r && Wheel.seatOf(r); return q && { x: q.x, y: q.y - 10 }; };
  const purse = k => { if (me().gold < k) me().gold = k; }, tapped = () => matchMedia('(pointer:coarse)').matches, raiding = () => { const v = foe(); return v && E.Sim.bases(E.g, 0).some(b => E.Sim.raids(b).some(q => q.v === v.id)); }, calling = () => S().units.some(u => !u.n && u.call !== undefined), camps = () => S().barracks.filter(b => !b.n);
  const far = (min, max) => { const h = king(); return own().filter(v => v !== h && !v.keep && v.linked !== false && E.Sim.dist(v.cell, h.cell) >= min && E.Sim.dist(v.cell, h.cell) <= max); };
  // 道の練習にちょうどよい2つの村
  const pair = () => { let b = null, k = 1e9; const l = own().filter(v => !v.keep); for (const p of l) for (const q of l) { const d = E.Sim.dist(p.cell, q.cell); if (p.id >= q.id || d < 4 || d > 14 || d >= k) continue; const w = E.Sim.planWay(E.g, 0, E.Sim.wayEnd(E.g, 0, p.cell), E.Sim.wayEnd(E.g, 0, q.cell)); if (!w.why && w.cost > 0) { b = [p.id, q.id]; k = d; } } return b; };
  // 兵舎を建てる空き地
  const lot = () => { const h = king().cell; for (let r = 7; r < 14; r++) for (let a = 0; a < 16; a++) { const c = h + Math.round(Math.sin(a * .39 + 1) * r) * E.M + Math.round(Math.cos(a * .39 + 1) * r); if (E.Sim.campSite(E.g, c) === c && !own().some(v => E.Sim.dist(v.cell, c) < 3) && !camps().some(b => E.Sim.dist(b.cell, c) < 9)) return c; } return -1; };
  // 手の空いた兵士
  const idle = () => E.Sim.armies(E.g, 0).reduce((a, u) => a + (u.rout || u.fight || u.raid || u.job || u.call !== undefined ? 0 : u.men), 0), camp = () => camps().find(b => !b.build);
  const vil = id => E.Sim.village(E.g, id), carry = r => m.to && [seat(who(r)), at(vil(m.to))];
  const turned = () => { const b = S().barracks.find(b => b.id === m.b); return b && b.mode !== m.mode; };
  const STEPS = [
    { t: '王を置く', d: () => '真っ白な大地に、最初の町を作ります。うすく見える城の所に触れて、下の「決定」を押してください。', done: () => !E.founding },
    { t: '地図を動かす', d: () => tapped() ? '1本指で地図を動かします。2本指の間を広げると、大きく見えます。やってみてください。' : '地図を押したまま動かします。ホイールを回すと、大きさが変わります。やってみてください。', in: () => { m.cam = { ...E.cam }; }, done: () => Math.hypot(E.cam.x - m.cam.x, E.cam.y - m.cam.y) > 90 || Math.abs(Math.log(E.cam.z / m.cam.z)) > .2 },
    { t: '王子の城を動かす', d: () => '王子の城をつかんで、光っている村の上で離します。始める前は無料です。王たちのいる所を中心に、町が広がります。', in: () => { m.to = (far(5, 30)[0] || far(3, 60)[0])?.id; m.ref = who('王子')?.ref; m.look = king(); }, need: () => m.to, at: () => carry('王子'), done: () => who('王子')?.ref !== m.ref },
    { t: '日を進める', d: () => '下の矢印に触れると、日が進みます。矢印が多いほど速く進みます。', el: 'pace', done: () => E.playing || S().day > 0 },
    { t: '町が育つのを見る', wait: 1, d: () => `町は自動で育ちます。お金はかかりません。住民が新しい村を作るまで、待ちましょう。いま${own().length}村、目標は${m.n}村です。`, in: () => { m.n = own().length + 2; m.look = king(); }, done: () => own().length >= m.n },
    { t: '税率を変える', d: () => '黄色い旗に触れて、輪を回します。上げるとお金が、下げると幸福が増えます。住民が増えると、役所の費用もかかります。決めたら、輪の中央に触れます。', in: () => { m.tax = me().tax; m.look = king(); }, at: () => { const c = Wheel.corners().find(c => c.f === 'tax'); return c && [{ x: c.x, y: c.y - 30 }]; }, ring: () => '輪を回して決め、中央に触れて閉じます', done: () => me().tax !== m.tax && !Wheel.at },
    { t: '道を作る', d: () => '光っている村に触れて、「道を作る」を選びます。続けて、もう1つの光る村に触れます。道ができると、町が早く育ちます。', in: () => { purse(1500); m.pair = pair(); m.ways = S().ways?.length || 0; m.look = m.pair && vil(m.pair[0]); }, need: () => m.pair, at: () => m.pair.map(v => at(vil(v))), want: '道を作る', done: () => (S().ways?.length || 0) > m.ways },
    { t: '部隊を作る', d: () => '光っている空き地に触れて、「部隊を作成」を選びます。兵士が集まって、兵舎を建てます。建てられるのは、王たちの影響範囲の中だけです。暗い所には建ちません。', in: () => { purse(1500); m.lot = lot(); m.camps = camps().length; m.look = m.lot >= 0 && { cell: m.lot }; }, need: () => m.lot >= 0, at: () => [cell(m.lot)], want: '部隊を作成', done: () => calling() || camps().length > m.camps },
    { t: '兵舎が建つのを待つ', wait: 1, d: () => '部隊が着くと、兵舎が建ちます。兵舎の兵士は減らず、士気が戻り、近くの敵に矢を射ます。', in: () => { m.t0 = S().day; }, need: () => calling() || camps().length, at: () => calling() && [cell(m.lot)], done: () => camps().some(b => !b.build) },
    { t: '兵舎に動きを命じる', d: () => '光っている兵舎に触れて、「動き」を「攻め」に変えます。攻めにすると、勝てる敵へ自分から出ていきます。「人数」「配置」「範囲」も、ここで決めます。', in: () => { const b = camp(); m.b = b?.id; m.mode = b?.mode; m.look = b; }, need: () => camp(), at: () => camp() && [cell(camp().cell)], want: '動き', ring: () => turned() ? '変わりました。輪の外に触れて閉じます' : '「動き」を選びます', done: () => !camp() || turned() && !Wheel.at },
    { t: '敵の村を攻める', d: () => '光っている敵の村に触れて、攻める軍を選びます。兵舎に触れて「攻める」を選ぶと、空き地など好きな場所へも攻めに行けます。', in: () => { m.look = foe(); }, need: () => foe(), at: () => foe() && [at(foe())], want: 'の軍', done: () => raiding() || !foe() },
    { t: '攻め落とすのを待つ', wait: 1, d: () => '攻められた村は、小さくなって、最後は消えます。自分の村も同じです。兵士が少なすぎる国は、敵にねらわれます。', need: () => foe() && raiding(), at: () => foe() && [at(foe())], done: () => !foe(), back: () => foe() && !raiding() },
    { t: 'お金が足りないときの予約', d: () => 'お金を減らしました。光っている空き地に触れて「部隊を作成」を選ぶと、予約になり、お金がたまると始まります。借金が増えると、兵士が逃げます。', in: () => { m.lot = lot(); if (m.lot < 0 || idle() < 40) return; me().gold = Math.min(me().gold, 40); m.n = S().orders?.length || 0; m.look = { cell: m.lot }; }, need: () => m.look, at: () => [cell(m.lot)], want: '部隊を作成', done: () => (S().orders?.length || 0) > m.n },
    { t: '王たちの引っ越し', d: () => `始めた後の引っ越しは、とても高くつきます。今回は費用を渡しました。王族の城をつかんで、光っている村へ運んでください。`, in: () => { const r = who('王族'); m.to = r && (far(8, 30).sort((a, b) => E.Sim.dist(b.cell, king().cell) - E.Sim.dist(a.cell, king().cell)).find(v => E.Sim.path(E.g, king().cell, v.cell, 0)) || far(4, 60)[0])?.id; if (m.to) purse(E.Sim.seatCost(E.g, r) + 500); m.ref = r?.ref; m.look = king(); }, need: () => m.to, at: () => carry('王族'), done: () => { const r = who('王族'); return !r || r.at === 'road' || r.ref !== m.ref; } },
    { t: '石畳の道ができる', wait: 1, d: () => '王族が歩いた後ろに、広い石畳の道ができます。途中の村は、道に沿って並び直します。着くまで待ちましょう。', need: () => who('王族')?.at === 'road', at: () => who('王族')?.at === 'road' && [seat(who('王族'))], done: () => { if (who('王族')?.at === 'road') return false; m.came ??= S().day; return S().day >= m.came + 25; } },   // 着いたあと、できた道を少し見せる
  ];
  const step = () => STEPS[i], on = () => i >= 0 && i < STEPS.length;
  function go(k) {
    m = {}; for (i = k; on(); i++) { m = {}; if (i) step().in?.(); if (!step().need || step().need()) break; }
    if (!on()) return finish(); S().tutor = i + 1; if (i) { if (m.look) { const p = m.look; E.lookAt(E.X(p.cell), E.Y(p.cell) + 40 / E.cam.z, Math.max(E.cam.z, .9)); } if (step().wait) { E.gear(3); E.start(); } else if (S().day) E.halt(); if (step().t === '地図を動かす') m.cam = { ...E.cam }; } show(true);
  }
  let shown = '';
  function show(fresh) {
    const box = $('tutor'), a = on(); box.hidden = !a; document.body.classList.toggle('tutoring', a); $('pace').classList.toggle('call', a && step().el === 'pace'); if (!a) { shown = ''; return; } const t = step().d(); if (!fresh && t === shown) return; shown = t; $('tun').textContent = `${i + 1}/${STEPS.length}`; $('tut').textContent = step().t; $('tud').textContent = t; if (fresh) { box.classList.remove('new'); void box.offsetWidth; box.classList.add('new'); }
  }
  function finish() { i = -1; show(); E.halt(); try { localStorage.setItem('regnotaxis-tutor', '1'); } catch { } $('tdone').showModal(); }
  function skip() { if (!on()) return; Wheel.cancel(); if (!i) return E.settle(E.founding.seat); const w = step().t; go(i + 1); if (w === '日を進める' && on()) E.start(); }
  // 地図を読みこんだとき。練習の大地なら続きの段から、ほかの地図なら案内をしまう
  function loaded(e) { E = e; const k = S().tutor; if (!k) { i = -1; return show(); } if (E.founding || !S().villages.length) { i = 0; m = {}; show(true); } else go(Math.max(1, k - 1)); }
  function tick(now) { if (!on() || now - lastAt < 200) return; lastAt = now; if (S().tutor !== i + 1) S().tutor = i + 1; if (!i) return; if (Wheel.lift) return; if (step().done()) { navigator.vibrate?.(16); return go(i + 1); } if (step().back?.()) return go(i - 1); show(); }
  // 光る印。持ち上げているときと、行き先を選んでいるときは、行き先だけを光らせる
  function mark(c, tilt) {
    if (!on() || !i || !step().at || Wheel.at) return; let l = step().at(); if (!l) return; if (l.length > 1) l = Wheel.lift || Wheel.aim ? [l[1]] : [l[0], l[1]];
    const z = Math.max(1, 1 / E.cam.z), t = performance.now() / 1000; l.forEach((p, k) => { if (!p) return; const q = (t * .8 + k * .3) % 1; c.save(); c.translate(p.x, p.y); c.lineWidth = 4 * z; c.strokeStyle = `rgba(255,106,74,${1 - q})`; c.beginPath(); c.ellipse(0, 0, (18 + q * 26) * z, (18 + q * 26) * z * tilt, 0, 0, 7); c.stroke(); if (!k) { const y = (-46 - Math.abs(Math.sin(t * 3)) * 10) * z; c.beginPath(); c.moveTo(0, y + 20 * z); c.lineTo(-13 * z, y); c.lineTo(-5 * z, y); c.lineTo(-5 * z, y - 16 * z); c.lineTo(5 * z, y - 16 * z); c.lineTo(5 * z, y); c.lineTo(13 * z, y); c.closePath(); c.fillStyle = '#ff6a4a'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5 * z; c.stroke(); } c.restore(); });
  }
  const wants = o => on() && step().want && o && !o.off && (step().want === 'の軍' ? /の軍$|^兵舎/.test(o.t) : o.t === step().want);   // 輪の中で選ぶ命令
  const ring = l => !on() || !i ? '' : step().ring ? step().ring() : l.some(wants) ? step().want === 'の軍' ? '光っている軍から1つ選びます' : `「${step().want}」を選びます` : '輪の外に触れると閉じます';
  const early = () => on() && i < 3;   // 王子の城を動かすまでは、日を進めない
  return { land, loaded, tick, mark, wants, ring, early, skip, get on() { return on(); }, get step() { return i; }, STEPS };
})();
if (typeof module !== 'undefined') module.exports = Tutor;
