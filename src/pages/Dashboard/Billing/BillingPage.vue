<template>
  <q-page class="billing-page">
    <div class="billing-wrap">
      <header class="billing-hero">
        <div class="billing-hero__main">
          <div class="billing-hero__avatar" aria-hidden="true">
            <q-icon name="credit_card" size="32px" />
          </div>
          <div class="billing-hero__copy">
            <div class="billing-hero__eyebrow">Billing</div>
            <h1 class="billing-hero__title">
              {{ currentPlan?.name || 'Starter' }} plan
            </h1>
            <p class="billing-hero__lead">
              {{ heroSubtitle }}
            </p>
          </div>
        </div>
      </header>

      <q-tabs
        v-model="tab"
        dense
        no-caps
        class="billing-tabs"
        active-color="orange-6"
        indicator-color="orange-6"
        align="left"
      >
        <q-tab name="overview" label="Overview" />
        <q-tab name="invoices" label="Invoices" />
      </q-tabs>

      <q-tab-panels v-model="tab" animated class="billing-panels">
        <q-tab-panel name="overview" class="billing-panel">
          <div class="row q-col-gutter-md">
            <div class="col-12 col-lg-6">
              <section class="billing-card">
                <div class="billing-card__header">
                  <div class="billing-card__icon" aria-hidden="true">
                    <q-icon name="workspace_premium" size="22px" />
                  </div>
                  <div>
                    <div class="billing-card__title">Current plan</div>
                    <div class="billing-card__subtitle">Your active subscription</div>
                  </div>
                </div>
                <div class="billing-card__body">
                  <div class="billing-plan-row">
                    <div class="billing-plan-row__name">{{ currentPlan?.name || 'Starter' }}</div>
                    <q-badge :color="statusColor" class="billing-status-badge">
                      {{ statusLabel }}
                    </q-badge>
                  </div>
                  <div v-if="isPro && subscription?.current_period_end" class="billing-meta-row">
                    <q-icon name="event" size="16px" class="q-mr-xs" />
                    Renews / expires {{ formatDate(subscription.current_period_end) }}
                  </div>
                  <div v-if="isPro && subscription?.gateway" class="billing-meta-row">
                    <q-icon name="payments" size="16px" class="q-mr-xs" />
                    Paid via {{ gatewayLabel(subscription.gateway) }}
                    <span v-if="subscription.gateway === 'paystack'">
                      — auto-renew {{ subscription.auto_renew ? 'on' : 'off' }}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            <div class="col-12 col-lg-6">
              <section v-if="!isPro" class="billing-card">
                <div class="billing-card__header">
                  <div class="billing-card__icon" aria-hidden="true">
                    <q-icon name="upgrade" size="22px" />
                  </div>
                  <div>
                    <div class="billing-card__title">Upgrade to Pro</div>
                    <div class="billing-card__subtitle">
                      {{ proPriceLabel }}
                    </div>
                  </div>
                </div>
                <div class="billing-card__body">
                  <div class="billing-field-label">Billing cycle</div>
                  <q-btn-toggle
                    v-model="checkout.billingCycle.value"
                    dense
                    no-caps
                    unelevated
                    class="billing-toggle q-mb-md"
                    toggle-color="orange-6"
                    :options="[
                      { label: 'Monthly', value: 'monthly' },
                      { label: 'Yearly', value: 'yearly' },
                    ]"
                  />

                  <div class="billing-field-label">Payment method</div>
                  <q-option-group
                    v-model="checkout.gateway.value"
                    dense
                    dark
                    color="orange-6"
                    class="billing-method-group q-mb-sm"
                    :options="methodOptions"
                  />

                  <q-toggle
                    v-if="checkout.gateway.value === 'paystack'"
                    v-model="checkout.autoRenewOptIn.value"
                    dense
                    dark
                    color="orange-6"
                    class="q-mb-md"
                    label="Auto-renew my subscription (charge my card again automatically)"
                  />

                  <q-banner
                    v-if="checkout.error.value"
                    dense
                    rounded
                    class="billing-banner billing-banner--error q-mb-md"
                  >
                    {{ checkout.error.value }}
                  </q-banner>

                  <q-banner
                    v-if="waitingForConfirmation"
                    dense
                    rounded
                    class="billing-banner q-mb-md"
                  >
                    Waiting for payment confirmation…
                    <template #action>
                      <q-btn flat dense no-caps label="Check now" @click="recheckStatus" />
                    </template>
                  </q-banner>

                  <q-btn
                    unelevated
                    dense
                    rounded
                    no-caps
                    class="billing-btn-primary"
                    icon="lock"
                    label="Pay & upgrade to Pro"
                    :loading="checkout.submitting.value"
                    @click="pay"
                  />

                  <div v-if="checkout.manualResult.value" class="billing-manual q-mt-md">
                    <template v-if="manualBankDetails">
                      <div class="billing-field-label">Bank transfer details</div>
                      <div class="billing-manual__row">
                        Bank: <strong>{{ manualBankDetails.bank_name }}</strong>
                      </div>
                      <div class="billing-manual__row">
                        Branch code: <strong>{{ manualBankDetails.branch_code }}</strong>
                      </div>
                      <div class="billing-manual__row">
                        Account number: <strong>{{ manualBankDetails.account_number }}</strong>
                      </div>
                      <div class="billing-manual__row">
                        Reference: <strong>{{ referenceHint }}</strong>
                      </div>
                      <div class="billing-manual__note">
                        {{ manualBankDetails.reference_note }}
                      </div>
                    </template>
                    <template v-else-if="checkout.manualResult.value.instructions">
                      <div class="billing-field-label">Cash payment instructions</div>
                      <div class="billing-manual__note">
                        {{ checkout.manualResult.value.instructions }}
                      </div>
                    </template>

                    <q-file
                      v-model="proofFile"
                      dense
                      dark
                      filled
                      class="q-mt-sm"
                      label="Upload proof of payment (optional)"
                      accept="image/*,.pdf"
                    />
                    <q-btn
                      flat
                      dense
                      no-caps
                      color="orange-6"
                      class="q-mt-sm"
                      label="Submit for verification"
                      :loading="submittingProof"
                      @click="submitProof"
                    />
                  </div>
                </div>
              </section>

              <section v-else class="billing-card billing-card--pro">
                <div class="billing-card__header">
                  <div class="billing-card__icon" aria-hidden="true">
                    <q-icon name="verified" size="22px" />
                  </div>
                  <div>
                    <div class="billing-card__title">You're on Pro</div>
                    <div class="billing-card__subtitle">
                      Unlimited workflows, the AI assistant, and every node unlocked.
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </q-tab-panel>

        <q-tab-panel name="invoices" class="billing-panel">
          <q-table
            :rows="invoices"
            :columns="invoiceColumns"
            row-key="id"
            dense
            flat
            dark
            bordered
            class="billing-invoices-table"
            :pagination="{ rowsPerPage: 10 }"
          >
            <template #body-cell-amount="cellProps">
              <q-td :props="cellProps">
                {{ formatMoney(cellProps.row.amount_cents, cellProps.row.currency) }}
              </q-td>
            </template>
            <template #body-cell-gateway="cellProps">
              <q-td :props="cellProps">
                {{ gatewayLabel(cellProps.row.gateway) }}
              </q-td>
            </template>
            <template #body-cell-status="cellProps">
              <q-td :props="cellProps">
                <q-badge :color="statusColorFor(cellProps.row.status)">
                  {{ statusLabelFor(cellProps.row.status) }}
                </q-badge>
              </q-td>
            </template>
            <template #body-cell-created_at="cellProps">
              <q-td :props="cellProps">
                {{ formatDate(cellProps.row.created_at) }}
              </q-td>
            </template>
          </q-table>
        </q-tab-panel>
      </q-tab-panels>
    </div>
  </q-page>
