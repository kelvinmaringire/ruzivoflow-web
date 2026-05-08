<template>
  <section id="portfolio" class="q-pa-xl">
    <div class="text-center q-mb-xl">
      <h2 class="section-title text-h4 text-weight-bold q-mb-md">
        {{ portfolioTitle }}
      </h2>
      <p class="section-subtitle text-grey-7">{{ portfolioSubtitle }}</p>
    </div>

    <div
      class="row q-col-gutter-lg justify-center"
      v-if="portfolioItems.length"
    >
      <div
        class="col-12 col-sm-6 col-lg-4"
        v-for="(project, index) in portfolioItems"
        :key="projectKey(project, index)"
      >
        <q-card class="portfolio-card full-height flat bordered">
          <q-card-section class="q-pb-sm">
            <div class="portfolio-logo-top flex flex-center">
              <q-img
                v-if="logoSrc(project)"
                :src="logoSrc(project)"
                :alt="logoAlt(project)"
                fit="contain"
                class="portfolio-logo-img portfolio-logo-badge"
                @error="handleImageError"
                spinner-color="primary"
                no-native-menu
              />
              <div
                v-else
                class="
                  portfolio-logo-placeholder
                  portfolio-logo-badge
                  text-caption text-grey-6 flex flex-center
                "
              >
                No logo
              </div>
            </div>

            <div class="q-mt-md">
              <div class="row items-center no-wrap q-mb-xs">
                <div class="text-h6 text-weight-bold ellipsis">{{ project?.name }}</div>
                <q-space />
                <q-badge
                  v-if="hasYear(project)"
                  color="grey-7"
                  outline
                >
                  {{ project.year }}
                </q-badge>
              </div>
              <q-item-label caption v-if="showClientSubtitle(project)">
                {{ project?.client }}
              </q-item-label>

              <div class="q-mt-sm q-gutter-xs">
                <span
                  v-if="platformTokens(project).length"
                  class="text-caption text-grey-7 q-mr-xs"
                >
                  Available on:
                </span>
                <q-chip
                  v-for="(p, pIndex) in platformTokens(project)"
                  :key="pIndex"
                  dense
                  outline
                  square
                  :color="p.color"
                  :icon="p.icon"
                >
                  {{ p.label }}
                </q-chip>
              </div>
            </div>
          </q-card-section>

          <q-separator />

          <q-card-section class="q-pt-md q-pb-none">
            <div
              class="text-body2 portfolio-description rich-text-on-card"
              v-html="project?.description || ''"
            />
          </q-card-section>

          <q-card-section v-if="project?.features?.length">
            <div class="q-gutter-xs">
              <q-chip
                v-for="(feat, featIndex) in project.features"
                :key="featIndex"
                dense
                outline
                color="info"
                text-color="white"
              >
                {{ feat }}
              </q-chip>
            </div>
          </q-card-section>

          <q-card-actions
            align="stretch"
            class="portfolio-actions row items-center justify-center q-gutter-sm q-pa-md"
          >
            <q-btn
              v-if="project?.website_url"
              color="blue-8"
              icon="open_in_new"
              label="Visit website"
              :href="project.website_url"
              target="_blank"
              rel="noopener noreferrer"
              size="md"
              flat
              no-caps
            />
            <q-btn
              v-if="project?.play_store_url"
              color="green-8"
              icon="android"
              label="Get it on Google Play"
              :href="project.play_store_url"
              target="_blank"
              rel="noopener noreferrer"
              size="md"
              flat
              no-caps
            />
            <q-btn
              v-if="downloadInfo(project)"
              :color="downloadInfo(project).color"
              icon="download"
              :label="downloadInfo(project).label"
              :href="downloadInfo(project).url"
              target="_blank"
              rel="noopener noreferrer"
              size="md"
              flat
              no-caps
              download
            />
          </q-card-actions>
        </q-card>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { getImageUrl } from '../../utils/imageUtils';

defineOptions({
  name: 'PortfolioComponent',
});

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);

const homepagePayload = computed(() => (Array.isArray(homepage.value) ? {} : homepage.value));

const portfolioTitle = computed(() => homepagePayload.value?.portfolio_title ?? '');
const portfolioSubtitle = computed(() => homepagePayload.value?.portfolio_subtitle ?? '');

const portfolioItems = computed(() => {
  const items = homepagePayload.value?.portfolio_items;
  return Array.isArray(items) ? items : [];
});

function projectKey(project, index) {
  return project?.id ?? `${project?.name}-${index}`;
}

function logoSrc(project) {
  if (!project?.client_logo) return '';
  const url = getImageUrl(project.client_logo);
  return typeof url === 'string' ? url : '';
}

function logoAlt(project) {
  return project?.client_logo?.name || project?.name || 'product logo';
}

