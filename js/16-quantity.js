// Quantity of identical products for the active project.
const btnQuantity = document.getElementById('btnQuantity');
const quantityOverlay = document.getElementById('quantityOverlay');
const quantityInput = document.getElementById('quantityInput');
const quantityCancel = document.getElementById('quantityCancel');
const quantityApply = document.getElementById('quantityApply');

function showQuantityEditor() {
  if (previewMode || testMode) return;
  if (editorCancelFn) editorCancelFn();
  const project = projects[activeProjectIdx];
  if (!project) return;
  quantityInput.value = String(Math.max(1, Math.floor(Number(project.quantity) || 1)));
  safeShowOverlay(quantityOverlay);
  requestAnimationFrame(() => quantityInput.focus());
}

function hideQuantityEditor() {
  deadClose(quantityOverlay);
}

function applyQuantity() {
  const project = projects[activeProjectIdx];
  if (!project) return;
  const raw = Number(quantityInput.value);
  if (!Number.isFinite(raw) || raw < 1) {
    quantityInput.value = '1';
    quantityInput.focus();
    return;
  }
  project.quantity = Math.min(9999, Math.floor(raw));
  if (project.quantity < 1) project.quantity = 1;
  saveState();
  render();
  hideQuantityEditor();
}

function changeQuantity(delta) {
  if (previewMode || testMode) return;
  const project = projects[activeProjectIdx];
  if (!project) return;
  const current = Math.max(1, Math.floor(Number(project.quantity) || 1));
  project.quantity = Math.max(1, Math.min(9999, current + delta));
  saveState();
  render();
}

btnQuantity.addEventListener('click', showQuantityEditor);
document.getElementById('btnQuantityDown').addEventListener('click', () => changeQuantity(-1));
document.getElementById('btnQuantityUp').addEventListener('click', () => changeQuantity(1));
quantityCancel.addEventListener('click', hideQuantityEditor);
quantityApply.addEventListener('click', applyQuantity);
attachOutsideClose(quantityOverlay, hideQuantityEditor);
quantityInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    applyQuantity();
  }
});