</template>

<script setup>
import {
  computed, onMounted, ref,
} from 'vue';
import { useQuasar, useMeta, Platform } from 'quasar';
import { useRoute, useRouter } from 'vue-router';
import { useBillingStore } from 'src/stores/billing-store';
import { usePricingStore } from 'src/stores/pricing-store';
import { useAuthStore } from 'src/stores/auth-store';
import { useCheckout } from 'src/composables/useCheckout';

useMeta({ title: 'Billing' });

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const billingStore = useBillingStore();
const pricingStore = usePricingStore();
const authStore = useAuthStore();
const checkout = useCheckout();

const tab = ref('overview');
const proofFile = ref(null);
const submittingProof = ref(false);
const waitingForConfirmation = ref(false);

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

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(
      'en-ZA',
      { year: 'numeric', month: 'short', day: 'numeric' },
    );
  } catch {
    return value;
  }
}

function statusLabelFor(status) {
  return {
    active: 'Active',
    past_due: 'Past due',
    expired: 'Expired',
    pending: 'Pending',
    awaiting_verification: 'Awaiting verification',
    success: 'Success',
    failed: 'Failed',
  }[status] || (status || 'Active');
}

function statusColorFor(status) {
  return {
    active: 'positive',
    success: 'positive',
    past_due: 'warning',
    pending: 'warning',
    awaiting_verification: 'warning',
    expired: 'grey-7',
    failed: 'negative',
  }[status] || 'grey-7';
}

