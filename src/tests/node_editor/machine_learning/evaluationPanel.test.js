import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import Evaluation from 'src/components/Editor/MachineLearning/Evaluation.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Evaluation panel. It must connect directly to Train, but the things it
 * needs to score a model are scattered further back: the holdout parquet
 * lives on a Split Data node and the preprocessor artifact on a Preprocess
 * node, each an arbitrary number of hops upstream. The panel walks the graph
 * for both, so those searches — and the way they stop at the right node — are
 * most of what is tested here.
 *
 * The summary is the other half. Before a run it is assembled from whatever
 * upstream can supply so the user can see what will be scored; after a run
 * the backend's own eval_config takes over. Mixing the two would show stale
 * numbers next to fresh ones.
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

function splitNode({ id = 1, htmlId = 'splitdata1', complete = true } = {}) {
  return {
    id,
    html_id: htmlId,
    workflow: 1,
    original_id: 'split_data',
    original_name: 'Split Data',
    response_data: {
      parquet_file_id: 10,
      test_parquet_file_id: complete ? 20 : null,
      test_stats: { rows: 100 },
      split_config: { status: complete ? 'complete' : 'pending', test_rows: 100 },
    },
  };
}

function preprocessNode({ id = 2, htmlId = 'preprocess1', fileId = 55 } = {}) {
  return {
    id,
    html_id: htmlId,
    workflow: 1,
    original_id: 'preprocess',
    original_name: 'Preprocess',
    response_data: {
      parquet_file_id: 11,
      preprocessor_file_id: fileId,
    },
  };
}

function trainNode({ id = 3, htmlId = 'train1', complete = true } = {}) {
  return {
    id,
    html_id: htmlId,
    workflow: 1,
    original_id: 'train',
    original_name: 'Train',
    response_data: {
      model_file_id: complete ? 99 : null,
      train_config: {
        status: complete ? 'complete' : 'pending',
        task_type: 'classification',
        target_column: 'churned',
      },
    },
  };
}

/** The default chain is Split Data → Preprocess → Train → Evaluation. */
function mountPanel({
  chain = [splitNode(), preprocessNode(), trainNode()],
  formData = {},
  responseData = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'evaluation1',
      workflow: 1,
      original_id: 'evaluation',
      original_name: 'Evaluation',
      formData,
      response_data: responseData,
    },
    ...chain,
  ];
  store.connections = chain.map((node, index) => ({
    id: index + 1,
    workflow: 1,
    sourceId: node.html_id,
    targetId: chain[index + 1]?.html_id ?? 'evaluation1',
  }));
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});
  store.fetchNodeItem = vi.fn().mockResolvedValue({});

  const wrapper = mount(Evaluation, {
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

describe('requiring a Train node directly upstream', () => {
  it('accepts a Train node by its id', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.hasUpstreamData).toBe(true);
  });

  it('accepts a Train node by its display name', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isTrainSourceNode({ original_name: ' Train ' })).toBe(true);
  });

  it('refuses anything else directly upstream', () => {
    const { wrapper } = mountPanel({ chain: [splitNode(), preprocessNode()] });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
    expect(wrapper.vm.upstreamEmptyMessage).toBe('Evaluation must connect directly to a Train node.');
  });

  it('explains what to connect when nothing is', () => {
    const { wrapper } = mountPanel({ chain: [] });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
    expect(wrapper.vm.upstreamEmptyMessage).toContain('directly after Train');
  });
});

describe('reading the training context', () => {
  it('picks up the model and its config', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.parentTrainContext).toMatchObject({
      modelFileId: 99, trainComplete: true, nodeId: 3,
    });
    expect(wrapper.vm.parentTrainContext.trainConfig.task_type).toBe('classification');
  });

  it('coerces a model id that arrived as a string', () => {
    const node = trainNode();
    node.response_data.model_file_id = '99';
    const { wrapper } = mountPanel({ chain: [splitNode(), preprocessNode(), node] });

    expect(wrapper.vm.parentTrainContext.modelFileId).toBe(99);
  });

  it('does not call an unfinished fit complete', () => {
    const { wrapper } = mountPanel({
      chain: [splitNode(), preprocessNode(), trainNode({ complete: false })],
    });

    expect(wrapper.vm.parentTrainContext.trainComplete).toBe(false);
    expect(wrapper.vm.canRun).toBe(false);
  });

  it('runs once a model exists', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.canRun).toBe(true);
  });

  it('reports nothing for a non-Train parent', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.getTrainContextFromNode({ original_id: 'preprocess' })).toBeNull();
  });
});

