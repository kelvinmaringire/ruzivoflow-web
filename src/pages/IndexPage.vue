<template>
  <q-page id="hero" class="landing-page">
    <section
      v-if="isOffline"
      class="offline-landing"
    >
      <div class="offline-landing__card">
        <div class="offline-landing__icon-wrap">
          <q-icon
            name="cloud_off"
            size="3.5rem"
            color="orange-5"
          />
        </div>

        <h1 class="offline-landing__title">
          You're offline
        </h1>

        <p class="offline-landing__lead">
          We couldn't reach the Ruzivoflow server, so the homepage content
          isn't available right now. Check your internet connection or try
          again in a moment.
        </p>

        <p
          v-if="offlineDetail"
          class="offline-landing__detail"
        >
          {{ offlineDetail }}
        </p>

        <div class="offline-landing__actions">
          <q-btn
            unelevated
            rounded
            color="primary"
            icon="refresh"
            label="Try again"
            :loading="retrying"
            @click="retryLoad"
          />
          <q-btn
            flat
            rounded
            color="grey-4"
            icon="mail"
            label="Email us"
            href="mailto:ruzivoflow@gmail.com"
          />
        </div>

        <div class="offline-landing__contact">
          <div class="text-overline text-grey-5 q-mb-sm">
            Contact
          </div>
          <div class="offline-landing__contact-row">
            <q-icon
              name="email"
              color="cyan-4"
              size="sm"
            />
            <a href="mailto:ruzivoflow@gmail.com">ruzivoflow@gmail.com</a>
          </div>
          <div class="offline-landing__contact-row">
            <q-icon
              name="phone"
              color="green-5"
              size="sm"
            />
            <a href="tel:+27658261000">065 826 1000</a>
          </div>
          <div class="offline-landing__contact-row">
            <q-icon
              name="location_on"
              color="orange-5"
              size="sm"
            />
            <span>Beach Club, Hermanus, Western Cape, South Africa</span>
          </div>
        </div>
      </div>
    </section>

    <template v-else>
      <HeroComponent />
      <PainPointsSection />
      <AudienceSection />
      <CapabilitiesSection />
      <HowItWorksSection />
      <ShowcaseSection />
      <AiSection />
      <PopularNodesSection />
      <DownloadSection />
    </template>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useMeta, useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from 'src/stores/homepage-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';

import HeroComponent from 'components/LandingPage/HeroComponent.vue';
import PainPointsSection from 'components/LandingPage/PainPointsSection.vue';
import AudienceSection from 'components/LandingPage/AudienceSection.vue';
import CapabilitiesSection from 'components/LandingPage/CapabilitiesSection.vue';
import HowItWorksSection from 'components/LandingPage/HowItWorksSection.vue';
import ShowcaseSection from 'components/LandingPage/ShowcaseSection.vue';
import AiSection from 'components/LandingPage/AiSection.vue';
import PopularNodesSection from 'components/LandingPage/PopularNodesSection.vue';
import DownloadSection from 'components/LandingPage/DownloadSection.vue';

defineOptions({
  name: 'IndexPage',
});

const $q = useQuasar();
const homePageStore = useHomePageStore();
const { homepage, isOffline, loadError } = storeToRefs(homePageStore);

const retrying = ref(false);

const offlineDetail = computed(() => {
  const message = extractErrorMessage(loadError.value);
  if (!message || message === 'Network Error') {
    return 'Network Error — the API may be down or unreachable.';
  }
  return message;
});

// Title and description come from the page's Promote tab in the Wagtail admin,
// falling back to the page's own title there rather than to bundled copy.
const metaTitle = computed(
  () => homepage.value?.meta?.seo_title?.trim() || homepage.value?.title?.trim() || '',
);
const metaDescription = computed(
  () => homepage.value?.meta?.search_description?.trim() || '',
);

useMeta(() => {
  const meta = {
    keywords: {
      name: 'keywords',
      content: 'business data automation, automate Excel reports, spreadsheet automation, no-code data workflows, automated reporting, recurring reports, data cleaning, report scheduling',
    },
  };

  if (metaDescription.value) {
    meta.description = { name: 'description', content: metaDescription.value };
  }

  return { title: metaTitle.value, meta };
});

async function retryLoad() {
  retrying.value = true;
  try {
    await homePageStore.fetchHomePageData();
    $q.notify({
      type: 'positive',
      message: 'Connected — welcome back.',
      position: 'top',
    });
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: 'Still unable to reach the server.',
      caption: extractErrorMessage(err) || undefined,
      position: 'top',
      timeout: 6000,
    });
  } finally {
    retrying.value = false;
  }
}
</script>

<style scoped>
.landing-page {
  background: transparent;
  scroll-margin-top: 72px;
}

.offline-landing {
  min-height: calc(100vh - 64px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
}

.offline-landing__card {
  width: 100%;
  max-width: 640px;
  text-align: center;
  padding: 40px 32px;
  border-radius: 20px;
  background:
    radial-gradient(720px 360px at 10% 0%, rgba(255, 152, 0, 0.12), transparent 58%),
    radial-gradient(560px 320px at 90% 10%, rgba(0, 188, 212, 0.1), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.offline-landing__icon-wrap {
  margin-bottom: 20px;
}

.offline-landing__title {
  margin: 0 0 12px;
  font-size: clamp(1.75rem, 4vw, 2.25rem);
  font-weight: 700;
  background-image: linear-gradient(to bottom, #ff9800, #e3dcd3);
  color: transparent;
  background-clip: text;
  -webkit-background-clip: text;
}

.offline-landing__lead {
  margin: 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 1rem;
  line-height: 1.55;
  max-width: 480px;
  margin-inline: auto;
}

.offline-landing__detail {
  margin: 14px 0 0;
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.875rem;
}

.offline-landing__actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 28px;
}

.offline-landing__contact {
  text-align: left;
  padding-top: 24px;
  margin-top: 32px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.offline-landing__contact-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  color: rgba(255, 255, 255, 0.82);
  font-size: 0.95rem;
}

.offline-landing__contact-row a {
  color: rgba(255, 255, 255, 0.9);
  text-decoration: none;
}

.offline-landing__contact-row a:hover {
  text-decoration: underline;
}
</style>
