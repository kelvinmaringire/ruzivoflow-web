import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import BillingPage from 'src/pages/Dashboard/Billing/BillingPage.vue';
import { useBillingStore } from 'src/stores/billing-store';

/**
 * The Billing page, shallow-mounted against the real stores with only axios
 * mocked — what matters here is the orchestration, not the markup: what it
 * loads on arrival, and what it does with the `?reference=` Paystack appends
 * when it sends the user back after payment.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const notify = vi.fn();
const platform = { is: {} };
vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
  get Platform() { return platform; },
}));

const route = { query: {} };
const router = { replace: vi.fn() };
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => router,
}));

const STARTER_SUBSCRIPTION = { plan: { slug: 'starter', name: 'Starter' }, status: 'active' };
const PRO_SUBSCRIPTION = { plan: { slug: 'pro', name: 'Pro' }, status: 'active' };
const INVOICE = {
  reference: 'rzf_1', status: 'success', amount_cents: 30000, plan: { name: 'Pro' },
};

/** Answers every endpoint the page calls on arrival. */
function respondWith({ subscription = STARTER_SUBSCRIPTION, invoices = [INVOICE], verify } = {}) {
  api.get.mockImplementation((url) => {
    if (url.includes('/checkout/paystack/verify/')) {
      return verify instanceof Error || verify?.response
        ? Promise.reject(verify)
        : Promise.resolve({ data: verify ?? { status: 'success' } });
    }
    if (url.includes('payment-methods')) {
      return Promise.resolve({ data: { methods: [{ slug: 'paystack', display_name: 'Paystack' }] } });
    }
    if (url.includes('pricing/subscription')) return Promise.resolve({ data: subscription });
    if (url.includes('pricing/invoices')) return Promise.resolve({ data: invoices });
    if (url.includes('pricing/plans')) return Promise.resolve({ data: [{ slug: 'pro' }] });
    if (url.includes('api/accounts/')) {
      return Promise.resolve({ data: [{ id: 7, username: 'payer', email: 'payer@example.com' }] });
    }
    return Promise.resolve({ data: [] });
  });
}

async function mountBilling(options) {
  respondWith(options);
  const wrapper = mount(BillingPage, {
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  await flushPromises();
  return wrapper;
}

function calledUrls() {
  return api.get.mock.calls.map(([url]) => url);
}

beforeEach(() => {
  window.localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
  notify.mockReset();
  router.replace.mockReset();
  route.query = {};
  platform.is = {};
  setActivePinia(createPinia());
});

describe('arriving on the page', () => {
  it('loads everything the page shows in one pass', async () => {
    await mountBilling();

    const urls = calledUrls();
    expect(urls).toEqual(expect.arrayContaining([
      'api/pricing/payment-methods/',
      'api/pricing/subscription/',
      'api/pricing/invoices/',
    ]));
  });

  it('puts the subscription and invoices into the store', async () => {
    await mountBilling();

    const store = useBillingStore();
    expect(store.subscription.plan.slug).toBe('starter');
    expect(store.invoices).toEqual([INVOICE]);
  });

  it('knows when the account is already on Pro', async () => {
    await mountBilling({ subscription: PRO_SUBSCRIPTION });

    expect(useBillingStore().isPro).toBe(true);
  });

  it('verifies nothing when the user simply opened the page', async () => {
    await mountBilling();

    expect(calledUrls().some((url) => url.includes('verify'))).toBe(false);
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('coming back from Paystack', () => {
  it('confirms the reference the provider sent back', async () => {
    route.query = { reference: 'rzf_abc' };

    await mountBilling({ subscription: PRO_SUBSCRIPTION });

    expect(api.get).toHaveBeenCalledWith('api/pricing/checkout/paystack/verify/rzf_abc/', expect.anything());
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }));
  });

  it('reloads the subscription so the new plan is on screen', async () => {
    route.query = { reference: 'rzf_abc' };

    await mountBilling({ subscription: PRO_SUBSCRIPTION });

    const subscriptionCalls = calledUrls().filter((url) => url.includes('pricing/subscription'));
    expect(subscriptionCalls.length).toBeGreaterThanOrEqual(2);
    expect(useBillingStore().isPro).toBe(true);
  });

  it('strips the reference from the URL so a refresh does not re-verify', async () => {
    route.query = { reference: 'rzf_abc' };

    await mountBilling();

    expect(router.replace).toHaveBeenCalledWith({ name: 'billing' });
  });

  it('says the payment is not confirmed yet rather than claiming success', async () => {
    route.query = { reference: 'rzf_abc' };

    await mountBilling({ verify: { response: { status: 404 } } });

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'warning',
      message: 'We could not confirm that payment yet.',
    }));
  });

  it('still reloads and cleans the URL after a failed verification', async () => {
    route.query = { reference: 'rzf_abc' };

    await mountBilling({ verify: { response: { status: 502 } } });

    expect(router.replace).toHaveBeenCalledWith({ name: 'billing' });
    expect(useBillingStore().subscription).not.toBeNull();
  });
});

