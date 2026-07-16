/** Cleaning node — UI pipeline ↔ backend cleaning_pipeline contract. */

export const CLEANING_STEPS = [
  'duplicates',
  'missing_values',
  'text_clean',
  'column_names',
  'outliers',
  'value_mapping',
  'validation',
];

export const DUPLICATE_MODE_OPTIONS = [
  { label: 'Full row — all columns must match', value: 'all' },
  { label: 'Subset — only selected columns', value: 'subset' },
];

export const MISSING_STRATEGY_OPTIONS = [
  {
    label: 'Drop rows with any missing cell (remove rows that have blank cells)',
    shortLabel: 'Drop rows with blanks',
    description: 'Removes entire rows if any cell in that row is empty.',
    value: 'drop_rows',
  },
  {
    label: 'Drop columns past a null threshold (remove columns that are mostly empty)',
    shortLabel: 'Drop mostly-empty columns',
    description: 'Removes columns where too many cells are empty, based on your threshold.',
    value: 'drop_columns',
  },
  {
    label: 'Fill with column mean (numeric) (fill with average value)',
    shortLabel: 'Fill with average',
    description: 'Replaces empty number cells with the average of the other values in that column.',
    value: 'fill_mean',
  },
  {
    label: 'Fill with median (numeric) (fill with middle value)',
    shortLabel: 'Fill with median',
    description: 'Replaces empty number cells with the middle value in that column.',
    value: 'fill_median',
  },
  {
    label: 'Fill with mode (fill with most common value)',
    shortLabel: 'Fill with most common',
    description: 'Replaces empty cells with the value that appears most often in that column.',
    value: 'fill_mode',
  },
  {
    label: 'Fill with a constant (fill every blank with a value you choose)',
    shortLabel: 'Fill with constant',
    description: 'Replaces empty cells with one fixed value, such as 0 or Unknown.',
    value: 'fill_constant',
  },
  {
    label: 'Forward fill (copy the value from the row above)',
    shortLabel: 'Forward fill',
    description: 'Fills a blank cell using the last non-empty value above it in the same column.',
    value: 'ffill',
  },
  {
    label: 'Backward fill (copy the value from the row below)',
    shortLabel: 'Backward fill',
    description: 'Fills a blank cell using the next non-empty value below it in the same column.',
    value: 'bfill',
  },
];

export const CASE_OPTIONS = [
  { label: 'No case change', value: 'none' },
  { label: 'Lowercase', value: 'lower' },
  { label: 'Uppercase', value: 'upper' },
];

export const COLUMN_NAME_STYLE_OPTIONS = [
  { label: 'snake_case', value: 'snake_case' },
  { label: 'lower + underscores', value: 'lower_underscore' },
];

export const OUTLIER_MODE_OPTIONS = [
  {
    label: 'Remove outside IQR (delete rows with numbers far from the typical range)',
    shortLabel: 'Remove outside IQR',
    value: 'remove_iqr',
  },
  {
    label: 'Winsorize — cap at IQR (replace extreme values with the nearest acceptable limit)',
    shortLabel: 'Winsorize — cap at IQR',
    value: 'winsorize_iqr',
  },
  {
    label: 'Flag by Z-score (mark unusual values in a new column, keep all rows)',
    shortLabel: 'Flag by Z-score',
    value: 'z_flag',
  },
];

export const INVALID_ACTION_OPTIONS = [
  { label: 'Drop row', value: 'drop' },
  { label: 'Flag row (extra column)', value: 'flag' },
  { label: 'Send to error output', value: 'error_output' },
];

export const VALIDATION_RULE_TYPE_OPTIONS = [
  { label: 'Between min and max', value: 'between' },
  { label: 'Text contains', value: 'contains' },
  { label: 'Greater than', value: 'gt' },
  { label: 'Greater or equal', value: 'gte' },
];

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

export function normalizeCaseNormalization(value) {
  if (value == null || value === '' || value === 'none') return 'none';
  const v = String(value).trim().toLowerCase();
  if (v === 'lower' || v === 'lowercase') return 'lower';
  if (v === 'upper' || v === 'uppercase') return 'upper';
  return v;
}

export function normalizeColumnList(columns) {
  if (!Array.isArray(columns)) return [];
  return columns.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim());
}

function defaultStepConfig(step) {
  switch (step) {
    case 'duplicates':
      return { mode: 'all', subset_columns: [] };
    case 'missing_values':
      return {
        strategy: 'fill_mean',
        drop_columns_max_null_fraction: 0.5,
        fill_constant_value: '0',
      };
    case 'text_clean':
      return {
        trim_whitespace: false,
        case_normalization: 'none',
        remove_special_characters: false,
        standardize_spacing: false,
        columns: [],
      };
    case 'column_names':
      return { style: 'snake_case' };
    case 'outliers':
      return {
        mode: 'remove_iqr',
        columns: [],
        iqr_multiplier: 1.5,
        z_threshold: 3,
      };
    case 'value_mapping':
      return { mappings: [] };
    case 'validation':
      return { invalid_action: 'drop', rules: [] };
    default:
      return {};
  }
}

