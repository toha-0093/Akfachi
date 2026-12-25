// ============================================================
// 10. РЕДАКТОРЫ РАЗМЕРОВ
// ============================================================
let editorSessionId = 0;
let numpadHandler = null;
let currentInput = null;

const IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

function syncNumpadDisplay() {
  const el = document.getElementById('numpadDisplay');
  if (!el) return;
  if (!currentInput) { el.textContent = '0'; return; }
  el.textContent = currentInput.value || '0';
}

// Не позволяем кнопкам numpad забирать фокус у input —
// иначе selectionStart сбрасывается в 0 и цифры идут «наоборот».
(function attachNumpadFocusGuard() {
  const np = document.getElementById('numpad');
  np.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.numpad-key')) {
      e.preventDefault();
    }
  });
  np.addEventListener('mousedown', (e) => {
    if (e.target.closest('.numpad-key')) {
      e.preventDefault();
    }
  });
})();

document.getElementById('numpad').addEventListener('click', (e) => {
  const btn = e.target.closest('.numpad-key');
  if (!btn) return;
  const val = btn.getAttribute('data-val');
  const action = btn.getAttribute('data-action');

  if (val !== null) insertIntoInput(val);
  else if (action === 'backspace') deleteFromInput();
  else if (action === 'clear') {
    if (currentInput) currentInput.value = '';
    syncNumpadDisplay();
  } else if (action === 'ok') {
    if (numpadHandler) numpadHandler('ok');
  } else if (action === 'cancel') {
    if (numpadHandler) numpadHandler('cancel');
  }
});

function handleKey(e) {
  if (!numpadHandler || !currentInput) return;
  const k = e.key;
  if (k === 'Enter')      { e.preventDefault(); numpadHandler('ok'); return; }
  if (k === 'Escape')     { e.preventDefault(); numpadHandler('cancel'); return; }
  if (k === 'Backspace')  { e.preventDefault(); deleteFromInput(); return; }
  if (/^[0-9]$/.test(k))  { e.preventDefault(); insertIntoInput(k); return; }
  if (k === '.' || k === ',') { e.preventDefault(); insertIntoInput('.'); return; }
}

document.addEventListener('keydown', handleKey);

// Возвращает { start, end } — позицию курсора.
// Если input НЕ в фокусе (или selectionStart недоступен),
// возвращаем конец строки — это защита от «задом наперёд».
function getInputSelection(input) {
  const len = input.value.length;
  if (document.activeElement !== input) {
    return { start: len, end: len };
  }
  const s = input.selectionStart;
  const e = input.selectionEnd;
  if (typeof s !== 'number' || typeof e !== 'number') {
    return { start: len, end: len };
  }
  return { start: s, end: e };
}

function insertIntoInput(text) {
  if (!currentInput) return;
  if (text === '.' && currentInput.value.includes('.')) return;

  const { start, end } = getInputSelection(currentInput);
  const cur = currentInput.value;

  if (cur === '0' && /^[0-9]$/.test(text)) {
    currentInput.value = text;
    setInputSelection(currentInput, 1, 1);
    syncNumpadDisplay();
    return;
  }

  currentInput.value =
    cur.substring(0, start) + text + cur.substring(end);
  setInputSelection(currentInput, start + text.length, start + text.length);
  syncNumpadDisplay();
}

function deleteFromInput() {
  if (!currentInput) return;
  const { start, end } = getInputSelection(currentInput);
  const cur = currentInput.value;

  if (start === end) {
    if (start > 0) {
      currentInput.value =
        cur.substring(0, start - 1) + cur.substring(end);
      setInputSelection(currentInput, start - 1, start - 1);
    }
  } else {
    currentInput.value =
      cur.substring(0, start) + cur.substring(end);
    setInputSelection(currentInput, start, start);
  }
  syncNumpadDisplay();
}

function setInputSelection(input, start, end) {
  // В некоторых браузерах selectionStart доступен только когда
  // input в фокусе. Пробуем, но не падаем при ошибке.
  try {
    if (document.activeElement === input) {
      input.setSelectionRange(start, end);
    }
  } catch (_) {}
}

