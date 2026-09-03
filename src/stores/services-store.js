import { defineStore } from 'pinia';
import { api } from 'src/boot/axios';

/** Scalar CMS fields copied straight from the Wagtail ServicesPage payload. */
const CMS_TEXT_FIELDS = [
  'heroEyebrow',
  'pageTitle',
  'pageTagline',
  'pageSubtitle',
  'heroImageAlt',
  'servicesTitle',
  'servicesSubtitle',
  'servicesImageAlt',
  'hostingEyebrow',
  'hostingTitle',
  'hostingTagline',
  'hostingBody',
  'hostingImageAlt',
  'hostingFeaturesTitle',
  'hostingFeatureIcon',
  'hostingClosingLine',
];

/** StreamField lists carried by the same payload. */
const CMS_LIST_FIELDS = ['services', 'hostingFeatures', 'hostingCtaButtons'];

/** Wagtail image FKs — null until an editor picks one in the admin. */
const CMS_IMAGE_FIELDS = ['heroImage', 'servicesImage', 'hostingImage'];

/**
 * The CMS-owned slice of state, built from a ServicesPage payload — or blank
 * when there is none. /services renders nothing the Wagtail admin does not
 * supply, so this is also the initial state.
 */
function cmsState(page) {
  const data = page || {};
  const state = {};

  CMS_TEXT_FIELDS.forEach((key) => {
    state[key] = data[key] ?? '';
  });
  CMS_LIST_FIELDS.forEach((key) => {
    state[key] = Array.isArray(data[key]) ? data[key] : [];
  });
  CMS_IMAGE_FIELDS.forEach((key) => {
    state[key] = data[key] ?? null;
  });

  /** Browser/meta copy from the page's Promote tab in Wagtail. */
  state.seoTitle = data.meta?.seo_title ?? '';
  state.searchDescription = data.meta?.search_description ?? '';

  return state;
}

export const useServicesStore = defineStore('services', {
  state: () => ({
    ...cmsState(null),
    loaded: false,
    loadError: null,
  }),

  actions: {
    /**
     * GET the Wagtail ServicesPage (slug "services"). A failed or missing page
     * leaves the CMS-owned state blank; the page has no bundled copy. The error
     * is kept rather than rethrown so /services shows its own inline notice
     * instead of tripping App.vue's global toast — same as fetchPricing.
     */
    async fetchServices() {
      this.loadError = null;
      try {
        const response = await api.get('api/v2/pages/', {
          params: { type: 'services.ServicesPage', slug: 'services', fields: '*' },
        });
        Object.assign(this, cmsState(response.data?.items?.[0]));
      } catch (err) {
        this.loadError = err;
        Object.assign(this, cmsState(null));
      } finally {
        this.loaded = true;
      }
      return this.$state;
    },
  },
});
