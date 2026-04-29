<template>
  <section
    v-if="homepagePayload.try_editor_title"
    id="try"
    class="try-section q-pa-md q-pa-md-lg"
  >
    <div class="try-section__intro q-mb-xl">
      <div class="text-center q-mb-md">
        <h2 class="section-title text-h4 text-weight-bold q-mb-md">
          {{ homepagePayload.try_editor_title }}
        </h2>
      </div>
      <p class="section-subtitle text-body1 q-mb-md">
        {{ homepagePayload.try_editor_subtitle }}
      </p>
      <p
        v-if="homepagePayload.try_editor_description"
        class="section-description text-body1 text-grey-5"
      >
        {{ homepagePayload.try_editor_description }}
      </p>
    </div>

    <div class="row justify-center q-col-gutter-md q-mb-xl">
      <div class="col-12 col-md-10 col-lg-8">
        <q-card flat bordered class="try-demo-card">
          <q-card-section class="try-demo-card__body">
            <div class="try-demo-card__head row no-wrap items-center q-mb-md">
              <div class="try-demo-card__icon flex flex-center">
                <q-icon name="vpn_key" size="28px" color="orange" />
              </div>
              <div class="q-ml-md">
                <div class="text-subtitle1 text-weight-bold text-white">
                  Demo account
                </div>
              </div>
            </div>

            <div class="try-cred-grid q-mb-lg">
              <div
                v-if="homepagePayload.try_editor_username"
                class="try-cred-block"
              >
                <div class="try-cred-label text-caption text-grey-6 text-uppercase">
                  Username
                </div>
                <div class="try-cred-row row no-wrap items-center q-mt-xs">
                  <code class="try-cred-value col ellipsis text-body2 text-weight-medium">
                    {{ homepagePayload.try_editor_username }}
                  </code>
                  <q-btn
                    flat
                    dense
                    round
                    icon="content_copy"
                    color="grey-5"
                    class="try-cred-copy"
                    aria-label="Copy username"
                    @click="copyToClipboard('Username', homepagePayload.try_editor_username)"
                  />
                </div>
              </div>
              <div
                v-if="homepagePayload.try_editor_password"
                class="try-cred-block q-mt-md"
              >
                <div class="try-cred-label text-caption text-grey-6 text-uppercase">
                  Password
                </div>
                <div class="try-cred-row row no-wrap items-center q-mt-xs">
                  <code class="try-cred-value col ellipsis text-body2 text-weight-medium">
                    {{ homepagePayload.try_editor_password }}
                  </code>
                  <q-btn
                    flat
                    dense
                    round
                    icon="content_copy"
                    color="grey-5"
                    class="try-cred-copy"
                    aria-label="Copy password"
                    @click="copyToClipboard('Password', homepagePayload.try_editor_password)"
                  />
                </div>
              </div>
            </div>

            <q-btn
              v-if="!isAuthenticated"
              color="positive"
              label="Log in to demo account"
              icon="login"
              unelevated
              no-caps
              rounded
              class="try-primary-btn full-width"
              :to="{ name: 'login' }"
            />
            <q-btn
              v-else
              outline
              color="orange"
              label="Open demo workspace"
              icon="account_tree"
              no-caps
              rounded
              class="try-primary-btn full-width"
              :to="{ name: 'workflows' }"
            />

            <q-separator v-if="homepagePayload.try_editor_subtitle_box" class="q-my-md try-sep" />
            <p
              v-if="homepagePayload.try_editor_subtitle_box"
              class="text-caption text-grey-6 q-mb-none try-footnote"
            >
              {{ homepagePayload.try_editor_subtitle_box }}
            </p>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <div
      v-if="!isAuthenticated && homepagePayload.try_editor_subtitle_signup"
      class="row justify-center"
    >
      <div class="col-12 col-md-10 col-lg-8">
        <q-card flat bordered class="try-signup-card">
          <q-card-section class="try-signup-card__body">
            <div class="row items-center justify-center no-wrap q-mb-sm">
              <q-icon name="auto_awesome" color="orange" size="sm" class="q-mr-sm" />
              <h3 class="text-h6 text-weight-bold text-white q-ma-none">
                Create your own account
              </h3>
            </div>
            <p class="text-body2 text-grey-5 q-mb-md try-signup-copy">
              {{ homepagePayload.try_editor_subtitle_signup }}
            </p>
            <q-btn
              color="orange"
              text-color="dark"
              label="Sign up"
              icon="person_add"
              unelevated
              no-caps
              rounded
              class="try-signup-btn full-width"
              :to="{ name: 'register' }"
            />
          </q-card-section>
        </q-card>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useHomePageStore } from '../../stores/homepage-store';
