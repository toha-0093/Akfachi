// ============================================================
// 9. КНОПКИ
// ============================================================
function updateButtons() {
  const btnQuantity = document.getElementById('btnQuantity');
  const btnQuantityDown = document.getElementById('btnQuantityDown');
  const btnQuantityUp = document.getElementById('btnQuantityUp');
  if (btnQuantity) {
    const quantity = Math.max(1, Math.floor(Number(projects[activeProjectIdx]?.quantity) || 1));
    btnQuantity.value = quantity;
    const quantityDisabled = previewMode || testMode;
    btnQuantity.disabled = quantityDisabled;
    if (btnQuantityDown) btnQuantityDown.disabled = quantityDisabled || quantity <= 1;
    if (btnQuantityUp) btnQuantityUp.disabled = quantityDisabled || quantity >= 9999;
  }

  if (previewMode || testMode) {
    btnAddV.disabled = true;
    btnAddH.disabled = true;
    btnSash.disabled = true;
    btnDel.disabled  = true;
    btnReset.disabled = true;
    btnSandwich.disabled = true;
    btnAddWin.disabled = true;
    btnDelWin.disabled = true;
  } else {
    const leaf = selectedSection;
    const hasSection = !!leaf;
    const hasImpost  = !!selectedImpost;

    const sectionW = hasSection ? (leaf.innerX2 - leaf.innerX1) : 0;
    const sectionH = hasSection ? (leaf.innerY2 - leaf.innerY1) : 0;

    const isPlainSection = hasSection && leaf.subtree == null;
    const isSashLeaf     = hasSection && leaf.isSash && leaf.subtree != null;

    const canSplitV = isPlainSection && sectionW >= MIN_SECTION_FOR_SPLIT;
    const canSplitH = isPlainSection && sectionH >= MIN_SECTION_FOR_SPLIT;

    const canSash = isSashLeaf ||
      (isPlainSection &&
       sectionW >= MIN_SECTION_FOR_SASH && sectionH >= MIN_SECTION_FOR_SASH);

    btnAddV.disabled = !canSplitV;
    btnAddH.disabled = !canSplitH;
    btnSash.disabled = !canSash;
    btnDel.disabled  = !(hasImpost || (hasSection && leaf.isSash));
    btnReset.disabled = false;
    btnSandwich.disabled = !isPlainSection;

    btnAddWin.disabled = false;
    btnDelWin.disabled = (projects.length <= 1);
  }

  btnPreview.classList.toggle('active', previewMode);
  btnTest.classList.toggle('active', testMode);

  updateSandwichIcon();
}

function updateSandwichIcon() {
  const fill = document.getElementById('btnSandwichFill');
  if (!fill) return;
  const leaf = selectedSection;
  const isSandwich = leaf && leaf.material === 'sandwich';
  if (isSandwich) {
    fill.setAttribute('fill', '#ffffff');
    fill.setAttribute('fill-opacity', '1');
  } else {
    fill.setAttribute('fill', '#a8c8e0');
    fill.setAttribute('fill-opacity', '0.55');
  }
}

btnAddV.addEventListener('click', () => {
  if (previewMode || testMode) return;
  if (!selectedSection) return;
  if (selectedSection.subtree) return;
  const split = splitLeaf(selectedSection, 'v');
  if (split) {
    selectedSection = null;
    selectedImpost = split;
    render();
  }
});

btnAddH.addEventListener('click', () => {
  if (previewMode || testMode) return;
  if (!selectedSection) return;
  if (selectedSection.subtree) return;
  const split = splitLeaf(selectedSection, 'h');
  if (split) {
    selectedSection = null;
    selectedImpost = split;
    render();
  }
});

btnSash.addEventListener('click', () => {
  if (previewMode || testMode) return;
  if (!selectedSection) return;
  cycleSash(selectedSection);
  render();
});

btnDel.addEventListener('click', () => {
  if (previewMode || testMode) return;

  if (selectedImpost) {
    const replacement = removeSplit(selectedImpost);
    if (replacement) {
      selectedImpost = null;
      selectedSection = (replacement.kind === 'leaf') ? replacement : null;
    }
    render();
    return;
  }

  if (selectedSection && selectedSection.isSash) {
    selectedSection.isSash = false;
    selectedSection.handleSide = null;
    selectedSection.subtree = null;
    relayout(root);
    render();
  }
});

