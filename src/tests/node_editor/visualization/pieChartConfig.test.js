import { describe, it, expect } from 'vitest';

import {
  DEFAULT_HOVER_INFO,
  DEFAULT_INSIDE_TEXT_ORIENTATION,
  DEFAULT_TEXT_INFO,
  DEFAULT_TEXT_POSITION,
  HOVER_INFO_OPTIONS,
  INSIDE_TEXT_ORIENTATION_OPTIONS,
  PIE_TEXT_INFO_OPTIONS,
  TEXT_POSITION_OPTIONS,
  VALID_HOVER_INFO,
  VALID_INSIDE_TEXT_ORIENTATIONS,
  VALID_TEXT_INFO,
  VALID_TEXT_POSITIONS,
  buildPieChartFormPayload,
  buildPieChartMetaLabel,
  buildPieChartRenderKeyExtra,
  clampHole,
  parsePieChartFormFields,
  pieChartCanApply,
} from 'src/components/Editor/Visualization/utils/pieChartConfig';

/**
 * The Pie Chart panel's state <-> formData layer.
 *
 * The panel posts the labels/values columns under both their own names and the
 * generic x_column/y_column, because the shared panel shell and the backend
 * both read them — so the aliasing is worth pinning.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    labelsColumn: 'browser',
    valuesColumn: 'users',
    theme: 'plotly_dark',
    hole: 0,
    textInfo: DEFAULT_TEXT_INFO,
    textPosition: DEFAULT_TEXT_POSITION,
    insideTextOrientation: DEFAULT_INSIDE_TEXT_ORIENTATION,
    hoverInfo: DEFAULT_HOVER_INFO,
    autoMargin: false,
    ...overrides,
  };
}

describe('option sets', () => {
  it('defaults to values that are on the lists', () => {
    expect(VALID_TEXT_INFO.has(DEFAULT_TEXT_INFO)).toBe(true);
    expect(VALID_TEXT_POSITIONS.has(DEFAULT_TEXT_POSITION)).toBe(true);
    expect(VALID_INSIDE_TEXT_ORIENTATIONS.has(DEFAULT_INSIDE_TEXT_ORIENTATION)).toBe(true);
    expect(VALID_HOVER_INFO.has(DEFAULT_HOVER_INFO)).toBe(true);
  });

  it('offers the text positions pie_chart.py accepts', () => {
    expect([...VALID_TEXT_POSITIONS].sort()).toEqual(['auto', 'inside', 'none', 'outside']);
  });

  it('offers the inside orientations pie_chart.py accepts', () => {
    expect([...VALID_INSIDE_TEXT_ORIENTATIONS].sort())
      .toEqual(['auto', 'horizontal', 'radial', 'tangential']);
  });

  it('offers the hover choices pie_chart.py accepts', () => {
    expect([...VALID_HOVER_INFO].sort())
      .toEqual(['all', 'label+percent', 'label+percent+name', 'label+value', 'none', 'skip']);
  });

  it('puts every valid choice in the pickers and nothing else', () => {
    expect(PIE_TEXT_INFO_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_TEXT_INFO].sort());
    expect(TEXT_POSITION_OPTIONS.map((o) => o.value).sort())
      .toEqual([...VALID_TEXT_POSITIONS].sort());
    expect(INSIDE_TEXT_ORIENTATION_OPTIONS.map((o) => o.value).sort())
      .toEqual([...VALID_INSIDE_TEXT_ORIENTATIONS].sort());
    expect(HOVER_INFO_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_HOVER_INFO].sort());
  });
});

describe('clampHole', () => {
  it('keeps a usable hole', () => {
    expect(clampHole(0.4)).toBe(0.4);
    expect(clampHole('0.5')).toBe(0.5);
  });

  it('clamps so a slice of the pie always remains', () => {
    expect(clampHole(5)).toBe(0.95);
    expect(clampHole(-1)).toBe(0);
  });

  it('reads an unusable value as a solid pie', () => {
    expect(clampHole('wide')).toBe(0);
    expect(clampHole(undefined)).toBe(0);
  });
});

describe('parsePieChartFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parsePieChartFormFields(null)).toEqual({
      labelsColumn: null,
      valuesColumn: null,
      hole: 0,
      textInfo: DEFAULT_TEXT_INFO,
      textPosition: DEFAULT_TEXT_POSITION,
      insideTextOrientation: DEFAULT_INSIDE_TEXT_ORIENTATION,
      hoverInfo: DEFAULT_HOVER_INFO,
      autoMargin: false,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parsePieChartFormFields({
      labels_column: 'browser',
      values_column: 'users',
      hole: 0.4,
      textinfo: 'label+value',
      textposition: 'inside',
      insidetextorientation: 'radial',
      hoverinfo: 'all',
      automargin: true,
    });

    expect(fields).toEqual({
      labelsColumn: 'browser',
      valuesColumn: 'users',
      hole: 0.4,
      textInfo: 'label+value',
      textPosition: 'inside',
      insideTextOrientation: 'radial',
      hoverInfo: 'all',
      autoMargin: true,
    });
  });

  it('falls back to the generic axis keys a shared panel may have saved', () => {
    const fields = parsePieChartFormFields({ x_column: 'browser', y_column: 'users' });

    expect(fields.labelsColumn).toBe('browser');
    expect(fields.valuesColumn).toBe('users');
  });

  it('prefers the explicit keys over the generic ones', () => {
    const fields = parsePieChartFormFields({
      labels_column: 'browser', x_column: 'stale',
    });

    expect(fields.labelsColumn).toBe('browser');
  });

  it('accepts the camelCase payload the editor posts', () => {
    const fields = parsePieChartFormFields({
      labelsColumn: 'browser', valuesColumn: 'users', textInfo: 'value',
    });

    expect(fields.labelsColumn).toBe('browser');
    expect(fields.textInfo).toBe('value');
  });

  it('repairs a saved option the backend no longer offers', () => {
    const fields = parsePieChartFormFields({ textinfo: 'everything', hoverinfo: 'lots' });

    expect(fields.textInfo).toBe(DEFAULT_TEXT_INFO);
    expect(fields.hoverInfo).toBe(DEFAULT_HOVER_INFO);
  });

  it('reads the auto-margin flag however the form sent it', () => {
    expect(parsePieChartFormFields({ automargin: 'yes' }).autoMargin).toBe(true);
    expect(parsePieChartFormFields({ auto_margin: '1' }).autoMargin).toBe(true);
    expect(parsePieChartFormFields({ automargin: 'off' }).autoMargin).toBe(false);
  });
});

describe('buildPieChartFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    expect(buildPieChartFormPayload(state())).toEqual({
      node_item_id: 42,
      labels_column: 'browser',
      values_column: 'users',
      x_column: 'browser',
      y_column: 'users',
      theme: 'plotly_dark',
      hole: 0,
      textinfo: DEFAULT_TEXT_INFO,
      textposition: DEFAULT_TEXT_POSITION,
      insidetextorientation: DEFAULT_INSIDE_TEXT_ORIENTATION,
      hoverinfo: DEFAULT_HOVER_INFO,
      automargin: false,
      input_data: {},
    });
  });

  it('mirrors the columns onto the generic axis keys', () => {
    /** The shared panel shell reads x_column/y_column whichever chart it hosts. */
    const payload = buildPieChartFormPayload(state());

    expect(payload.x_column).toBe(payload.labels_column);
    expect(payload.y_column).toBe(payload.values_column);
  });

  it('clamps the hole on the way out', () => {
    expect(buildPieChartFormPayload(state({ hole: 5 })).hole).toBe(0.95);
    expect(buildPieChartFormPayload(state({ hole: 'wide' })).hole).toBe(0);
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7 } };

    expect(buildPieChartFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7 });
  });
});

