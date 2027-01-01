// =========================================================================
// 5. DUAL-SUSPENSION BIKE PHYSICS ENGINE
// =========================================================================
function hasDropperPost(model) {
  return (
    model === 'capra' || model === 'capra_legacy' ||
    model === 'coop33' || model === 'coop33_legacy' ||
    model === 'metasx' || model === 'metasx_legacy' ||
    model === 'tyee' || model === 'tyee_legacy' ||
    model === 'habit3' || model === 'nomad' || model === 'grimdonut' || model === 'torque'
  );
}

function createBike(startX = 120) {
  const safeX = (typeof startX === 'number' && Number.isFinite(startX)) ? startX : 120;
  const groundY = Math.min(
    getTerrainHeight(safeX - 75),
    getTerrainHeight(safeX),
    getTerrainHeight(safeX + 75)
  );
  const model = tuning.bikeModel;
  const spec = BIKE_SPECS[model] || BIKE_SPECS.v10;
  const isMonster = model === 'monster' || model === 'monster_legacy';
  const isCapra = model === 'capra' || model === 'capra_legacy';
  const isTrickshot = model === 'trickshot' || model === 'trickshot_legacy';
  const isCoop = model === 'coop' || model === 'coop_legacy';
  const isCityOne = model === 'cityone' || model === 'cityone_legacy';
  const isCoop33 = model === 'coop33' || model === 'coop33_legacy';
  const isHabit3 = model === 'habit3';
  const isNomad = model === 'nomad';
  const isGrimDonut = model === 'grimdonut';
  const isSender = model === 'sender';
  const isTorque = model === 'torque';
  const isTues = model === 'tues';
  const isMetaSx = model === 'metasx' || model === 'metasx_legacy';
  const isTyee = model === 'tyee' || model === 'tyee_legacy';
  const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(model) : null;
  const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(model) : null;

  const extraForkLift = (forkSpec && forkSpec.frontRest > 118) ? 14 : (forkSpec && forkSpec.frontRest > 106) ? 6 : 0;
  const cx = safeX;
  const cy = groundY - (isMonster ? 88 : isTrickshot ? 66 : isCityOne ? 68 : isCoop ? 70 : (isCoop33 || isHabit3) ? 72 : (isMetaSx || isTyee || isNomad || isGrimDonut || isSender || isTorque || isTues) ? 74 : 74) - extraForkLift;

  // Front fork strut angle (Grim Donut V2: 57° super-slack!, DH/Sender/Tues: 63°, Nomad/Torque: 63.5°, Capra/META SX/Tyee Enduro: 64.5°, Habit 3/Co-op Trail: 65.5–66°, Co-op XC: 68°, Trickshot DJ: 69°, CityOne E-Bike: 69.5°)
  const fDx = isGrimDonut ? 10.4 : isCityOne ? 6.0 : isTrickshot ? 6.2 : isCoop ? 6.5 : (isCoop33 || isHabit3) ? 7.2 : (isNomad || isTorque) ? 8.0 : (isCapra || isMetaSx || isTyee) ? 7.4 : 8.4;
  const fDirLen = Math.hypot(fDx, 16);
  const frontDirX = fDx / fDirLen;
  const frontDirY = 16 / fDirLen;

  // Rear suspension strut (slight rearward axle path so square-edge bumps feed smoothly into the shock!)
  const rDirLen = Math.hypot(0.12, 0.993);
  let rearDirX = 0.12 / rDirLen;
  let rearDirY = 0.993 / rDirLen;

  // Full usable stanchion travel calibrated 1:1 to scaled 3D GLB forks (leaves ~1.6cm bottom-out bumper below crown!)
  let frontMountX = 28, frontMountY = -56, frontRest = 108, frontTravel = 23.0, frontMm = 200;
  let rearMountX = -72, rearMountY = -18, rearRest = 61.5, rearTravel = 21, rearMm = 200;
  let frontRadius = 40, rearRadius = 35.5;
  let bikeMass = 18.4;
  let fSpring = 2160, rSpring = 2450, fComp = 76, rComp = 82, fReb = 126, rReb = 132;

  if (model === 'v10') {
    // Santa Cruz V10 8: 29"/27.5" Mullet DH rig, 18.4 kg feel
    bikeMass = 18.4;
    rearRest = 61.5;
    rearTravel = 21;
    rSpring = 2450;
    rComp = 82;
    rReb = 132;
  } else if (model === 'commencal' || model === 'commencal_legacy') {
    // True High Virtual Pivot (HVP) deep plush 200mm+ World Cup rear travel
    bikeMass = 18.4;
    const commDirLen = Math.hypot(0.16, 0.987);
    rearDirX = 0.16 / commDirLen;
    rearDirY = 0.987 / commDirLen;
    rearMountX = -84.0;
    rearMountY = -17.5;
    rearRest = 64.5;
    rearTravel = 26.5;
    rSpring = 2160;
    rComp = 76;
    rReb = 128;
  } else if (isSender) {
    // Canyon Sender CFR: 18.0 kg 29"/27.5" mullet high-pivot DH coil race sled
    bikeMass = 18.0;
    frontMountX = 28; frontMountY = -56; frontRest = 108; frontTravel = 23.0; frontMm = 200;
    rearMountX = -72; rearMountY = -18; rearRest = 62.5; rearTravel = 22.5; rearMm = 200;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2160; rSpring = 2360; fComp = 78; rComp = 80; fReb = 128; rReb = 132;
  } else if (isTorque) {
    // Canyon Torque CF 7: 16.0 kg 29"/27.5" mullet 170mm freeride/enduro carbon bike
    bikeMass = 16.0;
    frontMountX = 32; frontMountY = -48; frontRest = 96; frontTravel = 19.6; frontMm = 170;
    rearMountX = -70; rearMountY = -16; rearRest = 56.5; rearTravel = 19.5; rearMm = 170;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2420; rSpring = 2680; fComp = 84; rComp = 86; fReb = 134; rReb = 136;
  } else if (isTues) {
    // YT Tues Core 4: 17.8 kg 29"/27.5" mullet 200mm V4L DH machine
    bikeMass = 17.8;
    frontMountX = 28; frontMountY = -56; frontRest = 108; frontTravel = 23.0; frontMm = 200;
    rearMountX = -72; rearMountY = -18; rearRest = 62.5; rearTravel = 22.5; rearMm = 200;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2160; rSpring = 2380; fComp = 78; rComp = 80; fReb = 128; rReb = 132;
  } else if (isMonster) {
    bikeMass = 21.5;
    frontMountX = 26; frontMountY = -64; frontRest = 132; frontTravel = 42.0; frontMm = 400;
    rearMountX = -72; rearMountY = -34; rearRest = 85.5; rearTravel = 38; rearMm = 380;
    fSpring = 1400; rSpring = 1540; fComp = 82; rComp = 88; fReb = 118; rReb = 124;
  } else if (isCapra) {
    bikeMass = 16.4;
    frontMountX = 32; frontMountY = -48; frontRest = 96; frontTravel = 22.4; frontMm = 170;
    rearMountX = -68; rearMountY = -15; rearRest = 55.5; rearTravel = 18; rearMm = 170;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2420; rSpring = 2820; fComp = 83; rComp = 88; fReb = 132; rReb = 136;
  } else if (isTrickshot) {
    // Compact 26" Dirt Jumper: visibly smaller wheels & nimble 11.8 kg chassis!
    bikeMass = 11.8;
    frontMountX = 28; frontMountY = -39; frontRest = 74; frontTravel = 13.8; frontMm = 100;
    rearMountX = -54; rearMountY = 20; rearRest = 10; rearTravel = 4; rearMm = 0;
    frontRadius = 29.5; rearRadius = 29.5;
    fSpring = 3880; rSpring = 1850; fComp = 112; rComp = 320; fReb = 152; rReb = 540;
  } else if (isCityOne) {
    // Qlife CityOne 2.0: heavy 22.8 kg commuter e-bike with compact 26" wheels
    bikeMass = 22.8;
    frontMountX = 32; frontMountY = -44; frontRest = 82; frontTravel = 9.5; frontMm = 80;
    rearMountX = -64; rearMountY = 21; rearRest = 10; rearTravel = 4; rearMm = 0;
    frontRadius = 31; rearRadius = 31;
    fSpring = 4850; rSpring = 1850; fComp = 122; rComp = 320; fReb = 145; rReb = 540;
  } else if (isCoop) {
    // Co-op DRT 1.1 (2024): nimble 13.6 kg 27.5" XC hardtail
    bikeMass = 13.6;
    frontMountX = 32; frontMountY = -46; frontRest = 84; frontTravel = 13.0; frontMm = 100;
    rearMountX = -64; rearMountY = 21; rearRest = 10; rearTravel = 4; rearMm = 0;
    frontRadius = 35.5; rearRadius = 35.5;
    fSpring = 4650; rSpring = 1850; fComp = 125; rComp = 320; fReb = 148; rReb = 540;
  } else if (isHabit3) {
    // Cannondale Habit 3 (2025): 14.8 kg full 29er trail bike (140/130mm Horst-link)
    bikeMass = 14.8;
    frontMountX = 32; frontMountY = -45; frontRest = 90; frontTravel = 17.2; frontMm = 140;
    rearMountX = -68; rearMountY = -14; rearRest = 50; rearTravel = 14; rearMm = 130;
    frontRadius = 40; rearRadius = 40;
    fSpring = 2820; rSpring = 3420; fComp = 90; rComp = 94; fReb = 140; rReb = 144;
  } else if (isNomad) {
    // Santa Cruz Nomad MX: 15.9 kg 29"/27.5" mullet enduro with plush, deep lower-link 170mm VPP!
    bikeMass = 15.9;
    frontMountX = 32; frontMountY = -48; frontRest = 96; frontTravel = 22.4; frontMm = 170;
    rearMountX = -70; rearMountY = -16; rearRest = 58.0; rearTravel = 20.5; rearMm = 170;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2420; rSpring = 2620; fComp = 84; rComp = 84; fReb = 134; rReb = 134;
  } else if (isGrimDonut) {
    // Pinkbike Grim Donut V2: 17.6 kg 57° super-slack full 29er DH sled (level axle heights + smooth 57° damping!)
    bikeMass = 17.6;
    frontMountX = 26; frontMountY = -48; frontRest = 108; frontTravel = 23.0; frontMm = 200;
    rearMountX = -72; rearMountY = -18; rearRest = 61.5; rearTravel = 21.0; rearMm = 200;
    frontRadius = 40; rearRadius = 40;
    fSpring = 2050; rSpring = 2380; fComp = 92; rComp = 92; fReb = 144; rReb = 144;
  } else if (isCoop33) {
    // Co-op DRT 3.3 (2024): 15.0 kg full 29er trail bike
    bikeMass = 15.0;
    frontMountX = 32; frontMountY = -45; frontRest = 90; frontTravel = 17.2; frontMm = 140;
    rearMountX = -68; rearMountY = -14; rearRest = 50; rearTravel = 14; rearMm = 130;
    frontRadius = 40; rearRadius = 40;
    fSpring = 2780; rSpring = 3480; fComp = 89; rComp = 94; fReb = 140; rReb = 144;
  } else if (isMetaSx) {
    // Commencal META SX V5: 16.4 kg 29"/27.5" mullet enduro
    bikeMass = 16.4;
    frontMountX = 32; frontMountY = -47; frontRest = 96; frontTravel = 22.4; frontMm = 170;
    rearMountX = -70; rearMountY = -16; rearRest = 55.5; rearTravel = 17.5; rearMm = 165;
    frontRadius = 40; rearRadius = 35.5;
    fSpring = 2420; rSpring = 2900; fComp = 83; rComp = 88; fReb = 132; rReb = 136;
  } else if (isTyee) {
    // Propain Tyee 6 AL: 16.4 kg full 29er enduro
    bikeMass = 16.4;
    frontMountX = 32; frontMountY = -47; frontRest = 96; frontTravel = 23.0; frontMm = 170;
    rearMountX = -69; rearMountY = -15; rearRest = 52; rearTravel = 17; rearMm = 160;
    frontRadius = 40; rearRadius = 40;
    fSpring = 2420; rSpring = 2980; fComp = 85; rComp = 90; fReb = 134; rReb = 138;
  }

  const stockRearMm = rearMm;
  // Apply custom installed Garage fork & rear shock overrides (including Monster 400mm & travel-driven rear-triangle extension!)
  if (forkSpec) {
    frontRest = isTrickshot && forkSpec.id === 'bomber_dj' ? 74 : forkSpec.frontRest;
    frontMm = forkSpec.travelMm;
    // Calibrate physics fork travel proportionally to millimeter spec (80mm->9.2px .. 170mm->19.6px .. 200mm->23.0px .. 400mm->42.0px)
    frontTravel = (isTrickshot && forkSpec.id === 'bomber_dj')
      ? 13.8
      : Math.max(9.0, Math.min(42.0, frontMm * 0.115));
    fSpring = forkSpec.fSpring;
    fComp = forkSpec.fComp * (isGrimDonut ? 1.15 : 1.0);
    fReb = forkSpec.fReb * (isGrimDonut ? 1.10 : 1.0);
  }
  if (shockSpec && rearMm > 0) {
    const targetMm = shockSpec.travelMm || stockRearMm;
    const deltaMm = targetMm - stockRearMm;
    rearMm = targetMm;
    const commMul = (model === 'commencal' || model === 'commencal_legacy') ? 1.24 : 1.0;
    rearTravel = Math.max(9.5, Math.min(40.0, targetMm * 0.105 * commMul));
    // Longer-travel shock extends rear triangle downward; shorter-travel shock tucks it upward!
    rearRest = Math.max(40.0, Math.min(92.0, rearRest + deltaMm * 0.105));
    const travelSpringRatio = Math.max(0.45, Math.min(1.85, stockRearMm / Math.max(80, targetMm)));
    rSpring = Math.round(rSpring * travelSpringRatio * (shockSpec.rSpringMul || 1.0));
    rComp = Math.round(rComp * (shockSpec.rCompMul || 1.0));
    rReb = Math.round(rReb * (shockSpec.rRebMul || 1.0));
  }

  // Scale suspension springs & dampers proportionally to per-bike weight and heavier gravity (1140 px/s²)
  const gravRatio = 1140 / 940;
  const weightScale = (bikeMass / 15.0) * gravRatio;
  const dampScale = (bikeMass / 15.0) * Math.sqrt(gravRatio);
  fSpring *= weightScale;
  rSpring *= weightScale;
  fComp *= dampScale;
  rComp *= dampScale;
  fReb *= dampScale;
  rReb *= dampScale;

  const frontWheelMass = 0.85 + Math.max(0, frontRadius - 28) * 0.032;
  const rearWheelMass = 0.85 + Math.max(0, rearRadius - 28) * 0.032;

  const initSagF = isCoop ? 0.11 : isCityOne ? 0.12 : isTrickshot ? 0.14 : 0.22;
  const initSagR = (isTrickshot || isCoop || isCityOne) ? 0.10 : 0.22;
  const cassette = spec.cassette || [25, 21, 19, 17, 15, 13, 11];
  const gearIndex = Math.min(spec.startGear || 0, cassette.length - 1);

  return {
    cx, cy, cvx: 0, cvy: 0, ca: 0, cva: 0,
    mass: bikeMass,
    inertia: spec.inertia,
    airPitchMul: spec.airPitchMul,
    hopMul: spec.hopMul,
    pedalMul: spec.pedalMul,
    manualMul: spec.manualMul || 1.0,
    chainringT: spec.chainringT || 36,
    cassette,
    gearIndex,
    displayCogT: cassette[gearIndex],
    shiftCooldown: 0,
    shiftFlash: 0,
    crankAngle: 0.08,
    crankAngVel: 0,
    cadenceRpm: 0,
    derCageSwing: 0,
    hopCooldown: 0,
    hopPreloadTimer: 0,
    manualGrace: 0,
    manualRamp: 0,
    whipAngle: 0,
    whipVel: 0,
    whipPeak: 0,
    whipHoldDir: 0,
    whipHoldTime: 0,
    frontTravelMm: frontMm,
    rearTravelMm: rearMm,
    stockRearMm: stockRearMm,
    forkFlexing: false,
    forkFlexTimer: 0,
    forkFlexDur: 0.085,
    forkFlexAmt: 0,
    forkSnapData: null,
    forkSnapped: false,
    detachedFront: null,
    // RockShox 35 Gold RL permanent damper cavitation (accumulates on hard hits, persists until Reset!)
    forkId: forkSpec ? forkSpec.id : null,
    forkCavitated: false,
    forkCavitationDmg: 0,
    forkCavHitCooldown: 0,
    forkCavSquishCooldown: 0,
    prevFrontCompCav: initSagF,
    // Qlife CityOne 2.0: 5% chance of battery explosion every time you press throttle/pedal!
    isCityOneBike: isCityOne,
    wasPedaling: false,
    batteryExploded: false,
    loop: { active: false, feat: null, accum: 0, lastAngle: 0, completedIds: new Set() },
    rider: {
      standBlend: isTrickshot ? 0.85 : 0.0,
      dropperDrop: 0.0,
      hipOffsetY: 0.0,
      hipVelY: 0.0,
      armOffsetY: 0.0,
      armVelY: 0.0,
      hipOffsetX: 0.0,
      hipVelX: 0.0,
      torsoSepAngle: 0.0,
      torsoSepVel: 0.0,
      bumpAlert: 0.0,
      prevLocalUpVel: 0.0,
      prevFrontComp: initSagF,
      prevRearComp: initSagR,
      prevCa: 0.0
    },
    trick: {
      active: null,
      t: 0,
      dur: 0.6,
      completed: [],
      comboPts: 0
    },
    _frontLandImpact: 0,
    _frontLandRel: 0,
    crashRoll: 0,
    crashYaw: 0,
    crashRollVel: 0,
    crashYawVel: 0,
    crashZ: 0,
    crashVz: 0,
    crashSide: 1,
    crashFallAngle: 1.45,
    crashLayDrop: 0,
    front: {
      x: cx + frontMountX + frontDirX * (frontRest - frontTravel * initSagF),
      y: cy + frontMountY + frontDirY * (frontRest - frontTravel * initSagF),
      vx: 0, vy: 0, mass: frontWheelMass, radius: frontRadius, spin: 0, angularVel: 0,
      mountX: frontMountX, mountY: frontMountY,
      dirX: frontDirX, dirY: frontDirY,
      restLen: frontRest, minLen: frontRest - frontTravel, maxLen: frontRest,
      kSpring: fSpring, cComp: fComp, cReb: fReb,
      grounded: false, compressionPct: initSagF, bottomOutFlash: 0, maxCompPct: initSagF
    },
    rear: {
      x: cx + rearMountX + rearDirX * (rearRest - rearTravel * initSagR),
      y: cy + rearMountY + rearDirY * (rearRest - rearTravel * initSagR),
      vx: 0, vy: 0, mass: rearWheelMass, radius: rearRadius, spin: 0, angularVel: 0,
      mountX: rearMountX, mountY: rearMountY,
      dirX: rearDirX, dirY: rearDirY,
      restLen: rearRest, minLen: rearRest - rearTravel, maxLen: rearRest,
      kSpring: rSpring, cComp: rComp, cReb: rReb,
      isHardtail: (rearMm === 0),
      grounded: false, compressionPct: initSagR, bottomOutFlash: 0, maxCompPct: initSagR
    }
  };
}

