import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import ServicesPage from 'src/pages/ServicesPage.vue';
import { useServicesStore } from 'src/stores/services-store';
import { useAuthStore } from 'src/stores/auth-store';

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/' },
    get: vi.fn(() => Promise.resolve({ data: { items: [] } })),
    post: vi.fn(),
  },
}));

// useMeta needs the Quasar plugin, which these mounts don't install.
vi.mock('quasar', () => ({ useMeta: () => {} }));

const openTawkChat = vi.hoisted(() => vi.fn());
vi.mock('src/utils/openTawkChat', () => ({ openTawkChat }));

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      RouterLink: { props: ['to'], template: '<a class="stub-router-link" :href="to"><slot /></a>' },
    },
    config: { warnHandler: () => {} },
  },
};

const CMS_SERVICES = [
  {
    id: 'a1',
    icon: 'language',
    title: 'Web Development',
    description: 'We design and build modern web applications.',
    bulletsTitle: 'What we build',
    bullets: ['Business websites', 'Web applications', 'SaaS platforms'],
  },
  {
    id: 'a2',
    icon: 'smartphone',
    title: 'Mobile App Development',
    description: 'We develop powerful mobile applications.',
    bulletsTitle: 'What we build',
    bullets: ['Android applications', 'iOS applications'],
  },
];

const CMS_HOSTING_FEATURES = [
  { icon: '', text: 'Docker container deployment' },
  { icon: 'lock', text: 'SSL certificates' },
];

const CMS_CTA_BUTTONS = [
  {
    label: 'Talk to us about hosting', icon: 'chat', action: 'tawk', href: '', message: 'Hi', kind: 'primary', audience: 'all',
  },
  {
    label: 'See pricing', icon: 'payments', action: 'link', href: '/pricing', message: '', kind: 'outline', audience: 'anonymous',
  },
  {
    label: 'Open dashboard', icon: 'dashboard', action: 'link', href: '/dashboard', message: '', kind: 'accent', audience: 'authenticated',
  },
];

/**
 * The store holds nothing until the CMS answers, so every mount seeds the
 * payload it is meant to render.
 */
function mountServices({ cms = {}, authenticated = false } = {}) {
  const store = useServicesStore();
  Object.assign(store, {
    pageTitle: 'Services',
    pageTagline: 'Software built around how your business actually works.',
    servicesTitle: 'What we build',
    services: CMS_SERVICES,
    hostingTitle: 'Docker-Based Application Hosting',
    hostingTagline: 'Deploy Anything. Run Anywhere.',
    hostingBody: 'We provide modern Docker-based hosting.',
    hostingFeaturesTitle: 'Hosting features',
    hostingFeatureIcon: 'check_circle',
    hostingFeatures: CMS_HOSTING_FEATURES,
    hostingClosingLine: "Bring your application. We'll handle the infrastructure.",
    hostingCtaButtons: CMS_CTA_BUTTONS,
    loaded: true,
    ...cms,
  });
  useAuthStore().isAuthenticated = authenticated;
  return mount(ServicesPage, MOUNT_OPTIONS);
}

describe('ServicesPage catalogue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    openTawkChat.mockClear();
  });

  it('renders one card per CMS service', () => {
    const wrapper = mountServices();
    const cards = wrapper.findAll('.service-card');

    expect(cards).toHaveLength(2);
    expect(cards[0].find('.service-card__title').text()).toBe('Web Development');
    expect(cards[1].find('.service-card__title').text()).toBe('Mobile App Development');
  });

  it('renders every bullet under its own heading', () => {
    const wrapper = mountServices();
    const first = wrapper.findAll('.service-card')[0];

    expect(first.find('.service-card__bullets-title').text()).toBe('What we build:');
    expect(first.findAll('.service-card__bullet')).toHaveLength(3);
    expect(first.text()).toContain('SaaS platforms');
  });

  it('shows the unavailable notice once a load finished with no content', () => {
    const wrapper = mountServices({ cms: { pageTitle: '', services: [] } });

    expect(wrapper.find('.services-unavailable').exists()).toBe(true);
    expect(wrapper.find('.service-card').exists()).toBe(false);
  });

  it('renders no artwork until an editor uploads an image', () => {
    const wrapper = mountServices();

    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('.services-hero--no-art').exists()).toBe(true);
  });

  it('renders the hero image once the CMS supplies one', () => {
    const wrapper = mountServices({
      cms: {
        heroImage: { image: 'http://127.0.0.1:8000/media/services.svg', name: 'services' },
        heroImageAlt: 'Service illustration',
      },
    });
    const img = wrapper.find('.services-hero__img');

    expect(img.exists()).toBe(true);
    expect(img.attributes('alt')).toBe('Service illustration');
  });
});

describe('ServicesPage hosting section', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    openTawkChat.mockClear();
  });

  it('renders every hosting feature, falling back to the section icon', () => {
    const wrapper = mountServices();
    const features = wrapper.findAll('.hosting-feature');

    expect(features).toHaveLength(2);
    expect(features[0].text()).toContain('Docker container deployment');
    expect(wrapper.find('.services-hosting__closing').text())
      .toContain("We'll handle the infrastructure");
  });

  it('hides itself when the CMS carries no hosting content', () => {
    const wrapper = mountServices({
      cms: { hostingTitle: '', hostingBody: '', hostingFeatures: [] },
    });

    expect(wrapper.find('.services-hosting').exists()).toBe(false);
  });

  it('shows signed-out visitors the anonymous button, not the authenticated one', () => {
    const wrapper = mountServices({ authenticated: false });
    const labels = wrapper.findAll('.services-hosting__btn').map((b) => b.attributes('label'));

    expect(labels).toEqual(['Talk to us about hosting', 'See pricing']);
  });

  it('shows signed-in visitors the authenticated button instead', () => {
    const wrapper = mountServices({ authenticated: true });
    const labels = wrapper.findAll('.services-hosting__btn').map((b) => b.attributes('label'));

    expect(labels).toEqual(['Talk to us about hosting', 'Open dashboard']);
  });

  it('routes in-app hrefs through the router and leaves chat buttons unlinked', () => {
    const wrapper = mountServices({ authenticated: false });
    const buttons = wrapper.findAll('.services-hosting__btn');

    expect(buttons[0].attributes('to')).toBeUndefined();
    expect(buttons[0].attributes('href')).toBeUndefined();
    expect(buttons[1].attributes('to')).toBe('/pricing');
  });

  it('opens the chat widget for a tawk button', async () => {
    const wrapper = mountServices({ authenticated: false });
    await wrapper.findAll('.services-hosting__btn')[0].trigger('click');

    expect(openTawkChat).toHaveBeenCalledTimes(1);
    expect(openTawkChat.mock.calls[0][0]).toMatchObject({ message: 'Hi' });
  });

  it('does not open the chat widget for a link button', async () => {
    const wrapper = mountServices({ authenticated: false });
    await wrapper.findAll('.services-hosting__btn')[1].trigger('click');

    expect(openTawkChat).not.toHaveBeenCalled();
  });
});
