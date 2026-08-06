import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import Merge from 'src/components/Editor/DataManipulation/Merge.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Merge panel. Unlike the other data nodes it keeps its logic inline
 * rather than in a utils/ pipeline module, so these exercise it through the
 * mounted component.
 *
 * What it has to get right before a join is ever sent: which upstream node is
 * the left side and which is the right, whether the chosen key columns can
 * actually be compared, and how the backend's cardinality stats read back —
 * a join on a string against an integer silently returns nothing, so the panel
 * warns rather than letting the user wonder where their rows went.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 42;

/** An upstream node as the editor store holds it. */
function sourceNode({
  htmlId, columns = [], dtypes = null, rows = 10,
}) {
  return {
    id: Number(htmlId.replace(/\D/g, '')) || 1,
    html_id: htmlId,
    name: `Node ${htmlId}`,
    workflow: 1,
    response_data: {
      stats: {
        rows,
        columns: columns.length,
        column_names: columns,
        ...(dtypes ? { dtypes } : {}),
      },
    },
  };
}

function mountMerge({ nodes = [], connections = [] } = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'merge1',
      workflow: 1,
      name: 'Merge',
      formData: {},
      response_data: {},
    },
    ...nodes,
  ];
  store.connections = connections;

  return mount(Merge, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
}

/** Wires upstream nodes into the merge node. Connection id decides the order,
 * which is what makes the first-connected node the left side. */
function mountWithSources({ left, right } = {}) {
  const nodes = [left, right].filter(Boolean);
  const connections = nodes.map((node, index) => ({
    id: index + 1,
    workflow: 1,
    sourceId: node.html_id,
    targetId: 'merge1',
  }));
  return mountMerge({ nodes, connections });
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('choosing the left and right side', () => {
  const left = sourceNode({ htmlId: 'read1', columns: ['id', 'name'] });
  const right = sourceNode({ htmlId: 'read2', columns: ['id', 'revenue'] });

  it('takes the sides from the connection order by default', () => {
    const wrapper = mountWithSources({ left, right });

    expect(wrapper.vm.leftSourceNode.html_id).toBe('read1');
    expect(wrapper.vm.rightSourceNode.html_id).toBe('read2');
  });

  it('offers each side its own columns', () => {
    const wrapper = mountWithSources({ left, right });

    expect(wrapper.vm.leftColumns).toEqual(['id', 'name']);
    expect(wrapper.vm.rightColumns).toEqual(['id', 'revenue']);
  });

  it('lets the user override which node is which', () => {
    const wrapper = mountWithSources({ left, right });

    wrapper.vm.leftSourceHtmlId = 'read2';
    wrapper.vm.rightSourceHtmlId = 'read1';

    expect(wrapper.vm.leftColumns).toEqual(['id', 'revenue']);
    expect(wrapper.vm.rightColumns).toEqual(['id', 'name']);
  });

  it('counts the incoming connections', () => {
    const wrapper = mountWithSources({ left, right });

    expect(wrapper.vm.incomingCount).toBe(2);
  });

  it('copes with nothing connected yet', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.incomingCount).toBe(0);
    expect(wrapper.vm.leftColumns).toEqual([]);
  });
});

describe('key pairs', () => {
  it('starts with one empty pair', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.keyPairs).toEqual([{ left: null, right: null }]);
  });

  it('treats a half-filled pair as incomplete', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.isPartialKeyPair({ left: 'id', right: null })).toBe(true);
    expect(wrapper.vm.isPartialKeyPair({ left: null, right: 'id' })).toBe(true);
  });

  it('does not treat a complete or an empty pair as partial', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.isPartialKeyPair({ left: 'id', right: 'id' })).toBe(false);
    expect(wrapper.vm.isPartialKeyPair({ left: null, right: null })).toBe(false);
  });

  it('treats a whitespace-only column as unset', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.isPartialKeyPair({ left: '   ', right: 'id' })).toBe(true);
  });

  it('flags a pipeline containing a half-filled pair', () => {
    const wrapper = mountMerge();

    wrapper.vm.keyPairs = [{ left: 'id', right: 'id' }, { left: 'name', right: null }];

    expect(wrapper.vm.hasPartialKeyRows).toBe(true);
  });

  it('resolves only the complete pairs, trimmed', () => {
    const wrapper = mountMerge();

    wrapper.vm.keyPairs = [
      { left: ' id ', right: 'ref' },
      { left: 'name', right: null },
    ];

    expect(wrapper.vm.resolvedKeyPairs).toEqual([{ left: 'id', right: 'ref' }]);
  });
});

