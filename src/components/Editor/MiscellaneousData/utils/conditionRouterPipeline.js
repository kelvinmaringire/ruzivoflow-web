/**
 * Condition Router — IF/ELSE formData ↔ backend `condition_router` contract.
 *
 * Column-only mode: pick a table column, summarize rows, compare to a threshold.
 *
 * formData (snake_case; camelCase aliases accepted by backend):
 *   column + aggregate, operator, threshold / value,
 *   true_branch / false_branch (html_id lists),
 *   node_item_id, input_data
 */

export const ROUTER_OPERATORS = [
  { label: 'Equals (==)', value: 'eq' },
  { label: 'Not equals (!=)', value: 'ne' },
  { label: 'Greater than (>)', value: 'gt' },
  { label: 'Greater than or equal (>=)', value: 'gte' },
  { label: 'Less than (<)', value: 'lt' },
  { label: 'Less than or equal (<=)', value: 'lte' },
  { label: 'Contains text', value: 'contains' },
];

export const ROUTER_AGGREGATES = [
  { label: 'First row', value: 'first' },
  { label: 'Any row is true', value: 'any' },
  { label: 'Every row is true', value: 'all' },
  { label: 'Average', value: 'mean' },
  { label: 'Lowest value', value: 'min' },
  { label: 'Highest value', value: 'max' },
  { label: 'Total (sum)', value: 'sum' },
];

/** Plain-English operator phrases for the live IF summary. */
export function operatorPhrase(operator) {
  const hit = ROUTER_OPERATORS.find((o) => o.value === operator);
  return hit?.label ?? String(operator || '?');
}

/**
 * One-line IF summary for everyday users.
 * @param {ReturnType<typeof defaultConditionRouterState>} state
 * @returns {string}
 */
export function buildConditionPlainSummary(state) {
  if (!state) return '';
  const right = String(state.threshold ?? '').trim();
  const op = operatorPhrase(state.operator);
  const col = state.column || '…';
  const agg = ROUTER_AGGREGATES.find((a) => a.value === state.aggregate);
  const left = `${agg?.label || 'First row'} of ${col}`;
  if (!right) return `IF ${left} ${op} …`;
  return `IF ${left} ${op} ${right}`;
}

const ALLOWED_OPS = new Set(ROUTER_OPERATORS.map((o) => o.value));
const ALLOWED_AGGS = new Set(ROUTER_AGGREGATES.map((o) => o.value));

const OPERATOR_ALIASES = {
  eq: 'eq',
  '==': 'eq',
  '=': 'eq',
  equal: 'eq',
  equals: 'eq',
  ne: 'ne',
  '!=': 'ne',
  '<>': 'ne',
  not_equal: 'ne',
  not_equals: 'ne',
  gt: 'gt',
  '>': 'gt',
  greater_than: 'gt',
  greaterthan: 'gt',
  gte: 'gte',
  '>=': 'gte',
  ge: 'gte',
  greater_than_or_equal: 'gte',
  greaterthanorequal: 'gte',
  lt: 'lt',
  '<': 'lt',
  less_than: 'lt',
  lessthan: 'lt',
  lte: 'lte',
  '<=': 'lte',
  le: 'lte',
  less_than_or_equal: 'lte',
  lessthanorequal: 'lte',
  contains: 'contains',
  contain: 'contains',
};

