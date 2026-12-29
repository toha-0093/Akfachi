// Quantity of identical products for the active project.
const btnQuantity = document.getElementById('btnQuantity');

function showQuantityEditor() {
  if (previewMode || testMode) return;
  if (editorCancelFn) editorCancelFn();
  const project = projects[activeProjectIdx];
  if (!project) return;

  const originalQuantity = Math.max(1, Math.floor(Number(project.quantity) || 1));
  btnQuantity.value = String(originalQuantity);
  focusAndSelect(btnQuantity);

  let done = false;
  function finish(commit) {
    if (done) return;
    done = true;
    editorCancelFn = null;
    if (commit) {
      const typed = Math.floor(Number(btnQuantity.value));
      project.quantity = Math.max(1, Math.min(9999, Number.isFinite(typed) && typed > 0 ? typed : originalQuantity));
      saveState();
    }
    hideNumpad();
    render();
  }

  editorCancelFn = () => finish(false);
  showNumpad(key => finish(key === 'ok'));
}

function changeQuantity(delta) {
  if (previewMode || testMode) return;
  if (editorCancelFn) editorCancelFn();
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