describe('finding the holdout split upstream', () => {
  it('walks back past Preprocess to Split Data', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamSplitNodeItemId).toBe(1);
    expect(wrapper.vm.splitNodeItem.html_id).toBe('splitdata1');
  });

  it('recognises Split Data by either spelling of its id', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isSplitDataNode({ original_id: 'split_data' })).toBe(true);
    expect(wrapper.vm.isSplitDataNode({ original_id: 'split-data' })).toBe(true);
    expect(wrapper.vm.isSplitDataNode({ original_name: 'Split Data' })).toBe(true);
    expect(wrapper.vm.isSplitDataNode({ original_id: 'filter' })).toBe(false);
  });

  it('ignores a Split Data node that never produced a holdout', () => {
    const { wrapper } = mountPanel({
      chain: [splitNode({ complete: false }), preprocessNode(), trainNode()],
    });

    expect(wrapper.vm.upstreamSplitNodeItemId).toBeNull();
  });

  it('reads the holdout row count and parquet id off it', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.splitHoldoutMeta).toEqual({
      test_parquet_file_id: 20,
      test_rows: 100,
      train_parquet_file_id: 10,
    });
  });

  it('prefers the split the last run recorded over the one it can find', () => {
    /** A rewired graph should not silently rescore against a different
     * holdout than the numbers on screen came from. */
    const other = splitNode({ id: 7, htmlId: 'splitdata2' });
    const { wrapper } = mountPanel({
      chain: [splitNode(), preprocessNode(), trainNode()],
      responseData: { eval_config: { status: 'complete', split_node_item_id: 7 } },
    });
    wrapper.vm.$.appContext.config.globalProperties = {};
    const store = useEditorStore();
    store.node_items.push(other);

    expect(wrapper.vm.splitNodeItem.id).toBe(7);
  });

  it('reports nothing when there is no split anywhere upstream', () => {
    const { wrapper } = mountPanel({ chain: [preprocessNode(), trainNode()] });

    expect(wrapper.vm.upstreamSplitNodeItemId).toBeNull();
    expect(wrapper.vm.splitNodeItem).toBeNull();
    expect(wrapper.vm.splitHoldoutMeta.test_parquet_file_id).toBeNull();
  });

  it('does not loop forever on a cyclic graph', () => {
    const { wrapper, store } = mountPanel();
    store.connections.push({
      id: 99, workflow: 1, sourceId: 'train1', targetId: 'splitdata1',
    });

    expect(wrapper.vm.upstreamSplitNodeItemId).toBe(1);
  });
});

describe('finding the preprocessor upstream', () => {
  it('walks back to the Preprocess node that wrote one', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.summaryConfig.preprocessor_file_id).toBe(55);
  });

  it('recognises Preprocess by id or display name', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isPreprocessNode({ original_id: 'preprocess' })).toBe(true);
    expect(wrapper.vm.isPreprocessNode({ original_name: ' Preprocess ' })).toBe(true);
    expect(wrapper.vm.isPreprocessNode({ original_id: 'cleaning' })).toBe(false);
  });

  it('ignores a Preprocess node that has not been fitted', () => {
    const { wrapper } = mountPanel({
      chain: [splitNode(), preprocessNode({ fileId: null }), trainNode()],
    });

    expect(wrapper.vm.summaryConfig.preprocessor_file_id).toBeNull();
  });

  it('prefers a preprocessor the training run already recorded', () => {
    const train = trainNode();
    train.response_data.train_config.preprocessor_file_id = 66;
    const { wrapper } = mountPanel({ chain: [splitNode(), preprocessNode(), train] });

    expect(wrapper.vm.summaryConfig.preprocessor_file_id).toBe(66);
  });
});

