import { describe, it, expect } from 'vitest';

import { patchTrainPlotLayout } from 'src/components/Editor/MachineLearning/utils/trainChartConfig';

/**
 * The layout patch for the Train node's learning curve.
 *
 * The backend figure (_training_curve_figure in
 * node_editor/utils/machine_learning/train.py) comes with a fixed height and
 * a default legend position. Both have to be undone before the chart is put
 * in a resizable panel: a fixed height fights the flex host, and a legend
 * left in its default place sits on top of the first few rounds — exactly
 * where an early-stopping curve does its most interesting work.
 */

function layoutFor(layout = {}, fig = { data: [{}] }) {
  return patchTrainPlotLayout(layout, fig);
}

describe('sizing', () => {
  it('lets the chart follow its container', () => {
    const patched = layoutFor({ height: 400 });

    expect(patched.autosize).toBe(true);
    expect(patched.height).toBeUndefined();
  });

  it('keeps the rest of the layout', () => {
    const patched = layoutFor({ title: 'Learning curve', xaxis: { title: 'Round' } });

    expect(patched.title).toBe('Learning curve');
    expect(patched.xaxis).toEqual({ title: 'Round' });
  });
});

describe('margins', () => {
  it('leaves room above for the legend when there is one', () => {
    const patched = layoutFor({});

    expect(patched.margin.t).toBe(72);
  });

  it('claws that room back when there is no legend', () => {
    const patched = layoutFor({ showlegend: false });

    expect(patched.margin.t).toBe(48);
  });

  it('respects a top margin the figure already set', () => {
    const patched = layoutFor({ margin: { t: 120 } });

    expect(patched.margin.t).toBe(120);
  });

  it('fills in the other margins', () => {
    const patched = layoutFor({});

    expect(patched.margin).toMatchObject({ r: 24, b: 48, l: 56 });
  });

  it('respects larger margins the figure already set', () => {
    const patched = layoutFor({ margin: { r: 80, b: 90, l: 100 } });

    expect(patched.margin).toMatchObject({ r: 80, b: 90, l: 100 });
  });

  it('never lets the right margin fall below the modebar width', () => {
    /** The modebar is pinned top-right; a tight right margin puts it over
     * the last data point. */
    const patched = layoutFor({ margin: { r: 4 } });

    expect(patched.margin.r).toBe(24);
  });

  it('treats an unreadable right margin as none at all', () => {
    const patched = layoutFor({ margin: { r: 'wide' } });

    expect(patched.margin.r).toBe(24);
  });

  it('allows a zero left or bottom margin', () => {
    const patched = layoutFor({ margin: { l: 0, b: 0 } });

    expect(patched.margin.l).toBe(0);
    expect(patched.margin.b).toBe(0);
  });
});

describe('deciding whether there is a legend', () => {
  it('sees one when a trace does not opt out', () => {
    const patched = layoutFor({}, { data: [{ name: 'train' }] });

    expect(patched.legend).toBeDefined();
  });

  it('sees none when the layout switched it off', () => {
    const patched = layoutFor({ showlegend: false }, { data: [{ name: 'train' }] });

    expect(patched.legend).toBeUndefined();
  });

  it('sees none when every trace opted out', () => {
    const patched = layoutFor({}, { data: [{ showlegend: false }, { showlegend: false }] });

    expect(patched.legend).toBeUndefined();
  });

  it('sees one when only some traces opted out', () => {
    const patched = layoutFor({}, { data: [{ showlegend: false }, { name: 'valid' }] });

    expect(patched.legend).toBeDefined();
  });

  it('sees none in a figure with no traces', () => {
    expect(layoutFor({}, { data: [] }).legend).toBeUndefined();
    expect(layoutFor({}, {}).legend).toBeUndefined();
  });
});

describe('legend placement', () => {
  it('puts it in a horizontal strip above the plot', () => {
    /** Above, not inside — an early-stopping curve rises steeply on the
     * left, which is where Plotly's default legend sits. */
    const patched = layoutFor({});

    expect(patched.legend).toEqual({
      orientation: 'h',
      traceorder: 'normal',
      x: 1,
      xanchor: 'right',
      y: 1.08,
      yanchor: 'bottom',
    });
  });

  it('respects a placement the figure already chose', () => {
    const patched = layoutFor({
      legend: { orientation: 'v', x: 0, xanchor: 'left' },
    });

    expect(patched.legend).toMatchObject({ orientation: 'v', x: 0, xanchor: 'left' });
  });

  it('fills in only the parts the figure left out', () => {
    const patched = layoutFor({ legend: { orientation: 'v' } });

    expect(patched.legend.orientation).toBe('v');
    expect(patched.legend.y).toBe(1.08);
  });

  it('does not mutate the layout it was given', () => {
    const original = { margin: { t: 10 }, legend: { orientation: 'v' } };

    patchTrainPlotLayout(original, { data: [{}] });

    expect(original).toEqual({ margin: { t: 10 }, legend: { orientation: 'v' } });
  });
});
