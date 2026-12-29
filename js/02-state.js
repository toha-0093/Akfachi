// ============================================================
// 2. СОСТОЯНИЕ
// ============================================================
let root = null;
let editingSide = null;
let selectedSection = null;
let selectedImpost  = null;
let dragging        = null;
let dragStart = 0;
let dragOrigin = 0;

let editorCancelFn = null;

let editingWindowAxis = null;
let editingLeafDim    = null;

let previewMode = false;
let testMode = false;

// 'auto' — 12px на экране (вычисляется формулой).
// число — фиксированный размер шрифта на экране в px.
let fontSizeSetting = 'auto';

// Направляющая при snap во время перетаскивания импоста.
// null — нет snap. { axis: 'x'|'y', coord: number } — показать линию.
let dragGuide = null;

const testOffsets = new Map();
let testDrag = null;

function getTestOffset(key) {
  let o = testOffsets.get(key);
  if (!o) { o = { dx: 0, dy: 0 }; testOffsets.set(key, o); }
  return o;
}

// ------------------------------------------------------------
// Проекты (многооконный режим)
// ------------------------------------------------------------
const projects = [];
let activeProjectIdx = 0;

function makeProject() {
  return {
    W: DEFAULT_W,
    H: DEFAULT_H,
    quantity: 1,
    root: null,
    sideFrames: { left: null, right: null }
  };
}

function saveActiveProject() {
  const p = projects[activeProjectIdx];
  if (!p) return;
  if (editingSide) {
    sideFrames[editingSide].W = W;
    sideFrames[editingSide].H = H;
    sideFrames[editingSide].root = root;
    p.sideFrames = sideFrames;
  } else {
    p.W = W;
    p.H = H;
    p.root = root;
    p.sideFrames = sideFrames;
  }
}

function loadProject(idx) {
  const p = projects[idx];
  if (!p) return;
  activeProjectIdx = idx;
  W = p.W;
  H = p.H;
  root = p.root;
  editingSide = null;
  if (!p.sideFrames) p.sideFrames = { left: null, right: null };
  sideFrames = p.sideFrames;

  selectedSection = null;
  selectedImpost = null;
  dragging = null;
  dragGuide = null;

  testMode = false;
  testOffsets.clear();
  testDrag = null;
}

function activateFrameSide(side) {
  if (editingSide === side) return;
  saveActiveProject();
  const p = projects[activeProjectIdx];
  editingSide = side;
  if (side) {
    const frame = sideFrames[side];
    if (!frame) { editingSide = null; return; }
    W = frame.W; H = frame.H;
    if (!frame.root) {
      frame.root = makeFrameRoot(frame.W, frame.H);
      root = frame.root;
    } else root = frame.root;
  } else if (p) {
    W = p.W; H = p.H; root = p.root;
  }
  selectedSection = null;
  selectedImpost = null;
  dragging = null;
  dragGuide = null;
}

function createNewProject() {
  saveActiveProject();

  const p = makeProject();
  W = p.W; H = p.H;
  root = null;
  editingSide = null;
  sideFrames = { left: null, right: null };
  initTree();
  p.root = root;

  projects.push(p);
  activeProjectIdx = projects.length - 1;

  loadProject(activeProjectIdx);
  render();
}

let sideFrames = { left: null, right: null };

// ------------------------------------------------------------
// Кастомный скролл панели проектов.
// ------------------------------------------------------------
let scrollOffset = 0;
let scrollMinOffset = 0;

let projDrag = null;

