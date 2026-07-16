/** Filter node — chained AND conditions shared by UI and backend contract. */

export const FILTER_OPERATORS = [
  { label: 'Equals', value: 'eq' },
  { label: 'Not equals', value: 'ne' },
  { label: 'Greater than or equal to', value: 'gte' },
  { label: 'Less than or equal to', value: 'lte' },
  { label: 'Contains text', value: 'contains' },
  { label: 'Starts with', value: 'starts_with' },
  { label: 'Ends with', value: 'ends_with' },
];

export const COMPARISON_OPERATORS = new Set(['gte', 'lte']);

const ALLOWED_OPERATORS = new Set(FILTER_OPERATORS.map((o) => o.value));

const LEGACY_OPERATOR_MAP = {
  gt: 'gte',
  greater_than: 'gte',
  ge: 'gte',
  lt: 'lte',
  less_than: 'lte',
  le: 'lte',
};

/**
 * @returns {{ column: string|null, operator: string, value: string }}
 */
export function defaultFilterCondition() {
  return {
    column: null,
    operator: 'eq',
    value: '',
  };
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeFilterOperator(raw) {
  if (raw == null || raw === '') return 'eq';
  const key = String(raw).trim().toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_');
  const mapped = LEGACY_OPERATOR_MAP[key] ?? key;
  return ALLOWED_OPERATORS.has(mapped) ? mapped : 'eq';
}

/**
 * @param {unknown} raw
 * @returns {{ column: string|null, operator: string, value: string }}
 */
export function normalizeFilterCondition(raw) {
  if (!raw || typeof raw !== 'object') return defaultFilterCondition();
  const column = raw.column ?? raw.filter_column ?? null;
  return {
    column: typeof column === 'string' && column.trim() ? column : null,
    operator: normalizeFilterOperator(raw.operator ?? raw.filter_operator),
    value: raw.value != null
      ? String(raw.value)
      : (raw.filter_value != null ? String(raw.filter_value) : ''),
  };
}

/**
 * @param {unknown} formData
 * @returns {Array<{ column: string|null, operator: string, value: string }>}
 */
export function parseFilterPipelineFromFormData(formData) {
  if (!formData || typeof formData !== 'object') {
    return [defaultFilterCondition()];
  }

  const raw = formData.filter_pipeline ?? formData.filterPipeline;
  if (Array.isArray(raw) && raw.length) {
    return raw.map((item) => normalizeFilterCondition(item));
  }

  const legacy = normalizeFilterCondition({
    filter_column: formData.filter_column,
    filter_operator: formData.filter_operator,
    filter_value: formData.filter_value,
  });
  if (legacy.column) {
    return [legacy];
  }

  return [defaultFilterCondition()];
}

/**
 * @param {Array<{ column?: string|null, operator?: string, value?: string }>} conditions
 * @param {string[]} availableColumns
 * @returns {string|null}
 */
export function validateFilterPipeline(conditions, availableColumns = []) {
  const active = (conditions || []).filter((c) => c?.column);
  if (!active.length) {
    return 'Select at least one column to filter on.';
  }

  const allowed = new Set(availableColumns);
  const missing = active.find((c) => !allowed.has(c.column));
  if (missing) {
    return `Column not found in upstream data: "${missing.column}".`;
  }

  const needsValue = active.find(
    (c) => COMPARISON_OPERATORS.has(c.operator) && !String(c.value ?? '').trim(),
  );
  if (needsValue) {
    return 'Enter a value for greater than or equal to / less than or equal to conditions.';
  }

  return null;
}

/**
 * @param {Array<{ column?: string|null, operator?: string, value?: string }>} conditions
 * @returns {Array<{ column: string, operator: string, value: string }>}
 */
export function buildFilterPipelinePayload(conditions) {
  return (conditions || [])
    .filter((c) => c?.column)
    .map((c) => ({
      column: c.column,
      operator: normalizeFilterOperator(c.operator),
      value: c.value ?? '',
    }));
}

/**
 * @param {Array<{ column?: string|null, operator?: string, value?: string }>} conditions
 * @param {number} nodeItemId
 */
export function buildFilterFormData(conditions, nodeItemId) {
  const pipeline = buildFilterPipelinePayload(conditions);
  const first = pipeline[0] ?? null;

  return {
    node_item_id: nodeItemId,
    filter_pipeline: pipeline,
    filter_column: first?.column ?? '',
    filter_operator: first?.operator ?? 'eq',
    filter_value: first?.value ?? '',
  };
}
