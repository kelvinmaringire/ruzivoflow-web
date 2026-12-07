import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import Tokenizer from 'src/components/Editor/TextAI/Tokenizer.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Tokenizer panel.
 *
 * The tokenizing itself lives in the backend node. What the panel owns is the
 * payload — in particular that each mode's own options travel only with that
 * mode, so an abandoned subword merge count does not linger in formData for
 * Save Code and the AI Assistant to read as configuration that matters.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(() => Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 77;
const WORKFLOW_ID = 1;
const MODES = ['word', 'sentence', 'subword', 'character'];

function mountPanel({
  formData = {}, responseData = null, connected = true, columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'tok1',
      workflow: WORKFLOW_ID,
      name: 'Tokenizer',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'cleaner1',
      workflow: WORKFLOW_ID,
      name: 'Text Cleaner',
      response_data: {
        stats: { rows: 3, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'cleaner1', targetId: 'tok1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(Tokenizer, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('needing something upstream', () => {
  it('says so when nothing is connected', () => {
    const wrapper = mountPanel({ connected: false });

    expect(wrapper.vm.hasUpstreamData).toBe(false);
    expect(wrapper.vm.canApply).toBe(false);
    expect(wrapper.text()).toContain('Connect this node');
  });

  it('is ready once an upstream node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.canApply).toBe(true);
  });
});

describe('the modes it offers', () => {
  it('offers exactly the four the backend supports', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.MODES.map((m) => m.value)).toEqual(MODES);
  });

  it('starts on word', () => {
    expect(mountPanel().vm.mode).toBe('word');
  });

  it('gives every mode a description and a worked example', () => {
    const wrapper = mountPanel();

    wrapper.vm.MODES.forEach((option) => {
      expect(option.label, option.value).toBeTruthy();
      expect(option.description, option.value).toBeTruthy();
      expect(option.example, option.value).toContain('→');
    });
  });
});

describe('the payload sent on apply', () => {
  it('always carries the mode and the output shape', () => {
    const wrapper = mountPanel();
    wrapper.vm.mode = 'sentence';

    const payload = wrapper.vm.buildFormPayload();

    expect(payload.node_item_id).toBe(NODE_ITEM_ID);
    expect(payload.mode).toBe('sentence');
    expect(payload.output_mode).toBe('column');
  });

  it('sends the column only when one was chosen', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });

  it('carries the merge count only in subword mode', () => {
    const wrapper = mountPanel();
    wrapper.vm.numMerges = 500;

    expect(wrapper.vm.buildFormPayload().num_merges).toBeUndefined();

    wrapper.vm.mode = 'subword';
    expect(wrapper.vm.buildFormPayload().num_merges).toBe(500);
  });

  it('carries the punctuation toggle only in word mode', () => {
    const wrapper = mountPanel();
    wrapper.vm.includePunctuation = true;

    expect(wrapper.vm.buildFormPayload().include_punctuation).toBe(true);

    wrapper.vm.mode = 'character';
    expect(wrapper.vm.buildFormPayload().include_punctuation).toBeUndefined();
  });

  it('carries the whitespace toggle only in character mode', () => {
    const wrapper = mountPanel();
    wrapper.vm.includeWhitespace = true;

    expect(wrapper.vm.buildFormPayload().include_whitespace).toBeUndefined();

    wrapper.vm.mode = 'character';
    expect(wrapper.vm.buildFormPayload().include_whitespace).toBe(true);
  });

  it('leaves a toggle out entirely when it is off', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().include_punctuation).toBeUndefined();
  });

  it('falls back to the default merge count when the field was emptied', () => {
    const wrapper = mountPanel();
    wrapper.vm.mode = 'subword';
    wrapper.vm.numMerges = null;

    expect(wrapper.vm.buildFormPayload().num_merges).toBe(300);
  });
});

describe('warning about a merge count the backend would clamp', () => {
  it('says nothing about a sensible value', () => {
    const wrapper = mountPanel();
    wrapper.vm.numMerges = 300;

    expect(wrapper.vm.mergesError).toBeNull();
  });

  it('flags one below the minimum', () => {
    const wrapper = mountPanel();
    wrapper.vm.numMerges = 2;

    expect(wrapper.vm.mergesError).toContain('10');
  });

  it('flags one above the maximum', () => {
    const wrapper = mountPanel();
    wrapper.vm.numMerges = 99999;

    expect(wrapper.vm.mergesError).toContain('5000');
  });
});

describe('reopening a configured node', () => {
  it('restores the saved settings', () => {
    const wrapper = mountPanel({
      formData: {
        mode: 'subword',
        num_merges: 120,
        output_mode: 'rows',
        text_column: 'body',
      },
      columns: ['text', 'body'],
    });

    expect(wrapper.vm.mode).toBe('subword');
    expect(wrapper.vm.numMerges).toBe(120);
    expect(wrapper.vm.outputMode).toBe('rows');
    expect(wrapper.vm.textColumn).toBe('body');
  });

  it('restores a toggle that was on', () => {
    const wrapper = mountPanel({
      formData: { mode: 'word', include_punctuation: true },
    });

    expect(wrapper.vm.includePunctuation).toBe(true);
  });
});

describe('the columns it offers', () => {
  it('prefers the text columns the backend identified', () => {
    const wrapper = mountPanel({
      responseData: { text_columns_available: ['text'] },
      columns: ['segment_index', 'text', 'words'],
    });

    expect(wrapper.vm.columnOptions.map((o) => o.value)).toEqual(['text']);
  });

  it('falls back to every upstream column before the node has run', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });

    expect(wrapper.vm.columnOptions.map((o) => o.value)).toEqual(['text', 'body']);
  });
});

describe('reading the result', () => {
  it('reports the vocabulary the node found', () => {
    const wrapper = mountPanel({
      responseData: {
        token_stats: {
          mode: 'word',
          total_tokens: 1200,
          unique_tokens: 340,
          mean_tokens_per_row: 12.5,
          top_tokens: [{ token: 'the', count: 90 }, { token: 'and', count: 61 }],
        },
      },
    });

    expect(wrapper.vm.tokenStats.total_tokens).toBe(1200);
    expect(wrapper.vm.topTokens).toHaveLength(2);
  });

  it('shows the example the node returned', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text',
          text: 'I love RuzivoFlow',
          tokens: ['I', 'love', 'RuzivoFlow'],
          token_count: 3,
          truncated: false,
        },
      },
    });

    expect(wrapper.vm.sample.tokens).toEqual(['I', 'love', 'RuzivoFlow']);
    expect(wrapper.text()).toContain('Example');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.tokenStats).toBeNull();
    expect(wrapper.vm.sample).toBeNull();
    expect(wrapper.vm.topTokens).toEqual([]);
  });

  it('describes the output shape that is currently selected', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.outputShapeHint).toContain('tokens column');

    wrapper.vm.outputMode = 'rows';
    expect(wrapper.vm.outputShapeHint).toContain('One row per token');
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        mode: 'subword',
        num_merges: 900,
        output_mode: 'rows',
        text_column: 'body',
        include_punctuation: true,
      },
      columns: ['text', 'body'],
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.mode).toBe('word');
    expect(wrapper.vm.numMerges).toBe(300);
    expect(wrapper.vm.outputMode).toBe('column');
    expect(wrapper.vm.textColumn).toBeNull();
    expect(wrapper.vm.includePunctuation).toBe(false);
  });
});
