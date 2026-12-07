window.TreeValley = window.TreeValley || {};

(() => {
  const {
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
    FACILITIES,
    NPCS,
    Textures3D,
    Characters3D
  } = window.TreeValley;

  const S = 0.04; // 25px = 1 三維公尺

  function mat(color, roughness = 0.78, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, ...extra });
  }

  function addBox(parent, w, h, d, x, y, z, color, roughness = 0.78, extra = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, roughness, extra));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /**
   * 樹谷樂園 3D 箱庭世界引擎 (Three.js)
   */
  class World3DRenderer {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.minimapCanvas = minimapCanvas;
      this.mctx = minimapCanvas.getContext("2d");

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.94;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xcff3f9);
      this.scene.fog = new THREE.Fog(0xd8f4ec, 48, 108);

      this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 160);
      this.camTarget = new THREE.Vector3();
      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      this.roofFade = 1;
      this.animatedProps = { gears: [], flames: [], train: null, balloon: null, ducks: [], kites: [] };
      this.fossilMeshes = new Map();
      this.villagerMeshes = new Map();
      this.facilitySprites = new Map();
      this.facilityRing = null;
      this.approachRing = null;
      this.targetMarker = null;
      this.emoteSprite = null;
      this.activeEmoteKey = null;
      this.currentAvatarStyle = "explorer";

      this.setupLighting();
      this.buildSkyBackdrop();
      this.buildTerrainAndPaths();
      this.buildTreesAndFlowers();
      this.buildLandmarksAndBuildings();
      this.buildFacilities3D();
      this.buildCharacters();
      this.resize(window.innerWidth, window.innerHeight);
    }

    resize(w, h) {
      const aspect = w / Math.max(1, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = aspect;
      // 直向手機螢幕自動擴展垂直視角，避免建築與主角左右被裁切
      this.camera.fov = aspect < 1 ? Math.min(62, 40 / Math.max(0.64, aspect * 1.15)) : 40;
      this.camera.updateProjectionMatrix();
    }

    setupLighting() {
      const hemi = new THREE.HemisphereLight(0xfffbe8, 0x6cb85b, 0.65);
      this.scene.add(hemi);

      this.sunLight = new THREE.DirectionalLight(0xfff4d0, 0.84);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      const d = 28;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 80;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);
      this.scene.add(this.sunLight.target);
    }

    buildSkyBackdrop() {
      // 柔和的藍天白雲地平線氛圍環
      const skyGeo = new THREE.SphereGeometry(180, 24, 16);
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#6fd1ff");
      g.addColorStop(0.45, "#b7ecff");
      g.addColorStop(0.55, "#e2f8f1");
      g.addColorStop(1, "#98dd7e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 128);
      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
      sky.position.set(WORLD_WIDTH * S * 0.5, 0, WORLD_HEIGHT * S * 0.5);
      this.scene.add(sky);
    }

    buildTerrainAndPaths() {
      const grassTex = Textures3D.createGrassTexture();
      const stoneTex = Textures3D.createStonePathTexture();
      const asphaltTex = Textures3D.createAsphaltTexture();
      const bikeFillTex = Textures3D.createBikePathTexture(false);
      const woodTex = Textures3D.createWoodTexture();
      const waterTex = Textures3D.createWaterTexture();

      // 共用世界座標頂面 UV 計算，使縱橫路段在交會處紋理完全對齊、無任何圓形接頭貼片
      const tileWorldTopUV = (geom, tileU, tileV, centerX = 0, centerZ = 0, rotY = 0) => {
        const pos = geom.attributes.position;
        const norm = geom.attributes.normal;
        const uv = geom.attributes.uv;
        const cosA = Math.cos(rotY);
        const sinA = Math.sin(rotY);
        for (let i = 0; i < pos.count; i++) {
          if (norm.getY(i) > 0.9) {
            const lx = pos.getX(i);
            const lz = pos.getZ(i);
            const wx = centerX + lx * cosA + lz * sinA;
            const wz = centerZ - lx * sinA + lz * cosA;
            uv.setXY(i, wx / tileU, wz / tileV);
          }
        }
        uv.needsUpdate = true;
        return geom;
      };

      // 廣闊無邊際感草地（延伸到遠方地平線）
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(380, 300),
        new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(WORLD_WIDTH * S * 0.5, 0, WORLD_HEIGHT * S * 0.5);
      ground.receiveShadow = true;
      this.scene.add(ground);

      // 樹谷草原柔和日照大草坪（羽化漸層貼圖，與周圍草地自然融合無生硬接縫）
      const meadowTex = Textures3D.createMeadowTexture();
      const meadowPad = new THREE.Mesh(
        new THREE.PlaneGeometry(GRASSLAND_BOUNDS.w * S, GRASSLAND_BOUNDS.h * S),
        new THREE.MeshStandardMaterial({ map: meadowTex, transparent: true, roughness: 0.94, depthWrite: false })
      );
      meadowPad.rotation.x = -Math.PI / 2;
      meadowPad.position.set((GRASSLAND_BOUNDS.x + GRASSLAND_BOUNDS.w / 2) * S, 0.012, (GRASSLAND_BOUNDS.y + GRASSLAND_BOUNDS.h / 2) * S);
      meadowPad.receiveShadow = true;
      this.scene.add(meadowPad);

      // 統一規格：護緣路緣石 + 世界座標對齊鋪面（直角平順交會，徹底消除交叉口圓點）
      const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86 });
      const stoneCurbMat = mat(0xebe1cc, 0.92);
      const bikeFillMat = new THREE.MeshStandardMaterial({ map: bikeFillTex, roughness: 0.82 });
      const bikeCurbMat = mat(0xeedfc7, 0.9);
      const bikeStripeMat = mat(0xfffaf0, 0.72);
      const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 });
      const roadCurbMat = mat(0xcfd5da, 0.9);

      const addSurfaceSeg = (x1, y1, x2, y2, wPx, opts) => {
        const dx = (x2 - x1) * S;
        const dz = (y2 - y1) * S;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.01) return;
        const w = wPx * S;
        const len = dist + w;
        const cx = ((x1 + x2) * 0.5) * S;
        const cz = ((y1 + y2) * 0.5) * S;
        const ang = -Math.atan2(dz, dx);
        const horizBias = Math.abs(dx) >= Math.abs(dz) ? 0.00025 : 0;

        const curbW = w + opts.curbExtra;
        const curb = new THREE.Mesh(new THREE.BoxGeometry(len + opts.curbExtra, opts.curbH, curbW), opts.curbMat);
        curb.position.set(cx, opts.curbY + horizBias * 0.5, cz);
        curb.rotation.y = ang;
        curb.receiveShadow = true;
        this.scene.add(curb);

        const topGeom = tileWorldTopUV(new THREE.BoxGeometry(len, opts.topH, w), opts.tileU, opts.tileV, cx, cz, ang);
        const top = new THREE.Mesh(topGeom, opts.topMat);
        top.position.set(cx, opts.topY + horizBias, cz);
        top.rotation.y = ang;
        top.receiveShadow = true;
        this.scene.add(top);
      };

      const addPathSeg = (x1, y1, x2, y2, wPx = 76) =>
        addSurfaceSeg(x1, y1, x2, y2, wPx, {
          curbExtra: 0.28,
          curbH: 0.03,
          curbY: 0.015,
          curbMat: stoneCurbMat,
          topH: 0.042,
          topY: 0.025,
          topMat: stoneMat,
          tileU: 2.35,
          tileV: 2.35
        });

      const addBikeSeg = (x1, y1, x2, y2, wPx = 58) =>
        addSurfaceSeg(x1, y1, x2, y2, wPx, {
          curbExtra: 0.3,
          curbH: 0.03,
          curbY: 0.0155,
          curbMat: bikeCurbMat,
          topH: 0.042,
          topY: 0.0265,
          topMat: bikeFillMat,
          tileU: 2.6,
          tileV: 2.6
        });

      const addRoadSeg = (x1, y1, x2, y2, wPx = 110) =>
        addSurfaceSeg(x1, y1, x2, y2, wPx, {
          curbExtra: 0.42,
          curbH: 0.032,
          curbY: 0.016,
          curbMat: roadCurbMat,
          topH: 0.044,
          topY: 0.0275,
          topMat: roadMat,
          tileU: 3.4,
          tileV: 3.4
        });

      // 中心東路（南北向雙線柏油幹道 x=1380）與 中心路（東西向柏油路 y=1120，於中心東路T字交會，不再與公園石板路重疊）
      addRoadSeg(1380, 60, 1380, 1520, 118); // 中心東路
      addRoadSeg(740, 1120, 1380, 1120, 108); // 中心路（西側進入園區路口）

      // 中心東路南端圓形迴轉緩衝廣場（r=3.2m，中心正對南側生態步道）
      const turnCurb = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.5, 0.032, 28), roadCurbMat);
      turnCurb.position.set(1380 * S, 0.016, 1520 * S);
      turnCurb.receiveShadow = true;
      const turnPadGeom = tileWorldTopUV(new THREE.CylinderGeometry(3.15, 3.15, 0.045, 28), 3.4, 3.4, 1380 * S, 1520 * S, 0);
      const turnPad = new THREE.Mesh(turnPadGeom, roadMat);
      turnPad.position.set(1380 * S, 0.0282, 1520 * S);
      turnPad.receiveShadow = true;
      const turnRing = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.95, 28), mat(0xf1f3f5, 0.7));
      turnRing.rotation.x = -Math.PI / 2;
      turnRing.position.set(1380 * S, 0.0525, 1520 * S);
      this.scene.add(turnCurb, turnPad, turnRing);

      // 道路白色虛線中線與路口停止線
      for (let ry = 110; ry <= 1445; ry += 72) {
        if (Math.abs(ry - 1120) < 95 || Math.abs(ry - 1020) < 42) continue;
        addBox(this.scene, 0.14, 0.01, 1.4, 1380 * S, 0.052, ry * S, 0xf8f9fa, 0.7);
      }
      for (let rx = 795; rx <= 1250; rx += 72) {
        addBox(this.scene, 1.4, 0.01, 0.14, rx * S, 0.052, 1120 * S, 0xf8f9fa, 0.7);
      }

      // 園區石板步行道（對齊衛星圖真實動線，嚴格避開建築與柵欄）
      addPathSeg(1300, 1075, 1300, 440, 56); // 西側商店街沿懷舊餐廳東側直通太陽能停車場
      addPathSeg(1300, 680, 1180, 680, 56); // 懷舊餐廳前廣場步道
      addPathSeg(1300, 440, 1180, 440, 54); // 太陽能停車場入口步道
      addPathSeg(1300, 1075, 1030, 1075, 56); // 中心路北側商店街步道（經 7-11 前往音樂廳）
      addPathSeg(1030, 1075, 1030, 1016, 56);
      addPathSeg(1475, 1020, 1970, 1020, 72); // 跨過中心東路斑馬線至科學館南側廣場
      addPathSeg(1970, 1020, 1970, 820, 78); // 科學館大門正道
      addPathSeg(1690, 1020, 1690, 920, 64); // 戶外恐龍廣場步道
      addPathSeg(2445, 570, 2920, 570, 60); // 科學館東側門通往「樹谷草原」
      addPathSeg(2920, 570, 2920, 420, 58);
      addPathSeg(2920, 570, 2920, 740, 60); // 樹谷草原往南通往「樹谷農場北門」
      // 東側入園主軸石板步道：自中心東路東側斑馬線平順延伸入樹谷農場西門
      addPathSeg(1475, 1120, 2080, 1120, 72);
      addPathSeg(2080, 1120, 2520, 1105, 70);
      // 入口廣場銜接走道（確保從中心東路人行道與主軸步道皆可平順步入廣場）
      addPathSeg(1535, 1120, 1535, 1245, 62);
      addPathSeg(1470, 1245, 1535, 1245, 62);
      // 冒險體驗場聯絡道（科學館與農場南側，並與中心東路南端迴轉處對齊相接）
      addPathSeg(1920, 1120, 1920, 1660, 66);
      addPathSeg(2810, 1450, 2810, 1540, 62);
      addPathSeg(2810, 1540, 1380, 1540, 62);

      // 東西向園區專屬赤陶紅自行車聯絡道（轉角採直角邊線自動接續，不產生圓點貼片）
      const bikeSegs = [
        [740, 1120, 740, 1480, 58],
        [740, 1480, 560, 1480, 58],
        [560, 1480, 560, 1995, 58],
        [2520, 1105, 3520, 1105, 58],
        [3520, 1105, 3520, 1985, 56],
        [3520, 1985, 3745, 1985, 56]
      ];
      const bikeNodes = new Map();
      const regBikeNode = (x, y, dir, wPx) => {
        const key = `${x},${y}`;
        if (!bikeNodes.has(key)) bikeNodes.set(key, { x, y, dirs: new Set(), wPx });
        const n = bikeNodes.get(key);
        n.dirs.add(dir);
        if (wPx > n.wPx) n.wPx = wPx;
      };
      for (const [x1, y1, x2, y2, wPx] of bikeSegs) {
        addBikeSeg(x1, y1, x2, y2, wPx);
        const horiz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
        regBikeNode(x1, y1, horiz ? (x2 > x1 ? "E" : "W") : (y2 > y1 ? "S" : "N"), wPx);
        regBikeNode(x2, y2, horiz ? (x2 > x1 ? "W" : "E") : (y2 > y1 ? "N" : "S"), wPx);
      }
      // 自行車道兩側白色導引邊線（於轉角內縮對齊、外緣直角補齊）
      for (const [x1, y1, x2, y2, wPx] of bikeSegs) {
        const n1 = bikeNodes.get(`${x1},${y1}`);
        const n2 = bikeNodes.get(`${x2},${y2}`);
        const dx = (x2 - x1) * S;
        const dz = (y2 - y1) * S;
        const dist = Math.hypot(dx, dz);
        const half = wPx * S * 0.5;
        const startTrim = n1.dirs.size > 1 ? half - 0.18 : 0;
        const endTrim = n2.dirs.size > 1 ? half - 0.18 : 0;
        const lineLen = Math.max(0.1, dist - startTrim - endTrim);
        const shift = (startTrim - endTrim) * 0.5;
        const ang = -Math.atan2(dz, dx);
        const ux = dx / dist;
        const uz = dz / dist;
        const cx = ((x1 + x2) * 0.5) * S + ux * shift;
        const cz = ((y1 + y2) * 0.5) * S + uz * shift;
        const sideOffset = half - 0.14;
        for (const sign of [-1, 1]) {
          const line = new THREE.Mesh(new THREE.BoxGeometry(lineLen, 0.008, 0.08), bikeStripeMat);
          line.position.set(cx - uz * sign * sideOffset, 0.049, cz + ux * sign * sideOffset);
          line.rotation.y = ang;
          this.scene.add(line);
        }
      }
      for (const node of bikeNodes.values()) {
        if (node.dirs.size < 2) continue;
        const half = node.wPx * S * 0.5;
        const cx = node.x * S;
        const cz = node.y * S;
        const edgeOffset = half - 0.14;
        const barLen = node.wPx * S - 0.2;
        if (!node.dirs.has("N")) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.008, 0.08), bikeStripeMat);
          b.position.set(cx, 0.0492, cz - edgeOffset);
          this.scene.add(b);
        }
        if (!node.dirs.has("S")) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.008, 0.08), bikeStripeMat);
          b.position.set(cx, 0.0492, cz + edgeOffset);
          this.scene.add(b);
        }
        if (!node.dirs.has("W")) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, barLen), bikeStripeMat);
          b.position.set(cx - edgeOffset, 0.0492, cz);
          this.scene.add(b);
        }
        if (!node.dirs.has("E")) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, barLen), bikeStripeMat);
          b.position.set(cx + edgeOffset, 0.0492, cz);
          this.scene.add(b);
        }
      }

      // 延伸支線步道串聯西北綠能區、東北苗圃溫室與南側生態林帶（南線從 中心東路(1380,1520) 正中央順暢接出）
      addPathSeg(740, 1120, 740, 880, 48);
      addPathSeg(740, 880, 615, 880, 48);
      addPathSeg(615, 880, 615, 450, 48);
      addPathSeg(615, 450, 550, 450, 48);
      addPathSeg(740, 1480, 840, 1515, 44);
      addPathSeg(3520, 1105, 3520, 550, 50);
      addPathSeg(3520, 550, 3684, 550, 50);
      addPathSeg(3520, 1438, 3630, 1438, 44);
      addPathSeg(1380, 1520, 1380, 2030, 54);
      addPathSeg(1380, 2030, 1430, 2030, 52);
      addPathSeg(1430, 2030, 1430, 2170, 50);
      addPathSeg(1430, 2170, 1401, 2170, 50);
      addPathSeg(2498, 2120, 2498, 2290, 46);

      // 樹谷樂園東南角入口迎賓廣場 + 樹谷太陽徽章（移至中心東路×中心路東南人行角 (1535,1245)，不再壓蓋柏油十字路口）
      const plazaCurb = new THREE.Mesh(new THREE.CylinderGeometry(4.02, 4.08, 0.032, 32), stoneCurbMat);
      plazaCurb.position.set(1535 * S, 0.016, 1245 * S);
      plazaCurb.receiveShadow = true;
      const plazaGeom = tileWorldTopUV(new THREE.CylinderGeometry(3.8, 3.85, 0.044, 32), 2.35, 2.35, 1535 * S, 1245 * S, 0);
      const plaza = new THREE.Mesh(plazaGeom, stoneMat);
      plaza.position.set(1535 * S, 0.0265, 1245 * S);
      plaza.receiveShadow = true;
      this.scene.add(plazaCurb, plaza);

      const emblemOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.01, 24), mat(0xfff8e1));
      emblemOuter.position.set(1535 * S, 0.051, 1245 * S);
      const emblemInner = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.01, 24), mat(0x58ba6d));
      emblemInner.position.set(1535 * S, 0.053, 1245 * S);
      const emblemCore = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.01, 18), mat(0xffd43b));
      emblemCore.position.set(1535 * S, 0.055, 1245 * S);
      this.scene.add(emblemOuter, emblemInner, emblemCore);

      // 路口行人穿越斑馬線（北：科學館南步道、南：入口迎賓廣場、西：中心路、東：入園主步道）
      for (let cx = -36; cx <= 36; cx += 18) {
        addBox(this.scene, 0.34, 0.01, 1.45, (1380 + cx) * S, 0.052, 1020 * S, 0xfffdf6, 0.7);
        addBox(this.scene, 0.34, 0.01, 1.45, (1380 + cx) * S, 0.052, 1235 * S, 0xfffdf6, 0.7);
      }
      for (let cz = -32; cz <= 32; cz += 16) {
        addBox(this.scene, 1.45, 0.01, 0.32, 1300 * S, 0.052, (1120 + cz) * S, 0xfffdf6, 0.7);
        addBox(this.scene, 1.3, 0.01, 0.32, 1428 * S, 0.052, (1120 + cz) * S, 0xfffdf6, 0.7);
      }

      // 服務中心旁「園區單車驛站」＋ 里程指示牌（象徵遠距雙湖需騎車或長距散步）
      const bikeStation = new THREE.Group();
      bikeStation.position.set(1065 * S, 0, 1045 * S);
      addBox(bikeStation, 2.2, 0.08, 1.1, 0, 0.04, 0, 0xd8cfc0);
      for (const [bx, bCol] of [[-0.55, 0x4fb872], [0.55, 0x4dabf7]]) {
        for (const wz of [-0.36, 0.36]) {
          const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 14), mat(0x2b2d42));
          wheel.rotation.y = Math.PI / 2;
          wheel.position.set(bx, 0.28, wz);
          bikeStation.add(wheel);
        }
        addBox(bikeStation, 0.08, 0.08, 0.72, bx, 0.45, 0, bCol);
        addBox(bikeStation, 0.32, 0.06, 0.06, bx, 0.65, 0.32, 0x2b2d42);
      }
      this.scene.add(bikeStation);

      for (const [sx, sz, col] of [[1475, 1210, 0x4fb872], [625, 1930, 0x4dabf7], [3575, 1930, 0xf4a261]]) {
        addBox(this.scene, 0.14, 1.45, 0.14, sx * S, 0.72, sz * S, 0x8a5a2b);
        addBox(this.scene, 1.05, 0.38, 0.1, sx * S, 1.25, sz * S, col);
      }

      // 西側遠距：風之谷「曼陀林湖」（琴身圓湖＋右側漸細琴頸砂岸與水域＋曼陀林橋＋公共藝術）
      const mBodyShore = new THREE.Mesh(new THREE.CylinderGeometry(8.3, 8.6, 0.04, 32), mat(0xebdab4, 0.95));
      mBodyShore.scale.set(1, 1, 0.76);
      mBodyShore.position.set(425 * S, 0.02, 2180 * S);
      mBodyShore.receiveShadow = true;
      const mNeckShore = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.6, 0.04, 24), mat(0xebdab4, 0.95));
      mNeckShore.scale.set(1, 1, 0.65);
      mNeckShore.position.set(630 * S, 0.02, 2180 * S);
      mNeckShore.receiveShadow = true;
      this.scene.add(mBodyShore, mNeckShore);

      const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.25, metalness: 0.08 });
      const mBodyWater = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.05, 32), waterMat);
      mBodyWater.scale.set(1, 1, 0.76);
      mBodyWater.position.set(425 * S, 0.03, 2180 * S);
      mBodyWater.receiveShadow = true;
      const mNeckWater = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.05, 24), waterMat);
      mNeckWater.scale.set(1, 1, 0.65);
      mNeckWater.position.set(630 * S, 0.03, 2180 * S);
      mNeckWater.receiveShadow = true;
      this.scene.add(mBodyWater, mNeckWater);

      // 跨越曼陀林湖的木造「曼陀林橋」與橋頭暖燈柱
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.26, 12.2),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      bridgeDeck.position.set(560 * S, 0.16, 2178 * S);
      bridgeDeck.castShadow = true;
      bridgeDeck.receiveShadow = true;
      this.scene.add(bridgeDeck);
      for (const rx of [532 * S, 588 * S]) {
        addBox(this.scene, 0.14, 0.62, 12.0, rx, 0.48, 2178 * S, 0xfff8e7);
      }
      for (const lx of [528, 592]) {
        for (const lz of [2035, 2320]) {
          addBox(this.scene, 0.22, 0.88, 0.22, lx * S, 0.46, lz * S, 0x8a5c32);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe47a }));
          bulb.position.set(lx * S, 0.98, lz * S);
          this.scene.add(bulb);
        }
      }

      // 風之谷草地公共藝術（「生命之泉／風動雙環雕塑」）
      const artGroup = new THREE.Group();
      artGroup.position.set(330 * S, 0, 1950 * S);
      const artBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.26, 20), mat(0xd8cfc0));
      artBase.position.y = 0.13;
      const artPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.85, 12), mat(0x5ba4bd, 0.35));
      artPillar.position.y = 1.1;
      const artRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.1, 10, 24), mat(0xffd43b, 0.3));
      artRing1.position.y = 2.05;
      const artRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 20), mat(0x4fb872, 0.35));
      artRing2.rotation.y = Math.PI / 2;
      artRing2.position.y = 2.05;
      artGroup.add(artBase, artPillar, artRing1, artRing2);
      this.scene.add(artGroup);

      // 東側遠距：樹之谷「瘦砂湖」大型生態湖泊（與風之谷同級的大型滯洪湖泊＋觀景木棧橋＋荷葉）
      const sShore = new THREE.Mesh(new THREE.CylinderGeometry(11.3, 11.7, 0.04, 36), mat(0xebdab4, 0.95));
      sShore.scale.set(1, 1, 0.7);
      sShore.position.set(3800 * S, 0.02, 2245 * S);
      sShore.receiveShadow = true;
      const sLake = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.05, 36), waterMat);
      sLake.scale.set(1, 1, 0.7);
      sLake.position.set(3800 * S, 0.03, 2245 * S);
      sLake.receiveShadow = true;
      this.scene.add(sShore, sLake);

      // 瘦砂湖北岸觀景木棧橋與暖燈柱
      const sPier = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.28, 4.6),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      sPier.position.set(3745 * S, 0.15, 2068 * S);
      sPier.castShadow = true;
      sPier.receiveShadow = true;
      this.scene.add(sPier);
      for (const lx of [3712, 3778]) {
        addBox(this.scene, 0.22, 0.88, 0.22, lx * S, 0.46, 2025 * S, 0x8a5c32);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe47a }));
        bulb.position.set(lx * S, 0.98, 2025 * S);
        this.scene.add(bulb);
      }

      for (const [px, pz] of [[3670, 2205], [3910, 2270], [3795, 2335]]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 14, 1, false, 0.2, Math.PI * 1.85), mat(0x3fb950));
        pad.position.set(px * S, 0.06, pz * S);
        this.scene.add(pad);
      }

      // 雙湖白色水鴨（曼陀林湖 2 隻 + 瘦砂湖 2 隻）
      for (const [dx, dz] of [[420, 2155], [640, 2190], [3720, 2235], [3875, 2205]]) {
        const duck = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), mat(0xffffff));
        body.scale.set(1.2, 0.75, 0.9);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), mat(0xffffff));
        head.position.set(0.28, 0.24, 0);
        const bill = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), mat(0xff922b));
        bill.rotation.z = -Math.PI / 2;
        bill.position.set(0.48, 0.22, 0);
        duck.add(body, head, bill);
        duck.position.set(dx * S, 0.16, dz * S);
        this.scene.add(duck);
        this.animatedProps.ducks.push({ mesh: duck, baseX: dx * S, baseZ: dz * S });
      }
    }

    buildTreesAndFlowers() {
      // 遠方地平線邊緣的森林背景樹群（營造無邊際森林氛圍）
      const bgTreeGroup = new THREE.Group();
      for (let i = 0; i < 58; i++) {
        const tx = -8 + (i * 3.1);
        this.createTreeMesh(bgTreeGroup, tx, -2.5 - (i % 3) * 1.4, "oak", null, 1.1);
      }
      this.scene.add(bgTreeGroup);

      // 世界內樹木
      for (const t of TREES) {
        this.createTreeMesh(this.scene, t.x * S, t.y * S, t.kind, t.fruit, t.scale);
      }

      // 花叢
      for (const f of FLOWERS) {
        const g = new THREE.Group();
        g.position.set(f.x * S, 0, f.y * S);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.1, 8), mat(0x5cb568));
        base.position.y = 0.05;
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mat(new THREE.Color(f.color).getHex()));
        blossom.scale.set(1.1, 0.65, 1.1);
        blossom.position.y = 0.14;
        g.add(base, blossom);
        this.scene.add(g);
      }
    }

    createTreeMesh(parent, x, z, kind, fruit, scale = 1) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.65, 10), mat(0x91623d, 0.88));
      trunk.position.y = 0.82;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);

      const pal =
        kind === "sakura"
          ? [0xf9acc7, 0xe884a8]
          : kind === "golden"
          ? [0xf8ce52, 0xe2a422]
          : [0x54c66e, 0x3ea357];

      // 立體多層圓潤蓬鬆樹冠
      for (const [cx, cy, cz, r, col] of [
        [0, 2.35, 0, 1.32, pal[1]],
        [-0.55, 2.0, 0.4, 0.92, pal[0]],
        [0.55, 2.05, -0.3, 0.92, pal[0]],
        [0, 2.95, 0.15, 1.05, pal[0]]
      ]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat(col, 0.82));
        leaf.position.set(cx, cy, cz);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        g.add(leaf);
      }

      if (fruit) {
        const fCol = fruit === "apple" ? 0xff5a5a : 0xff9f38;
        for (const [fx, fy, fz] of [[-0.65, 2.1, 0.95], [0.6, 2.2, 0.88], [0.05, 2.8, 0.95]]) {
          const fr = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), mat(fCol, 0.4));
          fr.position.set(fx, fy, fz);
          fr.castShadow = true;
          g.add(fr);
        }
      }

      parent.add(g);
    }

    buildLandmarksAndBuildings() {
      const brickTex = Textures3D.createBrickTexture();
      const woodTex = Textures3D.createWoodTexture();

      // 1. 園區木頭公告欄 + 廣場木長椅 + 小營火
      const board = new THREE.Group();
      board.position.set(1605 * S, 0, 1175 * S);
      addBox(board, 0.22, 1.2, 0.22, -0.8, 0.6, 0, 0x8a5a2b);
      addBox(board, 0.22, 1.2, 0.22, 0.8, 0.6, 0, 0x8a5a2b);
      addBox(board, 2.2, 1.4, 0.22, 0, 1.5, 0, 0xcf9860);
      addBox(board, 1.9, 1.1, 0.25, 0, 1.5, 0.02, 0xf4e3c0);
      addBox(board, 0.6, 0.6, 0.04, -0.45, 1.55, 0.16, 0xfffdf4);
      addBox(board, 0.5, 0.5, 0.04, 0.42, 1.48, 0.16, 0xffd166);
      addBox(board, 2.35, 0.16, 0.34, 0, 2.24, 0, 0x58ba6d);
      this.scene.add(board);

      // 廣場與林道區木長椅
      for (const [bx, bz] of [[1520, 1315], [1120, 745], [625, 1955], [3620, 1965], [600, 815], [3625, 620], [1440, 2170], [2575, 2270]]) {
        const bench = new THREE.Group();
        bench.position.set(bx * S, 0, bz * S);
        addBox(bench, 1.7, 0.2, 0.72, 0, 0.45, 0, 0xc88f56);
        addBox(bench, 0.18, 0.45, 0.6, -0.65, 0.22, 0, 0x8a5a2b);
        addBox(bench, 0.18, 0.45, 0.6, 0.65, 0.22, 0, 0x8a5a2b);
        addBox(bench, 1.7, 0.45, 0.14, 0, 0.76, -0.3, 0xdba66e);
        this.scene.add(bench);
      }

      // 廣場旁小營火＋木頭圓凳
      const camp = new THREE.Group();
      camp.position.set(1665 * S, 0, 1295 * S);
      for (let a = 0; a < 5; a++) {
        const ang = (a * Math.PI * 2) / 5;
        const log = addBox(camp, 0.65, 0.14, 0.14, Math.cos(ang) * 0.22, 0.1, Math.sin(ang) * 0.22, 0x8a5a2b);
        log.rotation.y = ang;
      }
      const cFlame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 8), mat(0xff7b29, 0.3, { emissive: 0xff5500, emissiveIntensity: 0.7 }));
      cFlame.position.y = 0.4;
      camp.add(cFlame);
      this.animatedProps.flames.push(cFlame);
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.45, 12), mat(0xa87448));
      stump.position.set(1.05, 0.22, 0.1);
      stump.castShadow = true;
      camp.add(stump);
      this.scene.add(camp);

      // 2. 中心東路西側：服務中心停車場（太陽能棚＋EVOASIS充電站）＋ 懷舊餐廳半圓草皮中庭 ＋ 音樂廳 ＋ 7-ELEVEN 門市
      const pk = PARKING_LOT_RECT;
      const pkGroup = new THREE.Group();
      pkGroup.position.set((pk.x + pk.w / 2) * S, 0, (pk.y + pk.h / 2) * S);
      addBox(pkGroup, pk.w * S, 0.04, pk.h * S, 0, 0.02, 0, 0x495057, 0.9);
      for (const px of [-4.2, 0, 4.2]) {
        // 太陽能光電停車棚架
        addBox(pkGroup, 0.22, 1.7, 0.22, px, 0.85, -1.8, 0xadb5bd);
        addBox(pkGroup, 0.22, 1.7, 0.22, px, 0.85, 1.8, 0xadb5bd);
        const solarRoof = addBox(pkGroup, 3.4, 0.12, 4.6, px, 1.75, 0, 0x1d3557, 0.35);
        solarRoof.rotation.x = 0.14;
      }
      // EVOASIS 綠色電動車充電樁
      addBox(pkGroup, 0.55, 1.35, 0.38, 5.8, 0.68, 3.8, 0x38d9a9);
      addBox(pkGroup, 0.35, 0.28, 0.06, 5.8, 0.95, 4.0, 0xfffdf4);
      this.scene.add(pkGroup);

      // 懷舊餐廳南側「半圓草皮中庭＋弧形長廊」（衛星圖招牌地標）
      const atriumLawn = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.05, 24), mat(0x74c661, 0.9));
      atriumLawn.position.set(1125 * S, 0.03, 720 * S);
      this.scene.add(atriumLawn);
      for (let a = 0; a < 7; a++) {
        const ang = (a / 6) * Math.PI;
        const ax = 1125 * S - Math.cos(ang) * 4.1;
        const az = 720 * S + Math.sin(ang) * 3.8;
        const seg = addBox(this.scene, 1.45, 1.4, 0.75, ax, 0.7, az, 0xbc533e, 0.8);
        seg.rotation.y = ang - Math.PI / 2;
      }

      // 7-ELEVEN 樹谷門市（中心路 × 中心東路西北角：白牆＋橘綠紅招牌條紋）
      const sv = SEVEN_ELEVEN_RECT;
      const svGroup = new THREE.Group();
      svGroup.position.set((sv.x + sv.w / 2) * S, 0, (sv.y + sv.h / 2) * S);
      const svW = sv.w * S;
      const svD = sv.h * S;
      addBox(svGroup, svW, 2.0, svD, 0, 1.0, 0, 0xfffdf6, 0.75);
      addBox(svGroup, svW * 0.72, 1.15, 0.12, 0, 0.72, svD * 0.5 + 0.02, 0x9cd8eb, 0.25);
      addBox(svGroup, svW + 0.2, 0.18, svD + 0.2, 0, 1.72, 0, 0xf26419);
      addBox(svGroup, svW + 0.22, 0.14, svD + 0.22, 0, 1.9, 0, 0x2b9348);
      addBox(svGroup, svW + 0.22, 0.14, svD + 0.22, 0, 2.06, 0, 0xe63946);
      this.scene.add(svGroup);

      // 服務中心・樹谷音樂廳（中心路 8 號暗紅屋頂大禮堂）
      const sc = SERVICE_CENTER_RECT;
      const scGroup = new THREE.Group();
      scGroup.position.set((sc.x + sc.w / 2) * S, 0, (sc.y + sc.h / 2) * S);
      const scW = sc.w * S;
      const scD = sc.h * S;
      addBox(scGroup, scW, 2.4, scD, 0, 1.2, 0, 0xfcf8ee, 0.75);
      addBox(scGroup, scW * 0.85, 1.4, 0.15, 0, 1.1, scD * 0.5, 0x9fd8eb, 0.25);
      addBox(scGroup, 1.2, 1.7, 0.2, 0, 0.85, scD * 0.5 + 0.02, 0x5ba4bd, 0.25);
      const scRoof = new THREE.Mesh(new THREE.ConeGeometry(scW * 0.68, 1.6, 4), mat(0x7c3e45, 0.72));
      scRoof.rotation.y = Math.PI / 4;
      scRoof.scale.set(1.1, 1, 0.88);
      scRoof.position.set(0, 3.15, 0);
      scRoof.castShadow = true;
      scGroup.add(scRoof);
      this.scene.add(scGroup);

      // 3. 樹谷懷舊餐廳 & 親子烘焙坊（紅磚斜屋頂＋暖窗＋小紅燈籠）
      const rr = RESTAURANT_RECT;
      const rrGroup = new THREE.Group();
      rrGroup.position.set((rr.x + rr.w / 2) * S, 0, (rr.y + rr.h / 2) * S);
      const rrW = rr.w * S;
      const rrD = rr.h * S;
      const brickBody = new THREE.Mesh(
        new THREE.BoxGeometry(rrW, 2.3, rrD),
        new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 })
      );
      brickBody.position.y = 1.15;
      brickBody.castShadow = true;
      brickBody.receiveShadow = true;
      rrGroup.add(brickBody);
      // 暖光窗戶
      for (const wx of [-rrW * 0.3, rrW * 0.3]) {
        addBox(rrGroup, 1.2, 0.95, 0.12, wx, 1.3, rrD * 0.5 + 0.02, 0xffe8a3, 0.3);
      }
      // 紅瓦屋頂
      const rrRoof = new THREE.Mesh(new THREE.ConeGeometry(rrW * 0.72, 1.6, 4), mat(0xbc533e, 0.8));
      rrRoof.rotation.y = Math.PI / 4;
      rrRoof.scale.set(1.15, 1, 0.85);
      rrRoof.position.y = 3.05;
      rrRoof.castShadow = true;
      rrGroup.add(rrRoof);
      this.scene.add(rrGroup);

      // 3.5 樹之谷・瘦砂生態中心歐式森林小屋（半木構白牆＋尖頂紅褐屋瓦＋煙囪＋窗台花槽）
      const tc = TREE_VALLEY_COTTAGE_RECT;
      const tcGroup = new THREE.Group();
      tcGroup.position.set((tc.x + tc.w / 2) * S, 0, (tc.y + tc.h / 2) * S);
      const tcW = tc.w * S;
      const tcD = tc.h * S;
      addBox(tcGroup, tcW, 2.0, tcD, 0, 1.0, 0, 0xfff8ea, 0.8);
      // 歐式半木構木條裝飾與木門
      for (const bx of [-tcW * 0.42, 0, tcW * 0.42]) {
        addBox(tcGroup, 0.16, 2.02, tcD + 0.06, bx, 1.0, 0, 0x7c4d2b);
      }
      addBox(tcGroup, tcW + 0.08, 0.16, tcD + 0.08, 0, 1.95, 0, 0x7c4d2b);
      addBox(tcGroup, 0.85, 1.35, 0.12, 0, 0.68, tcD * 0.5 + 0.03, 0x8a5a2b);
      for (const wx of [-tcW * 0.28, tcW * 0.28]) {
        addBox(tcGroup, 0.78, 0.68, 0.1, wx, 1.18, tcD * 0.5 + 0.03, 0xffe8a3, 0.3);
        addBox(tcGroup, 0.88, 0.2, 0.24, wx, 0.72, tcD * 0.5 + 0.1, 0x52b768);
      }
      const tcRoof = new THREE.Mesh(new THREE.ConeGeometry(tcW * 0.76, 1.75, 4), mat(0x9b4d38, 0.78));
      tcRoof.rotation.y = Math.PI / 4;
      tcRoof.scale.set(1.08, 1, 0.82);
      tcRoof.position.y = 2.86;
      tcRoof.castShadow = true;
      const chimney = addBox(tcGroup, 0.42, 1.0, 0.42, tcW * 0.25, 3.05, -0.2, 0xa83b24);
      tcGroup.add(tcRoof, chimney);
      this.scene.add(tcGroup);

      // 3.6 空曠區域景觀建築與林間休憩涼亭（西北綠能館舍、東北苗圃溫室、南側生態工作站、4 座木涼亭）
      for (const db of DECOR_BUILDINGS) {
        const dg = new THREE.Group();
        const cx = (db.x + db.w / 2) * S;
        const cz = (db.y + db.h / 2) * S;
        const dw = db.w * S;
        const dd = db.h * S;
        dg.position.set(cx, 0, cz);

        if (db.kind === "eco_tech") {
          addBox(dg, dw, 2.5, dd, 0, 1.25, 0, 0xf8f9fa, 0.72);
          addBox(dg, dw * 0.84, 1.45, 0.16, 0, 1.3, dd * 0.5, 0x8ecae6, 0.2);
          addBox(dg, dw + 0.3, 0.2, dd + 0.3, 0, 2.55, 0, 0x457b9d, 0.6);
          for (const sx of [-2.4, 0, 2.4]) {
            const sp = addBox(dg, 1.9, 0.1, 3.1, sx, 2.74, 0, 0x1d3557, 0.35);
            sp.rotation.x = 0.14;
          }
        } else if (db.kind === "nursery") {
          // 樹谷生態苗圃溫室（半透明玻璃拱頂＋木框花架＋綠苗植栽）
          addBox(dg, dw, 0.55, dd, 0, 0.28, 0, 0xc89662, 0.8);
          const ghGlass = new THREE.Mesh(
            new THREE.BoxGeometry(dw - 0.25, 1.85, dd - 0.25),
            new THREE.MeshStandardMaterial({ color: 0xd8f3dc, roughness: 0.2, transparent: true, opacity: 0.58 })
          );
          ghGlass.position.y = 1.45;
          const ghRoof = new THREE.Mesh(
            new THREE.CylinderGeometry(dd * 0.52, dd * 0.52, dw, 14, 1, false, 0, Math.PI),
            new THREE.MeshStandardMaterial({ color: 0xb7e4c7, roughness: 0.25, transparent: true, opacity: 0.65 })
          );
          ghRoof.rotation.z = Math.PI / 2;
          ghRoof.rotation.y = Math.PI / 2;
          ghRoof.scale.set(0.42, 1, 1);
          ghRoof.position.y = 2.38;
          dg.add(ghGlass, ghRoof);
          // 溫室前小苗木花槽
          addBox(dg, 2.2, 0.35, 0.65, -1.6, 0.18, dd * 0.5 + 0.6, 0x9c6644);
          addBox(dg, 2.0, 0.22, 0.48, -1.6, 0.4, dd * 0.5 + 0.6, 0x52b788);
        } else if (db.kind === "eco_cabin") {
          addBox(dg, dw, 1.9, dd, 0, 0.95, 0, 0xdeb37e, 0.8);
          addBox(dg, 0.9, 1.3, 0.12, 0, 0.65, dd * 0.5 + 0.02, 0x7c4d2b);
          for (const wx of [-dw * 0.28, dw * 0.28]) {
            addBox(dg, 0.8, 0.68, 0.1, wx, 1.15, dd * 0.5 + 0.02, 0xffe8a3, 0.3);
          }
          const cRoof = new THREE.Mesh(new THREE.ConeGeometry(dw * 0.72, 1.5, 4), mat(0x52796f, 0.78));
          cRoof.rotation.y = Math.PI / 4;
          cRoof.scale.set(1.1, 1, 0.85);
          cRoof.position.y = 2.65;
          cRoof.castShadow = true;
          dg.add(cRoof);
        } else {
          // 園區木造休憩涼亭（石階底座＋四木柱＋木長凳＋尖頂涼亭屋簷）
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.25, 0.18, 8), mat(0xd8cfc0, 0.9));
          pad.position.y = 0.09;
          dg.add(pad);
          for (const [px, pz] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) {
            addBox(dg, 0.2, 2.1, 0.2, px, 1.15, pz, 0x8a5a2b);
          }
          addBox(dg, 1.6, 0.14, 0.52, 0, 0.45, -0.75, 0xc88f56);
          const gRoof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.25, 8), mat(0x6b8e4e, 0.78));
          gRoof.position.y = 2.8;
          gRoof.castShadow = true;
          dg.add(gRoof);
        }
        this.scene.add(dg);
      }

      // 4. 樹谷生活科學館（外牆 + 室內地板 + 玻璃天窗屋頂可平滑開啟）
      const m = MUSEUM_BOUNDS;
      const mw = m.w * S;
      const md = m.h * S;
      const mx = (m.x + m.w / 2) * S;
      const mz = (m.y + m.h / 2) * S;

      // 展廳室內地板
      addBox(this.scene, mw - 0.6, 0.08, md - 0.6, mx, 0.04, mz, 0xf7efe0, 0.85);
      // A廳深石板博物館地磚 / B廳深靛藍夜空地 / C廳石板小鎮地 / 特展深綠地
      addBox(this.scene, 305 * S, 0.09, 390 * S, (m.x + 170) * S, 0.05, (m.y + 215) * S, 0x2f3b4d, 0.8);
      addBox(this.scene, 230 * S, 0.095, 250 * S, (m.x + 170) * S, 0.054, (m.y + 245) * S, 0x6e282d, 0.85);
      addBox(this.scene, 305 * S, 0.09, 390 * S, (m.x + 485) * S, 0.05, (m.y + 215) * S, 0x262e52, 0.85);
      addBox(this.scene, 305 * S, 0.09, 390 * S, (m.x + 810) * S, 0.05, (m.y + 215) * S, 0xe8e2d6, 0.85);
      addBox(this.scene, 305 * S, 0.09, 225 * S, (m.x + 810) * S, 0.05, (m.y + 545) * S, 0x263d38, 0.85);

      // 科學館立體牆段（留出南正門與東側門！）
      for (const seg of MUSEUM_WALL_SEGMENTS) {
        const isInterior = seg.w === 18;
        addBox(
          this.scene,
          seg.w * S,
          isInterior ? 2.4 : 3.2,
          seg.h * S,
          (seg.x + seg.w / 2) * S,
          isInterior ? 1.2 : 1.6,
          (seg.y + seg.h / 2) * S,
          isInterior ? 0xcab693 : 0xf4ede0,
          0.78
        );
      }

      // 科學館南面外觀細節：石階、玻璃大門、博物館立柱、展覽旗幟與窗戶
      const southZ = 820 * S + 0.05;
      addBox(this.scene, 8.0, 0.22, 1.6, 1970 * S, 0.11, southZ + 0.5, 0xe2d5be);
      addBox(this.scene, 6.2, 2.7, 0.25, 1970 * S, 1.35, southZ - 0.5, 0x8fd3e8, 0.25);
      for (const px of [1880, 2060]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 3.2, 14), mat(0xe8dcc6));
        col.position.set(px * S, 1.6, southZ + 0.25);
        col.castShadow = true;
        this.scene.add(col);
      }
      // 旗幟掛布與正面窗戶
      for (const wx of [1590, 1710, 2230, 2350]) {
        addBox(this.scene, 2.1, 1.45, 0.15, wx * S, 1.75, southZ - 0.1, 0x9cd8eb, 0.25);
        addBox(this.scene, 2.3, 0.2, 0.25, wx * S, 0.98, southZ - 0.05, 0xcab693);
      }
      for (const [bx, bCol] of [[1835, 0xe66f51], [2105, 0x4fb872]]) {
        addBox(this.scene, 1.15, 2.05, 0.12, bx * S, 1.8, southZ + 0.05, bCol);
      }

      // 科學館屋頂群組（走進去時平滑升起並淡出，含衛星圖招牌屋頂太陽能光電板！）
      this.museumRoofGroup = new THREE.Group();
      this.museumRoofGroup.position.set(mx, 3.2, mz);
      this.museumRoofMats = [];
      const roofBaseMat = new THREE.MeshStandardMaterial({ color: 0x4b7c89, roughness: 0.72, transparent: true, opacity: 0.98 });
      const roofTopMat = new THREE.MeshStandardMaterial({ color: 0x6ca1af, roughness: 0.68, transparent: true, opacity: 0.98 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xc9f2fc, roughness: 0.2, transparent: true, opacity: 0.72 });
      const solarRoofMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.35, transparent: true, opacity: 0.95 });
      this.museumRoofMats.push(roofBaseMat, roofTopMat, glassMat, solarRoofMat);

      const rBase = new THREE.Mesh(new THREE.BoxGeometry(mw + 1.0, 0.45, md + 0.6), roofBaseMat);
      rBase.position.y = 0.22;
      rBase.castShadow = true;
      const rTop = new THREE.Mesh(new THREE.BoxGeometry(mw - 2.4, 0.7, md - 3.2), roofTopMat);
      rTop.position.y = 0.78;
      rTop.castShadow = true;
      this.museumRoofGroup.add(rBase, rTop);

      for (const sx of [-10.5, 0, 10.5]) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), glassMat);
        dome.scale.set(1.2, 0.65, 1.0);
        dome.position.set(sx, 1.05, -2.2);
        const sArray = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 4.4), solarRoofMat);
        sArray.position.set(sx, 1.18, 4.5);
        this.museumRoofGroup.add(dome, sArray);
      }
      this.scene.add(this.museumRoofGroup);

      // 5. 樹谷農場木柵欄與開放迎賓拱門（西門接中心路步道、北門通往樹谷草原！）
      for (const seg of FARM_FENCE_SEGMENTS) {
        const fw = seg.w * S;
        const fd = seg.h * S;
        const fx = (seg.x + seg.w / 2) * S;
        const fz = (seg.y + seg.h / 2) * S;
        addBox(this.scene, fw, 0.72, fd, fx, 0.45, fz, 0xb8763e);
        const count = Math.max(2, Math.floor(Math.max(fw, fd) / 1.8));
        for (let i = 0; i <= count; i++) {
          const t = i / count - 0.5;
          const px = fw > fd ? fx + t * fw : fx;
          const pz = fd > fw ? fz + t * fd : fz;
          addBox(this.scene, 0.3, 1.08, 0.3, px, 0.54, pz, 0x7d4b23);
        }
      }

      // 農場西大門與東大門木頭迎賓拱門 + 彩旗
      for (const gx of [2520, 3391]) {
        const gateX = gx * S;
        const gateZ = 1105 * S;
        addBox(this.scene, 0.45, 2.8, 0.45, gateX, 1.4, 1030 * S, 0x9c6644);
        addBox(this.scene, 0.45, 2.8, 0.45, gateX, 1.4, 1180 * S, 0x9c6644);
        addBox(this.scene, 0.5, 0.45, 6.8, gateX, 2.75, gateZ, 0xb8824c);
        const bannerCols = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x51cf66, 0xff922b];
        for (let i = 0; i < 5; i++) {
          const flag = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 3), mat(bannerCols[i]));
          flag.rotation.x = Math.PI;
          flag.position.set(gateX, 2.35, (1048 + i * 28) * S);
          this.scene.add(flag);
        }
      }

      // 公園與環湖自行車道路燈
      for (const [lx, ly] of [[1310, 995], [1450, 995], [1740, 1065], [2240, 1065], [2920, 680], [740, 1345], [3520, 1580]]) {
        addBox(this.scene, 0.16, 2.2, 0.16, lx * S, 1.1, ly * S, 0x48545e);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffecad }));
        lamp.position.set(lx * S, 2.3, ly * S);
        this.scene.add(lamp);
      }

      // 可挖掘 3D 考古小沙堆化石點
      for (const spot of FOSSIL_SPOTS) {
        const fg = new THREE.Group();
        fg.position.set(spot.x * S, 0.04, spot.y * S);
        const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.14, 14), mat(0xd8b279));
        mound.position.y = 0.05;
        const fossilBit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 6, 12), mat(0xfff8e7));
        fossilBit.rotation.x = Math.PI / 2.6;
        fossilBit.position.set(0.06, 0.11, 0.05);
        const stake = addBox(fg, 0.05, 0.38, 0.05, -0.26, 0.2, -0.14, 0x8a5a2b);
        const markerFlag = addBox(fg, 0.18, 0.12, 0.04, -0.17, 0.34, -0.14, 0xff9f1c);
        fg.add(mound, fossilBit, stake, markerFlag);
        this.scene.add(fg);
        this.fossilMeshes.set(spot.id, fg);
      }

      // 空中飄浮 3D 彩繪熱氣球
      const bal = new THREE.Group();
      addBox(bal, 0.58, 0.46, 0.58, 0, 0, 0, 0xb8824c);
      addBox(bal, 0.64, 0.1, 0.64, 0, 0.24, 0, 0x8a5a2b);
      for (const [rx, rz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
        addBox(bal, 0.04, 0.72, 0.04, rx, 0.6, rz, 0xe2d5be);
      }
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 14), mat(0x4cc9f0, 0.35));
      sphere.scale.set(1, 1.16, 1);
      sphere.position.y = 1.68;
      sphere.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.09, 8, 20), mat(0xffd43b, 0.35));
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.68;
      bal.add(sphere, band);
      bal.position.set(1460 * S, 3.2, 900 * S);
      this.scene.add(bal);
      this.animatedProps.balloon = bal;
    }

    makeFacilityLabelSprite(fac, isStamped) {
      const c = document.createElement("canvas");
      c.width = 680;
      c.height = 112;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, 680, 112);

      const text = `${isStamped ? "✅ " : "📍 "}${fac.name}`;
      ctx.font = "900 25px 'Zen Maru Gothic', 'Microsoft JhengHei', sans-serif";
      const tw = Math.min(600, ctx.measureText(text).width);
      const pw = tw + 46;
      const px = (680 - pw) / 2;

      ctx.fillStyle = "rgba(42, 34, 24, 0.2)";
      ctx.beginPath();
      ctx.roundRect(px + 3, 20, pw, 62, 31);
      ctx.fill();

      ctx.fillStyle = isStamped ? "#effcf3" : "#fffdf4";
      ctx.strokeStyle = isStamped ? "#4fb872" : "#f79d1e";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(px, 16, pw, 62, 31);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#4d3d2f";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 340, 48, 590);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false }));
      sp.scale.set(6.8, 1.12, 1);
      sp.renderOrder = 20;
      return sp;
    }

    buildFacilities3D() {
      // 當前設施感應光環
      const ringGeo = new THREE.RingGeometry(2.6, 3.1, 36);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb703, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
      this.facilityRing = new THREE.Mesh(ringGeo, ringMat);
      this.facilityRing.rotation.x = -Math.PI / 2;
      this.facilityRing.visible = false;
      this.scene.add(this.facilityRing);

      // 靠近中設施提示光環（外圈柔和提示）
      const appGeo = new THREE.RingGeometry(2.7, 3.05, 36);
      const appMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
      this.approachRing = new THREE.Mesh(appGeo, appMat);
      this.approachRing.rotation.x = -Math.PI / 2;
      this.approachRing.visible = false;
      this.scene.add(this.approachRing);

      // 點擊地面移動目標指示環
      this.targetMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.5, 24),
        new THREE.MeshBasicMaterial({ color: 0xff9f1c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      this.targetMarker.rotation.x = -Math.PI / 2;
      this.targetMarker.position.y = 0.06;
      this.targetMarker.visible = false;
      this.scene.add(this.targetMarker);

      for (const fac of FACILITIES) {
        const g = new THREE.Group();
        g.position.set(fac.x * S, 0, fac.y * S);
        this.buildSingleFacility3D(g, fac);
        this.scene.add(g);

        const labelH = fac.category === "adventure" ? 5.1 : 2.85;
        const sp = this.makeFacilityLabelSprite(fac, false);
        sp.position.set(fac.x * S, labelH, fac.y * S);
        this.scene.add(sp);
        this.facilitySprites.set(fac.id, { sprite: sp, baseY: labelH, stamped: false, fac });
      }
    }

    buildSingleFacility3D(g, fac) {
      switch (fac.visualType) {
        case "dino_plaza": {
          // 化石沙坑（木框細沙＋脊椎肋骨＋菊石化石＋小紅圓桶與考古毛刷）+ 精緻 3D 迎賓暴龍雕像
          addBox(g, 3.5, 0.26, 2.3, -1.25, 0.13, 0.3, 0xa8703e);
          addBox(g, 3.1, 0.28, 1.9, -1.25, 0.15, 0.3, 0xf2d493);
          // 沙坑恐龍肋骨排與菊石螺旋化石
          addBox(g, 1.2, 0.07, 0.12, -1.1, 0.3, 0.32, 0xfffcf2);
          for (const rx of [-1.45, -1.15, -0.85]) {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12, Math.PI), mat(0xfffcf2));
            rib.rotation.x = Math.PI / 2;
            rib.position.set(rx, 0.3, 0.32);
            g.add(rib);
          }
          const ammonite = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 14), mat(0xe6d5b8));
          ammonite.rotation.x = Math.PI / 2;
          ammonite.position.set(-1.75, 0.3, 0.72);
          g.add(ammonite);
          // 圓形小紅水桶與黃把小刷子
          const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.36, 12), mat(0xef476f));
          bucket.position.set(-2.25, 0.44, -0.15);
          bucket.castShadow = true;
          const brush = addBox(g, 0.38, 0.05, 0.08, -0.55, 0.31, 0.78, 0xd4a373);
          brush.rotation.y = 0.5;
          g.add(bucket);

          // 石材底座與精雕 Q 版迎賓小暴龍（含粗壯雙腿、尾巴、牙齒與雙眼）
          addBox(g, 2.0, 0.36, 1.5, 1.45, 0.18, 0, 0xd3cbb8);
          const dino = new THREE.Group();
          dino.position.set(1.4, 0.36, 0);
          const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 12), mat(0x40a862));
          dBody.scale.set(1.22, 0.88, 0.85);
          dBody.position.set(-0.05, 0.78, 0);
          dBody.castShadow = true;
          const dBelly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), mat(0xd8f3dc));
          dBelly.scale.set(1.1, 0.8, 0.75);
          dBelly.position.set(0.12, 0.7, 0);
          const dTail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 10), mat(0x40a862));
          dTail.rotation.z = 1.22;
          dTail.position.set(-0.88, 0.72, 0);
          const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.65, 10), mat(0x40a862));
          dNeck.position.set(0.42, 1.25, 0);
          dNeck.rotation.z = -0.3;
          const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), mat(0x52c474));
          dHead.scale.set(1.38, 0.92, 0.85);
          dHead.position.set(0.75, 1.65, 0);
          dHead.castShadow = true;
          const dJaw = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat(0x40a862));
          dJaw.scale.set(1.28, 0.52, 0.76);
          dJaw.position.set(0.84, 1.42, 0);
          const toothRow = addBox(dino, 0.32, 0.06, 0.34, 0.95, 1.5, 0, 0xfffdf6);
          dino.add(dBody, dBelly, dTail, dNeck, dHead, dJaw, toothRow);
          for (const dz of [-0.26, 0.26]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 8), mat(0x379656));
            leg.position.set(-0.08, 0.28, dz);
            const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0x379656));
            foot.scale.set(1.4, 0.55, 1.0);
            foot.position.set(0.02, 0.08, dz);
            const arm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0x52c474));
            arm.scale.set(1.6, 0.7, 0.7);
            arm.position.set(0.48, 0.92, dz * 1.15);
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat(0x1f1f1f));
            eye.position.set(0.82, 1.78, dz * 1.15);
            const eyeHi = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), mat(0xffffff));
            eyeHi.position.set(0.85, 1.81, dz * 1.25);
            const crest = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), mat(0xffd166));
            crest.position.set(0.45, 2.02, dz * 0.45);
            dino.add(leg, foot, arm, eye, eyeHi, crest);
          }
          g.add(dino);

          // 戶外招牌地標：粉紅犀牛雕像
          addBox(g, 1.75, 0.28, 1.25, 0.05, 0.14, -1.5, 0xd3cbb8);
          const rhino = new THREE.Group();
          rhino.position.set(0.05, 0.28, -1.5);
          rhino.rotation.y = 0.3;
          const rBody = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), mat(0xff8fab));
          rBody.scale.set(1.38, 0.92, 0.92);
          rBody.position.set(-0.08, 0.62, 0);
          rBody.castShadow = true;
          const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), mat(0xff9ebb));
          rHead.scale.set(1.28, 0.92, 0.88);
          rHead.position.set(0.68, 0.68, 0);
          rHead.castShadow = true;
          const hornBig = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), mat(0xfff8e7));
          hornBig.rotation.z = -0.32;
          hornBig.position.set(1.06, 0.9, 0);
          const hornSmall = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), mat(0xfff8e7));
          hornSmall.rotation.z = -0.22;
          hornSmall.position.set(0.86, 0.94, 0);
          rhino.add(rBody, rHead, hornBig, hornSmall);
          for (const [lx, lz] of [[-0.42, -0.24], [-0.42, 0.24], [0.28, -0.24], [0.28, 0.24]]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.44, 8), mat(0xff7597));
            leg.position.set(lx, 0.22, lz);
            rhino.add(leg);
          }
          for (const ez of [-0.2, 0.2]) {
            const rEar = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 6), mat(0xff7597));
            rEar.position.set(0.52, 0.98, ez);
            const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), mat(0x221710));
            rEye.position.set(0.76, 0.75, ez * 1.2);
            rhino.add(rEar, rEye);
          }
          g.add(rhino);

          // 恐龍蛋窩（兩顆斑點恐龍蛋）
          const nest = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), mat(0xc89662));
          nest.rotation.x = Math.PI / 2;
          nest.position.set(2.45, 0.1, -0.85);
          g.add(nest);
          for (const [ex, ez] of [[2.34, -0.85], [2.58, -0.82]]) {
            const egg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mat(0xfff8e7));
            egg.scale.set(0.85, 1.25, 0.85);
            egg.position.set(ex, 0.24, ez);
            egg.castShadow = true;
            g.add(egg);
          }
          break;
        }
        case "ar_desk": {
          // 迎賓地墊 + 圓潤木紋與白石複合櫃台 + AR 傾斜互動平板 + 懸浮全息發光寶石圖示 + 摺頁架
          const matPad = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.04, 24), mat(0x4ea8de));
          matPad.position.set(0, 0.06, 0.55);
          g.add(matPad);
          addBox(g, 3.4, 0.95, 1.05, 0, 0.48, -0.1, 0xc89662);
          addBox(g, 3.6, 0.14, 1.25, 0, 0.98, -0.1, 0xfffcf5);
          // 兩台 AR 平板支架
          for (const tx of [-0.65, 0.65]) {
            addBox(g, 0.22, 0.28, 0.14, tx, 1.16, -0.05, 0x495057);
            const tab = addBox(g, 0.82, 0.54, 0.07, tx, 1.38, -0.05, 0x2b2d42);
            tab.rotation.x = -0.35;
            const scr = addBox(g, 0.7, 0.42, 0.08, tx, 1.38, -0.04, 0x4cc9f0, 0.2, { emissive: 0x0096c7, emissiveIntensity: 0.55 });
            scr.rotation.x = -0.35;
          }
          // 中央懸浮 AR 全息發光菱形圖徽
          const holo = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat(0x72efdd, 0.2, { emissive: 0x48bfe3, emissiveIntensity: 0.8 }));
          holo.position.set(0, 1.92, -0.05);
          const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 8, 20), mat(0x90e0ef, 0.2, { emissive: 0x48cae4, emissiveIntensity: 0.6 }));
          holoRing.rotation.x = Math.PI / 2;
          holoRing.position.set(0, 1.72, -0.05);
          g.add(holo, holoRing);
          break;
        }
        case "story_house": {
          // 柔和撞色故事圓毯 + 擺滿繽紛繪本的雙木書櫃 + 閱讀圓桌與打開的繪本 + 抱枕座墊
          const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.04, 24), mat(0xffccd5));
          rug.position.y = 0.07;
          const rugIn = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 24), mat(0xfff1d0));
          rugIn.position.y = 0.08;
          g.add(rug, rugIn);

          const bookCols = [0xff6b6b, 0x4dabf7, 0xffd43b, 0x51cf66, 0xff922b, 0xb197fc];
          for (const sx of [-1.25, 1.25]) {
            addBox(g, 1.65, 1.65, 0.48, sx, 0.84, -0.95, 0xa8703e);
            addBox(g, 1.48, 0.08, 0.42, sx, 0.65, -0.9, 0xd4a373);
            addBox(g, 1.48, 0.08, 0.42, sx, 1.18, -0.9, 0xd4a373);
            for (let b = 0; b < 5; b++) {
              addBox(g, 0.18, 0.38, 0.28, sx - 0.5 + b * 0.25, 0.88, -0.84, bookCols[(b + (sx > 0 ? 2 : 0)) % bookCols.length]);
              addBox(g, 0.18, 0.36, 0.28, sx - 0.5 + b * 0.25, 1.4, -0.84, bookCols[(b + 3) % bookCols.length]);
            }
          }
          // 中央閱讀圓桌與打開的彩色繪本 + 兩個彩色軟坐墊
          const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 18), mat(0xdeb37e));
          tableTop.position.set(0, 0.52, 0.45);
          const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.48, 10), mat(0x9c6234));
          tableLeg.position.set(0, 0.26, 0.45);
          addBox(g, 0.48, 0.05, 0.34, 0, 0.59, 0.45, 0xffffff);
          addBox(g, 0.42, 0.06, 0.28, 0, 0.6, 0.45, 0x74c0fc);
          g.add(tableTop, tableLeg);
          for (const [cx, cz, col] of [[-1.05, 0.72, 0x74c0fc], [1.05, 0.72, 0xffd43b]]) {
            const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.18, 14), mat(col));
            cushion.position.set(cx, 0.16, cz);
            g.add(cushion);
          }
          break;
        }
        case "hall_a_skeletons": {
          // A廳：深胡桃木金邊雙層展台 + 聚光燈光暈 + 紅絨柱圍欄 + 雪白特暴龍與長毛象骨骼（高對比超立體！）
          addBox(g, 6.2, 0.28, 3.0, 0, 0.14, 0, 0x3b2a20);
          addBox(g, 5.7, 0.08, 2.6, 0, 0.29, 0, 0xd4a64a, 0.35);
          addBox(g, 5.5, 0.24, 2.45, 0, 0.42, 0, 0x543c2e);
          // 暖金博物館聚光燈光暈
          for (const sx of [-1.55, 1.55]) {
            const spot = new THREE.Mesh(
              new THREE.CircleGeometry(1.05, 20),
              new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0.24 })
            );
            spot.rotation.x = -Math.PI / 2;
            spot.position.set(sx, 0.55, 0);
            g.add(spot);
          }

          // 左側：特暴龍完整白色骨骼標本
          const trex = new THREE.Group();
          trex.position.set(-1.55, 0.52, 0);
          const boneCol = 0xfffdf6;
          // 雙後腿與腳掌
          for (const lz of [-0.28, 0.28]) {
            const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.72, 8), mat(boneCol));
            thigh.position.set(-0.05, 0.72, lz);
            thigh.rotation.z = -0.35;
            const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.65, 8), mat(boneCol));
            shin.position.set(0.05, 0.34, lz);
            shin.rotation.z = 0.22;
            const foot = addBox(trex, 0.36, 0.08, 0.22, 0.14, 0.04, lz, boneCol);
            trex.add(thigh, shin);
          }
          // 脊椎與漸細尾巴
          for (let i = 0; i < 9; i++) {
            const seg = new THREE.Mesh(new THREE.SphereGeometry(0.11 - i * 0.008, 8, 6), mat(boneCol));
            seg.position.set(-1.1 + i * 0.25, 1.12 + Math.sin(i * 0.35) * 0.08, 0);
            trex.add(seg);
          }
          // 6 對白色弧形肋骨
          for (let r = 0; r < 5; r++) {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 12, Math.PI * 1.15), mat(boneCol));
            rib.rotation.y = Math.PI / 2;
            rib.rotation.z = Math.PI * 0.92;
            rib.position.set(0.05 + r * 0.18, 1.02, 0);
            trex.add(rib);
          }
          // 頸椎與威武特暴龍頭骨（上下顎 + 深眼窩）
          const tNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.52, 8), mat(boneCol));
          tNeck.position.set(0.95, 1.48, 0);
          tNeck.rotation.z = -0.5;
          const skullTop = addBox(trex, 0.72, 0.32, 0.42, 1.25, 1.76, 0, boneCol);
          const jaw = addBox(trex, 0.62, 0.14, 0.34, 1.22, 1.48, 0, boneCol);
          jaw.rotation.z = -0.18;
          for (const ez of [-0.19, 0.19]) {
            const socket = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0x564536));
            socket.position.set(1.18, 1.8, ez);
            trex.add(socket);
          }
          trex.add(tNeck);
          g.add(trex);

          // 右側：冰原長毛象骨骼標本（雙對稱大彎象牙 + 肋骨胸腔 + 四肢）
          const mam = new THREE.Group();
          mam.position.set(1.55, 0.52, 0);
          for (const [lx, lz] of [[-0.45, -0.32], [-0.45, 0.32], [0.42, -0.32], [0.42, 0.32]]) {
            const mLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.95, 8), mat(0xfbf5e6));
            mLeg.position.set(lx, 0.48, lz);
            mLeg.castShadow = true;
            mam.add(mLeg);
          }
          for (let r = 0; r < 6; r++) {
            const mRib = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 6, 14, Math.PI * 1.3), mat(0xfbf5e6));
            mRib.rotation.y = Math.PI / 2;
            mRib.rotation.z = Math.PI * 0.85;
            mRib.position.set(-0.48 + r * 0.2, 1.12, 0);
            mam.add(mRib);
          }
          const mSkull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mat(0xfbf5e6));
          mSkull.scale.set(1.0, 1.15, 0.9);
          mSkull.position.set(0.68, 1.38, 0);
          mSkull.castShadow = true;
          mam.add(mSkull);
          // 兩根對稱彎曲長毛象牙！
          for (const tz of [-0.22, 0.22]) {
            const tusk = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 8, 16, Math.PI * 0.82), mat(0xfff3cc));
            tusk.position.set(1.02, 1.05, tz);
            tusk.rotation.z = -0.75;
            tusk.rotation.y = tz > 0 ? 0.2 : -0.2;
            mam.add(tusk);
          }
          g.add(mam);

          // 黃銅柱與紅絨繩欄杆
          for (const px of [-2.8, 0, 2.8]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 10), mat(0xe6b800, 0.3));
            post.position.set(px, 0.36, 1.65);
            const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mat(0xffd43b, 0.3));
            knob.position.set(px, 0.75, 1.65);
            g.add(post, knob);
          }
          for (const rx of [-1.4, 1.4]) {
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8), mat(0xc92a2a));
            rope.rotation.z = Math.PI / 2;
            rope.position.set(rx, 0.58, 1.65);
            g.add(rope);
          }
          break;
        }
        case "hall_b_light": {
          // B廳（2026新館）：光影獵場投影圈 + 史前茅草屋 + 圍石營火 + 石器加工台 + 朱博士時空對話亭
          const outerRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.5, 32), mat(0x4dabf7, 0.35, { emissive: 0x1c7ed6, emissiveIntensity: 0.45 }));
          outerRing.rotation.x = -Math.PI / 2;
          outerRing.position.y = 0.09;
          const innerPool = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.05, 24), mat(0x1f3a6b, 0.5, { emissive: 0x1864ab, emissiveIntensity: 0.25 }));
          innerPool.position.y = 0.08;
          g.add(outerRing, innerPool);

          // 左側：史前南科草屋聚落模型
          const hut = new THREE.Group();
          hut.position.set(-1.95, 0, -0.55);
          for (const [px, pz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.05, 8), mat(0x8a5a2b));
            post.position.set(px, 0.52, pz);
            hut.add(post);
          }
          const thatch = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.25, 12), mat(0xd9a84e));
          thatch.position.y = 1.55;
          thatch.castShadow = true;
          hut.add(thatch);
          g.add(hut);

          // 中央：石頭圍圈史前營火＋躍動雙層火焰
          for (let s = 0; s < 8; s++) {
            const ang = (s * Math.PI * 2) / 8;
            const st = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(0x868e96));
            st.position.set(Math.cos(ang) * 0.58, 0.14, Math.sin(ang) * 0.58);
            g.add(st);
          }
          for (let l = 0; l < 4; l++) {
            const ang = (l * Math.PI) / 4;
            const log = addBox(g, 0.78, 0.14, 0.14, 0, 0.18, 0, 0x7c5234);
            log.rotation.y = ang;
          }
          const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 8), mat(0xff6b29, 0.3, { emissive: 0xff5500, emissiveIntensity: 0.7 }));
          flameOuter.position.y = 0.68;
          const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 8), mat(0xffe066, 0.2, { emissive: 0xffd43b, emissiveIntensity: 0.9 }));
          flameInner.position.y = 0.52;
          g.add(flameOuter, flameInner);
          this.animatedProps.flames.push(flameOuter, flameInner);

          // 前側：石器加工體驗台（石砧與磨製石斧）
          const anvil = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 0.42, 10), mat(0xadb5bd));
          anvil.position.set(-0.95, 0.22, 1.35);
          const stoneAxe = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 5), mat(0x6c757d));
          stoneAxe.rotation.z = 1.3;
          stoneAxe.position.set(-0.95, 0.48, 1.35);
          g.add(anvil, stoneAxe);

          // 右側：「朱博士時空對話」發光多媒體音頻導覽柱
          addBox(g, 0.95, 1.55, 0.72, 1.9, 0.78, -0.35, 0x3b4d75);
          addBox(g, 0.72, 0.55, 0.08, 1.9, 1.15, 0.04, 0x74c0fc, 0.2, { emissive: 0x339af0, emissiveIntensity: 0.6 });
          const audioHalo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 18), mat(0xffd43b, 0.3, { emissive: 0xfcc419, emissiveIntensity: 0.5 }));
          audioHalo.position.set(1.9, 1.9, -0.35);
          g.add(audioHalo);
          break;
        }
        case "hall_c_town": {
          // 歐洲復古小鎮彩色鐘樓屋（含時鐘指針、暖光窗戶與條紋雨棚）+ 旋轉齒輪 + 精雕 FRC 機器人
          addBox(g, 2.1, 2.0, 1.8, -1.9, 1.0, -0.2, 0xf4a261);
          addBox(g, 0.6, 0.85, 0.1, -1.9, 0.45, 0.72, 0x7a4d22);
          addBox(g, 0.9, 0.2, 0.35, -1.9, 0.96, 0.82, 0xe76f51);
          const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 16), mat(0xfffdf4));
          clock.rotation.x = Math.PI / 2;
          clock.position.set(-1.9, 1.5, 0.72);
          const handH = addBox(g, 0.05, 0.2, 0.04, -1.9, 1.58, 0.79, 0x2b2d42);
          const handM = addBox(g, 0.22, 0.05, 0.04, -1.8, 1.5, 0.79, 0xe63946);
          const cRoof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.35, 4), mat(0xc8553d));
          cRoof.rotation.y = Math.PI / 4;
          cRoof.position.set(-1.9, 2.65, -0.2);
          cRoof.castShadow = true;
          g.add(clock, handH, handM, cRoof);

          const gear = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.16, 8, 12), mat(0xf4b942, 0.35));
          gear.position.set(0.1, 1.35, -0.2);
          const gearHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12), mat(0xe67e22, 0.35));
          gearHub.rotation.x = Math.PI / 2;
          gearHub.position.set(0.1, 1.35, -0.2);
          g.add(gear, gearHub);
          this.animatedProps.gears.push(gear);

          // FRC 機器人（四輪底盤、發光 LED 雙眼、胸口徽章、夾爪手臂與頭頂天線）
          const bot = new THREE.Group();
          bot.position.set(1.9, 0, 0.2);
          addBox(bot, 1.28, 0.25, 1.05, 0, 0.22, 0, 0x364fc7);
          for (const [wx, wz] of [[-0.66, -0.35], [-0.66, 0.35], [0.66, -0.35], [0.66, 0.35]]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 12), mat(0x212529));
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(wx, 0.22, wz);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), mat(0xffd43b));
            hub.rotation.z = Math.PI / 2;
            hub.position.set(wx, 0.22, wz);
            bot.add(wheel, hub);
          }
          addBox(bot, 1.08, 0.92, 0.84, 0, 0.8, 0, 0x4c6ef5);
          addBox(bot, 0.56, 0.35, 0.08, 0, 0.86, 0.43, 0xffd43b);
          addBox(bot, 0.78, 0.58, 0.66, 0, 1.56, 0, 0x74c0fc);
          addBox(bot, 0.58, 0.24, 0.08, 0, 1.58, 0.34, 0x1e2229);
          for (const ex of [-0.15, 0.15]) {
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat(0x66d9e8, 0.2, { emissive: 0x3bc9db, emissiveIntensity: 0.9 }));
            led.position.set(ex, 1.58, 0.38);
            bot.add(led);
          }
          const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6), mat(0xadb5bd));
          ant.position.set(0, 2.0, 0);
          const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat(0xff6b6b, 0.2, { emissive: 0xff6b6b, emissiveIntensity: 0.7 }));
          antTip.position.set(0, 2.18, 0);
          bot.add(ant, antTip);
          addBox(bot, 0.2, 0.68, 0.2, -0.68, 0.92, 0.06, 0xffd43b);
          addBox(bot, 0.2, 0.68, 0.2, 0.68, 0.92, 0.06, 0xffd43b);
          g.add(bot);
          break;
        }
        case "special_exhibit": {
          // 雙特展：夜間森林金邊展台（左：豪豬光影探險隊與放射光影刺＋投射光束｜右：夜晚蛙類精靈＋荷葉粉蓮池）
          const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.18, 28), mat(0x214e3a));
          plinth.position.y = 0.09;
          const trim = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.06, 8, 32), mat(0xf4c430));
          trim.rotation.x = Math.PI / 2;
          trim.position.y = 0.18;
          g.add(plinth, trim);

          // 中央夜間照明解說小看板
          addBox(g, 0.9, 0.56, 0.1, 0, 0.65, -1.25, 0x1b4332);
          addBox(g, 0.8, 0.42, 0.12, 0, 0.68, -1.25, 0xffe066, 0.2, { emissive: 0xfcc419, emissiveIntensity: 0.4 });
          addBox(g, 0.14, 0.4, 0.12, 0, 0.3, -1.25, 0x8a5a2b);

          // 左側展區（豪豬光影）：頭頂投射燈架 + 暖金光束錐 + 萌系長刺小豪豬
          addBox(g, 0.12, 2.05, 0.12, -1.55, 1.1, -0.65, 0x495057);
          addBox(g, 0.62, 0.12, 0.12, -1.28, 2.1, -0.65, 0x495057);
          const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 10), mat(0xffd43b));
          lamp.position.set(-1.05, 2.0, -0.5);
          lamp.rotation.x = 0.25;
          const beam = new THREE.Mesh(
            new THREE.ConeGeometry(0.95, 1.8, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xffe875, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.set(-1.05, 1.12, -0.15);
          g.add(lamp, beam);
          // 彩色光影圓盤（表現「光、色彩與影子」主題）
          for (const [lx, lz, lcol] of [[-1.55, 0.55, 0xff6b6b], [-1.05, 0.85, 0x4dabf7], [-0.55, 0.55, 0x51cf66]]) {
            const colorSpot = new THREE.Mesh(
              new THREE.CircleGeometry(0.32, 16),
              new THREE.MeshBasicMaterial({ color: lcol, transparent: true, opacity: 0.55 })
            );
            colorSpot.rotation.x = -Math.PI / 2;
            colorSpot.position.set(lx, 0.195, lz);
            g.add(colorSpot);
          }

          const porc = new THREE.Group();
          porc.position.set(-1.02, 0.18, 0.25);
          porc.rotation.y = 0.45;
          const pBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), mat(0x5c3d2e));
          pBody.scale.set(1.22, 0.86, 0.9);
          pBody.position.set(-0.08, 0.4, 0);
          pBody.castShadow = true;
          const pFace = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(0xd4a373));
          pFace.scale.set(1.25, 0.9, 0.88);
          pFace.position.set(0.42, 0.38, 0);
          const pNose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat(0x3a2417));
          pNose.position.set(0.74, 0.37, 0);
          porc.add(pBody, pFace, pNose);
          for (const pz of [-0.15, 0.15]) {
            const pEye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), mat(0x1f1510));
            pEye.position.set(0.56, 0.45, pz);
            const pEar = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xb07d52));
            pEar.position.set(0.3, 0.58, pz * 1.15);
            porc.add(pEye, pEar);
          }
          // 放射狀象牙白＆深棕相間長刺（一眼看出是刺刺豪豬！）
          for (let q = 0; q < 14; q++) {
            const phi = (q % 5) * 0.35 - 0.7;
            const theta = Math.floor(q / 5) * 0.42 + 0.3;
            const quill = new THREE.Mesh(
              new THREE.ConeGeometry(0.036, 0.62, 5),
              mat(q % 2 === 0 ? 0xfff8dc : 0x3b261d)
            );
            quill.position.set(-0.22 - Math.sin(theta) * 0.25, 0.62 + Math.cos(theta) * 0.28, Math.sin(phi) * 0.32);
            quill.rotation.z = 0.8 + theta * 0.5;
            quill.rotation.x = phi * 0.9;
            porc.add(quill);
          }
          g.add(porc);

          // 右側展區（夜晚的精靈－蛙類特展）：藍綠夜間濕地水盤＋綠色大荷葉＋粉嫩蓮花＋呆萌大眼青蛙
          const pond = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.08, 0.12, 20), mat(0x1971c2, 0.3, { emissive: 0x1864ab, emissiveIntensity: 0.25 }));
          pond.position.set(0.95, 0.22, 0.22);
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 18, 1, false, 0.25, Math.PI * 1.82), mat(0x2f9e44));
          pad.position.set(0.95, 0.29, 0.24);
          g.add(pond, pad);

          // 蓮花朵
          const lotus = new THREE.Group();
          lotus.position.set(1.42, 0.33, -0.08);
          for (let p = 0; p < 5; p++) {
            const a = (p * Math.PI * 2) / 5;
            const pet = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0xff8fa3));
            pet.scale.set(1.2, 0.55, 0.7);
            pet.position.set(Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1);
            pet.rotation.y = -a;
            lotus.add(pet);
          }
          const lCore = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(0xffd43b));
          lCore.position.y = 0.07;
          lotus.add(lCore);
          g.add(lotus);

          // 可愛大眼樹蛙
          const frog = new THREE.Group();
          frog.position.set(0.85, 0.32, 0.28);
          frog.rotation.y = -0.35;
          const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mat(0x69db7c));
          fBody.scale.set(1.15, 0.85, 1.05);
          fBody.position.set(0, 0.24, 0);
          fBody.castShadow = true;
          const fBelly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(0xe9fac8));
          fBelly.scale.set(1.05, 0.72, 0.95);
          fBelly.position.set(0, 0.2, 0.08);
          frog.add(fBody, fBelly);
          for (const fz of [-0.17, 0.17]) {
            const eyeBump = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), mat(0xffe066));
            eyeBump.position.set(fz, 0.48, 0.14);
            const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat(0x1e1e1e));
            pupil.position.set(fz, 0.49, 0.23);
            const leg = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat(0x40c057));
            leg.scale.set(0.8, 0.65, 1.35);
            leg.position.set(fz * 1.6, 0.12, -0.08);
            frog.add(eyeBump, pupil, leg);
          }
          // 夜間螢火蟲發光小光點
          for (const [fx, fy, fz] of [[0.3, 0.95, 0.5], [1.55, 0.85, 0.55], [-0.2, 1.15, -0.3]]) {
            const orb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), mat(0xb2f2bb, 0.2, { emissive: 0x94d82d, emissiveIntensity: 0.9 }));
            orb.position.set(fx, fy, fz);
            g.add(orb);
          }
          g.add(frog);
          break;
        }
        case "farm_capybara": {
          // 1. 溫泉木棧板 + 天然石頭圍邊溫泉池 + 竹筒注水口 + 漂浮小橘子
          addBox(g, 2.2, 0.14, 0.85, -0.3, 0.07, 1.85, 0xb8824c);
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 0.2, 24), mat(0xa8a395));
          rim.scale.set(1.12, 1, 0.78);
          rim.position.set(-0.3, 0.1, -0.1);
          const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.35, 0.24, 24), mat(0x52c7e6, 0.18));
          pool.scale.set(1.1, 1, 0.76);
          pool.position.set(-0.3, 0.13, -0.1);
          g.add(rim, pool);

          // 池邊造型圓河石
          for (const [rx, rz, rr] of [[-2.7, -0.9, 0.35], [-2.4, -1.3, 0.26], [1.9, -1.1, 0.32], [-2.5, 0.8, 0.28]]) {
            const rock = new THREE.Mesh(new THREE.SphereGeometry(rr, 10, 8), mat(0x8e9294));
            rock.scale.set(1.2, 0.72, 1.0);
            rock.position.set(rx, 0.22, rz);
            rock.castShadow = true;
            g.add(rock);
          }

          // 竹筒溫泉注水口 + 水柱
          const bambooPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.95, 10), mat(0x63a355));
          bambooPost.position.set(-2.35, 0.48, -0.45);
          const bambooSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 10), mat(0x74b865));
          bambooSpout.rotation.z = -1.25;
          bambooSpout.position.set(-2.05, 0.76, -0.45);
          const waterStream = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.55, 8), mat(0x9be7fa, 0.2));
          waterStream.position.set(-1.76, 0.44, -0.45);
          g.add(bambooPost, bambooSpout, waterStream);

          // 池面漂浮小橘子
          for (const [ox, oz] of [[0.45, 0.55], [-1.35, 0.65]]) {
            const yuzu = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), mat(0xff922b));
            yuzu.position.set(ox, 0.28, oz);
            g.add(yuzu);
          }

          // 2. 大水豚君（泡在水裡：經典方圓吻部、瞇瞇眼、小圓耳、頭頂橘子＋綠葉！）
          const makeCapybara = (scale, px, py, pz, rotY, hasOrange) => {
            const cg = new THREE.Group();
            cg.position.set(px, py, pz);
            cg.rotation.y = rotY;
            cg.scale.setScalar(scale);

            const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), mat(0xa86b3e));
            body.scale.set(1.32, 0.88, 0.96);
            body.position.set(0, 0.36, 0);
            body.castShadow = true;

            const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mat(0xb57647));
            head.scale.set(1.3, 0.92, 0.92);
            head.position.set(0.62, 0.68, 0);
            head.castShadow = true;

            // 方圓呆萌大鼻吻
            const snout = addBox(cg, 0.24, 0.22, 0.34, 0.92, 0.64, 0, 0x8f562e);
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0x3a2417));
            nose.position.set(1.04, 0.7, 0);
            cg.add(body, head, nose);

            for (const ez of [-0.18, 0.18]) {
              // 淡定瞇瞇眼
              addBox(cg, 0.11, 0.035, 0.04, 0.72, 0.74, ez * 1.15, 0x2d1d12);
              // 圓圓小耳
              const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mat(0x965a30));
              ear.scale.set(0.6, 1.1, 0.8);
              ear.position.set(0.42, 0.94, ez * 1.1);
              cg.add(ear);
            }

            if (hasOrange) {
              const ora = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0xff8c1a));
              ora.position.set(0.62, 1.1, 0);
              const oraLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), mat(0x40c057));
              oraLeaf.scale.set(1.5, 0.6, 0.8);
              oraLeaf.position.set(0.66, 1.26, 0);
              cg.add(ora, oraLeaf);
            }
            return cg;
          };

          g.add(makeCapybara(1.0, -0.65, 0.14, -0.2, 0.35, true));
          g.add(makeCapybara(0.68, 0.48, 0.16, -0.55, -0.45, false));

          // 水豚周圍水波紋
          const ripple = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 6, 24), mat(0xffffff, 0.2));
          ripple.rotation.x = Math.PI / 2;
          ripple.position.set(-0.55, 0.27, -0.15);
          g.add(ripple);

          // 3. 精緻 3D 蘇卡達象龜（高穹龜殼 + 六角龜甲紋路 + 粗壯四肢 + 烏龜頭眼）
          const tort = new THREE.Group();
          tort.position.set(1.95, 0, 0.65);
          tort.rotation.y = -0.75;
          const shell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(0x826334));
          shell.scale.set(1.22, 0.95, 0.96);
          shell.position.y = 0.22;
          shell.castShadow = true;
          tort.add(shell);

          // 龜甲凸紋
          for (const [sx, sy, sz] of [[0, 0.72, 0], [-0.28, 0.6, 0.18], [0.28, 0.6, 0.18], [-0.28, 0.6, -0.18], [0.28, 0.6, -0.18]]) {
            const scute = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(0xb88f4f));
            scute.scale.set(1.2, 0.45, 1.1);
            scute.position.set(sx, sy, sz);
            tort.add(scute);
          }

          // 象龜四隻粗腳 + 烏龜頭與眼睛
          for (const [lx, lz] of [[-0.36, -0.28], [-0.36, 0.28], [0.36, -0.28], [0.36, 0.28]]) {
            const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.3, 8), mat(0xd4b072));
            tLeg.position.set(lx, 0.15, lz);
            tLeg.castShadow = true;
            tort.add(tLeg);
          }
          const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), mat(0xd4b072));
          tHead.scale.set(1.25, 0.95, 0.95);
          tHead.position.set(0.75, 0.34, 0);
          tHead.castShadow = true;
          tort.add(tHead);
          for (const ez of [-0.1, 0.1]) {
            const tEye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), mat(0x221710));
            tEye.position.set(0.86, 0.39, ez);
            tort.add(tEye);
          }
          g.add(tort);
          break;
        }
        case "farm_deer": {
          // 1. 木製牧草飼料槽 + 鮮脆紅蘿蔔
          addBox(g, 1.7, 0.36, 0.82, 0, 0.2, 0.55, 0x9c6234);
          addBox(g, 1.48, 0.24, 0.64, 0, 0.36, 0.55, 0xf4cf58);
          for (const cx of [-0.4, 0, 0.4]) {
            const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 8), mat(0xff6b2b));
            carrot.rotation.z = 1.25;
            carrot.position.set(cx, 0.5, 0.55);
            const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat(0x3fb950));
            leaf.position.set(cx - 0.18, 0.54, 0.55);
            g.add(carrot, leaf);
          }

          // 2. 可愛 3D 梅花鹿（圓潤身軀 + 白色梅花點 + 纖細四肢 + 長頸鹿頭 + 樹枝狀鹿角！）
          const deer = new THREE.Group();
          deer.position.set(-1.35, 0, -0.15);
          deer.rotation.y = 0.45;
          const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), mat(0xd68438));
          dBody.scale.set(1.45, 0.92, 0.85);
          dBody.position.set(0, 0.86, 0);
          dBody.castShadow = true;
          deer.add(dBody);
          // 四條細腿 + 黑蹄
          for (const [lx, lz] of [[-0.4, -0.22], [-0.4, 0.22], [0.42, -0.22], [0.42, 0.22]]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.68, 8), mat(0xc47228));
            leg.position.set(lx, 0.34, lz);
            leg.castShadow = true;
            const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 8), mat(0x3a2a1d));
            hoof.position.set(lx, 0.04, lz);
            deer.add(leg, hoof);
          }
          // 白色梅花點點
          for (const [sx, sy, sz] of [[-0.2, 1.05, 0.34], [0.12, 1.1, 0.32], [0.3, 0.95, 0.34], [-0.2, 1.05, -0.34], [0.15, 1.08, -0.32]]) {
            const spot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), mat(0xfff8e7));
            spot.position.set(sx, sy, sz);
            deer.add(spot);
          }
          // 小白尾巴
          const dTail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mat(0xfff8e7));
          dTail.position.set(-0.68, 0.98, 0);
          // 脖子與頭部
          const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.65, 10), mat(0xd68438));
          dNeck.position.set(0.48, 1.32, 0);
          dNeck.rotation.z = -0.25;
          dNeck.castShadow = true;
          const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), mat(0xde8e42));
          dHead.scale.set(1.25, 0.92, 0.9);
          dHead.position.set(0.68, 1.66, 0);
          dHead.castShadow = true;
          const dNose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mat(0x2d1e16));
          dNose.position.set(0.98, 1.63, 0);
          deer.add(dTail, dNeck, dHead, dNose);
          // 雙眼、鹿耳與立體分岔鹿角
          for (const ez of [-0.18, 0.18]) {
            const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat(0x221710));
            dEye.position.set(0.84, 1.72, ez);
            const dEar = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), mat(0xd68438));
            dEar.rotation.x = ez > 0 ? 0.9 : -0.9;
            dEar.position.set(0.56, 1.84, ez * 1.3);
            const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.38, 6), mat(0x7a4e26));
            antler.position.set(0.62, 2.02, ez * 0.7);
            antler.rotation.z = -0.2;
            const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 6), mat(0x7a4e26));
            branch.position.set(0.69, 2.08, ez * 0.7);
            branch.rotation.z = -0.8;
            deer.add(dEye, dEar, antler, branch);
          }
          g.add(deer);

          // 3. 可愛 3D 白蓬蓬小山羊（捲角、垂耳、小鬍鬚與四肢！）
          const goat = new THREE.Group();
          goat.position.set(1.35, 0, -0.1);
          goat.rotation.y = -0.5;
          const gBody = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), mat(0xfffdf7));
          gBody.scale.set(1.32, 0.92, 0.88);
          gBody.position.set(0, 0.65, 0);
          gBody.castShadow = true;
          goat.add(gBody);
          for (const [lx, lz] of [[-0.28, -0.18], [-0.28, 0.18], [0.28, -0.18], [0.28, 0.18]]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.45, 8), mat(0xf5efe0));
            leg.position.set(lx, 0.24, lz);
            leg.castShadow = true;
            goat.add(leg);
          }
          const gNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.35, 10), mat(0xfffdf7));
          gNeck.position.set(-0.36, 0.88, 0);
          gNeck.rotation.z = 0.35;
          const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat(0xfffdf7));
          gHead.scale.set(1.25, 0.95, 0.88);
          gHead.position.set(-0.52, 1.06, 0);
          gHead.castShadow = true;
          const gNose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0xff8fa3));
          gNose.position.set(-0.8, 1.03, 0);
          const gTail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat(0xfffdf7));
          gTail.position.set(0.52, 0.8, 0);
          goat.add(gNeck, gHead, gNose, gTail);
          for (const ez of [-0.16, 0.16]) {
            const gEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat(0x221710));
            gEye.position.set(-0.66, 1.11, ez);
            const gEar = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(0xf4a261));
            gEar.scale.set(0.6, 1.4, 0.45);
            gEar.position.set(-0.44, 1.04, ez * 1.45);
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 6), mat(0xe6c17a));
            horn.position.set(-0.46, 1.3, ez * 0.65);
            horn.rotation.z = -0.35;
            goat.add(gEye, gEar, horn);
          }
          g.add(goat);
          break;
        }
        case "farm_pets": {
          // 粉彩萌寵小屋 + 拱門門洞 + 2隻長耳小白兔 + 站崗哨兵狐獴
          addBox(g, 2.3, 1.35, 1.75, -0.5, 0.68, -0.45, 0xffe8d6);
          addBox(g, 0.65, 0.78, 0.1, -0.5, 0.4, 0.44, 0x9c6234);
          const pRoof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.05, 4), mat(0xff8fa3));
          pRoof.rotation.y = Math.PI / 4;
          pRoof.position.set(-0.5, 1.88, -0.45);
          pRoof.castShadow = true;
          g.add(pRoof);

          // 兩隻可愛小白兔
          for (const [bx, bz, col] of [[-1.1, 0.85, 0xffffff], [-0.2, 1.05, 0xf7d6e0]]) {
            const rb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(col));
            rb.scale.set(1.1, 0.9, 1);
            rb.position.set(bx, 0.22, bz);
            const rh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(col));
            rh.position.set(bx + 0.14, 0.42, bz);
            g.add(rb, rh);
            for (const ez of [-0.06, 0.06]) {
              const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 6), mat(col));
              ear.position.set(bx + 0.1, 0.66, bz + ez);
              g.add(ear);
            }
          }

          // 站得直挺挺的哨兵狐獴（含頭、黑眼圈、手臂與尾巴）
          const mk = new THREE.Group();
          mk.position.set(1.35, 0, 0.35);
          const mkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.72, 10), mat(0xd4a373));
          mkBody.position.y = 0.36;
          mkBody.castShadow = true;
          const mkHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), mat(0xe3b887));
          mkHead.position.y = 0.84;
          mk.add(mkBody, mkHead);
          for (const ez of [-0.08, 0.08]) {
            const patch = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0x3d2b1f));
            patch.position.set(ez, 0.87, 0.18);
            mk.add(patch);
          }
          g.add(mk);

          // 可愛 3D 小刺蝟與圓滾滾天竺鼠
          const hed = new THREE.Group();
          hed.position.set(0.58, 0, 0.88);
          const hBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(0x6c4c38));
          hBody.scale.set(1.2, 0.9, 1.0);
          hBody.position.y = 0.2;
          const hFace = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0xf3d5b5));
          hFace.position.set(0.18, 0.18, 0);
          hed.add(hBody, hFace);
          g.add(hed);

          const gp = new THREE.Group();
          gp.position.set(-1.55, 0, 0.35);
          const gpBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(0xf4a261));
          gpBody.scale.set(1.3, 0.85, 0.95);
          gpBody.position.y = 0.18;
          const gpPatch = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0xfffdf6));
          gpPatch.position.set(0.08, 0.2, 0);
          gp.add(gpBody, gpPatch);
          g.add(gp);
          break;
        }
        case "farm_horse": {
          // 跑道圓圈 + 可愛迷你馬（棕馬身、馬鞍、鬃毛、四肢）+ 長腿大鴕鳥
          const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 8, 28), mat(0xc99b63));
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.12;
          g.add(ring);

          const horse = new THREE.Group();
          horse.position.set(-1.0, 0, 0);
          const hBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), mat(0x9c5a32));
          hBody.scale.set(1.45, 0.9, 0.85);
          hBody.position.y = 0.72;
          hBody.castShadow = true;
          const saddle = addBox(horse, 0.55, 0.15, 0.65, 0, 1.12, 0, 0xe63946);
          const hNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.55, 10), mat(0x9c5a32));
          hNeck.position.set(0.52, 1.12, 0);
          hNeck.rotation.z = -0.35;
          const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mat(0x9c5a32));
          hHead.scale.set(1.35, 0.88, 0.82);
          hHead.position.set(0.75, 1.38, 0);
          const mane = addBox(horse, 0.16, 0.5, 0.14, 0.42, 1.24, 0, 0x3b2316);
          horse.add(hBody, hNeck, hHead, mane);
          for (const [lx, lz] of [[-0.36, -0.2], [-0.36, 0.2], [0.36, -0.2], [0.36, 0.2]]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.52, 8), mat(0x8a4d28));
            leg.position.set(lx, 0.26, lz);
            horse.add(leg);
          }
          g.add(horse);

          // 3D 鴕鳥（圓黑羽身、白尾羽、長紅腿與高高長頸鳥頭）
          const ost = new THREE.Group();
          ost.position.set(1.1, 0, 0.15);
          const oBody = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), mat(0x3a4047));
          oBody.scale.set(1.2, 0.92, 0.92);
          oBody.position.y = 0.96;
          oBody.castShadow = true;
          const oTail = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat(0xfffdf6));
          oTail.position.set(0.56, 1.05, 0);
          const oNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.95, 8), mat(0xf4c095));
          oNeck.position.set(-0.42, 1.56, 0);
          oNeck.rotation.z = 0.18;
          const oHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0xf4c095));
          oHead.position.set(-0.5, 2.08, 0);
          const oBeak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), mat(0xff922b));
          oBeak.rotation.z = Math.PI / 2;
          oBeak.position.set(-0.68, 2.06, 0);
          ost.add(oBody, oTail, oNeck, oHead, oBeak);
          for (const oz of [-0.16, 0.16]) {
            const oLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.72, 6), mat(0xf4c095));
            oLeg.position.set(0, 0.36, oz);
            ost.add(oLeg);
          }
          g.add(ost);
          break;
        }
        case "farm_playground": {
          // 森林樹屋 + 彎曲黃橘溜滑梯 + 沙坑
          addBox(g, 1.8, 1.8, 1.8, -0.9, 0.9, -0.4, 0x9c6644);
          const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 12), mat(0x52b768));
          canopy.position.set(-0.9, 2.35, -0.4);
          canopy.castShadow = true;
          const slide = addBox(g, 2.0, 0.22, 0.75, 0.8, 0.9, -0.1, 0xff8c42);
          slide.rotation.z = -0.58;
          addBox(g, 1.6, 0.2, 1.4, 1.5, 0.1, 0.8, 0xf5dba0);
          g.add(canopy);
          break;
        }
        case "farm_train": {
          // 鐵道枕木圈 + 復古紅金蒸汽小火車頭（鍋爐、煙囪、駕駛室、車輪）+ 黃色小挖土機（履帶與挖斗臂）
          const track = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 8, 28), mat(0x7f8c8d));
          track.rotation.x = Math.PI / 2;
          track.position.y = 0.08;
          g.add(track);
          for (let r = 0; r < 14; r++) {
            const ra = (r * Math.PI * 2) / 14;
            const tie = addBox(g, 0.14, 0.06, 0.48, Math.cos(ra) * 1.9, 0.04, Math.sin(ra) * 1.9, 0x8a5a2b);
            tie.rotation.y = -ra + Math.PI / 2;
          }

          const train = new THREE.Group();
          addBox(train, 1.05, 0.16, 0.56, 0, 0.22, 0, 0x2b2d42);
          const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.58, 12), mat(0xe63946));
          boiler.rotation.z = Math.PI / 2;
          boiler.position.set(-0.18, 0.48, 0);
          boiler.castShadow = true;
          const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.34, 10), mat(0xffd166));
          chimney.position.set(-0.34, 0.78, 0);
          const cab = addBox(train, 0.44, 0.56, 0.54, 0.26, 0.54, 0, 0xe63946);
          const cabRoof = addBox(train, 0.5, 0.08, 0.6, 0.26, 0.85, 0, 0xffd166);
          train.add(boiler, chimney, cab, cabRoof);
          for (const [wx, wz] of [[-0.32, -0.28], [-0.32, 0.28], [0.22, -0.28], [0.22, 0.28]]) {
            const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mat(0x212529));
            w.rotation.x = Math.PI / 2;
            w.position.set(wx, 0.16, wz);
            train.add(w);
          }
          g.add(train);
          this.animatedProps.train = { mesh: train, cx: fac.x * S, cz: fac.y * S };

          // 精緻黃色小挖土機
          const dig = new THREE.Group();
          dig.position.set(1.95, 0, 0.75);
          dig.rotation.y = -0.45;
          addBox(dig, 1.0, 0.2, 0.68, 0, 0.12, 0, 0x343a40);
          addBox(dig, 0.78, 0.46, 0.56, 0.08, 0.45, 0, 0xf7b838);
          addBox(dig, 0.46, 0.42, 0.44, 0.02, 0.86, 0, 0x74c0fc);
          const boom = addBox(dig, 0.72, 0.14, 0.14, -0.42, 0.82, 0, 0xf59f00);
          boom.rotation.z = 0.55;
          const stick = addBox(dig, 0.14, 0.62, 0.14, -0.78, 0.62, 0, 0xf59f00);
          stick.rotation.z = -0.25;
          const scoop = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 6), mat(0x495057));
          scoop.rotation.z = 1.4;
          scoop.position.set(-0.88, 0.28, 0);
          dig.add(scoop);
          g.add(dig);

          // 投幣式兒童電動小車與投幣小票亭
          addBox(g, 0.48, 1.05, 0.38, -2.15, 0.52, 0.95, 0x4dabf7);
          addBox(g, 0.32, 0.26, 0.06, -2.15, 0.78, 1.15, 0xffd43b);
          const kCar = new THREE.Group();
          kCar.position.set(-1.45, 0, 1.45);
          kCar.rotation.y = 0.35;
          addBox(kCar, 0.78, 0.26, 0.5, 0, 0.22, 0, 0xff6b6b);
          addBox(kCar, 0.42, 0.22, 0.42, -0.06, 0.42, 0, 0xfff8e7);
          for (const [cx, cz] of [[-0.24, -0.26], [-0.24, 0.26], [0.24, -0.26], [0.24, 0.26]]) {
            const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), mat(0x212529));
            cw.rotation.x = Math.PI / 2;
            cw.position.set(cx, 0.1, cz);
            kCar.add(cw);
          }
          g.add(kCar);
          break;
        }
        case "adv_gear":
        case "adv_bridge":
        case "adv_vines":
        case "adv_lightning":
        case "adv_zipline":
        case "adv_jumptower": {
          // 高空冒險木樁高塔（含爬梯橫桿與頂部護欄）+ 各關卡專屬器材與氣墊
          addBox(g, 0.62, 3.8, 0.62, 0, 1.9, 0, 0x9c6b43);
          for (let r = 0; r < 6; r++) {
            addBox(g, 0.55, 0.07, 0.08, 0, 0.6 + r * 0.52, 0.34, 0xdeb37e);
          }
          const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.24, 16), mat(0xdeb37e));
          plat.position.y = 3.8;
          plat.castShadow = true;
          g.add(plat);
          for (let p = 0; p < 4; p++) {
            const pa = (p * Math.PI) / 2 + 0.4;
            addBox(g, 0.1, 0.65, 0.1, Math.cos(pa) * 1.25, 4.2, Math.sin(pa) * 1.25, 0x8a5a2b);
          }
          if (fac.visualType === "adv_jumptower") {
            addBox(g, 2.7, 0.58, 2.3, 0, 0.29, 1.35, 0xff6b6b);
            const target = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 20), mat(0xfffdf6));
            target.position.set(0, 0.6, 1.35);
            const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 16), mat(0xffd43b));
            bull.position.set(0, 0.61, 1.35);
            g.add(target, bull);
          } else if (fac.visualType === "adv_gear") {
            addBox(g, 2.4, 1.15, 0.55, 0, 0.58, 1.2, 0x8d6e63);
            for (let i = 0; i < 4; i++) {
              const hc = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x51cf66][i];
              const h = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(hc));
              h.position.set(-0.75 + i * 0.5, 1.18, 1.2);
              const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 10), mat(hc));
              brim.position.set(-0.75 + i * 0.5, 1.18, 1.24);
              g.add(h, brim);
            }
          } else if (fac.visualType === "adv_bridge") {
            // 高空平衡木＋空中斷橋踏板
            addBox(g, 1.9, 0.16, 0.26, 0.55, 3.95, 0.75, 0xdeb37e);
            for (const [bx, bz] of [[-0.55, 1.05], [0, 1.25], [0.55, 1.45]]) {
              addBox(g, 0.42, 0.12, 0.36, bx, 3.92, bz, 0xf4a261);
            }
          } else if (fac.visualType === "adv_vines") {
            for (const vx of [-0.55, 0, 0.55]) {
              const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), mat(0x52b788));
              vine.position.set(vx, 2.7, 1.0);
              g.add(vine);
            }
          } else if (fac.visualType === "adv_lightning") {
            addBox(g, 0.9, 0.16, 0.45, -0.3, 3.98, 0.9, 0xffd43b);
            addBox(g, 0.9, 0.16, 0.45, 0.3, 3.98, 1.4, 0xffd43b);
          } else if (fac.visualType === "adv_zipline") {
            const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 12), mat(0xffd43b));
            pulley.position.set(0, 4.35, 0);
            addBox(g, 0.85, 0.08, 0.08, 0, 3.7, 0, 0xff6b6b);
            g.add(pulley);
          }
          break;
        }
        case "park_lake": {
          // 木棧道右側風景望遠鏡台 + 湖畔悠游大白天鵝
          addBox(g, 0.12, 0.85, 0.12, 0.95, 0.45, -0.2, 0x8a5a2b);
          const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 10), mat(0x495057));
          scope.rotation.z = Math.PI / 2;
          scope.rotation.y = 0.6;
          scope.position.set(0.95, 0.92, -0.2);
          g.add(scope);

          const swan = new THREE.Group();
          swan.position.set(-1.65, 0.16, 0.85);
          swan.rotation.y = 0.5;
          const sBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat(0xffffff));
          sBody.scale.set(1.35, 0.8, 0.9);
          const sNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.42, 8), mat(0xffffff));
          sNeck.position.set(0.32, 0.28, 0);
          sNeck.rotation.z = -0.35;
          const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mat(0xffffff));
          sHead.position.set(0.4, 0.48, 0);
          const sBeak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), mat(0xff922b));
          sBeak.rotation.z = -Math.PI / 2;
          sBeak.position.set(0.52, 0.47, 0);
          swan.add(sBody, sNeck, sHead, sBeak);
          g.add(swan);
          break;
        }
        case "park_tree_valley": {
          // 樹之谷：老壺廣場公共藝術雕塑＋可愛雙色陶偶＋園區指引牌
          const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.26, 20), mat(0xd3cbb8));
          base.position.set(0, 0.13, -0.15);
          // 經典大老壺陶藝雕塑
          const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), mat(0xb55d3d, 0.65));
          potBody.scale.set(1.05, 0.92, 1.05);
          potBody.position.set(0, 0.78, -0.15);
          potBody.castShadow = true;
          const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 8, 18), mat(0x9a482b, 0.65));
          potRim.rotation.x = Math.PI / 2;
          potRim.position.set(0, 1.36, -0.15);
          g.add(base, potBody, potRim);

          // 兩尊繽紛可愛陶偶
          for (const [fx, fz, fcol] of [[-1.35, 0.45, 0x4fb872], [1.35, 0.45, 0xf4a261]]) {
            const figBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.55, 10), mat(fcol));
            figBody.position.set(fx, 0.28, fz);
            figBody.castShadow = true;
            const figHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mat(0xffe5d0));
            figHead.position.set(fx, 0.68, fz);
            g.add(figBody, figHead);
          }
          break;
        }
        case "park_dining": {
          // 樹谷懷舊露天野餐桌椅＋紅白條紋陽傘＋割稻飯木便當＆親子烘焙DIY恐龍餅乾體驗桌
          for (const [lx, lz] of [[-0.85, -0.45], [-0.85, 0.45], [0.85, -0.45], [0.85, 0.45]]) {
            addBox(g, 0.12, 0.62, 0.12, lx, 0.31, lz, 0x8a5a2b);
          }
          addBox(g, 2.2, 0.14, 1.25, 0, 0.66, 0, 0xc88f56);
          for (const sz of [-0.95, 0.95]) {
            const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12), mat(0xb57c4a));
            stool.position.set(0, 0.18, sz);
            g.add(stool);
          }
          // 割稻飯紅漆木便當盒
          addBox(g, 0.6, 0.2, 0.42, -0.45, 0.82, 0.05, 0xd64545);
          addBox(g, 0.46, 0.06, 0.3, -0.45, 0.93, 0.05, 0xfff8e7);
          // 親子 DIY 烘焙烤盤＋手作恐龍餅乾＋桿麵棍
          addBox(g, 0.62, 0.06, 0.46, 0.45, 0.76, 0.05, 0xadb5bd);
          const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 8), mat(0xe09f3e));
          cookie.position.set(0.42, 0.81, 0.05);
          const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), mat(0xdeb37e));
          pin.rotation.z = Math.PI / 2;
          pin.position.set(0.55, 0.81, -0.14);
          // 紅白條紋野餐陽傘
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.15, 8), mat(0xfffdf6));
          pole.position.set(0, 1.68, -0.15);
          const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 8), mat(0xff6b6b));
          umbrella.position.set(0, 2.68, -0.15);
          umbrella.castShadow = true;
          g.add(cookie, pin, pole, umbrella);
          break;
        }
        case "park_grassland": {
          // 樹谷草原：奶油杏色格紋野餐墊＋藤編野餐籃＋米白鼠尾草綠野餐小帳篷＋晴空藍金風箏
          addBox(g, 2.8, 0.05, 2.1, -0.7, 0.04, 0.4, 0xfff9ec);
          for (const px of [-1.4, -0.7, 0]) {
            for (const pz of [-0.15, 0.55, 0.95]) {
              addBox(g, 0.45, 0.06, 0.35, px, 0.048, pz, 0xf2a679);
            }
          }
          // 藤編野餐籃與餐點
          addBox(g, 0.68, 0.4, 0.48, -0.95, 0.26, 0.2, 0xc88f56);
          addBox(g, 0.72, 0.08, 0.52, -0.95, 0.48, 0.2, 0xa8703e);
          // 質感大地色系遮陽野餐小帳篷（米白帳身＋鼠尾草綠飾邊）
          const tent = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 1.2, 1.9, 3, 1, false, 0, Math.PI),
            mat(0xfdf6e3, 0.78)
          );
          tent.rotation.z = Math.PI / 2;
          tent.position.set(1.65, 0.55, -0.55);
          tent.castShadow = true;
          const tentTrim = addBox(g, 1.96, 0.14, 0.28, 1.65, 1.08, -0.55, 0x5ca882);
          g.add(tent, tentTrim);
          // 地面風箏線捲軸 + 空中晴空藍／暖陽金風箏
          const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10), mat(0xe6b85c));
          spool.position.set(-0.2, 0.16, -0.8);
          g.add(spool);
          for (const [kx, ky, kz, kCol, tCol] of [[0.2, 3.3, -1.2, 0x5bc0eb, 0xfff8e7], [1.4, 3.8, -0.4, 0xffd166, 0xf28482]]) {
            const kite = new THREE.Group();
            kite.position.set(kx, ky, kz);
            const diamond = addBox(kite, 0.72, 0.72, 0.06, 0, 0, 0, kCol);
            diamond.rotation.z = Math.PI / 4;
            diamond.rotation.x = 0.45;
            const tail = addBox(kite, 0.08, 0.85, 0.04, 0, -0.65, 0.18, tCol);
            kite.add(tail);
            g.add(kite);
            this.animatedProps.kites.push({ mesh: kite, baseX: kx, baseY: ky });
          }
          break;
        }
        default:
          break;
      }
    }

    buildCharacters() {
      this.playerGroup = Characters3D.buildProtagonist3D(this.currentAvatarStyle);
      this.scene.add(this.playerGroup);

      // 冒險高空木塔間實體 3D 吊橋木板、蔓藤繩與滑索
      const ropeSegments = [
        [[1920, 1660], [2200, 1620]],
        [[2200, 1620], [2480, 1600]],
        [[2480, 1600], [2760, 1640]],
        [[2760, 1640], [3050, 1820]]
      ];
      for (const [[x1, y1], [x2, y2]] of ropeSegments) {
        const p1 = new THREE.Vector3(x1 * S, 3.85, y1 * S);
        const p2 = new THREE.Vector3(x2 * S, 3.85, y2 * S);
        const dist = p1.distanceTo(p2);
        const steps = Math.floor(dist / 0.9);
        const angle = -Math.atan2(p2.z - p1.z, p2.x - p1.x);
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const plank = addBox(
            this.scene,
            0.45,
            0.1,
            0.9,
            p1.x + (p2.x - p1.x) * t,
            3.72,
            p1.z + (p2.z - p1.z) * t,
            0xdeb37e
          );
          plank.rotation.y = angle;
        }
        const bar = addBox(
          this.scene,
          dist,
          0.1,
          0.1,
          (p1.x + p2.x) * 0.5,
          4.45,
          (p1.z + p2.z) * 0.5,
          0x5c6770
        );
        bar.rotation.y = angle;
      }

      const zipGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(3050 * S, 3.9, 1820 * S),
        new THREE.Vector3(2680 * S, 3.4, 1930 * S)
      ]);
      this.scene.add(new THREE.Line(zipGeo, new THREE.LineBasicMaterial({ color: 0xffd43b })));

      // NPC 島民
      for (const npc of NPCS) {
        const mesh = Characters3D.buildVillager3D(npc);
        mesh.position.set(npc.x * S, 0, npc.y * S);
        this.scene.add(mesh);
        this.villagerMeshes.set(npc.id, mesh);
      }
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        return { x: hit.x / S, y: hit.z / S };
      }
      return null;
    }

    syncAvatarStyle(style) {
      if (this.currentAvatarStyle === style) return;
      this.currentAvatarStyle = style;
      const pos = this.playerGroup.position.clone();
      const rot = this.playerGroup.rotation.y;
      this.scene.remove(this.playerGroup);
      this.playerGroup = Characters3D.buildProtagonist3D(style);
      this.playerGroup.position.copy(pos);
      this.playerGroup.rotation.y = rot;
      this.scene.add(this.playerGroup);
    }

    makeBubbleSprite(emoji) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fffdf4";
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f7b838";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.font = "64px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(emoji, 64, 68);
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(1.15, 1.15, 1);
      return sp;
    }

    updateEmoteSprite(emote) {
      if (this.activeEmoteKey === emote) return;
      this.activeEmoteKey = emote;
      if (this.emoteSprite) {
        this.playerGroup.remove(this.emoteSprite);
        this.emoteSprite = null;
      }
      if (!emote) return;
      const sp = this.makeBubbleSprite(emote);
      sp.position.set(0, 2.95, 0);
      this.playerGroup.add(sp);
      this.emoteSprite = sp;
    }

    triggerVillagerReaction(npcId, emoji = "💖") {
      const vm = this.villagerMeshes.get(npcId);
      if (!vm) return;
      vm.userData.hopTimer = 0.75;
      if (vm.userData.emoteSprite) {
        vm.remove(vm.userData.emoteSprite);
        vm.userData.emoteSprite = null;
      }
      const sp = this.makeBubbleSprite(emoji);
      sp.position.set(0, 2.85, 0);
      vm.add(sp);
      vm.userData.emoteSprite = sp;
      clearTimeout(vm.userData.emoteClear);
      vm.userData.emoteClear = setTimeout(() => {
        if (vm.userData.emoteSprite) {
          vm.remove(vm.userData.emoteSprite);
          vm.userData.emoteSprite = null;
        }
      }, 2200);
    }

    snapCameraTo(x, y) {
      const px = x * S;
      const pz = y * S;
      this.camera.position.set(px, 7.6, pz + 12.6);
      this.camTarget.set(px, 1.45, pz - 0.3);
      this.camera.lookAt(this.camTarget);
    }

    render(state, time) {
      const p = state.player;
      this.syncAvatarStyle(p.avatarStyle || "explorer");
      this.updateEmoteSprite(p.emote || null);

      const px = p.x * S;
      const pz = p.y * S;
      const lift = (p.airLift || 0) * 0.055;
      this.playerGroup.position.set(px, lift, pz);

      // 3D 順暢轉向與自然擺臂跨步
      if (Math.hypot(p.dirX, p.dirY) > 0.05) {
        const targetRot = Math.atan2(p.dirX, p.dirY);
        let diff = targetRot - this.playerGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerGroup.rotation.y += diff * 0.22;
      }

      const ud = this.playerGroup.userData;
      if (ud) {
        const phase = time * 12;
        const swing = p.moving ? Math.sin(phase) : 0;
        const bounce = p.moving ? Math.abs(swing) * 0.08 : Math.sin(time * 2.2) * 0.03;
        ud.bodyGroup.position.y = bounce;
        ud.legL.rotation.x = swing * 0.65;
        ud.legR.rotation.x = -swing * 0.65;
        ud.armL.rotation.x = -swing * 0.55;
        ud.armR.rotation.x = swing * 0.55;
      }

      // ~26° 矮視角攝影機：清楚看見主角正面五官、建築立面與遠方藍天地平線！
      const camDestX = px;
      const camDestY = 7.6 + lift * 0.5;
      const camDestZ = pz + 12.6;
      this.camera.position.x += (camDestX - this.camera.position.x) * 0.16;
      this.camera.position.y += (camDestY - this.camera.position.y) * 0.16;
      this.camera.position.z += (camDestZ - this.camera.position.z) * 0.16;
      this.camTarget.set(this.camera.position.x, 1.45, this.camera.position.z - 12.9);
      this.camera.lookAt(this.camTarget);

      // 太陽光陰影跟隨主角區域保持銳利
      this.sunLight.position.set(px + 14, 24, pz + 12);
      this.sunLight.target.position.set(px, 0, pz);

      // 生活科學館屋頂淡出（走入館內平滑消失）
      const insideMuseum =
        p.x >= MUSEUM_BOUNDS.x &&
        p.x <= MUSEUM_BOUNDS.x + MUSEUM_BOUNDS.w &&
        p.y >= MUSEUM_BOUNDS.y &&
        p.y <= MUSEUM_BOUNDS.y + MUSEUM_BOUNDS.h;
      this.roofFade += ((insideMuseum ? 0 : 1) - this.roofFade) * 0.14;
      if (this.museumRoofGroup) {
        this.museumRoofGroup.visible = this.roofFade > 0.03;
        this.museumRoofGroup.position.y = 3.2 + (1 - this.roofFade) * 1.4;
        for (const rm of this.museumRoofMats) {
          rm.opacity = this.roofFade * 0.96;
        }
      }

      // 動態小物件（齒輪、營火、繞圈小火車、湖面鴨子、飄浮氣球）
      for (const g of this.animatedProps.gears) g.rotation.z = time * 1.6;
      for (const f of this.animatedProps.flames) f.scale.setScalar(0.9 + Math.sin(time * 11) * 0.12);
      if (this.animatedProps.train) {
        const tObj = this.animatedProps.train;
        const ang = time * 1.2;
        tObj.mesh.position.set(Math.cos(ang) * 1.9, 0, Math.sin(ang) * 1.9);
        tObj.mesh.rotation.y = -ang + Math.PI / 2;
      }
      for (const d of this.animatedProps.ducks) {
        d.mesh.position.x = d.baseX + Math.sin(time * 0.8 + d.baseZ) * 0.8;
        d.mesh.rotation.y = Math.cos(time * 0.8 + d.baseZ) > 0 ? 0 : Math.PI;
      }
      for (const k of this.animatedProps.kites) {
        k.mesh.position.x = k.baseX + Math.sin(time * 1.4 + k.baseY) * 0.45;
        k.mesh.position.y = k.baseY + Math.cos(time * 2.1 + k.baseX) * 0.22;
        k.mesh.rotation.z = Math.sin(time * 2.0 + k.baseX) * 0.16;
      }
      if (this.animatedProps.balloon && state.balloon) {
        this.animatedProps.balloon.visible = !state.balloon.popped;
        this.animatedProps.balloon.position.set(state.balloon.x * S, 3.2 + Math.sin(time * 2) * 0.2, state.balloon.y * S);
      }

      // 化石已挖狀態同步
      if (state.dugFossils) {
        for (const [id, fg] of this.fossilMeshes.entries()) {
          fg.visible = !state.dugFossils.has(id);
        }
      }

      // 島民面向靠近的玩家、輕輕彈跳，碰到時開心地跳起來回應！
      for (const npc of NPCS) {
        const vm = this.villagerMeshes.get(npc.id);
        if (!vm) continue;
        let hopY = Math.sin(time * 2.5 + npc.x) * 0.04;
        if (vm.userData.hopTimer > 0) {
          vm.userData.hopTimer = Math.max(0, vm.userData.hopTimer - 0.02);
          hopY += Math.abs(Math.sin(vm.userData.hopTimer * Math.PI * 3)) * 0.55;
        }
        vm.userData.bodyGroup.position.y = hopY;
        const dist = Math.hypot(p.x - npc.x, p.y - npc.y);
        if (dist < 160) {
          vm.rotation.y = Math.atan2((p.x - npc.x) * S, (p.y - npc.y) * S);
        }
      }

      // 靠近任何設施時在 3D 場景顯示設施名稱浮標與光環提示！
      let nearestApproaching = null;
      let nearestApproachingDist = Infinity;
      for (const fac of FACILITIES) {
        const d = Math.hypot(p.x - fac.x, p.y - fac.y);
        const entry = this.facilitySprites.get(fac.id);
        if (entry) {
          const stampedNow = state.stamps.has(fac.id);
          if (stampedNow !== entry.stamped) {
            this.scene.remove(entry.sprite);
            const newSp = this.makeFacilityLabelSprite(fac, stampedNow);
            newSp.position.set(fac.x * S, entry.baseY, fac.y * S);
            this.scene.add(newSp);
            entry.sprite = newSp;
            entry.stamped = stampedNow;
          }
          const showRange = fac.radius + 175;
          const targetOp = d <= showRange ? (d <= fac.radius ? 1 : Math.max(0.25, 1 - (d - fac.radius) / 175)) : 0;
          entry.sprite.material.opacity += (targetOp - entry.sprite.material.opacity) * 0.18;
          entry.sprite.visible = entry.sprite.material.opacity > 0.03;
          entry.sprite.position.y = entry.baseY + Math.sin(time * 2.6 + fac.x) * 0.08;
        }
        if (d > fac.radius && d <= fac.radius + 135 && d < nearestApproachingDist) {
          nearestApproachingDist = d;
          nearestApproaching = fac;
        }
      }

      if (state.activeFacility) {
        this.facilityRing.visible = true;
        this.facilityRing.position.set(state.activeFacility.x * S, 0.08, state.activeFacility.y * S);
        const s = 1 + Math.sin(time * 3.5) * 0.05;
        this.facilityRing.scale.set(s, s, 1);
        this.approachRing.visible = false;
      } else if (nearestApproaching) {
        this.facilityRing.visible = false;
        this.approachRing.visible = true;
        this.approachRing.position.set(nearestApproaching.x * S, 0.07, nearestApproaching.y * S);
        const s = 1 + Math.sin(time * 4) * 0.06;
        this.approachRing.scale.set(s, s, 1);
      } else {
        this.facilityRing.visible = false;
        this.approachRing.visible = false;
      }

      // 點擊移動指示圈
      if (state.moveTarget) {
        this.targetMarker.visible = true;
        this.targetMarker.position.set(state.moveTarget.x * S, 0.07, state.moveTarget.y * S);
        const ts = 1 + Math.sin(time * 8) * 0.15;
        this.targetMarker.scale.set(ts, ts, 1);
      } else {
        this.targetMarker.visible = false;
      }

      this.renderer.render(this.scene, this.camera);
      this.drawMinimap(state);
    }

    drawMinimap(state) {
      if (this.minimapCanvas.closest("#minimap-box")?.classList.contains("hidden")) return;
      const { mctx, minimapCanvas } = this;
      const mw = minimapCanvas.width;
      const mh = minimapCanvas.height;
      const sx = mw / WORLD_WIDTH;
      const sy = mh / WORLD_HEIGHT;

      mctx.clearRect(0, 0, mw, mh);
      mctx.fillStyle = "#a5dc8d";
      mctx.fillRect(0, 0, mw, mh);
      // 東西向自行車聯絡道、園區主軸步道與中心東路/中心路示意線
      mctx.strokeStyle = "#d9825b";
      mctx.lineWidth = 2.5;
      mctx.beginPath();
      mctx.moveTo(740 * sx, 1120 * sy);
      mctx.lineTo(740 * sx, 1480 * sy);
      mctx.lineTo(560 * sx, 1480 * sy);
      mctx.lineTo(560 * sx, 1995 * sy);
      mctx.moveTo(2520 * sx, 1105 * sy);
      mctx.lineTo(3520 * sx, 1105 * sy);
      mctx.lineTo(3520 * sx, 1985 * sy);
      mctx.lineTo(3745 * sx, 1985 * sy);
      mctx.stroke();

      mctx.strokeStyle = "#d9c297";
      mctx.lineWidth = 2;
      mctx.beginPath();
      mctx.moveTo(1435 * sx, 1120 * sy);
      mctx.lineTo(2080 * sx, 1120 * sy);
      mctx.lineTo(2520 * sx, 1105 * sy);
      mctx.moveTo(1380 * sx, 1520 * sy);
      mctx.lineTo(1380 * sx, 2030 * sy);
      mctx.lineTo(1430 * sx, 2030 * sy);
      mctx.lineTo(1430 * sx, 2170 * sy);
      mctx.lineTo(1401 * sx, 2170 * sy);
      mctx.moveTo(1380 * sx, 1540 * sy);
      mctx.lineTo(1920 * sx, 1540 * sy);
      mctx.stroke();

      // 中心東路（南北幹道＋南端迴轉廣場）與 中心路（西側東西幹道）
      mctx.fillStyle = "#6c757d";
      mctx.fillRect(1345 * sx, 60 * sy, 70 * sx, 1460 * sy);
      mctx.fillRect(740 * sx, 1088 * sy, 640 * sx, 64 * sy);
      mctx.beginPath();
      mctx.arc(1380 * sx, 1520 * sy, 78 * sx, 0, Math.PI * 2);
      mctx.fill();

      // 樹谷草原（柔和暖陽嫩草綠＋淡淡描邊，不再螢光刺眼）
      mctx.fillStyle = "#c7eb98";
      mctx.fillRect(GRASSLAND_BOUNDS.x * sx, GRASSLAND_BOUNDS.y * sy, GRASSLAND_BOUNDS.w * sx, GRASSLAND_BOUNDS.h * sy);
      mctx.strokeStyle = "#8bc464";
      mctx.lineWidth = 1;
      mctx.strokeRect(GRASSLAND_BOUNDS.x * sx, GRASSLAND_BOUNDS.y * sy, GRASSLAND_BOUNDS.w * sx, GRASSLAND_BOUNDS.h * sy);
      // 科學館、樹谷農場、冒險體驗場
      mctx.fillStyle = "#6ca1af";
      mctx.fillRect(MUSEUM_BOUNDS.x * sx, MUSEUM_BOUNDS.y * sy, MUSEUM_BOUNDS.w * sx, MUSEUM_BOUNDS.h * sy);
      mctx.fillStyle = "#e0e59a";
      mctx.fillRect(FARM_BOUNDS.x * sx, FARM_BOUNDS.y * sy, FARM_BOUNDS.w * sx, FARM_BOUNDS.h * sy);
      mctx.fillStyle = "#6eb881";
      mctx.fillRect(ADVENTURE_BOUNDS.x * sx, ADVENTURE_BOUNDS.y * sy, ADVENTURE_BOUNDS.w * sx, ADVENTURE_BOUNDS.h * sy);
      // 西側聚落：太陽能停車場、懷舊餐廳、音樂廳服務中心、7-ELEVEN、東側歐風小屋
      mctx.fillStyle = "#495057";
      mctx.fillRect(PARKING_LOT_RECT.x * sx, PARKING_LOT_RECT.y * sy, PARKING_LOT_RECT.w * sx, PARKING_LOT_RECT.h * sy);
      mctx.fillStyle = "#d9c6a5";
      mctx.fillRect(SERVICE_CENTER_RECT.x * sx, SERVICE_CENTER_RECT.y * sy, SERVICE_CENTER_RECT.w * sx, SERVICE_CENTER_RECT.h * sy);
      mctx.fillStyle = "#c46d53";
      mctx.fillRect(RESTAURANT_RECT.x * sx, RESTAURANT_RECT.y * sy, RESTAURANT_RECT.w * sx, RESTAURANT_RECT.h * sy);
      mctx.fillStyle = "#f26419";
      mctx.fillRect(SEVEN_ELEVEN_RECT.x * sx, SEVEN_ELEVEN_RECT.y * sy, SEVEN_ELEVEN_RECT.w * sx, SEVEN_ELEVEN_RECT.h * sy);
      mctx.fillStyle = "#d89b6e";
      mctx.fillRect(TREE_VALLEY_COTTAGE_RECT.x * sx, TREE_VALLEY_COTTAGE_RECT.y * sy, TREE_VALLEY_COTTAGE_RECT.w * sx, TREE_VALLEY_COTTAGE_RECT.h * sy);
      // 裝飾建築與涼亭（綠能館舍、苗圃溫室、生態工作站、休憩涼亭）
      for (const db of DECOR_BUILDINGS) {
        mctx.fillStyle = db.kind === "nursery" ? "#84d2a8" : db.kind === "eco_tech" ? "#b8c7d4" : db.kind === "eco_cabin" ? "#c89f72" : "#a8875b";
        mctx.fillRect(db.x * sx, db.y * sy, db.w * sx, db.h * sy);
      }
      // 西側風之谷「曼陀林湖」+ 曼陀林橋
      mctx.fillStyle = "#5fc7e6";
      mctx.beginPath();
      mctx.ellipse(425 * sx, 2180 * sy, 195 * sx, 145 * sy, 0, 0, Math.PI * 2);
      mctx.fill();
      mctx.beginPath();
      mctx.ellipse(630 * sx, 2180 * sy, 125 * sx, 78 * sy, 0, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = "#c88f56";
      mctx.fillRect(536 * sx, 2030 * sy, 48 * sx, 295 * sy);
      // 東側樹之谷「瘦砂湖」大型湖泊 + 觀景木棧橋
      mctx.fillStyle = "#5fc7e6";
      mctx.beginPath();
      mctx.ellipse(3800 * sx, 2245 * sy, 265 * sx, 185 * sy, 0, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = "#c88f56";
      mctx.fillRect(3718 * sx, 2015 * sy, 54 * sx, 110 * sy);

      for (const fac of state.facilities) {
        mctx.fillStyle = state.stamps.has(fac.id) ? "#2b8a3e" : "#ffd43b";
        mctx.beginPath();
        mctx.arc(fac.x * sx, fac.y * sy, 3.2, 0, Math.PI * 2);
        mctx.fill();
      }

      mctx.fillStyle = "#ff4d4f";
      mctx.strokeStyle = "#fff";
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      mctx.arc(state.player.x * sx, state.player.y * sy, 4.5, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
    }
  }

  window.TreeValley.World3DRenderer = World3DRenderer;
})();
