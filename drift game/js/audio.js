window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function createPinkNoiseBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * (durationSec || 3.0));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const out = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function makeSaturationCurve(amount) {
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = Math.tanh(x * amount);
    }
    return curve;
  }

  class DriftAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.uiGain = null;
      this.muted = false;
      this.active = false;
      this.initialized = false;

      // ---- 4 OSCYLATORY SILNIKA + LFO + FILTRY REZONANSOWE ----
      this.oscA = null;
      this.oscB = null;
      this.oscC = null;
      this.oscSub = null;
      this.gainA = null;
      this.gainB = null;
      this.gainC = null;
      this.gainSub = null;

      // LFO (bulgot wałka LS3 V8 / brap Wankla / wibracja spalin)
      this.camLfo = null;
      this.camPitchGain = null;
      this.camAmpGain = null;

      this.shaper = null;
      this.highpass = null;
      this.resFilter = null;
      this.lowpass = null;
      this.safetyLp = null;
      this.engineGain = null;

      // ---- TURBOSPRĘŻARKA (SINE WHINE DLA 2JZ + TWIN SPOOL NOISE DLA RB26) ----
      this.pinkBuffer = null;
      this.turboSineOsc = null;
      this.turboSineOsc2 = null;
      this.turboSineGain = null;
      this.turboNoise = null;
      this.turboNoiseFilter = null;
      this.turboNoiseGain = null;

      // ---- PISK OPON (DWUPASMOWY PINK NOISE) ----
      this.tireNoise = null;
      this.tireBandLow = null;
      this.tireBandHigh = null;
      this.tireGainLow = null;
      this.tireGainHigh = null;

      // ---- SZUM WIATRU (> 120 KM/H) ----
      this.windNoise = null;
      this.windFilter = null;
      this.windGain = null;

      // Aktualna konfiguracja silnika
      this.swapId = 'stock_r6';
      this.turboMode = 'na'; // 'na' | 'single' | 'twin'
      this.prevBoost = 0;
      this.lastGear = 0;
      this.impactCooldown = 0;
      this.dynoActive = false;
      this.dynoRaf = null;

      this.curves = null;
    }

    _ensureInit() {
      if (this.initialized) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      this.ctx = new AudioCtx();
      this.curves = {
        smooth: makeSaturationCurve(1.8),
        deep: makeSaturationCurve(2.4),
        raw: makeSaturationCurve(3.1),
        raspy: makeSaturationCurve(3.6)
      };

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.connect(this.ctx.destination);

      this.uiGain = this.ctx.createGain();
      this.uiGain.gain.value = 0.36;
      this.uiGain.connect(compressor);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(compressor);

      this.pinkBuffer = createPinkNoiseBuffer(this.ctx, 3.0);

      // ---- 1. WIELOSILNIKOWY TOR SYNTEZY ----
      this.shaper = this.ctx.createWaveShaper();
      this.shaper.curve = this.curves.smooth;

      this.highpass = this.ctx.createBiquadFilter();
      this.highpass.type = 'highpass';
      this.highpass.frequency.value = 32;
      this.highpass.Q.value = 0.7;

      // Filtr rezonansowy (metaliczny R6, niski dół 2JZ, nosowy krzyk 4-Rotora, chropowatość RB26)
      this.resFilter = this.ctx.createBiquadFilter();
      this.resFilter.type = 'peaking';
      this.resFilter.frequency.value = 550;
      this.resFilter.Q.value = 3.0;
      this.resFilter.gain.value = 6.0;

      this.lowpass = this.ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 420;
      this.lowpass.Q.value = 1.2;

      this.safetyLp = this.ctx.createBiquadFilter();
      this.safetyLp.type = 'lowpass';
      this.safetyLp.frequency.value = 1850;
      this.safetyLp.Q.value = 0.7;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0001;

      this.oscA = this.ctx.createOscillator();
      this.oscB = this.ctx.createOscillator();
      this.oscC = this.ctx.createOscillator();
      this.oscSub = this.ctx.createOscillator();

      this.oscA.type = 'sawtooth';
      this.oscB.type = 'sawtooth';
      this.oscC.type = 'triangle';
      this.oscSub.type = 'triangle';

      this.gainA = this.ctx.createGain();
      this.gainB = this.ctx.createGain();
      this.gainC = this.ctx.createGain();
      this.gainSub = this.ctx.createGain();

      this.gainA.gain.value = 0.55;
      this.gainB.gain.value = 0.35;
      this.gainC.gain.value = 0.15;
      this.gainSub.gain.value = 0.65;

      // LFO do nierównego wałka V8 (cam chop) oraz brapu Wankla na jałowym biegu
      this.camLfo = this.ctx.createOscillator();
      this.camLfo.type = 'sine';
      this.camLfo.frequency.value = 8.0;

      this.camPitchGain = this.ctx.createGain();
      this.camPitchGain.gain.value = 2.0;
      this.camLfo.connect(this.camPitchGain);
      this.camPitchGain.connect(this.oscA.frequency);
      this.camPitchGain.connect(this.oscB.frequency);

      this.camAmpGain = this.ctx.createGain();
      this.camAmpGain.gain.value = 0.0;
      this.camLfo.connect(this.camAmpGain);
      this.camAmpGain.connect(this.engineGain.gain);

      this.oscA.connect(this.gainA);
      this.gainA.connect(this.shaper);
      this.oscB.connect(this.gainB);
      this.gainB.connect(this.shaper);
      this.oscC.connect(this.gainC);
      this.gainC.connect(this.shaper);
      this.oscSub.connect(this.gainSub);
      this.gainSub.connect(this.shaper);

      this.shaper.connect(this.highpass);
      this.highpass.connect(this.resFilter);
      this.resFilter.connect(this.lowpass);
      this.lowpass.connect(this.safetyLp);
      this.safetyLp.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.oscA.start();
      this.oscB.start();
      this.oscC.start();
      this.oscSub.start();
      this.camLfo.start();

      // ---- 2. GWIZD TURBINY (OSOBNY SINE WHINE + SZUM SPOOL) ----
      this.turboSineOsc = this.ctx.createOscillator();
      this.turboSineOsc.type = 'sine';
      this.turboSineOsc.frequency.value = 1800;

      this.turboSineOsc2 = this.ctx.createOscillator();
      this.turboSineOsc2.type = 'sine';
      this.turboSineOsc2.frequency.value = 1840;

      const t2Gain = this.ctx.createGain();
      t2Gain.gain.value = 0.45;
      this.turboSineOsc2.connect(t2Gain);

      this.turboSineGain = this.ctx.createGain();
      this.turboSineGain.gain.value = 0.0001;

      this.turboSineOsc.connect(this.turboSineGain);
      t2Gain.connect(this.turboSineGain);
      this.turboSineGain.connect(this.masterGain);

      this.turboSineOsc.start();
      this.turboSineOsc2.start();

      this.turboNoise = this.ctx.createBufferSource();
      this.turboNoise.buffer = this.pinkBuffer;
      this.turboNoise.loop = true;

      this.turboNoiseFilter = this.ctx.createBiquadFilter();
      this.turboNoiseFilter.type = 'bandpass';
      this.turboNoiseFilter.frequency.value = 2400;
      this.turboNoiseFilter.Q.value = 11.0;

      this.turboNoiseGain = this.ctx.createGain();
      this.turboNoiseGain.gain.value = 0.0001;

      this.turboNoise.connect(this.turboNoiseFilter);
      this.turboNoiseFilter.connect(this.turboNoiseGain);
      this.turboNoiseGain.connect(this.masterGain);
      this.turboNoise.start();

      // ---- 3. PISK OPON (PINK NOISE) ----
      this.tireNoise = this.ctx.createBufferSource();
      this.tireNoise.buffer = this.pinkBuffer;
      this.tireNoise.loop = true;

      this.tireBandLow = this.ctx.createBiquadFilter();
      this.tireBandLow.type = 'bandpass';
      this.tireBandLow.frequency.value = 920;
      this.tireBandLow.Q.value = 5.2;

      this.tireBandHigh = this.ctx.createBiquadFilter();
      this.tireBandHigh.type = 'bandpass';
      this.tireBandHigh.frequency.value = 1650;
      this.tireBandHigh.Q.value = 7.5;

      this.tireGainLow = this.ctx.createGain();
      this.tireGainLow.gain.value = 0.0001;
      this.tireGainHigh = this.ctx.createGain();
      this.tireGainHigh.gain.value = 0.0001;

      this.tireNoise.connect(this.tireBandLow);
      this.tireBandLow.connect(this.tireGainLow);
      this.tireGainLow.connect(this.masterGain);

      this.tireNoise.connect(this.tireBandHigh);
      this.tireBandHigh.connect(this.tireGainHigh);
      this.tireGainHigh.connect(this.masterGain);
      this.tireNoise.start();

      // ---- 4. SZUM WIATRU (> 120 KM/H) ----
      this.windNoise = this.ctx.createBufferSource();
      this.windNoise.buffer = this.pinkBuffer;
      this.windNoise.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 1.1;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0001;

      this.windNoise.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windNoise.start();

      this.initialized = true;
      return true;
    }

    _resumeIfNeeded() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    // =========================================================
    // KONFIGURACJA DEDYKOWANEJ ARCHITEKTURY BRZMIENIA DLA 5 SILNIKÓW
    // =========================================================
    configureCar(carSpec, tuning) {
      const t = tuning || {};
      this.swapId = t.engineSwap || 'stock_r6';
      const swapSpec = (typeof DG.getEngineSwapSpec === 'function')
        ? DG.getEngineSwapSpec(this.swapId)
        : { id: 'stock_r6', defaultTurbo: 'na', forceTurbo: null };

      if (swapSpec.forceTurbo) {
        this.turboMode = swapSpec.forceTurbo;
      } else if (t.turboSetup) {
        this.turboMode = t.turboSetup;
      } else {
        this.turboMode = swapSpec.defaultTurbo || 'na';
      }

      if (!this.initialized) return;

      const now = this.ctx.currentTime;

      if (this.swapId === '2jz_gte') {
        // TOYOTA 2JZ-GTE: Głęboki basowy pomruk 3.0L + potężny gwizd dużej turbiny
        this.oscA.type = 'sawtooth';
        this.oscB.type = 'sawtooth';
        this.oscC.type = 'triangle';
        this.oscSub.type = 'triangle';
        this.gainA.gain.setTargetAtTime(0.54, now, 0.03);
        this.gainB.gain.setTargetAtTime(0.36, now, 0.03);
        this.gainC.gain.setTargetAtTime(0.18, now, 0.03);
        this.gainSub.gain.setTargetAtTime(1.15, now, 0.03);
        this.shaper.curve = this.curves.deep;
        this.highpass.frequency.setTargetAtTime(28, now, 0.03);
        this.resFilter.Q.setTargetAtTime(2.2, now, 0.03);
        this.resFilter.gain.setTargetAtTime(8.5, now, 0.03);
        this.safetyLp.frequency.setTargetAtTime(1350, now, 0.03);
        this.camLfo.frequency.setTargetAtTime(16, now, 0.03);
      } else if (this.swapId === 'ls3_v8') {
        // CHEVROLET LS3 V8 (6.2L): Dwa lekko rozstrojone oscylatory square + sawtooth + chop wałka LFO!
        this.oscA.type = 'square';
        this.oscB.type = 'sawtooth';
        this.oscC.type = 'square';
        this.oscSub.type = 'triangle';
        this.gainA.gain.setTargetAtTime(0.46, now, 0.03);
        this.gainB.gain.setTargetAtTime(0.50, now, 0.03);
        this.gainC.gain.setTargetAtTime(0.22, now, 0.03);
        this.gainSub.gain.setTargetAtTime(1.38, now, 0.03);
        this.shaper.curve = this.curves.raw;
        this.highpass.frequency.setTargetAtTime(24, now, 0.03);
        this.resFilter.Q.setTargetAtTime(1.8, now, 0.03);
        this.resFilter.gain.setTargetAtTime(9.0, now, 0.03);
        this.safetyLp.frequency.setTargetAtTime(1020, now, 0.03);
        this.camLfo.frequency.setTargetAtTime(7.2, now, 0.03); // Charakterystyczny wolny chop ostrego wałka V8!
      } else if (this.swapId === '13b_4rotor') {
        // MAZDA 13B-REW (4-ROTOR WANKEL): Wysoki, "pszczeli", agresywny krzyk do 9500 RPM, brak niskiego dudnienia!
        this.oscA.type = 'sawtooth';
        this.oscB.type = 'triangle';
        this.oscC.type = 'sawtooth';
        this.oscSub.type = 'sine';
        this.gainA.gain.setTargetAtTime(0.56, now, 0.03);
        this.gainB.gain.setTargetAtTime(0.44, now, 0.03);
        this.gainC.gain.setTargetAtTime(0.38, now, 0.03);
        this.gainSub.gain.setTargetAtTime(0.14, now, 0.03); // Wycięte niskie dudnienie!
        this.shaper.curve = this.curves.raspy;
        this.highpass.frequency.setTargetAtTime(145, now, 0.03);
        this.resFilter.Q.setTargetAtTime(3.6, now, 0.03);
        this.resFilter.gain.setTargetAtTime(9.5, now, 0.03);
        this.safetyLp.frequency.setTargetAtTime(2650, now, 0.03);
        this.camLfo.frequency.setTargetAtTime(11.5, now, 0.03); // Kultowe "brap-brap-brap" Wankla na jałowym!
      } else if (this.swapId === 'rb26_dett') {
        // NISSAN RB26DETT (TWIN TURBO): Rasowa, chropowata japońska szóstka do 8500 RPM!
        this.oscA.type = 'sawtooth';
        this.oscB.type = 'sawtooth';
        this.oscC.type = 'square';
        this.oscSub.type = 'triangle';
        this.gainA.gain.setTargetAtTime(0.58, now, 0.03);
        this.gainB.gain.setTargetAtTime(0.42, now, 0.03);
        this.gainC.gain.setTargetAtTime(0.18, now, 0.03);
        this.gainSub.gain.setTargetAtTime(0.74, now, 0.03);
        this.shaper.curve = this.curves.raspy;
        this.highpass.frequency.setTargetAtTime(48, now, 0.03);
        this.resFilter.Q.setTargetAtTime(3.2, now, 0.03);
        this.resFilter.gain.setTargetAtTime(8.0, now, 0.03);
        this.safetyLp.frequency.setTargetAtTime(1750, now, 0.03);
        this.camLfo.frequency.setTargetAtTime(22, now, 0.03);
      } else {
        // SERYJNY R6 (BMW M50 / TOYOTA 1JZ): Gładki, metaliczny R6 (sawtooth + 1.5x harmoniczna + średni bas)
        this.oscA.type = 'sawtooth';
        this.oscB.type = 'sawtooth';
        this.oscC.type = 'triangle';
        this.oscSub.type = 'triangle';
        this.gainA.gain.setTargetAtTime(0.55, now, 0.03);
        this.gainB.gain.setTargetAtTime(0.38, now, 0.03);
        this.gainC.gain.setTargetAtTime(0.16, now, 0.03);
        this.gainSub.gain.setTargetAtTime(0.68, now, 0.03);
        this.shaper.curve = this.curves.smooth;
        this.highpass.frequency.setTargetAtTime(40, now, 0.03);
        this.resFilter.Q.setTargetAtTime(4.2, now, 0.03);
        this.resFilter.gain.setTargetAtTime(8.5, now, 0.03);
        this.safetyLp.frequency.setTargetAtTime(1480, now, 0.03);
        this.camLfo.frequency.setTargetAtTime(18, now, 0.03);
      }
    }

    start(carSpec, tuning) {
      if (!this._ensureInit()) return;
      this.stopDynoRev();
      this.configureCar(carSpec, tuning || (DG.state && DG.state.tuning));
      this._resumeIfNeeded();

      this.active = true;
      this.prevBoost = 0;
      this.lastGear = 0;

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.44, now, 0.07);
      this._updateButtonLabel();
    }

    stop() {
      this.active = false;
      this.stopDynoRev();
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.initialized && this.ctx) {
        const now = this.ctx.currentTime;
        if (this.active || this.dynoActive) {
          this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.44, now, 0.05);
        }
        this.uiGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.36, now, 0.03);
      }
      this._updateButtonLabel();
      return this.muted;
    }

    _updateButtonLabel() {
      const btn = document.getElementById('btn-toggle-audio');
      if (btn) {
        btn.textContent = this.muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]';
      }
    }

    // ---- ZAWÓR UPUSTOWY (2JZ GLOSNY FLUTTER "TU-TU-TU" vs RB26/TWIN OSTRY SYK) ----
    _triggerBlowOff(boostStrength) {
      if (!this.ctx || this.muted || !this.pinkBuffer || this.turboMode === 'na') return;
      const now = this.ctx.currentTime;
      const str = clamp(boostStrength, 0.35, 1.0);
      const is2jzBigFlutter = (this.swapId === '2jz_gte' || this.turboMode === 'single');

      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(is2jzBigFlutter ? 2750 : 3500, now);
      bp.frequency.exponentialRampToValueAtTime(is2jzBigFlutter ? 920 : 1200, now + 0.36);
      bp.Q.value = is2jzBigFlutter ? 5.2 : 2.6;

      const gain = this.ctx.createGain();
      const peak = (this.swapId === '2jz_gte' ? 0.54 : (is2jzBigFlutter ? 0.42 : 0.36)) * str;

      if (is2jzBigFlutter) {
        // Głośny wielokrotny flutter sprężarki: TU-TU-TU-TU!
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.018);
        gain.gain.linearRampToValueAtTime(peak * 0.18, now + 0.072);
        gain.gain.linearRampToValueAtTime(peak * 0.84, now + 0.115);
        gain.gain.linearRampToValueAtTime(peak * 0.16, now + 0.170);
        gain.gain.linearRampToValueAtTime(peak * 0.56, now + 0.215);
        gain.gain.linearRampToValueAtTime(peak * 0.14, now + 0.270);
        gain.gain.linearRampToValueAtTime(peak * 0.32, now + 0.310);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.40);
      } else {
        // Szybki, ostry podwójny syk Twin Turbo (RB26DETT)
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      }

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 1.1, 0.44);
    }

    _triggerBackfire(intensity) {
      if (!this.ctx || this.muted || !this.pinkBuffer) return;
      const now = this.ctx.currentTime;
      const str = clamp(intensity || 0.85, 0.35, 1.0);
      const isRotary = this.swapId === '13b_4rotor';

      const thump = this.ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime((isRotary ? 210 : 138) + Math.random() * 40, now);
      thump.frequency.exponentialRampToValueAtTime(isRotary ? 68 : 36, now + 0.085);

      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.001, now);
      tGain.gain.linearRampToValueAtTime(0.28 * str, now + 0.005);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);

      thump.connect(tGain);
      tGain.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.11);

      const crack = this.ctx.createBufferSource();
      crack.buffer = this.pinkBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isRotary ? 1150 : 760, now);
      lp.frequency.exponentialRampToValueAtTime(200, now + 0.085);

      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime((isRotary ? 0.38 : 0.30) * str, now + 0.005);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      crack.connect(lp);
      lp.connect(cGain);
      cGain.connect(this.masterGain);
      crack.start(now, Math.random() * 1.4, 0.11);
    }

    _triggerImpact(strength) {
      if (!this.ctx || this.muted || !this.pinkBuffer) return;
      const now = this.ctx.currentTime;
      const s = clamp(strength, 0.2, 1.0);

      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(95 + s * 35, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.22);

      const subG = this.ctx.createGain();
      subG.gain.setValueAtTime(0.55 * s, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

      sub.connect(subG);
      subG.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.28);

      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.pinkBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360 + s * 340, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.18);

      const cG = this.ctx.createGain();
      cG.gain.setValueAtTime(0.42 * s, now);
      cG.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);

      crunch.connect(lp);
      lp.connect(cG);
      cG.connect(this.masterGain);
      crunch.start(now, Math.random() * 1.2, 0.22);
    }

    playUiClick() {
      if (this.muted || !this._ensureInit()) return;
      this._resumeIfNeeded();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.032);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
      osc.connect(g);
      g.connect(this.uiGain);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    playUiTab() {
      if (this.muted || !this._ensureInit()) return;
      this._resumeIfNeeded();
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(g);
      g.connect(this.uiGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    playGearShift() {
      if (this.muted || !this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    // ---- TEST NA HAMOWNI W GARAŻU (WKRĘCA AKTUALNY SWAP DO JEGO ODCINKI!) ----
    stopDynoRev() {
      if (this.dynoRaf) {
        cancelAnimationFrame(this.dynoRaf);
        this.dynoRaf = null;
      }
      this.dynoActive = false;
    }

    triggerDynoRev(carSpec, tuning, onFlameCallback) {
      if (!this._ensureInit()) return;
      this._resumeIfNeeded();
      this.stopDynoRev();
      this.configureCar(carSpec, tuning);

      this.dynoActive = true;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.44, now, 0.04);

      const eff = (typeof DG.getEffectiveStats === 'function')
        ? DG.getEffectiveStats(carSpec, tuning)
        : { redline: 7500, idleRpm: 900 };
      const redline = eff.redline || 7500;
      const idleRpm = eff.idleRpm || 900;
      const isRotary = this.swapId === '13b_4rotor';

      const startMs = performance.now();
      const self = this;
      let bovFired = false;
      let popCount = 0;

      function stepDyno(ts) {
        if (!self.dynoActive) return;
        const elapsed = (ts - startMs) / 1000;

        let rpm = idleRpm;
        let throttle = 0;
        let boost = 0;
        let isRedline = false;

        if (elapsed < 0.42) {
          // Chwila prezentacji biegu jałowego (słychać bulgot wałka LS3 / brap Wankla!)
          rpm = idleRpm;
          throttle = 0.05;
        } else if (elapsed < 1.30) {
          const t = (elapsed - 0.42) / 0.88;
          rpm = idleRpm + Math.pow(t, isRotary ? 0.72 : 0.85) * (redline - idleRpm);
          throttle = 1.0;
          boost = clamp(t * 1.25, 0, 1);
        } else if (elapsed < 1.88) {
          rpm = redline;
          throttle = 1.0;
          boost = 1.0;
          isRedline = true;
          const targetPops = isRotary ? 4 : 2;
          if (popCount < targetPops && elapsed > 1.36 + popCount * (0.48 / targetPops)) {
            popCount++;
            self._triggerBackfire(0.95);
            if (typeof onFlameCallback === 'function') onFlameCallback();
          }
        } else if (elapsed < 2.95) {
          const t = (elapsed - 1.88) / 1.07;
          rpm = redline - Math.pow(t, 0.68) * (redline - idleRpm);
          throttle = 0.0;
          boost = Math.max(0, 1.0 - t * 3.2);
          if (!bovFired) {
            bovFired = true;
            self._triggerBlowOff(1.0);
            self._triggerBackfire(1.0);
            if (typeof onFlameCallback === 'function') onFlameCallback();
          }
          if (isRotary && popCount < 6 && t > 0.28 && t < 0.65 && Math.random() < 0.14) {
            popCount++;
            self._triggerBackfire(0.9);
            if (typeof onFlameCallback === 'function') onFlameCallback();
          }
        } else {
          self.dynoActive = false;
          if (!self.active && self.ctx) {
            self.masterGain.gain.setTargetAtTime(0.0001, self.ctx.currentTime, 0.12);
          }
          return;
        }

        self._applyMultiEngineSynth(rpm, idleRpm, redline, throttle, boost, isRedline);
        self.dynoRaf = requestAnimationFrame(stepDyno);
      }

      this.dynoRaf = requestAnimationFrame(stepDyno);
    }

    // =========================================================
    // RDZEŃ SYNTEZY 5 SILNIKÓW (KAŻDY MA INNE HARMONICZNE I ODCINKĘ)
    // =========================================================
    _applyMultiEngineSynth(rpm, idleRpm, redline, throttle, boost, isRedline) {
      const now = this.ctx.currentTime;
      const idle = idleRpm || 850;
      const cappedRpm = clamp(rpm, idle * 0.85, redline);
      const rpmNorm = clamp((cappedRpm - idle) / Math.max(1000, redline - idle), 0, 1);
      const idleBlend = 1.0 - clamp((cappedRpm - idle) / 1300, 0, 1);

      let fA = 50;
      let fB = 75;
      let fC = 100;
      let fSub = 25;
      let lpFreq = 450;
      let resFreq = 600;
      let camPitch = 1.5;
      let camAmp = 0.0;
      let limiterPeriod = 0.072;

      if (this.swapId === '2jz_gte') {
        // 2JZ-GTE: Głęboki basowy pomruk 3.0L I6 na dole, gęsty ryk pod obciążeniem
        const base = 27 + (cappedRpm / 60) * 1.28;
        fA = base;
        fB = base * 1.503; // Lekko rozstrojona 1.5x dla tłustego brzmienia 3.0L
        fC = base * 2.0;
        fSub = base * 0.5;
        resFreq = 115 + rpmNorm * 180; // Mocny, niski basowy rezonans
        lpFreq = 220 + rpmNorm * 720 + throttle * 360;
        camPitch = 2.8 * idleBlend + 1.2;
        limiterPeriod = 0.076;
      } else if (this.swapId === 'ls3_v8') {
        // LS3 V8 (6.2L): Niski, surowy, bulgoczący V8 z wyraźnym nierównym wałkiem na jałowym!
        const base = 21 + (cappedRpm / 60) * 0.96;
        fA = base;
        fB = base * 1.018; // Klasyczne rozstrojenie dwóch banków cylindrów V8!
        fC = base * 1.25;
        fSub = base * 0.5;
        resFreq = 135 + rpmNorm * 140;
        lpFreq = 190 + rpmNorm * 560 + throttle * 290;
        // Wyraźny chop wałka na biegu jałowym, zanika przy wysokich obrotach
        camPitch = 5.5 * idleBlend + 1.5;
        camAmp = 0.065 * idleBlend;
        limiterPeriod = 0.092; // Powolna, ciężka amerykańska odcinka 6800 RPM
      } else if (this.swapId === '13b_4rotor') {
        // 13B-REW 4-ROTOR WANKEL: Wysoki, pszczeli, wyścigowy krzyk do 9500 RPM!
        const base = 62 + (cappedRpm / 60) * 2.15;
        fA = base;
        fB = base * 2.0;   // Oktawa Wankla
        fC = base * 1.333; // Charakterystyczna harmoniczna 4-rotora
        fSub = base * 0.5;
        resFreq = 920 + rpmNorm * 820; // Ostry, agresywny środek bez dudnienia
        lpFreq = 580 + rpmNorm * 1450 + throttle * 520;
        // "Brap-brap" na biegu jałowym
        camPitch = 9.0 * idleBlend + 2.0;
        camAmp = 0.055 * idleBlend;
        limiterPeriod = 0.048; // Ultraszybka odcinka 9500 RPM!
      } else if (this.swapId === 'rb26_dett') {
        // RB26DETT: Rasowa, chropowata japońska szóstka do 8500 RPM!
        const base = 31 + (cappedRpm / 60) * 1.46;
        fA = base;
        fB = base * 1.50;
        fC = base * 2.01;
        fSub = base * 0.5;
        resFreq = 680 + rpmNorm * 540; // Chropowaty rezonans JDM
        lpFreq = 290 + rpmNorm * 980 + throttle * 420;
        camPitch = 3.2 * idleBlend + 1.8;
        limiterPeriod = 0.058; // Ostra, ciasna odcinka 8500 RPM!
      } else {
        // SERYJNY R6 (BMW M50 / 1JZ): Gładki, metaliczny R6 z rezonansem u góry
        const base = 30 + (cappedRpm / 60) * 1.38;
        fA = base;
        fB = base * 1.50; // Klasyczna harmoniczna 1.5x
        fC = base * 2.0;
        fSub = base * 0.5;
        resFreq = 480 + rpmNorm * 480; // Metaliczny rezonans na wysokich RPM!
        lpFreq = 250 + rpmNorm * 860 + throttle * 350;
        camPitch = 2.0 * idleBlend + 1.0;
        limiterPeriod = 0.070;
      }

      this.oscA.frequency.setTargetAtTime(fA, now, 0.020);
      this.oscB.frequency.setTargetAtTime(fB, now, 0.020);
      this.oscC.frequency.setTargetAtTime(fC, now, 0.020);
      this.oscSub.frequency.setTargetAtTime(fSub, now, 0.020);

      this.resFilter.frequency.setTargetAtTime(resFreq, now, 0.030);
      this.lowpass.frequency.setTargetAtTime(lpFreq, now, 0.030);
      this.camPitchGain.gain.setTargetAtTime(camPitch, now, 0.035);
      this.camAmpGain.gain.setTargetAtTime(camAmp, now, 0.035);

      let limiterDuck = 1.0;
      if (isRedline) {
        const cycle = (now % limiterPeriod) / limiterPeriod;
        limiterDuck = cycle < 0.45 ? 1.0 : 0.18;
      }

      const highRpmTaming = this.swapId === '13b_4rotor'
        ? (1.0 - rpmNorm * 0.44)
        : (1.0 - rpmNorm * 0.34);
      const engineVol = (0.16 + rpmNorm * 0.08 + throttle * 0.11) * highRpmTaming * limiterDuck;
      this.engineGain.gain.setTargetAtTime(Math.max(0.001, engineVol), now, 0.015);

      // ---- GWIZD TURBINY (BIG SINGLE SINE WHINE W 2JZ + TWIN SPOOL W RB26) ----
      if (this.turboMode !== 'na') {
        const b = clamp(boost || 0, 0, 1);
        if (this.swapId === '2jz_gte' || this.turboMode === 'single') {
          // Wyraźny, potężny gwizd dużej pojedynczej turbiny (osobny oscylator sinusoidalny!)
          const whineFreq = 1650 + b * 3900 + rpmNorm * 450;
          const whineVol = Math.pow(b, 1.15) * (this.swapId === '2jz_gte' ? 0.042 : 0.026) * (0.25 + 0.75 * throttle);
          this.turboSineOsc.frequency.setTargetAtTime(whineFreq, now, 0.045);
          this.turboSineOsc2.frequency.setTargetAtTime(whineFreq * 1.006, now, 0.045);
          this.turboSineGain.gain.setTargetAtTime(Math.max(0.0001, whineVol), now, 0.045);

          this.turboNoiseFilter.frequency.setTargetAtTime(1900 + b * 2400, now, 0.045);
          this.turboNoiseGain.gain.setTargetAtTime(Math.max(0.0001, b * 0.15 * throttle), now, 0.045);
        } else {
          // Twin Turbo (RB26DETT / Biturbo): szybkie wstawanie dwóch mniejszych turbin!
          const whineFreq = 2250 + b * 3100 + rpmNorm * 520;
          const whineVol = b * 0.024 * (0.3 + 0.7 * throttle);
          this.turboSineOsc.frequency.setTargetAtTime(whineFreq, now, 0.035);
          this.turboSineOsc2.frequency.setTargetAtTime(whineFreq * 1.035, now, 0.035);
          this.turboSineGain.gain.setTargetAtTime(Math.max(0.0001, whineVol), now, 0.035);

          this.turboNoiseFilter.frequency.setTargetAtTime(2400 + b * 2200, now, 0.035);
          this.turboNoiseGain.gain.setTargetAtTime(Math.max(0.0001, b * 0.14 * throttle), now, 0.035);
        }
      } else {
        this.turboSineGain.gain.setTargetAtTime(0.0001, now, 0.04);
        this.turboNoiseGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    }

    update(dt, telemetry) {
      if (!this.active || !this.initialized || !this.ctx) return;

      const now = this.ctx.currentTime;
      this.impactCooldown = Math.max(0, this.impactCooldown - dt);

      this._applyMultiEngineSynth(
        telemetry.rpm,
        telemetry.idleRpm || 850,
        telemetry.redline,
        telemetry.throttle,
        telemetry.boost,
        telemetry.isRedline
      );

      if (this.turboMode !== 'na') {
        const boost = telemetry.boost || 0;
        if (this.prevBoost > 0.44 && telemetry.throttle < 0.15) {
          this._triggerBlowOff(this.prevBoost);
          this.prevBoost = 0;
        } else {
          this.prevBoost = Math.max(this.prevBoost * 0.96, boost);
        }
      }

      if (telemetry.gear !== this.lastGear) {
        if (this.lastGear !== 0 && telemetry.gear !== 0) {
          this.playGearShift();
        }
        this.lastGear = telemetry.gear;
      }

      if (telemetry.backfireEvent) {
        this._triggerBackfire(telemetry.backfireIntensity);
      }

      // Pisk opon (dwupasmowy Pink Noise)
      const slip = telemetry.rearSlip;
      const speedFactor = clamp(telemetry.speedKmh / 30, 0, 1);
      const burnoutFactor = (telemetry.throttle > 0.65 && telemetry.brake > 0.45) ? 0.85 : 0;
      const skidLevel = slip > 0.15 ? clamp((slip - 0.15) / 0.85, 0, 1) * Math.max(speedFactor, burnoutFactor) : 0;
      const angleNorm = clamp(telemetry.driftAngleDeg / 65, 0, 1);

      const lowFreq = 780 + skidLevel * 380 + angleNorm * 240 + Math.sin(now * 19) * 28;
      const highFreq = 1480 + skidLevel * 440 + angleNorm * 320 + Math.cos(now * 27) * 35;

      this.tireBandLow.frequency.setTargetAtTime(lowFreq, now, 0.035);
      this.tireBandHigh.frequency.setTargetAtTime(highFreq, now, 0.035);
      this.tireGainLow.gain.setTargetAtTime(Math.max(0.0001, skidLevel * 0.48), now, 0.03);
      this.tireGainHigh.gain.setTargetAtTime(Math.max(0.0001, skidLevel * skidLevel * (0.14 + angleNorm * 0.24)), now, 0.035);

      // Szum wiatru (> 120 km/h)
      const windNorm = clamp((telemetry.speedKmh - 120) / 145, 0, 1);
      this.windFilter.frequency.setTargetAtTime(340 + windNorm * 420, now, 0.08);
      this.windGain.gain.setTargetAtTime(Math.max(0.0001, windNorm * windNorm * 0.22), now, 0.08);

      // Kolizje
      if (telemetry.lastCollided && telemetry.impactImpulse > 0.22 && this.impactCooldown <= 0) {
        this._triggerImpact(telemetry.impactImpulse);
        this.impactCooldown = 0.22;
      }
    }
  }

  DG.DriftAudioEngine = DriftAudioEngine;
  DG.getAudioEngine = function () {
    if (!DG._sharedAudio) {
      DG._sharedAudio = new DriftAudioEngine();
    }
    return DG._sharedAudio;
  };
})(window.DriftGame);