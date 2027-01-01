// 地図の絵を、画面とは別の所 (Worker) で描く。画面の側は、できた絵を受け取って並べるだけ。
// 裏の側は記録の写しを持ち、画面の側と同じ1日ごとの変化 (far.js) を入れて、変わった範囲だけを描いて送る。
const Brush = (() => {
  if (typeof document === 'undefined') {
    self.window = self; self.document = { createElement: () => new OffscreenCanvas(1, 1), scripts: [], currentScript: null };
    { const G = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (k) { return G.call(this, k, { willReadFrequently: true }); }; }   // 小さな絵を何百枚も作るので、GPU とのやりとりを待たずに CPU で描く
    let g = null, map = null, view = null, on = false, slow = 0, playing = false, W = null, sig = null, bent = null, landAt = 0, last = 0, farLast = 0; const later = new MessageChannel();
    const go = () => { if (!on) { on = true; later.port2.postMessage(0); } };
    const land = () => { const r = LandSign(g, Sim, Terrain.M), M = Terrain.M; W = r; if (sig) { for (let i = 0; i < M * M; i++) if (r.next[i] !== sig[i] || r.bend[i] !== bent[i]) Look.spot(i); } sig = r.next; bent = r.bend; };
    const pics = {}, waits = {}; self.PICS = src => pics[src] ? Promise.resolve(pics[src]) : new Promise(ok => { waits[src] = ok; });
    let epoch = 0; const send = (t, s, R, pic) => postMessage({ e: epoch, t, s, R, pic }, [pic.data.buffer]);
    function work() {
      on = false; if (!ok || !view) return; try { step(); } catch (e) { ok = false; postMessage({ error: String(e.stack || e) }); } }
    function step() { const t0 = performance.now(); let did = false;
      if (t0 > landAt) { landAt = t0 + 400; land(); Order.tidy(g); Look.watch(); }
      else { const o = Look.next(view, performance.now() - last > view.gap, performance.now() - farLast > view.farGap); if (o) { did = true; send(o.t, o.s, o.R, o.pic); if (o.again) last = performance.now(); if (o.s === .25) farLast = performance.now(); } }
      if (slow) { const e = performance.now() + (performance.now() - t0) * slow; while (performance.now() < e); }
      if (did) go(); else setTimeout(go, 25);
    }
    later.port1.onmessage = work;
    let line = Promise.resolve(), ok = false; onmessage = e => { if (e.data.pics) { for (const [k, p] of e.data.pics) { pics[k] = p; waits[k]?.(p); } return; } line = line.then(() => take(e)).catch(e => postMessage({ error: String(e.stack || e) })); };
    const take = async ({ data: m }) => {
      if (m.src) { { const a = new OffscreenCanvas(60, 60), b = new OffscreenCanvas(60, 60); b.getContext('2d').fillRect(0, 0, 9, 9); a.getContext('2d').drawImage(b, 0, 0); }   // 最初の1回だけ画面の側を待つので、始まる前に済ませる
        importScripts(...m.src); slow = m.slow || 0; const { M } = Terrain, C = 16, TILE = 16, TN = Math.ceil(M / TILE), hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
        Look.bind({ M, CELL: C, SIZE: M * C, TILE, TN, TPX: TILE * C, X: c => (c % M + .5) * C, Y: c => (((c / M) | 0) + .5) * C, hash, Sim, get who() { return W.who; }, get pave() { return W.pave.map(k => [0, 1, 1, 1, 2, 2][k]); }, get pave5() { return W.pave; }, get digs() { return W.digs; } }); return; }
      if (m.map) map = m.map;
      if (m.s) { const old = g, n = Sim.adopt(m.s, map); if (m.fresh || !old) { ok = false; epoch = m.e; g = n; sig = null; land(); if (!Look.on) { await Look.use('white'); await Look.ready(); } Order.tidy(g); Look.reset(g); Look.warm(); ok = true; } else { const a = old.s.terr, b = m.s.terr; n.trunks = old.trunks; g = n; Look.swap(g); const l = []; for (let c = 0; c < b.length; c++) if (a[c] !== b[c]) l.push(c); if (l.length) dig(l); landAt = 0; } }
      if (m.d && g) { Far.apply(g, m.d); if (g.fresh?.length) dig(g.fresh.splice(0)); if (g.unpaved) { g.unpaved = 0; if (!g.rim) g.rim = Sim.rims(g.s.terr); Sim.pave(g); } }
      if (m.view) view = m.view; if (m.drop) Look.drop(m.drop); go();
    };
    function dig(l) { const { M } = Terrain, C = 16, xs = l.map(c => c % M), ys = l.map(c => (c / M) | 0); Look.fresh(Math.max(0, Math.min(...xs) - 2) * C, Math.max(0, Math.min(...ys) - 2) * C, Math.min(M, Math.max(...xs) + 3) * C, Math.min(M, Math.max(...ys) + 3) * C); }
    return {};
  }
  /* ---------- 画面の側 ---------- */
  const src = document.currentScript?.src; let epoch = 0, bad = !src || typeof OffscreenCanvas === 'undefined', w = null, of = null, ready = false, stale = false, sent = 0, key = '', viewAt = 0;
  // 部品の絵は、画面の側で読んで渡す
  const give = v => Promise.all(['white', 'white-tint', 'white-street', 'white-street-tint'].map(async n => { const k = `look/${n}.webp?v=08f4435095`, i = new Image(); i.src = k; await i.decode(); return [k, await createImageBitmap(i)]; })).then(l => { if (w === v) v.postMessage({ pics: l }, l.map(o => o[1])); }).catch(e => { if (w === v) quit(e); });
  const stat = { n: 0, ms: 0, sync: 0, syncs: 0 };
  // 裏で描けないときは、これまでどおり画面の側で描く
  function quit(why) { console.warn('地図を画面の側で描きます', why); bad = true; ready = false; w?.terminate(); w = null; of = null; Look.again(); }
  function rest() { epoch++; ready = false; of = null; Look.again(); }
  function sync(g, fresh) { const t = performance.now(); if (g.unpaved) Far.settle(g, true); w.postMessage(fresh ? { s: g.s, map: g.map, fresh, e: epoch } : { s: g.s }); stat.sync += performance.now() - t; stat.syncs++; stale = false; sent = performance.now(); }
  return {
    stat, get on() { return ready; }, touch() { stale = true; },
    open(g) {
      ready = false; epoch++; try {
      if (!w) { w = new Worker(src); w.onerror = e => quit(e.message); w.onmessage = ({ data: o }) => { if (o.error) return quit(o.error); if (o.e !== epoch) return; const t = performance.now(); if (!ready) { ready = true; Look.remote(true); } Look.receive(o); stat.n++; stat.ms += performance.now() - t; }; w.postMessage({ slow: +window.BRUSH_SLOW || 0, src: ['terrain', 'order', 'sim', 'look', 'street', 'stages', 'far', 'land'].map(n => [...document.scripts].find(o => o.src.includes('/' + n + '.js')).src) }); give(w); }
      } catch (e) { of = g; return quit(e); } of = g; sync(g, true); key = '';
    },
    day(d) { if (w && of) w.postMessage({ d }); },
    // 見ている範囲を伝える
    view(g, v) { if (bad) return; if (g.s.tutor || Far.off) { if (of) rest(); return; }   // 裏の計算を使わずに日を進めるときは、変化が届かないので画面の側で描く
      if (of !== g) return this.open(g); if (stale && performance.now() - sent > 250) sync(g, false); const k = JSON.stringify(v); if (k !== key) { key = k; w.postMessage({ view: v }); } },
    drop(l) { w?.postMessage({ drop: l }); },
  };
})();
