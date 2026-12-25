// ============================================================
// 13. ИИ-ПОМОЩНИК (DeepSeek через /api/ai)
// ============================================================
// ВНИМАНИЕ: функция временно отключена. По клику на кнопку
// показывается модалка «Скоро!». Чтобы включить обратно —
// в обработчике btnAIBtn замени showSoon() на aiShow().

const aiPanel   = document.getElementById('aiPanel');
const aiInput   = document.getElementById('aiInput');
const aiSubmit  = document.getElementById('aiSubmit');
const aiStatus  = document.getElementById('aiStatus');
const aiClose   = document.getElementById('aiClose');
const btnAIBtn  = document.getElementById('btnAI');

const soonOverlay = document.getElementById('soonOverlay');
const soonClose   = document.getElementById('soonClose');

const AI_SYSTEM_PROMPT = `Ты помощник в 2D-редакторе окон. Пользователь описывает окно или дверь текстом, ты возвращаешь JSON с операциями, которые построят нужную конструкцию через уже существующие функции редактора.

ФОРМАТ ОТВЕТА (строго JSON, без markdown, без комментариев):
{
  "W": число_мм_ширина_окна,
  "H": число_мм_высота_окна,
  "ops": [
    {"op": "split-v", "path": "root"},
    {"op": "split-h", "path": "root.a"},
    {"op": "resize", "path": "root.b", "axis": "H", "size": 300},
    {"op": "material", "path": "root.b", "value": "sandwich"},
    {"op": "sash", "path": "root.a", "handle": "left"},
    {"op": "unsash", "path": "root.a"},
    {"op": "remove-split", "path": "root.a"}
  ]
}

АДРЕСАЦИЯ:
- "root" — всё окно.
- После split-v/split-h на пути P появляются дети: P + ".a" (верх/лево) и P + ".b" (низ/право).
- Адрес можно продолжать: "root.a.b", "root.a.a.a" и т.д.
- Порядок операций ВАЖЕН: сначала split, потом действия над его детьми.

ОПЕРАЦИИ:
- "split-v" — вертикальный импост (режет ширину на две части).
- "split-h" — горизонтальный импост (режет высоту).
- "sash" — сделать секцию створкой. handle: "left"|"right"|"top"|"bottom" — сторона ручки.
- "unsash" — убрать створку (сделать глухой секцией).
- "material" — заполнение: "glass" (стекло) или "sandwich" (сендвич-панель). Можно применить к секции или к створке.
- "resize" — задать размер секции. axis: "W"|"H", size — в миллиметрах.
- "remove-split" — убрать импост, склеить две секции в одну.

МИНИМУМЫ:
- Окно: W от 200 мм, H от 200 мм.
- Секция: не меньше 34 мм по любой стороне.
- Створка: не меньше ~150 мм по обеим сторонам.

ТИПОВЫЕ СХЕМЫ:
1. Окно с двумя створками:
   split-v → sash на root.a, sash на root.b.
2. Дверь с нижней панелью:
   split-h → resize root.b до ~300 мм по H → material sandwich → sash на root.a.
3. Балконный блок (дверь + окно):
   split-v → sash root.a (дверь) → split-h root.b → material sandwich на root.b.b → sash root.b.a.
4. Фрамуга сверху:
   split-h → resize root.a до ~300 мм по H → sash на root.b.

Если данных для W/H нет — используй разумные дефолты (окно 1200×1200, дверь 900×2100).`;

function aiSetStatus(text, kind) {
  aiStatus.textContent = text || '';
  aiStatus.className = 'ai-status' + (kind ? ' ' + kind : '');
}