function showNumpad(handler) {
  numpadHandler = handler;
  const np = document.getElementById('numpad');
  np.classList.remove('numpad-hidden');

  np.style.pointerEvents = 'none';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      np.style.pointerEvents = '';
    });
  });

  syncNumpadDisplay();
}

function hideNumpad() {
  numpadHandler = null;
  currentInput = null;
  document.getElementById('numpad').classList.add('numpad-hidden');
}

function makeNumpadInput(initialMm) {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'dim-input';
  input.value = '';
  input.dataset.originalMm = String(initialMm);
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.setAttribute('autocorrect', 'off');
  // Запрещаем браузеру вставлять spellcheck-suggestions на десктопе
  input.setAttribute('enterkeyhint', 'done');

  if (IS_TOUCH) {
    input.inputMode = 'none';
  }

  return input;
}

function readInputCm(input, fallbackMm) {
  const raw = String(input.value).trim();
  if (raw === '') return fallbackMm / CM;
  const cm = parseFloat(raw.replace(',', '.'));
  return isNaN(cm) ? fallbackMm / CM : cm;
}

function focusAndSelect(input) {
  currentInput = input;
  setTimeout(() => {
    try {
      input.focus();
      input.setSelectionRange(0, input.value.length);
    } catch (_) {}
    syncNumpadDisplay();
  }, 50);
}

// ------------------------------------------------------------
// Редактор размера ОКНА
// ------------------------------------------------------------
function openEditor(which) {
  if (editorCancelFn) editorCancelFn();
  editorSessionId++;
  const myId = editorSessionId;
  svg.querySelectorAll('.edit-fo').forEach(fo => fo.remove());

  const isW = (which === 'W');
  const currentMm = isW ? W : H;
  const textSize = Math.max(32, Math.min(W, H) * 0.045);

  editingWindowAxis = which;
  render();

  let foW, foH, foX, foY;
  if (isW) {
    foW = 220; foH = Math.round(textSize * 1.2);
    foX = W/2 - foW/2;
    foY = H + 130 - foH/2;
  } else {
    foW = 220; foH = Math.round(textSize * 1.2);
    foX = -130 - foW/2;
    foY = H/2 - foH/2;
  }

  const fo = el('foreignObject', {
    x: foX, y: foY, width: foW, height: foH, class: 'edit-fo'
  });
  fo.style.pointerEvents = 'all';
  fo.addEventListener('pointerdown', (e) => e.stopPropagation());
  fo.addEventListener('click', (e) => e.stopPropagation());

  const input = makeNumpadInput(currentMm);
  fo.appendChild(input);
  svg.appendChild(fo);
  focusAndSelect(input);

  let done = false;

  function commit() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();

    const cm = readInputCm(input, currentMm);
    let mm = cmToMm(cm);
    mm = Math.max(MIN_SECTION + 2*L_PROFILE, Math.min(MAX_DIM, mm));

    const oldW = W, oldH = H;
    if (isW) W = mm; else H = mm;

    editingWindowAxis = null;
    rescaleTree(oldW, oldH, W, H);
    render();
  }

  function cancel() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();
    fo.remove();
    editingWindowAxis = null;
    render();
  }

  editorCancelFn = cancel;
  showNumpad((key) => {
    if (key === 'ok') commit();
    else if (key === 'cancel') cancel();
  });
}

