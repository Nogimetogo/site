// Nogimetogo Naming Dictionary — ROTHKOSCOPE 自動命名の設定（閾値・出現確率・バージョン）
// 数値はここだけで調整する。命名ルールを変えたら version を上げる（同じ色面でも名前が変わるため）。
(function (root) {
  'use strict';
  const NS = (root.NogimeNaming = root.NogimeNaming || {});
  NS.config = {
    version: 'v1',
    maxBodyLength: 20,        // 作品名本体の最大文字数（番号は含めない）
    maxColorsInName: 3,
    numberDigits: 10,         // 作品番号：使った色の組（120色から1〜6色、順不同）の通し番号。全3,851,826,154通りを10桁で表す
    minNamedShare: 0.02,      // これ未満の可視面積の色は名前に使わない

    complexity: { simple: 1 / 3, balanced: 2 / 3 },
    // 抽象度ごとの出現確率（Simple / Balanced / Complex）。候補が無い分類の確率は残りに再配分する
    levelWeights: {
      simple:   { color: 0.60, relation: 0.20, phenomenon: 0.10, atmosphere: 0.10 },
      balanced: { color: 0.40, relation: 0.30, phenomenon: 0.20, atmosphere: 0.10 },
      complex:  { color: 0.20, relation: 0.25, phenomenon: 0.45, atmosphere: 0.10 }
    },

    // 構図・現象の判定値
    thinRatio: 4,             // 長辺/短辺 がこれ以上で「細長い」
    smallShare: 0.15,         // 小色面
    tinyShare: 0.08,          // 微光・名残
    strongBleed: 0.65,
    strongIrregularity: 0.65,
    softBleed: 0.45,          // これ以上は「浮かぶ」、未満は「置く」
    hardEdgeBleed: 0.35,      // 境：これ未満を明確な境界とみなす
    dominance: 0.75,          // 主色の支配
    marginShare: 0.60,        // 余白：地色の可視面積
    balanceGap: 0.10,         // 二色の拮抗（面積差）
    gapMin: 0.02,             // 間：色面どうしの隙間（画面高さ比）
    nestMargin: 0.06,         // 纏う・中：地色が四辺に残る幅
    sameHue: 20,              // 色相差（度）これ以内を同系色
    lowChroma: 12,            // これ未満は色相判定しない
    boundaryDeltaE: 25,       // 境：色差

    // 光・大気の判定値（L*）
    deepNightL: 12,
    nightL: 25,
    twilightL: [25, 45],
    morningL: 70,
    hazeL: 55,
    lightGap: 40,             // 光：主色と副色の明度差
    lowChromaAvg: 18          // 低彩度（面積加重平均クロマ）
  };
})(typeof window !== 'undefined' ? window : globalThis);
