import { describe, it, expect } from 'vitest';
import {
  ROUTER_AGGREGATES,
  ROUTER_OPERATORS,
  asHtmlIdList,
  buildConditionPlainSummary,
  buildConditionRouterFormData,
  buildRouteResultDisplay,
  defaultConditionRouterState,
  normalizeRouterAggregate,
  normalizeRouterOperator,
  operatorPhrase,
  parseConditionRouterFormData,
  validateConditionRouterState,
} from 'src/components/Editor/MiscellaneousData/utils/conditionRouterPipeline';

/**
 * The router decides which half of the canvas runs, so the panel's job is to
 * hand the backend a branch configuration that matches what the user drew.
 * These tests pin the two ends of that: what a saved formData is read back as
 * (round-tripping through the operator/branch aliases the backend also
 * accepts), and what the panel refuses to send — an unreachable branch or a
 * node listed under both Yes and No would route work nowhere.
 */

const NODE_ITEM_ID = 42;

describe('normalizeRouterOperator', () => {
  it('passes canonical operators through', () => {
    ROUTER_OPERATORS.forEach(({ value }) => {
      expect(normalizeRouterOperator(value)).toBe(value);
    });
  });

  it('maps the symbols users recognise', () => {
    expect(normalizeRouterOperator('>')).toBe('gt');
    expect(normalizeRouterOperator('>=')).toBe('gte');
    expect(normalizeRouterOperator('<')).toBe('lt');
    expect(normalizeRouterOperator('<=')).toBe('lte');
    expect(normalizeRouterOperator('==')).toBe('eq');
    expect(normalizeRouterOperator('!=')).toBe('ne');
    expect(normalizeRouterOperator('<>')).toBe('ne');
  });

  it('maps spelled-out aliases regardless of case, spacing or dashes', () => {
    expect(normalizeRouterOperator('greater_than')).toBe('gt');
    expect(normalizeRouterOperator('Greater Than')).toBe('gt');
    expect(normalizeRouterOperator('less-than-or-equal')).toBe('lte');
    expect(normalizeRouterOperator('  EQUALS  ')).toBe('eq');
  });

  it('falls back to gte for anything unrecognised', () => {
    expect(normalizeRouterOperator('approximately')).toBe('gte');
    expect(normalizeRouterOperator('')).toBe('gte');
    expect(normalizeRouterOperator(null)).toBe('gte');
    expect(normalizeRouterOperator(undefined)).toBe('gte');
  });
});

describe('normalizeRouterAggregate', () => {
  it('passes canonical aggregates through', () => {
    ROUTER_AGGREGATES.forEach(({ value }) => {
      expect(normalizeRouterAggregate(value)).toBe(value);
    });
  });

  it('is case insensitive', () => {
    expect(normalizeRouterAggregate('MEAN')).toBe('mean');
  });

  it('falls back to first for anything unrecognised', () => {
    expect(normalizeRouterAggregate('median')).toBe('first');
    expect(normalizeRouterAggregate(null)).toBe('first');
    expect(normalizeRouterAggregate('')).toBe('first');
  });
});

describe('asHtmlIdList', () => {
  it('wraps a single id', () => {
    expect(asHtmlIdList('save1')).toEqual(['save1']);
  });

  it('trims and drops blanks and nulls', () => {
    expect(asHtmlIdList(['  save1  ', '', null, '   ', 'tune1'])).toEqual(['save1', 'tune1']);
  });

  it('de-duplicates so a branch cannot run a node twice', () => {
    expect(asHtmlIdList(['save1', 'save1', 'tune1'])).toEqual(['save1', 'tune1']);
  });

  it('treats empty-ish input as no branch', () => {
    expect(asHtmlIdList(null)).toEqual([]);
    expect(asHtmlIdList(undefined)).toEqual([]);
    expect(asHtmlIdList(false)).toEqual([]);
    expect(asHtmlIdList('   ')).toEqual([]);
    expect(asHtmlIdList([])).toEqual([]);
  });
});

describe('operatorPhrase', () => {
  it('returns the human label for a known operator', () => {
    expect(operatorPhrase('gte')).toBe('Greater than or equal (>=)');
  });

  it('echoes an unknown operator rather than blanking the summary', () => {
    expect(operatorPhrase('weird')).toBe('weird');
    expect(operatorPhrase(null)).toBe('?');
  });
});

