<template>
  <q-page class="services-page">
    <!-- Nothing is bundled with the app, so an unreachable CMS leaves no copy to show. -->
    <div v-if="loaded && !hasContent" class="services-wrap services-unavailable">
      <q-icon name="cloud_off" size="2.5rem" color="orange-5" />
      <p class="services-unavailable__text">
        We couldn't load our services right now. Please try again in a moment.
      </p>
    </div>

    <div v-else class="services-wrap">
      <!-- Hero -->
      <section
        class="services-hero"
        :class="{ 'services-hero--no-art': !heroImageSrc }"
        aria-labelledby="services-title"
      >
        <div class="services-hero__copy">
          <div v-if="heroEyebrow" class="text-overline text-grey-5">{{ heroEyebrow }}</div>
          <h1 v-if="pageTitle" id="services-title" class="services-hero__title">
            {{ pageTitle }}
          </h1>
          <p v-if="pageTagline" class="services-hero__tagline">{{ pageTagline }}</p>
          <p v-if="pageSubtitle" class="services-hero__subtitle">{{ pageSubtitle }}</p>
        </div>

        <div v-if="heroImageSrc" class="services-hero__visual">
          <img
            :src="heroImageSrc"
            :alt="heroImageAlt"
            :aria-hidden="heroImageAlt ? undefined : 'true'"
            class="services-hero__img"
            width="520"
            height="400"
          />
        </div>
      </section>

      <!-- Service catalogue -->
      <section v-if="services.length" class="services-catalog" aria-label="Services">
        <div
          class="services-catalog__head"
          :class="{ 'services-catalog__head--no-art': !servicesImageSrc }"
        >
          <SectionHeading
            v-if="servicesTitle"
            :title="servicesTitle"
            :subtitle="servicesSubtitle"
            :center="false"
          />
          <img
            v-if="servicesImageSrc"
            :src="servicesImageSrc"
            :alt="servicesImageAlt"
            :aria-hidden="servicesImageAlt ? undefined : 'true'"
            class="services-catalog__art"
            loading="lazy"
          />
        </div>

        <div class="services-grid">
          <article
            v-for="(service, index) in services"
            :key="service.id"
            class="service-card"
            v-reveal="{ delay: index * 60 }"
          >
            <span class="service-card__icon">
              <q-icon :name="service.icon || 'category'" size="24px" />
            </span>
            <h3 class="service-card__title">{{ service.title }}</h3>
            <p v-if="service.description" class="service-card__desc">{{ service.description }}</p>
            <p v-if="service.bulletsTitle" class="service-card__bullets-title">
              {{ service.bulletsTitle }}:
            </p>
            <ul v-if="service.bullets.length" class="service-card__bullets">
              <li v-for="bullet in service.bullets" :key="bullet" class="service-card__bullet">
                <q-icon name="check" size="16px" class="service-card__bullet-icon" />
                <span>{{ bullet }}</span>
              </li>
            </ul>
          </article>
        </div>
      </section>

      <!-- Docker hosting: a product, not a service line — deliberately set apart. -->
      <section
        v-if="hasHosting"
        class="services-hosting"
        aria-labelledby="services-hosting-title"
      >
        <div
          class="services-hosting__top"
          :class="{ 'services-hosting__top--no-art': !hostingImageSrc }"
        >
          <div class="services-hosting__copy">
            <div v-if="hostingEyebrow" class="services-hosting__eyebrow">{{ hostingEyebrow }}</div>
            <h2 v-if="hostingTitle" id="services-hosting-title" class="services-hosting__title">
              {{ hostingTitle }}
            </h2>
            <p v-if="hostingTagline" class="services-hosting__tagline">{{ hostingTagline }}</p>
            <p v-if="hostingBody" class="services-hosting__body">{{ hostingBody }}</p>
          </div>

          <div v-if="hostingImageSrc" class="services-hosting__visual">
            <img
              :src="hostingImageSrc"
              :alt="hostingImageAlt"
              :aria-hidden="hostingImageAlt ? undefined : 'true'"
              class="services-hosting__img"
              loading="lazy"
            />
          </div>
        </div>

        <div v-if="hostingFeatures.length" class="services-hosting__features-block">
          <h3 v-if="hostingFeaturesTitle" class="services-hosting__features-title">
            {{ hostingFeaturesTitle }}
          </h3>
          <ul class="services-hosting__features">
            <li v-for="feature in hostingFeatures" :key="feature.text" class="hosting-feature">
              <q-icon :name="featureIcon(feature)" size="18px" class="hosting-feature__icon" />
              <span>{{ feature.text }}</span>
            </li>
          </ul>
        </div>

        <p v-if="hostingClosingLine" class="services-hosting__closing">
          {{ hostingClosingLine }}
        </p>

        <div v-if="visibleCtaButtons.length" class="services-hosting__actions">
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
            v-bind="button.action === 'tawk' ? {} : linkProps(button.href)"
            class="services-hosting__btn"
            @click="onCtaButton(button)"
          />
        </div>
      </section>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useMeta } from 'quasar';
