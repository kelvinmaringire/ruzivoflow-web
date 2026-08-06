import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import Train from 'src/components/Editor/MachineLearning/Train.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Train panel. The training itself is LightGBM on the backend; this layer
 * decides what it is asked to fit.
 *
 * Inheritance is the theme. Target column and task type both come from an
 * upstream ml_config unless the user overrides them, and the panel has to
 * prefer the override without losing the inherited value when the override
 * is cleared. Getting that wrong trains on the wrong column, which the
 * backend cannot detect — a model fitted against a feature instead of the
 * label still trains, it just predicts nothing useful.
 *
 * The learning-curve chart is read-only reporting, so the tests here cover
 * what it derives (rows, labels, layout) rather than the Plotly calls.
 */

const notify = vi.hoisted(() => vi.fn());
const plotly = vi.hoisted(() => ({
  purge: vi.fn(),
  react: vi.fn().mockResolvedValue(undefined),
  relayout: vi.fn().mockResolvedValue(undefined),
  Plots: { resize: vi.fn() },
}));

vi.mock('plotly.js-dist-min', () => ({ default: plotly }));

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
const COLUMNS = ['customer_id', 'num__revenue', 'cat_region__region_US', 'churned'];

const ML_CONFIG = {
  target_column: 'churned',
  task_type: 'classification',
  selected_features: ['num__revenue', 'cat_region__region_US'],
  status: 'complete',
};

function sourceNode({ mlConfig = ML_CONFIG, extra = {} } = {}) {
  return {
    id: 1,
    html_id: 'preprocess1',
    name: 'Preprocess',
    workflow: 1,
    original_id: 'preprocess',
    response_data: {
      parquet_file_id: 11,
      stats: { rows: 300, columns: COLUMNS.length, column_names: COLUMNS },
      ...(mlConfig ? { ml_config: mlConfig } : {}),
      ...extra,
    },
  };
}

function mountPanel({
  source = sourceNode(),
  formData = {},
  responseData = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'train1',
      workflow: 1,
      name: 'Train',
      original_id: 'train',
      formData,
      response_data: responseData,
    },
    ...(source ? [source] : []),
  ];
  store.connections = source
    ? [{
      id: 1, workflow: 1, sourceId: source.html_id, targetId: 'train1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});

  const wrapper = mount(Train, {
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

describe('inheriting the schema from upstream', () => {
  it('reads the target and task type off the parent ml_config', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.parentMlTarget).toBe('churned');
    expect(wrapper.vm.parentMlTaskType).toBe('classification');
  });

  it('accepts a camelCase ml_config', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({ mlConfig: { targetColumn: 'churned', taskType: 'regression' } }),
    });

    expect(wrapper.vm.parentMlTarget).toBe('churned');
    expect(wrapper.vm.parentMlTaskType).toBe('regression');
  });

  it('adopts the inherited target as the chosen one', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.targetColumn).toBe('churned');
  });

  it('adopts the inherited task type', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.taskType).toBe('classification');
  });

  it('does not adopt a target the frame does not have', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({ mlConfig: { ...ML_CONFIG, target_column: 'ghost' } }),
    });

    expect(wrapper.vm.targetColumn).toBeNull();
  });

  it('leaves the user override alone', () => {
    const { wrapper } = mountPanel({ formData: { target_column: 'num__revenue' } });

    expect(wrapper.vm.targetColumn).toBe('num__revenue');
  });

  it('reports nothing to inherit when the parent has no schema', () => {
    const { wrapper } = mountPanel({ source: sourceNode({ mlConfig: null }) });

    expect(wrapper.vm.parentMlTarget).toBeNull();
    expect(wrapper.vm.parentMlTaskType).toBeNull();
    expect(wrapper.vm.taskType).toBeNull();
  });

  it('offers to inherit in the target hint', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.targetColumnHint).toContain('inherit "churned"');
  });

  it('says the target is required when there is nothing to inherit', () => {
    const { wrapper } = mountPanel({ source: sourceNode({ mlConfig: null }) });

    expect(wrapper.vm.targetColumnHint).toContain('Required');
  });

  it('clears a target the source stopped producing', async () => {
    const { wrapper, store } = mountPanel();

    store.node_items[1].response_data.stats.column_names = ['num__revenue'];
    await nextTick();

    expect(wrapper.vm.targetColumn).toBeNull();
  });
});

