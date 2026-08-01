import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import AppFooter from 'src/components/LandingPage/AppFooter.vue';
import { useFooterStore } from 'src/stores/footer-store';

vi.mock('src/boot/axios', () => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      RouterLink: { props: ['to'], template: '<a class="stub-router-link" :href="to"><slot /></a>' },
    },
    config: { warnHandler: () => {} },
  },
};

function mountFooter(payload) {
  useFooterStore().footer = payload ?? null;
  return mount(AppFooter, MOUNT_OPTIONS);
}

const CMS_FOOTER = {
  brand: 'Ruzivoflow Labs',
  tagline: 'Data workflows, visually.',
  copyrightLine: '© 2026 Ruzivoflow Labs. All rights reserved.',
  headings: { site: 'Explore', contact: 'Talk to us', ecosystem: 'More from us' },
  contact: {
    email: 'hello@example.com',
    phone: '',
    phoneHref: '',
    address: 'Hermanus',
    mapsUrl: 'https://maps.example.com/hermanus',
    chatLabel: 'Chat',
    chatUrl: 'https://chat.example.com',
  },
  siteLinks: [
    { label: 'Pricing', href: '/pricing' },
    { label: 'Status', href: 'https://status.example.com' },
  ],
  socialLinks: [{ name: 'LinkedIn', url: 'https://linkedin.test/rf', icon: 'linkedin' }],
  ecosystemApps: [],
};

describe('AppFooter', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the CMS brand, headings, and copyright', () => {
    const wrapper = mountFooter(CMS_FOOTER);

    const headings = wrapper.findAll('.app-footer__heading').map((h) => h.text());
    expect(headings).toEqual(['Ruzivoflow Labs', 'Explore', 'Talk to us', 'More from us']);
    expect(wrapper.find('.app-footer__copyright').text()).toBe(CMS_FOOTER.copyrightLine);
  });

  it('routes in-app paths and sends full URLs to the browser', () => {
    const wrapper = mountFooter(CMS_FOOTER);

    const links = wrapper.findAll('.app-footer__nav > *');
    expect(links).toHaveLength(2);
    expect(links[0].classes()).toContain('stub-router-link');
    expect(links[0].attributes('href')).toBe('/pricing');
    expect(links[1].element.tagName).toBe('A');
    expect(links[1].classes()).not.toContain('stub-router-link');
    expect(links[1].attributes('target')).toBe('_blank');
  });

  it('drops the contact rows an editor cleared', () => {
    const wrapper = mountFooter(CMS_FOOTER);

    const rows = wrapper.findAll('.app-footer__contact li').map((li) => li.text());
    expect(rows).toEqual(['hello@example.com', 'Hermanus', 'Chat']);
  });

  it('keeps the built-in apps strip while the CMS list is empty', () => {
    const wrapper = mountFooter(CMS_FOOTER);

    const app = wrapper.find('.app-footer__app');
    expect(app.exists()).toBe(true);
    expect(app.find('.app-footer__app-logo').attributes('src')).toContain('itaplan');
    expect(app.find('.app-footer__app-desc').text())
      .toBe('Offline-first productivity. Notes, checklists, contacts, and quotations — private on your device.');
  });

  it('renders an app added in Wagtail, logo and all', () => {
    const wrapper = mountFooter({
      ...CMS_FOOTER,
      ecosystemApps: [{
        name: 'Ita Plan',
        logo: { image: 'http://cms.test/media/itaplan.png', name: 'itaplan' },
        platformLabel: 'Android',
        tagline: 'Offline-first productivity',
        description: 'Private on your device.',
        websiteUrl: 'https://itaplan.test/',
        websiteLabel: 'Visit site',
        playStoreUrl: 'https://play.test/itaplan',
        playStoreLabel: 'Google Play',
      }],
    });

    const app = wrapper.find('.app-footer__app');
    expect(app.find('.app-footer__app-logo').attributes('src')).toBe('http://cms.test/media/itaplan.png');
    expect(app.find('.app-footer__app-platform').text()).toBe('Android');
    expect(app.find('.app-footer__app-desc').text())
      .toBe('Offline-first productivity. Private on your device.');
  });

  it('falls back to the built-in content when the API is unreachable', () => {
    const wrapper = mountFooter(null);

    const headings = wrapper.findAll('.app-footer__heading').map((h) => h.text());
    expect(headings).toEqual(['Ruzivoflow', 'Site', 'Contact', 'Also from us']);
    expect(wrapper.findAll('.app-footer__nav > *')).toHaveLength(6);
    expect(wrapper.find('.app-footer__contact li').text()).toBe('ruzivoflow@gmail.com');
  });
});
