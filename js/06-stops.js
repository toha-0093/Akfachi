// ============================================================
// 6. ШТАПИКИ
// ============================================================
function stopKey(leaf, side) {
  return 'stop:' + leaf._id + ':' + side;
}

function drawOneStop(leaf, side, x1, y1, x2, y2) {
  const off = getTestOffset(stopKey(leaf, side));
  const attrs = {
    x: x1 + off.dx, y: y1 + off.dy,
    width: x2 - x1, height: y2 - y1,
    class: 'stop-piece'
  };
  svg.appendChild(el('rect', attrs));
  if (testMode) {
    svg.appendChild(makeTestHit(x1 + off.dx, y1 + off.dy, x2 - x1, y2 - y1, stopKey(leaf, side)));
  }
}

function drawStopsForLeaf(leaf) {
  const x1 = leaf.innerX1, y1 = leaf.innerY1;
  const x2 = leaf.innerX2, y2 = leaf.innerY2;
  const w = x2 - x1, h = y2 - y1;
  if (w <= 0 || h <= 0) return;

  drawOneStop(leaf, 'top',    x1, y1, x1 + w, y1 + STOP);
  drawOneStop(leaf, 'bottom', x1, y2 - STOP, x1 + w, y2);

  const vy1 = y1 + STOP;
  const vy2 = y2 - STOP;
  const vh = vy2 - vy1;
  if (vh <= 0) return;

  drawOneStop(leaf, 'left',  x1, vy1, x1 + STOP, vy2);
  drawOneStop(leaf, 'right', x2 - STOP, vy1, x2, vy2);
}
