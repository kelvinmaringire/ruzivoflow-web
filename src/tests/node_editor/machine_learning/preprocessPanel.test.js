import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import Preprocess from 'src/components/Editor/MachineLearning/Preprocess.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Preprocess panel. Unlike the other ML nodes it configures nothing about
 * the schema itself — target, task type, and feature list all come from a
 * Feature Selection node that may be several hops upstream, so the panel has
 * to walk the connection graph to find them and refuse to run without them.
 *
 * The categorical encoder map is the fiddly part. It is keyed by column, and
 * the set of categorical columns is derived from upstream dtypes that may not
 * have arrived yet. Leaving a stale key in the map sends the backend an
 * encoder for a column that no longer exists; dropping a key the user set
 * silently reverts their choice to the default.
 */

const notify = vi.hoisted(() => vi.fn());

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 42;
const COLUMNS = ['customer_id', 'region', 'plan_tier', 'revenue', 'seats', 'churned'];
const DTYPES = {
  customer_id: 'int64',
  region: 'object',
  plan_tier: 'object',
  revenue: 'float64',
  seats: 'int64',
  churned: 'int64',
};

const ML_CONFIG = {
  target_column: 'churned',
  task_type: 'classification',
  selected_features: ['region', 'plan_tier', 'revenue', 'seats'],
  passthrough_columns: ['customer_id'],
  status: 'complete',
};

/** A Feature Selection node as the editor store holds it. */
function schemaNode({ htmlId = 'featureselect1', mlConfig = ML_CONFIG, dtypes = DTYPES } = {}) {
  return {
    id: 1,
    html_id: htmlId,
    name: 'Feature Selection',
    workflow: 1,
    response_data: {
      parquet_file_id: 11,
      stats: {
        rows: 400, columns: COLUMNS.length, column_names: COLUMNS, dtypes,
      },
      ...(mlConfig ? { ml_config: mlConfig } : {}),
    },
  };
}

/** A node that carries data but no schema — e.g. a Cleaning step sitting
 * between Feature Selection and Preprocess. */
function relayNode({ htmlId = 'clean1', dtypes = DTYPES } = {}) {
  return {
    id: 2,
    html_id: htmlId,
    name: 'Cleaning',
    workflow: 1,
    response_data: {
      parquet_file_id: 12,
      stats: {
        rows: 400, columns: COLUMNS.length, column_names: COLUMNS, dtypes,
      },
    },
  };
}

function mountPanel({
  nodes = [schemaNode()],
  connections,
  formData = {},
  responseData = {},
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'preprocess1',
      workflow: 1,
      name: 'Preprocess',
      formData,
      response_data: responseData,
    },
    ...nodes,
  ];
  // By default chain the given nodes: nodes[0] -> ... -> preprocess1.
  store.connections = connections ?? nodes.map((node, index) => ({
    id: index + 1,
    workflow: 1,
    sourceId: node.html_id,
    targetId: nodes[index + 1]?.html_id ?? 'preprocess1',
  }));
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});

  const wrapper = mount(Preprocess, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  return { wrapper, store };
}

beforeEach(() => {
  setActivePinia(createPinia());
  notify.mockClear();
});

