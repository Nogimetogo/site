// マップの見た目。規則には触らず、ui.js から呼ばれて絵だけを描く。
// 層の順番: 地面 → 川と海 → 畑 → 国境 → 道 → 橋 → 木と岩と柵と城壁(ここまで区画ごとにためておく) → 村と部隊(毎回描く)
// 新しい見た目を足すとき: look/ に部品の絵(名前.webp と 名前-tint.webp)と表(名前.json の中身を SHEETS へ)を置き、THEMES に色の設定を足す。
var Look = (() => {
  const THEMES = {
    arcade: { name: 'アーケード', note: 'これまでの明るい絵' },
    evening: {
      name: '夕方の模型', note: '暗い建築模型に、低い夕日が差す', sheet: 'evening', town: true,
      // 地面の色。順番は terrain.js の NAMES と同じ: 平地、丘、森、山、急斜面、沼、浅瀬、川、海
      ground: [[97, 92, 68], [105, 95, 72], [60, 63, 46], [122, 111, 98], [92, 85, 78], [68, 74, 61], [100, 96, 82], [84, 81, 66], [20, 29, 39]],
      sun: [1.02, .80, .56], sky: [.30, .325, .40], relief: .30, shadow: .62,
      river: [['#4b402e', 3.4], ['#1b2833', 0]], glint: 'rgba(226,188,138,.20)', verge: 'rgba(120,108,70,.30)', grain: .75,
      dirt: ['rgba(48,36,24,.55)', '#a58c68'], stone: ['#39332b', '#978b77', '#6d6455'],
      border: .78, fog: [27, 30, 38], fogVary: 16, glow: [255, 158, 74], glowPower: .34,
    },
    ink: {
      name: 'インク地図', note: '線と塗りで描いた、昔の地図', sheet: 'ink', town: true,
      ground: [[164, 158, 104], [176, 160, 112], [116, 128, 72], [170, 153, 118], [146, 130, 98], [118, 134, 92], [140, 160, 142], [150, 148, 96], [78, 132, 150]],
      sun: [.70, .66, .56], sky: [.50, .51, .52], relief: .34, shadow: .42, steps: 5,
      river: [['#2a251f', 1.5], ['#5f9aaf', 0]], glint: 'rgba(226,240,236,.42)', verge: 'rgba(196,178,116,.45)', grain: .34,
      trail: '#77603f', dirt: ['#3a3026', '#d6bd8b'], stone: ['#2e2923', '#c9bda2', '#8a7d66'],
      border: .9, fog: [176, 160, 126], fogVary: 26, glow: [255, 190, 110], glowPower: 0,
    },
    morning: {
      name: '朝の白い街', note: '淡い建物に、やわらかい朝の光', sheet: 'morning', town: true,
      ground: [[166, 156, 116], [176, 164, 130], [132, 134, 92], [184, 172, 152], [164, 152, 134], [132, 138, 112], [150, 152, 134], [160, 150, 118], [84, 100, 102]],
      sun: [.80, .73, .61], sky: [.43, .455, .50], relief: .22, shadow: .46,
      river: [['#a4967a', 3.2], ['#66797b', 0]], glint: 'rgba(255,240,214,.30)', verge: 'rgba(176,164,122,.35)', grain: .60,
      dirt: ['rgba(96,80,58,.45)', '#d8c8a8'], stone: ['#8b7f6d', '#d2c8b6', '#a99e8b'],
      border: .8, fog: [170, 166, 158], fogVary: 26, glow: [255, 214, 160], glowPower: 0,
    },
    plan: {
      name: '緑の図面', note: '薄い緑の紙に、線と硬い影', sheet: 'plan', town: true,
      ground: [[212, 229, 201], [205, 223, 194], [192, 213, 182], [226, 234, 218], [214, 224, 206], [188, 208, 190], [204, 218, 214], [208, 225, 200], [206, 212, 228]],
      sun: [.52, .50, .49], sky: [.60, .615, .625], relief: .30, shadow: .80, steps: 3, hard: true,
      river: [['#3a3f45', 1.2], ['#cdd3e4', 0]], glint: 'rgba(66,72,92,.40)', verge: 'rgba(236,243,228,.75)', grain: .10,
      trail: '#6d7a72', dirt: ['#4a5054', '#f1f4e9'], stone: ['#3c4146', '#dfe3dc', '#7f868a'],
      border: 1, fog: [148, 164, 150], fogVary: 20, glow: [255, 255, 255], glowPower: 0,
    },
    sand: {
      name: '砂の王国', note: '砂岩と丸屋根の町に、砂漠の夕日', sheet: 'sand', town: true, mini: [[222, 192, 142], [206, 172, 124], [128, 128, 74], [178, 138, 104], [128, 98, 76], [122, 128, 84], [196, 180, 140], [70, 128, 140], [44, 92, 106]],
      ground: [[156, 134, 102], [148, 124, 94], [124, 112, 78], [142, 116, 92], [120, 96, 76], [98, 100, 70], [140, 126, 98], [114, 104, 74], [20, 40, 47]], lone: true,
      sun: [.98, .79, .57], sky: [.31, .335, .40], relief: .30, shadow: .60,
      river: [['#5c5a34', 4.2], ['#1c3a40', 0]], glint: 'rgba(240,206,150,.22)', verge: 'rgba(150,116,70,.35)', grain: .70,
      dirt: ['rgba(70,46,26,.50)', '#c9a26c'], stone: ['#4c3a27', '#b89a70', '#8a6d4a'],
      border: .82, fog: [44, 35, 27], fogVary: 18, glow: [255, 160, 76], glowPower: .30,
    },
    north: {
      name: '北方の森', note: '雪の積もる丸太の町と、モミの森', sheet: 'north', town: true, mini: [[232, 236, 244], [212, 218, 230], [84, 106, 96], [162, 166, 178], [112, 116, 130], [158, 176, 182], [200, 212, 224], [84, 124, 160], [52, 86, 118]],
      ground: [[180, 184, 193], [172, 176, 187], [134, 141, 146], [160, 162, 171], [126, 128, 138], [130, 141, 146], [160, 172, 184], [150, 160, 172], [22, 35, 50]],
      sun: [.98, .78, .58], sky: [.33, .375, .47], relief: .30, shadow: .58,
      river: [['#a3afbd', 3.0], ['#24384a', 0]], glint: 'rgba(214,226,240,.26)', verge: 'rgba(150,146,140,.35)', grain: .55,
      dirt: ['rgba(60,50,44,.50)', '#8d7a68'], stone: ['#3b3a3c', '#97938f', '#6a6765'],
      border: .84, fog: [38, 43, 54], fogVary: 18, glow: [255, 160, 78], glowPower: .40,
    },
  };
  const SHEETS = /*SHEETS*/{"parts":{"W":32,"H":26,"slots":{"v1a":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":29.14,"y":13.04},"v1b":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":0,"y":16.04},"v1c":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":2.0,"y":16.04},"v2a":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":4.0,"y":16.04},"v2b":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":6.0,"y":16.04},"v3a":{"w":3.28,"h":2.72,"ax":1.15,"ay":1.52,"x":13.78,"y":13.04},"v3b":{"w":3.28,"h":2.72,"ax":1.15,"ay":1.52,"x":17.06,"y":13.04},"v4a":{"w":3.44,"h":2.86,"ax":1.15,"ay":1.66,"x":6.9,"y":13.04},"v4b":{"w":3.44,"h":2.86,"ax":1.15,"ay":1.66,"x":10.34,"y":13.04},"v5a":{"w":3.6,"h":3.0,"ax":1.15,"ay":1.8,"x":27.76,"y":9.48},"v5b":{"w":3.6,"h":3.0,"ax":1.15,"ay":1.8,"x":0,"y":13.04},"v6a":{"w":3.76,"h":3.14,"ax":1.15,"ay":1.94,"x":20.24,"y":9.48},"v6b":{"w":3.76,"h":3.14,"ax":1.15,"ay":1.94,"x":24.0,"y":9.48},"v7a":{"w":3.92,"h":3.28,"ax":1.15,"ay":2.08,"x":12.4,"y":9.48},"v7b":{"w":3.92,"h":3.28,"ax":1.15,"ay":2.08,"x":16.32,"y":9.48},"v8a":{"w":4.08,"h":3.42,"ax":1.15,"ay":2.22,"x":4.24,"y":9.48},"v8b":{"w":4.08,"h":3.42,"ax":1.15,"ay":2.22,"x":8.32,"y":9.48},"v9a":{"w":4.24,"h":3.56,"ax":1.15,"ay":2.36,"x":26.4,"y":5.5},"v9b":{"w":4.24,"h":3.56,"ax":1.15,"ay":2.36,"x":0,"y":9.48},"v10a":{"w":4.4,"h":3.7,"ax":1.15,"ay":2.5,"x":17.6,"y":5.5},"v10b":{"w":4.4,"h":3.7,"ax":1.15,"ay":2.5,"x":22.0,"y":5.5},"v11a":{"w":4.4,"h":3.84,"ax":1.15,"ay":2.64,"x":8.8,"y":5.5},"v11b":{"w":4.4,"h":3.84,"ax":1.15,"ay":2.64,"x":13.2,"y":5.5},"v12a":{"w":4.4,"h":3.98,"ax":1.15,"ay":2.78,"x":0,"y":5.5},"v12b":{"w":4.4,"h":3.98,"ax":1.15,"ay":2.78,"x":4.4,"y":5.5},"k0":{"w":6.2,"h":5.5,"ax":1.75,"ay":3.85,"x":0,"y":0},"q0":{"w":4.0,"h":4.0,"ax":1.2,"ay":2.8,"x":18.6,"y":0},"k1":{"w":6.2,"h":5.5,"ax":1.75,"ay":3.85,"x":6.2,"y":0},"q1":{"w":4.0,"h":4.0,"ax":1.2,"ay":2.8,"x":22.6,"y":0},"k2":{"w":6.2,"h":5.5,"ax":1.75,"ay":3.85,"x":12.4,"y":0},"q2":{"w":4.0,"h":4.0,"ax":1.2,"ay":2.8,"x":26.6,"y":0},"barrack":{"w":3.3,"h":2.9,"ax":1.15,"ay":1.75,"x":3.6,"y":13.04},"f1":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":16.5,"y":19.84},"f2":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":18.1,"y":19.84},"f3":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":19.7,"y":19.84},"f4":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":21.3,"y":19.84},"f5":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":22.9,"y":19.84},"f6":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":24.5,"y":19.84},"f7":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":26.1,"y":19.84},"f8":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":27.7,"y":19.84},"f9":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":29.3,"y":19.84},"f10":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":0,"y":21.34},"f11":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":1.6,"y":21.34},"f12":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":3.2,"y":21.34},"f13":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":4.8,"y":21.34},"f14":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":6.4,"y":21.34},"f15":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":8.0,"y":21.34},"s1":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":9.6,"y":21.34},"s2":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":11.2,"y":21.34},"s3":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":12.8,"y":21.34},"s4":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":14.4,"y":21.34},"s5":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":16.0,"y":21.34},"s6":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":17.6,"y":21.34},"s7":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":19.2,"y":21.34},"s8":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":20.8,"y":21.34},"s9":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":22.4,"y":21.34},"s10":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":24.0,"y":21.34},"s11":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":25.6,"y":21.34},"s12":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":27.2,"y":21.34},"s13":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":28.8,"y":21.34},"s14":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":0,"y":22.79},"s15":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":1.6,"y":22.79},"c1":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":3.2,"y":22.79},"c2":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":4.8,"y":22.79},"c3":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":6.4,"y":22.79},"c4":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":8.0,"y":22.79},"c5":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":9.6,"y":22.79},"c6":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":11.2,"y":22.79},"c7":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":12.8,"y":22.79},"c8":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":14.4,"y":22.79},"c9":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":16.0,"y":22.79},"c10":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":17.6,"y":22.79},"c11":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":19.2,"y":22.79},"c12":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":20.8,"y":22.79},"c13":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":22.4,"y":22.79},"c14":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":24.0,"y":22.79},"c15":{"w":1.6,"h":1.45,"ax":0.55,"ay":0.9,"x":25.6,"y":22.79},"tw":{"w":1.5,"h":1.7,"ax":0.5,"ay":1.25,"x":4.0,"y":18.04},"tc":{"w":1.9,"h":2.0,"ax":0.5,"ay":1.5,"x":8.0,"y":16.04},"tp":{"w":1.5,"h":1.5,"ax":0.5,"ay":1.05,"x":18.8,"y":18.04},"gw0":{"w":1.6,"h":1.5,"ax":0.6,"ay":0.95,"x":20.3,"y":18.04},"gs0":{"w":1.6,"h":1.6,"ax":0.6,"ay":1.05,"x":7.4,"y":18.04},"gw1":{"w":1.6,"h":1.5,"ax":0.6,"ay":0.95,"x":21.9,"y":18.04},"gs1":{"w":1.6,"h":1.6,"ax":0.6,"ay":1.05,"x":9.0,"y":18.04},"rubble":{"w":1.3,"h":1.2,"ax":0.55,"ay":0.65,"x":11.8,"y":24.24},"br0":{"w":2.2,"h":2.1,"ax":1.0,"ay":1.1,"x":20.34,"y":13.04},"br1":{"w":2.2,"h":2.1,"ax":1.0,"ay":1.1,"x":22.54,"y":13.04},"br2":{"w":2.2,"h":2.1,"ax":1.0,"ay":1.1,"x":24.74,"y":13.04},"br3":{"w":2.2,"h":2.1,"ax":1.0,"ay":1.1,"x":26.94,"y":13.04},"wood0":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":23.7,"y":16.04},"wood1":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":25.7,"y":16.04},"wood2":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":27.7,"y":16.04},"wood3":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":29.7,"y":16.04},"wood4":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":0,"y":18.04},"wood5":{"w":2.0,"h":1.8,"ax":0.8,"ay":1.2,"x":2.0,"y":18.04},"tree0":{"w":1.1,"h":1.1,"ax":0.4,"ay":0.8,"x":17.3,"y":24.24},"tree1":{"w":1.1,"h":1.1,"ax":0.4,"ay":0.8,"x":18.4,"y":24.24},"tree2":{"w":1.1,"h":1.1,"ax":0.4,"ay":0.8,"x":19.5,"y":24.24},"tree3":{"w":1.1,"h":1.1,"ax":0.4,"ay":0.8,"x":20.6,"y":24.24},"cliff0":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":9.9,"y":16.04},"cliff1":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":12.2,"y":16.04},"cliff2":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":14.5,"y":16.04},"cliff3":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":16.8,"y":16.04},"cliff4":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":19.1,"y":16.04},"cliff5":{"w":2.3,"h":2.0,"ax":0.85,"ay":1.35,"x":21.4,"y":16.04},"crag0":{"w":1.7,"h":1.4,"ax":0.65,"ay":0.9,"x":27.2,"y":22.79},"crag1":{"w":1.7,"h":1.4,"ax":0.65,"ay":0.9,"x":28.9,"y":22.79},"crag2":{"w":1.7,"h":1.4,"ax":0.65,"ay":0.9,"x":0,"y":24.24},"crag3":{"w":1.7,"h":1.4,"ax":0.65,"ay":0.9,"x":1.7,"y":24.24},"stone0":{"w":0.9,"h":0.7,"ax":0.4,"ay":0.42,"x":22.9,"y":24.24},"stone1":{"w":0.9,"h":0.7,"ax":0.4,"ay":0.42,"x":23.8,"y":24.24},"stone2":{"w":0.9,"h":0.7,"ax":0.4,"ay":0.42,"x":24.7,"y":24.24},"reed0":{"w":1.4,"h":1.2,"ax":0.6,"ay":0.75,"x":13.1,"y":24.24},"reed1":{"w":1.4,"h":1.2,"ax":0.6,"ay":0.75,"x":14.5,"y":24.24},"reed2":{"w":1.4,"h":1.2,"ax":0.6,"ay":0.75,"x":15.9,"y":24.24},"hay":{"w":1.2,"h":1.1,"ax":0.5,"ay":0.7,"x":21.7,"y":24.24},"crop00":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":23.5,"y":18.04},"crop01":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":25.0,"y":18.04},"crop10":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":26.5,"y":18.04},"crop11":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":28.0,"y":18.04},"crop20":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":29.5,"y":18.04},"crop21":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":0,"y":19.84},"crop30":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":1.5,"y":19.84},"crop31":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":3.0,"y":19.84},"crop40":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":4.5,"y":19.84},"crop41":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":6.0,"y":19.84},"crop50":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":7.5,"y":19.84},"crop51":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":9.0,"y":19.84},"crop60":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":10.5,"y":19.84},"crop61":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":12.0,"y":19.84},"crop70":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":13.5,"y":19.84},"crop71":{"w":1.5,"h":1.5,"ax":0.75,"ay":0.75,"x":15.0,"y":19.84},"manR":{"w":1.9,"h":1.6,"ax":0.55,"ay":1.2,"x":10.6,"y":18.04},"folkR":{"w":1.8,"h":1.4,"ax":0.7,"ay":1.0,"x":3.4,"y":24.24},"cartR":{"w":2.4,"h":1.4,"ax":1.1,"ay":1.0,"x":5.2,"y":24.24},"riderR":{"w":2.2,"h":1.6,"ax":0.8,"ay":1.15,"x":12.5,"y":18.04},"manL":{"w":1.9,"h":1.6,"ax":0.55,"ay":1.2,"x":14.7,"y":18.04},"folkL":{"w":1.8,"h":1.4,"ax":0.7,"ay":1.0,"x":7.6,"y":24.24},"cartL":{"w":2.4,"h":1.4,"ax":1.1,"ay":1.0,"x":9.4,"y":24.24},"riderL":{"w":2.2,"h":1.6,"ax":0.8,"ay":1.15,"x":16.6,"y":18.04},"banner":{"w":1.9,"h":1.7,"ax":0.4,"ay":1.4,"x":5.5,"y":18.04}}},"towns":{"W":48,"H":33,"slots":{"t0a":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":6.44,"y":27.38},"t0b":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":8.44,"y":27.38},"t0c":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":10.44,"y":27.38},"t0d":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":12.44,"y":27.38},"t0e":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":14.44,"y":27.38},"t1a":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":16.44,"y":27.38},"t1b":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":18.44,"y":27.38},"t1c":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":20.44,"y":27.38},"t1d":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":22.44,"y":27.38},"t1e":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":24.44,"y":27.38},"t1f":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":26.44,"y":27.38},"t1g":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":28.44,"y":27.38},"t1h":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":30.44,"y":27.38},"t1i":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":32.44,"y":27.38},"t1j":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":34.44,"y":27.38},"t2a":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":36.44,"y":27.38},"t2b":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":38.44,"y":27.38},"t2c":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":40.44,"y":27.38},"t2d":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":42.44,"y":27.38},"t2e":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":44.44,"y":27.38},"t2f":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":0,"y":30.1},"t2g":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":2.0,"y":30.1},"t2h":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":4.0,"y":30.1},"t2i":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":6.0,"y":30.1},"t2j":{"w":2.0,"h":2.0,"ax":0.75,"ay":1.25,"x":8.0,"y":30.1},"t3a":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":20.16,"y":24.52},"t3b":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":23.38,"y":24.52},"t3c":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":26.6,"y":24.52},"t3d":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":29.82,"y":24.52},"t3e":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":33.04,"y":24.52},"t3f":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":36.26,"y":24.52},"t3g":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":39.48,"y":24.52},"t3h":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":42.7,"y":24.52},"t3i":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":0,"y":27.38},"t3j":{"w":3.22,"h":2.72,"ax":1.15,"ay":1.52,"x":3.22,"y":27.38},"t4a":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":34.2,"y":20.97},"t4b":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":37.56,"y":20.97},"t4c":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":40.92,"y":20.97},"t4d":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":44.28,"y":20.97},"t4e":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":0,"y":24.52},"t4f":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":3.36,"y":24.52},"t4g":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":6.72,"y":24.52},"t4h":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":10.08,"y":24.52},"t4i":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":13.44,"y":24.52},"t4j":{"w":3.36,"h":2.86,"ax":1.15,"ay":1.66,"x":16.8,"y":24.52},"t5a":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":0,"y":20.97},"t5b":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":3.42,"y":20.97},"t5c":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":6.84,"y":20.97},"t5d":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":10.26,"y":20.97},"t5e":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":13.68,"y":20.97},"t5f":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":17.1,"y":20.97},"t5g":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":20.52,"y":20.97},"t5h":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":23.94,"y":20.97},"t5i":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":27.36,"y":20.97},"t5j":{"w":3.42,"h":3.55,"ax":1.3,"ay":2.2,"x":30.78,"y":20.97},"t6a":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":13.68,"y":17.14},"t6b":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":17.1,"y":17.14},"t6c":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":20.52,"y":17.14},"t6d":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":23.94,"y":17.14},"t6e":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":27.36,"y":17.14},"t6f":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":30.78,"y":17.14},"t6g":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":34.2,"y":17.14},"t6h":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":37.62,"y":17.14},"t6i":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":41.04,"y":17.14},"t6j":{"w":3.42,"h":3.69,"ax":1.3,"ay":2.34,"x":44.46,"y":17.14},"t7a":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":27.36,"y":13.17},"t7b":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":30.78,"y":13.17},"t7c":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":34.2,"y":13.17},"t7d":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":37.62,"y":13.17},"t7e":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":41.04,"y":13.17},"t7f":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":44.46,"y":13.17},"t7g":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":0,"y":17.14},"t7h":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":3.42,"y":17.14},"t7i":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":6.84,"y":17.14},"t7j":{"w":3.42,"h":3.83,"ax":1.3,"ay":2.48,"x":10.26,"y":17.14},"t8a":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":41.04,"y":8.92},"t8b":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":44.46,"y":8.92},"t8c":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":0,"y":13.17},"t8d":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":3.42,"y":13.17},"t8e":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":6.84,"y":13.17},"t8f":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":10.26,"y":13.17},"t8g":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":13.68,"y":13.17},"t8h":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":17.1,"y":13.17},"t8i":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":20.52,"y":13.17},"t8j":{"w":3.42,"h":3.97,"ax":1.3,"ay":2.62,"x":23.94,"y":13.17},"t9a":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":6.84,"y":8.92},"t9b":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":10.26,"y":8.92},"t9c":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":13.68,"y":8.92},"t9d":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":17.1,"y":8.92},"t9e":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":20.52,"y":8.92},"t9f":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":23.94,"y":8.92},"t9g":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":27.36,"y":8.92},"t9h":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":30.78,"y":8.92},"t9i":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":34.2,"y":8.92},"t9j":{"w":3.42,"h":4.11,"ax":1.3,"ay":2.76,"x":37.62,"y":8.92},"t10a":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":20.52,"y":4.53},"t10b":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":23.94,"y":4.53},"t10c":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":27.36,"y":4.53},"t10d":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":30.78,"y":4.53},"t10e":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":34.2,"y":4.53},"t10f":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":37.62,"y":4.53},"t10g":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":41.04,"y":4.53},"t10h":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":44.46,"y":4.53},"t10i":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":0,"y":8.92},"t10j":{"w":3.42,"h":4.25,"ax":1.3,"ay":2.9,"x":3.42,"y":8.92},"t11a":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":34.2,"y":0},"t11b":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":37.62,"y":0},"t11c":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":41.04,"y":0},"t11d":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":44.46,"y":0},"t11e":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":0,"y":4.53},"t11f":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":3.42,"y":4.53},"t11g":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":6.84,"y":4.53},"t11h":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":10.26,"y":4.53},"t11i":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":13.68,"y":4.53},"t11j":{"w":3.42,"h":4.39,"ax":1.3,"ay":3.04,"x":17.1,"y":4.53},"t12a":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":0,"y":0},"t12b":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":3.42,"y":0},"t12c":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":6.84,"y":0},"t12d":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":10.26,"y":0},"t12e":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":13.68,"y":0},"t12f":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":17.1,"y":0},"t12g":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":20.52,"y":0},"t12h":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":23.94,"y":0},"t12i":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":27.36,"y":0},"t12j":{"w":3.42,"h":4.53,"ax":1.3,"ay":3.18,"x":30.78,"y":0}}}}/*END*/;
  const PX = 64;                                        // 部品の絵の細かさ。1マスが何ドットか
  let E, T = null, id = 'arcade', g = null, mips = [], tint = null, town = null, cache = new Map(), held = 0, spent = 0, chunks = new Map(), far = null, farBase = null, todo = new Set(), light = null, bucket = null, tick = 0, bytes = 0, grain = null, glowPic = null;
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ---------- 部品の絵 ---------- */
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
  const shrink = a => { const list = []; let pic = a; for (let m = 0; m < 5; m++) { const c = canvas(a.width / 2 ** m, a.height / 2 ** m), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, c.width, c.height); list.push(c); pic = c; } return list; };
  async function use(next) {                            // 絵を読み込んでから切り替える。読めなければ今の見た目のまま
    if (!THEMES[next]) next = 'arcade'; const t = THEMES[next];
    if (t.sheet) {
      const [a, b] = await Promise.all([load(`look/${t.sheet}.webp?v=8183fd1787`), load(`look/${t.sheet}-tint.webp?v=8183fd1787`)]);
      mips = shrink(a); tint = b; grain ||= makeGrain();
    } else { mips = []; tint = null; }
    id = next; T = t.sheet ? t : null; cache.clear(); held = 0; town = null; if (t.town) settle(next, t); glowPic = null; paving = null; reset(g);
  }
  // 町の絵(段階ごとに10種類)は大きいので、あとから読む。届くまでと読めなかったときは、部品の表にある町(v1a など)で描く
  async function settle(now, t) { try { const [a, b] = await Promise.all([load(`look/${t.sheet}-town.webp?v=8183fd1787`), load(`look/${t.sheet}-town-tint.webp?v=8183fd1787`)]); await a.decode?.(); if (id === now) town = { mips: shrink(a), tint: b, table: SHEETS.towns }; } catch { } }
  // 部品を1つ描く。(x, y) は部品の足元、k は大きさ、need は画面の1単位あたりのドット数。n は国の番号(なければ塗らない)
  function put(c, name, x, y, need, k = 1, n = -1) {
    const own = town?.table.slots[name], table = own ? town.table : SHEETS[T.table || 'parts'], s = own || table.slots[name], pics = own ? town.mips : mips; if (!s) return; const C = E.CELL * k, want = need * C / PX; let m = 0; while (m < 4 && want <= .5 ** (m + 1) * 1.15) m++;
    const q = PX / 2 ** m;
    if (n < 0) { c.drawImage(pics[m], s.x * q, s.y * q, s.w * q, s.h * q, x - s.ax * C, y - s.ay * C, s.w * C, s.h * C); return; }
    const key = name + '|' + n + '|' + m; let p = cache.get(key);
    if (!p && spent > 7) { c.drawImage(pics[m], s.x * q, s.y * q, s.w * q, s.h * q, x - s.ax * C, y - s.ay * C, s.w * C, s.h * C); return; }   // 1コマに塗りすぎない。残りは次のコマで塗る
    if (!p) {
      const t0 = performance.now(); if (held > 48e6) { for (const [k, o] of cache) { cache.delete(k); held -= o.width * o.height * 4; if (held < 30e6) break; } }
      p = canvas(s.w * q, s.h * q); const o = p.getContext('2d'); o.drawImage(pics[m], s.x * q, s.y * q, s.w * q, s.h * q, 0, 0, p.width, p.height);
      const u = canvas(p.width, p.height), d = u.getContext('2d'), dye = own ? town.tint : tint, r = dye.width / table.W; d.imageSmoothingQuality = 'high'; d.drawImage(dye, s.x * r, s.y * r, s.w * r, s.h * r, 0, 0, u.width, u.height); d.globalCompositeOperation = 'source-in';
      const rgb = [1, 3, 5].map(i => parseInt(g.s.nations[n].color.substr(i, 2), 16)); d.fillStyle = `rgb(${rgb.map(v => Math.min(255, v * 1.2 + 10)).join()})`; d.fillRect(0, 0, u.width, u.height);
      o.globalCompositeOperation = 'multiply'; o.drawImage(u, 0, 0); o.globalCompositeOperation = 'source-atop'; o.globalAlpha = .16; o.drawImage(u, 0, 0); cache.set(key, p); held += p.width * p.height * 4; spent += performance.now() - t0;
    }
    c.drawImage(p, x - s.ax * C, y - s.ay * C, s.w * C, s.h * C);
  }
  function makeGrain() {                                // 地面のざらつき。上下左右がつながる
    const n = 512, h = new Float32Array(n * n), H = E.hash;
    for (const [q, a] of [[64, .5], [32, .6], [16, .6], [8, .5], [4, .42], [2, .3]]) { const w = n / q; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / q, v = y / q, i = u | 0, j = v | 0; let f = u - i, t = v - j; f = f * f * (3 - 2 * f); t = t * t * (3 - 2 * t); const r = (a, b) => H((a % w) + (b % w) * 700, q + 5); h[y * n + x] += a * ((r(i, j) * (1 - f) + r(i + 1, j) * f) * (1 - t) + (r(i, j + 1) * (1 - f) + r(i + 1, j + 1) * f) * t); } }
    const c = canvas(n), x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const X = i % n, Y = i - X, l = (h[Y + (X + 1) % n] - h[Y + (X + n - 1) % n]) * 190 + (h[(i + n) % (n * n)] - h[(i - n + n * n) % (n * n)]) * -60 + (h[i] - 1.45) * 46, v = 128 + Math.max(-90, Math.min(90, l)); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 0); const half = canvas(n / 2), o = half.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, n / 2, n / 2); return [c, half];
  }

  /* ---------- 光: 左から差す低い日。斜面の明るさと、山が落とす影 ---------- */
  function shine() {
    const { Z, N } = g.map, l = new Float32Array(N * N); let s = 0, n = 0;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!Z[i]) continue; const v = Z[i + 1] - Z[i - 1]; s += v * v; n++; } const rms = Math.sqrt(s / Math.max(1, n)) || 1, fall = rms * .62;
    for (let y = 0; y < N; y++) {
      let top = 0; const a = Math.max(0, y - 1) * N, b = Math.min(N - 1, y + 1) * N;
      for (let x = 0; x < N; x++) {
        const i = y * N + x, z = Z[i], u = Math.max(0, x - 1), v = Math.min(N - 1, x + 1); top = Math.max(z, top - fall);
        const dx = (Z[y * N + v] - Z[y * N + u]) / rms, dy = (Z[a + x] - Z[b + x]) / rms, shade = Math.min(1, (top - z) / (fall * 2.6));
        l[i] = z ? Math.max(.05, Math.min(1.5, .72 + T.relief * dx + .10 * dy)) * (1 - T.shadow * shade) : .72;
      }
    }
    light = l;
  }
  // 地面の色を、q0 単位ごとに1点で作る
  function paintBase(c, X0, Y0, W, H, q0) {
    const { N } = g.map, { M, CELL, SIZE, hash } = E, terr = g.s.terr, k = N / SIZE, ctx = c.getContext('2d'), img = ctx.createImageData(W, H), d = img.data, G = T.ground, S = T.sun, A = T.sky;
    const R = paintBase.r ||= Float32Array.from({ length: 65536 }, (_, i) => hash(i, 7) - .5);
    const soft = (x, y, s) => { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = (j & 255) << 8, q = (j + 1 & 255) << 8, m = i & 255, n = i + 1 & 255; return (R[p + m] * (1 - a) + R[p + n] * a) * (1 - b) + (R[q + m] * (1 - a) + R[q + n] * a) * b; };
    const n0 = T.steps, band = v => { const u = v / 1.5 * n0, i = Math.floor(u), f = Math.max(0, Math.min(1, (u - i - .5) * 9 + .5)); return (i + f) / n0 * 1.5; };   // 絵の具を重ねたような段
    const lim = v => v < 0 ? 0 : v > M - 1 ? M - 1 : v;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const x = X0 + (px + .5) * q0, y = Y0 + (py + .5) * q0, wx = x + 19 * soft(x, y, 13) + 8 * soft(x + 900, y, 5), wy = y + 19 * soft(x, y + 700, 13) + 8 * soft(x, y + 300, 5);
      const cu = wx / CELL - .5, cw = wy / CELL - .5, ci = Math.floor(cu), cj = Math.floor(cw); let a = cu - ci, b = cw - cj; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const p = G[terr[lim(cj) * M + lim(ci)]], q = G[terr[lim(cj) * M + lim(ci + 1)]], r = G[terr[lim(cj + 1) * M + lim(ci)]], s = G[terr[lim(cj + 1) * M + lim(ci + 1)]];
      const u = Math.max(0, Math.min(N - 1.01, x * k - .5)), v = Math.max(0, Math.min(N - 1.01, y * k - .5)), i = u | 0, j = v | 0, e = u - i, f = v - j, o = j * N + i; let l = (light[o] * (1 - e) + light[o + 1] * e) * (1 - f) + (light[o + N] * (1 - e) + light[o + N + 1] * e) * f;
      if (T.hard) { const e = Math.max(0, Math.min(1, (l + .06 * soft(x, y, 7) - .36) * 22)); l = .16 + e * .70 + Math.max(0, l - .95) * .25; } else if (T.steps) l = band(l + .05 * soft(x, y, 7)); const t = 1 + (.26 * soft(x, y, 47) + .16 * soft(x, y, 9)) * (T.hard ? .22 : T.steps ? .6 : 1), z = (py * W + px) * 4;
      for (let n = 0; n < 3; n++) d[z + n] = ((p[n] * (1 - a) + q[n] * a) * (1 - b) + (r[n] * (1 - a) + s[n] * a) * b) * (A[n] + S[n] * l) * t;
      d[z + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  /* ---------- 区画の絵 ---------- */
  const LIMIT = 90e6;
  function reset(next) { g = next; urban.clear(); chunks = new Map(); bytes = 0; todo = new Set(); bucket = null; far = farBase = null; if (!T || !g) return; shine(); const n = E.SIZE / 4; farBase = canvas(n); paintBase(farBase, 0, 0, n, n, 4); far = canvas(n); far.getContext('2d').drawImage(farBase, 0, 0); for (let t = 0; t < E.TN * E.TN; t++) todo.add(t); }
  const touch = t => { if (!T) return; todo.add(t); for (const s of [.5, 1, 2, 4]) { const o = chunks.get(t + '|' + s); if (o) o.stale = true; } };
  function fresh(X0, Y0, X1, Y1) {                      // 開拓で地形が変わったところ
    if (!T) return; const P = E.TPX, n = Math.ceil((X1 - X0) / 4), m = Math.ceil((Y1 - Y0) / 4), x = Math.floor(X0 / 4) * 4, y = Math.floor(Y0 / 4) * 4, c = canvas(n, m); paintBase(c, x, y, n, m, 4); farBase.getContext('2d').drawImage(c, x / 4, y / 4);
    for (let v = Math.max(0, Math.floor((Y0 - 32) / P)); v <= Math.min(E.TN - 1, (Y1 + 32) / P); v++) for (let u = Math.max(0, Math.floor((X0 - 32) / P)); u <= Math.min(E.TN - 1, (X1 + 32) / P); u++) { const t = v * E.TN + u; touch(t); for (const [k, o] of chunks) if (k.startsWith(t + '|')) o.base = null; }
  }
  function make(t, s) {
    const P = E.TPX, x = t % E.TN * P, y = ((t / E.TN) | 0) * P, key = t + '|' + s; let o = chunks.get(key);
    if (!o) { o = { cv: canvas(P * s), used: tick }; chunks.set(key, o); bytes += o.cv.width ** 2 * 4; }
    if (!o.base) { const q = s < 1 ? 4 : 2, n = P / q + 2; o.base = canvas(n); o.q = q; paintBase(o.base, x - q, y - q, n, n, q); }
    const c = o.cv.getContext('2d'); c.setTransform(s, 0, 0, s, -x * s, -y * s); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(o.base, x - o.q, y - o.q, P + 2 * o.q, P + 2 * o.q); compose(c, t, s); o.stale = false; return o;
  }
  function makeFar(t) { const P = E.TPX, x = t % E.TN * P, y = ((t / E.TN) | 0) * P, c = far.getContext('2d'); c.save(); c.setTransform(.25, 0, 0, .25, 0, 0); c.beginPath(); c.rect(x, y, P, P); c.clip(); c.drawImage(farBase, x / 4, y / 4, P / 4, P / 4, x, y, P, P); compose(c, t, .25); c.restore(); }
  function ground(ctx, cv, cam, k) {
    const { TPX: P, TN, SIZE } = E, W = cv.width, H = cv.height, s = k >= 2.2 ? 4 : k >= 1.05 ? 2 : k >= .52 ? 1 : k >= .27 ? .5 : .25, sx = v => Math.round((v - cam.x) * k + W / 2), sy = v => Math.round((v - cam.y) * k + H / 2), t0 = performance.now(); tick++; spent = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
    const u0 = Math.max(0, Math.floor((cam.x - W / 2 / k) / P)), u1 = Math.min(TN - 1, Math.floor((cam.x + W / 2 / k) / P)), v0 = Math.max(0, Math.floor((cam.y - H / 2 / k) / P)), v1 = Math.min(TN - 1, Math.floor((cam.y + H / 2 / k) / P));
    if (s > .25) {
      const lack = []; for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const t = v * TN + u, o = chunks.get(t + '|' + s); if (!o || o.stale) lack.push([Math.hypot((u + .5) * P - cam.x, (v + .5) * P - cam.y) + (o ? 9e3 : 0), t]); }
      lack.sort((a, b) => a[0] - b[0]); for (const [, t] of lack) { make(t, s); if (performance.now() - t0 > 8) break; }
    }
    if (todo.size && performance.now() - t0 < 5) { const near = [...todo].map(t => [Math.hypot((t % TN + .5) * P - cam.x, (((t / TN) | 0) + .5) * P - cam.y), t]).sort((a, b) => a[0] - b[0]); for (const [, t] of near) { makeFar(t); todo.delete(t); if (performance.now() - t0 > 7) break; } }
    if (s === .25) { ctx.drawImage(far, sx(0), sy(0), sx(SIZE) - sx(0), sy(SIZE) - sy(0)); return; }
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      const t = v * TN + u, x = sx(u * P), y = sy(v * P), w = sx((u + 1) * P) - x, h = sy((v + 1) * P) - y; let o = chunks.get(t + '|' + s); if (!o) for (const q of [2, 1, 4, .5]) if ((o = chunks.get(t + '|' + q))) break;
      if (o) { o.used = tick; ctx.drawImage(o.cv, x, y, w, h); } else ctx.drawImage(far, u * P / 4, v * P / 4, P / 4, P / 4, x, y, w, h);
    }
    if (bytes > LIMIT) for (const [key, o] of [...chunks].filter(o => o[1].used < tick).sort((a, b) => a[1].used - b[1].used)) { chunks.delete(key); bytes -= o.cv.width ** 2 * 4; o.cv.width = o.cv.height = 0; if (bytes < LIMIT * .8) break; }
  }

  function compose(c, t, s) { const past = spent; spent = -1e9; try { layers(c, t, s); } finally { spent = past; } }   // 区画の絵は残るので、塗り残さない
  function layers(c, t, s) {
    const { M, CELL, TILE, TN, TPX, hash, Sim } = E, S = g.s, terr = S.terr, who = E.who, X = E.X, Y = E.Y, tx = t % TN * TILE, ty = ((t / TN) | 0) * TILE, x0 = tx * CELL, y0 = ty * CELL, fine = s >= 1;
    const list = []; for (let y = Math.max(0, ty - 1); y < Math.min(M, ty + TILE + 1); y++) for (let x = Math.max(0, tx - 1); x < Math.min(M, tx + TILE + 1); x++) list.push(y * M + x);
    if (fine) { const p = c.createPattern(grain[s < 2 ? 1 : 0], 'repeat'), q = s < 2 ? .5 : .25; c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = T.grain; c.scale(q, q); c.fillStyle = p; c.fillRect(x0 / q, y0 / q, TPX / q, TPX / q); c.restore(); }
    rivers(c, x0, y0, s);
    if (who) {
      for (const i of list) if (who[i] >= 0 && terr[i] < 2) farm(c, i, s);
      c.lineCap = 'round'; for (const i of list) if (who[i] >= 0) {
        const x = i % M, y = (i / M) | 0; c.beginPath(); for (const [a, b, x1, y1, x2, y2] of [[1, 0, 15, 1, 15, 15], [-1, 0, 1, 1, 1, 15], [0, 1, 1, 15, 15, 15], [0, -1, 1, 1, 15, 1]]) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < M && v < M && who[v * M + u] === who[i]) continue; c.moveTo(x * CELL + x1, y * CELL + y1); c.lineTo(x * CELL + x2, y * CELL + y2); }
        c.globalAlpha = T.border * .35; c.strokeStyle = '#000'; c.lineWidth = 3.4; c.stroke(); c.globalAlpha = T.border; c.strokeStyle = S.nations[who[i]].color; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
      }
      roads(c, list, s);
      for (const i of list) if (S.bridge[i]) { const wet = [[1, 0, 0], [1, 1, 3], [0, 1, 2], [1, -1, 1]].map(([a, b, k]) => [k, (terr[i + b * M + a] >= 6) + (terr[i - b * M - a] >= 6)]).sort((a, b) => b[1] - a[1])[0][0]; put(c, 'br' + (wet + 2) % 4, X(i), Y(i), s); }
    }
    // 立っている物は、奥から順に描く
    for (let y = Math.max(0, ty - 2); y < Math.min(M, ty + TILE + 2); y++) {
      for (let x = Math.max(0, tx - 3); x < Math.min(M, tx + TILE + 2); x++) {
        const i = y * M + x, k = terr[i], a = x * CELL, b = y * CELL, h = n => hash(i, n);
        if (k === 2) { if (s < .5) put(c, 'wood' + (h(11) * 6 | 0), a + 8, b + 11, s, 1.05); else { put(c, 'wood' + (h(11) * 6 | 0), a + 4 + h(12) * 5, b + 5 + h(13) * 2, s, .78 + h(14) * .16); if (!T.lone) put(c, 'wood' + (h(15) * 6 | 0), a + 7 + h(16) * 6, b + 12 + h(17) * 3, s, .78 + h(18) * .16); } }
        else if (k === 1) { if (h(3) < .20) put(c, 'tree' + (h(11) * 4 | 0), a + h(12) * 16, b + 4 + h(13) * 12, s, .7 + h(14) * .3); else if (fine && h(4) < .10) put(c, 'stone' + (h(15) * 3 | 0), a + h(16) * 14, b + h(17) * 14, s); }
        else if (k === 0) { if (!(who?.[i] >= 0) && fine) { if (h(3) < .035) put(c, 'tree' + (h(11) * 4 | 0), a + h(12) * 16, b + 4 + h(13) * 12, s, .65 + h(14) * .3); else if (h(4) < .04) put(c, 'stone' + (h(15) * 3 | 0), a + h(16) * 14, b + h(17) * 14, s, .8); } }
        else if (k === 3) { if (h(5) < .42) put(c, 'crag' + (h(11) * 4 | 0), a + 4 + h(12) * 8, b + 7 + h(13) * 7, s, .7 + h(14) * .5); }
        else if (k === 4) { const w = h(18); if (w < .16) { put(c, 'crag' + (h(11) * 4 | 0), a + 3 + h(12) * 10, b + 7 + h(13) * 7, s, 1.05 + h(14) * .35); put(c, 'crag' + (h(15) * 4 | 0), a + 4 + h(16) * 9, b + 11 + h(17) * 5, s, .7); } else put(c, 'cliff' + (h(11) * 6 | 0), a + 3 + h(12) * 10, b + 7 + h(13) * 8, s, .66 + h(14) ** 2 * .52); }   // 通れない急斜面は、とがった岩山で示す
        else if (k === 5) { if (fine) put(c, 'reed' + (h(11) * 3 | 0), a + 8, b + 8, s); }
        else if (k === 6 && fine) put(c, 'stone' + (h(15) * 3 | 0), a + 8, b + 8, s, .8);
        if (who?.[i] >= 0 && k < 2 && s >= .5) grove(c, i, s);
        if (S.fence[i]) fence(c, i, S.fence[i].lv, S.fence[i].n, [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => S.fence[i + a + b * M]?.n === S.fence[i].n), s);
        if (g.wall[i]) wall(c, i, g.wall[i], s);
      }
    }
  }
  function rivers(c, x0, y0, s) {
    const { N, rivers } = g.map, { SIZE, TN, TPX, M, CELL, hash } = E, k = N / SIZE, p = v => (v + .5) / k;
    if (!bucket) { const next = new Map(rivers.map(r => [r[1] * N + r[0], r])); bucket = Array.from({ length: TN * TN }, () => []); for (const r of rivers) bucket[Math.min(TN - 1, (p(r[1]) / TPX) | 0) * TN + Math.min(TN - 1, (p(r[0]) / TPX) | 0)].push([...r, next.get(r[3] * N + r[2])]); }
    const near = [], u0 = x0 / TPX, v0 = y0 / TPX; for (let v = Math.max(0, v0 - 1); v <= Math.min(TN - 1, v0 + 1); v++) for (let u = Math.max(0, u0 - 1); u <= Math.min(TN - 1, u0 + 1); u++) near.push(...bucket[v * TN + u]);
    const run = (col, add, k = 1, dx = 0) => { c.strokeStyle = col; for (const [x, y, u, v, f, n] of near) { c.lineWidth = Math.max(.4, (Math.min(11, 2.6 + 2.5 * Math.log2(f + .3)) + add) * k); c.beginPath(); c.moveTo((p(x) + p(u)) / 2 + dx, (p(y) + p(v)) / 2); if (n) c.quadraticCurveTo(p(u) + dx, p(v), (p(u) + p(n[2])) / 2 + dx, (p(v) + p(n[3])) / 2); else c.lineTo(p(u) + dx, p(v)); c.stroke(); } };
    c.lineCap = c.lineJoin = 'round'; if (near.length) { run(T.river[0][0], T.river[0][1]); run(T.river[1][0], 0); if (s >= 1) run(T.glint, 0, .16, .9); }
    if (s >= 1) { c.fillStyle = T.glint; const tx = x0 / CELL, ty = y0 / CELL; for (let y = ty; y < ty + TPX / CELL; y++) for (let x = tx; x < tx + TPX / CELL; x++) { const i = y * M + x; if (g.s.terr[i] === 8 && hash(i, 21) < .3) { c.globalAlpha = .2 + hash(i, 22) * .5; c.fillRect(x * CELL + hash(i, 23) * 8, y * CELL + hash(i, 24) * 15, 3 + hash(i, 25) * 6, .55); } } c.globalAlpha = 1; }
  }
  // 村の土地: 田畑。となり合う2マスが1枚になる
  function farm(c, i, s) {
    const { M, CELL, hash, Sim } = E, S = g.s, t = S.terr[i], cx = i % M, cy = (i / M) | 0, x = cx * CELL, y = cy * CELL, id = S.land[i], lot = g.at[i], v = lot >= 0 ? S.villages[lot] : null;
    if (g.road[i] > 0 || v) { c.fillStyle = T.verge; c.fillRect(x, y, CELL, CELL); return; }
    const flat = hash(id, 41) < .5, key = (flat ? cx + (id & 1) >> 1 : cx) * 641 + (flat ? cy : cy + (id & 1) >> 1), kind = t === 1 ? (hash(key, 43) < .6 ? 5 : 3) : [0, 0, 1, 2, 2, 2, 3, 3, 4, 6, 7, 7, 7][(hash(key, 43) * 12.99) | 0], o = SHEETS[T.table || 'parts'].slots[`crop${kind}${hash(key, 44) < .5 ? 0 : 1}`];
    let m = 0; while (m < 4 && s * CELL / PX <= .5 ** (m + 1) * 1.1) m++; const q = PX / 2 ** m, e = .3 / s;
    c.globalAlpha = t === 1 ? .62 : kind < 2 ? .7 : .8; c.drawImage(mips[m], (o.x + .25) * q, (o.y + .25) * q, q, q, x, y, CELL + e, CELL + e); c.globalAlpha = 1;
  }
  function grove(c, i, s) {                             // 並木、庭の木、わら束
    const { M, CELL, hash, Sim } = E, x = i % M * CELL, y = ((i / M) | 0) * CELL, lot = g.at[i], h = n => hash(i, n), tree = (a, b, k, n) => put(c, 'tree' + (h(n) * 4 | 0), x + a, y + b, s, k);
    const city = j => { const v = g.at[j] >= 0 && g.s.villages[g.at[j]]; return v && v.level > 4 && !v.keep; };
    if (g.road[i]) { if (city(i - 1) || city(i + 1) || city(i - M) || city(i + M)) return; const r = g.road[i - 1] && g.road[i + 1], v = g.road[i - M] && g.road[i + M]; if (r !== v && h(51) < .5) for (const k of [4, 12]) { if (h(k + 52) < .35) continue; if (r) tree(k, 3, .5, k); else tree(2.4, k, .5, k); } return; }
    if (lot >= 0) return; const q = h(59); if (q < .07) { tree(12, 6, .72, 60); tree(7, 5, .55, 61); } else if (q < .13) put(c, 'hay', x + 8, y + 8, s, .9);
  }
  // 道は5段階: 1 けもの道、2 土の道、3 砂利道、4 石畳、5 立派な石畳
  const hex = v => [1, 3, 5].map(i => parseInt(v.substr(i, 2), 16)), mixed = (a, b, t) => hex(a).map((v, i) => v + (hex(b)[i] - v) * t), rgb = (v, k = 1) => `rgb(${v.map(q => Math.max(0, Math.min(255, Math.round(q * k)))).join()})`;
  let paving = null;
  function makePaving() {                               // 敷石の模様。32単位で上下左右がつながる
    const H = E.hash, U = 8, n = 32 * U, sheet = (base, draw) => { const c = canvas(n), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, n, n); x.scale(U, U); draw((a, b, w, h, col, round = 0) => { x.fillStyle = col; for (const p of a + w > 32 ? [0, -32] : [0]) for (const q of b + h > 32 ? [0, -32] : [0]) { x.beginPath(); x.roundRect(a + p, b + q, w, h, round); x.fill(); } }); return c; };
    const gravel = mixed(T.dirt[1], T.stone[1], .5), stone = hex(T.stone[1]), fine = mixed(T.stone[1], '#ffffff', .22), lines = T.steps ? 1 : .55, gap = mixed(T.stone[1], T.stone[0], .62 * lines + .2), joint = mixed(T.stone[1], T.stone[0], .5 * lines + .12);
    return {
      gravel: rgb(gravel), stone: rgb(stone, .93), fine: rgb(fine, .97), curb: rgb(mixed(T.stone[1], '#ffffff', .42)),
      pics: [null, null, null,
        sheet(rgb(gravel, .96), put => { for (let k = 0; k < 900; k++) { const w = .28 + H(k, 3) * .5; put(H(k, 1) * 32, H(k, 2) * 32, w, w * .8, rgb(gravel, H(k, 4) < .5 ? .72 + H(k, 5) * .16 : 1.08 + H(k, 5) * .14), w * .4); } }),
        sheet(rgb(gap), put => { for (let j = 0; j < 20; j++) for (let i = 0; i < 16; i++) { const k = j * 16 + i, w = 1.62 + H(k, 6) * .22, h = 1.24 + H(k, 7) * .16; put((i * 2 + (j & 1) + H(k, 8) * .16 + 32) % 32, j * 1.6 + H(k, 9) * .1, w, h, rgb(stone, .86 + H(k, 10) * .28), .5); } }),
        sheet(rgb(joint), put => { for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const k = j * 8 + i, a = (i * 4 + (j & 1) * 2) % 32, b = j * 2; put(a, b, 3.76, 1.78, rgb(fine, .91 + H(k, 11) * .13), .1); put(a, b, 3.76, .28, rgb(fine, 1.1), .1); } })],
    };
  }
  function roads(c, list, s) {
    const { M, X, Y, hash } = E, old = !E.pave5, R = E.pave5 || E.pave, lv = v => old ? [0, 2, 4, 5][v] : v, on = i => R[i] || g.s.bridge[i], segs = [[], [], [], [], [], []]; paving ||= makePaving();
    for (const i of list) {
      if (!R[i] || g.at[i] >= 0) continue; const x = i % M, y = (i / M) | 0, e = x < M - 1 && on(i + 1), d = y < M - 1 && on(i + M), w = x > 0 && on(i - 1), n = y > 0 && on(i - M); let any = false; const add = j => { segs[lv(Math.min(R[i], R[j] || 9))].push([i, j]); any = true; };
      if (e) add(i + 1); if (d) add(i + M); if (y < M - 1 && x < M - 1 && on(i + M + 1) && !e && !d) add(i + M + 1); if (y < M - 1 && x > 0 && on(i + M - 1) && !w && !d) add(i + M - 1); if (!any && !w && !n) segs[lv(R[i])].push([i, i]);
    }
    const P = paving, run = (l, w, col, d = 0, dash, k = 0) => {         // k は蛇行の大きさ
      if (!l.length) return; c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath();
      for (const [a, b] of l) { const x = X(a) + d, y = Y(a) + d * .4, u = X(b) + d + (a === b ? .1 : 0), v = Y(b) + d * .4; c.moveTo(x, y); if (k) { const q = (hash(a, b % 97 + 61) - .5) * k; c.quadraticCurveTo((x + u) / 2 + (v - y) / 16 * q, (y + v) / 2 - (u - x) / 16 * q, u, v); } else c.lineTo(u, v); } c.stroke(); c.setLineDash([]);
    };
    const tile = n => { const p = c.createPattern(P.pics[n], 'repeat'); p.setTransform(new DOMMatrix().scale(1 / 8)); return p; }, near = s >= 1, trail = T.trail || T.dirt[1];
    c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = .34; run(segs[1], 2.6, trail, 0, null, 7); c.globalAlpha = T.trail ? .85 : .75; run(segs[1], 1, trail, 0, [3.4, 1.7, 1.6, 2], 7); c.globalAlpha = 1;   // 草が残り、とぎれとぎれに踏み固めた道
    run(segs[2], 4.5, T.dirt[0], .5, null, 2.2); run(segs[2], 3.2, T.dirt[1], 0, null, 2.2);
    if (near) { c.globalAlpha = .45; for (const d of [-.8, .8]) { c.strokeStyle = T.dirt[0]; c.lineWidth = .45; c.beginPath(); for (const [a, b] of segs[2]) { const h = Y(a) === Y(b), q = (hash(a, b % 97 + 61) - .5) * 2.2, x = X(a) + (h ? 0 : d), y = Y(a) + (h ? d : 0), u = X(b) + (h ? 0 : d), v = Y(b) + (h ? d : 0); c.moveTo(x, y); c.quadraticCurveTo((x + u) / 2 + (v - y) / 16 * q, (y + v) / 2 - (u - x) / 16 * q, u, v); } c.stroke(); } c.globalAlpha = 1; }   // わだち
    run(segs[3], 5.3, T.dirt[0], .5); run(segs[3], 4, near ? tile(3) : P.gravel);
    run(segs[4], 6.2, T.stone[0], .5); run(segs[4], 4.9, near ? tile(4) : P.stone);
    run(segs[5], 8, 'rgba(0,0,0,.36)', .9); run(segs[5], 7.4, T.stone[0]); run(segs[5], 6.7, P.curb); run(segs[5], 5.3, T.stone[0]); run(segs[5], 4.9, near ? tile(5) : P.fine);   // 縁石と、切りそろえた大きな敷石
    c.fillStyle = '#d9a24a'; for (const i of list) if (E.digs.has(i)) { c.fillRect(X(i) - 6, Y(i) - 6, 3.4, 3.4); c.fillRect(X(i) + 2, Y(i) + 2, 3.4, 3.4); }
  }
  const maskOf = near => near.reduce((m, v, k) => m | (v ? 1 << k : 0), 0) || 3;   // 右1、左2、手前4、奥8
  function fence(c, i, lv, n, near, s, plain) {
    const x = E.X(i), y = E.Y(i); put(c, (lv === 1 ? 'f' : 's') + maskOf(near), x, y, s); if (lv === 3) put(c, 'tw', x, y + 2, s, .95, n);
    if (!plain) { c.fillStyle = g.s.nations[n].color; c.fillRect(x - 1.6, y - (lv === 1 ? 6 : 7), 3.2, 2.4); }
  }
  function wall(c, i, w, s) {
    const { M, Sim } = E, W = g.wall, x = E.X(i), y = E.Y(i), n = w.n, side = [[1, 0], [-1, 0], [0, 1], [0, -1]]; if (Sim.wallHp(w, i) <= 0) return put(c, 'rubble', x, y, s);
    const near = side.map(([a, b]) => { const o = W[i + a + b * M]; return w.lv ? o?.n === n : o === w; }), m = maskOf(near), line = m === 3 || m === 12, out = m === 3 ? M : 1, pass = line && g.road[i + out] && g.road[i - out];
    if (w.lv) {
      const lv = w.build >= 100 ? w.lv : w.lv - 1; c.globalAlpha = lv ? 1 : .35 + w.build / 200;
      if (pass) put(c, (lv < 2 ? 'gw' : 'gs') + (m === 3 ? 0 : 1), x, y, s, 1, n); else fence(c, i, lv === 3 && !Sim.towered(w, i) ? 2 : lv || 1, n, near, s, true);
      if (lv && w.build < 100) { c.strokeStyle = '#d9a24a'; c.lineWidth = 1; c.strokeRect(x - 6, y - 8, 12, 12); } c.globalAlpha = 1; return;
    }
    c.globalAlpha = .45 + .55 * w.build / 100; put(c, (w.build < 60 ? 'f' : 'c') + m, x, y, s);
    if (!line) put(c, 'tc', x, y + 2, s, .92, n); else if (pass && (g.yard[i + out] === w) !== (g.yard[i - out] === w)) put(c, 'gs' + (m === 3 ? 0 : 1), x, y + 1, s, 1.15, n); c.globalAlpha = 1;
  }

  /* ---------- 村、兵舎、人(ui.js が原点と大きさを決めてから呼ぶ) ---------- */
  function village(c, v, need) {
    const lv = v.level, full = v.pop / v.cap, r = v.keep ? 1.2 + v.keep * .55 : lv < 3 ? .8 : 1.1 + lv * .07;
    if (T.glowPower && need > .4 && v.pop > 1) { glowPic ||= (() => { const o = canvas(64), x = o.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32), k = T.glow.join(); q.addColorStop(0, `rgba(${k},1)`); q.addColorStop(.45, `rgba(${k},.36)`); q.addColorStop(1, `rgba(${k},0)`); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return o; })(); const w = r * E.CELL * 1.5, a = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * T.glowPower * (.35 + lv * .055); c.drawImage(glowPic, -w, -w * .85, w * 2, w * 1.7); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; }
    const dense = lv > 4 && !v.keep; if ((urban.get(v.id) || false) !== dense) { urban.set(v.id, dense); const { M, TILE, TN } = E, x = v.cell % M, y = (v.cell / M) | 0; for (const a of [-1, 2]) for (const b of [-1, 2]) { const u = Math.floor((x + a) / TILE), w = Math.floor((y + b) / TILE); if (u >= 0 && w >= 0 && u < TN && w < TN) touch(w * TN + u); } }
    const kind = v.look ?? (E.hash(v.id, 77) * 10 | 0);   // 村ごとの型。段階が上がっても同じ
    const tier = lv > 8 ? 2 : lv > 4 ? 1 : 0, name = v.keep === 3 ? 'k' + tier : v.keep ? 'q' + tier : town ? 't' + (lv === 1 && full < .3 ? 0 : lv) + 'abcdefghij'[lv === 1 && full < .3 ? kind % 5 : kind] : lv === 1 ? 'v1' + 'abc'[full < .3 ? 0 : full < .6 ? 1 : 2] : `v${lv}${'ab'[v.id & 1]}`;
    put(c, name, 0, 0, need, 1, v.n);
  }
  const barrack = (c, b, need) => put(c, 'barrack', 0, 0, need, 1, b.n);
  const facing = new Map(), urban = new Map();
  function turn(u) { const p = u.path?.[0]; if (p !== undefined) { const d = p % E.M - u.cell % E.M; if (d) facing.set(u.id, d > 0 ? 'R' : 'L'); } return facing.get(u.id) || 'R'; }
  const man = (c, kind, x, y, need, n, side) => put(c, kind + side, x, y + 4, need, kind === 'rider' ? .92 : .86, n);

  const crown = v => !T || !v ? undefined : v.keep === 3 ? 56 : v.keep ? 46 : 31;   // 王冠を出す高さ

  return {
    THEMES, crown, use, reset, touch, fresh, ground, village, barrack, man, turn, bind(e) { E = e; }, get on() { return !!T; }, get id() { return id; }, get theme() { return T; }, get busy() { return todo.size; }, get towns() { return !!town; }, get stat() { return { chunks: chunks.size, mb: Math.round(bytes / 1e6), cache: cache.size }; },
  };
})();
