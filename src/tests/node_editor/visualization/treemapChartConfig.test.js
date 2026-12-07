import { describe, it, expect } from 'vitest';

import {
  BRANCH_VALUES_OPTIONS,
  DEFAULT_BRANCH_VALUES,
  DEFAULT_TEXT_INFO,
  TREEMAP_ROOT_COLOR,
  TREEMAP_TEXT_INFO_OPTIONS,
  VALID_BRANCHVALUES,
  VALID_TEXTINFO,
  buildTreemapFormPayload,
  buildTreemapMetaLabel,
  buildTreemapRenderKeyExtra,
  clampMaxDepth,
  mapTreemapParentLabelsToIds,
  normalizeBranchValues,
  normalizeTextInfo,
  parseTreemapFormFields,
  patchTreemapPlotData,
  patchTreemapPlotLayout,
  resolveOptionalColorscale,
  resolvePathBar,
  treemapCanApply,
} from 'src/components/Editor/Visualization/utils/treemapChartConfig';

/**
 * The Treemap panel's state <-> formData layer, plus the two client-side figure
 * fixes this node needs.
 *
 * Plotly defaults the root tile to lightgrey, which hides white labels on a dark
 * theme, and it requires `parents` to reference ids once `ids` are supplied —
 * but the panel stores label references. A figure restored from a saved
 * response_data has to be repaired on both counts before Plotly.react.
 */

const ITEM = { id: 42 };

function state(overrides) {
  return {
    item: ITEM,
    sourceItem: null,
    labelsColumn: 'name',
    parentsColumn: 'parent',
    valuesColumn: null,
    idsColumn: null,
    theme: 'plotly_dark',
    textInfo: DEFAULT_TEXT_INFO,
    branchValues: DEFAULT_BRANCH_VALUES,
    colorscale: null,
    maxDepth: null,
    pathBar: true,
    ...overrides,
  };
}

describe('option sets', () => {
  it('defaults to values that are on the lists', () => {
    expect(VALID_TEXTINFO.has(DEFAULT_TEXT_INFO)).toBe(true);
    expect(VALID_BRANCHVALUES.has(DEFAULT_BRANCH_VALUES)).toBe(true);
  });

  it('offers the branch modes treemap.py accepts', () => {
    expect([...VALID_BRANCHVALUES].sort()).toEqual(['remainder', 'total']);
    expect(BRANCH_VALUES_OPTIONS.map((o) => o.value).sort())
      .toEqual([...VALID_BRANCHVALUES].sort());
  });

  it('only offers textinfo choices the backend accepts', () => {
    TREEMAP_TEXT_INFO_OPTIONS.forEach((option) => {
      expect(VALID_TEXTINFO.has(option.value)).toBe(true);
    });
  });

  it('uses the transparent root colour the backend uses', () => {
    expect(TREEMAP_ROOT_COLOR).toBe('rgba(0,0,0,0)');
  });
});

describe('resolveOptionalColorscale', () => {
  it('keeps a chosen scale', () => {
    expect(resolveOptionalColorscale('Blues')).toBe('Blues');
    expect(resolveOptionalColorscale(' Blues ')).toBe('Blues');
  });

  it('reads no scale as "let Plotly colour the tiles"', () => {
    /** Unlike the heatmap, the treemap has no default scale. */
    expect(resolveOptionalColorscale(null)).toBeNull();
    expect(resolveOptionalColorscale('')).toBeNull();
    expect(resolveOptionalColorscale('   ')).toBeNull();
    expect(resolveOptionalColorscale(7)).toBeNull();
  });
});

describe('clampMaxDepth', () => {
  it('keeps a usable depth', () => {
    expect(clampMaxDepth(2)).toBe(2);
    expect(clampMaxDepth('3')).toBe(3);
  });

  it('rounds to a whole number of levels', () => {
    expect(clampMaxDepth(2.6)).toBe(3);
  });

  it('reads no limit as showing the whole tree', () => {
    expect(clampMaxDepth(null)).toBeNull();
    expect(clampMaxDepth('')).toBeNull();
    expect(clampMaxDepth('deep')).toBeNull();
  });

  it('ignores a depth that would show nothing', () => {
    expect(clampMaxDepth(0)).toBeNull();
    expect(clampMaxDepth(-1)).toBeNull();
  });
});

