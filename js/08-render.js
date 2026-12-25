// ============================================================
// 8. РЕНДЕР
// ============================================================
let _dimFontMm   = DIM_FONT_PX;
let _glassFontMm = GLASS_FONT_PX;
let _hitPadMm    = 0;

function getTargetFontPx() {
  if (fontSizeSetting === 'auto') return DIM_FONT_PX;
  const n = Number(fontSizeSetting);
  return (Number.isFinite(n) && n > 0) ? n : DIM_FONT_PX;
}

function computeViewBox(t) {
  const leftExt = sideFrames && sideFrames.left ? sideFrames.left.W : 0;
  const rightExt = sideFrames && sideFrames.right ? sideFrames.right.W : 0;
  const totalH = Math.max(H,
    sideFrames && sideFrames.left ? sideFrames.left.H : 0,
    sideFrames && sideFrames.right ? sideFrames.right.H : 0);
  const labelGap = leftExt > 0 ? t * 8 : t * 6;
  const sideGap = Math.max((W + leftExt + rightExt) * 0.1, labelGap);
  const topGap  = Math.max(totalH * 0.1, t * 4);
  const botGap  = Math.max(totalH * 0.2, t * 7);
  return {
    x: -sideGap,
    y: -topGap,
    w: W + leftExt + rightExt + 2 * sideGap,
    h: totalH + topGap + botGap
  };
}

function computeScreenScale(t, screenW, screenH) {
  const vb = computeViewBox(t);
  const sx = screenW / vb.w;
  const sy = screenH / vb.h;
  return Math.min(sx, sy);
}

function recalcFontSizes() {
  const screenW = svg.clientWidth  || svg.getBoundingClientRect().width  || 1;
  const screenH = svg.clientHeight || svg.getBoundingClientRect().height || 1;
  if (screenW <= 0 || screenH <= 0) return;

  const basePx = getTargetFontPx();

  let t = Math.min(W, H) * 0.02;
  for (let i = 0; i < 5; i++) {
    const scale = computeScreenScale(t, screenW, screenH);
    if (scale <= 0) return;
    t = basePx / scale;
  }

  const scale = computeScreenScale(t, screenW, screenH);
  if (scale <= 0) return;

  _dimFontMm   = basePx           / scale;
  _glassFontMm = basePx * 0.83    / scale;
  _hitPadMm    = 14               / scale;
}

function updateViewBox() {
  const vb = computeViewBox(_dimFontMm);
  svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
}

function render() {
  const renderSide = editingSide;
  let restoreEditContext = null;
  if (renderSide) {
    const frame = sideFrames[renderSide];
    frame.W = W;
    frame.H = H;
    frame.root = root;
    restoreEditContext = { W, H, root };
    const p = projects[activeProjectIdx];
    W = p.W; H = p.H; root = p.root;
  }
  recalcFontSizes();
  updateViewBox();
  svg.innerHTML = '';

  drawSideFramesInto(svg);
  const leftExt = sideFrames && sideFrames.left ? sideFrames.left.W : 0;
  const mainGroup = el('g', { transform: `translate(${leftExt},0)` });
  drawFrameInto(mainGroup, W, H);
  drawNodeInto(mainGroup, root);

  if (!previewMode && !testMode) {
    if (!renderSide && selectedSection) {
      let rect;
      if (selectedSection.isSash) {
        const r = getSashRect(selectedSection);
        rect = { x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2 };
      } else {
        rect = {
          x1: selectedSection.innerX1,
          y1: selectedSection.innerY1,
          x2: selectedSection.innerX2,
          y2: selectedSection.innerY2
        };
      }
      mainGroup.appendChild(el('rect', {
        x: rect.x1, y: rect.y1,
        width: rect.x2 - rect.x1, height: rect.y2 - rect.y1,
        class: 'selection'
      }));
    }

    drawHitsInto(mainGroup, root, null);
    if (!renderSide) walkLeaves(root, leaf => { drawSectionDimInto(mainGroup, leaf); });
    drawOuterDimsInto(mainGroup);
    if (!renderSide) drawChainDimsInto(mainGroup, null);

    if (dragGuide && dragging) {
      drawDragGuide(mainGroup, dragGuide);
    }
  }

  svg.appendChild(mainGroup);
  if (restoreEditContext) {
    W = restoreEditContext.W; H = restoreEditContext.H; root = restoreEditContext.root;
  }
  updateButtons();
  renderProjectsBar();

  if (typeof scheduleSave === 'function') scheduleSave();
}

function poly(points, cls, extra) {
  const p = el('polygon', Object.assign({ class: cls }, extra || {}));
  p.setAttribute('points', points.map(pt => pt[0] + ',' + pt[1]).join(' '));
  return p;
}

function makeTestHit(x, y, w, h, key) {
  const rect = el('rect', { x, y, width: w, height: h, class: 'test-hit' });
  rect._testKey = key;
  return rect;
}

function isPreviewTarget(target) {
  return target.dataset && target.dataset.preview === '1';
}

