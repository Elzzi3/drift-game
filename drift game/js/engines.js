window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // =========================================================
  // 1. KATALOG 5 KULTOWYCH SILNIKÓW (ENGINE SWAPS)
  // =========================================================
  DG.ENGINE_SWAPS = [
    {
      id: 'stock_r6',
      name: 'Seryjny R6 (M50 / 1JZ)',
      short: 'SERIA R6',
      tag: 'R6 • 7500 RPM',
      price: 0,
      powerBonus: 0,
      maxPowerBonus: 0,
      weightDelta: 0,
      redline: 7500,
      idleRpm: 850,
      torqueCurve: 'linear',
      defaultTurbo: 'na',
      forceTurbo: null,
      turboLag: false,
      backfireRate: 1.0,
      description: 'Gładka, metaliczna rzędowa szóstka z czystym rezonansem na wysokich obrotach.'
    },
    {
      id: '2jz_gte',
      name: 'Toyota 2JZ-GTE (Big Single)',
      short: '2JZ-GTE',
      tag: 'SINGLE TURBO • 8000 RPM',
      price: 5500,
      powerBonus: 140,
      maxPowerBonus: 250,
      weightDelta: 45,
      redline: 8000,
      idleRpm: 900,
      torqueCurve: 'big_turbo',
      defaultTurbo: 'single',
      forceTurbo: 'single',
      turboLag: true,
      backfireRate: 1.35,
      description: 'Żeliwny potwór 3.0L z wielką turbiną, potężnym świstem i głośnym flutterem tu-tu-tu.'
    },
    {
      id: 'ls3_v8',
      name: 'Chevrolet LS3 V8 (6.2L)',
      short: 'LS3 V8',
      tag: '6.2L V8 • 6800 RPM',
      price: 6500,
      powerBonus: 165,
      maxPowerBonus: 220,
      weightDelta: 55,
      redline: 6800,
      idleRpm: 720,
      torqueCurve: 'v8_low',
      defaultTurbo: 'na',
      forceTurbo: null,
      turboLag: false,
      backfireRate: 1.15,
      description: 'Surowe amerykańskie V8 z ostrym wałkiem, niską odcinką i brutalnym momentem z dołu.'
    },
    {
      id: '13b_4rotor',
      name: 'Mazda 13B-REW (4-Rotor)',
      short: '4-ROTOR',
      tag: 'WANKEL • 9500 RPM',
      price: 8500,
      powerBonus: 185,
      maxPowerBonus: 270,
      weightDelta: -70,
      redline: 9500,
      idleRpm: 1350,
      torqueCurve: 'high_rev',
      defaultTurbo: 'na',
      forceTurbo: null,
      turboLag: false,
      backfireRate: 2.8,
      description: 'Ultralekki silnik rotacyjny kręcący do 9500 RPM z wysokim krzykiem i ogniem z wydechu.'
    },
    {
      id: 'rb26_dett',
      name: 'Nissan RB26DETT (Twin Turbo)',
      short: 'RB26DETT',
      tag: 'TWIN TURBO • 8500 RPM',
      price: 7200,
      powerBonus: 155,
      maxPowerBonus: 255,
      weightDelta: 35,
      redline: 8500,
      idleRpm: 950,
      torqueCurve: 'biturbo_brutal',
      defaultTurbo: 'twin',
      forceTurbo: 'twin',
      turboLag: false,
      backfireRate: 1.65,
      description: 'Rasowe japońskie R6 z błyskawicznie wstającymi dwiema turbinami i ostrą odcinką 8500 RPM.'
    }
  ];

  DG.getEngineSwapSpec = function (swapId) {
    for (let i = 0; i < DG.ENGINE_SWAPS.length; i++) {
      if (DG.ENGINE_SWAPS[i].id === swapId) return DG.ENGINE_SWAPS[i];
    }
    return DG.ENGINE_SWAPS[0];
  };

  // =========================================================
  // 2. ROZSZERZENIE EKONOMII O ENGINE SWAPY I WYDATKI (TEN SAM KLUCZ ZAPISU!)
  // =========================================================
  const ECON_STORAGE_KEY = 'apex_drift_economy_v7';

  const CAR_PRICES = {
    e36: 0, is200: 0, s15: 0,
    e39: 3500, e46: 4500, z350: 5500, f32: 6500,
    rx7: 8500, evo2: 10000, supra: 12000, f82: 14000
  };

  const PART_PRICES = {
    'spoiler:stock': 0, 'spoiler:none': 0, 'spoiler:ducktail': 1200, 'spoiler:gt_wing': 2800,
    'hood:stock': 0, 'hood:vented': 1600, 'hood:carbon': 2600,
    'exhaust:stock': 0, 'exhaust:dual': 1000, 'exhaust:jdm_titanium': 2200,
    'turbo:na': 0, 'turbo:single': 2400, 'turbo:twin': 4500,
    'rim:style_66': 0, 'rim:oz_super': 1400, 'rim:te37': 1500, 'rim:bbs_rs': 1800, 'rim:meister_s1': 2200,
    'smoke:white': 0, 'smoke:red': 900, 'smoke:blue': 900, 'smoke:purple': 1100, 'smoke:yellow': 900,
    'swap:stock_r6': 0, 'swap:2jz_gte': 5500, 'swap:ls3_v8': 6500, 'swap:13b_4rotor': 8500, 'swap:rb26_dett': 7200
  };

  const defaultOwnedCars = ['e36', 'is200', 's15'];
  const defaultOwnedParts = [
    'spoiler:stock', 'spoiler:none', 'hood:stock', 'exhaust:stock',
    'turbo:na', 'rim:style_66', 'smoke:white', 'swap:stock_r6'
  ];

  const econState = {
    cash: 5000,
    ownedCars: defaultOwnedCars.slice(),
    ownedParts: defaultOwnedParts.slice()
  };

  function loadEconomyV8() {
    try {
      const raw = localStorage.getItem(ECON_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.cash === 'number' && !isNaN(parsed.cash)) {
          econState.cash = Math.max(0, Math.round(parsed.cash));
        }
        if (Array.isArray(parsed.ownedCars)) econState.ownedCars = parsed.ownedCars.slice();
        if (Array.isArray(parsed.ownedParts)) econState.ownedParts = parsed.ownedParts.slice();
      }
    } catch (e) {
      // Fallback
    }
    defaultOwnedCars.forEach(function (id) {
      if (econState.ownedCars.indexOf(id) === -1) econState.ownedCars.push(id);
    });
    defaultOwnedParts.forEach(function (key) {
      if (econState.ownedParts.indexOf(key) === -1) econState.ownedParts.push(key);
    });
  }

  function saveEconomyV8() {
    try {
      localStorage.setItem(ECON_STORAGE_KEY, JSON.stringify(econState));
    } catch (e) {
      // Ignoruj limit localStorage
    }
  }

  loadEconomyV8();

  DG.Economy = {
    getCash: function () {
      return econState.cash;
    },
    formatCash: function (amount) {
      return '$' + Math.round(amount || 0).toLocaleString('en-US');
    },
    addCash: function (amount) {
      const add = Math.max(0, Math.round(amount || 0));
      if (add <= 0) return 0;
      econState.cash += add;
      saveEconomyV8();
      return add;
    },
    spendCash: function (amount) {
      const cost = Math.max(0, Math.round(amount || 0));
      if (econState.cash < cost) return { ok: false, needed: cost - econState.cash };
      econState.cash -= cost;
      saveEconomyV8();
      return { ok: true, spent: cost };
    },
    registerPartPrice: function (category, val, price) {
      PART_PRICES[category + ':' + val] = Math.max(0, Math.round(price || 0));
    },
    convertScoreToCash: function (score) {
      if (!score || score < 50) return 0;
      const earned = Math.max(50, Math.round(score * 0.5));
      econState.cash += earned;
      saveEconomyV8();
      return earned;
    },
    getCarPrice: function (carId) {
      return CAR_PRICES[carId] !== undefined ? CAR_PRICES[carId] : 0;
    },
    isCarOwned: function (carId) {
      return this.getCarPrice(carId) === 0 || econState.ownedCars.indexOf(carId) !== -1;
    },
    buyCar: function (carId) {
      if (this.isCarOwned(carId)) return { ok: true, already: true };
      const price = this.getCarPrice(carId);
      if (econState.cash < price) return { ok: false, needed: price - econState.cash, price: price };
      econState.cash -= price;
      econState.ownedCars.push(carId);
      saveEconomyV8();
      return { ok: true, spent: price };
    },
    getPartPrice: function (category, val) {
      const key = category + ':' + val;
      return PART_PRICES[key] !== undefined ? PART_PRICES[key] : 0;
    },
    isPartOwned: function (category, val) {
      const key = category + ':' + val;
      return this.getPartPrice(category, val) === 0 || econState.ownedParts.indexOf(key) !== -1;
    },
    buyPart: function (category, val) {
      if (this.isPartOwned(category, val)) return { ok: true, already: true };
      const key = category + ':' + val;
      const price = this.getPartPrice(category, val);
      if (econState.cash < price) return { ok: false, needed: price - econState.cash, price: price };
      econState.cash -= price;
      econState.ownedParts.push(key);
      saveEconomyV8();
      return { ok: true, spent: price };
    }
  };

  // =========================================================
  // 3. WPŁYW SWAPA SILNIKA NA STATYSTYKI I FIZYKĘ POJAZDU
  // =========================================================
  const _baseGetEffectiveStats = DG.getEffectiveStats;
  DG.getEffectiveStats = function (carSpec, tuning) {
    const eff = _baseGetEffectiveStats(carSpec, tuning);
    const t = tuning || {};
    const swap = DG.getEngineSwapSpec(t.engineSwap || 'stock_r6');

    eff.engineSwap = swap.id;
    eff.engineName = swap.name;
    eff.idleRpm = swap.idleRpm;
    eff.backfireRate = swap.backfireRate;

    if (swap.id !== 'stock_r6') {
      eff.weight = Math.max(980, eff.weight + swap.weightDelta);
      eff.redline = swap.redline;
      eff.torqueCurve = swap.torqueCurve;
      eff.turboLag = swap.turboLag;
      if (swap.forceTurbo) {
        eff.effectiveTurbo = swap.forceTurbo;
      } else {
        eff.effectiveTurbo = t.turboSetup || swap.defaultTurbo;
      }
    } else {
      eff.effectiveTurbo = t.turboSetup || 'na';
    }

    return eff;
  };

  // Podpięcie charakterystyki swapa pod CarPhysics (idleRpm, redline 6800-9500, moment LS3 V8, strzały 4-Rotora)
  if (DG.CarPhysics && DG.CarPhysics.prototype) {
    const _prevReset = DG.CarPhysics.prototype.reset;
    DG.CarPhysics.prototype.reset = function (x, z, yaw) {
      const swap = DG.getEngineSwapSpec(this.stats ? this.stats.engineSwap : 'stock_r6');
      this.engineSwapId = swap.id;
      this.idleRpm = swap.idleRpm || 900;
      if (this.stats && this.stats.redline) {
        this.redline = this.stats.redline;
      }
      _prevReset.call(this, x, z, yaw);
      this.rpm = this.idleRpm;
    };

    const _prevUpdate = DG.CarPhysics.prototype.update;
    DG.CarPhysics.prototype.update = function (dt, colliders) {
      const safeDt = Math.min(dt, 0.05);
      _prevUpdate.call(this, dt, colliders);

      const swapId = this.engineSwapId || 'stock_r6';

      // LS3 V8: brutalny ciąg z samego dołu obrotów (1500 - 4200 RPM)
      if (swapId === 'ls3_v8' && this.throttleSmooth > 0.35 && this.gear >= 1 && this.rpm < 4400) {
        const lowEndPunch = 2.6 * this.throttleSmooth * safeDt;
        this.vx += Math.sin(this.yaw) * lowEndPunch;
        this.vz += Math.cos(this.yaw) * lowEndPunch;
      }

      // 13B-REW 4-Rotor: bardzo częste, spektakularne strzały ogniem z wydechu!
      if (swapId === '13b_4rotor') {
        const rpmNorm = clamp((this.rpm - this.idleRpm) / Math.max(1000, this.redline - this.idleRpm), 0, 1);
        const decelPop = this.input.throttle === 0 && rpmNorm > 0.42 && Math.random() < safeDt * 7.5;
        const highRevPop = rpmNorm > 0.80 && this.throttleSmooth > 0.3 && Math.random() < safeDt * 6.0;
        if ((decelPop || highRevPop) && this.backfireCooldown <= 0.04) {
          this.backfireEvent = true;
          this.backfireIntensity = decelPop ? 1.0 : 0.85;
          this.backfireCooldown = 0.09;
        }
      }

      // RB26DETT: szybkie wstawanie obu turbin (boost narasta żwawiej w średnim zakresie)
      if (swapId === 'rb26_dett' && this.throttleSmooth > 0.25) {
        this.boost = Math.min(1.0, this.boost + safeDt * 2.2);
      }
    };

    const _prevGetTelemetry = DG.CarPhysics.prototype.getTelemetry;
    DG.CarPhysics.prototype.getTelemetry = function () {
      const tel = _prevGetTelemetry.call(this);
      tel.engineSwap = this.engineSwapId || 'stock_r6';
      tel.idleRpm = this.idleRpm || 900;
      return tel;
    };
  }
})(window.DriftGame);