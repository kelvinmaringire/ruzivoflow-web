import { describe, it, expect } from 'vitest';

import {
  barChartCanApply,
  buildBarChartFormPayload,
  buildBarChartMetaLabel,
  buildBarChartRenderKeyExtra,
  parseBarChartFormFields,
  patchBarChartPlotData,
  patchBarChartPlotLayout,
} from 'src/components/Editor/Visualization/utils/barChartConfig';

/**
 * The Bar Chart panel's state <-> formData layer.
 *
 * Bar chart is the simplest node — two columns and a theme — so most of what is
 * pinned here is that it posts exactly the keys bar_chart.py reads, and nothing
 * the backend would ignore.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    xColumn: 'region',
    yColumn: 'revenue',
    theme: 'plotly_dark',
    ...overrides,
  };
}

describe('parseBarChartFormFields', () => {
  it('starts a fresh node with no columns chosen', () => {
    expect(parseBarChartFormFields(null)).toEqual({ xColumn: null, yColumn: null });
    expect(parseBarChartFormFields('nope')).toEqual({ xColumn: null, yColumn: null });
  });

  it('reads a saved configuration', () => {
    expect(parseBarChartFormFields({ x_column: 'region', y_column: 'revenue' }))
      .toEqual({ xColumn: 'region', yColumn: 'revenue' });
  });

  it('accepts the camelCase payload the editor posts', () => {
    expect(parseBarChartFormFields({ xColumn: 'region', yColumn: 'revenue' }))
      .toEqual({ xColumn: 'region', yColumn: 'revenue' });
  });

  it('trims the saved names', () => {
    expect(parseBarChartFormFields({ x_column: ' region ' }).xColumn).toBe('region');
  });

  it('treats a blank name as no column chosen', () => {
    expect(parseBarChartFormFields({ x_column: '   ' }).xColumn).toBeNull();
  });
});

describe('buildBarChartFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    expect(buildBarChartFormPayload(state())).toEqual({
      node_item_id: 42,
      x_column: 'region',
      y_column: 'revenue',
      theme: 'plotly_dark',
      input_data: {},
    });
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7, stats: { rows: 3 } } };

    expect(buildBarChartFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7, stats: { rows: 3 } });
  });

  it('sends an empty input when the upstream node has not run', () => {
    expect(buildBarChartFormPayload(state({ sourceItem: null })).input_data).toEqual({});
  });

  it('posts the columns as chosen, letting the backend do the validating', () => {
    const payload = buildBarChartFormPayload(state({ xColumn: null }));

    expect(payload.x_column).toBeNull();
  });
});

describe('barChartCanApply', () => {
  it('needs two different columns', () => {
    expect(barChartCanApply('region', 'revenue')).toBe(true);
  });

  it('refuses an incomplete or duplicated choice', () => {
    expect(barChartCanApply(null, 'revenue')).toBe(false);
    expect(barChartCanApply('region', null)).toBe(false);
    expect(barChartCanApply('region', 'region')).toBe(false);
  });
});

describe('buildBarChartMetaLabel', () => {
  it('names the series and the axis', () => {
    expect(buildBarChartMetaLabel({ xColumn: 'region', yColumn: 'revenue' }))
      .toBe('revenue × region');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    const label = buildBarChartMetaLabel({
      responseData: { x_column: 'region', y_column: 'revenue' },
      xColumn: 'edited',
      yColumn: 'edited2',
    });

    expect(label).toBe('revenue × region');
  });

  it('says nothing until both columns are chosen', () => {
    expect(buildBarChartMetaLabel({ xColumn: 'region' })).toBe('');
    expect(buildBarChartMetaLabel({})).toBe('');
  });
});

describe('buildBarChartRenderKeyExtra', () => {
  it('covers the columns and the theme', () => {
    expect(buildBarChartRenderKeyExtra({
      xColumn: 'region', yColumn: 'revenue', theme: 'plotly',
    })).toEqual({ x: 'region', y: 'revenue', theme: 'plotly' });
  });

  it('prefers what the backend applied', () => {
    const extra = buildBarChartRenderKeyExtra({
      responseData: { x_column: 'region', theme: 'plotly_dark' },
      xColumn: 'edited',
      theme: 'plotly',
    });

    expect(extra.x).toBe('region');
    expect(extra.theme).toBe('plotly_dark');
  });

  it('reports nulls rather than undefined for a node with nothing chosen', () => {
    expect(buildBarChartRenderKeyExtra({})).toEqual({ x: null, y: null, theme: null });
  });
});

describe('figure patches', () => {
  it('are pass-through — the bar chart needs no client-side fixing', () => {
    const layout = { title: 'revenue × region' };
    const data = [{ type: 'bar' }];

    expect(patchBarChartPlotLayout({ layout })).toBe(layout);
    expect(patchBarChartPlotData({ data })).toBe(data);
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildBarChartFormPayload(state());

    expect(parseBarChartFormFields(posted))
      .toEqual({ xColumn: 'region', yColumn: 'revenue' });
  });
});