describe('the pre-run summary', () => {
  it('assembles what will be scored from upstream', () => {
    const { wrapper } = mountPanel();
    const summary = wrapper.vm.summaryConfig;

    expect(summary.status).toBe('not_executed');
    expect(summary.task_type).toBe('classification');
    expect(summary.target_column).toBe('churned');
    expect(summary.model_file_id).toBe(99);
    expect(summary.test_parquet_file_id).toBe(20);
    expect(summary.n_samples).toBe(100);
    expect(summary.train_node_id).toBe(3);
    expect(summary.split_node_item_id).toBe(1);
  });

  it('assumes the usual threshold for a classification task', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.summaryConfig.classification_threshold).toBe(0.5);
  });

  it('assumes no threshold for a regression task', () => {
    const train = trainNode();
    train.response_data.train_config.task_type = 'regression';
    const { wrapper } = mountPanel({ chain: [splitNode(), preprocessNode(), train] });

    expect(wrapper.vm.summaryConfig.classification_threshold).toBeNull();
  });

  it('shows the threshold the user typed before the run', () => {
    const { wrapper } = mountPanel({ formData: { classification_threshold: 0.7 } });

    expect(wrapper.vm.summaryConfig.classification_threshold).toBe(0.7);
  });

  it('hands over to the backend config once the run completes', () => {
    const { wrapper } = mountPanel({
      responseData: {
        eval_config: {
          status: 'complete',
          task_type: 'classification',
          n_samples: 250,
          classification_threshold: 0.42,
        },
      },
    });
    const summary = wrapper.vm.summaryConfig;

    expect(summary.status).toBe('complete');
    expect(summary.n_samples).toBe(250);
    expect(summary.classification_threshold).toBe(0.42);
  });

  it('falls back to the metrics for the sample count', () => {
    const { wrapper } = mountPanel({
      responseData: {
        eval_config: { status: 'complete', task_type: 'classification' },
        metrics: { n_samples: 300 },
      },
    });

    expect(wrapper.vm.summaryConfig.n_samples).toBe(300);
  });

  it('accepts a camelCase eval config', () => {
    const train = trainNode();
    delete train.response_data.train_config.task_type;
    const { wrapper } = mountPanel({
      chain: [splitNode(), preprocessNode(), train],
      responseData: { evalConfig: { status: 'complete', taskType: 'regression' } },
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.resolvedTaskType).toBe('regression');
  });

  it('prefers the snake_case spelling wherever it appears', () => {
    /** pickFromObjects settles on a key before it settles on a source, so a
     * snake_case task_type on the train config outranks a camelCase one on
     * the eval config. */
    const { wrapper } = mountPanel({
      responseData: { eval_config: { status: 'complete', taskType: 'regression' } },
    });

    expect(wrapper.vm.resolvedTaskType).toBe('classification');
  });
});

describe('picking a value from several sources', () => {
  it('takes the first key any source carries', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickFromObjects([{ b: 2 }, { a: 1 }], 'a', 'b')).toBe(1);
  });

  it('prefers the earlier source for the same key', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickFromObjects([{ a: 1 }, { a: 2 }], 'a')).toBe(1);
  });

  it('skips a source where the value is blank', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickFromObjects([{ a: '' }, { a: 'set' }], 'a')).toBe('set');
    expect(wrapper.vm.pickFromObjects([{ a: null }, { a: 'set' }], 'a')).toBe('set');
  });

  it('keeps a zero rather than treating it as missing', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickFromObjects([{ a: 0 }], 'a')).toBe(0);
  });

  it('reports nothing when no source has any of the keys', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickFromObjects([{}, null, 'nope'], 'a')).toBeNull();
  });
});

describe('the averaging mode', () => {
  it('starts on weighted', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.average).toBe('weighted');
  });

  it('accepts the three modes it offers', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeAverage('macro')).toBe('macro');
    expect(wrapper.vm.normalizeAverage(' MICRO ')).toBe('micro');
    expect(wrapper.vm.normalizeAverage('weighted')).toBe('weighted');
  });

  it('falls back to weighted for anything else', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeAverage('samples')).toBe('weighted');
    expect(wrapper.vm.normalizeAverage(null)).toBe('weighted');
  });

  it('spells out what each mode does', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.averageDisplayLabel('weighted')).toContain('larger classes count more');
    expect(wrapper.vm.averageDisplayLabel('macro')).toContain('every class counts equally');
    expect(wrapper.vm.averageDisplayLabel('micro')).toContain('pool all predictions');
  });

  it('says the setting is ignored for a regression task', () => {
    const train = trainNode();
    train.response_data.train_config.task_type = 'regression';
    const { wrapper } = mountPanel({ chain: [splitNode(), preprocessNode(), train] });

    expect(wrapper.vm.averageFieldHint).toContain('Ignored for regression');
  });

  it('explains the setting for a classification task', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.averageFieldHint).toContain('combined into one number');
  });
});

