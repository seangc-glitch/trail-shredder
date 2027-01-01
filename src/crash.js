// =========================================================================
// 5B. FORK-FLEX/SNAP DAMAGE & POSITION-BASED RAGDOLL CRASH PHYSICS
// =========================================================================
function startForkSnapFlex(b, hitX, hitY, normal) {
  if (!b || b.forkSnapped || b.forkFlexing) return;
  b.forkFlexing = true;
  b.forkFlexTimer = 0;
  b.forkFlexDur = 0.085;
  b.forkFlexAmt = 0.25;
  b.forkSnapData = { hitX, hitY, normal: { nx: normal.nx, ny: normal.ny, tx: normal.tx, ty: normal.ty } };
  // Crisp stress jolt + metallic creak + sparks at the crown right before shearing!
  b.cvx *= 0.88;
  b.cva = Math.max(-4.0, Math.min(4.0, b.cva + 0.65));
  const crownTop = localToWorld(b, b.front.mountX, b.front.mountY);
  spawnSparks(crownTop.x + (b.front.x - crownTop.x) * 0.36, crownTop.y + (b.front.y - crownTop.y) * 0.36, 7);
  if (typeof SoundEngine !== 'undefined' && SoundEngine.playForkFlexCreak) {
    SoundEngine.playForkFlexCreak();
  }
}

function snapFork(b, hitX, hitY, normal, customReason = 'Fork Snapped!', customToast = null) {
  if (b.forkSnapped) return;
  b.forkFlexing = false;
  b.forkFlexAmt = 1.0;
  b.forkSnapped = true;

  const crownTop = localToWorld(b, b.front.mountX, b.front.mountY);
  const dx = b.front.x - crownTop.x;
  const dy = b.front.y - crownTop.y;
  const forkAngle = Math.atan2(dy, dx);
  const snapX = crownTop.x + dx * 0.48;
  const snapY = crownTop.y + dy * 0.48;

  // Detach the front wheel + lower fork legs as an independent tumbling rigid body
  b.detachedFront = {
    x: b.front.x,
    y: b.front.y,
    vx: b.front.vx * 0.55 + normal.nx * 190,
    vy: b.front.vy * 0.4 - 140,
    radius: b.front.radius,
    spin: b.front.spin,
    angularVel: b.front.angularVel,
    legAngle: forkAngle,
    legVA: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 5),
    lowerLen: tuning.bikeModel === 'monster' ? 54 : 40
  };

  // Controlled forward pitch on the broken frame (no violent fling)
  b.cva = Math.max(-5.0, Math.min(5.0, b.cva + 2.2));
  b.cvx *= 0.68;
  b.cvy = Math.min(b.cvy, 120);

  // Metallic sparks + dirt explosion at the snap point
  spawnSparks(snapX, snapY, 18);
  spawnLandingDust(hitX, hitY, 550);
  triggerCrash(customReason, true, customToast);
}

function explodeBattery(b) {
  if (!b || b.batteryExploded) return;
  b.batteryExploded = true;

  const batPos = localToWorld(b, 8, -4);
  if (typeof spawnBatteryExplosion === 'function') {
    spawnBatteryExplosion(batPos.x, batPos.y);
  } else {
    spawnSparks(batPos.x, batPos.y, 26);
  }

  // Concussive thermal-runaway blast kick on chassis
  b.cvy -= 255;
  b.cvx *= 0.72;
  b.cva = Math.max(-6.0, Math.min(6.0, b.cva - 3.6));

  if (typeof SoundEngine !== 'undefined' && SoundEngine.playBatteryExplosion) {
    SoundEngine.playBatteryExplosion();
  }
  triggerCrash('⚡ Battery Exploded!', true, '💥 BATTERY EXPLODED!');
}

