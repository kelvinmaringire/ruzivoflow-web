import { describe, it, expect } from 'vitest';

import {
  EXECUTION_ORDER,
  SCHEMA_VERSION,
  buildBackendPayload,
  buildDtypeColumnMap,
  columnsAfterRename,
  columnsBeforeReorder,
  compilePipelineForBackend,
  countExplicitDtypeOverrides,
  defaultPipeline,
  defaultStepFlags,
  followRenames,
  mergePipelineFromSaved,
  normalizeNull,
  pandasDtypeToUiType,
  prunePipelineForColumns,
  sanitizeColumnName,
  staleRowColumns,
  syncColumnReferences,
  syncDtypeOverridesForColumns,
  toPandasDtype,
  uniqueStrings,
  validatePipeline,
} from 'src/components/Editor/DataManipulation/utils/schemaEditorPipeline';

/**
 * The Schema Editor panel compiles the user's steps into the execution DSL the
 * backend runs. Two properties matter most: the compiled order is fixed by
 * EXECUTION_ORDER rather than the order the user happened to switch steps on,
 * and a step configured with nothing usable compiles to nothing at all rather
 * than to a no-op the backend has to interpret.
 */

function pipelineWith(step, { enabled = true, config = {}, ...flags } = {}) {
  return defaultPipeline().map((entry) => (
    entry.step === step
      ? {
        ...entry, enabled, ...flags, config: { ...entry.config, ...config },
      }
      : entry
  ));
}

function stepEntry(pipeline, step) {
  return pipeline.find((e) => e.step === step);
}

describe('normalizeNull', () => {
  it('turns the empty values a form produces into null', () => {
    expect(normalizeNull('')).toBeNull();
    expect(normalizeNull(undefined)).toBeNull();
  });

  it('leaves real values alone', () => {
    expect(normalizeNull(0)).toBe(0);
    expect(normalizeNull(false)).toBe(false);
    expect(normalizeNull('a')).toBe('a');
  });

  it('reaches into arrays and objects', () => {
    expect(normalizeNull({ a: '', b: ['', 'x'] })).toEqual({ a: null, b: [null, 'x'] });
  });
});

describe('uniqueStrings', () => {
  it('trims, de-duplicates and keeps the order', () => {
    expect(uniqueStrings([' a ', 'b', 'a'])).toEqual(['a', 'b']);
  });

  it('drops blanks and nulls', () => {
    expect(uniqueStrings(['a', '', null, '  ', undefined])).toEqual(['a']);
  });

  it('copes with nothing at all', () => {
    expect(uniqueStrings(null)).toEqual([]);
  });
});

describe('sanitizeColumnName', () => {
  it('accepts an ordinary name, trimmed', () => {
    expect(sanitizeColumnName('  revenue  ')).toBe('revenue');
  });

  it('rejects a blank name', () => {
    expect(sanitizeColumnName('')).toBeNull();
    expect(sanitizeColumnName('   ')).toBeNull();
    expect(sanitizeColumnName(null)).toBeNull();
  });
});

describe('dtype mapping', () => {
  it('maps the UI types onto pandas dtypes', () => {
    expect(toPandasDtype('int')).toBeTruthy();
    expect(toPandasDtype('float')).toBeTruthy();
  });

  it('falls back to string for an unknown UI type', () => {
    expect(toPandasDtype('mystery')).toBe(toPandasDtype('string'));
  });

  it('reads a pandas dtype back into a UI type', () => {
    expect(pandasDtypeToUiType('int64')).toBe('int');
    expect(pandasDtypeToUiType('float64')).toBe('float');
    expect(pandasDtypeToUiType('bool')).toBe('bool');
    expect(pandasDtypeToUiType('datetime64[ns]')).toBe('datetime');
    expect(pandasDtypeToUiType('category')).toBe('categorical');
    expect(pandasDtypeToUiType('object')).toBe('string');
  });

  it('does not mistake a datetime for a plain date', () => {
    expect(pandasDtypeToUiType('datetime64[ns]')).toBe('datetime');
    expect(pandasDtypeToUiType('date')).toBe('date');
  });

  it('treats an unknown dtype as text', () => {
    expect(pandasDtypeToUiType(null)).toBe('string');
    expect(pandasDtypeToUiType('')).toBe('string');
  });
});

