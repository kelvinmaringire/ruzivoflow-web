import { describe, it, expect } from 'vitest';

import {
  buildAggregationFormData,
  canApplyAggregation,
  cloneAggregationRules,
  defaultAggregationRule,
  defaultAggregationState,
  dtypeLooksTemporal,
  getCalculatedColumnNames,
  getReferencedOffUpstreamColumns,
  getTimeBucketEligibleColumnNames,
  inferAggregatedOutputColumns,
  normalizeAggregationOperation,
  parseAggregationFormData,
  pivotModeFromFormData,
  resolveTimeBucketPayload,
} from 'src/components/Editor/DataManipulation/utils/aggregationPipeline';

/**
 * The Aggregation panel's state <-> formData layer. The node has two mutually
 * exclusive modes, and the payload it posts has to match what the backend
 * accepts (node_editor/utils/data/aggregation.py) — in particular the guard
 * that a time bucket is never sent without the column it buckets on, which the
 * backend rejects outright.
 */

function stateWith(overrides) {
  return { ...defaultAggregationState(), ...overrides };
}

describe('normalizeAggregationOperation', () => {
  it('keeps a supported operation', () => {
    expect(normalizeAggregationOperation('mean')).toBe('mean');
  });

  it('falls back to sum for anything else', () => {
    expect(normalizeAggregationOperation('teleport')).toBe('sum');
    expect(normalizeAggregationOperation(null)).toBe('sum');
    expect(normalizeAggregationOperation(42)).toBe('sum');
  });
});

describe('cloneAggregationRules', () => {
  it('normalises each saved rule', () => {
    expect(cloneAggregationRules([{ column: 'revenue', operation: 'nope', output_column: 7 }]))
      .toEqual([{ column: 'revenue', operation: 'sum', output_column: '7' }]);
  });

  it('treats a blank column as none chosen', () => {
    expect(cloneAggregationRules([{ column: '', operation: 'sum' }])[0].column).toBeNull();
  });

  it('gives an empty list one blank rule to edit', () => {
    expect(cloneAggregationRules([])).toEqual([defaultAggregationRule()]);
    expect(cloneAggregationRules(null)).toEqual([defaultAggregationRule()]);
  });

  it('detaches the rules from the saved object', () => {
    const saved = [{ column: 'revenue', operation: 'sum', output_column: '' }];

    cloneAggregationRules(saved)[0].column = 'changed';

    expect(saved[0].column).toBe('revenue');
  });
});

describe('pivotModeFromFormData', () => {
  it('reads the flag the backend actually looks at', () => {
    expect(pivotModeFromFormData({ pivot_mode: true })).toBe(true);
    expect(pivotModeFromFormData({ pivotMode: true })).toBe(true);
    expect(pivotModeFromFormData({ pivot_mode: false })).toBe(false);
  });

  it('accepts the flag as a string or number', () => {
    expect(pivotModeFromFormData({ pivot_mode: '1' })).toBe(true);
    expect(pivotModeFromFormData({ pivot_mode: 1 })).toBe(true);
    expect(pivotModeFromFormData({ pivot_mode: '0' })).toBe(false);
  });

  it('falls back to aggregation_mode when no flag was saved', () => {
    expect(pivotModeFromFormData({ aggregation_mode: 'pivot' })).toBe(true);
    expect(pivotModeFromFormData({ aggregation_mode: 'groupby' })).toBe(false);
  });

  it('lets an explicit flag win over aggregation_mode', () => {
    expect(pivotModeFromFormData({ pivot_mode: false, aggregation_mode: 'pivot' })).toBe(false);
  });

  it('defaults to group-by', () => {
    expect(pivotModeFromFormData({})).toBe(false);
    expect(pivotModeFromFormData(null)).toBe(false);
  });
});

