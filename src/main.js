// =========================================================================
// 3A. INPUTS, HUD ELEMENTS & GARAGE/MENU LISTENERS
// =========================================================================
const titleOverlay = document.getElementById('title-overlay');
const platformOverlay = document.getElementById('platform-overlay');
const hubOverlay = document.getElementById('hub-overlay');
const garageOverlay = document.getElementById('garage-overlay');
const showroomOverlay = document.getElementById('showroom-overlay');
const startOverlay = document.getElementById('start-overlay');
const testMenuOverlay = document.getElementById('test-menu-overlay');
const crashOverlay = document.getElementById('crash-overlay');
const settingsOverlay = document.getElementById('settings-overlay');
const changelogOverlay = document.getElementById('changelog-overlay');
const fpsCounterEl = document.getElementById('fps-counter');
const tuningPanel = document.getElementById('tuning-panel');
const gameWrap = document.getElementById('game-wrap');
const btnSlomo = document.getElementById('btn-slomo');
const btnCamHud = document.getElementById('btn-cam-hud');
const slomoBar = document.getElementById('slomo-bar');
const trickBar = document.getElementById('trick-bar');

const CAMERA_MODES = [
  { id: 'side',    btn: '🎥 Side',         toast: '🎥 SIDE CAMERA' },
  { id: 'closeup', btn: '🔍 Close-Up',     toast: '🔍 BIKE CLOSE-UP CAM' },
  { id: 'fork',    btn: '🔧 Fork Cam',     toast: '🔧 DOWNTUBE FORK CAM' },
  { id: 'chase',   btn: '🚵 Chase',        toast: '🚵 CHASE CAM — High-Air W/S Pitch • Hold A/D Whip!' },
  { id: 'fpv',     btn: '🪖 First Person', toast: '🪖 FIRST PERSON — High-Air W/S Pitch • Hold A/D Whip!' }
];

function setCameraMode(modeId, announce = false) {
  const normId = (modeId === 'behind') ? 'chase' : modeId;
  const found = CAMERA_MODES.find((m) => m.id === normId) || CAMERA_MODES[0];
  tuning.cameraMode = found.id;
  if (btnCamHud) {
    btnCamHud.textContent = found.btn;
    btnCamHud.classList.toggle('cam-active', found.id !== 'side');
  }
  if (announce) {
    const note = (found.id === 'fpv' && tuning.rendererMode !== '2.5d')
      ? '🪖 FIRST PERSON (BEST IN 2.5D!)'
      : found.toast;
    showTrickToast(note, found.id !== 'side' ? 'good' : '');
    if (typeof SoundEngine !== 'undefined' && SoundEngine.playUiClick) SoundEngine.playUiClick('tab');
  }
}

function cycleCameraMode() {
  const idx = CAMERA_MODES.findIndex((m) => m.id === (tuning.cameraMode || 'side'));
  const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
  setCameraMode(next.id, true);
}

if (btnCamHud) {
  btnCamHud.addEventListener('click', () => cycleCameraMode());
}

function setTimeScale(scale, announce = false) {
  const clamped = Math.max(0.05, Math.min(1.0, Number(scale) || 1.0));
  targetTimeScale = clamped;
  if (clamped < 0.99) lastSlomoScale = clamped;
  const isSlow = clamped < 0.99;

  if (btnSlomo) {
    btnSlomo.textContent = isSlow ? `⏱ ${clamped}x` : '⏱ Slomo';
    btnSlomo.classList.toggle('slomo-active', isSlow);
  }
  if (slomoBar) slomoBar.classList.toggle('hidden', !isSlow);
  if (gameWrap) gameWrap.classList.toggle('slomo-on', isSlow);

  document.querySelectorAll('.slomo-chip, .slomo-btn').forEach((el) => {
    el.classList.toggle('active', Math.abs(Number(el.dataset.speed) - clamped) < 0.01);
  });

  if (announce) {
    showTrickToast(isSlow ? `SLOMO ${clamped}x` : 'REAL TIME 1x', isSlow ? 'good' : '');
  }
}

function toggleSlomo() {
  if (targetTimeScale < 0.99) setTimeScale(1.0, true);
  else setTimeScale(lastSlomoScale || 0.25, true);
}

function cycleSlomoSpeed() {
  const steps = [1.0, 0.5, 0.25, 0.1];
  let idx = steps.findIndex((s) => Math.abs(s - targetTimeScale) < 0.02);
  if (idx === -1) idx = 0;
  setTimeScale(steps[(idx + 1) % steps.length], true);
}

function menusHidden() {
  return (!titleOverlay || titleOverlay.classList.contains('hidden')) &&
    (!platformOverlay || platformOverlay.classList.contains('hidden')) &&
    (!hubOverlay || hubOverlay.classList.contains('hidden')) &&
    (!garageOverlay || garageOverlay.classList.contains('hidden')) &&
    (!showroomOverlay || showroomOverlay.classList.contains('hidden')) &&
    (!settingsOverlay || settingsOverlay.classList.contains('hidden')) &&
    (!changelogOverlay || changelogOverlay.classList.contains('hidden')) &&
    startOverlay.classList.contains('hidden') &&
    testMenuOverlay.classList.contains('hidden');
}

function hideAllOverlays() {
  if (titleOverlay) titleOverlay.classList.add('hidden');
  if (platformOverlay) platformOverlay.classList.add('hidden');
  if (hubOverlay) hubOverlay.classList.add('hidden');
  if (garageOverlay) garageOverlay.classList.add('hidden');
  if (showroomOverlay) showroomOverlay.classList.add('hidden');
  if (settingsOverlay) settingsOverlay.classList.add('hidden');
  if (changelogOverlay) changelogOverlay.classList.add('hidden');
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.closeShowroom) {
    Bike3DPreview.closeShowroom();
  }
  startOverlay.classList.add('hidden');
  testMenuOverlay.classList.add('hidden');
  crashOverlay.classList.add('hidden');
}

let garageActiveTab = 'components';
let garageActiveSub = 'suspension';
let previewBikeOpen = false;

const GARAGE_CATEGORIES = {
  components: {
    subs: [
      { id: 'suspension', label: '⚡ Suspension' },
      { id: 'drivetrain', label: '⛓ Drivetrain' },
      { id: 'brakes',     label: '🛑 Brakes' },
      { id: 'dropper',    label: '↕ Dropper & Saddle' }
    ]
  },
  paint: {
    subs: [
      { id: 'presets',    label: '🎨 Paint Presets' },
      { id: 'frame',      label: '🖌 Frame & Finish' },
      { id: 'compcolors', label: '⚙ Component Colors' }
    ]
  },
  wheels: {
    subs: [
      { id: 'rims',  label: '⭕ Size & Rims' },
      { id: 'tires', label: '🛞 Tires & Sidewall' }
    ]
  },
  cockpit: {
    subs: [
      { id: 'bars',   label: '↔ Bars & Stem' },
      { id: 'grips',  label: '✊ Grips & Pedals' }
    ]
  },
  builder: {
    subs: [
      { id: 'frame',  label: '1. Frame' },
      { id: 'susp',   label: '2. Suspension' },
      { id: 'wheels', label: '3. Wheels' },
      { id: 'comps',  label: '4. Components' },
      { id: 'paint',  label: '5. Paint' }
    ]
  }
};

function syncAudioButtons() {
  const txt = SoundEngine.enabled ? '🔊 SFX' : '🔇 Muted';
  const coverTxt = SoundEngine.enabled ? '🔊 Audio' : '🔇 Muted';
  const bs = document.getElementById('btn-sound');
  if (bs) bs.textContent = txt;
  document.querySelectorAll('.cover-audio-btn').forEach((btn) => {
    btn.textContent = coverTxt;
  });
}

function updateGarageReadout() {
  renderGarage();
}