function localToWorld(b, lx, ly) {
  const c = Math.cos(b.ca);
  const s = Math.sin(b.ca);
  return {
    x: b.cx + lx * c - ly * s,
    y: b.cy + lx * s + ly * c
  };
}

function lockWheelToRail(b, w, postContact = false) {
  const c = Math.cos(b.ca);
  const s = Math.sin(b.ca);
  const mx = b.cx + w.mountX * c - w.mountY * s;
  const my = b.cy + w.mountX * s + w.mountY * c;
  const ax = w.dirX * c - w.dirY * s;
  const ay = w.dirX * s + w.dirY * c;
  const px = -ay;
  const py = ax;

  const dx = w.x - mx;
  const dy = w.y - my;
  const perpErr = dx * px + dy * py;

  // Rigidly lock wheel to fork/swingarm rail using inverse-mass split (zero head-tube flex)
  const invW = 1 / w.mass;
  const invC = 1 / b.mass;
  const invSum = invW + invC;
  const gN = w.grounded ? getTerrainNormal(w.x, !!w.onWood) : null;
  const vtBefore = gN
    ? (((b.cvx * b.mass + w.vx * w.mass) * gN.tx + (b.cvy * b.mass + w.vy * w.mass) * gN.ty) / (b.mass + w.mass))
    : 0;
  // Post-contact ground-lock: NEVER shove a grounded wheel downward into the dirt during tilted manuals/stoppies!
  const pushesWheelIntoGround = postContact && w.grounded && gN && (((-px * perpErr) * gN.nx + (-py * perpErr) * gN.ny) < 0);
  if (pushesWheelIntoGround) {
    b.cx += px * perpErr;
    b.cy += py * perpErr;
  } else {
    w.x -= px * perpErr * (invW / invSum);
    w.y -= py * perpErr * (invW / invSum);
    b.cx += px * perpErr * (invC / invSum);
    b.cy += py * perpErr * (invC / invSum);
  }

  // Kill relative perpendicular velocity
  const rmx = mx - b.cx;
  const rmy = my - b.cy;
  const mvx = b.cvx - b.cva * rmy;
  const mvy = b.cvy + b.cva * rmx;
  const rvx = w.vx - mvx;
  const rvy = w.vy - mvy;
  const vPerp = rvx * px + rvy * py;
  w.vx -= px * vPerp * (invW / invSum);
  w.vy -= py * vPerp * (invW / invSum);
  const cDvx = px * vPerp * (invC / invSum);
  const cDvy = py * vPerp * (invC / invSum);
  b.cvx += cDvx;
  b.cvy += cDvy;
  if (w.grounded && (b.front.grounded !== b.rear.grounded)) {
    b.cva += ((rmx * cDvy - rmy * cDvx) * b.mass * 0.32) / b.inertia;
  }

  // Hard travel stop clamp (top-out & bottom-out)
  const along = (w.x - mx) * ax + (w.y - my) * ay;
  if (along < w.minLen) {
    const push = w.minLen - along;
    // When grounded, push chassis upward along ground normal so tilted landings NEVER shove the bike backward!
    if (w.grounded && gN) {
      const align = Math.max(0.35, -(ax * gN.nx + ay * gN.ny));
      const pushN = Math.min(push * 1.4, push / align);
      b.cx += gN.nx * pushN;
      b.cy += gN.ny * pushN;
    } else if (w.grounded) {
      b.cx -= ax * push;
      b.cy -= ay * push;
    } else {
      w.x += ax * push * (invW / invSum);
      w.y += ay * push * (invW / invSum);
      b.cx -= ax * push * (invC / invSum);
      b.cy -= ay * push * (invC / invSum);
    }
    w.compressionPct = 1.0;
    w.maxCompPct = 1.0;

    const vAlong = (w.vx - mvx) * ax + (w.vy - mvy) * ay;
    if (vAlong < 0) {
      if (w.grounded && -vAlong > 165) {
        const isRearWheel = (w === b.rear);
        if (!(isRearWheel && (tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy' || tuning.bikeModel === 'coop' || tuning.bikeModel === 'coop_legacy' || tuning.bikeModel === 'cityone' || tuning.bikeModel === 'cityone_legacy'))) {
          w.bottomOutFlash = 0.22;
          SoundEngine.playBottomOut(-vAlong, isRearWheel);
        }
      }
      if (w.grounded && gN) {
        // Damp ONLY into-ground normal velocity so tilted rear-wheel landings keep forward speed!
        const cShare = w.isHardtail ? 0.52 : 0.72;
        const cVn = b.cvx * gN.nx + b.cvy * gN.ny;
        if (cVn < 0) {
          b.cvx -= gN.nx * cVn * cShare;
          b.cvy -= gN.ny * cVn * cShare;
        }
        const wShare = 1.0 - cShare;
        w.vx -= ax * vAlong * wShare * 0.45;
        w.vy -= ay * vAlong * wShare * 0.45;
      } else {
        w.vx -= ax * vAlong * (invW / invSum);
        w.vy -= ay * vAlong * (invW / invSum);
        b.cvx += ax * vAlong * (invC / invSum);
        b.cvy += ay * vAlong * (invC / invSum);
      }
    }
  } else if (along > w.maxLen) {
    const pull = along - w.maxLen;
    if (postContact && w.grounded) {
      b.cx += ax * pull;
      b.cy += ay * pull;
    } else {
      w.x -= ax * pull * (invW / invSum);
      w.y -= ay * pull * (invW / invSum);
      b.cx += ax * pull * (invC / invSum);
      b.cy += ay * pull * (invC / invSum);
    }
    const vAlong = (w.vx - mvx) * ax + (w.vy - mvy) * ay;
    if (vAlong > 0) {
      w.vx -= ax * vAlong * (invW / invSum);
      w.vy -= ay * vAlong * (invW / invSum);
      b.cvx += ax * vAlong * (invC / invSum);
      b.cvy += ay * vAlong * (invC / invSum);
    }
  }

  // Conserve forward tangential momentum across grounded rail & bottom-out constraints (no 33→14 mph kill!)
  if (w.grounded && gN && !keys.down && gN.ty >= -0.25 && vtBefore > 60) {
    const vtAfter = ((b.cvx * b.mass + w.vx * w.mass) * gN.tx + (b.cvy * b.mass + w.vy * w.mass) * gN.ty) / (b.mass + w.mass);
    if (vtAfter < vtBefore * 0.992) {
      const dvT = (vtBefore * 0.992) - vtAfter;
      b.cvx += gN.tx * dvT;
      b.cvy += gN.ty * dvT;
      w.vx += gN.tx * dvT;
      w.vy += gN.ty * dvT;
    }
  }
}

function solveSuspensionStrut(b, w, dt) {
  const c = Math.cos(b.ca);
  const s = Math.sin(b.ca);
  const mx = b.cx + w.mountX * c - w.mountY * s;
  const my = b.cy + w.mountX * s + w.mountY * c;
  const ax = w.dirX * c - w.dirY * s;
  const ay = w.dirX * s + w.dirY * c;

  const dx = w.x - mx;
  const dy = w.y - my;
  const len = dx * ax + dy * ay;
  const travel = Math.max(1, w.restLen - w.minLen);
  const comp = Math.max(0, w.restLen - len);
  w.compressionPct = Math.max(0, Math.min(1, comp / travel));
  if (w.compressionPct > (w.maxCompPct || 0)) {
    w.maxCompPct = w.compressionPct;
  }

  const rmx = mx - b.cx;
  const rmy = my - b.cy;
  const mvx = b.cvx - b.cva * rmy;
  const mvy = b.cvy + b.cva * rmx;
  const rvx = w.vx - mvx;
  const rvy = w.vy - mvy;
  const velAlong = rvx * ax + rvy * ay;

  // Extra supple initial stroke + early silky progressive air/coil ramp (Stunt Bike Extreme glide!)
  const k = w.kSpring * tuning.springMul;
  const smallBumpMul = (!w.isHardtail && w.compressionPct < 0.30)
    ? (0.80 + (w.compressionPct / 0.30) * 0.20)
    : 1.0;
  let springForce = comp * k * smallBumpMul;
  if (!w.isHardtail && w.compressionPct > 0.50) {
    const over = (w.compressionPct - 0.50) / 0.50;
    springForce += (over * over * 1.75 + over * over * over * 3.10) * k * travel;
  }

  // 2-stage High-Speed Compression (HSC) blow-off + Hydraulic Bottom-Out (HBO) above 68% travel
  // Critically/slightly over-damped oil-piston feel: zero pogo bounce, planted tires!
  // Cavitated RockShox 35 Gold RL loses ~42% hydraulic damping due to aerated damper oil!
  const cavDampMul = (w === b.front && b.forkCavitated) ? 0.58 : 1.0;
  let dampForce = 0;
  let wheelDampScale = 1.0;
  if (velAlong < 0) {
    const speed = -velAlong;
    const digressive = speed / (1 + speed * 0.0115);
    const compSupport = w.isHardtail ? 1.0 : 1.18;
    const hboMul = (!w.isHardtail && w.compressionPct > 0.68)
      ? 1 + Math.pow((w.compressionPct - 0.68) / 0.32, 1.5) * 4.2
      : 1.0;
    dampForce = digressive * w.cComp * compSupport * tuning.compMul * hboMul * cavDampMul;
  } else {
    // Over-damped chassis rebound kills pogo/oscillation; light wheel extension drives tires INTO troughs!
    const rebMul = w.isHardtail ? 1.25 : (w === b.rear ? 3.15 : 2.80);
    dampForce = -velAlong * w.cReb * tuning.rebMul * rebMul * cavDampMul;
    if (!w.isHardtail && w.compressionPct > 0.04) {
      wheelDampScale = 0.22;
    }
  }

  const fCapMul = Math.max(1.0, (b.mass / 15.0) * 1.22);
  const fMin = (w.isHardtail ? -9000 : -12000) * fCapMul;
  const fMax = (w.isHardtail ? 13500 : 48000) * fCapMul;
  const totalForceChassis = Math.max(fMin, Math.min(fMax, springForce + dampForce));
  const totalForceWheel = Math.max(fMin, Math.min(fMax, springForce + dampForce * wheelDampScale));
  const fxC = ax * totalForceChassis;
  const fyC = ay * totalForceChassis;

  // Apply spring + tuned damping forces (wheel tracks chatter troughs fast while chassis floats level!)
  w.vx += ((ax * totalForceWheel) / w.mass) * dt;
  w.vy += ((ay * totalForceWheel) / w.mass) * dt;
  b.cvx -= (fxC / b.mass) * dt;
  b.cvy -= (fyC / b.mass) * dt;

  // Isolate high-frequency bump spikes from rocking the frame when both wheels are grounded
  const bothGrounded = b.front.grounded && b.rear.grounded;
  const pitchRaw = bothGrounded
    ? (springForce + dampForce * (velAlong < 0 ? 0.24 : 0.48)) * 0.48
    : (springForce + dampForce);
  const totalForcePitch = Math.max(fMin, Math.min(fMax, pitchRaw));
  const fxP = ax * totalForcePitch;
  const fyP = ay * totalForcePitch;

  // Torque on chassis about center of mass (single-wheel landings keep full 1.0x slam torque!)
  const torque = -(rmx * fyP - rmy * fxP);
  b.cva += (torque / b.inertia) * dt;
}

function solveWheelTerrain(b, w, isRear, dt) {
  const r = w.radius;
  const offsets = [-0.62, -0.32, 0, 0.32, 0.62];
  let maxPen = 0;
  let bestX = w.x;
  let bestSurfY = 0;
  let bestOnWood = false;

  for (let i = 0; i < offsets.length; i++) {
    const sx = w.x + offsets[i] * r;
    const chordY = Math.sqrt(Math.max(0, r * r - (offsets[i] * r) * (offsets[i] * r)));
    const wheelBot = w.y + chordY;

    const dirtY = getDirtHeight(sx);
    const woodY = getWoodSurfaceY(sx);

    // One-way wooden decks: only collide if approaching from above so edge clips can't fling the bike
    let surfY = dirtY;
    let onWood = false;
    if (woodY !== null && woodY < dirtY && (w.y - r * 0.45) < woodY) {
      surfY = woodY;
      onWood = true;
    }

    const pen = wheelBot - surfY;
    if (pen > maxPen) {
      maxPen = pen;
      bestX = sx;
      bestSurfY = surfY;
      bestOnWood = onWood;
    }
  }

  if (maxPen > 0) {
    const n = getTerrainNormal(bestX, bestOnWood);
    const wasAir = !w.grounded;
    w.grounded = true;
    w.onWood = bestOnWood;

    // Tire-footprint macro slope normal so square-edge bumps & rock gardens roll UP into suspension travel instead of catching!
    const inRocksNow = !bestOnWood && (typeof isInRockGarden === 'function') && isInRockGarden(bestX);
    const sampleSurfAt = (sx) => {
      const dy = getDirtHeight(sx);
      const wy = getWoodSurfaceY(sx);
      return (wy !== null && wy < dy && (w.y - r * 0.45) < wy) ? wy : dy;
    };
    const span = inRocksNow ? r * 1.15 : r * 0.55;
    const hL = sampleSurfAt(w.x - span);
    const hR = sampleSurfAt(w.x + span);
    const mtX = span * 2, mtY = hR - hL, mtL = Math.hypot(mtX, mtY) || 1;
    const macroN = { nx: mtY / mtL, ny: -mtX / mtL, tx: mtX / mtL, ty: mtY / mtL };

    const vxBefore = w.vx;
    const vyBefore = w.vy;
    const speedBefore = Math.hypot(vxBefore, vyBefore);

    let effN = n;
    const hittingBumpFace = vxBefore > 60 && n.nx < -0.05 && macroN.nx > n.nx + 0.06;
    if (hittingBumpFace) {
      const wheelSizeFrac = Math.max(0, Math.min(1, (r - 29.5) / 10.5)); // 0 on 26", 1 on 29"
      const baseRoll = 0.48 + wheelSizeFrac * 0.28; // 0.48..0.76
      const rollBlend = inRocksNow
        ? (w.isHardtail ? 0.72 : 0.94)
        : (baseRoll * (w.isHardtail ? 0.58 : 0.88));
      const bnx = n.nx + (macroN.nx - n.nx) * rollBlend;
      const bny = n.ny + (macroN.ny - n.ny) * rollBlend;
      const bnl = Math.hypot(bnx, bny) || 1;
      const enx = bnx / bnl, eny = bny / bnl;
      effN = { nx: enx, ny: eny, tx: -eny, ty: enx };
    }
    // Clamp harsh backward normal spike inside rock gardens so tires float over slabs without hooking!
    if (inRocksNow && !isCrashed && vxBefore > 70 && effN.nx < Math.min(macroN.nx, -0.08)) {
      effN = macroN;
    }

    // Push wheel out along rollover-blended normal
    w.x += effN.nx * maxPen;
    w.y += effN.ny * maxPen;

    const vn = w.vx * n.nx + w.vy * n.ny;
    const effVn = w.vx * effN.nx + w.vy * effN.ny;
    if (effVn < 0 || vn < 0) {
      // Check for extreme lateral / head-on fork smash that snaps the fork!
      // Normal high jumps bottom out instead of snapping; only brutal nose/side smashes snap it.
      if (!isRear && !b.forkSnapped && !isCrashed) {
        const cA = Math.cos(b.ca);
        const sA = Math.sin(b.ca);
        const ax = w.dirX * cA - w.dirY * sA;
        const ay = w.dirX * sA + w.dirY * cA;
        const px = -ay;
        const py = ax;
        const lateralFactor = Math.abs(n.nx * px + n.ny * py);
        const lateralImpact = (-vn) * lateralFactor;
        const headOnFactor = Math.max(0, -n.nx);
        const headOnImpact = (-vn) * headOnFactor;

        // Very tough fork snap thresholds: normal & steep nose-down flips don't snap the fork every time —
        // only truly colossal, catastrophic perpendicular/head-on smashes shear forks off!
        const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(tuning.bikeModel) : null;
        const isTrickshot = forkSpec ? forkSpec.id === 'bomber_dj' : (tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy');
        const durability = forkSpec ? (forkSpec.durability || 1.30) : 1.25;
        const latThresh = isTrickshot ? 0.86 : 0.82;
        const headThresh = isTrickshot ? 0.80 : 0.76;
        const botLatThresh = isTrickshot ? 0.88 : 0.85;
        const botImpactThresh = isTrickshot ? 1480 : 1320;

        // Inside rock gardens & rounded dirt braking bumps, prevent spurious fork snaps unless nosediving brutally
        const inRocks = (typeof isInRockGarden === 'function') && isInRockGarden(bestX);
        const inChatter = (typeof isInChatter === 'function') && isInChatter(bestX);
        const extremeSnapHit = (inRocks || inChatter)
          ? (Math.abs(b.ca) > 1.32 && headOnImpact > 1650 * durability)
          : (
              (lateralFactor > latThresh && lateralImpact > 1520 * durability) ||
              (headOnFactor > headThresh && headOnImpact > 1380 * durability) ||
              (w.compressionPct > 0.99 && lateralFactor > botLatThresh && lateralImpact > botImpactThresh * durability)
            );
        // Even on extreme impacts, only guarantee a snap on truly apocalyptic hits; otherwise 35% chance so flips happen naturally!
        const apocalypticHit = (lateralImpact > 1880 * durability) || (headOnImpact > 1720 * durability);
        const snapped = extremeSnapHit && (apocalypticHit || Math.random() < 0.35);

        if (snapped) {
          if (typeof startForkSnapFlex === 'function') startForkSnapFlex(b, bestX, bestSurfY, n);
          else snapFork(b, bestX, bestSurfY, n);
          return;
        } else if (!b.forkFlexing && -vn > 360) {
          // Subtle elastic stanchion flex on big non-fatal hits
          b.forkFlexAmt = Math.max(b.forkFlexAmt || 0, Math.min(0.28, (-vn - 340) / 1100));
        }
      }

      if (wasAir && -vn > 125) {
        lastLandingImpact = Math.max(lastLandingImpact, -vn);
        SoundEngine.playLanding(-vn, bestOnWood, isRear);
        if (-vn > 230) {
          spawnLandingDust(bestX, bestSurfY, -vn);
        }
      }

      // Record exact front-wheel touchdown angle & normal impact relative to MACRO trail slope (never local rock bevels!)
      if (!isRear && wasAir && !isCrashed) {
        const mhL = sampleSurfAt(w.x - 65);
        const mhR = sampleSurfAt(w.x + 65);
        const macroSlopeAng = Math.atan2(mhR - mhL, 130);
        let relAng = (b.ca - macroSlopeAng) % (Math.PI * 2);
        if (relAng > Math.PI) relAng -= Math.PI * 2;
        if (relAng < -Math.PI) relAng += Math.PI * 2;
        b._frontLandImpact = Math.max(b._frontLandImpact || 0, -vn);
        b._frontLandRel = relAng;
      }

      // RockShox 35 Gold RL permanent damper cavitation after enough hard front impacts (persists until Reset!)
      if (!isRear && b.forkId === 'rs_35' && !b.forkCavitated && !b.forkSnapped && !isCrashed && (b.forkCavHitCooldown || 0) <= 0) {
        const hardFrontHit = (wasAir && -vn > 235) || (w.compressionPct > 0.84 && -vn > 155);
        if (hardFrontHit) {
          const hitDmg = Math.max(0.24, Math.min(0.55, (-vn - 150) / 300));
          b.forkCavitationDmg = (b.forkCavitationDmg || 0) + hitDmg;
          b.forkCavHitCooldown = 0.35;
          if (b.forkCavitationDmg >= 1.0) {
            b.forkCavitated = true;
            b.forkCavSquishCooldown = 0.22;
            if (typeof SoundEngine !== 'undefined' && SoundEngine.playForkCavitationSquish) {
              SoundEngine.playForkCavitationSquish(1.0);
            }
            if (typeof showTrickToast === 'function') {
              showTrickToast('💧 ROCKSHOX 35 DAMPER CAVITATED!', 'bad');
            }
          }
        }
      }
      if (effVn < 0) {
        w.vx -= effN.nx * effVn;
        w.vy -= effN.ny * effVn;
      }

      // Preserve forward rolling momentum over bumps, chatter & rock gardens (NEVER boost crashed bikes!)
      const activeBumpCarry = hittingBumpFace && !w.isHardtail && effN.ty >= -0.28;
      const vtAfter = w.vx * effN.tx + w.vy * effN.ty;
      const wheelRetain = 0.90 + Math.max(0, Math.min(1, (r - 29.5) / 10.5)) * 0.05;
      const retain = inRocksNow
        ? (w.isHardtail ? 0.945 : 0.985)
        : (w.isHardtail ? wheelRetain : (0.955 + Math.max(0, Math.min(1, (r - 29.5) / 10.5)) * 0.03));
      const vtTarget = Math.max(vtAfter, vxBefore * retain);
      if (!isCrashed && vxBefore > 40 && vtTarget > vtAfter && (effN.ty >= -0.08 || activeBumpCarry || inRocksNow)) {
        const boost = Math.min(speedBefore - vtAfter, (vtTarget - vtAfter) * (inRocksNow ? 0.94 : 0.88));
        if (boost > 0) {
          w.vx += effN.tx * boost;
          w.vy += effN.ty * boost;
        }
      }

      // Bent-knee rider compliance absorbs high-speed washboard/chatter kicks on hardtail rears
      const inChatterNow = !bestOnWood && (typeof isInChatter === 'function') && isInChatter(bestX);
      if (inChatterNow && isRear && w.isHardtail) {
        if (w.vy < -55) w.vy = -55 + (w.vy + 55) * 0.16;
        if (b.cvy < -45) b.cvy = -45 + (b.cvy + 45) * 0.20;
      }
    }

    const tx = n.tx;
    const ty = n.ty;
    const vt = w.vx * tx + w.vy * ty;
    // Track true angular velocity so wheels spin smoothly and freewheel in the air
    w.angularVel = vt / r;
    w.spin = (w.spin + w.angularVel * dt) % (Math.PI * 2);

    // High-torque pedaling & braking (scaled by bike class + subtle gear-band efficiency)
    if (isRear && keys.up) {
      const gearIdxNorm = b.cassette.length > 1 ? b.gearIndex / (b.cassette.length - 1) : 0.5;
      const gearEff = vt < 480 ? (0.96 + (1 - gearIdxNorm) * 0.08) : 1.0;
      const ssSpinTaper = ((tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy') && vt > 1180)
        ? Math.max(0.35, 1 - (vt - 1180) / 360)
        : 1.0;
      const driveAccel = 2650 * (b.pedalMul || 1.0) * gearEff * ssSpinTaper;
      if (vt < 1420) {
        const driveChassisShare = b.front.grounded ? 0.68 : 0.92;
        w.vx += tx * driveAccel * dt;
        w.vy += ty * driveAccel * dt;
        b.cvx += tx * driveAccel * driveChassisShare * dt;
        b.cvy += ty * driveAccel * driveChassisShare * dt;
      }
      if (Math.random() < 0.25) {
        const dirtCol = (tuning.difficulty === 'black_extreme') ? '#a04b28' : '#5c3d22';
        spawnDirtSpray(bestX, bestSurfY, -tx * 70, -40, 1, dirtCol);
      }
    } else if (keys.down) {
      const isCityOneBrake = (tuning.bikeModel === 'cityone' || tuning.bikeModel === 'cityone_legacy');
      const brakeStrength = (isRear ? 1850 : 1250) * (isCityOneBrake ? 0.35 : 1.0);
      const brakeDelta = Math.min(Math.abs(vt), brakeStrength * dt);
      if (Math.abs(vt) > 4) {
        const sign = Math.sign(vt);
        w.vx -= tx * sign * brakeDelta;
        w.vy -= ty * sign * brakeDelta;
        b.cvx -= tx * sign * brakeDelta * (isCityOneBrake ? 0.28 : 0.45);
        b.cvy -= ty * sign * brakeDelta * (isCityOneBrake ? 0.28 : 0.45);
      }
    }
  } else {
    w.grounded = false;
    w.onWood = false;
    // Freewheel smoothly in mid-air (decay angular velocity, NOT the angle itself!)
    w.angularVel *= Math.pow(0.992, dt * 60);
    w.spin = (w.spin + w.angularVel * dt) % (Math.PI * 2);
  }
}

function solveWheelLoop(b, w, isRear, f, dt) {
  // Smooth tangent hand-off: keep each wheel on the flat wooden deck until it crosses f.cx on entry (and after f.cx on exit)
  if ((b.loop.accum > -1.1 && w.x < f.cx) || (b.loop.accum < -5.1 && w.x > f.cx)) {
    solveWheelTerrain(b, w, isRear, dt);
    return;
  }

  const cy = getLoopBaseY(f) - f.r;
  const dx = w.x - f.cx;
  const dy = w.y - cy;
  const d = Math.hypot(dx, dy) || 1;
  const pen = (d + w.radius) - f.r;

  if (pen > 0) {
    // Inward normal pointing toward loop center, and CCW forward tangent
    const nx = -dx / d;
    const ny = -dy / d;
    const tx = -ny;
    const ty = nx;

    const wasAir = !w.grounded;
    w.grounded = true;
    w.onWood = true;

    w.x += nx * pen;
    w.y += ny * pen;

    const vn = w.vx * nx + w.vy * ny;
    if (vn < 0) {
      if (wasAir && -vn > 135) {
        lastLandingImpact = Math.max(lastLandingImpact, -vn);
        SoundEngine.playLanding(-vn, true, isRear);
      }
      w.vx -= nx * vn;
      w.vy -= ny * vn;
    }

    const vt = w.vx * tx + w.vy * ty;
    w.angularVel = vt / w.radius;
    w.spin = (w.spin + w.angularVel * dt) % (Math.PI * 2);

    // Drive & subtle flow assist around the vertical/inverted arc so fast DH entries clear cleanly
    if (vt > 320 && vt < 860 && dy < f.r * 0.45) {
      const assist = 440 * dt;
      w.vx += tx * assist;
      w.vy += ty * assist;
      b.cvx += tx * assist * 0.55;
      b.cvy += ty * assist * 0.55;
    }

    if (isRear && keys.up && vt < 1420) {
      const driveAccel = 2650 * (b.pedalMul || 1.0);
      w.vx += tx * driveAccel * dt;
      w.vy += ty * driveAccel * dt;
      b.cvx += tx * driveAccel * 0.68 * dt;
      b.cvy += ty * driveAccel * 0.68 * dt;
    } else if (keys.down && Math.abs(vt) > 4) {
      const brakeDelta = Math.min(Math.abs(vt), (isRear ? 1850 : 1250) * dt);
      const sign = Math.sign(vt);
      w.vx -= tx * sign * brakeDelta;
      w.vy -= ty * sign * brakeDelta;
    }
  } else {
    w.grounded = false;
    w.onWood = false;
    w.angularVel *= Math.pow(0.992, dt * 60);
    w.spin = (w.spin + w.angularVel * dt) % (Math.PI * 2);
  }
}

function updateDrivetrain(b, dt) {
  const wheelAngVel = Math.max(0, b.rear.angularVel || 0);
  const cogT = b.cassette[b.gearIndex];
  const ratio = b.chainringT / cogT;
  const matchedCrankRadS = wheelAngVel / ratio;
  const matchedRpm = (matchedCrankRadS * 60) / (Math.PI * 2);

  // Automatic rider shifting across multi-speed cassettes
  if (b.cassette.length > 1) {
    b.shiftCooldown = Math.max(0, b.shiftCooldown - dt);
    b.shiftFlash = Math.max(0, b.shiftFlash - dt);

    if (b.shiftCooldown <= 0 && (b.rear.grounded || keys.up)) {
      if (b.gearIndex < b.cassette.length - 1 && (matchedRpm > 100 || (keys.up && matchedRpm > 92))) {
        b.gearIndex++;
        b.shiftCooldown = 0.25;
        b.shiftFlash = 0.35;
        SoundEngine.playGearShift(true);
      } else if (b.gearIndex > 0 && (matchedRpm < 58 || (keys.up && matchedRpm < 66 && wheelAngVel > 1.2))) {
        b.gearIndex--;
        b.shiftCooldown = 0.25;
        b.shiftFlash = 0.35;
        SoundEngine.playGearShift(false);
      }
    }
  } else {
    b.shiftCooldown = 0;
    b.shiftFlash = 0;
  }

  // Re-evaluate active ratio post-shift for gear-locked realistic human pedaling cadence
  const activeRatio = b.chainringT / b.cassette[b.gearIndex];
  if (keys.up) {
    const targetAngVel = Math.max(4.6, Math.min(13.8, wheelAngVel / activeRatio));
    b.crankAngVel += (targetAngVel - b.crankAngVel) * Math.min(1, dt * 14);
    b.crankAngle = (b.crankAngle + b.crankAngVel * dt) % (Math.PI * 2);
    b.cadenceRpm = Math.round((b.crankAngVel * 60) / (Math.PI * 2));
  } else {
    b.crankAngVel *= Math.pow(0.08, dt);
    b.cadenceRpm = 0;
    // Smoothly settle crank arms to horizontal attack stance when coasting/descending/airborne
    const norm = ((b.crankAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const target = norm < Math.PI ? 0.08 : Math.PI + 0.08;
    let diff = target - norm;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    b.crankAngle += diff * Math.min(1, dt * 6.5);
  }

  // Smoothly interpolate visual cog engagement & clutch derailleur cage swing (gear + chain growth)
  const targetCogT = b.cassette[b.gearIndex];
  b.displayCogT += (targetCogT - b.displayCogT) * Math.min(1, dt * 16);
  const gearFrac = b.cassette.length > 1 ? 1 - b.gearIndex / (b.cassette.length - 1) : 0;
  const targetSwing = gearFrac * 0.52 + (b.rear.compressionPct || 0) * 0.42;
  b.derCageSwing += (targetSwing - b.derCageSwing) * Math.min(1, dt * 18);
}

const AIR_TRICK_DEFS = {
  barspin:  { label: 'BARSPIN',    dur: 0.46, pts: 350, bailMin: 0.22, bailMax: 0.78, bailMsg: 'Missed the Bars!',     singleCrownOnly: true },
  tailwhip: { label: 'TAILWHIP',   dur: 0.76, pts: 650, bailMin: 0.18, bailMax: 0.84, bailMsg: 'Missed the Tailwhip!', singleCrownOnly: true },
  superman: { label: 'SUPERMAN',   dur: 0.84, pts: 500, bailMin: 0.18, bailMax: 0.84, bailMsg: 'Missed the Pedals!',   singleCrownOnly: false },
  nohander: { label: 'NO-HANDER',  dur: 0.70, pts: 450, bailMin: 0.18, bailMax: 0.84, bailMsg: 'Missed the Bars!',     singleCrownOnly: false },
  cancan:   { label: 'CAN-CAN',    dur: 0.68, pts: 420, bailMin: 0.18, bailMax: 0.82, bailMsg: 'Missed the Pedal!',    singleCrownOnly: false },
  seatgrab: { label: 'SEAT GRAB',  dur: 0.88, pts: 600, bailMin: 0.18, bailMax: 0.84, bailMsg: 'Missed the Catch!',    singleCrownOnly: false },
  whip:     { label: 'MOTO WHIP',  dur: 0.72, pts: 480, bailMin: 0.22, bailMax: 0.78, bailMsg: 'Landed Sideways!',     singleCrownOnly: false }
};

function isSingleCrownBike(model) {
  if (typeof getBikeForkSpec === 'function') {
    return getBikeForkSpec(model).crown === 'Single-Crown';
  }
  return model === 'trickshot' || model === 'trickshot_legacy' || model === 'capra' || model === 'capra_legacy' || model === 'coop' || model === 'coop_legacy' || model === 'coop33' || model === 'coop33_legacy' || model === 'metasx' || model === 'metasx_legacy' || model === 'tyee' || model === 'tyee_legacy' || model === 'habit3' || model === 'nomad';
}

function isTrickAllowed(type, model) {
  const def = AIR_TRICK_DEFS[type];
  return !!def && (!def.singleCrownOnly || isSingleCrownBike(model));
}

function triggerAirTrick(b, type) {
  const def = AIR_TRICK_DEFS[type];
  if (!def || !b || !isRunning || isCrashed || !isTrickAllowed(type, tuning.bikeModel)) return false;
  if (!b.trick || b.trick.active) return false;
  const airborne = !b.front.grounded && !b.rear.grounded;
  if (!airborne) return false;
  const groundClear = getTerrainHeight(b.cx) - (b.cy + 45);
  if (groundClear <= 20) return false;

  b.trick.active = type;
  b.trick.t = 0;
  b.trick.dur = def.dur;
  if (type === 'whip') {
    b.trick.whipDir = (keys.keyD || keys.right) ? -1 : 1;
  }
  if (typeof SoundEngine !== 'undefined' && SoundEngine.playTrickWhoosh) {
    SoundEngine.playTrickWhoosh(type);
  }
  return true;
}

function updateRiderSuspension(b, dt) {
  if (!b.rider) return;
  const r = b.rider;
  const safeDt = Math.max(0.001, dt);
  const speed = Math.hypot(b.cvx, b.cvy);
  const airborne = !b.front.grounded && !b.rear.grounded;
  const compAvg = (b.front.compressionPct + b.rear.compressionPct) * 0.5;

  // Instantaneous per-frame deltas for ZERO-LAG leg/arm absorption & rodeo separation
  const dRearComp = b.rear.compressionPct - r.prevRearComp;
  const dFrontComp = b.front.compressionPct - r.prevFrontComp;
  const localUpVel = b.cvx * Math.sin(b.ca) - b.cvy * Math.cos(b.ca);
  const dLocalUpVel = localUpVel - r.prevLocalUpVel;
  const dCa = b.ca - r.prevCa;
  const rawAccelUp = Math.max(-2200, Math.min(3000, dLocalUpVel / safeDt));
  const compRate = ((dFrontComp + dRearComp) * 0.5) / safeDt;

  r.prevRearComp = b.rear.compressionPct;
  r.prevFrontComp = b.front.compressionPct;
  r.prevLocalUpVel = localUpVel;
  r.prevCa = b.ca;

  // Upright fade so rodeo pitch separation smoothly zeroes out during flips
  const wrappedCa = ((b.ca + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
  const uprightWeight = Math.max(0, Math.cos(wrappedCa));

  // Dynamic standing trigger (fast ramp-up so rider is already standing on impact!)
  const speedStand = Math.max(0, Math.min(1, (speed - 110) / 250));
  const isManualHeldNow = (typeof tuning !== 'undefined' && (tuning.cameraMode === 'fpv' || tuning.cameraMode === 'chase' || tuning.cameraMode === 'behind'))
    ? (keys.manual || keys.keyQ || !!keys.touchLeft)
    : (keys.left || keys.manual || !!keys.touchLeft);
  if (
    Math.abs(compRate) > 0.28 ||
    compAvg > 0.34 ||
    Math.abs(rawAccelUp) > 300 ||
    airborne ||
    keys.hop ||
    isManualHeldNow ||
    (keys.up && speed > 130)
  ) {
    r.bumpAlert = 1.0;
  } else {
    r.bumpAlert = Math.max(0, r.bumpAlert - dt * 0.65);
  }

  const minStand = (tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy') ? 0.78 : 0.0;
  const targetStand = Math.max(
    minStand,
    speedStand,
    r.bumpAlert > 0.15 ? 1.0 : 0.0,
    airborne ? 1.0 : 0.0,
    isManualHeldNow ? 0.92 : 0.0
  );
  r.standBlend += (targetStand - r.standBlend) * Math.min(1, dt * (targetStand > r.standBlend ? 14.0 : 2.6));

  // Automatically slam dropper seatpost down when standing up on dropper-equipped trail/enduro bikes
  if (hasDropperPost(tuning.bikeModel)) {
    const dropTarget = Math.max(0, Math.min(1, (r.standBlend - 0.15) / 0.65));
    const dropRate = dropTarget > (r.dropperDrop || 0) ? 12.0 : 5.5;
    r.dropperDrop = (r.dropperDrop || 0) + (dropTarget - (r.dropperDrop || 0)) * Math.min(1, dt * dropRate);
  } else {
    r.dropperDrop = 0.0;
  }

  // INSTANT same-frame position yield (ZERO LAG on bumps & landings!)
  if (r.standBlend > 0.08) {
    r.hipOffsetY += (Math.max(0, dRearComp) * 28 + Math.max(0, dLocalUpVel) * 0.036) * r.standBlend;
    r.armOffsetY += (Math.max(0, dFrontComp) * 26 + Math.max(0, dLocalUpVel) * 0.030) * r.standBlend;
    r.torsoSepAngle -= dCa * 0.62 * uprightWeight * r.standBlend;
  }

  // Secondary leg-suspension spring-damper recovery + direct static compliance
  let legBumpDrive = (Math.max(-900, rawAccelUp) * 0.24 + Math.max(0, compRate) * 120) * (0.35 + 0.65 * r.standBlend);
  if (b.hopPreloadTimer > 0) legBumpDrive += 360;
  const targetLegY = airborne ? -7.0 : (b.rear.compressionPct * 11 * r.standBlend);
  const kLeg = 145;
  const cLeg = 19.5;
  r.hipVelY += (legBumpDrive - kLeg * (r.hipOffsetY - targetLegY) - cLeg * r.hipVelY) * dt;
  r.hipOffsetY += r.hipVelY * dt;
  if (r.hipOffsetY > 28) { r.hipOffsetY = 28; if (r.hipVelY > 0) r.hipVelY *= -0.15; }
  if (r.hipOffsetY < -10) { r.hipOffsetY = -10; if (r.hipVelY < 0) r.hipVelY *= -0.15; }

  // Independent arm-suspension spring-damper recovery (absorbs front-wheel slaps!)
  const armBumpDrive = (Math.max(-750, rawAccelUp) * 0.20 + Math.max(0, dFrontComp / safeDt) * 110) * (0.35 + 0.65 * r.standBlend);
  const targetArmY = airborne ? -4.5 : (b.front.compressionPct * 10 * r.standBlend);
  const kArm = 160;
  const cArm = 20.5;
  r.armVelY += (armBumpDrive - kArm * (r.armOffsetY - targetArmY) - cArm * r.armVelY) * dt;
  r.armOffsetY += r.armVelY * dt;
  if (r.armOffsetY > 22) { r.armOffsetY = 22; if (r.armVelY > 0) r.armVelY *= -0.15; }
  if (r.armOffsetY < -8) { r.armOffsetY = -8; if (r.armVelY < 0) r.armVelY *= -0.15; }

  // "Rodeo your bike" torso pitch separation spring-damper (bike pitches under a steady torso!)
  const targetSep = -Math.max(-0.34, Math.min(0.34, wrappedCa * 0.42)) * uprightWeight * r.standBlend;
  const kSep = 68;
  const cSep = 12.5;
  r.torsoSepVel += (-kSep * (r.torsoSepAngle - targetSep) - cSep * r.torsoSepVel) * dt;
  r.torsoSepAngle += r.torsoSepVel * dt;
  r.torsoSepAngle = Math.max(-0.38, Math.min(0.38, r.torsoSepAngle));

  // Subtle physical secondary damping back into chassis when standing & grounded
  if (!airborne && r.standBlend > 0.35) {
    b.cvy += Math.max(-140, Math.min(140, (r.hipVelY * 0.14 + r.armVelY * 0.08) * r.standBlend)) * dt;
  }

  // Steep-drop / nose-down "off the back" rodeo fore-aft shift
  const slopeBackShift = (wrappedCa > 0.14 ? -Math.min(14, (wrappedCa - 0.14) * 24) : 0) * uprightWeight * r.standBlend;
  const targetX = (isManualHeldNow ? -16 : keys.right ? 9 : 0) + (keys.down ? -8 : keys.up ? 5 : 0) + slopeBackShift;
  r.hipOffsetX += (targetX - r.hipOffsetX) * Math.min(1, dt * 13.0);
}

function stepPhysics(b, dt) {
  if (b.hopCooldown > 0) b.hopCooldown -= dt;
  updateDrivetrain(b, dt);

  // Wooden Loop-de-Loop engagement & 360° completion tracking
  if (!b.loop.active) {
    const secIdx = Math.floor(b.cx / getSectionLen());
    if (secIdx >= 0) {
      const feats = getSectionFeatures(secIdx);
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (f.type === 'loop' && !b.loop.completedIds.has(f.id)) {
          const lcy = getLoopBaseY(f) - f.r;
          if (b.cx >= f.cx - 75 && b.cx <= f.cx + 38 && Math.abs(b.cy - (lcy + f.r - 68)) < 95 && b.cvx > 160) {
            b.loop.active = true;
            b.loop.feat = f;
            b.loop.lastAngle = Math.atan2(b.cy - lcy, b.cx - f.cx);
            b.loop.accum = 0;
            break;
          }
        }
      }
    }
  } else {
    const f = b.loop.feat;
    const lcy = getLoopBaseY(f) - f.r;
    const ang = Math.atan2(b.cy - lcy, b.cx - f.cx);
    let da = ang - b.loop.lastAngle;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    b.loop.accum += da;
    b.loop.lastAngle = ang;

    if (b.loop.accum < -5.3 && b.cx > f.cx - 12 && b.cy > lcy + f.r * 0.2 && b.cvx > 80) {
      b.loop.completedIds.add(f.id);
      b.loop.active = false;
      b.loop.feat = null;
      score += 1000;
      showTrickToast('WOODEN LOOP-DE-LOOP! +1000');
    } else if (Math.hypot(b.cx - f.cx, b.cy - lcy) > f.r + 125) {
      b.loop.active = false;
      b.loop.feat = null;
    }
  }

  const SUBSTEPS = 6;
  const subDt = dt / SUBSTEPS;
  const GRAVITY = 1140;

  for (let s = 0; s < SUBSTEPS; s++) {
    // Gravity
    b.cvy += GRAVITY * subDt;
    b.front.vy += GRAVITY * subDt;
    b.rear.vy += GRAVITY * subDt;

    // Unrestricted ground tilt controls (zero artificial wheelie/stoppie angle limit — player modulates balance!)
    const airborne = !b.front.grounded && !b.rear.grounded;
    const isFpv = (typeof tuning !== 'undefined' && (tuning.cameraMode === 'fpv' || tuning.cameraMode === 'chase' || tuning.cameraMode === 'behind'));
    let groundClear = 0;
    if (airborne && isFpv) {
      const gF = getTerrainHeight(b.front.x) - (b.front.y + b.front.radius);
      const gR = getTerrainHeight(b.rear.x) - (b.rear.y + b.rear.radius);
      const gC = getTerrainHeight(b.cx) - (b.cy + 45);
      groundClear = Math.min(gF, gR, gC);
    }
    const canTiltInFpv = airborne && groundClear >= 80;
    const touchLeanBack = !!keys.touchLeft;
    const touchLeanFwd = !!keys.touchRight;
    const pitchUpInput = isFpv
      ? ((canTiltInFpv && keys.keyW) || keys.manual || keys.keyQ || touchLeanBack)
      : (keys.left || keys.manual || touchLeanBack);
    const pitchDownInput = isFpv
      ? ((canTiltInFpv && keys.keyS) || keys.keyE || touchLeanFwd)
      : (keys.right || touchLeanFwd);
    const playerTilting = pitchUpInput || pitchDownInput;

    // Pop-then-progressive ground tilt physics (crisp initial pop -> harder to raise steeper, ZERO slingshot!)
    const bothGrounded = b.front.grounded && b.rear.grounded;
    const oneWheelGrounded = (b.rear.grounded !== b.front.grounded);
    const refWheel = b.rear.grounded ? b.rear : b.front;
    const gNorm = !airborne ? getTerrainNormal(refWheel.x, !!refWheel.onWood) : null;
    const gSlope = gNorm ? Math.atan2(gNorm.ty, gNorm.tx) : 0;
    let relPitch = (b.ca - gSlope) % (Math.PI * 2);
    if (relPitch > Math.PI) relPitch -= Math.PI * 2;
    if (relPitch < -Math.PI) relPitch += Math.PI * 2;
    const noseUpRad = Math.max(0, -relPitch);
    const noseDownRad = Math.max(0, relPitch);

    // Trickshot-style crisp, authoritative air maneuverability scaled cleanly by bike class!
    // Lighter bikes (Trickshot/XC/Trail) snap & rotate faster; Enduro is balanced; DH/Monster rotate heavier & slower.
    const airMul = b.airPitchMul || 1.0;
    const airPitch = 14.4 * airMul;
    const maxAirSpin = 6.2 * (0.48 + 0.52 * airMul);
    if (airborne) {
      if (pitchUpInput && !pitchDownInput) {
        const counterBoost = b.cva > 0.25 ? 1.48 : 1.0;
        b.cva = Math.max(-maxAirSpin, b.cva - airPitch * counterBoost * subDt);
      } else if (pitchDownInput && !pitchUpInput) {
        const counterBoost = b.cva < -0.25 ? 1.48 : 1.0;
        b.cva = Math.min(maxAirSpin, b.cva + airPitch * counterBoost * subDt);
      }
    } else {
      // Active counter-modulation when already on one wheel (e.g., tapping D during a manual or A during a nose wheelie)
      if (b.rear.grounded && !b.front.grounded && pitchDownInput && !pitchUpInput) {
        b.cva += 24.0 * airMul * subDt;
      } else if (b.front.grounded && !b.rear.grounded && pitchUpInput && !pitchDownInput) {
        // Past a sharp over-center nose-dive (~50°+, fork nearly parallel to ground), gravity takes over so holding A can't defy physics!
        const saveStrength = noseDownRad > 0.88 ? Math.max(0.14, 1.0 - (noseDownRad - 0.88) * 2.1) : 1.0;
        b.cva -= 24.0 * airMul * saveStrength * subDt;
      }
    }

    // Gentle realistic gravity when hands-off; real rider+bike center-of-mass gravity flip when steeply over the front wheel!
    if (b.rear.grounded && !b.front.grounded) {
      if (!pitchUpInput) {
        const lever = Math.max(-95, Math.min(95, b.cx - b.rear.x));
        b.cva += ((lever * b.mass * GRAVITY * 0.68) / b.inertia) * subDt;
        // Hands-off cliff-drop guard prevents involuntary backflips when rolling straight off ledges
        if (b.cva < -0.35) {
          b.cva += (-0.35 - b.cva) * Math.min(1, subDt * 22);
        }
      }
    } else if (b.front.grounded && !b.rear.grounded) {
      // Combined bike + rider center of mass (~42px above chassis center):
      // Once pitched sharply nose-down (e.g. fork nearly parallel to the ground), the CG passes in front of the front tire
      // and gravity naturally takes over to tip/flip the entire bike forward over the front wheel!
      const cgF = localToWorld(b, 0, -42);
      const cgLever = Math.max(-110, Math.min(110, cgF.x - b.front.x));
      if (cgLever > 0 && noseDownRad > 0.62) {
        const overFactor = 1.05 + Math.max(0, noseDownRad - 0.78) * 1.65;
        b.cva += ((cgLever * b.mass * GRAVITY * 0.96 * overFactor) / b.inertia) * subDt;
      } else if (!pitchDownInput) {
        const lever = Math.max(-95, Math.min(95, b.cx - b.front.x));
        b.cva += ((lever * b.mass * GRAVITY * 0.68) / b.inertia) * subDt;
      }
    } else if (bothGrounded && !playerTilting) {
      // Smooth rider-body stabilization keeps frame dead-calm & planted like Stunt Bike Extreme (hands-off only!)
      const tNorm = getTerrainNormal(b.cx, !!(b.front.onWood || b.rear.onWood));
      const macroSlope = Math.atan2(tNorm.ty, tNorm.tx);
      let errS = (macroSlope - b.ca) % (Math.PI * 2);
      if (errS > Math.PI) errS -= Math.PI * 2;
      if (errS < -Math.PI) errS += Math.PI * 2;
      b.cva += (errS * 21.0 - b.cva * 14.5) * subDt;
      if (!b.front.onWood && !b.rear.onWood && !keys.hop && Math.hypot(b.cvx, b.cvy) > 120 && tNorm.ty >= -0.05) {
        b.cvy += 160 * subDt;
      }
    }

    // Crisp Trickshot-style air angular damping: free rotation while holding pitch, clean lock-in when hands-off!
    const dragPerFrame = airborne ? 0.9994 : 0.9988;
    const airAngDrag = playerTilting ? 0.990 : (0.952 - Math.min(0.024, Math.max(0, (airMul - 0.8) * 0.032)));
    const angDrag = airborne ? airAngDrag : (oneWheelGrounded ? 0.982 : 0.93);
    b.cvx *= Math.pow(dragPerFrame, subDt * 60);
    b.cva *= Math.pow(angDrag, subDt * 60);

    // Suspension forces
    solveSuspensionStrut(b, b.front, subDt);
    solveSuspensionStrut(b, b.rear, subDt);

    // Pop-then-progressive ground tilt shaper AFTER suspension forces so rear/front shock sag never stalls or slingshots!
    if (!airborne && pitchUpInput && !pitchDownInput && b.rear.grounded) {
      const popZone = Math.exp(-noseUpRad * 4.8);
      const progRise = 1.65 / (1.0 + noseUpRad * 2.1 + noseUpRad * noseUpRad * 0.9) + 0.32;
      const targetUp = (popZone * 1.95 + progRise) * (0.85 + 0.15 * (b.manualMul || 1.0));
      const trackRate = bothGrounded ? 26.0 : 18.0;
      b.cva += (-targetUp - b.cva) * Math.min(1, subDt * trackRate);
      if (bothGrounded && noseUpRad < 0.12) {
        b.front.vy = Math.min(b.front.vy, -95);
      }
    } else if (!airborne && pitchDownInput && !pitchUpInput && b.front.grounded) {
      const popZoneN = Math.exp(-noseDownRad * 4.8);
      const progNose = 1.65 / (1.0 + noseDownRad * 2.1 + noseDownRad * noseDownRad * 0.9) + 0.32;
      const stoppieMul = keys.down ? 1.15 : 1.0;
      const targetDown = (popZoneN * 1.95 + progNose) * stoppieMul;
      const trackRateN = bothGrounded ? 26.0 : 18.0;
      b.cva += (targetDown - b.cva) * Math.min(1, subDt * trackRateN);
      if (bothGrounded && noseDownRad < 0.12) {
        b.rear.vy = Math.min(b.rear.vy, -95);
      }
    }

    // Integrate positions
    b.cx += b.cvx * subDt;
    b.cy += b.cvy * subDt;
    b.ca += b.cva * subDt;

    b.front.x += b.front.vx * subDt;
    b.front.y += b.front.vy * subDt;
    b.rear.x += b.rear.vx * subDt;
    b.rear.y += b.rear.vy * subDt;

    // Rigidly lock wheels to fork & rear swingarm rails
    lockWheelToRail(b, b.front);
    lockWheelToRail(b, b.rear);

    // Wheel-ground or wheel-loop contact solver
    if (b.loop.active && b.loop.feat) {
      solveWheelLoop(b, b.front, false, b.loop.feat, subDt);
      solveWheelLoop(b, b.rear, true, b.loop.feat, subDt);
    } else {
      solveWheelTerrain(b, b.front, false, subDt);
      solveWheelTerrain(b, b.rear, true, subDt);
    }

    // Re-lock rails after ground contact push (postContact=true prevents shoving grounded wheels into dirt during manuals!)
    lockWheelToRail(b, b.front, true);
    lockWheelToRail(b, b.rear, true);

    // Anti-fling velocity & spin clamps
    const maxSpd = 1650;
    const spd = Math.hypot(b.cvx, b.cvy);
    if (spd > maxSpd) {
      const scale = maxSpd / spd;
      b.cvx *= scale;
      b.cvy *= scale;
    }
    b.cva = Math.max(-9.5, Math.min(9.5, b.cva));
  }

  // Pre-loaded bunny hop (Enduro & Slopestyle pop noticeably higher!)
  if (keys.hop && (b.front.grounded || b.rear.grounded) && b.hopCooldown <= 0 && b.hopPreloadTimer <= 0) {
    b.hopPreloadTimer = 0.065;
    b.cvy += 145;
  }
  if (b.hopPreloadTimer > 0) {
    b.hopPreloadTimer -= dt;
    if (b.hopPreloadTimer <= 0) {
      const weightHopFactor = Math.pow(15.0 / Math.max(8, b.mass || 15.0), 0.28);
      const hopVel = 480 * (b.hopMul || 1.0) * weightHopFactor;
      b.cvy -= hopVel;
      b.front.vy -= hopVel * 0.92;
      b.rear.vy -= hopVel * 0.85;
      b.cva -= 1.55 * (b.airPitchMul || 1.0);
      b.hopCooldown = 0.36;
    }
  }

  // Fast, realistic stanchion flex-before-snap (~85ms sharp buckle right at the crown before shearing!)
  if (b.forkFlexing && !b.forkSnapped) {
    b.forkFlexTimer += dt;
    const u = Math.min(1.0, b.forkFlexTimer / Math.max(0.04, b.forkFlexDur || 0.085));
    b.forkFlexAmt = 0.25 + Math.pow(u, 1.35) * 0.75;
    if (Math.random() < 0.65) {
      const cTop = localToWorld(b, b.front.mountX, b.front.mountY);
      spawnSparks(cTop.x + (b.front.x - cTop.x) * 0.36, cTop.y + (b.front.y - cTop.y) * 0.36, 2);
    }
    if (u >= 1.0) {
      const d = b.forkSnapData || { hitX: b.front.x, hitY: b.front.y, normal: { nx: 0, ny: -1 } };
      snapFork(b, d.hitX, d.hitY, d.normal);
      return;
    }
  } else if (!b.forkSnapped && b.forkFlexAmt > 0) {
    b.forkFlexAmt *= Math.pow(0.004, dt);
    if (b.forkFlexAmt < 0.003) b.forkFlexAmt = 0;
  }

  // Update dynamic standing rider & secondary leg-suspension spring-damper
  updateRiderSuspension(b, dt);

  // Progressive Moto Whip physics in Chase & First Person POV (hold A = Whip Left, hold D = Whip Right!)
  // Longer you hold A/D in the air, the deeper and more sideways/laid-out the whip gets; releasing brings it smoothly back straight!
  const isFpvNow = (typeof tuning !== 'undefined' && (tuning.cameraMode === 'fpv' || tuning.cameraMode === 'chase' || tuning.cameraMode === 'behind'));
  const airborneForWhip = !b.front.grounded && !b.rear.grounded;
  const whipInput = isFpvNow ? ((keys.keyA ? 1 : 0) - (keys.keyD ? 1 : 0)) : 0;
  if (whipInput !== 0) {
    if (b.whipHoldDir !== whipInput) {
      b.whipHoldDir = whipInput;
      b.whipHoldTime = 0;
      if (airborneForWhip && typeof SoundEngine !== 'undefined' && SoundEngine.playTrickWhoosh) {
        SoundEngine.playTrickWhoosh('tailwhip');
      }
    }
    b.whipHoldTime = Math.min(2.2, (b.whipHoldTime || 0) + dt);
    const maxWhipRad = airborneForWhip ? 1.28 : 0.24; // Up to ~73° laid-out moto whip in air, subtle ~14° carve on dirt
    const ramp = Math.min(1.0, 0.28 + b.whipHoldTime * 0.92);
    const targetWhip = whipInput * maxWhipRad * ramp;
    const kWhip = airborneForWhip ? 32 : 24;
    const cWhip = airborneForWhip ? 8.5 : 9.0;
    b.whipVel = (b.whipVel || 0) + (kWhip * (targetWhip - (b.whipAngle || 0)) - cWhip * (b.whipVel || 0)) * dt;
    b.whipAngle = Math.max(-1.34, Math.min(1.34, (b.whipAngle || 0) + b.whipVel * dt));
    if (airborneForWhip) {
      b.whipPeak = Math.max(b.whipPeak || 0, Math.abs(b.whipAngle));
    }
  } else {
    b.whipHoldDir = 0;
    b.whipHoldTime = 0;
    const kRet = airborneForWhip ? 22 : 44;
    const cRet = airborneForWhip ? 7.2 : 11.5;
    b.whipVel = (b.whipVel || 0) + (-kRet * (b.whipAngle || 0) - cRet * (b.whipVel || 0)) * dt;
    b.whipAngle = (b.whipAngle || 0) + b.whipVel * dt;
    if (Math.abs(b.whipAngle) < 0.004 && Math.abs(b.whipVel) < 0.01) {
      b.whipAngle = 0;
      b.whipVel = 0;
    }
  }

  // Qlife CityOne 2.0: 5% chance of battery explosion EVERY TIME you press throttle/pedal!
  if (b.isCityOneBike && !b.batteryExploded && !isCrashed) {
    if (keys.up && !b.wasPedaling) {
      if (Math.random() < 0.05 && typeof explodeBattery === 'function') {
        b.wasPedaling = true;
        explodeBattery(b);
        return;
      }
    }
  }
  b.wasPedaling = !!keys.up;

  // RockShox 35 Gold RL cavitated damper: wet squish/slurp sound every time the fork compresses!
  if (b.forkCavHitCooldown > 0) b.forkCavHitCooldown = Math.max(0, b.forkCavHitCooldown - dt);
  if (b.forkCavSquishCooldown > 0) b.forkCavSquishCooldown = Math.max(0, b.forkCavSquishCooldown - dt);
  const curFrontCompCav = b.front ? (b.front.compressionPct || 0) : 0;
  if (b.forkCavitated && !b.forkSnapped && !isCrashed && dt > 0) {
    const compRateCav = (curFrontCompCav - (b.prevFrontCompCav || 0)) / dt;
    if (compRateCav > 0.42 && curFrontCompCav > 0.16 && b.forkCavSquishCooldown <= 0) {
      const squishInt = Math.max(0.35, Math.min(1.0, 0.30 + compRateCav * 0.24));
      if (typeof SoundEngine !== 'undefined' && SoundEngine.playForkCavitationSquish) {
        SoundEngine.playForkCavitationSquish(squishInt);
      }
      b.forkCavSquishCooldown = 0.16;
    }
  }
  b.prevFrontCompCav = curFrontCompCav;

  // Air tricks, landing rating (medium-to-big air only) & manual tracking
  const airborneNow = !b.front.grounded && !b.rear.grounded;
  if (airborneNow) {
    airTime += dt;
    airFlipAccum += b.cva * dt;
    lastLandingImpact = 0;
    manualTimer = 0;
    manualToastDone = false;

    if (b.trick && b.trick.active) {
      b.trick.t += dt / Math.max(0.05, b.trick.dur);
      if (b.trick.t >= 1.0) {
        const def = AIR_TRICK_DEFS[b.trick.active];
        if (def) {
          b.trick.completed.push({ label: def.label, pts: def.pts });
          b.trick.comboPts += def.pts;
          showTrickToast(`${def.label}! +${def.pts}`, 'good');
        }
        b.trick.active = null;
        b.trick.t = 0;
      }
    }
  } else {
    // Check if landing mid-trick (bail!)
    if (b.trick && b.trick.active) {
      const def = AIR_TRICK_DEFS[b.trick.active];
      const bail = def && b.trick.t > def.bailMin && b.trick.t < def.bailMax;
      b.trick.active = null;
      b.trick.t = 0;
      if (bail) {
        b.trick.completed = [];
        b.trick.comboPts = 0;
        airTime = 0;
        airFlipAccum = 0;
        lastLandingImpact = 0;
        triggerCrash(def.bailMsg);
        return;
      }
    }

    const landedOnFront = b.front.grounded && !b.rear.grounded;
    if (landedOnFront && !isCrashed) {
      const slopeN = getTerrainNormal(b.front.x, !!b.front.onWood);
      // Use macro trail slope across 130px so small rock facets never trigger false OTB crashes!
      const mhL = getTerrainHeight(b.front.x - 65);
      const mhR = getTerrainHeight(b.front.x + 65);
      const macroSlopeAngle = Math.atan2(mhR - mhL, 130);
      let frontRel = (b.ca - macroSlopeAngle) % (Math.PI * 2);
      if (frontRel > Math.PI) frontRel -= Math.PI * 2;
      if (frontRel < -Math.PI) frontRel += Math.PI * 2;
      const landImpact = Math.max(lastLandingImpact, b._frontLandImpact || 0, Math.abs(Math.min(0, b.front.vy)));
      const effRel = (b._frontLandImpact > 0) ? Math.max(frontRel, b._frontLandRel || frontRel) : frontRel;
      const inRocksFront = (typeof isInRockGarden === 'function') && isInRockGarden(b.front.x);
      const genuineAirLand = (airTime > 0.26 || landImpact > 340);

      // 1. Instant Over-The-Bars ONLY on REALLY HARD nose-first impacts (forgiving normal/sketchy landings!)
      const brutalNoseSlam = inRocksFront
        ? (b._frontLandImpact > 0 && effRel > 0.88 && landImpact > 760 && airTime > 0.35)
        : (
            (b._frontLandImpact > 0 && landImpact > 660 && effRel > 0.72) ||
            (b._frontLandImpact > 0 && landImpact > 820 && effRel > 0.56)
          );

      if (brutalNoseSlam) {
        b.cvx *= 0.55;
        b.front.vx *= 0.48;
        b.cva = Math.max(b.cva + 5.6, 5.2);
        b.rear.vy -= 250;
        b.cvy -= 90;
        b._frontLandImpact = 0;
        b._frontLandRel = 0;
        airTime = 0;
        airFlipAccum = 0;
        lastLandingImpact = 0;

        // OTB fork snaps are RARE — only on truly colossal terminal-velocity nose pile-drivers!
        const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(tuning.bikeModel) : null;
        const durability = forkSpec ? (forkSpec.durability || 1.25) : 1.25;
        const otbSeverity = landImpact * (0.72 + Math.max(0, effRel) * 0.50) + Math.max(0, b.cvx) * 0.22;
        if (!b.forkSnapped && landImpact > 940 && otbSeverity > 1580 * durability && Math.random() < 0.30 && typeof snapFork === 'function') {
          snapFork(b, b.front.x, getTerrainHeight(b.front.x), slopeN, 'Over The Bars — Fork Snapped!', '💥 OTB — FORK SNAPPED!');
        } else {
          triggerCrash('Over The Bars!');
        }
        return;
      }

      // 2. Very sharp forward nose-down touchdown (like the fork nearly parallel to the ground, ~47°+):
      // Do NOT freeze into an instant crash — let physics + gravity take over and naturally flip the bike forward over the front wheel!
      if (!inRocksFront && b._frontLandImpact > 0 && effRel > 0.82 && landImpact > 140) {
        const flipKick = (effRel - 0.66) * (4.4 + Math.min(4.8, landImpact / 120));
        b.cva = Math.max(b.cva + flipKick, 3.8);
        b.rear.vy -= Math.min(220, 65 + landImpact * 0.24);
        b.cvx *= 0.78;
      } else if (!inRocksFront && b._frontLandImpact > 0 && genuineAirLand && effRel > 0.52 && landImpact > 280) {
        // Forgiving moderate nose-heavy landing: mild pitch bump you can absorb & ride out!
        const endoTorque = (effRel - 0.48) * Math.min(1.4, landImpact / 340) * 3.2;
        b.cva += endoTorque;
        b.cvx *= 0.93;
      }
    }
    b._frontLandImpact = 0;
    b._frontLandRel = 0;

    const flips = Math.round(Math.abs(airFlipAccum) / (Math.PI * 2));
    const trickCount = (b.trick && b.trick.completed) ? b.trick.completed.length : 0;
    const didWhipTrick = b.trick && b.trick.completed && b.trick.completed.some((tr) => tr.label === 'MOTO WHIP');
    const whipDeg = Math.round(((b.whipPeak || 0) * 180) / Math.PI);
    const landedWhip = !didWhipTrick && whipDeg >= 22;
    if (landedWhip && Math.abs(b.whipAngle || 0) < 0.62) {
      const wPts = whipDeg >= 55 ? 850 : whipDeg >= 38 ? 550 : 350;
      const wLabel = whipDeg >= 55 ? `MEGA MOTO WHIP ${whipDeg}°!` : whipDeg >= 38 ? `BIG WHIP ${whipDeg}°!` : `WHIP ${whipDeg}°!`;
      score += wPts;
      showTrickToast(`${wLabel} +${wPts}`, 'perfect');
    }
    b.whipPeak = 0;
    if (airTime > 0.88 || flips >= 1 || trickCount > 0) {
      // Compare bike angle to the terrain slope under the bike
      const onWoodNow = (b.front.grounded && b.front.onWood) || (b.rear.grounded && b.rear.onWood);
      const slopeN = getTerrainNormal(b.cx, onWoodNow);
      const slopeAngle = Math.atan2(slopeN.ty, slopeN.tx);
      let relAngle = (b.ca - slopeAngle) % (Math.PI * 2);
      if (relAngle > Math.PI) relAngle -= Math.PI * 2;
      if (relAngle < -Math.PI) relAngle += Math.PI * 2;

      // Positive relAngle = nosedive (front down); negative relAngle = rear-wheel-first (ideal)
      const rearFirst = b.rear.grounded && !b.front.grounded;
      const noseFirst = b.front.grounded && !b.rear.grounded;

      let rating = 'GOOD';
      let ratingStyle = 'good';
      let ratingPts = 100;
      if (relAngle > 0.24 || (noseFirst && relAngle > 0.14) || relAngle < -0.62) {
        rating = 'BAD';
        ratingStyle = 'bad';
        ratingPts = 0;
      } else if (
        (rearFirst && relAngle >= -0.38 && relAngle <= 0.08) ||
        (relAngle >= -0.26 && relAngle <= 0.11)
      ) {
        rating = 'PERFECT';
        ratingStyle = 'perfect';
        ratingPts = 250;
      }

      const trickLabels = [];
      if (flips >= 1) {
        trickLabels.push(`${flips > 1 ? flips + 'X ' : ''}${airFlipAccum < 0 ? 'BACKFLIP' : 'FRONTFLIP'}`);
      }
      if (trickCount > 0) {
        for (let i = 0; i < trickCount; i++) {
          trickLabels.push(b.trick.completed[i].label);
        }
      }
      const trickPts = (b.trick ? b.trick.comboPts : 0) + (flips >= 1 ? flips * 500 : 0);

      if (trickLabels.length > 0) {
        const pts = trickPts + ratingPts;
        score += pts;
        showTrickToast(`${trickLabels.join(' + ')} • ${rating} LANDING! +${pts}`, ratingStyle);
      } else if (airTime > 1.45) {
        const pts = Math.round(airTime * 100) + ratingPts;
        score += pts;
        showTrickToast(`${rating} LANDING • BIG AIR ${airTime.toFixed(1)}s +${pts}`, ratingStyle);
      } else {
        score += ratingPts;
        showTrickToast(`${rating} LANDING${ratingPts > 0 ? ` +${ratingPts}` : ''}`, ratingStyle);
      }
    }
    if (b.trick) {
      b.trick.completed = [];
      b.trick.comboPts = 0;
    }
    airTime = 0;
    airFlipAccum = 0;
    lastLandingImpact = 0;

    // Balanced rear-wheel manuals (works while feathering A/D freely — no continuous hold required!)
    if (b.rear.grounded && !b.front.grounded && b.cvx > 80) {
      manualTimer += dt;
      score += Math.round(dt * 45);
      if (manualTimer > 1.0 && !manualToastDone) {
        manualToastDone = true;
        showTrickToast('STYLISH MANUAL!');
      }
    } else {
      manualTimer = 0;
      manualToastDone = false;
    }

    // Balanced front-wheel nose wheelies / nose manuals
    if (b.front.grounded && !b.rear.grounded && b.cvx > 80) {
      b.noseManualTimer = (b.noseManualTimer || 0) + dt;
      score += Math.round(dt * 55);
      if (b.noseManualTimer > 0.9 && !b.noseManualToastDone) {
        b.noseManualToastDone = true;
        showTrickToast('SICK NOSE MANUAL!');
      }
    } else {
      b.noseManualTimer = 0;
      b.noseManualToastDone = false;
    }
  }

  // Head / helmet wipeout check (matched to scaled-up realistic adult rider & Superman/Seat Grab poses)
  const isExtended = b.trick && (b.trick.active === 'superman' || b.trick.active === 'seatgrab');
  const headPos = isExtended ? localToWorld(b, 4, -82) : localToWorld(b, -4, -106);
  const headGround = getTerrainHeight(headPos.x);
  if (headPos.y > headGround - 8) {
    triggerCrash('Over The Bars');
  }
}

// =========================================================================
// 6. PARTICLES (SPARK STREAKS, TUMBLING LOAM CLODS & BILLOWING DUST)
// =========================================================================
function spawnSparks(x, y, count) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 110 + Math.random() * 280;
    const maxLife = 0.28 + Math.random() * 0.34;
    particles.push({
      type: 'spark',
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 95,
      r: 1.5 + Math.random() * 1.8,
      life: maxLife,
      maxLife,
      color: Math.random() < 0.45 ? '#fef08a' : '#fb923c'
    });
  }
}

function spawnDirtSpray(x, y, vx, vy, count, color) {
  for (let i = 0; i < count; i++) {
    const maxLife = 0.35 + Math.random() * 0.32;
    particles.push({
      type: 'dirt',
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 4,
      vx: vx + (Math.random() - 0.5) * 75,
      vy: vy - Math.random() * 60,
      r: 1.8 + Math.random() * 3.0,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 14,
      life: maxLife,
      maxLife,
      color
    });
  }
}

function spawnLandingDust(x, y, impact) {
  const count = Math.min(14, Math.floor(impact / 52));
  const isCanyon = (typeof tuning !== 'undefined' && tuning.difficulty === 'black_extreme');
  const col = isCanyon ? '#b86842' : '#7a593a';
  for (let i = 0; i < count; i++) {
    const maxLife = 0.48 + Math.random() * 0.42;
    particles.push({
      type: 'dust',
      x: x + (Math.random() - 0.5) * 26,
      y: y - 3,
      vx: (Math.random() - 0.5) * 135,
      vy: -22 - Math.random() * 65,
      r: 6 + Math.random() * 7,
      size: 3.6 + Math.random() * 2.2,
      life: maxLife,
      maxLife,
      color: col
    });
  }
}

function spawnBatteryExplosion(x, y) {
  // Brilliant yellow-white core + blazing orange/red fireball + thick black lithium smoke + electric sparks
  const fireColors = ['#fef08a', '#facc15', '#fb923c', '#f97316', '#ef4444'];
  for (let i = 0; i < 34; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 65 + Math.random() * 290;
    const maxLife = 0.38 + Math.random() * 0.48;
    const r = 7 + Math.random() * 14;
    particles.push({
      type: 'fire',
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 16,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 90,
      r,
      size: r * 1.15,
      life: maxLife,
      maxLife,
      color: fireColors[Math.floor(Math.random() * fireColors.length)]
    });
  }
  for (let i = 0; i < 24; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 30 + Math.random() * 145;
    const maxLife = 0.75 + Math.random() * 0.85;
    const r = 10 + Math.random() * 14;
    particles.push({
      type: 'smoke',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 75,
      r,
      size: r * 1.3,
      life: maxLife,
      maxLife,
      color: Math.random() < 0.5 ? '#1f2937' : '#374151'
    });
  }
  spawnSparks(x, y, 28);
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.type === 'dust') {
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.28, dt);
      p.vy -= 14 * dt; // Gentle buoyant billow
      p.r += 18 * dt;
    } else if (p.type === 'fire') {
      p.vx *= Math.pow(0.26, dt);
      p.vy *= Math.pow(0.32, dt);
      p.vy -= 75 * dt;
      p.r += 12 * dt;
    } else if (p.type === 'smoke') {
      p.vx *= Math.pow(0.22, dt);
      p.vy *= Math.pow(0.35, dt);
      p.vy -= 52 * dt;
      p.r += 22 * dt;
    } else if (p.type === 'dirt') {
      p.vy += 380 * dt;
      p.rot += p.vrot * dt;
    } else {
      p.vy += 340 * dt;
    }
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    if (p.type === 'fire') {
      const fg = ctx.createRadialGradient(p.x, p.y, p.r * 0.1, p.x, p.y, p.r);
      fg.addColorStop(0, `rgba(255, 251, 210, ${Math.min(1, alpha * 1.2).toFixed(3)})`);
      fg.addColorStop(0.45, p.color);
      fg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'smoke') {
      const sg = ctx.createRadialGradient(p.x, p.y, p.r * 0.15, p.x, p.y, p.r);
      sg.addColorStop(0, `rgba(28, 32, 38, ${(alpha * 0.68).toFixed(3)})`);
      sg.addColorStop(0.6, `rgba(55, 65, 81, ${(alpha * 0.35).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(55, 65, 81, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'spark') {
      const tailX = p.x - p.vx * 0.032;
      const tailY = p.y - p.vy * 0.032;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.r * 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'dust') {
      const dg = ctx.createRadialGradient(p.x, p.y, p.r * 0.1, p.x, p.y, p.r);
      dg.addColorStop(0, `rgba(196, 162, 118, ${(alpha * 0.42).toFixed(3)})`);
      dg.addColorStop(0.55, `rgba(166, 134, 94, ${(alpha * 0.22).toFixed(3)})`);
      dg.addColorStop(1, 'rgba(166, 134, 94, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Faceted tumbling dirt/loam clod
      ctx.globalAlpha = Math.min(1, alpha * 1.35);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.r, -p.r * 0.4);
      ctx.lineTo(0, -p.r);
      ctx.lineTo(p.r, -p.r * 0.2);
      ctx.lineTo(p.r * 0.6, p.r * 0.9);
      ctx.lineTo(-p.r * 0.7, p.r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