describe('parseAggregationFormData', () => {
  it('starts a fresh node from the defaults', () => {
    expect(parseAggregationFormData(null)).toEqual(defaultAggregationState());
  });

  it('reads a saved group-by configuration', () => {
    const state = parseAggregationFormData({
      group_by: ['region'],
      aggregation_rules: [{ column: 'revenue', operation: 'sum' }],
      sort_column: 'revenue_sum',
      sort_descending: true,
      limit_rows: 10,
    });

    expect(state.aggregationMode).toBe('groupby');
    expect(state.groupBy).toEqual(['region']);
    expect(state.sortOrder).toBe('desc');
    expect(state.limitRows).toBe(10);
  });

  it('reads a saved pivot configuration', () => {
    const state = parseAggregationFormData({
      pivot_mode: true,
      pivot_rows: ['region'],
      pivot_columns: ['channel'],
      pivot_values: ['revenue'],
      pivot_aggfunc: 'mean',
    });

    expect(state.aggregationMode).toBe('pivot');
    expect(state.pivotValues).toEqual(['revenue']);
    expect(state.pivotAggfunc).toBe('mean');
  });

  it('drops blank column names from the saved lists', () => {
    const state = parseAggregationFormData({ group_by: ['region', '  ', null, 7] });

    expect(state.groupBy).toEqual(['region']);
  });

  it('ignores a limit that is not a usable positive number', () => {
    expect(parseAggregationFormData({ limit_rows: 0 }).limitRows).toBeNull();
    expect(parseAggregationFormData({ limit_rows: 'many' }).limitRows).toBeNull();
    expect(parseAggregationFormData({ limit_rows: '' }).limitRows).toBeNull();
  });

  it('opens the advanced section when a time bucket was configured', () => {
    const state = parseAggregationFormData({ time_bucket_column: 'day', time_bucket: 'month' });

    expect(state.timeBucketColumn).toBe('day');
    expect(state.timeBucket).toBe('month');
    expect(state.advancedOpen).toBe(true);
  });

  it('falls back to daily for an unsupported saved period', () => {
    const state = parseAggregationFormData({ time_bucket_column: 'day', time_bucket: 'fortnight' });

    expect(state.timeBucket).toBe('day');
  });

  it('ignores a bucket period saved without a column', () => {
    const state = parseAggregationFormData({ time_bucket: 'month' });

    expect(state.timeBucketColumn).toBeNull();
    expect(state.advancedOpen).toBe(false);
  });

  it('keeps only well-formed calculated columns', () => {
    const state = parseAggregationFormData({
      custom_expressions: [{ output_column: 'x', expression: 'a + b' }, null, 'nope'],
    });

    expect(state.customExpressions).toEqual([{ output_column: 'x', expression: 'a + b' }]);
  });
});

describe('resolveTimeBucketPayload', () => {
  it('sends both parts when a column is chosen', () => {
    expect(resolveTimeBucketPayload({ timeBucketColumn: 'day', timeBucket: 'week' }))
      .toEqual({ time_bucket_column: 'day', time_bucket: 'week' });
  });

  it('never sends a period without a column', () => {
    /** The backend rejects `time_bucket` with no `time_bucket_column`. */
    expect(resolveTimeBucketPayload({ timeBucketColumn: null, timeBucket: 'week' }))
      .toEqual({ time_bucket_column: null, time_bucket: null });
    expect(resolveTimeBucketPayload({ timeBucketColumn: '   ', timeBucket: 'week' }))
      .toEqual({ time_bucket_column: null, time_bucket: null });
  });

  it('defaults an unsupported period to daily', () => {
    expect(resolveTimeBucketPayload({ timeBucketColumn: 'day', timeBucket: 'fortnight' }).time_bucket)
      .toBe('day');
  });

  it('trims the column name', () => {
    expect(resolveTimeBucketPayload({ timeBucketColumn: ' day ', timeBucket: 'day' }).time_bucket_column)
      .toBe('day');
  });
});

