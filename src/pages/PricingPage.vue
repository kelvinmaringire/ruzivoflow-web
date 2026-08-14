<template>
  <q-page class="pricing-page">
    <!-- Nothing is bundled with the app, so an unreachable CMS leaves no copy to show. -->
    <div v-if="loaded && !hasContent" class="pricing-wrap pricing-unavailable">
      <q-icon name="cloud_off" size="2.5rem" color="orange-5" />
      <p class="pricing-unavailable__text">
        We couldn't load the pricing plans right now. Please try again in a moment.
      </p>
    </div>

    <div v-else class="pricing-wrap">
      <!-- Hero -->
      <section
        class="pricing-hero"
        :class="{ 'pricing-hero--no-art': !heroImageSrc }"
        aria-labelledby="pricing-title"
      >
        <div class="pricing-hero__copy">
          <div v-if="heroEyebrow" class="text-overline text-grey-5">{{ heroEyebrow }}</div>
          <h1 v-if="pageTitle" id="pricing-title" class="pricing-hero__title">
            {{ pageTitle }}
          </h1>
          <p v-if="pageTagline" class="pricing-hero__tagline">
            {{ pageTagline }}
          </p>
          <p v-if="pageSubtitle" class="pricing-hero__subtitle">
            {{ pageSubtitle }}
          </p>
        </div>

        <div v-if="heroImageSrc" class="pricing-hero__visual">
          <img
            :src="heroImageSrc"
            :alt="heroImageAlt"
            :aria-hidden="heroImageAlt ? undefined : 'true'"
            class="pricing-hero__img pricing-hero__img--bounce"
            width="520"
            height="400"
          />
        </div>
      </section>

      <!-- Billing toggle -->
      <div v-if="plans.length" class="pricing-toggle-row">
        <div
          class="pricing-toggle"
          role="group"
          aria-label="Billing interval"
        >
          <button
            type="button"
            class="pricing-toggle__btn"
            :class="{ 'pricing-toggle__btn--active': billingInterval === 'monthly' }"
            @click="setBillingInterval('monthly')"
          >
            {{ billingMonthlyLabel }}
          </button>
          <button
            type="button"
            class="pricing-toggle__btn"
            :class="{ 'pricing-toggle__btn--active': billingInterval === 'yearly' }"
            @click="setBillingInterval('yearly')"
          >
            {{ billingYearlyLabel }}
            <span
              v-if="yearlySaveHint"
              class="pricing-toggle__save"
            >
              {{ yearlySaveHint }}
            </span>
          </button>
        </div>
        <p v-if="billingNote" class="pricing-toggle__note">
          {{ billingNote }}
        </p>
      </div>

      <!-- Plans -->
      <section class="pricing-grid" aria-label="Pricing plans">
        <article
          v-for="plan in plans"
          :key="plan.id"
          class="pricing-card"
          :class="{ 'pricing-card--featured': plan.highlighted }"
        >
          <div v-if="plan.badge" class="pricing-card__badge">
            {{ plan.badge }}
          </div>

          <header class="pricing-card__header">
            <div v-if="plan.icon" class="pricing-card__icon">
              <q-icon :name="plan.icon" size="26px" />
            </div>
            <h2 class="pricing-card__name">{{ plan.name }}</h2>
            <p class="pricing-card__desc">{{ plan.description }}</p>
          </header>

          <div class="pricing-card__price">
            <template v-if="displayPrice(plan) !== null">
              <span class="pricing-card__amount">
                <span class="pricing-card__currency">{{ currencySymbol }}</span>
                {{ displayPrice(plan) }}
              </span>
              <span class="pricing-card__period">
                / {{ billingInterval === 'yearly' ? yearlyPeriodLabel : monthlyPeriodLabel }}
              </span>
            </template>
            <template v-else>
              <span class="pricing-card__amount pricing-card__amount--label">
                {{ displayLabel(plan) }}
              </span>
            </template>
          </div>

          <q-btn
            v-if="plan.cta"
            unelevated
            rounded
            no-caps
            class="pricing-card__cta full-width"
            :class="plan.cta.kind === 'primary'
              ? 'pricing-card__cta--primary'
              : 'pricing-card__cta--outline'"
            :label="plan.cta.label"
            :to="plan.cta.action === 'tawk' ? undefined : plan.cta.to"
            @click="onPlanCta(plan)"
          />

          <ul class="pricing-card__features">
            <li
              v-for="(feature, idx) in plan.features"
              :key="`${plan.id}-${idx}`"
              class="pricing-card__feature"
              :class="{ 'pricing-card__feature--off': !feature.included }"
            >
              <q-icon
                :name="featureIcon(feature)"
                :color="feature.included ? 'primary' : 'grey-7'"
                size="20px"
                class="pricing-card__feature-icon"
              />
              <span>{{ feature.text }}</span>
            </li>
          </ul>
        </article>
      </section>

      <p v-if="comparisonNote" class="pricing-note">
        {{ comparisonNote }}
      </p>

      <!-- FAQ -->
      <section
        v-if="faqs.length"
        class="pricing-faq"
        :aria-labelledby="faqsTitle ? 'pricing-faq-title' : undefined"
      >
        <h2 v-if="faqsTitle" id="pricing-faq-title" class="pricing-faq__title">
          {{ faqsTitle }}
        </h2>
        <q-list bordered class="pricing-faq__list">
          <q-expansion-item
            v-for="faq in faqs"
            :key="faq.id"
            group="pricing-faq"
            :icon="faq.icon || undefined"
            :label="faq.question"
            header-class="pricing-faq__header"
            expand-icon-class="text-grey-5"
          >
            <q-card flat class="pricing-faq__body">
              <q-card-section class="text-grey-4">
                {{ faq.answer }}
              </q-card-section>
            </q-card>
          </q-expansion-item>
        </q-list>
      </section>

      <!-- Desktop app: same section the homepage shows, so a new build is published once. -->
      <DownloadSection flush />

      <!-- Bottom CTA -->
      <section v-if="hasBottomCta" class="pricing-bottom-cta">
        <div class="pricing-bottom-cta__inner">
          <h2 v-if="bottomCtaTitle" class="pricing-bottom-cta__title">
            {{ bottomCtaTitle }}
          </h2>
          <p v-if="bottomCtaText" class="pricing-bottom-cta__text">
            {{ bottomCtaText }}
          </p>
          <div v-if="visibleCtaButtons.length" class="pricing-bottom-cta__actions">
            <q-btn
              v-for="button in visibleCtaButtons"
              :key="button.label"
              :unelevated="button.kind !== 'outline'"
              :outline="button.kind === 'outline'"
              rounded
              no-caps
              :color="buttonColor(button)"
              :icon="button.icon || undefined"
              :label="button.label"
              v-bind="linkProps(button.href)"
              class="pricing-bottom-cta__btn"
            />
          </div>
        </div>
      </section>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useMeta } from 'quasar';
