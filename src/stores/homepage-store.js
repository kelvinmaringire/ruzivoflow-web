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

/**
 * Fallback homepage section content, shaped the way the Wagtail API is expected to
 * return it once the corresponding StreamFields ship (`homepage.audiences`,
 * `homepage.capabilities`, etc). Until then the getters below fall back to this data.
 */
const DEFAULT_AUDIENCES = [
  {
    icon: 'code',
    title: 'Developers',
    description: 'Build complex workflows faster without reinventing the wheel.',
  },
  {
    icon: 'query_stats',
    title: 'Data Analysts',
    description: 'Process and explore data visually — no scripting required.',
  },
  {
    icon: 'business_center',
    title: 'Businesses',
    description: 'Automate repetitive tasks and save hours every week.',
  },
  {
    icon: 'smart_toy',
    title: 'AI Builders',
    description: 'Create AI pipelines and connect models in a few clicks.',
  },
  {
    icon: 'science',
    title: 'Researchers',
    description: 'Turn raw datasets into insights without writing boilerplate code.',
  },
  {
    icon: 'school',
    title: 'Students',
    description: 'Learn data workflows hands-on with an intuitive visual canvas.',
  },
];

const DEFAULT_CAPABILITIES = [
  {
    icon: 'cloud_download',
    title: 'Data ingestion',
    description: 'Pull data from CSV, Excel, JSON, APIs, and databases in seconds.',
  },
  {
    icon: 'cleaning_services',
    title: 'Data cleaning',
    description: 'Remove duplicates, handle missing values, and standardize formats.',
  },
  {
    icon: 'transform',
    title: 'Data transformation',
    description: 'Reshape, merge, and aggregate datasets with drag-and-drop nodes.',
  },
  {
    icon: 'bar_chart',
    title: 'Visualization',
    description: 'Turn data into bar charts, heatmaps, scatter plots, and more.',
  },
  {
    icon: 'psychology',
    title: 'Machine learning',
    description: 'Train, evaluate, and deploy models without leaving the canvas.',
  },
  {
    icon: 'api',
    title: 'API integration',
    description: 'Connect to REST APIs to fetch or push data in real time.',
  },
  {
    icon: 'terminal',
    title: 'Python extensions',
    description: 'Drop into Python code nodes whenever you need full control.',
  },
];

const DEFAULT_HOW_IT_WORKS = [
  {
    icon: 'file_upload',
    title: 'Import Data',
    description: 'Bring in CSV, Excel, JSON, or API data with one click.',
  },
  {
    icon: 'transform',
    title: 'Transform',
    description: 'Clean, filter, merge, and reshape your data visually.',
  },
  {
    icon: 'query_stats',
    title: 'Analyze',
    description: 'Run statistics, aggregations, and machine learning models.',
  },
  {
    icon: 'insights',
    title: 'Visualize',
    description: 'Generate interactive charts and dashboards instantly.',
  },
  {
    icon: 'file_download',
    title: 'Export',
    description: 'Save results or send them to another system via API.',
  },
];

const DEFAULT_POPULAR_NODES = [
  { icon: 'description', title: 'Read CSV', category: 'Data Manipulation' },
  { icon: 'api', title: 'Get API', category: 'Data Manipulation' },
  { icon: 'cleaning_services', title: 'Cleaning', category: 'Data Manipulation' },
  { icon: 'call_merge', title: 'Merge', category: 'Data Manipulation' },
  { icon: 'terminal', title: 'Python Code', category: 'Miscellaneous' },
  { icon: 'bar_chart', title: 'Charts', category: 'Visualization' },
  { icon: 'psychology', title: 'Machine Learning', category: 'Machine Learning' },
];

const DEFAULT_SHOWCASE = {
  eyebrow: 'Node Editor',
  title: 'Build pipelines visually, node by node',
  description: 'Drag nodes onto the canvas, connect them, and watch your data flow from import to export — no code required.',
  bullets: [
    'Drag-and-drop canvas with live connections',
    'Inspect data at every step of the pipeline',
    'Run, schedule, or export with one click',
  ],
};

const DEFAULT_CTA = {
  eyebrow: 'Ready when you are',
  title: 'Start building your first workflow today',
  description: 'Sign up free or explore the canvas with a live demo account — no credit card required.',
  primaryLabel: 'Get Started Free',
  primaryHref: '/auth/register',
  secondaryLabel: 'Try the Demo',
  secondaryHref: '/auth/login',
};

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

    audiences(state) {
      return state.homepage?.audiences ?? DEFAULT_AUDIENCES;
    },

    capabilities(state) {
      return state.homepage?.capabilities ?? DEFAULT_CAPABILITIES;
    },

    howItWorks(state) {
      return state.homepage?.howItWorks ?? DEFAULT_HOW_IT_WORKS;
    },

    popularNodes(state) {
      return state.homepage?.popularNodes ?? DEFAULT_POPULAR_NODES;
    },

    showcase(state) {
      return { ...DEFAULT_SHOWCASE, ...(state.homepage?.showcase ?? {}) };
    },

    cta(state) {
      return { ...DEFAULT_CTA, ...(state.homepage?.cta ?? {}) };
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
