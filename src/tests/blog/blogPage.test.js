import {
  describe, it, expect, vi, beforeEach, afterAll,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import BlogPage from 'src/pages/Blog/BlogPage.vue';

/**
 * The blog index. Mounted against the real store with only axios mocked, so
 * these cover the page and its store talking to each other: paging through a
 * long list, the category chips, and the two failure states a visitor can hit.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));
vi.mock('quasar', () => ({ useMeta: () => {} }));

/** jsdom has no layout engine, so the pagination handler's scroll is a no-op here. */
const realScrollIntoView = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = vi.fn();
afterAll(() => {
  Element.prototype.scrollIntoView = realScrollIntoView;
});

const QPaginationStub = {
  props: ['modelValue', 'max'],
  emits: ['update:modelValue'],
  template: '<div class="pagination-stub" :data-max="max">{{ modelValue }}</div>',
};

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      QPage: { template: '<div><slot /></div>' },
      QBanner: { template: '<div class="banner"><slot /><slot name="action" /></div>' },
      QBtn: {
        props: ['label'],
        emits: ['click'],
        template: '<button @click="$emit(\'click\')">{{ label }}<slot /></button>',
      },
      QSpinner: { template: '<div class="spinner" />' },
      QIcon: true,
      QPagination: QPaginationStub,
      PostCard: { props: ['post'], template: '<div class="post-card-stub">{{ post.title }}</div>' },
      RouterLink: {
        props: ['to'],
        template: '<a class="stub-link" :data-to="JSON.stringify(to)"><slot /></a>',
      },
    },
    config: { warnHandler: () => {} },
  },
};

function makePosts(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    title: `Post ${i + 1}`,
    slug: `post-${i + 1}`,
    content: '<p>body</p>',
    featured_image_url: null,
  }));
}

const CATEGORIES = [
  {
    id: 1, name: 'Data Science', slug: 'data-science', posts_count: 4,
  },
  {
    id: 2, name: 'Our Products', slug: 'our-products', posts_count: 2,
  },
  {
    id: 3, name: 'Automation', slug: 'automation', posts_count: 0,
  },
];

/** Answers each endpoint the page calls on mount. */
function respondWith({ posts = [], categories = [], postsError = null } = {}) {
  api.get.mockImplementation((url) => {
    if (url.startsWith('api/blog/posts/')) {
      return postsError ? Promise.reject(postsError) : Promise.resolve({ data: posts });
    }
    if (url.startsWith('api/blog/categories/')) {
      return Promise.resolve({ data: categories });
    }
    return Promise.resolve({ data: [] });
  });
}

