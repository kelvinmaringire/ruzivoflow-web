import { describe, it, expect } from 'vitest';

import {
  CLEANING_STEPS,
  DUPLICATE_MODE_OPTIONS,
  buildCleaningFormData,
  buildCleaningPipelinePayload,
  cleaningPipelineSnapshot,
  defaultCleaningPipeline,
  mergeCleaningPipelineFromSaved,
  normalizeCaseNormalization,
  normalizeColumnList,
  optionLabel,
  pruneCleaningPipelineForColumns,
  validateCleaningPipeline,
} from 'src/components/Editor/DataManipulation/utils/cleaningPipeline';

/**
 * The Cleaning panel's pipeline layer. Every step is always present in the
 * payload with an explicit enabled flag — the backend only runs steps that say
 * enabled (see _step_is_enabled in node_editor/utils/data/cleaning.py), so a
 * step the user switched off still has to be sent, switched off.
 *
 * The other job here is surviving upstream changes: a saved pipeline can name
 * columns a re-run no longer produces.
 */

function stepEntry(steps, name) {
  return steps.find((s) => s.step === name);
}

describe('defaultCleaningPipeline', () => {
  it('lists every step the editor offers', () => {
    expect(defaultCleaningPipeline().map((s) => s.step)).toEqual([...CLEANING_STEPS]);
  });

  it('starts with every step switched off', () => {
    expect(defaultCleaningPipeline().every((s) => s.enabled === false)).toBe(true);
  });

  it('gives each step a config to edit', () => {
    const steps = defaultCleaningPipeline();

    expect(stepEntry(steps, 'duplicates').config.mode).toBe('all');
    expect(stepEntry(steps, 'missing_values').config.strategy).toBe('fill_mean');
    expect(stepEntry(steps, 'column_names').config.style).toBe('snake_case');
    expect(stepEntry(steps, 'outliers').config.iqr_multiplier).toBe(1.5);
  });

  it('hands out a fresh copy each time', () => {
    const first = defaultCleaningPipeline();
    first[0].enabled = true;

    expect(defaultCleaningPipeline()[0].enabled).toBe(false);
  });
});

describe('normalizeCaseNormalization', () => {
  it('accepts both spellings the UI has used', () => {
    expect(normalizeCaseNormalization('lowercase')).toBe('lower');
    expect(normalizeCaseNormalization('UPPER')).toBe('upper');
  });

  it('treats nothing chosen as leaving the case alone', () => {
    expect(normalizeCaseNormalization(null)).toBe('none');
    expect(normalizeCaseNormalization('')).toBe('none');
    expect(normalizeCaseNormalization('none')).toBe('none');
  });
});

describe('normalizeColumnList', () => {
  it('keeps and trims the real names', () => {
    expect(normalizeColumnList([' a ', 'b'])).toEqual(['a', 'b']);
  });

  it('drops blanks and non-strings', () => {
    expect(normalizeColumnList(['a', '  ', null, 7, undefined])).toEqual(['a']);
  });

  it('copes with nothing at all', () => {
    expect(normalizeColumnList(null)).toEqual([]);
  });
});

describe('buildCleaningPipelinePayload', () => {
  it('sends every step, including the ones switched off', () => {
    /** The backend skips disabled steps itself; the panel keeps the full list
     * so the user's configuration survives a save. */
    const payload = buildCleaningPipelinePayload(defaultCleaningPipeline());

    expect(payload.map((s) => s.step)).toEqual([...CLEANING_STEPS]);
    expect(payload.every((s) => s.enabled === false)).toBe(true);
  });

  it('marks only the steps that are really switched on', () => {
    const steps = defaultCleaningPipeline();
    stepEntry(steps, 'duplicates').enabled = true;

    const payload = buildCleaningPipelinePayload(steps);

    expect(stepEntry(payload, 'duplicates').enabled).toBe(true);
    expect(stepEntry(payload, 'missing_values').enabled).toBe(false);
  });

  it('treats a truthy-but-not-true flag as off', () => {
    const steps = defaultCleaningPipeline();
    stepEntry(steps, 'duplicates').enabled = 'yes';

    expect(stepEntry(buildCleaningPipelinePayload(steps), 'duplicates').enabled).toBe(false);
  });

  it('carries the step configuration through', () => {
    const steps = defaultCleaningPipeline();
    const duplicates = stepEntry(steps, 'duplicates');
    duplicates.enabled = true;
    duplicates.config.mode = 'subset';
    duplicates.config.subset_columns = ['email'];

    const payload = stepEntry(buildCleaningPipelinePayload(steps), 'duplicates');

    expect(payload.config.mode).toBe('subset');
    expect(payload.config.subset_columns).toEqual(['email']);
  });

  it('detaches the payload from the panel state', () => {
    const steps = defaultCleaningPipeline();

    const payload = buildCleaningPipelinePayload(steps);
    payload[0].config.mode = 'mutated';

    expect(stepEntry(steps, 'duplicates').config.mode).toBe('all');
  });

  it('copes with nothing to send', () => {
    expect(buildCleaningPipelinePayload(null)).toEqual([]);
  });
});

