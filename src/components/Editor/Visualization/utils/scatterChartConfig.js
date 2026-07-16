/**
 * Scatter plot form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/scatter_plot.py (VALID_*, DEFAULT_*).
 *
 * Form payload keys (snake_case): node_item_id, x_column, y_column, theme, mode,
 * marker_size, color_column?, text_column? + text_position? (markers+text only),
 * group_column? + scatter_gap? (when grouped), input_data.
 */

import {
  buildXYChartMetaLabel,
  loadFormColumn,
  pickLineChartOption,
  xyChartCanApply,
} from './lineChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export { xyChartCanApply as scatterCanApply };

export const DEFAULT_SCATTER_MODE = 'markers';
export const DEFAULT_TEXT_POSITION = 'top center';
export const DEFAULT_MARKER_SIZE = 12;
export const MIN_MARKER_SIZE = 1;
export const MAX_MARKER_SIZE = 64;
export const MIN_SCATTER_GAP = 0;
export const MAX_SCATTER_GAP = 2;

/** @type {ReadonlySet<string>} */
export const VALID_SCATTER_MODES = new Set([
  'markers',
  'lines',
  'lines+markers',
  'markers+text',
]);

/** @type {ReadonlySet<string>} */
export const VALID_TEXT_POSITIONS = new Set([
  'top center',
  'bottom center',
  'middle center',
  'top left',
  'top right',
  'bottom left',
  'bottom right',
]);

/** @type {{ label: string, value: string }[]} */
export const SCATTER_MODE_OPTIONS = [
  { label: 'Markers', value: 'markers' },
  { label: 'Lines', value: 'lines' },
  { label: 'Lines + markers', value: 'lines+markers' },
  { label: 'Markers + text labels', value: 'markers+text' },
];

/** @type {{ label: string, value: string }[]} */
export const TEXT_POSITION_OPTIONS = [
  { label: 'Top center', value: 'top center' },
  { label: 'Bottom center', value: 'bottom center' },
  { label: 'Middle center', value: 'middle center' },
  { label: 'Top left', value: 'top left' },
  { label: 'Top right', value: 'top right' },
  { label: 'Bottom left', value: 'bottom left' },
  { label: 'Bottom right', value: 'bottom right' },
];

/**
 * @param {unknown} val
 * @returns {string | null}
 */
export function loadOptionalColumn(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

/**
 * @param {unknown} size
 * @returns {number}
 */
export function clampMarkerSize(size) {
  const n = Number(size);
  if (!Number.isFinite(n)) return DEFAULT_MARKER_SIZE;
  return Math.min(MAX_MARKER_SIZE, Math.max(MIN_MARKER_SIZE, Math.round(n)));
}

/**
 * Mirrors scatter_plot._resolve_scatter_gap (0–2, or null when unset).
 * @param {unknown} gap
 * @returns {number | null}
 */
export function clampScatterGap(gap) {
  if (gap == null || gap === '') return null;
  const n = Number(gap);
  if (!Number.isFinite(n)) return null;
  return Math.min(MAX_SCATTER_GAP, Math.max(MIN_SCATTER_GAP, n));
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   xColumn: string | null,
 *   yColumn: string | null,
 *   mode: string,
 *   markerSize: number,
 *   colorColumn: string | null,
 *   textColumn: string | null,
 *   textPosition: string,
 *   groupColumn: string | null,
 *   scatterGap: number | null,
 * }}
 */
