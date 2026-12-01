window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Paleta kolorów neonów pod podwoziem (Underglow)
  DG.UNDERGLOW_PALETTE = [
    { id: 'none', name: 'Wyłączone', hex: 'none' },
    { id: 'cyan', name: 'Cyjan Ice', hex: '#00e5ff' },
    { id: 'pink', name: 'Miami Pink', hex: '#ff2e93' },
    { id: 'red', name: 'Racing Red', hex: '#ff1e27' },
    { id: 'green', name: 'Toxic Green', hex: '#00ff55' },
    { id: 'purple', name: 'UV Violet', hex: '#9922ff' },
    { id: 'yellow', name: 'Solar Gold', hex: '#ffcc00' },
    { id: 'white', name: 'Xenon White', hex: '#e8f4ff' }
  ];

  // =========================================================
  // 1. PORA DNIA (DZIEŃ / ZACHÓD / NOC) + DYNAMICZNY DESZCZ 3D
  // =========================================================
  class AtmosphereManager {
    constructor(scene, mapId, timeOfDay, weather) {
      this.scene = scene;
      this.mapId = mapId || 'drift_park';
      this.timeOfDay = timeOfDay || 'day';
      this.weather = weather || 'sunny';

      this.rainLines = null;
      this.rainPositions = null;
      this.rainCount = 1400;
      this.rainBoxX = 76;
      this.rainBoxY = 34;
      this.rainBoxZ = 76;

      this._applyTimeOfDay();
      if (this.weather === 'rain') {
        this._applyRainAndWetRoad();
      }
    }

    _applyTimeOfDay() {
      const tod = this.timeOfDay;
      const isRain = this.weather === 'rain';

      let skyCfg;
      if (tod === 'night') {
        skyCfg = {
          bg: 0x04070f,
          fogCol: isRain ? 0x050914 : 0x060b18,
          fogDens: isRain ? 0.0022 : 0.0014,
          top: 0x02040a,
          mid: 0x060d1f,
          horizon: 0x132240,
          ground: 0x04070c,
          sunCol: 0x6688cc,
          sunDir: new THREE.Vector3(-120, 95, -180).normalize(),
          hemiSky: 0x263f73,
          hemiGround: 0x0b0e16,
          hemiInt: 0.34,
          dirCol: 0x7da4e8,
          dirInt: 0.28,
          rimInt: 0.14
        };
      } else if (tod === 'sunset') {
        skyCfg = {
          bg: 0x241938,
          fogCol: isRain ? 0x3b2c38 : 0x7a4236,
          fogDens: isRain ? 0.0014 : 0.00075,
          top: 0x151e54,
          mid: 0x6e2f63,
          horizon: 0xff7728,
          ground: 0x291a16,
          sunCol: 0xffb347,
          sunDir: new THREE.Vector3(-240, 42, -190).normalize(),
          hemiSky: 0xff9a5c,
          hemiGround: 0x2a1d28,
          hemiInt: 0.56,
          dirCol: 0xff8c3a,
          dirInt: 1.05,
          rimInt: 0.28
        };
      } else {
        // Dzień (w deszczu lekko bardziej pochmurny)
        skyCfg = {
          bg: isRain ? 0x3b5875 : 0x0066ff,
          fogCol: isRain ? 0x456078 : 0x1a75ff,
          fogDens: isRain ? 0.0013 : 0.0004,
          top: isRain ? 0x2a4059 : 0x0040c8,
          mid: isRain ? 0x42617d : 0x0066ff,
          horizon: isRain ? 0x7d98b0 : 0x5eb8ff,
          ground: 0x185c22,
          sunCol: isRain ? 0xcbd8e6 : 0xfff2cf,
          sunDir: new THREE.Vector3(190, 215, 135).normalize(),
          hemiSky: isRain ? 0x7fa3c4 : 0x5eb6ff,
          hemiGround: 0x223824,
          hemiInt: isRain ? 0.58 : 0.56,
          dirCol: isRain ? 0xd9e6f2 : 0xfff4d6,
          dirInt: isRain ? 0.78 : 1.18,
          rimInt: 0.24
        };
      }

      this.scene.background = new THREE.Color(skyCfg.bg);
      this.scene.fog = new THREE.FogExp2(skyCfg.fogCol, skyCfg.fogDens);

      let dirLightCount = 0;
      this.scene.traverse(function (obj) {
        // Aktualizacja shaderowego SkyDome
        if (obj.isMesh && obj.material && obj.material.isShaderMaterial && obj.material.uniforms && obj.material.uniforms.topColor) {
          const u = obj.material.uniforms;
          u.topColor.value.setHex(skyCfg.top);
          u.midColor.value.setHex(skyCfg.mid);
          u.horizonColor.value.setHex(skyCfg.horizon);
          u.groundColor.value.setHex(skyCfg.ground);
          u.sunColor.value.setHex(skyCfg.sunCol);
          u.sunDirection.value.copy(skyCfg.sunDir);
        }

        if (obj.isHemisphereLight) {
          obj.color.setHex(skyCfg.hemiSky);
          obj.groundColor.setHex(skyCfg.hemiGround);
          obj.intensity = skyCfg.hemiInt;
        }

        if (obj.isDirectionalLight) {
          if (dirLightCount === 0) {
            obj.color.setHex(skyCfg.dirCol);
            obj.intensity = skyCfg.dirInt;
            obj.position.copy(skyCfg.sunDir).multiplyScalar(280);
          } else {
            obj.intensity = skyCfg.rimInt;
          }
          dirLightCount++;
        }

        // Nocą lekko przyciemniamy mapę środowiskową, żeby światła i neony mocno błyszczały
        if (tod === 'night' && obj.isMesh && obj.material && !Array.isArray(obj.material)) {
          if (obj.material.isMeshStandardMaterial && obj.material.envMapIntensity > 0.3) {
            obj.material.envMapIntensity = 0.28;
          }
        }
      });

      // Gwiazdy na nocnym niebie (gdy bez deszczu)
      if (tod === 'night' && !isRain) {
        this._buildStarfield();
      }
    }

    _buildStarfield() {
      const count = 650;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.44;
        const rad = 920;
        positions[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
        positions[i * 3 + 1] = Math.cos(phi) * rad;
        positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xdbeeff,
        size: 3.2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.85,
        fog: false
      });
      this.starField = new THREE.Points(geo, mat);
      this.scene.add(this.starField);
    }

    _applyRainAndWetRoad() {
      const isNight = this.timeOfDay === 'night';

      // 1. Mokry, ciemny i błyszczący asfalt (roughness: 0.15, silne odbicia świateł i neonów!)
      this.scene.traverse(function (obj) {
        if (!obj.isMesh || !obj.material || Array.isArray(obj.material)) return;
        const mat = obj.material;
        const geo = obj.geometry;
        if (!geo || !mat.isMeshStandardMaterial) return;

        const isLargeRoad = (
          (geo.type === 'PlaneGeometry' && geo.parameters && geo.parameters.width >= 36 && geo.parameters.height >= 36) ||
          (geo.type === 'BufferGeometry' && mat.map && !mat.transparent)
        );
        if (isLargeRoad && mat.map) {
          mat.roughnessMap = null; // Gładka tafla wody na asfalcie!
          mat.roughness = 0.15;
          mat.metalness = 0.30;
          mat.color.setHex(isNight ? 0x626c7d : 0x7e8794);
          mat.envMapIntensity = isNight ? 0.95 : 1.55;
          mat.needsUpdate = true;
        }
      });

      // 2. Padające krople deszczu 3D (LineSegments — 2 wierzchołki na kroplę)
      const count = this.rainCount;
      const pos = new Float32Array(count * 6);
      const bx = this.rainBoxX;
      const by = this.rainBoxY;
      const bz = this.rainBoxZ;

      for (let i = 0; i < count; i++) {
        const x = (Math.random() - 0.5) * bx;
        const y = Math.random() * by;
        const z = (Math.random() - 0.5) * bz;
        const idx = i * 6;
        pos[idx] = x;
        pos[idx + 1] = y;
        pos[idx + 2] = z;
        pos[idx + 3] = x - 0.12;
        pos[idx + 4] = y - 1.35;
        pos[idx + 5] = z - 0.12;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: isNight ? 0x8bb8e8 : 0xcce4fa,
        transparent: true,
        opacity: isNight ? 0.50 : 0.42,
        depthWrite: false
      });

      this.rainPositions = pos;
      this.rainLines = new THREE.LineSegments(geo, mat);
      this.rainLines.frustumCulled = false;
      this.scene.add(this.rainLines);
    }

    update(dt, focusX, focusZ) {
      if (!this.rainLines || !this.rainPositions) return;

      const safeDt = Math.min(dt, 0.05);
      const fallSpeed = 42.0 * safeDt;
      const windDrift = 4.2 * safeDt;
      const pos = this.rainPositions;
      const halfX = this.rainBoxX * 0.5;
      const halfZ = this.rainBoxZ * 0.5;
      const maxY = this.rainBoxY;

      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let x = pos[idx] - windDrift;
        let y = pos[idx + 1] - fallSpeed;
        let z = pos[idx + 2] - windDrift;

        // Owijanie kropel w boksie wokół aktualnej pozycji auta
        if (y < 0.2) {
          y = maxY - Math.random() * 3.0;
          x = focusX + (Math.random() - 0.5) * this.rainBoxX;
          z = focusZ + (Math.random() - 0.5) * this.rainBoxZ;
        } else {
          if (x < focusX - halfX) x += this.rainBoxX;
          else if (x > focusX + halfX) x -= this.rainBoxX;
          if (z < focusZ - halfZ) z += this.rainBoxZ;
          else if (z > focusZ + halfZ) z -= this.rainBoxZ;
        }

        pos[idx] = x;
        pos[idx + 1] = y;
        pos[idx + 2] = z;
        pos[idx + 3] = x - 0.14;
        pos[idx + 4] = y - 1.35;
        pos[idx + 5] = z - 0.14;
      }

      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    dispose() {
      if (this.rainLines) {
        this.scene.remove(this.rainLines);
        this.rainLines.geometry.dispose();
        this.rainLines.material.dispose();
        this.rainLines = null;
      }
      if (this.starField) {
        this.scene.remove(this.starField);
        this.starField.geometry.dispose();
        this.starField.material.dispose();
        this.starField = null;
      }
    }
  }

  DG.AtmosphereManager = AtmosphereManager;

  // =========================================================
  // 2. OŚWIETLENIE POJAZDU: REFLEKTORY SPOTLIGHT, NEONY PODWOZIA I PODŚWIETLENIE FPP
  // =========================================================
  DG.applyCarUnderglow = function (carMesh, hexColor, forceVisible) {
    if (!carMesh || !carMesh.userData) return;
    const ud = carMesh.userData;
    const chassis = ud.chassis || carMesh;
    const dims = ud.dimensions || { length: 4.5, width: 1.8 };

    if (!ud.underglowRig) {
      const grp = new THREE.Group();
      const tubeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
      const yTube = 0.125;

      const sideGeo = new THREE.BoxGeometry(0.036, 0.022, dims.length * 0.66);
      const frontGeo = new THREE.BoxGeometry(dims.width * 0.66, 0.022, 0.036);

      const leftBar = new THREE.Mesh(sideGeo, tubeMat);
      leftBar.position.set(dims.width * 0.40, yTube, 0);
      grp.add(leftBar);

      const rightBar = new THREE.Mesh(sideGeo, tubeMat);
      rightBar.position.set(-dims.width * 0.40, yTube, 0);
      grp.add(rightBar);

      const frontBar = new THREE.Mesh(frontGeo, tubeMat);
      frontBar.position.set(0, yTube, dims.length * 0.38);
      grp.add(frontBar);

      const rearBar = new THREE.Mesh(frontGeo, tubeMat);
      rearBar.position.set(0, yTube, -dims.length * 0.38);
      grp.add(rearBar);

      // Dwa źródła światła rzucające mocną poświatę neonu na asfalt pod autem
      const lightFront = new THREE.PointLight(0x00e5ff, 2.2, 8.5, 1.4);
      lightFront.position.set(0, 0.24, dims.length * 0.22);
      grp.add(lightFront);

      const lightRear = new THREE.PointLight(0x00e5ff, 2.2, 8.5, 1.4);
      lightRear.position.set(0, 0.24, -dims.length * 0.22);
      grp.add(lightRear);

      // Poświata na podłożu (zawsze wyraźna nawet przy jasnym oświetleniu i w Garażu!)
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 128;
      glowCanvas.height = 256;
      const gCtx = glowCanvas.getContext('2d');
      gCtx.save();
      gCtx.scale(1, 2);
      const rg = gCtx.createRadialGradient(64, 64, 14, 64, 64, 60);
      rg.addColorStop(0.0, 'rgba(255,255,255,0.85)');
      rg.addColorStop(0.55, 'rgba(255,255,255,0.42)');
      rg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      gCtx.fillStyle = rg;
      gCtx.fillRect(0, 0, 128, 128);
      gCtx.restore();

      const glowMat = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(glowCanvas),
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(dims.width * 1.45, dims.length * 1.15), glowMat);
      glowPlane.rotation.x = -Math.PI / 2;
      glowPlane.position.y = 0.028;
      glowPlane.renderOrder = 1;
      grp.add(glowPlane);

      chassis.add(grp);
      ud.underglowRig = {
        group: grp,
        tubeMat: tubeMat,
        lightFront: lightFront,
        lightRear: lightRear,
        glowMat: glowMat
      };
    }

    const rig = ud.underglowRig;
    const isOff = !hexColor || hexColor === 'none';
    rig.group.visible = !isOff && !!forceVisible;

    if (!isOff) {
      const col = new THREE.Color(hexColor);
      rig.tubeMat.color.copy(col);
      rig.lightFront.color.copy(col);
      rig.lightRear.color.copy(col);
      rig.glowMat.color.copy(col);
    }
  };

  DG.setupCarNightLighting = function (carMesh, timeOfDay, tuning) {
    if (!carMesh || !carMesh.userData) return;
    const ud = carMesh.userData;
    const chassis = ud.chassis || carMesh;
    const dims = ud.dimensions || { length: 4.5, width: 1.8 };
    const isNight = (timeOfDay === 'night');
    const isSunset = (timeOfDay === 'sunset');
    const lightsOn = isNight || isSunset;

    // 1. Neony podwozia (włączone w Nocy i przy Zachodzie Słońca)
    const ugColor = tuning ? tuning.underglowColor : 'none';
    DG.applyCarUnderglow(carMesh, ugColor, lightsOn);
    if (ud.underglowRig && lightsOn) {
      const boost = isNight ? 2.8 : 1.5;
      ud.underglowRig.lightFront.intensity = boost;
      ud.underglowRig.lightRear.intensity = boost;
      ud.underglowRig.glowMat.opacity = isNight ? 0.72 : 0.36;
    }

    // 2. Reflektory przednie SpotLight rzucające jasny snop światła na asfalt przed maską!
    if (lightsOn) {
      const headRig = new THREE.Group();
      const frontZ = dims.length * 0.5 + 0.04;
      const halfLightX = dims.width * 0.34;
      const lightY = 0.58;

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xdff4ff,
        transparent: true,
        opacity: isNight ? 0.14 : 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beamGeo = new THREE.ConeGeometry(2.3, 18.0, 14, 1, true);
      beamGeo.rotateX(-Math.PI / 2);
      beamGeo.translate(0, 0, 9.0);

      [-1, 1].forEach(function (side) {
        const sx = side * halfLightX;
        const spot = new THREE.SpotLight(0xf2f8ff, isNight ? 3.8 : 1.5, 86, Math.PI / 4.2, 0.52, 1.2);
        spot.position.set(sx, lightY, frontZ);

        const target = new THREE.Object3D();
        target.position.set(sx * 1.15, -0.35, frontZ + 22.0);
        headRig.add(target);
        spot.target = target;
        headRig.add(spot);

        // Stożek światła (wolumetryczny efekt reflektorów w nocy)
        const cone = new THREE.Mesh(beamGeo, beamMat);
        cone.position.set(sx, lightY - 0.04, frontZ);
        cone.rotation.x = 0.05;
        headRig.add(cone);
      });

      // Mocne światła pozycyjne tylne i podświetlenie kokpitu FPP w nocy
      if (ud.headlightMaterial) {
        ud.headlightMaterial.emissiveIntensity = isNight ? 3.2 : 2.1;
      }
      if (ud.brakeMaterials) {
        for (let i = 0; i < ud.brakeMaterials.length; i++) {
          ud.brakeMaterials[i].emissiveIntensity = isNight ? 1.5 : 0.9;
        }
      }

      // Podświetlenie deski rozdzielczej i zegarów w kokpicie FPP
      if (ud.fppGroup) {
        const dashLight = new THREE.PointLight(0xff9a44, isNight ? 1.15 : 0.45, 1.8, 1.5);
        dashLight.position.set(0.32, 1.04, 0.38);
        ud.fppGroup.add(dashLight);
      }

      chassis.add(headRig);
      ud.headlightRig = headRig;
    }
  };

  // =========================================================
  // 3. SYSTEM USZKODZEŃ WIZUALNYCH I MECHANICZNYCH + ISKRY (THREE.Points)
  // =========================================================
  class DamageManager {
    constructor(scene, carMesh, physics, initialHealth) {
      this.scene = scene;
      this.carMesh = carMesh;
      this.physics = physics;

      this.health = typeof initialHealth === 'number' ? clamp(initialHealth, 0, 100) : 100;
      this.damageCooldown = 0;

      // Zapisane referencje elementów karoserii (spojler, zderzak przedni) do gięcia/odrywania i naprawy
      this.spoilerParts = [];
      this.bumperParts = [];
      this.bumperBent = false;
      this.spoilerDetached = false;
      this.bumperDetached = false;

      // Odlatujące części po mocnym dzwonie
      this.flyingDebris = [];

      // System żółtych iskier (THREE.Points)
      this.sparkCount = 90;
      this.sparks = [];
      this.sparkPosArr = new Float32Array(this.sparkCount * 3);
      this.sparkCursor = 0;

      this._initSparks();
      this._catalogBreakableParts();
      this._applyMechanicalAndVisualState(false);
      this._updateHud();
    }

    _initSparks() {
      for (let i = 0; i < this.sparkCount; i++) {
        this.sparks.push({ active: false, age: 0, maxAge: 0.4, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 });
        this.sparkPosArr[i * 3 + 1] = -50;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPosArr, 3));

      const mat = new THREE.PointsMaterial({
        color: 0xffd524,
        size: 0.34,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.sparkPoints = new THREE.Points(geo, mat);
      this.sparkPoints.frustumCulled = false;
      this.scene.add(this.sparkPoints);
    }

    _catalogBreakableParts() {
      if (!this.carMesh || !this.carMesh.userData || !this.carMesh.userData.exteriorGroup) return;
      const ext = this.carMesh.userData.exteriorGroup;
      const dims = this.carMesh.userData.dimensions || { length: 4.5, width: 1.8 };
      const specV = (this.carMesh.userData.carSpec && this.carMesh.userData.carSpec.visual)
        ? this.carMesh.userData.carSpec.visual
        : { trunkHeight: 0.88, groundClearance: 0.14 };

      const halfL = dims.length * 0.5;
      const self = this;

      ext.children.forEach(function (ch) {
        if (!ch.isMesh || !ch.geometry || ch.geometry.type !== 'BoxGeometry') return;

        // Elementy spojlera z tyłu nad klapą
        if (ch.position.z < -halfL + 0.42 && ch.position.y >= specV.trunkHeight - 0.02) {
          self.spoilerParts.push({
            mesh: ch,
            origPos: ch.position.clone(),
            origRot: ch.rotation.clone()
          });
        } else if (ch.position.z > halfL - 0.16 && ch.position.y <= specV.groundClearance + 0.24) {
          // Elementy przedniego zderzaka / splittera
          self.bumperParts.push({
            mesh: ch,
            origPos: ch.position.clone(),
            origRot: ch.rotation.clone()
          });
        }
      });
    }

    _emitSparks(worldX, worldY, worldZ, carVx, carVz, amount) {
      for (let i = 0; i < amount; i++) {
        const sp = this.sparks[this.sparkCursor];
        this.sparkCursor = (this.sparkCursor + 1) % this.sparkCount;

        sp.active = true;
        sp.age = 0;
        sp.maxAge = 0.28 + Math.random() * 0.42;
        sp.x = worldX + (Math.random() - 0.5) * 1.4;
        sp.y = worldY + Math.random() * 0.55;
        sp.z = worldZ + (Math.random() - 0.5) * 1.4;

        sp.vx = carVx * 0.35 + (Math.random() - 0.5) * 14.0;
        sp.vy = 2.5 + Math.random() * 7.5;
        sp.vz = carVz * 0.35 + (Math.random() - 0.5) * 14.0;
      }
    }

    _spawnDetachedDebris(partRecords, carVx, carVz) {
      if (!partRecords || partRecords.length === 0) return;
      this.carMesh.updateMatrixWorld(true);

      const debrisGroup = new THREE.Group();
      const centerWorld = new THREE.Vector3();

      for (let i = 0; i < partRecords.length; i++) {
        const rec = partRecords[i];
        rec.mesh.visible = false;

        const clone = rec.mesh.clone();
        const wp = new THREE.Vector3();
        rec.mesh.getWorldPosition(wp);
        if (i === 0) centerWorld.copy(wp);

        clone.position.copy(wp).sub(centerWorld);
        debrisGroup.add(clone);
      }

      debrisGroup.position.copy(centerWorld);
      debrisGroup.rotation.y = this.physics ? this.physics.yaw : 0;
      this.scene.add(debrisGroup);

      this.flyingDebris.push({
        mesh: debrisGroup,
        vx: carVx * 0.45 + (Math.random() - 0.5) * 6.0,
        vy: 4.5 + Math.random() * 3.5,
        vz: carVz * 0.45 + (Math.random() - 0.5) * 6.0,
        rx: (Math.random() - 0.5) * 9.0,
        ry: (Math.random() - 0.5) * 9.0,
        rz: (Math.random() - 0.5) * 9.0,
        life: 9.0
      });
    }

    _applyMechanicalAndVisualState(spawnDebrisNow, carVx, carVz) {
      // 1. Kara mechaniczna w fizyce (ściąganie kierownicy i spadek mocy)
      if (this.physics) {
        const dmgRatio = clamp((100 - this.health) / 100, 0, 1);
        this.physics.damageHandlingPenalty = dmgRatio;
      }
      DG.state.carHealth = Math.round(this.health);

      // 2. Wizualne wygięcie przedniego zderzaka poniżej 75% stanu
      if (this.health < 75 && !this.bumperBent && !this.bumperDetached) {
        this.bumperBent = true;
        for (let i = 0; i < this.bumperParts.length; i++) {
          const rec = this.bumperParts[i];
          rec.mesh.rotation.z = rec.origRot.z + 0.085;
          rec.mesh.rotation.y = rec.origRot.y - 0.05;
          rec.mesh.position.y = rec.origPos.y - 0.03;
        }
      }

      // 3. Oderwanie spojlera poniżej 52% stanu!
      if (this.health < 52 && !this.spoilerDetached && this.spoilerParts.length > 0) {
        this.spoilerDetached = true;
        if (spawnDebrisNow) {
          this._spawnDetachedDebris(this.spoilerParts, carVx || 0, carVz || 0);
        } else {
          for (let i = 0; i < this.spoilerParts.length; i++) this.spoilerParts[i].mesh.visible = false;
        }
      }

      // 4. Oderwanie przedniego zderzaka/splittera poniżej 28% stanu!
      if (this.health < 28 && !this.bumperDetached && this.bumperParts.length > 0) {
        this.bumperDetached = true;
        if (spawnDebrisNow) {
          this._spawnDetachedDebris(this.bumperParts, carVx || 0, carVz || 0);
        } else {
          for (let i = 0; i < this.bumperParts.length; i++) this.bumperParts[i].mesh.visible = false;
        }
      }
    }

    repair() {
      this.health = 100;
      this.bumperBent = false;
      this.spoilerDetached = false;
      this.bumperDetached = false;
      DG.state.carHealth = 100;

      if (this.physics) {
        this.physics.damageHandlingPenalty = 0;
      }

      for (let i = 0; i < this.spoilerParts.length; i++) {
        const r = this.spoilerParts[i];
        r.mesh.visible = true;
        r.mesh.position.copy(r.origPos);
        r.mesh.rotation.copy(r.origRot);
      }
      for (let i = 0; i < this.bumperParts.length; i++) {
        const r = this.bumperParts[i];
        r.mesh.visible = true;
        r.mesh.position.copy(r.origPos);
        r.mesh.rotation.copy(r.origRot);
      }
      this._updateHud();
    }

    _updateHud() {
      const valEl = document.getElementById('hud-health-val');
      const fillEl = document.getElementById('hud-health-fill');
      const h = Math.round(this.health);

      if (valEl) {
        valEl.textContent = h + '%';
        valEl.style.color = h <= 30 ? '#ff1e27' : (h <= 65 ? '#ffcc00' : '#00cc44');
      }
      if (fillEl) {
        fillEl.style.width = h + '%';
        fillEl.style.background = h <= 30 ? '#e60000' : (h <= 65 ? '#ffaa00' : '#00cc44');
      }
    }

    update(dt, telemetry) {
      const safeDt = Math.min(dt, 0.05);
      this.damageCooldown = Math.max(0, this.damageCooldown - safeDt);

      // 1. Detekcja mocnego uderzenia w bandę / przeszkodę
      if (telemetry.lastCollided && telemetry.impactImpulse > 0.32 && this.damageCooldown <= 0) {
        this.damageCooldown = 0.28;
        const dmg = Math.round(telemetry.impactImpulse * 28);
        const prevHealth = this.health;
        this.health = Math.max(0, this.health - dmg);

        // Żółte iskry w miejscu uderzenia
        const sinY = Math.sin(telemetry.yaw);
        const cosY = Math.cos(telemetry.yaw);
        const sparkX = telemetry.x + sinY * 1.4;
        const sparkZ = telemetry.z + cosY * 1.4;
        this._emitSparks(sparkX, 0.45, sparkZ, telemetry.vx, telemetry.vz, Math.round(25 + telemetry.impactImpulse * 35));

        if (this.health !== prevHealth) {
          this._applyMechanicalAndVisualState(true, telemetry.vx, telemetry.vz);
          this._updateHud();
        }
      }

      // 2. Aktualizacja lecących iskier (z odbiciem od asfaltu!)
      let anySparks = false;
      for (let i = 0; i < this.sparkCount; i++) {
        const sp = this.sparks[i];
        const idx = i * 3;
        if (!sp.active) {
          this.sparkPosArr[idx + 1] = -50;
          continue;
        }
        anySparks = true;
        sp.age += safeDt;
        if (sp.age >= sp.maxAge) {
          sp.active = false;
          this.sparkPosArr[idx + 1] = -50;
          continue;
        }
        sp.vy -= 18.5 * safeDt;
        sp.x += sp.vx * safeDt;
        sp.y += sp.vy * safeDt;
        sp.z += sp.vz * safeDt;
        if (sp.y < 0.05) {
          sp.y = 0.05;
          sp.vy = Math.abs(sp.vy) * 0.42;
          sp.vx *= 0.80;
          sp.vz *= 0.80;
        }
        this.sparkPosArr[idx] = sp.x;
        this.sparkPosArr[idx + 1] = sp.y;
        this.sparkPosArr[idx + 2] = sp.z;
      }
      if (anySparks) {
        this.sparkPoints.geometry.attributes.position.needsUpdate = true;
      }

      // 3. Aktualizacja oderwanych części karoserii (spojler / zderzak)
      for (let d = this.flyingDebris.length - 1; d >= 0; d--) {
        const deb = this.flyingDebris[d];
        deb.life -= safeDt;
        if (deb.life <= 0) {
          this.scene.remove(deb.mesh);
          this.flyingDebris.splice(d, 1);
          continue;
        }
        deb.vy -= 18.0 * safeDt;
        deb.mesh.position.x += deb.vx * safeDt;
        deb.mesh.position.y += deb.vy * safeDt;
        deb.mesh.position.z += deb.vz * safeDt;
        deb.mesh.rotation.x += deb.rx * safeDt;
        deb.mesh.rotation.y += deb.ry * safeDt;
        deb.mesh.rotation.z += deb.rz * safeDt;

        if (deb.mesh.position.y < 0.14) {
          deb.mesh.position.y = 0.14;
          deb.vy = -deb.vy * 0.30;
          deb.vx *= 0.78;
          deb.vz *= 0.78;
          deb.rx *= 0.75;
          deb.ry *= 0.75;
          deb.rz *= 0.75;
        }
      }
    }

    dispose() {
      if (this.sparkPoints) {
        this.scene.remove(this.sparkPoints);
        this.sparkPoints.geometry.dispose();
        this.sparkPoints.material.dispose();
      }
      for (let i = 0; i < this.flyingDebris.length; i++) {
        this.scene.remove(this.flyingDebris[i].mesh);
      }
      this.flyingDebris = [];
    }
  }

  DG.DamageManager = DamageManager;
})(window.DriftGame);