import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import TextCleaner from 'src/components/Editor/TextAI/TextCleaner.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Text Cleaner panel.
 *
 * The cleaning itself lives in the backend node and is tested there. What the
 * panel has to get right is the payload it sends — which operations are on,
 * and which optional fields travel with them — plus not offering to run at all
 * when there is nothing upstream to run against.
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

const NODE_ITEM_ID = 55;
const WORKFLOW_ID = 1;

/** The twelve operations, in the order the backend applies them. */
const EXECUTION_ORDER = [
  'remove_html',
  'normalize_unicode',
  'remove_urls',
  'remove_emails',
  'remove_emojis',
  'strip_accents',
  'lowercase',
  'remove_punctuation',
  'remove_special_characters',
  'remove_stopwords',
  'collapse_spaces',
  'normalize_whitespace',
];

function upstream({ columns = ['text'], textColumns = null } = {}) {
  return {
    id: 1,
    html_id: 'loader1',
    workflow: WORKFLOW_ID,
    name: 'Text Loader',
    response_data: {
      stats: { rows: 3, columns: columns.length, column_names: columns },
      ...(textColumns ? { text_columns_available: textColumns } : {}),
    },
  };
}

function mountPanel({
  formData = {}, responseData = null, connected = true, columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'cleaner1',
      workflow: WORKFLOW_ID,
      name: 'Text Cleaner',
      formData,
      response_data: responseData,
    },
    ...(connected ? [upstream({ columns })] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'loader1', targetId: 'cleaner1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(TextCleaner, {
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

    expect(wrapper.vm.hasUpstreamData).toBe(true);
    expect(wrapper.vm.canApply).toBe(true);
  });
});

describe('the operation list', () => {
  it('is rendered in the order the backend applies them', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.OPERATIONS.map((op) => op.name)).toEqual(EXECUTION_ORDER);
  });

  it('starts with everything switched off', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.enabledCount).toBe(0);
    expect(Object.values(wrapper.vm.operations).every((on) => on === false)).toBe(true);
  });

  it('warns that nothing would happen when nothing is ticked', () => {
    const wrapper = mountPanel();

    expect(wrapper.text()).toContain('pass through unchanged');
  });

  it('gives every operation a description and an example', () => {
    const wrapper = mountPanel();

    wrapper.vm.OPERATIONS.forEach((op) => {
      expect(op.label, op.name).toBeTruthy();
      expect(op.description, op.name).toBeTruthy();
      expect(op.example, op.name).toBeTruthy();
    });
  });
});

describe('presets', () => {
  it('switches on exactly the operations the preset names', () => {
    const wrapper = mountPanel();
    const basic = wrapper.vm.PRESETS.find((p) => p.name === 'Basic tidy');

    wrapper.vm.applyPreset(basic);

    const on = EXECUTION_ORDER.filter((name) => wrapper.vm.operations[name]);
    expect(on).toEqual(basic.operations);
  });

  it('replaces the previous selection rather than adding to it', () => {
    const wrapper = mountPanel();
    wrapper.vm.operations.remove_stopwords = true;

    wrapper.vm.applyPreset(wrapper.vm.PRESETS.find((p) => p.name === 'Basic tidy'));

    expect(wrapper.vm.operations.remove_stopwords).toBe(false);
  });

  it('only ever names real operations', () => {
    const wrapper = mountPanel();

    wrapper.vm.PRESETS.forEach((preset) => {
      preset.operations.forEach((name) => {
        expect(EXECUTION_ORDER, `${preset.name} → ${name}`).toContain(name);
      });
    });
  });

  it('clears everything', () => {
    const wrapper = mountPanel();
    wrapper.vm.operations.lowercase = true;

    wrapper.vm.clearOperations();

    expect(wrapper.vm.enabledCount).toBe(0);
  });
});

