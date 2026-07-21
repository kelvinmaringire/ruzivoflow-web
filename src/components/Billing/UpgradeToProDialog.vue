<template>
  <q-dialog v-model="open" transition-show="slide-up" transition-hide="slide-down">
    <q-card class="upgrade-dialog">
      <q-bar class="upgrade-dialog__bar">
        <div class="upgrade-dialog__bar-title">Upgrade to Pro</div>
        <q-space />
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="upgrade-dialog__body">
        <p class="upgrade-dialog__lead">
          Unlock unlimited workflows, every node, and the AI assistant.
        </p>
        <p class="upgrade-dialog__price">{{ proPriceLabel }}</p>

        <div class="upgrade-field-label">Billing cycle</div>
        <q-btn-toggle
          v-model="checkout.billingCycle.value"
          dense
          no-caps
          unelevated
          class="upgrade-toggle q-mb-md"
          toggle-color="orange-6"
          :options="[
            { label: 'Monthly', value: 'monthly' },
            { label: 'Yearly', value: 'yearly' },
          ]"
        />

        <div class="upgrade-field-label">Payment method</div>
        <q-option-group
          v-model="checkout.gateway.value"
          dense
          dark
          color="orange-6"
          class="q-mb-sm"
          :options="methodOptions"
        />

        <q-banner
          v-if="checkout.error.value"
          dense
          rounded
          class="upgrade-banner q-mb-md"
        >
          {{ checkout.error.value }}
        </q-banner>

        <div class="upgrade-dialog__footer-row">
          <q-toggle
            v-if="checkout.gateway.value === 'paystack'"
            v-model="checkout.autoRenewOptIn.value"
            dense
            dark
            color="orange-6"
            label="Auto-renew my subscription"
          />
          <q-space />
          <q-btn
            unelevated
            dense
            rounded
            no-caps
            class="upgrade-btn-primary"
            icon="lock"
            label="Pay & upgrade"
            :loading="checkout.submitting.value"
            @click="pay"
          />
        </div>

        <div v-if="checkout.manualResult.value" class="upgrade-manual q-mt-md">
          <template v-if="manualBankDetails">
            <div class="upgrade-field-label">Bank transfer details</div>
            <div class="upgrade-manual__row">
              Bank: <strong>{{ manualBankDetails.bank_name }}</strong>
            </div>
            <div class="upgrade-manual__row">
              Branch code: <strong>{{ manualBankDetails.branch_code }}</strong>
            </div>
            <div class="upgrade-manual__row">
              Account number: <strong>{{ manualBankDetails.account_number }}</strong>
            </div>
            <div class="upgrade-manual__row">
              Reference: <strong>{{ referenceHint }}</strong>
            </div>
          </template>
          <template v-else-if="checkout.manualResult.value.instructions">
            <div class="upgrade-field-label">Cash payment instructions</div>
            <div class="upgrade-manual__note">
              {{ checkout.manualResult.value.instructions }}
            </div>
          </template>

          <q-btn
            flat
            dense
            no-caps
            color="orange-6"
            class="q-mt-sm"
            label="Manage in Billing"
            :to="{ name: 'billing' }"
            @click="close"
          />
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useBillingStore } from 'src/stores/billing-store';
import { usePricingStore } from 'src/stores/pricing-store';
import { useAuthStore } from 'src/stores/auth-store';
import { useUpgradeToPro } from 'src/composables/useUpgradeToPro';

defineOptions({ name: 'UpgradeToProDialog' });

const open = defineModel({ type: Boolean, default: false });

const billingStore = useBillingStore();
const pricingStore = usePricingStore();
const authStore = useAuthStore();
const { checkout, pay, close } = useUpgradeToPro();

const methodOptions = computed(() => billingStore.paymentMethods.map((m) => ({
  label: m.display_name,
  value: m.slug,
})));

function formatMoney(cents, currency) {
  const amount = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat(
      'en-ZA',
      { style: 'currency', currency: currency || 'ZAR' },
    ).format(amount);
  } catch {
    return `${currency || ''} ${amount.toFixed(2)}`;
  }
}

const proPlanCatalogEntry = computed(
  () => pricingStore.planCatalog.find((p) => p.slug === 'pro'),
);

const proPriceLabel = computed(() => {
  const plan = proPlanCatalogEntry.value;
  if (!plan) return '';
  const cents = checkout.billingCycle.value === 'yearly'
    ? plan.price_yearly_cents
    : plan.price_monthly_cents;
  const suffix = checkout.billingCycle.value === 'yearly' ? '/mo, billed yearly' : '/mo';
  return `${formatMoney(cents, plan.currency)}${suffix}`;
});

const manualBankDetails = computed(() => checkout.manualResult.value?.bank_details || null);

/**
 * The reference the user should write on their transfer, not the internal
 * transaction id. authStore.profile compares ids with strict equality, but
 * the JWT's user_id claim decodes as a string while /api/accounts/ ids are
 * numbers — coerce here the same way ProfilePage.vue already does.
 */
const referenceHint = computed(() => {
  const uid = Number(authStore.userId);
  const me = authStore.users.find((u) => Number(u.id) === uid);
  return me?.email || me?.username || '';
});

onMounted(() => {
  if (!billingStore.paymentMethods.length) {
    billingStore.fetchPaymentMethods();
  }
  if (!authStore.users.length) {
    authStore.fetchUsers();
  }
  if (!pricingStore.planCatalog.length) {
    pricingStore.fetchPlans();
  }
});
</script>

<style scoped>
.upgrade-dialog {
  width: 420px;
  max-width: 92vw;
  background: #121826;
  color: rgba(255, 255, 255, 0.92);
}

.upgrade-dialog__bar {
  background: #0b0f17;
  color: rgba(255, 255, 255, 0.9);
}

.upgrade-dialog__bar-title {
  font-weight: 650;
  font-size: 0.92rem;
}

.upgrade-dialog__body {
  padding: 16px;
}

.upgrade-dialog__lead {
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.75);
  margin-bottom: 4px;
}

.upgrade-dialog__price {
  font-size: 1.1rem;
  font-weight: 650;
  color: #ff9800;
  margin-bottom: 14px;
}

.upgrade-dialog__footer-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.upgrade-field-label {
  font-size: 0.74rem;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(226, 232, 240, 0.55);
  margin-bottom: 6px;
}

.upgrade-banner {
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.12);
  color: rgba(255, 210, 210, 0.95);
}

.upgrade-btn-primary {
  background: #ff9800 !important;
  color: #0b0f17 !important;
  font-weight: 650;
}

.upgrade-manual {
  padding: 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.upgrade-manual__row {
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.85);
  margin-bottom: 4px;
}

.upgrade-manual__note {
  font-size: 0.8rem;
  color: rgba(226, 232, 240, 0.6);
}
</style>
