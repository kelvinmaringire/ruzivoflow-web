import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import Predict from 'src/components/Editor/MachineLearning/Predict.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Predict panel. It is the only ML node that takes two inputs — a fitted
 * model and a table to score — and nothing in a connection says which is
 * which. Getting the roles backwards sends the model as data and the data as
 * the model, so the resolution order (explicit choice, then what the node
 * looks like, then connection order) is the thing under test here.
 *
 * The preview refresh is the other half: changing the row count re-runs the
 * node, and the payload it sends must not carry over the one-shot keys from
 * the original prediction or the backend re-runs the whole thing.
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

function trainNode({ htmlId = 'train1', id = 1, ...rest } = {}) {
  return {
    id,
    html_id: htmlId,
    name: 'Train',
    workflow: 1,
    original_id: 'train',
    response_data: {
      model_file_id: 99,
      train_config: { task_type: 'classification', status: 'complete' },
    },
    ...rest,
  };
}

function dataNode({ htmlId = 'clean1', id = 2, ...rest } = {}) {
  return {
    id,
    html_id: htmlId,
    name: 'Cleaning',
    workflow: 1,
    original_id: 'cleaning',
    response_data: {
      parquet_file_id: 11,
      stats: { rows: 120, columns: 4, column_names: ['a', 'b', 'c', 'd'] },
    },
    ...rest,
  };
}

/** Connection ids decide the order, which is what the positional fallback
 * reads when neither node identifies itself. */
function mountPanel({
  sources = [trainNode(), dataNode()],
  formData = {},
  responseData = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'predict1',
      workflow: 1,
      name: 'Predict',
      original_id: 'predict',
      formData,
      response_data: responseData,
    },
    ...sources,
  ];
  store.connections = sources.map((node, index) => ({
    id: index + 1,
    workflow: 1,
    sourceId: node.html_id,
    targetId: 'predict1',
  }));
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});

  const wrapper = mount(Predict, {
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
  it('accepts the nodes that produce models by name', () => {
    const { wrapper } = mountPanel();

    ['train', 'evaluation', 'evaluate', 'load_model', 'save_model'].forEach((id) => {
      expect(wrapper.vm.isModelSourceNode({ original_id: id })).toBe(true);
    });
  });

  it('is not fooled by casing or padding on the node id', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode({ original_id: ' TRAIN ' })).toBe(true);
  });

  it('accepts an unnamed node that carries a model and its config', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode({
      response_data: { model_file_id: 5, train_config: {} },
    })).toBe(true);
    expect(wrapper.vm.isModelSourceNode({
      response_data: { model_file_id: 5, evalConfig: {} },
    })).toBe(true);
  });

  it('rejects a model file with no config beside it', () => {
    /** A bare model_file_id with no train or eval config is not something
     * this node can predict from. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode({ response_data: { model_file_id: 5 } })).toBe(false);
  });

  it('rejects nothing at all', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isModelSourceNode(null)).toBe(false);
    expect(wrapper.vm.isModelSourceNode({})).toBe(false);
  });
});

describe('recognising a data source', () => {
  it('accepts the nodes that produce tables by name', () => {
    const { wrapper } = mountPanel();

    ['read_csv', 'filter', 'cleaning', 'merge', 'preprocess'].forEach((id) => {
      expect(wrapper.vm.isDataSourceNode({ original_id: id })).toBe(true);
    });
  });

  it('accepts any node that produced a parquet', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isDataSourceNode({ response_data: { parquet_file_id: 3 } })).toBe(true);
  });

  it('never counts a model node as data, even when it wrote a parquet', () => {
    /** Evaluation emits both; treating it as the table would score the
     * model's own output. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.isDataSourceNode({
      original_id: 'evaluation',
      response_data: { parquet_file_id: 3, model_file_id: 9, eval_config: {} },
    })).toBe(false);
  });
});

describe('assigning the two inputs', () => {
  it('sorts a model and a table into their roles', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelSourceNode.html_id).toBe('train1');
    expect(wrapper.vm.dataSourceNode.html_id).toBe('clean1');
    expect(wrapper.vm.hasModelSource).toBe(true);
    expect(wrapper.vm.hasDataSource).toBe(true);
  });

  it('sorts them by what they are, not the order they were connected', () => {
    const { wrapper } = mountPanel({ sources: [dataNode(), trainNode()] });

    expect(wrapper.vm.modelSourceNode.html_id).toBe('train1');
    expect(wrapper.vm.dataSourceNode.html_id).toBe('clean1');
  });

  it('lets the user override which input is which', () => {
    const other = trainNode({ htmlId: 'train2', id: 3 });
    const { wrapper } = mountPanel({ sources: [trainNode(), other] });

    wrapper.vm.modelSourceHtmlId = 'train2';

    expect(wrapper.vm.modelSourceNode.html_id).toBe('train2');
  });

  it('ignores an override naming a node that is not connected', () => {
    const { wrapper } = mountPanel();

    wrapper.vm.modelSourceHtmlId = 'ghost1';

    expect(wrapper.vm.modelSourceNode.html_id).toBe('train1');
  });

  it('falls back to connection order when neither input identifies itself', () => {
    const a = {
      id: 5, html_id: 'a1', workflow: 1, response_data: {},
    };
    const b = {
      id: 6, html_id: 'b1', workflow: 1, response_data: {},
    };
    const { wrapper } = mountPanel({ sources: [a, b] });

    expect(wrapper.vm.modelSourceNode.html_id).toBe('a1');
    expect(wrapper.vm.dataSourceNode.html_id).toBe('b1');
  });

  it('does not press a single input into the wrong role', () => {
    /** With one connection there is nothing to fall back to, so a table
     * alone leaves the model slot empty rather than filling it. */
    const { wrapper } = mountPanel({ sources: [dataNode()] });

    expect(wrapper.vm.dataSourceNode.html_id).toBe('clean1');
    expect(wrapper.vm.modelSourceNode).toBeNull();
  });

  it('reports nothing when nothing is connected', () => {
    const { wrapper } = mountPanel({ sources: [] });

    expect(wrapper.vm.incomingCount).toBe(0);
    expect(wrapper.vm.modelSourceNode).toBeNull();
    expect(wrapper.vm.dataSourceNode).toBeNull();
  });

  it('counts the incoming connections', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.incomingCount).toBe(2);
  });
});

