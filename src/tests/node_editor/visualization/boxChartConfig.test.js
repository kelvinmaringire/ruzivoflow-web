import { describe, it, expect } from 'vitest';

import {
  BOX_MEAN_OPTIONS,
  BOX_MODE_OPTIONS,
  BOX_POINTS_OPTIONS,
  DEFAULT_BOX_MEAN,
  DEFAULT_BOX_MODE,
  DEFAULT_BOX_POINTS,
  DEFAULT_JITTER,
  DEFAULT_ORIENTATION,
  DEFAULT_POINT_POS,
  MAX_Y_COLUMNS,
  ORIENTATION_OPTIONS,
  VALID_BOX_MODES,
  VALID_BOX_POINTS,
  boxModeApplies,
  boxPlotCanApply,
  boxPointsShowsJitterControls,
  buildBoxPlotFormPayload,
  buildBoxPlotMetaLabel,
  buildBoxPlotRenderKeyExtra,
  clampJitter,
  clampPointPos,
  normalizeOrientation,
  parseBoxMeanForApi,
  parseBoxPointsForApi,
  parseBoxPlotFormFields,
  parseYColumns,
  serializeBoxMeanForForm,
  serializeBoxPointsForForm,
} from 'src/components/Editor/Visualization/utils/boxChartConfig';

/**
 * The Box Plot panel's state <-> formData layer.
 *
 * Two things make this node awkward. First, boxpoints and boxmean are strings
 * in the form (a select cannot hold `false`) but Plotly wants real booleans, so
 * they are parsed on the way out and serialized back on the way in. Second,
 * boxmode only means anything when there is more than one box per category, so
 * it is left out of the payload otherwise.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    yColumns: ['weight'],
    categoryColumn: null,
    groupColumn: null,
    theme: 'plotly_dark',
    orientation: DEFAULT_ORIENTATION,
    boxPoints: DEFAULT_BOX_POINTS,
    boxMean: DEFAULT_BOX_MEAN,
    boxMode: DEFAULT_BOX_MODE,
    jitter: DEFAULT_JITTER,
    pointPos: DEFAULT_POINT_POS,
    ...overrides,
  };
}

describe('option sets', () => {
  it('defaults to values that are on the lists', () => {
    expect(VALID_BOX_POINTS.has(DEFAULT_BOX_POINTS)).toBe(true);
    expect(VALID_BOX_MODES.has(DEFAULT_BOX_MODE)).toBe(true);
  });

  it('offers the point choices box_plot.py accepts', () => {
    expect([...VALID_BOX_POINTS].sort())
      .toEqual(['all', 'false', 'outliers', 'suspectedoutliers']);
  });

  it('offers the box modes box_plot.py accepts', () => {
    expect([...VALID_BOX_MODES].sort()).toEqual(['group', 'overlay']);
  });

  it('puts every valid choice in the pickers and nothing else', () => {
    expect(BOX_POINTS_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_BOX_POINTS].sort());
    expect(BOX_MODE_OPTIONS.map((o) => o.value).sort()).toEqual([...VALID_BOX_MODES].sort());
  });

  it('offers both orientations and the three mean choices', () => {
    expect(ORIENTATION_OPTIONS.map((o) => o.value).sort()).toEqual(['h', 'v']);
    expect(BOX_MEAN_OPTIONS.map((o) => o.value).sort()).toEqual(['false', 'sd', 'true']);
  });
});

describe('normalizeOrientation', () => {
  it('normalises horizontal to the letter Plotly wants', () => {
    expect(normalizeOrientation('horizontal')).toBe('h');
    expect(normalizeOrientation('H')).toBe('h');
    expect(normalizeOrientation(' h ')).toBe('h');
  });

  it('normalises vertical the same way', () => {
    expect(normalizeOrientation('vertical')).toBe('v');
    expect(normalizeOrientation('V')).toBe('v');
  });

  it('falls back for anything else', () => {
    expect(normalizeOrientation('sideways')).toBe(DEFAULT_ORIENTATION);
    expect(normalizeOrientation(null)).toBe(DEFAULT_ORIENTATION);
  });
});

describe('boxpoints between the form and the API', () => {
  it('turns the form string into what Plotly wants', () => {
    expect(parseBoxPointsForApi('all')).toBe('all');
    expect(parseBoxPointsForApi('outliers')).toBe('outliers');
    expect(parseBoxPointsForApi('suspectedoutliers')).toBe('suspectedoutliers');
  });

  it('turns the off choices into a real false', () => {
    /** A select cannot hold `false`, so the form stores the string "false". */
    expect(parseBoxPointsForApi('false')).toBe(false);
    expect(parseBoxPointsForApi('none')).toBe(false);
    expect(parseBoxPointsForApi(null)).toBe(false);
    expect(parseBoxPointsForApi('')).toBe(false);
  });

  it('reads a checkbox true as showing every point', () => {
    expect(parseBoxPointsForApi(true)).toBe('all');
    expect(parseBoxPointsForApi('true')).toBe('all');
  });

  it('falls back to off for anything unknown', () => {
    expect(parseBoxPointsForApi('sometimes')).toBe(false);
    expect(parseBoxPointsForApi(7)).toBe(false);
  });

  it('serializes back into a value the select can hold', () => {
    expect(serializeBoxPointsForForm(false)).toBe('false');
    expect(serializeBoxPointsForForm(true)).toBe('all');
    expect(serializeBoxPointsForForm('outliers')).toBe('outliers');
  });

  it('round-trips through both directions', () => {
    ['false', 'all', 'outliers', 'suspectedoutliers'].forEach((value) => {
      expect(serializeBoxPointsForForm(parseBoxPointsForApi(value))).toBe(value);
    });
  });
});