function drawLabelWithBg(target, cx, cy, text, fontMm, rotation, cls) {
  const textW = text.length * fontMm * 0.6;
  const padX = fontMm * 0.4;
  const padY = fontMm * 0.2;
  const bgW = textW + padX * 2;
  const bgH = fontMm + padY * 2;
  const r = Math.min(bgH * 0.3, fontMm * 0.3);

  const tform = rotation ? `rotate(${rotation} ${cx} ${cy})` : null;

  const bg = el('rect', {
    x: cx - bgW / 2,
    y: cy - bgH / 2,
    width: bgW,
    height: bgH,
    rx: r, ry: r,
    class: 'dim-bg'
  });
  if (tform) bg.setAttribute('transform', tform);
  target.appendChild(bg);

  const tx = el('text', {
    x: cx, y: cy,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    class: cls || 'dim-text',
    'font-size': fontMm
  });
  if (tform) tx.setAttribute('transform', tform);
  tx.textContent = text;
  Object.defineProperty(tx, '_dimTapHandler', {
    configurable: true,
    get() { return this.__dimTapHandler; },
    set(handler) {
      this.__dimTapHandler = handler;
      bg._dimTapHandler = handler;
    }
  });
  target.appendChild(tx);

  return tx;
}

// ============================================================
// SNAP: направляющая при перетаскивании
// ============================================================
function drawDragGuide(target, guide) {
  const t = _dimFontMm;
  const ext = t * 0.5;
  if (guide.axis === 'x') {
    target.appendChild(el('line', {
      x1: guide.coord, y1: -ext,
      x2: guide.coord, y2: H + ext,
      class: 'snap-guide'
    }));
  } else {
    target.appendChild(el('line', {
      x1: -ext, y1: guide.coord,
      x2: W + ext, y2: guide.coord,
      class: 'snap-guide'
    }));
  }
}

// ============================================================
// РАМКА
// ============================================================
function drawFrameInto(target, W, H) {
  const L = L_PROFILE;

  drawFrameStripInto(target, W, H, 'frame:top', [
    [0, 0], [W, 0], [W - L, L], [L, L]
  ]);
  drawFrameStripInto(target, W, H, 'frame:bottom', [
    [0, H], [L, H - L], [W - L, H - L], [W, H]
  ]);
  drawFrameStripInto(target, W, H, 'frame:left', [
    [0, 0], [L, L], [L, H - L], [0, H]
  ]);
  drawFrameStripInto(target, W, H, 'frame:right', [
    [W, 0], [W, H], [W - L, H - L], [W - L, L]
  ]);
}

function drawSideFramesInto(target) {
  if (!sideFrames) return;
  const leftExt = sideFrames.left ? sideFrames.left.W : 0;
  for (const side of ['left', 'right']) {
    const f = sideFrames[side];
    if (!f) continue;
    if (!f.root) f.root = makeFrameRoot(f.W, f.H);
    const x = side === 'left' ? leftExt - f.W : leftExt + W;
    const group = el('g', { transform: `translate(${x},0)` });
    if (isPreviewTarget(target)) group.dataset.preview = '1';
    const savedContext = { W, H, root };
    W = f.W; H = f.H; root = f.root;
    drawFrameInto(group, f.W, f.H);
    drawNodeInto(group, f.root);
    if (!previewMode && !testMode && !isPreviewTarget(target)) {
      if (editingSide === side) walkLeaves(f.root, leaf => drawSectionDimInto(group, leaf));
      drawOuterDimsInto(group, side);
      if (editingSide === side) drawChainDimsInto(group, side);
      if (editingSide === side && selectedSection) {
        group.appendChild(el('rect', {
          x: selectedSection.innerX1, y: selectedSection.innerY1,
          width: selectedSection.innerX2 - selectedSection.innerX1,
          height: selectedSection.innerY2 - selectedSection.innerY1,
          class: 'selection'
        }));
      }
      drawHitsInto(group, f.root, side);
    }
    W = savedContext.W; H = savedContext.H; root = savedContext.root;
    target.appendChild(group);
  }
}

function drawFrameStripInto(target, W, H, key, basePoints) {
  const preview = isPreviewTarget(target);
  const off = preview ? { dx: 0, dy: 0 } : getTestOffset(key);
  const points = basePoints.map(([x, y]) => [x + off.dx, y + off.dy]);

  target.appendChild(poly(points, 'frame-shape'));
  target.appendChild(poly(points, 'frame-strip-outline'));

  if (testMode && !preview) {
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const bx1 = Math.min(...xs), bx2 = Math.max(...xs);
    const by1 = Math.min(...ys), by2 = Math.max(...ys);
    target.appendChild(makeTestHit(bx1, by1, bx2 - bx1, by2 - by1, key));
  }
}

// ============================================================
// ДЕРЕВО
// ============================================================
function drawNodeInto(target, node) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash) {
      drawSashLeafInto(target, node);
      if (node.subtree &&
          !(node.subtree.kind === 'leaf' && !node.subtree.isSash)) {
        drawNodeInto(target, node.subtree);
      }
      return;
    }
    drawGlassForLeafInto(target, node);
    drawStopsForLeafInto(target, node);
    return;
  }

  drawImpostInto(target, node);
  drawNodeInto(target, node.a);
  drawNodeInto(target, node.b);
}