describe('the metrics table', () => {
  function rowsFor(metrics, taskType = 'classification') {
    const train = trainNode();
    train.response_data.train_config.task_type = taskType;
    const { wrapper } = mountPanel({
      chain: [splitNode(), preprocessNode(), train],
      responseData: {
        eval_config: { status: 'complete', task_type: taskType },
        metrics,
      },
    });
    return wrapper.vm.metricRows;
  }

  it('puts the headline classification metrics first', () => {
    const rows = rowsFor({
      n_samples: 100, f1: 0.8, accuracy: 0.9, precision: 0.85,
    });

    expect(rows.map((r) => r.metric))
      .toEqual(['accuracy', 'precision', 'f1', 'n_samples']);
  });

  it('uses a different order for regression', () => {
    const rows = rowsFor({ mae: 1, r2: 0.8, rmse: 2 }, 'regression');

    expect(rows.map((r) => r.metric)).toEqual(['r2', 'rmse', 'mae']);
  });

  it('sends unrecognised metrics to the end, alphabetically', () => {
    const rows = rowsFor({ zeta: 1, accuracy: 0.9, alpha: 2 });

    expect(rows.map((r) => r.metric)).toEqual(['accuracy', 'alpha', 'zeta']);
  });

  it('gives every metric a readable name', () => {
    const rows = rowsFor({ roc_auc: 0.91 });

    expect(rows[0].metricName).toBe('Roc auc');
    expect(rows[0].metricHelp).toContain('higher is better');
  });

  it('offers no help text for a metric it does not know', () => {
    const rows = rowsFor({ custom_score: 1 });

    expect(rows[0].metricName).toBe('Custom score');
    expect(rows[0].metricHelp).toBeNull();
  });

  it('reports no rows before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.metricRows).toEqual([]);
  });
});

describe('formatting a metric value', () => {
  it('shows an ordinary score with its digits', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue(0.9123)).toMatch(/^0[.,]9123$/);
  });

  it('switches to exponent notation at the extremes', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue(1234567)).toBe('1.235e+6');
    expect(wrapper.vm.formatMetricValue(0.0000001)).toBe('1.000e-7');
  });

  it('serialises a confusion matrix rather than printing object Object', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue([[10, 2], [3, 15]])).toBe('[[10,2],[3,15]]');
  });

  it('serialises the class labels', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue({ a: 1 })).toBe('{"a":1}');
  });

  it('shows a dash for a value that is not there', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue(null)).toBe('—');
    expect(wrapper.vm.formatMetricValue(undefined)).toBe('—');
  });

  it('formats a plain number the same way elsewhere', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatNumber(1.5)).toMatch(/^1[.,]5$/);
    expect(wrapper.vm.formatNumber(null)).toBe('—');
    expect(wrapper.vm.formatNumber('n/a')).toBe('n/a');
  });

  it('labels a boolean without turning a missing one into No', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.boolLabel(true)).toBe('Yes');
    expect(wrapper.vm.boolLabel(false)).toBe('No');
    expect(wrapper.vm.boolLabel(null)).toBe('—');
    expect(wrapper.vm.boolLabel(undefined)).toBe('—');
  });

  it('turns a snake_case key into a heading', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.prettifyKey('roc_curve')).toBe('Roc curve');
    expect(wrapper.vm.prettifyKey('pr-curve')).toBe('Pr curve');
    expect(wrapper.vm.prettifyKey('')).toBe('');
  });
});

