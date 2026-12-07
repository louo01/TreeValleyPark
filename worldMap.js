window.TreeValley = window.TreeValley || {};

(() => {
  const WORLD_WIDTH = 4200;
  const WORLD_HEIGHT = 2750;

  // 樹谷生活科學館建築範圍（中心東路 12 號，位於園區中心帶）
  const MUSEUM_BOUNDS = {
    x: 1000,
    y: 120,
    w: 1120,
    h: 760
  };

  // 樹谷農場範圍（緊鄰生活科學館東側，同屬中心東路 12 號遊憩聚落）
  const FARM_BOUNDS = {
    x: 2280,
    y: 180,
    w: 1120,
    h: 920
  };

  // 冒險體驗場範圍（緊鄰科學館與農場南側林間）
  const ADVENTURE_BOUNDS = {
    x: 1780,
    y: 1240,
    w: 1560,
    h: 720
  };

  // 樹谷服務中心 & 樹谷音樂廳（中心路 8 號）
  const SERVICE_CENTER_RECT = { x: 890, y: 1225, w: 170, h: 95 };
  // 樹谷懷舊餐廳 & 親子烘焙坊（中心路 8 號旁，科學館斜對面）
  const RESTAURANT_RECT = { x: 1490, y: 1120, w: 180, h: 100 };
  // 樹之谷・瘦砂生態中心歐式森林小屋（園區東側瘦砂湖北岸，距科學館約 1.5 公里）
  const TREE_VALLEY_COTTAGE_RECT = { x: 3680, y: 1815, w: 130, h: 80 };

  // 科學館外牆與室內隔間（南側大門 x: 1470..1650，東側連通農場步道側門 y: 520..640）
  const MUSEUM_WALL_SEGMENTS = [
    { x: 1000, y: 120, w: 1120, h: 24 }, // 北牆
    { x: 1000, y: 120, w: 24, h: 760 }, // 西牆
    { x: 2096, y: 120, w: 24, h: 400 }, // 東牆上段
    { x: 2096, y: 640, w: 24, h: 240 }, // 東牆下段
    { x: 1000, y: 856, w: 470, h: 24 }, // 南牆左側
    { x: 1650, y: 856, w: 470, h: 24 }, // 南牆右側
    // 館內展廳隔間（留寬敞拱門通道）
    { x: 1375, y: 144, w: 18, h: 170 },
    { x: 1375, y: 460, w: 18, h: 160 },
    { x: 1725, y: 144, w: 18, h: 170 },
    { x: 1725, y: 460, w: 18, h: 160 }
  ];

  // 樹谷農場木柵欄（嚴格避開西側主入口 y: 650..820 與南側冒險場通道 x: 2710..2870）
  const FARM_FENCE_SEGMENTS = [
    { x: 2280, y: 180, w: 1120, h: 18 }, // 北柵欄
    { x: 2280, y: 180, w: 18, h: 470 }, // 西柵欄上段（至 y=650）
    { x: 2280, y: 820, w: 18, h: 280 }, // 西柵欄下段（從 y=820 起）
    { x: 3382, y: 180, w: 18, h: 920 }, // 東柵欄
    { x: 2280, y: 1082, w: 430, h: 18 }, // 南柵欄左側（至 x=2710）
    { x: 2870, y: 1082, w: 530, h: 18 } // 南柵欄右側（從 x=2870 起）
  ];

  const SOLID_RECTS = [
    ...MUSEUM_WALL_SEGMENTS,
    ...FARM_FENCE_SEGMENTS,
    SERVICE_CENTER_RECT,
    RESTAURANT_RECT,
    TREE_VALLEY_COTTAGE_RECT
  ];

  // 可互動挖掘的考古化石彩蛋點
  const FOSSIL_SPOTS = [
    {
      id: "fossil-1",
      x: 1335,
      y: 1010,
      name: "大坌坑文化繩紋陶片",
      fact: "這是距今約 5,000 年前南科遺址出土的早期史前陶器風格，上面有麻繩滾壓的紋路喔！"
    },
    {
      id: "fossil-2",
      x: 1145,
      y: 935,
      name: "遠古旋螺菊石化石",
      fact: "菊石跟恐龍生活在同一個中生代海洋裡，殼上有像羊角一樣美麗的螺旋線條！"
    },
    {
      id: "fossil-3",
      x: 1405,
      y: 985,
      name: "特暴龍小腳印模型",
      fact: "科學家可以從恐龍腳印的距離，算出牠當時是在慢慢散步還是正在飛快奔跑！"
    },
    {
      id: "fossil-4",
      x: 2215,
      y: 895,
      name: "南科古貝塚貝殼化石",
      fact: "幾千年前台南還有一大片內海與潟湖，史前居民吃了好多美味的貝類留下貝塚！"
    }
  ];

  const TREES = generateTrees();
  const FLOWERS = generateFlowers();

  function generateTrees() {
    const candidates = [
      // 核心區外圍林蔭（避開所有道路、廣場與地標）
      [875, 250, "sakura"], [875, 560, "oak"], [875, 890, "golden"],
      [875, 1420, "oak"], [895, 1760, "golden"],
      [1110, 55, "oak"], [1400, 55, "sakura"], [1720, 55, "golden"], [2020, 55, "oak"],
      [2400, 95, "sakura"], [2700, 95, "oak"], [3000, 95, "golden"], [3280, 95, "sakura"],
      // 廣場周邊自然點綴
      [980, 965, "oak"], [1395, 1215, "golden"], [1795, 975, "oak"], [2045, 1020, "sakura"],
      // 西側「風之谷（曼陀林湖）」林蔭（距離科學館較遠的獨立公園帶）
      [140, 1760, "oak"], [135, 2120, "sakura"], [160, 2480, "golden"],
      [340, 2510, "oak"], [610, 2500, "sakura"], [810, 2240, "oak"],
      [440, 1680, "golden"], [700, 1780, "oak"],
      // 農場林蔭（避開柵欄與入口）
      [2390, 585, "oak"], [2410, 1005, "oak"], [2685, 1015, "golden"],
      [3315, 665, "sakura"], [3320, 1010, "oak"],
      // 冒險體驗場樹林（自然圍繞高空塔台）
      [1805, 1660, "oak"], [2115, 1875, "golden"], [2335, 1895, "oak"],
      [2825, 1875, "sakura"], [3095, 1890, "oak"],
      [3345, 1340, "oak"], [3355, 1640, "golden"], [3325, 1865, "oak"],
      // 東側「樹之谷（瘦砂湖）」林蔭
      [3465, 360, "oak"], [3470, 760, "sakura"], [3880, 1680, "golden"],
      [4050, 1850, "sakura"], [4115, 2260, "oak"], [3980, 2540, "golden"],
      [3520, 2530, "oak"], [3430, 2240, "sakura"]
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
      [1015, 1185], [1325, 1215], [1355, 1395], [1425, 1415], [1075, 1380],
      [1725, 1365], [1805, 1165], [1380, 945], [1725, 935], [2240, 625],
      [2240, 865], [2420, 575], [2730, 565], [3040, 625], [2720, 795],
      [2075, 1595], [2355, 1615], [2685, 1635], [2945, 1665], [2225, 1755],
      [475, 1955], [645, 1960], [3625, 1965], [3865, 1965]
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
    if (isInsideRect(x, y, FARM_BOUNDS)) return "farm";
    if (isInsideRect(x, y, ADVENTURE_BOUNDS)) return "adventure";
    if (x < 920 && y > 1650) return "windvalley";
    if (x > 3380 && y > 1520) return "treevalley";
    if (x < 1440 && y > 1000 && y < 1420) return "entrance";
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
    FARM_BOUNDS,
    ADVENTURE_BOUNDS,
    SERVICE_CENTER_RECT,
    RESTAURANT_RECT,
    TREE_VALLEY_COTTAGE_RECT,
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
