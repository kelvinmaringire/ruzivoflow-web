/**
 * Heatmap form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/heatmap.py (VALID_*, DEFAULT_*).
 */

import { loadFormColumn, pickLineChartOption } from './lineChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';

export const DEFAULT_COLORSCALE = 'Hot';

/** @type {ReadonlySet<string>} */
export const VALID_COLORSCALES = new Set([
  'Viridis',
  'Cividis',
  'Plasma',
  'Inferno',
  'Magma',
  'Hot',
  'YlOrRd',
  'YlGnBu',
  'Blues',
  'Greens',
  'Greys',
  'Portland',
  'Blackbody',
  'Electric',
  'Picnic',
  'Rainbow',
]);

/** @type {{ label: string, value: string }[]} */
export const COLORSCALE_OPTIONS = [
  { label: 'Viridis', value: 'Viridis' },
  { label: 'Cividis', value: 'Cividis' },
  { label: 'Plasma', value: 'Plasma' },
  { label: 'Inferno', value: 'Inferno' },
  { label: 'Magma', value: 'Magma' },
  { label: 'Hot', value: 'Hot' },
  { label: 'YlOrRd', value: 'YlOrRd' },
  { label: 'YlGnBu', value: 'YlGnBu' },
  { label: 'Blues', value: 'Blues' },
  { label: 'Greens', value: 'Greens' },
  { label: 'Greys', value: 'Greys' },
  { label: 'Portland', value: 'Portland' },
  { label: 'Blackbody', value: 'Blackbody' },
  { label: 'Electric', value: 'Electric' },
  { label: 'Picnic', value: 'Picnic' },
  { label: 'Rainbow', value: 'Rainbow' },
];

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function resolveShowScale(raw) {
  if (raw == null) return true;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
  }
  return Boolean(raw);
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   xColumn: string | null,
 *   yColumn: string | null,
 *   zColumn: string | null,
 *   colorscale: string,
 *   showScale: boolean,
 *   reverseScale: boolean,
 *   hoverOnGaps: boolean,
 * }}
 */
export function parseHeatmapFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      xColumn: null,
      yColumn: null,
      zColumn: null,
      colorscale: DEFAULT_COLORSCALE,
      showScale: true,
      reverseScale: false,
      hoverOnGaps: false,
    };
  }

  return {
    xColumn: loadFormColumn(fd, 'x_column', 'xColumn'),
    yColumn: loadFormColumn(fd, 'y_column', 'yColumn'),
    zColumn: loadFormColumn(fd, 'z_column', 'zColumn', 'values_column', 'valuesColumn'),
    colorscale: pickLineChartOption(
      fd.colorscale ?? fd.color_scale ?? fd.colorScale,
      VALID_COLORSCALES,
      DEFAULT_COLORSCALE,
    ),
    showScale: resolveShowScale(fd.showscale ?? fd.show_scale ?? fd.showScale),
    reverseScale: Boolean(fd.reversescale ?? fd.reverse_scale ?? fd.reverseScale),
    hoverOnGaps: Boolean(fd.hoverongaps ?? fd.hover_on_gaps ?? fd.hoverOnGaps),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.xColumn
 * @param {string | null} params.yColumn
 * @param {string | null} params.zColumn
 * @param {string} params.theme
 * @param {string} params.colorscale
 * @param {boolean} params.showScale
 * @param {boolean} params.reverseScale
 * @param {boolean} params.hoverOnGaps
 */
export function buildHeatmapFormPayload({
  item,
  sourceItem,
  xColumn,
  yColumn,
  zColumn,
  theme,
  colorscale,
  showScale,
  reverseScale,
  hoverOnGaps,
}) {
  return {
    node_item_id: item.id,
    x_column: xColumn,
    y_column: yColumn,
    z_column: zColumn,
    values_column: zColumn,
    theme,
    colorscale,
    showscale: showScale,
    reversescale: reverseScale,
    hoverongaps: hoverOnGaps,
    input_data: sourceItem?.response_data || {},
  };
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @param {string | null} [params.zColumn]
 * @returns {string}
 */
export function buildHeatmapMetaLabel({
  responseData,
  xColumn,
  yColumn,
  zColumn,
}) {
  const x = pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn');
  const y = pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn');
  const z = pickRenderKeyValue(
    responseData,
    zColumn,
    'z_column',
    'zColumn',
    'values_column',
    'valuesColumn',
  );
  if (!x || !y || !z) return '';
  return `${z} by ${y} × ${x}`;
}

/**
 * @param {string | null} xColumn
 * @param {string | null} yColumn
 * @param {string | null} zColumn
 * @returns {boolean}
 */
export function heatmapCanApply(xColumn, yColumn, zColumn) {
  const cols = [xColumn, yColumn, zColumn];
  if (cols.some((c) => !c)) return false;
  return new Set(cols).size === 3;
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.xColumn]
 * @param {string | null} [params.yColumn]
 * @param {string | null} [params.zColumn]
 * @param {string} [params.theme]
 * @param {string} [params.colorscale]
 * @param {boolean} [params.showScale]
 * @param {boolean} [params.reverseScale]
 * @param {boolean} [params.hoverOnGaps]
 */
export function buildHeatmapRenderKeyExtra({
  responseData,
  xColumn,
  yColumn,
  zColumn,
  theme,
  colorscale,
  showScale,
  reverseScale,
  hoverOnGaps,
}) {
  return {
    x: pickRenderKeyValue(responseData, xColumn, 'x_column', 'xColumn'),
    y: pickRenderKeyValue(responseData, yColumn, 'y_column', 'yColumn'),
    z: pickRenderKeyValue(
      responseData,
      zColumn,
      'z_column',
      'zColumn',
      'values_column',
      'valuesColumn',
    ),
    theme: pickRenderKeyTheme(responseData, theme),
    colorscale: pickRenderKeyValue(responseData, colorscale, 'colorscale', 'color_scale', 'colorScale'),
    showscale: pickRenderKeyValue(responseData, showScale, 'showscale', 'show_scale', 'showScale'),
    reversescale: pickRenderKeyValue(
      responseData,
      reverseScale,
      'reversescale',
      'reverse_scale',
      'reverseScale',
    ),
    hoverongaps: pickRenderKeyValue(
      responseData,
      hoverOnGaps,
      'hoverongaps',
      'hover_on_gaps',
      'hoverOnGaps',
    ),
  };
}

export { identityPlotLayoutPatch as patchHeatmapPlotLayout } from './plotFigurePatch';
export { identityPlotDataPatch as patchHeatmapPlotData } from './plotFigurePatch';
