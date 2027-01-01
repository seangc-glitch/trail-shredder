// =========================================================================
// 4. PROCEDURAL TRAIL GENERATOR & WOODEN FEATURES
// =========================================================================
function getSectionLen() {
  if (tuning.difficulty === 'dhpark') return 24000;
  if (tuning.difficulty === 'black_extreme') return 15600;
  if (tuning.difficulty === 'aline') return 15600;
  if (tuning.difficulty === 'test_chatter') return 3600;
  if (tuning.difficulty === 'test_whoops') return 3400;
  if (tuning.difficulty === 'test_stairs') return 2100;
  if (tuning.difficulty === 'test_huck') return 7600;
  if (tuning.difficulty === 'test_rocks') return 2300;
  if (tuning.difficulty === 'test_gout') return 2300;
  return SECTION_LEN;
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const _sectionFeatureCache = new Map();

function getSectionFeatures(secIdx) {
  const cacheKey = `${tuning.difficulty}:${runSeed}:${secIdx}`;
  const cached = _sectionFeatureCache.get(cacheKey);
  if (cached) return cached;
  const _feats = _computeSectionFeatures(secIdx);
  if (_sectionFeatureCache.size > 24) {
    const oldest = _sectionFeatureCache.keys().next().value;
    _sectionFeatureCache.delete(oldest);
  }
  _sectionFeatureCache.set(cacheKey, _feats);
  return _feats;
}

function _hashTrailSeed(diffStr, rSeed, secIdx) {
  let h = 2166136261 >>> 0;
  const s = `${diffStr}|${rSeed}|${secIdx}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= Math.imul((secIdx + 1) | 0, 2654435761);
  return h >>> 0;
}

function _trailPrng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _shuffleBlocks(pool, rng, avoidStartKind = null) {
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  // Avoid consecutive identical kinds
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].kind === arr[i - 1].kind) {
      let swapIdx = -1;
      for (let k = i + 1; k < arr.length; k++) {
        if (arr[k].kind !== arr[i - 1].kind) { swapIdx = k; break; }
      }
      if (swapIdx === -1) {
        for (let k = 0; k < i - 1; k++) {
          if (arr[k].kind !== arr[i - 1].kind && (k === 0 || arr[k - 1].kind !== arr[i].kind) && arr[k + 1].kind !== arr[i].kind) {
            swapIdx = k; break;
          }
        }
      }
      if (swapIdx !== -1) {
        const tmp = arr[i]; arr[i] = arr[swapIdx]; arr[swapIdx] = tmp;
      }
    }
  }
  if (avoidStartKind && arr.length > 1 && arr[0].kind === avoidStartKind) {
    for (let k = 1; k < arr.length; k++) {
      if (arr[k].kind !== avoidStartKind) {
        const tmp = arr[0]; arr[0] = arr[k]; arr[k] = tmp;
        break;
      }
    }
  }
  return arr;
}

function _placeBlockList(base, secLen, startCursor, blocks, rng, features, opts = {}) {
  const padMin = opts.padMin != null ? opts.padMin : 400;
  const padMax = opts.padMax != null ? opts.padMax : 680;
  const endPad = opts.endPad != null ? opts.endPad : 420;
  const limitX = base + secLen - endPad;
  let cursor = base + startCursor;

  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const span = blk.totalLen;
    if (cursor + span > limitX) continue;
    const scale = blk.noScale ? 1.0 : (0.91 + rng() * 0.18);
    blk.place(cursor, scale, rng, features);
    const pad = padMin + rng() * (padMax - padMin) + (blk.extraAfter || 0);
    cursor += span + pad;
  }
}

function _computeSectionFeatures(secIdx) {
  const base = secIdx * getSectionLen();
  const cfg = DIFF_CONFIG[tuning.difficulty] || DIFF_CONFIG.blue;
  const features = [];

  if (tuning.difficulty === 'test_chatter') {
    // Dedicated Trail Chatter & Washboard Proving Ground
    features.push({
      type: 'chatter',
      label: 'TRAIL CHATTER (LIGHT)',
      x0: base + 480,
      x1: base + 1780,
      amp: 1.05
    });
    features.push({
      type: 'chatter',
      label: 'WASHBOARD (HEAVY)',
      x0: base + 2150,
      x1: base + 3400,
      amp: 1.42
    });
    return features;
  }

  if (tuning.difficulty === 'test_whoops') {
    // Dedicated Rebound Whoops Track (smooth 22cm rollers tuned to test tracking without launching bikes!)
    features.push({
      type: 'rollers',
      label: 'REBOUND WHOOPS',
      x0: base + 480,
      x1: base + 2980,
      count: 8,
      height: 22
    });
    return features;
  }

  if (tuning.difficulty === 'test_stairs') {
    // Dedicated Square-Edge Staircase Track
    features.push({
      type: 'stairSet',
      label: '7-STEP STAIRCASE',
      x0: base + 480,
      x1: base + 1650,
      height: 155,
      steps: 7
    });
    return features;
  }

  if (tuning.difficulty === 'test_huck') {
    // Dedicated Huck-to-Flat Drop Track (Medium -> Mega) with long flat landing & run-in zones
    features.push({
      type: 'huckFlat',
      label: 'HUCK TO FLAT (MED)',
      x0: base + 650,
      x1: base + 1450,
      height: 155
    });
    features.push({
      type: 'huckFlat',
      label: 'MEGA HUCK TO FLAT',
      x0: base + 4000,
      x1: base + 5000,
      height: 270
    });
    return features;
  }

  if (tuning.difficulty === 'test_rocks') {
    // Dedicated Rock Garden Proving Ground
    features.push({
      type: 'rocks',
      label: 'ROCK GARDEN',
      x0: base + 480,
      x1: base + 1950,
      amp: 1.5
    });
    return features;
  }

  if (tuning.difficulty === 'test_gout') {
    // Dedicated High-G Compression Bowl Track
    features.push({
      type: 'gout',
      label: 'G-OUT COMPRESSION BOWL',
      x0: base + 520,
      x1: base + 1920,
      depth: 145
    });
    return features;
  }

  if (tuning.difficulty === 'aline') {
    // WHISTLER A-LINE: Expanded, generously spaced jump park with randomized feature ordering!
    const rng = _trailPrng(_hashTrailSeed('aline', runSeed, secIdx));
    const secLen = getSectionLen();
    const pool = [
      {
        kind: 'chatter',
        totalLen: 520,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 520, amp: cfg.chatterAmp * (0.78 + sc * 0.12) })
      },
      {
        kind: 'dirtTable',
        totalLen: 1320,
        extraAfter: 160,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 1320, height: Math.round(188 * sc) })
      },
      {
        kind: 'dirtTable',
        totalLen: 1550,
        extraAfter: 200,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 1550, height: Math.round(228 * sc) })
      },
      {
        kind: 'dirtTable',
        totalLen: 1760,
        extraAfter: 240,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 1760, height: Math.round(256 * sc) })
      },
      {
        kind: 'kickerGap',
        totalLen: 720 + cfg.gapWidth + 680,
        extraAfter: 220,
        place: (x0, sc, _r, out) => {
          const kx1 = x0 + 720;
          const gw = Math.round(cfg.gapWidth * (0.94 + (sc - 0.91) * 0.6));
          out.push({ type: 'kicker', x0, x1: kx1, height: Math.round(cfg.kickerH * sc) });
          out.push({ type: 'gap', x0: kx1, x1: kx1 + gw, landX1: kx1 + gw + 680, depth: cfg.gapDepth });
        }
      },
      {
        kind: 'rollers',
        totalLen: 1180,
        extraAfter: 140,
        place: (x0, sc, _r, out) => out.push({ type: 'rollers', x0, x1: x0 + 1180, count: 4, height: Math.round(24 * sc) })
      },
      {
        kind: 'chatter',
        totalLen: 480,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 480, amp: cfg.chatterAmp * (0.72 + sc * 0.12) })
      }
    ];
    const ordered = _shuffleBlocks(pool, rng, secIdx > 0 ? 'dirtTable' : null);
    _placeBlockList(base, secLen, secIdx === 0 ? 840 : 760, ordered, rng, features, { padMin: 820, padMax: 1220, endPad: 520 });
    return features;
  }

  if (tuning.difficulty === 'dhpark') {
    // DH PARK: Full-scale bike park with randomized feature order & 1 signature tree coaster in a random slot
    const rng = _trailPrng(_hashTrailSeed('dhpark', runSeed, secIdx));
    const secLen = getSectionLen();
    const loopChance = rng();
    const isRampExit = rng() < 0.5;

    const coasterBlock = {
      kind: 'coaster',
      totalLen: 5600,
      noScale: true,
      extraAfter: 280,
      place: (x0, _sc, _r, out) => out.push({
        type: 'coaster',
        x0,
        x1: x0 + 5600,
        waves: 2.0,
        elev: 155,
        amp: 112,
        throughTrees: true,
        exitType: isRampExit ? 'ramp' : 'drop',
        rampH: 68,
        signLabel: isRampExit ? 'CANOPY COASTER • RAMP!' : 'CANOPY COASTER • DROP!'
      })
    };

    const pool = [
      {
        kind: 'chatter',
        totalLen: 720,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 720, amp: cfg.chatterAmp * sc })
      },
      {
        kind: 'dirtTable',
        totalLen: 1280,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 1280, height: Math.round(168 * sc) })
      },
      {
        kind: 'rollers',
        totalLen: 1480,
        place: (x0, sc, _r, out) => out.push({ type: 'rollers', x0, x1: x0 + 1480, count: 4, height: Math.round(62 * sc) })
      },
      {
        kind: 'bridge',
        totalLen: 920,
        place: (x0, sc, _r, out) => out.push({ type: 'bridge', x0, x1: x0 + 920, dip: Math.round(88 * sc) })
      },
      {
        kind: 'rocks',
        totalLen: 1320,
        place: (x0, sc, _r, out) => out.push({ type: 'rocks', x0, x1: x0 + 1320, amp: cfg.rockAmp * sc })
      },
      {
        kind: 'kickerGap',
        totalLen: 440 + cfg.gapWidth + 680,
        extraAfter: 180,
        place: (x0, sc, _r, out) => {
          const kx1 = x0 + 440;
          out.push({ type: 'kicker', x0, x1: kx1, height: Math.round(cfg.kickerH * sc) });
          out.push({ type: 'gap', x0: kx1, x1: kx1 + cfg.gapWidth, landX1: kx1 + cfg.gapWidth + 680, depth: cfg.gapDepth });
        }
      },
      {
        kind: 'chatter',
        totalLen: 680,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 680, amp: cfg.chatterAmp * sc })
      },
      {
        kind: 'drop',
        totalLen: 440,
        extraAfter: 320,
        place: (x0, sc, _r, out) => out.push({ type: 'drop', x0, x1: x0 + 440, depth: Math.round(185 * sc) })
      },
      loopChance < 0.28
        ? {
            kind: 'loop',
            totalLen: 1120,
            noScale: true,
            extraAfter: 240,
            place: (x0, _sc, _r, out) => {
              const lcx = x0 + 720;
              out.push({ type: 'loop', id: `loop_${secIdx}_${runSeed}`, x0: lcx - 720, x1: lcx + 380, cx: lcx, r: 215 });
            }
          }
        : {
            kind: 'tabletop',
            totalLen: 1100,
            place: (x0, sc, _r, out) => out.push({ type: 'tabletop', x0, x1: x0 + 1100, height: Math.round(104 * sc) })
          }
    ];

    const ordered = _shuffleBlocks(pool, rng);
    const coasterSlot = 1 + Math.floor(rng() * Math.max(1, ordered.length - 2));
    ordered.splice(coasterSlot, 0, coasterBlock);
    _placeBlockList(base, secLen, secIdx === 0 ? 640 : 560, ordered, rng, features, { padMin: 460, padMax: 780, endPad: 500 });
    return features;
  }

  if (tuning.difficulty === 'green') {
    // Smooth, flowy Green trail with randomized wooden features, rollers & light chatter
    const rng = _trailPrng(_hashTrailSeed('green', runSeed, secIdx));
    const secLen = getSectionLen();
    const pool = [
      {
        kind: 'chatter',
        totalLen: 1080,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 1080, amp: cfg.chatterAmp * sc })
      },
      {
        kind: 'bridge',
        totalLen: 880,
        place: (x0, sc, _r, out) => out.push({ type: 'bridge', x0, x1: x0 + 880, dip: Math.round(66 * sc) })
      },
      {
        kind: 'tabletop',
        totalLen: 1040,
        place: (x0, sc, _r, out) => out.push({ type: 'tabletop', x0, x1: x0 + 1040, height: Math.round(cfg.kickerH * sc) })
      },
      {
        kind: 'dirtTable',
        totalLen: 960,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 960, height: Math.round(60 * sc) })
      },
      {
        kind: 'rollers',
        totalLen: 1120,
        place: (x0, sc, _r, out) => out.push({ type: 'rollers', x0, x1: x0 + 1120, count: 5, height: Math.round(18 * sc) })
      },
      {
        kind: 'chatter',
        totalLen: 860,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 860, amp: cfg.chatterAmp * 0.85 * sc })
      }
    ];
    const ordered = _shuffleBlocks(pool, rng);
    _placeBlockList(base, secLen, secIdx === 0 ? 840 : 600, ordered, rng, features, { padMin: 480, padMax: 780, endPad: 440 });
    return features;
  }

  if (tuning.difficulty === 'black_extreme') {
    // ◆◆ DEVIL'S SPINE (Red-Rock Canyons): Randomized steep canyon DH with cliff drops, rocky rollers & gaps
    const rng = _trailPrng(_hashTrailSeed('black_extreme', runSeed, secIdx));
    const secLen = getSectionLen();
    const pool = [
      {
        kind: 'chatter',
        totalLen: 680,
        place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 680, amp: 0.56 * sc })
      },
      {
        kind: 'chute',
        totalLen: 1700,
        extraAfter: 160,
        place: (x0, sc, _r, out) => out.push({ type: 'chute', x0, x1: x0 + 1700, depth: Math.round(115 * sc) })
      },
      {
        kind: 'drop',
        totalLen: 540,
        extraAfter: 380,
        place: (x0, sc, _r, out) => out.push({ type: 'drop', x0, x1: x0 + 540, depth: Math.round(215 * sc) })
      },
      {
        kind: 'rockyRollers',
        totalLen: 1950,
        extraAfter: 120,
        place: (x0, sc, _r, out) => {
          out.push({ type: 'rollers', x0, x1: x0 + 1950, count: 4, height: Math.round(26 * sc) });
          out.push({ type: 'rocks', x0, x1: x0 + 1950, amp: 1.02 * sc });
        }
      },
      {
        kind: 'kickerGap',
        totalLen: 520 + cfg.gapWidth + 820,
        extraAfter: 180,
        place: (x0, sc, _r, out) => {
          const kx1 = x0 + 520;
          out.push({ type: 'kicker', x0, x1: kx1, height: Math.round(cfg.kickerH * sc) });
          out.push({ type: 'gap', x0: kx1, x1: kx1 + cfg.gapWidth, landX1: kx1 + cfg.gapWidth + 820, depth: cfg.gapDepth });
        }
      },
      {
        kind: 'rocks',
        totalLen: 1260,
        place: (x0, sc, _r, out) => out.push({ type: 'rocks', x0, x1: x0 + 1260, amp: cfg.rockAmp * sc })
      },
      {
        kind: 'drop',
        totalLen: 540,
        extraAfter: 420,
        place: (x0, sc, _r, out) => out.push({ type: 'drop', x0, x1: x0 + 540, depth: Math.round(255 * sc) })
      },
      {
        kind: 'dirtTable',
        totalLen: 1260,
        place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + 1260, height: Math.round(138 * sc) })
      }
    ];
    const ordered = _shuffleBlocks(pool, rng);
    _placeBlockList(base, secLen, secIdx === 0 ? 720 : 620, ordered, rng, features, { padMin: 560, padMax: 840, endPad: 500 });
    return features;
  }

  // BLUE & BLACK trails: randomized feature ordering with clean run-ins & recovery zones
  const isBlack = tuning.difficulty === 'black';
  const rng = _trailPrng(_hashTrailSeed(tuning.difficulty, runSeed, secIdx));
  const secLen = getSectionLen();
  const pool = [
    {
      kind: 'chatter',
      totalLen: 860,
      place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 860, amp: cfg.chatterAmp * sc })
    },
    {
      kind: 'bridge',
      totalLen: 860,
      place: (x0, sc, _r, out) => out.push({ type: 'bridge', x0, x1: x0 + 860, dip: Math.round((isBlack ? 94 : 80) * sc) })
    },
    {
      kind: 'kickerGap',
      totalLen: 430 + cfg.gapWidth + 640,
      extraAfter: 140,
      place: (x0, sc, _r, out) => {
        const kx1 = x0 + 430;
        out.push({ type: 'kicker', x0, x1: kx1, height: Math.round(cfg.kickerH * sc) });
        out.push({ type: 'gap', x0: kx1, x1: kx1 + cfg.gapWidth, landX1: kx1 + cfg.gapWidth + 640, depth: cfg.gapDepth });
      }
    },
    {
      kind: 'rocks',
      totalLen: isBlack ? 1180 : 980,
      place: (x0, sc, _r, out) => out.push({ type: 'rocks', x0, x1: x0 + (isBlack ? 1180 : 980), amp: cfg.rockAmp * sc })
    },
    {
      kind: 'drop',
      totalLen: 420,
      extraAfter: 240,
      place: (x0, sc, _r, out) => out.push({ type: 'drop', x0, x1: x0 + 420, depth: Math.round(cfg.dropDepth * sc) })
    },
    {
      kind: 'dirtTable',
      totalLen: isBlack ? 1120 : 980,
      place: (x0, sc, _r, out) => out.push({ type: 'dirtTable', x0, x1: x0 + (isBlack ? 1120 : 980), height: Math.round((isBlack ? 132 : 96) * sc) })
    },
    {
      kind: 'rollers',
      totalLen: 980,
      place: (x0, sc, _r, out) => out.push({ type: 'rollers', x0, x1: x0 + 980, count: 4, height: Math.round((isBlack ? 30 : 22) * sc) })
    },
    {
      kind: 'chatter',
      totalLen: 660,
      place: (x0, sc, _r, out) => out.push({ type: 'chatter', x0, x1: x0 + 660, amp: cfg.chatterAmp * 0.9 * sc })
    }
  ];
  const ordered = _shuffleBlocks(pool, rng);
  _placeBlockList(base, secLen, secIdx === 0 ? 840 : 540, ordered, rng, features, { padMin: 400, padMax: 680, endPad: 420 });

  return features;
}

function getRockGardenSlabs(f) {
  if (f._slabs) return f._slabs;
  const slabs = [];
  const ampScale = Math.max(0.70, Math.min(1.22, f.amp || 1.0));
  let cx = f.x0 + 36;
  let idx = 0;
  while (cx < f.x1 - 44) {
    const h1 = Math.sin(idx * 17.3 + f.x0 * 0.013);
    const h2 = Math.cos(idx * 29.7 + f.x0 * 0.007);
    const h3 = Math.sin(idx * 41.1 + f.x0 * 0.019);
    // Wider overlapping chamfered slabs so tires bridge & float smoothly without catching gaps
    const w = 76 + (0.5 + 0.5 * h1) * 40;
    const x0 = cx;
    const x1 = Math.min(f.x1 - 24, x0 + w);
    const hL = (5.5 + (0.5 + 0.5 * h2) * 7.5) * ampScale;
    const hR = (5.5 + (0.5 + 0.5 * h3) * 7.5) * ampScale;
    const bevel = Math.min((x1 - x0) * 0.42, Math.max(24, (x1 - x0) * 0.34));
    const tone = idx % 3;
    slabs.push({ x0, x1, hL, hR, bevel, tone });
    cx += 50 + (0.5 + 0.5 * Math.cos(idx * 11.1 + f.x0 * 0.009)) * 24;
    idx++;
  }
  f._slabs = slabs;
  return slabs;
}

function evalRockGardenHeight(f, x) {
  const spanF = Math.max(1, f.x1 - f.x0);
  const entryLen = Math.min(260, spanF * 0.24);
  const exitLen = Math.min(200, spanF * 0.18);
  const entryEnv = smoothstep((x - f.x0) / entryLen);
  const exitEnv = smoothstep((f.x1 - x) / exitLen);
  const env = Math.min(entryEnv, exitEnv);
  if (env <= 0) return 0;

  const ampScale = Math.max(0.70, Math.min(1.22, f.amp || 1.0));
  // Low continuous cobble base bed eliminates wheel-catching slots between adjacent boulders
  const baseBed = 5.5 * ampScale;
  const slabs = getRockGardenSlabs(f);
  let maxH = 0;
  for (let i = 0; i < slabs.length; i++) {
    const s = slabs[i];
    if (x < s.x0 || x > s.x1) continue;
    const span = Math.max(1, s.x1 - s.x0);
    const bev = Math.min(s.bevel, span * 0.42);
    let h;
    if (x < s.x0 + bev) {
      h = s.hL * smoothstep((x - s.x0) / bev);
    } else if (x > s.x1 - bev) {
      h = s.hR * smoothstep((s.x1 - x) / bev);
    } else {
      const t = (x - (s.x0 + bev)) / Math.max(1, span - bev * 2);
      h = s.hL + (s.hR - s.hL) * t;
    }
    if (h > maxH) maxH = h;
  }
  return Math.max(baseBed, maxH) * env;
}

function isInRockGarden(x) {
  const secIdx = Math.floor(x / getSectionLen());
  if (secIdx < 0) return false;
  const feats = getSectionFeatures(secIdx);
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.type === 'rocks' && x >= f.x0 - 45 && x <= f.x1 + 45) return true;
  }
  return false;
}

function isInChatter(x) {
  const secIdx = Math.floor(x / getSectionLen());
  if (secIdx < 0) return false;
  const feats = getSectionFeatures(secIdx);
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.type === 'chatter' && x >= f.x0 - 30 && x <= f.x1 + 30) return true;
  }
  return false;
}

function getDirtHeight(x) {
  if (isTestMap(tuning.difficulty)) {
    // Dead-flat proving ground baseline so every dedicated suspension test is pure & repeatable
    let y = 360;
    const secIdx = Math.floor(x / getSectionLen());
    if (secIdx >= 0) {
      const feats = getSectionFeatures(secIdx);
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (f.type === 'rollers' && x > f.x0 && x < f.x1) {
          const u = (x - f.x0) / (f.x1 - f.x0);
          const env = smoothstep(Math.min(u * 10, (1 - u) * 10));
          const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 2 * f.count);
          y -= wave * env * f.height;
        } else if (f.type === 'gout' && x > f.x0 && x < f.x1) {
          const u = (x - f.x0) / (f.x1 - f.x0);
          y += (0.5 - 0.5 * Math.cos(u * Math.PI * 2)) * f.depth;
        } else if (f.type === 'chatter' && x > f.x0 && x < f.x1) {
          const u = (x - f.x0) / (f.x1 - f.x0);
          const env = smoothstep(Math.min(u * 10, (1 - u) * 10));
          // Dedicated proving ground wave: smooth rounded ripples that clearly exercise suspension
          const ripple =
            Math.sin(x * 0.046) * 2.4 +
            Math.sin(x * 0.031 + 1.3) * 1.6 +
            Math.cos(x * 0.019) * 1.1;
          y += ripple * env * f.amp;
        } else if (f.type === 'rocks' && x > f.x0 && x < f.x1) {
          y -= evalRockGardenHeight(f, x);
        }
      }
    }
    return y;
  }

  if (x < 280) {
    return 360 + x * 0.02;
  }
  const cfg = DIFF_CONFIG[tuning.difficulty] || DIFF_CONFIG.blue;
  const dx = x - 280;
  let y = 365.6 + dx * cfg.grade;

  // Broader, larger-scale rolling hills so bikes feel properly scaled and don't catch random air
  if (tuning.difficulty === 'green') {
    y += Math.sin(dx * 0.0014) * 32;
    y += Math.sin(dx * 0.0036 + 0.8) * 10;
  } else if (tuning.difficulty === 'aline') {
    y += Math.sin(dx * 0.0011) * 14;
  } else {
    y += Math.sin(dx * 0.0016) * 34;
    y += Math.sin(dx * 0.0042 + 1.1) * 12;
  }

  const secIdx = Math.floor(x / getSectionLen());
  if (secIdx >= 0) {
    const feats = getSectionFeatures(secIdx);
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.type === 'bridge' && x > f.x0 && x < f.x1) {
        const u = (x - f.x0) / (f.x1 - f.x0);
        y += Math.sin(u * Math.PI) * f.dip;
      } else if (f.type === 'rollers' && x > f.x0 && x < f.x1) {
        // Rhythmic dirt pump-track rollers (smooth to pump, manual, or double!)
        const u = (x - f.x0) / (f.x1 - f.x0);
        const env = smoothstep(Math.min(u * 8, (1 - u) * 8));
        const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 2 * f.count);
        y -= wave * env * f.height;
      } else if (f.type === 'coaster' && x > f.x0 && x < f.x1) {
        // Deeper forest ravine dip under elevated wooden rollercoaster trestles
        const u = (x - f.x0) / (f.x1 - f.x0);
        y += Math.sin(u * Math.PI) * (f.throughTrees ? 84 : 48);
      } else if (f.type === 'coaster' && (f.exitType === 'ramp' || f.exitType === 'drop') && x >= f.x1 && x <= f.x1 + 820) {
        // Smooth downhill catch transition after elevated ramp/drop exit
        const lu = (x - f.x1) / 820;
        y += Math.sin(lu * Math.PI) * 42;
      } else if (f.type === 'dirtTable' && x > f.x0 && x < f.x1) {
        // Sculpted A-Line tabletop: curved poppy takeoff -> forgiving deck -> long smooth landing
        const u = (x - f.x0) / (f.x1 - f.x0);
        let h = 0;
        if (u < 0.30) {
          const t = u / 0.30;
          h = Math.pow(t, 1.85);
        } else if (u < 0.62) {
          h = 1.0;
        } else {
          const t = (u - 0.62) / 0.38;
          h = 1.0 - smoothstep(t);
        }
        y -= h * f.height;
      } else if (f.type === 'gap' && x > f.x0 && x <= f.landX1) {
        // Real carved canyon gap chasm + tall sculpted downhill dirt landing mound!
        if (x < f.x1) {
          const u = (x - f.x0) / Math.max(1, f.x1 - f.x0);
          const chasm = Math.max(f.depth, 210);
          const wall = smoothstep(Math.min(1, u * 4.2)) * smoothstep(Math.min(1, (1 - u) * 4.2));
          y += wall * chasm;
        } else {
          const u = (x - f.x1) / Math.max(1, f.landX1 - f.x1);
          const landH = Math.round(Math.min(135, f.depth * 0.46));
          y -= (1 - smoothstep(u)) * landH;
        }
      } else if (f.type === 'drop' && x > f.x0 + (f.x1 - f.x0) * 0.30 && x <= f.x1 + 1050) {
        // Real cliff drop: hillside dives sharply under the flat timber launch deck into a long smooth downhill catch!
        const plungeStart = f.x0 + (f.x1 - f.x0) * 0.30;
        const plungeEnd = f.x1 + 160;
        const dropH = f.depth * 0.85;
        if (x < plungeEnd) {
          const u = (x - plungeStart) / Math.max(1, plungeEnd - plungeStart);
          y += smoothstep(u) * dropH;
        } else {
          const u = (x - plungeEnd) / Math.max(1, (f.x1 + 1050) - plungeEnd);
          y += (1 - smoothstep(u)) * dropH;
        }
      } else if (f.type === 'chute' && x > f.x0 && x < f.x1) {
        // Smooth steep alpine roll-wave transition (no harsh uphill buck!)
        const u = (x - f.x0) / (f.x1 - f.x0);
        const env = smoothstep(Math.min(1, u / 0.35)) * (1 - smoothstep(Math.max(0, (u - 0.52) / 0.48)));
        y += env * f.depth;
      } else if (f.type === 'chatter' && x > f.x0 && x < f.x1) {
        // Subtle natural rounded braking bumps sculpted into the dirt tread (~60% gentler)
        const u = (x - f.x0) / (f.x1 - f.x0);
        const env = smoothstep(Math.min(u * 10, (1 - u) * 10));
        const ripple =
          Math.sin(x * 0.038) * 1.45 +
          Math.sin(x * 0.024 + 1.3) * 0.95 +
          Math.cos(x * 0.015) * 0.65;
        y += ripple * env * f.amp;
      } else if (f.type === 'rocks' && x > f.x0 && x < f.x1) {
        y -= evalRockGardenHeight(f, x);
      } else if (f.type === 'loop' && x > f.x0 && x < f.x1) {
        // Gently dip dirt under the wooden approach ramp & runway so the wood always sits cleanly on top
        const u = (x - f.x0) / (f.x1 - f.x0);
        y += Math.sin(u * Math.PI) * 18;
      }
    }
  }
  return y;
}

function getLoopBaseY(f) {
  return getDirtHeight(f.cx) - 10;
}

function getWoodSurfaceY(x) {
  const secIdx = Math.floor(x / getSectionLen());
  if (secIdx < 0) return null;
  const feats = getSectionFeatures(secIdx);
  for (let i = 0; i < feats.length; i++) {
    const f = feats[i];
    if (f.type === 'bridge' && x >= f.x0 && x <= f.x1) {
      const y0 = getDirtHeight(f.x0);
      const y1 = getDirtHeight(f.x1);
      const u = (x - f.x0) / (f.x1 - f.x0);
      return y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 10;
    }
    if (f.type === 'coaster' && x >= f.x0 && x <= f.x1) {
      // Elevated undulating North Shore wooden rollercoaster
      const y0 = getDirtHeight(f.x0);
      const y1 = getDirtHeight(f.x1);
      const u = (x - f.x0) / (f.x1 - f.x0);
      const base = y0 + (y1 - y0) * u;
      if (f.exitType === 'ramp') {
        const entryEnv = smoothstep(Math.min(1, u / 0.16));
        const bodyU = Math.min(1, u / 0.88);
        const wave = 0.5 - 0.5 * Math.cos(bodyU * Math.PI * 2 * f.waves);
        const waveFade = u > 0.79 ? (1 - smoothstep(Math.min(1, (u - 0.79) / 0.09))) : 1;
        const rampBoost = u > 0.88 ? Math.pow((u - 0.88) / 0.12, 1.75) * (f.rampH || 68) : 0;
        return base - (f.elev * entryEnv + wave * f.amp * entryEnv * waveFade + rampBoost);
      }
      if (f.exitType === 'drop') {
        const entryEnv = smoothstep(Math.min(1, u / 0.16));
        const bodyU = Math.min(1, u / 0.90);
        const wave = 0.5 - 0.5 * Math.cos(bodyU * Math.PI * 2 * f.waves);
        const waveFade = u > 0.81 ? (1 - smoothstep(Math.min(1, (u - 0.81) / 0.09))) : 1;
        return base - (f.elev * entryEnv + wave * f.amp * entryEnv * waveFade);
      }
      const liftEnv = smoothstep(Math.min(u * 7, (1 - u) * 7));
      const wave = 0.5 - 0.5 * Math.cos(u * Math.PI * 2 * f.waves);
      return base - (f.elev * liftEnv + wave * f.amp * liftEnv);
    }
    if (f.type === 'tabletop' && x >= f.x0 && x <= f.x1) {
      const y0 = getDirtHeight(f.x0);
      const y1 = getDirtHeight(f.x1);
      const u = (x - f.x0) / (f.x1 - f.x0);
      const base = y0 + (y1 - y0) * u;
      let h = 0;
      if (u < 0.28) h = smoothstep(u / 0.28);
      else if (u < 0.72) h = 1;
      else h = 1 - smoothstep((u - 0.72) / 0.28);
      return base - h * f.height;
    }
    if (f.type === 'kicker' && x >= f.x0 && x <= f.x1) {
      const y0 = getDirtHeight(f.x0);
      const u = (x - f.x0) / (f.x1 - f.x0);
      return y0 - Math.pow(smoothstep(u), 1.45) * f.height;
    }
    if (f.type === 'drop' && x >= f.x0 && x <= f.x1) {
      // Real MTB cliff drop: timber deck extends smoothly out from natural trail grade over the plunging cliff!
      const y0 = getDirtHeight(f.x0);
      const yPrev = getDirtHeight(f.x0 - 40);
      const entrySlope = Math.max(0.0, Math.min(0.16, (y0 - yPrev) / 40));
      const u = (x - f.x0) / Math.max(1, f.x1 - f.x0);
      return y0 + (x - f.x0) * entrySlope * (1 - 0.65 * smoothstep(u));
    }
    if (f.type === 'huckFlat' && x >= f.x0 && x <= f.x1) {
      // Smooth wooden ramp up to an elevated flat launch deck dropping straight to flat ground
      const y0 = getDirtHeight(f.x0);
      const rampLen = (f.x1 - f.x0) * 0.68;
      if (x < f.x0 + rampLen) {
        const u = (x - f.x0) / rampLen;
        return y0 - smoothstep(u) * f.height;
      }
      return y0 - f.height;
    }
    if (f.type === 'stairSet' && x >= f.x0 && x <= f.x1) {
      // Smooth ramp up -> flat top -> square-edge descending stair steps back to flat ground
      const y0 = getDirtHeight(f.x0);
      const rampEnd = f.x0 + 360;
      const deckEnd = rampEnd + 170;
      if (x < rampEnd) {
        return y0 - smoothstep((x - f.x0) / (rampEnd - f.x0)) * f.height;
      }
      if (x < deckEnd) {
        return y0 - f.height;
      }
      const stairsSpan = f.x1 - deckEnd;
      const stepW = stairsSpan / f.steps;
      const pos = x - deckEnd;
      const stepIdx = Math.min(f.steps - 1, Math.floor(pos / stepW));
      const frac = (pos - stepIdx * stepW) / stepW;
      const curH = f.height * (1 - stepIdx / f.steps);
      const nextH = f.height * (1 - (stepIdx + 1) / f.steps);
      // Crisp square-edge step with a 12% edge bevel so tires drop cleanly into each step
      const edgeBlend = frac > 0.88 ? (frac - 0.88) / 0.12 : 0;
      return y0 - (curH + (nextH - curH) * edgeBlend);
    }
    if (f.type === 'loop' && x >= f.x0 && x <= f.x1) {
      // Gradual wooden downhill run-in slope that eases tangentially into a level loop deck
      const yBase = getLoopBaseY(f);
      const flatStart = f.cx - 90;
      const flatEnd = f.cx + 90;
      if (x < flatStart) {
        const t = smoothstep((x - f.x0) / (flatStart - f.x0));
        return getDirtHeight(f.x0) * (1 - t) + yBase * t;
      }
      if (x > flatEnd) {
        const t = smoothstep((x - flatEnd) / (f.x1 - flatEnd));
        return yBase * (1 - t) + getDirtHeight(f.x1) * t;
      }
      return yBase;
    }
  }
  return null;
}

function getTerrainHeight(x) {
  const dirtY = getDirtHeight(x);
  const woodY = getWoodSurfaceY(x);
  return woodY !== null ? Math.min(dirtY, woodY) : dirtY;
}

function getTerrainNormal(x, onWood) {
  const eps = onWood ? 5 : 8;
  const fn = onWood ? (px) => {
    const wy = getWoodSurfaceY(px);
    return wy !== null ? wy : getDirtHeight(px);
  } : getDirtHeight;
  const yL = fn(x - eps);
  const yR = fn(x + eps);
  const dx = eps * 2;
  let dy = yR - yL;
  const maxDy = dx * 1.45;
  if (Math.abs(dy) > maxDy) dy = Math.sign(dy) * maxDy;
  const len = Math.hypot(dx, dy) || 1;
  return { nx: dy / len, ny: -dx / len, tx: dx / len, ty: dy / len };
}

// =========================================================================
// 7. 3D-LOOK BACKGROUND, TERRAIN, WOODEN FEATURES & FOREGROUND RENDERERS
// =========================================================================
function drawBackground() {
  const basePal = TIME_PALETTES[tuning.timeOfDay] || TIME_PALETTES.afternoon;
  const isCanyon = (tuning.difficulty === 'black_extreme');
  const pal = (isCanyon && !basePal.isNight)
    ? Object.assign({}, basePal, {
        skyTop: tuning.timeOfDay === 'sunset' ? '#281b48' : tuning.timeOfDay === 'sunrise' ? '#262554' : '#1b4f8a',
        skyMid: tuning.timeOfDay === 'sunset' ? '#c44a3b' : tuning.timeOfDay === 'sunrise' ? '#c96254' : '#c88962',
        skyBot: tuning.timeOfDay === 'sunset' ? '#f59b4c' : tuning.timeOfDay === 'sunrise' ? '#f0a868' : '#e5b384',
        farMtn: '#9c4e32',
        midMtn: '#733520',
        trees: '#5e6b54'
      })
    : basePal;
  const useGL = (typeof WebGLRenderer !== 'undefined') && WebGLRenderer.active;

  if (useGL) {
    // Transparent canvas so the WebGL shader sky, volumetric FBM clouds & Mie sun show behind ridges/trees
    ctx.clearRect(0, 0, viewW, viewH);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);

    // Twinkling stars at night
    if (pal.isNight) {
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 197.3) % 1) * viewW;
        const sy = ((i * 83.7) % 1) * (viewH * 0.56);
        const sr = (i % 3 === 0) ? 1.8 : 1.1;
        ctx.globalAlpha = 0.4 + 0.55 * Math.abs(Math.sin(i * 2.1 + lastTime * 0.0012));
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun or Moon with atmospheric halo
    const celX = viewW * pal.sunX;
    const celY = viewH * pal.sunY;
    const glow = ctx.createRadialGradient(celX, celY, pal.sunR * 0.3, celX, celY, pal.sunR * 4.8);
    glow.addColorStop(0, pal.sunGlow);
    glow.addColorStop(0.55, pal.isNight ? 'rgba(148, 163, 184, 0.06)' : 'rgba(255, 240, 200, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(celX, celY, pal.sunR * 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Volumetric sunbeams / god-rays sweeping diagonally across ridges
    ctx.save();
    const rayAlpha = pal.isNight ? 0.032 : (tuning.timeOfDay === 'sunset' || tuning.timeOfDay === 'sunrise' ? 0.085 : 0.055);
    const rayColor = pal.isNight ? '226, 232, 240' : (tuning.timeOfDay === 'sunset' ? '253, 186, 116' : '255, 248, 220');
    for (let i = 0; i < 4; i++) {
      const spread = -0.34 + i * 0.21;
      const len = viewH * 1.15;
      const ang = Math.PI * 0.62 + spread;
      const endX = celX + Math.cos(ang) * len;
      const endY = celY + Math.sin(ang) * len;
      const rGrad = ctx.createLinearGradient(celX, celY, endX, endY);
      rGrad.addColorStop(0, `rgba(${rayColor}, ${(rayAlpha * (i % 2 === 0 ? 1.1 : 0.7)).toFixed(3)})`);
      rGrad.addColorStop(0.65, `rgba(${rayColor}, ${(rayAlpha * 0.28).toFixed(3)})`);
      rGrad.addColorStop(1, `rgba(${rayColor}, 0)`);
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(celX, celY);
      ctx.lineTo(endX - 55, endY);
      ctx.lineTo(endX + 85, endY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = pal.sunColor;
    ctx.beginPath();
    ctx.arc(celX, celY, pal.sunR, 0, Math.PI * 2);
    ctx.fill();

    // Cached procedural 2D FBM cumulus cloud sprites (lit crowns + shadowed bellies, zero ovals!)
    if (!drawBackground._cloudCache) drawBackground._cloudCache = {};
    const todKey = tuning.timeOfDay || 'afternoon';
    if (!drawBackground._cloudCache[todKey]) {
      const variants = [];
      const h2 = (x, y, s) => {
        const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const n2 = (x, y, s) => {
        const ix = Math.floor(x), iy = Math.floor(y);
        let fx = x - ix, fy = y - iy;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const a = h2(ix, iy, s), b = h2(ix + 1, iy, s);
        const c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
        return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
      };
      const fbm4 = (x, y, s) =>
        n2(x, y, s) * 0.52 + n2(x * 2.04 + 3.1, y * 2.04 + 1.7, s) * 0.26 +
        n2(x * 4.1 + 7.4, y * 4.1 + 2.9, s) * 0.14 + n2(x * 8.2 + 1.2, y * 8.2 + 5.3, s) * 0.08;

      const hexRgb = (hx) => {
        const h = hx.replace('#', '');
        return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      };
      const darkBase = pal.isNight ? [12, 20, 38] : (todKey === 'sunset' ? [82, 34, 48] : todKey === 'sunrise' ? [74, 46, 72] : [92, 114, 138]);
      const litCrown = pal.isNight ? [94, 112, 138] : (todKey === 'sunset' || todKey === 'sunrise' ? hexRgb(pal.sunColor) : [250, 252, 255]);
      const warmEdge = hexRgb(pal.sunColor);

      for (let v = 0; v < 3; v++) {
        const cw = 220, ch = 96;
        const off = document.createElement('canvas');
        off.width = cw; off.height = ch;
        const octx = off.getContext('2d');
        const img = octx.createImageData(cw, ch);
        const data = img.data;
        const seed = 11.3 + v * 17.7;

        for (let py = 0; py < ch; py++) {
          const ny = (py / ch) * 2 - 1; // -1 top, +1 bottom
          for (let px = 0; px < cw; px++) {
            const nx = (px / cw) * 2 - 1;
            // Flat-bottomed towering cumulus envelope + swirling 4-octave FBM noise
            const dome = 1.0 - (nx * nx * 1.15 + Math.pow(ny + (ny > 0.25 ? 0.55 : -0.05), 2) * 1.9);
            const billow = fbm4(nx * 2.5 + 4.0, ny * 2.8 + 4.0, seed);
            const d = Math.max(0, Math.min(1, (dome * 0.72 + billow * 0.76 - 0.52) * 2.6));
            if (d <= 0.01) continue;

            // Directional sun self-shadowing (sample slightly up-right toward sun)
            const dSun = Math.max(0, Math.min(1, (dome * 0.72 + fbm4((nx + 0.14) * 2.5 + 4.0, (ny - 0.22) * 2.8 + 4.0, seed) * 0.76 - 0.52) * 2.6));
            const light = Math.max(0, Math.min(1, (1 - ny) * 0.42 + (1 - dSun * 0.72) * 0.62));
            const rim = Math.max(0, 1 - d * 1.15) * (1 - Math.max(0, ny));

            const idx4 = (py * cw + px) * 4;
            data[idx4]     = Math.min(255, darkBase[0] + (litCrown[0] - darkBase[0]) * light + warmEdge[0] * rim * 0.22);
            data[idx4 + 1] = Math.min(255, darkBase[1] + (litCrown[1] - darkBase[1]) * light + warmEdge[1] * rim * 0.20);
            data[idx4 + 2] = Math.min(255, darkBase[2] + (litCrown[2] - darkBase[2]) * light + warmEdge[2] * rim * 0.16);
            data[idx4 + 3] = Math.round(Math.min(1, d) * (pal.isNight ? 120 : 215));
          }
        }
        octx.putImageData(img, 0, 0);
        variants.push(off);
      }
      drawBackground._cloudCache[todKey] = variants;
    }

    const cloudSprites = drawBackground._cloudCache[todKey];
    const cloudStep = 360;
    const cShift = camera.x * 0.04;
    const cStart = Math.floor((cShift - 240) / cloudStep) * cloudStep;
    for (let cx = cStart; cx < cShift + viewW + 280; cx += cloudStep) {
      const idx = Math.round(cx / cloudStep);
      const sprite = cloudSprites[((idx % 3) + 3) % 3];
      const sx = cx - cShift;
      const sy = viewH * (0.08 + (Math.abs(Math.sin(idx * 3.7)) * 0.16));
      const scale = 0.85 + Math.abs(Math.cos(idx * 2.1)) * 0.72;
      ctx.drawImage(sprite, sx - sprite.width * 0.5 * scale, sy - sprite.height * 0.35 * scale, sprite.width * scale, sprite.height * scale);
    }
  }

  // Far misty PNW mountains OR flat-topped Utah red-rock mesas
  const farH = isCanyon
    ? (wx) => {
        const w = Math.sin(wx * 0.0024) * 0.55 + Math.cos(wx * 0.0052 + 0.7) * 0.45;
        return viewH * 0.52 - Math.min(0.62, Math.max(-0.55, w * 1.35)) * 105;
      }
    : (wx) => viewH * 0.48 + Math.sin(wx * 0.0022) * 85 + Math.cos(wx * 0.005) * 42;
  ctx.fillStyle = pal.farMtn;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  for (let sx = 0; sx <= viewW + 40; sx += 32) {
    ctx.lineTo(sx, farH(sx + camera.x * 0.08));
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  // Smooth directional slope shading on far peaks (zero hard vertical seams)
  const farStep = 24;
  for (let sx = 0; sx <= viewW; sx += farStep) {
    const h0 = farH(sx + camera.x * 0.08);
    const h1 = farH(sx + farStep + camera.x * 0.08);
    const slope = Math.max(-1, Math.min(1, (h1 - h0) * 0.09));
    ctx.fillStyle = slope > 0
      ? (pal.isNight ? `rgba(148, 163, 184, ${(slope * 0.055).toFixed(3)})` : `rgba(255, 240, 215, ${(slope * 0.10).toFixed(3)})`)
      : `rgba(2, 6, 16, ${(-slope * 0.14).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(sx, h0);
    ctx.lineTo(sx + farStep + 1, h1);
    ctx.lineTo(sx + farStep * 0.8 + 1, viewH * 0.82);
    ctx.lineTo(sx - farStep * 0.2, viewH * 0.82);
    ctx.closePath();
    ctx.fill();
    // Faint alpine snow-ridge highlight on high peaks
    if (h0 < viewH * 0.42 && slope > 0.15) {
      ctx.fillStyle = pal.isNight
        ? `rgba(226, 232, 240, ${(slope * 0.10).toFixed(3)})`
        : `rgba(248, 250, 252, ${(slope * 0.20).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(sx, h0);
      ctx.lineTo(sx + farStep + 1, h1);
      ctx.lineTo(sx + farStep * 0.65, h1 + 16);
      ctx.lineTo(sx + farStep * 0.12, h0 + 20);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Distant hazy ridge treeline (0.26x parallax)
  const distSpace = 95;
  const distStart = Math.floor((camera.x * 0.26 - 100) / distSpace) * distSpace;
  ctx.fillStyle = pal.farMtn;
  ctx.globalAlpha = pal.isNight ? 0.55 : 0.42;
  for (let tx = distStart; tx < camera.x * 0.26 + viewW + 120; tx += distSpace) {
    const sx = tx - camera.x * 0.26;
    const baseY = viewH * 0.67 + Math.sin(tx * 0.008 + 1.2) * 30;
    const h = 42 + Math.abs(Math.sin(tx * 0.11)) * 32;
    ctx.beginPath();
    ctx.moveTo(sx, baseY - h);
    ctx.lineTo(sx - h * 0.28, baseY + 12);
    ctx.lineTo(sx + h * 0.28, baseY + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Midground evergreen ridge with 3D slope lighting
  const midH = (wx) => viewH * 0.62 + Math.sin(wx * 0.004 + 1.4) * 58 + Math.cos(wx * 0.009) * 24;
  ctx.fillStyle = pal.midMtn;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  for (let sx = 0; sx <= viewW + 30; sx += 28) {
    ctx.lineTo(sx, midH(sx + camera.x * 0.2));
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  for (let sx = 0; sx <= viewW; sx += 24) {
    const h0 = midH(sx + camera.x * 0.2);
    const h1 = midH(sx + 24 + camera.x * 0.2);
    const slope = Math.max(-1, Math.min(1, (h1 - h0) * 0.1));
    ctx.fillStyle = slope > 0
      ? (pal.isNight ? `rgba(148, 163, 184, ${(slope * 0.045).toFixed(3)})` : `rgba(254, 240, 200, ${(slope * 0.085).toFixed(3)})`)
      : `rgba(2, 6, 12, ${(-slope * 0.18).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(sx, h0);
    ctx.lineTo(sx + 25, h1);
    ctx.lineTo(sx + 21, viewH * 0.90);
    ctx.lineTo(sx - 5, viewH * 0.90);
    ctx.closePath();
    ctx.fill();
  }

  // Atmospheric alpine valley mist between mountain ridges
  const mist = ctx.createLinearGradient(0, viewH * 0.42, 0, viewH * 0.84);
  mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
  mist.addColorStop(0.55, pal.isNight ? 'rgba(15, 23, 42, 0.30)' : 'rgba(226, 232, 240, 0.16)');
  mist.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, viewH * 0.42, viewW, viewH * 0.42);

  // Parallax multi-tiered PNW evergreens with two-tone 3D directional lighting (0.45x)
  const spacing = 155;
  const startTree = Math.floor((camera.x * 0.45 - 140) / spacing) * spacing;
  for (let tx = startTree; tx < camera.x * 0.45 + viewW + 180; tx += spacing) {
    const sx = tx - camera.x * 0.45;
    const baseY = viewH * 0.82 + Math.sin(tx * 0.013) * 32;
    const h = 95 + (Math.abs(Math.sin(tx * 0.07)) * 74);
    // Cylindrical shaded bark trunk
    ctx.fillStyle = pal.isNight ? '#04060a' : '#1f150e';
    ctx.fillRect(sx - 3.5, baseY - h * 0.28, 7, h * 0.32);
    ctx.fillStyle = pal.isNight ? 'rgba(148,163,184,0.06)' : 'rgba(255,220,180,0.08)';
    ctx.fillRect(sx + 0.5, baseY - h * 0.28, 3, h * 0.32);

    // 4 layered conifer bough tiers (left shadow face + right sunlit rim face)
    for (let t = 0; t < 4; t++) {
      const topY = baseY - h + t * (h * 0.20);
      const botY = topY + h * (0.28 + t * 0.04);
      const halfW = h * (0.12 + t * 0.065);
      // Shaded left half
      ctx.fillStyle = pal.trees;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx - halfW, botY);
      ctx.lineTo(sx, botY - 2);
      ctx.closePath();
      ctx.fill();
      // Slightly lit right half facing celestial light source
      ctx.fillStyle = pal.trees;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx, botY - 2);
      ctx.lineTo(sx + halfW, botY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.isNight ? 'rgba(148, 163, 184, 0.05)' : 'rgba(190, 235, 195, 0.09)';
      ctx.fill();
    }
  }
}

function drawTerrain() {
  const visW = viewW / camera.zoom;
  const visH = viewH / camera.zoom;
  const startX = Math.floor((camera.x - 140) / 10) * 10;
  const endX = camera.x + visW + 180;
  const botY = camera.y + visH + 360;

  // 2.5D far-side bench-cut trail berm behind the riding line
  ctx.beginPath();
  ctx.moveTo(startX, getDirtHeight(startX) + 12);
  for (let x = startX; x <= endX; x += 14) {
    ctx.lineTo(x, getDirtHeight(x) - 6.5 + Math.sin(x * 0.025) * 2.2);
  }
  ctx.lineTo(endX, getDirtHeight(endX) + 12);
  ctx.closePath();
  ctx.fillStyle = isCanyon ? '#7c361d' : (tuning.difficulty === 'aline' ? '#523a22' : '#2d3b18');
  ctx.fill();

  // Main foreground dirt cut-away silhouette
  const traceDirtPath = () => {
    ctx.beginPath();
    ctx.moveTo(startX, botY);
    for (let x = startX; x <= endX; x += 10) {
      ctx.lineTo(x, getDirtHeight(x));
    }
    ctx.lineTo(endX, botY);
    ctx.closePath();
  };

  traceDirtPath();
  const dirtGrad = ctx.createLinearGradient(0, camera.y + visH * 0.38, 0, camera.y + visH + 220);
  if (isCanyon) {
    dirtGrad.addColorStop(0, '#a84b2a');
    dirtGrad.addColorStop(0.14, '#87381f');
    dirtGrad.addColorStop(0.35, '#592313');
    dirtGrad.addColorStop(1, '#290f08');
  } else {
    dirtGrad.addColorStop(0, '#5a361d');
    dirtGrad.addColorStop(0.14, '#442815');
    dirtGrad.addColorStop(0.35, '#2a180d');
    dirtGrad.addColorStop(1, '#100905');
  }
  ctx.fillStyle = dirtGrad;
  ctx.fill();

  // Clipped 3D stratified earth bands, subterranean stones & dangling root tendrils
  ctx.save();
  traceDirtPath();
  ctx.clip();

  // Subtle geological earth strata waves
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const depthOff = 36 + band * 54;
    ctx.moveTo(startX, getDirtHeight(startX) + depthOff);
    for (let x = startX; x <= endX; x += 40) {
      ctx.lineTo(x, getDirtHeight(x) + depthOff + Math.sin(x * 0.014 + band * 2.1) * 11);
    }
    ctx.lineTo(endX, botY);
    ctx.lineTo(startX, botY);
    ctx.closePath();
    ctx.fill();
  }

  // Deterministic embedded subterranean shaded stones & dangling roots
  const stoneStep = 85;
  const s0 = Math.floor(startX / stoneStep) * stoneStep;
  for (let sx = s0; sx <= endX; sx += stoneStep) {
    const hash = Math.abs(Math.sin(sx * 0.137 + 4.2));
    if (hash > 0.32) {
      const sy = getDirtHeight(sx) + 28 + (hash * 95);
      const rw = 9 + (hash * 14);
      const rh = 5 + (hash * 7);
      ctx.fillStyle = 'rgba(12, 16, 20, 0.55)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2.5, rw, rh, hash * 0.6 - 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(100, 116, 139, 0.24)';
      ctx.beginPath();
      ctx.ellipse(sx - 1.5, sy, rw * 0.85, rh * 0.82, hash * 0.6 - 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hash < 0.28) {
      const ry = getDirtHeight(sx) + 6;
      ctx.strokeStyle = 'rgba(120, 72, 34, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, ry);
      ctx.quadraticCurveTo(sx + 6, ry + 16, sx - 2, ry + 32);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Mossy / loamy trail crust shadow lip
  ctx.beginPath();
  for (let x = startX; x <= endX; x += 10) {
    const y = getDirtHeight(x);
    if (x === startX) ctx.moveTo(x, y + 2);
    else ctx.lineTo(x, y + 2);
  }
  ctx.lineWidth = 13;
  ctx.strokeStyle = isCanyon ? '#7d341c' : (tuning.difficulty === 'aline' ? '#563c22' : '#3a4a1b');
  ctx.stroke();

  // Sunlit riding tread top edge
  ctx.beginPath();
  for (let x = startX; x <= endX; x += 10) {
    const y = getDirtHeight(x);
    if (x === startX) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineWidth = 5;
  ctx.strokeStyle = isCanyon ? '#d98450' : (tuning.difficulty === 'aline' ? '#b88a56' : '#8c5a2b');
  ctx.stroke();

  // Deterministic grass tufts & small trailside pebbles along the edge
  const tuftStep = 44;
  const t0 = Math.floor(startX / tuftStep) * tuftStep;
  for (let tx = t0; tx <= endX; tx += tuftStep) {
    const h = Math.abs(Math.sin(tx * 0.213));
    if (h > 0.58 && tuning.difficulty !== 'aline') {
      const ty = getDirtHeight(tx) - 3;
      ctx.strokeStyle = h > 0.8 ? '#65802f' : '#4a6121';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 2);
      ctx.lineTo(tx - 4, ty - 6);
      ctx.moveTo(tx + 2, ty + 2);
      ctx.lineTo(tx + 1, ty - 8);
      ctx.moveTo(tx + 4, ty + 2);
      ctx.lineTo(tx + 8, ty - 5);
      ctx.stroke();
    } else if (h < 0.22) {
      const py = getDirtHeight(tx) + 4;
      ctx.fillStyle = '#94a3b8';
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(tx, py, 3.2, 1.8, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // 3D faceted granite boulders in rock gardens & 3D cylindrical gnarled roots in chatter zones
  const secLen = getSectionLen();
  const firstSec = Math.max(0, Math.floor(startX / secLen));
  const lastSec = Math.floor(endX / secLen);
  for (let s = firstSec; s <= lastSec; s++) {
    const feats = getSectionFeatures(s);
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.type === 'rocks') {
        const slabs = getRockGardenSlabs(f);
        for (let j = 0; j < slabs.length; j++) {
          const s = slabs[j];
          if (s.x1 < startX - 50 || s.x0 > endX + 50) continue;
          const bev = Math.min(s.bevel, (s.x1 - s.x0) * 0.35);
          const xTL = s.x0 + bev;
          const xTR = s.x1 - bev;
          const yTL = getDirtHeight(xTL);
          const yTR = getDirtHeight(xTR);
          const yBaseL = Math.max(getDirtHeight(s.x0) + 18, yTL + 34);
          const yBaseR = Math.max(getDirtHeight(s.x1) + 18, yTR + 34);
          const yBL = Math.min(yBaseL, yTL + 14);
          const yBR = Math.min(yBaseR, yTR + 14);

          // Deep crevice shadow beneath & between chunky slabs
          ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
          ctx.beginPath();
          ctx.ellipse((s.x0 + s.x1) * 0.5 + 2, Math.max(yBL, yBR) + 4, (s.x1 - s.x0) * 0.52, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Blocky square-cut granite (or sandstone in Canyons) slab body extending down into dirt bed
          const topCol = isCanyon
            ? (s.tone === 0 ? '#d27848' : s.tone === 1 ? '#be6235' : '#de8f5c')
            : (s.tone === 0 ? '#a8a29e' : s.tone === 1 ? '#94a3b8' : '#b8b2a6');
          const frontCol = isCanyon
            ? (s.tone === 0 ? '#8c3c22' : s.tone === 1 ? '#752f1b' : '#9c492a')
            : (s.tone === 0 ? '#57534e' : s.tone === 1 ? '#475569' : '#6b655c');
          const darkFace = isCanyon
            ? (s.tone === 0 ? '#4d1f11' : s.tone === 1 ? '#3e180d' : '#592516')
            : (s.tone === 0 ? '#292524' : s.tone === 1 ? '#1e293b' : '#332f2b');

          ctx.fillStyle = frontCol;
          ctx.beginPath();
          ctx.moveTo(s.x0, yBaseL);
          ctx.lineTo(s.x0 + 2, yBL - 10);
          ctx.lineTo(xTL, yTL);
          ctx.lineTo(xTR, yTR);
          ctx.lineTo(s.x1 - 2, yBR - 10);
          ctx.lineTo(s.x1, yBaseR);
          ctx.closePath();
          ctx.fill();

          // Right-hand shadowed vertical fractured step face
          ctx.fillStyle = darkFace;
          ctx.beginPath();
          ctx.moveTo(xTR - 4, yTR + 2);
          ctx.lineTo(xTR, yTR);
          ctx.lineTo(s.x1 - 2, yBR - 10);
          ctx.lineTo(s.x1, yBaseR);
          ctx.lineTo(xTR - 6, yBaseR);
          ctx.closePath();
          ctx.fill();

          // Sunlit flat-top chiseled bevel face
          ctx.fillStyle = topCol;
          ctx.beginPath();
          ctx.moveTo(s.x0 + 2, yBL - 10);
          ctx.lineTo(xTL, yTL);
          ctx.lineTo(xTR, yTR);
          ctx.lineTo(xTR - 4, yTR + 7.5);
          ctx.lineTo(xTL + 2, yTL + 8.0);
          ctx.closePath();
          ctx.fill();

          // Crisp highlight edge + dark fracture crack line
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(xTL, yTL + 0.8);
          ctx.lineTo(xTR, yTR + 0.8);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(xTL + (xTR - xTL) * 0.48, yTL + 3);
          ctx.lineTo(xTL + (xTR - xTL) * 0.42, (yTL + yBaseL) * 0.54);
          ctx.lineTo(xTL + (xTR - xTL) * 0.52, yBaseL - 4);
          ctx.stroke();

          // Occasional mossy green crevice tuft & chunky foreground talus cobble
          if (j % 2 === 0) {
            ctx.fillStyle = '#3f6212';
            ctx.beginPath();
            ctx.ellipse(s.x0 + 4, yBaseL - 2, 7.5, 3.2, -0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#64748b';
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(s.x0 - 4, yBaseL - 6, 13, 8, 2) : ctx.rect(s.x0 - 4, yBaseL - 6, 13, 8);
            ctx.fill();
          }
        }
      } else if (f.type === 'chatter') {
        // Bumps are sculpted directly into the dirt ground — only occasional subtle embedded side pebbles/roots off-line
        for (let rx = f.x0 + 60; rx < f.x1 - 40; rx += 165) {
          if (rx < startX - 30 || rx > endX + 30) continue;
          const ry = getDirtHeight(rx) + 12;
          ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
          ctx.beginPath();
          ctx.ellipse(rx, ry, 5.5, 2.8, 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawWoodDeck(x0, x1, withBracing = false) {
  const step = 18;
  const posts = [];

  // Recessed darker back-side support posts (3D timber depth offset +6, -4)
  ctx.strokeStyle = '#3b2412';
  ctx.lineWidth = 7;
  for (let x = x0 + 18; x <= x1 - 12; x += 72) {
    const wy = getWoodSurfaceY(x);
    if (wy === null) continue;
    const dy = getDirtHeight(x);
    const botY = Math.max(wy + 34, dy + 16);
    posts.push({ x, topY: wy + 8, botY });
    ctx.beginPath();
    ctx.moveTo(x + 6, wy + 3);
    ctx.lineTo(x + 6, botY - 2);
    ctx.stroke();
  }

  // Diagonal timber X-bracing for elevated wooden rollercoasters
  if (withBracing && posts.length > 1) {
    ctx.strokeStyle = '#472b15';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < posts.length - 1; i++) {
      const p1 = posts[i];
      const p2 = posts[i + 1];
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.topY + 6);
      ctx.lineTo(p2.x, p2.botY - 8);
      ctx.moveTo(p2.x, p2.topY + 6);
      ctx.lineTo(p1.x, p1.botY - 8);
      ctx.stroke();
    }
  }

  // Cylindrical shaded foreground support posts with dark base contact shadow
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.botY - 2, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    const pg = ctx.createLinearGradient(p.x - 4, 0, p.x + 4, 0);
    pg.addColorStop(0, '#85532a');
    pg.addColorStop(0.45, '#5c3a1e');
    pg.addColorStop(1, '#331d0c');
    ctx.fillStyle = pg;
    ctx.fillRect(p.x - 4.2, p.topY - 2, 8.4, p.botY - p.topY + 2);
  }

  // Recessed darker back stringer beam
  ctx.beginPath();
  let started = false;
  for (let x = x0; x <= x1; x += step) {
    const wy = getWoodSurfaceY(x);
    if (wy === null) continue;
    if (!started) { ctx.moveTo(x + 5, wy + 3); started = true; }
    else ctx.lineTo(x + 5, wy + 3);
  }
  ctx.strokeStyle = '#4a2c15';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Main foreground stringer beam with sunlit top highlight
  ctx.beginPath();
  started = false;
  for (let x = x0; x <= x1; x += step) {
    const wy = getWoodSurfaceY(x);
    if (wy === null) continue;
    if (!started) { ctx.moveTo(x, wy + 7); started = true; }
    else ctx.lineTo(x, wy + 7);
  }
  ctx.strokeStyle = '#784721';
  ctx.lineWidth = 8.5;
  ctx.stroke();

  // 3D beveled cedar riding planks with natural plank variation & twin metallic nails
  for (let x = x0; x < x1; x += 16) {
    const wy = getWoodSurfaceY(x);
    if (wy === null) continue;
    const tone = ((x * 13) % 3);
    // Sunlit top bevel face
    ctx.fillStyle = tone === 0 ? '#d9a05b' : tone === 1 ? '#cb914e' : '#bf8444';
    ctx.fillRect(x, wy - 2.5, 13.5, 3.2);
    // Shadowed vertical front thickness lip
    ctx.fillStyle = '#7c481c';
    ctx.fillRect(x, wy + 0.7, 13.5, 3.6);
    // Twin metallic nail heads
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2.4, wy - 1.2, 1.8, 1.8);
    ctx.fillRect(x + 9.2, wy - 1.2, 1.8, 1.8);
  }
}

function drawWoodenLoop(f) {
  const baseY = getLoopBaseY(f);
  const cy = baseY - f.r;

  // Entry warning sign right before the gradual wooden run-in ramp
  const signX = f.x0 - 55;
  const signY = getDirtHeight(signX);
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(signX, signY);
  ctx.lineTo(signX, signY - 46);
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(signX - 28, signY - 68, 56, 22);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2;
  ctx.strokeRect(signX - 28, signY - 68, 56, 22);
  ctx.fillStyle = '#18181b';
  ctx.font = '900 9.5px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LOOP! →', signX, signY - 53);

  // Heavy North Shore timber A-frame side supports
  ctx.strokeStyle = '#4a2d15';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Left A-frame buttress
  ctx.moveTo(f.cx - f.r - 6, cy);
  ctx.lineTo(f.cx - f.r - 78, getDirtHeight(f.cx - f.r - 78) + 12);
  ctx.moveTo(f.cx - f.r * 0.72, cy + f.r * 0.72);
  ctx.lineTo(f.cx - f.r - 45, getDirtHeight(f.cx - f.r - 45) + 12);
  // Right A-frame buttress
  ctx.moveTo(f.cx + f.r + 6, cy);
  ctx.lineTo(f.cx + f.r + 78, getDirtHeight(f.cx + f.r + 78) + 12);
  ctx.moveTo(f.cx + f.r * 0.72, cy + f.r * 0.72);
  ctx.lineTo(f.cx + f.r + 45, getDirtHeight(f.cx + f.r + 45) + 12);
  ctx.stroke();

  // Back structural timber ring (gives authentic 3D wooden trestle depth)
  ctx.beginPath();
  ctx.arc(f.cx + 5, cy - 3, f.r + 12, 0, Math.PI * 2);
  ctx.strokeStyle = '#3f2410';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Main outer structural stringer arch
  ctx.beginPath();
  ctx.arc(f.cx, cy, f.r + 10, 0, Math.PI * 2);
  ctx.strokeStyle = '#6b3e1b';
  ctx.lineWidth = 12;
  ctx.stroke();

  // Cedar riding planks lining the entire 360° inside circumference
  const plankCount = 56;
  for (let i = 0; i < plankCount; i++) {
    const a = (i / plankCount) * Math.PI * 2;
    const px = f.cx + Math.cos(a) * (f.r + 3);
    const py = cy + Math.sin(a) * (f.r + 3);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? '#c58b4e' : '#b87d40';
    ctx.fillRect(-10, -4, 20, 8);
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(-2, -1.5, 3, 3);
    ctx.restore();
  }

  // Entry & exit wooden runway deck
  drawWoodDeck(f.x0, f.x1);
}

function drawTestZoneSign(x, label) {
  const y = getDirtHeight(x);
  // Base shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shaded steel post
  const pg = ctx.createLinearGradient(x - 2.5, 0, x + 2.5, 0);
  pg.addColorStop(0, '#94a3b8');
  pg.addColorStop(1, '#334155');
  ctx.fillStyle = pg;
  ctx.fillRect(x - 2.5, y - 54, 5, 55);

  ctx.font = '900 9.5px Inter, sans-serif';
  const w = Math.max(96, ctx.measureText(label).width + 20);
  // Subtle recessed backplate edge
  ctx.fillStyle = '#020617';
  ctx.fillRect(x - w * 0.5 + 3, y - 76, w, 24);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - w * 0.5, y - 78, w, 24);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x - w * 0.5, y - 78, w, 24);
  // Corner rivets
  ctx.fillStyle = '#94a3b8';
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(x + rx * (w * 0.5 - 4), y - 66 + ry * 8, 1.3, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#cffafe';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 62);
}

function drawForestPine(x, groundY, height, crownW, isForeground, pal) {
  const trunkW = isForeground ? 13 : 20;
  const topY = groundY - height;
  ctx.save();
  if (isForeground) ctx.globalAlpha = 0.56;

  // Tapered vertical conifer trunk rising well above the elevated rollercoaster deck
  const tg = ctx.createLinearGradient(x - trunkW * 0.5, 0, x + trunkW * 0.5, 0);
  if (pal.isNight) {
    tg.addColorStop(0, '#1a110b');
    tg.addColorStop(0.45, '#120b07');
    tg.addColorStop(1, '#080503');
  } else {
    tg.addColorStop(0, '#4f331f');
    tg.addColorStop(0.42, '#3d281a');
    tg.addColorStop(1, '#24160d');
  }
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x - trunkW * 0.62, groundY + 14);
  ctx.lineTo(x - trunkW * 0.24, topY + 26);
  ctx.lineTo(x + trunkW * 0.24, topY + 26);
  ctx.lineTo(x + trunkW * 0.62, groundY + 14);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical bark ridge highlight
  ctx.strokeStyle = pal.isNight ? 'rgba(148, 163, 184, 0.08)' : 'rgba(214, 178, 134, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - trunkW * 0.18, groundY + 8);
  ctx.lineTo(x - trunkW * 0.08, topY + 42);
  ctx.stroke();

  // Layered overlapping conifer bough tiers (foreground keeps boughs high in canopy so bike stays visible)
  const tiers = isForeground ? 4 : 6;
  const canopyBaseY = isForeground ? (topY + height * 0.42) : (topY + height * 0.72);
  const darkCol = pal.isNight ? '#0a1612' : '#133022';
  const midCol = pal.isNight ? '#0f231b' : '#1a422d';
  const lightCol = pal.isNight ? '#163026' : '#25593c';
  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1);
    const ty = canopyBaseY - t * (canopyBaseY - (topY + 42));
    const tw = crownW * (1.06 - t * 0.54);
    const th = (isForeground ? 82 : 96) * (1.0 - t * 0.24);
    ctx.fillStyle = i % 2 === 0 ? darkCol : midCol;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x - tw * 0.5, ty);
    ctx.quadraticCurveTo(x, ty + 14, x + tw * 0.5, ty);
    ctx.closePath();
    ctx.fill();
    // Sunlit top-left foliage facet
    ctx.fillStyle = lightCol;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x - tw * 0.34, ty - 2);
    ctx.lineTo(x, ty - th * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTreeCoasterSign(x, label) {
  const y = getDirtHeight(x);
  ctx.fillStyle = '#4a2d15';
  ctx.fillRect(x - 2.5, y - 56, 5, 58);
  ctx.font = '900 9.5px Inter, sans-serif';
  const w = Math.max(110, ctx.measureText(label).width + 20);
  ctx.fillStyle = '#1c1209';
  ctx.fillRect(x - w * 0.5 + 3, y - 78, w, 24);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x - w * 0.5, y - 80, w, 24);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w * 0.5, y - 80, w, 24);
  ctx.fillStyle = '#18181b';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - 64);
}

function drawTreeCoasterBackTrees(f, startX, endX) {
  const pal = TIME_PALETTES[tuning.timeOfDay] || TIME_PALETTES.afternoon;
  const xStart = Math.max(f.x0 - 140, Math.floor((startX - 120) / 190) * 190);
  const xEnd = Math.min(f.x1 + 120, endX + 120);
  for (let tx = xStart; tx <= xEnd; tx += 190) {
    const hash = Math.sin(tx * 0.037 + f.x0 * 0.011);
    const px = tx + hash * 30;
    const h = 490 + Math.abs(Math.sin(tx * 0.023)) * 160;
    const cw = 104 + Math.abs(Math.cos(tx * 0.041)) * 42;
    drawForestPine(px, getDirtHeight(px), h, cw, false, pal);
  }
  if (f.signLabel && f.x0 - 65 >= startX - 120 && f.x0 - 65 <= endX + 120) {
    drawTreeCoasterSign(f.x0 - 65, f.signLabel);
  }
}

function drawTreeCoasterForeground() {
  const visW = viewW / camera.zoom;
  const startX = camera.x - 160;
  const endX = camera.x + visW + 160;
  const secLen = getSectionLen();
  const firstSec = Math.max(0, Math.floor(startX / secLen));
  const lastSec = Math.floor(endX / secLen);
  const pal = TIME_PALETTES[tuning.timeOfDay] || TIME_PALETTES.afternoon;
  for (let s = firstSec; s <= lastSec; s++) {
    const feats = getSectionFeatures(s);
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.type !== 'coaster' || !f.throughTrees) continue;
      if (f.x1 < startX - 120 || f.x0 > endX + 120) continue;
      const xStart = Math.max(f.x0 + 95, Math.floor((startX - 120) / 430) * 430 + 95);
      const xEnd = Math.min(f.x1 - 50, endX + 120);
      for (let tx = xStart; tx <= xEnd; tx += 430) {
        const px = tx + Math.sin(tx * 0.053) * 32;
        const h = 540 + Math.abs(Math.cos(tx * 0.019)) * 120;
        const cw = 122 + Math.abs(Math.sin(tx * 0.031)) * 34;
        drawForestPine(px, getDirtHeight(px), h, cw, true, pal);
      }
    }
  }
}

function drawWoodenFeatures() {
  const visW = viewW / camera.zoom;
  const startX = camera.x - 180;
  const endX = camera.x + visW + 180;
  const secLen = getSectionLen();
  const firstSec = Math.max(0, Math.floor(startX / secLen));
  const lastSec = Math.floor(endX / secLen);
  for (let s = firstSec; s <= lastSec; s++) {
    const feats = getSectionFeatures(s);
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.label && f.x0 - 65 >= startX - 100 && f.x0 - 65 <= endX + 100) {
        drawTestZoneSign(f.x0 - 65, f.label);
      }
      if (f.type === 'loop') {
        drawWoodenLoop(f);
      } else if (f.type === 'coaster' && f.throughTrees) {
        drawTreeCoasterBackTrees(f, startX, endX);
        drawWoodDeck(f.x0, f.x1, true);
      } else if (f.type === 'coaster' || f.type === 'huckFlat' || f.type === 'stairSet' || f.type === 'drop') {
        drawWoodDeck(f.x0, f.x1, true);
      } else if (f.type === 'bridge' || f.type === 'tabletop' || f.type === 'kicker') {
        drawWoodDeck(f.x0, f.x1);
      }
    }
  }
}