describe('the charts', () => {
  const FIGURES = {
    roc_curve: { data: [{ x: [0, 1], y: [0, 1] }] },
    confusion_matrix: { data: [{ z: [[1, 2], [3, 4]] }] },
  };

  it('offers each returned figure as an option', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figures: FIGURES } });

    expect(wrapper.vm.figureOptions).toEqual([
      { label: 'Roc curve', value: 'roc_curve' },
      { label: 'Confusion matrix', value: 'confusion_matrix' },
    ]);
  });

  it('selects the first figure automatically', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figures: FIGURES } });

    expect(wrapper.vm.selectedFigureKey).toBe('roc_curve');
    expect(wrapper.vm.activeFigure).toEqual(FIGURES.roc_curve);
  });

  it('follows the user to another figure', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figures: FIGURES } });

    wrapper.vm.selectedFigureKey = 'confusion_matrix';

    expect(wrapper.vm.activeFigure).toEqual(FIGURES.confusion_matrix);
    expect(wrapper.vm.activeChartTitle).toBe('Confusion matrix');
  });

  it('re-selects when the chosen figure disappears from a new run', async () => {
    const { wrapper, store } = mountPanel({ responseData: { plotly_figures: FIGURES } });
    wrapper.vm.selectedFigureKey = 'confusion_matrix';
    await nextTick();

    store.node_items[0].response_data = {
      plotly_figures: { roc_curve: FIGURES.roc_curve },
    };
    await nextTick();

    expect(wrapper.vm.selectedFigureKey).toBe('roc_curve');
  });

  it('clears the selection when a run returns no figures', async () => {
    const { wrapper, store } = mountPanel({ responseData: { plotly_figures: FIGURES } });
    await nextTick();

    store.node_items[0].response_data = { plotly_figures: {} };
    await nextTick();

    expect(wrapper.vm.selectedFigureKey).toBeNull();
  });

  it('falls back to a single unnamed figure', () => {
    const single = { data: [{ x: [1] }] };
    const { wrapper } = mountPanel({ responseData: { plotly_figure: single } });

    expect(wrapper.vm.activeFigure).toEqual(single);
    expect(wrapper.vm.activeChartTitle).toBe('Evaluation chart');
  });

  it('reports no figure before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.activeFigure).toBeNull();
    expect(wrapper.vm.figureRenderKey).toBe('');
    expect(wrapper.vm.figureOptions).toEqual([]);
  });

  it('changes its render key when the selection changes', async () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figures: FIGURES } });
    const before = wrapper.vm.figureRenderKey;

    wrapper.vm.selectedFigureKey = 'confusion_matrix';
    await nextTick();

    expect(wrapper.vm.figureRenderKey).not.toBe(before);
  });

  it('labels the chart with the holdout size', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.chartMetaLabel).toBe('100 holdout samples');
  });

  it('says nothing when the holdout size is unknown', () => {
    const { wrapper } = mountPanel({ chain: [preprocessNode(), trainNode()] });

    expect(wrapper.vm.chartMetaLabel).toBe('');
  });
});

describe('warnings from the backend', () => {
  it('reads a list of plain strings', () => {
    const { wrapper } = mountPanel({
      responseData: { warnings: ['Only one class present in holdout'] },
    });

    expect(wrapper.vm.warningMessages).toEqual(['Only one class present in holdout']);
  });

  it('reads a list of objects', () => {
    const { wrapper } = mountPanel({
      responseData: { warnings: [{ message: 'ROC AUC skipped' }] },
    });

    expect(wrapper.vm.warningMessages).toEqual(['ROC AUC skipped']);
  });

  it('drops entries with nothing to say', () => {
    const { wrapper } = mountPanel({
      responseData: { warnings: ['ok', null, {}, { message: '' }] },
    });

    expect(wrapper.vm.warningMessages).toEqual(['ok']);
  });

  it('copes with warnings that are not a list', () => {
    const { wrapper } = mountPanel({ responseData: { warnings: 'careful' } });

    expect(wrapper.vm.warningMessages).toEqual([]);
  });
});

