import { describe, it, expect } from 'vitest';

import { patchFeatureRankPlotLayout } from 'src/components/Editor/MachineLearning/utils/featureRankChartConfig';

/**
 * The layout patch for the Feature Rank importance chart.
 *
 * Small but load-bearing: the backend figure ships a fixed height, and the
 * panel puts it in a flex host that can be resized and maximised into a
 * dialog. A height left in the layout wins over the container and the chart
 * stops following it. The transparent canvas is what lets the dark panel
 * background show through instead of a white rectangle.
 */

describe('patchFeatureRankPlotLayout', () => {
  it('lets the chart follow its container', () => {
    const patched = patchFeatureRankPlotLayout({ height: 400 });

    expect(patched.autosize).toBe(true);
    expect(patched).not.toHaveProperty('height');
  });

  it('makes both canvases transparent', () => {
    const patched = patchFeatureRankPlotLayout({});

    expect(patched.paper_bgcolor).toBe('rgba(0,0,0,0)');
    expect(patched.plot_bgcolor).toBe('rgba(0,0,0,0)');
  });

  it('respects colours the figure already chose', () => {
    const patched = patchFeatureRankPlotLayout({
      paper_bgcolor: '#111', plot_bgcolor: '#222',
    });

    expect(patched.paper_bgcolor).toBe('#111');
    expect(patched.plot_bgcolor).toBe('#222');
  });

  it('keeps the rest of the layout', () => {
    const patched = patchFeatureRankPlotLayout({
      title: 'Feature importance',
      yaxis: { automargin: true },
      margin: { l: 200 },
    });

    expect(patched.title).toBe('Feature importance');
    expect(patched.yaxis).toEqual({ automargin: true });
    expect(patched.margin).toEqual({ l: 200 });
  });

  it('copes with no layout at all', () => {
    const patched = patchFeatureRankPlotLayout(null);

    expect(patched.autosize).toBe(true);
    expect(patched.paper_bgcolor).toBe('rgba(0,0,0,0)');
  });

  it('does not mutate the layout it was given', () => {
    const original = { height: 400, title: 'Feature importance' };

    patchFeatureRankPlotLayout(original);

    expect(original).toEqual({ height: 400, title: 'Feature importance' });
  });
});
