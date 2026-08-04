import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useBlogStore } from 'src/stores/blog-store';

/**
 * The store every blog page reads from. Two things matter beyond the URLs:
 * it has to cope with the list endpoints answering either a bare array or a
 * paginated `{ results }` envelope, and its `loading`/`error` state is what
 * the pages render, so it must be correct even when a request fails.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

const POST = {
  id: 1,
  title: 'Workflow basics',
  slug: 'workflow-basics',
  content: '<p>About pipelines</p>',
  category: { id: 2, name: 'Data Science', slug: 'data-science' },
  tags: [{ id: 3, name: 'ETL', slug: 'etl' }],
};

beforeEach(() => {
  api.get.mockReset();
  setActivePinia(createPinia());
});

describe('fetchPosts', () => {
  it('reads a plain list straight off the endpoint', async () => {
    api.get.mockResolvedValue({ data: [POST] });

    const store = useBlogStore();
    await store.fetchPosts();

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/', { params: {} });
    expect(store.posts).toEqual([POST]);
  });

  it('unwraps a paginated response, in case pagination is switched on', async () => {
    api.get.mockResolvedValue({ data: { count: 1, results: [POST] } });

    const store = useBlogStore();
    await store.fetchPosts();

    expect(store.posts).toEqual([POST]);
  });

  it('forwards query params to the API', async () => {
    api.get.mockResolvedValue({ data: [] });

    await useBlogStore().fetchPosts({ search: 'etl', ordering: '-views' });

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/', {
      params: { search: 'etl', ordering: '-views' },
    });
  });

  it('clears the previous results before loading, so no stale list is shown', async () => {
    const store = useBlogStore();
    store.posts = [POST];

    let postsDuringRequest;
    api.get.mockImplementation(() => {
      postsDuringRequest = [...store.posts];
      return Promise.resolve({ data: [] });
    });

    await store.fetchPosts();

    expect(postsDuringRequest).toEqual([]);
  });

  it('is loading while the request is in flight and settled afterwards', async () => {
    let resolve;
    api.get.mockReturnValue(new Promise((r) => { resolve = r; }));

    const store = useBlogStore();
    const pending = store.fetchPosts();
    expect(store.loading).toBe(true);

    resolve({ data: [POST] });
    await pending;

    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
  });

  it('records the API message and stops loading when the request fails', async () => {
    api.get.mockRejectedValue({ response: { data: { message: 'Service unavailable' } } });

    const store = useBlogStore();

    // The pages catch it themselves; the rejection still has to propagate.
    await expect(store.fetchPosts()).rejects.toBeTruthy();
    expect(store.error).toBe('Service unavailable');
    expect(store.loading).toBe(false);
  });

  it('falls back to the transport error when there is no API body', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));

    const store = useBlogStore();

    await expect(store.fetchPosts()).rejects.toBeTruthy();
    expect(store.error).toBe('Network Error');
  });

  it('clears a previous error on the next successful load', async () => {
    const store = useBlogStore();
    store.error = 'Failed to fetch posts';
    api.get.mockResolvedValue({ data: [POST] });

    await store.fetchPosts();

    expect(store.error).toBeNull();
  });
});

describe('fetchPostBySlug', () => {
  it('loads one post by slug', async () => {
    api.get.mockResolvedValue({ data: POST });

    const store = useBlogStore();
    await store.fetchPostBySlug('workflow-basics');

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/workflow-basics/');
    expect(store.post).toEqual(POST);
  });

  it('surfaces a missing post as an error rather than a silent blank page', async () => {
    api.get.mockRejectedValue({ response: { status: 404, data: { message: 'Not found.' } } });

    const store = useBlogStore();

    await expect(store.fetchPostBySlug('gone')).rejects.toBeTruthy();
    expect(store.error).toBe('Not found.');
    expect(store.loading).toBe(false);
  });

  it('clearPost drops the loaded post when navigating away', async () => {
    api.get.mockResolvedValue({ data: POST });
    const store = useBlogStore();
    await store.fetchPostBySlug('workflow-basics');

    store.clearPost();

    expect(store.post).toBeNull();
  });
});

describe('category and tag lists', () => {
  it('loads categories, unwrapping a paginated envelope', async () => {
    api.get.mockResolvedValue({ data: { results: [{ id: 2, slug: 'data-science' }] } });

    const store = useBlogStore();
    await store.fetchCategories();

    expect(api.get).toHaveBeenCalledWith('api/blog/categories/');
    expect(store.categories).toEqual([{ id: 2, slug: 'data-science' }]);
  });

  it('loads tags', async () => {
    api.get.mockResolvedValue({ data: [{ id: 3, slug: 'etl' }] });

    const store = useBlogStore();
    await store.fetchTags();

    expect(api.get).toHaveBeenCalledWith('api/blog/tags/');
    expect(store.tags).toEqual([{ id: 3, slug: 'etl' }]);
  });

  it('fetches posts for a category', async () => {
    api.get.mockResolvedValue({ data: [POST] });

    const store = useBlogStore();
    await store.fetchPostsByCategory('data-science');

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/category/data-science/');
    expect(store.posts).toEqual([POST]);
  });

  it('fetches posts for a tag', async () => {
    api.get.mockResolvedValue({ data: [POST] });

    const store = useBlogStore();
    await store.fetchPostsByTag('etl');

    expect(api.get).toHaveBeenCalledWith('api/blog/posts/tag/etl/');
    expect(store.posts).toEqual([POST]);
  });

  it('keeps the old list on screen while a tag loads', async () => {
    /**
     * Unlike fetchPosts and fetchPostsByCategory, fetchPostsByTag does not
     * reset `posts` first — so the previous tag's articles stay visible until
     * the new ones land. Pinned here because it is an inconsistency, not a
     * decision the code states anywhere.
     */
    const store = useBlogStore();
    store.posts = [POST];

    let postsDuringRequest;
    api.get.mockImplementation(() => {
      postsDuringRequest = [...store.posts];
      return Promise.resolve({ data: [] });
    });

    await store.fetchPostsByTag('etl');

    expect(postsDuringRequest).toEqual([POST]);
  });
});

