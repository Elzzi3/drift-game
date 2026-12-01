window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  DG.LIVERY_COLORS = [
    { name: 'Biały', hex: '#ffffff' },
    { name: 'Czarny', hex: '#111318' },
    { name: 'Żółty Racing', hex: '#ffcc00' },
    { name: 'Czerwony', hex: '#e60000' },
    { name: 'Pomarańcz', hex: '#ff5500' },
    { name: 'Niebieski', hex: '#0066ff' },
    { name: 'Złoty', hex: '#d9a416' },
    { name: 'Neon Green', hex: '#00e65c' }
  ];

  DG.LIVERY_NUMBERS = ['none', '01', '24', '77', '86', '99'];

  DG.getDefaultLivery = function () {
    return {
      centerStripes: false,
      sideStripes: false,
      doorNumber: 'none',
      sponsors: false,
      sunstrip: false,
      primaryColor: '#ffffff',
      accentColor: '#ffcc00'
    };
  };

  // =========================================================
  // 1. PRZELICZENIE PRECYZYJNYCH UV (GÓRA + LEWY BOK + PRAWY BOK)
  // Strefa GÓRA/PRZÓD/TYŁ: Canvas y = 16..496  -> Three.js v = 0.515..0.984
  // Strefa LEWY BOK (+X):  Canvas y = 524..756 -> Three.js v = 0.262..0.488 (u=0 przód, u=1 tył)
  // Strefa PRAWY BOK (-X): Canvas y = 772..1004-> Three.js v = 0.020..0.246 (u=0 tył, u=1 przód)
  // =========================================================
  function applyTriplanarLiveryUVs(mesh, v, forceTopProjection) {
    if (!mesh || !mesh.geometry) return;
    let geo = mesh.geometry;
    if (geo.index) {
      geo = geo.toNonIndexed();
      mesh.geometry = geo;
    }

    const pos = geo.attributes.position;
    if (!pos) return;
    const count = pos.count;
    const uvs = new Float32Array(count * 2);

    const minZ = -v.length * 0.5;
    const maxZ = v.length * 0.5;
    const lenZ = Math.max(0.5, maxZ - minZ);
    const widthScale = v.width * 1.06;
    const minY = v.groundClearance;
    const maxY = Math.max(v.beltHeight, v.trunkHeight) + 0.04;
    const spanY = Math.max(0.25, maxY - minY);

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let i = 0; i < count; i += 3) {
      vA.fromBufferAttribute(pos, i);
      vB.fromBufferAttribute(pos, i + 1);
      vC.fromBufferAttribute(pos, i + 2);

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      n.crossVectors(e1, e2).normalize();

      const absX = Math.abs(n.x);
      const absY = Math.abs(n.y);
      const isSide = !forceTopProjection && (absX > 0.58 && absX >= absY);

      for (let k = 0; k < 3; k++) {
        const idx = i + k;
        const px = pos.getX(idx);
        const py = pos.getY(idx);
        const pz = pos.getZ(idx);

        let u;
        let vCoord;

        if (isSide) {
          const tY = clamp((py - minY) / spanY, 0, 1);
          if (n.x > 0) {
            // Lewy bok (+X): stojąc z lewej strony auta, przód (+Z) jest po lewej -> u=0 to przód
            u = clamp((maxZ - pz) / lenZ, 0.01, 0.99);
            vCoord = 0.262 + tY * 0.226;
          } else {
            // Prawy bok (-X): stojąc z prawej strony auta, tył (-Z) jest po lewej -> u=0 to tył
            u = clamp((pz - minZ) / lenZ, 0.01, 0.99);
            vCoord = 0.020 + tY * 0.226;
          }
        } else {
          // Projekcja z góry (maska, dach, klapa oraz pionowy przód/tył pod kontynuację pasów)
          u = clamp(0.5 + (px / widthScale), 0.02, 0.98);
          const tZ = clamp((pz - minZ) / lenZ, 0, 1);
          vCoord = 0.516 + tZ * 0.468;
        }

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = vCoord;
      }
    }

    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.attributes.uv.needsUpdate = true;
  }

  // =========================================================
  // 2. RYSOWANIE TEKSTURY OKLEINY NA CANVAS 1024x1024
  // =========================================================
  function renderLiveryToCanvas(canvas, paintHex, livery) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const liv = livery || DG.getDefaultLivery();
    const prim = liv.primaryColor || '#ffffff';
    const acc = liv.accentColor || '#ffcc00';

    // Baza: jednolity lakier nadwozia
    ctx.fillStyle = paintHex || '#1c77b8';
    ctx.fillRect(0, 0, W, H);

    // ---- A) PASY WYŚCIGOWE PRZEZ ŚRODEK AUTA (STREFA GÓRNA y: 0..512) ----
    if (liv.centerStripes) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, 512);
      ctx.clip();

      // Dwa grube klasyczne pasy motorsport + cienkie akcentujące paski zewnętrzne
      ctx.fillStyle = prim;
      ctx.fillRect(W * 0.5 - 86, 0, 72, 512);
      ctx.fillRect(W * 0.5 + 14, 0, 72, 512);

      ctx.fillStyle = acc;
      ctx.fillRect(W * 0.5 - 102, 0, 10, 512);
      ctx.fillRect(W * 0.5 + 92, 0, 10, 512);
      ctx.restore();
    }

    // ---- B) STREFA BOCZNA: LEWY BOK (y: 524..756) I PRAWY BOK (y: 772..1004) ----
    function drawSideBand(yTop, bandH, isLeftSide) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, yTop, W, bandH);
      ctx.clip();

      // 1. Boczne pasy driftowe (dynamiczne skośne szewrony i kliny wzdłuż boków)
      if (liv.sideStripes) {
        ctx.fillStyle = prim;
        ctx.fillRect(0, yTop + bandH * 0.68, W, bandH * 0.14);

        ctx.fillStyle = acc;
        ctx.fillRect(0, yTop + bandH * 0.84, W, bandH * 0.06);

        // Agresywne skośne pasy driftowe na tylnym błotniku
        const rearStartX = isLeftSide ? W * 0.68 : W * 0.08;
        const slant = isLeftSide ? 42 : -42;

        for (let s = 0; s < 3; s++) {
          const sx = rearStartX + s * 68;
          ctx.fillStyle = s % 2 === 0 ? prim : acc;
          ctx.beginPath();
          ctx.moveTo(sx, yTop + bandH);
          ctx.lineTo(sx + 38, yTop + bandH);
          ctx.lineTo(sx + 38 + slant, yTop + 14);
          ctx.lineTo(sx + slant, yTop + 14);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Numer startowy na drzwiach (np. 01, 24, 77, 86, 99)
      if (liv.doorNumber && liv.doorNumber !== 'none') {
        const doorCenterX = W * 0.50;
        const doorCenterY = yTop + bandH * 0.44;
        const boxW = 148;
        const boxH = 112;

        // Tabliczka startowa z kolorowym górnym paskiem serii
        ctx.fillStyle = '#f4f6fa';
        ctx.fillRect(doorCenterX - boxW * 0.5, doorCenterY - boxH * 0.5, boxW, boxH);
        ctx.strokeStyle = '#111318';
        ctx.lineWidth = 5;
        ctx.strokeRect(doorCenterX - boxW * 0.5, doorCenterY - boxH * 0.5, boxW, boxH);

        ctx.fillStyle = acc;
        ctx.fillRect(doorCenterX - boxW * 0.5 + 3, doorCenterY - boxH * 0.5 + 3, boxW - 6, 22);

        ctx.fillStyle = '#0e1015';
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('APEX DRIFT PRO', doorCenterX, doorCenterY - boxH * 0.5 + 14);

        ctx.fillStyle = '#0b0d12';
        ctx.font = '900 72px sans-serif';
        ctx.fillText(String(liv.doorNumber), doorCenterX, doorCenterY + 14);
      }

      // 3. Naklejki sponsorów na przednim błotniku (czytelne na obu stronach!)
      if (liv.sponsors) {
        const fenderX = isLeftSide ? W * 0.25 : W * 0.75;
        const sponsors = ['APEX', 'TOYO TIRES', 'BREMBO', 'GARRETT', 'HKS'];
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let i = 0; i < sponsors.length; i++) {
          const sy = yTop + 32 + i * 36;
          // Ciemna podkładka kontrastowa + ostry napis sponsora
          ctx.fillStyle = 'rgba(10, 12, 16, 0.78)';
          ctx.fillRect(fenderX - 68, sy - 13, 136, 26);
          ctx.fillStyle = i % 2 === 0 ? prim : acc;
          ctx.fillRect(fenderX - 68, sy - 13, 6, 26);

          ctx.fillStyle = '#ffffff';
          ctx.font = '900 16px sans-serif';
          ctx.fillText(sponsors[i], fenderX + 3, sy + 1);
        }
      }

      ctx.restore();
    }

    drawSideBand(524, 232, true);  // Lewy bok (+X)
    drawSideBand(772, 232, false); // Prawy bok (-X)
  }

  // Tekstura paska przeciwsłonecznego na przedniej szybie (Sunstrip)
  function renderSunstripToCanvas(canvas, livery) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const liv = livery || DG.getDefaultLivery();

    ctx.fillStyle = liv.primaryColor || '#111318';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = liv.accentColor || '#ffcc00';
    ctx.fillRect(0, H - 10, W, 10);

    // Dobierz kontrastowy kolor napisu względem tła sunstripa
    const bgCol = new THREE.Color(liv.primaryColor || '#111318');
    const lum = bgCol.r * 0.299 + bgCol.g * 0.587 + bgCol.b * 0.114;
    ctx.fillStyle = lum > 0.58 ? '#0b0d12' : '#ffffff';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('APEX DRIFT', W * 0.5, H * 0.45);
  }

  // Dodaje pasek przeciwsłoneczny (Sunstrip) na górnej krawędzi przedniej szyby (TPP i FPP)
  function createSunstripMeshes(exteriorGroup, fppGroup, v, sunstripTex) {
    const mat = new THREE.MeshStandardMaterial({
      map: sunstripTex,
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide
    });

    const meshes = [];
    const baseW = v.width * 0.87;
    const roofW = baseW * v.roofWidthRatio;
    const yBase = v.beltHeight - 0.02;
    const yTop = v.roofHeight - 0.015;
    const dz = v.cabFrontZ - v.roofFrontZ;
    const dy = yTop - yBase;
    const wsAngle = Math.atan2(dz, dy);

    // 1. Zewnętrzny sunstrip tuż pod górną krawędzią przedniej szyby
    const extStrip = new THREE.Mesh(new THREE.PlaneGeometry(roofW * 0.94, 0.15), mat);
    extStrip.position.set(0, yTop - 0.055, v.roofFrontZ + 0.075);
    extStrip.rotation.x = -(Math.PI * 0.5 - wsAngle) - 0.36;
    extStrip.renderOrder = 3;
    exteriorGroup.add(extStrip);
    meshes.push(extStrip);

    // 2. Wewnętrzny sunstrip widoczny w kokpicie FPP nad lusterkiem wstecznym
    if (fppGroup) {
      const fppStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(v.width * 0.72, 0.095),
        new THREE.MeshBasicMaterial({ map: sunstripTex, side: THREE.DoubleSide })
      );
      fppStrip.position.set(0, 1.375, 0.31);
      fppStrip.rotation.y = Math.PI;
      fppStrip.rotation.x = 0.25;
      fppGroup.add(fppStrip);
      meshes.push(fppStrip);
    }

    return meshes;
  }

  // =========================================================
  // 3. PUBLICZNE API AKTUALIZACJI OKLEINY NA ŻYWO (60 FPS)
  // =========================================================
  DG.updateCarLivery = function (carMesh, paintHex, finish, livery) {
    if (!carMesh || !carMesh.userData) return;
    const ud = carMesh.userData;
    const liv = livery || DG.getDefaultLivery();

    if (ud.liveryCanvas && ud.liveryTexture && ud.liveryMaterial) {
      renderLiveryToCanvas(ud.liveryCanvas, paintHex, liv);
      ud.liveryTexture.needsUpdate = true;

      // Wykończenie lakieru bezbarwnego (metalik/mat) z zachowaniem koloru bazowego #ffffff (mnożnik tekstury)
      if (typeof DG.applyPaintFinish === 'function') {
        DG.applyPaintFinish(ud.liveryMaterial, '#ffffff', finish || 'metallic');
      }
      ud.liveryMaterial.map = ud.liveryTexture;
      ud.liveryMaterial.needsUpdate = true;
    }

    if (ud.sunstripCanvas && ud.sunstripTexture && ud.sunstripMeshes) {
      renderSunstripToCanvas(ud.sunstripCanvas, liv);
      ud.sunstripTexture.needsUpdate = true;
      for (let i = 0; i < ud.sunstripMeshes.length; i++) {
        ud.sunstripMeshes[i].visible = !!liv.sunstrip;
      }
    }
  };

  // =========================================================
  // 4. PODPIĘCIE DO DG.buildCarModel (WSZYSTKIE 11 AUT)
  // =========================================================
  const _prevBuildCarModel = DG.buildCarModel;
  DG.buildCarModel = function (carSpec, tuning) {
    const root = _prevBuildCarModel(carSpec, tuning);
    const ud = root.userData;
    if (!ud || !ud.exteriorGroup || !ud.bodyMaterial) return root;

    const v = carSpec.visual;
    const t = tuning || {};
    const paintHex = t.paintColor || carSpec.defaultPaint;
    const finish = t.finish || 'metallic';
    const liv = t.livery || DG.getDefaultLivery();

    // Utworzenie dedykowanego canvasa 1024x1024 dla okleiny tego egzemplarza auta
    const liveryCanvas = document.createElement('canvas');
    liveryCanvas.width = 1024;
    liveryCanvas.height = 1024;
    renderLiveryToCanvas(liveryCanvas, paintHex, liv);

    const liveryTexture = new THREE.CanvasTexture(liveryCanvas);
    liveryTexture.anisotropy = 8;

    const liveryMaterial = ud.bodyMaterial.clone();
    if (typeof DG.applyPaintFinish === 'function') {
      DG.applyPaintFinish(liveryMaterial, '#ffffff', finish);
    }
    liveryMaterial.map = liveryTexture;
    liveryMaterial.needsUpdate = true;

    // Znajdź rzeźbioną dolną bryłę i (jeśli nie karbonowy) dach, nałóż czyste UV i materiał okleiny!
    // Pozostałe elementy (lusterka, poszerzenia, spojlery) zachowują jednolity bodyMaterial bez zniekształceń.
    ud.exteriorGroup.traverse(function (obj) {
      if (!obj.isMesh || obj.material !== ud.bodyMaterial) return;
      if (obj.geometry && obj.geometry.type === 'ExtrudeGeometry') {
        obj.geometry.computeBoundingBox();
        const minY = obj.geometry.boundingBox ? obj.geometry.boundingBox.min.y : 0;
        const isRoof = minY > 0.78;
        applyTriplanarLiveryUVs(obj, v, isRoof);
        obj.material = liveryMaterial;
      }
    });

    // Sunstrip na przedniej szybie (512x128)
    const sunstripCanvas = document.createElement('canvas');
    sunstripCanvas.width = 512;
    sunstripCanvas.height = 128;
    renderSunstripToCanvas(sunstripCanvas, liv);
    const sunstripTexture = new THREE.CanvasTexture(sunstripCanvas);
    const sunstripMeshes = createSunstripMeshes(ud.exteriorGroup, ud.fppGroup, v, sunstripTexture);
    for (let i = 0; i < sunstripMeshes.length; i++) {
      sunstripMeshes[i].visible = !!liv.sunstrip;
    }

    ud.liveryCanvas = liveryCanvas;
    ud.liveryTexture = liveryTexture;
    ud.liveryMaterial = liveryMaterial;
    ud.sunstripCanvas = sunstripCanvas;
    ud.sunstripTexture = sunstripTexture;
    ud.sunstripMeshes = sunstripMeshes;

    return root;
  };
})(window.DriftGame);