describe('buildDtypeColumnMap', () => {
  it('reads a dtype mapping straight off the stats', () => {
    expect(buildDtypeColumnMap({ dtypes: { a: 'int64' } })).toEqual({ a: 'int64' });
  });

  it('accepts the alternative field names', () => {
    expect(buildDtypeColumnMap({ column_dtypes: { a: 'int64' } })).toEqual({ a: 'int64' });
    expect(buildDtypeColumnMap({ dtype_map: { a: 'int64' } })).toEqual({ a: 'int64' });
  });

  it('zips a parallel dtype array against the column names', () => {
    const map = buildDtypeColumnMap({ column_names: ['a', 'b'], dtypes: ['int64', 'object'] });

    expect(map).toEqual({ a: 'int64', b: 'object' });
  });

  it('reports nothing knowable when the arrays do not line up', () => {
    expect(buildDtypeColumnMap({ column_names: ['a'], dtypes: ['int64', 'object'] })).toBeNull();
    expect(buildDtypeColumnMap(null)).toBeNull();
  });
});

describe('syncDtypeOverridesForColumns', () => {
  it('keeps one row per upstream column', () => {
    const rows = syncDtypeOverridesForColumns([], ['a', 'b']);

    expect(rows.map((r) => r.column)).toEqual(['a', 'b']);
  });

  it('keeps a target type the user chose', () => {
    const rows = syncDtypeOverridesForColumns([{ column: 'a', target_type: 'int' }], ['a']);

    expect(rows[0].target_type).toBe('int');
  });

  it('drops a row for a column that is gone', () => {
    const rows = syncDtypeOverridesForColumns([{ column: 'gone', target_type: 'int' }], ['a']);

    expect(rows.map((r) => r.column)).toEqual(['a']);
    expect(rows[0].target_type).toBeNull();
  });

  it('records the current type only when it is known', () => {
    const known = syncDtypeOverridesForColumns([], ['a'], { a: 'int64' });
    const unknown = syncDtypeOverridesForColumns([], ['a']);

    expect(known[0].current_type).toBe('int64');
    expect(unknown).not.toHaveProperty('0.current_type');
  });

  it('counts only the columns the user really re-typed', () => {
    expect(countExplicitDtypeOverrides([
      { column: 'a', target_type: 'int' },
      { column: 'b', target_type: null },
      { column: null, target_type: 'int' },
    ])).toBe(1);
  });
});

describe('defaultPipeline', () => {
  it('lists every step in execution order', () => {
    expect(defaultPipeline().map((s) => s.step)).toEqual([...EXECUTION_ORDER]);
  });

  it('starts with every step switched off', () => {
    expect(defaultPipeline().every((s) => s.enabled === false)).toBe(true);
  });

  it('defaults to strict, so a missing column is reported not ignored', () => {
    expect(defaultPipeline().every((s) => s.strict === true)).toBe(true);
  });

  it('gives the ordering steps a stable sort', () => {
    expect(defaultStepFlags('sort').stable_sort).toBe(true);
    expect(defaultStepFlags('rank').stable_sort).toBe(true);
    expect(defaultStepFlags('drop').stable_sort).toBeUndefined();
  });

  it('hands out a fresh copy each time', () => {
    defaultPipeline()[0].enabled = true;

    expect(defaultPipeline()[0].enabled).toBe(false);
  });
});

describe('mergePipelineFromSaved', () => {
  it('starts from the defaults when nothing was saved', () => {
    expect(mergePipelineFromSaved(null)).toEqual(defaultPipeline());
    expect(mergePipelineFromSaved('nope')).toEqual(defaultPipeline());
  });

  it('restores a saved step', () => {
    const merged = mergePipelineFromSaved([
      { step: 'drop', enabled: true, config: { columns: ['a'] } },
    ]);

    expect(stepEntry(merged, 'drop').enabled).toBe(true);
    expect(stepEntry(merged, 'drop').config.columns).toEqual(['a']);
  });

  it('keeps the full step list in execution order', () => {
    const merged = mergePipelineFromSaved([{ step: 'drop', enabled: true, config: {} }]);

    expect(merged.map((s) => s.step)).toEqual([...EXECUTION_ORDER]);
  });

  it('normalises saved rename rows', () => {
    const merged = mergePipelineFromSaved([
      { step: 'rename', enabled: true, config: { renames: [{ from: 'a', to: 7 }] } },
    ]);

    expect(stepEntry(merged, 'rename').config.renames).toEqual([{ from: 'a', to: '7' }]);
  });

  it('ignores a saved step the editor no longer has', () => {
    const merged = mergePipelineFromSaved([{ step: 'teleport', enabled: true, config: {} }]);

    expect(merged.map((s) => s.step)).toEqual([...EXECUTION_ORDER]);
  });

  it('detaches the result from the saved object', () => {
    const saved = [{ step: 'drop', enabled: true, config: { columns: ['a'] } }];

    mergePipelineFromSaved(saved)[0].config.columns?.push?.('mutated');

    expect(saved[0].config.columns).toEqual(['a']);
  });
});

