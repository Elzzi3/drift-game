window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function createSmokeTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(
      size * 0.5, size * 0.5, size * 0.06,
      size * 0.5, size * 0.5, size * 0.5
    );
    grad.addColorStop(0.0, 'rgba(246, 248, 250, 0.90)');
    grad.addColorStop(0.38, 'rgba(232, 236, 240, 0.55)');
    grad.addColorStop(0.72, 'rgba(206, 210, 216, 0.16)');
    grad.addColorStop(1.0, 'rgba(195, 200, 208, 0.0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }

  class EffectsManager {
    constructor(scene, carMesh, mapInfo) {
      this.scene = scene;
      this.carMesh = carMesh;
      this.isGoldenHour = !!(mapInfo && mapInfo.goldenHour);

      this.smokeTexture = createSmokeTexture();
      this.smokePool = [];
      this.smokeCursor = 0;
      this.smokeEmitAccum = 0;
      const maxSmoke = 135;
      const smokeTint = this.isGoldenHour ? 0xf7e7d5 : 0xedf1f5;

      for (let i = 0; i < maxSmoke; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this.smokeTexture,
          color: smokeTint,
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const sprite = new THREE.Sprite(mat);
        sprite.visible = false;
        this.scene.add(sprite);

        this.smokePool.push({
          sprite: sprite,
          active: false,
          age: 0,
          maxAge: 1.0,
          vx: 0,
          vy: 0,
          vz: 0,
          startScale: 0.45,
          endScale: 2.6,
          baseOpacity: 0.52
        });
      }

      this.skidGroup = new THREE.Group();
      this.scene.add(this.skidGroup);

      this.skidPool = [];
      this.skidCursor = 0;
      const maxSkids = 380;
      const skidGeo = new THREE.PlaneGeometry(0.28, 1.0);
      skidGeo.rotateX(-Math.PI / 2);

      for (let i = 0; i < maxSkids; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x0c0d10,
          transparent: true,
          opacity: 0.54,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(skidGeo, mat);
        mesh.visible = false;
        mesh.renderOrder = 1;
        this.skidGroup.add(mesh);
        this.skidPool.push(mesh);
      }

      this.prevLeftPos = null;
      this.prevRightPos = null;

      this.brakeGlowLight = null;
      this.backfireFlames = [];
      this.backfireLight = null;
      this.backfireTimer = 0;
      this.backfireDuration = 0.11;

      this._setupCarLightingAndBackfire();
    }

    _setupCarLightingAndBackfire() {
      if (!this.carMesh || !this.carMesh.userData) return;
      const ud = this.carMesh.userData;
      const attachTarget = ud.exteriorGroup || ud.chassis || this.carMesh;
      const dims = ud.dimensions;

      this.brakeGlowLight = new THREE.PointLight(0xff1c24, 0.0, 5.8, 1.8);
      this.brakeGlowLight.position.set(0, 0.62, -dims.length * 0.5 - 0.35);
      attachTarget.add(this.brakeGlowLight);

      if (ud.headlightMaterial) {
        ud.headlightMaterial.emissiveIntensity = this.isGoldenHour ? 1.9 : 1.2;
      }

      const tips = ud.exhaustTips && ud.exhaustTips.length > 0
        ? ud.exhaustTips
        : [new THREE.Vector3(-0.45, 0.22, -dims.length * 0.5 - 0.12)];

      const outerGeo = new THREE.ConeGeometry(0.068, 0.52, 8, 1, true);
      outerGeo.rotateX(-Math.PI / 2);
      outerGeo.translate(0, 0, -0.24);

      const innerGeo = new THREE.ConeGeometry(0.036, 0.30, 8, 1, true);
      innerGeo.rotateX(-Math.PI / 2);
      innerGeo.translate(0, 0, -0.14);

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff7718,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0x4db8ff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      const self = this;
      tips.forEach(function (tipPos) {
        const grp = new THREE.Group();
        grp.position.copy(tipPos);
        grp.add(new THREE.Mesh(outerGeo, outerMat));
        grp.add(new THREE.Mesh(innerGeo, innerMat));
        grp.visible = false;
        attachTarget.add(grp);
        self.backfireFlames.push(grp);
      });

      this.backfireLight = new THREE.PointLight(0xff7b24, 0, 5.2, 1.8);
      this.backfireLight.position.set(0, 0.26, -dims.length * 0.5 - 0.45);
      attachTarget.add(this.backfireLight);
    }

    resetTracks() {
      this.prevLeftPos = null;
      this.prevRightPos = null;
    }

    _spawnSmokePuff(pos, carVx, carVz, intensity) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;

      p.active = true;
      p.age = 0;
      p.maxAge = 0.78 + Math.random() * 0.60;
      p.startScale = 0.42 + intensity * 0.34;
      p.endScale = 2.2 + intensity * 2.0 + Math.random() * 0.6;
      p.baseOpacity = clamp(0.28 + intensity * 0.42, 0.22, 0.70);

      p.vx = carVx * 0.15 + (Math.random() - 0.5) * 1.8;
      p.vy = 0.70 + intensity * 1.0 + Math.random() * 0.5;
      p.vz = carVz * 0.15 + (Math.random() - 0.5) * 1.8;

      p.sprite.position.set(
        pos.x + (Math.random() - 0.5) * 0.22,
        0.16 + Math.random() * 0.12,
        pos.z + (Math.random() - 0.5) * 0.22
      );
      p.sprite.scale.set(p.startScale, p.startScale, 1);
      p.sprite.material.opacity = p.baseOpacity;
      p.sprite.material.rotation = Math.random() * Math.PI * 2;
      p.sprite.visible = true;
    }

    _placeSkidSegment(prevPos, currPos, intensity) {
      const dx = currPos.x - prevPos.x;
      const dz = currPos.z - prevPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.24) return false;
      if (dist > 4.5) return true;

      const mesh = this.skidPool[this.skidCursor];
      this.skidCursor = (this.skidCursor + 1) % this.skidPool.length;

      mesh.position.set(
        (prevPos.x + currPos.x) * 0.5,
        0.022,
        (prevPos.z + currPos.z) * 0.5
      );
      mesh.rotation.set(0, Math.atan2(dx, dz), 0);
      mesh.scale.set(0.85 + intensity * 0.35, 1, dist + 0.08);
      mesh.material.opacity = clamp(0.18 + intensity * 0.54, 0.18, 0.72);
      mesh.visible = true;
      return true;
    }

    update(dt, physics, telemetry) {
      const safeDt = Math.min(dt, 0.05);
      const wheelPos = physics.getRearWheelWorldPositions(this.carMesh);
      const slip = telemetry.rearSlip;

      if (slip > 0.18 && (telemetry.speed > 1.8 || (telemetry.throttle > 0.65 && telemetry.brake > 0.45))) {
        const emitRate = 18 + slip * 46;
        this.smokeEmitAccum += safeDt * emitRate;
        while (this.smokeEmitAccum >= 1) {
          this.smokeEmitAccum -= 1;
          this._spawnSmokePuff(wheelPos.left, telemetry.vx, telemetry.vz, slip);
          this._spawnSmokePuff(wheelPos.right, telemetry.vx, telemetry.vz, slip);
        }

        if (!this.prevLeftPos) {
          this.prevLeftPos = wheelPos.left.clone();
          this.prevRightPos = wheelPos.right.clone();
        } else {
          if (this._placeSkidSegment(this.prevLeftPos, wheelPos.left, slip)) {
            this.prevLeftPos.copy(wheelPos.left);
          }
          if (this._placeSkidSegment(this.prevRightPos, wheelPos.right, slip)) {
            this.prevRightPos.copy(wheelPos.right);
          }
        }
      } else {
        this.prevLeftPos = null;
        this.prevRightPos = null;
      }

      for (let i = 0; i < this.smokePool.length; i++) {
        const p = this.smokePool[i];
        if (!p.active) continue;

        p.age += safeDt;
        const t = p.age / p.maxAge;
        if (t >= 1) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }

        p.sprite.position.x += p.vx * safeDt;
        p.sprite.position.y += p.vy * safeDt;
        p.sprite.position.z += p.vz * safeDt;

        p.vx *= Math.max(0, 1 - safeDt * 2.2);
        p.vz *= Math.max(0, 1 - safeDt * 2.2);
        p.vy *= Math.max(0, 1 - safeDt * 0.8);

        const scale = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.72);
        p.sprite.scale.set(scale, scale, 1);

        const fade = t < 0.14 ? (t / 0.14) : (1 - (t - 0.14) / 0.86);
        p.sprite.material.opacity = p.baseOpacity * fade * fade;
      }

      const ud = this.carMesh.userData;
      const isBraking = telemetry.brake > 0.15 || telemetry.handbrake > 0.25;

      if (ud && ud.brakeMaterials) {
        const targetIntensity = isBraking ? 3.0 : (this.isGoldenHour ? 0.75 : 0.42);
        for (let i = 0; i < ud.brakeMaterials.length; i++) {
          ud.brakeMaterials[i].emissiveIntensity = targetIntensity;
        }
      }

      if (this.brakeGlowLight) {
        this.brakeGlowLight.intensity = isBraking ? 1.85 : (this.isGoldenHour ? 0.22 : 0.0);
      }

      if (telemetry.backfireEvent) {
        this.backfireDuration = 0.08 + Math.random() * 0.06;
        this.backfireTimer = this.backfireDuration;
      }

      if (this.backfireTimer > 0) {
        this.backfireTimer = Math.max(0, this.backfireTimer - safeDt);
        const fNorm = this.backfireTimer / this.backfireDuration;
        for (let i = 0; i < this.backfireFlames.length; i++) {
          const fl = this.backfireFlames[i];
          fl.visible = true;
          const jitter = 0.82 + Math.random() * 0.48;
          fl.scale.set(0.85 + fNorm * 0.35, 0.85 + fNorm * 0.35, (0.55 + fNorm * 0.95) * jitter);
          fl.rotation.z = Math.random() * Math.PI * 2;
        }
        if (this.backfireLight) {
          this.backfireLight.intensity = 3.2 * fNorm;
        }
      } else {
        for (let i = 0; i < this.backfireFlames.length; i++) {
          this.backfireFlames[i].visible = false;
        }
        if (this.backfireLight) {
          this.backfireLight.intensity = 0;
        }
      }
    }

    dispose() {
      for (let i = 0; i < this.smokePool.length; i++) {
        this.scene.remove(this.smokePool[i].sprite);
        this.smokePool[i].sprite.material.dispose();
      }
      this.smokeTexture.dispose();

      this.scene.remove(this.skidGroup);
      for (let i = 0; i < this.skidPool.length; i++) {
        this.skidPool[i].material.dispose();
      }
      if (this.skidPool.length > 0) {
        this.skidPool[0].geometry.dispose();
      }
    }
  }

  DG.EffectsManager = EffectsManager;
})(window.DriftGame);