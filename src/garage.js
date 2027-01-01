// =========================================================================
// INTERACTIVE GARAGE SUSPENSION WORKSHOP & FULL 3-PHASE MANUAL WORKBENCH
// - Brand-sorted Fork (30+ forks across ALL travel ranges!) & Shock catalogs
// - Travel range filter chips (All / 100–120 / 130–150 / 160–180 / 200+)
// - Quick Install (instant equip) OR Full Mechanic Manual Install:
//   * Fork (13 steps): Unscrew front axle -> Remove wheel -> Unscrew headset ->
//     Remove bars -> Remove old fork -> 3D Fork Prep (Crown Race + 4-hit bang,
//     Star Nut + 4-hit bang) -> Install new fork -> Torque headset ->
//     Reinstall front wheel -> Torque front axle!
//   * Rear Shock (8 steps): Unscrew UPPER eyelet -> Unscrew LOWER eyelet ->
//     Remove old shock -> 3D Shock Prep (DU bushings + 3-hit bang) ->
//     Mount new shock -> Torque upper eyelet -> Torque lower eyelet!
// =========================================================================

let garageSuspTab = 'fork'; // 'fork' | 'shock'
let garageForkTravelFilter = 'all'; // 'all' | 'xc' | 'trail' | 'enduro' | 'dh'
let garageShockTravelFilter = 'all'; // 'all' | 'xc' | 'trail' | 'enduro' | 'dh' | 'fr'
let garageSelectedForkId = null;
let garageSelectedShockId = null;

function _formatPartTitle(part) {
  if (!part) return '';
  return part.name.toLowerCase().startsWith(part.brand.toLowerCase())
    ? part.name
    : `${part.brand} ${part.name}`;
}

function _forkMatchesTravel(f, filter) {
  const mm = f.travelMm || 0;
  if (filter === 'xc') return mm <= 120;
  if (filter === 'trail') return mm >= 130 && mm <= 150;
  if (filter === 'enduro') return mm >= 160 && mm <= 180;
  if (filter === 'dh') return mm >= 200;
  return true;
}

function _shockMatchesTravel(s, filter) {
  const mm = s.travelMm || 0;
  if (filter === 'xc') return mm <= 120;
  if (filter === 'trail') return mm >= 130 && mm <= 150;
  if (filter === 'enduro') return mm >= 160 && mm <= 180;
  if (filter === 'dh') return mm >= 200 && mm <= 220;
  if (filter === 'fr') return mm >= 240;
  return true;
}

function renderGarageSuspensionPanel(detailEl) {
  const modelKey = tuning.bikeModel;
  const spec = BIKE_SPECS[modelKey] || BIKE_SPECS.v10;
  const activeFork = getBikeForkSpec(modelKey);
  const activeShock = getBikeShockSpec(modelKey);

  if (!garageSelectedForkId || !FORK_CATALOG[garageSelectedForkId]) {
    garageSelectedForkId = activeFork.id;
  }
  if (activeShock && (!garageSelectedShockId || !SHOCK_CATALOG[garageSelectedShockId])) {
    garageSelectedShockId = activeShock.id;
  }

  const isHardtail = spec.suspension === 'Hardtail';
  let html =
    `<div class="susp-inner-tabs">` +
    `<button type="button" class="susp-inner-tab${garageSuspTab === 'fork' ? ' active' : ''}" data-susp-tab="fork">🔱 Fork</button>` +
    `<button type="button" class="susp-inner-tab${garageSuspTab === 'shock' ? ' active' : ''}" data-susp-tab="shock">🌀 Rear Shock</button>` +
    `</div>`;

  if (garageSuspTab === 'fork') {
    const allKeys = getSortedCatalogKeys(FORK_CATALOG);
    const keys = allKeys.filter((id) => _forkMatchesTravel(FORK_CATALOG[id], garageForkTravelFilter));
    if (keys.length && !keys.includes(garageSelectedForkId)) {
      garageSelectedForkId = keys[0];
    }
    const sel = FORK_CATALOG[garageSelectedForkId] || activeFork;
    const isEquipped = sel.id === activeFork.id;

    const filterBtns = [
      ['all', `All (${allKeys.length})`],
      ['xc', '80–120'],
      ['trail', '130–150'],
      ['enduro', '160–180'],
      ['dh', '200+']
    ];
    html += `<div class="fork-travel-filters">`;
    filterBtns.forEach(([val, lbl]) => {
      html += `<button type="button" class="travel-chip${garageForkTravelFilter === val ? ' active' : ''}" data-travel-filter="${val}">${lbl}</button>`;
    });
    html += `</div>`;

    html += `<div class="part-grid">`;
    keys.forEach((id) => {
      const f = FORK_CATALOG[id];
      const eq = id === activeFork.id;
      const picked = id === sel.id;
      html +=
        `<button type="button" class="part-card${picked ? ' selected' : ''}${eq ? ' equipped' : ''}" data-pick-fork="${id}">` +
        `<span class="part-brand">${f.brand}</span>` +
        `<span class="part-name">${f.name}</span>` +
        `<span class="part-meta">${f.travelMm}mm • ${f.crown === 'Dual-Crown' ? 'Dual' : 'Single'}${eq ? ' • ON BIKE' : ''}</span>` +
        `</button>`;
    });
    html += `</div>`;
    html +=
      `<div class="part-install-bar">` +
      `<div class="part-selected-info"><strong>${_formatPartTitle(sel)}</strong> — ${sel.travelMm}mm • ${sel.crown}</div>` +
      `<div class="part-action-btns">` +
      `<button type="button" id="btn-quick-install-fork" class="install-btn quick"${isEquipped ? ' disabled' : ''}>⚡ Quick Install</button>` +
      `<button type="button" id="btn-manual-install-fork" class="install-btn manual">🔧 Manual Install</button>` +
      `</div>` +
      `</div>`;
  } else if (isHardtail) {
    html +=
      `<div class="hardtail-notice">` +
      `<strong>Hardtail Frame — No Rear Shock Mount</strong>` +
      `<div>${spec.brand} ${spec.name} runs a rigid rear triangle. Switch to a Full-Sus bike or open the Fork tab to swap the front fork!</div>` +
      `</div>`;
  } else {
    const allKeys = getSortedCatalogKeys(SHOCK_CATALOG);
    const keys = allKeys.filter((id) => _shockMatchesTravel(SHOCK_CATALOG[id], garageShockTravelFilter));
    if (keys.length && !keys.includes(garageSelectedShockId)) {
      garageSelectedShockId = keys[0];
    }
    const sel = SHOCK_CATALOG[garageSelectedShockId] || activeShock;
    const isEquipped = sel.id === activeShock.id;
    const shockFilters = [
      ['all', `All (${allKeys.length})`],
      ['xc', '100–120'],
      ['trail', '130–150'],
      ['enduro', '160–180'],
      ['dh', '200–210'],
      ['fr', '250+']
    ];
    html += `<div class="fork-travel-filters">`;
    shockFilters.forEach(([val, lbl]) => {
      html += `<button type="button" class="travel-chip${garageShockTravelFilter === val ? ' active' : ''}" data-shock-travel-filter="${val}">${lbl}</button>`;
    });
    html += `</div>`;

    html += `<div class="part-grid">`;
    keys.forEach((id) => {
      const sh = SHOCK_CATALOG[id];
      const eq = id === activeShock.id;
      const picked = id === sel.id;
      html +=
        `<button type="button" class="part-card${picked ? ' selected' : ''}${eq ? ' equipped' : ''}" data-pick-shock="${id}">` +
        `<span class="part-brand">${sh.brand}</span>` +
        `<span class="part-name">${sh.name}</span>` +
        `<span class="part-meta">${sh.travelMm || 200}mm • ${sh.style === 'coil' ? 'Coil' : 'Air'}${eq ? ' • ON BIKE' : ''}</span>` +
        `</button>`;
    });
    html += `</div>`;
    html +=
      `<div class="part-install-bar">` +
      `<div class="part-selected-info"><strong>${_formatPartTitle(sel)}</strong> — ${sel.travelMm || 200}mm • ${sel.style === 'coil' ? 'Coil Damper' : 'Air Damper'}</div>` +
      `<div class="part-action-btns">` +
      `<button type="button" id="btn-quick-install-shock" class="install-btn quick"${isEquipped ? ' disabled' : ''}>⚡ Quick Install</button>` +
      `<button type="button" id="btn-manual-install-shock" class="install-btn manual">🔧 Manual Install</button>` +
      `</div>` +
      `</div>`;
  }

  detailEl.innerHTML = html;

  detailEl.querySelectorAll('[data-susp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      garageSuspTab = btn.dataset.suspTab;
      renderGarage();
    });
  });
  detailEl.querySelectorAll('[data-travel-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      garageForkTravelFilter = btn.dataset.travelFilter;
      renderGarage();
    });
  });
  detailEl.querySelectorAll('[data-shock-travel-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      garageShockTravelFilter = btn.dataset.shockTravelFilter;
      renderGarage();
    });
  });
  detailEl.querySelectorAll('[data-pick-fork]').forEach((btn) => {
    btn.addEventListener('click', () => {
      garageSelectedForkId = btn.dataset.pickFork;
      renderGarage();
    });
  });
  detailEl.querySelectorAll('[data-pick-shock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      garageSelectedShockId = btn.dataset.pickShock;
      renderGarage();
    });
  });

  const qf = document.getElementById('btn-quick-install-fork');
  if (qf) qf.addEventListener('click', () => applyInstalledPart(modelKey, 'fork', garageSelectedForkId));
  const mf = document.getElementById('btn-manual-install-fork');
  if (mf) mf.addEventListener('click', () => ManualWorkbench.open(modelKey, 'fork', garageSelectedForkId));

  const qs = document.getElementById('btn-quick-install-shock');
  if (qs) qs.addEventListener('click', () => applyInstalledPart(modelKey, 'shock', garageSelectedShockId));
  const ms = document.getElementById('btn-manual-install-shock');
  if (ms) ms.addEventListener('click', () => ManualWorkbench.open(modelKey, 'shock', garageSelectedShockId));
}

function applyInstalledPart(modelKey, kind, partId, announce = true) {
  if (!bikeCustomizations[modelKey]) bikeCustomizations[modelKey] = {};
  if (kind === 'fork' && FORK_CATALOG[partId]) {
    bikeCustomizations[modelKey].fork = partId;
  } else if (kind === 'shock' && SHOCK_CATALOG[partId]) {
    bikeCustomizations[modelKey].shock = partId;
  } else {
    return;
  }
  if (typeof saveGarageStorage === 'function') saveGarageStorage();
  updateBikeLabels();
  if (typeof isRunning !== 'undefined' && isRunning && tuning.bikeModel === modelKey) {
    resetGame(bike ? bike.cx : 120);
  } else if (tuning.bikeModel === modelKey && typeof createBike === 'function') {
    bike = createBike(120);
  }
  if (typeof renderGarage === 'function') renderGarage();
  if (announce && typeof SoundEngine !== 'undefined') {
    SoundEngine.playUiClick('primary');
    if (typeof showTrickToast === 'function') {
      const pName = kind === 'fork' ? FORK_CATALOG[partId].name : SHOCK_CATALOG[partId].name;
      showTrickToast(`INSTALLED ${pName.toUpperCase()}!`, 'perfect');
    }
  }
}

function hasCustomComponents(modelKey) {
  const spec = BIKE_SPECS[modelKey];
  const custom = bikeCustomizations[modelKey];
  if (!spec || !custom) return false;
  const diffFork = !!(custom.fork && custom.fork !== spec.defaultFork);
  const diffShock = !!(spec.suspension !== 'Hardtail' && custom.shock && custom.shock !== spec.defaultShock);
  const hasOther = !!(custom.paint || custom.wheelSize || custom.rim || custom.tire || custom.drivetrain || custom.brakes || custom.dropper);
  return diffFork || diffShock || hasOther;
}

function resetBikeToDefault(modelKey, announce = true) {
  if (!BIKE_SPECS[modelKey]) return;
  const hadCustom = hasCustomComponents(modelKey);
  delete bikeCustomizations[modelKey];
  garageSelectedForkId = null;
  garageSelectedShockId = null;
  if (typeof saveGarageStorage === 'function') saveGarageStorage();
  if (typeof saveGarageStorage === 'function') saveGarageStorage();
  updateBikeLabels();
  if (typeof isRunning !== 'undefined' && isRunning && tuning.bikeModel === modelKey) {
    resetGame(bike ? bike.cx : 120);
  } else if (tuning.bikeModel === modelKey && typeof createBike === 'function') {
    bike = createBike(120);
  }
  if (typeof renderGarage === 'function') renderGarage();
  if (announce) {
    if (typeof SoundEngine !== 'undefined') SoundEngine.playUiClick('primary');
    if (typeof showTrickToast === 'function') {
      showTrickToast(hadCustom ? 'RESET TO DEFAULT COMPONENTS!' : 'ALREADY AT FACTORY DEFAULT', hadCustom ? 'perfect' : 'good');
    }
  }
}

