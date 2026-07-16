const CONNECT_PREFIX = 'Connect this node to a table that has already run'
  + ' (Read CSV / Excel / JSON, Get API, Filter, Aggregation, or similar)';

export const CONNECT_EMPTY_XY = `${CONNECT_PREFIX} so column names appear for the X and Y axes.`;
export const CONNECT_EMPTY_LABELS_VALUES = `${CONNECT_PREFIX} so column names appear for labels and values.`;
export const CONNECT_EMPTY_VALUES_CATEGORIES = `${CONNECT_PREFIX} so column names appear for values and categories.`;
export const CONNECT_EMPTY_DATE_VALUE = `${CONNECT_PREFIX} so column names appear for the date and value axes.`;
export const CONNECT_EMPTY_XYZ = `${CONNECT_PREFIX} so column names appear for the X, Y, and value axes.`;
export const CONNECT_EMPTY_TREEMAP = `${CONNECT_PREFIX} so column names appear for labels, parents, and values.`;

export const PANEL_COPY = {
  barChart: {
    introText: 'Choose X and Y columns from your connected table. Apply to build an interactive bar chart in the result panel below.',
    settingsHint: 'X axis holds category labels; Y axis should be a numeric column for bar height.',
    applyEmptyHint: 'Select X and Y columns, then click <strong>Apply bar chart</strong>.',
  },
  lineChart: {
    introText: 'Choose X and Y columns from your connected table. Apply to build an interactive line chart in the result panel below.',
    settingsHint: 'X axis is typically dates, categories, or sequence; Y axis should be a numeric column for the line values.',
    applyEmptyHint: 'Select X and Y columns, then click <strong>Apply line chart</strong>.',
  },
  pieChart: {
    introText: 'Choose label and value columns from your connected table. Apply to build an interactive pie chart in the result panel below.',
    settingsHint: 'Labels column holds slice names; values column should be numeric for slice size.',
    applyEmptyHint: 'Select label and value columns, then click <strong>Apply pie chart</strong>.',
  },
  scatterPlot: {
    introText: 'Choose X and Y columns from your connected table. Apply to build an interactive scatter plot in the result panel below.',
    settingsHint: 'X axis holds category labels; Y axis should be a numeric column for vertical coordinates. For Markers + text labels mode, a label column is required. Optional color and group columns add dimensions.',
    applyEmptyHint: 'Select X and Y columns, then click <strong>Apply scatter plot</strong>.',
  },
  boxPlot: {
    introText: 'Choose numeric value columns and optional category columns from your connected table. Apply to build a box plot in the result panel below.',
    settingsHint: 'Value columns should be numeric; category and group columns split boxes along the axes.',
    applyEmptyHint: 'Select at least one value column, then click <strong>Apply box plot</strong>.',
  },
  heatmap: {
    introText: 'Choose row, column, and value columns from your connected table. Apply to build a heatmap in the result panel below.',
    settingsHint: 'X and Y hold category labels; Z should be a numeric column for cell color intensity.',
    applyEmptyHint: 'Select X, Y, and value columns, then click <strong>Apply heatmap</strong>.',
  },
  timeSeries: {
    introText: 'Choose a date/time column and one or more value columns from your connected table. Apply to build a time series chart in the result panel below.',
    settingsHint: 'Date column is parsed as a Plotly date axis; add one trace per value column.',
    applyEmptyHint: 'Select a date column and at least one value column, then click <strong>Apply time series</strong>.',
  },
  treemap: {
    introText: 'Choose label and parent columns from your connected table to define the hierarchy. Apply to build a treemap in the result panel below.',
    settingsHint: 'Labels name each sector; parents define the hierarchy (empty for roots).',
    applyEmptyHint: 'Select label and parent columns, then click <strong>Apply treemap</strong>.',
  },
};