describe('deciding what can run', () => {
  it('runs with exactly one model and one table', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.canRun).toBe(true);
  });

  it('refuses with only one input', () => {
    const { wrapper } = mountPanel({ sources: [trainNode()] });

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses with a third input attached', () => {
    /** A third connection makes the role assignment ambiguous. */
    const { wrapper } = mountPanel({
      sources: [trainNode(), dataNode(), dataNode({ htmlId: 'clean2', id: 4 })],
    });

    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses when both inputs are models', () => {
    /** The positional fallback is for inputs that identify as neither role.
     * A second Train node identifies as a model, so it must not be pressed
     * into the data slot — the backend could only reject that run. */
    const { wrapper } = mountPanel({
      sources: [trainNode(), trainNode({ htmlId: 'train2', id: 3 })],
    });

    expect(wrapper.vm.modelSourceNode.html_id).toBe('train1');
    expect(wrapper.vm.dataSourceNode).toBeNull();
    expect(wrapper.vm.canRun).toBe(false);
  });

  it('refuses when both inputs are tables', () => {
    const { wrapper } = mountPanel({
      sources: [dataNode(), dataNode({ htmlId: 'clean2', id: 3 })],
    });

    expect(wrapper.vm.dataSourceNode.html_id).toBe('clean1');
    expect(wrapper.vm.modelSourceNode).toBeNull();
    expect(wrapper.vm.canRun).toBe(false);
  });

  it('still lets the user override their way out of it', () => {
    /** The override picker offers every connected node, so a model the
     * panel would not have chosen can still be named explicitly. */
    const { wrapper } = mountPanel({
      sources: [trainNode(), trainNode({ htmlId: 'train2', id: 3 })],
    });

    wrapper.vm.dataSourceHtmlId = 'train2';

    expect(wrapper.vm.dataSourceNode.html_id).toBe('train2');
  });
});

