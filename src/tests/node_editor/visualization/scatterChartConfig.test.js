import { describe, it, expect } from 'vitest';

import {
  DEFAULT_MARKER_SIZE,
  DEFAULT_SCATTER_MODE,
  DEFAULT_TEXT_POSITION,
  MAX_MARKER_SIZE,
  MIN_MARKER_SIZE,
  SCATTER_MODE_OPTIONS,
  TEXT_POSITION_OPTIONS,
  VALID_SCATTER_MODES,
  VALID_TEXT_POSITIONS,
  buildScatterFormPayload,
  buildScatterMetaLabel,
  buildScatterRenderKeyExtra,
  clampMarkerSize,
  clampScatterGap,
  filterScatterResponseMessage,
  loadOptionalColumn,
  parseScatterFormFields,
  pruneScatterDependentFields,
  scatterCanApply,
} from 'src/components/Editor/Visualization/utils/scatterChartConfig';

/**
 * The Scatter Plot panel's state <-> formData layer.
 *
 * Scatter has the most conditional fields of any chart panel: the text column
 * only exists in markers+text mode and the scatter gap only when the points are
 * grouped. Those fields have to be dropped from the payload when they no longer
 * apply, otherwise scatter_plot.py refuses the combination.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    xColumn: 'height',
    yColumn: 'weight',
    theme: 'plotly_dark',
    mode: 'markers',
    markerSize: 12,
    colorColumn: null,
    textColumn: null,
    textPosition: DEFAULT_TEXT_POSITION,
    groupColumn: null,
    scatterGap: null,
    ...overrides,
  };
}

describe('option sets match the backend', () => {
  it('offers the modes scatter_plot.py accepts', () => {
    expect([...VALID_SCATTER_MODES].sort())
      .toEqual(['lines', 'lines+markers', 'markers', 'markers+text']);
  });

  it('offers the text positions scatter_plot.py accepts', () => {
    expect([...VALID_TEXT_POSITIONS].sort()).toEqual([
      'bottom center', 'bottom left', 'bottom right',
      'middle center', 'top center', 'top left', 'top right',
    ]);
  });

  it('defaults to values that are on the lists', () => {
    expect(VALID_SCATTER_MODES.has(DEFAULT_SCATTER_MODE)).toBe(true);
    expect(VALID_TEXT_POSITIONS.has(DEFAULT_TEXT_POSITION)).toBe(true);
  });

  it('puts every valid choice in the pickers and nothing else', () => {
    expect(SCATTER_MODE_OPTIONS.map((o) => o.value).sort())
      .toEqual([...VALID_SCATTER_MODES].sort());
    expect(TEXT_POSITION_OPTIONS.map((o) => o.value).sort())
      .toEqual([...VALID_TEXT_POSITIONS].sort());
  });
});

describe('loadOptionalColumn', () => {
  it('trims a chosen column', () => {
    expect(loadOptionalColumn(' team ')).toBe('team');
  });

  it('reads nothing chosen as none', () => {
    expect(loadOptionalColumn(null)).toBeNull();
    expect(loadOptionalColumn('')).toBeNull();
    expect(loadOptionalColumn('   ')).toBeNull();
    expect(loadOptionalColumn(7)).toBeNull();
  });
});

describe('clampMarkerSize', () => {
  it('keeps a usable size', () => {
    expect(clampMarkerSize(20)).toBe(20);
    expect(clampMarkerSize('18')).toBe(18);
  });

  it('rounds to a whole number of pixels', () => {
    expect(clampMarkerSize(12.6)).toBe(13);
  });

  it('clamps to the range the backend accepts', () => {
    expect(clampMarkerSize(0)).toBe(MIN_MARKER_SIZE);
    expect(clampMarkerSize(-5)).toBe(MIN_MARKER_SIZE);
    expect(clampMarkerSize(999)).toBe(MAX_MARKER_SIZE);
  });

  it('falls back for anything unusable', () => {
    expect(clampMarkerSize('big')).toBe(DEFAULT_MARKER_SIZE);
    expect(clampMarkerSize(undefined)).toBe(DEFAULT_MARKER_SIZE);
  });
});

describe('clampScatterGap', () => {
  it('keeps a usable gap', () => {
    expect(clampScatterGap(0.4)).toBe(0.4);
    expect(clampScatterGap('0.5')).toBe(0.5);
  });

  it('clamps to the range the backend accepts', () => {
    expect(clampScatterGap(-1)).toBe(0);
    expect(clampScatterGap(9)).toBe(2);
  });

  it('reads no gap as "let Plotly decide"', () => {
    expect(clampScatterGap(null)).toBeNull();
    expect(clampScatterGap('')).toBeNull();
    expect(clampScatterGap('wide')).toBeNull();
  });
});

describe('parseScatterFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseScatterFormFields(null)).toEqual({
      xColumn: null,
      yColumn: null,
      mode: DEFAULT_SCATTER_MODE,
      markerSize: DEFAULT_MARKER_SIZE,
      colorColumn: null,
      textColumn: null,
      textPosition: DEFAULT_TEXT_POSITION,
      groupColumn: null,
      scatterGap: null,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseScatterFormFields({
      x_column: 'height',
      y_column: 'weight',
      mode: 'markers+text',
      marker_size: 20,
      color_column: 'score',
      text_column: 'label',
      text_position: 'bottom left',
    });

    expect(fields.mode).toBe('markers+text');
    expect(fields.markerSize).toBe(20);
    expect(fields.colorColumn).toBe('score');
    expect(fields.textColumn).toBe('label');
    expect(fields.textPosition).toBe('bottom left');
  });

  it('accepts the camelCase payload the editor posts', () => {
    const fields = parseScatterFormFields({
      xColumn: 'height', yColumn: 'weight', scatterMode: 'lines', markerSize: 20,
    });

    expect(fields.xColumn).toBe('height');
    expect(fields.mode).toBe('lines');
    expect(fields.markerSize).toBe(20);
  });

  it('drops a saved text column once the mode no longer labels points', () => {
    /** scatter_plot.py only reads text_column in markers+text mode. */
    const fields = parseScatterFormFields({ mode: 'markers', text_column: 'label' });

    expect(fields.textColumn).toBeNull();
    expect(fields.textPosition).toBe(DEFAULT_TEXT_POSITION);
  });

  it('drops a saved gap once the points are no longer grouped', () => {
    expect(parseScatterFormFields({ scatter_gap: 0.4 }).scatterGap).toBeNull();
  });

  it('keeps the gap when a group column is still chosen', () => {
    const fields = parseScatterFormFields({ group_column: 'team', scatter_gap: 0.4 });

    expect(fields.groupColumn).toBe('team');
    expect(fields.scatterGap).toBe(0.4);
  });

  it('repairs a saved option the backend no longer offers', () => {
    expect(parseScatterFormFields({ mode: 'bars' }).mode).toBe(DEFAULT_SCATTER_MODE);
  });
});

