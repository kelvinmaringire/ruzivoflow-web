import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useFooterStore } from 'src/stores/footer-store';

/**
 * The footer renders on every public page, including when the CMS is
 * unreachable, so the store merges the API payload over a built-in default.
 * The merge has a deliberate asymmetry worth pinning: a string the editor
 * cleared is honoured (they removed that line), but an empty list falls back
 * to the built-in one (matching the help text on those fields in the admin).
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

async function loadStore(payload) {
  api.get.mockResolvedValue({ data: payload });
  const store = useFooterStore();
  await store.fetchFooterData();
  return store;
}

beforeEach(() => {
  api.get.mockReset();
  setActivePinia(createPinia());
});

describe('fetchFooterData', () => {
  it('reads the footer from its own endpoint', async () => {
    await loadStore({ brand: 'Ruzivoflow Labs' });

    expect(api.get).toHaveBeenCalledWith('api/home/footer/');
    expect(useFooterStore().loaded).toBe(true);
  });

  it('records the failure and rethrows', async () => {
    const failure = new Error('Network Error');
    api.get.mockRejectedValue(failure);

    const store = useFooterStore();

    await expect(store.fetchFooterData()).rejects.toThrow('Network Error');
    expect(store.footer).toBeNull();
    expect(store.loadError).toBe(failure);
    expect(store.loaded).toBe(true);
  });
});

describe('falling back when the CMS is unreachable', () => {
  it('renders the built-in footer before anything is fetched', () => {
    const store = useFooterStore();

    expect(store.brand).toBe('Ruzivoflow');
    expect(store.headings.site).toBe('Site');
    expect(store.contact.email).toBe('ruzivoflow@gmail.com');
    expect(store.siteLinks.map((l) => l.href)).toContain('/pricing');
    expect(store.socialLinks).toHaveLength(3);
  });

  it('keeps rendering the built-in footer after a failed fetch', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));
    const store = useFooterStore();
    await expect(store.fetchFooterData()).rejects.toBeTruthy();

    expect(store.brand).toBe('Ruzivoflow');
    expect(store.ecosystemApps).toHaveLength(1);
  });

  it('dates the built-in copyright line to the current year', () => {
    const store = useFooterStore();

    expect(store.copyrightLine).toContain(String(new Date().getFullYear()));
  });
});

describe('merging CMS content over the defaults', () => {
  it('takes what the CMS sends', async () => {
    const store = await loadStore({ brand: 'Ruzivoflow Labs' });

    expect(store.brand).toBe('Ruzivoflow Labs');
  });

  it('fills in the keys the payload leaves out', async () => {
    const store = await loadStore({ brand: 'Ruzivoflow Labs' });

    expect(store.tagline).toContain('Visual node editor');
    expect(store.contact.email).toBe('ruzivoflow@gmail.com');
  });

  it('honours a string the editor cleared', async () => {
    const store = await loadStore({ tagline: '' });

    expect(store.tagline).toBe('');
  });

  it('honours a cleared field inside a nested group', async () => {
    const store = await loadStore({ contact: { phone: '' } });

    expect(store.contact.phone).toBe('');
    // Siblings the payload didn't mention still come from the defaults.
    expect(store.contact.email).toBe('ruzivoflow@gmail.com');
  });

  it('merges nested groups rather than replacing them wholesale', async () => {
    const store = await loadStore({ headings: { contact: 'Talk to us' } });

    expect(store.headings).toEqual({
      site: 'Site',
      contact: 'Talk to us',
      ecosystem: 'Also from us',
    });
  });

  it('replaces a list the CMS actually sent', async () => {
    const links = [{ label: 'Home', href: '/' }];
    const store = await loadStore({ siteLinks: links });

    expect(store.siteLinks).toEqual(links);
  });

  it('keeps the built-in list when the CMS sends an empty one', async () => {
    /**
     * The opposite of the string rule: the admin help text says an empty list
     * means "keep the built-in one", so an editor who has not filled in the
     * apps strip still gets one.
     */
    const store = await loadStore({ ecosystemApps: [], socialLinks: [] });

    expect(store.ecosystemApps).toHaveLength(1);
    expect(store.ecosystemApps[0].name).toBe('Ita Plan');
    expect(store.socialLinks).toHaveLength(3);
  });

  it('keeps the built-in list when the CMS sends something that is not a list', async () => {
    const store = await loadStore({ siteLinks: null });

    expect(store.siteLinks.length).toBeGreaterThan(0);
  });

  it('passes through keys the defaults do not know about', async () => {
    const store = await loadStore({ brand: 'Ruzivoflow', newField: 'kept' });

    expect(store.content.newField).toBe('kept');
  });

  it('ignores a payload that is not an object', async () => {
    const store = await loadStore('unexpected');

    expect(store.brand).toBe('Ruzivoflow');
  });

  it('serves a CMS-managed app entry with its uploaded logo', async () => {
    const app = {
      name: 'Ita Plan',
      logo: { image: 'http://api.test/media/itaplan_logo.png', name: 'itaplan_logo' },
      playStoreLabel: 'Google Play',
    };

    const store = await loadStore({ ecosystemApps: [app] });

    expect(store.ecosystemApps).toEqual([app]);
    // The bundled asset only backs the built-in entry.
    expect(store.ecosystemApps[0].logoSrc).toBeUndefined();
  });

  it('takes the copyright line the API computed', async () => {
    const store = await loadStore({ copyrightLine: '© 2019 Ruzivoflow. All rights reserved.' });

    expect(store.copyrightLine).toBe('© 2019 Ruzivoflow. All rights reserved.');
  });
});