function renderGarage() {
  const modelKey = tuning.bikeModel;
  const spec = BIKE_SPECS[modelKey] || BIKE_SPECS.v10;

  const list = document.getElementById('garage-bike-list');
  if (list) {
    list.innerHTML = '';
    getSortedBikeKeys(false).forEach((k) => {
      const s = BIKE_SPECS[k];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bike-btn${modelKey === k ? ' active' : ''}`;
      btn.dataset.bike = k;
      btn.textContent = s.shortName;
      btn.addEventListener('click', () => {
        selectBike(k);
        if (typeof garageSelectedForkId !== 'undefined') garageSelectedForkId = null;
        if (typeof garageSelectedShockId !== 'undefined') garageSelectedShockId = null;
        renderGarage();
      });
      list.appendChild(btn);
    });
  }

  const legacyList = document.getElementById('garage-legacy-bike-list');
  const legacyBar = document.getElementById('garage-legacy-bar');
  if (legacyList) {
    const legacyKeys = (typeof getLegacyBikeKeys === 'function') ? getLegacyBikeKeys() : [];
    legacyList.innerHTML = '';
    if (legacyBar) legacyBar.classList.toggle('hidden', legacyKeys.length === 0);
    legacyKeys.forEach((k) => {
      const s = BIKE_SPECS[k];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bike-btn${modelKey === k ? ' active' : ''}`;
      btn.dataset.bike = k;
      btn.textContent = s.shortName;
      btn.addEventListener('click', () => {
        selectBike(k);
        if (typeof garageSelectedForkId !== 'undefined') garageSelectedForkId = null;
        if (typeof garageSelectedShockId !== 'undefined') garageSelectedShockId = null;
        renderGarage();
      });
      legacyList.appendChild(btn);
    });
  }

  const customList = document.getElementById('garage-custom-bike-list');
  const customBar = document.getElementById('garage-custom-bar');
  if (customList) {
    const customKeys = (typeof getCustomBikeKeys === 'function') ? getCustomBikeKeys() : [];
    customList.innerHTML = '';
    if (customBar) customBar.classList.toggle('hidden', customKeys.length === 0);
    customKeys.forEach((k) => {
      const s = BIKE_SPECS[k];
      const wrap = document.createElement('div');
      wrap.className = 'custom-bike-chip-wrap';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bike-btn${modelKey === k ? ' active' : ''}`;
      btn.dataset.bike = k;
      btn.textContent = s.shortName;
      btn.addEventListener('click', () => {
        selectBike(k);
        if (typeof garageSelectedForkId !== 'undefined') garageSelectedForkId = null;
        if (typeof garageSelectedShockId !== 'undefined') garageSelectedShockId = null;
        renderGarage();
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'custom-del-btn';
      del.title = `Delete ${s.name}`;
      del.textContent = '×';
      del.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (typeof deleteCustomBike === 'function') deleteCustomBike(k);
        renderGarage();
      });
      wrap.appendChild(btn);
      wrap.appendChild(del);
      customList.appendChild(wrap);
    });
  }

  const previewKey = (garageActiveTab === 'builder' && typeof syncBuilderPreviewSpec === 'function')
    ? syncBuilderPreviewSpec()
    : modelKey;
  const pSpec = BIKE_SPECS[previewKey] || spec;

  const cap = document.getElementById('garage-current-bike');
  const titleTxt = pSpec.name.toLowerCase().startsWith(pSpec.brand.toLowerCase()) ? pSpec.name : `${pSpec.brand} ${pSpec.name}`;
  const liveFork = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(previewKey) : null;
  const liveShock = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(previewKey) : null;
  const rearPart = pSpec.suspension === 'Hardtail'
    ? 'Hardtail'
    : (liveShock && liveShock.travelMm ? `${liveShock.travelMm}mm` : ((pSpec.travelText || '').split('/')[1] || '').trim());
  const liveTravelTxt = liveFork
    ? `${liveFork.travelMm}mm${rearPart ? ` / ${rearPart}` : ''}`
    : (pSpec.travelText || pSpec.sub);
  if (cap) cap.textContent = `${garageActiveTab === 'builder' ? '🛠 DRAFT: ' : ''}${titleTxt} • ${liveTravelTxt}`;

  const gCanvas = document.getElementById('garage-bike-canvas');
  if (gCanvas && typeof renderBikePreview === 'function') {
    renderBikePreview(gCanvas, previewKey);
  }

  const resetBtn = document.getElementById('btn-garage-reset-default');
  if (resetBtn) {
    const isCustomized = (typeof hasCustomComponents === 'function') && hasCustomComponents(modelKey);
    resetBtn.textContent = isCustomized ? '↺ Reset to Default' : '✓ Stock Default';
    resetBtn.style.opacity = isCustomized ? '1' : '0.72';
  }

  document.querySelectorAll('.garage-tab-btn[data-garage-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.garageTab === garageActiveTab);
  });

  const cat = GARAGE_CATEGORIES[garageActiveTab] || GARAGE_CATEGORIES.components;
  if (!cat.subs.some((x) => x.id === garageActiveSub)) {
    garageActiveSub = cat.subs[0].id;
  }

  const subWrap = document.getElementById('garage-sub-btns');
  if (subWrap) {
    subWrap.innerHTML = '';
    cat.subs.forEach((sub) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `garage-sub-btn${sub.id === garageActiveSub ? ' active' : ''}`;
      btn.textContent = sub.label;
      btn.addEventListener('click', () => {
        garageActiveSub = sub.id;
        renderGarage();
      });
      subWrap.appendChild(btn);
    });
  }

  const detail = document.getElementById('garage-sub-detail');
  if (detail) {
    if (garageActiveTab === 'components' && garageActiveSub === 'suspension' && typeof renderGarageSuspensionPanel === 'function') {
      renderGarageSuspensionPanel(detail);
    } else if (garageActiveTab === 'components' && typeof renderGaragePartCatalogPanel === 'function') {
      renderGaragePartCatalogPanel(detail, modelKey, garageActiveSub);
    } else if (garageActiveTab === 'paint' && typeof renderGaragePaintPanel === 'function') {
      renderGaragePaintPanel(detail, modelKey, garageActiveSub);
    } else if (garageActiveTab === 'wheels' && typeof renderGarageWheelsPanel === 'function') {
      renderGarageWheelsPanel(detail, modelKey, garageActiveSub);
    } else if (garageActiveTab === 'cockpit' && typeof renderGarageCockpitPanel === 'function') {
      renderGarageCockpitPanel(detail, modelKey, garageActiveSub);
    } else if (garageActiveTab === 'builder' && typeof renderGarageBuilderPanel === 'function') {
      renderGarageBuilderPanel(detail, garageActiveSub);
    }
  }
}

function showBikePreview(modelKey) {
  const s = BIKE_SPECS[modelKey];
  const card = document.getElementById('bike-preview-card');
  const modal = document.querySelector('#start-overlay .menu-modal');
  if (!s || !card) return;
  previewBikeOpen = true;
  card.classList.remove('hidden');
  if (modal) modal.classList.add('preview-open');

  document.getElementById('preview-bike-brand').textContent = s.brand;
  document.getElementById('preview-bike-name').textContent = s.name;
  document.getElementById('preview-bike-tags').innerHTML =
    `<span class="preview-tag">${s.type}</span>` +
    `<span class="preview-tag">${s.suspension}</span>` +
    `<span class="preview-tag">${s.crown}</span>`;
  document.getElementById('preview-bike-desc').textContent = s.description || s.sub;

  const specsEl = document.getElementById('preview-bike-specs');
  if (specsEl) {
    specsEl.innerHTML =
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Travel</div><div class="preview-spec-val">${s.travelText || '—'}</div></div>` +
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Wheels</div><div class="preview-spec-val">${s.wheelSize || '—'}</div></div>` +
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Drivetrain</div><div class="preview-spec-val">${s.gearsText || '—'}</div></div>`;
  }

  const statsEl = document.getElementById('preview-bike-stats');
  if (statsEl && s.stats) {
    const rows = [
      ['Suspension', s.stats.suspension],
      ['Agility', s.stats.agility],
      ['Pop', s.stats.pop],
      ['Speed', s.stats.speed],
      ['Durability', s.stats.durability]
    ];
    statsEl.innerHTML = rows.map(([lbl, val]) =>
      `<div class="stat-bar-row">` +
      `<span>${lbl}</span>` +
      `<div class="stat-bar-track"><div class="stat-bar-fill" style="width:${val}%"></div></div>` +
      `<span class="stat-bar-num">${val}</span>` +
      `</div>`
    ).join('');
  }

  const pCanvas = document.getElementById('bike-preview-canvas');
  if (pCanvas && typeof renderBikePreview === 'function') {
    renderBikePreview(pCanvas, modelKey);
  }
}

function hideBikePreview() {
  previewBikeOpen = false;
  const card = document.getElementById('bike-preview-card');
  const modal = document.querySelector('#start-overlay .menu-modal');
  if (card) card.classList.add('hidden');
  if (modal) modal.classList.remove('preview-open');
}

function handleKey(code, pressed) {
  if (code === 'KeyW') keys.keyW = pressed;
  else if (code === 'KeyS') keys.keyS = pressed;
  else if (code === 'KeyA') keys.keyA = pressed;
  else if (code === 'KeyD') keys.keyD = pressed;
  else if (code === 'KeyQ') keys.keyQ = pressed;
  else if (code === 'KeyE') keys.keyE = pressed;

  if (code === 'KeyW' || code === 'ArrowUp') keys.up = pressed;
  else if (code === 'KeyS' || code === 'ArrowDown') keys.down = pressed;
  else if (code === 'KeyA' || code === 'KeyQ' || code === 'ArrowLeft') keys.left = pressed;
  else if (code === 'KeyD' || code === 'KeyE' || code === 'ArrowRight') keys.right = pressed;
  else if (code === 'Space') keys.hop = pressed;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.manual = pressed;
  else if (pressed && code === 'KeyF' && menusHidden()) toggleSlomo();
  else if (pressed && code === 'KeyC' && menusHidden()) cycleCameraMode();
  else if (pressed && code === 'KeyX' && (menusHidden() || (showroomOverlay && !showroomOverlay.classList.contains('hidden')))) toggleLinkageOverlay();
  else if (pressed && code === 'Digit1' && menusHidden()) setTimeScale(1.0, true);
  else if (pressed && code === 'Digit2' && menusHidden()) setTimeScale(0.5, true);
  else if (pressed && code === 'Digit3' && menusHidden()) setTimeScale(0.25, true);
  else if (pressed && code === 'Digit4' && menusHidden()) setTimeScale(0.1, true);
  else if (pressed && code === 'KeyJ' && menusHidden() && bike) triggerAirTrick(bike, 'barspin');
  else if (pressed && code === 'KeyK' && menusHidden() && bike) triggerAirTrick(bike, 'superman');
  else if (pressed && code === 'KeyL' && menusHidden() && bike) triggerAirTrick(bike, 'nohander');
  else if (pressed && code === 'KeyU' && menusHidden() && bike) triggerAirTrick(bike, 'tailwhip');
  else if (pressed && code === 'KeyI' && menusHidden() && bike) triggerAirTrick(bike, 'cancan');
  else if (pressed && code === 'KeyO' && menusHidden() && bike) triggerAirTrick(bike, 'seatgrab');
  else if (pressed && code === 'KeyH' && menusHidden() && bike) triggerAirTrick(bike, 'whip');
  else if (pressed && code === 'KeyR' && menusHidden()) {
    resetGame(120);
  }
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  // ESC key opens the menu while riding, or steps cleanly back from Settings/Setup/Showroom/Garage/Menus!
  if (e.code === 'Escape') {
    e.preventDefault();
    if (changelogOverlay && !changelogOverlay.classList.contains('hidden')) {
      closeChangelogModal();
      return;
    }
    if (settingsOverlay && !settingsOverlay.classList.contains('hidden')) {
      closeSettingsModal();
      return;
    }
    if (typeof ManualWorkbench !== 'undefined' && ManualWorkbench.active) {
      ManualWorkbench.close();
      return;
    }
    if (tuningPanel && tuningPanel.classList.contains('open')) {
      tuningPanel.classList.remove('open');
      return;
    }
    if (showroomOverlay && !showroomOverlay.classList.contains('hidden')) {
      if (showroomOverlay.classList.contains('ui-hidden')) {
        setShowroomUiHidden(false);
      } else {
        hideAllOverlays();
        if (hubOverlay) hubOverlay.classList.remove('hidden');
      }
      return;
    }
    if ((garageOverlay && !garageOverlay.classList.contains('hidden')) ||
        (startOverlay && !startOverlay.classList.contains('hidden')) ||
        (testMenuOverlay && !testMenuOverlay.classList.contains('hidden'))) {
      hideAllOverlays();
      if (hubOverlay) hubOverlay.classList.remove('hidden');
      return;
    }
    if (hubOverlay && !hubOverlay.classList.contains('hidden')) {
      hideAllOverlays();
      if (platformOverlay) platformOverlay.classList.remove('hidden');
      return;
    }
    if (platformOverlay && !platformOverlay.classList.contains('hidden')) {
      hideAllOverlays();
      if (titleOverlay) titleOverlay.classList.remove('hidden');
      return;
    }
    if (menusHidden()) {
      openMainMenu();
    }
    return;
  }
  // Quick H shortcut to toggle Hide/Show UI inside the Showroom
  if (e.code === 'KeyH' && showroomOverlay && !showroomOverlay.classList.contains('hidden')) {
    e.preventDefault();
    setShowroomUiHidden(!showroomOverlay.classList.contains('ui-hidden'));
    return;
  }
  handleKey(e.code, true);
});
window.addEventListener('keyup', (e) => handleKey(e.code, false));
function clearAllInputs() {
  keys.up = keys.down = keys.left = keys.right = keys.hop = keys.manual = false;
  keys.touchLeft = keys.touchRight = false;
  keys.keyW = keys.keyS = keys.keyA = keys.keyD = keys.keyQ = keys.keyE = false;
  document.querySelectorAll('.ctrl-btn[data-key]').forEach((btn) => {
    btn.classList.remove('pressed');
    if (btn._activePointers) btn._activePointers.clear();
  });
}

window.addEventListener('blur', clearAllInputs);

// Rock-solid multi-touch controls with Pointer Capture (thumb drift never drops input!)
document.querySelectorAll('.ctrl-btn[data-key]').forEach((btn) => {
  const k = btn.dataset.key;
  const activePointers = new Set();
  btn._activePointers = activePointers;
  const syncKey = (on) => {
    keys[k] = on;
    if (k === 'left') keys.touchLeft = on;
    else if (k === 'right') keys.touchRight = on;
    btn.classList.toggle('pressed', on);
  };
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activePointers.add(e.pointerId);
    try { btn.setPointerCapture(e.pointerId); } catch (_err) {}
    syncKey(true);
  });
  const release = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) syncKey(false);
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
});

function setPlatformMode(mode) {
  const norm = (mode === 'mobile') ? 'mobile' : 'desktop';
  const isMobile = (norm === 'mobile');
  gameSettings.platformMode = norm;
  gameSettings.touchControls = isMobile ? 'show' : 'hide';
  saveGameSettings();
  document.body.classList.toggle('platform-mobile', isMobile);
  document.body.classList.toggle('platform-desktop', !isMobile);
  const ctrlBar = document.querySelector('.controls-bar');
  if (ctrlBar) ctrlBar.classList.toggle('user-hidden', !isMobile);
  clearAllInputs();
  syncTrickBarVisibility();
  if (typeof Scene3DAdapter !== 'undefined' && Scene3DAdapter.applyQuality) {
    Scene3DAdapter.applyQuality(gameSettings.quality || 'high');
  }
  resizeCanvas();
  syncSettingsUI();
}

