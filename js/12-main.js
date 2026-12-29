// ============================================================
// 12. СТАРТ + сохранение в localStorage
// ============================================================
const confirmOverlay = document.getElementById('confirmOverlay');
const confirmText    = document.getElementById('confirmText');
const confirmOkBtn   = document.getElementById('confirmOk');
const confirmCancelBtn = document.getElementById('confirmCancel');

const metricsOverlay = document.getElementById('metricsOverlay');
const metricsCloseBtn = document.getElementById('metricsClose');

let _confirmOkFn = null;

function deadClose(overlay) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.classList.add('confirm-hidden');
    });
  });
}

// Безопасное открытие оверлея: на время pointerup+click
// отключаем pointer-events, чтобы клик, начавшийся на кружке
// (equalize / align / тулбар-кнопка), не «провалился» в кнопку
// внутри только что показанной модалки.
function safeShowOverlay(overlay) {
  overlay.classList.remove('confirm-hidden');
  overlay.style.pointerEvents = 'none';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.pointerEvents = '';
    });
  });
}

function attachOutsideClose(overlay, onClose) {
  let pressedOutside = false;
  overlay.addEventListener('pointerdown', (e) => {
    pressedOutside = (e.target === overlay);
  });
  overlay.addEventListener('pointerup', (e) => {
    if (pressedOutside && e.target === overlay) onClose();
    pressedOutside = false;
  });
  overlay.addEventListener('pointercancel', () => {
    pressedOutside = false;
  });
}

function showConfirm(text, onOk) {
  confirmText.textContent = text;
  _confirmOkFn = onOk || null;
  safeShowOverlay(confirmOverlay);
}

function hideConfirm() {
  _confirmOkFn = null;
  deadClose(confirmOverlay);
}

confirmOkBtn.addEventListener('click', () => {
  const fn = _confirmOkFn;
  hideConfirm();
  if (fn) fn();
});
confirmCancelBtn.addEventListener('click', () => {
  hideConfirm();
});
attachOutsideClose(confirmOverlay, hideConfirm);

function showMetrics() {
  btnMetrics.classList.add('active');
  safeShowOverlay(metricsOverlay);
}
function hideMetrics() {
  btnMetrics.classList.remove('active');
  deadClose(metricsOverlay);
}

metricsCloseBtn.addEventListener('click', hideMetrics);
attachOutsideClose(metricsOverlay, hideMetrics);

// ============================================================
// СОХРАНЕНИЕ СОСТОЯНИЯ В localStorage
// ============================================================
const STORAGE_KEY = 'window-editor-state-v1';
const STORAGE_VERSION = 1;
const SAVE_DEBOUNCE_MS = 400;

let _saveTimer = null;

function serializeState() {
  saveActiveProject();
  return {
    version: STORAGE_VERSION,
    projects: projects.map(p => ({
      W: p.W,
      H: p.H,
      quantity: Math.max(1, Math.floor(Number(p.quantity) || 1)),
      root: p.root,
      sideFrames: p.sideFrames || { left: null, right: null }
    })),
    activeProjectIdx,
    nextLeafId: _nextLeafId,
    nextSplitId: _nextSplitId,
    fontSizeSetting
  };
}

function saveState() {
  try {
    const data = serializeState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Не удалось сохранить состояние:', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data ||
        data.version !== STORAGE_VERSION ||
        !Array.isArray(data.projects) ||
        data.projects.length === 0) {
      return null;
    }
    return data;
  } catch (e) {
    console.warn('Не удалось загрузить состояние:', e);
    return null;
  }
}

function scheduleSave() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    _saveTimer = null;
    saveState();
  }, SAVE_DEBOUNCE_MS);
}

function flushSave() {
  if (_saveTimer) {
    clearTimeout(_saveTimer);
    _saveTimer = null;
  }
  saveState();
}

window.addEventListener('beforeunload', flushSave);
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});

// ------------------------------------------------------------
// Инициализация
// ------------------------------------------------------------
(function initProjects() {
  const saved = loadState();

  if (saved) {
    try {
      projects.length = 0;
      saved.projects.forEach(p => {
        if (!p || !p.root) throw new Error('битый проект');
        projects.push({
          W: p.W,
          H: p.H,
          quantity: Math.max(1, Math.floor(Number(p.quantity) || 1)),
          root: p.root,
          sideFrames: p.sideFrames || { left: null, right: null }
        });
      });
      if (projects.length === 0) throw new Error('пусто');

      activeProjectIdx = Math.max(
        0,
        Math.min(saved.activeProjectIdx || 0, projects.length - 1)
      );

      if (typeof saved.nextLeafId === 'number' && saved.nextLeafId > 0) {
        _nextLeafId = saved.nextLeafId;
      }
      if (typeof saved.nextSplitId === 'number' && saved.nextSplitId > 0) {
        _nextSplitId = saved.nextSplitId;
      }
      if (typeof saved.fontSizeSetting !== 'undefined') {
        fontSizeSetting = saved.fontSizeSetting;
      }

      const p = projects[activeProjectIdx];
      W = p.W;
      H = p.H;
      root = p.root;
      sideFrames = p.sideFrames || { left: null, right: null };

      testMode = false;
      testOffsets.clear();
      testDrag = null;
      selectedSection = null;
      selectedImpost = null;
      dragging = null;
      return;
    } catch (e) {
      console.warn('Сохранённое состояние битое, создаю новое:', e);
      projects.length = 0;
    }
  }

  const first = makeProject();
  W = first.W;
  H = first.H;
  initTree();
  first.root = root;
  projects.push(first);
  activeProjectIdx = 0;
})();

render();

if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => {
    if (editorCancelFn) return;
    render();
  });
  const stage = document.getElementById('stage');
  if (stage) ro.observe(stage);
}

window.addEventListener('resize', () => {
  if (editorCancelFn) return;
  render();
});