// =========================================================================
// MANUAL INSTALL 3-PHASE WORKBENCH (BIKE REMOVE → 3D PREP → BIKE INSTALL)
// =========================================================================
const ManualWorkbench = {
  active: false,
  modelKey: null,
  kind: 'fork',
  partId: null,
  oldPartId: null,
  stepIdx: 0,
  stepProg: 0,
  yaw: 0.0,
  pitch: 0.06,
  rotateMode: false,
  draggingPart: false,
  draggingView: false,
  ramActive: false,
  ramLastY: 0,
  ramToolY: -68,
  ramHits: 0,
  ramTargetHits: 4,
  ramCocked: true,
  screwActive: false,
  screwLastAng: 0,
  boltAngle: 0,
  lastClickTick: 0,
  partPos: { x: 111, y: 230 },
  trayCenter: { x: 111, y: 232 },
  sparks: [],
  bangRing: 0,
  shakeAmt: 0,
  completeFlash: 0,
  lastBikeAnchors: null,
  rafId: null,
  canvas: null,
  ctx: null,
  bound: false,
  logW: 760,
  logH: 410,

  FORK_STEPS: [
    { phase: 'bike_remove',  kind: 'unscrew',  part: 'front_axle_rm',  title: 'Step 1/13: Unscrew Front Thru-Axle',  hint: '↺ Rotate mouse COUNTER-CLOCKWISE around the front wheel axle bolt.' },
    { phase: 'bike_remove',  kind: 'drag_out', part: 'front_wheel_rm', title: 'Step 2/13: Remove Front Wheel',       hint: '✋ Grab the glowing front wheel and drag it into the removal tray.' },
    { phase: 'bike_remove',  kind: 'unscrew',  part: 'headset_rm',     title: 'Step 3/13: Unscrew Headset & Stem',   hint: '↺ Rotate mouse COUNTER-CLOCKWISE around the headset bolts to loosen bars.' },
    { phase: 'bike_remove',  kind: 'drag_out', part: 'bars_rm',        title: 'Step 4/13: Remove Bars & Stem',       hint: '✋ Grab the glowing handlebars and drag UP into the removal tray.' },
    { phase: 'bike_remove',  kind: 'drag_out', part: 'old_fork_rm',    title: 'Step 5/13: Remove Old Fork',          hint: '✋ Grab the glowing old fork and drag DOWN out of the head tube into the tray.' },
    { phase: 'prep_3d',      kind: 'drag_in',  part: 'crown_race',     title: 'Step 6/13: Place Crown Race',         hint: '✋ Drag the steel Crown Race from the tray onto the tapered steerer base.' },
    { phase: 'prep_3d',      kind: 'ram',      part: 'crown_race_ram', hits: 4, title: 'Step 7/13: Ram Crown Race (4 Hits)', hint: '↕ Lift mouse UP to cock setter, then SLAM DOWN 4 times — metallic bang each hit!' },
    { phase: 'prep_3d',      kind: 'drag_in',  part: 'star_nut',       title: 'Step 8/13: Place Star Nut',           hint: '✋ Drag the barbed Star Nut from the tray onto the hollow steerer top.' },
    { phase: 'prep_3d',      kind: 'ram',      part: 'star_nut_ram',   hits: 4, title: 'Step 9/13: Ram Star Nut (4 Hits)',   hint: '↕ Lift mouse UP to cock setter, then SLAM DOWN 4 times to drive Star Nut in!' },
    { phase: 'bike_install', kind: 'drag_in',  part: 'new_fork_in',    title: 'Step 10/13: Fit New Fork Into Bike',  hint: '✋ Drag the prepped new fork from the tray up into the glowing head tube.' },
    { phase: 'bike_install', kind: 'screw',    part: 'headset_in',     title: 'Step 11/13: Torque Headset & Stem',   hint: '↻ Rotate mouse CLOCKWISE around the headset bolt until torqued!' },
    { phase: 'bike_install', kind: 'drag_in',  part: 'front_wheel_in', title: 'Step 12/13: Reinstall Front Wheel',   hint: '✋ Drag the front wheel from the tray onto the new fork dropouts.' },
    { phase: 'bike_install', kind: 'screw',    part: 'front_axle_in',  title: 'Step 13/13: Torque Front Thru-Axle',  hint: '↻ Rotate mouse CLOCKWISE around the front thru-axle until torqued!' }
  ],

  SHOCK_STEPS: [
    { phase: 'bike_remove',  kind: 'unscrew',  part: 'upper_eyelet_rm', title: 'Step 1/8: Unscrew Upper Eyelet Bolt', hint: '↺ Rotate mouse COUNTER-CLOCKWISE around the UPPER shock eyelet bolt.' },
    { phase: 'bike_remove',  kind: 'unscrew',  part: 'lower_eyelet_rm', title: 'Step 2/8: Unscrew Lower Eyelet Bolt', hint: '↺ Rotate mouse COUNTER-CLOCKWISE around the LOWER shock eyelet bolt.' },
    { phase: 'bike_remove',  kind: 'drag_out', part: 'old_shock_rm',    title: 'Step 3/8: Remove Old Rear Shock',     hint: '✋ Grab the glowing old shock on the bike and drag into the removal tray.' },
    { phase: 'prep_3d',      kind: 'drag_in',  part: 'bushings',        title: 'Step 4/8: Place DU Bushings',         hint: '✋ Drag the anodized DU bushings from the tray onto the new shock eyelets.' },
    { phase: 'prep_3d',      kind: 'ram',      part: 'bushings_ram',    hits: 3, title: 'Step 5/8: Press Bushings (3 Hits)', hint: '↕ Lift mouse UP to cock press, then SLAM DOWN 3 times — metallic bang each hit!' },
    { phase: 'bike_install', kind: 'drag_in',  part: 'new_shock_in',    title: 'Step 6/8: Mount New Shock On Bike',   hint: '✋ Drag the prepped rear shock into the glowing linkage mounts on the bike.' },
    { phase: 'bike_install', kind: 'screw',    part: 'upper_eyelet_in', title: 'Step 7/8: Torque Upper Eyelet Bolt',  hint: '↻ Rotate mouse CLOCKWISE around the UPPER shock eyelet bolt.' },
    { phase: 'bike_install', kind: 'screw',    part: 'lower_eyelet_in', title: 'Step 8/8: Torque Lower Eyelet Bolt',  hint: '↻ Rotate mouse CLOCKWISE around the LOWER shock eyelet bolt.' }
  ],

  getSteps() {
    return this.kind === 'fork' ? this.FORK_STEPS : this.SHOCK_STEPS;
  },

  getCurrentStep() {
    const steps = this.getSteps();
    return steps[Math.min(this.stepIdx, steps.length - 1)];
  },

  _stepIndexOf(partName) {
    return this.getSteps().findIndex((st) => st.part === partName);
  },

  open(modelKey, kind, partId) {
    this.modelKey = modelKey;
    this.kind = kind;
    this.partId = partId;
    const prevFork = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(modelKey) : null;
    const prevShock = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(modelKey) : null;
    this.oldPartId = kind === 'fork' ? (prevFork ? prevFork.id : 'fox40') : (prevShock ? prevShock.id : 'fox_dhx2');

    this.stepIdx = 0;
    this.stepProg = 0;
    this.yaw = 0.0;
    this.pitch = 0.06;
    this.rotateMode = false;
    this.draggingPart = false;
    this.draggingView = false;
    this.ramActive = false;
    this.ramHits = 0;
    this.ramTargetHits = 4;
    this.ramCocked = true;
    this.ramToolY = -68;
    this.screwActive = false;
    this.boltAngle = 0;
    this.lastClickTick = 0;
    this.partPos = { x: this.trayCenter.x, y: this.trayCenter.y };
    this.sparks = [];
    this.bangRing = 0;
    this.shakeAmt = 0;
    this.completeFlash = 0;
    this.lastBikeAnchors = null;
    this.lastPrepAnchors = null;
    this.yaw = tuning.rendererMode === '2.5d' ? 0.22 : 0.0;
    this.pitch = tuning.rendererMode === '2.5d' ? 0.06 : 0.06;
    this.active = true;

    const ov = document.getElementById('manual-install-overlay');
    if (ov) ov.classList.remove('hidden');

    this.canvas = document.getElementById('workbench-canvas');
    if (this.canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.canvas.width = Math.floor(this.logW * dpr);
      this.canvas.height = Math.floor(this.logH * dpr);
      this.ctx = this.canvas.getContext('2d');
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const part = kind === 'fork' ? FORK_CATALOG[partId] : SHOCK_CATALOG[partId];
    const titleEl = document.getElementById('wb-part-title');
    if (titleEl && part) titleEl.textContent = `${_formatPartTitle(part)} — Manual Install`;

    const rotSlider = document.getElementById('wb-rot-slider');
    if (rotSlider) rotSlider.value = Math.round(((this.yaw * 180 / Math.PI) % 360 + 360) % 360);
    const tiltSlider = document.getElementById('wb-tilt-slider');
    if (tiltSlider) tiltSlider.value = Math.round(this.pitch * 100);
    const rotBtn = document.getElementById('wb-btn-rotate-mode');
    if (rotBtn) rotBtn.classList.remove('active');

    this._bindOnce();
    this._syncUI();
    if (!this.rafId) this._loop();
  },

  close() {
    this.active = false;
    const ov = document.getElementById('manual-install-overlay');
    if (ov) ov.classList.add('hidden');
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  },

  _syncUI() {
    const steps = this.getSteps();
    const cur = this.getCurrentStep();
    const stepEl = document.getElementById('wb-step-label');
    const hintEl = document.getElementById('wb-step-hint');
    const fillEl = document.getElementById('wb-prog-fill');
    const pctEl = document.getElementById('wb-prog-pct');
    const phasePill = document.getElementById('wb-phase-pill');
    const ctrlRow = document.getElementById('wb-controls-row');

    if (stepEl) stepEl.textContent = this.completeFlash > 0 ? '✅ INSTALLATION COMPLETE!' : cur.title;
    if (hintEl) {
      if (this.completeFlash > 0) {
        hintEl.textContent = 'All hardware seated & torqued to spec on your bike!';
      } else if (cur.kind === 'ram') {
        const hitStr = `Hit ${this.ramHits}/${this.ramTargetHits}`;
        hintEl.textContent = this.ramCocked
          ? `${hitStr} — ↓ SLAM mouse DOWN hard for metallic BANG!`
          : `${hitStr} — ↑ Lift mouse UP to cock the ram tool!`;
      } else {
        hintEl.textContent = cur.hint;
      }
    }

    if (phasePill) {
      phasePill.classList.remove('prep', 'install');
      if (this.completeFlash > 0) {
        phasePill.textContent = 'COMPLETE';
        phasePill.classList.add('install');
      } else if (cur.phase === 'bike_remove') {
        phasePill.textContent = tuning.rendererMode === '2.5d' ? '3D BIKE VIEW — REMOVAL' : 'BIKE VIEW — REMOVAL';
      } else if (cur.phase === 'prep_3d') {
        phasePill.textContent = '3D VIEW — PART PREP';
        phasePill.classList.add('prep');
      } else {
        phasePill.textContent = tuning.rendererMode === '2.5d' ? '3D BIKE VIEW — FINAL INSTALL' : 'BIKE VIEW — FINAL INSTALL';
        phasePill.classList.add('install');
      }
    }

    if (ctrlRow) {
      const allowOrbit = (cur.phase === 'prep_3d' || tuning.rendererMode === '2.5d') && this.completeFlash <= 0;
      ctrlRow.classList.toggle('dimmed', !allowOrbit);
    }

    const overallPct = this.completeFlash > 0
      ? 100
      : Math.round(((this.stepIdx + this.stepProg) / steps.length) * 100);
    if (fillEl) fillEl.style.width = `${overallPct}%`;
    if (pctEl) pctEl.textContent = `${overallPct}%`;
  },

  _advanceStep() {
    this.stepProg = 0;
    this.stepIdx++;
    this.draggingPart = false;
    this.ramActive = false;
    this.screwActive = false;
    this.partPos = { x: this.trayCenter.x, y: this.trayCenter.y };
    this.ramHits = 0;
    this.ramCocked = true;
    this.ramToolY = -68;
    this.lastClickTick = 0;
    this.boltAngle = 0;

    const steps = this.getSteps();
    if (this.stepIdx < steps.length) {
      const next = steps[this.stepIdx];
      this.ramTargetHits = next.hits || 4;
      if (next.phase === 'prep_3d' && steps[this.stepIdx - 1].phase !== 'prep_3d') {
        this.yaw = tuning.rendererMode === '2.5d' ? 0.28 : 0.0;
        this.pitch = tuning.rendererMode === '2.5d' ? 0.10 : 0.06;
        const rotSlider = document.getElementById('wb-rot-slider');
        if (rotSlider) rotSlider.value = Math.round(((this.yaw * 180 / Math.PI) % 360 + 360) % 360);
        const tiltSlider = document.getElementById('wb-tilt-slider');
        if (tiltSlider) tiltSlider.value = Math.round(this.pitch * 100);
      } else if (next.phase === 'bike_install' && steps[this.stepIdx - 1].phase === 'prep_3d') {
        this.yaw = tuning.rendererMode === '2.5d' ? 0.22 : 0.0;
        this.pitch = 0.06;
        const rotSlider = document.getElementById('wb-rot-slider');
        if (rotSlider) rotSlider.value = Math.round(((this.yaw * 180 / Math.PI) % 360 + 360) % 360);
        const tiltSlider = document.getElementById('wb-tilt-slider');
        if (tiltSlider) tiltSlider.value = Math.round(this.pitch * 100);
      }
    }

    if (typeof SoundEngine !== 'undefined') SoundEngine.playMetalClank(0.8);
    this._spawnSparks(this.logW * 0.56, this.logH * 0.44, 10);

    if (this.stepIdx >= steps.length) {
      this.completeFlash = 1.4;
      this._syncUI();
      setTimeout(() => {
        if (!this.active) return;
        applyInstalledPart(this.modelKey, this.kind, this.partId, true);
        this.close();
      }, 1150);
    } else {
      this._syncUI();
    }
  },

  _spawnSparks(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 210;
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 70,
        life: 0.24 + Math.random() * 0.28,
        maxLife: 0.52
      });
    }
  },

  // Right-handed projection: at yaw = 0, NEGATIVE Z (-Z) faces TOWARD the camera!
  _project(x, y, z) {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const rx = x * cy - z * sy;
    const rz = x * sy + z * cy;
    const ry = y * cp - rz * sp;
    const pz = y * sp + rz * cp;
    const persp = 540 / Math.max(180, 540 + pz);
    return {
      x: this.logW * 0.56 + rx * persp,
      y: this.logH * 0.56 + ry * persp,
      s: persp,
      z: pz
    };
  },

  _getPrepTargetXY() {
    const cur = this.getCurrentStep();
    if (tuning.rendererMode === '2.5d' && this.lastPrepAnchors) {
      if (this.kind === 'fork') {
        if (cur.part === 'crown_race' || cur.part === 'crown_race_ram') {
          return this.lastPrepAnchors.crownRace || { x: this.logW * 0.56, y: this.logH * 0.42 };
        }
        return this.lastPrepAnchors.starNut || { x: this.logW * 0.56, y: this.logH * 0.24 };
      }
      return this.lastPrepAnchors.upperEyelet || { x: this.logW * 0.56, y: this.logH * 0.32 };
    }
    if (this.kind === 'fork') {
      if (cur.part === 'crown_race' || cur.part === 'crown_race_ram') {
        const crownY = (FORK_CATALOG[this.partId] && FORK_CATALOG[this.partId].crown === 'Dual-Crown') ? -44 : -56;
        return this._project(0, crownY - 6, 0);
      }
      return this._project(0, -112, 0);
    }
    return this._project(0, -78, 0);
  },

  _getBikeTargetXY(cur) {
    const a = this.lastBikeAnchors || {
      headTop: { x: 480, y: 120 },
      headBot: { x: 492, y: 155 },
      barPos: { x: 468, y: 96 },
      forkCrown: { x: 480, y: 120 },
      forkMid: { x: 505, y: 190 },
      frontAxle: { x: 540, y: 270 },
      shockA: { x: 440, y: 170 },
      shockB: { x: 440, y: 260 }
    };
    if (cur.part === 'front_axle_rm' || cur.part === 'front_axle_in' || cur.part === 'front_wheel_rm' || cur.part === 'front_wheel_in') {
      return a.frontAxle;
    }
    if (cur.part === 'headset_rm' || cur.part === 'headset_in') return a.headTop;
    if (cur.part === 'bars_rm') return a.barPos;
    if (cur.part === 'old_fork_rm') return a.forkMid;
    if (cur.part === 'new_fork_in') return a.headBot;
    if (cur.part === 'upper_eyelet_rm' || cur.part === 'upper_eyelet_in') return a.shockA;
    if (cur.part === 'lower_eyelet_rm' || cur.part === 'lower_eyelet_in') return a.shockB;
    if (cur.part === 'old_shock_rm' || cur.part === 'new_shock_in') {
      return { x: (a.shockA.x + a.shockB.x) * 0.5, y: (a.shockA.y + a.shockB.y) * 0.5 };
    }
    return a.headTop;
  },

  _getActiveTargetXY() {
    const cur = this.getCurrentStep();
    if (cur.phase === 'prep_3d') return this._getPrepTargetXY();
    return this._getBikeTargetXY(cur);
  },

  _canvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.logW,
      y: ((e.clientY - rect.top) / rect.height) * this.logH
    };
  },

  _bindOnce() {
    if (this.bound) return;
    this.bound = true;

    const btnCancel = document.getElementById('wb-btn-cancel');
    if (btnCancel) btnCancel.addEventListener('click', () => this.close());

    const rotBtn = document.getElementById('wb-btn-rotate-mode');
    if (rotBtn) rotBtn.addEventListener('click', () => {
      this.rotateMode = !this.rotateMode;
      rotBtn.classList.toggle('active', this.rotateMode);
    });

    const rotSlider = document.getElementById('wb-rot-slider');
    if (rotSlider) rotSlider.addEventListener('input', (e) => {
      this.yaw = (Number(e.target.value) * Math.PI) / 180;
    });
    const tiltSlider = document.getElementById('wb-tilt-slider');
    if (tiltSlider) tiltSlider.addEventListener('input', (e) => {
      this.pitch = Number(e.target.value) / 100;
    });

    if (!this.canvas) return;
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active || this.completeFlash > 0) return;
      const pos = this._canvasPos(e);
      const cur = this.getCurrentStep();
      if (!cur) return;

      if ((cur.phase === 'prep_3d' || tuning.rendererMode === '2.5d') && (e.button === 2 || this.rotateMode)) {
        this.draggingView = true;
        this.lastViewX = pos.x;
        this.lastViewY = pos.y;
        return;
      }

      if (cur.kind === 'drag_in') {
        if (Math.hypot(pos.x - this.partPos.x, pos.y - this.partPos.y) < 70) {
          this.draggingPart = true;
        } else if (cur.phase === 'prep_3d') {
          this.draggingView = true;
          this.lastViewX = pos.x;
          this.lastViewY = pos.y;
        }
      } else if (cur.kind === 'drag_out') {
        const tgt = this._getBikeTargetXY(cur);
        const grabR = cur.part === 'front_wheel_rm' ? 98 : 88;
        if (Math.hypot(pos.x - tgt.x, pos.y - tgt.y) < grabR) {
          this.draggingPart = true;
          this.partPos = { x: tgt.x, y: tgt.y };
        }
      } else if (cur.kind === 'ram') {
        this.ramActive = true;
        this.ramLastY = pos.y;
      } else if (cur.kind === 'screw' || cur.kind === 'unscrew') {
        const tgt = this._getActiveTargetXY();
        this.screwActive = true;
        this.screwLastAng = Math.atan2(pos.y - tgt.y, pos.x - tgt.x);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.active || !this.canvas) return;
      const pos = this._canvasPos(e);

      if (this.draggingView) {
        const dx = pos.x - this.lastViewX;
        const dy = pos.y - this.lastViewY;
        this.yaw += dx * 0.012;
        this.pitch = Math.max(-0.55, Math.min(0.55, this.pitch + dy * 0.008));
        this.lastViewX = pos.x;
        this.lastViewY = pos.y;
        const rotSlider = document.getElementById('wb-rot-slider');
        if (rotSlider) rotSlider.value = Math.round((((this.yaw * 180 / Math.PI) % 360) + 360) % 360);
        const tiltSlider = document.getElementById('wb-tilt-slider');
        if (tiltSlider) tiltSlider.value = Math.round(this.pitch * 100);
        return;
      }

      const cur = this.getCurrentStep();
      if (!cur) return;

      if (cur.kind === 'drag_in' && this.draggingPart) {
        this.partPos.x = pos.x;
        this.partPos.y = pos.y;
        const tgt = this._getActiveTargetXY();
        const dist = Math.hypot(pos.x - tgt.x, pos.y - tgt.y);
        const snapR = cur.phase === 'bike_install' ? 72 : 50;
        this.stepProg = Math.max(0, Math.min(0.95, 1 - dist / 350));
        this._syncUI();
        if (dist < snapR) {
          this._advanceStep();
        }
      } else if (cur.kind === 'drag_out' && this.draggingPart) {
        this.partPos.x = pos.x;
        this.partPos.y = pos.y;
        const distToTray = Math.hypot(pos.x - this.trayCenter.x, pos.y - this.trayCenter.y);
        this.stepProg = Math.max(0, Math.min(0.95, 1 - distToTray / 360));
        this._syncUI();
        if (pos.x < 205 || distToTray < 82) {
          this._advanceStep();
        }
      } else if (cur.kind === 'ram' && this.ramActive) {
        const dy = pos.y - this.ramLastY;
        this.ramLastY = pos.y;
        this.ramToolY = Math.max(-84, Math.min(2, this.ramToolY + dy * 0.92));
        if (this.ramToolY <= -42 && !this.ramCocked) {
          this.ramCocked = true;
          this._syncUI();
        }
        if (this.ramCocked && this.ramToolY >= -8 && dy > 0.5) {
          this.ramCocked = false;
          this.ramToolY = 0;
          this.ramHits++;
          this.stepProg = Math.min(1, this.ramHits / this.ramTargetHits);
          const tgt = this._getPrepTargetXY();
          if (typeof SoundEngine !== 'undefined') SoundEngine.playMetalBang(0.95);
          this.shakeAmt = 9.5;
          this.bangRing = 1.0;
          this._spawnSparks(tgt.x, tgt.y, 16);
          this._syncUI();
          if (this.ramHits >= this.ramTargetHits) {
            setTimeout(() => {
              if (this.active && this.getCurrentStep() === cur) {
                this._advanceStep();
              }
            }, 140);
          }
        }
      } else if ((cur.kind === 'screw' || cur.kind === 'unscrew') && this.screwActive) {
        const tgt = this._getActiveTargetXY();
        const ang = Math.atan2(pos.y - tgt.y, pos.x - tgt.x);
        let dAng = ang - this.screwLastAng;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        this.screwLastAng = ang;
        if (Math.abs(dAng) > 0.008 && Math.abs(dAng) < 1.25) {
          const dirOk = cur.kind === 'unscrew' ? -dAng : dAng;
          const gain = Math.max(0, dirOk) / (Math.PI * 3.8);
          this.boltAngle += dAng;
          this.stepProg = Math.min(1, this.stepProg + gain);
          this._syncUI();
          if (this.stepProg - this.lastClickTick >= 0.085) {
            this.lastClickTick = this.stepProg;
            if (typeof SoundEngine !== 'undefined') SoundEngine.playRatchetClick(cur.kind === 'unscrew' ? (1 - this.stepProg) : this.stepProg);
          }
          if (this.stepProg >= 0.99) this._advanceStep();
        }
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.draggingPart) {
        const cur = this.getCurrentStep();
        if (cur && cur.kind === 'drag_in') {
          this.partPos = { x: this.trayCenter.x, y: this.trayCenter.y };
        }
      }
      this.draggingPart = false;
      this.draggingView = false;
      this.ramActive = false;
      this.screwActive = false;
    });
  },

  // =========================================================================
  // 100% OPAQUE 3D GEOMETRY PRIMITIVES (Glossy Studio Specular + Rim Light)
  // =========================================================================
  _drawCyl3D(c, p0, p1, r0, r1, pal, capMode = 'both') {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const sr0 = r0 * p0.s;
    const sr1 = r1 * p1.s;

    const midX = (p0.x + p1.x) * 0.5;
    const midY = (p0.y + p1.y) * 0.5;
    const maxR = Math.max(sr0, sr1);
    const shift = Math.sin(this.yaw) * 0.16;
    const grad = c.createLinearGradient(
      midX - nx * maxR, midY - ny * maxR,
      midX + nx * maxR, midY + ny * maxR
    );
    grad.addColorStop(0.0, pal.dark);
    grad.addColorStop(Math.max(0.08, 0.24 + shift), pal.hi);
    grad.addColorStop(Math.min(0.76, 0.52 + shift), pal.mid);
    grad.addColorStop(0.84, pal.dark);
    grad.addColorStop(1.0, pal.rim || pal.hi);

    c.save();
    c.globalAlpha = 1.0;
    c.beginPath();
    c.moveTo(p0.x - nx * sr0, p0.y - ny * sr0);
    c.lineTo(p0.x + nx * sr0, p0.y + ny * sr0);
    c.lineTo(p1.x + nx * sr1, p1.y + ny * sr1);
    c.lineTo(p1.x - nx * sr1, p1.y - ny * sr1);
    c.closePath();
    c.fillStyle = grad;
    c.fill();

    c.strokeStyle = '#020617';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(p0.x - nx * sr0, p0.y - ny * sr0);
    c.lineTo(p1.x - nx * sr1, p1.y - ny * sr1);
    c.moveTo(p0.x + nx * sr0, p0.y + ny * sr0);
    c.lineTo(p1.x + nx * sr1, p1.y + ny * sr1);
    c.stroke();

    const ellRatio = Math.max(0.18, Math.abs(Math.sin(this.pitch)) * 0.72 + 0.12);
    const drawCap = (pt, sr, fill) => {
      c.save();
      c.translate(pt.x, pt.y);
      c.rotate(Math.atan2(ny, nx));
      c.beginPath();
      c.ellipse(0, 0, sr, sr * ellRatio, 0, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = '#64748b';
      c.lineWidth = 0.75;
      c.stroke();
      c.restore();
    };
    if (capMode === 'both' || capMode === 'top') drawCap(p0, sr0, pal.cap || pal.mid);
    if (capMode === 'both' || capMode === 'bot') drawCap(p1, sr1, pal.dark);
    c.restore();
  },

  _drawBox3D(c, x0, x1, y0, y1, z0, z1, cols) {
    const v = [
      this._project(x0, y0, z0), this._project(x1, y0, z0),
      this._project(x1, y1, z0), this._project(x0, y1, z0),
      this._project(x0, y0, z1), this._project(x1, y0, z1),
      this._project(x1, y1, z1), this._project(x0, y1, z1)
    ];
    const faces = [
      { idx: [4, 5, 6, 7], col: cols.back || cols.front },  // +Z (back)
      { idx: [1, 0, 3, 2], col: cols.front },               // -Z (front!)
      { idx: [0, 1, 5, 4], col: cols.top },
      { idx: [3, 2, 6, 7], col: cols.bot || cols.side },
      { idx: [5, 1, 2, 6], col: cols.side },
      { idx: [0, 4, 7, 3], col: cols.side }
    ];
    faces.forEach((f) => {
      f.z = (v[f.idx[0]].z + v[f.idx[1]].z + v[f.idx[2]].z + v[f.idx[3]].z) * 0.25;
    });
    faces.sort((a, b) => b.z - a.z);
    c.save();
    c.globalAlpha = 1.0;
    faces.forEach((f) => {
      c.beginPath();
      c.moveTo(v[f.idx[0]].x, v[f.idx[0]].y);
      for (let i = 1; i < 4; i++) c.lineTo(v[f.idx[i]].x, v[f.idx[i]].y);
      c.closePath();
      c.fillStyle = f.col;
      c.fill();
      c.strokeStyle = 'rgba(226, 232, 240, 0.22)';
      c.lineWidth = 0.75;
      c.stroke();
    });
    c.restore();
  },

  _getForkPalettes(f) {
    const lc = (f.lowerColor || '#11161f').toLowerCase();
    const isDarkLower = lc === '#0e1116' || lc === '#111827' || lc === '#11161f' || lc === '#12151a' || lc === '#14181f' || lc === '#181c22' || lc === '#111419' || lc === '#12161d';
    const stanchion = f.stanchion === 'black'
      ? { dark: '#090b0f', mid: '#272c36', hi: '#788496', rim: '#475569', cap: '#1e2430' }
      : f.stanchion === 'chrome'
      ? { dark: '#64748b', mid: '#cbd5e1', hi: '#ffffff', rim: '#94a3b8', cap: '#e2e8f0' }
      : { dark: '#7c530c', mid: '#c69324', hi: '#f6d87a', rim: '#9a6b12', cap: '#d4a024' };
    const lower = isDarkLower
      ? { dark: '#0a0d12', mid: '#1b222e', hi: '#5a6b84', rim: '#3c4a5f', cap: '#141a24' }
      : { dark: '#0f172a', mid: f.lowerColor, hi: f.lowerHighlight || '#f8fafc', rim: f.lowerHighlight || '#cbd5e1', cap: f.lowerColor };
    const steerer = { dark: '#1e293b', mid: '#475569', hi: '#cbd5e1', rim: '#64748b', cap: '#334155' };
    const crownPal = { dark: '#0b0e14', mid: '#1e2531', hi: '#64748b', rim: '#3f4c60', cap: '#263041' };
    const crownCols = { top: '#475569', front: '#1b222e', side: '#111620', back: '#151b26', bot: '#090b10' };
    return { stanchion, lower, steerer, crownPal, crownCols };
  },

  // 360° ALWAYS-VISIBLE CYLINDRICAL WRAPPED DECALS ON EACH LOWER LEG!
  _drawLowerDecals3D(c, f, sideX, lowerTopY, lowerBotY, lowTopR, lowBotR) {
    const sign = sideX < 0 ? -1 : 1;
    const isFox = f.decalStyle === 'fox40_gold' || f.decalStyle === 'fox38_gold' || f.decalStyle === 'fox38_black' || f.decalStyle === 'fox_generic';
    const dCol = f.decalColor || (isFox ? '#c9a24b' : '#f8fafc');
    const dAcc = f.decalAccent || '#94a3b8';
    const topChar = sign < 0 ? (f.decalLeft || '3') : (f.decalRight || '8');
    const mainWord = (f.decalMain || f.short || 'FORK').toUpperCase();

    // Pick the single BEST camera-facing cylindrical wrap face on each leg
    // (guaranteed always visible 0°–360° with ZERO overlapping duplicate text!)
    const faceAngles = [0, sign * 0.92, sign * 1.68, sign * 2.45];
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);

    let bestAng = 0;
    let bestDot = -2;
    let bestIdx = 0;
    faceAngles.forEach((ang, fIdx) => {
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);
      const camDot = -(nx * sy + nz * cy);
      if (camDot > bestDot) {
        bestDot = camDot;
        bestAng = ang;
        bestIdx = fIdx;
      }
    });

    {
      const ang = bestAng;
      const fIdx = bestIdx;
      const camDot = Math.max(0.35, bestDot);
      const nx = Math.sin(ang);
      const nz = -Math.cos(ang);

      // Slight radial lift so text sits cleanly on top of opaque lower surface
      const rNum = lowTopR + 1.2;
      const rMid = (lowTopR * 0.52 + lowBotR * 0.48) + 1.2;
      const ptTop = this._project(sideX + nx * rNum, lowerTopY + 34, nz * rNum);
      const ptMid = this._project(sideX + nx * rMid, lowerTopY + 72, nz * rMid);
      const widthScale = Math.max(0.42, Math.min(1.0, camDot * 1.08));

      c.save();
      c.globalAlpha = 1.0;

      if (isFox) {
        // Bold silver metallic Factory backing strip (matches uploaded Fox 36/38 reference!)
        const stripH = 66 * ptMid.s;
        const stripW = 9.5 * widthScale * ptMid.s;
        c.fillStyle = f.lowerColor === '#ea580c' ? '#111419' : 'rgba(148, 163, 184, 0.28)';
        c.fillRect(ptMid.x - stripW * 0.65, ptTop.y - 16 * ptTop.s, stripW * 1.3, stripH);

        // Bold split numeral ('3' on left leg, '8' on right leg!)
        c.save();
        c.translate(ptTop.x, ptTop.y);
        c.scale(widthScale, 1);
        c.fillStyle = dCol;
        c.font = '900 20px Inter, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(topChar, 0, 0);
        c.restore();

        // Bold stacked vertical 'FOX' wordmark (like reference photo!)
        const letters = ['F', 'O', 'X'];
        letters.forEach((ch, li) => {
          const ly = lowerTopY + 58 + li * 16;
          const lp = this._project(sideX + nx * rMid, ly, nz * rMid);
          c.save();
          c.translate(lp.x, lp.y);
          c.scale(widthScale, 0.92);
          c.fillStyle = dCol;
          c.font = '900 17px Inter, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(ch, 0, 0);
          c.restore();
        });

        // Subtle crisp 'FACTORY' micro-bar along bottom edge
        if (fIdx === 0 || fIdx === 1) {
          const bp = this._project(sideX + nx * rMid, lowerTopY + 104, nz * rMid);
          c.save();
          c.translate(bp.x, bp.y);
          c.scale(widthScale, 1);
          c.fillStyle = dAcc;
          c.fillRect(-7, -1.6, 14, 3.2);
          c.restore();
        }
      } else {
        // Non-Fox forks: bold top badge + crisp vertical brand/model text
        if (topChar) {
          c.save();
          c.translate(ptTop.x, ptTop.y);
          c.scale(widthScale, 1);
          c.fillStyle = dAcc;
          c.font = '900 12px Inter, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(topChar, 0, 0);
          c.restore();
        }
        c.save();
        c.translate(ptMid.x, ptMid.y);
        c.scale(widthScale, 1);
        c.rotate(sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        c.fillStyle = dCol;
        c.font = mainWord.length > 7 ? '900 10px Inter, sans-serif' : '900 12.5px Inter, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(mainWord, 0, 0);
        c.restore();
      }
      c.restore();
    }
  },

  // =========================================================================
  // DETAILED 100% OPAQUE 3D FORK VIEWER (Fox 36/38 Gull-Wing + Dual-Crown!)
  // =========================================================================
  _drawFork3D(c, f) {
    const isDual = f.crown === 'Dual-Crown';
    const legHalf = f.isMonsterFork ? 27 : 23;
    const stR = f.isMonsterFork ? 9.5 : 7.6;
    const lowTopR = f.isMonsterFork ? 12.4 : 10.6;
    const lowBotR = f.isMonsterFork ? 10.0 : 8.6;
    const lowerTopY = f.isMonsterFork ? 8 : 14;
    const lowerBotY = 128;
    const crownLowY = isDual ? -44 : -50;
    const crownHighY = -74;
    const pal = this._getForkPalettes(f);

    c.save();
    c.globalAlpha = 1.0;

    // Subtle floor contact shadow beneath fork
    const shPt = this._project(0, 148, 0);
    const shGrad = c.createRadialGradient(shPt.x, shPt.y, 4, shPt.x, shPt.y, 74);
    shGrad.addColorStop(0, 'rgba(0,0,0,0.52)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = shGrad;
    c.beginPath(); c.ellipse(shPt.x, shPt.y, 72, 12, 0, 0, Math.PI * 2); c.fill();

    // Solid Kabolt-X / thru-axle connecting both dropouts
    const axL = this._project(-legHalf - 4, lowerBotY, 0);
    const axR = this._project(legHalf + 4, lowerBotY, 0);

    const drawLeg = (sideX) => {
      const topY = isDual ? crownHighY - 4 : crownLowY;
      const top = this._project(sideX, topY, 0);
      const seal = this._project(sideX, lowerTopY, 0);
      const botY = (sideX < 0 && !isDual) ? lowerBotY + 8 : lowerBotY; // slight rebound leg extension like Fox 36/38!
      const bot = this._project(sideX, botY, 0);

      // Rear disc-brake post-mount tabs (+Z is BACK behind leg!)
      if (sideX < 0 && f.id !== 'bomber_dj') {
        this._drawBox3D(c, sideX - 5, sideX + 2, lowerBotY - 40, lowerBotY - 10, 6, 17,
          { top: '#475569', front: pal.lower.mid, side: '#111827', back: '#090b0f', bot: '#090b0f' });
      }

      // Tapered 100% opaque cylindrical stanchion
      this._drawCyl3D(c, top, seal, stR, stR, pal.stanchion, 'top');

      // Dual-crown black rubber stanchion frame bumpers
      if (isDual) {
        this._drawCyl3D(c, this._project(sideX, crownHighY + 12, 0), this._project(sideX, crownHighY + 19, 0),
          stR + 2.2, stR + 2.2, { dark: '#030508', mid: '#18181b', hi: '#475569', cap: '#090b0f' }, 'both');
      }

      // Travel-indicator sag O-ring around stanchion
      this._drawCyl3D(c, this._project(sideX, lowerTopY - 24, 0), this._project(sideX, lowerTopY - 21.5, 0),
        stR + 0.9, stR + 0.9, { dark: '#7f1d1d', mid: '#ef4444', hi: '#fca5a5', cap: '#991b1b' }, 'none');

      // Anodized top dial caps (blue Grip2 compression + air valve cap matching reference!)
      const capY = isDual ? topY : crownLowY - 11;
      const capTop = this._project(sideX, capY - 5, 0);
      const capBot = this._project(sideX, capY, 0);
      this._drawCyl3D(c, capTop, capBot, stR * 0.78, stR * 0.85,
        { dark: '#1e3a8a', mid: f.dialColor || '#2563eb', hi: f.dialHi || '#93c5fd', cap: f.dialHi || '#60a5fa' }, 'top');

      // Ribbed matte-black dust wiper seal collar + gleaming silver garter spring
      this._drawCyl3D(c, this._project(sideX, lowerTopY - 5, 0), this._project(sideX, lowerTopY + 5, 0),
        lowTopR + 1.5, lowTopR + 2.2, { dark: '#04060a', mid: '#181c22', hi: '#475569', cap: '#090b0f' }, 'top');
      this._drawCyl3D(c, this._project(sideX, lowerTopY - 2.2, 0), this._project(sideX, lowerTopY - 0.8, 0),
        lowTopR + 1.9, lowTopR + 1.9, { dark: '#64748b', mid: '#e2e8f0', hi: '#ffffff', cap: '#cbd5e1' }, 'none');

      // 100% opaque tapered magnesium lower casting
      this._drawCyl3D(c, seal, bot, lowTopR, lowBotR, pal.lower, 'bot');

      // 360° ALWAYS-VISIBLE wrapped decals on lower leg
      this._drawLowerDecals3D(c, f, sideX, lowerTopY, lowerBotY, lowTopR, lowBotR);

      // Machined Kabolt-X / thru-axle dropout boss + clamp pinch tab
      const dBoss0 = this._project(sideX - 5.5, lowerBotY, 0);
      const dBoss1 = this._project(sideX + 5.5, lowerBotY, 0);
      this._drawCyl3D(c, dBoss0, dBoss1, lowBotR * 0.82, lowBotR * 0.82,
        { dark: '#07090e', mid: '#202938', hi: '#64748b', cap: '#0f172a' }, 'both');

      // Hollow axle bore opening
      const bore = this._project(sideX + (sideX > 0 ? 5.7 : -5.7), lowerBotY, 0);
      c.fillStyle = '#020407';
      c.beginPath(); c.arc(bore.x, bore.y, 4.4 * bore.s, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#cbd5e1'; c.lineWidth = 1.1; c.stroke();

      // Red anodized rebound clicker knob under damper leg
      if (sideX > 0) {
        this._drawCyl3D(c, this._project(sideX, botY + 3, 0), this._project(sideX, botY + 10, 0),
          4.4, 3.8, { dark: '#7f1d1d', mid: '#ef4444', hi: '#fca5a5', cap: '#dc2626' }, 'bot');
      }
    };

    // Sculpted gull-wing SINGLE crown (matches Fox 36/38 reference photo!)
    const drawSingleGullCrown = () => {
      // Cylindrical stanchion clamp sockets
      [-legHalf, legHalf].forEach((sx) => {
        this._drawCyl3D(c, this._project(sx, crownLowY - 11, 0), this._project(sx, crownLowY + 8, 0),
          stR + 3.2, stR + 2.8, pal.crownPal, 'both');
      });
      // Swept 3D arched shoulder arms curving UP from sockets into center steerer pedestal
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const x0 = -legHalf + t0 * legHalf * 2;
        const x1 = -legHalf + t1 * legHalf * 2;
        const y0 = (crownLowY - 4) - Math.pow(Math.sin(t0 * Math.PI), 0.78) * 16;
        const y1 = (crownLowY - 4) - Math.pow(Math.sin(t1 * Math.PI), 0.78) * 16;
        this._drawCyl3D(c, this._project(x0, y0, 0), this._project(x1, y1, 0),
          8.2, 8.2, pal.crownPal, 'none');
      }
      // Sculpted central steerer boss
      this._drawCyl3D(c, this._project(0, crownLowY - 26, 0), this._project(0, crownLowY - 10, 0),
        11.2, 12.6, pal.crownPal, 'both');
    };

    // Dual-crown CNC flat bridge plates
    const drawDualCrownPlate = (cy, h) => {
      this._drawBox3D(c, -legHalf - 4, legHalf + 4, cy - h * 0.5, cy + h * 0.5, -10, 10, pal.crownCols);
      [-legHalf, legHalf].forEach((sx) => {
        this._drawCyl3D(c, this._project(sx, cy - h * 0.55, 0), this._project(sx, cy + h * 0.55, 0),
          stR + 3.2, stR + 3.2, pal.crownPal, 'both');
        const boltPt = this._project(sx + (sx > 0 ? stR + 3.4 : -stR - 3.4), cy, -6);
        c.fillStyle = '#e2e8f0';
        c.beginPath(); c.arc(boltPt.x, boltPt.y, 2.4 * boltPt.s, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#0f172a'; c.lineWidth = 0.8; c.stroke();
      });
    };

    // Contoured solid horseshoe fork arch in FRONT (-Z is FRONT!)
    const drawArch3D = () => {
      const segs = 12;
      const archPal = { dark: pal.lower.dark, mid: pal.lower.mid, hi: pal.lower.hi, rim: pal.lower.rim, cap: pal.lower.mid };
      // Vertical lower gusset cheeks hugging each casting below seals
      [-legHalf, legHalf].forEach((sx) => {
        this._drawCyl3D(c, this._project(sx, lowerTopY + 18, -8), this._project(sx, lowerTopY + 2, -10),
          5.0, 5.8, archPal, 'both');
      });
      for (let i = 0; i < segs; i++) {
        const t0 = i / segs;
        const t1 = (i + 1) / segs;
        const x0 = -legHalf + t0 * legHalf * 2;
        const x1 = -legHalf + t1 * legHalf * 2;
        const y0 = lowerTopY + 6 - Math.sin(t0 * Math.PI) * 32;
        const y1 = lowerTopY + 6 - Math.sin(t1 * Math.PI) * 32;
        const z0 = -8 - Math.sin(t0 * Math.PI) * 14;
        const z1 = -8 - Math.sin(t1 * Math.PI) * 14;
        this._drawCyl3D(c, this._project(x0, y0, z0), this._project(x1, y1, z1), 5.6, 5.6, archPal, 'none');
      }
    };

    const sortedLegs = [-legHalf, legHalf].sort((a, b) => this._project(b, 40, 0).z - this._project(a, 40, 0).z);
    const archBehind = this._project(0, lowerTopY, -18).z > this._project(0, lowerTopY, 0).z;
    if (archBehind) drawArch3D();

    // Solid black horizontal Kabolt-X thru-axle bar spanning dropouts
    this._drawCyl3D(c, axL, axR, 4.4, 4.4,
      { dark: '#07090e', mid: '#1e293b', hi: '#64748b', rim: '#334155', cap: '#0f172a' }, 'none');

    drawLeg(sortedLegs[0]);

    // Tapered hollow alloy steerer tube rising above crown
    const stBaseY = isDual ? crownLowY - 4 : crownLowY - 22;
    const stBase = this._project(0, stBaseY, 0);
    const stTop = this._project(0, -116, 0);
    this._drawCyl3D(c, stBase, stTop, 9.4, 6.9, pal.steerer, 'top');
    const boreEll = Math.max(0.22, Math.abs(Math.sin(this.pitch)) * 0.78 + 0.14);
    c.save();
    c.translate(stTop.x, stTop.y);
    c.beginPath();
    c.ellipse(0, 0, 5.0 * stTop.s, 5.0 * stTop.s * boreEll, 0, 0, Math.PI * 2);
    c.fillStyle = '#020617';
    c.fill();
    c.strokeStyle = '#cbd5e1'; c.lineWidth = 1.0; c.stroke();
    c.restore();

    // Machined crown-race flange ledge
    this._drawCyl3D(c, this._project(0, stBaseY - 3, 0), this._project(0, stBaseY, 0),
      10.8, 10.8, { dark: '#475569', mid: '#cbd5e1', hi: '#ffffff', cap: '#e2e8f0' }, 'top');

    drawLeg(sortedLegs[1]);

    if (isDual) {
      drawDualCrownPlate(crownLowY, 12);
      drawDualCrownPlate(crownHighY, 11);
    } else {
      drawSingleGullCrown();
    }

    if (!archBehind) drawArch3D();

    // Seated / Being-Rammed Crown Race
    const crIdx = this._stepIndexOf('crown_race');
    const crRamIdx = this._stepIndexOf('crown_race_ram');
    if (crRamIdx >= 0 && this.stepIdx >= crRamIdx) {
      const seatOffset = this.stepIdx === crRamIdx ? -20 * (1 - this.stepProg) : 0;
      const crY = stBaseY - 4 + seatOffset;
      this._drawCyl3D(c, this._project(0, crY - 4, 0), this._project(0, crY, 0),
        11.6, 12.6, { dark: '#64748b', mid: '#e2e8f0', hi: '#ffffff', cap: '#f1f5f9' }, 'top');
    } else if (crIdx >= 0 && this.stepIdx > crIdx) {
      this._drawCyl3D(c, this._project(0, stBaseY - 8, 0), this._project(0, stBaseY - 4, 0),
        11.6, 12.6, { dark: '#64748b', mid: '#e2e8f0', hi: '#ffffff', cap: '#f1f5f9' }, 'top');
    }

    // Seated / Being-Rammed Star Nut inside hollow steerer bore
    const snRamIdx = this._stepIndexOf('star_nut_ram');
    if (snRamIdx >= 0 && this.stepIdx >= snRamIdx) {
      const nutDepth = this.stepIdx === snRamIdx ? 20 * this.stepProg : 20;
      const sn = this._project(0, -116 + nutDepth, 0);
      c.save();
      c.translate(sn.x, sn.y);
      c.fillStyle = '#475569';
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(0, 0, 5.6 * sn.s, 5.6 * sn.s * boreEll, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      c.fillStyle = '#facc15';
      c.beginPath(); c.arc(0, 0, 1.8 * sn.s, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    c.restore();
  },

  // =========================================================================
  // DETAILED 100% OPAQUE 3D REAR SHOCK VIEWER (Air & Depth-Sorted Coil!)
  // =========================================================================
  _drawShock3D(c, s) {
    const top = this._project(0, -78, 0);
    const mid = this._project(0, 8, 0);
    const bot = this._project(0, 86, 0);
    const pbTop = this._project(32, -68, 0);
    const pbBot = this._project(32, -8, 0);

    c.save();
    c.globalAlpha = 1.0;

    const shPt = this._project(0, 116, 0);
    const shGrad = c.createRadialGradient(shPt.x, shPt.y, 4, shPt.x, shPt.y, 58);
    shGrad.addColorStop(0, 'rgba(0,0,0,0.48)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = shGrad;
    c.beginPath(); c.ellipse(shPt.x, shPt.y, 54, 10, 0, 0, Math.PI * 2); c.fill();

    // CNC Shock Head Bridge
    this._drawBox3D(c, -12, 38, -82, -60, -9, 9,
      { top: '#475569', front: '#1b222e', side: '#111620', back: '#151b26', bot: '#090b10' });

    // Piggyback reservoir cylinder + anodized dials
    this._drawCyl3D(c, pbTop, pbBot, 10.5, 10.2,
      { dark: '#0a0d12', mid: '#1b222e', hi: '#5a6b84', rim: '#3c4a5f', cap: '#1e293b' }, 'both');
    this._drawCyl3D(c, this._project(32, -73, 0), pbTop, 6.2, 6.8,
      s.style === 'coil'
        ? { dark: '#7c2d12', mid: s.springColor || '#f97316', hi: '#fed7aa', cap: s.springColor || '#f97316' }
        : { dark: '#1e3a8a', mid: '#2563eb', hi: '#93c5fd', cap: '#38bdf8' }, 'top');

    const drawCoilHalf = (frontSide) => {
      const turns = 6.5;
      const steps = 64;
      const R = 25;
      const yStart = -44;
      const yEnd = 68;
      c.lineCap = 'round';
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const a0 = t0 * turns * Math.PI * 2;
        const a1 = t1 * turns * Math.PI * 2;
        const p0 = this._project(Math.cos(a0) * R, yStart + t0 * (yEnd - yStart), Math.sin(a0) * R);
        const p1 = this._project(Math.cos(a1) * R, yStart + t1 * (yEnd - yStart), Math.sin(a1) * R);
        const isFront = ((p0.z + p1.z) * 0.5) < 0;
        if (isFront !== frontSide) continue;
        c.strokeStyle = frontSide ? s.springColor : '#1e293b';
        c.lineWidth = (frontSide ? 9.5 : 7.8) * ((p0.s + p1.s) * 0.5);
        c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
        if (frontSide) {
          c.strokeStyle = 'rgba(255,255,255,0.52)';
          c.lineWidth = 2.2 * p0.s;
          c.beginPath(); c.moveTo(p0.x, p0.y - 1.5); c.lineTo(p1.x, p1.y - 1.5); c.stroke();
        }
      }
    };

    if (s.style === 'coil') {
      drawCoilHalf(false);
      this._drawCyl3D(c, this._project(0, -52, 0), this._project(0, -42, 0), 27, 27,
        { dark: '#111827', mid: '#475569', hi: '#cbd5e1', cap: '#64748b' }, 'both');
      this._drawCyl3D(c, top, mid, 12.5, 12.5,
        { dark: '#0a0d12', mid: '#1b222e', hi: '#5a6b84', cap: '#141a24' }, 'bot');
      this._drawCyl3D(c, mid, bot, 7.2, 7.2,
        { dark: '#64748b', mid: '#cbd5e1', hi: '#ffffff', cap: '#e2e8f0' }, 'none');
      this._drawCyl3D(c, this._project(0, 62, 0), this._project(0, 74, 0), 27, 27,
        { dark: '#111827', mid: '#334155', hi: '#94a3b8', cap: '#475569' }, 'both');
      drawCoilHalf(true);
    } else {
      const shPal = s.style === 'air_kashima'
        ? { dark: '#7c530c', mid: '#c69324', hi: '#f6d87a', rim: '#9a6b12', cap: '#d4a024' }
        : { dark: '#0a0d12', mid: '#202938', hi: '#64748b', rim: '#3c4a5f', cap: '#334155' };
      this._drawCyl3D(c, mid, bot, 11.5, 11.0, shPal, 'bot');
      this._drawCyl3D(c, this._project(0, 22, 0), this._project(0, 26, 0), 12.4, 12.4,
        { dark: '#7f1d1d', mid: '#ef4444', hi: '#fca5a5', cap: '#dc2626' }, 'none');
      this._drawCyl3D(c, top, mid, 21.5, 20.5,
        { dark: '#0a0d12', mid: '#1b222e', hi: '#5a6b84', rim: '#3c4a5f', cap: '#141a24' }, 'both');
      this._drawCyl3D(c, this._project(0, -34, 0), this._project(0, -24, 0), 21.8, 21.8,
        { dark: '#94a3b8', mid: '#e2e8f0', hi: '#ffffff', cap: '#cbd5e1' }, 'none');
    }

    const duRamIdx = this._stepIndexOf('bushings_ram');
    [top, bot].forEach((pt, i) => {
      const yVal = i === 0 ? -78 : 86;
      this._drawCyl3D(c, this._project(0, yVal, -10), this._project(0, yVal, 10), 14, 14,
        { dark: '#0a0d12', mid: '#334155', hi: '#94a3b8', cap: '#1e293b' }, 'both');
      c.fillStyle = '#020407';
      c.beginPath(); c.arc(pt.x, pt.y, 7.2 * pt.s, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#cbd5e1'; c.lineWidth = 1.4; c.stroke();

      if (duRamIdx >= 0 && this.stepIdx >= duRamIdx) {
        const push = this.stepIdx === duRamIdx ? (1 - this.stepProg) * 14 : 0;
        c.strokeStyle = '#f59e0b';
        c.lineWidth = 3.2;
        c.beginPath();
        c.arc(pt.x, pt.y - push, 8.6 * pt.s, 0, Math.PI * 2);
        c.stroke();
      }
    });

    c.restore();
  },

  // =========================================================================
  // INTERACTIVE OVERLAY DRAWERS
  // =========================================================================
  _drawPillText(c, text, x, y, textCol, bgCol = 'rgba(2, 6, 23, 0.86)', borderCol = 'rgba(255,255,255,0.22)') {
    c.save();
    c.font = '900 11.5px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const tw = c.measureText(text).width + 18;
    const th = 22;
    c.fillStyle = bgCol;
    c.strokeStyle = borderCol;
    c.lineWidth = 1.4;
    c.beginPath();
    if (c.roundRect) c.roundRect(x - tw * 0.5, y - th * 0.5, tw, th, 999);
    else c.rect(x - tw * 0.5, y - th * 0.5, tw, th);
    c.fill(); c.stroke();
    c.fillStyle = textCol;
    c.fillText(text, x, y + 0.5);
    c.restore();
  },

  _drawPartsTray(c, label, accentCol) {
    c.fillStyle = 'rgba(2, 6, 23, 0.76)';
    c.strokeStyle = accentCol || 'rgba(148, 163, 184, 0.30)';
    c.lineWidth = 1.8;
    c.beginPath();
    if (c.roundRect) c.roundRect(22, 128, 178, 206, 14);
    else c.rect(22, 128, 178, 206);
    c.fill(); c.stroke();
    c.fillStyle = '#e2e8f0';
    c.font = '800 10px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillText(label, 111, 152);
  },

  _drawDragToken(c, x, y, text, color) {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#f1f5f9';
    c.strokeStyle = color || '#f59e0b';
    c.lineWidth = 3.2;
    c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#0f172a';
    c.font = '900 10px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, 0.5);
    c.restore();
  },

  _loop() {
    if (!this.active || !this.ctx) return;
    const c = this.ctx;
    const w = this.logW;
    const h = this.logH;
    const cur = this.getCurrentStep();
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0085);

    c.save();
    if (this.shakeAmt > 0.2) {
      c.translate((Math.random() - 0.5) * this.shakeAmt, (Math.random() - 0.5) * this.shakeAmt);
      this.shakeAmt *= 0.80;
    } else {
      this.shakeAmt = 0;
    }

    // Brighter studio cyclorama backdrop during 3D Prep so gloss-black forks pop 100% OPAQUE!
    const bg = c.createRadialGradient(w * 0.56, h * 0.44, 24, w * 0.56, h * 0.5, w * 0.68);
    if (cur.phase === 'prep_3d') {
      bg.addColorStop(0, '#38485e');
      bg.addColorStop(0.55, '#202b3c');
      bg.addColorStop(1, '#0f172a');
    } else {
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(0.65, '#0f172a');
      bg.addColorStop(1, '#060a10');
    }
    c.fillStyle = bg;
    c.fillRect(-12, -12, w + 24, h + 24);

    // Subtle workbench grid
    c.strokeStyle = cur.phase === 'prep_3d' ? 'rgba(203, 213, 225, 0.09)' : 'rgba(148, 163, 184, 0.08)';
    c.lineWidth = 1;
    for (let x = 0; x < w; x += 36) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 36) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }

    const trayLabel = cur.kind === 'drag_out'
      ? 'REMOVAL TRAY'
      : cur.phase === 'bike_install'
      ? 'READY TO INSTALL'
      : 'PARTS TRAY';
    const trayBorder = cur.kind === 'drag_out'
      ? `rgba(248, 113, 113, ${0.42 + pulse * 0.45})`
      : cur.phase === 'bike_install'
      ? `rgba(52, 211, 153, ${0.42 + pulse * 0.45})`
      : 'rgba(203, 213, 225, 0.34)';

    // Render MAIN SCENE (Real Three.js 3D WebGL in 2.5D mode, classic 2D in 2D mode!)
    const use3DWorkbench = (tuning.rendererMode === '2.5d') && (typeof Bike3DPreview !== 'undefined');
    if (cur.phase === 'prep_3d') {
      let rendered3D = false;
      if (use3DWorkbench) {
        const prepAnchors = Bike3DPreview.renderWorkbenchPrep3D(c, this.kind, this.partId, w, h, {
          yaw: this.yaw,
          pitch: this.pitch,
          stepIdx: this.stepIdx,
          stepProg: this.stepProg,
          crIdx: this._stepIndexOf('crown_race'),
          crRamIdx: this._stepIndexOf('crown_race_ram'),
          snRamIdx: this._stepIndexOf('star_nut_ram'),
          duRamIdx: this._stepIndexOf('bushings_ram')
        });
        if (prepAnchors) {
          this.lastPrepAnchors = prepAnchors;
          rendered3D = true;
        }
      }
      if (!rendered3D) {
        this.lastPrepAnchors = null;
        if (this.kind === 'fork') {
          this._drawFork3D(c, FORK_CATALOG[this.partId] || FORK_CATALOG.fox38_black);
        } else {
          this._drawShock3D(c, SHOCK_CATALOG[this.partId] || SHOCK_CATALOG.fox_dhx2);
        }
      }
    } else if (use3DWorkbench || typeof renderBikeWorkbenchFrame === 'function') {
      const opts = {
        zoomMode: this.kind === 'fork' ? 'front' : 'shock',
        hideBars: false,
        hideFork: false,
        hideFrontWheel: false,
        hideShock: false,
        forkSlide: 0,
        barLift: 0,
        wheelDrop: 0,
        yaw: this.yaw || 0.22,
        pitch: this.pitch || 0.06
      };

      if (this.kind === 'fork') {
        if (cur.phase === 'bike_remove') {
          opts.overrideForkId = this.oldPartId;
          if (cur.part === 'front_wheel_rm' && this.draggingPart) {
            opts.wheelDrop = Math.max(0, Math.min(85, (this.partPos.y - 240) * 0.55));
          } else if (cur.part === 'headset_rm') {
            opts.hideFrontWheel = true;
          } else if (cur.part === 'bars_rm') {
            opts.hideFrontWheel = true;
            opts.barLift = this.draggingPart ? Math.max(0, Math.min(54, (165 - this.partPos.y) * 0.38)) : 0;
          } else if (cur.part === 'old_fork_rm') {
            opts.hideFrontWheel = true;
            opts.hideBars = true;
            opts.forkSlide = this.draggingPart ? Math.max(0, Math.min(72, (this.partPos.y - 120) * 0.32)) : 0;
          }
        } else {
          opts.overrideForkId = this.partId;
          if (cur.part === 'new_fork_in') {
            opts.hideFrontWheel = true;
            opts.hideBars = true;
            opts.hideFork = !this.draggingPart;
            opts.forkSlide = this.draggingPart ? Math.max(0, (1 - this.stepProg) * 58) : 0;
          } else if (cur.part === 'headset_in') {
            opts.hideFrontWheel = true;
          } else if (cur.part === 'front_wheel_in') {
            opts.hideFrontWheel = true;
          }
        }
      } else {
        if (cur.phase === 'bike_remove') {
          opts.overrideShockId = this.oldPartId;
          if (cur.part === 'old_shock_rm' && this.draggingPart) opts.hideShock = true;
        } else {
          opts.overrideShockId = this.partId;
          if (cur.part === 'new_shock_in') opts.hideShock = true;
        }
      }

      let bikeAnchors = null;
      if (use3DWorkbench) {
        bikeAnchors = Bike3DPreview.renderWorkbenchBike3D(c, this.modelKey, w, h, opts);
      }
      if (!bikeAnchors && typeof renderBikeWorkbenchFrame === 'function') {
        bikeAnchors = renderBikeWorkbenchFrame(c, this.modelKey, w, h, opts);
      }
      if (bikeAnchors) this.lastBikeAnchors = bikeAnchors;
    }

    // Draw Parts Tray ON TOP of the 3D scene so it stays crisp and readable!
    this._drawPartsTray(c, trayLabel, trayBorder);

    // Active step interactive overlay
    if (cur && this.completeFlash <= 0) {
      const tgt = this._getActiveTargetXY();

      if (cur.kind === 'drag_in') {
        c.strokeStyle = `rgba(52, 211, 153, ${0.55 + pulse * 0.45})`;
        c.lineWidth = 3;
        c.setLineDash([6, 4]);
        c.beginPath(); c.arc(tgt.x, tgt.y, (cur.phase === 'bike_install' ? 32 : 24) + pulse * 4, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);

        const tokTxt = cur.part === 'crown_race' ? 'RACE'
          : cur.part === 'star_nut' ? 'NUT'
          : cur.part === 'bushings' ? 'DU'
          : cur.part === 'new_fork_in' ? 'FORK'
          : cur.part === 'front_wheel_in' ? 'WHEEL'
          : 'SHOCK';
        this._drawDragToken(c, this.partPos.x, this.partPos.y, tokTxt, '#10b981');
      } else if (cur.kind === 'drag_out') {
        c.strokeStyle = `rgba(248, 113, 113, ${0.58 + pulse * 0.42})`;
        c.lineWidth = 3;
        c.setLineDash([6, 4]);
        c.beginPath(); c.arc(tgt.x, tgt.y, (cur.part === 'front_wheel_rm' ? 42 : 30) + pulse * 4, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);

        if (this.draggingPart) {
          const tokTxt = cur.part === 'front_wheel_rm' ? 'WHEEL'
            : cur.part === 'bars_rm' ? 'BARS'
            : cur.part === 'old_fork_rm' ? 'FORK'
            : 'SHOCK';
          this._drawDragToken(c, this.partPos.x, this.partPos.y, tokTxt, '#f87171');
        } else {
          this._drawPillText(c, 'GRAB & DRAG TO TRAY ←', tgt.x, tgt.y - 44, '#fecaca', 'rgba(69, 10, 10, 0.88)', 'rgba(248, 113, 113, 0.65)');
        }
      } else if (cur.kind === 'ram') {
        const toolY = tgt.y - 34 + this.ramToolY;
        c.fillStyle = this.ramCocked ? '#f59e0b' : '#475569';
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 2;
        c.fillRect(tgt.x - 11, toolY - 62, 22, 66);
        c.strokeRect(tgt.x - 11, toolY - 62, 22, 66);
        c.fillStyle = '#ef4444';
        c.fillRect(tgt.x - 19, toolY - 66, 38, 13);

        c.fillStyle = 'rgba(2, 6, 23, 0.88)';
        c.strokeStyle = this.ramCocked ? '#fbbf24' : '#94a3b8';
        c.lineWidth = 1.6;
        c.beginPath();
        if (c.roundRect) c.roundRect(tgt.x + 36, tgt.y - 98, 152, 46, 10);
        else c.rect(tgt.x + 36, tgt.y - 98, 152, 46);
        c.fill(); c.stroke();
        c.fillStyle = '#fde68a';
        c.font = '900 14px Inter, sans-serif';
        c.textAlign = 'center';
        c.fillText(`HIT ${this.ramHits} / ${this.ramTargetHits}`, tgt.x + 112, tgt.y - 78);
        c.fillStyle = this.ramCocked ? '#4ade80' : '#bae6fd';
        c.font = '800 10.5px Inter, sans-serif';
        c.fillText(this.ramCocked ? '↓ SLAM DOWN!' : '↑ LIFT UP TO COCK', tgt.x + 112, tgt.y - 61);
      } else if (cur.kind === 'screw' || cur.kind === 'unscrew') {
        const isUnscrew = cur.kind === 'unscrew';
        c.strokeStyle = isUnscrew
          ? `rgba(251, 146, 60, ${0.52 + pulse * 0.45})`
          : `rgba(52, 211, 153, ${0.52 + pulse * 0.45})`;
        c.lineWidth = 3;
        c.setLineDash([6, 5]);
        c.beginPath(); c.arc(tgt.x, tgt.y, 40, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);

        c.strokeStyle = isUnscrew ? '#fb923c' : '#34d399';
        c.lineWidth = 5.5;
        c.beginPath();
        if (isUnscrew) {
          c.arc(tgt.x, tgt.y, 40, -Math.PI * 0.5, -Math.PI * 0.5 - this.stepProg * Math.PI * 2, true);
        } else {
          c.arc(tgt.x, tgt.y, 40, -Math.PI * 0.5, -Math.PI * 0.5 + this.stepProg * Math.PI * 2, false);
        }
        c.stroke();

        c.save();
        c.translate(tgt.x, tgt.y);
        c.rotate(this.boltAngle);
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 5.5;
        c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(35, 0); c.stroke();
        c.fillStyle = isUnscrew ? '#fb923c' : '#facc15';
        c.beginPath(); c.arc(0, 0, 7.5, 0, Math.PI * 2); c.fill();
        c.restore();

        const lbl = cur.part === 'upper_eyelet_rm' ? '↺ UNSCREW UPPER'
          : cur.part === 'lower_eyelet_rm' ? '↺ UNSCREW LOWER'
          : cur.part === 'upper_eyelet_in' ? '↻ TORQUE UPPER'
          : cur.part === 'lower_eyelet_in' ? '↻ TORQUE LOWER'
          : cur.part === 'front_axle_rm' ? '↺ UNSCREW AXLE'
          : cur.part === 'front_axle_in' ? '↻ TORQUE AXLE'
          : isUnscrew ? '↺ UNSCREW CCW' : '↻ TORQUE CW';
        const labelY = (cur.part === 'lower_eyelet_rm' || cur.part === 'lower_eyelet_in') ? tgt.y + 56 : tgt.y - 54;
        this._drawPillText(
          c, lbl, tgt.x, labelY,
          isUnscrew ? '#fed7aa' : '#a7f3d0',
          'rgba(2, 6, 23, 0.90)',
          isUnscrew ? 'rgba(251, 146, 60, 0.65)' : 'rgba(52, 211, 153, 0.65)'
        );
      }

      if (this.bangRing > 0.02) {
        const r = 18 + (1 - this.bangRing) * 78;
        c.strokeStyle = `rgba(250, 204, 21, ${this.bangRing})`;
        c.lineWidth = 4 * this.bangRing;
        c.beginPath(); c.arc(tgt.x, tgt.y, r, 0, Math.PI * 2); c.stroke();
        this.bangRing *= 0.86;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * 0.016;
      sp.y += sp.vy * 0.016;
      sp.vy += 340 * 0.016;
      sp.life -= 0.016;
      if (sp.life <= 0) { this.sparks.splice(i, 1); continue; }
      c.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      c.fillStyle = '#fde047';
      c.beginPath(); c.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;

    if (this.completeFlash > 0) {
      c.fillStyle = 'rgba(16, 185, 129, 0.24)';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ecfdf5';
      c.font = '900 30px Inter, sans-serif';
      c.textAlign = 'center';
      c.fillText(this.kind === 'fork' ? 'FORK INSTALLED!' : 'SHOCK INSTALLED!', w * 0.5, h * 0.5);
    }

    c.restore();
    this.rafId = requestAnimationFrame(() => this._loop());
  }
};

// =========================================================================
// PAINT & DECALS, WHEELS, COCKPIT, COMPONENTS & BUILD-A-BIKE WORKSHOP
// =========================================================================
let bikeBuilderDraft = null;
let builderForkFilter = 'all';
let builderShockFilter = 'all';

function _ensureBuilderDraft() {
  if (!bikeBuilderDraft) {
    const base = BIKE_SPECS[tuning.bikeModel] && !BIKE_SPECS[tuning.bikeModel].isCustomBuild && !BIKE_SPECS[tuning.bikeModel].legacy
      ? tuning.bikeModel
      : 'v10';
    const bSpec = BIKE_SPECS[base] || BIKE_SPECS.v10;
    bikeBuilderDraft = {
      name: 'My Custom Rig',
      baseModel: base,
      fork: bSpec.defaultFork || 'fox40',
      shock: bSpec.suspension === 'Hardtail' ? null : (bSpec.defaultShock || 'fox_dhx2'),
      wheelSize: base === 'trickshot' ? 'wheel_26' : (base === 'habit3' || base === 'coop33' || base === 'tyee' || base === 'coop' ? 'wheel_29' : 'wheel_mullet'),
      rim: 'rim_stealth',
      tire: 'tire_dh',
      drivetrain: base === 'trickshot' ? 'dt_ss' : (bSpec.type === 'DH' || bSpec.type === 'Freeride' ? 'dt_dh7' : 'dt_eagle12'),
      brakes: bSpec.type === 'DH' ? 'brk_dh220' : (bSpec.type === 'Trail' ? 'brk_trail180' : 'brk_enduro200'),
      dropper: bSpec.type === 'DH' || bSpec.type === 'Slopestyle' ? 'drop_fixed' : 'drop_170',
      paint: Object.assign({}, PAINT_PRESETS.v10_red)
    };
  }
  return bikeBuilderDraft;
}

function syncBuilderPreviewSpec() {
  const d = _ensureBuilderDraft();
  if (typeof _buildCustomSpecFromDef === 'function') {
    BIKE_SPECS.__builder_preview__ = _buildCustomSpecFromDef(d);
    bikeCustomizations.__builder_preview__ = {
      fork: d.fork,
      shock: d.shock,
      wheelSize: d.wheelSize,
      rim: d.rim,
      tire: d.tire,
      drivetrain: d.drivetrain,
      brakes: d.brakes,
      dropper: d.dropper,
      paint: d.paint ? Object.assign({}, d.paint) : null
    };
  }
  return '__builder_preview__';
}

function _getPaintObj(targetKey) {
  if (targetKey === '__builder_preview__') {
    const d = _ensureBuilderDraft();
    if (!d.paint) d.paint = { finish: 'gloss', stanchions: 'stock' };
    return d.paint;
  }
  if (!bikeCustomizations[targetKey]) bikeCustomizations[targetKey] = {};
  if (!bikeCustomizations[targetKey].paint) {
    bikeCustomizations[targetKey].paint = { finish: 'gloss', stanchions: 'stock' };
  }
  return bikeCustomizations[targetKey].paint;
}

function _applyPaintChange(targetKey, mutator) {
  if (targetKey === '__builder_preview__') {
    const p = _getPaintObj(targetKey);
    mutator(p);
    syncBuilderPreviewSpec();
  } else {
    const p = _getPaintObj(targetKey);
    mutator(p);
    if (typeof saveGarageStorage === 'function') saveGarageStorage();
    if (typeof isRunning !== 'undefined' && isRunning && tuning.bikeModel === targetKey && typeof Scene3DAdapter !== 'undefined') {
      Scene3DAdapter.bikeRig = null;
    }
  }
  if (typeof renderGarage === 'function') renderGarage();
}

function _applyPartChange(targetKey, field, val, announce = true) {
  if (targetKey === '__builder_preview__') {
    const d = _ensureBuilderDraft();
    d[field] = val;
    if (field === 'rim' && RIM_CATALOG[val] && d.paint) d.paint.rims = RIM_CATALOG[val].color;
    syncBuilderPreviewSpec();
    if (typeof renderGarage === 'function') renderGarage();
    return;
  }
  if (!bikeCustomizations[targetKey]) bikeCustomizations[targetKey] = {};
  bikeCustomizations[targetKey][field] = val;
  if (field === 'rim' && RIM_CATALOG[val] && bikeCustomizations[targetKey].paint) {
    bikeCustomizations[targetKey].paint.rims = RIM_CATALOG[val].color;
  }
  if (typeof saveGarageStorage === 'function') saveGarageStorage();
  if (typeof isRunning !== 'undefined' && isRunning && tuning.bikeModel === targetKey) {
    resetGame(bike ? bike.cx : 120);
  } else if (tuning.bikeModel === targetKey && typeof createBike === 'function') {
    bike = createBike(120);
  }
  if (typeof updateBikeLabels === 'function') updateBikeLabels();
  if (typeof renderGarage === 'function') renderGarage();
  if (announce && typeof showTrickToast === 'function') {
    showTrickToast('PART UPDATED!', 'perfect');
  }
}

function _buildColorRowHtml(label, field, curVal, swatches) {
  const safeVal = (curVal && /^#[0-9a-fA-F]{6}$/.test(curVal)) ? curVal : '#181c24';
  let h = `<div class="paint-row"><span class="paint-row-lbl">${label}</span><div class="paint-row-ctrls">`;
  h += `<input type="color" class="paint-color-input" data-paint-field="${field}" value="${safeVal}" title="Pick custom ${label}" />`;
  h += `<div class="paint-swatches">`;
  (swatches || PAINT_SWATCHES.slice(0, 10)).forEach((hex) => {
    const act = (curVal && curVal.toLowerCase() === hex.toLowerCase()) ? ' active' : '';
    h += `<button type="button" class="paint-swatch${act}" data-paint-swatch="${field}" data-hex="${hex}" style="background:${hex};" title="${hex}"></button>`;
  });
  h += `</div></div></div>`;
  return h;
}

function _bindPaintEvents(container, targetKey) {
  container.querySelectorAll('[data-paint-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pk = btn.dataset.paintPreset;
      const preset = PAINT_PRESETS[pk];
      if (!preset) return;
      _applyPaintChange(targetKey, (p) => {
        Object.keys(p).forEach((k) => delete p[k]);
        Object.assign(p, preset);
      });
      if (targetKey !== '__builder_preview__' && bikeCustomizations[targetKey]) {
        delete bikeCustomizations[targetKey].rim;
        if (typeof saveGarageStorage === 'function') saveGarageStorage();
      }
    });
  });
  const clearBtn = container.querySelector('[data-paint-reset="true"]');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (targetKey === '__builder_preview__') {
        _ensureBuilderDraft().paint = null;
        syncBuilderPreviewSpec();
      } else if (bikeCustomizations[targetKey]) {
        delete bikeCustomizations[targetKey].paint;
        if (typeof saveGarageStorage === 'function') saveGarageStorage();
      }
      renderGarage();
    });
  }
  container.querySelectorAll('[data-paint-swatch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fld = btn.dataset.paintSwatch;
      const hex = btn.dataset.hex;
      _applyPaintChange(targetKey, (p) => { p[fld] = hex; });
    });
  });
  container.querySelectorAll('.paint-color-input[data-paint-field]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const fld = inp.dataset.paintField;
      _applyPaintChange(targetKey, (p) => { p[fld] = inp.value; });
    });
  });
  container.querySelectorAll('[data-paint-finish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      _applyPaintChange(targetKey, (p) => { p.finish = btn.dataset.paintFinish; });
    });
  });
  container.querySelectorAll('[data-paint-stanchion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      _applyPaintChange(targetKey, (p) => { p.stanchions = btn.dataset.paintStanchion; });
    });
  });
}

