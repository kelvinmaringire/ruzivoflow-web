/**
 * Pie chart form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/pie_chart.py (VALID_*, DEFAULT_*).
 */

import { loadFormColumn, pickLineChartOption, resolveConnectGaps } from './lineChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export const DEFAULT_TEXT_INFO = 'label+percent';
export const DEFAULT_TEXT_POSITION = 'auto';
export const DEFAULT_INSIDE_TEXT_ORIENTATION = 'auto';
export const DEFAULT_HOVER_INFO = 'label+percent';

/** @type {ReadonlySet<string>} */
export const VALID_TEXT_INFO = new Set([
  'none',
  'label',
  'percent',
  'label+percent',
  'value',
  'label+value',
  'value+percent',
  'label+value+percent',
]);

/** @type {ReadonlySet<string>} */
export const VALID_TEXT_POSITIONS = new Set(['auto', 'inside', 'outside', 'none']);

/** @type {ReadonlySet<string>} */
export const VALID_INSIDE_TEXT_ORIENTATIONS = new Set(['auto', 'horizontal', 'radial', 'tangential']);

/** @type {ReadonlySet<string>} */
export const VALID_HOVER_INFO = new Set([
  'label+percent',
  'label+percent+name',
  'label+value',
  'all',
  'none',
  'skip',
]);

/** @type {{ label: string, value: string }[]} */
export const PIE_TEXT_INFO_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Label', value: 'label' },
  { label: 'Percent', value: 'percent' },
  { label: 'Label + percent', value: 'label+percent' },
  { label: 'Value', value: 'value' },
  { label: 'Label + value', value: 'label+value' },
  { label: 'Value + percent', value: 'value+percent' },
  { label: 'Label + value + percent', value: 'label+value+percent' },
];

/** @type {{ label: string, value: string }[]} */
export const TEXT_POSITION_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Inside', value: 'inside' },
  { label: 'Outside', value: 'outside' },
  { label: 'None', value: 'none' },
];

/** @type {{ label: string, value: string }[]} */
export const INSIDE_TEXT_ORIENTATION_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Horizontal', value: 'horizontal' },
  { label: 'Radial', value: 'radial' },
  { label: 'Tangential', value: 'tangential' },
];

/** @type {{ label: string, value: string }[]} */
export const HOVER_INFO_OPTIONS = [
  { label: 'Label + percent', value: 'label+percent' },
  { label: 'Label + percent + name', value: 'label+percent+name' },
  { label: 'Label + value', value: 'label+value' },
  { label: 'All', value: 'all' },
  { label: 'None', value: 'none' },
  { label: 'Skip', value: 'skip' },
];

/**
 * @param {unknown} value
 * @returns {number}
 */
export function clampHole(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(0.95, Math.max(0, n));
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   labelsColumn: string | null,
 *   valuesColumn: string | null,
 *   hole: number,
 *   textInfo: string,
 *   textPosition: string,
 *   insideTextOrientation: string,
 *   hoverInfo: string,
 *   autoMargin: boolean,
 * }}
 */