btnReset.addEventListener('click', () => {
  if (previewMode || testMode) return;
  showConfirm('Сбросить окно?', () => {
    testMode = false;
    testOffsets.clear();
    testDrag = null;

    W = DEFAULT_W;
    H = DEFAULT_H;
    sideFrames = { left: null, right: null };
    editingSide = null;
    initTree();
    render();
  });
});

btnPreview.addEventListener('click', () => {
  if (editorCancelFn) editorCancelFn();
  if (testMode) {
    testMode = false;
    testOffsets.clear();
    testDrag = null;
  }
  previewMode = !previewMode;
  if (previewMode) {
    selectedSection = null;
    selectedImpost = null;
    dragging = null;
  }
  render();
});

btnTest.addEventListener('click', () => {
  if (editorCancelFn) editorCancelFn();
  if (previewMode) previewMode = false;
  testMode = !testMode;
  if (testMode) {
    selectedSection = null;
    selectedImpost = null;
    dragging = null;
  } else {
    testOffsets.clear();
    testDrag = null;
  }
  render();
});

btnSandwich.addEventListener('click', () => {
  if (previewMode || testMode) return;
  if (!selectedSection) return;
  if (selectedSection.subtree) return;

  selectedSection.material =
    (selectedSection.material === 'sandwich') ? 'glass' : 'sandwich';
  render();
});

// ------------------------------------------------------------
// Метраж: переключатель "Текущее" / "Все".
// ------------------------------------------------------------
let metricsTab = 'current';

function aggregateMetricsList(list) {
  const total = {
    frame: 0, impost: 0, sash: 0, stop: 0,
    glass: 0, sandwich: 0, rubber: 0, rubberB: 0,
    area: 0,
    hardware: { elbows: 0, impostConn: 0, screws: 0 }
  };
  for (const m of list) {
    total.frame     += m.frame;
    total.impost    += m.impost;
    total.sash      += m.sash;
    total.stop      += m.stop;
    total.glass     += m.glass;
    total.sandwich  += m.sandwich;
    total.rubber    += m.rubber;
    total.rubberB   += m.rubberB;
    total.area      += (m.area || 0);
    total.hardware.elbows     += m.hardware.elbows;
    total.hardware.impostConn += m.hardware.impostConn;
    total.hardware.screws     += m.hardware.screws;
  }
  return total;
}

function scaleMetricsByQuantity(metrics, quantity) {
  const count = Math.max(1, Math.floor(Number(quantity) || 1));
  const scaled = { ...metrics, hardware: { ...metrics.hardware } };
  for (const key of ['frame', 'impost', 'sash', 'stop', 'glass', 'sandwich', 'rubber', 'rubberB', 'area', 'total']) {
    if (typeof scaled[key] === 'number') scaled[key] *= count;
  }
  for (const key of Object.keys(scaled.hardware)) scaled.hardware[key] *= count;
  return scaled;
}

// Шрифт метража = 15px при базовом 12px, дальше масштабируется
// пропорционально выбранному размеру шрифта размеров.
// Ограничен в диапазоне 12..26px, чтобы не разносило модалку.
function computeMetricsFontPx() {
  const basePx = (typeof getTargetFontPx === 'function')
    ? getTargetFontPx()
    : 12;
  const scaled = 15 * (basePx / 12);
  return Math.max(12, Math.min(26, scaled));
}

