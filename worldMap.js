window.TreeValley = window.TreeValley || {};

(() => {
  const WORLD_WIDTH = 2800;
  const WORLD_HEIGHT = 2050;

  // 樹谷生活科學館建築範圍（中心東路 12 號）
  const MUSEUM_BOUNDS = {
    x: 240,
    y: 120,
    w: 1120,
    h: 760
  };

  // 樹谷農場範圍（緊鄰生活科學館東側，同屬中心東路 12 號遊憩聚落）
  const FARM_BOUNDS = {
    x: 1520,
    y: 180,
    w: 1120,
    h: 920
  };

  // 冒險體驗場範圍（緊鄰科學館與農場南側林間）
  const ADVENTURE_BOUNDS = {
    x: 1020,
    y: 1240,
    w: 1560,
    h: 720
  };

  // 樹谷服務中心 & 樹谷音樂廳（中心路 8 號）
  const SERVICE_CENTER_RECT = { x: 130, y: 1225, w: 170, h: 95 };
  // 樹谷懷舊餐廳 & 親子烘焙坊（中心路 8 號旁，科學館斜對面）
  const RESTAURANT_RECT = { x: 730, y: 1120, w: 180, h: 100 };
  // 樹之谷・瘦砂生態中心歐式森林小屋（南側生態綠地）
  const TREE_VALLEY_COTTAGE_RECT = { x: 785, y: 1475, w: 120, h: 80 };

  // 科學館外牆與室內隔間（南側大門 x: 710..890，東側連通農場步道側門 y: 520..640）
  const MUSEUM_WALL_SEGMENTS = [
    { x: 240, y: 120, w: 1120, h: 24 }, // 北牆
    { x: 240, y: 120, w: 24, h: 760 }, // 西牆
    { x: 1336, y: 120, w: 24, h: 400 }, // 東牆上段
    { x: 1336, y: 640, w: 24, h: 240 }, // 東牆下段
    { x: 240, y: 856, w: 470, h: 24 }, // 南牆左側
    { x: 890, y: 856, w: 470, h: 24 }, // 南牆右側
    // 館內展廳隔間（留寬敞拱門通道）
    { x: 615, y: 144, w: 18, h: 170 },
    { x: 615, y: 460, w: 18, h: 160 },
    { x: 965, y: 144, w: 18, h: 170 },
    { x: 965, y: 460, w: 18, h: 160 }
  ];

  // 樹谷農場木柵欄（嚴格避開西側主入口 y: 650..820 與南側冒險場通道 x: 1950..2110）
  const FARM_FENCE_SEGMENTS = [
    { x: 1520, y: 180, w: 1120, h: 18 }, // 北柵欄
    { x: 1520, y: 180, w: 18, h: 470 }, // 西柵欄上段（至 y=650）
    { x: 1520, y: 820, w: 18, h: 280 }, // 西柵欄下段（從 y=820 起）
    { x: 2622, y: 180, w: 18, h: 920 }, // 東柵欄
    { x: 1520, y: 1082, w: 430, h: 18 }, // 南柵欄左側（至 x=1950）
    { x: 2110, y: 1082, w: 530, h: 18 } // 南柵欄右側（從 x=2110 起）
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
      x: 575,
      y: 1010,
      name: "大坌坑文化繩紋陶片",
      fact: "這是距今約 5,000 年前南科遺址出土的早期史前陶器風格，上面有麻繩滾壓的紋路喔！"
    },
    {
      id: "fossil-2",
      x: 385,
      y: 935,
      name: "遠古旋螺菊石化石",
      fact: "菊石跟恐龍生活在同一個中生代海洋裡，殼上有像羊角一樣美麗的螺旋線條！"
    },
    {
      id: "fossil-3",
      x: 645,
      y: 985,
      name: "特暴龍小腳印模型",
      fact: "科學家可以從恐龍腳印的距離，算出牠當時是在慢慢散步還是正在飛快奔跑！"
    },
    {
      id: "fossil-4",
      x: 1455,
      y: 895,
      name: "南科古貝塚貝殼化石",
      fact: "幾千年前台南還有一大片內海與潟湖，史前居民吃了好多美味的貝類留下貝塚！"
    }
  ];

  const TREES = generateTrees();
  const FLOWERS = generateFlowers();

  function generateTrees() {
    const candidates = [
      // 西側與北側外圍林蔭（避開所有道路、廣場與地標）
      [115, 250, "sakura"], [115, 560, "oak"], [115, 890, "golden"],
      [115, 1420, "oak"], [135, 1760, "golden"],
      [350, 55, "oak"], [640, 55, "sakura"], [960, 55, "golden"], [1260, 55, "oak"],
      [1640, 95, "sakura"], [1940, 95, "oak"], [2240, 95, "golden"], [2520, 95, "sakura"],
      // 廣場周邊自然點綴（完全不壓道路與地標）
      [220, 965, "oak"], [635, 1215, "golden"], [1035, 975, "oak"], [1285, 1020, "sakura"],
      // 風之谷與樹之谷湖畔周圍
      [215, 1620, "oak"], [695, 1825, "sakura"], [735, 1925, "oak"],
      [330, 1890, "golden"], [540, 1915, "oak"], [990, 1525, "sakura"],
      // 農場林蔭（避開柵欄與入口）
      [1630, 585, "oak"], [1650, 1005, "oak"], [1925, 1015, "golden"],
      [2555, 665, "sakura"], [2560, 1010, "oak"],
      // 冒險體驗場樹林（自然圍繞高空塔台）
      [1045, 1660, "oak"], [1355, 1875, "golden"], [1575, 1895, "oak"],
      [2065, 1875, "sakura"], [2335, 1890, "oak"],
      [2585, 1340, "oak"], [2595, 1640, "golden"], [2565, 1865, "oak"],
      [2705, 360, "oak"], [2710, 760, "sakura"], [2710, 1200, "golden"], [2705, 1600, "oak"]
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
      [255, 1185], [565, 1215], [595, 1395], [665, 1415], [315, 1380],
      [965, 1365], [1045, 1165], [620, 945], [965, 935], [1480, 625],
      [1480, 865], [1660, 575], [1970, 565], [2280, 625], [1960, 795],
      [1315, 1595], [1595, 1615], [1925, 1635], [2185, 1665], [1465, 1755]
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
    if (x < 680 && y > 1000 && y < 1350) return "entrance";
    return "park";
  }

  const { NPCS = [] } = window.TreeValley;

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

    // 1) 風之谷曼陀林湖水域碰撞（曼陀林橋 x: 508..568, y: 1500..1775 可通行並附護欄防掉水）
    if (y >= 1525 && y <= 1765 && x >= 502 && x <= 574) {
      x = Math.max(516, Math.min(560, x));
    } else {
      for (const [lx, ly, baseRx, baseRy] of [[415, 1645, 155, 125], [585, 1645, 95, 62]]) {
        const rx = baseRx + radius;
        const ry = baseRy + radius;
        const nxNorm = (x - lx) / rx;
        const nyNorm = (y - ly) / ry;
        const ellDist = Math.hypot(nxNorm, nyNorm);
        if (ellDist < 1) {
          const safeDist = ellDist || 0.001;
          x = lx + (nxNorm / safeDist) * rx;
          y = ly + (nyNorm / safeDist) * ry;
        }
      }
    }

    // 2) 樹之谷瘦砂湖水域碰撞
    {
      const slx = 885;
      const sly = 1805;
      const srx = 105 + radius;
      const sry = 65 + radius;
      const snx = (x - slx) / srx;
      const sny = (y - sly) / sry;
      const sellDist = Math.hypot(snx, sny);
      if (sellDist < 1) {
        const safeDist = sellDist || 0.001;
        x = slx + (snx / safeDist) * srx;
        y = sly + (sny / safeDist) * sry;
      }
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
