// 計算を描画から切り離す。同じファイルを、画面の側と、裏で動く計算の側 (Worker) の両方で読む。
// 正しい記録はいつも画面の側にある。裏では数日先まで計算して、1日ごとの変化だけを送る。
// 命令や取り消しで記録が変わったら、先の計算は捨てて、画面の側の記録から計算し直す。
const Far = (() => {
  const same = (a, b) => a === b || a !== a && b !== b, flat = v => v === null || typeof v !== 'object', keyed = v => Array.isArray(v) && v.length > 0 && v.every(o => o && typeof o === 'object' && o.id !== undefined);
  const EVENTS = ['fresh', 'joys', 'woes', 'gains', 'arrows', 'camped'], LISTS = ['villages', 'units', 'nations', 'royals', 'barracks', 'walls', 'ways'], GRIDS = ['terr', 'land', 'fog'];

  /* ---------- 変化を取り出す (裏の側) ---------- */
  function differ() {
    const old = { flat: {}, grid: {}, text: {}, list: {} };
    return s => {
      const out = { set: {}, del: [], grid: {}, list: {} };
      for (const k of new Set([...Object.keys(old.flat), ...Object.keys(old.text)])) if (!(k in s)) { out.del.push(k); delete old.flat[k]; delete old.text[k]; }
      for (const k in s) {
        const v = s[k];
        if (GRIDS.includes(k)) {
          const o = old.grid[k]; if (!o || o.length !== v.length) { old.grid[k] = Int32Array.from(v); out.set[k] = v; continue; }
          const l = []; for (let i = 0; i < o.length; i++) if (o[i] !== v[i]) { o[i] = v[i]; l.push(i, v[i]); } if (l.length) out.grid[k] = l;
        } else if (LISTS.includes(k) && (keyed(v) || Array.isArray(v) && !v.length)) {
          const was = old.list[k] || new Map(), now = new Map(), ch = [], ids = v.map(o => o.id);
          for (const o of v) {
            const p = was.get(o.id), q = {}, set = {}, del = []; let n = 0;
            for (const f in o) { const x = o[f], y = flat(x) ? x : JSON.stringify(x); q[f] = y; if (!p || !(f in p) || !same(p[f], y)) { set[f] = x; n++; } }
            if (p) for (const f in p) if (!(f in q)) { del.push(f); n++; } now.set(o.id, q); if (n) ch.push(del.length ? [o.id, set, del] : [o.id, set]);
          }
          let i = 0, moved = was.size !== now.size || !old.list[k]; if (!moved) for (const id of was.keys()) if (id !== ids[i++]) { moved = true; break; }
          old.list[k] = now; if (ch.length || moved) out.list[k] = moved ? { ids, ch } : { ch };
        } else if (flat(v)) { if (!(k in old.flat) || !same(old.flat[k], v)) { old.flat[k] = v; delete old.text[k]; out.set[k] = v; } }
        else { const t = JSON.stringify(v); if (old.text[k] !== t) { old.text[k] = t; delete old.flat[k]; out.set[k] = v; } }
      }
      return out;
    };
  }
  /* ---------- 変化を記録に入れる (画面の側) ---------- */
  function apply(g, d) {
    const s = g.s; for (const k of d.del) delete s[k]; Object.assign(s, d.set);
    for (const k in d.grid) { const l = d.grid[k], a = s[k]; for (let i = 0; i < l.length; i += 2) a[l[i]] = l[i + 1]; }
    for (const k in d.list) {
      const { ids, ch } = d.list[k], by = new Map((s[k] || []).map(o => [o.id, o]));
      for (const [id, set, del] of ch) { let o = by.get(id); if (!o) by.set(id, o = {}); Object.assign(o, set); if (del) for (const f of del) delete o[f]; } if (ids) s[k] = ids.map(id => by.get(id));
    }
    for (const k in d.ev) if (k === 'begun') g.begun = d.ev.begun; else { const l = g[k] ||= []; l.push(...d.ev[k]); if (k !== 'fresh' && l.length > 30) l.splice(0, l.length - 30); }
    if (d.set.fence) g.fenced = Object.keys(s.fence).length > 0; if (d.fog) g.fogs = (g.fogs || 0) + 1; if (d.rim) g.rim = null; if (d.pave) g.unpaved = Math.max(g.unpaved || 0, d.pave);
  }
  // 1日ぶん計算して、変化をまとめる
  function runner(Sim, Stages, s, map) {
    const g = Sim.adopt(s, map), diff = differ(); diff(s); let v = g.version, fogs = g.fogs || 0;
    return { g, day() {
      const at = s.villages.length + ',' + s.barracks.length + ',' + s.next, rim = g.rim; Stages.step(Sim, g); const d = diff(s); d.ev = {}; d.over = s.over;
      for (const k of EVENTS) if (g[k]?.length) { d.ev[k] = g[k]; g[k] = []; } if (g.begun) { d.ev.begun = g.begun; g.begun = ''; }
      if ((g.fogs || 0) !== fogs) { fogs = g.fogs; d.fog = 1; } if (g.rim !== rim) d.rim = 1; const l = d.list.villages;
      if (g.version !== v) { v = g.version; d.pave = 1; } if (l && (l.ids || l.ch.some(c => 'cell' in c[1])) || d.list.barracks?.ids || d.list.walls) d.pave = 2; return d;   // 2: 村や兵舎や城壁の場所が変わったので、すぐに道と町の表を作り直す
    } };
  }

  /* ---------- 裏の側 ---------- */
  if (typeof document === 'undefined' && typeof importScripts === 'function') {
    let S, T, map, run = null, epoch = 0, left = 0, on = false; const later = new MessageChannel();
    const tick = () => { on = false; if (!run || !left) return; left--; try { const d = run.day(); d.e = epoch; if (d.over) left = 0; postMessage(d); } catch (e) { postMessage({ error: String(e) }); run = null; } next(); }, next = () => { if (!on && run && left) { on = true; later.port2.postMessage(0); } }; later.port1.onmessage = tick;
    onmessage = ({ data: m }) => { try {
      if (m.src) { if (m.src.length) importScripts(...m.src); S = Sim; T = Stages; } if (m.map) map = m.map;
      if (m.s) { epoch = m.e; left = 0; run = runner(S, T, m.s, map); } if (m.go && m.e === epoch) { left += m.go; next(); }
    } catch (e) { postMessage({ error: String(e) }); } };
    return {};
  }

  /* ---------- 画面の側 ---------- */
  // 1つの HTML に全部入れたダウンロード版では、ページの中の JS を集めて裏の側を作る
  function inline() {
    if (!me?.textContent || typeof Blob === 'undefined') return ''; const l = [...document.scripts].filter(o => !o.src && o !== me).map(o => o.textContent), parts = ['Terrain', 'Order', 'Sim', 'Stages'].map(n => l.find(t => new RegExp('^(?:const|var|let) ' + n + ' = ', 'm').test(t)));
    return parts.every(Boolean) ? URL.createObjectURL(new Blob([[...parts, me.textContent].join('\n;\n')], { type: 'text/javascript' })) : '';
  }
  const LEAD = 5, PARTS = ['terrain', 'order', 'sim', 'stages'], me = typeof document !== 'undefined' ? document.currentScript : null, src = me?.src || inline(); let w = null, off = !src || typeof Worker === 'undefined', epoch = 0, of = null, rec = null, at = -1, dirty = true, mapOf = null, box = [], out = 0, wait = 0, paved = 0, days = 0;
  function quit(why) { if (!off) console.warn('計算を画面の側で行います', why); off = true; w?.terminate(); w = null; box = []; }
  function open() { try { w = new Worker(src); w.onerror = e => { e.preventDefault?.(); quit(e.message); }; w.onmessage = ({ data: d }) => { if (d.error) return quit(d.error); if (d.e !== epoch) return; out--; wait = 0; box.push(d); }; w.postMessage({ src: !me.src ? [] : PARTS.map(n => [...document.scripts].find(o => o.src.includes('/' + n + '.js')).src) }); } catch (e) { quit(e); } }
  // 道と町の表は、時間が進んでいる間は少し間をあけて作り直す
  function settle(g, now = false) { if (!g?.unpaved) return; const t = performance.now(); if (!now && g.unpaved < 2 && t - paved < 900) return; g.unpaved = 0; if (!g.rim) g.rim = Sim.rims(g.s.terr); Sim.pave(g); paved = performance.now(); }
  function sync(g) {
    epoch++; box = []; out = 0; wait = 0; dirty = false; of = g; rec = g.s; at = g.s.day; settle(g, true); const m = { e: epoch, s: g.s }; if (mapOf !== g.map) { m.map = g.map; mapOf = g.map; } w.postMessage(m);
  }
  return {
    differ, apply, runner, settle, touch() { dirty = true; if (typeof Brush !== 'undefined') Brush.touch(); }, get days() { return days; }, get off() { return off; },
    // この面を裏で計算できるか。チュートリアルは画面の側で進める
    ready(g) { if (off || g.s.tutor || g.s.over) return false; if (!w) open(); return !off; },
    // 進めてよい日数だけ、届いている変化を入れる。入れた日数を返す
    take(g, most, dt, before) {
      if (dirty || of !== g || rec !== g.s || at !== g.s.day) { if (typeof Brush !== 'undefined') Brush.touch(); sync(g); } let n = 0; const t = performance.now();
      while (n < most && box.length && performance.now() - t < 12) { before(); const d = box.shift(); if (typeof Brush !== 'undefined') Brush.day(d); apply(g, d); n++; days++; at = g.s.day; if (g.s.over) break; }
      if (n) { Sim.stakes(g); settle(g); } const ask = LEAD - out - box.length; if (ask > 0 && !g.s.over) { out += ask; w.postMessage({ e: epoch, go: ask }); }
      if (!box.length && out) { wait += dt; if (wait > 12) quit('返事がない'); } return n;
    },
  };
})();
if (typeof module !== 'undefined') module.exports = Far;
