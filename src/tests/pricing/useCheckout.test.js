import {
  describe, it, expect, vi, beforeEach, afterAll,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useCheckout } from 'src/composables/useCheckout';

/**
 * The checkout flow shared by the Billing page and the editor's upgrade
 * dialog. It owns the branch after the API answers: an automatic gateway
 * sends the browser to the provider, a manual one keeps the user here with
 * the bank details — and in the desktop app the provider has to open in the
 * OS browser instead of inside the Electron window.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const platform = { is: {} };
vi.mock('quasar', () => ({
  get Platform() { return platform; },
}));

const realLocation = window.location;

function stubLocation() {
  Object.defineProperty(window, 'location', {
    value: { href: 'http://localhost:9000/dashboard/billing' },
    writable: true,
    configurable: true,
  });
}

afterAll(() => {
  Object.defineProperty(window, 'location', { value: realLocation, writable: true });
});

const REDIRECT = { reference: 'rzf_1', requires_manual_action: false, redirect_url: 'https://pay.test/rzf_1' };
const MANUAL = {
  reference: 'rzf_2',
  requires_manual_action: true,
  bank_details: { bank_name: 'Bank Zero', account_number: '70052879388' },
};

beforeEach(() => {
  api.post.mockReset();
  platform.is = {};
  delete window.ruzivoElectron;
  stubLocation();
  setActivePinia(createPinia());
});

describe('starting a checkout', () => {
  it('sends the plan with the cycle and gateway the user picked', async () => {
    api.post.mockResolvedValue({ data: REDIRECT });
    const checkout = useCheckout();
    checkout.billingCycle.value = 'yearly';
    checkout.gateway.value = 'paystack';

    await checkout.startCheckout('pro');

    expect(api.post.mock.calls[0][1]).toMatchObject({
      plan_slug: 'pro',
      billing_cycle: 'yearly',
      gateway: 'paystack',
    });
  });

  it('defaults to a monthly card checkout', async () => {
    api.post.mockResolvedValue({ data: REDIRECT });
    const checkout = useCheckout();

    expect(checkout.billingCycle.value).toBe('monthly');
    expect(checkout.gateway.value).toBe('paystack');

    await checkout.startCheckout('pro');

    expect(api.post.mock.calls[0][1]).toMatchObject({
      billing_cycle: 'monthly', gateway: 'paystack',
    });
  });

  it('passes on an auto-renew opt-in for a card payment', async () => {
    api.post.mockResolvedValue({ data: REDIRECT });
    const checkout = useCheckout();
    checkout.autoRenewOptIn.value = true;

    await checkout.startCheckout('pro');

    expect(api.post.mock.calls[0][1].auto_renew_opt_in).toBe(true);
  });

  it('drops an auto-renew opt-in for a bank transfer, which cannot renew itself', async () => {
    api.post.mockResolvedValue({ data: MANUAL });
    const checkout = useCheckout();
    checkout.gateway.value = 'bank_transfer';
    checkout.autoRenewOptIn.value = true;

    await checkout.startCheckout('pro');

    expect(api.post.mock.calls[0][1].auto_renew_opt_in).toBe(false);
  });

  it('marks itself busy while the request is in flight', async () => {
    let resolve;
    api.post.mockReturnValue(new Promise((r) => { resolve = r; }));
    const checkout = useCheckout();

    const pending = checkout.startCheckout('pro');
    expect(checkout.submitting.value).toBe(true);

    resolve({ data: REDIRECT });
    await pending;

    expect(checkout.submitting.value).toBe(false);
  });
});

describe('after an automatic gateway answers', () => {
  it('sends the browser to the payment provider', async () => {
    api.post.mockResolvedValue({ data: REDIRECT });
    const checkout = useCheckout();

    await checkout.startCheckout('pro');

    expect(window.location.href).toBe('https://pay.test/rzf_1');
  });

  it('does not show manual instructions', async () => {
    api.post.mockResolvedValue({ data: REDIRECT });
    const checkout = useCheckout();

    await checkout.startCheckout('pro');

    expect(checkout.manualResult.value).toBeNull();
  });

  it('opens the provider in the OS browser when running in the desktop app', async () => {
    /** Electron has no address bar, so an in-window redirect would trap the user. */
    platform.is = { electron: true };
    const openExternal = vi.fn();
    window.ruzivoElectron = { openExternal };
    api.post.mockResolvedValue({ data: REDIRECT });

    await useCheckout().startCheckout('pro');

    expect(openExternal).toHaveBeenCalledWith('https://pay.test/rzf_1');
    expect(window.location.href).toBe('http://localhost:9000/dashboard/billing');
  });

  it('falls back to an in-window redirect when the desktop bridge is missing', async () => {
    platform.is = { electron: true };
    api.post.mockResolvedValue({ data: REDIRECT });

    await useCheckout().startCheckout('pro');

    expect(window.location.href).toBe('https://pay.test/rzf_1');
  });
});

