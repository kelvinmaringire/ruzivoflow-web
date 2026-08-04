import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import PrivacyPolicyPage from 'src/pages/PrivacyPolicyPage.vue';
import TermsOfServicePage from 'src/pages/TermsOfServicePage.vue';
import { useHomePageStore } from 'src/stores/homepage-store';

/**
 * The two legal pages. Both render rich text authored in Wagtail and nothing
 * else, so what matters is that they find it (it arrives nested inside the
 * homepage payload, not on a route of its own), that they say so plainly when
 * it is missing, and that they do not re-fetch content the landing page has
 * already loaded.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));
vi.mock('quasar', () => ({ useMeta: () => {} }));

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      QPage: { template: '<div><slot /></div>' },
      QBanner: { template: '<div class="banner"><slot /></div>' },
      QSpinner: { template: '<div class="spinner" />' },
    },
    config: { warnHandler: () => {} },
  },
};

const LEGAL = {
  privacy_policy: '<h2>Privacy</h2><p>We keep your data private.</p>',
  terms_of_service: '<h2>Terms</h2><p>Be reasonable.</p>',
};

function payload(legal = [LEGAL]) {
  return {
    id: 3, title: 'Home', hero: [], legal,
  };
}

async function mountPage(component, { legal, fails = false } = {}) {
  if (fails) {
    api.get.mockRejectedValue(new Error('Network Error'));
  } else {
    api.get.mockResolvedValue({ data: payload(legal) });
  }
  const wrapper = mount(component, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  api.get.mockReset();
  setActivePinia(createPinia());
});

describe('PrivacyPolicyPage', () => {
  it('fetches the homepage payload the copy lives in', async () => {
    await mountPage(PrivacyPolicyPage);

    expect(api.get).toHaveBeenCalledWith('api/v2/pages/3/');
  });

  it('renders the policy authored in the CMS', async () => {
    const wrapper = await mountPage(PrivacyPolicyPage);

    expect(wrapper.find('.legal-content').html()).toContain('We keep your data private.');
    expect(wrapper.find('.banner').exists()).toBe(false);
  });

  it('does not re-fetch what the landing page already loaded', async () => {
    const store = useHomePageStore();
    store.homepage = payload();

    mount(PrivacyPolicyPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(api.get).not.toHaveBeenCalled();
  });

  it('says the policy is unavailable rather than showing a blank page', async () => {
    const wrapper = await mountPage(PrivacyPolicyPage, { legal: [] });

    expect(wrapper.find('.banner').text()).toContain('Privacy Policy content is not available');
    expect(wrapper.find('.legal-content').exists()).toBe(false);
  });

  it('shows the same notice when the document was never written', async () => {
    const wrapper = await mountPage(PrivacyPolicyPage, {
      legal: [{ privacy_policy: '', terms_of_service: '<p>Terms</p>' }],
    });

    expect(wrapper.find('.banner').text()).toContain('not available');
  });

  it('shows the notice when the CMS could not be reached', async () => {
    const wrapper = await mountPage(PrivacyPolicyPage, { fails: true });

    expect(wrapper.find('.banner').text()).toContain('not available');
  });

  it('spins while the copy is on its way', async () => {
    api.get.mockReturnValue(new Promise(() => {}));

    const wrapper = mount(PrivacyPolicyPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(wrapper.find('.spinner').exists()).toBe(true);
    expect(wrapper.find('.banner').exists()).toBe(false);
  });

  it('stops spinning even when the fetch fails', async () => {
    const wrapper = await mountPage(PrivacyPolicyPage, { fails: true });

    expect(wrapper.find('.spinner').exists()).toBe(false);
  });
});

describe('TermsOfServicePage', () => {
  it('renders the terms authored in the CMS', async () => {
    const wrapper = await mountPage(TermsOfServicePage);

    expect(wrapper.find('.legal-content').html()).toContain('Be reasonable.');
  });

  it('reads its own half of the legal block', async () => {
    const wrapper = await mountPage(TermsOfServicePage);

    expect(wrapper.find('.legal-content').html()).not.toContain('We keep your data private.');
  });

  it('says the terms are unavailable when they are missing', async () => {
    const wrapper = await mountPage(TermsOfServicePage, {
      legal: [{ privacy_policy: '<p>Privacy</p>', terms_of_service: '' }],
    });

    expect(wrapper.find('.banner').text()).toContain('Terms of Service content is not available');
  });

  it('does not re-fetch what the landing page already loaded', async () => {
    const store = useHomePageStore();
    store.homepage = payload();

    mount(TermsOfServicePage, MOUNT_OPTIONS);
    await flushPromises();

    expect(api.get).not.toHaveBeenCalled();
  });
});
