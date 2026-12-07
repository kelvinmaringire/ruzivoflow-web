import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import FeatureRank from 'src/components/Editor/MachineLearning/FeatureRank.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Feature Rank panel. It reads importances out of a fitted model, so the
 * question it has to answer before doing anything is whether the node
 * upstream actually has one — and a Train node exists in the graph long
 * before it has been run.
 *
 * The Evaluation case is the awkward one: it carries both an eval_config and
 * the train_config it inherited, and the eval side is the more recent
 * description of the model. Reading the stale half would label the chart with
 * the wrong target or task type.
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
const FEATURES = ['num__revenue', 'num__seats', 'cat_region__region_US'];

function trainNode({ complete = true, featureNames = FEATURES, modelFileId = 99 } = {}) {
  return {
    id: 1,
    html_id: 'train1',
    name: 'Train',
    workflow: 1,
    original_id: 'train',
    response_data: {
      model_file_id: modelFileId,
      train_config: {
        status: complete ? 'complete' : 'pending',
        task_type: 'classification',
        target_column: 'churned',
        feature_names: featureNames,
      },
    },
  };
}

function evaluationNode({ evalConfig, trainConfig } = {}) {
  return {
    id: 2,
    html_id: 'evaluation1',
    name: 'Evaluation',
    workflow: 1,
    original_id: 'evaluation',
    response_data: {
      model_file_id: 99,
      train_config: trainConfig ?? {
        status: 'complete',
        task_type: 'classification',
        target_column: 'churned',
        feature_names: FEATURES,
      },
      eval_config: evalConfig ?? { status: 'complete' },
    },
  };
}

function mountPanel({
  source = trainNode(),
  formData = {},
  responseData = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'featurerank1',
      workflow: 1,
      name: 'Feature Rank',
      original_id: 'feature_rank',
      formData,
      response_data: responseData,
    },
    ...(source ? [source] : []),
  ];
  store.connections = source
    ? [{
      id: 1, workflow: 1, sourceId: source.html_id, targetId: 'featurerank1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});
  store.fetchNodeItem = vi.fn().mockResolvedValue({});

  const wrapper = mount(FeatureRank, {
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

describe('recognising a model source', () => {
  it('accepts the nodes that produce models', () => {
    const { wrapper } = mountPanel();

    ['train', 'evaluation', 'evaluate', 'load_model'].forEach((id) => {
      expect(wrapper.vm.isModelSourceNode({ original_id: id })).toBe(true);
    });
  });

  it('is not fooled by casing or padding', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode({ original_id: ' TRAIN ' })).toBe(true);
  });

  it('rejects a node that only carries data', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode({ original_id: 'preprocess' })).toBe(false);
    expect(wrapper.vm.isModelSourceNode(null)).toBe(false);
  });

  it('knows when something usable is connected', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.hasUpstreamConnection).toBe(true);
  });

  it('knows when nothing usable is', () => {
    const { wrapper } = mountPanel({ source: null });

    expect(wrapper.vm.hasUpstreamConnection).toBe(false);
    expect(wrapper.vm.modelSourceContext).toBeNull();
  });
});

describe('reading the model context', () => {
  it('picks up the model, its config, and where it came from', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelSourceContext).toMatchObject({
      modelFileId: 99, nodeId: 1, htmlId: 'train1', modelReady: true,
    });
  });

  it('coerces a model id that arrived as a string', () => {
    const { wrapper } = mountPanel({ source: trainNode({ modelFileId: '99' }) });

    expect(wrapper.vm.modelSourceContext.modelFileId).toBe(99);
  });

  it('reports nothing when the node has no model yet', () => {
    const { wrapper } = mountPanel({ source: trainNode({ modelFileId: null }) });

    expect(wrapper.vm.modelSourceContext).toBeNull();
    expect(wrapper.vm.canRun).toBe(false);
  });

  it('reports nothing for a node that has never run', () => {
    const source = trainNode();
    source.response_data = null;
    const { wrapper } = mountPanel({ source });

    expect(wrapper.vm.modelSourceContext).toBeNull();
  });

  it('parses a response that arrived as a JSON string', () => {
    const source = trainNode();
    source.response_data = JSON.stringify(source.response_data);
    const { wrapper } = mountPanel({ source });

    expect(wrapper.vm.modelSourceContext.modelFileId).toBe(99);
  });

  it('counts a model with feature names as ready even before the fit is marked complete', () => {
    /** Feature names only exist once the booster was built, so they are
     * evidence enough that there is something to rank. */
    const { wrapper } = mountPanel({ source: trainNode({ complete: false }) });

    expect(wrapper.vm.modelSourceContext.modelReady).toBe(true);
    expect(wrapper.vm.canRun).toBe(true);
  });

  it('does not count a pending fit with no feature names', () => {
    const { wrapper } = mountPanel({
      source: trainNode({ complete: false, featureNames: [] }),
    });

    expect(wrapper.vm.modelSourceContext.modelReady).toBe(false);
    expect(wrapper.vm.canRun).toBe(false);
  });
});

