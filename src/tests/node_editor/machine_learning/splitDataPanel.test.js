import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import SplitData from 'src/components/Editor/MachineLearning/SplitData.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Split Data panel. The split itself happens in
 * node_editor/utils/machine_learning/split_data.py; this layer decides what
 * the backend is asked for and how the result reads back.
 *
 * The guards before Apply are the point. Balancing by column needs shuffling
 * on and a column named — sending either half of that combination produces a
 * backend error the user cannot act on, so the panel refuses first. Reading
 * back matters just as much: the summary has to distinguish "stratification
 * was requested" from "stratification actually happened", because auto mode
 * silently degrades to a random split when the classes are too small.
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
const COLUMNS = ['customer_id', 'region', 'revenue', 'churned'];

function sourceNode({ columns = COLUMNS, rows = 400 } = {}) {
  return {
    id: 1,
    html_id: 'clean1',
    name: 'Cleaning',
    workflow: 1,
    response_data: {
      parquet_file_id: 11,
      stats: { rows, columns: columns.length, column_names: columns },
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
      html_id: 'splitdata1',
      workflow: 1,
      name: 'Split Data',
      formData,
      response_data: responseData,
    },
    ...(source ? [source] : []),
  ];
  store.connections = source
    ? [{
      id: 1, workflow: 1, sourceId: source.html_id, targetId: 'splitdata1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});

  const wrapper = mount(SplitData, {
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

describe('panel defaults', () => {
  it('starts on a quarter held out, shuffled, with a fixed seed', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.testSize).toBe(0.25);
    expect(wrapper.vm.trainSize).toBeNull();
    expect(wrapper.vm.randomState).toBe(42);
    expect(wrapper.vm.shuffle).toBe(true);
  });

  it('starts on auto for both balancing and task type', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.stratifyMode).toBe('auto');
    expect(wrapper.vm.taskType).toBe('auto');
    expect(wrapper.vm.stratifyColumn).toBeNull();
  });
});

describe('the balance-column field', () => {
  it('drops the optional marker once the column is required', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.balanceColumnLabel).toContain('optional');

    wrapper.vm.stratifyMode = 'column';
    expect(wrapper.vm.balanceColumnLabel).toBe('Column to balance on');
  });

  it('explains the requirement when balancing by column', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.stratifyMode = 'column';

    expect(wrapper.vm.balanceColumnHint).toContain('at least two rows');
  });

  it('offers to auto-detect while no column is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.balanceColumnHint).toContain('auto-detect');
  });

  it('confirms the column will be used once one is chosen', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.stratifyColumn = 'churned';

    expect(wrapper.vm.balanceColumnHint).toContain('keep class proportions');
  });
});

describe('guards before a split is sent', () => {
  it('refuses a missing test size', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.testSize = null;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'Enter a valid test size' }),
    );
  });

  it('refuses a test size that is not a number', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.testSize = Number.NaN;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
  });

  it('refuses to balance by column with shuffling off', async () => {
    /** sklearn cannot stratify an unshuffled split; the backend would fail
     * the run after the user waited for it. */
    const { wrapper, store } = mountPanel();
    wrapper.vm.stratifyMode = 'column';
    wrapper.vm.stratifyColumn = 'churned';
    wrapper.vm.shuffle = false;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('requires Shuffle') }),
    );
  });

  it('refuses to balance by column without naming one', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.stratifyMode = 'column';

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Select the column to balance on' }),
    );
  });

  it('allows shuffling off in auto mode', () => {
    /** Auto degrades to a random split rather than failing, so the
     * combination is legal there. */
    const { wrapper } = mountPanel();
    wrapper.vm.shuffle = false;

    return wrapper.vm.handleRun().then(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'positive' }),
      );
    });
  });
});