describe('prunePipelineForColumns', () => {
  it('drops references to columns upstream no longer provides', () => {
    const pipeline = pipelineWith('drop', { config: { columns: ['keep', 'gone'] } });

    const pruned = prunePipelineForColumns(pipeline, ['keep']);

    expect(stepEntry(pruned, 'drop').config.columns).toEqual(['keep']);
  });

  it('drops a rename whose source column is gone', () => {
    const pipeline = pipelineWith('rename', {
      config: { renames: [{ from: 'gone', to: 'x' }, { from: 'keep', to: 'y' }] },
    });

    const pruned = prunePipelineForColumns(pipeline, ['keep']);

    expect(stepEntry(pruned, 'rename').config.renames.map((r) => r.from)).toEqual(['keep']);
  });

  it('leaves a fully valid pipeline alone', () => {
    const pipeline = pipelineWith('drop', { config: { columns: ['keep'] } });

    const pruned = prunePipelineForColumns(pipeline, ['keep']);

    expect(stepEntry(pruned, 'drop').config.columns).toEqual(['keep']);
  });

  it('does not mutate the pipeline it was given', () => {
    const pipeline = pipelineWith('drop', { config: { columns: ['keep', 'gone'] } });

    prunePipelineForColumns(pipeline, ['keep']);

    expect(stepEntry(pipeline, 'drop').config.columns).toEqual(['keep', 'gone']);
  });
});

describe('validatePipeline', () => {
  it('accepts a pipeline with nothing switched on', () => {
    expect(validatePipeline(defaultPipeline())).toBeNull();
  });

  it('refuses a rename with no target name', () => {
    const pipeline = pipelineWith('rename', {
      config: { renames: [{ from: 'a', to: '' }] },
    });

    expect(validatePipeline(pipeline)).toBeTruthy();
  });

  it('refuses two renames onto the same name', () => {
    const pipeline = pipelineWith('rename', {
      config: { renames: [{ from: 'a', to: 'x' }, { from: 'b', to: 'x' }] },
    });

    expect(validatePipeline(pipeline)).toBeTruthy();
  });

  it('ignores a step that is switched off', () => {
    const pipeline = pipelineWith('rename', {
      enabled: false,
      config: { renames: [{ from: 'a', to: '' }] },
    });

    expect(validatePipeline(pipeline)).toBeNull();
  });

  it('reports one problem at a time', () => {
    const pipeline = pipelineWith('rename', {
      config: { renames: [{ from: 'a', to: '' }, { from: 'b', to: '' }] },
    });

    expect(typeof validatePipeline(pipeline)).toBe('string');
  });
});