describe('deciding what can run', () => {
  it('runs with data, a task type, and a target', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.canRun).toBe(true);
  });

  it('refuses without upstream columns', () => {
    const { wrapper } = mountPanel({ source: null });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses without a task type', () => {
    const { wrapper } = mountPanel({ source: sourceNode({ mlConfig: null }) });
    wrapper.vm.targetColumn = 'churned';

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('runs on an inherited target with no explicit one chosen', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = null;

    expect(wrapper.vm.canRun).toBe(true);
  });

  it('refuses when there is no target from either side', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({ mlConfig: { task_type: 'classification' } }),
    });

    expect(wrapper.vm.canRun).toBe(false);
  });
});

describe('the early-stopping hint', () => {
  it('describes what the switch does while it is off', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.earlyStoppingRoundsHint).toContain('stops improving');
  });

  it('confirms holdout data is available once it is on', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({
        extra: { test_parquet_file_id: 12, split_config: { status: 'complete' } },
      }),
    });
    wrapper.vm.useEarlyStopping = true;

    expect(wrapper.vm.hasValidationSplit).toBe(true);
    expect(wrapper.vm.earlyStoppingRoundsHint).toContain('Uses holdout data');
  });

  it('warns that it will not run without a holdout split', () => {
    /** LightGBM needs a validation set; without one the setting is inert
     * and the user should know before waiting for a fit. */
    const { wrapper } = mountPanel();
    wrapper.vm.useEarlyStopping = true;

    expect(wrapper.vm.hasValidationSplit).toBe(false);
    expect(wrapper.vm.earlyStoppingRoundsHint).toContain('will not run');
  });

  it('does not count a split that never completed', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({
        extra: { test_parquet_file_id: 12, split_config: { status: 'pending' } },
      }),
    });

    expect(wrapper.vm.hasValidationSplit).toBe(false);
  });

  it('does not count a completed split with no holdout parquet', () => {
    const { wrapper } = mountPanel({
      source: sourceNode({ extra: { split_config: { status: 'complete' } } }),
    });

    expect(wrapper.vm.hasValidationSplit).toBe(false);
  });
});

describe('hyperparameters', () => {
  it('starts on the LightGBM defaults', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.hyperparams).toEqual({
      n_estimators: 100,
      learning_rate: 0.1,
      max_depth: -1,
      num_leaves: 31,
      min_child_samples: 20,
      subsample: 1.0,
      colsample_bytree: 1.0,
    });
  });

  it('reads values saved in a nested hyperparameters object', () => {
    const { wrapper } = mountPanel({
      formData: { hyperparameters: { n_estimators: 500, learning_rate: 0.05 } },
    });

    expect(wrapper.vm.hyperparams.n_estimators).toBe(500);
    expect(wrapper.vm.hyperparams.learning_rate).toBe(0.05);
  });

  it('reads values saved flat on the form', () => {
    /** buildFormData spreads them flat, so a re-read has to find them
     * there too. */
    const { wrapper } = mountPanel({ formData: { n_estimators: 250, num_leaves: 63 } });

    expect(wrapper.vm.hyperparams.n_estimators).toBe(250);
    expect(wrapper.vm.hyperparams.num_leaves).toBe(63);
  });

  it('coerces numbers saved as strings', () => {
    const { wrapper } = mountPanel({ formData: { n_estimators: '300' } });

    expect(wrapper.vm.hyperparams.n_estimators).toBe(300);
  });

  it('restores the default for a value that was cleared', () => {
    const { wrapper } = mountPanel({ formData: { n_estimators: '', learning_rate: null } });

    expect(wrapper.vm.hyperparams.n_estimators).toBe(100);
    expect(wrapper.vm.hyperparams.learning_rate).toBe(0.1);
  });

  it('ignores keys that are not hyperparameters', () => {
    const { wrapper } = mountPanel();

    wrapper.vm.applyHyperparams({ n_estimators: 5, rogue_setting: 9 });

    expect(wrapper.vm.hyperparams.n_estimators).toBe(5);
    expect(wrapper.vm.hyperparams).not.toHaveProperty('rogue_setting');
  });

  it('resets everything when handed nothing', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.hyperparams.n_estimators = 999;

    wrapper.vm.applyHyperparams(null);

    expect(wrapper.vm.hyperparams.n_estimators).toBe(100);
  });
});