describe('boxmean between the form and the API', () => {
  it('turns the form string into what Plotly wants', () => {
    expect(parseBoxMeanForApi('sd')).toBe('sd');
    expect(parseBoxMeanForApi('true')).toBe(true);
    expect(parseBoxMeanForApi('false')).toBe(false);
  });

  it('reads a real boolean as is', () => {
    expect(parseBoxMeanForApi(true)).toBe(true);
    expect(parseBoxMeanForApi(false)).toBe(false);
  });

  it('falls back to off for anything unknown', () => {
    expect(parseBoxMeanForApi('maybe')).toBe(false);
    expect(parseBoxMeanForApi(null)).toBe(false);
  });

  it('round-trips through both directions', () => {
    ['false', 'true', 'sd'].forEach((value) => {
      expect(serializeBoxMeanForForm(parseBoxMeanForApi(value))).toBe(value);
    });
  });
});

describe('clampJitter and clampPointPos', () => {
  it('keep a usable jitter', () => {
    expect(clampJitter(0.5)).toBe(0.5);
    expect(clampJitter('0.5')).toBe(0.5);
  });

  it('clamp the jitter to the range Plotly accepts', () => {
    expect(clampJitter(5)).toBe(1);
    expect(clampJitter(-1)).toBe(0);
  });

  it('fall back for an unusable jitter', () => {
    expect(clampJitter('wide')).toBe(DEFAULT_JITTER);
    expect(clampJitter(undefined)).toBe(DEFAULT_JITTER);
  });

  it('let the point position sit either side of the box', () => {
    expect(clampPointPos(1.5)).toBe(1.5);
    expect(clampPointPos(-2)).toBe(-2);
  });

  it('fall back for an unusable point position', () => {
    expect(clampPointPos('left')).toBe(DEFAULT_POINT_POS);
    expect(clampPointPos(undefined)).toBe(DEFAULT_POINT_POS);
  });
});

describe('parseYColumns', () => {
  it('reads the saved list', () => {
    expect(parseYColumns({ y_columns: ['weight', 'length'] })).toEqual(['weight', 'length']);
  });

  it('reads every alias the panel might have saved', () => {
    ['y_columns', 'yColumns', 'values_columns', 'valuesColumns'].forEach((key) => {
      expect(parseYColumns({ [key]: ['weight'] })).toEqual(['weight']);
    });
  });

  it('accepts a comma-separated string', () => {
    expect(parseYColumns({ y_columns: 'weight, length' })).toEqual(['weight', 'length']);
  });

  it('drops blank entries', () => {
    expect(parseYColumns({ y_columns: ['weight', '  ', null] })).toEqual(['weight']);
  });

  it('caps the list at what the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 5 }, (unused, i) => `c${i}`);

    expect(parseYColumns({ y_columns: many })).toHaveLength(MAX_Y_COLUMNS);
  });

  it('falls back to a single saved column', () => {
    expect(parseYColumns({ y_column: 'weight' })).toEqual(['weight']);
    expect(parseYColumns({ valuesColumn: 'weight' })).toEqual(['weight']);
  });

  it('reports nothing chosen as an empty list', () => {
    expect(parseYColumns({})).toEqual([]);
  });
});

describe('boxPointsShowsJitterControls', () => {
  it('shows the jitter controls only when points are drawn', () => {
    ['all', 'outliers', 'suspectedoutliers'].forEach((value) => {
      expect(boxPointsShowsJitterControls(value)).toBe(true);
    });
  });

  it('hides them when the points are off', () => {
    expect(boxPointsShowsJitterControls('false')).toBe(false);
    expect(boxPointsShowsJitterControls(null)).toBe(false);
  });
});