describe('summarising the two inputs', () => {
  it('describes the table by its shape', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.dataStatsSummary).toBe('120 rows · 4 columns');
  });

  it('describes the model by its task, id, and status', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelStatsSummary).toBe('classification · model #99 · complete');
  });

  it('prefers the evaluation config over the training one', () => {
    /** An Evaluation node carries both; its own config is the more recent
     * description of the model. */
    const node = trainNode();
    node.response_data.eval_config = { task_type: 'regression', status: 'complete' };
    const { wrapper } = mountPanel({ sources: [node, dataNode()] });

    expect(wrapper.vm.modelStatsSummary).toContain('regression');
  });

  it('says nothing about an input with nothing to say', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.modelContextSummary(null)).toBe('');
    expect(wrapper.vm.statsSummary(null)).toBe('');
    expect(wrapper.vm.statsSummary({ response_data: {} })).toBe('');
  });
});

describe('the threshold guard', () => {
  it('refuses a threshold above one', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.classificationThreshold = 1.5;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: expect.stringContaining('between 0 and 1') }),
    );
  });

  it('refuses a threshold below zero', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.classificationThreshold = -0.1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
  });

  it('accepts the boundaries', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.classificationThreshold = 0;

    await wrapper.vm.handleRun();
    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();

    wrapper.vm.classificationThreshold = 1;
    await wrapper.vm.handleRun();
    expect(store.editNodeItemFormData).toHaveBeenCalledTimes(2);
  });

  it('accepts no threshold at all', async () => {
    const { wrapper, store } = mountPanel();

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });
});

describe('running a prediction', () => {
  const COMPLETE = { predict_config: { status: 'complete' } };

  it('reports success when predictions came back', async () => {
    const { wrapper } = mountPanel({ responseData: COMPLETE });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Prediction completed' }),
    );
  });

  it('surfaces a backend message instead of claiming success', async () => {
    const { wrapper } = mountPanel({
      responseData: { message: 'Run the model node first.' },
    });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'Run the model node first.' }),
    );
  });

  it('warns when nothing came back and nothing was said', async () => {
    const { wrapper } = mountPanel({ responseData: {} });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'No prediction results returned' }),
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
  it('names both inputs by html id and node id', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload.model_source_html_id).toBe('train1');
    expect(payload.model_node_item_id).toBe(1);
    expect(payload.data_source_html_id).toBe('clean1');
    expect(payload.data_node_item_id).toBe(2);
  });

  it('attaches the table response, not the model one', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData().input_data.parquet_file_id).toBe(11);
  });

  it('always carries the preview row count', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData().preview_max_rows).toBeGreaterThan(0);
  });

  it('omits the threshold while none is set', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('classification_threshold');
  });

  it('includes a threshold of zero rather than dropping it', () => {
    /** Zero is a meaningful threshold, and `if (x != null)` is what keeps
     * it from being lost. */
    const { wrapper } = mountPanel();
    wrapper.vm.classificationThreshold = 0;

    expect(wrapper.vm.buildFormData().classification_threshold).toBe(0);
  });

  it('leaves the input slots out when nothing is connected', () => {
    const { wrapper } = mountPanel({ sources: [] });
    const payload = wrapper.vm.buildFormData();

    expect(payload).not.toHaveProperty('model_source_html_id');
    expect(payload).not.toHaveProperty('input_data');
  });
});

