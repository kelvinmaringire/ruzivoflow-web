import { ref } from 'vue';
import { Platform } from 'quasar';
import { useBillingStore } from 'src/stores/billing-store';

/**
 * Shared checkout flow used by both the Billing page and the editor canvas's
 * "Upgrade to Pro" dialog — one place that owns gateway/cycle selection state
 * and the redirect/manual-instructions branching after initializeCheckout().
 */
export function useCheckout() {
  const billingStore = useBillingStore();

  const billingCycle = ref('monthly');
  const gateway = ref('paystack');
  const autoRenewOptIn = ref(false);
  const submitting = ref(false);
  const error = ref('');
  const manualResult = ref(null);

  function openRedirect(url) {
    if (Platform.is.electron && window.ruzivoElectron?.openExternal) {
      window.ruzivoElectron.openExternal(url);
      return;
    }
    window.location.href = url;
  }

  async function startCheckout(planSlug) {
    error.value = '';
    manualResult.value = null;
    submitting.value = true;
    try {
      const result = await billingStore.initializeCheckout({
        planSlug,
        billingCycle: billingCycle.value,
        gateway: gateway.value,
        autoRenewOptIn: gateway.value === 'paystack' && autoRenewOptIn.value,
      });
      if (result.redirect_url) {
        openRedirect(result.redirect_url);
      } else if (result.requires_manual_action) {
        manualResult.value = result;
      }
      return result;
    } catch (err) {
      error.value = err?.response?.data?.detail || 'Could not start checkout. Please try again.';
      throw err;
    } finally {
      submitting.value = false;
    }
  }

  function reset() {
    error.value = '';
    manualResult.value = null;
    submitting.value = false;
  }

  return {
    billingCycle,
    gateway,
    autoRenewOptIn,
    submitting,
    error,
    manualResult,
    startCheckout,
    reset,
  };
}
