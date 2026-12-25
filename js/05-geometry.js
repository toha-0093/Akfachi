// ============================================================
// 5. ГЕОМЕТРИЯ
// ============================================================
function getInnerRect(leaf) {
  return {
    x1: leaf.innerX1, y1: leaf.innerY1,
    x2: leaf.innerX2, y2: leaf.innerY2
  };
}

function getImpostRect(split) {
  return { ...split.impost };
}

function getSashRect(leaf) {
  const inner = getInnerRect(leaf);
  let dxL, dxR, dyT, dyB;
  const h = leaf.handleSide;

  if (h === 'left') {
    dxL = OVER_HANDLE;
    dxR = OVER_HINGE;
    dyT = dyB = OVER_TB;
  } else if (h === 'right') {
    dxL = OVER_HINGE;
    dxR = OVER_HANDLE;
    dyT = dyB = OVER_TB;
  } else {
    dxL = dxR = dyT = dyB = OVER_ALL;
  }

  return {
    x1: inner.x1 - dxL,
    y1: inner.y1 - dyT,
    x2: inner.x2 + dxR,
    y2: inner.y2 + dyB
  };
}

function subtractIntervals(start, end, blockers) {
  if (!blockers.length) return [[start, end]];
  const sorted = blockers.slice().sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of sorted) {
    if (!merged.length) merged.push([a, b]);
    else {
      const last = merged[merged.length - 1];
      if (a <= last[1]) last[1] = Math.max(last[1], b);
      else merged.push([a, b]);
    }
  }
  const result = [];
  let cursor = start;
  for (const [a, b] of merged) {
    if (b <= start) continue;
    if (a >= end) break;
    if (a > cursor) result.push([cursor, Math.min(a, end)]);
    cursor = Math.max(cursor, b);
    if (cursor >= end) break;
  }
  if (cursor < end) result.push([cursor, end]);
  return result;
}
