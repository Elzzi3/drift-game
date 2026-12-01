window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function sign(v) {
    return v >= 0 ? 1 : -1;
  }

  function tireLateralCurve(slipAngle, stiffness, peakSlip, slideFloor) {
    const absSlip = Math.abs(slipAngle);
    if (absSlip < 0.0001) return 0;

    const x = absSlip / peakSlip;
    let forceNorm;
    if (x <= 1.0) {
      forceNorm = Math.sin(x * (Math.PI * 0.5));
    } else {
      const over = x - 1.0;
      forceNorm = slideFloor + (1.0 - slideFloor) * Math.exp(-over * stiffness);
    }
    return sign(slipAngle) * forceNorm;
  }

  function evaluateTorqueCurve(curveType, rpmNorm, boost) {
    const r = clamp(rpmNorm, 0, 1);
    switch (curveType) {
      case 'v8_low':
        return 0.85 + 0.22 * Math.sin(r * Math.PI * 0.85);
      case 'high_rev':
        return 0.60 + 0.48 * Math.pow(r, 1.25);
      case 'turbo_smooth':
        return 0.75 + 0.30 * (1 - Math.exp(-r * 4.5)) * (1 - 0.10 * r);
      case 'biturbo_brutal':
        return 0.80 + 0.36 * Math.sin(Math.pow(r, 0.75) * Math.PI * 0.92);
      case 'turbo_snappy':
        return 0.68 + 0.40 * Math.sin(Math.pow(r, 0.8) * Math.PI * 0.95);
      case 'big_turbo':
        return 0.48 + 0.22 * r + 0.60 * boost * Math.pow(clamp((r - 0.26) / 0.74, 0, 1), 1.1);
      case 'linear':
      default:
        return 0.70 + 0.35 * Math.sin(r * Math.PI * 0.9);
    }
  }

  class CarPhysics {
    constructor(carSpec, tuning) {
      this.carSpec = carSpec;
      this.tuning = Object.assign({}, tuning);
      this.stats = DG.getEffectiveStats(carSpec, this.tuning);

      const vis = carSpec.visual;
      this.mass = this.stats.weight;
      this.wheelbase = vis.wheelbase;
      this.halfLength = vis.length * 0.5;
      this.halfWidth = vis.width * 0.5;
      this.wheelRadius = vis.wheelRadius;

      this.cgToFront = this.wheelbase * 0.48;
      this.cgToRear = this.wheelbase * 0.52;
      this.yawInertia = this.mass * (this.wheelbase * this.wheelbase * 0.28 + vis.width * vis.width * 0.16);

      this.maxSteerRad = THREE.MathUtils.degToRad(this.stats.maxSteerDeg);
      this.lsdFactor = clamp((this.stats.lsdLock || 80) / 100, 0.35, 1.0);
      this.redline = this.stats.redline;
      this.idleRpm = this.stats.idleRpm || 900;

      // Tryb skrzyni: 'AT' (Automat) lub 'MT' (Manual)
      this.transmissionMode = (this.tuning.transmissionMode === 'MT') ? 'MT' : 'AT';

      // 5-biegowa skrzynia sportowa + R + N
      this.gearRatios = [3.45, 2.22, 1.56, 1.18, 0.90];
      this.finalDrive = 3.45;

      this.input = {
        throttle: 0,
        brake: 0,
        steerLeft: 0,
        steerRight: 0,
        handbrake: 0,
        clutch: 0
      };

      this.throttleSmooth = 0;
      this.brakeSmooth = 0;
      this.handbrakeSmooth = 0;
      this.clutchSmooth = 0;
      this.steerInputSmooth = 0;
      this.steerAngle = 0;

      // Współczynniki zewnętrzne (pod deszcz i uszkodzenia w Etapie 3)
      this.surfaceGripMult = 1.0;
      this.damageHandlingPenalty = 0.0;

      this.reset(0, 0, 0);
    }

    reset(x, z, yaw) {
      this.x = x || 0;
      this.y = 0;
      this.z = z || 0;
      this.yaw = yaw || 0;

      this.vx = 0;
      this.vz = 0;
      this.yawRate = 0;

      this.vLong = 0;
      this.vLat = 0;
      this.speed = 0;
      this.speedKmh = 0;

      this.steerInputSmooth = 0;
      this.steerAngle = 0;
      this.wheelSpinFront = 0;
      this.wheelSpinRear = 0;

      // W trybie Manual startujemy od razu z wrzuconej 1, żeby auto ruszyło bez niespodzianek
      this.gear = this.transmissionMode === 'MT' ? 1 : 0;
      this.rpm = this.idleRpm;
      this.boost = 0;
      this.shiftCooldown = 0;
      this.revLimiterTimer = 0;
      this.isRedline = false;

      // Stan sprzęgła i Clutch Kick
      this.clutchSmooth = 0;
      this.clutchWasPressed = false;
      this.clutchKickTimer = 0;
      this.clutchKickStrength = 0;
      this.clutchKickEvent = false;

      this.driftAngleRad = 0;
      this.driftAngleDeg = 0;
      this.rearSlipIntensity = 0;
      this.isDrifting = false;
      this.isSpinningOut = false;
      this.spinOutTimer = 0;
      this.overAngleTimer = 0;

      this.bodyPitch = 0;
      this.bodyRoll = 0;
      this.bodyHeave = 0;
      this.latG = 0;

      this.prevThrottle = 0;
      this.backfireCooldown = 0;
      this.backfireEvent = false;
      this.backfireIntensity = 0;

      this.impactImpulse = 0;
      this.lastCollided = false;
    }

    setTransmissionMode(mode) {
      this.transmissionMode = (mode === 'MT') ? 'MT' : 'AT';
      if (this.transmissionMode === 'MT' && this.gear === 0 && this.speed > 1.0) {
        this.gear = 1;
      }
      return this.transmissionMode;
    }

    toggleTransmissionMode() {
      return this.setTransmissionMode(this.transmissionMode === 'AT' ? 'MT' : 'AT');
    }

    shiftUp() {
      if (this.transmissionMode !== 'MT') return false;
      if (this.gear < 5) {
        this.gear += 1;
        this.shiftCooldown = 0.14;
        return true;
      }
      return false;
    }

    shiftDown() {
      if (this.transmissionMode !== 'MT') return false;
      if (this.gear > -1) {
        // Ochrona przed wrzuceniem R przy dużej prędkości do przodu
        if (this.gear === 0 && this.vLong > 4.5) return false;
        this.gear -= 1;
        this.shiftCooldown = 0.14;
        // Lekkie międzygazowe podbicie obrotów przy redukcji (rev-match)
        if (this.gear >= 1 && this.speed > 4.0) {
          this.rpm = Math.min(this.redline * 0.95, this.rpm + 950);
        }
        return true;
      }
      return false;
    }

    setInput(inputState) {
      this.input.throttle = inputState.throttle ? 1 : 0;
      this.input.brake = inputState.brake ? 1 : 0;
      this.input.steerLeft = inputState.steerLeft ? 1 : 0;
      this.input.steerRight = inputState.steerRight ? 1 : 0;
      this.input.handbrake = inputState.handbrake ? 1 : 0;
      this.input.clutch = inputState.clutch ? 1 : 0;
    }

    update(dt, colliders) {
      const clampedDt = Math.min(dt, 0.05);
      const subSteps = 4;
      const h = clampedDt / subSteps;

      this.lastCollided = false;
      this.backfireEvent = false;
      this.clutchKickEvent = false;
      this.backfireIntensity = Math.max(0, this.backfireIntensity - clampedDt * 6.0);
      this.backfireCooldown = Math.max(0, this.backfireCooldown - clampedDt);
      this.impactImpulse = Math.max(0, this.impactImpulse - clampedDt * 5.0);

      for (let i = 0; i < subSteps; i++) {
        this._step(h);
        if (colliders && colliders.length > 0) {
          this._resolveCollisions(colliders);
        }
      }

      const rpmNorm = clamp((this.rpm - this.idleRpm) / Math.max(1000, this.redline - this.idleRpm), 0, 1);
      const throttleDropped = this.prevThrottle > 0.55 && this.input.throttle === 0 && rpmNorm > 0.58;
      const redlinePop = this.isRedline && this.input.throttle > 0 && Math.random() < clampedDt * 9.5;

      if ((throttleDropped || redlinePop) && this.backfireCooldown <= 0) {
        this.backfireEvent = true;
        this.backfireIntensity = throttleDropped ? 1.0 : 0.72;
        this.backfireCooldown = throttleDropped ? 0.22 : 0.11;
      }
      this.prevThrottle = lerp(this.prevThrottle, this.input.throttle, Math.min(1, clampedDt * 12));
    }

    _step(dt) {
      // 1. Wygładzenie pedałów i sprzęgła
      this.throttleSmooth = lerp(this.throttleSmooth, this.input.throttle, Math.min(1, dt * 10.5));
      this.brakeSmooth = lerp(this.brakeSmooth, this.input.brake, Math.min(1, dt * 13.0));
      this.handbrakeSmooth = lerp(this.handbrakeSmooth, this.input.handbrake, Math.min(1, dt * 16.0));
      this.clutchSmooth = lerp(this.clutchSmooth, this.input.clutch, Math.min(1, dt * 22.0));
      this.clutchKickTimer = Math.max(0, this.clutchKickTimer - dt);

      // 2. Wektory bazy samochodu
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fx = sinY;
      const fz = cosY;
      const rx = -cosY;
      const rz = sinY;

      this.vLong = this.vx * fx + this.vz * fz;
      this.vLat = this.vx * rx + this.vz * rz;
      this.speed = Math.hypot(this.vx, this.vz);
      this.speedKmh = this.speed * 3.6;

      if (this.speed > 1.8 && this.vLong > -1.0) {
        this.driftAngleRad = Math.atan2(this.vLat, Math.max(2.2, Math.abs(this.vLong)));
      } else {
        this.driftAngleRad = lerp(this.driftAngleRad, 0, Math.min(1, dt * 8.0));
      }
      const absDriftDeg = Math.abs(THREE.MathUtils.radToDeg(this.driftAngleRad));
      this.driftAngleDeg = absDriftDeg;

      // 3. DRIFT ASSIST / GYRO STEERING
      const rawSteer = this.input.steerLeft - this.input.steerRight;
      const isCounterInput = rawSteer !== 0 && (rawSteer * this.driftAngleRad < -0.03);

      const inputLerpRate = rawSteer !== 0 ? (isCounterInput ? 7.6 : 5.2) : 5.8;
      this.steerInputSmooth = lerp(this.steerInputSmooth, rawSteer, Math.min(1, dt * inputLerpRate));

      const speedFactor = clamp(this.speedKmh / 165, 0, 1);
      const driftLockBlend = clamp((absDriftDeg - 5) / 20, 0, 1);
      const effectiveMaxSteer = this.maxSteerRad * lerp(1.0 - speedFactor * 0.44, 1.0, driftLockBlend);

      const idealGyroSteer = -clamp(this.driftAngleRad * 0.98, -this.maxSteerRad, this.maxSteerRad);

      let targetSteer;
      let steerFollowRate;

      if (Math.abs(rawSteer) > 0.01) {
        targetSteer = this.steerInputSmooth * effectiveMaxSteer;
        if (isCounterInput && absDriftDeg > 10 && absDriftDeg < 82) {
          targetSteer = lerp(targetSteer, idealGyroSteer, 0.34);
        }
        steerFollowRate = isCounterInput ? 8.8 : 5.8;
      } else {
        if (this.speed > 3.5 && absDriftDeg > 5 && absDriftDeg < 82) {
          targetSteer = idealGyroSteer * 0.86;
          steerFollowRate = 5.6;
        } else {
          targetSteer = 0;
          steerFollowRate = 6.5;
        }
      }

      // Lekkie ściąganie przy poważnych uszkodzeniach mechanicznych (Etap 3)
      if (this.damageHandlingPenalty > 0.01 && this.speed > 4.0) {
        targetSteer += this.damageHandlingPenalty * 0.045;
      }

      this.steerAngle = lerp(this.steerAngle, targetSteer, Math.min(1, dt * steerFollowRate));

      // 4. SKRZYNIA BIEGÓW (AT vs MT), SPRZĘGŁO I CLUTCH KICK
      this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);

      if (this.transmissionMode === 'AT') {
        const isStationary = this.speed < 0.35 && this.throttleSmooth < 0.08 && this.brakeSmooth < 0.08;
        const isReversing = (this.brakeSmooth > 0.25 && this.vLong < 0.6 && this.throttleSmooth < 0.15);

        if (isStationary) {
          this.gear = 0;
        } else if (isReversing) {
          this.gear = -1;
        } else if (this.gear <= 0 && (this.throttleSmooth > 0.08 || this.vLong > 0.4)) {
          this.gear = 1;
        }

        if (this.gear >= 1 && this.clutchSmooth < 0.4) {
          const upShiftRpm = this.redline * (this.isDrifting ? 0.97 : 0.92);
          const downShiftRpm = this.redline * 0.43;
          if (this.rpm > upShiftRpm && this.gear < 5 && this.shiftCooldown <= 0 && !this.handbrakeSmooth) {
            this.gear += 1;
            this.shiftCooldown = 0.28;
          } else if (this.rpm < downShiftRpm && this.gear > 1 && this.shiftCooldown <= 0) {
            this.gear -= 1;
            this.shiftCooldown = 0.25;
          }
        }
      }

      const activeRatio = this.gear <= 0 ? 3.2 : this.gearRatios[this.gear - 1];
      const wheelRpmFromGround = (Math.abs(this.vLong) / (2 * Math.PI * this.wheelRadius)) * 60;
      const engineRpmFromGround = (this.gear === 0) ? this.idleRpm : (wheelRpmFromGround * activeRatio * this.finalDrive);

      // Rozłączenie napędu: wciśnięte sprzęgło (C / Alt) lub luz (N)
      const isClutchDisengaged = (this.clutchSmooth > 0.48) || (this.gear === 0);

      // Detekcja CLUTCH KICK w momencie puszczenia sprzęgła przy wysokich obrotach!
      if (this.clutchSmooth > 0.55) {
        this.clutchWasPressed = true;
      } else if (this.clutchWasPressed && this.clutchSmooth < 0.22) {
        this.clutchWasPressed = false;
        const rpmDiff = this.rpm - engineRpmFromGround;
        if (this.gear >= 1 && rpmDiff > 1050 && this.rpm > this.redline * 0.46) {
          this.clutchKickStrength = clamp(rpmDiff / 3600, 0.45, 1.0);
          this.clutchKickTimer = 0.44;
          this.clutchKickEvent = true;
        }
      }

      const rpmNormForBoost = clamp((this.rpm - 2200) / Math.max(1000, this.redline - 2200), 0, 1);
      const targetBoost = this.throttleSmooth > 0.2 ? clamp(rpmNormForBoost * 1.25 * this.throttleSmooth, 0, 1) : 0;
      const spoolRate = this.stats.turboLag ? 1.55 : 4.8;
      this.boost = lerp(this.boost, targetBoost, Math.min(1, dt * (targetBoost > this.boost ? spoolRate : 5.5)));

      const powerFactor = this.stats.power / 300;
      let targetRpm;
      let rpmFollowRate = 13;

      if (isClutchDisengaged) {
        // Sprzęgło wciśnięte lub N -> silnik błyskawicznie wkręca się na obroty bez obciążenia!
        targetRpm = this.idleRpm + this.throttleSmooth * (this.redline - this.idleRpm) * 1.04;
        rpmFollowRate = this.throttleSmooth > 0.1 ? 17.5 : 6.2;
      } else {
        const rpmSlipAdd = this.throttleSmooth * (1450 + 1850 * powerFactor * (0.4 + 0.6 * this.rearSlipIntensity));
        const kickRpmAdd = this.clutchKickTimer > 0 ? (1500 * this.clutchKickStrength) : 0;
        targetRpm = Math.max(
          this.idleRpm,
          engineRpmFromGround + (this.gear !== 0 ? (rpmSlipAdd * (this.isDrifting ? 0.88 : 0.42) + kickRpmAdd) : 0)
        );
        if (this.handbrakeSmooth > 0.5) {
          targetRpm = Math.max(this.idleRpm + this.throttleSmooth * (this.redline * 0.72), this.rpm - 2400 * dt);
        }
      }

      this.isRedline = false;
      if (targetRpm >= this.redline) {
        this.isRedline = true;
        this.revLimiterTimer += dt * 45;
        targetRpm = this.redline - 180 + Math.sin(this.revLimiterTimer) * 150;
      }

      this.rpm = lerp(this.rpm, clamp(targetRpm, this.idleRpm, this.redline + 80), Math.min(1, dt * rpmFollowRate));

      // 5. SIŁY WZDŁUŻNE (NAPĘD RWD, HAMULCE, SPRZĘGŁO, CLUTCH KICK)
      const rpmNorm = clamp((this.rpm - this.idleRpm) / Math.max(1000, this.redline - this.idleRpm), 0, 1);
      const torqueShape = evaluateTorqueCurve(this.stats.torqueCurve, rpmNorm, this.boost);

      const gearForceScale = this.gear === -1 ? 0.68 : (0.62 + activeRatio * 0.22);
      const damagePowerScale = 1.0 - clamp(this.damageHandlingPenalty * 0.22, 0, 0.25);
      const maxDriveForce = this.stats.power * 29.0 * gearForceScale * damagePowerScale;
      const limiterCut = this.isRedline ? 0.55 : 1.0;

      // Kopniak momentu obrotowego ze strzału ze sprzęgła (Clutch Kick)
      const kickMult = this.clutchKickTimer > 0
        ? (1.0 + 0.85 * this.clutchKickStrength * (this.clutchKickTimer / 0.44))
        : 1.0;

      let driveForce = 0;
      let brakeForce = 0;

      if (this.transmissionMode === 'MT') {
        // W Manualu pedał S zawsze hamuje, a pedał W napędza w kierunku wybranego biegu (1-5 lub R)
        if (!isClutchDisengaged) {
          if (this.gear === -1) {
            driveForce = -this.throttleSmooth * maxDriveForce * 0.58 * torqueShape;
            if (this.vLong < -18) driveForce = 0;
          } else if (this.gear >= 1) {
            driveForce = this.throttleSmooth * maxDriveForce * torqueShape * limiterCut * kickMult;
          }
        }
        brakeForce = this.brakeSmooth * this.mass * 14.5;
      } else {
        // W Automacie jak wcześniej: S na postoju wrzuca wsteczny
        if (this.gear === -1) {
          driveForce = isClutchDisengaged ? 0 : (-this.brakeSmooth * maxDriveForce * 0.52);
          if (this.vLong < -16) driveForce = 0;
        } else {
          driveForce = isClutchDisengaged ? 0 : (this.throttleSmooth * maxDriveForce * torqueShape * limiterCut * kickMult);
          if (this.vLong > 1.0) {
            brakeForce = this.brakeSmooth * this.mass * 14.5;
          } else if (this.brakeSmooth > 0.1 && this.throttleSmooth < 0.1) {
            brakeForce = this.brakeSmooth * this.mass * 10.0;
          }
        }
      }

      const handbrakeDrag = this.handbrakeSmooth * this.mass * 3.8 * (this.vLong >= 0 ? 1 : -1);
      const aeroDrag = 0.39 * this.vLong * Math.abs(this.vLong);
      const rollingResist = 14.5 * this.vLong;

      // 6. MODEL OPON + SZPERA LSD + WPŁYW CLUTCH KICK I DESZCZU
      const gripBase = (this.stats.grip / 100) * (this.surfaceGripMult || 1.0);
      const gravity = 9.81;

      const approxLongAccel = clamp((driveForce - brakeForce) / this.mass, -12, 12);
      const weightShift = clamp(approxLongAccel * 0.015, -0.11, 0.11);
      const frontLoad = this.mass * gravity * (0.52 - weightShift);
      const rearLoad = this.mass * gravity * (0.48 + weightShift);

      const vLatFront = this.vLat - this.yawRate * this.cgToFront;
      const vLatRear = this.vLat + this.yawRate * this.cgToRear;
      const longDenom = Math.max(2.8, Math.abs(this.vLong));

      const steerSign = this.vLong >= -0.4 ? 1 : -1;
      const slipFront = Math.atan2(vLatFront, longDenom) + this.steerAngle * steerSign;
      const slipRear = Math.atan2(vLatRear, longDenom);

      const counterRatio = absDriftDeg > 5
        ? clamp((-this.steerAngle * sign(this.driftAngleRad)) / Math.max(0.24, this.maxSteerRad * 0.68), -1, 1.3)
        : 0;

      const lsdSlipBoost = 0.72 + this.lsdFactor * 0.48;
      const cornerDemand = clamp(Math.abs(this.steerAngle) * 2.2 + Math.abs(this.driftAngleRad) * 1.15, 0, 1.45);
      const activeThrottleDrive = isClutchDisengaged ? 0 : this.throttleSmooth;
      const throttleBreakaway = activeThrottleDrive * torqueShape * (0.48 + 0.45 * powerFactor) * lsdSlipBoost * (0.34 + 0.66 * cornerDemand);
      const handbrakeLoss = this.handbrakeSmooth * 0.72;
      const kickGripLoss = this.clutchKickTimer > 0 ? (0.44 * this.clutchKickStrength * (this.clutchKickTimer / 0.44)) : 0;

      let rearGripMult = clamp(1.0 - throttleBreakaway * 0.50 - handbrakeLoss - kickGripLoss, 0.28, 1.0);
      if (absDriftDeg > 12 && activeThrottleDrive < 0.15 && this.handbrakeSmooth < 0.2 && this.clutchKickTimer <= 0) {
        rearGripMult = Math.min(1.0, rearGripMult + 0.26);
      }

      const frontDriftGripBonus = 1.0 + clamp(absDriftDeg / 45, 0, 1) * 0.26;
      const frontMu = (1.40 + gripBase * 0.48) * frontDriftGripBonus * (this.surfaceGripMult || 1.0);
      const rearMu = (1.04 + gripBase * 0.38) * rearGripMult * (this.surfaceGripMult || 1.0);

      const fLatFront = -tireLateralCurve(slipFront, 0.35, 0.28, 0.86) * frontLoad * frontMu;
      const fLatRear = -tireLateralCurve(slipRear, 0.54, 0.22, 0.68) * rearLoad * rearMu;

      // 7. INICJACJA, CLUTCH KICK YAW IMPULSE I GYRO STABILIZATION
      let yawTorque = (-this.cgToFront * fLatFront) + (this.cgToRear * fLatRear);

      const gyroDamp = (absDriftDeg > 12 && absDriftDeg < 80) ? 3.85 : 2.95;
      yawTorque += -this.yawRate * this.yawInertia * gyroDamp;

      // Wyraźny impuls zarzucenia tyłem od Clutch Kicka!
      if (this.clutchKickTimer > 0 && this.speed > 3.0) {
        const kickDir = Math.abs(this.driftAngleRad) > 0.14
          ? sign(this.driftAngleRad)
          : (Math.abs(this.steerAngle) > 0.04 ? sign(this.steerAngle) : 0);
        if (kickDir !== 0) {
          const kickFactor = this.clutchKickStrength * (this.clutchKickTimer / 0.44);
          yawTorque += kickDir * this.yawInertia * 2.55 * kickFactor;
        }
      }

      if (this.speed > 4.5 && this.vLong > 2.0 && absDriftDeg < 26) {
        const steerMag = Math.abs(this.steerAngle);
        if (steerMag > 0.10 && (activeThrottleDrive > 0.35 || this.handbrakeSmooth > 0.25)) {
          const initDir = sign(this.steerAngle);
          const initStrength = (activeThrottleDrive * torqueShape * 1.45 * lsdSlipBoost + this.handbrakeSmooth * 2.1) * clamp(steerMag / 0.35, 0.3, 1.2);
          yawTorque += initDir * this.yawInertia * initStrength;
        }
      }

      if (this.speed > 4.5 && this.vLong > 1.0 && absDriftDeg > 8 && absDriftDeg < 85) {
        const driftDir = sign(this.driftAngleRad);

        if (counterRatio > 0.04) {
          const gyroHold = (2.1 + counterRatio * 2.8) * (1.0 - activeThrottleDrive * 0.24);
          yawTorque -= driftDir * this.yawInertia * gyroHold * clamp(absDriftDeg / 42, 0.25, 1.45);
          if (this.yawRate * driftDir > 0) {
            yawTorque -= this.yawRate * this.yawInertia * (2.2 + counterRatio * 2.4);
          }
        }

        if (activeThrottleDrive > 0.30 && absDriftDeg <= 62) {
          const angleBalance = (1.0 - clamp((absDriftDeg - 32) / 30, 0, 1)) * 1.05;
          const driftPush = activeThrottleDrive * torqueShape * powerFactor * lsdSlipBoost * this.yawInertia * angleBalance;
          yawTorque += driftDir * driftPush * (1.0 - clamp(counterRatio * 0.58, 0, 0.78));
        }

        if (absDriftDeg > 64 && counterRatio > 0.15) {
          const wallFactor = clamp((absDriftDeg - 64) / 20, 0, 1.2);
          yawTorque -= driftDir * this.yawInertia * (2.4 + wallFactor * 3.8);
        }
      }

      const spinAngleThreshold = 85;
      if (absDriftDeg > spinAngleThreshold && this.speed > 6.5 && this.vLong > -2.5) {
        const ignoredCounter = counterRatio < 0.20;
        if (ignoredCounter || absDriftDeg > 94) {
          this.overAngleTimer += dt;
          const spinDir = sign(this.driftAngleRad);
          yawTorque += spinDir * this.yawInertia * (3.2 + activeThrottleDrive * 2.8);
          if (absDriftDeg > 92 || this.overAngleTimer > 0.35) {
            this.isSpinningOut = true;
            this.spinOutTimer = 0.85;
          }
        } else {
          this.overAngleTimer = Math.max(0, this.overAngleTimer - dt * 2.5);
          yawTorque -= sign(this.driftAngleRad) * this.yawInertia * 4.2;
        }
      } else {
        this.overAngleTimer = Math.max(0, this.overAngleTimer - dt * 3.2);
        if (this.spinOutTimer > 0) {
          this.spinOutTimer = Math.max(0, this.spinOutTimer - dt);
          if (this.spinOutTimer <= 0 && absDriftDeg < 55) this.isSpinningOut = false;
        } else {
          this.isSpinningOut = false;
        }
      }

      const yawAccel = yawTorque / this.yawInertia;
      const maxYawRate = this.isSpinningOut ? 4.2 : 2.65;
      this.yawRate = clamp(this.yawRate + yawAccel * dt, -maxYawRate, maxYawRate);

      // 8. Całkowanie ruchu
      const brakeDir = Math.abs(this.vLong) > 0.2 ? sign(this.vLong) : 0;
      const effectiveDrive = driveForce * lerp(1.0, 0.88, clamp(absDriftDeg / 75, 0, 1));

      const fLongTotal =
        effectiveDrive -
        brakeForce * brakeDir -
        handbrakeDrag -
        aeroDrag -
        rollingResist -
        Math.sin(this.steerAngle) * Math.abs(fLatFront) * 0.08;

      const counterLatSupport = (this.isDrifting && counterRatio > 0.15) ? (1.0 + counterRatio * 0.14) : 1.0;
      const fLatTotal = (fLatFront * Math.cos(this.steerAngle) + fLatRear) * counterLatSupport;

      const aLong = (fLongTotal / this.mass) - (this.yawRate * this.vLat);
      const aLat = (fLatTotal / this.mass) + (this.yawRate * this.vLong);

      let nextVLong = this.vLong + aLong * dt;
      let nextVLat = this.vLat + aLat * dt;

      if (this.speed < 3.5 && this.handbrakeSmooth < 0.2) {
        nextVLat *= Math.max(0, 1 - dt * 5.0);
      }

      if (activeThrottleDrive < 0.05 && this.brakeSmooth > 0.2 && Math.abs(nextVLong) < 0.45) {
        nextVLong = 0;
      }
      if (Math.hypot(nextVLong, nextVLat) < 0.12 && activeThrottleDrive < 0.05 && this.brakeSmooth < 0.05) {
        nextVLong = 0;
        nextVLat = 0;
        this.yawRate *= 0.80;
      }

      const maxSpeedMs = (200 + this.stats.power * 0.19) / 3.6;
      nextVLong = clamp(nextVLong, -18, maxSpeedMs);

      this.yaw += this.yawRate * dt;
      const nSin = Math.sin(this.yaw);
      const nCos = Math.cos(this.yaw);
      const nRx = -nCos;
      const nRz = nSin;

      this.vx = nextVLong * nSin + nextVLat * nRx;
      this.vz = nextVLong * nCos + nextVLat * nRz;

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      // 9. Poślizg opon i stan driftu
      const lateralSlipScore = clamp((Math.abs(slipRear) - 0.12) / 0.50, 0, 1);
      const wheelspinScore = (activeThrottleDrive > 0.60 && this.speedKmh < 80 && this.gear === 1) ? 0.68 : 0;
      const handbrakeScore = (this.handbrakeSmooth > 0.35 && this.speed > 3.0) ? 0.95 : 0;
      const kickSlipScore = this.clutchKickTimer > 0 ? (0.95 * this.clutchKickStrength) : 0;

      const rawSlip = this.speed > 2.0
        ? Math.max(lateralSlipScore, wheelspinScore, handbrakeScore, kickSlipScore)
        : (activeThrottleDrive > 0.7 && this.brakeSmooth > 0.5 ? 0.85 : 0);

      this.rearSlipIntensity = lerp(this.rearSlipIntensity, clamp(rawSlip, 0, 1), Math.min(1, dt * 11));

      this.isDrifting =
        !this.isSpinningOut &&
        this.speedKmh > 16 &&
        this.vLong > 2.0 &&
        absDriftDeg >= 12 &&
        absDriftDeg <= 84;

      // 10. Obrót kół i Body Roll
      const frontAngVel = nextVLong / this.wheelRadius;
      const rearSpinBoost = this.handbrakeSmooth > 0.5
        ? 0
        : frontAngVel + activeThrottleDrive * this.rearSlipIntensity * 26 + (this.clutchKickTimer > 0 ? 34 : 0);

      this.wheelSpinFront += frontAngVel * dt;
      this.wheelSpinRear += rearSpinBoost * dt;

      const targetPitch = clamp(-approxLongAccel * 0.0076, -0.068, 0.075);
      this.latG = clamp((fLatTotal / this.mass) / 9.81, -1.8, 1.8);
      const targetRoll = clamp(-this.latG * 0.056, -0.105, 0.105);
      const targetHeave = clamp(-Math.abs(this.latG) * 0.015 - Math.abs(approxLongAccel) * 0.0018, -0.032, 0.01);

      this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, dt * 7.5));
      this.bodyRoll = lerp(this.bodyRoll, targetRoll, Math.min(1, dt * 8.2));
      this.bodyHeave = lerp(this.bodyHeave, targetHeave, Math.min(1, dt * 9.0));
    }

    _resolveCollisions(colliders) {
      const carRadius = Math.max(this.halfWidth, this.halfLength * 0.60);

      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];

        if (c.type === 'bounds') {
          let hit = false;
          if (this.x < c.minX + carRadius) {
            this.x = c.minX + carRadius;
            if (this.vx < 0) this.vx = -this.vx * 0.35;
            hit = true;
          } else if (this.x > c.maxX - carRadius) {
            this.x = c.maxX - carRadius;
            if (this.vx > 0) this.vx = -this.vx * 0.35;
            hit = true;
          }
          if (this.z < c.minZ + carRadius) {
            this.z = c.minZ + carRadius;
            if (this.vz < 0) this.vz = -this.vz * 0.35;
            hit = true;
          } else if (this.z > c.maxZ - carRadius) {
            this.z = c.maxZ - carRadius;
            if (this.vz > 0) this.vz = -this.vz * 0.35;
            hit = true;
          }
          if (hit) this._onHardImpact(0.70);
        } else if (c.type === 'aabb') {
          const closestX = clamp(this.x, c.minX, c.maxX);
          const closestZ = clamp(this.z, c.minZ, c.maxZ);
          const dx = this.x - closestX;
          const dz = this.z - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < carRadius * carRadius) {
            let nx, nz, pen;
            if (distSq > 0.00001) {
              const dist = Math.sqrt(distSq);
              nx = dx / dist;
              nz = dz / dist;
              pen = carRadius - dist;
            } else {
              const dLeft = Math.abs(this.x - c.minX);
              const dRight = Math.abs(c.maxX - this.x);
              const dTop = Math.abs(this.z - c.minZ);
              const dBot = Math.abs(c.maxZ - this.z);
              const m = Math.min(dLeft, dRight, dTop, dBot);
              if (m === dLeft) { nx = -1; nz = 0; pen = dLeft + carRadius; }
              else if (m === dRight) { nx = 1; nz = 0; pen = dRight + carRadius; }
              else if (m === dTop) { nx = 0; nz = -1; pen = dTop + carRadius; }
              else { nx = 0; nz = 1; pen = dBot + carRadius; }
            }

            this.x += nx * pen;
            this.z += nz * pen;

            const vn = this.vx * nx + this.vz * nz;
            if (vn < 0) {
              const rest = c.restitution !== undefined ? c.restitution : 0.30;
              this.vx -= (1 + rest) * vn * nx;
              this.vz -= (1 + rest) * vn * nz;
              this.vx *= 0.88;
              this.vz *= 0.88;
              if (Math.abs(vn) > 3.5) {
                this._onHardImpact(clamp(Math.abs(vn) / 14, 0.25, 1.0));
              }
            }
          }
        } else if (c.type === 'circle') {
          const dx = this.x - c.x;
          const dz = this.z - c.z;
          const minDist = carRadius + c.radius;
          const distSq = dx * dx + dz * dz;

          if (distSq < minDist * minDist && distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;

            if (c.soft) {
              if (typeof c.onHit === 'function') c.onHit(this.vx, this.vz, nx, nz);
              continue;
            }

            const pen = minDist - dist;
            this.x += nx * pen;
            this.z += nz * pen;

            const vn = this.vx * nx + this.vz * nz;
            if (vn < 0) {
              const rest = c.restitution !== undefined ? c.restitution : 0.34;
              this.vx -= (1 + rest) * vn * nx;
              this.vz -= (1 + rest) * vn * nz;
              this.vx *= 0.86;
              this.vz *= 0.86;
              if (Math.abs(vn) > 3.0) {
                this._onHardImpact(clamp(Math.abs(vn) / 14, 0.25, 1.0));
              }
            }
          }
        }
      }
    }

    _onHardImpact(strength) {
      this.lastCollided = true;
      this.impactImpulse = Math.max(this.impactImpulse, strength);
      this.yawRate *= 0.55;
    }

    syncMesh(carMesh) {
      if (!carMesh) return;

      carMesh.position.set(this.x, this.y, this.z);
      carMesh.rotation.set(0, this.yaw, 0);

      const ud = carMesh.userData;
      if (!ud) return;

      if (ud.chassis) {
        ud.chassis.rotation.x = this.bodyPitch;
        ud.chassis.rotation.z = this.bodyRoll;
        ud.chassis.position.y = this.bodyHeave;
      }

      if (ud.wheels) {
        const innerBoost = 1.09;
        const leftSteer = this.steerAngle > 0 ? this.steerAngle * innerBoost : this.steerAngle;
        const rightSteer = this.steerAngle < 0 ? this.steerAngle * innerBoost : this.steerAngle;

        ud.wheels.fl.steerPivot.rotation.y = leftSteer;
        ud.wheels.fr.steerPivot.rotation.y = rightSteer;

        ud.wheels.fl.spinMesh.rotation.x = this.wheelSpinFront;
        ud.wheels.fr.spinMesh.rotation.x = this.wheelSpinFront;
        ud.wheels.rl.spinMesh.rotation.x = this.wheelSpinRear;
        ud.wheels.rr.spinMesh.rotation.x = this.wheelSpinRear;
      }

      if (ud.steeringWheel) {
        ud.steeringWheel.rotation.z = -this.steerAngle * 3.0;
      }
    }

    getRearWheelWorldPositions(carMesh) {
      const dims = carMesh.userData.dimensions;
      const halfTrack = dims.track * 0.5;
      const rzLocal = dims.rearWheelZ;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      const toWorld = function (lx, lz) {
        return new THREE.Vector3(
          this.x + lx * cosY + lz * sinY,
          0.03,
          this.z - lx * sinY + lz * cosY
        );
      }.bind(this);

      return {
        left: toWorld(halfTrack, rzLocal),
        right: toWorld(-halfTrack, rzLocal)
      };
    }

    getTelemetry() {
      return {
        x: this.x,
        z: this.z,
        yaw: this.yaw,
        vx: this.vx,
        vz: this.vz,
        vLong: this.vLong,
        vLat: this.vLat,
        speed: this.speed,
        speedKmh: this.speedKmh,
        rpm: this.rpm,
        redline: this.redline,
        gear: this.gear,
        transmissionMode: this.transmissionMode,
        boost: this.boost,
        steerAngle: this.steerAngle,
        driftAngleRad: this.driftAngleRad,
        driftAngleDeg: this.driftAngleDeg,
        rearSlip: this.rearSlipIntensity,
        throttle: this.throttleSmooth,
        brake: this.brakeSmooth,
        handbrake: this.handbrakeSmooth,
        clutch: this.clutchSmooth,
        clutchKickEvent: this.clutchKickEvent,
        isDrifting: this.isDrifting,
        isSpinningOut: this.isSpinningOut,
        isRedline: this.isRedline,
        latG: this.latG,
        bodyPitch: this.bodyPitch,
        bodyRoll: this.bodyRoll,
        backfireEvent: this.backfireEvent,
        backfireIntensity: this.backfireIntensity,
        impactImpulse: this.impactImpulse,
        lastCollided: this.lastCollided
      };
    }
  }

  DG.CarPhysics = CarPhysics;
})(window.DriftGame);