describe('boxModeApplies', () => {
  it('applies when a group column splits each box', () => {
    expect(boxModeApplies(['weight'], null, 'shift')).toBe(true);
  });

  it('applies when several series share a category', () => {
    expect(boxModeApplies(['weight', 'length'], 'batch', null)).toBe(true);
  });

  it('does not apply to a single series with no grouping', () => {
    /** With one box per category there is nothing to group or overlay. */
    expect(boxModeApplies(['weight'], 'batch', null)).toBe(false);
    expect(boxModeApplies(['weight'], null, null)).toBe(false);
    expect(boxModeApplies(['weight', 'length'], null, null)).toBe(false);
  });
});

describe('parseBoxPlotFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseBoxPlotFormFields(null)).toEqual({
      yColumns: [],
      categoryColumn: null,
      groupColumn: null,
      orientation: DEFAULT_ORIENTATION,
      boxPoints: DEFAULT_BOX_POINTS,
      boxMean: DEFAULT_BOX_MEAN,
      boxMode: DEFAULT_BOX_MODE,
      jitter: DEFAULT_JITTER,
      pointPos: DEFAULT_POINT_POS,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseBoxPlotFormFields({
      y_columns: ['weight', 'length'],
      x_column: 'batch',
      group_column: 'shift',
      orientation: 'h',
      boxpoints: 'all',
      boxmean: 'sd',
      boxmode: 'overlay',
      jitter: 0.5,
      pointpos: 1,
    });

    expect(fields).toEqual({
      yColumns: ['weight', 'length'],
      categoryColumn: 'batch',
      groupColumn: 'shift',
      orientation: 'h',
      boxPoints: 'all',
      boxMean: 'sd',
      boxMode: 'overlay',
      jitter: 0.5,
      pointPos: 1,
    });
  });

  it('reads the category under the axis key or its own name', () => {
    expect(parseBoxPlotFormFields({ x_column: 'batch' }).categoryColumn).toBe('batch');
    expect(parseBoxPlotFormFields({ category_column: 'batch' }).categoryColumn).toBe('batch');
    expect(parseBoxPlotFormFields({ categoryColumn: 'batch' }).categoryColumn).toBe('batch');
  });

  it('accepts a box mode saved in a different case', () => {
    expect(parseBoxPlotFormFields({ boxmode: 'OVERLAY' }).boxMode).toBe('overlay');
  });

  it('repairs a saved option the backend no longer offers', () => {
    expect(parseBoxPlotFormFields({ boxmode: 'stack' }).boxMode).toBe(DEFAULT_BOX_MODE);
    expect(parseBoxPlotFormFields({ boxpoints: 'sometimes' }).boxPoints).toBe('false');
  });

  it('turns the API booleans back into values the selects can hold', () => {
    const fields = parseBoxPlotFormFields({ boxpoints: false, boxmean: true });

    expect(fields.boxPoints).toBe('false');
    expect(fields.boxMean).toBe('true');
  });
});

describe('buildBoxPlotFormPayload', () => {
  it('posts the configuration under the keys the backend reads', () => {
    expect(buildBoxPlotFormPayload(state())).toEqual({
      node_item_id: 42,
      y_columns: ['weight'],
      y_column: 'weight',
      values_columns: ['weight'],
      values_column: 'weight',
      theme: 'plotly_dark',
      orientation: 'v',
      boxpoints: false,
      boxmean: false,
      jitter: DEFAULT_JITTER,
      pointpos: DEFAULT_POINT_POS,
      input_data: {},
    });
  });

  it('sends the series under both names the backend reads', () => {
    const payload = buildBoxPlotFormPayload(state({ yColumns: ['weight', 'length'] }));

    expect(payload.values_columns).toEqual(payload.y_columns);
    expect(payload.values_column).toBe('weight');
  });

  it('converts the form strings into the booleans Plotly wants', () => {
    const payload = buildBoxPlotFormPayload(state({ boxPoints: 'all', boxMean: 'sd' }));

    expect(payload.boxpoints).toBe('all');
    expect(payload.boxmean).toBe('sd');
  });

  it('includes the category under both names when one is chosen', () => {
    const payload = buildBoxPlotFormPayload(state({ categoryColumn: 'batch' }));

    expect(payload.x_column).toBe('batch');
    expect(payload.category_column).toBe('batch');
  });

  it('omits the category keys when none was chosen', () => {
    const payload = buildBoxPlotFormPayload(state());

    expect(payload).not.toHaveProperty('x_column');
    expect(payload).not.toHaveProperty('category_column');
  });

  it('only sends the box mode when there is something to arrange', () => {
    const grouped = buildBoxPlotFormPayload(state({ groupColumn: 'shift', boxMode: 'overlay' }));
    const single = buildBoxPlotFormPayload(state({ boxMode: 'overlay' }));

    expect(grouped.boxmode).toBe('overlay');
    expect(single).not.toHaveProperty('boxmode');
  });

  it('caps the series list at what the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 5 }, (unused, i) => `c${i}`);

    expect(buildBoxPlotFormPayload(state({ yColumns: many })).y_columns)
      .toHaveLength(MAX_Y_COLUMNS);
  });

  it('detaches the posted list from the panel state', () => {
    const panelState = state({ yColumns: ['weight'] });

    buildBoxPlotFormPayload(panelState).y_columns.push('mutated');

    expect(panelState.yColumns).toEqual(['weight']);
  });

  it('posts no series when none is chosen, letting the backend say so', () => {
    const payload = buildBoxPlotFormPayload(state({ yColumns: [] }));

    expect(payload.y_columns).toEqual([]);
    expect(payload.y_column).toBeNull();
  });
});

