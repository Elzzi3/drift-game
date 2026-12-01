window.DriftGame = window.DriftGame || {};

(function (DG) {
  'use strict';

  const keys = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    handbrake: false,
    clutch: false
  };

  const photo = {
    active: false,
    keys: { w: false, s: false, a: false, d: false, q: false, e: false, shift: false },
    dragging: false,
    lastX: 0,
    lastY: 0,
    yaw: 0,
    pitch: 0,
    prevCamMode: 'TPP'
  };

  let isPaused = false;
  let trialFinishedFreeze = false;

  let activeMap = null;
  let activeAtmosphere = null;
  let activeDamage = null;
  let activeAIBattle = null;
  let activeTraffic = null;
  let activeTrial = null;
  let activeCarMesh = null;
  let activePhysics = null;
  let activeCameraRig = null;
  let activeScoring = null;
  let activeEffects = null;
  let activeGhost = null;
  let audioEngine = null;
  let radioEngine = null;

  let lastFrameTime = 0;
  let tachCanvas = null;
  let tachCtx = null;
  let smoothNeedleRpm = 900;

  const hudDom = {};

  function cacheHudDom() {
    tachCanvas = document.getElementById('analog-tachometer');
    if (tachCanvas) tachCtx = tachCanvas.getContext('2d');
    hudDom.throttleBar = document.getElementById('hud-throttle-bar');
    hudDom.brakeBar = document.getElementById('hud-brake-bar');
    hudDom.handbrakeBar = document.getElementById('hud-handbrake-bar');
    hudDom.clutchBar = document.getElementById('hud-clutch-bar');
    hudDom.tireTempVal = document.getElementById('hud-tire-temp-val');
    hudDom.tireTempFill = document.getElementById('hud-tire-temp-fill');
    hudDom.tireHotBadge = document.getElementById('hud-tire-hot-badge');
    hudDom.transModeLabel = document.getElementById('hud-trans-mode');
  }

  function clearInput() {
    keys.throttle = false;
    keys.brake = false;
    keys.steerLeft = false;
    keys.steerRight = false;
    keys.handbrake = false;
    keys.clutch = false;
    photo.keys.w = photo.keys.s = photo.keys.a = photo.keys.d = false;
    photo.keys.q = photo.keys.e = photo.keys.shift = false;
    photo.dragging = false;
  }

  function getSessionTotalWithUnbanked() {
    if (!activeScoring) return 0;
    return Math.round(activeScoring.totalScore + activeScoring.currentPoints * activeScoring.multiplier);
  }

  function syncTransmissionHudLabel() {
    const mode = activePhysics ? activePhysics.transmissionMode : DG.state.tuning.transmissionMode;
    if (!hudDom.transModeLabel) cacheHudDom();
    if (hudDom.transModeLabel) hudDom.transModeLabel.textContent = mode;
  }

  function toggleTransmissionLive() {
    if (!activePhysics) return;
    const mode = activePhysics.toggleTransmissionMode();
    DG.state.tuning.transmissionMode = mode;
    syncTransmissionHudLabel();
    if (activeScoring) {
      activeScoring._showAlert(mode === 'MT' ? 'MANUAL: [E/SHIFT] + | [Q/CTRL] - | [C/ALT] SPRZEGLO' : 'SKRZYNIA AUTOMATYCZNA (AT)', '#00c4ff', 2.0);
    }
    if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
  }

  function toggleGhostMode() {
    if (!activeGhost || DG.state.mode !== 'race') return;
    const spec = DG.Garage.getSelectedCarSpec();
    const res = activeGhost.toggle(getSessionTotalWithUnbanked(), spec ? spec.id : 'e36');

    if (res.noData && activeScoring) {
      activeScoring._showAlert('BRAK DUCHA — ZROB PRZEJAZD I WCISNIJ [R] LUB [ESC]', '#ffcc00', 2.4);
    } else if (res.enabled && activeScoring) {
      activeScoring._showAlert('TANDEM GHOST AKTYWNY!', '#00d8ff', 1.6);
      if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
    }
  }

  function cycleRadioStation() {
    if (!radioEngine && typeof DG.getRadioEngine === 'function') {
      radioEngine = DG.getRadioEngine();
    }
    if (!radioEngine) return;
    const st = radioEngine.cycleStation();
    if (DG.state.mode === 'race' && activeScoring) {
      activeScoring._showAlert('RADIO: ' + st.name, '#00e5ff', 1.35);
    }
  }

  function updateAudioBtnLabel() {
    const btn = document.getElementById('btn-toggle-audio');
    if (btn && audioEngine) {
      btn.textContent = audioEngine.muted ? 'SFX: OFF [N]' : 'SFX: ON [N]';
    }
  }

  // =========================================================
  // MENU PAUZY (ESC) + NAPRAWA AUTA ($250)
  // =========================================================
  function updatePauseMenuUI() {
    const h = activeDamage ? Math.round(activeDamage.health) : 100;
    const cash = DG.Economy ? DG.Economy.formatCash(DG.Economy.getCash()) : '$0';
    const healthLbl = document.getElementById('pause-health-label');
    const cashLbl = document.getElementById('pause-cash-label');
    const repBtn = document.getElementById('btn-pause-repair');

    if (healthLbl) {
      healthLbl.textContent = h + '%';
      healthLbl.style.color = h <= 30 ? '#ff1e27' : (h <= 65 ? '#ffcc00' : '#00cc44');
    }
    if (cashLbl) cashLbl.textContent = cash;
    if (repBtn) {
      repBtn.disabled = (h >= 100);
      repBtn.textContent = h >= 100 ? 'AUTO W 100% SPRAWNE' : 'NAPRAW AUTO ($250)';
    }
  }

  function setPauseState(paused) {
    if (DG.state.mode !== 'race' || photo.active || trialFinishedFreeze) return;
    isPaused = !!paused;
    clearInput();

    const menu = document.getElementById('pause-menu');
    if (isPaused) {
      updatePauseMenuUI();
      if (menu) menu.classList.remove('hidden');
      if (audioEngine) audioEngine.stop();
      if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
    } else {
      if (menu) menu.classList.add('hidden');
      if (audioEngine) audioEngine.start(DG.Garage.getSelectedCarSpec(), DG.state.tuning);
    }
  }

  function repairCarInPauseMenu() {
    if (!activeDamage || activeDamage.health >= 100) return;
    const res = DG.Economy.spendCash(250);
    const msgEl = document.getElementById('pause-msg');
    if (!res.ok) {
      if (msgEl) {
        msgEl.textContent = 'Brakuje ' + DG.Economy.formatCash(res.needed) + ' Drift Cash!';
        msgEl.style.color = '#ff3333';
      }
      return;
    }
    activeDamage.repair();
    if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
    if (msgEl) {
      msgEl.textContent = 'Auto naprawione do 100%! (-$250)';
      msgEl.style.color = '#00cc44';
    }
    updatePauseMenuUI();
  }

  // =========================================================
  // PHOTO MODE / KAMERA DRONOWA (KLAWISZ P)
  // =========================================================
  function togglePhotoMode() {
    if (DG.state.mode !== 'race' || !activeCameraRig || !activeCarMesh || isPaused || trialFinishedFreeze) return;

    photo.active = !photo.active;
    clearInput();

    const raceHud = document.getElementById('race-hud');
    const photoHud = document.getElementById('photo-mode-hud');

    if (photo.active) {
      photo.prevCamMode = activeCameraRig.mode;
      if (typeof DG.setCarFppMode === 'function') DG.setCarFppMode(activeCarMesh, false);

      const dir = new THREE.Vector3();
      activeCameraRig.camera.getWorldDirection(dir);
      photo.yaw = Math.atan2(-dir.x, -dir.z);
      photo.pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));

      if (raceHud) raceHud.classList.add('hidden');
      if (photoHud) photoHud.classList.remove('hidden');
      if (audioEngine) audioEngine.stop();
      if (typeof DG.getAudioEngine === 'function') DG.getAudioEngine().playUiTab();
    } else {
      if (typeof DG.setCarFppMode === 'function') DG.setCarFppMode(activeCarMesh, photo.prevCamMode === 'FPP');
      if (photoHud) photoHud.classList.add('hidden');
      if (raceHud) raceHud.classList.remove('hidden');
      if (audioEngine) audioEngine.start(DG.Garage.getSelectedCarSpec(), DG.state.tuning);
    }
  }

  function updatePhotoCamera(dt) {
    if (!activeCameraRig) return;
    const cam = activeCameraRig.camera;
    const speed = (photo.keys.shift ? 24 : 11) * dt;

    cam.rotation.order = 'YXZ';
    cam.rotation.y = photo.yaw;
    cam.rotation.x = photo.pitch;
    cam.rotation.z = 0;

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    const right = new THREE.Vector3(1, 0, 0).applyEuler(cam.rotation);

    if (photo.keys.w) cam.position.addScaledVector(forward, speed);
    if (photo.keys.s) cam.position.addScaledVector(forward, -speed);
    if (photo.keys.d) cam.position.addScaledVector(right, speed);
    if (photo.keys.a) cam.position.addScaledVector(right, -speed);
    if (photo.keys.e) cam.position.y += speed;
    if (photo.keys.q) cam.position.y -= speed;
    if (cam.position.y < 0.35) cam.position.y = 0.35;
  }

  // =========================================================
  // ANALOGOWY OBROTOMIERZ CANVAS + PEDAŁY + TEMPERATURA OPON
  // =========================================================
  function drawAnalogTachometer(telemetry, dt) {
    if (!tachCtx || !tachCanvas) return;

    const w = tachCanvas.width;
    const h = tachCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.45;

    const maxScaleK = telemetry.redline > 8100 ? 10 : 8;
    const maxScaleRpm = maxScaleK * 1000;
    const redlineK = Math.max(5.5, (telemetry.redline - 900) / 1000);

    smoothNeedleRpm += (telemetry.rpm - smoothNeedleRpm) * Math.min(1, dt * 18);

    const ctx = tachCtx;
    ctx.clearRect(0, 0, w, h);

    const startAngle = Math.PI * 0.75;
    const totalSpan = Math.PI * 1.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0d12';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    const bgGrad = ctx.createRadialGradient(cx, cy - 15, 10, cx, cy, r);
    bgGrad.addColorStop(0, '#1a1e26');
    bgGrad.addColorStop(1, '#090b0f');
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    const redStartAngle = startAngle + (redlineK / maxScaleK) * totalSpan;
    const redEndAngle = startAngle + totalSpan;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 9, redStartAngle, redEndAngle);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(230, 0, 0, 0.88)';
    ctx.stroke();

    const ticks = maxScaleK * 4;
    for (let i = 0; i <= ticks; i++) {
      const val = i * 0.25;
      const frac = val / maxScaleK;
      const ang = startAngle + frac * totalSpan;
      const isMajor = i % 4 === 0;
      const isHalf = i % 2 === 0 && !isMajor;
      const isRedZone = val >= redlineK;

      const outerR = r - 3;
      const innerR = isMajor ? r - 17 : (isHalf ? r - 12 : r - 8);

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
      ctx.lineWidth = isMajor ? 2.5 : (isHalf ? 1.4 : 1.0);
      ctx.strokeStyle = isRedZone ? '#ff1e27' : (isMajor ? '#ffffff' : 'rgba(255,255,255,0.45)');
      ctx.stroke();

      if (isMajor) {
        const numR = r - 30;
        ctx.font = '700 14px Rajdhani, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isRedZone ? '#ff2a2a' : '#ffffff';
        ctx.fillText(String(Math.round(val)), cx + Math.cos(ang) * numR, cy + Math.sin(ang) * numR);
      }
    }

    ctx.font = '700 9.5px "Roboto Condensed", sans-serif';
    ctx.fillStyle = '#9aa3b2';
    ctx.textAlign = 'center';
    ctx.fillText(telemetry.transmissionMode + ' // x1000', cx, cy - 30);

    const shiftLit = telemetry.rpm >= telemetry.redline * 0.94;
    ctx.beginPath();
    ctx.arc(cx, cy - 46, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = shiftLit ? '#ff1e27' : 'rgba(255, 255, 255, 0.16)';
    ctx.fill();

    const gearText = telemetry.gear === -1 ? 'R' : (telemetry.gear === 0 ? 'N' : String(telemetry.gear));
    ctx.fillStyle = 'rgba(7, 8, 11, 0.92)';
    ctx.strokeStyle = telemetry.clutch > 0.5 ? '#00c4ff' : (telemetry.isRedline ? '#ff1e27' : 'rgba(255, 255, 255, 0.22)');
    ctx.lineWidth = 1.6;
    ctx.fillRect(cx - 22, cy - 22, 44, 42);
    ctx.strokeRect(cx - 22, cy - 22, 44, 42);

    ctx.font = '700 32px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = telemetry.gear === -1 ? '#ffcc00' : (telemetry.isRedline ? '#ff1e27' : '#ffffff');
    ctx.fillText(gearText, cx, cy);

    ctx.font = '700 28px Rajdhani, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(Math.round(telemetry.speedKmh)), cx, cy + 44);

    ctx.font = '700 10px "Roboto Condensed", sans-serif';
    ctx.fillStyle = '#ff5500';
    ctx.fillText('KM/H', cx, cy + 62);

    const rpmClamped = Math.max(0, Math.min(maxScaleRpm, smoothNeedleRpm));
    const needleAngle = startAngle + (rpmClamped / maxScaleRpm) * totalSpan;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(needleAngle);
    ctx.beginPath();
    ctx.moveTo(24, -2.2);
    ctx.lineTo(r - 7, -0.7);
    ctx.lineTo(r - 7, 0.7);
    ctx.lineTo(24, 2.2);
    ctx.closePath();
    ctx.fillStyle = '#ff1e27';
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function updatePedalAndTempHUD(telemetry) {
    if (!hudDom.throttleBar) cacheHudDom();
    if (hudDom.throttleBar) hudDom.throttleBar.style.height = Math.round(telemetry.throttle * 100) + '%';
    if (hudDom.brakeBar) hudDom.brakeBar.style.height = Math.round(telemetry.brake * 100) + '%';
    if (hudDom.handbrakeBar) hudDom.handbrakeBar.style.height = Math.round(telemetry.handbrake * 100) + '%';
    if (hudDom.clutchBar) hudDom.clutchBar.style.height = Math.round((telemetry.clutch || 0) * 100) + '%';

    const temp = Math.round(telemetry.tireTemp || 25);
    const pct = Math.max(6, Math.min(100, Math.round(((temp - 20) / 145) * 100)));

    if (hudDom.tireTempVal) {
      hudDom.tireTempVal.textContent = temp + '°C';
      hudDom.tireTempVal.style.color = temp >= 135 ? '#ff3322' : (temp >= 85 ? '#ffcc00' : '#ffffff');
    }
    if (hudDom.tireTempFill) {
      hudDom.tireTempFill.style.width = pct + '%';
      hudDom.tireTempFill.style.background = temp >= 135 ? '#e60000' : (temp >= 85 ? '#ff5500' : (temp >= 55 ? '#00cc44' : '#0088ff'));
    }
    if (hudDom.tireHotBadge) {
      hudDom.tireHotBadge.classList.toggle('hot-on', !!telemetry.tireTempHot);
    }
  }

  // =========================================================
  // STEROWANIE (M = RADIO, N = AUDIO SFX MUTE)
  // =========================================================
  function bindRaceControls() {
    window.addEventListener('keydown', function (e) {
      if (DG.state.mode !== 'race') return;

      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'AltLeft'].indexOf(code) !== -1) {
        e.preventDefault();
      }

      if (!e.repeat && code === 'KeyM') {
        cycleRadioStation();
        return;
      }

      if (!e.repeat && code === 'Escape') {
        if (trialFinishedFreeze) {
          DG.returnToGarage();
          return;
        }
        if (photo.active) togglePhotoMode();
        else setPauseState(!isPaused);
        return;
      }

      if (isPaused || trialFinishedFreeze) return;

      if (!e.repeat && code === 'KeyP') {
        togglePhotoMode();
        return;
      }

      if (photo.active) {
        if (code === 'KeyW' || code === 'ArrowUp') photo.keys.w = true;
        if (code === 'KeyS' || code === 'ArrowDown') photo.keys.s = true;
        if (code === 'KeyA' || code === 'ArrowLeft') photo.keys.a = true;
        if (code === 'KeyD' || code === 'ArrowRight') photo.keys.d = true;
        if (code === 'KeyQ') photo.keys.q = true;
        if (code === 'KeyE' || code === 'Space') photo.keys.e = true;
        if (code === 'ShiftLeft' || code === 'ShiftRight') photo.keys.shift = true;
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') keys.throttle = true;
      if (code === 'KeyS' || code === 'ArrowDown') keys.brake = true;
      if (code === 'KeyA' || code === 'ArrowLeft') keys.steerLeft = true;
      if (code === 'KeyD' || code === 'ArrowRight') keys.steerRight = true;
      if (code === 'Space') keys.handbrake = true;
      if (code === 'KeyC' || code === 'AltLeft') keys.clutch = true;

      if (!e.repeat) {
        if ((code === 'KeyE' || code === 'ShiftLeft') && activePhysics) {
          if (activePhysics.shiftUp() && audioEngine) audioEngine.playGearShift();
        } else if ((code === 'KeyQ' || code === 'ControlLeft') && activePhysics) {
          if (activePhysics.shiftDown() && audioEngine) audioEngine.playGearShift();
        } else if (code === 'KeyV' && activeCameraRig) {
          activeCameraRig.toggleMode();
        } else if (code === 'KeyT') {
          toggleTransmissionLive();
        } else if (code === 'KeyG') {
          toggleGhostMode();
        } else if (code === 'KeyR') {
          resetCarToSpawn();
        } else if (code === 'KeyN' && audioEngine) {
          audioEngine.toggleMute();
          updateAudioBtnLabel();
        }
      }
    });

    window.addEventListener('keyup', function (e) {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') { keys.throttle = false; photo.keys.w = false; }
      if (code === 'KeyS' || code === 'ArrowDown') { keys.brake = false; photo.keys.s = false; }
      if (code === 'KeyA' || code === 'ArrowLeft') { keys.steerLeft = false; photo.keys.a = false; }
      if (code === 'KeyD' || code === 'ArrowRight') { keys.steerRight = false; photo.keys.d = false; }
      if (code === 'Space') { keys.handbrake = false; photo.keys.e = false; }
      if (code === 'KeyC' || code === 'AltLeft') keys.clutch = false;
      if (code === 'KeyQ') photo.keys.q = false;
      if (code === 'KeyE') photo.keys.e = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') photo.keys.shift = false;
    });

    window.addEventListener('mousedown', function (e) {
      if (!photo.active || DG.state.mode !== 'race') return;
      if (e.target && e.target.tagName === 'BUTTON') return;
      photo.dragging = true;
      photo.lastX = e.clientX;
      photo.lastY = e.clientY;
    });
    window.addEventListener('mousemove', function (e) {
      if (!photo.active || !photo.dragging) return;
      const dx = e.clientX - photo.lastX;
      const dy = e.clientY - photo.lastY;
      photo.lastX = e.clientX;
      photo.lastY = e.clientY;
      photo.yaw -= dx * 0.0045;
      photo.pitch = Math.max(-1.42, Math.min(1.42, photo.pitch - dy * 0.0045));
    });
    window.addEventListener('mouseup', function () {
      photo.dragging = false;
    });

    window.addEventListener('blur', clearInput);

    // Przyciski Radia, HUD, Menu Pauzy i Ekranu Wyzwań
    const btnRadio = document.getElementById('btn-radio-next');
    if (btnRadio) btnRadio.addEventListener('click', cycleRadioStation);

    const btnPause = document.getElementById('btn-open-pause');
    if (btnPause) btnPause.addEventListener('click', function () { setPauseState(true); });

    const btnResume = document.getElementById('btn-pause-resume');
    if (btnResume) btnResume.addEventListener('click', function () { setPauseState(false); });

    const btnPauseRepair = document.getElementById('btn-pause-repair');
    if (btnPauseRepair) btnPauseRepair.addEventListener('click', repairCarInPauseMenu);

    const btnPauseReset = document.getElementById('btn-pause-reset');
    if (btnPauseReset) btnPauseReset.addEventListener('click', function () { setPauseState(false); resetCarToSpawn(); });

    const btnPauseGarage = document.getElementById('btn-pause-garage');
    if (btnPauseGarage) btnPauseGarage.addEventListener('click', function () { setPauseState(false); DG.returnToGarage(); });

    const btnTrialRetry = document.getElementById('btn-trial-retry');
    if (btnTrialRetry) btnTrialRetry.addEventListener('click', function () { DG.startRace(); });

    const btnTrialGarage = document.getElementById('btn-trial-garage');
    if (btnTrialGarage) btnTrialGarage.addEventListener('click', function () { DG.returnToGarage(); });

    const btnBack = document.getElementById('btn-back-garage');
    if (btnBack) btnBack.addEventListener('click', function () { DG.returnToGarage(); });

    const btnCam = document.getElementById('btn-toggle-cam');
    if (btnCam) btnCam.addEventListener('click', function () { if (activeCameraRig) activeCameraRig.toggleMode(); });

    const btnTrans = document.getElementById('btn-toggle-trans');
    if (btnTrans) btnTrans.addEventListener('click', function () { toggleTransmissionLive(); });

    const btnGhost = document.getElementById('btn-toggle-ghost');
    if (btnGhost) btnGhost.addEventListener('click', function () { toggleGhostMode(); });

    const btnPhoto = document.getElementById('btn-photo-mode');
    if (btnPhoto) btnPhoto.addEventListener('click', function () { togglePhotoMode(); });

    const btnExitPhoto = document.getElementById('btn-exit-photo');
    if (btnExitPhoto) btnExitPhoto.addEventListener('click', function () { if (photo.active) togglePhotoMode(); });

    const btnAudio = document.getElementById('btn-toggle-audio');
    if (btnAudio) {
      btnAudio.addEventListener('click', function () {
        if (audioEngine) {
          audioEngine.toggleMute();
          updateAudioBtnLabel();
        }
      });
    }
  }

  function resetCarToSpawn() {
    if (!activePhysics || !activeMap) return;

    if (activeGhost) {
      const spec = DG.Garage.getSelectedCarSpec();
      const saved = activeGhost.tryCommitRecording(getSessionTotalWithUnbanked(), spec ? spec.id : 'e36');
      if (saved && activeScoring) {
        activeScoring._showAlert('ZAPISANO DUCHA TANDEM! WCISNIJ [G]', '#00d8ff', 1.8);
      }
      activeGhost.resetRecording();
      activeGhost.restartPlayback();
    }

    if (activeAIBattle) activeAIBattle.reset();

    const sp = activeMap.spawn;
    activePhysics.reset(sp.x, sp.z, sp.yaw);
    activePhysics.syncMesh(activeCarMesh);
    if (activeCarMesh && activeCarMesh.userData && activeCarMesh.userData.baseChassisY) {
      activeCarMesh.userData.chassis.position.y += activeCarMesh.userData.baseChassisY;
    }
    if (activeEffects) activeEffects.resetTracks();
    if (activeCameraRig) activeCameraRig.snapToCar(activePhysics, activeCarMesh);
  }

  function cleanupRaceSession() {
    photo.active = false;
    isPaused = false;
    trialFinishedFreeze = false;

    const pm = document.getElementById('pause-menu');
    if (pm) pm.classList.add('hidden');
    const tr = document.getElementById('trial-result-overlay');
    if (tr) tr.classList.add('hidden');

    if (activeTrial) { activeTrial.dispose(); activeTrial = null; }
    if (activeAIBattle) { activeAIBattle.dispose(); activeAIBattle = null; }
    if (activeTraffic) { activeTraffic.dispose(); activeTraffic = null; }
    if (activeAtmosphere) { activeAtmosphere.dispose(); activeAtmosphere = null; }
    if (activeDamage) { activeDamage.dispose(); activeDamage = null; }
    if (activeGhost) { activeGhost.dispose(); activeGhost = null; }
    if (activeEffects) { activeEffects.dispose(); activeEffects = null; }

    if (activeMap && activeMap.scene) {
      activeMap.scene.traverse(function (obj) {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(function (m) { if (m && m.dispose) m.dispose(); });
          } else if (typeof obj.material.dispose === 'function') {
            obj.material.dispose();
          }
        }
      });
    }
    activeMap = null;
    activeCarMesh = null;
    activePhysics = null;
  }

  DG.startRace = function () {
    try {
      cleanupRaceSession();
      clearInput();

      const carSpec = DG.Garage.getSelectedCarSpec();
      const tuning = Object.assign({}, DG.state.tuning);
      if (DG.state.tuning.livery) {
        tuning.livery = Object.assign({}, DG.state.tuning.livery);
      }
      const mapId = DG.state.selectedMap || 'drift_park';
      const timeOfDay = DG.state.timeOfDay || 'day';
      const weather = DG.state.weather || 'sunny';
      const envTexture = DG.Garage.getEnvTexture();

      const trialSpec = (DG.state.selectedTrialId && typeof DG.findTrialSpec === 'function')
        ? DG.findTrialSpec(mapId, DG.state.selectedTrialId)
        : null;

      activeMap = DG.createMap(mapId, envTexture);

      if (typeof DG.AtmosphereManager === 'function') {
        activeAtmosphere = new DG.AtmosphereManager(activeMap.scene, mapId, timeOfDay, weather);
      }

      activeCarMesh = DG.buildCarModel(carSpec, tuning);
      activeMap.scene.add(activeCarMesh);

      if (typeof DG.setupCarNightLighting === 'function') {
        DG.setupCarNightLighting(activeCarMesh, timeOfDay, tuning);
      }

      activePhysics = new DG.CarPhysics(carSpec, tuning);
      activePhysics.surfaceGripMult = (weather === 'rain') ? 0.74 : 1.0;

      const sp = (activeMap && activeMap.spawn) ? activeMap.spawn : { x: 0, z: 0, yaw: 0 };
      activePhysics.reset(sp.x, sp.z, sp.yaw);
      activePhysics.syncMesh(activeCarMesh);
      if (activeCarMesh.userData && activeCarMesh.userData.baseChassisY) {
        activeCarMesh.userData.chassis.position.y += activeCarMesh.userData.baseChassisY;
      }
      smoothNeedleRpm = activePhysics.rpm;
      syncTransmissionHudLabel();

      if (typeof DG.DamageManager === 'function') {
        activeDamage = new DG.DamageManager(activeMap.scene, activeCarMesh, activePhysics, DG.state.carHealth);
      }

      // 1. Przeciwnik AI (Touge / Tandem Battle)
      const wantAI = DG.state.aiBattle || (trialSpec && trialSpec.forceAI);
      if (wantAI && typeof DG.AIBattleManager === 'function') {
        activeAIBattle = new DG.AIBattleManager(activeMap.scene, mapId, timeOfDay);
      }

      // 2. Ruch uliczny na mapie Miami
      const wantTraffic = (mapId === 'miami') && (DG.state.trafficEnabled || (trialSpec && trialSpec.forceTraffic));
      if (wantTraffic && typeof DG.MiamiTrafficManager === 'function') {
        activeTraffic = new DG.MiamiTrafficManager(activeMap.scene, timeOfDay);
      }

      // 3. Wyzwanie (Drift Trial)
      if (trialSpec && typeof DG.TrialsManager === 'function') {
        activeTrial = new DG.TrialsManager(activeMap.scene, activeMap, trialSpec);
      }

      if (!activeCameraRig) {
        activeCameraRig = new DG.CameraRig(window.innerWidth / window.innerHeight);
      } else {
        activeCameraRig.setAspect(window.innerWidth / window.innerHeight);
      }
      activeCameraRig.snapToCar(activePhysics, activeCarMesh);

      if (!activeScoring) activeScoring = new DG.DriftScoring();
      else activeScoring.reset();

      activeEffects = new DG.EffectsManager(activeMap.scene, activeCarMesh, activeMap);
      if (typeof activeEffects.setSmokeColor === 'function' && tuning.smokeColor) {
        activeEffects.setSmokeColor(tuning.smokeColor);
      }

      if (typeof DG.TandemGhostManager === 'function') {
        activeGhost = new DG.TandemGhostManager(activeMap.scene, mapId);
      }

      audioEngine = typeof DG.getAudioEngine === 'function'
        ? DG.getAudioEngine()
        : (audioEngine || new DG.DriftAudioEngine());
      audioEngine.start(carSpec, tuning);
      updateAudioBtnLabel();

      DG.state.mode = 'race';
      DG.Garage.hide();
    } catch (err) {
      console.error('Błąd uruchomienia sesji wyścigowej:', err);
      DG.returnToGarage();
    }
  };

  DG.returnToGarage = function () {
    clearInput();
    if (audioEngine) audioEngine.stop();

    const finalScore = getSessionTotalWithUnbanked();
    let earnedCash = 0;
    let savedGhost = false;

    if (DG.Economy && finalScore > 0) {
      earnedCash = DG.Economy.convertScoreToCash(finalScore);
    }
    if (activeGhost) {
      const spec = DG.Garage.getSelectedCarSpec();
      savedGhost = activeGhost.tryCommitRecording(finalScore, spec ? spec.id : 'e36');
    }

    cleanupRaceSession();
    DG.Garage.show(earnedCash, finalScore, savedGhost);
  };

  DG.onResize = function (w, h) {
    if (activeCameraRig) activeCameraRig.setAspect(w / h);
  };

  function gameLoop(now) {
    requestAnimationFrame(gameLoop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (DG.state.mode === 'garage') {
      DG.Garage.updateAndRender(dt);
      return;
    }

    if (DG.state.mode === 'race' && activePhysics && activeMap && activeCarMesh && activeCameraRig) {
      if (isPaused || trialFinishedFreeze) {
        // Czas zatrzymany
      } else if (photo.active) {
        updatePhotoCamera(dt);
      } else {
        activePhysics.setInput(keys);
        activePhysics.update(dt, activeMap.colliders);
        activePhysics.syncMesh(activeCarMesh);

        if (activeCarMesh.userData && activeCarMesh.userData.baseChassisY) {
          activeCarMesh.userData.chassis.position.y += activeCarMesh.userData.baseChassisY;
        }

        if (typeof activeMap.update === 'function') activeMap.update(dt);

        const telemetry = activePhysics.getTelemetry();

        if (telemetry.clutchKickEvent && activeScoring) {
          activeScoring._showAlert('CLUTCH KICK!', '#00c4ff', 1.0);
        }

        if (activeAtmosphere) activeAtmosphere.update(dt, telemetry.x, telemetry.z);
        if (activeAIBattle) activeAIBattle.update(dt, activePhysics, telemetry, activeScoring);
        if (activeTraffic) activeTraffic.update(dt, activePhysics, telemetry, activeScoring);
        if (activeDamage) activeDamage.update(dt, telemetry);

        activeCameraRig.update(dt, activePhysics, activeCarMesh);
        if (activeEffects) activeEffects.update(dt, activePhysics, telemetry);
        if (activeScoring) activeScoring.update(dt, telemetry, activeMap.clippingZones);
        if (activeGhost) activeGhost.update(dt, telemetry);
        if (audioEngine) audioEngine.update(dt, telemetry);

        if (activeTrial) {
          const justFinished = activeTrial.update(dt, telemetry, activeScoring, activeAIBattle, activeTraffic);
          if (justFinished) {
            trialFinishedFreeze = true;
            clearInput();
            if (audioEngine) audioEngine.stop();
          }
        }

        drawAnalogTachometer(telemetry, dt);
        updatePedalAndTempHUD(telemetry);
      }

      const renderer = DG.Garage.getRenderer();
      if (renderer) renderer.render(activeMap.scene, activeCameraRig.camera);
    }
  }

  DG.bootGame = function () {
    DG.Garage.init();
    cacheHudDom();
    bindRaceControls();
    if (typeof DG.getRadioEngine === 'function') {
      radioEngine = DG.getRadioEngine();
    }
    lastFrameTime = performance.now();
    requestAnimationFrame(gameLoop);
  };

  window.addEventListener('DOMContentLoaded', function () {
    DG.bootGame();
  });
})(window.DriftGame);