window.TreeValley = window.TreeValley || {};

(() => {
  /**
   * 輕快箱庭音效 + 園區木琴 BGM 合成器（純 Web Audio API 原創合成）
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastStepAt = 0;
      this.bgmTimer = null;
      this.bgmStep = 0;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    startBgm() {
      if (!this.enabled || this.bgmTimer) return;
      this.ensureContext();
      // 悠閒輕快的 Fmaj7 - G6 - Em7 - Am7 午後公園旋律
      const melody = [
        349.23, 440.0, 523.25, 659.25,
        392.0, 493.88, 587.33, 659.25,
        329.63, 493.88, 587.33, 783.99,
        440.0, 523.25, 659.25, 587.33
      ];
      this.bgmTimer = setInterval(() => {
        if (!this.enabled) return;
        const note = melody[this.bgmStep % melody.length];
        this.playTone(note, 0.24, "sine", 0.022);
        if (this.bgmStep % 4 === 0) {
          this.playTone(note * 0.5, 0.38, "triangle", 0.018);
        }
        this.bgmStep += 1;
      }, 360);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playClick();
        this.startBgm();
      } else {
        this.stopBgm();
      }
      return this.enabled;
    }

    playTone(freq, duration = 0.08, type = "sine", volume = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() {
      this.playTone(660, 0.06, "triangle", 0.075);
      this.playTone(880, 0.07, "triangle", 0.06, 0.03);
    }

    playDiscover() {
      this.playTone(587.33, 0.09, "triangle", 0.07, 0);
      this.playTone(783.99, 0.12, "triangle", 0.07, 0.07);
    }

    playStep() {
      const now = performance.now();
      if (now - this.lastStepAt < 250) return;
      this.lastStepAt = now;
      const pitch = 195 + Math.random() * 55;
      this.playTone(pitch, 0.04, "sine", 0.024);
    }

    playNpcGreeting(npcId = "npc-guide") {
      // 取消打字機逐字電子音，改以簡短溫潤的樂器迎賓短樂句區分各導覽員
      const motifs = {
        "npc-owl": [
          [329.63, 0.12, "sine", 0.045, 0],
          [392.0, 0.14, "sine", 0.045, 0.08],
          [493.88, 0.18, "sine", 0.04, 0.16]
        ],
        "npc-capy": [
          [293.66, 0.14, "sine", 0.05, 0],
          [349.23, 0.18, "sine", 0.045, 0.09]
        ],
        "npc-coach": [
          [392.0, 0.09, "triangle", 0.045, 0],
          [523.25, 0.12, "triangle", 0.045, 0.06],
          [659.25, 0.15, "sine", 0.045, 0.12]
        ],
        "npc-guide": [
          [523.25, 0.1, "sine", 0.045, 0],
          [659.25, 0.12, "sine", 0.045, 0.07],
          [783.99, 0.16, "sine", 0.04, 0.14]
        ]
      };
      const notes = motifs[npcId] || motifs["npc-guide"];
      notes.forEach(([freq, dur, wave, vol, delay]) => {
        this.playTone(freq, dur, wave, vol, delay);
      });
    }

    playDialogueAdvance() {
      // 輕柔木質翻頁提示音
      this.playTone(440, 0.045, "sine", 0.032, 0);
      this.playTone(587.33, 0.06, "sine", 0.028, 0.035);
    }

    playStamp() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.16, "triangle", 0.09, idx * 0.075);
      });
    }

    playAllClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.22, "triangle", 0.1, idx * 0.09);
      });
    }
  }

  window.TreeValley.sound = new SoundEngine();
})();