describe('an Evaluation node as the source', () => {
  it('lets the eval config override the inherited training one', () => {
    const { wrapper } = mountPanel({
      source: evaluationNode({
        evalConfig: {
          status: 'complete',
          task_type: 'regression',
          target_column: 'revenue',
          feature_names: ['num__seats'],
        },
      }),
    });
    const cfg = wrapper.vm.activeTrainConfig;

    expect(cfg.task_type).toBe('regression');
    expect(cfg.target_column).toBe('revenue');
    expect(cfg.feature_names).toEqual(['num__seats']);
  });

  it('keeps the training values the eval config did not restate', () => {
    const { wrapper } = mountPanel({
      source: evaluationNode({ evalConfig: { status: 'complete', task_type: 'regression' } }),
    });

    expect(wrapper.vm.activeTrainConfig.target_column).toBe('churned');
  });

  it('marks the model ready off a completed evaluation', () => {
    const { wrapper } = mountPanel({
      source: evaluationNode({
        evalConfig: { status: 'complete' },
        trainConfig: { status: 'pending' },
      }),
    });

    expect(wrapper.vm.modelSourceContext.modelReady).toBe(true);
  });

  it('does not modify the upstream node in place', () => {
    /** activeTrainConfig merges the two configs; doing it on the original
     * object would corrupt the Evaluation node's own response. */
    const source = evaluationNode({
      evalConfig: { status: 'complete', task_type: 'regression' },
    });
    mountPanel({ source });

    const store = useEditorStore();
    expect(store.node_items[1].response_data.train_config.task_type).toBe('classification');
  });

  it('leaves the config of a plain Train node alone', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.activeTrainConfig.task_type).toBe('classification');
  });
});

describe('summarising the model', () => {
  it('names the task, target, and feature count', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelSourceSummary).toBe('classification · target: churned · 3 features');
  });

  it('counts the features from the model config', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelFeatureCount).toBe(3);
  });

  it('falls back to the count the last run reported', () => {
    const { wrapper } = mountPanel({
      source: trainNode({ featureNames: [] }),
      responseData: { rank_config: { n_features: 7 } },
    });

    expect(wrapper.vm.modelFeatureCount).toBe(7);
  });

  it('reports no count when nothing knows one', () => {
    const { wrapper } = mountPanel({ source: trainNode({ featureNames: [] }) });

    expect(wrapper.vm.modelFeatureCount).toBeNull();
  });

  it('says nothing when there is no model config at all', () => {
    const { wrapper } = mountPanel({ source: null });

    expect(wrapper.vm.modelSourceSummary).toBe('');
  });
});

describe('the importance type', () => {
  it('starts on gain', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.importanceType).toBe('gain');
  });

  it('accepts the four types it offers', () => {
    const { wrapper } = mountPanel();

    ['gain', 'split', 'cover', 'auto'].forEach((value) => {
      expect(wrapper.vm.normalizeImportanceType(value)).toBe(value);
    });
  });

  it('is not fooled by casing or padding', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeImportanceType(' SPLIT ')).toBe('split');
  });

  it('falls back to gain for anything else', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeImportanceType('shap')).toBe('gain');
    expect(wrapper.vm.normalizeImportanceType(null)).toBe('gain');
  });

  it('explains what the chosen type measures', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.importanceTypeHint).toContain('improves predictions');

    wrapper.vm.importanceType = 'cover';
    expect(wrapper.vm.importanceTypeHint).toContain('how many rows');
  });
});

describe('guards before a run is sent', () => {
  it('refuses a top-N below one', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.topN = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'Top N must be at least 1' }),
    );
  });

  it('refuses a negative precision', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.precision = -1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('non-negative') }),
    );
  });

  it('allows a precision of zero', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.precision = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });
});