describe('the payload sent to the backend', () => {
  it('carries the task, seed, and early-stopping settings', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      task_type: 'classification',
      random_state: 42,
      use_early_stopping: false,
      early_stopping_rounds: 10,
    });
  });

  it('spreads the hyperparameters flat', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload.n_estimators).toBe(100);
    expect(payload.num_leaves).toBe(31);
  });

  it('sends the chosen target', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = 'num__revenue';

    expect(wrapper.vm.buildFormData().target_column).toBe('num__revenue');
  });

  it('falls back to the inherited target', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.targetColumn = null;

    expect(wrapper.vm.buildFormData().target_column).toBe('churned');
  });

  it('sends no target when neither side has one', () => {
    const { wrapper } = mountPanel({ source: sourceNode({ mlConfig: null }) });

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('target_column');
  });

  it('sends class weighting only for a classification task', () => {
    /** LightGBM rejects class_weight on a regressor. */
    const { wrapper } = mountPanel();
    wrapper.vm.classWeight = 'balanced';

    expect(wrapper.vm.buildFormData().class_weight).toBe('balanced');

    wrapper.vm.taskType = 'regression';
    expect(wrapper.vm.buildFormData()).not.toHaveProperty('class_weight');
  });

  it('omits class weighting while none is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('class_weight');
  });

  it('carries the preprocessor forward from its own last run', () => {
    /** Predict reloads the same artifact, so the id has to survive a
     * re-train rather than being rediscovered. */
    const { wrapper } = mountPanel({ responseData: { preprocessor_file_id: 77 } });

    expect(wrapper.vm.buildFormData().preprocessor_file_id).toBe(77);
  });

  it('falls back to the preprocessor named in the train config', () => {
    const { wrapper } = mountPanel({
      responseData: { train_config: { preprocessor_file_id: 78 } },
    });

    expect(wrapper.vm.buildFormData().preprocessor_file_id).toBe(78);
  });

  it('omits the preprocessor when there has been no run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('preprocessor_file_id');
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
        target_column: 'num__revenue',
        task_type: 'regression',
        random_state: 7,
        class_weight: 'balanced',
        use_early_stopping: true,
        early_stopping_rounds: 25,
      },
    });

    expect(wrapper.vm.targetColumn).toBe('num__revenue');
    expect(wrapper.vm.taskType).toBe('regression');
    expect(wrapper.vm.randomState).toBe(7);
    expect(wrapper.vm.classWeight).toBe('balanced');
    expect(wrapper.vm.useEarlyStopping).toBe(true);
    expect(wrapper.vm.earlyStoppingRounds).toBe(25);
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        targetColumn: 'num__revenue',
        taskType: 'regression',
        randomState: 3,
        useEarlyStopping: true,
        earlyStoppingRounds: 15,
      },
    });

    expect(wrapper.vm.targetColumn).toBe('num__revenue');
    expect(wrapper.vm.taskType).toBe('regression');
    expect(wrapper.vm.randomState).toBe(3);
    expect(wrapper.vm.earlyStoppingRounds).toBe(15);
  });

  it('falls back to the inherited task type for a value it does not offer', () => {
    const { wrapper } = mountPanel({ formData: { task_type: 'ranking' } });

    expect(wrapper.vm.taskType).toBe('classification');
  });

  it('accepts only the two task types it offers', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeTaskType('classification')).toBe('classification');
    expect(wrapper.vm.normalizeTaskType(' REGRESSION ')).toBe('regression');
    expect(wrapper.vm.normalizeTaskType('auto')).toBeNull();
    expect(wrapper.vm.normalizeTaskType(null)).toBeNull();
  });

  it('replaces a nonsensical early-stopping round count', () => {
    expect(mountPanel({ formData: { early_stopping_rounds: 0 } }).wrapper.vm.earlyStoppingRounds)
      .toBe(10);
    expect(mountPanel({ formData: { early_stopping_rounds: 'ten' } }).wrapper.vm.earlyStoppingRounds)
      .toBe(10);
  });

  it('ignores a saved target the source no longer produces', () => {
    const { wrapper } = mountPanel({ formData: { target_column: 'ghost' } });

    expect(wrapper.vm.targetColumn).toBe('churned');
  });
});

describe('describing a training metric', () => {
  it('spells out both halves of a LightGBM metric key', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.describeTrainingMetricKey('valid_binary_logloss'))
      .toBe('Holdout validation data · Binary log loss — classification error (lower is better)');
  });

  it('names the training dataset', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.describeTrainingMetricKey('train_l2'))
      .toBe('Training data · Mean squared error (lower is better)');
  });

  it('falls back to the raw names it does not know', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.describeTrainingMetricKey('valid_custom_score'))
      .toBe('Holdout validation data · custom score');
    expect(wrapper.vm.describeTrainingMetricKey('other_l2'))
      .toBe('other data · Mean squared error (lower is better)');
  });

  it('copes with a key that has no dataset prefix', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.describeTrainingMetricKey('rmse')).toBe('rmse');
  });

  it('says something generic for an empty key', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.describeTrainingMetricKey('')).toBe('LightGBM training metric');
    expect(wrapper.vm.describeTrainingMetricKey(null)).toBe('LightGBM training metric');
  });
});

