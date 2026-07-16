/**
 * Bar chart form fields.
 * Keep in sync with node_editor/utils/visualization/bar_chart.py.
 *
 * Form payload keys (snake_case): node_item_id, x_column, y_column, theme, input_data.
 */

import { buildXYChartMetaLabel, loadFormColumn, xyChartCanApply } from './lineChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export { xyChartCanApply as barChartCanApply };

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @returns {string}
 */
export function buildBarChartMetaLabel({ responseData, xColumn, yColumn }) {
  return buildXYChartMetaLabel(
    pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
  );
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   xColumn: string | null,
 *   yColumn: string | null,
 * }}
 */
export function parseBarChartFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      xColumn: null,
      yColumn: null,
    };
  }

  return {
    xColumn: loadFormColumn(fd, 'x_column', 'xColumn'),
    yColumn: loadFormColumn(fd, 'y_column', 'yColumn'),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.xColumn
 * @param {string | null} params.yColumn
 * @param {string} params.theme
 */
export function buildBarChartFormPayload({
  item,
  sourceItem,
  xColumn,
  yColumn,
  theme,
}) {
  return {
    node_item_id: item.id,
    x_column: xColumn,
    y_column: yColumn,
    theme,
    input_data: sourceItem?.response_data || {},
  };
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @param {string} [params.theme]
 */
export function buildBarChartRenderKeyExtra({
  responseData,
  xColumn,
  yColumn,
  theme,
}) {
  return {
    x: pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    y: pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
    theme: pickRenderKeyTheme(responseData, theme),
  };
}

export { identityPlotLayoutPatch as patchBarChartPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchBarChartPlotData } from './plotFigurePatch';