describe('buildScatterFormPayload', () => {
  it('posts the required fields under the keys the backend reads', () => {
    expect(buildScatterFormPayload(state())).toEqual({
      node_item_id: 42,
      x_column: 'height',
      y_column: 'weight',
      theme: 'plotly_dark',
      mode: 'markers',
      marker_size: 12,
      input_data: {},
    });
  });

  it('omits the optional columns that were not chosen', () => {
    const payload = buildScatterFormPayload(state());

    expect(payload).not.toHaveProperty('color_column');
    expect(payload).not.toHaveProperty('text_column');
    expect(payload).not.toHaveProperty('group_column');
  });

  it('includes a chosen colour column', () => {
    expect(buildScatterFormPayload(state({ colorColumn: 'score' })).color_column).toBe('score');
  });

  it('only sends the text column in the mode that draws it', () => {
    const labelled = buildScatterFormPayload(state({
      mode: 'markers+text', textColumn: 'label', textPosition: 'top left',
    }));
    const plain = buildScatterFormPayload(state({ mode: 'markers', textColumn: 'label' }));

    expect(labelled.text_column).toBe('label');
    expect(labelled.text_position).toBe('top left');
    expect(plain).not.toHaveProperty('text_column');
  });

  it('only sends the gap alongside the group it spaces out', () => {
    const grouped = buildScatterFormPayload(state({ groupColumn: 'team', scatterGap: 0.4 }));
    const ungrouped = buildScatterFormPayload(state({ scatterGap: 0.4 }));

    expect(grouped.group_column).toBe('team');
    expect(grouped.scatter_gap).toBe(0.4);
    expect(ungrouped).not.toHaveProperty('scatter_gap');
  });

  it('omits an unusable gap rather than posting null', () => {
    const payload = buildScatterFormPayload(state({ groupColumn: 'team', scatterGap: 'wide' }));

    expect(payload).not.toHaveProperty('scatter_gap');
  });

  it('clamps the marker size on the way out', () => {
    expect(buildScatterFormPayload(state({ markerSize: 999 })).marker_size).toBe(MAX_MARKER_SIZE);
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7 } };

    expect(buildScatterFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7 });
  });
});

