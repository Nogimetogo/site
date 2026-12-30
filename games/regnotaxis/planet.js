// 惑星アルテラ: ステージを選ぶ地図と、征服の記録。規則は stages.js、ゲームの本体とは window.Realm (ui.js) でつながる。
const Planet = (() => {
  const SPOTS = /*SPOTS*/[[23.42,-22.02],[41.88,-39.59],[33.53,-36.08],[47.15,-33.44],[28.26,-14.11],[30.01,-27.73],[39.68,-29.05],[35.73,-11.03],[32.65,-20.26],[41.0,-19.82],[43.64,65.0],[25.62,39.95],[37.05,23.25],[48.03,25.88],[54.18,40.83],[49.35,53.57],[37.92,54.45],[32.21,46.1],[33.97,33.79],[43.2,39.95],[19.47,-12.79],[0.57,-7.08],[23.86,20.17],[-5.58,8.31],[21.23,-3.56],[10.24,-6.64],[-0.31,1.27],[17.27,16.66],[5.41,10.94],[12.44,4.79],[66.49,-35.64],[61.66,-30.81],[78.79,-0.48],[46.71,13.58],[60.34,35.99],[65.61,-13.23],[52.43,14.9],[57.26,24.13],[70.0,1.71],[61.66,17.53],[-4.7,-41.35],[31.77,-59.81],[3.65,-48.38],[34.41,-47.07],[17.71,-32.12],[20.79,-59.37],[8.48,-39.16],[24.74,-37.84],[25.62,-49.7],[15.51,-47.5],[24.3,128.72],[42.76,86.09],[46.71,100.59],[44.52,116.41],[35.29,123.88],[17.27,104.99],[22.98,94.0],[23.86,116.85],[33.09,92.68],[30.45,107.18],[-28.87,-107.71],[5.41,-90.57],[-31.07,-95.84],[-27.11,-84.86],[-1.19,-98.92],[-17.45,-80.02],[-10.85,-104.63],[-4.26,-87.5],[-20.96,-97.6],[-13.93,-91.45],[-0.75,68.07],[1.89,48.3],[14.19,43.02],[18.15,73.78],[9.36,69.83],[23.42,51.81],[4.09,59.28],[11.12,50.93],[20.79,64.12],[14.19,59.28],[24.3,-96.72],[43.2,-86.62],[34.41,-124.41],[43.2,-126.17],[26.94,-105.95],[29.14,-115.62],[47.59,-97.16],[35.29,-95.84],[46.27,-112.1],[37.49,-109.03],[-20.96,29.84],[-26.24,70.27],[-34.15,70.71],[-46.45,39.51],[-33.27,32.92],[-23.16,59.72],[-21.84,40.39],[-32.83,58.4],[-39.42,46.1],[-30.63,46.54]]/*END*/;                    // 100の領地の緯度と経度
  const { LIST, REGIONS, WIT, MIGHT, ROUGH, FEATURE } = Stages, dots = k => `<i class="dots" aria-label="5のうち${k}">${'●'.repeat(k)}<s>${'●'.repeat(5 - k)}</s></i>`, RANK = ['', '入門', 'やさしい', 'やさしい', 'ふつう', 'ふつう', 'ふつう', 'むずかしい', 'むずかしい', 'とても難しい', '最高難度'];
  const HUE = ['', '#8fd07a', '#a9d36c', '#cbd35f', '#e6cf57', '#edbe4f', '#eda84a', '#ec8c45', '#e76d43', '#df4d43', '#c93463'];
  const h = (s, ...v) => s.reduce((a, t, i) => a + (i ? String(v[i - 1]).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`) : '') + t, ''), stars = k => '★'.repeat(k) + '☆'.repeat(3 - k);

  /* ---------- 記録: 端末の中だけに残る ---------- */
  const KEY = 'regnotaxis-stages', VER = 1; let data = null, lost = false;
  const blank = () => ({ v: VER, clears: {}, runs: [] });
  // 読み込んだものは、知っている形の値だけを取り出す
  const num = (x, a = 0, b = 1e9) => Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : a;
  function clean(d) {
    if (!d || typeof d !== 'object' || d.v !== VER || !Array.isArray(d.runs)) return null; const o = blank();
    o.runs = d.runs.filter(r => r && LIST[r.id]).slice(-400).map(r => ({ id: num(r.id, 0, 99) | 0, at: num(r.at, 0, 9e15), win: !!r.win, day: num(r.day) | 0, marks: num(r.marks, 0, 3) | 0, pop: num(r.pop) | 0, men: num(r.men) | 0, towns: num(r.towns) | 0, gold: num(r.gold, -1e9) | 0, lost: num(r.lost) | 0, felled: num(r.felled) | 0, hist: Array.isArray(r.hist) ? r.hist.slice(0, 60).map(p => [0, 1, 2].map(i => num(p?.[i]) | 0)) : [] }));
    for (const k in d.clears || {}) { const c = d.clears[k]; if (LIST[k] && c) o.clears[k] = { at: num(c.at, 0, 9e15), day: num(c.day) | 0, marks: num(c.marks, 1, 3) | 0, n: num(c.n, 1) | 0, map: /^data:image\/(webp|png);base64,[A-Za-z0-9+/=]{1,40000}$/.test(c.map) ? c.map : '' }; }
    return o;
  }
  function read() { if (data) return data; try { const t = localStorage.getItem(KEY); data = t ? clean(JSON.parse(t)) : null; if (t && !data) localStorage.setItem(KEY + '-old', t); } catch { lost = true; } return data ||= blank(); }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(data)); lost = false; } catch { for (const c of Object.values(data.clears)) c.map = ''; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { lost = true; } } }
  // 決着したときに ui.js から呼ばれる。map は小さな地図の絵
  function finish(g, map) {
    const s = g.s, id = s.stage.id, d = read(), win = s.over === 'win', marks = Stages.marks(g), rows = s.hist?.rows || [], k = Math.max(1, Math.ceil(rows.length / 50)), at = Date.now();
    const run = { id, at, win, day: s.day, marks, pop: Math.round(s.villages.reduce((a, v) => a + (v.n ? 0 : v.pop), 0)), men: Math.round(s.units.reduce((a, u) => a + (u.n || u.kind !== 'army' ? 0 : u.men), 0)), towns: s.villages.filter(v => !v.n).length, gold: Math.round(s.nations[0].gold), lost: Math.round(s.nations[0].lost), felled: Math.round(s.nations.reduce((a, n) => a + (n.id ? n.lost : 0), 0)), hist: rows.filter((_, i) => i % k === 0 || i === rows.length - 1).map(r => [r[0], r[2], r[3]]) };
    d.runs.push(run); if (d.runs.length > 400) d.runs.shift(); const old = d.clears[id], first = win && !old;
    if (win) d.clears[id] = { at: old?.at || at, day: old ? Math.min(old.day, s.day) : s.day, marks: Math.max(old?.marks || 0, marks), n: (old?.n || 0) + 1, map: !old || s.day <= old.day ? map : old.map };
    write(); return { run, first, total: Object.keys(d.clears).length, saved: !lost };
  }

  /* ---------- 画面 ---------- */
  const css = `
#planet{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border-radius:0;padding:0;background:#0a1016;overflow:hidden}
#planet[open]{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr) 380px}#planet::backdrop{background:#0a1016}
#globe{position:relative;overflow:hidden;touch-action:none;cursor:grab;outline-offset:-4px}#globe canvas{position:absolute;inset:0;width:100%;height:100%;cursor:inherit;pointer-events:none}
#pside{display:flex;flex-direction:column;gap:12px;padding:16px 18px;border-left:1px solid #0c1512;background:var(--bg);min-height:0;overflow-y:auto;scrollbar-width:thin}
#pside h1{font-size:22px;margin:0}#pside h2{margin:0}.ptop{display:flex;justify-content:space-between;align-items:center;gap:8px}.ptop p{margin:0;font-size:13px;color:var(--soft)}.ptop button{width:40px;padding:0;font-size:20px;line-height:1}
.ptabs{display:grid;grid-template-columns:1fr 1fr;gap:6px}.ptabs button[aria-pressed=true]{background:var(--gold);color:#1b2219}
.pbar{height:8px;border-radius:4px;background:#0f1a16;overflow:hidden}.pbar i{display:block;height:100%;background:var(--hot)}
.pview{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px}.pview[hidden]{display:none}
.regs{display:grid;grid-template-columns:1fr 1fr;gap:4px}.regs button{display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:34px;padding:3px 9px;font-size:13px;background:var(--card);white-space:nowrap}.regs button[aria-pressed=true]{background:var(--ink);color:#16221d}.regs span{font-variant-numeric:tabular-nums;opacity:.75}
.lvs{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}.lvs button{min-height:38px;padding:0;background:var(--card);border-bottom:3px solid var(--c);border-radius:5px;font-variant-numeric:tabular-nums}.lvs button.won{background:var(--hot);color:#fff}.lvs button[aria-pressed=true]{color:#fff;outline:3px solid var(--gold);outline-offset:1px}
#pcard .dots{font-style:normal;letter-spacing:.08em;color:var(--gold);margin-right:8px;font-size:12px}#pcard .dots s{text-decoration:none;color:var(--line)}#pcard .wit{color:var(--ink);margin:6px 0}#pcard{background:var(--card);border-radius:8px;padding:12px 14px;flex:0 1 330px;min-height:90px;overflow-y:auto;scrollbar-width:thin}#pcard h2{font-size:19px;font-weight:900;line-height:1.25}#pcard p{margin:0;font-size:13px;color:var(--soft)}#pcard .lv{display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0 6px}#pcard .lv b{color:#14211d;padding:0 8px;border-radius:9px}#pcard dl{display:grid;grid-template-columns:5em 1fr;gap:2px 8px;margin:8px 0 0;font-size:13px}#pcard dt{color:var(--soft)}#pcard dd{margin:0}
.star{color:var(--gold);letter-spacing:.06em}#pnote{height:3em;flex:none;overflow-y:auto}#pgo{min-height:50px;font-size:17px;flex:none;width:100%}#pkeep{flex:none;width:100%}#pkeep[hidden]{display:none}
#pzoom{position:absolute;right:12px;bottom:12px;display:grid;gap:6px}#pzoom button{width:46px;height:46px;padding:0;background:#14211de0;font-size:20px}#pzoom button.txt{font-size:13px}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;flex:none}.tiles div{background:var(--card);border-radius:6px;padding:6px 8px;line-height:1.25}.tiles b{display:block;font-size:18px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}.tiles span{font-size:12px;color:var(--soft);white-space:nowrap}
#runs{flex:1;min-height:90px;overflow-y:auto;list-style:none;margin:0;padding:0;scrollbar-width:thin;overscroll-behavior:contain}#runs button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;width:100%;text-align:left;background:none;border-radius:0;border-bottom:1px solid var(--line);padding:6px 4px;font-size:14px;line-height:1.35}#runs button[aria-pressed=true]{background:var(--card);color:var(--ink)}#runs small{color:var(--soft);font-weight:500;font-size:12px}#runs em{font-style:normal;text-align:right;font-size:13px}
#rcard{height:208px;flex:none;background:var(--card);border-radius:8px;padding:10px 12px;display:grid;grid-template-columns:120px minmax(0,1fr);gap:4px 12px;align-content:start;overflow:hidden}#rcard h2{grid-column:1/-1;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rcard img,#rcard .nomap{width:120px;height:120px;border-radius:4px;background:#0f1a16;image-rendering:pixelated}#rcard dl{display:grid;grid-template-columns:auto auto;gap:0 8px;margin:0;font-size:13px;line-height:1.5;align-content:start}#rcard dt{color:var(--soft)}#rcard dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}#rcard canvas{grid-column:1/-1;width:100%;height:32px}
#pio{display:flex;gap:6px;flex:none}#pio button{flex:1;font-size:13px;min-height:36px}#pbox{flex:none}#pbox[hidden]{display:none}#pbox textarea{width:100%;height:76px;font:12px/1.4 monospace;background:#0f1a16;color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:6px;-webkit-user-select:text;user-select:text}#pbox p{margin:0 0 4px}#pbox div{display:flex;gap:6px}#pbox div button{flex:1;min-height:36px}
@media(max-width:680px){#planet[open]{grid-template:minmax(0,1fr) auto/minmax(0,1fr)}#pside{border:0;border-top:1px solid #0c1512;padding:8px 12px calc(10px + env(safe-area-inset-bottom));gap:7px;height:min(490px,58dvh)}#planet.rec #pside{height:78dvh}#pside h1{font-size:17px}.ptop button{min-height:36px}.ptabs button{min-height:36px;padding:2px}.pview{gap:7px}
.regs{display:flex;overflow-x:auto;scrollbar-width:none;flex:none}.regs button{flex:none;min-height:38px;font-size:13px}#pcard{height:auto;flex:1;min-height:70px;padding:8px 12px}#pcard h2{font-size:16px}#pcard dl{margin-top:4px}#pnote{height:1.5em}#pgo{min-height:44px}#pzoom{right:8px;bottom:8px;grid-auto-flow:column}#pzoom button{width:42px;height:42px}#rcard{height:190px;grid-template-columns:100px minmax(0,1fr)}#rcard img,#rcard .nomap{width:100px;height:100px}}
@media(max-width:680px) and (max-height:740px){#pside{height:66dvh}}
@media(max-height:800px) and (min-height:521px) and (min-width:681px){#pside{padding:12px 18px;gap:9px}.pview{gap:8px}.regs{display:flex;flex:none;overflow-x:auto;scrollbar-width:thin}.regs button{flex:none}#pnote{height:1.5em}#rcard{height:190px}#runs{min-height:60px}}
@media(max-height:520px) and (min-width:681px){#planet[open]{grid-template-columns:minmax(0,1fr) 350px}#pside{padding:8px 12px;gap:6px;overflow-y:auto}.pview{flex:none}.regs{display:flex;overflow-x:auto;scrollbar-width:none}.regs button{flex:none}#pcard{flex:none;height:150px;padding:8px 12px}#pgo{min-height:44px;position:sticky;bottom:0;z-index:1}#runs{height:130px;flex:none}}`;
  const html = `<div id="globe" tabindex="0" role="application" aria-label="惑星の地図。指でなぞるか矢印キーで回し、領地を選ぶ"><canvas id="pgl"></canvas><canvas id="ppin"></canvas><div id="pzoom"><button data-z="1.5" aria-label="拡大">＋</button><button data-z=".667" aria-label="縮小">−</button><button id="pflat" class="txt" title="球の地図と平らな地図を切り替える">平面</button></div></div>
<div id="pside"><div class="ptop"><div><h1>惑星アルテラ</h1><p id="pcount"></p></div><button id="pclose" aria-label="閉じる" title="閉じる">×</button></div><div class="pbar"><i id="pfill"></i></div>
<div class="ptabs"><button data-view="stage">ステージ</button><button data-view="rec">征服の記録</button></div>
<div class="pview" id="vstage"><div class="regs" id="pregs"></div><div class="lvs" id="plvs"></div><div id="pcard" aria-live="polite"></div><p class="note" id="pnote"></p><button id="pgo" class="main">このステージを始める</button><button id="pkeep" hidden></button></div>
<div class="pview" id="vrec" hidden><div class="tiles" id="ptiles"></div><ul id="runs"></ul><div id="rcard"></div><div id="pio"><button id="pout">記録を書き出す</button><button id="pin">記録を読み込む</button></div><div id="pbox" hidden><p class="note" id="pmsg"></p><textarea id="ptext" spellcheck="false" aria-label="記録の文字"></textarea><div><button id="pyes" class="main"></button><button id="pno">閉じる</button></div></div></div></div>`;
  const $ = id => document.getElementById(id); let root, sel = 0, view = 'stage', pick = null, flat = false, cam = { lat: 30, lon: -5, z: 1 }, goal = null, dirty = true, on = false, gl = null, U = {}, ids = null, idW = 0, idH = 0, state = null, base = null, ready = null, dpr = 1, W = 1, H = 1;

  /* ---------- 球の描画 ---------- */
  const FRAG = `#version 300 es
precision highp float; uniform vec2 res,cam; uniform float R,flat_,sel,lod,px; uniform sampler2D map,lands,state; out vec4 o; const float PI=3.14159265;
vec2 uvOf(vec2 p,out float ok){ if(flat_>.5){ vec2 u=vec2(p.x/(2.*PI)+cam.y/(2.*PI)+.5,.5-(p.y+cam.x)/PI); ok=(u.y>0.&&u.y<1.)?1.:0.; return vec2(fract(u.x),u.y); }
 float r=dot(p,p); ok=r<1.?1.:0.; vec3 n=vec3(p,sqrt(max(0.,1.-r))); float c=cos(cam.x),s=sin(cam.x); float y=n.y*c+n.z*s,z=n.z*c-n.y*s; return vec2(fract((atan(n.x,z)+cam.y)/(2.*PI)+.5),.5-asin(clamp(y,-1.,1.))/PI); }
float idAt(vec2 u){ return floor(texture(lands,u).r*255.+.5); }
void main(){ vec2 p=(gl_FragCoord.xy-res*.5)/R; float ok; vec2 u=uvOf(p,ok); float r=length(p);
 vec3 bg=vec3(.030,.045,.066); { vec2 q=floor(gl_FragCoord.xy/(2.2*px)); float k=fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); if(k>.9985) bg+=vec3(.55)*fract(k*7919.); }
 float glow=flat_>.5?0.:exp(-max(0.,r-1.)*14.); bg+=vec3(.22,.34,.44)*glow*.75; if(ok<.5){ o=vec4(bg,1.); return; }
 vec3 c=textureLod(map,u,lod).rgb; float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,.80)*vec3(1.04,.98,.90);
 float id=idAt(u),e=0.,f=0.; vec2 d=vec2(1.1*px/R,0.); for(int i=0;i<4;i++){ vec2 q=i==0?d.xy:i==1?-d.xy:i==2?d.yx:-d.yx; float k; float j=idAt(uvOf(p+q,k)); if(j!=id&&id>0.&&j>0.){ e+=.25; if(floor((j-1.)/10.)!=floor((id-1.)/10.)) f+=.25; } }
 if(id>0.){ vec4 st=texelFetch(state,ivec2(int(id),0),0); c=mix(c,vec3(.80,.17,.12)*(.35+g*1.5),st.r*.62); if(id==sel) c=mix(c,vec3(1.,.86,.48),.34); else if(st.g>.5) c*=1.13; c=mix(c,vec3(.98,.90,.68),e*.55+f*.5); }
 if(flat_<.5){ vec3 n=vec3(p,sqrt(max(0.,1.-r*r))); float l=clamp(dot(n,normalize(vec3(-.45,.5,.80))),0.,1.); c*=.42+.72*l; float rim=pow(1.-n.z,3.); c=mix(c,vec3(.42,.58,.70),rim*.55); c=mix(bg,c,smoothstep(0.,1.,(1.-r)*R/(1.4*px))); }
 o=vec4(c,1.); }`;
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  async function setup() {
    const [a, b] = await Promise.all([image('planet/planet.webp?v=bee8a619bd'), image('planet/lands.webp?v=bee8a619bd')]); base = a;
    try { const c = document.createElement('canvas'); c.width = idW = b.width; c.height = idH = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, idW, idH).data; ids = new Uint8Array(idW * idH); for (let i = 0; i < ids.length; i++) ids[i] = d[i * 4]; } catch { ids = null; }
    const cv = $('pgl'); gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (gl) try { program(a, b); } catch (e) { console.warn(e); gl = null; const n = cv.cloneNode(); cv.replaceWith(n); }
    if (!gl) { flat = true; $('pflat').hidden = true; cam.z = 1; }
    $('pgl').addEventListener('webglcontextlost', e => e.preventDefault()); $('pgl').addEventListener('webglcontextrestored', () => { program(a, b); dirty = true; });
  }
  function program(a, b) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    for (const k of ['res', 'cam', 'R', 'flat_', 'sel', 'lod', 'px', 'map', 'lands', 'state']) U[k] = gl.getUniformLocation(p, k);
    const tex = (i, img, min, mag) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let pic = a; if (a.width > max) { pic = document.createElement('canvas'); pic.width = max; pic.height = max / 2; pic.getContext('2d').drawImage(a, 0, 0, max, max / 2); }
    tex(0, pic, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.generateMipmap(gl.TEXTURE_2D); tex(1, b, gl.NEAREST, gl.NEAREST); state = tex(2, null, gl.NEAREST, gl.NEAREST); gl.uniform1i(U.map, 0); gl.uniform1i(U.lands, 1); gl.uniform1i(U.state, 2); U.width = pic.width; paintState();
  }
  function paintState() { if (!gl) return; const d = new Uint8Array(128 * 4), c = read().clears; for (let i = 0; i < 100; i++) { d[i * 4 + 4] = c[i] ? 255 : 0; d[i * 4 + 5] = LIST[i].region === LIST[sel].region ? 255 : 0; } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, state); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); dirty = true; }
  const rad = Math.PI / 180, radius = () => flat ? (W > 700 ? Math.min(W / 2, H) : Math.max(W / 2, H * .62)) / Math.PI * cam.z : Math.min(W, H) * .46 * cam.z;
  function project(lat, lon) {                          // 画面の場所。裏側なら null
    const R = radius(); if (flat) { let d = (lon - cam.lon + 540) % 360 - 180; return [W / 2 + d * rad * R, H / 2 - (lat - cam.lat) * rad * R, 1]; }
    const a = lat * rad, b = (lon - cam.lon) * rad, c = cam.lat * rad, x = Math.cos(a) * Math.sin(b), y = Math.sin(a) * Math.cos(c) - Math.cos(a) * Math.cos(b) * Math.sin(c), z = Math.sin(a) * Math.sin(c) + Math.cos(a) * Math.cos(b) * Math.cos(c); return z > .12 ? [W / 2 + x * R, H / 2 - y * R, z] : null;
  }
  function unproject(x, y) {
    const R = radius(), p = (x - W / 2) / R, q = (H / 2 - y) / R; if (flat) return [q / rad + cam.lat, p / rad + cam.lon];
    const r = p * p + q * q; if (r >= 1) return null; const n = Math.sqrt(1 - r), c = Math.cos(cam.lat * rad), s = Math.sin(cam.lat * rad), Y = q * c + n * s, Z = n * c - q * s; return [Math.asin(Y) / rad, Math.atan2(p, Z) / rad + cam.lon];
  }
  function clampCam() { cam.z = Math.max(flat ? 1 : .9, Math.min(5, cam.z)); cam.lon = ((cam.lon + 540) % 360 + 360) % 360 - 180; const m = flat ? Math.max(0, 90 - H / 2 / radius() / rad) : 80; cam.lat = Math.max(-m, Math.min(m, cam.lat)); }
  function draw() {
    if (!on) return; requestAnimationFrame(draw);
    if (goal) { const k = .16, d = (goal.lon - cam.lon + 540) % 360 - 180; cam.lon += d * k; cam.lat += (goal.lat - cam.lat) * k; cam.z += (goal.z - cam.z) * k; if (Math.abs(d) + Math.abs(goal.lat - cam.lat) < .15 && Math.abs(goal.z - cam.z) < .01) goal = null; dirty = true; }
    const box = $('globe').getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); if (box.width !== W || box.height !== H) { W = box.width || 1; H = box.height || 1; dirty = true; }
    if (!dirty) return; dirty = false; clampCam(); const w = Math.round(W * dpr), hh = Math.round(H * dpr), R = radius(), pc = $('ppin'); for (const c of [$('pgl'), pc]) if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
    if (gl) { gl.viewport(0, 0, w, hh); gl.uniform2f(U.res, w, hh); gl.uniform2f(U.cam, cam.lat * rad, cam.lon * rad); gl.uniform1f(U.R, R * dpr); gl.uniform1f(U.flat_, flat ? 1 : 0); gl.uniform1f(U.sel, sel + 1); gl.uniform1f(U.px, dpr); gl.uniform1f(U.lod, Math.max(0, Math.log2(U.width / (2 * Math.PI * R * dpr)))); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    else if (base) { const c = $('pgl').getContext('2d'), L = 2 * Math.PI * R * dpr; c.fillStyle = '#0a1016'; c.fillRect(0, 0, w, hh); let x = w / 2 - L / 2 - cam.lon / 360 * L; for (const o of [-L, 0, L]) c.drawImage(base, x + o, hh / 2 - L / 4 + cam.lat / 360 * L, L, L / 2); }
    pins(pc.getContext('2d'));
  }
  function pins(c) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); const won = read().clears, R = radius(), r = Math.max(7, Math.min(13, R * .026)), own = LIST[sel].region; c.textAlign = 'center'; c.textBaseline = 'middle'; const font = '"Zen Kaku Gothic New",sans-serif';
    const l = LIST.map((t, i) => [t, project(...SPOTS[i])]).filter(o => o[1]).sort((a, b) => (a[0].id === sel) - (b[0].id === sel));
    for (const [t, [x, y, z]] of l) {
      const me = t.id === sel, k = me ? r * 1.45 : r * (t.region === own ? 1.1 : .9), w = won[t.id]; c.globalAlpha = Math.min(1, z * 2.2);
      if (me) { c.beginPath(); c.arc(x, y, k + 4, 0, 7); c.fillStyle = '#edc152'; c.fill(); }
      c.beginPath(); c.arc(x, y, k, 0, 7); c.fillStyle = w ? '#c23b2e' : '#14211d'; c.fill(); c.lineWidth = 2; c.strokeStyle = w ? '#ffe2a6' : HUE[t.level]; c.stroke();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(k * 1.15)}px ${font}`; c.fillText(t.level, x, y + .5);
    }
    c.globalAlpha = 1; c.lineJoin = 'round'; c.strokeStyle = '#0b1310e0'; const label = (s, x, y, size, col) => { c.font = `900 ${size}px ${font}`; const w = c.measureText(s).width / 2 + 6; x = Math.max(w, Math.min(W - w, x)); c.lineWidth = 4; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    const mid = i => { let a = 0, b = 0, e = 0; for (let k = i * 10; k < i * 10 + 10; k++) { const [p, q] = SPOTS[k]; a += Math.cos(p * rad) * Math.cos(q * rad); b += Math.cos(p * rad) * Math.sin(q * rad); e += Math.sin(p * rad); } return [Math.atan2(e, Math.hypot(a, b)) / rad, Math.atan2(b, a) / rad]; }, me = project(...SPOTS[sel]);
    REGIONS.forEach((o, i) => { const top = Math.max(...SPOTS.slice(i * 10, i * 10 + 10).map(s => s[0])), p = project(Math.min(86, top + 5.500), mid(i)[1]); if (p && p[2] > .3 && !(me && Math.abs(me[0] - p[0]) < 70 && Math.abs(me[1] - r * 3 - p[1]) < 18)) label(o.name, p[0], p[1], i === own ? 15 : 13, i === own ? '#ffe2a6' : '#dfe6da'); });
    if (me) label(LIST[sel].name, me[0], me[1] - r * 1.45 - 16, 15, '#fff');
  }

  /* ---------- 右の欄 ---------- */
  const date = t => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function select(id, fly = true) { sel = id; const [lat, lon] = SPOTS[id]; if (fly) goal = { lat: Math.max(-60, Math.min(60, lat)), lon, z: Math.max(cam.z, flat ? 1.6 : 1.25) }; paintState(); panel(); }
  function panel() {
    const d = read(), won = d.clears, n = Object.keys(won).length, t = LIST[sel], R = REGIONS[t.region], c = won[sel], kept = Realm.kept(); dirty = true;
    $('pcount').textContent = `100の領地のうち、${n}を征服`; $('pfill').style.width = n + '%'; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view)); $('vstage').hidden = view !== 'stage'; $('vrec').hidden = view === 'stage'; root.classList.toggle('rec', view === 'rec');
    if (view === 'rec') return records();
    $('pregs').innerHTML = REGIONS.map((r, i) => { let k = 0; for (let j = i * 10; j < i * 10 + 10; j++) if (won[j]) k++; return `<button data-reg="${i}" aria-pressed="${i === t.region}">${r.name}<span>${k}/10</span></button>`; }).join('');
    $('plvs').innerHTML = LIST.slice(t.region * 10, t.region * 10 + 10).map(o => `<button data-st="${o.id}" class="${won[o.id] ? 'won' : ''}" style="--c:${HUE[o.level]}" aria-pressed="${o.id === sel}" aria-label="難易度${o.level} ${o.name}${won[o.id] ? ' 征服済み' : ''}">${o.level}</button>`).join('');
    $('pcard').innerHTML = `<h2>${t.name}</h2><div class="lv"><b style="background:${HUE[t.level]}">難易度 ${t.level}</b>${RANK[t.level]}${c ? `<span class="star" aria-label="評価 ${c.marks}">${stars(c.marks)}</span>` : ''}</div><dl><dt>敵の戦略</dt><dd>${dots(t.wit)}${WIT[t.wit][0]}</dd><dt>敵の強さ</dt><dd>${dots(t.might)}${MIGHT[t.might].word}、${t.foes.length}か国</dd><dt>始まりの地</dt><dd>${dots(t.rough)}${ROUGH[t.rough]}</dd></dl><p class="wit">敵は、${WIT[t.wit][1]}。${t.rough > 1 && FEATURE[t.feature] ? `都は${FEATURE[t.feature]}。` : ''}</p><p>${R.name}(${R.climate})。${R.culture}。</p><p>地形は${Terrain.SHAPES[t.shape]}、${Terrain.RELIEFS[t.relief]}${['', '。領地の外で兵士が疲れやすい', '。道路の外で兵士が遅い'][R.scape]}。</p><dl><dt>勝ち方</dt><dd>${t.foes.length > 1 ? 'すべての敵国' : '敵国'}の都の城を落とす</dd><dt>星の条件</dt><dd>征服、王族を失わない、失うより多くの兵を倒す</dd>${c ? `<dt>記録</dt><dd>最短${c.day}日、${c.n}回征服</dd>` : ''}</dl>`;
    $('pnote').textContent = lost ? 'この画面では記録を保存できません。ブラウザの設定で保存を許すと残ります。' : kept ? '始めると、途中のゲームの続きは消えます。' : ''; $('pgo').textContent = c ? 'もう一度征服する' : 'このステージを始める';
    $('pkeep').hidden = !kept; if (kept) $('pkeep').textContent = `続きから: ${kept.stage ? LIST[kept.stage.id]?.name : '自由な地図'}(${kept.day}日)`;
    const b = $('pregs').children[t.region]; if (b && $('pregs').scrollWidth > $('pregs').clientWidth) $('pregs').scrollLeft = b.offsetLeft - 60;
  }
  function records() {
    const d = read(), l = [...d.runs].reverse(), wins = d.runs.filter(r => r.win).length, c = Object.values(d.clears), day = d.runs.reduce((a, r) => a + r.day, 0);
    $('ptiles').innerHTML = [[`${c.length}<small>/100</small>`, '征服'], [`${c.reduce((a, o) => a + o.marks, 0)}<small>/300</small>`, '星'], [`${wins}<small>勝</small>${d.runs.length - wins}<small>敗</small>`, '戦い'], [day < 10000 ? day : (day / 10000).toFixed(1) + '万', '合計日数']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
    if (!l.includes(pick)) pick = l[0] || null;
    $('runs').innerHTML = l.map((r, i) => { const t = LIST[r.id]; return `<li><button data-run="${i}" aria-pressed="${r === pick}"><span>${t.name} <small>難易度${t.level}</small></span><em>${r.win ? `<span class="star">${stars(r.marks)}</span>` : '敗北'}</em><small>${date(r.at)}</small><em><small>${r.day}日</small></em></button></li>`; }).join('') || '<li class="note">まだ記録がありません。ステージを終えると、ここに残ります。</li>';
    const r = pick, t = r && LIST[r.id], map = r && d.clears[r.id]?.map;
    $('rcard').innerHTML = r ? `<h2>${t.name}、${r.win ? '征服' : '敗北'}</h2>${map ? `<img src="${map}" alt="征服したときの地図" title="いちばん早く征服したときの地図">` : '<div class="nomap"></div>'}<dl><dt>日数</dt><dd>${r.day}日</dd><dt>住民</dt><dd>${r.pop}人</dd><dt>兵士</dt><dd>${r.men}人</dd><dt>村</dt><dd>${r.towns}</dd><dt>失った兵</dt><dd>${r.lost}人</dd><dt>倒した兵</dt><dd>${r.felled}人</dd></dl><canvas id="pline" role="img" aria-label="住民の移り変わり"></canvas>` : '<p class="note" style="grid-column:1/-1">戦いを選ぶと、くわしい数字と地図が出ます。</p>';
    if (r?.hist.length > 1) { const cv = $('pline'), w = cv.clientWidth, q = Math.min(2, devicePixelRatio || 1); cv.width = w * q; cv.height = 32 * q; const x = cv.getContext('2d'), end = r.hist.at(-1)[0] || 1, top = Math.max(...r.hist.map(p => p[1]), 1); x.scale(q, q); x.beginPath(); r.hist.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a / end * (w - 2) + 1, 30 - b / top * 27)); x.strokeStyle = '#3fae7d'; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); x.lineTo(w - 1, 31); x.lineTo(1, 31); x.fillStyle = '#3fae7d30'; x.fill(); }
  }
  // 書き出しと読み込み。端末を替えるときは、文字を写して移す。地図の絵は大きいので含めない
  const pack = () => { const d = read(); return JSON.stringify({ ...d, clears: Object.fromEntries(Object.entries(d.clears).map(([k, c]) => [k, { ...c, map: '' }])) }); };
  function box(mode) {
    $('pbox').hidden = !mode; $('pio').hidden = !!mode; $('rcard').hidden = !!mode; if (!mode) return; const T = $('ptext'); T.readOnly = mode === 'out'; T.value = mode === 'out' ? pack() : ''; $('pmsg').textContent = mode === 'out' ? 'この文字を写して、メモなどに保存してください。' : '書き出した文字を貼り付けてください。今の記録に足します。'; $('pyes').textContent = mode === 'out' ? '写す' : '読み込む';
    $('pyes').onclick = async () => {
      if (mode === 'out') { T.select(); let ok = false; try { await navigator.clipboard.writeText(T.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { } } $('pmsg').textContent = ok ? '写しました。メモなどに貼り付けて保存してください。' : '写せませんでした。文字を長押しして、手で写してください。'; return; }
      let d = null; try { d = clean(JSON.parse(T.value)); } catch { } if (!d) { $('pmsg').textContent = '記録の文字ではないようです。始めから終わりまで貼り付けてください。'; return; }
      const mine = read(), seen = new Set(mine.runs.map(r => r.id + '/' + r.at)); mine.runs = [...mine.runs, ...d.runs.filter(r => !seen.has(r.id + '/' + r.at))].sort((a, b) => a.at - b.at).slice(-400);
      for (const k in d.clears) { const a = mine.clears[k], b = d.clears[k]; mine.clears[k] = a ? { at: Math.min(a.at, b.at), day: Math.min(a.day, b.day), marks: Math.max(a.marks, b.marks), n: Math.max(a.n, b.n), map: a.map || b.map } : b; }
      write(); box(null); paintState(); panel();
    };
  }
  function build() {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st); root = document.createElement('dialog'); root.id = 'planet'; root.setAttribute('aria-label', '惑星の地図'); root.innerHTML = html; document.body.append(root);
    root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
      if (s.reg) { const r = +s.reg, won = read().clears, i = LIST.findIndex(t => t.region === r && !won[t.id]); select(i < 0 ? r * 10 : i); } else if (s.st) select(+s.st); else if (s.view) { view = s.view; box(null); panel(); } else if (s.z) { goal = { lat: cam.lat, lon: cam.lon, z: Math.max(.9, Math.min(5, (goal?.z || cam.z) * s.z)) }; } else if (s.run) { pick = [...read().runs].reverse()[+s.run]; const y = $('runs').scrollTop; records(); $('runs').scrollTop = y; sel = pick.id; const [lat, lon] = SPOTS[sel]; goal = { lat, lon, z: cam.z }; paintState(); } });
    $('pclose').onclick = () => root.close(); $('pflat').onclick = () => { flat = !flat; cam.z = goal = null; cam.z = flat && W < 700 ? 1.1 : 1; $('pflat').textContent = flat ? '球' : '平面'; dirty = true; }; $('pout').onclick = () => box('out'); $('pin').onclick = () => box('in'); $('pno').onclick = () => box(null);
    $('pgo').onclick = () => { root.close(); Realm.battle(sel); }; $('pkeep').onclick = () => { root.close(); Realm.resume(); }; root.addEventListener('close', () => { on = false; Realm.closed?.(); });
    const el = $('globe'), pts = new Map(); let moved = 0, gap = 0;
    el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; else moved = 99; gap = 0; goal = null; });
    el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) cam.z *= d / gap; gap = d; } if (moved > 6) { const k = 1 / (radius() * rad) / pts.size; cam.lon -= dx * k / (flat ? 1 : Math.max(.35, Math.cos(cam.lat * rad))); cam.lat += dy * k; dirty = true; } });
    const up = e => { if (!pts.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && moved <= 6 && !pts.size) tap(e); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); goal = null; cam.z *= Math.exp(-e.deltaY * .0014); dirty = true; }, { passive: false });
    el.addEventListener('keydown', e => { const d = { ArrowLeft: [0, -8], ArrowRight: [0, 8], ArrowUp: [8, 0], ArrowDown: [-8, 0] }[e.key]; if (d) { e.preventDefault(); goal = null; cam.lat += d[0]; cam.lon += d[1]; dirty = true; } });
  }
  function tap(e) {
    const b = $('globe').getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 20; for (const t of LIST) { const p = project(...SPOTS[t.id]); if (!p) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = t.id; } }
    if (best === null && ids) { const u = unproject(x, y); if (u && Math.abs(u[0]) < 90) { const i = ids[Math.min(idH - 1, Math.floor((90 - u[0]) / 180 * idH)) * idW + Math.floor((((u[1] + 180) % 360 + 360) % 360) / 360 * idW)]; if (i) best = i - 1; } }
    if (best !== null) { if (view === 'rec') view = 'stage'; select(best); }
  }
  function open(what = 'stage', id) {
    if (!root) build(); view = what; if (id !== undefined && LIST[id]) sel = id; else if (!read().runs.length && !root.dataset.seen) sel = 0; root.dataset.seen = 1; const [lat, lon] = SPOTS[sel]; if (!flat) cam = { lat: Math.max(-50, Math.min(50, lat)), lon, z: cam.z }; if (!root.open) root.showModal(); box(null); panel(); $('globe').focus({ preventScroll: true });
    ready ||= setup().catch(e => { console.warn(e); $('pnote').textContent = '惑星の絵を読み込めませんでした。下の番号からステージを選べます。'; }); ready.then(() => { paintState(); if (!on) { on = true; draw(); } });
  }
  return { open, finish, get data() { return read(); }, get sel() { return sel; }, SPOTS, project, stars };
})();
