import { defineStore } from 'pinia';
import { api } from '../boot/axios';

export const useBlogStore = defineStore('blog', {
  state: () => ({
    posts: [],
    post: null,
    categories: [],
    tags: [],
    loading: false,
    error: null,
    filters: {
      category: null,
      tag: null,
      search: null,
    },
  }),

  getters: {
    filteredPosts: (state) => {
      let filtered = [...state.posts];

      if (state.filters.category) {
        filtered = filtered.filter(
          (post) => post.category?.slug === state.filters.category,
        );
      }

      if (state.filters.tag) {
        filtered = filtered.filter(
          (post) => post.tags?.some((tag) => tag.slug === state.filters.tag),
        );
      }

      if (state.filters.search) {
        const searchLower = state.filters.search.toLowerCase();
        filtered = filtered.filter(
          (post) => post.title?.toLowerCase().includes(searchLower)
            || post.excerpt?.toLowerCase().includes(searchLower)
            || post.content?.toLowerCase().includes(searchLower),
        );
      }

      return filtered;
    },
  },

  actions: {
    async fetchPosts(params = {}) {
      this.loading = true;
      this.error = null;
      this.posts = [];
      try {
        const response = await api.get('api/blog/posts/', { params });
        this.posts = response.data.results || response.data;
        return response.data;
      } catch (error) {
        this.error = error.response?.data?.message || error.message || 'Failed to fetch posts';
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async fetchPostBySlug(slug) {
      this.loading = true;
      this.error = null;
      try {
        const response = await api.get(`api/blog/posts/${slug}/`);
        this.post = response.data;
        return response.data;
      } catch (error) {
        this.error = error.response?.data?.message || error.message || 'Failed to fetch post';
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async fetchCategories() {
      const response = await api.get('api/blog/categories/');
      this.categories = response.data.results || response.data;
      return response.data;
    },

    async fetchTags() {
      const response = await api.get('api/blog/tags/');
      this.tags = response.data.results || response.data;
      return response.data;
    },

    async fetchPostsByCategory(categorySlug) {
      this.loading = true;
      this.error = null;
      this.posts = [];
      try {
        const response = await api.get(`api/blog/posts/category/${categorySlug}/`);
        this.posts = response.data.results || response.data;
        return response.data;
      } catch (error) {
        this.error = error.response?.data?.message || error.message || 'Failed to fetch posts by category';
        throw error;
      } finally {
        this.loading = false;
      }
    },

    async fetchPostsByTag(tagSlug) {
      this.loading = true;
      this.error = null;
      try {
        const response = await api.get(`api/blog/posts/tag/${tagSlug}/`);
        this.posts = response.data.results || response.data;
        return response.data;
      } catch (error) {
        this.error = error.response?.data?.message || error.message || 'Failed to fetch posts by tag';
        throw error;
      } finally {
        this.loading = false;
      }
    },

    setFilter(filterType, value) {
      this.filters[filterType] = value;
    },

    clearFilters() {
      this.filters = {
        category: null,
        tag: null,
        search: null,
      };
    },

    clearPost() {
      this.post = null;
    },
  },
});