describe('the holdout summary line', () => {
  it('names the parquet and its size', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.holdoutStatsSummary).toBe('test parquet #20 · 100 rows');
  });

  it('adds the column count once a run reports one', () => {
    const { wrapper } = mountPanel({
      responseData: {
        eval_config: { status: 'complete', n_samples: 100, test_parquet_file_id: 20 },
        stats: { rows: 100, columns: 7 },
      },
    });

    expect(wrapper.vm.holdoutStatsSummary).toContain('7 columns');
  });

  it('says nothing when there is no holdout to describe', () => {
    const { wrapper } = mountPanel({ chain: [preprocessNode(), trainNode()] });

    expect(wrapper.vm.holdoutStatsSummary).toBe('');
  });
});

describe('the holdout table preview', () => {
  const TABLE_FIGURE = {
    data: [{
      type: 'table',
      header: { values: [['age'], ['churned']] },
      cells: { values: [['31', '44'], ['0', '1']] },
    }],
  };

  it('reads the table the backend built for the holdout rows', () => {
    const { wrapper } = mountPanel({
      responseData: {
        holdout_preview: TABLE_FIGURE,
        preview_max_rows: 10,
        stats: { rows: 100, columns: 2, column_names: ['age', 'churned'] },
      },
    });

    expect(wrapper.vm.hasHoldoutPreview).toBe(true);
    expect(wrapper.vm.holdoutPreviewResponse).toEqual({
      plotly_figure: TABLE_FIGURE,
      stats: { rows: 100, columns: 2, column_names: ['age', 'churned'] },
      preview_max_rows: 10,
    });
  });

  it('accepts the camelCase spelling', () => {
    const { wrapper } = mountPanel({ responseData: { holdoutPreview: TABLE_FIGURE } });

    expect(wrapper.vm.hasHoldoutPreview).toBe(true);
  });

  it('falls back to the toggle when the response names no row count', () => {
    const { wrapper } = mountPanel({ responseData: { holdout_preview: TABLE_FIGURE } });

    expect(wrapper.vm.holdoutPreviewResponse.preview_max_rows).toBe(5);
  });

  it('keeps the evaluation chart out of the table', () => {
    /** `plotly_figure` on this node is the confusion matrix or parity plot —
     * showing it as a data preview would put a chart where rows belong. */
    const { wrapper } = mountPanel({
      responseData: { plotly_figure: { data: [{ x: [0, 1], y: [0, 1] }] } },
    });

    expect(wrapper.vm.hasHoldoutPreview).toBe(false);
    expect(wrapper.vm.holdoutPreviewResponse).toBeNull();
  });

  it('shows nothing before the backend has previewed anything', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.hasHoldoutPreview).toBe(false);
    expect(wrapper.vm.holdoutPreviewResponse).toBeNull();
  });

  it('hands the table to the preview component at the top of the panel', () => {
    const { wrapper } = mountPanel({
      responseData: { holdout_preview: TABLE_FIGURE, preview_max_rows: 10 },
    });
    const preview = wrapper.findComponent({ name: 'PlotlyTablePreview' });

    expect(preview.exists()).toBe(true);
    expect(preview.props('title')).toBe('Holdout data');
    expect(preview.props('responseData').plotly_figure).toEqual(TABLE_FIGURE);
    expect(preview.props('previewMaxRows')).toBe(5);
  });

  it('leaves the placeholder in place when there is no table yet', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.findComponent({ name: 'PlotlyTablePreview' }).exists()).toBe(false);
  });

  it('starts on five rows and restores a saved size', () => {
    expect(mountPanel().wrapper.vm.previewMaxRows).toBe(5);
    setActivePinia(createPinia());
    expect(mountPanel({ formData: { preview_max_rows: 10 } }).wrapper.vm.previewMaxRows).toBe(10);
  });

  it('puts the size back to five when the panel is cleared', () => {
    const { wrapper } = mountPanel({ formData: { preview_max_rows: 10 } });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.previewMaxRows).toBe(5);
  });
});

describe('the threshold guard', () => {
  it('refuses a threshold outside zero to one', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.classificationThreshold = 1.5;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: expect.stringContaining('between 0 and 1') }),
    );
  });

  it('accepts the boundaries', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.classificationThreshold = 1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });
});