function renderMetricsBody() {
  saveActiveProject();

  let m;
  if (metricsTab === 'all') {
    const all = projects.map(p => scaleMetricsByQuantity(calcProfileLengthsForProject(p), p.quantity));
    m = aggregateMetricsList(all);
  } else {
    m = scaleMetricsByQuantity(calcProfileLengths(), projects[activeProjectIdx]?.quantity);
  }

  const profileRows = [
    ['Рама (L)',    fmtMeters(m.frame)],
    ['Импосты (T)', fmtMeters(m.impost)],
    ['Створки (Z)', fmtMeters(m.sash)],
    ['Штапики',     fmtMeters(m.stop)]
  ];

  const rubberRows = [
    ['Резина Ю', fmtMeters(m.rubber)],
    ['Резина Б', fmtMeters(m.rubberB)]
  ];

  const areaRows = [
    ['Стекло',  fmtSquareMeters(m.glass)],
    ['Сендвич', fmtSquareMeters(m.sandwich)]
  ];

  const hwRows = [
    ['Ёлки',                 fmtPieces(m.hardware.elbows)],
    ['Соединители импостов', fmtPieces(m.hardware.impostConn)],
    ['Саморезы',             fmtPieces(m.hardware.screws)]
  ];

  let html = '';

  const totalQuantity = metricsTab === 'all'
    ? projects.reduce((sum, p) => sum + Math.max(1, Math.floor(Number(p.quantity) || 1)), 0)
    : Math.max(1, Math.floor(Number(projects[activeProjectIdx]?.quantity) || 1));
  html += '<div class="quantity-hint">Изделий: ' + totalQuantity + ' шт.</div>';

  html += '<table class="metrics-table">';
  html += '<thead><tr><th>Профили</th><th style="text-align:right">Длина</th></tr></thead><tbody>';
  profileRows.forEach(([name, value]) => {
    html += '<tr><td>' + name + '</td><td class="metrics-value">' + value + '</td></tr>';
  });
  html += '</tbody></table>';

  html += '<table class="metrics-table">';
  html += '<thead><tr><th>Уплотнители</th><th style="text-align:right">Длина</th></tr></thead><tbody>';
  rubberRows.forEach(([name, value]) => {
    html += '<tr><td>' + name + '</td><td class="metrics-value">' + value + '</td></tr>';
  });
  html += '</tbody></table>';

  html += '<table class="metrics-table">';
  html += '<thead><tr><th>Заполнение</th><th style="text-align:right">Площадь</th></tr></thead><tbody>';
  areaRows.forEach(([name, value]) => {
    html += '<tr><td>' + name + '</td><td class="metrics-value">' + value + '</td></tr>';
  });
  html += '</tbody></table>';

  html += '<table class="metrics-table">';
  html += '<thead><tr><th>Фурнитура</th><th style="text-align:right">Кол-во</th></tr></thead><tbody>';
  hwRows.forEach(([name, value]) => {
    html += '<tr><td>' + name + '</td><td class="metrics-value">' + value + '</td></tr>';
  });
  html += '</tbody></table>';

  html += '<table class="metrics-table">';
  html += '<thead><tr><th>Изделие</th><th style="text-align:right">Площадь</th></tr></thead><tbody>';
  html += '<tr><td>Площадь изделия</td><td class="metrics-value">' + fmtSquareMeters(m.area || 0) + '</td></tr>';
  html += '</tbody></table>';

  const body = document.getElementById('metricsBody');
  body.innerHTML = html;

  // Шрифт метража масштабируется вместе с настройкой шрифта размеров.
  const fsPx = computeMetricsFontPx();
  body.style.setProperty('--metrics-fs', fsPx + 'px');

  document.getElementById('metricsTabCurrent').classList.toggle('active', metricsTab === 'current');
  document.getElementById('metricsTabAll').classList.toggle('active', metricsTab === 'all');
}

btnMetrics.addEventListener('click', () => {
  renderMetricsBody();
  showMetrics();
});

document.getElementById('metricsTabCurrent').addEventListener('click', () => {
  metricsTab = 'current';
  renderMetricsBody();
});

document.getElementById('metricsTabAll').addEventListener('click', () => {
  metricsTab = 'all';
  renderMetricsBody();
});

// ============================================================
// Панель проектов
// ============================================================
const LONG_PRESS_MS = 400;

function renderProjectsBar() {
  saveActiveProject();

  projectsScroll.innerHTML = '';

  projects.forEach((p, idx) => {
    const item = document.createElement('div');
    item.className = 'project-item' + (idx === activeProjectIdx ? ' active' : '');
    item.dataset.idx = idx;

    const svgEl = document.createElementNS(NS, 'svg');
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    drawPreviewInto(svgEl, p);
    item.appendChild(svgEl);

    const num = document.createElement('div');
    num.className = 'project-num';
    num.textContent = idx + 1;
    item.appendChild(num);

    projectsScroll.appendChild(item);
  });

  requestAnimationFrame(() => {
    updateScrollBounds();
    applyScrollOffset();
  });
}

function updateScrollBounds() {
  const viewportW = projectsBar.clientWidth;
  const contentW = projectsScroll.scrollWidth;
  scrollMinOffset = Math.min(0, viewportW - contentW);
}

function applyScrollOffset() {
  scrollOffset = Math.max(scrollMinOffset, Math.min(0, scrollOffset));
  projectsScroll.style.transform = `translateX(${scrollOffset}px)`;
}