describe('the payload sent on apply', () => {
  it('sends the full operations map', () => {
    const wrapper = mountPanel();
    wrapper.vm.operations.lowercase = true;

    const payload = wrapper.vm.buildFormPayload();

    expect(payload.node_item_id).toBe(NODE_ITEM_ID);
    expect(payload.operations.lowercase).toBe(true);
    expect(payload.operations.remove_html).toBe(false);
    expect(Object.keys(payload.operations).sort()).toEqual([...EXECUTION_ORDER].sort());
  });

  it('sends the chosen columns', () => {
    const wrapper = mountPanel({ columns: ['text', 'source'] });
    wrapper.vm.textColumns = ['text'];

    expect(wrapper.vm.buildFormPayload().text_columns).toEqual(['text']);
  });

  it('sends no columns at all when none are chosen, meaning every text column', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().text_columns).toEqual([]);
  });

  it('carries extra stopwords only while stopword removal is on', () => {
    const wrapper = mountPanel();
    wrapper.vm.extraStopwords = ['product'];

    expect(wrapper.vm.buildFormPayload().extra_stopwords).toBeUndefined();

    wrapper.vm.operations.remove_stopwords = true;
    expect(wrapper.vm.buildFormPayload().extra_stopwords).toEqual(['product']);
  });

  it('carries the suffix only when writing to a new column', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().output_suffix).toBeUndefined();

    wrapper.vm.outputMode = 'new_column';
    expect(wrapper.vm.buildFormPayload().output_suffix).toBe('_clean');
  });

  it('refuses to apply a new-column mode with no suffix, which would overwrite', () => {
    const wrapper = mountPanel();
    wrapper.vm.outputMode = 'new_column';
    wrapper.vm.outputSuffix = '';

    expect(wrapper.vm.canApply).toBe(false);
  });
});

describe('reopening a configured node', () => {
  it('restores the ticked operations', () => {
    const wrapper = mountPanel({
      formData: {
        operations: { lowercase: true, remove_urls: true },
        output_mode: 'new_column',
        output_suffix: '_tidy',
        text_columns: ['text'],
      },
    });

    expect(wrapper.vm.operations.lowercase).toBe(true);
    expect(wrapper.vm.operations.remove_urls).toBe(true);
    expect(wrapper.vm.operations.remove_html).toBe(false);
    expect(wrapper.vm.outputMode).toBe('new_column');
    expect(wrapper.vm.outputSuffix).toBe('_tidy');
    expect(wrapper.vm.textColumns).toEqual(['text']);
  });

  it('understands a bare list of operation names, as the AI assistant writes them', () => {
    const wrapper = mountPanel({ formData: { operations: ['lowercase'] } });

    expect(wrapper.vm.operations.lowercase).toBe(true);
    expect(wrapper.vm.enabledCount).toBe(1);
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
    const wrapper = mountPanel({ columns: ['text', 'source'] });

    expect(wrapper.vm.columnOptions.map((o) => o.value)).toEqual(['text', 'source']);
  });
});

describe('reading the result', () => {
  it('reports how much was removed, as a share of the original', () => {
    const wrapper = mountPanel({
      responseData: {
        clean_stats: {
          columns_cleaned: ['text'],
          characters_before: 1000,
          characters_after: 750,
          characters_removed: 250,
        },
      },
    });

    expect(wrapper.vm.cleanedColumnsLabel).toBe('text');
    expect(wrapper.vm.charactersRemovedLabel).toContain('25%');
  });

  it('does not divide by zero on an empty column', () => {
    const wrapper = mountPanel({
      responseData: {
        clean_stats: {
          columns_cleaned: ['text'],
          characters_before: 0,
          characters_after: 0,
          characters_removed: 0,
        },
      },
    });

    expect(wrapper.vm.charactersRemovedLabel).toContain('0%');
  });

  it('shows the before/after example the node returned', () => {
    const wrapper = mountPanel({
      responseData: {
        sample: { column: 'text', before: 'OMG!!! GREAT', after: 'omg great' },
      },
    });

    expect(wrapper.vm.sample.before).toBe('OMG!!! GREAT');
    expect(wrapper.text()).toContain('Before and after');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.cleanStats).toBeNull();
    expect(wrapper.vm.sample).toBeNull();
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        operations: { lowercase: true },
        output_mode: 'new_column',
        output_suffix: '_tidy',
        text_columns: ['text'],
        extra_stopwords: ['product'],
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.enabledCount).toBe(0);
    expect(wrapper.vm.outputMode).toBe('replace');
    expect(wrapper.vm.outputSuffix).toBe('_clean');
    expect(wrapper.vm.textColumns).toEqual([]);
    expect(wrapper.vm.extraStopwords).toEqual([]);
  });
});