describe('running a rank', () => {
  it('refreshes the model node before reading from it', () => {
    /** The panel needs the fitted model's current state, not whatever was
     * cached when the graph was loaded. */
    const { wrapper, store } = mountPanel();

    return wrapper.vm.handleRun().then(() => {
      expect(store.fetchNodeItem).toHaveBeenCalledWith(1);
    });
  });

  it('reports success when scores came back', async () => {
    const { wrapper } = mountPanel({
      responseData: { rank_config: { status: 'complete' } },
    });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Feature rank completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('reports success on a chart alone', () => {
    /** A figure with no score table is still a usable result. */
    const { wrapper } = mountPanel({
      responseData: { plotly_figure: { data: [{ x: [1], y: ['a'] }] } },
    });

    return wrapper.vm.handleRun().then(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'positive' }),
      );
    });
  });

  it('surfaces a backend message instead of claiming success', async () => {
    const { wrapper } = mountPanel({ responseData: { message: 'Model has no importances.' } });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'Model has no importances.' }),
    );
  });

  it('warns when nothing came back and nothing was said', async () => {
    const { wrapper } = mountPanel({ responseData: {} });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No feature importance data returned' }),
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

describe('the payload sent to the backend', () => {
  it('carries the rank settings', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      importance_type: 'gain',
      top_n: 25,
      ignore_zero: true,
      precision: 3,
    });
  });

  it('names the model node it read from', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload.model_source_html_id).toBe('train1');
    expect(payload.model_node_item_id).toBe(1);
  });

  it('leaves the model slot out when nothing is connected', () => {
    const { wrapper } = mountPanel({ source: null });

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('model_source_html_id');
  });
});

describe('restoring a saved configuration', () => {
  it('reads the snake_case keys back', () => {
    const { wrapper } = mountPanel({
      formData: {
        importance_type: 'split', top_n: 10, ignore_zero: false, precision: 5,
      },
    });

    expect(wrapper.vm.importanceType).toBe('split');
    expect(wrapper.vm.topN).toBe(10);
    expect(wrapper.vm.ignoreZero).toBe(false);
    expect(wrapper.vm.precision).toBe(5);
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: { importanceType: 'cover', topN: 15, ignoreZero: false },
    });

    expect(wrapper.vm.importanceType).toBe('cover');
    expect(wrapper.vm.topN).toBe(15);
    expect(wrapper.vm.ignoreZero).toBe(false);
  });

  it('reads the inverted include_zero spelling', () => {
    /** An older form saved the opposite flag; reading it as-is would
     * silently flip what the user chose. */
    const { wrapper } = mountPanel({ formData: { include_zero: true } });

    expect(wrapper.vm.ignoreZero).toBe(false);
  });

  it('prefers ignore_zero when a form carries both', () => {
    const { wrapper } = mountPanel({ formData: { ignore_zero: true, include_zero: true } });

    expect(wrapper.vm.ignoreZero).toBe(true);
  });

  it('replaces a nonsensical top-N or precision', () => {
    const { wrapper } = mountPanel({ formData: { top_n: 0, precision: -2 } });

    expect(wrapper.vm.topN).toBe(25);
    expect(wrapper.vm.precision).toBe(3);
  });

  it('replaces a top-N that is not a number', () => {
    const { wrapper } = mountPanel({ formData: { top_n: 'all' } });

    expect(wrapper.vm.topN).toBe(25);
  });

  it('starts on the defaults when nothing was saved', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.importanceType).toBe('gain');
    expect(wrapper.vm.topN).toBe(25);
    expect(wrapper.vm.ignoreZero).toBe(true);
    expect(wrapper.vm.precision).toBe(3);
  });

  it('picks up a form saved after mount', async () => {
    const { wrapper, store } = mountPanel();

    store.node_items[0].formData = { top_n: 5 };
    await nextTick();

    expect(wrapper.vm.topN).toBe(5);
  });
});

