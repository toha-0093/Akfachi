// ============================================================
// 4. ДЕРЕВО
// ============================================================
let _nextLeafId = 1;

function walkLeaves(node, fn) {
  if (!node) return;
  if (node.kind === 'leaf') {
    fn(node);
    if (node.subtree) walkLeaves(node.subtree, fn);
    return;
  }
  walkLeaves(node.a, fn);
  walkLeaves(node.b, fn);
}
function walkImposts(node, fn) {
  if (!node) return;
  if (node.kind === 'leaf') {
    if (node.subtree) walkImposts(node.subtree, fn);
    return;
  }
  fn(node);
  walkImposts(node.a, fn);
  walkImposts(node.b, fn);
}
function findParent(node, target) {
  if (!node) return null;
  if (node.kind === 'leaf') {
    if (node.subtree) {
      if (node.subtree === target) return { kind: 'subtree', parent: node };
      return findParent(node.subtree, target);
    }
    return null;
  }
  if (node.a === target || node.b === target) return { kind: 'split', parent: node };
  return findParent(node.a, target) || findParent(node.b, target);
}
function replaceNode(oldNode, newNode) {
  const info = findParent(root, oldNode);
  if (!info) { root = newNode; return; }
  if (info.kind === 'split') {
    const p = info.parent;
    if (p.a === oldNode) p.a = newNode; else p.b = newNode;
  } else {
    info.parent.subtree = newNode;
  }
}
function subtreeContains(node, leaf) {
  if (!node) return false;
  if (node === leaf) return true;
  if (node.kind === 'leaf') {
    return node.subtree ? subtreeContains(node.subtree, leaf) : false;
  }
  return subtreeContains(node.a, leaf) || subtreeContains(node.b, leaf);
}

function countCols(node) {
  if (!node) return 0;
  if (node.kind === 'leaf') return 1;
  if (node.kind === 'split-h') return countCols(node.a);
  return countCols(node.a) + countCols(node.b);
}
function countRows(node) {
  if (!node) return 0;
  if (node.kind === 'leaf') return 1;
  if (node.kind === 'split-v') return countRows(node.a);
  return countRows(node.a) + countRows(node.b);
}

function findRightSplitForAxis(node, leaf, axis) {
  if (!node) return null;
  if (node.kind === 'leaf') {
    if (node.subtree) return findRightSplitForAxis(node.subtree, leaf, axis);
    return null;
  }
  const inA = subtreeContains(node.a, leaf);
  const inB = subtreeContains(node.b, leaf);
  if (!inA && !inB) return null;
  const deeper = findRightSplitForAxis(inA ? node.a : node.b, leaf, axis);
  if (deeper) return deeper;
  if (node.kind === axis && inA) return node;
  return null;
}
function findLeftSplitForAxis(node, leaf, axis) {
  if (!node) return null;
  if (node.kind === 'leaf') {
    if (node.subtree) return findLeftSplitForAxis(node.subtree, leaf, axis);
    return null;
  }
  const inA = subtreeContains(node.a, leaf);
  const inB = subtreeContains(node.b, leaf);
  if (!inA && !inB) return null;
  const deeper = findLeftSplitForAxis(inA ? node.a : node.b, leaf, axis);
  if (deeper) return deeper;
  if (node.kind === axis && inB) return node;
  return null;
}
function findEditableSplit(leaf, axis) {
  const rightSplit = findRightSplitForAxis(root, leaf, axis);
  if (rightSplit) return { split: rightSplit, side: 'a' };
  const leftSplit = findLeftSplitForAxis(root, leaf, axis);
  if (leftSplit) return { split: leftSplit, side: 'b' };
  return null;
}

function makeLeaf(x1, y1, x2, y2) {
  return {
    _id: _nextLeafId++,
    x1, y1, x2, y2,
    innerX1: x1, innerY1: y1, innerX2: x2, innerY2: y2,
    kind: 'leaf',
    isSash: false,
    handleSide: null,
    subtree: null,
    inSash: false,
    material: 'glass'
  };
}

function minimumNodeSpan(node, axis) {
  if (!node) return MIN_SECTION;
  if (node.kind === 'leaf') {
    if (node.isSash) {
      if (!node.subtree) return MIN_SECTION_FOR_SASH;
      return Math.max(
        MIN_SECTION_FOR_SASH,
        minimumNodeSpan(node.subtree, axis) + 2 * Z_PROFILE
      );
    }
    return node.subtree ? minimumNodeSpan(node.subtree, axis) : MIN_SECTION;
  }

  const splitAlongAxis = (axis === 'x' && node.kind === 'split-v') ||
    (axis === 'y' && node.kind === 'split-h');
  if (splitAlongAxis) {
    return minimumNodeSpan(node.a, axis) + T_PROFILE + minimumNodeSpan(node.b, axis);
  }
  return Math.max(minimumNodeSpan(node.a, axis), minimumNodeSpan(node.b, axis));
}