async function mountBlog(options) {
  respondWith(options);
  const wrapper = mount(BlogPage, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

function cardTitles(wrapper) {
  return wrapper.findAll('.post-card-stub').map((c) => c.text());
}

beforeEach(() => {
  api.get.mockReset();
  // Featured-post choice is random; pin it so the hero is assertable.
  vi.spyOn(Math, 'random').mockReturnValue(0);
  setActivePinia(createPinia());
});

describe('article list', () => {
  it('renders a card per post once loaded', async () => {
    const wrapper = await mountBlog({ posts: makePosts(3) });

    expect(cardTitles(wrapper)).toEqual(['Post 1', 'Post 2', 'Post 3']);
    expect(wrapper.find('.spinner').exists()).toBe(false);
  });

  it('shows a spinner while the first load is in flight', async () => {
    api.get.mockReturnValue(new Promise(() => {}));

    const wrapper = mount(BlogPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(wrapper.find('.spinner').exists()).toBe(true);
  });

  it('invites the visitor back when there is nothing published', async () => {
    const wrapper = await mountBlog({ posts: [] });

    expect(wrapper.text()).toContain('No posts found');
    expect(wrapper.findAll('.post-card-stub')).toHaveLength(0);
  });
});

describe('pagination', () => {
  it('shows only the first six articles and offers a second page', async () => {
    const wrapper = await mountBlog({ posts: makePosts(7) });

    expect(cardTitles(wrapper)).toEqual([
      'Post 1', 'Post 2', 'Post 3', 'Post 4', 'Post 5', 'Post 6',
    ]);
    expect(wrapper.find('.pagination-stub').attributes('data-max')).toBe('2');
  });

  it('hides the pager when everything fits on one page', async () => {
    const wrapper = await mountBlog({ posts: makePosts(6) });

    expect(wrapper.find('.pagination-stub').exists()).toBe(false);
  });

  it('shows the remainder on the second page', async () => {
    const wrapper = await mountBlog({ posts: makePosts(7) });

    await wrapper.findComponent(QPaginationStub).vm.$emit('update:modelValue', 2);
    await flushPromises();

    expect(cardTitles(wrapper)).toEqual(['Post 7']);
  });

  it('counts the visible range for the reader', async () => {
    const wrapper = await mountBlog({ posts: makePosts(7) });

    expect(wrapper.find('.blog-posts__meta').text()).toBe('Showing 1–6 of 7');

    await wrapper.findComponent(QPaginationStub).vm.$emit('update:modelValue', 2);
    await flushPromises();

    expect(wrapper.find('.blog-posts__meta').text()).toBe('Showing 7–7 of 7');
  });
});

describe('featured article', () => {
  it('promotes a post with an image over one without', async () => {
    const posts = [
      { ...makePosts(1)[0], id: 1, title: 'No image' },
      {
        id: 2, title: 'With image', slug: 'with-image', content: '<p>b</p>', featured_image_url: 'http://api.test/c.png',
      },
    ];

    const wrapper = await mountBlog({ posts });

    expect(wrapper.find('.blog-hero__featuredTitle').text()).toBe('With image');
  });

  it('links the hero at the featured post', async () => {
    const wrapper = await mountBlog({ posts: makePosts(3) });

    const to = JSON.parse(wrapper.find('.blog-hero__featuredTitle').attributes('data-to'));
    expect(to).toEqual({ name: 'blog-post', params: { slug: 'post-1' } });
  });

  it('falls back to the illustration when there are no posts', async () => {
    const wrapper = await mountBlog({ posts: [] });

    expect(wrapper.find('.blog-hero__featured').exists()).toBe(false);
    expect(wrapper.find('.blog-hero__placeholder').exists()).toBe(true);
  });
});

describe('category chips', () => {
  it('lists the categories and their post counts', async () => {
    const wrapper = await mountBlog({ posts: makePosts(1), categories: CATEGORIES });

    const chips = wrapper.findAll('.blog-catChip');
    expect(chips.map((c) => c.find('.blog-catChip__label').text()))
      .toEqual(['Data Science', 'Automation']);
    expect(chips[0].find('.blog-catChip__count').text()).toBe('4');
  });

  it('hides the retired "our-products" category', async () => {
    const wrapper = await mountBlog({ posts: makePosts(1), categories: CATEGORIES });

    expect(wrapper.text()).not.toContain('Our Products');
  });

  it('omits the count badge for an empty category', async () => {
    const wrapper = await mountBlog({ posts: makePosts(1), categories: CATEGORIES });

    const automation = wrapper.findAll('.blog-catChip').at(1);
    expect(automation.find('.blog-catChip__count').exists()).toBe(false);
  });

  it('drops the whole section when the CMS has no categories', async () => {
    const wrapper = await mountBlog({ posts: makePosts(1), categories: [] });

    expect(wrapper.find('.blog-categories').exists()).toBe(false);
  });
});

describe('failed load', () => {
  it('explains the failure instead of showing an empty blog', async () => {
    const wrapper = await mountBlog({
      postsError: { response: { data: { message: 'Service unavailable' } } },
    });

    expect(wrapper.find('.banner').text()).toContain('Service unavailable');
    expect(wrapper.findAll('.post-card-stub')).toHaveLength(0);
  });

  it('retries the request when the reader asks it to', async () => {
    const wrapper = await mountBlog({
      postsError: Object.assign(new Error('Network Error'), { request: {} }),
    });

    respondWith({ posts: makePosts(2) });
    await wrapper.find('.banner button').trigger('click');
    await flushPromises();

    expect(cardTitles(wrapper)).toEqual(['Post 1', 'Post 2']);
    expect(wrapper.find('.banner').exists()).toBe(false);
  });
});
