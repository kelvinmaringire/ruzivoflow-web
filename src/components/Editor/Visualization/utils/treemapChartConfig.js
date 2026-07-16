/**
 * Treemap form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/treemap.py (VALID_*, DEFAULT_*).
 *
 * Form payload keys (snake_case): node_item_id, labels_column, parents_column,
 * values_column?, ids_column?, theme, textinfo, branchvalues, pathbar,
 * colorscale?, maxdepth?, input_data.
 *
 * When ids_column is set, parents_column still holds label references; the backend
 * maps them to parent ids before building the Plotly trace (Plotly requires ids).
 */

import { loadFormColumn, pickLineChartOption } from './lineChartConfig';
import { loadOptionalColumn } from './scatterChartConfig';
import { COLORSCALE_OPTIONS } from './heatmapChartConfig';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';
import { identityPlotLayoutPatch } from './plotFigurePatch';

export { COLORSCALE_OPTIONS };

export const DEFAULT_TEXT_INFO = 'label+value';
export const DEFAULT_BRANCH_VALUES = 'remainder';
/** Keep in sync with treemap.py TREEMAP_ROOT_COLOR */
export const TREEMAP_ROOT_COLOR = 'rgba(0,0,0,0)';

/** @type {ReadonlySet<string>} */
export const VALID_BRANCHVALUES = new Set(['remainder', 'total']);

/** @type {ReadonlySet<string>} */
export const VALID_TEXTINFO = new Set([
  'label',
  'text',
  'value',
  'current path',
  'percent parent',
  'percent entry',
  'percent root',
  'label+value',
  'label+value+percent parent',
  'label+value+percent entry',
  'label+value+percent root',
  'label+value+percent parent+percent entry',
  'label+percent parent',
  'label+percent entry',
  'label+percent root',
  'none',
]);

/** @type {{ label: string, value: string }[]} */
export const TREEMAP_TEXT_INFO_OPTIONS = [
  { label: 'Label only', value: 'label' },
  { label: 'Label + value', value: 'label+value' },
  { label: 'Label + percent parent', value: 'label+percent parent' },
  { label: 'Label + percent entry', value: 'label+percent entry' },
  {
    label: 'Label + value + percents',
    value: 'label+value+percent parent+percent entry',
  },
  { label: 'Current path', value: 'current path' },
  { label: 'None', value: 'none' },
];

