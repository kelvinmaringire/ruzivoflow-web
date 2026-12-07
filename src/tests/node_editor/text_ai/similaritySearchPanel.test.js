import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import SimilaritySearch from 'src/components/Editor/TextAI/SimilaritySearch.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Similarity Search panel.
 *
 * The guard worth testing hardest is the incompatible-vectors one: pointing
 * this node at TF-IDF vectors produces scores that sort convincingly and mean
 * nothing, so the panel has to refuse before the run rather than let the
 * server explain afterwards. The other is the unset minimum score — sending 0
 * instead of nothing silently drops every negative cosine match, which is a
 * different search from the one the user asked for.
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

const NODE_ITEM_ID = 122;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {},
  responseData = null,
  connected = true,
  columns = ['text'],
  upstreamResponse = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'search1',
      workflow: WORKFLOW_ID,
      name: 'Similarity Search',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'embed1',
      workflow: WORKFLOW_ID,
      name: 'Text Embedding',
      response_data: {
        stats: { rows: 8, columns: columns.length, column_names: columns },
        ...(upstreamResponse || {}),
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'embed1', targetId: 'search1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(SimilaritySearch, {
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

  it('still will not search without a query', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.hasUpstreamData).toBe(true);
    expect(wrapper.vm.canApply).toBe(false);
  });

  it('is ready once a query is typed', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = 'how do I reset my password';

    expect(wrapper.vm.canApply).toBe(true);
  });

  it('treats a whitespace query as no query', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = '   ';

    expect(wrapper.vm.canApply).toBe(false);
  });
});

describe('refusing vectors the query cannot be compared against', () => {
  const withVectors = (provider) => ({
    responseData: { vector_columns_available: ['embedding'] },
    upstreamResponse: { embedding_stats: { provider } },
  });

  it('blocks the search when the vectors came from tfidf', async () => {
    const wrapper = mountPanel(withVectors('tfidf'));
    wrapper.vm.query = 'reset password';
    wrapper.vm.vectorColumn = 'embedding';
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.incompatibleVectors).toBe(true);
    expect(wrapper.vm.canApply).toBe(false);
    expect(wrapper.text()).toContain('meaningless');
  });

  it('allows spaCy vectors', () => {
    const wrapper = mountPanel(withVectors('spacy'));
    wrapper.vm.query = 'reset password';
    wrapper.vm.vectorColumn = 'embedding';

    expect(wrapper.vm.incompatibleVectors).toBe(false);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('does not fire when no vector column is chosen', () => {
    const wrapper = mountPanel(withVectors('tfidf'));
    wrapper.vm.query = 'reset password';

    expect(wrapper.vm.incompatibleVectors).toBe(false);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('reads the provider the backend reported on connection', () => {
    const wrapper = mountPanel({
      responseData: {
        vector_columns_available: ['embedding'],
        upstream_embedding_provider: 'tfidf',
      },
    });
    wrapper.vm.vectorColumn = 'embedding';

    expect(wrapper.vm.upstreamProvider).toBe('tfidf');
    expect(wrapper.vm.incompatibleVectors).toBe(true);
  });

  it('says there is nothing to reuse when no vectors are upstream', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.vectorColumnOptions).toEqual([]);
    expect(wrapper.vm.vectorHint).toContain('embed the text itself');
  });
});

describe('the payload sent on search', () => {
  it('carries the query and the settings', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = '  how do I reset my password  ';
    wrapper.vm.metric = 'euclidean';
    wrapper.vm.topK = 5;

    expect(wrapper.vm.buildFormPayload()).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      query: 'how do I reset my password',
      metric: 'euclidean',
      top_k: 5,
      output_column: 'similarity',
      include_rank: true,
    });
  });

  it('leaves the minimum score out entirely when it is unset', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = 'x';

    expect(wrapper.vm.buildFormPayload().min_similarity).toBeUndefined();
  });

  it('sends a zero minimum when that is what was asked for', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = 'x';
    wrapper.vm.minSimilarity = 0;

    expect(wrapper.vm.buildFormPayload().min_similarity).toBe(0);
  });

  it('sends the columns only when they were chosen', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });
    wrapper.vm.query = 'x';

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();
    expect(wrapper.vm.buildFormPayload().vector_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });

  it('keeps a zero result count, which means everything', () => {
    const wrapper = mountPanel();
    wrapper.vm.query = 'x';
    wrapper.vm.topK = 0;

    expect(wrapper.vm.buildFormPayload().top_k).toBe(0);
  });
});