describe('running the split', () => {
  it('saves the form and reports success', async () => {
    const { wrapper, store } = mountPanel();

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Train/test split completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('bumps the summary revision so an identical result still re-renders', async () => {
    const { wrapper } = mountPanel();
    const before = wrapper.vm.summaryRevision;

    await wrapper.vm.handleRun();

    expect(wrapper.vm.summaryRevision).toBe(before + 1);
  });

  it('surfaces the backend message when the run fails', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockRejectedValue({
      response: { data: { error: 'The least populated class has only 1 member' } },
    });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'negative' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });
});

describe('the payload sent to the backend', () => {
  it('always carries the split settings', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      test_size: 0.25,
      random_state: 42,
      shuffle: true,
      stratify_mode: 'auto',
      task_type: 'auto',
    });
  });

  it('attaches the upstream response', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData().input_data.parquet_file_id).toBe(11);
  });

  it('omits an unset train size rather than sending null', () => {
    /** The backend reads train_size as optional; a null would have to be
     * special-cased there instead. */
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('train_size');
  });

  it('includes a train size once one is given', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.trainSize = 0.6;

    expect(wrapper.vm.buildFormData().train_size).toBe(0.6);
  });

  it('omits the balance column while none is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.buildFormData()).not.toHaveProperty('stratify_column');
  });

  it('includes the balance column once one is chosen', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.stratifyColumn = 'churned';

    expect(wrapper.vm.buildFormData().stratify_column).toBe('churned');
  });
});

describe('restoring a saved split', () => {
  it('reads the snake_case keys back', () => {
    const { wrapper } = mountPanel({
      formData: {
        test_size: 0.3,
        train_size: 0.7,
        random_state: 7,
        shuffle: false,
        stratify_mode: 'column',
        task_type: 'classification',
        stratify_column: 'churned',
      },
    });

    expect(wrapper.vm.testSize).toBe(0.3);
    expect(wrapper.vm.trainSize).toBe(0.7);
    expect(wrapper.vm.randomState).toBe(7);
    expect(wrapper.vm.shuffle).toBe(false);
    expect(wrapper.vm.stratifyMode).toBe('column');
    expect(wrapper.vm.taskType).toBe('classification');
    expect(wrapper.vm.stratifyColumn).toBe('churned');
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        testSize: 0.4, trainSize: 0.6, randomState: 3, stratifyMode: 'none', taskType: 'regression',
      },
    });

    expect(wrapper.vm.testSize).toBe(0.4);
    expect(wrapper.vm.trainSize).toBe(0.6);
    expect(wrapper.vm.randomState).toBe(3);
    expect(wrapper.vm.stratifyMode).toBe('none');
    expect(wrapper.vm.taskType).toBe('regression');
  });

  it('reads numbers that were saved as strings', () => {
    const { wrapper } = mountPanel({ formData: { test_size: '0.35', random_state: '9' } });

    expect(wrapper.vm.testSize).toBe(0.35);
    expect(wrapper.vm.randomState).toBe(9);
  });

  it('keeps the default when a saved number is unreadable', () => {
    const { wrapper } = mountPanel({ formData: { test_size: 'a quarter' } });

    expect(wrapper.vm.testSize).toBe(0.25);
  });

  it('treats an empty train size as unset', () => {
    const { wrapper } = mountPanel({ formData: { train_size: '' } });

    expect(wrapper.vm.trainSize).toBeNull();
  });

  it('falls back to the upstream target as the balance column', () => {
    /** Feature Selection writes target_column; balancing on the target is
     * what auto mode would have picked anyway. */
    const { wrapper } = mountPanel({ formData: { target_column: 'churned' } });

    expect(wrapper.vm.stratifyColumn).toBe('churned');
  });

  it('ignores a balance column the source no longer produces', () => {
    const { wrapper } = mountPanel({ formData: { stratify_column: 'ghost' } });

    expect(wrapper.vm.stratifyColumn).toBeNull();
  });

  it('clears a chosen column when the upstream columns change under it', async () => {
    const { wrapper, store } = mountPanel({ formData: { stratify_column: 'churned' } });
    expect(wrapper.vm.stratifyColumn).toBe('churned');

    store.node_items[1].response_data.stats.column_names = ['region', 'revenue'];
    await nextTick();

    expect(wrapper.vm.stratifyColumn).toBeNull();
  });

  it('leaves the panel alone until the upstream node has run', () => {
    const source = sourceNode();
    source.response_data = null;
    const { wrapper } = mountPanel({ source, formData: { test_size: 0.9 } });

    expect(wrapper.vm.testSize).toBe(0.25);
  });
});

