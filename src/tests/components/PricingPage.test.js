import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import PricingPage from 'src/pages/PricingPage.vue';
import { usePricingStore } from 'src/stores/pricing-store';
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

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      RouterLink: { props: ['to'], template: '<a class="stub-router-link" :href="to"><slot /></a>' },
    },
    config: { warnHandler: () => {} },
  },
};

const CMS_PLAN = {
  id: 'pro',
  name: 'Pro',
  description: 'Test plan',
  price: { monthly: 300, yearly: 200 },
  priceLabel: { monthly: null, yearly: null },
  cta: { label: 'Start Pro', kind: 'primary', to: { name: 'register' } },
  features: [],
};

const CMS_CTA_BUTTONS = [
  {
    label: 'Dashboard', icon: 'dashboard', href: '/dashboard', kind: 'accent', audience: 'authenticated',
  },
  {
    label: 'Create account', icon: 'rocket_launch', href: '/auth/register', kind: 'primary', audience: 'anonymous',
  },
  {
    label: 'Read documentation', icon: 'school', href: '/documentation', kind: 'outline', audience: 'all',
  },
];

/**
 * The store holds nothing until the CMS answers, so every mount seeds the
 * payload it is meant to render.
 */
function mountPricing({ cms = {}, authenticated = false } = {}) {
  const store = usePricingStore();
  Object.assign(store, {
    pageTitle: 'Pricing',
    plans: [CMS_PLAN],
    bottomCtaButtons: CMS_CTA_BUTTONS,
    loaded: true,
    ...cms,
  });
  useAuthStore().isAuthenticated = authenticated;
  return mount(PricingPage, MOUNT_OPTIONS);
}

describe('PricingPage chrome', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the hero eyebrow, toggle labels, and billing note from the CMS', () => {
    const wrapper = mountPricing({
      cms: {
        heroEyebrow: 'Our plans',
        billingMonthlyLabel: 'Per month',
        billingYearlyLabel: 'Per year',
        billingSaveLabel: 'Keep {percent}%',
        yearlyDiscountPercent: 40,
        billingNote: 'Prices exclude VAT.',
      },
    });

    expect(wrapper.find('.text-overline').text()).toBe('Our plans');
    const toggles = wrapper.findAll('.pricing-toggle__btn');
    expect(toggles[0].text()).toBe('Per month');
    expect(toggles[1].text()).toContain('Per year');
    expect(wrapper.find('.pricing-toggle__save').text()).toBe('Keep 40%');
    expect(wrapper.find('.pricing-toggle__note').text()).toBe('Prices exclude VAT.');
  });

  it('hides the eyebrow, note, and save badge an editor cleared', () => {
    const wrapper = mountPricing({
      cms: { heroEyebrow: '', billingNote: '', billingSaveLabel: '' },
    });

    expect(wrapper.find('.text-overline').exists()).toBe(false);
    expect(wrapper.find('.pricing-toggle__note').exists()).toBe(false);
    expect(wrapper.find('.pricing-toggle__save').exists()).toBe(false);
  });

  it('labels the price period from the CMS', () => {
    const wrapper = mountPricing({ cms: { monthlyPeriodLabel: 'mo' } });

    expect(wrapper.find('.pricing-card__period').text()).toBe('/ mo');
  });

  it('takes the feature icons from the page, and lets a feature override them', () => {
    const wrapper = mountPricing({
      cms: {
        featureIncludedIcon: 'task_alt',
        featureExcludedIcon: 'block',
        plans: [{
          id: 'starter',
          name: 'Starter',
          icon: 'rocket_launch',
          description: 'Test plan',
          price: { monthly: 0, yearly: 0 },
          priceLabel: { monthly: 'Free', yearly: 'Free' },
          cta: { label: 'Get started', kind: 'outline', to: { name: 'register' } },
          features: [
            { text: 'Included', included: true },
            { text: 'Excluded', included: false },
            { text: 'Custom', included: true, icon: 'star' },
          ],
        }],
      },
    });

    const icons = wrapper.findAll('.pricing-card__feature-icon').map((i) => i.attributes('name'));
    expect(icons).toEqual(['task_alt', 'block', 'star']);
    expect(wrapper.find('.pricing-card__icon > *').attributes('name')).toBe('rocket_launch');
  });

  it('falls back to the CMS price labels when a plan has no number', () => {
    const wrapper = mountPricing({
      cms: {
        contactPriceLabel: 'Ask us',
        plans: [{
          id: 'enterprise',
          name: 'Enterprise',
          description: 'Test plan',
          price: { monthly: null, yearly: null },
          priceLabel: { monthly: null, yearly: null },
          cta: { label: 'Talk to sales', kind: 'outline' },
          features: [],
        }],
      },
    });

    expect(wrapper.find('.pricing-card__amount--label').text()).toBe('Ask us');
  });

  it('shows the closing buttons meant for signed-out visitors', () => {
    const wrapper = mountPricing({ authenticated: false });

    const labels = wrapper.findAll('.pricing-bottom-cta__btn').map((b) => b.attributes('label'));
    expect(labels).toEqual(['Create account', 'Read documentation']);
  });

  it('swaps in the signed-in button, routing in-app paths', () => {
    const wrapper = mountPricing({ authenticated: true });

    const buttons = wrapper.findAll('.pricing-bottom-cta__btn');
    expect(buttons.map((b) => b.attributes('label'))).toEqual(['Dashboard', 'Read documentation']);
    expect(buttons[0].attributes('to')).toBe('/dashboard');
    expect(buttons[0].attributes('icon')).toBe('dashboard');
  });

  it('runs the hero copy-only until an editor picks a hero image', () => {
    const wrapper = mountPricing();

    expect(wrapper.find('.pricing-hero__visual').exists()).toBe(false);
    expect(wrapper.find('.pricing-hero').classes()).toContain('pricing-hero--no-art');
  });

  it('shows the hero image the CMS provides', () => {
    const wrapper = mountPricing({
      cms: {
        heroImage: { image: 'http://cms.test/media/pricing.svg', name: 'pricing' },
        heroImageAlt: 'Plans illustration',
      },
    });

    const img = wrapper.find('.pricing-hero__img');
    expect(img.attributes('src')).toBe('http://cms.test/media/pricing.svg');
    expect(img.attributes('alt')).toBe('Plans illustration');
  });

  it('shows an unavailable notice when the CMS returned nothing', () => {
    const wrapper = mountPricing({ cms: { pageTitle: '', plans: [] } });

    expect(wrapper.find('.pricing-unavailable').exists()).toBe(true);
    expect(wrapper.find('.pricing-hero').exists()).toBe(false);
  });

  it('renders whatever buttons the CMS provides', () => {
    const wrapper = mountPricing({
      cms: {
        bottomCtaButtons: [
          {
            label: 'Book a demo', icon: 'event', href: 'https://calendly.test/demo', kind: 'primary', audience: 'all',
          },
        ],
      },
    });

    const button = wrapper.find('.pricing-bottom-cta__btn');
    expect(button.attributes('label')).toBe('Book a demo');
    expect(button.attributes('href')).toBe('https://calendly.test/demo');
    expect(button.attributes('to')).toBeUndefined();
  });
});
