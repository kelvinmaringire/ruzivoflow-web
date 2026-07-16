/**
 * Default Plotly figure patch hooks for chart panels (no-op pass-through).
 * Charts with chart-specific Plotly behavior override in their *ChartConfig.js.
 */

/**
 * @param {{ layout: Record<string, unknown> }} params
 * @returns {Record<string, unknown>}
 */
export function identityPlotLayoutPatch({ layout }) {
  return layout;
}

/**
 * @param {{ data: object[] | null | undefined }} params
 * @returns {object[] | null | undefined}
 */
export function identityPlotDataPatch({ data }) {
  return data;
}