import { usePricingStore } from 'src/stores/pricing-store';
import { useFooterStore } from 'src/stores/footer-store';
import { useAuthStore } from 'src/stores/auth-store';
import { openTawkChat } from 'src/utils/openTawkChat';
import { getImageUrl } from 'src/utils/imageUtils';
import DownloadSection from 'components/LandingPage/DownloadSection.vue';

defineOptions({ name: 'PricingPage' });

const pricingStore = usePricingStore();
const footerStore = useFooterStore();
const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);
const {
  heroEyebrow,
  seoTitle,
  searchDescription,
  pageTitle,
  pageTagline,
  pageSubtitle,
  heroImage,
  heroImageAlt,
  currencySymbol,
  billingInterval,
  billingMonthlyLabel,
  billingYearlyLabel,
  billingNote,
  yearlySaveHint,
  monthlyPeriodLabel,
  yearlyPeriodLabel,
  freePriceLabel,
  contactPriceLabel,
  featureIncludedIcon,
  featureExcludedIcon,
  plans,
  faqs,
  faqsTitle,
  bottomCtaTitle,
  bottomCtaText,
  bottomCtaButtons,
  comparisonNote,
  loaded,
} = storeToRefs(pricingStore);

const { setBillingInterval, fetchPricing } = pricingStore;

// The hero illustration comes from the CMS chooser, or the hero runs copy-only.
const heroImageSrc = computed(() => getImageUrl(heroImage.value));

onMounted(() => {
  fetchPricing();
});

