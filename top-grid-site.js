// トップの方眼に並べる中身を、今のサイトのデータからその場で組み立てる。
// 作品：data/*.js（window.photographProjects / nogimeProjects / architectureProjects）
// NEWS：classic.html（旧トップ）の .news-list をそのまま読む（NEWSを足すのは classic.html）
// 小さな画像と色：tools/build-top-grid.py が書き出す assets/top-grid/ と data/top-grid-colors.js
window.SITE_READY = (async () => {
  // 外へのリンク。roScope は RO-SCOPE のリポジトリ（空にすると画面に出ない）
  window.SITE_LINKS = { support: 'https://github.com/sponsors/Nogimetogo', roScope: 'https://github.com/Nogimetogo/ro-scope' };
  const W = window, colors = W.topGridColors || {};
  const all = [...(W.photographProjects || []), ...(W.nogimeProjects || []), ...(W.architectureProjects || [])];
  const CATS = [   // 並び順と、それぞれの分け方（MENU の「分け方」で変えられる）
    ['Conceptual Photograph', 'bisect'], ['Architecture', 'grid'], ['Art Photograph', 'grid'], ['Art', 'mitosis'], ['Press', 'strips']];
  const text = (s) => (Array.isArray(s) ? s : [s]).filter(Boolean).join('\n');
  const thumb = (slug, k) => `assets/top-grid/${slug}${k ? '-' + k : ''}.jpg`;
  const work = (p) => {
    const c = colors[p.slug] || [], rest = (p.images || []).filter((x) => x !== p.cover).slice(0, 3);
    const w = {
      title: p.title, year: p.year, slug: p.slug, url: p.url, n: (p.images || []).length,
      img: thumb(p.slug, 0), full: p.cover, summary: text(p.summary).slice(0, 320), body: text(p.summary),
      pics: rest.map((_, i) => thumb(p.slug, i + 1)), caps: p.imageCaptions || null, images: (p.images || []).map((x) => './' + x.replace(/^\.?\//, '')),
      c: c[0] && c[0][0], cf: c[0] && c[0][1], pc: c.slice(1).map((x) => x || ['#888888', .3]),
    };
    if (p.category === 'Conceptual Photograph') w.book = { slug: p.slug, lines: p.coverTitleLines || null, margin: p.contentMargin || null,
      spreads: p.spreads ? p.spreads.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && v.includes('/') ? './' + v.replace(/^\.?\//, '') : v]))) : null };
    return w;
  };
  // Art Photograph は元サイトと同じく、タグボタンで写真を絞り込む検索（search）を閲覧ウィンドウに置く
  const works = CATS.map(([name, way]) => ({ name, way, search: name === 'Art Photograph', children: all.filter((p) => p.category === name).map(work) }));
  // ROTHKOSCOPE は元サイトの色検索をそのまま閲覧ウィンドウに置く
  works.push({ title: 'RO-SCOPE', year: 'Color search', img: 'assets/top-grid/rothkoscope.jpg', rothko: true, summary: '写真を色で探すツール。', c: '#efeeec', cf: .482 });
  // Ride × Wind：サイクルデータに風を重ねて ride 記録を自動で作るツール（ride-wind）。枠には直近の ride の地図と再生、作品ページはその ride の分析ページ
  works.push({ title: 'Ride × Wind', year: 'Cycle data', ride: true, summary: 'サイクルデータを風情報と重ね合わせて、自動で ride 記録を作成するツール。' });

  // REGNOTAXIS：ブラウザで遊べるゲーム。説明は閲覧ウィンドウ、本体は games/regnotaxis/
  works.push({ name: 'REGNOTAXIS', title: 'REGNOTAXIS', year: 'Game', game: './games/regnotaxis/', download: './games/regnotaxis-download/REGNOTAXIS-PC.zip?v=20261231-1901', img: './assets/top-grid/regnotaxis.jpg',
    summary: '真っ白な大地に王を置くと、町が生まれて育つ、箱庭型の国取りシミュレーション。7つの秩序から1つを選び、20のステージの征服をめざします。',
    pics: [['07-planet', '惑星アルテラと20のステージ'], ['08-orbis', 'ORBIS の町'], ['09-lumen', 'LUMEN の町']],
    orders: [['CENTRUM', 'ケントルム', '中央から放射状に大きくなる'], ['ORBIS', 'オルビス', '円を重ねて広がる'], ['LINEA', 'リネア', '川と道と山のふもとに沿って伸びる'], ['GRID', 'グリッド', '同じ間隔で規則正しく広がる'], ['LUMEN', 'ルーメン', '色の点のように散らばって広がる'], ['RHIZOMA', 'リゾーマ', '中心を持たず、つながって広がる'], ['VOID', 'ヴォイド', '空白を囲んで形をつくる']],
    art: [['image-1-kingdom', '王国の全景', 'image-1-kingdom-phone'], ['image-2-village', '村を育てる'], ['image-3-battle', '敵と戦う']]  });

  let news = [];
  try {
    const html = await (await fetch(W.TOP_GRID_NEWS_SRC || './classic.html', { cache: 'no-cache' })).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    news = [...doc.querySelectorAll('.news-list article')].slice(0, 8).map((a) => {
      const l = a.querySelector('a'), t = a.querySelector('time');
      return { title: (l || a).textContent.trim(), year: t ? t.textContent.trim() : '', text: true, url: l ? l.getAttribute('href') : '' };
    });
  } catch (e) { /* 読めないときは NEWS を空にしておく */ }

  const profile = [
    ['ノギメトゴウ / Nogime Togo', '一級建築士\nJ.S.Aワインエキスパート\n建築エンジニア、デザイナー、写真家、図豪、造形と配置のスペシャリスト'],
    ['かく・つくる・おく', '東京都在住。ゼネコン設計部に在籍し、インテリアから都市スケールまで幅広い設計に携わる。建築と写真を通して「かく・つくる・おく」を実践し、図豪――剣豪のようにデザインを極める者――を目指している。'],
    ['名前の由来', '「ノギメトゴウ」は、禾目（ノギメ）と兎毫（トゴウ）に由来する。名付けられず、主題にもならない無名の存在に美を見いだし、それらを新たな関係へ配置することで、対象の意味や価値が反転する瞬間を探究している。'],
    ['NOGI（禾）とは？', '禾（ノギ）は、宋代の天目茶碗が日本へ伝わった際、その釉薬模様が稲穂の芒のように見えたことから名付けられた呼び名である。華やかさではなく、植物の細く名もなき線に美を見いだす、日本的な美意識を象徴している。'],
    ['TOGO（兎毫）とは？', '兎毫（トゴウ）は、中国・宋代に生まれた呼び名である。天目茶碗に現れた釉薬模様を、兎の毛並みのような豪奢で艶やかな姿に見立てて名付けられた。力強く豊かな表情を見いだす、大陸的な美意識を象徴している。'],
    ['二つの眼差し', '「ノギメトゴウ」は、一つの模様に対する二つの美意識を重ね合わせた名前である。無名なものへの眼差しと、豊かな表情への眼差し。その往復から、新たな価値を見いだすことを制作の原点としている。'],
  ].map(([title, summary]) => ({ title, summary, text: true }));

  W.SITE = { name: '入口', children: [
    { name: 'WORKS', jp: '作品', way: 'grid', children: works },
    { name: 'NEWS', jp: 'お知らせ', way: 'strips', children: news.length ? news : [{ title: 'NEWS', text: true }] },
    { name: 'PROFILE', jp: 'ノギメトゴウについて', way: 'mitosis', children: profile },
    { name: 'CONTACT', jp: 'お問い合わせ', leafEntrance: true, title: 'CONTACT', summary: 'お仕事のご相談、作品についてのお問い合わせはフォームからどうぞ。', url: './contact.html' },
  ] };
})();