import { useAuthStore } from '../../stores/auth-store';

defineOptions({
  name: 'TryEditorComponent',
});

const $q = useQuasar();
const authStore = useAuthStore();
const { isAuthenticated } = storeToRefs(authStore);

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);

const homepagePayload = computed(() => {
  const h = homepage.value;
  if (Array.isArray(h) || h == null) return {};
  return h;
});

function copyToClipboard(label, value) {
  if (value == null || value === '') return;
  const text = String(value);
  const done = () => {
    $q.notify({
      message: `${label} copied`,
      color: 'positive',
      textColor: 'white',
      icon: 'check',
      timeout: 1600,
      position: 'bottom',
    });
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {
      $q.notify({
        message: 'Could not copy',
        color: 'negative',
        timeout: 1600,
        position: 'bottom',
      });
    });
  }
}
</script>

<style scoped>
.try-section {
  color: rgba(255, 255, 255, 0.88);
}

.try-section__intro {
  max-width: 800px;
  margin-left: auto;
  margin-right: auto;
}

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

.section-subtitle {
  text-align: left;
  width: 100%;
  color: rgba(255, 255, 255, 0.72);
}

@media (min-width: 600px) {
  .section-subtitle {
    text-align: center;
  }
}

.section-description {
  text-align: left;
  width: 100%;
  line-height: 1.65;
}

@media (min-width: 600px) {
  .section-description {
    text-align: center;
    margin-left: auto;
    margin-right: auto;
    max-width: 42rem;
  }
}

.try-demo-card,
.try-signup-card {
  border-radius: 16px;
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(12px);
  transition: box-shadow 0.28s ease, border-color 0.28s ease, transform 0.28s ease;
}

.try-demo-card:hover,
.try-signup-card:hover {
  border-color: rgba(255, 152, 0, 0.35);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
}

.try-demo-card__body {
  padding: 20px 18px 22px;
}

@media (min-width: 600px) {
  .try-demo-card__body {
    padding: 24px 26px 26px;
  }
}

.try-demo-card__icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: rgba(255, 152, 0, 0.12);
  flex-shrink: 0;
}

.try-cred-grid {
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 14px 14px 16px;
}

.try-cred-value {
  font-family:
    ui-monospace,
    SFMono-Regular,
    Menlo,
    Monaco,
    Consolas,
    'Liberation Mono',
    'Courier New',
    monospace;
  color: rgba(255, 193, 7, 0.95);
  background: transparent;
  padding: 0;
  margin: 0;
  letter-spacing: 0.02em;
}

.try-cred-copy {
  flex-shrink: 0;
}

.try-footnote {
  line-height: 1.5;
}

.try-primary-btn {
  font-weight: 600;
  letter-spacing: 0.02em;
  min-height: 44px;
}

@media (min-width: 600px) {
  .try-primary-btn,
  .try-signup-btn {
    width: auto;
    min-width: 240px;
  }
}

.try-sep {
  background: rgba(255, 255, 255, 0.08);
}

.try-signup-card__body {
  padding: 20px 18px 22px;
  text-align: left;
}

@media (min-width: 600px) {
  .try-signup-card__body {
    padding: 24px 28px 26px;
    text-align: center;
  }
}

.try-signup-copy {
  line-height: 1.65;
  text-align: left;
}

@media (min-width: 600px) {
  .try-signup-copy {
    text-align: center;
    max-width: 36rem;
    margin-left: auto;
    margin-right: auto;
  }
}

.try-signup-btn {
  font-weight: 600;
  min-height: 44px;
}

@media (max-width: 599px) {
  .section-title {
    font-size: clamp(1.25rem, 5vw, 1.5rem);
  }
}
</style>