function detectRecommendedPlatform() {
  const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return (isCoarse || Math.min(window.innerWidth, window.innerHeight) < 760) ? 'mobile' : 'desktop';
}

function syncTrickBarVisibility() {
  if (!trickBar) return;
  const isMobile = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
  const showTricks = isMobile && isRunning && !isCrashed;
  trickBar.classList.toggle('hidden', !showTricks);
  const single = (typeof isSingleCrownBike === 'function')
    ? isSingleCrownBike(tuning.bikeModel)
    : (tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy' || tuning.bikeModel === 'capra' || tuning.bikeModel === 'capra_legacy');
  trickBar.querySelectorAll('.trick-btn[data-single-crown="true"]').forEach((btn) => {
    btn.classList.toggle('hidden', !single);
  });
}

function updateBikeLabels() {
  const model = tuning.bikeModel;
  const spec = BIKE_SPECS[model] || BIKE_SPECS.v10;
  const fSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(model) : null;
  const sSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(model) : null;
  const fShort = fSpec ? fSpec.short.toUpperCase() : spec.frontLabel;
  const rShort = sSpec ? sSpec.label : spec.rearLabel;
  const travelBadge = fSpec ? `${spec.shortName.toUpperCase()} • ${fSpec.travelMm}${sSpec ? `/${spec.rearTravelMm || ''}` : ''}` : spec.badge;
  document.getElementById('telemetry-badge').textContent = fSpec ? `${spec.shortName.toUpperCase()} • ${fSpec.travelMm}mm` : travelBadge;
  document.getElementById('label-front').textContent = fShort;
  document.getElementById('label-rear').textContent = rShort;
  syncTrickBarVisibility();
}

function syncSlidersFromTuning() {
  const sp = Math.round(tuning.springMul * 100);
  const cp = Math.round(tuning.compMul * 100);
  const rb = Math.round(tuning.rebMul * 100);
  document.getElementById('sl-spring').value = sp;
  document.getElementById('sl-comp').value = cp;
  document.getElementById('sl-reb').value = rb;
  document.getElementById('val-spring').textContent = `${sp}%`;
  document.getElementById('val-comp').textContent = `${cp}%`;
  document.getElementById('val-reb').textContent = `${rb}%`;
}

const bikeFilters = { type: 'all', brand: 'all', setup: 'all' };

function updateMenuSummary() {
  const el = document.getElementById('menu-selection-summary');
  if (!el) return;
  const mapLabel = (DIFF_CONFIG[tuning.difficulty] || DIFF_CONFIG.blue).label;
  const spec = BIKE_SPECS[tuning.bikeModel] || BIKE_SPECS.v10;
  el.textContent = `${mapLabel} • ${spec.brand} ${spec.name}`;
}

function setMenuTab(tab) {
  document.querySelectorAll('.menu-tab[data-menu-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.menuTab === tab);
  });
  document.querySelectorAll('.menu-pane[data-menu-pane]').forEach((p) => {
    p.classList.toggle('hidden', p.dataset.menuPane !== tab);
  });
  if (tab === 'bikes') {
    renderMenuBikeList();
    if (previewBikeOpen) showBikePreview(tuning.bikeModel);
  } else {
    const modal = document.querySelector('#start-overlay .menu-modal');
    if (modal) modal.classList.remove('preview-open');
  }
}

function setMapCategory(cat) {
  document.querySelectorAll('.map-subtab[data-map-cat]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mapCat === cat);
  });
  document.querySelectorAll('.diff-group[data-map-grid]').forEach((g) => {
    g.classList.toggle('hidden', g.dataset.mapGrid !== cat);
  });
}

function selectBike(model) {
  if (!BIKE_SPECS[model]) return;
  tuning.bikeModel = model;
  document.querySelectorAll('.bike-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.bike === model);
  });
  updateBikeLabels();
  updateMenuSummary();
  if (isRunning) resetGame(bike ? bike.cx : 120);
  else bike = createBike(120);
}

function renderMenuBikeList() {
  const container = document.getElementById('menu-bike-list');
  if (!container) return;

  const activeCount = (bikeFilters.type !== 'all' ? 1 : 0)
    + (bikeFilters.brand !== 'all' ? 1 : 0)
    + (bikeFilters.setup !== 'all' ? 1 : 0);
  const badge = document.getElementById('bike-filter-badge');
  if (badge) {
    badge.textContent = `${activeCount}`;
    badge.classList.toggle('hidden', activeCount === 0);
  }

  const matchesFilters = (k) => {
    const s = BIKE_SPECS[k];
    if (bikeFilters.type !== 'all' && s.type !== bikeFilters.type) return false;
    if (bikeFilters.brand !== 'all' && s.brand !== bikeFilters.brand) return false;
    if (bikeFilters.setup !== 'all' && s.suspension !== bikeFilters.setup && s.crown !== bikeFilters.setup) return false;
    return true;
  };

  const makeBikeCard = (k) => {
    const s = BIKE_SPECS[k];
    const btn = document.createElement('button');
    btn.className = `bike-btn${tuning.bikeModel === k ? ' active' : ''}`;
    btn.dataset.bike = k;
    btn.innerHTML =
      `<span class="bike-brand-tag">${s.brand}${s.legacy ? ' • LEGACY' : ''}</span>` +
      `<span>${s.name}</span>` +
      `<span class="bike-sub">${s.sub}</span>`;
    btn.addEventListener('click', () => {
      selectBike(k);
      showBikePreview(k);
    });
    return btn;
  };

  const filtered = getSortedBikeKeys(false).filter(matchesFilters);
  container.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'bike-empty-msg';
    empty.textContent = 'No bikes match those filters.';
    container.appendChild(empty);
  } else {
    filtered.forEach((k) => container.appendChild(makeBikeCard(k)));
  }

  const customSection = document.getElementById('menu-custom-section');
  const customContainer = document.getElementById('menu-custom-bike-list');
  if (customContainer) {
    const customList = ((typeof getCustomBikeKeys === 'function') ? getCustomBikeKeys() : []).filter(matchesFilters);
    customContainer.innerHTML = '';
    if (customSection) customSection.classList.toggle('hidden', customList.length === 0);
    customList.forEach((k) => customContainer.appendChild(makeBikeCard(k)));
  }

  const legacySection = document.getElementById('menu-legacy-section');
  const legacyContainer = document.getElementById('menu-legacy-bike-list');
  if (legacyContainer) {
    const legacyFiltered = ((typeof getLegacyBikeKeys === 'function') ? getLegacyBikeKeys() : []).filter(matchesFilters);
    legacyContainer.innerHTML = '';
    if (legacySection) legacySection.classList.toggle('hidden', legacyFiltered.length === 0);
    legacyFiltered.forEach((k) => legacyContainer.appendChild(makeBikeCard(k)));
  }
}

function openMainMenu() {
  isRunning = false;
  isCrashed = false;
  setTimeScale(1.0, false);
  tuningPanel.classList.remove('open');
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
  else startOverlay.classList.remove('hidden');
  updateMenuSummary();
  SoundEngine.silence();
  SoundEngine.setMenuMusicActive(true);
}

function selectDifficulty(diff) {
  if (!DIFF_CONFIG[diff]) return;
  tuning.difficulty = diff;
  document.querySelectorAll('.diff-btn[data-diff]').forEach((b) => {
    b.classList.toggle('active', b.dataset.diff === diff);
  });
  updateMenuSummary();
  if (typeof Scene3DAdapter !== 'undefined' && Scene3DAdapter.invalidateWorld) {
    Scene3DAdapter.invalidateWorld();
  }
  if (isRunning) resetGame(120);
  else bike = createBike(120);
}

