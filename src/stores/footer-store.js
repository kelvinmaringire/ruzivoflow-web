import { defineStore } from 'pinia';

/**
 * Demo footer content for the public site.
 * Replace with API fetch when the backend is ready (same shape).
 */
export const useFooterStore = defineStore('footer', {
  state: () => ({
    brand: 'Ruzivoflow',
    copyrightYear: 2026,
    copyrightSuffix: 'All rights reserved.',
    tagline: 'Visual node editor for data workflows — drag, connect, and run.',

    contact: {
      email: 'ruzivoflow@gmail.com',
      phone: '065 826 1000',
      phoneHref: 'tel:+27658261000',
      address: 'Beach Club, Hermanus, Western Cape, South Africa',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Beach+Club%2C+Hermanus%2C+Western+Cape%2C+South+Africa',
      chatLabel: 'Leave us a message',
      chatUrl: 'https://tawk.to/chat/69ef786dfac2aa1c33941ce2/1jn7msrj6',
    },

    siteLinks: [
      { label: 'Home', to: { name: 'homepage' } },
      { label: 'Pricing', to: { name: 'pricing' } },
      { label: 'Documentation', to: { name: 'public-documentation' } },
      { label: 'Blog', to: { name: 'blog-index' } },
      { label: 'Privacy Policy', to: { name: 'privacy-policy' } },
      { label: 'Terms of Service', to: { name: 'terms-of-service' } },
    ],

    socialLinks: [
      {
        name: 'LinkedIn',
        url: 'https://www.linkedin.com/company/ruzivoflow',
        icon: 'linkedin',
      },
      {
        name: 'YouTube',
        url: 'https://www.youtube.com/@ruzivoflow',
        icon: 'youtube',
      },
      {
        name: 'Facebook',
        url: 'https://www.facebook.com/ruzivoflow',
        icon: 'facebook',
      },
    ],

    ecosystemApps: [
      {
        id: 'ita-plan',
        name: 'Ita Plan',
        tagline: 'Offline-first productivity',
        description:
          'Notes, checklists, contacts, and quotations — private on your device.',
        websiteUrl: 'https://itaplan.ruzivoflow.com/',
        playStoreUrl: 'https://play.google.com/store/apps/details?id=com.itaplan.app',
        playStoreLabel: 'Google Play',
        platformLabel: 'Android · Free on Google Play',
      },
    ],
  }),

  getters: {
    copyrightLine: (state) => (
      `© ${state.copyrightYear} ${state.brand}. ${state.copyrightSuffix}`
    ),
  },

  actions: {
    // Placeholder for future API hydration — keep the same state shape.
    async fetchFooterData() {
      return this.$state;
    },
  },
});