describe('buildAggregationFormData', () => {
  it('posts the group-by configuration with the node id', () => {
    const payload = buildAggregationFormData(stateWith({
      groupBy: ['region'],
      aggregationRules: [{ column: 'revenue', operation: 'sum', output_column: '' }],
    }), 42);

    expect(payload.node_item_id).toBe(42);
    expect(payload.pivot_mode).toBe(false);
    expect(payload.group_by).toEqual(['region']);
    expect(payload.aggregation_rules).toEqual([{ column: 'revenue', operation: 'sum' }]);
  });

  it('omits an output name the user left blank', () => {
    const payload = buildAggregationFormData(stateWith({
      groupBy: ['region'],
      aggregationRules: [{ column: 'revenue', operation: 'sum', output_column: '   ' }],
    }), 1);

    expect(payload.aggregation_rules[0]).not.toHaveProperty('output_column');
  });

  it('drops rules with no column chosen', () => {
    const payload = buildAggregationFormData(stateWith({
      groupBy: ['region'],
      aggregationRules: [
        { column: 'revenue', operation: 'sum' },
        defaultAggregationRule(),
      ],
    }), 1);

    expect(payload.aggregation_rules).toHaveLength(1);
  });

  it('blanks the pivot fields in group-by mode', () => {
    const payload = buildAggregationFormData(stateWith({
      groupBy: ['region'],
      pivotRows: ['stale'],
      pivotValues: ['stale'],
    }), 1);

    expect(payload.pivot_rows).toEqual([]);
    expect(payload.pivot_values).toEqual([]);
    expect(payload.pivot_aggfunc).toBeNull();
  });

  it('blanks the group-by fields in pivot mode', () => {
    /** The two modes are exclusive, so leftovers from the other one must not
     * reach the backend and change what it does. */
    const payload = buildAggregationFormData(stateWith({
      aggregationMode: 'pivot',
      pivotRows: ['region'],
      pivotValues: ['revenue'],
      groupBy: ['stale'],
      aggregationRules: [{ column: 'stale', operation: 'sum' }],
    }), 1);

    expect(payload.pivot_mode).toBe(true);
    expect(payload.group_by).toEqual([]);
    expect(payload.aggregation_rules).toEqual([]);
  });

  it('keeps only complete calculated columns', () => {
    const payload = buildAggregationFormData(stateWith({
      groupBy: ['region'],
      customExpressions: [
        { output_column: ' unit_price ', expression: ' revenue / units ' },
        { output_column: '', expression: 'a + b' },
        { output_column: 'x', expression: '  ' },
      ],
    }), 1);

    expect(payload.custom_expressions).toEqual([
      { output_column: 'unit_price', expression: 'revenue / units' },
    ]);
  });

  it('floors a fractional row limit and drops a useless one', () => {
    expect(buildAggregationFormData(stateWith({ limitRows: 10.7 }), 1).limit_rows).toBe(10);
    expect(buildAggregationFormData(stateWith({ limitRows: 0 }), 1).limit_rows).toBeNull();
    expect(buildAggregationFormData(stateWith({ limitRows: null }), 1).limit_rows).toBeNull();
  });

  it('trims the post-aggregation filter', () => {
    expect(buildAggregationFormData(stateWith({ postAggregationFilter: '  total > 5 ' }), 1)
      .post_aggregation_filter).toBe('total > 5');
  });

  it('detaches the posted lists from the panel state', () => {
    const state = stateWith({ groupBy: ['region'] });

    buildAggregationFormData(state, 1).group_by.push('mutated');

    expect(state.groupBy).toEqual(['region']);
  });
});

describe('canApplyAggregation', () => {
  it('needs a group and a usable rule in group-by mode', () => {
    expect(canApplyAggregation(stateWith({
      groupBy: ['region'],
      aggregationRules: [{ column: 'revenue', operation: 'sum' }],
    }))).toBe(true);
  });

  it('refuses group-by with no group', () => {
    expect(canApplyAggregation(stateWith({
      aggregationRules: [{ column: 'revenue', operation: 'sum' }],
    }))).toBe(false);
  });

  it('refuses group-by with no usable rule', () => {
    expect(canApplyAggregation(stateWith({
      groupBy: ['region'],
      aggregationRules: [defaultAggregationRule()],
    }))).toBe(false);
  });

  it('needs rows and values in pivot mode', () => {
    expect(canApplyAggregation(stateWith({
      aggregationMode: 'pivot', pivotRows: ['region'], pivotValues: ['revenue'],
    }))).toBe(true);
    expect(canApplyAggregation(stateWith({
      aggregationMode: 'pivot', pivotRows: ['region'], pivotValues: [],
    }))).toBe(false);
  });
});

describe('dtypeLooksTemporal', () => {
  it('recognises the pandas datetime dtypes', () => {
    expect(dtypeLooksTemporal('datetime64[ns]')).toBe(true);
    expect(dtypeLooksTemporal('datetime64[ns, UTC]')).toBe(true);
    expect(dtypeLooksTemporal('date')).toBe(true);
  });

  it('rejects a duration, which cannot be bucketed on', () => {
    expect(dtypeLooksTemporal('timedelta64[ns]')).toBe(false);
  });

  it('rejects the non-temporal dtypes', () => {
    expect(dtypeLooksTemporal('int64')).toBe(false);
    expect(dtypeLooksTemporal('object')).toBe(false);
    expect(dtypeLooksTemporal(null)).toBe(false);
  });
});

