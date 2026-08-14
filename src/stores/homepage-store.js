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
    /** The "does your business do this?" checklist that opens the page. */
    painPointsSection(state) {
      return state.homepage?.painPoints ?? null;
    },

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

    /**
     * Desktop-app download. Shown on the homepage and the pricing page, so both
     * read this one section and a new build only has to be published once.
     */
    downloadSection(state) {
      return state.homepage?.download ?? null;
    },

    /**
     * Legal copy. The API serves `legal` as a StreamField list (capped at one
     * block), so it has to be unwrapped — reading `homepage.privacy_policy`
     * directly always came back undefined and left both pages showing their
     * "not available" banner.
     */
    legalBlock(state) {
      const block = state.homepage?.legal;
      if (Array.isArray(block)) return block[0] ?? null;
      return block ?? null;
    },

    privacyPolicyHtml() {
      return this.legalBlock?.privacy_policy || '';
    },

    termsOfServiceHtml() {
      return this.legalBlock?.terms_of_service || '';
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