describe('reading the result back', () => {
  const SCORES = [
    {
      rank: 1, feature: 'num__revenue', importance: 120.5, importance_pct: 60.2,
    },
    {
      rank: 2, feature: 'num__seats', importance: 79.5, importance_pct: 39.8,
    },
  ];

  it('reads the score rows', () => {
    const { wrapper } = mountPanel({
      responseData: { feature_importance: { scores: SCORES } },
    });

    expect(wrapper.vm.scoreRows).toHaveLength(2);
    expect(wrapper.vm.scoreRows[0].feature).toBe('num__revenue');
  });

  it('accepts a camelCase importance block', () => {
    const { wrapper } = mountPanel({
      responseData: { featureImportance: { scores: SCORES } },
    });

    expect(wrapper.vm.scoreRows).toHaveLength(2);
  });

  it('counts scores alone as a result', () => {
    /** The backend does not always stamp a rank_config status. */
    const { wrapper } = mountPanel({
      responseData: { feature_importance: { scores: SCORES } },
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('knows the run completed from the config', () => {
    const { wrapper } = mountPanel({ responseData: { rank_config: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.rankStatusColor).toBe('positive');
  });

  it('accepts a camelCase rank config', () => {
    const { wrapper } = mountPanel({ responseData: { rankConfig: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('distinguishes a node that has only been connected', () => {
    const { wrapper } = mountPanel({
      responseData: { rank_config: { status: 'not_executed' } },
    });

    expect(wrapper.vm.isPassThrough).toBe(true);
    expect(wrapper.vm.hasRunResult).toBe(false);
    expect(wrapper.vm.rankStatusColor).toBe('grey-7');
  });

  it('warns on any other status', () => {
    const { wrapper } = mountPanel({ responseData: { rank_config: { status: 'failed' } } });

    expect(wrapper.vm.rankStatusColor).toBe('warning');
  });

  it('reports no rows before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.scoreRows).toEqual([]);
    expect(wrapper.vm.hasRunResult).toBe(false);
  });

  it('parses a response that arrived as a JSON string', () => {
    const { wrapper } = mountPanel({
      responseData: JSON.stringify({ feature_importance: { scores: SCORES } }),
    });

    expect(wrapper.vm.scoreRows).toHaveLength(2);
  });

  it('does not blow up on a response that is not valid JSON', () => {
    const { wrapper } = mountPanel({ responseData: '{not json' });

    expect(wrapper.vm.outputResponseData).toBeNull();
    expect(wrapper.vm.scoreRows).toEqual([]);
  });

  it('prefers a message over an error, and reports either', () => {
    expect(mountPanel({ responseData: { message: 'a', error: 'b' } }).wrapper.vm.responseMessage)
      .toBe('a');
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { error: 'b' } }).wrapper.vm.responseMessage).toBe('b');
  });
});

describe('the chart', () => {
  const FIGURE = { data: [{ x: [120.5, 79.5], y: ['num__revenue', 'num__seats'] }] };

  it('reads a figure off the response', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(true);
  });

  it('accepts the alternative field names', () => {
    expect(mountPanel({ responseData: { figure: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { plotly: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
  });

  it('rejects a figure with no traces array', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: { layout: {} } } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(false);
  });

  it('reports no figure before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.plotlyFigure).toBeNull();
    expect(wrapper.vm.plotFigureRenderKey).toBe('');
  });

  it('changes its render key when the importance type changes', () => {
    const gain = mountPanel({
      responseData: { plotly_figure: FIGURE, rank_config: { importance_type: 'gain' } },
    }).wrapper.vm.plotFigureRenderKey;
    setActivePinia(createPinia());
    const split = mountPanel({
      responseData: { plotly_figure: FIGURE, rank_config: { importance_type: 'split' } },
    }).wrapper.vm.plotFigureRenderKey;

    expect(gain).not.toBe(split);
  });

  it('labels the chart with what it shows', () => {
    const { wrapper } = mountPanel({
      responseData: { rank_config: { importance_type: 'gain', n_features_shown: 10 } },
    });

    expect(wrapper.vm.chartMetaLabel).toBe('top 10 · gain');
  });

  it('falls back to the panel settings and the row count', () => {
    const { wrapper } = mountPanel({
      responseData: {
        feature_importance: {
          scores: [{ feature: 'a' }, { feature: 'b' }],
        },
      },
    });

    expect(wrapper.vm.chartMetaLabel).toBe('top 2 · gain');
  });

  it('says nothing when there is nothing shown', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.chartMetaLabel).toBe('');
  });
});

describe('formatting a score', () => {
  it('shows an ordinary importance with its digits', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(120.5)).toMatch(/^120[.,]5$/);
  });

  it('switches to exponent notation at the extremes', () => {
    /** Gain importances routinely run into the millions. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(1234567)).toBe('1.235e+6');
    expect(wrapper.vm.formatScore(0.0000001)).toBe('1.000e-7');
  });

  it('shows zero plainly', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatScore(0)).toBe('0');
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
        importance_type: 'split', top_n: 10, ignore_zero: false, precision: 5,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.importanceType).toBe('gain');
    expect(wrapper.vm.topN).toBe(25);
    expect(wrapper.vm.ignoreZero).toBe(true);
    expect(wrapper.vm.precision).toBe(3);
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { top_n: 10 } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.topN).toBe(10);
  });
});
