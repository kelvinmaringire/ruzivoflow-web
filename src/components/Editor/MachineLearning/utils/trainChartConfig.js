/**
 * Train node learning-curve chart layout patches.
 * Keep in sync with node_editor/utils/machine_learning/train.py (_training_curve_figure).
 */

/**
 * @param {Record<string, unknown>} layout
 * @param {{ data?: object[] }} fig
 * @returns {Record<string, unknown>}
 */
export function patchTrainPlotLayout(layout, fig) {
  const margin = layout.margin ?? {};
  const showLegend = layout.showlegend !== false
    && fig.data?.some((trace) => trace.showlegend !== false);

  const patched = {
    ...layout,
    autosize: true,
    height: undefined,
    margin: {
      t: margin.t ?? (showLegend ? 72 : 48),
      r: Math.max(Number(margin.r) || 0, 24),
      b: margin.b ?? 48,
      l: margin.l ?? 56,
    },
  };

  if (showLegend) {
    patched.legend = {
      ...(layout.legend ?? {}),
      orientation: layout.legend?.orientation ?? 'h',
      traceorder: layout.legend?.traceorder ?? 'normal',
      x: layout.legend?.x ?? 1,
      xanchor: layout.legend?.xanchor ?? 'right',
      y: layout.legend?.y ?? 1.08,
      yanchor: layout.legend?.yanchor ?? 'bottom',
    };
  }

  return patched;
}
