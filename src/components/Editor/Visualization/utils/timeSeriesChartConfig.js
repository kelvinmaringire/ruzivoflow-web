/**
 * Time series form fields and option sets.
 * Keep in sync with node_editor/utils/visualization/time_series.py (VALID_*, DEFAULT_*).
 *
 * Form payload keys (snake_case): node_item_id, x_column, date_column, y_columns,
 * y_column, theme, mode, rangeslider, rangeselector, connect_gaps,
 * x_range_start?, x_range_end?, input_data.
 */

import {
  DEFAULT_LINE_MODE,
  VALID_LINE_MODES,
  LINE_MODE_OPTIONS,
  loadFormColumn,
  pickLineChartOption,
  resolveConnectGaps,
} from './lineChartConfig';
import { LIGHT_CHART_THEMES } from './chartThemes';
import { pickRenderKeyTheme, pickRenderKeyValue } from './plotFigureRenderKey';
import { identityPlotDataPatch } from './plotFigurePatch';

export { LINE_MODE_OPTIONS };

export const DEFAULT_RANGE_SLIDER = true;
export const DEFAULT_RANGE_SELECTOR = true;
export const MAX_Y_COLUMNS = 12;

/** Layout chrome — mirror time_series.py _layout_margins / range control config. */
export const LAYOUT_MARGIN_TOP_WITH_SELECTOR = 96;
export const LAYOUT_MARGIN_TOP_DEFAULT = 56;
export const LAYOUT_MARGIN_BOTTOM_WITH_SLIDER = 80;
export const LAYOUT_MARGIN_BOTTOM_DEFAULT = 48;
export const LAYOUT_MARGIN_LEFT = 56;
export const LAYOUT_MARGIN_RIGHT_DEFAULT = 24;
export const LAYOUT_MARGIN_RIGHT_WITH_LEGEND = 100;
export const RANGE_SLIDER_THICKNESS = 0.065;
export const RANGE_SELECTOR_Y = 1.14;
export const TITLE_Y_WITH_SELECTOR = 0.995;
export const TITLE_Y_DEFAULT = 0.98;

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
 * @param {unknown} val
 * @returns {string | null}
 */
