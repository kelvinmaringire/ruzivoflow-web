import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import SentimentAnalysis from 'src/components/Editor/TextAI/SentimentAnalysis.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Sentiment Analysis panel.
 *
 * Two things are worth guarding. The domain-word editor is the node's escape
 * hatch from a lexicon that does not know the user's vocabulary, so a
 * half-typed row must never reach the backend as a broken lexicon. And the
 * "rows with no sentiment words" warning is what tells someone the lexicon
 * does not cover their data at all — it has to fire on the right threshold.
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

const NODE_ITEM_ID = 111;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {}, responseData = null, connected = true, columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'mood1',
      workflow: WORKFLOW_ID,
      name: 'Sentiment Analysis',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'cleaner1',
      workflow: WORKFLOW_ID,
      name: 'Text Cleaner',
      response_data: {
        stats: { rows: 10, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'cleaner1', targetId: 'mood1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(SentimentAnalysis, {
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
    expect(mountPanel().vm.canApply).toBe(true);
  });
});

describe('the scale', () => {
  it('offers both scales and defaults to three point', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.SCALE_OPTIONS.map((o) => o.value)).toEqual(['three', 'five']);
    expect(wrapper.vm.scale).toBe('three');
  });

  it('describes which labels the chosen scale produces', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.scaleHint).toContain('Negative, Neutral, Positive');

    wrapper.vm.scale = 'five';
    expect(wrapper.vm.scaleHint).toContain('Very Negative');
  });

  it('carries the strong band only for the scale that reads it', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().strong_band).toBeUndefined();

    wrapper.vm.scale = 'five';
    expect(wrapper.vm.buildFormPayload().strong_band).toBe(0.72);
  });
});

describe('the domain-word editor', () => {
  it('starts empty', () => {
    expect(mountPanel().vm.lexiconEntries).toEqual([]);
  });

  it('adds and removes terms', () => {
    const wrapper = mountPanel();

    wrapper.vm.addTerm();
    wrapper.vm.addTerm();
    expect(wrapper.vm.lexiconEntries).toHaveLength(2);

    wrapper.vm.removeTerm(0);
    expect(wrapper.vm.lexiconEntries).toHaveLength(1);
  });

  it('sends the terms as a lexicon map', () => {
    const wrapper = mountPanel();
    wrapper.vm.addTerm();
    wrapper.vm.lexiconEntries[0].word = 'sick';
    wrapper.vm.lexiconEntries[0].score = 0.8;

    expect(wrapper.vm.buildFormPayload().extra_lexicon).toEqual({ sick: 0.8 });
  });

  it('sends nothing at all when no term was filled in', () => {
    const wrapper = mountPanel();
    wrapper.vm.addTerm();

    expect(wrapper.vm.buildFormPayload().extra_lexicon).toBeUndefined();
  });

  it('drops a half-typed row rather than sending a broken lexicon', () => {
    const wrapper = mountPanel();
    wrapper.vm.addTerm();
    wrapper.vm.lexiconEntries[0].word = 'sick';
    wrapper.vm.lexiconEntries[0].score = 0.8;
    wrapper.vm.addTerm();

    expect(wrapper.vm.buildFormPayload().extra_lexicon).toEqual({ sick: 0.8 });
  });

  it('refuses to run while a term has a score outside the scale', () => {
    const wrapper = mountPanel();
    wrapper.vm.addTerm();
    wrapper.vm.lexiconEntries[0].word = 'sick';
    wrapper.vm.lexiconEntries[0].score = 40;

    expect(wrapper.vm.canApply).toBe(false);
  });

  it('accepts the ends of the scale', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.isValidScore(-1)).toBe(true);
    expect(wrapper.vm.isValidScore(1)).toBe(true);
    expect(wrapper.vm.isValidScore(1.1)).toBe(false);
    expect(wrapper.vm.isValidScore('abc')).toBe(false);
  });

  it('trims the word before sending it', () => {
    const wrapper = mountPanel();
    wrapper.vm.addTerm();
    wrapper.vm.lexiconEntries[0].word = '  chargeback  ';
    wrapper.vm.lexiconEntries[0].score = -0.8;

    expect(wrapper.vm.buildFormPayload().extra_lexicon).toEqual({ chargeback: -0.8 });
  });
});

