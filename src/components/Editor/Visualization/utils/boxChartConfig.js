/**
 * Box plot form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/box_plot.py (VALID_*, DEFAULT_*).
 *
 * Form payload keys (snake_case): node_item_id, y_columns, y_column, values_columns,
 * values_column, x_column?, category_column?, group_column?, theme, orientation,
 * boxpoints, boxmean, boxmode? (when group_column or multi y_columns + category),
 * jitter, pointpos, input_data.
 */

import { pickLineChartOption } from './lineChartConfig';
import { loadOptionalColumn } from './scatterChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export const DEFAULT_ORIENTATION = 'v';
export const DEFAULT_BOX_POINTS = 'false';
export const DEFAULT_BOX_MEAN = 'false';
export const DEFAULT_BOX_MODE = 'group';
export const DEFAULT_JITTER = 0.3;
export const DEFAULT_POINT_POS = -1.8;
export const MAX_Y_COLUMNS = 12;

/** @type {ReadonlySet<string>} */
export const VALID_ORIENTATIONS = new Set(['v', 'h']);

/** @type {ReadonlySet<string>} */
export const VALID_BOX_POINTS = new Set(['false', 'all', 'outliers', 'suspectedoutliers']);

/** @type {ReadonlySet<string>} */
export const VALID_BOX_MEAN = new Set(['false', 'true', 'sd']);

/** @type {ReadonlySet<string>} */
export const VALID_BOX_MODES = new Set(['group', 'overlay']);

/** @type {{ label: string, value: string }[]} */
export const ORIENTATION_OPTIONS = [
  { label: 'Vertical', value: 'v' },
  { label: 'Horizontal', value: 'h' },
];

/** @type {{ label: string, value: string }[]} */
export const BOX_POINTS_OPTIONS = [
  { label: 'Whiskers only', value: 'false' },
  { label: 'All points', value: 'all' },
  { label: 'Outliers only', value: 'outliers' },
  { label: 'Suspected outliers', value: 'suspectedoutliers' },
];

/** @type {{ label: string, value: string }[]} */
export const BOX_MEAN_OPTIONS = [
  { label: 'None', value: 'false' },
  { label: 'Mean', value: 'true' },
  { label: 'Mean ± SD', value: 'sd' },
];

/** @type {{ label: string, value: string }[]} */
export const BOX_MODE_OPTIONS = [
  { label: 'Group', value: 'group' },
  { label: 'Overlay', value: 'overlay' },
];

/**
 * @param {unknown} val
 * @returns {string[]}
 */
export function loadStringArray(val) {
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(val)) return [];
  return val
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim());
}

/**
 * @param {unknown} raw
 * @returns {'v' | 'h'}
 */
export function normalizeOrientation(raw) {
  if (typeof raw !== 'string') return DEFAULT_ORIENTATION;
  const orient = raw.trim().toLowerCase();
  if (orient === 'h' || orient === 'horizontal') return 'h';
  if (orient === 'v' || orient === 'vertical') return 'v';
  return DEFAULT_ORIENTATION;
}

/**
 * Mirrors box_plot layout boxmode usage (group column or multi-series + category).
 * @param {string[]} yColumns
 * @param {string | null} categoryColumn
 * @param {string | null} groupColumn
 * @returns {boolean}
 */
export function boxModeApplies(yColumns, categoryColumn, groupColumn) {
  return Boolean(groupColumn || (yColumns.length > 1 && categoryColumn));
}

/**
 * @param {unknown} value
 * @returns {false | 'all' | 'outliers' | 'suspectedoutliers'}
 */
