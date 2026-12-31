// =========================================================================
// 5B. FORK-FLEX/SNAP DAMAGE, HARDTAIL WHEEL TACO & RAGDOLL CRASH PHYSICS
// =========================================================================
function startForkSnapFlex(b, hitX, hitY, normal) {
  if (!b || b.forkSnapped || b.forkFlexing) return;
  b.forkFlexing = true;
  b.forkFlexTimer = 0;
  b.forkFlexDur = 0.21;
  b.forkFlexAmt = 0.18;
  b.forkSnapData = { hitX, hitY, normal: { nx: normal.nx, ny: normal.ny, tx: normal.tx, ty: normal.ty } };
  // Initial stress jolt + metallic creak + warning sparks at the crown before the stanchions shear!
  b.cvx *= 0.84;
  b.cva = Math.max(-4.0, Math.min(4.0, b.cva + 0.85));
  const crownTop = localToWorld(b, b.front.mountX, b.front.mountY);
  spawnSparks(crownTop.x + (b.front.x - crownTop.x) * 0.38, crownTop.y + (b.front.y - crownTop.y) * 0.38, 6);
  if (typeof SoundEngine !== 'undefined' && SoundEngine.playForkFlexCreak) {
    SoundEngine.playForkFlexCreak();
  }
}

function snapFork(b, hitX, hitY, normal) {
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
  triggerCrash('Fork Snapped!', true);
}

function tacoRearWheel(b, hitX, hitY, normal) {
  if (!b || b.rearWheelTaco) return;
  b.rearWheelTaco = true;
  b.rearTacoAmt = 0.22;

  // Metallic spoke-snap + rim-buckle sparks & dust explosion
  spawnSparks(b.rear.x, b.rear.y, 18);
  spawnLandingDust(hitX, hitY, 560);
  if (typeof SoundEngine !== 'undefined' && SoundEngine.playWheelTaco) {
    SoundEngine.playWheelTaco();
  }

  // Rear end collapses abruptly into the dirt as the rim folds sideways
  b.cvx *= 0.56;
  b.cva = Math.max(-5.0, Math.min(5.0, b.cva - 2.3));
  b.rear.angularVel *= 0.12;
  triggerCrash("Taco'd the Rear Wheel!", false, "💥 REAR WHEEL TACO'D!");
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
          spawnDirtSpray(n.x, surfY, -ivx * 0.2, -55, 2, 'rgba(160, 120, 80, 0.7)');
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

function stepCrashedBike(b, dt) {
  if (!b) return;
  const SUBS = 4;
  const subDt = dt / SUBS;
  const GRAV = 940;

  if (b.rearWheelTaco && (b.rearTacoAmt || 0) < 1.0) {
    b.rearTacoAmt = Math.min(1.0, (b.rearTacoAmt || 0) + dt * 8.5);
  }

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

  // Tumble & slide the bike chassis without player input
  for (let s = 0; s < SUBS; s++) {
    b.cvy += GRAV * subDt;
    b.rear.vy += GRAV * subDt;
    if (!b.forkSnapped) b.front.vy += GRAV * subDt;

    b.cvx *= Math.pow(0.992, subDt * 60);
    b.cva *= Math.pow(0.94, subDt * 60);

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

    // Properly damped rigid-body impulse solver for handlebars, head-tube, fork stub & saddle
    const contactPts = [
      { lx: b.front.mountX, ly: b.front.mountY - 6 },
      { lx: -34, ly: -44 },
      { lx: -12, ly: 23 }
    ];
    if (b.forkSnapped) {
      contactPts.push({ lx: b.front.mountX + 12, ly: b.front.mountY + 24 });
    }
    for (let i = 0; i < contactPts.length; i++) {
      const wp = localToWorld(b, contactPts[i].lx, contactPts[i].ly);
      const sy = getTerrainHeight(wp.x);
      const pen = wp.y - sy;
      if (pen > 0) {
        const tn = getTerrainNormal(wp.x, false);
        const corr = Math.min(pen, 22) * 0.55;
        b.cx += tn.nx * corr;
        b.cy += tn.ny * corr;

        const rx = wp.x - b.cx;
        const ry = wp.y - b.cy;
        const pvx = b.cvx - b.cva * ry;
        const pvy = b.cvy + b.cva * rx;
        const vn = pvx * tn.nx + pvy * tn.ny;

        if (vn < 0) {
          const rn = rx * tn.ny - ry * tn.nx;
          const invM = (1 / b.mass) + (rn * rn) / b.inertia;
          const restitution = 0.08;
          const j = -(1 + restitution) * vn / invM;

          b.cvx += (j * tn.nx) / b.mass;
          b.cvy += (j * tn.ny) / b.mass;
          b.cva += (rn * j) / b.inertia;

          // Coulomb sliding friction along terrain tangent
          const vt = pvx * tn.tx + pvy * tn.ty;
          const rt = rx * tn.ty - ry * tn.tx;
          const invMt = (1 / b.mass) + (rt * rt) / b.inertia;
          const mu = 0.55;
          const jt = Math.max(-mu * j, Math.min(mu * j, -vt / invMt));

          b.cvx += (jt * tn.tx) / b.mass;
          b.cvy += (jt * tn.ty) / b.mass;
          b.cva += (rt * jt) / b.inertia;

          if (-vn > 170 && Math.random() < 0.3) {
            spawnDirtSpray(wp.x, sy, -pvx * 0.18, -40, 2, '#78350f');
          }
        }
      }
    }

    // Hard safety clamps so the crashed frame can never explode or fling
    const cSpd = Math.hypot(b.cvx, b.cvy);
    if (cSpd > 1100) {
      const sc = 1100 / cSpd;
      b.cvx *= sc;
      b.cvy *= sc;
    }
    b.cva = Math.max(-7.5, Math.min(7.5, b.cva));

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