describe('buildConditionPlainSummary', () => {
  it('reads back the condition in plain English', () => {
    const state = {
      ...defaultConditionRouterState(),
      column: 'accuracy',
      aggregate: 'mean',
      operator: 'gt',
      threshold: '0.8',
    };
    expect(buildConditionPlainSummary(state)).toBe('IF Average of accuracy Greater than (>) 0.8');
  });

  it('shows a placeholder while the column is unchosen', () => {
    const state = { ...defaultConditionRouterState(), threshold: '5' };
    expect(buildConditionPlainSummary(state)).toContain('…');
  });

  it('shows a placeholder while the value is empty', () => {
    const state = { ...defaultConditionRouterState(), column: 'accuracy' };
    expect(buildConditionPlainSummary(state)).toBe(
      'IF First row of accuracy Greater than or equal (>=) …',
    );
  });

  it('returns nothing without state', () => {
    expect(buildConditionPlainSummary(null)).toBe('');
  });
});

describe('parseConditionRouterFormData', () => {
  it('returns defaults for a node that has never been configured', () => {
    expect(parseConditionRouterFormData(null)).toEqual(defaultConditionRouterState());
    expect(parseConditionRouterFormData('nonsense')).toEqual(defaultConditionRouterState());
  });

  it('reads a saved snake_case configuration', () => {
    const state = parseConditionRouterFormData({
      column: 'accuracy',
      aggregate: 'mean',
      operator: 'gt',
      threshold: 0.8,
      true_branch: ['save1'],
      false_branch: ['tune1', 'notify1'],
    });
    expect(state).toEqual({
      column: 'accuracy',
      aggregate: 'mean',
      operator: 'gt',
      threshold: '0.8',
      trueBranch: ['save1'],
      falseBranch: ['tune1', 'notify1'],
    });
  });

  it('reads the camelCase branch aliases', () => {
    const state = parseConditionRouterFormData({
      column: 'accuracy',
      trueBranch: 'save1',
      falseBranch: 'tune1',
    });
    expect(state.trueBranch).toEqual(['save1']);
    expect(state.falseBranch).toEqual(['tune1']);
  });

  it('reads the legacy filter_* field names', () => {
    const state = parseConditionRouterFormData({
      filter_column: 'score',
      filter_operator: '>',
      filter_value: 10,
    });
    expect(state.column).toBe('score');
    expect(state.operator).toBe('gt');
    expect(state.threshold).toBe('10');
  });

  it('keeps a zero threshold instead of treating it as unset', () => {
    expect(parseConditionRouterFormData({ threshold: 0 }).threshold).toBe('0');
  });

  it('keeps a false threshold as text so the comparison survives the round trip', () => {
    expect(parseConditionRouterFormData({ threshold: false }).threshold).toBe('false');
  });

  it('treats a blank column as unchosen', () => {
    expect(parseConditionRouterFormData({ column: '   ' }).column).toBeNull();
  });

  it('trims the column name', () => {
    expect(parseConditionRouterFormData({ column: '  accuracy  ' }).column).toBe('accuracy');
  });

  it('normalizes an unrecognised saved aggregate rather than sending it on', () => {
    expect(parseConditionRouterFormData({ aggregate: 'median' }).aggregate).toBe('first');
  });
});

describe('validateConditionRouterState', () => {
  const validState = () => ({
    column: 'accuracy',
    aggregate: 'mean',
    operator: 'gt',
    threshold: '0.8',
    trueBranch: ['save1'],
    falseBranch: ['tune1'],
  });

  it('accepts a complete configuration', () => {
    expect(validateConditionRouterState(validState())).toBeNull();
  });

  it('accepts a branch on only one side', () => {
    expect(validateConditionRouterState({ ...validState(), falseBranch: [] })).toBeNull();
  });

  it('rejects a missing comparison value', () => {
    expect(validateConditionRouterState({ ...validState(), threshold: '  ' }))
      .toMatch(/value to compare/i);
  });

  it('accepts "0" as a comparison value', () => {
    expect(validateConditionRouterState({ ...validState(), threshold: '0' })).toBeNull();
  });

  it('rejects a missing column', () => {
    expect(validateConditionRouterState({ ...validState(), column: null }))
      .toMatch(/table column/i);
  });

  it('rejects a column the upstream data does not have', () => {
    const error = validateConditionRouterState(validState(), {
      availableColumns: ['precision', 'recall'],
    });
    expect(error).toContain('accuracy');
  });

  it('skips the column check when the upstream columns are unknown', () => {
    expect(validateConditionRouterState(validState(), { availableColumns: [] })).toBeNull();
  });

  it('rejects a router that routes nowhere', () => {
    const error = validateConditionRouterState({
      ...validState(), trueBranch: [], falseBranch: [],
    });
    expect(error).toMatch(/at least one next step/i);
  });

  it('rejects a node placed on both branches', () => {
    /** The backend refuses this too; catching it here keeps the run from failing. */
    const error = validateConditionRouterState({
      ...validState(), trueBranch: ['save1'], falseBranch: ['save1', 'tune1'],
    });
    expect(error).toContain('save1');
    expect(error).toMatch(/both branches/i);
  });

  it('rejects branch nodes that are not wired to this router', () => {
    const error = validateConditionRouterState(validState(), {
      allowedBranchIds: ['save1'],
    });
    expect(error).toContain('tune1');
  });

  it('skips the connection check when the allowed set is unknown', () => {
    expect(validateConditionRouterState(validState(), { allowedBranchIds: [] })).toBeNull();
  });

  it('rejects missing state', () => {
    expect(validateConditionRouterState(null)).toMatch(/invalid/i);
  });
});

