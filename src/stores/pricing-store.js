import { defineStore } from 'pinia';
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';

/** Authorization header for pricing endpoints (SimpleJWT Bearer — not JWT prefix). */
function bearerAuthHeaders() {
  const access = useAuthStore().token?.access;
  return access ? { Authorization: `Bearer ${access}` } : {};
}

function normalizePlan(plan) {
  if (!plan || typeof plan !== 'object') return null;
  return {
    ...plan,
    disabled_node_html_ids: Array.isArray(plan.disabled_node_html_ids)
      ? plan.disabled_node_html_ids.map((id) => String(id))
      : [],
  };
}

/** Scalar CMS fields copied straight from the Wagtail PricingPage payload. */
const CMS_TEXT_FIELDS = [
  'heroEyebrow',
  'pageTitle',
  'pageTagline',
  'pageSubtitle',
  'heroImageAlt',
  'currency',
  'currencySymbol',
  'billingMonthlyLabel',
  'billingYearlyLabel',
  'billingSaveLabel',
  'billingNote',
  'monthlyPeriodLabel',
  'yearlyPeriodLabel',
  'freePriceLabel',
  'contactPriceLabel',
  'featureIncludedIcon',
  'featureExcludedIcon',
  'comparisonNote',
  'faqsTitle',
  'bottomCtaTitle',
  'bottomCtaText',
];

/**
 * Pricing structure for /pricing. These are fallback defaults rendered
 * immediately on load and while offline; fetchPricing() overwrites them
 * with the live Wagtail PricingPage content (same shape).
 */
