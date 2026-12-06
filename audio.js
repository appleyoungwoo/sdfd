// Web Audio API 기반 3D 공중전 효과음 합성기
(function (global) {
  'use strict';

  class CityCombatAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        this.muted = localStorage.getItem('cityflight_muted') === 'true';
      } catch (e) {}
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      try {
        localStorage.setItem('cityflight_muted', this.muted);
      } catch (e) {}
      return this.muted;
    }

    playTone(type, startFreq, endFreq, duration, volume) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, t);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
      }
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.004, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration);
    }

    playGun(heavy) {
      this.playTone('sawtooth', heavy ? 135 : 210, heavy ? 42 : 70, heavy ? 0.07 : 0.045, heavy ? 0.14 : 0.09);
    }

    playMissileLaunch() {
      this.playTone('sawtooth', 260, 720, 0.24, 0.14);
    }

    playFlare() {
      this.playTone('triangle', 760, 320, 0.15, 0.12);
    }

    playExplosion() {
      this.playTone('sawtooth', 140, 24, 0.45, 0.28);
    }

    playLock() {
      this.playTone('square', 980, 1180, 0.06, 0.06);
    }

    playWarnBeep() {
      this.playTone('square', 840, 840, 0.08, 0.08);
    }

    playTakeoff() {
      this.playTone('triangle', 170, 480, 0.32, 0.16);
    }

    playGear(isDown) {
      this.playTone('square', isDown ? 260 : 190, isDown ? 160 : 280, 0.16, 0.08);
    }

    playFlap() {
      this.playTone('triangle', 320, 410, 0.12, 0.09);
    }

    playTouchdown() {
      this.playTone('sawtooth', 120, 45, 0.14, 0.16);
    }

    playLandingSuccess() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + i * 0.07);
        gain.gain.setValueAtTime(0.13, t + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.004, t + i * 0.07 + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + i * 0.07);
        osc.stop(t + i * 0.07 + 0.2);
      });
    }

    playBoostTick() {
      this.playTone('sawtooth', 125, 190, 0.09, 0.05);
    }

    playScrape() {
      this.playTone('sawtooth', 210, 55, 0.24, 0.25);
    }

    playCrash() {
      this.playTone('sawtooth', 240, 32, 0.5, 0.3);
    }

    playClick() {
      this.playTone('triangle', 640, 820, 0.04, 0.08);
    }
  }

  global.cityAudio = new CityCombatAudio();
})(window);