describe('resolvePathBar', () => {
  it('shows the breadcrumb bar unless it was turned off', () => {
    expect(resolvePathBar(null)).toBe(true);
    expect(resolvePathBar(undefined)).toBe(true);
  });

  it('uses a real boolean as is', () => {
    expect(resolvePathBar(false)).toBe(false);
  });

  it('reads the flags a form can send as text', () => {
    expect(resolvePathBar('yes')).toBe(true);
    expect(resolvePathBar('off')).toBe(false);
  });
});

describe('normalizeTextInfo and normalizeBranchValues', () => {
  it('keep an offered choice', () => {
    expect(normalizeTextInfo('label+value')).toBe('label+value');
    expect(normalizeBranchValues('total')).toBe('total');
  });

  it('accept a value saved in a different case', () => {
    expect(normalizeTextInfo('LABEL+VALUE')).toBe('label+value');
    expect(normalizeBranchValues('TOTAL')).toBe('total');
  });

  it('fall back for anything unknown', () => {
    expect(normalizeTextInfo('everything')).toBe(DEFAULT_TEXT_INFO);
    expect(normalizeTextInfo(null)).toBe(DEFAULT_TEXT_INFO);
    expect(normalizeBranchValues('sum')).toBe(DEFAULT_BRANCH_VALUES);
    expect(normalizeBranchValues(null)).toBe(DEFAULT_BRANCH_VALUES);
  });
});

describe('parseTreemapFormFields', () => {
  it('starts a fresh node on the defaults', () => {
    expect(parseTreemapFormFields(null)).toEqual({
      labelsColumn: null,
      parentsColumn: null,
      valuesColumn: null,
      idsColumn: null,
      textInfo: DEFAULT_TEXT_INFO,
      branchValues: DEFAULT_BRANCH_VALUES,
      colorscale: null,
      maxDepth: null,
      pathBar: true,
    });
  });

  it('reads a saved configuration', () => {
    const fields = parseTreemapFormFields({
      labels_column: 'name',
      parents_column: 'parent',
      values_column: 'revenue',
      ids_column: 'code',
      textinfo: 'label',
      branchvalues: 'total',
      colorscale: 'Blues',
      maxdepth: 2,
      pathbar: false,
    });

    expect(fields).toEqual({
      labelsColumn: 'name',
      parentsColumn: 'parent',
      valuesColumn: 'revenue',
      idsColumn: 'code',
      textInfo: 'label',
      branchValues: 'total',
      colorscale: 'Blues',
      maxDepth: 2,
      pathBar: false,
    });
  });

  it('reads every column alias the panel might have saved', () => {
    expect(parseTreemapFormFields({ label_column: 'name' }).labelsColumn).toBe('name');
    expect(parseTreemapFormFields({ parentColumn: 'parent' }).parentsColumn).toBe('parent');
    expect(parseTreemapFormFields({ valueColumn: 'revenue' }).valuesColumn).toBe('revenue');
    expect(parseTreemapFormFields({ idColumn: 'code' }).idsColumn).toBe('code');
  });

  it('repairs a saved option the backend no longer offers', () => {
    expect(parseTreemapFormFields({ textinfo: 'everything' }).textInfo).toBe(DEFAULT_TEXT_INFO);
    expect(parseTreemapFormFields({ branchvalues: 'sum' }).branchValues)
      .toBe(DEFAULT_BRANCH_VALUES);
  });
});

