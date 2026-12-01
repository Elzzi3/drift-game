window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  const STORAGE_KEY = 'apex_drift_best_score_v6';

  class DriftScoring {
    constructor() {
      this.bestScore = 0;
      try {
        const saved = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
        if (!isNaN(saved) && saved > 0) this.bestScore = saved;
      } catch (e) {
        this.bestScore = 0;
      }
      this.reset();
      this._cacheDom();
    }

    _cacheDom() {
      this.elTotalScore = document.getElementById('hud-total-score');
      this.elBestScore = document.getElementById('hud-best-score');
      this.elLiveBox = document.getElementById('hud-live-drift');
      this.elDriftPoints = document.getElementById('hud-drift-points');
      this.elDriftMult = document.getElementById('hud-drift-mult');
      this.elAngleNeedle = document.getElementById('hud-angle-needle');
      this.elAngleVal = document.getElementById('hud-angle-val');
      this.elAlert = document.getElementById('hud-drift-alert');
    }

    reset() {
      this.totalScore = 0;
      this.currentPoints = 0;
      this.multiplier = 1;
      this.comboTime = 0;
      this.graceTimer = 0;
      this.lastDriftDir = 0;
      this.wasSpinning = false;
      this.alertTimer = 0;
      this.clipCooldowns = {};
      this._syncUI(0, 0);
    }

    _saveBestIfNeeded() {
      if (this.totalScore > this.bestScore) {
        this.bestScore = Math.round(this.totalScore);
        try {
          localStorage.setItem(STORAGE_KEY, String(this.bestScore));
        } catch (e) {
          // Ignoruj ograniczenia localStorage
        }
      }
    }

    _showAlert(text, color, duration) {
      this.alertTimer = duration || 1.6;
      if (this.elAlert) {
        this.elAlert.textContent = text;
        this.elAlert.style.color = color || '#ffcc00';
        this.elAlert.classList.remove('hidden');
      }
    }

    _failCombo(reasonText) {
      if (this.currentPoints > 30) {
        this._showAlert(reasonText, '#e60000', 1.8);
      }
      this.currentPoints = 0;
      this.multiplier = 1;
      this.comboTime = 0;
      this.graceTimer = 0;
      this.lastDriftDir = 0;
    }

    _bankCombo() {
      if (this.currentPoints < 25) {
        this.currentPoints = 0;
        this.multiplier = 1;
        this.comboTime = 0;
        this.lastDriftDir = 0;
        return;
      }

      const earned = Math.round(this.currentPoints * this.multiplier);
      this.totalScore += earned;
      this._saveBestIfNeeded();

      if (earned >= 400) {
        this._showAlert('+' + earned.toLocaleString('pl-PL') + ' PKT!', '#00cc44', 1.45);
      }

      this.currentPoints = 0;
      this.multiplier = 1;
      this.comboTime = 0;
      this.graceTimer = 0;
      this.lastDriftDir = 0;
    }

    update(dt, telemetry, clippingZones) {
      const safeDt = Math.min(dt, 0.05);

      if (this.alertTimer > 0) {
        this.alertTimer -= safeDt;
        if (this.alertTimer <= 0 && this.elAlert) {
          this.elAlert.classList.add('hidden');
        }
      }

      for (const id in this.clipCooldowns) {
        if (this.clipCooldowns[id] > 0) {
          this.clipCooldowns[id] -= safeDt;
        }
      }

      if (telemetry.isSpinningOut) {
        if (!this.wasSpinning) this._failCombo('SPIN OUT!');
        this.wasSpinning = true;
        this._syncUI(telemetry.driftAngleRad, telemetry.driftAngleDeg);
        return;
      } else {
        this.wasSpinning = false;
      }

      if (telemetry.lastCollided && telemetry.impactImpulse > 0.42) {
        this._failCombo('KOLIZJA! COMBO PRZERWANE');
        this._syncUI(telemetry.driftAngleRad, telemetry.driftAngleDeg);
        return;
      }

      if (telemetry.isDrifting) {
        this.graceTimer = 1.45;
        this.comboTime += safeDt;

        const angleFactor = clamp((telemetry.driftAngleDeg - 10) / 36, 0.25, 1.75);
        const speedFactor = clamp(telemetry.speedKmh / 62, 0.4, 2.3);
        const deepBonus = telemetry.driftAngleDeg > 48 ? 1.28 : 1.0;

        this.currentPoints += 160 * angleFactor * speedFactor * deepBonus * safeDt;

        const dir = telemetry.driftAngleRad >= 0 ? 1 : -1;
        if (this.lastDriftDir !== 0 && dir !== this.lastDriftDir && this.currentPoints > 120) {
          this.currentPoints += 220;
          this.comboTime += 1.4;
          this._showAlert('PRZEKŁADKA! +220', '#00c4ff', 1.15);
        }
        this.lastDriftDir = dir;

        const targetMult = clamp(1 + Math.floor(this.comboTime / 3.0), 1, 5);
        if (targetMult > this.multiplier) {
          this.multiplier = targetMult;
          this._showAlert('MNOŻNIK x' + this.multiplier + '!', '#ff5500', 1.15);
        }

        // Sprawdzanie świecących stref CLIPPING ZONES na tylnym zderzaku auta
        if (clippingZones && clippingZones.length > 0) {
          const rearX = telemetry.x - Math.sin(telemetry.yaw) * 2.1;
          const rearZ = telemetry.z - Math.cos(telemetry.yaw) * 2.1;

          for (let i = 0; i < clippingZones.length; i++) {
            const cz = clippingZones[i];
            if ((this.clipCooldowns[cz.id] || 0) > 0) continue;

            const dist = Math.hypot(rearX - cz.x, rearZ - cz.z);
            if (dist <= cz.radius) {
              this.clipCooldowns[cz.id] = 6.0;
              // Przełączenie koloru strefy na ziemi z zielonego na ZŁOTY!
              cz.goldTimer = 4.5;

              const isCloseWallTap = (dist <= cz.radius * 0.62 && telemetry.driftAngleDeg >= 24);
              if (isCloseWallTap) {
                this.currentPoints += 1000;
                this.comboTime += 2.2;
                this._showAlert('WALL TAP / CLOSE CLIP! +1000', '#ffcc00', 1.75);
                if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
              } else {
                this.currentPoints += 400;
                this.comboTime += 1.5;
                this._showAlert(cz.label + ' +400', '#00cc44', 1.35);
                if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiClick();
              }
            }
          }
        }
      } else if (this.currentPoints > 0) {
        this.graceTimer -= safeDt;
        if (this.graceTimer <= 0 || telemetry.speedKmh < 8) {
          this._bankCombo();
        }
      }

      this._syncUI(telemetry.driftAngleRad, telemetry.driftAngleDeg);
    }

    _syncUI(driftAngleRad, driftAngleDeg) {
      if (!this.elTotalScore) this._cacheDom();

      if (this.elTotalScore) {
        this.elTotalScore.textContent = Math.round(this.totalScore).toLocaleString('pl-PL');
      }
      if (this.elBestScore) {
        this.elBestScore.textContent = Math.round(this.bestScore).toLocaleString('pl-PL');
      }

      const isActive = this.currentPoints >= 15;
      if (this.elLiveBox) {
        this.elLiveBox.classList.toggle('active', isActive);
      }
      if (this.elDriftPoints) {
        this.elDriftPoints.textContent = '+' + Math.round(this.currentPoints).toLocaleString('pl-PL');
      }
      if (this.elDriftMult) {
        this.elDriftMult.textContent = 'x' + this.multiplier;
      }
      if (this.elAngleVal) {
        this.elAngleVal.textContent = Math.round(driftAngleDeg) + '°';
        this.elAngleVal.style.color = driftAngleDeg > 65 ? '#e60000' : (driftAngleDeg > 15 ? '#ffcc00' : '#ffffff');
      }
      if (this.elAngleNeedle) {
        const signedDeg = THREE.MathUtils.radToDeg(driftAngleRad);
        const pct = clamp(50 + (signedDeg / 80) * 46, 4, 96);
        this.elAngleNeedle.style.left = pct + '%';
        this.elAngleNeedle.style.background = Math.abs(signedDeg) > 65 ? '#e60000' : '#ffffff';
      }
    }
  }

  DG.DriftScoring = DriftScoring;
})(window.DriftGame);