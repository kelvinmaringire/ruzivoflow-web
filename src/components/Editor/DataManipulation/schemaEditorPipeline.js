/**
 * Schema Editor — UI pipeline ↔ backend execution DSL.
 * Backend MUST apply ops in EXECUTION_ORDER regardless of UI array order.
 */

export const SCHEMA_VERSION = 1;

/** Deterministic server-side execution order (not UI list order). */
export const EXECUTION_ORDER = [
  'rename',
  'drop',
  'duplicate',
  'dtypes',
  'derived',
  'reorder',
  'sort',
  'rank',
];

export const PANDAS_DTYPE_MAP = {
  string: 'string',
  int: 'Int64',
  float: 'float64',
  bool: 'boolean',
  datetime: 'datetime64[ns]',
  date: 'datetime64[ns]',
  categorical: 'category',
  json: 'object',
  list: 'object',
};

const DERIVED_ENGINE_OPTIONS = ['safe_eval', 'numpy', 'pandas_eval'];

const UNSAFE_STRING = /[;'"\\]|--|\/\*|\*\/|\b(import|exec|eval|drop|delete)\b|__/i;

const BLOCKED_EXPRESSION = /\b(import|exec|eval|lambda|__|def|class|yield|return|global|nonlocal)\b|[[]{};`]|=>|\.\./;

const BLOCKED_FUNCTION_CALL = /\b[a-zA-Z_]\w*\s*\(/;

/**
 * @param {unknown} value
 * @returns {unknown}
 */
export function normalizeNull(value) {
  if (value === '' || value === undefined) return null;
  if (Array.isArray(value)) return value.map(normalizeNull);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, normalizeNull(v)]),
    );
  }
  return value;
}

/**
 * @param {string[]} arr
 * @returns {string[]}
 */
export function uniqueStrings(arr) {
  const seen = new Set();
  const out = [];
  (arr || []).forEach((item) => {
    const s = item != null ? String(item).trim() : '';
    if (!s || seen.has(s)) return;
    seen.add(s);
    out.push(s);
  });
  return out;
}

/**
 * @param {string} name
 * @returns {string|null}
 */
export function sanitizeColumnName(name) {
  const s = String(name ?? '').trim();
  if (!s || UNSAFE_STRING.test(s)) return null;
  return s;
}

/**
 * @param {string} expr
 * @returns {{ ok: boolean, error?: string }}
 */
export function validateExpression(expr) {
  const s = String(expr ?? '').trim();
  if (!s) {
    return { ok: false, error: 'Expression is empty.' };
  }
  if (BLOCKED_EXPRESSION.test(s)) {
    return { ok: false, error: 'Expression contains disallowed syntax (imports, brackets, etc.).' };
  }
  if (BLOCKED_FUNCTION_CALL.test(s)) {
    return { ok: false, error: 'Function calls are not allowed in expressions.' };
  }
  return { ok: true };
}

/**
 * @param {string} uiType
 * @returns {string}
 */
export function toPandasDtype(uiType) {
  return PANDAS_DTYPE_MAP[uiType] ?? PANDAS_DTYPE_MAP.string;
}

/**
 * @param {object[]} pipeline
 * @param {string[]} upstreamColumns
 * @returns {object[]}
 */
export function prunePipelineForColumns(pipeline, upstreamColumns) {
  const cols = new Set(upstreamColumns || []);
  return (pipeline || []).map((entry) => {
    const next = JSON.parse(JSON.stringify(entry));
    if (entry.step === 'rename') {
      next.config.renames = (next.config.renames || []).filter(
        (r) => !r.from || cols.has(r.from),
      );
    }
    if (entry.step === 'drop') {
      next.config.columns = (next.config.columns || []).filter((c) => cols.has(c));
    }
    if (entry.step === 'duplicate') {
      next.config.duplicates = (next.config.duplicates || []).map((d) => ({
        ...d,
        column: d.column && cols.has(d.column) ? d.column : null,
      }));
    }
    if (entry.step === 'dtypes') {
      next.config.overrides = (next.config.overrides || []).filter(
        (o) => !o.column || cols.has(o.column),
      );
    }
    if (entry.step === 'sort') {
      next.config.sort_keys = (next.config.sort_keys || []).filter(
        (sk) => sk.column && cols.has(sk.column),
      );
    }
    if (entry.step === 'rank') {
      next.config.ranks = (next.config.ranks || []).map((r) => ({
        ...r,
        column: r.column && cols.has(r.column) ? r.column : null,
        partition_by: (r.partition_by || []).filter((c) => cols.has(c)),
      }));
    }
    if (entry.step === 'reorder') {
      const order = next.config.column_order || [];
      if (!order.length && upstreamColumns?.length) {
        next.config.column_order = [...upstreamColumns];
      } else {
        const kept = order.filter((c) => cols.has(c));
        const added = upstreamColumns.filter((c) => !kept.includes(c));
        next.config.column_order = [...kept, ...added];
      }
    }
    return next;
  });
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateRenameStep(entry) {
  const renames = entry.config?.renames || [];
  if (!renames.length) return 'Rename: add at least one rename when enabled.';
  const incomplete = renames.some((r) => !r.from || !String(r.to ?? '').trim());
  if (incomplete) return 'Rename: each row needs a source column and a new name.';
  const fromSet = new Set();
  const toNames = [];
  const invalidNames = renames.some((r) => {
    const to = sanitizeColumnName(r.to);
    if (!to) return true;
    toNames.push(to);
    if (fromSet.has(r.from)) return true;
    fromSet.add(r.from);
    return false;
  });
  if (invalidNames) {
    return 'Rename: invalid target name or duplicate source column.';
  }
  if (new Set(toNames).size !== toNames.length) {
    return 'Rename: duplicate target column names are not allowed.';
  }
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateDropStep(entry) {
  const columns = uniqueStrings(entry.config?.columns);
  if (!columns.length) return 'Drop: select at least one column to remove.';
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateDuplicateStep(entry) {
  const dups = entry.config?.duplicates || [];
  if (!dups.length) return 'Duplicate: add at least one duplicate when enabled.';
  const targets = [];
  const bad = dups.some((d) => {
    if (!d.column || !String(d.new_name ?? '').trim()) return true;
    const target = sanitizeColumnName(d.new_name);
    if (!target) return true;
    targets.push(target);
    return false;
  });
  if (bad) return 'Duplicate: each row needs a valid source and target name.';
  if (new Set(targets).size !== targets.length) {
    return 'Duplicate: duplicate target column names are not allowed.';
  }
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateDtypesStep(entry) {
  const overrides = entry.config?.overrides || [];
  const cols = new Set();
  const dup = overrides.some((o) => {
    if (!o.column) return false;
    if (cols.has(o.column)) return true;
    cols.add(o.column);
    return false;
  });
  if (dup) return 'Data types: each column can only appear once in overrides.';
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateDerivedStep(entry) {
  const columns = entry.config?.columns || [];
  if (!columns.length) return 'Derived: add at least one column when enabled.';
  const names = [];
  const invalid = columns.some((c) => {
    const name = sanitizeColumnName(c.name);
    if (!name) return true;
    const exprCheck = validateExpression(c.expression);
    if (!exprCheck.ok) return true;
    names.push(name);
    return false;
  });
  if (invalid) {
    return 'Derived: each row needs a valid name and a safe expression (no function calls).';
  }
  if (new Set(names).size !== names.length) {
    return 'Derived: duplicate output column names are not allowed.';
  }
  const engine = entry.config?.engine ?? 'safe_eval';
  if (!DERIVED_ENGINE_OPTIONS.includes(engine)) {
    return 'Derived: invalid execution engine.';
  }
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateSortStep(entry) {
  const keys = (entry.config?.sort_keys || []).filter((sk) => sk.column);
  if (!keys.length) return 'Sort: add at least one sort key with a column.';
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateRankStep(entry) {
  const ranks = entry.config?.ranks || [];
  if (!ranks.length) return 'Rank: add at least one rank rule when enabled.';
  const bad = ranks.some((r) => {
    if (!r.column) return true;
    const out = r.output_column ? sanitizeColumnName(r.output_column) : null;
    if (r.output_column && !out) return true;
    const parts = r.partition_by || [];
    if (parts.includes(r.column)) return true;
    return false;
  });
  if (bad) {
    return 'Rank: each rule needs a rank column; partition cannot include the rank column.';
  }
  return null;
}

/**
 * @param {object} entry
 * @returns {string|null}
 */
function validateReorderStep(entry) {
  if (!(entry.config?.column_order || []).length) {
    return 'Reorder: column order is empty.';
  }
  return null;
}

const STEP_VALIDATORS = {
  rename: validateRenameStep,
  drop: validateDropStep,
  duplicate: validateDuplicateStep,
  dtypes: validateDtypesStep,
  derived: validateDerivedStep,
  sort: validateSortStep,
  rank: validateRankStep,
  reorder: validateReorderStep,
};

/**
 * @param {object[]} pipeline
 * @returns {string|null}
 */
export function validatePipeline(pipeline) {
  const enabled = (pipeline || []).filter((s) => s.enabled);
  const errors = enabled
    .map((entry) => {
      const fn = STEP_VALIDATORS[entry.step];
      return fn ? fn(entry) : null;
    })
    .filter(Boolean);
  return errors[0] ?? null;
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileRenameOp(entry) {
  const mapping = {};
  (entry.config?.renames || []).forEach((r) => {
    const { from } = r;
    const to = sanitizeColumnName(r.to);
    if (from && to) mapping[from] = to;
  });
  if (!Object.keys(mapping).length) return null;
  return {
    op: 'rename',
    mapping,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileDropOp(entry) {
  const columns = uniqueStrings(entry.config?.columns);
  if (!columns.length) return null;
  return {
    op: 'drop',
    columns,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileDuplicateOp(entry) {
  const copies = (entry.config?.duplicates || [])
    .map((d) => {
      const source = d.column;
      const target = sanitizeColumnName(d.new_name);
      if (!source || !target) return null;
      return { source, target };
    })
    .filter(Boolean);
  if (!copies.length) return null;
  return {
    op: 'duplicate',
    copies,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileDtypesOp(entry) {
  const cfg = entry.config || {};
  const dtypes = (cfg.overrides || [])
    .filter((o) => o.column)
    .map((o) => ({
      column: o.column,
      dtype: toPandasDtype(o.target_type),
      ui_type: o.target_type ?? 'string',
    }));
  if (!cfg.auto_detect && !dtypes.length && !cfg.trim_whitespace && cfg.standardize_casing === 'none') {
    return null;
  }
  return {
    op: 'cast',
    auto_detect: Boolean(cfg.auto_detect),
    force_conversion: Boolean(cfg.force_conversion),
    invalid_conversion: cfg.invalid_conversion ?? 'null',
    trim_whitespace: Boolean(cfg.trim_whitespace),
    standardize_casing: cfg.standardize_casing ?? 'none',
    dtypes,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileDerivedOp(entry) {
  const cfg = entry.config || {};
  const columns = (cfg.columns || [])
    .map((c) => {
      const name = sanitizeColumnName(c.name);
      if (!name) return null;
      return {
        name,
        expression: String(c.expression ?? '').trim(),
      };
    })
    .filter(Boolean);
  if (!columns.length) return null;
  const engine = DERIVED_ENGINE_OPTIONS.includes(cfg.engine) ? cfg.engine : 'safe_eval';
  return {
    op: 'derive',
    engine,
    columns,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileReorderOp(entry) {
  const columns = uniqueStrings(entry.config?.column_order);
  if (!columns.length) return null;
  return {
    op: 'reorder',
    columns,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileSortOp(entry) {
  const keys = (entry.config?.sort_keys || []).filter((sk) => sk.column);
  if (!keys.length) return null;
  const limit = entry.config?.limit_rows;
  return {
    op: 'sort',
    by: keys.map((k) => k.column),
    ascending: keys.map((k) => k.ascending !== false),
    limit: limit != null && limit > 0 ? limit : null,
    stable_sort: entry.stable_sort !== false,
    strict: entry.strict !== false,
  };
}

/**
 * @param {object} entry
 * @returns {object|null}
 */
function compileRankOp(entry) {
  const ranks = (entry.config?.ranks || [])
    .filter((r) => r.column)
    .map((r) => {
      const partition = uniqueStrings(r.partition_by);
      const hasPartition = partition.length > 0;
      return {
        column: r.column,
        output_column: r.output_column ? sanitizeColumnName(r.output_column) : null,
        method: r.method ?? 'dense',
        partition_by: hasPartition ? partition : null,
        has_partition: hasPartition,
      };
    });
  if (!ranks.length) return null;
  return {
    op: 'rank',
    ranks,
    stable_sort: entry.stable_sort !== false,
    strict: entry.strict !== false,
  };
}

const COMPILE_OPS = {
  rename: compileRenameOp,
  drop: compileDropOp,
  duplicate: compileDuplicateOp,
  dtypes: compileDtypesOp,
  derived: compileDerivedOp,
  reorder: compileReorderOp,
  sort: compileSortOp,
  rank: compileRankOp,
};

/**
 * Compile UI pipeline → backend execution DSL (deterministic order).
 * @param {object[]} pipeline
 * @returns {object[]}
 */
export function compilePipelineForBackend(pipeline) {
  const byStep = new Map((pipeline || []).map((e) => [e.step, e]));
  const compiled = [];

  EXECUTION_ORDER.forEach((step) => {
    const entry = byStep.get(step);
    if (!entry?.enabled) return;
    const compile = COMPILE_OPS[step];
    if (!compile) return;
    const op = compile(entry);
    if (op) compiled.push(op);
  });

  return compiled;
}

/**
 * @param {object[]} pipeline — UI pipeline (will be normalized)
 * @param {number} nodeItemId
 * @returns {object}
 */
export function buildBackendPayload(pipeline, nodeItemId) {
  const uiPipeline = normalizeNull(JSON.parse(JSON.stringify(pipeline || [])));
  const compiled = compilePipelineForBackend(uiPipeline);

  return {
    node_item_id: nodeItemId,
    schema_version: SCHEMA_VERSION,
    schema_pipeline: uiPipeline,
    compiled,
    metadata: {
      schema_version: SCHEMA_VERSION,
      execution_order: [...EXECUTION_ORDER],
      step_count: compiled.length,
    },
  };
}

/**
 * @param {object[]} pipeline
 * @returns {object[]}
 */
export function sortPipelineForDisplay(pipeline) {
  const order = new Map(EXECUTION_ORDER.map((step, i) => [step, i]));
  return [...(pipeline || [])].sort(
    (a, b) => (order.get(a.step) ?? 99) - (order.get(b.step) ?? 99),
  );
}

export function defaultStepFlags(step) {
  const base = { strict: true };
  if (step === 'sort' || step === 'rank') {
    return { ...base, stable_sort: true };
  }
  return base;
}

export function defaultPipeline() {
  return EXECUTION_ORDER.map((step) => {
    const flags = defaultStepFlags(step);
    switch (step) {
      case 'rename':
        return {
          step, enabled: false, ...flags, config: { renames: [] },
        };
      case 'reorder':
        return {
          step, enabled: false, ...flags, config: { column_order: [] },
        };
      case 'drop':
        return {
          step, enabled: false, ...flags, config: { columns: [] },
        };
      case 'duplicate':
        return {
          step, enabled: false, ...flags, config: { duplicates: [] },
        };
      case 'dtypes':
        return {
          step,
          enabled: false,
          ...flags,
          config: {
            auto_detect: false,
            force_conversion: false,
            invalid_conversion: 'null',
            trim_whitespace: false,
            standardize_casing: 'none',
            overrides: [],
          },
        };
      case 'derived':
        return {
          step,
          enabled: false,
          ...flags,
          config: { columns: [], engine: 'safe_eval' },
        };
      case 'sort':
        return {
          step,
          enabled: false,
          ...flags,
          config: { sort_keys: [], limit_rows: null },
        };
      case 'rank':
        return {
          step, enabled: false, ...flags, config: { ranks: [] },
        };
      default:
        return {
          step, enabled: false, ...flags, config: {},
        };
    }
  });
}

/**
 * @param {object[]} saved
 * @returns {object[]}
 */
export function mergePipelineFromSaved(saved) {
  const base = defaultPipeline();
  if (!Array.isArray(saved)) return base;
  return base.map((def) => {
    const found = saved.find((s) => s && s.step === def.step);
    if (!found) return JSON.parse(JSON.stringify(def));
    const merged = {
      ...def,
      enabled: Boolean(found.enabled),
      strict: found.strict !== false,
      stable_sort: found.stable_sort !== false,
      config: { ...def.config, ...found.config },
    };
    if (def.step === 'rename' && Array.isArray(found.config?.renames)) {
      merged.config.renames = found.config.renames.map((r) => ({
        from: r.from ?? null,
        to: r.to != null ? String(r.to) : '',
      }));
    }
    if (def.step === 'reorder' && Array.isArray(found.config?.column_order)) {
      merged.config.column_order = [...found.config.column_order];
    }
    if (def.step === 'drop' && Array.isArray(found.config?.columns)) {
      merged.config.columns = uniqueStrings(found.config.columns);
    }
    if (def.step === 'duplicate' && Array.isArray(found.config?.duplicates)) {
      merged.config.duplicates = found.config.duplicates.map((d) => ({
        column: d.column ?? null,
        new_name: d.new_name != null ? String(d.new_name) : '',
      }));
    }
    if (def.step === 'dtypes' && Array.isArray(found.config?.overrides)) {
      merged.config.overrides = found.config.overrides.map((o) => ({
        column: o.column ?? null,
        target_type: o.target_type ?? 'string',
      }));
    }
    if (def.step === 'sort') {
      if (Array.isArray(found.config?.sort_keys)) {
        merged.config.sort_keys = found.config.sort_keys.map((sk) => ({
          column: sk.column ?? null,
          ascending: sk.ascending !== false,
        }));
      }
      merged.config.limit_rows = found.config?.limit_rows ?? null;
    }
    if (def.step === 'rank' && Array.isArray(found.config?.ranks)) {
      merged.config.ranks = found.config.ranks.map((r) => ({
        column: r.column ?? null,
        output_column: r.output_column != null ? String(r.output_column) : '',
        method: r.method ?? 'dense',
        partition_by: Array.isArray(r.partition_by) ? [...r.partition_by] : [],
      }));
    }
    if (def.step === 'derived') {
      merged.config.engine = found.config?.engine ?? 'safe_eval';
      if (Array.isArray(found.config?.columns)) {
        merged.config.columns = found.config.columns.map((c) => ({
          name: c.name != null ? String(c.name) : '',
          expression: c.expression != null ? String(c.expression) : '',
        }));
      }
    }
    return merged;
  });
}