describe('finding the modeling schema upstream', () => {
  it('reads it off the node directly connected', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamTarget).toBe('churned');
    expect(wrapper.vm.upstreamTaskType).toBe('classification');
    expect(wrapper.vm.upstreamSelectedFeatures)
      .toEqual(['region', 'plan_tier', 'revenue', 'seats']);
    expect(wrapper.vm.upstreamPassthroughColumns).toEqual(['customer_id']);
  });

  it('walks past a node that carries data but no schema', () => {
    /** A Cleaning step between Feature Selection and Preprocess passes the
     * parquet along without an ml_config of its own. */
    const { wrapper } = mountPanel({ nodes: [schemaNode(), relayNode()] });

    expect(wrapper.vm.upstreamTarget).toBe('churned');
    expect(wrapper.vm.hasUpstreamMlConfig).toBe(true);
  });

  it('stops at the nearest schema rather than the furthest', () => {
    const far = schemaNode({
      htmlId: 'featureselect0',
      mlConfig: { ...ML_CONFIG, target_column: 'stale' },
    });
    const near = schemaNode({
      htmlId: 'featureselect1',
      mlConfig: { ...ML_CONFIG, target_column: 'churned' },
    });
    near.id = 3;
    const { wrapper } = mountPanel({ nodes: [far, near] });

    expect(wrapper.vm.upstreamTarget).toBe('churned');
  });

  it('ignores an ml_config with no target on it', () => {
    /** A half-filled config from a node that echoed the key must not stop
     * the walk. */
    const partial = schemaNode({ htmlId: 'other1', mlConfig: { task_type: 'classification' } });
    partial.id = 4;
    const { wrapper } = mountPanel({ nodes: [schemaNode(), partial] });

    expect(wrapper.vm.upstreamTarget).toBe('churned');
  });

  it('reports nothing found when no upstream node has a schema', () => {
    const { wrapper } = mountPanel({ nodes: [relayNode()] });

    expect(wrapper.vm.upstreamMlConfig).toEqual({});
    expect(wrapper.vm.upstreamTarget).toBeNull();
    expect(wrapper.vm.hasUpstreamMlConfig).toBe(false);
  });

  it('does not loop forever on a cyclic connection graph', () => {
    const a = relayNode({ htmlId: 'a1' });
    const b = relayNode({ htmlId: 'b1' });
    b.id = 5;
    const { wrapper } = mountPanel({
      nodes: [a, b],
      connections: [
        {
          id: 1, workflow: 1, sourceId: 'b1', targetId: 'preprocess1',
        },
        {
          id: 2, workflow: 1, sourceId: 'a1', targetId: 'b1',
        },
        {
          id: 3, workflow: 1, sourceId: 'b1', targetId: 'a1',
        },
      ],
    });

    expect(wrapper.vm.upstreamMlConfig).toEqual({});
  });

  it('reports nothing when nothing is connected', () => {
    const { wrapper } = mountPanel({ nodes: [], connections: [] });

    expect(wrapper.vm.upstreamMlConfig).toEqual({});
    expect(wrapper.vm.hasUpstreamData).toBe(false);
  });
});

describe('deciding what can run', () => {
  it('runs once the schema and the data are both there', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.canRun).toBe(true);
  });

  it('refuses without a schema upstream', () => {
    const { wrapper } = mountPanel({ nodes: [relayNode()] });

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses when the schema selected no features', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ mlConfig: { ...ML_CONFIG, selected_features: [] } })],
    });

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses when the task type was left unresolved', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ mlConfig: { ...ML_CONFIG, task_type: null } })],
    });

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses when the upstream node has not run', () => {
    const node = schemaNode();
    node.response_data = null;
    const { wrapper } = mountPanel({ nodes: [node] });

    expect(wrapper.vm.canRun).toBe(false);
  });
});

describe('working out which features are categorical', () => {
  it('picks the non-numeric schema features from the upstream dtypes', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.categoricalFeatureColumns).toEqual(['region', 'plan_tier']);
    expect(wrapper.vm.hasCategoricalFeatureColumns).toBe(true);
  });

  it('never counts the target as a feature', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({
        mlConfig: { ...ML_CONFIG, selected_features: ['region', 'churned'] },
      })],
    });

    expect(wrapper.vm.activeSchemaFeatures).toEqual(['region']);
  });

  it('treats a category dtype as categorical', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ dtypes: { ...DTYPES, seats: 'category' } })],
    });

    expect(wrapper.vm.categoricalFeatureColumns).toContain('seats');
  });

  it('treats a boolean column as categorical', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ dtypes: { ...DTYPES, seats: 'bool' } })],
    });

    expect(wrapper.vm.categoricalFeatureColumns).toContain('seats');
  });

  it('falls back to what the last run reported when dtypes are missing', () => {
    /** Not every upstream node emits dtypes; the fitted config already
     * names the columns it encoded. */
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ dtypes: null })],
      responseData: {
        preprocess_config: {
          status: 'complete',
          categorical_columns: ['region', 'plan_tier', 'gone'],
        },
      },
    });

    expect(wrapper.vm.categoricalFeatureColumns).toEqual(['region', 'plan_tier']);
  });

  it('claims nothing is categorical when it has nothing to go on', () => {
    const { wrapper } = mountPanel({ nodes: [schemaNode({ dtypes: null })] });

    expect(wrapper.vm.categoricalFeatureColumns).toEqual([]);
    expect(wrapper.vm.hasCategoricalFeatureColumns).toBe(false);
  });

  it('counts the categorical columns in the section label', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.categoricalEncodersExpansionLabel).toBe('Categorical encoders (2)');
  });

  it('drops the count when there are none', () => {
    const { wrapper } = mountPanel({ nodes: [schemaNode({ dtypes: null })] });

    expect(wrapper.vm.categoricalEncodersExpansionLabel).toBe('Categorical encoders');
  });

  it('shows the dtype next to each column', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatColumnDtype('region')).toBe('object (string)');
    expect(wrapper.vm.formatColumnDtype('revenue')).toBe('float64 (float)');
  });

  it('says the dtype is unknown rather than guessing', () => {
    const { wrapper } = mountPanel({ nodes: [schemaNode({ dtypes: null })] });

    expect(wrapper.vm.formatColumnDtype('region')).toContain('run upstream step');
  });
});

