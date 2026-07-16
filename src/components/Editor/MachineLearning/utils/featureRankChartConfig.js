/**
 * Plotly layout patch for Feature Rank importance charts.
 * Matches visualization chart panels: responsive host, transparent canvas.
 */

export function patchFeatureRankPlotLayout(layout) {
  const next = {
    ...layout,
    autosize: true,
    paper_bgcolor: layout?.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: layout?.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };
  delete next.height;
  return next;
}
