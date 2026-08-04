import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import PostCard from 'src/components/Blog/PostCard.vue';
import PostMeta from 'src/components/Blog/PostMeta.vue';
import PostImageFrame from 'src/components/Blog/PostImageFrame.vue';
import TagList from 'src/components/Blog/TagList.vue';
import { htmlToExcerpt } from 'src/utils/textUtils';

/**
 * The pieces every blog listing is built from. They render whatever the API
 * hands over, so the cases that matter are the incomplete ones — a post with
 * no image, no tags, or an author with no real name.
 */

vi.mock('src/boot/axios', () => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn(), post: vi.fn() },
}));

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      RouterLink: {
        props: ['to'],
        template: '<a class="stub-link" :data-to="JSON.stringify(to)"><slot /></a>',
      },
      QIcon: true,
    },
    config: { warnHandler: () => {} },
  },
};

const POST = {
  id: 1,
  title: 'Workflow basics',
  slug: 'workflow-basics',
  content: '<p>Pipelines <strong>explained</strong> end to end.</p>',
  featured_image_url: 'http://api.test/media/cover.png',
  author: { username: 'jane', first_name: 'Jane', last_name: 'Doe' },
  category: { id: 2, name: 'Data Science', slug: 'data-science' },
  tags: [{ id: 3, name: 'ETL', slug: 'etl' }],
  created_at: '2026-02-01T10:00:00Z',
  published_at: '2026-02-02T10:00:00Z',
};

