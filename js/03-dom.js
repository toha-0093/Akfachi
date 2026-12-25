// ============================================================
// 3. DOM
// ============================================================
const svg      = document.getElementById('svg');
const btnAddV  = document.getElementById('btnAddV');
const btnAddH  = document.getElementById('btnAddH');
const btnSash  = document.getElementById('btnSash');
const btnDel   = document.getElementById('btnDel');
const btnReset = document.getElementById('btnReset');
const btnPreview = document.getElementById('btnPreview');
const btnTest    = document.getElementById('btnTest');
const btnMetrics = document.getElementById('btnMetrics');
const btnSandwich = document.getElementById('btnSandwich');
const btnPrint    = document.getElementById('btnPrint');
const btnAddWin    = document.getElementById('btnAddWin');
const btnDelWin    = document.getElementById('btnDelWin');
const projectsBar    = document.getElementById('projects');
const projectsScroll = document.getElementById('projects-scroll');

const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
function svgPoint(e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const leftExt = sideFrames && sideFrames.left ? sideFrames.left.W : 0;
  if (editingSide) {
    const f = sideFrames[editingSide];
    p.x -= editingSide === 'left' ? leftExt - f.W : leftExt + projects[activeProjectIdx].W;
  } else {
    p.x -= leftExt;
  }
  return p;
}

