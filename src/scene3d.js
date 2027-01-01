// =========================================================================
// 2.5D THREE.JS SIDE-SCROLLER WORLD RENDERER (Trail Shredder)
// Fixes frustum culling permanently (terrainMesh.frustumCulled = false),
// adds procedural loam dirt, weathered cedar plank & granite rock textures,
// natural multi-tier PNW pines, drifting sky clouds, soft PCF shadows,
// dynamic time-of-day lighting, night headlight & instanced 3D particles.
// =========================================================================
const Scene3DAdapter = {
  Z_LAYERS: {
    BG_SKY: -18.0,
    BG_MOUNTAINS: -12.0,
    TRACK_BACK_TREES: -3.2,
    TERRAIN_DECK: 0.0,
    BIKE_FAR_LIMBS: -0.18,
    BIKE_REAR_WHEEL: -0.06,
    BIKE_FRAME: 0.0,
    BIKE_FRONT_FORK: 0.08,
    BIKE_NEAR_LIMBS: 0.22,
    FG_TREES: 2.6
  },

  CAMERA_25D: {
    mode: '2.5d_side',
    fovDeg: 34,
    offsetZ: 14.5,
    lookAheadM: 1.6,
    trackWidthM: 2.8,
    mildYawDeg: 4.0
  },

  S: 0.01,
  active: false,
  enabled: false,
  renderer: null,
  scene: null,
  camera: null,
  hemiLight: null,
  sunLight: null,
  sunDisc: null,
  skyMesh: null,
  cloudGroup: null,
  headlight: null,
  bikeRig: null,
  terrainMesh: null,
  terrainSegs: 420,
  terrainRows: 8,
  _terrainStepPx: 18,
  _lastTerrainKey: '',
  _pineBoughGeo: null,
  _mistTex: null,
  _sunbeamGroup: null,
  _dustPoints: null,
  _dustBase: null,
  _sharedGeo: null,
  _signTexCache: new Map(),
  _vA: null,
  _vB: null,
  _colScratch: null,
  sectionCache: new Map(),
  worldGroup: null,
  mountainGroup: null,
  canyonMountainGroup: null,
  particleMesh: null,
  particleMax: 240,
  _dummy: null,
  _lastDiffKey: '',
  _lastTod: '',
  _matCache: null,
  _postRT: null,
  _postScene: null,
  _postCam: null,
  _postMat: null,
  _windUniforms: { uTime: { value: 0 } },

  world2DTo3D(xPx, yPx, zLayer = 0) {
    const scale = (typeof PX_PER_METER === 'number' && PX_PER_METER > 0) ? PX_PER_METER : 100;
    return { x: xPx / scale, y: -yPx / scale, z: zLayer };
  },

  exportBikeSnapshot(b, cfg = tuning) {
    if (!b) return null;
    const model = cfg.bikeModel;
    const fork = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(model) : null;
    const shock = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(model) : null;
    return {
      model,
      position: this.world2DTo3D(b.cx, b.cy, this.Z_LAYERS.BIKE_FRAME),
      rotationZ: -b.ca,
      installedForkId: fork ? fork.id : null,
      installedShockId: shock ? shock.id : null
    };
  },

  export25DCameraState(cam) {
    if (!cam) return null;
    const target2D = this.world2DTo3D((cam.x || 0) + 160, cam.y || 0, 0);
    return {
      mode: this.CAMERA_25D.mode,
      position: { x: target2D.x - 1.0, y: target2D.y + 1.0, z: this.CAMERA_25D.offsetZ },
      target: target2D,
      fovDeg: this.CAMERA_25D.fovDeg,
      trackWidthM: this.CAMERA_25D.trackWidthM
    };
  },

  _makeBarkTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.fillStyle = '#4c321f';
    g.fillRect(0, 0, sz, sz);
    // Deep vertical Douglas fir bark ridges & furrows
    for (let x = 0; x < sz; x += 3) {
      const f = Math.sin(x * 0.17) * 0.5 + Math.cos(x * 0.065) * 0.5 + Math.sin(x * 0.43) * 0.25;
      g.fillStyle = f > 0.22 ? 'rgba(116,78,48,0.58)' : f < -0.22 ? 'rgba(20,12,6,0.72)' : 'rgba(72,46,28,0.45)';
      g.fillRect(x, 0, 3 + (x % 2), sz);
    }
    // Organic broken vertical bark plates & deep fissures
    for (let i = 0; i < 180; i++) {
      const fx = Math.random() * sz, fy = Math.random() * sz;
      const fw = 3 + Math.random() * 9, fh = 28 + Math.random() * 96;
      const r = Math.random();
      if (r < 0.14) {
        // Pale green-grey PNW tree lichen / moss fleck
        g.fillStyle = 'rgba(92,126,74,0.34)';
      } else if (r < 0.52) {
        g.fillStyle = 'rgba(16,9,4,0.52)';
      } else {
        g.fillStyle = 'rgba(128,84,52,0.32)';
      }
      g.fillRect(fx, fy, fw, fh);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    return tex;
  },

  _makeBarkBumpTexture() {
    const sz = 256;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, sz, sz);
    for (let x = 0; x < sz; x += 3) {
      const f = Math.sin(x * 0.26) * 0.5 + Math.cos(x * 0.09) * 0.5;
      const v = Math.round(128 + f * 78);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, 0, 3, sz);
    }
    for (let i = 0; i < 120; i++) {
      const fx = Math.random() * sz, fy = Math.random() * sz;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(20,20,20,0.65)' : 'rgba(230,230,230,0.42)';
      g.fillRect(fx, fy, 2 + Math.random() * 4, 16 + Math.random() * 42);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    return tex;
  },

  _makeNeedleTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    // Rich shadowed conifer interior base
    g.fillStyle = '#1b3822';
    g.fillRect(0, 0, sz, sz);
    // Layered radiating evergreen bough sprays & woody twigs
    for (let s = 0; s < 140; s++) {
      const cx = Math.random() * sz, cy = Math.random() * sz;
      const baseA = Math.random() * Math.PI * 2;
      const sprayLen = 22 + Math.random() * 34;
      const depth = s / 140; // later sprays sit brighter on top
      // Fine twig spine
      g.strokeStyle = 'rgba(48,30,16,0.48)';
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(baseA) * sprayLen, cy + Math.sin(baseA) * sprayLen);
      g.stroke();
      // Feather-paired needles fanning off both sides of the twig
      const steps = 14;
      for (let k = 1; k <= steps; k++) {
        const f = k / steps;
        const bx = cx + Math.cos(baseA) * sprayLen * f;
        const by = cy + Math.sin(baseA) * sprayLen * f;
        const nLen = (1 - f * 0.45) * (9 + Math.random() * 6);
        const lum = depth * 0.65 + f * 0.35;
        const r = Math.round(24 + lum * 78);
        const gr = Math.round(52 + lum * 108);
        const b = Math.round(28 + lum * 42);
        g.strokeStyle = `rgba(${r},${gr},${b},0.84)`;
        g.lineWidth = 1.9;
        for (const side of [-1, 1]) {
          const na = baseA + side * (0.55 + Math.random() * 0.25);
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(na) * nLen, by + Math.sin(na) * nLen);
          g.stroke();
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeNeedleBumpTexture() {
    const sz = 256;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.fillStyle = '#484848';
    g.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * sz, y = Math.random() * sz;
      const a = Math.random() * Math.PI * 2;
      const len = 7 + Math.random() * 14;
      const v = Math.round(95 + Math.random() * 150);
      g.strokeStyle = `rgba(${v},${v},${v},0.75)`;
      g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeLeafTexture() {
    const sz = 256;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.fillStyle = '#335224';
    g.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * sz, y = Math.random() * sz;
      const rx = 4 + Math.random() * 8, ry = 3 + Math.random() * 5;
      const s = Math.random();
      g.fillStyle = s < 0.25 ? 'rgba(30,54,22,0.72)' : s < 0.72 ? 'rgba(78,118,46,0.68)' : 'rgba(138,154,56,0.62)';
      g.beginPath();
      g.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  },

  _makeTerrainAtlasTexture(isCanyon = false) {
    // 1024x512 multi-zone cross-trail texture:
    // V = 0.00..0.32 (back hillside), 0.32..0.41 (back verge/berm), 0.41..0.59 (riding tread), 0.59..0.68 (front verge), 0.68..1.00 (foreground bank)
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    const d = img.data;

    for (let y = 0; y < H; y++) {
      const v = y / (H - 1);
      const distC = Math.abs(v - 0.5); // 0 = trail center, 0.5 = far edge
      const treadMask = Math.max(0, Math.min(1, 1 - (distC - 0.075) / 0.075));
      const vergeMask = Math.max(0, 1 - Math.abs(distC - 0.14) / 0.065) * (1 - treadMask * 0.6);
      // Dual tire ruts carved cleanly along the singletrack center!
      const rutL = Math.exp(-Math.pow((v - 0.468) / 0.022, 2));
      const rutR = Math.exp(-Math.pow((v - 0.532) / 0.022, 2));
      const ruts = Math.min(1, rutL + rutR);
      const centerRidge = Math.exp(-Math.pow((v - 0.500) / 0.014, 2));

      for (let x = 0; x < W; x++) {
        const idx = (y * W + x) * 4;
        const u = (x / W) * Math.PI * 2; // periodic along X so trail tiles seamlessly!
        const n1 = Math.sin(u * 4 + v * 14) * 0.5 + Math.cos(u * 7 - v * 22) * 0.5;
        const n2 = Math.sin(u * 19 + v * 48) * 0.5 + Math.cos(u * 29 - v * 36) * 0.5;
        const fine = (Math.random() - 0.5) * 18;

        let r, gr, b;
        if (isCanyon) {
          // Layered Navajo sandstone slopes (subtle soft horizontal variation — ZERO harsh stripes!)
          const strata = Math.sin(v * 22 + Math.sin(u * 2) * 1.1) * 11 + Math.cos(u * 5 + v * 11) * 9 + Math.sin(u * 13 - v * 17) * 7;
          const sr = 188 + strata + n1 * 12 + fine * 0.7;
          const sg = 102 + strata * 0.56 + n1 * 8 + fine * 0.5;
          const sb = 62 + strata * 0.34 + n1 * 5 + fine * 0.3;
          // Compacted terracotta trail tread with sandy center & subtle darker tire ruts
          const tr = 182 + centerRidge * 18 - ruts * 26 + n2 * 12 + fine;
          const tg = 98 + centerRidge * 12 - ruts * 18 + n2 * 8 + fine * 0.6;
          const tb = 58 + centerRidge * 8 - ruts * 12 + n2 * 5 + fine * 0.4;
          r = sr * (1 - treadMask) + tr * treadMask - vergeMask * 12;
          gr = sg * (1 - treadMask) + tg * treadMask - vergeMask * 10;
          b = sb * (1 - treadMask) + tb * treadMask - vergeMask * 6;
        } else {
          // Natural isotropic PNW forest floor (soft mossy/humus mottling — ZERO diagonal striping!)
          const pA = Math.sin(u * 3.0 + Math.cos(v * 9.0) * 1.8) * 0.5 + 0.5;
          const pB = Math.cos(u * 8.0 + v * 11.0 + Math.sin(u * 5.0)) * 0.5 + 0.5;
          const pC = Math.sin(u * 17.0 - v * 13.0) * 0.5 + 0.5;
          const mossP = Math.max(0, Math.min(1, pA * 0.45 + pB * 0.35 + pC * 0.20));
          const fr = 48 * mossP + 68 * (1 - mossP) + fine * 0.55;
          const fg = 78 * mossP + 66 * (1 - mossP) + fine * 0.65;
          const fb = 38 * mossP + 40 * (1 - mossP) + fine * 0.38;
          // Rich dark loam singletrack tread with dual knobby tire ruts & drier center crown
          const tr = 118 + centerRidge * 18 - ruts * 26 + n2 * 11 + fine * 0.8;
          const tg = 84 + centerRidge * 13 - ruts * 20 + n2 * 8 + fine * 0.6;
          const tb = 54 + centerRidge * 9 - ruts * 15 + n2 * 5 + fine * 0.4;
          r = fr * (1 - treadMask) + tr * treadMask + vergeMask * 9;
          gr = fg * (1 - treadMask) + tg * treadMask - vergeMask * 5;
          b = fb * (1 - treadMask) + tb * treadMask - vergeMask * 7;
        }

        d[idx]     = Math.max(12, Math.min(255, r));
        d[idx + 1] = Math.max(12, Math.min(255, gr));
        d[idx + 2] = Math.max(12, Math.min(255, b));
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // Paint rich micro-details per biome & trail zone!
    if (isCanyon) {
      // Sedimentary fracture cracks on outer canyon slopes
      for (let i = 0; i < 110; i++) {
        const py = Math.random() < 0.5 ? Math.random() * 170 : 342 + Math.random() * 170;
        const px = Math.random() * W;
        g.strokeStyle = Math.random() > 0.35 ? 'rgba(62,22,10,0.34)' : 'rgba(255,216,170,0.22)';
        g.lineWidth = 1.2 + Math.random() * 2.6;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + 28 + Math.random() * 88, py + (Math.random() - 0.5) * 14);
        g.stroke();
      }
      // Red scree & sandstone chips along verges and center tread
      for (let i = 0; i < 650; i++) {
        const px = Math.random() * W;
        const py = 155 + Math.random() * 202;
        const pr = 1.2 + Math.random() * 4.4;
        g.fillStyle = Math.random() > 0.48 ? 'rgba(84,32,16,0.36)' : 'rgba(232,168,112,0.34)';
        g.beginPath(); g.ellipse(px, py, pr * 1.25, pr * 0.65, Math.random() * Math.PI, 0, Math.PI * 2); g.fill();
      }
      // Subtle windblown sand / tire braking scuffs in center
      for (let i = 0; i < 60; i++) {
        const sy = 215 + Math.random() * 82;
        g.strokeStyle = i % 2 === 0 ? 'rgba(244,196,138,0.20)' : 'rgba(72,26,12,0.20)';
        g.lineWidth = 1.5 + Math.random() * 2.8;
        g.beginPath(); g.moveTo(0, sy); g.bezierCurveTo(W * 0.33, sy + (Math.random() - 0.5) * 10, W * 0.66, sy + (Math.random() - 0.5) * 10, W, sy); g.stroke();
      }
    } else {
      // Scattered fallen golden-brown pine needles on outer forest banks
      for (let i = 0; i < 1400; i++) {
        const py = Math.random() < 0.5 ? Math.random() * 195 : 317 + Math.random() * 195;
        const px = Math.random() * W;
        const a = Math.random() * Math.PI * 2;
        const len = 5 + Math.random() * 11;
        g.strokeStyle = Math.random() < 0.65 ? 'rgba(138,88,40,0.48)' : 'rgba(92,58,26,0.52)';
        g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
      }
      // Gnarled cross-trail roots & bark edges along verges
      for (let i = 0; i < 95; i++) {
        const isTop = Math.random() < 0.5;
        const px = Math.random() * W;
        const py = isTop ? (158 + Math.random() * 52) : (302 + Math.random() * 52);
        g.strokeStyle = Math.random() < 0.7 ? 'rgba(66,40,22,0.58)' : 'rgba(118,80,46,0.42)';
        g.lineWidth = 2.0 + Math.random() * 3.8;
        g.beginPath();
        g.moveTo(px, py - 12);
        g.quadraticCurveTo(px + (Math.random() - 0.5) * 28, py + (Math.random() - 0.5) * 14, px + (Math.random() - 0.5) * 44, py + 18);
        g.stroke();
      }
      // Smooth embedded pebbles, gravel specks & dark moist soil clods inside tread & verges
      for (let i = 0; i < 720; i++) {
        const px = Math.random() * W;
        const py = 165 + Math.random() * 182;
        const pr = 1.0 + Math.random() * 4.2;
        g.fillStyle = Math.random() > 0.44 ? 'rgba(176,166,150,0.34)' : 'rgba(32,20,12,0.38)';
        g.beginPath(); g.ellipse(px, py, pr * 1.2, pr * 0.72, Math.random() * Math.PI, 0, Math.PI * 2); g.fill();
      }
      // Knobby tire-track tread dashes & loam braking striations
      for (let i = 0; i < 180; i++) {
        const px = Math.random() * W;
        const py = (Math.random() < 0.5 ? 236 : 268) + (Math.random() - 0.5) * 14;
        g.fillStyle = 'rgba(28,18,10,0.34)';
        g.fillRect(px, py, 3 + Math.random() * 6, 2.2);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeTerrainAtlasBump(isCanyon = false) {
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const v = y / (H - 1);
      const rutL = Math.exp(-Math.pow((v - 0.468) / 0.022, 2));
      const rutR = Math.exp(-Math.pow((v - 0.532) / 0.022, 2));
      const ruts = Math.min(1, rutL + rutR) * 42;
      const strata = isCanyon ? Math.sin(v * 40) * 24 : 0;
      for (let x = 0; x < W; x++) {
        const idx = (y * W + x) * 4;
        const u = (x / W) * Math.PI * 2;
        const n = Math.sin(u * 14 + v * 32) * 16 + Math.cos(u * 23 - v * 28) * 14 + (Math.random() - 0.5) * 42;
        const val = Math.max(0, Math.min(255, 136 - ruts + strata + n));
        d[idx] = d[idx + 1] = d[idx + 2] = val;
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // Raised pebbles, roots & cracks in bump map
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * W, py = 140 + Math.random() * 232;
      const pr = 1.4 + Math.random() * 5.2;
      g.fillStyle = Math.random() > 0.45 ? 'rgba(235,235,235,0.42)' : 'rgba(24,24,24,0.44)';
      g.beginPath(); g.ellipse(px, py, pr * 1.2, pr * 0.72, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeWoodRingTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#9b744b'; g.fillRect(0, 0, 128, 128);
    for (let r = 6; r < 62; r += 6) {
      g.strokeStyle = r % 12 === 0 ? 'rgba(66,42,20,0.48)' : 'rgba(196,158,108,0.32)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.stroke();
    }
    return new THREE.CanvasTexture(c);
  },

  _makeSunbeamTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    const hGrad = g.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0.0, 'rgba(255,244,210,0)');
    hGrad.addColorStop(0.45, 'rgba(255,244,210,0.85)');
    hGrad.addColorStop(0.55, 'rgba(255,244,210,0.85)');
    hGrad.addColorStop(1.0, 'rgba(255,244,210,0)');
    g.fillStyle = hGrad; g.fillRect(0, 0, 128, 256);
    g.globalCompositeOperation = 'destination-in';
    const vGrad = g.createLinearGradient(0, 0, 0, 256);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    vGrad.addColorStop(0.75, 'rgba(255,255,255,0.45)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = vGrad; g.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(c);
  },

  _makeDustTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,248,220,0.95)');
    grad.addColorStop(0.45, 'rgba(255,240,196,0.35)');
    grad.addColorStop(1, 'rgba(255,240,196,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  },

  _initEnvironmentMap(renderer, scene) {
    // Use a native 8-bit 6-face CubeTexture (avoids Three.js r128 PMREMGenerator.fromScene NaN/black bug on WebGL)
    try {
      const makeFace = (drawFn) => {
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        drawFn(c.getContext('2d'));
        return c;
      };
      const sideFace = () => makeFace((g) => {
        const grad = g.createLinearGradient(0, 0, 0, 64);
        grad.addColorStop(0.0, '#6a9ed4');
        grad.addColorStop(0.42, '#c8ddef');
        grad.addColorStop(0.50, '#2a4630');
        grad.addColorStop(0.68, '#1a2f1e');
        grad.addColorStop(1.0, '#3a2a1c');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
      });
      const topFace = makeFace((g) => {
        g.fillStyle = '#699cd4';
        g.fillRect(0, 0, 64, 64);
        const sg = g.createRadialGradient(22, 22, 2, 22, 22, 26);
        sg.addColorStop(0, 'rgba(255,246,214,0.95)');
        sg.addColorStop(0.45, 'rgba(255,242,200,0.35)');
        sg.addColorStop(1, 'rgba(255,242,200,0)');
        g.fillStyle = sg;
        g.fillRect(0, 0, 64, 64);
      });
      const botFace = makeFace((g) => {
        g.fillStyle = '#332418';
        g.fillRect(0, 0, 64, 64);
      });
      const cubeTex = new THREE.CubeTexture([
        sideFace(), sideFace(), topFace, botFace, sideFace(), sideFace()
      ]);
      if (THREE.sRGBEncoding) cubeTex.encoding = THREE.sRGBEncoding;
      cubeTex.needsUpdate = true;
      scene.environment = cubeTex;
    } catch (_e) {
      scene.environment = null;
    }
  },

  _makeDirtTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const d = img.data;
    for (let y = 0; y < sz; y++) {
      // Subtle longitudinal tire-rut & soil flow streaking
      const rut = Math.sin(y * 0.085) * 6 + Math.cos(y * 0.21) * 4;
      for (let x = 0; x < sz; x++) {
        const idx = (y * sz + x) * 4;
        const coarse = Math.sin(x * 0.045 + y * 0.025) * 10 + Math.cos(x * 0.021 - y * 0.052) * 8;
        const med = Math.sin(x * 0.19 + y * 0.11) * 9 + Math.cos(x * 0.09 - y * 0.24) * 7;
        const fine = (Math.random() - 0.5) * 28;
        const v = Math.max(115, Math.min(255, 224 + coarse + med + fine + rut));
        d[idx]     = v;
        d[idx + 1] = Math.max(105, Math.min(255, v * 0.97));
        d[idx + 2] = Math.max(95, Math.min(255, v * 0.92));
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // Scattered damp organic specks, fine pebbles & soil clods
    for (let i = 0; i < 480; i++) {
      const px = Math.random() * sz, py = Math.random() * sz;
      const pr = 1.2 + Math.random() * 5.2;
      g.fillStyle = Math.random() > 0.42 ? 'rgba(28,20,14,0.24)' : 'rgba(245,235,218,0.18)';
      g.beginPath(); g.ellipse(px, py, pr, pr * (0.45 + Math.random() * 0.4), Math.random() * 3.14, 0, Math.PI * 2); g.fill();
    }
    // Fine longitudinal tire tread & root scratches
    g.strokeStyle = 'rgba(42,28,16,0.14)';
    for (let i = 0; i < 55; i++) {
      const sy = Math.random() * sz;
      g.lineWidth = 1 + Math.random() * 2.2;
      g.beginPath();
      g.moveTo(0, sy);
      g.bezierCurveTo(sz * 0.33, sy + (Math.random() - 0.5) * 14, sz * 0.66, sy + (Math.random() - 0.5) * 14, sz, sy);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeDirtBumpTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const d = img.data;
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const idx = (y * sz + x) * 4;
        const n = Math.sin(x * 0.09 + y * 0.05) * 20 + Math.cos(x * 0.19 - y * 0.15) * 16 + (Math.random() - 0.5) * 46;
        const v = Math.max(0, Math.min(255, 128 + n));
        d[idx] = d[idx + 1] = d[idx + 2] = v;
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 360; i++) {
      const px = Math.random() * sz, py = Math.random() * sz;
      const pr = 1.5 + Math.random() * 5.8;
      g.fillStyle = Math.random() > 0.5 ? 'rgba(240,240,240,0.34)' : 'rgba(25,25,25,0.36)';
      g.beginPath(); g.ellipse(px, py, pr, pr * 0.65, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  _makeSandstoneTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const d = img.data;
    for (let y = 0; y < sz; y++) {
      // Sedimentary horizontal Utah Navajo sandstone bands
      const strata =
        Math.sin(y * 0.055) * 24 +
        Math.sin(y * 0.17 + 0.9) * 14 +
        Math.cos(y * 0.39) * 8;
      for (let x = 0; x < sz; x++) {
        const idx = (y * sz + x) * 4;
        const warp = Math.sin(x * 0.025 + y * 0.03) * 9;
        const grain = (Math.random() - 0.5) * 22 + Math.sin(x * 0.12 + warp) * 7;
        const v = Math.max(90, Math.min(255, 205 + strata + grain));
        d[idx]     = Math.min(255, v * 1.05);
        d[idx + 1] = Math.max(70, Math.min(255, v * 0.88 + Math.sin(y * 0.11) * 12));
        d[idx + 2] = Math.max(55, Math.min(255, v * 0.72));
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // Horizontal weathering fissures & vertical rock fractures
    for (let i = 0; i < 28; i++) {
      const fy = Math.random() * sz;
      g.strokeStyle = Math.random() > 0.35 ? 'rgba(55,20,10,0.28)' : 'rgba(255,220,185,0.16)';
      g.lineWidth = 1.5 + Math.random() * 4.5;
      g.beginPath();
      g.moveTo(0, fy);
      g.bezierCurveTo(sz * 0.33, fy + (Math.random() - 0.5) * 10, sz * 0.66, fy + (Math.random() - 0.5) * 10, sz, fy);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const fx = Math.random() * sz, fy = Math.random() * sz;
      g.strokeStyle = 'rgba(35,12,6,0.26)';
      g.lineWidth = 1.2 + Math.random() * 2.0;
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + (Math.random() - 0.5) * 12, fy + 24 + Math.random() * 68); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.65, 0.65);
    return tex;
  },

  _makeNoiseTexture(baseRgb, grainAmp, streakX, pebbleCount, repX = 4, repY = 4) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    const d = img.data;
    for (let y = 0; y < 256; y++) {
      const rowWave = streakX ? Math.sin(y * 0.22) * 0.5 + Math.cos(y * 0.53) * 0.5 : 0;
      for (let x = 0; x < 256; x++) {
        const idx = (y * 256 + x) * 4;
        const n = (Math.sin(x * 0.31 + y * 0.17) * 0.5 + Math.cos(x * 0.13 - y * 0.29) * 0.5 + (Math.random() - 0.5) * 1.4) * grainAmp + rowWave * grainAmp * 0.6;
        d[idx]     = Math.max(0, Math.min(255, baseRgb[0] + n));
        d[idx + 1] = Math.max(0, Math.min(255, baseRgb[1] + n));
        d[idx + 2] = Math.max(0, Math.min(255, baseRgb[2] + n));
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < pebbleCount; i++) {
      const px = Math.random() * 256, py = Math.random() * 256;
      const pr = 1.5 + Math.random() * 4.5;
      g.fillStyle = Math.random() > 0.45 ? 'rgba(20,16,12,0.22)' : 'rgba(240,235,220,0.16)';
      g.beginPath(); g.ellipse(px, py, pr, pr * 0.68, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    return tex;
  },

  _makeWoodPlankTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#82532c';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6; i++) {
      const y = i * 42.6;
      g.fillStyle = i % 2 === 0 ? 'rgba(255,220,180,0.08)' : 'rgba(30,18,8,0.12)';
      g.fillRect(0, y, 256, 40);
      for (let s = 0; s < 14; s++) {
        g.strokeStyle = s % 2 === 0 ? 'rgba(42,24,10,0.16)' : 'rgba(210,165,115,0.09)';
        g.lineWidth = 1.5;
        g.beginPath();
        const sy = y + Math.random() * 38;
        g.moveTo(0, sy); g.bezierCurveTo(85, sy + (Math.random() - 0.5) * 6, 170, sy + (Math.random() - 0.5) * 6, 256, sy);
        g.stroke();
      }
      g.fillStyle = '#2d190a';
      g.fillRect(0, y + 40, 256, 3);
      // Nail heads
      g.fillStyle = '#1e293b';
      [18, 238].forEach((nx) => {
        g.beginPath(); g.arc(nx, y + 12, 2.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(nx, y + 29, 2.5, 0, Math.PI * 2); g.fill();
      });
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    return tex;
  },

  init(canvasEl) {
    if (this.active) return true;
    if (typeof THREE === 'undefined' || !canvasEl) {
      this.active = false;
      this.enabled = false;
      return false;
    }
    try {
      const r = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        powerPreference: 'high-performance'
      });
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.12;
      if (THREE.sRGBEncoding) r.outputEncoding = THREE.sRGBEncoding;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x7ca7cb, 0.011);

      const cam = new THREE.PerspectiveCamera(this.CAMERA_25D.fovDeg, window.innerWidth / Math.max(1, window.innerHeight), 0.2, 420);
      cam.position.set(0, 2, 13);

      // Lighting rig
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b2a1a, 0.78);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff1d0, 1.55);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 75;
      const d = 17;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.00045;
      scene.add(sun);
      scene.add(sun.target);

      // Subtle back/rim fill light so gloss-black bikes & suspension pop crisply
      const rim = new THREE.DirectionalLight(0x93c5fd, 0.42);
      rim.position.set(8, 8, -14);
      scene.add(rim);

      // Night bike headlight SpotLight
      const spot = new THREE.SpotLight(0xfff8dc, 0, 28, Math.PI * 0.22, 0.45, 1.3);
      spot.castShadow = false;
      scene.add(spot);
      scene.add(spot.target);

      // GLSL Volumetric 4-Octave FBM Cloud + Rayleigh/Mie Sky Dome + Stars Shader
      const skyGeo = new THREE.SphereGeometry(300, 28, 16);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color(0x1f5f96) },
          uMid: { value: new THREE.Color(0x6fa6d1) },
          uBot: { value: new THREE.Color(0xcce2f2) },
          uSunCol: { value: new THREE.Color(0xfff1cc) },
          uSunDir: { value: new THREE.Vector3(0.42, 0.34, -0.84).normalize() },
          uTime: { value: 0 },
          uIsNight: { value: 0 }
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop, uMid, uBot, uSunCol, uSunDir;
          uniform float uTime, uIsNight;
          varying vec3 vDir;
          float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
          float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0.0, a=0.52; mat2 m=mat2(0.8,0.6,-0.6,0.8);
            for(int i=0;i<4;i++){ v+=a*vn(p); p=m*p*2.03+vec2(1.7,9.2); a*=0.48; } return v; }
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = d.y > 0.06
              ? mix(uMid, uTop, smoothstep(0.06, 0.72, d.y))
              : mix(uBot, uMid, smoothstep(-0.22, 0.06, d.y));
            // Solar halo + Mie scattering glow
            float sd = max(0.0, dot(d, normalize(uSunDir)));
            col += uSunCol * (pow(sd, 64.0) * 0.65 + pow(sd, 8.0) * 0.22);
            // Animated volumetric cumulus clouds above horizon
            if (d.y > 0.03) {
              vec2 cuv = d.xz / (d.y + 0.22) * 1.15 + vec2(uTime * 0.012, 0.0);
              float cl = smoothstep(0.46, 0.78, fbm(cuv)) * smoothstep(0.03, 0.16, d.y);
              vec3 cLight = mix(vec3(0.95, 0.96, 0.98), uSunCol, 0.35) * (uIsNight > 0.5 ? 0.22 : 1.0);
              col = mix(col, cLight, cl * (uIsNight > 0.5 ? 0.35 : 0.72));
            }
            // Twinkling night stars
            if (uIsNight > 0.5 && d.y > 0.08) {
              float st = pow(h21(floor(d.xz / (d.y + 0.15) * 140.0)), 42.0);
              col += vec3(0.85, 0.92, 1.0) * st * (0.65 + 0.35 * sin(uTime * 3.0 + d.x * 40.0));
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const skyMesh = new THREE.Mesh(skyGeo, skyMat);
      skyMesh.frustumCulled = false;
      scene.add(skyMesh);

      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff5cc, transparent: true, opacity: 0.72, fog: false })
      );
      scene.add(sunDisc);

      // Volumetric clouds are rendered seamlessly in the GLSL sky shader (no overlapping flat mesh ovals).
      this.cloudGroup = null;

      // Procedural sky-to-forest PMREM environment reflection map (carbon, Kashima, rotors & aluminum!)
      this._initEnvironmentMap(r, scene);

      // Procedural 512px/1024px textures & realistic desaturated PNW + Utah Red-Rock Canyon materials
      const dirtTex = this._makeTerrainAtlasTexture(false);
      const dirtBump = this._makeTerrainAtlasBump(false);
      const canyonDirtTex = this._makeTerrainAtlasTexture(true);
      const canyonDirtBump = this._makeTerrainAtlasBump(true);
      this._terrainTexPNW = dirtTex;
      this._terrainBumpPNW = dirtBump;
      this._terrainTexCanyon = canyonDirtTex;
      this._terrainBumpCanyon = canyonDirtBump;
      const woodTex = this._makeWoodPlankTexture();
      const sandstoneTex = this._makeSandstoneTexture();
      const rockTex = this._makeNoiseTexture([154, 150, 144], 24, false, 36, 0.42, 0.42);
      const rockBump = this._makeNoiseTexture([128, 128, 128], 38, false, 44, 0.42, 0.42);
      const barkTex = this._makeBarkTexture();
      const barkBump = this._makeBarkBumpTexture();
      const needleTex = this._makeNeedleTexture();
      const needleBump = this._makeNeedleBumpTexture();
      const leafTex = this._makeLeafTexture();
      const stumpTopTex = this._makeWoodRingTexture();

      // Apply GLSL wind-sway shader hook to pine foliage materials
      const attachWindSway = (mat) => {
        const wu = this._windUniforms;
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uWindTime = wu.uTime;
          shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n  vec4 wpW = modelMatrix * vec4(transformed, 1.0);\n  float swAmt = max(0.0, (position.y + 0.5) * 0.09);\n  transformed.x += sin(uWindTime * 1.45 + wpW.x * 0.42 + wpW.z * 0.31) * swAmt;\n'
          );
        };
        return mat;
      };

      this._matCache = {
        dirtTex,
        dirtBump,
        wood: new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb89672, roughness: 0.90, metalness: 0.03 }),
        woodDark: new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkBump, bumpScale: 0.10, color: 0x523622, roughness: 0.94, metalness: 0.02 }),
        canyonWood: new THREE.MeshStandardMaterial({ map: woodTex, color: 0xc4a684, roughness: 0.92, metalness: 0.02 }),
        rockA: new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockBump, bumpScale: 0.075, color: 0x82817e, roughness: 0.93, metalness: 0.05, flatShading: true }),
        rockB: new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockBump, bumpScale: 0.075, color: 0x626b75, roughness: 0.91, metalness: 0.07, flatShading: true }),
        canyonRed: new THREE.MeshStandardMaterial({ map: sandstoneTex, bumpMap: rockBump, bumpScale: 0.085, color: 0xb24a2b, roughness: 0.94, metalness: 0.02, flatShading: true }),
        canyonOchre: new THREE.MeshStandardMaterial({ map: sandstoneTex, bumpMap: rockBump, bumpScale: 0.080, color: 0xcf723e, roughness: 0.92, metalness: 0.02, flatShading: true }),
        canyonDark: new THREE.MeshStandardMaterial({ map: sandstoneTex, bumpMap: rockBump, bumpScale: 0.090, color: 0x6e2c1b, roughness: 0.95, metalness: 0.02, flatShading: true }),
        sageA: new THREE.MeshStandardMaterial({ color: 0x687860, roughness: 0.95, metalness: 0.01, flatShading: true }),
        sageB: new THREE.MeshStandardMaterial({ color: 0x7c8256, roughness: 0.94, metalness: 0.01, flatShading: true }),
        yuccaMat: new THREE.MeshStandardMaterial({ color: 0x4d6b47, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide }),
        moss: new THREE.MeshStandardMaterial({ color: 0x2c4a1e, roughness: 0.96, metalness: 0.01 }),
        root: new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkBump, bumpScale: 0.12, color: 0x5c391e, roughness: 0.95, metalness: 0.02 }),
        trunk: new THREE.MeshStandardMaterial({ map: barkTex, bumpMap: barkBump, bumpScale: 0.12, color: 0x7a5c46, roughness: 0.95, metalness: 0.01 }),
        stumpTop: new THREE.MeshStandardMaterial({ map: stumpTopTex, roughness: 0.90, metalness: 0.02 }),
        pineDark: attachWindSway(new THREE.MeshStandardMaterial({ map: needleTex, bumpMap: needleBump, bumpScale: 0.08, color: 0x6b8f6d, roughness: 0.90, metalness: 0.01, flatShading: false })),
        pineMid: attachWindSway(new THREE.MeshStandardMaterial({ map: needleTex, bumpMap: needleBump, bumpScale: 0.08, color: 0x8cb382, roughness: 0.88, metalness: 0.01, flatShading: false })),
        pineLight: attachWindSway(new THREE.MeshStandardMaterial({ map: needleTex, bumpMap: needleBump, bumpScale: 0.075, color: 0xacc995, roughness: 0.86, metalness: 0.01, flatShading: false })),
        alderMat: attachWindSway(new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: needleBump, bumpScale: 0.025, color: 0x9ab56c, roughness: 0.90, metalness: 0.01, flatShading: false })),
        alderAlt: attachWindSway(new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: needleBump, bumpScale: 0.025, color: 0xb6a458, roughness: 0.89, metalness: 0.01, flatShading: false })),
        fgPine: attachWindSway(new THREE.MeshStandardMaterial({ map: needleTex, color: 0x5a785c, roughness: 0.92, transparent: true, opacity: 0.42, flatShading: false })),
        flowerCream: new THREE.MeshStandardMaterial({ color: 0xe7dfc6, roughness: 0.85 }),
        flowerGold: new THREE.MeshStandardMaterial({ color: 0xd9a124, roughness: 0.83 }),
        flowerLav: new THREE.MeshStandardMaterial({ color: 0xa091c8, roughness: 0.86 }),
        metalPost: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.78 }),
        mtnFar: new THREE.MeshStandardMaterial({ color: 0x2c475e, roughness: 0.96, metalness: 0.02, flatShading: true }),
        mtnNear: new THREE.MeshStandardMaterial({ color: 0x1e363c, roughness: 0.95, metalness: 0.02, flatShading: true })
      };

      // Initialize lightweight GLSL Post-Processing Compositor (Subtle Bloom + Filmic S-Curve Contrast + Warmth + Vignette)
      try {
        const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight);
        this._postRT = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
        this._postScene = new THREE.Scene();
        this._postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this._postMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: this._postRT.texture },
            uRes: { value: new THREE.Vector2(w, h) },
            uWarmth: { value: 0.0 },
            uExposure: { value: 1.0 }
          },
          vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
          fragmentShader: `
            uniform sampler2D tDiffuse;
            uniform vec2 uRes;
            uniform float uWarmth, uExposure;
            varying vec2 vUv;
            void main(){
              vec3 base = texture2D(tDiffuse, vUv).rgb;
              vec2 tx = 1.8 / max(vec2(1.0), uRes);
              vec3 bSum = vec3(0.0);
              bSum += max(vec3(0.0), texture2D(tDiffuse, vUv + vec2( tx.x, 0.0)).rgb - 0.84);
              bSum += max(vec3(0.0), texture2D(tDiffuse, vUv + vec2(-tx.x, 0.0)).rgb - 0.84);
              bSum += max(vec3(0.0), texture2D(tDiffuse, vUv + vec2(0.0,  tx.y)).rgb - 0.84);
              bSum += max(vec3(0.0), texture2D(tDiffuse, vUv + vec2(0.0, -tx.y)).rgb - 0.84);
              vec3 col = base + bSum * 0.13;
              col = clamp(col * uExposure, 0.0, 1.0);
              // Gentle filmic S-curve contrast + crisp sunlit highlight / cool shadow depth
              vec3 scurve = col * col * (3.0 - 2.0 * col);
              col = mix(col, scurve, 0.16);
              col = mix(col, col * vec3(1.03, 1.005, 0.96), 0.28);
              col *= mix(vec3(1.0), vec3(1.09, 0.98, 0.85), max(0.0, uWarmth));
              float vig = smoothstep(1.02, 0.34, length(vUv - 0.5) * 1.12);
              col *= mix(0.84, 1.0, vig);
              gl_FragColor = vec4(col, 1.0);
            }
          `
        });
        this._postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._postMat));
      } catch (_e) {
        this._postRT = null;
      }

      // Pre-allocated extruded 3D terrain ribbon (frustumCulled = false!)
      this._initTerrainRibbon(scene, dirtTex, dirtBump);

      // Soft diagonal volumetric canopy sunbeam shafts
      const beamTex = this._makeSunbeamTexture();
      const beamGroup = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const bw = 2.6 + (i % 3) * 1.1;
        const bMat = new THREE.MeshBasicMaterial({
          map: beamTex, color: 0xfff3cc, transparent: true,
          opacity: 0.055 + (i % 2) * 0.028,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
        });
        const bm = new THREE.Mesh(new THREE.PlaneGeometry(bw, 22), bMat);
        bm.position.set(-14 + i * 5.6, 5.2, -3.5 - (i % 3) * 2.2);
        bm.rotation.z = -0.44;
        beamGroup.add(bm);
      }
      scene.add(beamGroup);
      this._sunbeamGroup = beamGroup;

      // Drifting sunlit forest dust / pollen motes
      const dustCount = 120;
      const dPos = new Float32Array(dustCount * 3);
      const dBase = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        dBase[i * 3]     = (Math.random() - 0.5) * 26;
        dBase[i * 3 + 1] = (Math.random() - 0.35) * 9.5;
        dBase[i * 3 + 2] = -4.0 + Math.random() * 6.5;
        dPos[i * 3] = dBase[i * 3]; dPos[i * 3 + 1] = dBase[i * 3 + 1]; dPos[i * 3 + 2] = dBase[i * 3 + 2];
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      const dMat = new THREE.PointsMaterial({
        map: this._makeDustTexture(), color: 0xfff4d0, size: 0.14,
        transparent: true, opacity: 0.52, depthWrite: false,
        blending: THREE.AdditiveBlending, sizeAttenuation: true
      });
      const dPts = new THREE.Points(dGeo, dMat);
      dPts.frustumCulled = false;
      scene.add(dPts);
      this._dustPoints = dPts;
      this._dustBase = dBase;

      // Shared tapered fern frond geometry (graceful pointed PNW sword fern leaves instead of thick rectangular paddles!)
      const fShape = new THREE.Shape();
      fShape.moveTo(0, 0);
      fShape.quadraticCurveTo(0.055, 0.18, 0.042, 0.34);
      fShape.quadraticCurveTo(0.022, 0.46, 0, 0.56);
      fShape.quadraticCurveTo(-0.022, 0.46, -0.042, 0.34);
      fShape.quadraticCurveTo(-0.055, 0.18, 0, 0);
      this._fernGeo = new THREE.ShapeGeometry(fShape, 5);
      this._fernMatA = new THREE.MeshStandardMaterial({ color: 0x264c23, roughness: 0.90, metalness: 0.02, side: THREE.DoubleSide });
      this._fernMatB = new THREE.MeshStandardMaterial({ color: 0x35642a, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide });

      // Shared organic jagged conifer bough geometries WITH proper UVs (Douglas Fir + Western Red Cedar) + broadleaf crown!
      this._pineBoughGeo = this._makeJaggedPineGeo(16);
      this._cedarBoughGeo = this._makeCedarBoughGeo(14);
      this._broadleafGeo = this._makeBroadleafCrownGeo();
      this._mistTex = this._makeMistTexture();

      // Pre-allocated shared unit geometries for InstancedMesh batching (~50x fewer draw calls, zero GPU leaks!)
      this._sharedGeo = {
        trunk: new THREE.CylinderGeometry(0.42, 1.0, 1.0, 7),
        cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1.0, 6),
        cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1.0, 8),
        box: new THREE.BoxGeometry(1, 1, 1),
        dodeca: new THREE.DodecahedronGeometry(1, 0),
        sphere: new THREE.SphereGeometry(1, 6, 5)
      };
      this._vA = new THREE.Vector3();
      this._vB = new THREE.Vector3();
      this._colScratch = new THREE.Color();

      // Multi-layer sculpted snow-capped alpine mountain ranges + valley mist (ZERO pyramids!)
      const mtnGrp = new THREE.Group();
      mtnGrp.add(this._buildAlpineRange(360, 180, -98, -48.0, 74.0, 1.3, 0));
      mtnGrp.add(this._buildMistBand(360, 26, -76, 1.5, 0.22));
      mtnGrp.add(this._buildAlpineRange(360, 180, -64, -44.0, 56.0, 4.7, 1));
      mtnGrp.add(this._buildMistBand(360, 18, -47, -1.5, 0.16));
      mtnGrp.add(this._buildAlpineRange(360, 180, -34, -38.0, 40.0, 8.2, 2));
      scene.add(mtnGrp);
      this.mountainGroup = mtnGrp;

      // Dedicated Utah Red-Rock Stratified Mesa & Butte Canyon Range (for ◆◆ Devil's Spine)
      const canyonMistTex = this._makeMistTexture('rgba(217,155,108,');
      const canyonGrp = new THREE.Group();
      canyonGrp.add(this._buildCanyonRange(360, 180, -98, -38.0, 72.0, 1.9, 0));
      canyonGrp.add(this._buildMistBand(360, 28, -76, 2.5, 0.24, canyonMistTex));
      canyonGrp.add(this._buildCanyonRange(360, 180, -64, -34.0, 54.0, 5.1, 1));
      canyonGrp.add(this._buildMistBand(360, 20, -47, -0.5, 0.18, canyonMistTex));
      canyonGrp.add(this._buildCanyonRange(360, 180, -34, -28.0, 38.0, 8.9, 2));
      canyonGrp.visible = false;
      scene.add(canyonGrp);
      this.canyonMountainGroup = canyonGrp;

      this.worldGroup = new THREE.Group();
      scene.add(this.worldGroup);

      // Instanced 3D dirt particle pool (pre-seed instanceColor so Three.js r128 compiles USE_INSTANCING_COLOR!)
      const pGeo = new THREE.DodecahedronGeometry(0.042, 0);
      const pMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 });
      const pMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleMax);
      pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const initCol = new THREE.Color(0x5c3d22);
      for (let i = 0; i < this.particleMax; i++) {
        pMesh.setColorAt(i, initCol);
      }
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
      pMesh.frustumCulled = false;
      pMesh.count = 0;
      scene.add(pMesh);
      this.particleMesh = pMesh;
      this._dummy = new THREE.Object3D();

      this.renderer = r;
      this.scene = scene;
      this.camera = cam;
      this.hemiLight = hemi;
      this.sunLight = sun;
      this.sunDisc = sunDisc;
      this.skyMesh = skyMesh;
      this.headlight = spot;
      this.active = true;
      this.enabled = true;

      this.applyQuality((typeof gameSettings !== 'undefined' && gameSettings.quality) ? gameSettings.quality : 'high');
      return true;
    } catch (err) {
      console.warn('[Scene3DAdapter] Three.js init failed; falling back to 2D:', err);
      this.active = false;
      this.enabled = false;
      return false;
    }
  },

  _initTerrainRibbon(scene, dirtTex, dirtBump) {
    const segs = this.terrainSegs;
    const rows = this.terrainRows;
    const verts = new Float32Array((segs + 1) * rows * 3);
    const cols = new Float32Array((segs + 1) * rows * 3);
    const uvs = new Float32Array((segs + 1) * rows * 2);
    const indices = [];
    for (let i = 0; i < segs; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r;
        const b = a + 1;
        const c = (i + 1) * rows + r;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: dirtTex,
      bumpMap: dirtBump || null,
      bumpScale: 0.16,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // CRITICAL: prevent disappearing ground past 15m!
    scene.add(mesh);
    this.terrainMesh = mesh;
  },

  _getGroundHeights(wx) {
    const rawY = getDirtHeight(wx);
    const secLen = getSectionLen();
    const secIdx = Math.floor(wx / secLen);
    let rockH = 0;
    let inChatter = false;
    if (secIdx >= 0) {
      const feats = getSectionFeatures(secIdx);
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (f.type === 'rocks' && wx > f.x0 && wx < f.x1) {
          rockH = Math.max(rockH, evalRockGardenHeight(f, wx));
        } else if (f.type === 'chatter' && wx > f.x0 - 40 && wx < f.x1 + 40) {
          inChatter = true;
        }
      }
    }
    const treadY = rawY + rockH; // smooth dirt bed under 3D granite rock slabs
    let hillBaseY = treadY;
    if (inChatter || rockH > 0) {
      // Low-pass filter so hills & foreground meadow never ripple/warp over bumps or rock gardens!
      const hM = getDirtHeight(wx - 48);
      const hP = getDirtHeight(wx + 48);
      hillBaseY = (hM + treadY + hP) / 3;
      if (rockH > 0) {
        const rL = getDirtHeight(wx - 80);
        const rR = getDirtHeight(wx + 80);
        const secL = getSectionFeatures(Math.max(0, Math.floor((wx - 80) / secLen)));
        const secR = getSectionFeatures(Math.max(0, Math.floor((wx + 80) / secLen)));
        let rhL = 0, rhR = 0;
        for (let i = 0; i < secL.length; i++) if (secL[i].type === 'rocks' && wx - 80 > secL[i].x0 && wx - 80 < secL[i].x1) rhL = evalRockGardenHeight(secL[i], wx - 80);
        for (let i = 0; i < secR.length; i++) if (secR[i].type === 'rocks' && wx + 80 > secR[i].x0 && wx + 80 < secR[i].x1) rhR = evalRockGardenHeight(secR[i], wx + 80);
        hillBaseY = ((rL + rhL) + treadY + (rR + rhR)) / 3;
      }
    }
    return { treadY, hillBaseY };
  },

  _updateTerrainRibbon(startX, _endX) {
    if (!this.terrainMesh) return;
    const segs = this.terrainSegs;
    const rows = this.terrainRows;
    const stepPx = this._terrainStepPx || 28;
    const isMobile = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
    // Snap in wider chunks on mobile to cut periodic vertex normal rebuild spikes in half!
    const snapChunk = stepPx * (isMobile ? 8 : 4);
    const snapStart = Math.floor(startX / snapChunk) * snapChunk;
    const isChaseCam = (typeof tuning !== 'undefined' && (tuning.cameraMode === 'chase' || tuning.cameraMode === 'behind' || tuning.cameraMode === 'fpv'));
    const tKey = `${snapStart}:${tuning.difficulty}:${typeof runSeed === 'number' ? runSeed : 0}:${tuning.timeOfDay}:${isChaseCam ? 1 : 0}`;
    if (this._lastTerrainKey === tKey) return;
    this._lastTerrainKey = tKey;

    const pos = this.terrainMesh.geometry.attributes.position.array;
    const col = this.terrainMesh.geometry.attributes.color.array;
    const uv = this.terrainMesh.geometry.attributes.uv.array;
    const S = this.S;

    const isCanyon = (tuning.difficulty === 'black_extreme');
    const pal = (typeof TIME_PALETTES !== 'undefined' && TIME_PALETTES[tuning.timeOfDay]) || { isNight: false };
    const toLin = (r, g, b) => [r * r, g * g, b * b];
    // Subtle neutral-warm multipliers so the rich 1024x512 multi-zone terrain atlas colors shine clearly!
    const rowCols = isCanyon
      ? (pal.isNight
          ? [toLin(0.32, 0.25, 0.22), toLin(0.36, 0.28, 0.24), toLin(0.42, 0.34, 0.28), toLin(0.44, 0.36, 0.30), toLin(0.42, 0.34, 0.28), toLin(0.36, 0.28, 0.24), toLin(0.30, 0.23, 0.20), toLin(0.24, 0.18, 0.16)]
          : [toLin(0.84, 0.78, 0.74), toLin(0.92, 0.86, 0.82), toLin(0.98, 0.93, 0.88), toLin(1.00, 0.96, 0.92), toLin(0.96, 0.92, 0.88), toLin(0.92, 0.86, 0.82), toLin(0.82, 0.76, 0.72), toLin(0.72, 0.66, 0.62)])
      : (pal.isNight
          ? [toLin(0.22, 0.26, 0.24), toLin(0.26, 0.30, 0.28), toLin(0.32, 0.34, 0.30), toLin(0.38, 0.36, 0.32), toLin(0.36, 0.34, 0.30), toLin(0.30, 0.32, 0.28), toLin(0.24, 0.28, 0.25), toLin(0.18, 0.22, 0.20)]
          : [toLin(0.78, 0.84, 0.76), toLin(0.86, 0.92, 0.84), toLin(0.96, 0.94, 0.88), toLin(1.00, 0.98, 0.94), toLin(0.96, 0.94, 0.90), toLin(0.92, 0.90, 0.86), toLin(0.84, 0.88, 0.82), toLin(0.72, 0.78, 0.72)]);
    const zRows = [-18.5, -6.0, -1.65, -0.82, 0.82, 1.95, 7.5, 20.0];
    const vRowMap = [0.02, 0.16, 0.34, 0.43, 0.57, 0.66, 0.84, 0.98];

    for (let i = 0; i <= segs; i++) {
      const wx = snapStart + i * stepPx;
      const { treadY, hillBaseY } = this._getGroundHeights(wx);
      const ySurf = -treadY * S;
      const yHill = -hillBaseY * S;
      const yVerge = (ySurf + yHill) * 0.5;
      const xM = wx * S;
      const undulB = Math.sin(wx * 0.006) * (isCanyon ? 0.92 : 0.72);
      const undulF = Math.cos(wx * 0.009) * 0.35;
      const uvX = xM * 0.16;
      const patchShade = 0.88 + Math.sin(wx * 0.021) * 0.07 + Math.cos(wx * 0.067) * 0.05;
      const strataShade = isCanyon ? (0.90 + 0.12 * Math.sin(yHill * 2.2 + wx * 0.008)) : 1.0;

      const baseV = i * rows;
      for (let r = 0; r < rows; r++) {
        const vIdx = baseV + r;
        const idx = vIdx * 3;
        pos[idx] = xM;
        pos[idx + 1] =
          r === 0 ? (yHill + 2.35 + undulB) :
          r === 1 ? (yHill + 0.65 + undulB * 0.4) :
          r === 2 ? (yVerge + 0.06) :
          r === 3 || r === 4 ? ySurf :
          r === 5 ? (isChaseCam ? (yVerge + 0.06) : (yVerge - 0.14)) :
          r === 6 ? (isChaseCam ? (yHill + 0.48 + undulF) : (yHill - 1.35 + undulF)) :
          (isChaseCam ? (yHill + 1.95 + undulF) : (yHill - 5.20));
        pos[idx + 2] = zRows[r];
        uv[vIdx * 2] = uvX;
        uv[vIdx * 2 + 1] = vRowMap[r];
        const sh = (r === 3 || r === 4) ? patchShade : (isCanyon ? strataShade : (0.94 + Math.sin(wx * 0.03 + r) * 0.06));
        const rc = rowCols[r];
        col[idx] = rc[0] * sh;
        col[idx + 1] = rc[1] * sh;
        col[idx + 2] = rc[2] * sh;
      }
    }
    this.terrainMesh.geometry.attributes.position.needsUpdate = true;
    this.terrainMesh.geometry.attributes.color.needsUpdate = true;
    this.terrainMesh.geometry.attributes.uv.needsUpdate = true;
    this.terrainMesh.geometry.computeVertexNormals();
  },

  _makeSignTexture(text, bgHex = '#f59e0b', fgHex = '#111827', borderHex = '#451a03') {
    const key = `${text}|${bgHex}|${fgHex}|${borderHex}`;
    if (this._signTexCache.has(key)) return this._signTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = bgHex; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = borderHex; g.lineWidth = 8; g.strokeRect(4, 4, 248, 56);
    g.fillStyle = fgHex;
    g.font = '900 22px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 33);
    const tex = new THREE.CanvasTexture(c);
    this._signTexCache.set(key, tex);
    return tex;
  },

  _makeJaggedPineGeo(points = 16) {
    // Organic tiered conifer bough with alternating protruding branch tips, notched valleys, downward droop & PROPER UVs!
    const verts = [];
    const uvs = [];
    const idx = [];
    const apexIdx = 0;
    verts.push(0, 0.58, 0);
    uvs.push(0.5, 1.0);
    const midY = 0.06;
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const isTip = i % 2 === 0;
      const wMod = 1.0 + Math.sin(i * 2.7) * 0.12;
      const rM = (isTip ? 0.66 : 0.40) * wMod;
      verts.push(Math.cos(a) * rM, midY + (isTip ? -0.06 : 0.04), Math.sin(a) * rM);
      uvs.push(0.5 + Math.cos(a) * 0.36, 0.5 + Math.sin(a) * 0.36);
    }
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const isTip = i % 2 === 0;
      const wMod = 1.0 + Math.cos(i * 3.1) * 0.16;
      const rB = (isTip ? 1.24 : 0.64) * wMod;
      const yB = isTip ? (-0.54 + Math.sin(i * 1.9) * 0.06) : -0.28;
      verts.push(Math.cos(a) * rB, yB, Math.sin(a) * rB);
      uvs.push(0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48);
    }
    const botCenterIdx = verts.length / 3;
    verts.push(0, -0.26, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < points; i++) {
      const nxt = (i + 1) % points;
      const m0 = 1 + i, m1 = 1 + nxt;
      const b0 = 1 + points + i, b1 = 1 + points + nxt;
      idx.push(apexIdx, m1, m0);
      idx.push(m0, m1, b1, m0, b1, b0);
      idx.push(botCenterIdx, b0, b1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  },

  _makeCedarBoughGeo(points = 14) {
    // Softer, fuller sweeping Western Red Cedar / Spruce skirt with proper planar-radial UVs
    const verts = [];
    const uvs = [];
    const idx = [];
    verts.push(0, 0.52, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const lobe = 0.88 + Math.sin(i * 2.0) * 0.16 + Math.cos(i * 3.0) * 0.08;
      verts.push(Math.cos(a) * 0.72 * lobe, 0.10 - lobe * 0.06, Math.sin(a) * 0.72 * lobe);
      uvs.push(0.5 + Math.cos(a) * 0.32, 0.5 + Math.sin(a) * 0.32);
    }
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const lobe = 0.82 + Math.cos(i * 2.0 + 0.5) * 0.22 + Math.sin(i * 5.0) * 0.10;
      verts.push(Math.cos(a) * 1.16 * lobe, -0.42 - (i % 2) * 0.12, Math.sin(a) * 1.16 * lobe);
      uvs.push(0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48);
    }
    const botIdx = verts.length / 3;
    verts.push(0, -0.34, 0);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < points; i++) {
      const nxt = (i + 1) % points;
      const m0 = 1 + i, m1 = 1 + nxt;
      const b0 = 1 + points + i, b1 = 1 + points + nxt;
      idx.push(0, m1, m0, m0, m1, b1, m0, b1, b0, botIdx, b0, b1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  },

  _makeBroadleafCrownGeo() {
    // Organic irregular maple/alder foliage cluster with vertex displacement & spherical UVs
    const geo = new THREE.IcosahedronGeometry(1.0, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const disp = 0.86 + 0.20 * Math.sin(vx * 3.1 + vy * 2.4) + 0.14 * Math.cos(vz * 3.6 - vx * 1.8);
      pos.setXYZ(i, vx * disp * 1.06, vy * disp * 0.88, vz * disp * 1.04);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  },

  _makeMistTexture(prefix = 'rgba(220,235,248,') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, prefix + '0)');
    grad.addColorStop(0.45, prefix + '0.68)');
    grad.addColorStop(0.75, prefix + '0.42)');
    grad.addColorStop(1.0, prefix + '0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    return new THREE.CanvasTexture(c);
  },

  _buildMistBand(widthM, heightM, zDepth, yOffset, opacity = 0.28, customTex = null) {
    const mat = new THREE.MeshBasicMaterial({
      map: customTex || this._mistTex, transparent: true, opacity, depthWrite: false, fog: false
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(widthM, heightM), mat);
    m.position.set(0, yOffset, zDepth);
    m.frustumCulled = false;
    return m;
  },

  _buildCanyonRange(widthM, segs, zDepth, baseY, peakAmp, seed, tier) {
    // Periodic 110m Utah Red-Rock stratified flat-topped mesas, sheer cliffs & canyon notches!
    const W = (Math.PI * 2) / 110;
    const evalMesa = (xM) => {
      const m1 = 0.5 + 0.5 * Math.sin(xM * W * 1.0 + seed * 1.3);
      const m2 = 0.5 + 0.5 * Math.cos(xM * W * 2.0 + seed * 2.1 + 0.5);
      const m3 = 0.5 + 0.5 * Math.sin(xM * W * 4.0 + seed * 3.4);
      const raw = m1 * 0.48 + m2 * 0.34 + m3 * 0.18;
      // Sculpt crisp canyon notches & flat-topped plateau mesas
      const mesa = raw > 0.62 ? 0.88 : raw > 0.40 ? (0.40 + (raw - 0.40) * 2.18) : raw * 0.72;
      return Math.max(2.5, (0.20 + Math.min(0.88, mesa)) * peakAmp * 0.86);
    };

    const rows = 12;
    const verts = new Float32Array((segs + 1) * rows * 3);
    const cols = new Float32Array((segs + 1) * rows * 3);
    const indices = [];
    const toLin = (r, g, b) => [r * r, g * g, b * b];

    for (let i = 0; i <= segs; i++) {
      const xM = -widthM * 0.5 + (i / segs) * widthM;
      const hPeak = evalMesa(xM);
      for (let r = 0; r < rows; r++) {
        const f = r / (rows - 1);
        // Stepped cliff wall terrace profile (talus apron -> vertical cliff -> narrow bench -> flat mesa cap)
        const hFrac = f < 0.25 ? f * 0.95 : f < 0.60 ? (0.2375 + (f - 0.25) * 1.55) : f < 0.78 ? (0.78 + (f - 0.60) * 0.25) : Math.min(1.0, 0.825 + (f - 0.78) * 0.80);
        const zOff = (1 - f) * (tier === 0 ? 18 : tier === 1 ? 13 : 9) + (f > 0.55 && f < 0.72 ? -1.4 : 0);
        const y = baseY + hFrac * hPeak;
        const vIdx = (i * rows + r) * 3;
        verts[vIdx] = xM;
        verts[vIdx + 1] = y;
        verts[vIdx + 2] = zDepth + zOff;

        // Horizontal sedimentary Navajo sandstone strata bands!
        const band = Math.sin(y * 0.72 + Math.sin(xM * 0.04) * 1.4);
        const depthFade = tier === 0 ? 0.82 : tier === 1 ? 0.94 : 1.05;
        let col;
        if (f > 0.92) col = toLin(0.46 * depthFade, 0.19 * depthFade, 0.11 * depthFade); // dark ironstone caprock
        else if (band > 0.52) col = toLin(0.82 * depthFade, 0.52 * depthFade, 0.30 * depthFade); // pale ochre sandstone
        else if (band > 0.0) col = toLin(0.72 * depthFade, 0.34 * depthFade, 0.19 * depthFade); // Navajo terracotta
        else if (band > -0.52) col = toLin(0.56 * depthFade, 0.24 * depthFade, 0.14 * depthFade); // burnt sienna
        else col = toLin(0.42 * depthFade, 0.18 * depthFade, 0.11 * depthFade); // deep ironstone band
        cols[vIdx] = col[0]; cols[vIdx + 1] = col[1]; cols[vIdx + 2] = col[2];
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r, b = a + 1, c = (i + 1) * rows + r, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  },

  _buildAlpineRange(widthM, segs, zDepth, baseY, peakAmp, seed, tier) {
    // Broad realistic Whistler/Cascade massif waves (NO thin spires or pyramids, periodic tile = 110m!)
    const W = (Math.PI * 2) / 110;
    const evalRidge = (xM) => {
      const massif = (0.50 + 0.50 * Math.sin(xM * W * 1.0 + seed * 1.1)) * 0.36;
      const ridge  = (0.50 + 0.50 * Math.cos(xM * W * 2.0 + seed * 2.3 + 0.6)) * 0.24;
      const shoulder = (0.50 + 0.50 * Math.sin(xM * W * 3.0 + seed * 3.1 + 1.8)) * 0.14;
      const crag   = (1 - Math.abs(Math.sin(xM * W * 5.0 + seed * 3.7))) * 0.08;
      const fine   = (0.50 + 0.50 * Math.sin(xM * W * 11.0 + seed * 5.1)) * 0.04;
      return Math.max(2.0, (0.24 + massif + ridge + shoulder + crag + fine) * peakAmp * 0.85);
    };

    const rows = 10;
    const verts = new Float32Array((segs + 1) * rows * 3);
    const cols = new Float32Array((segs + 1) * rows * 3);
    const indices = [];
    const toLin = (r, g, b) => [r * r, g * g, b * b];

    for (let i = 0; i <= segs; i++) {
      const xM = -widthM * 0.5 + (i / segs) * widthM;
      const hPeak = evalRidge(xM);
      const spurFactor = 0.65 + 0.35 * Math.sin(xM * W * 4.0 + seed * 4.2 + 0.5);
      for (let r = 0; r < rows; r++) {
        const f = r / (rows - 1); // 0 = deep valley skirt (-48m), 1 = broad alpine ridge crest
        const zOff = (1 - f) * (tier === 0 ? 22 : tier === 1 ? 15 : 10);
        const yOff = f * hPeak * (f > 0.2 && f < 0.82 ? (0.86 + 0.14 * spurFactor) : 1.0);
        const y = baseY + yOff;
        const vIdx = (i * rows + r) * 3;
        verts[vIdx] = xM;
        verts[vIdx + 1] = y;
        verts[vIdx + 2] = zDepth + zOff;

        const normH = (y - (-10)) / Math.max(12, peakAmp * 0.60);
        const gully = Math.sin(xM * W * 7 + seed * 2.9) * 0.09;
        let col;
        if (tier === 0) {
          if (normH + gully > 0.42) col = toLin(0.88, 0.92, 0.97);
          else if (normH + gully > 0.30) col = toLin(0.56, 0.64, 0.74);
          else if (normH > 0.08) col = toLin(0.28, 0.37, 0.47);
          else col = toLin(0.12, 0.23, 0.21);
        } else if (tier === 1) {
          if (normH + gully > 0.46) col = toLin(0.76, 0.83, 0.90);
          else if (normH > 0.14) col = toLin(0.22, 0.30, 0.36);
          else col = toLin(0.10, 0.21, 0.17);
        } else {
          col = normH > 0.18 ? toLin(0.12, 0.24, 0.17) : toLin(0.08, 0.18, 0.12);
        }
        cols[vIdx] = col[0]; cols[vIdx + 1] = col[1]; cols[vIdx + 2] = col[2];
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r, b = a + 1, c = (i + 1) * rows + r, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.94, metalness: 0.02, flatShading: true
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  },

  // InstancedMesh batch collector for _buildSection (~50x draw call reduction!)
  _createBatcher() {
    const buckets = new Map();
    const dummy = this._dummy || new THREE.Object3D();
    return {
      push(key, geo, mat, cast, recv, px, py, pz, rx, ry, rz, sx, sy, sz, order = 'XYZ') {
        let b = buckets.get(key);
        if (!b) {
          b = { geo, mat, cast: !!cast, recv: !!recv, mats: [] };
          buckets.set(key, b);
        }
        dummy.position.set(px, py, pz);
        dummy.rotation.order = order;
        dummy.rotation.set(rx, ry, rz);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        b.mats.push(dummy.matrix.clone());
      },
      flushInto(grp) {
        buckets.forEach((b) => {
          const n = b.mats.length;
          if (!n) return;
          const im = new THREE.InstancedMesh(b.geo, b.mat, n);
          for (let i = 0; i < n; i++) im.setMatrixAt(i, b.mats[i]);
          im.instanceMatrix.needsUpdate = true;
          im.castShadow = b.cast;
          im.receiveShadow = b.recv;
          im.frustumCulled = false;
          grp.add(im);
        });
      }
    };
  },

  _addPine3D(batch, xM, yGroundM, zM, hM, cwM, isFg = false, forceNoShadow = false) {
    const sg = this._sharedGeo;
    const cast = !forceNoShadow && !isFg && zM > -8.0 && zM < 2.0;
    const speciesHash = Math.abs(Math.sin(xM * 2.13 + zM * 1.41));
    const isCedar = speciesHash > 0.56;
    const leanX = Math.sin(xM * 0.73 + zM) * 0.038;
    const leanZ = Math.cos(xM * 0.61 - zM) * 0.042;
    const trRad = isCedar ? 0.24 : 0.20;

    batch.push(cast ? 'trC' : 'trN', sg.trunk, this._matCache.trunk, cast, false,
      xM, yGroundM + hM * 0.46, zM, leanX, 0, leanZ, trRad, hM * 0.92, trRad);
    batch.push('trFlare', sg.trunk, this._matCache.trunk, false, false,
      xM, yGroundM + 0.18, zM, 0, xM, 0, trRad * 1.75, 0.52, trRad * 1.75);

    // Subtle dead lower branch stubs below the green canopy for authentic PNW Douglas firs
    if (!isFg && !isCedar && zM > -11.0) {
      for (let st = 0; st < 2; st++) {
        const sy = yGroundM + hM * (0.14 + st * 0.075);
        const sYaw = xM * 1.7 + st * 2.6;
        batch.push('trStub', sg.cyl6, this._matCache.woodDark, false, false,
          xM + Math.cos(sYaw) * 0.24, sy, zM + Math.sin(sYaw) * 0.24,
          0, -sYaw, 1.32, 0.055, 0.58, 0.055, 'YXZ');
      }
    }

    const tiers = isFg ? 4 : (zM < -10 ? 6 : (isCedar ? 7 : 9));
    const baseY = yGroundM + hM * (isFg ? 0.46 : (isCedar ? 0.15 : 0.22));
    const bGeo = isCedar ? (this._cedarBoughGeo || this._pineBoughGeo) : this._pineBoughGeo;
    const bTag = isCedar ? 'c' : 'p';
    const mKeys = ['D', 'M', 'L'];
    const mats = [this._matCache.pineDark, this._matCache.pineMid, this._matCache.pineLight];
    for (let t = 0; t < tiers; t++) {
      const f = t / Math.max(1, tiers - 1);
      const rVar = 0.88 + Math.abs(Math.sin(xM * 1.7 + t * 2.3)) * 0.26;
      const r = cwM * (isCedar ? 0.58 : 0.52) * (1.08 - f * (isCedar ? 0.68 : 0.72)) * rVar;
      const th = hM * (isCedar ? 0.34 : 0.32) * (1.05 - f * 0.26);
      const matIdx = f > 0.68 ? 2 : (t % 3);
      const mk = isFg ? (bTag + 'Fg') : (cast ? bTag + mKeys[matIdx] + 'C' : bTag + mKeys[matIdx] + 'N');
      const mat = isFg ? this._matCache.fgPine : mats[matIdx];
      const offX = leanZ * -hM * (0.2 + f * 0.55) + Math.sin(xM + t * 1.7) * 0.08;
      const offZ = leanX * hM * (0.2 + f * 0.55) + Math.cos(xM + t * 2.1) * 0.05;
      batch.push(mk, bGeo, mat, cast, false,
        xM + offX, baseY + f * hM * (isCedar ? 0.62 : 0.58), zM + offZ,
        leanX * 0.5, t * 1.15 + xM, leanZ * 0.5 + Math.sin(xM * 0.8 + t * 1.9) * 0.04,
        r, th, r);
    }
  },

  _addBroadleaf3D(batch, xM, yGroundM, zM, hM, cwM, cast = false) {
    // Organic PNW Bigleaf Maple / Red Alder accent tree with forked trunk & softer multi-lobe canopy
    const sg = this._sharedGeo;
    const leanZ = Math.sin(xM * 0.9 + zM) * 0.05;
    batch.push(cast ? 'trC' : 'trN', sg.trunk, this._matCache.trunk, cast, false,
      xM, yGroundM + hM * 0.34, zM, 0, xM, leanZ, 0.18, hM * 0.68, 0.18);
    batch.push('trFlare', sg.trunk, this._matCache.trunk, false, false,
      xM, yGroundM + 0.16, zM, 0, 0, 0, 0.30, 0.44, 0.30);
    const isAlt = Math.abs(Math.sin(xM * 3.7)) > 0.62;
    const fMat = isAlt ? this._matCache.alderAlt : this._matCache.alderMat;
    const fKey = (isAlt ? 'aldB' : 'aldA') + (cast ? 'C' : 'N');
    const cGeo = this._broadleafGeo || sg.dodeca;
    const baseY = yGroundM + hM * 0.66;
    const lobes = [
      { ox: 0.0, oy: 0.42, oz: 0.0, s: 0.82 },
      { ox: -0.78, oy: -0.02, oz: 0.22, s: 0.68 },
      { ox: 0.72, oy: 0.05, oz: -0.18, s: 0.72 },
      { ox: -0.30, oy: 0.18, oz: -0.52, s: 0.66 },
      { ox: 0.32, oy: -0.18, oz: 0.44, s: 0.62 },
      { ox: 0.06, oy: -0.22, oz: -0.36, s: 0.58 }
    ];
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      const sr = cwM * 0.36 * lb.s;
      batch.push(fKey, cGeo, fMat, cast && i === 0, false,
        xM + lb.ox * cwM * 0.34 - leanZ * hM * 0.4, baseY + lb.oy * hM * 0.24, zM + lb.oz * cwM * 0.32,
        i * 0.6, xM + i * 1.4, i * 0.4, sr * 1.18, sr * 0.86, sr * 1.06);
    }
  },

  _addWoodDeck3D(batch, x0, x1, withBracing, isCanyon = false) {
    const S = this.S;
    const sg = this._sharedGeo;
    const step = 36;
    const deckW = 1.65;
    let prevPost = null;
    const plankMat = isCanyon ? this._matCache.canyonWood : this._matCache.wood;
    const postMat = isCanyon ? this._matCache.woodDark : this._matCache.woodDark;

    for (let x = x0; x <= x1; x += step) {
      const wy0 = getWoodSurfaceY(x);
      const wy1 = getWoodSurfaceY(Math.min(x1, x + step));
      if (wy0 === null || wy1 === null) continue;
      const xA = x * S, yA = -wy0 * S;
      const xB = Math.min(x1, x + step) * S, yB = -wy1 * S;
      const dx = xB - xA, dy = yB - yA;
      const len = Math.hypot(dx, dy) || 0.1;
      const ang = Math.atan2(dy, dx);
      batch.push('wPlank', sg.box, plankMat, true, true,
        (xA + xB) * 0.5, (yA + yB) * 0.5 - 0.045, 0, 0, 0, ang, len + 0.03, 0.09, deckW);

      batch.push('wStr', sg.box, postMat, false, false,
        (xA + xB) * 0.5, (yA + yB) * 0.5 - 0.13, -0.72, 0, 0, ang, len + 0.03, 0.12, 0.09);
      batch.push('wStr', sg.box, postMat, false, false,
        (xA + xB) * 0.5, (yA + yB) * 0.5 - 0.13, 0.72, 0, 0, ang, len + 0.03, 0.12, 0.09);

      if (Math.floor((x - x0) / step) % 3 === 0 || x + step >= x1) {
        const dyGround = -getDirtHeight(x) * S;
        const postBot = Math.min(dyGround - 0.15, yA - 0.35);
        const postH = Math.max(0.4, (yA - 0.08) - postBot);
        batch.push('wPost', sg.cyl8, postMat, true, false,
          xA, postBot + postH * 0.5, -0.66, 0, 0, 0, 0.134, postH, 0.134);
        batch.push('wPost', sg.cyl8, postMat, true, false,
          xA, postBot + postH * 0.5, 0.66, 0, 0, 0, 0.134, postH, 0.134);
        if (withBracing && prevPost) {
          const pMidY = (postBot + yA + prevPost.bot + prevPost.top) * 0.25;
          const bLen = Math.hypot(xA - prevPost.x, yA - prevPost.bot) * 0.85;
          batch.push('wStr', sg.box, postMat, false, false,
            (xA + prevPost.x) * 0.5, pMidY, 0.66, 0, 0, Math.atan2(yA - prevPost.bot, xA - prevPost.x), bLen, 0.06, 0.06);
        }
        prevPost = { x: xA, top: yA - 0.1, bot: postBot };
      }
    }
  },

  _addCanyonSpire3D(batch, xM, yGroundM, zM, hM, wM, cast = false) {
    // Solid grounded tapered sandstone plinths/buttes (monotonically shrinking tiers, deeply sunk -1.6m!)
    const sg = this._sharedGeo;
    const tiers = 3;
    const sink = 1.6;
    const tierMats = [this._matCache.canyonDark, this._matCache.canyonRed, this._matCache.canyonOchre];
    const tierKeys = ['cDarkB', 'cRedB', 'cOchB'];
    const scales = [1.0, 0.78, 0.56];
    const totalH = hM + sink;
    const segH = (totalH / tiers) * 1.45;
    let curBot = yGroundM - sink;

    for (let t = 0; t < tiers; t++) {
      const geo = (t % 2 === 0) ? sg.cyl6 : sg.cyl8;
      const sx = wM * scales[t] * (0.94 + Math.abs(Math.sin(xM * 1.3 + t)) * 0.24);
      const sz = wM * scales[t] * (0.76 + Math.abs(Math.cos(xM * 1.7 + t)) * 0.22);
      const hStep = segH * (t === 0 ? 1.12 : t === 1 ? 1.0 : 0.78);
      const mk = tierKeys[t] + (cast ? 'C' : 'N');
      const ox = Math.sin(xM * 1.7 + t * 2.1) * (wM * 0.06);
      batch.push(mk, geo, tierMats[t], cast, true,
        xM + ox, curBot + hStep * 0.5, zM,
        0, xM * 0.35 + t * 0.65, 0,
        sx, hStep, sz);
      // Deep overlap by ~0.55 so zero horizontal gaps or floating slabs can ever appear!
      curBot += hStep * 0.52;
    }
  },

  _addDesertFlora3D(batch, xM, yGroundM, zM, scale = 1.0) {
    const sg = this._sharedGeo;
    if (Math.abs(Math.round(xM * 13)) % 2 === 0) {
      // Dusty sagebrush cluster
      for (let bi = 0; bi < 3; bi++) {
        const br = (0.20 + (bi === 1 ? 0.08 : 0.02)) * scale;
        batch.push(bi % 2 === 0 ? 'sageA' : 'sageB', sg.dodeca, bi % 2 === 0 ? this._matCache.sageA : this._matCache.sageB, false, false,
          xM + (bi - 1) * 0.22 * scale, yGroundM + br * 0.42, zM + (bi === 1 ? 0.08 : -0.05),
          bi * 0.4, xM + bi, 0, br * 1.35, br * 0.82, br * 1.15);
      }
    } else {
      // Spiky desert agave / yucca rosette using tapered blade geometry
      for (let fi = 0; fi < 7; fi++) {
        const yaw = (fi / 7) * Math.PI * 2 + xM;
        batch.push('yucca', this._fernGeo, this._matCache.yuccaMat, false, false,
          xM, yGroundM + 0.02, zM, 0.55 + (fi % 2) * 0.35, yaw, 0, 0.72 * scale, 0.88 * scale, 0.72 * scale, 'YXZ');
      }
    }
  },

  _buildSection(secIdx) {
    const grp = new THREE.Group();
    const batch = this._createBatcher();
    const sg = this._sharedGeo;
    const S = this.S;
    const secLen = getSectionLen();
    const base = secIdx * secLen;
    const feats = getSectionFeatures(secIdx);
    const isCanyon = (tuning.difficulty === 'black_extreme');

    // Helper: prevent fences, logs, boulders, shrubs & edge trees from ever floating over deep gaps or cliff drops!
    const isOverChasm = (wx) => {
      for (let fi = 0; fi < feats.length; fi++) {
        const f = feats[fi];
        if (f.type === 'gap' && wx > f.x0 - 80 && wx < f.x1 + 80) return true;
        if (f.type === 'drop' && wx > f.x0 + 80 && wx < f.x1 + 220) return true;
      }
      return false;
    };
    const isOnWoodDeck = (wx) => {
      for (let fi = 0; fi < feats.length; fi++) {
        const f = feats[fi];
        if ((f.type === 'bridge' || f.type === 'tabletop' || f.type === 'coaster' || f.type === 'kicker' || f.type === 'drop') && wx > f.x0 - 30 && wx < f.x1 + 30) return true;
      }
      return false;
    };

    if (isCanyon) {
      // UTAH RED-ROCK CANYONS: Low trailside outcrops framing open desert sky + distant flat-topped sandstone buttes!
      for (let tx = base + 140; tx < base + secLen; tx += 520) {
        if (isOverChasm(tx)) continue;
        const hash = Math.sin(tx * 0.043 + secIdx * 1.7);
        const z = -3.8 - Math.abs(Math.cos(tx * 0.021)) * 3.4;
        const h = 1.1 + Math.abs(Math.sin(tx * 0.017)) * 1.5;
        const w = 1.5 + Math.abs(Math.cos(tx * 0.031)) * 1.3;
        const yG = -getDirtHeight(tx) * S + Math.max(0, (-z - 1.75) * 0.09);
        this._addCanyonSpire3D(batch, (tx + hash * 45) * S, yG, z, h, w, z > -6.5);
      }
      // Spaced monumental flat-topped sandstone buttes on distant canyon rim (wide sky windows to show mesas!)
      for (let tx = base + 220; tx < base + secLen; tx += 1180) {
        const z = -14.0 - Math.abs(Math.sin(tx * 0.013 + secIdx)) * 5.5;
        const h = 4.2 + Math.abs(Math.cos(tx * 0.023)) * 3.4;
        const w = 2.6 + Math.abs(Math.sin(tx * 0.029)) * 1.8;
        const yG = -getDirtHeight(tx) * S + (-z - 1.75) * 0.10;
        this._addCanyonSpire3D(batch, tx * S, yG, z, h, w, false);
      }
      // Desert sagebrush & yucca rosettes framing the terracotta singletrack
      for (let gx = base + 65; gx < base + secLen; gx += 175) {
        if (isOverChasm(gx)) continue;
        const isFront = Math.sin(gx * 0.07) > 0;
        const gz = isFront ? (1.58 + Math.abs(Math.cos(gx * 0.05)) * 2.2) : (-1.58 - Math.abs(Math.sin(gx * 0.06)) * 2.2);
        const gy = -getDirtHeight(gx) * S - (gz > 0 ? Math.max(0, (gz - 1.2) * 0.14) : -Math.max(0, (-gz - 1.5) * 0.09));
        const sc = 0.78 + Math.abs(Math.sin(gx * 0.03)) * 0.48;
        this._addDesertFlora3D(batch, gx * S, gy, gz, sc);
      }
      // Sandstone talus boulders & flat embedded slickrock trailside slabs
      for (let bx = base + 140; bx < base + secLen; bx += 290) {
        if (isOverChasm(bx)) continue;
        const isBack = Math.cos(bx * 0.031 + secIdx) > -0.35;
        const bz = isBack ? (-2.1 - Math.abs(Math.sin(bx * 0.019)) * 3.4) : (2.1 + Math.abs(Math.cos(bx * 0.023)) * 1.9);
        const by = -getDirtHeight(bx) * S + (isBack ? (-bz - 1.75) * 0.09 : -(bz - 1.2) * 0.15);
        const br = 0.28 + Math.abs(Math.sin(bx * 0.041)) * 0.40;
        const matKey = Math.abs(Math.round(bx)) % 3;
        const bMat = [this._matCache.canyonRed, this._matCache.canyonOchre, this._matCache.canyonDark][matKey];
        batch.push('cTal' + matKey, sg.dodeca, bMat, false, true,
          bx * S, by + br * 0.16, bz, Math.sin(bx) * 0.25, bx * 0.03, Math.cos(bx) * 0.2, br * 1.48, br * 0.72, br * 1.12);
        // Flat sandstone shelf edging the singletrack
        const sideS = (Math.round(bx) % 2 === 0 ? 1 : -1) * (1.02 + Math.abs(Math.sin(bx * 0.09)) * 0.35);
        batch.push('cShelf' + matKey, sg.dodeca, bMat, false, true,
          (bx + 60) * S, -getDirtHeight(bx + 60) * S - 0.01, sideS, 0.05, bx * 0.07, 0.04, 0.44, 0.07, 0.30);
      }
    } else {
      // Midground PNW Douglas fir, Western Red Cedar & occasional sunlit Bigleaf Maple/Alder forest
      const allowBroadleaf = (tuning.difficulty === 'green' || tuning.difficulty === 'blue' || tuning.difficulty === 'dhpark' || tuning.difficulty === 'aline');
      for (let tx = base + 80; tx < base + secLen; tx += 195) {
        if (isOverChasm(tx)) continue;
        const hash = Math.sin(tx * 0.043 + secIdx * 1.7);
        const z = -3.0 - Math.abs(Math.cos(tx * 0.021)) * 7.2;
        const h = 5.2 + Math.abs(Math.sin(tx * 0.017)) * 4.6;
        const cw = 2.1 + Math.abs(Math.cos(tx * 0.031)) * 1.2;
        const yG = -getDirtHeight(tx) * S + (z < -2.0 ? (-z - 1.75) * 0.09 : 0);
        if (allowBroadleaf && z > -7.2 && Math.abs(Math.sin(tx * 0.097 + secIdx)) > 0.78) {
          this._addBroadleaf3D(batch, (tx + hash * 40) * S, yG, z, h * 0.68, cw * 1.15, z > -6.5);
        } else {
          this._addPine3D(batch, (tx + hash * 40) * S, yG, z, h, cw, false);
        }
      }
      // Subtle exposed gnarled tree roots edging the dirt singletrack tread (never on wooden bridges!)
      for (let rx = base + 120; rx < base + secLen; rx += 260) {
        if (isOverChasm(rx) || isOnWoodDeck(rx)) continue;
        const sideZ = (Math.round(rx) % 2 === 0 ? 1 : -1) * (0.98 + Math.abs(Math.cos(rx * 0.07)) * 0.42);
        const ry = -getDirtHeight(rx) * S + 0.015;
        batch.push('edgeRoot', sg.cyl6, this._matCache.root, false, true,
          rx * S, ry, sideZ, Math.PI * 0.48, Math.sin(rx * 0.11) * 0.8, 0.12, 0.068, 0.92 + Math.abs(Math.sin(rx)) * 0.48, 0.052, 'YXZ');
      }
      // Upper-hillside distant tree-line silhouettes
      for (let tx = base + 60; tx < base + secLen; tx += 330) {
        const z = -12.0 - Math.abs(Math.sin(tx * 0.013 + secIdx)) * 5.0;
        const h = 6.2 + Math.abs(Math.cos(tx * 0.023)) * 3.8;
        const yG = -getDirtHeight(tx) * S + (-z - 1.75) * 0.11;
        this._addPine3D(batch, tx * S, yG, z, h, 2.6, false);
      }
      // PNW sword ferns (ALL fronds batched into just 2 InstancedMesh draw calls!)
      for (let gx = base + 55; gx < base + secLen; gx += 135) {
        if (isOverChasm(gx)) continue;
        const isFront = Math.sin(gx * 0.07) > 0;
        const gz = isFront ? (1.48 + Math.abs(Math.cos(gx * 0.05)) * 2.2) : (-1.45 - Math.abs(Math.sin(gx * 0.06)) * 2.0);
        const gy = -getDirtHeight(gx) * S - (gz > 0 ? Math.max(0, (gz - 1.2) * 0.14) : -Math.max(0, (-gz - 1.5) * 0.09));
        const fScale = 0.72 + Math.abs(Math.sin(gx * 0.03)) * 0.38;
        for (let fi = 0; fi < 6; fi++) {
          const yaw = (fi / 6) * Math.PI * 2 + (gx * 0.01);
          batch.push(fi % 2 === 0 ? 'fernA' : 'fernB', this._fernGeo, fi % 2 === 0 ? this._fernMatA : this._fernMatB, false, false,
            gx * S, gy + 0.01, gz, 1.05 + (fi % 2) * 0.18, yaw, 0, fScale, fScale, fScale, 'YXZ');
        }
      }
      // Trailside mossy granite boulders, bank outcrops, understory shrubs & wildflowers
      for (let bx = base + 140; bx < base + secLen; bx += 300) {
        if (isOverChasm(bx)) continue;
        const isBack = Math.cos(bx * 0.031 + secIdx) > -0.35;
        const bz = isBack ? (-1.78 - Math.abs(Math.sin(bx * 0.019)) * 3.6) : (2.1 + Math.abs(Math.cos(bx * 0.023)) * 1.8);
        const by = -getDirtHeight(bx) * S + (isBack ? Math.max(0, (-bz - 1.75) * 0.09) : -(bz - 1.2) * 0.15);
        const br = 0.24 + Math.abs(Math.sin(bx * 0.041)) * 0.34;
        const isA = Math.round(bx) % 2 === 0;
        batch.push(isA ? 'bRockA' : 'bRockB', sg.dodeca, isA ? this._matCache.rockA : this._matCache.rockB, false, true,
          bx * S, by + br * 0.18, bz, Math.sin(bx) * 0.3, bx * 0.02, Math.cos(bx) * 0.2, br * 1.38, br * 0.68, br * 1.08);
        if (isBack && (Math.round(bx) % 3 === 0)) {
          for (let bi = 0; bi < 3; bi++) {
            const rLobe = br * (0.95 - bi * 0.14);
            batch.push(bi % 2 === 0 ? 'bushD' : 'bushM', sg.dodeca, bi % 2 === 0 ? this._matCache.pineDark : this._matCache.pineMid, false, false,
              bx * S + br * 1.6 + (bi - 1) * br * 0.8, by + br * 0.25 + (bi === 1 ? br * 0.28 : 0), bz - 0.35 + (bi - 1) * 0.12,
              0, 0, 0, rLobe * 1.25, rLobe * 0.72, rLobe * 1.05);
          }
        }
        if (Math.round(bx) % 2 === 0) {
          const fIdx = Math.abs(Math.round(bx)) % 3;
          const fMat = [this._matCache.flowerCream, this._matCache.flowerGold, this._matCache.flowerLav][fIdx];
          for (let fl = 0; fl < 3; fl++) {
            batch.push('fl' + fIdx, sg.sphere, fMat, false, false,
              bx * S + (fl - 1) * 0.18, by + 0.08 + Math.abs(Math.sin(bx + fl)) * 0.09,
              bz + (isBack ? 0.42 : -0.36) + Math.cos(fl * 2.1) * 0.12, 0, 0, 0, 0.032, 0.032, 0.032);
          }
        }
      }
      // Weathered cedar split-rail trailside safety fencing (skip across gap/drop chasms!)
      for (let fx = base + 220; fx < base + secLen - 340; fx += 920) {
        if (isOverChasm(fx) || isOverChasm(fx + 520)) continue;
        const fz = -1.72;
        const posts = 4;
        const spacing = 1.65;
        for (let pi = 0; pi < posts; pi++) {
          const wx = fx + pi * (spacing / S);
          const py = -getDirtHeight(wx) * S + 0.02;
          batch.push('fPost', sg.cyl6, this._matCache.woodDark, true, false,
            wx * S, py + 0.36, fz, 0, 0, 0, 0.114, 0.78, 0.114);
          if (pi < posts - 1) {
            const wxN = fx + (pi + 1) * (spacing / S);
            const pyN = -getDirtHeight(wxN) * S + 0.02;
            const dx = (wxN - wx) * S, dy = pyN - py;
            const rLen = Math.hypot(dx, dy) + 0.08;
            const rAng = Math.atan2(dy, dx) + Math.PI * 0.5;
            batch.push('fRail', sg.cyl6, this._matCache.wood, false, false,
              (wx + wxN) * 0.5 * S, (py + pyN) * 0.5 + 0.34, fz + 0.03, 0, 0, rAng, 0.068, rLen, 0.068);
            batch.push('fRail', sg.cyl6, this._matCache.wood, false, false,
              (wx + wxN) * 0.5 * S, (py + pyN) * 0.5 + 0.62, fz + 0.03, 0, 0, rAng, 0.068, rLen, 0.068);
          }
        }
      }
      // Cut Douglas fir tree stumps
      for (let sx = base + 280; sx < base + secLen; sx += 640) {
        if (isOverChasm(sx)) continue;
        const sz = -2.4 - Math.abs(Math.cos(sx * 0.023)) * 2.8;
        const sy = -getDirtHeight(sx) * S + (-sz - 1.75) * 0.09;
        const sr = 0.22 + Math.abs(Math.sin(sx * 0.037)) * 0.14;
        const sh = 0.38 + Math.abs(Math.cos(sx * 0.019)) * 0.24;
        batch.push('stump', sg.cyl8, this._matCache.trunk, false, true,
          sx * S, sy + sh * 0.45, sz, 0, 0, 0, sr * 2.0, sh, sr * 2.0);
        batch.push('stumpTop', sg.cyl8, this._matCache.stumpTop, false, false,
          sx * S, sy + sh * 0.90, sz, 0, 0, 0, sr * 1.68, 0.02, sr * 1.68);
      }
      // Fallen mossy cedar logs
      for (let lx = base + 380; lx < base + secLen; lx += 760) {
        if (isOverChasm(lx)) continue;
        const lz = -2.8 - Math.abs(Math.sin(lx * 0.017)) * 3.2;
        const ly = -getDirtHeight(lx) * S + (-lz - 1.75) * 0.09;
        const logLen = 2.4 + Math.abs(Math.cos(lx * 0.029)) * 1.8;
        batch.push('log', sg.cyl8, this._matCache.trunk, false, false,
          lx * S, ly + 0.10, lz, Math.sin(lx) * 0.08, Math.cos(lx) * 0.35, Math.PI * 0.5 + 0.06, 0.32, logLen, 0.32);
        batch.push('mossBox', sg.box, this._matCache.moss, false, false,
          lx * S, ly + 0.23, lz, 0, Math.cos(lx) * 0.35, 0, logLen * 0.65, 0.07, 0.18);
      }
    }

    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.label) {
        const sx = (f.x0 - 65) * S;
        const sy = -getDirtHeight(f.x0 - 65) * S;
        batch.push('wStr', sg.box, this._matCache.woodDark, false, false, sx, sy + 0.41, -1.25, 0, 0, 0, 0.06, 0.82, 0.06);
        const board = new THREE.Mesh(
          sg.box,
          new THREE.MeshBasicMaterial({ map: this._makeSignTexture(f.label, '#06b6d4', '#082f49', '#0e7490') })
        );
        board.scale.set(1.55, 0.36, 0.05);
        board.position.set(sx, sy + 0.92, -1.25);
        grp.add(board);
      }

      if (f.type === 'rocks') {
        // Staggered natural irregular faceted embedded boulders (NO uniform concrete speed-bump bars!)
        const slabs = getRockGardenSlabs(f);
        const spanF = Math.max(1, f.x1 - f.x0);
        const getEnv = (wx) => {
          const u = (wx - f.x0) / spanF;
          return smoothstep(Math.min(1, Math.min(u * 8, (1 - u) * 8)));
        };
        const rMats = isCanyon
          ? [this._matCache.canyonRed, this._matCache.canyonOchre, this._matCache.canyonDark]
          : [this._matCache.rockA, this._matCache.rockB];
        const rKeys = isCanyon ? ['rgCR', 'rgCO', 'rgCD'] : ['rgGA', 'rgGB'];

        for (let j = 0; j < slabs.length; j++) {
          const sl = slabs[j];
          const midX = (sl.x0 + sl.x1) * 0.5;
          const spanM = Math.max(0.32, (sl.x1 - sl.x0) * S);
          const bedMid = getDirtHeight(midX) + evalRockGardenHeight(f, midX);
          const topH = (sl.hL + sl.hR) * 0.5 * getEnv(midX) * S;
          const yTopM = -(bedMid * S) + topH;
          const zCount = 3 + (j % 2);
          for (let zi = 0; zi < zCount; zi++) {
            const zFrac = (zi / Math.max(1, zCount - 1)) * 2 - 1;
            const jSeed = j * 7.3 + zi * 3.1;
            const bz = zFrac * 0.66 + Math.sin(jSeed) * 0.14;
            const bx = midX * S + Math.cos(jSeed * 1.4) * spanM * 0.16;
            const rLen = spanM * (0.48 + Math.abs(Math.sin(jSeed * 1.9)) * 0.30);
            const rWid = (0.36 + Math.abs(Math.cos(jSeed * 1.1)) * 0.24);
            const rH = Math.max(0.14, topH * 1.65 + 0.18);
            const mIdx = (sl.tone + zi) % rMats.length;
            batch.push(rKeys[mIdx], sg.dodeca, rMats[mIdx], true, true,
              bx, yTopM - rH * 0.42, bz,
              Math.sin(jSeed) * 0.12, jSeed * 0.7, Math.cos(jSeed * 1.3) * 0.08,
              rLen * 0.68, rH * 0.64, rWid * 0.85);
          }
          // Trailside apron cobbles blending rock garden naturally into dirt shoulders
          for (let si = -1; si <= 1; si += 2) {
            const cr = 0.14 + ((j + (si > 0 ? 1 : 0)) % 3) * 0.05;
            const cmIdx = (sl.tone + (si > 0 ? 1 : 0)) % rMats.length;
            batch.push(rKeys[cmIdx], sg.dodeca, rMats[cmIdx], false, true,
              midX * S + Math.sin(j * 3.1 + si) * 0.22, -(bedMid * S) + cr * 0.14, si * (0.94 + Math.abs(Math.cos(j)) * 0.18),
              Math.sin(j) * 0.2, j * 0.8, Math.cos(j) * 0.2, cr * 1.38, cr * 0.58, cr * 1.08);
          }
          if (!isCanyon && j % 2 === 0) {
            batch.push('mossSph', sg.sphere, this._matCache.moss, false, false,
              midX * S - 0.18, -(bedMid * S) + 0.02, 0.88, 0, 0, 0, 0.16, 0.045, 0.10);
          }
        }
      } else if (f.type === 'chatter') {
        // Braking bumps are sculpted right into the dirt ribbon — scatter only subtle trailside pebbles off the main tread
        const pebMat = isCanyon ? this._matCache.canyonRed : this._matCache.rockA;
        const pebKey = isCanyon ? 'cPeb' : 'bRockA';
        for (let rx = f.x0 + 55; rx < f.x1 - 40; rx += 165) {
          const sideZ = (Math.round(rx) % 2 === 0 ? 1 : -1) * 0.94;
          batch.push(pebKey, sg.dodeca, pebMat, false, false,
            rx * S, -getDirtHeight(rx) * S + 0.015, sideZ, 0.2, rx * 0.03, 0.1, 0.10, 0.045, 0.085);
        }
      } else if (f.type === 'coaster' && f.throughTrees) {
        if (f.signLabel) {
          const sx = (f.x0 - 65) * S, sy = -getDirtHeight(f.x0 - 65) * S;
          batch.push('wStr', sg.box, this._matCache.woodDark, false, false, sx, sy + 0.42, -1.25, 0, 0, 0, 0.06, 0.85, 0.06);
          const board = new THREE.Mesh(
            sg.box,
            new THREE.MeshBasicMaterial({ map: this._makeSignTexture(f.signLabel, '#f59e0b', '#18181b', '#451a03') })
          );
          board.scale.set(1.7, 0.36, 0.05);
          board.position.set(sx, sy + 0.94, -1.25);
          grp.add(board);
        }
        for (let tx = f.x0 - 120; tx <= f.x1 + 120; tx += 210) {
          this._addPine3D(batch, tx * S, -getDirtHeight(tx) * S, -2.5, 8.2 + Math.abs(Math.sin(tx * 0.02)) * 2.2, 2.5, false);
        }
        for (let tx = f.x0 + 120; tx <= f.x1 - 80; tx += 480) {
          this._addPine3D(batch, tx * S, -getDirtHeight(tx) * S, 2.9, 8.8, 2.6, true);
        }
        this._addWoodDeck3D(batch, f.x0, f.x1, true, isCanyon);
      } else if (f.type === 'coaster' || f.type === 'huckFlat' || f.type === 'stairSet' || f.type === 'drop') {
        this._addWoodDeck3D(batch, f.x0, f.x1, true, isCanyon);
      } else if (f.type === 'bridge' || f.type === 'tabletop' || f.type === 'kicker') {
        this._addWoodDeck3D(batch, f.x0, f.x1, false, isCanyon);
      } else if (f.type === 'loop') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry((f.radius || 185) * S, 0.14, 8, 32),
          this._matCache.wood
        );
        ring.userData.ownGeo = true;
        ring.position.set((f.cx || (f.x0 + f.x1) * 0.5) * S, -((f.cy || getDirtHeight(f.x0)) - (f.radius || 185)) * S, 0);
        grp.add(ring);
      }
    }

    for (let m = 25; m * PX_PER_METER <= secLen; m += 25) {
      const mx = base + m * PX_PER_METER;
      const my = -getDirtHeight(mx) * S;
      const distM = Math.max(0, Math.round((mx - (typeof startXRef === 'number' ? startXRef : 120)) / PX_PER_METER));
      if (distM <= 0) continue;
      batch.push('mPost', sg.cyl6, this._matCache.metalPost, false, false, mx * S, my + 0.32, -1.22, 0, 0, 0, 0.05, 0.65, 0.05);
      const plate = new THREE.Mesh(
        sg.box,
        new THREE.MeshBasicMaterial({ map: this._makeSignTexture(`${distM} m`, '#1e293b', '#f8fafc', '#ef4444') })
      );
      plate.scale.set(0.56, 0.24, 0.03);
      plate.position.set(mx * S, my + 0.68, -1.22);
      grp.add(plate);
    }

    batch.flushInto(grp);

    // RIGHT-SIDE (+Z) SCENERY FOR CHASE & FIRST PERSON VIEWS!
    // Automatically hidden in Side / Close-Up / Fork Cam so it NEVER blocks the side camera!
    const rightGrp = new THREE.Group();
    const rBatch = this._createBatcher();
    const rightYAt = (wx, rz) => {
      const baseH = -getDirtHeight(wx) * S;
      const slopeLift = rz > 1.95 ? ((rz - 1.95) * 0.095) : 0;
      return baseH + slopeLift;
    };
    if (isCanyon) {
      // Dramatic right-side canyon walls framing Chase & FPV (hidden in Side Cam!)
      for (let tx = base + 150; tx < base + secLen; tx += 460) {
        if (isOverChasm(tx)) continue;
        const hash = Math.cos(tx * 0.037 + secIdx * 2.1);
        const rz = 3.8 + Math.abs(Math.sin(tx * 0.019 + secIdx)) * 5.8;
        const h = 2.6 + Math.abs(Math.cos(tx * 0.015)) * 2.8;
        const w = 1.6 + Math.abs(Math.sin(tx * 0.029)) * 1.6;
        this._addCanyonSpire3D(rBatch, (tx + hash * 45) * S, rightYAt(tx, rz), rz, h, w, false);
      }
      for (let tx = base + 180; tx < base + secLen; tx += 760) {
        const rz = 11.4 + Math.abs(Math.cos(tx * 0.017 + secIdx)) * 4.6;
        const h = 4.4 + Math.abs(Math.sin(tx * 0.021)) * 3.0;
        const w = 2.4 + Math.abs(Math.cos(tx * 0.027)) * 1.8;
        this._addCanyonSpire3D(rBatch, tx * S, rightYAt(tx, rz), rz, h, w, false);
      }
      for (let gx = base + 180; gx < base + secLen; gx += 320) {
        if (isOverChasm(gx)) continue;
        const bz = 2.2 + Math.abs(Math.sin(gx * 0.023 + secIdx)) * 3.4;
        this._addDesertFlora3D(rBatch, gx * S, rightYAt(gx, bz), bz, 0.85 + Math.abs(Math.cos(gx)) * 0.35);
      }
    } else {
      // Near & midground right-side Douglas fir pines (+Z = +3.1 to +10.2, lush solid multi-tone foliage!)
      for (let tx = base + 110; tx < base + secLen; tx += 220) {
        if (isOverChasm(tx)) continue;
        const hash = Math.cos(tx * 0.037 + secIdx * 2.1);
        const rz = 3.1 + Math.abs(Math.sin(tx * 0.019 + secIdx)) * 6.8;
        const h = 5.2 + Math.abs(Math.cos(tx * 0.015)) * 4.2;
        const cw = 2.0 + Math.abs(Math.sin(tx * 0.029)) * 1.1;
        this._addPine3D(rBatch, (tx + hash * 45) * S, rightYAt(tx, rz), rz, h, cw, false, true);
      }
      // Outer right-side ridge pines (+Z = +11.2 to +16.5)
      for (let tx = base + 90; tx < base + secLen; tx += 360) {
        const rz = 11.2 + Math.abs(Math.cos(tx * 0.017 + secIdx)) * 5.2;
        const h = 6.4 + Math.abs(Math.sin(tx * 0.021)) * 3.4;
        this._addPine3D(rBatch, tx * S, rightYAt(tx, rz), rz, h, 2.6, false, true);
      }
      // Right-side trailside split-rail cedar safety fencing along +Z = +1.80
      for (let fx = base + 560; fx < base + secLen - 360; fx += 980) {
        if (isOverChasm(fx) || isOverChasm(fx + 520)) continue;
        const fz = 1.80;
        const posts = 4;
        const spacing = 1.65;
        for (let pi = 0; pi < posts; pi++) {
          const wx = fx + pi * (spacing / S);
          const py = -getDirtHeight(wx) * S + 0.02;
          rBatch.push('rfPost', sg.cyl6, this._matCache.woodDark, false, false,
            wx * S, py + 0.36, fz, 0, 0, 0, 0.114, 0.78, 0.114);
          if (pi < posts - 1) {
            const wxN = fx + (pi + 1) * (spacing / S);
            const pyN = -getDirtHeight(wxN) * S + 0.02;
            const dx = (wxN - wx) * S, dy = pyN - py;
            const rLen = Math.hypot(dx, dy) + 0.08;
            const rAng = Math.atan2(dy, dx) + Math.PI * 0.5;
            rBatch.push('rfRail', sg.cyl6, this._matCache.wood, false, false,
              (wx + wxN) * 0.5 * S, (py + pyN) * 0.5 + 0.34, fz - 0.03, 0, 0, rAng, 0.068, rLen, 0.068);
            rBatch.push('rfRail', sg.cyl6, this._matCache.wood, false, false,
              (wx + wxN) * 0.5 * S, (py + pyN) * 0.5 + 0.62, fz - 0.03, 0, 0, rAng, 0.068, rLen, 0.068);
          }
        }
      }
      // Right-side mossy boulders, bushes & stumps
      for (let bx = base + 190; bx < base + secLen; bx += 340) {
        if (isOverChasm(bx)) continue;
        const bz = 2.4 + Math.abs(Math.sin(bx * 0.023 + secIdx)) * 3.8;
        const by = rightYAt(bx, bz);
        const br = 0.25 + Math.abs(Math.cos(bx * 0.039)) * 0.30;
        const isA = Math.round(bx) % 2 === 0;
        rBatch.push(isA ? 'rRockA' : 'rRockB', sg.dodeca, isA ? this._matCache.rockA : this._matCache.rockB, false, true,
          bx * S, by + br * 0.20, bz, Math.sin(bx) * 0.25, bx * 0.02, Math.cos(bx) * 0.2, br * 1.35, br * 0.68, br * 1.05);
        if (Math.round(bx) % 3 === 0) {
          for (let bi = 0; bi < 3; bi++) {
            const rLobe = br * (0.92 - bi * 0.14);
            rBatch.push(bi % 2 === 0 ? 'rBushD' : 'rBushM', sg.dodeca, bi % 2 === 0 ? this._matCache.pineDark : this._matCache.pineMid, false, false,
              bx * S + br * 1.5 + (bi - 1) * br * 0.8, by + br * 0.26 + (bi === 1 ? br * 0.24 : 0), bz + 0.35 + (bi - 1) * 0.12,
              0, 0, 0, rLobe * 1.25, rLobe * 0.72, rLobe * 1.05);
          }
        }
      }
      for (let sx = base + 340; sx < base + secLen; sx += 720) {
        if (isOverChasm(sx)) continue;
        const sz = 2.7 + Math.abs(Math.sin(sx * 0.029)) * 3.0;
        const sy = rightYAt(sx, sz);
        const sr = 0.22 + Math.abs(Math.cos(sx * 0.031)) * 0.14;
        const sh = 0.38 + Math.abs(Math.sin(sx * 0.021)) * 0.24;
        rBatch.push('rStump', sg.cyl8, this._matCache.trunk, false, true, sx * S, sy + sh * 0.45, sz, 0, 0, 0, sr * 2.0, sh, sr * 2.0);
        rBatch.push('rStumpT', sg.cyl8, this._matCache.stumpTop, false, false, sx * S, sy + sh * 0.90, sz, 0, 0, 0, sr * 1.68, 0.02, sr * 1.68);
      }
    }
    rBatch.flushInto(rightGrp);
    const curMode = (typeof tuning !== 'undefined' && tuning.cameraMode) ? tuning.cameraMode : 'side';
    rightGrp.visible = (curMode === 'chase' || curMode === 'behind' || curMode === 'fpv');
    grp.userData.rightGrp = rightGrp;
    grp.add(rightGrp);

    return grp;
  },

  _disposeSection(grp) {
    if (!grp) return;
    grp.traverse((obj) => {
      if (obj.isMesh && obj.userData && obj.userData.ownGeo && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  },

  invalidateWorld() {
    if (!this.worldGroup) return;
    this._lastTerrainKey = '';
    this.sectionCache.forEach((grp) => {
      this._disposeSection(grp);
      this.worldGroup.remove(grp);
    });
    this.sectionCache.clear();
  },

  _syncLighting(pal, bike, cam, timeSec) {
    if (!pal || !this.scene) return;
    const tod = tuning.timeOfDay;
    const isCanyon = (tuning.difficulty === 'black_extreme');
    const envKey = `${tod}:${isCanyon ? 'canyon' : 'pnw'}`;
    this._windUniforms.uTime.value = timeSec || 0;
    const u = this.skyMesh.material.uniforms;
    if (u && u.uTime) u.uTime.value = timeSec || 0;
    if (this._lastTod !== envKey) {
      this._lastTod = envKey;
      if (isCanyon && !pal.isNight) {
        const cTop = tod === 'sunset' ? '#281b48' : tod === 'sunrise' ? '#262554' : tod === 'noon' ? '#155094' : '#1b4f8a';
        const cMid = tod === 'sunset' ? '#c44a3b' : tod === 'sunrise' ? '#c96254' : tod === 'noon' ? '#9ab9cc' : '#c88962';
        const cBot = tod === 'sunset' ? '#f59b4c' : tod === 'sunrise' ? '#f0a868' : tod === 'noon' ? '#dfb48c' : '#e5b384';
        const cSun = tod === 'noon' ? '#fff4d4' : '#ffe4a8';
        u.uTop.value.set(cTop);
        u.uMid.value.set(cMid);
        u.uBot.value.set(cBot);
        if (u.uSunCol) u.uSunCol.value.set(cSun);
        if (u.uIsNight) u.uIsNight.value = 0.0;
        this.scene.fog.color.set(tod === 'sunset' ? '#bd6348' : '#c98c63');
        this.scene.fog.density = 0.0072;
        this.sunDisc.material.color.set(cSun);
        if (this._postMat) {
          this._postMat.uniforms.uWarmth.value = (tod === 'sunset' || tod === 'sunrise') ? 0.68 : 0.42;
          this._postMat.uniforms.uExposure.value = 1.05;
        }
        this.hemiLight.color.set(0xd8ecff);
        this.hemiLight.groundColor.set(0x824020);
        this.hemiLight.intensity = 0.74;
        this.sunLight.intensity = (tod === 'sunset' || tod === 'sunrise') ? 1.56 : 1.72;
        this.sunLight.color.set(tod === 'sunset' || tod === 'sunrise' ? 0xffc688 : 0xffdfa8);
      } else {
        u.uTop.value.set(pal.skyTop);
        u.uMid.value.set(pal.skyMid);
        u.uBot.value.set(pal.skyBot);
        if (u.uSunCol) u.uSunCol.value.set(pal.sunColor || '#fff5cc');
        if (u.uIsNight) u.uIsNight.value = pal.isNight ? 1.0 : 0.0;
        this.scene.fog.color.set(pal.skyMid);
        this.scene.fog.density = pal.isNight ? 0.020 : 0.009;
        this.sunDisc.material.color.set(pal.sunColor || '#fff5cc');
        if (this._postMat) {
          this._postMat.uniforms.uWarmth.value = (tod === 'sunset' || tod === 'sunrise') ? 0.72 : 0.0;
          this._postMat.uniforms.uExposure.value = pal.isNight ? 0.94 : 1.04;
        }
        this.hemiLight.color.set(0xdbeafe);
        this.hemiLight.groundColor.set(0x2e2418);
        if (pal.isNight) {
          this.hemiLight.intensity = 0.28;
          this.sunLight.intensity = 0.44;
          this.sunLight.color.set(0x93c5fd);
        } else if (tod === 'sunset' || tod === 'sunrise') {
          this.hemiLight.intensity = 0.65;
          this.sunLight.intensity = 1.40;
          this.sunLight.color.set(0xffc994);
        } else {
          this.hemiLight.intensity = 0.78;
          this.sunLight.intensity = 1.55;
          this.sunLight.color.set(0xfff1d0);
        }
      }
      if (this.mountainGroup) this.mountainGroup.visible = !isCanyon;
      if (this.canyonMountainGroup) this.canyonMountainGroup.visible = isCanyon;
      // Dynamically swap the 1024x512 multi-zone terrain atlas between PNW Forest & Red-Rock Canyons!
      if (this.terrainMesh && this._terrainTexPNW && this._terrainTexCanyon) {
        const wantMap = isCanyon ? this._terrainTexCanyon : this._terrainTexPNW;
        const wantBump = isCanyon ? this._terrainBumpCanyon : this._terrainBumpPNW;
        if (this.terrainMesh.material.map !== wantMap) {
          this.terrainMesh.material.map = wantMap;
          this.terrainMesh.material.bumpMap = wantBump;
          this.terrainMesh.material.needsUpdate = true;
        }
      }
    }

    const cxM = (cam.focusX || (bike ? bike.cx : 0)) * this.S;
    const cyM = -(cam.focusY || (bike ? bike.cy : 0)) * this.S;
    this.skyMesh.position.set(cxM, cyM, 0);
    // Seamless 110m-periodic parallax wrapping so alpine peaks / red-rock mesas never end!
    const mTile = 110;
    const mWrapX = (((cxM * 0.14) % mTile) + mTile) % mTile - mTile * 0.5;
    this.mountainGroup.position.set(cxM - mWrapX, cyM * 0.30 - 1.2, 0);
    if (this.canyonMountainGroup) {
      this.canyonMountainGroup.position.copy(this.mountainGroup.position);
    }
    this.sunDisc.position.set(cxM + 32, cyM + 22, -62);
    if (this.cloudGroup) {
      this.cloudGroup.position.set(cxM * 0.92 + ((timeSec || 0) * 0.22) % 30, cyM * 0.45, 0);
    }
    const isMobileNow = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
    if (this._sunbeamGroup) {
      this._sunbeamGroup.visible = !pal.isNight && !isMobileNow && (this._qualityLevel === 'high');
      const bWrap = (((cxM * 0.55) % 16.8) + 16.8) % 16.8;
      this._sunbeamGroup.position.set(cxM - bWrap + 4.0, cyM * 0.5 + 1.0, 0);
    }
    if (this._dustPoints && this._dustBase) {
      this._dustPoints.visible = !pal.isNight && (this._qualityLevel !== 'low');
      this._dustPoints.material.color.set(isCanyon ? 0xf5b982 : (tod === 'sunset' || tod === 'sunrise' ? 0xffd199 : 0xfff5d6));
      if (this._dustPoints.visible) {
        const t = timeSec || 0;
        const dPos = this._dustPoints.geometry.attributes.position.array;
        const base = this._dustBase;
        const wrapW = 26;
        for (let i = 0; i < base.length; i += 3) {
          const bx = base[i], by = base[i + 1], bz = base[i + 2];
          const relX = (((bx - cxM * 0.85 + t * 0.28) % wrapW) + wrapW) % wrapW - wrapW * 0.5;
          dPos[i]     = cxM + relX;
          dPos[i + 1] = cyM + by + Math.sin(t * 0.65 + i * 0.7) * 0.35;
          dPos[i + 2] = bz;
        }
        this._dustPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    const bx = bike ? bike.cx * this.S : cxM;
    const by = bike ? -bike.cy * this.S : cyM;
    this.sunLight.position.set(bx - 10, by + 18, 16);
    this.sunLight.target.position.set(bx + 2, by, 0);

    if (pal.isNight && bike) {
      const barW = localToWorld(bike, bike.front.mountX, bike.front.mountY - 6);
      this.headlight.intensity = 5.5;
      this.headlight.position.set(barW.x * this.S, -barW.y * this.S, 0);
      this.headlight.target.position.set(barW.x * this.S + Math.cos(bike.ca) * 9, -barW.y * this.S - Math.sin(bike.ca) * 9, 0);
    } else {
      this.headlight.intensity = 0;
    }
  },

  applyQuality(level = 'high') {
    const q = (level === 'low' || level === 'medium' || level === 'high') ? level : 'high';
    const isMobile = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
    this._qualityLevel = q;
    // Direct render on Low, Medium, and Mobile (skips full-res offscreen FBO + bloom pass for huge FPS gain!)
    this._usePost = !isMobile && (q === 'high');
    this.particleLimit = isMobile
      ? (q === 'low' ? 24 : 52)
      : (q === 'low' ? 45 : q === 'medium' ? 110 : this.particleMax);
    if (!this.renderer) return;

    const shadowsOn = (q !== 'low');
    this.renderer.shadowMap.enabled = shadowsOn;
    if (this.sunLight) {
      this.sunLight.castShadow = shadowsOn;
      const wantSz = isMobile ? (q === 'high' ? 768 : 512) : (q === 'high' ? 2048 : 768);
      if (this.sunLight.shadow.mapSize.x !== wantSz) {
        this.sunLight.shadow.mapSize.set(wantSz, wantSz);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
    if (this._sunbeamGroup) this._sunbeamGroup.visible = !isMobile && (q === 'high');
    if (this._dustPoints) {
      this._dustPoints.visible = (q !== 'low');
      if (this._dustPoints.material) {
        this._dustPoints.material.opacity = q === 'high' ? 0.45 : 0.22;
      }
    }
    const maxDpr = isMobile
      ? (q === 'low' ? 0.70 : q === 'medium' ? 0.85 : 1.0)
      : (q === 'low' ? 0.72 : q === 'medium' ? 0.95 : 1.25);
    this.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, maxDpr));
  },

  resize(viewW, viewH, dpr = 1) {
    if (!this.renderer || !this.camera) return;
    const q = this._qualityLevel || (typeof gameSettings !== 'undefined' ? gameSettings.quality : 'high');
    const isMobile = (typeof gameSettings !== 'undefined' && gameSettings.platformMode === 'mobile');
    const maxDpr = isMobile
      ? (q === 'low' ? 0.70 : q === 'medium' ? 0.85 : 1.0)
      : (q === 'low' ? 0.72 : q === 'medium' ? 0.95 : 1.25);
    const effDpr = Math.min(dpr, maxDpr);
    this.renderer.setPixelRatio(effDpr);
    this.renderer.setSize(viewW, viewH, false);
    this.camera.aspect = viewW / Math.max(1, viewH);
    this.camera.updateProjectionMatrix();
    if (this._postRT) {
      this._postRT.setSize(Math.max(2, Math.floor(viewW * effDpr)), Math.max(2, Math.floor(viewH * effDpr)));
      this._postMat.uniforms.uRes.value.set(viewW * effDpr, viewH * effDpr);
    }
  },

  syncFrame(b, cam, timeSec, ragdollObj = null) {
    if (!this.active || !this.scene || !this.camera) return;
    const diffKey = `${tuning.difficulty}:${typeof runSeed === 'number' ? runSeed : 0}`;
    if (diffKey !== this._lastDiffKey) {
      this._lastDiffKey = diffKey;
      this.invalidateWorld();
    }

    const camMode = (typeof tuning !== 'undefined' && tuning.cameraMode) ? tuning.cameraMode : 'side';
    const visH = viewH / Math.max(0.25, cam.zoom || 1);
    const visW = viewW / Math.max(0.25, cam.zoom || 1);

    // Extend forward terrain & forest sections further ahead in Fork Cam, Chase & First Person views!
    const aheadExtra = (camMode === 'fpv' || camMode === 'chase' || camMode === 'behind' || camMode === 'fork') ? 6800 : 4600;
    const baseMinX = b ? Math.min(cam.x - 1900, b.cx - 1600) : (cam.x - 1900);
    const baseMaxX = b ? Math.max(cam.x + visW + aheadExtra, b.cx + aheadExtra + 1600) : (cam.x + visW + aheadExtra);
    this._updateTerrainRibbon(baseMinX, baseMaxX);

    const secLen = getSectionLen();
    const firstSec = Math.max(0, Math.floor((baseMinX + 300) / secLen));
    const lastSec = Math.floor((baseMaxX - 1200) / secLen);
    for (let s = firstSec; s <= lastSec; s++) {
      if (!this.sectionCache.has(s)) {
        const grp = this._buildSection(s);
        this.sectionCache.set(s, grp);
        this.worldGroup.add(grp);
      }
    }
    const showRightScenery = (camMode === 'chase' || camMode === 'behind' || camMode === 'fpv');
    this.sectionCache.forEach((grp, s) => {
      if (s < firstSec - 1 || s > lastSec + 1) {
        this._disposeSection(grp);
        this.worldGroup.remove(grp);
        this.sectionCache.delete(s);
      } else if (grp.userData && grp.userData.rightGrp) {
        grp.userData.rightGrp.visible = showRightScenery;
      }
    });

    // Build & update bike + rider BEFORE camera placement so attached Fork Cam & FPV read exact frame transforms!
    if (b && typeof Bike3DBuilder !== 'undefined') {
      const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(tuning.bikeModel) : null;
      const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(tuning.bikeModel) : null;
      const appKey = (typeof getBikeAppearanceKey === 'function') ? getBikeAppearanceKey(tuning.bikeModel) : 'stock';
      const wantKey = `${tuning.bikeModel}|${forkSpec ? forkSpec.id : ''}|${shockSpec ? shockSpec.id : ''}|${appKey}`;
      if (!this.bikeRig || this.bikeRig.key !== wantKey) {
        if (this.bikeRig) {
          this.scene.remove(this.bikeRig.root);
          this.scene.remove(this.bikeRig.riderGroup);
          this.scene.remove(this.bikeRig.detachedGroup);
        }
        this.bikeRig = Bike3DBuilder.buildBikeRig(tuning.bikeModel, forkSpec, shockSpec, b);
        this.scene.add(this.bikeRig.root);
        this.scene.add(this.bikeRig.riderGroup);
        this.scene.add(this.bikeRig.detachedGroup);
      }
      Bike3DBuilder.updateBikeRig(this.bikeRig, b);
      if (ragdollObj) {
        Bike3DBuilder.updateRagdollRig(this.bikeRig, ragdollObj);
      } else {
        Bike3DBuilder.updateRiderRig(this.bikeRig, b, tuning.showRider);
      }

      // In Experimental First Person (FPV), hide head/neck/torso/upper-arms/elbows so nothing blocks the helmet lens while keeping gloved hands on the bars!
      if (this.bikeRig.rider) {
        const rd = this.bikeRig.rider;
        const hideUpper = (camMode === 'fpv' && !ragdollObj);
        const upperParts = [rd.head, rd.neck, rd.torso, rd.stripe, rd.pack, rd.hipJ, rd.shL, rd.shR, rd.uaL, rd.uaR, rd.elL, rd.elR];
        for (let i = 0; i < upperParts.length; i++) {
          if (upperParts[i]) upperParts[i].visible = !hideUpper;
        }
      }
      this.bikeRig.root.updateMatrixWorld(true);
    }

    // Position 3D Camera according to active cameraMode: 'side' | 'closeup' | 'fork' | 'fpv'
    let wantFov = this.CAMERA_25D.fovDeg;
    let wantNear = 0.2;

    if (b && this.bikeRig && camMode !== 'side') {
      const g = this.bikeRig.glbV10 || this.bikeRig.glbCommencal || this.bikeRig.glbCoop33 ||
        this.bikeRig.glbTyee || this.bikeRig.glbCapra || this.bikeRig.glbMetaSx ||
        this.bikeRig.glbCoop || this.bikeRig.glbTrickshot || this.bikeRig.glbCityOne ||
        this.bikeRig.glbMonster || this.bikeRig.glbHabit3 || this.bikeRig.glbNomad ||
        this.bikeRig.glbGrimDonut || this.bikeRig.glbSender || this.bikeRig.glbTorque || this.bikeRig.glbTues;
      const bbX = g ? g.bbWX : -0.18;
      const bbY = g ? g.bbWY : -0.26;
      const htTopX = g ? g.htTopWX : (b.front.mountX * this.S);
      const htTopY = g ? g.htTopWY : (-b.front.mountY * this.S);
      const htBotX = g ? g.htBotWX : (b.front.mountX * this.S + 0.05);
      const htBotY = g ? g.htBotWY : (-b.front.mountY * this.S - 0.14);
      const barX = g ? g.barWX : (b.front.mountX * this.S - 0.04);
      const barY = g ? g.barWY : (-b.front.mountY * this.S + 0.16);
      const fAxX = g ? g.restFX : (b.front.mountX + b.front.dirX * b.front.restLen) * this.S;
      const fAxY = g ? g.restFY : -(b.front.mountY + b.front.dirY * b.front.restLen) * this.S;

      if (camMode === 'closeup') {
        // Pulled back comfortably & speed-locked dead-center onto the bike so it NEVER falls behind at any speed!
        wantFov = 38;
        wantNear = 0.08;
        const bx = b.cx * this.S;
        const by = -b.cy * this.S;
        const leadX = Math.max(0.04, Math.min(0.20, (b.cvx || 0) * this.S * 0.022));
        if (this._cuY === undefined || Math.abs(this._cuY - by) > 6) {
          this._cuY = by;
        } else {
          this._cuY += (by - this._cuY) * 0.65;
        }
        this.camera.up.set(0, 1, 0);
        this.camera.position.set(bx + leadX - 0.18, this._cuY + 0.44, 4.45);
        this.camera.lookAt(bx + leadX, this._cuY + 0.06, 0);
      } else if (camMode === 'fork') {
        // Downtube-mounted wide action cam pulled cleanly back to show the ENTIRE fork (upper crown to front axle + tire!)
        wantFov = 66;
        wantNear = 0.04;
        const dtX = bbX * 0.72 + htBotX * 0.28;
        const dtY = bbY * 0.65 + htBotY * 0.35;
        const pCam = this._vA.set(dtX - 0.14, dtY + 0.10, 0.74);
        const pLook = this._vB.set(
          htTopX * 0.36 + fAxX * 0.64 + 0.03,
          htTopY * 0.40 + fAxY * 0.60 - 0.04,
          0.0
        );
        this.bikeRig.root.localToWorld(pCam);
        this.bikeRig.root.localToWorld(pLook);

        const ca = -b.ca;
        const ux = -Math.sin(ca) * 0.68;
        const uy = Math.cos(ca) * 0.68 + 0.32;
        const uLen = Math.hypot(ux, uy) || 1;
        this.camera.up.set(ux / uLen, uy / uLen, 0);
        this.camera.position.copy(pCam);
        this.camera.lookAt(pLook);
      } else if (camMode === 'chase' || camMode === 'behind') {
        // 3rd-Person Chase Cam: pulled back comfortably & smoothly zooms out with speed (High-Air W/S pitch + A/D whip!)
        wantNear = 0.08;
        const bx = b.cx * this.S;
        const by = -b.cy * this.S;
        const spd = Math.hypot(b.cvx || 0, b.cvy || 0);
        const targetZoom = Math.max(0, Math.min(1, (spd - 160) / 880));
        if (this._chaseZoom === undefined) this._chaseZoom = targetZoom;
        else this._chaseZoom += (targetZoom - this._chaseZoom) * 0.08;

        const distBack = 3.45 + this._chaseZoom * 1.85;
        const camHeight = 1.56 + this._chaseZoom * 0.44;
        const lookAhead = 5.20 + this._chaseZoom * 1.80;
        wantFov = 68 + this._chaseZoom * 11;

        if (this._bhY === undefined || Math.abs(this._bhY - by) > 6) {
          this._bhY = by;
        } else {
          this._bhY += (by - this._bhY) * 0.28;
        }
        const pCam = this._vA.set(bx - distBack, this._bhY + camHeight, 0.0);
        let lookY = this._bhY + 0.22;
        if (typeof getTerrainHeight === 'function') {
          const aheadGroundY = -getTerrainHeight(b.cx + 520) * this.S;
          lookY = lookY * 0.58 + (aheadGroundY + 0.55) * 0.42;
        }
        if (this._bhLookY === undefined || Math.abs(this._bhLookY - lookY) > 4) {
          this._bhLookY = lookY;
        } else {
          this._bhLookY += (lookY - this._bhLookY) * 0.24;
        }
        const pLook = this._vB.set(bx + lookAhead, this._bhLookY, 0.0);
        const trickWhip = (b.trick && b.trick.active === 'whip')
          ? (b.trick.whipDir || 1) * Math.sin(Math.max(0, Math.min(1, b.trick.t)) * Math.PI) * 1.18
          : 0;
        const effWhip = Math.max(-1.34, Math.min(1.34, (b.whipAngle || 0) + trickWhip));
        const whipTilt = -effWhip * 0.09;
        this.camera.up.set(0, Math.cos(whipTilt), Math.sin(whipTilt));
        this.camera.position.copy(pCam);
        this.camera.lookAt(pLook);
      } else if (camMode === 'fpv') {
        // First Person (Helmet POV): continuous bike-pitched up vector for gimbal-free 360° flips!
        wantFov = 78;
        wantNear = 0.04;
        if (ragdollObj && ragdollObj.nodes && ragdollObj.nodes[0]) {
          const h = ragdollObj.nodes[0];
          const hx = h.x * this.S, hy = -h.y * this.S;
          this.camera.up.set(0, 1, 0);
          this.camera.position.set(hx - 1.6, hy + 0.75, 1.35);
          this.camera.lookAt(hx + 0.5, hy, 0);
        } else {
          const ca = -b.ca;
          const cosA = Math.cos(ca), sinA = Math.sin(ca);
          const bx = b.cx * this.S, by = -b.cy * this.S;
          const pEye = this._vA.set(
            bx + (barX - 0.48) * cosA - (barY + 0.36) * sinA,
            by + (barX - 0.48) * sinA + (barY + 0.36) * cosA,
            0
          );
          const pureLookX = bx + (barX + 2.80) * cosA - (barY - 0.78) * sinA;
          const pureLookY = by + (barX + 2.80) * sinA + (barY - 0.78) * cosA;
          const pLook = this._vB.set(pureLookX, pureLookY, 0);

          // Blend gently toward terrain look-ahead ONLY when upright; during steep pitch/flips rotate rigidly with the helmet!
          const upright = Math.max(0, Math.min(1, (cosA - 0.55) / 0.35));
          let uprightLookY = pureLookY;
          if (typeof getTerrainHeight === 'function') {
            const aheadGroundY = -getTerrainHeight(b.cx + 480) * this.S;
            uprightLookY = pureLookY * 0.70 + (aheadGroundY + 0.42) * 0.30;
          }
          if (this._fpvLookY === undefined || Math.abs(this._fpvLookY - uprightLookY) > 4 || upright < 0.05) {
            this._fpvLookY = uprightLookY;
          } else {
            this._fpvLookY += (uprightLookY - this._fpvLookY) * 0.32;
          }
          pLook.y = pureLookY * (1 - upright) + this._fpvLookY * upright;

          const trickWhip = (b.trick && b.trick.active === 'whip')
            ? (b.trick.whipDir || 1) * Math.sin(Math.max(0, Math.min(1, b.trick.t)) * Math.PI) * 1.18
            : 0;
          const effWhip = Math.max(-1.34, Math.min(1.34, (b.whipAngle || 0) + trickWhip));
          const whipTilt = -effWhip * 0.14;
          const cosW = Math.cos(whipTilt), sinW = Math.sin(whipTilt);
          this.camera.up.set(-sinA * cosW, cosA * cosW, sinW);
          this.camera.position.copy(pEye);
          this.camera.lookAt(pLook);
        }
      }
    } else {
      // Classic Side 2.5D Camera
      const halfHM = (visH * this.S) * 0.5;
      const fovRad = (wantFov * Math.PI) / 180;
      const distZ = Math.max(5.2, Math.min(26.0, halfHM / Math.tan(fovRad * 0.5)));
      const targetX = (cam.x + visW * 0.5) * this.S;
      const targetY = -(cam.y + visH * 0.5) * this.S;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(targetX - 0.80, targetY + 0.88, distZ);
      this.camera.lookAt(targetX, targetY, 0);
    }

    if (Math.abs(this.camera.fov - wantFov) > 0.05 || Math.abs(this.camera.near - wantNear) > 0.005) {
      this.camera.fov = wantFov;
      this.camera.near = wantNear;
      this.camera.updateProjectionMatrix();
    }

    if (this.particleMesh && typeof particles !== 'undefined') {
      const lim = this.particleLimit || this.particleMax;
      const count = Math.min(lim, this.particleMax, particles.length);
      this.particleMesh.count = count;
      const colObj = this._colScratch || new THREE.Color();
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const sc = Math.max(0.25, ((p.size || 4) / 4.5) * Math.max(0, p.life / (p.maxLife || 0.5)));
        this._dummy.position.set(p.x * this.S, -p.y * this.S, (Math.sin(i * 1.9) * 0.18));
        this._dummy.scale.setScalar(sc);
        this._dummy.rotation.set(i * 0.3, i * 0.5, 0);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        colObj.set(p.color || '#a16207');
        this.particleMesh.setColorAt(i, colObj);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    const pal = (typeof TIME_PALETTES !== 'undefined' && TIME_PALETTES[tuning.timeOfDay]) || TIME_PALETTES.afternoon;
    this._syncLighting(pal, b, cam, timeSec);
  },

  render() {
    if (!this.active || !this.renderer || !this.scene || !this.camera) return;
    const usePost = (this._usePost !== false) && this._postRT && this._postScene && this._postCam;
    if (usePost) {
      this.renderer.setRenderTarget(this._postRT);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this._postScene, this._postCam);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
};

const Scene25DAdapter = Scene3DAdapter;
