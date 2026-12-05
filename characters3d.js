window.TreeValley = window.TreeValley || {};

(() => {
  function mat(color, roughness = 0.72, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, ...extra });
  }

  function makeBox(w, h, d, color, roughness = 0.72) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeSphere(r, color, roughness = 0.65, wSeg = 20, hSeg = 16) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, wSeg, hSeg), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeCyl(rt, rb, h, color, roughness = 0.72, seg = 16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function getPresetColors(preset) {
    if (preset === "ribbon") {
      return {
        shirt: 0xfff8fa,
        overall: 0x9b2668,
        shoe: 0xff4d7d,
        bag: 0x3ec4b6,
        bagTrim: 0x9bf0e6,
        hair: 0x382217,
        hat: 0xf24b7c,
        brim: 0xffc8d8,
        tie: 0xffbe0b
      };
    }
    if (preset === "dino") {
      return {
        shirt: 0xfffdf5,
        overall: 0x2b3d6b,
        shoe: 0xff7b39,
        bag: 0xff7b39,
        bagTrim: 0xffc39e,
        hair: 0x33221c,
        hat: 0x1aa87c,
        brim: 0x7ae8c2,
        tie: 0x1aa87c
      };
    }
    // 預設經典探險家：活力珊瑚紅帽 + 雪白領襯衫 + 深海丹寧吊帶褲 + 亮黃小書包（與草地／石板高對比！）
    return {
      shirt: 0xffffff,
      overall: 0x2654b8,
      shoe: 0xe6453a,
      bag: 0xffbe0b,
      bagTrim: 0xffe478,
      hair: 0x382217,
      hat: 0xf04e42,
      brim: 0xfff8eb,
      tie: 0xff922b
    };
  }

  /**
   * 3D 動物森友會超可愛高對比小學生主角（立體劉海、閃亮雙高光大眼、微笑櫻桃小嘴）
   */
  function buildProtagonist3D(preset = "explorer") {
    const pal = getPresetColors(preset);
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 22),
      new THREE.MeshBasicMaterial({ color: 0x1e3318, transparent: true, opacity: 0.28 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);

    // 雙腿 + 白短襪 + 圓頭小球鞋
    const legL = new THREE.Group();
    legL.position.set(-0.2, 0.58, 0);
    const legMeshL = makeCyl(0.11, 0.1, 0.34, pal.overall);
    legMeshL.position.y = -0.16;
    const sockL = makeCyl(0.105, 0.1, 0.12, 0xffffff);
    sockL.position.y = -0.36;
    const shoeL = makeSphere(0.15, pal.shoe);
    shoeL.scale.set(1, 0.72, 1.38);
    shoeL.position.set(0, -0.46, 0.06);
    legL.add(legMeshL, sockL, shoeL);

    const legR = new THREE.Group();
    legR.position.set(0.2, 0.58, 0);
    const legMeshR = makeCyl(0.11, 0.1, 0.34, pal.overall);
    legMeshR.position.y = -0.16;
    const sockR = makeCyl(0.105, 0.1, 0.12, 0xffffff);
    sockR.position.y = -0.36;
    const shoeR = makeSphere(0.15, pal.shoe);
    shoeR.scale.set(1, 0.72, 1.38);
    shoeR.position.set(0, -0.46, 0.06);
    legR.add(legMeshR, sockR, shoeR);
    bodyGroup.add(legL, legR);

    // 上身（白襯衫 + 吊帶褲/百褶裙 + 金扣）
    const torso = makeCyl(0.32, 0.37, 0.62, pal.shirt);
    torso.position.y = 0.9;
    const overallLower = makeCyl(0.35, preset === "ribbon" ? 0.48 : 0.38, 0.36, pal.overall);
    overallLower.position.y = 0.72;
    bodyGroup.add(torso, overallLower);

    // 吊帶與小金扣
    for (const sx of [-0.15, 0.15]) {
      const strap = makeBox(0.08, 0.32, 0.42, pal.overall);
      strap.position.set(sx, 0.98, 0.04);
      const btn = makeSphere(0.045, 0xffd43b, 0.3);
      btn.position.set(sx, 0.88, 0.31);
      bodyGroup.add(strap, btn);
    }

    const collar = makeCyl(0.25, 0.34, 0.1, 0xffffff);
    collar.position.y = 1.19;
    const tie = makeSphere(0.08, pal.tie);
    tie.position.set(0, 1.13, 0.3);
    bodyGroup.add(collar, tie);

    // 日系硬殼書包
    const bag = makeBox(0.58, 0.58, 0.28, pal.bag, 0.5);
    bag.position.set(0, 0.94, -0.35);
    const bagFlap = makeBox(0.54, 0.32, 0.08, pal.bagTrim, 0.5);
    bagFlap.position.set(0, 1.04, -0.47);
    const clasp = makeSphere(0.06, 0xe9ecef, 0.25);
    clasp.position.set(0, 0.88, -0.51);
    bodyGroup.add(bag, bagFlap, clasp);

    // 雙手樞軸
    const armL = new THREE.Group();
    armL.position.set(-0.4, 1.13, 0);
    const armCylL = makeCyl(0.095, 0.085, 0.38, pal.shirt);
    armCylL.position.y = -0.17;
    const handL = makeSphere(0.115, 0xffe4c4);
    handL.position.y = -0.39;
    armL.add(armCylL, handL);

    const armR = new THREE.Group();
    armR.position.set(0.4, 1.13, 0);
    const armCylR = makeCyl(0.095, 0.085, 0.38, pal.shirt);
    armCylR.position.y = -0.17;
    const handR = makeSphere(0.115, 0xffe4c4);
    handR.position.y = -0.39;
    armR.add(armCylR, handR);
    bodyGroup.add(armL, armR);

    // 超可愛圓潤大頭（動森招牌約 1:1 大頭身比例！）
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.82, 0);
    headGroup.scale.setScalar(1.24);
    bodyGroup.add(headGroup);

    const head = makeSphere(0.54, 0xffe6ca, 0.72, 26, 20);
    head.receiveShadow = false;
    head.scale.set(1.06, 0.95, 1.0);
    headGroup.add(head);

    // 雙耳
    for (const sx of [-0.55, 0.55]) {
      const ear = makeSphere(0.125, 0xffd5ab);
      ear.receiveShadow = false;
      ear.position.set(sx, -0.02, 0);
      headGroup.add(ear);
    }

    // 蓬鬆立體頭髮 + 帥氣側分劉海（告別圓球捲髮，改為俐落尖尾瀏海！）
    const hairBack = makeSphere(0.555, pal.hair, 0.78);
    hairBack.receiveShadow = false;
    hairBack.position.set(0, 0.08, -0.06);
    headGroup.add(hairBack);

    if (preset === "explorer") {
      // 男生帥氣斜分片狀劉海與俐落鬢角（無顆粒感圓球！）
      for (const [bx, by, bz, rx, ry, rz, sx, sy, sz] of [
        [-0.22, 0.25, 0.41, 0.2, 0, 0.45, 0.16, 0.32, 0.12],
        [-0.04, 0.29, 0.46, 0.25, 0, 0.28, 0.17, 0.36, 0.12],
        [0.16, 0.27, 0.44, 0.22, 0, -0.35, 0.16, 0.34, 0.12],
        [0.32, 0.21, 0.34, 0.15, 0, -0.58, 0.14, 0.28, 0.11]
      ]) {
        const strand = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 10), mat(pal.hair, 0.72));
        strand.castShadow = false;
        strand.receiveShadow = false;
        strand.scale.set(sx, sy, sz);
        strand.rotation.set(rx, ry, rz + Math.PI);
        strand.position.set(bx, by, bz);
        headGroup.add(strand);
      }
      // 帥氣俐落兩側鬢角
      for (const side of [-1, 1]) {
        const sideburn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 8), mat(pal.hair, 0.74));
        sideburn.castShadow = false;
        sideburn.rotation.set(0.15, 0, Math.PI - side * 0.22);
        sideburn.position.set(side * 0.46, 0.02, 0.18);
        headGroup.add(sideburn);
      }
    } else {
      for (const [bx, by, bz, br] of [
        [-0.24, 0.21, 0.42, 0.14],
        [-0.08, 0.24, 0.46, 0.145],
        [0.09, 0.24, 0.46, 0.145],
        [0.25, 0.21, 0.42, 0.14],
        [-0.43, 0.04, 0.24, 0.15],
        [0.43, 0.04, 0.24, 0.15]
      ]) {
        const tuft = makeSphere(br, pal.hair, 0.78, 12, 10);
        tuft.castShadow = false;
        tuft.receiveShadow = false;
        tuft.position.set(bx, by, bz);
        headGroup.add(tuft);
      }
    }

    if (preset === "ribbon") {
      for (const sx of [-0.56, 0.56]) {
        const tail = makeSphere(0.21, pal.hair, 0.78);
        tail.position.set(sx, -0.17, -0.14);
        headGroup.add(tail);
      }
    }

    // 動森大眼（雙層眼神高光 + 可愛彎眉毛）+ 粉嫩腮紅 + 粉鼻 + 開心微笑小嘴
    for (const sx of [-0.195, 0.195]) {
      const eye = makeSphere(0.115, 0x261810, 0.15);
      eye.castShadow = false;
      eye.receiveShadow = false;
      eye.scale.set(0.88, 1.2, 0.52);
      eye.position.set(sx, -0.02, 0.48);

      const shineTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shineTop.position.set(sx - 0.032, 0.035, 0.535);

      const shineBot = new THREE.Mesh(
        new THREE.SphereGeometry(0.02, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shineBot.position.set(sx + 0.03, -0.055, 0.53);

      const blush = makeSphere(0.115, 0xff7597, 0.9);
      blush.castShadow = false;
      blush.receiveShadow = false;
      blush.scale.set(1.25, 0.72, 0.3);
      blush.position.set(sx * 1.52, -0.145, 0.44);

      headGroup.add(eye, shineTop, shineBot, blush);
    }

    // 粉嫩動森小鼻 + 甜甜微笑嘴角
    const nose = makeSphere(0.068, 0xff6b7a, 0.45);
    nose.castShadow = false;
    nose.receiveShadow = false;
    nose.scale.set(1.15, 0.9, 1.0);
    nose.position.set(0, -0.09, 0.54);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.018, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x8f4332 })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.18, 0.515);
    headGroup.add(nose, smile);

    // 帥氣男生的眉宇神采
    if (preset === "explorer") {
      for (const sx of [-0.195, 0.195]) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.04), mat(pal.hair));
        brow.position.set(sx, 0.15, 0.48);
        brow.rotation.z = sx < 0 ? -0.14 : 0.14;
        headGroup.add(brow);
      }
    }

    // 帽飾或男生立體短髮造型（男生不戴帽子，採用流線型斜分帥氣短髮！）
    if (preset === "explorer") {
      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.555, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mat(pal.hair, 0.72)
      );
      hairCrown.castShadow = false;
      hairCrown.position.set(0, 0.08, -0.04);
      headGroup.add(hairCrown);

      // 俐落後掠與微翹造型髮絲（流線圓錐片狀，帥氣清爽！）
      for (const [hx, hy, hz, rx, rz, sx, sy, sz] of [
        [0.05, 0.56, -0.06, -0.45, -0.25, 0.24, 0.42, 0.22],
        [-0.14, 0.52, -0.12, -0.55, 0.28, 0.2, 0.36, 0.2],
        [0.22, 0.48, -0.14, -0.5, -0.45, 0.18, 0.34, 0.18],
        [0.02, 0.58, 0.12, -0.25, -0.35, 0.15, 0.32, 0.14]
      ]) {
        const lock = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 10), mat(pal.hair, 0.7));
        lock.castShadow = false;
        lock.scale.set(sx, sy, sz);
        lock.rotation.set(rx, 0, rz);
        lock.position.set(hx, hy, hz);
        headGroup.add(lock);
      }
    } else if (preset === "ribbon") {
      const beret = makeSphere(0.49, pal.hat, 0.72);
      beret.castShadow = false;
      beret.scale.set(1.1, 0.46, 1.08);
      beret.position.set(-0.04, 0.45, -0.05);
      beret.rotation.z = 0.14;
      const bow = makeSphere(0.12, pal.tie, 0.45);
      bow.castShadow = false;
      bow.position.set(0.3, 0.48, 0.2);
      headGroup.add(beret, bow);
    } else {
      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.54, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        mat(pal.hat, 0.7)
      );
      capCrown.castShadow = false;
      capCrown.position.set(0, 0.18, -0.02);
      capCrown.rotation.x = -0.16;

      const brim = makeCyl(0.49, 0.5, 0.07, pal.brim);
      brim.castShadow = false;
      brim.scale.set(1.0, 1, 1.24);
      brim.position.set(0, 0.27, 0.22);
      brim.rotation.x = -0.18;

      const leaf = makeSphere(0.095, 0x3ec46d, 0.5);
      leaf.castShadow = false;
      leaf.scale.set(1.35, 0.72, 0.5);
      leaf.position.set(0.22, 0.45, 0.33);
      headGroup.add(capCrown, brim, leaf);

      for (const sz of [0.16, -0.02, -0.2]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), mat(0xffbe0b, 0.55));
        spike.position.set(0, 0.68, sz);
        headGroup.add(spike);
      }
    }

    root.userData = { bodyGroup, headGroup, armL, armR, legL, legR, shadowDisc };
    return root;
  }

  /**
   * 3D 動物森友會動物島民（支援觸碰互動跳躍與浮動表情！）
   */
  function buildVillager3D(npc) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x1e3318, transparent: true, opacity: 0.26 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    const col = new THREE.Color(npc.color).getHex();
    const shirtCol = new THREE.Color(npc.shirt || "#4fb872").getHex();

    const torso = makeCyl(0.33, 0.37, 0.68, shirtCol);
    torso.position.y = 0.78;
    bodyGroup.add(torso);

    for (const sx of [-0.18, 0.18]) {
      const foot = makeSphere(0.14, col);
      foot.scale.set(1, 0.7, 1.3);
      foot.position.set(sx, 0.14, 0.04);
      bodyGroup.add(foot);
    }

    for (const sx of [-0.42, 0.42]) {
      const arm = makeSphere(0.13, col);
      arm.scale.set(0.85, 1.4, 0.85);
      arm.position.set(sx, 0.84, 0.04);
      bodyGroup.add(arm);
    }

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.56;
    bodyGroup.add(headGroup);

    const head = makeSphere(0.5, col, 0.76);
    head.receiveShadow = false;
    head.scale.set(1.06, 0.94, 1.0);
    headGroup.add(head);

    if (npc.id === "npc-guide") {
      for (const sx of [-0.34, 0.34]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 8), mat(col));
        ear.castShadow = true;
        ear.position.set(sx, 0.46, 0);
        ear.rotation.z = -sx * 0.6;
        headGroup.add(ear);
      }
      const muzzle = makeSphere(0.33, 0xfff6e5);
      muzzle.receiveShadow = false;
      muzzle.scale.set(1.15, 0.65, 0.8);
      muzzle.position.set(0, -0.13, 0.25);
      headGroup.add(muzzle);
    } else if (npc.id === "npc-owl") {
      for (const sx of [-0.18, 0.18]) {
        const disc = makeSphere(0.22, 0xfff8e1);
        disc.receiveShadow = false;
        disc.scale.set(1, 1, 0.45);
        disc.position.set(sx, 0.02, 0.38);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 8, 18), mat(0xd99b18, 0.3));
        rim.position.set(sx, 0.02, 0.48);
        headGroup.add(disc, rim);
      }
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), mat(0xf7b838));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.07, 0.52);
      const bow = makeBox(0.28, 0.11, 0.08, 0xe63946);
      bow.position.set(0, -0.45, 0.36);
      headGroup.add(beak, bow);
    } else if (npc.id === "npc-capy") {
      const brim = makeCyl(0.58, 0.62, 0.07, 0xe8b84b);
      brim.castShadow = false;
      brim.position.set(0, 0.35, 0);
      const crown = makeCyl(0.3, 0.35, 0.26, 0xe8b84b);
      crown.castShadow = false;
      crown.position.set(0, 0.48, 0);
      const orange = makeSphere(0.12, 0xff7b29, 0.45);
      orange.position.set(0, 0.68, 0);
      headGroup.add(brim, crown, orange);
    } else {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
        mat(0x2d87d6, 0.5)
      );
      helmet.castShadow = false;
      helmet.position.y = 0.08;
      headGroup.add(helmet);
    }

    for (const sx of [-0.18, 0.18]) {
      const eye = makeSphere(0.085, 0x261810, 0.2);
      eye.castShadow = false;
      eye.scale.set(1, npc.id === "npc-capy" ? 0.38 : 1.15, 0.55);
      eye.position.set(sx, 0.02, 0.46);
      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shine.position.set(sx - 0.02, 0.05, 0.5);
      const blush = makeSphere(0.08, 0xff7b9c, 0.9);
      blush.castShadow = false;
      blush.scale.set(1.2, 0.7, 0.3);
      blush.position.set(sx * 1.45, -0.09, 0.42);
      headGroup.add(eye, shine, blush);
    }

    root.userData = { bodyGroup, headGroup, hopTimer: 0, emoteSprite: null };
    return root;
  }

  window.TreeValley.Characters3D = {
    buildProtagonist3D,
    buildVillager3D
  };
})();