describe('buildConditionRouterFormData', () => {
  it('sends the backend contract field names', () => {
    const payload = buildConditionRouterFormData({
      column: 'accuracy',
      aggregate: 'mean',
      operator: 'gt',
      threshold: '0.8',
      trueBranch: ['save1'],
      falseBranch: ['tune1'],
    }, NODE_ITEM_ID);

    expect(payload).toEqual({
      node_item_id: NODE_ITEM_ID,
      column: 'accuracy',
      aggregate: 'mean',
      operator: 'gt',
      threshold: '0.8',
      true_branch: ['save1'],
      false_branch: ['tune1'],
    });
  });

  it('normalizes the operator and aggregate on the way out', () => {
    const payload = buildConditionRouterFormData({
      column: 'accuracy', aggregate: 'median', operator: '>', threshold: '1',
    }, NODE_ITEM_ID);
    expect(payload.operator).toBe('gt');
    expect(payload.aggregate).toBe('first');
  });

  it('normalizes branches to de-duplicated lists', () => {
    const payload = buildConditionRouterFormData({
      column: 'a', threshold: '1', trueBranch: 'save1', falseBranch: ['tune1', 'tune1'],
    }, NODE_ITEM_ID);
    expect(payload.true_branch).toEqual(['save1']);
    expect(payload.false_branch).toEqual(['tune1']);
  });

  it('omits input_data when there is no parent snapshot', () => {
    const payload = buildConditionRouterFormData({ column: 'a', threshold: '1' }, NODE_ITEM_ID);
    expect(payload).not.toHaveProperty('input_data');
  });

  it('attaches the parent snapshot when there is one', () => {
    const inputData = { parquet_file_id: 7 };
    const state = { column: 'a', threshold: '1' };
    const payload = buildConditionRouterFormData(state, NODE_ITEM_ID, inputData);
    expect(payload.input_data).toEqual(inputData);
  });

  it('sends an empty threshold rather than undefined', () => {
    const payload = buildConditionRouterFormData({ column: 'a' }, NODE_ITEM_ID);
    expect(payload.threshold).toBe('');
  });
});

describe('buildRouteResultDisplay', () => {
  it('returns nothing before the node has run', () => {
    expect(buildRouteResultDisplay(null)).toBeNull();
    expect(buildRouteResultDisplay({})).toBeNull();
    expect(buildRouteResultDisplay('nonsense')).toBeNull();
  });

  it('summarizes a completed route', () => {
    const display = buildRouteResultDisplay({
      status: 'success',
      route: 'true',
      condition_met: true,
      metric_value: 0.91,
      operator: 'gt',
      threshold: 0.8,
      column: 'accuracy',
      aggregate: 'mean',
      true_branch: ['save1'],
      false_branch: ['tune1'],
      active_branch_html_ids: ['save1'],
      inactive_branch_html_ids: ['tune1'],
      message: 'Routed to Yes',
    });

    expect(display.route).toBe('true');
    expect(display.condition_met).toBe(true);
    expect(display.metric_value).toBe(0.91);
    expect(display.active_branch_html_ids).toEqual(['save1']);
    expect(display.inactive_branch_html_ids).toEqual(['tune1']);
    expect(display.value_source).toBe('column');
  });

  it('renders a false route rather than hiding it as empty', () => {
    const display = buildRouteResultDisplay({ route: 'false', condition_met: false });
    expect(display).not.toBeNull();
    expect(display.condition_met).toBe(false);
  });

  it('reads the camelCase response aliases', () => {
    const display = buildRouteResultDisplay({
      route: 'true',
      metricValue: 12,
      valueSource: 'column',
      activeBranchHtmlIds: ['save1'],
      inactiveBranchHtmlIds: ['tune1'],
    });
    expect(display.metric_value).toBe(12);
    expect(display.active_branch_html_ids).toEqual(['save1']);
    expect(display.inactive_branch_html_ids).toEqual(['tune1']);
  });

  it('defaults branch lists to empty rather than undefined', () => {
    const display = buildRouteResultDisplay({ route: 'true' });
    expect(display.true_branch).toEqual([]);
    expect(display.false_branch).toEqual([]);
    expect(display.active_branch_html_ids).toEqual([]);
  });
});
