<template>
  <!--
    Rendered only once an editor has picked an installer (or set a fallback URL) —
    a download section with nothing to download would just be a dead button.
  -->
  <section
    v-if="section && downloadUrl"
    id="desktop-app"
    class="download lp-section"
    :class="{ 'download--flush': flush }"
  >
    <div :class="flush ? '' : 'lp-wrap'">
      <SectionHeading
        :eyebrow="section.eyebrow"
        :title="section.title"
        :subtitle="section.subtitle"
      />

      <div
        class="download__panel"
        :class="{ 'download__panel--with-art': artSrc }"
        v-reveal
      >
        <div class="download__main">
          <div class="download__cta">
            <div class="download__platform">
              <q-icon name="desktop_windows" size="22px" />
              <span>Windows 10 &amp; 11 · 64-bit</span>
            </div>

            <q-btn
              unelevated
              rounded
              no-caps
              size="lg"
              color="primary"
              class="download__btn"
              :icon="section.buttonIcon || 'download'"
              :label="section.buttonLabel || 'Download for Windows'"
              :href="downloadUrl"
              download
            />

            <!-- Exact file, size and version so nobody has to guess what they clicked. -->
            <p v-if="fileMeta" class="download__meta">{{ fileMeta }}</p>

            <q-btn
              v-if="section.docsHref && section.docsLabel"
              flat
              rounded
              no-caps
              color="grey-4"
              class="download__docs"
              icon="menu_book"
              :label="section.docsLabel"
              v-bind="docsLinkProps"
            />
          </div>

          <div class="download__details">
            <div v-if="section.requirements?.length" class="download__requirements">
              <div class="download__requirements-title">What you need</div>
              <ul class="download__list">
                <li v-for="line in section.requirements" :key="line">
                  <q-icon name="check_circle" size="16px" />
                  <span>{{ line }}</span>
                </li>
              </ul>
            </div>

            <p v-if="section.note" class="download__note">
              <q-icon name="shield" size="16px" />
              <span>{{ section.note }}</span>
            </p>
          </div>
        </div>

        <!-- Decorative section artwork, same treatment as the other sections. -->
        <img
          v-if="artSrc"
          :src="artSrc"
          alt=""
          aria-hidden="true"
          class="download__art"
          loading="lazy"
        />
      </div>

      <div v-if="section.items?.length" class="download__grid">
        <article
          v-for="(item, index) in section.items"
          :key="item.title"
          class="download__card"
          v-reveal="{ delay: index * 70 }"
        >
          <div class="download__icon">
            <q-icon :name="item.icon" size="26px" />
          </div>
          <h3 class="download__card-title">{{ item.title }}</h3>
          <p class="download__card-desc">{{ item.description }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { getFileUrl, getImageUrl } from '../../utils/imageUtils';
import SectionHeading from './SectionHeading.vue';

defineOptions({ name: 'DownloadSection' });

defineProps({
  /**
   * Drop the landing-page gutter and max-width when the section sits inside a
   * page that already provides them (the pricing page), so it lines up with
   * the content above it instead of being inset by another 16px a side.
   */
  flush: { type: Boolean, default: false },
});

const homePageStore = useHomePageStore();
const { downloadSection: section } = storeToRefs(homePageStore);

// Wagtail serves the document with `Content-Disposition: attachment`, so the
// browser saves the installer rather than navigating to it.
const downloadUrl = computed(() => getFileUrl(section.value?.downloadUrl));

// Artwork is optional: the section shows one only once an editor picks it.
const artSrc = computed(() => getImageUrl(section.value?.image));

/** e.g. "Ruzivoflow_Setup_0.0.1.exe · 117.3 MB · Version 0.0.1 · 3 Aug 2026" */
const fileMeta = computed(() => {
  const s = section.value;
  if (!s) return '';

  const released = s.releasedOn
    ? new Date(s.releasedOn).toLocaleDateString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric',
    })
    : '';

  return [
    s.installer?.filename,
    s.installer?.sizeLabel,
    s.version ? `Version ${s.version}` : '',
    released,
  ].filter(Boolean).join(' · ');
});

// In-app paths go through the router; a full URL stays a plain link.
const docsLinkProps = computed(() => {
  const href = section.value?.docsHref || '';
  return /^https?:\/\//i.test(href) ? { href, target: '_blank', rel: 'noopener' } : { to: href };
});
</script>

<style scoped>
.download--flush {
  padding: 32px 0 8px;
}

.download__panel {
  display: grid;
  grid-template-columns: 1fr;
  gap: 28px;
  padding: 30px 24px;
  border-radius: 20px;
  background:
    radial-gradient(700px 320px at 12% 0%, rgba(255, 152, 0, 0.10), transparent 60%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.download__main {
  display: grid;
  gap: 28px;
}

.download__art {
  width: min(320px, 74vw);
  margin: 0 auto;
  display: block;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.35));
}

.download__cta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.download__platform {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.82);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.download__btn {
  padding-inline: 26px;
  font-weight: 800;
  box-shadow: 0 14px 30px rgba(255, 152, 0, 0.22);
}

.download__meta {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.55);
}

.download__docs {
  margin-left: -8px;
}

.download__details {
  display: grid;
  gap: 18px;
  align-content: start;
}

.download__requirements-title {
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #ff9800;
  margin-bottom: 10px;
}

.download__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 9px;
}

.download__list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 0.92rem;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.72);
}

.download__list .q-icon {
  color: #00bcd4;
  margin-top: 3px;
  flex-shrink: 0;
}

.download__note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 0.85rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.68);
  background: rgba(255, 152, 0, 0.08);
  border: 1px solid rgba(255, 152, 0, 0.22);
}

.download__note .q-icon {
  color: #ff9800;
  margin-top: 2px;
  flex-shrink: 0;
}

.download__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
  margin-top: 22px;
}

.download__card {
  padding: 24px 20px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: transform 220ms ease, border-color 220ms ease, background 220ms ease;
}

.download__card:hover {
  transform: translateY(-6px);
  border-color: rgba(255, 152, 0, 0.35);
  background: rgba(255, 255, 255, 0.06);
}

.download__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  color: #ff9800;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.25);
  margin-bottom: 14px;
}

.download__card-title {
  margin: 0 0 8px;
  font-size: 1.05rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.94);
}

.download__card-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.62);
}

@media (min-width: 700px) {
  .download__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 900px) {
  .download__panel {
    align-items: center;
    padding: 34px 32px;
  }

  /* Without artwork the panel itself splits into CTA | details. With it, the
     panel splits into content | artwork and the CTA and details stack inside
     the narrower content column. */
  .download__panel:not(.download__panel--with-art) .download__main {
    grid-template-columns: 0.95fr 1.05fr;
    align-items: center;
  }

  .download__panel--with-art {
    grid-template-columns: 1.15fr 0.85fr;
  }

  .download__art {
    width: 100%;
    margin: 0;
  }

  .download__grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
