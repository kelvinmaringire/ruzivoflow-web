import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useBillingStore } from 'src/stores/billing-store';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The store behind the Billing page. Every paid endpoint is per-user, so the
 * bearer header it attaches is what keeps one account from reading another's
 * invoices — and the checkout body it posts is what the server prices the
 * upgrade from.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const PRO = { slug: 'pro', name: 'Pro', price_monthly_cents: 30000 };

function signIn(access = 'access-token') {
  useAuthStore().token = { access, refresh: 'refresh-token' };
}

function lastConfig(spy) {
  return spy.mock.calls.at(-1).at(-1);
}

beforeEach(() => {
  window.localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
  setActivePinia(createPinia());
});

describe('reading billing state', () => {
  it('loads the enabled payment methods', async () => {
    api.get.mockResolvedValue({ data: { methods: [{ slug: 'paystack' }] } });

    const store = useBillingStore();
    await store.fetchPaymentMethods();

    expect(api.get).toHaveBeenCalledWith('api/pricing/payment-methods/');
    expect(store.paymentMethods).toEqual([{ slug: 'paystack' }]);
  });

  it('treats a payload with no methods as an empty list', async () => {
    api.get.mockResolvedValue({ data: {} });

    const store = useBillingStore();
    await store.fetchPaymentMethods();

    expect(store.paymentMethods).toEqual([]);
  });

  it('loads the subscription', async () => {
    signIn();
    api.get.mockResolvedValue({ data: { plan: PRO, status: 'active' } });

    const store = useBillingStore();
    await store.fetchSubscription();

    expect(api.get).toHaveBeenCalledWith('api/pricing/subscription/', expect.anything());
    expect(store.subscription.plan.slug).toBe('pro');
  });

  it('loads the invoice history', async () => {
    signIn();
    const invoices = [{ reference: 'rzf_1', status: 'success' }];
    api.get.mockResolvedValue({ data: invoices });

    const store = useBillingStore();
    await store.fetchInvoices();

    expect(api.get).toHaveBeenCalledWith('api/pricing/invoices/', expect.anything());
    expect(store.invoices).toEqual(invoices);
  });

  it('keeps the invoice list an array whatever the API answers', async () => {
    signIn();
    api.get.mockResolvedValue({ data: { detail: 'Not found.' } });

    const store = useBillingStore();
    await store.fetchInvoices();

    expect(store.invoices).toEqual([]);
  });

  it('loads the usage summary', async () => {
    signIn();
    api.get.mockResolvedValue({ data: { tokens: { total: 42 } } });

    const store = useBillingStore();
    await store.fetchUsage();

    expect(api.get).toHaveBeenCalledWith('api/pricing/usage/', expect.anything());
    expect(store.usage.tokens.total).toBe(42);
  });
});