export function defaultCleaningPipeline() {
  return CLEANING_STEPS.map((step) => ({
    step,
    enabled: false,
    config: defaultStepConfig(step),
  }));
}

const PAYLOAD_BUILDERS = {
  duplicates(entry, enabled, config) {
    return {
      step: 'duplicates',
      enabled,
      config: {
        mode: config.mode === 'subset' ? 'subset' : 'all',
        subset_columns: config.mode === 'subset'
          ? normalizeColumnList(config.subset_columns)
          : [],
      },
    };
  },
  missing_values(entry, enabled, config) {
    return {
      step: 'missing_values',
      enabled,
      config: {
        strategy: config.strategy ?? 'fill_mean',
        drop_columns_max_null_fraction: Number(config.drop_columns_max_null_fraction ?? 0.5),
        fill_constant_value: config.fill_constant_value != null
          ? String(config.fill_constant_value)
          : '0',
      },
    };
  },
  text_clean(entry, enabled, config) {
    return {
      step: 'text_clean',
      enabled,
      config: {
        case_normalization: normalizeCaseNormalization(config.case_normalization),
        trim_whitespace: config.trim_whitespace === true,
        remove_special_characters: config.remove_special_characters === true,
        standardize_spacing: config.standardize_spacing === true,
        columns: normalizeColumnList(config.columns),
      },
    };
  },
  column_names(entry, enabled, config) {
    return {
      step: 'column_names',
      enabled,
      config: {
        style: config.style ?? 'snake_case',
      },
    };
  },
  outliers(entry, enabled, config) {
    return {
      step: 'outliers',
      enabled,
      config: {
        mode: config.mode ?? 'remove_iqr',
        columns: normalizeColumnList(config.columns),
        iqr_multiplier: Number(config.iqr_multiplier ?? 1.5),
        z_threshold: Number(config.z_threshold ?? 3),
      },
    };
  },
  value_mapping(entry, enabled, config) {
    return {
      step: 'value_mapping',
      enabled,
      config: {
        mappings: Array.isArray(config.mappings)
          ? config.mappings.map((m) => ({
            column: m.column ?? null,
            from: Array.isArray(m.from) ? [...m.from] : [],
            to: m.to != null ? String(m.to) : '',
          }))
          : [],
      },
    };
  },
  validation(entry, enabled, config) {
    return {
      step: 'validation',
      enabled,
      config: {
        invalid_action: config.invalid_action ?? 'drop',
        rules: Array.isArray(config.rules)
          ? config.rules.map((r) => ({
            column: r.column ?? null,
            rule_type: r.rule_type ?? 'between',
            min: r.min,
            max: r.max,
            value: r.value,
          }))
          : [],
      },
    };
  },
};

/**
 * @param {object[]} steps
 * @returns {object[]}
 */
export function buildCleaningPipelinePayload(steps) {
  return (steps || []).map((entry) => {
    const enabled = entry.enabled === true;
    const config = entry.config ?? {};
    const build = PAYLOAD_BUILDERS[entry.step];
    if (build) return build(entry, enabled, config);
    return {
      step: entry.step,
      enabled,
      config: { ...config },
    };
  });
}

/**
 * @param {object[]} steps
 * @returns {string}
 */
export function cleaningPipelineSnapshot(steps) {
  return JSON.stringify(buildCleaningPipelinePayload(steps));
}

/**
 * @param {object[]} steps
 * @returns {string|null}
 */
export function validateCleaningPipeline(steps) {
  const dup = (steps || []).find((s) => s.step === 'duplicates');
  if (
    dup?.enabled === true
    && dup.config?.mode === 'subset'
    && normalizeColumnList(dup.config.subset_columns).length === 0
  ) {
    return 'Duplicates by column: pick at least one column, or switch to full-row duplicates.';
  }
  return null;
}

export function optionLabel(options, value, { short = false } = {}) {
  const match = options.find((o) => o.value === value);
  if (!match) return String(value ?? '—');
  if (short && match.shortLabel) return match.shortLabel;
  return match.label;
}

export function missingStrategyHint(strategy) {
  const match = MISSING_STRATEGY_OPTIONS.find((o) => o.value === strategy);
  return match?.description ?? '';
}