describe('compilePipelineForBackend', () => {
  it('compiles nothing when no step is switched on', () => {
    expect(compilePipelineForBackend(defaultPipeline())).toEqual([]);
  });

  it('compiles a drop step into its operation', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('drop', { config: { columns: ['a', 'b'] } }),
    );

    expect(compiled).toEqual([{ op: 'drop', columns: ['a', 'b'], strict: true }]);
  });

  it('compiles a rename into a mapping', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('rename', { config: { renames: [{ from: 'a', to: 'b' }] } }),
    );

    expect(compiled[0]).toMatchObject({ op: 'rename', mapping: { a: 'b' } });
  });

  it('skips a rename row with no source or target', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('rename', {
        config: { renames: [{ from: 'a', to: 'b' }, { from: '', to: 'c' }, { from: 'd', to: '' }] },
      }),
    );

    expect(compiled[0].mapping).toEqual({ a: 'b' });
  });

  it('compiles a step with nothing usable to nothing at all', () => {
    /** An enabled but empty step must not reach the backend as a no-op. */
    expect(compilePipelineForBackend(pipelineWith('drop', { config: { columns: [] } })))
      .toEqual([]);
    expect(compilePipelineForBackend(pipelineWith('rename', { config: { renames: [] } })))
      .toEqual([]);
  });

  it('carries the strict flag through', () => {
    const strict = compilePipelineForBackend(
      pipelineWith('drop', { config: { columns: ['a'] }, strict: true }),
    );
    const lenient = compilePipelineForBackend(
      pipelineWith('drop', { config: { columns: ['a'] }, strict: false }),
    );

    expect(strict[0].strict).toBe(true);
    expect(lenient[0].strict).toBe(false);
  });

  it('compiles a cast that keeps going past a value it cannot convert', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('dtypes', {
        config: { overrides: [{ column: 'a', target_type: 'int' }] },
      }),
    );

    expect(compiled[0]).toMatchObject({
      op: 'cast',
      strict: false,
      force_conversion: true,
      invalid_conversion: 'null',
    });
    expect(compiled[0].dtypes[0]).toMatchObject({ column: 'a', ui_type: 'int' });
  });

  it('ignores a dtype row the user never re-typed', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('dtypes', {
        config: { overrides: [{ column: 'a', target_type: null }] },
      }),
    );

    expect(compiled).toEqual([]);
  });

  it('emits the steps in execution order, not the order they were enabled', () => {
    /** The panel lets steps be switched on in any order; the meaning of the
     * pipeline depends on running them in a fixed one. */
    const pipeline = defaultPipeline().map((entry) => {
      if (entry.step === 'drop') {
        return { ...entry, enabled: true, config: { columns: ['a'] } };
      }
      if (entry.step === 'rename') {
        return { ...entry, enabled: true, config: { renames: [{ from: 'b', to: 'c' }] } };
      }
      return entry;
    }).reverse();

    const ops = compilePipelineForBackend(pipeline).map((o) => o.op);
    const expected = EXECUTION_ORDER.filter((s) => ['drop', 'rename'].includes(s))
      .map((s) => (s === 'dtypes' ? 'cast' : s));

    expect(ops).toEqual(expected);
  });
});

describe('buildBackendPayload', () => {
  it('sends the node id and the schema version', () => {
    const payload = buildBackendPayload(defaultPipeline(), 42);

    expect(payload.node_item_id).toBe(42);
    expect(payload.schema_version).toBe(SCHEMA_VERSION);
    expect(payload.metadata.schema_version).toBe(SCHEMA_VERSION);
  });

  it('sends both the UI pipeline and the compiled operations', () => {
    const payload = buildBackendPayload(pipelineWith('drop', { config: { columns: ['a'] } }), 1);

    expect(payload.schema_pipeline.map((s) => s.step)).toEqual([...EXECUTION_ORDER]);
    expect(payload.compiled).toEqual([{ op: 'drop', columns: ['a'], strict: true }]);
  });

  it('counts the compiled steps, not the configured ones', () => {
    const payload = buildBackendPayload(pipelineWith('drop', { config: { columns: ['a'] } }), 1);

    expect(payload.metadata.step_count).toBe(1);
  });

  it('records the execution order the backend should apply', () => {
    expect(buildBackendPayload(defaultPipeline(), 1).metadata.execution_order)
      .toEqual([...EXECUTION_ORDER]);
  });

  it('normalises empty strings to null on the way out', () => {
    const payload = buildBackendPayload(pipelineWith('rename', { config: { renames: [{ from: 'a', to: '' }] } }), 1);

    expect(stepEntry(payload.schema_pipeline, 'rename').config.renames[0].to).toBeNull();
  });

  it('does not mutate the panel pipeline', () => {
    const pipeline = pipelineWith('rename', { config: { renames: [{ from: 'a', to: '' }] } });

    buildBackendPayload(pipeline, 1);

    expect(stepEntry(pipeline, 'rename').config.renames[0].to).toBe('');
  });

  it('survives being posted and read back', () => {
    const pipeline = pipelineWith('drop', { config: { columns: ['a'] } });

    const reloaded = mergePipelineFromSaved(buildBackendPayload(pipeline, 1).schema_pipeline);

    expect(stepEntry(reloaded, 'drop').enabled).toBe(true);
    expect(stepEntry(reloaded, 'drop').config.columns).toEqual(['a']);
  });
});

