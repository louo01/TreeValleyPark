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
      // 氣質風女生：栗棕長髮 + 奶白針織襯衫 + 乾燥玫瑰百褶裙 + 焦糖小背包 + 瑪麗珍鞋
      return {
        shirt: 0xfffaf2,
        jacket: 0xf7efe4,
        overall: 0xb85c70,
        trim: 0xfbe9ee,
        shoe: 0x5a3529,
        bag: 0xd4a373,
        bagTrim: 0xfaedcd,
        hair: 0x4e3022,
        accessory: 0xfff8f0,
        tie: 0xc9647a,
        belt: 0x8d5548
      };
    }
    // 帥氣風男生：深萃咖啡短髮 + 學院風深海軍藍外套 + 純白內搭 + 炭藍修身長褲 + 焦糖皮感斜背包
    return {
      shirt: 0xffffff,
      jacket: 0x1f3a60,
      overall: 0x2f3b52,
      trim: 0x38bdf8,
      shoe: 0x1e293b,
      bag: 0xc67d38,
      bagTrim: 0xe6a15c,
      hair: 0x241a16,
      accessory: 0x38bdf8,
      tie: 0x2b4c7e,
      belt: 0x6b3e26
    };
  }

  /**
   * 3D 帥氣風男生 & 氣質風女生主角
   */
  function buildProtagonist3D(preset = "explorer") {
    const isGirl = preset === "ribbon";
    const pal = getPresetColors(preset);
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 22),
      new THREE.MeshBasicMaterial({ color: 0x1e3318, transparent: true, opacity: 0.28 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);

    // 雙腿 + 短襪 + 鞋款（男生潮流運動鞋 / 女生典雅瑪麗珍鞋）
    const legSkinOrSock = isGirl ? 0xfff8f0 : pal.overall;
    const legL = new THREE.Group();
    legL.position.set(-0.18, 0.58, 0);
    const legMeshL = makeCyl(0.1, 0.09, 0.34, legSkinOrSock);
    legMeshL.position.y = -0.16;
    const cuffL = makeCyl(0.098, 0.095, 0.1, isGirl ? 0xfff8f0 : 0xf1f5f9);
    cuffL.position.y = -0.35;
    const shoeL = makeSphere(0.145, pal.shoe);
    shoeL.scale.set(0.96, 0.68, 1.38);
    shoeL.position.set(0, -0.45, 0.06);
    const soleL = makeCyl(0.135, 0.14, 0.04, isGirl ? 0x3d2219 : 0xffffff);
    soleL.scale.set(0.95, 1, 1.35);
    soleL.position.set(0, -0.5, 0.06);
    legL.add(legMeshL, cuffL, shoeL, soleL);

    const legR = new THREE.Group();
    legR.position.set(0.18, 0.58, 0);
    const legMeshR = makeCyl(0.1, 0.09, 0.34, legSkinOrSock);
    legMeshR.position.y = -0.16;
    const cuffR = makeCyl(0.098, 0.095, 0.1, isGirl ? 0xfff8f0 : 0xf1f5f9);
    cuffR.position.y = -0.35;
    const shoeR = makeSphere(0.145, pal.shoe);
    shoeR.scale.set(0.96, 0.68, 1.38);
    shoeR.position.set(0, -0.45, 0.06);
    const soleR = makeCyl(0.135, 0.14, 0.04, isGirl ? 0x3d2219 : 0xffffff);
    soleR.scale.set(0.95, 1, 1.35);
    soleR.position.set(0, -0.5, 0.06);
    legR.add(legMeshR, cuffR, shoeR, soleR);
    bodyGroup.add(legL, legR);

    if (!isGirl) {
      // ===== 帥氣男生穿搭：白內搭 + 開襟深海軍藍學院風外套 + 金扣皮帶 =====
      const innerTee = makeCyl(0.3, 0.34, 0.64, pal.shirt);
      innerTee.position.y = 0.91;
      const pantsTop = makeCyl(0.34, 0.36, 0.3, pal.overall);
      pantsTop.position.y = 0.66;
      const belt = makeCyl(0.355, 0.355, 0.075, pal.belt);
      belt.position.y = 0.77;
      const buckle = makeBox(0.1, 0.07, 0.05, 0xfbbf24, 0.3);
      buckle.position.set(0, 0.77, 0.34);
      bodyGroup.add(innerTee, pantsTop, belt, buckle);

      // 外套兩側開襟片與後背剪裁（正面中間留白呈現俐落開襟層次）
      const jacketBack = makeBox(0.48, 0.5, 0.22, pal.jacket, 0.68);
      jacketBack.position.set(0, 0.97, -0.09);
      bodyGroup.add(jacketBack);
      for (const sx of [-0.19, 0.19]) {
        const panel = makeBox(0.22, 0.5, 0.3, pal.jacket, 0.68);
        panel.position.set(sx, 0.97, 0.08);
        const lapel = makeBox(0.08, 0.24, 0.1, 0x2c4e7e, 0.65);
        lapel.position.set(sx * 0.65, 1.12, 0.27);
        lapel.rotation.z = sx < 0 ? -0.22 : 0.22;
        bodyGroup.add(panel, lapel);
      }
      // 帥氣領口線條裝飾
      const collarRing = makeCyl(0.24, 0.32, 0.09, pal.jacket);
      collarRing.position.y = 1.21;
      const accentZip = makeBox(0.05, 0.18, 0.05, pal.trim, 0.4);
      accentZip.position.set(-0.22, 1.05, 0.26);
      bodyGroup.add(collarRing, accentZip);
    } else {
      // ===== 氣質女生穿搭：奶白開襟荷葉領上衣 + 乾燥玫瑰百褶裙 + 緞帶蝴蝶結 =====
      const blouse = makeCyl(0.29, 0.33, 0.58, pal.shirt);
      blouse.position.y = 0.95;
      const skirt = makeCyl(0.31, 0.52, 0.48, pal.overall, 0.76, 20);
      skirt.position.y = 0.68;
      const skirtHem = makeCyl(0.515, 0.53, 0.05, pal.trim);
      skirtHem.position.y = 0.46;
      const waistRibbon = makeCyl(0.325, 0.325, 0.07, pal.tie);
      waistRibbon.position.y = 0.89;
      bodyGroup.add(blouse, skirt, skirtHem, waistRibbon);

      // 柔美立體褶紋裝飾
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const pleat = makeBox(0.04, 0.42, 0.06, 0x9e495c, 0.78);
        pleat.position.set(Math.sin(ang) * 0.41, 0.67, Math.cos(ang) * 0.41);
        pleat.rotation.y = ang;
        bodyGroup.add(pleat);
      }

      // 典雅水手／荷葉領與胸前絲帶蝴蝶結 + 珍珠鈕扣
      const collar = makeCyl(0.27, 0.35, 0.09, 0xffffff);
      collar.position.y = 1.19;
      const bowCenter = makeSphere(0.055, pal.tie, 0.45);
      bowCenter.position.set(0, 1.11, 0.3);
      bodyGroup.add(collar, bowCenter);
      for (const bx of [-0.075, 0.075]) {
        const wing = makeSphere(0.065, pal.tie, 0.48);
        wing.scale.set(1.25, 0.72, 0.5);
        wing.position.set(bx, 1.11, 0.29);
        wing.rotation.z = bx < 0 ? 0.28 : -0.28;
        bodyGroup.add(wing);
      }
      for (const py of [1.0, 0.92]) {
        const pearl = makeSphere(0.028, 0xffffff, 0.25);
        pearl.position.set(0, py, 0.31);
        bodyGroup.add(pearl);
      }
    }

    // 背包（男生質感皮革方包 / 女生圓潤焦糖迷你雙肩包）
    if (!isGirl) {
      const bag = makeBox(0.52, 0.54, 0.24, pal.bag, 0.55);
      bag.position.set(0, 0.94, -0.34);
      const bagFlap = makeBox(0.48, 0.28, 0.07, pal.bagTrim, 0.52);
      bagFlap.position.set(0, 1.04, -0.45);
      const clasp = makeBox(0.09, 0.09, 0.05, 0xfbbf24, 0.3);
      clasp.position.set(0, 0.91, -0.49);
      bodyGroup.add(bag, bagFlap, clasp);
    } else {
      const miniBag = makeSphere(0.24, pal.bag, 0.55);
      miniBag.scale.set(1.05, 1.12, 0.72);
      miniBag.position.set(0, 0.92, -0.34);
      const miniFlap = makeSphere(0.2, pal.bagTrim, 0.55);
      miniFlap.scale.set(1.02, 0.7, 0.65);
      miniFlap.position.set(0, 1.02, -0.38);
      const goldClasp = makeSphere(0.04, 0xfbbf24, 0.25);
      goldClasp.position.set(0, 0.92, -0.5);
      bodyGroup.add(miniBag, miniFlap, goldClasp);
    }

    // 雙手樞軸（男生外套袖 / 女生針織袖）
    const sleeveCol = isGirl ? pal.shirt : pal.jacket;
    const armL = new THREE.Group();
    armL.position.set(-0.38, 1.13, 0);
    const armCylL = makeCyl(0.092, 0.082, 0.38, sleeveCol);
    armCylL.position.y = -0.17;
    const handL = makeSphere(0.105, 0xffe4c4);
    handL.position.y = -0.39;
    armL.add(armCylL, handL);

    const armR = new THREE.Group();
    armR.position.set(0.38, 1.13, 0);
    const armCylR = makeCyl(0.092, 0.082, 0.38, sleeveCol);
    armCylR.position.y = -0.17;
    const handR = makeSphere(0.105, 0xffe4c4);
    handR.position.y = -0.39;
    armR.add(armCylR, handR);
    bodyGroup.add(armL, armR);

    // 頭身比例（帥氣與氣質兼具的 1.18x 精緻比例）
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.8, 0);
    headGroup.scale.setScalar(1.18);
    bodyGroup.add(headGroup);

    const head = makeSphere(0.53, isGirl ? 0xffe9d6 : 0xffe4ca, 0.7, 26, 20);
    head.receiveShadow = false;
    head.scale.set(1.01, 0.98, 0.97);
    headGroup.add(head);

    // 雙耳
    for (const sx of [-0.52, 0.52]) {
      const ear = makeSphere(0.11, 0xffd5b0);
      ear.receiveShadow = false;
      ear.scale.set(0.85, 1.05, 0.75);
      ear.position.set(sx, -0.02, 0);
      headGroup.add(ear);
    }

    // 髮型基底
    const hairBack = makeSphere(0.545, pal.hair, 0.74);
    hairBack.receiveShadow = false;
    hairBack.position.set(0, 0.08, -0.06);
    headGroup.add(hairBack);

    if (!isGirl) {
      // ===== 帥氣風男生髮型：流線斜分平滑前髮 + 俐落鬢角（無顆粒球感！） =====
      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.545, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mat(pal.hair, 0.68)
      );
      hairCrown.castShadow = false;
      hairCrown.scale.set(1.03, 1.02, 1.02);
      hairCrown.position.set(0, 0.08, -0.03);
      headGroup.add(hairCrown);

      // 俐落斜分流線大瀏海（寬薄片狀斜掠額頭，展現俐落輪廓與單側眉眼）
      const mainSweep = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.54, 12), mat(pal.hair, 0.68));
      mainSweep.castShadow = false;
      mainSweep.scale.set(1.15, 1.0, 0.36);
      mainSweep.rotation.set(0.32, 0.15, -2.18);
      mainSweep.position.set(0.06, 0.33, 0.43);

      const leftSweep = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 12), mat(pal.hair, 0.68));
      leftSweep.castShadow = false;
      leftSweep.scale.set(1.05, 1.0, 0.36);
      leftSweep.rotation.set(0.28, -0.22, 2.38);
      leftSweep.position.set(-0.22, 0.28, 0.38);

      const centerTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 10), mat(pal.hair, 0.68));
      centerTip.castShadow = false;
      centerTip.scale.set(0.95, 1.0, 0.34);
      centerTip.rotation.set(0.26, 0.05, -2.65);
      centerTip.position.set(-0.04, 0.26, 0.46);
      headGroup.add(mainSweep, leftSweep, centerTip);

      // 帥氣修長鬢角
      for (const side of [-1, 1]) {
        const sideburn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 8), mat(pal.hair, 0.7));
        sideburn.castShadow = false;
        sideburn.scale.set(0.7, 1.0, 1.15);
        sideburn.rotation.set(0.14, 0, Math.PI - side * 0.18);
        sideburn.position.set(side * 0.47, 0.01, 0.19);
        headGroup.add(sideburn);
      }
    } else {
      // ===== 氣質風女生髮型：柔順中分八字波浪瀏海 + 修顏長髮 + 優雅披肩長髮 + 珍珠髮箍 =====
      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.545, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mat(pal.hair, 0.68)
      );
      hairCrown.castShadow = false;
      hairCrown.position.set(0, 0.08, -0.04);
      headGroup.add(hairCrown);

      // 柔順八字分線長瀏海（寬幅滑順弧形，完美銜接鬢髮無凹凸塊狀感！）
      for (const side of [-1, 1]) {
        const curtain = makeSphere(1, pal.hair, 0.68, 16, 12);
        curtain.castShadow = false;
        curtain.receiveShadow = false;
        curtain.scale.set(0.29, 0.16, 0.14);
        curtain.rotation.set(0.26, side * 0.42, -side * 0.46);
        curtain.position.set(side * 0.21, 0.29, 0.39);
        headGroup.add(curtain);
      }

      // 臉龐兩側優雅垂落鎖骨長髮束
      for (const side of [-1, 1]) {
        const sideLock = makeSphere(1, pal.hair, 0.7, 12, 10);
        sideLock.castShadow = false;
        sideLock.scale.set(0.11, 0.44, 0.12);
        sideLock.rotation.set(0.06, 0, side * 0.14);
        sideLock.position.set(side * 0.46, -0.22, 0.12);
        headGroup.add(sideLock);
      }

      // 背後披肩柔順長髮（微捲發尾弧度）
      const backDrape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.56, 0.72, 18, 1, false, Math.PI * 0.52, Math.PI * 0.96),
        mat(pal.hair, 0.72)
      );
      backDrape.castShadow = false;
      backDrape.position.set(0, -0.28, -0.1);
      const lowerCurl = makeSphere(1, pal.hair, 0.7);
      lowerCurl.castShadow = false;
      lowerCurl.scale.set(0.48, 0.18, 0.2);
      lowerCurl.position.set(0, -0.62, -0.24);
      headGroup.add(backDrape, lowerCurl);

      // 氣質奶白珍珠髮箍 + 側邊乾燥玫瑰小蝴蝶結髮夾
      const headband = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.036, 10, 24, Math.PI),
        mat(pal.accessory, 0.35)
      );
      headband.position.set(0, 0.14, 0.02);
      headband.rotation.x = -0.18;
      headGroup.add(headband);

      for (const px of [-0.28, -0.14, 0, 0.14, 0.28]) {
        const py = Math.sqrt(Math.max(0.02, 0.54 * 0.54 - px * px)) + 0.14;
        const bead = makeSphere(0.038, 0xffffff, 0.2);
        bead.castShadow = false;
        bead.position.set(px, py, 0.11);
        headGroup.add(bead);
      }

      const clipKnot = makeSphere(0.065, pal.tie, 0.4);
      clipKnot.castShadow = false;
      clipKnot.position.set(0.42, 0.26, 0.28);
      headGroup.add(clipKnot);
    }

    // 五官：男生的俊朗深眸與劍眉 / 女生的靈動亮眼與柔美睫毛
    for (const sx of [-0.185, 0.185]) {
      const eye = makeSphere(isGirl ? 0.105 : 0.098, isGirl ? 0x2b1b14 : 0x1e2433, 0.14);
      eye.castShadow = false;
      eye.receiveShadow = false;
      eye.scale.set(0.86, isGirl ? 1.15 : 1.02, 0.52);
      eye.position.set(sx, -0.02, 0.47);

      const shineTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shineTop.position.set(sx - 0.028, 0.028, 0.52);

      const shineBot = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shineBot.position.set(sx + 0.026, -0.048, 0.515);

      headGroup.add(eye, shineTop, shineBot);

      if (!isGirl) {
        // 帥氣英挺劍眉
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.04), mat(pal.hair));
        brow.position.set(sx, 0.13, 0.475);
        brow.rotation.z = sx < 0 ? -0.15 : 0.15;
        headGroup.add(brow);
      } else {
        // 氣質細緻彎眉與外眼角纖長睫毛
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.03), mat(pal.hair));
        brow.position.set(sx, 0.135, 0.47);
        brow.rotation.z = sx < 0 ? 0.12 : -0.12;
        const lash = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.03), mat(0x261810));
        lash.position.set(sx + (sx > 0 ? 0.075 : -0.075), 0.045, 0.485);
        lash.rotation.z = sx > 0 ? 0.35 : -0.35;
        headGroup.add(brow, lash);
      }
    }

    // 精緻小鼻＋微笑（男生帥氣微揚笑 / 女生溫柔甜笑）
    const nose = makeSphere(0.052, 0xf4978e, 0.5);
    nose.castShadow = false;
    nose.receiveShadow = false;
    nose.scale.set(1.05, 0.85, 0.95);
    nose.position.set(0, -0.085, 0.525);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(isGirl ? 0.072 : 0.078, 0.016, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: isGirl ? 0xb5535c : 0x8f4332 })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.175, 0.505);
    headGroup.add(nose, smile);

    root.userData = { bodyGroup, headGroup, armL, armR, legL, legR, shadowDisc };
    return root;
  }

  /**
   * 3D 園區動物導覽員（支援觸碰互動跳躍與浮動表情！）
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
      // 台灣領角鴞館長造型：心形淺色羽盤、耳羽簇、森林綠館長帽與探險領巾
      for (const sx of [-0.18, 0.18]) {
        const disc = makeSphere(0.21, 0xfff8e1);
        disc.receiveShadow = false;
        disc.scale.set(1, 1, 0.42);
        disc.position.set(sx, 0.02, 0.38);
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), mat(col));
        tuft.position.set(sx * 1.95, 0.44, -0.02);
        tuft.rotation.z = -sx * 1.4;
        headGroup.add(disc, tuft);
      }
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        mat(0x2a9d8f, 0.55)
      );
      cap.castShadow = false;
      cap.position.set(0, 0.18, -0.02);
      const brim = makeBox(0.46, 0.05, 0.24, 0x21867a, 0.55);
      brim.position.set(0, 0.22, 0.38);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), mat(0xf7b838));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.07, 0.52);
      const scarf = makeCyl(0.35, 0.37, 0.12, 0xf4a261, 0.65);
      scarf.position.set(0, -0.46, 0.02);
      const scarfKnot = makeSphere(0.08, 0xe76f51, 0.6);
      scarfKnot.position.set(0.08, -0.49, 0.36);
      headGroup.add(cap, brim, beak, scarf, scarfKnot);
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
