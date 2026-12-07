import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import NER from 'src/components/Editor/TextAI/NER.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Entity Recognition panel.
 *
 * Most of its work is deciding what to send. Three output shapes each have
 * settings the other two ignore, and sending all of them would leave a saved
 * node carrying a column prefix nothing reads. The other half-typed thing that
 * matters is a custom entity: a phrase with no type cannot be sent, so the
 * panel has to treat a half-filled row as absent rather than as a pattern.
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

const NODE_ITEM_ID = 133;
const WORKFLOW_ID = 1;

function mountPanel({
  formData = {},
  responseData = null,
  connected = true,
  columns = ['text'],
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'ner1',
      workflow: WORKFLOW_ID,
      name: 'Entity Recognition',
      formData,
      response_data: responseData,
    },
    ...(connected ? [{
      id: 1,
      html_id: 'loader1',
      workflow: WORKFLOW_ID,
      name: 'Text Loader',
      response_data: {
        stats: { rows: 3, columns: columns.length, column_names: columns },
      },
    }] : []),
  ];
  store.connections = connected
    ? [{
      id: 1, workflow: WORKFLOW_ID, sourceId: 'loader1', targetId: 'ner1',
    }]
    : [];
  store.editNodeItemFormData = vi.fn(() => Promise.resolve());

  return mount(NER, {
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

  it('is ready as soon as there is text upstream', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.hasUpstreamData).toBe(true);
    expect(wrapper.vm.canApply).toBe(true);
  });

  it('starts on the nine types people mean by entities', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.entityTypes).toEqual([
      'PERSON', 'ORGANIZATION', 'LOCATION', 'DATE', 'TIME', 'MONEY',
      'PERCENT', 'PRODUCT', 'EVENT',
    ]);
  });

  it('will not run with nothing to look for', () => {
    const wrapper = mountPanel();
    wrapper.vm.entityTypes = [];

    expect(wrapper.vm.canApply).toBe(false);
  });

  it('will run on custom phrases alone', () => {
    /** Someone looking only for their own product names has cleared every
     * type on purpose, and that is a valid search. */
    const wrapper = mountPanel();
    wrapper.vm.entityTypes = [];
    wrapper.vm.customEntities = [{ text: 'Buddie', type: 'PRODUCT_LINE' }];

    expect(wrapper.vm.canApply).toBe(true);
  });

  it('has shortcuts for the usual nine and for everything', () => {
    const wrapper = mountPanel();

    wrapper.vm.useAllTypes();
    expect(wrapper.vm.entityTypes).toHaveLength(16);

    wrapper.vm.useDefaultTypes();
    expect(wrapper.vm.entityTypes).toHaveLength(9);
  });
});

describe('custom entities', () => {
  it('adds and removes rows', () => {
    const wrapper = mountPanel();

    wrapper.vm.addCustomEntity();
    wrapper.vm.addCustomEntity();
    expect(wrapper.vm.customEntities).toHaveLength(2);

    wrapper.vm.removeCustomEntity(0);
    expect(wrapper.vm.customEntities).toHaveLength(1);
  });

  it('treats a half-filled row as not yet a pattern', () => {
    const wrapper = mountPanel();
    wrapper.vm.customEntities = [
      { text: 'Econet Wireless', type: '' },
      { text: '', type: 'PERSON' },
    ];

    expect(wrapper.vm.buildFormPayload().extra_entities).toBeUndefined();
  });

  it('trims the phrase and upper-cases the type', () => {
    const wrapper = mountPanel();
    wrapper.vm.customEntities = [{ text: '  Econet Wireless  ', type: 'organization' }];

    expect(wrapper.vm.buildFormPayload().extra_entities).toEqual([
      { text: 'Econet Wireless', type: 'ORGANIZATION' },
    ]);
  });
});

describe('the payload sent on apply', () => {
  it('carries the shape and the types', () => {
    const wrapper = mountPanel();
    wrapper.vm.outputMode = 'columns';
    wrapper.vm.entityTypes = ['PERSON'];

    expect(wrapper.vm.buildFormPayload()).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      output_mode: 'columns',
      entity_types: ['PERSON'],
      spacy_model: 'en_core_web_md',
      use_spacy_labels: false,
      case_sensitive: false,
    });
  });

  it('sends the keep-empty-rows setting only for the entity table', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().keep_rows_without_entities).toBe(false);

    wrapper.vm.outputMode = 'columns';
    expect(wrapper.vm.buildFormPayload().keep_rows_without_entities).toBeUndefined();
  });

  it('sends the column prefix only for the column shape', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().column_prefix).toBeUndefined();

    wrapper.vm.outputMode = 'columns';
    expect(wrapper.vm.buildFormPayload().column_prefix).toBe('entity_');
  });

  it('sends the annotated column only for the annotated shape', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.buildFormPayload().output_column).toBeUndefined();

    wrapper.vm.outputMode = 'annotated';
    expect(wrapper.vm.buildFormPayload().output_column).toBe('annotated_text');
  });

  it('falls back to the default annotated column when it is cleared', () => {
    const wrapper = mountPanel();
    wrapper.vm.outputMode = 'annotated';
    wrapper.vm.outputColumn = '';

    expect(wrapper.vm.buildFormPayload().output_column).toBe('annotated_text');
  });

  it('sends the text column only when one was chosen', () => {
    const wrapper = mountPanel({ columns: ['text', 'body'] });

    expect(wrapper.vm.buildFormPayload().text_column).toBeUndefined();

    wrapper.vm.textColumn = 'body';
    expect(wrapper.vm.buildFormPayload().text_column).toBe('body');
  });
});

