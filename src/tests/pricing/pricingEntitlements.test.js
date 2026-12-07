import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { usePricingStore } from 'src/stores/pricing-store';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The client-side half of plan gating: which editor features are locked.
 * The server enforces the same rules (pricing/entitlements.py), so these gates
 * are about what the UI offers — and the rule that matters is that they fail
 * closed, showing Starter limits until entitlements have actually loaded
 * rather than flashing Pro features at everyone.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const STARTER = {
  id: 1,
  slug: 'starter',
  name: 'Starter',
  is_default: true,
  max_workflows: 5,
  ai_assistant_enabled: false,
  disabled_node_html_ids: ['python_code', 'rest_api', 'scheduler', 'save_code'],
};

const PRO = {
  id: 2,
  slug: 'pro',
  name: 'Pro',
  is_default: false,
  max_workflows: null,
  ai_assistant_enabled: true,
  disabled_node_html_ids: [],
};

function signIn() {
  useAuthStore().token = { access: 'access-token', refresh: 'refresh-token' };
}

/** Shape of GET /api/pricing/me/. */
function mePayload(plan, overrides = {}) {
  return {
    plan,
    disabled_node_html_ids: plan.disabled_node_html_ids,
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  api.get.mockReset();
  setActivePinia(createPinia());
});

describe('fetchPlans', () => {
  it('loads the plan catalog', async () => {
    api.get.mockResolvedValue({ data: [STARTER, PRO] });

    const store = usePricingStore();
    await store.fetchPlans();

    expect(api.get).toHaveBeenCalledWith('api/pricing/plans/');
    expect(store.planCatalog.map((p) => p.slug)).toEqual(['starter', 'pro']);
  });

  it('keeps the catalog an array whatever the API answers', async () => {
    api.get.mockResolvedValue({ data: { detail: 'boom' } });

    const store = usePricingStore();
    await store.fetchPlans();

    expect(store.planCatalog).toEqual([]);
  });
});

describe('which plan is in force', () => {
  it('is nothing at all before anything loads', () => {
    expect(usePricingStore().activeApiPlan).toBeNull();
  });

  it('is the catalog default for a signed-out visitor', async () => {
    api.get.mockResolvedValue({ data: [STARTER, PRO] });
    const store = usePricingStore();
    await store.fetchPlans();

    expect(store.activeApiPlan.slug).toBe('starter');
  });

  it('falls back to the starter slug when no plan is flagged default', async () => {
    api.get.mockResolvedValue({ data: [{ ...STARTER, is_default: false }, PRO] });
    const store = usePricingStore();
    await store.fetchPlans();

    expect(store.defaultApiPlan.slug).toBe('starter');
  });

  it('prefers the signed-in user\'s own plan over the catalog default', async () => {
    signIn();
    const store = usePricingStore();
    store.planCatalog = [STARTER, PRO];
    api.get.mockResolvedValue({ data: mePayload(PRO) });

    await store.fetchMyEntitlements();

    expect(store.activeApiPlan.slug).toBe('pro');
  });
});

describe('feature gates', () => {
  async function loadEntitlements(payload) {
    signIn();
    api.get.mockResolvedValue({ data: payload });
    const store = usePricingStore();
    await store.fetchMyEntitlements();
    return store;
  }

  it('locks everything until entitlements have loaded', () => {
    /** Fail closed: never flash Pro features at an unloaded session. */
    const store = usePricingStore();

    expect(store.workflowAiPromptDisabled).toBe(true);
    expect(store.saveCodeDisabled).toBe(true);
    expect(store.schedulerDisabled).toBe(true);
  });

  it('unlocks the paid features on Pro', async () => {
    const store = await loadEntitlements(mePayload(PRO));

    expect(store.workflowAiPromptDisabled).toBe(false);
    expect(store.saveCodeDisabled).toBe(false);
    expect(store.schedulerDisabled).toBe(false);
    expect(store.disabledNodeHtmlIds).toEqual([]);
  });

  it('keeps them locked on Starter', async () => {
    const store = await loadEntitlements(mePayload(STARTER));

    expect(store.workflowAiPromptDisabled).toBe(true);
    expect(store.saveCodeDisabled).toBe(true);
    expect(store.schedulerDisabled).toBe(true);
    expect(store.disabledNodeHtmlIds).toContain('python_code');
  });

  it('takes the server\'s explicit gate over anything derived from the plan', async () => {
    /** The API can lock a feature for reasons the plan row does not show. */
    const store = await loadEntitlements(mePayload(PRO, {
      workflowAiPrompt: { disabled: true },
      workflowSaveCode: { disabled: true },
      workflowScheduler: { disabled: true },
    }));

    expect(store.workflowAiPromptDisabled).toBe(true);
    expect(store.saveCodeDisabled).toBe(true);
    expect(store.schedulerDisabled).toBe(true);
  });

  it('derives the gates from the plan when the API sends no explicit flags', async () => {
    const store = await loadEntitlements({ plan: STARTER });

    expect(store.workflowAiPromptDisabled).toBe(true);
    expect(store.saveCodeDisabled).toBe(true);
  });

  it('reads the save_code id exactly as the API normalises it', async () => {
    const store = await loadEntitlements({
      plan: { ...PRO, ai_assistant_enabled: true },
      disabled_node_html_ids: ['save_code'],
    });

    expect(store.saveCodeDisabled).toBe(true);
  });

  it('does not recognise the camelCase alias on this path', async () => {
    /**
     * Latent inconsistency, pinned so a future change is deliberate: the
     * catalog-fallback getter accepts both "save_code" and "savecode", but the
     * gate derived here from /pricing/me/ only matches "save_code". It never
     * bites today because the API normalises the alias away before sending it
     * (normalize_node_html_id in pricing/entitlements.py) and also sends an
     * explicit workflowSaveCode flag.
     */
    const store = await loadEntitlements({
      plan: { ...PRO, ai_assistant_enabled: true },
      disabled_node_html_ids: ['saveCode'],
    });

    expect(store.saveCodeDisabled).toBe(false);
  });

  it('accepts either spelling when falling back to the plan catalog', async () => {
    const store = usePricingStore();
    store.planCatalog = [{ ...PRO, is_default: true, disabled_node_html_ids: ['saveCode'] }];

    expect(store.saveCodeDisabled).toBe(true);
  });

  it('coerces the disabled-node ids to strings', async () => {
    const store = await loadEntitlements({
      plan: PRO,
      disabled_node_html_ids: [1, 'scheduler'],
    });

    expect(store.disabledNodeHtmlIds).toEqual(['1', 'scheduler']);
  });

  it('sends the bearer token, which this endpoint requires', async () => {
    await loadEntitlements(mePayload(PRO));

    const config = api.get.mock.calls.at(-1).at(-1);
    expect(config.headers.Authorization).toBe('Bearer access-token');
  });
});