describe('pruneScatterDependentFields', () => {
  it('keeps the fields that still apply', () => {
    expect(pruneScatterDependentFields({
      mode: 'markers+text',
      groupColumn: 'team',
      textColumn: 'label',
      textPosition: 'top left',
      scatterGap: 0.4,
    })).toEqual({ textColumn: 'label', textPosition: 'top left', scatterGap: 0.4 });
  });

  it('clears the text fields when the mode stops labelling points', () => {
    expect(pruneScatterDependentFields({
      mode: 'markers',
      groupColumn: null,
      textColumn: 'label',
      textPosition: 'top left',
      scatterGap: null,
    })).toEqual({
      textColumn: null, textPosition: DEFAULT_TEXT_POSITION, scatterGap: null,
    });
  });

  it('clears the gap when the grouping is removed', () => {
    expect(pruneScatterDependentFields({
      mode: 'markers', groupColumn: null, textColumn: null, textPosition: DEFAULT_TEXT_POSITION, scatterGap: 0.4,
    }).scatterGap).toBeNull();
  });
});

describe('filterScatterResponseMessage', () => {
  /**
   * The backend's validation message stays on screen until the next Generate.
   * Once the user changes the setting the message was about, it is stale and
   * would otherwise contradict what the form now shows.
   */

  it('keeps a message that still describes the current form', () => {
    expect(filterScatterResponseMessage('Column not found in data: "depth"', {
      responseData: { mode: 'markers' }, mode: 'markers', groupColumn: null,
    })).toBe('Column not found in data: "depth"');
  });

  it('drops everything once the mode has been changed', () => {
    expect(filterScatterResponseMessage('some error', {
      responseData: { mode: 'markers' }, mode: 'lines', groupColumn: null,
    })).toBe('');
  });

  it('drops the text-column complaint once the mode no longer needs one', () => {
    expect(filterScatterResponseMessage('text_column is required when mode is markers+text.', {
      responseData: {}, mode: 'markers', groupColumn: null,
    })).toBe('');
  });

  it('drops a grouping complaint once the grouping is removed', () => {
    expect(filterScatterResponseMessage('Group column must differ from X and Y columns.', {
      responseData: { group_column: 'team' }, mode: 'markers', groupColumn: null,
    })).toBe('');
  });

  it('has nothing to do when there is no message', () => {
    expect(filterScatterResponseMessage('', { mode: 'markers', groupColumn: null })).toBe('');
  });
});

describe('scatterCanApply', () => {
  it('needs two different columns', () => {
    expect(scatterCanApply('height', 'weight')).toBe(true);
    expect(scatterCanApply('height', 'height')).toBe(false);
    expect(scatterCanApply(null, 'weight')).toBe(false);
  });
});

describe('meta label and render key', () => {
  it('names the axes', () => {
    expect(buildScatterMetaLabel({ xColumn: 'height', yColumn: 'weight' }))
      .toBe('weight × height');
  });

  it('covers every option that changes the figure', () => {
    const extra = buildScatterRenderKeyExtra({
      xColumn: 'height',
      yColumn: 'weight',
      theme: 'plotly',
      mode: 'markers+text',
      markerSize: 20,
      colorColumn: 'score',
      textColumn: 'label',
      textPosition: 'top left',
      groupColumn: 'team',
      scatterGap: 0.4,
    });

    expect(extra).toEqual({
      x: 'height',
      y: 'weight',
      theme: 'plotly',
      mode: 'markers+text',
      marker_size: 20,
      color_column: 'score',
      text_column: 'label',
      text_position: 'top left',
      group_column: 'team',
      scatter_gap: 0.4,
    });
  });

  it('prefers what the backend applied', () => {
    const extra = buildScatterRenderKeyExtra({
      responseData: { mode: 'markers', marker_size: 12 }, mode: 'lines', markerSize: 30,
    });

    expect(extra.mode).toBe('markers');
    expect(extra.marker_size).toBe(12);
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildScatterFormPayload(state({
      mode: 'markers+text',
      textColumn: 'label',
      textPosition: 'bottom left',
      colorColumn: 'score',
      groupColumn: 'team',
      scatterGap: 0.4,
      markerSize: 20,
    }));

    const fields = parseScatterFormFields(posted);

    expect(fields.mode).toBe('markers+text');
    expect(fields.textColumn).toBe('label');
    expect(fields.textPosition).toBe('bottom left');
    expect(fields.colorColumn).toBe('score');
    expect(fields.groupColumn).toBe('team');
    expect(fields.scatterGap).toBe(0.4);
    expect(fields.markerSize).toBe(20);
  });
});
