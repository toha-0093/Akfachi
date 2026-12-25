// ============================================================
// 11. ВЗАИМОДЕЙСТВИЕ
// ============================================================

let _dimPressTarget = null;

svg.addEventListener('pointerdown', (e) => {
  if (testMode) {
    const key = e.target._testKey;
    if (!key) return;

    const p = svgPoint(e);
    const off = getTestOffset(key);

    testDrag = {
      key,
      startX: p.x,
      startY: p.y,
      dx0: off.dx,
      dy0: off.dy
    };
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    return;
  }

  if (previewMode) return;

  if (e.target._equalizeAxis) {
    e.stopPropagation();
    return;
  }

  if (e.target._dimTapHandler) {
    e.stopPropagation();
    _dimPressTarget = e.target;
    return;
  }

  if (editorCancelFn) editorCancelFn();

  const split = e.target._split;
  if (split) {
    activateFrameSide(e.target._frameSide || null);
    selectedImpost = split;
    selectedSection = null;
    dragging = split;
    dragGuide = null;
    const p = svgPoint(e);
    dragStart = (split.kind === 'split-v') ? p.x : p.y;
    dragOrigin = (split.kind === 'split-v')
      ? split.impost.x1
      : split.impost.y1;
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    render();
    return;
  }

  const leaf = e.target._leaf;
  if (leaf) {
    activateFrameSide(e.target._frameSide || null);
    selectedSection = leaf;
    selectedImpost = null;
    render();
    return;
  }

  selectedSection = null;
  selectedImpost = null;
  render();
});

svg.addEventListener('pointermove', (e) => {
  if (testMode && testDrag) {
    const p = svgPoint(e);
    const off = getTestOffset(testDrag.key);
    off.dx = testDrag.dx0 + (p.x - testDrag.startX);
    off.dy = testDrag.dy0 + (p.y - testDrag.startY);
    render();
    return;
  }

  if (previewMode) return;
  if (!dragging) return;

  const p = svgPoint(e);
  const cur = (dragging.kind === 'split-v') ? p.x : p.y;
  const delta = cur - dragStart;

  const isV = dragging.kind === 'split-v';
  const lo = isV
    ? dragging.innerX1 + minimumNodeSpan(dragging.a, 'x')
    : dragging.innerY1 + minimumNodeSpan(dragging.a, 'y');
  const hi = isV
    ? dragging.innerX2 - minimumNodeSpan(dragging.b, 'x') - T_PROFILE
    : dragging.innerY2 - minimumNodeSpan(dragging.b, 'y') - T_PROFILE;

  let minImpStart = lo;
  let maxImpStart = hi;
  const currentRange = dragging.impost;
  const currentCenter = isV
    ? (currentRange.x1 + currentRange.x2) / 2
    : (currentRange.y1 + currentRange.y2) / 2;

  // Ограничиваем профиль ближайшими импостами того же направления,
  // если их рабочие участки пересекаются.
  walkImposts(root, split => {
    if (!split || split === dragging || split.kind !== dragging.kind) return;
    const other = split.impost;
    const overlap = isV
      ? Math.min(currentRange.y2, other.y2) - Math.max(currentRange.y1, other.y1)
      : Math.min(currentRange.x2, other.x2) - Math.max(currentRange.x1, other.x1);
    if (overlap <= 0) return;
    const center = isV ? (other.x1 + other.x2) / 2 : (other.y1 + other.y2) / 2;
    if (center < currentCenter) {
      minImpStart = Math.max(minImpStart, center + T_PROFILE / 2 + MIN_SECTION);
    } else if (center > currentCenter) {
      maxImpStart = Math.min(maxImpStart, center - T_PROFILE * 1.5 - MIN_SECTION);
    }
  });
  if (maxImpStart < minImpStart) maxImpStart = minImpStart;

  let newImpStart = Math.max(minImpStart, Math.min(maxImpStart, dragOrigin + delta));

  // SNAP
  const snapThreshold = _hitPadMm * 0.7;
  let bestSnap = null;
  let bestDist = snapThreshold;
  const leftExt = sideFrames.left ? sideFrames.left.W : 0;
  const mainW = projects[activeProjectIdx].W;
  const offsetX = side => side === 'left' ? leftExt - sideFrames.left.W
    : side === 'right' ? leftExt + mainW : leftExt;
  const currentOffsetX = offsetX(editingSide);
  const newCenter = newImpStart + (isV ? T_PROFILE / 2 + currentOffsetX : T_PROFILE / 2);

  const frameTrees = [
    { side: null, tree: projects[activeProjectIdx].root },
    { side: 'left', tree: sideFrames.left && sideFrames.left.root },
    { side: 'right', tree: sideFrames.right && sideFrames.right.root }
  ];
  for (const frame of frameTrees) {
    if (!frame.tree) continue;
    walkImposts(frame.tree, split => {
      if (!split || split === dragging || split.kind !== dragging.kind) return;
      const otherCenter = isV
        ? (split.impost.x1 + split.impost.x2) / 2 + offsetX(frame.side)
        : (split.impost.y1 + split.impost.y2) / 2;
      const dist = Math.abs(otherCenter - newCenter);
      if (dist < bestDist) {
        bestDist = dist;
        bestSnap = otherCenter;
      }
    });
  }

  if (bestSnap !== null) {
    const snappedStart = bestSnap - T_PROFILE / 2 - (isV ? currentOffsetX : 0);
    if (snappedStart >= minImpStart && snappedStart <= maxImpStart) {
      newImpStart = snappedStart;
    } else {
      bestSnap = null;
    }
  }

  if (bestSnap !== null) {
    dragGuide = {
      axis: isV ? 'x' : 'y',
      coord: bestSnap - (isV ? currentOffsetX : 0)
    };
  } else {
    dragGuide = null;
  }

  if (isV) {
    dragging.impost.x1 = newImpStart;
    dragging.impost.x2 = newImpStart + T_PROFILE;
  } else {
    dragging.impost.y1 = newImpStart;
    dragging.impost.y2 = newImpStart + T_PROFILE;
  }

  relayout(dragging);
  render();
});

svg.addEventListener('pointerup', (e) => {
  if (testMode && testDrag) {
    try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
    testDrag = null;
    return;
  }

  if (previewMode) return;

  if (_dimPressTarget) {
    const t = _dimPressTarget;
    _dimPressTarget = null;
    if (e.target === t && t._dimTapHandler) {
      t._dimTapHandler();
    }
    return;
  }

  if (e.target._equalizeAxis) {
    e.stopPropagation();
    activateFrameSide(e.target._frameSide || null);
    equalizeAllSections(e.target._equalizeAxis);
    return;
  }

  if (dragging) {
    try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
    dragging = null;
    dragGuide = null;
    render();
  }
});

svg.addEventListener('pointercancel', () => {
  _dimPressTarget = null;
  if (testMode && testDrag) {
    testDrag = null;
    return;
  }
  if (previewMode) return;
  dragging = null;
  dragGuide = null;
  render();
});