describe('authorization headers', () => {
  it('sends the bearer token on the per-user endpoints', async () => {
    signIn('fresh-access-token');
    api.get.mockResolvedValue({ data: [] });

    await useBillingStore().fetchInvoices();

    expect(lastConfig(api.get).headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('sends no header at all when signed out, rather than "Bearer undefined"', async () => {
    api.get.mockResolvedValue({ data: [] });

    await useBillingStore().fetchInvoices();

    expect(lastConfig(api.get).headers).toEqual({});
  });
});

describe('isPro', () => {
  it('is false before the subscription has loaded', () => {
    expect(useBillingStore().isPro).toBe(false);
  });

  it('is true only on the pro plan', () => {
    const store = useBillingStore();

    store.subscription = { plan: { slug: 'starter' } };
    expect(store.isPro).toBe(false);

    store.subscription = { plan: { slug: 'pro' } };
    expect(store.isPro).toBe(true);
  });

  it('does not throw on a subscription with no plan', () => {
    const store = useBillingStore();
    store.subscription = {};

    expect(store.isPro).toBe(false);
  });
});

describe('initializeCheckout', () => {
  it('posts the plan, cycle and gateway the user chose', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { reference: 'rzf_1' } });

    await useBillingStore().initializeCheckout({
      planSlug: 'pro', billingCycle: 'yearly', gateway: 'paystack', autoRenewOptIn: true,
    });

    expect(api.post).toHaveBeenCalledWith(
      'api/pricing/checkout/initialize/',
      {
        plan_slug: 'pro',
        billing_cycle: 'yearly',
        gateway: 'paystack',
        auto_renew_opt_in: true,
      },
      expect.anything(),
    );
  });

  it('sends no amount — the server prices the plan itself', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { reference: 'rzf_1' } });

    await useBillingStore().initializeCheckout({ planSlug: 'pro', gateway: 'paystack' });

    const body = api.post.mock.calls[0][1];
    expect(body).not.toHaveProperty('amount');
    expect(body).not.toHaveProperty('amount_cents');
  });

  it('defaults to a monthly, non-renewing checkout', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { reference: 'rzf_1' } });

    await useBillingStore().initializeCheckout({ planSlug: 'pro', gateway: 'bank_transfer' });

    expect(api.post.mock.calls[0][1]).toMatchObject({
      billing_cycle: 'monthly',
      auto_renew_opt_in: false,
    });
  });

  it('returns the gateway instructions for the page to act on', async () => {
    signIn();
    const result = { reference: 'rzf_1', requires_manual_action: false, redirect_url: 'https://pay.test/x' };
    api.post.mockResolvedValue({ data: result });

    expect(await useBillingStore().initializeCheckout({ planSlug: 'pro', gateway: 'paystack' }))
      .toEqual(result);
  });

  it('lets a rejected checkout reach the caller', async () => {
    signIn();
    api.post.mockRejectedValue({ response: { status: 400, data: { detail: 'Unknown plan.' } } });

    await expect(useBillingStore().initializeCheckout({ planSlug: 'nope', gateway: 'paystack' }))
      .rejects.toBeTruthy();
  });
});

describe('verifyPaystackReference', () => {
  it('asks the API to confirm one reference', async () => {
    signIn();
    api.get.mockResolvedValue({ data: { status: 'success' } });

    const result = await useBillingStore().verifyPaystackReference('rzf_abc');

    expect(api.get).toHaveBeenCalledWith('api/pricing/checkout/paystack/verify/rzf_abc/', expect.anything());
    expect(result.status).toBe('success');
  });

  it('lets an unconfirmed payment reach the caller', async () => {
    signIn();
    api.get.mockRejectedValue({ response: { status: 404 } });

    await expect(useBillingStore().verifyPaystackReference('rzf_abc')).rejects.toBeTruthy();
  });
});

describe('submitManualProof', () => {
  const file = new File(['image-bytes'], 'proof.png', { type: 'image/png' });

  it('uploads the proof against its reference', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { status: 'awaiting_verification' } });

    await useBillingStore().submitManualProof('rzf_abc', { file, notes: 'Paid Tuesday' });

    const [url, body] = api.post.mock.calls.at(-1);
    expect(url).toBe('api/pricing/checkout/manual/rzf_abc/proof/');
    expect(body.get('proof_of_payment')).toBe(file);
    expect(body.get('notes')).toBe('Paid Tuesday');
  });

  it('sends the multipart content type alongside the bearer token', async () => {
    signIn('fresh-access-token');
    api.post.mockResolvedValue({ data: {} });

    await useBillingStore().submitManualProof('rzf_abc', { file });

    const { headers } = lastConfig(api.post);
    expect(headers['Content-Type']).toBe('multipart/form-data');
    expect(headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('omits the fields the user left blank', async () => {
    signIn();
    api.post.mockResolvedValue({ data: {} });

    await useBillingStore().submitManualProof('rzf_abc', {});

    const body = api.post.mock.calls.at(-1)[1];
    expect(body.has('proof_of_payment')).toBe(false);
    expect(body.has('notes')).toBe(false);
  });

  it('lets a rejected upload reach the page', async () => {
    signIn();
    api.post.mockRejectedValue({ response: { status: 400 } });

    await expect(useBillingStore().submitManualProof('rzf_abc', { file })).rejects.toBeTruthy();
  });
});
