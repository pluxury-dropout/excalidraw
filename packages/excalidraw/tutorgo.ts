/**
 * Ручки форка TutorGo. Всё, что калибруется «на глаз», собрано здесь; точечные
 * правки поведения живут на месте и помечены комментарием `tutorgo:` —
 * `grep -rn "tutorgo:" packages/` показывает полный список при ребейзе на
 * апстрим.
 *
 * Перо (perfect-freehand 1.2.0, getStrokeOutlinePoints):
 *
 *   sp       = min(1, distance / SPEED_SCALE)   // distance = px между точками = скорость
 *   pressure → 1 - sp                           // с инерцией 0.275 за точку
 *   radius   = size * easing(0.5 - thinning * (0.5 - pressure))
 *
 *   1. PEN_THINNING — амплитуда. 0 отключает весь pressure-путь (радиус =
 *      size/2, ровное перо). 0.6 — штатное Excalidraw: ширина гуляет от
 *      0.62×size (быстро) до 1.9×size (медленно).
 *   2. PEN_SCALE — толщина: ширина = strokeWidth × PEN_SCALE. Нижний конец
 *      диапазона не должен уходить под 1.5px: freedraw заливается как фигура, и
 *      субпиксельная ширина бледнеет в антиалиасинге. В апстриме здесь 4.25.
 *      Тоньше здесь, а не через appState.currentItemStrokeWidth, потому что
 *      strokeWidth общий для всех инструментов: там 0.25 дало бы волосяные
 *      прямоугольники и стрелки. Тулбар продолжает работать, три его градации
 *      просто становятся тоньше.
 *   3. PEN_SPEED_SCALE — порог скорости в px на событие указателя: скорость, на
 *      которой штрих истончается до минимума. В оригинале эту роль играет сам
 *      size, из-за чего эффект зависел от толщины пера и на тонком (size 1.5)
 *      насыщался в «всегда быстро»: мышь на 60 Гц легко проходит 5–20px за
 *      кадр. Больше — утоньшение начинается на более быстрых движениях,
 *      меньше — на более медленных. Как шкала отвязывается от size, см.
 *      getFreeDrawSvgPath в renderer/renderElement.ts.
 *
 * Всё это работает только для мыши/тачпада (simulatePressure: true). У стилуса
 * Excalidraw пишет реальные element.pressures, и толщина идёт от нажима.
 */
export const PEN_SCALE = 1;
export const PEN_THINNING = 0.9;
export const PEN_SPEED_SCALE = 10;

/**
 * Фон доски (спека TutorGo 2026-10-05). Всё «на глаз»: узор должен быть виден,
 * но не спорить с чернилами. Шаг — в единицах сцены (масштабируется с зумом),
 * толщины и радиус точек — в экранных px (не толстеют при приближении).
 * Цвет под узором ставит хост через viewBackgroundColor.
 */
export const BG_STEP = 24;
/** Линейка: под строку текста по умолчанию (Nunito 20 × lineHeight 1.25 = 25). */
export const BG_LINED_STEP = 25;
export const BG_DOT_COLOR = "#D6D6DB";
export const BG_DOT_RADIUS_PX = 0.75;
export const BG_LINE_COLOR = "#ECECEF";
export const BG_LINE_BOLD_COLOR = "#DCDCE1";
export const BG_LINE_BOLD_EVERY = 5;
/** Шаг на экране, ниже которого узор начинает гаснуть и где пропадает совсем. */
export const BG_FADE_FROM_PX = 14;
export const BG_FADE_TO_PX = 8;

/**
 * Точки — два слоя: крупный (каждая вторая по обеим осям) и мелкий (остальные).
 * Мелкий гаснет раньше: у порога затухания точек на экране вчетверо меньше
 * (иначе ~30k прямоугольников на каждую перерисовку), и прореживание — не скачком.
 */
export const BG_DOTS_FINE_FROM_PX = 18;
export const BG_DOTS_FINE_TO_PX = 12;

const fade = (stepPx: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (stepPx - to) / (from - to)));

