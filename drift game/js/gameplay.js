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
  // 1. PRZECIWNIK AI (TOUGE / TANDEM AI BATTLE NA KAŻDEJ MAPIE)
  // =========================================================
  function getAIWaypoints(mapId) {
    if (mapId === 'touge') {
      return [
        [-180, -245], [-25, -250], [145, -245],
        [245, -220], [260, -155], [190, -115],
        [85, -105], [50, -40], [155, -5], [250, 38],
        [260, 118], [195, 175], [115, 125],
        [50, 78], [-25, 120], [-70, 215], [-165, 248],
        [-252, 218], [-260, 145], [-175, 98],
        [-108, 42], [-198, -22], [-255, -100], [-248, -198]
      ];
    }
    if (mapId === 'miami') {
      return [
        [-70, -296], [110, -296], [252, -294], [292, -254],
        [296, -100], [296, 100], [292, 254], [252, 294],
        [100, 296], [-100, 296], [-252, 294], [-292, 254],
        [-296, 100], [-296, -100], [-292, -254], [-252, -294]
      ];
    }
    if (mapId === 'docks') {
      return [
        [0, -238], [10, -145], [135, -158], [252, -145],
        [264, -40], [264, 70], [264, 165], [220, 176],
        [115, 165], [10, 176], [-135, 165], [-135, 35],
        [-135, -125], [-120, -158], [-12, -162]
      ];
    }
    // drift_park (sweepery SE -> ściana Wschód -> sweeper NE -> Północ -> Zachód)
    return [
      [0, -205], [95, -224], [218, -176], [238, -58],
      [235, 58], [214, 192], [110, 232], [-24, 230],
      [-55, 162], [-50, 72], [-56, -24], [-42, -148]
    ];
  }

  function createBotSmokeTexture() {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(245,248,255,0.75)');
    g.addColorStop(0.5, 'rgba(225,230,240,0.32)');
    g.addColorStop(1, 'rgba(220,225,235,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  class AIBattleManager {
    constructor(scene, mapId, timeOfDay) {
      this.scene = scene;
      this.mapId = mapId || 'drift_park';
      this.timeOfDay = timeOfDay || 'day';

      const raw = getAIWaypoints(this.mapId);
      const pts = [];
      for (let i = 0; i < raw.length; i++) {
        pts.push(new THREE.Vector3(raw[i][0], 0, raw[i][1]));
      }
      this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
      this.trackLen = this.curve.getLength();

      this.u = 0.018; // Bot startuje ~20-25 m przed graczem (lead car do gonienia w tandemie!)
      this.speed = 23.0; // m/s (~82 km/h bazowo)
      this.x = 0;
      this.z = 0;
      this.yaw = 0;
      this.driftOffset = 0;
      this.steerAngle = 0;
      this.wheelSpin = 0;

      this.tandemPointsTotal = 0;
      this.inProximity = false;
      this.proximityDist = 999;

      // Wybór auta rywala AI (wyraźne, kontrastowe malowanie + okleina)
      const rivalMap = { drift_park: 's15', miami: 'supra', touge: 'rx7', docks: 'f82' };
      const rivalId = rivalMap[this.mapId] || 's15';
      let spec = DG.CAR_CATALOG[0];
      for (let k = 0; k < DG.CAR_CATALOG.length; k++) {
        if (DG.CAR_CATALOG[k].id === rivalId) {
          spec = DG.CAR_CATALOG[k];
          break;
        }
      }

      const botTuning = {
        paintColor: '#ff5500',
        finish: 'metallic',
        rimStyle: 'te37',
        rimColor: '#ffffff',
        caliperColor: '#ffcc00',
        underglowColor: '#ff2e93',
        spoilerType: 'gt_wing',
        livery: {
          centerStripes: true,
          sideStripes: true,
          doorNumber: '99',
          sponsors: true,
          sunstrip: true,
          primaryColor: '#ffffff',
          accentColor: '#111318'
        }
      };

      this.mesh = DG.buildCarModel(spec, botTuning);
      this.scene.add(this.mesh);
      if (typeof DG.setupCarNightLighting === 'function') {
        DG.setupCarNightLighting(this.mesh, this.timeOfDay, botTuning);
      }

      // Nad autem bota subtelny znacznik strzałki 3D "AI LEAD" widoczny w drifcie
      const markerGeo = new THREE.ConeGeometry(0.32, 0.65, 4);
      markerGeo.rotateX(Math.PI);
      const markerMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
      this.marker = new THREE.Mesh(markerGeo, markerMat);
      this.marker.position.set(0, 2.35, 0);
      this.mesh.add(this.marker);

      // Lekka pula dymu spod tylnych kół bota AI
      this.smokeTex = createBotSmokeTexture();
      this.smokePool = [];
      this.smokeCursor = 0;
      this.smokeAccum = 0;
      for (let s = 0; s < 36; s++) {
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.smokeTex, transparent: true, opacity: 0, depthWrite: false
        }));
        spr.visible = false;
        this.scene.add(spr);
        this.smokePool.push({ sprite: spr, active: false, age: 0, maxAge: 0.7, vx: 0, vy: 0, vz: 0 });
      }

      this._syncFromU(0.016);
      this._showHudBox(true);
    }

    _showHudBox(visible) {
      const box = document.getElementById('hud-tandem-box');
      if (box) box.classList.toggle('hidden', !visible);
    }

    reset() {
      this.u = 0.018;
      this.speed = 23.0;
      this.driftOffset = 0;
      this._syncFromU(0.016);
    }

    _spawnSmoke(wx, wz) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.55 + Math.random() * 0.35;
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = 0.9 + Math.random() * 0.5;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.sprite.position.set(wx, 0.22, wz);
      p.sprite.scale.set(0.6, 0.6, 1);
      p.sprite.material.opacity = 0.52;
      p.sprite.visible = true;
    }

    _syncFromU(dt) {
      const uWrapped = ((this.u % 1) + 1) % 1;
      const p = this.curve.getPointAt(uWrapped);
      const tNow = this.curve.getTangentAt(uWrapped).normalize();
      const tAhead = this.curve.getTangentAt((uWrapped + 0.014) % 1).normalize();

      // Znak zakrętu z iloczynu wektorowego w płaszczyźnie XZ
      const crossY = tNow.x * tAhead.z - tNow.z * tAhead.x;
      const turnStrength = clamp(crossY * 6.5, -1.0, 1.0);

      // Płynny kąt driftu bota w zakrętach (do ~44°) + kontrowanie przednich kół!
      const targetDrift = -turnStrength * 0.76;
      this.driftOffset = lerp(this.driftOffset, targetDrift, Math.min(1, dt * 4.2));

      const pathYaw = Math.atan2(tNow.x, tNow.z);
      this.yaw = lerpAngle(this.yaw, pathYaw + this.driftOffset, Math.min(1, dt * 10.0));
      this.steerAngle = lerp(this.steerAngle, -this.driftOffset * 0.85, Math.min(1, dt * 9.0));

      this.x = p.x;
      this.z = p.z;
      this.wheelSpin += (this.speed / 0.32) * dt;

      this.mesh.position.set(this.x, 0, this.z);
      this.mesh.rotation.set(0, this.yaw, 0);

      const ud = this.mesh.userData;
      if (ud) {
        if (ud.chassis) {
          ud.chassis.rotation.z = clamp(this.driftOffset * 0.08, -0.06, 0.06);
        }
        if (ud.wheels) {
          ud.wheels.fl.steerPivot.rotation.y = this.steerAngle;
          ud.wheels.fr.steerPivot.rotation.y = this.steerAngle;
          ud.wheels.fl.spinMesh.rotation.x = this.wheelSpin;
          ud.wheels.fr.spinMesh.rotation.x = this.wheelSpin;
          ud.wheels.rl.spinMesh.rotation.x = this.wheelSpin * 1.35;
          ud.wheels.rr.spinMesh.rotation.x = this.wheelSpin * 1.35;
        }
      }

      if (this.marker) {
        this.marker.rotation.y += dt * 3.0;
      }

      // Emisja dymu, gdy bot idzie bokiem
      if (Math.abs(this.driftOffset) > 0.16) {
        this.smokeAccum += dt * 22;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        while (this.smokeAccum >= 1) {
          this.smokeAccum -= 1;
          const rx = this.x - sinY * 1.45;
          const rz = this.z - cosY * 1.45;
          this._spawnSmoke(rx + cosY * 0.72, rz - sinY * 0.72);
          this._spawnSmoke(rx - cosY * 0.72, rz + sinY * 0.72);
        }
      }
    }

    update(dt, physics, telemetry, scoring) {
      const safeDt = Math.min(dt, 0.05);

      // Odległość gracza od bota i delikatny rubber-banding (utrzymuje emocjonujący tandem!)
      const dx = this.x - telemetry.x;
      const dz = this.z - telemetry.z;
      const dist = Math.hypot(dx, dz);
      this.proximityDist = dist;

      // Sprawdź, czy bot jest przed czy za graczem
      const fDot = dx * Math.sin(telemetry.yaw) + dz * Math.cos(telemetry.yaw);
      let targetSpeed = this.mapId === 'touge' ? 22.0 : 25.5;

      if (dist > 48 && fDot > 0) {
        targetSpeed = 16.5; // Bot zwalnia, aby gracz mógł dogonić w tandemie
      } else if (dist < 14 && fDot < 0) {
        targetSpeed = 30.5; // Gracz wyprzedził bota -> bot dociska gaz!
      } else if (Math.abs(this.driftOffset) > 0.28) {
        targetSpeed *= 0.86; // Naturalne zwolnienie na głębokim zakręcie
      }

      this.speed = lerp(this.speed, targetSpeed, Math.min(1, safeDt * 2.5));
      this.u = (this.u + (this.speed * safeDt) / Math.max(10, this.trackLen)) % 1.0;

      this._syncFromU(safeDt);

      // Aktualizacja dymu bota
      for (let i = 0; i < this.smokePool.length; i++) {
        const sp = this.smokePool[i];
        if (!sp.active) continue;
        sp.age += safeDt;
        const t = sp.age / sp.maxAge;
        if (t >= 1) {
          sp.active = false;
          sp.sprite.visible = false;
          continue;
        }
        sp.sprite.position.x += sp.vx * safeDt;
        sp.sprite.position.y += sp.vy * safeDt;
        sp.sprite.position.z += sp.vz * safeDt;
        const sc = 0.6 + t * 2.1;
        sp.sprite.scale.set(sc, sc, 1);
        sp.sprite.material.opacity = 0.50 * (1 - t) * (1 - t);
      }

      // Miękkie rozdzielenie przy stłuczce z botem (door rub)
      if (dist < 2.65 && dist > 0.01 && physics) {
        const nx = (telemetry.x - this.x) / dist;
        const nz = (telemetry.z - this.z) / dist;
        const push = (2.65 - dist) * 0.85;
        physics.x += nx * push;
        physics.z += nz * push;
        physics.vx += nx * 2.5;
        physics.vz += nz * 2.5;
      }

      // Punktacja TANDEM PROXIMITY!
      const isTandem = (dist <= 16.5 && telemetry.isDrifting);
      this.inProximity = isTandem;
      let earnedThisFrame = 0;

      if (isTandem) {
        const prox = clamp(1.0 - (dist - 3.6) / 12.9, 0.1, 1.0);
        earnedThisFrame = (150 + prox * 280) * safeDt;
        this.tandemPointsTotal += earnedThisFrame;
        if (scoring) {
          scoring.currentPoints += earnedThisFrame;
        }
      }

      this._updateTandemHud(dist, isTandem);
      return earnedThisFrame;
    }

    _updateTandemHud(dist, isTandem) {
      const distEl = document.getElementById('hud-tandem-dist');
      const fillEl = document.getElementById('hud-tandem-fill');
      const tagEl = document.getElementById('hud-tandem-tag');
      if (distEl) distEl.textContent = Math.round(dist) + ' m';
      const pct = clamp(100 - ((dist - 3) / 22) * 100, 4, 100);
      if (fillEl) {
        fillEl.style.width = pct + '%';
        fillEl.style.background = (isTandem && dist < 7.5) ? '#ffcc00' : (isTandem ? '#00e65c' : '#5b6678');
      }
      if (tagEl) {
        if (isTandem && dist < 7.0) {
          tagEl.textContent = 'DOOR TO DOOR!';
          tagEl.style.color = '#ffcc00';
        } else if (isTandem) {
          tagEl.textContent = 'TANDEM PROXIMITY';
          tagEl.style.color = '#00e65c';
        } else {
          tagEl.textContent = 'GON BOTA AI';
          tagEl.style.color = '#9aa3b2';
        }
      }
    }

    dispose() {
      this._showHudBox(false);
      if (this.mesh) this.scene.remove(this.mesh);
      for (let i = 0; i < this.smokePool.length; i++) {
        this.scene.remove(this.smokePool[i].sprite);
        this.smokePool[i].sprite.material.dispose();
      }
      if (this.smokeTex) this.smokeTex.dispose();
    }
  }

  DG.AIBattleManager = AIBattleManager;

  // =========================================================
  // 2. RUCH ULICZNY (TRAFFIC) W MIAMI + BONUS "NEAR MISS"
  // =========================================================
  class MiamiTrafficManager {
    constructor(scene, timeOfDay) {
      this.scene = scene;
      this.isNightOrSunset = (timeOfDay === 'night' || timeOfDay === 'sunset');
      this.cars = [];
      this.nearMissCount = 0;
      this.blinkTimer = 0;

      // Dwie bezpieczne, bezkolizyjne pętle pasów ruchu w Miami (omijają kwartały i ronda!)
      const outerCW = this._makeLoopCurve([
        [-255, -286], [255, -286], [286, -255], [286, 255],
        [255, 286], [-255, 286], [-286, 255], [-286, -255]
      ]);
      const outerCCW = this._makeLoopCurve([
        [-255, -305], [-305, -255], [-305, 255], [-255, 305],
        [255, 305], [305, 255], [305, -255], [255, -305]
      ]);
      const innerSouthLoop = this._makeLoopCurve([
        [-250, -156], [250, -156], [284, -156], [284, -284],
        [-284, -284], [-284, -156]
      ]);
      const innerNorthLoop = this._makeLoopCurve([
        [-250, 156], [-284, 156], [-284, 284], [284, 284],
        [284, 156], [250, 156]
      ]);

      const routes = [outerCW, outerCCW, innerSouthLoop, innerNorthLoop];
      const colors = [0xf2f4f8, 0x9aa4b2, 0xd92026, 0x1c65b8, 0xffc400, 0x1a8a44, 0x262a33, 0xe86b18];

      // 14 lekkich cywilnych aut ze światłami i migającymi kierunkowskazami
      const counts = [5, 5, 2, 2];
      let cIdx = 0;

      for (let r = 0; r < routes.length; r++) {
        const curve = routes[r];
        const totalLen = curve.getLength();
        const cnt = counts[r];

        for (let i = 0; i < cnt; i++) {
          const isTaxi = (cIdx === 4 || cIdx === 10);
          const col = isTaxi ? 0xffcc00 : colors[cIdx % colors.length];
          const carObj = this._buildCivilianCar(col, isTaxi);
          this.scene.add(carObj.group);

          this.cars.push({
            group: carObj.group,
            leftBlinker: carObj.leftBlinker,
            rightBlinker: carObj.rightBlinker,
            curve: curve,
            totalLen: totalLen,
            u: (i / cnt + r * 0.13) % 1.0,
            speed: 13.0 + (cIdx % 4) * 2.1, // ~47-70 km/h
            x: 0,
            z: 0,
            yaw: 0,
            nearMissCooldown: 0,
            turnDir: 0
          });
          cIdx++;
        }
      }
    }

    _makeLoopCurve(coords) {
      const pts = [];
      for (let i = 0; i < coords.length; i++) {
        pts.push(new THREE.Vector3(coords[i][0], 0, coords[i][1]));
      }
      return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.25);
    }

    _buildCivilianCar(colorHex, isTaxi) {
      const grp = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x101824, roughness: 0.12, metalness: 0.6 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.88 });
      const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8df });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1118 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 4.30), bodyMat);
      body.position.y = 0.48;
      body.castShadow = true;
      grp.add(body);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 2.05), glassMat);
      cabin.position.set(0, 0.96, -0.15);
      grp.add(cabin);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 1.45), bodyMat);
      roof.position.set(0, 1.20, -0.18);
      grp.add(roof);

      if (isTaxi) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.16), new THREE.MeshBasicMaterial({ color: 0xffe666 }));
        sign.position.set(0, 1.29, -0.10);
        grp.add(sign);
      }

      // 4 koła
      const wGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.22, 12);
      wGeo.rotateZ(Math.PI / 2);
      [
        [0.82, 1.32], [-0.82, 1.32],
        [0.82, -1.32], [-0.82, -1.32]
      ].forEach(function (wp) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(wp[0], 0.30, wp[1]);
        grp.add(w);
      });

      // Światła przednie i tylne
      [-0.56, 0.56].forEach(function (sx) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), headMat);
        hl.position.set(sx, 0.56, 2.16);
        grp.add(hl);

        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.05), tailMat);
        tl.position.set(sx, 0.58, -2.16);
        grp.add(tl);
      });

      // Kierunkowskazy (lewy i prawy — przód i tył)
      const leftMat = new THREE.MeshBasicMaterial({ color: 0xff9900 });
      const rightMat = new THREE.MeshBasicMaterial({ color: 0xff9900 });

      const leftBlinker = new THREE.Group();
      const flB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), leftMat);
      flB.position.set(0.80, 0.56, 2.14);
      const rlB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), leftMat);
      rlB.position.set(0.80, 0.58, -2.14);
      leftBlinker.add(flB);
      leftBlinker.add(rlB);
      leftBlinker.visible = false;
      grp.add(leftBlinker);

      const rightBlinker = new THREE.Group();
      const frB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), rightMat);
      frB.position.set(-0.80, 0.56, 2.14);
      const rrB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), rightMat);
      rrB.position.set(-0.80, 0.58, -2.14);
      rightBlinker.add(frB);
      rightBlinker.add(rrB);
      rightBlinker.visible = false;
      grp.add(rightBlinker);

      // Dodatkowa delikatna poświata reflektorów w nocy
      if (this.isNightOrSunset) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.6, 8.5, 10, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xfff5d6, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          })
        );
        cone.rotation.x = -Math.PI / 2 + 0.06;
        cone.position.set(0, 0.48, 6.2);
        grp.add(cone);
      }

      return { group: grp, leftBlinker: leftBlinker, rightBlinker: rightBlinker };
    }

    update(dt, physics, telemetry, scoring) {
      const safeDt = Math.min(dt, 0.05);
      this.blinkTimer += safeDt;
      const blinkOn = (Math.floor(this.blinkTimer * 3.2) % 2 === 0);
      let nearMissTriggered = false;

      for (let i = 0; i < this.cars.length; i++) {
        const c = this.cars[i];
        c.nearMissCooldown = Math.max(0, c.nearMissCooldown - safeDt);
        c.u = (c.u + (c.speed * safeDt) / c.totalLen) % 1.0;

        const p = c.curve.getPointAt(c.u);
        const tNow = c.curve.getTangentAt(c.u).normalize();
        const tAhead = c.curve.getTangentAt((c.u + 0.025) % 1.0).normalize();

        c.x = p.x;
        c.z = p.z;
        c.yaw = Math.atan2(tNow.x, tNow.z);
        c.group.position.set(c.x, 0, c.z);
        c.group.rotation.y = c.yaw;

        // Automatyczne włączanie kierunkowskazu przed skrętem!
        const cross = tNow.x * tAhead.z - tNow.z * tAhead.x;
        c.leftBlinker.visible = (cross < -0.14) && blinkOn;
        c.rightBlinker.visible = (cross > 0.14) && blinkOn;

        // Sprawdzenie kolizji lub NEAR MISS z autem gracza
        const dx = telemetry.x - c.x;
        const dz = telemetry.z - c.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 2.45 && dist > 0.01 && physics) {
          // Zderzenie z cywilnym autem!
          const nx = dx / dist;
          const nz = dz / dist;
          const pen = 2.45 - dist;
          physics.x += nx * pen;
          physics.z += nz * pen;
          physics.vx = physics.vx * 0.45 + nx * 6.0;
          physics.vz = physics.vz * 0.45 + nz * 6.0;
          physics.lastCollided = true;
          physics.impactImpulse = Math.max(physics.impactImpulse, 0.65);
          c.nearMissCooldown = 3.0;
        } else if (dist >= 2.55 && dist <= 6.2 && c.nearMissCooldown <= 0 && telemetry.speedKmh > 38) {
          // Bliskie ominięcie (szczególnie premiowane w drifcie!)
          c.nearMissCooldown = 4.0;
          this.nearMissCount += 1;
          nearMissTriggered = true;
          if (scoring) {
            const bonus = telemetry.isDrifting ? 650 : 500;
            scoring.currentPoints += bonus;
            scoring._showAlert(telemetry.isDrifting ? 'DRIFT NEAR MISS! +650' : 'NEAR MISS! +500', '#00e5ff', 1.45);
          }
          if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
        }
      }

      return nearMissTriggered;
    }

    dispose() {
      for (let i = 0; i < this.cars.length; i++) {
        this.scene.remove(this.cars[i].group);
      }
      this.cars = [];
    }
  }

  DG.MiamiTrafficManager = MiamiTrafficManager;

  // =========================================================
  // 3. WYZWANIA (DRIFT TRIALS — 3 NA KAŻDĄ MAPĘ + MEDALE I $)
  // =========================================================
  const TRIALS_STORAGE_KEY = 'apex_drift_trials_v8';

  DG.TRIAL_CATALOG = {
    drift_park: [
      {
        id: 'dp_score_90',
        title: 'SCORE ATTACK (90s)',
        desc: 'Zdobądź 40 000 pkt w 90 sekund na Placu Treningowym.',
        type: 'score',
        duration: 90,
        bronze: 15000, silver: 28000, gold: 40000,
        unit: 'pkt'
      },
      {
        id: 'dp_smash_75',
        title: 'GYMKHANA SMASH (75s)',
        desc: 'Zbij 10 beczek/pachołków w trakcie 75 sekund.',
        type: 'smash',
        duration: 75,
        bronze: 4, silver: 7, gold: 10,
        unit: 'szt.'
      },
      {
        id: 'dp_streak_60',
        title: 'NIEPRZERWANY BOK (60s)',
        desc: 'Utrzymaj jeden ciągły drift przez 15 sekund.',
        type: 'streak',
        duration: 60,
        bronze: 7, silver: 11, gold: 15,
        unit: 's'
      }
    ],
    miami: [
      {
        id: 'miami_score_90',
        title: 'OCEAN DRIVE SHOW (90s)',
        desc: 'Zdobądź 45 000 pkt w 90 sekund na alejach Miami.',
        type: 'score',
        duration: 90,
        bronze: 16000, silver: 30000, gold: 45000,
        unit: 'pkt'
      },
      {
        id: 'miami_nearmiss_75',
        title: 'NEAR MISS RUSH (75s)',
        desc: 'Wykonaj 10 bliskich minięć (Near Miss) w ruchu ulicznym.',
        type: 'nearmiss',
        duration: 75,
        bronze: 3, silver: 6, gold: 10,
        forceTraffic: true,
        unit: 'x'
      },
      {
        id: 'miami_streak_60',
        title: 'BOULEVARD SLIDE (60s)',
        desc: 'Utrzymaj jeden ciągły drift przez 15 sekund.',
        type: 'streak',
        duration: 60,
        bronze: 7, silver: 11, gold: 15,
        unit: 's'
      }
    ],
    touge: [
      {
        id: 'touge_score_90',
        title: 'KRÓL PRZEŁĘCZY (90s)',
        desc: 'Zdobądź 40 000 pkt w 90 sekund na górskim Touge.',
        type: 'score',
        duration: 90,
        bronze: 14000, silver: 26000, gold: 40000,
        unit: 'pkt'
      },
      {
        id: 'touge_tandem_75',
        title: 'TANDEM BATTLE AI (75s)',
        desc: 'Zdobądź 8 000 pkt z jazdy "drzwi w drzwi" za botem AI.',
        type: 'tandem',
        duration: 75,
        bronze: 2500, silver: 5000, gold: 8000,
        forceAI: true,
        unit: 'pkt'
      },
      {
        id: 'touge_clips_90',
        title: 'ŁOWCA APEXÓW (90s)',
        desc: 'Zaliczone strefy Clipping Zones na zakrętach: 8 szt.',
        type: 'clips',
        duration: 90,
        bronze: 3, silver: 5, gold: 8,
        unit: 'stref'
      }
    ],
    docks: [
      {
        id: 'docks_score_90',
        title: 'DOCKYARD PRO (90s)',
        desc: 'Zdobądź 42 000 pkt w 90 sekund w Porcie Kontenerowym.',
        type: 'score',
        duration: 90,
        bronze: 15000, silver: 28000, gold: 42000,
        unit: 'pkt'
      },
      {
        id: 'docks_smash_75',
        title: 'DEMOLKA BECZEK (75s)',
        desc: 'Zbij 10 beczek/celów rozstawionych między kontenerami.',
        type: 'smash',
        duration: 75,
        bronze: 4, silver: 7, gold: 10,
        unit: 'szt.'
      },
      {
        id: 'docks_streak_60',
        title: 'PRZELOT PRZEZ HALE (60s)',
        desc: 'Utrzymaj jeden ciągły drift przez 15 sekund.',
        type: 'streak',
        duration: 60,
        bronze: 7, silver: 11, gold: 15,
        unit: 's'
      }
    ]
  };

  const MEDAL_REWARDS = { none: 0, bronze: 1500, silver: 3000, gold: 6000 };
  const MEDAL_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };

  let savedMedals = {};
  try {
    const raw = localStorage.getItem(TRIALS_STORAGE_KEY);
    if (raw) savedMedals = JSON.parse(raw) || {};
  } catch (e) {
    savedMedals = {};
  }

  function saveMedals() {
    try {
      localStorage.setItem(TRIALS_STORAGE_KEY, JSON.stringify(savedMedals));
    } catch (e) {
      // Ignoruj limit localStorage
    }
  }

  DG.getTrialMedal = function (trialId) {
    return savedMedals[trialId] || 'none';
  };

  DG.findTrialSpec = function (mapId, trialId) {
    const list = DG.TRIAL_CATALOG[mapId] || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === trialId) return list[i];
    }
    return null;
  };

  class TrialsManager {
    constructor(scene, mapObj, trialSpec) {
      this.scene = scene;
      this.mapObj = mapObj;
      this.spec = trialSpec;

      this.timeLeft = trialSpec.duration;
      this.finished = false;
      this.progressValue = 0;
      this.currentStreak = 0;
      this.streakGrace = 0;
      this.smashedCount = 0;
      this.clipsHit = 0;
      this.prevClipGoldStates = {};

      // Dla wyzwań typu "smash" rozstawiamy 14 lekkich czerwono-żółtych beczek-celów!
      this.targetProps = [];
      if (trialSpec.type === 'smash') {
        this._spawnSmashTargets();
      }

      this._showHud(true);
      this._syncHud();
    }

    _spawnSmashTargets() {
      const spots = this.mapObj.id === 'docks'
        ? [
          [0, -195], [-10, -105], [12, -45], [0, 85], [10, 145],
          [-75, 165], [-135, 95], [-135, -35], [-75, -145],
          [75, -145], [185, -145], [250, -90], [250, 20], [185, 165]
        ]
        : [
          [0, -155], [42, -175], [115, -195], [195, -145], [220, -45],
          [215, 65], [175, 165], [75, 210], [-35, 200], [-60, 115],
          [-55, 20], [-55, -85], [45, 35], [-105, -110]
        ];

      const barrelGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.25, 12);
      const bandGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.28, 12);
      const redMat = new THREE.MeshStandardMaterial({ color: 0xff1e27, roughness: 0.42, metalness: 0.35 });
      const yelMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });

      const self = this;
      spots.forEach(function (pos) {
        const grp = new THREE.Group();
        const b = new THREE.Mesh(barrelGeo, redMat);
        b.position.y = 0.625;
        b.castShadow = true;
        grp.add(b);
        const stripe = new THREE.Mesh(bandGeo, yelMat);
        stripe.position.y = 0.65;
        grp.add(stripe);
        grp.position.set(pos[0], 0, pos[1]);
        self.scene.add(grp);

        const target = { mesh: grp, x: pos[0], z: pos[1], hit: false, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0 };
        self.targetProps.push(target);
      });
    }

    _showHud(visible) {
      const box = document.getElementById('hud-trial-box');
      if (box) box.classList.toggle('hidden', !visible);
      const res = document.getElementById('trial-result-overlay');
      if (res && !visible) res.classList.add('hidden');
    }

    evaluateMedal(val) {
      if (val >= this.spec.gold) return 'gold';
      if (val >= this.spec.silver) return 'silver';
      if (val >= this.spec.bronze) return 'bronze';
      return 'none';
    }

    update(dt, telemetry, scoring, aiBattle, traffic) {
      if (this.finished) return false;
      const safeDt = Math.min(dt, 0.05);
      this.timeLeft = Math.max(0, this.timeLeft - safeDt);

      // Aktualizacja celów typu SMASH (beczki z wyzwań)
      for (let i = 0; i < this.targetProps.length; i++) {
        const tp = this.targetProps[i];
        if (!tp.hit) {
          const dist = Math.hypot(telemetry.x - tp.x, telemetry.z - tp.z);
          if (dist < 2.2) {
            tp.hit = true;
            this.smashedCount += 1;
            const spd = Math.max(8, telemetry.speed);
            tp.vx = telemetry.vx * 1.15 + (Math.random() - 0.5) * 4;
            tp.vy = 4.5 + Math.min(4.5, spd * 0.16);
            tp.vz = telemetry.vz * 1.15 + (Math.random() - 0.5) * 4;
            tp.rx = (Math.random() - 0.5) * 14;
            tp.rz = (Math.random() - 0.5) * 14;
            if (scoring) {
              scoring.currentPoints += 300;
              scoring._showAlert('BECZKA ZBITA! (' + this.smashedCount + '/' + this.spec.gold + ')', '#ffcc00', 1.2);
            }
            if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
          }
        } else {
          tp.vy -= 18 * safeDt;
          tp.mesh.position.x += tp.vx * safeDt;
          tp.mesh.position.y += tp.vy * safeDt;
          tp.mesh.position.z += tp.vz * safeDt;
          tp.mesh.rotation.x += tp.rx * safeDt;
          tp.mesh.rotation.z += tp.rz * safeDt;
          if (tp.mesh.position.y < 0.2) {
            tp.mesh.position.y = 0.2;
            tp.vy = -tp.vy * 0.25;
            tp.vx *= 0.82;
            tp.vz *= 0.82;
          }
        }
      }

      // Obliczenie postępu w zależności od typu wyzwania
      const type = this.spec.type;
      if (type === 'score' && scoring) {
        this.progressValue = Math.round(scoring.totalScore + scoring.currentPoints * scoring.multiplier);
      } else if (type === 'smash') {
        this.progressValue = this.smashedCount;
      } else if (type === 'streak') {
        if (telemetry.isDrifting) {
          this.currentStreak += safeDt;
          this.streakGrace = 1.2;
          if (this.currentStreak > this.progressValue) {
            this.progressValue = Math.round(this.currentStreak * 10) / 10;
          }
        } else if (this.currentStreak > 0) {
          this.streakGrace -= safeDt;
          if (this.streakGrace <= 0) this.currentStreak = 0;
        }
      } else if (type === 'nearmiss' && traffic) {
        this.progressValue = traffic.nearMissCount;
      } else if (type === 'tandem' && aiBattle) {
        this.progressValue = Math.round(aiBattle.tandemPointsTotal);
      } else if (type === 'clips' && this.mapObj && this.mapObj.clippingZones) {
        const zones = this.mapObj.clippingZones;
        for (let z = 0; z < zones.length; z++) {
          const cz = zones[z];
          const isGold = cz.goldTimer > 0;
          if (isGold && !this.prevClipGoldStates[cz.id]) {
            this.clipsHit += 1;
          }
          this.prevClipGoldStates[cz.id] = isGold;
        }
        this.progressValue = this.clipsHit;
      }

      this._syncHud();

      // Zakończenie po upływie czasu
      if (this.timeLeft <= 0) {
        this.finished = true;
        this._completeTrial();
        return true;
      }
      return false;
    }

    _syncHud() {
      const titleEl = document.getElementById('hud-trial-title');
      const timerEl = document.getElementById('hud-trial-timer');
      const progEl = document.getElementById('hud-trial-prog');
      const fillEl = document.getElementById('hud-trial-fill');
      const medalEl = document.getElementById('hud-trial-medal');

      if (titleEl) titleEl.textContent = this.spec.title;
      if (timerEl) {
        const secs = Math.ceil(this.timeLeft);
        const m = Math.floor(secs / 60);
        const s = String(secs % 60).padStart(2, '0');
        timerEl.textContent = m + ':' + s;
        timerEl.style.color = secs <= 15 ? '#ff1e27' : '#ffffff';
      }

      const valStr = this.spec.type === 'streak'
        ? this.progressValue.toFixed(1)
        : Math.round(this.progressValue).toLocaleString('pl-PL');
      if (progEl) {
        progEl.textContent = valStr + ' / ' + this.spec.gold.toLocaleString('pl-PL') + ' ' + this.spec.unit;
      }
      if (fillEl) {
        const pct = clamp((this.progressValue / this.spec.gold) * 100, 0, 100);
        fillEl.style.width = pct + '%';
      }

      const medal = this.evaluateMedal(this.progressValue);
      if (medalEl) {
        const labels = { none: 'BRAK MEDALU', bronze: 'BRĄZ', silver: 'SREBRO', gold: 'ZŁOTO!' };
        const cols = { none: '#8a94a4', bronze: '#cd7f32', silver: '#d8dee8', gold: '#ffcc00' };
        medalEl.textContent = labels[medal];
        medalEl.style.color = cols[medal];
      }
    }

    _completeTrial() {
      const medal = this.evaluateMedal(this.progressValue);
      const reward = MEDAL_REWARDS[medal] || 0;

      if (reward > 0 && DG.Economy) {
        DG.Economy.addCash(reward);
      }

      const prevMedal = savedMedals[this.spec.id] || 'none';
      if (MEDAL_RANK[medal] > MEDAL_RANK[prevMedal]) {
        savedMedals[this.spec.id] = medal;
        saveMedals();
      }

      const overlay = document.getElementById('trial-result-overlay');
      const medalBox = document.getElementById('trial-res-medal');
      const scoreBox = document.getElementById('trial-res-score');
      const rewardBox = document.getElementById('trial-res-reward');
      const titleBox = document.getElementById('trial-res-title');

      const medalNames = { none: 'NIEUKOŃCZONE', bronze: 'MEDAL BRĄZOWY', silver: 'MEDAL SREBRNY', gold: 'MEDAL ZŁOTY!' };
      const medalCols = { none: '#ff3333', bronze: '#cd7f32', silver: '#e2e8f0', gold: '#ffcc00' };

      if (titleBox) titleBox.textContent = this.spec.title;
      if (medalBox) {
        medalBox.textContent = medalNames[medal];
        medalBox.style.color = medalCols[medal];
      }
      if (scoreBox) {
        scoreBox.textContent = this.progressValue.toLocaleString('pl-PL') + ' ' + this.spec.unit;
      }
      if (rewardBox) {
        rewardBox.textContent = reward > 0 ? ('+' + DG.Economy.formatCash(reward)) : '$0';
      }
      if (overlay) overlay.classList.remove('hidden');
      if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
    }

    dispose() {
      this._showHud(false);
      for (let i = 0; i < this.targetProps.length; i++) {
        this.scene.remove(this.targetProps[i].mesh);
      }
      this.targetProps = [];
    }
  }

  DG.TrialsManager = TrialsManager;
})(window.DriftGame);