describe('buildTreemapFormPayload', () => {
  it('posts the required fields under the keys the backend reads', () => {
    expect(buildTreemapFormPayload(state())).toEqual({
      node_item_id: 42,
      labels_column: 'name',
      parents_column: 'parent',
      theme: 'plotly_dark',
      textinfo: DEFAULT_TEXT_INFO,
      branchvalues: DEFAULT_BRANCH_VALUES,
      pathbar: true,
      input_data: {},
    });
  });

  it('omits the optional fields that were not chosen', () => {
    const payload = buildTreemapFormPayload(state());

    expect(payload).not.toHaveProperty('values_column');
    expect(payload).not.toHaveProperty('ids_column');
    expect(payload).not.toHaveProperty('colorscale');
    expect(payload).not.toHaveProperty('maxdepth');
  });

  it('includes the optional fields that were chosen', () => {
    const payload = buildTreemapFormPayload(state({
      valuesColumn: 'revenue', idsColumn: 'code', colorscale: 'Blues', maxDepth: 2,
    }));

    expect(payload.values_column).toBe('revenue');
    expect(payload.ids_column).toBe('code');
    expect(payload.colorscale).toBe('Blues');
    expect(payload.maxdepth).toBe(2);
  });

  it('omits an unusable depth rather than posting null', () => {
    expect(buildTreemapFormPayload(state({ maxDepth: 0 }))).not.toHaveProperty('maxdepth');
    expect(buildTreemapFormPayload(state({ maxDepth: 'deep' }))).not.toHaveProperty('maxdepth');
  });

  it('carries the upstream response so the backend can find the data', () => {
    const sourceItem = { response_data: { parquet_file_id: 7 } };

    expect(buildTreemapFormPayload(state({ sourceItem })).input_data)
      .toEqual({ parquet_file_id: 7 });
  });
});

describe('treemapCanApply', () => {
  it('needs distinct label and parent columns', () => {
    expect(treemapCanApply('name', 'parent', null, null)).toBe(true);
    expect(treemapCanApply('name', 'name', null, null)).toBe(false);
    expect(treemapCanApply(null, 'parent', null, null)).toBe(false);
    expect(treemapCanApply('name', null, null, null)).toBe(false);
  });

  it('refuses an optional column that repeats a required one', () => {
    expect(treemapCanApply('name', 'parent', 'name', null)).toBe(false);
    expect(treemapCanApply('name', 'parent', null, 'parent')).toBe(false);
  });

  it('accepts a full, distinct choice', () => {
    expect(treemapCanApply('name', 'parent', 'revenue', 'code')).toBe(true);
  });
});

describe('buildTreemapMetaLabel', () => {
  it('names the hierarchy', () => {
    expect(buildTreemapMetaLabel({ labelsColumn: 'name', parentsColumn: 'parent' }))
      .toBe('name → parent');
  });

  it('adds the values column when there is one', () => {
    expect(buildTreemapMetaLabel({
      labelsColumn: 'name', parentsColumn: 'parent', valuesColumn: 'revenue',
    })).toBe('name → parent · revenue');
  });

  it('describes what the backend applied rather than the pending edit', () => {
    expect(buildTreemapMetaLabel({
      responseData: { labels_column: 'name', parents_column: 'parent' },
      labelsColumn: 'edited',
    })).toBe('name → parent');
  });

  it('says nothing until the hierarchy is chosen', () => {
    expect(buildTreemapMetaLabel({ labelsColumn: 'name' })).toBe('');
  });
});

describe('buildTreemapRenderKeyExtra', () => {
  it('covers every option that changes the figure', () => {
    expect(buildTreemapRenderKeyExtra({
      labelsColumn: 'name',
      parentsColumn: 'parent',
      valuesColumn: 'revenue',
      idsColumn: 'code',
      theme: 'plotly',
      textInfo: 'label',
      branchValues: 'total',
      colorscale: 'Blues',
      maxDepth: 2,
      pathBar: false,
    })).toMatchObject({
      labels: 'name',
      parents: 'parent',
      values: 'revenue',
      ids: 'code',
      theme: 'plotly',
      textinfo: 'label',
      branchvalues: 'total',
      colorscale: 'Blues',
      maxdepth: 2,
      pathbar: false,
    });
  });

  it('counts the tiles already drawn so a new figure forces a redraw', () => {
    const extra = buildTreemapRenderKeyExtra({
      plotlyFigure: { data: [{ labels: ['a', 'b', 'c'], values: [1, 2, 3] }] },
    });

    expect(extra.labelsLen).toBe(3);
    expect(extra.valuesLen).toBe(3);
  });

  it('counts nothing when no figure has been drawn yet', () => {
    expect(buildTreemapRenderKeyExtra({}).labelsLen).toBe(0);
  });
});

