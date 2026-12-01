window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  DG.state = {
    mode: 'garage',
    activeTab: 'cars',
    selectedCarIndex: 0,
    selectedMap: 'drift_park',
    timeOfDay: 'day',
    weather: 'sunny',
    aiBattle: false,
    trafficEnabled: true,
    selectedTrialId: null,
    carHealth: 100,
    tuning: {
      paintColor: DG.CAR_CATALOG[0].defaultPaint,
      finish: 'metallic',
      rimStyle: 'style_66',
      rimColor: DG.CAR_CATALOG[0].defaultRim,
      caliperColor: '#e60000',
      underglowColor: '#00e5ff',
      smokeId: 'white',
      smokeColor: '#f2f5fa',
      spoilerType: 'stock',
      hoodType: 'stock',
      exhaustType: 'stock',
      rideHeightMm: 0,
      camberDeg: 0,
      wheelSizeInch: 18,
      wheelScale: 1.0,
      engineSwap: 'stock_r6',
      turboSetup: 'na',
      transmissionMode: 'AT',
      powerHp: DG.CAR_CATALOG[0].stats.power,
      maxSteerDeg: DG.CAR_CATALOG[0].stats.maxSteerDeg + 8,
      lsdLock: 80,
      livery: (typeof DG.getDefaultLivery === 'function')
        ? DG.getDefaultLivery()
        : {
          centerStripes: false,
          sideStripes: false,
          doorNumber: 'none',
          sponsors: false,
          sunstrip: false,
          primaryColor: '#ffffff',
          accentColor: '#ffcc00'
        }
    }
  };

  let renderer = null;
  let garageScene = null;
  let garageCamera = null;
  let envTexture = null;

  let turntableGroup = null;
  let currentCarMesh = null;
  let carPopProgress = 1;
  let dynoRockTimer = 0;
  let toastTimer = null;

  const orbit = {
    theta: 0.72,
    phi: 1.24,
    radius: 6.1,
    targetTheta: 0.72,
    targetPhi: 1.24,
    targetRadius: 6.1,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    autoRotate: true,
    idleTimer: 0
  };

  function playUiClick() {
    if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiClick();
  }

  function playUiTab() {
    if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
  }

  function showGarageToast(msg, isError) {
    const el = document.getElementById('garage-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden', 'toast-error', 'toast-success');
    el.classList.add(isError ? 'toast-error' : 'toast-success');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 3400);
  }

  function createStudioEnvironment(webglRenderer) {
    const pmrem = new THREE.PMREMGenerator(webglRenderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x11151d);

    const panelConfigs = [
      { pos: [0, 7.5, 0], rot: [Math.PI / 2, 0, 0], size: [14, 5.5], color: 0xffffff },
      { pos: [9, 3.8, 4], rot: [0, -Math.PI / 2.6, 0], size: [9, 3.2], color: 0xd8ecff },
      { pos: [-9, 3.5, -3], rot: [0, Math.PI / 1.4, 0], size: [9, 3.0], color: 0xffe4c4 },
      { pos: [0, 2.4, -10], rot: [0, 0, 0], size: [12, 2.2], color: 0x99c4f0 }
    ];

    panelConfigs.forEach(function (cfg) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.size[0], cfg.size[1]),
        new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide })
      );
      mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      mesh.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      envScene.add(mesh);
    });

    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return rt.texture;
  }

  function buildGarageScene() {
    garageScene = new THREE.Scene();
    garageScene.background = new THREE.Color(0x0f1218);
    garageScene.fog = new THREE.FogExp2(0x0f1218, 0.026);
    garageScene.environment = envTexture;

    garageCamera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(42, 48),
      new THREE.MeshStandardMaterial({ color: 0x161a22, metalness: 0.32, roughness: 0.36 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    garageScene.add(floor);

    const grid = new THREE.GridHelper(34, 34, 0x2a3242, 0x1a1f29);
    grid.position.y = 0.005;
    garageScene.add(grid);

    turntableGroup = new THREE.Group();
    garageScene.add(turntableGroup);

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.45, 0.16, 64),
      new THREE.MeshStandardMaterial({ color: 0x1f232c, metalness: 0.55, roughness: 0.30 })
    );
    platform.position.y = 0.08;
    platform.receiveShadow = true;
    turntableGroup.add(platform);

    const ledRingGeo = new THREE.TorusGeometry(3.32, 0.025, 12, 72);
    ledRingGeo.rotateX(Math.PI / 2);
    const ledRing = new THREE.Mesh(ledRingGeo, new THREE.MeshBasicMaterial({ color: 0xff5500 }));
    ledRing.position.y = 0.14;
    turntableGroup.add(ledRing);

    const ceilingMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fb, side: THREE.DoubleSide });
    [-1.9, 1.9].forEach(function (cz) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.35), ceilingMat);
      box.rotation.x = Math.PI / 2;
      box.position.set(0, 5.4, cz);
      garageScene.add(box);
    });

    garageScene.add(new THREE.HemisphereLight(0xdceeff, 0x181c24, 0.52));

    const keyLight = new THREE.SpotLight(0xfff7ec, 1.45, 28, Math.PI / 3.2, 0.52, 1);
    keyLight.position.set(4.8, 8.8, 5.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.bias = -0.0005;
    garageScene.add(keyLight);

    const rimCool = new THREE.PointLight(0x70b8ff, 0.95, 20);
    rimCool.position.set(-6.8, 2.8, 3.6);
    garageScene.add(rimCool);

    const rimWarm = new THREE.PointLight(0xffb870, 0.85, 20);
    rimWarm.position.set(6.2, 2.5, -5.5);
    garageScene.add(rimWarm);

    const fillLight = new THREE.DirectionalLight(0xd8e8ff, 0.42);
    fillLight.position.set(-3, 4.5, 7);
    garageScene.add(fillLight);
  }

  function updatePowerSliderRangeForSwap(spec, swapSpec, resetToMin) {
    const sPower = document.getElementById('slider-power');
    if (!sPower) return;
    const minP = spec.stats.power + (swapSpec.powerBonus || 0);
    const maxP = (spec.stats.maxTunePower || Math.round(spec.stats.power * 1.65)) + (swapSpec.maxPowerBonus || 0);
    sPower.min = minP;
    sPower.max = maxP;
    if (resetToMin || DG.state.tuning.powerHp < minP || DG.state.tuning.powerHp > maxP) {
      DG.state.tuning.powerHp = minP;
    }
    sPower.value = DG.state.tuning.powerHp;
  }

  function resetWorkshopDefaultsForCar(spec) {
    const t = DG.state.tuning;
    t.paintColor = spec.defaultPaint;
    t.rimColor = spec.defaultRim;
    t.caliperColor = '#e60000';
    t.underglowColor = '#00e5ff';
    t.spoilerType = 'stock';
    t.hoodType = 'stock';
    t.exhaustType = 'stock';
    t.rimStyle = 'style_66';
    t.smokeId = 'white';
    t.smokeColor = '#f2f5fa';
    t.rideHeightMm = 0;
    t.camberDeg = 0;
    t.wheelSizeInch = 18;
    t.wheelScale = 1.0;
    t.engineSwap = 'stock_r6';
    t.livery = (typeof DG.getDefaultLivery === 'function') ? DG.getDefaultLivery() : t.livery;
    DG.state.carHealth = 100;

    const curve = spec.stats.torqueCurve;
    if ((curve === 'biturbo_brutal' || spec.id === 'rx7') && DG.Economy.isPartOwned('turbo', 'twin')) {
      t.turboSetup = 'twin';
    } else if ((curve === 'big_turbo' || curve === 'turbo_snappy') && DG.Economy.isPartOwned('turbo', 'single')) {
      t.turboSetup = 'single';
    } else {
      t.turboSetup = 'na';
    }

    const swapSpec = DG.getEngineSwapSpec(t.engineSwap);
    updatePowerSliderRangeForSwap(spec, swapSpec, true);

    const sAngle = document.getElementById('slider-angle');
    const sLsd = document.getElementById('slider-lsd');
    const sRide = document.getElementById('slider-ride');
    const sCamber = document.getElementById('slider-camber');
    const sWheel = document.getElementById('slider-wheelsize');

    if (sAngle) {
      sAngle.min = spec.stats.maxSteerDeg;
      sAngle.max = 70;
      t.maxSteerDeg = Math.min(70, spec.stats.maxSteerDeg + 8);
      sAngle.value = t.maxSteerDeg;
    }
    if (sLsd) sLsd.value = t.lsdLock;
    if (sRide) sRide.value = t.rideHeightMm;
    if (sCamber) sCamber.value = t.camberDeg;
    if (sWheel) sWheel.value = t.wheelSizeInch;
  }

  function rebuildGarageCarMesh(withPop) {
    const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
    if (currentCarMesh) {
      turntableGroup.remove(currentCarMesh);
    }
    currentCarMesh = DG.buildCarModel(spec, DG.state.tuning);
    currentCarMesh.position.y = 0.16;
    turntableGroup.add(currentCarMesh);

    if (typeof DG.applyCarUnderglow === 'function') {
      DG.applyCarUnderglow(currentCarMesh, DG.state.tuning.underglowColor, true);
    }
    carPopProgress = withPop ? 0 : 1;
  }

  function spawnGarageCar(index, resetDefaults) {
    const count = DG.CAR_CATALOG.length;
    DG.state.selectedCarIndex = ((index % count) + count) % count;
    const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];

    if (resetDefaults) {
      resetWorkshopDefaultsForCar(spec);
    }

    rebuildGarageCarMesh(true);
    updateGarageUI();
  }

  function applyLiveAppearanceAndStance() {
    if (!currentCarMesh) return;
    const ud = currentCarMesh.userData;
    const t = DG.state.tuning;

    if (ud && ud.bodyMaterial && typeof DG.applyPaintFinish === 'function') {
      DG.applyPaintFinish(ud.bodyMaterial, t.paintColor, t.finish);
    }
    if (typeof DG.updateCarLivery === 'function') {
      DG.updateCarLivery(currentCarMesh, t.paintColor, t.finish, t.livery);
    }
    if (ud && ud.rimMaterial) {
      ud.rimMaterial.color.set(t.rimColor);
      ud.rimMaterial.needsUpdate = true;
    }
    if (typeof DG.applyWorkshopStance === 'function') {
      DG.applyWorkshopStance(currentCarMesh, t);
    }
    if (typeof DG.applyCarUnderglow === 'function') {
      DG.applyCarUnderglow(currentCarMesh, t.underglowColor, true);
    }
    updateStatsUI();
  }

  function syncLiveryUI() {
    const liv = DG.state.tuning.livery;
    if (!liv) return;

    document.querySelectorAll('#livery-toggles .flat-toggle').forEach(function (btn) {
      btn.classList.toggle('active', !!liv[btn.dataset.prop]);
    });
    document.querySelectorAll('#livery-number-selector .flat-toggle').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.val === String(liv.doorNumber));
    });
    document.querySelectorAll('#livery-primary-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === liv.primaryColor.toLowerCase());
    });
    document.querySelectorAll('#livery-accent-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === liv.accentColor.toLowerCase());
    });
  }

  function renderTrialsListForMap() {
    const wrap = document.getElementById('trial-selector-list');
    if (!wrap || !DG.TRIAL_CATALOG) return;
    const list = DG.TRIAL_CATALOG[DG.state.selectedMap] || [];

    // Jeśli wybrane wyzwanie nie należy do nowej mapy, wróć do Jazdy Swobodnej
    if (DG.state.selectedTrialId && !DG.findTrialSpec(DG.state.selectedMap, DG.state.selectedTrialId)) {
      DG.state.selectedTrialId = null;
    }

    wrap.innerHTML = '';

    // Opcja 0: Jazda Swobodna
    const freeBtn = document.createElement('button');
    freeBtn.className = 'trial-card' + (!DG.state.selectedTrialId ? ' active' : '');
    freeBtn.innerHTML =
      '<div class="trial-card-top"><strong>JAZDA SWOBODNA (FREE ROAM)</strong><span class="medal-badge medal-none">OPEN</span></div>' +
      '<div class="trial-card-desc">Brak limitu czasu — trenuj drift, tandemy AI i zarabiaj Drift Cash.</div>';
    freeBtn.addEventListener('click', function () {
      playUiClick();
      DG.state.selectedTrialId = null;
      renderTrialsListForMap();
      updateAtmosphereBadge();
    });
    wrap.appendChild(freeBtn);

    const medalLabels = { none: 'BRAK', bronze: 'BRĄZ', silver: 'SREBRO', gold: 'ZŁOTO' };

    list.forEach(function (tr) {
      const medal = typeof DG.getTrialMedal === 'function' ? DG.getTrialMedal(tr.id) : 'none';
      const btn = document.createElement('button');
      btn.className = 'trial-card' + (DG.state.selectedTrialId === tr.id ? ' active' : '');
      btn.innerHTML =
        '<div class="trial-card-top">' +
          '<strong>' + tr.title + '</strong>' +
          '<span class="medal-badge medal-' + medal + '">' + medalLabels[medal] + '</span>' +
        '</div>' +
        '<div class="trial-card-desc">' + tr.desc + '</div>';
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.selectedTrialId = tr.id;
        renderTrialsListForMap();
        updateAtmosphereBadge();
      });
      wrap.appendChild(btn);
    });
  }

  function updateAtmosphereBadge() {
    const todNames = { day: 'DZIEŃ', sunset: 'ZACHÓD', night: 'NOC' };
    const wNames = { sunny: 'SŁONECZNIE', rain: 'DESZCZ' };
    const envEl = document.getElementById('badge-env-name');
    if (envEl) {
      let extra = '';
      if (DG.state.selectedTrialId) extra = ' • WYZWANIE';
      else if (DG.state.aiBattle) extra = ' • AI BATTLE';
      envEl.textContent = (todNames[DG.state.timeOfDay] || 'DZIEŃ') + ' • ' + (wNames[DG.state.weather] || 'SŁONECZNIE') + extra;
    }

    document.querySelectorAll('#time-selector .flat-toggle').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.val === DG.state.timeOfDay);
    });
    document.querySelectorAll('#weather-selector .flat-toggle').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.val === DG.state.weather);
    });

    const aiBtn = document.getElementById('btn-toggle-ai-garage');
    if (aiBtn) {
      aiBtn.classList.toggle('active', !!DG.state.aiBattle);
      aiBtn.textContent = DG.state.aiBattle ? 'BOT AI (TANDEM): ON' : 'BOT AI (TANDEM): OFF';
    }
    const trafBtn = document.getElementById('btn-toggle-traffic-garage');
    if (trafBtn) {
      trafBtn.classList.toggle('active', !!DG.state.trafficEnabled);
      trafBtn.textContent = DG.state.trafficEnabled ? 'RUCH MIAMI: ON' : 'RUCH MIAMI: OFF';
    }
  }

  function updateRepairBanner() {
    const btn = document.getElementById('btn-garage-repair');
    if (!btn) return;
    const h = Math.round(DG.state.carHealth);
    if (h < 100) {
      btn.classList.remove('hidden');
      btn.textContent = 'NAPRAW AUTO ($250) — STAN: ' + h + '%';
    } else {
      btn.classList.add('hidden');
    }
  }

  function refreshEconomyButtons() {
    const cashEl = document.getElementById('hud-cash-val');
    if (cashEl) cashEl.textContent = DG.Economy.formatCash(DG.Economy.getCash());

    document.querySelectorAll('#car-strip .car-tile').forEach(function (tile, idx) {
      const car = DG.CAR_CATALOG[idx];
      const owned = DG.Economy.isCarOwned(car.id);
      const price = DG.Economy.getCarPrice(car.id);
      tile.classList.toggle('locked', !owned);

      const statusEl = tile.querySelector('.tile-price');
      if (statusEl) {
        statusEl.textContent = owned ? (car.drivetrain || 'RWD') : ('LOCK ' + DG.Economy.formatCash(price));
      }
    });

    const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
    const carOwned = DG.Economy.isCarOwned(spec.id);
    const launchBtn = document.getElementById('btn-start-drive');
    const launchLbl = document.getElementById('btn-start-label');
    if (launchBtn && launchLbl) {
      if (carOwned) {
        launchLbl.textContent = DG.state.selectedTrialId ? 'START WYZWANIA' : 'JEDŹ NA TOR';
        launchBtn.classList.remove('btn-buy-mode');
      } else {
        launchLbl.textContent = 'KUP AUTO ' + DG.Economy.formatCash(DG.Economy.getCarPrice(spec.id));
        launchBtn.classList.add('btn-buy-mode');
      }
    }

    document.querySelectorAll('#engine-swap-selector .swap-card').forEach(function (btn) {
      const sid = btn.dataset.val;
      const owned = DG.Economy.isPartOwned('swap', sid);
      const price = DG.Economy.getPartPrice('swap', sid);
      btn.classList.toggle('active', sid === DG.state.tuning.engineSwap);
      btn.classList.toggle('locked-part', !owned);
      const priceEl = btn.querySelector('.swap-price');
      if (priceEl) priceEl.textContent = owned ? 'POSIADANY' : DG.Economy.formatCash(price);
    });

    const activeSwap = DG.getEngineSwapSpec(DG.state.tuning.engineSwap);
    const swapDescEl = document.getElementById('engine-swap-desc');
    if (swapDescEl && activeSwap) swapDescEl.textContent = activeSwap.description;

    document.querySelectorAll('#transmission-selector .flat-toggle').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.val === DG.state.tuning.transmissionMode);
    });

    const groups = [
      { sel: '#spoiler-selector', cat: 'spoiler', current: DG.state.tuning.spoilerType },
      { sel: '#hood-selector', cat: 'hood', current: DG.state.tuning.hoodType },
      { sel: '#exhaust-selector', cat: 'exhaust', current: DG.state.tuning.exhaustType },
      { sel: '#turbo-selector', cat: 'turbo', current: DG.state.tuning.turboSetup },
      { sel: '#rim-style-selector', cat: 'rim', current: DG.state.tuning.rimStyle }
    ];

    groups.forEach(function (g) {
      document.querySelectorAll(g.sel + ' .flat-toggle').forEach(function (btn) {
        const val = btn.dataset.val;
        const baseLabel = btn.dataset.label || btn.textContent;
        const owned = DG.Economy.isPartOwned(g.cat, val);
        const price = DG.Economy.getPartPrice(g.cat, val);

        btn.classList.toggle('active', val === g.current);
        btn.classList.toggle('locked-part', !owned);
        btn.textContent = owned ? baseLabel : (baseLabel + ' ' + DG.Economy.formatCash(price));
      });
    });

    document.querySelectorAll('#smoke-swatches .swatch-btn').forEach(function (btn) {
      const sid = btn.dataset.id;
      const owned = DG.Economy.isPartOwned('smoke', sid);
      btn.classList.toggle('active', sid === DG.state.tuning.smokeId);
      btn.classList.toggle('locked-swatch', !owned);
    });

    updateRepairBanner();
  }

  function updateStatsUI() {
    const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
    const eff = DG.getEffectiveStats(spec, DG.state.tuning);
    const t = DG.state.tuning;

    document.getElementById('stat-power-val').textContent = eff.power + ' KM';
    document.getElementById('stat-weight-val').textContent = eff.weight + ' KG';
    document.getElementById('stat-angle-val').textContent = eff.maxSteerDeg + '°';
    document.getElementById('stat-camber-val').textContent = t.camberDeg + '°';

    const badgeEngine = document.getElementById('badge-engine-name');
    if (badgeEngine) {
      const swapSpec = DG.getEngineSwapSpec(t.engineSwap);
      badgeEngine.textContent = swapSpec.short + ' (' + eff.redline + ' RPM) • ' + t.transmissionMode;
    }

    document.getElementById('val-slider-power').textContent = eff.power + ' KM';
    document.getElementById('val-slider-angle').textContent = eff.maxSteerDeg + '°';
    document.getElementById('val-slider-lsd').textContent = eff.lsdLock + '%';
    document.getElementById('val-slider-ride').textContent = t.rideHeightMm + ' mm';
    document.getElementById('val-slider-camber').textContent = t.camberDeg + '°';
    document.getElementById('val-slider-wheelsize').textContent = t.wheelSizeInch + '"';

    const tileHp = document.querySelector('.car-tile[data-index="' + DG.state.selectedCarIndex + '"] .tile-hp');
    if (tileHp) tileHp.textContent = eff.power + ' KM';
  }

  function updateGarageUI() {
    const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
    const numStr = String(DG.state.selectedCarIndex + 1).padStart(2, '0');
    const totStr = String(DG.CAR_CATALOG.length).padStart(2, '0');

    document.getElementById('car-counter').textContent = numStr + ' / ' + totStr;
    document.getElementById('car-brand').textContent = spec.brand;
    document.getElementById('car-name').textContent = spec.name;
    document.getElementById('car-desc').textContent = spec.description;
    document.getElementById('car-drivetrain').textContent = spec.drivetrain || 'RWD';

    document.querySelectorAll('#car-strip .car-tile').forEach(function (tile, idx) {
      tile.classList.toggle('active', idx === DG.state.selectedCarIndex);
    });

    const paintObj = DG.PAINT_PALETTE.find(function (p) {
      return p.hex.toLowerCase() === DG.state.tuning.paintColor.toLowerCase();
    });
    document.getElementById('paint-name-label').textContent = paintObj ? paintObj.name : 'Własny';
    document.querySelectorAll('#paint-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === DG.state.tuning.paintColor.toLowerCase());
    });

    const rimObj = DG.RIM_PALETTE.find(function (r) {
      return r.hex.toLowerCase() === DG.state.tuning.rimColor.toLowerCase();
    });
    document.getElementById('rim-name-label').textContent = rimObj ? rimObj.name : 'Własne';
    document.querySelectorAll('#rim-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === DG.state.tuning.rimColor.toLowerCase());
    });

    const calObj = DG.CALIPER_PALETTE.find(function (c) {
      return c.hex.toLowerCase() === DG.state.tuning.caliperColor.toLowerCase();
    });
    document.getElementById('caliper-name-label').textContent = calObj ? calObj.name : 'Własne';
    document.querySelectorAll('#caliper-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === DG.state.tuning.caliperColor.toLowerCase());
    });

    const ugObj = DG.UNDERGLOW_PALETTE && DG.UNDERGLOW_PALETTE.find(function (u) {
      return u.hex.toLowerCase() === String(DG.state.tuning.underglowColor).toLowerCase();
    });
    const ugLabel = document.getElementById('underglow-name-label');
    if (ugLabel && ugObj) ugLabel.textContent = ugObj.name;
    document.querySelectorAll('#underglow-swatches .swatch-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.hex.toLowerCase() === String(DG.state.tuning.underglowColor).toLowerCase());
    });

    const smokeObj = DG.SMOKE_PALETTE.find(function (s) { return s.id === DG.state.tuning.smokeId; });
    const smokeLabel = document.getElementById('smoke-name-label');
    if (smokeLabel && smokeObj) smokeLabel.textContent = smokeObj.name;

    syncLiveryUI();
    renderTrialsListForMap();
    updateAtmosphereBadge();
    refreshEconomyButtons();
    updateStatsUI();
  }

  function handlePartPurchaseAndApply(category, val, onEquip) {
    if (!DG.Economy.isPartOwned(category, val)) {
      const res = DG.Economy.buyPart(category, val);
      if (!res.ok) {
        playUiClick();
        showGarageToast('Za mało Drift Cash! Brakuje ' + DG.Economy.formatCash(res.needed), true);
        return false;
      }
      playUiTab();
      showGarageToast('Kupiono modyfikację za ' + DG.Economy.formatCash(res.spent) + '!', false);
    } else {
      playUiClick();
    }
    onEquip();
    refreshEconomyButtons();
    return true;
  }

  function switchTab(tabName) {
    DG.state.activeTab = tabName;
    document.querySelectorAll('#garage-tabs .ac-tab-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    ['cars', 'workshop', 'maps'].forEach(function (id) {
      const el = document.getElementById('tab-' + id);
      if (el) el.classList.toggle('hidden', id !== tabName);
    });
    playUiTab();
  }

  function bindGarageUI() {
    document.querySelectorAll('#garage-tabs .ac-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
    });

    const btnTestCash = document.getElementById('btn-add-test-cash');
    if (btnTestCash) {
      btnTestCash.addEventListener('click', function () {
        playUiTab();
        DG.Economy.addCash(10000);
        refreshEconomyButtons();
        showGarageToast('Dodano +$10,000 Drift Cash (Tryb Testowy)', false);
      });
    }

    const btnRepair = document.getElementById('btn-garage-repair');
    if (btnRepair) {
      btnRepair.addEventListener('click', function () {
        if (DG.state.carHealth >= 100) return;
        const res = DG.Economy.spendCash(250);
        if (!res.ok) {
          playUiClick();
          showGarageToast('Brakuje ' + DG.Economy.formatCash(res.needed) + ' na naprawę auta!', true);
          return;
        }
        playUiTab();
        DG.state.carHealth = 100;
        refreshEconomyButtons();
        showGarageToast('Auto naprawione do 100% za $250!', false);
      });
    }

    // 1. Dolny pasek 11 aut
    const strip = document.getElementById('car-strip');
    strip.innerHTML = '';
    DG.CAR_CATALOG.forEach(function (car, idx) {
      const tile = document.createElement('button');
      tile.className = 'car-tile';
      tile.dataset.index = idx;
      tile.innerHTML =
        '<span class="car-tile-brand">' + car.brand + '</span>' +
        '<span class="car-tile-name">' + car.name + '</span>' +
        '<span class="car-tile-meta">' +
          '<span class="tile-price">' + (car.drivetrain || 'RWD') + '</span>' +
          '<strong class="tile-hp">' + car.stats.power + ' KM</strong>' +
        '</span>';
      tile.addEventListener('click', function () {
        playUiClick();
        spawnGarageCar(idx, true);
      });
      strip.appendChild(tile);
    });

    // 2. ENGINE SWAP
    const swapWrap = document.getElementById('engine-swap-selector');
    if (swapWrap && DG.ENGINE_SWAPS) {
      swapWrap.innerHTML = '';
      DG.ENGINE_SWAPS.forEach(function (sw) {
        const btn = document.createElement('button');
        btn.className = 'swap-card';
        btn.dataset.val = sw.id;
        btn.innerHTML =
          '<div class="swap-card-top">' +
            '<strong>' + sw.name + '</strong>' +
            '<span class="swap-price">' + (sw.price > 0 ? DG.Economy.formatCash(sw.price) : 'SERIA') + '</span>' +
          '</div>' +
          '<div class="swap-card-meta">' + sw.tag + (sw.powerBonus > 0 ? (' • +' + sw.powerBonus + ' KM') : '') + '</div>';
        btn.addEventListener('click', function () {
          handlePartPurchaseAndApply('swap', sw.id, function () {
            const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
            DG.state.tuning.engineSwap = sw.id;
            DG.state.tuning.turboSetup = sw.forceTurbo ? sw.forceTurbo : sw.defaultTurbo;
            updatePowerSliderRangeForSwap(spec, sw, true);
            updateStatsUI();
            refreshEconomyButtons();
            showGarageToast('Zamontowano: ' + sw.name + ' — przetestuj na Hamowni!', false);
          });
        });
        swapWrap.appendChild(btn);
      });
    }

    // 3. Skrzynia AT / MT
    document.querySelectorAll('#transmission-selector .flat-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.tuning.transmissionMode = btn.dataset.val;
        refreshEconomyButtons();
        updateStatsUI();
      });
    });

    // 4. Livery Editor
    document.querySelectorAll('#livery-toggles .flat-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playUiClick();
        const prop = btn.dataset.prop;
        DG.state.tuning.livery[prop] = !DG.state.tuning.livery[prop];
        syncLiveryUI();
        applyLiveAppearanceAndStance();
      });
    });

    const numWrap = document.getElementById('livery-number-selector');
    if (numWrap && DG.LIVERY_NUMBERS) {
      numWrap.innerHTML = '';
      DG.LIVERY_NUMBERS.forEach(function (num) {
        const btn = document.createElement('button');
        btn.className = 'flat-toggle';
        btn.dataset.val = num;
        btn.textContent = num === 'none' ? 'BRAK' : '#' + num;
        btn.addEventListener('click', function () {
          playUiClick();
          DG.state.tuning.livery.doorNumber = num;
          syncLiveryUI();
          applyLiveAppearanceAndStance();
        });
        numWrap.appendChild(btn);
      });
    }

    function buildLiverySwatches(containerId, propKey) {
      const wrap = document.getElementById(containerId);
      if (!wrap || !DG.LIVERY_COLORS) return;
      wrap.innerHTML = '';
      DG.LIVERY_COLORS.forEach(function (col) {
        const btn = document.createElement('button');
        btn.className = 'swatch-btn';
        btn.style.background = col.hex;
        btn.dataset.hex = col.hex;
        btn.title = col.name;
        btn.addEventListener('click', function () {
          playUiClick();
          DG.state.tuning.livery[propKey] = col.hex;
          syncLiveryUI();
          applyLiveAppearanceAndStance();
        });
        wrap.appendChild(btn);
      });
    }
    buildLiverySwatches('livery-primary-swatches', 'primaryColor');
    buildLiverySwatches('livery-accent-swatches', 'accentColor');

    // 5. Underglow
    const ugWrap = document.getElementById('underglow-swatches');
    if (ugWrap && DG.UNDERGLOW_PALETTE) {
      ugWrap.innerHTML = '';
      DG.UNDERGLOW_PALETTE.forEach(function (ug) {
        const btn = document.createElement('button');
        btn.className = 'swatch-btn';
        btn.dataset.hex = ug.hex;
        btn.title = ug.name;
        if (ug.hex === 'none') {
          btn.style.background = '#181b22';
          btn.textContent = 'OFF';
          btn.style.fontSize = '9px';
          btn.style.color = '#9aa3b2';
          btn.style.fontWeight = '700';
        } else {
          btn.style.background = ug.hex;
        }
        btn.addEventListener('click', function () {
          playUiClick();
          DG.state.tuning.underglowColor = ug.hex;
          applyLiveAppearanceAndStance();
          updateGarageUI();
        });
        ugWrap.appendChild(btn);
      });
    }

    // 6. 5 ażurowych wzorów felg
    const rimStyleWrap = document.getElementById('rim-style-selector');
    if (rimStyleWrap && DG.RIM_STYLES) {
      rimStyleWrap.innerHTML = '';
      DG.RIM_STYLES.forEach(function (rs) {
        const btn = document.createElement('button');
        btn.className = 'flat-toggle';
        btn.dataset.val = rs.id;
        btn.dataset.label = rs.short;
        btn.title = rs.name;
        btn.textContent = rs.short;
        btn.addEventListener('click', function () {
          handlePartPurchaseAndApply('rim', rs.id, function () {
            DG.state.tuning.rimStyle = rs.id;
            rebuildGarageCarMesh(false);
          });
        });
        rimStyleWrap.appendChild(btn);
      });
    }

    // 7. Bodykit
    document.querySelectorAll('#spoiler-selector .flat-toggle').forEach(function (btn) {
      btn.dataset.label = btn.textContent;
      btn.addEventListener('click', function () {
        handlePartPurchaseAndApply('spoiler', btn.dataset.val, function () {
          DG.state.tuning.spoilerType = btn.dataset.val;
          rebuildGarageCarMesh(false);
        });
      });
    });

    document.querySelectorAll('#hood-selector .flat-toggle').forEach(function (btn) {
      btn.dataset.label = btn.textContent;
      btn.addEventListener('click', function () {
        handlePartPurchaseAndApply('hood', btn.dataset.val, function () {
          DG.state.tuning.hoodType = btn.dataset.val;
          rebuildGarageCarMesh(false);
        });
      });
    });

    document.querySelectorAll('#exhaust-selector .flat-toggle').forEach(function (btn) {
      btn.dataset.label = btn.textContent;
      btn.addEventListener('click', function () {
        handlePartPurchaseAndApply('exhaust', btn.dataset.val, function () {
          DG.state.tuning.exhaustType = btn.dataset.val;
          rebuildGarageCarMesh(false);
        });
      });
    });

    // 8. Stance Sliders
    document.getElementById('slider-ride').addEventListener('input', function (e) {
      DG.state.tuning.rideHeightMm = parseInt(e.target.value, 10);
      applyLiveAppearanceAndStance();
    });

    document.getElementById('slider-camber').addEventListener('input', function (e) {
      DG.state.tuning.camberDeg = parseInt(e.target.value, 10);
      applyLiveAppearanceAndStance();
    });

    document.getElementById('slider-wheelsize').addEventListener('input', function (e) {
      const inch = parseInt(e.target.value, 10);
      DG.state.tuning.wheelSizeInch = inch;
      DG.state.tuning.wheelScale = 0.94 + (inch - 17) * 0.045;
      applyLiveAppearanceAndStance();
    });

    // 9. Lakiery, Felgi, Zaciski, Dym
    const paintWrap = document.getElementById('paint-swatches');
    paintWrap.innerHTML = '';
    DG.PAINT_PALETTE.forEach(function (p) {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn';
      btn.style.background = p.hex;
      btn.dataset.hex = p.hex;
      btn.title = p.name;
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.tuning.paintColor = p.hex;
        applyLiveAppearanceAndStance();
        updateGarageUI();
      });
      paintWrap.appendChild(btn);
    });

    document.querySelectorAll('#finish-selector .flat-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playUiClick();
        document.querySelectorAll('#finish-selector .flat-toggle').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        DG.state.tuning.finish = btn.dataset.finish;
        applyLiveAppearanceAndStance();
      });
    });

    const rimWrap = document.getElementById('rim-swatches');
    rimWrap.innerHTML = '';
    DG.RIM_PALETTE.forEach(function (r) {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn';
      btn.style.background = r.hex;
      btn.dataset.hex = r.hex;
      btn.title = r.name;
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.tuning.rimColor = r.hex;
        applyLiveAppearanceAndStance();
        updateGarageUI();
      });
      rimWrap.appendChild(btn);
    });

    const calWrap = document.getElementById('caliper-swatches');
    calWrap.innerHTML = '';
    DG.CALIPER_PALETTE.forEach(function (c) {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn';
      btn.style.background = c.hex;
      btn.dataset.hex = c.hex;
      btn.title = c.name;
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.tuning.caliperColor = c.hex;
        applyLiveAppearanceAndStance();
        updateGarageUI();
      });
      calWrap.appendChild(btn);
    });

    const smokeWrap = document.getElementById('smoke-swatches');
    if (smokeWrap && DG.SMOKE_PALETTE) {
      smokeWrap.innerHTML = '';
      DG.SMOKE_PALETTE.forEach(function (sm) {
        const btn = document.createElement('button');
        btn.className = 'swatch-btn';
        btn.style.background = sm.hex;
        btn.dataset.id = sm.id;
        btn.title = sm.name + (sm.price > 0 ? ' (' + DG.Economy.formatCash(sm.price) + ')' : '');
        btn.addEventListener('click', function () {
          handlePartPurchaseAndApply('smoke', sm.id, function () {
            DG.state.tuning.smokeId = sm.id;
            DG.state.tuning.smokeColor = sm.hex;
            updateGarageUI();
          });
        });
        smokeWrap.appendChild(btn);
      });
    }

    // 10. Turbo & Dyno
    document.querySelectorAll('#turbo-selector .flat-toggle').forEach(function (btn) {
      btn.dataset.label = btn.textContent;
      btn.addEventListener('click', function () {
        const activeSwap = DG.getEngineSwapSpec(DG.state.tuning.engineSwap);
        if (activeSwap && activeSwap.forceTurbo && activeSwap.forceTurbo !== btn.dataset.val) {
          showGarageToast(activeSwap.short + ' wymaga zestawu ' + activeSwap.forceTurbo.toUpperCase() + ' TURBO!', true);
          return;
        }
        handlePartPurchaseAndApply('turbo', btn.dataset.val, function () {
          DG.state.tuning.turboSetup = btn.dataset.val;
          updateStatsUI();
        });
      });
    });

    document.getElementById('slider-power').addEventListener('input', function (e) {
      DG.state.tuning.powerHp = parseInt(e.target.value, 10);
      updateStatsUI();
    });

    document.getElementById('slider-angle').addEventListener('input', function (e) {
      DG.state.tuning.maxSteerDeg = parseInt(e.target.value, 10);
      updateStatsUI();
    });

    document.getElementById('slider-lsd').addEventListener('input', function (e) {
      DG.state.tuning.lsdLock = parseInt(e.target.value, 10);
      updateStatsUI();
    });

    document.getElementById('btn-dyno-rev').addEventListener('click', function () {
      const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
      dynoRockTimer = 2.1;
      orbit.autoRotate = false;
      orbit.idleTimer = 0;
      if (typeof DG.getAudioEngine === 'function') {
        DG.getAudioEngine().triggerDynoRev(spec, DG.state.tuning, function () {
          if (currentCarMesh && currentCarMesh.userData) {
            currentCarMesh.userData.garageFlameTimer = 0.14;
          }
        });
      }
    });

    // 11. Wybór Mapy + Pory Dnia + Pogody + Bot AI + Ruch Uliczny
    document.querySelectorAll('#map-selector .map-card-pro').forEach(function (card) {
      card.addEventListener('click', function () {
        playUiClick();
        document.querySelectorAll('#map-selector .map-card-pro').forEach(function (c) { c.classList.remove('active'); });
        card.classList.add('active');
        DG.state.selectedMap = card.dataset.map;
        const badge = document.getElementById('badge-map-name');
        if (badge) badge.textContent = card.dataset.title || card.dataset.map.toUpperCase();
        renderTrialsListForMap();
        updateAtmosphereBadge();
        refreshEconomyButtons();
      });
    });

    document.querySelectorAll('#time-selector .flat-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.timeOfDay = btn.dataset.val;
        updateAtmosphereBadge();
      });
    });

    document.querySelectorAll('#weather-selector .flat-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playUiClick();
        DG.state.weather = btn.dataset.val;
        updateAtmosphereBadge();
      });
    });

    const aiBtn = document.getElementById('btn-toggle-ai-garage');
    if (aiBtn) {
      aiBtn.addEventListener('click', function () {
        playUiClick();
        DG.state.aiBattle = !DG.state.aiBattle;
        updateAtmosphereBadge();
      });
    }

    const trafBtn = document.getElementById('btn-toggle-traffic-garage');
    if (trafBtn) {
      trafBtn.addEventListener('click', function () {
        playUiClick();
        DG.state.trafficEnabled = !DG.state.trafficEnabled;
        updateAtmosphereBadge();
      });
    }

    // 12. Start jazdy / zakup auta
    document.getElementById('btn-start-drive').addEventListener('click', function () {
      const spec = DG.CAR_CATALOG[DG.state.selectedCarIndex];
      if (!DG.Economy.isCarOwned(spec.id)) {
        const res = DG.Economy.buyCar(spec.id);
        if (!res.ok) {
          playUiClick();
          showGarageToast('Za mało Drift Cash! Brakuje ' + DG.Economy.formatCash(res.needed) + ' na ' + spec.brand + ' ' + spec.name, true);
          return;
        }
        playUiTab();
        refreshEconomyButtons();
        showGarageToast('Kupiono ' + spec.brand + ' ' + spec.name + ' za ' + DG.Economy.formatCash(res.spent) + '!', false);
        return;
      }

      playUiTab();
      if (typeof DG.startRace === 'function') {
        DG.startRace();
      }
    });

    window.addEventListener('keydown', function (e) {
      if (DG.state.mode !== 'garage') return;
      if (e.target && e.target.tagName === 'INPUT') return;
      if (e.code === 'ArrowLeft') { playUiClick(); spawnGarageCar(DG.state.selectedCarIndex - 1, true); }
      if (e.code === 'ArrowRight') { playUiClick(); spawnGarageCar(DG.state.selectedCarIndex + 1, true); }
      if (!e.repeat && e.code === 'KeyM' && typeof DG.getRadioEngine === 'function') {
        DG.getRadioEngine().cycleStation();
      }
    });
  }

  function bindOrbitControls(domElement) {
    function onDown(x, y) {
      if (DG.state.mode !== 'garage') return;
      orbit.isDragging = true;
      orbit.lastX = x;
      orbit.lastY = y;
      orbit.autoRotate = false;
      orbit.idleTimer = 0;
    }

    function onMove(x, y) {
      if (!orbit.isDragging || DG.state.mode !== 'garage') return;
      const dx = x - orbit.lastX;
      const dy = y - orbit.lastY;
      orbit.lastX = x;
      orbit.lastY = y;

      orbit.targetTheta -= dx * 0.0075;
      orbit.targetPhi = Math.max(0.55, Math.min(1.46, orbit.targetPhi - dy * 0.006));
    }

    function onUp() {
      orbit.isDragging = false;
    }

    domElement.addEventListener('mousedown', function (e) { onDown(e.clientX, e.clientY); });
    window.addEventListener('mousemove', function (e) { onMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', onUp);

    domElement.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) onDown(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', onUp);

    domElement.addEventListener('wheel', function (e) {
      if (DG.state.mode !== 'garage') return;
      orbit.targetRadius = Math.max(3.6, Math.min(9.5, orbit.targetRadius + e.deltaY * 0.004));
    }, { passive: true });
  }

  function updateAndRenderGarage(dt) {
    if (!garageScene || !garageCamera || !renderer) return;

    if (turntableGroup) {
      turntableGroup.rotation.y += dt * 0.16;
    }

    if (currentCarMesh) {
      if (carPopProgress < 1) {
        carPopProgress = Math.min(1, carPopProgress + dt * 4.5);
        const ease = 1 - Math.pow(1 - carPopProgress, 3);
        currentCarMesh.scale.setScalar(0.93 + 0.07 * ease);
      }

      const ud = currentCarMesh.userData;
      if (dynoRockTimer > 0 && ud && ud.chassis) {
        dynoRockTimer = Math.max(0, dynoRockTimer - dt);
        const rockAmp = DG.state.tuning.engineSwap === 'ls3_v8' ? 0.036 : 0.022;
        ud.chassis.rotation.z = Math.sin(dynoRockTimer * 28) * rockAmp * Math.min(1, dynoRockTimer);
      } else if (ud && ud.chassis) {
        ud.chassis.rotation.z *= 0.85;
      }

      if (ud && ud.garageFlames) {
        if (ud.garageFlameTimer > 0) {
          ud.garageFlameTimer = Math.max(0, ud.garageFlameTimer - dt);
          const fn = ud.garageFlameTimer / 0.14;
          for (let i = 0; i < ud.garageFlames.length; i++) {
            const fl = ud.garageFlames[i];
            fl.visible = true;
            fl.scale.set(0.9 + fn * 0.3, 0.9 + fn * 0.3, 0.6 + fn * 1.1);
            fl.rotation.z = Math.random() * Math.PI * 2;
          }
          if (ud.garageFlameLight) ud.garageFlameLight.intensity = 3.2 * fn;
        } else {
          for (let i = 0; i < ud.garageFlames.length; i++) ud.garageFlames[i].visible = false;
          if (ud.garageFlameLight) ud.garageFlameLight.intensity = 0;
        }
      }
    }

    if (!orbit.isDragging) {
      orbit.idleTimer += dt;
      if (orbit.idleTimer > 4.0) orbit.autoRotate = true;
      if (orbit.autoRotate) orbit.targetTheta += dt * 0.045;
    }

    const damp = Math.min(1, dt * 8);
    orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
    orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
    orbit.radius += (orbit.targetRadius - orbit.radius) * damp;

    garageCamera.position.set(
      orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      0.78 + orbit.radius * Math.cos(orbit.phi),
      orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta)
    );
    garageCamera.lookAt(0, 0.68, 0);

    renderer.render(garageScene, garageCamera);
  }

  function initCore() {
    if (renderer) return;

    const container = document.getElementById('canvas-container');
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    container.appendChild(renderer.domElement);

    envTexture = createStudioEnvironment(renderer);
    buildGarageScene();
    bindOrbitControls(renderer.domElement);
    bindGarageUI();
    spawnGarageCar(0, true);

    window.addEventListener('resize', function () {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h);
      if (garageCamera) {
        garageCamera.aspect = w / h;
        garageCamera.updateProjectionMatrix();
      }
      if (typeof DG.onResize === 'function') DG.onResize(w, h);
    });
  }

  DG.Garage = {
    init: initCore,
    updateAndRender: updateAndRenderGarage,
    getRenderer: function () { return renderer; },
    getEnvTexture: function () { return envTexture; },
    getSelectedCarSpec: function () { return DG.CAR_CATALOG[DG.state.selectedCarIndex]; },
    showToast: showGarageToast,
    rebuildCar: rebuildGarageCarMesh,
    refreshUI: updateGarageUI,
    show: function (earnedCash, sessionScore, savedNewGhost) {
      DG.state.mode = 'garage';
      document.getElementById('garage-ui').classList.remove('hidden');
      document.getElementById('race-hud').classList.add('hidden');
      const pm = document.getElementById('photo-mode-hud');
      if (pm) pm.classList.add('hidden');
      const pause = document.getElementById('pause-menu');
      if (pause) pause.classList.add('hidden');
      const trRes = document.getElementById('trial-result-overlay');
      if (trRes) trRes.classList.add('hidden');

      renderTrialsListForMap();
      refreshEconomyButtons();

      if (earnedCash && earnedCash > 0) {
        let msg = 'ZAROBIONO +' + DG.Economy.formatCash(earnedCash) + ' DRIFT CASH (' + Math.round(sessionScore).toLocaleString('pl-PL') + ' PKT)';
        if (savedNewGhost) msg += ' • ZAPISANO NOWEGO DUCHA TANDEM!';
        showGarageToast(msg, false);
      }
    },
    hide: function () {
      document.getElementById('garage-ui').classList.add('hidden');
      document.getElementById('race-hud').classList.remove('hidden');
    }
  };
})(window.DriftGame);