function relayout(node) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash && node.subtree) {
      const r = getSashRect(node);
      const px1 = r.x1 + Z_PROFILE;
      const py1 = r.y1 + Z_PROFILE;
      const px2 = r.x2 - Z_PROFILE;
      const py2 = r.y2 - Z_PROFILE;

      const st = node.subtree;
      st.x1 = px1; st.y1 = py1;
      st.x2 = px2; st.y2 = py2;
      st.innerX1 = px1; st.innerY1 = py1;
      st.innerX2 = px2; st.innerY2 = py2;
      st.inSash = true;

      relayout(st);
    }
    return;
  }

  if (node.kind === 'split-v') {
    node.impost.y1 = node.innerY1;
    node.impost.y2 = node.innerY2;

    node.a.x1 = node.x1; node.a.y1 = node.y1;
    node.a.x2 = node.impost.x1; node.a.y2 = node.y2;
    node.b.x1 = node.impost.x2; node.b.y1 = node.y1;
    node.b.x2 = node.x2; node.b.y2 = node.y2;

    node.a.innerX1 = node.innerX1;
    node.a.innerY1 = node.innerY1;
    node.a.innerX2 = node.impost.x1;
    node.a.innerY2 = node.innerY2;

    node.b.innerX1 = node.impost.x2;
    node.b.innerY1 = node.innerY1;
    node.b.innerX2 = node.innerX2;
    node.b.innerY2 = node.innerY2;
  } else {
    node.impost.x1 = node.innerX1;
    node.impost.x2 = node.innerX2;

    node.a.x1 = node.x1; node.a.y1 = node.y1;
    node.a.x2 = node.x2; node.a.y2 = node.impost.y1;
    node.b.x1 = node.x1; node.b.y1 = node.impost.y2;
    node.b.x2 = node.x2; node.b.y2 = node.y2;

    node.a.innerX1 = node.innerX1;
    node.a.innerY1 = node.innerY1;
    node.a.innerX2 = node.innerX2;
    node.a.innerY2 = node.impost.y1;

    node.b.innerX1 = node.innerX1;
    node.b.innerY1 = node.impost.y2;
    node.b.innerX2 = node.innerX2;
    node.b.innerY2 = node.innerY2;
  }

  node.a.inSash = node.inSash;
  node.b.inSash = node.inSash;

  relayout(node.a);
  relayout(node.b);
}

function initTree() {
  root = makeLeaf(0, 0, W, H);
  root.innerX1 = L_PROFILE;
  root.innerY1 = L_PROFILE;
  root.innerX2 = W - L_PROFILE;
  root.innerY2 = H - L_PROFILE;
  root.inSash = false;
  selectedSection = null;
  selectedImpost  = null;
  dragging        = null;
  relayout(root);
}

function makeFrameRoot(width, height) {
  const frameRoot = makeLeaf(0, 0, width, height);
  frameRoot.innerX1 = L_PROFILE;
  frameRoot.innerY1 = L_PROFILE;
  frameRoot.innerX2 = width - L_PROFILE;
  frameRoot.innerY2 = height - L_PROFILE;
  frameRoot.inSash = false;
  return frameRoot;
}

function rescaleTree(oldW, oldH, newW, newH) {
  const axis = (newW !== oldW) ? 'split-v' : 'split-h';

  root.x1 = 0; root.y1 = 0;
  root.x2 = newW; root.y2 = newH;
  root.innerX1 = L_PROFILE; root.innerY1 = L_PROFILE;
  root.innerX2 = newW - L_PROFILE; root.innerY2 = newH - L_PROFILE;

  relayout(root);
  equalizeWalk(root, axis);
  relayout(root);
}

function equalizeWalk(node, axis) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash && node.subtree) {
      const r = getSashRect(node);
      const st = node.subtree;
      st.x1 = r.x1 + Z_PROFILE;
      st.y1 = r.y1 + Z_PROFILE;
      st.x2 = r.x2 - Z_PROFILE;
      st.y2 = r.y2 - Z_PROFILE;
      st.innerX1 = st.x1;
      st.innerY1 = st.y1;
      st.innerX2 = st.x2;
      st.innerY2 = st.y2;
      equalizeWalk(st, axis);
    }
    return;
  }

  if (node.kind === axis) {
    const N  = (node.kind === 'split-v') ? countCols(node) : countRows(node);
    const Na = (node.kind === 'split-v') ? countCols(node.a) : countRows(node.a);
    const span = (node.kind === 'split-v')
      ? node.innerX2 - node.innerX1
      : node.innerY2 - node.innerY1;
    const s = (span - (N - 1) * T_PROFILE) / N;
    const lenA = Na * s + (Na - 1) * T_PROFILE;

    if (node.kind === 'split-v') {
      node.impost.x1 = node.innerX1 + lenA;
      node.impost.x2 = node.impost.x1 + T_PROFILE;
    } else {
      node.impost.y1 = node.innerY1 + lenA;
      node.impost.y2 = node.impost.y1 + T_PROFILE;
    }
  }

  if (node.kind === 'split-v') {
    node.a.innerX1 = node.innerX1;
    node.a.innerX2 = node.impost.x1;
    node.b.innerX1 = node.impost.x2;
    node.b.innerX2 = node.innerX2;
    node.a.innerY1 = node.innerY1;
    node.a.innerY2 = node.innerY2;
    node.b.innerY1 = node.innerY1;
    node.b.innerY2 = node.innerY2;
  } else {
    node.a.innerX1 = node.innerX1;
    node.a.innerX2 = node.innerX2;
    node.b.innerX1 = node.innerX1;
    node.b.innerX2 = node.innerX2;
    node.a.innerY1 = node.innerY1;
    node.a.innerY2 = node.impost.y1;
    node.b.innerY1 = node.impost.y2;
    node.b.innerY2 = node.innerY2;
  }

  equalizeWalk(node.a, axis);
  equalizeWalk(node.b, axis);
}

