// ============================================================
// 14. РАЗМЕР ШРИФТА РАЗМЕРОВ
// ============================================================
const fontOverlay = document.getElementById('fontOverlay');
const fontClose   = document.getElementById('fontClose');
const btnFontSize = document.getElementById('btnFontSize');
const fontTabs    = document.getElementById('fontTabs');

function renderFontTabs() {
  Array.from(fontTabs.children).forEach(btn => {
    const v = btn.getAttribute('data-value');
    const isActive = (fontSizeSetting === 'auto' && v === 'auto') ||
                     (String(fontSizeSetting) === v);
    btn.classList.toggle('active', isActive);
  });
}

function showFont() {
  renderFontTabs();
  safeShowOverlay(fontOverlay);
}

function hideFont() {
  deadClose(fontOverlay);
}

btnFontSize.addEventListener('click', () => {
  if (previewMode || testMode) return;
  showFont();
});

fontClose.addEventListener('click', hideFont);
attachOutsideClose(fontOverlay, hideFont);

fontTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.font-tab');
  if (!btn) return;

  const v = btn.getAttribute('data-value');
  fontSizeSetting = (v === 'auto') ? 'auto' : Number(v);
  renderFontTabs();
  render();
  if (typeof saveState === 'function') saveState();
});