function renderGaragePaintPanel(detailEl, modelKey, subId = 'presets') {
  const cust = bikeCustomizations[modelKey] || {};
  const paint = cust.paint || {};
  let html = '';

  if (subId === 'presets') {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Real-World MTB Paint Presets</span>` +
      `<button type="button" class="paint-reset-btn" data-paint-reset="true">↺ Factory Stock</button></div>`;
    html += `<div class="paint-preset-grid">`;
    Object.keys(PAINT_PRESETS).forEach((pk) => {
      const pr = PAINT_PRESETS[pk];
      const isAct = paint.frame && paint.frame.toLowerCase() === pr.frame.toLowerCase() && paint.accent === pr.accent && paint.forkLowers === pr.forkLowers;
      html +=
        `<button type="button" class="paint-preset-card${isAct ? ' active' : ''}" data-paint-preset="${pk}">` +
        `<div class="paint-dots">` +
        `<span style="background:${pr.frame}"></span>` +
        `<span style="background:${pr.forkLowers}"></span>` +
        `<span style="background:${pr.accent}"></span>` +
        `<span style="background:${pr.rims}"></span>` +
        `</div>` +
        `<div class="paint-preset-name">${pr.name}</div>` +
        `<div class="paint-preset-brand">${pr.brand} • ${pr.finish}</div>` +
        `</button>`;
    });
    html += `</div>`;
  } else if (subId === 'frame') {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Frame Color, Finish &amp; Linkage</span>` +
      `<button type="button" class="paint-reset-btn" data-paint-reset="true">↺ Factory Stock</button></div>`;
    html += _buildColorRowHtml('Frame', 'frame', paint.frame || '#cc1d22', PAINT_SWATCHES.slice(0, 12));
    html += `<div class="paint-row"><span class="paint-row-lbl">Finish</span><div class="finish-pills">`;
    [['gloss', 'Gloss'], ['matte', 'Matte'], ['metallic', 'Metallic'], ['raw', 'Raw Alloy']].forEach(([v, lbl]) => {
      html += `<button type="button" class="travel-chip${(paint.finish || 'gloss') === v ? ' active' : ''}" data-paint-finish="${v}">${lbl}</button>`;
    });
    html += `</div></div>`;
    html += _buildColorRowHtml('Linkage', 'accent', paint.accent || '#111827', PAINT_SWATCHES.slice(0, 12));
  } else {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Component Colors</span>` +
      `<button type="button" class="paint-reset-btn" data-paint-reset="true">↺ Factory Stock</button></div>`;
    html += _buildColorRowHtml('Fork Lowers', 'forkLowers', paint.forkLowers || '#141820', ['#141820', '#f97316', '#dc2626', '#cbd5e1', '#eab308', '#38bdf8', '#16a34a', '#ec4899']);
    html += `<div class="paint-row"><span class="paint-row-lbl">Stanchions</span><div class="finish-pills">`;
    [['stock', 'Stock'], ['kashima', 'Kashima'], ['black', 'Black'], ['chrome', 'Chrome']].forEach(([v, lbl]) => {
      html += `<button type="button" class="travel-chip${(paint.stanchions || 'stock') === v ? ' active' : ''}" data-paint-stanchion="${v}">${lbl}</button>`;
    });
    html += `</div></div>`;
    html += _buildColorRowHtml('Rear Shock', 'shock', paint.shock || '#eab308', ['#111827', '#eab308', '#f97316', '#dc2626', '#a3e635', '#ec4899', '#06b6d4', '#cbd5e1']);
    html += _buildColorRowHtml('Rims / Hubs', 'rims', paint.rims || '#181c24', ['#181c24', '#cbd5e1', '#eab308', '#b45309', '#ec4899', '#06b6d4', '#dc2626', '#84cc16']);
    html += _buildColorRowHtml('Bars / Stem', 'bars', paint.bars || '#181c24', ['#181c24', '#cbd5e1', '#eab308', '#dc2626', '#06b6d4', '#f97316', '#ec4899', '#84cc16']);
    html += _buildColorRowHtml('Grips', 'grips', paint.grips || '#141820', ['#141820', '#ec4899', '#f97316', '#dc2626', '#eab308', '#06b6d4', '#84cc16', '#7c3aed']);
    html += _buildColorRowHtml('Saddle', 'saddle', paint.saddle || '#181c22', ['#181c22', '#9a3412', '#dc2626', '#06b6d4', '#ec4899', '#cbd5e1', '#eab308', '#0f5132']);
    html += _buildColorRowHtml('Pedals', 'pedals', paint.pedals || '#1f2937', ['#1f2937', '#eab308', '#dc2626', '#06b6d4', '#ec4899', '#f97316', '#84cc16', '#cbd5e1']);
  }

  detailEl.innerHTML = html;
  _bindPaintEvents(detailEl, modelKey);
}

function renderGarageWheelsPanel(detailEl, modelKey, subId = 'rims') {
  const cust = bikeCustomizations[modelKey] || {};
  let html = '';
  if (subId === 'rims') {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Wheel Size</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(WHEEL_CATALOG).forEach((id) => {
      const w = WHEEL_CATALOG[id];
      const act = (cust.wheelSize || '') === id;
      html += `<button type="button" class="part-card${act ? ' selected equipped' : ''}" data-pick-wheel="${id}">` +
        `<span class="part-name">${w.label}</span><span class="part-meta">Agility ${w.agilityMul >= 1 ? '+' : ''}${Math.round((w.agilityMul - 1) * 100)}%</span></button>`;
    });
    html += `</div><div class="garage-detail-head" style="margin-top:8px;"><span class="garage-detail-title">Rim &amp; Hub Finish</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(RIM_CATALOG).forEach((id) => {
      const rm = RIM_CATALOG[id];
      const act = (cust.rim || '') === id;
      html += `<button type="button" class="part-card${act ? ' selected equipped' : ''}" data-pick-rim="${id}">` +
        `<span class="rim-chip-dot" style="background:${rm.color}"></span><span class="part-name">${rm.name}</span></button>`;
    });
    html += `</div>`;
  } else {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Tire Casing &amp; Sidewall</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(TIRE_CATALOG).forEach((id) => {
      const t = TIRE_CATALOG[id];
      const act = (cust.tire || 'tire_dh') === id;
      html += `<button type="button" class="part-card${act ? ' selected equipped' : ''}" data-pick-tire="${id}">` +
        `<span class="part-name">${t.name}</span><span class="part-meta">${t.desc}</span></button>`;
    });
    html += `</div>`;
  }
  detailEl.innerHTML = html;
  detailEl.querySelectorAll('[data-pick-wheel]').forEach((b) => b.addEventListener('click', () => _applyPartChange(modelKey, 'wheelSize', b.dataset.pickWheel)));
  detailEl.querySelectorAll('[data-pick-rim]').forEach((b) => b.addEventListener('click', () => _applyPartChange(modelKey, 'rim', b.dataset.pickRim)));
  detailEl.querySelectorAll('[data-pick-tire]').forEach((b) => b.addEventListener('click', () => _applyPartChange(modelKey, 'tire', b.dataset.pickTire)));
}