function platformIcon(label) {
  const s = String(label || '').trim().toLowerCase();
  if (!s) return 'devices';
  if (s.includes('android')) return 'android';
  if (s.includes('ios') || s.includes('iphone') || s.includes('ipad')) return 'apple';
  if (s.includes('desktop') || s.includes('windows') || s.includes('mac') || s.includes('linux')) {
    return 'desktop_windows';
  }
  if (s.includes('website') || s.includes('web')) return 'public';
  return 'devices';
}

function platformColor(label) {
  const s = String(label || '').trim().toLowerCase();
  if (!s) return 'orange-7';
  if (s.includes('android')) return 'green-8'; // Android-ish
  if (s.includes('website') || s.includes('web')) return 'blue-8'; // Web
  if (s.includes('desktop') || s.includes('windows') || s.includes('mac') || s.includes('linux')) {
    return 'teal-8'; // Desktop/dark
  }
  return 'orange-7';
}

function platformTokens(project) {
  const raw = project?.platform;
  if (!raw) return [];
  return String(raw)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((label) => {
      const s = label.toLowerCase();
      const normalizedLabel = s.includes('android')
        ? 'Android App'
        : (s.includes('website') || s.includes('web'))
          ? 'Web App'
          : (s.includes('desktop') || s.includes('windows') || s.includes('mac') || s.includes('linux'))
            ? 'Desktop App'
            : label;

      return {
        label: normalizedLabel,
        icon: platformIcon(label),
        color: platformColor(label),
      };
    });
}

function showClientSubtitle(project) {
  const name = project?.name?.trim();
  const client = project?.client?.trim();
  if (!client || !name) return false;
  return client.toLowerCase() !== name.toLowerCase();
}

function fileExt(url) {
  const s = String(url || '').toLowerCase();
  const clean = s.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1) : '';
}

function downloadColor(url) {
  const ext = fileExt(url);
  if (ext === 'apk') return 'green-8';
  // Match Desktop App platform chip (platformColor for desktop/windows)
  if (ext === 'exe') return 'teal-8';
  return 'grey-8';
}

function downloadLabel(url) {
  const ext = fileExt(url);
  if (ext === 'apk') return 'Download app';
  if (ext === 'exe') return 'Download for Windows';
  return 'Download';
}

function downloadInfo(project) {
  const url = project?.file?.url || project?.download_path;
  if (!url) return null;

  const resolved = getImageUrl(url);
  if (!resolved) return null;

  const label = downloadLabel(resolved);

  return {
    url: resolved,
    label,
    color: downloadColor(resolved),
  };
}

function hasYear(project) {
  const year = project?.year;
  if (year === undefined || year === null) return false;
  if (typeof year === 'string') return year.trim() !== '';
  return true;
}

const handleImageError = () => {};
</script>

<style scoped>
.section-title {
  position: relative;
  display: inline-block;
}

.section-title::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 80px;
  height: 3px;
  background: linear-gradient(to right, #ff9800, #ffc107);
}

.portfolio-card.full-height {
  height: 100%;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease;
}

.portfolio-actions {
  margin-top: auto;
  min-height: 56px;
  flex-wrap: wrap;
}

.portfolio-card.full-height :deep(.q-card__section:first-child) {
  border-top-left-radius: 18px;
  border-top-right-radius: 18px;
}

.portfolio-card.full-height :deep(.q-card__actions:last-child) {
  border-bottom-left-radius: 18px;
  border-bottom-right-radius: 18px;
}

.portfolio-card.full-height:hover {
  transform: translateY(-4px);
  box-shadow:
    0 10px 24px rgb(0 0 0 / 12%);
}

.portfolio-logo-img,
.portfolio-logo-placeholder {
  width: 220px;
  height: 72px;
}

.portfolio-logo-badge {
  background: #f8f8ff; /* ghostwhite */
  border-radius: 14px;
  padding: 8px;
  border: 1px solid rgba(0 0 0 / 8%);
}

.portfolio-logo-top {
  min-height: 88px;
}

.portfolio-logo-top :deep(img) {
  object-fit: contain;
}

.portfolio-logo-placeholder {
  border-radius: 8px;
  border: 1px dashed currentColor;
  opacity: 0.85;
}

/* Allow HTML snippets from CMS to breathe */
.portfolio-description.rich-text-on-card :deep(p) {
  margin: 0 0 0.5rem;
}
.portfolio-description.rich-text-on-card :deep(p:last-child) {
  margin-bottom: 0;
}

@media (max-width: 600px) {
  .section-title {
    font-size: 45px;
  }
}

.body--dark .portfolio-logo-placeholder {
  border-color: rgba(255 255 255 / 35%);
}

.body--dark .portfolio-card.full-height:hover {
  box-shadow:
    0 10px 26px rgb(0 0 0 / 45%);
}
</style>
