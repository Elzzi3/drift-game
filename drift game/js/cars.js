window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  // =========================================================
  // PALETY LAKIERÓW PBR I FELG
  // =========================================================
  DG.PAINT_PALETTE = [
    { name: 'Laguna Seca Blue', hex: '#1c77b8' },
    { name: 'Alpine White', hex: '#eceff3' },
    { name: 'Technoviolet', hex: '#48245c' },
    { name: 'Midnight Purple', hex: '#28173a' },
    { name: 'Gunmetal Grey', hex: '#4a525d' },
    { name: 'Imola Red', hex: '#a61720' },
    { name: 'Phoenix Gold', hex: '#caa01b' },
    { name: 'British Green', hex: '#163f2c' },
    { name: 'Silverstone', hex: '#9aa4b2' },
    { name: 'Jet Black', hex: '#15181e' }
  ];

  DG.RIM_PALETTE = [
    { name: 'Srebrne', hex: '#d8dee8' },
    { name: 'Gunmetal', hex: '#505764' },
    { name: 'Złoty Brąz', hex: '#ad8844' },
    { name: 'Czarny Połysk', hex: '#17191f' },
    { name: 'Białe Motorsport', hex: '#eef1f6' }
  ];

  // Rejestr profili i detali (uzupełniany w Części 1 dla 6 aut i w Części 2 dla kolejnych 5 aut)
  DG._CarBuilders = {
    lowerProfiles: {},
    cabinProfiles: {},
    fronts: {},
    rears: {},
    extras: {}
  };

  // =========================================================
  // KATALOG POJAZDÓW — PIERWSZE 6 AUT (KOLEJNE 5 W CZĘŚCI 2)
  // =========================================================
  DG.CAR_CATALOG = [
    {
      id: 'e36',
      brand: 'BMW',
      name: 'E36 Coupe',
      drivetrain: 'RWD',
      description: 'Ostra, klinowata sylwetka lat 90., płaska maska, małe nerki, prostokątne lampy pod wspólnym kloszem i niski spojler M3.',
      tags: ['RWD', 'R6 NA', 'Klasyk 90s'],
      defaultPaint: '#48245c',
      defaultRim: '#d8dee8',
      caliperColor: 0xc81e2b,
      stats: {
        power: 240,
        maxTunePower: 480,
        weight: 1310,
        grip: 75,
        maxSteerDeg: 48,
        redline: 7400,
        torqueCurve: 'linear',
        turboLag: false
      },
      visual: {
        profileId: 'e36',
        doors: 2,
        length: 4.44,
        width: 1.72,
        frontWidthScale: 0.95,
        rearWidthScale: 0.99,
        hipBulge: 0.02,
        groundClearance: 0.145,
        noseHeight: 0.65,
        beltHeight: 0.83,
        trunkHeight: 0.85,
        roofHeight: 1.32,
        cabFrontZ: 0.72,
        roofFrontZ: 0.22,
        roofRearZ: -0.92,
        cabRearZ: -1.42,
        roofWidthRatio: 0.83,
        wheelbase: 2.70,
        track: 1.56,
        wheelRadius: 0.305,
        wheelWidth: 0.23,
        flareStyle: 'subtle',
        rimStyle: 'five_spoke',
        exhaustStyle: 'dual_left',
        spoilerStyle: 'm3_low',
        hoodStyle: 'flat',
        carbonRoof: false
      }
    },
    {
      id: 'e39',
      brand: 'BMW',
      name: 'E39 Sedan',
      drivetrain: 'RWD',
      description: 'Długi, masywny sedan o miękkich liniach, 4 drzwiach ze słupkami, szerszych nerkach i lampach z podwójnymi ringami.',
      tags: ['RWD', 'V8 4.9', '4-Drzwiowy Sedan'],
      defaultPaint: '#15181e',
      defaultRim: '#d8dee8',
      caliperColor: 0x1c65b8,
      stats: {
        power: 360,
        maxTunePower: 620,
        weight: 1690,
        grip: 80,
        maxSteerDeg: 46,
        redline: 7000,
        torqueCurve: 'v8_low',
        turboLag: false
      },
      visual: {
        profileId: 'e39',
        doors: 4,
        length: 4.86,
        width: 1.84,
        frontWidthScale: 0.95,
        rearWidthScale: 0.99,
        hipBulge: 0.025,
        groundClearance: 0.155,
        noseHeight: 0.73,
        beltHeight: 0.91,
        trunkHeight: 0.92,
        roofHeight: 1.43,
        cabFrontZ: 0.90,
        roofFrontZ: 0.34,
        roofRearZ: -1.08,
        cabRearZ: -1.58,
        roofWidthRatio: 0.85,
        wheelbase: 2.88,
        track: 1.65,
        wheelRadius: 0.32,
        wheelWidth: 0.25,
        flareStyle: 'executive',
        rimStyle: 'mesh',
        exhaustStyle: 'quad',
        spoilerStyle: 'subtle_lip',
        hoodStyle: 'ridged',
        carbonRoof: false
      }
    },
    {
      id: 'e46',
      brand: 'BMW',
      name: 'E46 Coupe',
      drivetrain: 'RWD',
      description: 'Muskularne, zaokrąglone błotniki, agresywny zderzak M-Pakiet z dużym wlotem i halogenami oraz wcięciem w lampach.',
      tags: ['RWD', 'R6 High-Rev', 'M-Pakiet'],
      defaultPaint: '#1c77b8',
      defaultRim: '#505764',
      caliperColor: 0xd9a416,
      stats: {
        power: 343,
        maxTunePower: 590,
        weight: 1470,
        grip: 82,
        maxSteerDeg: 49,
        redline: 7900,
        torqueCurve: 'high_rev',
        turboLag: false
      },
      visual: {
        profileId: 'e46',
        doors: 2,
        length: 4.50,
        width: 1.82,
        frontWidthScale: 0.96,
        rearWidthScale: 1.03,
        hipBulge: 0.055,
        groundClearance: 0.145,
        noseHeight: 0.70,
        beltHeight: 0.88,
        trunkHeight: 0.89,
        roofHeight: 1.36,
        cabFrontZ: 0.74,
        roofFrontZ: 0.16,
        roofRearZ: -0.92,
        cabRearZ: -1.48,
        roofWidthRatio: 0.80,
        wheelbase: 2.73,
        track: 1.63,
        wheelRadius: 0.315,
        wheelWidth: 0.255,
        flareStyle: 'muscular',
        rimStyle: 'split_spoke',
        exhaustStyle: 'quad',
        spoilerStyle: 'ducktail',
        hoodStyle: 'powerdome_soft',
        carbonRoof: false
      }
    },
    {
      id: 'f32',
      brand: 'BMW',
      name: 'F32 435i',
      drivetrain: 'RWD',
      description: 'Płynna, opadająca linia dachu typu fastback, szerokie nerki stykające się z wąskimi lampami LED i nowoczesne przetłoczenia.',
      tags: ['RWD', 'Fastback', 'LED'],
      defaultPaint: '#eceff3',
      defaultRim: '#505764',
      caliperColor: 0x1a68c4,
      stats: {
        power: 326,
        maxTunePower: 580,
        weight: 1520,
        grip: 83,
        maxSteerDeg: 48,
        redline: 7000,
        torqueCurve: 'turbo_smooth',
        turboLag: false
      },
      visual: {
        profileId: 'f32',
        doors: 2,
        length: 4.66,
        width: 1.85,
        frontWidthScale: 0.94,
        rearWidthScale: 1.01,
        hipBulge: 0.04,
        groundClearance: 0.14,
        noseHeight: 0.67,
        beltHeight: 0.87,
        trunkHeight: 0.90,
        roofHeight: 1.35,
        cabFrontZ: 0.74,
        roofFrontZ: 0.10,
        roofRearZ: -0.78,
        cabRearZ: -1.88,
        roofWidthRatio: 0.78,
        wheelbase: 2.81,
        track: 1.66,
        wheelRadius: 0.32,
        wheelWidth: 0.255,
        flareStyle: 'muscular',
        rimStyle: 'twin_five',
        exhaustStyle: 'dual_split',
        spoilerStyle: 'subtle_lip',
        hoodStyle: 'sculpted',
        carbonRoof: false
      }
    },
    {
      id: 'f82',
      brand: 'BMW',
      name: 'F82 M4',
      drivetrain: 'RWD',
      description: 'Wyraźny power dome na masce, dach z karbonu, pionowe wloty w zderzaku, szerokie nadkola widebody i wysoki spoiler GT.',
      tags: ['RWD', 'Biturbo', 'Karbon & GT'],
      defaultPaint: '#caa01b',
      defaultRim: '#17191f',
      caliperColor: 0xd9a416,
      stats: {
        power: 450,
        maxTunePower: 720,
        weight: 1550,
        grip: 85,
        maxSteerDeg: 50,
        redline: 7600,
        torqueCurve: 'biturbo_brutal',
        turboLag: false
      },
      visual: {
        profileId: 'f82',
        doors: 2,
        length: 4.68,
        width: 1.94,
        frontWidthScale: 0.96,
        rearWidthScale: 1.05,
        hipBulge: 0.08,
        groundClearance: 0.135,
        noseHeight: 0.67,
        beltHeight: 0.88,
        trunkHeight: 0.91,
        roofHeight: 1.35,
        cabFrontZ: 0.74,
        roofFrontZ: 0.10,
        roofRearZ: -0.82,
        cabRearZ: -1.86,
        roofWidthRatio: 0.76,
        wheelbase: 2.81,
        track: 1.74,
        wheelRadius: 0.325,
        wheelWidth: 0.275,
        flareStyle: 'widebody',
        rimStyle: 'concave_ten',
        exhaustStyle: 'quad_center',
        spoilerStyle: 'gt_wing',
        hoodStyle: 'powerdome_big',
        carbonRoof: true
      }
    },
    {
      id: 'is200',
      brand: 'LEXUS',
      name: 'IS200 / Altezza',
      drivetrain: 'RWD',
      description: 'Krótki, kompaktowy sedan z bardzo krótkim tyłem, ostro ściętym przodem, wąskim grillem i okrągłymi lampami Altezza.',
      tags: ['RWD', 'JDM Sedan', 'Altezza'],
      defaultPaint: '#4a525d',
      defaultRim: '#ad8844',
      caliperColor: 0xc81e2b,
      stats: {
        power: 220,
        maxTunePower: 460,
        weight: 1340,
        grip: 74,
        maxSteerDeg: 50,
        redline: 7800,
        torqueCurve: 'high_rev',
        turboLag: false
      },
      visual: {
        profileId: 'is200',
        doors: 4,
        length: 4.38,
        width: 1.74,
        frontWidthScale: 0.95,
        rearWidthScale: 0.99,
        hipBulge: 0.025,
        groundClearance: 0.145,
        noseHeight: 0.69,
        beltHeight: 0.89,
        trunkHeight: 0.92,
        roofHeight: 1.41,
        cabFrontZ: 0.76,
        roofFrontZ: 0.24,
        roofRearZ: -1.18,
        cabRearZ: -1.64,
        roofWidthRatio: 0.84,
        wheelbase: 2.67,
        track: 1.56,
        wheelRadius: 0.305,
        wheelWidth: 0.235,
        flareStyle: 'subtle',
        rimStyle: 'five_spoke',
        exhaustStyle: 'single_cannon',
        spoilerStyle: 'lip',
        hoodStyle: 'flat',
        carbonRoof: false
      }
    }
  ];

  // =========================================================
  // STATYSTYKI PO TUNINGU (PEŁNA KOMPATYBILNOŚĆ Z SUWAKAMI)
  // =========================================================
  DG.getEffectiveStats = function (carSpec, tuning) {
    const t = tuning || {};
    let power;
    if (typeof t.powerHp === 'number' && !isNaN(t.powerHp)) {
      power = Math.round(t.powerHp);
    } else {
      const stageMults = [1.0, 1.24, 1.52];
      const stage = Math.max(0, Math.min(2, t.powerStage || 0));
      power = Math.round(carSpec.stats.power * stageMults[stage]);
    }

    let maxSteerDeg;
    if (typeof t.maxSteerDeg === 'number' && !isNaN(t.maxSteerDeg)) {
      maxSteerDeg = Math.round(t.maxSteerDeg);
    } else {
      maxSteerDeg = carSpec.stats.maxSteerDeg + (t.angleKit === 'drift' ? 18 : 0);
    }

    const lsdLock = typeof t.lsdLock === 'number' ? t.lsdLock : 80;
    const powerRatio = power / carSpec.stats.power;
    const weight = Math.round(carSpec.stats.weight - Math.max(0, (powerRatio - 1) * 55));
    const grip = Math.min(96, carSpec.stats.grip + (powerRatio > 1.3 ? 2 : 0));

    return {
      power: power,
      weight: weight,
      grip: grip,
      maxSteerDeg: maxSteerDeg,
      lsdLock: lsdLock,
      redline: Math.min(8400, Math.round(carSpec.stats.redline + Math.max(0, (powerRatio - 1) * 400))),
      torqueCurve: carSpec.stats.torqueCurve,
      turboLag: carSpec.stats.turboLag
    };
  };

  // =========================================================
  // MATERIAŁY PBR I PROCEDURALNE TEKSTURY (KARBON, TARCZE HAMULCOWE, ZEGARY)
  // =========================================================
  DG.applyPaintFinish = function (material, hex, finish) {
    const isMatte = finish === 'matte';
    material.color.set(hex);
    material.metalness = isMatte ? 0.14 : 0.70;
    material.roughness = isMatte ? 0.72 : 0.20;
    material.clearcoat = isMatte ? 0.06 : 1.0;
    material.clearcoatRoughness = isMatte ? 0.78 : 0.08;
    material.reflectivity = isMatte ? 0.25 : 1.0;
    material.envMapIntensity = isMatte ? 0.55 : 1.50;
    material.side = THREE.FrontSide;
    material.needsUpdate = true;
  };

  function createBodyMaterial(hex, finish) {
    const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hex), side: THREE.FrontSide });
    DG.applyPaintFinish(mat, hex, finish);
    return mat;
  }

  function createRimMaterial(hex) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      metalness: 0.88,
      roughness: 0.17,
      clearcoat: 0.78,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.55
    });
  }

  let sharedCarbonTex = null;
  function getCarbonTexture() {
    if (sharedCarbonTex) return sharedCarbonTex;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#272c36' : '#101216';
        ctx.fillRect(x, y, 7, 4);
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#1b1f27' : '#2f3542';
        ctx.fillRect(x, y + 4, 7, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    sharedCarbonTex = tex;
    return tex;
  }

  // Proceduralna tekstura wentylowanej i nawiercanej tarczy hamulcowej
  let sharedRotorTex = null;
  function getRotorTexture() {
    if (sharedRotorTex) return sharedRotorTex;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size * 0.5;
    const cy = size * 0.5;

    ctx.fillStyle = '#9aa3b0';
    ctx.fillRect(0, 0, size, size);

    // Koncentryczne rysy obróbki stalowej
    for (let r = 46; r < 122; r += 3) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(30,36,44,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Nacięcia wentylacyjne i otwory nawiercane (cross-drilled)
    for (let i = 0; i < 12; i++) {
      const baseA = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(18, 22, 28, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(baseA) * 58, cy + Math.sin(baseA) * 58);
      ctx.lineTo(cx + Math.cos(baseA + 0.16) * 116, cy + Math.sin(baseA + 0.16) * 116);
      ctx.stroke();

      for (let d = 0; d < 3; d++) {
        const rr = 64 + d * 19;
        const aa = baseA + 0.24 + d * 0.05;
        ctx.fillStyle = '#14181f';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ciemny dzwon centralny tarczy
    ctx.fillStyle = '#252930';
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();

    sharedRotorTex = new THREE.CanvasTexture(c);
    return sharedRotorTex;
  }

  let sharedTachTex = null;
  let sharedSpeedoTex = null;
  function createGaugeDialTexture(isTach) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const isRed = isTach && i >= 8;
      ctx.strokeStyle = isRed ? '#e53935' : '#ece7dc';
      ctx.lineWidth = i % 2 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
      ctx.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55);
      ctx.stroke();
    }

    ctx.strokeStyle = '#ff6a1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    const needleAngle = isTach ? Math.PI * 1.15 : Math.PI * 0.92;
    ctx.lineTo(64 + Math.cos(needleAngle) * 44, 64 + Math.sin(needleAngle) * 44);
    ctx.stroke();

    ctx.fillStyle = '#22262e';
    ctx.beginPath();
    ctx.arc(64, 64, 8, 0, Math.PI * 2);
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
  }

  // =========================================================
  // HELPERY GEOMETRII (WSPÓŁDZIELONE Z CZĘŚCIĄ 2 PRZEZ DG._CarUtils)
  // =========================================================
  function addBox(parent, w, h, d, mat, x, y, z, rx, ry, rz, castShadow) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    if (castShadow !== false) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    parent.add(mesh);
    return mesh;
  }

  const UP_VEC = new THREE.Vector3(0, 1, 0);
  function addBeamBetween(parent, p1, p2, wX, wZ, mat, castShadow) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(wX, len, wZ), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP_VEC, dir.normalize());
    if (castShadow !== false) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    parent.add(mesh);
    return mesh;
  }

  // Rozpoczyna kształt dolnej bryły z precyzyjnymi wycięciami na nadkola (z kompensacją bevelSize!)
  function beginLowerBodyShape(v, bevelSize) {
    const bs = bevelSize || 0.05;
    const rz = -v.length * 0.5 + bs;
    const fz = v.length * 0.5 - bs;
    const sillY = v.groundClearance + bs;
    const wfz = v.wheelbase * 0.5;
    const wrz = -v.wheelbase * 0.5;
    const wr = v.wheelRadius;
    // Powiększamy promień wycięcia o bevelSize, żeby po ścięciu krawędzi nadkole miało idealny luz nad oponą!
    const archR = wr + 0.042 + bs;

    const sinA = Math.max(-0.92, Math.min(0, (sillY - wr) / archR));
    const aFront = Math.asin(sinA);
    const aRear = Math.PI - aFront;
    const archDx = Math.cos(aFront) * archR;

    const shape = new THREE.Shape();
    shape.moveTo(rz + 0.06, sillY + 0.02);
    shape.lineTo(wrz - archDx, sillY);
    shape.absarc(wrz, wr, archR, aRear, aFront, true);
    shape.lineTo(wfz - archDx, sillY);
    shape.absarc(wfz, wr, archR, aRear, aFront, true);
    shape.lineTo(fz - 0.04, sillY);

    return { shape: shape, fz: fz, rz: rz, bs: bs, sillY: sillY };
  }

  // Wytłacza dolną bryłę (bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3)
  // i rzeźbi ją w osi X (zwężenie przodu, miękkie narożniki zderzaków, szerokie biodra i przetłoczenie boczne)
  function extrudeAndSculptLowerBody(shape, v) {
    const bevelT = 0.06;
    const bevelS = 0.05;
    const coreDepth = Math.max(0.5, v.width - bevelT * 2);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: coreDepth,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: bevelS,
      bevelSegments: 3,
      curveSegments: 16
    });

    geo.translate(0, 0, -coreDepth * 0.5);
    geo.rotateY(-Math.PI / 2);

    const pos = geo.attributes.position;
    const fz = v.length * 0.5;
    const rz = -v.length * 0.5;
    const wfz = v.wheelbase * 0.5;
    const wrz = -v.wheelbase * 0.5;
    const hipAmp = v.hipBulge || 0.03;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      let scaleX = 1.0;

      // 1. Zwężenie maski i zaokrąglenie narożników przedniego zderzaka
      if (z > wfz - 0.25) {
        const tF = Math.max(0, Math.min(1, (z - (wfz - 0.25)) / (fz - (wfz - 0.25))));
        scaleX *= 1.0 + (v.frontWidthScale - 1.0) * (tF * tF);
        if (tF > 0.72) {
          const corner = (tF - 0.72) / 0.28;
          scaleX *= 1.0 - corner * corner * 0.075;
        }
      }

      // 2. Poszerzenie tylnych błotników (biodra) i zaokrąglenie rogów tylnego zderzaka
      if (z < wrz + 0.35) {
        const tR = Math.max(0, Math.min(1, ((wrz + 0.35) - z) / ((wrz + 0.35) - rz)));
        scaleX *= 1.0 + (v.rearWidthScale - 1.0) * Math.sin(tR * Math.PI * 0.65);
        if (tR > 0.72) {
          const corner = (tR - 0.72) / 0.28;
          scaleX *= 1.0 - corner * corner * 0.065;
        }
      }

      // 3. Muskularne wybrzuszenie nad tylnymi kołami (Supra / 350Z / RX-7 / F82 / E46)
      const dRear = Math.abs(z - wrz);
      if (dRear < 0.78 && hipAmp > 0.01) {
        const hWave = Math.cos((dRear / 0.78) * Math.PI * 0.5);
        scaleX *= 1.0 + hWave * hWave * hipAmp;
      }

      // 4. Delikatne zwężenie ku górnej krawędzi drzwi (tumblehome)
      if (y > v.beltHeight - 0.16) {
        const tTop = Math.max(0, Math.min(1, (y - (v.beltHeight - 0.16)) / 0.22));
        scaleX *= 1.0 - tTop * 0.045;
      }

      pos.setX(i, x * scaleX);
    }

    geo.computeVertexNormals();
    return geo;
  }

  // Wytłacza przeszkloną kabinę z profilu THREE.Shape (bezierCurveTo) z naturalnym zwężeniem ku dachowi
  // oraz generuje dopasowany lakierowany / karbonowy dach i słupki!
  function buildSculptedCabin(parent, v, cabinShape, bodyMat, roofMat, trimMat, glassMat) {
    const baseY = v.beltHeight - 0.03;
    const topY = v.roofHeight;
    const baseW = v.width * 0.87;
    const bevelT = 0.035;
    const bevelS = 0.02;
    const coreD = Math.max(0.4, baseW - bevelT * 2);

    const glassGeo = new THREE.ExtrudeGeometry(cabinShape, {
      depth: coreD,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: bevelS,
      bevelSegments: 2,
      curveSegments: 18
    });
    glassGeo.translate(0, 0, -coreD * 0.5);
    glassGeo.rotateY(-Math.PI / 2);

    const gPos = glassGeo.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      const x = gPos.getX(i);
      const y = gPos.getY(i);
      const t = Math.max(0, Math.min(1, (y - baseY) / Math.max(0.08, topY - baseY)));
      const wScale = 1.0 + (v.roofWidthRatio - 1.0) * Math.pow(t, 0.92);
      gPos.setX(i, x * wScale);
    }
    glassGeo.computeVertexNormals();

    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.castShadow = true;
    parent.add(glassMesh);

    // Zewnętrzna, wyprofilowana pokrywa dachu (śledzi bezierCurveTo dachu i chowa się na górnej krawędzi szyb)
    const roofW = baseW * v.roofWidthRatio + 0.02;
    const roofShape = new THREE.Shape();
    const rF = v.roofFrontZ;
    const rR = v.roofRearZ;
    const rMid = (rF + rR) * 0.5;
    const archLift = v.roofArchLift || 0.035;

    roofShape.moveTo(rR - 0.04, topY - 0.025);
    roofShape.lineTo(rF + 0.04, topY - 0.025);
    roofShape.lineTo(rF + 0.02, topY + 0.015);
    roofShape.bezierCurveTo(
      rF - (rF - rR) * 0.25, topY + archLift,
      rR + (rF - rR) * 0.25, topY + archLift,
      rR - 0.02, topY + 0.012
    );
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: Math.max(0.3, roofW - 0.06),
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 14
    });
    roofGeo.translate(0, 0, -(Math.max(0.3, roofW - 0.06)) * 0.5);
    roofGeo.rotateY(-Math.PI / 2);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    parent.add(roofMesh);

    // Precyzyjne słupki A, B, C na krawędziach bryły szklanej
    const baseHW = baseW * 0.5 - 0.012;
    const topHW = (baseW * v.roofWidthRatio) * 0.5 - 0.012;
    const bTopZ = rMid + (v.doors === 4 ? 0.08 : -0.08);
    const bBotZ = bTopZ + 0.05;

    [-1, 1].forEach(function (side) {
      const pA1 = new THREE.Vector3(side * baseHW, baseY + 0.02, v.cabFrontZ - 0.02);
      const pA2 = new THREE.Vector3(side * topHW, topY - 0.005, rF);
      addBeamBetween(parent, pA1, pA2, 0.048, 0.064, bodyMat);

      const pB1 = new THREE.Vector3(side * baseHW, baseY + 0.02, bBotZ);
      const pB2 = new THREE.Vector3(side * topHW, topY - 0.005, bTopZ);
      addBeamBetween(parent, pB1, pB2, 0.032, v.doors === 4 ? 0.095 : 0.052, trimMat);

      const pC1 = new THREE.Vector3(side * baseHW, baseY + 0.02, v.cabRearZ + 0.03);
      const pC2 = new THREE.Vector3(side * topHW, topY - 0.005, rR);
      const cThick = v.cPillarThick || 0.145;
      addBeamBetween(parent, pC1, pC2, 0.056, cThick, bodyMat);

      // Górna listwa dachowa nad drzwiami
      addBeamBetween(parent, pA2, pC2, 0.040, 0.042, bodyMat);
    });
  }

  // =========================================================
  // WIELOWARSTWOWE REFLEKTORY Z PRZEZROCZYSTYM KLOSZEM (opacity: 0.45)
  // =========================================================
  function addProjectorHeadlight(root, x, y, z, w, h, mats, opts) {
    const o = opts || {};
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (o.rotY) grp.rotation.y = o.rotY;
    if (o.rotZ) grp.rotation.z = o.rotZ;
    if (o.rotX) grp.rotation.x = o.rotX;

    // 1. Ciemna obudowa wewnętrzna + chromowany odbłyśnik
    addBox(grp, w, h, 0.06, mats.trim, 0, 0, -0.02, 0, 0, 0, false);
    addBox(grp, w * 0.90, h * 0.78, 0.02, mats.chrome, 0, 0, -0.002, 0, 0, 0, false);

    // 2. Świecące soczewki / odbłyśniki + opcjonalne Angel Eyes lub LED DRL
    const lensCount = o.pods || 2;
    const projGeo = new THREE.CylinderGeometry(h * 0.27, h * 0.31, 0.035, 16);
    projGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < lensCount; i++) {
      const frac = lensCount === 1 ? 0 : (-0.5 + i / (lensCount - 1));
      const px = frac * (w * 0.50);
      const proj = new THREE.Mesh(projGeo, mats.headlight);
      proj.position.set(px, 0, 0.012);
      grp.add(proj);

      if (o.angelEyes) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(h * 0.36, 0.0075, 8, 22), mats.drl);
        ring.position.set(px, 0, 0.026);
        grp.add(ring);
      }
    }

    if (o.ledStrip) {
      addBox(grp, w * 0.88, 0.013, 0.015, mats.drl, 0, -h * 0.34, 0.024, 0, 0, 0, false);
      addBox(grp, w * 0.44, 0.012, 0.015, mats.drl, (o.side || 1) * (w * 0.22), h * 0.34, 0.024, 0, 0, 0, false);
    }

    // 3. Zewnętrzny przezroczysty klosz (transparent: true, opacity: 0.45)
    addBox(grp, w + 0.014, h + 0.014, 0.018, mats.lensGlass, 0, 0, 0.036, 0, 0, 0, false);

    root.add(grp);
    return grp;
  }

  // Wspólny dolny zderzak przedni z wlotem, siatką, intercoolerem i splitterem
  function addSculptedFrontBumper(root, v, mats, opts) {
    const o = opts || {};
    const frontZ = v.length * 0.5;
    const fw = v.width * v.frontWidthScale;
    const hw = fw * 0.5;
    const intakeY = v.groundClearance + 0.14;
    const intakeW = fw * (o.intakeRatio || 0.48);

    // Wyprofilowana nakładka dolnego zderzaka (zaokrąglona po bokach)
    addBox(root, fw * 0.90, 0.22, 0.10, mats.body, 0, v.groundClearance + 0.15, frontZ - 0.05);
    // Ciemna wnęka centralnego wlotu powietrza
    addBox(root, intakeW, 0.165, 0.12, mats.trim, 0, intakeY, frontZ - 0.01);

    // Boczne kanały chłodzenia hamulców
    if (o.sideIntakes !== false) {
      [-1, 1].forEach(function (side) {
        addBox(root, fw * 0.17, 0.13, 0.11, mats.trim, side * (hw - fw * 0.155), intakeY, frontZ - 0.025);
      });
    }

    // Aluminiowy Intercooler (FMIC) za zderzakiem
    if (o.intercooler !== false) {
      addBox(root, intakeW * 0.78, 0.125, 0.04, mats.intercooler, 0, intakeY, frontZ + 0.024);
      for (let r = -2; r <= 2; r++) {
        addBox(root, intakeW * 0.76, 0.008, 0.048, mats.trim, 0, intakeY + r * 0.022, frontZ + 0.026, 0, 0, 0, false);
      }
      [-1, 1].forEach(function (side) {
        addBox(root, 0.036, 0.13, 0.05, mats.chrome, side * (intakeW * 0.41), intakeY, frontZ + 0.022);
      });
    }

    // Przedni splitter (dokładka zderzaka)
    const splitterD = o.splitterDepth || 0.16;
    addBox(root, fw * 0.96, 0.030, splitterD, mats.trim, 0, v.groundClearance + 0.018, frontZ - 0.01);
  }

  // Wspólny tylny dyfuzor + tablica rejestracyjna + końcówki wydechowe (zwraca tablicę wektorów exhaustTips)
  function addRearDiffuserAndExhaust(root, v, mats) {
    const rearZ = -v.length * 0.5;
    const rw = v.width * v.rearWidthScale;
    const hw = rw * 0.5;
    const lightY = v.trunkHeight - 0.15;

    // Dyfuzor z 5 pionowymi płetwami
    addBox(root, rw * 0.76, 0.145, 0.11, mats.trim, 0, v.groundClearance + 0.085, rearZ + 0.015);
    for (let f = -2; f <= 2; f++) {
      addBox(root, 0.022, 0.135, 0.145, mats.trim, f * (rw * 0.125), v.groundClearance + 0.08, rearZ);
    }

    // Wnęka tablicy rejestracyjnej
    addBox(root, 0.48, 0.14, 0.03, mats.trim, 0, lightY - 0.14, rearZ + 0.014);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xedeff2, roughness: 0.4 });
    addBox(root, 0.41, 0.10, 0.018, plateMat, 0, lightY - 0.14, rearZ - 0.002);

    // Układ wydechowy
    const exhaustTips = [];
    const pipeGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.22, 14, 1, true);
    pipeGeo.rotateX(Math.PI / 2);

    function addPipe(x, radiusScale, yaw) {
      const p = new THREE.Mesh(pipeGeo, mats.chrome);
      if (radiusScale) p.scale.set(radiusScale, radiusScale, 1);
      if (yaw) p.rotation.y = yaw;
      const py = v.groundClearance + 0.08;
      const pz = rearZ - 0.035;
      p.position.set(x, py, pz);
      root.add(p);
      exhaustTips.push(new THREE.Vector3(x, py, pz - 0.12));
    }

    if (v.exhaustStyle === 'dual_left') {
      addPipe(hw - 0.36, 0.95);
      addPipe(hw - 0.46, 0.95);
    } else if (v.exhaustStyle === 'dual_split') {
      addPipe(hw - 0.38, 1.10);
      addPipe(-(hw - 0.38), 1.10);
    } else if (v.exhaustStyle === 'quad') {
      addPipe(hw - 0.33, 0.92);
      addPipe(hw - 0.43, 0.92);
      addPipe(-(hw - 0.33), 0.92);
      addPipe(-(hw - 0.43), 0.92);
    } else if (v.exhaustStyle === 'quad_center') {
      addPipe(0.24, 0.95);
      addPipe(0.14, 0.95);
      addPipe(-0.14, 0.95);
      addPipe(-0.24, 0.95);
    } else if (v.exhaustStyle === 'single_cannon') {
      // Pojedyncza duża japońska "rynna" JDM z lekkim skosem
      addPipe(-(hw - 0.36), 1.62, 0.22);
    }

    return exhaustTips;
  }

  // Wspólny generator spojlerów (w tym niski M3, ducktail, GT, łuk Supry, dwupłat RX-7, gigant Evo II)
  function addCarSpoiler(root, v, mats) {
    const rearZ = -v.length * 0.5;
    const rw = v.width * v.rearWidthScale;
    const hw = rw * 0.5;
    const topY = v.trunkHeight + 0.005;

    if (v.spoilerStyle === 'm3_low') {
      [-0.56, 0.56].forEach(function (sx) {
        addBox(root, 0.048, 0.085, 0.13, mats.body, sx, topY + 0.04, rearZ + 0.17);
      });
      addBox(root, rw * 0.84, 0.034, 0.16, mats.body, 0, topY + 0.085, rearZ + 0.16, 0.05);
    } else if (v.spoilerStyle === 'lip' || v.spoilerStyle === 'subtle_lip') {
      addBox(root, rw * 0.84, 0.038, 0.11, v.spoilerStyle === 'lip' ? mats.body : mats.trim, 0, topY + 0.018, rearZ + 0.14);
    } else if (v.spoilerStyle === 'ducktail') {
      addBox(root, rw * 0.86, 0.088, 0.18, mats.body, 0, topY + 0.038, rearZ + 0.13, 0.34);
    } else if (v.spoilerStyle === 'gt_wing' || v.spoilerStyle === 'drift_wing') {
      const wingH = v.spoilerStyle === 'gt_wing' ? 0.30 : 0.24;
      const wingMat = v.spoilerStyle === 'gt_wing' ? mats.carbon : mats.body;
      [-0.44, 0.44].forEach(function (sx) {
        addBox(root, 0.028, wingH, 0.14, mats.trim, sx, topY + wingH * 0.5, rearZ + 0.21);
      });
      addBox(root, rw * 0.96, 0.035, 0.26, wingMat, 0, topY + wingH, rearZ + 0.18, 0.09);
      [-1, 1].forEach(function (side) {
        addBox(root, 0.024, 0.17, 0.31, mats.trim, side * (rw * 0.48), topY + wingH, rearZ + 0.18);
      });
    } else if (v.spoilerStyle === 'supra_hoop') {
      const wingH = 0.31;
      [-1, 1].forEach(function (side) {
        const leg = addBox(root, 0.09, wingH, 0.22, mats.body, side * (hw - 0.15), topY + wingH * 0.48, rearZ + 0.22);
        leg.rotation.z = side * 0.18;
      });
      addBox(root, rw * 0.88, 0.058, 0.23, mats.body, 0, topY + wingH - 0.01, rearZ + 0.20, 0.05);
    } else if (v.spoilerStyle === 'rx7_dual') {
      // Podwójne tylne skrzydło Mazdy RX-7 FD3S (Spirit R / GT)
      const wingH = 0.22;
      [-1, 1].forEach(function (side) {
        addBox(root, 0.06, wingH, 0.22, mats.body, side * (hw - 0.18), topY + wingH * 0.5, rearZ + 0.21);
      });
      addBox(root, rw * 0.88, 0.036, 0.20, mats.body, 0, topY + wingH, rearZ + 0.19, 0.07);
      addBox(root, rw * 0.84, 0.026, 0.13, mats.carbon, 0, topY + wingH - 0.075, rearZ + 0.22, 0.11);
    } else if (v.spoilerStyle === 'evo2_giant') {
      // Gigantyczny wysoki spojler Mercedesa 190E 2.5-16 Evo II z regulowaną lotką i dolnym lipem
      const wingH = 0.42;
      [-1, 1].forEach(function (side) {
        addBox(root, 0.065, wingH, 0.26, mats.body, side * (hw - 0.11), topY + wingH * 0.48, rearZ + 0.20);
      });
      // Główny masywny płat górny
      addBox(root, rw * 0.94, 0.052, 0.25, mats.body, 0, topY + wingH, rearZ + 0.18, 0.08);
      // Czarna regulowana lotka (Gurney flap) na tylnej krawędzi
      addBox(root, rw * 0.92, 0.042, 0.06, mats.trim, 0, topY + wingH + 0.032, rearZ + 0.06, 0.35);
      // Druga lotka na samej klapie bagażnika
      addBox(root, rw * 0.88, 0.042, 0.14, mats.trim, 0, topY + 0.025, rearZ + 0.12, 0.20);
    }
  }

  // Udostępniamy narzędzia dla Części 2
  DG._CarUtils = {
    addBox: addBox,
    addBeamBetween: addBeamBetween,
    beginLowerBodyShape: beginLowerBodyShape,
    addProjectorHeadlight: addProjectorHeadlight,
    addSculptedFrontBumper: addSculptedFrontBumper,
    addRearDiffuserAndExhaust: addRearDiffuserAndExhaust,
    addCarSpoiler: addCarSpoiler
  };

  // =========================================================
  // KOŁA DEEP-DISH Z WENTYLOWANYMI TARCZAMI I ZACISKAMI
  // =========================================================
  function buildWheel(radius, width, rimStyle, rimMat, caliperColor, isFront, isLeft) {
    const steerPivot = new THREE.Group();
    const spinMesh = new THREE.Group();
    steerPivot.add(spinMesh);

    const outerSide = isLeft ? 1 : -1;

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x131519, roughness: 0.90, metalness: 0.04 });
    const chromeLipMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6ebf2, metalness: 0.96, roughness: 0.08, clearcoat: 1.0, envMapIntensity: 1.65
    });
    const barrelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.55, roughness: 0.45 });
    const rotorSideMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.90, roughness: 0.28 });
    const rotorFaceMat = new THREE.MeshStandardMaterial({
      map: getRotorTexture(),
      metalness: 0.88,
      roughness: 0.24
    });
    const caliperMat = new THREE.MeshPhysicalMaterial({
      color: caliperColor || 0xc81e2b, metalness: 0.48, roughness: 0.26, clearcoat: 0.95
    });

    // Opona z zaokrąglonymi barkami
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.90, 28);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinMesh.add(tire);

    const shoulderGeo = new THREE.TorusGeometry(radius * 0.84, radius * 0.155, 10, 28);
    shoulderGeo.rotateY(Math.PI / 2);
    [-1, 1].forEach(function (s) {
      const sh = new THREE.Mesh(shoulderGeo, tireMat);
      sh.position.x = s * (width * 0.34);
      spinMesh.add(sh);
    });

    // Bęben felgi + głęboki polerowany rant (Deep Dish)
    const rimRadius = radius * 0.70;
    const innerBarrelGeo = new THREE.CylinderGeometry(rimRadius * 0.96, rimRadius * 0.96, width * 0.86, 24, 1, true);
    innerBarrelGeo.rotateZ(Math.PI / 2);
    spinMesh.add(new THREE.Mesh(innerBarrelGeo, barrelDarkMat));

    const outerDishGeo = new THREE.CylinderGeometry(rimRadius * 0.98, rimRadius * 0.94, width * 0.30, 24, 1, true);
    outerDishGeo.rotateZ(Math.PI / 2);
    const outerDish = new THREE.Mesh(outerDishGeo, chromeLipMat);
    outerDish.position.x = outerSide * (width * 0.31);
    spinMesh.add(outerDish);

    const lipGeo = new THREE.TorusGeometry(rimRadius * 0.98, 0.016, 10, 28);
    lipGeo.rotateY(Math.PI / 2);
    const lip = new THREE.Mesh(lipGeo, chromeLipMat);
    lip.position.x = outerSide * (width * 0.45);
    spinMesh.add(lip);

    // Cofnięta piasta i 5 śrub mocujących
    const spokeX = outerSide * (width * 0.19);
    const hubGeo = new THREE.CylinderGeometry(rimRadius * 0.25, rimRadius * 0.28, width * 0.16, 16);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.x = spokeX + outerSide * 0.015;
    spinMesh.add(hub);

    const lugGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.025, 6);
    lugGeo.rotateZ(Math.PI / 2);
    for (let l = 0; l < 5; l++) {
      const la = (l / 5) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, chromeLipMat);
      lug.position.set(spokeX + outerSide * 0.042, Math.cos(la) * (rimRadius * 0.15), Math.sin(la) * (rimRadius * 0.15));
      spinMesh.add(lug);
    }

    // Wzór ramion felgi
    let spokeCount = 5;
    let spokeThick = 0.030;
    let split = false;
    if (rimStyle === 'six_spoke_jdm') { spokeCount = 6; spokeThick = 0.034; }
    else if (rimStyle === 'evo2_six') { spokeCount = 6; spokeThick = 0.046; }
    else if (rimStyle === 'mesh') { spokeCount = 9; spokeThick = 0.014; split = true; }
    else if (rimStyle === 'concave_ten') { spokeCount = 10; spokeThick = 0.018; }
    else if (rimStyle === 'split_spoke' || rimStyle === 'twin_five') { spokeCount = 5; spokeThick = 0.018; split = true; }
    else if (rimStyle === 'deep_five') { spokeCount = 5; spokeThick = 0.040; }

    const spokeLen = rimRadius * 0.88;
    for (let i = 0; i < spokeCount; i++) {
      const baseAngle = (i / spokeCount) * Math.PI * 2;
      const offsets = split ? [-0.13, 0.13] : [0];
      for (let j = 0; j < offsets.length; j++) {
        const angle = baseAngle + offsets[j];
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, spokeLen, spokeThick), rimMat);
        spoke.position.set(spokeX, Math.cos(angle) * (spokeLen * 0.46), Math.sin(angle) * (spokeLen * 0.46));
        spoke.rotation.x = angle;
        spinMesh.add(spoke);
      }
    }

    // Wentylowana, nawiercana tarcza hamulcowa (widoczna między szprychami)
    const rotorRadius = rimRadius * 0.78;
    const rotorGeo = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.026, 24);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotor = new THREE.Mesh(rotorGeo, [rotorSideMat, rotorFaceMat, rotorFaceMat]);
    rotor.position.x = outerSide * (width * 0.04);
    spinMesh.add(rotor);

    // Wyraźny, kolorowy zacisk hamulcowy (przypięty do zwrotnicy steerPivot!)
    const calZ = isFront ? -rotorRadius * 0.56 : rotorRadius * 0.56;
    const calBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, rotorRadius * 0.58, rotorRadius * 0.35), caliperMat);
    calBody.position.set(outerSide * (width * 0.075), 0.03, calZ);
    steerPivot.add(calBody);

    return { steerPivot: steerPivot, spinMesh: spinMesh };
  }

  // =========================================================
  // DEDYKOWANY KOKPIT FPP (AKTYWOWANY WYŁĄCZNIE KLAWISZEM "C")
  // =========================================================
  function buildFppCockpit(chassis, v, bodyMat, trimMat, darkMat, chromeMat) {
    const fppGroup = new THREE.Group();
    fppGroup.visible = false;

    const driverX = 0.34;
    const floorY = 0.28;
    const dashFrontEdgeZ = 0.55;
    const dashDepth = 0.28;
    const dashCenterZ = dashFrontEdgeZ + dashDepth * 0.5;
    const dashTopY = 0.95;

    const dashLeatherMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.80, metalness: 0.06 });
    const dashTrimMat = new THREE.MeshStandardMaterial({ color: 0x2e3440, metalness: 0.58, roughness: 0.36 });
    const alcantaraMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.86 });
    const spokeMetalMat = new THREE.MeshStandardMaterial({ color: 0x454d5a, metalness: 0.82, roughness: 0.28 });

    addBox(fppGroup, v.width * 0.84, 0.26, dashDepth, dashLeatherMat, 0, dashTopY - 0.13, dashCenterZ, 0, 0, 0, false);
    addBox(fppGroup, v.width * 0.78, 0.025, 0.018, dashTrimMat, 0, dashTopY - 0.08, dashFrontEdgeZ - 0.008, 0, 0, 0, false);
    addBox(fppGroup, v.width * 0.86, 0.44, 0.06, darkMat, 0, floorY + 0.22, dashCenterZ + 0.12, 0, 0, 0, false);

    [-1, 1].forEach(function (side) {
      addBox(fppGroup, 0.08, 0.62, 1.45, dashLeatherMat, side * (v.width * 0.42), floorY + 0.34, 0.12, 0, 0, 0, false);
      addBox(fppGroup, 0.05, 0.03, 1.30, dashTrimMat, side * (v.width * 0.39), floorY + 0.56, 0.12, 0, 0, 0, false);
    });

    const binnacleW = 0.40;
    const binnacleH = 0.125;
    const binnacleD = 0.18;
    const binnacleZ = dashFrontEdgeZ + 0.10;
    const binnacleY = dashTopY + binnacleH * 0.5 - 0.008;

    addBox(fppGroup, binnacleW, 0.022, binnacleD, dashLeatherMat, driverX, dashTopY + binnacleH, binnacleZ, 0, 0, 0, false);
    addBox(fppGroup, 0.022, binnacleH, binnacleD, dashLeatherMat, driverX + binnacleW * 0.5 - 0.011, binnacleY, binnacleZ, 0, 0, 0, false);
    addBox(fppGroup, 0.022, binnacleH, binnacleD, dashLeatherMat, driverX - binnacleW * 0.5 + 0.011, binnacleY, binnacleZ, 0, 0, 0, false);
    addBox(fppGroup, binnacleW - 0.03, binnacleH, 0.02, darkMat, driverX, binnacleY, binnacleZ + 0.05, 0, 0, 0, false);

    if (!sharedTachTex) sharedTachTex = createGaugeDialTexture(true);
    if (!sharedSpeedoTex) sharedSpeedoTex = createGaugeDialTexture(false);

    const dialGeo = new THREE.CircleGeometry(0.050, 24);
    const dialRingGeo = new THREE.TorusGeometry(0.052, 0.0055, 8, 24);
    [
      { dx: 0.074, tex: sharedTachTex },
      { dx: -0.074, tex: sharedSpeedoTex }
    ].forEach(function (d) {
      const dialMat = new THREE.MeshStandardMaterial({
        map: d.tex,
        emissiveMap: d.tex,
        emissive: new THREE.Color(0xffb478),
        emissiveIntensity: 0.90,
        roughness: 0.35
      });
      const dial = new THREE.Mesh(dialGeo, dialMat);
      dial.rotation.y = Math.PI;
      dial.position.set(driverX + d.dx, binnacleY - 0.004, binnacleZ + 0.035);
      fppGroup.add(dial);

      const ring = new THREE.Mesh(dialRingGeo, chromeMat);
      ring.position.set(driverX + d.dx, binnacleY - 0.004, binnacleZ + 0.030);
      fppGroup.add(ring);
    });

    const wheelY = 0.92;
    const wheelZ = 0.28;
    const tiltRad = THREE.MathUtils.degToRad(25);

    const colStart = new THREE.Vector3(driverX, dashTopY - 0.09, dashFrontEdgeZ + 0.02);
    const colEnd = new THREE.Vector3(driverX, wheelY, wheelZ + 0.03);
    addBeamBetween(fppGroup, colStart, colEnd, 0.082, 0.082, trimMat, false);
    addBox(fppGroup, 0.22, 0.013, 0.015, trimMat, driverX, wheelY - 0.01, wheelZ + 0.06, 0, 0, 0, false);

    const steeringMount = new THREE.Group();
    steeringMount.position.set(driverX, wheelY, wheelZ);
    steeringMount.rotation.x = tiltRad;
    fppGroup.add(steeringMount);

    const steeringWheel = new THREE.Group();
    steeringMount.add(steeringWheel);

    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.017, 12, 32), alcantaraMat));

    const topStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.020, 0.036, 0.036),
      new THREE.MeshStandardMaterial({ color: 0xe69a28, roughness: 0.42 })
    );
    topStripe.position.set(0, 0.148, 0);
    steeringWheel.add(topStripe);

    const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.040, 18), alcantaraMat);
    centerHub.rotation.x = Math.PI / 2;
    centerHub.position.z = 0.024;
    steeringWheel.add(centerHub);

    const hornCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 14), chromeMat);
    hornCap.rotation.x = Math.PI / 2;
    hornCap.position.z = 0.002;
    steeringWheel.add(hornCap);

    addBox(steeringWheel, 0.278, 0.024, 0.014, spokeMetalMat, 0, -0.006, 0.015, 0, 0, 0, false);
    addBox(steeringWheel, 0.026, 0.140, 0.014, spokeMetalMat, 0, -0.072, 0.015, 0, 0, 0, false);

    addBox(fppGroup, 0.24, 0.24, 1.05, dashLeatherMat, 0, floorY + 0.16, 0.12, 0, 0, 0, false);
    addBox(fppGroup, 0.18, 0.016, 0.44, dashTrimMat, 0, floorY + 0.285, 0.34, 0, 0, 0, false);

    const shifterBase = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.07, 10), alcantaraMat);
    shifterBase.position.set(-0.02, floorY + 0.315, 0.36);
    fppGroup.add(shifterBase);

    const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.18, 8), chromeMat);
    shifterStick.position.set(-0.02, floorY + 0.40, 0.35);
    shifterStick.rotation.x = -0.08;
    fppGroup.add(shifterStick);

    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), alcantaraMat);
    shiftKnob.position.set(-0.02, floorY + 0.495, 0.34);
    fppGroup.add(shiftKnob);

    const hydroLever = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.34, 8), chromeMat);
    hydroLever.position.set(0.085, floorY + 0.45, 0.24);
    hydroLever.rotation.x = -0.16;
    fppGroup.add(hydroLever);

    const hydroGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xb81d26, roughness: 0.48 })
    );
    hydroGrip.position.set(0.085, floorY + 0.59, 0.215);
    hydroGrip.rotation.x = -0.16;
    fppGroup.add(hydroGrip);

    const topY = 1.42;
    const baseZ = 0.78;
    const topZ = 0.24;
    [-1, 1].forEach(function (side) {
      const p1 = new THREE.Vector3(side * (v.width * 0.42), dashTopY - 0.02, baseZ);
      const p2 = new THREE.Vector3(side * (v.width * 0.34), topY, topZ);
      addBeamBetween(fppGroup, p1, p2, 0.048, 0.056, trimMat, false);
    });
    addBox(fppGroup, v.width * 0.74, 0.05, 0.14, trimMat, 0, topY, topZ, 0, 0, 0, false);
    addBox(fppGroup, 0.02, 0.07, 0.02, trimMat, 0, topY - 0.05, topZ + 0.02, 0, 0, 0, false);
    addBox(fppGroup, 0.20, 0.055, 0.022, trimMat, 0, topY - 0.09, topZ + 0.01, 0, 0, 0, false);

    const hoodStartZ = 0.80;
    const hoodEndZ = v.length * 0.5 - 0.06;
    const hoodLen = Math.max(1.0, hoodEndZ - hoodStartZ);
    const hoodSlope = Math.atan2(0.14, hoodLen);
    addBox(fppGroup, v.width * 0.88, 0.05, hoodLen, bodyMat, 0, 0.88, (hoodStartZ + hoodEndZ) * 0.5, hoodSlope, 0, 0, false);

    if (v.hoodStyle === 'powerdome_big' || v.hoodStyle === 'powerdome_soft') {
      const domeH = v.hoodStyle === 'powerdome_big' ? 0.065 : 0.04;
      addBox(fppGroup, 0.56, domeH, hoodLen * 0.72, bodyMat, 0, 0.91, (hoodStartZ + hoodEndZ) * 0.5 - 0.05, hoodSlope, 0, 0, false);
    }

    [0.24, -0.22].forEach(function (wx) {
      addBox(fppGroup, 0.42, 0.013, 0.016, trimMat, wx, 0.96, 0.82, 0, 0.09, -0.05, false);
    });

    [-1, 1].forEach(function (side) {
      addBox(fppGroup, 0.16, 0.085, 0.09, bodyMat, side * (v.width * 0.50), 0.97, 0.62, 0, 0, 0, false);
      addBox(fppGroup, 0.13, 0.065, 0.012, chromeMat, side * (v.width * 0.50), 0.97, 0.57, 0, 0, 0, false);
    });

    chassis.add(fppGroup);

    const cockpitAnchor = new THREE.Vector3(driverX, 1.15, -0.15);
    return { fppGroup: fppGroup, steeringWheel: steeringWheel, cockpitAnchor: cockpitAnchor };
  }

  // =========================================================
  // PROFILE BOCZNE (THREE.Shape + bezierCurveTo) I DETALE: AUTA 1 – 6
  // =========================================================

  // 1. BMW E36 COUPE — Ostra, klinowata sylwetka lat 90.
  DG._CarBuilders.lowerProfiles.e36 = function (v) {
    const b = beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.12);
    s.bezierCurveTo(b.fz + 0.01, v.noseHeight - bs - 0.08, b.fz - 0.01, v.noseHeight - bs - 0.01, b.fz - 0.07, v.noseHeight - bs);
    // Długa, płaska maska lekko wznosząca się do podszybia
    s.bezierCurveTo(b.fz - 0.55, v.noseHeight - bs + 0.06, v.cabFrontZ + 0.35, v.beltHeight - bs - 0.01, v.cabFrontZ, v.beltHeight - bs);
    // Ostra pozioma linia boczna i prosty kanciasty bagażnik
    s.lineTo(v.cabRearZ, v.beltHeight - bs + 0.01);
    s.lineTo(b.rz + 0.06, v.trunkHeight - bs);
    s.bezierCurveTo(b.rz, v.trunkHeight - bs - 0.02, b.rz - 0.01, b.sillY + 0.25, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  DG._CarBuilders.cabinProfiles.e36 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.16, y0 + 0.18, v.roofFrontZ + 0.14, y1 - 0.06, v.roofFrontZ, y1);
    s.bezierCurveTo((v.roofFrontZ + v.roofRearZ) * 0.5, y1 + 0.025, v.roofRearZ + 0.25, y1 + 0.015, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.16, y1 - 0.06, v.cabRearZ + 0.15, y0 + 0.16, v.cabRearZ, y0);
    s.closePath();
    return s;
  };

  DG._CarBuilders.fronts.e36 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.105;
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.46, intercooler: true, splitterDepth: 0.13 });

    const kW = 0.165;
    const kH = 0.095;
    [-1, 1].forEach(function (side) {
      const kx = side * (kW * 0.5 + 0.026);
      addBox(root, kW + 0.024, kH + 0.024, 0.045, mats.chrome, kx, lightY, frontZ - 0.01);
      addBox(root, kW - 0.01, kH - 0.01, 0.052, mats.trim, kx, lightY, frontZ - 0.005);
      for (let s = -2; s <= 2; s++) {
        addBox(root, 0.01, kH - 0.014, 0.060, mats.chrome, kx + s * 0.028, lightY, frontZ - 0.002, 0, 0, 0, false);
      }
      // Prostokątne lampy pod wspólnym przezroczystym kloszem + pomarańczowy kierunkowskaz
      addProjectorHeadlight(root, side * (hw - 0.27), lightY, frontZ - 0.016, 0.34, 0.115, mats, { pods: 2, angelEyes: false });
      addBox(root, 0.072, 0.11, 0.06, mats.amber, side * (hw - 0.065), lightY, frontZ - 0.032);
    });
  };

  DG._CarBuilders.rears.e36 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.135;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.28);
      addBox(root, 0.41, 0.13, 0.045, mats.brake, lx, lightY, rearZ + 0.005);
      addBox(root, 0.15, 0.048, 0.05, mats.reverse, lx - side * 0.10, lightY + 0.028, rearZ);
      addBox(root, 0.42, 0.135, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.018, 0, 0, 0, false);
    });
    addCarSpoiler(root, v, mats);
    return addRearDiffuserAndExhaust(root, v, mats);
  };

  // 2. BMW E39 SEDAN — Masywny, miękki 4-drzwiowy sedan
  DG._CarBuilders.lowerProfiles.e39 = function (v) {
    const b = beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.14);
    s.bezierCurveTo(b.fz + 0.02, v.noseHeight - bs - 0.10, b.fz - 0.04, v.noseHeight - bs, b.fz - 0.14, v.noseHeight - bs + 0.01);
    s.bezierCurveTo(b.fz - 0.65, v.noseHeight - bs + 0.09, v.cabFrontZ + 0.40, v.beltHeight - bs, v.cabFrontZ, v.beltHeight - bs);
    s.bezierCurveTo(0, v.beltHeight - bs + 0.015, v.cabRearZ + 0.35, v.beltHeight - bs + 0.015, v.cabRearZ, v.beltHeight - bs + 0.01);
    s.bezierCurveTo(v.cabRearZ - 0.35, v.trunkHeight - bs + 0.015, b.rz + 0.15, v.trunkHeight - bs + 0.01, b.rz + 0.05, v.trunkHeight - bs - 0.03);
    s.bezierCurveTo(b.rz - 0.01, v.trunkHeight - bs - 0.12, b.rz - 0.01, b.sillY + 0.24, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  DG._CarBuilders.cabinProfiles.e39 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.18, y0 + 0.22, v.roofFrontZ + 0.20, y1 - 0.05, v.roofFrontZ, y1);
    s.bezierCurveTo(0.0, y1 + 0.045, v.roofRearZ + 0.35, y1 + 0.035, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.18, y1 - 0.06, v.cabRearZ + 0.16, y0 + 0.20, v.cabRearZ, y0);
    s.closePath();
    return s;
  };

  DG._CarBuilders.fronts.e39 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.10;
    const intakeY = v.groundClearance + 0.14;
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.48, intercooler: false, splitterDepth: 0.11 });

    const kW = 0.245;
    const kH = 0.145;
    [-1, 1].forEach(function (side) {
      const kx = side * (kW * 0.5 + 0.028);
      addBox(root, kW + 0.032, kH + 0.032, 0.048, mats.chrome, kx, lightY, frontZ - 0.012);
      addBox(root, kW - 0.01, kH - 0.01, 0.054, mats.trim, kx, lightY, frontZ - 0.007);
      for (let s = -2; s <= 2; s++) {
        addBox(root, 0.011, kH - 0.016, 0.062, mats.chrome, kx + s * 0.038, lightY, frontZ - 0.004, 0, 0, 0, false);
      }
      // Podwójne okrągłe ringi Angel Eyes pod przezroczystym kloszem
      addProjectorHeadlight(root, side * (hw - 0.29), lightY + 0.005, frontZ - 0.018, 0.37, 0.135, mats, { pods: 2, angelEyes: true, rotY: -side * 0.07 });
      addBox(root, 0.07, 0.11, 0.06, mats.amber, side * (hw - 0.075), lightY + 0.005, frontZ - 0.038);
      // Okrągłe halogeny w zderzaku M5
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16), mats.headlight);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(side * (hw - 0.26), intakeY, frontZ + 0.015);
      root.add(fog);
    });
  };

  DG._CarBuilders.rears.e39 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.14;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.30);
      addBox(root, 0.44, 0.135, 0.045, mats.brake, lx, lightY, rearZ + 0.006);
      // Poziome paski Celis LED E39 facelift
      addBox(root, 0.40, 0.018, 0.052, mats.tailRun, lx, lightY + 0.032, rearZ + 0.002, 0, 0, 0, false);
      addBox(root, 0.40, 0.018, 0.052, mats.tailRun, lx, lightY - 0.032, rearZ + 0.002, 0, 0, 0, false);
      addBox(root, 0.16, 0.042, 0.052, mats.reverse, lx - side * 0.11, lightY + 0.002, rearZ + 0.001);
      addBox(root, 0.45, 0.14, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.016, 0, 0, 0, false);
    });
    addCarSpoiler(root, v, mats);
    return addRearDiffuserAndExhaust(root, v, mats);
  };

  // 3. BMW E46 COUPE — Muskularne błotniki, zderzak M-Pakiet i wcięcie w lampach
  DG._CarBuilders.lowerProfiles.e46 = function (v) {
    const b = beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.14);
    s.bezierCurveTo(b.fz + 0.02, v.noseHeight - bs - 0.08, b.fz - 0.03, v.noseHeight - bs, b.fz - 0.12, v.noseHeight - bs + 0.01);
    s.bezierCurveTo(b.fz - 0.58, v.noseHeight - bs + 0.09, v.cabFrontZ + 0.36, v.beltHeight - bs, v.cabFrontZ, v.beltHeight - bs);
    s.lineTo(v.cabRearZ, v.beltHeight - bs + 0.01);
    s.bezierCurveTo(v.cabRearZ - 0.25, v.trunkHeight - bs + 0.01, b.rz + 0.12, v.trunkHeight - bs + 0.01, b.rz + 0.04, v.trunkHeight - bs - 0.02);
    s.bezierCurveTo(b.rz - 0.01, v.trunkHeight - bs - 0.12, b.rz - 0.01, b.sillY + 0.22, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  DG._CarBuilders.cabinProfiles.e46 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.20, y0 + 0.20, v.roofFrontZ + 0.18, y1 - 0.05, v.roofFrontZ, y1);
    s.bezierCurveTo((v.roofFrontZ + v.roofRearZ) * 0.5, y1 + 0.04, v.roofRearZ + 0.28, y1 + 0.03, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.22, y1 - 0.06, v.cabRearZ + 0.18, y0 + 0.16, v.cabRearZ, y0);
    s.closePath();
    return s;
  };

  DG._CarBuilders.fronts.e46 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.105;
    const intakeY = v.groundClearance + 0.14;
    // Duży centralny wlot M-Pakiet + halogeny
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.58, intercooler: true, splitterDepth: 0.16 });

    const kW = 0.225;
    const kH = 0.135;
    [-1, 1].forEach(function (side) {
      const kx = side * (kW * 0.5 + 0.028);
      addBox(root, kW + 0.028, kH + 0.028, 0.048, mats.chrome, kx, lightY, frontZ - 0.012);
      addBox(root, kW - 0.01, kH - 0.01, 0.054, mats.trim, kx, lightY, frontZ - 0.007);
      for (let s = -2; s <= 2; s++) {
        addBox(root, 0.011, kH - 0.015, 0.062, mats.chrome, kx + s * 0.036, lightY, frontZ - 0.004, 0, 0, 0, false);
      }
      addProjectorHeadlight(root, side * (hw - 0.29), lightY + 0.005, frontZ - 0.018, 0.36, 0.13, mats, { pods: 2, angelEyes: true, rotY: -side * 0.07 });
      // Charakterystyczne półokrągłe wcięcie od dołu w przednich lampach E46!
      addBox(root, 0.135, 0.042, 0.055, mats.body, side * (hw - 0.29), lightY - 0.052, frontZ + 0.008);
      addBox(root, 0.072, 0.11, 0.06, mats.amber, side * (hw - 0.07), lightY + 0.005, frontZ - 0.036);
      // Okrągłe halogeny M-Pakiet w bocznych wlotach
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16), mats.headlight);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(side * (hw - 0.20), intakeY + 0.01, frontZ + 0.014);
      root.add(fog);
    });
  };

  DG._CarBuilders.rears.e46 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.14;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.29);
      addBox(root, 0.42, 0.13, 0.045, mats.brake, lx, lightY, rearZ + 0.006);
      addBox(root, 0.15, 0.046, 0.052, mats.reverse, lx - side * 0.10, lightY + 0.025, rearZ + 0.001);
      addBox(root, 0.43, 0.135, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.016, 0, 0, 0, false);
    });
    addCarSpoiler(root, v, mats);
    return addRearDiffuserAndExhaust(root, v, mats);
  };

  // 4. BMW F32 (SERIA 4 COUPE) — Płynna linia dachu Fastback + wąskie LED-y
  DG._CarBuilders.lowerProfiles.f32 = function (v) {
    const b = beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.13);
    s.bezierCurveTo(b.fz + 0.02, v.noseHeight - bs - 0.09, b.fz - 0.03, v.noseHeight - bs - 0.02, b.fz - 0.14, v.noseHeight - bs);
    // Długa, nisko schodząca opływowa maska F32
    s.bezierCurveTo(b.fz - 0.65, v.noseHeight - bs + 0.09, v.cabFrontZ + 0.42, v.beltHeight - bs - 0.01, v.cabFrontZ, v.beltHeight - bs);
    // Lekko wznosząca się linia boczna ku sportowemu tyłowi
    s.bezierCurveTo(0, v.beltHeight - bs + 0.015, v.cabRearZ + 0.45, v.trunkHeight - bs - 0.01, b.rz + 0.08, v.trunkHeight - bs);
    s.bezierCurveTo(b.rz, v.trunkHeight - bs - 0.04, b.rz - 0.01, b.sillY + 0.24, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  DG._CarBuilders.cabinProfiles.f32 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0 + 0.02);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.24, y0 + 0.20, v.roofFrontZ + 0.22, y1 - 0.04, v.roofFrontZ, y1);
    // Płynny, nieprzerwany łuk fastback opadający aż na koniec klapy!
    s.bezierCurveTo(v.roofRearZ + 0.25, y1 + 0.045, v.roofRearZ - 0.35, y1 - 0.04, v.cabRearZ, y0 + 0.02);
    s.closePath();
    return s;
  };

  DG._CarBuilders.fronts.f32 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.095;
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.50, intercooler: true, splitterDepth: 0.16 });

    const kW = 0.29;
    const kH = 0.125;
    [-1, 1].forEach(function (side) {
      const kx = side * (kW * 0.5 + 0.022);
      addBox(root, kW + 0.026, kH + 0.026, 0.048, mats.chrome, kx, lightY, frontZ - 0.012);
      addBox(root, kW - 0.01, kH - 0.01, 0.054, mats.trim, kx, lightY, frontZ - 0.007);
      for (let s = -3; s <= 3; s++) {
        addBox(root, 0.01, kH - 0.014, 0.062, mats.chrome, kx + s * 0.036, lightY, frontZ - 0.004, 0, 0, 0, false);
      }
      // Szerokie nerki stykające się bezpośrednio z wąskimi LED-ami!
      const lx = side * (kW + 0.025 + 0.21);
      addProjectorHeadlight(root, lx, lightY + 0.005, frontZ - 0.018, 0.43, 0.088, mats, {
        pods: 2, angelEyes: true, ledStrip: true, side: side, rotY: -side * 0.09, rotZ: -side * 0.04
      });
    });
  };

  DG._CarBuilders.rears.f32 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.135;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.31);
      addBox(root, 0.46, 0.082, 0.045, mats.trim, lx, lightY, rearZ + 0.006);
      // L-kształtne paski LED BMW serii 4
      addBox(root, 0.44, 0.024, 0.052, mats.brake, lx, lightY + 0.022, rearZ + 0.002, 0, 0, 0, false);
      addBox(root, 0.30, 0.022, 0.052, mats.tailRun, lx + side * 0.07, lightY - 0.020, rearZ + 0.002, 0, 0, 0, false);
      addBox(root, 0.14, 0.022, 0.052, mats.reverse, lx - side * 0.13, lightY - 0.020, rearZ + 0.002);
      addBox(root, 0.48, 0.092, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.016, 0, 0, 0, false);
    });
    addCarSpoiler(root, v, mats);
    return addRearDiffuserAndExhaust(root, v, mats);
  };

  // Nowoczesne przetłoczenia boczne i płetwa rekina dla F32 i F82
  DG._CarBuilders.extras.f32 = function (root, v, mats) {
    const hw = v.width * 0.5;
    [-1, 1].forEach(function (side) {
      addBox(root, 0.022, 0.028, 1.55, mats.body, side * (hw - 0.008), v.beltHeight - 0.15, -0.05, 0.03, 0, 0, false);
    });
    addBox(root, 0.032, 0.06, 0.15, mats.body, 0, v.roofHeight + 0.04, v.roofRearZ + 0.15, -0.22);
  };

  // 5. BMW F82 M4 — Widebody, Power Dome, karbonowy dach, pionowe wloty i GT Wing
  DG._CarBuilders.lowerProfiles.f82 = DG._CarBuilders.lowerProfiles.f32;
  DG._CarBuilders.cabinProfiles.f82 = DG._CarBuilders.cabinProfiles.f32;

  DG._CarBuilders.fronts.f82 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.095;
    const intakeY = v.groundClearance + 0.14;
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.52, intercooler: true, splitterDepth: 0.22 });

    const kW = 0.30;
    const kH = 0.13;
    [-1, 1].forEach(function (side) {
      const kx = side * (kW * 0.5 + 0.022);
      // Czarne nerki M-Performance
      addBox(root, kW + 0.026, kH + 0.026, 0.048, mats.trim, kx, lightY, frontZ - 0.012);
      for (let s = -3; s <= 3; s++) {
        addBox(root, 0.01, kH - 0.014, 0.062, mats.trim, kx + s * 0.036, lightY, frontZ - 0.004, 0, 0, 0, false);
      }
      const lx = side * (kW + 0.025 + 0.21);
      addProjectorHeadlight(root, lx, lightY + 0.005, frontZ - 0.018, 0.43, 0.088, mats, {
        pods: 2, angelEyes: true, ledStrip: true, side: side, rotY: -side * 0.09, rotZ: -side * 0.04
      });
      // Agresywne pionowe wloty boczne (kły) w zderzaku F82 M4
      addBox(root, 0.044, 0.22, 0.10, mats.body, side * (hw - 0.36), intakeY + 0.01, frontZ + 0.012, 0, 0, side * 0.22);
      addBox(root, 0.038, 0.19, 0.09, mats.trim, side * (hw - 0.09), intakeY + 0.01, frontZ - 0.005, 0, 0, -side * 0.14);
    });
  };

  DG._CarBuilders.rears.f82 = DG._CarBuilders.rears.f32;
  DG._CarBuilders.extras.f82 = function (root, v, mats) {
    const hw = v.width * 0.5;
    [-1, 1].forEach(function (side) {
      // Skrzela M na przednich błotnikach
      addBox(root, 0.025, 0.14, 0.08, mats.trim, side * (hw - 0.01), v.beltHeight - 0.22, v.cabFrontZ + 0.16, 0, 0, 0, false);
    });
    addBox(root, 0.032, 0.06, 0.15, mats.carbon, 0, v.roofHeight + 0.04, v.roofRearZ + 0.15, -0.22);
  };

  // 6. LEXUS IS200 / ALTEZZA — Krótki sedan, ostry nos i okrągłe lampy Altezza
  DG._CarBuilders.lowerProfiles.is200 = function (v) {
    const b = beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.12);
    // Ostro ścięty sportowy przód
    s.bezierCurveTo(b.fz + 0.01, v.noseHeight - bs - 0.06, b.fz - 0.02, v.noseHeight - bs, b.fz - 0.10, v.noseHeight - bs);
    s.bezierCurveTo(b.fz - 0.50, v.noseHeight - bs + 0.10, v.cabFrontZ + 0.30, v.beltHeight - bs, v.cabFrontZ, v.beltHeight - bs);
    s.lineTo(v.cabRearZ, v.beltHeight - bs + 0.02);
    // Bardzo krótki, zadarty tył Altezza!
    s.lineTo(b.rz + 0.05, v.trunkHeight - bs);
    s.bezierCurveTo(b.rz, v.trunkHeight - bs - 0.04, b.rz - 0.01, b.sillY + 0.22, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  DG._CarBuilders.cabinProfiles.is200 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.16, y0 + 0.20, v.roofFrontZ + 0.14, y1 - 0.05, v.roofFrontZ, y1);
    s.bezierCurveTo(-0.35, y1 + 0.035, v.roofRearZ + 0.30, y1 + 0.025, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.14, y1 - 0.06, v.cabRearZ + 0.12, y0 + 0.20, v.cabRearZ, y0);
    s.closePath();
    return s;
  };

  DG._CarBuilders.fronts.is200 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.10;
    const intakeY = v.groundClearance + 0.14;
    addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.46, intercooler: true, splitterDepth: 0.14 });

    // Wąski grill z poziomymi chromowanymi żebrami
    addBox(root, 0.54, 0.12, 0.048, mats.trim, 0, lightY, frontZ - 0.012);
    [-0.032, 0.0, 0.032].forEach(function (dy) {
      addBox(root, 0.50, 0.013, 0.060, mats.chrome, 0, lightY + dy, frontZ - 0.006, 0, 0, 0, false);
    });
    [-1, 1].forEach(function (side) {
      addProjectorHeadlight(root, side * (hw - 0.26), lightY + 0.005, frontZ - 0.016, 0.35, 0.125, mats, { pods: 2, rotY: -side * 0.08 });
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16), mats.amber);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(side * (hw - 0.25), intakeY, frontZ + 0.015);
      root.add(fog);
    });
  };

  DG._CarBuilders.rears.is200 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.14;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.28);
      // Kultowe chromowane wnętrze lampy Altezza + okrągłe czerwono-białe klosze + przezroczysta szyba!
      addBox(root, 0.40, 0.145, 0.04, mats.chrome, lx, lightY, rearZ + 0.006);
      const bigOrb = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 18), mats.brake);
      bigOrb.rotation.x = Math.PI / 2;
      bigOrb.position.set(lx + side * 0.075, lightY, rearZ - 0.006);
      root.add(bigOrb);

      const smallOrb = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.036, 16), mats.reverse);
      smallOrb.rotation.x = Math.PI / 2;
      smallOrb.position.set(lx - side * 0.082, lightY, rearZ - 0.006);
      root.add(smallOrb);

      addBox(root, 0.42, 0.155, 0.016, mats.lensGlass, lx, lightY, rearZ - 0.022, 0, 0, 0, false);
    });
    addCarSpoiler(root, v, mats);
    return addRearDiffuserAndExhaust(root, v, mats);
  };

  // =========================================================
  // GŁÓWNA FUNKCJA BUDUJĄCA MODEL 3D PBR Z PROFILI THREE.Shape
  // =========================================================
  DG.buildCarModel = function (carSpec, tuning) {
    const v = carSpec.visual;
    const pid = v.profileId || carSpec.id;
    const paintHex = (tuning && tuning.paintColor) || carSpec.defaultPaint;
    const finish = (tuning && tuning.finish) || 'metallic';
    const rimHex = (tuning && tuning.rimColor) || carSpec.defaultRim;

    const root = new THREE.Group();
    const chassis = new THREE.Group();
    root.add(chassis);

    const exteriorGroup = new THREE.Group();
    chassis.add(exteriorGroup);

    // Wspólny pakiet materiałów PBR
    const bodyMat = createBodyMaterial(paintHex, finish);
    const rimMat = createRimMaterial(rimHex);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x15181f, metalness: 0.34, roughness: 0.60 });
    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a2e38,
      map: getCarbonTexture(),
      metalness: 0.45,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10
    });
    const darkWellMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.95 });
    const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xe6ecf4, metalness: 0.96, roughness: 0.10, clearcoat: 0.85 });
    const intercoolerMat = new THREE.MeshStandardMaterial({ color: 0xc2cad6, metalness: 0.86, roughness: 0.28 });

    // Przyciemniane szyby PBR odbijające otoczenie
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b121b,
      metalness: 0.22,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.78
    });

    // Przezroczyste klosze lamp (transparent: true, opacity: 0.45)
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      metalness: 0.12,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.45
    });

    const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 1.65, roughness: 0.15 });
    const drlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff5ff, emissiveIntensity: 2.1, roughness: 0.1 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xe88b00, emissive: 0xd96b00, emissiveIntensity: 0.65, roughness: 0.2 });
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0xb8101e, emissive: 0xff1624, emissiveIntensity: 0.55, roughness: 0.2 });
    const tailRunMat = new THREE.MeshStandardMaterial({ color: 0xa60c18, emissive: 0xf01022, emissiveIntensity: 0.85, roughness: 0.2 });
    const reverseMat = new THREE.MeshStandardMaterial({ color: 0xe8eff5, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.2 });

    const mats = {
      body: bodyMat,
      rim: rimMat,
      trim: trimMat,
      carbon: carbonMat,
      darkWell: darkWellMat,
      chrome: chromeMat,
      intercooler: intercoolerMat,
      glass: glassMat,
      lensGlass: lensGlassMat,
      headlight: headlightMat,
      drl: drlMat,
      amber: amberMat,
      brake: brakeMat,
      tailRun: tailRunMat,
      reverse: reverseMat
    };

    // ---------------------------------------------------------
    // 1. DOLNA BRYŁA Z UNIKALNEGO PROFILU THREE.Shape + BEVEL
    // ---------------------------------------------------------
    const lowerBuilder = DG._CarBuilders.lowerProfiles[pid] || DG._CarBuilders.lowerProfiles.e36;
    const lowerShape = lowerBuilder(v);
    const lowerGeo = extrudeAndSculptLowerBody(lowerShape, v);
    const lowerMesh = new THREE.Mesh(lowerGeo, bodyMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    exteriorGroup.add(lowerMesh);

    // ---------------------------------------------------------
    // 2. KABINA Z UNIKALNEGO PROFILU THREE.Shape + DACH I SŁUPKI
    // ---------------------------------------------------------
    const cabinBuilder = DG._CarBuilders.cabinProfiles[pid] || DG._CarBuilders.cabinProfiles.e36;
    const cabinShape = cabinBuilder(v);
    const roofMat = v.carbonRoof ? carbonMat : bodyMat;
    buildSculptedCabin(exteriorGroup, v, cabinShape, bodyMat, roofMat, trimMat, glassMat);

    // ---------------------------------------------------------
    // 3. CIEMNE WNĘKI NADKOLI, PODWOZIE, POSZERZENIA I PROGI
    // ---------------------------------------------------------
    const wheelZFront = v.wheelbase * 0.5;
    const wheelZRear = -v.wheelbase * 0.5;
    const hw = v.width * 0.5;

    // Pełna czarna płyta podwozia + głębokie zamknięte wnęki nadkoli (ZERO prześwitów na wylot!)
    addBox(exteriorGroup, v.width * 0.84, 0.08, v.length * 0.90, darkWellMat, 0, v.groundClearance + 0.05, 0, 0, 0, 0, false);
    const wellCylGeo = new THREE.CylinderGeometry(v.wheelRadius + 0.042, v.wheelRadius + 0.042, v.width * 0.88, 22, 1, false, 0, Math.PI);
    wellCylGeo.rotateZ(Math.PI / 2);
    [wheelZFront, wheelZRear].forEach(function (wz) {
      const liner = new THREE.Mesh(wellCylGeo, darkWellMat);
      liner.position.set(0, v.wheelRadius, wz);
      liner.rotation.x = -Math.PI / 2;
      exteriorGroup.add(liner);
      // Ścianka grodziowa wewnątrz nadkola
      addBox(exteriorGroup, v.width * 0.62, v.wheelRadius * 1.4, v.wheelRadius * 2.0, darkWellMat, 0, v.wheelRadius + 0.05, wz, 0, 0, 0, false);
    });

    // Poszerzenia nadkoli (Fender Flares) dopasowane do stylu danego auta
    const archR = v.wheelRadius + 0.046;
    const doorSpan = v.wheelbase - v.wheelRadius * 2.36;

    [-1, 1].forEach(function (side) {
      if (v.flareStyle === 'dtm_box') {
        // Pudełkowate poszerzenia DTM dla Mercedesa 190E Evo II!
        [wheelZFront, wheelZRear].forEach(function (wz) {
          addBox(exteriorGroup, 0.11, 0.12, v.wheelRadius * 2.35, bodyMat, side * (hw + 0.015), v.wheelRadius + archR * 0.72, wz);
          addBox(exteriorGroup, 0.10, 0.34, 0.12, bodyMat, side * (hw + 0.012), v.wheelRadius - 0.02, wz + v.wheelRadius + 0.07);
          addBox(exteriorGroup, 0.10, 0.34, 0.12, bodyMat, side * (hw + 0.012), v.wheelRadius - 0.02, wz - v.wheelRadius - 0.07);
        });
      } else {
        const fTube = v.flareStyle === 'widebody' ? 0.052 : (v.flareStyle === 'muscular' ? 0.036 : 0.024);
        const flareGeo = new THREE.TorusGeometry(archR, fTube, 8, 22, Math.PI * 0.92);
        flareGeo.rotateZ(Math.PI * 0.04);
        flareGeo.rotateY(Math.PI / 2);

        const fHalfW = (v.width * (0.98 + (v.frontWidthScale - 1) * 0.25)) * 0.5;
        const rHalfW = (v.width * v.rearWidthScale) * 0.5 + (v.hipBulge || 0) * 0.45;

        const fFlare = new THREE.Mesh(flareGeo, bodyMat);
        fFlare.position.set(side * (fHalfW - 0.018), v.wheelRadius, wheelZFront);
        fFlare.scale.set(v.flareStyle === 'widebody' ? 1.32 : 1.02, 0.94, 1.0);
        fFlare.castShadow = true;
        exteriorGroup.add(fFlare);

        const rFlare = new THREE.Mesh(flareGeo, bodyMat);
        rFlare.position.set(side * (rHalfW - 0.014), v.wheelRadius, wheelZRear);
        rFlare.scale.set(v.flareStyle === 'widebody' ? 1.42 : 1.08, 0.94, 1.0);
        rFlare.castShadow = true;
        exteriorGroup.add(rFlare);
      }

      // Wyprofilowane progi boczne (side skirts)
      const skirtW = (v.flareStyle === 'widebody' || v.flareStyle === 'dtm_box') ? 0.082 : 0.052;
      addBox(exteriorGroup, skirtW, 0.072, doorSpan + 0.10, bodyMat, side * (hw + skirtW * 0.08), v.groundClearance + 0.048, 0);
      addBox(exteriorGroup, skirtW + 0.018, 0.022, doorSpan + 0.14, trimMat, side * (hw + skirtW * 0.16), v.groundClearance + 0.016, 0);

      // Klamki drzwi (poziome lub pionowe w 350Z!)
      const handleY = v.beltHeight - 0.12;
      const cabMidZ = (v.cabFrontZ + v.cabRearZ) * 0.5;
      if (v.verticalHandles) {
        addBox(exteriorGroup, 0.026, 0.145, 0.042, chromeMat, side * (hw + 0.004), handleY - 0.02, cabMidZ - 0.16, 0, 0, 0, false);
      } else {
        const handleZs = v.doors === 4 ? [cabMidZ + 0.28, cabMidZ - 0.52] : [cabMidZ - 0.10];
        handleZs.forEach(function (hz) {
          addBox(exteriorGroup, 0.018, 0.032, 0.14, trimMat, side * (hw - 0.004), handleY, hz, 0, 0, 0, false);
          addBox(exteriorGroup, 0.028, 0.020, 0.12, bodyMat, side * (hw + 0.006), handleY, hz, 0, 0, 0, false);
        });
      }

      // Lusterka boczne na nóżkach przy słupkach A
      const mirrorZ = v.cabFrontZ - 0.15;
      addBox(exteriorGroup, 0.085, 0.026, 0.040, trimMat, side * (hw - 0.01), v.beltHeight + 0.045, mirrorZ);
      addBox(exteriorGroup, 0.145, 0.078, 0.092, bodyMat, side * (hw + 0.068), v.beltHeight + 0.080, mirrorZ);
      addBox(exteriorGroup, 0.118, 0.058, 0.012, chromeMat, side * (hw + 0.068), v.beltHeight + 0.080, mirrorZ - 0.047, 0, 0, 0, false);
    });

    // Detale maski (Powerdome, wloty, przetłoczenia) i wycieraczki
    const hoodStartZ = v.cabFrontZ + 0.08;
    const hoodEndZ = v.length * 0.5 - 0.18;
    const hoodLen = Math.max(0.82, hoodEndZ - hoodStartZ);
    const hoodMidZ = (hoodStartZ + hoodEndZ) * 0.5;
    const hoodMidY = (v.beltHeight + v.noseHeight) * 0.5 + 0.01;
    const hoodSlope = Math.atan2(v.beltHeight - v.noseHeight, hoodLen);

    if (v.hoodStyle === 'powerdome_big') {
      addBox(exteriorGroup, 0.56, 0.062, hoodLen * 0.72, bodyMat, 0, hoodMidY + 0.028, hoodMidZ - 0.05, hoodSlope);
      addBox(exteriorGroup, 0.36, 0.022, 0.14, trimMat, 0, hoodMidY + 0.058, hoodMidZ - 0.24, hoodSlope);
    } else if (v.hoodStyle === 'powerdome_soft') {
      addBox(exteriorGroup, 0.50, 0.036, hoodLen * 0.70, bodyMat, 0, hoodMidY + 0.012, hoodMidZ - 0.04, hoodSlope);
    } else if (v.hoodStyle === 'vented') {
      addBox(exteriorGroup, 0.42, 0.022, 0.28, trimMat, 0, hoodMidY + 0.008, hoodMidZ + 0.06, hoodSlope);
    } else if (v.hoodStyle === 'ridged' || v.hoodStyle === 'sculpted') {
      [-0.34, 0.34].forEach(function (rx) {
        addBox(exteriorGroup, 0.062, 0.022, hoodLen * 0.76, bodyMat, rx, hoodMidY + 0.008, hoodMidZ, hoodSlope);
      });
    }

    [0.24, -0.22].forEach(function (wx) {
      addBox(exteriorGroup, 0.40, 0.013, 0.016, trimMat, wx, v.beltHeight + 0.022, v.cabFrontZ + 0.02, 0, 0.09, -0.04, false);
    });

    // Emblemat BMW na nosie maski
    if (carSpec.brand === 'BMW') {
      const badge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.01, 16),
        new THREE.MeshStandardMaterial({ color: 0x1066b8, metalness: 0.75, roughness: 0.2 })
      );
      badge.position.set(0, v.noseHeight + 0.016, v.length * 0.5 - 0.14);
      exteriorGroup.add(badge);
    }

    // ---------------------------------------------------------
    // 4. UNIKALNE DETALE PRZODU, TYŁU I DODATKÓW MODELU
    // ---------------------------------------------------------
    const frontBuilder = DG._CarBuilders.fronts[pid] || DG._CarBuilders.fronts.e36;
    frontBuilder(exteriorGroup, v, mats);

    const rearBuilder = DG._CarBuilders.rears[pid] || DG._CarBuilders.rears.e36;
    const exhaustTips = rearBuilder(exteriorGroup, v, mats);

    if (typeof DG._CarBuilders.extras[pid] === 'function') {
      DG._CarBuilders.extras[pid](exteriorGroup, v, mats);
    }

    // ---------------------------------------------------------
    // 5. KOKPIT FPP + CZTERY KOŁA DEEP-DISH Z WENTYLOWANYMI HAMULCAMI
    // ---------------------------------------------------------
    const fpp = buildFppCockpit(chassis, v, bodyMat, trimMat, darkWellMat, chromeMat);

    const halfTrack = v.track * 0.5;
    const rearStanceExtra = (v.flareStyle === 'widebody' || v.flareStyle === 'dtm_box') ? 0.04 : 0.015;
    const wheelY = v.wheelRadius;
    const caliperCol = carSpec.caliperColor || 0xc81e2b;

    const fl = buildWheel(v.wheelRadius, v.wheelWidth, v.rimStyle, rimMat, caliperCol, true, true);
    fl.steerPivot.position.set(halfTrack, wheelY, wheelZFront);
    root.add(fl.steerPivot);

    const fr = buildWheel(v.wheelRadius, v.wheelWidth, v.rimStyle, rimMat, caliperCol, true, false);
    fr.steerPivot.position.set(-halfTrack, wheelY, wheelZFront);
    root.add(fr.steerPivot);

    const rl = buildWheel(v.wheelRadius, v.wheelWidth, v.rimStyle, rimMat, caliperCol, false, true);
    rl.steerPivot.position.set(halfTrack + rearStanceExtra, wheelY, wheelZRear);
    root.add(rl.steerPivot);

    const rr = buildWheel(v.wheelRadius, v.wheelWidth, v.rimStyle, rimMat, caliperCol, false, false);
    rr.steerPivot.position.set(-(halfTrack + rearStanceExtra), wheelY, wheelZRear);
    root.add(rr.steerPivot);

    root.userData = {
      carSpec: carSpec,
      chassis: chassis,
      exteriorGroup: exteriorGroup,
      fppGroup: fpp.fppGroup,
      cockpitGroup: fpp.fppGroup,
      wheels: { fl: fl, fr: fr, rl: rl, rr: rr },
      steeringWheel: fpp.steeringWheel,
      cockpitAnchor: fpp.cockpitAnchor,
      bodyMaterial: bodyMat,
      rimMaterial: rimMat,
      brakeMaterials: [brakeMat],
      headlightMaterial: headlightMat,
      exhaustTips: exhaustTips,
      dimensions: {
        length: v.length,
        width: v.width,
        wheelbase: v.wheelbase,
        track: v.track,
        frontWheelZ: wheelZFront,
        rearWheelZ: wheelZRear,
        wheelRadius: v.wheelRadius
      }
    };

    return root;
  };

  // Przełączanie trybu TPP / Garaż <-> FPP Kokpit
  DG.setCarFppMode = function (carMesh, isFpp) {
    if (!carMesh || !carMesh.userData) return;
    if (carMesh.userData.exteriorGroup) {
      carMesh.userData.exteriorGroup.visible = !isFpp;
    }
    if (carMesh.userData.fppGroup) {
      carMesh.userData.fppGroup.visible = !!isFpp;
    }
  };
})(window.DriftGame);
// =========================================================
// UPDATE 4.0 — CZĘŚĆ 2: AUTA 7 – 11 (S15, SUPRA, 350Z, RX-7, 190E EVO II)
// =========================================================
(function (DG) {
  'use strict';

  const U = DG._CarUtils;
  const B = DG._CarBuilders;

  // ---------------------------------------------------------
  // 7. NISSAN SILVIA S15 SPEC-R
  // ---------------------------------------------------------
  DG.CAR_CATALOG.push({
    id: 's15',
    brand: 'NISSAN',
    name: 'Silvia S15 Spec-R',
    drivetrain: 'RWD',
    description: 'Smukłe, niskie coupe o opływowej linii, ostre skośne reflektory z przodu, lekko zaokrąglony tył i duże skrzydło.',
    tags: ['RWD', 'SR20DET', 'JDM Legend'],
    defaultPaint: '#28173a',
    defaultRim: '#ad8844',
    caliperColor: 0xd4381e,
    stats: {
      power: 280,
      maxTunePower: 560,
      weight: 1235,
      grip: 75,
      maxSteerDeg: 52,
      redline: 7800,
      torqueCurve: 'turbo_snappy',
      turboLag: false
    },
    visual: {
      profileId: 's15',
      doors: 2,
      length: 4.44,
      width: 1.75,
      frontWidthScale: 0.88,
      rearWidthScale: 1.02,
      hipBulge: 0.045,
      groundClearance: 0.135,
      noseHeight: 0.62,
      beltHeight: 0.82,
      trunkHeight: 0.90,
      roofHeight: 1.28,
      cabFrontZ: 0.60,
      roofFrontZ: 0.02,
      roofRearZ: -0.94,
      cabRearZ: -1.58,
      roofWidthRatio: 0.78,
      roofArchLift: 0.04,
      cPillarThick: 0.14,
      wheelbase: 2.53,
      track: 1.58,
      wheelRadius: 0.305,
      wheelWidth: 0.245,
      flareStyle: 'muscular',
      rimStyle: 'six_spoke_jdm',
      exhaustStyle: 'single_cannon',
      spoilerStyle: 'drift_wing',
      hoodStyle: 'vented',
      carbonRoof: false
    }
  });

  B.lowerProfiles.s15 = function (v) {
    const b = U.beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.11);
    // Smukły, opadający nos S15
    s.bezierCurveTo(b.fz + 0.02, v.noseHeight - bs - 0.07, b.fz - 0.04, v.noseHeight - bs - 0.01, b.fz - 0.16, v.noseHeight - bs);
    s.bezierCurveTo(b.fz - 0.68, v.noseHeight - bs + 0.08, v.cabFrontZ + 0.36, v.beltHeight - bs - 0.01, v.cabFrontZ, v.beltHeight - bs);
    // Charakterystyczne falujące przetłoczenie ku wyższemu tyłowi
    s.bezierCurveTo(0, v.beltHeight - bs + 0.02, v.cabRearZ + 0.35, v.trunkHeight - bs - 0.03, v.cabRearZ, v.trunkHeight - bs - 0.01);
    s.bezierCurveTo(v.cabRearZ - 0.25, v.trunkHeight - bs + 0.01, b.rz + 0.16, v.trunkHeight - bs, b.rz + 0.05, v.trunkHeight - bs - 0.04);
    s.bezierCurveTo(b.rz - 0.01, v.trunkHeight - bs - 0.14, b.rz - 0.01, b.sillY + 0.22, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  B.cabinProfiles.s15 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0 + 0.02);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.22, y0 + 0.20, v.roofFrontZ + 0.18, y1 - 0.04, v.roofFrontZ, y1);
    s.bezierCurveTo(-0.42, y1 + 0.04, v.roofRearZ + 0.26, y1 + 0.025, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.22, y1 - 0.06, v.cabRearZ + 0.20, y0 + 0.16, v.cabRearZ, y0 + 0.02);
    s.closePath();
    return s;
  };

  B.fronts.s15 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.085;
    U.addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.54, intercooler: true, splitterDepth: 0.18 });

    // Wąski górny grill S15 ze znaczkiem błyskawicy
    U.addBox(root, 0.36, 0.068, 0.045, mats.trim, 0, lightY - 0.01, frontZ - 0.018);
    U.addBox(root, 0.05, 0.042, 0.055, mats.chrome, 0, lightY - 0.01, frontZ - 0.014, 0, 0, 0, false);

    // Ostre, skośne "kocie" reflektory S15 pod kloszem
    [-1, 1].forEach(function (side) {
      U.addProjectorHeadlight(root, side * (hw - 0.24), lightY + 0.015, frontZ - 0.024, 0.40, 0.088, mats, {
        pods: 2, rotY: -side * 0.22, rotZ: side * 0.14
      });
    });
  };

  B.rears.s15 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.145;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.29);
      U.addBox(root, 0.44, 0.14, 0.044, mats.brake, lx, lightY, rearZ + 0.008);
      const outerRound = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.045, 16), mats.brake);
      outerRound.rotation.x = Math.PI / 2;
      outerRound.position.set(lx + side * 0.20, lightY, rearZ + 0.008);
      root.add(outerRound);
      U.addBox(root, 0.26, 0.038, 0.050, mats.reverse, lx - side * 0.04, lightY + 0.025, rearZ + 0.002);
      U.addBox(root, 0.48, 0.148, 0.015, mats.lensGlass, lx + side * 0.02, lightY, rearZ - 0.015, 0, 0, 0, false);
    });
    U.addCarSpoiler(root, v, mats);
    return U.addRearDiffuserAndExhaust(root, v, mats);
  };

  // ---------------------------------------------------------
  // 8. TOYOTA SUPRA MK4 RZ
  // ---------------------------------------------------------
  DG.CAR_CATALOG.push({
    id: 'supra',
    brand: 'TOYOTA',
    name: 'Supra MK4 RZ',
    drivetrain: 'RWD',
    description: 'Bardzo długa maska, obła kabina przesunięta mocno do tyłu, szeroki tył z wysokim łukowym spojlerem i 4 okrągłymi soczewkami.',
    tags: ['RWD', '2JZ-GTE', 'Big Turbo'],
    defaultPaint: '#a61720',
    defaultRim: '#d8dee8',
    caliperColor: 0xc81e2b,
    stats: {
      power: 380,
      maxTunePower: 760,
      weight: 1490,
      grip: 81,
      maxSteerDeg: 49,
      redline: 7500,
      torqueCurve: 'big_turbo',
      turboLag: true
    },
    visual: {
      profileId: 'supra',
      doors: 2,
      length: 4.54,
      width: 1.88,
      frontWidthScale: 0.89,
      rearWidthScale: 1.05,
      hipBulge: 0.085,
      groundClearance: 0.135,
      noseHeight: 0.62,
      beltHeight: 0.84,
      trunkHeight: 0.89,
      roofHeight: 1.28,
      cabFrontZ: 0.32,
      roofFrontZ: -0.24,
      roofRearZ: -1.06,
      cabRearZ: -1.82,
      roofWidthRatio: 0.74,
      roofArchLift: 0.052,
      cPillarThick: 0.16,
      wheelbase: 2.55,
      track: 1.68,
      wheelRadius: 0.315,
      wheelWidth: 0.275,
      flareStyle: 'widebody',
      rimStyle: 'deep_five',
      exhaustStyle: 'single_cannon',
      spoilerStyle: 'supra_hoop',
      hoodStyle: 'curved',
      carbonRoof: false
    }
  });

  B.lowerProfiles.supra = function (v) {
    const b = U.beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.10);
    // Obły, aerodynamiczny nos i ekstremalnie długa opadająca maska MK4
    s.bezierCurveTo(b.fz + 0.03, v.noseHeight - bs - 0.08, b.fz - 0.06, v.noseHeight - bs, b.fz - 0.22, v.noseHeight - bs + 0.02);
    s.bezierCurveTo(b.fz - 0.90, v.beltHeight - bs - 0.06, v.cabFrontZ + 0.45, v.beltHeight - bs - 0.01, v.cabFrontZ, v.beltHeight - bs);
    // Szerokie, płynne tylne błotniki typu Coca-Cola bottle
    s.bezierCurveTo(-0.4, v.beltHeight - bs + 0.02, v.cabRearZ + 0.35, v.trunkHeight - bs, b.rz + 0.12, v.trunkHeight - bs);
    s.bezierCurveTo(b.rz, v.trunkHeight - bs - 0.05, b.rz - 0.02, b.sillY + 0.22, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  B.cabinProfiles.supra = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0 + 0.03);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.24, y0 + 0.22, v.roofFrontZ + 0.18, y1 - 0.04, v.roofFrontZ, y1);
    // Obła, zaokrąglona kopuła dachu przesunięta mocno do tyłu
    s.bezierCurveTo(-0.62, y1 + 0.055, v.roofRearZ + 0.20, y1 + 0.04, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.28, y1 - 0.05, v.cabRearZ + 0.22, y0 + 0.14, v.cabRearZ, y0 + 0.03);
    s.closePath();
    return s;
  };

  B.fronts.supra = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.06;
    // Szeroki, uśmiechnięty dolny wlot z dużym intercoolerem 2JZ
    U.addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.60, intercooler: true, splitterDepth: 0.18 });

    // Kultowe lampy Supry z potrójnymi soczewkami pod jednym skośnym kloszem
    [-1, 1].forEach(function (side) {
      U.addProjectorHeadlight(root, side * (hw - 0.28), lightY + 0.015, frontZ - 0.055, 0.39, 0.115, mats, {
        pods: 3, rotY: -side * 0.20, rotX: 0.18
      });
    });
  };

  B.rears.supra = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.145;
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.33);
      // Czarna ramka z 4 małymi okrągłymi soczewkami pod przezroczystym kloszem
      U.addBox(root, 0.50, 0.135, 0.045, mats.trim, lx, lightY, rearZ + 0.008);
      for (let k = 0; k < 4; k++) {
        const orb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.034, 0.036, 16),
          k < 3 ? mats.brake : mats.reverse
        );
        orb.rotation.x = Math.PI / 2;
        orb.position.set(lx - side * 0.172 + side * k * 0.112, lightY, rearZ - 0.006);
        root.add(orb);
      }
      U.addBox(root, 0.51, 0.142, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.022, 0, 0, 0, false);
    });
    U.addCarSpoiler(root, v, mats);
    return U.addRearDiffuserAndExhaust(root, v, mats);
  };

  // ---------------------------------------------------------
  // 9. NISSAN 350Z (Z33) [NOWY]
  // ---------------------------------------------------------
  DG.CAR_CATALOG.push({
    id: 'z350',
    brand: 'NISSAN',
    name: '350Z (Z33)',
    drivetrain: 'RWD',
    description: 'Łukowata linia dachu opadająca aż do końca zderzaka (sylwetka kropli), szerokie tylne biodra, pionowe klamki i trójkątne lampy.',
    tags: ['RWD', 'VQ35DE V6', 'Kroplowy Fastback'],
    defaultPaint: '#1c77b8',
    defaultRim: '#d8dee8',
    caliperColor: 0xd9a416,
    stats: {
      power: 300,
      maxTunePower: 580,
      weight: 1460,
      grip: 79,
      maxSteerDeg: 50,
      redline: 7200,
      torqueCurve: 'linear',
      turboLag: false
    },
    visual: {
      profileId: 'z350',
      doors: 2,
      verticalHandles: true,
      length: 4.32,
      width: 1.84,
      frontWidthScale: 0.91,
      rearWidthScale: 1.05,
      hipBulge: 0.095,
      groundClearance: 0.135,
      noseHeight: 0.64,
      beltHeight: 0.88,
      trunkHeight: 0.92,
      roofHeight: 1.32,
      cabFrontZ: 0.56,
      roofFrontZ: -0.04,
      roofRearZ: -0.78,
      cabRearZ: -2.02, // Opada płynnym łukiem aż do samej krawędzi tylnego zderzaka!
      roofWidthRatio: 0.74,
      roofArchLift: 0.068,
      cPillarThick: 0.21,
      wheelbase: 2.65,
      track: 1.65,
      wheelRadius: 0.32,
      wheelWidth: 0.265,
      flareStyle: 'muscular',
      rimStyle: 'five_spoke',
      exhaustStyle: 'dual_split',
      spoilerStyle: 'ducktail',
      hoodStyle: 'curved',
      carbonRoof: false
    }
  });

  B.lowerProfiles.z350 = function (v) {
    const b = U.beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.12);
    // Krótki zwis przedni, lekko zadarty nos i muskularny garb maski 350Z
    s.bezierCurveTo(b.fz + 0.02, v.noseHeight - bs - 0.07, b.fz - 0.04, v.noseHeight - bs, b.fz - 0.18, v.noseHeight - bs + 0.02);
    s.bezierCurveTo(b.fz - 0.68, v.noseHeight - bs + 0.14, v.cabFrontZ + 0.34, v.beltHeight - bs, v.cabFrontZ, v.beltHeight - bs);
    // Wysoka linia boczna płynnie unosząca się na szerokie tylne biodra
    s.bezierCurveTo(-0.35, v.beltHeight - bs + 0.03, -1.25, v.trunkHeight - bs + 0.02, b.rz + 0.08, v.trunkHeight - bs - 0.01);
    s.bezierCurveTo(b.rz - 0.01, v.trunkHeight - bs - 0.09, b.rz - 0.01, b.sillY + 0.22, b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  B.cabinProfiles.z350 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.01;
    s.moveTo(v.cabRearZ, y0 + 0.04);
    s.lineTo(v.cabFrontZ, y0);
    // Kultowa, ciągła sylwetka kropli Z33: jeden wielki łuk od przedniej szyby aż na sam koniec tyłu!
    s.bezierCurveTo(v.cabFrontZ - 0.26, y0 + 0.24, v.roofFrontZ + 0.26, y1 + 0.03, -0.22, y1 + 0.045);
    s.bezierCurveTo(-0.78, y1 + 0.05, -1.38, y0 + 0.30, v.cabRearZ, y0 + 0.04);
    s.closePath();
    return s;
  };

  B.fronts.z350 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.06;
    // Charakterystyczny szeroki, prostokątny "pysk" w zderzaku 350Z
    U.addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.56, intercooler: true, sideIntakes: false, splitterDepth: 0.16 });

    // Pionowe pomarańczowe obrysówki na bokach przedniego zderzaka Z33
    [-1, 1].forEach(function (side) {
      U.addBox(root, 0.032, 0.125, 0.038, mats.amber, side * (hw - 0.08), v.groundClearance + 0.22, frontZ - 0.055, 0, -side * 0.22, 0, false);

      // Charakterystyczne wysokie, skośno-trójkątne reflektory 350Z z pionowym układem soczewek
      const grp = new THREE.Group();
      grp.position.set(side * (hw - 0.22), lightY + 0.045, frontZ - 0.08);
      grp.rotation.y = -side * 0.26;
      grp.rotation.x = 0.42;
      grp.rotation.z = side * 0.16;

      U.addBox(grp, 0.18, 0.34, 0.05, mats.trim, 0, 0, -0.015, 0, 0, 0, false);
      U.addBox(grp, 0.15, 0.30, 0.02, mats.chrome, 0, 0, 0, 0, 0, 0, false);
      const projGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.035, 16);
      projGeo.rotateX(Math.PI / 2);
      [-0.075, 0.065].forEach(function (py) {
        const p = new THREE.Mesh(projGeo, mats.headlight);
        p.position.set(0, py, 0.014);
        grp.add(p);
      });
      U.addBox(grp, 0.19, 0.35, 0.016, mats.lensGlass, 0, 0, 0.036, 0, 0, 0, false);
      root.add(grp);
    });
  };

  B.rears.z350 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.16;
    // Charakterystyczne pionowe, skośne tylne lampy LED 350Z
    [-1, 1].forEach(function (side) {
      const grp = new THREE.Group();
      grp.position.set(side * (hw - 0.22), lightY, rearZ + 0.015);
      grp.rotation.z = -side * 0.20;
      grp.rotation.y = side * 0.14;
      U.addBox(grp, 0.16, 0.24, 0.044, mats.brake, 0, 0, 0);
      U.addBox(grp, 0.12, 0.055, 0.048, mats.reverse, 0, -0.055, -0.004);
      U.addBox(grp, 0.17, 0.25, 0.015, mats.lensGlass, 0, 0, -0.024, 0, 0, 0, false);
      root.add(grp);
    });
    U.addCarSpoiler(root, v, mats);
    return U.addRearDiffuserAndExhaust(root, v, mats);
  };

  // ---------------------------------------------------------
  // 10. MAZDA RX-7 FD3S [NOWY]
  // ---------------------------------------------------------
  DG.CAR_CATALOG.push({
    id: 'rx7',
    brand: 'MAZDA',
    name: 'RX-7 FD3S',
    drivetrain: 'RWD',
    description: 'Ultra-niskie, opływowe coupe Wankla z obłymi błotnikami, niskimi reflektorami, dużym wlotem z przodu i podwójnym skrzydłem.',
    tags: ['RWD', '13B Twin-Turbo', 'Rotary 8200 RPM'],
    defaultPaint: '#caa01b',
    defaultRim: '#17191f',
    caliperColor: 0xc81e2b,
    stats: {
      power: 310,
      maxTunePower: 610,
      weight: 1260,
      grip: 80,
      maxSteerDeg: 52,
      redline: 8200,
      torqueCurve: 'high_rev',
      turboLag: false
    },
    visual: {
      profileId: 'rx7',
      doors: 2,
      length: 4.30,
      width: 1.79,
      frontWidthScale: 0.88,
      rearWidthScale: 1.04,
      hipBulge: 0.08,
      groundClearance: 0.125,
      noseHeight: 0.56,
      beltHeight: 0.78,
      trunkHeight: 0.82,
      roofHeight: 1.22, // Ultra-niska sylwetka FD3S!
      cabFrontZ: 0.44,
      roofFrontZ: -0.10,
      roofRearZ: -0.88,
      cabRearZ: -1.76,
      roofWidthRatio: 0.73,
      roofArchLift: 0.048,
      cPillarThick: 0.14,
      wheelbase: 2.43,
      track: 1.60,
      wheelRadius: 0.305,
      wheelWidth: 0.255,
      flareStyle: 'muscular',
      rimStyle: 'deep_five',
      exhaustStyle: 'single_cannon',
      spoilerStyle: 'rx7_dual',
      hoodStyle: 'vented',
      carbonRoof: false
    }
  });

  B.lowerProfiles.rx7 = function (v) {
    const b = U.beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.09);
    // Ultra-niski, opływowy rekinowaty nos FD3S
    s.bezierCurveTo(b.fz + 0.04, v.noseHeight - bs - 0.06, b.fz - 0.08, v.noseHeight - bs, b.fz - 0.24, v.noseHeight - bs + 0.02);
    // Wyraźne opływowe wzniesienie przednich błotników i długa niska maska
    s.bezierCurveTo(b.fz - 0.78, v.beltHeight - bs - 0.05, v.cabFrontZ + 0.34, v.beltHeight - bs - 0.01, v.cabFrontZ, v.beltHeight - bs);
    s.bezierCurveTo(-0.35, v.beltHeight - bs + 0.015, v.cabRearZ + 0.45, v.trunkHeight - bs + 0.01, b.rz + 0.10, v.trunkHeight - bs);
    s.bezierCurveTo(b.rz - 0.01, v.trunkHeight - bs - 0.06, b.rz - 0.02, b.sillY + 0.20, b.rz, b.sillY + 0.11);
    s.closePath();
    return s;
  };

  B.cabinProfiles.rx7 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.015;
    s.moveTo(v.cabRearZ, y0 + 0.025);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.22, y0 + 0.19, v.roofFrontZ + 0.18, y1 - 0.03, v.roofFrontZ, y1);
    s.bezierCurveTo(-0.48, y1 + 0.05, v.roofRearZ + 0.22, y1 + 0.03, v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.28, y1 - 0.04, v.cabRearZ + 0.24, y0 + 0.12, v.cabRearZ, y0 + 0.025);
    s.closePath();
    return s;
  };

  B.fronts.rx7 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.04;
    // Duży, szeroki wlot powietrza FD3S Series 8 z widocznym intercoolerem
    U.addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.62, intercooler: true, splitterDepth: 0.19 });

    [-1, 1].forEach(function (side) {
      // Niskie reflektory typu RE-Amemiya / sleek pop-up wkomponowane w nos pod kloszem
      U.addProjectorHeadlight(root, side * (hw - 0.26), lightY + 0.045, frontZ - 0.15, 0.30, 0.092, mats, {
        pods: 2, rotX: 0.32, rotY: -side * 0.14
      });
      // Poziome pozycyjne kierunkowskazy w zderzaku FD3S (pod lampami)
      U.addBox(root, 0.24, 0.038, 0.045, mats.amber, side * (hw - 0.26), v.groundClearance + 0.26, frontZ - 0.025, 0, -side * 0.14, 0, false);
    });
  };

  B.rears.rx7 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const rw = v.width * v.rearWidthScale;
    const hw = rw * 0.5;
    const lightY = v.trunkHeight - 0.135;

    // Kultowa ciemna blenda tylna przez całą szerokość RX-7 FD3S z okrągłymi lampami "kouki" (99 spec)!
    U.addBox(root, rw * 0.88, 0.13, 0.042, mats.trim, 0, lightY, rearZ + 0.008);
    [-1, 1].forEach(function (side) {
      const baseLx = side * (hw - 0.34);
      [-0.12, 0.0, 0.12].forEach(function (dx, idx) {
        const orb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.034, 18),
          idx === 2 ? mats.amber : mats.brake
        );
        orb.rotation.x = Math.PI / 2;
        orb.position.set(baseLx + side * dx, lightY, rearZ - 0.004);
        root.add(orb);
      });
    });
    U.addBox(root, rw * 0.89, 0.138, 0.015, mats.lensGlass, 0, lightY, rearZ - 0.020, 0, 0, 0, false);

    U.addCarSpoiler(root, v, mats);
    return U.addRearDiffuserAndExhaust(root, v, mats);
  };

  // Boczne wloty za przednimi kołami charakterystyczne dla FD3S
  B.extras.rx7 = function (root, v, mats) {
    const hw = v.width * 0.5;
    [-1, 1].forEach(function (side) {
      U.addBox(root, 0.028, 0.16, 0.11, mats.trim, side * (hw - 0.008), v.beltHeight - 0.24, v.cabFrontZ + 0.26, 0, 0, 0, false);
    });
  };

  // ---------------------------------------------------------
  // 11. MERCEDES-BENZ 190E 2.5-16 EVO II [NOWY]
  // ---------------------------------------------------------
  DG.CAR_CATALOG.push({
    id: 'evo2',
    brand: 'MERCEDES-BENZ',
    name: '190E 2.5-16 Evo II',
    drivetrain: 'RWD',
    description: 'Kanciasta legenda DTM z lat 90.: pudełkowate poszerzenia nadkoli, chromowany grill z gwiazdą na masce i gigantyczny spojler.',
    tags: ['RWD', 'Cosworth 2.5', 'DTM Legend'],
    defaultPaint: '#15181e',
    defaultRim: '#d8dee8',
    caliperColor: 0xc81e2b,
    stats: {
      power: 285,
      maxTunePower: 550,
      weight: 1340,
      grip: 82,
      maxSteerDeg: 48,
      redline: 7800,
      torqueCurve: 'high_rev',
      turboLag: false
    },
    visual: {
      profileId: 'evo2',
      doors: 4,
      length: 4.46,
      width: 1.78,
      frontWidthScale: 0.98,
      rearWidthScale: 1.00,
      hipBulge: 0.015,
      groundClearance: 0.135,
      noseHeight: 0.72,
      beltHeight: 0.87,
      trunkHeight: 0.90,
      roofHeight: 1.38,
      cabFrontZ: 0.74,
      roofFrontZ: 0.26,
      roofRearZ: -1.04,
      cabRearZ: -1.46,
      roofWidthRatio: 0.86,
      roofArchLift: 0.02,
      cPillarThick: 0.155,
      wheelbase: 2.66,
      track: 1.66,
      wheelRadius: 0.315,
      wheelWidth: 0.25,
      flareStyle: 'dtm_box', // Pudełkowate poszerzenia DTM!
      rimStyle: 'evo2_six',  // Klasyczne 6-ramienne felgi Evo II!
      exhaustStyle: 'dual_left',
      spoilerStyle: 'evo2_giant', // Gigantyczny wysoki spojler Evo II!
      hoodStyle: 'flat',
      carbonRoof: false
    }
  });

  B.lowerProfiles.evo2 = function (v) {
    const b = U.beginLowerBodyShape(v, 0.05);
    const s = b.shape;
    const bs = b.bs;
    s.lineTo(b.fz, b.sillY + 0.12);
    // Pionowy, kanciasty przód klasycznego Mercedesa W201
    s.lineTo(b.fz, v.noseHeight - bs - 0.03);
    s.bezierCurveTo(b.fz, v.noseHeight - bs, b.fz - 0.03, v.noseHeight - bs, b.fz - 0.08, v.noseHeight - bs);
    s.lineTo(v.cabFrontZ, v.beltHeight - bs);
    // Prosta, klinowata linia boczna 190E ku wysokiemu bagażnikowi
    s.lineTo(v.cabRearZ, v.beltHeight - bs + 0.02);
    s.lineTo(b.rz + 0.04, v.trunkHeight - bs);
    s.lineTo(b.rz, v.trunkHeight - bs - 0.04);
    s.lineTo(b.rz, b.sillY + 0.12);
    s.closePath();
    return s;
  };

  B.cabinProfiles.evo2 = function (v) {
    const s = new THREE.Shape();
    const y0 = v.beltHeight - 0.04;
    const y1 = v.roofHeight - 0.02;
    s.moveTo(v.cabRearZ, y0);
    s.lineTo(v.cabFrontZ, y0);
    s.bezierCurveTo(v.cabFrontZ - 0.14, y0 + 0.18, v.roofFrontZ + 0.12, y1 - 0.04, v.roofFrontZ, y1);
    s.lineTo(v.roofRearZ, y1);
    s.bezierCurveTo(v.roofRearZ - 0.12, y1 - 0.05, v.cabRearZ + 0.12, y0 + 0.18, v.cabRearZ, y0);
    s.closePath();
    return s;
  };

  B.fronts.evo2 = function (root, v, mats) {
    const frontZ = v.length * 0.5;
    const hw = (v.width * v.frontWidthScale) * 0.5;
    const lightY = v.noseHeight - 0.125;
    // Potężny przedni zderzak Evo II z wysuniętym splitterem DTM
    U.addSculptedFrontBumper(root, v, mats, { intakeRatio: 0.54, intercooler: true, splitterDepth: 0.25 });

    // Kultowy chromowany grill Mercedesa W201 (szeroka ramka + pionowa belka + poziome żeberka)
    const gW = 0.52;
    const gH = 0.22;
    U.addBox(root, gW + 0.045, gH + 0.045, 0.055, mats.chrome, 0, lightY + 0.01, frontZ - 0.008);
    U.addBox(root, gW, gH, 0.062, mats.trim, 0, lightY + 0.01, frontZ - 0.003);
    U.addBox(root, 0.022, gH, 0.070, mats.chrome, 0, lightY + 0.01, frontZ + 0.001, 0, 0, 0, false);
    for (let s = -2; s <= 2; s++) {
      U.addBox(root, gW - 0.02, 0.010, 0.068, mats.chrome, 0, lightY + 0.01 + s * 0.036, frontZ, 0, 0, 0, false);
    }

    // Duże prostokątne reflektory W201 + narożne kierunkowskazy
    [-1, 1].forEach(function (side) {
      U.addProjectorHeadlight(root, side * (hw - 0.30), lightY + 0.01, frontZ - 0.012, 0.32, 0.155, mats, { pods: 2 });
      U.addBox(root, 0.085, 0.15, 0.062, mats.amber, side * (hw - 0.075), lightY + 0.01, frontZ - 0.024);
    });

    // Stojąca chromowana gwiazda Mercedes-Benz na masce!
    const starGrp = new THREE.Group();
    starGrp.position.set(0, v.noseHeight + 0.055, frontZ - 0.07);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.04, 8), mats.chrome);
    stem.position.y = -0.025;
    starGrp.add(stem);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 8, 20), mats.chrome);
    starGrp.add(ring);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.007), mats.chrome);
      spoke.position.set(Math.sin(a) * 0.016, Math.cos(a) * 0.016, 0);
      spoke.rotation.z = -a;
      starGrp.add(spoke);
    }
    root.add(starGrp);
  };

  B.rears.evo2 = function (root, v, mats) {
    const rearZ = -v.length * 0.5;
    const hw = (v.width * v.rearWidthScale) * 0.5;
    const lightY = v.trunkHeight - 0.15;

    // Klasyczne żebrowane prostokątne tylne lampy Mercedesa 190E
    [-1, 1].forEach(function (side) {
      const lx = side * (hw - 0.28);
      U.addBox(root, 0.42, 0.165, 0.046, mats.brake, lx, lightY, rearZ + 0.006);
      U.addBox(root, 0.14, 0.055, 0.052, mats.amber, lx + side * 0.13, lightY + 0.045, rearZ + 0.001);
      U.addBox(root, 0.15, 0.050, 0.052, mats.reverse, lx - side * 0.12, lightY + 0.045, rearZ + 0.001);
      // Charakterystyczne poziome żeberka lamp Mercedesa
      for (let r = -2; r <= 2; r++) {
        U.addBox(root, 0.42, 0.007, 0.054, mats.trim, lx, lightY + r * 0.030, rearZ - 0.002, 0, 0, 0, false);
      }
      U.addBox(root, 0.43, 0.17, 0.015, mats.lensGlass, lx, lightY, rearZ - 0.018, 0, 0, 0, false);
    });

    U.addCarSpoiler(root, v, mats);
    return U.addRearDiffuserAndExhaust(root, v, mats);
  };

  // Charakterystyczna dla 190E szeroka listwa ochronna ("Sacco planks") wzdłuż dołu drzwi
  B.extras.evo2 = function (root, v, mats) {
    const hw = v.width * 0.5;
    const span = v.wheelbase - v.wheelRadius * 2.45;
    [-1, 1].forEach(function (side) {
      U.addBox(root, 0.028, 0.24, span, mats.trim, side * (hw - 0.005), v.groundClearance + 0.22, 0, 0, 0, 0, false);
    });
  };
})(window.DriftGame);
// =========================================================
// UPDATE 6.0 — WARSZTAT TUNINGOWY (BODYSHOP, STANCE, DYNO)
// =========================================================
(function (DG) {
  'use strict';

  // 1. Głębokie, nasycone lakiery bez pasteli
  DG.PAINT_PALETTE = [
    { name: 'Racing Red', hex: '#ff1e00' },
    { name: 'Cobalt Blue', hex: '#0055ff' },
    { name: 'Solar Yellow', hex: '#ffcc00' },
    { name: 'Emerald Green', hex: '#00cc44' },
    { name: 'Electric Violet', hex: '#8800ff' },
    { name: 'Pure White', hex: '#f2f5fa' },
    { name: 'Obsidian Black', hex: '#121418' },
    { name: 'Blaze Orange', hex: '#ff5500' },
    { name: 'Cyan Pulse', hex: '#00c4ff' },
    { name: 'Crimson Wine', hex: '#990024' }
  ];

  DG.CALIPER_PALETTE = [
    { name: 'Brembo Red', hex: '#e60000' },
    { name: 'Racing Yellow', hex: '#ffcc00' },
    { name: 'Motorsport Gold', hex: '#d99b00' },
    { name: 'Neon Lime', hex: '#00ff44' },
    { name: 'M-Performance Blue', hex: '#0066ff' }
  ];

  // 2. Rozszerzenie obliczania statystyk o zestaw Turbo (NA / Single / Twin)
  const _origGetEffectiveStats = DG.getEffectiveStats;
  DG.getEffectiveStats = function (carSpec, tuning) {
    const eff = _origGetEffectiveStats(carSpec, tuning);
    const t = tuning || {};
    if (t.turboSetup === 'na') {
      eff.torqueCurve = 'high_rev';
      eff.turboLag = false;
    } else if (t.turboSetup === 'single') {
      eff.torqueCurve = 'big_turbo';
      eff.turboLag = true;
    } else if (t.turboSetup === 'twin') {
      eff.torqueCurve = 'biturbo_brutal';
      eff.turboLag = false;
    }
    return eff;
  };

  // Tekstura splotu karbonu pod maskę i skrzydła GT
  let workshopCarbonTex = null;
  function getWorkshopCarbonTexture() {
    if (workshopCarbonTex) return workshopCarbonTex;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#12151a';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#272c36' : '#0d0f13';
        ctx.fillRect(x, y, 7, 4);
        ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#181c24' : '#313846';
        ctx.fillRect(x, y + 4, 7, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    workshopCarbonTex = tex;
    return tex;
  }

  // Nakłada maskę wentylowaną (Vented Hood) lub pełną karbonową
  function applyCustomHood(exteriorGroup, v, hoodType) {
    if (!hoodType || hoodType === 'stock') return;

    const hoodStartZ = v.cabFrontZ + 0.08;
    const hoodEndZ = v.length * 0.5 - 0.16;
    const hoodLen = Math.max(0.84, hoodEndZ - hoodStartZ);
    const hoodMidZ = (hoodStartZ + hoodEndZ) * 0.5;
    const hoodMidY = (v.beltHeight + v.noseHeight) * 0.5 + 0.015;
    const hoodSlope = Math.atan2(v.beltHeight - v.noseHeight, hoodLen);
    const hoodW = v.width * Math.min(0.84, v.frontWidthScale * 0.86);

    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x262b35,
      map: getWorkshopCarbonTexture(),
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });
    const ventMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.85, metalness: 0.2 });

    const grp = new THREE.Group();
    grp.position.set(0, hoodMidY, hoodMidZ);
    grp.rotation.x = hoodSlope;

    if (hoodType === 'carbon') {
      const skin = new THREE.Mesh(new THREE.BoxGeometry(hoodW, 0.030, hoodLen * 0.94), carbonMat);
      skin.position.y = 0.012;
      skin.castShadow = true;
      grp.add(skin);
    } else if (hoodType === 'vented') {
      // Centralny głęboki wlot chłodzenia + dwa boczne żebrowane wyloty ciepła
      const centerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.036, 0.34), carbonMat);
      centerFrame.position.set(0, 0.020, 0.08);
      grp.add(centerFrame);
      const centerHole = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.042, 0.24), ventMat);
      centerHole.position.set(0, 0.021, 0.08);
      grp.add(centerHole);

      [-0.36, 0.36].forEach(function (sx) {
        const louverBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.026, 0.42), carbonMat);
        louverBox.position.set(sx, 0.018, -0.06);
        grp.add(louverBox);
        for (let l = -2; l <= 2; l++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.035), ventMat);
          slat.position.set(sx, 0.019, -0.06 + l * 0.075);
          grp.add(slat);
        }
      });
    }

    exteriorGroup.add(grp);
  }

  // Buduje duży tytanowy przelot JDM Cannon z przypalaną niebiesko-fioletową końcówką
  function addTitaniumJdmExhaust(exteriorGroup, v) {
    const rearZ = -v.length * 0.5;
    const rw = v.width * v.rearWidthScale;
    const hw = rw * 0.5;
    const px = -(hw - 0.34);
    const py = v.groundClearance + 0.085;
    const pz = rearZ - 0.05;

    const tiBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0d8e6,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.8
    });
    const burntBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a66ff,
      emissive: 0x0b1f66,
      emissiveIntensity: 0.45,
      metalness: 0.98,
      roughness: 0.10,
      clearcoat: 1.0
    });
    const burntVioletMat = new THREE.MeshPhysicalMaterial({
      color: 0x8822ee,
      metalness: 0.95,
      roughness: 0.14
    });

    const grp = new THREE.Group();
    grp.position.set(px, py, pz);
    grp.rotation.y = 0.24; // Charakterystyczny skos JDM!

    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.36, 16), tiBodyMat);
    muffler.rotation.x = Math.PI / 2;
    muffler.position.z = 0.14;
    grp.add(muffler);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.18, 16, 1, true), tiBodyMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.z = -0.02;
    grp.add(pipe);

    const violetRing = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 16, 1, true), burntVioletMat);
    violetRing.rotation.x = Math.PI / 2;
    violetRing.position.z = -0.09;
    grp.add(violetRing);

    const blueTip = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.075, 16, 1, true), burntBlueMat);
    blueTip.rotation.x = Math.PI / 2;
    blueTip.position.z = -0.14;
    grp.add(blueTip);

    const innerDark = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.02, 14),
      new THREE.MeshBasicMaterial({ color: 0x08080a })
    );
    innerDark.rotation.x = Math.PI / 2;
    innerDark.position.z = -0.11;
    grp.add(innerDark);

    exteriorGroup.add(grp);
    return [new THREE.Vector3(px - 0.04, py, pz - 0.18)];
  }

  // Aplikuje na żywo parametry Stance (gleba, camber, rozmiar felg, kolor zacisków) bez przebudowy bryły!
  DG.applyWorkshopStance = function (carMesh, tuning) {
    if (!carMesh || !carMesh.userData) return;
    const ud = carMesh.userData;
    const t = tuning || {};

    // 1. Rozmiar felg / kół (17" - 21" => skala 0.94 - 1.12)
    const wheelScale = typeof t.wheelScale === 'number' ? t.wheelScale : 1.0;
    const baseRadius = ud.dimensions ? ud.dimensions.wheelRadius : 0.31;
    const effWheelY = baseRadius * wheelScale;

    // 2. Pochylenie kół (Camber / Negatyw 0° do -12°)
    const camberDeg = typeof t.camberDeg === 'number' ? t.camberDeg : 0;
    const camberRad = THREE.MathUtils.degToRad(Math.abs(camberDeg));

    const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
    for (let i = 0; i < wheelKeys.length; i++) {
      const k = wheelKeys[i];
      const wObj = ud.wheels && ud.wheels[k];
      if (!wObj || !wObj.steerPivot) continue;

      const isLeft = (k === 'fl' || k === 'rl');
      wObj.steerPivot.position.y = effWheelY;

      if (wObj.camberPivot) {
        wObj.camberPivot.scale.setScalar(wheelScale);
        // Negatyw: góra koła pochyla się DO ŚRODKA nadkola (+Z dla lewej osi +X, -Z dla prawej -X)
        wObj.camberPivot.rotation.z = isLeft ? camberRad : -camberRad;
      }
    }

    // 3. Obniżenie zawieszenia (Ride Height: 0 mm do -65 mm)
    const rideMm = typeof t.rideHeightMm === 'number' ? t.rideHeightMm : 0;
    const rideOffset = rideMm / 1000;
    ud.baseChassisY = rideOffset;
    if (ud.chassis) {
      ud.chassis.position.y = rideOffset;
    }

    // 4. Kolor zacisków hamulcowych na żywo
    if (t.caliperColor && ud.caliperMaterials) {
      for (let c = 0; c < ud.caliperMaterials.length; c++) {
        ud.caliperMaterials[c].color.set(t.caliperColor);
        ud.caliperMaterials[c].needsUpdate = true;
      }
    }
  };

  // 3. Owinięcie DG.buildCarModel o funkcje Warsztatu (Bodykit, Camber, Gleba, Płomienie na Hamowni)
  const _origBuildCarModel = DG.buildCarModel;
  DG.buildCarModel = function (carSpec, tuning) {
    const t = tuning || {};

    // Kopiujemy specyfikację, aby modyfikacje z Warsztatu nie nadpisywały bazowego katalogu
    const specClone = Object.assign({}, carSpec);
    const vClone = Object.assign({}, carSpec.visual);
    specClone.visual = vClone;

    // Nadpisanie spojlera z Warsztatu
    if (t.spoilerType === 'none') {
      vClone.spoilerStyle = 'none';
    } else if (t.spoilerType === 'ducktail') {
      vClone.spoilerStyle = 'ducktail';
    } else if (t.spoilerType === 'gt_wing') {
      vClone.spoilerStyle = 'gt_wing';
    }

    // Nadpisanie wydechu z Warsztatu
    if (t.exhaustType === 'dual') {
      vClone.exhaustStyle = 'dual_split';
    } else if (t.exhaustType === 'jdm_titanium') {
      vClone.exhaustStyle = 'custom_jdm_ti';
    }

    // Nadpisanie koloru zacisków
    if (t.caliperColor) {
      specClone.caliperColor = new THREE.Color(t.caliperColor).getHex();
    }

    const root = _origBuildCarModel(specClone, t);
    const ud = root.userData;

    // A) Nadpisanie maski (Wentylowana / Karbonowa)
    if (t.hoodType && t.hoodType !== 'stock' && ud.exteriorGroup) {
      applyCustomHood(ud.exteriorGroup, vClone, t.hoodType);
    }

    // B) Tytanowy przelot JDM Cannon z niebieską końcówką
    if (t.exhaustType === 'jdm_titanium' && ud.exteriorGroup) {
      ud.exhaustTips = addTitaniumJdmExhaust(ud.exteriorGroup, vClone);
    }

    // C) Wstawienie pośredniego węzła camberPivot pod każdym steerPivot + zebranie materiałów zacisków
    const caliperMats = [];
    ['fl', 'fr', 'rl', 'rr'].forEach(function (k) {
      const wObj = ud.wheels && ud.wheels[k];
      if (!wObj || !wObj.steerPivot) return;

      const camberPivot = new THREE.Group();
      const children = wObj.steerPivot.children.slice();
      for (let i = 0; i < children.length; i++) {
        const ch = children[i];
        wObj.steerPivot.remove(ch);
        camberPivot.add(ch);
        // Zbieramy materiał zacisku (dziecko bezpośrednio w steerPivot, inne niż spinMesh)
        if (ch !== wObj.spinMesh && ch.isMesh && ch.material) {
          caliperMats.push(ch.material);
        }
      }
      wObj.steerPivot.add(camberPivot);
      wObj.camberPivot = camberPivot;
    });
    ud.caliperMaterials = caliperMats;

    // D) Płomienie wydechowe dla Testu na Hamowni w Garażu
    const garageFlames = [];
    const outerGeo = new THREE.ConeGeometry(0.068, 0.52, 8, 1, true);
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0, 0, -0.24);
    const innerGeo = new THREE.ConeGeometry(0.036, 0.30, 8, 1, true);
    innerGeo.rotateX(-Math.PI / 2);
    innerGeo.translate(0, 0, -0.14);

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff6600, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x33aaff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });

    const tips = ud.exhaustTips && ud.exhaustTips.length > 0 ? ud.exhaustTips : [];
    const attachGroup = ud.exteriorGroup || ud.chassis;
    tips.forEach(function (tipPos) {
      const fGrp = new THREE.Group();
      fGrp.position.copy(tipPos);
      fGrp.add(new THREE.Mesh(outerGeo, outerMat));
      fGrp.add(new THREE.Mesh(innerGeo, innerMat));
      fGrp.visible = false;
      attachGroup.add(fGrp);
      garageFlames.push(fGrp);
    });

    const flameLight = new THREE.PointLight(0xff6600, 0, 4.8, 1.8);
    flameLight.position.set(0, 0.25, -vClone.length * 0.5 - 0.35);
    attachGroup.add(flameLight);

    ud.garageFlames = garageFlames;
    ud.garageFlameLight = flameLight;
    ud.garageFlameTimer = 0;

    // Aplikacja początkowego Stance (Camber, Gleba, Rozmiar felg)
    DG.applyWorkshopStance(root, t);

    return root;
  };
})(window.DriftGame);
// =========================================================
// UPDATE 7.0 — CZĘŚĆ 1: 4-WARSTWOWE AŻUROWE KOŁA + 5 WZORÓW FELG + CONTACT SHADOW
// =========================================================
(function (DG) {
  'use strict';

  // Katalog 5 ażurowych wzorów alufelg (wykorzystywany też w Warsztacie w Części 2)
  DG.RIM_STYLES = [
    { id: 'bbs_rs', name: 'BBS RS / LM', short: 'BBS RS', price: 1800 },
    { id: 'te37', name: 'Volk TE37', short: 'TE37', price: 1500 },
    { id: 'meister_s1', name: 'Work Meister S1', short: 'MEISTER S1', price: 2200 },
    { id: 'oz_super', name: 'OZ Superturismo', short: 'OZ SUPER', price: 1400 },
    { id: 'style_66', name: 'BMW Style 66 / M-Par', short: 'M-PARALLEL', price: 0 }
  ];

  // Domyślny wzór z nowej piątki dla każdego z 11 samochodów
  function resolveRimDesign(carSpec, tuning) {
    if (tuning && tuning.rimStyle) return tuning.rimStyle;
    const id = carSpec ? carSpec.id : 'e36';
    if (id === 'e39') return 'bbs_rs';
    if (id === 'f82' || id === 'evo2') return 'oz_super';
    if (id === 'is200' || id === 's15') return 'te37';
    if (id === 'supra' || id === 'z350' || id === 'rx7') return 'meister_s1';
    return 'style_66';
  }

  // ---- PROCEDURALNE TEKSTURY: WENTYLOWANA TARCZA (MAP + BUMP) I CIEŃ KONTAKTOWY ----
  let proRotorMaps = null;
  function getProRotorMaps() {
    if (proRotorMaps) return proRotorMaps;
    const size = 256;
    const cColor = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cColor.width = cBump.width = size;
    cColor.height = cBump.height = size;
    const ctx = cColor.getContext('2d');
    const bCtx = cBump.getContext('2d');
    const cx = size * 0.5;
    const cy = size * 0.5;

    ctx.fillStyle = '#aeb7c4';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    // Szczotkowane rysy tokarskie
    for (let r = 46; r < 124; r += 2) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 4 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(20,24,30,0.20)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      bCtx.beginPath();
      bCtx.arc(cx, cy, r, 0, Math.PI * 2);
      bCtx.strokeStyle = r % 4 === 0 ? '#b8b8b8' : '#707070';
      bCtx.lineWidth = 1.2;
      bCtx.stroke();
    }

    // Nacięcia wentylacyjne i krzyżowe nawiercenia (cross-drilled & slotted)
    for (let i = 0; i < 12; i++) {
      const baseA = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = '#181c22';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(baseA) * 56, cy + Math.sin(baseA) * 56);
      ctx.lineTo(cx + Math.cos(baseA + 0.18) * 118, cy + Math.sin(baseA + 0.18) * 118);
      ctx.stroke();

      bCtx.strokeStyle = '#101010';
      bCtx.lineWidth = 3.5;
      bCtx.beginPath();
      bCtx.moveTo(cx + Math.cos(baseA) * 56, cy + Math.sin(baseA) * 56);
      bCtx.lineTo(cx + Math.cos(baseA + 0.18) * 118, cy + Math.sin(baseA + 0.18) * 118);
      bCtx.stroke();

      for (let d = 0; d < 3; d++) {
        const rr = 64 + d * 19;
        const aa = baseA + 0.25 + d * 0.05;
        ctx.fillStyle = '#0e1116';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 3.6, 0, Math.PI * 2);
        ctx.fill();

        bCtx.fillStyle = '#000000';
        bCtx.beginPath();
        bCtx.arc(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 3.8, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    // Anodowany ciemny dzwon środkowy tarczy
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(cx, cy, 50, 0, Math.PI * 2);
    ctx.fill();

    proRotorMaps = {
      map: new THREE.CanvasTexture(cColor),
      bumpMap: new THREE.CanvasTexture(cBump)
    };
    return proRotorMaps;
  }

  let sharedContactShadowTex = null;
  function getContactShadowTexture() {
    if (sharedContactShadowTex) return sharedContactShadowTex;
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Miękki, wielowarstwowy cień kontaktowy pod podwoziem (Ambient Occlusion)
    ctx.save();
    ctx.scale(1.0, 2.0);
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.25, w * 0.14, w * 0.5, h * 0.25, w * 0.48);
    grad.addColorStop(0.00, 'rgba(0, 0, 0, 0.92)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.76, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0.00)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.5);
    ctx.restore();

    // Dodatkowe ciemniejsze punkty pod 4 kołami
    const wheelPts = [
      [w * 0.22, h * 0.24], [w * 0.78, h * 0.24],
      [w * 0.22, h * 0.76], [w * 0.78, h * 0.76]
    ];
    for (let i = 0; i < wheelPts.length; i++) {
      const wx = wheelPts[i][0];
      const wy = wheelPts[i][1];
      const wg = ctx.createRadialGradient(wx, wy, 4, wx, wy, 36);
      wg.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
      wg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    sharedContactShadowTex = new THREE.CanvasTexture(canvas);
    return sharedContactShadowTex;
  }

  // Helper: precyzyjna szprycha 3D łącząca punkt na piaście (x1, y1, z1) z punktem na rancie (x2, y2, z2)
  const UP_Y = new THREE.Vector3(0, 1, 0);
  function addWheelSpoke3D(parent, p1, p2, depthX, widthTangential, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return null;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(depthX, len, widthTangential), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP_Y, dir.normalize());
    parent.add(mesh);
    return mesh;
  }

  // =========================================================
  // 4-WARSTWOWY GENERATOR AŻUROWYCH KÓŁ (ZERO PEŁNYCH WALCÓW!)
  // =========================================================
  DG.buildProWheel = function (radius, width, rimDesign, rimMat, caliperColorHex, isFront, isLeft) {
    const steerPivot = new THREE.Group();
    const camberPivot = new THREE.Group();
    const spinMesh = new THREE.Group();
    steerPivot.add(camberPivot);
    camberPivot.add(spinMesh);

    const outerSide = isLeft ? 1 : -1;
    const rimR = radius * 0.71;
    const halfW = width * 0.5;

    // ---- WARSTWA 1: PROFILOWANA OPONA Z LATHEGEOMETRY (PUSTA W ŚRODKU!) ----
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x141414,
      roughness: 0.85,
      metalness: 0.05
    });

    const tirePts = [
      new THREE.Vector2(rimR - 0.004, -halfW * 0.86),
      new THREE.Vector2(rimR + 0.016, -halfW * 0.92),
      new THREE.Vector2(rimR + (radius - rimR) * 0.56, -halfW * 0.99),
      new THREE.Vector2(radius - 0.026, -halfW * 0.95),
      new THREE.Vector2(radius, -halfW * 0.78),
      new THREE.Vector2(radius, 0),
      new THREE.Vector2(radius, halfW * 0.78),
      new THREE.Vector2(radius - 0.026, halfW * 0.95),
      new THREE.Vector2(rimR + (radius - rimR) * 0.56, halfW * 0.99),
      new THREE.Vector2(rimR + 0.016, halfW * 0.92),
      new THREE.Vector2(rimR - 0.004, halfW * 0.86),
      new THREE.Vector2(rimR - 0.010, halfW * 0.82),
      new THREE.Vector2(rimR - 0.010, -halfW * 0.82),
      new THREE.Vector2(rimR - 0.004, -halfW * 0.86)
    ];

    const tireGeo = new THREE.LatheGeometry(tirePts, 30);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    spinMesh.add(tireMesh);

    // ---- WARSTWA 2: PUSTY BĘBEN FELGI (BARREL) + GŁĘBOKI POLEROWANY RANT (LIP) ----
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x15181e,
      metalness: 0.65,
      roughness: 0.38,
      side: THREE.DoubleSide
    });
    const chromeLipMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f4fa,
      metalness: 0.96,
      roughness: 0.07,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.65,
      side: THREE.DoubleSide
    });

    // Otwarty na wylot bęben wewnętrzny (openEnded = true!)
    const innerBarrelGeo = new THREE.CylinderGeometry(rimR * 0.97, rimR * 0.97, width * 0.86, 28, 1, true);
    innerBarrelGeo.rotateZ(Math.PI / 2);
    spinMesh.add(new THREE.Mesh(innerBarrelGeo, barrelMat));

    // Zewnętrzny głęboki polerowany rant (Deep Dish Lip — głębszy w Meister S1 i BBS RS!)
    const isExtraDeep = (rimDesign === 'meister_s1' || rimDesign === 'bbs_rs');
    const lipDepth = width * (isExtraDeep ? 0.36 : 0.25);
    const lipGeo = new THREE.CylinderGeometry(rimR * 0.985, rimR * 0.935, lipDepth, 28, 1, true);
    lipGeo.rotateZ(Math.PI / 2);
    const lipMesh = new THREE.Mesh(lipGeo, chromeLipMat);
    lipMesh.position.x = outerSide * (halfW * 0.90 - lipDepth * 0.5);
    spinMesh.add(lipMesh);

    // Zaokrąglona zewnętrzna krawędź rantu (Torus)
    const outerBeadGeo = new THREE.TorusGeometry(rimR * 0.98, 0.015, 10, 30);
    outerBeadGeo.rotateY(Math.PI / 2);
    const outerBead = new THREE.Mesh(outerBeadGeo, chromeLipMat);
    outerBead.position.x = outerSide * (halfW * 0.88);
    spinMesh.add(outerBead);

    // Wewnętrzny pierścień mocowania szprych (stepped lip ring)
    const spokeRimX = outerSide * (halfW * 0.88 - lipDepth * 0.82);
    const stepRingGeo = new THREE.TorusGeometry(rimR * 0.91, 0.012, 8, 28);
    stepRingGeo.rotateY(Math.PI / 2);
    const stepRing = new THREE.Mesh(stepRingGeo, isExtraDeep ? chromeLipMat : rimMat);
    stepRing.position.x = spokeRimX;
    spinMesh.add(stepRing);

    // Śrubki skręcane 3-częściowej felgi na rancie (BBS RS / Work Meister S1)
    if (isExtraDeep) {
      const boltGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 6);
      boltGeo.rotateZ(Math.PI / 2);
      const boltCount = rimDesign === 'bbs_rs' ? 20 : 15;
      for (let b = 0; b < boltCount; b++) {
        const ba = (b / boltCount) * Math.PI * 2;
        const bolt = new THREE.Mesh(boltGeo, chromeLipMat);
        bolt.position.set(
          spokeRimX + outerSide * 0.010,
          Math.cos(ba) * (rimR * 0.89),
          Math.sin(ba) * (rimR * 0.89)
        );
        spinMesh.add(bolt);
      }
    }

    // ---- WARSTWA 3: WENTYLOWANA TARCZA (OBRACA SIĘ) + MASYWNY ZACISK (NIERUCHOMY!) ----
    const rotorMaps = getProRotorMaps();
    const rotorRadius = rimR * 0.80;
    const rotorX = outerSide * (width * 0.01);

    const rotorEdgeMat = new THREE.MeshStandardMaterial({ color: 0x8a93a0, metalness: 0.90, roughness: 0.28 });
    const rotorFaceMat = new THREE.MeshStandardMaterial({
      map: rotorMaps.map,
      bumpMap: rotorMaps.bumpMap,
      bumpScale: 0.015,
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.4
    });

    const rotorGeo = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.026, 28);
    rotorGeo.rotateZ(Math.PI / 2);
    const rotorMesh = new THREE.Mesh(rotorGeo, [rotorEdgeMat, rotorFaceMat, rotorFaceMat]);
    rotorMesh.position.x = rotorX;
    spinMesh.add(rotorMesh);

    // MASYWNY 6-TŁOCZKOWY ZACISK HAMULCOWY — przypięty do camberPivot (NIE KRĘCI SIĘ Z KOŁEM!)
    const caliperMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(caliperColorHex || '#e60000'),
      metalness: 0.42,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.3
    });
    const caliperAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fa,
      metalness: 0.85,
      roughness: 0.22
    });

    const caliperGroup = new THREE.Group();
    const calSideZ = isFront ? -1 : 1; // Z tyłu tarczy z przodu, z przodu tarczy z tyłu
    const calR = rotorRadius * 0.84;

    // 3 wyprofilowane segmenty tworzące realistyczny, zakrzywiony zacisk obejmujący tarczę
    const calAngles = [-0.32, 0.0, 0.32];
    for (let ca = 0; ca < calAngles.length; ca++) {
      const ang = calAngles[ca];
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.082, rotorRadius * 0.34, rotorRadius * 0.30),
        caliperMat
      );
      seg.position.set(
        rotorX + outerSide * 0.024,
        Math.sin(ang) * calR + 0.025,
        calSideZ * Math.cos(ang) * calR
      );
      seg.rotation.x = -calSideZ * ang;
      caliperGroup.add(seg);
    }

    // Charakterystyczny napis / płytka na zewnątrz zacisku (widoczna między szprychami!)
    const calPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, rotorRadius * 0.44, 0.024),
      caliperAccentMat
    );
    calPlate.position.set(rotorX + outerSide * 0.068, 0.025, calSideZ * calR);
    caliperGroup.add(calPlate);

    // Zacisk trafia na camberPivot (NIE na spinMesh!) -> stoi sztywno, gdy koło i tarcza wirują!
    camberPivot.add(caliperGroup);

    // ---- WARSTWA 4: AŻUROWE RAMIONA FELGI (5 WZORÓW Z PRAWDZIWYM PRZEŚWITEM) ----
    const hubX = outerSide * (isExtraDeep ? (width * 0.14) : (width * 0.17));
    const hubRadius = rimR * (rimDesign === 'bbs_rs' ? 0.30 : 0.24);

    // Piasta centralna i dekielek
    const hubGeo = new THREE.CylinderGeometry(hubRadius, hubRadius * 1.08, 0.042, 18);
    hubGeo.rotateZ(Math.PI / 2);
    const hubMesh = new THREE.Mesh(hubGeo, rimMat);
    hubMesh.position.x = hubX;
    spinMesh.add(hubMesh);

    if (rimDesign === 'bbs_rs') {
      // Klasyczna centralna śruba sześciokątna BBS (Hex Center Lock)
      const hexNutGeo = new THREE.CylinderGeometry(hubRadius * 0.56, hubRadius * 0.64, 0.036, 6);
      hexNutGeo.rotateZ(Math.PI / 2);
      const hexNut = new THREE.Mesh(hexNutGeo, chromeLipMat);
      hexNut.position.x = hubX + outerSide * 0.024;
      spinMesh.add(hexNut);
    } else {
      // 5 śrub mocujących + dekielek centralny
      const capGeo = new THREE.CylinderGeometry(hubRadius * 0.44, hubRadius * 0.44, 0.018, 16);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, barrelMat);
      cap.position.x = hubX + outerSide * 0.018;
      spinMesh.add(cap);

      const lugGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.022, 6);
      lugGeo.rotateZ(Math.PI / 2);
      for (let l = 0; l < 5; l++) {
        const la = (l / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, chromeLipMat);
        lug.position.set(
          hubX + outerSide * 0.022,
          Math.cos(la) * (hubRadius * 0.70),
          Math.sin(la) * (hubRadius * 0.70)
        );
        spinMesh.add(lug);
      }
    }

    const rStart = hubRadius * 0.85;
    const rEnd = rimR * 0.90;

    if (rimDesign === 'bbs_rs') {
      // 1. BBS RS / LM (Mesh): 8 krzyżujących się par V-szprych z prześwitami w kształcie diamentów
      const pairs = 8;
      for (let i = 0; i < pairs; i++) {
        const aBase = (i / pairs) * Math.PI * 2;
        const aMid = aBase + (Math.PI / pairs);
        const pHub = new THREE.Vector3(hubX, Math.cos(aBase) * rStart, Math.sin(aBase) * rStart);
        const pRimL = new THREE.Vector3(spokeRimX, Math.cos(aBase - 0.24) * rEnd, Math.sin(aBase - 0.24) * rEnd);
        const pRimR = new THREE.Vector3(spokeRimX, Math.cos(aBase + 0.24) * rEnd, Math.sin(aBase + 0.24) * rEnd);
        addWheelSpoke3D(spinMesh, pHub, pRimL, 0.018, 0.014, rimMat);
        addWheelSpoke3D(spinMesh, pHub, pRimR, 0.018, 0.014, rimMat);

        // Krzyżująca się cienka nitka wzoru mesh
        const pCrossA = new THREE.Vector3(
          (hubX + spokeRimX) * 0.5,
          Math.cos(aBase + 0.14) * (rimR * 0.62),
          Math.sin(aBase + 0.14) * (rimR * 0.62)
        );
        const pCrossB = new THREE.Vector3(
          (hubX + spokeRimX) * 0.5,
          Math.cos(aMid + 0.06) * (rimR * 0.62),
          Math.sin(aMid + 0.06) * (rimR * 0.62)
        );
        addWheelSpoke3D(spinMesh, pCrossA, pCrossB, 0.014, 0.010, rimMat);
      }
    } else if (rimDesign === 'te37') {
      // 2. Volk TE37 (6-Spoke): 6 szerokich, prostych, lekko wklęsłych ramion — maksymalny prześwit na zacisk!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p1 = new THREE.Vector3(hubX - outerSide * 0.015, Math.cos(a) * rStart, Math.sin(a) * rStart);
        const p2 = new THREE.Vector3(spokeRimX, Math.cos(a) * rEnd, Math.sin(a) * rEnd);
        addWheelSpoke3D(spinMesh, p1, p2, 0.022, 0.036, rimMat);
      }
    } else if (rimDesign === 'meister_s1') {
      // 3. Work Meister S1 (5-Spoke Deep Dish): 5 grubych, masywnych ramion osadzonych głęboko w rancie
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p1 = new THREE.Vector3(hubX, Math.cos(a) * rStart, Math.sin(a) * rStart);
        const p2 = new THREE.Vector3(spokeRimX, Math.cos(a) * rEnd, Math.sin(a) * rEnd);
        addWheelSpoke3D(spinMesh, p1, p2, 0.028, 0.044, rimMat);
      }
    } else if (rimDesign === 'oz_super') {
      // 4. OZ Superturismo (Multi-Spoke): 14 cienkich, prostych szprych rajdowych / DTM
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const p1 = new THREE.Vector3(hubX, Math.cos(a) * rStart, Math.sin(a) * rStart);
        const p2 = new THREE.Vector3(spokeRimX + outerSide * 0.012, Math.cos(a) * (rimR * 0.93), Math.sin(a) * (rimR * 0.93));
        addWheelSpoke3D(spinMesh, p1, p2, 0.020, 0.013, rimMat);
      }
    } else {
      // 5. BMW Style 66 / M-Parallel: 5 par równoległych podwójnych ramion
      const pairOffset = 0.028;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        // Wektor prostopadły do ramienia w płaszczyźnie YZ (daje idealnie RÓWNOLEGŁE pary!)
        const perpY = -sinA;
        const perpZ = cosA;

        [-1, 1].forEach(function (side) {
          const offY = perpY * pairOffset * side;
          const offZ = perpZ * pairOffset * side;
          const p1 = new THREE.Vector3(hubX, cosA * rStart + offY, sinA * rStart + offZ);
          const p2 = new THREE.Vector3(spokeRimX, cosA * rEnd + offY, sinA * rEnd + offZ);
          addWheelSpoke3D(spinMesh, p1, p2, 0.022, 0.020, rimMat);
        });
      }
    }

    return {
      steerPivot: steerPivot,
      camberPivot: camberPivot,
      spinMesh: spinMesh,
      caliperMaterial: caliperMat
    };
  };

  // =========================================================
  // PODMIANA KÓŁ I DODANIE CIENIA KONTAKTOWEGO W DG.buildCarModel
  // =========================================================
  const _v6BuildCarModel = DG.buildCarModel;
  DG.buildCarModel = function (carSpec, tuning) {
    const root = _v6BuildCarModel(carSpec, tuning);
    const ud = root.userData;
    const v = carSpec.visual;
    const t = tuning || {};

    // 1. Podmiana wszystkich 4 kół na nowe ażurowe 4-warstwowe koła
    if (ud && ud.wheels) {
      const rimDesign = resolveRimDesign(carSpec, t);
      const caliperHex = t.caliperColor || (carSpec.caliperColor ? '#' + carSpec.caliperColor.toString(16).padStart(6, '0') : '#e60000');
      const newCaliperMats = [];

      const keys = ['fl', 'fr', 'rl', 'rr'];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const oldW = ud.wheels[k];
        if (!oldW || !oldW.steerPivot) continue;

        const savedPos = oldW.steerPivot.position.clone();
        root.remove(oldW.steerPivot);

        const isFront = (k === 'fl' || k === 'fr');
        const isLeft = (k === 'fl' || k === 'rl');
        const proW = DG.buildProWheel(
          v.wheelRadius,
          v.wheelWidth,
          rimDesign,
          ud.rimMaterial,
          caliperHex,
          isFront,
          isLeft
        );
        proW.steerPivot.position.copy(savedPos);
        root.add(proW.steerPivot);

        ud.wheels[k] = proW;
        if (proW.caliperMaterial) newCaliperMats.push(proW.caliperMaterial);
      }

      ud.caliperMaterials = newCaliperMats;

      // Ponowna aplikacja gleby, negatywu (camber) i rozmiaru felg na nowe koła!
      if (typeof DG.applyWorkshopStance === 'function') {
        DG.applyWorkshopStance(root, t);
      }
    }

    // 2. Cień kontaktowy (Contact Shadow Plane / AO) pod podwoziem auta
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(v.width * 1.42, v.length * 1.18),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.018;
    shadowPlane.renderOrder = 0;
    root.add(shadowPlane);
    ud.contactShadow = shadowPlane;

    return root;
  };
})(window.DriftGame);