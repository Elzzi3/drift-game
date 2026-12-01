window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  const STATIONS = [
    { id: 'off', name: 'RADIO OFF', genre: 'CISZA', bpm: 120 },
    { id: 'phonk', name: 'DRIFT PHONK', genre: '128 BPM • 808 COWBELL', bpm: 128 },
    { id: 'synthwave', name: 'MIAMI SYNTHWAVE', genre: '114 BPM • OUTRUN 1986', bpm: 114 },
    { id: 'lofi', name: 'CHILL LO-FI', genre: '84 BPM • LATE NIGHT', bpm: 84 }
  ];

  // Konwersja numeru MIDI na częstotliwość w Hz
  function midiToFreq(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  class RadioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.vinylNode = null;
      this.vinylGain = null;

      this.stationIndex = 0; // 0 = OFF
      this.volume = 0.34;
      this.step = 0;
      this.nextNoteTime = 0;
      this.timerId = null;
      this.initialized = false;
    }

    _ensureInit() {
      if (this.initialized) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 5;
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(comp);

      // Wspólny bufor szumu pod hi-haty, werbel i szum winylu Lo-Fi
      const len = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const out = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        out[i] = Math.random() * 2 - 1;
      }

      // Delikatny szum winylu dla stacji Chill Lo-Fi
      this.vinylNode = this.ctx.createBufferSource();
      this.vinylNode.buffer = this.noiseBuffer;
      this.vinylNode.loop = true;

      const vFilter = this.ctx.createBiquadFilter();
      vFilter.type = 'bandpass';
      vFilter.frequency.value = 2600;
      vFilter.Q.value = 1.4;

      this.vinylGain = this.ctx.createGain();
      this.vinylGain.gain.value = 0.0001;

      this.vinylNode.connect(vFilter);
      vFilter.connect(this.vinylGain);
      this.vinylGain.connect(this.masterGain);
      this.vinylNode.start();

      this.initialized = true;
      return true;
    }

    getCurrentStation() {
      return STATIONS[this.stationIndex] || STATIONS[0];
    }

    cycleStation() {
      const next = (this.stationIndex + 1) % STATIONS.length;
      return this.setStationByIndex(next);
    }

    setStationByIndex(idx) {
      this.stationIndex = ((idx % STATIONS.length) + STATIONS.length) % STATIONS.length;
      const st = this.getCurrentStation();

      if (st.id === 'off') {
        this.stop();
      } else {
        this._startScheduler();
      }

      this._syncWidgetUI();
      return st;
    }

    stop() {
      if (this.timerId) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      if (this.initialized && this.ctx && this.vinylGain) {
        this.vinylGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      this._syncWidgetUI();
    }

    _startScheduler() {
      if (!this._ensureInit()) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      const st = this.getCurrentStation();
      if (this.vinylGain) {
        this.vinylGain.gain.setTargetAtTime(st.id === 'lofi' ? 0.018 : 0.0001, this.ctx.currentTime, 0.08);
      }

      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.05;

      if (this.timerId) clearInterval(this.timerId);
      const self = this;
      this.timerId = setInterval(function () {
        self._scheduleAhead();
      }, 35);
    }

    _scheduleAhead() {
      if (!this.ctx || this.stationIndex === 0) return;
      const st = this.getCurrentStation();
      const stepDur = (60.0 / st.bpm) * 0.25; // 16-tka

      while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
        if (st.id === 'phonk') {
          this._playPhonkStep(this.step, this.nextNoteTime, stepDur);
        } else if (st.id === 'synthwave') {
          this._playSynthwaveStep(this.step, this.nextNoteTime, stepDur);
        } else if (st.id === 'lofi') {
          this._playLofiStep(this.step, this.nextNoteTime, stepDur);
        }

        this.nextNoteTime += stepDur;
        this.step = (this.step + 1) % 64;
      }
    }

    // ---- SYNTEZATOR PERKUSJI I INSTRUMENTÓW ----
    _triggerKick(t, punch, endFreq, dur) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(punch || 150, t);
      osc.frequency.exponentialRampToValueAtTime(endFreq || 38, t + (dur || 0.14));

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.75, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.18));

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + (dur || 0.20) + 0.02);
    }

    _triggerSnare(t, cutoff, dur, vol) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = cutoff || 1600;
      flt.Q.value = 1.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.14));

      src.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      src.start(t, Math.random() * 0.5, (dur || 0.14) + 0.02);

      // Krótkie ciało werbla
      const body = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, t);
      body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
      bg.gain.setValueAtTime((vol || 0.32) * 0.55, t);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      body.connect(bg);
      bg.connect(this.masterGain);
      body.start(t);
      body.stop(t + 0.08);
    }

    _triggerHiHat(t, dur, vol) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.04));

      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(t, Math.random() * 0.8, (dur || 0.04) + 0.02);
    }

    // Kultowy metaliczny Cowbell 808 (Drift Phonk!)
    _triggerCowbell(t, midiNote, dur, vol) {
      const base = midiToFreq(midiNote);
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      o1.type = 'square';
      o2.type = 'square';
      o1.frequency.setValueAtTime(base, t);
      o2.frequency.setValueAtTime(base * 1.48, t);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(base * 1.6, t);
      bp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol || 0.24, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.22));

      o1.connect(bp);
      o2.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);

      o1.start(t);
      o2.start(t);
      o1.stop(t + (dur || 0.22) + 0.02);
      o2.stop(t + (dur || 0.22) + 0.02);
    }

    _triggerBassNote(t, midiNote, dur, waveType, cutoff, vol) {
      const osc = this.ctx.createOscillator();
      osc.type = waveType || 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midiNote), t);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime((cutoff || 520) * 1.7, t);
      lp.frequency.exponentialRampToValueAtTime(cutoff || 260, t + dur);
      lp.Q.value = 2.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol || 0.32, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _triggerChord(t, midiNotes, dur, waveType, cutoff, vol) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(cutoff || 1400, t);
      lp.Q.value = 0.8;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol || 0.14, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      lp.connect(g);
      g.connect(this.masterGain);

      for (let i = 0; i < midiNotes.length; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = waveType || 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(midiNotes[i]), t);
        osc.detune.value = (i - 1) * 5;
        osc.connect(lp);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      }
    }

    // ---- STACJA 1: DRIFT PHONK (128 BPM) ----
    _playPhonkStep(step, t, stepDur) {
      const s16 = step % 16;
      const bar = Math.floor(step / 16);

      // Twardy 808 Kick
      if (s16 === 0 || s16 === 6 || s16 === 10 || (bar === 3 && s16 === 14)) {
        this._triggerKick(t, 165, 36, 0.20);
      }
      // Snare / Clap
      if (s16 === 4 || s16 === 12) {
        this._triggerSnare(t, 1900, 0.13, 0.34);
      }
      // Trapowe Hi-Haty z szybkimi 16-tkowymi rolkami
      if (s16 % 2 === 0 || s16 === 15 || (bar % 2 === 1 && s16 === 13)) {
        this._triggerHiHat(t, s16 === 15 ? 0.025 : 0.045, s16 % 4 === 0 ? 0.13 : 0.08);
      }

      // Ciężki 808 Sub-Bas (C minor: C2, C2, Eb2, B1)
      const bassRoots = [36, 36, 39, 35];
      if (s16 === 0 || s16 === 6 || s16 === 10) {
        this._triggerBassNote(t, bassRoots[bar], stepDur * 3.8, 'triangle', 190, 0.44);
      }

      // Melodia 808 Cowbell (charakterystyczny motyw drift phonk)
      const cowbellPattern = [
        60, 0, 63, 0, 67, 0, 63, 65, 67, 0, 63, 0, 58, 0, 60, 0,
        60, 0, 63, 0, 67, 0, 70, 0, 67, 65, 63, 0, 60, 0, 58, 0
      ];
      const note = cowbellPattern[step % 32];
      if (note > 0) {
        this._triggerCowbell(t, note, stepDur * 1.9, 0.22);
      }
    }

    // ---- STACJA 2: MIAMI SYNTHWAVE (114 BPM) ----
    _playSynthwaveStep(step, t, stepDur) {
      const s16 = step % 16;
      const bar = Math.floor(step / 16);

      if (s16 % 4 === 0) this._triggerKick(t, 138, 42, 0.15);
      if (s16 === 4 || s16 === 12) this._triggerSnare(t, 1450, 0.20, 0.30);
      if (s16 % 4 === 2) this._triggerHiHat(t, 0.055, 0.10);

      // 4-taktowa progresja Outrun: Am -> F -> C -> G
      const bassNotes = [45, 41, 48, 43];
      const chords = [
        [57, 60, 64, 69],
        [53, 57, 60, 65],
        [60, 64, 67, 72],
        [55, 59, 62, 67]
      ];

      // Pulsujący 16-tkowy bas syntezatorowy
      if (s16 % 2 === 0) {
        const oct = (s16 % 4 === 2) ? 12 : 0;
        this._triggerBassNote(t, bassNotes[bar] + oct, stepDur * 1.5, 'sawtooth', 420, 0.24);
      }

      // Retro pad na początku każdego taktu
      if (s16 === 0) {
        this._triggerChord(t, chords[bar], stepDur * 15.5, 'sawtooth', 980, 0.11);
      }

      // Neonowe arpeggio
      const arpNotes = chords[bar];
      const arpIdx = (step % 4);
      this._triggerBassNote(t, arpNotes[arpIdx] + 12, stepDur * 1.2, 'triangle', 1800, 0.10);
    }

    // ---- STACJA 3: CHILL LO-FI (84 BPM) ----
    _playLofiStep(step, t, stepDur) {
      const s16 = step % 16;
      const bar = Math.floor(step / 16);

      // Miękki beat boom-bap
      if (s16 === 0 || s16 === 7 || s16 === 10) {
        this._triggerKick(t, 110, 44, 0.16);
      }
      if (s16 === 4 || s16 === 12) {
        this._triggerSnare(t, 1100, 0.10, 0.20);
      }
      if (s16 % 2 === 0) {
        this._triggerHiHat(t, 0.035, s16 % 4 === 2 ? 0.065 : 0.035);
      }

      // Ciepłe jazzowe akordy 7th (Fm7 -> Bb7 -> EbMaj7 -> C7)
      const lofiChords = [
        [53, 56, 60, 63],
        [58, 62, 65, 68],
        [51, 55, 58, 62],
        [48, 52, 55, 58]
      ];
      const lofiBass = [41, 46, 39, 36];

      if (s16 === 0 || s16 === 10) {
        this._triggerChord(t, lofiChords[bar], stepDur * (s16 === 0 ? 9.5 : 5.5), 'triangle', 920, 0.15);
      }
      if (s16 === 0 || s16 === 8) {
        this._triggerBassNote(t, lofiBass[bar], stepDur * 7.0, 'sine', 240, 0.34);
      }
    }

    _syncWidgetUI() {
      const st = this.getCurrentStation();
      const nameEl = document.getElementById('radio-station-name');
      const genreEl = document.getElementById('radio-station-genre');
      const widgetEl = document.getElementById('radio-widget');

      if (nameEl) nameEl.textContent = st.name;
      if (genreEl) genreEl.textContent = st.genre;
      if (widgetEl) widgetEl.classList.toggle('radio-playing', st.id !== 'off');
    }
  }

  DG.RadioEngine = RadioEngine;
  DG.getRadioEngine = function () {
    if (!DG._sharedRadio) {
      DG._sharedRadio = new RadioEngine();
    }
    return DG._sharedRadio;
  };
})(window.DriftGame);