function drawFillInto(target, x1, y1, x2, y2, material, keyPrefix) {
  const w = x2 - x1;
  const h = y2 - y1;
  if (w < 1 || h < 1) return;

  const preview = isPreviewTarget(target);

  if (material === 'sandwich') {
    let px = x1;
    let idx = 0;
    while (px < x2 - 0.5) {
      const pieceW = Math.min(SANDWICH_WIDTH, x2 - px);
      const pieceKey = keyPrefix + ':piece:' + idx;
      const off = preview ? { dx: 0, dy: 0 } : getTestOffset(pieceKey);

      const gx = px + off.dx;
      const gy = y1 + off.dy;

      target.appendChild(el('rect', {
        x: gx, y: gy, width: pieceW, height: h, class: 'sandwich'
      }));

      if (testMode && !preview) {
        target.appendChild(makeTestHit(gx, gy, pieceW, h, pieceKey));
      }

      if (px + pieceW < x2 - 0.5) {
        target.appendChild(el('line', {
          x1: gx + pieceW, y1: gy,
          x2: gx + pieceW, y2: gy + h,
          class: 'sandwich-seam'
        }));
      }

      px += SANDWICH_WIDTH;
      idx++;
    }

    if (!previewMode && !testMode && !preview) {
      drawGlassSizeInto(target, x1 + w / 2, y1 + h / 2, w, h);
    }
    return;
  }

  const off = preview ? { dx: 0, dy: 0 } : getTestOffset(keyPrefix);
  const gx = x1 + off.dx;
  const gy = y1 + off.dy;

  target.appendChild(el('rect', {
    x: gx, y: gy, width: w, height: h, class: 'glass'
  }));

  if (!previewMode && !testMode && !preview) {
    drawGlassSizeInto(target, gx + w / 2, gy + h / 2, w, h);
  }

  if (testMode && !preview) {
    target.appendChild(makeTestHit(gx, gy, w, h, keyPrefix));
  }
}

function drawGlassSizeInto(target, cx, cy, w, h) {
  if (w <= 0 || h <= 0) return;
  const wStr = formatCmValue(w);
  const hStr = formatCmValue(h);
  const t = el('text', {
    x: cx, y: cy,
    'text-anchor': 'middle',
    'dominant-baseline': 'middle',
    class: 'glass-size',
    'font-size': _glassFontMm
  });
  t.textContent = wStr + 'х' + hStr;
  target.appendChild(t);
}

function drawGlassForLeafInto(target, leaf) {
  const x1 = leaf.innerX1 + GLASS_GAP;
  const y1 = leaf.innerY1 + GLASS_GAP;
  const x2 = leaf.innerX2 - GLASS_GAP;
  const y2 = leaf.innerY2 - GLASS_GAP;
  const key = 'glass:' + leaf._id;
  drawFillInto(target, x1, y1, x2, y2, leaf.material || 'glass', key);
}

function drawImpostInto(target, split) {
  const r = split.impost;
  const key = 'impost:' + split._splitId;
  const preview = isPreviewTarget(target);
  const off = preview ? { dx: 0, dy: 0 } : getTestOffset(key);

  const x = r.x1 + off.dx;
  const y = r.y1 + off.dy;
  const w = r.x2 - r.x1;
  const h = r.y2 - r.y1;

  target.appendChild(el('rect', {
    x, y, width: w, height: h,
    class: 'impost' + (!previewMode && !testMode && !preview && split === selectedImpost ? ' selected' : '')
  }));

  target.appendChild(el('line', { x1: x,     y1: y,     x2: x + w, y2: y,     class: 'impost-border' }));
  target.appendChild(el('line', { x1: x,     y1: y + h, x2: x + w, y2: y + h, class: 'impost-border' }));
  target.appendChild(el('line', { x1: x,     y1: y,     x2: x,     y2: y + h, class: 'impost-border' }));
  target.appendChild(el('line', { x1: x + w, y1: y,     x2: x + w, y2: y + h, class: 'impost-border' }));

  if (testMode && !preview) {
    target.appendChild(makeTestHit(x, y, w, h, key));
  }
}