function gatewayLabel(gateway) {
  return {
    paystack: 'Paystack',
    bank_transfer: 'Bank Transfer',
    cash: 'Cash',
  }[gateway] || gateway;
}

const subscription = computed(() => billingStore.subscription);
const currentPlan = computed(() => subscription.value?.plan);
const isPro = computed(() => currentPlan.value?.slug === 'pro');
const invoices = computed(() => billingStore.invoices);

const proPlanCatalogEntry = computed(
  () => pricingStore.planCatalog.find((p) => p.slug === 'pro'),
);

const proPriceLabel = computed(() => {
  const plan = proPlanCatalogEntry.value;
  if (!plan) return 'Unlock unlimited workflows and the AI assistant.';
  const cents = checkout.billingCycle.value === 'yearly'
    ? plan.price_yearly_cents
    : plan.price_monthly_cents;
  const suffix = checkout.billingCycle.value === 'yearly' ? '/mo, billed yearly' : '/mo';
  return `${formatMoney(cents, plan.currency)}${suffix}`;
});

const heroSubtitle = computed(() => {
  if (isPro.value) return 'You have full access to every Pro feature.';
  return 'Upgrade any time — activation is instant once payment is confirmed.';
});

const statusLabel = computed(() => statusLabelFor(subscription.value?.status));
const statusColor = computed(() => statusColorFor(subscription.value?.status));

const methodOptions = computed(() => billingStore.paymentMethods.map((m) => ({
  label: m.display_name,
  value: m.slug,
})));

/**
 * The bank/cash reference the USER should write on their transfer, so an
 * admin can match it to this account — not the internal transaction id.
 */
const referenceHint = computed(() => {
  // authStore.profile compares ids with strict equality, but the JWT's
  // user_id claim decodes as a string while /api/accounts/ ids are numbers —
  // coerce here the same way ProfilePage.vue already does.
  const uid = Number(authStore.userId);
  const me = authStore.users.find((u) => Number(u.id) === uid);
  return me?.email || me?.username || '';
});
const manualBankDetails = computed(() => checkout.manualResult.value?.bank_details || null);

const invoiceColumns = [
  {
    name: 'created_at', label: 'Date', field: 'created_at', align: 'left',
  },
  {
    name: 'plan', label: 'Plan', field: (row) => row.plan?.name || '—', align: 'left',
  },
  {
    name: 'gateway', label: 'Method', field: 'gateway', align: 'left',
  },
  {
    name: 'amount', label: 'Amount', field: 'amount_cents', align: 'left',
  },
  {
    name: 'status', label: 'Status', field: 'status', align: 'left',
  },
];

/**
 * Electron opens Paystack in the OS browser instead of this window, so there
 * is no redirect back to poll against here — the webhook activates the plan
 * server-side regardless. Poll subscription status for a couple of minutes
 * so the desktop app reflects that activation without a manual refresh.
 */
async function pollForActivation() {
  waitingForConfirmation.value = true;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { setTimeout(resolve, 5000); });
    // eslint-disable-next-line no-await-in-loop
    await billingStore.fetchSubscription();
    if (isPro.value) break;
  }
  waitingForConfirmation.value = false;
}

async function pay() {
  const gatewayChosen = checkout.gateway.value;
  await checkout.startCheckout('pro');
  if (Platform.is.electron && gatewayChosen === 'paystack' && !checkout.error.value) {
    pollForActivation();
  }
}

async function recheckStatus() {
  await billingStore.fetchSubscription();
  if (isPro.value) {
    $q.notify({ type: 'positive', message: 'Payment confirmed — you are now on Pro.' });
  }
}