import { useServicesStore } from 'src/stores/services-store';
import { useFooterStore } from 'src/stores/footer-store';
import { useAuthStore } from 'src/stores/auth-store';
import { openTawkChat } from 'src/utils/openTawkChat';
import { getImageUrl } from 'src/utils/imageUtils';
import SectionHeading from 'components/LandingPage/SectionHeading.vue';

defineOptions({ name: 'ServicesPage' });

const servicesStore = useServicesStore();
const {
  heroEyebrow,
  pageTitle,
  pageTagline,
  pageSubtitle,
  heroImage,
  heroImageAlt,
  servicesTitle,
  servicesSubtitle,
  servicesImage,
  servicesImageAlt,
  services,
  hostingEyebrow,
  hostingTitle,
  hostingTagline,
  hostingBody,
  hostingImage,
  hostingImageAlt,
  hostingFeaturesTitle,
  hostingFeatureIcon,
  hostingFeatures,
  hostingClosingLine,
  hostingCtaButtons,
  seoTitle,
  searchDescription,
  loaded,
} = storeToRefs(servicesStore);

const footerStore = useFooterStore();
const { isAuthenticated } = storeToRefs(useAuthStore());

const heroImageSrc = computed(() => getImageUrl(heroImage.value));
const servicesImageSrc = computed(() => getImageUrl(servicesImage.value));
const hostingImageSrc = computed(() => getImageUrl(hostingImage.value));

/** Everything on this page is CMS-owned, so "no content" means the fetch found none. */
const hasContent = computed(() => Boolean(pageTitle.value || services.value.length));

const hasHosting = computed(() => Boolean(
  hostingTitle.value || hostingBody.value || hostingFeatures.value.length,
));

/** A hosting feature can override the section's icon with its own. */
function featureIcon(feature) {
  return feature.icon || hostingFeatureIcon.value;
}

const BUTTON_COLORS = { primary: 'primary', accent: 'accent', outline: 'grey-4' };

const visibleCtaButtons = computed(() => hostingCtaButtons.value.filter((button) => {
  if (button.audience === 'authenticated') return isAuthenticated.value;
  if (button.audience === 'anonymous') return !isAuthenticated.value;
  return true;
}));

const buttonColor = (button) => BUTTON_COLORS[button.kind] || 'primary';

/** In-app paths stay on the router; anything absolute goes to the browser. */
const linkProps = (href) => (typeof href === 'string' && href.startsWith('/')
  ? { to: href }
  : { href });

function onCtaButton(button) {
  if (button?.action !== 'tawk') return;
  openTawkChat({
    message: button.message,
    chatUrl: footerStore.contact?.chatUrl,
  });
}

useMeta(() => {
  const description = searchDescription.value?.trim();
  const meta = {
    keywords: {
      name: 'keywords',
      content: 'Ruzivoflow services, web development, mobile app development, '
        + 'desktop applications, data analytics, machine learning, DevOps, Docker hosting',
    },
  };
  if (description) {
    meta.description = { name: 'description', content: description };
  }
  return {
    title: seoTitle.value?.trim() || pageTitle.value?.trim() || '',
    meta,
  };
});

onMounted(() => {
  servicesStore.fetchServices();
});
</script>

<style scoped>
.services-page {
  padding: 0;
  color: rgba(255, 255, 255, 0.9);
}

.services-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 16px 56px;
}

.services-unavailable {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  text-align: center;
  padding-top: 80px;
}

.services-unavailable__text {
  margin: 0;
  color: rgba(255, 255, 255, 0.66);
  font-size: 1rem;
}

/* Hero */
.services-hero {
  display: grid;
  grid-template-columns: 1fr;
  gap: 28px;
  align-items: center;
  padding: 36px 0 12px;
}

.services-hero__title {
  margin: 6px 0 0;
  font-weight: 900;
  line-height: 1.1;
  font-size: clamp(2rem, 5vw, 3.1rem);
  background-image: linear-gradient(to bottom, #fff, rgba(255, 255, 255, 0.72));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.services-hero__tagline {
  margin: 14px 0 0;
  font-size: clamp(1.05rem, 2vw, 1.3rem);
  font-weight: 700;
  color: #ffb74d;
}

.services-hero__subtitle {
  margin: 12px 0 0;
  max-width: 60ch;
  font-size: 1.02rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.68);
}

