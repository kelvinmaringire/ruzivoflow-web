import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import PainPointsSection from 'src/components/LandingPage/PainPointsSection.vue';
import AudienceSection from 'src/components/LandingPage/AudienceSection.vue';
import PopularNodesSection from 'src/components/LandingPage/PopularNodesSection.vue';
import ShowcaseSection from 'src/components/LandingPage/ShowcaseSection.vue';
import AiSection from 'src/components/LandingPage/AiSection.vue';
import { useHomePageStore } from 'src/stores/homepage-store';

vi.mock('src/boot/axios', () => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

// `v-reveal` and the Quasar components come from boot files the tests don't load;
// stubbing the directive is enough to render, and unresolved components keep their
// bindings as plain attributes.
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

function mountWith(component, homepage) {
  useHomePageStore().homepage = homepage;
  return mount(component, MOUNT_OPTIONS);
}

describe('PainPointsSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the checklist and the closing note the CMS provides', () => {
    const wrapper = mountWith(PainPointsSection, {
      painPoints: {
        eyebrow: 'Sound familiar?',
        title: 'Does your business do this every week?',
        subtitle: 'Hours of the same manual work.',
        note: 'Ruzivoflow automates each of these.',
        items: [
          { icon: 'content_copy', title: 'Copy data between spreadsheets', description: 'Every week.' },
          { icon: 'schedule', title: 'Send the same report every Monday', description: 'By hand.' },
        ],
      },
    });

    expect(wrapper.find('.section-heading__eyebrow').text()).toBe('Sound familiar?');

    const items = wrapper.findAll('.pain__item');
    expect(items).toHaveLength(2);
    expect(items[0].find('.pain__title').text()).toBe('Copy data between spreadsheets');
    expect(items[0].find('.pain__icon > *').attributes('name')).toBe('content_copy');
    expect(wrapper.find('.pain__note').text()).toContain('Ruzivoflow automates each of these.');
  });

  it('hides the closing note when an editor clears it', () => {
    const wrapper = mountWith(PainPointsSection, {
      painPoints: { title: 'Does your business do this?', note: '', items: [] },
    });

    expect(wrapper.find('.pain__note').exists()).toBe(false);
  });

  it('renders nothing when the CMS carries no pain points section', () => {
    const wrapper = mountWith(PainPointsSection, {});

    expect(wrapper.find('.pain').exists()).toBe(false);
  });
});

describe('AudienceSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the heading, artwork, and items the CMS provides', () => {
    const wrapper = mountWith(AudienceSection, {
      audiences: {
        eyebrow: 'Built for teams',
        title: 'Who works in RuzivoFlow?',
        subtitle: 'Analysts and engineers alike.',
        image: { image: 'http://cms.test/media/audience.svg', name: 'audience' },
        items: [
          { icon: 'code', title: 'Developers', description: 'Ship faster.' },
          { icon: 'school', title: 'Students', description: 'Learn by doing.' },
        ],
      },
    });

    expect(wrapper.find('.section-heading__eyebrow').text()).toBe('Built for teams');
    expect(wrapper.find('.section-heading__title').text()).toBe('Who works in RuzivoFlow?');
    expect(wrapper.find('.section-heading__subtitle').text()).toBe('Analysts and engineers alike.');
    expect(wrapper.find('.audience__art').attributes('src')).toBe('http://cms.test/media/audience.svg');

    const cards = wrapper.findAll('.audience__card');
    expect(cards).toHaveLength(2);
    expect(cards[0].find('.audience__title').text()).toBe('Developers');
    expect(cards[0].find('.audience__icon > *').attributes('name')).toBe('code');
  });

  it('renders nothing when the CMS carries no audiences section', () => {
    const wrapper = mountWith(AudienceSection, {});

    expect(wrapper.find('.audience').exists()).toBe(false);
  });

  it('drops the eyebrow and cards the editor cleared', () => {
    const wrapper = mountWith(AudienceSection, {
      audiences: { eyebrow: '', title: 'Who uses RuzivoFlow?', items: [] },
    });

    expect(wrapper.find('.section-heading__eyebrow').exists()).toBe(false);
    expect(wrapper.findAll('.audience__card')).toHaveLength(0);
  });

  it('shows no artwork until an editor picks one', () => {
    const wrapper = mountWith(AudienceSection, {
      audiences: { title: 'Who uses RuzivoFlow?', image: null, items: [] },
    });

    expect(wrapper.find('.audience__art').exists()).toBe(false);
    expect(wrapper.find('.audience__intro').classes()).toContain('audience__intro--no-art');
  });
});

