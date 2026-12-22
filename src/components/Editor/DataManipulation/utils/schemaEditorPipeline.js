/**
 * Schema Editor — UI pipeline ↔ backend execution DSL.
 * Backend MUST apply ops in EXECUTION_ORDER regardless of UI array order.
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SCHEMA_VERSION = 1;

/** Deterministic server-side execution order (not UI list order). */
export const EXECUTION_ORDER = [
  'add_rows',
  'rename',
  'drop',
  'duplicate',
  'dtypes',
  'reorder',
  'sort',
  'rank',
  'calculate',
];

export const ADD_ROWS_LIMIT = 200;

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

const UNSAFE_STRING = /[;'"\\]|--|\/\*|\*\/|\b(import|exec|eval|drop|delete)\b|__/i;

// ---------------------------------------------------------------------------
// Shared helpers (schema editor only)
// ---------------------------------------------------------------------------

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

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
 * @param {string} uiType
 * @returns {string}
 */
export function toPandasDtype(uiType) {
  return PANDAS_DTYPE_MAP[uiType] ?? PANDAS_DTYPE_MAP.string;
}

// ---------------------------------------------------------------------------
// Dtype utilities
// ---------------------------------------------------------------------------

/**
 * @param {unknown} stats
 * @returns {Record<string, string>|null}
 */
export function buildDtypeColumnMap(stats) {
  if (!stats || typeof stats !== 'object') return null;
  const names = stats.column_names;
  const raw = stats.dtypes ?? stats.column_dtypes ?? stats.dtype_map;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (Array.isArray(raw) && Array.isArray(names) && raw.length === names.length) {
    const map = {};
    names.forEach((name, index) => {
      map[name] = raw[index];
    });
    return map;
  }
  return null;
}

/**
 * Best-effort pandas dtype string -> UI target_type.
 * @param {unknown} dtypeStr
 * @returns {string}
 */
export function pandasDtypeToUiType(dtypeStr) {
  if (dtypeStr == null || dtypeStr === '') return 'string';
  const s = String(dtypeStr).toLowerCase();
  if (s.includes('bool')) return 'bool';
  if (s.includes('datetime') || s.includes('timestamp')) return 'datetime';
  if (/\bdate\b/.test(s) && !s.includes('datetime')) return 'date';
  if (s.includes('int')) return 'int';
  if (s.includes('float') || s.includes('decimal')) return 'float';
  if (s.includes('category')) return 'categorical';
  return 'string';
}

/**
 * Keep one row per column. Current type only when known; target_type only when user sets it.
 * @param {object[]|null|undefined} overrides
 * @param {string[]} columns
 * @param {Record<string, string>|null} [knownTypeMap]
 * @returns {object[]}
 */
export function syncDtypeOverridesForColumns(overrides, columns, knownTypeMap = null) {
  const byColumn = new Map();
  (overrides || []).forEach((row) => {
    if (row?.column) byColumn.set(row.column, row);
  });
  const hasKnownTypes = knownTypeMap != null && Object.keys(knownTypeMap).length > 0;
  return (columns || []).map((column) => {
    const existing = byColumn.get(column);
    const knownType = hasKnownTypes ? (knownTypeMap[column] ?? null) : null;
    const row = {
      column,
      target_type: existing?.target_type ?? null,
    };
    if (knownType != null && knownType !== '') {
      row.current_type = knownType;
    }
    return row;
  });
}

/**
 * @param {object[]|null|undefined} overrides
 * @returns {number}
 */
export function countExplicitDtypeOverrides(overrides) {
  return (overrides || []).filter((o) => o?.column && o?.target_type).length;
}

// ---------------------------------------------------------------------------
// Default pipeline state
// ---------------------------------------------------------------------------

export function defaultStepFlags(step) {
  const base = { strict: true };
  if (step === 'sort' || step === 'rank') {
    return { ...base, stable_sort: true };
  }
  return base;
}

function defaultStepConfig(step) {
  switch (step) {
    case 'add_rows':
      return { rows: [] };
    case 'rename':
      return { renames: [] };
    case 'reorder':
      return { column_order: [] };
    case 'drop':
      return { mode: 'drop', columns: [] };
    case 'duplicate':
      return { duplicates: [] };
    case 'dtypes':
      return { overrides: [] };
    case 'sort':
      return { sort_keys: [], limit_rows: null };
    case 'rank':
      return { ranks: [] };
    case 'calculate':
      return { expressions: [] };
    default:
      return {};
  }
}

export function defaultPipeline() {
  return EXECUTION_ORDER.map((step) => ({
    step,
    enabled: false,
    ...defaultStepFlags(step),
    config: defaultStepConfig(step),
  }));
}

const SAVED_CONFIG_MERGE_HANDLERS = {
  add_rows(found) {
    if (!Array.isArray(found.config?.rows)) return null;
    return { rows: found.config.rows.map((row) => ({ ...row })) };
  },
  rename(found) {
    if (!Array.isArray(found.config?.renames)) return null;
    return {
      renames: found.config.renames.map((r) => ({
        from: r.from ?? null,
        to: r.to != null ? String(r.to) : '',
      })),
    };
  },
  reorder(found) {
    if (!Array.isArray(found.config?.column_order)) return null;
    return { column_order: [...found.config.column_order] };
  },
  drop(found) {
    if (!Array.isArray(found.config?.columns)) return null;
    return {
      mode: found.config.mode === 'keep' ? 'keep' : 'drop',
      columns: uniqueStrings(found.config.columns),
    };
  },
  duplicate(found) {
    if (!Array.isArray(found.config?.duplicates)) return null;
    return {
      duplicates: found.config.duplicates.map((d) => ({
        column: d.column ?? null,
        new_name: d.new_name != null ? String(d.new_name) : '',
      })),
    };
  },
  dtypes(found) {
    if (!Array.isArray(found.config?.overrides)) {
      return { overrides: [] };
    }
    return {
      overrides: found.config.overrides.map((o) => ({
        column: o.column ?? null,
        target_type: o.target_type ?? null,
        ...(o.current_type != null ? { current_type: o.current_type } : {}),
      })),
    };
  },
  sort(found) {
    const patch = { limit_rows: found.config?.limit_rows ?? null };
    if (Array.isArray(found.config?.sort_keys)) {
      patch.sort_keys = found.config.sort_keys.map((sk) => ({
        column: sk.column ?? null,
        ascending: sk.ascending !== false,
      }));
    }
    return patch;
  },
  rank(found) {
    if (!Array.isArray(found.config?.ranks)) return null;
    return {
      ranks: found.config.ranks.map((r) => ({
        column: r.column ?? null,
        output_column: r.output_column != null ? String(r.output_column) : '',
        method: r.method ?? 'dense',
        partition_by: Array.isArray(r.partition_by) ? [...r.partition_by] : [],
      })),
    };
  },
  calculate(found) {
    if (!Array.isArray(found.config?.expressions)) return null;
    return {
      expressions: found.config.expressions.map((e) => ({
        output_column: e.output_column != null ? String(e.output_column) : '',
        expression: e.expression != null ? String(e.expression) : '',
      })),
    };
  },
};

/**
 * @param {object[]} saved
 * @returns {object[]}
 */
export function mergePipelineFromSaved(saved) {
  const base = defaultPipeline();
  if (!Array.isArray(saved)) return base;

  return base.map((def) => {
    const found = saved.find((s) => s && s.step === def.step);
    if (!found) return cloneJson(def);

    const merged = {
      ...def,
      enabled: Boolean(found.enabled),
      strict: found.strict !== false,
      stable_sort: found.stable_sort !== false,
      config: { ...def.config, ...found.config },
    };

    const mergeConfig = SAVED_CONFIG_MERGE_HANDLERS[def.step];
    if (mergeConfig) {
      const patch = mergeConfig(found);
      if (patch) {
        if (def.step === 'dtypes') {
          merged.config = patch;
        } else {
          merged.config = { ...merged.config, ...patch };
        }
      }
    }

    return merged;
  });
}

// ---------------------------------------------------------------------------
// Column tracking: which names exist by the time a later step runs
// ---------------------------------------------------------------------------

function enabledStep(pipeline, step) {
  return (pipeline || []).find((e) => e.step === step && e.enabled);
}

/**
 * Upstream names after the Rename step, position for position. A rename that
 * would collide is left at its old name (the run rejects it anyway), so the
 * names stay unique while the user is still typing.
 * @param {object[]} pipeline
 * @param {string[]} upstreamColumns
 * @returns {string[]}
 */
export function columnsAfterRename(pipeline, upstreamColumns) {
  const columns = upstreamColumns || [];
  const mapping = new Map();
  (enabledStep(pipeline, 'rename')?.config?.renames || []).forEach((r) => {
    const to = sanitizeColumnName(r.to);
    if (r.from && to) mapping.set(r.from, to);
  });
  const renamed = columns.map((c) => mapping.get(c) ?? c);
  return renamed.map((name, i) => (
    renamed.indexOf(name) === renamed.lastIndexOf(name) ? name : columns[i]
  ));
}

/**
 * The columns that reach the Reorder step: after rename, drop/keep and duplicate.
 * @param {object[]} pipeline
 * @param {string[]} upstreamColumns
 * @returns {string[]}
 */
export function columnsBeforeReorder(pipeline, upstreamColumns) {
  let columns = columnsAfterRename(pipeline, upstreamColumns);

  const drop = enabledStep(pipeline, 'drop')?.config;
  if (drop?.columns?.length) {
    const listed = new Set(drop.columns);
    const keep = drop.mode === 'keep';
    columns = columns.filter((c) => listed.has(c) === keep);
  }

  const copies = (enabledStep(pipeline, 'duplicate')?.config?.duplicates || [])
    .filter((d) => d.column)
    .map((d) => sanitizeColumnName(d.new_name))
    .filter(Boolean);
  return uniqueStrings([...columns, ...copies]);
}

/**
 * Keep the user's order, drop names that are gone, and put each new name after
 * its neighbour in `columns` (so an untouched order stays the table's order).
 */
function syncColumnOrder(order, columns) {
  if (!order?.length) return [...columns];
  const result = order.filter((c) => columns.includes(c));
  columns.forEach((column, i) => {
    if (result.includes(column)) return;
    const at = i === 0 ? 0 : result.indexOf(columns[i - 1]) + 1;
    result.splice(at, 0, column);
  });
  return result;
}

/**
 * Update the drop/keep and reorder selections, in place, to names that still exist.
 * @param {object[]} pipeline
 * @param {string[]} upstreamColumns
 */
export function syncColumnReferences(pipeline, upstreamColumns) {
  const drop = (pipeline || []).find((e) => e.step === 'drop');
  if (drop) {
    const available = new Set(columnsAfterRename(pipeline, upstreamColumns));
    const kept = (drop.config.columns || []).filter((c) => available.has(c));
    if (kept.length !== (drop.config.columns || []).length) drop.config.columns = kept;
  }
  const reorder = (pipeline || []).find((e) => e.step === 'reorder');
  if (reorder) {
    reorder.config.column_order = syncColumnOrder(
      reorder.config.column_order,
      columnsBeforeReorder(pipeline, upstreamColumns),
    );
  }
}

/**
 * Carry the drop/keep and reorder selections across a change of rename rules.
 * `before` and `after` are columnsAfterRename() results for the same table.
 * @param {object[]} pipeline
 * @param {string[]} before
 * @param {string[]} after
 */
export function followRenames(pipeline, before, after) {
  const names = new Map(before.map((name, i) => [name, after[i]]));
  const follow = (list) => (list || []).map((c) => names.get(c) ?? c);
  (pipeline || []).forEach((entry) => {
    if (entry.step === 'drop') entry.config.columns = follow(entry.config.columns);
    if (entry.step === 'reorder') entry.config.column_order = follow(entry.config.column_order);
  });
}

const PRUNE_STEP_HANDLERS = {
  rename(entry, cols) {
    entry.config.renames = (entry.config.renames || []).filter(
      (r) => !r.from || cols.has(r.from),
    );
  },
  duplicate(entry, cols) {
    entry.config.duplicates = (entry.config.duplicates || []).map((d) => ({
      ...d,
      column: d.column && cols.has(d.column) ? d.column : null,
    }));
  },
  dtypes(entry, cols, upstreamColumns, knownDtypeMap) {
    entry.config.overrides = syncDtypeOverridesForColumns(
      entry.config.overrides,
      upstreamColumns,
      knownDtypeMap,
    );
  },
  sort(entry, cols) {
    entry.config.sort_keys = (entry.config.sort_keys || []).filter(
      (sk) => sk.column && cols.has(sk.column),
    );
  },
  rank(entry, cols) {
    entry.config.ranks = (entry.config.ranks || []).map((r) => ({
      ...r,
      column: r.column && cols.has(r.column) ? r.column : null,
      partition_by: (r.partition_by || []).filter((c) => cols.has(c)),
    }));
  },
};

/**
 * @param {object[]} pipeline
 * @param {string[]} upstreamColumns
 * @returns {object[]}
 */
export function prunePipelineForColumns(pipeline, upstreamColumns, options = {}) {
  const { knownDtypeMap = null } = options;
  const cols = new Set(upstreamColumns || []);

  const pruned = (pipeline || []).map((entry) => {
    const next = cloneJson(entry);
    const prune = PRUNE_STEP_HANDLERS[entry.step];
    if (prune) {
      prune(next, cols, upstreamColumns, knownDtypeMap);
    }
    return next;
  });
  // Drop/keep and reorder run after rename, so they check against its output.
  syncColumnReferences(pruned, upstreamColumns || []);
  return pruned;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * The typed rows with blank cells removed, leaving out rows that are all blank.
 * @param {object[]|null|undefined} rows
 * @returns {object[]}
 */
export function filledRows(rows) {
  return (rows || [])
    .map((row) => Object.fromEntries(
      Object.entries(row || {}).filter(([, v]) => String(v ?? '').trim() !== ''),
    ))
    .filter((row) => Object.keys(row).length > 0);
}

/**
 * Columns that have typed values but are no longer in the input.
 * @param {object[]|null|undefined} rows
 * @param {string[]} columns
 * @returns {string[]}
 */
export function staleRowColumns(rows, columns) {
  const known = new Set(columns || []);
  const used = filledRows(rows).flatMap((row) => Object.keys(row));
  return [...new Set(used)].filter((c) => !known.has(c));
}

function validateAddRowsStep(entry) {
  const count = filledRows(entry.config?.rows).length;
  if (!count) return 'Add rows: type at least one value.';
  if (count > ADD_ROWS_LIMIT) return `Add rows: at most ${ADD_ROWS_LIMIT} rows.`;
  return null;
}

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

function validateDropStep(entry) {
  const columns = uniqueStrings(entry.config?.columns);
  if (!columns.length) {
    return entry.config?.mode === 'keep'
      ? 'Keep: select at least one column to keep.'
      : 'Drop: select at least one column to remove.';
  }
  return null;
}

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

function validateDtypesStep(entry) {
  const overrides = entry.config?.overrides || [];
  const explicit = overrides.filter((o) => o?.column && o?.target_type);
  if (!explicit.length) {
    return 'Data types: set a target type on at least one column to change.';
  }
  const cols = new Set();
  const dup = overrides.some((o) => {
    if (!o.column) return false;
    if (cols.has(o.column)) return true;
    cols.add(o.column);
    return false;
  });
  if (dup) return 'Data types: each column can only appear once.';
  return null;
}

function validateSortStep(entry) {
  const keys = (entry.config?.sort_keys || []).filter((sk) => sk.column);
  if (!keys.length) return 'Sort: add at least one sort key with a column.';
  return null;
}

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

function validateReorderStep(entry) {
  if (!(entry.config?.column_order || []).length) {
    return 'Reorder: column order is empty.';
  }
  return null;
}

function validateCalculateStep(entry) {
  const exprs = entry.config?.expressions || [];
  if (!exprs.length) return 'Calculated columns: add at least one formula when enabled.';
  const targets = [];
  const bad = exprs.some((e) => {
    const out = sanitizeColumnName(e.output_column);
    const exp = String(e.expression ?? '').trim();
    if (!out || !exp) return true;
    targets.push(out);
    return false;
  });
  if (bad) {
    return 'Calculated columns: each row needs a new column name and a formula.';
  }
  if (new Set(targets).size !== targets.length) {
    return 'Calculated columns: duplicate output column names are not allowed.';
  }
  return null;
}

const STEP_VALIDATORS = {
  add_rows: validateAddRowsStep,
  rename: validateRenameStep,
  drop: validateDropStep,
  duplicate: validateDuplicateStep,
  dtypes: validateDtypesStep,
  sort: validateSortStep,
  rank: validateRankStep,
  reorder: validateReorderStep,
  calculate: validateCalculateStep,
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

// ---------------------------------------------------------------------------
// Backend compilation
// ---------------------------------------------------------------------------

function compileAddRowsOp(entry) {
  const rows = filledRows(entry.config?.rows);
  if (!rows.length) return null;
  return { op: 'add_rows', rows, strict: entry.strict !== false };
}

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

function compileDropOp(entry) {
  const columns = uniqueStrings(entry.config?.columns);
  if (!columns.length) return null;
  return {
    op: 'drop',
    columns,
    strict: entry.strict !== false,
    ...(entry.config.mode === 'keep' ? { mode: 'keep' } : {}),
  };
}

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

function compileDtypesOp(entry) {
  const cfg = entry.config || {};
  const dtypes = (cfg.overrides || [])
    .filter((o) => o.column && o.target_type)
    .map((o) => ({
      column: o.column,
      dtype: toPandasDtype(o.target_type),
      ui_type: o.target_type,
    }));
  if (!dtypes.length) return null;
  return {
    op: 'cast',
    dtypes,
    strict: false,
    force_conversion: true,
    invalid_conversion: 'null',
  };
}

function compileReorderOp(entry) {
  const columns = uniqueStrings(entry.config?.column_order);
  if (!columns.length) return null;
  return {
    op: 'reorder',
    columns,
    strict: entry.strict !== false,
  };
}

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

function compileCalculateOp(entry) {
  const expressions = (entry.config?.expressions || [])
    .map((e) => {
      const outputColumn = sanitizeColumnName(e.output_column);
      const expression = String(e.expression ?? '').trim();
      if (!outputColumn || !expression) return null;
      return { output_column: outputColumn, expression };
    })
    .filter(Boolean);
  if (!expressions.length) return null;
  return {
    op: 'calculate',
    expressions,
    strict: entry.strict !== false,
  };
}

const COMPILE_OPS = {
  add_rows: compileAddRowsOp,
  rename: compileRenameOp,
  drop: compileDropOp,
  duplicate: compileDuplicateOp,
  dtypes: compileDtypesOp,
  reorder: compileReorderOp,
  sort: compileSortOp,
  rank: compileRankOp,
  calculate: compileCalculateOp,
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
  const uiPipeline = normalizeNull(cloneJson(pipeline || []));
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
