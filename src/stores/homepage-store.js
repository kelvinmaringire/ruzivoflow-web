import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';

/** Flatten Wagtail StreamField `hero` block onto the page payload for consumers. */
function normalizeHomePage(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const heroBlock = Array.isArray(data.hero) ? data.hero[0] : null;
  if (heroBlock && typeof heroBlock === 'object') {
    return { ...data, ...heroBlock };
  }

  return data;
}

export const useHomePageStore = defineStore('homepage', {
  state: () => ({
    homepage: null,
    loaded: false,
    loadError: null,
  }),

  getters: {
    isOffline(state) {
      return state.loaded && (state.loadError != null || !state.homepage);
    },
  },

  actions: {
    async fetchHomePageData() {
      this.loaded = false;
      this.loadError = null;

      try {
        const response = await api.get('api/v2/pages/3/');
        this.homepage = normalizeHomePage(response.data);
      } catch (error) {
        this.homepage = null;
        this.loadError = error;
        throw error;
      } finally {
        this.loaded = true;
      }
    },
  },
});