// Редактор размера боковой независимой рамы.
function openSideFrameEditor(side, which) {
  const frame = sideFrames && sideFrames[side];
  if (!frame) return;
  if (editorCancelFn) editorCancelFn();
  editorSessionId++;
  const myId = editorSessionId;
  svg.querySelectorAll('.edit-fo').forEach(fo => fo.remove());

  const isW = which === 'W';
  const currentMm = isW ? frame.W : frame.H;
  const fontSize = Math.max(32, Math.min(frame.W, frame.H) * 0.045);
  const foW = 220, foH = Math.round(fontSize * 1.2);
  const leftExt = sideFrames.left ? sideFrames.left.W : 0;
  const x = side === 'left' ? leftExt - frame.W : leftExt + W;
  const foX = isW ? x + frame.W / 2 - foW / 2
    : (side === 'left' ? x - 130 - foW / 2 : x + frame.W + 130 - foW / 2);
  const foY = isW ? frame.H + 3 * _dimFontMm - foH / 2
    : frame.H / 2 - foH / 2;

  const fo = el('foreignObject', { x: foX, y: foY, width: foW, height: foH, class: 'edit-fo' });
  fo.style.pointerEvents = 'all';
  fo.addEventListener('pointerdown', e => e.stopPropagation());
  fo.addEventListener('click', e => e.stopPropagation());
  const input = makeNumpadInput(currentMm);
  fo.appendChild(input);
  svg.appendChild(fo);
  focusAndSelect(input);

  let done = false;
  function finish(commit) {
    if (done || myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();
    if (commit) {
      const cm = readInputCm(input, currentMm);
      const min = (MIN_SECTION + 2 * L_PROFILE) / CM;
      const value = cmToMm(Math.max(min, Math.min(MAX_DIM / CM, cm)));
      const oldW = W, oldH = H;
      if (isW) W = frame.W = value; else H = frame.H = value;
      rescaleTree(oldW, oldH, W, H);
      frame.root = root;
      const project = projects[activeProjectIdx];
      if (project) project.sideFrames = sideFrames;
    } else {
      fo.remove();
    }
    render();
  }
  editorCancelFn = () => finish(false);
  showNumpad(key => {
    if (key === 'ok') finish(true);
    else if (key === 'cancel') finish(false);
  });
}

// ------------------------------------------------------------
// Редактор размера СЕКЦИИ
// ------------------------------------------------------------
function openSectionEditor(leaf, which) {
  if (editorCancelFn) editorCancelFn();
  editorSessionId++;
  const myId = editorSessionId;
  svg.querySelectorAll('.edit-fo').forEach(fo => fo.remove());

  const isW = (which === 'W');
  const w = leaf.innerX2 - leaf.innerX1;
  const h = leaf.innerY2 - leaf.innerY1;
  const currentMm = isW ? w : h;

  const axis = isW ? 'split-v' : 'split-h';
  const info = findEditableSplit(leaf, axis);
  if (!info) return;

  editingLeafDim = { leaf, axis: which };
  render();

  const fontSize = Math.max(28, Math.min(W, H) * 0.045);
  const pad = 20;

  let foW, foH, foX, foY;
  if (isW) {
    const cx = (leaf.innerX1 + leaf.innerX2) / 2;
    const cy = leaf.innerY2 - pad;
    foW = 200; foH = Math.round(fontSize * 1.2);
    foX = cx - foW/2;
    foY = cy - foH/2;
  } else {
    const cx = leaf.innerX1 + pad + fontSize * 0.85;
    const cy = (leaf.innerY1 + leaf.innerY2) / 2;
    foW = 200; foH = Math.round(fontSize * 1.2);
    foX = cx - foW/2;
    foY = cy - foH/2;
  }

  const fo = el('foreignObject', {
    x: foX, y: foY, width: foW, height: foH, class: 'edit-fo'
  });
  fo.style.pointerEvents = 'all';
  fo.addEventListener('pointerdown', (e) => e.stopPropagation());
  fo.addEventListener('click', (e) => e.stopPropagation());

  const input = makeNumpadInput(currentMm);
  fo.appendChild(input);
  svg.appendChild(fo);
  focusAndSelect(input);

  let done = false;

  function commit() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();

    const cm = readInputCm(input, currentMm);
    let mm = cmToMm(cm);
    if (mm < MIN_SECTION) mm = MIN_SECTION;

    const info2 = findEditableSplit(leaf, axis);
    if (!info2) {
      fo.remove();
      editingLeafDim = null;
      render();
      return;
    }
    const { split, side } = info2;

    if (isW) {
      if (side === 'a') {
        let newX1 = leaf.innerX1 + mm;
        const lo = split.innerX1 + MIN_SECTION;
        const hi = split.innerX2 - T_PROFILE - MIN_SECTION;
        newX1 = Math.max(lo, Math.min(hi, newX1));
        split.impost.x1 = newX1;
        split.impost.x2 = newX1 + T_PROFILE;
      } else {
        let newX2 = leaf.innerX2 - mm;
        const lo = split.innerX1 + MIN_SECTION + T_PROFILE;
        const hi = split.innerX2 - MIN_SECTION;
        newX2 = Math.max(lo, Math.min(hi, newX2));
        split.impost.x2 = newX2;
        split.impost.x1 = newX2 - T_PROFILE;
      }
    } else {
      if (side === 'a') {
        let newY1 = leaf.innerY1 + mm;
        const lo = split.innerY1 + MIN_SECTION;
        const hi = split.innerY2 - T_PROFILE - MIN_SECTION;
        newY1 = Math.max(lo, Math.min(hi, newY1));
        split.impost.y1 = newY1;
        split.impost.y2 = newY1 + T_PROFILE;
      } else {
        let newY2 = leaf.innerY2 - mm;
        const lo = split.innerY1 + MIN_SECTION + T_PROFILE;
        const hi = split.innerY2 - MIN_SECTION;
        newY2 = Math.max(lo, Math.min(hi, newY2));
        split.impost.y2 = newY2;
        split.impost.y1 = newY2 - T_PROFILE;
      }
    }

    editingLeafDim = null;
    relayout(root);
    render();
  }

  function cancel() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();
    fo.remove();
    editingLeafDim = null;
    render();
  }

  editorCancelFn = cancel;
  showNumpad((key) => {
    if (key === 'ok') commit();
    else if (key === 'cancel') cancel();
  });
}