describe('join key type compatibility', () => {
  const left = sourceNode({
    htmlId: 'read1',
    columns: ['id', 'code', 'when'],
    dtypes: { id: 'int64', code: 'object', when: 'datetime64[ns]' },
  });
  const right = sourceNode({
    htmlId: 'read2',
    columns: ['id', 'code', 'when'],
    dtypes: { id: 'int64', code: 'int64', when: 'object' },
  });

  function issueFor(pair) {
    const wrapper = mountWithSources({ left, right });
    return wrapper.vm.dtypeIssueForPair(pair);
  }

  it('sorts dtype strings into comparable categories', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.dtypeCategory('int64')).toBe('numeric');
    expect(wrapper.vm.dtypeCategory('float64')).toBe('numeric');
    expect(wrapper.vm.dtypeCategory('object')).toBe('string');
    expect(wrapper.vm.dtypeCategory('bool')).toBe('bool');
    expect(wrapper.vm.dtypeCategory('datetime64[ns]')).toBe('datetime');
    expect(wrapper.vm.dtypeCategory('timedelta64[ns]')).toBe('timedelta');
    expect(wrapper.vm.dtypeCategory(null)).toBe('unknown');
  });

  it('does not mistake a datetime for a plain date', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.dtypeCategory('datetime64[ns]')).toBe('datetime');
    expect(wrapper.vm.dtypeCategory('date')).toBe('date');
  });

  it('accepts matching types', () => {
    expect(issueFor({ left: 'id', right: 'id' })).toBeNull();
  });

  it('blocks a string joined against a number', () => {
    /** pandas matches these by value, so the join silently returns nothing. */
    const issue = issueFor({ left: 'code', right: 'code' });

    expect(issue.blocking).toBe(true);
    expect(issue.message).toContain('Incompatible join key types');
  });

  it('blocks a date joined against a string', () => {
    const issue = issueFor({ left: 'when', right: 'when' });

    expect(issue.blocking).toBe(true);
  });

  it('treats date and datetime as compatible', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.dtypesIncompatibleForJoin('date', 'datetime64[ns]')).toBe(false);
  });

  it('says nothing when either dtype is unknown', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.dtypesIncompatibleForJoin(null, 'int64')).toBe(false);
    expect(wrapper.vm.dtypesIncompatibleForJoin('int64', undefined)).toBe(false);
  });

  it('warns without blocking when the types merely differ in width', () => {
    const wrapper = mountWithSources({
      left: sourceNode({ htmlId: 'read1', columns: ['id'], dtypes: { id: 'int64' } }),
      right: sourceNode({ htmlId: 'read2', columns: ['id'], dtypes: { id: 'float64' } }),
    });

    const issue = wrapper.vm.dtypeIssueForPair({ left: 'id', right: 'id' });

    expect(issue.blocking).toBe(false);
    expect(issue.message).toContain('Type mismatch');
  });

  it('says nothing about an incomplete pair', () => {
    expect(issueFor({ left: 'id', right: null })).toBeNull();
  });

  it('says nothing when the upstream stats carry no dtypes', () => {
    const wrapper = mountWithSources({
      left: sourceNode({ htmlId: 'read1', columns: ['id'] }),
      right: sourceNode({ htmlId: 'read2', columns: ['id'] }),
    });

    expect(wrapper.vm.dtypeIssueForPair({ left: 'id', right: 'id' })).toBeNull();
  });
});

