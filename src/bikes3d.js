// =========================================================================
// 2.5D THREE.JS PHOTO-ACCURATE 3D BIKE, FORK, SHOCK, RIDER & RAGDOLL BUILDER
// - Correct DRIVE SIDE (+Z facing camera) vs BRAKE SIDE (-Z far side)
// - Smooth hydroformed swept CatmullRom 3D tubes (_buildHydroTube)
// - UV-mapped 1024x1024 multi-tone frame livery textures (ZERO Z-fighting!)
// - Exact Monster 400 stealth carbon / crimson red / acid-lime colorway
// - Muscular hydroformed oval-section rear triangles (no pipe cleaners!)
// - Bold properly-oriented downtube decals on BOTH sides (Ry(pi)*Rz(-ang))
// - Working coaxial peak-travel sag O-rings on forks & rear air shocks
// - Inverted Kashima Fox Float X2 on Commencal V5.2 + PRO10 on Tyee 6 AL
// - Verified basis-matrix forward horseshoe fork arch + smooth rounded rider
// =========================================================================
const Bike3DBuilder = {
  S: 0.01,
  UV_BOUNDS: { minX: -42, maxX: 54, minY: -74, maxY: 38 },
  _unitCyl: null,
  _ovalCyl: null,
  _unitSphere: null,
  _texCache: new Map(),
  _v10GlbPromise: null,
  _v10GlbScene: null,
  _v10GlbReady: false,
  _v10GlbError: null,
  _commencalGlbPromise: null,
  _commencalGlbScene: null,
  _commencalGlbReady: false,
  _commencalGlbError: null,
  _coop33GlbPromise: null,
  _coop33GlbScene: null,
  _coop33GlbReady: false,
  _coop33GlbError: null,
  _tyeeGlbPromise: null,
  _tyeeGlbScene: null,
  _tyeeGlbReady: false,
  _tyeeGlbError: null,
  _capraGlbPromise: null,
  _capraGlbScene: null,
  _capraGlbReady: false,
  _capraGlbError: null,
  _metaSxGlbPromise: null,
  _metaSxGlbScene: null,
  _metaSxGlbReady: false,
  _metaSxGlbError: null,
  _coopGlbPromise: null,
  _coopGlbScene: null,
  _coopGlbReady: false,
  _coopGlbError: null,
  _trickshotGlbPromise: null,
  _trickshotGlbScene: null,
  _trickshotGlbReady: false,
  _trickshotGlbError: null,
  _cityOneGlbPromise: null,
  _cityOneGlbScene: null,
  _cityOneGlbReady: false,
  _cityOneGlbError: null,
  _monsterGlbPromise: null,
  _monsterGlbScene: null,
  _monsterGlbReady: false,
  _monsterGlbError: null,
  _habit3GlbPromise: null,
  _habit3GlbScene: null,
  _habit3GlbReady: false,
  _habit3GlbError: null,
  _nomadGlbPromise: null,
  _nomadGlbScene: null,
  _nomadGlbReady: false,
  _nomadGlbError: null,
  _grimDonutGlbPromise: null,
  _grimDonutGlbScene: null,
  _grimDonutGlbReady: false,
  _grimDonutGlbError: null,
  _senderGlbPromise: null,
  _senderGlbScene: null,
  _senderGlbReady: false,
  _senderGlbError: null,
  _torqueGlbPromise: null,
  _torqueGlbScene: null,
  _torqueGlbReady: false,
  _torqueGlbError: null,
  _tuesGlbPromise: null,
  _tuesGlbScene: null,
  _tuesGlbReady: false,
  _tuesGlbError: null,
  _status2GlbPromise: null,
  _status2GlbScene: null,
  _status2GlbReady: false,
  _status2GlbError: null,
  _demo11GlbPromise: null,
  _demo11GlbScene: null,
  _demo11GlbReady: false,
  _demo11GlbError: null,
  _upVec: null,
  _zVec: null,
  _tmpA: null,
  _tmpB: null,
  _tmpDir: null,
  _tmpX: null,
  _tmpZ: null,
  _tmpMat: null,
  _tmpQuat: null,

  // Meter-precision 2D circle-circle intersection for closed-loop GLB 4-bar / PRO10 kinematics
  _solveCircle2D(p0, r0, p1, r1, side = 1) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const rawD = Math.hypot(dx, dy) || 1e-5;
    const minD = Math.abs(r0 - r1) + 1e-4;
    const maxD = r0 + r1 - 1e-4;
    const d = Math.max(minD, Math.min(maxD, rawD));
    const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
    const ux = dx / rawD;
    const uy = dy / rawD;
    return {
      x: p0.x + a * ux + side * (-uy * h),
      y: p0.y + a * uy + side * (ux * h)
    };
  },

  // Splits FrontTriangle saddle + upper dropper stanchion triangles so the dropper slams into the collar when standing!
  _setupGlbDropper(frontTriObj, cfg) {
    if (!frontTriObj || !frontTriObj.parent) return null;
    const parent = frontTriObj.parent;
    const saddleGrp = new THREE.Group();
    const stanchionAxis = new THREE.Group();
    stanchionAxis.position.set(cfg.colX, cfg.colY, 0);
    const axisAng = Math.atan2(cfg.uy, cfg.ux) - Math.PI * 0.5;
    stanchionAxis.rotation.z = axisAng;
    const stanchionUnrot = new THREE.Group();
    stanchionUnrot.rotation.z = -axisAng;
    const stanchionGrp = new THREE.Group();
    stanchionGrp.position.set(-cfg.colX, -cfg.colY, 0);
    stanchionUnrot.add(stanchionGrp);
    stanchionAxis.add(stanchionUnrot);

    const meshes = [];
    frontTriObj.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });

    const makeSub = (srcMesh, baseGeo, idxList) => {
      const g = baseGeo.clone();
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(idxList), 1));
      const sub = new THREE.Mesh(g, srcMesh.material);
      sub.castShadow = srcMesh.castShadow;
      sub.receiveShadow = srcMesh.receiveShadow;
      sub.frustumCulled = false;
      return sub;
    };

    meshes.forEach((m) => {
      const baseGeo = m.geometry.clone();
      const pos = baseGeo.attributes.position.array;
      const srcIdx = baseGeo.index ? baseGeo.index.array : null;
      const triCount = srcIdx ? (srcIdx.length / 3) : (pos.length / 9);
      const staticIdx = [];
      const saddleIdx = [];
      const stanchionIdx = [];

      for (let t = 0; t < triCount; t++) {
        const i0 = srcIdx ? srcIdx[t * 3] : (t * 3);
        const i1 = srcIdx ? srcIdx[t * 3 + 1] : (t * 3 + 1);
        const i2 = srcIdx ? srcIdx[t * 3 + 2] : (t * 3 + 2);
        const cx = (pos[i0 * 3] + pos[i1 * 3] + pos[i2 * 3]) / 3;
        const cy = (pos[i0 * 3 + 1] + pos[i1 * 3 + 1] + pos[i2 * 3 + 1]) / 3;
        const h = (cx - cfg.colX) * cfg.ux + (cy - cfg.colY) * cfg.uy;
        if (cx < cfg.xMaxCut && h > cfg.saddleMinH) {
          saddleIdx.push(i0, i1, i2);
        } else if (cx < cfg.xMaxCut && h > 0.003) {
          stanchionIdx.push(i0, i1, i2);
        } else {
          staticIdx.push(i0, i1, i2);
        }
      }

      if (saddleIdx.length > 0 || stanchionIdx.length > 0) {
        if (staticIdx.length > 0) {
          baseGeo.setIndex(new THREE.BufferAttribute(new Uint32Array(staticIdx), 1));
          m.geometry = baseGeo;
        } else {
          m.visible = false;
        }
        if (saddleIdx.length > 0) saddleGrp.add(makeSub(m, baseGeo, saddleIdx));
        if (stanchionIdx.length > 0) stanchionGrp.add(makeSub(m, baseGeo, stanchionIdx));
      }
    });

    parent.add(saddleGrp, stanchionAxis);
    return { saddleGrp, stanchionAxis, ux: cfg.ux, uy: cfg.uy, maxDrop: cfg.maxDrop };
  },

  _updateGlbDropper(g, b) {
    if (!g || !g.dropper) return;
    const drop = (b && b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
    const d = g.dropper;
    d.saddleGrp.position.set(-d.ux * drop * d.maxDrop, -d.uy * drop * d.maxDrop, 0);
    d.stanchionAxis.scale.set(1, Math.max(0.06, 1.0 - drop * 0.90), 1);
  },

  // Exact plane-clipping split of a baked world-space mesh along plane (x-ox)*ux + (y-oy)*uy = 0
  // Returns { negGeo, posGeo, maxS } so upper stanchions stay rigid while exposed lowers telescope cleanly inside seals!
  _splitMeshByPlane2D(srcMesh, ox, oy, ux, uy) {
    const geo = srcMesh.geometry.clone();
    geo.applyMatrix4(srcMesh.matrixWorld);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const idx = geo.index ? geo.index.array : null;
    const triCount = idx ? (idx.length / 3) : (pos.count / 3);
    const negPos = [], negNorm = [], negUv = [];
    const posPos = [], posNorm = [], posUv = [];
    let maxS = 0.05;

    const readV = (vi) => ({
      x: pos.getX(vi), y: pos.getY(vi), z: pos.getZ(vi),
      nx: norm ? norm.getX(vi) : 0, ny: norm ? norm.getY(vi) : 0, nz: norm ? norm.getZ(vi) : 1,
      u: uv ? uv.getX(vi) : 0, v: uv ? uv.getY(vi) : 0,
      s: (pos.getX(vi) - ox) * ux + (pos.getY(vi) - oy) * uy
    });
    const lerpV = (a, b, t) => ({
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t,
      nx: a.nx + (b.nx - a.nx) * t, ny: a.ny + (b.ny - a.ny) * t, nz: a.nz + (b.nz - a.nz) * t,
      u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t,
      s: 0
    });
    const pushPoly = (poly, outP, outN, outU) => {
      if (poly.length < 3) return;
      for (let k = 1; k < poly.length - 1; k++) {
        const vs = [poly[0], poly[k], poly[k + 1]];
        for (let m = 0; m < 3; m++) {
          outP.push(vs[m].x, vs[m].y, vs[m].z);
          if (norm) outN.push(vs[m].nx, vs[m].ny, vs[m].nz);
          if (uv) outU.push(vs[m].u, vs[m].v);
        }
      }
    };
    const clipPoly = (poly, keepPos) => {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const aIn = keepPos ? (a.s >= 0) : (a.s <= 0);
        const bIn = keepPos ? (b.s >= 0) : (b.s <= 0);
        if (aIn) out.push(a);
        if (aIn !== bIn) {
          const denom = b.s - a.s;
          const t = Math.abs(denom) > 1e-8 ? (-a.s / denom) : 0.5;
          out.push(lerpV(a, b, Math.max(0, Math.min(1, t))));
        }
      }
      return out;
    };

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx[t * 3] : (t * 3);
      const i1 = idx ? idx[t * 3 + 1] : (t * 3 + 1);
      const i2 = idx ? idx[t * 3 + 2] : (t * 3 + 2);
      const tri = [readV(i0), readV(i1), readV(i2)];
      for (let k = 0; k < 3; k++) if (tri[k].s > maxS) maxS = tri[k].s;
      pushPoly(clipPoly(tri, false), negPos, negNorm, negUv);
      pushPoly(clipPoly(tri, true), posPos, posNorm, posUv);
    }

    const buildG = (pArr, nArr, uArr) => {
      if (pArr.length === 0) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3));
      if (nArr.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
      else g.computeVertexNormals();
      if (uArr.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(uArr, 2));
      return g;
    };
    return { negGeo: buildG(negPos, negNorm, negUv), posGeo: buildG(posPos, posNorm, posUv), maxS };
  },

  _ensureV10Glb() {
    if (this._v10GlbPromise) return this._v10GlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._v10GlbPromise = GLBLoader.load('assets/models/santa_cruz_v10_dh_bicycle.glb')
      .then((res) => {
        this._v10GlbScene = res.scene;
        this._v10GlbReady = true;
        console.log('[Bike3DBuilder] Loaded Santa Cruz V10 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._v10GlbPromise = null;
        this._v10GlbError = err;
        console.warn('[Bike3DBuilder] V10 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._v10GlbPromise;
  },

  _attachV10GlbRig(rig) {
    if (!this._v10GlbScene || rig.glbV10) return;
    const srcScene = this._v10GlbScene;
    srcScene.updateMatrixWorld(true);

    // GLB world-space exact landmarks calibrated to 0% top-out pose + TRUE closed-loop 4-bar VPP pivots!
    const sFrame = 1.185;
    const offX = -0.0144;
    const offY = -0.1797;
    const fAxle = { x: 0.668, y: -0.183 };
    const rAxle = { x: -0.642, y: -0.200 };
    // Exact machined VPP pivot eyes extracted directly from Cube.001 / Cube.002 / Cube.003 / Cylinder.003:
    const upFrame = { x: -0.155, y: 0.120 };   // Upper VPP link (Cube.002) seat-mast frame pivot
    const upSwing0 = { x: -0.144, y: 0.010 };  // Upper VPP link -> Rear triangle upper yoke eye
    const loFrame = { x: -0.162, y: -0.152 };  // Lower VPP bellcrank (Cube.003) main frame pivot near BB
    const loSwing0 = { x: -0.256, y: -0.208 }; // Lower VPP bellcrank -> Rear triangle chainstay eye
    const shTop = { x: -0.029, y: 0.028 };     // Fixed DHX2 upper shock eyelet on front triangle
    const shBot0 = { x: -0.232, y: -0.083 };   // Moving DHX2 lower shock eyelet on Cube.003 bellcrank arm
    const coilTop = { x: -0.068, y: 0.022 };
    const bbCtr = { x: -0.185, y: -0.195 };
    const shockAng = Math.atan2(shTop.y - shBot0.y, shTop.x - shBot0.x);
    const restShVecAng = Math.atan2(shBot0.y - shTop.y, shBot0.x - shTop.x);
    const vppLenUp = Math.hypot(upSwing0.x - upFrame.x, upSwing0.y - upFrame.y);
    const vppLenCoupler = Math.hypot(upSwing0.x - loSwing0.x, upSwing0.y - loSwing0.y);
    const vppAngUp0 = Math.atan2(upSwing0.y - upFrame.y, upSwing0.x - upFrame.x);
    const vppAngCoupler0 = Math.atan2(upSwing0.y - loSwing0.y, upSwing0.x - loSwing0.x);
    const vppShRestLen = Math.hypot(shBot0.x - shTop.x, shBot0.y - shTop.y);

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);

    const glbForkLowers = new THREE.Group();
    const glbStockForkUpper = new THREE.Group();
    // Telescoping lower half of Fox 40 gold Kashima stanchions (sliced cleanly at lower crown clamp so they ALWAYS end inside the black dust wiper seals!)
    const v10ForkDir = { x: 0.45580, y: -0.89008 }; // Exact measured +Z Fox 40 stanchion centerline from santa_cruz_v10_dh_bicycle.glb
    const v10CrownPt = { x: 0.3654, y: 0.3250 };
    const v10StAng = Math.atan2(v10ForkDir.y, v10ForkDir.x);
    const glbStanchionTel = new THREE.Group();
    glbStanchionTel.position.set(v10CrownPt.x, v10CrownPt.y, 0);
    glbStanchionTel.rotation.z = v10StAng;
    const glbStanchionTelUnrot = new THREE.Group();
    glbStanchionTelUnrot.rotation.z = -v10StAng;
    const glbStanchionTelMeshGrp = new THREE.Group();
    glbStanchionTelMeshGrp.position.set(-v10CrownPt.x, -v10CrownPt.y, 0);
    glbStanchionTelUnrot.add(glbStanchionTelMeshGrp);
    glbStanchionTel.add(glbStanchionTelUnrot);
    glbStockForkUpper.add(glbStanchionTel);
    let v10StanchionMaxS = 0.226;

    const glbCockpit = new THREE.Group();
    // Rear triangle baked around lower VPP rear-triangle eye (loSwing0) so it moves as a true 4-bar VPP coupler!
    const glbRearSwingarm = new THREE.Group();
    glbRearSwingarm.position.set(loSwing0.x, loSwing0.y, 0);
    const glbUpperVpp = new THREE.Group();
    glbUpperVpp.position.set(upFrame.x, upFrame.y, 0);
    const glbLowerVpp = new THREE.Group();
    glbLowerVpp.position.set(loFrame.x, loFrame.y, 0);
    const glbStockShockGroup = new THREE.Group();
    const glbCoilAxis = new THREE.Group();
    glbCoilAxis.position.set(coilTop.x, coilTop.y, 0);
    glbCoilAxis.rotation.z = shockAng;
    const glbCoil = new THREE.Group();
    glbCoil.rotation.z = -shockAng;
    glbCoilAxis.add(glbCoil);
    // Lower DHX2 shock eyelet baked around shBot0 so it stays bolted to the rotating lower VPP bellcrank arm!
    const glbShockLower = new THREE.Group();
    glbShockLower.position.set(shBot0.x, shBot0.y, 0);
    glbStockShockGroup.add(glbCoilAxis, glbShockLower);
    const glbCrank = new THREE.Group();
    glbCrank.position.set(bbCtr.x, bbCtr.y, 0);

    glbChassis.add(glbStockForkUpper, glbCockpit, glbForkLowers, glbRearSwingarm, glbUpperVpp, glbLowerVpp, glbStockShockGroup, glbCrank);

    // Wheel groups live in rig.root space so they match physics wheel positions & radii identically
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    // Exact GLB front tire knob radius = 0.3555m (0.95824 * 0.371) -> matches physics 0.40m (29")
    glbFrontWheelInner.scale.setScalar(0.40 / 0.3555);
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    // Exact GLB rear tire knob radius = 0.3379m (0.91074 * 0.371) -> matches physics 0.355m (27.5")
    glbRearWheelInner.scale.setScalar(0.355 / 0.3379);
    glbRearWheel.add(glbRearWheelInner);

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);

    const shadowMats = new Set(['M_Frame', 'M_Fox40_1', 'M_Wheel_2', 'M_Seat', 'M_HandleBars']);
    const tmpBox = new THREE.Box3();
    const tmpCtr = new THREE.Vector3();
    const invTrans = new THREE.Matrix4();

    const addBaked = (srcMesh, targetGrp, px, py, pz) => {
      const m = srcMesh.clone();
      const mat4 = srcMesh.matrixWorld.clone();
      invTrans.makeTranslation(-px, -py, -pz);
      mat4.premultiply(invTrans);
      mat4.decompose(m.position, m.quaternion, m.scale);
      const mn = srcMesh.userData.glbMatName || '';
      m.castShadow = shadowMats.has(mn);
      m.receiveShadow = true;
      m.frustumCulled = false;
      targetGrp.add(m);
    };

    srcScene.traverse((obj) => {
      if (!obj.isMesh) return;
      const mn = obj.userData.glbMatName || '';
      const nn = obj.userData.glbNodeName || obj.name || '';
      tmpBox.setFromObject(obj);
      tmpBox.getCenter(tmpCtr);
      const cx = tmpCtr.x, cy = tmpCtr.y;

      // 1. Front & Rear Wheels (+ tires, spokes, hubs, rotors, cassette)
      if (mn === 'M_Wheel_1' || mn === 'M_Wheel_2' || mn === 'M_ShimanoBrake_1' || mn === 'M_ShimanoBrake_2') {
        if (cx > 0.1) addBaked(obj, glbFrontWheelInner, fAxle.x, fAxle.y, 0);
        else addBaked(obj, glbRearWheelInner, rAxle.x, rAxle.y, 0);
        return;
      }
      if (mn === 'M_Cassette' || mn === 'M_Cassette_1') {
        addBaked(obj, glbRearWheelInner, rAxle.x, rAxle.y, 0);
        return;
      }
      // 2. Crankset & Pedals
      if (mn === 'M_Crankset1' || mn === 'M_Crankset2' || mn === 'M_Pedals') {
        addBaked(obj, glbCrank, bbCtr.x, bbCtr.y, 0);
        return;
      }
      // 3. Fox DHX2 orange coil spring (anchored at fixed upper preload collar)
      if (mn === 'MetalOrange') {
        addBaked(obj, glbCoil, coilTop.x, coilTop.y, 0);
        return;
      }
      // 3b. DHX2 lower shock eyelet & spring retainer (bolted to rotating Cube.003 bellcrank arm at shBot0!)
      if (nn.startsWith('Cylinder.003') && mn === 'M_FoxDHX2') {
        addBaked(obj, glbShockLower, shBot0.x, shBot0.y, 0);
        return;
      }
      if (mn === 'M_FoxDHX2') {
        addBaked(obj, glbStockShockGroup, 0, 0, 0);
        return;
      }
      // 4. Fox 40 telescoping lowers, axle hardware & front brake caliper
      if (nn.startsWith('1Circle.004') || (mn === 'M_Fox40_2' && cy < 0.05) || ((mn === 'M_BrakeCaliper_1' || mn === 'M_BrakeCaliper_2') && cx > 0.2)) {
        addBaked(obj, glbForkLowers, 0, 0, 0);
        return;
      }
      // 4b. Fox 40 upper stanchions & dual crowns (hidden when swapping custom 3D fork!)
      if (nn.startsWith('1Circle.003') && mn === 'M_Fox40_1') {
        // Slice gold Kashima stanchion tubes right at lower crown clamp plane so lower exposed half telescopes strictly inside dust seals!
        const split = this._splitMeshByPlane2D(obj, v10CrownPt.x, v10CrownPt.y, v10ForkDir.x, v10ForkDir.y);
        if (split.maxS > 0.10) v10StanchionMaxS = split.maxS;
        if (split.negGeo) {
          const mUp = new THREE.Mesh(split.negGeo, obj.material);
          mUp.castShadow = true; mUp.receiveShadow = true; mUp.frustumCulled = false;
          glbStockForkUpper.add(mUp);
        }
        if (split.posGeo) {
          const mLo = new THREE.Mesh(split.posGeo, obj.material);
          mLo.castShadow = true; mLo.receiveShadow = true; mLo.frustumCulled = false;
          glbStanchionTelMeshGrp.add(mLo);
        }
        return;
      }
      if (mn === 'M_Fox40_1' || mn === 'M_Fox40_2') {
        addBaked(obj, glbStockForkUpper, 0, 0, 0);
        return;
      }
      // 4c. Cockpit (bars, grips, stem, shifter, brake levers)
      if (mn === 'M_HandleBars' || mn === 'M_Stem' || mn === 'M_Shifter' || mn === 'M_BrakeLever') {
        addBaked(obj, glbCockpit, 0, 0, 0);
        return;
      }
      // 5. Rear triangle, derailleur, rear brake caliper, brake adapter & chain (4-bar VPP coupler baked at loSwing0!)
      if (
        nn.startsWith('Cube.001') ||
        mn.startsWith('M_RearDerailleur') ||
        mn === 'M_RearBrakeAdapter' ||
        mn === 'M_Chain' ||
        ((mn === 'M_BrakeCaliper_1' || mn === 'M_BrakeCaliper_2') && cx < -0.2)
      ) {
        addBaked(obj, glbRearSwingarm, loSwing0.x, loSwing0.y, 0);
        return;
      }
      // 6. Upper VPP link (Cube.002) & Lower VPP rocker link (Cube.003)
      if (nn.startsWith('Cube.002')) {
        addBaked(obj, glbUpperVpp, upFrame.x, upFrame.y, 0);
        return;
      }
      if (nn.startsWith('Cube.003')) {
        addBaked(obj, glbLowerVpp, loFrame.x, loFrame.y, 0);
        return;
      }
      // 7. Everything else rides rigidly on the chassis (front triangle, Fox 40 stanchions/crowns, DHX2 upper body, cockpit, seat, chainguide, cables)
      addBaked(obj, glbChassis, 0, 0, 0);
    });

    const defaultForkId = (BIKE_SPECS.v10 && BIKE_SPECS.v10.defaultFork) || 'fox40';
    const defaultShockId = (BIKE_SPECS.v10 && BIKE_SPECS.v10.defaultShock) || 'fox_dhx2';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'v10', glbRoot, 0.148);
      glbStockForkUpper.visible = false;
      glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      glbStockShockGroup.visible = false;
    }

    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbV10 = {
      glbRoot,
      glbChassis,
      glbStockForkUpper,
      glbStanchionTel,
      v10StanchionMaxS,
      glbCockpit,
      glbForkLowers,
      glbRearSwingarm,
      glbUpperVpp,
      glbLowerVpp,
      glbStockShockGroup,
      glbCoilAxis,
      glbShockLower,
      shockAng,
      restShVecAng,
      upFrame,
      upSwing0,
      loFrame,
      loSwing0,
      shTop,
      shBot0,
      rAxle0: rAxle,
      vppLenUp,
      vppLenCoupler,
      vppAngUp0,
      vppAngCoupler0,
      vppShRestLen,
      glbCrank,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir: v10ForkDir, // Exact 3D Fox 40 stanchion axis (0.45580, -0.89008) from santa_cruz_v10_dh_bicycle.glb!
      maxForkTravel: 0.225,
      htTopWX: (v10CrownPt.x - v10ForkDir.x * 0.145) * sFrame + offX,
      htTopWY: (v10CrownPt.y - v10ForkDir.y * 0.145) * sFrame + offY,
      htBotWX: v10CrownPt.x * sFrame + offX,
      htBotWY: v10CrownPt.y * sFrame + offY,
      shTopWX: shTop.x * sFrame + offX,
      shTopWY: shTop.y * sFrame + offY,
      shBotWX: shBot0.x * sFrame + offX,
      shBotWY: shBot0.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      pivWX: loSwing0.x * sFrame + offX,
      pivWY: loSwing0.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.272 * sFrame + offX,
      barWY: 0.558 * sFrame + offY,
      crankR: 0.184 * sFrame,
      saddleWX: -0.298 * sFrame + offX,
      saddleWY: 0.373 * sFrame + offY,
      riderShiftX: -0.075,
      riderShiftY: -0.165
    };
  },

  _ensureCommencalGlb() {
    if (this._commencalGlbPromise) return this._commencalGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._commencalGlbPromise = GLBLoader.load('assets/commencal-supreme-dh.glb?v=20270101p')
      .then((res) => {
        this._commencalGlbScene = res.scene;
        this._commencalGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Commencal Supreme DH V5 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._commencalGlbPromise = null;
        this._commencalGlbError = err;
        console.warn('[Bike3DBuilder] Commencal GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._commencalGlbPromise;
  },

  _attachCommencalGlbRig(rig) {
    if (!this._commencalGlbScene || rig.glbCommencal) return;
    const cloned = this._commencalGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact 6-Bar HVCS landmarks from commencal-supreme-dh.glb calibrated to 0% top-out pose
    const sFrame = 1.1891;
    const offX = 0.01305;
    const offY = -0.8355;
    const forkDir = { x: 0.46462, y: -0.88551 }; // Exact Fox 40 stanchion axis (forkTopCenter -> forkSealCenter)
    const fAxle = { x: 0.64674, y: 0.37011 };
    const rAxle = { x: -0.64674, y: 0.34946 };
    const horst0 = { x: -0.61630, y: 0.39130 };
    const upF = { x: -0.18261, y: 0.54891 };
    const ssF0 = { x: -0.24348, y: 0.56196 };
    const sub0 = { x: -0.22174, y: 0.51522 };
    const shT0 = { x: -0.11848, y: 0.55978 };
    const shB = { x: -0.13804, y: 0.37065 };
    const loF = { x: -0.20652, y: 0.40543 };
    const csF0 = { x: -0.25870, y: 0.34891 };
    const bbCtr = { x: -0.20000, y: 0.35109 };

    const L_low = Math.hypot(csF0.x - loF.x, csF0.y - loF.y);
    const L_vert = Math.hypot(csF0.x - sub0.x, csF0.y - sub0.y);
    const L_csHorst = Math.hypot(horst0.x - csF0.x, horst0.y - csF0.y);
    const L_ss = Math.hypot(ssF0.x - horst0.x, ssF0.y - horst0.y);
    const restLowAng = Math.atan2(csF0.y - loF.y, csF0.x - loF.x);
    const restVertAng = Math.atan2(csF0.y - sub0.y, csF0.x - sub0.x);
    const restCsHorstAng = Math.atan2(horst0.y - csF0.y, horst0.x - csF0.x);
    const restSsAng = Math.atan2(ssF0.y - horst0.y, ssF0.x - horst0.x);
    const restShBodyAng = Math.atan2(shT0.y - shB.y, shT0.x - shB.x);
    const restShShaftAng = Math.atan2(shB.y - shT0.y, shB.x - shT0.x);

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbLowerLink = cloned.getObjectByName('LowerLink');
    const glbVerticalArm = cloned.getObjectByName('VerticalArm');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    // Reparent wheels into rig.root space scaled cleanly to physics 0.39m / 0.37m radii
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.37011);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.34946);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.commencal && BIKE_SPECS.commencal.defaultFork) || 'fox40';
    const defaultShockId = (BIKE_SPECS.commencal && BIKE_SPECS.commencal.defaultShock) || 'fox_floatx2';
    const wantV10Fox40 = this._isV10Fox40Fork(rig.forkSpec);
    if (wantV10Fox40 && !this._v10GlbScene) this._ensureV10Glb();
    const isCustomFork = !!(rig.forkSpec && (rig.forkSpec.id !== defaultForkId || (wantV10Fox40 && this._v10GlbScene)));
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    const htTop = { x: 0.27826, y: 0.99022 };
    const htBot = { x: 0.34128, y: 0.87011 };

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'commencal', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbCommencal = {
      glbRoot,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays,
      glbSeatstays,
      glbRockerLink,
      glbLowerLink,
      glbVerticalArm,
      glbShockBody,
      glbShockShaft,
      glbCrank,
      glbDrivetrain,
      bbCtr,
      restChainAng,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.235,
      rAxle0: rAxle,
      horst0,
      upF,
      ssF0,
      sub0,
      shT0,
      shB,
      loF,
      csF0,
      L_low,
      L_vert,
      L_csHorst,
      L_ss,
      restLowAng,
      restVertAng,
      restCsHorstAng,
      restSsAng,
      restShBodyAng,
      restShShaftAng,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      shTopWX: shT0.x * sFrame + offX,
      shTopWY: shT0.y * sFrame + offY,
      shBotWX: shB.x * sFrame + offX,
      shBotWY: shB.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      pivWX: upF.x * sFrame + offX,
      pivWY: upF.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.28043 * sFrame + offX,
      barWY: 1.07283 * sFrame + offY,
      crankR: 0.160 * sFrame,
      saddleWX: -0.31087 * sFrame + offX,
      saddleWY: 0.87283 * sFrame + offY,
      riderShiftX: -0.055,
      riderShiftY: -0.175
    };
  },

  _ensureCoop33Glb() {
    if (this._coop33GlbPromise) return this._coop33GlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._coop33GlbPromise = GLBLoader.load('assets/coop-drt33.glb')
      .then((res) => {
        this._coop33GlbScene = res.scene;
        this._coop33GlbReady = true;
        console.log('[Bike3DBuilder] Loaded Co-op DRT 3.3 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._coop33GlbPromise = null;
        this._coop33GlbError = err;
        console.warn('[Bike3DBuilder] DRT 3.3 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._coop33GlbPromise;
  },

  _attachCoop33GlbRig(rig) {
    if (!this._coop33GlbScene || rig.glbCoop33) return;
    const cloned = this._coop33GlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from coop-drt33.glb (ORIGIN_PX=397, GROUND_PY=427.5, PX_PER_M=398)
    const sFrame = 1.1845;
    const offX = -0.02465;
    const offY = -0.8035;
    const fAxle = { x: 0.59548, y: 0.36935 };
    const rAxle = { x: -0.59548, y: 0.36935 };
    const mainPivot = { x: -0.15829, y: 0.40075 };
    const rockerPivot = { x: -0.17337, y: 0.65201 };
    const rockerRear = { x: -0.13317, y: 0.57663 };
    const shockFront = { x: 0.02261, y: 0.71231 };
    const shockRear = { x: -0.13317, y: 0.59171 };
    const htTop = { x: 0.29397, y: 0.94347 };
    const htBot = { x: 0.34422, y: 0.84296 };
    const bbCtr = { x: -0.16332, y: 0.33543 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays') || cloned.getObjectByName('RearTriangle');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    // Reparent wheels into rig.root space scaled cleanly to physics 0.38m / 0.38m 29er radii
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.36935);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.40 / 0.36935);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.coop33 && BIKE_SPECS.coop33.defaultFork) || 'rs_35';
    const defaultShockId = (BIKE_SPECS.coop33 && BIKE_SPECS.coop33.defaultShock) || 'rs_deluxe';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'coop33', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), {
      colX: -0.256, colY: 0.840, ux: -0.406, uy: 0.914, saddleMinH: 0.078, maxDrop: 0.082, xMaxCut: -0.12
    });

    rig.glbCoop33 = {
      glbRoot,
      dropper,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays,
      glbSeatstays,
      glbRockerLink,
      glbShockBody,
      glbShockShaft,
      glbCrank,
      glbDrivetrain,
      bbCtr,
      restChainAng,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir: { x: 0.42446, y: -0.90545 },
      maxForkTravel: 0.172,
      mainPivot,
      rAxle,
      rockerPivot,
      rockerRear,
      shockFront,
      shockRear,
      L_cs,
      L_rocker,
      L_ss,
      restCsAng: Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x),
      restRockerAng: Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x),
      restSsAng: Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x),
      restShBodyAng: Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x),
      restShShaftAng: Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x),
      shRelX: shockRear.x - rockerPivot.x,
      shRelY: shockRear.y - rockerPivot.y,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX,
      shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX,
      shBotWY: shockRear.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.30402 * sFrame + offX,
      barWY: 1.02387 * sFrame + offY,
      crankR: 0.174 * sFrame,
      saddleWX: -0.28392 * sFrame + offX,
      saddleWY: 0.95603 * sFrame + offY,
      riderShiftX: -0.050,
      riderShiftY: -0.155
    };
  },

  _ensureTyeeGlb() {
    if (this._tyeeGlbPromise) return this._tyeeGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._tyeeGlbPromise = GLBLoader.load('assets/propain-tyee.glb?v=20270102e')
      .then((res) => {
        this._tyeeGlbScene = res.scene;
        this._tyeeGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Propain Tyee 6 AL GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._tyeeGlbPromise = null;
        this._tyeeGlbError = err;
        console.warn('[Bike3DBuilder] Propain Tyee GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._tyeeGlbPromise;
  },

  _attachTyeeGlbRig(rig) {
    if (!this._tyeeGlbScene || rig.glbTyee) return;
    const cloned = this._tyeeGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from propain-tyee.glb (ORIGIN_PX=641, GROUND_PY=742, PX_PER_M=595)
    const sFrame = 1.2277;
    const offX = -0.0095;
    const offY = -0.8424;
    const fAxle = { x: 0.59664, y: 0.37311 };
    const rAxle = { x: -0.59664, y: 0.37311 };
    const upFramePivot = { x: -0.10924, y: 0.63529 };
    const upStayPivot = { x: -0.10924, y: 0.56807 };
    const lowFramePivot = { x: -0.08908, y: 0.40336 };
    const lowStayPivot = { x: -0.19664, y: 0.38319 };
    const shockTop = { x: -0.15294, y: 0.60168 };
    const shockBot = { x: -0.13277, y: 0.41345 };
    const htTop = { x: 0.26050, y: 0.94790 };
    const htBot = { x: 0.31429, y: 0.84370 };
    const bbCtr = { x: -0.18319, y: 0.36303 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbUpperRocker = cloned.getObjectByName('UpperRocker');
    const glbLowerLink = cloned.getObjectByName('LowerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.37311);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.40 / 0.37311);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.tyee && BIKE_SPECS.tyee.defaultFork) || 'rs_zeb';
    const defaultShockId = (BIKE_SPECS.tyee && BIKE_SPECS.tyee.defaultShock) || 'rs_superdeluxe';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'tyee', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    const L_cs = Math.hypot(rAxle.x - lowStayPivot.x, rAxle.y - lowStayPivot.y);
    const L_ss = Math.hypot(upStayPivot.x - rAxle.x, upStayPivot.y - rAxle.y);
    const L_up = Math.hypot(upStayPivot.x - upFramePivot.x, upStayPivot.y - upFramePivot.y);

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), {
      colX: -0.276, colY: 0.822, ux: -0.388, uy: 0.922, saddleMinH: 0.152, maxDrop: 0.150, xMaxCut: -0.18
    });

    rig.glbTyee = {
      glbRoot,
      dropper,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays,
      glbSeatstays,
      glbUpperRocker,
      glbLowerLink,
      glbShockBody,
      glbShockShaft,
      glbCrank,
      glbDrivetrain,
      bbCtr,
      restChainAng,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir: { x: 0.45824, y: -0.88883 }, // Exact RockShox ZEB stanchion axis (forkCrown -> forkSeal)
      maxForkTravel: 0.232,
      upFramePivot,
      upStayPivot,
      lowFramePivot,
      lowStayPivot,
      shockTop,
      shockBot,
      rAxle,
      L_cs,
      L_ss,
      L_up,
      lowStayRelX: lowStayPivot.x - lowFramePivot.x,
      lowStayRelY: lowStayPivot.y - lowFramePivot.y,
      shBotRelX: shockBot.x - lowFramePivot.x,
      shBotRelY: shockBot.y - lowFramePivot.y,
      shTopRelX: shockTop.x - upFramePivot.x,
      shTopRelY: shockTop.y - upFramePivot.y,
      restCsAng: Math.atan2(rAxle.y - lowStayPivot.y, rAxle.x - lowStayPivot.x),
      restSsAng: Math.atan2(upStayPivot.y - rAxle.y, upStayPivot.x - rAxle.x),
      restUpAng: Math.atan2(upStayPivot.y - upFramePivot.y, upStayPivot.x - upFramePivot.x),
      restShBodyAng: Math.atan2(shockBot.y - shockTop.y, shockBot.x - shockTop.x),
      restShShaftAng: Math.atan2(shockTop.y - shockBot.y, shockTop.x - shockBot.x),
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      shTopWX: shockTop.x * sFrame + offX,
      shTopWY: shockTop.y * sFrame + offY,
      shBotWX: shockBot.x * sFrame + offX,
      shBotWY: shockBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.24034 * sFrame + offX,
      barWY: 1.02185 * sFrame + offY,
      crankR: 0.172 * sFrame,
      saddleWX: -0.32101 * sFrame + offX,
      saddleWY: 0.99664 * sFrame + offY,
      riderShiftX: -0.048,
      riderShiftY: -0.155
    };
  },

  _ensureCapraGlb() {
    if (this._capraGlbPromise) return this._capraGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._capraGlbPromise = GLBLoader.load('assets/yt-capra.glb')
      .then((res) => {
        this._capraGlbScene = res.scene;
        this._capraGlbReady = true;
        console.log('[Bike3DBuilder] Loaded YT Capra UNCAGED GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._capraGlbPromise = null;
        this._capraGlbError = err;
        console.warn('[Bike3DBuilder] YT Capra GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._capraGlbPromise;
  },

  _attachCapraGlbRig(rig) {
    if (!this._capraGlbScene || rig.glbCapra) return;
    const cloned = this._capraGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from yt-capra.glb (ORIGIN_PX=989, GROUND_PY=1084, PX_PER_M=830)
    const sFrame = 1.1670;
    const offX = -0.0014;
    const offY = -0.8122;
    const forkDir = { x: 0.45399, y: -0.89101 }; // Exact collinear 63.0 deg headtube + Fox 38 axis!
    const fAxle = { x: 0.62078, y: 0.37272 };
    const rAxle = { x: -0.62771, y: 0.35181 };
    const mainPivot = { x: -0.19639, y: 0.44096 };
    const rockerPivot = { x: -0.19880, y: 0.49639 };
    const rockerRear = { x: -0.27349, y: 0.52530 };
    const shockRear = { x: -0.22048, y: 0.56386 };
    const shockFront = { x: 0.04458, y: 0.67470 };
    const htTop = { x: 0.26627, y: 1.00241 };
    const htBot = { x: 0.31711, y: 0.90262 };
    const bbCtr = { x: -0.20120, y: 0.34458 };
    const shUpperOff = 0.044;
    const shYokeLen = 0.068;
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShLen = Math.hypot(shockRear.x - shockFront.x, shockRear.y - shockFront.y);
    const restCoilLen = Math.max(0.05, restShLen - shUpperOff - shYokeLen);

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockCoilNode = cloned.getObjectByName('ShockCoil');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    // Wrap ShockCoil in an axis-aligned group anchored at upper preload collar so BOTH ends stay locked during compression!
    let glbShockCoilAxis = null;
    if (glbShockCoilNode && glbShockCoilNode.parent) {
      const shParent = glbShockCoilNode.parent;
      glbShockCoilAxis = new THREE.Group();
      glbShockCoilAxis.position.set(
        shockFront.x + Math.cos(restShBodyAng) * shUpperOff,
        shockFront.y + Math.sin(restShBodyAng) * shUpperOff,
        0
      );
      glbShockCoilAxis.rotation.z = restShBodyAng;
      const unrot = new THREE.Group();
      unrot.rotation.z = -restShBodyAng;
      glbShockCoilAxis.add(unrot);
      shParent.add(glbShockCoilAxis);
      shParent.remove(glbShockCoilNode);
      glbShockCoilNode.position.set(0, 0, 0);
      unrot.add(glbShockCoilNode);
    }

    // Reparent mullet wheels (29" front 0.38m, 27.5" rear 0.36m) into rig.root space
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.375);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.354);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.capra && BIKE_SPECS.capra.defaultFork) || 'fox38_orange';
    const defaultShockId = (BIKE_SPECS.capra && BIKE_SPECS.capra.defaultShock) || 'fox_dhx2';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'capra', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockCoilAxis) glbShockCoilAxis.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), {
      colX: -0.292, colY: 0.830, ux: -0.382, uy: 0.924, saddleMinH: 0.092, maxDrop: 0.092, xMaxCut: -0.15
    });

    rig.glbCapra = {
      glbRoot,
      dropper,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays,
      glbSeatstays,
      glbRockerLink,
      glbShockBody,
      glbShockCoilAxis,
      glbShockShaft,
      glbCrank,
      glbDrivetrain,
      bbCtr,
      restChainAng,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.222,
      mainPivot,
      rAxle,
      rockerPivot,
      rockerRear,
      shockFront,
      shockRear,
      L_cs,
      L_rocker,
      L_ss,
      shUpperOff,
      shYokeLen,
      restShLen,
      restCoilLen,
      restCsAng: Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x),
      restRockerAng: Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x),
      restSsAng: Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x),
      restShBodyAng,
      restShShaftAng: Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x),
      shRelX: shockRear.x - rockerPivot.x,
      shRelY: shockRear.y - rockerPivot.y,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX,
      shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX,
      shBotWY: shockRear.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.26145 * sFrame + offX,
      barWY: 1.08916 * sFrame + offY,
      crankR: 0.168 * sFrame,
      saddleWX: -0.33133 * sFrame + offX,
      saddleWY: 0.95422 * sFrame + offY,
      riderShiftX: -0.050,
      riderShiftY: -0.165
    };
  },

  _ensureMetaSxGlb() {
    if (this._metaSxGlbPromise) return this._metaSxGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._metaSxGlbPromise = GLBLoader.load('assets/commencal-meta-sx.glb?v=20270102b')
      .then((res) => {
        this._metaSxGlbScene = res.scene;
        this._metaSxGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Commencal META SX V5 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._metaSxGlbPromise = null;
        this._metaSxGlbError = err;
        console.warn('[Bike3DBuilder] Commencal META SX GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._metaSxGlbPromise;
  },

  _attachMetaSxGlbRig(rig) {
    if (!this._metaSxGlbScene || rig.glbMetaSx) return;
    const cloned = this._metaSxGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from commencal-meta-sx.glb (ORIGIN_PX=983, GROUND_PY=1172, PX_PER_M=900)
    const sFrame = 1.13076;
    const offX = -0.0115;
    const offY = -0.8009;
    const forkDir = { x: 0.44721, y: -0.89443 }; // Exact collinear 63.43 deg headtube + Fox 38 axis!
    const fAxle = { x: 0.64953, y: 0.37471 };
    const rAxle = { x: -0.65667, y: 0.35333 };
    // Authentic Commencal META SX V5 VCS (Virtual Contact System) landmarks!
    const upFrame = { x: -0.192, y: 0.530 };
    const upRear0 = { x: -0.270, y: 0.578 };
    const loFrame = { x: -0.196, y: 0.402 };
    const loRear0 = { x: -0.264, y: 0.404 };
    const shockRear = { x: -0.23444, y: 0.60444 };
    const shockFront = { x: -0.00556, y: 0.75111 };
    const htTop = { x: 0.29444, y: 1.01333 };
    const htBot = { x: 0.35884, y: 0.88454 };
    const bbCtr = { x: -0.20556, y: 0.35333 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbLowerLink = cloned.getObjectByName('LowerLink') || cloned.getObjectByName('Seatstays');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    // Reparent mullet wheels (29" front 0.38m, 27.5" rear 0.36m) into rig.root space
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.376);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.354);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.metasx && BIKE_SPECS.metasx.defaultFork) || 'fox38_black';
    const defaultShockId = (BIKE_SPECS.metasx && BIKE_SPECS.metasx.defaultShock) || 'fox_floatx2';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'metasx', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    const L_up = Math.hypot(upRear0.x - upFrame.x, upRear0.y - upFrame.y);
    const L_lo = Math.hypot(loRear0.x - loFrame.x, loRear0.y - loFrame.y);
    const L_rt = Math.hypot(upRear0.x - loRear0.x, upRear0.y - loRear0.y);

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), {
      colX: -0.323, colY: 0.880, ux: -0.330, uy: 0.944, saddleMinH: 0.138, maxDrop: 0.145, xMaxCut: -0.20
    });

    rig.glbMetaSx = {
      glbRoot,
      dropper,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays,
      glbLowerLink,
      glbRockerLink,
      glbShockBody,
      glbShockShaft,
      glbCrank,
      glbDrivetrain,
      bbCtr,
      restChainAng,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      swapShock,
      isCustomFork,
      isCustomShock,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.224,
      upFrame,
      upRear0,
      loFrame,
      loRear0,
      rAxle,
      shockFront,
      shockRear,
      L_up,
      L_lo,
      L_rt,
      restLoAng: Math.atan2(loRear0.y - loFrame.y, loRear0.x - loFrame.x),
      restUpAng: Math.atan2(upRear0.y - upFrame.y, upRear0.x - upFrame.x),
      restRtAng: Math.atan2(upRear0.y - loRear0.y, upRear0.x - loRear0.x),
      axRelX: rAxle.x - loRear0.x,
      axRelY: rAxle.y - loRear0.y,
      restShBodyAng: Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x),
      restShShaftAng: Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x),
      shRelX: shockRear.x - upFrame.x,
      shRelY: shockRear.y - upFrame.y,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX,
      shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX,
      shBotWY: shockRear.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.26778 * sFrame + offX,
      barWY: 1.10444 * sFrame + offY,
      crankR: 0.168 * sFrame,
      saddleWX: -0.37889 * sFrame + offX,
      saddleWY: 1.06889 * sFrame + offY,
      riderShiftX: -0.050,
      riderShiftY: -0.160
    };
  },

  _ensureCoopGlb() {
    if (this._coopGlbPromise) return this._coopGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._coopGlbPromise = GLBLoader.load('assets/coop-drt11.glb')
      .then((res) => {
        this._coopGlbScene = res.scene;
        this._coopGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Co-op DRT 1.1 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._coopGlbPromise = null;
        this._coopGlbError = err;
        console.warn('[Bike3DBuilder] Co-op DRT 1.1 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._coopGlbPromise;
  },

  _attachCoopGlbRig(rig) {
    if (!this._coopGlbScene || rig.glbCoop) return;
    const cloned = this._coopGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from coop-drt11.glb (ORIGIN_PX=691.5, GROUND_PY=768, PX_PER_M=735)
    const sFrame = 1.10040;
    const offX = -0.00698;
    const offY = -0.69876;
    const forkDir = { x: 0.37461, y: -0.92718 }; // Exact collinear 68.0 deg headtube + SR Suntour XCT axis!
    const fAxle = { x: 0.58446, y: 0.35215 };
    const rAxle = { x: -0.58435, y: 0.35374 };
    const htTop = { x: 0.32721, y: 0.90612 };
    const htBot = { x: 0.36842, y: 0.80413 };
    const bbCtr = { x: -0.13265, y: 0.30748 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbCrank = cloned.getObjectByName('Crankset');

    // Reparent 27.5" wheels (0.36m radius in physics) into rig.root space
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.355 / 0.3537);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.3537);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.coop && BIKE_SPECS.coop.defaultFork) || 'suntour_xct';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.355, 'coop', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbCoop = {
      glbRoot,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbCrank,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      isCustomFork,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.128,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.33265 * sFrame + offX,
      barWY: 0.98503 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.32313 * sFrame + offX,
      saddleWY: 0.99048 * sFrame + offY,
      riderShiftX: -0.045,
      riderShiftY: -0.145
    };
  },

  _ensureTrickshotGlb() {
    if (this._trickshotGlbPromise) return this._trickshotGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._trickshotGlbPromise = GLBLoader.load('assets/propain-trickshot.glb')
      .then((res) => {
        this._trickshotGlbScene = res.scene;
        this._trickshotGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Propain Trickshot 2 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._trickshotGlbPromise = null;
        this._trickshotGlbError = err;
        console.warn('[Bike3DBuilder] Propain Trickshot GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._trickshotGlbPromise;
  },

  _attachTrickshotGlbRig(rig) {
    if (!this._trickshotGlbScene || rig.glbTrickshot) return;
    const cloned = this._trickshotGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from propain-trickshot.glb scaled cleanly to compact 26" dirt jumper proportions
    const sFrame = 1.05925;
    const offX = 0.00080;
    const offY = -0.65395;
    const forkDir = { x: 0.36650, y: -0.93042 }; // Exact collinear 68.5 deg headtube + Marzocchi Bomber DJ axis!
    const fAxle = { x: 0.51681, y: 0.33397 };
    const rAxle = { x: -0.51897, y: 0.33415 };
    const htTop = { x: 0.26928, y: 0.86414 };
    const htBot = { x: 0.31253, y: 0.75435 };
    const bbCtr = { x: -0.12485, y: 0.31824 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbCrank = cloned.getObjectByName('Crankset');

    // Reparent 26" wheels (0.33m radius in physics) into rig.root space
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.295 / 0.3341);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.295 / 0.3341);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.trickshot && BIKE_SPECS.trickshot.defaultFork) || 'bomber_dj';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.295, 'trickshot', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbTrickshot = {
      glbRoot,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbCrank,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      isCustomFork,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.138,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.25459 * sFrame + offX,
      barWY: 0.95716 * sFrame + offY,
      crankR: 0.165 * sFrame,
      saddleWX: -0.25704 * sFrame + offX,
      saddleWY: 0.73439 * sFrame + offY,
      riderShiftX: -0.042,
      riderShiftY: -0.140
    };
  },

  _ensureCityOneGlb() {
    if (this._cityOneGlbPromise) return this._cityOneGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._cityOneGlbPromise = GLBLoader.load('assets/qlife-cityone.glb')
      .then((res) => {
        this._cityOneGlbScene = res.scene;
        this._cityOneGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Qlife CityOne 2.0 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._cityOneGlbPromise = null;
        this._cityOneGlbError = err;
        console.warn('[Bike3DBuilder] Qlife CityOne 2.0 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._cityOneGlbPromise;
  },

  _attachCityOneGlbRig(rig) {
    if (!this._cityOneGlbScene || rig.glbCityOne) return;
    const cloned = this._cityOneGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    // Exact landmarks from qlife-cityone.glb (ORIGIN_PX=713, GROUND_PY=824, PX_PER_M=620)
    const sFrame = 1.13709;
    const offX = -0.02093;
    const offY = -0.69281;
    const forkDir = { x: 0.35021, y: -0.93667 }; // Exact collinear 69.5 deg headtube + 80mm coil fork axis!
    const fAxle = { x: 0.55303, y: 0.33731 };
    const rAxle = { x: -0.55323, y: 0.33710 };
    const htTop = { x: 0.30000, y: 0.94839 };
    const htBot = { x: 0.36129, y: 0.78447 };
    const bbCtr = { x: -0.13065, y: 0.30323 };

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;

    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbCrank = cloned.getObjectByName('Crankset');

    // Reparent 26" wheels (0.34m radius in physics) into rig.root space
    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.31 / 0.3371);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.31 / 0.3371);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.cityone && BIKE_SPECS.cityone.defaultFork) || 'qlife_coil';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.31, 'cityone', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbCityOne = {
      glbRoot,
      glbChassis,
      glbSteering,
      glbStockForkUpper,
      glbCockpit,
      glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbCrank,
      glbFrontWheel,
      glbRearWheel,
      swapFork,
      isCustomFork,
      sFrame,
      offX,
      offY,
      forkDir,
      maxForkTravel: 0.094,
      htTopWX: htTop.x * sFrame + offX,
      htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX,
      htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX,
      restFY: fAxle.y * sFrame + offY,
      restRX: rAxle.x * sFrame + offX,
      restRY: rAxle.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX,
      bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.33710 * sFrame + offX,
      barWY: 1.13226 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.30161 * sFrame + offX,
      saddleWY: 0.89677 * sFrame + offY,
      riderShiftX: -0.045,
      riderShiftY: -0.145
    };
  },

  _ensureMonsterGlb() {
    if (this._monsterGlbPromise) return this._monsterGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._monsterGlbPromise = GLBLoader.load('assets/monster-400.glb?v=2')
      .then((res) => {
        this._monsterGlbScene = res.scene;
        this._monsterGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Monster 400 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._monsterGlbPromise = null;
        this._monsterGlbError = err;
        console.warn('[Bike3DBuilder] Monster 400 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._monsterGlbPromise;
  },

  _attachMonsterGlbRig(rig) {
    if (!this._monsterGlbScene || rig.glbMonster) return;
    const cloned = this._monsterGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.00;
    const offX = 0.095;
    const offY = -0.870;
    const forkDir = { x: 0.51504, y: -0.85717 };
    const fAxle = { x: 0.79248, y: 0.37695 };
    const rAxle = { x: -0.71500, y: 0.35500 };
    const htTop = { x: 0.29500, y: 1.13500 };
    const htBot = { x: 0.36299, y: 1.02185 };
    const bbCtr = { x: -0.15500, y: 0.36500 };
    const mainPivot = { x: -0.165, y: 0.460 };
    const rockerPivot = { x: -0.195, y: 0.625 };
    const rockerRear = { x: -0.315, y: 0.660 };
    const shockRear = { x: -0.160, y: 0.745 };
    const shockFront = { x: 0.122, y: 0.680 };

    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);
    const shRelX = shockRear.x - rockerPivot.x;
    const shRelY = shockRear.y - rockerPivot.y;
    const shUpperOff = 0.044;
    const shYokeLen = 0.048;
    const restShLen = Math.hypot(shockRear.x - shockFront.x, shockRear.y - shockFront.y);
    const restCoilLen = restShLen - shUpperOff - shYokeLen;

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; }
    });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockCoilNode = cloned.getObjectByName('ShockCoil');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    let glbShockCoilAxis = null;
    if (glbShockCoilNode && glbShockCoilNode.parent) {
      const coilParent = glbShockCoilNode.parent;
      glbShockCoilAxis = new THREE.Group();
      glbShockCoilAxis.position.copy(glbShockCoilNode.position);
      glbShockCoilAxis.rotation.z = restShBodyAng;
      coilParent.remove(glbShockCoilNode);
      glbShockCoilNode.position.set(0, 0, 0);
      glbShockCoilNode.rotation.z = -restShBodyAng;
      glbShockCoilAxis.add(glbShockCoilNode);
      coilParent.add(glbShockCoilAxis);
    }

    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.375);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.355);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.monster && BIKE_SPECS.monster.defaultFork) || 'monster_400';
    const defaultShockId = (BIKE_SPECS.monster && BIKE_SPECS.monster.defaultShock) || 'monster_380';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'monster', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockCoilAxis) glbShockCoilAxis.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbMonster = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockCoilAxis, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.350,
      mainPivot, rockerPivot, rockerRear, shockFront, shockRear,
      L_cs, L_ss, L_rocker, restCsAng, restSsAng, restRockerAng,
      restShBodyAng, restShShaftAng, shRelX, shRelY, shUpperOff, shYokeLen, restCoilLen,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.320 * sFrame + offX, barWY: 1.210 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.288 * sFrame + offX, saddleWY: 0.935 * sFrame + offY,
      riderShiftX: -0.025, riderShiftY: -0.095
    };
  },

  _ensureHabit3Glb() {
    if (this._habit3GlbPromise) return this._habit3GlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._habit3GlbPromise = GLBLoader.load('assets/cannondale-habit3.glb')
      .then((res) => {
        this._habit3GlbScene = res.scene;
        this._habit3GlbReady = true;
        console.log('[Bike3DBuilder] Loaded Cannondale Habit 3 (2025) GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._habit3GlbPromise = null;
        this._habit3GlbError = err;
        console.warn('[Bike3DBuilder] Cannondale Habit 3 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._habit3GlbPromise;
  },

  _attachHabit3GlbRig(rig) {
    if (!this._habit3GlbScene || rig.glbHabit3) return;
    const cloned = this._habit3GlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.06;
    const offX = 0.025;
    const offY = -0.765;
    const forkDir = { x: 0.41469, y: -0.90996 };
    const fAxle = { x: 0.63302, y: 0.39048 };
    const rAxle = { x: -0.61000, y: 0.37000 };
    const htTop = { x: 0.32000, y: 1.00500 };
    const htBot = { x: 0.36769, y: 0.90035 };
    const bbCtr = { x: -0.16200, y: 0.33500 };
    const mainPivot = { x: -0.162, y: 0.432 };
    const rockerPivot = { x: -0.180, y: 0.545 };
    const rockerRear = { x: -0.245, y: 0.585 };
    const shockRear = { x: -0.165, y: 0.635 };
    const shockFront = { x: 0.085, y: 0.685 };

    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);
    const shRelX = shockRear.x - rockerPivot.x;
    const shRelY = shockRear.y - rockerPivot.y;

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; }
    });

    const glbFrontTri = cloned.getObjectByName('FrontTriangle');
    const dropper = this._setupGlbDropper(glbFrontTri, { colX: -0.252, colY: 0.818, ux: -0.2867, uy: 0.9580, xMaxCut: -0.05, saddleMinH: 0.140, maxDrop: 0.125 });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.370);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.40 / 0.370);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.habit3 && BIKE_SPECS.habit3.defaultFork) || 'rs_pike_select';
    const defaultShockId = (BIKE_SPECS.habit3 && BIKE_SPECS.habit3.defaultShock) || 'rs_deluxe';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'habit3', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbHabit3 = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, dropper, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.168,
      mainPivot, rockerPivot, rockerRear, shockFront, shockRear,
      L_cs, L_ss, L_rocker, restCsAng, restSsAng, restRockerAng,
      restShBodyAng, restShShaftAng, shRelX, shRelY,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.336 * sFrame + offX, barWY: 1.070 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.295 * sFrame + offX, saddleWY: 0.985 * sFrame + offY,
      riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureNomadGlb() {
    if (this._nomadGlbPromise) return this._nomadGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._nomadGlbPromise = GLBLoader.load('assets/santa-cruz-nomad.glb?v=20270102j')
      .then((res) => {
        this._nomadGlbScene = res.scene;
        this._nomadGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Santa Cruz Nomad MX VPP GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._nomadGlbPromise = null;
        this._nomadGlbError = err;
        console.warn('[Bike3DBuilder] Santa Cruz Nomad GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._nomadGlbPromise;
  },

  _attachNomadGlbRig(rig) {
    if (!this._nomadGlbScene || rig.glbNomad) return;
    const cloned = this._nomadGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.06;
    const offX = 0.022;
    const offY = -0.790;
    const forkDir = { x: 0.44620, y: -0.89493 };
    const fAxle = { x: 0.68471, y: 0.37577 };
    const rAxle = { x: -0.61800, y: 0.35400 };
    const htTop = { x: 0.32500, y: 1.03000 };
    const htBot = { x: 0.37765, y: 0.92440 };
    const bbCtr = { x: -0.17200, y: 0.34000 };

    // TRUE COUNTER-ROTATING 4-BAR LOWER-LINK VPP PIVOTS!
    const upFrame = { x: -0.176, y: 0.625 };
    const upSwing0 = { x: -0.138, y: 0.518 };
    const loFrame = { x: -0.178, y: 0.402 };
    const loSwing0 = { x: -0.244, y: 0.354 };
    const shTop = { x: 0.056, y: 0.478 };
    const shBot0 = { x: -0.166, y: 0.468 };

    const vppLenUp = Math.hypot(upSwing0.x - upFrame.x, upSwing0.y - upFrame.y);
    const vppLenCoupler = Math.hypot(upSwing0.x - loSwing0.x, upSwing0.y - loSwing0.y);
    const vppAngUp0 = Math.atan2(upSwing0.y - upFrame.y, upSwing0.x - upFrame.x);
    const vppAngCoupler0 = Math.atan2(upSwing0.y - loSwing0.y, upSwing0.x - loSwing0.x);
    const restShBodyAng = Math.atan2(shBot0.y - shTop.y, shBot0.x - shTop.x);
    const restShShaftAng = Math.atan2(shTop.y - shBot0.y, shTop.x - shBot0.x);

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; }
    });

    const glbFrontTri = cloned.getObjectByName('FrontTriangle');
    const dropper = this._setupGlbDropper(glbFrontTri, { colX: -0.264, colY: 0.840, ux: -0.2822, uy: 0.9594, xMaxCut: -0.05, saddleMinH: 0.165, maxDrop: 0.145 });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbUpperVpp = cloned.getObjectByName('UpperVppLink');
    const glbLowerVpp = cloned.getObjectByName('LowerVppLink');
    const glbRearTriangle = cloned.getObjectByName('RearTriangle');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.375);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.354);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.nomad && BIKE_SPECS.nomad.defaultFork) || 'rs_zeb_black';
    const defaultShockId = (BIKE_SPECS.nomad && BIKE_SPECS.nomad.defaultShock) || 'rs_superdeluxe';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'nomad', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbNomad = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbUpperVpp, glbLowerVpp, glbRearTriangle, glbShockBody, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, dropper, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.214,
      upFrame, upSwing0, loFrame, loSwing0, rAxle0: rAxle, shTop, shBot0,
      vppLenUp, vppLenCoupler, vppAngUp0, vppAngCoupler0, restShBodyAng, restShShaftAng,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shTop.x * sFrame + offX, shTopWY: shTop.y * sFrame + offY,
      shBotWX: shBot0.x * sFrame + offX, shBotWY: shBot0.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.340 * sFrame + offX, barWY: 1.098 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.312 * sFrame + offX, saddleWY: 1.032 * sFrame + offY,
      riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureGrimDonutGlb() {
    if (this._grimDonutGlbPromise) return this._grimDonutGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._grimDonutGlbPromise = GLBLoader.load('assets/grim-donut-v2.glb')
      .then((res) => {
        this._grimDonutGlbScene = res.scene;
        this._grimDonutGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Pinkbike Grim Donut V2 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._grimDonutGlbPromise = null;
        this._grimDonutGlbError = err;
        console.warn('[Bike3DBuilder] Grim Donut V2 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._grimDonutGlbPromise;
  },

  _attachGrimDonutGlbRig(rig) {
    if (!this._grimDonutGlbScene || rig.glbGrimDonut) return;
    const cloned = this._grimDonutGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.04;
    const offX = 0.025;
    const offY = -0.815;
    const forkDir = { x: 0.54464, y: -0.83867 }; // Legendary 57.0 deg Grim Donut head angle!
    const fAxle = { x: 0.77070, y: 0.38076 };
    const rAxle = { x: -0.64000, y: 0.37500 };
    const htTop = { x: 0.32000, y: 1.00500 };
    const htBot = { x: 0.38263, y: 0.90855 };
    const bbCtr = { x: -0.17500, y: 0.33500 };
    const mainPivot = { x: -0.185, y: 0.425 };
    const rockerPivot = { x: -0.195, y: 0.578 };
    const rockerRear = { x: -0.238, y: 0.625 };
    const shockTop = { x: -0.112, y: 0.592 }; // Moving upper eye bolted to RockerLink!
    const shockBot = { x: -0.105, y: 0.378 }; // Fixed lower clevis on frame!

    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockBot.y - shockTop.y, shockBot.x - shockTop.x);
    const restShShaftAng = Math.atan2(shockTop.y - shockBot.y, shockTop.x - shockBot.x);
    const shTopRelX = shockTop.x - rockerPivot.x;
    const shTopRelY = shockTop.y - rockerPivot.y;

    const glbRoot = new THREE.Group();
    glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group();
    glbChassis.position.set(offX, offY, 0);
    glbChassis.scale.setScalar(sFrame);
    glbChassis.add(cloned);

    cloned.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; }
    });

    const glbFrontTri = cloned.getObjectByName('FrontTriangle');
    const dropper = this._setupGlbDropper(glbFrontTri, { colX: -0.244, colY: 0.815, ux: -0.1644, uy: 0.9864, xMaxCut: -0.08, saddleMinH: 0.175, maxDrop: 0.155 });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group();
      glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode);
      glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode);
      dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group();
    const glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.375);
    if (glbFrontWheelNode) {
      if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode);
      glbFrontWheelNode.position.set(0, 0, 0);
      glbFrontWheelInner.add(glbFrontWheelNode);
    }
    glbFrontWheel.add(glbFrontWheelInner);

    const glbRearWheel = new THREE.Group();
    const glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.40 / 0.375);
    if (glbRearWheelNode) {
      if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode);
      glbRearWheelNode.position.set(0, 0, 0);
      glbRearWheelInner.add(glbRearWheelNode);
    }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.grimdonut && BIKE_SPECS.grimdonut.defaultFork) || 'fox40_silver_pink';
    const defaultShockId = (BIKE_SPECS.grimdonut && BIKE_SPECS.grimdonut.defaultShock) || 'fox_floatx2';
    const wantV10Fox40 = this._isV10Fox40Fork(rig.forkSpec);
    if (wantV10Fox40 && !this._v10GlbScene) this._ensureV10Glb();
    const isCustomFork = !!(rig.forkSpec && (rig.forkSpec.id !== defaultForkId || (wantV10Fox40 && this._v10GlbScene)));
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);

    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'grimdonut', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot);
    rig.frameGroup.visible = false;
    rig.frontPivot.visible = false;

    rig.glbGrimDonut = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, dropper, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.228,
      mainPivot, rockerPivot, rockerRear, shockTop, shockBot,
      L_cs, L_ss, L_rocker, restCsAng, restSsAng, restRockerAng,
      restShBodyAng, restShShaftAng, shTopRelX, shTopRelY,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockTop.x * sFrame + offX, shTopWY: shockTop.y * sFrame + offY,
      shBotWX: shockBot.x * sFrame + offX, shBotWY: shockBot.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.312 * sFrame + offX, barWY: 1.080 * sFrame + offY,
      crankR: 0.170 * sFrame,
      saddleWX: -0.274 * sFrame + offX, saddleWY: 1.010 * sFrame + offY,
      riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureSenderGlb() {
    if (this._senderGlbPromise) return this._senderGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._senderGlbPromise = GLBLoader.load('assets/canyon-sender.glb?v=20270101o')
      .then((res) => {
        this._senderGlbScene = res.scene;
        this._senderGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Canyon Sender CFR GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._senderGlbPromise = null;
        this._senderGlbError = err;
        console.warn('[Bike3DBuilder] Canyon Sender GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._senderGlbPromise;
  },

  _attachSenderGlbRig(rig) {
    if (!this._senderGlbScene || rig.glbSender) return;
    const cloned = this._senderGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.08, offX = 0.018, offY = -0.800;
    const forkDir = { x: 0.45399, y: -0.89101 };
    const fAxle = { x: 0.67285, y: 0.37691 }, rAxle = { x: -0.63000, y: 0.35400 };
    const htTop = { x: 0.31000, y: 1.04500 }, htBot = { x: 0.36902, y: 0.92917 };
    const bbCtr = { x: -0.17200, y: 0.34000 };
    const mainPivot = { x: -0.178, y: 0.382 }, rockerPivot = { x: -0.165, y: 0.562 }, rockerRear = { x: -0.268, y: 0.570 };
    const lowerPivot = { x: -0.196, y: 0.452 }, mxBot = { x: -0.248, y: 0.418 };
    const shockFront = { x: 0.052, y: 0.618 }, shockRear = { x: -0.221, y: 0.507 };
    const shUpperOff = 0.046, shYokeLen = 0.072;
    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const L_mx = Math.hypot(mxBot.x - rockerRear.x, mxBot.y - rockerRear.y);
    const L_low = Math.hypot(mxBot.x - lowerPivot.x, mxBot.y - lowerPivot.y);
    const restCsAng = Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restMxAng = Math.atan2(mxBot.y - rockerRear.y, mxBot.x - rockerRear.x);
    const restLowerAng = Math.atan2(mxBot.y - lowerPivot.y, mxBot.x - lowerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);
    const restShLen = Math.hypot(shockRear.x - shockFront.x, shockRear.y - shockFront.y);
    const restCoilLen = Math.max(0.05, restShLen - shUpperOff - shYokeLen);

    const glbRoot = new THREE.Group(); glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group(); glbChassis.position.set(offX, offY, 0); glbChassis.scale.setScalar(sFrame); glbChassis.add(cloned);
    cloned.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; } });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbMxLink = cloned.getObjectByName('MxLink');
    const glbLowerLink = cloned.getObjectByName('LowerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockCoilNode = cloned.getObjectByName('ShockCoil');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group(); glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode); glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode); dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    let glbShockCoilAxis = null;
    if (glbShockCoilNode && glbShockCoilNode.parent) {
      const shParent = glbShockCoilNode.parent;
      glbShockCoilAxis = new THREE.Group();
      glbShockCoilAxis.position.set(shockFront.x + Math.cos(restShBodyAng) * shUpperOff, shockFront.y + Math.sin(restShBodyAng) * shUpperOff, 0);
      glbShockCoilAxis.rotation.z = restShBodyAng;
      const unrot = new THREE.Group(); unrot.rotation.z = -restShBodyAng;
      glbShockCoilAxis.add(unrot); shParent.add(glbShockCoilAxis);
      shParent.remove(glbShockCoilNode); glbShockCoilNode.position.set(0, 0, 0); unrot.add(glbShockCoilNode);
    }

    const glbFrontWheel = new THREE.Group(), glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.368);
    if (glbFrontWheelNode) { if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode); glbFrontWheelNode.position.set(0, 0, 0); glbFrontWheelInner.add(glbFrontWheelNode); }
    glbFrontWheel.add(glbFrontWheelInner);
    const glbRearWheel = new THREE.Group(), glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.348);
    if (glbRearWheelNode) { if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode); glbRearWheelNode.position.set(0, 0, 0); glbRearWheelInner.add(glbRearWheelNode); }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.sender && BIKE_SPECS.sender.defaultFork) || 'fox40';
    const defaultShockId = (BIKE_SPECS.sender && BIKE_SPECS.sender.defaultShock) || 'fox_dhx2';
    const wantV10Fox40 = this._isV10Fox40Fork(rig.forkSpec);
    if (wantV10Fox40 && !this._v10GlbScene) this._ensureV10Glb();
    const isCustomFork = !!(rig.forkSpec && (rig.forkSpec.id !== defaultForkId || (wantV10Fox40 && this._v10GlbScene)));
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'sender', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockCoilAxis) glbShockCoilAxis.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot); rig.frameGroup.visible = false; rig.frontPivot.visible = false;

    rig.glbSender = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbMxLink, glbLowerLink, glbShockBody, glbShockCoilAxis, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.222,
      mainPivot, rockerPivot, rockerRear, lowerPivot, mxBot, shockFront, shockRear, L_cs, L_ss, L_rocker, L_mx, L_low,
      shUpperOff, shYokeLen, restShLen, restCoilLen, restCsAng, restSsAng, restRockerAng, restMxAng, restLowerAng, restShBodyAng, restShShaftAng,
      lowShRelX: shockRear.x - lowerPivot.x, lowShRelY: shockRear.y - lowerPivot.y,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.312 * sFrame + offX, barWY: 1.115 * sFrame + offY, crankR: 0.170 * sFrame,
      saddleWX: -0.268 * sFrame + offX, saddleWY: 0.895 * sFrame + offY, riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureTorqueGlb() {
    if (this._torqueGlbPromise) return this._torqueGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._torqueGlbPromise = GLBLoader.load('assets/canyon-torque-cf7.glb?v=20270102a')
      .then((res) => {
        this._torqueGlbScene = res.scene;
        this._torqueGlbReady = true;
        console.log('[Bike3DBuilder] Loaded Canyon Torque CF 7 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._torqueGlbPromise = null;
        this._torqueGlbError = err;
        console.warn('[Bike3DBuilder] Canyon Torque CF 7 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._torqueGlbPromise;
  },

  _attachTorqueGlbRig(rig) {
    if (!this._torqueGlbScene || rig.glbTorque) return;
    const cloned = this._torqueGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.06, offX = 0.020, offY = -0.785;
    const forkDir = { x: 0.44620, y: -0.89493 };
    const fAxle = { x: 0.65960, y: 0.37973 }, rAxle = { x: -0.61500, y: 0.35400 };
    const htTop = { x: 0.32000, y: 1.02500 }, htBot = { x: 0.37354, y: 0.91761 };
    const bbCtr = { x: -0.17200, y: 0.34000 };
    // Authentic Canyon Torque CF 7 Triple-Phase 4-Bar Horst-Link + Seatstay Shock-Extension Yoke!
    const mainPivot = { x: -0.175, y: 0.380 };
    const horstPivot = { x: -0.576, y: 0.334 };
    const rockerPivot = { x: -0.188, y: 0.552 };
    const rockerRear = { x: -0.272, y: 0.574 };
    const shockFront = { x: 0.078, y: 0.722 };
    const shockRear = { x: -0.178, y: 0.625 };
    const L_cs = Math.hypot(horstPivot.x - mainPivot.x, horstPivot.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - horstPivot.x, rockerRear.y - horstPivot.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(horstPivot.y - mainPivot.y, horstPivot.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - horstPivot.y, rockerRear.x - horstPivot.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);

    const glbRoot = new THREE.Group(); glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group(); glbChassis.position.set(offX, offY, 0); glbChassis.scale.setScalar(sFrame); glbChassis.add(cloned);
    cloned.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; } });

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), { colX: -0.260, colY: 0.835, ux: -0.225, uy: 0.974, xMaxCut: -0.08, saddleMinH: 0.165, maxDrop: 0.145 });
    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group(); glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode); glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode); dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group(), glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.368);
    if (glbFrontWheelNode) { if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode); glbFrontWheelNode.position.set(0, 0, 0); glbFrontWheelInner.add(glbFrontWheelNode); }
    glbFrontWheel.add(glbFrontWheelInner);
    const glbRearWheel = new THREE.Group(), glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.348);
    if (glbRearWheelNode) { if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode); glbRearWheelNode.position.set(0, 0, 0); glbRearWheelInner.add(glbRearWheelNode); }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.torque && BIKE_SPECS.torque.defaultFork) || 'rs_zeb_black';
    const defaultShockId = (BIKE_SPECS.torque && BIKE_SPECS.torque.defaultShock) || 'rs_superdeluxe';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'torque', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot); rig.frameGroup.visible = false; rig.frontPivot.visible = false;

    rig.glbTorque = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, dropper, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.190,
      mainPivot, horstPivot, rockerPivot, rockerRear, shockFront, shockRear, L_cs, L_ss, L_rocker,
      restCsAng, restSsAng, restRockerAng, restShBodyAng, restShShaftAng,
      axRelX: rAxle.x - horstPivot.x, axRelY: rAxle.y - horstPivot.y,
      ssShRelX: shockRear.x - horstPivot.x, ssShRelY: shockRear.y - horstPivot.y,
      shRelX: shockRear.x - rockerPivot.x, shRelY: shockRear.y - rockerPivot.y,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.335 * sFrame + offX, barWY: 1.095 * sFrame + offY, crankR: 0.170 * sFrame,
      saddleWX: -0.300 * sFrame + offX, saddleWY: 1.025 * sFrame + offY, riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureTuesGlb() {
    if (this._tuesGlbPromise) return this._tuesGlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._tuesGlbPromise = GLBLoader.load('assets/yt-tues-core4.glb?v=20270102f')
      .then((res) => {
        this._tuesGlbScene = res.scene;
        this._tuesGlbReady = true;
        console.log('[Bike3DBuilder] Loaded YT Tues Core 4 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._tuesGlbPromise = null;
        this._tuesGlbError = err;
        console.warn('[Bike3DBuilder] YT Tues Core 4 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._tuesGlbPromise;
  },

  _attachTuesGlbRig(rig) {
    if (!this._tuesGlbScene || rig.glbTues) return;
    const cloned = this._tuesGlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.08, offX = 0.018, offY = -0.800;
    const forkDir = { x: 0.45088, y: -0.89259 };
    const fAxle = { x: 0.67552, y: 0.37565 }, rAxle = { x: -0.62500, y: 0.35400 };
    const htTop = { x: 0.31500, y: 1.04500 }, htBot = { x: 0.37361, y: 0.92896 };
    const bbCtr = { x: -0.17200, y: 0.34000 };
    const mainPivot = { x: -0.185, y: 0.376 }, rockerPivot = { x: -0.025, y: 0.492 }, rockerRear = { x: -0.175, y: 0.502 };
    const shockFront = { x: 0.065, y: 0.648 }, shockRear = { x: -0.128, y: 0.432 };
    const L_cs = Math.hypot(rAxle.x - mainPivot.x, rAxle.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - rAxle.x, rockerRear.y - rAxle.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(rAxle.y - mainPivot.y, rAxle.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - rAxle.y, rockerRear.x - rAxle.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);

    const glbRoot = new THREE.Group(); glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group(); glbChassis.position.set(offX, offY, 0); glbChassis.scale.setScalar(sFrame); glbChassis.add(cloned);
    cloned.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; } });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group(); glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode); glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode); dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    const glbFrontWheel = new THREE.Group(), glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.368);
    if (glbFrontWheelNode) { if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode); glbFrontWheelNode.position.set(0, 0, 0); glbFrontWheelInner.add(glbFrontWheelNode); }
    glbFrontWheel.add(glbFrontWheelInner);
    const glbRearWheel = new THREE.Group(), glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.348);
    if (glbRearWheelNode) { if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode); glbRearWheelNode.position.set(0, 0, 0); glbRearWheelInner.add(glbRearWheelNode); }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.tues && BIKE_SPECS.tues.defaultFork) || 'fox40';
    const defaultShockId = (BIKE_SPECS.tues && BIKE_SPECS.tues.defaultShock) || 'fox_floatx2';
    const wantV10Fox40 = this._isV10Fox40Fork(rig.forkSpec);
    if (wantV10Fox40 && !this._v10GlbScene) this._ensureV10Glb();
    const isCustomFork = !!(rig.forkSpec && (rig.forkSpec.id !== defaultForkId || (wantV10Fox40 && this._v10GlbScene)));
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'tues', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot); rig.frameGroup.visible = false; rig.frontPivot.visible = false;

    rig.glbTues = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.222,
      mainPivot, rockerPivot, rockerRear, shockFront, shockRear, L_cs, L_ss, L_rocker,
      restCsAng, restSsAng, restRockerAng, restShBodyAng, restShShaftAng,
      shRelX: shockRear.x - rockerPivot.x, shRelY: shockRear.y - rockerPivot.y,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.315 * sFrame + offX, barWY: 1.115 * sFrame + offY, crankR: 0.170 * sFrame,
      saddleWX: -0.270 * sFrame + offX, saddleWY: 0.925 * sFrame + offY, riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureStatus2Glb() {
    if (this._status2GlbPromise) return this._status2GlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._status2GlbPromise = GLBLoader.load('assets/specialized-status2.glb?v=20270102l')
      .then((res) => {
        this._status2GlbScene = res.scene;
        this._status2GlbReady = true;
        console.log('[Bike3DBuilder] Loaded Specialized Status 2 170 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._status2GlbPromise = null;
        this._status2GlbError = err;
        console.warn('[Bike3DBuilder] Specialized Status 2 GLB failed to load; keeping procedural fallback:', err);
        return null;
      });
    return this._status2GlbPromise;
  },

  _attachStatus2GlbRig(rig) {
    if (!this._status2GlbScene || rig.glbStatus2) return;
    const cloned = this._status2GlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.06, offX = 0.020, offY = -0.785;
    const forkDir = { x: 0.44620, y: -0.89493 };
    const fAxle = { x: 0.65505, y: 0.37331 }, rAxle = { x: -0.61800, y: 0.35400 };
    const htTop = { x: 0.31500, y: 1.01500 }, htBot = { x: 0.36854, y: 0.90761 };
    const bbCtr = { x: -0.17200, y: 0.34000 };
    const mainPivot = { x: -0.176, y: 0.398 }, horstPivot = { x: -0.562, y: 0.338 };
    const rockerPivot = { x: -0.136, y: 0.526 }, rockerRear = { x: -0.256, y: 0.548 };
    const shockFront = { x: 0.068, y: 0.692 }, shockRear = { x: -0.196, y: 0.546 };
    const shUpperOff = 0.046, shYokeLen = 0.098;
    const L_cs = Math.hypot(horstPivot.x - mainPivot.x, horstPivot.y - mainPivot.y);
    const L_ss = Math.hypot(rockerRear.x - horstPivot.x, rockerRear.y - horstPivot.y);
    const L_rocker = Math.hypot(rockerRear.x - rockerPivot.x, rockerRear.y - rockerPivot.y);
    const restCsAng = Math.atan2(horstPivot.y - mainPivot.y, horstPivot.x - mainPivot.x);
    const restSsAng = Math.atan2(rockerRear.y - horstPivot.y, rockerRear.x - horstPivot.x);
    const restRockerAng = Math.atan2(rockerRear.y - rockerPivot.y, rockerRear.x - rockerPivot.x);
    const restShBodyAng = Math.atan2(shockRear.y - shockFront.y, shockRear.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear.y, shockFront.x - shockRear.x);
    const restShLen = Math.hypot(shockRear.x - shockFront.x, shockRear.y - shockFront.y);
    const restCoilLen = Math.max(0.05, restShLen - shUpperOff - shYokeLen);

    const glbRoot = new THREE.Group(); glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group(); glbChassis.position.set(offX, offY, 0); glbChassis.scale.setScalar(sFrame); glbChassis.add(cloned);
    cloned.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; } });

    const dropper = this._setupGlbDropper(cloned.getObjectByName('FrontTriangle'), { colX: -0.258, colY: 0.855, ux: -0.262, uy: 0.965, xMaxCut: -0.08, saddleMinH: 0.165, maxDrop: 0.145 });
    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockCoilNode = cloned.getObjectByName('ShockCoil');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group(); glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode); glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode); dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    let glbShockCoilAxis = null;
    if (glbShockCoilNode && glbShockCoilNode.parent) {
      const shParent = glbShockCoilNode.parent;
      glbShockCoilAxis = new THREE.Group();
      glbShockCoilAxis.position.set(shockFront.x + Math.cos(restShBodyAng) * shUpperOff, shockFront.y + Math.sin(restShBodyAng) * shUpperOff, 0);
      glbShockCoilAxis.rotation.z = restShBodyAng;
      const unrot = new THREE.Group(); unrot.rotation.z = -restShBodyAng;
      glbShockCoilAxis.add(unrot); shParent.add(glbShockCoilAxis);
      shParent.remove(glbShockCoilNode); glbShockCoilNode.position.set(0, 0, 0); unrot.add(glbShockCoilNode);
    }

    const glbFrontWheel = new THREE.Group(), glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.376);
    if (glbFrontWheelNode) { if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode); glbFrontWheelNode.position.set(0, 0, 0); glbFrontWheelInner.add(glbFrontWheelNode); }
    glbFrontWheel.add(glbFrontWheelInner);
    const glbRearWheel = new THREE.Group(), glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.354);
    if (glbRearWheelNode) { if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode); glbRearWheelNode.position.set(0, 0, 0); glbRearWheelInner.add(glbRearWheelNode); }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.status2 && BIKE_SPECS.status2.defaultFork) || 'fox38_black';
    const defaultShockId = (BIKE_SPECS.status2 && BIKE_SPECS.status2.defaultShock) || 'fox_dhx2_170';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'status2', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockCoilAxis) glbShockCoilAxis.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot); rig.frameGroup.visible = false; rig.frontPivot.visible = false;

    rig.glbStatus2 = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbShockBody, glbShockCoilAxis, glbShockShaft,
      glbCrank, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, dropper, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.190,
      mainPivot, horstPivot, rockerPivot, rockerRear, shockFront, shockRear, L_cs, L_ss, L_rocker,
      shUpperOff, shYokeLen, restShLen, restCoilLen, restCsAng, restSsAng, restRockerAng, restShBodyAng, restShShaftAng,
      axRelX: rAxle.x - horstPivot.x, axRelY: rAxle.y - horstPivot.y,
      shRelX: shockRear.x - rockerPivot.x, shRelY: shockRear.y - rockerPivot.y,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear.x * sFrame + offX, shBotWY: shockRear.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.330 * sFrame + offX, barWY: 1.090 * sFrame + offY, crankR: 0.170 * sFrame,
      saddleWX: -0.305 * sFrame + offX, saddleWY: 1.045 * sFrame + offY, riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _ensureDemo11Glb() {
    if (this._demo11GlbPromise) return this._demo11GlbPromise;
    if (typeof GLBLoader === 'undefined') return null;
    this._demo11GlbPromise = GLBLoader.load('assets/specialized-demo11.glb?v=20270102n')
      .then((res) => {
        this._demo11GlbScene = res.scene;
        this._demo11GlbReady = true;
        console.log('[Bike3DBuilder] Loaded Specialized S-Works Demo 11 GLB');
        if (typeof Bike3DPreview !== 'undefined') Bike3DPreview.refreshAll();
        return res.scene;
      })
      .catch((err) => {
        this._demo11GlbPromise = null;
        this._demo11GlbError = err;
        console.warn('[Bike3DBuilder] Demo 11 GLB failed to load:', err);
        return null;
      });
    return this._demo11GlbPromise;
  },

  _attachDemo11GlbRig(rig) {
    if (!this._demo11GlbScene || rig.glbDemo11) return;
    const cloned = this._demo11GlbScene.clone(true);
    cloned.updateMatrixWorld(true);

    const sFrame = 1.09, offX = 0.025, offY = -0.798;
    const forkDir = { x: 0.46462, y: -0.88551 };
    const fAxle = { x: 0.64674, y: 0.37011 }, rAxle = { x: -0.62400, y: 0.35400 };
    const htTop = { x: 0.28500, y: 0.97800 }, htBot = { x: 0.33600, y: 0.88000 };
    const bbCtr = { x: -0.17200, y: 0.34000 };
    const mainPivot  = { x: -0.165, y: 0.418 };
    const horstPivot = { x: -0.578, y: 0.336 };
    const upFrame    = { x: -0.195, y: 0.592 };
    const upRear0    = { x: -0.305, y: 0.586 };
    const csPush0    = { x: -0.065, y: 0.398 };
    const bellFrame  = { x: -0.060, y: 0.492 };
    const bellFront0 = { x: -0.008, y: 0.468 };
    const shockRear0 = { x: -0.118, y: 0.526 };
    const shockFront = { x:  0.115, y: 0.668 };
    const shUpperOff = 0.046, shYokeLen = 0.062;
    const L_cs   = Math.hypot(horstPivot.x - mainPivot.x, horstPivot.y - mainPivot.y);
    const L_ss   = Math.hypot(upRear0.x - horstPivot.x, upRear0.y - horstPivot.y);
    const L_rk   = Math.hypot(upRear0.x - upFrame.x, upRear0.y - upFrame.y);
    const L_push = Math.hypot(bellFront0.x - csPush0.x, bellFront0.y - csPush0.y);
    const L_bFr  = Math.hypot(bellFront0.x - bellFrame.x, bellFront0.y - bellFrame.y);
    const restCsAng = Math.atan2(horstPivot.y - mainPivot.y, horstPivot.x - mainPivot.x);
    const restSsAng = Math.atan2(upRear0.y - horstPivot.y, upRear0.x - horstPivot.x);
    const restRkAng = Math.atan2(upRear0.y - upFrame.y, upRear0.x - upFrame.x);
    const restPushAng = Math.atan2(bellFront0.y - csPush0.x * 0 - csPush0.y, bellFront0.x - csPush0.x);
    const restBellAng = Math.atan2(bellFront0.y - bellFrame.y, bellFront0.x - bellFrame.x);
    const restShBodyAng = Math.atan2(shockRear0.y - shockFront.y, shockRear0.x - shockFront.x);
    const restShShaftAng = Math.atan2(shockFront.y - shockRear0.y, shockFront.x - shockRear0.x);
    const restShLen = Math.hypot(shockRear0.x - shockFront.x, shockRear0.y - shockFront.y);
    const restCoilLen = Math.max(0.05, restShLen - shUpperOff - shYokeLen);

    const glbRoot = new THREE.Group(); glbRoot.frustumCulled = false;
    const glbChassis = new THREE.Group(); glbChassis.position.set(offX, offY, 0); glbChassis.scale.setScalar(sFrame); glbChassis.add(cloned);
    cloned.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; obj.frustumCulled = false; } });

    const glbSteering = cloned.getObjectByName('SteeringAssembly');
    const glbStockForkUpper = cloned.getObjectByName('StockForkUpper');
    const glbCockpit = cloned.getObjectByName('Cockpit');
    const glbForkLowers = cloned.getObjectByName('FrontForkLowers');
    const glbFrontWheelNode = cloned.getObjectByName('FrontWheel');
    const glbRearWheelNode = cloned.getObjectByName('RearWheel');
    const glbChainstays = cloned.getObjectByName('Chainstays');
    const glbSeatstays = cloned.getObjectByName('Seatstays');
    const glbRockerLink = cloned.getObjectByName('RockerLink');
    const glbPushLink = cloned.getObjectByName('PushLink');
    const glbLowerLink = cloned.getObjectByName('LowerLink');
    const glbShockBody = cloned.getObjectByName('ShockBody');
    const glbShockCoilNode = cloned.getObjectByName('ShockCoil');
    const glbShockShaft = cloned.getObjectByName('ShockShaft');
    const glbCrank = cloned.getObjectByName('Crankset');
    const glbHighGearIdler = cloned.getObjectByName('HighGearIdler');
    const glbDrivetrainNode = cloned.getObjectByName('Drivetrain');
    let glbDrivetrain = null;
    if (glbDrivetrainNode && glbDrivetrainNode.parent) {
      const dtParent = glbDrivetrainNode.parent;
      glbDrivetrain = new THREE.Group(); glbDrivetrain.position.set(bbCtr.x, bbCtr.y, 0);
      dtParent.remove(glbDrivetrainNode); glbDrivetrainNode.position.set(-bbCtr.x, -bbCtr.y, 0);
      glbDrivetrain.add(glbDrivetrainNode); dtParent.add(glbDrivetrain);
    }
    const restChainAng = Math.atan2(rAxle.y - bbCtr.y, rAxle.x - bbCtr.x);

    let glbShockCoilAxis = null;
    if (glbShockCoilNode && glbShockCoilNode.parent) {
      const shParent = glbShockCoilNode.parent;
      glbShockCoilAxis = new THREE.Group();
      glbShockCoilAxis.position.set(shockFront.x + Math.cos(restShBodyAng) * shUpperOff, shockFront.y + Math.sin(restShBodyAng) * shUpperOff, 0);
      glbShockCoilAxis.rotation.z = restShBodyAng;
      const unrot = new THREE.Group(); unrot.rotation.z = -restShBodyAng;
      glbShockCoilAxis.add(unrot); shParent.add(glbShockCoilAxis);
      shParent.remove(glbShockCoilNode); glbShockCoilNode.position.set(0, 0, 0); unrot.add(glbShockCoilNode);
    }

    const glbFrontWheel = new THREE.Group(), glbFrontWheelInner = new THREE.Group();
    glbFrontWheelInner.scale.setScalar(0.40 / 0.368);
    if (glbFrontWheelNode) { if (glbFrontWheelNode.parent) glbFrontWheelNode.parent.remove(glbFrontWheelNode); glbFrontWheelNode.position.set(0, 0, 0); glbFrontWheelInner.add(glbFrontWheelNode); }
    glbFrontWheel.add(glbFrontWheelInner);
    const glbRearWheel = new THREE.Group(), glbRearWheelInner = new THREE.Group();
    glbRearWheelInner.scale.setScalar(0.355 / 0.348);
    if (glbRearWheelNode) { if (glbRearWheelNode.parent) glbRearWheelNode.parent.remove(glbRearWheelNode); glbRearWheelNode.position.set(0, 0, 0); glbRearWheelInner.add(glbRearWheelNode); }
    glbRearWheel.add(glbRearWheelInner);

    const defaultForkId = (BIKE_SPECS.demo11 && BIKE_SPECS.demo11.defaultFork) || 'ohlins_dh38';
    const defaultShockId = (BIKE_SPECS.demo11 && BIKE_SPECS.demo11.defaultShock) || 'ohlins_ttx';
    const isCustomFork = !!(rig.forkSpec && rig.forkSpec.id !== defaultForkId);
    const isCustomShock = !!(rig.shockSpec && rig.shockSpec.id !== defaultShockId);
    let swapFork = null;
    if (isCustomFork) {
      const htLenW = Math.hypot(htBot.x - htTop.x, htBot.y - htTop.y) * sFrame;
      swapFork = this._createDetailedForkParts(rig.forkSpec, 0.40, 'demo11', glbRoot, htLenW);
      if (glbStockForkUpper) glbStockForkUpper.visible = false;
      if (glbForkLowers) glbForkLowers.visible = false;
    }
    let swapShock = null;
    if (isCustomShock && rig.shockSpec) {
      swapShock = this._createCustomShockParts(rig.shockSpec, glbRoot);
      if (glbShockBody) glbShockBody.visible = false;
      if (glbShockCoilAxis) glbShockCoilAxis.visible = false;
      if (glbShockShaft) glbShockShaft.visible = false;
    }

    glbRoot.add(glbChassis, glbFrontWheel, glbRearWheel);
    rig.root.add(glbRoot); rig.frameGroup.visible = false; rig.frontPivot.visible = false;

    rig.glbDemo11 = {
      glbRoot, glbChassis, glbSteering, glbStockForkUpper, glbCockpit, glbForkLowers,
      forkLowersRest: glbForkLowers ? glbForkLowers.position.clone() : new THREE.Vector3(),
      glbChainstays, glbSeatstays, glbRockerLink, glbPushLink, glbLowerLink,
      glbShockBody, glbShockCoilAxis, glbShockShaft,
      glbCrank, glbHighGearIdler, glbDrivetrain, bbCtr, restChainAng, glbFrontWheel, glbRearWheel, swapFork, swapShock, isCustomFork, isCustomShock,
      sFrame, offX, offY, forkDir, maxForkTravel: 0.215,
      mainPivot, horstPivot, upFrame, upRear0, csPush0, bellFrame, bellFront0, shockFront, shockRear: shockRear0,
      L_cs, L_ss, L_rk, L_push, L_bFr, shUpperOff, shYokeLen, restShLen, restCoilLen,
      restCsAng, restSsAng, restRkAng, restPushAng, restBellAng, restShBodyAng, restShShaftAng,
      axRelX: rAxle.x - horstPivot.x, axRelY: rAxle.y - horstPivot.y,
      cpRelX: csPush0.x - mainPivot.x, cpRelY: csPush0.y - mainPivot.y,
      srRelX: shockRear0.x - bellFrame.x, srRelY: shockRear0.y - bellFrame.y,
      htTopWX: htTop.x * sFrame + offX, htTopWY: htTop.y * sFrame + offY,
      htBotWX: htBot.x * sFrame + offX, htBotWY: htBot.y * sFrame + offY,
      restFX: fAxle.x * sFrame + offX, restFY: fAxle.y * sFrame + offY,
      shTopWX: shockFront.x * sFrame + offX, shTopWY: shockFront.y * sFrame + offY,
      shBotWX: shockRear0.x * sFrame + offX, shBotWY: shockRear0.y * sFrame + offY,
      bbWX: bbCtr.x * sFrame + offX, bbWY: bbCtr.y * sFrame + offY,
      barWX: 0.340 * sFrame + offX, barWY: 1.110 * sFrame + offY, crankR: 0.165 * sFrame,
      saddleWX: -0.320 * sFrame + offX, saddleWY: 0.990 * sFrame + offY, riderShiftX: -0.025, riderShiftY: -0.105
    };
  },

  _initShared() {
    if (this._unitCyl) return;
    this._unitCyl = new THREE.CylinderGeometry(1, 1, 1, 16);
    this._ovalCyl = new THREE.CylinderGeometry(1, 1, 1, 16);
    this._unitSphere = new THREE.SphereGeometry(1, 16, 12);
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._zVec = new THREE.Vector3(0, 0, 1);
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpDir = new THREE.Vector3();
    this._tmpX = new THREE.Vector3();
    this._tmpZ = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._tmpQuat = new THREE.Quaternion();
    // Shared CNC linkage bolt geometry (Z-axis aligned!) & X-Ray Linkage Overlay materials
    this._boltCylZ = new THREE.CylinderGeometry(1, 1, 1, 16);
    this._boltCylZ.rotateX(Math.PI * 0.5);
    this._boltMatOuter = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.34, metalness: 0.62 });
    this._boltMatSilver = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.22, metalness: 0.88 });
    this._boltMatHex = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.55, metalness: 0.22 });
    this._xrayMats = {
      cs:     new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, depthWrite: false, transparent: true, opacity: 0.96 }),
      ss:     new THREE.MeshBasicMaterial({ color: 0x22c55e, depthTest: false, depthWrite: false, transparent: true, opacity: 0.96 }),
      rocker: new THREE.MeshBasicMaterial({ color: 0xfacc15, depthTest: false, depthWrite: false, transparent: true, opacity: 0.98 }),
      lower:  new THREE.MeshBasicMaterial({ color: 0xe879f9, depthTest: false, depthWrite: false, transparent: true, opacity: 0.98 }),
      mx:     new THREE.MeshBasicMaterial({ color: 0xa855f7, depthTest: false, depthWrite: false, transparent: true, opacity: 0.98 }),
      shock:  new THREE.MeshBasicMaterial({ color: 0xff5722, depthTest: false, depthWrite: false, transparent: true, opacity: 0.98 }),
      fork:   new THREE.MeshBasicMaterial({ color: 0xf8fafc, depthTest: false, depthWrite: false, transparent: true, opacity: 0.90 }),
      pivBg:  new THREE.MeshBasicMaterial({ color: 0x090d16, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 }),
      pivDot: new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 1.0 })
    };
  },

  _syncLinkageVisuals(rig, boltsList, linksList, hideAllBolts = false) {
    this._initShared();
    if (!rig._linkVis) {
      const boltGroup = new THREE.Group();
      boltGroup.frustumCulled = false;
      const xrayGroup = new THREE.Group();
      xrayGroup.frustumCulled = false;
      const bolts = [];
      for (let i = 0; i < 11; i++) {
        const gB = new THREE.Group(); gB.visible = false; gB.frustumCulled = false;
        const mOut = new THREE.Mesh(this._boltCylZ, this._boltMatOuter);
        const mCap = new THREE.Mesh(this._boltCylZ, this._boltMatSilver);
        const mHex = new THREE.Mesh(this._boltCylZ, this._boltMatHex);
        mOut.castShadow = false; mCap.castShadow = false; mHex.castShadow = false;
        mOut.frustumCulled = false; mCap.frustumCulled = false; mHex.frustumCulled = false;
        gB.add(mOut, mCap, mHex);
        boltGroup.add(gB);
        bolts.push({ g: gB, out: mOut, cap: mCap, hex: mHex });
      }
      const xBars = [];
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(this._unitCyl, this._xrayMats.cs);
        m.visible = false; m.frustumCulled = false; m.renderOrder = 998;
        xrayGroup.add(m);
        xBars.push(m);
      }
      const xDots = [];
      for (let i = 0; i < 12; i++) {
        const gd = new THREE.Group(); gd.visible = false; gd.frustumCulled = false;
        const bg = new THREE.Mesh(this._unitSphere, this._xrayMats.pivBg);
        bg.scale.setScalar(0.025); bg.renderOrder = 999; bg.frustumCulled = false;
        const core = new THREE.Mesh(this._unitSphere, this._xrayMats.pivDot);
        core.scale.setScalar(0.015); core.renderOrder = 1000; core.frustumCulled = false;
        gd.add(bg, core);
        xrayGroup.add(gd);
        xDots.push({ g: gd, bg, core });
      }
      rig.root.add(boltGroup, xrayGroup);
      rig._linkVis = { boltGroup, xrayGroup, bolts, xBars, xDots };
    }
    const lv = rig._linkVis;
    // 1. Update dual-sided CNC machined linkage bolts on every pivot!
    const bCount = (!hideAllBolts && boltsList) ? Math.min(boltsList.length, lv.bolts.length) : 0;
    lv.boltGroup.visible = bCount > 0;
    for (let i = 0; i < lv.bolts.length; i++) {
      const slot = lv.bolts[i];
      if (i < bCount) {
        const bp = boltsList[i];
        const r = bp.r || 0.0155;
        const w = bp.w || 0.094;
        slot.g.visible = true;
        slot.g.position.set(bp.x, bp.y, 0);
        slot.out.scale.set(r, r, w);
        slot.cap.scale.set(r * 0.62, r * 0.62, w + 0.004);
        slot.hex.scale.set(r * 0.30, r * 0.30, w + 0.007);
      } else {
        slot.g.visible = false;
      }
    }

    // 2. Update "X" key Color-Coded Linkage X-Ray Overlay!
    const showXray = (typeof tuning !== 'undefined' && !!tuning.showLinkageOverlay);
    lv.xrayGroup.visible = showXray;
    if (!showXray) return;

    const lCount = linksList ? Math.min(linksList.length, lv.xBars.length) : 0;
    for (let i = 0; i < lv.xBars.length; i++) {
      const bar = lv.xBars[i];
      if (i < lCount) {
        const ln = linksList[i];
        bar.material = this._xrayMats[ln.role] || this._xrayMats.cs;
        const rad = ln.role === 'shock' ? 0.0145 : (ln.role === 'fork' ? 0.010 : 0.0125);
        this._placeTube(bar, ln.ax, ln.ay, 0, ln.bx, ln.by, 0, rad, rad);
      } else {
        bar.visible = false;
      }
    }
    const dCount = boltsList ? Math.min(boltsList.length, lv.xDots.length) : 0;
    for (let i = 0; i < lv.xDots.length; i++) {
      const dot = lv.xDots[i];
      if (i < dCount) {
        const bp = boltsList[i];
        dot.g.visible = true;
        dot.g.position.set(bp.x, bp.y, 0);
        dot.core.material = (bp.role && this._xrayMats[bp.role]) ? this._xrayMats[bp.role] : this._xrayMats.pivDot;
      } else {
        dot.g.visible = false;
      }
    }
  },

  _makeMat(color, roughness = 0.30, metalness = 0.36, extra = {}) {
    return new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra));
  },

  _makeTube(mat, cast = true) {
    this._initShared();
    const m = new THREE.Mesh(this._unitCyl, mat);
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false;
    return m;
  },

  _makeOvalTube(mat, cast = true) {
    this._initShared();
    const m = new THREE.Mesh(this._ovalCyl, mat);
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false;
    return m;
  },

  _makeTaperTube(topR, botR, mat, cast = true) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, 1, 16), mat);
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false;
    return m;
  },

  _placeTube(mesh, x0, y0, z0, x1, y1, z1, r0, r1 = r0) {
    this._tmpA.set(x0, y0, z0); this._tmpB.set(x1, y1, z1);
    this._tmpDir.subVectors(this._tmpB, this._tmpA);
    const len = this._tmpDir.length();
    if (len < 0.0005) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.addVectors(this._tmpA, this._tmpB).multiplyScalar(0.5);
    this._tmpDir.divideScalar(len);
    this._tmpQuat.setFromUnitVectors(this._upVec, this._tmpDir);
    mesh.quaternion.copy(this._tmpQuat);
    const r = (r0 + r1) * 0.5;
    mesh.scale.set(r, len, r);
  },

  // Muscular hydroformed oval tube: rProfile = tall side-view height, rWidth = narrow Z thickness
  _placeOvalTube(mesh, x0, y0, z0, x1, y1, z1, rProfile, rWidth) {
    this._tmpA.set(x0, y0, z0); this._tmpB.set(x1, y1, z1);
    this._tmpDir.subVectors(this._tmpB, this._tmpA);
    const len = this._tmpDir.length();
    if (len < 0.0005) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.addVectors(this._tmpA, this._tmpB).multiplyScalar(0.5);
    this._tmpDir.divideScalar(len);
    this._tmpX.crossVectors(this._tmpDir, this._zVec);
    if (this._tmpX.lengthSq() < 0.0001) this._tmpX.set(1, 0, 0);
    else this._tmpX.normalize();
    this._tmpZ.crossVectors(this._tmpX, this._tmpDir).normalize();
    this._tmpMat.makeBasis(this._tmpX, this._tmpDir, this._tmpZ);
    mesh.quaternion.setFromRotationMatrix(this._tmpMat);
    mesh.scale.set(rProfile, len, rWidth);
  },

  _placeLocalOvalTube(mesh, ax, ay, az, bx, by, bz, rProfile, rWidth) {
    const S = this.S;
    this._placeOvalTube(mesh, ax * S, -ay * S, az, bx * S, -by * S, bz, rProfile, rWidth);
  },

  _placeUnitLenTube(mesh, x0, y0, z0, x1, y1, z1) {
    this._tmpA.set(x0, y0, z0); this._tmpB.set(x1, y1, z1);
    this._tmpDir.subVectors(this._tmpB, this._tmpA);
    const len = this._tmpDir.length();
    if (len < 0.0005) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.addVectors(this._tmpA, this._tmpB).multiplyScalar(0.5);
    this._tmpDir.divideScalar(len);
    this._tmpQuat.setFromUnitVectors(this._upVec, this._tmpDir);
    mesh.quaternion.copy(this._tmpQuat);
    mesh.scale.set(1, len, 1);
  },

  _placeLocalTube(mesh, ax, ay, az, bx, by, bz, r) {
    const S = this.S;
    this._placeTube(mesh, ax * S, -ay * S, az, bx * S, -by * S, bz, r);
  },

  // Aligns a TorusGeometry (hole axis along local +Z) coaxially around any 3D cylinder axis
  _alignRingAlongAxis(mesh, ux, uy, uz) {
    this._tmpDir.set(ux, uy, uz).normalize();
    this._tmpQuat.setFromUnitVectors(this._zVec, this._tmpDir);
    mesh.quaternion.copy(this._tmpQuat);
  },

  // Sculpted single-piece beveled carbon monocoque V10 8 front triangle with 2 filleted cutout windows
  _buildV10MonocoqueFrame(mat, uvBounds, htTop, htBot, dX, dY) {
    const S = this.S;
    const px = (x) => x * S;
    const py = (y) => -y * S;
    const addRoundedLoop = (target, pts, cornerR = 1.4) => {
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n];
        const cur = pts[i];
        const next = pts[(i + 1) % n];
        const rPx = Array.isArray(cur[2]) ? cur[2][0] : (typeof cur[2] === 'number' ? cur[2] : cornerR);
        const v1x = prev[0] - cur[0], v1y = prev[1] - cur[1];
        const v2x = next[0] - cur[0], v2y = next[1] - cur[1];
        const l1 = Math.hypot(v1x, v1y) || 1;
        const l2 = Math.hypot(v2x, v2y) || 1;
        const rad = Math.min(rPx, l1 * 0.42, l2 * 0.42);
        const ax = cur[0] + (v1x / l1) * rad, ay = cur[1] + (v1y / l1) * rad;
        const bx = cur[0] + (v2x / l2) * rad, by = cur[1] + (v2y / l2) * rad;
        if (i === 0) target.moveTo(px(ax), py(ay));
        else target.lineTo(px(ax), py(ay));
        target.quadraticCurveTo(px(cur[0]), py(cur[1]), px(bx), py(by));
      }
      target.closePath();
    };

    const shape = new THREE.Shape();
    // Outer V10 8 silhouette (local px coords, accounting for 0.8px bevel expansion)
    addRoundedLoop(shape, [
      [htTop[0] + dX * 0.6, htTop[1] + dY * 0.6, 0.8],
      [htBot[0] - dX * 0.4, htBot[1] - dY * 0.4, 1.0],
      [33.4, -40.2, 2.2],
      [11.4, 10.6, 8.5],     // Straight bold downtube sweeping into sculpted lower belly
      [2.6, 23.6, 8.5],
      [-12.2, 25.8, 4.8],    // Under BB shell
      [-17.4, 22.8, 3.0],    // Lower VPP pivot boss wrap
      [-17.6, 16.5, 2.6],
      [-10.4, 16.4, 4.5],    // Open shock bay floor rising toward front shock tower
      [3.8, 7.6, 4.5],
      [4.6, -4.6, 3.8],      // Front shock-tower wall beside shA=[2,-3]
      [2.8, -10.8, 2.4],
      [-14.2, -10.4, 2.4],   // Underside of horizontal seat-mast strut
      [-17.8, -10.6, 2.6],   // Upper VPP pivot ear around upL=[-16,-12]
      [-18.8, -14.4, 3.2],
      [-26.2, -32.6, 0.8],   // Straight angled seat-mast tower outer left
      [-23.0, -34.0, 0.8],   // Seatpost mast top face
      [-16.2, -22.6, 3.6],   // Level horizontal seat-mast top rail
      [1.6, -22.6, 3.8],     // Crisp top-tube knee
      [26.2, -55.4, 1.2]     // Razor-straight slender top tube to headtube
    ], 2.0);

    // Hole 1: Sleek tall inverted-teardrop front triangle window
    const hole1 = new THREE.Path();
    addRoundedLoop(hole1, [
      [25.6, -41.5, 2.4],
      [14.6, -10.2, 2.6],
      [8.4, -11.8, 2.0],
      [7.2, -21.8, 2.4]
    ], 2.2);
    shape.holes.push(hole1);

    // Hole 2: Signature horizontal seat-mast slot cutout
    const hole2 = new THREE.Path();
    addRoundedLoop(hole2, [
      [-14.8, -19.0, 1.6],
      [0.6, -19.0, 1.6],
      [1.2, -14.0, 1.6],
      [-14.2, -14.2, 1.6]
    ], 1.5);
    shape.holes.push(hole2);

    const depth = 0.044;
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.020,
      bevelSize: 0.008,
      bevelSegments: 6,
      curveSegments: 16
    });
    geo.translate(0, 0, -depth * 0.5);

    const pos = geo.attributes.position.array;
    const uv = new Float32Array((pos.length / 3) * 2);
    const spanU = uvBounds.maxX - uvBounds.minX;
    const spanV = uvBounds.maxY - uvBounds.minY;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
      uv[j] = (pos[i] / S - uvBounds.minX) / spanU;
      uv[j + 1] = 1 - (-pos[i + 1] / S - uvBounds.minY) / spanV;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  },

  // CNC machined raw-silver V10 upper VPP dogbone link with real milled oval weight-relief cutout
  _buildV10DogboneLink(mat) {
    const restL = 0.135;
    const hw = 0.022;
    const shape = new THREE.Shape();
    shape.absarc(0, restL * 0.5, hw, 0, Math.PI, false);
    shape.absarc(0, -restL * 0.5, hw, Math.PI, Math.PI * 2, false);
    shape.closePath();
    const slot = new THREE.Path();
    const sw = 0.010, sh = restL * 0.30;
    slot.absarc(0, sh, sw, 0, Math.PI, false);
    slot.absarc(0, -sh, sw, Math.PI, Math.PI * 2, false);
    slot.closePath();
    shape.holes.push(slot);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 10
    });
    geo.translate(0, 0, -0.006);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.frustumCulled = false; m.visible = false;
    m.userData.restLen = restL;
    return m;
  },

  // V10 ribbed matte-black rubber chainstay protector with 9 crisp upward-pointing silence fins
  _buildV10ChainstayProtector() {
    const grp = new THREE.Group();
    const nomLen = 0.44;
    const rubMat = this._makeMat(0x111419, 0.88, 0.06);
    const base = new THREE.Mesh(new THREE.BoxGeometry(nomLen, 0.036, 0.034), rubMat);
    base.position.set(0, 0.008, 0);
    grp.add(base);
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.009, 0); finShape.lineTo(0.009, 0); finShape.lineTo(0, 0.022); finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.024, bevelEnabled: false });
    finGeo.translate(0, 0, -0.012);
    for (let i = 0; i < 9; i++) {
      const fin = new THREE.Mesh(finGeo, rubMat);
      fin.position.set(-nomLen * 0.42 + (i / 8) * nomLen * 0.84, 0.024, 0);
      grp.add(fin);
    }
    grp.visible = false; grp.frustumCulled = false;
    grp.userData.nomLen = nomLen;
    return grp;
  },

  // Smooth hydroformed swept elliptical tube with bike-local planar UV projection (zero Z-fighting!)
  _buildHydroTube(pts2D, radii, widthRatio, mat, uvBounds, radialSegs = 18, tubularSegs = 18, zOffset = 0) {
    const S = this.S;
    const pts3 = pts2D.map((p) => new THREE.Vector3(p[0] * S, -p[1] * S, zOffset));
    const curve = new THREE.CatmullRomCurve3(pts3, false, 'catmullrom', 0.35);
    const spanU = uvBounds.maxX - uvBounds.minX;
    const spanV = uvBounds.maxY - uvBounds.minY;

    const evalRadius = (t) => {
      if (typeof radii === 'number') return radii;
      const n = radii.length - 1;
      const f = Math.max(0, Math.min(n, t * n));
      const i0 = Math.floor(f), i1 = Math.min(n, i0 + 1);
      return radii[i0] + (radii[i1] - radii[i0]) * (f - i0);
    };

    const positions = [];
    const uvs = [];
    const indices = [];
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binorm = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const pt = curve.getPoint(t);
      curve.getTangent(t, tangent).normalize();
      normal.set(-tangent.y, tangent.x, 0);
      if (normal.lengthSq() < 0.0001) normal.set(1, 0, 0);
      else normal.normalize();

      const rProf = evalRadius(t);
      const rWid = rProf * widthRatio;

      for (let j = 0; j <= radialSegs; j++) {
        const th = (j / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(th), sinT = Math.sin(th);
        const vx = pt.x + normal.x * (rProf * cosT);
        const vy = pt.y + normal.y * (rProf * cosT);
        const vz = pt.z + binorm.z * (rWid * sinT);
        positions.push(vx, vy, vz);
        const lx = vx / S, ly = -vy / S;
        uvs.push((lx - uvBounds.minX) / spanU, 1 - (ly - uvBounds.minY) / spanV);
      }
    }

    const row = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * row + j;
        const b = a + row;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, d, b, d, c, b);
      }
    }

    // Rounded closed end caps
    const addCap = (tEnd, signDir) => {
      const pt = curve.getPoint(tEnd);
      const centerIdx = positions.length / 3;
      positions.push(pt.x, pt.y, pt.z);
      const lx = pt.x / S, ly = -pt.y / S;
      uvs.push((lx - uvBounds.minX) / spanU, 1 - (ly - uvBounds.minY) / spanV);
      const ringStart = (tEnd === 0 ? 0 : tubularSegs) * row;
      for (let j = 0; j < radialSegs; j++) {
        const a = ringStart + j, b = ringStart + j + 1;
        if (signDir > 0) indices.push(centerIdx, a, b);
        else indices.push(centerIdx, b, a);
      }
    };
    addCap(0, 1);
    addCap(1, -1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  },

  _buildRoundedPlate(outerPts, depth, bevel, mat, uvBounds, roundPx = 2.0) {
    const S = this.S;
    const shape = new THREE.Shape();
    const n = outerPts.length, rMax = roundPx * S;
    for (let i = 0; i < n; i++) {
      const pPrev = outerPts[(i - 1 + n) % n], pCur = outerPts[i], pNext = outerPts[(i + 1) % n];
      const x0 = pPrev[0] * S, y0 = -pPrev[1] * S;
      const x1 = pCur[0] * S, y1 = -pCur[1] * S;
      const x2 = pNext[0] * S, y2 = -pNext[1] * S;
      const v1x = x0 - x1, v1y = y0 - y1, l1 = Math.hypot(v1x, v1y) || 0.001;
      const v2x = x2 - x1, v2y = y2 - y1, l2 = Math.hypot(v2x, v2y) || 0.001;
      const rad = Math.min(rMax, l1 * 0.36, l2 * 0.36);
      const ax = x1 + (v1x / l1) * rad, ay = y1 + (v1y / l1) * rad;
      const bx = x1 + (v2x / l2) * rad, by = y1 + (v2y / l2) * rad;
      if (i === 0) shape.moveTo(ax, ay);
      else shape.lineTo(ax, ay);
      shape.quadraticCurveTo(x1, y1, bx, by);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.75, bevelSegments: 2, curveSegments: 6
    });
    geo.translate(0, 0, -depth * 0.5);
    if (uvBounds) {
      const pos = geo.attributes.position.array;
      const uv = new Float32Array((pos.length / 3) * 2);
      const spanU = uvBounds.maxX - uvBounds.minX, spanV = uvBounds.maxY - uvBounds.minY;
      for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
        uv[j] = (pos[i] / S - uvBounds.minX) / spanU;
        uv[j + 1] = 1 - (-pos[i + 1] / S - uvBounds.minY) / spanV;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  },

  // 2048x2048 Albedo + 1024x1024 Roughness + 1024x1024 Micro-Bump + Automotive Clearcoat Fresnel Shader for V10 8
  _makeV10CarbonMaterial(uvBounds) {
    const key = 'mat|v10_clearcoat';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const spanU = uvBounds.maxX - uvBounds.minX;
    const spanV = uvBounds.maxY - uvBounds.minY;
    const tx = (lx, sz) => ((lx - uvBounds.minX) / spanU) * sz;
    const ty = (ly, sz) => ((ly - uvBounds.minY) / spanV) * sz;

    // 1. 2048x2048 Gloss Santa Cruz Red Albedo with subtle interior crevice AO around shock bay & windows
    const ac = document.createElement('canvas');
    ac.width = 2048; ac.height = 2048;
    const ag = ac.getContext('2d');
    const rg = ag.createLinearGradient(tx(34, 2048), ty(-56, 2048), tx(-18, 2048), ty(30, 2048));
    rg.addColorStop(0.0, '#eb3a2e');
    rg.addColorStop(0.28, '#e02c22');
    rg.addColorStop(0.58, '#c91f17');
    rg.addColorStop(1.0, '#96130f');
    ag.fillStyle = rg; ag.fillRect(0, 0, 2048, 2048);

    // Subtle darker vertical studio highlight falloff along seat-mast & belly
    const aoShock = ag.createRadialGradient(tx(-4, 2048), ty(6, 2048), 40, tx(-4, 2048), ty(6, 2048), 320);
    aoShock.addColorStop(0, 'rgba(65,6,4,0.30)');
    aoShock.addColorStop(1, 'rgba(65,6,4,0)');
    ag.fillStyle = aoShock; ag.fillRect(0, 0, 2048, 2048);

    const aoWin1 = ag.createRadialGradient(tx(16, 2048), ty(-26, 2048), 60, tx(16, 2048), ty(-26, 2048), 260);
    aoWin1.addColorStop(0, 'rgba(72,8,6,0.22)');
    aoWin1.addColorStop(1, 'rgba(72,8,6,0)');
    ag.fillStyle = aoWin1; ag.fillRect(0, 0, 2048, 2048);

    // Warm studio top-edge bounce tint along top tube & seat-mast top rail
    ag.strokeStyle = 'rgba(255,140,120,0.22)'; ag.lineWidth = 42; ag.lineCap = 'round';
    ag.beginPath();
    ag.moveTo(tx(29, 2048), ty(-55, 2048));
    ag.lineTo(tx(1.5, 2048), ty(-23, 2048));
    ag.lineTo(tx(-16.5, 2048), ty(-23, 2048));
    ag.stroke();

    const albedoTex = new THREE.CanvasTexture(ac);
    albedoTex.anisotropy = 4;
    if (THREE.sRGBEncoding) albedoTex.encoding = THREE.sRGBEncoding;

    // 2. 1024x1024 Roughness Map (0.16 gloss red = rgb(41), 0.85 matte rubber = rgb(217) on lower guard/cable port)
    const rc = document.createElement('canvas');
    rc.width = 1024; rc.height = 1024;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = 'rgb(42,42,42)';
    rctx.fillRect(0, 0, 1024, 1024);
    rctx.strokeStyle = 'rgb(218,218,218)';
    rctx.lineWidth = 42; rctx.lineCap = 'round'; rctx.lineJoin = 'round';
    rctx.beginPath();
    rctx.moveTo(tx(18, 1024), ty(0, 1024));
    rctx.lineTo(tx(10, 1024), ty(14, 1024));
    rctx.lineTo(tx(1, 1024), ty(25, 1024));
    rctx.lineTo(tx(-11, 1024), ty(27, 1024));
    rctx.stroke();
    rctx.save(); rctx.translate(tx(28.5, 1024), ty(-45, 1024)); rctx.rotate(-1.0);
    rctx.fillStyle = 'rgb(218,218,218)';
    rctx.beginPath(); rctx.ellipse(0, 0, 32, 16, 0, 0, Math.PI * 2); rctx.fill();
    rctx.restore();
    const roughTex = new THREE.CanvasTexture(rc);
    roughTex.anisotropy = 4;

    // 3. 1024x1024 Micro-Bump Map (subtle woven carbon texture + molded guard ribs)
    const bc = document.createElement('canvas');
    bc.width = 1024; bc.height = 1024;
    const bctx = bc.getContext('2d');
    bctx.fillStyle = 'rgb(128,128,128)';
    bctx.fillRect(0, 0, 1024, 1024);
    bctx.fillStyle = 'rgba(142,142,142,0.22)';
    for (let y = 0; y < 1024; y += 8) {
      for (let x = (y % 16 === 0 ? 0 : 4); x < 1024; x += 8) {
        bctx.fillRect(x, y, 4, 4);
      }
    }
    bctx.strokeStyle = 'rgb(96,96,96)'; bctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const gx = tx(15 - f * 22, 1024), gy = ty(4 + f * 21, 1024);
      bctx.beginPath(); bctx.moveTo(gx - 8, gy - 12); bctx.lineTo(gx + 8, gy + 12); bctx.stroke();
    }
    const bumpTex = new THREE.CanvasTexture(bc);
    bumpTex.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map: albedoTex,
      roughnessMap: roughTex,
      bumpMap: bumpTex,
      bumpScale: 0.004,
      roughness: 0.95,
      metalness: 0.16
    });
    // Automotive clearcoat Fresnel + crisp studio key specular shader (Three.js r128 compatible)
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `{
          vec3 ccN = normalize(vNormal);
          vec3 ccV = normalize(vViewPosition);
          vec3 ccL = normalize(vec3(-0.38, 0.72, 0.58));
          vec3 ccH = normalize(ccL + ccV);
          float ccFres = pow(1.0 - max(0.0, dot(ccN, ccV)), 3.2);
          float ccSpec = pow(max(0.0, dot(ccN, ccH)), 96.0);
          float glossMask = clamp(1.0 - roughnessFactor * 1.15, 0.0, 1.0);
          gl_FragColor.rgb += (vec3(1.0, 0.96, 0.92) * ccSpec * 0.34 + vec3(1.0, 0.88, 0.84) * ccFres * 0.16) * glossMask;
        }
        #include <dithering_fragment>`
      );
    };
    this._texCache.set(key, mat);
    return mat;
  },

  _makeV10Fox40DecalTex() {
    const key = 'tex|v10_fox40';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    // Decal runs horizontally along the fork axis (left = top/seal, right = dropout/axle)
    // Bold Kashima-gold "40" near upper lower leg
    g.save();
    g.translate(145, 64); g.rotate(Math.PI * 0.5);
    g.fillStyle = '#e0b148';
    g.font = '900 62px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('40', 0, 0);
    g.restore();
    // Sleek metallic-charcoal "FOX" emblem with crisp light edge below the 40
    g.fillStyle = '#475569';
    g.strokeStyle = 'rgba(203,213,225,0.52)'; g.lineWidth = 3.5;
    g.font = 'italic 900 76px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('FOX', 345, 66);
    g.strokeText('FOX', 345, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _makeV10Dhx2PiggyTex() {
    const key = 'tex|v10_dhx2';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#14171d'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#f97316';
    g.font = '900 34px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('DHX2', 128, 30);
    g.font = 'italic 900 40px Inter, sans-serif';
    g.fillText('FOX', 128, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _makeV10SeatpostTex() {
    const key = 'tex|v10_burgtec';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 256);
    g.save();
    g.translate(64, 138); g.rotate(-Math.PI * 0.5);
    g.fillStyle = '#f1f5f9';
    g.font = '800 36px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BURGTEC', 0, 0);
    g.restore();
    g.fillStyle = '#facc15';
    g.beginPath(); g.arc(64, 28, 12, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _makeV10CrankTex() {
    const key = 'tex|v10_x0';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#14171d'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#1f242e'; g.fillRect(18, 12, 220, 72);
    g.fillStyle = '#cbd5e1';
    g.font = 'italic 900 58px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('X0', 110, 50);
    g.fillStyle = '#64748b';
    g.font = '800 18px Inter, sans-serif';
    g.fillText('DH', 190, 56);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _makeV10VppTex() {
    const key = 'tex|v10_vpp';
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 96);
    g.fillStyle = '#f8fafc';
    g.font = 'italic 900 62px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('VPP', 128, 42);
    g.fillRect(36, 74, 184, 9);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  // 1024x1024 UV-mapped multi-tone frame livery texture (ZERO coplanar Z-fighting!)
  _makeFrameLiveryTexture(modelKey, uvBounds) {
    const key = `liv|${modelKey}`;
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const g = c.getContext('2d');
    const spanU = uvBounds.maxX - uvBounds.minX;
    const spanV = uvBounds.maxY - uvBounds.minY;
    const tx = (lx) => ((lx - uvBounds.minX) / spanU) * 1024;
    const ty = (ly) => ((ly - uvBounds.minY) / spanV) * 1024;
    const poly = (pts, fill) => {
      g.fillStyle = fill; g.beginPath();
      pts.forEach((p, i) => { if (i === 0) g.moveTo(tx(p[0]), ty(p[1])); else g.lineTo(tx(p[0]), ty(p[1])); });
      g.closePath(); g.fill();
    };
    const drawGuard = (pts, widthPx = 42) => {
      g.strokeStyle = '#090b0f'; g.lineWidth = widthPx; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      pts.forEach((p, i) => { if (i === 0) g.moveTo(tx(p[0]), ty(p[1])); else g.lineTo(tx(p[0]), ty(p[1])); });
      g.stroke();
    };

    if (modelKey === 'v10' || modelKey === 'v10_legacy') {
      const grad = g.createLinearGradient(tx(32), ty(-52), tx(-12), ty(28));
      grad.addColorStop(0, '#f03e35'); grad.addColorStop(0.48, '#dc2626'); grad.addColorStop(1, '#a61b1b');
      g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
      // Lower downtube black rock/shuttle guard
      drawGuard([[19, 2], [9, 17], [-3, 26], [-13, 27]], 48);
      // Recessed black oval cable port on upper headtube
      g.save(); g.translate(tx(28), ty(-43)); g.rotate(-0.95);
      g.fillStyle = '#090b0f'; g.beginPath(); g.ellipse(0, 0, 34, 16, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (modelKey === 'commencal' || modelKey === 'commencal_legacy') {
      const grad = g.createLinearGradient(tx(34), ty(-54), tx(-14), ty(28));
      grad.addColorStop(0, '#2a3545'); grad.addColorStop(0.45, '#121822'); grad.addColorStop(1, '#07090d');
      g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
      drawGuard([[17, 6], [10, 18], [2, 26], [-13, 27.5]], 48);
      g.save(); g.translate(tx(27), ty(-43)); g.rotate(-0.95);
      g.fillStyle = '#040608'; g.beginPath(); g.ellipse(0, 0, 34, 16, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(148,163,184,0.35)'; g.lineWidth = 4; g.stroke();
      g.restore();
      g.save(); g.translate(tx(10), ty(-40)); g.rotate(-0.56);
      g.fillStyle = 'rgba(226,232,240,0.78)'; g.font = '800 22px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText('SUPREME DH V5.2', 0, 6); g.restore();
    } else if (modelKey === 'capra' || modelKey === 'capra_legacy') {
      const teal = g.createLinearGradient(tx(34), ty(-52), tx(-12), ty(28));
      teal.addColorStop(0, '#146f5d'); teal.addColorStop(0.5, '#0c4f42'); teal.addColorStop(1, '#063028');
      g.fillStyle = teal; g.fillRect(0, 0, 1024, 1024);
      // Photo-accurate stepped diagonal raw-silver carbon front section (NO overlapping mesh!)
      const silver = g.createLinearGradient(tx(18), ty(-52), tx(42), ty(-14));
      silver.addColorStop(0, '#f1f5f9'); silver.addColorStop(0.55, '#cbd5e1'); silver.addColorStop(1, '#94a3b8');
      poly([[12, -74], [12, -48], [18, -28], [24, -14], [54, -14], [54, -74]], silver);
      // Crisp lower-downtube shuttle guard
      drawGuard([[17, 7], [10, 19], [0, 27.5], [-12, 28.5]], 48);
      // Geometric matte-black YT headbadge on the silver headtube
      g.save(); g.translate(tx(34.5), ty(-41));
      g.fillStyle = '#0f1419'; g.beginPath();
      g.moveTo(-36, -22); g.lineTo(36, -22); g.lineTo(0, 28); g.closePath(); g.fill();
      g.fillStyle = '#cbd5e1'; g.fillRect(-7, -14, 14, 20);
      g.restore();
    } else if (modelKey === 'monster' || modelKey === 'monster_legacy') {
      // EXACT Monster 400 colorway: stealth gloss carbon + crimson-red slash + acid-lime top-tube pinstripe!
      const carb = g.createLinearGradient(tx(32), ty(-62), tx(-12), ty(20));
      carb.addColorStop(0, '#252d3c'); carb.addColorStop(0.5, '#121720'); carb.addColorStop(1, '#07090d');
      g.fillStyle = carb; g.fillRect(0, 0, 1024, 1024);
      // Bold crimson-red diagonal racing slash
      poly([[-10, -68], [27, -68], [15, 22], [-25, 22]], '#dc2626');
      // Acid-lime top-tube pinstripe accent
      g.strokeStyle = '#a3e635'; g.lineWidth = 18; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx(21), ty(-57)); g.lineTo(tx(-19), ty(-24)); g.stroke();
      // Heavy-duty black downtube guard
      drawGuard([[16, -2], [9, 12], [-1, 20], [-12, 21]], 52);
    } else if (modelKey === 'metasx' || modelKey === 'metasx_legacy') {
      const grad = g.createLinearGradient(tx(34), ty(-48), tx(-10), ty(28));
      grad.addColorStop(0, '#2b313c'); grad.addColorStop(0.38, '#12151b'); grad.addColorStop(1, '#06080b');
      g.fillStyle = grad; g.fillRect(0, 0, 1024, 1024);
      drawGuard([[16, 8], [8, 22], [-4, 28], [-12, 28]], 42);
    } else if (modelKey === 'tyee' || modelKey === 'tyee_legacy') {
      const raw = g.createLinearGradient(tx(-24), ty(-46), tx(36), ty(28));
      raw.addColorStop(0, '#f1f5f9'); raw.addColorStop(0.5, '#cbd5e1'); raw.addColorStop(1, '#94a3b8');
      g.fillStyle = raw; g.fillRect(0, 0, 1024, 1024);
      // Subtle brushed alloy streaks
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 3;
      for (let i = 0; i < 60; i++) {
        const yy = i * 18; g.beginPath(); g.moveTo(0, yy); g.lineTo(1024, yy + 30); g.stroke();
      }
      drawGuard([[14, 11], [6, 22], [-3, 27]], 34);
    } else if (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') {
      const sand = g.createLinearGradient(tx(36), ty(-46), tx(-12), ty(24));
      sand.addColorStop(0, '#d5ceb3'); sand.addColorStop(0.55, '#bbb498'); sand.addColorStop(1, '#968f74');
      g.fillStyle = sand; g.fillRect(0, 0, 1024, 1024);
      // Bold italic black Propain 'P' headbadge
      g.save(); g.translate(tx(34.2), ty(-34)); g.rotate(-0.22);
      g.fillStyle = '#0f1216'; g.font = 'italic 900 58px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText('P', 0, 18); g.restore();
    } else if (modelKey === 'cityone' || modelKey === 'cityone_legacy') {
      const matteBlk = g.createLinearGradient(tx(34), ty(-46), tx(-12), ty(24));
      matteBlk.addColorStop(0, '#2a2f3a'); matteBlk.addColorStop(0.5, '#181c22'); matteBlk.addColorStop(1, '#0e1116');
      g.fillStyle = matteBlk; g.fillRect(0, 0, 1024, 1024);
    } else if (modelKey === 'coop' || modelKey === 'coop_legacy') {
      const slate = g.createLinearGradient(tx(32), ty(-46), tx(-12), ty(24));
      slate.addColorStop(0, '#bcc3d2'); slate.addColorStop(0.5, '#98a0b0'); slate.addColorStop(1, '#727a8a');
      g.fillStyle = slate; g.fillRect(0, 0, 1024, 1024);
      // Crimson-red wrap bands (lower downtube & upper seat tube)
      g.save(); g.translate(tx(5), ty(9)); g.rotate(-0.92);
      g.fillStyle = '#dc2626'; g.fillRect(-18, -110, 36, 220); g.restore();
      g.save(); g.translate(tx(-18), ty(-5)); g.rotate(0.28);
      g.fillStyle = '#dc2626'; g.fillRect(-110, -16, 220, 32); g.restore();
    } else {
      // coop33 dusty terracotta + burnt-orange wrap bands
      const terra = g.createLinearGradient(tx(36), ty(-46), tx(-10), ty(30));
      terra.addColorStop(0, '#9e5851'); terra.addColorStop(0.55, '#82433d'); terra.addColorStop(1, '#5e2d29');
      g.fillStyle = terra; g.fillRect(0, 0, 1024, 1024);
      g.save(); g.translate(tx(6.6), ty(15.5)); g.rotate(-0.94);
      g.fillStyle = '#d46528'; g.fillRect(-18, -110, 36, 220); g.restore();
      g.save(); g.translate(tx(-15), ty(9)); g.rotate(0.30);
      g.fillStyle = '#d46528'; g.fillRect(-110, -18, 220, 36); g.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  // Real toothed CNC chainring with spider cutouts & 5 silver chainring bolts
  _buildToothedRing(outerR, teeth, mat, boltMat, thickness = 0.008, includeBolts = true) {
    const grp = new THREE.Group();
    const innerR = outerR * 0.86;
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const cHole = new THREE.Path();
    cHole.absarc(0, 0, outerR * 0.24, 0, Math.PI * 2, true);
    shape.holes.push(cHole);
    if (teeth >= 18) {
      for (let s = 0; s < 5; s++) {
        const a0 = (s / 5) * Math.PI * 2 + 0.16;
        const a1 = ((s + 1) / 5) * Math.PI * 2 - 0.16;
        const wH = new THREE.Path();
        wH.moveTo(Math.cos(a0) * outerR * 0.42, Math.sin(a0) * outerR * 0.42);
        wH.lineTo(Math.cos(a0) * outerR * 0.72, Math.sin(a0) * outerR * 0.72);
        wH.lineTo(Math.cos(a1) * outerR * 0.72, Math.sin(a1) * outerR * 0.72);
        wH.lineTo(Math.cos(a1) * outerR * 0.42, Math.sin(a1) * outerR * 0.42);
        wH.closePath();
        shape.holes.push(wH);
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    geo.translate(0, 0, -thickness * 0.5);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.frustumCulled = false;
    grp.add(mesh);
    if (includeBolts && boltMat) {
      const bGeo = new THREE.CylinderGeometry(outerR * 0.055, outerR * 0.055, thickness + 0.006, 6);
      bGeo.rotateX(Math.PI * 0.5);
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2;
        const bolt = new THREE.Mesh(bGeo, boltMat);
        bolt.position.set(Math.cos(a) * outerR * 0.34, Math.sin(a) * outerR * 0.34, 0.002);
        grp.add(bolt);
      }
    }
    return grp;
  },

  _buildHexPivotBolt(collarMat, silverMat, r = 0.019, width = 0.128) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, width, 12), collarMat);
    body.rotation.x = Math.PI * 0.5;
    g.add(body);
    [-width * 0.5, width * 0.5].forEach((zOff) => {
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.60, r * 0.60, 0.009, 6), silverMat);
      hex.rotation.x = Math.PI * 0.5;
      hex.position.z = zOff + (zOff > 0 ? 0.002 : -0.002);
      g.add(hex);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.011, 6), this._makeMat(0x090b0f, 0.5, 0.5));
      sock.rotation.x = Math.PI * 0.5;
      sock.position.z = zOff + (zOff > 0 ? 0.003 : -0.003);
      g.add(sock);
    });
    g.visible = false; g.frustumCulled = false;
    return g;
  },

  _updateRockerTriangle(mesh, a, b, cPt, zOff, hw = 0.0105) {
    const S = this.S;
    const pos = mesh.geometry.attributes.position.array;
    const pts = [
      [a.x * S, -a.y * S],
      [b.x * S, -b.y * S],
      [cPt.x * S, -cPt.y * S]
    ];
    const setTri = (o, x0, y0, z0, x1, y1, z1, x2, y2, z2) => {
      pos[o] = x0; pos[o+1] = y0; pos[o+2] = z0;
      pos[o+3] = x1; pos[o+4] = y1; pos[o+5] = z1;
      pos[o+6] = x2; pos[o+7] = y2; pos[o+8] = z2;
    };
    const zF = zOff + hw, zB = zOff - hw;
    setTri(0,  pts[0][0], pts[0][1], zF, pts[1][0], pts[1][1], zF, pts[2][0], pts[2][1], zF);
    setTri(9,  pts[0][0], pts[0][1], zB, pts[2][0], pts[2][1], zB, pts[1][0], pts[1][1], zB);
    setTri(18, pts[0][0], pts[0][1], zF, pts[0][0], pts[0][1], zB, pts[1][0], pts[1][1], zB);
    setTri(27, pts[0][0], pts[0][1], zF, pts[1][0], pts[1][1], zB, pts[1][0], pts[1][1], zF);
    setTri(36, pts[1][0], pts[1][1], zF, pts[1][0], pts[1][1], zB, pts[2][0], pts[2][1], zB);
    setTri(45, pts[1][0], pts[1][1], zF, pts[2][0], pts[2][1], zB, pts[2][0], pts[2][1], zF);
    setTri(54, pts[2][0], pts[2][1], zF, pts[2][0], pts[2][1], zB, pts[0][0], pts[0][1], zB);
    setTri(63, pts[2][0], pts[2][1], zF, pts[0][0], pts[0][1], zB, pts[0][0], pts[0][1], zF);
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.visible = true;
  },

  _makeDynamicTriMesh(mat) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(72), 3));
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.frustumCulled = false; m.visible = false;
    return m;
  },

  _makeRotorTexture() {
    if (this._texCache.has('rotor')) return this._texCache.get('rotor');
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.fillStyle = '#cbd5e1';
    g.beginPath(); g.arc(0, 0, 124, 0, Math.PI * 2); g.arc(0, 0, 86, 0, Math.PI * 2, true); g.fill();
    g.fillStyle = '#181c22';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.save(); g.rotate(a); g.fillRect(22, -7, 68, 14); g.restore();
    }
    g.beginPath(); g.arc(0, 0, 38, 0, Math.PI * 2); g.arc(0, 0, 18, 0, Math.PI * 2, true); g.fill();
    g.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath(); g.arc(Math.cos(a) * 28, Math.sin(a) * 28, 4.5, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.beginPath(); g.arc(Math.cos(a) * 108, Math.sin(a) * 108, 4.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(Math.cos(a + 0.14) * 97, Math.sin(a + 0.14) * 97, 3.6, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    this._texCache.set('rotor', tex);
    return tex;
  },

  // High-res bold tight-fit downtube & fork decal texture (512x128)
  _makeBrandTexture(text, bgHex, fgHex, italic = true, spaced = false) {
    const key = `${text}|${bgHex}|${fgHex}|${italic}|${spaced}`;
    if (this._texCache.has(key)) return this._texCache.get(key);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    if (bgHex) { g.fillStyle = bgHex; g.fillRect(0, 0, 512, 128); }
    g.fillStyle = fgHex;
    const label = spaced ? text.split('').join(' ') : text;
    let fSize = 86;
    if (label.length > 14) fSize = 48;
    else if (label.length > 10) fSize = 62;
    else if (label.length > 7) fSize = 76;
    g.font = `${italic ? 'italic ' : ''}900 ${fSize}px Inter, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, 256, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _makeTireSidewallTex(textTop, textBot, rimText, modelKey = '', isFront = false) {
    const isV10 = modelKey === 'v10' || modelKey === 'v10_legacy';
    const key = `tw|${modelKey}|${isV10 ? (isFront ? 'F' : 'R') : ''}|${textTop}|${textBot}|${rimText}`;
    if (this._texCache.has(key)) return this._texCache.get(key);
    const sz = isV10 ? 1024 : 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.clearRect(0, 0, sz, sz);
    g.save(); g.translate(sz * 0.5, sz * 0.5);
    const drawArcText = (str, radius, startAng, col, font, step = 0.088) => {
      g.fillStyle = col; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tot = (str.length - 1) * step;
      for (let i = 0; i < str.length; i++) {
        const a = startAng - tot * 0.5 + i * step;
        g.save(); g.rotate(a); g.translate(0, -radius); g.fillText(str[i], 0, 0); g.restore();
      }
    };
    if (isV10) {
      // Crisp 1024x1024 photo-accurate Maxxis Assegai + Reserve wheel markings
      // 11 o'clock: crisp white ASSEGAI
      g.save();
      g.rotate(-0.34);
      g.font = '900 38px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(241,245,249,0.92)';
      g.fillText('ASSEGAI', 0, -448);
      g.restore();
      // Subtle size, MaxxGrip orange, and TR marks along upper arc
      drawArcText(isFront ? '29X2.50WT' : '27.5X2.50WT', 448, 0.02, 'rgba(226,232,240,0.88)', '800 18px Inter, sans-serif', 0.045);
      drawArcText('3C', 448, 0.34, '#f97316', '900 20px Inter, sans-serif', 0.052);
      drawArcText('MAXXGRIP', 448, 0.50, 'rgba(249,115,22,0.92)', '800 15px Inter, sans-serif', 0.036);
      drawArcText('TR', 448, 0.72, 'rgba(241,245,249,0.90)', '900 20px Inter, sans-serif', 0.05);
      // 6 o'clock: bold yellow MAXXIS directly beneath the SINGLE red RESERVE rim badge!
      drawArcText('MAXXIS', 448, Math.PI, '#facc15', 'italic 900 38px Inter, sans-serif', 0.068);
      // Single red rectangular RESERVE badge on the rim at 6 o'clock
      g.fillStyle = '#dc2626';
      g.fillRect(-46, 356, 92, 26);
      g.fillStyle = '#f8fafc';
      g.font = '900 16px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('RESERVE', 0, 369);
      // Small red-anodized valve stem base directly above RESERVE badge
      g.fillStyle = '#dc2626';
      g.fillRect(-5, 340, 10, 16);
      g.fillStyle = '#111419';
      g.fillRect(-3.5, 316, 7, 24);
    } else {
      drawArcText(textTop, 224, 0, 'rgba(241,245,249,0.92)', '900 18px Inter, sans-serif');
      drawArcText(textBot, 224, Math.PI, 'rgba(241,245,249,0.92)', '900 19px Inter, sans-serif');
      if (rimText) {
        drawArcText(rimText, 186, Math.PI * 0.5, 'rgba(226,232,240,0.85)', '800 14px Inter, sans-serif');
        drawArcText(rimText, 186, -Math.PI * 0.5, 'rgba(226,232,240,0.85)', '800 14px Inter, sans-serif');
      }
    }
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _buildCoilSpring(mat, radius = 0.032, turns = 6.5, height = 0.23) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, (t - 0.5) * height, Math.sin(a) * radius));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0092, 8, false), mat);
    m.castShadow = true; m.frustumCulled = false;
    return m;
  },

  _buildSculptedSaddle(seatMat, steelMat) {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-0.15, 0.015);
    s.quadraticCurveTo(-0.08, 0.025, -0.01, 0.008);
    s.quadraticCurveTo(0.08, 0.002, 0.14, 0.011);
    s.lineTo(0.136, -0.008);
    s.quadraticCurveTo(0.03, -0.018, -0.142, -0.006);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.115, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.007, bevelSegments: 3 });
    geo.translate(0, 0, -0.0575);
    const top = new THREE.Mesh(geo, seatMat);
    top.castShadow = true;
    g.add(top);
    [-0.030, 0.030].forEach((rz) => {
      const rail = this._makeTube(steelMat, false);
      this._placeTube(rail, -0.08, -0.009, rz, 0.06, -0.009, rz, 0.0045);
      g.add(rail);
    });
    return g;
  },

  _srgbColor(hex) {
    const c = new THREE.Color(hex);
    if (THREE.sRGBEncoding && typeof c.convertSRGBToLinear === 'function') c.convertSRGBToLinear();
    return c;
  },

  _getFramePalette(modelKey) {
    const map = {
      v10:        { main: 0xdc2626, rough: 0.22, metal: 0.24, brand: 'SANTA CRUZ', brandFg: '#e2e8f0', italic: false, spaced: false, stay: 0xdc2626, seatStay: 0xdc2626, link: 0x141820, upperLink: 0xdbe4ee, tireTop: 'ASSEGAI', tireBot: 'MAXXIS', rimTxt: 'RESERVE' },
      v10_legacy: { main: 0xdc2626, rough: 0.22, metal: 0.24, brand: 'SANTA CRUZ', brandFg: '#e2e8f0', italic: false, spaced: false, stay: 0xdc2626, seatStay: 0xdc2626, link: 0x141820, upperLink: 0xdbe4ee, tireTop: 'ASSEGAI', tireBot: 'MAXXIS', rimTxt: 'RESERVE' },
      commencal:        { main: 0x121822, rough: 0.22, metal: 0.38, brand: 'COMMENCAL',  brandFg: '#f8fafc', italic: false, spaced: true,  stay: 0x121822, seatStay: 0x121822, link: 0x262f3e, upperLink: 0x262f3e, tireTop: 'SCHWALBE', tireBot: 'GRAVITY PRO', rimTxt: 'DT SWISS' },
      commencal_legacy: { main: 0x121822, rough: 0.22, metal: 0.38, brand: 'COMMENCAL',  brandFg: '#f8fafc', italic: false, spaced: true,  stay: 0x121822, seatStay: 0x121822, link: 0x262f3e, upperLink: 0x262f3e, tireTop: 'SCHWALBE', tireBot: 'GRAVITY PRO', rimTxt: 'DT SWISS' },
      metasx:        { main: 0x12151b, rough: 0.22, metal: 0.38, brand: 'COMMENCAL',  brandFg: '#f8fafc', italic: false, spaced: true,  stay: 0x12151b, seatStay: 0x12151b, link: 0x262f3e, upperLink: 0x262f3e, tireTop: 'SCHWALBE', tireBot: 'TRAIL PRO', rimTxt: 'EX 1700' },
      metasx_legacy: { main: 0x12151b, rough: 0.22, metal: 0.38, brand: 'COMMENCAL',  brandFg: '#f8fafc', italic: false, spaced: true,  stay: 0x12151b, seatStay: 0x12151b, link: 0x262f3e, upperLink: 0x262f3e, tireTop: 'SCHWALBE', tireBot: 'TRAIL PRO', rimTxt: 'EX 1700' },
      tyee:      { main: 0xcbd5e1, rough: 0.30, metal: 0.26, brand: 'PROPAIN',    brandFg: '#111419', italic: true,  spaced: false, stay: 0xcbd5e1, seatStay: 0xd4dce6, link: 0x1e2530, upperLink: 0xdbe4ee, tireTop: 'SCHWALBE', tireBot: 'ALBERT GRAV', rimTxt: 'EX 1700' },
      tyee_legacy: { main: 0xcbd5e1, rough: 0.30, metal: 0.26, brand: 'PROPAIN',  brandFg: '#111419', italic: true,  spaced: false, stay: 0xcbd5e1, seatStay: 0xd4dce6, link: 0x1e2530, upperLink: 0xdbe4ee, tireTop: 'SCHWALBE', tireBot: 'ALBERT GRAV', rimTxt: 'EX 1700' },
      capra:        { main: 0x0c4f42, rough: 0.24, metal: 0.34, brand: null,         brandFg: '#111419', italic: false, spaced: false, stay: 0x0c4f42, seatStay: 0x0e584a, link: 0x1a202a, upperLink: 0x1a202a, tireTop: 'CONTINENTAL', tireBot: 'KRYPTOTAL', rimTxt: 'DT SWISS' },
      capra_legacy: { main: 0x0c4f42, rough: 0.24, metal: 0.34, brand: null,         brandFg: '#111419', italic: false, spaced: false, stay: 0x0c4f42, seatStay: 0x0e584a, link: 0x1a202a, upperLink: 0x1a202a, tireTop: 'CONTINENTAL', tireBot: 'KRYPTOTAL', rimTxt: 'DT SWISS' },
      trickshot: { main: 0xbbb498, rough: 0.44, metal: 0.18, brand: 'PROPAIN',    brandFg: '#0f1216', italic: true,  spaced: false, stay: 0xbbb498, seatStay: 0xbbb498, link: 0x181c22, upperLink: 0x181c22, tireTop: 'SCHWALBE', tireBot: 'BILLY BONK', rimTxt: '' },
      trickshot_legacy: { main: 0xbbb498, rough: 0.44, metal: 0.18, brand: 'PROPAIN', brandFg: '#0f1216', italic: true, spaced: false, stay: 0xbbb498, seatStay: 0xbbb498, link: 0x181c22, upperLink: 0x181c22, tireTop: 'SCHWALBE', tireBot: 'BILLY BONK', rimTxt: '' },
      monster:        { main: 0x141922, rough: 0.26, metal: 0.28, brand: 'MONSTER 400',brandFg: '#a3e635', italic: true,  spaced: false, stay: 0x141922, seatStay: 0xdc2626, link: 0x1a202a, upperLink: 0x1a202a, tireTop: 'SCHWALBE', tireBot: 'MONSTER 400', rimTxt: 'MONSTER' },
      monster_legacy: { main: 0x141922, rough: 0.26, metal: 0.28, brand: 'MONSTER 400',brandFg: '#a3e635', italic: true,  spaced: false, stay: 0x141922, seatStay: 0xdc2626, link: 0x1a202a, upperLink: 0x1a202a, tireTop: 'SCHWALBE', tireBot: 'MONSTER 400', rimTxt: 'MONSTER' },
      habit3:         { main: 0xc2c8d0, rough: 0.28, metal: 0.72, brand: 'cannondale', brandFg: '#14181f', italic: false, spaced: false, stay: 0xc2c8d0, seatStay: 0xc2c8d0, link: 0x141820, upperLink: 0x141820, tireTop: 'MAXXIS', tireBot: 'DISSECTOR', rimTxt: '' },
      nomad:          { main: 0x38ccf0, rough: 0.20, metal: 0.16, brand: 'SANTA CRUZ', brandFg: '#e81a80', italic: true,  spaced: false, stay: 0x38ccf0, seatStay: 0x38ccf0, link: 0x141820, upperLink: 0x141820, tireTop: 'MAXXIS', tireBot: 'MINION DHR', rimTxt: 'RESERVE' },
      grimdonut:      { main: 0x0c0e13, rough: 0.16, metal: 0.22, brand: 'Grim Donut', brandFg: '#ec4899', italic: true,  spaced: false, stay: 0x0c0e13, seatStay: 0x0c0e13, link: 0x141820, upperLink: 0x141820, tireTop: 'MAXXIS', tireBot: 'ASSEGAI', rimTxt: '' },
      sender:         { main: 0xeef1f5, rough: 0.18, metal: 0.10, brand: 'CANYON',     brandFg: '#111419', italic: false, spaced: true,  stay: 0x141820, seatStay: 0x141820, link: 0x181c24, upperLink: 0x181c24, tireTop: 'MAXXIS', tireBot: 'ASSEGAI', rimTxt: 'DT SWISS' },
      torque:         { main: 0x0c5b82, rough: 0.20, metal: 0.44, brand: 'CANYON',     brandFg: '#e2e8f0', italic: false, spaced: true,  stay: 0x0d4a48, seatStay: 0x0c5b82, link: 0x0d4a48, upperLink: 0x0d4a48, tireTop: 'MAXXIS', tireBot: 'MINION DHR', rimTxt: 'SUNRINGLE' },
      status2:        { main: 0x9a801e, rough: 0.26, metal: 0.38, brand: 'SPECIALIZED', brandFg: '#14171d', italic: true, spaced: false, stay: 0x9a801e, seatStay: 0x9a801e, link: 0x181c22, upperLink: 0x181c22, tireTop: 'BUTCHER', tireBot: 'SPECIALIZED', rimTxt: '' },
      demo11:         { main: 0x991b22, rough: 0.18, metal: 0.38, brand: 'S-WORKS',     brandFg: '#f8fafc', italic: true, spaced: false, stay: 0x991b22, seatStay: 0x991b22, link: 0x181c22, upperLink: 0x181c22, tireTop: 'S-WORKS', tireBot: 'CANNIBAL T9', rimTxt: 'EX 471' },
      tues:           { main: 0x16b4c8, rough: 0.18, metal: 0.18, brand: 'YT',         brandFg: '#111419', italic: true,  spaced: false, stay: 0x16b4c8, seatStay: 0x16b4c8, link: 0x16b4c8, upperLink: 0x16b4c8, tireTop: 'MAXXIS', tireBot: 'ASSEGAI', rimTxt: '' },
      coop:      { main: 0x98a0b0, rough: 0.32, metal: 0.38, brand: 'CO-OP',      brandFg: '#334155', italic: false, spaced: false, stay: 0x98a0b0, seatStay: 0x98a0b0, link: 0x334155, upperLink: 0x334155, tireTop: 'KENDA', tireBot: 'KADRE', rimTxt: '' },
      coop_legacy: { main: 0x98a0b0, rough: 0.32, metal: 0.38, brand: 'CO-OP',      brandFg: '#334155', italic: false, spaced: false, stay: 0x98a0b0, seatStay: 0x98a0b0, link: 0x334155, upperLink: 0x334155, tireTop: 'KENDA', tireBot: 'KADRE', rimTxt: '' },
      coop33:        { main: 0x82433d, rough: 0.36, metal: 0.24, brand: 'co·op',      brandFg: '#e2e8f0', italic: false, spaced: false, stay: 0x82433d, seatStay: 0x82433d, link: 0x141820, upperLink: 0x141820, tireTop: 'MAXXIS', tireBot: 'REKON', rimTxt: '' },
      coop33_legacy: { main: 0x82433d, rough: 0.36, metal: 0.24, brand: 'co·op',      brandFg: '#e2e8f0', italic: false, spaced: false, stay: 0x82433d, seatStay: 0x82433d, link: 0x141820, upperLink: 0x141820, tireTop: 'MAXXIS', tireBot: 'REKON', rimTxt: '' },
      cityone:        { main: 0x181c22, rough: 0.42, metal: 0.24, brand: 'Q LIFE',    brandFg: '#e5a42c', italic: false, spaced: true,  stay: 0x181c22, seatStay: 0x181c22, link: 0x141820, upperLink: 0x141820, tireTop: 'QLIFE', tireBot: 'CITYONE 2.0', rimTxt: '' },
      cityone_legacy: { main: 0x181c22, rough: 0.42, metal: 0.24, brand: 'Q LIFE',    brandFg: '#e5a42c', italic: false, spaced: true,  stay: 0x181c22, seatStay: 0x181c22, link: 0x141820, upperLink: 0x141820, tireTop: 'QLIFE', tireBot: 'CITYONE 2.0', rimTxt: '' }
    };
    return map[modelKey] || map.v10;
  },

  _buildWheel3D(radiusPx, modelKey, isFront) {
    this._initShared();
    const pal = this._getFramePalette(modelKey);
    const g = new THREE.Group();
    const R = radiusPx * this.S;
    const tireR = 0.044;
    const rimR = Math.max(0.14, R - tireR * 0.90);

    const tireMat = this._makeMat(0x13161c, 0.88, 0.05);
    const knobMat = this._makeMat(0x0b0e12, 0.94, 0.04);
    const rimMat = this._makeMat(0x181d26, 0.34, 0.68);
    const spokeMat = this._makeMat(0x94a3b8, 0.28, 0.88);
    const silverMat = this._makeMat(0xe2e8f0, 0.20, 0.94);
    const hubMat = this._makeMat((modelKey === 'capra' || modelKey === 'capra_legacy') ? 0xf97316 : (modelKey === 'monster' || modelKey === 'monster_legacy') ? 0xa3e635 : 0x1e2530, 0.28, 0.78);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.008, tireR, 14, 40), tireMat);
    tire.castShadow = true; tire.receiveShadow = true; g.add(tire);

    const swTex = this._makeTireSidewallTex(pal.tireTop, pal.tireBot, pal.rimTxt, modelKey, isFront);
    const swMat = new THREE.MeshBasicMaterial({ map: swTex, transparent: true, depthWrite: false, side: THREE.FrontSide });
    const swSize = (rimR + tireR * 0.92) * 2.02;
    [-1, 1].forEach((s) => {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(swSize, swSize), swMat);
      sw.position.z = s * (tireR + 0.002) * 0.92;
      if (s < 0) sw.rotation.y = Math.PI;
      g.add(sw);
    });

    const isV10Wheel = (modelKey === 'v10' || modelKey === 'v10_legacy');
    const knobCount = isV10Wheel ? 44 : 32;
    const knobGeo = isV10Wheel ? new THREE.BoxGeometry(0.020, 0.018, 0.068) : new THREE.BoxGeometry(0.024, 0.017, 0.062);
    const knobCenterGeo = isV10Wheel ? new THREE.BoxGeometry(0.018, 0.020, 0.036) : null;
    for (let i = 0; i < knobCount; i++) {
      const a = (i / knobCount) * Math.PI * 2;
      const isCenter = isV10Wheel && (i % 2 === 1);
      const k = new THREE.Mesh(isCenter ? knobCenterGeo : knobGeo, knobMat);
      const kr = rimR + tireR + (isCenter ? 0.009 : 0.007);
      k.position.set(Math.cos(a) * kr, Math.sin(a) * kr, isV10Wheel ? (isCenter ? 0 : (i % 4 === 0 ? 0.012 : -0.012)) : (i % 2 === 0 ? 0.006 : -0.006));
      k.rotation.z = a + Math.PI * 0.5; g.add(k);
    }

    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.022, 0.018, 12, 36), rimMat);
    g.add(rim);

    // Valve stem
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 6), silverMat);
    valve.position.set(0, rimR - 0.044, 0); g.add(valve);

    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2;
      const a1 = a0 + (i % 2 === 0 ? 0.34 : -0.34);
      const zH = i % 2 === 0 ? 0.036 : -0.036;
      const sp = this._makeTube(spokeMat, false);
      this._placeTube(sp, Math.cos(a0) * 0.028, Math.sin(a0) * 0.028, zH, Math.cos(a1) * (rimR - 0.022), Math.sin(a1) * (rimR - 0.022), 0, 0.0024);
      g.add(sp);
    }

    const hubR = (!isFront && (modelKey === 'cityone' || modelKey === 'cityone_legacy')) ? 0.088 : 0.034;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, 0.128, 18), hubMat);
    hub.rotation.x = Math.PI * 0.5; hub.castShadow = true; g.add(hub);
    const axleBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.146, 6), silverMat);
    axleBolt.rotation.x = Math.PI * 0.5; g.add(axleBolt);

    // BRAKE SIDE (-Z): Alpha-slotted drilled steel disc brake rotor + 6 mounting bolts
    if (!(isFront && (modelKey === 'trickshot' || modelKey === 'trickshot_legacy'))) {
      const rSize = isFront ? 0.215 : 0.195;
      const rotorMat = new THREE.MeshStandardMaterial({
        map: this._makeRotorTexture(), alphaTest: 0.4, metalness: 0.88, roughness: 0.24, side: THREE.DoubleSide
      });
      const rotor = new THREE.Mesh(new THREE.PlaneGeometry(rSize, rSize), rotorMat);
      rotor.position.z = -0.056;
      g.add(rotor);
    }

    // DRIVE SIDE (+Z facing camera!): Toothed multi-cog cassette + anodized lockring
    if (!isFront) {
      const cassMat = this._makeMat(0x94a3b8, 0.26, 0.88);
      const darkCass = this._makeMat(0x334155, 0.34, 0.84);
      if (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') {
        const cog = this._buildToothedRing(0.048, 16, cassMat, null, 0.007, false);
        cog.position.z = 0.052;
        g.add(cog);
      } else {
        const maxR = (modelKey === 'tyee' || modelKey === 'tyee_legacy' || modelKey === 'metasx' || modelKey === 'metasx_legacy' || modelKey === 'capra' || modelKey === 'capra_legacy' || modelKey === 'coop33' || modelKey === 'coop33_legacy') ? 0.118 : 0.094;
        for (let i = 0; i < 5; i++) {
          const r = maxR * (1 - (i / 4) * 0.50);
          const cog = this._buildToothedRing(r, Math.max(12, 26 - i * 3), i % 2 === 0 ? cassMat : darkCass, null, 0.005, false);
          cog.position.z = 0.038 + i * 0.0068;
          g.add(cog);
        }
        const lockring = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 12), this._makeMat(0xef4444, 0.28, 0.72));
        lockring.rotation.x = Math.PI * 0.5;
        lockring.position.z = 0.072;
        g.add(lockring);
      }
    }
    return g;
  },

  // =========================================================================
  // AUTHENTIC 3D FORK & SHOCK BUILDERS FOR ALL 32 FORK_CATALOG + 7 SHOCKS
  // =========================================================================
  _getForkChassisProfile(forkSpec) {
    const f = forkSpec || (typeof FORK_CATALOG !== 'undefined' ? FORK_CATALOG.fox40 : { id: 'fox40', brand: 'Fox', crown: 'Dual-Crown', travelMm: 200, lowerLen: 54, stanchion: 'kashima', lowerColor: '#111827' });
    const id = f.id || '';
    const isMonster = !!f.isMonsterFork;
    const isDual = f.crown === 'Dual-Crown';
    const isInverted = id === 'manitou_dorado';
    const isReverseArch = id === 'manitou_mezzer';
    const isStepCast = id === 'fox32_sc' || id === 'fox34_sc';
    const isMArch = f.brand === 'Marzocchi';
    const hasBleeders = id.startsWith('fox38') || id === 'fox40' || id.startsWith('rs_zeb') || id === 'rs_boxxer';

    let stRad = 0.0205, lowRad = 0.0275, legZ = 0.068;
    if (isMonster) {
      stRad = 0.028; lowRad = 0.037; legZ = 0.078;
    } else if (id === 'fox40' || id === 'bomber_58' || id === 'manitou_dorado') {
      stRad = 0.0235; lowRad = 0.0310; legZ = 0.072;
    } else if (id.startsWith('fox38') || id.startsWith('rs_zeb') || id === 'ohlins_rxf38' || id === 'ohlins_dh38' || id === 'manitou_mezzer' || id.startsWith('dvo_onyx') || id === 'suntour_durolux' || id === 'rs_boxxer') {
      stRad = 0.0220; lowRad = 0.0295; legZ = 0.070;
    } else if (id === 'fox36' || id === 'ohlins_rxf36' || id === 'bomber_dj' || id === 'bomber_z1' || id === 'dvo_diamond' || id === 'rs_lyrik') {
      stRad = 0.0208; lowRad = 0.0280; legZ = 0.068;
    } else if (id === 'fox34' || id === 'fox34_sc' || id === 'rs_35' || id === 'rs_pike' || id === 'rs_pike_dj' || id === 'bomber_z2') {
      stRad = 0.0195; lowRad = 0.0262; legZ = 0.066;
    } else {
      // 32mm XC forks: fox32_sc, rs_sid, rs_sid_120, suntour_xct
      stRad = 0.0180; lowRad = 0.0245; legZ = 0.064;
    }
    return {
      f, id, isMonster, isDual, isInverted, isReverseArch, isStepCast, isMArch, hasBleeders,
      stRad, lowRad, legZ, lowerLenM: (f.lowerLen || 50) * this.S
    };
  },

  _makeForkDecalTexture(forkSpec, isRightSide = false) {
    const f = forkSpec || {};
    const key = `forkdec|${f.id || 'def'}|${isRightSide ? 'R' : 'L'}`;
    if (this._texCache.has(key)) return this._texCache.get(key);

    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 160);

    const style = f.decalStyle || 'generic_bold';
    const dCol = f.decalColor || '#f8fafc';
    const dAcc = f.decalAccent || '#cbd5e1';
    const numTok = isRightSide ? (f.decalRight || '') : (f.decalLeft || '');
    const mainWord = (f.decalMain || f.short || 'FORK').toUpperCase();
    const lc = (f.lowerColor || '#11161f').toLowerCase();
    const isLightLower = lc === '#cbd5e1' || lc === '#ea580c' || lc === '#16a34a';

    // Coordinate orientation along fork leg: X=0 is seal/top, X=512 is dropout/bottom
    if (style === 'fox40_gold' || style === 'fox38_gold' || style === 'fox38_black' || style === 'fox_generic') {
      // Metallic Factory backing band + bold numeral + italic FOX wordmark
      g.fillStyle = lc === '#ea580c' ? 'rgba(12,14,18,0.88)' : 'rgba(148,163,184,0.22)';
      g.fillRect(46, 22, 412, 116);
      // Top split numeral (32/34/36/38/40)
      const fullNum = ((f.decalLeft || '') + (f.decalRight || '')) || '38';
      g.save();
      g.translate(130, 80);
      g.rotate(Math.PI * 0.5);
      g.fillStyle = dCol;
      g.font = '900 72px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(fullNum, 0, 0);
      g.restore();
      // Bold FOX emblem
      g.fillStyle = dCol;
      g.strokeStyle = dAcc;
      g.lineWidth = 3;
      g.font = 'italic 900 84px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FOX', 330, 82);
      if (lc !== '#ea580c') g.strokeText('FOX', 330, 82);
      // Crisp Factory accent bar
      g.fillStyle = dAcc;
      g.fillRect(60, 126, 384, 7);
    } else if (f.brand === 'RockShox') {
      // White/Dark boxed ROCKSHOX badge near top + bold stylized ZEB / BOXXER / PIKE / LYRIK / SID / 35
      const boxBg = isLightLower ? '#0f172a' : '#f8fafc';
      const boxFg = isLightLower ? '#f8fafc' : (lc === '#dc2626' ? '#b91c1c' : '#0f172a');
      g.fillStyle = boxBg;
      g.fillRect(44, 28, 126, 104);
      g.fillStyle = boxFg;
      g.font = '900 22px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ROCK', 107, 60);
      g.fillText('SHOX', 107, 98);
      // Bold model lettering
      g.fillStyle = dCol;
      const fSize = mainWord.length >= 6 ? 66 : 86;
      g.font = `italic 900 ${fSize}px Inter, sans-serif`;
      g.fillText(mainWord, 336, 82);
      g.fillStyle = dAcc;
      g.fillRect(184, 128, 280, 7);
    } else if (f.brand === 'Marzocchi') {
      // Iconic white/black BOMBER racing stripe + bold M badge
      g.fillStyle = '#090b0f';
      g.fillRect(38, 22, 434, 116);
      g.fillStyle = '#f8fafc';
      g.fillRect(38, 22, 434, 10);
      g.fillRect(38, 128, 434, 10);
      g.fillStyle = '#f8fafc';
      g.font = 'italic 900 66px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(mainWord, 226, 82);
      g.fillStyle = '#ef4444';
      g.font = '900 54px Inter, sans-serif';
      g.fillText(numTok || 'M', 422, 82);
    } else if (f.brand === 'Öhlins') {
      // Signature Öhlins racing yellow block + sharp gold stripe
      g.fillStyle = 'rgba(250,204,21,0.16)';
      g.fillRect(38, 22, 436, 116);
      g.fillStyle = '#facc15';
      g.fillRect(38, 22, 436, 9);
      g.fillRect(38, 129, 436, 9);
      g.font = 'italic 900 72px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ÖHLINS', 238, 82);
      g.fillStyle = '#fef08a';
      g.font = '900 52px Inter, sans-serif';
      g.fillText((f.decalLeft || '') + (f.decalRight || ''), 426, 82);
    } else if (f.brand === 'DVO') {
      // Aggressive DVO black/white angular block on emerald green lowers
      g.fillStyle = '#090b0f';
      g.beginPath();
      g.moveTo(40, 26); g.lineTo(476, 26); g.lineTo(454, 134); g.lineTo(18, 134); g.closePath();
      g.fill();
      g.fillStyle = '#f8fafc';
      g.font = 'italic 900 76px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(mainWord, 250, 82);
      g.fillStyle = '#4ade80';
      g.fillRect(52, 120, 392, 7);
    } else if (f.brand === 'Manitou') {
      // Bold crimson-red MANITOU + MEZZER / DORADO technical block
      g.fillStyle = 'rgba(239,68,68,0.18)';
      g.fillRect(36, 24, 440, 112);
      g.fillStyle = '#ef4444';
      g.fillRect(36, 24, 440, 8);
      g.font = 'italic 900 68px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(mainWord, 256, 76);
      g.fillStyle = '#f8fafc';
      g.font = '800 22px Inter, sans-serif';
      g.fillText('MANITOU PRO', 256, 122);
    } else if (f.isMonsterFork) {
      // Neon acid-lime MONSTER 400 claw block
      g.fillStyle = '#090d14';
      g.fillRect(30, 18, 452, 124);
      g.strokeStyle = '#a3e635'; g.lineWidth = 6;
      g.strokeRect(34, 22, 444, 116);
      g.fillStyle = '#a3e635';
      g.font = 'italic 900 58px Inter, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('MONSTER 400', 256, 82);
    } else {
      // SR Suntour & generic
      g.fillStyle = dCol;
      g.font = `italic 900 ${mainWord.length > 6 ? 60 : 76}px Inter, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(mainWord, 256, 80);
      g.fillStyle = dAcc;
      g.fillRect(60, 124, 392, 7);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this._texCache.set(key, tex);
    return tex;
  },

  _isV10Fox40Fork(forkSpec) {
    return !!(forkSpec && (forkSpec.id === 'fox40' || forkSpec.id === 'fox40_silver_pink' || forkSpec.id === 'fox40_orange'));
  },

  _makeRecoloredFox40LowerMat(srcMat, forkSpec) {
    if (!srcMat || !forkSpec || forkSpec.id === 'fox40') return srcMat;
    const key = `v10_fox40_mat|${forkSpec.id}`;
    if (this._texCache.has(key)) return this._texCache.get(key);

    const cloned = srcMat.clone();
    const img = srcMat.map && srcMat.map.image;
    if (img && img.width > 0 && img.height > 0) {
      try {
        const w = img.width, h = img.height;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, w, h);
        const im = g.getImageData(0, 0, w, h);
        const d = im.data;
        const isSilverPink = forkSpec.id === 'fox40_silver_pink';
        const isOrange = forkSpec.id === 'fox40_orange';
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gr = d[i + 1], b = d[i + 2];
          const maxC = Math.max(r, gr, b), minC = Math.min(r, gr, b);
          const lum = 0.299 * r + 0.587 * gr + 0.114 * b;
          const isWarmOrange = r > 105 && r > b * 1.40 && (r - b) > 34;
          const isLightNeutral = lum > 120 && (maxC - minC) < 38;
          if (isSilverPink) {
            if (isWarmOrange) {
              // Orange FOX logo -> iconic Grim Donut hot-pink!
              d[i] = 242;
              d[i + 1] = Math.min(130, 44 + Math.round(gr * 0.22));
              d[i + 2] = 156;
            } else if (isLightNeutral) {
              // Light grey/white "40" numeral -> razor-sharp black on metallic silver lowers!
              d[i] = 22; d[i + 1] = 24; d[i + 2] = 30;
            } else if (lum < 118) {
              // Gloss black lower casting -> gleaming metallic silver!
              const sv = Math.min(242, 206 + Math.round(lum * 0.34));
              d[i] = sv; d[i + 1] = Math.min(246, sv + 4); d[i + 2] = Math.min(252, sv + 10);
            }
          } else if (isOrange) {
            if (isWarmOrange) {
              // Orange FOX logo -> crisp gloss black!
              d[i] = 16; d[i + 1] = 18; d[i + 2] = 22;
            } else if (isLightNeutral) {
              // "40" numeral -> bright white!
              d[i] = 246; d[i + 1] = 248; d[i + 2] = 252;
            } else if (lum < 118) {
              // Gloss black lower casting -> Fox Factory Shiny Orange!
              d[i] = Math.min(255, 232 + Math.round(lum * 0.22));
              d[i + 1] = Math.min(165, 82 + Math.round(lum * 0.36));
              d[i + 2] = Math.min(60, 10 + Math.round(lum * 0.18));
            }
          }
        }
        g.putImageData(im, 0, 0);
        const tex = new THREE.CanvasTexture(c);
        tex.flipY = srcMat.map.flipY;
        tex.anisotropy = 4;
        if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
        tex.needsUpdate = true;
        cloned.map = tex;
        cloned.roughness = isSilverPink ? 0.22 : 0.20;
        cloned.metalness = isSilverPink ? 0.48 : 0.22;
        cloned.needsUpdate = true;
      } catch (_e) {
        cloned.color.setHex(this._srgbColor(forkSpec.lowerColor || '#cbd5e1'));
      }
    } else {
      cloned.color.setHex(this._srgbColor(forkSpec.lowerColor || '#cbd5e1'));
    }
    this._texCache.set(key, cloned);
    return cloned;
  },

  _createV10Fox40Parts(forkSpec, frontRadiusM, modelKey, parentGroup, htLenM = 0.148) {
    this._initShared();
    const srcScene = this._v10GlbScene;
    srcScene.updateMatrixWorld(true);

    const v10ForkDir = { x: 0.45580, y: -0.89008 };
    const v10CrownPt = { x: 0.3654, y: 0.3250 };
    const v10StAng = Math.atan2(v10ForkDir.y, v10ForkDir.x);
    const v10Scale = frontRadiusM >= 0.38 ? 1.16 : frontRadiusM >= 0.33 ? 1.08 : 0.98;

    // Canonical fork-local transform: origin = lower crown (v10CrownPt), +X = down fork axis, +Y = forward normal, +Z = width
    const mToLocal = new THREE.Matrix4()
      .makeRotationZ(-v10StAng)
      .multiply(new THREE.Matrix4().makeTranslation(-v10CrownPt.x, -v10CrownPt.y, 0));

    const grp = new THREE.Group();
    grp.frustumCulled = false;

    const v10UpperRoot = new THREE.Group();
    v10UpperRoot.scale.setScalar(v10Scale);
    const v10StanchionTel = new THREE.Group();
    const v10UpperStanchions = new THREE.Group();
    const v10UpperCrownGrp = new THREE.Group();
    const v10SteererGrp = new THREE.Group();
    // Auto-fit upper crown, upper stanchions & steerer tube cleanly to THIS bike's exact headtube length (htLenM)!
    const targetHtLocal = Math.max(0.085, Math.min(0.22, htLenM / v10Scale));
    // V10 upper crown underside sits at S = -0.140 -> shift so it clamps dead-flush on htTop (-targetHtLocal)!
    v10UpperCrownGrp.position.x = (-targetHtLocal) - (-0.140);
    // V10 upper stanchion half spans S in [-0.1427, 0] -> scale along X to connect lower crown to upper crown cleanly!
    v10UpperStanchions.scale.x = (targetHtLocal + 0.012) / 0.1427;
    // V10 steerer tube spans S in [-0.2168, -0.0074] -> scale along X so it ends flush inside upper crown (never pokes through bars!)
    v10SteererGrp.scale.x = (targetHtLocal + 0.016) / 0.2168;
    v10UpperRoot.add(v10StanchionTel, v10UpperStanchions, v10UpperCrownGrp, v10SteererGrp);

    const v10LowersRoot = new THREE.Group();
    v10LowersRoot.scale.setScalar(v10Scale);

    grp.add(v10UpperRoot, v10LowersRoot);

    let v10StanchionMaxS = 0.226;
    const tmpBox = new THREE.Box3();
    const tmpCtr = new THREE.Vector3();

    const addCanonical = (srcMesh, targetGrp, matOverride = null) => {
      const m = srcMesh.clone();
      if (matOverride) m.material = matOverride;
      const mat4 = mToLocal.clone().multiply(srcMesh.matrixWorld);
      mat4.decompose(m.position, m.quaternion, m.scale);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      targetGrp.add(m);
    };

    srcScene.traverse((obj) => {
      if (!obj.isMesh) return;
      const mn = obj.userData.glbMatName || '';
      const nn = obj.userData.glbNodeName || obj.name || '';
      // Strictly include ONLY V10 Fox 40 & front brake caliper materials (never V10 saddle, pedals, chain, or derailleur!)
      if (mn !== 'M_Fox40_1' && mn !== 'M_Fox40_2' && mn !== 'M_BrakeCaliper_1' && mn !== 'M_BrakeCaliper_2') return;
      tmpBox.setFromObject(obj);
      tmpBox.getCenter(tmpCtr);
      const cx = tmpCtr.x, cy = tmpCtr.y;

      // Skip static mid-stanchion V10 sag ring so it never leaves a floating black line on stanchions
      if (nn.startsWith('Circle.012')) return;

      // 1. V10 Fox 40 Lowers, Arch, Dropouts & Front Brake Caliper
      if (nn.startsWith('1Circle.004')) {
        const lowerMat = this._makeRecoloredFox40LowerMat(obj.material, forkSpec);
        addCanonical(obj, v10LowersRoot, lowerMat);
        return;
      }
      if ((mn === 'M_Fox40_2' && cy < 0.05) || ((mn === 'M_BrakeCaliper_1' || mn === 'M_BrakeCaliper_2') && cx > 0.2)) {
        addCanonical(obj, v10LowersRoot, null);
        return;
      }
      // 2. V10 Fox 40 Kashima Stanchions (split cleanly at lower crown clamp S = 0!)
      if (nn.startsWith('1Circle.003') && mn === 'M_Fox40_1') {
        const split = this._splitMeshByPlane2D(obj, v10CrownPt.x, v10CrownPt.y, v10ForkDir.x, v10ForkDir.y);
        if (split.maxS > 0.10) v10StanchionMaxS = split.maxS;
        if (split.negGeo) {
          const geoUp = split.negGeo.clone();
          geoUp.applyMatrix4(mToLocal);
          const mUp = new THREE.Mesh(geoUp, obj.material);
          mUp.castShadow = true; mUp.receiveShadow = true; mUp.frustumCulled = false;
          v10UpperStanchions.add(mUp);
        }
        if (split.posGeo) {
          const geoLo = split.posGeo.clone();
          geoLo.applyMatrix4(mToLocal);
          const mLo = new THREE.Mesh(geoLo, obj.material);
          mLo.castShadow = true; mLo.receiveShadow = true; mLo.frustumCulled = false;
          v10StanchionTel.add(mLo);
        }
        return;
      }
      // 3. Steerer tube (Cylinder.002) scaled to exact headtube length so it never pokes above stem/bars!
      if (nn.startsWith('Cylinder.002') && mn === 'M_Fox40_2') {
        addCanonical(obj, v10SteererGrp, null);
        return;
      }
      // 4. Upper Crown & Top Caps (1Circle.005, Circle.010, Plane, Circle.011) -> auto-seated flush on htTop!
      if (nn.startsWith('1Circle.005') || nn.startsWith('Circle.010') || nn.startsWith('Plane') || nn.startsWith('Circle.011')) {
        addCanonical(obj, v10UpperCrownGrp, null);
        return;
      }
      // 5. Lower Crown (1Circle.009, Circle.006) -> locked flush at htBot (S = 0)!
      if (mn === 'M_Fox40_1' || mn === 'M_Fox40_2') {
        addCanonical(obj, v10UpperRoot, null);
      }
    });

    if (parentGroup) parentGroup.add(grp);
    return {
      isV10Fox40: true,
      group: grp,
      forkSpec,
      prof: this._getForkChassisProfile(forkSpec),
      v10UpperRoot,
      v10LowersRoot,
      v10StanchionTel,
      v10StanchionMaxS,
      v10Scale,
      axLocalX: 0.59008,
      axLocalY: 0.03779,
      htLenM,
      isDual: true
    };
  },

  _updateV10Fox40Parts(fd, cX, cY, fux, fuy, b, wbOpts = null) {
    const S = this.S;
    const hideFork = !!(wbOpts && wbOpts.hideFork);
    fd.group.visible = !hideFork;
    const fAng = Math.atan2(fuy, fux);
    const fwdX = -fuy, fwdY = fux;
    const slideM = (wbOpts && wbOpts.forkSlide) ? wbOpts.forkSlide * S : 0;
    const crownLowDist = fd.htLenM || 0.145;
    const lcX = cX + fux * (crownLowDist + slideM);
    const lcY = cY + fuy * (crownLowDist + slideM);

    const snapped = !!(b && b.forkSnapped);
    const fComp = Math.max(0, Math.min(1, (b && b.front && b.front.compressionPct) || 0));
    const travelM = 0.202 * (fd.v10Scale / 1.185);
    const dAlong = -fComp * travelM;
    const dGlb = dAlong / fd.v10Scale;

    fd.v10UpperRoot.position.set(lcX, lcY, 0);
    fd.v10UpperRoot.rotation.z = fAng;
    fd.v10LowersRoot.visible = !snapped && !hideFork;
    fd.v10LowersRoot.position.set(lcX + fux * dAlong, lcY + fuy * dAlong, 0);
    fd.v10LowersRoot.rotation.z = fAng;

    if (fd.v10StanchionTel) {
      const targetLen = snapped ? 0.18 : Math.max(0.015, 0.205 + dGlb + 0.012);
      const telScale = Math.max(0.06, Math.min(1.0, targetLen / (fd.v10StanchionMaxS || 0.226)));
      fd.v10StanchionTel.scale.set(telScale, 1, 1);
    }

    const axX = lcX + fux * (fd.axLocalX * fd.v10Scale + dAlong) + fwdX * (fd.axLocalY * fd.v10Scale);
    const axY = lcY + fuy * (fd.axLocalX * fd.v10Scale + dAlong) + fwdY * (fd.axLocalY * fd.v10Scale);
    return { axX, axY };
  },

  _updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM) {
    const fd = g.swapFork;
    const snapped = !!(b && b.forkSnapped);
    const hideFrontWheel = !!(wbOpts && wbOpts.hideFrontWheel);
    const cX = g.htTopWX, cY = g.htTopWY;
    // Derive exact headtube axis directly from htTop -> htBot so EVERY swapped fork is 100.00% collinear with the frame headtube!
    const hdx = (g.htBotWX !== undefined ? g.htBotWX : cX) - cX;
    const hdy = (g.htBotWY !== undefined ? g.htBotWY : cY) - cY;
    const hLen = Math.hypot(hdx, hdy);
    const uxF = hLen > 0.02 ? (hdx / hLen) : (g.forkDir ? g.forkDir.x : 0.44);
    const uyF = hLen > 0.02 ? (hdy / hLen) : (g.forkDir ? g.forkDir.y : -0.898);
    const htLenW = hLen > 0.02 ? hLen : (fd.htLenM || 0.135);

    if (g.glbStockForkUpper) g.glbStockForkUpper.visible = false;
    if (g.glbForkLowers) g.glbForkLowers.visible = false;
    if (g.glbFrontWheel) g.glbFrontWheel.visible = !snapped && !hideFrontWheel;

    if (fd.isV10Fox40) {
      fd.htLenM = htLenW;
      const res = this._updateV10Fox40Parts(fd, cX, cY, uxF, uyF, b, wbOpts);
      return snapped ? { fwX: null, fwY: null } : { fwX: res.axX, fwY: res.axY - wheelDropM };
    }

    // Exact millimeter travel calibration strictly coaxial with the GLB frame headtube!
    const wheelR = (b && b.front) ? b.front.radius * this.S : 0.40;
    const lowerLenM = Math.max(0.355, Math.min(0.495, wheelR + 0.068));
    const travelMm = (fd.forkSpec && fd.forkSpec.travelMm) || 170;
    const travelM = (travelMm / 1000) * (g.sFrame || 1.05);
    const fComp = Math.max(0, Math.min(1, (b && b.front && b.front.compressionPct) || 0));
    const exposedM = (1 - fComp) * travelM + 0.024;
    const totalDist = htLenW + exposedM + lowerLenM;
    const axX = cX + uxF * totalDist;
    const axY = cY + uyF * totalDist;

    this._updateDetailedForkParts(fd, cX, cY, axX, axY, b, wbOpts, lowerLenM);
    return snapped ? { fwX: null, fwY: null } : { fwX: axX + uxF * forkSlideM, fwY: axY + uyF * forkSlideM - wheelDropM };
  },

  _clamp4BarAxle(mainPivot, L_cs, rockerPivot, L_rocker, L_ss, csAngLive) {
    const ax = { x: mainPivot.x + Math.cos(csAngLive) * L_cs, y: mainPivot.y + Math.sin(csAngLive) * L_cs };
    const d = Math.hypot(ax.x - rockerPivot.x, ax.y - rockerPivot.y);
    const dMax = L_rocker + L_ss - 0.006;
    const dMin = Math.abs(L_ss - L_rocker) + 0.006;
    if (d <= dMax && d >= dMin) return { axG: ax, csAng: csAngLive };
    const targetD = d > dMax ? dMax : dMin;
    const pA = this._solveCircle2D(mainPivot, L_cs, rockerPivot, targetD, 1);
    const pB = this._solveCircle2D(mainPivot, L_cs, rockerPivot, targetD, -1);
    const best = Math.hypot(pA.x - ax.x, pA.y - ax.y) <= Math.hypot(pB.x - ax.x, pB.y - ax.y) ? pA : pB;
    return { axG: best, csAng: Math.atan2(best.y - mainPivot.y, best.x - mainPivot.x) };
  },

  _createDetailedForkParts(forkSpec, frontRadiusM, modelKey, parentGroup, htLenM = 0.148) {
    this._initShared();
    if (this._isV10Fox40Fork(forkSpec)) {
      if (this._v10GlbScene) {
        return this._createV10Fox40Parts(forkSpec, frontRadiusM, modelKey, parentGroup, htLenM);
      }
      this._ensureV10Glb();
    }
    const prof = this._getForkChassisProfile(forkSpec);
    const f = prof.f;
    const isV10Stock = (modelKey === 'v10' || modelKey === 'v10_legacy') && f.id === 'fox40';
    const darkMat = this._makeMat(0x141820, 0.36, 0.52);
    const silverMat = this._makeMat(0xdbe4ee, 0.20, 0.90);
    const chromeMat = this._makeMat(0xe2e8f0, 0.12, 0.96);
    const stMat = f.stanchion === 'black'
      ? this._makeMat(0x1f242e, 0.16, 0.84)
      : f.stanchion === 'chrome' ? chromeMat : this._makeMat(this._srgbColor('#c8921e'), 0.15, 0.88);
    const lowCol = this._srgbColor(f.lowerColor || '#141820');
    const lowMat = this._makeMat(lowCol, 0.22, 0.34);
    const crownMat = this._makeMat(f.brand === 'Öhlins' ? 0x161a22 : 0x1a212e, 0.24, 0.74);
    const dialCol = this._srgbColor(f.dialColor || '#2563eb');
    const dialHiCol = this._srgbColor(f.dialHi || '#38bdf8');
    const { legZ, stRad, lowRad, isDual, isInverted, isReverseArch, isStepCast, hasBleeders } = prof;

    const grp = new THREE.Group();
    grp.frustumCulled = false;

    const decTexL = isV10Stock ? this._makeV10Fox40DecalTex() : this._makeForkDecalTexture(f, false);
    const decTexR = isV10Stock ? this._makeV10Fox40DecalTex() : this._makeForkDecalTexture(f, true);
    const decMatL = new THREE.MeshBasicMaterial({ map: decTexL, transparent: true, side: THREE.FrontSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const decMatR = new THREE.MeshBasicMaterial({ map: decTexR, transparent: true, side: THREE.FrontSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const decW = prof.isMonster ? 0.34 : 0.30;
    const decH = prof.isMonster ? 0.082 : 0.068;

    // For Inverted USD (Manitou Dorado): upper tubes are thick carbon/black, lower telescoping tubes are polished chrome + carbon fork guards!
    const upperMat = isInverted ? this._makeMat(0x181c24, 0.30, 0.44) : stMat;
    const lowerTubeMat = isInverted ? chromeMat : lowMat;

    const fd = {
      group: grp,
      forkSpec: f,
      prof,
      stL: this._makeTube(upperMat), stR: this._makeTube(upperMat),
      lowL: this._makeTube(lowerTubeMat), lowR: this._makeTube(lowerTubeMat),
      stepLowL: isStepCast ? this._makeTube(lowMat) : null,
      stepLowR: isStepCast ? this._makeTube(lowMat) : null,
      usdGuardL: isInverted ? new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.25, 0.024), this._makeMat(0x141820, 0.38, 0.32)) : null,
      usdGuardR: isInverted ? new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.25, 0.024), this._makeMat(0x141820, 0.38, 0.32)) : null,
      sealL: this._makeTube(darkMat, false), sealR: this._makeTube(darkMat, false),
      garterL: new THREE.Mesh(new THREE.TorusGeometry((isInverted ? stRad : lowRad) + 0.004, 0.0030, 8, 16), silverMat),
      garterR: new THREE.Mesh(new THREE.TorusGeometry((isInverted ? stRad : lowRad) + 0.004, 0.0030, 8, 16), silverMat),
      sagRing: new THREE.Mesh(new THREE.TorusGeometry(stRad + 0.0035, 0.0048, 8, 18), this._makeMat((modelKey === 'capra' || modelKey === 'capra_legacy') ? 0xf97316 : 0xef4444, 0.35, 0.1)),
      bumpL: isDual ? this._makeTube(darkMat, false) : null,
      bumpR: isDual ? this._makeTube(darkMat, false) : null,
      arch: !isInverted ? new THREE.Mesh(new THREE.TorusGeometry(legZ, prof.isMArch ? 0.025 : 0.021, 10, 20, Math.PI), lowMat) : null,
      frontCal: (modelKey !== 'trickshot' && modelKey !== 'trickshot_legacy') ? new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.046, 0.038), darkMat) : null,
      reboundKnob: new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.018, 10), this._makeMat(0xef4444, 0.30, 0.65)),
      crownLow: new THREE.Group(),
      crownUp: isDual ? new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.032, legZ * 2.55), crownMat) : null,
      dialL: new THREE.Mesh(new THREE.CylinderGeometry(stRad * 0.68, stRad * 0.74, 0.015, 12), this._makeMat(dialCol, 0.22, 0.72)),
      dialR: new THREE.Mesh(new THREE.CylinderGeometry(stRad * 0.68, stRad * 0.74, 0.015, 12), this._makeMat(f.brand === 'SR Suntour' ? 0x475569 : dialHiCol, 0.28, 0.68)),
      fender: f.fender ? new THREE.Mesh(new THREE.TorusGeometry(frontRadiusM + 0.052, 0.017, 6, 18, Math.PI * 0.48), darkMat) : null,
      bleedL: hasBleeders ? new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.015, 8), silverMat) : null,
      bleedR: hasBleeders ? new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.015, 8), silverMat) : null,
      decL: new THREE.Mesh(new THREE.PlaneGeometry(decW, decH), decMatL),
      decR: new THREE.Mesh(new THREE.PlaneGeometry(decW, decH), decMatR),
      axleCaps: new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, legZ * 2.25, 10), darkMat),
      legZ, stRad, lowRad, isDual, isInverted, isReverseArch, isStepCast, htLenM
    };

    // Sculpted single-crown gull-wing forged bridge vs flat CNC dual lower crown
    if (isDual) {
      const cPlate = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.034, legZ * 2.55), crownMat);
      cPlate.castShadow = true;
      fd.crownLow.add(cPlate);
    } else {
      const cBridge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, legZ * 2.38), crownMat);
      cBridge.castShadow = true;
      fd.crownLow.add(cBridge);
      [-legZ, legZ].forEach((cz) => {
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(stRad + 0.010, stRad + 0.009, 0.048, 12), crownMat);
        sock.position.set(0, -0.006, cz);
        fd.crownLow.add(sock);
      });
      const steerBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.033, 0.042, 12), crownMat);
      steerBoss.position.set(0, 0.014, 0);
      fd.crownLow.add(steerBoss);
    }
    [-legZ * 1.15, legZ * 1.15].forEach((bz) => {
      const pBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6), silverMat);
      pBolt.rotation.z = Math.PI * 0.5; pBolt.position.set(0.038, 0, bz);
      fd.crownLow.add(pBolt);
    });

    fd.axleCaps.rotation.x = Math.PI * 0.5;
    if (fd.bleedL) fd.bleedL.rotation.z = Math.PI * 0.5;
    if (fd.bleedR) fd.bleedR.rotation.z = Math.PI * 0.5;

    [fd.stL, fd.stR, fd.lowL, fd.lowR, fd.stepLowL, fd.stepLowR, fd.usdGuardL, fd.usdGuardR,
     fd.sealL, fd.sealR, fd.garterL, fd.garterR, fd.sagRing, fd.bumpL, fd.bumpR, fd.arch,
     fd.frontCal, fd.reboundKnob, fd.crownLow, fd.crownUp, fd.dialL, fd.dialR, fd.fender,
     fd.bleedL, fd.bleedR, fd.decL, fd.decR, fd.axleCaps].forEach((m) => {
      if (!m) return;
      m.frustumCulled = false;
      if (m.isMesh) m.castShadow = true;
      grp.add(m);
    });
    if (fd.crownUp) {
      [-legZ * 1.15, legZ * 1.15].forEach((bz) => {
        const pBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6), silverMat);
        pBolt.rotation.z = Math.PI * 0.5; pBolt.position.set(0.038, 0, bz);
        fd.crownUp.add(pBolt);
      });
    }

    if (parentGroup) parentGroup.add(grp);
    return fd;
  },

  _updateDetailedForkParts(fd, cX, cY, wX, wY, b, wbOpts = null, lowerLenOverride = null) {
    if (!fd) return;
    if (fd.isV10Fox40) {
      const fdx0 = wX - cX, fdy0 = wY - cY, fLen0 = Math.hypot(fdx0, fdy0) || 0.5;
      this._updateV10Fox40Parts(fd, cX, cY, fdx0 / fLen0, fdy0 / fLen0, b, wbOpts);
      return;
    }
    const S = this.S;
    const hideFork = !!(wbOpts && wbOpts.hideFork);
    fd.group.visible = !hideFork;
    if (hideFork) return;

    const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
    const fux = fdx / fLen, fuy = fdy / fLen, fAng = Math.atan2(fuy, fux);
    const fwdX = -fuy, fwdY = fux;

    // Optional manual workbench fork slide along steerer axis
    const slideM = (wbOpts && wbOpts.forkSlide) ? wbOpts.forkSlide * S : 0;
    const scX = cX + fux * slideM, scY = cY + fuy * slideM;
    const swX = wX + fux * slideM, swY = wY + fuy * slideM;

    const crownLowDist = fd.htLenM || (fd.isDual ? 0.150 : 0.145);
    const wheelR = (b && b.front) ? b.front.radius * S : 0.40;
    const lowerLen = lowerLenOverride || Math.max(0.355, Math.min(0.495, wheelR + 0.068));
    const sealDist = fd.isInverted
      ? Math.max(crownLowDist + 0.18, Math.min(fLen - 0.14, fLen * 0.62))
      : Math.max(crownLowDist + 0.022, fLen - lowerLen);
    const sX = scX + fux * sealDist, sY = scY + fuy * sealDist;

    const snapped = !!(b && b.forkSnapped);
    [fd.lowL, fd.lowR, fd.stepLowL, fd.stepLowR, fd.usdGuardL, fd.usdGuardR,
     fd.sealL, fd.sealR, fd.garterL, fd.garterR, fd.sagRing, fd.arch,
     fd.reboundKnob, fd.decL, fd.decR, fd.fender, fd.frontCal, fd.bleedL, fd.bleedR, fd.axleCaps].forEach((m) => {
      if (m) m.visible = !snapped;
    });

    const stStartX = fd.isDual ? scX : (scX + fux * crownLowDist);
    const stStartY = fd.isDual ? scY : (scY + fuy * crownLowDist);
    const stEndX = snapped ? (stStartX + fux * 0.24) : sX;
    const stEndY = snapped ? (stStartY + fuy * 0.24) : sY;
    const upTubeR = fd.isInverted ? fd.lowRad : fd.stRad;
    this._placeTube(fd.stL, stStartX, stStartY, fd.legZ, stEndX, stEndY, fd.legZ, upTubeR);
    this._placeTube(fd.stR, stStartX, stStartY, -fd.legZ, stEndX, stEndY, -fd.legZ, upTubeR);

    if (fd.bumpL) {
      this._placeTube(fd.bumpL, scX + fux * 0.08, scY + fuy * 0.08, fd.legZ, scX + fux * 0.125, scY + fuy * 0.125, fd.legZ, upTubeR * 1.16);
      this._placeTube(fd.bumpR, scX + fux * 0.08, scY + fuy * 0.08, -fd.legZ, scX + fux * 0.125, scY + fuy * 0.125, -fd.legZ, upTubeR * 1.16);
    }

    if (!snapped) {
      const lowTubeR = fd.isInverted ? fd.stRad * 0.92 : fd.lowRad;
      if (fd.isStepCast && fd.stepLowL && fd.stepLowR) {
        // Fox 32/34 Step-Cast stepped narrower lower section near dropouts!
        const stepX = sX + (swX - sX) * 0.66, stepY = sY + (swY - sY) * 0.66;
        this._placeTube(fd.lowL, sX, sY, fd.legZ, stepX, stepY, fd.legZ, lowTubeR);
        this._placeTube(fd.lowR, sX, sY, -fd.legZ, stepX, stepY, -fd.legZ, lowTubeR);
        this._placeTube(fd.stepLowL, stepX, stepY, fd.legZ * 0.88, swX, swY, fd.legZ * 0.88, lowTubeR * 0.78);
        this._placeTube(fd.stepLowR, stepX, stepY, -fd.legZ * 0.88, swX, swY, -fd.legZ * 0.88, lowTubeR * 0.78);
      } else {
        this._placeTube(fd.lowL, sX, sY, fd.legZ, swX, swY, fd.legZ, lowTubeR);
        this._placeTube(fd.lowR, sX, sY, -fd.legZ, swX, swY, -fd.legZ, lowTubeR);
      }

      if (fd.usdGuardL && fd.usdGuardR) {
        // Manitou Dorado USD molded carbon lower stanchion guards
        const gmX = (sX + swX) * 0.5 + fwdX * (fd.stRad + 0.016);
        const gmY = (sY + swY) * 0.5 + fwdY * (fd.stRad + 0.016);
        fd.usdGuardL.position.set(gmX, gmY, fd.legZ);
        fd.usdGuardL.rotation.z = fAng + Math.PI * 0.5;
        fd.usdGuardR.position.set(gmX, gmY, -fd.legZ);
        fd.usdGuardR.rotation.z = fAng + Math.PI * 0.5;
      }

      const sealR = fd.isInverted ? upTubeR * 1.10 : fd.lowRad * 1.14;
      this._placeTube(fd.sealL, sX - fux * 0.022, sY - fuy * 0.022, fd.legZ, sX + fux * 0.036, sY + fuy * 0.036, fd.legZ, sealR);
      this._placeTube(fd.sealR, sX - fux * 0.022, sY - fuy * 0.022, -fd.legZ, sX + fux * 0.036, sY + fuy * 0.036, -fd.legZ, sealR);

      fd.garterL.position.set(sX, sY, fd.legZ); this._alignRingAlongAxis(fd.garterL, fux, fuy, 0);
      fd.garterR.position.set(sX, sY, -fd.legZ); this._alignRingAlongAxis(fd.garterR, fux, fuy, 0);

      const curUsed = (b && b.front && b.front.compressionPct) || 0;
      const maxUsed = Math.max(curUsed, (b && b.front && b.front.maxCompPct) || 0);
      const strokeM = Math.max(0.06, (((b && b.front && b.front.restLen) || 90) - ((b && b.front && b.front.minLen) || 60)) * S);
      const oDist = fd.isInverted
        ? Math.min(fLen - 0.04, sealDist + 0.03 + strokeM * Math.max(0, maxUsed - curUsed) * 0.7)
        : Math.max(crownLowDist + 0.024, Math.min(sealDist - 0.016, sealDist - strokeM * Math.max(0, maxUsed - curUsed) * 0.85));
      fd.sagRing.position.set(scX + fux * oDist, scY + fuy * oDist, fd.legZ);
      this._alignRingAlongAxis(fd.sagRing, fux, fuy, 0);

      if (fd.arch) {
        const archSign = fd.isReverseArch ? -1 : 1; // Manitou Mezzer reverse arch behind stanchions!
        const ayX = archSign * fwdX * 0.88 - fux * 0.47, ayY = archSign * fwdY * 0.88 - fuy * 0.47;
        const ayLen = Math.hypot(ayX, ayY) || 1;
        const uxA = ayX / ayLen, uyA = ayY / ayLen;
        const mArch = new THREE.Matrix4().makeBasis(
          new THREE.Vector3(0, 0, 1),
          new THREE.Vector3(uxA, uyA, 0),
          new THREE.Vector3(-uyA, uxA, 0)
        );
        fd.arch.position.set(sX + fux * 0.008 + archSign * fwdX * 0.014, sY + fuy * 0.008 + archSign * fwdY * 0.014, 0);
        fd.arch.quaternion.setFromRotationMatrix(mArch);
      }

      if (fd.frontCal) {
        fd.frontCal.position.set(swX - fux * 0.105 - fwdX * 0.056, swY - fuy * 0.105 - fwdY * 0.056, -fd.legZ * 0.78);
        fd.frontCal.rotation.z = fAng + Math.PI * 0.5;
      }
      if (fd.bleedL) {
        fd.bleedL.position.set(sX - fwdX * (fd.lowRad + 0.004), sY - fwdY * (fd.lowRad + 0.004), fd.legZ);
        fd.bleedL.rotation.z = fAng + Math.PI * 0.5;
      }
      if (fd.bleedR) {
        fd.bleedR.position.set(sX - fwdX * (fd.lowRad + 0.004), sY - fwdY * (fd.lowRad + 0.004), -fd.legZ);
        fd.bleedR.rotation.z = fAng + Math.PI * 0.5;
      }
      fd.reboundKnob.position.set(swX + fux * 0.032, swY + fuy * 0.032, fd.legZ);
      fd.reboundKnob.rotation.z = fAng + Math.PI * 0.5;
      fd.axleCaps.position.set(swX, swY, 0);

      // Outward decals sit on upper thick carbon legs for Dorado USD, or lower castings for normal forks
      const decMidX = fd.isInverted ? (stStartX + sX) * 0.5 : (sX + swX) * 0.5;
      const decMidY = fd.isInverted ? (stStartY + sY) * 0.5 : (sY + swY) * 0.5;
      const decZOff = fd.legZ + (fd.isInverted ? upTubeR : fd.lowRad) + 0.003;
      fd.decL.position.set(decMidX, decMidY, decZOff);
      fd.decL.rotation.set(0, 0, fAng);
      fd.decR.position.set(decMidX, decMidY, -decZOff);
      fd.decR.rotation.set(0, Math.PI, -fAng);

      if (fd.fender) {
        fd.fender.position.set(swX, swY, 0);
        fd.fender.rotation.z = fAng + Math.PI * 0.56;
      }
    }

    fd.crownLow.position.set(scX + fux * crownLowDist, scY + fuy * crownLowDist, 0);
    fd.crownLow.rotation.z = fAng + Math.PI * 0.5;
    if (fd.crownUp) { fd.crownUp.position.set(scX, scY, 0); fd.crownUp.rotation.z = fAng + Math.PI * 0.5; }
    const dBX = scX + (fd.isDual ? 0 : fux * crownLowDist) - fux * 0.024;
    const dBY = scY + (fd.isDual ? 0 : fuy * crownLowDist) - fuy * 0.024;
    fd.dialL.position.set(dBX, dBY, fd.legZ); fd.dialR.position.set(dBX, dBY, -fd.legZ);
    fd.dialL.rotation.z = fAng + Math.PI * 0.5; fd.dialR.rotation.z = fAng + Math.PI * 0.5;
  },

  _createCustomShockParts(shockSpec, parentGroup) {
    this._initShared();
    const s = shockSpec || (typeof SHOCK_CATALOG !== 'undefined' ? SHOCK_CATALOG.fox_dhx2 : { style: 'coil', springColor: '#ea580c' });
    const grp = new THREE.Group();
    grp.frustumCulled = false;
    const isCoil = s.style === 'coil';
    const shBodyMat = this._makeMat(0x141820, 0.22, 0.78);
    const shShaftMat = s.style === 'air_kashima'
      ? this._makeMat(0xc99422, 0.15, 0.92) : this._makeMat(0xe2e8f0, 0.14, 0.96);
    const shCan = this._makeTube(shBodyMat);
    const shShaft = this._makeTube(shShaftMat);
    const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0046, 8, 18), this._makeMat(0xef4444, 0.35, 0.1));
    const pbRes = this._makeTube(shBodyMat);
    const dialMat = this._makeMat(isCoil ? this._srgbColor(s.springColor || '#f97316') : 0x2563eb, 0.22, 0.68);
    const pbDial = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 12), dialMat);
    const hasPiggyback = s.piggyback !== false;
    pbRes.visible = hasPiggyback;
    pbDial.visible = hasPiggyback;
    grp.add(shCan, shShaft, oRing, pbRes, pbDial);
    let coilMesh = null;
    if (isCoil) {
      coilMesh = this._buildCoilSpring(this._makeMat(this._srgbColor(s.springColor || '#ea580c'), 0.22, 0.42), 0.031, 6.5, 0.22);
      grp.add(coilMesh);
    }
    if (parentGroup) parentGroup.add(grp);
    return { group: grp, shCan, shShaft, oRing, pbRes, pbDial, coilMesh, isCoil, isKashima: s.style === 'air_kashima' };
  },

  _updateCustomShockParts(sd, ax, ay, bx, by, restM, b, isInverted = false) {
    if (!sd) return;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 0.01;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const canLen = Math.min(len * 0.56, 0.155);
    const exposedLen = Math.max(0.02, len - canLen);
    const curComp = (b && b.rear && b.rear.compressionPct) || 0;
    const maxComp = Math.max(curComp, (b && b.rear && b.rear.maxCompPct) || 0);
    const maxStrokeM = restM * 0.42;
    const oDistFromLip = Math.max(0.010, Math.min(exposedLen - 0.012, Math.max(0, maxComp - curComp) * maxStrokeM * 0.85 + 0.010));

    if (isInverted) {
      const lipX = bx - ux * canLen, lipY = by - uy * canLen;
      this._placeTube(sd.shCan, bx, by, 0, lipX, lipY, 0, 0.030);
      this._placeTube(sd.shShaft, lipX, lipY, 0, ax, ay, 0, 0.018);
      sd.oRing.visible = !sd.isCoil;
      sd.oRing.position.set(lipX - ux * oDistFromLip, lipY - uy * oDistFromLip, 0);
      this._alignRingAlongAxis(sd.oRing, ux, uy, 0);
      this._placeTube(sd.pbRes, ax + nx * 0.040, ay + ny * 0.040, 0, ax + nx * 0.040 + ux * 0.11, ay + ny * 0.040 + uy * 0.11, 0, 0.016);
      sd.pbDial.position.set(ax + nx * 0.040, ay + ny * 0.040, 0);
      sd.pbDial.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
    } else {
      const lipX = ax + ux * canLen, lipY = ay + uy * canLen;
      this._placeTube(sd.shCan, ax, ay, 0, lipX, lipY, 0, sd.isCoil ? 0.022 : 0.030);
      this._placeTube(sd.shShaft, lipX, lipY, 0, bx, by, 0, sd.isCoil ? 0.013 : 0.018);
      sd.oRing.visible = !sd.isCoil;
      sd.oRing.position.set(lipX + ux * oDistFromLip, lipY + uy * oDistFromLip, 0);
      this._alignRingAlongAxis(sd.oRing, ux, uy, 0);
      this._placeTube(sd.pbRes, ax + nx * 0.040, ay + ny * 0.040, 0, ax + nx * 0.040 + ux * 0.11, ay + ny * 0.040 + uy * 0.11, 0, 0.016);
      sd.pbDial.position.set(ax + nx * 0.040 + ux * 0.115, ay + ny * 0.040 + uy * 0.115, 0);
      sd.pbDial.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
    }
    if (sd.coilMesh) {
      sd.coilMesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, 0);
      sd.coilMesh.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
      sd.coilMesh.scale.set(1, Math.max(0.42, len / 0.25), 1);
    }
  },

  // Standalone Upright 3D Fork for Manual Install Workbench (prep_3d phase in 2.5D mode!)
  buildStandaloneFork3D(forkSpec) {
    this._initShared();
    const prof = this._getForkChassisProfile(forkSpec);
    const f = prof.f;
    const grp = new THREE.Group();
    const { isDual, isInverted, isReverseArch, isStepCast, isMonster, hasBleeders } = prof;

    const darkMat = this._makeMat(0x141820, 0.34, 0.54);
    const silverMat = this._makeMat(0xdbe4ee, 0.18, 0.92);
    const chromeMat = this._makeMat(0xe2e8f0, 0.12, 0.96);
    const steererMat = this._makeMat(0x94a3b8, 0.26, 0.86);
    const crownMat = this._makeMat(0x1b2230, 0.24, 0.74);
    const stMat = f.stanchion === 'black'
      ? this._makeMat(0x202530, 0.16, 0.86)
      : f.stanchion === 'chrome' ? chromeMat : this._makeMat(this._srgbColor('#c8921e'), 0.15, 0.88);
    const lowMat = this._makeMat(this._srgbColor(f.lowerColor || '#141820'), 0.22, 0.34);
    const upperMat = isInverted ? this._makeMat(0x181c24, 0.30, 0.44) : stMat;
    const lowerTubeMat = isInverted ? chromeMat : lowMat;
    const dialMat = this._makeMat(this._srgbColor(f.dialColor || '#2563eb'), 0.22, 0.74);
    const dialHiMat = this._makeMat(this._srgbColor(f.dialHi || '#60a5fa'), 0.26, 0.70);

    // Upright studio coordinates: +Y up, +X right leg, -X left leg, +Z front toward viewer!
    const legHalf = isMonster ? 0.090 : 0.076;
    const stR = prof.stRad;
    const lowR = prof.lowRad;
    const crownLowY = isDual ? 0.17 : 0.19;
    const crownHighY = 0.29;
    const steererTopY = 0.46;
    const sealY = isInverted ? -0.14 : (isMonster ? -0.04 : -0.02);
    const axleY = -0.44;
    const stBaseY = isDual ? crownLowY + 0.015 : crownLowY + 0.045;

    // 1. Tapered hollow alloy steerer tube + dark bore + silver crown-race flange ledge
    const steerer = new THREE.Mesh(new THREE.CylinderGeometry(0.0143, 0.0195, steererTopY - stBaseY, 20), steererMat);
    steerer.position.set(0, (steererTopY + stBaseY) * 0.5, 0);
    steerer.castShadow = true; grp.add(steerer);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.016, 16), this._makeMat(0x030508, 0.9, 0.1));
    bore.position.set(0, steererTopY - 0.004, 0); grp.add(bore);
    const crLedge = new THREE.Mesh(new THREE.CylinderGeometry(0.0215, 0.0225, 0.010, 20), silverMat);
    crLedge.position.set(0, stBaseY + 0.005, 0); grp.add(crLedge);

    // 2. Crown(s)
    if (isDual) {
      [crownLowY, crownHighY].forEach((cy) => {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(legHalf * 2.55, 0.026, 0.068), crownMat);
        plate.position.set(0, cy, 0); plate.castShadow = true; grp.add(plate);
        [-legHalf, legHalf].forEach((sx) => {
          const clamp = new THREE.Mesh(new THREE.CylinderGeometry((isInverted ? lowR : stR) + 0.008, (isInverted ? lowR : stR) + 0.008, 0.032, 16), crownMat);
          clamp.position.set(sx, cy, 0); grp.add(clamp);
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.014, 6), silverMat);
          bolt.rotation.x = Math.PI * 0.5;
          bolt.position.set(sx + (sx > 0 ? 0.024 : -0.024), cy, 0.032); grp.add(bolt);
        });
      });
    } else {
      // Sculpted gull-wing single crown curving up to steerer boss
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = -legHalf + t * legHalf * 2;
        const y = crownLowY + Math.pow(Math.sin(t * Math.PI), 0.78) * 0.048;
        pts.push(new THREE.Vector3(x, y, 0));
      }
      const archCurve = new THREE.CatmullRomCurve3(pts);
      const gull = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.020, 12, false), crownMat);
      gull.scale.set(1, 1, 1.35); gull.castShadow = true; grp.add(gull);
      [-legHalf, legHalf].forEach((sx) => {
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(stR + 0.008, stR + 0.007, 0.042, 16), crownMat);
        sock.position.set(sx, crownLowY, 0); grp.add(sock);
      });
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.036, 16), crownMat);
      boss.position.set(0, crownLowY + 0.038, 0); grp.add(boss);
    }

    // 3. Left & Right Legs (Stanchions, Seals, Garter Springs, Lowers, Dropouts, Wrapped Decals)
    const upTopY = isDual ? crownHighY + 0.015 : crownLowY;
    const upR = isInverted ? lowR : stR;
    const loR = isInverted ? stR * 0.92 : lowR;
    const decTexL = this._makeForkDecalTexture(f, false);
    const decTexR = this._makeForkDecalTexture(f, true);

    [-legHalf, legHalf].forEach((sx, idx) => {
      const isRight = idx === 1;
      // Upper tube
      const upTube = new THREE.Mesh(new THREE.CylinderGeometry(upR, upR, upTopY - sealY, 20), upperMat);
      upTube.position.set(sx, (upTopY + sealY) * 0.5, 0); upTube.castShadow = true; grp.add(upTube);

      // Dual-crown rubber bumpers
      if (isDual) {
        const bump = new THREE.Mesh(new THREE.CylinderGeometry(upR + 0.005, upR + 0.005, 0.032, 16), darkMat);
        bump.position.set(sx, crownHighY - 0.055, 0); grp.add(bump);
      }

      // Anodized top dials
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(stR * 0.78, stR * 0.85, 0.016, 14), isRight ? dialMat : dialHiMat);
      cap.position.set(sx, upTopY + 0.012, 0); grp.add(cap);

      // Red sag O-ring
      if (isRight) {
        const sag = new THREE.Mesh(new THREE.TorusGeometry(stR + 0.003, 0.004, 8, 18), this._makeMat(0xef4444, 0.35, 0.1));
        sag.rotation.x = Math.PI * 0.5;
        sag.position.set(sx, isInverted ? sealY - 0.06 : sealY + 0.065, 0); grp.add(sag);
      }

      // Dust wiper seal + silver garter spring
      const seal = new THREE.Mesh(new THREE.CylinderGeometry((isInverted ? upR : loR) + 0.004, (isInverted ? upR : loR) + 0.006, 0.028, 18), darkMat);
      seal.position.set(sx, sealY, 0); grp.add(seal);
      const garter = new THREE.Mesh(new THREE.TorusGeometry((isInverted ? upR : loR) + 0.005, 0.0028, 8, 18), silverMat);
      garter.rotation.x = Math.PI * 0.5;
      garter.position.set(sx, sealY + 0.008, 0); grp.add(garter);

      // Lower tube (Step-Cast stepped OR regular tapered OR USD chrome)
      if (isStepCast) {
        const stepY = sealY + (axleY - sealY) * 0.65;
        const loA = new THREE.Mesh(new THREE.CylinderGeometry(loR, loR * 0.94, sealY - stepY, 20), lowerTubeMat);
        loA.position.set(sx, (sealY + stepY) * 0.5, 0); loA.castShadow = true; grp.add(loA);
        const loB = new THREE.Mesh(new THREE.CylinderGeometry(loR * 0.78, loR * 0.74, stepY - axleY, 18), lowerTubeMat);
        loB.position.set(sx * 0.92, (stepY + axleY) * 0.5, 0); loB.castShadow = true; grp.add(loB);
      } else {
        const lo = new THREE.Mesh(new THREE.CylinderGeometry(loR, loR * 0.88, sealY - axleY, 20), lowerTubeMat);
        lo.position.set(sx, (sealY + axleY) * 0.5, 0); lo.castShadow = true; grp.add(lo);
      }

      if (isInverted) {
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.24, 0.024), darkMat);
        guard.position.set(sx, (sealY + axleY) * 0.5, stR + 0.016); grp.add(guard);
      }

      // 360° Curved Decal Sleeve wrapping around outer leg so graphics look crisp at EVERY yaw angle!
      const decR = (isInverted ? upR : loR) + 0.0018;
      const decY = isInverted ? (upTopY + sealY) * 0.5 : (sealY + axleY) * 0.5;
      const decH = isInverted ? 0.24 : 0.27;
      const decMat = new THREE.MeshBasicMaterial({ map: isRight ? decTexR : decTexL, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      // Rotate decal texture vertically on outward-facing cylindrical arc
      const arcGeo = new THREE.CylinderGeometry(decR, decR * 0.93, decH, 16, 1, true, isRight ? -0.4 : Math.PI - 1.3, 1.7);
      const uvAttr = arcGeo.attributes.uv;
      for (let ui = 0; ui < uvAttr.count; ui++) {
        const u = uvAttr.getX(ui), v = uvAttr.getY(ui);
        uvAttr.setXY(ui, 1 - v, u);
      }
      const decSleeve = new THREE.Mesh(arcGeo, decMat);
      decSleeve.position.set(sx, decY, 0);
      grp.add(decSleeve);

      // Rear bleed valves on 38/40mm forks
      if (hasBleeders) {
        const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), silverMat);
        bl.rotation.x = Math.PI * 0.5;
        bl.position.set(sx, sealY - 0.03, -(loR + 0.004)); grp.add(bl);
      }

      // Brake post mounts on left leg (-X, rear -Z)
      if (!isRight && f.id !== 'bomber_dj') {
        const pm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.078, 0.032), lowMat);
        pm.position.set(sx - 0.006, axleY + 0.085, -(loR + 0.012)); grp.add(pm);
      }

      // Red rebound clicker knob under right leg
      if (isRight) {
        const reb = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.008, 0.016, 10), this._makeMat(0xef4444, 0.28, 0.68));
        reb.position.set(sx, axleY - 0.024, 0); grp.add(reb);
      }
    });

    // Thru-axle + dropout bosses
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, legHalf * 2.38, 14), darkMat);
    axle.rotation.z = Math.PI * 0.5; axle.position.set(0, axleY, 0); grp.add(axle);

    // Horseshoe fork arch (front +Z, or rear -Z for Manitou Mezzer reverse arch!)
    if (!isInverted) {
      const zArch = isReverseArch ? -0.042 : 0.042;
      const archPts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = -legHalf + t * legHalf * 2;
        const y = sealY - 0.015 + Math.sin(t * Math.PI) * 0.085;
        const z = zArch * (0.45 + 0.55 * Math.sin(t * Math.PI));
        archPts.push(new THREE.Vector3(x, y, z));
      }
      const arch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 24, prof.isMArch ? 0.016 : 0.013, 10, false), lowMat);
      arch.castShadow = true; grp.add(arch);
    }

    // Bolt-on 3D Fender if fork has fender
    if (f.fender) {
      const fPts = [new THREE.Vector3(0, sealY + 0.078, -0.075), new THREE.Vector3(0, sealY + 0.095, 0.0), new THREE.Vector3(0, sealY + 0.070, 0.095)];
      const fend = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fPts), 14, 0.022, 8, false), darkMat);
      fend.scale.set(2.4, 0.35, 1.0); grp.add(fend);
    }

    // Animated 3D Crown Race ring + Star Nut for Manual Install steps!
    const crownRace = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0052, 10, 24), silverMat);
    crownRace.rotation.x = Math.PI * 0.5;
    crownRace.position.set(0, stBaseY + 0.012, 0);
    crownRace.visible = false;
    grp.add(crownRace);

    const starNut = new THREE.Group();
    const snDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 8), this._makeMat(0x475569, 0.3, 0.85));
    const snBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.014, 8), this._makeMat(0xfacc15, 0.25, 0.8));
    starNut.add(snDisc, snBolt);
    starNut.position.set(0, steererTopY - 0.01, 0);
    starNut.visible = false;
    grp.add(starNut);

    return {
      group: grp,
      crownRace,
      starNut,
      stBaseY,
      steererTopY
    };
  },

  // Standalone Upright 3D Rear Shock for Manual Install Workbench (prep_3d phase in 2.5D mode!)
  buildStandaloneShock3D(shockSpec) {
    this._initShared();
    const s = shockSpec || (typeof SHOCK_CATALOG !== 'undefined' ? SHOCK_CATALOG.fox_dhx2 : { style: 'coil', springColor: '#ea580c' });
    const grp = new THREE.Group();
    const isCoil = s.style === 'coil';

    const darkMat = this._makeMat(0x161b24, 0.28, 0.68);
    const bodyMat = this._makeMat(0x141820, 0.22, 0.78);
    const silverMat = this._makeMat(0xdbe4ee, 0.16, 0.94);
    const shaftMat = s.style === 'air_kashima'
      ? this._makeMat(0xc99422, 0.14, 0.92)
      : isCoil ? silverMat : this._makeMat(0x202630, 0.16, 0.86);
    const dialMat = this._makeMat(isCoil ? this._srgbColor(s.springColor || '#f97316') : 0x2563eb, 0.22, 0.72);
    const goldBushMat = this._makeMat(this._srgbColor('#f59e0b'), 0.22, 0.88);

    const topY = 0.22, botY = -0.24, midY = -0.02;

    // CNC shock head bridge + piggyback reservoir + anodized dials
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.056, 0.044), darkMat);
    bridge.position.set(0.036, topY - 0.022, 0); bridge.castShadow = true; grp.add(bridge);
    const pbRes = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.025, 0.155, 18), bodyMat);
    pbRes.position.set(0.082, topY - 0.105, 0); pbRes.castShadow = true; grp.add(pbRes);
    const pbDial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.020, 14), dialMat);
    pbDial.position.set(0.082, topY - 0.018, 0); grp.add(pbDial);

    if (isCoil) {
      const collarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.022, 20), this._makeMat(0x334155, 0.28, 0.82));
      collarTop.position.set(0, 0.125, 0); grp.add(collarTop);
      const collarBot = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.022, 20), this._makeMat(0x334155, 0.28, 0.82));
      collarBot.position.set(0, -0.175, 0); grp.add(collarBot);
      const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, topY - midY, 18), bodyMat);
      damper.position.set(0, (topY + midY) * 0.5, 0); grp.add(damper);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, midY - botY, 16), shaftMat);
      shaft.position.set(0, (midY + botY) * 0.5, 0); grp.add(shaft);
      const coil = this._buildCoilSpring(this._makeMat(this._srgbColor(s.springColor || '#ea580c'), 0.22, 0.44), 0.058, 6.5, 0.285);
      coil.position.set(0, -0.025, 0);
      grp.add(coil);
    } else {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.051, topY - midY, 24), bodyMat);
      can.position.set(0, (topY + midY) * 0.5, 0); can.castShadow = true; grp.add(can);
      const labelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.026, 24), silverMat);
      labelBand.position.set(0, 0.085, 0); grp.add(labelBand);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.028, midY - botY, 20), shaftMat);
      shaft.position.set(0, (midY + botY) * 0.5, 0); shaft.castShadow = true; grp.add(shaft);
      const sagRing = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 8, 22), this._makeMat(0xef4444, 0.35, 0.1));
      sagRing.rotation.x = Math.PI * 0.5; sagRing.position.set(0, -0.075, 0); grp.add(sagRing);
    }

    // Hollow Eyelets + Pressable Gold DU Bushings
    const duTop = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.006, 10, 20), goldBushMat);
    const duBot = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.006, 10, 20), goldBushMat);
    duTop.visible = false; duBot.visible = false;
    [topY, botY].forEach((ey, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.011, 12, 24), darkMat);
      ring.position.set(0, ey, 0); grp.add(ring);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 14), this._makeMat(0x030508, 0.9, 0.1));
      hole.rotation.x = Math.PI * 0.5; hole.position.set(0, ey, 0); grp.add(hole);
      if (i === 0) duTop.position.set(0, ey, 0.016);
      else duBot.position.set(0, ey, 0.016);
    });
    grp.add(duTop, duBot);

    return { group: grp, duTop, duBot, topY, botY };
  },

  buildBikeRig(modelKey, forkSpec, shockSpec, sampleBike) {
    this._initShared();
    const customKey = modelKey;
    const baseKey = (typeof getBaseModelKey === 'function') ? getBaseModelKey(modelKey) : modelKey;
    modelKey = baseKey;
    const S = this.S;
    const UV = this.UV_BOUNDS;
    const pal = this._getFramePalette(modelKey);
    const root = new THREE.Group();
    const frameGroup = new THREE.Group();
    const frontPivot = new THREE.Group();
    const barSpinGroup = new THREE.Group();

    const isDual = !!(forkSpec && forkSpec.crown === 'Dual-Crown');
    const mX = sampleBike.front.mountX, mY = sampleBike.front.mountY;
    const dX = sampleBike.front.dirX, dY = sampleBike.front.dirY;
    const htLen = (modelKey === 'monster' || modelKey === 'monster_legacy') ? 16.5 : isDual ? 15.0 : 14.5;
    const htTop = [mX, mY];
    const htBot = [mX + dX * htLen, mY + dY * htLen];
    const htPt = (t) => [htTop[0] + dX * htLen * t, htTop[1] + dY * htLen * t];

    const isV10 = modelKey === 'v10' || modelKey === 'v10_legacy';
    const liveryTex = isV10 ? null : this._makeFrameLiveryTexture(modelKey, UV);
    const frameMat = isV10
      ? this._makeV10CarbonMaterial(UV)
      : this._makeMat(0xffffff, pal.rough, pal.metal, { map: liveryTex });
    const stayMat = isV10 ? frameMat : this._makeMat(this._srgbColor(pal.stay), pal.rough, pal.metal);
    const seatStayMat = isV10 ? frameMat : this._makeMat(this._srgbColor(pal.seatStay), pal.rough, pal.metal);
    const silverMat = this._makeMat(0xdbe4ee, 0.20, 0.90);
    const linkMat = this._makeMat(pal.link, 0.28, 0.72);
    const upperLinkMat = this._makeMat(pal.upperLink || pal.link, 0.20, isV10 ? 0.86 : 0.36);
    const darkMat = this._makeMat(0x141820, 0.36, 0.52);
    const chromeMat = this._makeMat(0xe2e8f0, 0.14, 0.96);
    const seatMat = this._makeMat(0x181c22, 0.72, 0.08);
    const limeAccMat = this._makeMat(0xa3e635, 0.26, 0.42);
    const addHydro = (pts, radii, wR = 0.80, mat = frameMat, zOff = 0) => {
      const m = this._buildHydroTube(pts, radii, wR, mat, UV, 18, 20, zOff);
      frameGroup.add(m); return m;
    };
    const addStraight = (a, b, r0, r1 = r0, wR = 0.72, mat = frameMat, zOff = 0) => {
      const m = this._buildHydroTube([a, b], [r0, r1], wR, mat, UV, 18, 4, zOff);
      frameGroup.add(m); return m;
    };
    const addJoint = (pt, r, wR = 0.72, mat = frameMat, zOff = 0) => {
      const g = new THREE.SphereGeometry(1, 14, 10);
      g.scale(r, r, r * wR);
      const uvAttr = g.attributes.uv;
      const u = (pt[0] - UV.minX) / (UV.maxX - UV.minX);
      const v = 1 - (pt[1] - UV.minY) / (UV.maxY - UV.minY);
      for (let i = 0; i < uvAttr.count; i++) uvAttr.setXY(i, u, v);
      const m = new THREE.Mesh(g, mat);
      m.position.set(pt[0] * S, -pt[1] * S, zOff);
      m.castShadow = true; m.receiveShadow = true;
      frameGroup.add(m); return m;
    };
    const addHeadCups = (rTop, rBot) => {
      const c1 = this._makeTube(darkMat); this._placeLocalTube(c1, htTop[0] - dX * 2.0, htTop[1] - dY * 2.0, 0, htTop[0] + dX * 1.4, htTop[1] + dY * 1.4, 0, rTop * 1.05);
      const c2 = this._makeTube(darkMat); this._placeLocalTube(c2, htBot[0] - dX * 1.4, htBot[1] - dY * 1.4, 0, htBot[0] + dX * 2.0, htBot[1] + dY * 2.0, 0, rBot * 1.06);
      frameGroup.add(c1, c2);
    };

    // -------------------------------------------------------------------
    // 1. PHOTO-ACCURATE SMOOTH HYDROFORMED 3D MAIN FRAMES (COAXIAL HEADTUBE!)
    // -------------------------------------------------------------------
    let bb = [-12, 23], postTop = [-30, -45], seatTop = [-24, -18];
    let dtStart = [6, 19], dtEnd = htPt(0.92), dtHalfZ = 0.036;
    let idlerMesh = null;

    if (modelKey === 'v10' || modelKey === 'v10_legacy') {
      // PHOTO-ACCURATE 2024 SANTA CRUZ V10 8: sculpted beveled monocoque carbon front triangle w/ 2 cutout windows!
      bb = [-12, 23]; postTop = [-29.8, -45.0]; seatTop = [-25.0, -33.2]; dtStart = [13.5, 4.0]; dtEnd = htPt(0.95); dtHalfZ = 0.042;
      frameGroup.add(this._buildV10MonocoqueFrame(frameMat, UV, htTop, htBot, dX, dY));
      // Coaxial headtube sleeve & black anodized headset cups
      const htSleeve = this._makeTube(frameMat);
      this._placeLocalTube(htSleeve, htTop[0], htTop[1], 0, htBot[0], htBot[1], 0, 0.046);
      frameGroup.add(htSleeve);
      addHeadCups(0.048, 0.052);
      // Molded 3D matte-black rubber oval cable ports on upper headtube/downtube gusset
      const portMat = this._makeMat(0x111419, 0.88, 0.06);
      [-1, 1].forEach((side) => {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.012), portMat);
        port.position.set(28.5 * S, 45.0 * S, side * 0.042);
        port.rotation.z = 0.96;
        frameGroup.add(port);
      });
      // Molded 3D matte-black rubber downtube shuttle/rock guard hugging lower belly curve
      addHydro([[17.5, -1.5], [9.5, 13.5], [0.5, 24.5], [-10.0, 26.8]], [0.022, 0.024, 0.024, 0.020], 1.55, portMat, 0);
      // Curved 3D rear brake/shift cable housings sweeping from cockpit into oval cable port
      [-0.014, 0.014].forEach((cz, ci) => {
        const cCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3((htTop[0] + 4.5) * S, -(htTop[1] - 6.0) * S, cz + (ci === 0 ? 0.04 : -0.04)),
          new THREE.Vector3((htTop[0] + 6.5) * S, -(htTop[1] + 2.5) * S, cz + (ci === 0 ? 0.06 : -0.05)),
          new THREE.Vector3(29.8 * S, 45.5 * S, ci === 0 ? 0.044 : -0.044)
        ]);
        const cable = new THREE.Mesh(new THREE.TubeGeometry(cCurve, 14, 0.0042, 6, false), portMat);
        frameGroup.add(cable);
      });
      // e*thirteen LG1 upper chain slider + lower bashguard/roller on drive side (+Z)
      const guideGrp = new THREE.Group();
      guideGrp.position.set(bb[0] * S, -bb[1] * S, 0.058);
      const upSlider = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.028, 0.026), portMat);
      upSlider.position.set(-0.018, 0.112, 0); upSlider.rotation.z = 0.22; guideGrp.add(upSlider);
      const loBash = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.028), portMat);
      loBash.position.set(-0.038, -0.104, 0); loBash.rotation.z = -0.35; guideGrp.add(loBash);
      const gRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 10), silverMat);
      gRoller.rotation.x = Math.PI * 0.5; gRoller.position.set(-0.056, -0.095, 0.006); guideGrp.add(gRoller);
      frameGroup.add(guideGrp);
    } else if (modelKey === 'commencal' || modelKey === 'commencal_legacy') {
      bb = [-12, 24]; postTop = [-33.5, -45]; seatTop = [-28, -31]; dtStart = [9, 15]; dtEnd = htPt(0.92); dtHalfZ = 0.042;
      addHydro([htTop, htBot], [0.054, 0.060], 0.72);
      addHeadCups(0.054, 0.060);
      addHydro([htPt(0.92), [22, -12], [10, 15], [1, 24], [-12, 24]], [0.052, 0.056, 0.058, 0.058, 0.052], 0.74);
      addHydro([htPt(0.18), [8, -38], [-10, -27], [-20, -23], [-28, -31]], [0.042, 0.036, 0.034, 0.036, 0.040], 0.70);
      addHydro([[-12, 24], [-16, 16], [-18.5, 4], [-20, -10], [-28, -31]], [0.048, 0.044, 0.040, 0.038, 0.040], 0.70);
      addHydro([[-18.5, -16], [-14, -22], [-10, -27]], [0.026, 0.024, 0.026], 0.68);
      idlerMesh = this._buildToothedRing(0.054, 16, darkMat, silverMat, 0.014, false);
      idlerMesh.position.set(-24.5 * S, -5.5 * S, 0.058);
      frameGroup.add(idlerMesh);
      const idGuide = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.032, 0.028), darkMat);
      idGuide.position.set(-24.5 * S, -(5.5 - 5.6) * S, 0.058);
      frameGroup.add(idGuide);
    } else if (modelKey === 'capra' || modelKey === 'capra_legacy') {
      bb = [-11, 24]; postTop = [-36, -47]; seatTop = [-29, -29]; dtStart = [10, 16]; dtEnd = htPt(0.92); dtHalfZ = 0.042;
      addHydro([htTop, htBot], [0.056, 0.062], 0.72);
      addHeadCups(0.056, 0.062);
      addHydro([htPt(0.92), [24, -10], [10, 16], [0, 24], [-11, 24]], [0.054, 0.058, 0.058, 0.056, 0.052], 0.74);
      addHydro([htPt(0.18), [13, -38], [-6, -28], [-19, -21], [-29, -29]], [0.044, 0.038, 0.036, 0.038, 0.040], 0.72);
      addHydro([[-11, 24], [-16.5, 17], [-18.5, 2], [-22, -11], [-29, -29]], [0.046, 0.044, 0.040, 0.038, 0.040], 0.72);
      addHydro([[22, -11.5], [16.5, -15.5]], [0.030, 0.028], 0.65);
      const pod = this._makeTube(darkMat); this._placeLocalTube(pod, 8, -28, 0, 20, -34, 0, 0.032); frameGroup.add(pod);
      [0.25, 0.5, 0.75].forEach((f) => {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.004, 6, 14), this._makeMat(0x475569, 0.5, 0.4));
        band.position.set((8 + 12 * f) * S, -(-28 - 6 * f) * S, 0);
        this._alignRingAlongAxis(band, 12, 6, 0);
        frameGroup.add(band);
      });
    } else if (modelKey === 'monster' || modelKey === 'monster_legacy') {
      bb = [-12, 16]; postTop = [-36, -47]; seatTop = [-29, -32]; dtStart = [8, 11]; dtEnd = htPt(0.92); dtHalfZ = 0.044;
      addHydro([htTop, htBot], [0.060, 0.066], 0.72);
      addHeadCups(0.060, 0.066);
      addHydro([htPt(0.92), [22, -18], [9, 9], [-1, 16], [-12, 16]], [0.058, 0.062, 0.062, 0.060, 0.056], 0.72);
      addHydro([htPt(0.18), [8, -46], [-10, -32], [-20, -25], [-29, -32]], [0.048, 0.042, 0.040, 0.042, 0.044], 0.72);
      addHydro([[-12, 16], [-17, 10], [-19, -6], [-23, -19], [-29, -32]], [0.052, 0.048, 0.046, 0.042, 0.044], 0.72);
      addHydro([[22, -9.5], [16.5, -14.0]], [0.032, 0.028], 0.68);
      const lStrip = this._makeTube(limeAccMat, false); this._placeLocalTube(lStrip, -19, -25, 0.034, htPt(0.18)[0], htPt(0.18)[1], 0.034, 0.008); frameGroup.add(lStrip);
    } else if (modelKey === 'metasx' || modelKey === 'metasx_legacy') {
      bb = [-10, 26]; postTop = [-31.8, -50]; seatTop = [-24, -22]; dtStart = [5, 20]; dtEnd = htPt(0.92); dtHalfZ = 0.040;
      addHydro([htTop, htBot], [0.054, 0.060], 0.72);
      addHeadCups(0.054, 0.060);
      addHydro([htPt(0.92), [22, -6], [6, 19], [-2, 26], [-10, 26]], [0.050, 0.052, 0.054, 0.052, 0.048], 0.74);
      addHydro([htPt(0.18), [10, -35], [-12, -26], [-24, -22]], [0.040, 0.036, 0.036, 0.040], 0.72);
      addHydro([[-10, 26], [-14, 15], [-17.5, -2], [-21, -13], [-24, -22]], [0.046, 0.042, 0.040, 0.038, 0.040], 0.72);
      addHydro([[9, -34], [15, -25.5], [21, -39]], [0.028, 0.030, 0.028], 0.65);
    } else if (modelKey === 'tyee' || modelKey === 'tyee_legacy') {
      // PROPAIN TYEE 6 AL: WIDE-OPEN front triangle & clean vertical PRO10 shock bay (NO random vertical bars!)
      bb = [-9, 26]; postTop = [-31.0, -52]; seatTop = [-23.5, -25]; dtStart = [5, 20]; dtEnd = htPt(0.92); dtHalfZ = 0.041;
      addHydro([htTop, htBot], [0.052, 0.058], 0.72);
      addHeadCups(0.052, 0.058);
      addHydro([htPt(0.92), [22, -7], [7, 19], [0, 26], [-9, 26]], [0.048, 0.052, 0.054, 0.052, 0.048], 0.74);
      addHydro([htPt(0.18), [12, -34], [-10, -23], [-23.5, -25]], [0.038, 0.034, 0.034, 0.036], 0.72);
      // Seat tube descends cleanly behind the vertical floating shock
      addHydro([[-23.5, -25], [-19.5, -13], [-17.5, -1], [-13.5, 14], [-9, 26]], [0.036, 0.038, 0.040, 0.044, 0.046], 0.70);
      // Compact upper PRO10 pivot gusset & lower pivot cradle (NO vertical front-triangle bars!)
      addHydro([[-18, -17], [-6, -20.5]], [0.028, 0.026], 0.68);
      addHydro([[-9, 26], [-1.5, 27.5], [3, 21.5]], [0.042, 0.044, 0.042], 0.70);
    } else if (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') {
      bb = [-10, 22]; postTop = [-24, -27]; seatTop = [-20, -14]; dtStart = [-4, 18]; dtEnd = htPt(0.92); dtHalfZ = 0.039;
      addHydro([htTop, htBot], [0.050, 0.054], 0.76);
      addHeadCups(0.050, 0.054);
      addHydro([htPt(0.92), [16, -4], [-4, 18], [-10, 22]], [0.048, 0.048, 0.048, 0.044], 0.76);
      addHydro([htPt(0.18), [6, -29], [-20, -14]], [0.036, 0.034, 0.034], 0.76);
      addHydro([[-10, 22], [-15, 4], [-20, -14]], [0.038, 0.036, 0.034], 0.76);
      addHydro([htPt(0.86), [27, -18], [21, -11]], [0.028, 0.024, 0.022], 0.68);
    } else if (modelKey === 'cityone' || modelKey === 'cityone_legacy') {
      bb = [-11, 22]; postTop = [-30, -40]; seatTop = [-24, -19]; dtStart = [-4, 18]; dtEnd = htPt(0.92); dtHalfZ = 0.048;
      addHydro([htTop, htBot], [0.050, 0.056], 0.78);
      addHeadCups(0.050, 0.056);
      // Chunky integrated battery downtube
      addHydro([htPt(0.90), [14, -5], [-4, 18], [-11, 22]], [0.068, 0.068, 0.066, 0.054], 0.76);
      // Straight sloping top tube & seat tube
      addHydro([htPt(0.18), [4, -30], [-24, -19]], [0.036, 0.035, 0.035], 0.76);
      addHydro([[-11, 22], [-17, 2], [-24, -19]], [0.038, 0.036, 0.036], 0.76);
    } else if (modelKey === 'coop' || modelKey === 'coop_legacy') {
      bb = [-10, 23]; postTop = [-31, -44]; seatTop = [-24, -19]; dtStart = [-3, 20]; dtEnd = htPt(0.92); dtHalfZ = 0.038;
      addHydro([htTop, htBot], [0.048, 0.054], 0.76);
      addHeadCups(0.048, 0.054);
      addHydro([htPt(0.92), [15, -6], [-4, 19], [-10, 23]], [0.045, 0.046, 0.046, 0.042], 0.76);
      addHydro([htPt(0.18), [12, -33], [-4, -22], [-24, -19]], [0.036, 0.034, 0.034, 0.034], 0.76);
      addHydro([[-10, 23], [-17, 2], [-24, -19]], [0.038, 0.038, 0.036], 0.76);
    } else {
      bb = [-9, 30]; postTop = [-31.8, -48.5]; seatTop = [-24, -18]; dtStart = [2, 24]; dtEnd = htPt(0.92); dtHalfZ = 0.040;
      addHydro([htTop, htBot], [0.052, 0.058], 0.74);
      addHeadCups(0.052, 0.058);
      addHydro([htPt(0.92), [20, -4], [3, 23], [-9, 30]], [0.046, 0.048, 0.048, 0.044], 0.74);
      addHydro([htPt(0.18), [14, -34], [-6, -26], [-24, -18]], [0.038, 0.034, 0.034, 0.036], 0.74);
      addHydro([[-9, 30], [-16, 6], [-24, -18]], [0.042, 0.040, 0.038], 0.74);
      addHydro([[6, -32.5], [13.5, -24.0], [19, -37.5]], [0.028, 0.030, 0.028], 0.68);
    }

    // LARGE, CRISP, PROPERLY-ORIENTED DOWNTUBE BRAND DECALS (BOTH SIDES!)
    if (pal.brand) {
      const dtDx = (dtEnd[0] - dtStart[0]) * S, dtDy = -(dtEnd[1] - dtStart[1]) * S;
      const dtLen = Math.hypot(dtDx, dtDy), dtAng = Math.atan2(dtDy, dtDx);
      const decalTex = this._makeBrandTexture(pal.brand, null, pal.brandFg, pal.italic, pal.spaced);
      const decalMat = isV10
        ? new THREE.MeshStandardMaterial({
            map: decalTex, transparent: true, side: THREE.FrontSide,
            metalness: 0.30, roughness: 0.22,
            depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
          })
        : new THREE.MeshBasicMaterial({
            map: decalTex, transparent: true, side: THREE.FrontSide,
            depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
          });
      const zDec = isV10 ? 0.0462 : (dtHalfZ + 0.0055);
      const midX = ((dtStart[0] + dtEnd[0]) * 0.5) * S - (isV10 ? 0.022 : 0);
      const midY = -((dtStart[1] + dtEnd[1]) * 0.5) * S + (isV10 ? 0.010 : 0);
      const decH = isV10 ? 0.064 : (modelKey === 'monster' || modelKey === 'monster_legacy' || modelKey === 'tyee' || modelKey === 'tyee_legacy' || modelKey === 'coop33' || modelKey === 'coop33_legacy' ? 0.094 : 0.084);
      const decLen = isV10 ? (dtLen * 0.78) : (dtLen * 0.80);
      [-1, 1].forEach((side) => {
        const dec = new THREE.Mesh(new THREE.PlaneGeometry(decLen, decH), decalMat);
        dec.position.set(midX, midY, side * zDec);
        // Near (+Z): (0,0,dtAng); Far (-Z): Ry(pi)*Rz(-dtAng) reads parallel & right-side-up!
        if (side > 0) dec.rotation.set(0, 0, dtAng);
        else dec.rotation.set(0, Math.PI, -dtAng);
        frameGroup.add(dec);
      });
    }

    // Seatpost (single-stage matte-black Burgtec DH post on V10, two-stage dropper on others) + sculpted saddle
    let dropperDyn = null;
    if (isV10) {
      const post = this._makeTube(this._makeMat(0x14171d, 0.52, 0.28));
      this._placeLocalTube(post, seatTop[0], seatTop[1], 0, postTop[0], postTop[1], 0, 0.022);
      frameGroup.add(post);
      const pDx = (postTop[0] - seatTop[0]) * S, pDy = -(postTop[1] - seatTop[1]) * S;
      const pLen = Math.hypot(pDx, pDy), pAng = Math.atan2(pDy, pDx);
      const bTex = this._makeV10SeatpostTex();
      const bMat = new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      [-1, 1].forEach((side) => {
        const bDec = new THREE.Mesh(new THREE.PlaneGeometry(0.032, pLen * 0.85), bMat);
        bDec.position.set((seatTop[0] + postTop[0]) * 0.5 * S, -(seatTop[1] + postTop[1]) * 0.5 * S, side * 0.024);
        if (side > 0) bDec.rotation.set(0, 0, pAng - Math.PI * 0.5);
        else bDec.rotation.set(0, Math.PI, -(pAng - Math.PI * 0.5));
        frameGroup.add(bDec);
      });
      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 14), darkMat);
      clamp.position.set(seatTop[0] * S, -seatTop[1] * S, 0);
      clamp.rotation.z = pAng - Math.PI * 0.5;
      frameGroup.add(clamp);
      const saddle = this._buildSculptedSaddle(seatMat, silverMat);
      saddle.position.set(postTop[0] * S + 0.015, -postTop[1] * S + 0.018, 0);
      saddle.rotation.z = 0.08;
      frameGroup.add(saddle);
    } else {
      const midX = (seatTop[0] + postTop[0]) * 0.5, midY = (seatTop[1] + postTop[1]) * 0.5;
      const postLow = this._makeTube(darkMat); this._placeLocalTube(postLow, seatTop[0], seatTop[1], 0, midX, midY, 0, 0.023); frameGroup.add(postLow);
      const postUp = this._makeTube(this._makeMat(0x202630, 0.22, 0.78)); this._placeLocalTube(postUp, midX, midY, 0, postTop[0], postTop[1], 0, 0.017); frameGroup.add(postUp);
      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 14), silverMat);
      clamp.position.set(seatTop[0] * S, -seatTop[1] * S, 0); frameGroup.add(clamp);
      const saddle = this._buildSculptedSaddle(seatMat, silverMat);
      saddle.position.set(postTop[0] * S, -postTop[1] * S + 0.018, 0); frameGroup.add(saddle);
      if (typeof hasDropperPost === 'function' && hasDropperPost(modelKey)) {
        dropperDyn = { postUp, saddle, midX, midY, postTopX: postTop[0], postTopY: postTop[1] };
      }
    }

    // BB shell + DRIVE-SIDE (+Z!) toothed CNC chainring(s) + forged cranks + CNC pedals w/ silver pins
    const bbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.128, 16), darkMat);
    bbMesh.rotation.x = Math.PI * 0.5; bbMesh.position.set(bb[0] * S, -bb[1] * S, 0); frameGroup.add(bbMesh);

    const crankGroup = new THREE.Group();
    crankGroup.position.set(bb[0] * S, -bb[1] * S, 0);
    const ringCount = (modelKey === 'coop' || modelKey === 'coop_legacy') ? 3 : 1;
    for (let rI = 0; rI < ringCount; rI++) {
      const rr = (modelKey === 'coop' || modelKey === 'coop_legacy') ? (0.102 - rI * 0.019) : 0.098;
      const ring = this._buildToothedRing(rr, 24 - rI * 4, darkMat, silverMat, 0.008, rI === 0);
      ring.position.z = ringCount === 3 ? (0.072 - rI * 0.008) : 0.056;
      crankGroup.add(ring);
    }
    [0.080, -0.080].forEach((cz, idx) => {
      const sign = idx === 0 ? 1 : -1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.036, 0.019), darkMat);
      arm.position.set(sign * 0.092, 0, cz); arm.castShadow = true; crankGroup.add(arm);
      if (isV10 && idx === 0) {
        const x0Tex = this._makeV10CrankTex();
        const x0Mat = new THREE.MeshBasicMaterial({ map: x0Tex, transparent: false, polygonOffset: true, polygonOffsetFactor: -1 });
        const x0Face = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.030), x0Mat);
        x0Face.position.set(sign * 0.092, 0, cz + 0.0105);
        crankGroup.add(x0Face);
      }
      const spBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.024, 6), silverMat);
      spBolt.rotation.x = Math.PI * 0.5; spBolt.position.set(0, 0, cz); crankGroup.add(spBolt);
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.018, 0.098), this._makeMat((modelKey === 'monster' || modelKey === 'monster_legacy') ? 0xa3e635 : 0x334155, 0.42, 0.52));
      pedal.position.set(sign * 0.185, 0, cz + sign * 0.050); crankGroup.add(pedal);
      [-0.038, 0, 0.038].forEach((px) => {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.024, 5), silverMat);
        pin.position.set(sign * 0.185 + px, 0.003, cz + sign * 0.088); crankGroup.add(pin);
      });
    });
    frameGroup.add(crankGroup);

    // Muscular hydroformed OVAL-SECTION rear triangles + thick CNC rockers + DRIVE-SIDE (+Z) drivetrain!
    const dyn = {
      csL: this._makeOvalTube(stayMat), csR: this._makeOvalTube(stayMat),
      csGuard: isV10 ? this._buildV10ChainstayProtector() : this._makeOvalTube(this._makeMat(0x090b0f, 0.92, 0.05), false),
      ssL: this._makeOvalTube(seatStayMat), ssR: this._makeOvalTube(seatStayMat),
      yokeL: this._makeOvalTube(seatStayMat), yokeR: this._makeOvalTube(seatStayMat),
      link1L: isV10 ? this._buildV10DogboneLink(upperLinkMat) : this._makeOvalTube(upperLinkMat),
      link1R: isV10 ? this._buildV10DogboneLink(upperLinkMat) : this._makeOvalTube(upperLinkMat),
      link2L: this._makeOvalTube(linkMat), link2R: this._makeOvalTube(linkMat),
      rockerL: this._makeDynamicTriMesh((modelKey === 'tyee' || modelKey === 'tyee_legacy') ? upperLinkMat : linkMat),
      rockerR: this._makeDynamicTriMesh((modelKey === 'tyee' || modelKey === 'tyee_legacy') ? upperLinkMat : linkMat),
      dropoutL: new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 12), seatStayMat),
      dropoutR: new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 12), seatStayMat),
      chainTop: this._makeTube(silverMat, false), chainBot: this._makeTube(silverMat, false),
      derBody: this._makeTube(darkMat, false), derCage: this._makeTube(darkMat, false),
      jockeyTop: this._buildToothedRing(0.023, 11, darkMat, silverMat, 0.008, false),
      jockeyBot: this._buildToothedRing(0.025, 12, darkMat, silverMat, 0.008, false),
      rearCal: new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.046, 0.038), darkMat)
    };
    if (isV10) {
      dyn.vppBadge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.092, 0.034),
        new THREE.MeshBasicMaterial({ map: this._makeV10VppTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      dyn.ssFlap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.096), this._makeMat(0x111419, 0.88, 0.06));
    }
    dyn.dropoutL.rotation.x = Math.PI * 0.5; dyn.dropoutR.rotation.x = Math.PI * 0.5;
    Object.values(dyn).forEach((m) => { m.visible = false; m.frustumCulled = false; frameGroup.add(m); });

    const pivotBolts = [];
    for (let i = 0; i < 7; i++) {
      const pb = this._buildHexPivotBolt(darkMat, silverMat, 0.019, 0.128);
      frameGroup.add(pb); pivotBolts.push(pb);
    }

    // Rear shock rig (ALL 7 SHOCK_CATALOG shocks, inverted Kashima Float X2 on V5.2!)
    let shockGroup = null, shockDyn = null;
    if (shockSpec) {
      shockGroup = new THREE.Group();
      const isCoil = shockSpec.style === 'coil';
      const shBodyMat = this._makeMat(0x141820, 0.22, 0.78);
      const shShaftMat = shockSpec.style === 'air_kashima'
        ? this._makeMat(0xc99422, 0.15, 0.92) : this._makeMat(0xe2e8f0, 0.14, 0.96);
      const shCan = this._makeTube(shBodyMat);
      const shShaft = this._makeTube(shShaftMat);
      const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0046, 8, 18), this._makeMat(0xef4444, 0.35, 0.1));
      const pbRes = this._makeTube(shBodyMat);
      const dialMat = this._makeMat(isCoil ? new THREE.Color(shockSpec.springColor || '#f97316') : 0x2563eb, 0.22, 0.68);
      const pbDial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.020, 12), dialMat);
      shockGroup.add(shCan, shShaft, oRing, pbRes, pbDial);
      let coilMesh = null, dhxDecal = null, coilCollar = null;
      if (isCoil) {
        const isBlackCoil = ((modelKey === 'v10' || modelKey === 'v10_legacy') && shockSpec.id === 'fox_dhx2');
        const coilCol = isBlackCoil ? 0x181c24 : new THREE.Color(shockSpec.springColor || '#ea580c');
        coilMesh = this._buildCoilSpring(this._makeMat(coilCol, 0.22, isBlackCoil ? 0.55 : 0.42), 0.033, (modelKey === 'monster' || modelKey === 'monster_legacy') ? 8.0 : 6.5, 0.24);
        shockGroup.add(coilMesh);
        if (isBlackCoil) {
          coilCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.016, 14), this._makeMat(0x14171d, 0.34, 0.72));
          shockGroup.add(coilCollar);
          dhxDecal = new THREE.Mesh(
            new THREE.PlaneGeometry(0.074, 0.032),
            new THREE.MeshBasicMaterial({ map: this._makeV10Dhx2PiggyTex(), transparent: false, polygonOffset: true, polygonOffsetFactor: -2 })
          );
          shockGroup.add(dhxDecal);
        }
      }
      shockDyn = { shCan, shShaft, oRing, pbRes, pbDial, coilMesh, coilCollar, dhxDecal, isCoil, isKashima: shockSpec.style === 'air_kashima' };
      frameGroup.add(shockGroup);
    }

    const rearWheel = this._buildWheel3D(sampleBike.rear.radius, modelKey, false);
    const frontWheel = this._buildWheel3D(sampleBike.front.radius, modelKey, true);
    frameGroup.add(rearWheel);

    // -------------------------------------------------------------------
    // 2. ULTRA-DETAILED 3D FORK (ALL 32 FORK_CATALOG MODELS!)
    // -------------------------------------------------------------------
    const crownMat = this._makeMat(0x1a212e, 0.24, 0.74);
    const forkDyn = this._createDetailedForkParts(forkSpec, sampleBike.front.radius * S, modelKey, frontPivot, htLen * S);
    const lowMat = this._makeMat(new THREE.Color((forkSpec && forkSpec.lowerColor) || '#141820'), 0.22, 0.50);
    const legZ = forkDyn.legZ;
    const lowRad = forkDyn.lowRad;
    frontPivot.add(frontWheel);

    // SOLIDLY CONNECTED 3D COCKPIT (in local steerer frame: origin=htTop, +Y=up steerer, +X=fwd!)
    const steererTube = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.084, 14), darkMat);
    steererTube.position.set(0, 0.026, 0); barSpinGroup.add(steererTube);
    const spacerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.018, 14), this._makeMat(0x272e3a, 0.35, 0.65));
    spacerRing.position.set(0, 0.022, 0); barSpinGroup.add(spacerRing);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14), this._makeMat(0x1f2937, 0.28, 0.72));
    topCap.position.set(0, 0.070, 0); barSpinGroup.add(topCap);
    const topBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 6), silverMat);
    topBolt.position.set(0, 0.075, 0); barSpinGroup.add(topBolt);

    const stemClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.036, 14), crownMat);
    stemClamp.position.set(0, 0.052, 0); barSpinGroup.add(stemClamp);
    const stemArm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.044), crownMat);
    stemArm.position.set(0.025, 0.058, 0); stemArm.rotation.z = 0.22; barSpinGroup.add(stemArm);
    if (isDual) {
      [-0.022, 0.022].forEach((lz) => {
        const dmLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.046, 8), crownMat);
        dmLeg.position.set(0.034, 0.034, lz); barSpinGroup.add(dmLeg);
      });
    }
    const barClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.054, 14), crownMat);
    barClamp.rotation.x = Math.PI * 0.5; barClamp.position.set(0.050, 0.066, 0); barSpinGroup.add(barClamp);
    [-0.018, 0.018].forEach((bz) => [-0.011, 0.011].forEach((by) => {
      const fb = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.010, 6), silverMat);
      fb.rotation.z = Math.PI * 0.5; fb.position.set(0.070, 0.066 + by, bz); barSpinGroup.add(fb);
    }));

    const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.78, 12), darkMat);
    barTube.rotation.x = Math.PI * 0.5; barTube.position.set(0.050, 0.066, 0); barTube.castShadow = true; barSpinGroup.add(barTube);
    [-0.35, 0.35].forEach((gz) => {
      const sign = gz > 0 ? 1 : -1;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.14, 12), this._makeMat(0x0d1015, 0.9, 0.04));
      grip.rotation.x = Math.PI * 0.5; grip.position.set(0.050, 0.066, gz); barSpinGroup.add(grip);
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), silverMat);
      lock.rotation.x = Math.PI * 0.5; lock.position.set(0.050, 0.066, gz - sign * 0.068); barSpinGroup.add(lock);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.010, 0.012), silverMat);
      lever.position.set(0.085, 0.054, gz - sign * 0.12); lever.rotation.y = sign * 0.25; barSpinGroup.add(lever);
    });
    frontPivot.add(barSpinGroup);

    // -------------------------------------------------------------------
    // 3. SMOOTH ROUNDED ATHLETIC 3D RIDER
    // -------------------------------------------------------------------
    const accent = new THREE.Color(typeof getRiderAccentColor === 'function' ? getRiderAccentColor() : '#ef4444');
    const riderGroup = new THREE.Group();
    const jMat = this._makeMat(0x273446, 0.58, 0.12);
    const accMat = this._makeMat(accent, 0.40, 0.25);
    const pantMat = this._makeMat(0x161c26, 0.72, 0.08);
    const skinMat = this._makeMat(0xd4a17e, 0.60, 0.06);
    const gloveMat = this._makeMat(0x111419, 0.70, 0.10);
    const shoeMat = this._makeMat(0x1e293b, 0.68, 0.10);
    const helmetMat = this._makeMat(0x11161f, 0.20, 0.40);
    const goggleMat = this._makeMat(0xf59e0b, 0.10, 0.94);

    const buildSmoothShoe = () => {
      const s = new THREE.Shape();
      s.moveTo(-0.085, -0.028); s.lineTo(0.095, -0.028);
      s.quadraticCurveTo(0.118, -0.022, 0.112, 0.008);
      s.quadraticCurveTo(0.085, 0.036, 0.015, 0.042);
      s.lineTo(-0.075, 0.032); s.quadraticCurveTo(-0.095, 0.010, -0.085, -0.028);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.076, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2 });
      geo.translate(0, 0, -0.038);
      return new THREE.Mesh(geo, shoeMat);
    };

    const rider = {
      torso: this._makeTaperTube(0.145, 0.104, jMat),
      stripe: this._makeTaperTube(0.130, 0.120, accMat, false),
      pack: new THREE.Mesh(this._unitSphere, darkMat),
      neck: this._makeTaperTube(0.048, 0.056, skinMat, false),
      hipJ: new THREE.Mesh(this._unitSphere, pantMat),
      shL: new THREE.Mesh(this._unitSphere, jMat), shR: new THREE.Mesh(this._unitSphere, jMat),
      thighL: this._makeTaperTube(0.060, 0.088, pantMat), thighR: this._makeTaperTube(0.060, 0.088, pantMat),
      shinL: this._makeTaperTube(0.043, 0.064, pantMat), shinR: this._makeTaperTube(0.043, 0.064, pantMat),
      kneeL: new THREE.Mesh(this._unitSphere, darkMat), kneeR: new THREE.Mesh(this._unitSphere, darkMat),
      shoeL: buildSmoothShoe(), shoeR: buildSmoothShoe(),
      uaL: this._makeTaperTube(0.045, 0.058, jMat), uaR: this._makeTaperTube(0.045, 0.058, jMat),
      faL: this._makeTaperTube(0.036, 0.046, skinMat), faR: this._makeTaperTube(0.036, 0.046, skinMat),
      elL: new THREE.Mesh(this._unitSphere, skinMat), elR: new THREE.Mesh(this._unitSphere, skinMat),
      gloveL: new THREE.Mesh(this._unitSphere, gloveMat), gloveR: new THREE.Mesh(this._unitSphere, gloveMat),
      head: new THREE.Group()
    };
    rider.pack.scale.set(0.058, 0.145, 0.105);
    rider.hipJ.scale.set(0.11, 0.10, 0.14);
    [rider.shL, rider.shR].forEach((s) => s.scale.set(0.072, 0.072, 0.072));
    [rider.kneeL, rider.kneeR].forEach((s) => s.scale.set(0.064, 0.064, 0.064));
    [rider.elL, rider.elR].forEach((s) => s.scale.set(0.046, 0.046, 0.046));
    [rider.gloveL, rider.gloveR].forEach((s) => s.scale.set(0.048, 0.048, 0.048));
    Object.values(rider).forEach((m) => { m.frustumCulled = false; m.castShadow = true; riderGroup.add(m); });

    // Smooth sculpted full-face DH helmet shell + beveled moto chinbar + curved visor + goggles
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.134, 22, 16), helmetMat);
    shell.scale.set(1.18, 1.02, 0.94); shell.castShadow = true; rider.head.add(shell);
    const hStripe = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.018, 8, 22, Math.PI * 0.72), accMat);
    hStripe.rotation.set(0, 0, Math.PI * 0.14); rider.head.add(hStripe);
    const chinS = new THREE.Shape();
    chinS.moveTo(0.02, -0.02); chinS.lineTo(0.165, -0.028);
    chinS.quadraticCurveTo(0.185, -0.058, 0.135, -0.088);
    chinS.lineTo(0.01, -0.082); chinS.closePath();
    const chinGeo = new THREE.ExtrudeGeometry(chinS, { depth: 0.138, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.010, bevelSegments: 3 });
    chinGeo.translate(0, 0, -0.069);
    rider.head.add(new THREE.Mesh(chinGeo, helmetMat));
    const visS = new THREE.Shape();
    visS.moveTo(0.02, 0.085); visS.quadraticCurveTo(0.12, 0.082, 0.20, 0.052);
    visS.lineTo(0.19, 0.040); visS.quadraticCurveTo(0.10, 0.064, 0.02, 0.066); visS.closePath();
    const visGeo = new THREE.ExtrudeGeometry(visS, { depth: 0.156, bevelEnabled: true, bevelThickness: 0.010, bevelSize: 0.006, bevelSegments: 2 });
    visGeo.translate(0, 0, -0.078);
    rider.head.add(new THREE.Mesh(visGeo, accMat));
    const goggle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), goggleMat);
    goggle.scale.set(0.75, 0.56, 1.80);
    goggle.position.set(0.118, 0.014, 0); rider.head.add(goggle);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.130, 0.016, 8, 20), darkMat);
    strap.rotation.x = Math.PI * 0.5; strap.position.y = 0.014; rider.head.add(strap);

    const detachedGroup = new THREE.Group(); detachedGroup.visible = false;
    const detWheel = this._buildWheel3D(sampleBike.front.radius, modelKey, true);
    const detLowL = this._makeTube(lowMat), detLowR = this._makeTube(lowMat);
    this._placeTube(detLowL, 0, 0, legZ, 0, 0.36, legZ, lowRad);
    this._placeTube(detLowR, 0, 0, -legZ, 0, 0.36, -legZ, lowRad);
    detachedGroup.add(detWheel, detLowL, detLowR);

    root.add(frameGroup, frontPivot);

    const appearKey = (typeof getBikeAppearanceKey === 'function') ? getBikeAppearanceKey(customKey) : 'stock';
    const rig = {
      key: `${customKey}|${forkSpec ? forkSpec.id : ''}|${shockSpec ? shockSpec.id : ''}|${appearKey}`,
      customKey,
      modelKey, forkSpec, shockSpec,
      frameMat, stayMat, seatStayMat, linkMat, upperLinkMat,
      _appliedAppearKey: null,
      root, frameGroup, frontPivot, barSpinGroup,
      rearWheel, frontWheel, crankGroup, idlerMesh,
      dyn, pivotBolts, shockGroup, shockDyn, forkDyn,
      anchors: { bb, seatTop, postTop }, riderGroup, rider, detachedGroup,
      dropperDyn,
      glbV10: null,
      glbCommencal: null,
      glbCoop33: null,
      glbTyee: null,
      glbCapra: null,
      glbMetaSx: null,
      glbCoop: null,
      glbTrickshot: null,
      glbCityOne: null,
      glbMonster: null,
      glbHabit3: null,
      glbNomad: null,
      glbGrimDonut: null,
      glbSender: null,
      glbTorque: null,
      glbTues: null,
      glbStatus2: null,
      glbDemo11: null
    };
    if (modelKey === 'v10') {
      if (this._v10GlbScene) this._attachV10GlbRig(rig);
      else this._ensureV10Glb();
    } else if (modelKey === 'commencal') {
      if (this._commencalGlbScene) this._attachCommencalGlbRig(rig);
      else this._ensureCommencalGlb();
    } else if (modelKey === 'coop33') {
      if (this._coop33GlbScene) this._attachCoop33GlbRig(rig);
      else this._ensureCoop33Glb();
    } else if (modelKey === 'tyee') {
      if (this._tyeeGlbScene) this._attachTyeeGlbRig(rig);
      else this._ensureTyeeGlb();
    } else if (modelKey === 'capra') {
      if (this._capraGlbScene) this._attachCapraGlbRig(rig);
      else this._ensureCapraGlb();
    } else if (modelKey === 'metasx') {
      if (this._metaSxGlbScene) this._attachMetaSxGlbRig(rig);
      else this._ensureMetaSxGlb();
    } else if (modelKey === 'coop') {
      if (this._coopGlbScene) this._attachCoopGlbRig(rig);
      else this._ensureCoopGlb();
    } else if (modelKey === 'trickshot') {
      if (this._trickshotGlbScene) this._attachTrickshotGlbRig(rig);
      else this._ensureTrickshotGlb();
    } else if (modelKey === 'cityone') {
      if (this._cityOneGlbScene) this._attachCityOneGlbRig(rig);
      else this._ensureCityOneGlb();
    } else if (modelKey === 'monster') {
      if (this._monsterGlbScene) this._attachMonsterGlbRig(rig);
      else this._ensureMonsterGlb();
    } else if (modelKey === 'habit3') {
      if (this._habit3GlbScene) this._attachHabit3GlbRig(rig);
      else this._ensureHabit3Glb();
    } else if (modelKey === 'nomad') {
      if (this._nomadGlbScene) this._attachNomadGlbRig(rig);
      else this._ensureNomadGlb();
    } else if (modelKey === 'grimdonut') {
      if (this._grimDonutGlbScene) this._attachGrimDonutGlbRig(rig);
      else this._ensureGrimDonutGlb();
    } else if (modelKey === 'sender') {
      if (this._senderGlbScene) this._attachSenderGlbRig(rig);
      else this._ensureSenderGlb();
    } else if (modelKey === 'torque') {
      if (this._torqueGlbScene) this._attachTorqueGlbRig(rig);
      else this._ensureTorqueGlb();
    } else if (modelKey === 'tues') {
      if (this._tuesGlbScene) this._attachTuesGlbRig(rig);
      else this._ensureTuesGlb();
    } else if (modelKey === 'status2') {
      if (this._status2GlbScene) this._attachStatus2GlbRig(rig);
      else this._ensureStatus2Glb();
    } else if (modelKey === 'demo11') {
      if (this._demo11GlbScene) this._attachDemo11GlbRig(rig);
      else this._ensureDemo11Glb();
    }
    return rig;
  },

  _solveLinkage(rig, b, rx, ry) {
    const rearL = worldToLocal(b, rx, ry);
    const m = rig.modelKey, bb = rig.anchors.bb, d = rig.dyn, bolts = rig.pivotBolts;
    ['yokeL', 'yokeR', 'link1L', 'link1R', 'link2L', 'link2R', 'rockerL', 'rockerR', 'csGuard'].forEach((k) => { d[k].visible = false; });
    bolts.forEach((pb) => { pb.visible = false; });
    const putBolt = (idx, lx, ly) => { if (!bolts[idx]) return; bolts[idx].visible = true; bolts[idx].position.set(lx * this.S, -ly * this.S, 0); };
    const putTwinOval = (mL, mR, ax, ay, az, bx, by, bz, rP, rW) => {
      this._placeLocalOvalTube(mL, ax, ay, az, bx, by, bz, rP, rW);
      this._placeLocalOvalTube(mR, ax, ay, -az, bx, by, -bz, rP, rW);
    };

    let shA = null, shB = null;
    const zR = 0.076, zF = 0.044;
    let shRestM = 0.38;
    const pBolts = [], pLinks = [];
    const S_lv = this.S;
    const addB = (lx, ly, w, r, role) => pBolts.push({ x: lx * S_lv, y: -ly * S_lv, w, r, role });
    const addL = (ax, ay, bx, by, role) => pLinks.push({ ax: ax * S_lv, ay: -ay * S_lv, bx: bx * S_lv, by: -by * S_lv, role });

    if (m === 'v10' || m === 'v10_legacy') {
      const upL = { x: -16, y: -12 }, loL = { x: -14, y: 20 };
      const ssP = solveCircleIntersect(upL, 13.5, rearL, 69.0, -1);
      const csP = solveCircleIntersect(loL, 10.8, rearL, 58.0, 1);
      const csAng = Math.atan2(csP.y - loL.y, csP.x - loL.x);
      shA = { x: 2, y: -3 };
      shB = { x: loL.x + Math.cos(csAng + 0.68) * 9.8, y: loL.y + Math.sin(csAng + 0.68) * 9.8 };
      putTwinOval(d.csL, d.csR, rearL.x, rearL.y, zR, csP.x, csP.y, zF, 0.046, 0.019);
      // Ribbed V10 matte-black rubber chainstay protector with 9 upward-pointing silence fins
      const S = this.S;
      const cAx = rearL.x * S, cAy = -rearL.y * S, cBx = csP.x * S, cBy = -csP.y * S;
      const cdx = cBx - cAx, cdy = cBy - cAy, cLen = Math.hypot(cdx, cdy) || 0.44;
      d.csGuard.visible = true;
      d.csGuard.position.set((cAx + cBx) * 0.5, (cAy + cBy) * 0.5 + 0.014, (zR + zF) * 0.5 + 0.008);
      d.csGuard.rotation.set(0, 0, Math.atan2(cdy, cdx));
      d.csGuard.scale.set((cLen * 0.78) / (d.csGuard.userData.nomLen || 0.44), 1, 1);
      putTwinOval(d.ssL, d.ssR, rearL.x, rearL.y, zR, ssP.x, ssP.y, zF, 0.038, 0.016);
      // VPP badge on upper red seatstay + molded rubber mud-flap sitting cleanly on top
      if (d.vppBadge) {
        const sAx = rearL.x * S, sAy = -rearL.y * S, sBx = ssP.x * S, sBy = -ssP.y * S;
        const sAng = Math.atan2(sBy - sAy, sBx - sAx);
        d.vppBadge.visible = true;
        d.vppBadge.position.set(sAx + (sBx - sAx) * 0.78, sAy + (sBy - sAy) * 0.78, (zR + (zF - zR) * 0.78) + 0.019);
        d.vppBadge.rotation.set(0, 0, sAng);
      }
      if (d.ssFlap) {
        const sAx = rearL.x * S, sAy = -rearL.y * S, sBx = ssP.x * S, sBy = -ssP.y * S;
        const sAng = Math.atan2(sBy - sAy, sBx - sAx);
        d.ssFlap.visible = true;
        d.ssFlap.position.set(sAx + (sBx - sAx) * 0.86, sAy + (sBy - sAy) * 0.86 + 0.032, 0);
        d.ssFlap.rotation.set(0, 0, sAng);
      }
      // CNC machined raw-silver dogbone link (pure XY plane orientation, zero axial twist!)
      const lAx = upL.x * S, lAy = -upL.y * S, lBx = ssP.x * S, lBy = -ssP.y * S;
      const ldx = lBx - lAx, ldy = lBy - lAy, lLen = Math.hypot(ldx, ldy) || 0.135;
      const lAng = Math.atan2(ldy, ldx) - Math.PI * 0.5;
      const lSc = lLen / (d.link1L.userData.restLen || 0.135);
      d.link1L.visible = true; d.link1L.position.set((lAx + lBx) * 0.5, (lAy + lBy) * 0.5, zF + 0.008);
      d.link1L.rotation.set(0, 0, lAng); d.link1L.scale.set(1, lSc, 1);
      d.link1R.visible = true; d.link1R.position.set((lAx + lBx) * 0.5, (lAy + lBy) * 0.5, -(zF + 0.008));
      d.link1R.rotation.set(0, 0, lAng); d.link1R.scale.set(1, lSc, 1);
      this._updateRockerTriangle(d.rockerL, loL, csP, shB, zF);
      this._updateRockerTriangle(d.rockerR, loL, csP, shB, -zF);
      putBolt(0, upL.x, upL.y); putBolt(1, loL.x, loL.y); putBolt(2, ssP.x, ssP.y); putBolt(3, csP.x, csP.y); putBolt(4, shA.x, shA.y); putBolt(5, shB.x, shB.y);
      addB(upL.x, upL.y, 0.104, 0.017, 'rocker'); addB(loL.x, loL.y, 0.106, 0.018, 'lower'); addB(ssP.x, ssP.y, 0.104, 0.016, 'ss'); addB(csP.x, csP.y, 0.106, 0.016, 'cs'); addB(shA.x, shA.y, 0.070, 0.013, 'shock'); addB(shB.x, shB.y, 0.070, 0.013, 'shock'); addB(rearL.x, rearL.y, 0.162, 0.015, 'cs');
      addL(csP.x, csP.y, rearL.x, rearL.y, 'cs'); addL(rearL.x, rearL.y, ssP.x, ssP.y, 'ss'); addL(csP.x, csP.y, ssP.x, ssP.y, 'mx'); addL(upL.x, upL.y, ssP.x, ssP.y, 'rocker'); addL(loL.x, loL.y, csP.x, csP.y, 'lower'); addL(loL.x, loL.y, shB.x, shB.y, 'lower'); addL(shA.x, shA.y, shB.x, shB.y, 'shock');
      shRestM = 0.36;
    } else if (m === 'commencal' || m === 'commencal_legacy') {
      const rpL = { x: -19.5, y: -10.0 }, idL = { x: -24.5, y: 5.5 }, loL = { x: -16.5, y: 15.5 };
      const csF = solveCircleIntersect(loL, 10.5, rearL, 60.0, -1);
      const cdx = csF.x - rearL.x, cdy = csF.y - rearL.y, cl = Math.hypot(cdx, cdy) || 1;
      const ssR = { x: rearL.x + (cdx / cl) * 5.5 + (cdy / cl) * 6.5, y: rearL.y + (cdy / cl) * 5.5 - (cdx / cl) * 6.5 };
      const rr = solveCircleIntersect(rpL, 14.5, ssR, 60.0, 1);
      const fAng = Math.atan2(rr.y - rpL.y, rr.x - rpL.x) - 3.88;
      shA = { x: rpL.x + Math.cos(fAng) * 13.0, y: rpL.y + Math.sin(fAng) * 13.0 };
      shB = { x: -5.5, y: 20.5 };
      putTwinOval(d.csL, d.csR, rearL.x, rearL.y, zR, csF.x, csF.y, zF, 0.050, 0.021);
      this._placeLocalOvalTube(d.csGuard, rearL.x + (csF.x - rearL.x) * 0.16, rearL.y + (csF.y - rearL.y) * 0.16 - 4.0, zR + 0.004, rearL.x + (csF.x - rearL.x) * 0.84, rearL.y + (csF.y - rearL.y) * 0.84 - 4.0, zF + 0.008, 0.015, 0.015);
      putTwinOval(d.yokeL, d.yokeR, rearL.x, rearL.y, zR, ssR.x, ssR.y, zR, 0.036, 0.017);
      putTwinOval(d.ssL, d.ssR, ssR.x, ssR.y, zR, rr.x, rr.y, zF, 0.038, 0.016);
      this._updateRockerTriangle(d.rockerL, rpL, rr, shA, zF + 0.002);
      this._updateRockerTriangle(d.rockerR, rpL, rr, shA, -(zF + 0.002));
      putTwinOval(d.link2L, d.link2R, loL.x, loL.y, zF, csF.x, csF.y, zF, 0.028, 0.014);
      putBolt(0, rpL.x, rpL.y); putBolt(1, loL.x, loL.y); putBolt(2, idL.x, idL.y); putBolt(3, rr.x, rr.y); putBolt(4, shA.x, shA.y); putBolt(5, shB.x, shB.y); putBolt(6, csF.x, csF.y);
      addB(rpL.x, rpL.y, 0.104, 0.017, 'rocker'); addB(loL.x, loL.y, 0.106, 0.017, 'lower'); addB(rr.x, rr.y, 0.102, 0.015, 'ss'); addB(csF.x, csF.y, 0.102, 0.016, 'cs'); addB(shA.x, shA.y, 0.070, 0.013, 'shock'); addB(shB.x, shB.y, 0.070, 0.013, 'shock'); addB(rearL.x, rearL.y, 0.162, 0.015, 'cs');
      addL(csF.x, csF.y, rearL.x, rearL.y, 'cs'); addL(loL.x, loL.y, csF.x, csF.y, 'lower'); addL(rearL.x, rearL.y, rr.x, rr.y, 'ss'); addL(rpL.x, rpL.y, rr.x, rr.y, 'rocker'); addL(rpL.x, rpL.y, shA.x, shA.y, 'rocker'); addL(shA.x, shA.y, shB.x, shB.y, 'shock');
      if (rig.idlerMesh) rig.idlerMesh.rotation.z = -b.crankAngle * 1.4;
      shRestM = 0.379;
    } else if (m === 'tyee' || m === 'tyee_legacy') {
      const rearComp = Math.max(0, Math.min(1, b.rear.compressionPct || 0));
      const loF = { x: -1.5, y: 27.5 }, upF = { x: -6.0, y: -20.5 };
      const loAng0 = Math.atan2(0.5, -16.0), loAng = loAng0 + rearComp * 0.62;
      const sbRel = Math.atan2(-6.0, -10.0) - loAng0;
      const cs = { x: loF.x + Math.cos(loAng) * 16.01, y: loF.y + Math.sin(loAng) * 16.01 };
      shB = { x: loF.x + Math.cos(loAng + sbRel) * 11.66, y: loF.y + Math.sin(loAng + sbRel) * 11.66 };
      const upAng0 = Math.atan2(13.0, -1.0), upAng = upAng0 - rearComp * 0.96;
      const stRel = Math.atan2(3.0, -9.5) - upAng0;
      const ss = { x: upF.x + Math.cos(upAng) * 13.04, y: upF.y + Math.sin(upAng) * 13.04 };
      shA = { x: upF.x + Math.cos(upAng + stRel) * 9.96, y: upF.y + Math.sin(upAng + stRel) * 9.96 };
      putTwinOval(d.csL, d.csR, rearL.x, rearL.y, zR, cs.x, cs.y, zF, 0.048, 0.020);
      this._placeLocalOvalTube(d.csGuard, rearL.x + (cs.x - rearL.x) * 0.22, rearL.y + (cs.y - rearL.y) * 0.22 - 3.6, zR + 0.004, rearL.x + (cs.x - rearL.x) * 0.72, rearL.y + (cs.y - rearL.y) * 0.72 - 3.6, zF + 0.008, 0.014, 0.014);
      putTwinOval(d.ssL, d.ssR, rearL.x, rearL.y, zR, ss.x, ss.y, zF + 0.010, 0.038, 0.016);
      this._updateRockerTriangle(d.rockerL, upF, ss, shA, zF + 0.010);
      this._updateRockerTriangle(d.rockerR, upF, ss, shA, -(zF + 0.010));
      putTwinOval(d.link1L, d.link1R, loF.x, loF.y, zF, cs.x, cs.y, zF, 0.030, 0.015);
      putBolt(0, loF.x, loF.y); putBolt(1, cs.x, cs.y); putBolt(2, upF.x, upF.y); putBolt(3, ss.x, ss.y); putBolt(4, shA.x, shA.y); putBolt(5, shB.x, shB.y);
      addB(loF.x, loF.y, 0.104, 0.017, 'lower'); addB(cs.x, cs.y, 0.104, 0.016, 'cs'); addB(upF.x, upF.y, 0.104, 0.017, 'rocker'); addB(ss.x, ss.y, 0.104, 0.016, 'ss'); addB(shA.x, shA.y, 0.070, 0.013, 'shock'); addB(shB.x, shB.y, 0.070, 0.013, 'shock'); addB(rearL.x, rearL.y, 0.162, 0.015, 'cs');
      addL(cs.x, cs.y, rearL.x, rearL.y, 'cs'); addL(rearL.x, rearL.y, ss.x, ss.y, 'ss'); addL(upF.x, upF.y, ss.x, ss.y, 'rocker'); addL(upF.x, upF.y, shA.x, shA.y, 'rocker'); addL(loF.x, loF.y, cs.x, cs.y, 'lower'); addL(loF.x, loF.y, shB.x, shB.y, 'lower'); addL(shA.x, shA.y, shB.x, shB.y, 'shock');
      shRestM = 0.392;
    } else if (m === 'capra' || m === 'capra_legacy' || m === 'monster' || m === 'monster_legacy' || m === 'coop33' || m === 'coop33_legacy' || m === 'habit3' || m === 'metasx' || m === 'metasx_legacy') {
      const cfg = (m === 'capra' || m === 'capra_legacy')
        ? { mp: [-16.5, 17.5], rp: [-18.5, 2.0], sf: [16.5, -15.5], rM: 49.5, rH: 12.5, rR: 13.0, rS: 56.5, sgn: 1, dA: 0.55, sL: 12.5, csP: 0.048, ssP: 0.038, rest: 0.385 }
        : (m === 'monster' || m === 'monster_legacy')
        ? { mp: [-16.5, 12.0], rp: [-19.0, -6.0], sf: [16.5, -14.0], rM: 61.0, rH: 15.0, rR: 17.0, rS: 70.0, sgn: 1, dA: 0.18, sL: 13.5, csP: 0.052, ssP: 0.042, rest: 0.420 }
        : (m === 'coop33' || m === 'coop33_legacy' || m === 'habit3')
        ? { mp: [-12.0, 24.0], rp: [-19.5, -11.0], sf: [13.5, -24.0], rM: 50.77, rH: 12.92, rR: 15.13, rS: 63.94, sgn: -1, dA: -0.2999, sL: 14.32, csP: 0.042, ssP: 0.034, rest: 0.375 }
        : { mp: [-14.0, 17.0], rp: [-17.5, -13.0], sf: [15.0, -25.5], rM: 53.89, rH: 13.19, rR: 17.61, rS: 68.50, sgn: -1, dA: -0.2951, sL: 16.35, csP: 0.046, ssP: 0.036, rest: 0.378 };
      const mp = { x: cfg.mp[0], y: cfg.mp[1] }, rp = { x: cfg.rp[0], y: cfg.rp[1] };
      const horst = solveCircleIntersect(mp, cfg.rM, rearL, cfg.rH, -1);
      const ssP = solveCircleIntersect(rp, cfg.rR, rearL, cfg.rS, cfg.sgn);
      const angSh = Math.atan2(ssP.y - rp.y, ssP.x - rp.x) + cfg.dA;
      shA = { x: cfg.sf[0], y: cfg.sf[1] };
      shB = { x: rp.x + Math.cos(angSh) * cfg.sL, y: rp.y + Math.sin(angSh) * cfg.sL };
      putTwinOval(d.csL, d.csR, mp.x, mp.y, zF, horst.x, horst.y, zR, cfg.csP, 0.020);
      this._placeLocalOvalTube(d.csGuard, mp.x + (horst.x - mp.x) * 0.16, mp.y + (horst.y - mp.y) * 0.16 - 3.8, zF + 0.008, mp.x + (horst.x - mp.x) * 0.84, mp.y + (horst.y - mp.y) * 0.84 - 3.8, zR + 0.004, 0.014, 0.014);
      putTwinOval(d.yokeL, d.yokeR, horst.x, horst.y, zR, rearL.x, rearL.y, zR, 0.040, 0.018);
      putTwinOval(d.ssL, d.ssR, rearL.x, rearL.y, zR, ssP.x, ssP.y, zF, cfg.ssP, 0.016);
      this._updateRockerTriangle(d.rockerL, rp, ssP, shB, zF);
      this._updateRockerTriangle(d.rockerR, rp, ssP, shB, -zF);
      putBolt(0, mp.x, mp.y); putBolt(1, horst.x, horst.y); putBolt(2, rp.x, rp.y); putBolt(3, ssP.x, ssP.y); putBolt(4, shA.x, shA.y); putBolt(5, shB.x, shB.y);
      addB(mp.x, mp.y, 0.104, 0.017, 'cs'); addB(horst.x, horst.y, 0.162, 0.014, 'cs'); addB(rp.x, rp.y, 0.104, 0.017, 'rocker'); addB(ssP.x, ssP.y, 0.102, 0.015, 'ss'); addB(shA.x, shA.y, 0.070, 0.013, 'shock'); addB(shB.x, shB.y, 0.070, 0.013, 'shock'); addB(rearL.x, rearL.y, 0.162, 0.014, 'cs');
      addL(mp.x, mp.y, horst.x, horst.y, 'cs'); addL(horst.x, horst.y, rearL.x, rearL.y, 'cs'); addL(rearL.x, rearL.y, ssP.x, ssP.y, 'ss'); addL(rp.x, rp.y, ssP.x, ssP.y, 'rocker'); addL(rp.x, rp.y, shB.x, shB.y, 'rocker'); addL(ssP.x, ssP.y, shB.x, shB.y, 'rocker'); addL(shA.x, shA.y, shB.x, shB.y, 'shock');
      shRestM = cfg.rest;
    } else {
      putTwinOval(d.csL, d.csR, rearL.x, rearL.y, zR, bb[0], bb[1], zF, 0.036, 0.018);
      putTwinOval(d.ssL, d.ssR, rearL.x, rearL.y, zR, rig.anchors.seatTop[0], rig.anchors.seatTop[1], zF, 0.030, 0.015);
      addB(rearL.x, rearL.y, 0.160, 0.014, 'cs');
      addL(bb[0], bb[1], rearL.x, rearL.y, 'cs');
      addL(rig.anchors.seatTop[0], rig.anchors.seatTop[1], rearL.x, rearL.y, 'ss');
    }
    rig._procLinkBolts = pBolts;
    rig._procLinkLines = pLinks;

    // Forged rear dropout axle plates
    d.dropoutL.visible = true; d.dropoutR.visible = true;
    d.dropoutL.position.set(rearL.x * this.S, -rearL.y * this.S, zR);
    d.dropoutR.position.set(rearL.x * this.S, -rearL.y * this.S, -zR);

    // DRIVE SIDE (+Z facing camera!): live chain runs + derailleur + jockey pulleys
    if (m === 'commencal' || m === 'commencal_legacy') {
      this._placeLocalTube(d.chainTop, rearL.x, rearL.y - 6, 0.056, -24.5, 5.5 - 4, 0.056, 0.0055);
      this._placeLocalTube(d.chainBot, -24.5, 5.5 + 4, 0.056, bb[0], bb[1] - 8, 0.056, 0.0055);
    } else if (m === 'trickshot' || m === 'trickshot_legacy') {
      this._placeLocalTube(d.chainTop, rearL.x, rearL.y - 5, 0.056, bb[0], bb[1] - 7, 0.056, 0.0055);
      this._placeLocalTube(d.chainBot, rearL.x, rearL.y + 5, 0.056, bb[0], bb[1] + 7, 0.056, 0.0055);
    } else {
      this._placeLocalTube(d.chainTop, rearL.x, rearL.y - 6, 0.056, bb[0], bb[1] - 8, 0.056, 0.0055);
      this._placeLocalTube(d.chainBot, rearL.x + 2, rearL.y + 12, 0.056, bb[0], bb[1] + 8, 0.056, 0.0055);
    }
    if (m === 'trickshot' || m === 'trickshot_legacy') {
      d.derBody.visible = false; d.derCage.visible = false;
      d.jockeyTop.visible = false; d.jockeyBot.visible = false;
    } else {
      this._placeLocalTube(d.derBody, rearL.x, rearL.y + 2, 0.066, rearL.x + 4, rearL.y + 10, 0.066, 0.013);
      this._placeLocalTube(d.derCage, rearL.x + 4, rearL.y + 10, 0.066, rearL.x + 1, rearL.y + 22, 0.066, 0.009);
      d.jockeyTop.visible = true; d.jockeyBot.visible = true;
      d.jockeyTop.position.set((rearL.x + 4) * this.S, -(rearL.y + 10) * this.S, 0.068);
      d.jockeyBot.position.set((rearL.x + 1) * this.S, -(rearL.y + 22) * this.S, 0.068);
      d.jockeyTop.rotation.z = b.crankAngle * 1.9;
      d.jockeyBot.rotation.z = -b.crankAngle * 1.9;
    }
    // BRAKE SIDE (-Z!): rear disc brake caliper
    d.rearCal.visible = true;
    d.rearCal.position.set((rearL.x + 8) * this.S, -(rearL.y - 8) * this.S, -0.058);

    // Rear shock with WORKING PEAK-TRAVEL COAXIAL SAG O-RING (inverted on V5.2!)
    if (shA && shB) {
      rig._lastShA = { x: shA.x * this.S, y: -shA.y * this.S };
      rig._lastShB = { x: shB.x * this.S, y: -shB.y * this.S };
    }
    if (rig.shockGroup) rig.shockGroup.visible = !(b && b._wbHideShock);
    if (rig.shockDyn && shA && shB) {
      const sd = rig.shockDyn, S = this.S;
      const isInverted = ((m === 'commencal' || m === 'commencal_legacy') && !sd.isCoil);
      const ax = shA.x * S, ay = -shA.y * S, bx = shB.x * S, by = -shB.y * S;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 0.01;
      const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      const canLen = Math.min(len * 0.56, 0.165);
      const exposedLen = Math.max(0.02, len - canLen);
      const curComp = b.rear.compressionPct || 0;
      const maxComp = Math.max(curComp, b.rear.maxCompPct || 0);
      const maxStrokeM = shRestM * 0.44;
      const oDistFromLip = Math.max(0.012, Math.min(exposedLen - 0.014, Math.max(0, maxComp - curComp) * maxStrokeM * 0.85 + 0.012));

      if (isInverted) {
        // Fixed gloss-black lower air can at shB, Kashima shaft extending up to shA!
        const lipX = bx - ux * canLen, lipY = by - uy * canLen;
        this._placeTube(sd.shCan, bx, by, 0, lipX, lipY, 0, 0.033);
        this._placeTube(sd.shShaft, lipX, lipY, 0, ax, ay, 0, 0.020);
        sd.oRing.visible = true;
        sd.oRing.position.set(lipX - ux * oDistFromLip, lipY - uy * oDistFromLip, 0);
        this._alignRingAlongAxis(sd.oRing, ux, uy, 0);
        // Forward piggyback reservoir hanging down from moving upper head (shA)
        this._placeTube(sd.pbRes, ax + nx * 0.044, ay + ny * 0.044, 0, ax + nx * 0.044 + ux * 0.125, ay + ny * 0.044 + uy * 0.125, 0, 0.018);
        sd.pbDial.position.set(ax + nx * 0.044, ay + ny * 0.044, 0);
        sd.pbDial.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
      } else {
        const lipX = ax + ux * canLen, lipY = ay + uy * canLen;
        this._placeTube(sd.shCan, ax, ay, 0, lipX, lipY, 0, sd.isCoil ? 0.024 : 0.032);
        this._placeTube(sd.shShaft, lipX, lipY, 0, bx, by, 0, sd.isCoil ? 0.014 : 0.019);
        sd.oRing.visible = !sd.isCoil;
        sd.oRing.position.set(lipX + ux * oDistFromLip, lipY + uy * oDistFromLip, 0);
        this._alignRingAlongAxis(sd.oRing, ux, uy, 0);
        this._placeTube(sd.pbRes, ax + nx * 0.044, ay + ny * 0.044, 0, ax + nx * 0.044 + ux * 0.12, ay + ny * 0.044 + uy * 0.12, 0, 0.018);
        sd.pbDial.position.set(ax + nx * 0.044 + ux * 0.125, ay + ny * 0.044 + uy * 0.125, 0);
        sd.pbDial.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
        // On V10 8 DHX2: orient piggyback UP-LEFT (-nx, -ny) into the open shock bay with orange DHX2/FOX badge!
        if ((m === 'v10' || m === 'v10_legacy') && sd.isCoil) {
          const px0 = ax - nx * 0.048, py0 = ay - ny * 0.048;
          const px1 = px0 + ux * 0.118, py1 = py0 + uy * 0.118;
          this._placeTube(sd.pbRes, px0, py0, 0, px1, py1, 0, 0.020);
          sd.pbDial.position.set(px1 + ux * 0.006, py1 + uy * 0.006, 0);
          sd.pbDial.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
          if (sd.dhxDecal) {
            const pbAng = Math.atan2(uy, ux);
            sd.dhxDecal.visible = true;
            sd.dhxDecal.position.set((px0 + px1) * 0.5, (py0 + py1) * 0.5, 0.022);
            sd.dhxDecal.rotation.set(0, 0, ux < 0 ? pbAng + Math.PI : pbAng);
          }
        }
      }
      if (sd.coilMesh) {
        sd.coilMesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, 0);
        sd.coilMesh.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
        sd.coilMesh.scale.set(1, Math.max(0.42, len / 0.28), 1);
        if (sd.coilCollar) {
          sd.coilCollar.position.set(ax + ux * 0.068, ay + uy * 0.068, 0);
          sd.coilCollar.rotation.z = Math.atan2(uy, ux) - Math.PI * 0.5;
        }
      }
    }
  },

  _placeWheelWithAxisSpin(wheelObj, wheelX, wheelY, spinZ, pivotX, pivotY, axisX, axisY, angle) {
    if (!wheelObj) return;
    if (!this._zAxis) {
      this._zAxis = new THREE.Vector3(0, 0, 1);
      this._axVec = new THREE.Vector3();
      this._axQuat = new THREE.Quaternion();
      this._rollQuat = new THREE.Quaternion();
      this._axPos = new THREE.Vector3();
    }
    this._rollQuat.setFromAxisAngle(this._zAxis, spinZ);
    if (Math.abs(angle) < 1e-5) {
      wheelObj.position.set(wheelX, wheelY, 0);
      wheelObj.quaternion.copy(this._rollQuat);
      return;
    }
    this._axQuat.setFromAxisAngle(this._axVec.set(axisX, axisY, 0), angle);
    this._axPos.set(wheelX - pivotX, wheelY - pivotY, 0).applyQuaternion(this._axQuat);
    wheelObj.position.set(pivotX + this._axPos.x, pivotY + this._axPos.y, this._axPos.z);
    wheelObj.quaternion.copy(this._axQuat).multiply(this._rollQuat);
  },

  _rotateObjectAroundAxis(obj, restPos, restQuat, pivotX, pivotY, axisX, axisY, angle) {
    if (!obj) return;
    if (!this._axVec) {
      this._zAxis = new THREE.Vector3(0, 0, 1);
      this._axVec = new THREE.Vector3();
      this._axQuat = new THREE.Quaternion();
      this._rollQuat = new THREE.Quaternion();
      this._axPos = new THREE.Vector3();
    }
    if (Math.abs(angle) < 1e-5) {
      obj.position.copy(restPos);
      obj.quaternion.copy(restQuat);
      return;
    }
    this._axQuat.setFromAxisAngle(this._axVec.set(axisX, axisY, 0), angle);
    this._axPos.set(restPos.x - pivotX, restPos.y - pivotY, restPos.z).applyQuaternion(this._axQuat);
    obj.position.set(pivotX + this._axPos.x, pivotY + this._axPos.y, this._axPos.z);
    obj.quaternion.copy(this._axQuat).multiply(restQuat);
  },

  _applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b) {
    const aL = Math.hypot(uxF, uyF) || 1;
    const uX = -uxF / aL, uY = -uyF / aL;

    if (!g._chassisRestPos) {
      g._chassisRestPos = new THREE.Vector3(g.offX, g.offY, 0);
      g._chassisRestQuat = new THREE.Quaternion();
    }
    if (g.glbSteering && !g._steerRestPos) {
      g._steerRestPos = g.glbSteering.position.clone();
      g._steerRestQuat = g.glbSteering.quaternion.clone();
    }
    if (g.swapFork && g.swapFork.group && !g._swapForkRestPos) {
      g._swapForkRestPos = new THREE.Vector3(0, 0, 0);
      g._swapForkRestQuat = new THREE.Quaternion();
    }
    if (g.swapShock && g.swapShock.group && !g._swapShockRestPos) {
      g._swapShockRestPos = new THREE.Vector3(0, 0, 0);
      g._swapShockRestQuat = new THREE.Quaternion();
    }

    // Tailwhip rotates chassis, rear wheel & swapped shock cleanly 360° around the headtube/steerer axis
    this._rotateObjectAroundAxis(g.glbChassis, g._chassisRestPos, g._chassisRestQuat, cX, cY, uX, uY, tailwhipAng);
    if (g.glbRearWheel && rwX !== null && rwY !== null) {
      this._placeWheelWithAxisSpin(g.glbRearWheel, rwX, rwY, -b.rear.spin, cX, cY, uX, uY, tailwhipAng);
    }
    if (g.isCustomShock && g.swapShock && g.swapShock.group) {
      this._rotateObjectAroundAxis(g.swapShock.group, g._swapShockRestPos, g._swapShockRestQuat, cX, cY, uX, uY, tailwhipAng);
    }

    // Steering/barspin/whip counter-steer rotates bars + fork + front wheel TOGETHER around exact steerer axis
    // (and counter-rotates tailwhipAng so handlebars, fork & front wheel stay straight during a tailwhip!)
    if (g.glbSteering) {
      const htGlbX = (cX - g.offX) / g.sFrame;
      const htGlbY = (cY - g.offY) / g.sFrame;
      this._rotateObjectAroundAxis(g.glbSteering, g._steerRestPos, g._steerRestQuat, htGlbX, htGlbY, uX, uY, steerAng - tailwhipAng);
    }
    if (g.glbFrontWheel && fwX !== null && fwY !== null && !b.forkSnapped) {
      this._placeWheelWithAxisSpin(g.glbFrontWheel, fwX, fwY, -b.front.spin, cX, cY, uX, uY, steerAng);
    }
    if (g.isCustomFork && g.swapFork && g.swapFork.group) {
      this._rotateObjectAroundAxis(g.swapFork.group, g._swapForkRestPos, g._swapForkRestQuat, cX, cY, uX, uY, steerAng);
    }
  },

  // Realistic rigid-pivot stanchion flex-before-snap across ALL 9 GLBs + procedural bikes!
  // Pivots stanchions, lowers, AND front wheel by the EXACT SAME angle around the EXACT lower-crown pivot -> ZERO floating lowers!
  _applyDamageDeformation(rig, b, wbOpts = null) {
    if (!rig || !b) return;
    const g = rig.glbV10 || rig.glbCommencal || rig.glbCoop33 || rig.glbTyee || rig.glbCapra ||
      rig.glbMetaSx || rig.glbCoop || rig.glbTrickshot || rig.glbCityOne ||
      rig.glbMonster || rig.glbHabit3 || rig.glbNomad || rig.glbGrimDonut ||
      rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;

    // ZERO MANUAL / STOPPIE GROUND CLIPPING across ALL GLB bikes (smooth tilt-gated so flat impacts NEVER jitter!)
    if (g && !wbOpts && b.rear && b.front && !b.forkSnapped) {
      let targetLift = 0;
      const tiltBlend = Math.max(0, Math.min(1, (Math.abs(b.ca) - 0.10) / 0.16));
      if (tiltBlend > 0.001 && (b.rear.grounded || b.front.grounded)) {
        const S = this.S;
        const rearL = worldToLocal(b, b.rear.x, b.rear.y);
        const frontL = worldToLocal(b, b.front.x, b.front.y);
        const rotZ = -b.ca;
        const cZ = Math.cos(rotZ), sZ = Math.sin(rotZ);
        let liftY = 0;
        if (b.rear.grounded && g.glbRearWheel) {
          const rPhysY = (rearL.x * S) * sZ + (-rearL.y * S) * cZ;
          const rVisY = g.glbRearWheel.position.x * sZ + g.glbRearWheel.position.y * cZ;
          if (rPhysY - rVisY > liftY) liftY = rPhysY - rVisY;
        }
        if (b.front.grounded && g.glbFrontWheel) {
          const fPhysY = (frontL.x * S) * sZ + (-frontL.y * S) * cZ;
          const fVisY = g.glbFrontWheel.position.x * sZ + g.glbFrontWheel.position.y * cZ;
          if (fPhysY - fVisY > liftY) liftY = fPhysY - fVisY;
        }
        targetLift = Math.min(0.24, liftY) * tiltBlend;
      }
      rig._smoothLiftY = (rig._smoothLiftY || 0) + (targetLift - (rig._smoothLiftY || 0)) * 0.35;
      if (rig._smoothLiftY > 0.0005) {
        rig.root.position.y += rig._smoothLiftY;
      }
    }

    const flex = (!b.forkSnapped && b.forkFlexAmt) ? Math.max(0, Math.min(1, b.forkFlexAmt)) : 0;
    const flexRad = -flex * 0.16; // Realistic ~9° sharp backward stanchion bend right before shearing!
    if (g) {
      if (flex > 0.002) {
        const cF = Math.cos(flexRad), sF = Math.sin(flexRad);
        if (g.glbStanchionTel) {
          // V10 GLB: stanchion lower half is already anchored at exact crown point (0.3654, 0.3250) in glbChassis space
          const pGX = 0.3654, pGY = 0.3250;
          const pWX = pGX * g.sFrame + g.offX;
          const pWY = pGY * g.sFrame + g.offY;
          g.glbStanchionTel.rotation.z = Math.atan2(g.forkDir.y, g.forkDir.x) + flexRad;
          if (g.glbForkLowers && g.glbForkLowers.visible) {
            const lx = g.glbForkLowers.position.x - pGX;
            const ly = g.glbForkLowers.position.y - pGY;
            g.glbForkLowers.position.set(pGX + lx * cF - ly * sF, pGY + lx * sF + ly * cF, g.glbForkLowers.position.z);
            g.glbForkLowers.rotation.z = flexRad;
          }
          if (g.glbFrontWheel && g.glbFrontWheel.visible) {
            const wx = g.glbFrontWheel.position.x - pWX;
            const wy = g.glbFrontWheel.position.y - pWY;
            g.glbFrontWheel.position.set(pWX + wx * cF - wy * sF, pWY + wx * sF + wy * cF, 0);
          }
        } else {
          // Custom GLBs (Commencal, Tyee, Capra, META SX, DRT 3.3, DRT 1.1, Trickshot, CityOne):
          // StockForkUpper & FrontForkLowers BOTH live inside SteeringAssembly -> pivot BOTH around lower crown in SteeringAssembly-local space!
          const pWX = g.htBotWX;
          const pWY = g.htBotWY;
          const pGX = (pWX - g.offX) / g.sFrame;
          const pGY = (pWY - g.offY) / g.sFrame;
          const stPos = g.glbSteering ? g.glbSteering.position : null;
          const pSX = pGX - (stPos ? stPos.x : 0);
          const pSY = pGY - (stPos ? stPos.y : 0);

          if (g.glbStockForkUpper && g.glbStockForkUpper.visible) {
            const ux = g.glbStockForkUpper.position.x - pSX;
            const uy = g.glbStockForkUpper.position.y - pSY;
            g.glbStockForkUpper.position.set(pSX + ux * cF - uy * sF, pSY + ux * sF + uy * cF, g.glbStockForkUpper.position.z);
            g.glbStockForkUpper.rotation.z = flexRad;
          }
          if (g.glbForkLowers && g.glbForkLowers.visible) {
            const lx = g.glbForkLowers.position.x - pSX;
            const ly = g.glbForkLowers.position.y - pSY;
            g.glbForkLowers.position.set(pSX + lx * cF - ly * sF, pSY + lx * sF + ly * cF, g.glbForkLowers.position.z);
            g.glbForkLowers.rotation.z = flexRad;
          }
          if (g.glbFrontWheel && g.glbFrontWheel.visible) {
            const wx = g.glbFrontWheel.position.x - pWX;
            const wy = g.glbFrontWheel.position.y - pWY;
            g.glbFrontWheel.position.set(pWX + wx * cF - wy * sF, pWY + wx * sF + wy * cF, 0);
          }
        }
      } else {
        if (g.glbForkLowers) g.glbForkLowers.rotation.z = 0;
        if (g.glbStanchionTel && g.forkDir) g.glbStanchionTel.rotation.z = Math.atan2(g.forkDir.y, g.forkDir.x);
        else if (g.glbStockForkUpper) g.glbStockForkUpper.rotation.z = 0;
      }
    }
  },

  applyCustomAppearance(rig, customKey, sampleBike = null) {
    if (!rig) return;
    const key = customKey || rig.customKey || rig.modelKey;
    const cust = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[key]) ? bikeCustomizations[key] : null;
    const paint = (cust && cust.paint) ? cust.paint : null;
    const rimSpec = (cust && cust.rim && typeof RIM_CATALOG !== 'undefined') ? RIM_CATALOG[cust.rim] : null;
    const tireSpec = (cust && cust.tire && typeof TIRE_CATALOG !== 'undefined') ? TIRE_CATALOG[cust.tire] : null;
    const wheelSpec = (cust && cust.wheelSize && typeof WHEEL_CATALOG !== 'undefined') ? WHEEL_CATALOG[cust.wheelSize] : null;
    const glb = rig.glbV10 || rig.glbCommencal || rig.glbCoop33 || rig.glbTyee || rig.glbCapra || rig.glbMetaSx ||
      rig.glbCoop || rig.glbTrickshot || rig.glbCityOne || rig.glbMonster || rig.glbHabit3 || rig.glbNomad ||
      rig.glbGrimDonut || rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;
    const aKey = `${(typeof getBikeAppearanceKey === 'function') ? getBikeAppearanceKey(key) : 'stock'}|g:${glb ? 1 : 0}`;
    if (rig._appliedAppearKey === aKey) return;
    rig._appliedAppearKey = aKey;

    const getFinish = (f) => {
      if (f === 'matte') return { rough: 0.78, metal: 0.06 };
      if (f === 'metallic') return { rough: 0.24, metal: 0.78 };
      if (f === 'raw') return { rough: 0.28, metal: 0.90 };
      return { rough: 0.18, metal: 0.20 }; // gloss
    };
    const stanchionHex = (st) => {
      if (st === 'kashima') return '#c28e2c';
      if (st === 'black') return '#181c22';
      if (st === 'chrome') return '#e2e8f0';
      if (st === 'gold') return '#eab308';
      return null;
    };
    const saveOrig = (mesh) => {
      if (!mesh.userData._origMat) mesh.userData._origMat = mesh.material;
    };
    const restoreObj = (obj) => {
      if (!obj) return;
      obj.traverse((m) => {
        if (m.isMesh && m.userData._origMat) m.material = m.userData._origMat;
      });
    };
    const setMeshColor = (mesh, hex, finish = null, clearMap = true) => {
      if (!mesh || !mesh.isMesh || !mesh.material) return;
      saveOrig(mesh);
      const orig = mesh.userData._origMat;
      if (!mesh.userData._customMat || mesh.userData._customMat === orig) {
        mesh.userData._customMat = orig.clone();
      }
      const cm = mesh.userData._customMat;
      if (clearMap) cm.map = null;
      if (cm.color) cm.color.set(hex);
      if (finish) {
        const fin = getFinish(finish);
        if (typeof cm.roughness === 'number') cm.roughness = fin.rough;
        if (typeof cm.metalness === 'number') cm.metalness = fin.metal;
      }
      cm.needsUpdate = true;
      mesh.material = cm;
    };

    const nameOf = (m) => `${m.name || ''} ${m.parent ? (m.parent.name || '') : ''}`.toLowerCase();
    const isSkipFrame = (nm) => /tire|tyre|rubber|rotor|disc|spoke|chain|cassette|cog|pedal|crank|saddle|seat(?!stay|tube|mast)|dropper|grip|handlebar|bar|stem|lever|caliper|brake|cable|hose|bottle|pump|stanchion|fork|crown|shock|spring|coil|fender|guard|bolt|screw|axle|decal|logo|text|headset|spacer|valve|nipple|derail|guide|bash|hub|rim/.test(nm);
    const isRimMesh = (nm) => /rim|hub|wheel_ring|hoop/.test(nm) && !/tire|tyre|rubber|rotor|disc|spoke|cassette|cog|valve/.test(nm);
    const isTireMesh = (nm) => /tire|tyre|rubber|tread|sidewall/.test(nm);

    // 1. Restore base procedural materials cleanly first
    if (rig.frameMat) {
      if (!rig._origFrameMat) rig._origFrameMat = rig.frameMat.clone();
      if (paint && paint.frame) {
        rig.frameMat.map = null;
        rig.frameMat.color.set(paint.frame);
        const fin = getFinish(paint.finish);
        rig.frameMat.roughness = fin.rough;
        rig.frameMat.metalness = fin.metal;
        rig.frameMat.needsUpdate = true;
      } else {
        rig.frameMat.map = rig._origFrameMat.map;
        rig.frameMat.color.copy(rig._origFrameMat.color);
        rig.frameMat.roughness = rig._origFrameMat.roughness;
        rig.frameMat.metalness = rig._origFrameMat.metalness;
        rig.frameMat.needsUpdate = true;
      }
    }
    [rig.stayMat, rig.seatStayMat].forEach((sm, idx) => {
      if (!sm) return;
      const sk = idx === 0 ? '_origStayMat' : '_origSeatStayMat';
      if (!rig[sk]) rig[sk] = sm.clone();
      if (paint && paint.frame) {
        sm.map = null; sm.color.set(paint.frame);
        const fin = getFinish(paint.finish);
        sm.roughness = fin.rough; sm.metalness = fin.metal;
      } else {
        sm.color.copy(rig[sk].color); sm.roughness = rig[sk].roughness; sm.metalness = rig[sk].metalness;
      }
      sm.needsUpdate = true;
    });
    [rig.linkMat, rig.upperLinkMat].forEach((lm, idx) => {
      if (!lm) return;
      const lk = idx === 0 ? '_origLinkMat' : '_origUpLinkMat';
      if (!rig[lk]) rig[lk] = lm.clone();
      if (paint && paint.accent) { lm.color.set(paint.accent); } else { lm.color.copy(rig[lk].color); }
      lm.needsUpdate = true;
    });

    // 2. Restore & apply GLB overrides when present
    if (glb) {
      const grpList = [
        glb.glbChassis, glb.glbRearSwingarm, glb.glbUpperVpp, glb.glbLowerVpp,
        glb.glbRocker, glb.glbUpperLink, glb.glbLowerLink, glb.glbLink,
        glb.glbForkLowers, glb.glbStanchionTel, glb.glbStockForkUpper,
        glb.glbCoilAxis, glb.glbStockShockGroup, glb.glbCockpit,
        glb.glbFrontWheel, glb.glbRearWheel, glb.glbCrank, glb.swapFork && glb.swapFork.root, glb.swapShock && glb.swapShock.root
      ];
      grpList.forEach(restoreObj);

      // Frame Primary Paint + Finish
      if (paint && paint.frame) {
        [glb.glbChassis, glb.glbRearSwingarm].forEach((grp) => {
          if (!grp) return;
          grp.traverse((m) => {
            if (!m.isMesh || !m.geometry) return;
            const nm = nameOf(m);
            if (isSkipFrame(nm)) return;
            if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
            const sz = m.geometry.boundingBox ? m.geometry.boundingBox.getSize(new THREE.Vector3()) : null;
            const diag = sz ? sz.length() : 0;
            // Recolor main painted body panels (or anything explicitly named frame/stay/triangle)
            if (diag >= 0.14 || /frame|triangle|downtube|toptube|seatstay|chainstay|swingarm|rear_tri|headtube/.test(nm)) {
              setMeshColor(m, paint.frame, paint.finish, true);
            }
          });
        });
      }

      // Cockpit: bars, grips, saddle
      if (paint && (paint.bars || paint.grips || paint.saddle) && glb.glbCockpit) {
        glb.glbCockpit.traverse((m) => {
          if (!m.isMesh) return;
          const nm = nameOf(m);
          if (paint.grips && /grip/.test(nm)) setMeshColor(m, paint.grips, 'matte', true);
          else if (paint.bars && /bar|stem|cockpit/.test(nm)) setMeshColor(m, paint.bars, 'metallic', true);
          else if (paint.saddle && /saddle|seat/.test(nm)) setMeshColor(m, paint.saddle, 'matte', true);
        });
      }
      if (paint && paint.saddle && glb.glbChassis) {
        glb.glbChassis.traverse((m) => {
          if (m.isMesh && /saddle|seat(?!stay|tube|mast)/.test(nameOf(m))) setMeshColor(m, paint.saddle, 'matte', true);
        });
      }

      // Pedals
      if (paint && paint.pedals && glb.glbCrank) {
        glb.glbCrank.traverse((m) => {
          if (m.isMesh && /pedal/.test(nameOf(m))) setMeshColor(m, paint.pedals, 'metallic', true);
        });
      }

      // Linkage / Accent Hardware
      if (paint && paint.accent) {
        [glb.glbUpperVpp, glb.glbLowerVpp, glb.glbRocker, glb.glbUpperLink, glb.glbLowerLink, glb.glbLink].forEach((lg) => {
          if (!lg) return;
          lg.traverse((m) => { if (m.isMesh) setMeshColor(m, paint.accent, 'metallic', true); });
        });
      }

      // Fork Lowers
      if (paint && paint.forkLowers) {
        const lowerTargets = [glb.glbForkLowers, glb.swapFork && glb.swapFork.lowersGroup].filter(Boolean);
        lowerTargets.forEach((fg) => {
          fg.traverse((m) => {
            if (!m.isMesh) return;
            const nm = nameOf(m);
            if (/rotor|disc|caliper|brake|bolt|axle|hose|cable|tire|tyre|rubber|spoke|rim|hub|wheel/.test(nm)) return;
            setMeshColor(m, paint.forkLowers, 'gloss', true);
          });
        });
      }

      // Fork Stanchions
      const stCol = paint && paint.stanchions ? stanchionHex(paint.stanchions) : null;
      if (stCol) {
        [glb.glbStanchionTel, glb.swapFork && glb.swapFork.stanchionsGroup].filter(Boolean).forEach((sg) => {
          sg.traverse((m) => { if (m.isMesh) setMeshColor(m, stCol, 'metallic', true); });
        });
      }

      // Rear Shock / Coil
      if (paint && paint.shock) {
        [glb.glbCoilAxis, glb.swapShock && glb.swapShock.root].filter(Boolean).forEach((sh) => {
          sh.traverse((m) => {
            if (!m.isMesh) return;
            if (/bolt|eyelet|shaft|piston/.test(nameOf(m))) return;
            setMeshColor(m, paint.shock, 'gloss', true);
          });
        });
      }

      // Rims (from paint.rims OR RIM_CATALOG)
      const rimHex = (paint && paint.rims) || (rimSpec ? rimSpec.color : null);
      [glb.glbFrontWheel, glb.glbRearWheel].forEach((wg, wi) => {
        if (!wg) return;
        if (rimHex) {
          wg.traverse((m) => {
            if (!m.isMesh) return;
            const nm = nameOf(m);
            if (isRimMesh(nm) && !isTireMesh(nm)) {
              setMeshColor(m, rimHex, 'metallic', true);
            }
          });
        }
        // Subtle Tanwall / Gumwall sidewall accent rings (created once per wheel)
        const swMode = tireSpec ? tireSpec.sidewall : 'black';
        let swGrp = wg.userData._swRings;
        if (swMode === 'tan' || swMode === 'gum') {
          if (!swGrp) {
            swGrp = new THREE.Group();
            const rBase = (wi === 0 ? 0.34 : 0.325);
            const ringGeo = new THREE.TorusGeometry(rBase, 0.017, 6, 36);
            const ringMat = new THREE.MeshStandardMaterial({ color: 0xb68652, roughness: 0.90, metalness: 0.02 });
            [-0.028, 0.028].forEach((z) => {
              const rm = new THREE.Mesh(ringGeo, ringMat);
              rm.position.z = z;
              swGrp.add(rm);
            });
            wg.add(swGrp);
            wg.userData._swRings = swGrp;
          }
          const col = swMode === 'tan' ? 0xc09058 : 0xd4a46a;
          swGrp.children.forEach((rm) => { rm.material.color.setHex(col); });
          swGrp.visible = true;
        } else if (swGrp) {
          swGrp.visible = false;
        }

        // Dynamic wheel size scaling when custom wheelSize differs from base frame
        if (wheelSpec && sampleBike) {
          const stockR = wi === 0 ? (sampleBike.stockFrontRadius || 40) : (sampleBike.stockRearRadius || 35.5);
          const wantR = wi === 0 ? wheelSpec.frontRadius : wheelSpec.rearRadius;
          const sc = Math.max(0.76, Math.min(1.16, wantR / Math.max(20, stockR)));
          wg.scale.setScalar(sc);
        } else {
          wg.scale.setScalar(1);
        }
      });
    }
  },

  updateBikeRig(rig, b, wbOpts = null) {
    this._updateBikeRigCore(rig, b, wbOpts);
    this._applyDamageDeformation(rig, b, wbOpts);
    this.applyCustomAppearance(rig, rig.customKey || rig.modelKey, b);
  },

  _updateBikeRigCore(rig, b, wbOpts = null) {
    const S = this.S;
    const motoWhip = (b && typeof b.whipAngle === 'number') ? b.whipAngle : 0;
    const trickWhip = (b && b.trick && b.trick.active === 'whip')
      ? (b.trick.whipDir || 1) * Math.sin(Math.max(0, Math.min(1, b.trick.t)) * Math.PI) * 1.18
      : 0;
    const effWhip = Math.max(-1.34, Math.min(1.34, motoWhip + trickWhip));
    if (typeof isCrashed !== 'undefined' && isCrashed && !wbOpts) {
      rig.root.position.set(b.cx * S, -(b.cy + (b.crashLayDrop || 0)) * S, b.crashZ || 0);
      rig.root.rotation.order = 'YXZ';
      rig.root.rotation.set(b.crashRoll || 0, b.crashYaw || 0, -b.ca);
    } else {
      rig.root.position.set(b.cx * S, -b.cy * S, 0);
      rig.root.rotation.order = 'ZYX';
      // Apply bike pitch (-b.ca) plus progressive Moto Whip yaw & laid-out table roll!
      rig.root.rotation.set(-effWhip * 0.44, effWhip, -b.ca);
    }

    const crownL = { x: b.front.mountX, y: b.front.mountY };
    const isTailwhip = b.trick && b.trick.active === 'tailwhip';
    const isBarspin = b.trick && b.trick.active === 'barspin';
    const tailwhipAng = isTailwhip ? (0.5 - 0.5 * Math.cos(b.trick.t * Math.PI)) * Math.PI * 2 : 0;
    const barAng = isBarspin ? (0.5 - 0.5 * Math.cos(b.trick.t * Math.PI)) * Math.PI * 2 : 0;
    const whipCounterSteer = Math.max(-0.42, Math.min(0.42, -effWhip * 0.36));
    const steerAng = isBarspin ? barAng : (isTailwhip ? 0 : whipCounterSteer);

    const rearL = worldToLocal(b, b.rear.x, b.rear.y);
    const frontL = worldToLocal(b, b.front.x, b.front.y);

    // Lazily attach GLB rigs as soon as async download finishes
    if (rig.modelKey === 'v10' && !rig.glbV10 && this._v10GlbScene) {
      this._attachV10GlbRig(rig);
    }
    if (rig.modelKey === 'commencal' && !rig.glbCommencal && this._commencalGlbScene) {
      this._attachCommencalGlbRig(rig);
    }
    if (rig.modelKey === 'coop33' && !rig.glbCoop33 && this._coop33GlbScene) {
      this._attachCoop33GlbRig(rig);
    }
    if (rig.modelKey === 'tyee' && !rig.glbTyee && this._tyeeGlbScene) {
      this._attachTyeeGlbRig(rig);
    }
    if (rig.modelKey === 'capra' && !rig.glbCapra && this._capraGlbScene) {
      this._attachCapraGlbRig(rig);
    }
    if (rig.modelKey === 'metasx' && !rig.glbMetaSx && this._metaSxGlbScene) {
      this._attachMetaSxGlbRig(rig);
    }
    if (rig.modelKey === 'coop' && !rig.glbCoop && this._coopGlbScene) {
      this._attachCoopGlbRig(rig);
    }
    if (rig.modelKey === 'trickshot' && !rig.glbTrickshot && this._trickshotGlbScene) {
      this._attachTrickshotGlbRig(rig);
    }
    if (rig.modelKey === 'cityone' && !rig.glbCityOne && this._cityOneGlbScene) {
      this._attachCityOneGlbRig(rig);
    }
    if (rig.modelKey === 'monster' && !rig.glbMonster && this._monsterGlbScene) {
      this._attachMonsterGlbRig(rig);
    }
    if (rig.modelKey === 'habit3' && !rig.glbHabit3 && this._habit3GlbScene) {
      this._attachHabit3GlbRig(rig);
    }
    if (rig.modelKey === 'nomad' && !rig.glbNomad && this._nomadGlbScene) {
      this._attachNomadGlbRig(rig);
    }
    if (rig.modelKey === 'grimdonut' && !rig.glbGrimDonut && this._grimDonutGlbScene) {
      this._attachGrimDonutGlbRig(rig);
    }
    if (rig.modelKey === 'sender' && !rig.glbSender && this._senderGlbScene) {
      this._attachSenderGlbRig(rig);
    }
    if (rig.modelKey === 'torque' && !rig.glbTorque && this._torqueGlbScene) {
      this._attachTorqueGlbRig(rig);
    }
    if (rig.modelKey === 'tues' && !rig.glbTues && this._tuesGlbScene) {
      this._attachTuesGlbRig(rig);
    }
    if (rig.modelKey === 'status2' && !rig.glbStatus2 && this._status2GlbScene) {
      this._attachStatus2GlbRig(rig);
    }
    if (rig.modelKey === 'demo11' && !rig.glbDemo11 && this._demo11GlbScene) {
      this._attachDemo11GlbRig(rig);
    }

    const hideFork = !!(wbOpts && wbOpts.hideFork);
    const hideBars = !!(wbOpts && wbOpts.hideBars);
    const hideFrontWheel = !!(wbOpts && wbOpts.hideFrontWheel);
    const hideShock = !!(wbOpts && wbOpts.hideShock);
    const hideCranks = !!(wbOpts && wbOpts.hideCranks);
    const _anyGlb = rig.glbV10 || rig.glbCommencal || rig.glbCoop33 || rig.glbTyee || rig.glbCapra || rig.glbMetaSx || rig.glbCoop || rig.glbTrickshot || rig.glbCityOne || rig.glbMonster || rig.glbHabit3 || rig.glbNomad || rig.glbGrimDonut || rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;
    if (_anyGlb && this._v10GlbScene && this._isV10Fox40Fork(rig.forkSpec) && !(_anyGlb === rig.glbV10 && rig.forkSpec.id === 'fox40') && !(_anyGlb.isCustomFork && _anyGlb.swapFork && _anyGlb.swapFork.isV10Fox40)) {
      if (_anyGlb.swapFork && _anyGlb.swapFork.group && _anyGlb.swapFork.group.parent) {
        _anyGlb.swapFork.group.parent.remove(_anyGlb.swapFork.group);
      }
      const htLenW = Math.hypot((_anyGlb.htBotWX || 0) - (_anyGlb.htTopWX || 0), (_anyGlb.htBotWY || 0) - (_anyGlb.htTopWY || 0)) || 0.145;
      const wheelR = (b && b.front) ? b.front.radius * S : 0.40;
      _anyGlb.swapFork = this._createV10Fox40Parts(rig.forkSpec, wheelR, rig.modelKey, _anyGlb.glbRoot, htLenW);
      _anyGlb.isCustomFork = true;
      if (_anyGlb.glbStockForkUpper) _anyGlb.glbStockForkUpper.visible = false;
      if (_anyGlb.glbForkLowers) _anyGlb.glbForkLowers.visible = false;
    }
    if (_anyGlb) {
      if (_anyGlb.glbCrank) _anyGlb.glbCrank.visible = !hideCranks;
      if (!_anyGlb._chainMeshes && _anyGlb.glbRoot) {
        _anyGlb._chainMeshes = [];
        _anyGlb.glbRoot.traverse((obj) => {
          if (obj.isMesh) {
            const mn = String((obj.userData && obj.userData.glbMatName) || (obj.material && obj.material.name) || '');
            if (mn === 'M_Chain' || mn === 'Chain_Silver' || /(^|_)chain($|_|\s)/i.test(mn)) {
              _anyGlb._chainMeshes.push(obj);
            }
          }
        });
      }
      if (_anyGlb._chainMeshes) {
        for (let ci = 0; ci < _anyGlb._chainMeshes.length; ci++) {
          _anyGlb._chainMeshes[ci].visible = !hideCranks;
        }
      }
    }
    if (rig.crankGroup) rig.crankGroup.visible = !hideCranks;
    if (rig.dyn && rig.dyn.chainTop) rig.dyn.chainTop.visible = !hideCranks;
    if (rig.dyn && rig.dyn.chainBot) rig.dyn.chainBot.visible = !hideCranks;
    const forkSlideM = (wbOpts && wbOpts.forkSlide) ? wbOpts.forkSlide * S : 0;
    const barLiftM = (wbOpts && wbOpts.barLift) ? wbOpts.barLift * S : 0;
    const wheelDropM = (wbOpts && wbOpts.wheelDrop) ? wbOpts.wheelDrop * S : 0;

    // -----------------------------------------------------------------------
    // 1. CO-OP DRT 3.3 GLB — TRUE CLOSED-LOOP 4-BAR HORST-LINK KINEMATICS!
    // -----------------------------------------------------------------------
    if (rig.glbCoop33) {
      const g = rig.glbCoop33;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      let fwX = null, fwY = null;

      // Cockpit visibility & lift (workbench bars removal)
      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-fux * barLiftM) / g.sFrame, (-fuy * barLiftM) / g.sFrame, 0);
      }

      // Front fork (custom 3D fork OR stock GLB RockShox 35)
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((fux * forkSlideM) / g.sFrame, (fuy * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          // Slide RockShox 35 lowers strictly along true stanchion axis across 100% usable stanchion travel!
          const uxF = g.forkDir.x, uyF = g.forkDir.y;
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // EXACT CLOSED-LOOP 4-BAR HORST-LINK SOLVER IN GLB SPACE (ZERO DISCONNECT!)
      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
      // Constrain rear axle cleanly onto the chainstay arc around mainPivot (with safe 4-bar extension bounds!)
      const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
      const axG = csClamped.axG;
      const csAngSafe = csClamped.csAng;
      // Exact circle-circle intersection for rocker-seatstay pivot!
      const rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, 1);
      const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

      if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
      }
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

      // Exact live shock rear eyelet rotated rigidly with RockerLink!
      const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
      const shRearLive = {
        x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
        y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
      };
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(
            g.swapShock,
            g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY,
            shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY,
            0.24, b, false
          );
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, g.forkDir.x, g.forkDir.y, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot), rrW = toW(rrLive), sfW = rig._lastShA, srW = rig._lastShB;
        const bolts = [
          { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
          { x: rpW.x, y: rpW.y, w: 0.096, r: 0.016, role: 'rocker' },
          { x: rrW.x, y: rrW.y, w: 0.094, r: 0.015, role: 'ss' },
          { x: sfW.x, y: sfW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: srW.x, y: srW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
          { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
          { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 2. PROPAIN TYEE 6 AL GLB — TRUE CLOSED-LOOP PRO10 FLOATING KINEMATICS!
    // -----------------------------------------------------------------------
    if (rig.glbTyee) {
      const g = rig.glbTyee;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-fux * barLiftM) / g.sFrame, (-fuy * barLiftM) / g.sFrame, 0);
      }

      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((fux * forkSlideM) / g.sFrame, (fuy * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          // Slide ZEB red lowers strictly along true stanchion axis across full 100% stanchion travel!
          const uxF = g.forkDir.x, uyF = g.forkDir.y;
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // EXACT CLOSED-LOOP PRO10 FLOATING SHOCK SOLVER IN GLB SPACE (160MM PHYSICAL STROKE!)
      const rComp = Math.max(0, Math.min(1, b.rear.compressionPct || 0));
      const dLow = -rComp * 0.36;
      const cL = Math.cos(dLow), sL = Math.sin(dLow);
      const lowStayLive = {
        x: g.lowFramePivot.x + g.lowStayRelX * cL - g.lowStayRelY * sL,
        y: g.lowFramePivot.y + g.lowStayRelX * sL + g.lowStayRelY * cL
      };
      const shBotLive = {
        x: g.lowFramePivot.x + g.shBotRelX * cL - g.shBotRelY * sL,
        y: g.lowFramePivot.y + g.shBotRelX * sL + g.shBotRelY * cL
      };

      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - lowStayLive.y, rGX - lowStayLive.x);
      const axG = {
        x: lowStayLive.x + Math.cos(csAngLive) * g.L_cs,
        y: lowStayLive.y + Math.sin(csAngLive) * g.L_cs
      };

      const upStayLive = this._solveCircle2D(g.upFramePivot, g.L_up, axG, g.L_ss, 1);
      const dUp = Math.atan2(upStayLive.y - g.upFramePivot.y, upStayLive.x - g.upFramePivot.x) - g.restUpAng;
      const cU = Math.cos(dUp), sU = Math.sin(dUp);
      const shTopLive = {
        x: g.upFramePivot.x + g.shTopRelX * cU - g.shTopRelY * sU,
        y: g.upFramePivot.y + g.shTopRelX * sU + g.shTopRelY * cU
      };

      if (g.glbLowerLink) g.glbLowerLink.rotation.z = dLow;
      if (g.glbUpperRocker) g.glbUpperRocker.rotation.z = dUp;
      if (g.glbChainstays) {
        g.glbChainstays.position.set(lowStayLive.x, lowStayLive.y, 0);
        g.glbChainstays.rotation.z = csAngLive - g.restCsAng;
      }
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(upStayLive.y - axG.y, upStayLive.x - axG.x) - g.restSsAng;
      }

      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(
            g.swapShock,
            shTopLive.x * g.sFrame + g.offX, shTopLive.y * g.sFrame + g.offY,
            shBotLive.x * g.sFrame + g.offX, shBotLive.y * g.sFrame + g.offY,
            0.23, b, false
          );
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.position.set(shTopLive.x, shTopLive.y, 0);
          g.glbShockBody.rotation.z = Math.atan2(shBotLive.y - shTopLive.y, shBotLive.x - shTopLive.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shBotLive.x, shBotLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(shTopLive.y - shBotLive.y, shTopLive.x - shBotLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: shTopLive.x * g.sFrame + g.offX, y: shTopLive.y * g.sFrame + g.offY };
      rig._lastShB = { x: shBotLive.x * g.sFrame + g.offX, y: shBotLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, g.forkDir.x, g.forkDir.y, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const lfW = toW(g.lowFramePivot), lsW = toW(lowStayLive), ufW = toW(g.upFramePivot), usW = toW(upStayLive);
        const stW = rig._lastShA, sbW = rig._lastShB;
        const bolts = [
          { x: lfW.x, y: lfW.y, w: 0.104, r: 0.017, role: 'lower' },
          { x: lsW.x, y: lsW.y, w: 0.102, r: 0.016, role: 'cs' },
          { x: ufW.x, y: ufW.y, w: 0.098, r: 0.016, role: 'rocker' },
          { x: usW.x, y: usW.y, w: 0.098, r: 0.015, role: 'ss' },
          { x: stW.x, y: stW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: sbW.x, y: sbW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: lsW.x, ay: lsW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: usW.x, by: usW.y, role: 'ss' },
          { ax: ufW.x, ay: ufW.y, bx: usW.x, by: usW.y, role: 'rocker' },
          { ax: ufW.x, ay: ufW.y, bx: stW.x, by: stW.y, role: 'rocker' },
          { ax: usW.x, ay: usW.y, bx: stW.x, by: stW.y, role: 'rocker' },
          { ax: lfW.x, ay: lfW.y, bx: lsW.x, by: lsW.y, role: 'lower' },
          { ax: lfW.x, ay: lfW.y, bx: sbW.x, by: sbW.y, role: 'lower' },
          { ax: lsW.x, ay: lsW.y, bx: sbW.x, by: sbW.y, role: 'lower' },
          { ax: stW.x, ay: stW.y, bx: sbW.x, by: sbW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 2B. YT CAPRA UNCAGED GLB — TRUE CLOSED-LOOP 4-BAR V4L KINEMATICS!
    // -----------------------------------------------------------------------
    if (rig.glbCapra) {
      const g = rig.glbCapra;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      let fwX = null, fwY = null;

      // Strictly coaxial telescoping along exact GLB headtube/fork axis g.forkDir!
      const uxF = g.forkDir.x, uyF = g.forkDir.y;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }

      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // EXACT CLOSED-LOOP 4-BAR V4L SOLVER (MONOTONIC 0-100% COIL COMPRESSION, ZERO DISCONNECT!)
      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
      const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
      const axG = csClamped.axG;
      const csAngSafe = csClamped.csAng;
      const rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, -1);
      const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

      if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
      }
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

      const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
      const shRearLive = {
        x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
        y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
      };
      const liveShAng = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x);
      const liveShLen = Math.hypot(shRearLive.x - g.shockFront.x, shRearLive.y - g.shockFront.y);

      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockCoilAxis) g.glbShockCoilAxis.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(
            g.swapShock,
            g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY,
            shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY,
            0.28, b, false
          );
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = liveShAng - g.restShBodyAng;
        }
        if (g.glbShockCoilAxis) {
          g.glbShockCoilAxis.visible = !hideShock;
          g.glbShockCoilAxis.position.set(
            g.shockFront.x + Math.cos(liveShAng) * g.shUpperOff,
            g.shockFront.y + Math.sin(liveShAng) * g.shUpperOff,
            0
          );
          g.glbShockCoilAxis.rotation.z = liveShAng;
          const liveCoilLen = Math.max(0.04, liveShLen - g.shUpperOff - g.shYokeLen);
          g.glbShockCoilAxis.scale.set(Math.max(0.42, Math.min(1.05, liveCoilLen / g.restCoilLen)), 1, 1);
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot), rrW = toW(rrLive), sfW = rig._lastShA, srW = rig._lastShB;
        const bolts = [
          { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
          { x: rpW.x, y: rpW.y, w: 0.098, r: 0.016, role: 'rocker' },
          { x: rrW.x, y: rrW.y, w: 0.096, r: 0.016, role: 'ss' },
          { x: sfW.x, y: sfW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: srW.x, y: srW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
          { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
          { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 2C. COMMENCAL META SX V5 GLB — TRUE CLOSED-LOOP VCS 4-BAR KINEMATICS!
    // -----------------------------------------------------------------------
    if (rig.glbMetaSx) {
      const g = rig.glbMetaSx;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }

      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // EXACT CLOSED-LOOP VCS (VIRTUAL CONTACT SYSTEM) 4-BAR DUAL-SHORT-LINK SOLVER!
      // Lower black CNC short link (loFrame->loRear) + Upper black CNC rocker (upFrame->upRear + shock clevis)
      // carry the one-piece rigid welded rear triangle (loRear->upRear upright + kinked chainstay + seatstay -> rAxle)!
      const rGY = (rWY - g.offY) / g.sFrame;
      const evalVcs = (dLo) => {
        const ang = g.restLoAng + dLo;
        const loR = { x: g.loFrame.x + Math.cos(ang) * g.L_lo, y: g.loFrame.y + Math.sin(ang) * g.L_lo };
        const upR = this._solveCircle2D(g.upFrame, g.L_up, loR, g.L_rt, -1);
        let dUp = Math.atan2(upR.y - g.upFrame.y, upR.x - g.upFrame.x) - g.restUpAng;
        if (dUp > Math.PI) dUp -= Math.PI * 2;
        if (dUp < -Math.PI) dUp += Math.PI * 2;
        let dRt = Math.atan2(upR.y - loR.y, upR.x - loR.x) - g.restRtAng;
        if (dRt > Math.PI) dRt -= Math.PI * 2;
        if (dRt < -Math.PI) dRt += Math.PI * 2;
        const cRt = Math.cos(dRt), sRt = Math.sin(dRt);
        const ax = { x: loR.x + g.axRelX * cRt - g.axRelY * sRt, y: loR.y + g.axRelX * sRt + g.axRelY * cRt };
        const cU = Math.cos(dUp), sU = Math.sin(dUp);
        const shR = { x: g.upFrame.x + g.shRelX * cU - g.shRelY * sU, y: g.upFrame.y + g.shRelX * sU + g.shRelY * cU };
        return { loR, upR, dUp, dRt, ax, shR };
      };
      let loAng = 0.10, hiAng = -0.87;
      if (rGY <= evalVcs(loAng).ax.y) {
        hiAng = loAng;
      } else if (rGY >= evalVcs(hiAng).ax.y) {
        loAng = hiAng;
      } else {
        for (let iter = 0; iter < 9; iter++) {
          const mid = (loAng + hiAng) * 0.5;
          if (evalVcs(mid).ax.y < rGY) loAng = mid;
          else hiAng = mid;
        }
      }
      const dLoLive = (loAng + hiAng) * 0.5;
      const vcs = evalVcs(dLoLive);
      const axG = vcs.ax;
      const shRearLive = vcs.shR;

      if (g.glbLowerLink) g.glbLowerLink.rotation.z = dLoLive;
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = vcs.dUp;
      if (g.glbChainstays) {
        g.glbChainstays.position.set(vcs.loR.x, vcs.loR.y, 0);
        g.glbChainstays.rotation.z = vcs.dRt;
      }
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(
            g.swapShock,
            g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY,
            shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY,
            0.27, b, false
          );
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const lfW = toW(g.loFrame), lrW = toW(vcs.loR), ufW = toW(g.upFrame), urW = toW(vcs.upR);
        const sfW = rig._lastShA, srW = rig._lastShB;
        const bolts = [
          { x: lfW.x, y: lfW.y, w: 0.088, r: 0.0155, role: 'lower' },
          { x: lrW.x, y: lrW.y, w: 0.112, r: 0.0175, role: 'cs' },
          { x: ufW.x, y: ufW.y, w: 0.086, r: 0.0165, role: 'rocker' },
          { x: urW.x, y: urW.y, w: 0.114, r: 0.0195, role: 'ss' },
          { x: sfW.x, y: sfW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: srW.x, y: srW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.184, r: 0.015, role: 'cs' }
        ];
        const links = [
          { ax: lfW.x, ay: lfW.y, bx: lrW.x, by: lrW.y, role: 'lower' },
          { ax: lrW.x, ay: lrW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: lrW.x, ay: lrW.y, bx: urW.x, by: urW.y, role: 'ss' },
          { ax: urW.x, ay: urW.y, bx: rwX, by: rwY, role: 'ss' },
          { ax: ufW.x, ay: ufW.y, bx: urW.x, by: urW.y, role: 'rocker' },
          { ax: ufW.x, ay: ufW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: urW.x, ay: urW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 2F. CO-OP CYCLES DRT 1.1, PROPAIN TRICKSHOT 2 & QLIFE CITYONE 2.0 GLB — RIGID HARDTAILS!
    // -----------------------------------------------------------------------
    if (rig.glbCoop || rig.glbTrickshot || rig.glbCityOne) {
      const g = rig.glbCoop || rig.glbTrickshot || rig.glbCityOne;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }

      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // Rigid hardtail rear wheel spins cleanly at fixed rear dropout!
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, g.restRX, g.restRY, b);
      {
        const bolts = [{ x: g.restRX, y: g.restRY, w: 0.156, r: 0.013, role: 'cs' }];
        const links = [
          { ax: g.bbWX, ay: g.bbWY, bx: g.restRX, by: g.restRY, role: 'cs' },
          { ax: g.saddleWX || (g.bbWX - 0.08), ay: (g.saddleWY || (g.bbWY + 0.45)) - 0.14, bx: g.restRX, by: g.restRY, role: 'ss' }
        ];
        if (!snapped && fwX !== null) {
          bolts.push({ x: fwX, y: fwY, w: 0.142, r: 0.013, role: 'fork' });
          links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        }
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 3. COMMENCAL SUPREME DH V5 GLB
    // -----------------------------------------------------------------------
    if (rig.glbCommencal) {
      const g = rig.glbCommencal;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-fux * barLiftM) / g.sFrame, (-fuy * barLiftM) / g.sFrame, 0);
      }

      let fwX = null, fwY = null;
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((fux * forkSlideM) / g.sFrame, (fuy * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          // Slide Commencal Supreme DH Fox 40 lowers strictly along true stanchion axis across full 100% stanchion travel!
          const uxF = g.forkDir.x, uyF = g.forkDir.y;
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // EXACT 6-BAR HVCS (HIGH VIRTUAL CONTACT SYSTEM) CLOSED-LOOP SOLVER!
      // Bisection-solves exact UpperRocker rotation dRk so rear axle height matches live physics rWY (<0.5mm!)
      // with authentic rearward high-virtual-contact axle path & pure vertical downward shock compression!
      const targetY = (rWY - g.offY) / g.sFrame;
      const evalHvcs = (dRk) => {
        const cR = Math.cos(dRk), sR = Math.sin(dRk);
        const rotUp = (p) => ({
          x: g.upF.x + (p.x - g.upF.x) * cR - (p.y - g.upF.y) * sR,
          y: g.upF.y + (p.x - g.upF.x) * sR + (p.y - g.upF.y) * cR
        });
        const ssF = rotUp(g.ssF0);
        const sub = rotUp(g.sub0);
        const shT = rotUp(g.shT0);
        const csF = this._solveCircle2D(g.loF, g.L_low, sub, g.L_vert, 1);
        const horst = this._solveCircle2D(csF, g.L_csHorst, ssF, g.L_ss, 1);
        const dCs = Math.atan2(horst.y - csF.y, horst.x - csF.x) - g.restCsHorstAng;
        const cC = Math.cos(dCs), sC = Math.sin(dCs);
        const axX = csF.x + (g.rAxle0.x - g.csF0.x) * cC - (g.rAxle0.y - g.csF0.y) * sC;
        const axY = csF.y + (g.rAxle0.x - g.csF0.x) * sC + (g.rAxle0.y - g.csF0.y) * cC;
        return { ssF, sub, shT, csF, horst, dCs, axX, axY };
      };
      let loAng = 0.24, hiAng = -1.14;
      if (targetY <= evalHvcs(loAng).axY) {
        hiAng = loAng;
      } else if (targetY >= evalHvcs(hiAng).axY) {
        loAng = hiAng;
      } else {
        for (let iter = 0; iter < 9; iter++) {
          const mid = (loAng + hiAng) * 0.5;
          if (evalHvcs(mid).axY < targetY) loAng = mid;
          else hiAng = mid;
        }
      }
      const dRk = (loAng + hiAng) * 0.5;
      const hv = evalHvcs(dRk);

      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRk;
      if (g.glbLowerLink) g.glbLowerLink.rotation.z = Math.atan2(hv.csF.y - g.loF.y, hv.csF.x - g.loF.x) - g.restLowAng;
      if (g.glbVerticalArm) {
        g.glbVerticalArm.position.set(hv.sub.x, hv.sub.y, 0);
        g.glbVerticalArm.rotation.z = Math.atan2(hv.csF.y - hv.sub.y, hv.csF.x - hv.sub.x) - g.restVertAng;
      }
      if (g.glbChainstays) {
        g.glbChainstays.position.set(hv.csF.x, hv.csF.y, 0);
        g.glbChainstays.rotation.z = hv.dCs;
      }
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(hv.horst.x, hv.horst.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(hv.ssF.y - hv.horst.y, hv.ssF.x - hv.horst.x) - g.restSsAng;
      }

      const shTopWX = hv.shT.x * g.sFrame + g.offX, shTopWY = hv.shT.y * g.sFrame + g.offY;
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, shTopWX, shTopWY, g.shBotWX, g.shBotWY, 0.25, b, !g.swapShock.isCoil);
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = Math.atan2(hv.shT.y - g.shB.y, hv.shT.x - g.shB.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(hv.shT.x, hv.shT.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shB.y - hv.shT.y, g.shB.x - hv.shT.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: shTopWX, y: shTopWY };
      rig._lastShB = { x: g.shBotWX, y: g.shBotWY };
      const rwX = hv.axX * g.sFrame + g.offX, rwY = hv.axY * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(hv.axY - g.bbCtr.y, hv.axX - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      // Dual-crown Commencal: allow subtle Moto Whip counter-steer only (zero barspin/tailwhip)
      this._applyGlbSteeringAndTailwhip(g, whipCounterSteer, 0, cX, cY, g.forkDir.x, g.forkDir.y, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const upW = toW(g.upF), ssW = toW(hv.ssF), subW = toW(hv.sub);
        const loW = toW(g.loF), csW = toW(hv.csF), hoW = toW(hv.horst);
        const bolts = [
          { x: upW.x, y: upW.y, w: 0.114, r: 0.019, role: 'rocker' },
          { x: ssW.x, y: ssW.y, w: 0.126, r: 0.018, role: 'ss' },
          { x: subW.x, y: subW.y, w: 0.104, r: 0.015, role: 'mx' },
          { x: loW.x, y: loW.y, w: 0.108, r: 0.016, role: 'lower' },
          { x: csW.x, y: csW.y, w: 0.126, r: 0.017, role: 'cs' },
          { x: hoW.x, y: hoW.y, w: 0.228, r: 0.015, role: 'ss' },
          { x: shTopWX, y: shTopWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: g.shBotWX, y: g.shBotWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.218, r: 0.015, role: 'cs' }
        ];
        const links = [
          { ax: csW.x, ay: csW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: hoW.x, by: hoW.y, role: 'cs' },
          { ax: hoW.x, ay: hoW.y, bx: ssW.x, by: ssW.y, role: 'ss' },
          { ax: upW.x, ay: upW.y, bx: ssW.x, by: ssW.y, role: 'rocker' },
          { ax: upW.x, ay: upW.y, bx: subW.x, by: subW.y, role: 'rocker' },
          { ax: ssW.x, ay: ssW.y, bx: subW.x, by: subW.y, role: 'rocker' },
          { ax: upW.x, ay: upW.y, bx: shTopWX, by: shTopWY, role: 'rocker' },
          { ax: subW.x, ay: subW.y, bx: csW.x, by: csW.y, role: 'mx' },
          { ax: loW.x, ay: loW.y, bx: csW.x, by: csW.y, role: 'lower' },
          { ax: shTopWX, ay: shTopWY, bx: g.shBotWX, by: g.shBotWY, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, false);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4A. MONSTER 400 GLB — TRUE CLOSED-LOOP 4-BAR HORST-LINK + 380MM COIL!
    // -----------------------------------------------------------------------
    if (rig.glbMonster) {
      const g = rig.glbMonster;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
      const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
      const axG = csClamped.axG;
      const csAngSafe = csClamped.csAng;
      const rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, -1);
      const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

      if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
      }
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

      const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
      const shRearLive = {
        x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
        y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
      };
      const liveShAng = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x);
      const liveShLen = Math.hypot(shRearLive.x - g.shockFront.x, shRearLive.y - g.shockFront.y);

      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockCoilAxis) g.glbShockCoilAxis.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY, shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY, 0.36, b, false);
        }
      } else {
        if (g.glbShockBody) { g.glbShockBody.visible = !hideShock; g.glbShockBody.rotation.z = liveShAng - g.restShBodyAng; }
        if (g.glbShockCoilAxis) {
          g.glbShockCoilAxis.visible = !hideShock;
          g.glbShockCoilAxis.position.set(g.shockFront.x + Math.cos(liveShAng) * g.shUpperOff, g.shockFront.y + Math.sin(liveShAng) * g.shUpperOff, 0);
          g.glbShockCoilAxis.rotation.z = liveShAng;
          const liveCoilLen = Math.max(0.05, liveShLen - g.shUpperOff - g.shYokeLen);
          g.glbShockCoilAxis.scale.set(Math.max(0.40, Math.min(1.06, liveCoilLen / g.restCoilLen)), 1, 1);
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot), rrW = toW(rrLive), sfW = rig._lastShA, srW = rig._lastShB;
        const bolts = [
          { x: mpW.x, y: mpW.y, w: 0.114, r: 0.019, role: 'cs' },
          { x: rpW.x, y: rpW.y, w: 0.106, r: 0.018, role: 'rocker' },
          { x: rrW.x, y: rrW.y, w: 0.104, r: 0.017, role: 'ss' },
          { x: sfW.x, y: sfW.y, w: 0.074, r: 0.014, role: 'shock' },
          { x: srW.x, y: srW.y, w: 0.074, r: 0.014, role: 'shock' },
          { x: rwX, y: rwY, w: 0.168, r: 0.015, role: 'cs' }
        ];
        const links = [
          { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
          { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
          { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4B. CANNONDALE HABIT 3 (2025) GLB — TRUE CLOSED-LOOP 4-BAR HORST-LINK!
    // -----------------------------------------------------------------------
    if (rig.glbHabit3) {
      const g = rig.glbHabit3;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
      const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
      const axG = csClamped.axG;
      const csAngSafe = csClamped.csAng;
      const rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, -1);
      const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

      if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
      }
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

      const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
      const shRearLive = {
        x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
        y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
      };
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY, shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY, 0.24, b, false);
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot), rrW = toW(rrLive), sfW = rig._lastShA, srW = rig._lastShB;
        const bolts = [
          { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
          { x: rpW.x, y: rpW.y, w: 0.098, r: 0.016, role: 'rocker' },
          { x: rrW.x, y: rrW.y, w: 0.096, r: 0.015, role: 'ss' },
          { x: sfW.x, y: sfW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: srW.x, y: srW.y, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
          { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
          { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'rocker' },
          { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4C. SANTA CRUZ NOMAD MX GLB — TRUE COUNTER-ROTATING 4-BAR LOWER-LINK VPP!
    // -----------------------------------------------------------------------
    if (rig.glbNomad) {
      const g = rig.glbNomad;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // TRUE COUNTER-ROTATING 4-BAR SANTA CRUZ LOWER-LINK VPP SOLVER!
      // Bisection-solves exact lower bellcrank CW rotation dLo so rigid RearTriangle axle matches live rWY (<0.5mm!)
      const targetY = (rWY - g.offY) / g.sFrame;
      const evalVpp = (dLoTry) => {
        const cL = Math.cos(dLoTry), sL = Math.sin(dLoTry);
        const loS = {
          x: g.loFrame.x + (g.loSwing0.x - g.loFrame.x) * cL - (g.loSwing0.y - g.loFrame.y) * sL,
          y: g.loFrame.y + (g.loSwing0.x - g.loFrame.x) * sL + (g.loSwing0.y - g.loFrame.y) * cL
        };
        const upS = this._solveCircle2D(g.upFrame, g.vppLenUp, loS, g.vppLenCoupler, 1);
        const dSwTry = Math.atan2(upS.y - loS.y, upS.x - loS.x) - g.vppAngCoupler0;
        const cS = Math.cos(dSwTry), sS = Math.sin(dSwTry);
        const axX = loS.x + (g.rAxle0.x - g.loSwing0.x) * cS - (g.rAxle0.y - g.loSwing0.y) * sS;
        const axY = loS.y + (g.rAxle0.x - g.loSwing0.x) * sS + (g.rAxle0.y - g.loSwing0.y) * cS;
        return { loS, upS, dSwTry, axX, axY };
      };
      let loAng = 0.48, hiAng = -1.32;
      while (loAng > 0.0) {
        const cL = Math.cos(loAng), sL = Math.sin(loAng);
        const lx = g.loFrame.x + (g.loSwing0.x - g.loFrame.x) * cL - (g.loSwing0.y - g.loFrame.y) * sL;
        const ly = g.loFrame.y + (g.loSwing0.x - g.loFrame.x) * sL + (g.loSwing0.y - g.loFrame.y) * cL;
        if (Math.hypot(lx - g.upFrame.x, ly - g.upFrame.y) < g.vppLenUp + g.vppLenCoupler - 0.004) break;
        loAng -= 0.06;
      }
      if (targetY <= evalVpp(loAng).axY) {
        hiAng = loAng;
      } else {
        for (let iter = 0; iter < 9; iter++) {
          const mid = (loAng + hiAng) * 0.5;
          if (evalVpp(mid).axY < targetY) loAng = mid;
          else hiAng = mid;
        }
      }
      const dLo = (loAng + hiAng) * 0.5;
      const solved = evalVpp(dLo);
      const loSwingLive = solved.loS;
      const upSwingLive = solved.upS;
      const dSw = solved.dSwTry;
      const cosLo = Math.cos(dLo), sinLo = Math.sin(dLo);
      const shBotLive = {
        x: g.loFrame.x + (g.shBot0.x - g.loFrame.x) * cosLo - (g.shBot0.y - g.loFrame.y) * sinLo,
        y: g.loFrame.y + (g.shBot0.x - g.loFrame.x) * sinLo + (g.shBot0.y - g.loFrame.y) * cosLo
      };
      const dUp = Math.atan2(upSwingLive.y - g.upFrame.y, upSwingLive.x - g.upFrame.x) - g.vppAngUp0;

      if (g.glbLowerVpp) g.glbLowerVpp.rotation.z = dLo;
      if (g.glbUpperVpp) g.glbUpperVpp.rotation.z = dUp;
      if (g.glbRearTriangle) {
        g.glbRearTriangle.position.set(loSwingLive.x, loSwingLive.y, 0);
        g.glbRearTriangle.rotation.z = dSw;
      }

      const shBotWX = shBotLive.x * g.sFrame + g.offX;
      const shBotWY = shBotLive.y * g.sFrame + g.offY;
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, g.shTopWX, g.shTopWY, shBotWX, shBotWY, 0.22, b, false);
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = Math.atan2(shBotLive.y - g.shTop.y, shBotLive.x - g.shTop.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shBotLive.x, shBotLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shTop.y - shBotLive.y, g.shTop.x - shBotLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shTopWX, y: g.shTopWY };
      rig._lastShB = { x: shBotWX, y: shBotWY };
      const rwX = solved.axX * g.sFrame + g.offX, rwY = solved.axY * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(solved.axY - g.bbCtr.y, solved.axX - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const lfW = toW(g.loFrame), lsW = toW(loSwingLive), ufW = toW(g.upFrame), usW = toW(upSwingLive);
        const bolts = [
          { x: lfW.x, y: lfW.y, w: 0.108, r: 0.017, role: 'lower' },
          { x: lsW.x, y: lsW.y, w: 0.108, r: 0.016, role: 'cs' },
          { x: ufW.x, y: ufW.y, w: 0.102, r: 0.016, role: 'rocker' },
          { x: usW.x, y: usW.y, w: 0.100, r: 0.015, role: 'ss' },
          { x: g.shTopWX, y: g.shTopWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: shBotWX, y: shBotWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: lsW.x, ay: lsW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: usW.x, by: usW.y, role: 'ss' },
          { ax: lsW.x, ay: lsW.y, bx: usW.x, by: usW.y, role: 'mx' },
          { ax: ufW.x, ay: ufW.y, bx: usW.x, by: usW.y, role: 'rocker' },
          { ax: lfW.x, ay: lfW.y, bx: lsW.x, by: lsW.y, role: 'lower' },
          { ax: lfW.x, ay: lfW.y, bx: shBotWX, by: shBotWY, role: 'lower' },
          { ax: lsW.x, ay: lsW.y, bx: shBotWX, by: shBotWY, role: 'lower' },
          { ax: g.shTopWX, ay: g.shTopWY, bx: shBotWX, by: shBotWY, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4D. PINKBIKE GRIM DONUT V2 GLB — 57° SUPER-SLACK 4-BAR VERTICAL FLOAT X2!
    // -----------------------------------------------------------------------
    if (rig.glbGrimDonut) {
      const g = rig.glbGrimDonut;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      // Closed-loop 4-bar rocker driving vertical Float X2 shock (upper air can moves with RockerLink, lower Kashima shaft pivots at fixed shockBot!)
      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
      const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
      const axG = csClamped.axG;
      const csAngSafe = csClamped.csAng;
      const rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, -1);
      const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

      if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
      if (g.glbSeatstays) {
        g.glbSeatstays.position.set(axG.x, axG.y, 0);
        g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
      }
      if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

      const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
      const shTopLive = {
        x: g.rockerPivot.x + g.shTopRelX * cR - g.shTopRelY * sR,
        y: g.rockerPivot.y + g.shTopRelX * sR + g.shTopRelY * cR
      };
      const shTopWX = shTopLive.x * g.sFrame + g.offX;
      const shTopWY = shTopLive.y * g.sFrame + g.offY;
      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, shTopWX, shTopWY, g.shBotWX, g.shBotWY, 0.23, b, false);
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.position.set(shTopLive.x, shTopLive.y, 0);
          g.glbShockBody.rotation.z = Math.atan2(g.shockBot.y - shTopLive.y, g.shockBot.x - shTopLive.x) - g.restShBodyAng;
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.rotation.z = Math.atan2(shTopLive.y - g.shockBot.y, shTopLive.x - g.shockBot.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: shTopWX, y: shTopWY };
      rig._lastShB = { x: g.shBotWX, y: g.shBotWY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, steerAng, tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot), rrW = toW(rrLive);
        const bolts = [
          { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
          { x: rpW.x, y: rpW.y, w: 0.098, r: 0.016, role: 'rocker' },
          { x: rrW.x, y: rrW.y, w: 0.096, r: 0.015, role: 'ss' },
          { x: shTopWX, y: shTopWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: g.shBotWX, y: g.shBotWY, w: 0.068, r: 0.013, role: 'shock' },
          { x: rwX, y: rwY, w: 0.158, r: 0.014, role: 'cs' }
        ];
        const links = [
          { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
          { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
          { ax: rpW.x, ay: rpW.y, bx: shTopWX, by: shTopWY, role: 'rocker' },
          { ax: rrW.x, ay: rrW.y, bx: shTopWX, by: shTopWY, role: 'rocker' },
          { ax: shTopWX, ay: shTopWY, bx: g.shBotWX, by: g.shBotWY, role: 'shock' }
        ];
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4E. CANYON SENDER CFR (6-BAR MX-LINK!) / CANYON TORQUE CF 7 / YT TUES CORE 4 / SPECIALIZED STATUS 2 170 GLBs
    // -----------------------------------------------------------------------
    if (rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11) {
      const g = rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;
      const isDualBike = !!(rig.glbSender || rig.glbTues || rig.glbDemo11);
      const isSender6Bar = !!(rig.glbSender && g.glbMxLink && g.glbLowerLink);
      const isDemo116Bar = !!(rig.glbDemo11 && g.glbPushLink && g.glbLowerLink);
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const rWX = rearL.x * S, rWY = -rearL.y * S;
      const uxF = g.forkDir.x, uyF = g.forkDir.y;
      let fwX = null, fwY = null;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-uxF * barLiftM) / g.sFrame, (-uyF * barLiftM) / g.sFrame, 0);
      }
      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        fwX = sw.fwX; fwY = sw.fwY;
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((uxF * forkSlideM) / g.sFrame, (uyF * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        if (g.glbForkLowers) g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          if (g.glbForkLowers) {
            g.glbForkLowers.position.set(
              g.forkLowersRest.x + (uxF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.y + (uyF * (dAlong + forkSlideM)) / g.sFrame,
              g.forkLowersRest.z
            );
          }
          fwX = g.restFX + uxF * (dAlong + forkSlideM);
          fwY = g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM;
        }
      }

      const rGX = (rWX - g.offX) / g.sFrame;
      const rGY = (rWY - g.offY) / g.sFrame;
      const isTorque4Bar = !!(rig.glbTorque && g.horstPivot);
      const isStatus2Fsr = !!(rig.glbStatus2 && g.horstPivot);
      let axG = null, rrLive = null, hpLive = null, shRearLive = null, mxBotLive = null;
      let d11 = null;

      if (isDemo116Bar) {
        // EXACT S-WORKS DEMO 11 6-BAR HIGH-PIVOT PULL-LINK BELLCRANK SOLVER!
        const evalD11 = (dCs) => {
          const ang = g.restCsAng + dCs;
          const hp = { x: g.mainPivot.x + Math.cos(ang) * g.L_cs, y: g.mainPivot.y + Math.sin(ang) * g.L_cs };
          const upR = this._solveCircle2D(g.upFrame, g.L_rk, hp, g.L_ss, -1);
          const dSs = Math.atan2(upR.y - hp.y, upR.x - hp.x) - g.restSsAng;
          const cS = Math.cos(dSs), sS = Math.sin(dSs);
          const ax = { x: hp.x + g.axRelX * cS - g.axRelY * sS, y: hp.y + g.axRelX * sS + g.axRelY * cS };
          const cC = Math.cos(dCs), sC = Math.sin(dCs);
          const csP = { x: g.mainPivot.x + g.cpRelX * cC - g.cpRelY * sC, y: g.mainPivot.y + g.cpRelX * sC + g.cpRelY * cC };
          const bFr = this._solveCircle2D(g.bellFrame, g.L_bFr, csP, g.L_push, 1);
          let dBell = Math.atan2(bFr.y - g.bellFrame.y, bFr.x - g.bellFrame.x) - g.restBellAng;
          if (dBell > Math.PI) dBell -= Math.PI * 2;
          if (dBell < -Math.PI) dBell += Math.PI * 2;
          const cB = Math.cos(dBell), sB = Math.sin(dBell);
          const shR = { x: g.bellFrame.x + g.srRelX * cB - g.srRelY * sB, y: g.bellFrame.y + g.srRelX * sB + g.srRelY * cB };
          return { hp, upR, dSs, ax, csP, bFr, dBell, shR };
        };
        let loCs = 0.08, hiCs = -0.52;
        if (rGY <= evalD11(loCs).ax.y) hiCs = loCs;
        else if (rGY >= evalD11(hiCs).ax.y) loCs = hiCs;
        else {
          for (let iter = 0; iter < 9; iter++) {
            const mid = (loCs + hiCs) * 0.5;
            if (evalD11(mid).ax.y < rGY) loCs = mid;
            else hiCs = mid;
          }
        }
        const dCsLive = (loCs + hiCs) * 0.5;
        d11 = evalD11(dCsLive);
        axG = d11.ax; rrLive = d11.upR; hpLive = d11.hp; shRearLive = d11.shR;
        if (g.glbChainstays) g.glbChainstays.rotation.z = dCsLive;
        if (g.glbSeatstays) {
          g.glbSeatstays.position.set(hpLive.x, hpLive.y, 0);
          g.glbSeatstays.rotation.z = d11.dSs;
        }
        if (g.glbRockerLink) {
          let dRk = Math.atan2(rrLive.y - g.upFrame.y, rrLive.x - g.upFrame.x) - g.restRkAng;
          if (dRk > Math.PI) dRk -= Math.PI * 2;
          if (dRk < -Math.PI) dRk += Math.PI * 2;
          g.glbRockerLink.rotation.z = dRk;
        }
        if (g.glbPushLink) {
          g.glbPushLink.position.set(d11.csP.x, d11.csP.y, 0);
          g.glbPushLink.rotation.z = Math.atan2(d11.bFr.y - d11.csP.y, d11.bFr.x - d11.csP.x) - g.restPushAng;
        }
        if (g.glbLowerLink) g.glbLowerLink.rotation.z = d11.dBell;
      } else if (isStatus2Fsr) {
        // EXACT SPECIALIZED STATUS 2 170 4-BAR FSR HORST-LINK SOLVER!
        // Chainstay swings mainPivot->horstPivot; Seatstay carries rigid Rear Axle; FSR Rocker drives Fox DHX Coil!
        const evalFsr = (dCs) => {
          const ang = g.restCsAng + dCs;
          const hp = { x: g.mainPivot.x + Math.cos(ang) * g.L_cs, y: g.mainPivot.y + Math.sin(ang) * g.L_cs };
          const rr = this._solveCircle2D(g.rockerPivot, g.L_rocker, hp, g.L_ss, -1);
          const dSs = Math.atan2(rr.y - hp.y, rr.x - hp.x) - g.restSsAng;
          const cS = Math.cos(dSs), sS = Math.sin(dSs);
          const ax = { x: hp.x + g.axRelX * cS - g.axRelY * sS, y: hp.y + g.axRelX * sS + g.axRelY * cS };
          return { hp, rr, dSs, ax };
        };
        let loCs = 0.08, hiCs = -0.50;
        if (rGY <= evalFsr(loCs).ax.y) {
          hiCs = loCs;
        } else if (rGY >= evalFsr(hiCs).ax.y) {
          loCs = hiCs;
        } else {
          for (let iter = 0; iter < 9; iter++) {
            const mid = (loCs + hiCs) * 0.5;
            if (evalFsr(mid).ax.y < rGY) loCs = mid;
            else hiCs = mid;
          }
        }
        const dCsLive = (loCs + hiCs) * 0.5;
        const fsr = evalFsr(dCsLive);
        axG = fsr.ax; rrLive = fsr.rr; hpLive = fsr.hp;
        let dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;
        if (dRocker > Math.PI) dRocker -= Math.PI * 2;
        if (dRocker < -Math.PI) dRocker += Math.PI * 2;
        const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
        shRearLive = {
          x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
          y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
        };
        if (g.glbChainstays) g.glbChainstays.rotation.z = dCsLive;
        if (g.glbSeatstays) {
          g.glbSeatstays.position.set(hpLive.x, hpLive.y, 0);
          g.glbSeatstays.rotation.z = fsr.dSs;
        }
        if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;
      } else if (isTorque4Bar) {
        // EXACT CANYON TORQUE TRIPLE-PHASE 4-BAR HORST-LINK + SEATSTAY SHOCK-EXTENSION SOLVER!
        // Chainstay swings mainPivot->horstPivot; Seatstay carries both Rear Axle & forward LO/HI flip-chip shock yoke;
        // Rocker Link wraps front of seat tube (20 Nm) up-rear to seatstay pivot (matte black cap).
        const evalTorque = (dCs) => {
          const ang = g.restCsAng + dCs;
          const hp = { x: g.mainPivot.x + Math.cos(ang) * g.L_cs, y: g.mainPivot.y + Math.sin(ang) * g.L_cs };
          const rr = this._solveCircle2D(g.rockerPivot, g.L_rocker, hp, g.L_ss, -1);
          const dSs = Math.atan2(rr.y - hp.y, rr.x - hp.x) - g.restSsAng;
          const cS = Math.cos(dSs), sS = Math.sin(dSs);
          const ax = { x: hp.x + g.axRelX * cS - g.axRelY * sS, y: hp.y + g.axRelX * sS + g.axRelY * cS };
          const shR = { x: hp.x + g.ssShRelX * cS - g.ssShRelY * sS, y: hp.y + g.ssShRelX * sS + g.ssShRelY * cS };
          return { hp, rr, dSs, ax, shR };
        };
        let loCs = 0.08, hiCs = -0.48;
        if (rGY <= evalTorque(loCs).ax.y) {
          hiCs = loCs;
        } else if (rGY >= evalTorque(hiCs).ax.y) {
          loCs = hiCs;
        } else {
          for (let iter = 0; iter < 9; iter++) {
            const mid = (loCs + hiCs) * 0.5;
            if (evalTorque(mid).ax.y < rGY) loCs = mid;
            else hiCs = mid;
          }
        }
        const dCsLive = (loCs + hiCs) * 0.5;
        const tq = evalTorque(dCsLive);
        axG = tq.ax;
        rrLive = tq.rr;
        hpLive = tq.hp;
        shRearLive = tq.shR;
        let dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;
        if (dRocker > Math.PI) dRocker -= Math.PI * 2;
        if (dRocker < -Math.PI) dRocker += Math.PI * 2;

        if (g.glbChainstays) g.glbChainstays.rotation.z = dCsLive;
        if (g.glbSeatstays) {
          g.glbSeatstays.position.set(hpLive.x, hpLive.y, 0);
          g.glbSeatstays.rotation.z = tq.dSs;
        }
        if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;
      } else {
        const csAngLive = Math.atan2(rGY - g.mainPivot.y, rGX - g.mainPivot.x);
        const csClamped = this._clamp4BarAxle(g.mainPivot, g.L_cs, g.rockerPivot, g.L_rocker, g.L_ss, csAngLive);
        axG = csClamped.axG;
        const csAngSafe = csClamped.csAng;
        rrLive = this._solveCircle2D(g.rockerPivot, g.L_rocker, axG, g.L_ss, -1);
        const dRocker = Math.atan2(rrLive.y - g.rockerPivot.y, rrLive.x - g.rockerPivot.x) - g.restRockerAng;

        if (g.glbChainstays) g.glbChainstays.rotation.z = csAngSafe - g.restCsAng;
        if (g.glbSeatstays) {
          g.glbSeatstays.position.set(axG.x, axG.y, 0);
          g.glbSeatstays.rotation.z = Math.atan2(rrLive.y - axG.y, rrLive.x - axG.x) - g.restSsAng;
        }
        if (g.glbRockerLink) g.glbRockerLink.rotation.z = dRocker;

        if (isSender6Bar) {
          // EXACT 6-BAR CANYON SENDER MX-LINK SOLVER!
          // RockerLink lifts vertical MxLink -> swings LowerLink bellcrank CW around lowerPivot -> compresses DHX2 through split seat tube!
          mxBotLive = this._solveCircle2D(g.lowerPivot, g.L_low, rrLive, g.L_mx, 1);
          let dLower = Math.atan2(mxBotLive.y - g.lowerPivot.y, mxBotLive.x - g.lowerPivot.x) - g.restLowerAng;
          if (dLower > Math.PI) dLower -= Math.PI * 2;
          if (dLower < -Math.PI) dLower += Math.PI * 2;
          const mxAngLive = Math.atan2(mxBotLive.y - rrLive.y, mxBotLive.x - rrLive.x);
          g.glbMxLink.position.set(rrLive.x, rrLive.y, 0);
          g.glbMxLink.rotation.z = mxAngLive - g.restMxAng;
          g.glbLowerLink.rotation.z = dLower;
          const cL = Math.cos(dLower), sL = Math.sin(dLower);
          shRearLive = {
            x: g.lowerPivot.x + g.lowShRelX * cL - g.lowShRelY * sL,
            y: g.lowerPivot.y + g.lowShRelX * sL + g.lowShRelY * cL
          };
        } else {
          const cR = Math.cos(dRocker), sR = Math.sin(dRocker);
          shRearLive = {
            x: g.rockerPivot.x + g.shRelX * cR - g.shRelY * sR,
            y: g.rockerPivot.y + g.shRelX * sR + g.shRelY * cR
          };
        }
      }
      const liveShAng = Math.atan2(shRearLive.y - g.shockFront.y, shRearLive.x - g.shockFront.x);
      const liveShLen = Math.hypot(shRearLive.x - g.shockFront.x, shRearLive.y - g.shockFront.y);

      if (g.isCustomShock && g.swapShock) {
        if (g.glbShockBody) g.glbShockBody.visible = false;
        if (g.glbShockCoilAxis) g.glbShockCoilAxis.visible = false;
        if (g.glbShockShaft) g.glbShockShaft.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, g.shockFront.x * g.sFrame + g.offX, g.shockFront.y * g.sFrame + g.offY, shRearLive.x * g.sFrame + g.offX, shRearLive.y * g.sFrame + g.offY, 0.25, b, false);
        }
      } else {
        if (g.glbShockBody) {
          g.glbShockBody.visible = !hideShock;
          g.glbShockBody.rotation.z = liveShAng - g.restShBodyAng;
        }
        if (g.glbShockCoilAxis) {
          g.glbShockCoilAxis.visible = !hideShock;
          g.glbShockCoilAxis.position.set(g.shockFront.x + Math.cos(liveShAng) * g.shUpperOff, g.shockFront.y + Math.sin(liveShAng) * g.shUpperOff, 0);
          g.glbShockCoilAxis.rotation.z = liveShAng;
          const liveCoilLen = Math.max(0.04, liveShLen - g.shUpperOff - g.shYokeLen);
          g.glbShockCoilAxis.scale.set(Math.max(0.42, Math.min(1.12, liveCoilLen / g.restCoilLen)), 1, 1);
        }
        if (g.glbShockShaft) {
          g.glbShockShaft.visible = !hideShock;
          g.glbShockShaft.position.set(shRearLive.x, shRearLive.y, 0);
          g.glbShockShaft.rotation.z = Math.atan2(g.shockFront.y - shRearLive.y, g.shockFront.x - shRearLive.x) - g.restShShaftAng;
        }
      }

      rig._lastShA = { x: g.shockFront.x * g.sFrame + g.offX, y: g.shockFront.y * g.sFrame + g.offY };
      rig._lastShB = { x: shRearLive.x * g.sFrame + g.offX, y: shRearLive.y * g.sFrame + g.offY };
      const rwX = axG.x * g.sFrame + g.offX, rwY = axG.y * g.sFrame + g.offY;
      if (g.glbDrivetrain) g.glbDrivetrain.rotation.z = Math.atan2(axG.y - g.bbCtr.y, axG.x - g.bbCtr.x) - g.restChainAng;
      if (g.glbCrank) g.glbCrank.rotation.z = -b.crankAngle;
      if (g.glbHighGearIdler) g.glbHighGearIdler.rotation.z = -b.crankAngle * 1.15;
      if (g.dropper) this._updateGlbDropper(g, b);
      this._applyGlbSteeringAndTailwhip(g, isDualBike ? whipCounterSteer : steerAng, isDualBike ? 0 : tailwhipAng, cX, cY, uxF, uyF, fwX, fwY, rwX, rwY, b);
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const mpW = toW(g.mainPivot), rpW = toW(g.rockerPivot || g.upFrame), rrW = toW(rrLive), sfW = rig._lastShA, srW = rig._lastShB;
        let bolts, links;
        if (isDemo116Bar && d11) {
          const hpW = toW(d11.hp), cpW = toW(d11.csP), bfW = toW(g.bellFrame), bfrW = toW(d11.bFr);
          bolts = [
            { x: mpW.x, y: mpW.y, w: 0.094, r: 0.017, role: 'cs' },
            { x: hpW.x, y: hpW.y, w: 0.172, r: 0.014, role: 'cs' },
            { x: rwX, y: rwY, w: 0.174, r: 0.015, role: 'ss' },
            { x: rpW.x, y: rpW.y, w: 0.088, r: 0.016, role: 'rocker' },
            { x: rrW.x, y: rrW.y, w: 0.088, r: 0.015, role: 'ss' },
            { x: cpW.x, y: cpW.y, w: 0.042, r: 0.012, role: 'mx' },
            { x: bfW.x, y: bfW.y, w: 0.079, r: 0.015, role: 'lower' },
            { x: bfrW.x, y: bfrW.y, w: 0.042, r: 0.012, role: 'mx' },
            { x: sfW.x, y: sfW.y, w: 0.054, r: 0.013, role: 'shock' },
            { x: srW.x, y: srW.y, w: 0.038, r: 0.012, role: 'shock' }
          ];
          links = [
            { ax: mpW.x, ay: mpW.y, bx: hpW.x, by: hpW.y, role: 'cs' },
            { ax: mpW.x, ay: mpW.y, bx: cpW.x, by: cpW.y, role: 'cs' },
            { ax: hpW.x, ay: hpW.y, bx: rwX, by: rwY, role: 'ss' },
            { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
            { ax: cpW.x, ay: cpW.y, bx: bfrW.x, by: bfrW.y, role: 'mx' },
            { ax: bfW.x, ay: bfW.y, bx: bfrW.x, by: bfrW.y, role: 'lower' },
            { ax: bfW.x, ay: bfW.y, bx: srW.x, by: srW.y, role: 'lower' },
            { ax: bfrW.x, ay: bfrW.y, bx: srW.x, by: srW.y, role: 'lower' },
            { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
          ];
        } else if (isSender6Bar && mxBotLive) {
          const lpW = toW(g.lowerPivot), mxW = toW(mxBotLive);
          bolts = [
            { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
            { x: rpW.x, y: rpW.y, w: 0.108, r: 0.020, role: 'rocker' },
            { x: rrW.x, y: rrW.y, w: 0.110, r: 0.018, role: 'ss' },
            { x: mxW.x, y: mxW.y, w: 0.090, r: 0.015, role: 'mx' },
            { x: lpW.x, y: lpW.y, w: 0.096, r: 0.015, role: 'lower' },
            { x: sfW.x, y: sfW.y, w: 0.064, r: 0.012, role: 'shock' },
            { x: srW.x, y: srW.y, w: 0.064, r: 0.012, role: 'shock' },
            { x: rwX, y: rwY, w: 0.162, r: 0.014, role: 'cs' }
          ];
          links = [
            { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
            { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
            { ax: rrW.x, ay: rrW.y, bx: mxW.x, by: mxW.y, role: 'mx' },
            { ax: lpW.x, ay: lpW.y, bx: mxW.x, by: mxW.y, role: 'lower' },
            { ax: lpW.x, ay: lpW.y, bx: srW.x, by: srW.y, role: 'lower' },
            { ax: mxW.x, ay: mxW.y, bx: srW.x, by: srW.y, role: 'lower' },
            { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
          ];
        } else if (isStatus2Fsr && hpLive) {
          const hpW = toW(hpLive);
          bolts = [
            { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
            { x: hpW.x, y: hpW.y, w: 0.170, r: 0.014, role: 'cs' },
            { x: rwX, y: rwY, w: 0.172, r: 0.015, role: 'ss' },
            { x: rpW.x, y: rpW.y, w: 0.088, r: 0.017, role: 'rocker' },
            { x: rrW.x, y: rrW.y, w: 0.088, r: 0.015, role: 'ss' },
            { x: sfW.x, y: sfW.y, w: 0.064, r: 0.0125, role: 'shock' },
            { x: srW.x, y: srW.y, w: 0.088, r: 0.014, role: 'shock' }
          ];
          links = [
            { ax: mpW.x, ay: mpW.y, bx: hpW.x, by: hpW.y, role: 'cs' },
            { ax: hpW.x, ay: hpW.y, bx: rwX, by: rwY, role: 'ss' },
            { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
            { ax: srW.x, ay: srW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
            { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
          ];
        } else if (isTorque4Bar && hpLive) {
          const hpW = toW(hpLive);
          bolts = [
            { x: mpW.x, y: mpW.y, w: 0.104, r: 0.0175, role: 'cs' },
            { x: hpW.x, y: hpW.y, w: 0.174, r: 0.014, role: 'cs' },
            { x: rwX, y: rwY, w: 0.176, r: 0.015, role: 'ss' },
            { x: rpW.x, y: rpW.y, w: 0.094, r: 0.019, role: 'rocker' },
            { x: rrW.x, y: rrW.y, w: 0.094, r: 0.0155, role: 'ss' },
            { x: sfW.x, y: sfW.y, w: 0.064, r: 0.012, role: 'shock' },
            { x: srW.x, y: srW.y, w: 0.068, r: 0.013, role: 'shock' }
          ];
          links = [
            { ax: mpW.x, ay: mpW.y, bx: hpW.x, by: hpW.y, role: 'cs' },
            { ax: hpW.x, ay: hpW.y, bx: rwX, by: rwY, role: 'ss' },
            { ax: hpW.x, ay: hpW.y, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'ss' },
            { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
            { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
          ];
        } else {
          bolts = [
            { x: mpW.x, y: mpW.y, w: 0.104, r: 0.017, role: 'cs' },
            { x: rpW.x, y: rpW.y, w: 0.100, r: 0.016, role: 'rocker' },
            { x: rrW.x, y: rrW.y, w: 0.106, r: 0.017, role: 'ss' },
            { x: sfW.x, y: sfW.y, w: 0.064, r: 0.012, role: 'shock' },
            { x: srW.x, y: srW.y, w: 0.072, r: 0.013, role: 'shock' },
            { x: rwX, y: rwY, w: 0.162, r: 0.014, role: 'cs' }
          ];
          links = [
            { ax: mpW.x, ay: mpW.y, bx: rwX, by: rwY, role: 'cs' },
            { ax: rwX, ay: rwY, bx: rrW.x, by: rrW.y, role: 'ss' },
            { ax: rpW.x, ay: rpW.y, bx: rrW.x, by: rrW.y, role: 'rocker' },
            { ax: rpW.x, ay: rpW.y, bx: srW.x, by: srW.y, role: 'rocker' },
            { ax: rrW.x, ay: rrW.y, bx: srW.x, by: srW.y, role: 'rocker' },
            { ax: sfW.x, ay: sfW.y, bx: srW.x, by: srW.y, role: 'shock' }
          ];
        }
        if (!snapped && fwX !== null) links.push({ ax: cX, ay: cY, bx: fwX, by: fwY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, Math.abs(tailwhipAng) > 0.05);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 4. SANTA CRUZ V10 8 GLB
    // -----------------------------------------------------------------------
    if (rig.glbV10) {
      const g = rig.glbV10;
      const snapped = !!b.forkSnapped;
      const cX = g.htTopWX, cY = g.htTopWY;
      const wX = frontL.x * S, wY = -frontL.y * S;
      const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
      const fux = fdx / fLen, fuy = fdy / fLen;
      const rWX = rearL.x * S, rWY = -rearL.y * S;

      if (g.glbCockpit) {
        g.glbCockpit.visible = !hideBars;
        g.glbCockpit.position.set((-fux * barLiftM) / g.sFrame, (-fuy * barLiftM) / g.sFrame, 0);
      }

      if (g.isCustomFork && g.swapFork) {
        const sw = this._updateSwapForkOnGlb(g, b, wbOpts, forkSlideM, wheelDropM);
        if (!snapped && sw.fwX !== null) {
          g.glbFrontWheel.position.set(sw.fwX, sw.fwY, 0);
          g.glbFrontWheel.rotation.z = -b.front.spin;
        }
      } else {
        if (g.glbStockForkUpper) {
          g.glbStockForkUpper.visible = !hideFork;
          g.glbStockForkUpper.position.set((fux * forkSlideM) / g.sFrame, (fuy * forkSlideM) / g.sFrame, 0);
        }
        g.glbFrontWheel.visible = !snapped && !hideFrontWheel;
        g.glbForkLowers.visible = !snapped && !hideFork;
        if (!snapped) {
          // Slide V10 Fox 40 lowers STRICTLY along exact measured stanchion axis (0.45580, -0.89008)
          // AND telescope lower exposed Kashima stanchions cleanly inside the dust wiper seals — ZERO poke at any compression!
          const uxF = g.forkDir.x, uyF = g.forkDir.y;
          const fComp = Math.max(0, Math.min(1, b.front.compressionPct || 0));
          const dAlong = -fComp * g.maxForkTravel;
          g.glbForkLowers.position.set((uxF * (dAlong + forkSlideM)) / g.sFrame, (uyF * (dAlong + forkSlideM)) / g.sFrame, 0);
          if (g.glbStanchionTel) {
            const dGlb = dAlong / g.sFrame;
            const targetLen = Math.max(0.015, 0.205 + dGlb + 0.012);
            const telScale = Math.max(0.06, Math.min(1.0, targetLen / (g.v10StanchionMaxS || 0.226)));
            g.glbStanchionTel.scale.set(telScale, 1, 1);
          }
          g.glbFrontWheel.position.set(
            g.restFX + uxF * (dAlong + forkSlideM),
            g.restFY + uyF * (dAlong + forkSlideM) - wheelDropM,
            0
          );
          g.glbFrontWheel.rotation.z = -b.front.spin;
        }
      }

      // TRUE CLOSED-LOOP COUNTER-ROTATING 4-BAR SANTA CRUZ VPP KINEMATICS (GROUND-LOCKED, ZERO CLIPPING!)
      // Bisection-solve exact lower bellcrank angle dLo so Cube.001 rear axle height matches live physics rWY (<0.5mm error!)
      const targetY = (rWY - g.offY) / g.sFrame;
      const evalVpp = (dLoTry) => {
        const cL = Math.cos(dLoTry), sL = Math.sin(dLoTry);
        const loS = {
          x: g.loFrame.x + (g.loSwing0.x - g.loFrame.x) * cL - (g.loSwing0.y - g.loFrame.y) * sL,
          y: g.loFrame.y + (g.loSwing0.x - g.loFrame.x) * sL + (g.loSwing0.y - g.loFrame.y) * cL
        };
        const upS = this._solveCircle2D(g.upFrame, g.vppLenUp, loS, g.vppLenCoupler, 1);
        const dSwTry = Math.atan2(upS.y - loS.y, upS.x - loS.x) - g.vppAngCoupler0;
        const cS = Math.cos(dSwTry), sS = Math.sin(dSwTry);
        const axX = loS.x + (g.rAxle0.x - g.loSwing0.x) * cS - (g.rAxle0.y - g.loSwing0.y) * sS;
        const axY = loS.y + (g.rAxle0.x - g.loSwing0.x) * sS + (g.rAxle0.y - g.loSwing0.y) * cS;
        return { loS, upS, dSwTry, axX, axY };
      };
      let loAng = 0.48, hiAng = -1.04;
      while (loAng > 0.0) {
        const cL = Math.cos(loAng), sL = Math.sin(loAng);
        const lx = g.loFrame.x + (g.loSwing0.x - g.loFrame.x) * cL - (g.loSwing0.y - g.loFrame.y) * sL;
        const ly = g.loFrame.y + (g.loSwing0.x - g.loFrame.x) * sL + (g.loSwing0.y - g.loFrame.y) * cL;
        if (Math.hypot(lx - g.upFrame.x, ly - g.upFrame.y) < g.vppLenUp + g.vppLenCoupler - 0.004) break;
        loAng -= 0.06;
      }
      if (targetY <= evalVpp(loAng).axY) {
        hiAng = loAng;
      } else {
        for (let iter = 0; iter < 9; iter++) {
          const mid = (loAng + hiAng) * 0.5;
          if (evalVpp(mid).axY < targetY) loAng = mid;
          else hiAng = mid;
        }
      }
      const dLo = (loAng + hiAng) * 0.5;
      const solved = evalVpp(dLo);
      const loSwingLive = solved.loS;
      const upSwingLive = solved.upS;
      const dSw = solved.dSwTry;
      const cosLo = Math.cos(dLo), sinLo = Math.sin(dLo);
      const shBotLive = {
        x: g.loFrame.x + (g.shBot0.x - g.loFrame.x) * cosLo - (g.shBot0.y - g.loFrame.y) * sinLo,
        y: g.loFrame.y + (g.shBot0.x - g.loFrame.x) * sinLo + (g.shBot0.y - g.loFrame.y) * cosLo
      };
      const dUp = Math.atan2(upSwingLive.y - g.upFrame.y, upSwingLive.x - g.upFrame.x) - g.vppAngUp0;

      g.glbLowerVpp.rotation.z = dLo;
      g.glbUpperVpp.rotation.z = dUp;
      g.glbRearSwingarm.position.set(loSwingLive.x, loSwingLive.y, 0);
      g.glbRearSwingarm.rotation.z = dSw;

      // Rigid rear wheel axle locked to Cube.001 dropout AND flush with live physics terrain height!
      g.glbRearWheel.position.set(solved.axX * g.sFrame + g.offX, solved.axY * g.sFrame + g.offY, 0);
      g.glbRearWheel.rotation.z = -b.rear.spin;

      // Fox DHX2 coil shock (or swapped Garage shock) driven directly by live lower VPP bellcrank shock eye!
      const sdx = shBotLive.x - g.shTop.x, sdy = shBotLive.y - g.shTop.y;
      const shLen = Math.hypot(sdx, sdy) || g.vppShRestLen;
      const liveShVecAng = Math.atan2(sdy, sdx);
      const shBotWX = shBotLive.x * g.sFrame + g.offX;
      const shBotWY = shBotLive.y * g.sFrame + g.offY;
      if (g.isCustomShock && g.swapShock) {
        if (g.glbStockShockGroup) g.glbStockShockGroup.visible = false;
        g.swapShock.group.visible = !hideShock;
        if (!hideShock) {
          this._updateCustomShockParts(g.swapShock, g.shTopWX, g.shTopWY, shBotWX, shBotWY, 0.25, b, false);
        }
      } else {
        if (g.glbStockShockGroup) g.glbStockShockGroup.visible = !hideShock;
        const coilScale = Math.max(0.38, 1.0 - Math.max(0, g.vppShRestLen - shLen) / 0.145);
        g.glbCoilAxis.rotation.z = liveShVecAng + Math.PI;
        g.glbCoilAxis.scale.set(coilScale, 1, 1);
        g.glbShockLower.position.set(shBotLive.x, shBotLive.y, 0);
        g.glbShockLower.rotation.z = liveShVecAng - g.restShVecAng;
      }
      rig._lastShA = { x: g.shTopWX, y: g.shTopWY };
      rig._lastShB = { x: shBotWX, y: shBotWY };
      g.glbCrank.rotation.z = -b.crankAngle;
      {
        const toW = (p) => ({ x: p.x * g.sFrame + g.offX, y: p.y * g.sFrame + g.offY });
        const lfW = toW(g.loFrame), lsW = toW(loSwingLive), ufW = toW(g.upFrame), usW = toW(upSwingLive);
        const rwX = solved.axX * g.sFrame + g.offX, rwY = solved.axY * g.sFrame + g.offY;
        const fwCurX = g.glbFrontWheel.position.x, fwCurY = g.glbFrontWheel.position.y;
        const bolts = [
          { x: lfW.x, y: lfW.y, w: 0.112, r: 0.018, role: 'lower' },
          { x: lsW.x, y: lsW.y, w: 0.112, r: 0.017, role: 'cs' },
          { x: ufW.x, y: ufW.y, w: 0.106, r: 0.017, role: 'rocker' },
          { x: usW.x, y: usW.y, w: 0.104, r: 0.016, role: 'ss' },
          { x: g.shTopWX, y: g.shTopWY, w: 0.072, r: 0.014, role: 'shock' },
          { x: shBotWX, y: shBotWY, w: 0.072, r: 0.014, role: 'shock' },
          { x: rwX, y: rwY, w: 0.164, r: 0.015, role: 'cs' }
        ];
        const links = [
          { ax: lsW.x, ay: lsW.y, bx: rwX, by: rwY, role: 'cs' },
          { ax: rwX, ay: rwY, bx: usW.x, by: usW.y, role: 'ss' },
          { ax: lsW.x, ay: lsW.y, bx: usW.x, by: usW.y, role: 'mx' },
          { ax: ufW.x, ay: ufW.y, bx: usW.x, by: usW.y, role: 'rocker' },
          { ax: lfW.x, ay: lfW.y, bx: lsW.x, by: lsW.y, role: 'lower' },
          { ax: lfW.x, ay: lfW.y, bx: shBotWX, by: shBotWY, role: 'lower' },
          { ax: lsW.x, ay: lsW.y, bx: shBotWX, by: shBotWY, role: 'lower' },
          { ax: g.shTopWX, ay: g.shTopWY, bx: shBotWX, by: shBotWY, role: 'shock' }
        ];
        if (!snapped) links.push({ ax: cX, ay: cY, bx: fwCurX, by: fwCurY, role: 'fork' });
        this._syncLinkageVisuals(rig, bolts, links, false);
      }

      if (snapped && b.detachedFront) {
        rig.detachedGroup.visible = true;
        rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
        rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
        rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
      } else {
        rig.detachedGroup.visible = false;
      }
      return;
    }

    // -----------------------------------------------------------------------
    // 5. ALL PROCEDURAL 3D BIKES (INCLUDING LEGACY BIKES!)
    // -----------------------------------------------------------------------
    rig.rearWheel.position.set(rearL.x * S, -rearL.y * S, 0);
    rig.rearWheel.rotation.z = -b.rear.spin;
    rig.crankGroup.rotation.z = -b.crankAngle;

    if (wbOpts && hideShock) b._wbHideShock = true;
    this._solveLinkage(rig, b, b.rear.x, b.rear.y);
    if (wbOpts) b._wbHideShock = false;

    const cX = crownL.x * S, cY = -crownL.y * S;
    let wX = frontL.x * S, wY = -frontL.y * S;
    // Procedural bikes: bend axle backward around crown during stanchion flex-before-snap (~9° realistic bend!)
    if (!b.forkSnapped && b.forkFlexAmt > 0.002) {
      const fRad = -b.forkFlexAmt * 0.16;
      const cF = Math.cos(fRad), sF = Math.sin(fRad);
      const dx0 = wX - cX, dy0 = wY - cY;
      wX = cX + dx0 * cF - dy0 * sF;
      wY = cY + dx0 * sF + dy0 * cF;
    }
    const fdx = wX - cX, fdy = wY - cY, fLen = Math.hypot(fdx, fdy) || 0.5;
    const fux = fdx / fLen, fuy = fdy / fLen;
    const fwdX = -fuy, fwdY = fux;

    this._updateDetailedForkParts(rig.forkDyn, cX, cY, wX, wY, b, wbOpts);

    if (rig.dropperDyn) {
      const dd = rig.dropperDyn;
      const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
      const frac = 1.0 - drop * 0.86;
      const curX = dd.midX + (dd.postTopX - dd.midX) * frac;
      const curY = dd.midY + (dd.postTopY - dd.midY) * frac;
      this._placeLocalTube(dd.postUp, dd.midX, dd.midY, 0, curX, curY, 0, 0.017);
      dd.saddle.position.set(curX * S, -curY * S + 0.018, 0);
    }

    const snapped = !!b.forkSnapped;
    rig.frontWheel.visible = !snapped && !hideFrontWheel;
    if (!snapped) {
      rig.frontWheel.position.set(wX + fux * forkSlideM, wY + fuy * forkSlideM - wheelDropM, 0);
      rig.frontWheel.rotation.z = -b.front.spin;
    }

    rig.barSpinGroup.visible = !hideBars;
    rig.barSpinGroup.position.set(cX - fux * barLiftM, cY - fuy * barLiftM, 0);
    const mSteer = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(fwdX, fwdY, 0),
      new THREE.Vector3(-fux, -fuy, 0),
      new THREE.Vector3(0, 0, 1)
    );
    rig.barSpinGroup.quaternion.setFromRotationMatrix(mSteer);

    // Rotate frame+rear wheel 360° around headtube for tailwhip; rotate fork+front wheel+bars TOGETHER around steerer axis for barspin/counter-steer!
    if (!rig._procRestPos) {
      rig._procRestPos = new THREE.Vector3(0, 0, 0);
      rig._procRestQuat = new THREE.Quaternion();
    }
    this._rotateObjectAroundAxis(rig.frameGroup, rig._procRestPos, rig._procRestQuat, cX, cY, -fux, -fuy, tailwhipAng);
    this._rotateObjectAroundAxis(rig.frontPivot, rig._procRestPos, rig._procRestQuat, cX, cY, -fux, -fuy, steerAng);
    {
      const pLinks = rig._procLinkLines ? rig._procLinkLines.slice() : [];
      if (!snapped) pLinks.push({ ax: cX, ay: cY, bx: wX, by: wY, role: 'fork' });
      this._syncLinkageVisuals(rig, rig._procLinkBolts || [], pLinks, Math.abs(tailwhipAng) > 0.05);
    }

    if (snapped && b.detachedFront) {
      rig.detachedGroup.visible = true;
      rig.detachedGroup.position.set(b.detachedFront.x * S, -b.detachedFront.y * S, 0);
      rig.detachedGroup.rotation.z = -b.detachedFront.legAngle + Math.PI * 0.5;
      rig.detachedGroup.children[0].rotation.z = -b.detachedFront.spin;
    } else {
      rig.detachedGroup.visible = false;
    }
  },

  updateRiderRig(rig, b, showRider) {
    rig.riderGroup.visible = !!showRider;
    if (!showRider || typeof getRiderPose !== 'function') return;
    const S = this.S, p = getRiderPose(b), rd = rig.rider;
    const pt = (v, z) => [v.x * S, -v.y * S, z];

    let hipL = pt(p.hip, 0.105), hipR = pt(p.hip, -0.105);
    let shL = pt(p.shoulder, 0.155), shR = pt(p.shoulder, -0.155);
    let knL = pt(p.nearKnee, 0.112), knR = pt(p.farKnee, -0.112);
    let ftL = pt(p.nearAnkle || p.pedals.near, 0.118), ftR = pt(p.farAnkle || p.pedals.far, -0.118);
    let elL = pt(p.nearElbow, 0.245), elR = pt(p.farElbow, -0.245);
    let haL = pt(p.nearHand || p.bar, 0.305), haR = pt(p.farHand || p.bar, -0.305);
    let hipCX = p.hip.x * S, hipCY = -p.hip.y * S;
    let shCX = p.shoulder.x * S, shCY = -p.shoulder.y * S;
    let headCX = p.head.x * S, headCY = -p.head.y * S;

    // On GLB bikes during normal riding or Moto Whip, lock feet to spinning GLB pedals & hands to GLB grips via 2-bone IK!
    const glbRig = rig.glbV10 || rig.glbCommencal || rig.glbCoop33 || rig.glbTyee || rig.glbCapra || rig.glbMetaSx || rig.glbCoop || rig.glbTrickshot || rig.glbCityOne || rig.glbMonster || rig.glbHabit3 || rig.glbNomad || rig.glbGrimDonut || rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;
    if (glbRig && (!b.trick || !b.trick.active || b.trick.active === 'whip')) {
      const g = glbRig;
      const cosA = Math.cos(-b.ca), sinA = Math.sin(-b.ca);
      const rWX = b.cx * S, rWY = -b.cy * S;
      const toW = (lx, ly) => [rWX + lx * cosA - ly * sinA, rWY + lx * sinA + ly * cosA];
      const solveIK = (ax, ay, bx, by, l1, l2, bendSign) => {
        const dx = bx - ax, dy = by - ay;
        const d = Math.max(0.05, Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy)));
        const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
        const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        const mx = ax + (a * dx) / d, my = ay + (a * dy) / d;
        const px = (-dy / d) * bendSign, py = (dx / d) * bendSign;
        return [mx + px * h, my + py * h];
      };
      // Shift torso cleanly onto top-out-calibrated GLB saddle/BB geometry
      const dShiftX = g.riderShiftX !== undefined ? g.riderShiftX : -0.075;
      const dShiftY = g.riderShiftY !== undefined ? g.riderShiftY : -0.165;
      const [sx, sy] = [dShiftX * cosA - dShiftY * sinA, dShiftX * sinA + dShiftY * cosA];
      hipCX += sx; hipCY += sy;
      shCX += sx; shCY += sy;
      headCX += sx; headCY += sy;
      hipL = [hipCX, hipCY, 0.115]; hipR = [hipCX, hipCY, -0.115];
      shL = [shCX, shCY, 0.165]; shR = [shCX, shCY, -0.165];

      const caP = Math.cos(-b.crankAngle), saP = Math.sin(-b.crankAngle);
      const pedNearL = [g.bbWX + caP * g.crankR, g.bbWY + saP * g.crankR + 0.032, 0.150];
      const pedFarL = [g.bbWX - caP * g.crankR, g.bbWY - saP * g.crankR + 0.032, -0.150];

      const trickWhipR = (b && b.trick && b.trick.active === 'whip')
        ? (b.trick.whipDir || 1) * Math.sin(Math.max(0, Math.min(1, b.trick.t)) * Math.PI) * 1.18
        : 0;
      const effWhipR = Math.max(-1.34, Math.min(1.34, (b.whipAngle || 0) + trickWhipR));
      if (Math.abs(effWhipR) > 0.004 && rig.root) {
        rig.root.updateMatrixWorld(true);
        const toWhipW = (lx, ly, lz) => {
          const v = this._tmpA.set(lx, ly, lz);
          rig.root.localToWorld(v);
          return [v.x, v.y, v.z];
        };
        ftL = toWhipW(pedNearL[0], pedNearL[1], pedNearL[2]);
        ftR = toWhipW(pedFarL[0], pedFarL[1], pedFarL[2]);
        haL = toWhipW(g.barWX, g.barWY, 0.340);
        haR = toWhipW(g.barWX, g.barWY, -0.340);
      } else {
        const pedNear = toW(pedNearL[0], pedNearL[1]);
        const pedFar = toW(pedFarL[0], pedFarL[1]);
        const grips = toW(g.barWX, g.barWY);
        ftL = [pedNear[0], pedNear[1], 0.150];
        ftR = [pedFar[0], pedFar[1], -0.150];
        haL = [grips[0], grips[1], 0.340];
        haR = [grips[0], grips[1], -0.340];
      }

      const knL2 = solveIK(hipCX, hipCY, ftL[0], ftL[1], 0.44, 0.43, 1);
      const knR2 = solveIK(hipCX, hipCY, ftR[0], ftR[1], 0.44, 0.43, 1);
      knL = [knL2[0], knL2[1], (hipL[2] + ftL[2]) * 0.52];
      knR = [knR2[0], knR2[1], (hipR[2] + ftR[2]) * 0.52];

      const elL2 = solveIK(shCX, shCY, haL[0], haL[1], 0.32, 0.30, -1);
      const elR2 = solveIK(shCX, shCY, haR[0], haR[1], 0.32, 0.30, -1);
      elL = [elL2[0], elL2[1], (shL[2] + haL[2]) * 0.55];
      elR = [elR2[0], elR2[1], (shR[2] + haR[2]) * 0.55];
    }

    this._placeUnitLenTube(rd.torso, hipCX, hipCY, 0, shCX, shCY, 0);
    const mx = hipCX * 0.42 + shCX * 0.58, my = hipCY * 0.42 + shCY * 0.58;
    this._placeUnitLenTube(rd.stripe,
      mx - (shCX - hipCX) * 0.11, my - (shCY - hipCY) * 0.11, 0,
      mx + (shCX - hipCX) * 0.11, my + (shCY - hipCY) * 0.11, 0);
    rd.pack.position.set(hipCX * 0.45 + shCX * 0.55 - 0.115, hipCY * 0.45 + shCY * 0.55 + 0.04, 0);
    rd.pack.rotation.z = Math.atan2(shCY - hipCY, shCX - hipCX) - Math.PI * 0.5;
    rd.hipJ.position.set(hipCX, hipCY, 0);
    rd.shL.position.set(shL[0], shL[1], shL[2]); rd.shR.position.set(shR[0], shR[1], shR[2]);

    this._placeUnitLenTube(rd.neck, shCX, shCY, 0, headCX, headCY, 0);
    rd.head.position.set(headCX, headCY, 0);
    rd.head.rotation.z = -p.headAngle;

    this._placeUnitLenTube(rd.thighL, knL[0], knL[1], knL[2], hipL[0], hipL[1], hipL[2]);
    this._placeUnitLenTube(rd.thighR, knR[0], knR[1], knR[2], hipR[0], hipR[1], hipR[2]);
    this._placeUnitLenTube(rd.shinL, ftL[0], ftL[1], ftL[2], knL[0], knL[1], knL[2]);
    this._placeUnitLenTube(rd.shinR, ftR[0], ftR[1], ftR[2], knR[0], knR[1], knR[2]);
    rd.kneeL.position.set(knL[0], knL[1], knL[2]); rd.kneeR.position.set(knR[0], knR[1], knR[2]);
    rd.shoeL.position.set(ftL[0] + 0.02, ftL[1] - 0.015, ftL[2]); rd.shoeR.position.set(ftR[0] + 0.02, ftR[1] - 0.015, ftR[2]);
    rd.shoeL.rotation.z = -(p.nearFootAngle || b.ca); rd.shoeR.rotation.z = -(p.farFootAngle || b.ca);

    this._placeUnitLenTube(rd.uaL, elL[0], elL[1], elL[2], shL[0], shL[1], shL[2]);
    this._placeUnitLenTube(rd.uaR, elR[0], elR[1], elR[2], shR[0], shR[1], shR[2]);
    this._placeUnitLenTube(rd.faL, haL[0], haL[1], haL[2], elL[0], elL[1], elL[2]);
    this._placeUnitLenTube(rd.faR, haR[0], haR[1], haR[2], elR[0], elR[1], elR[2]);
    rd.elL.position.set(elL[0], elL[1], elL[2]); rd.elR.position.set(elR[0], elR[1], elR[2]);
    rd.gloveL.position.set(haL[0], haL[1], haL[2]); rd.gloveR.position.set(haR[0], haR[1], haR[2]);
  },

  updateRagdollRig(rig, ragdollObj) {
    if (!ragdollObj || !ragdollObj.nodes || ragdollObj.nodes.length < 7) return;
    rig.riderGroup.visible = true;
    const S = this.S, n = ragdollObj.nodes, rd = rig.rider;
    const head = n[0], sh = n[1], hip = n[2], el = n[3], ha = n[4], kn = n[5], ft = n[6];
    this._placeUnitLenTube(rd.torso, hip.x * S, -hip.y * S, 0, sh.x * S, -sh.y * S, 0);
    this._placeUnitLenTube(rd.neck, sh.x * S, -sh.y * S, 0, head.x * S, -head.y * S, 0);
    rd.hipJ.position.set(hip.x * S, -hip.y * S, 0);
    rd.head.position.set(head.x * S, -head.y * S, 0);
    rd.head.rotation.z = Math.atan2(-(head.y - sh.y), head.x - sh.x) - Math.PI * 0.45;
    this._placeUnitLenTube(rd.thighL, kn.x * S, -kn.y * S, 0.10, hip.x * S, -hip.y * S, 0.10);
    this._placeUnitLenTube(rd.thighR, kn.x * S, -kn.y * S, -0.10, hip.x * S, -hip.y * S, -0.10);
    this._placeUnitLenTube(rd.shinL, ft.x * S, -ft.y * S, 0.10, kn.x * S, -kn.y * S, 0.10);
    this._placeUnitLenTube(rd.shinR, ft.x * S, -ft.y * S, -0.10, kn.x * S, -kn.y * S, -0.10);
    this._placeUnitLenTube(rd.uaL, el.x * S, -el.y * S, 0.18, sh.x * S, -sh.y * S, 0.14);
    this._placeUnitLenTube(rd.uaR, el.x * S, -el.y * S, -0.18, sh.x * S, -sh.y * S, -0.14);
    this._placeUnitLenTube(rd.faL, ha.x * S, -ha.y * S, 0.22, el.x * S, -el.y * S, 0.18);
    this._placeUnitLenTube(rd.faR, ha.x * S, -ha.y * S, -0.22, el.x * S, -el.y * S, -0.18);
  }
};

// =========================================================================
// SHARED 3D STUDIO PREVIEW RENDERER (GARAGE & BIKE SELECTOR IN 2.5D MODE)
// Uses 1 shared offscreen WebGLRenderer to render any bike's live 3D model
// (including GLB V10, Commencal Supreme DH, Co-op DRT 3.3 & all procedural
// bikes with active Garage fork/shock customizations) + drag-to-orbit 360°!
// =========================================================================
const Bike3DPreview = {
  _renderer: null,
  _scene: null,
  _camera: null,
  _pivot: null,
  _prepPivot: null,
  _floor: null,
  _ring: null,
  _activeRig: null,
  _activeKey: '',
  _prepRig: null,
  _prepKey: '',
  _canvases: new Map(),
  _failed: false,

  _ensureInit() {
    if (this._failed || typeof THREE === 'undefined') return false;
    if (this._renderer) return true;
    try {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      r.setPixelRatio(1);
      if (THREE.sRGBEncoding) r.outputEncoding = THREE.sRGBEncoding;
      if (THREE.ACESFilmicToneMapping) {
        r.toneMapping = THREE.ACESFilmicToneMapping;
        r.toneMappingExposure = 1.15;
      }
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0c1322);

      const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x334155, 1.35);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfffbf2, 1.85);
      key.position.set(2.4, 3.8, 3.6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
      key.shadow.camera.left = -1.8; key.shadow.camera.right = 1.8;
      key.shadow.camera.top = 1.8; key.shadow.camera.bottom = -1.8;
      scene.add(key);
      this._keyLight = key;

      const fill = new THREE.DirectionalLight(0xdbeafe, 1.05);
      fill.position.set(-3.0, 2.2, 2.4);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xfef3c7, 1.25);
      rim.position.set(0.4, 2.6, -3.6);
      scene.add(rim);

      const floorGeo = new THREE.CircleGeometry(2.2, 48);
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x060b14, roughness: 0.94, metalness: 0.05 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const ringGeo = new THREE.RingGeometry(1.36, 1.38, 64);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.002;
      scene.add(ring);

      const pivot = new THREE.Group();
      scene.add(pivot);
      const prepPivot = new THREE.Group();
      prepPivot.visible = false;
      scene.add(prepPivot);

      const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 30);

      this._renderer = r;
      this._scene = scene;
      this._camera = cam;
      this._pivot = pivot;
      this._prepPivot = prepPivot;
      this._floor = floor;
      this._ring = ring;
      if (typeof gameSettings !== 'undefined' && gameSettings.quality) {
        this.applyQuality(gameSettings.quality);
      }
      return true;
    } catch (err) {
      console.warn('[Bike3DPreview] WebGL init failed; using 2D preview fallback:', err);
      this._failed = true;
      return false;
    }
  },

  applyQuality(level = 'high') {
    const q = (level === 'low' || level === 'medium' || level === 'high') ? level : 'high';
    this._qualityLevel = q;
    if (!this._renderer) return;
    const shadowsOn = q !== 'low';
    this._renderer.shadowMap.enabled = shadowsOn;
    if (this._keyLight) {
      this._keyLight.castShadow = shadowsOn;
      const wantSz = q === 'high' ? 1024 : 512;
      if (this._keyLight.shadow.mapSize.x !== wantSz) {
        this._keyLight.shadow.mapSize.set(wantSz, wantSz);
        if (this._keyLight.shadow.map) {
          this._keyLight.shadow.map.dispose();
          this._keyLight.shadow.map = null;
        }
      }
    }
    this._renderer.shadowMap.needsUpdate = true;
    if (this._showroom && this._showroom.active) this._renderShowroomFrame(0);
    else this.refreshAll();
  },

  _bindOrbit(canvas) {
    let st = this._canvases.get(canvas);
    if (!st) {
      st = { modelKey: null, yaw: 0.22, pitch: 0.08, bound: false };
      this._canvases.set(canvas, st);
    }
    if (st.bound) return st;
    st.bound = true;
    canvas.style.cursor = 'grab';
    canvas.title = 'Drag to rotate 3D model (double-click to reset)';
    let dragging = false, lastX = 0, lastY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (tuning.rendererMode !== '2.5d') return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(e.pointerId); } catch (_e) {}
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || tuning.rendererMode !== '2.5d') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      st.yaw += dx * 0.012;
      st.pitch = Math.max(-0.18, Math.min(0.55, st.pitch + dy * 0.008));
      if (st.modelKey) this.renderToCanvas(canvas, st.modelKey);
    });
    const endDrag = () => {
      dragging = false;
      canvas.style.cursor = tuning.rendererMode === '2.5d' ? 'grab' : 'default';
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('dblclick', () => {
      if (tuning.rendererMode !== '2.5d') return;
      st.yaw = 0.22;
      st.pitch = 0.08;
      if (st.modelKey) this.renderToCanvas(canvas, st.modelKey);
    });
    return st;
  },

  renderToCanvas(targetCanvas, modelKey) {
    if (!targetCanvas || !BIKE_SPECS[modelKey]) return false;
    if (!this._ensureInit()) return false;
    const pCtx = targetCanvas.getContext('2d');
    if (!pCtx) return false;

    const st = this._bindOrbit(targetCanvas);
    st.modelKey = modelKey;
    targetCanvas.style.cursor = 'grab';

    const prevModel = tuning.bikeModel;
    const prevShowRider = tuning.showRider;
    try {
      tuning.bikeModel = modelKey;
      tuning.showRider = false;
      const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(modelKey) : null;
      const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(modelKey) : null;
      const pb = createBike(0);
      const initSagF = (modelKey === 'coop' || modelKey === 'coop_legacy') ? 0.11 : (modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.12 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 0.14 : 0.20;
      const initSagR = (modelKey === 'trickshot' || modelKey === 'trickshot_legacy' || modelKey === 'coop' || modelKey === 'coop_legacy' || modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.10 : 0.20;
      pb.cx = 0; pb.cy = 0; pb.ca = 0; pb.crankAngle = 0.02;
      pb.front.x = pb.front.mountX + pb.front.dirX * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.y = pb.front.mountY + pb.front.dirY * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.compressionPct = initSagF; pb.front.maxCompPct = initSagF;
      pb.rear.x = pb.rear.mountX + pb.rear.dirX * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.y = pb.rear.mountY + pb.rear.dirY * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.compressionPct = initSagR; pb.rear.maxCompPct = initSagR;

      const geoKey = (typeof getBaseModelKey === 'function') ? getBaseModelKey(modelKey) : modelKey;
      const glbReadyFlag = (geoKey === 'v10' && Bike3DBuilder._v10GlbReady)
        || (geoKey === 'commencal' && Bike3DBuilder._commencalGlbReady)
        || (geoKey === 'coop33' && Bike3DBuilder._coop33GlbReady)
        || (geoKey === 'tyee' && Bike3DBuilder._tyeeGlbReady)
        || (geoKey === 'capra' && Bike3DBuilder._capraGlbReady)
        || (geoKey === 'metasx' && Bike3DBuilder._metaSxGlbReady)
        || (geoKey === 'coop' && Bike3DBuilder._coopGlbReady)
        || (geoKey === 'trickshot' && Bike3DBuilder._trickshotGlbReady)
        || (geoKey === 'cityone' && Bike3DBuilder._cityOneGlbReady)
        || (geoKey === 'monster' && Bike3DBuilder._monsterGlbReady)
        || (geoKey === 'habit3' && Bike3DBuilder._habit3GlbReady)
        || (geoKey === 'nomad' && Bike3DBuilder._nomadGlbReady)
        || (geoKey === 'grimdonut' && Bike3DBuilder._grimDonutGlbReady)
        || (geoKey === 'sender' && Bike3DBuilder._senderGlbReady)
        || (geoKey === 'torque' && Bike3DBuilder._torqueGlbReady)
        || (geoKey === 'tues' && Bike3DBuilder._tuesGlbReady)
        || (geoKey === 'status2' && Bike3DBuilder._status2GlbReady)
        || (geoKey === 'demo11' && Bike3DBuilder._demo11GlbReady);
      const v10FoxFlag = Bike3DBuilder._isV10Fox40Fork(forkSpec) ? (Bike3DBuilder._v10GlbReady ? 1 : 0) : 0;
      const appKey = (typeof getBikeAppearanceKey === 'function') ? getBikeAppearanceKey(modelKey) : 'stock';
      const rigKey = `${modelKey}|${forkSpec ? forkSpec.id : ''}|${shockSpec ? shockSpec.id : ''}|${appKey}|glb:${glbReadyFlag ? 1 : 0}|f40:${v10FoxFlag}`;

      if (!this._activeRig || this._activeKey !== rigKey) {
        if (this._activeRig) this._pivot.remove(this._activeRig.root);
        this._activeRig = Bike3DBuilder.buildBikeRig(modelKey, forkSpec, shockSpec, pb);
        this._activeKey = rigKey;
        this._pivot.add(this._activeRig.root);
      }

      if (this._prepPivot) this._prepPivot.visible = false;
      this._pivot.visible = true;
      if (this._floor) this._floor.visible = true;
      if (this._ring) this._ring.visible = true;
      this._scene.background.setHex(0x0c1322);

      Bike3DBuilder.updateBikeRig(this._activeRig, pb);
      if (this._activeRig.riderGroup) this._activeRig.riderGroup.visible = false;

      this._pivot.rotation.set(0, 0, 0);
      this._pivot.position.set(0, 0, 0);
      this._activeRig.root.position.set(0, 0, 0);
      this._activeRig.root.rotation.set(0, 0, 0);
      this._activeRig.root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(this._activeRig.root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      this._activeRig.root.position.set(-center.x, -box.min.y, -center.z);
      this._pivot.rotation.y = st.yaw;

      const w = Math.max(64, targetCanvas.width);
      const h = Math.max(64, targetCanvas.height);
      this._renderer.setSize(w, h, false);

      const aspect = w / h;
      const fovRad = this._camera.fov * Math.PI / 180;
      const halfH = Math.max(0.45, size.y * 0.56);
      const halfW = Math.max(0.85, Math.hypot(size.x, size.z) * 0.52);
      const distY = halfH / Math.tan(fovRad * 0.5);
      const distX = halfW / (Math.tan(fovRad * 0.5) * aspect);
      const dist = Math.max(distY, distX) * 1.06;

      const targetY = size.y * 0.49;
      this._camera.aspect = aspect;
      this._camera.position.set(0, targetY + Math.sin(st.pitch) * dist, Math.cos(st.pitch) * dist);
      this._camera.lookAt(0, targetY, 0);
      this._camera.updateProjectionMatrix();

      this._renderer.render(this._scene, this._camera);

      pCtx.save();
      pCtx.setTransform(1, 0, 0, 1, 0, 0);
      pCtx.clearRect(0, 0, w, h);
      pCtx.drawImage(this._renderer.domElement, 0, 0, w, h);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      pCtx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      pCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      pCtx.lineWidth = dpr;
      const bw = 64 * dpr, bh = 18 * dpr, bx = w - bw - 8 * dpr, by = 8 * dpr;
      pCtx.fillRect(bx, by, bw, bh);
      pCtx.strokeRect(bx, by, bw, bh);
      pCtx.fillStyle = '#bae6fd';
      pCtx.font = `700 ${9 * dpr}px Inter, system-ui, sans-serif`;
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText('3D • DRAG', bx + bw * 0.5, by + bh * 0.5);
      pCtx.restore();
      return true;
    } catch (err) {
      console.warn('[Bike3DPreview] Render error:', err);
      return false;
    } finally {
      tuning.bikeModel = prevModel;
      tuning.showRider = prevShowRider;
    }
  },

  // Project a 3D point inside a group to 2D logical canvas pixels (0..logW, 0..logH)
  _projectTo2D(vec3, group, logW, logH) {
    const v = vec3.clone();
    if (group) group.localToWorld(v);
    v.project(this._camera);
    return {
      x: (v.x * 0.5 + 0.5) * logW,
      y: (-v.y * 0.5 + 0.5) * logH
    };
  },

  // Real 3D WebGL Bike Renderer for Manual Part Install Workbench (bike_remove & bike_install in 2.5D mode!)
  renderWorkbenchBike3D(targetCtx, modelKey, logW, logH, opts = {}) {
    if (!targetCtx || !BIKE_SPECS[modelKey] || !this._ensureInit()) return null;

    const prevModel = tuning.bikeModel;
    const prevShowRider = tuning.showRider;
    const prevCustom = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[modelKey])
      ? Object.assign({}, bikeCustomizations[modelKey])
      : null;

    try {
      tuning.bikeModel = modelKey;
      tuning.showRider = false;
      if (typeof bikeCustomizations !== 'undefined') {
        if (!bikeCustomizations[modelKey]) bikeCustomizations[modelKey] = {};
        if (opts.overrideForkId && FORK_CATALOG[opts.overrideForkId]) {
          bikeCustomizations[modelKey].fork = opts.overrideForkId;
        }
        if (opts.overrideShockId && SHOCK_CATALOG[opts.overrideShockId]) {
          bikeCustomizations[modelKey].shock = opts.overrideShockId;
        }
      }

      const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(modelKey) : null;
      const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(modelKey) : null;
      const pb = createBike(0);
      const initSagF = (modelKey === 'coop' || modelKey === 'coop_legacy') ? 0.11 : (modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.12 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 0.14 : 0.20;
      const initSagR = (modelKey === 'trickshot' || modelKey === 'trickshot_legacy' || modelKey === 'coop' || modelKey === 'coop_legacy' || modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.10 : 0.20;
      pb.cx = 0; pb.cy = 0; pb.ca = 0; pb.crankAngle = 0.08;
      pb.front.x = pb.front.mountX + pb.front.dirX * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.y = pb.front.mountY + pb.front.dirY * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.compressionPct = initSagF; pb.front.maxCompPct = initSagF;
      pb.rear.x = pb.rear.mountX + pb.rear.dirX * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.y = pb.rear.mountY + pb.rear.dirY * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.compressionPct = initSagR; pb.rear.maxCompPct = initSagR;

      const geoKey = (typeof getBaseModelKey === 'function') ? getBaseModelKey(modelKey) : modelKey;
      const glbReadyFlag = (geoKey === 'v10' && Bike3DBuilder._v10GlbReady)
        || (geoKey === 'commencal' && Bike3DBuilder._commencalGlbReady)
        || (geoKey === 'coop33' && Bike3DBuilder._coop33GlbReady)
        || (geoKey === 'tyee' && Bike3DBuilder._tyeeGlbReady)
        || (geoKey === 'capra' && Bike3DBuilder._capraGlbReady)
        || (geoKey === 'metasx' && Bike3DBuilder._metaSxGlbReady)
        || (geoKey === 'coop' && Bike3DBuilder._coopGlbReady)
        || (geoKey === 'trickshot' && Bike3DBuilder._trickshotGlbReady)
        || (geoKey === 'cityone' && Bike3DBuilder._cityOneGlbReady)
        || (geoKey === 'monster' && Bike3DBuilder._monsterGlbReady)
        || (geoKey === 'habit3' && Bike3DBuilder._habit3GlbReady)
        || (geoKey === 'nomad' && Bike3DBuilder._nomadGlbReady)
        || (geoKey === 'grimdonut' && Bike3DBuilder._grimDonutGlbReady)
        || (geoKey === 'sender' && Bike3DBuilder._senderGlbReady)
        || (geoKey === 'torque' && Bike3DBuilder._torqueGlbReady)
        || (geoKey === 'tues' && Bike3DBuilder._tuesGlbReady)
        || (geoKey === 'status2' && Bike3DBuilder._status2GlbReady)
        || (geoKey === 'demo11' && Bike3DBuilder._demo11GlbReady);
      const v10FoxFlag = Bike3DBuilder._isV10Fox40Fork(forkSpec) ? (Bike3DBuilder._v10GlbReady ? 1 : 0) : 0;
      const appKey = (typeof getBikeAppearanceKey === 'function') ? getBikeAppearanceKey(modelKey) : 'stock';
      const rigKey = `${modelKey}|${forkSpec ? forkSpec.id : ''}|${shockSpec ? shockSpec.id : ''}|${appKey}|glb:${glbReadyFlag ? 1 : 0}|f40:${v10FoxFlag}`;

      if (!this._activeRig || this._activeKey !== rigKey) {
        if (this._activeRig) this._pivot.remove(this._activeRig.root);
        this._activeRig = Bike3DBuilder.buildBikeRig(modelKey, forkSpec, shockSpec, pb);
        this._activeKey = rigKey;
        this._pivot.add(this._activeRig.root);
      }

      if (this._prepPivot) this._prepPivot.visible = false;
      this._pivot.visible = true;
      if (this._floor) this._floor.visible = false;
      if (this._ring) this._ring.visible = false;
      this._scene.background.setHex(0x111a2b);

      const rig = this._activeRig;
      Bike3DBuilder.updateBikeRig(rig, pb, opts);
      if (rig.riderGroup) rig.riderGroup.visible = false;

      // Keep bike anchored at origin with gentle 3/4 3D workbench angle (user-orbitable!)
      this._pivot.position.set(0, 0, 0);
      this._pivot.rotation.set(0, 0, 0);
      rig.root.position.set(0, 0, 0);
      rig.root.rotation.set(0, 0, 0);
      rig.root.updateMatrixWorld(true);

      const S = Bike3DBuilder.S;
      const glb = rig.glbV10 || rig.glbCommencal || rig.glbCoop33 || rig.glbTyee || rig.glbCapra || rig.glbMetaSx || rig.glbCoop || rig.glbTrickshot || rig.glbCityOne || rig.glbMonster || rig.glbHabit3 || rig.glbNomad || rig.glbGrimDonut || rig.glbSender || rig.glbTorque || rig.glbTues || rig.glbStatus2 || rig.glbDemo11;
      const htTop = glb ? { x: glb.htTopWX, y: glb.htTopWY } : { x: pb.front.mountX * S, y: -pb.front.mountY * S };
      const htBot = glb ? { x: glb.htBotWX, y: glb.htBotWY } : { x: (pb.front.mountX + pb.front.dirX * 15) * S, y: -(pb.front.mountY + pb.front.dirY * 15) * S };
      const fAxleBase = (glb && !glb.isCustomFork && glb.glbFrontWheel)
        ? { x: glb.glbFrontWheel.position.x, y: glb.glbFrontWheel.position.y }
        : { x: pb.front.x * S, y: -pb.front.y * S };
      const fdx = fAxleBase.x - htTop.x, fdy = fAxleBase.y - htTop.y;
      const fLen = Math.hypot(fdx, fdy) || 0.7;
      const fux = fdx / fLen, fuy = fdy / fLen;

      const forkSlideM = (opts.forkSlide || 0) * S;
      const barLiftM = (opts.barLift || 0) * S;
      const wheelDropM = (opts.wheelDrop || 0) * S;
      const barPt = glb
        ? { x: glb.barWX - fux * barLiftM, y: glb.barWY - fuy * barLiftM }
        : { x: (pb.front.mountX - 5) * S - fux * barLiftM, y: -(pb.front.mountY - 10) * S - fuy * barLiftM };
      const shA = rig._lastShA || (glb ? { x: glb.shTopWX, y: glb.shTopWY } : { x: -0.10, y: 0.12 });
      const shB = rig._lastShB || (glb ? { x: glb.shBotWX, y: glb.shBotWY } : { x: -0.10, y: -0.18 });

      const zoomMode = opts.zoomMode || 'front';
      const focusX = zoomMode === 'shock' ? (shA.x + shB.x) * 0.5 : (htTop.x * 0.58 + fAxleBase.x * 0.42);
      const focusY = zoomMode === 'shock' ? (shA.y + shB.y) * 0.5 : (htTop.y * 0.56 + fAxleBase.y * 0.44);
      const yaw = (typeof opts.yaw === 'number') ? opts.yaw : 0.22;
      const pitch = (typeof opts.pitch === 'number') ? opts.pitch : 0.06;

      // Center pivot on focus point so orbiting rotates cleanly around headtube or shock bay!
      rig.root.position.set(-focusX, -focusY, 0);
      this._pivot.rotation.set(pitch, yaw, 0);
      // Shift slightly right (+X) so left-side Parts Tray never covers the work area!
      this._pivot.position.set(zoomMode === 'shock' ? 0.14 : 0.20, -0.02, 0);
      this._pivot.updateMatrixWorld(true);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.max(64, Math.round(logW * dpr));
      const rh = Math.max(64, Math.round(logH * dpr));
      this._renderer.setSize(rw, rh, false);

      this._camera.aspect = logW / logH;
      this._camera.fov = 30;
      const dist = zoomMode === 'shock' ? 1.55 : 2.35;
      this._camera.position.set(0, 0.04, dist);
      this._camera.lookAt(0, 0, 0);
      this._camera.updateProjectionMatrix();

      this._renderer.render(this._scene, this._camera);

      targetCtx.save();
      targetCtx.drawImage(this._renderer.domElement, 0, 0, logW, logH);
      targetCtx.restore();

      const proj = (x, y) => this._projectTo2D(new THREE.Vector3(x, y, 0), rig.root, logW, logH);
      const frontAxlePos = (glb && !glb.isCustomFork)
        ? proj(glb.glbFrontWheel.position.x, glb.glbFrontWheel.position.y)
        : proj(pb.front.x * S + fux * forkSlideM, -pb.front.y * S + fuy * forkSlideM - wheelDropM);

      return {
        headTop: proj(htTop.x, htTop.y),
        headBot: proj(htBot.x, htBot.y),
        barPos: proj(barPt.x, barPt.y),
        forkCrown: proj(htTop.x + fux * forkSlideM, htTop.y + fuy * forkSlideM),
        forkMid: proj(htTop.x + fux * (0.36 + forkSlideM), htTop.y + fuy * (0.36 + forkSlideM)),
        frontAxle: frontAxlePos,
        forkDir: { x: fux, y: -fuy },
        shockA: proj(shA.x, shA.y),
        shockB: proj(shB.x, shB.y),
        scale: 2.0
      };
    } catch (err) {
      console.warn('[Bike3DPreview] Workbench bike 3D error:', err);
      return null;
    } finally {
      tuning.bikeModel = prevModel;
      tuning.showRider = prevShowRider;
      if (typeof bikeCustomizations !== 'undefined') {
        if (prevCustom === null) delete bikeCustomizations[modelKey];
        else bikeCustomizations[modelKey] = prevCustom;
      }
    }
  },

  // Real 3D WebGL Standalone Fork / Shock Prep Renderer for Manual Install Workbench (prep_3d in 2.5D mode!)
  renderWorkbenchPrep3D(targetCtx, kind, partId, logW, logH, state = {}) {
    if (!targetCtx || !this._ensureInit()) return null;
    try {
      const pKey = `${kind}|${partId}`;
      if (!this._prepRig || this._prepKey !== pKey) {
        if (this._prepRig && this._prepPivot) this._prepPivot.remove(this._prepRig.group);
        if (kind === 'fork') {
          this._prepRig = Bike3DBuilder.buildStandaloneFork3D(FORK_CATALOG[partId] || FORK_CATALOG.fox38_black);
        } else {
          this._prepRig = Bike3DBuilder.buildStandaloneShock3D(SHOCK_CATALOG[partId] || SHOCK_CATALOG.fox_dhx2);
        }
        this._prepKey = pKey;
        this._prepPivot.add(this._prepRig.group);
      }

      this._pivot.visible = false;
      this._prepPivot.visible = true;
      if (this._floor) this._floor.visible = false;
      if (this._ring) this._ring.visible = false;
      this._scene.background.setHex(0x1b2638);

      // Animate 3D Crown Race, Star Nut, or DU Bushings!
      const pr = this._prepRig;
      if (kind === 'fork') {
        const crIdx = state.crIdx ?? -1;
        const crRamIdx = state.crRamIdx ?? -1;
        const snRamIdx = state.snRamIdx ?? -1;
        const sIdx = state.stepIdx ?? 0;
        const sProg = state.stepProg ?? 0;
        if (pr.crownRace) {
          if (crRamIdx >= 0 && sIdx >= crRamIdx) {
            pr.crownRace.visible = true;
            const seatOff = (sIdx === crRamIdx) ? (1 - sProg) * 0.08 : 0;
            pr.crownRace.position.y = pr.stBaseY + 0.010 + seatOff;
          } else if (crIdx >= 0 && sIdx > crIdx) {
            pr.crownRace.visible = true;
            pr.crownRace.position.y = pr.stBaseY + 0.025;
          } else {
            pr.crownRace.visible = false;
          }
        }
        if (pr.starNut) {
          if (snRamIdx >= 0 && sIdx >= snRamIdx) {
            pr.starNut.visible = true;
            const depth = (sIdx === snRamIdx) ? sProg * 0.055 : 0.055;
            pr.starNut.position.y = pr.steererTopY - depth;
          } else {
            pr.starNut.visible = false;
          }
        }
      } else {
        const duRamIdx = state.duRamIdx ?? -1;
        const sIdx = state.stepIdx ?? 0;
        const sProg = state.stepProg ?? 0;
        const showDu = duRamIdx >= 0 && sIdx >= duRamIdx;
        const pushZ = (sIdx === duRamIdx) ? (1 - sProg) * 0.05 : 0.008;
        if (pr.duTop) { pr.duTop.visible = showDu; pr.duTop.position.z = pushZ; }
        if (pr.duBot) { pr.duBot.visible = showDu; pr.duBot.position.z = pushZ; }
      }

      const yaw = (typeof state.yaw === 'number') ? state.yaw : 0.25;
      const pitch = (typeof state.pitch === 'number') ? state.pitch : 0.12;
      this._prepPivot.position.set(0.14, -0.02, 0);
      this._prepPivot.rotation.set(pitch, yaw, 0);
      this._prepPivot.updateMatrixWorld(true);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.max(64, Math.round(logW * dpr));
      const rh = Math.max(64, Math.round(logH * dpr));
      this._renderer.setSize(rw, rh, false);

      this._camera.aspect = logW / logH;
      this._camera.fov = 30;
      const dist = kind === 'fork' ? 2.05 : 1.38;
      this._camera.position.set(0, 0.03, dist);
      this._camera.lookAt(0, 0, 0);
      this._camera.updateProjectionMatrix();

      this._renderer.render(this._scene, this._camera);

      targetCtx.save();
      targetCtx.drawImage(this._renderer.domElement, 0, 0, logW, logH);
      targetCtx.restore();

      const proj = (yVal) => this._projectTo2D(new THREE.Vector3(0, yVal, 0), pr.group, logW, logH);
      if (kind === 'fork') {
        return {
          crownRace: proj(pr.stBaseY + 0.014),
          starNut: proj(pr.steererTopY)
        };
      }
      return {
        upperEyelet: proj(pr.topY),
        lowerEyelet: proj(pr.botY)
      };
    } catch (err) {
      console.warn('[Bike3DPreview] Workbench prep 3D error:', err);
      return null;
    }
  },

  refreshAll() {
    if (tuning.rendererMode !== '2.5d') return;
    this._canvases.forEach((st, canvas) => {
      if (st.modelKey && canvas.isConnected && canvas.offsetParent !== null) {
        this.renderToCanvas(canvas, st.modelKey);
      }
    });
    if (this._showroom && this._showroom.active) {
      this._renderShowroomFrame(0);
    }
  },

  // =========================================================================
  // FULLSCREEN INTERACTIVE STUDIO SHOWROOM
  // - 360° Orbit + Zoom + Auto-Spin
  // - Free Fly 3D Camera (WASD + Space/E + Q/C + Shift slow + Drag look)
  // - Suspension Compression Cycle (adjustable speed + manual 0–100% scrub)
  // - Hide Chainring & Crankset toggle for unobstructed linkage inspection!
  // =========================================================================
  _showroom: {
    active: false,
    canvas: null,
    modelKey: 'v10',
    yaw: 0.42,
    pitch: 0.14,
    zoom: 1.0,
    autoSpin: true,
    uiHidden: false,
    freeFly: false,
    flyPos: { x: 0, y: 0.65, z: 3.0 },
    flyYaw: 0,
    flyPitch: -0.05,
    flyKeys: {},
    suspActive: false,
    suspPlaying: true,
    suspPhase: 0,
    suspSpeed: 0.5,
    suspTravel: 0.20,
    hideCranks: false,
    restSizeY: 1.15,
    restSizeX: 1.95,
    restSizeZ: 0.72,
    restModelKey: null,
    dragging: false,
    lastX: 0,
    lastY: 0,
    bound: false,
    rafId: null,
    lastTs: 0,
    onSuspUpdate: null
  },

  openShowroom(canvas, modelKey) {
    const sr = this._showroom;
    sr.canvas = canvas;
    sr.modelKey = modelKey || tuning.bikeModel || 'v10';
    sr.active = true;
    sr.lastTs = performance.now();
    sr.flyKeys = {};
    if (!sr.bound && canvas) {
      sr.bound = true;
      canvas.addEventListener('pointerdown', (e) => {
        if (!sr.active || tuning.rendererMode !== '2.5d') return;
        sr.dragging = true;
        sr.lastX = e.clientX;
        sr.lastY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (_e) {}
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!sr.dragging || !sr.active || tuning.rendererMode !== '2.5d') return;
        const dx = e.clientX - sr.lastX;
        const dy = e.clientY - sr.lastY;
        sr.lastX = e.clientX;
        sr.lastY = e.clientY;
        if (sr.freeFly) {
          sr.flyYaw -= dx * 0.0055;
          sr.flyPitch = Math.max(-1.42, Math.min(1.42, sr.flyPitch - dy * 0.0055));
        } else {
          sr.yaw += dx * 0.0085;
          sr.pitch = Math.max(-0.18, Math.min(0.68, sr.pitch + dy * 0.0065));
        }
      });
      const endDrag = () => { sr.dragging = false; };
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);
      canvas.addEventListener('wheel', (e) => {
        if (!sr.active || tuning.rendererMode !== '2.5d') return;
        e.preventDefault();
        if (sr.freeFly) {
          const step = e.deltaY > 0 ? -0.22 : 0.22;
          const cp = Math.cos(sr.flyPitch);
          sr.flyPos.x += Math.sin(sr.flyYaw) * cp * step;
          sr.flyPos.y += Math.sin(sr.flyPitch) * step;
          sr.flyPos.z -= Math.cos(sr.flyYaw) * cp * step;
        } else {
          sr.zoom = Math.max(0.45, Math.min(1.75, sr.zoom * (e.deltaY > 0 ? 1.08 : 0.925)));
        }
      }, { passive: false });
      canvas.addEventListener('dblclick', () => {
        if (!sr.active) return;
        sr.yaw = 0.42;
        sr.pitch = 0.14;
        sr.zoom = 1.0;
        if (sr.freeFly) {
          sr.flyPos = { x: 0.0, y: 0.72, z: 2.85 };
          sr.flyYaw = 0.0;
          sr.flyPitch = -0.06;
        }
      });
      window.addEventListener('keydown', (e) => {
        if (!sr.active || !sr.freeFly) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          sr.flyKeys[e.code] = true;
        }
      });
      window.addEventListener('keyup', (e) => {
        if (sr.flyKeys[e.code]) sr.flyKeys[e.code] = false;
      });
      window.addEventListener('blur', () => { sr.flyKeys = {}; });
    }
    this._startShowroomLoop();
  },

  setShowroomBike(modelKey) {
    if (!BIKE_SPECS[modelKey]) return;
    this._showroom.modelKey = modelKey;
    this._showroom.restModelKey = null;
    if (this._showroom.active) this._renderShowroomFrame(0);
  },

  setShowroomAutoSpin(flag) {
    this._showroom.autoSpin = !!flag;
  },

  setShowroomUiHidden(flag) {
    this._showroom.uiHidden = !!flag;
    if (this._showroom.active) this._renderShowroomFrame(0);
  },

  setShowroomFreeFly(flag) {
    const sr = this._showroom;
    const next = !!flag;
    if (next === sr.freeFly) return;
    sr.freeFly = next;
    sr.flyKeys = {};
    if (next && this._camera) {
      // Seed Free Fly camera seamlessly from exact live Orbit camera pose (zero jump!)
      sr.flyPos = { x: this._camera.position.x, y: this._camera.position.y, z: this._camera.position.z };
      const dir = new THREE.Vector3();
      this._camera.getWorldDirection(dir);
      sr.flyPitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));
      sr.flyYaw = Math.atan2(dir.x, -dir.z);
      sr.autoSpin = false;
    }
    if (sr.active) this._renderShowroomFrame(0);
  },

  setShowroomSuspension(active, speed = null) {
    const sr = this._showroom;
    sr.suspActive = !!active;
    if (typeof speed === 'number' && Number.isFinite(speed)) sr.suspSpeed = speed;
    if (sr.suspActive) {
      sr.suspPlaying = true;
      sr.suspPhase = 0;
    }
    if (sr.active) this._renderShowroomFrame(0);
  },

  setShowroomSuspSpeed(speed) {
    this._showroom.suspSpeed = Math.max(0.05, Math.min(3.0, Number(speed) || 0.5));
  },

  setShowroomSuspPlaying(playing) {
    this._showroom.suspPlaying = !!playing;
  },

  setShowroomSuspTravel(pct01) {
    const sr = this._showroom;
    sr.suspTravel = Math.max(0, Math.min(1, Number(pct01) || 0));
    sr.suspPhase = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * sr.suspTravel)));
    sr.suspPlaying = false;
    if (sr.active) this._renderShowroomFrame(0);
  },

  setShowroomHideCranks(hide) {
    this._showroom.hideCranks = !!hide;
    if (this._showroom.active) this._renderShowroomFrame(0);
  },

  closeShowroom() {
    const sr = this._showroom;
    sr.active = false;
    sr.dragging = false;
    sr.flyKeys = {};
    if (sr.rafId) {
      cancelAnimationFrame(sr.rafId);
      sr.rafId = null;
    }
  },

  _startShowroomLoop() {
    const sr = this._showroom;
    if (sr.rafId) cancelAnimationFrame(sr.rafId);
    const tick = (now) => {
      if (!sr.active) { sr.rafId = null; return; }
      const dt = Math.min(0.05, Math.max(0, (now - (sr.lastTs || now)) / 1000));
      sr.lastTs = now;
      this._renderShowroomFrame(dt);
      sr.rafId = requestAnimationFrame(tick);
    };
    sr.rafId = requestAnimationFrame(tick);
  },

  _renderShowroomFrame(dt) {
    const sr = this._showroom;
    const canvas = sr.canvas;
    if (!sr.active || !canvas || !BIKE_SPECS[sr.modelKey]) return;
    const rect = canvas.getBoundingClientRect();
    const logW = Math.max(320, Math.round(rect.width || window.innerWidth));
    const logH = Math.max(240, Math.round(rect.height || window.innerHeight));
    const qSr = this._qualityLevel || (typeof gameSettings !== 'undefined' ? gameSettings.quality : 'high');
    const maxDprSr = qSr === 'low' ? 0.78 : qSr === 'medium' ? 1.15 : 2.0;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDprSr);
    const needW = Math.round(logW * dpr);
    const needH = Math.round(logH * dpr);
    if (canvas.width !== needW || canvas.height !== needH) {
      canvas.width = needW;
      canvas.height = needH;
    }
    canvas.dataset.w = String(logW);
    canvas.dataset.h = String(logH);

    // Advance smooth sinusoidal suspension compression cycle (0% -> 100% -> 0%)
    if (sr.suspActive && sr.suspPlaying && dt > 0) {
      sr.suspPhase = (sr.suspPhase + dt * sr.suspSpeed * 2.2) % (Math.PI * 2);
      sr.suspTravel = 0.5 - 0.5 * Math.cos(sr.suspPhase);
      if (typeof sr.onSuspUpdate === 'function') sr.onSuspUpdate(sr.suspTravel);
    }

    // 2D mode fallback: crisp fullscreen 2D studio preview with live suspension & crank toggle!
    if (tuning.rendererMode !== '2.5d') {
      if (typeof renderBikePreview === 'function') {
        renderBikePreview(canvas, sr.modelKey, {
          comp: sr.suspActive ? sr.suspTravel : undefined,
          hideCranks: sr.hideCranks
        });
      }
      return;
    }

    if (!this._ensureInit()) return;
    const pCtx = canvas.getContext('2d');
    if (!pCtx) return;

    if (sr.autoSpin && !sr.dragging && !sr.freeFly) {
      sr.yaw += dt * 0.32;
    }

    // Free Fly WASD / Space / E / Q / C movement along camera basis
    if (sr.freeFly && dt > 0) {
      const k = sr.flyKeys;
      const slow = (k.ShiftLeft || k.ShiftRight) ? 0.32 : 1.0;
      const spd = 1.65 * slow * dt;
      const cp = Math.cos(sr.flyPitch);
      const fwdX = Math.sin(sr.flyYaw) * cp;
      const fwdY = Math.sin(sr.flyPitch);
      const fwdZ = -Math.cos(sr.flyYaw) * cp;
      const rightX = Math.cos(sr.flyYaw);
      const rightZ = Math.sin(sr.flyYaw);
      let mvFwd = 0, mvRight = 0, mvUp = 0;
      if (k.KeyW || k.ArrowUp) mvFwd += 1;
      if (k.KeyS || k.ArrowDown) mvFwd -= 1;
      if (k.KeyD || k.ArrowRight) mvRight += 1;
      if (k.KeyA || k.ArrowLeft) mvRight -= 1;
      if (k.Space || k.KeyE) mvUp += 1;
      if (k.KeyQ || k.KeyC) mvUp -= 1;
      sr.flyPos.x += (fwdX * mvFwd + rightX * mvRight) * spd;
      sr.flyPos.y = Math.max(0.06, sr.flyPos.y + (fwdY * mvFwd + mvUp) * spd);
      sr.flyPos.z += (fwdZ * mvFwd + rightZ * mvRight) * spd;
    }

    const prevModel = tuning.bikeModel;
    const prevShowRider = tuning.showRider;
    try {
      const modelKey = sr.modelKey;
      tuning.bikeModel = modelKey;
      tuning.showRider = false;
      const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(modelKey) : null;
      const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(modelKey) : null;
      const pb = createBike(0);
      const isHardtailSr = (modelKey === 'trickshot' || modelKey === 'trickshot_legacy' || modelKey === 'coop' || modelKey === 'coop_legacy' || modelKey === 'cityone' || modelKey === 'cityone_legacy');
      const initSagF = sr.suspActive
        ? sr.suspTravel
        : ((modelKey === 'coop' || modelKey === 'coop_legacy') ? 0.11 : (modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.12 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 0.14 : 0.20);
      const initSagR = sr.suspActive
        ? (isHardtailSr ? 0.0 : sr.suspTravel)
        : (isHardtailSr ? 0.10 : 0.20);
      pb.cx = 0; pb.cy = 0; pb.ca = 0; pb.crankAngle = 0.02;
      pb.front.x = pb.front.mountX + pb.front.dirX * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.y = pb.front.mountY + pb.front.dirY * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
      pb.front.compressionPct = initSagF; pb.front.maxCompPct = initSagF;
      pb.rear.x = pb.rear.mountX + pb.rear.dirX * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.y = pb.rear.mountY + pb.rear.dirY * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
      pb.rear.compressionPct = initSagR; pb.rear.maxCompPct = initSagR;

      const glbReadyFlag = (modelKey === 'v10' && Bike3DBuilder._v10GlbReady)
        || (modelKey === 'commencal' && Bike3DBuilder._commencalGlbReady)
        || (modelKey === 'coop33' && Bike3DBuilder._coop33GlbReady)
        || (modelKey === 'tyee' && Bike3DBuilder._tyeeGlbReady)
        || (modelKey === 'capra' && Bike3DBuilder._capraGlbReady)
        || (modelKey === 'metasx' && Bike3DBuilder._metaSxGlbReady)
        || (modelKey === 'coop' && Bike3DBuilder._coopGlbReady)
        || (modelKey === 'trickshot' && Bike3DBuilder._trickshotGlbReady)
        || (modelKey === 'cityone' && Bike3DBuilder._cityOneGlbReady)
        || (modelKey === 'monster' && Bike3DBuilder._monsterGlbReady)
        || (modelKey === 'habit3' && Bike3DBuilder._habit3GlbReady)
        || (modelKey === 'nomad' && Bike3DBuilder._nomadGlbReady)
        || (modelKey === 'grimdonut' && Bike3DBuilder._grimDonutGlbReady)
        || (modelKey === 'sender' && Bike3DBuilder._senderGlbReady)
        || (modelKey === 'torque' && Bike3DBuilder._torqueGlbReady)
        || (modelKey === 'tues' && Bike3DBuilder._tuesGlbReady)
        || (modelKey === 'status2' && Bike3DBuilder._status2GlbReady)
        || (modelKey === 'demo11' && Bike3DBuilder._demo11GlbReady);
      const v10FoxFlag = Bike3DBuilder._isV10Fox40Fork(forkSpec) ? (Bike3DBuilder._v10GlbReady ? 1 : 0) : 0;
      const rigKey = `${modelKey}|${forkSpec ? forkSpec.id : ''}|${shockSpec ? shockSpec.id : ''}|glb:${glbReadyFlag ? 1 : 0}|f40:${v10FoxFlag}`;

      if (!this._activeRig || this._activeKey !== rigKey) {
        if (this._activeRig) this._pivot.remove(this._activeRig.root);
        this._activeRig = Bike3DBuilder.buildBikeRig(modelKey, forkSpec, shockSpec, pb);
        this._activeKey = rigKey;
        sr.restModelKey = null;
        this._pivot.add(this._activeRig.root);
      }

      if (this._prepPivot) this._prepPivot.visible = false;
      this._pivot.visible = true;
      if (this._floor) this._floor.visible = true;
      if (this._ring) this._ring.visible = true;
      this._scene.background.setHex(0x090f1d);

      Bike3DBuilder.updateBikeRig(this._activeRig, pb, { hideCranks: sr.hideCranks });
      if (this._activeRig.riderGroup) this._activeRig.riderGroup.visible = false;

      this._pivot.rotation.set(0, 0, 0);
      this._pivot.position.set(0, 0, 0);
      this._activeRig.root.position.set(0, 0, 0);
      this._activeRig.root.rotation.set(0, 0, 0);
      this._activeRig.root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(this._activeRig.root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      // Anchor lowest tire point flush at y = 0 so the bike compresses downward onto the stationary studio floor!
      this._activeRig.root.position.set(-center.x, -box.min.y, -center.z);
      this._pivot.rotation.y = sr.yaw;

      if (sr.restModelKey !== rigKey) {
        sr.restModelKey = rigKey;
        sr.restSizeX = size.x;
        sr.restSizeY = size.y;
        sr.restSizeZ = size.z;
      }

      this._renderer.setSize(needW, needH, false);

      const aspect = needW / needH;
      this._camera.aspect = aspect;
      if (sr.freeFly) {
        this._camera.fov = 38;
        const cp = Math.cos(sr.flyPitch);
        const lx = sr.flyPos.x + Math.sin(sr.flyYaw) * cp;
        const ly = sr.flyPos.y + Math.sin(sr.flyPitch);
        const lz = sr.flyPos.z - Math.cos(sr.flyYaw) * cp;
        this._camera.position.set(sr.flyPos.x, sr.flyPos.y, sr.flyPos.z);
        this._camera.lookAt(lx, ly, lz);
      } else {
        this._camera.fov = 30;
        const fovRad = this._camera.fov * Math.PI / 180;
        const halfH = Math.max(0.55, sr.restSizeY * 0.62);
        const halfW = Math.max(0.95, Math.hypot(sr.restSizeX, sr.restSizeZ) * 0.56);
        const distY = halfH / Math.tan(fovRad * 0.5);
        const distX = halfW / (Math.tan(fovRad * 0.5) * aspect);
        const dist = Math.max(distY, distX) * 1.12 * sr.zoom;

        const sideShift = (!sr.uiHidden && logW > 780) ? -0.30 * sr.zoom : 0.0;
        const targetY = sr.restSizeY * 0.48;
        this._camera.position.set(sideShift, targetY + Math.sin(sr.pitch) * dist, Math.cos(sr.pitch) * dist);
        this._camera.lookAt(sideShift, targetY, 0);
      }
      this._camera.updateProjectionMatrix();

      this._renderer.render(this._scene, this._camera);

      pCtx.save();
      pCtx.setTransform(1, 0, 0, 1, 0, 0);
      pCtx.clearRect(0, 0, needW, needH);
      pCtx.drawImage(this._renderer.domElement, 0, 0, needW, needH);
      pCtx.restore();
    } catch (err) {
      console.warn('[Bike3DPreview] Showroom render error:', err);
    } finally {
      tuning.bikeModel = prevModel;
      tuning.showRider = prevShowRider;
    }
  }
};