describe('the per-column encoder map', () => {
  it('gives every categorical column the default encoder', async () => {
    const { wrapper } = mountPanel();
    await nextTick();

    expect(wrapper.vm.categoricalEncoders).toEqual({ region: 'none', plan_tier: 'none' });
  });

  it('lets a single column be overridden', () => {
    const { wrapper } = mountPanel();

    wrapper.vm.setCategoricalEncoder('region', 'label');

    expect(wrapper.vm.categoricalEncoders.region).toBe('label');
    expect(wrapper.vm.categoricalEncoders.plan_tier).toBe('none');
  });

  it('falls back to the default for an encoder it does not offer', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.categoricalEncoder = 'onehot';

    wrapper.vm.setCategoricalEncoder('region', 'target_encoding');

    expect(wrapper.vm.categoricalEncoders.region).toBe('onehot');
  });

  it('forgets a column the schema stopped selecting', async () => {
    /** A stale key would send the backend an encoder for a column that is
     * no longer a feature. */
    const { wrapper, store } = mountPanel();
    await nextTick();
    expect(wrapper.vm.categoricalEncoders).toHaveProperty('plan_tier');

    store.node_items[1].response_data.ml_config = {
      ...ML_CONFIG,
      selected_features: ['region', 'revenue'],
    };
    await nextTick();

    expect(wrapper.vm.categoricalEncoders).toEqual({ region: 'none' });
  });

  it('keeps an override when an unrelated column appears', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.setCategoricalEncoder('region', 'label');
    await nextTick();

    store.node_items[1].response_data.stats.dtypes = { ...DTYPES, seats: 'object' };
    await nextTick();

    expect(wrapper.vm.categoricalEncoders.region).toBe('label');
    expect(wrapper.vm.categoricalEncoders.seats).toBe('none');
  });
});

describe('the score function', () => {
  it('offers only the classification scorers for a classification task', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.scoreFuncOptions.map((o) => o.value))
      .toEqual(['f_classif', 'mutual_info_classif']);
  });

  it('offers only the regression scorers for a regression task', () => {
    const { wrapper } = mountPanel({
      nodes: [schemaNode({ mlConfig: { ...ML_CONFIG, task_type: 'regression' } })],
    });

    expect(wrapper.vm.scoreFuncOptions.map((o) => o.value))
      .toEqual(['f_regression', 'mutual_info_regression']);
  });

  it('offers everything while the task type is unknown', () => {
    const { wrapper } = mountPanel({ nodes: [relayNode()] });

    expect(wrapper.vm.scoreFuncOptions).toHaveLength(4);
  });

  it('clears a scorer the task type no longer allows', async () => {
    /** Sending f_classif for a regression task is rejected by the backend
     * (see _resolve_score_func in preprocess.py). */
    const { wrapper, store } = mountPanel();
    wrapper.vm.scoreFunc = 'f_classif';
    await nextTick();

    store.node_items[1].response_data.ml_config = { ...ML_CONFIG, task_type: 'regression' };
    await nextTick();

    expect(wrapper.vm.scoreFunc).toBeNull();
  });

  it('keeps a scorer the new task type still allows', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.scoreFunc = 'f_classif';
    await nextTick();

    store.node_items[1].response_data.ml_config = { ...ML_CONFIG, selected_features: ['region'] };
    await nextTick();

    expect(wrapper.vm.scoreFunc).toBe('f_classif');
  });

  it('only asks for a seed when the scorer is random', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.scoreFuncUsesRandomState).toBe(false);

    wrapper.vm.scoreFunc = 'f_classif';
    expect(wrapper.vm.scoreFuncUsesRandomState).toBe(false);

    wrapper.vm.scoreFunc = 'mutual_info_classif';
    expect(wrapper.vm.scoreFuncUsesRandomState).toBe(true);
  });
});