function pick(obj, ...keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  const hit = keys.find((k) => obj[k] !== undefined && obj[k] !== null);
  return hit !== undefined ? obj[hit] : undefined;
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeRouterOperator(raw) {
  if (raw == null || raw === '') return 'gte';
  const key = String(raw).trim().toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_');
  const mapped = OPERATOR_ALIASES[key] ?? key;
  return ALLOWED_OPS.has(mapped) ? mapped : 'gte';
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeRouterAggregate(raw) {
  if (raw == null || raw === '') return 'first';
  const key = String(raw).trim().toLowerCase();
  return ALLOWED_AGGS.has(key) ? key : 'first';
}

/**
 * @param {unknown} raw
 * @returns {string[]}
 */
export function asHtmlIdList(raw) {
  if (raw == null || raw === false) return [];
  if (typeof raw === 'string') {
    const text = raw.trim();
    return text ? [text] : [];
  }
  if (Array.isArray(raw)) {
    const out = [];
    const seen = new Set();
    raw.forEach((item) => {
      if (item == null) return;
      const text = String(item).trim();
      if (!text || seen.has(text)) return;
      seen.add(text);
      out.push(text);
    });
    return out;
  }
  const text = String(raw).trim();
  return text ? [text] : [];
}

/**
 * @returns {{
 *   column: string|null,
 *   aggregate: string,
 *   operator: string,
 *   threshold: string,
 *   trueBranch: string[],
 *   falseBranch: string[],
 * }}
 */
export function defaultConditionRouterState() {
  return {
    column: null,
    aggregate: 'first',
    operator: 'gte',
    threshold: '',
    trueBranch: [],
    falseBranch: [],
  };
}

/**
 * @param {unknown} fd
 * @returns {ReturnType<typeof defaultConditionRouterState>}
 */
export function parseConditionRouterFormData(fd) {
  const state = defaultConditionRouterState();
  if (!fd || typeof fd !== 'object') return state;

  state.operator = normalizeRouterOperator(
    pick(fd, 'operator', 'filter_operator', 'filterOperator'),
  );
  const threshold = pick(
    fd,
    'threshold',
    'value',
    'filter_value',
    'filterValue',
    'right_value',
    'rightValue',
  );
  state.threshold = threshold != null ? String(threshold) : '';

  const column = pick(fd, 'column', 'filter_column', 'filterColumn');
  state.column = column != null && String(column).trim()
    ? String(column).trim()
    : null;
  state.aggregate = normalizeRouterAggregate(pick(fd, 'aggregate', 'agg'));

  state.trueBranch = asHtmlIdList(
    pick(fd, 'true_branch', 'trueBranch', 'true_branches', 'trueBranches'),
  );
  state.falseBranch = asHtmlIdList(
    pick(fd, 'false_branch', 'falseBranch', 'false_branches', 'falseBranches'),
  );

  return state;
}

/**
 * @param {ReturnType<typeof defaultConditionRouterState>} state
 * @param {{ availableColumns?: string[], allowedBranchIds?: string[] }} [ctx]
 * @returns {string|null}
 */
export function validateConditionRouterState(state, ctx = {}) {
  if (!state) return 'Invalid router configuration.';

  const threshold = String(state.threshold ?? '').trim();
  if (!threshold) {
    return 'Type the value to compare against (right side).';
  }

  if (!state.column) {
    return 'Pick a table column from the dropdown.';
  }
  const cols = ctx.availableColumns || [];
  if (cols.length && !cols.includes(state.column)) {
    return `Column not found in upstream data: "${state.column}".`;
  }

  const trueBranch = asHtmlIdList(state.trueBranch);
  const falseBranch = asHtmlIdList(state.falseBranch);
  if (!trueBranch.length && !falseBranch.length) {
    return 'Choose at least one next step for Yes or No.';
  }

  const overlap = trueBranch.filter((id) => falseBranch.includes(id));
  if (overlap.length) {
    return `Nodes cannot exist in both branches: ${overlap.join(', ')}`;
  }

  const allowed = new Set(ctx.allowedBranchIds || []);
  if (allowed.size) {
    const invalid = [...trueBranch, ...falseBranch].filter((id) => !allowed.has(id));
    if (invalid.length) {
      return `Only nodes connected from this router can be chosen: ${invalid.join(', ')}`;
    }
  }

  return null;
}

/**
 * @param {ReturnType<typeof defaultConditionRouterState>} state
 * @param {number} nodeItemId
 * @param {object} [inputData] parent response_data snapshot
 */
export function buildConditionRouterFormData(state, nodeItemId, inputData = null) {
  const payload = {
    node_item_id: nodeItemId,
    column: state.column,
    aggregate: normalizeRouterAggregate(state.aggregate),
    operator: normalizeRouterOperator(state.operator),
    threshold: state.threshold ?? '',
    true_branch: asHtmlIdList(state.trueBranch),
    false_branch: asHtmlIdList(state.falseBranch),
  };

  if (inputData && typeof inputData === 'object') {
    payload.input_data = inputData;
  }

  return payload;
}

/**
 * Snapshot of routing result from response_data for the result panel.
 * @param {object|null|undefined} responseData
 */
export function buildRouteResultDisplay(responseData) {
  if (!responseData || typeof responseData !== 'object') return null;
  if (responseData.route == null && responseData.condition_met == null) {
    return null;
  }

  return {
    status: responseData.status ?? null,
    route: responseData.route ?? null,
    condition_met: responseData.condition_met ?? null,
    metric_value: responseData.metric_value ?? responseData.metricValue ?? null,
    operator: responseData.operator ?? null,
    threshold: responseData.threshold ?? responseData.value ?? null,
    value_source: responseData.value_source ?? responseData.valueSource ?? 'column',
    column: responseData.column ?? null,
    aggregate: responseData.aggregate ?? null,
    true_branch: asHtmlIdList(
      responseData.true_branch ?? responseData.trueBranch,
    ),
    false_branch: asHtmlIdList(
      responseData.false_branch ?? responseData.falseBranch,
    ),
    active_branch_html_ids: asHtmlIdList(
      responseData.active_branch_html_ids ?? responseData.activeBranchHtmlIds,
    ),
    inactive_branch_html_ids: asHtmlIdList(
      responseData.inactive_branch_html_ids ?? responseData.inactiveBranchHtmlIds,
    ),
    message: responseData.message ?? null,
  };
}