function renderGarageCockpitPanel(detailEl, modelKey, subId = 'bars') {
  const cust = bikeCustomizations[modelKey] || {};
  const paint = cust.paint || {};
  let html = '';
  if (subId === 'bars') {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Bars &amp; Stem Finish</span></div>`;
    html += _buildColorRowHtml('Bars / Stem', 'bars', paint.bars || '#181c24', PAINT_SWATCHES.slice(0, 12));
    html += _buildColorRowHtml('Linkage / Cap', 'accent', paint.accent || '#111827', PAINT_SWATCHES.slice(0, 12));
  } else {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Grips, Saddle &amp; Pedals</span></div>`;
    html += _buildColorRowHtml('Lock-On Grips', 'grips', paint.grips || '#141820', PAINT_SWATCHES.slice(0, 12));
    html += _buildColorRowHtml('Saddle', 'saddle', paint.saddle || '#181c22', ['#181c22', '#9a3412', '#dc2626', '#06b6d4', '#ec4899', '#cbd5e1', '#eab308', '#0f5132']);
    html += _buildColorRowHtml('Flat Pedals', 'pedals', paint.pedals || '#1f2937', PAINT_SWATCHES.slice(0, 12));
  }
  detailEl.innerHTML = html;
  _bindPaintEvents(detailEl, modelKey);
}