describe('cleaningPipelineSnapshot', () => {
  it('is stable for an unchanged pipeline', () => {
    const steps = defaultCleaningPipeline();

    expect(cleaningPipelineSnapshot(steps)).toBe(cleaningPipelineSnapshot(steps));
  });

  it('changes when a step is switched on', () => {
    /** The panel compares snapshots to know whether a re-run is needed. */
    const before = cleaningPipelineSnapshot(defaultCleaningPipeline());
    const steps = defaultCleaningPipeline();
    stepEntry(steps, 'duplicates').enabled = true;

    expect(cleaningPipelineSnapshot(steps)).not.toBe(before);
  });

  it('changes when a config value is edited', () => {
    const before = cleaningPipelineSnapshot(defaultCleaningPipeline());
    const steps = defaultCleaningPipeline();
    stepEntry(steps, 'missing_values').config.strategy = 'drop_rows';

    expect(cleaningPipelineSnapshot(steps)).not.toBe(before);
  });
});

describe('validateCleaningPipeline', () => {
  function subsetDuplicates(columns) {
    const steps = defaultCleaningPipeline();
    const duplicates = stepEntry(steps, 'duplicates');
    duplicates.enabled = true;
    duplicates.config.mode = 'subset';
    duplicates.config.subset_columns = columns;
    return steps;
  }

  it('accepts a fresh pipeline', () => {
    expect(validateCleaningPipeline(defaultCleaningPipeline())).toBeNull();
  });

  it('refuses subset de-duplication with no columns picked', () => {
    /** The backend raises for this; catching it here keeps the run from
     * failing halfway through the pipeline. */
    expect(validateCleaningPipeline(subsetDuplicates([]))).toMatch(/pick at least one column/);
  });

  it('ignores blank column names when checking', () => {
    expect(validateCleaningPipeline(subsetDuplicates(['  ', null]))).toMatch(/at least one/);
  });

  it('accepts subset de-duplication once a column is picked', () => {
    expect(validateCleaningPipeline(subsetDuplicates(['email']))).toBeNull();
  });

  it('does not complain about a step that is switched off', () => {
    const steps = subsetDuplicates([]);
    stepEntry(steps, 'duplicates').enabled = false;

    expect(validateCleaningPipeline(steps)).toBeNull();
  });

  it('does not complain about whole-row de-duplication', () => {
    const steps = defaultCleaningPipeline();
    stepEntry(steps, 'duplicates').enabled = true;

    expect(validateCleaningPipeline(steps)).toBeNull();
  });
});

describe('mergeCleaningPipelineFromSaved', () => {
  it('starts from the defaults when nothing was saved', () => {
    expect(mergeCleaningPipelineFromSaved(null)).toEqual(defaultCleaningPipeline());
    expect(mergeCleaningPipelineFromSaved('nope')).toEqual(defaultCleaningPipeline());
  });

  it('restores what the user had configured', () => {
    const merged = mergeCleaningPipelineFromSaved([
      { step: 'duplicates', enabled: true, config: { mode: 'subset', subset_columns: ['email'] } },
    ]);

    const duplicates = stepEntry(merged, 'duplicates');
    expect(duplicates.enabled).toBe(true);
    expect(duplicates.config.subset_columns).toEqual(['email']);
  });

  it('fills in config keys a saved pipeline predates', () => {
    /** An older save has no entry for options added since; the default has to
     * fill the gap rather than leaving it undefined. */
    const merged = mergeCleaningPipelineFromSaved([
      { step: 'missing_values', enabled: true, config: { strategy: 'drop_rows' } },
    ]);

    const missing = stepEntry(merged, 'missing_values');
    expect(missing.config.strategy).toBe('drop_rows');
    expect(missing.config.fill_constant_value).toBe('0');
  });

  it('keeps steps the save does not mention, switched off', () => {
    const merged = mergeCleaningPipelineFromSaved([
      { step: 'duplicates', enabled: true, config: {} },
    ]);

    expect(merged.map((s) => s.step)).toEqual([...CLEANING_STEPS]);
    expect(stepEntry(merged, 'outliers').enabled).toBe(false);
  });

  it('ignores a saved step the editor no longer offers', () => {
    const merged = mergeCleaningPipelineFromSaved([
      { step: 'dtypes', enabled: true, config: { to: 'string' } },
    ]);

    expect(merged.map((s) => s.step)).toEqual([...CLEANING_STEPS]);
  });

  it('treats a non-true enabled flag as off', () => {
    const merged = mergeCleaningPipelineFromSaved([
      { step: 'duplicates', enabled: 'true', config: {} },
    ]);

    expect(stepEntry(merged, 'duplicates').enabled).toBe(false);
  });

  it('detaches the result from the saved object', () => {
    const saved = [{ step: 'duplicates', enabled: true, config: { subset_columns: ['email'] } }];

    mergeCleaningPipelineFromSaved(saved)[0].config.subset_columns.push('mutated');

    expect(saved[0].config.subset_columns).toEqual(['email']);
  });
});

