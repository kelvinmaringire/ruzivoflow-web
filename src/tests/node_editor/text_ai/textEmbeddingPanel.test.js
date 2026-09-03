import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import TextEmbedding from 'src/components/Editor/TextAI/TextEmbedding.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Text Embedding panel.
 *
 * Embedding is the slowest thing this node does — a pipeline load and a walk
 * over every row — so the tests concentrate on the guard: `execute_embedding`
 * must be false on every path except the Embed button, or editing a setting
 * would re-embed the whole table. The second focus is the semantic/lexical
 * split, which is the difference between a workflow that works and one that
 * runs perfectly and answers the wrong question.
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

const NODE_ITEM_ID = 88;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {}, responseData = null, connected = true, columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'embed1',
      workflow: WORKFLOW_ID,
      name: 'Text Embedding',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'cleaner1',
      workflow: WORKFLOW_ID,
      name: 'Text Cleaner',
      response_data: {
        stats: { rows: 5, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'cleaner1', targetId: 'embed1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  const wrapper = mount(TextEmbedding, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  wrapper.store = store;
  return wrapper;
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
    expect(mountPanel().vm.canApply).toBe(true);
  });
});

describe('not re-embedding by accident', () => {
  it('never sets the execute flag when only saving settings', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload(false).execute_embedding).toBe(false);
  });

  it('defaults to not executing when nothing is passed', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().execute_embedding).toBe(false);
  });

  it('sets the execute flag only for the Embed button', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload(true).execute_embedding).toBe(true);
  });

  it('clearing the panel does not leave the execute flag set', () => {
    const wrapper = mountPanel({
      formData: { provider: 'spacy', execute_embedding: true },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.store.node_items[0].formData.execute_embedding).toBe(false);
  });

  it('says the semantic provider is free but not instant', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.runHint).toContain('free');
    expect(wrapper.vm.runHint).toContain('press Embed');
  });

  it('says the lexical provider is free too', () => {
    const wrapper = mountPanel();
    wrapper.vm.provider = 'tfidf';

    expect(wrapper.vm.runHint).toContain('free');
  });
});

describe('the provider choice', () => {
  it('offers both providers and labels which is semantic', () => {
    const wrapper = mountPanel();

    const providers = wrapper.vm.PROVIDERS;
    expect(providers.map((p) => p.value)).toEqual(['spacy', 'tfidf']);
    expect(providers.find((p) => p.value === 'spacy').semantic).toBe(true);
    expect(providers.find((p) => p.value === 'tfidf').semantic).toBe(false);
  });

  it('defaults to the semantic one', () => {
    expect(mountPanel().vm.provider).toBe('spacy');
  });

  it('warns plainly when the lexical provider is chosen', async () => {
    const wrapper = mountPanel();
    wrapper.vm.provider = 'tfidf';
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('compares');
  });

  it('carries the spaCy settings only for the provider that reads them', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().spacy_model).toBe('en_core_web_md');
    expect(wrapper.vm.buildFormPayload().pooling).toBe('content');

    wrapper.vm.provider = 'tfidf';
    expect(wrapper.vm.buildFormPayload().spacy_model).toBeUndefined();
    expect(wrapper.vm.buildFormPayload().pooling).toBeUndefined();
  });
});

describe('the spaCy pipeline', () => {
  it('names the install command for the model it is set to', async () => {
    // This is the node's one failure a user cannot fix from the panel, so the
    // panel says which model the server needs before a run fails, not after.
    const wrapper = mountPanel();
    wrapper.vm.spacyModel = 'en_core_web_lg';
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain('python -m spacy download en_core_web_lg');
  });

  it('says nothing about models when the lexical provider is chosen', async () => {
    const wrapper = mountPanel();
    wrapper.vm.provider = 'tfidf';
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).not.toContain('spacy download');
  });

  it('reports when a pipeline had no word vectors to use', () => {
    // en_core_web_sm falls back to contextual tensors. They work, and they are
    // weaker — a result that disappoints for a nameable reason beats a mystery.
    const wrapper = mountPanel({
      responseData: {
        embedding_stats: {
          semantic: true,
          model: 'en_core_web_sm',
          vector_source: 'contextual',
          dimensions: 96,
          rows_embedded: 5,
          empty_rows: 0,
          similar_pairs: [],
        },
      },
    });

    expect(wrapper.text()).toContain('no word vectors');
  });

  it('reports when the vector was reduced below the model width', () => {
    const wrapper = mountPanel({
      responseData: {
        embedding_stats: {
          semantic: true,
          model: 'en_core_web_md',
          vector_source: 'static',
          native_dimensions: 300,
          dimensions: 64,
          reduced: true,
          rows_embedded: 5,
          empty_rows: 0,
          similar_pairs: [],
        },
      },
    });

    expect(wrapper.text()).toContain('reduced to');
  });
});

describe('the payload sent on embed', () => {
  it('carries the settings the backend reads', () => {
    const wrapper = mountPanel();
    wrapper.vm.dimensions = 128;
    wrapper.vm.outputMode = 'columns';

    const payload = wrapper.vm.buildFormPayload(true);

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      provider: 'spacy',
      dimensions: 128,
      output_mode: 'columns',
      output_column: 'embedding',
      normalize: true,
      execute_embedding: true,
    });
  });

  it('sends the column only when one was chosen', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });

  it('falls back to the default width when the field was emptied', () => {
    const wrapper = mountPanel();
    wrapper.vm.dimensions = null;

    expect(wrapper.vm.buildFormPayload().dimensions).toBe(300);
  });
});