export function loadOptionalString(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

/**
 * Mirrors time_series._resolve_bool with default=True for range toggles.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function resolveRangeToggle(raw) {
  if (raw == null) return true;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') {
    return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
  }
  return Boolean(raw);
}

/**
 * @param {Record<string, unknown>} fd
 * @returns {string[]}
 */
export function parseYColumns(fd) {
  const multi = loadStringArray(fd.y_columns ?? fd.yColumns);
  if (multi.length) return multi.slice(0, MAX_Y_COLUMNS);
  const single = loadFormColumn(fd, 'y_column', 'yColumn');
  return single ? [single] : [];
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {{
 *   dateColumn: string | null,
 *   yColumns: string[],
 *   lineMode: string,
 *   rangeSlider: boolean,
 *   rangeSelector: boolean,
 *   connectGaps: boolean,
 *   xRangeStart: string | null,
 *   xRangeEnd: string | null,
 * }}
 */
export function parseTimeSeriesFormFields(fd) {
  if (!fd || typeof fd !== 'object') {
    return {
      dateColumn: null,
      yColumns: [],
      lineMode: DEFAULT_LINE_MODE,
      rangeSlider: DEFAULT_RANGE_SLIDER,
      rangeSelector: DEFAULT_RANGE_SELECTOR,
      connectGaps: false,
      xRangeStart: null,
      xRangeEnd: null,
    };
  }

  return {
    dateColumn: loadFormColumn(fd, 'date_column', 'dateColumn', 'x_column', 'xColumn'),
    yColumns: parseYColumns(fd),
    lineMode: pickLineChartOption(
      fd.mode ?? fd.line_mode ?? fd.lineMode,
      VALID_LINE_MODES,
      DEFAULT_LINE_MODE,
    ),
    rangeSlider: resolveRangeToggle(
      fd.rangeslider
      ?? fd.range_slider
      ?? fd.rangeSlider
      ?? fd.rangeslider_visible
      ?? fd.rangesliderVisible,
    ),
    rangeSelector: resolveRangeToggle(
      fd.rangeselector ?? fd.range_selector ?? fd.rangeSelector,
    ),
    connectGaps: resolveConnectGaps(fd.connect_gaps ?? fd.connectGaps),
    xRangeStart: loadOptionalString(
      fd.x_range_start ?? fd.xRangeStart ?? fd.range_x_start ?? fd.rangeXStart,
    ),
    xRangeEnd: loadOptionalString(
      fd.x_range_end ?? fd.xRangeEnd ?? fd.range_x_end ?? fd.rangeXEnd,
    ),
  };
}

/**
 * @param {object} params
 * @param {{ id: number }} params.item
 * @param {object | null | undefined} params.sourceItem
 * @param {string | null} params.dateColumn
 * @param {string[]} params.yColumns
 * @param {string} params.theme
 * @param {string} params.lineMode
 * @param {boolean} params.rangeSlider
 * @param {boolean} params.rangeSelector
 * @param {boolean} params.connectGaps
 * @param {string | null} params.xRangeStart
 * @param {string | null} params.xRangeEnd
 */
export function buildTimeSeriesFormPayload({
  item,
  sourceItem,
  dateColumn,
  yColumns,
  theme,
  lineMode,
  rangeSlider,
  rangeSelector,
  connectGaps,
  xRangeStart,
  xRangeEnd,
}) {
  const payload = {
    node_item_id: item.id,
    x_column: dateColumn,
    date_column: dateColumn,
    y_columns: [...yColumns].slice(0, MAX_Y_COLUMNS),
    y_column: yColumns[0] ?? null,
    theme,
    mode: lineMode,
    rangeslider: rangeSlider,
    rangeselector: rangeSelector,
    connect_gaps: connectGaps,
    input_data: sourceItem?.response_data || {},
  };

  if (xRangeStart) payload.x_range_start = xRangeStart;
  if (xRangeEnd) payload.x_range_end = xRangeEnd;

  return payload;
}

/**
 * @param {object | null | undefined} responseData
 * @param {string | null} dateColumn
 * @param {string[]} yColumns
 * @returns {string}
 */
export function buildTimeSeriesMetaLabel(responseData, dateColumn, yColumns) {
  const date = responseData?.x_column || responseData?.date_column || dateColumn;
  const applied = loadStringArray(responseData?.y_columns);
  const series = applied.length ? applied : yColumns;
  if (!date || !series.length) return '';
  if (series.length === 1) return `${series[0]} over ${date}`;
  return `${series.length} series over ${date}`;
}

/**
 * @param {string | null} dateColumn
 * @param {string[]} yColumns
 * @returns {boolean}
 */
export function timeSeriesCanApply(dateColumn, yColumns) {
  if (!dateColumn || !yColumns.length) return false;
  if (yColumns.length > MAX_Y_COLUMNS) return false;
  const used = new Set([dateColumn]);
  return yColumns.every((col) => col && !used.has(col));
}

/**
 * @param {object} params
 * @param {Record<string, unknown> | null | undefined} [params.responseData]
 * @param {string | null} [params.dateColumn]
 * @param {string[]} [params.yColumns]
 * @param {string} [params.theme]
 * @param {string} [params.lineMode]
 * @param {boolean} [params.rangeSlider]
 * @param {boolean} [params.rangeSelector]
 * @param {boolean} [params.connectGaps]
 * @param {string | null} [params.xRangeStart]
 * @param {string | null} [params.xRangeEnd]
 */
export function buildTimeSeriesRenderKeyExtra({
  responseData,
  dateColumn,
  yColumns,
  theme,
  lineMode,
  rangeSlider,
  rangeSelector,
  connectGaps,
  xRangeStart,
  xRangeEnd,
}) {
  return {
    x: pickRenderKeyValue(
      responseData,
      dateColumn,
      'x_column',
      'xColumn',
      'date_column',
      'dateColumn',
    ),
    yCols: pickRenderKeyValue(responseData, yColumns, 'y_columns', 'yColumns'),
    theme: pickRenderKeyTheme(responseData, theme),
    mode: pickRenderKeyValue(responseData, lineMode, 'mode', 'line_mode', 'lineMode'),
    rangeslider: pickRenderKeyValue(
      responseData,
      rangeSlider,
      'rangeslider',
      'range_slider',
      'rangeSlider',
    ),
    rangeselector: pickRenderKeyValue(
      responseData,
      rangeSelector,
      'rangeselector',
      'range_selector',
      'rangeSelector',
    ),
    connect_gaps: pickRenderKeyValue(responseData, connectGaps, 'connect_gaps', 'connectGaps'),
    x_range_start: pickRenderKeyValue(
      responseData,
      xRangeStart,
      'x_range_start',
      'xRangeStart',
    ),
    x_range_end: pickRenderKeyValue(responseData, xRangeEnd, 'x_range_end', 'xRangeEnd'),
  };
}

/**
 * Client-side layout polish for range selector/slider on dark dashboards.
 * Mirrors time_series.py _default_range_selector / _rangeslider_config / _layout_margins.
 * @param {Record<string, unknown>} layout
 * @param {string} [theme]
 */
export function patchTimeSeriesPlotLayoutChrome(layout, theme = 'plotly_dark') {
  if (!layout || typeof layout !== 'object') return layout;

  const next = { ...layout };
  const xaxis = { ...(next.xaxis ?? {}) };
  const light = LIGHT_CHART_THEMES.has(theme);
  const hasRangeSelector = Boolean(xaxis.rangeselector);
  const hasRangeSlider = Boolean(xaxis.rangeslider?.visible);
  const showLegend = next.showlegend !== false && Boolean(next.legend);

  if (xaxis.rangeselector) {
    xaxis.rangeselector = {
      ...xaxis.rangeselector,
      bgcolor: 'rgba(0,0,0,0)',
      activecolor: light ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.38)',
      bordercolor: light ? 'rgba(100, 116, 139, 0.45)' : 'rgba(148, 163, 184, 0.4)',
      borderwidth: 1,
      x: 0,
      xanchor: 'left',
      y: RANGE_SELECTOR_Y,
      yanchor: 'top',
      font: {
        ...(xaxis.rangeselector.font ?? {}),
        color: light ? '#334155' : '#e2e8f0',
        size: 11,
      },
    };
  }

  if (xaxis.rangeslider?.visible) {
    xaxis.rangeslider = {
      ...xaxis.rangeslider,
      thickness: RANGE_SLIDER_THICKNESS,
      bgcolor: light ? 'rgba(241, 245, 249, 0.95)' : 'rgba(15, 23, 42, 0.92)',
      bordercolor: light ? 'rgba(100, 116, 139, 0.35)' : 'rgba(148, 163, 184, 0.28)',
      borderwidth: 1,
    };
  }

  next.xaxis = xaxis;

  const margin = { ...(next.margin ?? {}) };
  margin.t = Math.max(
    Number(margin.t) || 0,
    hasRangeSelector ? LAYOUT_MARGIN_TOP_WITH_SELECTOR : LAYOUT_MARGIN_TOP_DEFAULT,
  );
  margin.b = Math.max(
    Number(margin.b) || 0,
    hasRangeSlider ? LAYOUT_MARGIN_BOTTOM_WITH_SLIDER : LAYOUT_MARGIN_BOTTOM_DEFAULT,
  );
  margin.l = Math.max(Number(margin.l) || 0, LAYOUT_MARGIN_LEFT);
  margin.r = Math.max(
    Number(margin.r) || 0,
    showLegend ? LAYOUT_MARGIN_RIGHT_WITH_LEGEND : LAYOUT_MARGIN_RIGHT_DEFAULT,
  );
  next.margin = margin;

  const titleText = typeof next.title === 'string'
    ? next.title
    : (next.title?.text ?? '');
  if (titleText) {
    next.title = {
      ...(typeof next.title === 'object' && next.title ? next.title : {}),
      text: titleText,
      x: 0.01,
      xanchor: 'left',
      y: hasRangeSelector ? TITLE_Y_WITH_SELECTOR : TITLE_Y_DEFAULT,
      yanchor: 'top',
      pad: {
        t: 0,
        b: 4,
        l: 0,
        r: 0,
      },
    };
  }

  if (showLegend && next.legend) {
    next.legend = {
      ...next.legend,
      y: 1,
      yanchor: 'top',
    };
  }

  return next;
}

/**
 * @param {object} params
 * @param {Record<string, unknown>} params.layout
 * @param {Record<string, unknown>} [params.responseData]
 * @param {string} [params.theme]
 * @returns {Record<string, unknown>}
 */
export function patchTimeSeriesPlotLayout({
  layout,
  responseData,
  theme,
}) {
  return patchTimeSeriesPlotLayoutChrome(layout, pickRenderKeyTheme(responseData, theme));
}

export const patchTimeSeriesPlotData = identityPlotDataPatch;