describe('after a manual gateway answers', () => {
  it('keeps the user here and holds on to the bank details', async () => {
    api.post.mockResolvedValue({ data: MANUAL });
    const checkout = useCheckout();

    await checkout.startCheckout('pro');

    expect(checkout.manualResult.value).toEqual(MANUAL);
    expect(window.location.href).toBe('http://localhost:9000/dashboard/billing');
  });

  it('returns the result so the caller can read the reference to pay against', async () => {
    api.post.mockResolvedValue({ data: MANUAL });

    const result = await useCheckout().startCheckout('pro');

    expect(result.reference).toBe('rzf_2');
  });
});

describe('when the checkout is refused', () => {
  it('surfaces the reason the API gave', async () => {
    api.post.mockRejectedValue({
      response: { status: 400, data: { detail: 'Payment method is not currently available.' } },
    });
    const checkout = useCheckout();

    await expect(checkout.startCheckout('pro')).rejects.toBeTruthy();
    expect(checkout.error.value).toBe('Payment method is not currently available.');
  });

  it('falls back to a generic message when the API explains nothing', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    const checkout = useCheckout();

    await expect(checkout.startCheckout('pro')).rejects.toBeTruthy();
    expect(checkout.error.value).toBe('Could not start checkout. Please try again.');
  });

  it('stops being busy so the button can be pressed again', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    const checkout = useCheckout();

    await expect(checkout.startCheckout('pro')).rejects.toBeTruthy();
    expect(checkout.submitting.value).toBe(false);
  });

  it('navigates nowhere', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));

    await expect(useCheckout().startCheckout('pro')).rejects.toBeTruthy();
    expect(window.location.href).toBe('http://localhost:9000/dashboard/billing');
  });

  it('clears a previous error when the user tries again', async () => {
    api.post.mockRejectedValueOnce(new Error('Network Error'));
    const checkout = useCheckout();
    await expect(checkout.startCheckout('pro')).rejects.toBeTruthy();

    api.post.mockResolvedValueOnce({ data: REDIRECT });
    await checkout.startCheckout('pro');

    expect(checkout.error.value).toBe('');
  });

  it('clears stale bank details when a later attempt is refused', async () => {
    api.post.mockResolvedValueOnce({ data: MANUAL });
    const checkout = useCheckout();
    checkout.gateway.value = 'bank_transfer';
    await checkout.startCheckout('pro');

    api.post.mockRejectedValueOnce(new Error('Network Error'));
    await expect(checkout.startCheckout('pro')).rejects.toBeTruthy();

    expect(checkout.manualResult.value).toBeNull();
  });
});

describe('reset', () => {
  it('clears the error, the instructions and the busy flag', async () => {
    api.post.mockResolvedValue({ data: MANUAL });
    const checkout = useCheckout();
    await checkout.startCheckout('pro');

    checkout.reset();

    expect(checkout.manualResult.value).toBeNull();
    expect(checkout.error.value).toBe('');
    expect(checkout.submitting.value).toBe(false);
  });

  it('leaves the user\'s cycle and gateway choice alone', async () => {
    const checkout = useCheckout();
    checkout.billingCycle.value = 'yearly';
    checkout.gateway.value = 'bank_transfer';

    checkout.reset();

    expect(checkout.billingCycle.value).toBe('yearly');
    expect(checkout.gateway.value).toBe('bank_transfer');
  });
});