export function parsePieChartFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      labelsColumn: null,
      valuesColumn: null,
      hole: 0,
      textInfo: DEFAULT_TEXT_INFO,
      textPosition: DEFAULT_TEXT_POSITION,
      insideTextOrientation: DEFAULT_INSIDE_TEXT_ORIENTATION,
      hoverInfo: DEFAULT_HOVER_INFO,
      autoMargin: false,
    };
  }

  return {
    labelsColumn: loadFormColumn(
      fd,
      'labels_column',
      'labelsColumn',
      'x_column',
      'xColumn',
    ),
    valuesColumn: loadFormColumn(
      fd,
      'values_column',
      'valuesColumn',
      'y_column',
      'yColumn',
    ),
    hole: clampHole(fd.hole ?? 0),
    textInfo: pickLineChartOption(
      fd.textinfo ?? fd.text_info ?? fd.textInfo,
      VALID_TEXT_INFO,
      DEFAULT_TEXT_INFO,
    ),
    textPosition: pickLineChartOption(
      fd.textposition ?? fd.text_position ?? fd.textPosition,
      VALID_TEXT_POSITIONS,
      DEFAULT_TEXT_POSITION,
    ),
    insideTextOrientation: pickLineChartOption(
      fd.insidetextorientation ?? fd.inside_text_orientation ?? fd.insideTextOrientation,
      VALID_INSIDE_TEXT_ORIENTATIONS,
      DEFAULT_INSIDE_TEXT_ORIENTATION,
    ),
    hoverInfo: pickLineChartOption(
      fd.hoverinfo ?? fd.hover_info ?? fd.hoverInfo,
      VALID_HOVER_INFO,
      DEFAULT_HOVER_INFO,
    ),
    autoMargin: resolveConnectGaps(fd.automargin ?? fd.auto_margin ?? fd.autoMargin),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.labelsColumn
 * @param {string | null} params.valuesColumn
 * @param {string} params.theme
 * @param {number} params.hole
 * @param {string} params.textInfo
 * @param {string} params.textPosition
 * @param {string} params.insideTextOrientation
 * @param {string} params.hoverInfo
 * @param {boolean} params.autoMargin
 */
export function buildPieChartFormPayload({
  item,
  sourceItem,
  labelsColumn,
  valuesColumn,
  theme,
  hole,
  textInfo,
  textPosition,
  insideTextOrientation,
  hoverInfo,
  autoMargin,
}) {
  return {
    node_item_id: item.id,
    labels_column: labelsColumn,
    values_column: valuesColumn,
    x_column: labelsColumn,
    y_column: valuesColumn,
    theme,
    hole: clampHole(hole),
    textinfo: textInfo,
    textposition: textPosition,
    insidetextorientation: insideTextOrientation,
    hoverinfo: hoverInfo,
    automargin: autoMargin,
    input_data: sourceItem?.response_data || {},
  };
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.labelsColumn]
 * @param {string | null} [params.valuesColumn]
 * @returns {string}
 */
export function buildPieChartMetaLabel({ responseData, labelsColumn, valuesColumn }) {
  const labels = pickRenderKeyValue(
    responseData,
    labelsColumn,
    'labels_column',
    'labelsColumn',
    'x_column',
    'xColumn',
  );
  const values = pickRenderKeyValue(
    responseData,
    valuesColumn,
    'values_column',
    'valuesColumn',
    'y_column',
    'yColumn',
  );
  if (!labels || !values) return '';
  return `${values} by ${labels}`;
}

/**
 * @param {string | null} labelsColumn
 * @param {string | null} valuesColumn
 * @returns {boolean}
 */
export function pieChartCanApply(labelsColumn, valuesColumn) {
  return Boolean(labelsColumn && valuesColumn && labelsColumn !== valuesColumn);
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {{ data?: object[] } | null | undefined} [params.plotlyFigure]
 * @param {string | null} [params.labelsColumn]
 * @param {string | null} [params.valuesColumn]
 * @param {string} [params.theme]
 * @param {number} [params.hole]
 * @param {string} [params.textInfo]
 * @param {string} [params.textPosition]
 * @param {string} [params.insideTextOrientation]
 * @param {string} [params.hoverInfo]
 * @param {boolean} [params.autoMargin]
 */
export function buildPieChartRenderKeyExtra({
  responseData,
  plotlyFigure,
  labelsColumn,
  valuesColumn,
  theme,
  hole,
  textInfo,
  textPosition,
  insideTextOrientation,
  hoverInfo,
  autoMargin,
}) {
  const trace = plotlyFigure?.data?.[0];
  return {
    labels: pickRenderKeyValue(
      responseData,
      labelsColumn,
      'labels_column',
      'labelsColumn',
      'x_column',
      'xColumn',
    ),
    values: pickRenderKeyValue(
      responseData,
      valuesColumn,
      'values_column',
      'valuesColumn',
      'y_column',
      'yColumn',
    ),
    theme: pickRenderKeyTheme(responseData, theme),
    hole: pickRenderKeyValue(responseData, hole, 'hole'),
    textinfo: pickRenderKeyValue(responseData, textInfo, 'textinfo', 'text_info', 'textInfo'),
    textposition: pickRenderKeyValue(
      responseData,
      textPosition,
      'textposition',
      'text_position',
      'textPosition',
    ),
    insidetextorientation: pickRenderKeyValue(
      responseData,
      insideTextOrientation,
      'insidetextorientation',
      'inside_text_orientation',
      'insideTextOrientation',
    ),
    hoverinfo: pickRenderKeyValue(responseData, hoverInfo, 'hoverinfo', 'hover_info', 'hoverInfo'),
    automargin: pickRenderKeyValue(responseData, autoMargin, 'automargin', 'auto_margin', 'autoMargin'),
    labelsLen: trace?.labels?.length ?? 0,
    valuesLen: trace?.values?.length ?? 0,
  };
}

export { identityPlotLayoutPatch as patchPieChartPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchPieChartPlotData } from './plotFigurePatch';