// Title and description come from the page's Promote tab in the Wagtail admin,
// falling back to the page's own heading rather than to bundled copy.
useMeta(() => {
  const description = searchDescription.value?.trim();
  const meta = {
    keywords: {
      name: 'keywords',
      content: 'Ruzivoflow pricing, spreadsheet automation pricing, automated reporting plans, business data automation cost, starter plan, pro plan, enterprise plan',
    },
  };

  if (description) {
    meta.description = { name: 'description', content: description };
  }

  return { title: seoTitle.value?.trim() || pageTitle.value?.trim() || '', meta };
});

function displayPrice(plan) {
  const label = plan.priceLabel?.[billingInterval.value];
  if (label) return null;
  const value = plan.price?.[billingInterval.value];
  return typeof value === 'number' ? value : null;
}

function displayLabel(plan) {
  return plan.priceLabel?.[billingInterval.value]
    || (plan.price?.[billingInterval.value] === 0
      ? freePriceLabel.value
      : contactPriceLabel.value);
}

/** A feature can override the page's included/excluded icon with its own. */
function featureIcon(feature) {
  return feature.icon || (feature.included
    ? featureIncludedIcon.value
    : featureExcludedIcon.value);
}

const BUTTON_COLORS = { primary: 'primary', accent: 'accent', outline: 'grey-4' };

const visibleCtaButtons = computed(() => bottomCtaButtons.value.filter((button) => {
  if (button.audience === 'authenticated') return isAuthenticated.value;
  if (button.audience === 'anonymous') return !isAuthenticated.value;
  return true;
}));

/** Everything on this page is CMS-owned, so "no content" means the fetch found none. */
const hasContent = computed(() => Boolean(pageTitle.value || plans.value.length));

const hasBottomCta = computed(
  () => Boolean(bottomCtaTitle.value || bottomCtaText.value || visibleCtaButtons.value.length),
);

const buttonColor = (button) => BUTTON_COLORS[button.kind] || 'primary';

/** In-app paths stay on the router; anything absolute goes to the browser. */
const linkProps = (href) => (typeof href === 'string' && href.startsWith('/')
  ? { to: href }
  : { href });

function onPlanCta(plan) {
  if (plan?.cta?.action !== 'tawk') return;
  openTawkChat({
    message: plan.cta.message,
    chatUrl: footerStore.contact?.chatUrl,
  });
}
</script>

<style scoped>
.pricing-page {
  padding: 0;
  color: rgba(255, 255, 255, 0.9);
}

.pricing-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 16px 56px;
}

.pricing-unavailable {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  text-align: center;
  padding-top: 80px;
}

.pricing-unavailable__text {
  margin: 0;
  max-width: 34em;
  color: rgba(255, 255, 255, 0.68);
  line-height: 1.6;
}

.pricing-hero {
  display: grid;
  grid-template-columns: 1fr;
  gap: 28px;
  align-items: center;
  margin-bottom: 28px;
}

.pricing-hero__title {
  margin: 8px 0 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.05;
  font-size: clamp(2rem, 5vw, 3.2rem);
  background-image: linear-gradient(to bottom, #ff9800, rgba(255, 255, 255, 0.88));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.pricing-hero__tagline {
  margin: 14px 0 0;
  font-size: clamp(1rem, 2.1vw, 1.3rem);
  font-weight: 700;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.9);
}

.pricing-hero__subtitle {
  margin: 14px 0 0;
  max-width: 38em;
  font-size: 1.05rem;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.pricing-hero__visual {
  display: flex;
  align-items: center;
  justify-content: center;
}

.pricing-hero__img {
  width: min(480px, 92vw);
  height: auto;
}

.pricing-hero__img--bounce {
  animation: up-down 2.2s ease-in-out infinite alternate-reverse both;
  will-change: transform;
}

@keyframes up-down {
  0% { transform: translateY(8px); }
  100% { transform: translateY(-8px); }
}

.pricing-toggle-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: 8px 0 28px;
}

.pricing-toggle {
  display: inline-flex;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  gap: 4px;
}

.pricing-toggle__btn {
  appearance: none;
  border: 0;
  cursor: pointer;
  border-radius: 999px;
  padding: 10px 16px;
  font-weight: 700;
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.7);
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background 0.18s ease, color 0.18s ease;
}

.pricing-toggle__btn--active {
  background: rgba(255, 152, 0, 0.18);
  color: #ffb74d;
  box-shadow: inset 0 0 0 1px rgba(255, 152, 0, 0.35);
}

.pricing-toggle__save {
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.pricing-toggle__note {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.5);
  text-align: center;
}

.pricing-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
  align-items: stretch;
}