export function parseScatterFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      xColumn: null,
      yColumn: null,
      mode: DEFAULT_SCATTER_MODE,
      markerSize: DEFAULT_MARKER_SIZE,
      colorColumn: null,
      textColumn: null,
      textPosition: DEFAULT_TEXT_POSITION,
      groupColumn: null,
      scatterGap: null,
    };
  }

  const mode = pickLineChartOption(
    fd.mode ?? fd.scatter_mode ?? fd.scatterMode,
    VALID_SCATTER_MODES,
    DEFAULT_SCATTER_MODE,
  );
  const groupColumn = loadOptionalColumn(fd.group_column ?? fd.groupColumn);

  return {
    xColumn: loadFormColumn(fd, 'x_column', 'xColumn'),
    yColumn: loadFormColumn(fd, 'y_column', 'yColumn'),
    mode,
    markerSize: clampMarkerSize(fd.marker_size ?? fd.markerSize ?? DEFAULT_MARKER_SIZE),
    colorColumn: loadOptionalColumn(fd.color_column ?? fd.colorColumn),
    textColumn: mode === 'markers+text'
      ? loadOptionalColumn(fd.text_column ?? fd.textColumn)
      : null,
    textPosition: mode === 'markers+text'
      ? pickLineChartOption(
        fd.text_position ?? fd.textPosition,
        VALID_TEXT_POSITIONS,
        DEFAULT_TEXT_POSITION,
      )
      : DEFAULT_TEXT_POSITION,
    groupColumn,
    scatterGap: groupColumn
      ? clampScatterGap(fd.scatter_gap ?? fd.scatterGap)
      : null,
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
 * @param {number} params.markerSize
 * @param {string | null} params.colorColumn
 * @param {string | null} params.textColumn
 * @param {string} params.textPosition
 * @param {string | null} params.groupColumn
 * @param {number | null} params.scatterGap
 */
export function buildScatterFormPayload({
  item,
  sourceItem,
  xColumn,
  yColumn,
  theme,
  mode,
  markerSize,
  colorColumn,
  textColumn,
  textPosition,
  groupColumn,
  scatterGap,
}) {
  const payload = {
    node_item_id: item.id,
    x_column: xColumn,
    y_column: yColumn,
    theme,
    mode,
    marker_size: clampMarkerSize(markerSize),
    input_data: sourceItem?.response_data || {},
  };

  if (colorColumn) payload.color_column = colorColumn;
  if (mode === 'markers+text' && textColumn) {
    payload.text_column = textColumn;
    payload.text_position = textPosition;
  }
  if (groupColumn) {
    payload.group_column = groupColumn;
    const gap = clampScatterGap(scatterGap);
    if (gap != null) payload.scatter_gap = gap;
  }

  return payload;
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @returns {string}
 */
export function buildScatterMetaLabel({ responseData, xColumn, yColumn }) {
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
 * @param {number} [params.markerSize]
 * @param {string | null} [params.colorColumn]
 * @param {string | null} [params.textColumn]
 * @param {string} [params.textPosition]
 * @param {string | null} [params.groupColumn]
 * @param {number | null} [params.scatterGap]
 */
export function buildScatterRenderKeyExtra({
  responseData,
  xColumn,
  yColumn,
  theme,
  mode,
  markerSize,
  colorColumn,
  textColumn,
  textPosition,
  groupColumn,
  scatterGap,
}) {
  return {
    x: pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    y: pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
    theme: pickRenderKeyTheme(responseData, theme),
    mode: pickRenderKeyValue(responseData, mode, 'mode', 'scatter_mode', 'scatterMode'),
    marker_size: pickRenderKeyValue(responseData, markerSize, 'marker_size', 'markerSize'),
    color_column: pickRenderKeyValue(responseData, colorColumn, 'color_column', 'colorColumn'),
    text_column: pickRenderKeyValue(responseData, textColumn, 'text_column', 'textColumn'),
    text_position: pickRenderKeyValue(responseData, textPosition, 'text_position', 'textPosition'),
    group_column: pickRenderKeyValue(responseData, groupColumn, 'group_column', 'groupColumn'),
    scatter_gap: pickRenderKeyValue(responseData, scatterGap, 'scatter_gap', 'scatterGap'),
  };
}

export { identityPlotLayoutPatch as patchScatterPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchScatterPlotData } from './plotFigurePatch';

/**
 * Clear fields that do not apply to the current mode / grouping.
 * @param {object} params
 * @param {string} params.mode
 * @param {string | null} params.groupColumn
 * @param {string | null} params.textColumn
 * @param {string} params.textPosition
 * @param {number | null} params.scatterGap
 * @returns {{
 *   textColumn: string | null,
 *   textPosition: string,
 *   scatterGap: number | null,
 * }}
 */
export function pruneScatterDependentFields({
  mode,
  groupColumn,
  textColumn,
  textPosition,
  scatterGap,
}) {
  return {
    textColumn: mode === 'markers+text' ? textColumn : null,
    textPosition: mode === 'markers+text' ? textPosition : DEFAULT_TEXT_POSITION,
    scatterGap: groupColumn ? scatterGap : null,
  };
}

/**
 * Hide stale server validation errors after the user changes mode or grouping.
 * @param {string} message
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string} params.mode
 * @param {string | null} params.groupColumn
 * @returns {string}
 */
export function filterScatterResponseMessage(message, { responseData, mode, groupColumn }) {
  if (!message) return '';

  const appliedMode = responseData?.mode;
  if (appliedMode && appliedMode !== mode) return '';

  if (mode !== 'markers+text' && /text_column/i.test(message)) return '';

  const appliedGroup = responseData?.group_column;
  if (!groupColumn && appliedGroup && /group/i.test(message)) return '';

  return message;
}
