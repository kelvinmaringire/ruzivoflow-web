import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import FeatureSelect from 'src/components/Editor/MachineLearning/FeatureSelect.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Feature Selection panel. It writes no data — its whole output is the
 * modeling schema that Preprocess and Train read, so what it puts in formData
 * is the thing worth testing.
 *
 * Two behaviours carry the risk. The column pickers have to stay mutually
 * exclusive: a column chosen as the target or the ID must not still be
 * offerable as a feature, because the backend would then train on the answer.
 * And a saved schema has to survive the upstream node changing shape — a
 * re-run that renames or drops columns must not leave the panel pointing at
 * names that no longer exist.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 42;
const COLUMNS = ['customer_id', 'region', 'plan_tier', 'revenue', 'churned'];

function sourceNode({ columns = COLUMNS, rows = 100, extra = {} } = {}) {
  return {
    id: 1,
    html_id: 'split1',
    name: 'Split Data',
    workflow: 1,
    response_data: {
      stats: { rows, columns: columns.length, column_names: columns },
      ...extra,
    },
  };
}

function mountPanel({
  source = sourceNode(),
  formData = {},
  responseData = {},
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'featureselect1',
      workflow: 1,
      name: 'Feature Selection',
      formData,
      response_data: responseData,
    },
    ...(source ? [source] : []),
  ];
  store.connections = source
    ? [{
      id: 1, workflow: 1, sourceId: source.html_id, targetId: 'featureselect1',
    }]
    : [];

  const wrapper = mount(FeatureSelect, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  return { wrapper, store };
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('reading the upstream node', () => {
  it('takes its column list from the connected source', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.availableColumns).toEqual(COLUMNS);
  });

  it('has nothing to offer when nothing is connected', () => {
    const { wrapper } = mountPanel({ source: null });

    expect(wrapper.vm.availableColumns).toEqual([]);
    expect(wrapper.vm.hasUpstreamData).toBe(false);
  });

  it('counts a parquet-only response as usable input', () => {
    /** A source that ran but reported no stats still has data to configure
     * against once the panel reloads. */
    const source = sourceNode({ columns: [], extra: { parquet_file_id: 7 } });
    source.response_data.stats = null;
    const { wrapper } = mountPanel({ source });

    expect(wrapper.vm.hasUpstreamData).toBe(true);
  });

  it('does not treat an unrun source as usable input', () => {
    const source = sourceNode();
    source.response_data = null;
    const { wrapper } = mountPanel({ source });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
  });

  it('summarises the upstream shape', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamStatsSummary).toBe('100 rows · 5 columns');
  });

  it('says nothing about a source with no stats', () => {
    const source = sourceNode();
    source.response_data.stats = null;
    const { wrapper } = mountPanel({ source });

    expect(wrapper.vm.upstreamStatsSummary).toBe('');
  });

  it('ignores a connection pointing at a different node', () => {
    const { wrapper, store } = mountPanel();
    store.connections = [{
      id: 1, workflow: 1, sourceId: 'split1', targetId: 'someothernode',
    }];

    expect(wrapper.vm.sourceNodeItem).toBeNull();
    expect(wrapper.vm.availableColumns).toEqual([]);
  });
});

describe('keeping the column pickers mutually exclusive', () => {
  it('offers every column as a target', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.columnOptions.map((o) => o.value)).toEqual(COLUMNS);
  });

  it('will not offer the target or the ID as an ignored column', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = 'churned';
    wrapper.vm.idColumn = 'customer_id';

    expect(wrapper.vm.excludeColumnOptions.map((o) => o.value))
      .toEqual(['region', 'plan_tier', 'revenue']);
  });

  it('will not offer the target as a feature', () => {
    /** Training on the target is the failure this prevents. */
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = 'churned';

    expect(wrapper.vm.featureColumnOptions.map((o) => o.value)).not.toContain('churned');
  });

  it('will not offer the ID or an ignored column as a feature', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = 'churned';
    wrapper.vm.idColumn = 'customer_id';
    wrapper.vm.excludeColumns = ['plan_tier'];

    expect(wrapper.vm.featureColumnOptions.map((o) => o.value)).toEqual(['region', 'revenue']);
  });
});

describe('the run button', () => {
  it('stays disabled until a target is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.canRun).toBe(false);

    wrapper.vm.targetColumn = 'churned';
    expect(wrapper.vm.canRun).toBe(true);
  });

  it('saves the schema through the store', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockResolvedValue({});
    wrapper.vm.targetColumn = 'churned';

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
    expect(wrapper.vm.running).toBe(false);
  });

  it('stops running even when the save fails', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockRejectedValue(new Error('boom'));
    wrapper.vm.targetColumn = 'churned';

    await wrapper.vm.handleRun();

    expect(wrapper.vm.running).toBe(false);
  });
});

