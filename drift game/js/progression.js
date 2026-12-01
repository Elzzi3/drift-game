window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  // =========================================================
  // 1. PALETA KOLORÓW DYMU Z OPON
  // =========================================================
  DG.SMOKE_PALETTE = [
    { id: 'white', name: 'Biały (Seria)', hex: '#f2f5fa', price: 0 },
    { id: 'red', name: 'Czerwony Racing', hex: '#ff2424', price: 900 },
    { id: 'blue', name: 'Niebieski Nitro', hex: '#0088ff', price: 900 },
    { id: 'purple', name: 'Fioletowy Drift', hex: '#9b26ff', price: 1100 },
    { id: 'yellow', name: 'Żółty Solar', hex: '#ffd500', price: 900 }
  ];

  // =========================================================
  // 2. SYSTEM EKONOMII "DRIFT CASH ($)" I ODBLOKOWYWANIA
  // =========================================================
  const ECON_STORAGE_KEY = 'apex_drift_economy_v7';

  const CAR_PRICES = {
    e36: 0,
    is200: 0,
    s15: 0,
    e39: 3500,
    e46: 4500,
    z350: 5500,
    f32: 6500,
    rx7: 8500,
    evo2: 10000,
    supra: 12000,
    f82: 14000
  };

  const PART_PRICES = {
    'spoiler:stock': 0,
    'spoiler:none': 0,
    'spoiler:ducktail': 1200,
    'spoiler:gt_wing': 2800,
    'hood:stock': 0,
    'hood:vented': 1600,
    'hood:carbon': 2600,
    'exhaust:stock': 0,
    'exhaust:dual': 1000,
    'exhaust:jdm_titanium': 2200,
    'turbo:na': 0,
    'turbo:single': 2400,
    'turbo:twin': 4500,
    'rim:style_66': 0,
    'rim:oz_super': 1400,
    'rim:te37': 1500,
    'rim:bbs_rs': 1800,
    'rim:meister_s1': 2200,
    'smoke:white': 0,
    'smoke:red': 900,
    'smoke:blue': 900,
    'smoke:purple': 1100,
    'smoke:yellow': 900
  };

  const defaultEconomy = {
    cash: 5000,
    ownedCars: ['e36', 'is200', 's15'],
    ownedParts: [
      'spoiler:stock', 'spoiler:none',
      'hood:stock',
      'exhaust:stock',
      'turbo:na',
      'rim:style_66',
      'smoke:white'
    ]
  };

  const econState = {
    cash: defaultEconomy.cash,
    ownedCars: defaultEconomy.ownedCars.slice(),
    ownedParts: defaultEconomy.ownedParts.slice()
  };

  function loadEconomy() {
    try {
      const raw = localStorage.getItem(ECON_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.cash === 'number' && !isNaN(parsed.cash)) {
        econState.cash = Math.max(0, Math.round(parsed.cash));
      }
      if (Array.isArray(parsed.ownedCars)) {
        econState.ownedCars = parsed.ownedCars.slice();
      }
      if (Array.isArray(parsed.ownedParts)) {
        econState.ownedParts = parsed.ownedParts.slice();
      }
      // Zawsze upewnij się, że darmowe elementy są odblokowane
      defaultEconomy.ownedCars.forEach(function (id) {
        if (econState.ownedCars.indexOf(id) === -1) econState.ownedCars.push(id);
      });
      defaultEconomy.ownedParts.forEach(function (key) {
        if (econState.ownedParts.indexOf(key) === -1) econState.ownedParts.push(key);
      });
    } catch (e) {
      // Fallback do ustawień startowych
    }
  }

  function saveEconomy() {
    try {
      localStorage.setItem(ECON_STORAGE_KEY, JSON.stringify(econState));
    } catch (e) {
      // Ignoruj limit localStorage
    }
  }

  loadEconomy();

  DG.Economy = {
    getCash: function () {
      return econState.cash;
    },
    formatCash: function (amount) {
      return '$' + Math.round(amount || 0).toLocaleString('en-US');
    },
    addCash: function (amount) {
      const add = Math.max(0, Math.round(amount || 0));
      if (add <= 0) return 0;
      econState.cash += add;
      saveEconomy();
      return add;
    },
    convertScoreToCash: function (score) {
      if (!score || score < 50) return 0;
      // 1 pkt driftu = $0.50 Drift Cash (np. 10,000 pkt -> $5,000)
      const earned = Math.max(50, Math.round(score * 0.5));
      econState.cash += earned;
      saveEconomy();
      return earned;
    },
    getCarPrice: function (carId) {
      return CAR_PRICES[carId] !== undefined ? CAR_PRICES[carId] : 0;
    },
    isCarOwned: function (carId) {
      return this.getCarPrice(carId) === 0 || econState.ownedCars.indexOf(carId) !== -1;
    },
    buyCar: function (carId) {
      if (this.isCarOwned(carId)) return { ok: true, already: true };
      const price = this.getCarPrice(carId);
      if (econState.cash < price) return { ok: false, needed: price - econState.cash, price: price };
      econState.cash -= price;
      econState.ownedCars.push(carId);
      saveEconomy();
      return { ok: true, spent: price };
    },
    getPartPrice: function (category, val) {
      const key = category + ':' + val;
      return PART_PRICES[key] !== undefined ? PART_PRICES[key] : 0;
    },
    isPartOwned: function (category, val) {
      const key = category + ':' + val;
      return this.getPartPrice(category, val) === 0 || econState.ownedParts.indexOf(key) !== -1;
    },
    buyPart: function (category, val) {
      if (this.isPartOwned(category, val)) return { ok: true, already: true };
      const key = category + ':' + val;
      const price = this.getPartPrice(category, val);
      if (econState.cash < price) return { ok: false, needed: price - econState.cash, price: price };
      econState.cash -= price;
      econState.ownedParts.push(key);
      saveEconomy();
      return { ok: true, spent: price };
    }
  };

  // =========================================================
  // 3. TRYB "TANDEM GHOST" (NAGRYWANIE I ODTWARZANIE DUCHA)
  // =========================================================
  const GHOST_PREFIX = 'apex_drift_ghost_v7_';
  const SAMPLE_INTERVAL = 0.05; // 20 Hz
  const MAX_FRAMES = 1800;      // Maksymalnie 90 sekund przejazdu na mapę
  const STRIDE = 6;             // [x, z, yaw, steer, pitch, roll]

  class TandemGhostManager {
    constructor(scene, mapId) {
      this.scene = scene;
      this.mapId = mapId || 'drift_park';
      this.enabled = false;

      // Bufor nagrywania bieżącej sesji
      this.recording = [];
      this.recordAccum = 0;
      this.recordingStarted = false;

      // Zapisany najlepszy duch dla tej mapy
      this.savedGhost = this._loadGhost(this.mapId);
      this.ghostMesh = null;
      this.playTime = 0;
      this.wheelSpin = 0;

      this._updateHudButton();
    }

    _storageKey(mapId) {
      return GHOST_PREFIX + mapId;
    }

    _loadGhost(mapId) {
      try {
        const raw = localStorage.getItem(this._storageKey(mapId));
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.frames) || data.frames.length < STRIDE * 15) return null;
        return data;
      } catch (e) {
        return null;
      }
    }

    _persistGhost(data) {
      try {
        localStorage.setItem(this._storageKey(this.mapId), JSON.stringify(data));
      } catch (e) {
        // Ignoruj brak miejsca w localStorage — duch i tak zadziała w pamięci sesji
      }
    }

    hasGhost() {
      return !!(this.savedGhost && this.savedGhost.frames && this.savedGhost.frames.length >= STRIDE * 15);
    }

    resetRecording() {
      this.recording = [];
      this.recordAccum = 0;
      this.recordingStarted = false;
      this.playTime = 0;
    }

    // Zapisuje bieżący przejazd jako nowego ducha, jeśli pobił wynik poprzedniego ducha (lub nie było żadnego)
    tryCommitRecording(score, carId) {
      const frameCount = Math.floor(this.recording.length / STRIDE);
      if (frameCount < 35) return false; // Min. ~1.75 sekundy jazdy

      const prevBest = this.savedGhost ? (this.savedGhost.score || 0) : -1;
      const numericScore = Math.round(score || 0);
      if (numericScore > prevBest || (!this.savedGhost && numericScore >= 100)) {
        this.savedGhost = {
          score: numericScore,
          carId: carId || 'e36',
          frames: this.recording.slice()
        };
        this._persistGhost(this.savedGhost);

        if (this.enabled) {
          this._rebuildGhostMesh();
          this.playTime = 0;
        }
        return true;
      }
      return false;
    }

    _buildGhostMesh(carId) {
      let spec = DG.CAR_CATALOG[0];
      for (let i = 0; i < DG.CAR_CATALOG.length; i++) {
        if (DG.CAR_CATALOG[i].id === carId) {
          spec = DG.CAR_CATALOG[i];
          break;
        }
      }

      const mesh = DG.buildCarModel(spec, {
        paintColor: '#00e5ff',
        rimColor: '#00e5ff',
        caliperColor: '#00e5ff',
        rimStyle: 'te37'
      });

      // Przejrzysty, świecący materiał hologramu dobrze widoczny w jasnym świetle dnia
      const ghostBodyMat = new THREE.MeshStandardMaterial({
        color: 0x00d8ff,
        emissive: 0x00aaff,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.2,
        transparent: true,
        opacity: 0.36,
        depthWrite: false
      });

      const ghostWheelMat = new THREE.MeshStandardMaterial({
        color: 0x00ffff,
        emissive: 0x0088cc,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      });

      mesh.traverse(function (obj) {
        if (obj.isLight) {
          obj.intensity = 0;
          obj.visible = false;
        }
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.material = ghostBodyMat;
          obj.renderOrder = 4;
        }
      });

      if (mesh.userData && mesh.userData.contactShadow) {
        mesh.userData.contactShadow.visible = false;
      }
      if (mesh.userData && mesh.userData.wheels) {
        ['fl', 'fr', 'rl', 'rr'].forEach(function (k) {
          const w = mesh.userData.wheels[k];
          if (w && w.steerPivot) {
            w.steerPivot.traverse(function (ch) {
              if (ch.isMesh) ch.material = ghostWheelMat;
            });
          }
        });
      }

      return mesh;
    }

    _rebuildGhostMesh() {
      if (this.ghostMesh) {
        this.scene.remove(this.ghostMesh);
        this.ghostMesh = null;
      }
      if (!this.hasGhost()) return;
      this.ghostMesh = this._buildGhostMesh(this.savedGhost.carId);
      this.scene.add(this.ghostMesh);
    }

    toggle(currentScore, currentCarId) {
      // Jeśli gracz nie ma jeszcze ducha, spróbuj zapisać bieżący przejazd z tej sesji!
      if (!this.hasGhost() && this.recording.length >= STRIDE * 35) {
        this.tryCommitRecording(Math.max(100, currentScore || 0), currentCarId);
      }

      if (!this.hasGhost()) {
        this.enabled = false;
        this._updateHudButton();
        return { enabled: false, noData: true };
      }

      this.enabled = !this.enabled;
      if (this.enabled) {
        if (!this.ghostMesh) this._rebuildGhostMesh();
        if (this.ghostMesh) this.ghostMesh.visible = true;
        this.playTime = 0;
      } else if (this.ghostMesh) {
        this.ghostMesh.visible = false;
      }

      this._updateHudButton();
      return { enabled: this.enabled, noData: false, ghostScore: this.savedGhost.score };
    }

    restartPlayback() {
      this.playTime = 0;
    }

    _updateHudButton() {
      const btn = document.getElementById('btn-toggle-ghost');
      const lbl = document.getElementById('hud-ghost-status');
      if (lbl) lbl.textContent = this.enabled ? 'ON' : 'OFF';
      if (btn) btn.classList.toggle('ghost-active', this.enabled);
    }

    update(dt, telemetry) {
      const safeDt = Math.min(dt, 0.05);

      // 1. Nagrywanie bieżącej jazdy gracza (zaczyna się po ruszeniu z miejsca)
      if (!this.recordingStarted && telemetry.speedKmh > 6) {
        this.recordingStarted = true;
      }

      if (this.recordingStarted && this.recording.length < MAX_FRAMES * STRIDE) {
        this.recordAccum += safeDt;
        if (this.recordAccum >= SAMPLE_INTERVAL) {
          this.recordAccum -= SAMPLE_INTERVAL;
          // Kompaktowe zaokrąglenie (oszczędność miejsca w localStorage)
          this.recording.push(
            Math.round(telemetry.x * 100) / 100,
            Math.round(telemetry.z * 100) / 100,
            Math.round(telemetry.yaw * 1000) / 1000,
            Math.round(telemetry.steerAngle * 1000) / 1000,
            Math.round(telemetry.bodyPitch * 1000) / 1000,
            Math.round(telemetry.bodyRoll * 1000) / 1000
          );
        }
      }

      // 2. Płynne odtwarzanie ducha (interpolacja klatek)
      if (!this.enabled || !this.ghostMesh || !this.hasGhost()) return;

      const frames = this.savedGhost.frames;
      const totalFrames = Math.floor(frames.length / STRIDE);
      const duration = (totalFrames - 1) * SAMPLE_INTERVAL;
      if (duration <= 0.1) return;

      this.playTime = (this.playTime + safeDt) % duration;
      const exactIdx = this.playTime / SAMPLE_INTERVAL;
      const idx0 = Math.floor(exactIdx);
      const idx1 = Math.min(totalFrames - 1, idx0 + 1);
      const alpha = exactIdx - idx0;

      const o0 = idx0 * STRIDE;
      const o1 = idx1 * STRIDE;

      const gx = lerp(frames[o0], frames[o1], alpha);
      const gz = lerp(frames[o0 + 1], frames[o1 + 1], alpha);
      const gyaw = lerpAngle(frames[o0 + 2], frames[o1 + 2], alpha);
      const gsteer = lerp(frames[o0 + 3], frames[o1 + 3], alpha);
      const gpitch = lerp(frames[o0 + 4], frames[o1 + 4], alpha);
      const groll = lerp(frames[o0 + 5], frames[o1 + 5], alpha);

      this.ghostMesh.position.set(gx, 0.02, gz);
      this.ghostMesh.rotation.set(0, gyaw, 0);

      const stepDist = Math.hypot(frames[o1] - frames[o0], frames[o1 + 1] - frames[o0 + 1]);
      this.wheelSpin += (stepDist / SAMPLE_INTERVAL) * safeDt * 3.1;

      const ud = this.ghostMesh.userData;
      if (ud) {
        if (ud.chassis) {
          ud.chassis.rotation.x = gpitch;
          ud.chassis.rotation.z = groll;
        }
        if (ud.wheels) {
          ud.wheels.fl.steerPivot.rotation.y = gsteer;
          ud.wheels.fr.steerPivot.rotation.y = gsteer;
          ud.wheels.fl.spinMesh.rotation.x = this.wheelSpin;
          ud.wheels.fr.spinMesh.rotation.x = this.wheelSpin;
          ud.wheels.rl.spinMesh.rotation.x = this.wheelSpin;
          ud.wheels.rr.spinMesh.rotation.x = this.wheelSpin;
        }
      }
    }

    dispose() {
      if (this.ghostMesh) {
        this.scene.remove(this.ghostMesh);
        this.ghostMesh = null;
      }
    }
  }

  DG.TandemGhostManager = TandemGhostManager;

  // =========================================================
  // 4. ROZGRZEWANIE OPON (TIRE TEMP) + KOLOROWY DYM + BONUS +20%
  // (Czyste podpięcie bez modyfikacji istniejących plików physics/effects/scoring!)
  // =========================================================
  if (DG.CarPhysics && DG.CarPhysics.prototype) {
    const origReset = DG.CarPhysics.prototype.reset;
    DG.CarPhysics.prototype.reset = function (x, z, yaw) {
      origReset.call(this, x, z, yaw);
      this.rearTireTemp = 25;
      this.tireTempNorm = 0;
      this.tireTempHot = false;
    };

    const origUpdate = DG.CarPhysics.prototype.update;
    DG.CarPhysics.prototype.update = function (dt, colliders) {
      origUpdate.call(this, dt, colliders);
      const safeDt = Math.min(dt, 0.05);
      if (typeof this.rearTireTemp !== 'number') this.rearTireTemp = 25;

      // Nagrzewanie przy paleniu gumy i driftowaniu, stygnięcie przy jeździe na wprost
      const burnout = (this.throttleSmooth > 0.65 && this.brakeSmooth > 0.45);
      if ((this.rearSlipIntensity > 0.18 && this.speed > 1.8) || burnout) {
        const heatRate = (12 + this.rearSlipIntensity * 30) * (this.isDrifting ? 1.15 : 1.0);
        this.rearTireTemp = Math.min(165, this.rearTireTemp + heatRate * safeDt);
      } else {
        const coolRate = 4.2 + (this.speedKmh * 0.025);
        this.rearTireTemp = Math.max(25, this.rearTireTemp - coolRate * safeDt);
      }

      this.tireTempNorm = clamp((this.rearTireTemp - 25) / 115, 0, 1);
      this.tireTempHot = this.rearTireTemp >= 85;

      // Rozgrzane opony (≥ 85°C) dają pewniejszą trakcję w drifcie i lepsze napędzanie na wyjściu
      if (this.tireTempHot && this.isDrifting && this.throttleSmooth > 0.25) {
        const gripPush = 0.72 * safeDt;
        this.vx += Math.sin(this.yaw) * gripPush;
        this.vz += Math.cos(this.yaw) * gripPush;
        this.yawRate *= (1 - 0.35 * safeDt);
      }
    };

    const origTelemetry = DG.CarPhysics.prototype.getTelemetry;
    DG.CarPhysics.prototype.getTelemetry = function () {
      const tel = origTelemetry.call(this);
      tel.tireTemp = typeof this.rearTireTemp === 'number' ? this.rearTireTemp : 25;
      tel.tireTempNorm = typeof this.tireTempNorm === 'number' ? this.tireTempNorm : 0;
      tel.tireTempHot = !!this.tireTempHot;
      return tel;
    };
  }

  // Podpięcie bonusu +20% punktów przy rozgrzanych oponach do DriftScoring
  if (DG.DriftScoring && DG.DriftScoring.prototype) {
    const origScoreUpdate = DG.DriftScoring.prototype.update;
    DG.DriftScoring.prototype.update = function (dt, telemetry, clippingZones) {
      const beforePts = this.currentPoints;
      origScoreUpdate.call(this, dt, telemetry, clippingZones);

      if (telemetry && telemetry.tireTempHot && telemetry.isDrifting && this.currentPoints > beforePts) {
        const gained = this.currentPoints - beforePts;
        this.currentPoints += gained * 0.20;
        if (this.elDriftPoints) {
          this.elDriftPoints.textContent = '+' + Math.round(this.currentPoints).toLocaleString('pl-PL');
        }
      }
    };
  }

  // Podpięcie koloru dymu i skalowania gęstości od temperatury opon w EffectsManager
  if (DG.EffectsManager && DG.EffectsManager.prototype) {
    DG.EffectsManager.prototype.setSmokeColor = function (hex) {
      if (!hex || !this.smokePool) return;
      const col = new THREE.Color(hex);
      for (let i = 0; i < this.smokePool.length; i++) {
        this.smokePool[i].sprite.material.color.copy(col);
      }
    };

    const origSpawnSmoke = DG.EffectsManager.prototype._spawnSmokePuff;
    DG.EffectsManager.prototype._spawnSmokePuff = function (pos, carVx, carVz, intensity) {
      const idx = this.smokeCursor;
      origSpawnSmoke.call(this, pos, carVx, carVz, intensity);
      const heat = this._tireTempNorm || 0;
      if (heat > 0.05 && this.smokePool && this.smokePool[idx]) {
        const p = this.smokePool[idx];
        const mult = 1.0 + heat * 0.68;
        p.startScale *= mult;
        p.endScale *= mult;
        p.maxAge *= (1.0 + heat * 0.32);
        p.baseOpacity = clamp(p.baseOpacity * (1.0 + heat * 0.45), 0.25, 0.88);
        p.sprite.scale.set(p.startScale, p.startScale, 1);
      }
    };

    const origFxUpdate = DG.EffectsManager.prototype.update;
    DG.EffectsManager.prototype.update = function (dt, physics, telemetry) {
      this._tireTempNorm = telemetry && telemetry.tireTempNorm ? telemetry.tireTempNorm : 0;
      // Przy bardzo rozgrzanych oponach podbijamy intensywność emisji dymu
      if (this._tireTempNorm > 0.35 && telemetry && telemetry.rearSlip > 0.2) {
        this.smokeEmitAccum += Math.min(dt, 0.05) * (this._tireTempNorm * 26);
      }
      origFxUpdate.call(this, dt, physics, telemetry);
    };
  }
})(window.DriftGame);