describe('filteredPosts', () => {
  /** Client-side filtering the store exposes; no page consumes it yet. */
  const other = {
    id: 2,
    title: 'Colour theory',
    content: '<p>About palettes</p>',
    category: { id: 4, name: 'Design', slug: 'design' },
    tags: [{ id: 5, name: 'UI', slug: 'ui' }],
  };

  function seeded() {
    const store = useBlogStore();
    store.posts = [POST, other];
    return store;
  }

  it('returns everything when no filter is set', () => {
    expect(seeded().filteredPosts).toEqual([POST, other]);
  });

  it('filters by category slug', () => {
    const store = seeded();
    store.setFilter('category', 'design');

    expect(store.filteredPosts).toEqual([other]);
  });

  it('filters by tag slug', () => {
    const store = seeded();
    store.setFilter('tag', 'etl');

    expect(store.filteredPosts).toEqual([POST]);
  });

  it('searches title and body, ignoring case', () => {
    const store = seeded();

    store.setFilter('search', 'WORKFLOW');
    expect(store.filteredPosts).toEqual([POST]);

    store.setFilter('search', 'palettes');
    expect(store.filteredPosts).toEqual([other]);
  });

  it('combines filters', () => {
    const store = seeded();
    store.setFilter('category', 'data-science');
    store.setFilter('search', 'colour');

    expect(store.filteredPosts).toEqual([]);
  });

  it('clearFilters brings the full list back', () => {
    const store = seeded();
    store.setFilter('category', 'design');

    store.clearFilters();

    expect(store.filteredPosts).toEqual([POST, other]);
    expect(store.filters).toEqual({ category: null, tag: null, search: null });
  });

  it('does not crash on a post with no category or tags', () => {
    const store = useBlogStore();
    store.posts = [{ id: 9, title: 'Bare' }];
    store.setFilter('category', 'design');

    expect(store.filteredPosts).toEqual([]);
  });
});
