import { defineStore } from 'pinia';
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';

/** Authorization header for pricing/billing endpoints (SimpleJWT Bearer — not JWT prefix). */
function bearerAuthHeaders() {
  const access = useAuthStore().token?.access;
  return access ? { Authorization: `Bearer ${access}` } : {};
}

export const useBillingStore = defineStore('billing', {
  state: () => ({
    paymentMethods: [],
    subscription: null,
    invoices: [],
    usage: null,
    loading: false,
    error: null,
  }),

  getters: {
    isPro(state) {
      return state.subscription?.plan?.slug === 'pro';
    },
  },

  actions: {
    /** GET /api/pricing/payment-methods/ — public, enabled methods + bank/cash details. */
    async fetchPaymentMethods() {
      const response = await api.get('api/pricing/payment-methods/');
      this.paymentMethods = response.data?.methods || [];
      return this.paymentMethods;
    },

    /** GET /api/pricing/subscription/ — current user's subscription state. */
    async fetchSubscription() {
      const response = await api.get('api/pricing/subscription/', {
        headers: bearerAuthHeaders(),
      });
      this.subscription = response.data;
      return this.subscription;
    },

    /** GET /api/pricing/invoices/ — the caller's payment/invoice history. */
    async fetchInvoices() {
      const response = await api.get('api/pricing/invoices/', {
        headers: bearerAuthHeaders(),
      });
      this.invoices = Array.isArray(response.data) ? response.data : [];
      return this.invoices;
    },

    /** GET /api/pricing/usage/ — LLM token usage + general app usage. */
    async fetchUsage() {
      const response = await api.get('api/pricing/usage/', {
        headers: bearerAuthHeaders(),
      });
      this.usage = response.data;
      return this.usage;
    },

    /**
     * POST /api/pricing/checkout/initialize/ — start a payment for a plan.
     * Returns { reference, requires_manual_action, redirect_url?, bank_details?, instructions? }.
     */
    async initializeCheckout({
      planSlug, billingCycle = 'monthly', gateway, autoRenewOptIn = false,
    }) {
      const response = await api.post(
        'api/pricing/checkout/initialize/',
        {
          plan_slug: planSlug,
          billing_cycle: billingCycle,
          gateway,
          auto_renew_opt_in: autoRenewOptIn,
        },
        { headers: bearerAuthHeaders() },
      );
      return response.data;
    },

    /** GET /api/pricing/checkout/paystack/verify/<reference>/ — post-redirect confirmation. */
    async verifyPaystackReference(reference) {
      const response = await api.get(
        `api/pricing/checkout/paystack/verify/${reference}/`,
        { headers: bearerAuthHeaders() },
      );
      return response.data;
    },

    /** POST /api/pricing/checkout/manual/<reference>/proof/ — upload bank/cash proof. */
    async submitManualProof(reference, { file, notes } = {}) {
      const formData = new FormData();
      if (file) formData.append('proof_of_payment', file);
      if (notes) formData.append('notes', notes);
      const response = await api.post(
        `api/pricing/checkout/manual/${reference}/proof/`,
        formData,
        { headers: { ...bearerAuthHeaders(), 'Content-Type': 'multipart/form-data' } },
      );
      return response.data;
    },
  },
});
