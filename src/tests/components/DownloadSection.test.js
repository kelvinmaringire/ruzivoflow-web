import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import DownloadSection from 'src/components/LandingPage/DownloadSection.vue';
import { useHomePageStore } from 'src/stores/homepage-store';

vi.mock('src/boot/axios', () => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

const MOUNT_OPTIONS = {
  global: {
    directives: { reveal: {} },
    stubs: {
      RouterLink: {
        props: ['to'],
        template: '<a class="stub-router-link" :href="to"><slot /></a>',
      },
    },
    config: { warnHandler: () => {} },
  },
};

const SECTION = {
  eyebrow: 'Desktop app',
  title: 'Ruzivoflow for Windows',
  subtitle: 'Run the node editor in its own window.',
  image: null,
  installer: {
    url: 'http://cms.test/documents/517/Ruzivoflow_Setup_0.0.1.exe',
    filename: 'Ruzivoflow_Setup_0.0.1.exe',
    size: 122949598,
    sizeLabel: '117.3 MB',
  },
  downloadUrl: 'http://cms.test/documents/517/Ruzivoflow_Setup_0.0.1.exe',
  version: '0.0.1',
  releasedOn: '',
  buttonLabel: 'Download for Windows',
  buttonIcon: 'download',
  docsLabel: 'Setup guide',
  docsHref: '/documentation#getting-started/introduction',
  requirements: ['Windows 10 or 11, 64-bit', 'About 300 MB of free disk space'],
  note: 'The installer is not code-signed yet.',
  items: [
    { icon: 'desktop_windows', title: 'The whole canvas', description: 'No browser chrome.' },
    { icon: 'sync', title: 'One account', description: 'Same workflows as the web.' },
  ],
};

function mountWith(download) {
  useHomePageStore().homepage = { download };
  return mount(DownloadSection, MOUNT_OPTIONS);
}

describe('DownloadSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the CMS copy, requirements, note, and highlights', () => {
    const wrapper = mountWith(SECTION);

    expect(wrapper.find('.section-heading__eyebrow').text()).toBe('Desktop app');
    expect(wrapper.find('.section-heading__title').text()).toBe('Ruzivoflow for Windows');

    const requirements = wrapper.findAll('.download__list li').map((li) => li.text());
    expect(requirements).toEqual(['Windows 10 or 11, 64-bit', 'About 300 MB of free disk space']);

    expect(wrapper.find('.download__note').text()).toContain('not code-signed');

    const cards = wrapper.findAll('.download__card-title').map((c) => c.text());
    expect(cards).toEqual(['The whole canvas', 'One account']);
  });

  it('points the button at the installer as a real download link', () => {
    const wrapper = mountWith(SECTION);
    const button = wrapper.find('.download__btn');

    expect(button.attributes('href')).toBe(SECTION.downloadUrl);
    // Present so a same-origin click saves the file; cross-origin relies on the
    // Content-Disposition header Wagtail already sends.
    expect(button.attributes('download')).toBeDefined();
    expect(button.attributes('label')).toBe('Download for Windows');
  });

  it('spells out the exact file, size and version under the button', () => {
    const wrapper = mountWith(SECTION);
    const meta = wrapper.find('.download__meta').text();

    expect(meta).toContain('Ruzivoflow_Setup_0.0.1.exe');
    expect(meta).toContain('117.3 MB');
    expect(meta).toContain('Version 0.0.1');
  });

  it('falls back to the fallback URL when no document is chosen', () => {
    const wrapper = mountWith({
      ...SECTION,
      installer: null,
      downloadUrl: 'https://example.test/Ruzivoflow-Setup.exe',
    });

    expect(wrapper.find('.download__btn').attributes('href'))
      .toBe('https://example.test/Ruzivoflow-Setup.exe');
  });

  it('renders nothing when there is no file to download', () => {
    const wrapper = mountWith({ ...SECTION, installer: null, downloadUrl: '' });

    expect(wrapper.find('.download').exists()).toBe(false);
  });

  it('renders nothing when the section is absent', () => {
    const wrapper = mountWith(null);

    expect(wrapper.find('.download').exists()).toBe(false);
  });

  it('shows the section artwork the CMS provides', () => {
    const wrapper = mountWith({
      ...SECTION,
      image: { image: 'http://cms.test/media/through-the-window.svg', name: 'through-the-window' },
    });

    expect(wrapper.find('.download__art').attributes('src'))
      .toBe('http://cms.test/media/through-the-window.svg');
    expect(wrapper.find('.download__panel').classes()).toContain('download__panel--with-art');
  });

  it('omits the artwork slot when no image is chosen', () => {
    const wrapper = mountWith(SECTION);

    expect(wrapper.find('.download__art').exists()).toBe(false);
    expect(wrapper.find('.download__panel').classes()).not.toContain('download__panel--with-art');
  });
});
