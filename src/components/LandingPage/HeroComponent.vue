<template>
  <section class="hero" id="hero-section" v-if="homepage">
    <div class="hero__wrap">
      <div class="hero__grid">
        <div class="hero__copy">

          <h1 class="hero__title">
            {{ homepage.heroTitle }}
          </h1>

          <p v-if="hasTagline" class="hero__tagline">
            {{ homepage.heroTagline }}
          </p>

          <div
            class="hero__subtitle"
            :class="{ 'hero__subtitle--after-tagline': hasTagline }"
            v-html="homepage.heroSubtitle"
          />

          <div class="hero__ctaRow">
            <q-btn
              rounded
              outline
              glossy
              color="primary"
              class="hero__cta hero__cta--primary"
              :label="outlineButtonLabel"
              :icon-right="homepage.heroOutlineButtonIcon || undefined"
              v-bind="outlineButtonLink"
            />
            <q-btn
              rounded
              flat
              color="grey-3"
              :icon-right="flatButtonIcon"
              class="hero__cta hero__cta--secondary"
              :label="flatButtonLabel"
              v-bind="flatButtonLink"
            />
          </div>
        </div>

        <div class="hero__visual">
          <q-img
            v-if="homepage.heroImage && homepage.heroImage.image"
            :src="getImageUrl(homepage.heroImage)"
            :alt="homepage.heroImage.name"
            class="hero__img hero__img--bounce"
            fit="contain"
            loading="eager"
            @error="handleImageError"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { useAuthStore } from '../../stores/auth-store';
import { getImageUrl } from '../../utils/imageUtils';

defineOptions({ name: 'HeroComponent' });

const DEFAULT_OUTLINE_LABEL = 'Try Ruzivoflow';
const DEFAULT_GUEST_HREF = '/auth/login';
const DEFAULT_AUTHENTICATED_HREF = '/dashboard/editor';
const DEFAULT_FLAT_LABEL = 'Read the Docs';
const DEFAULT_FLAT_ICON = 'arrow_forward';
const DEFAULT_DOCS_HREF = '/documentation#getting-started/introduction';

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);
const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

const hasTagline = computed(() => {
  const text = homepage.value?.heroTagline;
  return typeof text === 'string' && text.trim().length > 0;
});

const text = (value, fallback) => (typeof value === 'string' && value.trim() ? value.trim() : fallback);

/** In-app paths stay on the router; anything absolute is handed to the browser. */
const linkProps = (href) => (href.startsWith('/') ? { to: href } : { href });

const outlineButtonLabel = computed(
  () => text(homepage.value?.heroOutlineButtonTitle, DEFAULT_OUTLINE_LABEL),
);

// Signed-in visitors have nothing to log into, so the primary CTA sends them
// straight to the editor instead of the login page.
const outlineButtonLink = computed(() => (isAuthenticated.value
  ? linkProps(text(homepage.value?.heroOutlineButtonAuthenticatedHref, DEFAULT_AUTHENTICATED_HREF))
  : linkProps(text(homepage.value?.heroOutlineButtonHref, DEFAULT_GUEST_HREF))));

const flatButtonLabel = computed(
  () => text(homepage.value?.heroFlatButtonTitle, DEFAULT_FLAT_LABEL),
);

// An icon the editor cleared stays cleared; only a payload without the field at
// all falls back to the default.
const flatButtonIcon = computed(() => {
  const icon = homepage.value?.heroFlatButtonIcon;
  return icon === undefined ? DEFAULT_FLAT_ICON : icon || undefined;
});

const flatButtonLink = computed(
  () => linkProps(text(homepage.value?.heroFlatButtonHref, DEFAULT_DOCS_HREF)),
);

const handleImageError = (event) => {
  event.target.style.display = 'none';
};
</script>

<style scoped>
.hero {
  background: transparent;
  color: rgba(255, 255, 255, 0.9);
  padding: 56px 16px;
}

.hero__wrap {
  max-width: 1200px;
  margin: 0 auto;
}

.hero__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 28px;
  align-items: center;
}

.hero__copy {
  max-width: 640px;
  margin: 0;
  text-align: left;
}

.hero__title {
  margin: 12px 0 0;
  font-weight: 950;
  letter-spacing: 0.2px;
  line-height: 1.05;
  font-size: clamp(2rem, 5.2vw, 3.5rem);
  background-image: linear-gradient(to bottom, #FF9800, rgba(255, 255, 255, 0.88));
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.hero__tagline {
  margin: 14px 0 0;
  max-width: 38em;
  font-size: clamp(1rem, 2.1vw, 1.3rem);
  font-weight: 700;
  line-height: 1.45;
  letter-spacing: 0.02em;
  color: rgba(255, 255, 255, 0.9);
}

.hero__subtitle {
  margin-top: 18px;
  font-size: 1.05rem;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.72);
}

.hero__subtitle--after-tagline {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.hero__ctaRow {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.hero__cta {
  text-transform: none;
  font-weight: 850;
  letter-spacing: 0.2px;
  padding: 10px 14px;
}

.hero__cta--primary {
  box-shadow: 0 12px 28px rgba(255, 152, 0, 0.18);
}

.hero__cta--secondary {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
}

.hero__visual {
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero__img {
  width: min(520px, 92vw);
}

.hero__img--bounce {
  animation: up-down 2.2s ease-in-out infinite alternate-reverse both;
  will-change: transform;
}

@keyframes up-down {
  0% {
    transform: translateY(8px);
  }
  100% {
    transform: translateY(-8px);
  }
}

@media (min-width: 900px) {
  .hero {
    padding: 76px 18px;
  }

  .hero__grid {
    grid-template-columns: 1.1fr 0.9fr;
    gap: 36px;
  }

  .hero__ctaRow {
    flex-direction: row;
    align-items: center;
    gap: 12px;
  }

  .hero__cta {
    padding: 10px 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero__img--bounce {
    animation: none;
  }
}
</style>
