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

/** StreamField lists carried by the same payload. */
const CMS_LIST_FIELDS = ['plans', 'faqs', 'bottomCtaButtons'];

/**
 * The CMS-owned slice of state, built from a PricingPage payload — or blank
 * when there is none. /pricing renders nothing the Wagtail admin does not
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

  state.heroImage = data.heroImage ?? null;
  state.yearlyDiscountPercent = data.yearlyDiscountPercent ?? 0;
  /** Browser/meta copy from the page's Promote tab in Wagtail. */
  state.seoTitle = data.meta?.seo_title ?? '';
  state.searchDescription = data.meta?.search_description ?? '';

  return state;
}

export const usePricingStore = defineStore('pricing', {
  state: () => ({
    ...cmsState(null),
    /** Which column of the price table the visitor is looking at — not CMS content. */
    billingInterval: 'monthly',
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
    loaded: false,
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
     * (/admin/pages/4/edit/ — slug "pricing"). A failed or missing page
     * leaves the CMS-owned state blank; the page has no bundled copy.
     */
    async fetchPricing() {
      this.loadError = null;
      try {
        const response = await api.get('api/v2/pages/', {
          params: { type: 'pricing.PricingPage', slug: 'pricing', fields: '*' },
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
