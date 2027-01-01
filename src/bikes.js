// =========================================================================
// 8. BIKE & RIDER RENDERING (5 HIGH-REALISM ANIMATED MODELS)
// =========================================================================
function solveIK2(root, target, l1, l2, bendSign) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const d = Math.max(0.001, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const xm = root.x + (a * dx) / d;
  const ym = root.y + (a * dy) / d;
  return {
    x: xm + bendSign * (-dy * h) / d,
    y: ym + bendSign * (dx * h) / d
  };
}

function worldToLocal(b, wx, wy) {
  const c = Math.cos(b.ca);
  const s = Math.sin(b.ca);
  const dx = wx - b.cx;
  const dy = wy - b.cy;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

// Exact 2-circle rigid-length intersection solver (guaranteed NaN-free via clamping)
function solveCircleIntersect(p0, r0, p1, r1, side = 1) {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const rawD = Math.hypot(dx, dy) || 0.001;
  const minD = Math.abs(r0 - r1) + 0.01;
  const maxD = r0 + r1 - 0.01;
  const d = Math.max(minD, Math.min(maxD, rawD));
  const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r0 * r0 - a * a));
  const ux = dx / rawD;
  const uy = dy / rawD;
  return {
    x: p0.x + a * ux + side * (-uy * h),
    y: p0.y + a * uy + side * (ux * h)
  };
}

// Unified stepped multi-speed cassette, animated clutch derailleur & live gear chain
function drawDerailleurAndDrive(b, rx, ry, bb, opts = {}) {
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const minCogR = opts.minCogR || 4.8;
  const maxCogR = opts.maxCogR || 11.2;
  const cageLen = opts.cageLen || 13.5;
  const accentStroke = opts.accentStroke || '#94a3b8';
  const rings = opts.rings || 4;
  const cassette = b.cassette || [25, 21, 19, 17, 15, 13, 11];
  const minT = Math.min(...cassette);
  const maxT = Math.max(...cassette);
  const curT = (typeof b.displayCogT === 'number') ? b.displayCogT : cassette[b.gearIndex || 0];
  const cogFrac = maxT > minT ? Math.max(0, Math.min(1, (curT - minT) / (maxT - minT))) : 0.5;
  const activeCogR = minCogR + cogFrac * (maxCogR - minCogR);
  const swing = b.derCageSwing || 0;
  const pulleySpin = (b.crankAngle || 0) * 1.9 + (b.rear.spin || 0) * 0.6;

  // Stepped multi-ring cassette (back largest cog -> front smallest cog)
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(b.rear.spin || 0);
  for (let i = 0; i < rings; i++) {
    const t = rings > 1 ? 1 - i / (rings - 1) : 1;
    const rRing = minCogR + t * (maxCogR - minCogR);
    const isActive = Math.abs(rRing - activeCogR) <= ((maxCogR - minCogR) / rings) * 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, rRing, 0, Math.PI * 2);
    if (i === 0) {
      ctx.fillStyle = '#181e26';
      ctx.fill();
    }
    ctx.strokeStyle = isActive ? '#f8fafc' : (i % 2 === 0 ? '#64748b' : '#94a3b8');
    ctx.lineWidth = isActive ? 1.85 : 1.25;
    ctx.setLineDash([1.9, 1.3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Subtle active-cog metallic highlight ring (brief warm glint during automatic shift)
  ctx.beginPath();
  ctx.arc(rx, ry, activeCogR, 0, Math.PI * 2);
  ctx.strokeStyle = b.shiftFlash > 0 ? 'rgba(250, 204, 21, 0.78)' : 'rgba(248, 250, 252, 0.25)';
  ctx.lineWidth = b.shiftFlash > 0 ? 1.6 : 1.0;
  ctx.stroke();

  // Tight, realistic derailleur hanger, clutch knuckle & swinging lower tension cage
  const effCageLen = cageLen * 0.70;
  const hangerL = { x: 2.2, y: activeCogR * 0.45 + 1.8 };
  const upperPulleyL = { x: 4.2 + swing * 1.1, y: activeCogR + 2.6 };
  const cageAng = 1.42 - swing * 0.88; // swings forward smoothly with bigger cog / suspension chain growth
  const lowerPulleyL = {
    x: upperPulleyL.x + Math.cos(cageAng) * effCageLen,
    y: upperPulleyL.y + Math.sin(cageAng) * effCageLen
  };

  const toW = (p) => ({ x: rx + p.x * cA - p.y * sA, y: ry + p.x * sA + p.y * cA });
  const derBody = toW(hangerL);
  const jockeyTop = toW(upperPulleyL);
  const jockeyBot = toW(lowerPulleyL);

  // Chain routing: top run onto activeCogR (via optional high-pivot idler!) & tight steel lower return
  const chainTopY = -activeCogR * 0.92;
  const cogTopW = { x: rx - chainTopY * sA, y: ry + chainTopY * cA };
  const ringR = opts.chainringR || 8.8;
  const ringTopW = { x: bb.x + ringR * sA, y: bb.y - ringR * cA };
  const ringBotW = { x: bb.x - ringR * sA, y: bb.y + ringR * cA };
  const cogBotW = { x: rx + 2.5 * cA - (activeCogR * 0.65) * sA, y: ry + 2.5 * sA + (activeCogR * 0.65) * cA };

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.min(1.7, opts.chainWidth || 1.55);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cogTopW.x, cogTopW.y);
  if (opts.idlerPos) {
    ctx.lineTo(opts.idlerPos.x + 5.2 * sA, opts.idlerPos.y - 5.2 * cA);
  }
  ctx.lineTo(ringTopW.x, ringTopW.y);
  ctx.moveTo(ringBotW.x, ringBotW.y);
  ctx.lineTo(jockeyBot.x, jockeyBot.y);
  ctx.lineTo(jockeyTop.x, jockeyTop.y);
  ctx.lineTo(cogBotW.x, cogBotW.y);
  ctx.stroke();

  // Rear derailleur clutch body & sculpted cage arm
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  ctx.moveTo(rx + 1.5 * cA - 2.5 * sA, ry + 1.5 * sA + 2.5 * cA);
  ctx.lineTo(derBody.x, derBody.y);
  ctx.lineTo(jockeyTop.x, jockeyTop.y);
  ctx.lineTo(jockeyBot.x, jockeyBot.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(jockeyTop.x, jockeyTop.y);
  ctx.lineTo(jockeyBot.x, jockeyBot.y);
  ctx.stroke();

  // Spinning toothed upper guide & lower tension jockey pulleys
  [jockeyTop, jockeyBot].forEach((jp, idx) => {
    ctx.save();
    ctx.translate(jp.x, jp.y);
    ctx.rotate(pulleySpin * (idx === 0 ? -1 : 1));
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, idx === 0 ? 2.7 : 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentStroke;
    ctx.lineWidth = 0.95;
    ctx.setLineDash([1.3, 1.3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  });
}

function getCrankPedals(b, bb) {
  const angle = (typeof b.crankAngle === 'number') ? b.crankAngle : 0.08;
  const armLen = 15.5;
  const ang = b.ca + angle;
  const cosA = Math.cos(ang);
  const sinA = Math.sin(ang);
  return {
    near: { x: bb.x + cosA * armLen, y: bb.y + sinA * armLen },
    far: { x: bb.x - cosA * armLen, y: bb.y - sinA * armLen }
  };
}

function drawFlatPedal(pos, angle, pinColor = '#e2e8f0', isFar = false) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.fillStyle = isFar ? '#090d12' : '#111827';
  ctx.fillRect(-6.5, -2.3, 13, 4.6);
  ctx.strokeStyle = isFar ? '#1e293b' : '#475569';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-6.5, -2.3, 13, 4.6);
  if (!isFar) {
    ctx.fillStyle = pinColor;
    ctx.fillRect(-4.8, -3.2, 1.3, 1.2);
    ctx.fillRect(-0.6, -3.2, 1.3, 1.2);
    ctx.fillRect(3.4, -3.2, 1.3, 1.2);
    ctx.fillRect(-4.8, 2.1, 1.3, 1.1);
    ctx.fillRect(3.4, 2.1, 1.3, 1.1);
  }
  ctx.restore();
}

function drawCrankSet(b, bb, opts = {}) {
  if (b && b._srHideCranks) return;
  const ringR = opts.ringR || 9.6;
  const ringStroke = opts.ringStroke || '#94a3b8';
  const pinColor = opts.pinColor || '#e2e8f0';
  const boltR = opts.boltR || 3.5;
  const pedals = getCrankPedals(b, bb);

  // Far-side crank arm & pedal (darkened for 3D depth)
  drawTaperedTube(bb, pedals.far, 3.2, 2.2, '#090b0e', 0.05);
  drawFlatPedal(pedals.far, b.ca, pinColor, true);

  // Narrow-wide CNC chainring with spider cutouts & metallic teeth
  ctx.beginPath();
  ctx.arc(bb.x, bb.y, ringR, 0, Math.PI * 2);
  ctx.fillStyle = '#141920';
  ctx.fill();
  ctx.strokeStyle = ringStroke;
  ctx.lineWidth = 1.9;
  ctx.setLineDash([2.0, 1.7]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rotating chainring spider arms
  ctx.save();
  ctx.translate(bb.x, bb.y);
  ctx.rotate(b.ca + (b.crankAngle || 0));
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (ringR - 2.2), Math.sin(a) * (ringR - 2.2));
    ctx.stroke();
  }
  ctx.restore();

  // Foreground sculpted crank arm & flat pedal
  drawTaperedTube(bb, pedals.near, 3.8, 2.7, '#18181b', 0.28);
  if (opts.crankLabel) {
    ctx.save();
    ctx.translate(bb.x + (pedals.near.x - bb.x) * 0.55, bb.y + (pedals.near.y - bb.y) * 0.55);
    ctx.rotate(Math.atan2(pedals.near.y - bb.y, pedals.near.x - bb.x));
    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '900 3.6px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.crankLabel, 0, 1.3);
    ctx.restore();
  }
  drawPivotBolt(bb.x, bb.y, boltR);
  drawFlatPedal(pedals.near, b.ca, pinColor, false);
}

function drawBikeShadow(b) {
  if (b.loop && b.loop.active) return;
  const wheels = [b.rear];
  if (!b.forkSnapped) wheels.push(b.front);
  for (let i = 0; i < wheels.length; i++) {
    const w = wheels[i];
    const gy = getTerrainHeight(w.x);
    const airH = Math.max(0, gy - (w.y + w.radius));
    if (airH > 190) continue;
    const alpha = Math.max(0, 0.44 * (1 - airH / 190));
    const rx = w.radius * (0.92 + airH * 0.005);
    const ry = 4.5 + airH * 0.03;
    const norm = getTerrainNormal(w.x, getWoodSurfaceY(w.x) !== null);
    const slopeAng = Math.atan2(norm.ty, norm.tx);

    ctx.save();
    ctx.translate(w.x, gy + 1.5);
    ctx.rotate(slopeAng);
    const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    sg.addColorStop(0, `rgba(4, 8, 12, ${alpha.toFixed(3)})`);
    sg.addColorStop(0.65, `rgba(4, 8, 12, ${(alpha * 0.45).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(4, 8, 12, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawArcText(text, radius, centerAngle, stepRad, color, font, isBottom = false) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = stepRad * (text.length - 1);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') continue;
    const offset = -total * 0.5 + i * stepRad;
    const a = isBottom ? (centerAngle - offset) : (centerAngle + offset);
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, isBottom ? radius : -radius);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawDHWheel(w, isFront, model) {
  const r = w.radius;
  const spinSpeed = Math.abs(w.angularVel || 0);
  const blurFactor = Math.max(0, Math.min(1, (spinSpeed - 10) / 28));

  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(w.spin);

  // Chunky knobby DH/Enduro/DJ tire carcass with radial rubber depth
  const tireGrad = ctx.createRadialGradient(0, 0, r * 0.68, 0, 0, r);
  tireGrad.addColorStop(0, '#090b0f');
  tireGrad.addColorStop(0.45, '#191d24');
  tireGrad.addColorStop(0.85, '#111419');
  tireGrad.addColorStop(1, '#07090c');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = tireGrad;
  ctx.fill();

  // Tire sidewall contour & subtle rubber specular ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Sculpted tire tread knobs (tight micro-knobby DJ pattern on Propain Trickshot)
  if (model === 'trickshot') {
    const knobCount = 40;
    ctx.fillStyle = '#07090c';
    for (let i = 0; i < knobCount; i++) {
      const a = (i / knobCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(r - 1.6, -1.5, 2.5, 3.0);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(r - 0.6, -1.2, 1.3, 0.8);
      ctx.fillStyle = '#07090c';
      ctx.restore();
    }
  } else {
    const knobCount = 32;
    ctx.fillStyle = '#07090c';
    for (let i = 0; i < knobCount; i++) {
      const a = (i / knobCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(r - 2.8, -2.0, 4.6, 4.0);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(r - 1.2, -1.6, 2.2, 1.0);
      ctx.fillStyle = '#07090c';
      ctx.restore();
    }
  }

  // Deep-dish inner rim & hollow center
  const rimR = r * 0.72;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1117';
  ctx.fill();
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = '#1f252e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rimR - 1.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Brand-accurate rim accent patches per bike model
  if (model === 'capra' || model === 'capra_legacy') {
    // Crankbrothers Synthesis subtle silver-white rim badge patches + Presta valve stem
    ctx.save();
    ctx.translate(0, -rimR + 0.5);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-3.6, -1.3, 7.2, 2.6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1.8, -0.6, 3.6, 1.2);
    ctx.restore();
    ctx.save();
    ctx.translate(0, rimR - 0.5);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-3.6, -1.3, 7.2, 2.6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1.8, -0.6, 3.6, 1.2);
    ctx.fillRect(-0.7, -5.8, 1.4, 4.4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-0.4, -6.8, 0.8, 1.1);
    ctx.restore();
  } else if (model === 'v10' || model === 'v10_legacy') {
    // Signature bright-red rectangular RESERVE rim badge & black Presta valve stem
    ctx.save();
    ctx.translate(0, rimR);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-5.2, -1.6, 10.4, 3.2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3.6, -0.45, 7.2, 0.9);
    // Short black Presta valve stem extending inward from the rim
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-0.8, -6.2, 1.6, 4.8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-0.5, -7.2, 1.0, 1.2);
    ctx.restore();
  } else if (model === 'commencal' || model === 'commencal_legacy') {
    // DT Swiss FR 541 curved rim decals + black/silver Presta valve stem
    drawArcText('FR 541', rimR - 1.2, 0, 0.11, '#f8fafc', '900 3.3px Inter, sans-serif', false);
    drawArcText('DT SWISS', rimR - 1.2, 0, 0.105, '#f8fafc', '900 3.1px Inter, sans-serif', true);
    // Presta valve stem extending inward from the rim
    ctx.save();
    ctx.translate(0, rimR);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-0.8, -6.0, 1.6, 4.6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-0.5, -7.0, 1.0, 1.2);
    ctx.restore();
  } else if (model === 'trickshot') {
    // Deep gloss-black DJ rim with tiny white square emblem near Presta valve stem
    ctx.beginPath();
    ctx.arc(0, 0, rimR, 0, Math.PI * 2);
    ctx.strokeStyle = '#0e1116';
    ctx.lineWidth = 4.0;
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -rimR + 0.6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-2.1, -1.6, 4.2, 3.2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1.1, -0.7, 2.2, 1.4);
    ctx.restore();
    ctx.save();
    ctx.translate(0, -rimR);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-0.7, 1.6, 1.4, 4.2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-0.4, 5.6, 0.8, 1.1);
    ctx.restore();
  } else if (model === 'monster' || model === 'monster_legacy') {
    // Deep gloss-black freeride rim with acid-lime badge patches & Presta valve stem
    ctx.save();
    ctx.translate(0, -rimR + 0.5);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(-5.0, -1.4, 10.0, 2.8);
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(-2.6, -0.5, 5.2, 1.0);
    ctx.restore();
    ctx.save();
    ctx.translate(0, rimR - 0.5);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(-5.0, -1.4, 10.0, 2.8);
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(-2.6, -0.5, 5.2, 1.0);
    ctx.fillRect(-0.7, -5.8, 1.4, 4.4);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(-0.4, -6.8, 0.8, 1.1);
    ctx.restore();
  } else if (model === 'coop' || model === 'coop_legacy' || model === 'coop33' || model === 'coop33_legacy' || model === 'habit3') {
    // Black alloy rim with Presta valve stem
    ctx.save();
    ctx.translate(0, rimR);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-0.7, -5.8, 1.4, 4.6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-0.4, -6.8, 0.8, 1.1);
    ctx.restore();
  } else if (model === 'metasx' || model === 'metasx_legacy' || model === 'tyee' || model === 'tyee_legacy') {
    // DT Swiss EX 1700 curved rim decals + Presta valve stem
    drawArcText('EX 1700', rimR - 1.2, 0, 0.105, '#f8fafc', '900 3.2px Inter, sans-serif', false);
    drawArcText('DT SWISS', rimR - 1.2, 0, 0.102, '#f8fafc', '900 3.1px Inter, sans-serif', true);
    ctx.save();
    ctx.translate(0, rimR);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-0.7, -5.8, 1.4, 4.6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-0.4, -6.8, 0.8, 1.1);
    ctx.restore();
  }

  // Subtle high-speed spoke motion-blur sheen ring
  if (blurFactor > 0.05) {
    const blurGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, rimR - 2);
    blurGrad.addColorStop(0, `rgba(203, 213, 225, ${(0.08 * blurFactor).toFixed(3)})`);
    blurGrad.addColorStop(0.65, `rgba(203, 213, 225, ${(0.14 * blurFactor).toFixed(3)})`);
    blurGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = blurGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rimR - 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3-cross tangent double-butted spokes (rear + front crossing layers) & brass nipples
  const spokeAlpha = 0.40 - blurFactor * 0.16;
  ctx.lineWidth = 0.95;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tx = Math.cos(a) * (rimR - 1.5);
    const ty = Math.sin(a) * (rimR - 1.5);
    // Leading spoke
    ctx.strokeStyle = model === 'grimdonut'
      ? `rgba(236, 72, 153, ${(spokeAlpha * 1.35).toFixed(3)})`
      : `rgba(148, 163, 184, ${(spokeAlpha * 0.72).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a + 0.55) * 5.2, Math.sin(a + 0.55) * 5.2);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    // Trailing spoke
    ctx.strokeStyle = model === 'grimdonut'
      ? `rgba(244, 114, 182, ${(spokeAlpha * 1.55).toFixed(3)})`
      : `rgba(226, 232, 240, ${spokeAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.55) * 5.2, Math.sin(a - 0.55) * 5.2);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    // Brass spoke nipple
    ctx.fillStyle = '#d4a024';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (rimR - 2.4), Math.sin(a) * (rimR - 2.4), 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clear translucent plastic spoke reflectors + chunky 500W brushless rear hub motor on Qlife CityOne 2.0
  if (model === 'cityone' || model === 'cityone_legacy') {
    ctx.save();
    ctx.rotate(isFront ? 0.55 : -0.62);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.lineWidth = 0.8;
    ctx.fillRect(rimR * 0.46, -2.1, rimR * 0.34, 4.2);
    ctx.strokeRect(rimR * 0.46, -2.1, rimR * 0.34, 4.2);
    ctx.restore();
    if (!isFront) {
      // Chunky 500W brushless rear hub motor drum
      const hubGrad = ctx.createRadialGradient(-2, -2, 1.5, 0, 0, 11.2);
      hubGrad.addColorStop(0, '#334155');
      hubGrad.addColorStop(0.55, '#181c22');
      hubGrad.addColorStop(1, '#090b0f');
      ctx.beginPath();
      ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
      ctx.fillStyle = hubGrad;
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.setLineDash([2.0, 2.2]);
      ctx.beginPath();
      ctx.arc(0, 0, 8.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Vented floating disc brake rotor (Trickshot DJ has compact 160mm rear-only rotor; Co-op/CityOne 160mm; larger DH rotor on V10/Commencal/Monster)
  if (!((model === 'trickshot' || model === 'trickshot_legacy') && isFront)) {
    const isBigDhRotor = model === 'v10' || model === 'v10_legacy' || model === 'commencal' || model === 'commencal_legacy' || model === 'monster';
    const rotR = r * ((model === 'trickshot' || model === 'trickshot_legacy') ? 0.34 : (model === 'coop' || model === 'coop_legacy' || model === 'cityone' || model === 'cityone_legacy') ? 0.35 : (model === 'coop33' || model === 'coop33_legacy') ? 0.38 : (isBigDhRotor ? 0.43 : 0.39));
    // Black CNC floating carrier spider arms
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rotR * 0.88, Math.sin(a) * rotR * 0.88);
      ctx.stroke();
      // Floating rivet pin
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rotR * 0.82, Math.sin(a) * rotR * 0.82, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    // Outer stainless steel braking track with metallic sheen
    ctx.beginPath();
    ctx.arc(0, 0, rotR, 0, Math.PI * 2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = isBigDhRotor ? 3.2 : 3.0;
    ctx.stroke();
    // Cooling vents around rotor track
    ctx.strokeStyle = '#0d141a';
    ctx.lineWidth = 1.25;
    ctx.setLineDash(isBigDhRotor ? [1.8, 2.5] : [2.0, 3.0]);
    ctx.beginPath();
    ctx.arc(0, 0, rotR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (isBigDhRotor) {
      // Subtle stainless wave outer rim ring for SRAM HS2 / Centerline look
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, rotR + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Tire sidewall branding
  ctx.font = '900 6.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  if (model === 'demo11') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('CANNIBAL T9', 0, -r * 0.79);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('S-WORKS', 0, r * 0.84);
  } else if (model === 'status2') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(isFront ? 'BUTCHER T9' : 'BUTCHER T9', 0, -r * 0.79);
    ctx.fillStyle = '#eab308';
    ctx.fillText('SPECIALIZED', 0, r * 0.84);
  } else if (model === 'v10' || model === 'v10_legacy' || model === 'nomad' || model === 'grimdonut' || model === 'sender' || model === 'torque' || model === 'tues') {
    ctx.fillStyle = (model === 'sender' || model === 'torque') ? '#94a3b8' : '#e2e8f0';
    ctx.fillText((model === 'nomad' || model === 'sender' || model === 'torque') && !isFront ? 'MINION DHR II' : 'ASSEGAI', 0, -r * 0.79);
    ctx.fillStyle = (model === 'grimdonut' || model === 'tues') ? '#f8fafc' : (model === 'sender' || model === 'torque') ? '#94a3b8' : '#facc15';
    ctx.fillText('MAXXIS', 0, r * 0.85);
  } else if (model === 'commencal' || model === 'commencal_legacy') {
    // Curved sidewall branding hugging cleanly inside tire carcass radius (left-to-right)
    drawArcText('SCHWALBE GRAVITY', r * 0.84, 0.14, 0.082, '#f1f5f9', '900 3.3px Inter, sans-serif', true);
    drawArcText('PRO', r * 0.84, -0.74, 0.095, '#38bdf8', '900 3.5px Inter, sans-serif', true);
  } else if (model === 'capra' || model === 'capra_legacy') {
    // Curved Continental Kryptotal sidewall branding cleanly inside tire carcass radius
    drawArcText('KRYPTOTAL', r * 0.84, 0, 0.092, '#f1f5f9', '900 3.5px Inter, sans-serif', false);
    drawArcText('Continental', r * 0.84, 0, 0.088, '#e2e8f0', '800 3.4px Inter, sans-serif', true);
  } else if (model === 'trickshot' || model === 'trickshot_legacy') {
    // Stealth dark-grey Schwalbe Billy Bonkers curved sidewall lettering
    drawArcText('SCHWALBE', r * 0.83, 0, 0.095, '#525866', '800 3.2px Inter, sans-serif', false);
    drawArcText('BILLY BONKERS', r * 0.83, 0, 0.088, '#525866', '800 3.1px Inter, sans-serif', true);
  } else if (model === 'coop' || model === 'coop_legacy') {
    // Curved Kenda Kadre XC/trail sidewall branding
    drawArcText('KADRE', r * 0.83, 0, 0.10, '#f1f5f9', '800 3.2px Inter, sans-serif', false);
    drawArcText('KENDATIRE.COM', r * 0.83, 0, 0.082, '#e2e8f0', '800 2.9px Inter, sans-serif', true);
  } else if (model === 'coop33' || model === 'coop33_legacy' || model === 'habit3') {
    // Curved Maxxis trail sidewall branding
    drawArcText(model === 'habit3' && isFront ? 'DISSECTOR' : 'REKON', r * 0.84, 0, 0.10, '#f1f5f9', '900 3.3px Inter, sans-serif', false);
    drawArcText('EXO TR', r * 0.84, 0.62, 0.075, '#f87171', '800 2.4px Inter, sans-serif', false);
    drawArcText('MAXXIS', r * 0.84, 0, 0.105, '#f8fafc', '900 3.6px Inter, sans-serif', true);
  } else if (model === 'metasx' || model === 'metasx_legacy') {
    // Schwalbe Gravity (rear) / Trail Pro (front, blue PRO)
    if (isFront) {
      drawArcText('SCHWALBE TRAIL', r * 0.84, 0.12, 0.082, '#f1f5f9', '900 3.2px Inter, sans-serif', true);
      drawArcText('PRO', r * 0.84, -0.72, 0.092, '#38bdf8', '900 3.4px Inter, sans-serif', true);
    } else {
      drawArcText('SCHWALBE GRAVITY', r * 0.84, 0, 0.080, '#f1f5f9', '900 3.2px Inter, sans-serif', true);
    }
  } else if (model === 'tyee' || model === 'tyee_legacy') {
    // Schwalbe Albert Gravity (rear) / Magic Mary Gravity (front)
    if (isFront) {
      drawArcText('MAGIC MARY GRAVITY', r * 0.84, 0, 0.074, '#f1f5f9', '900 3.0px Inter, sans-serif', true);
    } else {
      drawArcText('ALBERT GRAVITY', r * 0.84, 0, 0.080, '#f1f5f9', '900 3.1px Inter, sans-serif', true);
    }
  } else {
    drawArcText('MONSTER DH', r * 0.84, 0, 0.092, '#a3e635', '900 3.5px Inter, sans-serif', false);
    drawArcText('400MM', r * 0.84, 0, 0.105, '#f1f5f9', '900 3.3px Inter, sans-serif', true);
  }

  // CNC Hub shell, flange & thru-axle center
  const hubGrad = ctx.createRadialGradient(-1.5, -1.5, 1, 0, 0, 6.2);
  hubGrad.addColorStop(0, '#64748b');
  hubGrad.addColorStop(0.6, '#1e293b');
  hubGrad.addColorStop(1, '#090d12');
  ctx.beginPath();
  ctx.arc(0, 0, 6.0, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#090d12';
  ctx.fill();
  ctx.restore();
}

function drawPivotBolt(x, y, r = 3.2) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#cbd5e1');
  g.addColorStop(0.45, '#334155');
  g.addColorStop(1, '#0f172a');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#06080b';
  ctx.fill();
}

function drawTaperedTube(p0, p1, r0, r1, fillStyle, highlightAlpha = 0.2) {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.beginPath();
  ctx.moveTo(p0.x + nx * r0, p0.y + ny * r0);
  ctx.lineTo(p1.x + nx * r1, p1.y + ny * r1);
  ctx.lineTo(p1.x - nx * r1, p1.y - ny * r1);
  ctx.lineTo(p0.x - nx * r0, p0.y - ny * r0);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();

  // Cylindrical 3D cross-tube shading overlay (upper specular + lower ambient occlusion)
  if (highlightAlpha > 0) {
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    const mr = (r0 + r1) * 0.5;
    const shade = ctx.createLinearGradient(mx + nx * mr, my + ny * mr, mx - nx * mr, my - ny * mr);
    shade.addColorStop(0, `rgba(255, 255, 255, ${(highlightAlpha * 0.85).toFixed(3)})`);
    shade.addColorStop(0.32, `rgba(255, 255, 255, ${(highlightAlpha * 1.15).toFixed(3)})`);
    shade.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = shade;
    ctx.fill();

    // Subtle crisp edge sheen
    ctx.strokeStyle = `rgba(255, 255, 255, ${(highlightAlpha * 0.75).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(p0.x + nx * (r0 * 0.52), p0.y + ny * (r0 * 0.52));
    ctx.lineTo(p1.x + nx * (r1 * 0.52), p1.y + ny * (r1 * 0.52));
    ctx.stroke();
  }
}

function drawCoilShock(x0, y0, x1, y1, springColor, bodyColor) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  // Damper shaft & body
  ctx.strokeStyle = bodyColor || '#18181b';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // Coil windings
  const coils = 6;
  ctx.strokeStyle = springColor || '#111827';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < coils; i++) {
    const tA = 0.16 + (i / coils) * 0.66;
    const tB = 0.16 + ((i + 0.65) / coils) * 0.66;
    ctx.beginPath();
    ctx.moveTo(x0 + dx * tA - px * 4.8, y0 + dy * tA - py * 4.8);
    ctx.lineTo(x0 + dx * tB + px * 4.8, y0 + dy * tB + py * 4.8);
    ctx.stroke();
  }
  drawPivotBolt(x0, y0, 2.4);
  drawPivotBolt(x1, y1, 2.4);
}

function traceRoundedPoly(pts, rad) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = prev.x - curr.x, v1y = prev.y - curr.y;
    const v2x = next.x - curr.x, v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const r = Math.min(rad, l1 * 0.35, l2 * 0.35);
    const sPt = { x: curr.x + (v1x / l1) * r, y: curr.y + (v1y / l1) * r };
    const ePt = { x: curr.x + (v2x / l2) * r, y: curr.y + (v2y / l2) * r };
    if (i === 0) ctx.moveTo(sPt.x, sPt.y);
    else ctx.lineTo(sPt.x, sPt.y);
    ctx.quadraticCurveTo(curr.x, curr.y, ePt.x, ePt.y);
  }
  ctx.closePath();
}