describe('paying', () => {
  it('starts a checkout for the pro plan', async () => {
    const wrapper = await mountBilling();
    api.post.mockResolvedValue({
      data: { reference: 'rzf_new', requires_manual_action: true, bank_details: { bank_name: 'Bank Zero' } },
    });

    await wrapper.vm.pay();
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith(
      'api/pricing/checkout/initialize/',
      expect.objectContaining({ plan_slug: 'pro' }),
      expect.anything(),
    );
  });

  it('shows the bank details for a manual payment', async () => {
    const wrapper = await mountBilling();
    wrapper.vm.checkout.gateway.value = 'bank_transfer';
    api.post.mockResolvedValue({
      data: {
        reference: 'rzf_new',
        requires_manual_action: true,
        bank_details: { bank_name: 'Bank Zero', account_number: '70052879388' },
      },
    });

    await wrapper.vm.pay();
    await flushPromises();

    expect(wrapper.vm.manualBankDetails).toEqual({
      bank_name: 'Bank Zero', account_number: '70052879388',
    });
  });
});

describe('submitting proof of a manual payment', () => {
  async function mountAwaitingProof() {
    const wrapper = await mountBilling();
    wrapper.vm.checkout.gateway.value = 'bank_transfer';
    api.post.mockResolvedValueOnce({
      data: { reference: 'rzf_manual', requires_manual_action: true, bank_details: {} },
    });
    await wrapper.vm.pay();
    await flushPromises();
    return wrapper;
  }

  it('uploads the file against the reference it was given', async () => {
    const wrapper = await mountAwaitingProof();
    wrapper.vm.proofFile = new File(['x'], 'proof.png', { type: 'image/png' });
    api.post.mockResolvedValueOnce({ data: { status: 'awaiting_verification' } });

    await wrapper.vm.submitProof();
    await flushPromises();

    const [url, body] = api.post.mock.calls.at(-1);
    expect(url).toBe('api/pricing/checkout/manual/rzf_manual/proof/');
    expect(body.get('proof_of_payment').name).toBe('proof.png');
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }));
  });

  it('clears the instructions once the proof is in', async () => {
    const wrapper = await mountAwaitingProof();
    api.post.mockResolvedValueOnce({ data: {} });

    await wrapper.vm.submitProof();
    await flushPromises();

    expect(wrapper.vm.checkout.manualResult.value).toBeNull();
    expect(wrapper.vm.proofFile).toBeNull();
  });

  it('reports a failed upload instead of claiming it worked', async () => {
    const wrapper = await mountAwaitingProof();
    api.post.mockRejectedValueOnce({ response: { status: 400 } });

    await wrapper.vm.submitProof();
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'negative',
      message: 'Could not submit proof of payment.',
    }));
  });

  it('does nothing without a reference to submit against', async () => {
    const wrapper = await mountBilling();
    const postsBefore = api.post.mock.calls.length;

    await wrapper.vm.submitProof();

    expect(api.post.mock.calls).toHaveLength(postsBefore);
  });
});

describe('the reference a payer should quote', () => {
  it('is the account email, matched despite the string/number id mismatch', async () => {
    /**
     * The JWT's user_id claim decodes as a string while /api/accounts/ ids are
     * numbers, so the lookup coerces before comparing — see the comment on
     * referenceHint in the page.
     */
    const wrapper = await mountBilling();
    wrapper.vm.authStore.token = {
      access: [
        btoa(JSON.stringify({ alg: 'HS256' })),
        btoa(JSON.stringify({ user_id: '7', exp: Math.floor(Date.now() / 1000) + 3600 })),
        'sig',
      ].join('.'),
    };
    await flushPromises();

    expect(wrapper.vm.referenceHint).toBe('payer@example.com');
  });

  it('is blank when the account list has not arrived', async () => {
    const wrapper = await mountBilling();
    wrapper.vm.authStore.users = [];
    await flushPromises();

    expect(wrapper.vm.referenceHint).toBe('');
  });
});

describe('rechecking after a desktop payment', () => {
  it('celebrates once the webhook has activated the plan', async () => {
    const wrapper = await mountBilling();
    respondWith({ subscription: PRO_SUBSCRIPTION });

    await wrapper.vm.recheckStatus();
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'positive',
      message: 'Payment confirmed — you are now on Pro.',
    }));
  });

  it('stays quiet while the payment is still unconfirmed', async () => {
    const wrapper = await mountBilling();
    notify.mockReset();

    await wrapper.vm.recheckStatus();
    await flushPromises();

    expect(notify).not.toHaveBeenCalled();
  });
});