function linkTargets(wrapper) {
  return wrapper.findAll('.stub-link').map((a) => JSON.parse(a.attributes('data-to')));
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('htmlToExcerpt', () => {
  it('strips markup down to readable text', () => {
    expect(htmlToExcerpt('<p>Hello <strong>world</strong></p>')).toBe('Hello world');
  });

  it('collapses the whitespace left behind by block tags', () => {
    expect(htmlToExcerpt('<h2>Title</h2>\n\n<p>Body   text</p>')).toBe('Title Body text');
  });

  it('truncates with an ellipsis past the limit', () => {
    const excerpt = htmlToExcerpt('<p>abcdefghij</p>', 5);

    expect(excerpt).toBe('abcde…');
  });

  it('leaves text that already fits alone', () => {
    expect(htmlToExcerpt('<p>short</p>', 50)).toBe('short');
  });

  it('returns an empty string for empty or missing content', () => {
    expect(htmlToExcerpt(null)).toBe('');
    expect(htmlToExcerpt('<p></p>')).toBe('');
  });

  it('leaves a space before punctuation that follows a closing tag', () => {
    /**
     * Cosmetic wart, pinned so a fix is a deliberate change: every tag becomes
     * a space, so "<strong>x</strong>." reads "x ." in card excerpts and in
     * the meta description on the article page.
     */
    expect(htmlToExcerpt('<p>Pipelines <strong>explained</strong>.</p>')).toBe('Pipelines explained .');
  });
});

describe('PostCard', () => {
  it('renders the title and a plain-text excerpt of the body', () => {
    const wrapper = mount(PostCard, { props: { post: POST }, ...MOUNT_OPTIONS });

    expect(wrapper.find('.post-card__title').text()).toBe('Workflow basics');
    expect(wrapper.find('.post-card__excerpt').text()).toBe('Pipelines explained end to end.');
  });

  it('points every link at the post route', () => {
    const wrapper = mount(PostCard, { props: { post: POST }, ...MOUNT_OPTIONS });

    const postLinks = linkTargets(wrapper).filter((to) => to.name === 'blog-post');
    expect(postLinks.length).toBeGreaterThanOrEqual(3);
    postLinks.forEach((to) => {
      expect(to.params).toEqual({ slug: 'workflow-basics' });
    });
  });

  it('shows the featured image when the post has one', () => {
    const wrapper = mount(PostCard, { props: { post: POST }, ...MOUNT_OPTIONS });

    expect(wrapper.find('.img-frame__fg').attributes('src')).toBe('http://api.test/media/cover.png');
    expect(wrapper.find('.img-frame__fg').attributes('alt')).toBe('Workflow basics');
  });

  it('falls back to a placeholder frame when there is no image', () => {
    const wrapper = mount(PostCard, {
      props: { post: { ...POST, featured_image_url: null } },
      ...MOUNT_OPTIONS,
    });

    expect(wrapper.find('.img-frame__fg').exists()).toBe(false);
    expect(wrapper.find('.img-frame__fallback').exists()).toBe(true);
  });

  it('hides the excerpt for a post with no body', () => {
    const wrapper = mount(PostCard, {
      props: { post: { ...POST, content: '' } },
      ...MOUNT_OPTIONS,
    });

    expect(wrapper.find('.post-card__excerpt').exists()).toBe(false);
  });

  it('hides the tag row for an untagged post', () => {
    const wrapper = mount(PostCard, {
      props: { post: { ...POST, tags: [] } },
      ...MOUNT_OPTIONS,
    });

    expect(wrapper.find('.tag-list').exists()).toBe(false);
  });
});

describe('PostMeta', () => {
  function mountMeta(props) {
    return mount(PostMeta, { props, ...MOUNT_OPTIONS });
  }

  it('prefers the author full name', () => {
    const wrapper = mountMeta({ author: POST.author });

    expect(wrapper.text()).toContain('Jane Doe');
  });

  it('falls back to the username when no real name is set', () => {
    const wrapper = mountMeta({ author: { username: 'jane', first_name: '', last_name: '' } });

    expect(wrapper.text()).toContain('jane');
  });

  it('uses whichever half of the name exists', () => {
    expect(mountMeta({ author: { username: 'j', first_name: 'Jane', last_name: '' } }).text())
      .toContain('Jane');
    expect(mountMeta({ author: { username: 'j', first_name: '', last_name: 'Doe' } }).text())
      .toContain('Doe');
  });

  it('shows the publication date in long form', () => {
    const wrapper = mountMeta({ publishedAt: '2026-02-02T10:00:00Z' });

    expect(wrapper.text()).toContain('February 2, 2026');
  });

  it('falls back to the creation date for an unpublished post', () => {
    const wrapper = mountMeta({ createdAt: '2026-01-15T10:00:00Z', publishedAt: null });

    expect(wrapper.text()).toContain('January 15, 2026');
  });

  it('mentions an update only when it differs from publication day', () => {
    const sameDay = mountMeta({
      publishedAt: '2026-02-02T10:00:00Z',
      updatedAt: '2026-02-02T18:00:00Z',
    });
    const laterDay = mountMeta({
      publishedAt: '2026-02-02T10:00:00Z',
      updatedAt: '2026-03-09T10:00:00Z',
    });

    expect(sameDay.text()).not.toContain('Updated');
    expect(laterDay.text()).toContain('Updated March 9, 2026');
  });

  it('links the category badge to its listing', () => {
    const wrapper = mountMeta({ category: POST.category });

    expect(linkTargets(wrapper)[0]).toEqual({
      name: 'blog-category',
      params: { slug: 'data-science' },
    });
  });

  it('renders nothing but the wrapper when it has no data at all', () => {
    const wrapper = mountMeta({});

    expect(wrapper.find('.post-meta__row').exists()).toBe(false);
    expect(wrapper.find('.post-meta__badge').exists()).toBe(false);
  });

  it('singularises a single view', () => {
    expect(mountMeta({ views: 1 }).text()).toContain('1 view');
    expect(mountMeta({ views: 2 }).text()).toContain('2 views');
  });

  it('shows a zero view count rather than hiding it', () => {
    expect(mountMeta({ views: 0 }).text()).toContain('0 views');
  });
});

describe('TagList', () => {
  const TAGS = [
    { id: 1, name: 'ETL', slug: 'etl' },
    { id: 2, name: 'SQL', slug: 'sql' },
    { id: 3, name: 'Python', slug: 'python' },
    { id: 4, name: 'Pipelines', slug: 'pipelines' },
  ];

  it('renders every tag when uncapped', () => {
    const wrapper = mount(TagList, { props: { tags: TAGS }, ...MOUNT_OPTIONS });

    expect(wrapper.findAll('.stub-link')).toHaveLength(4);
    expect(wrapper.find('.tag-pill--more').exists()).toBe(false);
  });

  it('caps the list and counts the overflow', () => {
    const wrapper = mount(TagList, { props: { tags: TAGS, max: 3 }, ...MOUNT_OPTIONS });

    expect(wrapper.findAll('.stub-link')).toHaveLength(3);
    expect(wrapper.find('.tag-pill--more').text()).toBe('+1');
  });

  it('shows no overflow pill when the cap is not reached', () => {
    const wrapper = mount(TagList, { props: { tags: TAGS.slice(0, 2), max: 3 }, ...MOUNT_OPTIONS });

    expect(wrapper.find('.tag-pill--more').exists()).toBe(false);
  });

  it('links each tag to its listing', () => {
    const wrapper = mount(TagList, { props: { tags: TAGS.slice(0, 1) }, ...MOUNT_OPTIONS });

    expect(linkTargets(wrapper)[0]).toEqual({ name: 'blog-tag', params: { slug: 'etl' } });
  });

  it('renders nothing at all for an empty tag list', () => {
    const wrapper = mount(TagList, { props: { tags: [] }, ...MOUNT_OPTIONS });

    expect(wrapper.find('.tag-list').exists()).toBe(false);
  });
});

describe('PostImageFrame', () => {
  it('renders the blurred backdrop copy behind the real image', () => {
    const wrapper = mount(PostImageFrame, {
      props: { src: 'http://api.test/cover.png', alt: 'Cover' },
      ...MOUNT_OPTIONS,
    });

    // The backdrop is decorative, so it must stay out of the accessibility tree.
    const backdrop = wrapper.find('.img-frame__backdrop');
    expect(backdrop.attributes('aria-hidden')).toBe('true');
    expect(backdrop.attributes('alt')).toBe('');
    expect(wrapper.find('.img-frame__fg').attributes('alt')).toBe('Cover');
  });

  it('applies the requested aspect ratio', () => {
    const wrapper = mount(PostImageFrame, {
      props: { src: 'http://api.test/cover.png', aspectRatio: '16/12' },
      ...MOUNT_OPTIONS,
    });

    expect(wrapper.find('.img-frame').attributes('style')).toContain('16/12');
  });

  it('lazy-loads by default and defers to an eager hero', () => {
    const lazy = mount(PostImageFrame, { props: { src: 'x.png' }, ...MOUNT_OPTIONS });
    const eager = mount(PostImageFrame, {
      props: { src: 'x.png', loading: 'eager' },
      ...MOUNT_OPTIONS,
    });

    expect(lazy.find('.img-frame__fg').attributes('loading')).toBe('lazy');
    expect(eager.find('.img-frame__fg').attributes('loading')).toBe('eager');
  });
});