function drawV10Frame(b) {
  // =======================================================================
  // PHOTO-ACCURATE SANTA CRUZ V10 8 (GLOSS RED CARBON / SILVER VPP / DHX2)
  // Unified sculpted carbon silhouette with BOTH open frame cutouts
  // (front triangle + seat-mast triangle), vertical silver CNC upper VPP
  // link, exposed diagonal black Fox DHX2 coil shock, ribbed chainstay
  // guard, RESERVE rims & Burgtec cockpit/seatpost details.
  // =======================================================================
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const lw = (x, y) => localToWorld(b, x, y);
  const bb = lw(-12, 23);
  const seatPostCollar = lw(-27.5, -31);
  const seatPostTop = lw(-31.5, -43.5);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const comp = Math.max(0, Math.min(1, b.rear.compressionPct));

  // --- EXACT RIGID-LENGTH COUNTER-ROTATING VPP KINEMATICS (BIKE-LOCAL SPACE) ---
  const rearL = worldToLocal(b, rx, ry);
  const upperPivotL = { x: -16, y: -12 };
  const lowerPivotL = { x: -14, y: 20 };
  const shockFrontL = { x: 2, y: -3 };

  // Constant rigid frame link & swingarm lengths solved directly from live rear axle
  const ssPivotL = solveCircleIntersect(upperPivotL, 13.5, rearL, 69.0, -1);
  const csPivotL = solveCircleIntersect(lowerPivotL, 10.8, rearL, 58.0, 1);

  // Lower VPP bellcrank shock eyelet moves rigidly with the solved chainstay link
  const csAng = Math.atan2(csPivotL.y - lowerPivotL.y, csPivotL.x - lowerPivotL.x);
  const shockAng = csAng + 0.68;
  const shockRearL = {
    x: lowerPivotL.x + Math.cos(shockAng) * 9.8,
    y: lowerPivotL.y + Math.sin(shockAng) * 9.8
  };

  const lowerPivot = lw(lowerPivotL.x, lowerPivotL.y);
  const upperPivot = lw(upperPivotL.x, upperPivotL.y);
  const shockFront = lw(shockFrontL.x, shockFrontL.y);
  const shockRear = lw(shockRearL.x, shockRearL.y);
  const csPivot = lw(csPivotL.x, csPivotL.y);
  const ssPivot = lw(ssPivotL.x, ssPivotL.y);

  // --- 1. ANIMATED 7-SPEED SRAM X01 DH CASSETTE, CLUTCH DERAILLEUR & LIVE GEAR CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8,
    maxCogR: 10.8,
    cageLen: 12.2,
    chainringR: 8.8,
    rings: 4,
    chainWidth: 1.55,
    accentStroke: '#94a3b8'
  });

  // --- 2. REAR BRAKE CALIPER & V10 CARBON REAR TRIANGLE ---
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.5, rCal.y - 1.5, 3, 3);

  // Straight red carbon chainstay & seatstay
  drawTaperedTube({ x: rx, y: ry }, csPivot, 3.8, 5.2, '#c81e1e', 0.16);
  drawTaperedTube({ x: rx, y: ry }, ssPivot, 3.6, 4.9, '#e02424', 0.24);
  drawTaperedTube(csPivot, ssPivot, 2.8, 2.8, '#991b1b', 0.12);

  // Iconic thick molded black ribbed rubber chainstay protector (~75% coverage with silencing nubs)
  const csDx = csPivot.x - rx;
  const csDy = csPivot.y - ry;
  const csLen = Math.hypot(csDx, csDy) || 1;
  const csUx = csDx / csLen;
  const csUy = csDy / csLen;
  const csNx = csUy;
  const csNy = -csUx;
  const g0 = { x: rx + csDx * 0.14 + csNx * 1.6, y: ry + csDy * 0.14 + csNy * 1.6 };
  const g1 = { x: rx + csDx * 0.86 + csNx * 1.8, y: ry + csDy * 0.86 + csNy * 1.8 };
  ctx.strokeStyle = '#0f141b';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(g0.x, g0.y);
  ctx.lineTo(g1.x, g1.y);
  ctx.stroke();
  // Molded ribbed rubber silencing nubs along top edge of protector
  ctx.fillStyle = '#18202c';
  for (let i = 0; i < 6; i++) {
    const t = 0.20 + i * 0.11;
    const nxP = rx + csDx * t + csNx * 4.5;
    const nyP = ry + csDy * t + csNy * 4.5;
    ctx.beginPath();
    ctx.arc(nxP, nyP, 1.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp miniature white VPP logo decal on the forward seatstay
  const ssAng = Math.atan2(ssPivot.y - ry, ssPivot.x - rx);
  ctx.save();
  ctx.translate(rx + (ssPivot.x - rx) * 0.82, ry + (ssPivot.y - ry) * 0.82);
  ctx.rotate(ssAng);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.font = '900 4.8px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VPP', 0, 1.8);
  ctx.restore();

  drawPivotBolt(rx, ry, 4.0);

  // --- 3. EXPOSED DIAGONAL FOX DHX2 FACTORY COIL SHOCK (JET-BLACK COIL + PIGGYBACK) ---
  b._wbShockA = { x: shockFront.x, y: shockFront.y };
  b._wbShockB = { x: shockRear.x, y: shockRear.y };
  if (!b._wbHideShock) {
  const _v10Key = (tuning.bikeModel === 'v10_legacy') ? 'v10_legacy' : 'v10';
  const _customSh = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[_v10Key] && bikeCustomizations[_v10Key].shock) ? getBikeShockSpec(_v10Key) : null;
  if (_customSh && _customSh.id !== 'fox_dhx2') {
    drawCustomRearShock(shockFront, shockRear, _customSh, Math.max(36, Math.hypot(shockFront.x - shockRear.x, shockFront.y - shockRear.y) / Math.max(0.55, 1 - (b.rear.compressionPct || 0) * 0.35)), b.rear.maxCompPct || b.rear.compressionPct, true);
  } else {
  const sdx = shockFront.x - shockRear.x;
  const sdy = shockFront.y - shockRear.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  const spx = -suy;
  const spy = sux;

  const bodyLen = Math.min(13.5, sLen * 0.48);
  const bodyEnd = { x: shockFront.x - sux * bodyLen, y: shockFront.y - suy * bodyLen };

  // Gloss-black Fox piggyback reservoir tucked neatly above the upper-front shock body
  const pb0 = { x: shockFront.x - sux * 2 - spx * 6.8, y: shockFront.y - suy * 2 - spy * 6.8 };
  const pb1 = { x: shockFront.x - sux * 13.0 - spx * 6.8, y: shockFront.y - suy * 13.0 - spy * 6.8 };
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pb0.x, pb0.y);
  ctx.lineTo(pb1.x, pb1.y);
  ctx.stroke();
  // Tiny orange FOX piggyback badge & blue/orange dial dots
  const pbMid = { x: (pb0.x + pb1.x) * 0.5, y: (pb0.y + pb1.y) * 0.5 };
  ctx.fillStyle = '#f97316';
  ctx.fillRect(pbMid.x - 1.9, pbMid.y - 1.1, 3.8, 2.2);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(pb1.x, pb1.y, 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Telescoping chrome damper shaft + black MCU bottom-out bumper
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(shockRear.x, shockRear.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();
  ctx.strokeStyle = '#05070a';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(bodyEnd.x, bodyEnd.y);
  ctx.lineTo(bodyEnd.x - sux * 3.2, bodyEnd.y - suy * 3.2);
  ctx.stroke();

  // Gloss-black anodized main damper body
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 6.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockFront.x, shockFront.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();

  // Chunky glossy jet-black Fox steel coil windings with crisp specular sheen
  const springStart = 3.8;
  const springEnd = Math.max(springStart + 9, sLen - 3.8);
  const springSpan = springEnd - springStart;
  const coils = 6;
  for (let i = 0; i < coils; i++) {
    const dA = springStart + (i / coils) * springSpan;
    const dB = springStart + ((i + 0.62) / coils) * springSpan;
    const pA = { x: shockRear.x + sux * dA - spx * 4.9, y: shockRear.y + suy * dA - spy * 4.9 };
    const pB = { x: shockRear.x + sux * dB + spx * 4.9, y: shockRear.y + suy * dB + spy * 4.9 };
    ctx.strokeStyle = '#07090c';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(pA.x + spx * 0.4, pA.y + spy * 0.4);
    ctx.lineTo(pB.x - spx * 0.8, pB.y - spy * 0.8);
    ctx.stroke();
  }
  drawPivotBolt(shockFront.x, shockFront.y, 2.7);
  }
  }

  // --- 4. UNIFIED SCULPTED GLOSS-RED CARBON MAIN FRAME (EVEN-ODD CUTOUTS!) ---
  const pO = [
    lw(25, -51), lw(31, -54), lw(38, -38), lw(10, 16), lw(-2, 26),
    lw(-14, 27), lw(-18, 19), lw(-7, 16), lw(1, 8), lw(0, -5),
    lw(-13, -9), lw(-21, -12), lw(-30, -30), lw(-24, -32), lw(-19, -22),
    lw(-5, -24)
  ];
  // Front triangle open window above SANTA CRUZ downtube
  const pF = [lw(24, -40), lw(8, -9), lw(4, -24)];
  // Iconic horizontal rounded triangle cutout under the seat-mast horn
  const pR = [lw(-16, -15), lw(-2, -13), lw(-3, -20)];

  ctx.beginPath();
  traceRoundedPoly(pO, 3.2);
  traceRoundedPoly(pF, 3.4);
  traceRoundedPoly(pR, 2.2);

  // Glossy Santa Cruz Vermilion Red carbon gradient
  const gTop = lw(32, -52);
  const gBot = lw(-10, 26);
  const frameGrad = ctx.createLinearGradient(gTop.x, gTop.y, gBot.x, gBot.y);
  frameGrad.addColorStop(0, '#ef3b32');
  frameGrad.addColorStop(0.45, '#dc2626');
  frameGrad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = frameGrad;
  ctx.fill('evenodd');

  // Subtle dark ambient shadow along inner carbon edges for molded 3D thickness
  ctx.save();
  ctx.strokeStyle = 'rgba(80, 10, 10, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  traceRoundedPoly(pF, 3.4);
  traceRoundedPoly(pR, 2.2);
  ctx.stroke();
  ctx.restore();

  // Seamless glossy top-edge clearcoat reflection sweeping top tube & seat-mast curve
  const hl0 = lw(25, -49);
  const hl1 = lw(-4, -23);
  const hl2 = lw(-19, -20.5);
  const hl3 = lw(-24.5, -30);
  ctx.strokeStyle = 'rgba(255, 230, 230, 0.42)';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hl0.x, hl0.y);
  ctx.lineTo(hl1.x, hl1.y);
  ctx.quadraticCurveTo(hl2.x, hl2.y, hl3.x, hl3.y);
  ctx.stroke();

  // Recessed black oval internal cable-routing port & rubber fork bumper on upper headtube
  const port = lw(26.5, -43);
  ctx.save();
  ctx.translate(port.x, port.y);
  ctx.rotate(b.ca - 0.96);
  ctx.fillStyle = '#0f141b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.8, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Molded matte-black carbon lower-downtube shuttle/rock guard
  const rg0 = lw(18, 2);
  const rg1 = lw(10, 17);
  const rg2 = lw(-3, 26);
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(rg0.x, rg0.y);
  ctx.lineTo(rg1.x, rg1.y);
  ctx.quadraticCurveTo(lw(4, 24).x, lw(4, 24).y, rg2.x, rg2.y);
  ctx.stroke();

  // Bold metallic silver-grey SANTA CRUZ lettering centered cleanly on the red downtube
  ctx.save();
  const logoPos = lw(21.7, -15.6);
  ctx.translate(logoPos.x, logoPos.y);
  ctx.rotate(b.ca - 1.092);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.font = '900 6.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SANTA CRUZ', 0.4, 2.6);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('SANTA CRUZ', 0, 2.2);
  ctx.restore();

  // --- 5. EXPOSED VERTICAL RAW-SILVER CNC UPPER VPP DOGBONE LINK ---
  const lDx = ssPivot.x - upperPivot.x;
  const lDy = ssPivot.y - upperPivot.y;
  const lLen = Math.hypot(lDx, lDy) || 1;
  const lAng = Math.atan2(lDy, lDx);
  ctx.save();
  ctx.translate(upperPivot.x, upperPivot.y);
  ctx.rotate(lAng);
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-3.6, -4.0, lLen + 7.2, 8.0, 4.0) : ctx.rect(-3.6, -4.0, lLen + 7.2, 8.0);
  ctx.fill();
  ctx.stroke();
  // Dark milled CNC weight-relief oval slot in center
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(3.2, -1.7, Math.max(2, lLen - 6.4), 3.4, 1.7) : ctx.rect(3.2, -1.7, Math.max(2, lLen - 6.4), 3.4);
  ctx.fill();
  ctx.restore();

  // Sculpted dark-anodized CNC lower VPP bellcrank
  ctx.beginPath();
  ctx.moveTo(lowerPivot.x, lowerPivot.y);
  ctx.lineTo(csPivot.x, csPivot.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#18181b';
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#64748b';
  ctx.stroke();

  drawPivotBolt(upperPivot.x, upperPivot.y, 3.0);
  drawPivotBolt(ssPivot.x, ssPivot.y, 2.8);
  drawPivotBolt(lowerPivot.x, lowerPivot.y, 3.2);
  drawPivotBolt(csPivot.x, csPivot.y, 2.8);
  drawPivotBolt(shockRear.x, shockRear.y, 2.6);

  // --- 6. BURGTEC SEATPOST & SLAMMED LOW-PROFILE DH SADDLE ---
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(lw(-27, -29).x, lw(-27, -29).y);
  ctx.lineTo(seatPostCollar.x, seatPostCollar.y);
  ctx.stroke();
  ctx.strokeStyle = '#141920';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(seatPostCollar.x, seatPostCollar.y);
  ctx.lineTo(seatPostTop.x, seatPostTop.y);
  ctx.stroke();
  // Subtle vertical white BURGTEC micro-text on seatpost
  ctx.save();
  const bp = lw(-29.8, -37.2);
  ctx.translate(bp.x, bp.y);
  ctx.rotate(b.ca - 1.88);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '800 3.0px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BURGTEC', 0, 1.0);
  ctx.restore();

  const railRear = lw(-40, -42.5);
  const railFront = lw(-25, -43);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  // Slammed nose-up matte-black Burgtec DH saddle
  const sTail = lw(-47, -45.5);
  const sMid = lw(-33, -44.5);
  const sNose = lw(-17, -46.5);
  const sBot = lw(-32, -42.5);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.5 * cA, sNose.y + 2.2 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2 * cA, sTail.y + 2.6 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // --- 7. DH CHAINGUIDE, 36T CHAINRING, ANIMATED XO CRANKS & FLAT PEDALS ---
  const cgTop = lw(-12, 13);
  const cgBot = lw(-9, 33);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cgTop.x - 4, cgTop.y - 2.4, 8, 4.8);
  ctx.beginPath();
  ctx.arc(cgBot.x, cgBot.y, 3.0, 0, Math.PI * 2);
  ctx.fill();

  drawCrankSet(b, bb, { ringR: 9.8, ringStroke: '#94a3b8', pinColor: '#e2e8f0', boltR: 3.5, crankLabel: 'XO' });
}

function drawCommencalFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE COMMENCAL SUPREME DH V5.2 (GLOSS BLACK / FOX FACTORY)
  // True 6-bar High Virtual Pivot (HVP) rear linkage + toothed idler pulley,
  // inverted compressing Fox Float X2 Kashima air shock with moving piggyback
  // & travel O-ring, sculpted piano gloss-black hydroformed frame with
  // evenodd cutouts, supremeDH seatstay & e*thirteen Helix drivetrain.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  // --- EXACT VERIFIED RIGID-LENGTH 6-BAR HVP KINEMATICS (BIKE-LOCAL SPACE) ---
  const bbL = { x: -12, y: 24 };
  const rockerPivotL = { x: -19.5, y: -10.0 }; // upper rocker pivot on split seat tube
  const idlerL = { x: -24.5, y: 5.5 };        // high-pivot idler frame pivot
  const lowPivotL = { x: -16.5, y: 15.5 };    // lower link frame pivot behind BB
  const shockBotL = { x: -5.5, y: 20.5 };     // fixed lower Float X2 mount on downtube bend

  // Bar 2 (Lower Link) + Bar 3 (Chainstay)
  const csFrontL = solveCircleIntersect(lowPivotL, 10.5, rearL, 60.0, -1);
  const cdx = csFrontL.x - rearL.x;
  const cdy = csFrontL.y - rearL.y;
  const cl = Math.hypot(cdx, cdy) || 1;
  const cux = cdx / cl;
  const cuy = cdy / cl;
  const cnx = cuy;
  const cny = -cux; // upward normal from chainstay (pointing toward -y)

  // Rear dropout seatstay pivot on tower above & slightly forward of rear axle
  const ssRearL = {
    x: rearL.x + cux * 5.5 + cnx * 6.5,
    y: rearL.y + cuy * 5.5 + cny * 6.5
  };

  // Bar 4 (High-Pivot Idler Control Link)
  const midKnuckleL = solveCircleIntersect(idlerL, 9.5, csFrontL, 14.5, 1);

  // Bar 5 (Seatstay) + Bar 6 (Upper Rocker Link)
  const rockerRearL = solveCircleIntersect(rockerPivotL, 14.5, ssRearL, 60.0, 1);
  const rearArmAng = Math.atan2(rockerRearL.y - rockerPivotL.y, rockerRearL.x - rockerPivotL.x);
  const frontArmAng = rearArmAng - 3.88;
  const shockTopL = {
    x: rockerPivotL.x + Math.cos(frontArmAng) * 13.0,
    y: rockerPivotL.y + Math.sin(frontArmAng) * 13.0
  };

  // Transform all kinematic joints into world space
  const bb = lw(bbL.x, bbL.y);
  const rockerPivot = lw(rockerPivotL.x, rockerPivotL.y);
  const idler = lw(idlerL.x, idlerL.y);
  const lowPivot = lw(lowPivotL.x, lowPivotL.y);
  const shockBot = lw(shockBotL.x, shockBotL.y);
  const csFront = lw(csFrontL.x, csFrontL.y);
  const ssRear = lw(ssRearL.x, ssRearL.y);
  const midKnuckle = lw(midKnuckleL.x, midKnuckleL.y);
  const rockerRear = lw(rockerRearL.x, rockerRearL.y);
  const shockTop = lw(shockTopL.x, shockTopL.y);

  // --- 1. ANIMATED 7-SPEED DH CASSETTE, DERAILLEUR & HIGH-PIVOT IDLER CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8,
    maxCogR: 10.8,
    cageLen: 12.2,
    chainringR: 9.2,
    rings: 4,
    chainWidth: 1.65,
    accentStroke: '#94a3b8',
    idlerPos: idler
  });

  // --- 2. REAR BRAKE CALIPER & GLOSS-BLACK 6-BAR REAR ASSEMBLY ---
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.5, rCal.y - 1.5, 3, 3);

  // Sculpted dark-anodized CNC lower link & HVP mid/idler control links
  const drawCncLink = (p0, p1, w, fill = '#18181b', edge = '#64748b') => {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(p0.x, p0.y);
    ctx.rotate(ang);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-w * 0.5, -w * 0.5, len + w, w, w * 0.5) : ctx.rect(-w * 0.5, -w * 0.5, len + w, w);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawCncLink(lowPivot, csFront, 5.4, '#18181b', '#64748b');
  drawCncLink(idler, midKnuckle, 5.0, '#27272a', '#64748b');
  drawCncLink(midKnuckle, csFront, 4.8, '#1e293b', '#64748b');

  // Chunky hydroformed gloss-black chainstay with 3 recessed weight-relief pockets
  drawTaperedTube({ x: rx, y: ry }, csFront, 4.2, 5.6, '#0f141b', 0.24);
  const wcsDx = csFront.x - rx;
  const wcsDy = csFront.y - ry;
  const wcsLen = Math.hypot(wcsDx, wcsDy) || 1;
  const wcsAng = Math.atan2(wcsDy, wcsDx);
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(wcsAng);
  ctx.fillStyle = '#05070a';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 3; i++) {
    const px = 14 + i * 13.5;
    const pw = 9.5;
    if (px + pw < wcsLen - 6) {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, -1.8, pw, 3.6, 1.4) : ctx.rect(px, -1.8, pw, 3.6);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Molded matte-black rubber chainstay slap guard along top edge
  const wcsNx = wcsDy / wcsLen;
  const wcsNy = -wcsDx / wcsLen;
  ctx.strokeStyle = '#07090d';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx + wcsDx * 0.16 + wcsNx * 3.8, ry + wcsDy * 0.16 + wcsNy * 3.8);
  ctx.lineTo(rx + wcsDx * 0.84 + wcsNx * 4.2, ry + wcsDy * 0.84 + wcsNy * 4.2);
  ctx.stroke();

  // Sculpted gloss-black rear dropout tower bridging rear axle & seatstay pivot
  drawTaperedTube({ x: rx, y: ry }, ssRear, 4.4, 3.6, '#141920', 0.24);

  // Straight hydroformed gloss-black seatstay
  drawTaperedTube(ssRear, rockerRear, 3.6, 4.8, '#141920', 0.26);

  // Crisp white supremeDH decal & micro team line along upper-mid seatstay
  const ssDx = rockerRear.x - ssRear.x;
  const ssDy = rockerRear.y - ssRear.y;
  const ssAng = Math.atan2(ssDy, ssDx);
  ctx.save();
  ctx.translate(ssRear.x + ssDx * 0.62, ssRear.y + ssDy * 0.62);
  ctx.rotate(ssAng);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 4.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('supremeDH', 0, 1.3);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '700 2.0px Inter, sans-serif';
  ctx.fillText('COMMENCAL DH RACE DEPT', 0, 3.3);
  ctx.restore();

  // Rear axle, dropout seatstay pivot, lower chainstay & mid knuckle bolts
  drawPivotBolt(rx, ry, 4.0);
  drawPivotBolt(ssRear.x, ssRear.y, 2.6);
  drawPivotBolt(csFront.x, csFront.y, 2.6);
  drawPivotBolt(midKnuckle.x, midKnuckle.y, 2.5);

  // --- 3. INVERTED COMPRESSING FOX FLOAT X2 FACTORY KASHIMA AIR SHOCK ---
  b._wbShockA = { x: shockTop.x, y: shockTop.y };
  b._wbShockB = { x: shockBot.x, y: shockBot.y };
  if (!b._wbHideShock) {
  const _commKey = (tuning.bikeModel === 'commencal_legacy') ? 'commencal_legacy' : 'commencal';
  const _customSh = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[_commKey] && bikeCustomizations[_commKey].shock) ? getBikeShockSpec(_commKey) : null;
  if (_customSh && _customSh.id !== 'fox_float_x2') {
    drawCustomRearShock(shockTop, shockBot, _customSh, 37.9, b.rear.maxCompPct || b.rear.compressionPct, true);
  } else {
  const sdx = shockTop.x - shockBot.x;
  const sdy = shockTop.y - shockBot.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const ux = sdx / sLen;   // unit vector pointing UP along shock toward shockTop
  const uy = sdy / sLen;
  const fx = -uy;          // forward normal pointing toward front of bike (+x when upright)
  const fy = ux;

  // Fixed lower gloss-black air can length (Kashima shaft visibly telescopes inside!)
  const canLen = Math.min(15.5, Math.max(8, sLen - 3.5));
  const canTop = { x: shockBot.x + ux * canLen, y: shockBot.y + uy * canLen };

  // Kashima gold inner damper shaft/body spanning shockTop -> canTop
  const kashGrad = ctx.createLinearGradient(
    shockTop.x - fx * 3.0, shockTop.y - fy * 3.0,
    shockTop.x + fx * 3.0, shockTop.y + fy * 3.0
  );
  kashGrad.addColorStop(0, '#9a6b12');
  kashGrad.addColorStop(0.38, '#f6d365');
  kashGrad.addColorStop(0.65, '#d4a024');
  kashGrad.addColorStop(1, '#7c530c');
  ctx.strokeStyle = kashGrad;
  ctx.lineWidth = 6.0;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(shockTop.x, shockTop.y);
  ctx.lineTo(canTop.x, canTop.y);
  ctx.stroke();

  // Crisp specular Kashima sheen stripe
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(shockTop.x - fx * 0.9, shockTop.y - fy * 0.9);
  ctx.lineTo(canTop.x - fx * 0.9, canTop.y - fy * 0.9);
  ctx.stroke();

  // Working travel-indicator sag O-ring recording peak rear shock stroke
  const exposedLen = sLen - canLen;
  if (exposedLen > 5.0) {
    const maxUsed = Math.max(b.rear.compressionPct || 0, b.rear.maxCompPct || 0);
    const minSLenAtMax = 37.9 - maxUsed * 17.1;
    const oDistFromTop = Math.max(3.6, Math.min(exposedLen - 1.2, minSLenAtMax - canLen));
    const ox = shockTop.x - ux * oDistFromTop;
    const oy = shockTop.y - uy * oDistFromTop;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(ox - fx * 3.4, oy - fy * 3.4);
    ctx.lineTo(ox + fx * 3.4, oy + fy * 3.4);
    ctx.stroke();
  }

  // Fixed oversized gloss-black lower air can (3D cylindrical shading)
  const canGrad = ctx.createLinearGradient(
    shockBot.x - fx * 4.6, shockBot.y - fy * 4.6,
    shockBot.x + fx * 4.6, shockBot.y + fy * 4.6
  );
  canGrad.addColorStop(0, '#05070a');
  canGrad.addColorStop(0.32, '#334155');
  canGrad.addColorStop(0.58, '#11161f');
  canGrad.addColorStop(1, '#040608');
  ctx.strokeStyle = canGrad;
  ctx.lineWidth = 9.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockBot.x, shockBot.y);
  ctx.lineTo(canTop.x, canTop.y);
  ctx.stroke();

  // Dust wiper seal collar & subtle step lip at top of black lower air can
  ctx.strokeStyle = '#07090d';
  ctx.lineWidth = 10.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(canTop.x - ux * 1.4, canTop.y - uy * 1.4);
  ctx.lineTo(canTop.x + ux * 1.2, canTop.y + uy * 1.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(canTop.x - fx * 4.8 + ux * 1.0, canTop.y - fy * 4.8 + uy * 1.0);
  ctx.lineTo(canTop.x + fx * 4.8 + ux * 1.0, canTop.y + fy * 4.8 + uy * 1.0);
  ctx.stroke();

  // Crisp metallic gold FOX micro-logo rotated along upper half of lower air can
  const shockAng = Math.atan2(uy, ux);
  ctx.save();
  ctx.translate(shockBot.x + ux * (canLen * 0.64), shockBot.y + uy * (canLen * 0.64));
  ctx.rotate(shockAng + Math.PI * 0.5);
  ctx.fillStyle = '#eab308';
  ctx.font = '900 3.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FOX', 0, 1.4);
  ctx.restore();

  // Moving upper shock head + forward-mounted piggyback reservoir (moves down on compression!)
  const headEnd = { x: shockTop.x + fx * 6.8, y: shockTop.y + fy * 6.8 };
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockTop.x - fx * 2.2, shockTop.y - fy * 2.2);
  ctx.lineTo(headEnd.x, headEnd.y);
  ctx.stroke();

  // Forward-mounted piggyback reservoir hanging DOWNWARD from moving upper head
  const pbTop = { x: shockTop.x + fx * 6.8 + ux * 0.6, y: shockTop.y + fy * 6.8 + uy * 0.6 };
  const pbBot = { x: pbTop.x - ux * 11.5, y: pbTop.y - uy * 11.5 };
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pbTop.x, pbTop.y);
  ctx.lineTo(pbBot.x, pbBot.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(pbTop.x - fx * 1.4, pbTop.y - fy * 1.4);
  ctx.lineTo(pbBot.x - fx * 1.4, pbBot.y - fy * 1.4);
  ctx.stroke();
  // Subtle metallic end-cap on piggyback
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(pbBot.x - fx * 2.4, pbBot.y - fy * 2.4);
  ctx.lineTo(pbBot.x + fx * 2.4, pbBot.y + fy * 2.4);
  ctx.stroke();
  // Tiny gold/black FLOAT X2 badge on piggyback reservoir
  ctx.save();
  ctx.translate((pbTop.x + pbBot.x) * 0.5, (pbTop.y + pbBot.y) * 0.5);
  ctx.rotate(shockAng + Math.PI * 0.5);
  ctx.fillStyle = '#05070a';
  ctx.fillRect(-3.6, -2.1, 7.2, 4.2);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 2.0px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLOAT', 0, -0.3);
  ctx.fillText('X2', 0, 1.5);
  ctx.restore();

  // Bright anodized BLUE compression dial on forward-top side of moving upper head
  const dialX = shockTop.x + fx * 3.8 + ux * 1.2;
  const dialY = shockTop.y + fy * 3.8 + uy * 1.2;
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(dialX, dialY, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(dialX - 0.4, dialY - 0.4, 1.1, 0, Math.PI * 2);
  ctx.fill();
  }
  }

  // --- 4. SCULPTED PIANO GLOSS-BLACK HYDROFORMED MAIN FRAME (EVEN-ODD CUTOUTS!) ---
  const pO = [
    lw(24, -50), lw(30.5, -53), lw(38, -36), lw(11, 16), lw(3, 25),
    lw(-6, 27.5), lw(-14, 27), lw(-19, 20), lw(-19.5, 4), lw(-22, -10),
    lw(-30.5, -31.5), lw(-25.5, -33), lw(-20, -23.5)
  ];
  // Wide front triangle open window framing the vertical Float X2 shock & piggyback
  const pF = [lw(25, -40), lw(5, 11), lw(-4, 21), lw(-14, 15), lw(-14.5, -18)];
  // Signature split seat-tube triangular gusset cutout right below top-tube junction
  const pS = [lw(-24.5, -24.5), lw(-18.5, -16), lw(-16.5, -21.5)];

  ctx.beginPath();
  traceRoundedPoly(pO, 3.2);
  traceRoundedPoly(pF, 3.4);
  traceRoundedPoly(pS, 1.8);

  const gTop = lw(32, -52);
  const gBot = lw(-10, 26);
  const frameGrad = ctx.createLinearGradient(gTop.x, gTop.y, gBot.x, gBot.y);
  frameGrad.addColorStop(0, '#263040');
  frameGrad.addColorStop(0.45, '#11161f');
  frameGrad.addColorStop(1, '#07090d');
  ctx.fillStyle = frameGrad;
  ctx.fill('evenodd');

  // Subtle crisp inner edge rim stroke for sculpted gloss hydroformed edges
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  traceRoundedPoly(pF, 3.4);
  traceRoundedPoly(pS, 1.8);
  ctx.stroke();
  ctx.restore();

  // Glossy clearcoat reflection sweeping top tube and upper downtube face
  const ttHl0 = lw(23.5, -48.5);
  const ttHl1 = lw(-19, -22.5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ttHl0.x, ttHl0.y);
  ctx.lineTo(ttHl1.x, ttHl1.y);
  ctx.stroke();

  const dtHl0 = lw(35.5, -35);
  const dtHl1 = lw(12.5, 11);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(dtHl0.x, dtHl0.y);
  ctx.lineTo(dtHl1.x, dtHl1.y);
  ctx.stroke();

  // Recessed black internal cable-routing port on upper headtube
  const port = lw(26.5, -43);
  ctx.save();
  ctx.translate(port.x, port.y);
  ctx.rotate(b.ca - 0.96);
  ctx.fillStyle = '#040608';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();

  // Molded matte-black rubber downtube rock/shuttle guard hugging lower curved bend under BB
  const rg0 = lw(16, 6);
  const rg1 = lw(10, 17);
  const rg2 = lw(2, 26);
  const rg3 = lw(-13, 27.5);
  ctx.strokeStyle = '#05070a';
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(rg0.x, rg0.y);
  ctx.lineTo(rg1.x, rg1.y);
  ctx.quadraticCurveTo(rg2.x, rg2.y, rg3.x, rg3.y);
  ctx.stroke();

  // Bold spaced metallic silver-white COMMENCAL lettering parallel along straight downtube
  const htBotPt = lw(35, -35);
  const dtBendPt = lw(10.5, 14.5);
  const dtAng = Math.atan2(htBotPt.y - dtBendPt.y, htBotPt.x - dtBendPt.x);
  ctx.save();
  ctx.translate(
    dtBendPt.x + (htBotPt.x - dtBendPt.x) * 0.44 - 0.8 * sA,
    dtBendPt.y + (htBotPt.y - dtBendPt.y) * 0.44 + 0.8 * cA
  );
  ctx.rotate(dtAng);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.font = '800 5.0px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('C O M M E N C A L', 0, 1.8);
  ctx.restore();

  // Subtle micro white spec graphic centered inside upper top tube
  ctx.save();
  const specPos = lw(10, -40.5);
  ctx.translate(specPos.x, specPos.y);
  ctx.rotate(Math.atan2(ttHl0.y - ttHl1.y, ttHl0.x - ttHl1.x));
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '800 2.5px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUPREME DH V5.2', 0, 0.9);
  ctx.restore();

  // --- 5. SCULPTED BLACK CNC UPPER ROCKER LINK (ON TOP OF SEAT TUBE!) & IDLER PULLEY ---
  ctx.beginPath();
  ctx.moveTo(rockerRear.x, rockerRear.y);
  ctx.lineTo(rockerPivot.x, rockerPivot.y);
  ctx.lineTo(shockTop.x, shockTop.y);
  ctx.closePath();
  ctx.fillStyle = '#14181f';
  ctx.fill();
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#14181f';
  ctx.stroke();
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  // Subtle dark CNC weight-relief slot on upper rocker
  const rMidX = (rockerRear.x + rockerPivot.x + shockTop.x) / 3;
  const rMidY = (rockerRear.y + rockerPivot.y + shockTop.y) / 3;
  ctx.save();
  ctx.translate(rMidX, rMidY);
  ctx.rotate(Math.atan2(shockTop.y - rockerRear.y, shockTop.x - rockerRear.x));
  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Linkage pivot bolts
  drawPivotBolt(rockerPivot.x, rockerPivot.y, 3.2);
  drawPivotBolt(rockerRear.x, rockerRear.y, 2.9);
  drawPivotBolt(shockTop.x, shockTop.y, 2.6);
  drawPivotBolt(shockBot.x, shockBot.y, 2.8);
  drawPivotBolt(lowPivot.x, lowPivot.y, 3.0);

  // Sleek compact black upper chain retention guide tab right above high-pivot idler
  ctx.save();
  ctx.translate(idler.x + 5.6 * sA, idler.y - 5.6 * cA);
  ctx.rotate(b.ca);
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-4.0, -2.0, 8.0, 3.6, 1.2) : ctx.rect(-4.0, -2.0, 8.0, 3.6);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();

  // Spinning spoked toothed CNC high-pivot idler pulley
  ctx.save();
  ctx.translate(idler.x, idler.y);
  ctx.rotate((b.rear.spin || 0) * 2.4);
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([1.6, 1.3]);
  ctx.stroke();
  ctx.setLineDash([]);
  // 5 spoked CNC cutouts
  ctx.fillStyle = '#05070a';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawPivotBolt(idler.x, idler.y, 2.8);

  // --- 6. SEATPOST, MATTE-BLACK DH SADDLE, e*thirteen CHAINGUIDE & HELIX CRANKS ---
  const collar0 = lw(-28, -31);
  const collar1 = lw(-29.5, -33.5);
  const postTop = lw(-33.5, -45);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(collar0.x, collar0.y);
  ctx.lineTo(collar1.x, collar1.y);
  ctx.stroke();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(collar1.x, collar1.y);
  ctx.lineTo(postTop.x, postTop.y);
  ctx.stroke();

  const railRear = lw(-41.5, -44);
  const railFront = lw(-26.5, -44.5);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  // Slim matte-black / dark-charcoal DH saddle with slight nose-up race angle
  const sTail = lw(-48.5, -47.5);
  const sMid = lw(-34.5, -46);
  const sNose = lw(-18.5, -48);
  const sBot = lw(-33.5, -44);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.5 * cA, sNose.y + 2.2 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2 * cA, sTail.y + 2.5 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Compact matte-black e*thirteen upper chain guide + lower bashguard/roller
  const cgTop = lw(-12, 14);
  const cgBot = lw(-9.5, 34);
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cgTop.x - 4.0, cgTop.y - 2.3, 8.0, 4.6, 1.2) : ctx.rect(cgTop.x - 4.0, cgTop.y - 2.3, 8.0, 4.6);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cgBot.x, cgBot.y, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawCrankSet(b, bb, { ringR: 9.6, ringStroke: '#64748b', pinColor: '#cbd5e1', boltR: 3.6, crankLabel: 'HELIX' });
}

function drawCapraFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE YT CAPRA CORE 4 UNCAGED (FOREST TEAL / METALLIC SILVER)
  // Unified sculpted carbon main frame with evenodd cutout & stepped silver
  // diagonal paint split, verified monotonic V4L 4-bar Horst-link linkage,
  // telescoping Fox DHX2 orange coil shock + piggyback, tool pack, UNCGD
  // chainstay, 12-speed GX Eagle drivetrain & YT Postman dropper.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  // --- EXACT VERIFIED RIGID-LENGTH V4L 4-BAR HORST-LINK KINEMATICS (BIKE-LOCAL SPACE) ---
  // Shock length verified monotonic: 46.17px (0%) -> 40.25px (22%) -> 33.48px (50%) -> 29.11px (75%) -> 27.08px (100%)
  const bbL = { x: -11, y: 24 };
  const mainPivotL = { x: -16.5, y: 17.5 };
  const rockerPivotL = { x: -18.5, y: 2.0 };
  const shockFrontL = { x: 16.5, y: -15.5 };
  const shockTabL = { x: 22.0, y: -11.5 };

  const horstL = solveCircleIntersect(mainPivotL, 49.5, rearL, 12.5, -1);
  const ssPivotL = solveCircleIntersect(rockerPivotL, 13.0, rearL, 56.5, 1);
  const rearArmAng = Math.atan2(ssPivotL.y - rockerPivotL.y, ssPivotL.x - rockerPivotL.x);
  const shockArmAng = rearArmAng + 0.55;
  const shockRearL = {
    x: rockerPivotL.x + Math.cos(shockArmAng) * 12.5,
    y: rockerPivotL.y + Math.sin(shockArmAng) * 12.5
  };

  const bb = lw(bbL.x, bbL.y);
  const mainPivot = lw(mainPivotL.x, mainPivotL.y);
  const rockerPivot = lw(rockerPivotL.x, rockerPivotL.y);
  const shockFront = lw(shockFrontL.x, shockFrontL.y);
  const shockTab = lw(shockTabL.x, shockTabL.y);
  const shockRear = lw(shockRearL.x, shockRearL.y);
  const ssPivot = lw(ssPivotL.x, ssPivotL.y);
  const horstPivot = lw(horstL.x, horstL.y);

  // --- 1. ANIMATED 12-SPEED SRAM GX EAGLE CASSETTE, CLUTCH DERAILLEUR & LIVE CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 5.0,
    maxCogR: 14.5,
    cageLen: 15.2,
    chainringR: 8.6,
    rings: 5,
    chainWidth: 1.7,
    accentStroke: '#94a3b8'
  });

  // --- 2. REAR BRAKE CALIPER & FOREST-TEAL V4L HORST-LINK CARBON REAR TRIANGLE ---
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.5, rCal.y - 1.5, 3, 3);

  const tealStay = '#0a4237';
  const tealSeat = '#0e584a';
  drawTaperedTube(horstPivot, mainPivot, 4.0, 5.4, tealStay, 0.16);
  drawTaperedTube({ x: rx, y: ry }, horstPivot, 4.2, 4.0, tealStay, 0.14);
  drawTaperedTube({ x: rx, y: ry }, ssPivot, 3.6, 4.5, tealSeat, 0.24);

  // Molded ribbed black rubber chainstay protector along top edge
  const csDx = mainPivot.x - horstPivot.x;
  const csDy = mainPivot.y - horstPivot.y;
  const csLen = Math.hypot(csDx, csDy) || 1;
  const csNx = csDy / csLen;
  const csNy = -csDx / csLen;
  ctx.strokeStyle = '#0c1015';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(horstPivot.x + csDx * 0.16 + csNx * 3.4, horstPivot.y + csDy * 0.16 + csNy * 3.4);
  ctx.lineTo(horstPivot.x + csDx * 0.84 + csNx * 3.6, horstPivot.y + csDy * 0.84 + csNy * 3.6);
  ctx.stroke();

  // Crisp metallic silver-white UNCGD logo along rear half of teal chainstay
  const csAng = Math.atan2(csDy, csDx);
  ctx.save();
  ctx.translate(horstPivot.x + csDx * 0.34, horstPivot.y + csDy * 0.34);
  ctx.rotate(csAng);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.font = 'italic 900 4.2px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UNCGD', 0, 1.5);
  ctx.restore();

  // CNC rear dropout & Horst-link pivot bolts
  drawPivotBolt(rx, ry, 4.0);
  drawPivotBolt(horstPivot.x, horstPivot.y, 2.8);

  // --- 3. TELESCOPING FOX DHX2 FACTORY ORANGE COIL SHOCK + PIGGYBACK RESERVOIR ---
  b._wbShockA = { x: shockFront.x, y: shockFront.y };
  b._wbShockB = { x: shockRear.x, y: shockRear.y };
  if (!b._wbHideShock) {
  const _capraKey = (tuning.bikeModel === 'capra_legacy') ? 'capra_legacy' : 'capra';
  const _customSh = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[_capraKey] && bikeCustomizations[_capraKey].shock) ? getBikeShockSpec(_capraKey) : null;
  if (_customSh && _customSh.id !== 'fox_dhx2') {
    drawCustomRearShock(shockFront, shockRear, _customSh, 38.5, b.rear.maxCompPct || b.rear.compressionPct, true);
  } else {
  const sdx = shockFront.x - shockRear.x;
  const sdy = shockFront.y - shockRear.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  const spx = -suy;
  const spy = sux;

  // Forged teal frame shock-mount clevis bracket on downtube
  ctx.strokeStyle = '#0e584a';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockTab.x, shockTab.y);
  ctx.lineTo(shockFront.x, shockFront.y);
  ctx.stroke();

  // Fixed front damper body (chrome shaft telescopes inside as rear wheel compresses!)
  const bodyLen = Math.min(14.5, sLen * 0.46);
  const bodyEnd = {
    x: shockFront.x - sux * bodyLen,
    y: shockFront.y - suy * bodyLen
  };

  // Gloss-black piggyback reservoir mounted ABOVE upper-front damper body (tucked under tool pack)
  const pb0 = {
    x: shockFront.x - sux * 1.5 - spx * 7.0,
    y: shockFront.y - suy * 1.5 - spy * 7.0
  };
  const pb1 = {
    x: shockFront.x - sux * 14.5 - spx * 7.0,
    y: shockFront.y - suy * 14.5 - spy * 7.0
  };
  ctx.strokeStyle = '#11161d';
  ctx.lineWidth = 5.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pb0.x, pb0.y);
  ctx.lineTo(pb1.x, pb1.y);
  ctx.stroke();
  // Tiny orange FOX badge & anodized blue/orange VVC dials
  const pbMid = { x: (pb0.x + pb1.x) * 0.5, y: (pb0.y + pb1.y) * 0.5 };
  ctx.fillStyle = '#f97316';
  ctx.fillRect(pbMid.x - 1.9, pbMid.y - 1.0, 3.8, 2.0);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(pb1.x, pb1.y, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(pb0.x, pb0.y, 1.25, 0, Math.PI * 2);
  ctx.fill();

  // Telescoping polished chrome damper shaft + black MCU bottom-out bumper
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(shockRear.x, shockRear.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();
  ctx.strokeStyle = '#07090d';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(bodyEnd.x, bodyEnd.y);
  ctx.lineTo(bodyEnd.x - sux * 3.8, bodyEnd.y - suy * 3.8);
  ctx.stroke();

  // Gloss-black anodized main damper body
  ctx.strokeStyle = '#0f141b';
  ctx.lineWidth = 6.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockFront.x, shockFront.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();

  // Vibrant Fox SLS Orange 7-winding coil spring (visibly compresses coil-to-coil!)
  const springStartDist = 4.6;
  const springEndDist = Math.max(springStartDist + 9, sLen - 4.4);
  const springSpan = springEndDist - springStartDist;
  const coils = 7;
  for (let i = 0; i < coils; i++) {
    const dA = springStartDist + (i / coils) * springSpan;
    const dB = springStartDist + ((i + 0.62) / coils) * springSpan;
    const pA = { x: shockRear.x + sux * dA - spx * 5.0, y: shockRear.y + suy * dA - spy * 5.0 };
    const pB = { x: shockRear.x + sux * dB + spx * 5.0, y: shockRear.y + suy * dB + spy * 5.0 };
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.72)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pA.x - spx * 0.4, pA.y - spy * 0.4);
    ctx.lineTo(pB.x - spx * 0.4, pB.y - spy * 0.4);
    ctx.stroke();
  }

  // Dark spring retainer & preload collar
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(shockRear.x + sux * springStartDist - spx * 5.4, shockRear.y + suy * springStartDist - spy * 5.4);
  ctx.lineTo(shockRear.x + sux * springStartDist + spx * 5.4, shockRear.y + suy * springStartDist + spy * 5.4);
  ctx.stroke();
  drawPivotBolt(shockFront.x, shockFront.y, 2.7);
  }
  }

  // --- 4. UNDER-TOP-TUBE RIBBED BLACK TOOL PACK ---
  const pack0 = lw(8, -28);
  const pack1 = lw(19, -34);
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 6.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pack0.x, pack0.y);
  ctx.lineTo(pack1.x, pack1.y);
  ctx.stroke();
  // Strap ribs across tool pod
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.3;
  [0.28, 0.52, 0.76].forEach((f) => {
    const px = pack0.x + (pack1.x - pack0.x) * f;
    const py = pack0.y + (pack1.y - pack0.y) * f;
    ctx.beginPath();
    ctx.moveTo(px - 1.6 * cA - 3.4 * sA, py - 1.6 * sA + 3.4 * cA);
    ctx.lineTo(px + 1.6 * cA + 3.4 * sA, py + 1.6 * sA - 3.4 * cA);
    ctx.stroke();
  });

  // --- 5. UNIFIED SCULPTED TWO-TONE CARBON MAIN FRAME (EVEN-ODD + STEPPED SPLIT) ---
  const pO = [
    lw(29, -49), lw(36.5, -51), lw(41.5, -33), lw(11, 18), lw(1, 27),
    lw(-11, 28), lw(-19, 21), lw(-18, 10), lw(-21, -2),
    lw(-31.5, -31), lw(-26, -32.5), lw(-18, -21)
  ];
  const pF = [
    lw(29, -39), lw(6, 13), lw(-4, 21), lw(-13, 18), lw(-14, 2), lw(-19, -15)
  ];

  // Fill full frame with deep forest-emerald teal carbon gradient
  const gTop = lw(34, -50);
  const gBot = lw(-12, 28);
  const tealGrad = ctx.createLinearGradient(gTop.x, gTop.y, gBot.x, gBot.y);
  tealGrad.addColorStop(0, '#136b5a');
  tealGrad.addColorStop(0.5, '#0c4f42');
  tealGrad.addColorStop(1, '#073129');
  ctx.beginPath();
  traceRoundedPoly(pO, 3.8);
  traceRoundedPoly(pF, 3.6);
  ctx.fillStyle = tealGrad;
  ctx.fill('evenodd');

  // Clip & paint the photo-accurate stepped diagonal raw-silver carbon front section
  ctx.save();
  const sp0 = lw(14, -56);
  const sp1 = lw(18, -29);
  const sp2 = lw(23, -15);
  const sp3 = lw(56, -15);
  const sp4 = lw(56, -60);
  ctx.beginPath();
  ctx.moveTo(sp0.x, sp0.y);
  ctx.lineTo(sp1.x, sp1.y);
  ctx.lineTo(sp2.x, sp2.y);
  ctx.lineTo(sp3.x, sp3.y);
  ctx.lineTo(sp4.x, sp4.y);
  ctx.closePath();
  ctx.clip();

  const silverGrad = ctx.createLinearGradient(lw(20, -50).x, lw(20, -50).y, lw(40, -18).x, lw(40, -18).y);
  silverGrad.addColorStop(0, '#f8fafc');
  silverGrad.addColorStop(0.52, '#cbd5e1');
  silverGrad.addColorStop(1, '#94a3b8');
  ctx.beginPath();
  traceRoundedPoly(pO, 3.8);
  traceRoundedPoly(pF, 3.6);
  ctx.fillStyle = silverGrad;
  ctx.fill('evenodd');
  ctx.restore();

  // Inner carbon cutout shadow & crisp clearcoat top-tube / downtube highlights
  ctx.save();
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  traceRoundedPoly(pF, 3.6);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lw(28, -47.5).x, lw(28, -47.5).y);
  ctx.lineTo(lw(-17, -20.5).x, lw(-17, -20.5).y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lw(39.5, -31).x, lw(39.5, -31).y);
  ctx.lineTo(lw(10, 17).x, lw(10, 17).y);
  ctx.stroke();

  // Molded black carbon downtube rock/shuttle guard
  const rg0 = lw(17, 7);
  const rg1 = lw(10, 19);
  const rg2 = lw(0, 27.5);
  const rg3 = lw(-11, 28.5);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(rg0.x, rg0.y);
  ctx.lineTo(rg1.x, rg1.y);
  ctx.quadraticCurveTo(rg2.x, rg2.y, rg3.x, rg3.y);
  ctx.stroke();

  // Bold geometric matte-black YT headbadge on silver headtube
  ctx.save();
  const ytPos = lw(32.5, -40);
  ctx.translate(ytPos.x, ytPos.y);
  ctx.rotate(b.ca);
  ctx.fillStyle = '#11161d';
  ctx.beginPath();
  ctx.moveTo(-4.2, -2.6);
  ctx.lineTo(4.2, -2.6);
  ctx.lineTo(0, 3.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-0.8, -1.6, 1.6, 2.2);
  ctx.restore();

  // --- 6. ANIMATED CNC V4L ROCKER LINK + ALL 4 LINKAGE PIVOT BOLTS ---
  ctx.beginPath();
  ctx.moveTo(rockerPivot.x, rockerPivot.y);
  ctx.lineTo(ssPivot.x, ssPivot.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.closePath();
  ctx.fillStyle = '#14181f';
  ctx.fill();
  ctx.lineWidth = 4.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#14181f';
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  drawPivotBolt(rockerPivot.x, rockerPivot.y, 3.3);
  drawPivotBolt(ssPivot.x, ssPivot.y, 2.9);
  drawPivotBolt(shockRear.x, shockRear.y, 2.7);
  drawPivotBolt(mainPivot.x, mainPivot.y, 3.2);

  // --- 7. YT POSTMAN DROPPER POST & SLEEK SDG BEL-AIR SADDLE ---
  const stCollar0 = lw(-29, -29);
  const stCollar1 = lw(-31.5, -33);
  const _drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const _dxD = (-31.5 - (-36)) * _drop * 0.85;
  const _dyD = (-33 - (-47)) * _drop * 0.85;
  const seatPostTop = lw(-36 + _dxD, -47 + _dyD);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(stCollar0.x, stCollar0.y);
  ctx.lineTo(stCollar1.x, stCollar1.y);
  ctx.stroke();
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(stCollar1.x, stCollar1.y);
  ctx.lineTo(seatPostTop.x, seatPostTop.y);
  ctx.stroke();

  const railRear = lw(-44 + _dxD, -46 + _dyD);
  const railFront = lw(-29 + _dxD, -46.5 + _dyD);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  const sTail = lw(-51 + _dxD, -50 + _dyD);
  const sMid = lw(-37 + _dxD, -48 + _dyD);
  const sNose = lw(-21 + _dxD, -49 + _dyD);
  const sBot = lw(-36 + _dxD, -45.5 + _dyD);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.8 * cA, sNose.y + 2.4 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2 * cA, sTail.y + 2.8 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // --- 8. COMPACT UPPER CHAINGUIDE & SRAM GX CRANKS ---
  const cg = lw(-11, 14.5);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cg.x - 3.8, cg.y - 2.3, 7.6, 4.6);

  drawCrankSet(b, bb, { ringR: 9.4, ringStroke: '#64748b', pinColor: '#cbd5e1', boltR: 3.5, crankLabel: 'GX' });
}

function drawTrickshotFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE PROPAIN TRICKSHOT 2 (MATTE SAND / KHAKI-BEIGE ALLOY DJ)
  // Straight inline top-tube/seatstay silhouette, integrated slotted sand
  // dropouts, italic black PROPAIN logo, P headbadge, rear-only brake hose,
  // taut silver single-speed chain, slammed black pivotal X saddle & DESCENDANT
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  const bb = lw(-10, 22);
  const htTop = lw(32, -44);
  const htBot = lw(36, -24);
  // Align seat-tube junction neatly along the straight descending line from htTop -> rear axle
  const stT = 0.56;
  const stTopL = {
    x: 32 + (rearL.x - 32) * stT,
    y: -44 + (rearL.y - (-44)) * stT + 2.0
  };
  const stTop = lw(stTopL.x, stTopL.y);
  const stCollar = lw(stTopL.x - 2.0, stTopL.y - 4.0);
  const seatPostTop = lw(stTopL.x - 5.5, stTopL.y - 14.0);

  // --- 1. SINGLE-SPEED 13T COG & TAUT SILVER CHAIN (ROTATED WITH BIKE PITCH) ---
  ctx.beginPath();
  ctx.arc(rx, ry, 7.2, 0, Math.PI * 2);
  ctx.fillStyle = '#14171c';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([1.7, 1.3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Chain tangent offset along bike-up vector (±sA, ∓cA) so it stays locked during flips!
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx + 6.0 * sA, ry - 6.0 * cA);
  ctx.lineTo(bb.x + 8.0 * sA, bb.y - 8.0 * cA);
  ctx.moveTo(rx - 6.0 * sA, ry + 6.0 * cA);
  ctx.lineTo(bb.x - 8.0 * sA, bb.y + 8.0 * cA);
  ctx.stroke();
  // Metallic inner link shimmer on upper chain run
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.setLineDash([2.0, 2.0]);
  ctx.beginPath();
  ctx.moveTo(rx + 6.0 * sA, ry - 6.0 * cA);
  ctx.lineTo(bb.x + 8.0 * sA, bb.y - 8.0 * cA);
  ctx.stroke();
  ctx.setLineDash([]);

  // --- 2. REAR-ONLY HYDRAULIC DISC CALIPER ---
  const rCal = { x: rx + 8.5 * cA + 7.5 * sA, y: ry + 8.5 * sA - 7.5 * cA };
  ctx.fillStyle = '#14171c';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.2, rCal.y - 1.2, 2.4, 2.4);

  // --- 3. WARM MATTE SAND / KHAKI-BEIGE ALLOY HARDTAIL FRAME ---
  const sandLight = '#d2cbb0';
  const sandMid = '#bbb498';
  const sandDark = '#948d72';

  // Sleek black rear-only hydraulic brake hose hugging underside of top tube & seatstay
  const hoseBar = lw(28, -46);
  const hoseMid = lw(stTopL.x + 2, stTopL.y + 4);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rCal.x, rCal.y);
  ctx.quadraticCurveTo(rx + 28 * cA + 6 * sA, ry + 28 * sA - 6 * cA, hoseMid.x, hoseMid.y);
  ctx.lineTo(hoseBar.x, hoseBar.y);
  ctx.stroke();

  // Rear triangle stays (continuous straight descending seatstay line from top tube!)
  drawTaperedTube({ x: rx, y: ry }, bb, 2.8, 3.8, sandDark, 0.22);
  drawTaperedTube({ x: rx, y: ry }, stTop, 2.6, 3.4, sandMid, 0.26);

  // Integrated sand-colored horizontal slotted DJ dropout with axle tensioner nut
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(b.ca);
  ctx.fillStyle = sandDark;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-6.2, -5.0, 15.0, 10.0, 3.2) : ctx.rect(-6.2, -5.0, 15.0, 10.0);
  ctx.fill();
  ctx.strokeStyle = sandLight;
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // Dark machined horizontal adjustment slot
  ctx.fillStyle = '#0f1216';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-2.8, -1.6, 8.6, 3.2, 1.4) : ctx.rect(-2.8, -1.6, 8.6, 3.2);
  ctx.fill();
  // Compact black axle tensioner screw/cap at rear tip
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-6.2, -1.8, 2.2, 3.6);
  ctx.restore();
  drawPivotBolt(rx, ry, 3.4);

  // Main hydroformed sand triangle with reinforced lower weld transition
  const mainGrad = ctx.createLinearGradient(htTop.x, htTop.y, bb.x, bb.y);
  mainGrad.addColorStop(0, sandLight);
  mainGrad.addColorStop(0.55, sandMid);
  mainGrad.addColorStop(1, sandDark);

  drawTaperedTube(htTop, htBot, 4.8, 5.2, mainGrad, 0.24);
  drawTaperedTube(htTop, stTop, 3.6, 3.2, mainGrad, 0.30);
  drawTaperedTube(htBot, bb, 4.6, 4.4, mainGrad, 0.26);
  drawTaperedTube(stTop, bb, 3.4, 3.8, sandDark, 0.20);

  // Reinforced headtube-to-downtube weld gusset
  const gusPt = lw(21, -11);
  drawTaperedTube(htBot, gusPt, 3.2, 2.6, sandDark, 0.14);
  ctx.beginPath();
  ctx.arc(bb.x, bb.y, 5.8, 0, Math.PI * 2);
  ctx.fillStyle = sandDark;
  ctx.fill();

  // Crisp subtle matte-clear highlight along top tube edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(htTop.x - 1.5, htTop.y - 2);
  ctx.lineTo(stTop.x + 1.5, stTop.y - 2);
  ctx.stroke();

  // Iconic black Propain 'P' headbadge on tapered sand head tube
  ctx.save();
  const htPos = lw(34.5, -34);
  ctx.translate(htPos.x, htPos.y);
  ctx.rotate(b.ca - 0.25);
  ctx.fillStyle = '#0f1216';
  ctx.font = 'italic 900 5.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P', 0, 2.0);
  ctx.restore();

  // Bold italicized black PROPAIN lettering parallel along chunky straight downtube
  const dtAng = Math.atan2(htBot.y - bb.y, htBot.x - bb.x);
  ctx.save();
  ctx.translate(bb.x + (htBot.x - bb.x) * 0.49, bb.y + (htBot.y - bb.y) * 0.49);
  ctx.rotate(dtAng);
  ctx.fillStyle = '#0b0e12';
  ctx.font = 'italic 900 5.9px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PROPAIN', 0, 2.0);
  ctx.restore();

  // --- 4. SLAMMED PIVOTAL BLACK DJ SEATPOST & SADDLE WITH WHITE 'X' ---
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(stTop.x, stTop.y);
  ctx.lineTo(stCollar.x, stCollar.y);
  ctx.stroke();
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(stCollar.x, stCollar.y);
  ctx.lineTo(seatPostTop.x, seatPostTop.y);
  ctx.stroke();

  // Chunky slammed nose-up matte-black pivotal dirt-jumper saddle (no red stroke!)
  const sTail = lw(stTopL.x - 16.5, stTopL.y - 13.5);
  const sMid = lw(stTopL.x - 5.0, stTopL.y - 16.5);
  const sNose = lw(stTopL.x + 7.5, stTopL.y - 20.5);
  const sBot = lw(stTopL.x - 4.0, stTopL.y - 12.2);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.2 * cA, sNose.y + 3.2 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2.0 * cA, sTail.y + 3.2 * cA);
  ctx.closePath();
  ctx.fillStyle = '#111419';
  ctx.fill();
  ctx.strokeStyle = '#333a45';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Tiny crisp white 'X' pivotal emblem on rear side of saddle
  const xEmblem = lw(stTopL.x - 12.2, stTopL.y - 13.2);
  ctx.save();
  ctx.translate(xEmblem.x, xEmblem.y);
  ctx.rotate(b.ca - 0.16);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1.3, -1.3); ctx.lineTo(1.3, 1.3);
  ctx.moveTo(1.3, -1.3); ctx.lineTo(-1.3, 1.3);
  ctx.stroke();
  ctx.restore();

  // --- 5. BLACK 28T SPOKED CNC CHAINRING & SRAM DESCENDANT CRANKS ---
  drawCrankSet(b, bb, { ringR: 8.6, ringStroke: '#94a3b8', pinColor: '#cbd5e1', boltR: 3.4, crankLabel: 'DESCENDANT' });
}

function drawMonsterFrame(b) {
  // =======================================================================
  // REFRESHED MONSTER 400 (STEALTH CARBON / CRIMSON / ACID-LIME SUPER-DH)
  // Modern long/low/slack geometry with evenodd cutouts, verified monotonic
  // 4-bar Horst-link rear suspension (49.41px -> 23.04px shock stroke),
  // oversized 380mm acid-lime piggyback coil shock & CNC twin-plate rocker.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  // --- EXACT VERIFIED 4-BAR HORST-LINK KINEMATICS (ZERO CLAMPING ACROSS 380MM!) ---
  const bbL = { x: -12, y: 16 };
  const mainPivotL = { x: -16.5, y: 12.0 };
  const rockerPivotL = { x: -19.0, y: -6.0 };
  const shockFrontL = { x: 16.5, y: -14.0 };
  const shockTabL = { x: 22.0, y: -9.5 };

  const horstL = solveCircleIntersect(mainPivotL, 61.0, rearL, 15.0, -1);
  const ssPivotL = solveCircleIntersect(rockerPivotL, 17.0, rearL, 70.0, 1);
  const rearArmAng = Math.atan2(ssPivotL.y - rockerPivotL.y, ssPivotL.x - rockerPivotL.x);
  const shockArmAng = rearArmAng + 0.18;
  const shockRearL = {
    x: rockerPivotL.x + Math.cos(shockArmAng) * 13.5,
    y: rockerPivotL.y + Math.sin(shockArmAng) * 13.5
  };

  const bb = lw(bbL.x, bbL.y);
  const mainPivot = lw(mainPivotL.x, mainPivotL.y);
  const rockerPivot = lw(rockerPivotL.x, rockerPivotL.y);
  const shockFront = lw(shockFrontL.x, shockFrontL.y);
  const shockTab = lw(shockTabL.x, shockTabL.y);
  const shockRear = lw(shockRearL.x, shockRearL.y);
  const ssPivot = lw(ssPivotL.x, ssPivotL.y);
  const horstPivot = lw(horstL.x, horstL.y);

  // --- 1. ANIMATED 7-SPEED HEAVY DH CASSETTE, CLUTCH DERAILLEUR & LIVE CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 5.0,
    maxCogR: 11.4,
    cageLen: 13.0,
    chainringR: 9.2,
    rings: 4,
    chainWidth: 1.9,
    accentStroke: '#a3e635'
  });

  // --- 2. REAR BRAKE CALIPER & MODERN HORST-LINK REAR TRIANGLE ---
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a3e635';
  ctx.fillRect(rCal.x - 1.6, rCal.y - 1.6, 3.2, 3.2);

  // Box-section stealth carbon chainstay (mainPivot -> horstPivot) + crimson dropout bridge + tapered seatstay
  drawTaperedTube(horstPivot, mainPivot, 4.6, 6.0, '#181c24', 0.22);
  drawTaperedTube({ x: rx, y: ry }, horstPivot, 4.8, 4.4, '#b91c1c', 0.20);
  drawTaperedTube({ x: rx, y: ry }, ssPivot, 3.8, 5.2, '#dc2626', 0.26);

  // 3 recessed CNC pockets + HORST-4 decal + ribbed rubber slap guard along chainstay
  const csDx = mainPivot.x - horstPivot.x;
  const csDy = mainPivot.y - horstPivot.y;
  const csLen = Math.hypot(csDx, csDy) || 1;
  const csAng = Math.atan2(csDy, csDx);
  ctx.save();
  ctx.translate(horstPivot.x, horstPivot.y);
  ctx.rotate(csAng);
  ctx.fillStyle = '#07090d';
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.28)';
  ctx.lineWidth = 0.65;
  for (let i = 0; i < 3; i++) {
    const px = 14 + i * 13.5;
    if (px + 9.0 < csLen - 8) {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, -1.9, 9.0, 3.8, 1.4) : ctx.rect(px, -1.9, 9.0, 3.8);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'italic 900 3.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HORST-4', csLen * 0.24, -4.2);
  ctx.restore();

  const csNx = csDy / csLen;
  const csNy = -csDx / csLen;
  ctx.strokeStyle = '#07090d';
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(horstPivot.x + csDx * 0.16 + csNx * 3.8, horstPivot.y + csDy * 0.16 + csNy * 3.8);
  ctx.lineTo(horstPivot.x + csDx * 0.84 + csNx * 4.2, horstPivot.y + csDy * 0.84 + csNy * 4.2);
  ctx.stroke();

  // Crisp 380 decal along seatstay
  const ssDx = ssPivot.x - rx;
  const ssDy = ssPivot.y - ry;
  ctx.save();
  ctx.translate(rx + ssDx * 0.56, ry + ssDy * 0.56);
  ctx.rotate(Math.atan2(ssDy, ssDx));
  ctx.fillStyle = '#ecfccb';
  ctx.font = 'italic 900 4.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('380', 0, 1.5);
  ctx.restore();

  drawPivotBolt(rx, ry, 4.4);
  drawPivotBolt(horstPivot.x, horstPivot.y, 3.2);

  // --- 3. OVERSIZED 380MM FACTORY ACID-LIME PIGGYBACK COIL SHOCK ---
  b._wbShockA = { x: shockFront.x, y: shockFront.y };
  b._wbShockB = { x: shockRear.x, y: shockRear.y };
  if (!b._wbHideShock) {
  const _mKey = (tuning.bikeModel === 'monster_legacy') ? 'monster_legacy' : 'monster';
  const _customSh = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[_mKey] && bikeCustomizations[_mKey].shock) ? getBikeShockSpec(_mKey) : null;
  if (_customSh && _customSh.id !== 'monster_380' && _customSh.id !== 'monster_coil') {
    drawCustomRearShock(shockFront, shockRear, _customSh, 42.0, b.rear.maxCompPct || b.rear.compressionPct, true);
  } else {
  const sdx = shockFront.x - shockRear.x;
  const sdy = shockFront.y - shockRear.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  const spx = -suy;
  const spy = sux;

  // Forged frame shock-mount clevis bracket on downtube
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 5.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockTab.x, shockTab.y);
  ctx.lineTo(shockFront.x, shockFront.y);
  ctx.stroke();

  const bodyLen = Math.min(16.0, sLen * 0.48);
  const bodyEnd = { x: shockFront.x - sux * bodyLen, y: shockFront.y - suy * bodyLen };

  // Oversized piggyback reservoir parallel above front damper body
  const pb0 = { x: shockFront.x - sux * 1.5 - spx * 8.0, y: shockFront.y - suy * 1.5 - spy * 8.0 };
  const pb1 = { x: shockFront.x - sux * 15.5 - spx * 8.0, y: shockFront.y - suy * 15.5 - spy * 8.0 };
  ctx.strokeStyle = '#11161f';
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pb0.x, pb0.y);
  ctx.lineTo(pb1.x, pb1.y);
  ctx.stroke();
  ctx.fillStyle = '#a3e635';
  ctx.beginPath();
  ctx.arc(pb1.x, pb1.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc((pb0.x + pb1.x) * 0.5, (pb0.y + pb1.y) * 0.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Thick telescoping Kashima/chrome shaft + chunky black bottom-out MCU bumper
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(shockRear.x, shockRear.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();
  ctx.strokeStyle = '#07090d';
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(bodyEnd.x, bodyEnd.y);
  ctx.lineTo(bodyEnd.x - sux * 4.2, bodyEnd.y - suy * 4.2);
  ctx.stroke();

  // Black anodized main damper body
  ctx.strokeStyle = '#0f141b';
  ctx.lineWidth = 8.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shockFront.x, shockFront.y);
  ctx.lineTo(bodyEnd.x, bodyEnd.y);
  ctx.stroke();

  // 9-winding dual-shaded progressive acid-lime 380mm coil spring
  const springStart = 4.5;
  const springEnd = Math.max(springStart + 9, sLen - 4.5);
  const springSpan = springEnd - springStart;
  const coils = 9;
  for (let i = 0; i < coils; i++) {
    const dA = springStart + (i / coils) * springSpan;
    const dB = springStart + ((i + 0.62) / coils) * springSpan;
    const pA = { x: shockRear.x + sux * dA - spx * 5.8, y: shockRear.y + suy * dA - spy * 5.8 };
    const pB = { x: shockRear.x + sux * dB + spx * 5.8, y: shockRear.y + suy * dB + spy * 5.8 };
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(236, 252, 203, 0.72)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(pA.x - spx * 0.4, pA.y - spy * 0.4);
    ctx.lineTo(pB.x - spx * 0.4, pB.y - spy * 0.4);
    ctx.stroke();
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(shockRear.x + sux * springStart - spx * 6.0, shockRear.y + suy * springStart - spy * 6.0);
  ctx.lineTo(shockRear.x + sux * springStart + spx * 6.0, shockRear.y + suy * springStart + spy * 6.0);
  ctx.stroke();
  drawPivotBolt(shockFront.x, shockFront.y, 3.0);
  }
  }

  // --- 4. MODERN SCULPTED STEALTH CARBON / CRIMSON / ACID-LIME MAIN FRAME (EVENODD!) ---
  const pO = [
    lw(23, -61), lw(31, -64), lw(39, -43), lw(10, 10), lw(0, 19),
    lw(-12, 20), lw(-20, 12), lw(-21, -6), lw(-31, -34), lw(-25.5, -36),
    lw(-19, -24)
  ];
  const pF = [lw(26, -50), lw(5, 6), lw(-4, 12), lw(-14, 7), lw(-14, -18)];
  const pS = [lw(-25, -26), lw(-17, -18), lw(-15, -24)];

  const gTop = lw(32, -62);
  const gBot = lw(-12, 20);
  const carbonGrad = ctx.createLinearGradient(gTop.x, gTop.y, gBot.x, gBot.y);
  carbonGrad.addColorStop(0, '#222936');
  carbonGrad.addColorStop(0.5, '#11161f');
  carbonGrad.addColorStop(1, '#07090d');
  ctx.beginPath();
  traceRoundedPoly(pO, 3.6);
  traceRoundedPoly(pF, 3.6);
  traceRoundedPoly(pS, 1.8);
  ctx.fillStyle = carbonGrad;
  ctx.fill('evenodd');

  // Diagonal crimson-red racing graphic slash + crisp acid-lime pinstripes
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lw(-8, -56).x, lw(-8, -56).y);
  ctx.lineTo(lw(26, -56).x, lw(26, -56).y);
  ctx.lineTo(lw(14, 14).x, lw(14, 14).y);
  ctx.lineTo(lw(-24, 14).x, lw(-24, 14).y);
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  traceRoundedPoly(pO, 3.6);
  traceRoundedPoly(pF, 3.6);
  traceRoundedPoly(pS, 1.8);
  ctx.fillStyle = '#dc2626';
  ctx.fill('evenodd');
  ctx.restore();

  // Inner cutout shadow rim & crisp acid-lime accent line along top tube
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  traceRoundedPoly(pF, 3.6);
  traceRoundedPoly(pS, 1.8);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#a3e635';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lw(16, -56).x, lw(16, -56).y);
  ctx.lineTo(lw(-17, -25).x, lw(-17, -25).y);
  ctx.stroke();

  // Molded heavy-duty black downtube shuttle/rock guard
  ctx.strokeStyle = '#05070a';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(lw(16, -2).x, lw(16, -2).y);
  ctx.lineTo(lw(9, 12).x, lw(9, 12).y);
  ctx.quadraticCurveTo(lw(-1, 20).x, lw(-1, 20).y, lw(-12, 21).x, lw(-12, 21).y);
  ctx.stroke();

  // Italic MONSTER 400 downtube logo & 380MM HORST top-tube spec
  const dtTop = lw(36, -42);
  const dtBot = lw(10, 9);
  ctx.save();
  ctx.translate(dtBot.x + (dtTop.x - dtBot.x) * 0.45, dtBot.y + (dtTop.y - dtBot.y) * 0.45);
  ctx.rotate(Math.atan2(dtTop.y - dtBot.y, dtTop.x - dtBot.x));
  ctx.fillStyle = '#a3e635';
  ctx.font = 'italic 900 5.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MONSTER 400', 0, 2.0);
  ctx.restore();

  ctx.save();
  const ttSpec = lw(3, -44);
  ctx.translate(ttSpec.x, ttSpec.y);
  ctx.rotate(Math.atan2(lw(23, -61).y - lw(-19, -24).y, lw(23, -61).x - lw(-19, -24).x));
  ctx.fillStyle = 'rgba(236, 252, 203, 0.85)';
  ctx.font = '800 2.7px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('380MM HORST', 0, 1.0);
  ctx.restore();

  // --- 5. SCULPTED TWIN-PLATE CNC FREERIDE ROCKER LINK ---
  ctx.beginPath();
  ctx.moveTo(rockerPivot.x, rockerPivot.y);
  ctx.lineTo(ssPivot.x, ssPivot.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.closePath();
  ctx.fillStyle = '#14181f';
  ctx.fill();
  ctx.lineWidth = 5.0;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#14181f';
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#a3e635';
  ctx.stroke();

  // Dark milled weight-relief pocket inside rocker plate
  ctx.save();
  ctx.translate((rockerPivot.x + ssPivot.x + shockRear.x) / 3, (rockerPivot.y + ssPivot.y + shockRear.y) / 3);
  ctx.rotate(Math.atan2(ssPivot.y - rockerPivot.y, ssPivot.x - rockerPivot.x));
  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.8, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawPivotBolt(rockerPivot.x, rockerPivot.y, 3.5);
  drawPivotBolt(ssPivot.x, ssPivot.y, 3.1);
  drawPivotBolt(shockRear.x, shockRear.y, 2.9);
  drawPivotBolt(mainPivot.x, mainPivot.y, 3.5);

  // --- 6. DUAL-BOLT SEATPOST CLAMP, POST & SCULPTED BLACK/RED SADDLE ---
  const stCollar0 = lw(-29, -32);
  const stCollar1 = lw(-31.5, -36);
  const postTop = lw(-36, -47);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 7.0;
  ctx.beginPath();
  ctx.moveTo(stCollar0.x, stCollar0.y);
  ctx.lineTo(stCollar1.x, stCollar1.y);
  ctx.stroke();
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(stCollar1.x, stCollar1.y);
  ctx.lineTo(postTop.x, postTop.y);
  ctx.stroke();

  const railRear = lw(-44, -46);
  const railFront = lw(-29, -46);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  const sTail = lw(-51, -50);
  const sMid = lw(-37, -48);
  const sNose = lw(-20, -49);
  const sBot = lw(-36, -45.5);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 2 * cA, sNose.y + 2.6 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2 * cA, sTail.y + 3.0 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // --- 7. DUAL-ROLLER BASHGUARD CHAINGUIDE & MONSTER CRANKS ---
  const cgTop = lw(-12, 6);
  const cgBot = lw(-10, 27);
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(cgTop.x - 4.4, cgTop.y - 2.5, 8.8, 5.0);
  ctx.beginPath();
  ctx.arc(cgBot.x, cgBot.y, 3.2, 0, Math.PI * 2);
  ctx.fill();

  drawCrankSet(b, bb, { ringR: 10.0, ringStroke: '#a3e635', pinColor: '#a3e635', boltR: 3.8, crankLabel: 'MONSTER' });
}

function drawCoopFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE 2024 CO-OP CYCLES DRT 1.1 (SATIN SLATE BLUE-GREY / RED)
  // Signature swooping curved top tube, crimson red accent stripes,
  // tonal CO-OP downtube logo, external cable routing, 3x7 Shimano Tourney
  // drivetrain with front derailleur & triple chainring, tall XC post.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;

  const bb = lw(-10, 23);
  const htTop = lw(30, -45);
  const htBot = lw(35, -31);
  const ttCtrl = lw(1, -24);
  const stTop = lw(-24, -19);
  const stCollar = lw(-26, -24);
  const seatPostTop = lw(-31, -44);

  // --- 1. 7-SPEED REAR CASSETTE, SHIMANO TOURNEY DERAILLEUR & CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8,
    maxCogR: 11.6,
    cageLen: 13.5,
    chainringR: 9.8,
    rings: 4,
    chainWidth: 1.55,
    accentStroke: '#94a3b8'
  });

  // --- 2. REAR MECHANICAL DISC CALIPER & SLATE-GREY ALLOY REAR TRIANGLE ---
  const rCal = { x: rx + 9 * cA + 8.5 * sA, y: ry + 9 * sA - 8.5 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.3, rCal.y - 1.3, 2.6, 2.6);

  const slateLight = '#b8bfcd';
  const slateMid = '#98a0b0';
  const slateDark = '#727a8a';

  // Horizontal chainstays & straight seatstays
  drawTaperedTube({ x: rx, y: ry }, bb, 3.0, 4.0, slateDark, 0.24);
  drawTaperedTube({ x: rx, y: ry }, stTop, 2.7, 3.4, slateMid, 0.28);

  // Forged alloy rear dropout plate
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(b.ca);
  ctx.fillStyle = slateDark;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-4.5, -4.5, 10.5, 9.0, 2.5) : ctx.rect(-4.5, -4.5, 10.5, 9.0);
  ctx.fill();
  ctx.restore();
  drawPivotBolt(rx, ry, 3.4);

  // --- 3. SATIN SLATE BLUE-GREY MAIN FRAME WITH SWOOPING CURVED TOP TUBE ---
  const frameGrad = ctx.createLinearGradient(htTop.x, htTop.y, bb.x, bb.y);
  frameGrad.addColorStop(0, slateLight);
  frameGrad.addColorStop(0.5, slateMid);
  frameGrad.addColorStop(1, slateDark);

  drawTaperedTube(htTop, htBot, 4.8, 5.4, frameGrad, 0.26);
  drawTaperedTube(htBot, bb, 4.9, 4.5, frameGrad, 0.28);
  drawTaperedTube(stTop, bb, 3.8, 4.1, slateMid, 0.24);

  // Signature graceful swooping curved top tube (matching reference photo!)
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(htTop.x, htTop.y + 1.5 * cA);
  ctx.quadraticCurveTo(ttCtrl.x, ttCtrl.y, stTop.x, stTop.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(htTop.x - 1, htTop.y - 1.2);
  ctx.quadraticCurveTo(ttCtrl.x, ttCtrl.y - 2.6, stTop.x, stTop.y - 2.6);
  ctx.stroke();

  // Signature crimson red accent bands (lower downtube & upper seat tube)
  const dtAng = Math.atan2(htBot.y - bb.y, htBot.x - bb.x);
  ctx.save();
  ctx.translate(bb.x + (htBot.x - bb.x) * 0.22, bb.y + (htBot.y - bb.y) * 0.22);
  ctx.rotate(dtAng);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-1.8, -4.6, 3.6, 9.2);
  ctx.restore();

  const stAng = Math.atan2(stTop.y - bb.y, stTop.x - bb.x);
  ctx.save();
  ctx.translate(bb.x + (stTop.x - bb.x) * 0.78, bb.y + (stTop.y - bb.y) * 0.78);
  ctx.rotate(stAng);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-1.5, -3.9, 3.0, 7.8);
  ctx.restore();

  // Subtle tonal CO-OP lettering parallel along down tube
  ctx.save();
  ctx.translate(bb.x + (htBot.x - bb.x) * 0.45, bb.y + (htBot.y - bb.y) * 0.45);
  ctx.rotate(dtAng);
  ctx.fillStyle = 'rgba(51, 65, 85, 0.42)';
  ctx.font = '800 5.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CO-OP', 0, 1.9);
  ctx.restore();

  // External black brake/shift cable hugging underside of swooping top tube & seatstay
  ctx.strokeStyle = '#11161d';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(htTop.x - 1, htTop.y + 5.5);
  ctx.quadraticCurveTo(ttCtrl.x, ttCtrl.y + 5.0, stTop.x + 1, stTop.y + 4.4);
  ctx.lineTo(rCal.x, rCal.y - 2);
  ctx.stroke();

  // --- 4. TALL XC SEATPOST & ERGONOMIC BLACK SADDLE ---
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.0;
  ctx.beginPath();
  ctx.moveTo(stTop.x, stTop.y);
  ctx.lineTo(stCollar.x, stCollar.y);
  ctx.stroke();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(stCollar.x, stCollar.y);
  ctx.lineTo(seatPostTop.x, seatPostTop.y);
  ctx.stroke();

  const railRear = lw(-39, -43.5);
  const railFront = lw(-24, -43.5);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  const sTail = lw(-46, -47.5);
  const sMid = lw(-32, -45.5);
  const sNose = lw(-19, -47);
  const sBot = lw(-32, -43.2);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.5 * cA, sNose.y + 2.2 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 2 * cA, sTail.y + 2.4 * cA);
  ctx.closePath();
  ctx.fillStyle = '#14171c';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // --- 5. SILVER FRONT DERAILLEUR, 3X TRIPLE CHAINRING & SHIMANO CRANKS ---
  const fdMount = lw(-14, 9);
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(fdMount.x - 2.6, fdMount.y - 2.6, 5.2, 5.2, 1.2) : ctx.rect(fdMount.x - 2.6, fdMount.y - 2.6, 5.2, 5.2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(fdMount.x + 1, fdMount.y + 1);
  ctx.lineTo(bb.x + 3, bb.y - 9.5);
  ctx.stroke();

  // Stepped 3x black chainring bashguard + concentric inner rings
  ctx.beginPath();
  ctx.arc(bb.x, bb.y, 11.4, 0, Math.PI * 2);
  ctx.fillStyle = '#0f1216';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bb.x, bb.y, 7.6, 0, Math.PI * 2);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([1.6, 1.3]);
  ctx.stroke();
  ctx.setLineDash([]);

  drawCrankSet(b, bb, { ringR: 10.2, ringStroke: '#334155', pinColor: '#94a3b8', boltR: 3.4, crankLabel: 'SHIMANO' });
}

function drawCityOneFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE QLIFE CITYONE 2.0 ELECTRIC COMMUTER MTB (MATTE BLACK)
  // Chunky chamfered integrated battery downtube with crisp gold/white
  // Q LIFE logo, straight sloping top tube, horizontal chainstay with
  // CITYONE 2.0 gold/white badge, 500W rear hub motor + Tourney rear
  // derailleur with signature RED lower jockey pulley, folded rear kickstand,
  // full black chainguard over 44T ring, plush dual-spring comfort saddle
  // & rear red safety reflector!
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;

  const bb = lw(-11, 22);
  const htTop = lw(30, -44);
  const htBot = lw(35, -29);
  const stTop = lw(-24, -19);
  const stCollar = lw(-26, -24);
  const seatPostTop = lw(-30, -39);

  // --- 1. 7-SPEED REAR FREEWHEEL, SHIMANO TOURNEY DERAILLEUR & SIGNATURE RED LOWER PULLEY ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8,
    maxCogR: 10.8,
    cageLen: 14.5,
    chainringR: 11.2,
    rings: 4,
    chainWidth: 1.5,
    accentStroke: '#dc2626'
  });
  const redPulley = { x: rx + 6 * cA - 16.5 * sA, y: ry + 6 * sA + 16.5 * cA };
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(redPulley.x, redPulley.y, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(redPulley.x, redPulley.y, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // --- 2. FOLDED REAR KICKSTAND (EXTENDING BACK ALONG LOWER REAR WHEEL) ---
  const ksBase = { x: rx + 6 * cA - 5 * sA, y: ry + 6 * sA + 5 * cA };
  const ksFoot = { x: rx - 21 * cA - 13 * sA, y: ry - 21 * sA + 13 * cA };
  ctx.strokeStyle = '#181b21';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ksBase.x, ksBase.y);
  ctx.lineTo(ksFoot.x, ksFoot.y);
  ctx.stroke();
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(ksFoot.x, ksFoot.y, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // --- 3. REAR MECHANICAL DISC CALIPER & MATTE-BLACK REAR TRIANGLE ---
  const rCal = { x: rx + 8.5 * cA + 8 * sA, y: ry + 8.5 * sA - 8 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 3.8, 0, Math.PI * 2);
  ctx.fill();

  const frameDark = '#15181e';
  const frameMid = '#222730';
  const frameHi = '#3b4250';

  drawTaperedTube({ x: rx, y: ry }, bb, 3.3, 4.3, frameDark, 0.22);
  drawTaperedTube({ x: rx, y: ry }, stTop, 2.6, 3.2, frameMid, 0.22);

  // CITYONE 2.0 badge along horizontal chainstay
  const csAng = Math.atan2(bb.y - ry, bb.x - rx);
  ctx.save();
  ctx.translate(rx + (bb.x - rx) * 0.48, ry + (bb.y - ry) * 0.48);
  ctx.rotate(csAng);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 3.7px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CITYONE', -4.2, 1.3);
  ctx.fillStyle = '#e5a42c';
  ctx.fillRect(6.2, -2.0, 7.6, 4.0);
  ctx.fillStyle = '#111419';
  ctx.font = '900 3.4px Inter, sans-serif';
  ctx.fillText('2.0', 10.0, 1.2);
  ctx.restore();

  drawPivotBolt(rx, ry, 3.5);

  // --- 4. MATTE-BLACK MAIN FRAME + CHUNKY INTEGRATED BATTERY DOWNTUBE ---
  const dtGrad = ctx.createLinearGradient(htBot.x, htBot.y, bb.x, bb.y);
  dtGrad.addColorStop(0, frameHi);
  dtGrad.addColorStop(0.45, frameMid);
  dtGrad.addColorStop(1, frameDark);

  drawTaperedTube(htTop, htBot, 4.8, 5.4, frameMid, 0.24);
  drawTaperedTube({ x: htTop.x + 1 * cA - 2 * sA, y: htTop.y + 1 * sA + 2 * cA }, stTop, 3.6, 3.5, frameMid, 0.26);
  drawTaperedTube(stTop, bb, 3.6, 4.0, frameDark, 0.22);

  // Chunky integrated lithium-ion battery downtube (box-section profile!)
  const dtAng = Math.atan2(htBot.y - bb.y, htBot.x - bb.x);
  const dtLen = Math.hypot(htBot.x - bb.x, htBot.y - bb.y);
  ctx.save();
  ctx.translate(bb.x, bb.y);
  ctx.rotate(dtAng);
  ctx.fillStyle = b.batteryExploded ? '#291512' : dtGrad;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(1, -7.8, dtLen + 1, 15.6, 3.0);
  else ctx.rect(1, -7.8, dtLen + 1, 15.6);
  ctx.fill();
  ctx.strokeStyle = b.batteryExploded ? '#ef4444' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Battery seam & key lock on upper side
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(8, -6.5); ctx.lineTo(dtLen - 6, -6.5);
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(dtLen * 0.78, -4.4, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp gold Q + white LIFE downtube branding
  if (!b.batteryExploded) {
    ctx.fillStyle = '#e5a42c';
    ctx.font = '900 7.6px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Q', dtLen * 0.42, 2.7);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 5.8px Inter, sans-serif';
    ctx.fillText('LIFE', dtLen * 0.60, 2.2);
  }
  ctx.restore();

  // --- 5. SEATPOST + REAR RED REFLECTOR + PLUSH DUAL-SPRING COMFORT SADDLE ---
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(stTop.x, stTop.y);
  ctx.lineTo(stCollar.x, stCollar.y);
  ctx.stroke();
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(stCollar.x, stCollar.y);
  ctx.lineTo(seatPostTop.x, seatPostTop.y);
  ctx.stroke();

  const refP = lw(-28.5, -29);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(refP.x - 4.2, refP.y - 2.0, 3.0, 4.2);

  const spr1 = lw(-37, -39.5);
  const spr2 = lw(-33, -39.5);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.2;
  [spr1, spr2].forEach((sp) => {
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y - 3);
    ctx.lineTo(sp.x, sp.y + 3);
    ctx.stroke();
  });

  const sTail = lw(-45, -46);
  const sMid = lw(-31, -43.5);
  const sNose = lw(-17, -45.5);
  const sBot = lw(-31, -38.8);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.quadraticCurveTo(sNose.x + 1 * cA, sNose.y + 4.5 * cA, sBot.x, sBot.y);
  ctx.quadraticCurveTo(sTail.x - 2 * cA, sTail.y + 5.5 * cA, sTail.x, sTail.y);
  ctx.closePath();
  ctx.fillStyle = '#171a20';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // --- 6. 44T CHAINRING WITH FULL BLACK CHAINGUARD & COMMUTER CRANKS ---
  ctx.beginPath();
  ctx.arc(bb.x, bb.y, 12.2, 0, Math.PI * 2);
  ctx.fillStyle = '#111419';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawCrankSet(b, bb, { ringR: 10.6, ringStroke: '#475569', pinColor: '#94a3b8', boltR: 3.4, crankLabel: 'QLIFE' });
}

function drawCoop33Frame(b) {
  // =======================================================================
  // 2024 CO-OP CYCLES DRT 3.3 (MATTE DUSTY TERRACOTTA / BURNT ORANGE)
  // 140mm/130mm 29" full-suspension trail bike with verified rigid-length
  // 4-bar Horst-link rear suspension (39.51px -> 24.29px monotonic stroke),
  // telescoping black RockShox Deluxe Select+ rear air shock + red sag O-ring,
  // forged black CNC rocker, diagonal top-tube shock strut, 12-speed SLX
  // drivetrain, dropper post & burnt-orange wrap accents.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  // --- VERIFIED LOW-STANDOVER 4-BAR HORST-LINK KINEMATICS (ZERO CLAMPING ACROSS 130MM!) ---
  const bbL = { x: -9, y: 30 };
  const mainPivotL = { x: -12.0, y: 24.0 };
  const rockerPivotL = { x: -19.5, y: -11.0 };
  const shockFrontL = { x: 13.5, y: -24.0 };

  const horstL = solveCircleIntersect(mainPivotL, 50.77, rearL, 12.92, -1);
  const ssPivotL = solveCircleIntersect(rockerPivotL, 15.13, rearL, 63.94, -1);
  const angSS = Math.atan2(ssPivotL.y - rockerPivotL.y, ssPivotL.x - rockerPivotL.x);
  const angSh = angSS - 0.2999;
  const shockRearL = {
    x: rockerPivotL.x + Math.cos(angSh) * 14.32,
    y: rockerPivotL.y + Math.sin(angSh) * 14.32
  };

  const bb = lw(bbL.x, bbL.y);
  const mainPivot = lw(mainPivotL.x, mainPivotL.y);
  const rockerPivot = lw(rockerPivotL.x, rockerPivotL.y);
  const shockFront = lw(shockFrontL.x, shockFrontL.y);
  const shockRear = lw(shockRearL.x, shockRearL.y);
  const ssPivot = lw(ssPivotL.x, ssPivotL.y);
  const horstPivot = lw(horstL.x, horstL.y);
  const seatTop = lw(-24, -18);
  const htTop = lw(34, -44);
  const htBot = lw(38, -31);
  const dtBend = lw(2, 24);

  // --- 1. 12-SPEED SHIMANO SLX CASSETTE, CLUTCH DERAILLEUR & LIVE CHAIN ---
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8,
    maxCogR: 14.5,
    cageLen: 15.2,
    chainringR: 8.6,
    rings: 5,
    chainWidth: 1.65,
    accentStroke: '#cbd5e1'
  });

  // --- 2. REAR BRAKE CALIPER & CHAINSTAY ---
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(rCal.x - 1.4, rCal.y - 1.4, 2.8, 2.8);

  const terraStay = '#7d3e38';
  const terraSeat = '#8f4a43';
  drawTaperedTube(horstPivot, mainPivot, 3.4, 4.4, terraStay, 0.16);
  drawTaperedTube({ x: rx, y: ry }, horstPivot, 3.6, 3.4, terraStay, 0.14);

  // Molded matte-black rubber chainstay protector along rear-top half
  const csDx = mainPivot.x - horstPivot.x;
  const csDy = mainPivot.y - horstPivot.y;
  const csLen = Math.hypot(csDx, csDy) || 1;
  const csNx = csDy / csLen;
  const csNy = -csDx / csLen;
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(horstPivot.x + csDx * 0.18 + csNx * 2.8, horstPivot.y + csDy * 0.18 + csNy * 2.8);
  ctx.lineTo(horstPivot.x + csDx * 0.62 + csNx * 3.1, horstPivot.y + csDy * 0.62 + csNy * 3.1);
  ctx.stroke();

  drawPivotBolt(rx, ry, 3.6);
  drawPivotBolt(horstPivot.x, horstPivot.y, 2.5);

  // --- 3. HYDROFORMED MATTE DUSTY TERRACOTTA FRONT TRIANGLE (DRAWN BEFORE SHOCK & ROCKER!) ---
  const frameGrad = ctx.createLinearGradient(seatTop.x, seatTop.y, bb.x, bb.y);
  frameGrad.addColorStop(0, '#98524b');
  frameGrad.addColorStop(0.55, '#7d3e38');
  frameGrad.addColorStop(1, '#5b2b27');

  // Sleek low-standover seat tube & steeply slanted top tube (24.1° modern trail slope!)
  drawTaperedTube(bb, seatTop, 4.2, 3.6, frameGrad, 0.20);
  drawTaperedTube(seatTop, htTop, 3.2, 3.8, frameGrad, 0.22);
  // Tiny black top-tube cable/accessory bosses
  [0.42, 0.64].forEach((u) => {
    const bx = seatTop.x + (htTop.x - seatTop.x) * u;
    const by = seatTop.y + (htTop.y - seatTop.y) * u;
    ctx.fillStyle = '#111419';
    ctx.beginPath();
    ctx.arc(bx + sA * 3.2, by - cA * 3.2, 1.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Diagonal terracotta triangular shock-mount strut hanging under sloping top tube
  const strutRear = lw(6, -32.5);
  const strutFront = lw(19, -37.5);
  ctx.strokeStyle = '#7d3e38';
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(strutRear.x, strutRear.y);
  ctx.lineTo(shockFront.x, shockFront.y);
  ctx.lineTo(strutFront.x, strutFront.y);
  ctx.stroke();
  ctx.strokeStyle = '#98524b';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(strutFront.x, strutFront.y);
  ctx.lineTo(shockFront.x, shockFront.y);
  ctx.stroke();

  // Sleek hydroformed downtube curving smoothly into BB shell
  drawTaperedTube(dtBend, htBot, 4.6, 5.0, frameGrad, 0.20);
  drawTaperedTube(bb, dtBend, 4.8, 4.5, frameGrad, 0.18);
  // Compact tapered head tube with black headset cups
  drawTaperedTube(htTop, htBot, 5.2, 5.8, '#6d3530', 0.22);
  ctx.strokeStyle = '#0f1216';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(htTop.x - 1 * cA, htTop.y - 1 * sA);
  ctx.lineTo(htTop.x + 2 * cA, htTop.y + 2 * sA);
  ctx.moveTo(htBot.x - 1 * cA, htBot.y - 1 * sA);
  ctx.lineTo(htBot.x + 2 * cA, htBot.y + 2 * sA);
  ctx.stroke();

  // Signature burnt-orange wrap stripe on lower seat tube (just above mainPivot)
  const stBand0 = lw(-14.6, 11.0);
  const stBand1 = lw(-15.6, 7.2);
  ctx.strokeStyle = '#d46528';
  ctx.lineWidth = 6.8;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(stBand0.x, stBand0.y);
  ctx.lineTo(stBand1.x, stBand1.y);
  ctx.stroke();

  // Signature burnt-orange wrap stripe on lower downtube (below logo)
  const dtBand0 = lw(5.2, 18.0);
  const dtBand1 = lw(8.0, 13.5);
  ctx.strokeStyle = '#d46528';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(dtBand0.x, dtBand0.y);
  ctx.lineTo(dtBand1.x, dtBand1.y);
  ctx.stroke();

  // Crisp silver-white 'co·op' logo centered along lower-mid downtube
  const dtAng = Math.atan2(htBot.y - dtBend.y, htBot.x - dtBend.x);
  const dtLogo = lw(14.5, 4.5);
  ctx.save();
  ctx.translate(dtLogo.x, dtLogo.y);
  ctx.rotate(dtAng);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '900 6.6px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('co·op', 0, 2.3);
  ctx.restore();

  // Tall exposed black dropper seatpost & trail saddle
  const collar0 = lw(-24, -18);
  const collar1 = lw(-24.8, -20.6);
  const midSeal = lw(-27.2, -31);
  const _drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const _dxD = (-27.2 - (-31.8)) * _drop * 0.85;
  const _dyD = (-31 - (-48.5)) * _drop * 0.85;
  const postTop = lw(-31.8 + _dxD, -48.5 + _dyD);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6.0;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(collar0.x, collar0.y);
  ctx.lineTo(collar1.x, collar1.y);
  ctx.stroke();
  // Dropper lower outer tube
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 5.0;
  ctx.beginPath();
  ctx.moveTo(collar1.x, collar1.y);
  ctx.lineTo(midSeal.x, midSeal.y);
  ctx.stroke();
  // Mid-post wiper seal ring
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 5.8;
  ctx.beginPath();
  ctx.moveTo(midSeal.x, midSeal.y);
  ctx.lineTo(midSeal.x - 0.5 * cA + 0.5 * sA, midSeal.y - 0.5 * sA - 2.0 * cA);
  ctx.stroke();
  // Sleek gloss-black dropper stanchion
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(midSeal.x, midSeal.y);
  ctx.lineTo(postTop.x, postTop.y);
  ctx.stroke();

  const railRear = lw(-40.5 + _dxD, -48.2 + _dyD);
  const railFront = lw(-25.5 + _dxD, -48.8 + _dyD);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(railRear.x, railRear.y);
  ctx.lineTo(railFront.x, railFront.y);
  ctx.stroke();

  const sTail = lw(-47 + _dxD, -51.8 + _dyD);
  const sMid = lw(-32 + _dxD, -50.2 + _dyD);
  const sNose = lw(-17 + _dxD, -51.0 + _dyD);
  const sBot = lw(-31 + _dxD, -48.5 + _dyD);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.2 * cA, sNose.y + 1.9 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 1.6 * cA, sTail.y + 2.2 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // --- 4. ROCKSHOX DELUXE SELECT+ REAR AIR SHOCK (DRAWN AFTER FRONT TRIANGLE — 100% UNOBSTRUCTED!) ---
  b._wbShockA = { x: shockFront.x, y: shockFront.y };
  b._wbShockB = { x: shockRear.x, y: shockRear.y };
  if (!b._wbHideShock) {
  const _c33Key = (tuning.bikeModel === 'coop33_legacy') ? 'coop33_legacy' : 'coop33';
  const _customSh = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[_c33Key] && bikeCustomizations[_c33Key].shock) ? getBikeShockSpec(_c33Key) : null;
  if (_customSh && _customSh.id !== 'rs_deluxe') {
    drawCustomRearShock(shockFront, shockRear, _customSh, 37.48, b.rear.maxCompPct || b.rear.compressionPct, false);
  } else {
  const sdx = shockRear.x - shockFront.x;
  const sdy = shockRear.y - shockFront.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  const spx = -suy;
  const spy = sux;
  const canLen = 16.0;
  const canEnd = { x: shockFront.x + sux * canLen, y: shockFront.y + suy * canLen };

  // Telescoping gloss-black anodized stanchion shaft sliding cleanly into upper air can
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(canEnd.x, canEnd.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(canEnd.x + spx * 1.0, canEnd.y + spy * 1.0);
  ctx.lineTo(shockRear.x + spx * 1.0, shockRear.y + spy * 1.0);
  ctx.stroke();

  // Live red travel-indicator sag O-ring seated on the exposed stanchion shaft
  const shMaxExposed = 37.48 - canLen;
  const shExposed = Math.max(0, sLen - canLen);
  const shMaxComp = Math.max(0, Math.min(1, b.rear.maxCompPct || b.rear.compressionPct || 0));
  const oRingFromCan = Math.min(shExposed - 1.4, Math.max(1.8, shMaxComp * shMaxExposed * 0.72));
  if (shExposed > 3.5) {
    const ox = canEnd.x + sux * oRingFromCan;
    const oy = canEnd.y + suy * oRingFromCan;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(ox - spx * 2.5, oy - spy * 2.5);
    ctx.lineTo(ox + spx * 2.5, oy + spy * 2.5);
    ctx.stroke();
  }

  // Fixed upper matte-black air can with cylindrical highlight, RockShox band & rebound dial
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(shockFront.x, shockFront.y);
  ctx.lineTo(canEnd.x, canEnd.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(shockFront.x + sux * 1.8 + spx * 1.9, shockFront.y + suy * 1.8 + spy * 1.9);
  ctx.lineTo(canEnd.x - sux * 1.8 + spx * 1.9, canEnd.y - suy * 1.8 + spy * 1.9);
  ctx.stroke();
  const badgeX = shockFront.x + sux * 8.6;
  const badgeY = shockFront.y + suy * 8.6;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(badgeX - spx * 2.4, badgeY - spy * 2.4);
  ctx.lineTo(badgeX + spx * 2.4, badgeY + spy * 2.4);
  ctx.stroke();
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(shockFront.x + sux * 2.0 - spx * 4.4, shockFront.y + suy * 2.0 - spy * 4.4, 1.5, 0, Math.PI * 2);
  ctx.fill();
  drawPivotBolt(shockFront.x, shockFront.y, 2.3);
  }
  }

  // --- 5. STRAIGHT SEATSTAY & FORGED BLACK CNC ROCKER (ON TOP OF SEAT TUBE — FULLY VISIBLE!) ---
  drawTaperedTube({ x: rx, y: ry }, ssPivot, 2.9, 3.8, terraSeat, 0.22);

  ctx.beginPath();
  ctx.moveTo(rockerPivot.x, rockerPivot.y);
  ctx.lineTo(ssPivot.x, ssPivot.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.closePath();
  ctx.fillStyle = '#181c22';
  ctx.fill();
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 4.8;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  drawPivotBolt(rockerPivot.x, rockerPivot.y, 2.8);
  drawPivotBolt(ssPivot.x, ssPivot.y, 2.3);
  drawPivotBolt(shockRear.x, shockRear.y, 2.3);
  drawPivotBolt(mainPivot.x, mainPivot.y, 2.8);

  // --- 6. SHIMANO SLX 1X CRANKSET ---
  drawCrankSet(b, bb, { ringR: 8.6, ringStroke: '#475569', pinColor: '#cbd5e1', boltR: 3.3, crankLabel: 'SLX' });
}

// Shared custom rear shock renderer (supports coil & Kashima/black air shock swaps from Garage)
function drawCustomRearShock(pStart, pEnd, shockSpec, maxLen, compPct, isPiggyUp = true) {
  const s = shockSpec || { style: 'air_kashima', springColor: '#d4a024', bodyColor: '#111419', label: 'FLOAT X2' };
  const sdx = pEnd.x - pStart.x;
  const sdy = pEnd.y - pStart.y;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  const spx = isPiggyUp ? -suy : suy;
  const spy = isPiggyUp ? sux : -sux;

  if (s.style === 'coil') {
    // Piggyback reservoir parallel to upper body
    const pb0 = { x: pStart.x + sux * 2 + spx * 6.4, y: pStart.y + suy * 2 + spy * 6.4 };
    const pb1 = { x: pStart.x + sux * 12.5 + spx * 6.4, y: pStart.y + suy * 12.5 + spy * 6.4 };
    ctx.strokeStyle = '#111419';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pb0.x, pb0.y);
    ctx.lineTo(pb1.x, pb1.y);
    ctx.stroke();
    ctx.fillStyle = s.springColor;
    ctx.beginPath();
    ctx.arc(pb1.x, pb1.y, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Damper shaft & upper body
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();

    const bodyLen = Math.min(13.5, sLen * 0.44);
    ctx.strokeStyle = s.bodyColor || '#111419';
    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pStart.x + sux * bodyLen, pStart.y + suy * bodyLen);
    ctx.stroke();

    // Compressing helical coil spring
    const coilStart = Math.min(5.2, sLen * 0.16);
    const coilEnd = Math.max(coilStart + 6, sLen - 4.2);
    const coils = 7;
    ctx.strokeStyle = s.springColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= coils * 2; i++) {
      const u = i / (coils * 2);
      const along = coilStart + u * (coilEnd - coilStart);
      const side = (i === 0 || i === coils * 2) ? 0 : (i % 2 === 1 ? -4.8 : 4.8);
      const px = pStart.x + sux * along + spx * side;
      const py = pStart.y + suy * along + spy * side;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    return;
  }

  // Air shock (Kashima Float X2 or black anodized Super Deluxe / Deluxe)
  const isKashima = s.style === 'air_kashima';
  const canLen = Math.min(17.5, Math.max(11.5, maxLen * 0.46));
  const canEnd = { x: pStart.x + sux * canLen, y: pStart.y + suy * canLen };

  // Telescoping stanchion shaft
  ctx.strokeStyle = isKashima ? '#d4a024' : '#181c22';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(canEnd.x, canEnd.y);
  ctx.lineTo(pEnd.x, pEnd.y);
  ctx.stroke();
  ctx.strokeStyle = isKashima ? 'rgba(254, 240, 138, 0.55)' : 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(canEnd.x + spx * 1.1, canEnd.y + spy * 1.1);
  ctx.lineTo(pEnd.x + spx * 1.1, pEnd.y + spy * 1.1);
  ctx.stroke();

  // Live sag O-ring
  const shExposed = Math.max(0, sLen - canLen);
  if (shExposed > 3.2) {
    const oDist = Math.min(shExposed - 1.3, Math.max(1.8, (compPct || 0.2) * (maxLen - canLen) * 0.68));
    const ox = canEnd.x + sux * oDist;
    const oy = canEnd.y + suy * oDist;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ox - spx * 2.6, oy - spy * 2.6);
    ctx.lineTo(ox + spx * 2.6, oy + spy * 2.6);
    ctx.stroke();
  }

  // Piggyback reservoir (Float X2 / Super Deluxe)
  if (s.id !== 'rs_deluxe') {
    const pb0 = { x: pStart.x + sux * 2.2 + spx * 6.4, y: pStart.y + suy * 2.2 + spy * 6.4 };
    const pb1 = { x: pStart.x + sux * 12.8 + spx * 6.4, y: pStart.y + suy * 12.8 + spy * 6.4 };
    ctx.strokeStyle = '#111419';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pb0.x, pb0.y);
    ctx.lineTo(pb1.x, pb1.y);
    ctx.stroke();
    ctx.fillStyle = isKashima ? '#2563eb' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(pb1.x, pb1.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main air can body
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 8.0;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(pStart.x, pStart.y);
  ctx.lineTo(canEnd.x, canEnd.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pStart.x + sux * 2 + spx * 2.1, pStart.y + suy * 2 + spy * 2.1);
  ctx.lineTo(canEnd.x - sux * 2 + spx * 2.1, canEnd.y - suy * 2 + spy * 2.1);
  ctx.stroke();
  // Micro brand accent band
  const mx = pStart.x + sux * (canLen * 0.52);
  const my = pStart.y + suy * (canLen * 0.52);
  ctx.strokeStyle = isKashima ? '#eab308' : '#e2e8f0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(mx - spx * 2.8, my - spy * 2.8);
  ctx.lineTo(mx + spx * 2.8, my + spy * 2.8);
  ctx.stroke();
}

function drawMetaSxFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE COMMENCAL META SX V5 (GLOSS BLACK / SILVER COMMENCAL)
  // 170mm / 165mm Mullet Enduro with verified VCS kinematics (37.84 -> 24.73px
  // monotonic stroke, ZERO clamping), under-TT Fox Float X2 Kashima air shock,
  // vertical VCS link behind seat tube, 12-speed GX Eagle & dropper post.
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;
  const rearL = worldToLocal(b, rx, ry);

  const bbL = { x: -10, y: 26 };
  const mainPivotL = { x: -14.0, y: 17.0 };
  const rockerPivotL = { x: -17.5, y: -13.0 };
  const shockFrontL = { x: 15.0, y: -25.5 };

  const horstL = solveCircleIntersect(mainPivotL, 53.89, rearL, 13.19, -1);
  const ssPivotL = solveCircleIntersect(rockerPivotL, 17.61, rearL, 68.50, -1);
  const angSh = Math.atan2(ssPivotL.y - rockerPivotL.y, ssPivotL.x - rockerPivotL.x) - 0.2951;
  const shockRearL = {
    x: rockerPivotL.x + Math.cos(angSh) * 16.35,
    y: rockerPivotL.y + Math.sin(angSh) * 16.35
  };

  const bb = lw(bbL.x, bbL.y);
  const mainPivot = lw(mainPivotL.x, mainPivotL.y);
  const rockerPivot = lw(rockerPivotL.x, rockerPivotL.y);
  const shockFront = lw(shockFrontL.x, shockFrontL.y);
  const shockRear = lw(shockRearL.x, shockRearL.y);
  const ssPivot = lw(ssPivotL.x, ssPivotL.y);
  const horstPivot = lw(horstL.x, horstL.y);
  const seatTop = lw(-24, -22);
  const htTop = lw(34, -45);
  const htBot = lw(39, -31);
  const dtBend = lw(2, 22);

  // 1. 12-speed SRAM GX Eagle cassette & live chain
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8, maxCogR: 14.4, cageLen: 15.0, chainringR: 8.6, rings: 5, chainWidth: 1.65, accentStroke: '#cbd5e1'
  });

  // 2. Rear brake caliper & gloss-black VCS chainstay + lower vertical linkage
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.2, 0, Math.PI * 2);
  ctx.fill();

  drawTaperedTube(horstPivot, mainPivot, 3.8, 5.2, '#0e1116', 0.28);
  drawTaperedTube({ x: rx, y: ry }, horstPivot, 4.0, 3.8, '#0e1116', 0.26);
  // Rubber chainstay protector
  const csDx = mainPivot.x - horstPivot.x;
  const csDy = mainPivot.y - horstPivot.y;
  const csLen = Math.hypot(csDx, csDy) || 1;
  ctx.strokeStyle = '#050709';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(horstPivot.x + csDx * 0.20 + (csDy / csLen) * 3.1, horstPivot.y + csDy * 0.20 - (csDx / csLen) * 3.1);
  ctx.lineTo(horstPivot.x + csDx * 0.72 + (csDy / csLen) * 3.4, horstPivot.y + csDy * 0.72 - (csDx / csLen) * 3.4);
  ctx.stroke();

  // Signature gloss pure-black hydroformed alloy front triangle
  const frameGrad = ctx.createLinearGradient(seatTop.x, seatTop.y, bb.x, bb.y);
  frameGrad.addColorStop(0, '#272c35');
  frameGrad.addColorStop(0.35, '#111419');
  frameGrad.addColorStop(1, '#06080b');

  drawTaperedTube(bb, seatTop, 4.6, 3.8, frameGrad, 0.30);
  drawTaperedTube(seatTop, htTop, 3.4, 4.0, frameGrad, 0.34);
  drawTaperedTube(dtBend, htBot, 5.0, 5.4, frameGrad, 0.30);
  drawTaperedTube(bb, dtBend, 5.2, 4.8, frameGrad, 0.26);
  drawTaperedTube(htTop, htBot, 5.6, 6.2, '#0d1015', 0.34);

  // Under-top-tube shock mount gusset
  const gA = lw(9, -34);
  const gB = lw(21, -39);
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gA.x, gA.y);
  ctx.lineTo(shockFront.x, shockFront.y);
  ctx.lineTo(gB.x, gB.y);
  ctx.stroke();

  // Crisp metallic silver-white 'COMMENCAL' lettering along downtube
  const dtAng = Math.atan2(htBot.y - dtBend.y, htBot.x - dtBend.x);
  const dtMid = lw(18.5, -2.5);
  ctx.save();
  ctx.translate(dtMid.x, dtMid.y);
  ctx.rotate(dtAng);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 5.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('C O M M E N C A L', 0, 1.9);
  ctx.restore();

  // Tall black dropper post & WTB trail saddle
  const collar0 = lw(-24, -22);
  const midSeal = lw(-27.2, -33);
  const _drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const _dxD = (-27.2 - (-31.8)) * _drop * 0.85;
  const _dyD = (-33 - (-50)) * _drop * 0.85;
  const postTop = lw(-31.8 + _dxD, -50 + _dyD);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(collar0.x, collar0.y);
  ctx.lineTo(midSeal.x, midSeal.y);
  ctx.stroke();
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(midSeal.x, midSeal.y);
  ctx.lineTo(postTop.x, postTop.y);
  ctx.stroke();
  const sTail = lw(-46 + _dxD, -52.5 + _dyD);
  const sMid = lw(-32 + _dxD, -51.0 + _dyD);
  const sNose = lw(-17.5 + _dxD, -51.8 + _dyD);
  const sBot = lw(-31 + _dxD, -49.2 + _dyD);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.2 * cA, sNose.y + 1.8 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 1.6 * cA, sTail.y + 2.2 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // 3. Rear shock (uses Garage custom shock if installed, default Fox Float X2 Factory Air!)
  b._wbShockA = { x: shockFront.x, y: shockFront.y };
  b._wbShockB = { x: shockRear.x, y: shockRear.y };
  if (!b._wbHideShock) {
    const _msxKey = (tuning.bikeModel === 'metasx_legacy') ? 'metasx_legacy' : 'metasx';
    const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(_msxKey) : null;
    drawCustomRearShock(shockRear, shockFront, shockSpec, 37.85, b.rear.maxCompPct || b.rear.compressionPct, false);
  }

  // 4. Seatstay + black CNC VCS rocker (drawn cleanly in front!)
  drawTaperedTube({ x: rx, y: ry }, ssPivot, 3.2, 4.0, '#111419', 0.28);
  ctx.beginPath();
  ctx.moveTo(rockerPivot.x, rockerPivot.y);
  ctx.lineTo(ssPivot.x, ssPivot.y);
  ctx.lineTo(shockRear.x, shockRear.y);
  ctx.closePath();
  ctx.fillStyle = '#181c22';
  ctx.fill();
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 5.0;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Vertical VCS lower link brace connecting mainPivot upward along seat tube
  const vcsTop = lw(-15.5, 4);
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(mainPivot.x, mainPivot.y);
  ctx.lineTo(vcsTop.x, vcsTop.y);
  ctx.stroke();

  drawPivotBolt(rx, ry, 3.8);
  drawPivotBolt(horstPivot.x, horstPivot.y, 2.5);
  drawPivotBolt(rockerPivot.x, rockerPivot.y, 2.8);
  drawPivotBolt(ssPivot.x, ssPivot.y, 2.3);
  drawPivotBolt(shockRear.x, shockRear.y, 2.3);
  drawPivotBolt(shockFront.x, shockFront.y, 2.3);
  drawPivotBolt(mainPivot.x, mainPivot.y, 2.8);

  drawCrankSet(b, bb, { ringR: 8.6, ringStroke: '#475569', pinColor: '#cbd5e1', boltR: 3.4, crankLabel: 'GX' });
}