/** Видимость узора от шага на экране (шаг × zoom): 1 → 0 линейно. */
export const patternOpacity = (stepPx: number) =>
  fade(stepPx, BG_FADE_FROM_PX, BG_FADE_TO_PX);

/** Видимость мелкого слоя точек — множитель к patternOpacity. */
export const fineDotsOpacity = (stepPx: number) =>
  fade(stepPx, BG_DOTS_FINE_FROM_PX, BG_DOTS_FINE_TO_PX);

// отступ, затем «1.» / «1)» или «-» / «•», затем пробел(ы)
const LIST_ITEM = /^(\s*)(?:(\d+)([.)])|([-•]))\s+/;

/** Отступ, с которого начинается список (как Tab в редакторе текста). */
export const LIST_INDENT = "    ";
// начало строки до только что набранного пробела: «1.», «1)», «-», «*», «•»
const LIST_START = /^(\s*)(\d+[.)]|[-*•]) $/;

/**
 * Пробел после «1.» / «-» / «*» в начале строки начинает список, как в Miro:
 * строка без отступа получает LIST_INDENT, «-» и «*» становятся «•».
 * `cursor` — позиция сразу после набранного пробела. null — ничего не менять.
 */
export const startList = (
  value: string,
  cursor: number,
): { value: string; cursor: number } | null => {
  const lineStart = value.lastIndexOf("\n", cursor - 1) + 1;
  const m = value.slice(lineStart, cursor).match(LIST_START);
  if (!m) {
    return null;
  }
  const marker = /\d/.test(m[2]) ? m[2] : "•";
  const head = `${m[1] || LIST_INDENT}${marker} `;
  if (head === m[0]) {
    return null;
  }
  return {
    value: value.slice(0, lineStart) + head + value.slice(cursor),
    cursor: lineStart + head.length,
  };
};

/**
 * Enter в текстовом поле на строке-пункте списка: новая строка с тем же
 * отступом и следующим маркером. Enter на пустом пункте стирает маркер —
 * список закончен. Возвращает null, если строка не пункт списка (или курсор
 * стоит внутри маркера) — тогда Enter обычный.
 * ponytail: пункты ниже не перенумеровываются при вставке в середину.
 */
export const continueList = (
  value: string,
  selStart: number,
  selEnd: number,
): { value: string; cursor: number } | null => {
  const lineStart = value.lastIndexOf("\n", selStart - 1) + 1;
  const lineEndIdx = value.indexOf("\n", selStart);
  const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
  const line = value.slice(lineStart, lineEnd);
  const m = line.match(LIST_ITEM);
  if (!m || selStart < lineStart + m[0].length) {
    return null;
  }
  if (m[0].length === line.length && selStart === selEnd) {
    return {
      value: value.slice(0, lineStart) + value.slice(lineEnd),
      cursor: lineStart,
    };
  }
  const [, indent, num, delim, bullet] = m;
  const insert = `\n${indent}${num ? `${Number(num) + 1}${delim}` : bullet} `;
  return {
    value: value.slice(0, selStart) + insert + value.slice(selEnd),
    cursor: selStart + insert.length,
  };
};

/**
 * Backspace в начале строки списка (перед курсором только отступ и маркер):
 * пустой пункт стирается целиком вместе с переводом строки — курсор в конце
 * предыдущей строки; у пункта с текстом снимается отступ с маркером. Перед
 * курсором только пробелы — стирается до предыдущего шага Tab (LIST_INDENT),
 * а не по пробелу. null — обычный Backspace.
 */
