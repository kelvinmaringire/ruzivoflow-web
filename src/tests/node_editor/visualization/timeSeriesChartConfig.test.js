import { describe, it, expect } from 'vitest';

import {
  DEFAULT_RANGE_SELECTOR,
  DEFAULT_RANGE_SLIDER,
  LAYOUT_MARGIN_BOTTOM_DEFAULT,
  LAYOUT_MARGIN_BOTTOM_WITH_SLIDER,
  LAYOUT_MARGIN_LEFT,
  LAYOUT_MARGIN_RIGHT_DEFAULT,
  LAYOUT_MARGIN_RIGHT_WITH_LEGEND,
  LAYOUT_MARGIN_TOP_DEFAULT,
  LAYOUT_MARGIN_TOP_WITH_SELECTOR,
  MAX_Y_COLUMNS,
  RANGE_SELECTOR_Y,
  RANGE_SLIDER_THICKNESS,
  TITLE_Y_DEFAULT,
  TITLE_Y_WITH_SELECTOR,
  buildTimeSeriesFormPayload,
  buildTimeSeriesMetaLabel,
  buildTimeSeriesRenderKeyExtra,
  loadOptionalString,
  parseTimeSeriesFormFields,
  parseYColumns,
  patchTimeSeriesPlotLayout,
  patchTimeSeriesPlotLayoutChrome,
  resolveRangeToggle,
  timeSeriesCanApply,
} from 'src/components/Editor/Visualization/utils/timeSeriesChartConfig';

/**
 * The Time Series panel's state <-> formData layer, plus the client-side layout
 * patch that restyles the range slider and selector.
 *
 * The backend already styles that chrome, but a figure restored from a saved
 * response_data has to be re-patched before Plotly.react so it does not render
 * with Plotly's defaults on a dark dashboard.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    dateColumn: 'day',
    yColumns: ['sales'],
    theme: 'plotly_dark',
    lineMode: 'lines',
    rangeSlider: true,
    rangeSelector: true,
    connectGaps: false,
    xRangeStart: null,
    xRangeEnd: null,
    ...overrides,
  };
}

describe('loadOptionalString', () => {
  it('trims a saved value', () => {
    expect(loadOptionalString(' 2026-01-01 ')).toBe('2026-01-01');
  });

  it('reads nothing saved as none', () => {
    expect(loadOptionalString(null)).toBeNull();
    expect(loadOptionalString('')).toBeNull();
    expect(loadOptionalString('   ')).toBeNull();
    expect(loadOptionalString(7)).toBeNull();
  });
});

describe('resolveRangeToggle', () => {
  it('leaves the range controls on unless they were turned off', () => {
    /** Unlike connect-gaps, these toggles default on to match the backend. */
    expect(resolveRangeToggle(null)).toBe(true);
    expect(resolveRangeToggle(undefined)).toBe(true);
  });

  it('uses a real boolean as is', () => {
    expect(resolveRangeToggle(false)).toBe(false);
    expect(resolveRangeToggle(true)).toBe(true);
  });

  it('reads the flags a form can send as text', () => {
    ['1', 'true', 'yes', 'on'].forEach((raw) => {
      expect(resolveRangeToggle(raw)).toBe(true);
    });
    ['0', 'false', 'no', 'off'].forEach((raw) => {
      expect(resolveRangeToggle(raw)).toBe(false);
    });
  });
});

describe('parseYColumns', () => {
  it('reads the saved list', () => {
    expect(parseYColumns({ y_columns: ['sales', 'returns'] })).toEqual(['sales', 'returns']);
    expect(parseYColumns({ yColumns: ['sales'] })).toEqual(['sales']);
  });

  it('accepts a comma-separated string', () => {
    expect(parseYColumns({ y_columns: 'sales, returns' })).toEqual(['sales', 'returns']);
  });

  it('caps the list at what the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 5 }, (unused, i) => `c${i}`);

    expect(parseYColumns({ y_columns: many })).toHaveLength(MAX_Y_COLUMNS);
  });

  it('falls back to a single saved column', () => {
    expect(parseYColumns({ y_column: 'sales' })).toEqual(['sales']);
  });

  it('reports nothing chosen as an empty list', () => {
    expect(parseYColumns({})).toEqual([]);
  });
});

