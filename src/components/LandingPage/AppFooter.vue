<template>
  <q-footer class="app-footer">
    <div class="app-footer__shell">
      <div class="app-footer__grid">
        <section class="app-footer__col" aria-label="Brand">
          <h3 class="app-footer__heading">{{ brand }}</h3>
          <p class="app-footer__muted">
            {{ tagline }}
          </p>
          <div class="app-footer__social" aria-label="Social media">
            <a
              v-for="social in socialLinks"
              :key="social.name"
              v-show="socialIconPaths[social.icon]"
              class="app-footer__social-link"
              :href="social.url"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="social.name"
              :title="social.name"
            >
              <svg
                class="app-footer__social-svg"
                viewBox="0 0 24 24"
                width="16"
                height="16"
                aria-hidden="true"
                fill="currentColor"
              >
                <path :d="socialIconPaths[social.icon]" />
              </svg>
            </a>
          </div>
        </section>

        <section class="app-footer__col" aria-label="Site">
          <h3 class="app-footer__heading">{{ headings.site }}</h3>
          <nav class="app-footer__nav">
            <component
              :is="isInternal(link.href) ? 'router-link' : 'a'"
              v-for="link in siteLinks"
              :key="link.label"
              class="app-footer__link"
              v-bind="linkProps(link.href)"
            >
              {{ link.label }}
            </component>
          </nav>
        </section>

        <section class="app-footer__col" aria-label="Contact">
          <h3 class="app-footer__heading">{{ headings.contact }}</h3>
          <ul class="app-footer__contact">
            <li v-if="contact.email">
              <q-icon name="email" size="16px" aria-hidden="true" />
              <a class="app-footer__link" :href="`mailto:${contact.email}`">
                {{ contact.email }}
              </a>
            </li>
            <li v-if="contact.phone">
              <q-icon name="phone" size="16px" aria-hidden="true" />
              <a class="app-footer__link" :href="contact.phoneHref">
                {{ contact.phone }}
              </a>
            </li>
            <li v-if="contact.address">
              <q-icon name="location_on" size="16px" aria-hidden="true" />
              <a
                class="app-footer__link app-footer__link--maps"
                :href="mapsHref"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ contact.address }}
              </a>
            </li>
            <li v-if="contact.chatUrl">
              <q-icon name="chat_bubble" size="16px" aria-hidden="true" />
              <a
                class="app-footer__link"
                :href="contact.chatUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ contact.chatLabel }}
              </a>
            </li>
          </ul>
        </section>

        <section class="app-footer__col" aria-label="Also from Ruzivoflow">
          <h3 class="app-footer__heading">{{ headings.ecosystem }}</h3>
          <article
            v-for="app in ecosystemApps"
            :key="app.name"
            class="app-footer__app"
          >
            <a
              class="app-footer__app-logo-link"
              :href="app.websiteUrl"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`${app.name} website`"
            >
              <img
                v-if="logoFor(app)"
                class="app-footer__app-logo"
                :src="logoFor(app)"
                :alt="app.name"
                height="28"
              />
              <span v-else>{{ app.name }}</span>
            </a>
            <div v-if="app.platformLabel" class="app-footer__app-platform">
              {{ app.platformLabel }}
            </div>
            <p class="app-footer__muted app-footer__app-desc">
              {{ blurbFor(app) }}
            </p>
            <div class="app-footer__app-actions">
              <a
                v-if="app.websiteUrl"
                class="app-footer__link app-footer__link--accent"
                :href="app.websiteUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ app.websiteLabel || 'Visit site' }}
              </a>
              <span
                v-if="app.websiteUrl && app.playStoreUrl"
                class="app-footer__sep"
                aria-hidden="true"
              >·</span>
              <a
                v-if="app.playStoreUrl"
                class="app-footer__link app-footer__link--accent"
                :href="app.playStoreUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ app.playStoreLabel }}
              </a>
            </div>
          </article>
        </section>
      </div>

      <div class="app-footer__bar">
        <div class="app-footer__copyright">
          {{ copyrightLine }}
        </div>
        <slot name="right" />
      </div>
    </div>
  </q-footer>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useFooterStore } from '../../stores/footer-store';
import { getImageUrl } from '../../utils/imageUtils';

const footerStore = useFooterStore();
const {
  brand,
  tagline,
  headings,
  contact,
  siteLinks,
  socialLinks,
  ecosystemApps,
  copyrightLine,
} = storeToRefs(footerStore);

const mapsHref = computed(() => {
  const fromStore = contact.value?.mapsUrl;
  if (fromStore) return fromStore;
  const query = encodeURIComponent(contact.value?.address || '');
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
});

/** CMS links are stored as in-app paths or full URLs; route the paths. */
const isInternal = (href) => typeof href === 'string' && href.startsWith('/');
const linkProps = (href) => (isInternal(href)
  ? { to: href }
  : { href, target: '_blank', rel: 'noopener noreferrer' });

// Apps added in Wagtail carry a `logo` image; the built-in entry ships a bundled asset.
const logoFor = (app) => getImageUrl(app.logo) || app.logoSrc || '';