describe('the payload sent on analyse', () => {
  it('carries the settings the backend reads', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload()).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      scale: 'three',
      output_column: 'sentiment',
      neutral_band: 0.25,
      include_score: true,
      include_polarity: true,
    });
  });

  it('sends the column only when one was chosen', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });

  it('refuses to run without an output column name', () => {
    const wrapper = mountPanel();
    wrapper.vm.outputColumn = '';

    expect(wrapper.vm.canApply).toBe(false);
  });

  it('warns about a band the backend would clamp', () => {
    const wrapper = mountPanel();
    wrapper.vm.neutralBand = 5;

    expect(wrapper.vm.bandError).toContain('0-1');
  });
});

describe('reopening a configured node', () => {
  it('restores the settings and the domain words', () => {
    const wrapper = mountPanel({
      formData: {
        scale: 'five',
        neutral_band: 0.4,
        strong_band: 0.8,
        output_column: 'mood',
        include_polarity: false,
        extra_lexicon: { sick: 0.8, chargeback: -0.9 },
      },
    });

    expect(wrapper.vm.scale).toBe('five');
    expect(wrapper.vm.neutralBand).toBe(0.4);
    expect(wrapper.vm.strongBand).toBe(0.8);
    expect(wrapper.vm.outputColumn).toBe('mood');
    expect(wrapper.vm.includePolarity).toBe(false);
    expect(wrapper.vm.lexiconEntries).toHaveLength(2);
    expect(wrapper.vm.lexiconEntries[0]).toEqual({ word: 'sick', score: 0.8 });
  });
});

describe('reading the result', () => {
  const stats = {
    scale: 'three',
    labels: ['Negative', 'Neutral', 'Positive'],
    label_counts: { Negative: 2, Neutral: 3, Positive: 5 },
    rows: 10,
    mean_polarity: 0.21,
    rows_without_sentiment_words: 1,
    top_terms: [{ term: 'good', count: 4 }],
  };

  it('shows the distribution', () => {
    const wrapper = mountPanel({ responseData: { sentiment_stats: stats } });

    expect(wrapper.vm.sentimentStats.label_counts.Positive).toBe(5);
    expect(wrapper.text()).toContain('Distribution');
  });

  it('does not warn when only a few rows lacked sentiment words', () => {
    const wrapper = mountPanel({ responseData: { sentiment_stats: stats } });

    expect(wrapper.vm.unmatchedIsHigh).toBe(false);
  });

  it('warns when most rows had no sentiment words at all', () => {
    const wrapper = mountPanel({
      responseData: {
        sentiment_stats: { ...stats, rows_without_sentiment_words: 8 },
      },
    });

    expect(wrapper.vm.unmatchedIsHigh).toBe(true);
    expect(wrapper.text()).toContain('may not cover this vocabulary');
  });

  it('shows the words that drove the example', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text',
          text: 'Excellent service',
          label: 'Positive',
          score: 0.8,
          polarity: 0.7,
          terms: [{
            term: 'Excellent', lemma: 'excellent', score: 0.85, negated: false,
          }],
        },
      },
    });

    expect(wrapper.vm.sample.terms).toHaveLength(1);
    expect(wrapper.text()).toContain('driven by');
  });

  it('says so when nothing in the row was in the lexicon', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: {
          column: 'text',
          text: 'The package arrived on Tuesday',
          label: 'Neutral',
          score: 1,
          polarity: 0,
          terms: [],
        },
      },
    });

    expect(wrapper.text()).toContain('Neutral by default, not by');
  });

  it('colours the labels by direction', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.labelColour('Very Positive')).toBe('positive');
    expect(wrapper.vm.labelColour('Negative')).toBe('negative');
    expect(wrapper.vm.labelColour('Neutral')).toBe('grey-7');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.sentimentStats).toBeNull();
    expect(wrapper.vm.sample).toBeNull();
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        scale: 'five',
        neutral_band: 0.4,
        output_column: 'mood',
        extra_lexicon: { sick: 0.8 },
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.scale).toBe('three');
    expect(wrapper.vm.neutralBand).toBe(0.25);
    expect(wrapper.vm.strongBand).toBe(0.72);
    expect(wrapper.vm.outputColumn).toBe('sentiment');
    expect(wrapper.vm.lexiconEntries).toEqual([]);
  });
});