describe('parseTimeSeriesFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseTimeSeriesFormFields(null)).toEqual({
      dateColumn: null,
      yColumns: [],
      lineMode: 'lines',
      rangeSlider: DEFAULT_RANGE_SLIDER,
      rangeSelector: DEFAULT_RANGE_SELECTOR,
      connectGaps: false,
      xRangeStart: null,
      xRangeEnd: null,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseTimeSeriesFormFields({
      date_column: 'day',
      y_columns: ['sales'],
      mode: 'lines+markers',
      rangeslider: false,
      rangeselector: false,
      connect_gaps: true,
      x_range_start: '2026-01-01',
      x_range_end: '2026-01-31',
    });

    expect(fields).toEqual({
      dateColumn: 'day',
      yColumns: ['sales'],
      lineMode: 'lines+markers',
      rangeSlider: false,
      rangeSelector: false,
      connectGaps: true,
      xRangeStart: '2026-01-01',
      xRangeEnd: '2026-01-31',
    });
  });

  it('reads the date column under its own name or the generic axis', () => {
    expect(parseTimeSeriesFormFields({ date_column: 'day' }).dateColumn).toBe('day');
    expect(parseTimeSeriesFormFields({ x_column: 'day' }).dateColumn).toBe('day');
    expect(parseTimeSeriesFormFields({ dateColumn: 'day' }).dateColumn).toBe('day');
  });

  it('prefers the date column over the generic axis when both are saved', () => {
    expect(parseTimeSeriesFormFields({ date_column: 'day', x_column: 'stale' }).dateColumn)
      .toBe('day');
  });

  it('reads the window under every alias the panel might have saved', () => {
    expect(parseTimeSeriesFormFields({ xRangeStart: '2026-01-01' }).xRangeStart)
      .toBe('2026-01-01');
    expect(parseTimeSeriesFormFields({ range_x_start: '2026-01-01' }).xRangeStart)
      .toBe('2026-01-01');
    expect(parseTimeSeriesFormFields({ rangeXEnd: '2026-01-31' }).xRangeEnd)
      .toBe('2026-01-31');
  });

  it('reads the slider flag under every alias', () => {
    expect(parseTimeSeriesFormFields({ rangeslider_visible: false }).rangeSlider).toBe(false);
    expect(parseTimeSeriesFormFields({ range_slider: false }).rangeSlider).toBe(false);
    expect(parseTimeSeriesFormFields({ rangeSlider: false }).rangeSlider).toBe(false);
  });

  it('repairs a saved mode the backend no longer offers', () => {
    expect(parseTimeSeriesFormFields({ mode: 'bars' }).lineMode).toBe('lines');
  });
});

describe('buildTimeSeriesFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    expect(buildTimeSeriesFormPayload(state())).toEqual({
      node_item_id: 42,
      x_column: 'day',
      date_column: 'day',
      y_columns: ['sales'],
      y_column: 'sales',
      theme: 'plotly_dark',
      mode: 'lines',
      rangeslider: true,
      rangeselector: true,
      connect_gaps: false,
      input_data: {},
    });
  });

  it('sends the date column under both names the backend reads', () => {
    const payload = buildTimeSeriesFormPayload(state());

    expect(payload.x_column).toBe(payload.date_column);
  });

  it('omits a window that was not chosen', () => {
    const payload = buildTimeSeriesFormPayload(state());

    expect(payload).not.toHaveProperty('x_range_start');
    expect(payload).not.toHaveProperty('x_range_end');
  });

  it('includes a window that was chosen', () => {
    const payload = buildTimeSeriesFormPayload(state({
      xRangeStart: '2026-01-01', xRangeEnd: '2026-01-31',
    }));

    expect(payload.x_range_start).toBe('2026-01-01');
    expect(payload.x_range_end).toBe('2026-01-31');
  });

  it('caps the series list at what the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 5 }, (unused, i) => `c${i}`);

    expect(buildTimeSeriesFormPayload(state({ yColumns: many })).y_columns)
      .toHaveLength(MAX_Y_COLUMNS);
  });

  it('detaches the posted list from the panel state', () => {
    const panelState = state({ yColumns: ['sales'] });

    buildTimeSeriesFormPayload(panelState).y_columns.push('mutated');

    expect(panelState.yColumns).toEqual(['sales']);
  });
});

