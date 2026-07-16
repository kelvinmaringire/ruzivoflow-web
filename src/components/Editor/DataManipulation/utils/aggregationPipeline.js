/** Aggregation node — group-by / pivot config ↔ backend formData contract. */

import { buildDtypeColumnMap } from './schemaEditorPipeline';

export const AGGREGATION_OPERATIONS = [
  { label: 'Sum', value: 'sum' },
  { label: 'Mean', value: 'mean' },
  { label: 'Median', value: 'median' },
  { label: 'Min', value: 'min' },
  { label: 'Max', value: 'max' },
  { label: 'Count', value: 'count' },
  { label: 'N unique', value: 'nunique' },
  { label: 'Std dev', value: 'std' },
  { label: 'Variance', value: 'var' },
  { label: 'First', value: 'first' },
  { label: 'Last', value: 'last' },
];

const ALLOWED_OPS = new Set(AGGREGATION_OPERATIONS.map((o) => o.value));

const TIME_BUCKET_PERIODS = new Set(['day', 'week', 'month']);

/**
 * @returns {{ column: string|null, operation: string, output_column: string }}
 */
export function defaultAggregationRule() {
  return { column: null, operation: 'sum', output_column: '' };
}

/**
 * @returns {object}
 */
export function defaultAggregationState() {
  return {
    aggregationMode: 'groupby',
    groupBy: [],
    aggregationRules: [defaultAggregationRule()],
    postAggregationFilter: '',
    sortColumn: null,
    sortOrder: 'asc',
    limitRows: null,
    pivotRows: [],
    pivotColumns: [],
    pivotValues: [],
    pivotAggfunc: 'sum',
    customExpressions: [],
    timeBucketColumn: null,
    timeBucket: 'day',
    advancedOpen: false,
  };
}

export function normalizeAggregationOperation(op) {
  if (!op || typeof op !== 'string') return 'sum';
  return ALLOWED_OPS.has(op) ? op : 'sum';
}

/**
 * @param {object[]|null|undefined} rules
 * @returns {object[]}
 */
export function cloneAggregationRules(rules) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return [defaultAggregationRule()];
  }
  return rules.map((r) => ({
    column: typeof r.column === 'string' && r.column ? r.column : null,
    operation: normalizeAggregationOperation(r.operation),
    output_column: r.output_column != null && r.output_column !== '' ? String(r.output_column) : '',
  }));
}

/** Backend reads `pivot_mode` / `pivotMode` only; not `aggregation_mode`. */
export function pivotModeFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return false;
  const raw = fd.pivot_mode ?? fd.pivotMode;
  if (raw === true || raw === 1 || raw === '1' || raw === 'true') return true;
  if (raw === false || raw === 0 || raw === '0' || raw === 'false') return false;
  return fd.aggregation_mode === 'pivot';
}

function filterStringColumns(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim());
}

/**
 * Parse saved formData into panel state.
 * @param {unknown} fd
 * @returns {ReturnType<typeof defaultAggregationState>}
 */
export function parseAggregationFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    return defaultAggregationState();
  }

  const state = defaultAggregationState();
  state.aggregationMode = pivotModeFromFormData(fd) ? 'pivot' : 'groupby';
  state.groupBy = filterStringColumns(fd.group_by);
  state.aggregationRules = Array.isArray(fd.aggregation_rules)
    ? cloneAggregationRules(fd.aggregation_rules)
    : [defaultAggregationRule()];
  state.postAggregationFilter = fd.post_aggregation_filter != null
    ? String(fd.post_aggregation_filter)
    : '';
  state.sortColumn = fd.sort_column && typeof fd.sort_column === 'string' ? fd.sort_column : null;
  state.sortOrder = fd.sort_descending ? 'desc' : 'asc';

  if (fd.limit_rows != null && fd.limit_rows !== '') {
    const n = Number(fd.limit_rows);
    state.limitRows = Number.isFinite(n) && n > 0 ? n : null;
  }

  state.pivotRows = filterStringColumns(fd.pivot_rows);
  state.pivotColumns = filterStringColumns(fd.pivot_columns);
  state.pivotValues = filterStringColumns(fd.pivot_values);
  state.pivotAggfunc = fd.pivot_aggfunc
    ? normalizeAggregationOperation(fd.pivot_aggfunc)
    : 'sum';

  if (Array.isArray(fd.custom_expressions)) {
    state.customExpressions = fd.custom_expressions
      .filter((e) => e && typeof e === 'object')
      .map((e) => ({
        output_column: e.output_column != null ? String(e.output_column) : '',
        expression: e.expression != null ? String(e.expression) : '',
      }));
  }

  const rawCol = fd.time_bucket_column && typeof fd.time_bucket_column === 'string'
    ? fd.time_bucket_column.trim()
    : '';
  const tb = fd.time_bucket;
  const periodOk = TIME_BUCKET_PERIODS.has(tb);
  if (rawCol) {
    state.timeBucketColumn = rawCol;
    state.timeBucket = periodOk ? tb : 'day';
    state.advancedOpen = true;
  }

  return state;
}

/**
 * Never send time_bucket without a non-empty column (matches backend guard).
 * @param {{ timeBucketColumn?: string|null, timeBucket?: string }} state
 */
