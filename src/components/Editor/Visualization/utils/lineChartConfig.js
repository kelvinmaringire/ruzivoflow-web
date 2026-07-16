/**
 * Line chart form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/line_chart.py (VALID_*, DEFAULT_*).
 */

import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export const DEFAULT_LINE_MODE = 'lines';
export const DEFAULT_LINE_SHAPE = 'linear';
export const DEFAULT_LINE_DASH = 'solid';

/** @type {ReadonlySet<string>} */
export const VALID_LINE_MODES = new Set(['lines', 'markers', 'lines+markers']);

/** @type {ReadonlySet<string>} */
export const VALID_LINE_SHAPES = new Set(['linear', 'spline', 'vhv', 'hvh', 'vh', 'hv']);

/** @type {ReadonlySet<string>} */
export const VALID_LINE_DASHES = new Set(['solid', 'dash', 'dot', 'dashdot']);

/** @type {{ label: string, value: string }[]} */
export const LINE_MODE_OPTIONS = [
  { label: 'Lines', value: 'lines' },
  { label: 'Markers', value: 'markers' },
  { label: 'Lines + markers', value: 'lines+markers' },
];

/** @type {{ label: string, value: string }[]} */
export const LINE_SHAPE_OPTIONS = [
  { label: 'Linear', value: 'linear' },
  { label: 'Spline (smooth)', value: 'spline' },
  { label: 'Step (vertical-horizontal-vertical)', value: 'vhv' },
  { label: 'Step (horizontal-vertical-horizontal)', value: 'hvh' },
  { label: 'Step (vertical-horizontal)', value: 'vh' },
  { label: 'Step (horizontal-vertical)', value: 'hv' },
];

/** @type {{ label: string, value: string }[]} */
export const LINE_DASH_OPTIONS = [
  { label: 'Solid', value: 'solid' },
  { label: 'Dash', value: 'dash' },
  { label: 'Dot', value: 'dot' },
  { label: 'Dash dot', value: 'dashdot' },
];

/**
 * @param {unknown} value
 * @param {ReadonlySet<string>} valid
 * @param {string} fallback
 * @returns {string}
 */
export function pickLineChartOption(value, valid, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return valid.has(trimmed) ? trimmed : fallback;
}

/**
 * Mirrors line_chart._resolve_connect_gaps.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function resolveConnectGaps(raw) {
  if (raw == null) return false;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
  }
  return Boolean(raw);
}

/**
 * @param {Record<string, unknown>} fd
 * @param {...string} keys
 * @returns {string | null}
 */
export function loadFormColumn(fd, ...keys) {
  for (let i = 0; i < keys.length; i += 1) {
    const val = fd[keys[i]];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   xColumn: string | null,
 *   yColumn: string | null,
 *   mode: string,
 *   lineShape: string,
 *   lineDash: string,
 *   connectGaps: boolean,
 * }}
 */
export function parseLineChartFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      xColumn: null,
      yColumn: null,
      mode: DEFAULT_LINE_MODE,
      lineShape: DEFAULT_LINE_SHAPE,
      lineDash: DEFAULT_LINE_DASH,
      connectGaps: false,
    };
  }

  return {
    xColumn: loadFormColumn(fd, 'x_column', 'xColumn'),
    yColumn: loadFormColumn(fd, 'y_column', 'yColumn'),
    mode: pickLineChartOption(
      fd.mode ?? fd.line_mode ?? fd.lineMode,
      VALID_LINE_MODES,
      DEFAULT_LINE_MODE,
    ),
    lineShape: pickLineChartOption(
      fd.line_shape ?? fd.lineShape,
      VALID_LINE_SHAPES,
      DEFAULT_LINE_SHAPE,
    ),
    lineDash: pickLineChartOption(
      fd.line_dash ?? fd.lineDash,
      VALID_LINE_DASHES,
      DEFAULT_LINE_DASH,
    ),
    connectGaps: resolveConnectGaps(fd.connect_gaps ?? fd.connectGaps),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.xColumn
 * @param {string | null} params.yColumn
 * @param {string} params.theme
 * @param {string} params.mode
 * @param {string} params.lineShape
 * @param {string} params.lineDash
 * @param {boolean} params.connectGaps
 */
export function buildLineChartFormPayload({
  item,
  sourceItem,
  xColumn,
  yColumn,
  theme,
  mode,
  lineShape,
  lineDash,
  connectGaps,
}) {
  return {
    node_item_id: item.id,
    x_column: xColumn,
    y_column: yColumn,
    theme,
    mode,
    line_shape: lineShape,
    line_dash: lineDash,
    connect_gaps: connectGaps,
    input_data: sourceItem?.response_data || {},
  };
}

/**
 * @param {string | null | undefined} x
 * @param {string | null | undefined} y
 * @returns {string}
 */
export function buildXYChartMetaLabel(x, y) {
  if (!x || !y) return '';
  return `${y} × ${x}`;
}

/**
 * @param {string | null} xColumn
 * @param {string | null} yColumn
 * @returns {boolean}
 */
export function xyChartCanApply(xColumn, yColumn) {
  return Boolean(xColumn && yColumn && xColumn !== yColumn);
}

/** @type {typeof xyChartCanApply} */
export const lineChartCanApply = xyChartCanApply;

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @returns {string}
 */
export function buildLineChartMetaLabel({ responseData, xColumn, yColumn }) {
  return buildXYChartMetaLabel(
    pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
  );
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @param {string} [params.theme]
 * @param {string} [params.mode]
 * @param {string} [params.lineShape]
 * @param {string} [params.lineDash]
 * @param {boolean} [params.connectGaps]
 */
export function buildLineChartRenderKeyExtra({
  responseData,
  xColumn,
  yColumn,
  theme,
  mode,
  lineShape,
  lineDash,
  connectGaps,
}) {
  return {
    x: pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    y: pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
    theme: pickRenderKeyTheme(responseData, theme),
    mode: pickRenderKeyValue(responseData, mode, 'mode', 'line_mode', 'lineMode'),
    line_shape: pickRenderKeyValue(responseData, lineShape, 'line_shape', 'lineShape'),
    line_dash: pickRenderKeyValue(responseData, lineDash, 'line_dash', 'lineDash'),
    connect_gaps: pickRenderKeyValue(responseData, connectGaps, 'connect_gaps', 'connectGaps'),
  };
}

export { identityPlotLayoutPatch as patchLineChartPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchLineChartPlotData } from './plotFigurePatch';
