import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { reactive } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import BlogDetailPage from 'src/pages/Blog/BlogDetailPage.vue';

/**
 * The article page. Beyond rendering the post, it derives the SEO meta tags
 * that decide how the article appears in search results, with three levels of
 * fallback — so those are asserted directly off the useMeta payload.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

/** useMeta receives a getter; keep it so the tests can read the live values. */
let metaSource = null;
vi.mock('quasar', () => ({
  useMeta: (source) => { metaSource = source; },
}));

const meta = () => (typeof metaSource === 'function' ? metaSource() : metaSource);

const route = reactive({ params: { slug: 'workflow-basics' } });
vi.mock('vue-router', () => ({ useRoute: () => route }));

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      QPage: { template: '<div><slot /></div>' },
      QBanner: { template: '<div class="banner"><slot /><slot name="action" /></div>' },
      QBtn: { props: ['label'], template: '<button>{{ label }}<slot /></button>' },
      QSpinner: { template: '<div class="spinner" />' },
      QIcon: true,
      RouterLink: {
        props: ['to'],
        template: '<a class="stub-link" :data-to="JSON.stringify(to)"><slot /></a>',
      },
    },
    config: { warnHandler: () => {} },
  },
};

const POST = {
  id: 1,
  title: 'Workflow basics',
  slug: 'workflow-basics',
  content: '<p>Pipelines <strong>explained</strong>.</p>',
  featured_image_url: 'http://api.test/media/cover.png',
  author: { username: 'jane', first_name: 'Jane', last_name: 'Doe' },
  category: { id: 2, name: 'Data Science', slug: 'data-science' },
  tags: [{ id: 3, name: 'ETL', slug: 'etl' }],
  created_at: '2026-02-01T10:00:00Z',
  published_at: '2026-02-02T10:00:00Z',
  views: 12,
  meta_description: '',
  meta_keywords: '',
};

async function mountDetail({ post = POST, error = null } = {}) {
  api.get.mockImplementation(() => (
    error ? Promise.reject(error) : Promise.resolve({ data: post })
  ));
  const wrapper = mount(BlogDetailPage, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  api.get.mockReset();
  metaSource = null;
  route.params = { slug: 'workflow-basics' };
  setActivePinia(createPinia());
});

describe('article rendering', () => {
  it('fetches the post named in the route', async () => {
    await mountDetail();

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/workflow-basics/');
  });

  it('renders the title, body and metadata', async () => {
    const wrapper = await mountDetail();

    expect(wrapper.find('.post-title').text()).toBe('Workflow basics');
    expect(wrapper.find('.post-content').html()).toContain('<strong>explained</strong>');
    expect(wrapper.text()).toContain('Jane Doe');
    expect(wrapper.text()).toContain('12 views');
  });

  it('shows the hero image when the post has one', async () => {
    const wrapper = await mountDetail();

    expect(wrapper.find('.img-frame__fg').attributes('src')).toBe('http://api.test/media/cover.png');
  });

  it('drops the hero entirely when there is no image', async () => {
    const wrapper = await mountDetail({ post: { ...POST, featured_image_url: null } });

    expect(wrapper.find('.post-hero__media').exists()).toBe(false);
    expect(wrapper.find('.post-title').text()).toBe('Workflow basics');
  });

  it('breadcrumbs through the category back to the blog', async () => {
    const wrapper = await mountDetail();

    const targets = wrapper.findAll('.blog-breadcrumb__link')
      .map((a) => JSON.parse(a.attributes('data-to')));
    expect(targets).toEqual([
      { name: 'blog-index' },
      { name: 'blog-category', params: { slug: 'data-science' } },
    ]);
  });

  it('breadcrumbs straight back for an uncategorised post', async () => {
    const wrapper = await mountDetail({ post: { ...POST, category: null } });

    expect(wrapper.findAll('.blog-breadcrumb__link')).toHaveLength(1);
  });

  it('lists the tags', async () => {
    const wrapper = await mountDetail();

    expect(wrapper.find('.tag-list').text()).toContain('ETL');
  });

  it('reloads when the reader follows a link to another article', async () => {
    const wrapper = await mountDetail();

    api.get.mockResolvedValue({ data: { ...POST, title: 'Another post', slug: 'another-post' } });
    route.params = { slug: 'another-post' };
    await flushPromises();

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/another-post/');
    expect(wrapper.find('.post-title').text()).toBe('Another post');
  });
});

describe('failure states', () => {
  it('shows a spinner while loading', async () => {
    api.get.mockReturnValue(new Promise(() => {}));

    const wrapper = mount(BlogDetailPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(wrapper.find('.spinner').exists()).toBe(true);
  });

  it('explains a failed load and offers a way back', async () => {
    const wrapper = await mountDetail({
      error: { response: { status: 404, data: { message: 'Not found.' } } },
    });

    expect(wrapper.find('.banner').text()).toContain('Not found.');
    expect(wrapper.find('.banner').text()).toContain('Go Back');
    expect(wrapper.find('.post-title').exists()).toBe(false);
  });
});

describe('SEO metadata', () => {
  it('titles the tab with the article', async () => {
    await mountDetail();

    expect(meta().title).toBe('Workflow basics · Blog');
  });

  it('prefers the editor-written meta description', async () => {
    await mountDetail({ post: { ...POST, meta_description: 'A hand-written summary.' } });

    expect(meta().meta.description.content).toBe('A hand-written summary.');
  });

  it('falls back to a plain-text excerpt of the body', async () => {
    await mountDetail();

    // Note the space before the full stop: each tag becomes a space, so
    // punctuation straight after a closing tag gets separated. See the
    // htmlToExcerpt cases in blogComponents.test.js.
    expect(meta().meta.description.content).toBe('Pipelines explained .');
  });

  it('falls back again when the post has no body to excerpt', async () => {
    await mountDetail({ post: { ...POST, content: '' } });

    expect(meta().meta.description.content).toBe('Read this blog post on Ruzivoflow');
  });

  it('prefers the editor-written keywords', async () => {
    await mountDetail({ post: { ...POST, meta_keywords: 'etl, pipelines' } });

    expect(meta().meta.keywords.content).toBe('etl, pipelines');
  });

  it('builds keywords from the category and tags when none are written', async () => {
    await mountDetail();

    expect(meta().meta.keywords.content).toBe('Ruzivoflow blog, Data Science, ETL');
  });

  it('drops the missing parts rather than emitting empty keywords', async () => {
    await mountDetail({ post: { ...POST, category: null, tags: [] } });

    expect(meta().meta.keywords.content).toBe('Ruzivoflow blog');
  });

  it('stays generic until the post has loaded', async () => {
    api.get.mockReturnValue(new Promise(() => {}));
    mount(BlogDetailPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(meta().title).toBe('Blog post');
  });
});

describe('post body is rendered as raw HTML', () => {
  it('injects markup from the API into the page unsanitized', async () => {
    /**
     * Pinned deliberately: the body goes through `v-html` with no sanitizing
     * step, so any markup the API returns executes in the reader's browser.
     * That is only safe while post authorship is limited to trusted staff —
     * and the API's IsAuthenticatedOrReadOnly permission lets any signed-up
     * account create a post (see blog/tests/test_views.py). DOMPurify is
     * already a dependency and used elsewhere in the app.
     */
    const wrapper = await mountDetail({
      post: { ...POST, content: '<p>hi</p><img src="x" onerror="alert(1)">' },
    });

    expect(wrapper.find('.post-content').html()).toContain('onerror');
  });
});