describe('keep mode and column tracking', () => {
  const upstream = ['a', 'b', 'c'];
  const rename = { renames: [{ from: 'a', to: 'A' }] };

  function renameAndKeep(columns) {
    return pipelineWith('drop', { config: { mode: 'keep', columns } }).map((e) => (
      e.step === 'rename' ? { ...e, enabled: true, config: rename } : e
    ));
  }

  it('compiles keep mode into the operation', () => {
    const compiled = compilePipelineForBackend(
      pipelineWith('drop', { config: { mode: 'keep', columns: ['a'] } }),
    );

    expect(compiled).toEqual([{
      op: 'drop', columns: ['a'], strict: true, mode: 'keep',
    }]);
  });

  it('restores the mode, treating a step saved without one as drop', () => {
    const load = (config) => stepEntry(
      mergePipelineFromSaved([{ step: 'drop', enabled: true, config }]),
      'drop',
    ).config.mode;

    expect(load({ mode: 'keep', columns: ['a'] })).toBe('keep');
    expect(load({ columns: ['a'] })).toBe('drop');
  });

  it('asks for a column to keep when none is selected', () => {
    expect(validatePipeline(pipelineWith('drop', { config: { mode: 'keep', columns: [] } })))
      .toMatch(/keep/i);
  });

  it('lists the renamed names, leaving a colliding rename alone', () => {
    expect(columnsAfterRename(renameAndKeep([]), upstream)).toEqual(['A', 'b', 'c']);
    const colliding = pipelineWith('rename', { config: { renames: [{ from: 'a', to: 'b' }] } });
    expect(columnsAfterRename(colliding, upstream)).toEqual(upstream);
  });

  it('keeps a selection of a renamed column when the panel reloads', () => {
    const pruned = prunePipelineForColumns(renameAndKeep(['A']), upstream);

    expect(stepEntry(pruned, 'drop').config.columns).toEqual(['A']);
  });

  it('limits reorder to the columns that remain', () => {
    const pruned = prunePipelineForColumns(renameAndKeep(['c', 'A']), upstream);

    expect(stepEntry(pruned, 'reorder').config.column_order).toEqual(['A', 'c']);
    expect(columnsBeforeReorder(pruned, upstream)).toEqual(['A', 'c']);
  });

  it('puts a restored column back where the table has it', () => {
    const pipeline = pipelineWith('reorder', { config: { column_order: ['a', 'c'] } });

    syncColumnReferences(pipeline, upstream);

    expect(stepEntry(pipeline, 'reorder').config.column_order).toEqual(upstream);
  });

  it('carries selections across a rename', () => {
    const pipeline = pipelineWith('drop', { config: { columns: ['a'] } });

    followRenames(pipeline, upstream, ['A', 'b', 'c']);

    expect(stepEntry(pipeline, 'drop').config.columns).toEqual(['A']);
  });
});

describe('add rows', () => {
  const rows = [{ a: '1', b: '' }, { a: ' ', b: null }];

  it('compiles only the typed values', () => {
    const compiled = compilePipelineForBackend(pipelineWith('add_rows', { config: { rows } }));

    expect(compiled).toEqual([{ op: 'add_rows', rows: [{ a: '1' }], strict: true }]);
  });

  it('asks for a value when every row is blank', () => {
    const pipeline = pipelineWith('add_rows', { config: { rows: [{}] } });

    expect(validatePipeline(pipeline)).toMatch(/add rows/i);
  });

  it('survives being posted and read back', () => {
    const pipeline = pipelineWith('add_rows', { config: { rows: [{ a: '1' }] } });

    const reloaded = mergePipelineFromSaved(buildBackendPayload(pipeline, 1).schema_pipeline);

    expect(stepEntry(reloaded, 'add_rows').config.rows).toEqual([{ a: '1' }]);
  });

  it('names typed columns the input no longer has, without discarding them', () => {
    const pipeline = pipelineWith('add_rows', { config: { rows: [{ a: '1', gone: '2' }] } });

    const pruned = prunePipelineForColumns(pipeline, ['a']);

    expect(stepEntry(pruned, 'add_rows').config.rows).toEqual([{ a: '1', gone: '2' }]);
    expect(staleRowColumns(stepEntry(pruned, 'add_rows').config.rows, ['a'])).toEqual(['gone']);
  });
});
