import { describe, it, expect } from 'vitest';

import {
  panelLoaders,
  PANEL_ALIASES,
  resolvePanelKey,
  resolvePanelLoader,
  preloadNodePanel,
} from 'src/components/Editor/nodePanels';

/**
 * The node panel registry.
 *
 * Panels are loaded lazily so that opening one node does not pay to download
 * the other 44. The cost of that is a table of 45 hand-written module paths
 * that the bundler cannot check: a wrong path no longer breaks the build, it
 * breaks one node type, silently, only once a user double-clicks it. So the
 * central test here actually calls every loader.
 *
 * The alias table matters for the same reason — the backend sends snake_case
 * and a pile of legacy labels, and an alias pointing at a key that no longer
 * exists degrades to "no configuration panel is available", which reads like a
 * missing feature rather than a typo.
 */

const panelKeys = Object.keys(panelLoaders);

describe('node panel registry', () => {
  it('covers every panel the editor can open', () => {
    expect(panelKeys.length).toBe(45);
  });

  // The first of these pays to transform a panel and everything it pulls in,
  // which overruns the 5s default when the whole suite is running in parallel.
  it.each(panelKeys)('loads the %s panel', async (key) => {
    const mod = await panelLoaders[key]();
    // A .vue SFC resolves to a module whose default export is the component.
    expect(mod.default).toBeTruthy();
  }, 60000);

  it('points every alias at a real panel', () => {
    const dangling = Object.entries(PANEL_ALIASES)
      .filter(([, key]) => !panelLoaders[key])
      .map(([alias, key]) => `${alias} -> ${key}`);
    expect(dangling).toEqual([]);
  });
});

describe('resolvePanelKey', () => {
  it('matches on the canonical name', () => {
    expect(resolvePanelKey({ original_name: 'Read CSV' })).toBe('Read CSV');
  });

  it('matches on a snake_case original_id', () => {
    expect(resolvePanelKey({ original_id: 'read_csv' })).toBe('Read CSV');
  });

  it('prefers original_name over original_id', () => {
    expect(resolvePanelKey({ original_name: 'Filter', original_id: 'read_csv' })).toBe('Filter');
  });

  it('falls through to original_id when the name matches nothing', () => {
    expect(resolvePanelKey({ original_name: 'Renamed By User', original_id: 'ner' }))
      .toBe('Entity Recognition');
  });

  it('returns null for a node with no panel', () => {
    expect(resolvePanelKey({ original_id: 'save_code' })).toBeNull();
    expect(resolvePanelKey({})).toBeNull();
    expect(resolvePanelKey(null)).toBeNull();
  });

  it('ignores empty identifiers rather than matching on them', () => {
    expect(resolvePanelKey({ original_name: '', original_id: 'filter' })).toBe('Filter');
  });
});

describe('resolvePanelLoader', () => {
  it('returns the loader for a matching node', () => {
    expect(resolvePanelLoader({ original_id: 'filter' })).toBe(panelLoaders.Filter);
  });

  it('returns null for an unmatched node', () => {
    expect(resolvePanelLoader({ original_id: 'nope' })).toBeNull();
  });
});

describe('preloadNodePanel', () => {
  it('resolves the panel chunk for a known node', async () => {
    preloadNodePanel({ original_id: 'filter' });
    await expect(panelLoaders.Filter()).resolves.toBeTruthy();
  });

  it('stays silent for a node with no panel', () => {
    expect(() => preloadNodePanel({ original_id: 'save_code' })).not.toThrow();
    expect(() => preloadNodePanel(null)).not.toThrow();
  });
});