describe('the training metrics table', () => {
  function rowsFor(evalHistory) {
    const { wrapper } = mountPanel({
      responseData: { training_metrics: { eval_history: evalHistory } },
    });
    return wrapper.vm.trainingMetricRows;
  }

  it('summarises each metric series', () => {
    const rows = rowsFor({ valid_binary_logloss: [0.7, 0.5, 0.55] });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      metric: 'valid_binary_logloss', points: 3, latest: 0.55, best: 0.5,
    });
  });

  it('treats the best score as the lowest', () => {
    /** Every metric the backend reports here is a loss. */
    const rows = rowsFor({ train_l2: [9, 1, 4] });

    expect(rows[0].best).toBe(1);
    expect(rows[0].latest).toBe(4);
  });

  it('coerces values that arrived as strings', () => {
    const rows = rowsFor({ train_l2: ['0.9', '0.4'] });

    expect(rows[0].latest).toBe(0.4);
    expect(rows[0].best).toBe(0.4);
  });

  it('counts every point but scores only the readable ones', () => {
    const rows = rowsFor({ train_l2: [0.9, 'n/a', 0.4] });

    expect(rows[0].points).toBe(3);
    expect(rows[0].best).toBe(0.4);
  });

  it('reports no score for a series with nothing readable', () => {
    const rows = rowsFor({ train_l2: ['n/a'] });

    expect(rows[0].latest).toBeNull();
    expect(rows[0].best).toBeNull();
  });

  it('skips a series with no points', () => {
    expect(rowsFor({ train_l2: [] })).toEqual([]);
    expect(rowsFor({ train_l2: null })).toEqual([]);
  });

  it('sorts the series by name so the order is stable', () => {
    const rows = rowsFor({ valid_l2: [1], train_l2: [1] });

    expect(rows.map((r) => r.metric)).toEqual(['train_l2', 'valid_l2']);
  });

  it('reports no rows when there was no training history', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.trainingMetricRows).toEqual([]);
  });
});

describe('the chart', () => {
  const FIGURE = {
    data: [{ x: [1, 2, 3], y: [0.7, 0.5, 0.4], name: 'valid' }],
    layout: { title: 'Learning curve', height: 400 },
  };

  it('reads a figure off the response', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(true);
    expect(wrapper.vm.plotlyFigure.data).toHaveLength(1);
  });

  it('accepts the alternative field names', () => {
    expect(mountPanel({ responseData: { figure: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
    expect(mountPanel({ responseData: { plotly: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
  });

  it('rejects a figure with no traces array', () => {
    /** Plotly.react throws on this, and the panel would show an error
     * instead of the "no chart yet" placeholder. */
    const { wrapper } = mountPanel({ responseData: { plotly_figure: { layout: {} } } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(false);
  });

  it('reports no figure when there has been no run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.plotlyFigure).toBeNull();
    expect(wrapper.vm.plotFigureRenderKey).toBe('');
  });

  it('changes its render key when the curve changes', () => {
    const short = mountPanel({ responseData: { plotly_figure: FIGURE } })
      .wrapper.vm.plotFigureRenderKey;
    setActivePinia(createPinia());
    const long = mountPanel({
      responseData: {
        plotly_figure: { ...FIGURE, data: [{ x: [1, 2, 3, 4], y: [1, 2, 3, 4] }] },
      },
    }).wrapper.vm.plotFigureRenderKey;

    expect(short).not.toBe(long);
  });

  it('makes the layout fill its host', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });
    const layout = wrapper.vm.buildPlotLayout(FIGURE);

    expect(layout.autosize).toBe(true);
    expect(layout.height).toBeUndefined();
    expect(layout.title).toBe('Learning curve');
  });

  it('makes the chart canvas transparent', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });
    const layout = wrapper.vm.buildPlotLayout(FIGURE);

    expect(layout.paper_bgcolor).toBe('rgba(0,0,0,0)');
    expect(layout.plot_bgcolor).toBe('rgba(0,0,0,0)');
  });

  it('respects colours the figure already chose', () => {
    const { wrapper } = mountPanel();
    const layout = wrapper.vm.buildPlotLayout({
      data: [{}],
      layout: { paper_bgcolor: '#000' },
    });

    expect(layout.paper_bgcolor).toBe('#000');
  });

  it('labels the chart with the round count and series', () => {
    const { wrapper } = mountPanel({
      responseData: {
        training_metrics: { eval_history: { train_l2: [1], valid_l2: [1] }, best_iteration: 37 },
      },
    });

    expect(wrapper.vm.chartMetaLabel).toBe('best round 37 · 2 series');
  });

  it('drops the round count when there was no best iteration', () => {
    const { wrapper } = mountPanel({
      responseData: { training_metrics: { eval_history: { train_l2: [1] } } },
    });

    expect(wrapper.vm.chartMetaLabel).toBe('1 series');
  });

  it('says nothing when there is nothing to plot', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.chartMetaLabel).toBe('');
  });

  it('closing the preview also un-maximises it', async () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });
    wrapper.vm.openChartPreview();
    wrapper.vm.chartPreviewMaximized = true;
    await nextTick();

    wrapper.vm.chartPreviewOpen = false;
    await nextTick();

    expect(wrapper.vm.chartPreviewMaximized).toBe(false);
  });
});