describe('the payload sent to the backend', () => {
  function payloadFor(setup) {
    const { wrapper } = mountPanel();
    setup(wrapper.vm);
    return wrapper.vm.buildFormData();
  }

  it('always carries the node, target, and task type', () => {
    const payload = payloadFor((vm) => {
      vm.targetColumn = 'churned';
      vm.taskType = 'classification';
    });

    expect(payload.node_item_id).toBe(NODE_ITEM_ID);
    expect(payload.target_column).toBe('churned');
    expect(payload.task_type).toBe('classification');
  });

  it('attaches the upstream response so the backend can find the parquet', () => {
    const payload = payloadFor((vm) => { vm.targetColumn = 'churned'; });

    expect(payload.input_data.stats.column_names).toEqual(COLUMNS);
  });

  it('leaves the optional keys out rather than sending them empty', () => {
    /** The backend reads a present-but-empty feature_columns as "auto
     * detect", but omitting it says the same thing more plainly. */
    const payload = payloadFor((vm) => { vm.targetColumn = 'churned'; });

    expect(payload).not.toHaveProperty('id_column');
    expect(payload).not.toHaveProperty('exclude_columns');
    expect(payload).not.toHaveProperty('feature_columns');
  });

  it('includes the optional keys once they are set', () => {
    const payload = payloadFor((vm) => {
      vm.targetColumn = 'churned';
      vm.idColumn = 'customer_id';
      vm.excludeColumns = ['plan_tier'];
      vm.featureColumns = ['region', 'revenue'];
    });

    expect(payload.id_column).toBe('customer_id');
    expect(payload.exclude_columns).toEqual(['plan_tier']);
    expect(payload.feature_columns).toEqual(['region', 'revenue']);
  });

  it('copies the arrays so later edits do not rewrite a saved payload', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = 'churned';
    wrapper.vm.featureColumns = ['region'];

    const payload = wrapper.vm.buildFormData();
    wrapper.vm.featureColumns.push('revenue');

    expect(payload.feature_columns).toEqual(['region']);
  });
});

describe('restoring a saved schema', () => {
  it('reads the snake_case keys back onto the pickers', () => {
    const { wrapper } = mountPanel({
      formData: {
        target_column: 'churned',
        id_column: 'customer_id',
        exclude_columns: ['plan_tier'],
        feature_columns: ['region', 'revenue'],
        task_type: 'classification',
      },
    });

    expect(wrapper.vm.targetColumn).toBe('churned');
    expect(wrapper.vm.idColumn).toBe('customer_id');
    expect(wrapper.vm.excludeColumns).toEqual(['plan_tier']);
    expect(wrapper.vm.featureColumns).toEqual(['region', 'revenue']);
    expect(wrapper.vm.taskType).toBe('classification');
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        targetColumn: 'churned',
        idColumn: 'customer_id',
        excludeColumns: ['plan_tier'],
        featureColumns: ['region'],
        taskType: 'regression',
      },
    });

    expect(wrapper.vm.targetColumn).toBe('churned');
    expect(wrapper.vm.idColumn).toBe('customer_id');
    expect(wrapper.vm.excludeColumns).toEqual(['plan_tier']);
    expect(wrapper.vm.taskType).toBe('regression');
  });

  it('accepts ignored_columns as a spelling of exclude_columns', () => {
    const { wrapper } = mountPanel({
      formData: { target_column: 'churned', ignored_columns: ['plan_tier'] },
    });

    expect(wrapper.vm.excludeColumns).toEqual(['plan_tier']);
  });

  it('accepts a comma-separated string where a list was expected', () => {
    /** AI-created nodes fill these in from a schema and can send a string. */
    const { wrapper } = mountPanel({
      formData: { target_column: 'churned', exclude_columns: 'plan_tier, region' },
    });

    expect(wrapper.vm.excludeColumns).toEqual(['plan_tier', 'region']);
  });

  it('drops saved columns the upstream node no longer produces', () => {
    const { wrapper } = mountPanel({
      formData: {
        target_column: 'ghost',
        id_column: 'ghost',
        exclude_columns: ['plan_tier', 'ghost'],
        feature_columns: ['region', 'ghost'],
      },
    });

    expect(wrapper.vm.targetColumn).toBeNull();
    expect(wrapper.vm.idColumn).toBeNull();
    expect(wrapper.vm.excludeColumns).toEqual(['plan_tier']);
    expect(wrapper.vm.featureColumns).toEqual(['region']);
  });

  it('falls back to auto for a task type it does not offer', () => {
    const { wrapper } = mountPanel({
      formData: { target_column: 'churned', task_type: 'ranking' },
    });

    expect(wrapper.vm.taskType).toBe('auto');
  });

  it('starts blank when nothing was saved', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.targetColumn).toBeNull();
    expect(wrapper.vm.idColumn).toBeNull();
    expect(wrapper.vm.excludeColumns).toEqual([]);
    expect(wrapper.vm.featureColumns).toEqual([]);
    expect(wrapper.vm.taskType).toBe('auto');
  });
});