function renderGaragePartCatalogPanel(detailEl, modelKey, kind) {
  const cust = bikeCustomizations[modelKey] || {};
  const cat = kind === 'drivetrain' ? DRIVETRAIN_CATALOG : (kind === 'brakes' ? BRAKE_CATALOG : DROPPER_CATALOG);
  const title = kind === 'drivetrain' ? 'Drivetrain & Cassette' : (kind === 'brakes' ? 'Hydraulic Brakes' : 'Dropper / Seatpost');
  let html = `<div class="garage-detail-head"><span class="garage-detail-title">${title}</span></div><div class="part-grid compact-part-grid">`;
  Object.keys(cat).forEach((id) => {
    const item = cat[id];
    const act = cust[kind] === id;
    const meta = kind === 'drivetrain' ? `${item.gearsText} • ${item.chainringT}T` : item.desc;
    html += `<button type="button" class="part-card${act ? ' selected equipped' : ''}" data-pick-part="${id}">` +
      `<span class="part-name">${item.brand ? `${item.brand} ` : ''}${item.name}</span><span class="part-meta">${meta}</span></button>`;
  });
  html += `</div>`;
  detailEl.innerHTML = html;
  detailEl.querySelectorAll('[data-pick-part]').forEach((b) => b.addEventListener('click', () => _applyPartChange(modelKey, kind, b.dataset.pickPart)));
}