function createRagdoll(b, forkSnap) {
  // Seed ragdoll nodes directly from live scaled-up human rider pose for seamless transition
  const pose = getRiderPose(b);
  const pts = [
    { name: 'head',     p: pose.head,        r: 14 },
    { name: 'shoulder', p: pose.shoulder,    r: 8 },
    { name: 'hip',      p: pose.hip,         r: 9 },
    { name: 'elbow',    p: pose.nearElbow,   r: 6 },
    { name: 'hand',     p: pose.bar,         r: 5.5 },
    { name: 'knee',     p: pose.nearKnee,    r: 7 },
    { name: 'foot',     p: pose.pedals.near, r: 6.5 }
  ];

  // Eject rider forward & slightly upward over the handlebars
  const ejectVx = forkSnap ? 145 : 95;
  const ejectVy = forkSnap ? -185 : -135;

  const nodes = pts.map((pt, idx) => ({
    name: pt.name,
    x: pt.p.x,
    y: pt.p.y,
    px: pt.p.x,
    py: pt.p.y,
    vx: b.cvx * 1.05 + ejectVx + (idx === 0 ? 55 : 0),
    vy: b.cvy * 0.85 + ejectVy - (idx === 0 ? 45 : 0),
    r: pt.r
  }));

  const makeLink = (a, c) => ({
    a,
    b: c,
    len: Math.hypot(nodes[a].x - nodes[c].x, nodes[a].y - nodes[c].y)
  });

  return {
    nodes,
    links: [
      makeLink(0, 1), // head - shoulder
      makeLink(1, 2), // shoulder - hip
      makeLink(1, 3), // shoulder - elbow
      makeLink(3, 4), // elbow - hand
      makeLink(2, 5), // hip - knee
      makeLink(5, 6), // knee - foot
      makeLink(0, 2)  // posture brace (keeps head from folding into hip)
    ]
  };
}

function stepRagdoll(dt) {
  if (!ragdoll) return;
  const SUBS = 4;
  const subDt = dt / SUBS;
  const GRAV = 940;
  const nodes = ragdoll.nodes;
  const links = ragdoll.links;

  for (let s = 0; s < SUBS; s++) {
    // 1. Predict positions with gravity
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.px = n.x;
      n.py = n.y;
      n.vy += GRAV * subDt;
      n.x += n.vx * subDt;
      n.y += n.vy * subDt;
    }

    // 2. Relax bone length constraints
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 0; i < links.length; i++) {
        const l = links[i];
        const na = nodes[l.a];
        const nb = nodes[l.b];
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        // Posture brace (last link) only enforces minimum length
        if (i === links.length - 1 && dist >= l.len * 0.78) continue;
        const target = i === links.length - 1 ? l.len * 0.78 : l.len;
        const diff = (dist - target) / dist;
        const corrX = dx * diff * 0.5;
        const corrY = dy * diff * 0.5;
        na.x += corrX;
        na.y += corrY;
        nb.x -= corrX;
        nb.y -= corrY;
      }
    }

    // 3. Terrain collision + tumble friction
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const surfY = getTerrainHeight(n.x);
      const pen = (n.y + n.r) - surfY;
      if (pen > 0) {
        const tn = getTerrainNormal(n.x, false);
        n.x += tn.nx * pen;
        n.y += tn.ny * pen;

        // Compute impact speed & apply tumble friction
        const ivx = (n.x - n.px) / subDt;
        const ivy = (n.y - n.py) / subDt;
        const vn = ivx * tn.nx + ivy * tn.ny;
        if (-vn > 210 && Math.random() < 0.25) {
          spawnDirtSpray(n.x, surfY, -ivx * 0.2, -55, 2, (typeof tuning !== 'undefined' && tuning.difficulty === 'black_extreme') ? '#a04b28' : '#6e4e2e');
        }
        const vt = ivx * tn.tx + ivy * tn.ty;
        const bounce = -vn > 160 ? -vn * 0.22 : 0;
        const slidVt = vt * 0.86;
        n.px = n.x - (tn.tx * slidVt + tn.nx * bounce) * subDt;
        n.py = n.y - (tn.ty * slidVt + tn.ny * bounce) * subDt;
      }
    }

    // 4. Derive velocities from updated positions
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.vx = ((n.x - n.px) / subDt) * 0.996;
      n.vy = ((n.y - n.py) / subDt) * 0.996;
    }
  }
}