export const listBackspace = (
  value: string,
  cursor: number,
): { value: string; cursor: number } | null => {
  const lineStart = value.lastIndexOf("\n", cursor - 1) + 1;
  const before = value.slice(lineStart, cursor);
  if (!before) {
    return null;
  }
  if (/^\s+$/.test(before)) {
    const cut = before.length % LIST_INDENT.length || LIST_INDENT.length;
    return {
      value: value.slice(0, cursor - cut) + value.slice(cursor),
      cursor: cursor - cut,
    };
  }
  const m = before.match(LIST_ITEM);
  if (!m || m[0].length !== before.length) {
    return null;
  }
  const lineEndIdx = value.indexOf("\n", cursor);
  const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
  if (lineEnd === cursor && lineStart > 0) {
    return {
      value: value.slice(0, lineStart - 1) + value.slice(lineEnd),
      cursor: lineStart - 1,
    };
  }
  return {
    value: value.slice(0, lineStart) + value.slice(cursor),
    cursor: lineStart,
  };
};

/**
 * `event.key` для сверки с шорткатами. На нелатинской раскладке (русской и
 * т.п.) буква берётся с физической клавиши (`event.code` = `KeyR` → «r»):
 * хоткеи работают без переключения языка. Латинская раскладка не трогается —
 * на AZERTY `code` не совпадает с буквой. Регистр — по Shift: так же
 * апстрим гасит CapsLock (#2372).
 */
export const shortcutKey = (
  key: string,
  code: string,
  shiftKey: boolean,
): string => {
  let letter = key;
  if (!/^[a-z]$/i.test(key)) {
    const m = /^Key([A-Z])$/.exec(code);
    if (!m || !/^\p{L}$/u.test(key)) {
      return key;
    }
    letter = m[1];
  }
  return shiftKey ? letter.toUpperCase() : letter.toLowerCase();
};

/**
 * Пространственный индекс сцены (scene/tutorgoIndex.ts, спека TutorGo
 * 2026-10-15-board-tiled-rendering, §3.3). INDEX_CELL — сторона ячейки сетки в
 * единицах сцены: ~экран при зуме 1, мельче — больше записей на элемент, крупнее
 * — больше ложных кандидатов. INDEX_MAX_CELLS — элемент, покрывающий больше
 * ячеек (лист PDF на всю доску), в сетку не раскладывается, а лежит в
 * «всегда»-наборе: иначе один гигант пишет сотни тысяч ключей.
 */
export const INDEX_CELL = 1024;
export const INDEX_MAX_CELLS = 256;

/**
 * Тайлы (renderer/tutorgoTiles.ts, спека TutorGo
 * 2026-10-15-board-tiled-rendering §3.1–3.2): статичный слой — готовые
 * квадраты-битмапы вместо всех видимых элементов. Включены у всех; выключены
 * только в тестовой среде форка (апстримные тесты остаются на старом пути,
 * тайловые включают сами через `__tutorgoTilesForTests.setEnabled`).
 */
/** Сторона тайла в пикселях устройства. */
export const TILE_PX = 512;
/** Время на отрисовку тайлов за кадр (60 Гц — 16,7 мс на всё). */
export const TILE_FRAME_BUDGET_MS = 6;
/** Бюджет, пока на экране дыра без заглушки: показать хоть что-то важнее fps. */
export const TILE_EMPTY_BUDGET_MS = 20;
/** Тайлов в кэше (тайл = 1 МБ). У Safari на iOS общий потолок памяти холстов. */
export const TILE_BUDGET = 160;
/** На iOS экрану iPad нужно ~24 тайла; общий потолок холстов WebKit ~384 МБ. */
export const TILE_BUDGET_IOS = 80;
/** Уменьшенных копий картинок в памяти (~180 КБ каждая), сверх — выгоняем старые. */
export const LOD_BUDGET = 200;
/** Освободившихся холстов держим для переиспользования (без GC и getContext). */
export const TILE_POOL = 8;
/** Правка свежее этого рисуется живьём поверх тайлов, тайлы не трогает. */
export const HOT_MS = 500;
/** Больше изменений за один sync — массовая загрузка (сид, импорт), не «свежее». */
export const HOT_BULK = 500;
/** На сколько уровней грубее искать заглушку для недорисованного тайла. */
export const TILE_FALLBACK_LEVELS = 3;
/** Длинная сторона уменьшенной копии картинки для дальних уровней. */
export const LOD_SIDE = 256;
