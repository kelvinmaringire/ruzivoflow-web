/** Shared Plotly table preview settings and pure helpers for editor nodes. */

export const PREVIEW_ROW_OPTIONS = [
  { label: '5 rows', value: 5 },
  { label: '10 rows', value: 10 },
];

/** Node panels where the table preview starts collapsed (main content is elsewhere). */
export const TABLE_PREVIEW_COLLAPSED_PANEL_KEYS = new Set([
  'inspect',
]);

export function isTablePreviewCollapsedByDefault(panelKey) {
  if (!panelKey) return false;
  return TABLE_PREVIEW_COLLAPSED_PANEL_KEYS.has(String(panelKey).toLowerCase());
}

export const PLOTLY_TABLE_CONFIG = {
  responsive: true,
  displayModeBar: false,
  displaylogo: false,
};

export const TABLE_MIN_COL_WIDTH = 80;
export const TABLE_MAX_COL_WIDTH = 360;
export const TABLE_WRAP_CHARS = 42;
export const TABLE_HEADER_WRAP_CHARS = 36;
export const TABLE_CHAR_PX = 7.5;
export const TABLE_CELL_PADDING_PX = 24;
export const TABLE_BASE_ROW_HEIGHT = 28;
export const TABLE_LINE_HEIGHT = 16;
export const TABLE_HEADER_HEIGHT = 36;
export const TABLE_MAX_HEIGHT = 720;

let plotlyModule = null;

export async function getPlotly() {
  if (!plotlyModule) {
    plotlyModule = (await import('plotly.js-dist-min')).default;
  }
  return plotlyModule;
}

export function normalizePreviewRows(value) {
  const n = Number(value);
  if (n === 10) return 10;
  return 5;
}

export function previewRowsPayload(value) {
  return { preview_max_rows: normalizePreviewRows(value) };
}

/** Backend-owned row cap; do not derive from preview toggle. */
export function readMaxRowsFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return null;
  const raw = fd.max_rows ?? fd.maxRows;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function readPreviewMaxRowsFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return null;
  const raw = fd.preview_max_rows ?? fd.previewMaxRows;
  if (raw == null || raw === '') return null;
  return normalizePreviewRows(raw);
}

export function previewRowsLabel(value) {
  return `${normalizePreviewRows(value)} rows`;
}