export function cleaningStepExpansionCaption(entry) {
  if (entry.enabled !== true) return 'Off — not included when pipeline runs';

  switch (entry.step) {
    case 'duplicates':
      if (entry.config.mode === 'subset') {
        const n = entry.config.subset_columns?.length ?? 0;
        return `On · subset (${n} column${n === 1 ? '' : 's'})`;
      }
      return 'On · full row duplicates';
    case 'missing_values':
      return `On · ${optionLabel(MISSING_STRATEGY_OPTIONS, entry.config.strategy, { short: true })}`;
    case 'text_clean': {
      const parts = [];
      if (entry.config.trim_whitespace) parts.push('trim');
      if (entry.config.case_normalization !== 'none') parts.push(entry.config.case_normalization);
      if (entry.config.remove_special_characters) parts.push('strip symbols');
      if (entry.config.standardize_spacing) parts.push('collapse spaces');
      const colN = entry.config.columns?.length ?? 0;
      if (colN) parts.push(`${colN} column${colN === 1 ? '' : 's'}`);
      return parts.length ? `On · ${parts.join(', ')}` : 'On · text normalization';
    }
    case 'column_names':
      return `On · ${optionLabel(COLUMN_NAME_STYLE_OPTIONS, entry.config.style)}`;
    case 'outliers': {
      const colN = entry.config.columns?.length ?? 0;
      const mode = optionLabel(OUTLIER_MODE_OPTIONS, entry.config.mode, { short: true });
      return colN
        ? `On · ${mode} · ${colN} column${colN === 1 ? '' : 's'}`
        : `On · ${mode} · auto columns`;
    }
    case 'value_mapping': {
      const n = entry.config.mappings?.length ?? 0;
      return n
        ? `On · ${n} mapping rule${n === 1 ? '' : 's'}`
        : 'On · no mapping rules yet';
    }
    case 'validation': {
      const n = entry.config.rules?.length ?? 0;
      const action = optionLabel(INVALID_ACTION_OPTIONS, entry.config.invalid_action);
      return n
        ? `On · ${n} rule${n === 1 ? '' : 's'} · ${action}`
        : `On · ${action} · no rules yet`;
    }
    default:
      return 'On';
  }
}

const SAVED_CONFIG_MERGE_HANDLERS = {
  duplicates(found) {
    if (!Array.isArray(found.config?.subset_columns)) return null;
    return { subset_columns: [...found.config.subset_columns] };
  },
  text_clean(found, def) {
    return {
      case_normalization: normalizeCaseNormalization(
        found.config?.case_normalization ?? def.config.case_normalization,
      ),
      trim_whitespace: found.config?.trim_whitespace === true,
      remove_special_characters: found.config?.remove_special_characters === true,
      standardize_spacing: found.config?.standardize_spacing === true,
      columns: Array.isArray(found.config?.columns)
        ? normalizeColumnList(found.config.columns)
        : [],
    };
  },
  outliers(found) {
    if (!Array.isArray(found.config?.columns)) return null;
    return { columns: normalizeColumnList(found.config.columns) };
  },
  value_mapping(found) {
    if (!Array.isArray(found.config?.mappings)) return null;
    return {
      mappings: found.config.mappings.map((m) => ({
        column: m.column ?? null,
        from: Array.isArray(m.from) ? [...m.from] : [],
        to: m.to != null ? String(m.to) : '',
      })),
    };
  },
  validation(found) {
    if (!Array.isArray(found.config?.rules)) return null;
    return {
      rules: found.config.rules.map((r) => ({
        column: r.column ?? null,
        rule_type: r.rule_type ?? 'between',
        min: r.min,
        max: r.max,
        value: r.value,
      })),
    };
  },
};

/**
 * @param {object[]} saved
 * @returns {object[]}
 */
export function mergeCleaningPipelineFromSaved(saved) {
  const base = defaultCleaningPipeline();
  if (!Array.isArray(saved)) return base;

  return base.map((def) => {
    const found = saved.find((s) => s?.step === def.step);
    if (!found) return cloneJson(def);

    const merged = {
      step: def.step,
      enabled: found.enabled === true,
      config: { ...def.config, ...(found.config ?? {}) },
    };

    const mergeConfig = SAVED_CONFIG_MERGE_HANDLERS[def.step];
    if (mergeConfig) {
      const patch = mergeConfig(found, def);
      if (patch) merged.config = { ...merged.config, ...patch };
    }

    return merged;
  });
}

/**
 * Drop column references that are no longer in upstream preview.
 * @param {object[]} steps
 * @param {string[]} columns
 * @returns {object[]}
 */
export function pruneCleaningPipelineForColumns(steps, columns) {
  const cols = columns || [];

  return (steps || []).map((entry) => {
    const next = cloneJson(entry);

    if (entry.step === 'duplicates' && entry.config.mode === 'subset') {
      next.config.subset_columns = (entry.config.subset_columns || []).filter(
        (c) => cols.includes(c),
      );
    }
    if (entry.step === 'text_clean') {
      next.config.columns = (entry.config.columns || []).filter((c) => cols.includes(c));
    }
    if (entry.step === 'outliers') {
      next.config.columns = (entry.config.columns || []).filter((c) => cols.includes(c));
    }
    if (entry.step === 'value_mapping') {
      next.config.mappings = (entry.config.mappings || []).map((m) => ({
        ...m,
        column: m.column && cols.includes(m.column) ? m.column : null,
      }));
    }
    if (entry.step === 'validation') {
      next.config.rules = (entry.config.rules || []).map((r) => ({
        ...r,
        column: r.column && cols.includes(r.column) ? r.column : null,
      }));
    }

    return next;
  });
}

/**
 * @param {object[]} steps
 * @param {number} nodeItemId
 */
export function buildCleaningFormData(steps, nodeItemId) {
  return {
    node_item_id: nodeItemId,
    cleaning_pipeline: buildCleaningPipelinePayload(steps),
  };
}