function drawSashLeafInto(target, leaf) {
  const r = getSashRect(leaf);
  const sw = r.x2 - r.x1;
  const sh = r.y2 - r.y1;
  if (sw <= 0 || sh <= 0) return;

  const Z = Z_PROFILE;
  const preview = isPreviewTarget(target);

  const sashKey = 'sash:' + leaf._id;
  const sashOff = getTestOffset(sashKey);
  const ox = preview ? 0 : sashOff.dx;
  const oy = preview ? 0 : sashOff.dy;

  const topKey    = 'sash-top:'    + leaf._id;
  const bottomKey = 'sash-bottom:' + leaf._id;
  const leftKey   = 'sash-left:'   + leaf._id;
  const rightKey  = 'sash-right:'  + leaf._id;

  const to = preview ? { dx: 0, dy: 0 } : getTestOffset(topKey);
  const bo = preview ? { dx: 0, dy: 0 } : getTestOffset(bottomKey);
  const lo = preview ? { dx: 0, dy: 0 } : getTestOffset(leftKey);
  const ro = preview ? { dx: 0, dy: 0 } : getTestOffset(rightKey);

  const topPts = [
    [r.x1 + ox + to.dx,       r.y1 + oy + to.dy],
    [r.x2 + ox + to.dx,       r.y1 + oy + to.dy],
    [r.x2 - Z + ox + to.dx,   r.y1 + Z + oy + to.dy],
    [r.x1 + Z + ox + to.dx,   r.y1 + Z + oy + to.dy]
  ];
  target.appendChild(poly(topPts, 'sash-body'));
  target.appendChild(poly(topPts, 'sash-strip-outline'));

  const botPts = [
    [r.x1 + ox + bo.dx,       r.y2 + oy + bo.dy],
    [r.x1 + Z + ox + bo.dx,   r.y2 - Z + oy + bo.dy],
    [r.x2 - Z + ox + bo.dx,   r.y2 - Z + oy + bo.dy],
    [r.x2 + ox + bo.dx,       r.y2 + oy + bo.dy]
  ];
  target.appendChild(poly(botPts, 'sash-body'));
  target.appendChild(poly(botPts, 'sash-strip-outline'));

  const leftPts = [
    [r.x1 + ox + lo.dx,       r.y1 + oy + lo.dy],
    [r.x1 + Z + ox + lo.dx,   r.y1 + Z + oy + lo.dy],
    [r.x1 + Z + ox + lo.dx,   r.y2 - Z + oy + lo.dy],
    [r.x1 + ox + lo.dx,       r.y2 + oy + lo.dy]
  ];
  target.appendChild(poly(leftPts, 'sash-body'));
  target.appendChild(poly(leftPts, 'sash-strip-outline'));

  const rightPts = [
    [r.x2 + ox + ro.dx,       r.y1 + oy + ro.dy],
    [r.x2 + ox + ro.dx,       r.y2 + oy + ro.dy],
    [r.x2 - Z + ox + ro.dx,   r.y2 - Z + oy + ro.dy],
    [r.x2 - Z + ox + ro.dx,   r.y1 + Z + oy + ro.dy]
  ];
  target.appendChild(poly(rightPts, 'sash-body'));
  target.appendChild(poly(rightPts, 'sash-strip-outline'));

  if (testMode && !preview) {
    target.appendChild(makeTestHit(r.x1 + ox + to.dx, r.y1 + oy + to.dy, sw, Z, topKey));
    target.appendChild(makeTestHit(r.x1 + ox + bo.dx, r.y2 - Z + oy + bo.dy, sw, Z, bottomKey));
    target.appendChild(makeTestHit(r.x1 + ox + lo.dx, r.y1 + Z + oy + lo.dy, Z, sh - 2*Z, leftKey));
    target.appendChild(makeTestHit(r.x2 - Z + ox + ro.dx, r.y1 + Z + oy + ro.dy, Z, sh - 2*Z, rightKey));
  }

  const ix1 = r.x1 + Z;
  const iy1 = r.y1 + Z;
  const ix2 = r.x2 - Z;
  const iy2 = r.y2 - Z;
  const iw = ix2 - ix1;
  const ih = iy2 - iy1;

  const singlePanel = !leaf.subtree ||
    (leaf.subtree.kind === 'leaf' && !leaf.subtree.isSash);

  if (iw > 0 && ih > 0 && singlePanel) {
    const gx1 = ix1 + GLASS_GAP;
    const gy1 = iy1 + GLASS_GAP;
    const gx2 = ix2 - GLASS_GAP;
    const gy2 = iy2 - GLASS_GAP;

    const gkey = 'sash-glass:' + leaf._id;
    const material = (leaf.subtree && leaf.subtree.material)
                     || leaf.material
                     || 'glass';
    drawFillInto(
      target,
      gx1 + ox, gy1 + oy,
      gx2 + ox, gy2 + oy,
      material,
      gkey
    );

    if (iw >= STOP * 3 && ih >= STOP * 3) {
      drawSashStopInto(target, leaf, 'top',    ix1 + ox, iy1 + oy, iw, STOP);
      drawSashStopInto(target, leaf, 'bottom', ix1 + ox, iy2 - STOP + oy, iw, STOP);
      const vy1 = iy1 + STOP + oy;
      const vy2 = iy2 - STOP + oy;
      drawSashStopInto(target, leaf, 'left',  ix1 + ox, vy1, STOP, vy2 - vy1);
      drawSashStopInto(target, leaf, 'right', ix2 - STOP + ox, vy1, STOP, vy2 - vy1);
    }
    drawOpenArrowsInto(target, leaf, r, ox, oy);
  }

  drawSashHardwareInto(target, leaf, r, ox, oy);
}

function drawSashStopInto(target, leaf, side, x, y, w, h) {
  const key = 'sash-stop:' + leaf._id + ':' + side;
  const preview = isPreviewTarget(target);
  const off = preview ? { dx: 0, dy: 0 } : getTestOffset(key);
  const rx = x + off.dx, ry = y + off.dy;
  target.appendChild(el('rect', {
    x: rx, y: ry, width: w, height: h, class: 'stop-piece'
  }));
  if (testMode && !preview) {
    target.appendChild(makeTestHit(rx, ry, w, h, key));
  }
}