describe('reopening a configured node', () => {
  it('restores the query and the settings', () => {
    const wrapper = mountPanel({
      formData: {
        query: 'how do I reset my password',
        metric: 'dot',
        top_k: 25,
        min_similarity: 0.6,
        text_column: 'body',
        vector_column: 'embedding',
        include_rank: false,
      },
      columns: ['text', 'body'],
      responseData: { vector_columns_available: ['embedding'] },
    });

    expect(wrapper.vm.query).toBe('how do I reset my password');
    expect(wrapper.vm.metric).toBe('dot');
    expect(wrapper.vm.topK).toBe(25);
    expect(wrapper.vm.minSimilarity).toBe(0.6);
    expect(wrapper.vm.textColumn).toBe('body');
    expect(wrapper.vm.vectorColumn).toBe('embedding');
    expect(wrapper.vm.includeRank).toBe(false);
  });
});

describe('reading the results', () => {
  const stats = {
    query: 'How can I reset my password?',
    metric: 'cosine',
    corpus_rows: 8,
    returned_rows: 3,
    best_similarity: 0.8316,
    dimensions: 300,
    model: 'en_core_web_md',
    vectors: 'embedded here',
    matches: [
      { rank: 1, text: 'I forgot my login password', similarity: 0.8316 },
      { rank: 2, text: 'Where do I change my password?', similarity: 0.7418 },
      { rank: 3, text: 'Help me recover my account', similarity: 0.2720 },
    ],
  };

  it('lists the ranked matches', () => {
    const wrapper = mountPanel({ responseData: { search_stats: stats } });

    expect(wrapper.vm.matches).toHaveLength(3);
    expect(wrapper.text()).toContain('Top matches');
    expect(wrapper.text()).toContain('I forgot my login password');
  });

  it('summarises how much was searched', () => {
    const wrapper = mountPanel({ responseData: { search_stats: stats } });

    expect(wrapper.vm.resultSummary).toContain('3 of 8 rows');
    expect(wrapper.vm.resultSummary).toContain('cosine');
  });

  it('says so when nothing cleared the minimum', () => {
    const wrapper = mountPanel({
      responseData: {
        search_stats: {
          ...stats, returned_rows: 0, best_similarity: null, matches: [],
        },
      },
    });

    expect(wrapper.vm.matches).toEqual([]);
    expect(wrapper.text()).toContain('Nothing scored above the minimum');
  });

  it('warns when the pipeline had no word vectors to search with', () => {
    const wrapper = mountPanel({
      responseData: {
        search_stats: { ...stats, vector_source: 'contextual' },
      },
    });

    expect(wrapper.text()).toContain('no word vectors');
  });

  it('grades the scores by strength', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.scoreColour(0.9)).toBe('positive');
    expect(wrapper.vm.scoreColour(0.5)).toBe('warning');
    expect(wrapper.vm.scoreColour(0.1)).toBe('grey-7');
  });

  it('does not pretend a dot product score has a fixed meaning', () => {
    /** It is unbounded, so a fixed threshold would colour everything alike. */
    const wrapper = mountPanel();
    wrapper.vm.metric = 'dot';

    expect(wrapper.vm.scoreColour(30)).toBe('grey-7');
  });

  it('formats a missing score rather than printing null', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.formatScore(null)).toBe('—');
    expect(wrapper.vm.formatScore(0.8316)).toBe('0.832');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.searchStats).toBeNull();
    expect(wrapper.vm.matches).toEqual([]);
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        query: 'something',
        metric: 'dot',
        top_k: 50,
        min_similarity: 0.9,
        text_column: 'body',
        include_rank: false,
      },
      columns: ['text', 'body'],
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.query).toBe('');
    expect(wrapper.vm.metric).toBe('cosine');
    expect(wrapper.vm.topK).toBe(10);
    expect(wrapper.vm.minSimilarity).toBeNull();
    expect(wrapper.vm.textColumn).toBeNull();
    expect(wrapper.vm.includeRank).toBe(true);
  });
});