describe('guards before a run is sent', () => {
  it('refuses a k below one', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.selectionMethod = 'select_k_best';
    wrapper.vm.k = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'k must be at least 1' }),
    );
  });

  it('ignores k when no selection is running', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.k = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });

  it('refuses a negative variance threshold', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.dropConstant = true;
    wrapper.vm.varianceThreshold = -1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('non-negative') }),
    );
  });

  it('ignores the threshold when constant removal is off', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.dropConstant = false;
    wrapper.vm.varianceThreshold = -1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });

  it('reports success and stops running', async () => {
    const { wrapper } = mountPanel();

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Preprocessing completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('stops running when the fit fails', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockRejectedValue(new Error('boom'));

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'negative' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });
});

describe('the payload sent to the backend', () => {
  it('always carries the transform settings', () => {
    const { wrapper } = mountPanel({ formData: null });
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      numeric_scaler: 'none',
      categorical_encoder: 'none',
      encode_target: true,
      drop_constant: false,
      variance_threshold: 0,
      selection_method: 'none',
    });
  });

  it('sends no schema of its own', () => {
    /** Target, task type, and features are read from upstream ml_config on
     * the backend; duplicating them here would let the two disagree. */
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).not.toHaveProperty('target_column');
    expect(payload).not.toHaveProperty('task_type');
    expect(payload).not.toHaveProperty('selected_features');
  });

  it('sends k only for select k best', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.selectionMethod = 'select_k_best';
    wrapper.vm.k = 5;

    const payload = wrapper.vm.buildFormData();

    expect(payload.k).toBe(5);
    expect(payload).not.toHaveProperty('percentile');
  });

  it('sends percentile only for select percentile', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.selectionMethod = 'select_percentile';
    wrapper.vm.percentile = 40;

    const payload = wrapper.vm.buildFormData();

    expect(payload.percentile).toBe(40);
    expect(payload).not.toHaveProperty('k');
  });

  it('sends neither when no selection runs', () => {
    const { wrapper } = mountPanel();

    const payload = wrapper.vm.buildFormData();

    expect(payload).not.toHaveProperty('k');
    expect(payload).not.toHaveProperty('percentile');
  });

  it('sends a seed only for a scorer that uses one', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.scoreFunc = 'f_classif';

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('random_state');

    wrapper.vm.scoreFunc = 'mutual_info_classif';
    wrapper.vm.randomState = 7;

    expect(wrapper.vm.buildFormData().random_state).toBe(7);
  });

  it('omits the scorer entirely while none is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('score_func');
  });

  it('sends the per-column encoders once there are any', async () => {
    const { wrapper } = mountPanel();
    await nextTick();
    wrapper.vm.setCategoricalEncoder('region', 'label');

    expect(wrapper.vm.buildFormData().categorical_encoders)
      .toEqual({ region: 'label', plan_tier: 'none' });
  });

  it('copies the encoder map so later edits do not rewrite a saved payload', async () => {
    const { wrapper } = mountPanel();
    await nextTick();

    const payload = wrapper.vm.buildFormData();
    wrapper.vm.setCategoricalEncoder('region', 'onehot');

    expect(payload.categorical_encoders.region).toBe('none');
  });

  it('attaches the upstream response', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData().input_data.parquet_file_id).toBe(11);
  });
});