describe('boxPlotCanApply', () => {
  it('needs at least one series', () => {
    expect(boxPlotCanApply(['weight'], null, null)).toBe(true);
    expect(boxPlotCanApply([], null, null)).toBe(false);
  });

  it('refuses a category that repeats a series', () => {
    expect(boxPlotCanApply(['weight'], 'weight', null)).toBe(false);
  });

  it('refuses a group that repeats a series or the category', () => {
    expect(boxPlotCanApply(['weight'], null, 'weight')).toBe(false);
    expect(boxPlotCanApply(['weight'], 'batch', 'batch')).toBe(false);
  });

  it('accepts a full, distinct choice', () => {
    expect(boxPlotCanApply(['weight'], 'batch', 'shift')).toBe(true);
  });

  it('refuses more series than the backend will plot', () => {
    const many = Array.from({ length: MAX_Y_COLUMNS + 1 }, (unused, i) => `c${i}`);

    expect(boxPlotCanApply(many, null, null)).toBe(false);
  });
});

describe('buildBoxPlotMetaLabel', () => {
  it('names a single series on its own', () => {
    expect(buildBoxPlotMetaLabel(null, ['weight'], null, null)).toBe('weight');
  });

  it('counts several series rather than listing them', () => {
    expect(buildBoxPlotMetaLabel(null, ['weight', 'length'], null, null)).toBe('2 series');
  });

  it('describes the split', () => {
    expect(buildBoxPlotMetaLabel(null, ['weight'], 'batch', null)).toBe('weight by batch');
    expect(buildBoxPlotMetaLabel(null, ['weight'], null, 'shift')).toBe('weight by shift');
    expect(buildBoxPlotMetaLabel(null, ['weight'], 'batch', 'shift'))
      .toBe('weight by batch and shift');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    const label = buildBoxPlotMetaLabel(
      { y_columns: ['weight'], x_column: 'batch' },
      ['edited'],
      'edited2',
      null,
    );

    expect(label).toBe('weight by batch');
  });

  it('says nothing until a series is chosen', () => {
    expect(buildBoxPlotMetaLabel(null, [], null, null)).toBe('');
  });
});

describe('buildBoxPlotRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    expect(buildBoxPlotRenderKeyExtra({
      yColumns: ['weight'],
      categoryColumn: 'batch',
      groupColumn: 'shift',
      theme: 'plotly',
      orientation: 'h',
      boxPoints: 'all',
      boxMean: 'sd',
      boxMode: 'overlay',
      jitter: 0.5,
      pointPos: 1,
    })).toEqual({
      y: ['weight'],
      cat: 'batch',
      group: 'shift',
      theme: 'plotly',
      orientation: 'h',
      boxpoints: 'all',
      boxmean: 'sd',
      boxmode: 'overlay',
      jitter: 0.5,
      pointpos: 1,
    });
  });

  it('prefers what the backend applied', () => {
    const extra = buildBoxPlotRenderKeyExtra({
      responseData: { y_columns: ['weight'], orientation: 'v' },
      yColumns: ['edited'],
      orientation: 'h',
    });

    expect(extra.y).toEqual(['weight']);
    expect(extra.orientation).toBe('v');
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildBoxPlotFormPayload(state({
      yColumns: ['weight', 'length'],
      categoryColumn: 'batch',
      groupColumn: 'shift',
      orientation: 'h',
      boxPoints: 'outliers',
      boxMean: 'sd',
      boxMode: 'overlay',
      jitter: 0.5,
      pointPos: 1,
    }));

    expect(parseBoxPlotFormFields(posted)).toEqual({
      yColumns: ['weight', 'length'],
      categoryColumn: 'batch',
      groupColumn: 'shift',
      orientation: 'h',
      boxPoints: 'outliers',
      boxMean: 'sd',
      boxMode: 'overlay',
      jitter: 0.5,
      pointPos: 1,
    });
  });
});