describe('normalising saved choices', () => {
  it('accepts each balancing mode', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeStratifyMode('auto')).toBe('auto');
    expect(wrapper.vm.normalizeStratifyMode('none')).toBe('none');
    expect(wrapper.vm.normalizeStratifyMode(' COLUMN ')).toBe('column');
  });

  it('falls back to auto for anything it does not offer', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeStratifyMode('stratified')).toBe('auto');
    expect(wrapper.vm.normalizeStratifyMode(null)).toBe('auto');
    expect(wrapper.vm.normalizeStratifyMode('')).toBe('auto');
  });

  it('accepts each task type and falls back to auto', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeTaskType('classification')).toBe('classification');
    expect(wrapper.vm.normalizeTaskType(' REGRESSION ')).toBe('regression');
    expect(wrapper.vm.normalizeTaskType('ranking')).toBe('auto');
    expect(wrapper.vm.normalizeTaskType(null)).toBe('auto');
  });
});

describe('formatting the summary', () => {
  it('shows a fraction as a percentage', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatFraction(0.25)).toBe('25.0%');
    expect(wrapper.vm.formatFraction(0.755)).toBe('75.5%');
  });

  it('shows a dash rather than a number that is not there', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatFraction(null)).toBe('—');
    expect(wrapper.vm.formatFraction(Number.NaN)).toBe('—');
  });

  it('spells out the balancing mode', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatBalancedSplitMode('auto')).toContain('auto');
    expect(wrapper.vm.formatBalancedSplitMode('none')).toContain('random split only');
    expect(wrapper.vm.formatBalancedSplitMode(' COLUMN ')).toContain('Balance using a column');
  });

  it('shows an unrecognised mode as it came rather than hiding it', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatBalancedSplitMode('stratified')).toBe('stratified');
    expect(wrapper.vm.formatBalancedSplitMode('')).toBe('—');
    expect(wrapper.vm.formatBalancedSplitMode(null)).toBe('—');
  });

  it('spells out the task type', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatTaskTypeLabel('classification')).toContain('Classification');
    expect(wrapper.vm.formatTaskTypeLabel('regression')).toContain('Regression');
    expect(wrapper.vm.formatTaskTypeLabel('ranking')).toBe('ranking');
    expect(wrapper.vm.formatTaskTypeLabel(null)).toBe('—');
  });
});

