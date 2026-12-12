// Nogimetogo Naming Dictionary — 命名語彙（日英）
// テンプレートは [key] でここの語を呼ぶ。語を差し替えれば全テンプレートに反映される。
// ここに載っているだけの語は使われない。使われるのは、適用条件つきのテンプレート（naming-templates.js）が呼んだ語だけ。
// 将来は写真作品の命名にも使える共通辞書として拡張する。
(function (root) {
  'use strict';
  const NS = (root.NogimeNaming = root.NogimeNaming || {});
  NS.dictionary = {
    name: 'Nogimetogo Naming Dictionary',
    words: {
      // 空間
      margin:     { word: '余白', en: 'Margin', category: 'space' },
      interval:   { word: '間', en: 'Interval', category: 'space' },
      valley:     { word: '谷間', en: 'Valley', category: 'space' },
      border:     { word: '境', en: 'Border', category: 'space' },
      // 位置（T08 の派生）
      above:      { word: '上', en: 'above', category: 'position' },
      below:      { word: '下', en: 'below', category: 'position' },
      beside:     { word: '隣', en: 'beside', category: 'position' },
      inside:     { word: '中', en: 'within', category: 'position' },
      // 時間
      afterimage: { word: '残像', en: 'Afterimage', category: 'time' },
      echo:       { word: '余韻', en: 'Echo', category: 'time' },
      remnant:    { word: '名残', en: 'Remnant', category: 'time' },
      // 光
      twilight:   { word: '薄明', en: 'Twilight', category: 'light' },
      // 形態
      fold:       { word: '襞', en: 'Folds', category: 'form' },
      layer:      { word: '層', en: 'Layers', category: 'form' },
      // 知覚
      portrait:   { word: '肖像', en: 'Portrait', category: 'perception' },
      // 大気
      night:      { word: '夜', en: 'Night', category: 'atmosphere' },
      haze:       { word: '霞む', en: 'Hazy', category: 'atmosphere' },
      // 行為（Draw / Build / Place）
      draw:       { word: '引く', en: 'Drawn', category: 'action' },
      place:      { word: '置く', en: 'Placed', category: 'action' },
      wear:       { word: '纏う', en: 'Wearing', category: 'action' },
      float:      { word: '浮かぶ', en: 'Floating', category: 'action' },
      bleed:      { word: '滲む', en: 'Bleeding', category: 'action' },
      kindle:     { word: '灯る', en: 'Kindled', category: 'action' }
    },
    // 120色の英語名（和名の意味を英語にしたもの。意味が訳しにくい色は和名のローマ字を残す）
    colorsEn: {
      '葡萄茶': 'Grape Brown', '蘇芳': 'Sappanwood', '弁柄色': 'Bengara Red', '濃紅': 'Deep Crimson', '茜色': 'Madder Red',
      '緋色': 'Scarlet', '今様色': 'Imayo Rose', '珊瑚色': 'Coral', '茶褐色': 'Dark Umber', '赤褐色': 'Russet',
      '柿渋色': 'Persimmon Tannin', '鳶色': 'Kite Brown', '胡桃色': 'Walnut', '樺色': 'Birch Orange', '洗柿': 'Washed Persimmon',
      '亜麻色': 'Flax', '栗皮茶': 'Chestnut Brown', '焦茶': 'Burnt Brown', '狐色': 'Fox Brown', '利休色': 'Rikyu Brown',
      '黄丹': 'Cinnabar Orange', '薄墨色': 'Pale Ink', '小麦色': 'Wheat', '丁子色': 'Clove', '鶯茶': 'Warbler Brown',
      '鶯色': 'Warbler Green', '朽葉色': 'Fallen Leaf', '黄土色': 'Yellow Ochre', '抹茶色': 'Matcha', '鬱金色': 'Turmeric',
      '刈安色': 'Miscanthus Yellow', '象牙色': 'Ivory', '国防色': 'Khaki Drab', '海松色': 'Seaweed Green', '老竹色': 'Old Bamboo',
      '青丹': 'Green Earth', '若苗色': 'Young Seedling', '若草色': 'Young Grass', '枯草色': 'Withered Grass', '砂色': 'Sand',
      '草色': 'Grass Green', '利休鼠': 'Rikyu Gray', '苔色': 'Moss', '松葉色': 'Pine Needle', '萌黄': 'Sprout Green',
      '深川鼠': 'Fukagawa Gray', '柳色': 'Willow', '柳染': 'Willow Dye', '千歳茶': 'Evergreen Brown', '天鵞絨': 'Velvet',
      '憲法色': 'Kenpo Black', '千歳緑': 'Evergreen', '木賊色': 'Horsetail', '鶸萌黄': 'Siskin Green', '薄緑': 'Pale Green',
      '緑青色': 'Verdigris', '鉄色': 'Iron', '虫襖': 'Beetle Green', '錆浅葱': 'Rusted Asagi', '千草色': 'Chigusa Blue',
      '新橋色': 'Shinbashi Blue', '勿忘草色': 'Forget-me-not', '秘色色': 'Hisoku Celadon', '水色': 'Water Blue', '青褐': 'Dark Indigo',
      '鉄御納戸': 'Iron Onando', '紺鼠': 'Navy Gray', '熨斗目花色': 'Noshime Blue', '薄縹': 'Pale Hanada', '藍鼠': 'Indigo Gray',
      '舛花色': 'Masuhana Blue', '青藤色': 'Blue Wisteria', '褐返': 'Kachigaeshi Indigo', '青藍': 'Blue Indigo', '瑠璃紺': 'Lapis Navy',
      '薄花桜': 'Pale Hanazakura', '瑠璃色': 'Lapis Lazuli', '青': 'Blue', '灰青': 'Ash Blue', '乳白色': 'Milk White',
      '紺青': 'Prussian Blue', '鉄紺': 'Iron Navy', '本紫': 'True Purple', '紅桔梗': 'Crimson Bellflower', '紫鳶': 'Purple Kite',
      '花色': 'Flower Blue', '紫苑色': 'Aster', '藤色': 'Wisteria', '似せ紫': 'False Purple', '暗紅色': 'Dark Crimson',
      '煤竹色': 'Soot Bamboo', '中紅': 'Mid Crimson', '浅蘇芳': 'Pale Sappanwood', '鳩羽鼠': 'Dove Gray', '薄葡萄': 'Pale Grape',
      '撫子色': 'Dianthus', '漆黒': 'Lacquer Black', '濡羽色': 'Raven Wing', '呂色': 'Roiro Black', '黒': 'Black',
      '黒鳶': 'Black Kite', '檳榔子染': 'Betel Black', '消炭色': 'Charcoal', '藍墨茶': 'Indigo Ink', '黒橡': 'Black Acorn',
      '濃色': 'Deep Shade', '墨': 'Sumi Ink', '御召御納戸': 'Omeshi Gray', '鈍色': 'Dull Gray', '鉛色': 'Lead',
      '灰色': 'Ash Gray', '鼠色': 'Mouse Gray', '素鼠': 'Plain Gray', '錫色': 'Tin', '銀鼠': 'Silver Gray',
      '白鼠': 'Pale Gray', '白練': 'Glossed Silk', '桜色': 'Cherry Blossom', '生成り色': 'Unbleached', '白': 'White'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
