window.TreeValley = window.TreeValley || {};

(() => {
  const WORLD_WIDTH = 4200;
  const WORLD_HEIGHT = 2750;

  // 樹谷生活科學館建築範圍（中心東路 12 號，位於中心東路東側北段）
  const MUSEUM_BOUNDS = {
    x: 1480,
    y: 140,
    w: 980,
    h: 680
  };

  // 樹谷草原範圍（位於生活科學館東北側、樹谷農場正北側）
  const GRASSLAND_BOUNDS = {
    x: 2520,
    y: 140,
    w: 880,
    h: 550
  };

  // 樹谷農場範圍（位於生活科學館東南方、樹谷草原正南方）
  const FARM_BOUNDS = {
    x: 2520,
    y: 740,
    w: 880,
    h: 720
  };

  // 冒險體驗場範圍（位於科學館南方、樹谷農場南側林間）
  const ADVENTURE_BOUNDS = {
    x: 1760,
    y: 1520,
    w: 1500,
    h: 600
  };

  // 中心東路西側：樹谷服務中心停車場（太陽能棚架 & EVOASIS 充電站）
  const PARKING_LOT_RECT = { x: 900, y: 200, w: 360, h: 240 };
  // 中心東路西側：樹谷懷舊餐廳（紅磚建築與半圓中庭）
  const RESTAURANT_RECT = { x: 1030, y: 520, w: 190, h: 100 };
  // 中心東路西側：樹谷服務中心 & 樹谷音樂廳（中心路 8 號）
  const SERVICE_CENTER_RECT = { x: 820, y: 860, w: 210, h: 140 };
  // 中心路 × 中心東路路口西北角：7-ELEVEN 樹谷門市
  const SEVEN_ELEVEN_RECT = { x: 1120, y: 920, w: 135, h: 85 };
  // 樹之谷・瘦砂生態中心歐式森林小屋（園區東側瘦砂湖北岸，距科學館約 1.5 公里）
  const TREE_VALLEY_COTTAGE_RECT = { x: 3680, y: 1815, w: 130, h: 80 };

  // 空曠區域景觀建築與休憩涼亭（豐富無設施區之生態與園區建築風貌）
  const DECOR_BUILDINGS = [
    { kind: "eco_tech", x: 320, y: 310, w: 230, h: 130 },     // 西北綠能科技生態館舍
    { kind: "nursery", x: 3700, y: 490, w: 190, h: 115 },     // 東北樹谷生態苗圃溫室
    { kind: "eco_cabin", x: 1220, y: 2120, w: 165, h: 100 },  // 南側環境教育生態工作站
    { kind: "gazebo", x: 480, y: 830, w: 96, h: 96 },         // 西北林蔭涼亭
    { kind: "gazebo", x: 840, y: 1470, w: 96, h: 96 },        // 西向單車道休憩涼亭
    { kind: "gazebo", x: 2450, y: 2290, w: 96, h: 96 },       // 南側森林景觀涼亭
    { kind: "gazebo", x: 3630, y: 1390, w: 96, h: 96 }        // 東向單車道休憩涼亭
  ];

  // 科學館外牆與室內隔間（南側大門 x: 1880..2060，東側連通草原/農場側門 y: 500..640）
  const MUSEUM_WALL_SEGMENTS = [
    { x: 1480, y: 140, w: 980, h: 24 }, // 北牆
    { x: 1480, y: 140, w: 24, h: 680 }, // 西牆
    { x: 2436, y: 140, w: 24, h: 360 }, // 東牆上段
    { x: 2436, y: 640, w: 24, h: 180 }, // 東牆下段
    { x: 1480, y: 796, w: 400, h: 24 }, // 南牆左側
    { x: 2060, y: 796, w: 400, h: 24 }, // 南牆右側
    // 館內展廳隔間（留寬敞拱門通道）
    { x: 1800, y: 164, w: 18, h: 156 },
    { x: 1800, y: 440, w: 18, h: 140 },
    { x: 2130, y: 164, w: 18, h: 156 },
    { x: 2130, y: 440, w: 18, h: 140 }
  ];

  // 樹谷農場木柵欄（北門 x: 2860..3000、西門 y: 1030..1180、東門 y: 1030..1180、南門 x: 2740..2880）
  const FARM_FENCE_SEGMENTS = [
    { x: 2520, y: 740, w: 340, h: 18 }, // 北柵欄左段
    { x: 3000, y: 740, w: 400, h: 18 }, // 北柵欄右段
    { x: 2520, y: 740, w: 18, h: 290 }, // 西柵欄上段（至 y=1030）
    { x: 2520, y: 1180, w: 18, h: 280 }, // 西柵欄下段（從 y=1180 起）
    { x: 3382, y: 740, w: 18, h: 290 }, // 東柵欄上段（至 y=1030，開通東側聯絡門！）
    { x: 3382, y: 1180, w: 18, h: 280 }, // 東柵欄下段（從 y=1180 起）
    { x: 2520, y: 1442, w: 220, h: 18 }, // 南柵欄左段
    { x: 2880, y: 1442, w: 520, h: 18 } // 南柵欄右段
  ];

  const SOLID_RECTS = [
    ...MUSEUM_WALL_SEGMENTS,
    ...FARM_FENCE_SEGMENTS,
    SERVICE_CENTER_RECT,
    RESTAURANT_RECT,
    SEVEN_ELEVEN_RECT,
    TREE_VALLEY_COTTAGE_RECT,
    ...DECOR_BUILDINGS
  ];

  // 可互動挖掘的考古化石彩蛋點
  const FOSSIL_SPOTS = [
    {
      id: "fossil-1",
      x: 1800,
      y: 965,
      name: "大坌坑文化繩紋陶片",
      fact: "這是距今約 5,000 年前南科遺址出土的早期史前陶器風格，上面有麻繩滾壓的紋路喔！"
    },
    {
      id: "fossil-2",
      x: 1555,
      y: 925,
      name: "遠古旋螺菊石化石",
      fact: "菊石跟恐龍生活在同一個中生代海洋裡，殼上有像羊角一樣美麗的螺旋線條！"
    },
    {
      id: "fossil-3",
      x: 1865,
      y: 995,
      name: "特暴龍小腳印模型",
      fact: "科學家可以從恐龍腳印的距離，算出牠當時是在慢慢散步還是正在飛快奔跑！"
    },
    {
      id: "fossil-4",
      x: 2490,
      y: 715,
      name: "南科古貝塚貝殼化石",
      fact: "幾千年前台南還有一大片內海與潟湖，史前居民吃了好多美味的貝類留下貝塚！"
    }
  ];

  const TREES = generateTrees();
  const FLOWERS = generateFlowers();

  function generateTrees() {
    const candidates = [
      // 西北綠能園區與林間涼亭周邊林蔭（填補西北空曠綠帶）
      [150, 150, "oak"], [160, 440, "sakura"], [150, 740, "golden"], [165, 1060, "oak"], [155, 1400, "sakura"],
      [420, 140, "sakura"], [680, 160, "oak"], [650, 450, "golden"], [330, 590, "oak"],
      [280, 930, "sakura"], [655, 730, "oak"], [655, 1020, "golden"],
      [270, 1260, "oak"], [460, 1340, "sakura"], [645, 1320, "oak"],
      // 中心東路西側綠帶（避開停車場、懷舊餐廳、音樂廳、7-11與道路）
      [840, 240, "oak"], [840, 560, "sakura"], [820, 1240, "golden"],
      [960, 1460, "oak"], [1260, 1340, "sakura"], [1255, 480, "oak"], [1255, 800, "golden"],
      [1485, 1300, "oak"], [1640, 1280, "sakura"], [1790, 1280, "golden"], [2140, 1280, "oak"],
      // 科學館與草原北側外圍林蔭
      [1560, 65, "oak"], [1860, 65, "sakura"], [2180, 65, "golden"],
      [2560, 75, "oak"], [2900, 75, "sakura"], [3240, 75, "golden"],
      // 樹谷草原邊緣自然大樹（中間保持開闊大草皮可放風箏與野餐！）
      [2580, 210, "oak"], [3310, 220, "golden"], [3330, 560, "sakura"],
      // 東北苗圃與東側外圍森林（填補東北大塊空地）
      [3465, 220, "oak"], [3640, 160, "sakura"], [3920, 180, "golden"], [4070, 360, "oak"],
      [3465, 760, "sakura"], [3660, 780, "oak"], [3960, 720, "golden"], [4080, 1020, "oak"],
      [3680, 1240, "sakura"], [3960, 1260, "oak"], [4080, 1520, "golden"], [3860, 1520, "oak"],
      // 西側「風之谷（曼陀林湖）」林蔭與單車道兩側
      [140, 1760, "oak"], [135, 2120, "sakura"], [160, 2480, "golden"],
      [340, 2510, "oak"], [610, 2500, "sakura"], [810, 2240, "oak"],
      [440, 1680, "golden"], [700, 1780, "oak"],
      [960, 1740, "sakura"], [1120, 1640, "oak"], [1580, 1740, "golden"],
      [980, 1980, "oak"], [1040, 2320, "sakura"], [920, 2540, "oak"],
      // 南側與中南森林公園帶（圍繞生態工作站與南側涼亭）
      [1200, 2480, "golden"], [1520, 2460, "oak"], [1640, 2140, "sakura"],
      [1820, 2320, "oak"], [1960, 2540, "golden"], [2180, 2360, "sakura"],
      [2260, 2580, "oak"], [2640, 2540, "oak"], [2740, 2280, "golden"],
      [2960, 2420, "sakura"], [3180, 2320, "oak"], [3280, 2560, "golden"],
      // 農場內外林蔭（避開柵欄與四側入口）
      [2600, 1000, "oak"], [3310, 980, "sakura"], [3320, 1360, "oak"],
      // 冒險體驗場樹林（自然圍繞高空塔台）
      [1820, 1840, "oak"], [2140, 2040, "golden"], [2380, 2060, "oak"],
      [2840, 2040, "sakura"], [3120, 2050, "oak"],
      [3290, 1660, "oak"], [3310, 1920, "golden"],
      // 東側「樹之谷（瘦砂湖）」林蔭
      [3880, 1680, "golden"], [4050, 1850, "sakura"], [4115, 2260, "oak"],
      [3980, 2540, "golden"], [3520, 2530, "oak"], [3430, 2240, "sakura"]
    ];
    return candidates.map(([x, y, kind], idx) => ({
      x,
      y,
      kind,
      fruit: kind === "oak" ? (idx % 3 === 0 ? "apple" : idx % 3 === 1 ? "orange" : null) : null,
      scale: 0.94 + (idx % 3) * 0.1,
      phase: idx * 0.9
    }));
  }

  function generateFlowers() {
    const colors = ["#ff9bb3", "#ffe066", "#ffffff", "#c5b4ff", "#ffb085"];
    const list = [];
    const seeds = [
      [1040, 680], [1160, 720], [1260, 820], [1540, 860], [1780, 860],
      [2120, 860], [2380, 860], [2660, 320], [3160, 360], [2740, 580],
      [2720, 880], [3080, 880], [2640, 1180], [3140, 1180],
      [2080, 1740], [2360, 1760], [2680, 1780], [2940, 1800],
      [475, 1955], [645, 1960], [3625, 1965], [3865, 1965],
      // 新增西北、東北與南側生態林帶野花叢
      [380, 490], [580, 520], [450, 960], [660, 1440], [930, 1600],
      [1140, 2060], [1480, 2120], [1980, 2260], [2340, 2360], [2600, 2380],
      [2920, 2260], [3640, 640], [3920, 620], [3720, 1520], [3440, 1780]
    ];
    seeds.forEach(([x, y], i) => {
      list.push({ x, y, color: colors[i % colors.length], phase: i * 0.7 });
    });
    return list;
  }

  function isInsideRect(x, y, rect, pad = 0) {
    return (
      x >= rect.x + pad &&
      x <= rect.x + rect.w - pad &&
      y >= rect.y + pad &&
      y <= rect.y + rect.h - pad
    );
  }

  function getZoneAt(x, y) {
    if (isInsideRect(x, y, MUSEUM_BOUNDS)) return "museum";
    if (isInsideRect(x, y, GRASSLAND_BOUNDS)) return "grassland";
    if (isInsideRect(x, y, FARM_BOUNDS)) return "farm";
    if (isInsideRect(x, y, ADVENTURE_BOUNDS)) return "adventure";
    if (x < 920 && y > 1650) return "windvalley";
    if (x > 3380 && y > 1520) return "treevalley";
    if (x >= 800 && x <= 1460 && y >= 500 && y <= 1300) return "entrance";
    return "park";
  }

  const { NPCS = [] } = window.TreeValley;

  function pushOutOfEllipse(x, y, lx, ly, rx, ry) {
    const nxNorm = (x - lx) / rx;
    const nyNorm = (y - ly) / ry;
    const ellDist = Math.hypot(nxNorm, nyNorm);
    if (ellDist >= 1) return { x, y };
    if (ellDist < 0.001) return { x: lx, y: ly - ry };
    return {
      x: lx + (nxNorm / ellDist) * rx,
      y: ly + (nyNorm / ellDist) * ry
    };
  }

  function resolveMovement(nx, ny, radius = 16) {
    let x = Math.max(40, Math.min(WORLD_WIDTH - 40, nx));
    let y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ny));

    for (const r of SOLID_RECTS) {
      const closestX = Math.max(r.x, Math.min(x, r.x + r.w));
      const closestY = Math.max(r.y, Math.min(y, r.y + r.h));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    for (const t of TREES) {
      const dx = x - t.x;
      const dy = y - (t.y + 8);
      const minDist = radius + 14;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    // 與動物島民的柔和實體碰撞（不穿模，碰到會彈開並觸發互動反應！）
    const npcsList = window.TreeValley.NPCS || [];
    for (const npc of npcsList) {
      const dx = x - npc.x;
      const dy = y - npc.y;
      const minDist = radius + 20;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    // 1) 西側風之谷「曼陀林湖」水域碰撞（曼陀林橋 x: 525..595, y: 2030..2325 可通行並附護欄）
    if (y >= 2030 && y <= 2325 && x >= 525 && x <= 595) {
      x = Math.max(538, Math.min(582, x));
    } else {
      for (const [lx, ly, baseRx, baseRy] of [[425, 2180, 195, 145], [630, 2180, 125, 78]]) {
        ({ x, y } = pushOutOfEllipse(x, y, lx, ly, baseRx + radius, baseRy + radius));
      }
    }

    // 2) 東側樹之谷「瘦砂湖」大型湖泊碰撞（觀景木棧橋 x: 3705..3785, y: 2015..2125 可通行）
    if (y >= 2045 && y <= 2125 && x >= 3705 && x <= 3785) {
      x = Math.max(3720, Math.min(3770, x));
    } else {
      ({ x, y } = pushOutOfEllipse(x, y, 3800, 2245, 265 + radius, 185 + radius));
    }

    return { x, y };
  }

  Object.assign(window.TreeValley, {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    MUSEUM_BOUNDS,
    GRASSLAND_BOUNDS,
    FARM_BOUNDS,
    ADVENTURE_BOUNDS,
    PARKING_LOT_RECT,
    SERVICE_CENTER_RECT,
    RESTAURANT_RECT,
    SEVEN_ELEVEN_RECT,
    TREE_VALLEY_COTTAGE_RECT,
    DECOR_BUILDINGS,
    MUSEUM_WALL_SEGMENTS,
    FARM_FENCE_SEGMENTS,
    FOSSIL_SPOTS,
    TREES,
    FLOWERS,
    isInsideRect,
    getZoneAt,
    resolveMovement
  });
})();