describe('timeSeriesCanApply', () => {
  it('needs a date column and at least one series', () => {
    expect(timeSeriesCanApply('day', ['sales'])).toBe(true);
    expect(timeSeriesCanApply(null, ['sales'])).toBe(false);
    expect(timeSeriesCanApply('day', [])).toBe(false);
  });

  it('refuses a series that repeats the date column', () => {
    expect(timeSeriesCanApply('day', ['day'])).toBe(false);
    expect(timeSeriesCanApply('day', ['sales', 'day'])).toBe(false);
  });

  it('refuses more series than the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 1 }, (unused, i) => `c${i}`);

    expect(timeSeriesCanApply('day', many)).toBe(false);
  });
});

describe('buildTimeSeriesMetaLabel', () => {
  it('names a single series over its axis', () => {
    expect(buildTimeSeriesMetaLabel(null, 'day', ['sales'])).toBe('sales over day');
  });

  it('counts several series rather than listing them', () => {
    expect(buildTimeSeriesMetaLabel(null, 'day', ['sales', 'returns']))
      .toBe('2 series over day');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    expect(buildTimeSeriesMetaLabel({ x_column: 'day', y_columns: ['sales'] }, 'edited', ['e']))
      .toBe('sales over day');
  });

  it('says nothing until both are chosen', () => {
    expect(buildTimeSeriesMetaLabel(null, 'day', [])).toBe('');
    expect(buildTimeSeriesMetaLabel(null, null, ['sales'])).toBe('');
  });
});

describe('buildTimeSeriesRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    expect(buildTimeSeriesRenderKeyExtra({
      dateColumn: 'day',
      yColumns: ['sales'],
      theme: 'plotly',
      lineMode: 'markers',
      rangeSlider: false,
      rangeSelector: false,
      connectGaps: true,
      xRangeStart: '2026-01-01',
      xRangeEnd: '2026-01-31',
    })).toEqual({
      x: 'day',
      yCols: ['sales'],
      theme: 'plotly',
      mode: 'markers',
      rangeslider: false,
      rangeselector: false,
      connect_gaps: true,
      x_range_start: '2026-01-01',
      x_range_end: '2026-01-31',
    });
  });

  it('keeps a toggle the backend turned off rather than treating it as unset', () => {
    const extra = buildTimeSeriesRenderKeyExtra({
      responseData: { rangeslider: false }, rangeSlider: true,
    });

    expect(extra.rangeslider).toBe(false);
  });
});