function parseJsonValue(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/** Backend returns `plotly_figure` or legacy `figure` / `plotly`. */
function coercePlotlyFigure(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') return parseJsonValue(value);
  return null;
}

function isPlotlyTableTrace(trace) {
  if (!trace || typeof trace !== 'object') return false;
  if (trace.type === 'table') return true;
  return Array.isArray(trace.cells?.values) && trace.cells.values.length > 0;
}

function normalizePlotlyTableFigure(fig) {
  if (!fig || typeof fig !== 'object' || !Array.isArray(fig.data)) return null;
  const trace = fig.data[0];
  if (!isPlotlyTableTrace(trace)) return null;
  if (trace.type === 'table') return fig;
  return {
    ...fig,
    data: [{ ...trace, type: 'table' }, ...fig.data.slice(1)],
  };
}

export function extractPlotlyTableFigure(responseData) {
  const rd = responseData;
  if (!rd || typeof rd !== 'object') return null;
  const raw = coercePlotlyFigure(rd.plotly_figure)
    ?? coercePlotlyFigure(rd.figure)
    ?? coercePlotlyFigure(rd.plotly);
  return normalizePlotlyTableFigure(raw);
}

/** Limit visible body rows for preview toggles (5 / 10). */
export function slicePlotlyTableFigure(fig, maxRows) {
  if (!fig || maxRows == null) return fig;
  const limit = normalizePreviewRows(maxRows);
  const trace = fig.data?.[0];
  const rawCells = trace?.cells?.values;
  if (!Array.isArray(rawCells)) return fig;
  const rowCount = Array.isArray(rawCells[0]) ? rawCells[0].length : 0;
  if (rowCount <= limit) return fig;

  const slicedCells = rawCells.map((col) => (
    Array.isArray(col) ? col.slice(0, limit) : col
  ));

  return {
    ...fig,
    data: [{
      ...trace,
      cells: {
        ...trace.cells,
        values: slicedCells,
      },
    }],
  };
}

export function hasTablePreviewData(responseData) {
  if (!responseData) return false;
  return extractPlotlyTableFigure(responseData) != null || Boolean(responseData.html_table);
}

function plotlyHeaderLabel(headerCol) {
  if (Array.isArray(headerCol)) return String(headerCol[0] ?? '');
  return String(headerCol ?? '');
}

function formatPreviewCell(value) {
  if (value == null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function coerceNestedCellValue(value) {
  if (Array.isArray(value)) return value;
  const parsed = parseJsonValue(value);
  return parsed ?? value;
}

/** Row objects from a Plotly table figure (upstream previews). */
export function extractPlotlyTableAsRecords(responseData) {
  const fig = extractPlotlyTableFigure(responseData);
  if (!fig) return null;
  const trace = fig.data[0];
  const headers = trace.header?.values ?? [];
  const cells = trace.cells?.values ?? [];
  const colNames = headers.map(plotlyHeaderLabel);
  const rowCount = Array.isArray(cells[0]) ? cells[0].length : 0;
  if (!colNames.length || rowCount === 0) return null;

  const records = [];
  for (let r = 0; r < rowCount; r += 1) {
    const row = {};
    colNames.forEach((name, c) => {
      row[name] = coerceNestedCellValue(cells[c]?.[r]);
    });
    records.push(row);
  }
  return records;
}

/** Tabular arrays from common backend preview keys. */
export function extractPreviewRecords(responseData) {
  if (!responseData || typeof responseData !== 'object') return null;
  const candidates = [
    responseData.records,
    responseData.rows,
    responseData.preview,
    responseData.preview_rows,
    responseData.sample,
    responseData.data,
  ];
  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    if (Array.isArray(candidate) && candidate.length > 0 && typeof candidate[0] === 'object') {
      return candidate;
    }
  }
  return null;
}

/** Build a Plotly table figure from row objects. */
export function buildPlotlyTableFigureFromRecords(records, columnNames = null) {
  if (!Array.isArray(records) || records.length === 0) return null;
  const cols = Array.isArray(columnNames) && columnNames.length
    ? columnNames
    : [...new Set(records.flatMap((row) => Object.keys(row || {})))];
  if (!cols.length) return null;

  const cellValues = cols.map((col) => records.map((row) => formatPreviewCell(row?.[col])));

  return {
    data: [{
      type: 'table',
      header: {
        values: [cols],
        align: 'left',
      },
      cells: {
        values: cellValues,
        align: 'left',
      },
    }],
    layout: {
      margin: {
        l: 8, r: 8, t: 8, b: 8,
      },
    },
  };
}

/** Explode list-of-object columns into flat rows (matches Flatten node semantics). */
export function flattenRecords(records, nestedColumns) {
  if (!Array.isArray(records) || !Array.isArray(nestedColumns) || nestedColumns.length === 0) {
    return records;
  }

  let rows = records.map((record) => ({ ...record }));

  nestedColumns.forEach((nestedCol) => {
    const next = [];
    rows.forEach((row) => {
      const raw = coerceNestedCellValue(row[nestedCol]);
      const base = { ...row };
      delete base[nestedCol];

      if (!Array.isArray(raw) || raw.length === 0) {
        next.push({ ...base, [nestedCol]: raw ?? null });
        return;
      }

      raw.forEach((item) => {
        if (item != null && typeof item === 'object' && !Array.isArray(item)) {
          next.push({ ...base, ...item });
        } else {
          next.push({ ...base, [nestedCol]: item });
        }
      });
    });
    rows = next;
  });

  return rows;
}

/**
 * Normalize backend `response_data` for PlotlyTablePreview:
 * parse string figures, use preview record arrays, or build from upstream + flatten config.
 */
export function resolveTablePreviewResponse(responseData, options = {}) {
  if (!responseData) return null;

  let rd = responseData;
  if (typeof rd === 'string') {
    rd = parseJsonValue(rd) ?? responseData;
  }
  if (!rd || typeof rd !== 'object') return null;

  const normalized = { ...rd };
  const parsedFigure = parseJsonValue(normalized.plotly_figure)
    ?? parseJsonValue(normalized.figure)
    ?? parseJsonValue(normalized.plotly);
  if (parsedFigure && typeof parsedFigure === 'object') {
    normalized.plotly_figure = parsedFigure;
  }

  if (hasTablePreviewData(normalized)) return normalized;

  const previewRecords = extractPreviewRecords(normalized);
  if (previewRecords?.length) {
    const fig = buildPlotlyTableFigureFromRecords(
      previewRecords,
      normalized.stats?.column_names,
    );
    if (fig) return { ...normalized, plotly_figure: fig };
  }

  const {
    upstreamResponseData = null,
    nestedColumns = [],
  } = options;

  if (
    normalized.stats?.column_names?.length
    && nestedColumns.length
    && upstreamResponseData
  ) {
    const upstreamRecords = extractPlotlyTableAsRecords(upstreamResponseData)
      ?? extractPreviewRecords(upstreamResponseData);
    if (upstreamRecords?.length) {
      const flattened = flattenRecords(upstreamRecords, nestedColumns);
      const fig = buildPlotlyTableFigureFromRecords(
        flattened,
        normalized.stats.column_names,
      );
      if (fig) return { ...normalized, plotly_figure: fig };
    }
  }

  return normalized;
}

export function buildPlotFigureRenderKey(fig, extra = {}) {
  if (!fig) return '';
  try {
    const trace = fig.data?.[0];
    const headers = trace?.header?.values ?? [];
    const cells = trace?.cells?.values ?? [];
    return JSON.stringify({
      headers,
      cells,
      ...extra,
    });
  } catch {
    return 'table';
  }
}

/** Stable signature for preview reactivity when `response_data` is updated in place. */
export function buildTablePreviewSignature(responseData, extra = {}) {
  if (!responseData) return '';
  const rd = resolveTablePreviewResponse(responseData) ?? responseData;
  if (!rd || typeof rd !== 'object') return '';

  try {
    const fig = extractPlotlyTableFigure(rd);
    const previewRecords = extractPreviewRecords(rd);
    return JSON.stringify({
      stats: rd.stats ?? null,
      html_table: rd.html_table ?? null,
      preview_max_rows: rd.preview_max_rows ?? null,
      figureKey: fig ? buildPlotFigureRenderKey(fig) : null,
      previewRecords: previewRecords ?? null,
      ...extra,
    });
  } catch {
    return '';
  }
}

function coerceStatCount(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function plotlyFigureDimensions(responseData) {
  const fig = extractPlotlyTableFigure(responseData);
  if (!fig) return null;
  const trace = fig.data?.[0];
  const headers = trace?.header?.values ?? [];
  const cells = trace?.cells?.values ?? [];
  const columns = Math.max(headers.length, cells.length);
  const rows = Array.isArray(cells[0]) ? cells[0].length : 0;
  if (!columns && !rows) return null;
  return { rows: rows || null, columns: columns || null };
}

/** Dataset row/column counts from backend stats or preview payload fallbacks. */
export function extractTablePreviewStats(responseData) {
  if (!responseData || typeof responseData !== 'object') return null;

  const { stats } = responseData;
  let rows = coerceStatCount(stats?.rows);
  let columns = coerceStatCount(stats?.columns);

  if (columns == null && Array.isArray(stats?.column_names) && stats.column_names.length) {
    columns = stats.column_names.length;
  }

  const fromFigure = plotlyFigureDimensions(responseData);
  if (rows == null && fromFigure?.rows != null) rows = fromFigure.rows;
  if (columns == null && fromFigure?.columns != null) columns = fromFigure.columns;

  const previewRecords = extractPreviewRecords(responseData);
  if (rows == null && previewRecords?.length) rows = previewRecords.length;
  if (columns == null && previewRecords?.length) {
    columns = new Set(previewRecords.flatMap((row) => Object.keys(row || {}))).size;
  }

  if (rows == null && columns == null) return null;
  return { rows, columns };
}

export function hasTablePreviewStats(responseData) {
  const stats = extractTablePreviewStats(responseData);
  return stats != null && (stats.rows != null || stats.columns != null);
}

export function previewRowLabelFromResponse(responseData, activePreviewRows) {
  const previewLimit = normalizePreviewRows(
    activePreviewRows ?? responseData?.preview_max_rows,
  );
  const datasetStats = extractTablePreviewStats(responseData);
  const totalRows = datasetStats?.rows;
  const totalColumns = datasetStats?.columns;
  const figureRows = plotlyFigureDimensions(responseData)?.rows;

  let showing = previewLimit;
  if (figureRows != null) showing = Math.min(showing, figureRows);
  if (totalRows != null) showing = Math.min(showing, totalRows);

  const columnsSuffix = totalColumns != null
    ? ` & ${totalColumns} column${totalColumns === 1 ? '' : 's'}`
    : '';

  if (totalRows != null && totalRows > showing) {
    return `Showing ${showing} of ${totalRows} rows${columnsSuffix}`;
  }
  return `Showing ${showing} rows${columnsSuffix}`;
}

function stripHtmlBreaks(text) {
  return String(text ?? '').replace(/<br\s*\/?>/gi, ' ');
}

function countWrappedLines(text) {
  const parts = String(text ?? '').split(/<br\s*\/?>/i);
  return parts.length || 1;
}

/** Insert Plotly-friendly <br> breaks so long values are not clipped in fixed cells. */
export function wrapCellText(value, maxChars = TABLE_WRAP_CHARS) {
  const plain = stripHtmlBreaks(value).trim();
  if (!plain) return '';
  if (plain.length <= maxChars) return plain;

  const parts = [];
  let remaining = plain;
  while (remaining.length > maxChars) {
    let breakAt = remaining.lastIndexOf(' ', maxChars);
    if (breakAt < Math.floor(maxChars * 0.35)) {
      breakAt = maxChars;
    }
    parts.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) parts.push(remaining);
  return parts.join('<br>');
}

function headerText(headerCol) {
  if (Array.isArray(headerCol)) return String(headerCol[0] ?? '');
  return String(headerCol ?? '');
}

function longestLineLength(text) {
  const lines = String(text ?? '').split(/<br\s*\/?>/i);
  let maxLen = 0;
  lines.forEach((line) => {
    maxLen = Math.max(maxLen, stripHtmlBreaks(line).length);
  });
  return maxLen;
}

function widthForLongestLine(longestLineChars) {
  const chars = Math.max(longestLineChars, 6);
  return Math.round(
    Math.min(
      TABLE_MAX_COL_WIDTH,
      Math.max(TABLE_MIN_COL_WIDTH, (chars * TABLE_CHAR_PX) + TABLE_CELL_PADDING_PX),
    ),
  );
}

function computeColumnWidths(headers, cells, hostWidth) {
  const colCount = Math.max(headers.length, cells.length);
  const longestLines = [];

  for (let c = 0; c < colCount; c += 1) {
    let maxLen = longestLineLength(headerText(headers[c]));
    const col = cells[c] || [];
    col.forEach((cell) => {
      maxLen = Math.max(maxLen, longestLineLength(cell));
    });
    longestLines.push(maxLen);
  }

  const totalWeight = longestLines.reduce((sum, len) => sum + len, 0) || 1;
  const usable = Math.max(hostWidth - 32, colCount * TABLE_MIN_COL_WIDTH);

  return longestLines.map((lineLen) => {
    const proportional = (lineLen / totalWeight) * usable;
    const contentWidth = widthForLongestLine(lineLen);
    return Math.round(
      Math.min(TABLE_MAX_COL_WIDTH, Math.max(contentWidth, proportional)),
    );
  });
}

function computeHeaderHeight(headers) {
  let maxLines = 1;
  headers.forEach((headerCol) => {
    maxLines = Math.max(maxLines, countWrappedLines(headerText(headerCol)));
  });
  return TABLE_HEADER_HEIGHT + ((maxLines - 1) * TABLE_LINE_HEIGHT);
}

function computeRowHeights(cells, colCount, rowCount) {
  const heights = [];
  for (let r = 0; r < rowCount; r += 1) {
    let maxLines = 1;
    for (let c = 0; c < colCount; c += 1) {
      const col = cells[c] || [];
      maxLines = Math.max(maxLines, countWrappedLines(col[r]));
    }
    heights.push(TABLE_BASE_ROW_HEIGHT + ((maxLines - 1) * TABLE_LINE_HEIGHT));
  }
  return heights;
}

/** Widen columns by content and wrap long cell text before Plotly renders the table. */
export function prepareTableRenderPayload(fig, hostWidth, maxRows = null) {
  const sourceFig = maxRows != null ? slicePlotlyTableFigure(fig, maxRows) : fig;
  const trace = sourceFig.data[0];
  const headers = trace.header?.values ?? [];
  const rawCells = trace.cells?.values ?? [];
  const colCount = Math.max(headers.length, rawCells.length);
  const rowCount = Array.isArray(rawCells[0]) ? rawCells[0].length : 0;
  const cellCount = colCount * Math.max(rowCount, 1);
  const useFastPath = colCount > 36 || cellCount > 360;
  const formatCell = (value, maxChars = TABLE_WRAP_CHARS) => {
    const text = stripHtmlBreaks(value);
    return useFastPath ? text : wrapCellText(value, maxChars);
  };

  const wrappedHeaders = headers.map((headerCol) => [
    formatCell(headerText(headerCol), TABLE_HEADER_WRAP_CHARS),
  ]);

  const cells = rawCells.map((col) => (
    Array.isArray(col) ? col.map((value) => formatCell(value)) : []
  ));

  const columnwidth = computeColumnWidths(wrappedHeaders, cells, hostWidth);
  const headerHeight = computeHeaderHeight(wrappedHeaders);
  const rowHeights = computeRowHeights(cells, colCount, rowCount);
  const totalWidth = columnwidth.reduce((sum, width) => sum + width, 0);
  const totalHeight = headerHeight
    + rowHeights.reduce((sum, height) => sum + height, 0)
    + 12;
  const needsHorizontalScroll = totalWidth > hostWidth - 8;

  const preparedTrace = {
    ...trace,
    columnwidth,
    header: {
      ...trace.header,
      values: wrappedHeaders,
      align: trace.header?.align ?? 'left',
      height: headerHeight,
    },
    cells: {
      ...trace.cells,
      values: cells,
      align: trace.cells?.align ?? 'left',
      height: rowHeights.length ? rowHeights : TABLE_BASE_ROW_HEIGHT,
    },
  };

  return {
    data: [preparedTrace],
    layout: {
      width: needsHorizontalScroll ? totalWidth + 16 : undefined,
      height: Math.min(TABLE_MAX_HEIGHT, Math.max(120, totalHeight)),
    },
    config: needsHorizontalScroll
      ? { ...PLOTLY_TABLE_CONFIG, responsive: false }
      : PLOTLY_TABLE_CONFIG,
  };
}

export function buildPlotlyTableLayout(fig, preparedLayout) {
  return {
    ...fig.layout,
    ...preparedLayout,
    autosize: !preparedLayout.width,
    margin: {
      l: 8, r: 8, t: 8, b: 8,
    },
    paper_bgcolor: fig.layout?.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: fig.layout?.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };
}