export function parseBoxPointsForApi(value) {
  if (value === false || value == null || value === '') return false;
  if (value === true) return 'all';
  if (typeof value === 'string') {
    const val = value.trim().toLowerCase();
    if (val === 'false' || val === 'none') return false;
    if (val === 'true') return 'all';
    if (VALID_BOX_POINTS.has(val)) return val;
  }
  return false;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function serializeBoxPointsForForm(value) {
  const parsed = parseBoxPointsForApi(value);
  return parsed === false ? 'false' : parsed;
}

/**
 * @param {unknown} value
 * @returns {false | true | 'sd'}
 */
export function parseBoxMeanForApi(value) {
  if (value === false || value == null || value === '') return false;
  if (value === true) return true;
  if (typeof value === 'string') {
    const val = value.trim().toLowerCase();
    if (val === 'false' || val === 'none') return false;
    if (val === 'true') return true;
    if (val === 'sd') return 'sd';
  }
  return false;
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function serializeBoxMeanForForm(value) {
  const parsed = parseBoxMeanForApi(value);
  if (parsed === false) return 'false';
  if (parsed === true) return 'true';
  return 'sd';
}

/**
 * @param {unknown} value
 * @returns {number}
 */
export function clampJitter(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_JITTER;
  return Math.min(1, Math.max(0, n));
}

/**
 * @param {unknown} value
 * @returns {number}
 */
export function clampPointPos(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_POINT_POS;
  return n;
}

/**
 * @param {Record<string, unknown>} fd
 * @returns {string[]}
 */
export function parseYColumns(fd) {
  const multi = loadStringArray(
    fd.y_columns ?? fd.yColumns ?? fd.values_columns ?? fd.valuesColumns,
  );
  if (multi.length) return multi.slice(0, MAX_Y_COLUMNS);
  const single = loadOptionalColumn(
    fd.y_column ?? fd.yColumn ?? fd.values_column ?? fd.valuesColumn,
  );
  return single ? [single] : [];
}

/**
 * @param {unknown} boxPoints
 * @returns {boolean}
 */
export function boxPointsShowsJitterControls(boxPoints) {
  const pts = parseBoxPointsForApi(boxPoints);
  return pts === 'all' || pts === 'outliers' || pts === 'suspectedoutliers';
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   yColumns: string[],
 *   categoryColumn: string | null,
 *   groupColumn: string | null,
 *   orientation: string,
 *   boxPoints: string,
 *   boxMean: string,
 *   boxMode: string,
 *   jitter: number,
 *   pointPos: number,
 * }}
 */
export function parseBoxPlotFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      yColumns: [],
      categoryColumn: null,
      groupColumn: null,
      orientation: DEFAULT_ORIENTATION,
      boxPoints: DEFAULT_BOX_POINTS,
      boxMean: DEFAULT_BOX_MEAN,
      boxMode: DEFAULT_BOX_MODE,
      jitter: DEFAULT_JITTER,
      pointPos: DEFAULT_POINT_POS,
    };
  }

  return {
    yColumns: parseYColumns(fd),
    categoryColumn: loadOptionalColumn(
      fd.x_column ?? fd.xColumn ?? fd.category_column ?? fd.categoryColumn,
    ),
    groupColumn: loadOptionalColumn(fd.group_column ?? fd.groupColumn),
    orientation: normalizeOrientation(
      fd.orientation ?? fd.box_orientation ?? fd.boxOrientation,
    ),
    boxPoints: serializeBoxPointsForForm(
      fd.boxpoints ?? fd.box_points ?? fd.boxPoints ?? fd.points,
    ),
    boxMean: serializeBoxMeanForForm(fd.boxmean ?? fd.box_mean ?? fd.boxMean),
    boxMode: pickLineChartOption(
      typeof (fd.boxmode ?? fd.box_mode ?? fd.boxMode) === 'string'
        ? String(fd.boxmode ?? fd.box_mode ?? fd.boxMode).trim().toLowerCase()
        : (fd.boxmode ?? fd.box_mode ?? fd.boxMode),
      VALID_BOX_MODES,
      DEFAULT_BOX_MODE,
    ),
    jitter: clampJitter(fd.jitter ?? DEFAULT_JITTER),
    pointPos: clampPointPos(fd.pointpos ?? fd.point_pos ?? fd.pointPos ?? DEFAULT_POINT_POS),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string[]} params.yColumns
 * @param {string | null} params.categoryColumn
 * @param {string | null} params.groupColumn
 * @param {string} params.theme
 * @param {string} params.orientation
 * @param {string} params.boxPoints
 * @param {string} params.boxMean
 * @param {string} params.boxMode
 * @param {number} params.jitter
 * @param {number} params.pointPos
 */