describe('the preview-refresh payload', () => {
  it('asks for a refresh rather than a fresh prediction', () => {
    const { wrapper } = mountPanel({ formData: { node_item_id: NODE_ITEM_ID } });

    expect(wrapper.vm.buildRefreshPreviewFormData().action).toBe('refresh_preview');
  });

  it('drops the keys that would re-run the prediction', () => {
    const { wrapper } = mountPanel({
      formData: {
        node_item_id: NODE_ITEM_ID,
        input_data: { parquet_file_id: 11 },
        action: 'predict',
        model_file_id: 99,
        modelFileId: 99,
        threshold_node_item_id: 5,
        thresholdNodeItemId: 5,
      },
    });

    const payload = wrapper.vm.buildRefreshPreviewFormData();

    expect(payload).not.toHaveProperty('input_data');
    expect(payload).not.toHaveProperty('model_file_id');
    expect(payload).not.toHaveProperty('modelFileId');
    expect(payload).not.toHaveProperty('threshold_node_item_id');
    expect(payload).not.toHaveProperty('thresholdNodeItemId');
  });

  it('keeps the settings the prediction was made with', () => {
    const { wrapper } = mountPanel({
      formData: {
        node_item_id: NODE_ITEM_ID,
        classification_threshold: 0.7,
        model_source_html_id: 'train1',
      },
    });

    const payload = wrapper.vm.buildRefreshPreviewFormData();

    expect(payload.classification_threshold).toBe(0.7);
    expect(payload.model_source_html_id).toBe('train1');
  });

  it('copes with there being no saved form yet', () => {
    const { wrapper } = mountPanel({ formData: null });

    expect(wrapper.vm.buildRefreshPreviewFormData().node_item_id).toBe(NODE_ITEM_ID);
  });

  it('does not refresh a node that has not produced predictions', async () => {
    const { wrapper, store } = mountPanel({ responseData: null });

    await wrapper.vm.refreshPredictionPreview();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
  });

  it('does not refresh when the last run did not complete', async () => {
    const { wrapper, store } = mountPanel({
      responseData: { predict_config: { status: 'failed' } },
    });

    await wrapper.vm.refreshPredictionPreview();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
  });

  it('refreshes once predictions exist', async () => {
    const { wrapper, store } = mountPanel({
      responseData: { predict_config: { status: 'complete' } },
    });

    await wrapper.vm.refreshPredictionPreview();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
    expect(wrapper.vm.previewRefreshing).toBe(false);
  });

  it('reports a failed refresh without leaving the spinner on', async () => {
    const { wrapper, store } = mountPanel({
      responseData: { predict_config: { status: 'complete' } },
    });
    store.editNodeItemFormData = vi.fn().mockRejectedValue(new Error('boom'));

    await wrapper.vm.refreshPredictionPreview();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
    expect(wrapper.vm.previewRefreshing).toBe(false);
  });
});

describe('restoring a saved configuration', () => {
  it('reads the snake_case keys back', () => {
    const { wrapper } = mountPanel({
      formData: {
        classification_threshold: 0.7,
        model_source_html_id: 'train1',
        data_source_html_id: 'clean1',
      },
    });

    expect(wrapper.vm.classificationThreshold).toBe(0.7);
    expect(wrapper.vm.modelSourceHtmlId).toBe('train1');
    expect(wrapper.vm.dataSourceHtmlId).toBe('clean1');
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        classificationThreshold: 0.4,
        modelSourceHtmlId: 'train1',
        dataSourceHtmlId: 'clean1',
      },
    });

    expect(wrapper.vm.classificationThreshold).toBe(0.4);
    expect(wrapper.vm.modelSourceHtmlId).toBe('train1');
  });

  it('reads a threshold that was saved as a string', () => {
    const { wrapper } = mountPanel({ formData: { classification_threshold: '0.55' } });

    expect(wrapper.vm.classificationThreshold).toBe(0.55);
  });

  it('treats an unreadable or empty threshold as unset', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeNumber('half')).toBeNull();
    expect(wrapper.vm.normalizeNumber('')).toBeNull();
    expect(wrapper.vm.normalizeNumber(null)).toBeNull();
    expect(wrapper.vm.normalizeNumber(0)).toBe(0);
  });

  it('starts blank when nothing was saved', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.classificationThreshold).toBeNull();
    expect(wrapper.vm.modelSourceHtmlId).toBeNull();
    expect(wrapper.vm.dataSourceHtmlId).toBeNull();
  });

  it('picks up a form saved after mount', async () => {
    const { wrapper, store } = mountPanel();

    store.node_items[0].formData = { classification_threshold: 0.9 };
    await nextTick();

    expect(wrapper.vm.classificationThreshold).toBe(0.9);
  });
});

