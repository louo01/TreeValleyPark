window.TreeValley = window.TreeValley || {};

(() => {
  /**
   * 高飽和暖彩程序化紋理產生器
   */
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function createGrassTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    // 更濃郁飽滿的森林翠綠草地（襯托主角與建築）
    ctx.fillStyle = "#5fb84c";
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const odd = (y / 32) % 2;
        const px = x + odd * 16;
        ctx.fillStyle = "rgba(82, 166, 66, 0.55)";
        ctx.beginPath();
        ctx.moveTo(px, y + 4);
        ctx.quadraticCurveTo(px + 9, y + 14, px + 7, y + 19);
        ctx.quadraticCurveTo(px, y + 21, px - 7, y + 19);
        ctx.quadraticCurveTo(px - 9, y + 14, px, y + 4);
        ctx.fill();
      }
    }
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(122, 206, 98, 0.35)" : "rgba(62, 134, 48, 0.25)";
      ctx.beginPath();
      ctx.arc((i * 73) % 256, (i * 137) % 256, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 16);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStonePathTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    // 細緻暖沙色公園石板鋪面（不規則交錯磚塊，配合 UV 世界比例縮放不變形）
    ctx.fillStyle = "#cfc3a6";
    ctx.fillRect(0, 0, 256, 256);

    const rows = 4;
    const cols = 4;
    const cellW = 256 / cols;
    const cellH = 256 / rows;
    const tones = ["#ebe1ca", "#e4d8bd", "#dfd1b2", "#efe6d2"];

    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cellW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const px = col * cellW + shift + 3;
        const py = r * cellH + 3;
        const pw = cellW - 6;
        const ph = cellH - 6;
        ctx.fillStyle = tones[(r * 3 + col + 4) % tones.length];
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 8);
        ctx.fill();
        ctx.strokeStyle = "rgba(168, 148, 114, 0.45)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createAsphaltTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#5c6570";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const x = (i * 79 + 17) % 256;
      const y = (i * 131 + 29) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.06)" : "rgba(30, 36, 42, 0.08)";
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBikePathTexture(withLines = true) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    // 溫潤陶紅磚色園區自行車道鋪面
    ctx.fillStyle = "#c97b63";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      const x = (i * 71 + 11) % 256;
      const y = (i * 119 + 23) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 238, 224, 0.1)" : "rgba(130, 62, 44, 0.09)";
      ctx.fillRect(x, y, 3, 2);
    }
    if (withLines) {
      // 兩側淡淡乳白邊線
      ctx.fillStyle = "rgba(255, 250, 238, 0.72)";
      ctx.fillRect(0, 10, 256, 8);
      ctx.fillRect(0, 238, 256, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBrickTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#c44d34";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#a83b24";
    for (let y = 0; y < 128; y += 16) {
      const off = (y / 16) % 2 ? 16 : 0;
      for (let x = -16 + off; x < 128; x += 32) {
        ctx.fillRect(x + 2, y + 2, 28, 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWoodTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#9c6234";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#7d4b23";
    for (let y = 0; y < 128; y += 16) {
      ctx.fillRect(0, y, 128, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#299ec9";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const x = (i * 53) % 230 + 12;
      const y = (i * 89) % 230 + 12;
      ctx.beginPath();
      ctx.arc(x, y, 14 + (i % 3) * 6, 0.2, 2.1);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMeadowTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    // 溫潤自然的日照草坪綠（無螢光感，與周圍森林草地和諧過渡）
    ctx.fillStyle = "#76c054";
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 90; i++) {
      const x = (i * 67 + 19) % 256;
      const y = (i * 113 + 31) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(136, 206, 98, 0.45)" : "rgba(102, 174, 72, 0.35)";
      ctx.beginPath();
      ctx.ellipse(x, y, 8 + (i % 5), 5 + (i % 4), (i % 6) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // 零星小草叢與柔和雛菊點綴
    for (let i = 0; i < 28; i++) {
      const x = 24 + ((i * 83) % 208);
      const y = 24 + ((i * 149) % 208);
      ctx.fillStyle = i % 3 === 0 ? "rgba(255, 250, 224, 0.72)" : "rgba(255, 232, 163, 0.55)";
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 外緣柔和羽化漸層，讓大草原與周圍地貌自然融合無生硬方塊邊
    ctx.globalCompositeOperation = "destination-in";
    const grad = ctx.createRadialGradient(128, 128, 72, 128, 128, 126);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.75, "rgba(255, 255, 255, 0.92)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = "source-over";

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  window.TreeValley.Textures3D = {
    createGrassTexture,
    createMeadowTexture,
    createStonePathTexture,
    createAsphaltTexture,
    createBikePathTexture,
    createBrickTexture,
    createWoodTexture,
    createWaterTexture
  };
})();
