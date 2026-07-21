import { ref } from 'vue';
import { useCheckout } from 'src/composables/useCheckout';

/** Thin wrapper around useCheckout for the editor canvas's Upgrade to Pro dialog. */
export function useUpgradeToPro() {
  const visible = ref(false);
  const checkout = useCheckout();

  function open() {
    checkout.reset();
    visible.value = true;
  }

  function close() {
    visible.value = false;
  }

  async function pay() {
    await checkout.startCheckout('pro');
  }

  return {
    visible,
    checkout,
    open,
    close,
    pay,
  };
}