.pricing-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 22px 20px 24px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.pricing-card--featured {
  border-color: rgba(255, 152, 0, 0.45);
  background:
    radial-gradient(600px 280px at 50% 0%, rgba(255, 152, 0, 0.12), transparent 60%),
    rgba(255, 255, 255, 0.05);
  box-shadow: 0 18px 40px rgba(2, 6, 23, 0.35);
}

.pricing-card__badge {
  position: absolute;
  top: -11px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 4px 12px;
  border-radius: 999px;
  background: #ff9800;
  color: #1b1b1b;
}

.pricing-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 13px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.25);
  margin-bottom: 12px;
}

.pricing-card__name {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 850;
  color: rgba(255, 255, 255, 0.95);
}

.pricing-card__desc {
  margin: 6px 0 0;
  font-size: 0.92rem;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.58);
}

.pricing-card__price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  min-height: 52px;
}

.pricing-card__amount {
  font-size: 2.4rem;
  font-weight: 950;
  letter-spacing: -0.02em;
  color: rgba(255, 255, 255, 0.96);
  line-height: 1;
}

.pricing-card__amount--label {
  font-size: 1.75rem;
}

.pricing-card__currency {
  font-size: 1.2rem;
  font-weight: 800;
  margin-right: 2px;
  color: rgba(255, 255, 255, 0.7);
}

.pricing-card__period {
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.5);
}

.pricing-card__cta {
  font-weight: 800;
  letter-spacing: 0.2px;
  min-height: 44px;
}

.pricing-card__cta--primary {
  background: #ff9800;
  color: #1b1b1b;
}

.pricing-card__cta--primary:hover {
  background: #ffa726;
}

.pricing-card__cta--outline {
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.pricing-card__cta--outline:hover {
  background: rgba(255, 255, 255, 0.08);
}

.pricing-card__features {
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pricing-card__feature {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 0.9rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.82);
}

.pricing-card__feature--off {
  color: rgba(255, 255, 255, 0.38);
}

.pricing-card__feature-icon {
  flex-shrink: 0;
  margin-top: 1px;
}

.pricing-note {
  margin: 22px 0 0;
  text-align: center;
  font-size: 0.85rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.48);
  max-width: 52em;
  margin-left: auto;
  margin-right: auto;
}

.pricing-faq {
  margin-top: 48px;
}

.pricing-faq__title {
  margin: 0 0 16px;
  font-size: 1.4rem;
  font-weight: 850;
  color: rgba(255, 255, 255, 0.94);
}

.pricing-faq__list {
  border-radius: 16px;
  border-color: rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
}

.pricing-faq__list :deep(.q-item) {
  color: rgba(255, 255, 255, 0.88);
}

.pricing-faq__list :deep(.q-expansion-item__content) {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.pricing-faq__body {
  background: transparent;
}

.pricing-bottom-cta {
  margin-top: 48px;
}

.pricing-bottom-cta__inner {
  border-radius: 18px;
  padding: 28px 22px;
  text-align: center;
  background:
    radial-gradient(720px 360px at 10% 0%, rgba(255, 152, 0, 0.14), transparent 58%),
    radial-gradient(560px 320px at 90% 10%, rgba(0, 188, 212, 0.12), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.pricing-bottom-cta__title {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 850;
  color: rgba(255, 255, 255, 0.95);
}

.pricing-bottom-cta__text {
  margin: 10px auto 0;
  max-width: 36em;
  color: rgba(255, 255, 255, 0.65);
  line-height: 1.6;
}

.pricing-bottom-cta__actions {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: stretch;
}

.pricing-bottom-cta__btn {
  font-weight: 800;
  text-transform: none;
}

@media (min-width: 900px) {
  .pricing-wrap {
    padding: 40px 18px 72px;
  }

  .pricing-hero {
    grid-template-columns: 1.1fr 0.9fr;
    gap: 36px;
    margin-bottom: 36px;
  }

  .pricing-hero--no-art {
    grid-template-columns: 1fr;
  }

  .pricing-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
  }

  .pricing-card--featured {
    transform: translateY(-6px);
  }

  .pricing-bottom-cta__actions {
    flex-direction: row;
    justify-content: center;
  }

  .pricing-bottom-cta__btn {
    min-width: 200px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pricing-hero__img--bounce {
    animation: none;
  }

  .pricing-card--featured {
    transform: none;
  }
}
</style>