const btnTitlePlay = document.getElementById('btn-title-play');
if (btnTitlePlay) btnTitlePlay.addEventListener('click', () => {
  hideAllOverlays();
  const rec = detectRecommendedPlatform();
  const recDesk = document.getElementById('rec-desktop');
  const recMob = document.getElementById('rec-mobile');
  if (recDesk) recDesk.classList.toggle('hidden', rec !== 'desktop');
  if (recMob) recMob.classList.toggle('hidden', rec !== 'mobile');
  if (platformOverlay) platformOverlay.classList.remove('hidden');
  else if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnPlatformBack = document.getElementById('btn-platform-back');
if (btnPlatformBack) btnPlatformBack.addEventListener('click', () => {
  hideAllOverlays();
  if (titleOverlay) titleOverlay.classList.remove('hidden');
});
const btnPlatformDesktop = document.getElementById('btn-platform-desktop');
if (btnPlatformDesktop) btnPlatformDesktop.addEventListener('click', () => {
  setPlatformMode('desktop');
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnPlatformMobile = document.getElementById('btn-platform-mobile');
if (btnPlatformMobile) btnPlatformMobile.addEventListener('click', () => {
  setPlatformMode('mobile');
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnHubBack = document.getElementById('btn-hub-back');
if (btnHubBack) btnHubBack.addEventListener('click', () => {
  hideAllOverlays();
  if (platformOverlay) platformOverlay.classList.remove('hidden');
  else if (titleOverlay) titleOverlay.classList.remove('hidden');
});
const showroomFilters = { type: 'all', brand: 'all', setup: 'all' };
let showroomBikeKey = null;

function setShowroomUiHidden(hidden) {
  if (!showroomOverlay) return;
  showroomOverlay.classList.toggle('ui-hidden', !!hidden);
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomUiHidden) {
    Bike3DPreview.setShowroomUiHidden(!!hidden);
  }
}

function updateShowroomInfo(modelKey) {
  const s = BIKE_SPECS[modelKey] || BIKE_SPECS.v10;
  const liveFork = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(modelKey) : null;
  const rearPart = s.suspension === 'Hardtail'
    ? 'Hardtail'
    : ((s.travelText || '').split('/')[1] || '').trim();
  const liveTravel = liveFork ? `${liveFork.travelMm}mm${rearPart ? ` / ${rearPart}` : ''}` : (s.travelText || s.sub);

  const bEl = document.getElementById('showroom-bike-brand');
  const nEl = document.getElementById('showroom-bike-name');
  const tEl = document.getElementById('showroom-bike-travel');
  const dEl = document.getElementById('showroom-bike-desc');
  const spEl = document.getElementById('showroom-bike-specs');
  if (bEl) bEl.textContent = s.brand;
  if (nEl) nEl.textContent = s.name;
  if (tEl) tEl.textContent = `• ${liveTravel}`;
  if (dEl) dEl.textContent = s.description || s.sub;
  if (spEl) {
    spEl.innerHTML =
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Travel</div><div class="preview-spec-val">${liveTravel}</div></div>` +
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Wheels</div><div class="preview-spec-val">${s.wheelSize || '—'}</div></div>` +
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Drivetrain</div><div class="preview-spec-val">${s.gearsText || '—'}</div></div>` +
      `<div class="preview-spec-box"><div class="preview-spec-lbl">Brakes</div><div class="preview-spec-val">${s.brakesText || '—'}</div></div>`;
  }
}

function renderShowroomBikeList() {
  const container = document.getElementById('showroom-bike-list');
  if (!container) return;
  const curKey = showroomBikeKey || tuning.bikeModel || 'v10';

  const activeCount = (showroomFilters.type !== 'all' ? 1 : 0)
    + (showroomFilters.brand !== 'all' ? 1 : 0)
    + (showroomFilters.setup !== 'all' ? 1 : 0);
  const badge = document.getElementById('showroom-filter-badge');
  if (badge) {
    badge.textContent = `${activeCount}`;
    badge.classList.toggle('hidden', activeCount === 0);
  }

  const matches = (k) => {
    const s = BIKE_SPECS[k];
    if (showroomFilters.type !== 'all' && s.type !== showroomFilters.type) return false;
    if (showroomFilters.brand !== 'all' && s.brand !== showroomFilters.brand) return false;
    if (showroomFilters.setup !== 'all' && s.suspension !== showroomFilters.setup && s.crown !== showroomFilters.setup) return false;
    return true;
  };

  const makeCard = (k) => {
    const s = BIKE_SPECS[k];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bike-btn${curKey === k ? ' active' : ''}`;
    btn.dataset.bike = k;
    btn.innerHTML =
      `<span class="bike-brand-tag">${s.brand}${s.legacy ? ' • LEGACY' : ''}</span>` +
      `<span>${s.name}</span>` +
      `<span class="bike-sub">${s.sub}</span>`;
    btn.addEventListener('click', () => {
      showroomBikeKey = k;
      selectBike(k);
      updateShowroomInfo(k);
      renderShowroomBikeList();
      if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomBike) {
        Bike3DPreview.setShowroomBike(k);
      }
    });
    return btn;
  };

  const filtered = getSortedBikeKeys(false).filter(matches);
  container.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'bike-empty-msg';
    empty.textContent = 'No bikes match those filters.';
    container.appendChild(empty);
  } else {
    filtered.forEach((k) => container.appendChild(makeCard(k)));
  }

  const legacySection = document.getElementById('showroom-legacy-section');
  const legacyContainer = document.getElementById('showroom-legacy-bike-list');
  if (legacyContainer) {
    const legacyFiltered = ((typeof getLegacyBikeKeys === 'function') ? getLegacyBikeKeys() : []).filter(matches);
    legacyContainer.innerHTML = '';
    if (legacySection) legacySection.classList.toggle('hidden', legacyFiltered.length === 0);
    legacyFiltered.forEach((k) => legacyContainer.appendChild(makeCard(k)));
  }
}

function openShowroom() {
  hideAllOverlays();
  if (!showroomOverlay) return;
  showroomBikeKey = tuning.bikeModel || 'v10';
  showroomOverlay.classList.remove('hidden');
  setShowroomUiHidden(false);
  updateShowroomInfo(showroomBikeKey);
  renderShowroomBikeList();
  const canvasEl = document.getElementById('showroom-canvas');
  if (canvasEl && typeof Bike3DPreview !== 'undefined' && Bike3DPreview.openShowroom) {
    Bike3DPreview.openShowroom(canvasEl, showroomBikeKey);
  }
}

function renderDrawerBikeList() {
  const stdList = document.getElementById('drawer-bike-list');
  const legList = document.getElementById('drawer-legacy-bike-list');
  const legTitle = document.getElementById('drawer-legacy-title');
  const makeBtn = (k) => {
    const s = BIKE_SPECS[k];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bike-btn${tuning.bikeModel === k ? ' active' : ''}`;
    btn.dataset.bike = k;
    btn.textContent = s.shortName;
    btn.addEventListener('click', () => selectBike(k));
    return btn;
  };
  if (stdList) {
    stdList.innerHTML = '';
    getSortedBikeKeys(false).forEach((k) => stdList.appendChild(makeBtn(k)));
  }
  if (legList) {
    const legKeys = (typeof getLegacyBikeKeys === 'function') ? getLegacyBikeKeys() : [];
    legList.innerHTML = '';
    if (legTitle) legTitle.classList.toggle('hidden', legKeys.length === 0);
    legKeys.forEach((k) => legList.appendChild(makeBtn(k)));
  }
}

const btnHubGarage = document.getElementById('btn-hub-garage');
if (btnHubGarage) btnHubGarage.addEventListener('click', () => {
  hideAllOverlays();
  updateGarageReadout();
  if (garageOverlay) garageOverlay.classList.remove('hidden');
});
const btnHubShowroom = document.getElementById('btn-hub-showroom');
if (btnHubShowroom) btnHubShowroom.addEventListener('click', openShowroom);
const btnShowroomBack = document.getElementById('btn-showroom-back');
if (btnShowroomBack) btnShowroomBack.addEventListener('click', () => {
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnShowroomHideUi = document.getElementById('btn-showroom-hide-ui');
if (btnShowroomHideUi) btnShowroomHideUi.addEventListener('click', () => setShowroomUiHidden(true));
const btnShowroomShowUi = document.getElementById('btn-showroom-show-ui');
if (btnShowroomShowUi) btnShowroomShowUi.addEventListener('click', () => setShowroomUiHidden(false));
const btnShowroomSpin = document.getElementById('btn-showroom-spin');
if (btnShowroomSpin) btnShowroomSpin.addEventListener('click', () => {
  const on = btnShowroomSpin.classList.toggle('active');
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomAutoSpin) {
    Bike3DPreview.setShowroomAutoSpin(on);
  }
});
const btnShowroomFly = document.getElementById('btn-showroom-fly');
const showroomFlyHint = document.getElementById('showroom-fly-hint');
if (btnShowroomFly) btnShowroomFly.addEventListener('click', () => {
  const on = btnShowroomFly.classList.toggle('active');
  if (showroomFlyHint) showroomFlyHint.classList.toggle('hidden', !on);
  if (on && btnShowroomSpin) btnShowroomSpin.classList.remove('active');
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomFreeFly) {
    Bike3DPreview.setShowroomFreeFly(on);
  }
});
const btnShowroomSusp = document.getElementById('btn-showroom-susp');
const showroomSuspBar = document.getElementById('showroom-susp-bar');
const btnShowroomSuspPlay = document.getElementById('btn-showroom-susp-play');
const slShowroomTravel = document.getElementById('sl-showroom-travel');
const valShowroomTravel = document.getElementById('val-showroom-travel');
const slShowroomSpeed = document.getElementById('sl-showroom-speed');
const valShowroomSpeed = document.getElementById('val-showroom-speed');
if (btnShowroomSusp) btnShowroomSusp.addEventListener('click', () => {
  const on = btnShowroomSusp.classList.toggle('active');
  if (showroomSuspBar) showroomSuspBar.classList.toggle('hidden', !on);
  if (btnShowroomSuspPlay) {
    btnShowroomSuspPlay.textContent = '⏸';
    btnShowroomSuspPlay.classList.add('active');
  }
  const spd = slShowroomSpeed ? Number(slShowroomSpeed.value) / 100 : 0.5;
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomSuspension) {
    Bike3DPreview._showroom.onSuspUpdate = (t01) => {
      const pct = Math.round(t01 * 100);
      if (slShowroomTravel) slShowroomTravel.value = String(pct);
      if (valShowroomTravel) valShowroomTravel.textContent = `${pct}%`;
    };
    Bike3DPreview.setShowroomSuspension(on, spd);
  }
});
if (btnShowroomSuspPlay) btnShowroomSuspPlay.addEventListener('click', () => {
  const playing = btnShowroomSuspPlay.classList.toggle('active');
  btnShowroomSuspPlay.textContent = playing ? '⏸' : '▶';
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomSuspPlaying) {
    Bike3DPreview.setShowroomSuspPlaying(playing);
  }
});
if (slShowroomTravel) slShowroomTravel.addEventListener('input', (e) => {
  const pct = Number(e.target.value);
  if (valShowroomTravel) valShowroomTravel.textContent = `${pct}%`;
  if (btnShowroomSuspPlay) {
    btnShowroomSuspPlay.textContent = '▶';
    btnShowroomSuspPlay.classList.remove('active');
  }
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomSuspTravel) {
    Bike3DPreview.setShowroomSuspTravel(pct / 100);
  }
});
if (slShowroomSpeed) slShowroomSpeed.addEventListener('input', (e) => {
  const spd = Number(e.target.value) / 100;
  if (valShowroomSpeed) valShowroomSpeed.textContent = `${spd.toFixed(2).replace(/0$/, '')}×`;
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomSuspSpeed) {
    Bike3DPreview.setShowroomSuspSpeed(spd);
  }
});
const btnShowroomCranks = document.getElementById('btn-showroom-cranks');
if (btnShowroomCranks) btnShowroomCranks.addEventListener('click', () => {
  const hidden = btnShowroomCranks.classList.toggle('active');
  btnShowroomCranks.textContent = hidden ? '⚙ Show Cranks' : '⚙ Hide Cranks';
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.setShowroomHideCranks) {
    Bike3DPreview.setShowroomHideCranks(hidden);
  }
});

function toggleLinkageOverlay(forceVal = null) {
  tuning.showLinkageOverlay = (forceVal === null) ? !tuning.showLinkageOverlay : !!forceVal;
  const on = tuning.showLinkageOverlay;
  const btnSrXray = document.getElementById('btn-showroom-xray');
  if (btnSrXray) btnSrXray.classList.toggle('active', on);
  const leg = document.getElementById('linkage-xray-legend');
  if (leg) leg.classList.toggle('hidden', !on);
  if (typeof showTrickToast === 'function' && menusHidden()) {
    showTrickToast(on ? '🔗 LINKAGE X-RAY: ON (X)' : '🔗 LINKAGE X-RAY: OFF', on ? 'good' : 'neutral');
  }
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview._showroom && Bike3DPreview._showroom.active) {
    Bike3DPreview._renderShowroomFrame(0);
  }
}
const btnShowroomXray = document.getElementById('btn-showroom-xray');
if (btnShowroomXray) btnShowroomXray.addEventListener('click', () => toggleLinkageOverlay());
const btnShowroomToggleFilter = document.getElementById('btn-showroom-toggle-filter');
const showroomFilterPanel = document.getElementById('showroom-filter-panel');
if (btnShowroomToggleFilter && showroomFilterPanel) {
  btnShowroomToggleFilter.addEventListener('click', () => {
    const isHidden = showroomFilterPanel.classList.toggle('hidden');
    btnShowroomToggleFilter.classList.toggle('open', !isHidden);
  });
}
document.querySelectorAll('.filter-chips[data-sr-filter-group]').forEach((group) => {
  const gName = group.dataset.srFilterGroup;
  group.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      showroomFilters[gName] = chip.dataset.srFilterVal;
      group.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderShowroomBikeList();
    });
  });
});
const btnShowroomClearFilters = document.getElementById('btn-showroom-clear-filters');
if (btnShowroomClearFilters) btnShowroomClearFilters.addEventListener('click', () => {
  showroomFilters.type = showroomFilters.brand = showroomFilters.setup = 'all';
  document.querySelectorAll('.filter-chips[data-sr-filter-group] .filter-chip').forEach((c) => {
    c.classList.toggle('active', c.dataset.srFilterVal === 'all');
  });
  renderShowroomBikeList();
});
const btnHubRide = document.getElementById('btn-hub-ride');
if (btnHubRide) btnHubRide.addEventListener('click', () => {
  hideAllOverlays();
  startOverlay.classList.remove('hidden');
  setMenuTab('maps');
  updateMenuSummary();
});
const btnGarageBack = document.getElementById('btn-garage-back');
if (btnGarageBack) btnGarageBack.addEventListener('click', () => {
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnGarageRide = document.getElementById('btn-garage-ride');
if (btnGarageRide) btnGarageRide.addEventListener('click', () => {
  hideAllOverlays();
  startOverlay.classList.remove('hidden');
  setMenuTab('maps');
  updateMenuSummary();
});
const btnGarageResetDefault = document.getElementById('btn-garage-reset-default');
if (btnGarageResetDefault) btnGarageResetDefault.addEventListener('click', () => {
  if (typeof resetBikeToDefault === 'function') {
    resetBikeToDefault(tuning.bikeModel, true);
  }
});
const btnStartBackHub = document.getElementById('btn-start-back-hub');
if (btnStartBackHub) btnStartBackHub.addEventListener('click', () => {
  hideAllOverlays();
  if (hubOverlay) hubOverlay.classList.remove('hidden');
});
const btnCloseBikePreview = document.getElementById('btn-close-bike-preview');
if (btnCloseBikePreview) btnCloseBikePreview.addEventListener('click', hideBikePreview);
document.querySelectorAll('.garage-tab-btn[data-garage-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    garageActiveTab = btn.dataset.garageTab;
    renderGarage();
  });
});

// Delegated echoey UI button beep + ensure menu music runs on menu screens
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  // Silence all gameplay mobile touch & air trick buttons (no menu beep!)
  if (btn.classList.contains('ctrl-btn') || btn.classList.contains('trick-btn')) return;
  if (btn.classList.contains('cover-audio-btn') || btn.id === 'btn-sound') return;
  const variant = (btn.classList.contains('cover-play-btn') || btn.classList.contains('hub-ride-btn') || btn.classList.contains('primary-btn'))
    ? 'primary'
    : (btn.classList.contains('cover-back-btn') || btn.classList.contains('menu-back-chip') || btn.classList.contains('close-btn') || btn.id === 'btn-garage-back')
    ? 'back'
    : (btn.classList.contains('menu-tab') || btn.classList.contains('filter-chip') || btn.classList.contains('garage-tab-btn') || btn.classList.contains('garage-sub-btn') || btn.classList.contains('bike-btn'))
    ? 'tab'
    : 'default';
  SoundEngine.playUiClick(variant);
  if (!isRunning && !btn.closest('#start-overlay .primary-btn')) {
    SoundEngine.setMenuMusicActive(true);
  }
});

document.querySelectorAll('.cover-audio-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    SoundEngine.init();
    SoundEngine.setEnabled(!SoundEngine.enabled);
    syncAudioButtons();
    if (SoundEngine.enabled) {
      SoundEngine.playUiClick('tab');
      if (!isRunning) SoundEngine.setMenuMusicActive(true);
    }
  });
});

const btnStart = document.getElementById('btn-start');
if (btnStart) btnStart.addEventListener('click', () => {
  SoundEngine.init();
  startGame();
});
const btnStartBikes = document.getElementById('btn-start-bikes');
if (btnStartBikes) btnStartBikes.addEventListener('click', () => {
  SoundEngine.init();
  startGame();
});
const btnStartTest = document.getElementById('btn-start-test');
if (btnStartTest) btnStartTest.addEventListener('click', () => {
  SoundEngine.init();
  if (!isTestMap(tuning.difficulty)) selectDifficulty('test_chatter');
  startGame();
});
const btnOpenTestsMain = document.getElementById('btn-open-tests-main');
if (btnOpenTestsMain) btnOpenTestsMain.addEventListener('click', () => {
  if (!isTestMap(tuning.difficulty)) selectDifficulty('test_chatter');
  startOverlay.classList.add('hidden');
  testMenuOverlay.classList.remove('hidden');
});
const btnBackMain = document.getElementById('btn-back-main');
if (btnBackMain) btnBackMain.addEventListener('click', () => {
  testMenuOverlay.classList.add('hidden');
  startOverlay.classList.remove('hidden');
});

// Reworked menu tab & subtab listeners
document.querySelectorAll('.menu-tab[data-menu-tab]').forEach((btn) => {
  btn.addEventListener('click', () => setMenuTab(btn.dataset.menuTab));
});
const btnNextBikes = document.getElementById('btn-next-bikes');
if (btnNextBikes) btnNextBikes.addEventListener('click', () => setMenuTab('bikes'));
const btnPrevMaps = document.getElementById('btn-prev-maps');
if (btnPrevMaps) btnPrevMaps.addEventListener('click', () => setMenuTab('maps'));

document.querySelectorAll('.map-subtab[data-map-cat]').forEach((btn) => {
  btn.addEventListener('click', () => setMapCategory(btn.dataset.mapCat));
});

// Bike filter toggle, chips & clear
const btnToggleBikeFilter = document.getElementById('btn-toggle-bike-filter');
const bikeFilterPanel = document.getElementById('bike-filter-panel');
if (btnToggleBikeFilter && bikeFilterPanel) {
  btnToggleBikeFilter.addEventListener('click', () => {
    const isHidden = bikeFilterPanel.classList.toggle('hidden');
    btnToggleBikeFilter.classList.toggle('open', !isHidden);
  });
}
document.querySelectorAll('.filter-chips[data-filter-group]').forEach((group) => {
  const gName = group.dataset.filterGroup;
  group.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      bikeFilters[gName] = chip.dataset.filterVal;
      group.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderMenuBikeList();
    });
  });
});
const btnClearFilters = document.getElementById('btn-clear-bike-filters');
if (btnClearFilters) {
  btnClearFilters.addEventListener('click', () => {
    bikeFilters.type = bikeFilters.brand = bikeFilters.setup = 'all';
    document.querySelectorAll('.filter-chips').forEach((group) => {
      group.querySelectorAll('.filter-chip').forEach((c) => {
        c.classList.toggle('active', c.dataset.filterVal === 'all');
      });
    });
    renderMenuBikeList();
  });
}

document.getElementById('btn-open-tests-drawer').addEventListener('click', () => {
  document.querySelector('[data-drawer-pane="trails"]').classList.add('hidden');
  document.querySelector('[data-drawer-pane="tests"]').classList.remove('hidden');
});
document.getElementById('btn-back-trails-drawer').addEventListener('click', () => {
  document.querySelector('[data-drawer-pane="tests"]').classList.add('hidden');
  document.querySelector('[data-drawer-pane="trails"]').classList.remove('hidden');
});

document.getElementById('btn-retry').addEventListener('click', () => resetGame(120));
document.getElementById('btn-restart-hud').addEventListener('click', () => resetGame(120));
document.getElementById('btn-menu-hud').addEventListener('click', openMainMenu);
document.getElementById('btn-menu-crash').addEventListener('click', openMainMenu);

document.getElementById('btn-tuning').addEventListener('click', () => {
  tuningPanel.classList.toggle('open');
});
document.getElementById('btn-close-tuning').addEventListener('click', () => {
  tuningPanel.classList.remove('open');
});

document.getElementById('btn-chatter').addEventListener('click', () => {
  SoundEngine.init();
  SoundEngine.setMenuMusicActive(false);
  hideAllOverlays();
  const warpX = tuning.difficulty === 'dhpark' ? 560
    : isTestMap(tuning.difficulty) ? 380
    : tuning.difficulty === 'aline' ? 420
    : tuning.difficulty === 'black_extreme' ? 420
    : tuning.difficulty === 'green' ? 1300
    : 500;
  resetGame(warpX);
  showTrickToast(isTestMap(tuning.difficulty) ? 'TEST ZONE START!' : 'TRAIL CHATTER!');
});

// Bike selector buttons (dynamically populated so Setup drawer always includes every bike & Legacy bike!)
renderDrawerBikeList();

// Trail & test-zone map buttons (Main Menu, Test Menu & Setup drawer)
document.querySelectorAll('.diff-btn[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => selectDifficulty(btn.dataset.diff));
});

// Time of Day buttons (both Main Menu & Setup drawer)
document.querySelectorAll('.tod-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tod = btn.dataset.tod;
    if (!TIME_PALETTES[tod]) return;
    tuning.timeOfDay = tod;
    document.querySelectorAll('.tod-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tod === tod);
    });
  });
});

// Suspension preset buttons
document.querySelectorAll('.preset-btn[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    tuning.springMul = p.springMul;
    tuning.compMul = p.compMul;
    tuning.rebMul = p.rebMul;
    document.querySelectorAll('.preset-btn[data-preset]').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    syncSlidersFromTuning();
  });
});

// Suspension sliders
document.getElementById('sl-spring').addEventListener('input', (e) => {
  tuning.springMul = Number(e.target.value) / 100;
  document.getElementById('val-spring').textContent = `${e.target.value}%`;
});
document.getElementById('sl-comp').addEventListener('input', (e) => {
  tuning.compMul = Number(e.target.value) / 100;
  document.getElementById('val-comp').textContent = `${e.target.value}%`;
});
document.getElementById('sl-reb').addEventListener('input', (e) => {
  tuning.rebMul = Number(e.target.value) / 100;
  document.getElementById('val-reb').textContent = `${e.target.value}%`;
});

// Speed unit toggle
const unitMphBtn = document.getElementById('unit-mph');
const unitKphBtn = document.getElementById('unit-kph');
unitMphBtn.addEventListener('click', () => {
  tuning.speedUnit = 'mph';
  gameSettings.speedUnit = 'mph';
  saveGameSettings();
  unitMphBtn.classList.add('active');
  unitKphBtn.classList.remove('active');
  syncSettingsUI();
});
unitKphBtn.addEventListener('click', () => {
  tuning.speedUnit = 'kph';
  gameSettings.speedUnit = 'kph';
  saveGameSettings();
  unitKphBtn.classList.add('active');
  unitMphBtn.classList.remove('active');
  syncSettingsUI();
});

// Graphics mode toggle (2.5D Three.js vs classic 2D — synced across Main Menu, Hub, Garage, Settings & Setup Drawer!)
const mode25dBtn = document.getElementById('mode-25d');
const mode2dBtn = document.getElementById('mode-2d');
function setRendererMode(mode) {
  const c25 = document.getElementById('canvas-25d');
  const c2d = document.getElementById('game-canvas');
  if (mode === '2.5d' && typeof Scene3DAdapter !== 'undefined' && Scene3DAdapter.init(c25)) {
    tuning.rendererMode = '2.5d';
    Scene3DAdapter.enabled = true;
    Scene3DAdapter.applyQuality(gameSettings.quality || 'high');
    if (c25) c25.classList.remove('hidden');
    if (c2d) c2d.classList.add('hidden');
  } else {
    tuning.rendererMode = '2d';
    if (typeof Scene3DAdapter !== 'undefined') Scene3DAdapter.enabled = false;
    if (c25) c25.classList.add('hidden');
    if (c2d) c2d.classList.remove('hidden');
  }
  gameSettings.rendererMode = tuning.rendererMode;
  saveGameSettings();
  document.querySelectorAll('.gfx-mode-btn[data-gfx-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.gfxMode === tuning.rendererMode);
  });
  if (mode25dBtn) mode25dBtn.classList.toggle('active', tuning.rendererMode === '2.5d');
  if (mode2dBtn) mode2dBtn.classList.toggle('active', tuning.rendererMode === '2d');
  syncSettingsUI();

  // Refresh any visible Garage, Showroom or Bike Selector preview so it immediately switches 3D <-> 2D!
  if (garageOverlay && !garageOverlay.classList.contains('hidden')) {
    renderGarage();
  }
  if (showroomOverlay && !showroomOverlay.classList.contains('hidden') && typeof Bike3DPreview !== 'undefined' && Bike3DPreview._renderShowroomFrame) {
    Bike3DPreview._renderShowroomFrame(0);
  }
  if (previewBikeOpen && startOverlay && !startOverlay.classList.contains('hidden')) {
    showBikePreview(tuning.bikeModel);
  }
}
document.querySelectorAll('.gfx-mode-btn[data-gfx-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setRendererMode(btn.dataset.gfxMode));
});

// Show rider toggle
document.getElementById('chk-rider').addEventListener('change', (e) => {
  tuning.showRider = e.target.checked;
  gameSettings.showRider = tuning.showRider;
  saveGameSettings();
  syncSettingsUI();
});

// Slomo controls
if (btnSlomo) {
  btnSlomo.addEventListener('click', () => cycleSlomoSpeed());
}
document.querySelectorAll('.slomo-chip, .slomo-btn').forEach((el) => {
  el.addEventListener('click', () => setTimeScale(Number(el.dataset.speed), true));
});
const chkSlomoZoom = document.getElementById('chk-slomo-zoom');
if (chkSlomoZoom) {
  chkSlomoZoom.addEventListener('change', (e) => {
    slomoZoom = e.target.checked;
    gameSettings.slomoZoom = slomoZoom;
    saveGameSettings();
    syncSettingsUI();
  });
}

// =========================================================================
// 8B. SETTINGS MODAL (VSYNC, GRAPHICS QUALITY LOW/MED/HIGH, AUDIO & MISC)
// =========================================================================
  const QUALITY_DESCS = {
  low: 'Low: 0.72× render scale, shadows OFF, post-processing OFF, sunbeams & dust OFF for max FPS.',
  medium: 'Medium: 0.95× crisp scale, 768px shadows, direct fast rendering & balanced particles.',
  high: 'High: 1.25× HiDPI, 1024px soft shadows, post-processing bloom, sunbeams & full particles.'
};

function syncSettingsUI() {
  if (!settingsOverlay) return;
  const setSeg = (name, val) => {
    const grp = settingsOverlay.querySelector(`.seg-group[data-setting="${name}"]`);
    if (!grp) return;
    const strVal = String(val);
    grp.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === strVal);
    });
  };
  setSeg('vsync', gameSettings.vsync ? 'on' : 'off');
  setSeg('vsyncRate', gameSettings.vsyncRate || 'auto');
  setSeg('fpsCap', String(gameSettings.fpsCap ?? 144));
  setSeg('quality', gameSettings.quality || 'high');
  setSeg('rendererMode', tuning.rendererMode || '2.5d');
  setSeg('showFps', gameSettings.showFps ? 'on' : 'off');
  setSeg('audioEnabled', SoundEngine.enabled ? 'on' : 'off');
  setSeg('menuMusic', gameSettings.menuMusic ? 'on' : 'off');
  setSeg('speedUnit', tuning.speedUnit || 'mph');
  setSeg('showRider', tuning.showRider ? 'on' : 'off');
  setSeg('slomoZoom', slomoZoom ? 'on' : 'off');
  setSeg('platformMode', gameSettings.platformMode || 'desktop');
  setSeg('uiScale', gameSettings.uiScale || 'auto');

  const rowVsRate = document.getElementById('row-vsync-rate');
  const rowFpsCap = document.getElementById('row-fps-cap');
  if (rowVsRate) rowVsRate.classList.toggle('hidden', !gameSettings.vsync);
  if (rowFpsCap) rowFpsCap.classList.toggle('hidden', !!gameSettings.vsync);

  const descVs = document.getElementById('desc-vsync');
  if (descVs) {
    descVs.textContent = gameSettings.vsync
      ? 'ON: Locks frame pacing to monitor VBlank refresh to eliminate screen tearing & micro-stutter.'
      : 'OFF: Disables VBlank lock for lower input latency with an optional custom FPS cap.';
  }
  const descQ = document.getElementById('desc-quality');
  if (descQ) descQ.textContent = QUALITY_DESCS[gameSettings.quality] || QUALITY_DESCS.high;

  const slVol = document.getElementById('sl-settings-vol');
  const valVol = document.getElementById('val-settings-vol');
  const volPct = Math.round((gameSettings.masterVolume ?? 0.85) * 100);
  if (slVol) slVol.value = String(volPct);
  if (valVol) valVol.textContent = `${volPct}%`;
}

function applyAllSettings() {
  // 1. Graphics Quality (3D world + Showroom/Garage previews + DPR)
  const q = gameSettings.quality || 'high';
  if (typeof Scene3DAdapter !== 'undefined' && Scene3DAdapter.applyQuality) {
    Scene3DAdapter.applyQuality(q);
  }
  if (typeof Bike3DPreview !== 'undefined' && Bike3DPreview.applyQuality) {
    Bike3DPreview.applyQuality(q);
  }
  resizeCanvas();

  // 2. FPS Counter visibility
  if (fpsCounterEl) fpsCounterEl.classList.toggle('hidden', !gameSettings.showFps);

  // 3. Audio settings
  SoundEngine.setMasterVolume(gameSettings.masterVolume ?? 0.85);
  SoundEngine.setMenuMusicEnabled(gameSettings.menuMusic !== false);
  syncAudioButtons();

  // 4. Gameplay & UI Misc settings
  tuning.speedUnit = gameSettings.speedUnit || 'mph';
  if (unitMphBtn) unitMphBtn.classList.toggle('active', tuning.speedUnit === 'mph');
  if (unitKphBtn) unitKphBtn.classList.toggle('active', tuning.speedUnit === 'kph');

  tuning.showRider = gameSettings.showRider !== false;
  const chkRider = document.getElementById('chk-rider');
  if (chkRider) chkRider.checked = tuning.showRider;

  slomoZoom = gameSettings.slomoZoom !== false;
  if (chkSlomoZoom) chkSlomoZoom.checked = slomoZoom;

  const isMobile = (gameSettings.platformMode === 'mobile');
  document.body.classList.toggle('platform-mobile', isMobile);
  document.body.classList.toggle('platform-desktop', !isMobile);
  const ctrlBar = document.querySelector('.controls-bar');
  if (ctrlBar) ctrlBar.classList.toggle('user-hidden', !isMobile);
  syncTrickBarVisibility();

  // 5. Restart frame loop scheduler mode cleanly if VSync state changed
  if (typeof restartFrameScheduler === 'function') restartFrameScheduler();
  syncSettingsUI();
}

function renderChangelog() {
  const ver = (typeof GAME_VERSION !== 'undefined') ? GAME_VERSION : 'v2.6.0';
  document.querySelectorAll('.game-version-label').forEach((el) => {
    el.textContent = ver;
  });
  const listEl = document.getElementById('changelog-list');
  if (!listEl || typeof GAME_CHANGELOG === 'undefined') return;
  listEl.innerHTML = GAME_CHANGELOG.map((entry, idx) => {
    const isLatest = idx === 0;
    const bullets = (entry.items || []).map((item) => `<li>${item}</li>`).join('');
    return `
      <div class="changelog-entry${isLatest ? ' is-latest' : ''}">
        <div class="changelog-entry-head">
          <span class="changelog-ver-pill">${entry.version}</span>
          ${isLatest ? `<span class="changelog-latest-badge">${entry.tag || 'Latest'}</span>` : ''}
          <span class="changelog-entry-title">${entry.title}</span>
        </div>
        <ul class="changelog-items">${bullets}</ul>
      </div>
    `;
  }).join('');
}

function openChangelogModal() {
  if (!changelogOverlay) return;
  renderChangelog();
  changelogOverlay.classList.remove('hidden');
  SoundEngine.playUiClick('tab');
}

function closeChangelogModal() {
  if (!changelogOverlay) return;
  changelogOverlay.classList.add('hidden');
  SoundEngine.playUiClick('back');
}

document.querySelectorAll('.open-changelog-btn').forEach((btn) => {
  btn.addEventListener('click', openChangelogModal);
});
const btnCloseChangelog = document.getElementById('btn-close-changelog');
const btnDoneChangelog = document.getElementById('btn-changelog-done');
if (btnCloseChangelog) btnCloseChangelog.addEventListener('click', closeChangelogModal);
if (btnDoneChangelog) btnDoneChangelog.addEventListener('click', closeChangelogModal);
if (changelogOverlay) {
  changelogOverlay.addEventListener('click', (e) => {
    if (e.target === changelogOverlay) closeChangelogModal();
  });
}

function openSettingsModal() {
  if (!settingsOverlay) return;
  syncSettingsUI();
  settingsOverlay.classList.remove('hidden');
  SoundEngine.playUiClick('tab');
}

function closeSettingsModal() {
  if (!settingsOverlay) return;
  settingsOverlay.classList.add('hidden');
  SoundEngine.playUiClick('back');
}

document.querySelectorAll('.open-settings-btn').forEach((btn) => {
  btn.addEventListener('click', openSettingsModal);
});
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnDoneSettings = document.getElementById('btn-settings-done');
const btnResetSettings = document.getElementById('btn-settings-reset');
if (btnCloseSettings) btnCloseSettings.addEventListener('click', closeSettingsModal);
if (btnDoneSettings) btnDoneSettings.addEventListener('click', closeSettingsModal);
if (settingsOverlay) {
  settingsOverlay.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) closeSettingsModal();
  });
  // Settings tabs
  settingsOverlay.querySelectorAll('.settings-tab[data-settings-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.settingsTab;
      settingsOverlay.querySelectorAll('.settings-tab').forEach((t) => t.classList.toggle('active', t === tab));
      settingsOverlay.querySelectorAll('.settings-pane').forEach((p) => p.classList.toggle('hidden', p.dataset.settingsPane !== target));
      SoundEngine.playUiClick('tab');
    });
  });
  // Segmented option buttons
  settingsOverlay.querySelectorAll('.seg-group[data-setting]').forEach((grp) => {
    const key = grp.dataset.setting;
    grp.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.val;
        if (key === 'vsync') gameSettings.vsync = (val === 'on');
        else if (key === 'vsyncRate') gameSettings.vsyncRate = val;
        else if (key === 'fpsCap') gameSettings.fpsCap = Number(val);
        else if (key === 'quality') gameSettings.quality = val;
        else if (key === 'rendererMode') {
          setRendererMode(val);
          SoundEngine.playUiClick('tab');
          return;
        } else if (key === 'showFps') gameSettings.showFps = (val === 'on');
        else if (key === 'audioEnabled') {
          SoundEngine.init();
          SoundEngine.setEnabled(val === 'on');
        } else if (key === 'menuMusic') gameSettings.menuMusic = (val === 'on');
        else if (key === 'speedUnit') gameSettings.speedUnit = val;
        else if (key === 'showRider') gameSettings.showRider = (val === 'on');
        else if (key === 'slomoZoom') gameSettings.slomoZoom = (val === 'on');
        else if (key === 'platformMode') {
          setPlatformMode(val);
          SoundEngine.playUiClick('tab');
          return;
        }
        else if (key === 'uiScale') gameSettings.uiScale = val;
        saveGameSettings();
        applyAllSettings();
        SoundEngine.playUiClick('tab');
      });
    });
  });
  const slVol = document.getElementById('sl-settings-vol');
  if (slVol) {
    slVol.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      gameSettings.masterVolume = Math.max(0, Math.min(1, pct / 100));
      const valVol = document.getElementById('val-settings-vol');
      if (valVol) valVol.textContent = `${pct}%`;
      SoundEngine.setMasterVolume(gameSettings.masterVolume);
      saveGameSettings();
    });
  }
}
if (btnResetSettings) {
  btnResetSettings.addEventListener('click', () => {
    Object.assign(gameSettings, DEFAULT_GAME_SETTINGS);
    SoundEngine.setEnabled(true);
    saveGameSettings();
    setRendererMode(gameSettings.rendererMode);
    applyAllSettings();
    showTrickToast('SETTINGS RESET!', 'good');
  });
}

// Trickshot on-screen air trick buttons
document.querySelectorAll('.trick-btn[data-trick]').forEach((btn) => {
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (bike) triggerAirTrick(bike, btn.dataset.trick);
  });
});

const btnSound = document.getElementById('btn-sound');
btnSound.addEventListener('click', () => {
  SoundEngine.init();
  SoundEngine.setEnabled(!SoundEngine.enabled);
  syncAudioButtons();
  if (SoundEngine.enabled) SoundEngine.playUiClick('tab');
});

function showTrickToast(msg, style = '') {
  const el = document.getElementById('trick-toast');
  el.textContent = msg;
  el.classList.remove('toast-perfect', 'toast-good', 'toast-bad');
  if (style) el.classList.add(`toast-${style}`);
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1650);
}

// =========================================================================
// 9. GAME LIFECYCLE, HUD & MAIN LOOP
// =========================================================================
function startGame() {
  hideAllOverlays();
  SoundEngine.setMenuMusicActive(false);
  resetGame(120);
}

function resetGame(startX = 120) {
  clearAllInputs();
  const safeX = (typeof startX === 'number' && Number.isFinite(startX)) ? startX : 120;
  runSeed = Math.floor(Math.random() * 100000);
  startXRef = safeX;
  bike = createBike(safeX);
  simAccum = 0;
  camera.zoom = 1.0;
  camera.lookAhead = 140;
  camera.smoothAirH = 0;
  camera.focusX = bike.cx + camera.lookAhead;
  camera.focusY = bike.cy;
  camera.x = camera.focusX - viewW * 0.30;
  camera.y = camera.focusY - viewH * 0.56;
  particles = [];
  score = 0;
  airTime = 0;
  airFlipAccum = 0;
  lastLandingImpact = 0;
  manualTimer = 0;
  manualToastDone = false;
  isCrashed = false;
  ragdoll = null;
  crashTimer = 0;
  crashReason = 'Over The Bars';
  crashModalShown = false;
  isRunning = true;
  crashOverlay.classList.add('hidden');
  updateBikeLabels();
}

function triggerCrash(reason = 'Over The Bars', forkSnap = false, customToast = null) {
  if (isCrashed) return;
  isCrashed = true;
  crashReason = reason;
  crashTimer = 3.6;
  crashModalShown = false;

  if (bike) {
    if (typeof initCrashBikeTumble === 'function') initCrashBikeTumble(bike, forkSnap);
    ragdoll = createRagdoll(bike, forkSnap);
  }
  SoundEngine.silence();
  if (!customToast) {
    SoundEngine.playCrash(forkSnap);
  }
  showTrickToast(customToast || (forkSnap ? 'FORK SNAPPED!' : 'OVER THE BARS!'), 'bad');
}

function showCrashOverlay() {
  if (crashModalShown || !bike) return;
  crashModalShown = true;
  const dist = Math.max(0, Math.floor((bike.cx - startXRef) / PX_PER_METER));
  const titleEl = crashOverlay.querySelector('h1');
  if (titleEl) titleEl.textContent = crashReason;
  document.getElementById('crash-summary').textContent =
    `You rode ${dist} m on ${DIFF_CONFIG[tuning.difficulty].label} with a score of ${score + dist}.`;
  crashOverlay.classList.remove('hidden');
}

const _hudCache = {};
let _hudEls = null;

function _getHudEls() {
  if (!_hudEls) {
    _hudEls = {
      dist: document.getElementById('stat-dist'),
      speed: document.getElementById('stat-speed'),
      score: document.getElementById('stat-score'),
      gear: document.getElementById('stat-gear'),
      barFront: document.getElementById('bar-front'),
      barRear: document.getElementById('bar-rear'),
      mmFront: document.getElementById('mm-front'),
      mmRear: document.getElementById('mm-rear')
    };
  }
  return _hudEls;
}

function updateHUD(simDt = 0.016) {
  if (!bike) return;
  const el = _getHudEls();
  const dist = Math.max(0, Math.floor((bike.cx - startXRef) / PX_PER_METER));
  const speedPx = Math.hypot(bike.cvx, bike.cvy);
  const speedMps = speedPx / PX_PER_METER;
  const speedKph = speedMps * 3.6;
  const speedDisp = tuning.speedUnit === 'mph'
    ? `${Math.round(speedKph * 0.621371)} mph`
    : `${Math.round(speedKph)} kph`;

  const distTxt = `${dist} m`;
  if (_hudCache.dist !== distTxt) { _hudCache.dist = distTxt; el.dist.textContent = distTxt; }
  if (_hudCache.speed !== speedDisp) { _hudCache.speed = speedDisp; el.speed.textContent = speedDisp; }
  const scoreTxt = `${score + dist}`;
  if (_hudCache.score !== scoreTxt) { _hudCache.score = scoreTxt; el.score.textContent = scoreTxt; }

  if (el.gear && bike.cassette) {
    const gTxt = bike.cassette.length > 1
      ? `G${bike.gearIndex + 1}/${bike.cassette.length}`
      : '1x SS';
    if (_hudCache.gear !== gTxt) { _hudCache.gear = gTxt; el.gear.textContent = gTxt; }
    const gCol = bike.shiftFlash > 0 ? '#facc15' : '#f8fafc';
    if (_hudCache.gearCol !== gCol) { _hudCache.gearCol = gCol; el.gear.style.color = gCol; }
  }

  const fPct = Math.round(bike.front.compressionPct * 100);
  const rPct = Math.round(bike.rear.compressionPct * 100);
  const fMm = Math.round(bike.front.compressionPct * bike.frontTravelMm);
  const rMm = Math.round(bike.rear.compressionPct * bike.rearTravelMm);

  if (bike.front.bottomOutFlash > 0) bike.front.bottomOutFlash = Math.max(0, bike.front.bottomOutFlash - simDt);
  if (bike.rear.bottomOutFlash > 0) bike.rear.bottomOutFlash = Math.max(0, bike.rear.bottomOutFlash - simDt);

  const bfH = `${Math.max(4, fPct)}%`;
  const brH = bike.rearTravelMm > 0 ? `${Math.max(4, rPct)}%` : '4%';
  if (_hudCache.bfH !== bfH) { _hudCache.bfH = bfH; el.barFront.style.height = bfH; }
  if (_hudCache.brH !== brH) { _hudCache.brH = brH; el.barRear.style.height = brH; }

  const mfTxt = bike.front.bottomOutFlash > 0
    ? 'BOTTOM!'
    : (bike.forkCavitated ? `💧${fMm}mm` : `${fMm}mm`);
  const mfCol = bike.front.bottomOutFlash > 0
    ? '#f87171'
    : (bike.forkCavitated ? '#fb923c' : '#f1f5f9');
  if (_hudCache.mfTxt !== mfTxt) { _hudCache.mfTxt = mfTxt; el.mmFront.textContent = mfTxt; }
  if (_hudCache.mfCol !== mfCol) { _hudCache.mfCol = mfCol; el.mmFront.style.color = mfCol; }
  const cavFlag = !!bike.forkCavitated;
  if (_hudCache.cavFlag !== cavFlag) {
    _hudCache.cavFlag = cavFlag;
    const lf = document.getElementById('label-front');
    if (lf) {
      if (cavFlag) {
        lf.textContent = 'RS 35 💧CAV';
        lf.style.color = '#fb923c';
      } else {
        lf.style.color = '';
        updateBikeLabels();
      }
    }
  }

  const mrTxt = bike.rearTravelMm <= 0 ? 'RIGID' : (bike.rear.bottomOutFlash > 0 ? 'BOTTOM!' : `${rMm}mm`);
  const mrCol = (bike.rearTravelMm > 0 && bike.rear.bottomOutFlash > 0) ? '#f87171' : '#f1f5f9';
  if (_hudCache.mrTxt !== mrTxt) { _hudCache.mrTxt = mrTxt; el.mmRear.textContent = mrTxt; }
  if (_hudCache.mrCol !== mrCol) { _hudCache.mrCol = mrCol; el.mmRear.style.color = mrCol; }

  if (trickBar) {
    const airborne = !bike.front.grounded && !bike.rear.grounded;
    const showAir = isRunning && !isCrashed && airborne;
    if (_hudCache.air !== showAir) {
      _hudCache.air = showAir;
      trickBar.classList.toggle('airborne', showAir);
    }
    const visKey = `${isRunning && !isCrashed}:${isSingleCrownBike(tuning.bikeModel)}`;
    if (_hudCache.trickVis !== visKey) {
      _hudCache.trickVis = visKey;
      syncTrickBarVisibility();
    }
  }
}

let lastTime = 0;
let simAccum = 0;
const FIXED_DT = 1 / 120;

// Hardware VSync Frame Pacer + Uncapped/Capped Scheduler + Live FPS Monitor
const _framePacer = {
  rafId: null,
  timerId: null,
  channel: (typeof MessageChannel !== 'undefined') ? new MessageChannel() : null,
  running: false,
  lastRafTs: 0,
  vblankMs: 16.6667,
  vblankCount: 0,
  smoothDtSec: 1 / 60,
  lastRenderTs: 0,
  fpsFrames: 0,
  fpsAccumMs: 0,
  lastFpsTs: 0,
  displayFps: 60,
  displayMs: 16.7
};

function _updateFpsReadout(nowMs, frameDeltaMs) {
  _framePacer.fpsFrames++;
  _framePacer.fpsAccumMs += frameDeltaMs;
  if (!_framePacer.lastFpsTs) _framePacer.lastFpsTs = nowMs;
  const elapsed = nowMs - _framePacer.lastFpsTs;
  if (elapsed >= 350) {
    _framePacer.displayFps = Math.round((_framePacer.fpsFrames * 1000) / Math.max(1, elapsed));
    _framePacer.displayMs = _framePacer.fpsAccumMs / Math.max(1, _framePacer.fpsFrames);
    _framePacer.fpsFrames = 0;
    _framePacer.fpsAccumMs = 0;
    _framePacer.lastFpsTs = nowMs;
    if (fpsCounterEl && gameSettings.showFps) {
      const modeTag = gameSettings.vsync
        ? (gameSettings.vsyncRate === 'auto' ? 'VSync' : `VSync ${gameSettings.vsyncRate}Hz`)
        : (gameSettings.fpsCap > 0 ? `Cap ${gameSettings.fpsCap}` : 'Uncapped');
      fpsCounterEl.textContent = `${_framePacer.displayFps} FPS • ${_framePacer.displayMs.toFixed(1)}ms • ${modeTag} • ${(gameSettings.quality || 'high').toUpperCase()}`;
    }
  }
}

function stepAndRenderFrame(ts, quantizedDtSec = null) {
  const rawDt = quantizedDtSec !== null
    ? quantizedDtSec
    : Math.min(0.033, Math.max(0.001, (ts - lastTime) / 1000 || 0.016));
  const realFrameMs = Math.max(0.5, (ts - (lastTime || (ts - 16.67))));
  lastTime = ts;

  // Smoothly ramp time scale for cinematic Slomo transitions
  timeScale += (targetTimeScale - timeScale) * Math.min(1, rawDt * 12);
  if (Math.abs(targetTimeScale - timeScale) < 0.003) timeScale = targetTimeScale;
  const simDt = rawDt * timeScale;
  simTime += simDt;

  const slomoFocus = slomoZoom ? Math.max(0, Math.min(1, (1.0 - timeScale) / 0.7)) : 0;
  const camDt = rawDt * (0.55 + 0.45 * timeScale);
  const expLerp = (rate) => 1 - Math.exp(-rate * camDt);

  if (isRunning && !isCrashed && bike) {
    // Frame-exact substepped physics eliminates fixed-accumulator sawtooth jitter on mobile & high-Hz screens
    const nChunks = Math.max(1, Math.min(4, Math.ceil(simDt / (1 / 90))));
    const chunkDt = simDt / nChunks;
    for (let ci = 0; ci < nChunks; ci++) {
      stepPhysics(bike, chunkDt);
      updateParticles(chunkDt);
    }
    simAccum = 0;
    SoundEngine.update(bike, simDt, timeScale);

    // Find the lowest ground point under the bike and across the landing zone ahead
    const groundY = Math.max(
      getTerrainHeight(bike.cx),
      getTerrainHeight(bike.cx + 150),
      getTerrainHeight(bike.cx + 300),
      getTerrainHeight(bike.cx + 450)
    );
    const rawAirH = Math.max(0, groundY - (bike.cy + 55));
    const airEase = rawAirH > camera.smoothAirH ? 8.5 : 3.2;
    camera.smoothAirH += (rawAirH - camera.smoothAirH) * expLerp(airEase);

    // Guarantee both the scaled-up rider's helmet AND the ground/landing slope fit inside the viewport
    const topNeeded = bike.cy - 170;
    const botNeeded = Math.max(bike.cy + 145, groundY + 135);
    const verticalSpan = botNeeded - topNeeded;
    const maxZoom = 1.0 + slomoFocus * 0.45;
    const targetZoom = Math.max(0.32, Math.min(maxZoom, (viewH * 0.90) / Math.max(verticalSpan, viewH * (0.75 / maxZoom))));
    const zoomRate = targetZoom < camera.zoom ? 6.0 : 2.1;
    camera.zoom += (targetZoom - camera.zoom) * expLerp(zoomRate);

    // Smoothly filter look-ahead & center vertically between the bike and the ground below
    const targetLookAhead = Math.max(120, Math.min(280, bike.cvx * 0.24)) * (1 - slomoFocus * 0.45);
    camera.lookAhead += (targetLookAhead - camera.lookAhead) * expLerp(2.6);

    const targetFocusX = bike.cx + camera.lookAhead;
    const groundBlend = Math.min(1, camera.smoothAirH / 90) * (1 - slomoFocus * 0.35);
    const midAirY = (topNeeded + botNeeded) * 0.5;
    const targetFocusY = bike.cy * (1 - groundBlend) + midAirY * groundBlend;
    camera.focusX += (targetFocusX - camera.focusX) * expLerp(5.5);
    camera.focusY += (targetFocusY - camera.focusY) * expLerp(6.5);

    const visW = viewW / camera.zoom;
    const visH = viewH / camera.zoom;
    camera.x = camera.focusX - visW * (0.30 + slomoFocus * 0.12);
    camera.y = camera.focusY - visH * (0.50 + slomoFocus * 0.04);
  } else if (isCrashed && bike) {
    // Keep simulating the tumbling ragdoll, sliding bike & detached fork!
    stepRagdoll(simDt);
    stepCrashedBike(bike, simDt);
    updateParticles(simDt);

    if (ragdoll) {
      const torso = ragdoll.nodes[2];
      const targetX = (torso.x + bike.cx) * 0.5;
      const targetY = (torso.y + bike.cy) * 0.5;
      camera.zoom += (0.85 - camera.zoom) * Math.min(1, camDt * 2.2);
      camera.focusX += (targetX - camera.focusX) * Math.min(1, camDt * 5.0);
      camera.focusY += (targetY - camera.focusY) * Math.min(1, camDt * 5.0);
      const visW = viewW / camera.zoom;
      const visH = viewH / camera.zoom;
      camera.x = camera.focusX - visW * 0.44;
      camera.y = camera.focusY - visH * 0.52;
    }

    if (!crashModalShown) {
      crashTimer -= rawDt * Math.max(0.35, timeScale);
      if (crashTimer <= 0) {
        showCrashOverlay();
      }
    }
  } else {
    SoundEngine.silence();
  }

    // Skip rendering the background 3D forest scene when a full-screen opaque menu/Showroom covers the viewport!
  const bgCovered = (titleOverlay && !titleOverlay.classList.contains('hidden')) ||
    (platformOverlay && !platformOverlay.classList.contains('hidden')) ||
    (hubOverlay && !hubOverlay.classList.contains('hidden')) ||
    (garageOverlay && !garageOverlay.classList.contains('hidden')) ||
    (showroomOverlay && !showroomOverlay.classList.contains('hidden'));

  // Render active graphics backend: 2.5D Three.js PBR OR classic 2D + WebGL sky
  if (!bgCovered && tuning.rendererMode === '2.5d' && typeof Scene3DAdapter !== 'undefined' && Scene3DAdapter.active) {
    Scene3DAdapter.syncFrame(bike, camera, simTime, ragdoll);
    Scene3DAdapter.render();
  } else if (!bgCovered) {
    // Support Close-Up / Fork Cam / Behind / FPV zoom framing in classic 2D mode too!
    let rCamX = camera.x, rCamY = camera.y, rCamZoom = camera.zoom;
    if (bike && !isCrashed && tuning.cameraMode && tuning.cameraMode !== 'side') {
      if (tuning.cameraMode === 'closeup') {
        rCamZoom = Math.max(camera.zoom, 1.55);
        rCamX = bike.cx - (viewW / rCamZoom) * 0.48;
        rCamY = bike.cy - (viewH / rCamZoom) * 0.52;
      } else if (tuning.cameraMode === 'fork') {
        const fW = localToWorld(bike, bike.front.mountX + 26, bike.front.mountY + 46);
        rCamZoom = Math.max(camera.zoom, 2.25);
        rCamX = fW.x - (viewW / rCamZoom) * 0.50;
        rCamY = fW.y - (viewH / rCamZoom) * 0.50;
      } else if (tuning.cameraMode === 'behind' || tuning.cameraMode === 'fpv') {
        const fW = localToWorld(bike, bike.front.mountX + 45, bike.front.mountY + 10);
        rCamZoom = Math.max(camera.zoom, 1.85);
        rCamX = fW.x - (viewW / rCamZoom) * 0.25;
        rCamY = fW.y - (viewH / rCamZoom) * 0.50;
      }
    }
    const cam2d = { x: rCamX, y: rCamY, zoom: rCamZoom, focusX: camera.focusX, focusY: camera.focusY };
    drawBackground();
    ctx.save();
    ctx.scale(rCamZoom, rCamZoom);
    ctx.translate(-rCamX, -rCamY);
    drawTerrain();
    drawWoodenFeatures();
    drawDistanceMarkers();
    if (bike) drawBike(bike);
    if (ragdoll) drawRagdoll();
    drawParticles();
    drawTreeCoasterForeground();
    ctx.restore();
    drawForeground();

    if (typeof WebGLRenderer !== 'undefined' && WebGLRenderer.active) {
      const pal = TIME_PALETTES[tuning.timeOfDay] || TIME_PALETTES.afternoon;
      let headlight = null;
      if (pal.isNight && bike) {
        const barW = localToWorld(bike, bike.front.mountX, bike.front.mountY - 6);
        const sx = (barW.x - rCamX) * rCamZoom;
        const sy = (barW.y - rCamY) * rCamZoom;
        const beamAng = bike.ca + 0.14;
        headlight = {
          on: true,
          u: sx / Math.max(1, viewW),
          v: 1.0 - sy / Math.max(1, viewH),
          dx: Math.cos(beamAng),
          dy: -Math.sin(beamAng)
        };
      }
      WebGLRenderer.render(pal, cam2d, headlight, simTime, viewW, viewH);
    }
  }

  updateHUD(simDt);
  _updateFpsReadout(ts, realFrameMs);
}

function _vsyncLoop(ts) {
  if (!_framePacer.running || !gameSettings.vsync) return;
  // Measure hardware monitor VBlank interval smoothly (60/90/120/144/165/240Hz)
  if (_framePacer.lastRafTs > 0) {
    const rafGap = ts - _framePacer.lastRafTs;
    if (rafGap >= 3.5 && rafGap <= 25.0) {
      _framePacer.vblankMs = _framePacer.vblankMs * 0.90 + rafGap * 0.10;
    }
  }
  _framePacer.lastRafTs = ts;

  // Integer VBlank divisor cleanly locks 60Hz / 30Hz on 90/120/144Hz screens with zero 1x/2x beat jitter!
  const nativeHz = 1000 / Math.max(4.0, _framePacer.vblankMs);
  const targetHz = gameSettings.vsyncRate === '30' ? 30 : gameSettings.vsyncRate === '60' ? 60 : 0;
  const divisor = (targetHz > 0 && nativeHz > targetHz * 1.25) ? Math.max(1, Math.round(nativeHz / targetHz)) : 1;
  _framePacer.vblankCount++;

  if (divisor === 1 || (_framePacer.vblankCount % divisor) === 0) {
    const elapsedSec = _framePacer.lastRenderTs > 0
      ? Math.min(0.05, Math.max(0.002, (ts - _framePacer.lastRenderTs) / 1000))
      : (1 / 60);
    // Gentle EMA smooths minor VBlank scheduling jitter (snaps immediately on pauses > 20ms delta)
    _framePacer.smoothDtSec = Math.abs(elapsedSec - _framePacer.smoothDtSec) > 0.020
      ? elapsedSec
      : (_framePacer.smoothDtSec * 0.72 + elapsedSec * 0.28);
    _framePacer.lastRenderTs = ts;
    stepAndRenderFrame(ts, _framePacer.smoothDtSec);
  }
  _framePacer.rafId = requestAnimationFrame(_vsyncLoop);
}

function _unlockedTick() {
  if (!_framePacer.running || gameSettings.vsync) return;
  if (document.hidden) {
    _framePacer.timerId = setTimeout(_unlockedTick, 50);
    return;
  }
  const now = performance.now();
  const cap = Number(gameSettings.fpsCap) || 0;
  const minMs = cap > 0 ? (1000 / cap) : 0;
  if (minMs === 0 || (now - _framePacer.lastRenderTs) >= minMs - 0.6) {
    const elapsedSec = _framePacer.lastRenderTs > 0
      ? Math.min(0.045, Math.max(0.001, (now - _framePacer.lastRenderTs) / 1000))
      : (1 / 60);
    _framePacer.lastRenderTs = now;
    stepAndRenderFrame(now, elapsedSec);
  }
  if (cap === 0 && _framePacer.channel) {
    _framePacer.channel.port2.postMessage(null);
  } else {
    const waitMs = minMs > 0 ? Math.max(0, Math.floor(minMs - (performance.now() - _framePacer.lastRenderTs) - 1)) : 0;
    _framePacer.timerId = setTimeout(_unlockedTick, waitMs);
  }
}

if (_framePacer.channel) {
  _framePacer.channel.port1.onmessage = () => _unlockedTick();
}

function restartFrameScheduler() {
  if (_framePacer.rafId) {
    cancelAnimationFrame(_framePacer.rafId);
    _framePacer.rafId = null;
  }
  if (_framePacer.timerId) {
    clearTimeout(_framePacer.timerId);
    _framePacer.timerId = null;
  }
  if (!_framePacer.running) return;
  _framePacer.lastRenderTs = performance.now();
  _framePacer.lastRafTs = 0;
  _framePacer.vblankCount = 0;
  _framePacer.smoothDtSec = 1 / 60;
  if (gameSettings.vsync) {
    _framePacer.rafId = requestAnimationFrame(_vsyncLoop);
  } else {
    _framePacer.timerId = setTimeout(_unlockedTick, 0);
  }
}

window.onload = function () {
  bike = createBike(120);
  camera.zoom = 1.0;
  camera.lookAhead = 140;
  camera.smoothAirH = 0;
  camera.focusX = bike.cx + camera.lookAhead;
  camera.focusY = bike.cy;
  camera.x = camera.focusX - viewW * 0.30;
  camera.y = camera.focusY - viewH * 0.56;
  updateBikeLabels();
  syncSlidersFromTuning();
  renderMenuBikeList();
  updateMenuSummary();
  renderChangelog();
  setRendererMode(gameSettings.rendererMode || tuning.rendererMode || '2.5d');
  applyAllSettings();
  _framePacer.running = true;
  restartFrameScheduler();
};
