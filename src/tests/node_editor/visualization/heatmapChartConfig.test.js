import { describe, it, expect } from 'vitest';

import {
  COLORSCALE_OPTIONS,
  DEFAULT_COLORSCALE,
  VALID_COLORSCALES,
  buildHeatmapFormPayload,
  buildHeatmapMetaLabel,
  buildHeatmapRenderKeyExtra,
  heatmapCanApply,
  parseHeatmapFormFields,
  resolveShowScale,
} from 'src/components/Editor/Visualization/utils/heatmapChartConfig';

/**
 * The Heatmap panel's state <-> formData layer.
 *
 * The heatmap needs three distinct columns, and the values column is stored
 * under both z_column and values_column so either spelling round-trips.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    xColumn: 'day',
    yColumn: 'hour',
    zColumn: 'load',
    theme: 'plotly_dark',
    colorscale: DEFAULT_COLORSCALE,
    showScale: true,
    reverseScale: false,
    hoverOnGaps: false,
    ...overrides,
  };
}

describe('colorscale options', () => {
  it('defaults to a scale that is on the list', () => {
    expect(VALID_COLORSCALES.has(DEFAULT_COLORSCALE)).toBe(true);
  });

  it('defaults to the same scale the backend falls back to', () => {
    /**
     * Pinned as a literal on both sides: this must stay equal to
     * DEFAULT_COLORSCALE in node_editor/utils/visualization/heatmap.py and to
     * the colorscale default the heatmap node schema declares in formData.js.
     * If they drift, a payload posted without a colorscale renders in one scale
     * while the panel shows another.
     */
    expect(DEFAULT_COLORSCALE).toBe('Hot');
  });

  it('offers every valid scale in the picker and nothing else', () => {
    const offered = COLORSCALE_OPTIONS.map((o) => o.value);

    expect(offered.slice().sort()).toEqual([...VALID_COLORSCALES].sort());
    expect(new Set(offered).size).toBe(offered.length);
  });

  it('offers scales Plotly knows by name', () => {
    ['Viridis', 'Plasma', 'Hot', 'Blues'].forEach((scale) => {
      expect(VALID_COLORSCALES.has(scale)).toBe(true);
    });
  });
});

describe('resolveShowScale', () => {
  it('shows the colour bar unless it was turned off', () => {
    /** The other heatmap toggles default off; this one defaults on. */
    expect(resolveShowScale(null)).toBe(true);
    expect(resolveShowScale(undefined)).toBe(true);
  });

  it('uses a real boolean as is', () => {
    expect(resolveShowScale(true)).toBe(true);
    expect(resolveShowScale(false)).toBe(false);
  });

  it('reads the flags a form can send as text', () => {
    ['1', 'true', 'yes', 'on'].forEach((raw) => {
      expect(resolveShowScale(raw)).toBe(true);
    });
    ['0', 'false', 'no', 'off'].forEach((raw) => {
      expect(resolveShowScale(raw)).toBe(false);
    });
  });
});

describe('parseHeatmapFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseHeatmapFormFields(null)).toEqual({
      xColumn: null,
      yColumn: null,
      zColumn: null,
      colorscale: DEFAULT_COLORSCALE,
      showScale: true,
      reverseScale: false,
      hoverOnGaps: false,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseHeatmapFormFields({
      x_column: 'day',
      y_column: 'hour',
      z_column: 'load',
      colorscale: 'Plasma',
      showscale: false,
      reversescale: true,
      hoverongaps: true,
    });

    expect(fields).toEqual({
      xColumn: 'day',
      yColumn: 'hour',
      zColumn: 'load',
      colorscale: 'Plasma',
      showScale: false,
      reverseScale: true,
      hoverOnGaps: true,
    });
  });

  it('reads the values column under either spelling', () => {
    expect(parseHeatmapFormFields({ values_column: 'load' }).zColumn).toBe('load');
    expect(parseHeatmapFormFields({ zColumn: 'load' }).zColumn).toBe('load');
    expect(parseHeatmapFormFields({ valuesColumn: 'load' }).zColumn).toBe('load');
  });

  it('prefers z_column when both spellings were saved', () => {
    expect(parseHeatmapFormFields({ z_column: 'load', values_column: 'stale' }).zColumn)
      .toBe('load');
  });

  it('repairs a saved scale the picker no longer offers', () => {
    expect(parseHeatmapFormFields({ colorscale: 'Neon' }).colorscale).toBe(DEFAULT_COLORSCALE);
  });

  it('accepts the camelCase payload the editor posts', () => {
    const fields = parseHeatmapFormFields({
      xColumn: 'day', yColumn: 'hour', colorScale: 'Blues', reverseScale: true,
    });

    expect(fields.xColumn).toBe('day');
    expect(fields.colorscale).toBe('Blues');
    expect(fields.reverseScale).toBe(true);
  });
});