export function buildBoxPlotFormPayload({
  item,
  sourceItem,
  yColumns,
  categoryColumn,
  groupColumn,
  theme,
  orientation,
  boxPoints,
  boxMean,
  boxMode,
  jitter,
  pointPos,
}) {
  const payload = {
    node_item_id: item.id,
    y_columns: [...yColumns].slice(0, MAX_Y_COLUMNS),
    y_column: yColumns[0] ?? null,
    values_columns: [...yColumns].slice(0, MAX_Y_COLUMNS),
    values_column: yColumns[0] ?? null,
    theme,
    orientation: normalizeOrientation(orientation),
    boxpoints: parseBoxPointsForApi(boxPoints),
    boxmean: parseBoxMeanForApi(boxMean),
    jitter: clampJitter(jitter),
    pointpos: clampPointPos(pointPos),
    input_data: sourceItem?.response_data || {},
  };

  if (categoryColumn) {
    payload.x_column = categoryColumn;
    payload.category_column = categoryColumn;
  }
  if (groupColumn) {
    payload.group_column = groupColumn;
  }
  if (boxModeApplies(yColumns, categoryColumn, groupColumn)) {
    payload.boxmode = boxMode;
  }

  return payload;
}

/**
 * @param {object | null | undefined} responseData
 * @param {string[]} yColumns
 * @param {string | null} categoryColumn
 * @param {string | null} groupColumn
 * @returns {string}
 */
export function buildBoxPlotMetaLabel(responseData, yColumns, categoryColumn, groupColumn) {
  const applied = loadStringArray(responseData?.y_columns ?? responseData?.values_columns);
  const series = applied.length ? applied : yColumns;
  const cat = responseData?.x_column || responseData?.category_column || categoryColumn;
  const group = responseData?.group_column || groupColumn;
  if (!series.length) return '';
  const seriesLabel = series.length === 1 ? series[0] : `${series.length} series`;
  if (cat && group) return `${seriesLabel} by ${cat} and ${group}`;
  if (cat) return `${seriesLabel} by ${cat}`;
  if (group) return `${seriesLabel} by ${group}`;
  if (series.length === 1) return series[0];
  return `${series.length} series`;
}

/**
 * @param {string[]} yColumns
 * @param {string | null} categoryColumn
 * @param {string | null} groupColumn
 * @returns {boolean}
 */
export function boxPlotCanApply(yColumns, categoryColumn, groupColumn) {
  if (!yColumns.length || yColumns.length > MAX_Y_COLUMNS) return false;
  const used = new Set(yColumns);
  if (categoryColumn && used.has(categoryColumn)) return false;
  if (groupColumn) {
    if (used.has(groupColumn) || groupColumn === categoryColumn) return false;
  }
  return true;
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string[]} [params.yColumns]
 * @param {string | null} [params.categoryColumn]
 * @param {string | null} [params.groupColumn]
 * @param {string} [params.theme]
 * @param {string} [params.orientation]
 * @param {string} [params.boxPoints]
 * @param {string} [params.boxMean]
 * @param {string} [params.boxMode]
 * @param {number} [params.jitter]
 * @param {number} [params.pointPos]
 */
export function buildBoxPlotRenderKeyExtra({
  responseData,
  yColumns,
  categoryColumn,
  groupColumn,
  theme,
  orientation,
  boxPoints,
  boxMean,
  boxMode,
  jitter,
  pointPos,
}) {
  return {
    y: pickRenderKeyValue(
      responseData,
      yColumns,
      'y_columns',
      'yColumns',
      'values_columns',
      'valuesColumns',
    ),
    cat: pickRenderKeyValue(
      responseData,
      categoryColumn,
      'x_column',
      'xColumn',
      'category_column',
      'categoryColumn',
    ),
    group: pickRenderKeyValue(responseData, groupColumn, 'group_column', 'groupColumn'),
    theme: pickRenderKeyTheme(responseData, theme),
    orientation: pickRenderKeyValue(
      responseData,
      orientation,
      'orientation',
      'box_orientation',
      'boxOrientation',
    ),
    boxpoints: pickRenderKeyValue(
      responseData,
      boxPoints,
      'boxpoints',
      'box_points',
      'boxPoints',
      'points',
    ),
    boxmean: pickRenderKeyValue(responseData, boxMean, 'boxmean', 'box_mean', 'boxMean'),
    boxmode: pickRenderKeyValue(responseData, boxMode, 'boxmode', 'box_mode', 'boxMode'),
    jitter: pickRenderKeyValue(responseData, jitter, 'jitter'),
    pointpos: pickRenderKeyValue(responseData, pointPos, 'pointpos', 'point_pos', 'pointPos'),
  };
}

export { identityPlotLayoutPatch as patchBoxPlotPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchBoxPlotPlotData } from './plotFigurePatch';