describe('guarding the column explosion', () => {
  it('refuses to run when the vector is wider than the column limit', async () => {
    const wrapper = mountPanel();
    wrapper.vm.provider = 'tfidf';
    wrapper.vm.outputMode = 'columns';
    wrapper.vm.dimensions = 3072;
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.tooManyColumns).toBe(true);
    expect(wrapper.vm.canApply).toBe(false);
    expect(wrapper.text()).toContain('column limit');
  });

  it('allows the same width as a single JSON column', () => {
    const wrapper = mountPanel();
    wrapper.vm.provider = 'tfidf';
    wrapper.vm.outputMode = 'vector';
    wrapper.vm.dimensions = 3072;

    expect(wrapper.vm.tooManyColumns).toBe(false);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('does not warn about a width spaCy would cap anyway', () => {
    // The backend never gives more than the model's own 300 columns, so
    // warning about 3072 here would be a warning about something that cannot
    // happen — and would block a run that would have worked.
    const wrapper = mountPanel();
    wrapper.vm.outputMode = 'columns';
    wrapper.vm.dimensions = 3072;

    expect(wrapper.vm.effectiveDimensions).toBe(300);
    expect(wrapper.vm.tooManyColumns).toBe(false);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('refuses to run without a column name, which would overwrite silently', () => {
    const wrapper = mountPanel();
    wrapper.vm.outputColumn = '';

    expect(wrapper.vm.canApply).toBe(false);
  });
});

describe('warning about a width the backend would clamp', () => {
  it('says nothing about a sensible value', () => {
    const wrapper = mountPanel();
    wrapper.vm.dimensions = 300;

    expect(wrapper.vm.dimensionsError).toBeNull();
  });

  it('flags one below the minimum', () => {
    const wrapper = mountPanel();
    wrapper.vm.dimensions = 2;

    expect(wrapper.vm.dimensionsError).toContain('8');
  });

  it('flags one above the maximum', () => {
    const wrapper = mountPanel();
    wrapper.vm.dimensions = 99999;

    expect(wrapper.vm.dimensionsError).toContain('3072');
  });
});

describe('reopening a configured node', () => {
  it('restores the saved settings', () => {
    const wrapper = mountPanel({
      formData: {
        provider: 'tfidf',
        dimensions: 64,
        output_mode: 'columns',
        output_column: 'vec',
        normalize: false,
        text_column: 'body',
      },
      columns: ['text', 'body'],
    });

    expect(wrapper.vm.provider).toBe('tfidf');
    expect(wrapper.vm.dimensions).toBe(64);
    expect(wrapper.vm.outputMode).toBe('columns');
    expect(wrapper.vm.outputColumn).toBe('vec');
    expect(wrapper.vm.normalize).toBe(false);
    expect(wrapper.vm.textColumn).toBe('body');
  });

  it('restores the pipeline and the pooling', () => {
    const wrapper = mountPanel({
      formData: { provider: 'spacy', spacy_model: 'en_core_web_sm', pooling: 'mean' },
    });

    expect(wrapper.vm.spacyModel).toBe('en_core_web_sm');
    expect(wrapper.vm.pooling).toBe('mean');
  });
});

describe('reading the result', () => {
  it('shows the similar pairs that prove the vectors mean something', () => {
    const wrapper = mountPanel({
      responseData: {
        embedding_stats: {
          provider: 'spacy',
          semantic: true,
          model: 'en_core_web_md',
          dimensions: 256,
          rows_embedded: 5,
          empty_rows: 0,
          similar_pairs: [{
            row_a: 0,
            row_b: 1,
            similarity: 0.91,
            text_a: 'I love this phone',
            text_b: 'This smartphone is great',
          }],
        },
      },
    });

    expect(wrapper.vm.similarPairs).toHaveLength(1);
    expect(wrapper.vm.similarPairs[0].similarity).toBe(0.91);
    expect(wrapper.text()).toContain('Most similar rows');
  });

  it('reports whether the vectors it produced were semantic', () => {
    const wrapper = mountPanel({
      responseData: {
        embedding_stats: {
          semantic: false,
          model: 'tfidf+svd',
          dimensions: 64,
          rows_embedded: 5,
          empty_rows: 0,
          similar_pairs: [],
        },
      },
    });

    expect(wrapper.vm.embeddingStats.semantic).toBe(false);
    expect(wrapper.text()).toContain('tfidf+svd');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.embeddingStats).toBeNull();
    expect(wrapper.vm.similarPairs).toEqual([]);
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
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        provider: 'tfidf',
        dimensions: 64,
        output_mode: 'columns',
        output_column: 'vec',
        normalize: false,
        text_column: 'body',
      },
      columns: ['text', 'body'],
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.provider).toBe('spacy');
    expect(wrapper.vm.dimensions).toBe(300);
    expect(wrapper.vm.spacyModel).toBe('en_core_web_md');
    expect(wrapper.vm.pooling).toBe('content');
    expect(wrapper.vm.outputMode).toBe('vector');
    expect(wrapper.vm.outputColumn).toBe('embedding');
    expect(wrapper.vm.normalize).toBe(true);
    expect(wrapper.vm.textColumn).toBeNull();
  });
});
