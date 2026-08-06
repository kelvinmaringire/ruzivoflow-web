import { describe, it, expect } from 'vitest';

import {
  COMPARISON_OPERATORS,
  FILTER_OPERATORS,
  buildFilterFormData,
  buildFilterPipelinePayload,
  defaultFilterCondition,
  normalizeFilterCondition,
  normalizeFilterOperator,
  parseFilterPipelineFromFormData,
  validateFilterPipeline,
} from 'src/components/Editor/DataManipulation/utils/filterPipeline';

/**
 * The Filter node's client-side pipeline. It has to read back node formData
 * saved by any older version of the editor — a single filter_column/operator/
 * value triple, or operator spellings the UI no longer offers — and normalise
 * all of it into the one shape the backend contract accepts.
 */

describe('normalizeFilterOperator', () => {
  it('keeps the operators the UI offers', () => {
    FILTER_OPERATORS.forEach(({ value }) => {
      expect(normalizeFilterOperator(value)).toBe(value);
    });
  });

  it('maps the strict comparisons onto their inclusive equivalents', () => {
    // The node only implements >= and <=, so a saved > or < has to land somewhere.
    expect(normalizeFilterOperator('gt')).toBe('gte');
    expect(normalizeFilterOperator('greater_than')).toBe('gte');
    expect(normalizeFilterOperator('ge')).toBe('gte');
    expect(normalizeFilterOperator('lt')).toBe('lte');
    expect(normalizeFilterOperator('less_than')).toBe('lte');
    expect(normalizeFilterOperator('le')).toBe('lte');
  });

  it('tolerates spacing, casing and dashes', () => {
    expect(normalizeFilterOperator('  Greater Than  ')).toBe('gte');
    expect(normalizeFilterOperator('STARTS-WITH')).toBe('starts_with');
  });

  it('falls back to equals for anything unrecognised', () => {
    expect(normalizeFilterOperator('regex')).toBe('eq');
    expect(normalizeFilterOperator(null)).toBe('eq');
    expect(normalizeFilterOperator('')).toBe('eq');
  });
});

describe('normalizeFilterCondition', () => {
  it('reads the modern shape', () => {
    expect(normalizeFilterCondition({ column: 'region', operator: 'contains', value: 'EU' }))
      .toEqual({ column: 'region', operator: 'contains', value: 'EU' });
  });

  it('reads the legacy field names', () => {
    expect(normalizeFilterCondition({
      filter_column: 'region', filter_operator: 'gt', filter_value: 10,
    })).toEqual({ column: 'region', operator: 'gte', value: '10' });
  });

  it('stringifies the value, since the input is text', () => {
    expect(normalizeFilterCondition({ column: 'n', value: 0 }).value).toBe('0');
    expect(normalizeFilterCondition({ column: 'n', value: false }).value).toBe('false');
  });

  it('treats a blank column as no column chosen', () => {
    expect(normalizeFilterCondition({ column: '   ' }).column).toBeNull();
  });

  it('falls back to a blank condition for junk', () => {
    expect(normalizeFilterCondition(null)).toEqual(defaultFilterCondition());
    expect(normalizeFilterCondition('region')).toEqual(defaultFilterCondition());
  });
});

describe('parseFilterPipelineFromFormData', () => {
  it('reads a saved pipeline', () => {
    const conditions = parseFilterPipelineFromFormData({
      filter_pipeline: [
        { column: 'region', operator: 'eq', value: 'EU' },
        { column: 'revenue', operator: 'gte', value: '10' },
      ],
    });

    expect(conditions).toHaveLength(2);
    expect(conditions[1].column).toBe('revenue');
  });

  it('accepts the camelCase key', () => {
    const conditions = parseFilterPipelineFromFormData({
      filterPipeline: [{ column: 'region', operator: 'eq', value: 'EU' }],
    });

    expect(conditions[0].column).toBe('region');
  });

  it('upgrades a single legacy condition into a one-item pipeline', () => {
    const conditions = parseFilterPipelineFromFormData({
      filter_column: 'region', filter_operator: 'lt', filter_value: '5',
    });

    expect(conditions).toEqual([{ column: 'region', operator: 'lte', value: '5' }]);
  });

  it('prefers the pipeline over the legacy triple when both were saved', () => {
    const conditions = parseFilterPipelineFromFormData({
      filter_pipeline: [{ column: 'new', operator: 'eq', value: '' }],
      filter_column: 'old',
    });

    expect(conditions).toEqual([{ column: 'new', operator: 'eq', value: '' }]);
  });

  it('starts a fresh node with one blank condition', () => {
    expect(parseFilterPipelineFromFormData(null)).toEqual([defaultFilterCondition()]);
    expect(parseFilterPipelineFromFormData({})).toEqual([defaultFilterCondition()]);
    expect(parseFilterPipelineFromFormData({ filter_pipeline: [] }))
      .toEqual([defaultFilterCondition()]);
  });
});