function initCrashBikeTumble(b, forkSnap = false) {
  if (!b) return;
  const side = Math.random() < 0.5 ? 1 : -1;
  const spd = Math.hypot(b.cvx || 0, b.cvy || 0);
  const energy = Math.min(1.85, Math.max(0.48, spd / 400));
  b.crashSide = side;
  b.crashRoll = (b.whipAngle || 0) * -0.44;
  b.crashYaw = (b.whipAngle || 0);
  b.crashRollVel = side * (2.6 + Math.random() * 3.1) * energy;
  b.crashYawVel = (Math.random() < 0.5 ? 1 : -1) * (1.8 + Math.random() * 3.2) * energy;
  b.crashZ = 0;
  b.crashVz = side * (0.45 + Math.random() * 0.72) * energy;
  b.crashFallAngle = side * (Math.PI * 0.46 + (Math.random() - 0.5) * 0.08);
  b.crashLayDrop = Math.abs(Math.sin(b.crashRoll)) * 21;
  // Ensure lively end-over-end tumble spin on OTB / fork-snap crashes
  if (Math.abs(b.cva || 0) < 3.4) {
    const dir = (b.cva >= 0 ? 1 : -1);
    b.cva = (b.cva || 0) + dir * (forkSnap ? 3.2 : 2.5 + Math.random() * 2.1) * energy;
  }
}