function drawDistanceMarkers() {
  const visW = viewW / camera.zoom;
  const markerStepM = 25;
  const stepPx = markerStepM * PX_PER_METER;
  const startM = Math.max(markerStepM, Math.floor((camera.x - startXRef - 180) / stepPx) * markerStepM);
  const endM = Math.ceil((camera.x - startXRef + visW + 220) / stepPx) * markerStepM;
  for (let m = startM; m <= endM; m += markerStepM) {
    const x = startXRef + m * PX_PER_METER;
    const y = getDirtHeight(x);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const pg = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
    pg.addColorStop(0, '#cbd5e1');
    pg.addColorStop(1, '#475569');
    ctx.fillStyle = pg;
    ctx.fillRect(x - 2, y - 42, 4, 43);

    // Subtle 3D backplate bevel
    ctx.fillStyle = '#090d14';
    ctx.fillRect(x - 21, y - 60, 48, 20);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 24, y - 62, 48, 20);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 24, y - 62, 48, 20);
    // Corner rivets
    ctx.fillStyle = '#94a3b8';
    [[-20, -58], [20, -58], [-20, -46], [20, -46]].forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 1.0, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${m}m`, x, y - 48);
  }
}

// Fast-scrolling 1.22x parallax foreground flora (bottom ~12% only), drifting motes & subtle vignette
function drawForeground() {
  const pal = TIME_PALETTES[tuning.timeOfDay] || TIME_PALETTES.afternoon;
  const fgShift = camera.x * 1.22;

  // 1. Subtle drifting sunlit pollen / atmospheric dust motes
  const moteCount = 20;
  ctx.save();
  for (let i = 0; i < moteCount; i++) {
    const mx = (((i * 213.7 - fgShift * 0.25 + lastTime * 0.012 * (0.4 + (i % 3) * 0.2)) % viewW) + viewW) % viewW;
    const my = (((i * 97.3 + Math.sin(lastTime * 0.0008 + i) * 26) % (viewH * 0.85)) + viewH * 0.85) % (viewH * 0.85);
    const r = 1.2 + (i % 3) * 0.65;
    ctx.globalAlpha = pal.isNight ? 0.14 : 0.24;
    ctx.fillStyle = pal.isNight ? '#cbd5e1' : '#fef3c7';
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Fast-parallax dark foreground silhouettes along the very bottom ~12% edge (never blocks rider!)
  const fgStep = 260;
  const startFg = Math.floor((fgShift - 180) / fgStep) * fgStep;
  ctx.save();
  for (let fx = startFg; fx < fgShift + viewW + 220; fx += fgStep) {
    const idx = Math.round(fx / fgStep);
    const sx = fx - fgShift;
    const hash = Math.abs(Math.sin(idx * 4.71 + 0.8));
    if (hash > 0.68) {
      // Sweeping PNW sword fern cluster
      const count = 4 + (idx % 2);
      for (let f = 0; f < count; f++) {
        const ang = -0.95 + (f / (count - 1)) * 1.9;
        const len = 46 + ((idx + f) % 3) * 16;
        ctx.save();
        ctx.translate(sx + f * 10 - 15, viewH + 8);
        ctx.rotate(ang * 0.65);
        ctx.fillStyle = pal.isNight ? 'rgba(4, 8, 14, 0.78)' : 'rgba(22, 34, 18, 0.66)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-11, -len * 0.55, 0, -len);
        ctx.quadraticCurveTo(11, -len * 0.55, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (hash < 0.36) {
      // Low dark trailside boulder outcrop
      ctx.fillStyle = pal.isNight ? 'rgba(4, 7, 12, 0.76)' : 'rgba(14, 18, 22, 0.58)';
      ctx.beginPath();
      ctx.moveTo(sx - 56, viewH + 4);
      ctx.lineTo(sx - 34, viewH - 34 - hash * 52);
      ctx.lineTo(sx + 8, viewH - 44 - hash * 48);
      ctx.lineTo(sx + 48, viewH - 18);
      ctx.lineTo(sx + 68, viewH + 4);
      ctx.closePath();
      ctx.fill();
    } else {
      // Low mossy bough tip along bottom edge
      ctx.fillStyle = pal.isNight ? 'rgba(4, 8, 12, 0.65)' : 'rgba(18, 24, 14, 0.46)';
      ctx.beginPath();
      ctx.ellipse(sx, viewH + 6, 62, 24 + (hash * 22), -0.06, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Subtle cinematic radial edge vignette (handled by WebGL when active for filmic grading)
  if (!(typeof WebGLRenderer !== 'undefined' && WebGLRenderer.active)) {
    const vig = ctx.createRadialGradient(
      viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.38,
      viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.74
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 12, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