function drawOpenArrowsInto(target, leaf, r, ox, oy) {
  const ix1 = r.x1 + Z_PROFILE + ox;
  const iy1 = r.y1 + Z_PROFILE + oy;
  const ix2 = r.x2 - Z_PROFILE + ox;
  const iy2 = r.y2 - Z_PROFILE + oy;
  if (ix2 - ix1 <= 0 || iy2 - iy1 <= 0) return;

  const co = 10;
  const midX = (ix1 + ix2) / 2;
  const midY = (iy1 + iy2) / 2;
  const h = leaf.handleSide;

  if (h === 'left' || h === 'right') {
    const tipX  = (h === 'left') ? ix1 + co : ix2 - co;
    const baseX = (h === 'left') ? ix2 - co : ix1 + co;
    target.appendChild(el('line', { x1: baseX, y1: iy1 + co, x2: tipX, y2: midY, class: 'open-line' }));
    target.appendChild(el('line', { x1: baseX, y1: iy2 - co, x2: tipX, y2: midY, class: 'open-line' }));
  } else {
    const tipY  = (h === 'top') ? iy1 + co : iy2 - co;
    const baseY = (h === 'top') ? iy2 - co : iy1 + co;
    target.appendChild(el('line', { x1: ix1 + co, y1: baseY, x2: midX, y2: tipY, class: 'open-line' }));
    target.appendChild(el('line', { x1: ix2 - co, y1: baseY, x2: midX, y2: tipY, class: 'open-line' }));
  }
}

function drawSashHardwareInto(target, leaf, r, ox, oy) {
  const h = leaf.handleSide;
  const midX = (r.x1 + r.x2) / 2 + ox;
  const midY = (r.y1 + r.y2) / 2 + oy;

  const plateW = 28;
  const plateH = Math.min(48, (r.y2 - r.y1) * 0.15);
  const leverT = 18;
  const leverL = Math.min(140, (r.y2 - r.y1) * 0.36);

  if (h === 'left' || h === 'right') {
    const hingeOnRight = (h === 'left');
    const hingeX = (hingeOnRight ? r.x2 - Z_PROFILE / 2 : r.x1 + Z_PROFILE / 2) + ox;

    const hT = 10;
    const hL = Math.min(50, (r.y2 - r.y1) * 0.16);
    const hGap = Math.min(50, (r.y2 - r.y1) * 0.10);
    [r.y1 + hGap + hL/2 + oy, r.y2 - hGap - hL/2 + oy].forEach(cy => {
      target.appendChild(el('rect', {
        x: hingeX - hT/2, y: cy - hL/2, width: hT, height: hL,
        rx: hT/2, ry: hT/2, class: 'hinge-plate'
      }));
      target.appendChild(el('rect', {
        x: hingeX - 1, y: cy - hL/2 + 5, width: 2, height: hL - 10, class: 'hinge-pin'
      }));
    });

    const baseX = ((h === 'left') ? r.x1 + Z_PROFILE / 2 : r.x2 - Z_PROFILE / 2) - plateW / 2 + ox;
    const baseY = midY - plateH / 2;

    target.appendChild(el('rect', {
      x: baseX, y: baseY, width: plateW, height: plateH,
      rx: 6, ry: 6, class: 'handle-base'
    }));
    target.appendChild(el('rect', {
      x: baseX + plateW / 2 - leverT / 2,
      y: baseY + plateH / 2 - leverT / 2,
      width: leverT, height: leverL,
      rx: leverT / 2, ry: leverT / 2, class: 'handle-lever'
    }));

  } else {
    const hingeOnBottom = (h === 'top');
    const hingeY = (hingeOnBottom ? r.y2 - Z_PROFILE / 2 : r.y1 + Z_PROFILE / 2) + oy;

    const hT = 10;
    const hL = Math.min(50, (r.x2 - r.x1) * 0.16);
    const hGap = Math.min(50, (r.x2 - r.x1) * 0.10);
    [r.x1 + hGap + hL/2 + ox, r.x2 - hGap - hL/2 + ox].forEach(cx => {
      target.appendChild(el('rect', {
        x: cx - hL/2, y: hingeY - hT/2, width: hL, height: hT,
        rx: hT/2, ry: hT/2, class: 'hinge-plate'
      }));
      target.appendChild(el('rect', {
        x: cx - hL/2 + 5, y: hingeY - 1, width: hL - 10, height: 2, class: 'hinge-pin'
      }));
    });

    const baseW = plateH;
    const baseH = plateW;
    const baseX = midX - baseW / 2;
    const baseY = ((h === 'top') ? r.y1 + Z_PROFILE / 2 : r.y2 - Z_PROFILE / 2) - baseH / 2 + oy;

    target.appendChild(el('rect', {
      x: baseX, y: baseY, width: baseW, height: baseH,
      rx: 6, ry: 6, class: 'handle-base'
    }));
    const leverLen = Math.min(140, (r.x2 - r.x1) * 0.36);
    target.appendChild(el('rect', {
      x: baseX + baseW / 2 - leverT / 2,
      y: baseY + baseH / 2 - leverT / 2,
      width: leverLen, height: leverT,
      rx: leverT / 2, ry: leverT / 2, class: 'handle-lever'
    }));
  }
}

function drawStopsForLeafInto(target, leaf) {
  const x1 = leaf.innerX1, y1 = leaf.innerY1;
  const x2 = leaf.innerX2, y2 = leaf.innerY2;
  const w = x2 - x1, h = y2 - y1;
  if (w <= 0 || h <= 0) return;

  const preview = isPreviewTarget(target);

  drawOneStop(target, leaf, 'top',    x1, y1, w, STOP, preview);
  drawOneStop(target, leaf, 'bottom', x1, y2 - STOP, w, STOP, preview);

  const vy1 = y1 + STOP;
  const vy2 = y2 - STOP;
  const vh  = vy2 - vy1;
  if (vh <= 0) return;

  drawOneStop(target, leaf, 'left',  x1, vy1, STOP, vh, preview);
  drawOneStop(target, leaf, 'right', x2 - STOP, vy1, STOP, vh, preview);
}

