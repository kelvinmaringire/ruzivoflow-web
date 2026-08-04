import {
  describe, it, expect, vi, beforeEach, afterAll,
} from 'vitest';
import { reactive } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import CategoryPage from 'src/pages/Blog/CategoryPage.vue';
import TagPage from 'src/pages/Blog/TagPage.vue';

/**
 * The two listing pages reached from a chip or a tag pill. Both resolve their
 * heading from a separately-fetched taxonomy list, so the case that matters is
 * the one where the posts arrive but the category/tag itself is unknown.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

const notify = vi.fn();
vi.mock('quasar', () => ({
  useMeta: () => {},
  useQuasar: () => ({ notify }),
}));

const route = reactive({ params: { slug: 'data-science' } });
const router = { replace: vi.fn(), push: vi.fn() };
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => router,
}));

const realScrollIntoView = Element.prototype.scrollIntoView;
Element.prototype.scrollIntoView = vi.fn();
afterAll(() => {
  Element.prototype.scrollIntoView = realScrollIntoView;
});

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
      QPagination: {
        props: ['modelValue', 'max'],
        emits: ['update:modelValue'],
        template: '<div class="pagination-stub" :data-max="max" />',
      },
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
  }));
}

const CATEGORIES = [
  {
    id: 1, name: 'Data Science', slug: 'data-science', description: 'All about data',
  },
];
const TAGS = [{ id: 3, name: 'ETL', slug: 'etl' }];

function respondWith({
  posts = [], categories = CATEGORIES, tags = TAGS, postsError = null,
} = {}) {
  api.get.mockImplementation((url) => {
    if (url.includes('/posts/')) {
      return postsError ? Promise.reject(postsError) : Promise.resolve({ data: posts });
    }
    if (url.includes('/categories/')) return Promise.resolve({ data: categories });
    if (url.includes('/tags/')) return Promise.resolve({ data: tags });
    return Promise.resolve({ data: [] });
  });
}

async function mountPage(component, options) {
  respondWith(options);
  const wrapper = mount(component, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

function cardTitles(wrapper) {
  return wrapper.findAll('.post-card-stub').map((c) => c.text());
}

beforeEach(() => {
  api.get.mockReset();
  notify.mockReset();
  router.replace.mockReset();
  route.params = { slug: 'data-science' };
  setActivePinia(createPinia());
});

describe('CategoryPage', () => {
  it('asks the API for that category only', async () => {
    await mountPage(CategoryPage, { posts: makePosts(2) });

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/category/data-science/');
  });

  it('titles the page from the fetched category', async () => {
    const wrapper = await mountPage(CategoryPage, { posts: makePosts(1) });

    expect(wrapper.find('.blog-catHero__title').text()).toBe('Data Science');
    expect(wrapper.find('.blog-catHero__subtitle').text()).toBe('All about data');
  });

  it('builds a readable heading from the slug when the category is unknown', async () => {
    route.params = { slug: 'machine-learning' };

    const wrapper = await mountPage(CategoryPage, { posts: makePosts(1), categories: [] });

    expect(wrapper.find('.blog-catHero__title').text()).toBe('Machine Learning');
    expect(wrapper.find('.blog-catHero__subtitle').text()).toBe('Posts in this category');
  });

  it('redirects the retired "our-products" category to the blog index', async () => {
    route.params = { slug: 'our-products' };

    await mountPage(CategoryPage, { posts: makePosts(1) });

    expect(router.replace).toHaveBeenCalledWith({ name: 'blog-index' });
    // The redirect happens instead of the request, not alongside it.
    expect(api.get).not.toHaveBeenCalledWith('api/blog/posts/category/our-products/');
  });

  it('reloads when the reader moves to another category', async () => {
    const wrapper = await mountPage(CategoryPage, { posts: makePosts(1) });

    respondWith({ posts: makePosts(3) });
    route.params = { slug: 'automation' };
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/category/automation/');
    expect(cardTitles(wrapper)).toHaveLength(3);
  });

  it('says so when the category has no articles', async () => {
    const wrapper = await mountPage(CategoryPage, { posts: [] });

    expect(wrapper.text()).toContain('No posts in this category');
  });

  it('pages at six articles like the index does', async () => {
    const wrapper = await mountPage(CategoryPage, { posts: makePosts(8) });

    expect(cardTitles(wrapper)).toHaveLength(6);
    expect(wrapper.find('.pagination-stub').attributes('data-max')).toBe('2');
    expect(wrapper.find('.blog-posts__meta').text()).toBe('Showing 1–6 of 8');
  });

  it('shows the error with a way back to the full blog', async () => {
    const wrapper = await mountPage(CategoryPage, {
      postsError: { response: { data: { message: 'Service unavailable' } } },
    });

    expect(wrapper.find('.banner').text()).toContain('Service unavailable');
    expect(wrapper.find('.banner').text()).toContain('All articles');
  });

  it('always offers a breadcrumb back to the index', async () => {
    const wrapper = await mountPage(CategoryPage, { posts: makePosts(1) });

    const to = JSON.parse(wrapper.find('.blog-breadcrumb__link').attributes('data-to'));
    expect(to).toEqual({ name: 'blog-index' });
  });
});

describe('TagPage', () => {
  beforeEach(() => {
    route.params = { slug: 'etl' };
  });

  it('asks the API for that tag only', async () => {
    await mountPage(TagPage, { posts: makePosts(2) });

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/tag/etl/');
    expect(api.get).toHaveBeenCalledWith('api/blog/tags/');
  });

  it('renders a card per tagged post', async () => {
    const wrapper = await mountPage(TagPage, { posts: makePosts(2) });

    expect(cardTitles(wrapper)).toEqual(['Post 1', 'Post 2']);
  });

  it('reloads when the reader moves to another tag', async () => {
    await mountPage(TagPage, { posts: makePosts(1) });

    route.params = { slug: 'sql' };
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/tag/sql/');
  });

  it('notifies rather than silently showing an empty page when the load fails', async () => {
    await mountPage(TagPage, {
      postsError: Object.assign(new Error('Network Error'), { request: {} }),
    });

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'negative',
      message: 'Failed to load posts for this tag.',
    }));
  });
});