export function resolveTimeBucketPayload({ timeBucketColumn, timeBucket }) {
  const col = typeof timeBucketColumn === 'string' && timeBucketColumn.trim()
    ? timeBucketColumn.trim()
    : null;
  if (!col) return { time_bucket_column: null, time_bucket: null };
  const period = TIME_BUCKET_PERIODS.has(timeBucket) ? timeBucket : 'day';
  return { time_bucket_column: col, time_bucket: period };
}

/**
 * @param {object} state — panel state snapshot
 * @param {number} nodeItemId
 */
export function buildAggregationFormData(state, nodeItemId) {
  const rules = (state.aggregationRules || [])
    .filter((r) => r.column && ALLOWED_OPS.has(r.operation))
    .map((r) => ({
      column: r.column,
      operation: r.operation,
      ...(r.output_column && String(r.output_column).trim()
        ? { output_column: String(r.output_column).trim() }
        : {}),
    }));

  const expressions = (state.customExpressions || [])
    .filter((e) => e.output_column?.trim() && e.expression?.trim())
    .map((e) => ({
      output_column: e.output_column.trim(),
      expression: e.expression.trim(),
    }));

  const payload = {
    node_item_id: nodeItemId,
    pivot_mode: state.aggregationMode === 'pivot',
    post_aggregation_filter: state.postAggregationFilter?.trim() || '',
    sort_column: state.sortColumn || null,
    sort_descending: state.sortOrder === 'desc',
    limit_rows: state.limitRows != null && state.limitRows !== '' && Number(state.limitRows) > 0
      ? Math.floor(Number(state.limitRows))
      : null,
    custom_expressions: expressions,
    ...resolveTimeBucketPayload(state),
  };

  if (state.aggregationMode === 'pivot') {
    payload.pivot_rows = [...(state.pivotRows || [])];
    payload.pivot_columns = [...(state.pivotColumns || [])];
    payload.pivot_values = [...(state.pivotValues || [])];
    payload.pivot_aggfunc = state.pivotAggfunc;
    payload.group_by = [];
    payload.aggregation_rules = [];
  } else {
    payload.group_by = [...(state.groupBy || [])];
    payload.aggregation_rules = rules;
    payload.pivot_rows = [];
    payload.pivot_columns = [];
    payload.pivot_values = [];
    payload.pivot_aggfunc = null;
  }

  return payload;
}

/**
 * @param {object} state
 * @returns {boolean}
 */
export function canApplyAggregation(state) {
  if (state.aggregationMode === 'pivot') {
    return (state.pivotRows || []).length > 0
      && (state.pivotValues || []).length > 0
      && Boolean(state.pivotAggfunc);
  }
  if ((state.groupBy || []).length === 0) return false;
  return (state.aggregationRules || []).some(
    (r) => r.column && ALLOWED_OPS.has(r.operation),
  );
}

export function dtypeLooksTemporal(dtypeStr) {
  if (dtypeStr == null || typeof dtypeStr !== 'string') return false;
  const s = dtypeStr.toLowerCase();
  if (s.includes('timedelta')) return false;
  return s.includes('datetime') || s.includes('datetimetz') || s.includes('timestamp')
    || /\bdate\b/.test(s);
}

/**
 * @param {unknown} stats
 * @returns {string[]|null}
 */
export function getTimeBucketEligibleColumnNames(stats) {
  const map = buildDtypeColumnMap(stats);
  if (!map) return null;
  const names = stats?.column_names;
  if (!Array.isArray(names)) return null;
  return names.filter((n) => dtypeLooksTemporal(map[n]));
}

/**
 * @param {object} state
 * @returns {string[]}
 */
export function inferAggregatedOutputColumns(state) {
  if (state.aggregationMode === 'pivot') {
    const rows = filterStringColumns(state.pivotRows);
    const aggf = state.pivotAggfunc || 'sum';
    const fromValues = filterStringColumns(state.pivotValues)
      .map((v) => `${v}_${aggf}`);
    return [...new Set([...rows, ...fromValues])];
  }

  const out = [];
  filterStringColumns(state.groupBy).forEach((c) => out.push(c));
  (state.aggregationRules || []).forEach((r) => {
    if (!r.column || !ALLOWED_OPS.has(r.operation)) return;
    const custom = r.output_column != null && String(r.output_column).trim();
    out.push(custom || `${r.column}_${r.operation}`);
  });
  return [...new Set(out)];
}

/**
 * @param {object} state
 * @returns {string[]}
 */
export function getCalculatedColumnNames(state) {
  return (state.customExpressions || [])
    .map((e) => (e.output_column != null ? String(e.output_column).trim() : ''))
    .filter(Boolean);
}

/**
 * @param {object} state
 * @param {string[]} availableColumns
 * @returns {string[]}
 */
export function getReferencedOffUpstreamColumns(state, availableColumns) {
  const upstream = new Set(availableColumns);
  const calculated = new Set(getCalculatedColumnNames(state));
  const refs = new Set();

  function add(c) {
    if (typeof c !== 'string' || !c.trim() || upstream.has(c) || calculated.has(c)) return;
    refs.add(c.trim());
  }

  (state.groupBy || []).forEach(add);
  (state.pivotRows || []).forEach(add);
  (state.pivotColumns || []).forEach(add);
  (state.pivotValues || []).forEach(add);
  (state.aggregationRules || []).forEach((r) => add(r.column));
  add(state.timeBucketColumn);

  return [...refs];
}
