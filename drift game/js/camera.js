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

  class CameraRig {
    constructor(aspect) {
      this.camera = new THREE.PerspectiveCamera(58, aspect || (window.innerWidth / window.innerHeight), 0.05, 1000);
      this.mode = 'TPP'; // 'TPP' | 'FPP'

      this.followHeading = 0;
      this.currentPos = new THREE.Vector3(0, 3.0, -7.0);
      this.currentLookAt = new THREE.Vector3(0, 1.0, 2.0);
      this.currentFov = 58;
      this.tppRoll = 0;

      this.fppLookOffset = 0;
      this.shakeTime = 0;
      this.activeCarMesh = null;

      this._tmpPos = new THREE.Vector3();
      this._tmpLook = new THREE.Vector3();
      this._tmpAnchor = new THREE.Vector3();
    }

    setAspect(aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }

    setMode(mode) {
      this.mode = mode === 'FPP' ? 'FPP' : 'TPP';
      if (this.activeCarMesh && typeof DG.setCarFppMode === 'function') {
        DG.setCarFppMode(this.activeCarMesh, this.mode === 'FPP');
      }
      this._updateHudLabel();
    }

    toggleMode() {
      this.setMode(this.mode === 'TPP' ? 'FPP' : 'TPP');
      return this.mode;
    }

    _updateHudLabel() {
      const el = document.getElementById('hud-cam-mode');
      if (el) {
        el.textContent = this.mode;
      }
    }

    snapToCar(physics, carMesh) {
      this.activeCarMesh = carMesh || null;
      if (this.activeCarMesh && typeof DG.setCarFppMode === 'function') {
        DG.setCarFppMode(this.activeCarMesh, this.mode === 'FPP');
      }

      this.followHeading = physics.yaw;
      const dist = 6.0;
      const height = 2.2;

      this.currentPos.set(
        physics.x - Math.sin(physics.yaw) * dist,
        height,
        physics.z - Math.cos(physics.yaw) * dist
      );
      this.currentLookAt.set(
        physics.x + Math.sin(physics.yaw) * 4.5,
        1.0,
        physics.z + Math.cos(physics.yaw) * 4.5
      );
      this.fppLookOffset = 0;
      this.tppRoll = 0;
      this.currentFov = this.mode === 'FPP' ? 74 : 58;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();

      if (this.mode === 'FPP' && carMesh) {
        this._updateFPP(0.016, physics, carMesh, true);
      } else {
        this.camera.position.copy(this.currentPos);
        this.camera.lookAt(this.currentLookAt);
      }
      this._updateHudLabel();
    }

    update(dt, physics, carMesh) {
      if (!physics || !carMesh) return;
      if (this.activeCarMesh !== carMesh) {
        this.activeCarMesh = carMesh;
        if (typeof DG.setCarFppMode === 'function') {
          DG.setCarFppMode(carMesh, this.mode === 'FPP');
        }
      }

      const safeDt = Math.min(dt, 0.05);
      this.shakeTime += safeDt * 38;

      if (this.mode === 'FPP') {
        this._updateFPP(safeDt, physics, carMesh, false);
      } else {
        this._updateTPP(safeDt, physics, carMesh);
      }
    }

    // =========================================================
    // DYNAMICZNA KAMERA TPP (SPEED FOV + PRZECHYŁ NA ZAKRĘTACH)
    // =========================================================
    _updateTPP(dt, physics) {
      let targetHeading = physics.yaw;

      if (physics.speed > 4.2 && physics.vLong > 0.5) {
        const velHeading = Math.atan2(physics.vx, physics.vz);
        targetHeading = lerpAngle(physics.yaw, velHeading, 0.62);
      }

      const headingLag = physics.isDrifting ? 3.3 : 4.8;
      this.followHeading = lerpAngle(this.followHeading, targetHeading, Math.min(1, dt * headingLag));

      const speedNorm = clamp(physics.speedKmh / 190, 0, 1);
      const driftNorm = clamp(physics.driftAngleDeg / 65, 0, 1);

      const dist = 5.65 + speedNorm * 0.95 + driftNorm * 0.55;
      const height = 2.12 + speedNorm * 0.14 + driftNorm * 0.14;

      const sinH = Math.sin(this.followHeading);
      const cosH = Math.cos(this.followHeading);

      const sideOffset = -clamp(physics.driftAngleRad, -0.9, 0.9) * 1.15;
      const rightX = -cosH;
      const rightZ = sinH;

      this._tmpPos.set(
        physics.x - sinH * dist + rightX * sideOffset,
        height,
        physics.z - cosH * dist + rightZ * sideOffset
      );

      const lookAhead = 3.9 + speedNorm * 2.5;
      this._tmpLook.set(
        physics.x + Math.sin(physics.yaw) * lookAhead * 0.55 + sinH * lookAhead * 0.45,
        0.95,
        physics.z + Math.cos(physics.yaw) * lookAhead * 0.55 + cosH * lookAhead * 0.45
      );

      this.currentPos.lerp(this._tmpPos, Math.min(1, dt * 8.8));
      this.currentLookAt.lerp(this._tmpLook, Math.min(1, dt * 11.5));

      const shakeAmp = physics.impactImpulse * 0.22 + (physics.isRedline ? 0.008 : 0);
      if (shakeAmp > 0.001) {
        this.camera.position.set(
          this.currentPos.x + Math.sin(this.shakeTime * 1.7) * shakeAmp,
          this.currentPos.y + Math.cos(this.shakeTime * 2.1) * shakeAmp * 0.7,
          this.currentPos.z + Math.sin(this.shakeTime * 1.3) * shakeAmp
        );
      } else {
        this.camera.position.copy(this.currentPos);
      }

      this.camera.lookAt(this.currentLookAt);

      // Dynamiczny przechył kamery na zakrętach i w drifcie (filmowy banking)
      const targetBank = clamp(-physics.latG * 0.045 - physics.driftAngleRad * 0.045, -0.09, 0.09);
      this.tppRoll = lerp(this.tppRoll, targetBank, Math.min(1, dt * 5.5));
      this.camera.rotation.z += this.tppRoll;

      // Dynamiczne rozszerzanie pola widzenia przy przyspieszaniu (Speed FOV)
      const accelBoost = physics.throttleSmooth * speedNorm * 4.5;
      const targetFov = 56 + speedNorm * 16 + accelBoost + driftNorm * 2.5;
      this.currentFov = lerp(this.currentFov, targetFov, Math.min(1, dt * 4.8));
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // =========================================================
    // KAMERA PIERWSZOOSOBOWA (FPP / KOKPIT)
    // Oczy: y = 1.15, z = -0.15 | Kierownica: y = 0.92, z = 0.28 | Deska: z = 0.55
    // =========================================================
    _updateFPP(dt, physics, carMesh, immediate) {
      const ud = carMesh.userData;
      const anchorLocal = ud && ud.cockpitAnchor
        ? ud.cockpitAnchor
        : new THREE.Vector3(0.34, 1.15, -0.15);

      carMesh.updateMatrixWorld(true);

      this._tmpAnchor.copy(anchorLocal);
      // Subtelne ruchy głowy od przeciążeń G
      this._tmpAnchor.x += clamp(physics.bodyRoll * 0.28, -0.022, 0.022);
      this._tmpAnchor.z += clamp(-physics.bodyPitch * 0.25, -0.020, 0.020);

      const chassis = (ud && ud.chassis) ? ud.chassis : carMesh;
      chassis.localToWorld(this._tmpAnchor);

      const vib = physics.impactImpulse * 0.04 + (physics.isRedline ? 0.0025 : 0);
      if (vib > 0.0005) {
        this._tmpAnchor.x += Math.sin(this.shakeTime * 2.4) * vib;
        this._tmpAnchor.y += Math.cos(this.shakeTime * 3.1) * vib;
      }

      this.camera.position.copy(this._tmpAnchor);

      // Płynne podążanie wzrokiem kierowcy w stronę wyjścia z zakrętu
      const targetLookOffset = physics.speed > 5.0
        ? clamp(-physics.driftAngleRad * 0.34, -0.38, 0.38)
        : 0;

      this.fppLookOffset = immediate
        ? targetLookOffset
        : lerp(this.fppLookOffset, targetLookOffset, Math.min(1, dt * 6.0));

      // Kąt patrzenia lekko w dół (~9°), dzięki czemu cała kierownica (y=0.92, z=0.28)
      // wraz z zegarami i drogą przez maskę mieści się idealnie w kadrze!
      const lookYaw = physics.yaw + this.fppLookOffset;
      const lookDist = 14.0;
      const lookHeight = this._tmpAnchor.y - 2.15 - physics.bodyPitch * 3.2;

      this._tmpLook.set(
        this._tmpAnchor.x + Math.sin(lookYaw) * lookDist,
        lookHeight,
        this._tmpAnchor.z + Math.cos(lookYaw) * lookDist
      );

      this.camera.lookAt(this._tmpLook);
      this.camera.rotation.z += physics.bodyRoll * 0.35;

      // Dynamiczny Speed FOV również w kokpicie (74° -> 83°)
      const speedNorm = clamp(physics.speedKmh / 190, 0, 1);
      const targetFov = 74 + speedNorm * 7 + physics.throttleSmooth * speedNorm * 2.5;
      this.currentFov = immediate ? targetFov : lerp(this.currentFov, targetFov, Math.min(1, dt * 4.5));
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  DG.CameraRig = CameraRig;
})(window.DriftGame);