describe('restoring a saved configuration', () => {
  it('reads the snake_case keys back', () => {
    const { wrapper } = mountPanel({
      formData: {
        numeric_scaler: 'standard',
        categorical_encoder: 'onehot',
        encode_target: false,
        drop_constant: true,
        variance_threshold: 0.5,
        selection_method: 'select_k_best',
        k: 5,
        score_func: 'f_classif',
        random_state: 7,
      },
    });

    expect(wrapper.vm.numericScaler).toBe('standard');
    expect(wrapper.vm.categoricalEncoder).toBe('onehot');
    expect(wrapper.vm.encodeTarget).toBe(false);
    expect(wrapper.vm.dropConstant).toBe(true);
    expect(wrapper.vm.varianceThreshold).toBe(0.5);
    expect(wrapper.vm.selectionMethod).toBe('select_k_best');
    expect(wrapper.vm.k).toBe(5);
    expect(wrapper.vm.scoreFunc).toBe('f_classif');
    expect(wrapper.vm.randomState).toBe(7);
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        numericScaler: 'robust',
        categoricalEncoder: 'ordinal',
        selectionMethod: 'select_percentile',
        percentile: 40,
        scoreFunc: 'mutual_info_classif',
        randomState: 3,
      },
    });

    expect(wrapper.vm.numericScaler).toBe('robust');
    expect(wrapper.vm.categoricalEncoder).toBe('ordinal');
    expect(wrapper.vm.selectionMethod).toBe('select_percentile');
    expect(wrapper.vm.percentile).toBe(40);
    expect(wrapper.vm.scoreFunc).toBe('mutual_info_classif');
    expect(wrapper.vm.randomState).toBe(3);
  });

  it('accepts method as a spelling of selection_method', () => {
    const { wrapper } = mountPanel({ formData: { method: 'select_k_best' } });

    expect(wrapper.vm.selectionMethod).toBe('select_k_best');
  });

  it('falls back to a safe default for a value it does not offer', () => {
    const { wrapper } = mountPanel({
      formData: {
        numeric_scaler: 'quantile',
        categorical_encoder: 'target',
        selection_method: 'lasso',
      },
    });

    expect(wrapper.vm.numericScaler).toBe('none');
    expect(wrapper.vm.categoricalEncoder).toBe('none');
    expect(wrapper.vm.selectionMethod).toBe('none');
  });

  it('restores a saved per-column encoder map', async () => {
    const { wrapper } = mountPanel({
      formData: {
        categorical_encoder: 'onehot',
        categorical_encoders: { region: 'label', plan_tier: 'ordinal' },
      },
    });
    await nextTick();

    expect(wrapper.vm.categoricalEncoders).toEqual({ region: 'label', plan_tier: 'ordinal' });
  });

  it('replaces an unknown saved encoder with the default', async () => {
    const { wrapper } = mountPanel({
      formData: {
        categorical_encoder: 'onehot',
        categorical_encoders: { region: 'target_encoding' },
      },
    });
    await nextTick();

    expect(wrapper.vm.categoricalEncoders.region).toBe('onehot');
  });

  it('turns constant removal on when restoring a form that never mentioned it', () => {
    /** The panel starts with it off, but the backend default is on — a
     * saved form with no drop_constant restores to the backend's answer so
     * the panel matches what the last run actually did. */
    const { wrapper } = mountPanel({ formData: { numeric_scaler: 'standard' } });

    expect(wrapper.vm.dropConstant).toBe(true);
  });

  it('leaves the defaults alone when there is no saved form at all', () => {
    const { wrapper } = mountPanel({ formData: null });

    expect(wrapper.vm.numericScaler).toBe('none');
    expect(wrapper.vm.categoricalEncoder).toBe('none');
    expect(wrapper.vm.encodeTarget).toBe(true);
    expect(wrapper.vm.dropConstant).toBe(false);
    expect(wrapper.vm.selectionMethod).toBe('none');
    expect(wrapper.vm.k).toBe(10);
    expect(wrapper.vm.percentile).toBe(25);
    expect(wrapper.vm.scoreFunc).toBeNull();
    expect(wrapper.vm.randomState).toBe(42);
  });

  it('keeps the default when a saved number is unreadable', () => {
    const { wrapper } = mountPanel({
      formData: { k: 'ten', percentile: 'most', variance_threshold: 'low' },
    });

    expect(wrapper.vm.k).toBe(10);
    expect(wrapper.vm.percentile).toBe(25);
    expect(wrapper.vm.varianceThreshold).toBe(0);
  });
});

