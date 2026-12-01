window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  DG._MapBuilders = {};

  // =========================================================
  // 1. RENDERER BEZ PASTELOWEGO FILTRA + SHADER SKYDOME
  // =========================================================
  function applyVividRendererSettings() {
    if (DG.Garage && typeof DG.Garage.getRenderer === 'function') {
      const r = DG.Garage.getRenderer();
      if (r) {
        r.toneMapping = THREE.NoToneMapping;
        r.toneMappingExposure = 1.0;
        if ('outputColorSpace' in r && THREE.SRGBColorSpace) {
          r.outputColorSpace = THREE.SRGBColorSpace;
        } else if (THREE.sRGBEncoding) {
          r.outputEncoding = THREE.sRGBEncoding;
        }
        // Usuwa stary filtr CSS, gdyby jeszcze wisiał na canvasie
        if (r.domElement) {
          r.domElement.style.filter = 'none';
        }
      }
    }
  }

  // Gładkie, proceduralne niebo na shaderze GLSL z miękką poświatą słoneczną (zero brzydkiej kropki!)
  function createProceduralSkyDome(sunVec, opts) {
    const o = opts || {};
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(o.topColor || 0x0044cc) },
        midColor: { value: new THREE.Color(o.midColor || 0x0066ff) },
        horizonColor: { value: new THREE.Color(o.horizonColor || 0x62b8ff) },
        groundColor: { value: new THREE.Color(o.groundColor || 0x165922) },
        sunDirection: { value: sunVec.clone().normalize() },
        sunColor: { value: new THREE.Color(o.sunColor || 0xfff0c8) }
      },
      vertexShader: [
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 midColor;',
        'uniform vec3 horizonColor;',
        'uniform vec3 groundColor;',
        'uniform vec3 sunDirection;',
        'uniform vec3 sunColor;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec3 dir = normalize(vWorldPos);',
        '  float h = dir.y;',
        '  vec3 col;',
        '  if (h >= 0.0) {',
        '    float t1 = smoothstep(0.0, 0.26, h);',
        '    float t2 = smoothstep(0.20, 0.85, h);',
        '    col = mix(horizonColor, midColor, t1);',
        '    col = mix(col, topColor, t2);',
        '  } else {',
        '    col = mix(horizonColor, groundColor, smoothstep(0.0, -0.32, h));',
        '  }',
        '  float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);',
        '  float wideGlow = pow(sunDot, 8.0) * 0.26;',
        '  float softGlow = pow(sunDot, 72.0) * 0.42;',
        '  col += sunColor * (wideGlow + softGlow) * smoothstep(-0.08, 0.14, h);',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n'),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });

    const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 24), skyMat);
    dome.renderOrder = -1;
    return dome;
  }

  function setupVividLighting(scene, opts) {
    const o = opts || {};
    const sunArr = o.sunPos || [190, 215, 135];
    const sunVec = new THREE.Vector3(sunArr[0], sunArr[1], sunArr[2]);

    scene.background = new THREE.Color(0x0066ff);
    // Minimalna mgła zachowująca pełne nasycenie dalekich obiektów
    scene.fog = new THREE.FogExp2(o.fogColor || 0x1a75ff, o.fogDensity !== undefined ? o.fogDensity : 0.0004);

    scene.add(createProceduralSkyDome(sunVec, {
      topColor: o.topColor || 0x0040c8,
      midColor: o.midColor || 0x0066ff,
      horizonColor: o.horizonColor || 0x5eb8ff,
      groundColor: o.groundColor || 0x185c22,
      sunColor: 0xfff2cf
    }));

    // Zbalansowane oświetlenie dla NoToneMapping (ostre cienie, głębokie barwy, zero przepaleń!)
    const hemi = new THREE.HemisphereLight(0x5eb6ff, o.groundLight || 0x223824, o.hemiIntensity || 0.56);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4d6, o.sunIntensity || 1.18);
    sun.position.copy(sunVec);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 25;
    sun.shadow.camera.far = 960;
    const sd = o.shadowExtent || 320;
    sun.shadow.camera.left = -sd;
    sun.shadow.camera.right = sd;
    sun.shadow.camera.top = sd;
    sun.shadow.camera.bottom = -sd;
    sun.shadow.bias = -0.00045;
    scene.add(sun);

    const rimFill = new THREE.DirectionalLight(0x3a9bff, 0.24);
    rimFill.position.set(-sunArr[0] * 0.65, 105, -sunArr[2] * 0.65);
    scene.add(rimFill);
  }

  // =========================================================
  // 2. PROCEDURALNE TEKSTURY (CIEMNY ASFALT #1c1e22, BETON, ELEWACJE)
  // =========================================================
  function createAsphaltTexture(variant, repeatCount) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    let baseHex = '#1c1e22';
    if (variant === 'concrete') baseHex = '#4b515a';
    else if (variant === 'miami') baseHex = '#1b1d22';

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - 0.5) * 26;
      const speckle = Math.random() > 0.965 ? 18 : 0;
      const d = grain + speckle;
      data[i] = Math.max(0, Math.min(255, data[i] + d));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + d));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + d));
    }
    ctx.putImageData(imgData, 0, 0);

    if (variant === 'concrete') {
      ctx.strokeStyle = 'rgba(14, 16, 20, 0.52)';
      ctx.lineWidth = 3;
      for (let g = 0; g <= size; g += 128) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(size, g);
        ctx.stroke();
      }
    } else {
      for (let k = 0; k < 20; k++) {
        ctx.fillStyle = k % 2 === 0 ? 'rgba(8, 9, 12, 0.14)' : 'rgba(65, 70, 80, 0.06)';
        ctx.beginPath();
        ctx.ellipse(
          Math.random() * size, Math.random() * size,
          20 + Math.random() * 58, 12 + Math.random() * 32,
          Math.random() * Math.PI, 0, Math.PI * 2
        );
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    const rep = repeatCount || 60;
    tex.repeat.set(rep, rep);
    tex.anisotropy = 8;
    return tex;
  }

  function createMiamiFacadeTexture(facadeHex, trimHex, floors) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = facadeHex;
    ctx.fillRect(0, 0, 256, 512);

    const rows = Math.max(4, Math.min(12, floors || 7));
    const cols = 5;
    const rowH = 512 / rows;
    const padX = 14;
    const colW = (256 - padX * 2) / cols;

    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, y0 + rowH - 6, 256, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(0, y0 + rowH, 256, 3);

      if (r === rows - 1) {
        ctx.fillStyle = '#0e1622';
        ctx.fillRect(14, y0 + 10, 228, rowH - 14);
        ctx.fillStyle = '#0099ff';
        for (let c = 0; c < cols; c++) {
          ctx.fillRect(padX + c * colW + 4, y0 + 14, colW - 8, rowH - 22);
        }
        continue;
      }

      for (let c = 0; c < cols; c++) {
        const wx = padX + c * colW + 5;
        const wy = y0 + 8;
        const ww = colW - 10;
        const wh = rowH - 20;

        ctx.fillStyle = '#0a121e';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

        const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        winGrad.addColorStop(0, '#0088ff');
        winGrad.addColorStop(0.55, '#004b99');
        winGrad.addColorStop(1, '#082040');
        ctx.fillStyle = winGrad;
        ctx.fillRect(wx, wy, ww, wh);

        ctx.strokeStyle = trimHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function createTougeRoadTexture() {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1c1e22';
    ctx.fillRect(0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - 0.5) * 24;
      data[i] = Math.max(0, Math.min(255, data[i] + grain));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
    }
    ctx.putImageData(imgData, 0, 0);

    ctx.fillStyle = 'rgba(6, 7, 10, 0.22)';
    ctx.fillRect(42, 0, 52, h);
    ctx.fillRect(162, 0, 52, h);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 0, 8, h);
    ctx.fillRect(w - 18, 0, 8, h);

    ctx.fillStyle = '#ffcc00';
    for (let y = 24; y < h; y += 128) {
      ctx.fillRect(w * 0.5 - 4, y, 8, 76);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  function createJapaneseSignTexture(isChevron) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (isChevron) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#e60000';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(74, 0);
      ctx.lineTo(118, 64);
      ctx.lineTo(74, 128);
      ctx.lineTo(20, 128);
      ctx.lineTo(64, 64);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, size - 16, size - 16);

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(42, 102);
      ctx.lineTo(42, 54);
      ctx.quadraticCurveTo(42, 34, 78, 34);
      ctx.stroke();

      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.moveTo(96, 34);
      ctx.lineTo(72, 18);
      ctx.lineTo(72, 50);
      ctx.closePath();
      ctx.fill();
    }
    return new THREE.CanvasTexture(canvas);
  }

  // =========================================================
  // 3. HELPERY GEOMETRII, ŚWIECĄCE CLIPPING ZONES I KOLIZJE
  // =========================================================
  function addCurbRing(scene, x, z, innerR, outerR, segments, matA, matB) {
    const group = new THREE.Group();
    const step = (Math.PI * 2) / segments;
    const midR = (innerR + outerR) * 0.5;
    const thickness = outerR - innerR;
    const segLen = (2 * Math.PI * midR) / segments;
    const geo = new THREE.BoxGeometry(thickness, 0.14, segLen * 0.96);

    for (let i = 0; i < segments; i++) {
      const angle = i * step;
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
      mesh.position.set(x + Math.cos(angle) * midR, 0.06, z + Math.sin(angle) * midR);
      mesh.rotation.y = -angle;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
  }

  function addCurbArc(scene, x, z, radius, width, startAngle, endAngle, segments, matA, matB) {
    const group = new THREE.Group();
    const span = endAngle - startAngle;
    const step = span / segments;
    const segLen = Math.abs(radius * step);
    const geo = new THREE.BoxGeometry(width, 0.13, segLen * 0.98);

    for (let i = 0; i < segments; i++) {
      const angle = startAngle + (i + 0.5) * step;
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
      mesh.position.set(x + Math.cos(angle) * radius, 0.06, z + Math.sin(angle) * radius);
      mesh.rotation.y = -angle;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
  }

  function addStraightCurb(scene, x, z, length, width, rotY, matA, matB) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;
    const count = Math.max(2, Math.round(length / 1.8));
    const step = length / count;
    const geo = new THREE.BoxGeometry(width, 0.11, step * 0.96);

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
      mesh.position.set(0, 0.055, -length * 0.5 + (i + 0.5) * step);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
  }

  function addPaintedArc(scene, x, z, radius, width, startAngle, endAngle, colorHex, yOffset, opacity) {
    const geo = new THREE.RingGeometry(radius - width * 0.5, radius + width * 0.5, 56, 1, startAngle, endAngle - startAngle);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: opacity !== undefined ? opacity : 0.94,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yOffset || 0.025, z);
    scene.add(mesh);
    return mesh;
  }

  function addPaintedStrip(scene, x, z, w, l, rotY, colorHex, yOffset, opacity) {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: opacity !== undefined && opacity < 1,
      opacity: opacity !== undefined ? opacity : 0.95,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yOffset || 0.024, z);
    if (rotY) mesh.rotation.y = rotY;
    scene.add(mesh);
    return mesh;
  }

  // Świecąca na ziemi strefa Clipping Zone (zielona -> złota po przejechaniu blisko bandy!)
  function addGlowingClipZone(scene, clippingZones, id, x, z, radius, label) {
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x00e65c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x00e65c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });

    const ringGeo = new THREE.RingGeometry(radius * 0.62, radius * 0.74, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, outerMat);
    ringMesh.position.set(x, 0.032, z);
    scene.add(ringMesh);

    const discGeo = new THREE.CircleGeometry(radius * 0.62, 36);
    discGeo.rotateX(-Math.PI / 2);
    const discMesh = new THREE.Mesh(discGeo, fillMat);
    discMesh.position.set(x, 0.030, z);
    scene.add(discMesh);

    clippingZones.push({
      id: id,
      x: x,
      z: z,
      radius: radius,
      label: label,
      ringMesh: ringMesh,
      outerMat: outerMat,
      fillMat: fillMat,
      goldTimer: 0
    });
  }

  function addArmcoBarrier(scene, colliders, x1, z1, x2, z2, withCollider) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;

    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(dx, dz);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.72, roughness: 0.34 });
    const railShadowMat = new THREE.MeshStandardMaterial({ color: 0x6c7582, metalness: 0.68, roughness: 0.44 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.65, roughness: 0.48 });

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    group.rotation.y = angle;

    const topWave = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, len), railMat);
    topWave.position.y = 0.78;
    topWave.castShadow = true;
    group.add(topWave);

    const midGroove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, len), railShadowMat);
    midGroove.position.y = 0.66;
    group.add(midGroove);

    const botWave = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, len), railMat);
    botWave.position.y = 0.54;
    botWave.castShadow = true;
    group.add(botWave);

    const postCount = Math.max(2, Math.round(len / 4.5));
    const postGeo = new THREE.BoxGeometry(0.12, 0.88, 0.12);
    const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
    const reflectorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.15);

    for (let i = 0; i <= postCount; i++) {
      const pz = -len * 0.5 + (i / postCount) * len;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(0, 0.44, pz);
      group.add(post);

      if (i % 2 === 0 && i > 0 && i < postCount) {
        const ref = new THREE.Mesh(reflectorGeo, reflectorMat);
        ref.position.set(0, 0.66, pz);
        group.add(ref);
      }
    }
    scene.add(group);

    if (withCollider && colliders) {
      const steps = Math.max(2, Math.ceil(len / 2.4));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        colliders.push({ type: 'circle', x: x1 + dx * t, z: z1 + dz * t, radius: 0.45, restitution: 0.28 });
      }
    }
  }

  function addTireWall(scene, colliders, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const count = Math.max(2, Math.floor(len / 1.15));

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.90 });
    const redTireMat = new THREE.MeshStandardMaterial({ color: 0xe60000, roughness: 0.52 });
    const whiteTireMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52 });
    const tireGeo = new THREE.TorusGeometry(0.38, 0.16, 8, 14);
    tireGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const tx = x1 + dx * t;
      const tz = z1 + dz * t;
      const bandColor = Math.floor(i / 2) % 2 === 0 ? redTireMat : whiteTireMat;

      for (let h = 0; h < 3; h++) {
        const mesh = new THREE.Mesh(tireGeo, h === 2 ? bandColor : tireMat);
        mesh.position.set(tx, 0.16 + h * 0.30, tz);
        mesh.castShadow = true;
        scene.add(mesh);
      }

      if (i % 2 === 0 || i === count - 1) {
        colliders.push({ type: 'circle', x: tx, z: tz, radius: 0.65, restitution: 0.40 });
      }
    }
  }

  function addRacingFlag(scene, animatedFlags, x, z, colorHex, height) {
    const h = height || 6.8;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.08, h, 8),
      new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.7, roughness: 0.35 })
    );
    pole.position.set(x, h * 0.5, z);
    pole.castShadow = true;
    scene.add(pole);

    const flagGeo = new THREE.PlaneGeometry(2.2, 1.1);
    flagGeo.translate(1.1, 0, 0);
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, side: THREE.DoubleSide })
    );
    flag.position.set(x, h - 0.65, z);
    flag.castShadow = true;
    scene.add(flag);

    animatedFlags.push({ mesh: flag, phase: x * 0.13 + z * 0.09 });
  }

  function addShippingContainer(scene, colliders, x, z, w, d, colorHex, yLevel) {
    const h = 2.85;
    const yBase = yLevel || 0;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, metalness: 0.22 })
    );
    body.position.set(x, yBase + h * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);

    const topFrame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08),
      new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.7 })
    );
    topFrame.position.set(x, yBase + h - 0.08, z);
    scene.add(topFrame);

    if (yBase < 0.5 && colliders) {
      colliders.push({
        type: 'aabb',
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        restitution: 0.25
      });
    }
  }

  function createConeFactory(scene, colliders, dynamicProps) {
    const baseGeo = new THREE.BoxGeometry(0.42, 0.05, 0.42);
    const coneGeo = new THREE.ConeGeometry(0.16, 0.62, 10);
    const stripeGeo = new THREE.CylinderGeometry(0.085, 0.125, 0.14, 10);

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff4400, roughness: 0.38 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.88 });

    return function spawnCone(x, z) {
      const group = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.025;
      group.add(base);

      const cone = new THREE.Mesh(coneGeo, orangeMat);
      cone.position.y = 0.34;
      cone.castShadow = true;
      group.add(cone);

      const stripe = new THREE.Mesh(stripeGeo, whiteMat);
      stripe.position.y = 0.38;
      group.add(stripe);

      group.position.set(x, 0, z);
      scene.add(group);

      const prop = { mesh: group, homeX: x, homeZ: z, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, knocked: false, resetTimer: 0 };
      dynamicProps.push(prop);

      colliders.push({
        type: 'circle',
        x: x,
        z: z,
        radius: 0.25,
        soft: true,
        onHit: function (carVx, carVz, nx, nz) {
          if (prop.knocked) return;
          prop.knocked = true;
          prop.resetTimer = 6.0;
          const speed = Math.hypot(carVx, carVz);
          const launch = Math.max(5.5, speed * 0.92);
          prop.vx = -nx * launch + (Math.random() - 0.5) * 3.0;
          prop.vz = -nz * launch + (Math.random() - 0.5) * 3.0;
          prop.vy = 2.6 + Math.min(3.8, speed * 0.14);
          prop.rx = (Math.random() - 0.5) * 12;
          prop.rz = (Math.random() - 0.5) * 12;
        }
      });
    };
  }

  function updateMapAnimations(dynamicProps, animatedFlags, clippingZones, dt, timeObj) {
    if (timeObj) timeObj.t += dt;

    for (let i = 0; i < dynamicProps.length; i++) {
      const p = dynamicProps[i];
      if (!p.knocked) continue;

      p.vy -= 18.0 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      if (p.mesh.position.y <= 0.14) {
        p.mesh.position.y = 0.14;
        p.vy = -p.vy * 0.28;
        p.vx *= 0.84;
        p.vz *= 0.84;
        p.rx *= 0.82;
        p.rz *= 0.82;
      }

      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.z += p.rz * dt;

      p.resetTimer -= dt;
      if (p.resetTimer <= 0) {
        p.knocked = false;
        p.vx = p.vy = p.vz = p.rx = p.rz = 0;
        p.mesh.position.set(p.homeX, 0, p.homeZ);
        p.mesh.rotation.set(0, 0, 0);
      }
    }

    if (animatedFlags && timeObj) {
      for (let f = 0; f < animatedFlags.length; f++) {
        const fl = animatedFlags[f];
        fl.mesh.rotation.y = Math.sin(timeObj.t * 3.8 + fl.phase) * 0.24;
      }
    }

    // Pulsacja stref Clipping Zones (zielone -> złote po trafieniu)
    if (clippingZones && timeObj) {
      const pulse = 0.72 + Math.sin(timeObj.t * 4.5) * 0.18;
      for (let c = 0; c < clippingZones.length; c++) {
        const cz = clippingZones[c];
        if (!cz.outerMat || !cz.fillMat) continue;
        if (cz.goldTimer > 0) {
          cz.goldTimer = Math.max(0, cz.goldTimer - dt);
          cz.outerMat.color.setHex(0xffcc00);
          cz.fillMat.color.setHex(0xffcc00);
          cz.outerMat.opacity = 0.95;
          cz.fillMat.opacity = 0.42;
        } else {
          cz.outerMat.color.setHex(0x00e65c);
          cz.fillMat.color.setHex(0x00e65c);
          cz.outerMat.opacity = pulse;
          cz.fillMat.opacity = 0.20;
        }
      }
    }
  }

  // Walidacja koliderów — wycina ewentualne NaN/undefined, żeby fizyka nigdy nie zawisła
  function sanitizeColliders(list) {
    const clean = [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c || !c.type) continue;
      if (c.type === 'bounds' || c.type === 'aabb') {
        if (isFinite(c.minX) && isFinite(c.maxX) && isFinite(c.minZ) && isFinite(c.maxZ)) {
          clean.push(c);
        }
      } else if (c.type === 'circle') {
        if (isFinite(c.x) && isFinite(c.z) && isFinite(c.radius) && c.radius > 0) {
          clean.push(c);
        }
      }
    }
    return clean;
  }

  // =========================================================
  // MAPA 1: PLAC TRENINGOWY — DRIFT PARK PRO (550 x 550 m)
  // =========================================================
  DG._MapBuilders.drift_park = function (envTexture) {
    const scene = new THREE.Scene();
    if (envTexture) scene.environment = envTexture;

    setupVividLighting(scene, {
      sunPos: [185, 220, 130],
      fogColor: 0x1a75ff,
      fogDensity: 0.0004,
      groundColor: 0x1b7a24,
      groundLight: 0x203a22,
      shadowExtent: 310
    });

    const colliders = [];
    const clippingZones = [];
    const dynamicProps = [];
    const animatedFlags = [];
    const timeObj = { t: 0 };

    // Soczysta ciemna zieleń trawy (#1b7a24)
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x1b7a24, roughness: 0.90 });
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.08;
    grass.receiveShadow = true;
    scene.add(grass);

    const gravel = new THREE.Mesh(
      new THREE.PlaneGeometry(590, 590),
      new THREE.MeshStandardMaterial({ color: 0x8f8266, roughness: 0.94 })
    );
    gravel.rotation.x = -Math.PI / 2;
    gravel.position.y = -0.04;
    gravel.receiveShadow = true;
    scene.add(gravel);

    const asphaltTex = createAsphaltTexture('track', 72);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(550, 550),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.84, metalness: 0.05 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.receiveShadow = true;
    scene.add(pad);

    colliders.push({ type: 'bounds', minX: -271.5, maxX: 271.5, minZ: -271.5, maxZ: 271.5 });

    // Krwistoczerwone tarki (#e60000) + czysta biel
    const redCurbMat = new THREE.MeshStandardMaterial({ color: 0xe60000, roughness: 0.45 });
    const whiteCurbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x7c848f, roughness: 0.86 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.92 });
    const spawnCone = createConeFactory(scene, colliders, dynamicProps);

    // Prosta startowa
    addPaintedStrip(scene, 0, -185, 20, 1.8, 0, 0xffffff, 0.025, 0.96);
    addPaintedStrip(scene, 0, -181, 20, 0.48, 0, 0xe60000, 0.025, 0.96);
    addPaintedStrip(scene, -11, -210, 0.36, 58, 0, 0xffffff, 0.022, 0.88);
    addPaintedStrip(scene, 11, -210, 0.36, 58, 0, 0xffffff, 0.022, 0.88);

    // Centralne rondo
    const islandR = 12.0;
    const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(islandR, islandR + 0.4, 0.32, 40), concreteMat);
    islandBase.position.set(0, 0.16, 0);
    islandBase.receiveShadow = true;
    scene.add(islandBase);

    const islandGrass = new THREE.Mesh(new THREE.CylinderGeometry(islandR - 1.0, islandR - 1.0, 0.36, 36), grassMat);
    islandGrass.position.set(0, 0.18, 0);
    scene.add(islandGrass);

    addCurbRing(scene, 0, 0, islandR, islandR + 1.5, 36, redCurbMat, whiteCurbMat);
    colliders.push({ type: 'circle', x: 0, z: 0, radius: islandR + 0.35, restitution: 0.3 });

    addPaintedArc(scene, 0, 0, 22.0, 6.5, 0, Math.PI * 2, 0x0b0c0e, 0.015, 0.40);
    addPaintedArc(scene, 0, 0, 25.0, 0.34, 0, Math.PI * 2, 0xffffff, 0.024, 0.94);
    addPaintedArc(scene, 0, 0, 36.5, 0.46, 0, Math.PI * 2, 0xffcc00, 0.024, 0.96);

    addGlowingClipZone(scene, clippingZones, 'dp_rondo_ne', 26, 22, 9.5, 'RONDO OUTER CLIP');
    addGlowingClipZone(scene, clippingZones, 'dp_rondo_sw', -26, -22, 9.5, 'RONDO EXIT CLIP');

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      spawnCone(Math.cos(a) * 38.8, Math.sin(a) * 38.8);
    }

    // Długa sekcja szybkich sweeperów (Wschód i Północ)
    addCurbArc(scene, 145, -135, 58, 2.0, -Math.PI * 0.55, Math.PI * 0.18, 24, redCurbMat, whiteCurbMat);
    addPaintedArc(scene, 145, -135, 76, 6.0, -Math.PI * 0.52, Math.PI * 0.16, 0x0b0c0e, 0.015, 0.36);
    addPaintedArc(scene, 145, -135, 96, 0.44, -Math.PI * 0.55, Math.PI * 0.18, 0xffffff, 0.024, 0.94);
    addGlowingClipZone(scene, clippingZones, 'dp_sweep_se', 228, -168, 12.0, 'SWEEPER SE CLIP');

    addCurbArc(scene, 165, 35, 42, 2.0, Math.PI * 0.65, Math.PI * 1.35, 20, redCurbMat, whiteCurbMat);
    addPaintedArc(scene, 165, 35, 62, 5.5, Math.PI * 0.68, Math.PI * 1.32, 0x0b0c0e, 0.015, 0.36);
    addGlowingClipZone(scene, clippingZones, 'dp_sweep_east', 238, 40, 12.0, 'FAST WALL CLIP');

    addCurbArc(scene, 130, 145, 56, 2.0, -Math.PI * 0.15, Math.PI * 0.60, 24, redCurbMat, whiteCurbMat);
    addPaintedArc(scene, 130, 145, 78, 6.5, -Math.PI * 0.12, Math.PI * 0.58, 0x0b0c0e, 0.015, 0.36);
    addPaintedArc(scene, 130, 145, 100, 0.44, -Math.PI * 0.15, Math.PI * 0.60, 0xffffff, 0.024, 0.94);
    addGlowingClipZone(scene, clippingZones, 'dp_sweep_ne', 185, 222, 13.0, 'HIGH-SPEED SWEEPER');

    addStraightCurb(scene, 12, 198, 48, 1.6, Math.PI / 2, redCurbMat, whiteCurbMat);
    addGlowingClipZone(scene, clippingZones, 'dp_north_clip', 12, 232, 11.5, 'NORTH OUTER ZONE');

    addTireWall(scene, colliders, 266, -210, 266, -90);
    addTireWall(scene, colliders, 266, 130, 266, 262);
    addTireWall(scene, colliders, 150, 266, 262, 266);
    addTireWall(scene, colliders, -266, 170, -266, 262);

    // Strefa Gymkhana (ósemki + filary + beczki)
    [{ x: -135, z: -55 }, { x: -135, z: 55 }].forEach(function (pt, idx) {
      addCurbRing(scene, pt.x, pt.z, 3.2, 4.4, 20, redCurbMat, whiteCurbMat);
      for (let t = 0; t < 4; t++) {
        const tire = new THREE.Mesh(
          new THREE.TorusGeometry(2.4, 0.52, 10, 22),
          t % 2 === 0 ? tireMat : whiteCurbMat
        );
        tire.rotation.x = Math.PI / 2;
        tire.position.set(pt.x, 0.38 + t * 0.50, pt.z);
        tire.castShadow = true;
        scene.add(tire);
      }
      colliders.push({ type: 'circle', x: pt.x, z: pt.z, radius: 3.1, restitution: 0.4 });
      addPaintedArc(scene, pt.x, pt.z, 22.0, 5.2, 0, Math.PI * 2, 0x0b0c0e, 0.015, 0.36);
      addPaintedArc(scene, pt.x, pt.z, 18.0, 0.32, 0, Math.PI * 2, 0xffffff, 0.024, 0.92);
      addPaintedArc(scene, pt.x, pt.z, 32.0, 0.42, 0, Math.PI * 2, 0xffcc00, 0.024, 0.95);
      addGlowingClipZone(scene, clippingZones, 'dp_fig8_' + idx, pt.x - 24, pt.z, 9.0, 'ÓSEMKA CLIP');
    });

    addGlowingClipZone(scene, clippingZones, 'dp_fig8_trans', -135, 0, 9.5, 'PRZEKŁADKA ÓSEMKI');

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xaab2bd, roughness: 0.72 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.45 });
    [
      [-215, 145], [-145, 145], [-215, 210], [-145, 210],
      [-220, -145], [-160, -190]
    ].forEach(function (pos, pIdx) {
      const px = pos[0];
      const pz = pos[1];
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 5.4, 16), pillarMat);
      col.position.set(px, 2.7, pz);
      col.castShadow = true;
      scene.add(col);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 0.65, 16), stripeMat);
      band.position.set(px, 2.4, pz);
      scene.add(band);

      for (let t = 0; t < 2; t++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.36, 8, 18), t === 0 ? tireMat : redCurbMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(px, 0.32 + t * 0.48, pz);
        scene.add(ring);
      }
      addPaintedArc(scene, px, pz, 7.2, 0.38, 0, Math.PI * 2, 0xffcc00, 0.025, 0.92);
      colliders.push({ type: 'circle', x: px, z: pz, radius: 2.25, restitution: 0.35 });
      if (pIdx < 2) addGlowingClipZone(scene, clippingZones, 'dp_gym_p_' + pIdx, px, pz + 10, 8.0, 'GYMKHANA 360°');
    });

    const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.08, 14);
    const barrelColors = [0xe60000, 0x0055ff, 0xffcc00, 0x00cc44];
    [
      [-92, 165], [-92, 215], [-225, 20], [-225, -45],
      [68, -110], [105, -25], [105, 95], [-68, -165]
    ].forEach(function (bg, idx) {
      [[0, 0], [1.0, 0.2], [0.48, -0.86]].forEach(function (off, oIdx) {
        const bx = bg[0] + off[0];
        const bz = bg[1] + off[1];
        const barrel = new THREE.Mesh(
          barrelGeo,
          new THREE.MeshStandardMaterial({ color: barrelColors[(idx + oIdx) % barrelColors.length], roughness: 0.40, metalness: 0.35 })
        );
        barrel.position.set(bx, 0.54, bz);
        barrel.castShadow = true;
        scene.add(barrel);
        colliders.push({ type: 'circle', x: bx, z: bz, radius: 0.52, restitution: 0.35 });
      });
    });

    addShippingContainer(scene, colliders, 75, -185, 12.2, 2.6, 0xe60000, 0);
    addShippingContainer(scene, colliders, 125, -48, 2.6, 12.2, 0x0055ff, 0);
    addShippingContainer(scene, colliders, 125, -34, 2.6, 12.2, 0xffcc00, 0);
    addShippingContainer(scene, colliders, -180, 178, 12.2, 2.6, 0x00aa38, 0);
    addShippingContainer(scene, colliders, -75, 118, 2.6, 12.2, 0xff5500, 0);
    addShippingContainer(scene, colliders, -238, -95, 2.6, 12.2, 0x0055ff, 0);

    for (let s = 0; s < 8; s++) spawnCone(35 + s * 14, -228 + (s % 2 === 0 ? -4 : 4));

    addArmcoBarrier(scene, null, -273, -273, 273, -273, false);
    addArmcoBarrier(scene, null, -273, 273, 273, 273, false);
    addArmcoBarrier(scene, null, -273, -273, -273, 273, false);
    addArmcoBarrier(scene, null, 273, -273, 273, 273, false);

    const flagColors = [0xe60000, 0xffcc00, 0x0066ff, 0xff5500, 0xffffff, 0x00cc44];
    for (let fx = -220; fx <= 220; fx += 44) {
      addRacingFlag(scene, animatedFlags, fx, 277, flagColors[Math.abs(fx) % flagColors.length], 7.5);
      addRacingFlag(scene, animatedFlags, fx, -277, flagColors[(Math.abs(fx) + 2) % flagColors.length], 7.5);
    }

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2b323e, metalness: 0.65, roughness: 0.38 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 0.30, roughness: 0.45 });
    const redBannerMat = new THREE.MeshStandardMaterial({ color: 0xe60000, roughness: 0.42 });
    const blueBannerMat = new THREE.MeshStandardMaterial({ color: 0x0055ff, roughness: 0.42 });

    [
      { x: -120, z: 292, rotY: 0, mat: redBannerMat },
      { x: 0, z: 292, rotY: 0, mat: blueBannerMat },
      { x: 120, z: 292, rotY: 0, mat: redBannerMat },
      { x: 292, z: -60, rotY: Math.PI / 2, mat: blueBannerMat },
      { x: 292, z: 75, rotY: Math.PI / 2, mat: redBannerMat }
    ].forEach(function (st) {
      const stand = new THREE.Group();
      stand.position.set(st.x, 0, st.z);
      stand.rotation.y = st.rotY;
      for (let row = 0; row < 6; row++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(66, 0.6, 1.4), row % 2 === 0 ? concreteMat : steelMat);
        step.position.set(0, 0.6 + row * 0.78, row * 1.4);
        step.castShadow = true;
        stand.add(step);
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(68, 0.35, 11.2), roofMat);
      canopy.position.set(0, 8.4, 3.8);
      canopy.rotation.x = 0.08;
      stand.add(canopy);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(66, 0.9, 0.24), st.mat);
      banner.position.set(0, 7.75, -1.75);
      stand.add(banner);
      scene.add(stand);
    });

    const paddock = new THREE.Group();
    paddock.position.set(-294, 0, -40);
    const hallBody = new THREE.Mesh(new THREE.BoxGeometry(18, 7.2, 200), new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.68 }));
    hallBody.position.set(0, 3.6, 0);
    hallBody.castShadow = true;
    paddock.add(hallBody);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.05, 200), redBannerMat);
    fascia.position.set(9.1, 6.45, 0);
    paddock.add(fascia);
    scene.add(paddock);

    return {
      id: 'drift_park',
      name: 'Plac Treningowy — Drift Park Pro',
      scene: scene,
      colliders: sanitizeColliders(colliders),
      clippingZones: clippingZones,
      spawn: { x: 0, z: -222, yaw: 0 },
      isNight: false,
      goldenHour: false,
      update: function (dt) { updateMapAnimations(dynamicProps, animatedFlags, clippingZones, dt, timeObj); }
    };
  };

  // =========================================================
  // MAPA 2: MIASTO MIAMI — OCEAN DRIVE (NAPRAWIONY CRASH + 650 x 650 m)
  // =========================================================
  DG._MapBuilders.miami = function (envTexture) {
    const scene = new THREE.Scene();
    if (envTexture) scene.environment = envTexture;

    setupVividLighting(scene, {
      sunPos: [-220, 210, -155],
      topColor: 0x003ec4,
      midColor: 0x0066ff,
      horizonColor: 0x4cc4ff,
      groundColor: 0x0088bb,
      fogColor: 0x1a75ff,
      fogDensity: 0.0004,
      groundLight: 0x22444a,
      shadowExtent: 340
    });

    const colliders = [];
    const clippingZones = [];
    const dynamicProps = [];
    const animatedFlags = [];
    const timeObj = { t: 0 };

    const asphaltTex = createAsphaltTexture('miami', 78);
    const cityGround = new THREE.Mesh(
      new THREE.PlaneGeometry(660, 660),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.80, metalness: 0.05 })
    );
    cityGround.rotation.x = -Math.PI / 2;
    cityGround.receiveShadow = true;
    scene.add(cityGround);

    colliders.push({ type: 'bounds', minX: -317, maxX: 317, minZ: -317, maxZ: 317 });

    // Promenada, złota plaża i głęboki turkusowy ocean (#00a8cc)
    const promenade = new THREE.Mesh(
      new THREE.BoxGeometry(680, 0.28, 18),
      new THREE.MeshStandardMaterial({ color: 0xebe4d5, roughness: 0.78 })
    );
    promenade.position.set(0, 0.14, -330);
    promenade.receiveShadow = true;
    scene.add(promenade);

    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 140),
      new THREE.MeshStandardMaterial({ color: 0xf0be4a, roughness: 0.88 })
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(0, -0.04, -408);
    beach.receiveShadow = true;
    scene.add(beach);

    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x0099cc,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.10
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2400, 900), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.16, -920);
    scene.add(ocean);

    addPaintedStrip(scene, 0, -474, 1800, 7.5, 0, 0xffffff, -0.02, 0.78);

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b8, roughness: 0.82 });
    const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0x9c958a, roughness: 0.85 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x1b7a24, roughness: 0.88 });

    // Żółto-białe pasy drogowe (#ffcc00 i #ffffff)
    function addCrosswalk(cx, cz, width, isHorizontalRoad) {
      const count = 8;
      const step = width / count;
      for (let i = 0; i < count; i++) {
        const off = -width * 0.5 + (i + 0.5) * step;
        if (isHorizontalRoad) addPaintedStrip(scene, cx, cz + off, 4.2, step * 0.52, 0, 0xffffff, 0.025, 0.96);
        else addPaintedStrip(scene, cx + off, cz, step * 0.52, 4.2, 0, 0xffffff, 0.025, 0.96);
      }
    }

    [-296, 0, 296].forEach(function (zPos) {
      const len = zPos === 0 ? 520 : 510;
      addPaintedStrip(scene, 0, zPos - 0.34, len, 0.26, 0, 0xffcc00, 0.023, 0.98);
      addPaintedStrip(scene, 0, zPos + 0.34, len, 0.26, 0, 0xffcc00, 0.023, 0.98);
      for (let x = -235; x <= 235; x += 18) {
        if (zPos === 0 && (Math.abs(x) < 28 || Math.abs(Math.abs(x) - 150) < 24)) continue;
        addPaintedStrip(scene, x, zPos - 8.5, 7.0, 0.24, 0, 0xffffff, 0.022, 0.90);
        addPaintedStrip(scene, x, zPos + 8.5, 7.0, 0.24, 0, 0xffffff, 0.022, 0.90);
      }
    });

    [-296, 0, 296].forEach(function (xPos) {
      const len = xPos === 0 ? 520 : 510;
      addPaintedStrip(scene, xPos - 0.34, 0, 0.26, len, 0, 0xffcc00, 0.023, 0.98);
      addPaintedStrip(scene, xPos + 0.34, 0, 0.26, len, 0, 0xffcc00, 0.023, 0.98);
      for (let z = -235; z <= 235; z += 18) {
        if (xPos === 0 && Math.abs(z) < 28) continue;
        addPaintedStrip(scene, xPos - 8.5, z, 0.24, 7.0, 0, 0xffffff, 0.022, 0.90);
        addPaintedStrip(scene, xPos + 8.5, z, 0.24, 7.0, 0, 0xffffff, 0.022, 0.90);
      }
    });

    [-150, 0, 150].forEach(function (p) {
      addCrosswalk(p, -270, 26, false);
      addCrosswalk(p, 270, 26, false);
    });

    // Palmy z głęboką zielenią
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.88 });
    const trunkRingMat = new THREE.MeshStandardMaterial({ color: 0x4f351e, roughness: 0.92 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x116b20, roughness: 0.62, side: THREE.DoubleSide });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x1e8f2c, roughness: 0.58, side: THREE.DoubleSide });
    const baseFrondGeo = new THREE.ConeGeometry(0.70, 2.5, 4);
    baseFrondGeo.scale(1.0, 1.0, 0.14);
    baseFrondGeo.translate(0, 1.25, 0);
    const tipFrondGeo = new THREE.ConeGeometry(0.56, 2.5, 4);
    tipFrondGeo.scale(1.0, 1.0, 0.12);
    tipFrondGeo.translate(0, 1.25, 0);

    function addPalmTree(x, z, height, leanAngle) {
      const palm = new THREE.Group();
      palm.position.set(x, 0, z);
      const segs = 5;
      const segH = height / segs;
      let curX = 0;
      let curY = 0;
      let curZ = 0;
      const ldx = Math.cos(leanAngle);
      const ldz = Math.sin(leanAngle);

      for (let i = 0; i < segs; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28 - i * 0.036, 0.31 - i * 0.036, segH + 0.12, 7),
          i % 2 === 0 ? trunkMat : trunkRingMat
        );
        const tilt = (i + 0.5) * 0.072;
        seg.position.set(curX + ldx * tilt * 0.5, curY + segH * 0.5, curZ + ldz * tilt * 0.5);
        seg.rotation.z = -ldx * tilt;
        seg.rotation.x = ldz * tilt;
        seg.castShadow = true;
        palm.add(seg);

        curX += ldx * tilt * 0.95;
        curZ += ldz * tilt * 0.95;
        curY += segH * 0.97;
      }

      const crown = new THREE.Group();
      crown.position.set(curX, curY, curZ);
      for (let f = 0; f < 6; f++) {
        const yaw = (f / 6) * Math.PI * 2;
        const frond = new THREE.Group();
        frond.rotation.order = 'YXZ';
        frond.rotation.y = yaw;
        frond.rotation.x = 1.08 + (f % 2) * 0.18;
        frond.add(new THREE.Mesh(baseFrondGeo, f % 2 === 0 ? leafDarkMat : leafLightMat));
        const tip = new THREE.Mesh(tipFrondGeo, leafLightMat);
        tip.position.set(0, 2.35, 0.12);
        tip.rotation.x = 0.54;
        frond.add(tip);
        crown.add(frond);
      }
      palm.add(crown);
      scene.add(palm);
    }

    // 3 ronda z palmami
    [
      { x: 0, z: 0, r: 13.0, hasFountain: true, label: 'GRAND PALM PLAZA' },
      { x: -150, z: 0, r: 10.5, hasFountain: false, label: 'WEST BAY ROUNDABOUT' },
      { x: 150, z: 0, r: 10.5, hasFountain: false, label: 'EAST MARINA ROUNDABOUT' }
    ].forEach(function (rb, idx) {
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(rb.r + 0.4, rb.r + 0.6, 0.32, 36), curbStoneMat);
      curb.position.set(rb.x, 0.16, rb.z);
      scene.add(curb);

      const lawn = new THREE.Mesh(new THREE.CylinderGeometry(rb.r - 0.5, rb.r - 0.5, 0.36, 36), grassMat);
      lawn.position.set(rb.x, 0.18, rb.z);
      scene.add(lawn);

      if (rb.hasFountain) {
        const basin = new THREE.Mesh(
          new THREE.CylinderGeometry(4.6, 5.0, 0.85, 24),
          new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.55 })
        );
        basin.position.set(rb.x, 0.65, rb.z);
        scene.add(basin);
        const water = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.12, 24), oceanMat);
        water.position.set(rb.x, 1.04, rb.z);
        scene.add(water);
      }

      const palmCount = rb.hasFountain ? 5 : 4;
      for (let p = 0; p < palmCount; p++) {
        const a = (p / palmCount) * Math.PI * 2 + idx * 0.4;
        addPalmTree(rb.x + Math.cos(a) * (rb.r * 0.62), rb.z + Math.sin(a) * (rb.r * 0.62), 9.4, a);
      }

      colliders.push({ type: 'circle', x: rb.x, z: rb.z, radius: rb.r + 0.4, restitution: 0.32 });
      addGlowingClipZone(scene, clippingZones, 'miami_rb_' + idx, rb.x, rb.z + rb.r + 8, 10.5, rb.label);
    });

    // Zewnętrzne bariery Armco i łuki narożne
    const outerLimit = 317;
    const cornerR = 54;
    const straightEnd = outerLimit - cornerR;

    addArmcoBarrier(scene, null, -straightEnd, -outerLimit, straightEnd, -outerLimit, false);
    addArmcoBarrier(scene, null, -straightEnd, outerLimit, straightEnd, outerLimit, false);
    addArmcoBarrier(scene, null, -outerLimit, -straightEnd, -outerLimit, straightEnd, false);
    addArmcoBarrier(scene, null, outerLimit, -straightEnd, outerLimit, straightEnd, false);

    [
      { cx: straightEnd, cz: -straightEnd, a0: -Math.PI / 2, a1: 0, id: 'miami_se', label: 'OCEAN DRIVE SWEEP' },
      { cx: straightEnd, cz: straightEnd, a0: 0, a1: Math.PI / 2, id: 'miami_ne', label: 'BAYSIDE CORNER' },
      { cx: -straightEnd, cz: straightEnd, a0: Math.PI / 2, a1: Math.PI, id: 'miami_nw', label: 'PALM AVE SWEEP' },
      { cx: -straightEnd, cz: -straightEnd, a0: Math.PI, a1: Math.PI * 1.5, id: 'miami_sw', label: 'SOUTH BEACH ENTRY' }
    ].forEach(function (cc) {
      const segs = 9;
      for (let i = 0; i < segs; i++) {
        const t0 = cc.a0 + (i / segs) * (cc.a1 - cc.a0);
        const t1 = cc.a0 + ((i + 1) / segs) * (cc.a1 - cc.a0);
        addArmcoBarrier(
          scene, colliders,
          cc.cx + Math.cos(t0) * cornerR, cc.cz + Math.sin(t0) * cornerR,
          cc.cx + Math.cos(t1) * cornerR, cc.cz + Math.sin(t1) * cornerR,
          true
        );
      }
      const midA = (cc.a0 + cc.a1) * 0.5;
      addGlowingClipZone(
        scene, clippingZones, cc.id,
        cc.cx + Math.cos(midA) * (cornerR - 12),
        cc.cz + Math.sin(midA) * (cornerR - 12),
        13.0, cc.label
      );
    });

    // Żywe, nasycone budynki Art Deco (NAPRAWIONO BŁĄD UŁAMKOWEGO INDEKSU!)
    const miamiPalette = [
      { facade: '#f5f7fa', trim: '#00a8cc' },
      { facade: '#00b3a4', trim: '#ffffff' },
      { facade: '#ff3b5c', trim: '#ffffff' },
      { facade: '#ffbf00', trim: '#ffffff' },
      { facade: '#0077ee', trim: '#ffffff' },
      { facade: '#ff5e1a', trim: '#ffffff' }
    ];

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x555e68, roughness: 0.82 });
    const cachedBldgStyles = miamiPalette.map(function (pal) {
      const tex = createMiamiFacadeTexture(pal.facade, pal.trim, 7);
      const wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58, metalness: 0.05 });
      const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.50 });
      return {
        mats: [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat],
        trimMat: trimMat
      };
    });

    function addArtDecoBuilding(x, z, w, d, h, styleIdx) {
      // Bezpieczny indeks całkowity (eliminuje przyczynę crasha Miami!)
      const safeIdx = Math.floor(Math.abs(styleIdx || 0)) % cachedBldgStyles.length;
      const st = cachedBldgStyles[safeIdx];
      if (!st) return;

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), st.mats);
      body.position.set(x, h * 0.5, z);
      body.castShadow = true;
      body.receiveShadow = true;
      scene.add(body);

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.9, d + 0.6), st.trimMat);
      parapet.position.set(x, h + 0.35, z);
      scene.add(parapet);

      const crownH = 2.4 + (safeIdx % 3) * 1.4;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, crownH, d * 0.58), st.trimMat);
      crown.position.set(x, h + 0.8 + crownH * 0.5, z);
      scene.add(crown);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.38, d + 1.6), st.trimMat);
      canopy.position.set(x, 4.2, z);
      scene.add(canopy);
    }

    const xRanges = [[-272, -166], [-134, -28], [28, 134], [166, 272]];
    const zRanges = [[-272, -166], [-134, -28], [28, 134], [166, 272]];

    for (let xi = 0; xi < xRanges.length; xi++) {
      for (let zi = 0; zi < zRanges.length; zi++) {
        const minX = xRanges[xi][0];
        const maxX = xRanges[xi][1];
        const minZ = zRanges[zi][0];
        const maxZ = zRanges[zi][1];
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const bw = maxX - minX;
        const bd = maxZ - minZ;

        const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.30, bd), sidewalkMat);
        deck.position.set(cx, 0.15, cz);
        deck.receiveShadow = true;
        scene.add(deck);

        const curb = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.24, bd + 0.5), curbStoneMat);
        curb.position.set(cx, 0.12, cz);
        scene.add(curb);

        colliders.push({ type: 'aabb', minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, restitution: 0.28 });

        const seed = xi * 5 + zi * 3;
        addArtDecoBuilding(cx - 22, cz - 20, 36, 36, 18 + (seed % 4) * 6, seed);
        addArtDecoBuilding(cx + 22, cz - 18, 34, 42, 28 + (seed % 5) * 7, seed + 2);
        addArtDecoBuilding(cx, cz + 24, 72, 32, 16 + (seed % 3) * 8, seed + 4);

        addPalmTree(minX + 5, minZ + 5, 8.6, seed * 0.5);
        addPalmTree(maxX - 5, maxZ - 5, 9.0, -seed * 0.4);
      }
    }

    // Panorama wieżowców w tle (indeksy całkowite!)
    let skyIdx = 0;
    for (let sx = -320; sx <= 320; sx += 80) {
      addArtDecoBuilding(sx, 365, 42, 34, 48 + (skyIdx % 3) * 16, skyIdx);
      skyIdx++;
    }
    for (let sz = -220; sz <= 280; sz += 85) {
      addArtDecoBuilding(-368, sz, 36, 40, 44 + (skyIdx % 3) * 14, skyIdx);
      addArtDecoBuilding(368, sz, 36, 40, 50 + (skyIdx % 3) * 15, skyIdx + 1);
      skyIdx++;
    }

    for (let px = -260; px <= 260; px += 26) {
      addPalmTree(px, -326, 10.2 + (Math.abs(px) % 3), 0.35 + px * 0.02);
      addPalmTree(px, 324, 9.6, -0.3 + px * 0.02);
    }
    for (let pz = -250; pz <= 250; pz += 32) {
      addPalmTree(-324, pz, 9.8, pz * 0.03);
      addPalmTree(324, pz, 9.8, -pz * 0.03);
    }

    return {
      id: 'miami',
      name: 'Miami — Ocean Drive',
      scene: scene,
      colliders: sanitizeColliders(colliders),
      clippingZones: clippingZones,
      spawn: { x: -80, z: -296, yaw: Math.PI / 2 },
      isNight: false,
      goldenHour: false,
      update: function (dt) { updateMapAnimations(dynamicProps, animatedFlags, clippingZones, dt, timeObj); }
    };
  };

  // =========================================================
  // MAPA 3: GÓRSKA PRZEŁĘCZ — TOUGE / HAKONE (~600 x 600 m)
  // =========================================================
  DG._MapBuilders.touge = function (envTexture) {
    const scene = new THREE.Scene();
    if (envTexture) scene.environment = envTexture;

    setupVividLighting(scene, {
      sunPos: [200, 210, 150],
      fogColor: 0x1a75ff,
      fogDensity: 0.0004,
      groundColor: 0x145e20,
      groundLight: 0x1e3820,
      shadowExtent: 340
    });

    const colliders = [];
    const clippingZones = [];
    const dynamicProps = [];
    const animatedFlags = [];
    const timeObj = { t: 0 };

    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({ color: 0x1b7a24, roughness: 0.92 })
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.y = -26;
    valleyFloor.receiveShadow = true;
    scene.add(valleyFloor);

    const valleyLake = new THREE.Mesh(
      new THREE.CircleGeometry(220, 36),
      new THREE.MeshPhysicalMaterial({ color: 0x0077dd, roughness: 0.15, clearcoat: 0.92 })
    );
    valleyLake.rotation.x = -Math.PI / 2;
    valleyLake.position.set(45, -25.4, -460);
    scene.add(valleyLake);

    const ctrlPts = [
      new THREE.Vector3(-180, 0, -245),
      new THREE.Vector3(-25, 0, -250),
      new THREE.Vector3(145, 0, -245),
      new THREE.Vector3(245, 0, -220),
      new THREE.Vector3(260, 0, -155),
      new THREE.Vector3(190, 0, -115),
      new THREE.Vector3(85, 0, -105),
      new THREE.Vector3(50, 0, -40),
      new THREE.Vector3(155, 0, -5),
      new THREE.Vector3(250, 0, 38),
      new THREE.Vector3(260, 0, 118),
      new THREE.Vector3(195, 0, 175),
      new THREE.Vector3(115, 0, 125),
      new THREE.Vector3(50, 0, 78),
      new THREE.Vector3(-25, 0, 120),
      new THREE.Vector3(-70, 0, 215),
      new THREE.Vector3(-165, 0, 248),
      new THREE.Vector3(-252, 0, 218),
      new THREE.Vector3(-260, 0, 145),
      new THREE.Vector3(-175, 0, 98),
      new THREE.Vector3(-108, 0, 42),
      new THREE.Vector3(-198, 0, -22),
      new THREE.Vector3(-255, 0, -100),
      new THREE.Vector3(-248, 0, -198)
    ];

    const curve = new THREE.CatmullRomCurve3(ctrlPts, true, 'catmullrom', 0.45);
    const totalLen = curve.getLength();
    const N = 260;
    const halfRoadW = 7.8;

    const pts = [];
    const tangents = [];
    const inNormals = [];
    const outNormals = [];
    const curvatures = [];

    for (let i = 0; i < N; i++) {
      const u = i / N;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      pts.push(p);
      tangents.push(t);
      inNormals.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
      outNormals.push(new THREE.Vector3(t.z, 0, -t.x).normalize());
    }

    for (let i = 0; i < N; i++) {
      const tPrev = tangents[(i - 2 + N) % N];
      const tNext = tangents[(i + 2) % N];
      const dot = Math.max(-1, Math.min(1, tPrev.x * tNext.x + tPrev.z * tNext.z));
      curvatures.push(Math.acos(dot));
    }

    function isClearOfRoad(x, z, skipIdx, minDist) {
      const minD2 = minDist * minDist;
      for (let j = 0; j < N; j += 2) {
        let diff = Math.abs(j - skipIdx);
        if (diff > N * 0.5) diff = N - diff;
        if (diff < 16) continue;
        const dx = x - pts[j].x;
        const dz = z - pts[j].z;
        if (dx * dx + dz * dz < minD2) return false;
      }
      return true;
    }

    const roadPositions = [];
    const roadUvs = [];
    const roadIndices = [];
    const segLenWorld = totalLen / N;

    for (let i = 0; i <= N; i++) {
      const idx = i % N;
      const p = pts[idx];
      const inN = inNormals[idx];
      const outN = outNormals[idx];

      roadPositions.push(p.x + inN.x * halfRoadW, 0.0, p.z + inN.z * halfRoadW);
      roadPositions.push(p.x + outN.x * halfRoadW, 0.0, p.z + outN.z * halfRoadW);

      const vCoord = (i * segLenWorld) / 14.0;
      roadUvs.push(0, vCoord);
      roadUvs.push(1, vCoord);

      if (i < N) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        roadIndices.push(a, c, b);
        roadIndices.push(b, c, d);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({ map: createTougeRoadTexture(), roughness: 0.82, metalness: 0.05 })
    );
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    function buildTerrainRibbon(isInner) {
      const positions = [];
      const indices = [];
      for (let i = 0; i <= N; i++) {
        const idx = i % N;
        const p = pts[idx];
        const n = isInner ? inNormals[idx] : outNormals[idx];
        const jitter = Math.sin(idx * 0.55) * 2.2 + Math.cos(idx * 1.15) * 1.4;

        const d0 = halfRoadW + (isInner ? 0.6 : 0.4);
        let d1 = halfRoadW + (isInner ? 7.5 : 9.0);
        let d2 = halfRoadW + (isInner ? 18.0 : 28.0);
        if (!isClearOfRoad(p.x + n.x * d2, p.z + n.z * d2, idx, halfRoadW + 3.5)) {
          d2 = halfRoadW + 9.0;
          d1 = halfRoadW + 4.5;
        }

        positions.push(p.x + n.x * d0, isInner ? -0.1 : -0.12, p.z + n.z * d0);
        positions.push(p.x + n.x * d1, isInner ? (10.5 + jitter) : (-9.5 + jitter * 0.4), p.z + n.z * d1);
        positions.push(p.x + n.x * d2, isInner ? (20.0 + jitter * 1.6) : -26.5, p.z + n.z * d2);

        if (i < N) {
          const r0 = i * 3;
          const r1 = (i + 1) * 3;
          indices.push(r0, r1, r0 + 1);
          indices.push(r0 + 1, r1, r1 + 1);
          indices.push(r0 + 1, r1 + 1, r0 + 2);
          indices.push(r0 + 2, r1 + 1, r1 + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: isInner ? 0x4b5257 : 0x1b7a24,
          roughness: 0.92,
          flatShading: true,
          side: THREE.DoubleSide
        })
      );
      mesh.receiveShadow = true;
      mesh.castShadow = isInner;
      scene.add(mesh);
    }

    buildTerrainRibbon(true);
    buildTerrainRibbon(false);

    const signWarnMat = new THREE.MeshStandardMaterial({ map: createJapaneseSignTexture(false), roughness: 0.4 });
    const signChevMat = new THREE.MeshStandardMaterial({ map: createJapaneseSignTexture(true), roughness: 0.4 });
    const postMetalMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, metalness: 0.65, roughness: 0.45 });
    const railMetalMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.72, roughness: 0.34 });

    const signPostGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.0, 6);
    const warnBoardGeo = new THREE.BoxGeometry(1.15, 1.15, 0.08);
    const chevBoardGeo = new THREE.BoxGeometry(1.35, 0.95, 0.08);

    const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a311e, roughness: 0.92 });
    const pineLeafDark = new THREE.MeshStandardMaterial({ color: 0x125e20, roughness: 0.76 });
    const pineLeafBright = new THREE.MeshStandardMaterial({ color: 0x1e802c, roughness: 0.72 });
    const pineTrunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.6, 6);
    const pineCone1 = new THREE.ConeGeometry(2.6, 5.2, 7);
    const pineCone2 = new THREE.ConeGeometry(2.0, 4.4, 7);
    const pineCone3 = new THREE.ConeGeometry(1.3, 3.4, 7);

    function addPineTree(x, y, z, scale) {
      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      tree.scale.setScalar(scale || 1.0);
      const trunk = new THREE.Mesh(pineTrunkGeo, pineTrunkMat);
      trunk.position.y = 1.8;
      tree.add(trunk);
      const c1 = new THREE.Mesh(pineCone1, pineLeafDark);
      c1.position.y = 4.6;
      c1.castShadow = true;
      tree.add(c1);
      const c2 = new THREE.Mesh(pineCone2, pineLeafBright);
      c2.position.y = 7.4;
      tree.add(c2);
      const c3 = new THREE.Mesh(pineCone3, pineLeafDark);
      c3.position.y = 9.8;
      tree.add(c3);
      scene.add(tree);
    }

    let clipCounter = 0;
    let lastClipIdx = -25;

    for (let i = 0; i < N; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % N];
      const in0 = inNormals[i];
      const in1 = inNormals[(i + 1) % N];
      const out0 = outNormals[i];
      const out1 = outNormals[(i + 1) % N];

      const ox0 = p0.x + out0.x * (halfRoadW + 0.55);
      const oz0 = p0.z + out0.z * (halfRoadW + 0.55);
      const ox1 = p1.x + out1.x * (halfRoadW + 0.55);
      const oz1 = p1.z + out1.z * (halfRoadW + 0.55);

      const rdx = ox1 - ox0;
      const rdz = oz1 - oz0;
      const rLen = Math.hypot(rdx, rdz);
      const railBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, rLen + 0.12), railMetalMat);
      railBeam.position.set((ox0 + ox1) * 0.5, 0.68, (oz0 + oz1) * 0.5);
      railBeam.rotation.y = Math.atan2(rdx, rdz);
      railBeam.castShadow = true;
      scene.add(railBeam);

      if (i % 2 === 0) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), postMetalMat);
        post.position.set(ox0, 0.42, oz0);
        scene.add(post);
      }

      const colR = 1.05;
      const colDist = halfRoadW + 1.15;
      colliders.push({ type: 'circle', x: p0.x + out0.x * colDist, z: p0.z + out0.z * colDist, radius: colR, restitution: 0.25 });
      colliders.push({ type: 'circle', x: p0.x + in0.x * colDist, z: p0.z + in0.z * colDist, radius: colR, restitution: 0.22 });

      const pmx = (p0.x + p1.x) * 0.5;
      const pmz = (p0.z + p1.z) * 0.5;
      const omx = (out0.x + out1.x) * 0.5;
      const omz = (out0.z + out1.z) * 0.5;
      const imx = (in0.x + in1.x) * 0.5;
      const imz = (in0.z + in1.z) * 0.5;
      colliders.push({ type: 'circle', x: pmx + omx * colDist, z: pmz + omz * colDist, radius: colR, restitution: 0.25 });
      colliders.push({ type: 'circle', x: pmx + imx * colDist, z: pmz + imz * colDist, radius: colR, restitution: 0.22 });

      if (i % 4 === 0) {
        const tx = p0.x + in0.x * (halfRoadW + 11.5);
        const tz = p0.z + in0.z * (halfRoadW + 11.5);
        if (isClearOfRoad(tx, tz, i, halfRoadW + 6.0)) addPineTree(tx, 12.0 + (i % 3) * 1.4, tz, 1.05 + (i % 4) * 0.14);
      }
      if (i % 6 === 0) {
        const vx = p0.x + out0.x * (halfRoadW + 24.0);
        const vz = p0.z + out0.z * (halfRoadW + 24.0);
        if (isClearOfRoad(vx, vz, i, halfRoadW + 14.0)) addPineTree(vx, -26.0, vz, 1.4 + (i % 3) * 0.25);
      }

      const curv = curvatures[i];
      if (curv > 0.24) {
        if (i % 2 === 0) {
          const roadYaw = Math.atan2(tangents[i].x, tangents[i].z);
          addPaintedStrip(scene, p0.x, p0.z, halfRoadW * 1.85, 0.85, roadYaw, 0xe60000, 0.025, 0.78);
        }
        if (i % 3 === 0) {
          const sPost = new THREE.Mesh(signPostGeo, postMetalMat);
          sPost.position.set(ox0 + out0.x * 0.7, 1.5, oz0 + out0.z * 0.7);
          scene.add(sPost);
          const board = new THREE.Mesh(chevBoardGeo, signChevMat);
          board.position.set(ox0 + out0.x * 0.7, 2.35, oz0 + out0.z * 0.7);
          board.lookAt(p0.x - tangents[i].x * 18, 2.35, p0.z - tangents[i].z * 18);
          scene.add(board);
        }
        if (i - lastClipIdx > 20) {
          lastClipIdx = i;
          clipCounter++;
          addGlowingClipZone(scene, clippingZones, 'touge_clip_' + clipCounter, p0.x, p0.z, 9.5, curv > 0.36 ? 'HAKONE HAIRPIN' : 'TOUGE APEX');
        }
      } else if (curv < 0.12 && curvatures[(i + 6) % N] > 0.26 && i % 5 === 0) {
        const wx = ox0 + out0.x * 0.85;
        const wz = oz0 + out0.z * 0.85;
        const wPost = new THREE.Mesh(signPostGeo, postMetalMat);
        wPost.position.set(wx, 1.5, wz);
        scene.add(wPost);
        const wBoard = new THREE.Mesh(warnBoardGeo, signWarnMat);
        wBoard.position.set(wx, 2.65, wz);
        wBoard.rotation.z = Math.PI / 4;
        wBoard.lookAt(p0.x - tangents[i].x * 24, 2.65, p0.z - tangents[i].z * 24);
        scene.add(wBoard);
      }
    }

    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x1b7a24, roughness: 0.90, flatShading: true });
    const peakSnowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.75, flatShading: true });
    [
      { x: 0, z: -690, r: 240, h: 175, snow: true },
      { x: -460, z: -520, r: 200, h: 130, snow: false },
      { x: 470, z: -480, r: 210, h: 140, snow: false },
      { x: 540, z: 120, r: 220, h: 155, snow: false },
      { x: -530, z: 190, r: 215, h: 145, snow: false },
      { x: 60, z: 590, r: 250, h: 165, snow: true }
    ].forEach(function (m) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 8), mtnMat);
      cone.position.set(m.x, -26 + m.h * 0.5, m.z);
      scene.add(cone);
      if (m.snow) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(m.r * 0.34, m.h * 0.34, 8), peakSnowMat);
        cap.position.set(m.x, -26 + m.h * 0.84, m.z);
        scene.add(cap);
      }
    });

    const spPt = pts[0];
    const spTan = tangents[0];
    const spYaw = Math.atan2(spTan.x, spTan.z);

    const gate = new THREE.Group();
    gate.position.set(spPt.x + spTan.x * 18, 0, spPt.z + spTan.z * 18);
    gate.rotation.y = spYaw;
    const redGateMat = new THREE.MeshStandardMaterial({ color: 0xe60000, roughness: 0.42 });
    [-halfRoadW - 1.2, halfRoadW + 1.2].forEach(function (gx) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.2, 10), redGateMat);
      col.position.set(gx, 3.6, 0);
      gate.add(col);
    });
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(halfRoadW * 2 + 4.4, 0.85, 0.65), redGateMat);
    crossBar.position.set(0, 7.0, 0);
    gate.add(crossBar);
    scene.add(gate);

    return {
      id: 'touge',
      name: 'Górska Przełęcz Touge',
      scene: scene,
      colliders: sanitizeColliders(colliders),
      clippingZones: clippingZones,
      spawn: { x: spPt.x, z: spPt.z, yaw: spYaw },
      isNight: false,
      goldenHour: false,
      update: function (dt) { updateMapAnimations(dynamicProps, animatedFlags, clippingZones, dt, timeObj); }
    };
  };

  // =========================================================
  // MAPA 4: PRZEMYSŁOWY PORT / DOKI (600 x 600 m)
  // =========================================================
  DG._MapBuilders.docks = function (envTexture) {
    const scene = new THREE.Scene();
    if (envTexture) scene.environment = envTexture;

    setupVividLighting(scene, {
      sunPos: [210, 215, -150],
      fogColor: 0x1a75ff,
      fogDensity: 0.0004,
      groundColor: 0x0066aa,
      groundLight: 0x263440,
      shadowExtent: 340
    });

    const colliders = [];
    const clippingZones = [];
    const dynamicProps = [];
    const animatedFlags = [];
    const timeObj = { t: 0 };

    const concreteTex = createAsphaltTexture('concrete', 54);
    const dockPad = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.84, metalness: 0.05 })
    );
    dockPad.rotation.x = -Math.PI / 2;
    dockPad.receiveShadow = true;
    scene.add(dockPad);

    const roadTex = createAsphaltTexture('track', 16);
    const alleyMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82 });
    const mainAlleyN = new THREE.Mesh(new THREE.PlaneGeometry(42, 580), alleyMat);
    mainAlleyN.rotation.x = -Math.PI / 2;
    mainAlleyN.position.set(0, 0.015, 0);
    mainAlleyN.receiveShadow = true;
    scene.add(mainAlleyN);

    const crossAlleyW = new THREE.Mesh(new THREE.PlaneGeometry(580, 38), alleyMat);
    crossAlleyW.rotation.x = -Math.PI / 2;
    crossAlleyW.position.set(0, 0.014, -145);
    crossAlleyW.receiveShadow = true;
    scene.add(crossAlleyW);

    const crossAlleyN = new THREE.Mesh(new THREE.PlaneGeometry(580, 38), alleyMat);
    crossAlleyN.rotation.x = -Math.PI / 2;
    crossAlleyN.position.set(0, 0.014, 165);
    crossAlleyN.receiveShadow = true;
    scene.add(crossAlleyN);

    colliders.push({ type: 'bounds', minX: -294, maxX: 294, minZ: -294, maxZ: 294 });

    // Niebieska woda portowa + nabrzeże + statek
    const harborWater = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshPhysicalMaterial({ color: 0x0077dd, roughness: 0.15, metalness: 0.2, clearcoat: 0.92 })
    );
    harborWater.rotation.x = -Math.PI / 2;
    harborWater.position.set(220, -3.2, -120);
    scene.add(harborWater);

    const quayMat = new THREE.MeshStandardMaterial({ color: 0x6c737d, roughness: 0.9 });
    const quayEast = new THREE.Mesh(new THREE.BoxGeometry(2.5, 4.2, 602), quayMat);
    quayEast.position.set(300, -1.9, 0);
    scene.add(quayEast);

    const quaySouth = new THREE.Mesh(new THREE.BoxGeometry(602, 4.2, 2.5), quayMat);
    quaySouth.position.set(0, -1.9, -300);
    scene.add(quaySouth);

    addPaintedStrip(scene, 297.5, 0, 2.0, 594, 0, 0xffcc00, 0.025, 0.95);
    addPaintedStrip(scene, 0, -297.5, 594, 2.0, 0, 0xffcc00, 0.025, 0.95);

    const ship = new THREE.Group();
    ship.position.set(348, -2.5, 10);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(44, 16, 260), new THREE.MeshStandardMaterial({ color: 0xb30000, roughness: 0.6 }));
    hull.position.y = 7.0;
    ship.add(hull);
    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(46, 3.0, 264), new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.7 }));
    deckTop.position.y = 15.5;
    ship.add(deckTop);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(36, 26, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    bridge.position.set(0, 28, -86);
    ship.add(bridge);
    const shipColors = [0xe60000, 0x0055ff, 0xff6600, 0xffcc00, 0x00aa44];
    for (let sr = 0; sr < 5; sr++) {
      for (let sc = 0; sc < 3; sc++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(10, 8, 28),
          new THREE.MeshStandardMaterial({ color: shipColors[(sr + sc) % shipColors.length], roughness: 0.48 })
        );
        box.position.set(-12 + sc * 12, 20.5, -45 + sr * 34);
        ship.add(box);
      }
    }
    scene.add(ship);

    addArmcoBarrier(scene, null, -296, -296, 296, -296, false);
    addArmcoBarrier(scene, null, -296, 296, 296, 296, false);
    addArmcoBarrier(scene, null, -296, -296, -296, 296, false);
    addArmcoBarrier(scene, null, 296, -296, 296, 296, false);

    // 4 suwnice portowe
    const craneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xff4400, roughness: 0.42, metalness: 0.3 });
    const craneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const craneDarkMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.6, metalness: 0.5 });

    [-185, -60, 65, 190].forEach(function (cz) {
      const crane = new THREE.Group();
      crane.position.set(264, 0, cz);
      [-16, 16].forEach(function (lx) {
        [-9, 9].forEach(function (lz) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 34, 2.4), craneOrangeMat);
          leg.position.set(lx, 17, lz);
          leg.castShadow = true;
          crane.add(leg);
          const wx = 264 + lx;
          const wz = cz + lz;
          colliders.push({ type: 'aabb', minX: wx - 1.35, maxX: wx + 1.35, minZ: wz - 1.35, maxZ: wz + 1.35, restitution: 0.28 });
        });
        const railBeam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 22), craneDarkMat);
        railBeam.position.set(lx, 1.1, 0);
        crane.add(railBeam);
      });
      const portalMid = new THREE.Mesh(new THREE.BoxGeometry(34, 2.0, 20), craneWhiteMat);
      portalMid.position.set(0, 18, 0);
      crane.add(portalMid);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(92, 2.6, 12), craneOrangeMat);
      boom.position.set(16, 34, 0);
      boom.castShadow = true;
      crane.add(boom);
      const apex = new THREE.Mesh(new THREE.BoxGeometry(22, 12, 16), craneWhiteMat);
      apex.position.set(0, 41, 0);
      crane.add(apex);
      scene.add(crane);
    });

    // 2 otwarte hale magazynowe (przelot na wylot!)
    const hallWallMat = new THREE.MeshStandardMaterial({ color: 0x243447, roughness: 0.58, metalness: 0.35 });
    const hallRoofMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.55 });
    const hallBeamMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.42 });
    const hallFloorMat = new THREE.MeshStandardMaterial({ color: 0x32373e, roughness: 0.68 });

    function addDriveThroughWarehouse(cx, cz, length, width, alongZ, clipLabel) {
      const h = 13.5;
      const wallT = 1.6;
      const grp = new THREE.Group();
      grp.position.set(cx, 0, cz);
      if (!alongZ) grp.rotation.y = Math.PI / 2;

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width - 2, length), hallFloorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.02;
      floor.receiveShadow = true;
      grp.add(floor);

      [-1, 1].forEach(function (side) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, length), hallWallMat);
        wall.position.set(side * (width * 0.5), h * 0.5, 0);
        wall.castShadow = true;
        grp.add(wall);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, 1.1, length), hallBeamMat);
        stripe.position.set(side * (width * 0.5), 0.55, 0);
        grp.add(stripe);
      });

      const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 0.8, length + 1.5), hallRoofMat);
      roof.position.set(0, h + 0.4, 0);
      roof.castShadow = true;
      grp.add(roof);

      for (let t = -length * 0.45; t <= length * 0.45; t += 16) {
        const truss = new THREE.Mesh(new THREE.BoxGeometry(width, 0.75, 0.65), hallBeamMat);
        truss.position.set(0, h - 0.6, t);
        grp.add(truss);
      }
      scene.add(grp);

      if (alongZ) {
        [-1, 1].forEach(function (side) {
          const wx = cx + side * (width * 0.5);
          colliders.push({ type: 'aabb', minX: wx - wallT * 0.55, maxX: wx + wallT * 0.55, minZ: cz - length * 0.5, maxZ: cz + length * 0.5, restitution: 0.25 });
        });
      } else {
        [-1, 1].forEach(function (side) {
          const wz = cz + side * (width * 0.5);
          colliders.push({ type: 'aabb', minX: cx - length * 0.5, maxX: cx + length * 0.5, minZ: wz - wallT * 0.55, maxZ: wz + wallT * 0.55, restitution: 0.25 });
        });
      }
      addGlowingClipZone(scene, clippingZones, 'docks_hall_' + cx, cx, cz, 13.5, clipLabel);
    }

    addDriveThroughWarehouse(-135, 35, 92, 36, true, 'HALA ZACHÓD DRIFT');
    addDriveThroughWarehouse(115, 165, 96, 36, false, 'HALA KEJA DRIFT');

    // Kolorowe klastry kontenerów
    const cColors = [0xe60000, 0x0055ff, 0xff5500, 0xffcc00, 0x00aa44];
    function addContainerCluster(x, z, cols, rows, alongZ, colorOffset, stacked) {
      const w = alongZ ? 2.7 : 12.2;
      const d = alongZ ? 12.2 : 2.7;
      const gapX = alongZ ? 3.2 : 13.0;
      const gapZ = alongZ ? 13.0 : 3.2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = x + (c - (cols - 1) * 0.5) * gapX;
          const pz = z + (r - (rows - 1) * 0.5) * gapZ;
          const col1 = cColors[(colorOffset + r + c) % cColors.length];
          addShippingContainer(scene, colliders, px, pz, w, d, col1, 0);
          if (stacked && (r + c) % 2 === 0) {
            const col2 = cColors[(colorOffset + r + c + 2) % cColors.length];
            addShippingContainer(scene, null, px, pz, w, d, col2, 2.85);
          }
        }
      }
    }

    addContainerCluster(-85, -210, 2, 2, true, 0, true);
    addContainerCluster(-215, -210, 2, 2, true, 2, true);
    addContainerCluster(-220, -90, 2, 3, true, 1, true);
    addContainerCluster(-65, -75, 2, 2, false, 3, false);
    addContainerCluster(82, -215, 2, 2, true, 1, true);
    addContainerCluster(178, -215, 2, 2, true, 4, true);
    addContainerCluster(95, -75, 2, 2, false, 0, true);
    addContainerCluster(185, -75, 2, 2, true, 2, true);
    addContainerCluster(90, 48, 2, 3, true, 3, true);
    addContainerCluster(185, 52, 2, 3, true, 0, true);
    addContainerCluster(-225, 165, 2, 3, true, 4, true);
    addContainerCluster(-140, 240, 2, 2, false, 1, true);
    addContainerCluster(-62, 225, 2, 2, true, 2, true);
    addContainerCluster(105, 245, 3, 2, false, 0, true);

    // Słupy z oponami + świecące strefy Clipping Zones
    const poleSteelMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, metalness: 0.55, roughness: 0.38 });
    const tireDarkMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.90 });
    const tireRedMat = new THREE.MeshStandardMaterial({ color: 0xe60000, roughness: 0.55 });
    const tireGeo = new THREE.TorusGeometry(0.95, 0.34, 8, 16);
    tireGeo.rotateX(Math.PI / 2);

    [
      { x: 0, z: -145, label: 'MAIN DOCK APEX' },
      { x: 0, z: 35, label: 'CENTER CONTAINER CLIP' },
      { x: 0, z: 165, label: 'NORTH ALLEY PIVOT' },
      { x: -135, z: -145, label: 'SW YARD HAIRPIN' },
      { x: 140, z: -145, label: 'SE CONTAINER SWEEP' },
      { x: 225, z: 165, label: 'CRANE QUAY CLIP' },
      { x: -230, z: 35, label: 'WEST ALLEY TURN' }
    ].forEach(function (cp, idx) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 12), poleSteelMat);
      pole.position.set(cp.x, 3.1, cp.z);
      pole.castShadow = true;
      scene.add(pole);

      for (let t = 0; t < 3; t++) {
        const tr = new THREE.Mesh(tireGeo, t === 2 ? tireRedMat : tireDarkMat);
        tr.position.set(cp.x, 0.32 + t * 0.52, cp.z);
        tr.castShadow = true;
        scene.add(tr);
      }

      colliders.push({ type: 'circle', x: cp.x, z: cp.z, radius: 1.45, restitution: 0.38 });
      addGlowingClipZone(scene, clippingZones, 'docks_pole_' + idx, cp.x, cp.z, 10.5, cp.label);
    });

    const flagCols = [0xff5500, 0xffcc00, 0x0066ff, 0xe60000];
    for (let i = 0; i < 6; i++) addRacingFlag(scene, animatedFlags, -250 + i * 100, -292, flagCols[i % flagCols.length], 8.0);

    const spawnCone = createConeFactory(scene, colliders, dynamicProps);
    for (let c = 0; c < 6; c++) {
      spawnCone(-18, -225 + c * 12);
      spawnCone(18, -225 + c * 12);
    }

    return {
      id: 'docks',
      name: 'Port Kontenerowy — Industrial Docks',
      scene: scene,
      colliders: sanitizeColliders(colliders),
      clippingZones: clippingZones,
      spawn: { x: 0, z: -250, yaw: 0 },
      isNight: false,
      goldenHour: false,
      update: function (dt) { updateMapAnimations(dynamicProps, animatedFlags, clippingZones, dt, timeObj); }
    };
  };

  // =========================================================
  // BEZPIECZNA FABRYKA MAP Z OCHRONĄ TRY...CATCH
  // =========================================================
  DG.createMap = function (mapId, envTexture) {
    applyVividRendererSettings();
    const id = (mapId && DG._MapBuilders[mapId]) ? mapId : 'drift_park';
    try {
      const mapObj = DG._MapBuilders[id](envTexture);
      if (mapObj && mapObj.colliders) {
        mapObj.colliders = sanitizeColliders(mapObj.colliders);
      }
      return mapObj;
    } catch (err) {
      console.error('Blad ladowania mapy "' + id + '", przejscie awaryjne na Plac Treningowy:', err);
      return DG._MapBuilders.drift_park(envTexture);
    }
  };
})(window.DriftGame);
// =========================================================
// UPDATE 7.0 — CZĘŚĆ 1: NEXT-GEN PBR (PMREM ENVMAP + BUMP/ROUGHNESS MAPS)
// =========================================================
(function (DG) {
  'use strict';

  const envMapCache = {};
  const pbrTexCache = {};

  // ---- 1. DYNAMICZNA PROCEDURALNA MAPA ŚRODOWISKOWA (PMREMGenerator) ----
  // Nadaje lakierom, szybom, chromowanym nerkom i polerowanym rantom prawdziwe odbicia nieba i słońca!
  function getDynamicOutdoorEnvMap(renderer, mapId) {
    if (!renderer) return null;
    const key = mapId === 'miami' ? 'miami' : (mapId === 'docks' ? 'docks' : 'day');
    if (envMapCache[key]) return envMapCache[key];

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();

    // Wirtualna kopuła z wyraźnym kontrastem nieba, horyzontu, pasm chmur i słońca dla ostrych refleksów
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (key === 'miami') {
      grad.addColorStop(0.00, '#0044cc');
      grad.addColorStop(0.32, '#0077ff');
      grad.addColorStop(0.49, '#8cd6ff');
      grad.addColorStop(0.51, '#0099cc');
      grad.addColorStop(0.65, '#1d2630');
      grad.addColorStop(1.00, '#101318');
    } else if (key === 'docks') {
      grad.addColorStop(0.00, '#0048cc');
      grad.addColorStop(0.35, '#1a80ff');
      grad.addColorStop(0.49, '#b8e2ff');
      grad.addColorStop(0.51, '#32485c');
      grad.addColorStop(1.00, '#161a20');
    } else {
      grad.addColorStop(0.00, '#0044cc');
      grad.addColorStop(0.34, '#0072ff');
      grad.addColorStop(0.49, '#a6dbff');
      grad.addColorStop(0.51, '#1b6e24');
      grad.addColorStop(0.68, '#1a2024');
      grad.addColorStop(1.00, '#101216');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Miękkie pasma białych chmur odbijające się na masce i dachu auta
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 37) % 512, 42 + (i % 4) * 18, 28 + (i % 3) * 18, 7 + (i % 2) * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jasny refleks słoneczny w odbiciach
    const sunGrad = ctx.createRadialGradient(140, 74, 4, 140, 74, 46);
    sunGrad.addColorStop(0.0, 'rgba(255, 252, 235, 1.0)');
    sunGrad.addColorStop(0.35, 'rgba(255, 238, 190, 0.65)');
    sunGrad.addColorStop(1.0, 'rgba(255, 230, 170, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(85, 20, 110, 110);

    const envTex = new THREE.CanvasTexture(c);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envScene.add(new THREE.Mesh(
      new THREE.SphereGeometry(40, 24, 16),
      new THREE.MeshBasicMaterial({ map: envTex, side: THREE.BackSide })
    ));

    const rt = pmrem.fromScene(envScene, 0.02);
    pmrem.dispose();
    envTex.dispose();

    envMapCache[key] = rt.texture;
    return rt.texture;
  }

  // ---- 2. WYSOKIEJ ROZDZIELCZOŚCI PROCEDURALNE TEKSTURY PBR (MAP + BUMP + ROUGHNESS) ----
  function getPbrSurfaceSet(type) {
    if (pbrTexCache[type]) return pbrTexCache[type];

    const size = 512;
    const cMap = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    cMap.width = cBump.width = cRough.width = size;
    cMap.height = cBump.height = cRough.height = size;

    const mCtx = cMap.getContext('2d');
    const bCtx = cBump.getContext('2d');
    const rCtx = cRough.getContext('2d');

    if (type === 'asphalt') {
      mCtx.fillStyle = '#1d2025';
      mCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#c8c8c8'; // chropowaty asfalt bazowy
      rCtx.fillRect(0, 0, size, size);

      const mImg = mCtx.getImageData(0, 0, size, size);
      const bImg = bCtx.getImageData(0, 0, size, size);
      const rImg = rCtx.getImageData(0, 0, size, size);
      const md = mImg.data;
      const bd = bImg.data;
      const rd = rImg.data;

      for (let i = 0; i < md.length; i += 4) {
        const n = (Math.random() - 0.5) * 30;
        const pebble = Math.random() > 0.94 ? 26 : 0;
        const delta = n + pebble;

        md[i] = Math.max(0, Math.min(255, md[i] + delta));
        md[i + 1] = Math.max(0, Math.min(255, md[i + 1] + delta));
        md[i + 2] = Math.max(0, Math.min(255, md[i + 2] + delta));

        const bv = Math.max(0, Math.min(255, 128 + delta * 2.2));
        bd[i] = bd[i + 1] = bd[i + 2] = bv;

        // Kamyczki kruszywa delikatnie odbijają światło pod niskim kątem
        const rv = pebble > 0 ? 115 : Math.max(145, Math.min(240, 198 + n * 1.4));
        rd[i] = rd[i + 1] = rd[i + 2] = rv;
      }
      mCtx.putImageData(mImg, 0, 0);
      bCtx.putImageData(bImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      // Ślady wygładzonego bitumu (mniejsza chropowatość -> realistyczny połysk słońca na zakrętach)
      for (let k = 0; k < 18; k++) {
        const rx = Math.random() * size;
        const ry = Math.random() * size;
        const radX = 28 + Math.random() * 68;
        const radY = 14 + Math.random() * 34;
        const rot = Math.random() * Math.PI;

        mCtx.fillStyle = 'rgba(10, 12, 15, 0.14)';
        mCtx.beginPath();
        mCtx.ellipse(rx, ry, radX, radY, rot, 0, Math.PI * 2);
        mCtx.fill();

        rCtx.fillStyle = 'rgba(95, 95, 95, 0.35)';
        rCtx.beginPath();
        rCtx.ellipse(rx, ry, radX, radY, rot, 0, Math.PI * 2);
        rCtx.fill();
      }

      // Pęknięcia nawierzchni w mapie koloru i wypukłości
      for (let c = 0; c < 8; c++) {
        let cx = Math.random() * size;
        let cy = Math.random() * size;
        mCtx.strokeStyle = 'rgba(8, 9, 12, 0.55)';
        mCtx.lineWidth = 1.6;
        bCtx.strokeStyle = '#181818';
        bCtx.lineWidth = 2.0;

        mCtx.beginPath();
        bCtx.beginPath();
        mCtx.moveTo(cx, cy);
        bCtx.moveTo(cx, cy);
        for (let s = 0; s < 6; s++) {
          cx += (Math.random() - 0.5) * 44;
          cy += (Math.random() - 0.5) * 44;
          mCtx.lineTo(cx, cy);
          bCtx.lineTo(cx, cy);
        }
        mCtx.stroke();
        bCtx.stroke();
      }
    } else if (type === 'grass') {
      mCtx.fillStyle = '#1b7a24';
      mCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#787878';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#dcdcdc';
      rCtx.fillRect(0, 0, size, size);

      // Kępki soczystej trawy (żywe odcienie zieleni + faktura bump)
      const greens = ['#15661d', '#1f8a29', '#279e31', '#14591a', '#2da835'];
      for (let g = 0; g < 3600; g++) {
        const gx = Math.random() * size;
        const gy = Math.random() * size;
        const len = 4 + Math.random() * 9;
        const ang = (Math.random() - 0.5) * 0.9;
        mCtx.strokeStyle = greens[g % greens.length];
        mCtx.lineWidth = 1.5;
        mCtx.beginPath();
        mCtx.moveTo(gx, gy);
        mCtx.lineTo(gx + Math.sin(ang) * len, gy - Math.cos(ang) * len);
        mCtx.stroke();

        bCtx.strokeStyle = g % 2 === 0 ? '#b8b8b8' : '#4a4a4a';
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.moveTo(gx, gy);
        bCtx.lineTo(gx + Math.sin(ang) * len, gy - Math.cos(ang) * len);
        bCtx.stroke();
      }
    } else if (type === 'concrete') {
      mCtx.fillStyle = '#4e555e';
      mCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#848484';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#c4c4c4';
      rCtx.fillRect(0, 0, size, size);

      const mImg = mCtx.getImageData(0, 0, size, size);
      const bImg = bCtx.getImageData(0, 0, size, size);
      for (let i = 0; i < mImg.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 24;
        mImg.data[i] = Math.max(0, Math.min(255, mImg.data[i] + n));
        mImg.data[i + 1] = Math.max(0, Math.min(255, mImg.data[i + 1] + n));
        mImg.data[i + 2] = Math.max(0, Math.min(255, mImg.data[i + 2] + n));
        const bv = Math.max(0, Math.min(255, 132 + n * 2.0));
        bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bv;
      }
      mCtx.putImageData(mImg, 0, 0);
      bCtx.putImageData(bImg, 0, 0);

      // Płyty dylatacyjne betonu portowego w kolorze i w mapie wypukłości
      mCtx.strokeStyle = 'rgba(12, 14, 18, 0.55)';
      mCtx.lineWidth = 3;
      bCtx.strokeStyle = '#181818';
      bCtx.lineWidth = 4;
      for (let d = 0; d <= size; d += 128) {
        mCtx.beginPath(); mCtx.moveTo(d, 0); mCtx.lineTo(d, size); mCtx.stroke();
        mCtx.beginPath(); mCtx.moveTo(0, d); mCtx.lineTo(size, d); mCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(d, 0); bCtx.lineTo(d, size); bCtx.stroke();
        bCtx.beginPath(); bCtx.moveTo(0, d); bCtx.lineTo(size, d); bCtx.stroke();
      }
    } else if (type === 'curb') {
      // Faktura malowanego betonu krawężników / tarek wyścigowych
      mCtx.fillStyle = '#ffffff';
      mCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#b0b0b0';
      rCtx.fillRect(0, 0, size, size);

      for (let k = 0; k < 2200; k++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const v = 100 + Math.floor(Math.random() * 90);
        bCtx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        bCtx.fillRect(x, y, 4, 4);
      }
      // Delikatne czarne otarcia od opon na tarkach
      mCtx.strokeStyle = 'rgba(18, 20, 24, 0.24)';
      mCtx.lineWidth = 8;
      for (let s = 0; s < 14; s++) {
        const sy = Math.random() * size;
        mCtx.beginPath();
        mCtx.moveTo(0, sy);
        mCtx.lineTo(size, sy + (Math.random() - 0.5) * 40);
        mCtx.stroke();
      }
    }

    function makeWrappedTex(canvas) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      return tex;
    }

    const pack = {
      map: makeWrappedTex(cMap),
      bumpMap: makeWrappedTex(cBump),
      roughnessMap: makeWrappedTex(cRough)
    };
    pbrTexCache[type] = pack;
    return pack;
  }

  function cloneTexWithRepeat(tex, rx, ry) {
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    return t;
  }

  // ---- 3. ROZSZERZENIE DG.createMap O ENVMAP, TEKSTURY PBR I MIĘKKIE CIENIE 2048x2048 ----
  const _v6CreateMap = DG.createMap;
  DG.createMap = function (mapId, envTexture) {
    const mapObj = _v6CreateMap(mapId, envTexture);
    if (!mapObj || !mapObj.scene) return mapObj;

    const renderer = (DG.Garage && typeof DG.Garage.getRenderer === 'function') ? DG.Garage.getRenderer() : null;
    if (renderer) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const outdoorEnv = getDynamicOutdoorEnvMap(renderer, mapId);
      if (outdoorEnv) {
        mapObj.scene.environment = outdoorEnv;
      }
    }

    const asphaltPbr = getPbrSurfaceSet('asphalt');
    const grassPbr = getPbrSurfaceSet('grass');
    const concretePbr = getPbrSurfaceSet('concrete');
    const curbPbr = getPbrSurfaceSet('curb');

    mapObj.scene.traverse(function (obj) {
      if (obj.isDirectionalLight && obj.castShadow) {
        obj.shadow.mapSize.width = 2048;
        obj.shadow.mapSize.height = 2048;
        obj.shadow.radius = 2.6;
      }

      if (!obj.isMesh || !obj.material || obj.material.isShaderMaterial || Array.isArray(obj.material)) return;
      const mat = obj.material;
      const geo = obj.geometry;
      if (!geo || !mat.isMeshStandardMaterial) return;

      // A) Trawa (wysokiej rozdzielczości PBR: map + bumpMap + roughnessMap)
      if (mat.color && mat.color.getHex() === 0x1b7a24 && !mat.map) {
        const rep = (geo.parameters && geo.parameters.width) ? Math.max(8, Math.round(geo.parameters.width / 18)) : 6;
        mat.color.setHex(0xffffff);
        mat.map = cloneTexWithRepeat(grassPbr.map, rep, rep);
        mat.bumpMap = cloneTexWithRepeat(grassPbr.bumpMap, rep, rep);
        mat.bumpScale = 0.08;
        mat.roughnessMap = cloneTexWithRepeat(grassPbr.roughnessMap, rep, rep);
        mat.roughness = 0.92;
        mat.needsUpdate = true;
        return;
      }

      // B) Krawężniki i tarki wyścigowe (faktura malowanego betonu + otarcia opon)
      if (
        geo.type === 'BoxGeometry' &&
        geo.parameters &&
        geo.parameters.height <= 0.16 &&
        mat.color &&
        (mat.color.getHex() === 0xe60000 || mat.color.getHex() === 0xffffff) &&
        !mat.map
      ) {
        mat.map = curbPbr.map;
        mat.bumpMap = curbPbr.bumpMap;
        mat.bumpScale = 0.03;
        mat.roughnessMap = curbPbr.roughnessMap;
        mat.roughness = 0.72;
        mat.needsUpdate = true;
        return;
      }

      // C) Główny asfalt, beton portowy oraz droga Touge
      if (mat.map && geo.type === 'PlaneGeometry' && geo.parameters && geo.parameters.width >= 36 && geo.parameters.height >= 36) {
        const rx = mat.map.repeat ? mat.map.repeat.x : 40;
        const ry = mat.map.repeat ? mat.map.repeat.y : 40;
        const isDocksConcrete = (mapId === 'docks' && geo.parameters.width >= 500);
        const set = isDocksConcrete ? concretePbr : asphaltPbr;

        mat.map = cloneTexWithRepeat(set.map, rx, ry);
        mat.bumpMap = cloneTexWithRepeat(set.bumpMap, rx, ry);
        mat.bumpScale = isDocksConcrete ? 0.06 : 0.05;
        mat.roughnessMap = cloneTexWithRepeat(set.roughnessMap, rx, ry);
        mat.roughness = 0.88;
        mat.metalness = 0.08;
        mat.envMapIntensity = 0.65;
        mat.needsUpdate = true;
        return;
      }

      // D) Wstęga drogi górskiej Touge (zachowuje namalowane pasy, dodaje bumpMap + roughnessMap!)
      if (mapId === 'touge' && mat.map && geo.type === 'BufferGeometry' && !mat.bumpMap) {
        mat.bumpMap = cloneTexWithRepeat(asphaltPbr.bumpMap, 2, 120);
        mat.bumpScale = 0.045;
        mat.roughnessMap = cloneTexWithRepeat(asphaltPbr.roughnessMap, 2, 120);
        mat.roughness = 0.88;
        mat.metalness = 0.08;
        mat.envMapIntensity = 0.65;
        mat.needsUpdate = true;
      }
    });

    return mapObj;
  };
})(window.DriftGame);