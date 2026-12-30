// sitemap.xml を書き出す：node tools/build-sitemap.js（作品を足したり減らしたりしたら実行する）
// 載せるのは トップ、CONTACT、ゲーム、data/*.js にある全作品ページ。noindex や転送用のページは載せない
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), site = 'https://nogimetogo.com/';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ctx = { window: {} };
for (const [, src] of html.matchAll(/<script src="\.\/(data\/(?:photograph|architecture)?-?project[^"?]*\.js)/g)) vm.runInNewContext(fs.readFileSync(path.join(root, src), 'utf8'), ctx);
const { photographProjects = [], nogimeProjects = [], architectureProjects = [] } = ctx.window;
if (!photographProjects.length || !nogimeProjects.length || !architectureProjects.length) throw new Error('作品データを読めませんでした');
const works = [...photographProjects, ...architectureProjects, ...nogimeProjects].map((p) => p.url).filter(Boolean);
const urls = [...new Set(['', 'contact.html', 'games/regnotaxis/', ...works].map((u) => new URL(u, site).href))];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`${urls.length} URL`);