describe('patchTimeSeriesPlotLayoutChrome', () => {
  function layoutWithChrome(overrides) {
    return {
      xaxis: {
        rangeselector: { buttons: [{ step: 'all' }] },
        rangeslider: { visible: true },
      },
      title: 'sales over day',
      ...overrides,
    };
  }

  it('leaves a layout it cannot patch alone', () => {
    expect(patchTimeSeriesPlotLayoutChrome(null)).toBeNull();
    expect(patchTimeSeriesPlotLayoutChrome('nope')).toBe('nope');
  });

  it('does not mutate the layout it was given', () => {
    const layout = layoutWithChrome();

    patchTimeSeriesPlotLayoutChrome(layout, 'plotly_dark');

    expect(layout.margin).toBeUndefined();
    expect(layout.title).toBe('sales over day');
  });

  it('styles the range selector for a dark theme', () => {
    const patched = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');

    expect(patched.xaxis.rangeselector.font.color).toBe('#e2e8f0');
    expect(patched.xaxis.rangeselector.bgcolor).toBe('rgba(0,0,0,0)');
    expect(patched.xaxis.rangeselector.y).toBe(RANGE_SELECTOR_Y);
  });

  it('styles the range selector differently for a light theme', () => {
    const dark = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');
    const light = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_white');

    expect(light.xaxis.rangeselector.font.color).toBe('#334155');
    expect(light.xaxis.rangeselector.activecolor)
      .not.toBe(dark.xaxis.rangeselector.activecolor);
  });

  it('styles the range slider for the theme', () => {
    const dark = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');
    const light = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_white');

    expect(dark.xaxis.rangeslider.thickness).toBe(RANGE_SLIDER_THICKNESS);
    expect(light.xaxis.rangeslider.bgcolor).not.toBe(dark.xaxis.rangeslider.bgcolor);
  });

  it('leaves a hidden range slider unstyled', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({
      xaxis: { rangeslider: { visible: false } },
    }, 'plotly_dark');

    expect(patched.xaxis.rangeslider).toEqual({ visible: false });
  });

  it('leaves room above for the range selector', () => {
    const withSelector = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');
    const without = patchTimeSeriesPlotLayoutChrome({ xaxis: {} }, 'plotly_dark');

    expect(withSelector.margin.t).toBe(LAYOUT_MARGIN_TOP_WITH_SELECTOR);
    expect(without.margin.t).toBe(LAYOUT_MARGIN_TOP_DEFAULT);
  });

  it('leaves room below for the range slider', () => {
    const withSlider = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');
    const without = patchTimeSeriesPlotLayoutChrome({ xaxis: {} }, 'plotly_dark');

    expect(withSlider.margin.b).toBe(LAYOUT_MARGIN_BOTTOM_WITH_SLIDER);
    expect(without.margin.b).toBe(LAYOUT_MARGIN_BOTTOM_DEFAULT);
  });

  it('leaves room to the right only when a legend is shown', () => {
    const withLegend = patchTimeSeriesPlotLayoutChrome({
      xaxis: {}, legend: { orientation: 'v' },
    }, 'plotly_dark');
    const hidden = patchTimeSeriesPlotLayoutChrome({
      xaxis: {}, legend: { orientation: 'v' }, showlegend: false,
    }, 'plotly_dark');

    expect(withLegend.margin.r).toBe(LAYOUT_MARGIN_RIGHT_WITH_LEGEND);
    expect(hidden.margin.r).toBe(LAYOUT_MARGIN_RIGHT_DEFAULT);
  });

  it('never shrinks a margin the figure already asked for', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({
      xaxis: {},
      margin: {
        t: 200, b: 200, l: 200, r: 200,
      },
    }, 'plotly_dark');

    expect(patched.margin).toEqual({
      t: 200, b: 200, l: 200, r: 200,
    });
  });

  it('always leaves room on the left for the axis labels', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({ xaxis: {} }, 'plotly_dark');

    expect(patched.margin.l).toBe(LAYOUT_MARGIN_LEFT);
  });

  it('pins the title left and clear of the range selector', () => {
    const withSelector = patchTimeSeriesPlotLayoutChrome(layoutWithChrome(), 'plotly_dark');
    const without = patchTimeSeriesPlotLayoutChrome({
      xaxis: {}, title: 'sales over day',
    }, 'plotly_dark');

    expect(withSelector.title.text).toBe('sales over day');
    expect(withSelector.title.x).toBe(0.01);
    expect(withSelector.title.y).toBe(TITLE_Y_WITH_SELECTOR);
    expect(without.title.y).toBe(TITLE_Y_DEFAULT);
  });

  it('reads a title that is already an object', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({
      xaxis: {}, title: { text: 'sales over day' },
    }, 'plotly_dark');

    expect(patched.title.text).toBe('sales over day');
  });

  it('leaves an empty title alone', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({ xaxis: {}, title: '' }, 'plotly_dark');

    expect(patched.title).toBe('');
  });

  it('anchors the legend to the top when there is one', () => {
    const patched = patchTimeSeriesPlotLayoutChrome({
      xaxis: {}, legend: { orientation: 'v' },
    }, 'plotly_dark');

    expect(patched.legend.y).toBe(1);
    expect(patched.legend.yanchor).toBe('top');
  });
});

describe('patchTimeSeriesPlotLayout', () => {
  it('styles for the theme the backend applied', () => {
    const patched = patchTimeSeriesPlotLayout({
      layout: { xaxis: { rangeselector: { buttons: [] } } },
      responseData: { theme: 'plotly_white' },
      theme: 'plotly_dark',
    });

    expect(patched.xaxis.rangeselector.font.color).toBe('#334155');
  });

  it('falls back to the theme the form holds', () => {
    const patched = patchTimeSeriesPlotLayout({
      layout: { xaxis: { rangeselector: { buttons: [] } } },
      theme: 'plotly_white',
    });

    expect(patched.xaxis.rangeselector.font.color).toBe('#334155');
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildTimeSeriesFormPayload(state({
      yColumns: ['sales', 'returns'],
      lineMode: 'lines+markers',
      rangeSlider: false,
      rangeSelector: false,
      connectGaps: true,
      xRangeStart: '2026-01-01',
      xRangeEnd: '2026-01-31',
    }));

    expect(parseTimeSeriesFormFields(posted)).toEqual({
      dateColumn: 'day',
      yColumns: ['sales', 'returns'],
      lineMode: 'lines+markers',
      rangeSlider: false,
      rangeSelector: false,
      connectGaps: true,
      xRangeStart: '2026-01-01',
      xRangeEnd: '2026-01-31',
    });
  });
});