export const usePricingStore = defineStore('pricing', {
  state: () => ({
    heroEyebrow: 'Plans',
    pageTitle: 'Pricing',
    /** Browser/meta copy from the page's Promote tab in Wagtail. */
    seoTitle: '',
    searchDescription: '',
    pageTagline: 'Start free. Scale when you need more power.',
    pageSubtitle:
      'Build visual data workflows with the same node editor across Starter, Pro, and Enterprise. '
      + 'Pick a plan that matches how you load, transform, chart, and ship data.',
    heroImage: null,
    heroImageAlt: '',
    currency: 'ZAR',
    currencySymbol: 'R',
    billingInterval: 'monthly',
    yearlyDiscountPercent: 33,
    billingMonthlyLabel: 'Monthly',
    billingYearlyLabel: 'Yearly',
    billingSaveLabel: 'Save {percent}%',
    billingNote: 'Demo pricing — structure ready for paid launch. Currently free to use.',
    monthlyPeriodLabel: 'month',
    yearlyPeriodLabel: 'mo, billed yearly',
    freePriceLabel: 'Free',
    contactPriceLabel: 'Contact us',
    featureIncludedIcon: 'check_circle',
    featureExcludedIcon: 'remove_circle_outline',
    bottomCtaButtons: [
      {
        label: 'Dashboard', icon: 'dashboard', href: '/dashboard', kind: 'accent', audience: 'authenticated',
      },
      {
        label: 'Create account', icon: 'rocket_launch', href: '/auth/register', kind: 'primary', audience: 'anonymous',
      },
      {
        label: 'Read documentation', icon: 'school', href: '/documentation', kind: 'outline', audience: 'all',
      },
    ],
    faqsTitle: 'Frequently asked questions',
    bottomCtaTitle: 'Ready to build a workflow?',
    bottomCtaText:
      'Open the node editor, connect Read → Transform → Chart → Export, '
      + 'and ship results without writing boilerplate.',
    plans: [
      {
        id: 'starter',
        name: 'Starter',
        badge: null,
        highlighted: false,
        description: 'For individuals exploring visual data workflows.',
        price: {
          monthly: 0,
          yearly: 0,
        },
        priceLabel: {
          monthly: 'Free',
          yearly: 'Free',
        },
        cta: {
          label: 'Get started',
          to: { name: 'register' },
          kind: 'outline',
        },
        features: [
          { text: 'Up to 5 workflows', included: true },
          { text: 'All data manipulation nodes', included: true },
          { text: 'All visualization / chart nodes', included: true },
          { text: 'All machine learning nodes', included: true },
          { text: 'Local export via Save File', included: true },
          { text: 'Community documentation', included: true },
          { text: 'Miscellaneous nodes (Python, Rest API, Fuzzy Join, Save Code, Scheduler)', included: false },
          { text: 'AI assistant for creating nodes', included: false },
        ],
      },
      {
        id: 'pro',
        name: 'Pro',
        badge: 'Most popular',
        highlighted: true,
        description: 'For builders who need the full node library and unlimited workflows.',
        price: {
          monthly: 300,
          yearly: 200,
        },
        priceLabel: {
          monthly: null,
          yearly: null,
        },
        cta: {
          label: 'Start Pro',
          to: { name: 'register' },
          kind: 'primary',
        },
        features: [
          { text: 'Everything in Starter', included: true },
          { text: 'Unlimited workflows', included: true },
          { text: 'Python Code & Rest API nodes', included: true },
          { text: 'Fuzzy Join, Save Code & Scheduler', included: true },
          { text: 'AI assistant to help create nodes', included: true },
          { text: 'Priority email support', included: true },
          { text: 'SSO & private infrastructure', included: false },
        ],
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        badge: null,
        highlighted: false,
        description: 'For teams that need control, security, and dedicated support.',
        price: {
          monthly: null,
          yearly: null,
        },
        priceLabel: {
          monthly: 'Contact us',
          yearly: 'Contact us',
        },
        cta: {
          label: 'Talk to sales',
          action: 'tawk',
          message:
            "Hi — I'm interested in the Enterprise plan and would like to talk about a demo.",
          kind: 'outline',
        },
        features: [
          { text: 'Everything in Starter & Pro', included: true },
          { text: 'Custom deployment options', included: true },
          { text: 'Private / on-prem infrastructure', included: true },
          { text: 'SSO & advanced access controls', included: true },
          { text: 'Usage analytics & audit logs', included: true },
          { text: 'Dedicated onboarding', included: true },
          { text: 'SLA & priority support', included: true },
          { text: 'Custom node / integration requests', included: true },
        ],
      },
    ],
    comparisonNote:
      'Starter includes up to 5 workflows plus all data manipulation, visualization, and ML nodes. '
      + 'Pro adds unlimited workflows, Miscellaneous nodes (Python, Rest API, Fuzzy Join, Save Code, Scheduler), '
      + 'and the AI assistant for creating nodes. Enterprise includes both plus deployment and support controls.',
    /**
     * App plan catalog from GET /pricing/plans/
     * Shape: id, slug, name, is_default, max_workflows,
     * ai_assistant_enabled, disabled_node_html_ids
     */
    planCatalog: [],
    /** Current user's plan entitlements from GET /pricing/me/ → plan */
    myPlan: null,
    /**
     * Explicit feature gates from GET /pricing/me/
     * (workflowAiPrompt / workflowSaveCode / workflowScheduler).
     * null until a successful entitlements fetch.
     */
    featureGates: null,
    entitlementsLoaded: false,
    entitlementsError: null,
    faqs: [
      {
        id: 'free-now',
        question: 'Is Ruzivoflow free right now?',
        answer:
          'Yes — while we grow, you can use the product freely. This page shows the plan '
          + 'structure we will use when paid tiers launch. Prices are demo values.',
      },
      {
        id: 'yearly',
        question: 'How does yearly billing work?',
        answer:
          'Yearly billing is charged per month equivalent at a discount versus monthly. '
          + 'You can switch intervals anytime before checkout goes live.',
      },
      {
        id: 'upgrade',
        question: 'Can I upgrade from Starter to Pro later?',
        answer:
          'Yes. Your workflows and documents stay with your account. Upgrading unlocks '
          + 'unlimited workflows, Miscellaneous nodes (Python, Rest API, Fuzzy Join, Save Code, Scheduler), '
          + 'and the AI assistant.',
      },
      {
        id: 'enterprise',
        question: 'What does Enterprise include?',
        answer:
          'Enterprise includes everything in Starter and Pro, plus private deployment, SSO, '
          + 'and a dedicated support path. Contact us for a quote.',
      },
    ],
    loaded: true,
    loadError: null,
  }),

  getters: {
    activePlans(state) {
      return state.plans;
    },
    defaultApiPlan(state) {
      return state.planCatalog.find((p) => p.is_default)
        || state.planCatalog.find((p) => p.slug === 'starter')
        || null;
    },
    /**
     * Prefer the authenticated user's plan; fall back to the default catalog plan.
     */
    activeApiPlan(state) {
      if (state.myPlan) return state.myPlan;
      return this.defaultApiPlan;
    },
    /** AI prompt is disabled when the plan does not enable the assistant. */
    workflowAiPromptDisabled() {
      if (this.featureGates) return this.featureGates.aiPromptDisabled;
      const plan = this.activeApiPlan;
      if (!plan) return true;
      return !plan.ai_assistant_enabled;
    },
    disabledNodeHtmlIds() {
      if (Array.isArray(this.featureGates?.disabledNodeHtmlIds)) {
        return this.featureGates.disabledNodeHtmlIds;
      }
      const plan = this.activeApiPlan;
      const ids = plan?.disabled_node_html_ids;
      return Array.isArray(ids) ? ids.map((id) => String(id)) : [];
    },
    /** Toolbar / hidden save_code export — Pro only (gated via plan disabled_node_html_ids). */
    saveCodeDisabled() {
      if (this.featureGates) return this.featureGates.saveCodeDisabled;
      const ids = this.disabledNodeHtmlIds.map((id) => String(id).toLowerCase());
      // No plan loaded yet → treat as locked (Starter default).
      if (!this.activeApiPlan) return true;
      return ids.includes('save_code') || ids.includes('savecode');
    },
    /** Toolbar / hidden scheduler — Pro only. */
    schedulerDisabled() {
      if (this.featureGates) return this.featureGates.schedulerDisabled;
      const ids = this.disabledNodeHtmlIds.map((id) => String(id).toLowerCase());
      if (!this.activeApiPlan) return true;
      return ids.includes('scheduler');
    },
    /** Discount badge copy, with {percent} filled in from the highlighted plan. */
    yearlySaveHint(state) {
      if (!state.yearlyDiscountPercent || !state.billingSaveLabel) return null;
      return state.billingSaveLabel.replace('{percent}', state.yearlyDiscountPercent);
    },

    billingOptions(state) {
      return [
        { value: 'monthly', label: state.billingMonthlyLabel },
        {
          value: 'yearly',
          label: state.billingYearlyLabel,
          hint: this.yearlySaveHint,
        },
      ];
    },
  },

  actions: {
    setBillingInterval(interval) {
      if (interval === 'monthly' || interval === 'yearly') {
        this.billingInterval = interval;
      }
    },

    /**
     * GET /api/pricing/plans/ — assignable plans + entitlement fields.
     */
    async fetchPlans() {
      const response = await api.get('api/pricing/plans/');
      const rows = Array.isArray(response.data) ? response.data : [];
      this.planCatalog = rows;
      return rows;
    },

    /**
     * GET /api/pricing/me/ — current user's plan gates for the editor.
     * Must use Bearer auth (this endpoint rejects the JWT prefix used elsewhere).
     */
    async fetchMyEntitlements() {
      this.entitlementsError = null;
      try {
        const response = await api.get('api/pricing/me/', {
          headers: bearerAuthHeaders(),
        });
        const data = response.data || {};
        const plan = normalizePlan(data.plan);
        this.myPlan = plan;
        const disabledIds = Array.isArray(data.disabled_node_html_ids)
          ? data.disabled_node_html_ids.map((id) => String(id))
          : (plan?.disabled_node_html_ids || []);
        this.featureGates = {
          aiPromptDisabled: data.workflowAiPrompt?.disabled
            ?? !(plan?.ai_assistant_enabled),
          saveCodeDisabled: data.workflowSaveCode?.disabled
            ?? disabledIds.map((id) => id.toLowerCase()).includes('save_code'),
          schedulerDisabled: data.workflowScheduler?.disabled
            ?? disabledIds.map((id) => id.toLowerCase()).includes('scheduler'),
          disabledNodeHtmlIds: disabledIds,
        };
        this.entitlementsLoaded = true;
        return data;
      } catch (err) {
        this.entitlementsError = err;
        this.myPlan = null;
        this.featureGates = null;
        this.entitlementsLoaded = true;
        // Fall back to catalog default (usually starter → AI disabled).
        if (!this.planCatalog.length) {
          try {
            await this.fetchPlans();
          } catch {
            // ignore
          }
        }
        throw err;
      }
    },

    /**
     * GET the marketing pricing payload from the Wagtail PricingPage
     * (/admin/pages/4/edit/ — slug "pricing"). Falls back to the bundled
     * defaults above on failure so the page stays usable offline.
     */
    async fetchPricing() {
      this.loadError = null;
      try {
        const response = await api.get('api/v2/pages/', {
          params: { type: 'pricing.PricingPage', slug: 'pricing', fields: '*' },
        });
        const page = response.data?.items?.[0];
        if (page) {
          // Every scalar the CMS carries: a key the payload omits keeps its
          // built-in value, but one an editor cleared is honoured as empty.
          CMS_TEXT_FIELDS.forEach((key) => {
            if (page[key] !== undefined && page[key] !== null) this[key] = page[key];
          });
          this.heroImage = page.heroImage ?? null;
          this.yearlyDiscountPercent = page.yearlyDiscountPercent ?? this.yearlyDiscountPercent;
          this.seoTitle = page.meta?.seo_title ?? '';
          this.searchDescription = page.meta?.search_description ?? '';
          if (Array.isArray(page.plans) && page.plans.length) {
            this.plans = page.plans;
          }
          if (Array.isArray(page.faqs) && page.faqs.length) {
            this.faqs = page.faqs;
          }
          if (Array.isArray(page.bottomCtaButtons) && page.bottomCtaButtons.length) {
            this.bottomCtaButtons = page.bottomCtaButtons;
          }
        }
      } catch (err) {
        this.loadError = err;
      } finally {
        this.loaded = true;
      }
      return this.$state;
    },
  },
});
