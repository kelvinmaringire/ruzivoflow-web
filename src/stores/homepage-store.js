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

    /**
     * Landing-page sections exactly as the Wagtail API serves them. A section an
     * editor left empty comes back null and its component renders nothing —
     * nothing on the homepage is hardcoded here.
     */
    audienceSection(state) {
      return state.homepage?.audiences ?? null;
    },

    capabilitiesSection(state) {
      return state.homepage?.capabilities ?? null;
    },

    howItWorksSection(state) {
      return state.homepage?.howItWorks ?? null;
    },

    popularNodesSection(state) {
      return state.homepage?.popularNodes ?? null;
    },

    showcase(state) {
      return state.homepage?.showcase ?? null;
    },

    aiSection(state) {
      return state.homepage?.ai ?? null;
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
