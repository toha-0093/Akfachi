// ============================================================
// 7. ОПЕРАЦИИ
// ============================================================
const SASH_CYCLE = [null, 'left', 'top', 'right', 'bottom'];

let _nextSplitId = 1;

function splitLeaf(target, axis) {
  if (target.kind === 'leaf' && target.isSash) {
    if (!target.subtree) {
      const r = getSashRect(target);
      const sub = makeLeaf(
        r.x1 + Z_PROFILE, r.y1 + Z_PROFILE,
        r.x2 - Z_PROFILE, r.y2 - Z_PROFILE
      );
      sub.inSash = true;
      sub.material = target.material || 'glass';
      target.subtree = sub;
    }
    return splitLeaf(target.subtree, axis);
  }

  const w = target.innerX2 - target.innerX1;
  const h = target.innerY2 - target.innerY1;
  if (axis === 'v' && w < MIN_SECTION_FOR_SPLIT) return false;
  if (axis === 'h' && h < MIN_SECTION_FOR_SPLIT) return false;

  let split;
  if (axis === 'v') {
    const span = w;
    const s = (span - T_PROFILE) / 2;
    const ix1 = target.innerX1 + s;
    const ix2 = ix1 + T_PROFILE;

    split = {
      _splitId: _nextSplitId++,
      x1: target.x1, y1: target.y1, x2: target.x2, y2: target.y2,
      innerX1: target.innerX1, innerY1: target.innerY1,
      innerX2: target.innerX2, innerY2: target.innerY2,
      inSash: target.inSash,
      kind: 'split-v',
      impost: { x1: ix1, y1: target.innerY1, x2: ix2, y2: target.innerY2 },
      a: makeLeaf(target.x1, target.y1, ix1, target.y2),
      b: makeLeaf(ix2, target.y1, target.x2, target.y2)
    };
  } else {
    const span = h;
    const s = (span - T_PROFILE) / 2;
    const iy1 = target.innerY1 + s;
    const iy2 = iy1 + T_PROFILE;

    split = {
      _splitId: _nextSplitId++,
      x1: target.x1, y1: target.y1, x2: target.x2, y2: target.y2,
      innerX1: target.innerX1, innerY1: target.innerY1,
      innerX2: target.innerX2, innerY2: target.innerY2,
      inSash: target.inSash,
      kind: 'split-h',
      impost: { x1: target.innerX1, y1: iy1, x2: target.innerX2, y2: iy2 },
      a: makeLeaf(target.x1, target.y1, target.x2, iy1),
      b: makeLeaf(target.x1, iy2, target.x2, target.y2)
    };
  }

  split.a.inSash = split.inSash;
  split.b.inSash = split.inSash;

  if (target.material) {
    split.a.material = target.material;
    split.b.material = target.material;
  }

  replaceNode(target, split);
  relayout(root);
  return split;
}

function isSimpleLeafNode(node) {
  if (!node) return true;
  if (node.kind !== 'leaf') return false;
  if (node.isSash) return false;
  if (node.subtree) return false;
  return true;
}

function isPlainLeaf(node) {
  return !!node && node.kind === 'leaf' && !node.isSash && !node.subtree;
}

function expandNodeTo(node, target) {
  if (node.kind === 'split-v' || node.kind === 'split-h') {
    const isV = node.kind === 'split-v';
    const oldInner1 = isV ? node.innerX1 : node.innerY1;
    const oldInner2 = isV ? node.innerX2 : node.innerY2;
    const oldSpan = oldInner2 - oldInner1;
    const oldImp1 = isV ? node.impost.x1 : node.impost.y1;
    const oldImp2 = isV ? node.impost.x2 : node.impost.y2;

    const newInner1 = isV ? target.innerX1 : target.innerY1;
    const newInner2 = isV ? target.innerX2 : target.innerY2;
    const newSpan = newInner2 - newInner1;

    if (oldSpan > 0 && newSpan > 0) {
      const oldCenter = (oldImp1 + oldImp2) / 2;
      let ratio = (oldCenter - oldInner1) / oldSpan;
      ratio = Math.max(0.1, Math.min(0.9, ratio));

      const halfT = (oldImp2 - oldImp1) / 2;
      const minCenter = newInner1 + halfT + MIN_SECTION;
      const maxCenter = newInner2 - halfT - MIN_SECTION;
      let newCenter = newInner1 + ratio * newSpan;
      newCenter = Math.max(minCenter, Math.min(maxCenter, newCenter));

      if (isV) {
        node.impost.x1 = newCenter - halfT;
        node.impost.x2 = newCenter + halfT;
      } else {
        node.impost.y1 = newCenter - halfT;
        node.impost.y2 = newCenter + halfT;
      }
    }
  }

  node.x1 = target.x1;
  node.y1 = target.y1;
  node.x2 = target.x2;
  node.y2 = target.y2;
  node.innerX1 = target.innerX1;
  node.innerY1 = target.innerY1;
  node.innerX2 = target.innerX2;
  node.innerY2 = target.innerY2;
  node.inSash = target.inSash;
}

