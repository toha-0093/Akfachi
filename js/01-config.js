// ============================================================
// 1. КОНФИГУРАЦИЯ
// ============================================================
const CM = 10;

// --- Профили, см ---
const L_PROFILE_CM = 4.25;
const T_PROFILE_CM = 4.25;
const Z_PROFILE_CM = 5.95;
const STOP_CM      = 1.70;

// --- Профили, мм ---
const L_PROFILE = L_PROFILE_CM * CM;
const T_PROFILE = T_PROFILE_CM * CM;
const Z_PROFILE = Z_PROFILE_CM * CM;
const STOP      = STOP_CM      * CM;

// --- Зазор стекла/сендвича от профиля, см ---
const GLASS_GAP_CM = 0.5;
const GLASS_GAP    = GLASS_GAP_CM * CM;

// --- Сендвич-панель ---
const SANDWICH_WIDTH_CM = 10;
const SANDWICH_WIDTH    = SANDWICH_WIDTH_CM * CM;

// --- Наложения створки, см ---
const OVER_HINGE_CM  = 0.5;
const OVER_HANDLE_CM = 0.8;
const OVER_TB_CM     = 0.9;
const OVER_ALL_CM    = 0.65;

// --- Наложения, мм ---
const OVER_HINGE  = OVER_HINGE_CM  * CM;
const OVER_HANDLE = OVER_HANDLE_CM * CM;
const OVER_TB     = OVER_TB_CM     * CM;
const OVER_ALL    = OVER_ALL_CM    * CM;

// --- Минимумы, см ---
const MIN_SECTION_CM           = 3.4;
const MIN_SECTION_FOR_SPLIT_CM = 11.1;
const MIN_SECTION_FOR_SASH_CM  = 15.3;

// --- Минимумы, мм ---
const MIN_SECTION           = MIN_SECTION_CM           * CM;
const MIN_SECTION_FOR_SPLIT = MIN_SECTION_FOR_SPLIT_CM * CM;
const MIN_SECTION_FOR_SASH  = MIN_SECTION_FOR_SASH_CM  * CM;

// --- Окно ---
const DEFAULT_W = 1200;
const DEFAULT_H = 1200;
let W = DEFAULT_W;
let H = DEFAULT_H;
const MAX_DIM = 10000;

// --- Шрифты подписей, ПИКСЕЛИ ЭКРАНА ---
const DIM_FONT_PX   = 12;
const GLASS_FONT_PX = 10;

// --- Форматирование ---
function formatCmValue(mm) {
  const cm = mm / CM;
  const rounded = Math.round(cm);
  if (Math.abs(cm - rounded) < 0.001) return String(rounded);
  return cm.toFixed(1);
}
function fmtCm(mm) { return formatCmValue(mm) + ' см'; }
function cmToMm(cm) { return cm * CM; }
