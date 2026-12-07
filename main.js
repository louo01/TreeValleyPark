(() => {
  const {
    FACILITIES,
    NPCS,
    ZONE_META,
    sound,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    FOSSIL_SPOTS,
    getZoneAt,
    resolveMovement,
    World3DRenderer
  } = window.TreeValley;

  const STORAGE_KEY = "treevalley_stamps_v1";
  const BONUS_KEY = "treevalley_bonus_v1";

class TreeValleyGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.minimapCanvas = document.getElementById("minimap-canvas");
    this.renderer = new World3DRenderer(this.canvas, this.minimapCanvas);

    this.state = {
      player: {
        x: ZONE_META.entrance.spawn.x,
        y: ZONE_META.entrance.spawn.y,
        speed: 255,
        dirX: 0,
        dirY: 1,
        facing: "down",
        moving: false,
        airLift: 0,
        specialMode: null,
        avatarStyle: "explorer",
        emote: null
      },
      facilities: FACILITIES,
      npcs: NPCS,
      stamps: this.loadStamps(),
      dugFossils: new Set(),
      bonusPoints: this.loadBonusPoints(),
      balloon: { x: 1460, y: 900, popped: false },
      activeFacility: null,
      nearbyNpc: null,
      moveTarget: null,
      particles: [],
      specialAnim: null
    };

    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.npcSession = null;
    this.currentModalFacility = null;
    this.passportFilter = "all";
    this.lastZone = null;
    this.lastTime = performance.now();

    this.npcLastReact = new Map();
    this.lastTouchNpcId = null;

    this.cacheDom();
    this.bindEvents();
    this.resizeCanvas();
    if (this.renderer.snapCameraTo) {
      this.renderer.snapCameraTo(this.state.player.x, this.state.player.y);
    }
    this.updateStampCounter();
    this.updateZoneBadge();
    this.updateClock();
    setInterval(() => this.updateClock(), 10000);
    this.loop(performance.now());
  }

  cacheDom() {
    this.elZoneIcon = document.getElementById("zone-icon");
    this.elZoneName = document.getElementById("zone-name");
    this.elStampCounter = document.getElementById("stamp-counter");
    this.elPointsCounter = document.getElementById("miles-counter");
    this.elClockTime = document.getElementById("clock-time");
    this.elClockDate = document.getElementById("clock-date");
    this.elPassportTime = document.getElementById("passport-phone-time");

    this.elLiveCard = document.getElementById("live-intro-card");
    this.elApproachPill = document.getElementById("approach-pill");
    this.elLiveTag = document.getElementById("live-tag");
    this.elLiveStatus = document.getElementById("live-stamp-status");
    this.elLiveIcon = document.getElementById("live-icon");
    this.elLiveTitle = document.getElementById("live-title");
    this.elLiveDesc = document.getElementById("live-desc");
    this.elBtnLiveExplore = document.getElementById("btn-live-explore");

    this.elNpcBox = document.getElementById("npc-dialogue");
    this.elNpcAvatar = document.getElementById("npc-avatar-badge");
    this.elNpcName = document.getElementById("npc-nameplate");
    this.elNpcRole = document.getElementById("npc-role");
    this.elNpcProgress = document.getElementById("npc-progress");
    this.elNpcText = document.getElementById("npc-text");
    this.elBtnNpcNext = document.getElementById("btn-npc-next");
    this.elNpcNextLabel = document.getElementById("npc-next-label");

    this.elFacilityModal = document.getElementById("facility-modal");
    this.elModalRibbon = document.getElementById("modal-ribbon");
    this.elModalIcon = document.getElementById("modal-hero-icon");
    this.elModalTitle = document.getElementById("modal-title");
    this.elModalSubtitle = document.getElementById("modal-subtitle");
    this.elModalFullDesc = document.getElementById("modal-full-desc");
    this.elModalFunFact = document.getElementById("modal-fun-fact");
    this.elInteractivePrompt = document.getElementById("interactive-prompt");
    this.elInteractiveResult = document.getElementById("interactive-result");
    this.elBtnDoInteractive = document.getElementById("btn-do-interactive");
    this.elModalStampBadge = document.getElementById("modal-stamp-badge");
    this.elBtnCollectStamp = document.getElementById("btn-collect-stamp");

    this.elPassportModal = document.getElementById("passport-modal");
    this.elPassportSummary = document.getElementById("passport-summary");
    this.elPassportGrid = document.getElementById("passport-grid");

    this.elTeleportModal = document.getElementById("teleport-modal");
    this.elWelcomeModal = document.getElementById("welcome-modal");
    this.elToast = document.getElementById("toast-banner");
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resizeCanvas());
    window.addEventListener("orientationchange", () => setTimeout(() => this.resizeCanvas(), 140));

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.toLowerCase());

      if (e.key === " " || e.key === "Enter" || e.key.toLowerCase() === "e") {
        this.handleActionPress();
      } else if (e.key === "Tab" || e.key.toLowerCase() === "b") {
        e.preventDefault();
        this.toggleModal(this.elPassportModal);
        if (!this.elPassportModal.classList.contains("hidden")) {
          this.renderPassport();
        }
      } else if (e.key.toLowerCase() === "m") {
        document.getElementById("minimap-box").classList.toggle("hidden");
      } else if (e.key === "Escape") {
        this.closeAllModals();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    // 點擊 3D 世界地面直接走過去（左手操縱搖桿時忽略另一手的誤觸）
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.isAnyModalOpen()) return;
      if (Math.hypot(this.joyVec.x, this.joyVec.y) > 0.15) return;
      sound.ensureContext();
      const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
      if (!pt) return;

      if (this.state.balloon && !this.state.balloon.popped) {
        if (Math.hypot(pt.x - this.state.balloon.x, pt.y - this.state.balloon.y) < 55) {
          this.popBalloon();
          return;
        }
      }

      this.state.moveTarget = {
        x: Math.max(40, Math.min(WORLD_WIDTH - 40, pt.x)),
        y: Math.max(40, Math.min(WORLD_HEIGHT - 40, pt.y))
      };
    });

    // 表情動作列
    document.getElementById("reactions-bar").addEventListener("click", (e) => {
      const btn = e.target.closest(".react-btn");
      if (!btn) return;
      this.triggerEmote(btn.dataset.emote);
    });

    // HUD 按鈕
    document.getElementById("btn-start-game").addEventListener("click", () => {
      sound.playClick();
      sound.startBgm();
      this.elWelcomeModal.classList.add("hidden");
    });

    document.getElementById("avatar-picker").addEventListener("click", (e) => {
      const opt = e.target.closest(".avatar-opt");
      if (!opt) return;
      sound.playClick();
      document.querySelectorAll(".avatar-opt").forEach((b) => b.classList.remove("active"));
      opt.classList.add("active");
      this.state.player.avatarStyle = opt.dataset.avatar;
    });

    document.getElementById("btn-avatar").addEventListener("click", () => {
      sound.playClick();
      const styles = ["explorer", "ribbon"];
      const names = { explorer: "👦 帥氣風男生（學院外套）", ribbon: "👧 氣質風女生（優雅長髮）" };
      const idx = (styles.indexOf(this.state.player.avatarStyle) + 1) % styles.length;
      const next = styles[idx];
      this.state.player.avatarStyle = next;
      document.querySelectorAll(".avatar-opt").forEach((b) => {
        b.classList.toggle("active", b.dataset.avatar === next);
      });
      this.spawnCelebrationParticles(this.state.player.x, this.state.player.y);
      this.showToast(`✨ 已換裝為：${names[next]}`);
    });

    document.getElementById("btn-help").addEventListener("click", () => {
      sound.playClick();
      this.closeAllModals();
      this.elWelcomeModal.classList.remove("hidden");
    });

    document.getElementById("btn-sound").addEventListener("click", () => {
      const on = sound.toggle();
      document.getElementById("sound-icon").textContent = on ? "🔊" : "🔇";
    });

    document.getElementById("btn-passport").addEventListener("click", () => {
      sound.playClick();
      this.elToast.classList.add("hidden");
      this.closeAllModals();
      this.renderPassport();
      this.elPassportModal.classList.remove("hidden");
    });

    document.getElementById("btn-teleport").addEventListener("click", () => {
      sound.playClick();
      this.closeAllModals();
      this.elTeleportModal.classList.remove("hidden");
    });

    document.getElementById("btn-close-facility").addEventListener("click", () => {
      sound.playClick();
      this.elFacilityModal.classList.add("hidden");
    });

    document.getElementById("btn-close-passport").addEventListener("click", () => {
      sound.playClick();
      this.elPassportModal.classList.add("hidden");
    });

    document.getElementById("btn-close-teleport").addEventListener("click", () => {
      sound.playClick();
      this.elTeleportModal.classList.add("hidden");
    });

    this.elBtnLiveExplore.addEventListener("click", () => {
      sound.playClick();
      if (this.state.activeFacility) {
        this.openFacilityModal(this.state.activeFacility);
      }
    });

    document.getElementById("btn-mobile-action").addEventListener("click", () => {
      this.handleActionPress();
    });

    this.elBtnNpcNext.addEventListener("click", (e) => {
      e.stopPropagation();
      this.advanceNpcDialogue();
    });
    this.elNpcBox.querySelector(".npc-guide-card").addEventListener("click", () => this.advanceNpcDialogue());

    this.elBtnDoInteractive.addEventListener("click", () => this.runFacilityInteractive());
    this.elBtnCollectStamp.addEventListener("click", () => {
      if (this.currentModalFacility) {
        this.collectStamp(this.currentModalFacility);
      }
    });

    // 護照分類標籤
    document.getElementById("passport-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      sound.playClick();
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      this.passportFilter = btn.dataset.filter;
      this.renderPassport();
    });

    // 快速傳送卡片
    document.querySelectorAll(".teleport-card").forEach((card) => {
      card.addEventListener("click", () => {
        const zone = card.dataset.zone;
        const meta = ZONE_META[zone];
        if (!meta) return;
        sound.playClick();
        this.teleportTo(meta.spawn.x, meta.spawn.y);
        this.elTeleportModal.classList.add("hidden");
        this.showToast(`✨ 已傳送至「${meta.name}」！`);
      });
    });

    // 觸控虛擬搖桿與平板防誤觸縮放防護
    this.bindJoystick();
    this.setupTabletTouchGuard();
  }

  setupTabletTouchGuard() {
    const prevent = (e) => e.preventDefault();

    // iOS / iPadOS Safari 原生會忽略 viewport 的 user-scalable=no，需明確攔截手勢與縮放事件
    for (const evt of ["gesturestart", "gesturechange", "gestureend"]) {
      document.addEventListener(evt, prevent, { passive: false });
    }

    // 禁止多指同時觸控（例如左手按搖桿時右手誤觸畫面或掌緣碰到邊緣）引發系統捏合放大；同時保留雙手邊移動邊按「A 探索鈕」等按鈕的點擊
    const clickableSel = "button, a, .teleport-card, .stamp-card, .avatar-opt, .npc-guide-card";
    document.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches && e.touches.length > 1 && !e.target.closest(clickableSel)) {
          e.preventDefault();
        }
      },
      { passive: false }
    );
    document.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches && e.touches.length > 1) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    // 防止連點非按鈕區域（如 3D 畫布、彈窗背景）觸發雙擊網頁放大，同時保留按鈕／對話卡快速連點功能
    document.addEventListener("dblclick", prevent, { passive: false });
    let lastTapAt = 0;
    document.addEventListener(
      "touchend",
      (e) => {
        if (e.touches && e.touches.length > 0) return;
        const now = Date.now();
        const dt = now - lastTapAt;
        lastTapAt = now;
        if (dt > 0 && dt < 320 && !e.target.closest(clickableSel)) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => this.resizeCanvas());
    }
  }

  bindJoystick() {
    const base = document.getElementById("joystick-base");
    const knob = document.getElementById("joystick-knob");
    let activeId = null;

    const updateFromTouch = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.joyVec.x = dx / maxR;
      this.joyVec.y = dy / maxR;
    };

    base.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.ensureContext();
      activeId = e.pointerId;
      base.setPointerCapture(activeId);
      updateFromTouch(e.clientX, e.clientY);
    });

    base.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activeId) return;
      updateFromTouch(e.clientX, e.clientY);
    });

    const reset = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      knob.style.transform = "translate(-50%, -50%)";
      this.joyVec.x = 0;
      this.joyVec.y = 0;
    };
    base.addEventListener("pointerup", reset);
    base.addEventListener("pointercancel", reset);
  }

  resizeCanvas() {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  }

  loadStamps() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch {
      return new Set();
    }
  }

  saveStamps() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.state.stamps]));
    } catch {
      // ignore storage errors
    }
  }

  isAnyModalOpen() {
    return (
      !this.elFacilityModal.classList.contains("hidden") ||
      !this.elPassportModal.classList.contains("hidden") ||
      !this.elTeleportModal.classList.contains("hidden") ||
      !this.elWelcomeModal.classList.contains("hidden")
    );
  }

  closeAllModals() {
    this.elFacilityModal.classList.add("hidden");
    this.elPassportModal.classList.add("hidden");
    this.elTeleportModal.classList.add("hidden");
    this.elWelcomeModal.classList.add("hidden");
  }

  toggleModal(el) {
    sound.playClick();
    const isHidden = el.classList.contains("hidden");
    this.closeAllModals();
    if (isHidden) el.classList.remove("hidden");
  }

  handleActionPress() {
    if (!this.elWelcomeModal.classList.contains("hidden")) {
      sound.playClick();
      sound.startBgm();
      this.elWelcomeModal.classList.add("hidden");
      return;
    }

    if (!this.elNpcBox.classList.contains("hidden")) {
      this.advanceNpcDialogue();
      return;
    }

    if (this.isAnyModalOpen()) return;

    // 優先和身旁的 NPC 對話，或打開所在設施的詳細介紹
    if (this.state.nearbyNpc && !this.state.activeFacility) {
      this.startNpcDialogue(this.state.nearbyNpc);
      return;
    }

    if (this.state.activeFacility) {
      sound.playClick();
      this.openFacilityModal(this.state.activeFacility);
      return;
    }

    // 檢查是否站在考古化石點旁
    for (const spot of FOSSIL_SPOTS) {
      if (!this.state.dugFossils.has(spot.id) && Math.hypot(this.state.player.x - spot.x, this.state.player.y - spot.y) < 46) {
        this.digFossil(spot);
        return;
      }
    }

    if (this.state.nearbyNpc) {
      this.startNpcDialogue(this.state.nearbyNpc);
    }
  }

  loadBonusPoints() {
    try {
      return Number(localStorage.getItem(BONUS_KEY) || 0);
    } catch {
      return 0;
    }
  }

  saveBonusPoints() {
    try {
      localStorage.setItem(BONUS_KEY, String(this.state.bonusPoints));
    } catch {
      // ignore
    }
  }

  triggerEmote(emote) {
    sound.playDiscover();
    this.state.player.emote = emote;
    this.spawnCelebrationParticles(this.state.player.x, this.state.player.y - 20);
    clearTimeout(this.emoteTimer);
    this.emoteTimer = setTimeout(() => {
      this.state.player.emote = null;
    }, 2100);
  }

  digFossil(spot) {
    this.state.dugFossils.add(spot.id);
    this.state.bonusPoints += 50;
    this.saveBonusPoints();
    this.updateStampCounter();
    sound.playStamp();
    this.spawnCelebrationParticles(spot.x, spot.y);
    this.showToast(`🦴 挖到「${spot.name}」！樹谷積分 +50 分！${spot.fact}`);
  }

  popBalloon() {
    if (!this.state.balloon || this.state.balloon.popped) return;
    this.state.balloon.popped = true;
    this.state.bonusPoints += 50;
    this.saveBonusPoints();
    this.updateStampCounter();
    sound.playStamp();
    this.spawnCelebrationParticles(this.state.balloon.x, this.state.balloon.y);
    this.showToast("🎈 啪！打破空中驚喜熱氣球！獲得樹谷小驚喜 & 樹谷積分 +50 分！");
    setTimeout(() => {
      if (this.state.balloon) {
        this.state.balloon = { x: -120, y: 940, popped: false };
      }
    }, 15000);
  }

  updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const days = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
    const dateStr = `${now.getMonth() + 1}月${now.getDate()}日 ${days[now.getDay()]} ☀️ 台南樹谷`;
    if (this.elClockTime) this.elClockTime.textContent = `${hh}:${mm}`;
    if (this.elClockDate) this.elClockDate.textContent = dateStr;
    if (this.elPassportTime) this.elPassportTime.textContent = `${hh}:${mm}`;
  }

  startNpcDialogue(npc) {
    this.npcSession = { npc, index: 0 };
    if (this.elNpcAvatar) this.elNpcAvatar.textContent = npc.emoji;
    this.elNpcName.textContent = npc.name;
    if (this.elNpcRole) this.elNpcRole.textContent = npc.role || "樹谷園區導覽員";
    this.elNpcBox.classList.remove("hidden");
    this.elLiveCard.classList.add("hidden");
    sound.playNpcGreeting(npc.id);
    this.renderNpcLine();
  }

  renderNpcLine() {
    if (!this.npcSession) return;
    const { npc, index } = this.npcSession;
    const total = npc.lines.length;
    if (this.elNpcProgress) this.elNpcProgress.textContent = `${index + 1} / ${total}`;
    if (this.elNpcNextLabel) this.elNpcNextLabel.textContent = index + 1 >= total ? "我知道了 ✓" : "下一段 ➜";
    // 重新觸發微淡入動畫並整句清晰呈現（不使用打字機電子音）
    this.elNpcText.style.animation = "none";
    void this.elNpcText.offsetWidth;
    this.elNpcText.style.animation = "";
    this.elNpcText.textContent = npc.lines[index];
  }

  advanceNpcDialogue() {
    if (!this.npcSession) return;
    this.npcSession.index += 1;
    if (this.npcSession.index >= this.npcSession.npc.lines.length) {
      this.npcSession = null;
      this.elNpcBox.classList.add("hidden");
      sound.playDialogueAdvance();
      this.updateLiveCard(this.state.activeFacility);
    } else {
      sound.playDialogueAdvance();
      this.renderNpcLine();
    }
  }

  openFacilityModal(fac) {
    this.currentModalFacility = fac;
    this.elModalRibbon.textContent = fac.tag;
    this.elModalIcon.textContent = fac.icon;
    this.elModalTitle.textContent = fac.name;
    this.elModalSubtitle.textContent = fac.subtitle;
    this.elModalFullDesc.textContent = fac.fullDesc;
    this.elModalFunFact.textContent = fac.funFact;
    this.elInteractivePrompt.textContent = fac.interactivePrompt;
    this.elBtnDoInteractive.textContent = fac.interactiveBtn;
    this.elInteractiveResult.classList.add("hidden");
    this.elInteractiveResult.textContent = "";

    this.refreshModalStampState(fac);
    this.elToast.classList.add("hidden");
    this.elFacilityModal.classList.remove("hidden");

    // 確保每次放大設施介紹時，文字捲軸一定從最頂端開始閱讀！
    const scrollArea = this.elFacilityModal.querySelector(".modal-content-scroll");
    const sheet = this.elFacilityModal.querySelector(".facility-sheet");
    if (scrollArea) scrollArea.scrollTop = 0;
    if (sheet) sheet.scrollTop = 0;
    requestAnimationFrame(() => {
      if (scrollArea) scrollArea.scrollTop = 0;
      if (sheet) sheet.scrollTop = 0;
    });
  }

  refreshModalStampState(fac) {
    const collected = this.state.stamps.has(fac.id);
    this.elModalStampBadge.textContent = collected ? "✅ 已收集此設施印章" : "⬜ 尚未蓋章";
    this.elModalStampBadge.classList.toggle("done", collected);
    this.elBtnCollectStamp.textContent = collected ? "再蓋一次紀念印章 🎉" : "蓋上探索印章！";
  }

  runFacilityInteractive() {
    const fac = this.currentModalFacility;
    if (!fac) return;
    sound.playClick();
    this.elInteractiveResult.textContent = fac.interactiveResult;
    this.elInteractiveResult.classList.remove("hidden");
    this.collectStamp(fac);

    // 若是空中滑索或高空跳塔，關閉視窗並播放可愛實境動畫！
    if (fac.specialAction === "zipline") {
      setTimeout(() => {
        this.elFacilityModal.classList.add("hidden");
        this.triggerZiplineAnimation();
      }, 950);
    } else if (fac.specialAction === "jumptower") {
      setTimeout(() => {
        this.elFacilityModal.classList.add("hidden");
        this.triggerJumpTowerAnimation();
      }, 950);
    }
  }

  triggerZiplineAnimation() {
    this.state.moveTarget = null;
    this.state.specialAnim = {
      mode: "zipline",
      t: 0,
      duration: 2.2,
      startX: 3050,
      startY: 1820,
      endX: 2680,
      endY: 1930
    };
    this.showToast("🦅 空中滑索起飛！低頭看看隔壁樹谷農場的水豚吧！");
  }

  triggerJumpTowerAnimation() {
    this.state.moveTarget = null;
    this.state.specialAnim = {
      mode: "jumptower",
      t: 0,
      duration: 2.1,
      startX: 2460,
      startY: 1960
    };
    this.showToast("🎈 勇氣大考驗！安全緩降著陸中～");
  }

  collectStamp(fac) {
    const isNew = !this.state.stamps.has(fac.id);
    this.state.stamps.add(fac.id);
    this.saveStamps();
    this.updateStampCounter();
    this.refreshModalStampState(fac);
    this.updateLiveCard(this.state.activeFacility);
    this.spawnCelebrationParticles(this.state.player.x, this.state.player.y);

    if (this.state.stamps.size === FACILITIES.length && isNew) {
      sound.playAllClear();
      this.showToast(`🏆 樹谷積分 +200 分！已集滿全部 ${FACILITIES.length} 個探索印章啦！`);
    } else if (isNew) {
      sound.playStamp();
      this.showToast(`🍃 樹谷積分 +200 分！獲得「${fac.name}」印章 (${this.state.stamps.size}/${FACILITIES.length})`);
    } else {
      sound.playStamp();
    }
  }

  updateStampCounter() {
    this.elStampCounter.textContent = `${this.state.stamps.size} / ${FACILITIES.length}`;
    if (this.elPointsCounter) {
      const total = this.state.stamps.size * 200 + this.state.bonusPoints;
      this.elPointsCounter.textContent = `${total} 分`;
    }
  }

  renderPassport() {
    const count = this.state.stamps.size;
    this.elPassportSummary.textContent =
      count === FACILITIES.length
        ? "🏆 恭喜完成全園區探索！你是貨真價實的「樹谷小小博士」！"
        : `目前進度：${count} / ${FACILITIES.length} 個設施（點擊卡片可以直接傳送前往喔！）`;

    const list =
      this.passportFilter === "all"
        ? FACILITIES
        : FACILITIES.filter((f) => f.category === this.passportFilter);

    this.elPassportGrid.innerHTML = "";
    for (const fac of list) {
      const done = this.state.stamps.has(fac.id);
      const card = document.createElement("div");
      card.className = `stamp-card ${done ? "collected" : ""}`;
      card.innerHTML = `
        <div class="stamp-card-top">
          <span class="stamp-card-icon">${fac.icon}</span>
          <span class="stamp-mark">${done ? "✓ 已探索" : "未探索"}</span>
        </div>
        <h4>${fac.name}</h4>
        <p>${fac.subtitle}</p>
      `;
      card.addEventListener("click", () => {
        sound.playClick();
        this.elPassportModal.classList.add("hidden");
        this.teleportTo(fac.x, fac.y);
        this.showToast(`🧭 已帶你來到「${fac.name}」！`);
      });
      this.elPassportGrid.appendChild(card);
    }
  }

  teleportTo(x, y) {
    this.state.moveTarget = null;
    this.state.specialAnim = null;
    this.state.player.airLift = 0;
    this.state.player.specialMode = null;
    const safe = resolveMovement(x, y);
    this.state.player.x = safe.x;
    this.state.player.y = safe.y;
    if (this.renderer.snapCameraTo) {
      this.renderer.snapCameraTo(safe.x, safe.y);
    }
    this.spawnCelebrationParticles(safe.x, safe.y);
  }

  showToast(msg) {
    this.elToast.textContent = msg;
    this.elToast.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.classList.add("hidden");
    }, 3400);
  }

  spawnCelebrationParticles(x, y) {
    const colors = ["#ffd43b", "#ff8787", "#69db7c", "#74c0fc", "#ffffff"];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
      const spd = 45 + Math.random() * 90;
      this.state.particles.push({
        x,
        y: y - 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.random() * 4,
        color: colors[i % colors.length],
        life: 0.75,
        maxLife: 0.75
      });
    }
  }

  updateZoneBadge() {
    const zoneKey = getZoneAt(this.state.player.x, this.state.player.y);
    if (zoneKey === this.lastZone) return;
    this.lastZone = zoneKey;
    const meta = ZONE_META[zoneKey] || ZONE_META.park;
    this.elZoneIcon.textContent = meta.icon;
    this.elZoneName.textContent = meta.name;
  }

  updateLiveCard(fac) {
    if (!fac || !this.elNpcBox.classList.contains("hidden")) {
      this.elLiveCard.classList.add("hidden");
      return;
    }

    this.elLiveTag.textContent = fac.tag;
    this.elLiveTag.className = `live-tag ${fac.tagStyle || ""}`;
    this.elLiveIcon.textContent = fac.icon;
    this.elLiveTitle.textContent = fac.name;
    this.elLiveDesc.textContent = fac.shortDesc;

    const done = this.state.stamps.has(fac.id);
    this.elLiveStatus.textContent = done ? "✅ 已收集印章" : "✨ 發現新設施！";
    this.elLiveStatus.classList.toggle("collected", done);
    this.elLiveCard.classList.remove("hidden");
  }

  update(dt) {
    // 天空禮物氣球持續飄浮
    if (this.state.balloon && !this.state.balloon.popped) {
      this.state.balloon.x += 28 * dt;
      this.state.balloon.y = 920 + Math.sin(performance.now() * 0.0014) * 38;
      if (this.state.balloon.x > WORLD_WIDTH + 160) {
        this.state.balloon.x = -140;
      }
    }

    // 粒子更新
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const pt = this.state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.state.particles.splice(i, 1);
    }

    // 特殊高空動畫
    if (this.state.specialAnim) {
      const anim = this.state.specialAnim;
      anim.t += dt;
      const p = Math.min(1, anim.t / anim.duration);
      if (anim.mode === "zipline") {
        this.state.player.specialMode = "zipline";
        this.state.player.x = anim.startX + (anim.endX - anim.startX) * p;
        this.state.player.y = anim.startY + (anim.endY - anim.startY) * p;
        this.state.player.airLift = Math.sin(p * Math.PI) * 58 + 18;
      } else if (anim.mode === "jumptower") {
        this.state.player.specialMode = "jumptower";
        this.state.player.airLift = Math.sin(p * Math.PI) * 95;
      }
      if (p >= 1) {
        this.state.specialAnim = null;
        this.state.player.airLift = 0;
        this.state.player.specialMode = null;
        this.spawnCelebrationParticles(this.state.player.x, this.state.player.y);
      }
      return;
    }

    if (this.isAnyModalOpen()) {
      this.state.player.moving = false;
      return;
    }

    // 計算移動向量
    let vx = this.joyVec.x;
    let vy = this.joyVec.y;
    if (this.keys.has("w") || this.keys.has("arrowup")) vy -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) vy += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) vx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) vx += 1;

    if (Math.hypot(vx, vy) > 0.05) {
      this.state.moveTarget = null;
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
    } else if (this.state.moveTarget) {
      const dx = this.state.moveTarget.x - this.state.player.x;
      const dy = this.state.moveTarget.y - this.state.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        this.state.moveTarget = null;
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    if (Math.hypot(vx, vy) > 0.05) {
      this.state.player.moving = true;
      this.state.player.dirX = vx;
      this.state.player.dirY = vy;
      if (Math.abs(vx) > Math.abs(vy) * 1.1) {
        this.state.player.facing = vx < 0 ? "left" : "right";
      } else if (Math.abs(vy) > Math.abs(vx) * 1.1) {
        this.state.player.facing = vy < 0 ? "up" : "down";
      }
      const nx = this.state.player.x + vx * this.state.player.speed * dt;
      const ny = this.state.player.y + vy * this.state.player.speed * dt;
      const resolved = resolveMovement(nx, ny);
      this.state.player.x = resolved.x;
      this.state.player.y = resolved.y;
      sound.playStep();

      // 走路時腳邊冒出柔和草地小塵埃
      const nowMs = performance.now();
      if (!this.lastDustAt || nowMs - this.lastDustAt > 190) {
        this.lastDustAt = nowMs;
        this.state.particles.push({
          x: this.state.player.x - vx * 8 + (Math.random() - 0.5) * 6,
          y: this.state.player.y + 18,
          vx: -vx * 18,
          vy: -14 - Math.random() * 10,
          size: 3.5 + Math.random() * 2,
          color: "rgba(248, 245, 232, 0.72)",
          life: 0.35,
          maxLife: 0.35
        });
      }
    } else {
      this.state.player.moving = false;
    }

    // 區域徽章即時更新
    this.updateZoneBadge();

    // 偵測「走到哪裡就會有該項設施的介紹」與「靠近設施提示」
    let closestFac = null;
    let closestDist = Infinity;
    let approachingFac = null;
    let approachingDist = Infinity;

    for (const fac of FACILITIES) {
      const d = Math.hypot(this.state.player.x - fac.x, this.state.player.y - fac.y);
      if (d <= fac.radius && d < closestDist) {
        closestDist = d;
        closestFac = fac;
      } else if (d > fac.radius && d <= fac.radius + 145 && d < approachingDist) {
        approachingDist = d;
        approachingFac = fac;
      }
    }

    if (closestFac?.id !== this.state.activeFacility?.id) {
      this.state.activeFacility = closestFac;
      if (closestFac) {
        sound.playDiscover();
      }
      this.updateLiveCard(closestFac);
    }

    if (this.elApproachPill) {
      if (!closestFac && approachingFac && this.elNpcBox.classList.contains("hidden") && !this.isAnyModalOpen()) {
        this.elApproachPill.textContent = `${approachingFac.icon} 靠近設施「${approachingFac.name}」・再走近即可看介紹`;
        this.elApproachPill.classList.remove("hidden");
      } else {
        this.elApproachPill.classList.add("hidden");
      }
    }

    // 偵測附近 NPC 與「碰到其他角色立刻有反應」
    let nearNpc = null;
    for (const npc of NPCS) {
      const dist = Math.hypot(this.state.player.x - npc.x, this.state.player.y - npc.y);
      if (dist < 105) {
        nearNpc = npc;
      }
      // 當小學生走到/碰到其他動物角色身旁（dist < 52px）立刻觸發可愛互動反應！
      if (dist < 52) {
        const nowMs = performance.now();
        const lastAt = this.npcLastReact.get(npc.id) || 0;
        if (nowMs - lastAt > 4200 && this.elNpcBox.classList.contains("hidden")) {
          this.npcLastReact.set(npc.id, nowMs);
          const reactions = {
            "npc-guide": ["📍", "你好！需要園區路線導覽的話，按空白鍵就能看導覽說明喔。"],
            "npc-owl": ["🏛️", "歡迎來到生活科學館！館內恐龍骨骼與新展廳都很值得一看。"],
            "npc-capy": ["🍊", "歡迎來樹谷農場！旁邊的介紹牌靠近就會自動展開喔。"],
            "npc-coach": ["💪", "小勇者你好！準備好挑戰雲端歷險與空中滑索了嗎？"]
          };
          const [emoji, greeting] = reactions[npc.id] || ["✨", "嗨！一起探險吧！"];
          if (this.renderer.triggerVillagerReaction) {
            this.renderer.triggerVillagerReaction(npc.id, emoji);
          }
          sound.playDiscover();
          this.showToast(`${npc.emoji} ${npc.name}：「${greeting}」`);
        }
      }
    }
    this.state.nearbyNpc = nearNpc;

    // 行動裝置右下角「探索」圓鈕提示即時配合附近物件改變標籤
    const actionLabelEl = document.querySelector("#btn-mobile-action .action-label");
    if (actionLabelEl) {
      if (nearNpc) actionLabelEl.textContent = "對話";
      else if (this.state.nearbyFossil) actionLabelEl.textContent = "挖化石";
      else if (closestFac) actionLabelEl.textContent = "看介紹";
      else actionLabelEl.textContent = "探索";
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    this.renderer.render(this.state, now / 1000);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new TreeValleyGame();
});
})();
