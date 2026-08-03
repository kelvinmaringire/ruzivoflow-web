import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import HeroComponent from 'src/components/LandingPage/HeroComponent.vue';
import { useHomePageStore } from 'src/stores/homepage-store';
import { useAuthStore } from 'src/stores/auth-store';

vi.mock('src/boot/axios', () => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

const CMS_HERO = {
  heroTitle: 'Build Data Workflows Visually.',
  heroTagline: 'Connect. Transform. Analyze.',
  heroSubtitle: '<p>Subtitle</p>',
  heroOutlineButtonTitle: 'Try Ruzivoflow',
  heroOutlineButtonHref: '/auth/login',
  heroOutlineButtonAuthenticatedHref: '/dashboard/editor',
  heroFlatButtonTitle: 'Read the Docs',
  heroFlatButtonHref: '/documentation#getting-started/introduction',
};

function mountHero({ authenticated = false, hero = CMS_HERO } = {}) {
  useHomePageStore().homepage = hero;
  useAuthStore().isAuthenticated = authenticated;
  return mount(HeroComponent, { global: { config: { warnHandler: () => {} } } });
}

function ctaButtons(wrapper) {
  return wrapper.findAll('.hero__ctaRow > *').map((btn) => ({
    label: btn.attributes('label'),
    to: btn.attributes('to'),
    href: btn.attributes('href'),
  }));
}

describe('HeroComponent CTA buttons', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('sends anonymous visitors to the login page', () => {
    const [outline] = ctaButtons(mountHero({ authenticated: false }));

    expect(outline.label).toBe('Try Ruzivoflow');
    expect(outline.to).toBe('/auth/login');
    expect(outline.href).toBeUndefined();
  });

  it('sends signed-in visitors to the dashboard editor', () => {
    const [outline] = ctaButtons(mountHero({ authenticated: true }));

    expect(outline.label).toBe('Try Ruzivoflow');
    expect(outline.to).toBe('/dashboard/editor');
  });

  it('sends the second button to the documentation introduction', () => {
    const [, flat] = ctaButtons(mountHero());

    expect(flat.label).toBe('Read the Docs');
    expect(flat.to).toBe('/documentation#getting-started/introduction');
  });

  it('renders no buttons when the CMS omits them', () => {
    expect(ctaButtons(mountHero({ hero: { heroTitle: 'Hero' } }))).toHaveLength(0);
  });

  it('drops a button the CMS gave a label but no destination', () => {
    const buttons = ctaButtons(mountHero({
      hero: { ...CMS_HERO, heroFlatButtonHref: '' },
    }));

    expect(buttons.map((b) => b.label)).toEqual(['Try Ruzivoflow']);
  });

  it('hands absolute CMS destinations to the browser instead of the router', () => {
    const [outline] = ctaButtons(mountHero({
      hero: { ...CMS_HERO, heroOutlineButtonHref: 'https://example.com/signup' },
    }));

    expect(outline.href).toBe('https://example.com/signup');
    expect(outline.to).toBeUndefined();
  });
});

const HERO_WITH_DESKTOP = {
  ...CMS_HERO,
  heroDesktopButtonTitle: 'Get the Windows app',
  heroDesktopButtonTarget: 'desktop-app',
  download: { downloadUrl: 'http://cms.test/documents/517/Ruzivoflow_Setup_0.0.1.exe' },
};

describe('HeroComponent desktop-app button', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('advertises the Windows build with the CMS label and the Windows mark', () => {
    const wrapper = mountHero({ hero: HERO_WITH_DESKTOP });

    expect(wrapper.find('.hero__desktopLabel').text()).toBe('Get the Windows app');
    expect(wrapper.findComponent({ name: 'WindowsIcon' }).exists()).toBe(true);
  });

  it('stays hidden when no installer has been published', () => {
    const wrapper = mountHero({ hero: { ...HERO_WITH_DESKTOP, download: null } });

    expect(wrapper.find('.hero__cta--desktop').exists()).toBe(false);
  });

  it('stays hidden when the CMS clears the label', () => {
    const wrapper = mountHero({ hero: { ...HERO_WITH_DESKTOP, heroDesktopButtonTitle: '' } });

    expect(wrapper.find('.hero__cta--desktop').exists()).toBe(false);
  });

  it('scrolls to the download section instead of navigating', async () => {
    const wrapper = mountHero({ hero: HERO_WITH_DESKTOP });

    const scrollIntoView = vi.fn();
    const target = document.createElement('section');
    target.id = 'desktop-app';
    target.scrollIntoView = scrollIntoView;
    document.body.appendChild(target);

    await wrapper.find('.hero__cta--desktop').trigger('click');

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    // A link would take the visitor off the page; this must not be one.
    expect(wrapper.find('.hero__cta--desktop').attributes('href')).toBeUndefined();

    document.body.removeChild(target);
  });

  it('still finds the section when the CMS target id no longer matches', async () => {
    const wrapper = mountHero({
      hero: { ...HERO_WITH_DESKTOP, heroDesktopButtonTarget: 'renamed-by-an-editor' },
    });

    const scrollIntoView = vi.fn();
    const target = document.createElement('section');
    target.className = 'download';
    target.scrollIntoView = scrollIntoView;
    document.body.appendChild(target);

    await wrapper.find('.hero__cta--desktop').trigger('click');

    expect(scrollIntoView).toHaveBeenCalled();

    document.body.removeChild(target);
  });
});