function flattenLinear(node, axisKind) {
  if (!node) return null;
  if (node.kind === 'leaf') return [node];
  if (node.kind !== axisKind) return null;
  const left = flattenLinear(node.a, axisKind);
  const right = flattenLinear(node.b, axisKind);
  if (!left || !right) return null;
  return [...left, ...right];
}

function tryMergeComplexSplit(split) {
  const axisKind = split.kind;
  if (axisKind !== 'split-v' && axisKind !== 'split-h') return null;

  const aList = flattenLinear(split.a, axisKind);
  const bList = flattenLinear(split.b, axisKind);
  if (!aList || !bList) return null;
  if (aList.length < 1 || bList.length < 1) return null;

  const lastA = aList[aList.length - 1];
  const firstB = bList[0];

  if (!isPlainLeaf(lastA) || !isPlainLeaf(firstB)) return null;

  const merged = makeLeaf(
    lastA.x1, lastA.y1, firstB.x2, firstB.y2
  );
  if (axisKind === 'split-v') {
    merged.innerX1 = lastA.innerX1;
    merged.innerX2 = firstB.innerX2;
    merged.innerY1 = split.innerY1;
    merged.innerY2 = split.innerY2;
  } else {
    merged.innerX1 = split.innerX1;
    merged.innerX2 = split.innerX2;
    merged.innerY1 = lastA.innerY1;
    merged.innerY2 = firstB.innerY2;
  }
  merged.material = lastA.material || firstB.material || 'glass';
  merged.inSash = split.inSash;

  const newLeaves = [
    ...aList.slice(0, -1),
    merged,
    ...bList.slice(1)
  ];

  const imposts = [];
  if (axisKind === 'split-v') {
    for (let i = 0; i < newLeaves.length - 1; i++) {
      imposts.push({
        x1: newLeaves[i].innerX2,
        x2: newLeaves[i + 1].innerX1
      });
    }
  } else {
    for (let i = 0; i < newLeaves.length - 1; i++) {
      imposts.push({
        y1: newLeaves[i].innerY2,
        y2: newLeaves[i + 1].innerY1
      });
    }
  }

  return buildLinearTree(newLeaves, imposts, axisKind, split);
}

function buildLinearTree(leaves, imposts, axisKind, template) {
  if (leaves.length === 1) {
    return leaves[0];
  }

  const first = leaves[0];
  const rest = leaves.slice(1);
  const restImposts = imposts.slice(1);

  const split = {
    _splitId: _nextSplitId++,
    kind: axisKind,
    x1: template.x1, y1: template.y1, x2: template.x2, y2: template.y2,
    innerX1: template.innerX1, innerY1: template.innerY1,
    innerX2: template.innerX2, innerY2: template.innerY2,
    inSash: template.inSash,
    a: first,
    b: null,
    impost: null
  };

  if (axisKind === 'split-v') {
    split.impost = {
      x1: imposts[0].x1, y1: template.innerY1,
      x2: imposts[0].x2, y2: template.innerY2
    };
  } else {
    split.impost = {
      x1: template.innerX1, y1: imposts[0].y1,
      x2: template.innerX2, y2: imposts[0].y2
    };
  }

  const bTemplate = {
    x1: template.x1, y1: template.y1, x2: template.x2, y2: template.y2,
    innerX1: template.innerX1, innerY1: template.innerY1,
    innerX2: template.innerX2, innerY2: template.innerY2,
    inSash: template.inSash
  };
  if (axisKind === 'split-v') {
    bTemplate.innerX1 = imposts[0].x2;
  } else {
    bTemplate.innerY1 = imposts[0].y2;
  }

  split.b = buildLinearTree(rest, restImposts, axisKind, bTemplate);

  return split;
}