describe('when entitlements cannot be loaded', () => {
  it('leaves the features locked rather than open', async () => {
    signIn();
    api.get.mockRejectedValue({ response: { status: 401 } });

    const store = usePricingStore();
    await expect(store.fetchMyEntitlements()).rejects.toBeTruthy();

    expect(store.featureGates).toBeNull();
    expect(store.myPlan).toBeNull();
    expect(store.workflowAiPromptDisabled).toBe(true);
    expect(store.saveCodeDisabled).toBe(true);
  });

  it('records the failure and marks the attempt finished', async () => {
    signIn();
    const failure = { response: { status: 500 } };
    api.get.mockRejectedValue(failure);

    const store = usePricingStore();
    await expect(store.fetchMyEntitlements()).rejects.toBeTruthy();

    // Pinia stores state reactively, so compare by value rather than identity.
    expect(store.entitlementsError).toEqual(failure);
    expect(store.entitlementsLoaded).toBe(true);
  });

  it('falls back to the catalog so the editor still knows the free limits', async () => {
    signIn();
    api.get.mockImplementation((url) => (
      url.includes('pricing/me')
        ? Promise.reject({ response: { status: 401 } })
        : Promise.resolve({ data: [STARTER, PRO] })
    ));

    const store = usePricingStore();
    await expect(store.fetchMyEntitlements()).rejects.toBeTruthy();

    expect(store.planCatalog.map((p) => p.slug)).toEqual(['starter', 'pro']);
    expect(store.activeApiPlan.slug).toBe('starter');
    expect(store.workflowAiPromptDisabled).toBe(true);
  });

  it('does not re-fetch a catalog it already has', async () => {
    signIn();
    const store = usePricingStore();
    store.planCatalog = [STARTER];
    api.get.mockRejectedValue({ response: { status: 401 } });

    await expect(store.fetchMyEntitlements()).rejects.toBeTruthy();

    expect(api.get.mock.calls.filter(([url]) => url.includes('plans')).length).toBe(0);
  });
});

describe('billing interval', () => {
  it('starts on monthly', () => {
    expect(usePricingStore().billingInterval).toBe('monthly');
  });

  it('switches between the two real intervals', () => {
    const store = usePricingStore();

    store.setBillingInterval('yearly');
    expect(store.billingInterval).toBe('yearly');

    store.setBillingInterval('monthly');
    expect(store.billingInterval).toBe('monthly');
  });

  it('ignores anything else', () => {
    const store = usePricingStore();

    store.setBillingInterval('weekly');

    expect(store.billingInterval).toBe('monthly');
  });
});

describe('the yearly discount badge', () => {
  it('fills the percent the CMS computed into the CMS label', () => {
    const store = usePricingStore();
    store.billingSaveLabel = 'Save {percent}%';
    store.yearlyDiscountPercent = 33;

    expect(store.yearlySaveHint).toBe('Save 33%');
  });

  it('is dropped when an editor cleared the label', () => {
    const store = usePricingStore();
    store.billingSaveLabel = '';
    store.yearlyDiscountPercent = 33;

    expect(store.yearlySaveHint).toBeNull();
  });

  it('is dropped when there is no discount to advertise', () => {
    const store = usePricingStore();
    store.billingSaveLabel = 'Save {percent}%';
    store.yearlyDiscountPercent = 0;

    expect(store.yearlySaveHint).toBeNull();
  });

  it('rides along on the yearly toggle option', () => {
    const store = usePricingStore();
    store.billingMonthlyLabel = 'Monthly';
    store.billingYearlyLabel = 'Yearly';
    store.billingSaveLabel = 'Save {percent}%';
    store.yearlyDiscountPercent = 33;

    expect(store.billingOptions).toEqual([
      { value: 'monthly', label: 'Monthly' },
      { value: 'yearly', label: 'Yearly', hint: 'Save 33%' },
    ]);
  });
});