describe('getTimeBucketEligibleColumnNames', () => {
  it('offers only the temporal columns', () => {
    const stats = {
      column_names: ['day', 'region', 'revenue'],
      dtypes: { day: 'datetime64[ns]', region: 'object', revenue: 'float64' },
    };

    expect(getTimeBucketEligibleColumnNames(stats)).toEqual(['day']);
  });

  it('reports nothing knowable when there are no dtypes to go on', () => {
    expect(getTimeBucketEligibleColumnNames(null)).toBeNull();
    expect(getTimeBucketEligibleColumnNames({ column_names: ['day'] })).toBeNull();
  });
});

describe('inferAggregatedOutputColumns', () => {
  it('predicts the group-by output header', () => {
    const columns = inferAggregatedOutputColumns(stateWith({
      groupBy: ['region'],
      aggregationRules: [
        { column: 'revenue', operation: 'sum', output_column: '' },
        { column: 'units', operation: 'max', output_column: 'peak' },
      ],
    }));

    expect(columns).toEqual(['region', 'revenue_sum', 'peak']);
  });

  it('predicts the pivot output header', () => {
    const columns = inferAggregatedOutputColumns(stateWith({
      aggregationMode: 'pivot',
      pivotRows: ['region'],
      pivotValues: ['revenue'],
      pivotAggfunc: 'mean',
    }));

    expect(columns).toEqual(['region', 'revenue_mean']);
  });

  it('does not repeat a name', () => {
    const columns = inferAggregatedOutputColumns(stateWith({
      groupBy: ['region'],
      aggregationRules: [
        { column: 'revenue', operation: 'sum', output_column: 'region' },
      ],
    }));

    expect(columns).toEqual(['region']);
  });
});

describe('columns referenced but not available', () => {
  const upstream = ['region', 'revenue'];

  it('reports nothing when everything resolves', () => {
    expect(getReferencedOffUpstreamColumns(stateWith({
      groupBy: ['region'],
      aggregationRules: [{ column: 'revenue', operation: 'sum' }],
    }), upstream)).toEqual([]);
  });

  it('names a column that upstream does not provide', () => {
    /** This is how the panel warns before the backend refuses the rule. */
    expect(getReferencedOffUpstreamColumns(stateWith({
      aggregationRules: [{ column: 'profit', operation: 'sum' }],
    }), upstream)).toEqual(['profit']);
  });

  it('accepts a column the node calculates itself', () => {
    expect(getReferencedOffUpstreamColumns(stateWith({
      aggregationRules: [{ column: 'profit', operation: 'sum' }],
      customExpressions: [{ output_column: 'profit', expression: 'revenue - cost' }],
    }), upstream)).toEqual([]);
  });

  it('checks the pivot fields and the bucket column too', () => {
    const missing = getReferencedOffUpstreamColumns(stateWith({
      pivotRows: ['nope1'],
      pivotValues: ['nope2'],
      timeBucketColumn: 'nope3',
    }), upstream);

    expect(missing.sort()).toEqual(['nope1', 'nope2', 'nope3']);
  });

  it('lists the calculated column names', () => {
    expect(getCalculatedColumnNames(stateWith({
      customExpressions: [
        { output_column: ' profit ', expression: 'a-b' },
        { output_column: '', expression: 'a+b' },
      ],
    }))).toEqual(['profit']);
  });
});

describe('round trip', () => {
  it('survives being posted and read back in group-by mode', () => {
    const state = stateWith({
      groupBy: ['region'],
      aggregationRules: [{ column: 'revenue', operation: 'sum', output_column: 'total' }],
      sortColumn: 'total',
      sortOrder: 'desc',
      limitRows: 5,
    });

    const reloaded = parseAggregationFormData(buildAggregationFormData(state, 1));

    expect(reloaded.groupBy).toEqual(['region']);
    expect(reloaded.aggregationRules).toEqual(state.aggregationRules);
    expect(reloaded.sortOrder).toBe('desc');
    expect(reloaded.limitRows).toBe(5);
  });

  it('survives being posted and read back in pivot mode', () => {
    const state = stateWith({
      aggregationMode: 'pivot',
      pivotRows: ['region'],
      pivotColumns: ['channel'],
      pivotValues: ['revenue'],
      pivotAggfunc: 'mean',
    });

    const reloaded = parseAggregationFormData(buildAggregationFormData(state, 1));

    expect(reloaded.aggregationMode).toBe('pivot');
    expect(reloaded.pivotColumns).toEqual(['channel']);
    expect(reloaded.pivotAggfunc).toBe('mean');
  });
});
