import { describe, it, expect } from 'vitest';

import {
  DEFAULT_LINE_DASH,
  DEFAULT_LINE_MODE,
  DEFAULT_LINE_SHAPE,
  LINE_DASH_OPTIONS,
  LINE_MODE_OPTIONS,
  LINE_SHAPE_OPTIONS,
  VALID_LINE_DASHES,
  VALID_LINE_MODES,
  VALID_LINE_SHAPES,
  buildLineChartFormPayload,
  buildLineChartMetaLabel,
  buildLineChartRenderKeyExtra,
  buildXYChartMetaLabel,
  lineChartCanApply,
  loadFormColumn,
  parseLineChartFormFields,
  pickLineChartOption,
  resolveConnectGaps,
  xyChartCanApply,
} from 'src/components/Editor/Visualization/utils/lineChartConfig';

/**
 * The Line Chart panel's state <-> formData layer, plus the option helpers the
 * other chart panels reuse (pickLineChartOption, loadFormColumn).
 *
 * The option sets mirror VALID_* in node_editor/utils/visualization/line_chart.py:
 * anything the panel offers but the backend does not know would be silently
 * swapped for the backend default on Generate.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    xColumn: 'day',
    yColumn: 'temperature',
    theme: 'plotly_dark',
    mode: 'lines',
    lineShape: 'linear',
    lineDash: 'solid',
    connectGaps: false,
    ...overrides,
  };
}

describe('option sets match the backend', () => {
  it('offers the modes line_chart.py accepts', () => {
    expect([...VALID_LINE_MODES].sort()).toEqual(['lines', 'lines+markers', 'markers']);
  });

  it('offers the shapes line_chart.py accepts', () => {
    expect([...VALID_LINE_SHAPES].sort()).toEqual(['hv', 'hvh', 'linear', 'spline', 'vh', 'vhv']);
  });

  it('offers the dashes line_chart.py accepts', () => {
    expect([...VALID_LINE_DASHES].sort()).toEqual(['dash', 'dashdot', 'dot', 'solid']);
  });

  it('defaults to values that are on the lists', () => {
    expect(VALID_LINE_MODES.has(DEFAULT_LINE_MODE)).toBe(true);
    expect(VALID_LINE_SHAPES.has(DEFAULT_LINE_SHAPE)).toBe(true);
    expect(VALID_LINE_DASHES.has(DEFAULT_LINE_DASH)).toBe(true);
  });

  it('puts every valid choice in the pickers and nothing else', () => {
    expect(LINE_MODE_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_LINE_MODES].sort());
    expect(LINE_SHAPE_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_LINE_SHAPES].sort());
    expect(LINE_DASH_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_LINE_DASHES].sort());
  });
});

describe('pickLineChartOption', () => {
  it('keeps a value that is on the list', () => {
    expect(pickLineChartOption('spline', VALID_LINE_SHAPES, 'linear')).toBe('spline');
  });

  it('trims before checking', () => {
    expect(pickLineChartOption('  spline  ', VALID_LINE_SHAPES, 'linear')).toBe('spline');
  });

  it('falls back for anything else', () => {
    expect(pickLineChartOption('wiggle', VALID_LINE_SHAPES, 'linear')).toBe('linear');
    expect(pickLineChartOption(null, VALID_LINE_SHAPES, 'linear')).toBe('linear');
    expect(pickLineChartOption(7, VALID_LINE_SHAPES, 'linear')).toBe('linear');
  });

  it('is case sensitive, matching the backend', () => {
    expect(pickLineChartOption('SPLINE', VALID_LINE_SHAPES, 'linear')).toBe('linear');
  });
});

describe('loadFormColumn', () => {
  it('reads the first key that holds a column name', () => {
    expect(loadFormColumn({ x_column: 'day' }, 'x_column', 'xColumn')).toBe('day');
    expect(loadFormColumn({ xColumn: 'day' }, 'x_column', 'xColumn')).toBe('day');
  });

  it('prefers the earlier key when both are saved', () => {
    expect(loadFormColumn({ x_column: 'day', xColumn: 'other' }, 'x_column', 'xColumn'))
      .toBe('day');
  });

  it('skips a key whose value is blank', () => {
    expect(loadFormColumn({ x_column: '   ', xColumn: 'day' }, 'x_column', 'xColumn')).toBe('day');
  });

  it('trims the name', () => {
    expect(loadFormColumn({ x_column: ' day ' }, 'x_column')).toBe('day');
  });

  it('reports none when nothing was chosen', () => {
    expect(loadFormColumn({}, 'x_column')).toBeNull();
    expect(loadFormColumn({ x_column: 7 }, 'x_column')).toBeNull();
  });
});

describe('resolveConnectGaps', () => {
  it('uses a real boolean as is', () => {
    expect(resolveConnectGaps(true)).toBe(true);
    expect(resolveConnectGaps(false)).toBe(false);
  });

  it('reads the flags a form can send as text', () => {
    ['1', 'true', 'TRUE', 'yes', 'on', ' on '].forEach((raw) => {
      expect(resolveConnectGaps(raw)).toBe(true);
    });
    ['0', 'false', 'no', 'off', ''].forEach((raw) => {
      expect(resolveConnectGaps(raw)).toBe(false);
    });
  });

  it('leaves gaps open by default', () => {
    expect(resolveConnectGaps(null)).toBe(false);
    expect(resolveConnectGaps(undefined)).toBe(false);
  });
});

describe('parseLineChartFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseLineChartFormFields(null)).toEqual({
      xColumn: null,
      yColumn: null,
      mode: DEFAULT_LINE_MODE,
      lineShape: DEFAULT_LINE_SHAPE,
      lineDash: DEFAULT_LINE_DASH,
      connectGaps: false,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseLineChartFormFields({
      x_column: 'day',
      y_column: 'temperature',
      mode: 'lines+markers',
      line_shape: 'spline',
      line_dash: 'dot',
      connect_gaps: true,
    });

    expect(fields).toEqual({
      xColumn: 'day',
      yColumn: 'temperature',
      mode: 'lines+markers',
      lineShape: 'spline',
      lineDash: 'dot',
      connectGaps: true,
    });
  });

  it('accepts the camelCase payload the editor posts', () => {
    const fields = parseLineChartFormFields({
      xColumn: 'day',
      yColumn: 'temperature',
      lineMode: 'markers',
      lineShape: 'hv',
      lineDash: 'dash',
      connectGaps: true,
    });

    expect(fields.xColumn).toBe('day');
    expect(fields.mode).toBe('markers');
    expect(fields.lineShape).toBe('hv');
  });

  it('repairs a saved option the backend no longer offers', () => {
    const fields = parseLineChartFormFields({ mode: 'bars', line_shape: 'wiggle' });

    expect(fields.mode).toBe(DEFAULT_LINE_MODE);
    expect(fields.lineShape).toBe(DEFAULT_LINE_SHAPE);
  });
});

describe('buildLineChartFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    const payload = buildLineChartFormPayload(state());

    expect(payload).toEqual({
      node_item_id: 42,
      x_column: 'day',
      y_column: 'temperature',
      theme: 'plotly_dark',
      mode: 'lines',
      line_shape: 'linear',
      line_dash: 'solid',
      connect_gaps: false,
      input_data: {},
    });
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7 } };

    expect(buildLineChartFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7 });
  });

  it('sends an empty input when the upstream node has not run', () => {
    expect(buildLineChartFormPayload(state({ sourceItem: { response_data: null } })).input_data)
      .toEqual({});
  });
});

describe('xyChartCanApply', () => {
  it('needs two different columns', () => {
    expect(xyChartCanApply('day', 'temperature')).toBe(true);
  });

  it('refuses a missing column', () => {
    expect(xyChartCanApply(null, 'temperature')).toBe(false);
    expect(xyChartCanApply('day', null)).toBe(false);
    expect(xyChartCanApply('', '')).toBe(false);
  });

  it('refuses the same column twice, which the backend would reject', () => {
    expect(xyChartCanApply('day', 'day')).toBe(false);
  });

  it('is what the line chart panel uses', () => {
    expect(lineChartCanApply).toBe(xyChartCanApply);
  });
});

describe('meta label', () => {
  it('names the series and the axis', () => {
    expect(buildXYChartMetaLabel('day', 'temperature')).toBe('temperature × day');
  });

  it('says nothing until both columns are chosen', () => {
    expect(buildXYChartMetaLabel('day', null)).toBe('');
    expect(buildXYChartMetaLabel(null, null)).toBe('');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    const label = buildLineChartMetaLabel({
      responseData: { x_column: 'day', y_column: 'temperature' },
      xColumn: 'edited',
      yColumn: 'edited2',
    });

    expect(label).toBe('temperature × day');
  });

  it('falls back to the form while nothing has been generated yet', () => {
    expect(buildLineChartMetaLabel({ xColumn: 'day', yColumn: 'temperature' }))
      .toBe('temperature × day');
  });
});

describe('buildLineChartRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    const extra = buildLineChartRenderKeyExtra({
      xColumn: 'day',
      yColumn: 'temperature',
      theme: 'plotly',
      mode: 'markers',
      lineShape: 'hv',
      lineDash: 'dash',
      connectGaps: true,
    });

    expect(extra).toEqual({
      x: 'day',
      y: 'temperature',
      theme: 'plotly',
      mode: 'markers',
      line_shape: 'hv',
      line_dash: 'dash',
      connect_gaps: true,
    });
  });

  it('prefers what the backend applied', () => {
    const extra = buildLineChartRenderKeyExtra({
      responseData: { mode: 'lines', theme: 'plotly_dark' },
      mode: 'markers',
      theme: 'plotly',
    });

    expect(extra.mode).toBe('lines');
    expect(extra.theme).toBe('plotly_dark');
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildLineChartFormPayload(state({
      mode: 'lines+markers',
      lineShape: 'spline',
      lineDash: 'dot',
      connectGaps: true,
    }));

    expect(parseLineChartFormFields(posted)).toEqual({
      xColumn: 'day',
      yColumn: 'temperature',
      mode: 'lines+markers',
      lineShape: 'spline',
      lineDash: 'dot',
      connectGaps: true,
    });
  });
});