const blurbFor = (app) => {
  const parts = [app.tagline, app.description].filter(Boolean).map((part) => part.trim());
  return parts
    .map((part, index) => (index < parts.length - 1 && !part.endsWith('.') ? `${part}.` : part))
    .join(' ');
};

const socialIconPaths = {
  linkedin: [
    'M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1',
    's2.48 1.12 2.48 2.5zM.5 8.5h4V23h-4V8.5zM8.5 8.5h3.8v2h.05',
    'c.53-1 1.82-2.05 3.75-2.05 4.01 0 4.75 2.64 4.75 6.07V23h-4',
    'v-6.6c0-1.57-.03-3.59-2.19-3.59-2.19 0-2.53 1.71-2.53 3.48V23h-4V8.5z',
  ].join(''),
  youtube: [
    'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6',
    'A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8',
    'a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0',
    '2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8z',
    'M9.75 15.5v-7l6.5 3.5-6.5 3.5z',
  ].join(''),
  facebook: [
    'M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h3v7h3v-7h3.1l.9-3',
    'H13v-2c0-.6.4-1 1-1z',
  ].join(''),
  x: [
    'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817',
    'L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231L18.244 2.25z',
    'm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z',
  ].join(''),
  instagram: [
    'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919',
    '.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225',
    '-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012',
    '-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07',
    '-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919',
    '1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072',
    '-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259',
    '.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072',
    '4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98',
    '.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354',
    '-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838',
    'c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759',
    '6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4',
    '0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845',
    'c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645',
    '1.439-1.44s-.644-1.44-1.439-1.44z',
  ].join(' '),
  tiktok: [
    'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17',
    '1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26',
    '-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94',
    '-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19',
    '-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96',
    '1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15',
    '-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24',
    '1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41',
    '-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  ].join(' '),
};
</script>

<style scoped>
.app-footer {
  background: #000000;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  /* Clear Tawk.to bubble (bottom-left) without covering footer content */
  padding:
    28px
    20px
    calc(20px + env(safe-area-inset-bottom, 0px))
    calc(20px + 72px + env(safe-area-inset-left, 0px));
}

.app-footer__shell {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
}

.app-footer__grid {
  display: grid;
  grid-template-columns: 1.2fr 0.9fr 1.2fr 1.3fr;
  gap: 28px 32px;
  align-items: start;
}

.app-footer__heading {
  margin: 0 0 12px;
  color: rgba(255, 255, 255, 0.92);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.25;
}

.app-footer__muted {
  margin: 0;
  color: rgba(255, 255, 255, 0.58);
  font-size: 0.86rem;
  line-height: 1.45;
}

.app-footer__nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-footer__link {
  color: rgba(255, 255, 255, 0.72);
  text-decoration: none;
  font-size: 0.9rem;
  line-height: 1.35;
  transition: color 140ms ease;
}

.app-footer__link:hover,
.app-footer__link:focus-visible {
  color: #ff9800;
}

.app-footer__link--maps {
  cursor: pointer;
  text-decoration: none;
  position: relative;
  z-index: 1;
  pointer-events: auto;
}

.app-footer__link--maps:hover,
.app-footer__link--maps:focus-visible {
  color: #ff9800;
  text-decoration: none;
}

.app-footer__link--accent {
  color: rgba(255, 255, 255, 0.82);
  font-weight: 600;
}

.app-footer__contact {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  position: relative;
  z-index: 1;
}

.app-footer__contact li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: rgba(255, 255, 255, 0.68);
  font-size: 0.88rem;
  line-height: 1.4;
  pointer-events: auto;
}

.app-footer__contact .q-icon {
  margin-top: 2px;
  color: rgba(255, 152, 0, 0.85);
  flex-shrink: 0;
}

.app-footer__social {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.app-footer__social-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.78);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}

.app-footer__social-link:hover,
.app-footer__social-link:focus-visible {
  color: #ff9800;
  background: rgba(255, 152, 0, 0.1);
  border-color: rgba(255, 152, 0, 0.35);
}

.app-footer__app {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-footer__app-logo-link {
  display: inline-flex;
  align-self: flex-start;
  padding: 6px 10px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.12);
  transition: opacity 140ms ease;
}

.app-footer__app-logo-link:hover,
.app-footer__app-logo-link:focus-visible {
  opacity: 0.9;
}

.app-footer__app-logo {
  display: block;
  height: 28px;
  width: auto;
  max-width: 120px;
  object-fit: contain;
}

.app-footer__app-platform {
  color: rgba(255, 255, 255, 0.5);
  font-size: 0.75rem;
}

.app-footer__app-desc {
  max-width: 280px;
}

.app-footer__app-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 0.86rem;
}

.app-footer__sep {
  opacity: 0.4;
  user-select: none;
}

.app-footer__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.app-footer__copyright {
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.84rem;
  letter-spacing: 0.15px;
}

@media (max-width: 980px) {
  .app-footer__grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 600px) {
  .app-footer {
    padding:
      22px
      16px
      calc(18px + env(safe-area-inset-bottom, 0px))
      calc(16px + 68px + env(safe-area-inset-left, 0px));
  }

  .app-footer__grid {
    grid-template-columns: 1fr;
    gap: 22px;
  }

  .app-footer__app-desc {
    max-width: none;
  }

  .app-footer__bar {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
