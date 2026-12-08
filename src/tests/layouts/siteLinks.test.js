import {
  describe, it, expect, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';

import AuthenticationLayout from 'src/layouts/AuthenticationLayout.vue';
import DashboardLayout from 'src/layouts/DashboardLayout.vue';
import { SITE_URL, siteHref } from 'src/utils/siteUrl';

/**
 * Every way back from the app to the public site.
 *
 * They are plain <a href> elements rather than router links on purpose: the
 * site is served by the Django backend, a different origin from the Quasar
 * dev server. A router link here would fail quietly - it resolves against the
 * SPA's own routes and leaves the user where they started - so each one is
 * pinned here.
 *
 * Quasar is stubbed rather than installed, as in the rest of the suite; the
 * stubs below render their slots so that markup nested inside a Quasar
 * component (the account menu) is still reachable.
 */

vi.mock('quasar', () => ({
  useQuasar: () => ({ screen: { lt: {} } }),
  useMeta: () => {},
}));

const route = { name: 'editor-home', params: {}, fullPath: '/dashboard/editor' };
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => route,
}));

vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ profile: { email: 'someone@example.com' }, logout: vi.fn() }),
}));

vi.mock('src/stores/editor-store', () => ({
  useEditorStore: () => ({
    workflows: [],
    fetchWorkflows: vi.fn().mockResolvedValue([]),
    clearUserData: vi.fn(),
  }),
}));

vi.mock('pinia', () => ({
  storeToRefs: () => ({ workflows: { value: [] } }),
}));

vi.mock('src/composables/use-dashboard-nav', () => ({
  useDashboardNav: () => ({ menuList: [], isMenuItemActive: () => false }),
}));

/** A stub that keeps whatever was nested inside it in the rendered output. */
const passthrough = { template: '<div><slot /></div>' };

const stubs = {
  'router-view': true,
  WorkflowSwitcher: true,
  'q-layout': passthrough,
  'q-header': passthrough,
  'q-toolbar': passthrough,
  'q-page-container': passthrough,
  'q-space': true,
  'q-img': true,
  'q-icon': true,
  'q-tooltip': passthrough,
  'q-btn': true,
  'q-btn-dropdown': { template: '<div><slot name="label" /><slot /></div>' },
  'q-list': { template: '<ul><slot /></ul>' },
  // The one stub that has to carry props through: the menu entry is a QItem
  // rendered as an anchor, and the href is the thing under test.
  'q-item': {
    props: ['href', 'tag', 'to'],
    template: '<component :is="tag || \'div\'" :href="href" class="q-item"><slot /></component>',
  },
  'q-item-section': passthrough,
  'q-item-label': passthrough,
};

function mountLayout(component) {
  return mount(component, { global: { stubs } });
}

describe('siteUrl', () => {
  it('points at a real origin', () => {
    expect(SITE_URL).toMatch(/^https?:\/\/[^/]+$/);
  });

  /** SITE_URL resolves once, at import time, so each case needs a fresh
   *  module with its own idea of where the page came from. */
  async function siteUrlFor({ dev = '', origin = 'https://example.test' } = {}) {
    vi.resetModules();
    vi.stubEnv('DEV', dev);
    vi.stubGlobal('window', {
      location: { origin, protocol: origin.split(':')[0].concat(':') },
    });

    const loaded = await import('src/utils/siteUrl');

    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
    return loaded.SITE_URL;
  }

  it('uses the backend next door while the dev server is running', async () => {
    expect(await siteUrlFor({ dev: 'true', origin: 'http://localhost:9000' }))
      .toBe('http://localhost:8000');
  });

  it('stays on localhost when the build is served locally', async () => {
    // The whole point: a build copied into ruzivoflow-api/www and opened on
    // localhost must link to that site, not jump to production.
    expect(await siteUrlFor({ origin: 'http://localhost:8000' }))
      .toBe('http://localhost:8000');
  });

  it('uses the production host when served from it', async () => {
    expect(await siteUrlFor({ origin: 'https://ruzivoflow.com' }))
      .toBe('https://ruzivoflow.com');
  });

  it('follows any other host it is deployed behind', async () => {
    expect(await siteUrlFor({ origin: 'https://staging.example.com' }))
      .toBe('https://staging.example.com');
  });

  it('falls back to the public site where there is no http origin', async () => {
    // The desktop app loads its pages from disk.
    expect(await siteUrlFor({ origin: 'file://' })).toBe('https://ruzivoflow.com');
  });

  it('builds page urls with exactly one slash', () => {
    expect(siteHref('/pricing')).toBe(`${SITE_URL}/pricing`);
    expect(siteHref('pricing')).toBe(`${SITE_URL}/pricing`);
    expect(siteHref()).toBe(`${SITE_URL}/`);
  });
});

describe('AuthenticationLayout', () => {
  it('offers a way back to the public site', () => {
    const link = mountLayout(AuthenticationLayout).get('.auth-home-link');

    expect(link.attributes('href')).toBe(SITE_URL);
  });

  it('is labelled in plain words, not by address', () => {
    const link = mountLayout(AuthenticationLayout).get('.auth-home-link');

    expect(link.text()).toContain('Back to home');
  });
});

describe('DashboardLayout', () => {
  it('sends the logo to the public site', () => {
    const logo = mountLayout(DashboardLayout).get('a.dash-logo-link');

    expect(logo.attributes('href')).toBe(SITE_URL);
  });

  it('also offers the home page from the account menu', () => {
    const wrapper = mountLayout(DashboardLayout);
    const entry = wrapper.get(`a.dash-account-menu__item[href="${SITE_URL}"]`);

    expect(entry.text()).toContain('Home page');
  });

  it('puts the home entry last, after Usage', () => {
    const wrapper = mountLayout(DashboardLayout);
    const labels = wrapper.findAll('.dash-account-menu__list .q-item')
      .map((item) => item.text().replace(/\s+/g, ' ').trim());

    expect(labels.at(-2)).toContain('Usage');
    expect(labels.at(-1)).toContain('Home page');
  });
});