describe('reading the prediction result back', () => {
  it('knows the run completed', () => {
    const { wrapper } = mountPanel({
      responseData: { predict_config: { status: 'complete' } },
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.statusColor).toBe('positive');
  });

  it('greys out a node that has only been connected', () => {
    const { wrapper } = mountPanel({
      responseData: { predict_config: { status: 'not_executed' } },
    });

    expect(wrapper.vm.statusColor).toBe('grey-7');
    expect(wrapper.vm.hasRunResult).toBe(false);
  });

  it('warns on any other status', () => {
    const { wrapper } = mountPanel({
      responseData: { predict_config: { status: 'failed' } },
    });

    expect(wrapper.vm.statusColor).toBe('warning');
  });

  it('turns the class distribution into table rows', () => {
    const { wrapper } = mountPanel({
      responseData: { stats: { class_distribution: { no: 80, yes: 40 } } },
    });

    expect(wrapper.vm.distributionRows).toEqual([
      { classLabel: 'no', count: 80 },
      { classLabel: 'yes', count: 40 },
    ]);
  });

  it('reports no rows for a regression run', () => {
    const { wrapper } = mountPanel({ responseData: { stats: { rows: 10 } } });

    expect(wrapper.vm.distributionRows).toEqual([]);
  });

  it('lists the label classes the model can emit', () => {
    const { wrapper } = mountPanel({
      responseData: { predict_config: { label_classes: ['no', 'yes'] } },
    });

    expect(wrapper.vm.labelClassesText).toBe('no, yes');
  });

  it('says nothing when there are no label classes', () => {
    const { wrapper } = mountPanel({ responseData: { predict_config: {} } });

    expect(wrapper.vm.labelClassesText).toBe('');
  });

  it('prefers a message over an error, and reports either', () => {
    expect(mountPanel({ responseData: { message: 'a', error: 'b' } }).wrapper.vm.responseMessage)
      .toBe('a');
    expect(mountPanel({ responseData: { error: 'b' } }).wrapper.vm.responseMessage).toBe('b');
    expect(mountPanel({ responseData: null }).wrapper.vm.responseMessage).toBe('');
  });
});

describe('formatting a number', () => {
  it('shows a value with its digits intact', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatNumber(1.5)).toMatch(/^1[.,]5$/);
  });

  it('shows a dash for a value that is not there', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatNumber(null)).toBe('—');
    expect(wrapper.vm.formatNumber(Number.NaN)).toBe('—');
  });

  it('passes a non-number through as text', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatNumber('n/a')).toBe('n/a');
  });
});

describe('clearing the panel', () => {
  it('puts the threshold and the input overrides back', () => {
    const { wrapper } = mountPanel({
      formData: {
        classification_threshold: 0.7,
        model_source_html_id: 'train1',
        data_source_html_id: 'clean1',
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.classificationThreshold).toBeNull();
    expect(wrapper.vm.modelSourceHtmlId).toBeNull();
    expect(wrapper.vm.dataSourceHtmlId).toBeNull();
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { classification_threshold: 0.7 } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.classificationThreshold).toBe(0.7);
  });

  it('does nothing while a preview refresh is in flight', () => {
    const { wrapper } = mountPanel({ formData: { classification_threshold: 0.7 } });
    wrapper.vm.previewRefreshing = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.classificationThreshold).toBe(0.7);
  });
});