describe('reading upstream dtypes', () => {
  it('reads a dtype mapping off the stats', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.buildDtypeMap({ dtypes: { a: 'int64' } })).toEqual({ a: 'int64' });
  });

  it('accepts the alternative field names', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.buildDtypeMap({ column_dtypes: { a: 'int64' } })).toEqual({ a: 'int64' });
    expect(wrapper.vm.buildDtypeMap({ dtype_map: { a: 'int64' } })).toEqual({ a: 'int64' });
  });

  it('zips a parallel dtype array against the column names', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.buildDtypeMap({ column_names: ['a', 'b'], dtypes: ['int64', 'object'] }))
      .toEqual({ a: 'int64', b: 'object' });
  });

  it('reports nothing knowable when there is nothing to go on', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.buildDtypeMap(null)).toBeNull();
    expect(wrapper.vm.buildDtypeMap({ column_names: ['a'], dtypes: ['int64', 'object'] }))
      .toBeNull();
  });
});

describe('reading the cardinality stats back', () => {
  it('prefers a duplicate count the backend supplied', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.sideDuplicateKeyCount({ duplicate_keys: 7 })).toBe(7);
  });

  it('derives the duplicate-key count from the row stats', () => {
    const wrapper = mountMerge();

    // 5 rows, 3 distinct keys, 4 rows involved in duplication -> 2 keys repeat.
    expect(wrapper.vm.sideDuplicateKeyCount({
      row_count: 5, unique_keys: 3, duplicate_key_rows: 4,
    })).toBe(2);
  });

  it('never reports a negative count', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.sideDuplicateKeyCount({
      row_count: 5, unique_keys: 1, duplicate_key_rows: 0,
    })).toBe(0);
  });

  it('reports nothing when the stats are missing or unusable', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.sideDuplicateKeyCount(null)).toBeNull();
    expect(wrapper.vm.sideDuplicateKeyCount({ row_count: 'many' })).toBeNull();
  });

  it('reads the repeated-row count, preferring the explicit field', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.sideRepeatedRowCount({ repeated_rows: 3 })).toBe(3);
    expect(wrapper.vm.sideRepeatedRowCount({ duplicate_key_rows: 4 })).toBe(4);
    expect(wrapper.vm.sideRepeatedRowCount({})).toBeNull();
    expect(wrapper.vm.sideRepeatedRowCount(null)).toBeNull();
  });

  it('picks the first field a response actually carries', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.pickResponseField({ b: 2 }, 'a', 'b')).toBe(2);
    expect(wrapper.vm.pickResponseField({ a: 0 }, 'a', 'b')).toBe(0);
    expect(wrapper.vm.pickResponseField({}, 'a')).toBeNull();
    expect(wrapper.vm.pickResponseField(null, 'a')).toBeNull();
  });
});

describe('panel defaults', () => {
  it('starts on an inner join with suffixing', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.joinType).toBe('inner');
    expect(wrapper.vm.conflictResolution).toBe('suffix');
    expect(wrapper.vm.leftSuffix).toBe('_left');
    expect(wrapper.vm.rightSuffix).toBe('_right');
  });

  it('keeps every column until the user narrows the output', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.keepAllColumns).toBe(true);
    expect(wrapper.vm.selectedOutputColumns).toEqual([]);
  });

  it('allows a many-to-many join until the user forbids it', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.allowManyToMany).toBe(true);
  });

  it('shows an icon matching the chosen join type', () => {
    const wrapper = mountMerge();

    expect(wrapper.vm.currentJoinTypeIcon).toBe('join_inner');

    wrapper.vm.joinType = 'outer';
    expect(wrapper.vm.currentJoinTypeIcon).toBe('join_full');
  });
});
