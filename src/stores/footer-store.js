import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';
import itaPlanLogo from '../assets/itaplan_logo.png';

/**
 * Footer content lives in Wagtail (Settings → Footer) and is served by
 * `/api/home/footer/`. These defaults keep the footer rendering when the API is
 * unreachable, and stand in for anything the CMS payload doesn't carry.
 */
const DEFAULT_FOOTER = {
  brand: 'Ruzivoflow',
  tagline: 'Visual node editor for data workflows — drag, connect, and run.',
  copyrightLine: `© ${new Date().getFullYear()} Ruzivoflow. All rights reserved.`,

  headings: {
    site: 'Site',
    contact: 'Contact',
    ecosystem: 'Also from us',
  },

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
    { label: 'Home', href: '/' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Documentation', href: '/documentation' },
    { label: 'Blog', href: '/blog' },
    { label: 'Privacy Policy', href: '/privacy-policy' },
    { label: 'Terms of Service', href: '/terms-of-service' },
  ],

  socialLinks: [
    { name: 'LinkedIn', url: 'https://www.linkedin.com/company/ruzivoflow', icon: 'linkedin' },
    { name: 'YouTube', url: 'https://www.youtube.com/@ruzivoflow', icon: 'youtube' },
    { name: 'Facebook', url: 'https://www.facebook.com/ruzivoflow', icon: 'facebook' },
  ],

  // `logoSrc` is a bundled asset rather than a CMS image; entries added in Wagtail
  // carry a `logo` object instead.
  ecosystemApps: [
    {
      name: 'Ita Plan',
      logoSrc: itaPlanLogo,
      platformLabel: 'Android · Free on Google Play',
      tagline: 'Offline-first productivity',
      description: 'Notes, checklists, contacts, and quotations — private on your device.',
      websiteUrl: 'https://itaplan.ruzivoflow.com/',
      websiteLabel: 'Visit site',
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.itaplan.app',
      playStoreLabel: 'Google Play',
    },
  ],
};

/**
 * Fill in what the CMS payload doesn't carry. A key the CMS sends empty is
 * honoured — that's an editor removing a line — but an empty list means "keep the
 * built-in one", matching the help text on those fields in the admin.
 */
function fill(defaults, incoming) {
  if (!incoming || typeof incoming !== 'object') return defaults;

  const merged = { ...defaults, ...incoming };

  Object.entries(defaults).forEach(([key, fallback]) => {
    if (Array.isArray(fallback)) {
      const value = incoming[key];
      merged[key] = Array.isArray(value) && value.length ? value : fallback;
    } else if (fallback && typeof fallback === 'object') {
      merged[key] = fill(fallback, incoming[key]);
    }
  });

  return merged;
}

export const useFooterStore = defineStore('footer', {
  state: () => ({
    footer: null,
    loaded: false,
    loadError: null,
  }),

  getters: {
    content: (state) => fill(DEFAULT_FOOTER, state.footer),

    brand() {
      return this.content.brand;
    },
    tagline() {
      return this.content.tagline;
    },
    copyrightLine() {
      return this.content.copyrightLine;
    },
    headings() {
      return this.content.headings;
    },
    contact() {
      return this.content.contact;
    },
    siteLinks() {
      return this.content.siteLinks;
    },
    socialLinks() {
      return this.content.socialLinks;
    },
    ecosystemApps() {
      return this.content.ecosystemApps;
    },
  },

  actions: {
    async fetchFooterData() {
      this.loadError = null;

      try {
        const response = await api.get('api/home/footer/');
        this.footer = response.data;
      } catch (error) {
        this.footer = null;
        this.loadError = error;
        throw error;
      } finally {
        this.loaded = true;
      }
    },
  },
});
