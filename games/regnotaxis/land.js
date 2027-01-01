// 地面の絵に関わる1マスごとの記録。前と比べて、変わったマスだけを描き直すのに使う
function LandSign(g, Sim, M) {
  const s = g.s, own = new Map(s.villages.map(v => [v.id, v.n])), next = new Int32Array(M * M), who = new Int8Array(M * M).fill(-1), digs = new Set(), pave = g.road.slice();
  { const land = s.land; let id = 0, n = -1; for (let i = 0; i < M * M; i++) { const l = land[i]; if (!l) continue; if (l !== id) { id = l; n = own.get(l) ?? -1; } who[i] = n; } }
  for (const e of g.segs) { const o = Sim.roadOf(g, e), k = Sim.paved(g, e); if (o.build && e.a.n === e.b.n) e.cells.forEach((c, i) => { if (i < k) pave[c] = Math.max(pave[c], o.lv + 1); else if (i === k) digs.add(c); }); }
  const at = g.at, terr = s.terr, walls = g.wall, road = g.road, bend = new Int16Array(M * M);
  for (let i = 0; i < M * M; i++) { next[i] = who[i] + 1 | (at[i] >= 0) << 3 | (pave[i] & 3) << 4 | pave[i] >> 2 << 24 | terr[i] << 12; const w = walls[i]; if (w) next[i] |= (1 + (w.build / 20 | 0) + (Sim.wallHp(w, i) > 0 ? 8 : 0) + w.n * 16 + (w.lv || 0) * 64) << 16; if (road[i]) bend[i] = g.tidy[i] + 4 * (32 + Math.round(g.bend[i * 2] * 32)) + 256 * (32 + Math.round(g.bend[i * 2 + 1] * 32)); }
  for (const i of digs) next[i] |= 1 << 6; for (const i in s.bridge) if (s.bridge[i]) next[i] |= 1 << 7; for (const i in s.fence) { const f = s.fence[i]; if (f) next[i] |= (f.lv | f.n << 2) << 8; }
  return { next, bend, who, pave, digs };
}