describe('PopularNodesSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('shows no artwork until an editor picks one', () => {
    const wrapper = mountWith(PopularNodesSection, {
      popularNodes: { title: 'Popular nodes', image: null, items: [] },
    });

    expect(wrapper.find('.nodes__art').exists()).toBe(false);
  });

  it('renders nothing when the CMS carries no popular nodes section', () => {
    const wrapper = mountWith(PopularNodesSection, {});

    expect(wrapper.find('.nodes').exists()).toBe(false);
  });

  it('shows the artwork the CMS provides', () => {
    const wrapper = mountWith(PopularNodesSection, {
      popularNodes: {
        title: 'Popular nodes',
        image: { image: 'http://cms.test/media/nodes.svg', name: 'nodes' },
        items: [{ icon: 'description', title: 'Read CSV', category: 'Data Manipulation' }],
      },
    });

    expect(wrapper.find('.nodes__art').attributes('src')).toBe('http://cms.test/media/nodes.svg');
    expect(wrapper.find('.nodes__category').text()).toBe('Data Manipulation');
  });
});

describe('ShowcaseSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('takes its screenshot, alt text, bullet icon, and badge from the CMS', () => {
    const wrapper = mountWith(ShowcaseSection, {
      showcase: {
        title: 'Build pipelines visually',
        description: 'Drag nodes onto the canvas.',
        image: { image: 'http://cms.test/media/canvas.webp', name: 'canvas' },
        imageAlt: 'The node editor canvas',
        bullets: ['Live connections'],
        bulletIcon: 'task_alt',
        badgeLabel: 'Live demo',
      },
    });

    const img = wrapper.find('.showcase__img');
    expect(img.attributes('src')).toBe('http://cms.test/media/canvas.webp');
    expect(img.attributes('alt')).toBe('The node editor canvas');
    expect(wrapper.find('.showcase__bullets q-icon').attributes('name')).toBe('task_alt');
    expect(wrapper.find('.showcase__badge').text()).toBe('Live demo');
  });

  it('hides the badge and bullet icon the editor cleared', () => {
    const wrapper = mountWith(ShowcaseSection, {
      showcase: {
        title: 'T',
        description: 'D',
        image: { image: 'http://cms.test/media/canvas.webp', name: 'canvas' },
        bulletIcon: '',
        badgeLabel: '',
      },
    });

    expect(wrapper.find('.showcase__badge').exists()).toBe(false);
    expect(wrapper.find('.showcase__bullets q-icon').exists()).toBe(false);
  });

  it('drops the framed screenshot until an editor picks an image', () => {
    const wrapper = mountWith(ShowcaseSection, {
      showcase: {
        title: 'T', description: 'D', image: null, badgeLabel: 'Live canvas',
      },
    });

    expect(wrapper.find('.showcase__visual').exists()).toBe(false);
    expect(wrapper.find('.showcase__grid').classes()).toContain('showcase__grid--no-art');
  });
});

describe('AiSection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders the AI features and links them to their documentation pages', () => {
    const wrapper = mountWith(AiSection, {
      ai: {
        eyebrow: 'AI assistant',
        title: 'Describe it. Ruzivoflow builds it.',
        subtitle: 'Say what you want.',
        image: null,
        items: [
          {
            icon: 'smart_toy',
            title: 'Build with AI',
            description: 'The assistant lays out the canvas for you.',
            linkLabel: 'See how it works',
            linkHref: '/documentation#ai-assistant/build-with-ai',
          },
          {
            icon: 'code',
            title: 'Python Code with AI',
            description: 'Draft pandas code from a short description.',
            linkLabel: 'See how it works',
            linkHref: '/documentation#ai-assistant/python-with-ai',
          },
        ],
      },
    });

    expect(wrapper.find('.section-heading__title').text()).toBe('Describe it. Ruzivoflow builds it.');

    const features = wrapper.findAll('.ai__feature');
    expect(features).toHaveLength(2);
    expect(features[0].classes()).toContain('stub-router-link');
    expect(features[0].attributes('href')).toBe('/documentation#ai-assistant/build-with-ai');
    expect(features[0].find('.ai__feature-icon > *').attributes('name')).toBe('smart_toy');
    expect(features[1].attributes('href')).toBe('/documentation#ai-assistant/python-with-ai');
    expect(features[1].find('.ai__feature-link').text()).toContain('See how it works');
  });

  it('shows no artwork until an editor picks one', () => {
    const wrapper = mountWith(AiSection, {
      ai: { title: 'Describe it.', image: null, items: [] },
    });

    expect(wrapper.find('.ai__art').exists()).toBe(false);
    expect(wrapper.find('.ai__card').classes()).toContain('ai__card--no-art');
  });

  it('renders nothing when the CMS carries no AI section', () => {
    const wrapper = mountWith(AiSection, {});

    expect(wrapper.find('.ai').exists()).toBe(false);
  });

  it('renders a feature without a link as plain content', () => {
    const wrapper = mountWith(AiSection, {
      ai: {
        title: 'AI',
        items: [{ icon: 'smart_toy', title: 'Build with AI', description: 'No link here.' }],
      },
    });

    const feature = wrapper.find('.ai__feature');
    expect(feature.element.tagName).toBe('DIV');
    expect(feature.find('.ai__feature-link').exists()).toBe(false);
  });
});