projectsBar.addEventListener('pointerdown', onProjectsPointerDown);

function onProjectsPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;

  const item = e.target.closest('.project-item');

  projDrag = {
    mode: 'idle',
    item,
    startX: e.clientX,
    startY: e.clientY,
    pointerId: e.pointerId,
    scrollStart: scrollOffset,
    longTimer: null,
    moved: false,
    fromIdx: item ? Number(item.dataset.idx) : -1,
    toIdx: item ? Number(item.dataset.idx) : -1,
    step: 0,
    firstLeft: 0
  };

  if (item) {
    projDrag.mode = 'pending';
    projDrag.longTimer = setTimeout(() => {
      projDrag.longTimer = null;
      startProjectDrag();
    }, LONG_PRESS_MS);
  } else {
    projDrag.mode = 'scroll';
    applyScrollOffset();
  }

  try { projectsBar.setPointerCapture(e.pointerId); } catch (_) {}

  projectsBar.addEventListener('pointermove', onProjectsPointerMove);
  projectsBar.addEventListener('pointerup', onProjectsPointerUp);
  projectsBar.addEventListener('pointercancel', onProjectsPointerUp);
}

function startProjectDrag() {
  if (!projDrag || !projDrag.item) return;

  projDrag.mode = 'drag';
  projDrag.item.classList.add('dragging');

  const items = Array.from(projectsScroll.children);
  const firstRect = items[0].getBoundingClientRect();
  const step = items.length > 1
    ? (items[1].getBoundingClientRect().left - firstRect.left)
    : (firstRect.width + 6);

  projDrag.step = step;
  projDrag.firstLeft = firstRect.left;
}

function onProjectsPointerMove(e) {
  if (!projDrag) return;

  const dx = e.clientX - projDrag.startX;
  const dy = e.clientY - projDrag.startY;

  if (projDrag.mode === 'pending') {
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      clearTimeout(projDrag.longTimer);
      projDrag.longTimer = null;
      projDrag.mode = 'scroll';
      projDrag.startX = e.clientX - dx;
    }
    return;
  }

  if (projDrag.mode === 'scroll') {
    projDrag.moved = true;
    scrollOffset = projDrag.scrollStart + dx;
    applyScrollOffset();
    return;
  }

  if (projDrag.mode === 'drag') {
    projDrag.moved = true;
    projDrag.item.style.transform = `translateX(${dx}px)`;

    const pointerRelativeX = e.clientX - projDrag.firstLeft;
    let targetIdx = Math.round(pointerRelativeX / projDrag.step);

    const total = projectsScroll.children.length;
    if (targetIdx < 0) targetIdx = 0;
    if (targetIdx > total - 1) targetIdx = total - 1;

    if (targetIdx !== projDrag.toIdx) {
      projDrag.toIdx = targetIdx;
      updateNeighborShifts();
    }
  }
}

function updateNeighborShifts() {
  const items = Array.from(projectsScroll.children);
  const step = projDrag.step;
  const from = projDrag.fromIdx;
  const to = projDrag.toIdx;

  items.forEach((el, i) => {
    if (el === projDrag.item) return;

    let shift = 0;
    if (to > from) {
      if (i > from && i <= to) shift = -step;
    } else if (to < from) {
      if (i >= to && i < from) shift = step;
    }

    if (shift === 0) {
      el.style.transition = 'transform 0.12s';
      el.style.transform = '';
    } else {
      el.style.transition = 'transform 0.12s';
      el.style.transform = `translateX(${shift}px)`;
    }
  });
}