function removeSplit(split) {
  if (!split) return null;

  const info = findParent(root, split);
  if (!info && root !== split) {
    console.warn('removeSplit: узел не найден в дереве — игнорирую');
    return null;
  }

  const aSimple = isSimpleLeafNode(split.a);
  const bSimple = isSimpleLeafNode(split.b);

  if (aSimple && bSimple) {
    const replacement = makeLeaf(split.x1, split.y1, split.x2, split.y2);
    replacement.innerX1 = split.innerX1;
    replacement.innerY1 = split.innerY1;
    replacement.innerX2 = split.innerX2;
    replacement.innerY2 = split.innerY2;
    replacement.inSash = split.inSash;
    replaceNode(split, replacement);
    relayout(root);
    return replacement;
  }

  if (aSimple && !bSimple) {
    const repl = split.b;
    expandNodeTo(repl, split);
    replaceNode(split, repl);
    relayout(root);
    return repl;
  }
  if (!aSimple && bSimple) {
    const repl = split.a;
    expandNodeTo(repl, split);
    replaceNode(split, repl);
    relayout(root);
    return repl;
  }

  const merged = tryMergeComplexSplit(split);
  if (merged) {
    replaceNode(split, merged);
    relayout(root);
    return merged;
  }

  console.warn('removeSplit: не удалось удалить (слишком сложная структура)');
  return null;
}

function applyImpostCenter(split, axis, newCenter) {
  if (!split || !split.impost) return;
  const isX = axis === 'x';
  const inner1 = isX ? split.innerX1 : split.innerY1;
  const inner2 = isX ? split.innerX2 : split.innerY2;
  const imp1 = isX ? split.impost.x1 : split.impost.y1;
  const imp2 = isX ? split.impost.x2 : split.impost.y2;
  const halfT = (imp2 - imp1) / 2;
  const spanAxis = isX ? 'x' : 'y';
  const minCenter = inner1 + minimumNodeSpan(split.a, spanAxis) + halfT;
  const maxCenter = inner2 - minimumNodeSpan(split.b, spanAxis) - halfT;
  const clamped = Math.max(minCenter, Math.min(maxCenter, newCenter));

  if (isX) {
    split.impost.x1 = clamped - halfT;
    split.impost.x2 = clamped + halfT;
  } else {
    split.impost.y1 = clamped - halfT;
    split.impost.y2 = clamped + halfT;
  }
}

function cycleSash(leaf) {
  if (!leaf.isSash) {
    leaf.isSash = true;
    leaf.handleSide = 'left';
    if (!leaf.subtree) {
      const r = getSashRect(leaf);
      const panel = makeLeaf(
        r.x1 + Z_PROFILE, r.y1 + Z_PROFILE,
        r.x2 - Z_PROFILE, r.y2 - Z_PROFILE
      );
      panel.inSash = true;
      panel.material = leaf.material || 'glass';
      leaf.subtree = panel;
    }
  } else {
    const idx = SASH_CYCLE.indexOf(leaf.handleSide);
    const next = SASH_CYCLE[(idx + 1) % SASH_CYCLE.length];
    if (next === null) {
      leaf.isSash = false;
      leaf.handleSide = null;
      leaf.subtree = null;
    } else {
      leaf.handleSide = next;
    }
  }
  relayout(root);
}

function equalizeAllSections(axis) {
  const msg = (axis === 'split-v')
    ? 'Уравнять все секции по ширине?'
    : 'Уравнять все секции по высоте?';
  showConfirm(msg, () => {
    equalizeWalk(root, axis);
    relayout(root);
    render();
  });
}

// ============================================================
// МЕТРАЖ, ПЛОЩАДЬ, ФУРНИТУРА, РЕЗИНА
// ============================================================
function stopLengthOnRect(w, h) {
  if (w <= 0 || h <= 0) return 0;
  let len = 2 * w;
  const vh = h - 2 * STOP;
  if (vh > 0) len += 2 * vh;
  return len;
}

function glassAreaOnRect(w, h) {
  const gw = w - 2 * GLASS_GAP;
  const gh = h - 2 * GLASS_GAP;
  if (gw <= 0 || gh <= 0) return 0;
  return gw * gh;
}