function stepCrashedBike(b, dt) {
  if (!b) return;
  const SUBS = 4;
  const subDt = dt / SUBS;
  const GRAV = 940;

  // Update detached front wheel & lower fork legs if snapped
  if (b.forkSnapped && b.detachedFront) {
    const df = b.detachedFront;
    for (let s = 0; s < SUBS; s++) {
      df.vy += GRAV * subDt;
      df.x += df.vx * subDt;
      df.y += df.vy * subDt;
      df.legAngle += df.legVA * subDt;
      df.spin = (df.spin + df.angularVel * subDt) % (Math.PI * 2);

      const surfY = getTerrainHeight(df.x);
      const pen = (df.y + df.radius) - surfY;
      if (pen > 0) {
        const n = getTerrainNormal(df.x, false);
        df.x += n.nx * pen;
        df.y += n.ny * pen;
        const vn = df.vx * n.nx + df.vy * n.ny;
        if (vn < 0) {
          df.vx -= n.nx * vn * 1.32;
          df.vy -= n.ny * vn * 1.32;
        }
        const vt = df.vx * n.tx + df.vy * n.ty;
        df.angularVel = vt / df.radius;
        df.legVA *= 0.94;
        df.vx *= 0.992;
      }
    }
  }

  // Tumble & slide the bike chassis in full 3D without player input
  for (let s = 0; s < SUBS; s++) {
    b.cvy += GRAV * subDt;
    b.rear.vy += GRAV * subDt;
    if (!b.forkSnapped) b.front.vy += GRAV * subDt;

    b.cvx *= Math.pow(0.990, subDt * 60);
    // Keep energetic tumbling spin while airborne or rolling fast
    const anyGround = b.rear.grounded || (!b.forkSnapped && b.front.grounded);
    b.cva *= Math.pow(anyGround ? 0.958 : 0.985, subDt * 60);

    solveSuspensionStrut(b, b.rear, subDt);
    if (!b.forkSnapped) solveSuspensionStrut(b, b.front, subDt);

    b.cx += b.cvx * subDt;
    b.cy += b.cvy * subDt;
    b.ca += b.cva * subDt;

    b.rear.x += b.rear.vx * subDt;
    b.rear.y += b.rear.vy * subDt;
    lockWheelToRail(b, b.rear);

    if (!b.forkSnapped) {
      b.front.x += b.front.vx * subDt;
      b.front.y += b.front.vy * subDt;
      lockWheelToRail(b, b.front);
    }

    // Ground contact for rear wheel (and front wheel if still attached)
    solveWheelTerrain(b, b.rear, true, subDt);
    if (!b.forkSnapped) solveWheelTerrain(b, b.front, false, subDt);

    // 3D tumble dynamics: roll, yaw, lateral drift & gravity fall-over onto side
    const side = b.crashSide || 1;
    const fallTarget = (typeof b.crashFallAngle === 'number') ? b.crashFallAngle : (side * 1.45);
    let hitGroundThisSub = b.rear.grounded || (!b.forkSnapped && b.front.grounded);
    let maxImpactThisSub = 0;

    // Properly damped rigid-body impulse solver for handlebars, head-tube, saddle & pedals/BB
    const contactPts = [
      { lx: b.front.mountX, ly: b.front.mountY - 10 }, // bar top
      { lx: b.front.mountX + 12, ly: b.front.mountY - 2 }, // head tube / stem
      { lx: -34, ly: -46 }, // saddle
      { lx: -12, ly: 23 }   // BB / crank
    ];
    if (b.forkSnapped) {
      contactPts.push({ lx: b.front.mountX + 12, ly: b.front.mountY + 24 });
    }
    for (let i = 0; i < contactPts.length; i++) {
      const wp = localToWorld(b, contactPts[i].lx, contactPts[i].ly);
      const sy = getTerrainHeight(wp.x);
      const pen = wp.y - sy;
      if (pen > 0) {
        hitGroundThisSub = true;
        const tn = getTerrainNormal(wp.x, false);
        const corr = Math.min(pen, 22) * 0.58;
        b.cx += tn.nx * corr;
        b.cy += tn.ny * corr;

        const rx = wp.x - b.cx;
        const ry = wp.y - b.cy;
        const pvx = b.cvx - b.cva * ry;
        const pvy = b.cvy + b.cva * rx;
        const vn = pvx * tn.nx + pvy * tn.ny;

        if (vn < 0) {
          maxImpactThisSub = Math.max(maxImpactThisSub, -vn);
          const rn = rx * tn.ny - ry * tn.nx;
          const invM = (1 / b.mass) + (rn * rn) / b.inertia;
          const restitution = 0.24;
          const j = -(1 + restitution) * vn / invM;

          b.cvx += (j * tn.nx) / b.mass;
          b.cvy += (j * tn.ny) / b.mass;
          b.cva += (rn * j) / b.inertia;

          // Coulomb sliding friction along terrain tangent
          const vt = pvx * tn.tx + pvy * tn.ty;
          const rt = rx * tn.ty - ry * tn.tx;
          const invMt = (1 / b.mass) + (rt * rt) / b.inertia;
          const mu = 0.52;
          const jt = Math.max(-mu * j, Math.min(mu * j, -vt / invMt));

          b.cvx += (jt * tn.tx) / b.mass;
          b.cvy += (jt * tn.ty) / b.mass;
          b.cva += (rt * jt) / b.inertia;

          // Asymmetric 3D roll/yaw tumble kicks on hard ground impacts
          if (-vn > 95) {
            const kick = Math.min(4.2, (-vn - 80) / 145);
            b.crashRollVel = (b.crashRollVel || 0) + (Math.random() - 0.38) * side * kick * 1.45;
            b.crashYawVel = (b.crashYawVel || 0) + (Math.random() - 0.5) * kick * 2.1;
          }

          if (-vn > 155 && Math.random() < 0.35) {
            const dirtCol = (typeof tuning !== 'undefined' && tuning.difficulty === 'black_extreme') ? '#a04b28' : '#78350f';
            spawnDirtSpray(wp.x, sy, -pvx * 0.18, -45, 2, dirtCol);
          }
        }
      }
    }

    const cSpd = Math.hypot(b.cvx, b.cvy);
    // Integrate 3D crash roll, yaw & lateral skid Z
    b.crashRoll = (b.crashRoll || 0) + (b.crashRollVel || 0) * subDt;
    b.crashYaw = (b.crashYaw || 0) + (b.crashYawVel || 0) * subDt;
    b.crashZ = Math.max(-0.85, Math.min(0.85, (b.crashZ || 0) + (b.crashVz || 0) * subDt));

    if (hitGroundThisSub) {
      // Gravity tip-over torque pulls bike cleanly onto its side once slowing or tilted
      const rollErr = fallTarget - b.crashRoll;
      const tipStrength = (cSpd < 340 || Math.abs(b.crashRoll) > 0.25) ? 9.5 : 3.2;
      b.crashRollVel = (b.crashRollVel || 0) + rollErr * tipStrength * subDt;
      b.crashRollVel *= Math.pow(Math.abs(rollErr) < 0.22 ? 0.86 : 0.94, subDt * 60);
      b.crashYawVel = (b.crashYawVel || 0) * Math.pow(0.93, subDt * 60);
      b.crashVz = (b.crashVz || 0) * Math.pow(0.91, subDt * 60);

      // Soft ground stop so the bike thuds down flat on its side instead of rolling through dirt
      if (Math.abs(b.crashRoll) > Math.abs(fallTarget)) {
        b.crashRoll = fallTarget;
        if (Math.abs(b.crashRollVel) > 0.8) {
          b.crashRollVel = -b.crashRollVel * 0.22;
        } else {
          b.crashRollVel = 0;
        }
      }
      if (maxImpactThisSub > 110 && cSpd > 80) {
        b.crashRollVel += side * Math.min(2.2, maxImpactThisSub / 280) * 0.4;
      }
    } else {
      b.crashRollVel = (b.crashRollVel || 0) * Math.pow(0.992, subDt * 60);
      b.crashYawVel = (b.crashYawVel || 0) * Math.pow(0.992, subDt * 60);
      b.crashVz = (b.crashVz || 0) * Math.pow(0.985, subDt * 60);
    }

    b.crashRoll = Math.max(-Math.PI * 0.52, Math.min(Math.PI * 0.52, b.crashRoll));
    const layFrac = Math.abs(Math.sin(b.crashRoll));

    // Real dirt-digging Coulomb & static friction so crashed bikes stop cleanly instead of sliding away!
    if (hitGroundThisSub) {
      const gN = getTerrainNormal(b.cx, false);
      const vt = b.cvx * gN.tx + b.cvy * gN.ty;
      const muSlide = 0.62 + layFrac * 1.25;
      const decel = GRAV * muSlide * subDt;
      if (Math.abs(vt) < 26 && layFrac > 0.35) {
        // Static friction arrest on dirt (holds fallen bike completely still even on a slope!)
        b.cvx -= gN.tx * vt;
        b.cvy -= gN.ty * vt;
        b.rear.vx = 0; b.rear.vy = 0; b.rear.angularVel = 0;
        if (!b.forkSnapped) { b.front.vx = 0; b.front.vy = 0; b.front.angularVel = 0; }
        b.cva *= 0.80;
        b.crashRollVel *= 0.80;
        b.crashYawVel *= 0.80;
        b.crashVz *= 0.78;
      } else {
        const drag = Math.min(Math.abs(vt), decel) * Math.sign(vt);
        b.cvx -= gN.tx * drag;
        b.cvy -= gN.ty * drag;
        b.rear.vx -= gN.tx * drag;
        b.rear.vy -= gN.ty * drag;
        b.rear.angularVel *= Math.pow(layFrac > 0.35 ? 0.90 : 0.96, subDt * 60);
        if (!b.forkSnapped) {
          b.front.vx -= gN.tx * drag;
          b.front.vy -= gN.ty * drag;
          b.front.angularVel *= Math.pow(layFrac > 0.35 ? 0.90 : 0.96, subDt * 60);
        }
        if (Math.abs(vt) > 95 && layFrac > 0.35 && Math.random() < 0.25) {
          const dirtCol = (typeof tuning !== 'undefined' && tuning.difficulty === 'black_extreme') ? '#a04b28' : '#78350f';
          spawnDirtSpray(b.cx, getTerrainHeight(b.cx), -gN.tx * Math.sign(vt) * 55, -35, 1, dirtCol);
        }
      }
    }

    // Dynamic wheel-standoff grounding so EVERY bike size (26", 29", Monster 400) rests flush on the dirt when fallen!
    const wheelBotY = b.forkSnapped
      ? (b.rear.y + b.rear.radius)
      : Math.max(b.rear.y + b.rear.radius, b.front.y + b.front.radius);
    const standHeight = Math.max(12, wheelBotY - b.cy);
    b.crashLayDrop = Math.max(0, standHeight - 13) * layFrac;

    // Hard safety clamps so the crashed frame can never explode or fling
    if (cSpd > 1100) {
      const sc = 1100 / cSpd;
      b.cvx *= sc;
      b.cvy *= sc;
    }
    b.cva = Math.max(-9.0, Math.min(9.0, b.cva));

    lockWheelToRail(b, b.rear);
    if (!b.forkSnapped) lockWheelToRail(b, b.front);
  }

  // Lingering lithium battery smoke & sparks after a Qlife CityOne 2.0 battery explosion
  if (b && b.batteryExploded && Math.random() < 0.45) {
    const batPos = localToWorld(b, 8, -4);
    particles.push({
      type: 'smoke',
      x: batPos.x + (Math.random() - 0.5) * 10,
      y: batPos.y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 45,
      vy: -45 - Math.random() * 55,
      r: 7 + Math.random() * 6,
      size: 11,
      life: 0.65,
      maxLife: 0.65,
      color: '#27272a'
    });
    if (Math.random() < 0.25) spawnSparks(batPos.x, batPos.y, 2);
  }
}
