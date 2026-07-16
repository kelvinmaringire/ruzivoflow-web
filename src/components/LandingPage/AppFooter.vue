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
          <h3 class="app-footer__heading">Site</h3>
          <nav class="app-footer__nav">
            <router-link
              v-for="link in siteLinks"
              :key="link.label"
              class="app-footer__link"
              :to="link.to"
            >
              {{ link.label }}
            </router-link>
          </nav>
        </section>

        <section class="app-footer__col" aria-label="Contact">
          <h3 class="app-footer__heading">Contact</h3>
          <ul class="app-footer__contact">
            <li>
              <q-icon name="email" size="16px" aria-hidden="true" />
              <a class="app-footer__link" :href="`mailto:${contact.email}`">
                {{ contact.email }}
              </a>
            </li>
            <li>
              <q-icon name="phone" size="16px" aria-hidden="true" />
              <a class="app-footer__link" :href="contact.phoneHref">
                {{ contact.phone }}
              </a>
            </li>
            <li>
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
            <li>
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
          <h3 class="app-footer__heading">Also from us</h3>
          <article
            v-for="app in ecosystemApps"
            :key="app.id"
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
                v-if="app.id === 'ita-plan'"
                class="app-footer__app-logo"
                :src="itaPlanLogo"
                :alt="app.name"
                height="28"
              />
            </a>
            <div class="app-footer__app-platform">{{ app.platformLabel }}</div>
            <p class="app-footer__muted app-footer__app-desc">
              {{ app.tagline }}. {{ app.description }}
            </p>
            <div class="app-footer__app-actions">
              <a
                class="app-footer__link app-footer__link--accent"
                :href="app.websiteUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                Visit site
              </a>
              <span class="app-footer__sep" aria-hidden="true">·</span>
              <a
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
import itaPlanLogo from '../../assets/itaplan_logo.png';

const footerStore = useFooterStore();
const {
  brand,
  tagline,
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
