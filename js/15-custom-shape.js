// Shape chooser replaces the drawing in the active project.
const btnCustomShape = document.getElementById('btnCustomShape');
const shapeOverlay = document.getElementById('shapeOverlay');
const shapeChoices = Array.from(document.querySelectorAll('.shape-choice'));
let chosenShape = 'none';

function setChosenShape(name) {
  chosenShape = name;
  shapeChoices.forEach(button => button.classList.toggle('selected', button.dataset.shape === name));
}

btnCustomShape.addEventListener('click', () => {
  if (editorCancelFn) editorCancelFn();
  setChosenShape('none');
  safeShowOverlay(shapeOverlay);
});
shapeChoices.forEach(button => button.addEventListener('click', () => setChosenShape(button.dataset.shape)));
document.getElementById('shapeCancel').addEventListener('click', () => deadClose(shapeOverlay));
attachOutsideClose(shapeOverlay, () => deadClose(shapeOverlay));

document.getElementById('shapeApply').addEventListener('click', () => {
  if (editingSide) activateFrameSide(null);
  previewMode = false;
  testMode = false;
  testOffsets.clear();
  testDrag = null;
  btnPreview.classList.remove('active');
  btnTest.classList.remove('active');

  W = 800;
  H = 2000;
  initTree();
  const makeSide = () => ({ W: 400, H: 1200, root: makeFrameRoot(400, 1200) });
  sideFrames = {
    left: chosenShape === 'left' || chosenShape === 'both' ? makeSide() : null,
    right: chosenShape === 'right' || chosenShape === 'both' ? makeSide() : null
  };
  const project = projects[activeProjectIdx];
  project.W = W;
  project.H = H;
  project.root = root;
  project.sideFrames = sideFrames;
  selectedSection = null;
  selectedImpost = null;
  editingSide = null;
  render();
  deadClose(shapeOverlay);
});