function drawOneStop(target, leaf, side, x, y, w, h, preview) {
  const key = 'stop:' + leaf._id + ':' + side;
  const off = preview ? { dx: 0, dy: 0 } : getTestOffset(key);
  const rx = x + off.dx;
  const ry = y + off.dy;

  target.appendChild(el('rect', {
    x: rx, y: ry, width: w, height: h, class: 'stop-piece'
  }));

  if (testMode && !preview) {
    target.appendChild(makeTestHit(rx, ry, w, h, key));
  }
}

// ============================================================
// HIT-ЗОНЫ
// ============================================================
function drawHitsInto(target, node, frameSide) {
  const start = target.children.length;
  drawPlainLeafHitsInto(target, node);
  drawSplitHitsInto(target, node);
  drawSashFrameHitsInto(target, node);
  for (let i = start; i < target.children.length; i++) {
    target.children[i]._frameSide = frameSide || null;
  }
}

function drawPlainLeafHitsInto(target, node) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash) {
      if (node.subtree) drawPlainLeafHitsInto(target, node.subtree);
      return;
    }

    const h = el('rect', {
      x: node.innerX1, y: node.innerY1,
      width: node.innerX2 - node.innerX1,
      height: node.innerY2 - node.innerY1,
      class: 'section-hit'
    });
    h._leaf = node;
    target.appendChild(h);
    return;
  }

  drawPlainLeafHitsInto(target, node.a);
  drawPlainLeafHitsInto(target, node.b);
}

function drawSplitHitsInto(target, node) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.subtree) drawSplitHitsInto(target, node.subtree);
    return;
  }

  const r = node.impost;
  const pad = computeImpostPad(node);
  const isV = node.kind === 'split-v';

  const h = el('rect', {
    x: isV ? r.x1 - pad : r.x1,
    y: isV ? r.y1 : r.y1 - pad,
    width: (r.x2 - r.x1) + (isV ? 2 * pad : 0),
    height: (r.y2 - r.y1) + (isV ? 0 : 2 * pad),
    class: 'impost-hit'
  });
  h._split = node;
  target.appendChild(h);

  drawSplitHitsInto(target, node.a);
  drawSplitHitsInto(target, node.b);
}

function computeImpostPad(split) {
  const isV = split.kind === 'split-v';
  const aSize = isV
    ? (split.a.innerX2 - split.a.innerX1)
    : (split.a.innerY2 - split.a.innerY1);
  const bSize = isV
    ? (split.b.innerX2 - split.b.innerX1)
    : (split.b.innerY2 - split.b.innerY1);
  const minSize = Math.min(aSize, bSize);
  return Math.min(_hitPadMm, minSize * 0.3);
}

function drawSashFrameHitsInto(target, node) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash) {
      drawOneSashFrameHits(target, node);
    }
    if (node.subtree) drawSashFrameHitsInto(target, node.subtree);
    return;
  }

  drawSashFrameHitsInto(target, node.a);
  drawSashFrameHitsInto(target, node.b);
}

function drawOneSashFrameHits(target, leaf) {
  const r = getSashRect(leaf);
  const sw = r.x2 - r.x1;
  const sh = r.y2 - r.y1;
  if (sw <= 0 || sh <= 0) return;

  const Z = Z_PROFILE;
  const pad = Math.min(_hitPadMm, sw * 0.1, sh * 0.1);
  const thick = Z + 2 * pad;

  const hTop = el('rect', {
    x: r.x1 - pad, y: r.y1 - pad,
    width: sw + 2 * pad, height: thick,
    class: 'section-hit'
  });
  hTop._leaf = leaf;
  target.appendChild(hTop);

  const hBot = el('rect', {
    x: r.x1 - pad, y: r.y2 - Z - pad,
    width: sw + 2 * pad, height: thick,
    class: 'section-hit'
  });
  hBot._leaf = leaf;
  target.appendChild(hBot);

  const vh = sh - 2 * thick;
  if (vh > 0) {
    const hL = el('rect', {
      x: r.x1 - pad, y: r.y1 + thick,
      width: thick, height: vh,
      class: 'section-hit'
    });
    hL._leaf = leaf;
    target.appendChild(hL);

    const hR = el('rect', {
      x: r.x2 - Z - pad, y: r.y1 + thick,
      width: thick, height: vh,
      class: 'section-hit'
    });
    hR._leaf = leaf;
    target.appendChild(hR);
  }
}

function drawSectionDimInto(target, leaf) {
  if (selectedSection !== leaf) return;

  const w = leaf.innerX2 - leaf.innerX1;
  const h = leaf.innerY2 - leaf.innerY1;
  if (w <= 0 || h <= 0) return;

  const fontSize = _dimFontMm;
  const pad = 20;

  function handleTap(axis) {
    openSectionEditor(leaf, axis);
  }

  const isEditingW = editingLeafDim && editingLeafDim.leaf === leaf && editingLeafDim.axis === 'W';
  const isEditingH = editingLeafDim && editingLeafDim.leaf === leaf && editingLeafDim.axis === 'H';

  if (!isEditingW) {
    const wStr = formatCmValue(w);
    const wTextX = (leaf.innerX1 + leaf.innerX2) / 2;
    const wTextY = leaf.innerY2 - pad;
    const tx = drawLabelWithBg(target, wTextX, wTextY, wStr, fontSize, 0, 'section-dim');
    tx._dimTapHandler = () => handleTap('W');
  }

  if (!isEditingH) {
    const hStr = formatCmValue(h);
    const midY = (leaf.innerY1 + leaf.innerY2) / 2;
    const hX = leaf.innerX1 + pad + fontSize * 0.85;
    const tx = drawLabelWithBg(target, hX, midY, hStr, fontSize, -90, 'section-dim');
    tx._dimTapHandler = () => handleTap('H');
  }
}