function renderGarageBuilderPanel(detailEl, subId = 'frame') {
  const d = _ensureBuilderDraft();
  const baseSpec = BIKE_SPECS[d.baseModel] || BIKE_SPECS.v10;
  const isHardtail = baseSpec.suspension === 'Hardtail';
  syncBuilderPreviewSpec();

  let html = '';
  if (subId === 'frame') {
    html += `<div class="builder-name-row"><label for="builder-bike-name">Build Name</label>` +
      `<input id="builder-bike-name" type="text" maxlength="26" value="${String(d.name || '').replace(/"/g, '&quot;')}" placeholder="Custom Shredder" /></div>`;
    html += `<div class="part-grid builder-frame-grid">`;
    getSortedBikeKeys(false).forEach((k) => {
      const s = BIKE_SPECS[k];
      const act = d.baseModel === k;
      html += `<button type="button" class="part-card${act ? ' selected equipped' : ''}" data-b-frame="${k}">` +
        `<span class="part-brand">${s.brand} • ${s.type}</span>` +
        `<span class="part-name">${s.name}</span>` +
        `<span class="part-meta">${s.suspension} • ${s.travelText}</span></button>`;
    });
    html += `</div>`;
  } else if (subId === 'susp') {
    const fAll = getSortedCatalogKeys(FORK_CATALOG);
    const fKeys = fAll.filter((id) => _forkMatchesTravel(FORK_CATALOG[id], builderForkFilter));
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Fork (${FORK_CATALOG[d.fork] ? FORK_CATALOG[d.fork].name : ''})</span></div>`;
    html += `<div class="fork-travel-filters">`;
    [['all', `All`], ['xc', '80–120'], ['trail', '130–150'], ['enduro', '160–180'], ['dh', '200+']].forEach(([v, l]) => {
      html += `<button type="button" class="travel-chip${builderForkFilter === v ? ' active' : ''}" data-bf-filter="${v}">${l}</button>`;
    });
    html += `</div><div class="part-grid compact-part-grid">`;
    fKeys.forEach((id) => {
      const f = FORK_CATALOG[id];
      html += `<button type="button" class="part-card${d.fork === id ? ' selected equipped' : ''}" data-b-fork="${id}">` +
        `<span class="part-brand">${f.brand}</span><span class="part-name">${f.name}</span><span class="part-meta">${f.travelMm}mm</span></button>`;
    });
    html += `</div>`;
    if (isHardtail) {
      html += `<div class="hardtail-notice" style="margin-top:6px;"><strong>Hardtail Frame</strong> — no rear shock mount on ${baseSpec.name}.</div>`;
    } else {
      const sAll = getSortedCatalogKeys(SHOCK_CATALOG);
      const sKeys = sAll.filter((id) => _shockMatchesTravel(SHOCK_CATALOG[id], builderShockFilter));
      html += `<div class="garage-detail-head" style="margin-top:6px;"><span class="garage-detail-title">Rear Shock</span></div>`;
      html += `<div class="fork-travel-filters">`;
      [['all', 'All'], ['xc', '100–120'], ['trail', '130–150'], ['enduro', '160–180'], ['dh', '200+'], ['fr', '250+']].forEach(([v, l]) => {
        html += `<button type="button" class="travel-chip${builderShockFilter === v ? ' active' : ''}" data-bs-filter="${v}">${l}</button>`;
      });
      html += `</div><div class="part-grid compact-part-grid">`;
      sKeys.forEach((id) => {
        const s = SHOCK_CATALOG[id];
        html += `<button type="button" class="part-card${d.shock === id ? ' selected equipped' : ''}" data-b-shock="${id}">` +
          `<span class="part-brand">${s.brand}</span><span class="part-name">${s.name}</span><span class="part-meta">${s.travelMm}mm ${s.style}</span></button>`;
      });
      html += `</div>`;
    }
  } else if (subId === 'wheels') {
    detailEl.innerHTML = '';
    renderGarageWheelsPanel(detailEl, '__builder_preview__', 'rims');
    const tireWrap = document.createElement('div');
    tireWrap.style.marginTop = '8px';
    renderGarageWheelsPanel(tireWrap, '__builder_preview__', 'tires');
    detailEl.appendChild(tireWrap);
    _appendBuilderActionBar(detailEl);
    return;
  } else if (subId === 'comps') {
    html += `<div class="garage-detail-head"><span class="garage-detail-title">Drivetrain</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(DRIVETRAIN_CATALOG).forEach((id) => {
      const it = DRIVETRAIN_CATALOG[id];
      html += `<button type="button" class="part-card${d.drivetrain === id ? ' selected equipped' : ''}" data-b-dt="${id}">` +
        `<span class="part-name">${it.brand} ${it.name}</span><span class="part-meta">${it.gearsText}</span></button>`;
    });
    html += `</div><div class="garage-detail-head" style="margin-top:6px;"><span class="garage-detail-title">Brakes</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(BRAKE_CATALOG).forEach((id) => {
      const it = BRAKE_CATALOG[id];
      html += `<button type="button" class="part-card${d.brakes === id ? ' selected equipped' : ''}" data-b-brk="${id}">` +
        `<span class="part-name">${it.name}</span></button>`;
    });
    html += `</div><div class="garage-detail-head" style="margin-top:6px;"><span class="garage-detail-title">Seatpost / Dropper</span></div><div class="part-grid compact-part-grid">`;
    Object.keys(DROPPER_CATALOG).forEach((id) => {
      const it = DROPPER_CATALOG[id];
      html += `<button type="button" class="part-card${d.dropper === id ? ' selected equipped' : ''}" data-b-drop="${id}">` +
        `<span class="part-name">${it.name}</span></button>`;
    });
    html += `</div>`;
  } else {
    // Paint step inside builder
    detailEl.innerHTML = '';
    const pWrap = document.createElement('div');
    renderGaragePaintPanel(pWrap, '__builder_preview__', 'presets');
    const fWrap = document.createElement('div');
    fWrap.style.marginTop = '8px';
    renderGaragePaintPanel(fWrap, '__builder_preview__', 'frame');
    detailEl.appendChild(pWrap);
    detailEl.appendChild(fWrap);
    _appendBuilderActionBar(detailEl);
    return;
  }

  detailEl.innerHTML = html;

  const nameInp = document.getElementById('builder-bike-name');
  if (nameInp) {
    nameInp.addEventListener('input', () => { d.name = nameInp.value; syncBuilderPreviewSpec(); });
  }
  detailEl.querySelectorAll('[data-b-frame]').forEach((b) => b.addEventListener('click', () => {
    d.baseModel = b.dataset.bFrame;
    const bs = BIKE_SPECS[d.baseModel];
    if (bs) {
      d.fork = bs.defaultFork || 'fox40';
      d.shock = bs.suspension === 'Hardtail' ? null : (bs.defaultShock || 'fox_dhx2');
    }
    syncBuilderPreviewSpec();
    renderGarage();
  }));
  detailEl.querySelectorAll('[data-bf-filter]').forEach((b) => b.addEventListener('click', () => { builderForkFilter = b.dataset.bfFilter; renderGarage(); }));
  detailEl.querySelectorAll('[data-bs-filter]').forEach((b) => b.addEventListener('click', () => { builderShockFilter = b.dataset.bsFilter; renderGarage(); }));
  detailEl.querySelectorAll('[data-b-fork]').forEach((b) => b.addEventListener('click', () => { d.fork = b.dataset.bFork; syncBuilderPreviewSpec(); renderGarage(); }));
  detailEl.querySelectorAll('[data-b-shock]').forEach((b) => b.addEventListener('click', () => { d.shock = b.dataset.bShock; syncBuilderPreviewSpec(); renderGarage(); }));
  detailEl.querySelectorAll('[data-b-dt]').forEach((b) => b.addEventListener('click', () => { d.drivetrain = b.dataset.bDt; syncBuilderPreviewSpec(); renderGarage(); }));
  detailEl.querySelectorAll('[data-b-brk]').forEach((b) => b.addEventListener('click', () => { d.brakes = b.dataset.bBrk; syncBuilderPreviewSpec(); renderGarage(); }));
  detailEl.querySelectorAll('[data-b-drop]').forEach((b) => b.addEventListener('click', () => { d.dropper = b.dataset.bDrop; syncBuilderPreviewSpec(); renderGarage(); }));

  _appendBuilderActionBar(detailEl);
}

function _appendBuilderActionBar(detailEl) {
  const bar = document.createElement('div');
  bar.className = 'builder-action-bar';
  bar.innerHTML =
    `<button type="button" class="install-btn" id="btn-builder-random">🎲 Randomize</button>` +
    `<button type="button" class="install-btn quick" id="btn-builder-save">💾 Save Build</button>` +
    `<button type="button" class="install-btn manual" id="btn-builder-ride">🏁 Save &amp; Ride</button>`;
  detailEl.appendChild(bar);

  const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const btnRand = bar.querySelector('#btn-builder-random');
  if (btnRand) btnRand.addEventListener('click', () => {
    const d = _ensureBuilderDraft();
    const frameKey = pickRand(getSortedBikeKeys(false));
    const bs = BIKE_SPECS[frameKey];
    const presetKey = pickRand(Object.keys(PAINT_PRESETS));
    d.baseModel = frameKey;
    d.fork = pickRand(Object.keys(FORK_CATALOG));
    d.shock = bs.suspension === 'Hardtail' ? null : pickRand(Object.keys(SHOCK_CATALOG));
    d.wheelSize = pickRand(Object.keys(WHEEL_CATALOG));
    d.rim = pickRand(Object.keys(RIM_CATALOG));
    d.tire = pickRand(Object.keys(TIRE_CATALOG));
    d.drivetrain = pickRand(Object.keys(DRIVETRAIN_CATALOG));
    d.brakes = pickRand(Object.keys(BRAKE_CATALOG));
    d.dropper = pickRand(Object.keys(DROPPER_CATALOG));
    d.paint = Object.assign({}, PAINT_PRESETS[presetKey]);
    d.name = `${bs.shortName} ${PAINT_PRESETS[presetKey].name.split(' ')[0]}`.slice(0, 24);
    syncBuilderPreviewSpec();
    renderGarage();
  });

  const doSave = (rideNow) => {
    const d = _ensureBuilderDraft();
    const key = registerCustomBike(d);
    if (typeof selectBike === 'function') selectBike(key);
    if (typeof showTrickToast === 'function') showTrickToast(`SAVED "${BIKE_SPECS[key].name.toUpperCase()}"!`, 'perfect');
    if (rideNow) {
      if (typeof hideAllOverlays === 'function') hideAllOverlays();
      const so = document.getElementById('start-overlay');
      if (so) so.classList.remove('hidden');
      if (typeof setMenuTab === 'function') setMenuTab('maps');
      if (typeof updateMenuSummary === 'function') updateMenuSummary();
    } else {
      garageActiveTab = 'components';
      garageActiveSub = 'suspension';
      renderGarage();
    }
  };
  const btnSave = bar.querySelector('#btn-builder-save');
  if (btnSave) btnSave.addEventListener('click', () => doSave(false));
  const btnRide = bar.querySelector('#btn-builder-ride');
  if (btnRide) btnRide.addEventListener('click', () => doSave(true));
}