describe('reading the run result back', () => {
  it('knows the fit completed', () => {
    const { wrapper } = mountPanel({ responseData: { train_config: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.trainStatusColor).toBe('positive');
  });

  it('accepts a camelCase train config', () => {
    const { wrapper } = mountPanel({ responseData: { trainConfig: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('distinguishes a node that has only been connected', () => {
    const { wrapper } = mountPanel({
      responseData: { train_config: { status: 'not_executed' } },
    });

    expect(wrapper.vm.isPassThrough).toBe(true);
    expect(wrapper.vm.hasRunResult).toBe(false);
    expect(wrapper.vm.trainStatusColor).toBe('grey-7');
  });

  it('warns on any other status', () => {
    const { wrapper } = mountPanel({ responseData: { train_config: { status: 'failed' } } });

    expect(wrapper.vm.trainStatusColor).toBe('warning');
  });

  it('prefers a message over an error, and reports either', () => {
    expect(mountPanel({ responseData: { message: 'a', error: 'b' } }).wrapper.vm.responseMessage)
      .toBe('a');
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { error: 'b' } }).wrapper.vm.responseMessage).toBe('b');
  });

  it('summarises the upstream shape', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamStatsSummary).toBe('300 rows · 4 columns');
  });
});

describe('running a fit', () => {
  it('reports success when a model came back', async () => {
    const { wrapper } = mountPanel({ responseData: { train_config: { status: 'complete' } } });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Training completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('surfaces a backend message instead of claiming success', async () => {
    const { wrapper } = mountPanel({ responseData: { message: 'No rows to train on.' } });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No rows to train on.' }),
    );
  });

  it('warns when nothing came back and nothing was said', async () => {
    const { wrapper } = mountPanel({ responseData: {} });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No training results returned' }),
    );
  });

  it('stops running when the request throws', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockRejectedValue(new Error('boom'));

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
    expect(wrapper.vm.running).toBe(false);
  });
});

describe('formatting a score', () => {
  it('shows an ordinary score with its digits', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(0.4567)).toMatch(/^0[.,]4567$/);
  });

  it('switches to exponent notation at the extremes', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(1234567)).toBe('1.235e+6');
    expect(wrapper.vm.formatScore(0.0000001)).toBe('1.000e-7');
  });

  it('shows a dash for a score that is not there', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(null)).toBe('—');
    expect(wrapper.vm.formatScore(Number.NaN)).toBe('—');
  });
});

describe('clearing the panel', () => {
  it('puts every setting back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        target_column: 'num__revenue',
        task_type: 'regression',
        random_state: 7,
        class_weight: 'balanced',
        use_early_stopping: true,
        early_stopping_rounds: 25,
        n_estimators: 500,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.targetColumn).toBeNull();
    expect(wrapper.vm.taskType).toBeNull();
    expect(wrapper.vm.randomState).toBe(42);
    expect(wrapper.vm.classWeight).toBeNull();
    expect(wrapper.vm.useEarlyStopping).toBe(false);
    expect(wrapper.vm.earlyStoppingRounds).toBe(10);
    expect(wrapper.vm.hyperparams.n_estimators).toBe(100);
  });

  it('does nothing while a fit is in flight', () => {
    const { wrapper } = mountPanel({ formData: { random_state: 7 } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.randomState).toBe(7);
  });
});