describe('pieChartCanApply', () => {
  it('needs two different columns', () => {
    expect(pieChartCanApply('browser', 'users')).toBe(true);
  });

  it('refuses an incomplete or duplicated choice', () => {
    expect(pieChartCanApply(null, 'users')).toBe(false);
    expect(pieChartCanApply('browser', null)).toBe(false);
    expect(pieChartCanApply('browser', 'browser')).toBe(false);
  });
});

describe('buildPieChartMetaLabel', () => {
  it('names the values and the slices', () => {
    expect(buildPieChartMetaLabel({ labelsColumn: 'browser', valuesColumn: 'users' }))
      .toBe('users by browser');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    expect(buildPieChartMetaLabel({
      responseData: { labels_column: 'browser', values_column: 'users' },
      labelsColumn: 'edited',
      valuesColumn: 'edited2',
    })).toBe('users by browser');
  });

  it('says nothing until both columns are chosen', () => {
    expect(buildPieChartMetaLabel({ labelsColumn: 'browser' })).toBe('');
  });
});

describe('buildPieChartRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    const extra = buildPieChartRenderKeyExtra({
      labelsColumn: 'browser',
      valuesColumn: 'users',
      theme: 'plotly',
      hole: 0.4,
      textInfo: 'label+value',
      textPosition: 'inside',
      insideTextOrientation: 'radial',
      hoverInfo: 'all',
      autoMargin: true,
    });

    expect(extra).toMatchObject({
      labels: 'browser',
      values: 'users',
      theme: 'plotly',
      hole: 0.4,
      textinfo: 'label+value',
      textposition: 'inside',
      insidetextorientation: 'radial',
      hoverinfo: 'all',
      automargin: true,
    });
  });

  it('counts the slices already drawn so a new figure forces a redraw', () => {
    const extra = buildPieChartRenderKeyExtra({
      plotlyFigure: { data: [{ labels: ['a', 'b'], values: [1, 2] }] },
    });

    expect(extra.labelsLen).toBe(2);
    expect(extra.valuesLen).toBe(2);
  });

  it('counts nothing when no figure has been drawn yet', () => {
    const extra = buildPieChartRenderKeyExtra({});

    expect(extra.labelsLen).toBe(0);
    expect(extra.valuesLen).toBe(0);
  });

  it('keeps a hole of zero from the response rather than treating it as unset', () => {
    expect(buildPieChartRenderKeyExtra({ responseData: { hole: 0 }, hole: 0.4 }).hole).toBe(0);
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildPieChartFormPayload(state({
      hole: 0.4,
      textInfo: 'label+value',
      textPosition: 'inside',
      insideTextOrientation: 'radial',
      hoverInfo: 'all',
      autoMargin: true,
    }));

    expect(parsePieChartFormFields(posted)).toEqual({
      labelsColumn: 'browser',
      valuesColumn: 'users',
      hole: 0.4,
      textInfo: 'label+value',
      textPosition: 'inside',
      insideTextOrientation: 'radial',
      hoverInfo: 'all',
      autoMargin: true,
    });
  });
});