// ------------------------------------------------------------
// Редактор ВНЕШНЕГО размера импоста (клик по цепочке).
// ------------------------------------------------------------
function openChainDimEditor(split, axis, currentMm, computeNewCenter) {
  if (editorCancelFn) editorCancelFn();
  editorSessionId++;
  const myId = editorSessionId;
  svg.querySelectorAll('.edit-fo').forEach(fo => fo.remove());

  render();

  const fontSize = Math.max(28, Math.min(W, H) * 0.045);
  const foW = 200;
  const foH = Math.round(fontSize * 1.2);

  let foX, foY;
  if (axis === 'x') {
    const cx = (split.impost.x1 + split.impost.x2) / 2;
    const cy = split.impost.y1 - fontSize * 1.5;
    foX = cx - foW / 2;
    foY = cy - foH / 2;
  } else {
    const cx = split.impost.x1 - fontSize * 1.5;
    const cy = (split.impost.y1 + split.impost.y2) / 2;
    foX = cx - foW / 2;
    foY = cy - foH / 2;
  }

  const fo = el('foreignObject', {
    x: foX, y: foY, width: foW, height: foH, class: 'edit-fo'
  });
  fo.style.pointerEvents = 'all';
  fo.addEventListener('pointerdown', (e) => e.stopPropagation());
  fo.addEventListener('click', (e) => e.stopPropagation());

  const input = makeNumpadInput(currentMm);
  fo.appendChild(input);
  svg.appendChild(fo);
  focusAndSelect(input);

  let done = false;

  function commit() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();

    const cm = readInputCm(input, currentMm);
    let mm = cmToMm(cm);
    if (mm < MIN_SECTION) mm = MIN_SECTION;

    const newCenter = computeNewCenter(mm);
    applyImpostCenter(split, axis, newCenter);
    relayout(root);
    render();
  }

  function cancel() {
    if (done) return;
    if (myId !== editorSessionId) return;
    done = true;
    editorCancelFn = null;
    hideNumpad();
    fo.remove();
    render();
  }

  editorCancelFn = cancel;
  showNumpad((key) => {
    if (key === 'ok') commit();
    else if (key === 'cancel') cancel();
  });
}

