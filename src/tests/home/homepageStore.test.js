import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useHomePageStore } from 'src/stores/homepage-store';

/**
 * The whole landing page comes from this one Wagtail page, so the store is
 * where the CMS payload gets reshaped for the components: the hero StreamField
 * is flattened onto the page, every section is passed through untouched (a
 * section an editor emptied must stay null rather than gaining a default), and
 * the legal block is unwrapped out of its list.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

const HERO = {
  heroTitle: 'Build Data Workflows Visually.',
  heroTagline: 'Connect. Transform. Analyze.',
  heroOutlineButtonHref: '/auth/login',
};

const SECTION = {
  eyebrow: "Who it's for",
  title: 'Who uses Ruzivoflow?',
  subtitle: 'From analysts to engineers.',
  image: null,
  items: [{ icon: 'code', title: 'Developers', description: 'Build faster.' }],
};

function payload(overrides = {}) {
  return {
    id: 3,
    title: 'Home',
    hero: [HERO],
    audiences: SECTION,
    capabilities: null,
    howItWorks: null,
    popularNodes: null,
    showcase: null,
    ai: null,
    download: null,
    legal: [{ privacy_policy: '<p>Privacy</p>', terms_of_service: '<p>Terms</p>' }],
    ...overrides,
  };
}

async function loadStore(overrides = {}) {
  api.get.mockResolvedValue({ data: payload(overrides) });
  const store = useHomePageStore();
  await store.fetchHomePageData();
  return store;
}

beforeEach(() => {
  api.get.mockReset();
  setActivePinia(createPinia());
});

describe('fetchHomePageData', () => {
  it('reads the homepage from the Wagtail pages API', async () => {
    await loadStore();

    expect(api.get).toHaveBeenCalledWith('api/v2/pages/3/');
  });

  it('marks the load as finished', async () => {
    const store = await loadStore();

    expect(store.loaded).toBe(true);
    expect(store.loadError).toBeNull();
  });

  it('flattens the hero block onto the page for its consumers', async () => {
    const store = await loadStore();

    expect(store.homepage.heroTitle).toBe('Build Data Workflows Visually.');
    expect(store.homepage.heroOutlineButtonHref).toBe('/auth/login');
    // The original payload survives alongside it.
    expect(store.homepage.title).toBe('Home');
  });

  it('leaves a page with no hero block alone', async () => {
    const store = await loadStore({ hero: [] });

    expect(store.homepage.heroTitle).toBeUndefined();
    expect(store.homepage.title).toBe('Home');
  });

  it('survives a payload that is not an object at all', async () => {
    api.get.mockResolvedValue({ data: 'unexpected' });

    const store = useHomePageStore();
    await store.fetchHomePageData();

    expect(store.homepage).toBe('unexpected');
  });

  it('records the failure and rethrows so callers can react', async () => {
    const failure = new Error('Network Error');
    api.get.mockRejectedValue(failure);

    const store = useHomePageStore();

    await expect(store.fetchHomePageData()).rejects.toThrow('Network Error');
    expect(store.homepage).toBeNull();
    expect(store.loadError).toBe(failure);
    expect(store.loaded).toBe(true);
  });

  it('clears a previous failure on a later successful load', async () => {
    api.get.mockRejectedValueOnce(new Error('Network Error'));
    const store = useHomePageStore();
    await expect(store.fetchHomePageData()).rejects.toBeTruthy();

    api.get.mockResolvedValue({ data: payload() });
    await store.fetchHomePageData();

    expect(store.loadError).toBeNull();
    expect(store.homepage.title).toBe('Home');
  });
});

describe('isOffline', () => {
  it('is false before anything has been attempted', () => {
    expect(useHomePageStore().isOffline).toBe(false);
  });

  it('stays false once content has loaded', async () => {
    const store = await loadStore();

    expect(store.isOffline).toBe(false);
  });

  it('becomes true when the load failed', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));
    const store = useHomePageStore();
    await expect(store.fetchHomePageData()).rejects.toBeTruthy();

    expect(store.isOffline).toBe(true);
  });

  it('becomes true when the API answered with nothing', async () => {
    api.get.mockResolvedValue({ data: null });
    const store = useHomePageStore();
    await store.fetchHomePageData();

    expect(store.isOffline).toBe(true);
  });
});

describe('section getters', () => {
  it('passes a section through exactly as the CMS served it', async () => {
    const store = await loadStore();

    expect(store.audienceSection).toEqual(SECTION);
  });

  it('reports a section an editor left empty as null, so nothing renders', async () => {
    const store = await loadStore();

    expect(store.capabilitiesSection).toBeNull();
    expect(store.howItWorksSection).toBeNull();
    expect(store.popularNodesSection).toBeNull();
    expect(store.showcase).toBeNull();
    expect(store.aiSection).toBeNull();
    expect(store.downloadSection).toBeNull();
  });

  it('reports every section as null before anything is loaded', () => {
    const store = useHomePageStore();

    expect(store.audienceSection).toBeNull();
    expect(store.downloadSection).toBeNull();
  });

  it('serves the download section, which both the homepage and pricing read', async () => {
    const download = { title: 'Ruzivoflow for Windows', downloadUrl: 'http://api.test/setup.exe' };
    const store = await loadStore({ download });

    expect(store.downloadSection).toEqual(download);
  });
});

describe('legal content', () => {
  it('unwraps the legal block out of its StreamField list', async () => {
    /**
     * Reading `homepage.privacy_policy` directly always came back undefined
     * and left both legal pages showing their "not available" banner — the
     * API serves `legal` as a one-item list.
     */
    const store = await loadStore();

    expect(store.legalBlock).toEqual({
      privacy_policy: '<p>Privacy</p>',
      terms_of_service: '<p>Terms</p>',
    });
    expect(store.privacyPolicyHtml).toBe('<p>Privacy</p>');
    expect(store.termsOfServiceHtml).toBe('<p>Terms</p>');
  });

  it('accepts an already-unwrapped block', async () => {
    const store = await loadStore({
      legal: { privacy_policy: '<p>Privacy</p>', terms_of_service: '' },
    });

    expect(store.privacyPolicyHtml).toBe('<p>Privacy</p>');
  });

  it('reports empty strings when the legal block is missing', async () => {
    const store = await loadStore({ legal: [] });

    expect(store.legalBlock).toBeNull();
    expect(store.privacyPolicyHtml).toBe('');
    expect(store.termsOfServiceHtml).toBe('');
  });

  it('reports an empty string for a document that was never written', async () => {
    const store = await loadStore({
      legal: [{ privacy_policy: '<p>Privacy</p>', terms_of_service: '' }],
    });

    expect(store.privacyPolicyHtml).toBe('<p>Privacy</p>');
    expect(store.termsOfServiceHtml).toBe('');
  });

  it('reports empty strings before anything is loaded', () => {
    const store = useHomePageStore();

    expect(store.privacyPolicyHtml).toBe('');
    expect(store.termsOfServiceHtml).toBe('');
  });
});
