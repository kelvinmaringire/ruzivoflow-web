import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/' },
    get: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

// eslint-disable-next-line import/first
import { useServicesStore } from 'src/stores/services-store';

const PAGE = {
  heroEyebrow: 'What we do',
  pageTitle: 'Services',
  pageTagline: 'Software built around how your business actually works.',
  pageSubtitle: 'From web and mobile applications to data...',
  heroImageAlt: 'Illustration',
  heroImage: { image: '/media/services.svg', name: 'services' },
  servicesTitle: 'What we build',
  servicesSubtitle: 'Six practices, one team.',
  servicesImage: null,
  servicesImageAlt: '',
  services: [
    {
      id: 'a1', icon: 'language', title: 'Web Development', description: 'x', bulletsTitle: 'What we build', bullets: ['Business websites'],
    },
  ],
  hostingEyebrow: 'Hosting',
  hostingTitle: 'Docker-Based Application Hosting',
  hostingTagline: 'Deploy Anything. Run Anywhere.',
  hostingBody: 'We provide modern Docker-based hosting...',
  hostingImage: null,
  hostingImageAlt: '',
  hostingFeaturesTitle: 'Hosting features',
  hostingFeatureIcon: 'check_circle',
  hostingFeatures: [{ icon: '', text: 'Docker container deployment' }],
  hostingClosingLine: "Bring your application. We'll handle the infrastructure.",
  hostingCtaButtons: [
    {
      label: 'Talk to us about hosting', icon: 'chat', action: 'tawk', href: '', message: 'Hi', kind: 'primary', audience: 'all',
    },
  ],
  meta: { seo_title: 'Our services', search_description: 'What Ruzivoflow builds' },
};

describe('services store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    api.get.mockReset();
  });

  it('starts blank so nothing renders before the CMS answers', () => {
    const store = useServicesStore();
    expect(store.pageTitle).toBe('');
    expect(store.services).toEqual([]);
    expect(store.hostingFeatures).toEqual([]);
    expect(store.heroImage).toBeNull();
    expect(store.loaded).toBe(false);
  });

  it('queries the ServicesPage by type and slug', async () => {
    api.get.mockResolvedValue({ data: { items: [PAGE] } });
    await useServicesStore().fetchServices();

    expect(api.get).toHaveBeenCalledWith('api/v2/pages/', {
      params: { type: 'services.ServicesPage', slug: 'services', fields: '*' },
    });
  });

  it('maps the payload onto state, including images and promote-tab meta', async () => {
    api.get.mockResolvedValue({ data: { items: [PAGE] } });
    const store = useServicesStore();
    await store.fetchServices();

    expect(store.pageTitle).toBe('Services');
    expect(store.hostingTagline).toBe('Deploy Anything. Run Anywhere.');
    expect(store.hostingFeatureIcon).toBe('check_circle');
    expect(store.services).toHaveLength(1);
    expect(store.services[0].bullets).toEqual(['Business websites']);
    expect(store.hostingCtaButtons[0].action).toBe('tawk');
    expect(store.heroImage).toEqual({ image: '/media/services.svg', name: 'services' });
    expect(store.hostingImage).toBeNull();
    expect(store.seoTitle).toBe('Our services');
    expect(store.searchDescription).toBe('What Ruzivoflow builds');
    expect(store.loaded).toBe(true);
    expect(store.loadError).toBeNull();
  });

  it('leaves state blank when the CMS has no such page', async () => {
    api.get.mockResolvedValue({ data: { items: [] } });
    const store = useServicesStore();
    await store.fetchServices();

    expect(store.pageTitle).toBe('');
    expect(store.services).toEqual([]);
    expect(store.loaded).toBe(true);
    expect(store.loadError).toBeNull();
  });

  it('keeps the error instead of rethrowing, so the page shows its own notice', async () => {
    const failure = new Error('network down');
    api.get.mockRejectedValue(failure);
    const store = useServicesStore();
    store.pageTitle = 'stale';

    await expect(store.fetchServices()).resolves.toBeTruthy();

    expect(store.loadError).toBe(failure);
    expect(store.pageTitle).toBe('');
    expect(store.services).toEqual([]);
    expect(store.loaded).toBe(true);
  });
});