function onProjectsPointerUp(e) {
  if (!projDrag) return;

  if (projDrag.longTimer) {
    clearTimeout(projDrag.longTimer);
    projDrag.longTimer = null;
  }

  try { projectsBar.releasePointerCapture(projDrag.pointerId); } catch (_) {}
  projectsBar.removeEventListener('pointermove', onProjectsPointerMove);
  projectsBar.removeEventListener('pointerup', onProjectsPointerUp);
  projectsBar.removeEventListener('pointercancel', onProjectsPointerUp);

  const mode = projDrag.mode;
  const item = projDrag.item;
  const fromIdx = projDrag.fromIdx;
  const toIdx = projDrag.toIdx;
  const moved = projDrag.moved;

  if (mode === 'pending' && !moved && item) {
    const idx = fromIdx;
    projDrag = null;

    if (idx !== activeProjectIdx) {
      saveActiveProject();
      loadProject(idx);
      render();
    }
    return;
  }

  if (mode === 'scroll') {
    projDrag = null;
    return;
  }

  if (mode === 'drag') {
    const el = item;
    if (el) {
      el.classList.remove('dragging');
      el.style.transform = '';
      el.style.transition = '';
    }

    Array.from(projectsScroll.children).forEach((ch) => {
      ch.style.transform = '';
      ch.style.transition = '';
    });

    if (fromIdx !== toIdx) {
      const activeProject = projects[activeProjectIdx];
      const [movedItem] = projects.splice(fromIdx, 1);
      projects.splice(toIdx, 0, movedItem);
      activeProjectIdx = projects.indexOf(activeProject);
    }

    projDrag = null;
    render();
    return;
  }

  projDrag = null;
}

btnAddWin.addEventListener('click', () => {
  if (previewMode || testMode) return;
  createNewProject();
});

btnDelWin.addEventListener('click', () => {
  if (previewMode || testMode) return;
  if (projects.length <= 1) return;

  showConfirm('Удалить это окно?', () => {
    saveActiveProject();
    projects.splice(activeProjectIdx, 1);

    if (activeProjectIdx >= projects.length) {
      activeProjectIdx = projects.length - 1;
    }
    loadProject(activeProjectIdx);
    render();
  });
});

btnPrint.addEventListener('click', () => {
  if (previewMode || testMode) return;
  downloadProjectsPdf();
});

async function downloadProjectsPdf() {
  if (editorCancelFn) editorCancelFn();
  saveActiveProject();
  btnPrint.disabled = true;

  try {
    const pageImages = [];
    const createdAt = new Date().toLocaleString('ru-RU', {
      dateStyle: 'short', timeStyle: 'medium'
    });
    for (let i = 0; i < projects.length; i++) {
      const project = projects[i];
      const svgMarkup = prepareSvgForPrintProject(project);
      pageImages.push(await rasterizeProjectPage(svgMarkup, project, i + 1, projects.length, createdAt));
    }
    const pdf = buildRasterPdf(pageImages);
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = makePdfFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (error) {
    console.error('Не удалось создать PDF:', error);
    alert('Не удалось создать PDF. Попробуйте ещё раз.');
  } finally {
    btnPrint.disabled = false;
  }
}

let lastPdfTimestamp = '';
let pdfTimestampSequence = 0;
function makePdfFileName() {
  const stamp = String(Math.floor(Date.now() / 1000));
  pdfTimestampSequence = stamp === lastPdfTimestamp ? pdfTimestampSequence + 1 : 1;
  lastPdfTimestamp = stamp;
  const suffix = pdfTimestampSequence > 1 ? `_${pdfTimestampSequence}` : '';
  return `Окна_${stamp}${suffix}.pdf`;
}

function rasterizeProjectPage(svgMarkup, project, pageNumber, pageCount, createdAt) {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const image = new Image();
    image.onload = () => {
      try {
        const width = 1654, height = 2339;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas недоступен');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#222222';
        ctx.font = '28px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Окно ${pageNumber} из ${pageCount}`, 76, 64);
        const quantity = Math.max(1, Math.floor(Number(project.quantity) || 1));
        ctx.font = '42px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Кол-во: ${quantity} шт.`, width - 76, 66);
        ctx.textAlign = 'left';

        const areaX = 76, areaY = 105, areaW = width - 152, areaH = height - 220;
        const scale = Math.min(areaW / image.naturalWidth, areaH / image.naturalHeight);
        const drawW = image.naturalWidth * scale;
        const drawH = image.naturalHeight * scale;
        ctx.drawImage(image, (width - drawW) / 2, areaY + (areaH - drawH) / 2, drawW, drawH);

        const sideFramesForArea = project.sideFrames || {};
        const areaM2 = (project.W * project.H +
          (sideFramesForArea.left ? sideFramesForArea.left.W * sideFramesForArea.left.H : 0) +
          (sideFramesForArea.right ? sideFramesForArea.right.W * sideFramesForArea.right.H : 0)) * quantity / 1_000_000;
        ctx.fillStyle = '#444444';
        ctx.font = '24px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Создано: ${createdAt}`, 76, height - 48);
        ctx.textAlign = 'right';
        ctx.fillText(`Площадь: ${areaM2.toFixed(2)} м²`, width - 76, height - 48);

        const jpeg = canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
        resolve({ width, height, jpeg: atob(jpeg) });
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error(`Не удалось обработать проект ${pageNumber}`));
    };
    image.src = svgUrl;
  });
}