describe('reopening a configured node', () => {
  it('restores every setting, custom phrases included', () => {
    const wrapper = mountPanel({
      formData: {
        output_mode: 'annotated',
        text_column: 'body',
        spacy_model: 'en_core_web_lg',
        entity_types: ['PERSON', 'MONEY'],
        extra_entities: [{ text: 'Econet Wireless', type: 'ORGANIZATION' }],
        use_spacy_labels: true,
        case_sensitive: true,
        output_column: 'marked',
      },
      columns: ['text', 'body'],
    });

    expect(wrapper.vm.outputMode).toBe('annotated');
    expect(wrapper.vm.textColumn).toBe('body');
    expect(wrapper.vm.spacyModel).toBe('en_core_web_lg');
    expect(wrapper.vm.entityTypes).toEqual(['PERSON', 'MONEY']);
    expect(wrapper.vm.customEntities).toEqual([
      { text: 'Econet Wireless', type: 'ORGANIZATION' },
    ]);
    expect(wrapper.vm.useSpacyLabels).toBe(true);
    expect(wrapper.vm.caseSensitive).toBe(true);
    expect(wrapper.vm.outputColumn).toBe('marked');
  });
});

describe('reading the results', () => {
  const stats = {
    model: 'en_core_web_md',
    labels: 'canonical',
    rows: 3,
    entities_found: 5,
    unique_entities: 5,
    rows_with_entities: 2,
    rows_without_entities: 1,
    custom_matches: 0,
    type_counts: {
      LOCATION: 2, PERSON: 1, DATE: 1, ORGANIZATION: 1,
    },
    top_entities: [
      { entity: 'Emmerson Mnangagwa', type: 'PERSON', count: 1 },
      { entity: 'Harare', type: 'LOCATION', count: 1 },
    ],
    samples: [
      {
        text: 'President [Emmerson Mnangagwa](PERSON) visited [Harare](LOCATION).',
        entities: [{ entity: 'Harare', type: 'LOCATION' }],
      },
    ],
  };

  it('lists the entities it saw most', () => {
    const wrapper = mountPanel({ responseData: { ner_stats: stats } });

    expect(wrapper.vm.topEntities).toHaveLength(2);
    expect(wrapper.text()).toContain('Emmerson Mnangagwa');
  });

  it('shows the marked-up sample', () => {
    const wrapper = mountPanel({ responseData: { ner_stats: stats } });

    expect(wrapper.vm.samples).toHaveLength(1);
    expect(wrapper.text()).toContain('[Harare](LOCATION)');
  });

  it('summarises how much it found', () => {
    const wrapper = mountPanel({ responseData: { ner_stats: stats } });

    expect(wrapper.vm.resultSummary).toBe('5 in 3 rows');
  });

  it('explains a run that found nothing rather than showing an empty list', () => {
    const wrapper = mountPanel({
      responseData: {
        ner_stats: {
          ...stats, entities_found: 0, type_counts: {}, top_entities: [], samples: [],
        },
      },
    });

    expect(wrapper.text()).toContain('No entities in 3 rows');
    expect(wrapper.text()).toContain('Check the text column');
  });

  it('has nothing to report before the node has run', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.nerStats).toBeNull();
    expect(wrapper.vm.topEntities).toEqual([]);
  });

  it('gives each kind of thing its own colour', () => {
    const wrapper = mountPanel();

    expect(wrapper.vm.typeColour('PERSON')).toBe('purple');
    expect(wrapper.vm.typeColour('LOCATION')).toBe('teal');
    expect(wrapper.vm.typeColour('PERSON')).not.toBe(wrapper.vm.typeColour('LOCATION'));
  });

  it('falls back to grey for a type it has no colour for', () => {
    /** Custom types are free text, so there is always one of these. */
    const wrapper = mountPanel();

    expect(wrapper.vm.typeColour('PRODUCT_LINE')).toBe('grey-7');
  });
});

describe('clearing the panel', () => {
  it('puts every option back to its default', () => {
    const wrapper = mountPanel({
      formData: {
        output_mode: 'annotated',
        text_column: 'body',
        spacy_model: 'en_core_web_sm',
        entity_types: ['MONEY'],
        extra_entities: [{ text: 'Buddie', type: 'PRODUCT_LINE' }],
        use_spacy_labels: true,
        case_sensitive: true,
        column_prefix: 'found_',
      },
      columns: ['text', 'body'],
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.outputMode).toBe('entities');
    expect(wrapper.vm.textColumn).toBeNull();
    expect(wrapper.vm.spacyModel).toBe('en_core_web_md');
    expect(wrapper.vm.entityTypes).toHaveLength(9);
    expect(wrapper.vm.customEntities).toEqual([]);
    expect(wrapper.vm.useSpacyLabels).toBe(false);
    expect(wrapper.vm.caseSensitive).toBe(false);
    expect(wrapper.vm.columnPrefix).toBe('entity_');
  });
});