describe('validateFilterPipeline', () => {
  const columns = ['region', 'revenue'];

  it('accepts a usable condition', () => {
    expect(validateFilterPipeline([{ column: 'region', operator: 'eq', value: '' }], columns))
      .toBeNull();
  });

  it('asks for a column when none is chosen', () => {
    expect(validateFilterPipeline([defaultFilterCondition()], columns))
      .toMatch(/at least one column/);
    expect(validateFilterPipeline([], columns)).toMatch(/at least one column/);
  });

  it('names a column that is not in the upstream data', () => {
    /** Upstream can change shape after the filter was configured. */
    const error = validateFilterPipeline([{ column: 'profit', operator: 'eq', value: '' }], columns);

    expect(error).toContain('profit');
  });

  it('requires a value for the comparison operators', () => {
    COMPARISON_OPERATORS.forEach((operator) => {
      expect(validateFilterPipeline([{ column: 'revenue', operator, value: '  ' }], columns))
        .toMatch(/Enter a value/);
    });
  });

  it('allows an empty value for the text operators', () => {
    expect(validateFilterPipeline([{ column: 'region', operator: 'contains', value: '' }], columns)).toBeNull();
  });

  it('ignores rows the user left blank alongside a valid one', () => {
    expect(validateFilterPipeline(
      [{ column: 'region', operator: 'eq', value: 'EU' }, defaultFilterCondition()],
      columns,
    )).toBeNull();
  });
});

describe('buildFilterPipelinePayload', () => {
  it('drops the rows with no column chosen', () => {
    const payload = buildFilterPipelinePayload([
      { column: 'region', operator: 'eq', value: 'EU' },
      defaultFilterCondition(),
    ]);

    expect(payload).toEqual([{ column: 'region', operator: 'eq', value: 'EU' }]);
  });

  it('normalises the operator on the way out', () => {
    const payload = buildFilterPipelinePayload([{ column: 'revenue', operator: 'gt', value: '1' }]);

    expect(payload[0].operator).toBe('gte');
  });

  it('defaults a missing value to an empty string', () => {
    const payload = buildFilterPipelinePayload([{ column: 'region', operator: 'eq' }]);

    expect(payload[0].value).toBe('');
  });

  it('copes with nothing to send', () => {
    expect(buildFilterPipelinePayload(null)).toEqual([]);
  });
});

describe('buildFilterFormData', () => {
  const conditions = [
    { column: 'region', operator: 'eq', value: 'EU' },
    { column: 'revenue', operator: 'gt', value: '10' },
  ];

  it('sends the whole pipeline with the node id', () => {
    const formData = buildFilterFormData(conditions, 42);

    expect(formData.node_item_id).toBe(42);
    expect(formData.filter_pipeline).toHaveLength(2);
  });

  it('mirrors the first condition into the legacy fields', () => {
    /** Kept so an older backend, or a saved payload read by older UI code,
     * still sees a filter rather than nothing. */
    const formData = buildFilterFormData(conditions, 42);

    expect(formData.filter_column).toBe('region');
    expect(formData.filter_operator).toBe('eq');
    expect(formData.filter_value).toBe('EU');
  });

  it('leaves the legacy fields blank when nothing is configured', () => {
    const formData = buildFilterFormData([defaultFilterCondition()], 42);

    expect(formData.filter_pipeline).toEqual([]);
    expect(formData.filter_column).toBe('');
    expect(formData.filter_operator).toBe('eq');
    expect(formData.filter_value).toBe('');
  });
});

describe('round trip', () => {
  it('survives being saved and read back', () => {
    const original = [
      { column: 'region', operator: 'contains', value: 'EU' },
      { column: 'revenue', operator: 'gte', value: '10' },
    ];

    const reloaded = parseFilterPipelineFromFormData(buildFilterFormData(original, 1));

    expect(reloaded).toEqual(original);
  });

  it('settles after one pass for a legacy payload', () => {
    const first = parseFilterPipelineFromFormData({
      filter_column: 'revenue', filter_operator: 'gt', filter_value: 10,
    });

    const second = parseFilterPipelineFromFormData(buildFilterFormData(first, 1));

    expect(second).toEqual(first);
  });
});