function buildRasterPdf(pages) {
  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let byteLength = chunks[0].length;
  const addObject = (id, body) => {
    offsets[id] = byteLength;
    const chunk = `${id} 0 obj\n${body}\nendobj\n`;
    chunks.push(chunk);
    byteLength += chunk.length;
  };

  const pageIds = pages.map((_, i) => 3 + i * 3);
  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObject(2, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);

  pages.forEach((page, i) => {
    const pageId = pageIds[i];
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    const pageW = 595.28, pageH = 841.89;
    const content = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ`;
    addObject(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    addObject(contentId, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const imageHeader = `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`;
    offsets[imageId] = byteLength;
    chunks.push(`${imageId} 0 obj\n${imageHeader}${page.jpeg}\nendstream\nendobj\n`);
    byteLength += chunks[chunks.length - 1].length;
  });

  const xrefOffset = byteLength;
  let xref = `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < offsets.length; id++) xref += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  const trailer = `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(xref, trailer);
  return Uint8Array.from(chunks.join(''), ch => ch.charCodeAt(0));
}

function printAllProjects() {
  saveActiveProject();

  const total = projects.length;
  const pages = projects.map((p, idx) => {
    const svgMarkup = prepareSvgForPrintProject(p);
    const areaM2 = (p.W * p.H * Math.max(1, Math.floor(Number(p.quantity) || 1))) / 1_000_000;
    return {
      svg: svgMarkup,
      corners: {
        topLeft: String(idx + 1),
        topRight: 'Кол-во: ' + Math.max(1, Math.floor(Number(p.quantity) || 1)) + ' шт.',
        bottomRight: areaM2.toFixed(2) + ' м²'
      }
    };
  });

  const html = buildPrintHtml(pages);

  const win = window.open('', '_blank');
  if (!win) {
    alert('Разреши всплывающие окна для печати');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();

  setTimeout(() => {
    win.focus();
    win.print();
  }, 500);
}

function buildPrintHtml(pages) {
  const pageBlocks = pages.map(page => {
    const svgMarkup = page.svg || '';
    const c = page.corners || {};
    return `
      <div class="page">
        <div class="corner top-left">${c.topLeft || ''}</div>
        <div class="corner top-right">${c.topRight || ''}</div>
        <div class="corner bottom-right">${c.bottomRight || ''}</div>
        <div class="window-wrap">${svgMarkup}</div>
      </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Печать окон</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: system-ui, sans-serif; }
  .page { width: 210mm; height: 297mm; position: relative; background: #fff; page-break-after: always; overflow: hidden; }
  .page:last-child { page-break-after: auto; }
  .corner { position: absolute; font-size: 12pt; color: #000; }
  .corner.top-left { top: 10mm; left: 10mm; }
  .corner.top-right { top: 9mm; right: 10mm; font-size: 18pt; font-weight: 700; }
  .corner.bottom-right { bottom: 10mm; right: 10mm; }
  .window-wrap { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 160mm; height: 160mm; display: flex; align-items: center; justify-content: center; }
  .window-wrap svg { width: 100%; height: 100%; background: transparent; }
</style>
</head>
<body>${pageBlocks}</body>
</html>`;
}

function prepareSvgForPrintProject(project) {
  const savedW = W, savedH = H, savedRoot = root;
  const savedSideFrames = sideFrames;
  const savedDimFontMm = _dimFontMm;
  const savedGlassFontMm = _glassFontMm;
  const savedHitPadMm = _hitPadMm;

  W = project.W;
  H = project.H;
  root = project.root;
  sideFrames = project.sideFrames || { left: null, right: null };
  const leftExt = sideFrames.left ? sideFrames.left.W : 0;
  const rightExt = sideFrames.right ? sideFrames.right.W : 0;
  const printH = Math.max(project.H, sideFrames.left?.H || 0, sideFrames.right?.H || 0);

  {
    const screenW = svg.clientWidth  || 800;
    const screenH = svg.clientHeight || 800;
    const basePx = getTargetFontPx();

    let t = Math.min(project.W, project.H) * 0.02;
    for (let i = 0; i < 5; i++) {
      const sideGap = Math.max((project.W + leftExt + rightExt) * 0.1, t * 6);
      const topGap  = Math.max(printH * 0.1, t * 4);
      const botGap  = Math.max(printH * 0.2, t * 7);
      const vbW = project.W + leftExt + rightExt + 2 * sideGap;
      const vbH = printH + topGap + botGap;
      const scale = Math.min(screenW / vbW, screenH / vbH);
      if (scale <= 0) break;
      t = basePx / scale;
    }

    const sideGap = Math.max((project.W + leftExt + rightExt) * 0.1, t * 6);
    const topGap  = Math.max(printH * 0.1, t * 4);
    const botGap  = Math.max(printH * 0.2, t * 7);
    const vbW = project.W + leftExt + rightExt + 2 * sideGap;
    const vbH = printH + topGap + botGap;
    const scale = Math.min(screenW / vbW, screenH / vbH);

    if (scale > 0) {
      _dimFontMm   = basePx        / scale;
      _glassFontMm = basePx * 0.83 / scale;
      _hitPadMm    = 14            / scale;
    }
  }

  const tmp = document.createElementNS(NS, 'svg');
  tmp.setAttribute('xmlns', NS);
  tmp.setAttribute('viewBox', `0 0 ${project.W + leftExt + rightExt} ${Math.max(project.H, sideFrames.left?.H || 0, sideFrames.right?.H || 0)}`);
  tmp.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  tmp.dataset.preview = '1';

  try {
    drawSideFramesInto(tmp);
    const mainGroup = el('g', { transform: `translate(${leftExt},0)` });
    mainGroup.dataset.preview = '1';
    drawFrameInto(mainGroup, project.W, project.H);
    drawNodeInto(mainGroup, project.root);
    drawOuterDimsInto(mainGroup);
    drawChainDimsInto(mainGroup);
    tmp.appendChild(mainGroup);
  } finally {
    W = savedW;
    H = savedH;
    root = savedRoot;
    sideFrames = savedSideFrames;
    _dimFontMm = savedDimFontMm;
    _glassFontMm = savedGlassFontMm;
    _hitPadMm = savedHitPadMm;
  }

  tmp.querySelectorAll('.equalize-handle').forEach(n => n.remove());

  const t = _dimFontMm;
  const sideGap = Math.max((project.W + leftExt + rightExt) * 0.1, t * 6);
  const topGap  = Math.max(printH * 0.1, t * 4);
  const botGap  = Math.max(printH * 0.2, t * 7);

  tmp.setAttribute('viewBox',
    `${-sideGap} ${-topGap} ${project.W + leftExt + rightExt + 2*sideGap} ${printH + topGap + botGap}`);
  tmp.setAttribute('width', String(project.W + leftExt + rightExt + 2*sideGap));
  tmp.setAttribute('height', String(printH + topGap + botGap));

  const bg = document.createElementNS(NS, 'rect');
  bg.setAttribute('x', -sideGap);
  bg.setAttribute('y', -topGap);
  bg.setAttribute('width', project.W + leftExt + rightExt + 2*sideGap);
  bg.setAttribute('height', printH + topGap + botGap);
  bg.setAttribute('fill', '#ffffff');
  tmp.insertBefore(bg, tmp.firstChild);

  const holder = document.createElement('div');
  holder.style.position = 'absolute';
  holder.style.left = '-99999px';
  holder.style.top = '0';
  holder.appendChild(tmp);
  document.body.appendChild(holder);

  try {
    inlineComputedStylesSelf(tmp);
  } finally {
    document.body.removeChild(holder);
  }

  return new XMLSerializer().serializeToString(tmp);
}

function inlineComputedStylesSelf(rootEl) {
  const list = [rootEl, ...rootEl.querySelectorAll('*')];

  const props = [
    'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity',
    'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray',
    'font-family', 'font-size', 'font-weight', 'text-anchor',
    'dominant-baseline', 'opacity', 'paint-order'
  ];

  for (const el of list) {
    if (!(el instanceof Element)) continue;
    const cs = window.getComputedStyle(el);
    let css = '';
    for (const p of props) {
      const v = cs.getPropertyValue(p);
      if (v && v !== '') css += p + ':' + v + ';';
    }
    if (css) el.setAttribute('style', css);
  }
}

