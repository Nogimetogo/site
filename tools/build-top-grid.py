# トップの方眼（top-grid）で使う小さな画像と色を、今の作品データから書き出す。
# 作品を追加・差し替えたら、サイトのフォルダで  python tools/build-top-grid.py  を実行する。
# 必要なもの：Python 3 と Pillow（pip install pillow）、Node.js（data/*.js を読むため）
#
# 書き出すもの
#   assets/top-grid/<slug>.jpg      表紙（長辺 800px）
#   assets/top-grid/<slug>-1..3.jpg 作品の中の最初の3枚（表紙以外）
#   data/top-grid-colors.js         表紙と3枚のおもな色（「色の境界」の分け方で使う）
import json, os, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'top-grid')
DATA = ['data/photograph-projects.js', 'data/photograph-projects-2-11.js', 'data/photograph-projects-7.js',
        'data/photograph-project-merges.js', 'data/photograph-projects-6.js', 'data/photograph-projects-9.js',
        'data/architecture-projects.js', 'data/projects.js']
JS = """
global.window = {}; const fs = require('fs');
for (const f of %s) eval(fs.readFileSync(f, 'utf8'));
const all = [...(window.photographProjects||[]), ...(window.nogimeProjects||[]), ...(window.architectureProjects||[])];
console.log(JSON.stringify(all.map(p => ({ slug: p.slug, cover: p.cover, images: p.images || [] }))));
""" % json.dumps(DATA)

def main():
    force = '--force' in sys.argv
    items = json.loads(subprocess.run(['node', '-e', JS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    os.makedirs(OUT, exist_ok=True)
    colors, made = {}, 0
    for p in items:
        srcs = [p['cover']] + [x for x in p['images'] if x != p['cover']][:3]
        row = []
        for k, src in enumerate(srcs):
            dst = os.path.join(OUT, p['slug'] + ('' if k == 0 else '-%d' % k) + '.jpg')
            path = os.path.join(ROOT, src.lstrip('./'))
            if not os.path.exists(path):
                print('  見つからない:', src); row.append(None); continue
            im = Image.open(path).convert('RGB')
            if force or not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(path):
                t = im.copy(); t.thumbnail((800, 800)); t.save(dst, 'JPEG', quality=80, optimize=True, progressive=True); made += 1
            row.append(main_color(im))
        colors[p['slug']] = row
    with open(os.path.join(ROOT, 'data', 'top-grid-colors.js'), 'w', encoding='utf-8') as f:
        f.write('// tools/build-top-grid.py が書き出す。手で直さない\nwindow.topGridColors = ' + json.dumps(colors, ensure_ascii=False) + ';\n')
    print('作品 %d 点、画像 %d 枚を書き出しました' % (len(items), made))

def main_color(im):
    # いちばん広い色（32段階に丸める）とその割合
    s = im.copy(); s.thumbnail((96, 96))
    q = s.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    pal, counts = q.getpalette(), sorted(q.getcolors(), reverse=True)
    n, i = counts[0]
    r, g, b = pal[i * 3:i * 3 + 3]
    return ['#%02x%02x%02x' % (r, g, b), round(n / (s.width * s.height), 3)]

if __name__ == '__main__':
    main()