.services-hero__img {
  display: block;
  width: min(460px, 84vw);
  height: auto;
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

/* Service catalogue */
.services-catalog {
  padding: 40px 0 8px;
}

.services-catalog__head {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: center;
}

.services-catalog__art {
  display: block;
  width: min(300px, 70vw);
  height: auto;
  margin: 0 auto;
}

.services-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
}

.service-card {
  display: flex;
  flex-direction: column;
  padding: 22px 20px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.07);
  transition: border-color 200ms ease, background 200ms ease, transform 200ms ease;
}

.service-card:hover {
  border-color: rgba(255, 152, 0, 0.3);
  background: rgba(255, 255, 255, 0.05);
  transform: translateY(-3px);
}

.service-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
}

.service-card__title {
  margin: 16px 0 0;
  font-size: 1.14rem;
  font-weight: 800;
  line-height: 1.3;
  color: rgba(255, 255, 255, 0.94);
}

.service-card__desc {
  margin: 10px 0 0;
  font-size: 0.94rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.64);
}

.service-card__bullets-title {
  margin: 18px 0 0;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.5);
}

.service-card__bullets {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.service-card__bullet {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  font-size: 0.9rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.74);
}

.service-card__bullet-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: #ff9800;
}

/* Docker hosting */
.services-hosting {
  margin-top: 52px;
  padding: 34px 24px;
  border-radius: 22px;
  border: 1px solid rgba(255, 152, 0, 0.32);
  background:
    linear-gradient(160deg, rgba(255, 152, 0, 0.1), rgba(255, 255, 255, 0.03) 60%),
    rgba(255, 255, 255, 0.02);
  box-shadow: 0 22px 60px rgba(255, 152, 0, 0.07);
}

.services-hosting__top {
  display: grid;
  grid-template-columns: 1fr;
  gap: 26px;
  align-items: center;
}

.services-hosting__eyebrow {
  display: inline-block;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ff9800;
  margin-bottom: 10px;
}

.services-hosting__title {
  margin: 0;
  font-weight: 900;
  line-height: 1.15;
  font-size: clamp(1.6rem, 3.6vw, 2.4rem);
  color: rgba(255, 255, 255, 0.96);
}

.services-hosting__tagline {
  margin: 12px 0 0;
  font-size: clamp(1.02rem, 2vw, 1.24rem);
  font-weight: 800;
  color: #ffb74d;
}

.services-hosting__body {
  margin: 14px 0 0;
  max-width: 62ch;
  font-size: 1rem;
  line-height: 1.68;
  color: rgba(255, 255, 255, 0.7);
}

.services-hosting__img {
  display: block;
  width: min(380px, 78vw);
  height: auto;
  margin: 0 auto;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

.services-hosting__features-block {
  margin-top: 30px;
  padding-top: 26px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.services-hosting__features-title {
  margin: 0 0 16px;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.52);
}

.services-hosting__features {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.hosting-feature {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 0.92rem;
  color: rgba(255, 255, 255, 0.82);
}

.hosting-feature__icon {
  flex-shrink: 0;
  color: #ff9800;
}

.services-hosting__closing {
  margin: 26px 0 0;
  font-size: 1.06rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.9);
}

.services-hosting__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}

.services-hosting__btn {
  font-weight: 700;
}

@media (min-width: 700px) {
  .services-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .services-hosting__features {
    grid-template-columns: repeat(2, 1fr);
  }

  .services-hosting {
    padding: 40px 34px;
  }
}

@media (min-width: 1000px) {
  .services-hero {
    grid-template-columns: 1.1fr 0.9fr;
    gap: 40px;
    padding: 52px 0 20px;
  }

  .services-hero--no-art {
    grid-template-columns: 1fr;
  }

  .services-hero__img {
    width: 100%;
    margin: 0;
  }

  .services-catalog__head {
    grid-template-columns: 1.4fr 0.6fr;
  }

  .services-catalog__head--no-art {
    grid-template-columns: 1fr;
  }

  .services-catalog__art {
    width: 100%;
    margin: 0;
  }

  .services-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .services-hosting__top {
    grid-template-columns: 1.15fr 0.85fr;
    gap: 40px;
  }

  .services-hosting__top--no-art {
    grid-template-columns: 1fr;
  }

  .services-hosting__img {
    width: 100%;
    margin: 0;
  }

  .services-hosting__features {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .service-card {
    transition: none;
  }

  .service-card:hover {
    transform: none;
  }
}
</style>