function drawTyeeFrame(b) {
  // =======================================================================
  // PHOTO-ACCURATE PROPAIN TYEE 6 AL (RAW BRUSHED ALLOY SILVER / TRUE PRO10)
  // 170mm / 160mm 29" Enduro with authentic PRO10 dual-link floating shock:
  //   - Solid 1-piece brushed-silver rear triangle (NO Horst dropout pivot!)
  //   - Counter-rotating lower link (CW +0.62 rad) pushes bottom eyelet UP
  //   - Counter-rotating upper link (CCW -0.96 rad) pushes top eyelet DOWN
  //   - Verified vertical floating shock squeeze: 39.20px -> 27.95px
  //   - Straight brushed-silver seatstay crossing OUTSIDE the shock bay
  // =======================================================================
  const lw = (x, y) => localToWorld(b, x, y);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);
  const rx = b.rear.x;
  const ry = b.rear.y;

  const rearComp = Math.max(0, Math.min(1, b.rear.compressionPct || 0));
  const bbL = { x: -9, y: 26 };

  // Frame pivots (local)
  const loFrameL = { x: -1.5, y: 27.5 };   // downtube scoop ahead of BB
  const upFrameL = { x: -6.0, y: -20.5 };  // upper front shock pocket

  // Verified PRO10 counter-rotating lower link (CW -> cs & shBot swing UP)
  const loAng0 = Math.atan2(0.5, -16.0);
  const loAng = loAng0 + rearComp * 0.62;
  const sbRel = Math.atan2(-6.0, -10.0) - loAng0;
  const csL = {
    x: loFrameL.x + Math.cos(loAng) * 16.01,
    y: loFrameL.y + Math.sin(loAng) * 16.01
  };
  const shBotL = {
    x: loFrameL.x + Math.cos(loAng + sbRel) * 11.66,
    y: loFrameL.y + Math.sin(loAng + sbRel) * 11.66
  };

  // Verified PRO10 counter-rotating upper link (CCW -> ss swings FWD, shTop pushes DOWN)
  const upAng0 = Math.atan2(13.0, -1.0);
  const upAng = upAng0 - rearComp * 0.96;
  const stRel = Math.atan2(3.0, -9.5) - upAng0;
  const ssL = {
    x: upFrameL.x + Math.cos(upAng) * 13.04,
    y: upFrameL.y + Math.sin(upAng) * 13.04
  };
  const shTopL = {
    x: upFrameL.x + Math.cos(upAng + stRel) * 9.96,
    y: upFrameL.y + Math.sin(upAng + stRel) * 9.96
  };

  const bb = lw(bbL.x, bbL.y);
  const loFrame = lw(loFrameL.x, loFrameL.y);
  const cs = lw(csL.x, csL.y);
  const upFrame = lw(upFrameL.x, upFrameL.y);
  const ss = lw(ssL.x, ssL.y);
  const shTop = lw(shTopL.x, shTopL.y);
  const shBot = lw(shBotL.x, shBotL.y);

  const seatBase = lw(-20.5, -2);
  const stBack = lw(-20.5, -14);
  const seatTop = lw(-23.5, -25);
  const ttMid = lw(-8.0, -22.5);
  const htTop = lw(34, -45);
  const htBot = lw(39, -31);
  const dtBend = lw(3, 21.5);

  b._wbShockA = { x: shTop.x, y: shTop.y };
  b._wbShockB = { x: shBot.x, y: shBot.y };

  // 1. 12-speed SRAM X0 cassette & live chain
  drawDerailleurAndDrive(b, rx, ry, bb, {
    minCogR: 4.8, maxCogR: 14.4, cageLen: 15.0, chainringR: 8.6, rings: 5, chainWidth: 1.65, accentStroke: '#cbd5e1'
  });

  // 2. Lower PRO10 machined link (drawn behind chainring / rear triangle edge)
  ctx.beginPath();
  ctx.moveTo(loFrame.x, loFrame.y);
  ctx.lineTo(cs.x, cs.y);
  ctx.lineTo(shBot.x, shBot.y);
  ctx.closePath();
  ctx.fillStyle = '#1f2937';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // 3. Solid 1-piece brushed-silver rear triangle (chainstay + rear yoke strut — NO Horst pivot!)
  const rawGrad = ctx.createLinearGradient(seatTop.x, seatTop.y, bb.x, bb.y);
  rawGrad.addColorStop(0, '#f1f5f9');
  rawGrad.addColorStop(0.5, '#cbd5e1');
  rawGrad.addColorStop(1, '#94a3b8');

  // Solid CNC rear dropout gusset
  ctx.beginPath();
  ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Continuous straight brushed-silver chainstay from solid rear axle -> lower link
  drawTaperedTube({ x: rx, y: ry }, cs, 4.0, 4.8, '#cbd5e1', 0.34);

  // Rigid rear-triangle vertical yoke strut linking chainstay to seatstay behind shock bay
  const csYoke = { x: rx + (cs.x - rx) * 0.72, y: ry + (cs.y - ry) * 0.72 };
  const ssYoke = { x: rx + (ss.x - rx) * 0.62, y: ry + (ss.y - ry) * 0.62 };
  drawTaperedTube(csYoke, ssYoke, 3.0, 2.8, '#cbd5e1', 0.30);

  // Matte black ribbed chainstay protector
  const csDx = cs.x - rx;
  const csDy = cs.y - ry;
  const csLen = Math.hypot(csDx, csDy) || 1;
  ctx.strokeStyle = '#0f1216';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx + csDx * 0.22 + (csDy / csLen) * 3.1, ry + csDy * 0.22 - (csDx / csLen) * 3.1);
  ctx.lineTo(rx + csDx * 0.70 + (csDy / csLen) * 3.4, ry + csDy * 0.70 - (csDx / csLen) * 3.4);
  ctx.stroke();

  // Rear brake caliper
  const rCal = { x: rx + 10 * cA + 9 * sA, y: ry + 10 * sA - 9 * cA };
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(rCal.x, rCal.y, 4.0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Open twin-upright PRO10 shock tunnel + raw silver front triangle
  drawTaperedTube(bb, seatBase, 4.8, 4.2, rawGrad, 0.28);
  drawTaperedTube(stBack, seatTop, 3.8, 3.8, rawGrad, 0.32);
  drawTaperedTube(seatTop, ttMid, 3.4, 3.6, rawGrad, 0.34);
  drawTaperedTube(ttMid, htTop, 3.6, 4.0, rawGrad, 0.36);
  drawTaperedTube(dtBend, htBot, 5.2, 5.6, rawGrad, 0.30);
  drawTaperedTube(bb, dtBend, 5.4, 4.8, rawGrad, 0.26);
  drawTaperedTube(loFrame, dtBend, 4.6, 4.8, '#cbd5e1', 0.32);
  drawTaperedTube(htTop, htBot, 5.6, 6.2, '#cbd5e1', 0.36);

  // Twin-upright PRO10 shock tunnel struts framing the vertical floating shock bay
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(seatBase.x, seatBase.y);
  ctx.lineTo(stBack.x, stBack.y);
  ctx.moveTo(dtBend.x, dtBend.y - 2 * cA);
  ctx.lineTo(upFrame.x, upFrame.y);
  ctx.lineTo(ttMid.x, ttMid.y);
  ctx.stroke();

  // Bold black angled 'PROPAIN' downtube logo
  const dtAng = Math.atan2(htBot.y - dtBend.y, htBot.x - dtBend.x);
  const dtMid = lw(18.5, -2.5);
  ctx.save();
  ctx.translate(dtMid.x, dtMid.y);
  ctx.rotate(dtAng);
  ctx.fillStyle = '#111419';
  ctx.font = 'italic 900 7.4px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PROPAIN', 0, 2.6);
  ctx.restore();

  // Long black Bikeyoke dropper seatpost & Ergon saddle
  const collar0 = lw(-23.5, -25);
  const midSeal = lw(-26.3, -36);
  const _drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const _dxD = (-26.3 - (-31.0)) * _drop * 0.85;
  const _dyD = (-36 - (-52)) * _drop * 0.85;
  const postTop = lw(-31.0 + _dxD, -52 + _dyD);
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(collar0.x, collar0.y);
  ctx.lineTo(midSeal.x, midSeal.y);
  ctx.stroke();
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(midSeal.x, midSeal.y);
  ctx.lineTo(postTop.x, postTop.y);
  ctx.stroke();
  const sTail = lw(-45 + _dxD, -54.5 + _dyD);
  const sMid = lw(-31 + _dxD, -53.2 + _dyD);
  const sNose = lw(-16.5 + _dxD, -53.8 + _dyD);
  const sBot = lw(-30 + _dxD, -51.4 + _dyD);
  ctx.beginPath();
  ctx.moveTo(sTail.x, sTail.y);
  ctx.quadraticCurveTo(sMid.x, sMid.y, sNose.x, sNose.y);
  ctx.lineTo(sNose.x - 1.2 * cA, sNose.y + 1.8 * cA);
  ctx.quadraticCurveTo(sBot.x, sBot.y, sTail.x + 1.6 * cA, sTail.y + 2.2 * cA);
  ctx.closePath();
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // 5. Vertical floating RockShox Super Deluxe Ultimate air shock (squeezed from BOTH ends!)
  if (!b._wbHideShock) {
    const _tyeeKey = (tuning.bikeModel === 'tyee_legacy') ? 'tyee_legacy' : 'tyee';
    const shockSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec(_tyeeKey) : null;
    drawCustomRearShock(shTop, shBot, shockSpec, 39.2, b.rear.maxCompPct || b.rear.compressionPct, true);
  }

  // 6. Upper PRO10 counter-rotating link + straight brushed-silver seatstay (ON TOP across shock bay!)
  ctx.beginPath();
  ctx.moveTo(upFrame.x, upFrame.y);
  ctx.lineTo(ss.x, ss.y);
  ctx.lineTo(shTop.x, shTop.y);
  ctx.closePath();
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Straight brushed-silver seatstay running continuously from solid rear axle across shock bay -> upper link!
  drawTaperedTube({ x: rx, y: ry }, ss, 3.2, 4.1, '#e2e8f0', 0.36);

  // Subtle black 'PROPAIN' badge on rear seatstay near dropout
  const ssBadge = { x: rx + (ss.x - rx) * 0.28, y: ry + (ss.y - ry) * 0.28 };
  ctx.save();
  ctx.translate(ssBadge.x, ssBadge.y);
  ctx.rotate(Math.atan2(ss.y - ry, ss.x - rx));
  ctx.fillStyle = '#111419';
  ctx.fillRect(-7.5, -1.6, 15.0, 3.2);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 2.3px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PROPAIN', 0, 0.9);
  ctx.restore();

  // Authentic PRO10 pivot bolts ONLY (no Horst dropout pivot!)
  drawPivotBolt(rx, ry, 3.8);
  drawPivotBolt(loFrame.x, loFrame.y, 2.8);
  drawPivotBolt(cs.x, cs.y, 2.5);
  drawPivotBolt(upFrame.x, upFrame.y, 2.8);
  drawPivotBolt(ss.x, ss.y, 2.5);
  drawPivotBolt(shTop.x, shTop.y, 2.3);
  drawPivotBolt(shBot.x, shBot.y, 2.3);

  drawCrankSet(b, bb, { ringR: 8.6, ringStroke: '#475569', pinColor: '#cbd5e1', boltR: 3.4, crankLabel: 'X0' });
}