describe('reading the split result back', () => {
  const COMPLETE = {
    status: 'complete',
    train_rows: 300,
    test_rows: 100,
    total_rows: 400,
    train_fraction: 0.75,
    test_fraction: 0.25,
    test_size: 0.25,
    random_state: 42,
    shuffle: true,
    stratify_mode: 'auto',
    stratify_enabled: true,
    stratify_column: 'churned',
    task_type: 'classification',
  };

  it('reads the row counts off the response', () => {
    const { wrapper } = mountPanel({ responseData: { split_config: COMPLETE } });

    expect(wrapper.vm.splitConfig.train_rows).toBe(300);
    expect(wrapper.vm.splitConfig.test_rows).toBe(100);
    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('accepts a camelCase response', () => {
    const { wrapper } = mountPanel({
      responseData: {
        splitConfig: {
          status: 'complete', trainRows: 300, testRows: 100, stratifyEnabled: true,
        },
      },
    });

    expect(wrapper.vm.splitConfig.train_rows).toBe(300);
    expect(wrapper.vm.splitConfig.stratify_enabled).toBe(true);
  });

  it('distinguishes balancing requested from balancing achieved', () => {
    /** Auto mode falls back to a random split when a class is too small,
     * and says so — the summary must not claim it stratified. */
    const { wrapper } = mountPanel({
      responseData: {
        split_config: {
          ...COMPLETE,
          stratify_enabled: false,
          stratify_warning: 'The least populated class has only 1 member',
        },
      },
    });

    expect(wrapper.vm.splitConfig.stratify_mode).toBe('auto');
    expect(wrapper.vm.splitConfig.stratify_enabled).toBe(false);
    expect(wrapper.vm.splitConfig.stratify_warning).toContain('least populated');
  });

  it('assumes shuffling and no balancing when the response is silent', () => {
    const { wrapper } = mountPanel({ responseData: { split_config: { status: 'complete' } } });

    expect(wrapper.vm.splitConfig.shuffle).toBe(true);
    expect(wrapper.vm.splitConfig.stratify_enabled).toBe(false);
  });

  it('prefers the saved form over a stale response once the run completed', () => {
    /** The response is written by the backend before the panel's own form is
     * re-read, so a setting the user changed shows their value. */
    const { wrapper } = mountPanel({
      formData: { shuffle: false, stratify_mode: 'none', task_type: 'regression' },
      responseData: { split_config: COMPLETE },
    });

    expect(wrapper.vm.splitConfig.shuffle).toBe(false);
    expect(wrapper.vm.splitConfig.stratify_mode).toBe('none');
    expect(wrapper.vm.splitConfig.task_type).toBe('regression');
  });

  it('does not let the form override an incomplete run', () => {
    const { wrapper } = mountPanel({
      formData: { shuffle: false },
      responseData: { split_config: { ...COMPLETE, status: 'pending' } },
    });

    expect(wrapper.vm.splitConfig.shuffle).toBe(true);
    expect(wrapper.vm.hasRunResult).toBe(false);
  });

  it('reports nothing when the response carries no split config', () => {
    const { wrapper } = mountPanel({ responseData: { stats: {} } });

    expect(wrapper.vm.splitConfig).toBeNull();
    expect(wrapper.vm.hasRunResult).toBe(false);
  });

  it('parses a response that arrived as a JSON string', () => {
    const { wrapper } = mountPanel({
      responseData: JSON.stringify({ split_config: COMPLETE }),
    });

    expect(wrapper.vm.splitConfig.train_rows).toBe(300);
  });

  it('does not blow up on a response that is not valid JSON', () => {
    const { wrapper } = mountPanel({ responseData: '{not json' });

    expect(wrapper.vm.outputResponseData).toBeNull();
    expect(wrapper.vm.splitConfig).toBeNull();
  });

  it('picks the first field the response actually carries', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.pickResponseField({ train_rows: 5 }, 'train_rows', 'trainRows')).toBe(5);
    expect(wrapper.vm.pickResponseField({ trainRows: 5 }, 'train_rows', 'trainRows')).toBe(5);
    expect(wrapper.vm.pickResponseField({ train_rows: 0 }, 'train_rows', 'trainRows')).toBe(0);
    expect(wrapper.vm.pickResponseField(null, 'train_rows', 'trainRows')).toBeUndefined();
  });

  it('changes the summary key when the result changes', () => {
    const { wrapper } = mountPanel({ responseData: { split_config: COMPLETE } });
    const before = wrapper.vm.splitSummaryKey;

    wrapper.vm.summaryRevision += 1;

    expect(wrapper.vm.splitSummaryKey).not.toBe(before);
  });
});

describe('the placeholder before a split exists', () => {
  it('explains what to do', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.resultPlaceholderMessage).toContain('Apply split');
  });

  it('prefers a message the backend sent', () => {
    const { wrapper } = mountPanel({ responseData: { message: 'Run the parent node first.' } });

    expect(wrapper.vm.resultPlaceholderMessage).toBe('Run the parent node first.');
  });

  it('goes away once a split exists', () => {
    const { wrapper } = mountPanel({
      responseData: { split_config: { status: 'complete', train_rows: 1 } },
    });

    expect(wrapper.vm.resultPlaceholderMessage).toBe('');
  });

  it('goes away while a run is in flight', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.running = true;

    expect(wrapper.vm.resultPlaceholderMessage).toBe('');
  });
});

describe('clearing the panel', () => {
  it('puts every setting back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        test_size: 0.4,
        train_size: 0.6,
        random_state: 7,
        shuffle: false,
        stratify_mode: 'column',
        task_type: 'regression',
        stratify_column: 'churned',
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.testSize).toBe(0.25);
    expect(wrapper.vm.trainSize).toBeNull();
    expect(wrapper.vm.randomState).toBe(42);
    expect(wrapper.vm.shuffle).toBe(true);
    expect(wrapper.vm.stratifyMode).toBe('auto');
    expect(wrapper.vm.taskType).toBe('auto');
    expect(wrapper.vm.stratifyColumn).toBeNull();
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { test_size: 0.4 } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.testSize).toBe(0.4);
  });
});