function drawOuterDimsInto(target, frameSide = null) {
  const t = _dimFontMm;
  const dotR = Math.max(12, t * 1.0);

  const outerDimY  = H + t * 5;
  const outerTextY = outerDimY + t * 0.9;

  target.appendChild(el('line', { x1: 0, y1: outerDimY, x2: W, y2: outerDimY, class: 'dim-line' }));
  target.appendChild(el('line', { x1: 0, y1: outerDimY - t*0.5, x2: 0, y2: outerDimY + t*0.5, class: 'dim-tick' }));
  target.appendChild(el('line', { x1: W, y1: outerDimY - t*0.5, x2: W, y2: outerDimY + t*0.5, class: 'dim-tick' }));

  if (editingWindowAxis !== 'W') {
    const tX = W/2;
    const tx = drawLabelWithBg(target, tX, outerTextY, fmtCm(W), t, 0);
    tx._dimTapHandler = () => { activateFrameSide(frameSide); openEditor('W'); };
  }

  const dotW = el('circle', {
    cx: W, cy: outerDimY, r: dotR, class: 'equalize-handle'
  });
  dotW._equalizeAxis = 'split-v';
  dotW._frameSide = frameSide;
  target.appendChild(dotW);

  const leftExt = sideFrames.left ? sideFrames.left.W : 0;
  const dimX = frameSide === 'right' ? W + t * 3
    : frameSide === 'left' ? -t * 5
      : -leftExt - t * 3;
  const lX = frameSide === 'right' ? W + t * 4 : dimX - t;

  target.appendChild(el('line', { x1: dimX, y1: 0, x2: dimX, y2: H, class: 'dim-line' }));
  target.appendChild(el('line', { x1: dimX - t*0.5, y1: 0, x2: dimX + t*0.5, y2: 0, class: 'dim-tick' }));
  target.appendChild(el('line', { x1: dimX - t*0.5, y1: H, x2: dimX + t*0.5, y2: H, class: 'dim-tick' }));

  if (editingWindowAxis !== 'H') {
    const lY = H/2;
    const tx = drawLabelWithBg(target, lX, lY, fmtCm(H), t, -90);
    tx._dimTapHandler = () => { activateFrameSide(frameSide); openEditor('H'); };
  }

  const dotH = el('circle', {
    cx: dimX, cy: H, r: dotR, class: 'equalize-handle'
  });
  dotH._equalizeAxis = 'split-h';
  dotH._frameSide = frameSide;
  target.appendChild(dotH);
}

// ============================================================
// ЦЕПНЫЕ РАЗМЕРЫ
// ============================================================
function collectXImposts() {
  const top = [];
  const bottom = [];
  function walk(node) {
    if (!node || node.kind === 'leaf') return;
    if (node.kind === 'split-v' && !node.inSash) {
      const r = node.impost;
      const cx = (r.x1 + r.x2) / 2;
      if (r.y1 <= L_PROFILE + 1) top.push({ split: node, center: cx });
      if (r.y2 >= H - L_PROFILE - 1) bottom.push({ split: node, center: cx });
    }
    walk(node.a);
    walk(node.b);
  }
  if (root) walk(root);
  top.sort((a, b) => a.center - b.center);
  bottom.sort((a, b) => a.center - b.center);
  return { top, bottom };
}

function collectYImposts() {
  const left = [];
  const right = [];
  function walk(node) {
    if (!node || node.kind === 'leaf') return;
    if (node.kind === 'split-h' && !node.inSash) {
      const r = node.impost;
      const cy = (r.y1 + r.y2) / 2;
      if (r.x1 <= L_PROFILE + 1) left.push({ split: node, center: cy });
      if (r.x2 >= W - L_PROFILE - 1) right.push({ split: node, center: cy });
    }
    walk(node.a);
    walk(node.b);
  }
  if (root) walk(root);
  left.sort((a, b) => a.center - b.center);
  right.sort((a, b) => a.center - b.center);
  return { left, right };
}

function arraysApproxEqual(a, b, eps) {
  eps = eps || 0.5;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > eps) return false;
  }
  return true;
}