function drawForkAndBars(b) {
  const model = tuning.bikeModel;
  const forkSpec = (typeof getBikeForkSpec === 'function') ? getBikeForkSpec(model) : null;
  const isSingleCrown = forkSpec ? (forkSpec.crown === 'Single-Crown') : (model === 'capra' || model === 'capra_legacy' || model === 'trickshot' || model === 'trickshot_legacy' || model === 'coop' || model === 'coop_legacy' || model === 'coop33' || model === 'coop33_legacy' || model === 'metasx' || model === 'metasx_legacy' || model === 'tyee' || model === 'tyee_legacy');
  const isMonster = forkSpec ? !!forkSpec.isMonsterFork : (model === 'monster');
  const isCapra = model === 'capra' || model === 'capra_legacy';

  const crownTop = localToWorld(b, b.front.mountX, b.front.mountY);
  const cA = Math.cos(b.ca);
  const sA = Math.sin(b.ca);

  // Fork lower leg colors driven by active FORK_CATALOG part
  const lowerColor = forkSpec ? forkSpec.lowerColor : '#111827';
  const lowerHighlight = forkSpec ? forkSpec.lowerHighlight : '#334155';
  const stanchionType = forkSpec ? forkSpec.stanchion : 'kashima';
  const decalStyle = forkSpec ? forkSpec.decalStyle : 'fox40_gold';
  const showFender = forkSpec ? !!forkSpec.fender : (model === 'commencal' || model === 'commencal_legacy' || model === 'monster');
  const dialColor = forkSpec ? (forkSpec.dialColor || '#2563eb') : '#2563eb';
  const dialHi = forkSpec ? (forkSpec.dialHi || '#38bdf8') : '#38bdf8';

  // If the fork snapped, draw only the broken upper stanchion stub on the frame
  // plus the detached tumbling lowers attached to b.detachedFront!
  if (b.forkSnapped) {
    const ux = b.front.dirX * cA - b.front.dirY * sA;
    const uy = b.front.dirX * sA + b.front.dirY * cA;
    const stubLen = isSingleCrown ? 26 : 34;

    ctx.strokeStyle = stanchionType === 'black' ? '#27272a' : stanchionType === 'chrome' ? '#cbd5e1' : '#d4a024';
    ctx.lineWidth = isMonster ? 9.5 : 7.6;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(crownTop.x, crownTop.y);
    ctx.lineTo(crownTop.x + ux * stubLen, crownTop.y + uy * stubLen);
    ctx.stroke();

    // Exposed snapped metal/carbon fracture highlight
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(crownTop.x + ux * stubLen, crownTop.y + uy * stubLen, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Stem & handlebars still attached to head tube
    const stemTop = localToWorld(b, b.front.mountX - 2, b.front.mountY - 4);
    const barPos = localToWorld(b, b.front.mountX - 5, b.front.mountY - 10);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(crownTop.x, crownTop.y);
    ctx.lineTo(stemTop.x, stemTop.y);
    ctx.lineTo(barPos.x, barPos.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(barPos.x, barPos.y, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = '#18181b';
    ctx.fill();

    // Draw detached fork lowers + snapped stanchion piece tumbling with the front wheel
    if (b.detachedFront) {
      const df = b.detachedFront;
      const dux = Math.cos(df.legAngle);
      const duy = Math.sin(df.legAngle);
      const dSealX = df.x - dux * df.lowerLen;
      const dSealY = df.y - duy * df.lowerLen;
      const dStubX = dSealX - dux * 14;
      const dStubY = dSealY - duy * 14;

      ctx.strokeStyle = (model === 'trickshot' || model === 'trickshot_legacy' || model === 'coop33' || model === 'coop33_legacy') ? '#27272a' : '#d4a024';
      ctx.lineWidth = isMonster ? 9.5 : 7.6;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(dSealX, dSealY);
      ctx.lineTo(dStubX, dStubY);
      ctx.stroke();

      drawTaperedTube({ x: dSealX, y: dSealY }, { x: df.x, y: df.y }, 5.6, 4.2, lowerColor, 0.24);
      ctx.strokeStyle = '#090b0e';
      ctx.lineWidth = isMonster ? 12.2 : 10.2;
      ctx.beginPath();
      ctx.moveTo(dSealX - dux * 1.5, dSealY - duy * 1.5);
      ctx.lineTo(dSealX + dux * 2.4, dSealY + duy * 2.4);
      ctx.stroke();
      drawPivotBolt(df.x, df.y, 3.6);
    }
    return;
  }

  const dx = b.front.x - crownTop.x;
  const dy = b.front.y - crownTop.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Forward perpendicular normal (pointing toward the front of the bike)
  const fx = uy;
  const fy = -ux;

  const _wbForkSlide = b._wbForkSlide || 0;
  const _wbBarLift = b._wbBarLift || 0;
  const _wbHideFork = !!b._wbHideFork;
  const _wbHideBars = !!b._wbHideBars;
  const _wbCrownTop = { x: crownTop.x + ux * _wbForkSlide, y: crownTop.y + uy * _wbForkSlide };
  const _wbWheel = { x: b.front.x + ux * _wbForkSlide, y: b.front.y + uy * _wbForkSlide };
  const _wbLen = Math.max(24, Math.hypot(_wbWheel.x - _wbCrownTop.x, _wbWheel.y - _wbCrownTop.y));

  // Properly proportioned lower leg lengths with guaranteed bottom-out crown clearance
  const lowerLen = forkSpec ? (forkSpec.lowerLen || 36) : (isMonster ? 46 : 38);
  const crownBottomDist = isSingleCrown ? 14.5 : 15.0;
  const minSealDist = crownBottomDist + 7; // Physical bottom-out bumper clearance below crown
  const sealDist = Math.max(minSealDist, _wbLen - lowerLen);
  const sealX = _wbCrownTop.x + ux * sealDist;
  const sealY = _wbCrownTop.y + uy * sealDist;

  // Exposed steerer tube stub when sliding fork out or when bars are removed in Workbench
  if (!_wbHideFork && (_wbForkSlide > 2 || _wbHideBars || _wbBarLift > 2)) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(_wbCrownTop.x, _wbCrownTop.y);
    ctx.lineTo(_wbCrownTop.x - ux * 16, _wbCrownTop.y - uy * 16);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(_wbCrownTop.x - fx * 1.2, _wbCrownTop.y - fy * 1.2);
    ctx.lineTo(_wbCrownTop.x - ux * 16 - fx * 1.2, _wbCrownTop.y - uy * 16 - fy * 1.2);
    ctx.stroke();
  }

  // Upper stanchions driven by active FORK_CATALOG part
  const crownOffset = isSingleCrown ? 14.5 : 0;
  const stanchionStartX = _wbCrownTop.x + ux * crownOffset;
  const stanchionStartY = _wbCrownTop.y + uy * crownOffset;

  const stW = isMonster ? 9.5 : 7.6;
  const stGrad = ctx.createLinearGradient(
    stanchionStartX - fx * (stW * 0.5), stanchionStartY - fy * (stW * 0.5),
    stanchionStartX + fx * (stW * 0.5), stanchionStartY + fy * (stW * 0.5)
  );
  if (stanchionType === 'black') {
    stGrad.addColorStop(0, '#09090b');
    stGrad.addColorStop(0.45, '#3f3f46');
    stGrad.addColorStop(1, '#18181b');
  } else if (stanchionType === 'chrome') {
    stGrad.addColorStop(0, '#94a3b8');
    stGrad.addColorStop(0.32, '#f8fafc');
    stGrad.addColorStop(0.62, '#cbd5e1');
    stGrad.addColorStop(1, '#64748b');
  } else {
    stGrad.addColorStop(0, '#9a6b12');
    stGrad.addColorStop(0.35, '#f6d365');
    stGrad.addColorStop(0.62, '#d4a024');
    stGrad.addColorStop(1, '#7c530c');
  }

  const isBarspin = isSingleCrown && b.trick && b.trick.active === 'barspin';
  const barSpinAng = isBarspin ? (0.5 - 0.5 * Math.cos(b.trick.t * Math.PI)) * Math.PI * 2 : 0;
  const barCos = Math.cos(barSpinAng);
  const barSin = Math.sin(barSpinAng);
  const archBaseX = sealX + ux * 4;
  const archBaseY = sealY + uy * 4;
  const archScale = isBarspin ? Math.max(0.22, Math.abs(barCos)) * (barCos >= 0 ? 1 : -1) : 1;
  const archPeakX = sealX - ux * 5 + fx * (11 * archScale);
  const archPeakY = sealY - uy * 5 + fy * (11 * archScale);

  if (!_wbHideFork) {
  ctx.strokeStyle = stGrad;
  ctx.lineWidth = stW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stanchionStartX, stanchionStartY);
  ctx.lineTo(sealX, sealY);
  ctx.stroke();

  // Travel-indicator sag O-ring on the stanchion (slides up as you use more travel!)
  const maxUsed = b.front.maxCompPct || b.front.compressionPct;
  const oRingDist = Math.max(minSealDist + 2, sealDist - (b.front.restLen - b.front.minLen) * Math.max(0, maxUsed - b.front.compressionPct) * 0.85);
  if (oRingDist > crownBottomDist + 2 && oRingDist < sealDist - 2) {
    const ox = _wbCrownTop.x + ux * oRingDist;
    const oy = _wbCrownTop.y + uy * oRingDist;
    ctx.strokeStyle = isCapra ? '#f97316' : '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ox - fx * (stW * 0.52), oy - fy * (stW * 0.52));
    ctx.lineTo(ox + fx * (stW * 0.52), oy + fy * (stW * 0.52));
    ctx.stroke();
  }

  // Sleek bolt-on Front Mudguard Fender moving rigidly with front lowers
  if (showFender) {
    const forkAng = Math.atan2(uy, ux);
    ctx.save();
    ctx.translate(_wbWheel.x, _wbWheel.y);
    ctx.rotate(forkAng - Math.PI * 0.5);
    const fr = b.front.radius + 4.5;
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, fr, -Math.PI * 0.80, -Math.PI * 0.36);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, fr + 1.4, -Math.PI * 0.78, -Math.PI * 0.38);
    ctx.stroke();
    ctx.restore();
  }

  // Machined fork arch bridging cleanly over the front tire
  ctx.strokeStyle = lowerColor;
  ctx.lineWidth = isMonster ? 5.2 : 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(archBaseX, archBaseY);
  ctx.quadraticCurveTo(archPeakX, archPeakY, sealX + ux * 10 + fx * (6 * archScale), sealY + uy * 10 + fy * (6 * archScale));
  ctx.stroke();
  ctx.strokeStyle = lowerHighlight;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(archBaseX + fx * 1.5 * archScale, archBaseY + fy * 1.5 * archScale);
  ctx.quadraticCurveTo(archPeakX, archPeakY, sealX + ux * 9 + fx * (5.5 * archScale), sealY + uy * 9 + fy * (5.5 * archScale));
  ctx.stroke();

  // Sculpted fork lower legs (tapered toward front axle)
  const lowerTopR = isMonster ? 6.8 : 5.6;
  const lowerBotR = isMonster ? 5.2 : 4.2;
  drawTaperedTube({ x: sealX, y: sealY }, { x: _wbWheel.x, y: _wbWheel.y }, lowerTopR, lowerBotR, lowerColor, 0.24);

  // Fork lower decals driven by FORK_CATALOG decalStyle
  const forkAng = Math.atan2(uy, ux);
  if (decalStyle === 'fox40_gold' || decalStyle === 'fox38_gold') {
    const num = decalStyle === 'fox40_gold' ? '40' : '38';
    ctx.save();
    ctx.translate(sealX + ux * 9 + fx * 0.8, sealY + uy * 9 + fy * 0.8);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = '#eab308';
    ctx.font = '900 5.4px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(num, 0, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 23 + fx * 0.5, sealY + uy * 23 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#d4a024';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 0.45;
    ctx.font = '900 7.2px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('FOX', 0, 2.4);
    ctx.fillText('FOX', 0, 2.4);
    ctx.restore();
  } else if (decalStyle === 'fox38_black') {
    ctx.save();
    ctx.translate(sealX + ux * 9 + fx * 0.8, sealY + uy * 9 + fy * 0.8);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = '#090b0f';
    ctx.font = '900 5.4px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('38', 0, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 22 + fx * 0.5, sealY + uy * 22 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#090b0f';
    ctx.font = '900 7.2px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FOX', 0, 2.4);
    ctx.restore();
  } else if (decalStyle === 'bomber_dj') {
    ctx.save();
    ctx.translate(sealX + ux * 6.5, sealY + uy * 6.5);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-3.2, -1.6); ctx.lineTo(0, 1.8); ctx.lineTo(3.2, -1.6);
    ctx.lineTo(1.6, -1.6); ctx.lineTo(0, 0.2); ctx.lineTo(-1.6, -1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 18.5, sealY + uy * 18.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic 900 4.0px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BOMBER', -1.8, 1.4);
    ctx.fillStyle = '#090b0f';
    ctx.font = '900 3.6px Inter, sans-serif';
    ctx.fillText('DJ', 9.2, 1.4);
    ctx.restore();
  } else if (decalStyle === 'monster_400') {
    ctx.save();
    ctx.translate(sealX + ux * 10 + fx * 0.9, sealY + uy * 10 + fy * 0.9);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = '#a3e635';
    ctx.font = '900 5.6px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('400', 0, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 26 + fx * 0.5, sealY + uy * 26 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#a3e635';
    ctx.font = 'italic 900 5.0px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MONSTER', 0, 1.8);
    ctx.restore();
  } else if (decalStyle === 'rs_zeb' || decalStyle === 'rs_boxxer') {
    const lbl = decalStyle === 'rs_zeb' ? 'ZEB' : 'BOXXER';
    ctx.save();
    ctx.translate(sealX + ux * 19 + fx * 0.6, sealY + uy * 19 + fy * 0.6);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#f8fafc';
    ctx.font = decalStyle === 'rs_zeb' ? '900 7.4px Inter, sans-serif' : '900 4.8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, 0, 2.5);
    ctx.restore();
  } else if (decalStyle === 'ohlins_38') {
    ctx.save();
    ctx.translate(sealX + ux * 9 + fx * 0.8, sealY + uy * 9 + fy * 0.8);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 5.2px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('38', 0, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 21 + fx * 0.5, sealY + uy * 21 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 4.6px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ÖHLINS', 0, 1.6);
    ctx.restore();
  } else if (decalStyle === 'suntour_xct') {
    ctx.save();
    ctx.translate(sealX + ux * 17 + fx * 0.5, sealY + uy * 17 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.font = '800 3.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('XCT', 0, 1.3);
    ctx.restore();
  } else if (decalStyle === 'qlife_coil') {
    ctx.save();
    ctx.translate(sealX + ux * 17 + fx * 0.5, sealY + uy * 17 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = 'rgba(229, 164, 44, 0.85)';
    ctx.font = '800 3.4px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QLIFE', 0, 1.2);
    ctx.restore();
  } else if (decalStyle === 'rs_35') {
    ctx.save();
    ctx.translate(sealX + ux * 18 + fx * 0.5, sealY + uy * 18 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '900 4.6px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROCKSHOX', 0, 1.6);
    ctx.restore();
  } else if (decalStyle === 'fox_generic' && forkSpec) {
    const num = `${forkSpec.decalLeft || ''}${forkSpec.decalRight || ''}`;
    ctx.save();
    ctx.translate(sealX + ux * 9 + fx * 0.8, sealY + uy * 9 + fy * 0.8);
    ctx.rotate(forkAng - Math.PI * 0.5);
    ctx.fillStyle = forkSpec.decalColor || '#c9a24b';
    ctx.font = '900 5.4px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(num, 0, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(sealX + ux * 22 + fx * 0.5, sealY + uy * 22 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = forkSpec.decalColor || '#c9a24b';
    ctx.font = '900 7.0px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(forkSpec.decalMain || 'FOX', 0, 2.4);
    ctx.restore();
  } else if (decalStyle === 'generic_bold' && forkSpec) {
    const topTag = `${forkSpec.decalLeft || ''}${forkSpec.decalRight || ''}`;
    if (topTag) {
      ctx.save();
      ctx.translate(sealX + ux * 8.5 + fx * 0.6, sealY + uy * 8.5 + fy * 0.6);
      ctx.rotate(forkAng - Math.PI * 0.5);
      ctx.fillStyle = forkSpec.decalAccent || forkSpec.decalColor || '#f8fafc';
      ctx.font = '900 4.0px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(topTag, 0, 1.4);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(sealX + ux * 20 + fx * 0.5, sealY + uy * 20 + fy * 0.5);
    ctx.rotate(forkAng);
    ctx.fillStyle = forkSpec.decalColor || '#f8fafc';
    const lbl = (forkSpec.decalMain || forkSpec.short || '').toUpperCase();
    ctx.font = lbl.length > 5 ? '900 4.2px Inter, sans-serif' : '900 5.8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, 0, 2.0);
    ctx.restore();
  }

  // Sleek dust wiper seal collar at top of lowers
  ctx.strokeStyle = '#090b0e';
  ctx.lineWidth = isMonster ? 12.2 : 10.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(sealX - ux * 1.5, sealY - uy * 1.5);
  ctx.lineTo(sealX + ux * 2.4, sealY + uy * 2.4);
  ctx.stroke();

  // Front brake caliper (all bikes except rear-brake-only Propain Trickshot)
  if (model !== 'trickshot') {
    const calX = _wbWheel.x - ux * 11 - fx * 6.5;
    const calY = _wbWheel.y - uy * 11 - fy * 6.5;
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(calX, calY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(calX - 1.5, calY - 1.5, 3, 3);
  }

  // Front thru-axle dropout bolt
  drawPivotBolt(_wbWheel.x, _wbWheel.y, 3.6);

  // Scaled-down realistic CNC Fork Crown(s): dual-crown for DH/Monster, sculpted single-crown otherwise
  const crownLowX = _wbCrownTop.x + ux * crownBottomDist;
  const crownLowY = _wbCrownTop.y + uy * crownBottomDist;
  const crownThick = isMonster ? 6.2 : 4.8;
  const crownHalfSpan = isMonster ? 5.2 : 4.2;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = crownThick;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(crownLowX - fx * crownHalfSpan, crownLowY - fy * crownHalfSpan);
  ctx.lineTo(crownLowX + fx * crownHalfSpan, crownLowY + fy * crownHalfSpan);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(crownLowX - ux * (crownThick * 0.28) - fx * (crownHalfSpan * 0.85), crownLowY - uy * (crownThick * 0.28) - fy * (crownHalfSpan * 0.85));
  ctx.lineTo(crownLowX - ux * (crownThick * 0.28) + fx * (crownHalfSpan * 0.85), crownLowY - uy * (crownThick * 0.28) + fy * (crownHalfSpan * 0.85));
  ctx.stroke();

  if (!isSingleCrown) {
    // Black rubber stanchion frame bumper right below the upper crown on Fox 40 (V10 / Commencal)
    if (model === 'v10' || model === 'v10_legacy' || model === 'commencal' || model === 'commencal_legacy') {
      const bmpX = _wbCrownTop.x + ux * 9.5;
      const bmpY = _wbCrownTop.y + uy * 9.5;
      ctx.strokeStyle = '#090b0e';
      ctx.lineWidth = 9.2;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(bmpX - ux * 1.8, bmpY - uy * 1.8);
      ctx.lineTo(bmpX + ux * 1.8, bmpY + uy * 1.8);
      ctx.stroke();
    }
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = crownThick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(_wbCrownTop.x - fx * crownHalfSpan, _wbCrownTop.y - fy * crownHalfSpan);
    ctx.lineTo(_wbCrownTop.x + fx * crownHalfSpan, _wbCrownTop.y + fy * crownHalfSpan);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(_wbCrownTop.x - ux * (crownThick * 0.28) - fx * (crownHalfSpan * 0.85), _wbCrownTop.y - uy * (crownThick * 0.28) - fy * (crownHalfSpan * 0.85));
    ctx.lineTo(_wbCrownTop.x - ux * (crownThick * 0.28) + fx * (crownHalfSpan * 0.85), _wbCrownTop.y - uy * (crownThick * 0.28) + fy * (crownHalfSpan * 0.85));
    ctx.stroke();
    // Anodized top dial cap driven by FORK_CATALOG
    const capX = _wbCrownTop.x - ux * 3.0;
    const capY = _wbCrownTop.y - uy * 3.0;
    ctx.fillStyle = dialColor;
    ctx.beginPath();
    ctx.arc(capX, capY, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dialHi;
    ctx.beginPath();
    ctx.arc(capX - 0.35, capY - 0.35, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Single-crown compression dial cap driven by FORK_CATALOG
    const capX = crownLowX - ux * 2.7;
    const capY = crownLowY - uy * 2.7;
    ctx.fillStyle = dialColor;
    ctx.beginPath();
    ctx.arc(capX, capY, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dialHi;
    ctx.beginPath();
    ctx.arc(capX - 0.35, capY - 0.35, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  } // end !_wbHideFork

  // Stem & handlebar positions (tall curved cruiser riser stem + front LED headlight on Qlife CityOne 2.0!)
  const isCityOneCockpit = (model === 'cityone' || model === 'cityone_legacy');
  if (isCityOneCockpit && !_wbHideFork && _wbForkSlide < 2) {
    const hlCrownX = _wbCrownTop.x + ux * crownBottomDist;
    const hlCrownY = _wbCrownTop.y + uy * crownBottomDist;
    const hlX = hlCrownX + fx * 10.5 - ux * 1.5;
    const hlY = hlCrownY + fy * 10.5 - uy * 1.5;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(hlCrownX, hlCrownY);
    ctx.lineTo(hlX, hlY);
    ctx.stroke();
    ctx.save();
    ctx.translate(hlX, hlY);
    ctx.rotate(b.ca);
    ctx.fillStyle = '#181c22';
    ctx.fillRect(-4.0, -3.5, 7.2, 7.0);
    ctx.fillStyle = tuning.timeOfDay === 'night' ? '#fef08a' : '#e2e8f0';
    ctx.fillRect(2.6, -2.8, 1.8, 5.6);
    ctx.restore();
  }
  const _stemBase = { x: crownTop.x - ux * _wbBarLift, y: crownTop.y - uy * _wbBarLift };
  const stemTopRaw = isCityOneCockpit
    ? localToWorld(b, b.front.mountX - 1, b.front.mountY - 12)
    : localToWorld(b, b.front.mountX - 2, b.front.mountY - 4);
  const barPosRaw = isCityOneCockpit
    ? localToWorld(b, b.front.mountX - 4, b.front.mountY - 18)
    : localToWorld(b, b.front.mountX - 5, b.front.mountY - 10);
  const stemTop = { x: stemTopRaw.x - ux * _wbBarLift, y: stemTopRaw.y - uy * _wbBarLift };
  const barPos = { x: barPosRaw.x - ux * _wbBarLift, y: barPosRaw.y - uy * _wbBarLift };

  // Routed hydraulic front brake hose (sweeping smoothly forward on Fox 40)
  if (!_wbHideFork && !_wbHideBars && _wbForkSlide < 2 && _wbBarLift < 2 && model !== 'trickshot') {
    const calX = b.front.x - ux * 11 - fx * 6.5;
    const calY = b.front.y - uy * 11 - fy * 6.5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineWidth = (model === 'v10' || model === 'v10_legacy' || model === 'commencal' || model === 'commencal_legacy') ? 1.85 : 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(barPos.x + 3, barPos.y + 3);
    if (model === 'v10' || model === 'v10_legacy' || model === 'commencal' || model === 'commencal_legacy') {
      ctx.bezierCurveTo(
        crownTop.x + fx * 22, crownTop.y + fy * 22 + 4,
        sealX + fx * 18, sealY + fy * 18 - 8,
        archPeakX - fx * 3, archPeakY - fy * 3
      );
      ctx.quadraticCurveTo(sealX - fx * 6, sealY - fy * 6 + 10, calX, calY);
    } else {
      ctx.quadraticCurveTo(crownTop.x + fx * 12, crownTop.y + fy * 12 + 6, archPeakX - fx * 4, archPeakY - fy * 4);
      ctx.quadraticCurveTo(sealX - fx * 6, sealY - fy * 6 + 10, calX, calY);
    }
    ctx.stroke();
  }

  if (_wbHideBars) return;

  // Short CNC stem & handlebars (with 2.5D 360° barspin cross-bar sweep!)
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(_stemBase.x, _stemBase.y);
  ctx.lineTo(stemTop.x, stemTop.y);
  ctx.lineTo(barPos.x, barPos.y);
  ctx.stroke();

  if (isBarspin) {
    // Sweeping handlebar cross-bar showing left & right grips rotating full 360°
    const barSpan = 16 * barSin;
    const gL = { x: barPos.x + fx * barSpan, y: barPos.y + fy * barSpan };
    const gR = { x: barPos.x - fx * barSpan, y: barPos.y - fy * barSpan };
    ctx.strokeStyle = '#111419';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(gL.x, gL.y);
    ctx.lineTo(gR.x, gR.y);
    ctx.stroke();
    [gL, gR].forEach((gp) => {
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = '#18181b';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  } else {
    // Brake lever blade
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(barPos.x, barPos.y + 2);
    ctx.lineTo(barPos.x + 7, barPos.y + 5);
    ctx.stroke();

    // Slack barspin rear-brake cable loop on Propain Trickshot
    if (model === 'trickshot') {
      ctx.strokeStyle = 'rgba(15, 20, 26, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(barPos.x + 4, barPos.y + 3);
      ctx.quadraticCurveTo(crownTop.x + fx * 15, crownTop.y + fy * 15 - 4, crownTop.x - fx * 3, crownTop.y - fy * 3 + 4);
      ctx.stroke();
    }

    // Lock-on grip with metal clamp ring (black flanged DJ grip on Trickshot; LCD display + grip on CityOne)
    if (model === 'cityone' || model === 'cityone_legacy') {
      ctx.save();
      ctx.translate(barPos.x + 2, barPos.y - 4);
      ctx.rotate(b.ca);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-3.5, -2.5, 7.0, 5.0);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-2.5, -1.6, 5.0, 3.0);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(barPos.x, barPos.y, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = model === 'trickshot' ? '#334155' : '#64748b';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

function getRiderAccentColor() {
  const m = (typeof getBaseModelKey === 'function') ? getBaseModelKey(tuning.bikeModel) : tuning.bikeModel;
  const cust = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[tuning.bikeModel]) ? bikeCustomizations[tuning.bikeModel] : null;
  if (cust && cust.paint && cust.paint.frame) return cust.paint.frame;
  if (m === 'capra' || m === 'capra_legacy') return '#f97316';
  if (m === 'commencal' || m === 'commencal_legacy') return '#38bdf8';
  if (m === 'trickshot' || m === 'trickshot_legacy') return '#c7b299';
  if (m === 'monster') return '#a3e635';
  if (m === 'coop' || m === 'coop_legacy') return '#e11d48';
  if (m === 'coop33' || m === 'coop33_legacy') return '#ea580c';
  if (m === 'metasx' || m === 'metasx_legacy') return '#e2e8f0';
  if (m === 'tyee' || m === 'tyee_legacy') return '#ef4444';
  if (m === 'cityone' || m === 'cityone_legacy') return '#f59e0b';
  return '#ef4444';
}

function drawHumanLeg(hip, knee, ankle, footAngle, accentColor, isFar = false) {
  // Vector helpers for anatomical thigh/calf cross-section offsets
  const normPerp = (a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    // Perpendicular pointing "front" (right/up side for a forward-facing rider)
    return { ux: dx / l, uy: dy / l, nx: dy / l, ny: -dx / l, len: l };
  };
  const th = normPerp(hip, knee);
  const sh = normPerp(knee, ankle);
  // Bisector normal at the knee joint for a smooth, unbroken continuous silhouette
  let knX = th.nx + sh.nx;
  let knY = th.ny + sh.ny;
  const knL = Math.hypot(knX, knY) || 1;
  knX /= knL;
  knY /= knL;

  // Scaled 1:1 adult front profile (quad -> kneecap -> shin) and rear profile (hamstring -> calf)
  const hF = { x: hip.x + th.nx * 9.8, y: hip.y + th.ny * 9.8 };
  const hB = { x: hip.x - th.nx * 8.8, y: hip.y - th.ny * 8.8 };
  const tMidF = { x: (hip.x + knee.x) * 0.5 + th.nx * 9.5, y: (hip.y + knee.y) * 0.5 + th.ny * 9.5 };
  const tMidB = { x: (hip.x + knee.x) * 0.5 - th.nx * 7.6, y: (hip.y + knee.y) * 0.5 - th.ny * 7.6 };
  const kF = { x: knee.x + knX * 7.5, y: knee.y + knY * 7.5 };
  const kB = { x: knee.x - knX * 5.0, y: knee.y - knY * 5.0 };
  const calfB = { x: knee.x + sh.ux * (sh.len * 0.36) - sh.nx * 6.8, y: knee.y + sh.uy * (sh.len * 0.36) - sh.ny * 6.8 };
  const shinF = { x: knee.x + sh.ux * (sh.len * 0.42) + sh.nx * 5.5, y: knee.y + sh.uy * (sh.len * 0.42) + sh.ny * 5.5 };
  const aF = { x: ankle.x + sh.nx * 4.1, y: ankle.y + sh.ny * 4.1 };
  const aB = { x: ankle.x - sh.nx * 4.1, y: ankle.y - sh.ny * 4.1 };

  // Continuous anatomically contoured trail-pant leg path (no floating joint discs!)
  ctx.beginPath();
  ctx.moveTo(hF.x, hF.y);
  ctx.quadraticCurveTo(tMidF.x, tMidF.y, kF.x, kF.y);
  ctx.quadraticCurveTo(shinF.x, shinF.y, aF.x, aF.y);
  ctx.lineTo(aB.x, aB.y);
  ctx.quadraticCurveTo(calfB.x, calfB.y, kB.x, kB.y);
  ctx.quadraticCurveTo(tMidB.x, tMidB.y, hB.x, hB.y);
  ctx.closePath();

  const legGrad = ctx.createLinearGradient(tMidF.x, tMidF.y, tMidB.x, tMidB.y);
  if (isFar) {
    legGrad.addColorStop(0, '#161f2c');
    legGrad.addColorStop(0.55, '#0e141d');
    legGrad.addColorStop(1, '#070a0f');
  } else {
    legGrad.addColorStop(0, '#334155');
    legGrad.addColorStop(0.32, '#1e293b');
    legGrad.addColorStop(0.85, '#111827');
    legGrad.addColorStop(1, '#090d14');
  }
  ctx.fillStyle = legGrad;
  ctx.fill();

  if (!isFar) {
    // Integrated flush dark technical knee panel seam (internal pant styling)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(9, 13, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(knee.x + knX * 2.4, knee.y + knY * 2.4, 7.6, 5.2, Math.atan2(sh.uy, sh.ux) - 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle fabric crease shadow behind bent knee & upper thigh
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kB.x + knX * 1.5, kB.y + knY * 1.5);
    ctx.lineTo(knee.x + knX * 0.2, knee.y + knY * 0.2);
    ctx.stroke();

    // Micro accent seam stitch running down the outer thigh panel
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hip.x + th.nx * 5.2, hip.y + th.ny * 5.2);
    ctx.lineTo(knee.x + th.nx * 3.8, knee.y + th.ny * 3.8);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();

    // Crisp dark ankle sock cuff right above shoe collar
    const sockTop = { x: ankle.x - sh.ux * 5.8, y: ankle.y - sh.uy * 5.8 };
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 8.4;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(ankle.x, ankle.y);
    ctx.stroke();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sockTop.x + sh.nx * 3.9, sockTop.y + sh.ny * 3.9);
    ctx.lineTo(sockTop.x - sh.nx * 3.9, sockTop.y - sh.ny * 3.9);
    ctx.stroke();
  }

  // Scaled Five Ten-style flat-pedal MTB shoe planted squarely onto the pedal spindle
  drawMTBShoe(ankle, footAngle, accentColor, isFar);
}

function drawMTBShoe(pos, angle, accentColor, isFar = false) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.scale(1.18, 1.18);
  // Shift down slightly so the flat rubber sole contacts the pedal surface directly
  ctx.translate(0, 0.8);
  // Sculpted Five Ten-style flat-pedal MTB shoe upper
  ctx.beginPath();
  ctx.moveTo(-7.5, -2.5);
  ctx.lineTo(1.5, -4.5);
  ctx.quadraticCurveTo(8.5, -3.5, 9.5, 0.5);
  ctx.lineTo(8.5, 3.0);
  ctx.lineTo(-7.5, 3.0);
  ctx.closePath();
  ctx.fillStyle = isFar ? '#0b0f14' : '#1e293b';
  ctx.fill();
  // Gum-rubber Stealth sole & white midsole stripe
  ctx.fillStyle = isFar ? '#1e293b' : '#cbd5e1';
  ctx.fillRect(-7.4, 1.4, 16.0, 1.1);
  ctx.fillStyle = '#090b0e';
  ctx.fillRect(-7.4, 2.4, 16.2, 1.4);
  if (!isFar) {
    // Heel accent & laces
    ctx.fillStyle = accentColor;
    ctx.fillRect(-7.0, -1.8, 3.2, 2.6);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(1.5, -3.2);
    ctx.lineTo(4.2, -2.4);
    ctx.moveTo(3.5, -2.4);
    ctx.lineTo(6.0, -1.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHumanTorso(hip, shoulder, head, accentColor) {
  const dx = shoulder.x - hip.x;
  const dy = shoulder.y - hip.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Back normal (points up-left behind back) vs chest normal (points down-right toward bars)
  const bx = uy;
  const by = -ux;

  // --- 1. Shaded athletic human neck connecting jersey collar cleanly to skull base (flip-safe!) ---
  const neckBase = { x: shoulder.x + ux * 1.5 + bx * 0.5, y: shoulder.y + uy * 1.5 + by * 0.5 };
  const neckTop = { x: head.x - ux * 5.0, y: head.y - uy * 5.0 };
  const nDx = neckTop.x - neckBase.x;
  const nDy = neckTop.y - neckBase.y;
  const nL = Math.hypot(nDx, nDy) || 1;
  const nNx = -nDy / nL;
  const nNy = nDx / nL;
  ctx.beginPath();
  ctx.moveTo(neckBase.x + nNx * 5.4, neckBase.y + nNy * 5.4);
  ctx.lineTo(neckTop.x + nNx * 4.8, neckTop.y + nNy * 4.8);
  ctx.lineTo(neckTop.x - nNx * 4.8, neckTop.y - nNy * 4.8);
  ctx.lineTo(neckBase.x - nNx * 5.6, neckBase.y - nNy * 5.6);
  ctx.closePath();
  const neckGrad = ctx.createLinearGradient(
    neckBase.x + nNx * 5.6, neckBase.y + nNy * 5.6,
    neckBase.x - nNx * 5.6, neckBase.y - nNy * 5.6
  );
  neckGrad.addColorStop(0, '#a9724e');
  neckGrad.addColorStop(0.55, '#d8a47f');
  neckGrad.addColorStop(1, '#c38c67');
  ctx.fillStyle = neckGrad;
  ctx.fill();

  // --- 2. Subtle low-profile trail hip/hydration pack tucked on lower-mid back ---
  const pk0 = { x: hip.x + ux * (len * 0.16) + bx * 7.8, y: hip.y + uy * (len * 0.16) + by * 7.8 };
  const pk1 = { x: hip.x + ux * (len * 0.68) + bx * 9.4, y: hip.y + uy * (len * 0.68) + by * 9.4 };
  ctx.strokeStyle = '#0c1118';
  ctx.lineWidth = 8.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pk0.x, pk0.y);
  ctx.lineTo(pk1.x, pk1.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(pk0.x + bx * 2.8, pk0.y + by * 2.8);
  ctx.lineTo(pk1.x + bx * 2.8, pk1.y + by * 2.8);
  ctx.stroke();

  // --- 3. Scaled 1:1 anatomically contoured adult torso & loose-fit MTB jersey ---
  const tailHem = { x: hip.x - ux * 6.0 + bx * 9.0, y: hip.y - uy * 6.0 + by * 9.0 };
  const frontHem = { x: hip.x - ux * 2.5 - bx * 7.2, y: hip.y - uy * 2.5 - by * 7.2 };
  const backArch = { x: hip.x + ux * (len * 0.50) + bx * 12.2, y: hip.y + uy * (len * 0.50) + by * 12.2 };
  const chestCurve = { x: hip.x + ux * (len * 0.48) - bx * 8.4, y: hip.y + uy * (len * 0.48) - by * 8.4 };
  const shBack = { x: shoulder.x + bx * 9.4, y: shoulder.y + by * 9.4 };
  const shFront = { x: shoulder.x - bx * 8.2, y: shoulder.y - by * 8.2 };

  ctx.beginPath();
  ctx.moveTo(tailHem.x, tailHem.y);
  ctx.quadraticCurveTo(backArch.x, backArch.y, shBack.x, shBack.y);
  ctx.quadraticCurveTo(shoulder.x + ux * 5.5, shoulder.y + uy * 5.5, shFront.x, shFront.y);
  ctx.quadraticCurveTo(chestCurve.x, chestCurve.y, frontHem.x, frontHem.y);
  ctx.quadraticCurveTo(hip.x - ux * 4.5, hip.y - uy * 4.5, tailHem.x, tailHem.y);
  ctx.closePath();

  const mx = (hip.x + shoulder.x) * 0.5;
  const my = (hip.y + shoulder.y) * 0.5;
  const jGrad = ctx.createLinearGradient(mx + bx * 11, my + by * 11, mx - bx * 8, my - by * 8);
  jGrad.addColorStop(0, '#475569');
  jGrad.addColorStop(0.32, '#273446');
  jGrad.addColorStop(0.75, '#182230');
  jGrad.addColorStop(1, '#0d141d');
  ctx.fillStyle = jGrad;
  ctx.fill();

  // Clipped internal jersey graphics, fabric folds & crew neck collar
  ctx.save();
  ctx.clip();
  // Diagonal race jersey panel accent
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(hip.x + ux * (len * 0.14) + bx * 10, hip.y + uy * (len * 0.14) + by * 10);
  ctx.lineTo(hip.x + ux * (len * 0.42) + bx * 10, hip.y + uy * (len * 0.42) + by * 10);
  ctx.lineTo(hip.x + ux * (len * 0.80) - bx * 9, hip.y + uy * (len * 0.80) - by * 9);
  ctx.lineTo(hip.x + ux * (len * 0.54) - bx * 9, hip.y + uy * (len * 0.54) - by * 9);
  ctx.closePath();
  ctx.fill();
  // Subtle crisp white pinstripe beside jersey panel
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(hip.x + ux * (len * 0.45) + bx * 10, hip.y + uy * (len * 0.45) + by * 10);
  ctx.lineTo(hip.x + ux * (len * 0.83) - bx * 9, hip.y + uy * (len * 0.83) - by * 9);
  ctx.stroke();
  // Natural jersey fabric drape shadow near waist hem
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hip.x + ux * 6 + bx * 7, hip.y + uy * 6 + by * 7);
  ctx.quadraticCurveTo(hip.x + ux * 9, hip.y + uy * 9, hip.x + ux * 4 - bx * 5, hip.y + uy * 4 - by * 5);
  ctx.stroke();
  // Subtle ribbed crew-neck collar shadow
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(shoulder.x + ux * 2.5, shoulder.y + uy * 2.5, 6.2, Math.atan2(by, bx) - 0.5, Math.atan2(-by, -bx) + 0.5);
  ctx.stroke();
  ctx.restore();

  // Soft back/shoulder rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tailHem.x + ux * 6 - bx * 1.4, tailHem.y + uy * 6 - by * 1.4);
  ctx.quadraticCurveTo(backArch.x - bx * 1.5, backArch.y - by * 1.5, shBack.x - bx * 1.4, shBack.y - by * 1.4);
  ctx.stroke();
}

function drawHumanArm(shoulder, elbow, hand, accentColor, isFar = false) {
  const seg = (a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    return { ux: dx / l, uy: dy / l, nx: -dy / l, ny: dx / l, len: l };
  };
  const ua = seg(shoulder, elbow);
  const fa = seg(elbow, hand);

  // --- 1. Upper arm in 3/4-length MTB jersey sleeve ---
  const slEnd = {
    x: elbow.x + fa.ux * (fa.len * 0.24),
    y: elbow.y + fa.uy * (fa.len * 0.24)
  };
  // Continuous sleeve path covering shoulder cap down past the elbow bend
  let elX = ua.nx + fa.nx;
  let elY = ua.ny + fa.ny;
  const elL = Math.hypot(elX, elY) || 1;
  elX /= elL; elY /= elL;

  // --- 2. Natural shaded human skin-tone forearm (elbow sleeve cuff -> wrist) ---
  const wrist = { x: hand.x - fa.ux * 4.2, y: hand.y - fa.uy * 4.2 };
  ctx.beginPath();
  ctx.moveTo(elbow.x + fa.nx * 4.6, elbow.y + fa.ny * 4.6);
  ctx.lineTo(wrist.x + fa.nx * 3.0, wrist.y + fa.ny * 3.0);
  ctx.lineTo(wrist.x - fa.nx * 3.0, wrist.y - fa.ny * 3.0);
  ctx.lineTo(elbow.x - fa.nx * 4.2, elbow.y - fa.ny * 4.2);
  ctx.closePath();

  const skinGrad = ctx.createLinearGradient(
    elbow.x - fa.nx * 4.6, elbow.y - fa.ny * 4.6,
    elbow.x + fa.nx * 4.6, elbow.y + fa.ny * 4.6
  );
  if (isFar) {
    skinGrad.addColorStop(0, '#9c6644');
    skinGrad.addColorStop(1, '#6f452c');
  } else {
    skinGrad.addColorStop(0, '#e0ac86');
    skinGrad.addColorStop(0.55, '#cf946d');
    skinGrad.addColorStop(1, '#9e6846');
  }
  ctx.fillStyle = skinGrad;
  ctx.fill();

  // Draw the scaled 3/4 MTB jersey sleeve overlapping cleanly over the upper forearm
  ctx.beginPath();
  ctx.moveTo(shoulder.x + ua.nx * 6.8, shoulder.y + ua.ny * 6.8);
  ctx.quadraticCurveTo(elbow.x + elX * 5.5, elbow.y + elY * 5.5, slEnd.x + fa.nx * 4.8, slEnd.y + fa.ny * 4.8);
  ctx.lineTo(slEnd.x - fa.nx * 4.8, slEnd.y - fa.ny * 4.8);
  ctx.quadraticCurveTo(elbow.x - elX * 5.1, elbow.y - elY * 5.1, shoulder.x - ua.nx * 6.4, shoulder.y - ua.ny * 6.4);
  ctx.arc(shoulder.x, shoulder.y, 6.6, Math.atan2(-ua.ny, -ua.nx), Math.atan2(ua.ny, ua.nx), false);
  ctx.closePath();

  const slGrad = ctx.createLinearGradient(
    shoulder.x - ua.nx * 7, shoulder.y - ua.ny * 7,
    shoulder.x + ua.nx * 7, shoulder.y + ua.ny * 7
  );
  if (isFar) {
    slGrad.addColorStop(0, '#1e293b');
    slGrad.addColorStop(1, '#0b0f17');
  } else {
    slGrad.addColorStop(0, '#475569');
    slGrad.addColorStop(0.45, '#273446');
    slGrad.addColorStop(1, '#111827');
  }
  ctx.fillStyle = slGrad;
  ctx.fill();

  if (!isFar) {
    // Subtle dark cuff trim band on 3/4 sleeve
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(slEnd.x + fa.nx * 4.8, slEnd.y + fa.ny * 4.8);
    ctx.lineTo(slEnd.x - fa.nx * 4.8, slEnd.y - fa.ny * 4.8);
    ctx.stroke();

    // Soft elbow sleeve fabric fold
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(elbow.x - elX * 1.4, elbow.y - elY * 1.4);
    ctx.lineTo(elbow.x + elX * 2.6, elbow.y + elY * 2.6);
    ctx.stroke();
  }

  // --- 3. Sculpted MTB Riding Glove wrapping naturally around handlebar grip ---
  const gAng = Math.atan2(fa.uy, fa.ux);
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(gAng);
  ctx.fillStyle = isFar ? '#090d14' : '#182230';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-5.4, -3.9, 10.2, 7.8, 3.2) : ctx.rect(-5.4, -3.9, 10.2, 7.8);
  ctx.fill();
  if (!isFar) {
    // Knuckle accent strip & angled wrapped thumb contour
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2.4, -2.5);
    ctx.lineTo(2.4, -2.5);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(1.4, 2.8, 3.0, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawProDHHelmet(head, angle, accentColor) {
  // Chiseled pro-level carbon full-face DH helmet scaled to realistic 1:7.5 adult proportions
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.scale(1.14, 1.14);

  // Subtle realistic human jaw & cheek skin peeking below rear cheekpad opening
  ctx.fillStyle = '#c8926d';
  ctx.beginPath();
  ctx.ellipse(-1.5, 9.2, 6.2, 3.5, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted angular carbon full-face shell + swept-back rear aero ducktail spoiler
  const shellGrad = ctx.createRadialGradient(-2.5, -7.5, 1.8, 0, 0, 16.5);
  shellGrad.addColorStop(0, '#526072');
  shellGrad.addColorStop(0.32, '#1f2937');
  shellGrad.addColorStop(0.75, '#0b0f17');
  shellGrad.addColorStop(1, '#020617');

  ctx.beginPath();
  ctx.moveTo(-12.5, 2.5);
  ctx.lineTo(-14.6, -2.2); // swept-back aero ducktail spoiler tip
  ctx.quadraticCurveTo(-11.8, -11.5, -2.5, -13.6); // sculpted crown ridge
  ctx.quadraticCurveTo(6.2, -13.8, 10.6, -7.6); // angular brow
  ctx.lineTo(10.8, 1.4); // eyeport back rim
  ctx.lineTo(16.6, 4.4); // aggressive forward Moto/DH chinbar nose
  ctx.quadraticCurveTo(16.0, 9.6, 10.5, 10.4); // chiseled lower chin jawline
  ctx.lineTo(-3.2, 11.4);
  ctx.quadraticCurveTo(-10.5, 10.2, -11.8, 5.8);
  ctx.closePath();
  ctx.fillStyle = shellGrad;
  ctx.fill();

  // Crisp dynamic speed-swoosh livery graphic & white pinstripe clipped to helmet shell
  ctx.save();
  ctx.clip();
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(-15, -1);
  ctx.quadraticCurveTo(-4, -10.5, 8.5, -8.8);
  ctx.lineTo(9.5, -5.2);
  ctx.quadraticCurveTo(-3, -6.5, -14, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-14.5, -1.8);
  ctx.quadraticCurveTo(-3.5, -11.2, 9.0, -9.2);
  ctx.stroke();
  // Chinbar lower racing accent slash
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(2.0, 7.6);
  ctx.lineTo(15.2, 8.2);
  ctx.lineTo(13.8, 10.6);
  ctx.lineTo(0.8, 10.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Deep recessed brow & temple air intake vents
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.ellipse(-4.5, -8.8, 3.2, 1.35, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-9.2, -3.5, 2.6, 1.2, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2.5, 6.4, 2.2, 1.15, 0.15, 0, Math.PI * 2); // side cheek/chin vent port
  ctx.fill();

  // Recessed mouth intake grille with metallic mesh bars
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.moveTo(8.8, 3.2);
  ctx.lineTo(15.8, 4.7);
  ctx.lineTo(14.2, 8.5);
  ctx.lineTo(8.0, 7.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(9.2, 5.2); ctx.lineTo(15.2, 6.2);
  ctx.moveTo(8.8, 6.5); ctx.lineTo(14.8, 7.4);
  ctx.stroke();

  // Glossy clearcoat crown reflection arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8.5, -8.8);
  ctx.quadraticCurveTo(-1.0, -13.0, 7.2, -9.2);
  ctx.stroke();

  // Wide patterned goggle strap hugging helmet curve
  ctx.strokeStyle = '#0f141c';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(-13.2, -0.2);
  ctx.quadraticCurveTo(-4.0, -1.8, 5.6, -2.0);
  ctx.stroke();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12.8, -0.2);
  ctx.quadraticCurveTo(-4.0, -1.8, 4.2, -2.0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.lineWidth = 0.7;
  ctx.setLineDash([2.2, 2.6]);
  ctx.beginPath();
  ctx.moveTo(-11.5, -0.2);
  ctx.quadraticCurveTo(-4.0, -1.8, 3.0, -2.0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Oversized wrap-around mirrored DH goggles seated cleanly inside eye-port
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(4.2, -6.4, 10.6, 8.2, 2.4) : ctx.rect(4.2, -6.4, 10.6, 8.2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Rich iridescent mirrored goggle lens matched to rider accent palette
  const lensGrad = ctx.createLinearGradient(5.2, -5.6, 14.0, 1.2);
  if (accentColor === '#38bdf8') {
    lensGrad.addColorStop(0, '#e0f2fe');
    lensGrad.addColorStop(0.45, '#0ea5e9');
    lensGrad.addColorStop(1, '#1e3a8a');
  } else if (accentColor === '#a3e635') {
    lensGrad.addColorStop(0, '#fef9c3');
    lensGrad.addColorStop(0.45, '#84cc16');
    lensGrad.addColorStop(1, '#14532d');
  } else {
    lensGrad.addColorStop(0, '#fef08a');
    lensGrad.addColorStop(0.35, '#fb923c');
    lensGrad.addColorStop(0.75, '#ef4444');
    lensGrad.addColorStop(1, '#7f1d1d');
  }
  ctx.fillStyle = lensGrad;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(5.5, -5.3, 8.2, 6.0, 1.8) : ctx.rect(5.5, -5.3, 8.2, 6.0);
  ctx.fill();
  // Crisp diagonal horizon sky glare across mirrored lens
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.moveTo(6.4, -4.8);
  ctx.lineTo(10.0, -4.8);
  ctx.lineTo(7.8, 0.2);
  ctx.lineTo(5.9, 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(10.2, -4.2);
  ctx.lineTo(12.6, -1.6);
  ctx.stroke();

  // Sculpted 3D moto peak visor with dark underside shadow & machined screw
  ctx.fillStyle = '#090d14';
  ctx.beginPath();
  ctx.moveTo(2.0, -10.2);
  ctx.lineTo(22.2, -6.4);
  ctx.lineTo(19.5, -4.5);
  ctx.lineTo(5.2, -6.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#182230';
  ctx.beginPath();
  ctx.moveTo(0.8, -11.8);
  ctx.lineTo(22.6, -6.8);
  ctx.lineTo(21.4, -5.3);
  ctx.lineTo(3.4, -8.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(1.8, -11.6);
  ctx.lineTo(21.8, -7.0);
  ctx.lineTo(20.8, -6.1);
  ctx.lineTo(2.8, -9.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(2.0, -11.6);
  ctx.lineTo(21.8, -7.0);
  ctx.stroke();
  drawPivotBolt(2.6, -8.2, 1.55);

  ctx.restore();
}

function trickHoldEase(t, holdStart = 0.22, holdEnd = 0.78) {
  if (t <= 0) return 0;
  if (t >= 1) return 0;
  if (t < holdStart) {
    const u = t / holdStart;
    return u * u * (3 - 2 * u);
  }
  if (t > holdEnd) {
    const u = (1 - t) / (1 - holdEnd);
    return u * u * (3 - 2 * u);
  }
  return 1;
}

function getRiderPose(b) {
  const model = tuning.bikeModel;
  // Exact per-bike cockpit & saddle geometry (true 1:1 adult proportions at 100 px/m)
  let bbLX = -12, bbLY = 23, saddleY = -45.5, baseHipX = -34, baseHipY = -54;
  if (model === 'commencal' || model === 'commencal_legacy') {
    bbLX = -12; bbLY = 23; saddleY = -44; baseHipX = -34; baseHipY = -53;
  } else if (model === 'capra' || model === 'capra_legacy') {
    bbLX = -11; bbLY = 24; saddleY = -48; baseHipX = -36; baseHipY = -56.5;
  } else if (model === 'trickshot' || model === 'trickshot_legacy') {
    bbLX = -10; bbLY = 22; saddleY = -30; baseHipX = -28; baseHipY = -47;
  } else if (model === 'monster' || model === 'monster_legacy') {
    bbLX = -12; bbLY = 16; saddleY = -45.5; baseHipX = -35; baseHipY = -59;
  } else if (model === 'coop' || model === 'coop_legacy') {
    bbLX = -10; bbLY = 23; saddleY = -47; baseHipX = -32; baseHipY = -55;
  } else if (model === 'cityone' || model === 'cityone_legacy') {
    bbLX = -11; bbLY = 22; saddleY = -45; baseHipX = -32; baseHipY = -54;
  } else if (model === 'coop33' || model === 'coop33_legacy') {
    bbLX = -9; bbLY = 30; saddleY = -50; baseHipX = -34; baseHipY = -57;
  } else if (model === 'metasx' || model === 'metasx_legacy') {
    bbLX = -10; bbLY = 26; saddleY = -51; baseHipX = -34; baseHipY = -58;
  } else if (model === 'tyee' || model === 'tyee_legacy') {
    bbLX = -9; bbLY = 26; saddleY = -53; baseHipX = -33; baseHipY = -60;
  }

  const bb = localToWorld(b, bbLX, bbLY);
  const pedals = getCrankPedals(b, bb);
  const bar = localToWorld(b, b.front.mountX - 5, b.front.mountY - 10);

  // Dynamic standing attack posture + ZERO-LAG leg/arm absorption & rodeo bike-body separation
  const r = b.rider || { standBlend: 0, hipOffsetY: 0, armOffsetY: 0, hipOffsetX: 0, torsoSepAngle: 0 };
  const seatHipX = baseHipX;
  const seatHipY = saddleY - 8.5;
  const standHipX = baseHipX + 10;
  const standHipY = baseHipY - 14;

  // Compute upright weight early so rodeo pitch separation smoothly zeroes during flips
  const wrappedCa = ((b.ca + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
  const uprightWeight = Math.max(0, Math.cos(wrappedCa));

  let hipLX = seatHipX + (standHipX - seatHipX) * r.standBlend + (r.hipOffsetX || 0);
  let hipLY = Math.min(
    saddleY - 6.5,
    seatHipY + (standHipY - seatHipY) * r.standBlend + (r.hipOffsetY || 0)
  );

  // Clamp hip-to-BB reach <= 87px so legs never hyper-extend into straight-line lock
  const hDx = hipLX - bbLX;
  const hDy = hipLY - bbLY;
  const hDist = Math.hypot(hDx, hDy) || 1;
  if (hDist > 87) {
    hipLX = bbLX + (hDx / hDist) * 87;
    hipLY = bbLY + (hDy / hDist) * 87;
  }

  // Athletic torso hinge rotated by rodeo pitch separation + independent front-end arm shock absorption
  const torsoFwd = 22 + r.standBlend * 10 + Math.max(0, r.hipOffsetY || 0) * 0.18;
  const torsoUp = 44 - r.standBlend * 8 - Math.max(0, r.hipOffsetY || 0) * 0.22;
  const sepAng = (r.torsoSepAngle || 0) * uprightWeight;
  const cosSep = Math.cos(sepAng);
  const sinSep = Math.sin(sepAng);
  const dx0 = torsoFwd;
  const dy0 = -torsoUp;
  const rotX = dx0 * cosSep - dy0 * sinSep;
  const rotY = dx0 * sinSep + dy0 * cosSep;

  let shoulderLX = hipLX + rotX;
  let shoulderLY = hipLY + rotY + (r.armOffsetY || 0) * 0.85;

  // Clamp shoulder-to-bar reach <= 55px so elbows always bend naturally and never detach
  const barLX = b.front.mountX - 5;
  const barLY = b.front.mountY - 10;
  const sDx = shoulderLX - barLX;
  const sDy = shoulderLY - barLY;
  const sDist = Math.hypot(sDx, sDy) || 1;
  if (sDist > 55) {
    shoulderLX = barLX + (sDx / sDist) * 55;
    shoulderLY = barLY + (sDy / sDist) * 55;
  }

  let headLX = shoulderLX + 7 + r.standBlend * 2 - Math.sin(sepAng) * 10;
  let headLY = shoulderLY - 18.5 * Math.cos(sepAng);

  // Flip-safe head rotation — subtle forward stabilization when upright, follows body naturally upside-down!
  const neckOffset = Math.max(-0.32, Math.min(0.32, -wrappedCa * 0.44 * uprightWeight));
  let headAngle = b.ca + neckOffset + 0.06;

  // Anchor ankles 4.5px above each pedal spindle along bike-up so flat shoes sit squarely ON pedals
  const upX = Math.sin(b.ca) * 4.5;
  const upY = -Math.cos(b.ca) * 4.5;
  let nearAnkle = { x: pedals.near.x + upX, y: pedals.near.y + upY };
  let farAnkle = { x: pedals.far.x + upX, y: pedals.far.y + upY };
  let nearHand = bar;
  let farHand = bar;
  let nearFootAngle = b.ca;
  let farFootAngle = b.ca;

  // Air trick pose overrides (body tricks on all bikes; barspin/tailwhip on single-crown bikes)
  if (b.trick && b.trick.active) {
    const t = b.trick.t;
    const lerp = (a, c, k) => a + (c - a) * k;
    const lerpPt = (p0, p1, k) => ({ x: lerp(p0.x, p1.x, k), y: lerp(p0.y, p1.y, k) });

    if (b.trick.active === 'superman') {
      const e = trickHoldEase(t, 0.22, 0.78);
      hipLX = lerp(hipLX, -58, e);
      hipLY = lerp(hipLY, -75, e);
      shoulderLX = lerp(shoulderLX, -14, e);
      shoulderLY = lerp(shoulderLY, -69, e);
      headLX = lerp(headLX, 4, e);
      headLY = lerp(headLY, -79, e);
      nearAnkle = lerpPt(nearAnkle, localToWorld(b, -148, -74), e);
      farAnkle = lerpPt(farAnkle, localToWorld(b, -143, -68), e);
      nearFootAngle = b.ca + 1.42 * e;
      farFootAngle = b.ca + 1.42 * e;
      headAngle = lerp(headAngle, b.ca + 0.18, e);
    } else if (b.trick.active === 'seatgrab') {
      const e = trickHoldEase(t, 0.22, 0.78);
      hipLX = lerp(hipLX, -58, e);
      hipLY = lerp(hipLY, -74, e);
      shoulderLX = lerp(shoulderLX, -16, e);
      shoulderLY = lerp(shoulderLY, -69, e);
      headLX = lerp(headLX, 2, e);
      headLY = lerp(headLY, -79, e);
      nearAnkle = lerpPt(nearAnkle, localToWorld(b, -148, -74), e);
      farAnkle = lerpPt(farAnkle, localToWorld(b, -142, -68), e);
      nearFootAngle = b.ca + 1.42 * e;
      farFootAngle = b.ca + 1.42 * e;
      headAngle = lerp(headAngle, b.ca + 0.18, e);
      nearHand = lerpPt(bar, localToWorld(b, baseHipX, saddleY - 2), e);
    } else if (b.trick.active === 'cancan') {
      const e = trickHoldEase(t, 0.20, 0.80);
      hipLY -= 8 * e;
      shoulderLY -= 4 * e;
      headLY = shoulderLY - 18.5;
      nearAnkle = lerpPt(nearAnkle, localToWorld(b, hipLX + 72, hipLY - 4), e);
      nearFootAngle = b.ca - 0.85 * e;
    } else if (b.trick.active === 'nohander') {
      const e = trickHoldEase(t, 0.22, 0.78);
      hipLY += 6 * e;
      shoulderLX -= 12 * e;
      shoulderLY -= 6 * e;
      headLX = shoulderLX + 6;
      headLY = shoulderLY - 18.5;
      nearHand = lerpPt(bar, localToWorld(b, hipLX - 26, hipLY - 18), e);
      farHand = lerpPt(bar, localToWorld(b, hipLX - 18, hipLY - 28), e);
    } else if (b.trick.active === 'barspin') {
      const e = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
      hipLY -= 4 * e;
      shoulderLY -= 2 * e;
      headLY = shoulderLY - 18.5;
      const throwNear = localToWorld(b, b.front.mountX - 5 - 10 * e, b.front.mountY - 10 - 8 * e);
      const throwFar = localToWorld(b, b.front.mountX - 5 - 12 * e, b.front.mountY - 10 - 11 * e);
      nearHand = throwNear;
      farHand = throwFar;
    } else if (b.trick.active === 'tailwhip') {
      const e = trickHoldEase(t, 0.18, 0.82);
      hipLY -= 7 * e;
      shoulderLY -= 4 * e;
      headLY = shoulderLY - 18.5;
      nearAnkle = lerpPt(nearAnkle, localToWorld(b, hipLX + 2, hipLY + 44), e);
      farAnkle = lerpPt(farAnkle, localToWorld(b, hipLX - 6, hipLY + 42), e);
    } else if (b.trick.active === 'whip') {
      const e = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
      hipLX -= 6 * e;
      hipLY -= 5 * e;
      shoulderLX -= 4 * e;
      shoulderLY -= 3 * e;
      headLX = shoulderLX + 8;
      headLY = shoulderLY - 18.5;
      headAngle = lerp(headAngle, b.ca + 0.08, e);
    }
  }

  const hip = localToWorld(b, hipLX, hipLY);
  const shoulder = localToWorld(b, shoulderLX, shoulderLY);
  const head = localToWorld(b, headLX, headLY);

  const thighLen = 48;
  const shinLen = 47;
  const upperArmLen = 29;
  const foreArmLen = 28;

  // 2-bone IK: knees bend forward (-1 in screen coords for right-facing rider), elbows bend back (+1)
  const nearKnee = solveIK2(hip, nearAnkle, thighLen, shinLen, -1);
  const farKnee = solveIK2(hip, farAnkle, thighLen, shinLen, -1);
  const nearElbow = solveIK2(shoulder, nearHand, upperArmLen, foreArmLen, 1);
  const farElbow = solveIK2(shoulder, farHand, upperArmLen, foreArmLen, 1);

  return {
    bb, pedals, nearAnkle, farAnkle, bar, nearHand, farHand,
    nearFootAngle, farFootAngle, hip, shoulder, head, headAngle,
    nearKnee, farKnee, nearElbow, farElbow
  };
}

function drawRiderBackLimbs(b) {
  if (!tuning.showRider || ragdoll) return;
  const pose = getRiderPose(b);
  const accent = getRiderAccentColor();
  // Far leg & arm rendered behind the bike frame for true 3D depth
  drawHumanLeg(pose.hip, pose.farKnee, pose.farAnkle, pose.farFootAngle, accent, true);
  drawHumanArm(pose.shoulder, pose.farElbow, pose.farHand, accent, true);
}

function drawRider(b) {
  if (!tuning.showRider || ragdoll) return;
  const pose = getRiderPose(b);
  const accent = getRiderAccentColor();

  // Near continuous human leg (no floating armor discs)
  drawHumanLeg(pose.hip, pose.nearKnee, pose.nearAnkle, pose.nearFootAngle, accent, false);

  // Athletic human torso, neck & loose-fit MTB jersey
  drawHumanTorso(pose.hip, pose.shoulder, pose.head, accent);

  // Near human arm (3/4 jersey sleeve, shaded skin forearm & sculpted riding glove)
  drawHumanArm(pose.shoulder, pose.nearElbow, pose.nearHand, accent, false);

  // Pro carbon full-face DH helmet rotating cleanly with body during flips
  drawProDHHelmet(pose.head, pose.headAngle, accent);
}

function drawRagdoll() {
  if (!ragdoll || !tuning.showRider) return;
  const [head, shoulder, hip, elbow, hand, knee, foot] = ragdoll.nodes;
  const accent = getRiderAccentColor();

  const kneeAng = Math.atan2(foot.y - knee.y, foot.x - knee.x);
  drawHumanLeg(hip, knee, foot, kneeAng - Math.PI * 0.45, accent, false);
  drawHumanTorso(hip, shoulder, head, accent);
  drawHumanArm(shoulder, elbow, hand, accent, false);

  const headAng = Math.atan2(head.y - shoulder.y, head.x - shoulder.x) + Math.PI / 2;
  drawProDHHelmet(head, headAng, accent);
}

function drawHabit3Frame2D(b) {
  // 2025 CANNONDALE HABIT 3 (2D): Brushed Raw Silver Alloy, Black Horst-Link 4-Bar + Deluxe Air Shock!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -12, 24);
  const htTop = localToWorld(b, 32, -45);
  const htBot = localToWorld(b, 38.5, -31.5);
  const stTop = localToWorld(b, -23, -19);
  const mainP = localToWorld(b, -12, 14);
  const rockP = localToWorld(b, -15, -3);
  const shF = localToWorld(b, 14, -22);
  const rearL = worldToLocal(b, rx, ry);
  const rockRL = solveCircleIntersect({ x: -15, y: -3 }, 11, rearL, 54, -1);
  const rockR = localToWorld(b, rockRL.x, rockRL.y);
  const rAng = Math.atan2(rockRL.y + 3, rockRL.x + 15);
  const shRL = { x: -15 + Math.cos(rAng - 0.52) * 11.5, y: -3 + Math.sin(rAng - 0.52) * 11.5 };
  const shR = localToWorld(b, shRL.x, shRL.y);

  // Chainstay & Seatstay (Raw Silver)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(mainP.x, mainP.y); ctx.lineTo(rx, ry); ctx.stroke();
  ctx.lineWidth = 5.0;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rockR.x, rockR.y); ctx.stroke();
  // Black Rocker Link
  ctx.strokeStyle = '#141820'; ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.moveTo(rockP.x, rockP.y); ctx.lineTo(rockR.x, rockR.y); ctx.lineTo(shR.x, shR.y); ctx.closePath(); ctx.fillStyle = '#141820'; ctx.fill(); ctx.stroke();
  // RockShox Deluxe Select+ Air Shock
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('habit3') : SHOCK_CATALOG.rs_deluxe;
    drawCustomRearShock(shF, shR, shSpec, 28, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  // Brushed Raw Silver Front Triangle
  ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 8.5;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 6.8;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.2;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 9.2;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // Black lower downtube guard
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo((htBot.x + bb.x) * 0.5, (htBot.y + bb.y) * 0.5 + 4); ctx.lineTo(bb.x, bb.y + 4); ctx.stroke();
  // Black "cannondale" top-tube wordmark
  ctx.save();
  ctx.translate((htTop.x * 0.65 + stTop.x * 0.35), (htTop.y * 0.65 + stTop.y * 0.35));
  ctx.rotate(Math.atan2(htTop.y - stTop.y, htTop.x - stTop.x));
  ctx.fillStyle = '#0f172a'; ctx.font = '800 5.5px Inter, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('cannondale', 0, 1.8);
  ctx.restore();
  // Dropper Post & Saddle
  const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const postTop = localToWorld(b, -23 - (1 - drop * 0.72) * 7.5, -19 - (1 - drop * 0.72) * 24);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -23 - (1 - drop * 0.72) * 7.5 - 11, -19 - (1 - drop * 0.72) * 24 - 2);
  const sR = localToWorld(b, -23 - (1 - drop * 0.72) * 7.5 + 11, -19 - (1 - drop * 0.72) * 24 - 1);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 8.5, ringStroke: '#1e293b', pinColor: '#cbd5e1', boltR: 3.0, crankColor: '#111827' });
}

function drawNomadFrame2D(b) {
  // SANTA CRUZ NOMAD MX (2D): Gloss Sky-Blue Carbon, Hot-Pink SANTA CRUZ + TRUE Lower-Link VPP!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -12, 24);
  const htTop = localToWorld(b, 32, -48);
  const htBot = localToWorld(b, 39, -34);
  const stTop = localToWorld(b, -23, -20);
  const upFL = { x: -15, y: -4 }, loFL = { x: -15, y: 17 };
  const rearL = worldToLocal(b, rx, ry);
  const loSL = solveCircleIntersect(loFL, 9.0, rearL, 53.0, 1);
  const upSL = solveCircleIntersect(upFL, 10.5, loSL, 19.0, -1);
  const loAng = Math.atan2(loSL.y - loFL.y, loSL.x - loFL.x);
  const shBL = { x: loFL.x + Math.cos(loAng + 1.95) * 8.2, y: loFL.y + Math.sin(loAng + 1.95) * 8.2 };
  const shTL = { x: 8, y: 11 };

  const upF = localToWorld(b, upFL.x, upFL.y), loF = localToWorld(b, loFL.x, loFL.y);
  const upS = localToWorld(b, upSL.x, upSL.y), loS = localToWorld(b, loSL.x, loSL.y);
  const shT = localToWorld(b, shTL.x, shTL.y), shB = localToWorld(b, shBL.x, shBL.y);

  // Horizontal Low-Mounted RockShox Super Deluxe Air Shock
  b._wbShockA = { x: shT.x, y: shT.y }; b._wbShockB = { x: shB.x, y: shB.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('nomad') : SHOCK_CATALOG.rs_superdeluxe;
    drawCustomRearShock(shT, shB, shSpec, 24, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  // Upper & Lower VPP Links (Matte Black)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(upF.x, upF.y); ctx.lineTo(upS.x, upS.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(loF.x, loF.y); ctx.lineTo(loS.x, loS.y); ctx.lineTo(shB.x, shB.y); ctx.closePath(); ctx.fillStyle = '#111827'; ctx.fill(); ctx.stroke();
  // Rigid Sky-Blue Carbon Rear Triangle
  ctx.strokeStyle = '#38ccf0'; ctx.lineWidth = 6.8;
  ctx.beginPath(); ctx.moveTo(loS.x, loS.y); ctx.lineTo(rx, ry); ctx.lineTo(upS.x, upS.y); ctx.lineTo(loS.x, loS.y); ctx.stroke();
  // Gloss Sky-Blue Carbon Front Triangle
  ctx.strokeStyle = '#38ccf0'; ctx.lineWidth = 9.2;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 7.0;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.6;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 9.5;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // Hot-Pink "SANTA CRUZ" downtube logo!
  ctx.save();
  ctx.translate((htBot.x + bb.x) * 0.5, (htBot.y + bb.y) * 0.5);
  ctx.rotate(Math.atan2(htBot.y - bb.y, htBot.x - bb.x));
  ctx.fillStyle = '#e81a80'; ctx.font = 'italic 900 6.5px Inter, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SANTA CRUZ', 0, 2.2);
  ctx.restore();
  // Dropper Post & Saddle
  const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const postTop = localToWorld(b, -23 - (1 - drop * 0.72) * 8, -20 - (1 - drop * 0.72) * 26);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -23 - (1 - drop * 0.72) * 8 - 11, -20 - (1 - drop * 0.72) * 26 - 2);
  const sR = localToWorld(b, -23 - (1 - drop * 0.72) * 8 + 11, -20 - (1 - drop * 0.72) * 26 - 1);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 8.8, ringStroke: '#1e293b', pinColor: '#cbd5e1', boltR: 3.0, crankColor: '#111827' });
}

function drawGrimDonutFrame2D(b) {
  // PINKBIKE GRIM DONUT V2 (2D): Gloss Piano-Black 57° Super-Slack Frame, Hot-Pink Grim Donut Logo & Vertical Float X2!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -16, 25);
  const htTop = localToWorld(b, 28, -55);
  const htBot = localToWorld(b, 38, -39);
  const stTop = localToWorld(b, -23, -18);
  const mainPiv = localToWorld(b, -17, 17);
  const rockPiv = localToWorld(b, -19, 1);
  const rearL = worldToLocal(b, rx, ry);
  const rrL = solveCircleIntersect({ x: -19, y: 1 }, 6.8, rearL, 48.0, 1);
  const dRock = Math.atan2(rrL.y - 1, rrL.x + 19) - Math.atan2(-4 - 1, -24 + 19);
  const shTopL = {
    x: -19 + 8.5 * Math.cos(dRock) - (-2.0) * Math.sin(dRock),
    y: 1 + 8.5 * Math.sin(dRock) + (-2.0) * Math.cos(dRock)
  };
  const rr = localToWorld(b, rrL.x, rrL.y);
  const shTop = localToWorld(b, shTopL.x, shTopL.y);
  const shBot = localToWorld(b, -10, 21);

  // Vertical Kashima Fox Float X2 Air Shock
  b._wbShockA = { x: shTop.x, y: shTop.y }; b._wbShockB = { x: shBot.x, y: shBot.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('grimdonut') : SHOCK_CATALOG.fox_floatx2;
    drawCustomRearShock(shTop, shBot, shSpec, 23, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  // 4-Bar Black Rear Stays & Rocker
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0e1116'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(rx, ry); ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rr.x, rr.y); ctx.stroke();
  ctx.fillStyle = '#181c24'; ctx.strokeStyle = '#272e3a'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(rockPiv.x, rockPiv.y); ctx.lineTo(rr.x, rr.y); ctx.lineTo(shTop.x, shTop.y); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Gloss Piano-Black Slender Front Triangle (Dead-Straight Downtube + Straight Top Tube + Steep Seat Tube)
  const dtKnee = localToWorld(b, -8, 22);
  ctx.strokeStyle = '#0b0d12'; ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(dtKnee.x, dtKnee.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 5.6;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 8.4;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();

  // Gloss highlight + Hot-Pink "Grim Donut" script logo on top tube
  ctx.save();
  ctx.translate(stTop.x + (htTop.x - stTop.x) * 0.34, stTop.y + (htTop.y - stTop.y) * 0.34);
  ctx.rotate(Math.atan2(htTop.y - stTop.y, htTop.x - stTop.x));
  ctx.fillStyle = '#ec4899'; ctx.font = 'italic 800 5.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Grim Donut', 0, 1.8);
  ctx.restore();

  // Dropper Post & Saddle
  const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const postTop = localToWorld(b, -23 - (1 - drop * 0.72) * 4.5, -18 - (1 - drop * 0.72) * 28);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.0;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -23 - (1 - drop * 0.72) * 4.5 - 11, -18 - (1 - drop * 0.72) * 28 - 2);
  const sR = localToWorld(b, -23 - (1 - drop * 0.72) * 4.5 + 11, -18 - (1 - drop * 0.72) * 28 - 1);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 8.6, ringStroke: '#181c24', pinColor: '#ec4899', boltR: 3.0, crankColor: '#111827' });
}

function drawSenderFrame2D(b) {
  // CANYON SENDER CFR (2D): Pearl-White Front Triangle + Split Seat-Tube Window + Authentic 6-Bar MX-Link + Diagonal Black Coil DHX2!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -16, 24);
  const htTop = localToWorld(b, 28, -56), htBot = localToWorld(b, 35, -42);
  const stTop = localToWorld(b, -22, -24), mainPiv = localToWorld(b, -17, 19);
  const rComp = Math.max(0, Math.min(1, b.rear.compressionPct || 0));
  const rkPiv = localToWorld(b, -16, -2);
  const rkRear = localToWorld(b, -26 + rComp * 3.2, -3 - rComp * 6.5);
  const lowPiv = localToWorld(b, -19, 11);
  const mxBot = localToWorld(b, -24 + rComp * 1.0, 15 - rComp * 7.2);
  const shF = localToWorld(b, 6, -8), shR = localToWorld(b, -21 + rComp * 6.0, 5 - rComp * 1.2);
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  b._sender2D = { mainPiv, rkPiv, rkRear, lowPiv, mxBot, shF, shR };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('sender') : SHOCK_CATALOG.fox_dhx2;
    drawCustomRearShock(shF, shR, shSpec, 26, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Black rear chainstay & seatstay
  ctx.strokeStyle = '#141820'; ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(rx, ry); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  // Pearl-white front triangle
  ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 9.0;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 7.2;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.0;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 9.5;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // 6-Bar MX-Link: Upper Horizontal Rocker + Vertical MX-Link Strut + Lower CNC Bellcrank!
  ctx.strokeStyle = '#1e2430'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(rkPiv.x, rkPiv.y); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(rkRear.x, rkRear.y); ctx.lineTo(mxBot.x, mxBot.y); ctx.stroke();
  ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(lowPiv.x, lowPiv.y); ctx.lineTo(mxBot.x, mxBot.y); ctx.lineTo(shR.x, shR.y); ctx.closePath(); ctx.stroke();
  // Crisp CNC linkage pivot bolts
  for (const pt of [mainPiv, rkPiv, rkRear, lowPiv, mxBot, shF, shR]) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate((htBot.x + bb.x) * 0.5, (htBot.y + bb.y) * 0.5);
  ctx.rotate(Math.atan2(htBot.y - bb.y, htBot.x - bb.x));
  ctx.fillStyle = '#0f172a'; ctx.font = '900 6.2px Inter, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('C A N Y O N', 0, 2.2);
  ctx.restore();
  const postTop = localToWorld(b, -26, -34);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -37, -36), sR = localToWorld(b, -15, -35);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 9.2, ringStroke: '#111827', pinColor: '#94a3b8', boltR: 3.2, crankColor: '#111827' });
}

function drawTorqueFrame2D(b) {
  // CANYON TORQUE CF 7 (2D): Metallic Ocean-Blue/Teal Carbon + Authentic 4-Bar Horst-Link & Seatstay Shock-Extension!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -14, 24);
  const htTop = localToWorld(b, 32, -48), htBot = localToWorld(b, 38, -35);
  const stTop = localToWorld(b, -23, -20), mainPiv = localToWorld(b, -15, 18);
  const rkPiv = localToWorld(b, -18, 2), rkRear = localToWorld(b, -26, -1);
  const shF = localToWorld(b, 8, -14), shR = localToWorld(b, -17, -6);
  const horst = { x: rx + (mainPiv.x - rx) * 0.09, y: ry + 2.2 };
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('torque') : SHOCK_CATALOG.rs_superdeluxe;
    drawCustomRearShock(shF, shR, shSpec, 25, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Chainstay (main pivot -> Horst-link pivot)
  ctx.strokeStyle = '#0d5668'; ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(horst.x, horst.y); ctx.stroke();
  // Seatstay (Horst-link -> rear axle dropout -> rockerRear -> forward LO/HI shock extension yoke!)
  ctx.strokeStyle = '#0c5b82'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(horst.x, horst.y); ctx.lineTo(rx, ry); ctx.lineTo(rkRear.x, rkRear.y); ctx.lineTo(shR.x, shR.y); ctx.stroke();
  // Sculpted forward-wrapping rocker link (seat-tube 20 Nm pivot -> matte black cap at rockerRear)
  ctx.strokeStyle = '#0d5668'; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(rkPiv.x, rkPiv.y); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  // Front triangle
  ctx.strokeStyle = '#0c5b82'; ctx.lineWidth = 9.0;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 7.0;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 9.2;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // Linkage pivot bolts (20 Nm rocker, matte black cap, LO/HI flip-chip, Horst-link, main pivot)
  for (const [pt, rad] of [[rkPiv, 3.0], [rkRear, 2.5], [shR, 2.2], [horst, 2.2], [mainPiv, 2.6]]) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate((htBot.x + bb.x) * 0.5, (htBot.y + bb.y) * 0.5);
  ctx.rotate(Math.atan2(htBot.y - bb.y, htBot.x - bb.x));
  ctx.fillStyle = '#e2e8f0'; ctx.font = '900 6.0px Inter, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('C A N Y O N', 0, 2.2);
  ctx.restore();
  const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const postTop = localToWorld(b, -23 - (1 - drop * 0.72) * 7, -20 - (1 - drop * 0.72) * 26);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -23 - (1 - drop * 0.72) * 7 - 11, -20 - (1 - drop * 0.72) * 26 - 2);
  const sR = localToWorld(b, -23 - (1 - drop * 0.72) * 7 + 11, -20 - (1 - drop * 0.72) * 26 - 1);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 8.8, ringStroke: '#1e293b', pinColor: '#cbd5e1', boltR: 3.0, crankColor: '#111827' });
}

function drawTuesFrame2D(b) {
  // YT TUES CORE 4 (2D): Gloss Turquoise Carbon CAD Silhouette + Forward-Wrapping V4L Boom + Downtube Float X2!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -16, 24);
  const htTop = localToWorld(b, 28, -56), htBot = localToWorld(b, 35, -42);
  const ttCurve = localToWorld(b, -13, -15), stTop = localToWorld(b, -22, -26);
  const dtKnee = localToWorld(b, -2, 12), mainPiv = localToWorld(b, -17, 20);
  const rkPiv = localToWorld(b, -3, 7), rkRear = localToWorld(b, -17, 6);
  const shF = localToWorld(b, 6, -10), shR = localToWorld(b, -12, 14);
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('tues') : SHOCK_CATALOG.fox_floatx2;
    drawCustomRearShock(shF, shR, shSpec, 25, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Horizontal low chainstay + sweeping seatstay into V4L boom
  ctx.strokeStyle = '#16b4c8'; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(rx, ry); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  // Downtube + curved BB cradle
  ctx.lineWidth = 9.0;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(dtKnee.x, dtKnee.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  // Sloping top tube curving smoothly into low seat mast Y-junction + vertical lower seat tube
  ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(ttCurve.x, ttCurve.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 6.6;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(ttCurve.x, ttCurve.y); ctx.stroke();
  ctx.lineWidth = 9.6;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // Iconic horizontal V4L rocker boom wrapping forward to downtube pivot + lower V-tab!
  ctx.strokeStyle = '#16b4c8'; ctx.lineWidth = 7.2;
  ctx.beginPath(); ctx.moveTo(rkRear.x, rkRear.y); ctx.lineTo(rkPiv.x, rkPiv.y); ctx.stroke();
  ctx.lineWidth = 5.0;
  ctx.beginPath(); ctx.moveTo(rkRear.x, rkRear.y); ctx.lineTo(shR.x, shR.y); ctx.lineTo(rkPiv.x, rkPiv.y); ctx.stroke();
  // Iconic black recessed V4L bearing bolt at seatstay junction
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(rkRear.x, rkRear.y, 3.0, 0, Math.PI * 2); ctx.fill();
  const postTop = localToWorld(b, -26, -38);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -37, -40), sR = localToWorld(b, -15, -39);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 9.2, ringStroke: '#111827', pinColor: '#94a3b8', boltR: 3.2, crankColor: '#111827' });
}

function drawDemo11Frame2D(b) {
  // SPECIALIZED S-WORKS DEMO 11 (2D): Marbled Crimson Carbon + 6-Bar High-Pivot Bellcrank + Öhlins TTX22M Yellow Coil!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -16, 24);
  const htTop = localToWorld(b, 31, -48), htBot = localToWorld(b, 37, -36);
  const stTop = localToWorld(b, -26, -24), mainPiv = localToWorld(b, -16, 16);
  const rkPiv = localToWorld(b, -19, -2), rkRear = localToWorld(b, -30, -1);
  const horst = { x: rx + 5, y: ry + 2 };
  const shF = localToWorld(b, 11, -10), shR = localToWorld(b, -11, 5);
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('demo11') : SHOCK_CATALOG.ohlins_ttx;
    drawCustomRearShock(shF, shR, shSpec, 25, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#991b22'; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(horst.x, horst.y); ctx.lineTo(rx, ry); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  ctx.strokeStyle = '#b91c2a'; ctx.lineWidth = 9.0;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 7.0;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 9.2;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  ctx.strokeStyle = '#181c22'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(rkPiv.x, rkPiv.y); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  for (const pt of [mainPiv, horst, rkPiv, rkRear, shF, shR]) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.1, 0, Math.PI * 2); ctx.fill();
  }
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 9.0, ringStroke: '#111827', pinColor: '#94a3b8', boltR: 3.0, crankColor: '#111827' });
}

function drawStatus2Frame2D(b) {
  // SPECIALIZED STATUS 2 170 (2D): Satin Harvest Gold / Obsidian Fade + Articulated 4-Bar FSR Horst-Link + Fox DHX Coil!
  const rx = b.rear.x, ry = b.rear.y;
  const bb = localToWorld(b, -16, 24);
  const htTop = localToWorld(b, 31, -48), htBot = localToWorld(b, 37, -36);
  const stTop = localToWorld(b, -23, -22), mainPiv = localToWorld(b, -17, 18);
  const rComp = Math.max(0, Math.min(1, b.rear.compressionPct || 0));
  const rkPiv = localToWorld(b, -19, 2);
  const rkRear = localToWorld(b, -26 + rComp * 3.0, 1 - rComp * 5.2);
  const horst = { x: rx + 6, y: ry + 2 };
  const shF = localToWorld(b, 7, -11), shR = localToWorld(b, -20 + rComp * 4.8, -3);
  b._wbShockA = { x: shF.x, y: shF.y }; b._wbShockB = { x: shR.x, y: shR.y };
  if (!b._wbHideShock) {
    const shSpec = (typeof getBikeShockSpec === 'function') ? getBikeShockSpec('status2') : SHOCK_CATALOG.fox_dhx2_170;
    drawCustomRearShock(shF, shR, shSpec, 25, b.rear.maxCompPct || b.rear.compressionPct, false);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Harvest Gold stays fading into obsidian rear dropout
  ctx.strokeStyle = '#9a801e'; ctx.lineWidth = 6.2;
  ctx.beginPath(); ctx.moveTo(mainPiv.x, mainPiv.y); ctx.lineTo(horst.x, horst.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rkRear.x, rkRear.y); ctx.stroke();
  ctx.strokeStyle = '#1f2329'; ctx.lineWidth = 6.0;
  ctx.beginPath(); ctx.moveTo(horst.x, horst.y); ctx.lineTo(rx, ry); ctx.stroke();
  // Front triangle (Harvest Gold main tubes + obsidian junction fades!)
  ctx.strokeStyle = '#a48822'; ctx.lineWidth = 9.0;
  ctx.beginPath(); ctx.moveTo(htBot.x, htBot.y); ctx.lineTo(bb.x, bb.y); ctx.stroke();
  ctx.lineWidth = 7.0;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(bb.x, bb.y); ctx.lineTo(stTop.x, stTop.y); ctx.stroke();
  ctx.strokeStyle = '#22262c'; ctx.lineWidth = 9.2;
  ctx.beginPath(); ctx.moveTo(htTop.x, htTop.y); ctx.lineTo(htBot.x, htBot.y); ctx.stroke();
  // Matte-black FSR rocker link + CNC pivot bolts
  ctx.strokeStyle = '#181c22'; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(rkPiv.x, rkPiv.y); ctx.lineTo(rkRear.x, rkRear.y); ctx.lineTo(shR.x, shR.y); ctx.closePath(); ctx.stroke();
  for (const pt of [mainPiv, horst, rkPiv, rkRear, shF, shR]) {
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 1.1, 0, Math.PI * 2); ctx.fill();
  }
  const drop = (b.rider && b.rider.dropperDrop) ? b.rider.dropperDrop : 0;
  const postTop = localToWorld(b, -23 - (1 - drop * 0.72) * 7, -22 - (1 - drop * 0.72) * 26);
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(stTop.x, stTop.y); ctx.lineTo(postTop.x, postTop.y); ctx.stroke();
  const sL = localToWorld(b, -23 - (1 - drop * 0.72) * 7 - 11, -22 - (1 - drop * 0.72) * 26 - 2);
  const sR = localToWorld(b, -23 - (1 - drop * 0.72) * 7 + 11, -22 - (1 - drop * 0.72) * 26 - 1);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(sL.x, sL.y); ctx.lineTo(sR.x, sR.y); ctx.stroke();
  if (!b._srHideCranks) drawCrankSet(b, bb, { ringR: 8.8, ringStroke: '#1e293b', pinColor: '#cbd5e1', boltR: 3.0, crankColor: '#111827' });
}

function drawBike(b) {
  const model = tuning.bikeModel;

  // Ground-projected ambient contact shadow under tires
  drawBikeShadow(b);

  // Volumetric trail headlight beam & lens glow during Night mode
  // (When WebGL is active, the GPU shader casts the real dynamic headlight beam across terrain!)
  if (tuning.timeOfDay === 'night') {
    const barPos = localToWorld(b, b.front.mountX, b.front.mountY - 6);
    const beamAngle = b.ca + 0.14;
    ctx.save();
    ctx.translate(barPos.x, barPos.y);
    ctx.rotate(beamAngle);
    if (!(typeof WebGLRenderer !== 'undefined' && WebGLRenderer.active)) {
      const beamGrad = ctx.createLinearGradient(0, 0, 420, 0);
      beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.52)');
      beamGrad.addColorStop(0.45, 'rgba(254, 249, 195, 0.18)');
      beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(420, -105);
      ctx.lineTo(420, 125);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
    }
    // Bright LED emitter halo (also blooms in WebGL!)
    const led = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
    led.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    led.addColorStop(0.5, 'rgba(254, 240, 138, 0.52)');
    led.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = led;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Far-side rider leg & arm rendered behind the bike frame for true 3D depth
  drawRiderBackLimbs(b);

  const isSingleCrown = (typeof isSingleCrownBike === 'function') ? isSingleCrownBike(model) : (model === 'trickshot' || model === 'trickshot_legacy' || model === 'capra' || model === 'capra_legacy' || model === 'coop' || model === 'coop_legacy' || model === 'coop33' || model === 'coop33_legacy' || model === 'metasx' || model === 'metasx_legacy' || model === 'tyee' || model === 'tyee_legacy');
  const isTailwhip = isSingleCrown && b.trick && b.trick.active === 'tailwhip';
  const isBarspin = isSingleCrown && b.trick && b.trick.active === 'barspin';
  const trickWhip2D = (b.trick && b.trick.active === 'whip')
    ? (b.trick.whipDir || 1) * Math.sin(Math.max(0, Math.min(1, b.trick.t)) * Math.PI) * 1.18
    : 0;
  const effWhip2D = Math.max(-1.34, Math.min(1.34, (b.whipAngle || 0) + trickWhip2D));
  const isWhip2D = !isTailwhip && !isBarspin && Math.abs(effWhip2D) > 0.08;

  if (isWhip2D) {
    // 2D foreshortened Moto Whip silhouette pivoting around the headtube/cockpit
    const whipScaleX = Math.max(0.56, Math.cos(effWhip2D * 0.78));
    const whipSkewY = effWhip2D * 0.12;
    const pivot2D = localToWorld(b, b.front.mountX, b.front.mountY);
    ctx.save();
    ctx.translate(pivot2D.x, pivot2D.y);
    ctx.rotate(b.ca);
    ctx.transform(whipScaleX, whipSkewY, 0, 1, 0, 0);
    ctx.rotate(-b.ca);
    ctx.translate(-pivot2D.x, -pivot2D.y);
    drawDHWheel(b.rear, false, model);
    if (model === 'commencal' || model === 'commencal_legacy') drawCommencalFrame(b);
    else if (model === 'metasx' || model === 'metasx_legacy') drawMetaSxFrame(b);
    else if (model === 'tyee' || model === 'tyee_legacy') drawTyeeFrame(b);
    else if (model === 'capra' || model === 'capra_legacy') drawCapraFrame(b);
    else if (model === 'trickshot' || model === 'trickshot_legacy') drawTrickshotFrame(b);
    else if (model === 'monster' || model === 'monster_legacy') drawMonsterFrame(b);
    else if (model === 'habit3') drawHabit3Frame2D(b);
    else if (model === 'nomad') drawNomadFrame2D(b);
    else if (model === 'grimdonut') drawGrimDonutFrame2D(b);
    else if (model === 'sender') drawSenderFrame2D(b);
    else if (model === 'torque') drawTorqueFrame2D(b);
    else if (model === 'status2') drawStatus2Frame2D(b);
    else if (model === 'demo11') drawDemo11Frame2D(b);
    else if (model === 'tues') drawTuesFrame2D(b);
    else if (model === 'coop33' || model === 'coop33_legacy') drawCoop33Frame(b);
    else if (model === 'coop' || model === 'coop_legacy') drawCoopFrame(b);
    else if (model === 'cityone' || model === 'cityone_legacy') drawCityOneFrame(b);
    else drawV10Frame(b);
    ctx.restore();

    if (b.forkSnapped && b.detachedFront) {
      drawDHWheel(b.detachedFront, true, model);
    } else {
      const steerCos = Math.max(0.76, Math.cos(effWhip2D * 0.36));
      ctx.save();
      ctx.translate(b.front.x, b.front.y);
      ctx.rotate(b.ca);
      ctx.scale(steerCos, 1);
      ctx.rotate(-b.ca);
      ctx.translate(-b.front.x, -b.front.y);
      drawDHWheel(b.front, true, model);
      ctx.restore();
    }
  } else if (isTailwhip) {
    // 360° frame + rear-wheel whip pivoting around the headtube center (single-crown forks)!
    const whipAng = (0.5 - 0.5 * Math.cos(b.trick.t * Math.PI)) * Math.PI * 2;
    const whipCos = Math.cos(whipAng);
    const scaleX = (whipCos >= 0 ? 1 : -1) * Math.max(0.10, Math.abs(whipCos));
    const htPivot = (model === 'capra' || model === 'capra_legacy' || model === 'coop33' || model === 'coop33_legacy' || model === 'habit3' || model === 'nomad' || model === 'metasx' || model === 'metasx_legacy' || model === 'tyee' || model === 'tyee_legacy') ? localToWorld(b, 35, -39)
      : (model === 'coop' || model === 'coop_legacy') ? localToWorld(b, 32, -38)
      : localToWorld(b, 33, -34);
    ctx.save();
    ctx.translate(htPivot.x, htPivot.y);
    ctx.rotate(b.ca);
    ctx.scale(scaleX, 1);
    ctx.rotate(-b.ca);
    ctx.translate(-htPivot.x, -htPivot.y);
    drawDHWheel(b.rear, false, model);
    if (model === 'capra' || model === 'capra_legacy') drawCapraFrame(b);
    else if (model === 'metasx' || model === 'metasx_legacy') drawMetaSxFrame(b);
    else if (model === 'tyee' || model === 'tyee_legacy') drawTyeeFrame(b);
    else if (model === 'coop33' || model === 'coop33_legacy') drawCoop33Frame(b);
    else if (model === 'coop' || model === 'coop_legacy') drawCoopFrame(b);
    else if (model === 'cityone' || model === 'cityone_legacy') drawCityOneFrame(b);
    else if (model === 'commencal' || model === 'commencal_legacy') drawCommencalFrame(b);
    else if (model === 'monster' || model === 'monster_legacy') drawMonsterFrame(b);
    else if (model === 'habit3') drawHabit3Frame2D(b);
    else if (model === 'nomad') drawNomadFrame2D(b);
    else if (model === 'grimdonut') drawGrimDonutFrame2D(b);
    else if (model === 'sender') drawSenderFrame2D(b);
    else if (model === 'torque') drawTorqueFrame2D(b);
    else if (model === 'status2') drawStatus2Frame2D(b);
    else if (model === 'demo11') drawDemo11Frame2D(b);
    else if (model === 'tues') drawTuesFrame2D(b);
    else if (model === 'v10' || model === 'v10_legacy') drawV10Frame(b);
    else drawTrickshotFrame(b);
    ctx.restore();

    drawDHWheel(b.front, true, model);
  } else {
    drawDHWheel(b.rear, false, model);
    if (b.forkSnapped && b.detachedFront) {
      drawDHWheel(b.detachedFront, true, model);
    } else if (isBarspin) {
      const spinAng = (0.5 - 0.5 * Math.cos(b.trick.t * Math.PI)) * Math.PI * 2;
      const spinCos = Math.cos(spinAng);
      const scaleX = (spinCos >= 0 ? 1 : -1) * Math.max(0.18, Math.abs(spinCos));
      ctx.save();
      ctx.translate(b.front.x, b.front.y);
      ctx.rotate(b.ca);
      ctx.scale(scaleX, 1);
      ctx.rotate(-b.ca);
      ctx.translate(-b.front.x, -b.front.y);
      drawDHWheel(b.front, true, model);
      ctx.restore();
    } else {
      drawDHWheel(b.front, true, model);
    }

    if (model === 'commencal' || model === 'commencal_legacy') drawCommencalFrame(b);
    else if (model === 'metasx' || model === 'metasx_legacy') drawMetaSxFrame(b);
    else if (model === 'tyee' || model === 'tyee_legacy') drawTyeeFrame(b);
    else if (model === 'capra' || model === 'capra_legacy') drawCapraFrame(b);
    else if (model === 'trickshot' || model === 'trickshot_legacy') drawTrickshotFrame(b);
    else if (model === 'monster' || model === 'monster_legacy') drawMonsterFrame(b);
    else if (model === 'habit3') drawHabit3Frame2D(b);
    else if (model === 'nomad') drawNomadFrame2D(b);
    else if (model === 'grimdonut') drawGrimDonutFrame2D(b);
    else if (model === 'sender') drawSenderFrame2D(b);
    else if (model === 'torque') drawTorqueFrame2D(b);
    else if (model === 'status2') drawStatus2Frame2D(b);
    else if (model === 'demo11') drawDemo11Frame2D(b);
    else if (model === 'tues') drawTuesFrame2D(b);
    else if (model === 'coop33' || model === 'coop33_legacy') drawCoop33Frame(b);
    else if (model === 'coop' || model === 'coop_legacy') drawCoopFrame(b);
    else if (model === 'cityone' || model === 'cityone_legacy') drawCityOneFrame(b);
    else drawV10Frame(b);
  }

  drawForkAndBars(b);
  if (typeof tuning !== 'undefined' && tuning.showLinkageOverlay) {
    drawLinkageXray2D(b, model);
  }
  drawRider(b);
}

function drawLinkageXray2D(b, model) {
  const rx = b.rear.x, ry = b.rear.y;
  const crown = localToWorld(b, b.front.mountX, b.front.mountY);
  const seg = (a, c, color, w = 3.2) => {
    if (!a || !c) return;
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  };
  const dot = (p, color = '#ffffff') => {
    if (!p) return;
    ctx.fillStyle = '#090d16'; ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fill();
  };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (model === 'sender' && b._sender2D) {
    const s = b._sender2D;
    seg(s.mainPiv, { x: rx, y: ry }, '#38bdf8');
    seg({ x: rx, y: ry }, s.rkRear, '#22c55e');
    seg(s.rkPiv, s.rkRear, '#facc15');
    seg(s.rkRear, s.mxBot, '#a855f7');
    seg(s.lowPiv, s.mxBot, '#e879f9');
    seg(s.lowPiv, s.shR, '#e879f9');
    seg(s.mxBot, s.shR, '#e879f9');
    seg(s.shF, s.shR, '#ff5722', 3.8);
    if (!b.forkSnapped) seg(crown, { x: b.front.x, y: b.front.y }, '#f8fafc', 2.8);
    [s.mainPiv, s.rkPiv, s.rkRear, s.lowPiv, s.mxBot, s.shF, s.shR, { x: rx, y: ry }].forEach((p) => dot(p));
  } else {
    const bb = localToWorld(b, -15, 22);
    const shA = b._wbShockA, shB = b._wbShockB;
    const isHt = (model === 'coop' || model === 'coop_legacy' || model === 'trickshot' || model === 'trickshot_legacy' || model === 'cityone' || model === 'cityone_legacy');
    if (isHt) {
      const st = localToWorld(b, -20, -24);
      seg(bb, { x: rx, y: ry }, '#38bdf8');
      seg(st, { x: rx, y: ry }, '#22c55e');
      if (!b.forkSnapped) seg(crown, { x: b.front.x, y: b.front.y }, '#f8fafc', 2.8);
      dot({ x: rx, y: ry }, '#38bdf8');
    } else {
      const mp = localToWorld(b, -16, 17);
      const rp = localToWorld(b, -17, -4);
      seg(mp, { x: rx, y: ry }, '#38bdf8');
      seg({ x: rx, y: ry }, shB || rp, '#22c55e');
      if (shB) seg(rp, shB, '#facc15');
      if (shA && shB) seg(shA, shB, '#ff5722', 3.8);
      if (!b.forkSnapped) seg(crown, { x: b.front.x, y: b.front.y }, '#f8fafc', 2.8);
      [mp, rp, shA, shB, { x: rx, y: ry }].forEach((p) => dot(p));
    }
  }
  ctx.restore();
}

function renderBikePreview(previewCanvas, modelKey, previewOpts = null) {
  if (!previewCanvas || !BIKE_SPECS[modelKey]) return;
  const pCtx = previewCanvas.getContext('2d');
  if (!pCtx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const logW = Number(previewCanvas.dataset.w) || Number(previewCanvas.getAttribute('width')) || 340;
  const logH = Number(previewCanvas.dataset.h) || Number(previewCanvas.getAttribute('height')) || 185;
  const needW = Math.floor(logW * dpr);
  const needH = Math.floor(logH * dpr);
  if (previewCanvas.width !== needW || previewCanvas.height !== needH) {
    previewCanvas.width = needW;
    previewCanvas.height = needH;
  }

  // When in 2.5D mode, show the live 3D Three.js / GLB model preview in Garage & Bike Selectors!
  if (tuning.rendererMode === '2.5d' && typeof Bike3DPreview !== 'undefined' && Bike3DPreview.renderToCanvas(previewCanvas, modelKey)) {
    return;
  }

  const prevCtx = ctx;
  const prevModel = tuning.bikeModel;
  const prevShowRider = tuning.showRider;
  const prevTod = tuning.timeOfDay;

  try {
    ctx = pCtx;
    tuning.bikeModel = modelKey;
    tuning.showRider = false;
    tuning.timeOfDay = 'afternoon';

    // Build clean static-sag bike snapshot centered at (0, 0)
    const pb = createBike(0);
    const hasCustomComp = previewOpts && typeof previewOpts.comp === 'number';
    const initSagF = hasCustomComp ? previewOpts.comp : ((modelKey === 'coop' || modelKey === 'coop_legacy') ? 0.11 : (modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.12 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 0.14 : 0.22);
    const isHardtailPrev = (modelKey === 'trickshot' || modelKey === 'trickshot_legacy' || modelKey === 'coop' || modelKey === 'coop_legacy' || modelKey === 'cityone' || modelKey === 'cityone_legacy');
    const initSagR = hasCustomComp ? (isHardtailPrev ? 0.0 : previewOpts.comp) : (isHardtailPrev ? 0.10 : 0.22);
    pb._srHideCranks = !!(previewOpts && previewOpts.hideCranks);
    pb.cx = 0;
    pb.cy = 0;
    pb.ca = 0;
    pb.crankAngle = 0.08;
    pb.front.x = pb.front.mountX + pb.front.dirX * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
    pb.front.y = pb.front.mountY + pb.front.dirY * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
    pb.front.compressionPct = initSagF;
    pb.front.maxCompPct = initSagF;
    pb.front.spin = 0;
    pb.front.angularVel = 0;

    pb.rear.x = pb.rear.mountX + pb.rear.dirX * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
    pb.rear.y = pb.rear.mountY + pb.rear.dirY * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
    pb.rear.compressionPct = initSagR;
    pb.rear.maxCompPct = initSagR;
    pb.rear.spin = 0;
    pb.rear.angularVel = 0;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logW, logH);

    // Subtle dark studio backdrop + overhead spotlight glow
    const bg = ctx.createRadialGradient(logW * 0.5, logH * 0.44, 14, logW * 0.5, logH * 0.5, logW * 0.65);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(0.6, '#0f172a');
    bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, logW, logH);

    // Studio floor horizon line
    const floorY = logH * 0.84;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, floorY);
    ctx.lineTo(logW - 16, floorY);
    ctx.stroke();

    // Compute exact framing (horizontal + vertical headroom!) so bars, saddle & tires never clip
    const maxTireBot = Math.max(pb.front.y + pb.front.radius, pb.rear.y + pb.rear.radius);
    const minBikeY = Math.min(pb.front.mountY - 18, pb.rear.mountY - 46, -64);
    const minBikeX = pb.rear.x - pb.rear.radius - 4;
    const maxBikeX = pb.front.x + pb.front.radius + 4;
    const bikeSpanX = Math.max(1, maxBikeX - minBikeX);
    const bikeSpanY = Math.max(1, maxTireBot - minBikeY);
    const baseScale = (modelKey === 'monster' || modelKey === 'monster_legacy') ? 0.96 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 1.18 : 1.05;
    const fitScaleX = (logW * 0.84) / bikeSpanX;
    const fitScaleY = (floorY - 14) / bikeSpanY;
    const scale = Math.min(baseScale, fitScaleX, fitScaleY);
    const centerBikeX = (minBikeX + maxBikeX) * 0.5;

    // Soft studio contact shadows beneath tires
    ctx.save();
    ctx.translate(logW * 0.5 - centerBikeX * scale, floorY - maxTireBot * scale);
    ctx.scale(scale, scale);

    [pb.rear, pb.front].forEach((w) => {
      const sg = ctx.createRadialGradient(w.x, maxTireBot + 1, 2, w.x, maxTireBot + 1, w.radius * 0.95);
      sg.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(w.x, maxTireBot + 1, w.radius * 0.95, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    drawDHWheel(pb.rear, false, modelKey);
    drawDHWheel(pb.front, true, modelKey);

    if (modelKey === 'commencal' || modelKey === 'commencal_legacy') drawCommencalFrame(pb);
    else if (modelKey === 'metasx' || modelKey === 'metasx_legacy') drawMetaSxFrame(pb);
    else if (modelKey === 'tyee' || modelKey === 'tyee_legacy') drawTyeeFrame(pb);
    else if (modelKey === 'capra' || modelKey === 'capra_legacy') drawCapraFrame(pb);
    else if (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') drawTrickshotFrame(pb);
    else if (modelKey === 'monster' || modelKey === 'monster_legacy') drawMonsterFrame(pb);
    else if (modelKey === 'habit3') drawHabit3Frame2D(pb);
    else if (modelKey === 'nomad') drawNomadFrame2D(pb);
    else if (modelKey === 'grimdonut') drawGrimDonutFrame2D(pb);
    else if (modelKey === 'sender') drawSenderFrame2D(pb);
    else if (modelKey === 'torque') drawTorqueFrame2D(pb);
    else if (modelKey === 'status2') drawStatus2Frame2D(pb);
    else if (modelKey === 'demo11') drawDemo11Frame2D(pb);
    else if (modelKey === 'tues') drawTuesFrame2D(pb);
    else if (modelKey === 'coop33' || modelKey === 'coop33_legacy') drawCoop33Frame(pb);
    else if (modelKey === 'coop' || modelKey === 'coop_legacy') drawCoopFrame(pb);
    else if (modelKey === 'cityone' || modelKey === 'cityone_legacy') drawCityOneFrame(pb);
    else drawV10Frame(pb);

    drawForkAndBars(pb);
    ctx.restore();
  } finally {
    ctx = prevCtx;
    tuning.bikeModel = prevModel;
    tuning.showRider = prevShowRider;
    tuning.timeOfDay = prevTod;
  }
}

// =========================================================================
// BIKE WORKBENCH RENDERER (Used by Manual Install Remove & Install phases)
// Renders the player's actual bike zoomed cleanly onto the head tube or
// rear shock bay and returns pixel-accurate projected screen anchors!
// =========================================================================
function renderBikeWorkbenchFrame(targetCtx, modelKey, logW, logH, opts = {}) {
  if (!targetCtx || !BIKE_SPECS[modelKey]) return null;
  const prevCtx = ctx;
  const prevModel = tuning.bikeModel;
  const prevShowRider = tuning.showRider;
  const prevTod = tuning.timeOfDay;
  const prevCustom = (typeof bikeCustomizations !== 'undefined' && bikeCustomizations[modelKey])
    ? Object.assign({}, bikeCustomizations[modelKey])
    : null;

  try {
    ctx = targetCtx;
    tuning.bikeModel = modelKey;
    tuning.showRider = false;
    tuning.timeOfDay = 'afternoon';

    if (typeof bikeCustomizations !== 'undefined') {
      if (!bikeCustomizations[modelKey]) bikeCustomizations[modelKey] = {};
      if (opts.overrideForkId && FORK_CATALOG[opts.overrideForkId]) {
        bikeCustomizations[modelKey].fork = opts.overrideForkId;
      }
      if (opts.overrideShockId && SHOCK_CATALOG[opts.overrideShockId]) {
        bikeCustomizations[modelKey].shock = opts.overrideShockId;
      }
    }

    const pb = createBike(0);
    const initSagF = (modelKey === 'coop' || modelKey === 'coop_legacy') ? 0.11 : (modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.12 : (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') ? 0.14 : 0.22;
    const initSagR = (modelKey === 'trickshot' || modelKey === 'trickshot_legacy' || modelKey === 'coop' || modelKey === 'coop_legacy' || modelKey === 'cityone' || modelKey === 'cityone_legacy') ? 0.10 : 0.22;
    pb.cx = 0; pb.cy = 0; pb.ca = 0; pb.crankAngle = 0.08;
    pb.front.x = pb.front.mountX + pb.front.dirX * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
    pb.front.y = pb.front.mountY + pb.front.dirY * (pb.front.restLen - (pb.front.restLen - pb.front.minLen) * initSagF);
    pb.front.compressionPct = initSagF; pb.front.maxCompPct = initSagF;
    pb.rear.x = pb.rear.mountX + pb.rear.dirX * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
    pb.rear.y = pb.rear.mountY + pb.rear.dirY * (pb.rear.restLen - (pb.rear.restLen - pb.rear.minLen) * initSagR);
    pb.rear.compressionPct = initSagR; pb.rear.maxCompPct = initSagR;

    const forkSlide = opts.forkSlide || 0;
    const barLift = opts.barLift || 0;
    pb._wbHideFork = !!opts.hideFork;
    pb._wbHideBars = !!opts.hideBars;
    pb._wbHideShock = !!opts.hideShock;
    pb._wbForkSlide = forkSlide;
    pb._wbBarLift = barLift;

    const crownW = localToWorld(pb, pb.front.mountX, pb.front.mountY);
    const fdx = pb.front.x - crownW.x;
    const fdy = pb.front.y - crownW.y;
    const fLen = Math.hypot(fdx, fdy) || 1;
    const fux = fdx / fLen;
    const fuy = fdy / fLen;

    const zoomMode = opts.zoomMode || 'front';
    const focusX = zoomMode === 'shock' ? -4 : (pb.front.mountX - 4);
    const focusY = zoomMode === 'shock' ? 2 : (pb.front.mountY + 42);
    const scale = zoomMode === 'shock' ? 2.45 : 1.82;
    const originX = logW * 0.60;
    const originY = logH * 0.50;
    const wheelDrop = opts.wheelDrop || 0;
    const toScreen = (wx, wy) => ({
      x: originX + (wx - focusX) * scale,
      y: originY + (wy - focusY) * scale
    });

    ctx.save();
    ctx.translate(originX - focusX * scale, originY - focusY * scale);
    ctx.scale(scale, scale);

    // Subtle stand post line holding bike in workshop stand
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-25, -45);
    ctx.lineTo(-25, -110);
    ctx.stroke();

    // Rear wheel always shown
    drawDHWheel(pb.rear, false, modelKey);

    // Front wheel drops out independently or slides out with the fork
    if (!opts.hideFrontWheel) {
      const savedFx = pb.front.x;
      const savedFy = pb.front.y;
      pb.front.x += fux * forkSlide;
      pb.front.y += fuy * forkSlide + wheelDrop;
      drawDHWheel(pb.front, true, modelKey);
      pb.front.x = savedFx;
      pb.front.y = savedFy;
    }

    if (modelKey === 'commencal' || modelKey === 'commencal_legacy') drawCommencalFrame(pb);
    else if (modelKey === 'metasx' || modelKey === 'metasx_legacy') drawMetaSxFrame(pb);
    else if (modelKey === 'tyee' || modelKey === 'tyee_legacy') drawTyeeFrame(pb);
    else if (modelKey === 'capra' || modelKey === 'capra_legacy') drawCapraFrame(pb);
    else if (modelKey === 'trickshot' || modelKey === 'trickshot_legacy') drawTrickshotFrame(pb);
    else if (modelKey === 'monster' || modelKey === 'monster_legacy') drawMonsterFrame(pb);
    else if (modelKey === 'habit3') drawHabit3Frame2D(pb);
    else if (modelKey === 'nomad') drawNomadFrame2D(pb);
    else if (modelKey === 'grimdonut') drawGrimDonutFrame2D(pb);
    else if (modelKey === 'sender') drawSenderFrame2D(pb);
    else if (modelKey === 'torque') drawTorqueFrame2D(pb);
    else if (modelKey === 'status2') drawStatus2Frame2D(pb);
    else if (modelKey === 'demo11') drawDemo11Frame2D(pb);
    else if (modelKey === 'tues') drawTuesFrame2D(pb);
    else if (modelKey === 'coop33' || modelKey === 'coop33_legacy') drawCoop33Frame(pb);
    else if (modelKey === 'coop' || modelKey === 'coop_legacy') drawCoopFrame(pb);
    else if (modelKey === 'cityone' || modelKey === 'cityone_legacy') drawCityOneFrame(pb);
    else drawV10Frame(pb);

    drawForkAndBars(pb);
    ctx.restore();

    const barRaw = localToWorld(pb, pb.front.mountX - 5, pb.front.mountY - 10);
    const barW = { x: barRaw.x - fux * barLift, y: barRaw.y - fuy * barLift };
    const headBotW = { x: crownW.x + fux * 15, y: crownW.y + fuy * 15 };
    const forkCrownW = { x: crownW.x + fux * forkSlide, y: crownW.y + fuy * forkSlide };
    const forkMidW = { x: crownW.x + fux * (38 + forkSlide), y: crownW.y + fuy * (38 + forkSlide) };
    const shA = pb._wbShockA || { x: -10, y: -12 };
    const shB = pb._wbShockB || { x: -10, y: 18 };

    return {
      headTop: toScreen(crownW.x, crownW.y),
      headBot: toScreen(headBotW.x, headBotW.y),
      barPos: toScreen(barW.x, barW.y),
      forkCrown: toScreen(forkCrownW.x, forkCrownW.y),
      forkMid: toScreen(forkMidW.x, forkMidW.y),
      frontAxle: toScreen(pb.front.x + fux * forkSlide, pb.front.y + fuy * forkSlide + wheelDrop),
      forkDir: { x: fux, y: fuy },
      shockA: toScreen(shA.x, shA.y),
      shockB: toScreen(shB.x, shB.y),
      scale
    };
  } finally {
    ctx = prevCtx;
    tuning.bikeModel = prevModel;
    tuning.showRider = prevShowRider;
    tuning.timeOfDay = prevTod;
    if (typeof bikeCustomizations !== 'undefined') {
      if (prevCustom === null) delete bikeCustomizations[modelKey];
      else bikeCustomizations[modelKey] = prevCustom;
    }
  }
}
