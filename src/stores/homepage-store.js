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
 * Fallback homepage section content, shaped the way the Wagtail API returns it
 * (`homepage.audiences`, `homepage.capabilities`, ...). Every section is editable
 * in the Wagtail admin; these values only stand in for fields an editor left empty.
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
  image: null,
  imageAlt: 'RuzivoFlow node editor canvas showing a Read CSV to Save File pipeline',
  bullets: [
    'Drag-and-drop canvas with live connections',
    'Inspect data at every step of the pipeline',
    'Run, schedule, or export with one click',
  ],
  bulletIcon: 'check_circle',
  badgeLabel: 'Live canvas',
};

const DEFAULT_AI_SECTION = {
  eyebrow: 'AI assistant',
  title: 'Describe it. Ruzivoflow builds it.',
  subtitle: 'Attach your data, say what you want in plain language, and the assistant plans the '
    + 'workflow and drops the nodes onto the canvas — then writes the Python for you when a step '
    + 'needs custom logic.',
  image: null,
  items: [
    {
      icon: 'smart_toy',
      title: 'Build with AI',
      description: 'Attach a CSV, Excel, or JSON file and describe your goal. The assistant '
        + 'explains its plan step by step, then adds the matching nodes and connections to your '
        + 'canvas, ready to open and Apply.',
      linkLabel: 'See how it works',
      linkHref: '/documentation#ai-assistant/build-with-ai',
    },
    {
      icon: 'code',
      title: 'Python Code with AI',
      description: 'Reference your columns with @ and let the assistant draft pandas code inside '
        + 'the Python Code node — review it, edit it, and Apply when a step needs logic no '
        + 'built-in node covers.',
      linkLabel: 'See how it works',
      linkHref: '/documentation#ai-assistant/python-with-ai',
    },
  ],
};

/** Section headings and artwork, editable per section in the Wagtail admin. */
const DEFAULT_AUDIENCE_SECTION = {
  eyebrow: "Who it's for",
  title: 'Who uses RuzivoFlow?',
  subtitle: 'From first-time analysts to seasoned engineers, RuzivoFlow adapts to how you work.',
  image: null,
  items: DEFAULT_AUDIENCES,
};

const DEFAULT_CAPABILITIES_SECTION = {
  eyebrow: 'What you can do',
  title: 'Key capabilities',
  subtitle: 'Everything you need to move data from raw to ready, in one canvas.',
  image: null,
  items: DEFAULT_CAPABILITIES,
};

const DEFAULT_HOW_IT_WORKS_SECTION = {
  eyebrow: 'The workflow',
  title: 'How it works',
  subtitle: 'Five steps take you from raw data to a finished result.',
  image: null,
  items: DEFAULT_HOW_IT_WORKS,
};

const DEFAULT_POPULAR_NODES_SECTION = {
  eyebrow: 'The node library',
  title: 'Popular nodes',
  subtitle: 'A taste of the building blocks in the library — connect them to build anything.',
  image: null,
  items: DEFAULT_POPULAR_NODES,
};

/**
 * Keys where an empty CMS value means "hide this" rather than "use the default",
 * so an editor can drop an eyebrow, an icon, or the secondary button entirely.
 */
const OPTIONAL_KEYS = new Set([
  'eyebrow',
  'image',
  'imageAlt',
  'bulletIcon',
  'badgeLabel',
  'primaryIcon',
  'secondaryIcon',
  'secondaryLabel',
  'secondaryHref',
]);

/** Merge CMS content over the defaults, ignoring required fields left empty. */
function withDefaults(defaults, section) {
  if (!section || typeof section !== 'object') return defaults;

  const merged = { ...defaults };
  Object.entries(section).forEach(([key, value]) => {
    const isEmpty = value == null
      || value === ''
      || (Array.isArray(value) && value.length === 0);
    if (!isEmpty || OPTIONAL_KEYS.has(key)) merged[key] = value;
  });

  return merged;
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

    audienceSection(state) {
      return withDefaults(DEFAULT_AUDIENCE_SECTION, state.homepage?.audiences);
    },

    capabilitiesSection(state) {
      return withDefaults(DEFAULT_CAPABILITIES_SECTION, state.homepage?.capabilities);
    },

    howItWorksSection(state) {
      return withDefaults(DEFAULT_HOW_IT_WORKS_SECTION, state.homepage?.howItWorks);
    },

    popularNodesSection(state) {
      return withDefaults(DEFAULT_POPULAR_NODES_SECTION, state.homepage?.popularNodes);
    },

    showcase(state) {
      return withDefaults(DEFAULT_SHOWCASE, state.homepage?.showcase);
    },

    aiSection(state) {
      return withDefaults(DEFAULT_AI_SECTION, state.homepage?.ai);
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