describe('surviving an upstream change', () => {
  it('clears a target the source stopped producing', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.targetColumn = 'churned';
    wrapper.vm.idColumn = 'customer_id';
    await nextTick();

    store.node_items[1].response_data.stats.column_names = ['region', 'revenue'];
    await nextTick();

    expect(wrapper.vm.targetColumn).toBeNull();
    expect(wrapper.vm.idColumn).toBeNull();
  });

  it('prunes a saved selection down to what still exists', async () => {
    const { wrapper, store } = mountPanel({
      formData: {
        target_column: 'churned',
        exclude_columns: ['plan_tier', 'region'],
        feature_columns: ['revenue', 'region'],
      },
    });

    store.node_items[1].response_data.stats.column_names = ['region', 'churned'];
    await nextTick();

    expect(wrapper.vm.excludeColumns).toEqual(['region']);
    expect(wrapper.vm.featureColumns).toEqual(['region']);
  });

  it('re-derives the multi-selects from the saved schema, dropping unsaved edits', async () => {
    /** An upstream change re-runs the restore, so picks made since the last
     * Apply go back to what formData holds rather than being pruned in
     * place. */
    const { wrapper, store } = mountPanel({
      formData: { target_column: 'churned', feature_columns: ['revenue'] },
    });
    wrapper.vm.featureColumns = ['revenue', 'region'];
    await nextTick();

    store.node_items[1].response_data.stats.column_names = [...COLUMNS, 'extra'];
    await nextTick();

    expect(wrapper.vm.featureColumns).toEqual(['revenue']);
  });

  it('keeps a selection the source still produces', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.targetColumn = 'churned';
    await nextTick();

    store.node_items[1].response_data.stats.column_names = ['region', 'churned'];
    await nextTick();

    expect(wrapper.vm.targetColumn).toBe('churned');
  });
});

describe('normalising what the multi-selects hand back', () => {
  it('passes a list through', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeMultiSelect(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('wraps a bare value', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeMultiSelect('a')).toEqual(['a']);
  });

  it('turns a cleared select into an empty list, not a null', () => {
    /** q-select with `clearable` emits null; the payload builder checks
     * `.length` on these. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeMultiSelect(null)).toEqual([]);
    expect(wrapper.vm.normalizeMultiSelect(undefined)).toEqual([]);
  });
});

describe('the schema summary', () => {
  const ML_CONFIG = {
    target_column: 'churned',
    task_type: 'classification',
    selected_features: ['region', 'revenue'],
    passthrough_columns: ['customer_id'],
    n_selected: 2,
    n_candidates: 4,
    status: 'complete',
  };

  it('reads the ml_config off the run output', () => {
    const { wrapper } = mountPanel({ responseData: { ml_config: ML_CONFIG } });

    expect(wrapper.vm.mlConfig.target_column).toBe('churned');
    expect(wrapper.vm.mlConfig.n_selected).toBe(2);
  });

  it('parses a response that arrived as a JSON string', () => {
    const { wrapper } = mountPanel({
      responseData: JSON.stringify({ ml_config: ML_CONFIG }),
    });

    expect(wrapper.vm.mlConfig.task_type).toBe('classification');
  });

  it('does not blow up on a response that is not valid JSON', () => {
    const { wrapper } = mountPanel({ responseData: '{not json' });

    expect(wrapper.vm.outputResponseData).toBeNull();
    expect(wrapper.vm.mlConfig).toBeNull();
  });

  it('prompts for a target until a schema exists', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.resultPlaceholderMessage).toContain('Set a target column');
  });

  it('drops the prompt once a schema comes back', () => {
    const { wrapper } = mountPanel({ responseData: { ml_config: ML_CONFIG } });

    expect(wrapper.vm.resultPlaceholderMessage).toBe('');
  });

  it('drops the prompt while a run is in flight', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.running = true;

    expect(wrapper.vm.resultPlaceholderMessage).toBe('');
  });
});

describe('clearing the panel', () => {
  it('puts every picker back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        target_column: 'churned',
        id_column: 'customer_id',
        exclude_columns: ['plan_tier'],
        feature_columns: ['region'],
        task_type: 'classification',
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.targetColumn).toBeNull();
    expect(wrapper.vm.idColumn).toBeNull();
    expect(wrapper.vm.excludeColumns).toEqual([]);
    expect(wrapper.vm.featureColumns).toEqual([]);
    expect(wrapper.vm.taskType).toBe('auto');
  });

  it('writes the cleared state back to formData', () => {
    const { wrapper, store } = mountPanel({
      formData: { target_column: 'churned' },
    });

    wrapper.vm.clearConfiguration();

    expect(store.node_items[0].formData.target_column).toBeNull();
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { target_column: 'churned' } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.targetColumn).toBe('churned');
  });
});