describe('running an evaluation', () => {
  it('reports success when scores came back', async () => {
    const { wrapper } = mountPanel({
      responseData: { eval_config: { status: 'complete' } },
    });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Evaluation completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('surfaces a backend message instead of claiming success', async () => {
    const { wrapper } = mountPanel({ responseData: { message: 'No holdout rows.' } });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No holdout rows.' }),
    );
  });

  it('warns when nothing came back and nothing was said', async () => {
    const { wrapper } = mountPanel({ responseData: {} });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No evaluation results returned' }),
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
  it('always carries the averaging mode and the preview size', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).toEqual({
      node_item_id: NODE_ITEM_ID,
      average: 'weighted',
      preview_max_rows: 5,
    });
  });

  it('carries the row count the holdout preview toggle is on', () => {
    /** The backend builds the holdout table, so the toggle only takes effect
     * on the next run — it has to travel with the payload. */
    const { wrapper } = mountPanel();
    wrapper.vm.previewMaxRows = 10;

    expect(wrapper.vm.buildFormData().preview_max_rows).toBe(10);
  });

  it('sends nothing about the holdout or the model', () => {
    /** The backend resolves both from upstream; sending stale ids from the
     * panel would let it score against a different split. */
    const payload = mountPanel().wrapper.vm.buildFormData();

    expect(payload).not.toHaveProperty('model_file_id');
    expect(payload).not.toHaveProperty('test_parquet_file_id');
  });

  it('includes a threshold once one is set', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.classificationThreshold = 0.7;

    expect(wrapper.vm.buildFormData().classification_threshold).toBe(0.7);
  });

  it('includes a threshold of zero rather than dropping it', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.classificationThreshold = 0;

    expect(wrapper.vm.buildFormData().classification_threshold).toBe(0);
  });

  it('includes the threshold node once one is chosen', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.thresholdNodeItemId = 8;

    expect(wrapper.vm.buildFormData().threshold_node_item_id).toBe(8);
  });
});

describe('restoring a saved configuration', () => {
  it('reads the snake_case keys back', () => {
    const { wrapper } = mountPanel({
      formData: {
        average: 'macro',
        threshold_node_item_id: 8,
        classification_threshold: 0.7,
      },
    });

    expect(wrapper.vm.average).toBe('macro');
    expect(wrapper.vm.thresholdNodeItemId).toBe(8);
    expect(wrapper.vm.classificationThreshold).toBe(0.7);
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: { thresholdNodeItemId: 8, classificationThreshold: 0.3 },
    });

    expect(wrapper.vm.thresholdNodeItemId).toBe(8);
    expect(wrapper.vm.classificationThreshold).toBe(0.3);
  });

  it('treats an unreadable number as unset', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeOptionalNumber('half')).toBeNull();
    expect(wrapper.vm.normalizeOptionalNumber('')).toBeNull();
    expect(wrapper.vm.normalizeOptionalNumber(null)).toBeNull();
    expect(wrapper.vm.normalizeOptionalNumber(0)).toBe(0);
  });

  it('starts on the defaults when nothing was saved', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.average).toBe('weighted');
    expect(wrapper.vm.thresholdNodeItemId).toBeNull();
    expect(wrapper.vm.classificationThreshold).toBeNull();
  });
});

describe('reading the run status', () => {
  it('knows the evaluation completed', () => {
    const { wrapper } = mountPanel({
      responseData: { eval_config: { status: 'complete' } },
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.evalStatusColor).toBe('positive');
  });

  it('greys out a node that has not been run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.hasRunResult).toBe(false);
    expect(wrapper.vm.evalStatusColor).toBe('grey-7');
  });

  it('warns on any other status', () => {
    const { wrapper } = mountPanel({ responseData: { eval_config: { status: 'failed' } } });

    expect(wrapper.vm.evalStatusColor).toBe('warning');
  });

  it('prefers a message over an error, and reports either', () => {
    expect(mountPanel({ responseData: { message: 'a', error: 'b' } }).wrapper.vm.responseMessage)
      .toBe('a');
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { error: 'b' } }).wrapper.vm.responseMessage).toBe('b');
  });
});

describe('clearing the panel', () => {
  it('puts every setting back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        average: 'macro',
        threshold_node_item_id: 8,
        classification_threshold: 0.7,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.average).toBe('weighted');
    expect(wrapper.vm.thresholdNodeItemId).toBeNull();
    expect(wrapper.vm.classificationThreshold).toBeNull();
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { average: 'macro' } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.average).toBe('macro');
  });
});