/** @type {{ label: string, value: string }[]} */
export const BRANCH_VALUES_OPTIONS = [
  { label: 'Remainder', value: 'remainder' },
  { label: 'Total', value: 'total' },
];

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
export function resolveOptionalColorscale(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  const scale = raw.trim();
  return scale || null;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function clampMaxDepth(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.round(n);
}

/**
 * Mirrors treemap._resolve_bool for pathbar (default true).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function resolvePathBar(raw) {
  if (raw == null) return true;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
  }
  return Boolean(raw);
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeTextInfo(raw) {
  if (typeof raw !== 'string') return DEFAULT_TEXT_INFO;
  const info = raw.trim().toLowerCase();
  return pickLineChartOption(info, VALID_TEXTINFO, DEFAULT_TEXT_INFO);
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeBranchValues(raw) {
  if (typeof raw !== 'string') return DEFAULT_BRANCH_VALUES;
  const val = raw.trim().toLowerCase();
  return pickLineChartOption(val, VALID_BRANCHVALUES, DEFAULT_BRANCH_VALUES);
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   labelsColumn: string | null,
 *   parentsColumn: string | null,
 *   valuesColumn: string | null,
 *   idsColumn: string | null,
 *   textInfo: string,
 *   branchValues: string,
 *   colorscale: string | null,
 *   maxDepth: number | null,
 *   pathBar: boolean,
 * }}
 */
export function parseTreemapFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      labelsColumn: null,
      parentsColumn: null,
      valuesColumn: null,
      idsColumn: null,
      textInfo: DEFAULT_TEXT_INFO,
      branchValues: DEFAULT_BRANCH_VALUES,
      colorscale: null,
      maxDepth: null,
      pathBar: true,
    };
  }

  return {
    labelsColumn: loadFormColumn(
      fd,
      'labels_column',
      'labelsColumn',
      'label_column',
      'labelColumn',
    ),
    parentsColumn: loadFormColumn(
      fd,
      'parents_column',
      'parentsColumn',
      'parent_column',
      'parentColumn',
    ),
    valuesColumn: loadOptionalColumn(
      fd.values_column ?? fd.valuesColumn ?? fd.value_column ?? fd.valueColumn,
    ),
    idsColumn: loadOptionalColumn(
      fd.ids_column ?? fd.idsColumn ?? fd.id_column ?? fd.idColumn,
    ),
    textInfo: normalizeTextInfo(fd.textinfo ?? fd.text_info ?? fd.textInfo),
    branchValues: normalizeBranchValues(
      fd.branchvalues ?? fd.branch_values ?? fd.branchValues,
    ),
    colorscale: resolveOptionalColorscale(
      fd.colorscale ?? fd.color_scale ?? fd.colorScale,
    ),
    maxDepth: clampMaxDepth(fd.maxdepth ?? fd.max_depth ?? fd.maxDepth),
    pathBar: resolvePathBar(fd.pathbar ?? fd.path_bar ?? fd.pathBar),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.labelsColumn
 * @param {string | null} params.parentsColumn
 * @param {string | null} params.valuesColumn
 * @param {string | null} params.idsColumn
 * @param {string} params.theme
 * @param {string} params.textInfo
 * @param {string} params.branchValues
 * @param {string | null} params.colorscale
 * @param {number | null} params.maxDepth
 * @param {boolean} params.pathBar
 */
export function buildTreemapFormPayload({
  item,
  sourceItem,
  labelsColumn,
  parentsColumn,
  valuesColumn,
  idsColumn,
  theme,
  textInfo,
  branchValues,
  colorscale,
  maxDepth,
  pathBar,
}) {
  const payload = {
    node_item_id: item.id,
    labels_column: labelsColumn,
    parents_column: parentsColumn,
    theme,
    textinfo: textInfo,
    branchvalues: branchValues,
    pathbar: pathBar,
    input_data: sourceItem?.response_data || {},
  };

  if (valuesColumn) payload.values_column = valuesColumn;
  if (idsColumn) payload.ids_column = idsColumn;
  if (colorscale) payload.colorscale = colorscale;

  const depth = clampMaxDepth(maxDepth);
  if (depth != null) payload.maxdepth = depth;

  return payload;
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.labelsColumn]
 * @param {string | null} [params.parentsColumn]
 * @param {string | null} [params.valuesColumn]
 * @returns {string}
 */
export function buildTreemapMetaLabel({
  responseData,
  labelsColumn,
  parentsColumn,
  valuesColumn,
}) {
  const labels = pickRenderKeyValue(
    responseData,
    labelsColumn,
    'labels_column',
    'labelsColumn',
    'label_column',
    'labelColumn',
  );
  const parents = pickRenderKeyValue(
    responseData,
    parentsColumn,
    'parents_column',
    'parentsColumn',
    'parent_column',
    'parentColumn',
  );
  const values = pickRenderKeyValue(
    responseData,
    valuesColumn,
    'values_column',
    'valuesColumn',
    'value_column',
    'valueColumn',
  );
  if (!labels || !parents) return '';
  return values ? `${labels} → ${parents} · ${values}` : `${labels} → ${parents}`;
}

/**
 * @param {string | null} labelsColumn
 * @param {string | null} parentsColumn
 * @param {string | null} valuesColumn
 * @param {string | null} idsColumn
 * @returns {boolean}
 */
export function treemapCanApply(labelsColumn, parentsColumn, valuesColumn, idsColumn) {
  if (!labelsColumn || !parentsColumn) return false;
  if (labelsColumn === parentsColumn) return false;
  const used = new Set([labelsColumn, parentsColumn]);
  if (valuesColumn && used.has(valuesColumn)) return false;
  if (idsColumn && used.has(idsColumn)) return false;
  return true;
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {{ data?: object[] } | null | undefined} [params.plotlyFigure]
 * @param {string | null} [params.labelsColumn]
 * @param {string | null} [params.parentsColumn]
 * @param {string | null} [params.valuesColumn]
 * @param {string | null} [params.idsColumn]
 * @param {string} [params.theme]
 * @param {string} [params.textInfo]
 * @param {string} [params.branchValues]
 * @param {string | null} [params.colorscale]
 * @param {number | null} [params.maxDepth]
 * @param {boolean} [params.pathBar]
 */
export function buildTreemapRenderKeyExtra({
  responseData,
  plotlyFigure,
  labelsColumn,
  parentsColumn,
  valuesColumn,
  idsColumn,
  theme,
  textInfo,
  branchValues,
  colorscale,
  maxDepth,
  pathBar,
}) {
  const trace = plotlyFigure?.data?.[0];
  return {
    labels: pickRenderKeyValue(
      responseData,
      labelsColumn,
      'labels_column',
      'labelsColumn',
      'label_column',
      'labelColumn',
    ),
    parents: pickRenderKeyValue(
      responseData,
      parentsColumn,
      'parents_column',
      'parentsColumn',
      'parent_column',
      'parentColumn',
    ),
    values: pickRenderKeyValue(
      responseData,
      valuesColumn,
      'values_column',
      'valuesColumn',
      'value_column',
      'valueColumn',
    ),
    ids: pickRenderKeyValue(
      responseData,
      idsColumn,
      'ids_column',
      'idsColumn',
      'id_column',
      'idColumn',
    ),
    theme: pickRenderKeyTheme(responseData, theme),
    textinfo: pickRenderKeyValue(responseData, textInfo, 'textinfo', 'text_info', 'textInfo'),
    branchvalues: pickRenderKeyValue(
      responseData,
      branchValues,
      'branchvalues',
      'branch_values',
      'branchValues',
    ),
    colorscale: pickRenderKeyValue(responseData, colorscale, 'colorscale', 'color_scale', 'colorScale'),
    maxdepth: pickRenderKeyValue(responseData, maxDepth, 'maxdepth', 'max_depth', 'maxDepth'),
    pathbar: pickRenderKeyValue(responseData, pathBar, 'pathbar', 'path_bar', 'pathBar'),
    labelsLen: trace?.labels?.length ?? 0,
    valuesLen: trace?.values?.length ?? 0,
  };
}

/**
 * Plotly treemap requires parent ids when ids are supplied. Cached figures may
 * still store label references in parents; map them before Plotly.react.
 * @param {string[]} labels
 * @param {string[]} parents
 * @param {string[]} ids
 * @returns {string[]}
 */
export function mapTreemapParentLabelsToIds(labels, parents, ids) {
  const labelToId = new Map();
  const duplicateLabels = new Set();
  labels.forEach((label, index) => {
    const id = ids[index];
    if (labelToId.has(label) && labelToId.get(label) !== id) {
      duplicateLabels.add(label);
    } else {
      labelToId.set(label, id);
    }
  });

  return parents.map((parent) => {
    if (!parent) return '';
    if (duplicateLabels.has(parent)) return parent;
    if (ids.includes(parent)) return parent;
    return labelToId.get(parent) ?? parent;
  });
}

/**
 * @param {string[]} labels
 * @param {string[]} parents
 * @param {string[]} ids
 * @returns {boolean}
 */
function treemapParentsNeedIdMapping(labels, parents, ids) {
  const idSet = new Set(ids);
  const labelSet = new Set(labels);
  return parents.some((parent) => parent && !idSet.has(parent) && labelSet.has(parent));
}

/**
 * Plotly defaults root_color to lightgrey (#d3d3d3), which clashes with white
 * labels on dark themes. Patch cached figures before Plotly.react.
 * @param {object[] | null | undefined} data
 * @returns {object[] | null | undefined}
 */
function patchTreemapPlotDataTraces(data) {
  if (!Array.isArray(data)) return data;
  return data.map((trace) => {
    if (trace?.type !== 'treemap') return trace;
    const root = trace.root && typeof trace.root === 'object'
      ? { ...trace.root, color: TREEMAP_ROOT_COLOR }
      : { color: TREEMAP_ROOT_COLOR };

    let { parents } = trace;
    const { labels, ids } = trace;
    if (
      Array.isArray(labels)
      && Array.isArray(parents)
      && Array.isArray(ids)
      && ids.length > 0
      && treemapParentsNeedIdMapping(labels, parents, ids)
    ) {
      parents = mapTreemapParentLabelsToIds(labels, parents, ids);
    }

    return {
      ...trace,
      root,
      root_color: TREEMAP_ROOT_COLOR,
      parents,
    };
  });
}

export const patchTreemapPlotLayout = identityPlotLayoutPatch;

/**
 * @param {{ data: object[] | null | undefined }} params
 * @returns {object[] | null | undefined}
 */
export function patchTreemapPlotData({ data }) {
  return patchTreemapPlotDataTraces(data);
}