function describeTree(node, path) {
  if (!node) return '';
  path = path || 'root';

  if (node.kind === 'leaf') {
    const w = Math.round(node.innerX2 - node.innerX1);
    const h = Math.round(node.innerY2 - node.innerY1);
    let line = path + ': leaf ' + w + '×' + h + ' мм';
    if (node.isSash) {
      line += ', sash handle=' + (node.handleSide || 'none');
    }
    const mat = (node.subtree && node.subtree.material)
      || node.material
      || 'glass';
    line += ', ' + mat;
    if (node.subtree) {
      line += '\n' + describeTree(node.subtree, path + '.inner');
    }
    return line;
  }

  let out = path + ': ' + node.kind + '\n';
  out += '  ' + describeTree(node.a, path + '.a').replace(/\n/g, '\n  ');
  out += '\n  ' + describeTree(node.b, path + '.b').replace(/\n/g, '\n  ');
  return out;
}

function aiResolvePath(path) {
  if (!path) return null;
  if (path === 'root') return root;

  if (!path.startsWith('root.')) return null;
  const parts = path.slice(5).split('.');

  let node = root;
  for (const part of parts) {
    if (!node) return null;
    if (node.kind === 'leaf' && node.subtree) node = node.subtree;
    if (!node || node.kind === 'leaf') return null;
    if (part === 'a') node = node.a;
    else if (part === 'b') node = node.b;
    else return null;
  }
  return node;
}

function aiApplyOneOp(op) {
  if (!op || typeof op.op !== 'string') return;

  const node = aiResolvePath(op.path);
  if (!node) {
    console.warn('AI: путь не найден:', op.path);
    return;
  }

  switch (op.op) {
    case 'split-v':
    case 'split-h': {
      if (node.kind !== 'leaf') return;
      splitLeaf(node, op.op === 'split-v' ? 'v' : 'h');
      break;
    }

    case 'sash': {
      if (node.kind !== 'leaf') return;
      if (!node.isSash) cycleSash(node);
      if (op.handle) {
        const order = ['left', 'top', 'right', 'bottom'];
        const cur = order.indexOf(node.handleSide);
        const tgt = order.indexOf(op.handle);
        if (cur >= 0 && tgt >= 0 && cur !== tgt) {
          const steps = (tgt - cur + 4) % 4;
          for (let i = 0; i < steps; i++) cycleSash(node);
        }
      }
      break;
    }

    case 'unsash': {
      if (node.kind !== 'leaf' || !node.isSash) return;
      node.isSash = false;
      node.handleSide = null;
      node.subtree = null;
      relayout(root);
      break;
    }

    case 'material': {
      if (node.kind !== 'leaf') return;
      const value = op.value === 'sandwich' ? 'sandwich' : 'glass';
      if (node.isSash && node.subtree) {
        walkLeaves(node.subtree, l => { l.material = value; });
      } else {
        node.material = value;
      }
      break;
    }

    case 'remove-split': {
      if (node.kind === 'leaf') return;
      removeSplit(node);
      break;
    }

    case 'resize': {
      if (node.kind !== 'leaf') return;
      const size = typeof op.size === 'number' ? op.size : null;
      const axis = op.axis === 'W' || op.axis === 'H' ? op.axis : null;
      if (!size || !axis) return;
      aiResizeSection(node, axis, size);
      break;
    }

    default:
      console.warn('AI: неизвестная операция:', op.op);
  }
}

function aiResizeSection(leaf, axis, sizeMm) {
  const axisKind = axis === 'W' ? 'split-v' : 'split-h';
  const info = findEditableSplit(leaf, axisKind);
  if (!info) return;
  const { split, side } = info;
  const mm = Math.max(MIN_SECTION, sizeMm);

  if (axis === 'W') {
    if (side === 'a') {
      let nx = leaf.innerX1 + mm;
      const lo = split.innerX1 + MIN_SECTION;
      const hi = split.innerX2 - T_PROFILE - MIN_SECTION;
      nx = Math.max(lo, Math.min(hi, nx));
      split.impost.x1 = nx;
      split.impost.x2 = nx + T_PROFILE;
    } else {
      let nx = leaf.innerX2 - mm;
      const lo = split.innerX1 + MIN_SECTION + T_PROFILE;
      const hi = split.innerX2 - MIN_SECTION;
      nx = Math.max(lo, Math.min(hi, nx));
      split.impost.x2 = nx;
      split.impost.x1 = nx - T_PROFILE;
    }
  } else {
    if (side === 'a') {
      let ny = leaf.innerY1 + mm;
      const lo = split.innerY1 + MIN_SECTION;
      const hi = split.innerY2 - T_PROFILE - MIN_SECTION;
      ny = Math.max(lo, Math.min(hi, ny));
      split.impost.y1 = ny;
      split.impost.y2 = ny + T_PROFILE;
    } else {
      let ny = leaf.innerY2 - mm;
      const lo = split.innerY1 + MIN_SECTION + T_PROFILE;
      const hi = split.innerY2 - MIN_SECTION;
      ny = Math.max(lo, Math.min(hi, ny));
      split.impost.y2 = ny;
      split.impost.y1 = ny - T_PROFILE;
    }
  }
  relayout(root);
}