describe('pruneCleaningPipelineForColumns', () => {
  const columns = ['email', 'revenue'];

  function configured(step, config) {
    const steps = defaultCleaningPipeline();
    Object.assign(stepEntry(steps, step).config, config);
    stepEntry(steps, step).enabled = true;
    return steps;
  }

  it('drops de-duplication columns upstream no longer provides', () => {
    const steps = configured('duplicates', { mode: 'subset', subset_columns: ['email', 'gone'] });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'duplicates').config.subset_columns).toEqual(['email']);
  });

  it('leaves whole-row de-duplication alone', () => {
    const steps = configured('duplicates', { mode: 'all', subset_columns: ['gone'] });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'duplicates').config.subset_columns).toEqual(['gone']);
  });

  it('drops stale text-clean and outlier columns', () => {
    const steps = configured('text_clean', { columns: ['email', 'gone'] });
    Object.assign(stepEntry(steps, 'outliers').config, { columns: ['revenue', 'gone'] });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'text_clean').config.columns).toEqual(['email']);
    expect(stepEntry(pruned, 'outliers').config.columns).toEqual(['revenue']);
  });

  it('blanks a stale value-mapping column but keeps the rule', () => {
    /** The user's mapping is preserved so they only have to re-pick the
     * column, rather than rebuild the rule. */
    const steps = configured('value_mapping', {
      mappings: [{ column: 'gone', from: 'a', to: 'b' }],
    });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'value_mapping').config.mappings).toEqual([
      { column: null, from: 'a', to: 'b' },
    ]);
  });

  it('blanks a stale validation column but keeps the rule', () => {
    const steps = configured('validation', {
      rules: [{ column: 'gone', type: 'not_null' }],
    });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'validation').config.rules[0].column).toBeNull();
    expect(stepEntry(pruned, 'validation').config.rules[0].type).toBe('not_null');
  });

  it('keeps a column that is still available', () => {
    const steps = configured('value_mapping', {
      mappings: [{ column: 'email', from: 'a', to: 'b' }],
    });

    const pruned = pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(pruned, 'value_mapping').config.mappings[0].column).toBe('email');
  });

  it('does not mutate the pipeline it was given', () => {
    const steps = configured('text_clean', { columns: ['email', 'gone'] });

    pruneCleaningPipelineForColumns(steps, columns);

    expect(stepEntry(steps, 'text_clean').config.columns).toEqual(['email', 'gone']);
  });
});

describe('optionLabel', () => {
  it('reads the label off the matching option', () => {
    const { value } = DUPLICATE_MODE_OPTIONS[0];

    expect(optionLabel(DUPLICATE_MODE_OPTIONS, value)).toBe(DUPLICATE_MODE_OPTIONS[0].label);
  });

  it('falls back to the raw value when there is no option for it', () => {
    expect(optionLabel(DUPLICATE_MODE_OPTIONS, 'mystery')).toBe('mystery');
    expect(optionLabel(DUPLICATE_MODE_OPTIONS, null)).toBe('—');
  });
});

describe('buildCleaningFormData', () => {
  it('posts the pipeline with the node id', () => {
    const formData = buildCleaningFormData(defaultCleaningPipeline(), 42);

    expect(formData.node_item_id).toBe(42);
    expect(formData.cleaning_pipeline).toHaveLength(CLEANING_STEPS.length);
  });

  it('survives being posted and read back', () => {
    const steps = defaultCleaningPipeline();
    const duplicates = stepEntry(steps, 'duplicates');
    duplicates.enabled = true;
    duplicates.config.mode = 'subset';
    duplicates.config.subset_columns = ['email'];

    const reloaded = mergeCleaningPipelineFromSaved(
      buildCleaningFormData(steps, 1).cleaning_pipeline,
    );

    expect(stepEntry(reloaded, 'duplicates').enabled).toBe(true);
    expect(stepEntry(reloaded, 'duplicates').config.subset_columns).toEqual(['email']);
  });
});