describe('reading the fit result back', () => {
  const CONFIG = {
    status: 'complete',
    numeric_scaler: 'standard',
    categorical_encoder: 'onehot',
    numeric_columns: ['revenue', 'seats'],
    categorical_columns: ['region', 'plan_tier'],
    output_feature_names: ['num__revenue', 'num__seats', 'cat_region__region_US'],
    n_output_features: 3,
    n_rows: 400,
  };

  it('knows the fit completed', () => {
    const { wrapper } = mountPanel({ responseData: { preprocess_config: CONFIG } });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.isPassThrough).toBe(false);
    expect(wrapper.vm.preprocessConfig.n_output_features).toBe(3);
  });

  it('distinguishes a node that has only been connected', () => {
    /** init_preprocess_from_parent copies the parent parquet through and
     * marks it not_executed; that is not a fit. */
    const { wrapper } = mountPanel({
      responseData: { preprocess_config: { status: 'not_executed' } },
    });

    expect(wrapper.vm.hasRunResult).toBe(false);
    expect(wrapper.vm.isPassThrough).toBe(true);
  });

  it('reads the column mapping', () => {
    const { wrapper } = mountPanel({
      responseData: {
        column_mapping: [
          { source_column: 'region', transform: 'onehot', encoded_columns: ['cat_region__US'] },
        ],
      },
    });

    expect(wrapper.vm.columnMappingRows).toHaveLength(1);
    expect(wrapper.vm.columnMappingRows[0].transform).toBe('onehot');
  });

  it('reads the selection scores', () => {
    const { wrapper } = mountPanel({
      responseData: {
        preprocess_config: {
          ...CONFIG,
          feature_selection: {
            scores: [{
              feature: 'num__revenue', score: 9.1, rank: 1, selected: true,
            }],
          },
        },
      },
    });

    expect(wrapper.vm.selectionScoreRows).toHaveLength(1);
    expect(wrapper.vm.selectionScoreRows[0].feature).toBe('num__revenue');
  });

  it('reports empty tables rather than null when nothing ran', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.columnMappingRows).toEqual([]);
    expect(wrapper.vm.selectionScoreRows).toEqual([]);
  });

  it('reads the downstream ml_config the fit produced', () => {
    const { wrapper } = mountPanel({
      responseData: {
        ml_config: { ...ML_CONFIG, selected_features: ['num__revenue'] },
      },
    });

    expect(wrapper.vm.outputMlConfig.selected_features).toEqual(['num__revenue']);
  });

  it('parses a response that arrived as a JSON string', () => {
    const { wrapper } = mountPanel({
      responseData: JSON.stringify({ preprocess_config: CONFIG }),
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('does not blow up on a response that is not valid JSON', () => {
    const { wrapper } = mountPanel({ responseData: '{not json' });

    expect(wrapper.vm.outputResponseData).toBeNull();
    expect(wrapper.vm.preprocessConfig).toBeNull();
    expect(wrapper.vm.outputStats).toBeNull();
  });
});

describe('formatting a score', () => {
  it('shows an ordinary score plainly', () => {
    /** Locale-formatted, so the decimal separator follows the runtime. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(12.5)).toMatch(/^12[.,]5$/);
  });

  it('rounds a long score rather than printing every digit', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(1.23456789)).toMatch(/^1[.,]234568$/);
  });

  it('switches to exponent notation for a very large score', () => {
    /** f_classif on a near-perfectly separating feature runs to millions. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(1234567)).toBe('1.235e+6');
  });

  it('switches to exponent notation for a very small score', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(0.0000001)).toBe('1.000e-7');
  });

  it('shows zero as zero rather than an exponent', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(0)).toBe('0');
  });

  it('shows a dash for a score that is not there', () => {
    /** A constant column scores NaN, which the backend sends as null. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(null)).toBe('—');
    expect(wrapper.vm.formatScore(undefined)).toBe('—');
    expect(wrapper.vm.formatScore(Number.NaN)).toBe('—');
  });
});

describe('clearing the panel', () => {
  it('puts every setting back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        numeric_scaler: 'standard',
        categorical_encoder: 'onehot',
        categorical_encoders: { region: 'label' },
        encode_target: false,
        drop_constant: true,
        variance_threshold: 0.5,
        selection_method: 'select_k_best',
        k: 5,
        score_func: 'f_classif',
        random_state: 7,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.numericScaler).toBe('none');
    expect(wrapper.vm.categoricalEncoder).toBe('none');
    expect(wrapper.vm.categoricalEncoders).toEqual({});
    expect(wrapper.vm.encodeTarget).toBe(true);
    expect(wrapper.vm.dropConstant).toBe(false);
    expect(wrapper.vm.varianceThreshold).toBe(0);
    expect(wrapper.vm.selectionMethod).toBe('none');
    expect(wrapper.vm.k).toBe(10);
    expect(wrapper.vm.percentile).toBe(25);
    expect(wrapper.vm.scoreFunc).toBeNull();
    expect(wrapper.vm.randomState).toBe(42);
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { numeric_scaler: 'standard' } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.numericScaler).toBe('standard');
  });
});
