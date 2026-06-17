/** Shared Plotly table preview settings and pure helpers for editor nodes. */

export const PREVIEW_ROW_OPTIONS = [
  { label: '5 rows', value: 5 },
  { label: '10 rows', value: 10 },
];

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
  const normalized = normalizePreviewRows(value);
  return { preview_max_rows: normalized, max_rows: normalized };
}

export function previewRowsLabel(value) {
  return `${normalizePreviewRows(value)} rows`;
}

/** Backend returns `plotly_figure` or legacy `figure` / `plotly`. */
export function extractPlotlyTableFigure(responseData) {
  const rd = responseData;
  if (!rd || typeof rd !== 'object') return null;
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly ?? null;
  if (!fig || typeof fig !== 'object') return null;
  if (!Array.isArray(fig.data)) return null;
  const trace = fig.data[0];
  if (!trace || trace.type !== 'table') return null;
  return fig;
}

export function hasTablePreviewData(responseData) {
  if (!responseData) return false;
  return extractPlotlyTableFigure(responseData) != null || Boolean(responseData.html_table);
}

export function buildPlotFigureRenderKey(fig, extra = {}) {
  if (!fig) return '';
  try {
    const cells = fig.data?.[0]?.cells?.values;
    return JSON.stringify({
      cols: Array.isArray(cells) ? cells.length : 0,
      rows: Array.isArray(cells?.[0]) ? cells[0].length : 0,
      ...extra,
    });
  } catch {
    return 'table';
  }
}

export function previewRowLabelFromResponse(responseData, fallbackRows) {
  const rd = responseData;
  const fromResponse = rd?.preview_max_rows ?? rd?.max_rows;
  if (fromResponse != null && fromResponse !== '') {
    return previewRowsLabel(fromResponse);
  }
  return previewRowsLabel(fallbackRows);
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
export function prepareTableRenderPayload(fig, hostWidth) {
  const trace = fig.data[0];
  const headers = trace.header?.values ?? [];
  const rawCells = trace.cells?.values ?? [];
  const colCount = Math.max(headers.length, rawCells.length);
  const rowCount = Array.isArray(rawCells[0]) ? rawCells[0].length : 0;

  const wrappedHeaders = headers.map((headerCol) => [
    wrapCellText(headerText(headerCol), TABLE_HEADER_WRAP_CHARS),
  ]);

  const cells = rawCells.map((col) => (
    Array.isArray(col) ? col.map((value) => wrapCellText(value)) : []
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