function aiApplyResult(result) {
  if (!result || typeof result !== 'object') return;

  selectedSection = null;
  selectedImpost = null;
  dragging = null;

  if (typeof result.W === 'number' && typeof result.H === 'number') {
    const newW = Math.max(MIN_SECTION + 2 * L_PROFILE,
                          Math.min(MAX_DIM, result.W));
    const newH = Math.max(MIN_SECTION + 2 * L_PROFILE,
                          Math.min(MAX_DIM, result.H));
    const oldW = W, oldH = H;
    W = newW; H = newH;
    rescaleTree(oldW, oldH, W, H);
  }

  const ops = Array.isArray(result.ops) ? result.ops : [];
  for (const op of ops) {
    try {
      aiApplyOneOp(op);
    } catch (e) {
      console.warn('AI op error:', op, e);
    }
  }

  relayout(root);
  render();
}

async function aiCall(userText) {
  const structure = describeTree(root);
  const messages = [
    { role: 'system', content: AI_SYSTEM_PROMPT },
    {
      role: 'user',
      content:
        'Текущая структура окна (W=' + W + ' мм, H=' + H + ' мм):\n' +
        structure +
        '\n\nЗапрос пользователя: ' + userText
    }
  ];

  const resp = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages })
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error('HTTP ' + resp.status + ' ' + text.slice(0, 200));
  }

  const data = await resp.json();
  const content = data &&
    data.choices &&
    data.choices[0] &&
    data.choices[0].message &&
    data.choices[0].message.content;

  if (!content) throw new Error('Пустой ответ от модели');

  let jsonStr = String(content).trim();
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```[a-z]*\n?/, '').replace(/```\s*$/, '').trim();
  }

  return JSON.parse(jsonStr);
}

function aiShow() {
  aiPanel.classList.remove('ai-hidden');
  setTimeout(() => aiInput.focus(), 50);
}
function aiHide() {
  aiPanel.classList.add('ai-hidden');
}

// ============================================================
// Модалка «Скоро!»
// ============================================================
function showSoon() {
  safeShowOverlay(soonOverlay);
}
function hideSoon() {
  deadClose(soonOverlay);
}

soonClose.addEventListener('click', hideSoon);
attachOutsideClose(soonOverlay, hideSoon);

// ============================================================
// Кнопка ИИ: временно показывает «Скоро!».
// Чтобы включить ИИ обратно — замени showSoon() на aiShow().
// ============================================================
btnAIBtn.addEventListener('click', () => {
  if (previewMode || testMode) return;
  showSoon();
});

aiClose.addEventListener('click', aiHide);

aiSubmit.addEventListener('click', async () => {
  const text = aiInput.value.trim();
  if (!text) return;

  aiSubmit.disabled = true;
  aiSetStatus('Думаю…');

  try {
    const result = await aiCall(text);
    aiApplyResult(result);
    aiSetStatus('Готово', 'ok');
    setTimeout(() => aiSetStatus(''), 2000);
  } catch (e) {
    console.error(e);
    aiSetStatus('Ошибка: ' + e.message, 'error');
  } finally {
    aiSubmit.disabled = false;
  }
});

aiInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    aiSubmit.click();
  }
});