function drawChainDimsInto(target, frameSide = null) {
  const x = collectXImposts();
  const y = collectYImposts();

  const xTopCenters = x.top.map(o => o.center);
  const xBottomCenters = x.bottom.map(o => o.center);
  const yLeftCenters = y.left.map(o => o.center);
  const yRightCenters = y.right.map(o => o.center);

  if (x.top.length === 0 && x.bottom.length === 0) {
    // ничего
  } else if (x.top.length === 0) {
    drawXChainOne(target, x.bottom, 'bottom', frameSide);
  } else if (x.bottom.length === 0) {
    drawXChainOne(target, x.top, 'top', frameSide);
  } else if (arraysApproxEqual(xTopCenters, xBottomCenters)) {
    drawXChainOne(target, x.top, 'top', frameSide);
  } else {
    drawXChainOne(target, x.top, 'top', frameSide);
    drawXChainOne(target, x.bottom, 'bottom', frameSide);
  }

  if (y.left.length === 0 && y.right.length === 0) {
    // ничего
  } else if (y.left.length === 0) {
    drawYChainOne(target, y.right, 'right', frameSide);
  } else if (y.right.length === 0) {
    drawYChainOne(target, y.left, 'left', frameSide);
  } else if (arraysApproxEqual(yLeftCenters, yRightCenters)) {
    drawYChainOne(target, y.right, 'right', frameSide);
  } else {
    drawYChainOne(target, y.left, 'left', frameSide);
    drawYChainOne(target, y.right, 'right', frameSide);
  }
}

function drawXChainOne(target, imposts, position, frameSide) {
  const t = _dimFontMm;
  const tickSize = Math.max(8, t * 0.4);
  const centers = imposts.map(imp => imp.center);
  const points = [0, ...centers, W];
  if (points.length < 2) return;

  let dimY, textY;
  if (position === 'top') {
    dimY = -t * 1.5;
    textY = dimY - t * 0.9;
  } else {
    textY = H + t * 1.5;
    dimY = textY + t * 0.9;
  }

  target.appendChild(el('line', {
    x1: 0, y1: dimY, x2: W, y2: dimY, class: 'dim-line'
  }));

  points.forEach(x => {
    target.appendChild(el('line', {
      x1: x, y1: dimY - tickSize, x2: x, y2: dimY + tickSize,
      class: 'dim-tick'
    }));
  });

  const n = imposts.length;
  for (let i = 0; i < points.length - 1; i++) {
    const x1 = points[i], x2 = points[i + 1];
    const len = x2 - x1;
    if (len < 1) continue;
    const cx = (x1 + x2) / 2;
    const tx = drawLabelWithBg(target, cx, textY, formatCmValue(len), t, 0);

    const isLast = (i === n);
    const movImp = isLast ? imposts[n - 1] : imposts[i];
    const fixedCoord = isLast ? W : x1;
    const curLenMm = len;

    tx._dimTapHandler = () => {
      activateFrameSide(frameSide);
      openChainDimEditor(
        movImp.split, 'x', curLenMm,
        (val) => isLast ? (W - val) : (fixedCoord + val)
      );
    };
  }
}

function drawYChainOne(target, imposts, position, frameSide) {
  const t = _dimFontMm;
  const tickSize = Math.max(8, t * 0.4);
  const centers = imposts.map(imp => imp.center);
  const points = [0, ...centers, H];
  if (points.length < 2) return;

  let dimX, textX;
  if (position === 'left') {
    dimX = -t * 1.5;
    textX = -t * 2.4;
  } else {
    dimX = W + t * 1.5;
    textX = W + t * 2.4;
  }

  target.appendChild(el('line', {
    x1: dimX, y1: 0, x2: dimX, y2: H, class: 'dim-line'
  }));

  points.forEach(y => {
    target.appendChild(el('line', {
      x1: dimX - tickSize, y1: y, x2: dimX + tickSize, y2: y,
      class: 'dim-tick'
    }));
  });

  const n = imposts.length;
  for (let i = 0; i < points.length - 1; i++) {
    const y1 = points[i], y2 = points[i + 1];
    const len = y2 - y1;
    if (len < 1) continue;
    const cy = (y1 + y2) / 2;
    const tx = drawLabelWithBg(target, textX, cy, formatCmValue(len), t, -90);

    const isLast = (i === n);
    const movImp = isLast ? imposts[n - 1] : imposts[i];
    const fixedCoord = isLast ? H : y1;
    const curLenMm = len;

    tx._dimTapHandler = () => {
      activateFrameSide(frameSide);
      openChainDimEditor(
        movImp.split, 'y', curLenMm,
        (val) => isLast ? (H - val) : (fixedCoord + val)
      );
    };
  }
}

// ============================================================
// Превью окна для панели проектов.
// ============================================================
function drawPreviewInto(targetSvg, project) {
  targetSvg.dataset.preview = '1';
  const projectSideFrames = project.sideFrames || { left: null, right: null };
  const leftExt = projectSideFrames.left ? projectSideFrames.left.W : 0;
  const rightExt = projectSideFrames.right ? projectSideFrames.right.W : 0;
  targetSvg.setAttribute('viewBox', `0 0 ${project.W + leftExt + rightExt} ${Math.max(project.H, projectSideFrames.left?.H || 0, projectSideFrames.right?.H || 0)}`);
  targetSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  targetSvg.innerHTML = '';

  const savedW = W, savedH = H, savedRoot = root, savedSideFrames = sideFrames;
  W = project.W;
  H = project.H;
  root = project.root;
  sideFrames = projectSideFrames;

  try {
    drawSideFramesInto(targetSvg);
    const mainGroup = el('g', { transform: `translate(${leftExt},0)` });
    mainGroup.dataset.preview = '1';
    drawFrameInto(mainGroup, W, H);
    drawNodeInto(mainGroup, root);
    targetSvg.appendChild(mainGroup);
  } finally {
    W = savedW;
    H = savedH;
    root = savedRoot;
    sideFrames = savedSideFrames;
  }
}