function rubberLengthOnRect(w, h) {
  const innerW = w - 2 * STOP;
  const innerH = h - 2 * STOP;
  if (innerW <= 0 || innerH <= 0) return 0;
  return 2 * (innerW + innerH);
}

function perimeterOnRect(w, h) {
  if (w <= 0 || h <= 0) return 0;
  return 2 * (w + h);
}

function countHardware() {
  let sashCount = 0;
  let impostCount = 0;

  walkLeaves(root, leaf => {
    if (leaf.isSash) sashCount++;
  });
  walkImposts(root, () => { impostCount++; });

  const elbows = 4 + 4 * sashCount;
  const impostConn = 2 * impostCount;
  const screws = 6 * elbows + 6 * impostConn;

  return { elbows, impostConn, screws };
}

function walkLeavesAll(node, fn) {
  if (!node) return;
  if (node.kind === 'leaf') {
    fn(node);
    if (node.subtree) walkLeavesAll(node.subtree, fn);
    return;
  }
  walkLeavesAll(node.a, fn);
  walkLeavesAll(node.b, fn);
}

function calcRubberB() {
  let total = 0;

  walkLeavesAll(root, leaf => {
    const w = leaf.innerX2 - leaf.innerX1;
    const h = leaf.innerY2 - leaf.innerY1;
    total += perimeterOnRect(w, h);

    if (leaf.isSash) {
      const r = getSashRect(leaf);
      total += perimeterOnRect(r.x2 - r.x1, r.y2 - r.y1);
    }
  });

  return total;
}

function metricsWalk(node, acc) {
  if (!node) return;

  if (node.kind === 'leaf') {
    if (node.isSash) {
      const r = getSashRect(node);
      const sw = r.x2 - r.x1;
      const sh = r.y2 - r.y1;
      if (sw > 0 && sh > 0) acc.sash += 2 * (sw + sh);

      const hasImposts = node.subtree && node.subtree.kind !== 'leaf';
      if (hasImposts) {
        metricsWalk(node.subtree, acc);
      } else {
        const iw = (r.x2 - Z_PROFILE) - (r.x1 + Z_PROFILE);
        const ih = (r.y2 - Z_PROFILE) - (r.y1 + Z_PROFILE);
        acc.stop   += stopLengthOnRect(iw, ih);
        acc.rubber += rubberLengthOnRect(iw, ih);
        const material = (node.subtree && node.subtree.material) || node.material || 'glass';
        const a = glassAreaOnRect(iw, ih);
        if (material === 'sandwich') acc.sandwich += a;
        else                          acc.glass    += a;
      }
      return;
    }

    const w = node.innerX2 - node.innerX1;
    const h = node.innerY2 - node.innerY1;
    acc.stop   += stopLengthOnRect(w, h);
    acc.rubber += rubberLengthOnRect(w, h);
    const a = glassAreaOnRect(w, h);
    if (node.material === 'sandwich') acc.sandwich += a;
    else                              acc.glass    += a;
    return;
  }

  if (node.kind === 'split-v') {
    acc.impost += (node.impost.y2 - node.impost.y1);
  } else {
    acc.impost += (node.impost.x2 - node.impost.x1);
  }

  metricsWalk(node.a, acc);
  metricsWalk(node.b, acc);
}

function calcProfileLengths() {
  const acc = {
    frame: 0, impost: 0, sash: 0, stop: 0,
    glass: 0, sandwich: 0, rubber: 0, area: 0
  };
  acc.frame = 2 * (W + H);
  metricsWalk(root, acc);

  acc.rubberB = calcRubberB();
  acc.hardware = countHardware();

  acc.total = acc.frame + acc.impost + acc.sash + acc.stop;
  acc.area = W * H;
  return acc;
}

function calcProfileLengthsForProject(project) {
  const savedW = W, savedH = H, savedRoot = root;
  W = project.W;
  H = project.H;
  root = project.root;
  try {
    return calcProfileLengths();
  } finally {
    W = savedW;
    H = savedH;
    root = savedRoot;
  }
}

function fmtMeters(mm) {
  return (mm / 1000).toFixed(2) + ' м';
}

function fmtSquareMeters(mm2) {
  const m2 = mm2 / 1_000_000;
  return m2.toFixed(2) + ' м²';
}

function fmtPieces(n) {
  return String(n) + ' шт';
}