describe('buildHeatmapFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    expect(buildHeatmapFormPayload(state())).toEqual({
      node_item_id: 42,
      x_column: 'day',
      y_column: 'hour',
      z_column: 'load',
      values_column: 'load',
      theme: 'plotly_dark',
      colorscale: DEFAULT_COLORSCALE,
      showscale: true,
      reversescale: false,
      hoverongaps: false,
      input_data: {},
    });
  });

  it('sends the values column under both names the backend reads', () => {
    const payload = buildHeatmapFormPayload(state());

    expect(payload.values_column).toBe(payload.z_column);
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7 } };

    expect(buildHeatmapFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7 });
  });
});

describe('heatmapCanApply', () => {
  it('needs three distinct columns', () => {
    expect(heatmapCanApply('day', 'hour', 'load')).toBe(true);
  });

  it('refuses an incomplete choice', () => {
    expect(heatmapCanApply(null, 'hour', 'load')).toBe(false);
    expect(heatmapCanApply('day', 'hour', null)).toBe(false);
  });

  it('refuses a column used twice, which the backend would reject', () => {
    expect(heatmapCanApply('day', 'day', 'load')).toBe(false);
    expect(heatmapCanApply('day', 'hour', 'day')).toBe(false);
  });
});

describe('buildHeatmapMetaLabel', () => {
  it('names all three columns', () => {
    expect(buildHeatmapMetaLabel({ xColumn: 'day', yColumn: 'hour', zColumn: 'load' }))
      .toBe('load by hour × day');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    expect(buildHeatmapMetaLabel({
      responseData: { x_column: 'day', y_column: 'hour', z_column: 'load' },
      xColumn: 'edited',
    })).toBe('load by hour × day');
  });

  it('says nothing until all three columns are chosen', () => {
    expect(buildHeatmapMetaLabel({ xColumn: 'day', yColumn: 'hour' })).toBe('');
  });
});

describe('buildHeatmapRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    expect(buildHeatmapRenderKeyExtra({
      xColumn: 'day',
      yColumn: 'hour',
      zColumn: 'load',
      theme: 'plotly',
      colorscale: 'Plasma',
      showScale: true,
      reverseScale: false,
      hoverOnGaps: false,
    })).toEqual({
      x: 'day',
      y: 'hour',
      z: 'load',
      theme: 'plotly',
      colorscale: 'Plasma',
      showscale: true,
      reversescale: false,
      hoverongaps: false,
    });
  });

  it('keeps a toggle the backend turned off rather than treating it as unset', () => {
    const extra = buildHeatmapRenderKeyExtra({
      responseData: { showscale: false }, showScale: true,
    });

    expect(extra.showscale).toBe(false);
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildHeatmapFormPayload(state({
      colorscale: 'Plasma', showScale: false, reverseScale: true, hoverOnGaps: true,
    }));

    expect(parseHeatmapFormFields(posted)).toEqual({
      xColumn: 'day',
      yColumn: 'hour',
      zColumn: 'load',
      colorscale: 'Plasma',
      showScale: false,
      reverseScale: true,
      hoverOnGaps: true,
    });
  });
});