async function submitProof() {
  const reference = checkout.manualResult.value?.reference;
  if (!reference) return;
  submittingProof.value = true;
  try {
    await billingStore.submitManualProof(reference, { file: proofFile.value });
    $q.notify({ type: 'positive', message: 'Submitted — we will verify your payment shortly.' });
    checkout.manualResult.value = null;
    proofFile.value = null;
    await billingStore.fetchInvoices();
  } catch (err) {
    $q.notify({ type: 'negative', message: 'Could not submit proof of payment.' });
  } finally {
    submittingProof.value = false;
  }
}

async function loadAll() {
  await Promise.all([
    pricingStore.planCatalog.length ? Promise.resolve() : pricingStore.fetchPlans(),
    authStore.users.length ? Promise.resolve() : authStore.fetchUsers(),
    billingStore.fetchPaymentMethods(),
    billingStore.fetchSubscription(),
    billingStore.fetchInvoices(),
  ]);
}

onMounted(async () => {
  await loadAll();

  const { reference } = route.query;
  if (reference) {
    try {
      await billingStore.verifyPaystackReference(String(reference));
      $q.notify({ type: 'positive', message: 'Payment confirmed — your plan has been updated.' });
    } catch (err) {
      $q.notify({ type: 'warning', message: 'We could not confirm that payment yet.' });
    } finally {
      await loadAll();
      router.replace({ name: 'billing' });
    }
  }
});
</script>

<style scoped>
.billing-page {
  padding: 0;
}

.billing-wrap {
  max-width: 1120px;
  margin: 0 auto;
}

.billing-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(520px 200px at 0% 0%, rgba(255, 152, 0, 0.16), transparent 58%),
    radial-gradient(420px 180px at 100% 100%, rgba(0, 188, 212, 0.10), transparent 55%),
    #121826;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(255, 152, 0, 0.05);
}

.billing-hero__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.billing-hero__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.24);
  flex-shrink: 0;
}

.billing-hero__eyebrow {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.55);
}

.billing-hero__title {
  margin: 2px 0 0;
  font-size: 1.35rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.96);
  line-height: 1.2;
}

.billing-hero__lead {
  margin: 4px 0 0;
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.62);
}

.billing-tabs {
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  margin-bottom: 12px;
  color: rgba(255, 255, 255, 0.75);
}

.billing-panels {
  background: transparent;
}

.billing-panel {
  padding: 0;
}

.billing-card {
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(380px 160px at 0% 0%, rgba(255, 152, 0, 0.10), transparent 60%),
    #121826;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
  height: 100%;
}

.billing-card--pro {
  background:
    radial-gradient(420px 180px at 0% 0%, rgba(74, 222, 128, 0.14), transparent 60%),
    #121826;
}

.billing-card__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.billing-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.22);
  flex-shrink: 0;
}

.billing-card__title {
  font-size: 0.98rem;
  font-weight: 650;
  color: rgba(255, 255, 255, 0.94);
}

.billing-card__subtitle {
  margin-top: 2px;
  font-size: 0.78rem;
  color: rgba(226, 232, 240, 0.58);
}

.billing-card__body {
  padding: 16px;
}

.billing-plan-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.billing-plan-row__name {
  font-size: 1.1rem;
  font-weight: 650;
  color: #fff;
}

.billing-status-badge {
  text-transform: capitalize;
}

.billing-meta-row {
  display: flex;
  align-items: center;
  font-size: 0.84rem;
  color: rgba(226, 232, 240, 0.72);
  margin-top: 6px;
}

.billing-field-label {
  font-size: 0.78rem;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(226, 232, 240, 0.55);
  margin-bottom: 6px;
}

.billing-method-group :deep(.q-radio__label) {
  color: rgba(255, 255, 255, 0.85);
}

.billing-banner {
  border: 1px solid rgba(0, 188, 212, 0.30);
  background: rgba(0, 188, 212, 0.10);
  color: rgba(210, 245, 255, 0.95);
}

.billing-banner--error {
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.12);
  color: rgba(255, 210, 210, 0.95);
}

.billing-btn-primary {
  background: #ff9800 !important;
  color: #0b0f17 !important;
  font-weight: 650;
}

.billing-manual {
  padding: 12px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.billing-manual__row {
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.85);
  margin-bottom: 4px;
}

.billing-manual__note {
  font-size: 0.8rem;
  color: rgba(226, 232, 240, 0.6);
  margin-top: 6px;
}

.billing-invoices-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 10px;
}
</style>