describe('mapTreemapParentLabelsToIds', () => {
  it('rewrites a parent label as the id of the row it names', () => {
    expect(mapTreemapParentLabelsToIds(['root', 'eu'], ['', 'root'], ['r', 'e']))
      .toEqual(['', 'r']);
  });

  it('leaves a root row with no parent', () => {
    expect(mapTreemapParentLabelsToIds(['root'], [''], ['r'])).toEqual(['']);
  });

  it('leaves a parent that is already an id alone', () => {
    expect(mapTreemapParentLabelsToIds(['root', 'eu'], ['', 'r'], ['r', 'e']))
      .toEqual(['', 'r']);
  });

  it('leaves an ambiguous label alone rather than guessing', () => {
    /** Two rows share a label but have different ids, so the parent is unresolvable. */
    const mapped = mapTreemapParentLabelsToIds(
      ['dup', 'dup', 'child'],
      ['', '', 'dup'],
      ['id1', 'id2', 'id3'],
    );

    expect(mapped).toEqual(['', '', 'dup']);
  });

  it('leaves an unknown parent alone for the backend to complain about', () => {
    expect(mapTreemapParentLabelsToIds(['eu'], ['atlantis'], ['e']))
      .toEqual(['atlantis']);
  });

  it('resolves a repeated label that maps to a single id', () => {
    expect(mapTreemapParentLabelsToIds(
      ['dup', 'dup', 'child'],
      ['', '', 'dup'],
      ['id1', 'id1', 'id2'],
    )).toEqual(['', '', 'id1']);
  });
});

describe('patchTreemapPlotData', () => {
  function treemapTrace(overrides) {
    return {
      type: 'treemap',
      labels: ['root', 'eu'],
      parents: ['', 'root'],
      ...overrides,
    };
  }

  it('makes the root tile transparent so labels stay readable', () => {
    const [patched] = patchTreemapPlotData({ data: [treemapTrace()] });

    expect(patched.root.color).toBe(TREEMAP_ROOT_COLOR);
    expect(patched.root_color).toBe(TREEMAP_ROOT_COLOR);
  });

  it('keeps the rest of the root settings the figure carried', () => {
    const [patched] = patchTreemapPlotData({
      data: [treemapTrace({ root: { color: 'lightgrey', opacity: 0.5 } })],
    });

    expect(patched.root).toEqual({ color: TREEMAP_ROOT_COLOR, opacity: 0.5 });
  });

  it('rewrites label parents as ids when the trace carries ids', () => {
    const [patched] = patchTreemapPlotData({
      data: [treemapTrace({ ids: ['r', 'e'] })],
    });

    expect(patched.parents).toEqual(['', 'r']);
  });

  it('leaves parents alone when they already reference ids', () => {
    const [patched] = patchTreemapPlotData({
      data: [treemapTrace({ parents: ['', 'r'], ids: ['r', 'e'] })],
    });

    expect(patched.parents).toEqual(['', 'r']);
  });

  it('leaves parents alone when the trace has no ids to map to', () => {
    const [patched] = patchTreemapPlotData({ data: [treemapTrace()] });

    expect(patched.parents).toEqual(['', 'root']);
  });

  it('leaves other trace types untouched', () => {
    const bar = { type: 'bar', x: [1], y: [2] };

    expect(patchTreemapPlotData({ data: [bar] })[0]).toBe(bar);
  });

  it('does not mutate the trace it was given', () => {
    const trace = treemapTrace({ ids: ['r', 'e'] });

    patchTreemapPlotData({ data: [trace] });

    expect(trace.parents).toEqual(['', 'root']);
    expect(trace.root).toBeUndefined();
  });

  it('passes through when there is no data to patch', () => {
    expect(patchTreemapPlotData({ data: null })).toBeNull();
    expect(patchTreemapPlotData({ data: undefined })).toBeUndefined();
  });

  it('leaves the layout alone — only the traces need fixing', () => {
    const layout = { title: 'name → parent' };

    expect(patchTreemapPlotLayout({ layout })).toBe(layout);
  });
});

describe('round trip', () => {
  it('survives being posted and read back', () => {
    const posted = buildTreemapFormPayload(state({
      valuesColumn: 'revenue',
      idsColumn: 'code',
      textInfo: 'label',
      branchValues: 'total',
      colorscale: 'Blues',
      maxDepth: 2,
      pathBar: false,
    }));

    expect(parseTreemapFormFields(posted)).toEqual({
      labelsColumn: 'name',
      parentsColumn: 'parent',
      valuesColumn: 'revenue',
      idsColumn: 'code',
      textInfo: 'label',
      branchValues: 'total',
      colorscale: 'Blues',
      maxDepth: 2,
      pathBar: false,
    });
  });
});
