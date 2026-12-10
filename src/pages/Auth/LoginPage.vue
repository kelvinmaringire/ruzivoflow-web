<template>
   <q-page>

    <img src="~assets/auth/wave.png" class="wave" alt="login-wave">
  <div class="row" style="height: 90vh">
    <div class="col-0 col-md-6 flex justify-center content-center">
      <img src="~assets/auth/login.svg" class="responsive" alt="login-image">
    </div>
    <div v-bind:class="{'justify-center': $q.screen.md || $q.screen.sm ||$q.screen.xs}"
         class="col-12 col-md-6 flex content-center">
      <q-card
        class="auth-card"
        v-bind:style="$q.screen.lt.sm ? {'width': '86%'} : {'width': '54%'}"
      >
        <q-card-section class="q-pt-md q-pb-sm flex flex-center">
          <a :href="SITE_URL" aria-label="Go to the Ruzivoflow home page">
            <q-avatar :size="$q.screen.lt.sm ? '84px' : '96px'" class="shadow-10">
              <img src="~assets/auth/avatar.svg" alt="avatar">
            </q-avatar>
            <q-tooltip>Back to home</q-tooltip>
          </a>
        </q-card-section>
        <q-card-section class="q-pt-sm q-px-md q-pb-none">
          <div class="q-pt-sm">
            <div class="col text-h6 ellipsis flex justify-center">
              <h2 class="text-h4 text-uppercase q-my-none text-weight-regular">Login</h2>
            </div>
          </div>
        </q-card-section>
        <q-card-section class="q-px-md q-pb-md q-pt-sm">
          <q-form
            class="q-gutter-md"
            @submit.prevent="onLogin"
            toolname="login"
            tooldescription="Log in with a username or email and a password. User must confirm."
          >
            <q-input
              dark
              filled
              standout
              dense
              label="Username or email"
              name="username"
              toolparamdescription="Account username or email address"
              v-model="credentials.username"
              autocomplete="username"
            />
            <q-input
              dark
              filled
              standout
              dense
              label="Password"
              name="password"
              toolparamdescription="Account password"
              :type="isPwd ? 'password' : 'text'"
              v-model="credentials.password"
              autocomplete="current-password"
            >
              <template v-slot:append>
                <q-icon
                  :name="isPwd ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  @click="isPwd = !isPwd"
                />
              </template>
            </q-input>
            <div>
              <q-btn
                class="full-width"
                color="primary"
                label="Login"
                type="submit"
                rounded
                unelevated
                size="md"
              />

              <div class="q-mt-sm">
                <div class="oauth-divider q-mb-sm">
                  <span class="oauth-divider__text">or continue with</span>
                </div>

                <q-btn
                  unelevated
                  class="full-width google-btn"
                  rounded
                  no-caps
                  size="md"
                  @click="startGoogleLogin"
                >
                  <GoogleIcon class="google-btn__icon" />
                  <span class="google-btn__label">Continue with Google</span>
                </q-btn>
              </div>

              <div class="text-center q-mt-xs q-gutter-md">
                <router-link class="text-white"
                :to="{ name: 'password_reset'}">Forgot your password?</router-link>
                <router-link class="text-white"
                :to="{ name: 'register'}">Create account</router-link>
              </div>
            </div>
          </q-form>
        </q-card-section>
      </q-card>
    </div>
  </div>

   </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import { useAuthStore } from '../../stores/auth-store';
import { useEditorStore } from '../../stores/editor-store';
import { startGoogleLogin } from '../../utils/socialAuth';
import GoogleIcon from '../../components/Auth/GoogleIcon.vue';
import { SITE_URL } from '../../utils/siteUrl';

defineOptions({
  name: 'LoginPage',
});

useMeta({ title: 'Login' });

const authStore = useAuthStore();
const editorStore = useEditorStore();
const router = useRouter();
const route = useRoute();
const $q = useQuasar();

// Set by the backend (accounts/adapters.py) when a Google sign-in is
// attempted with an email that already has a password account, so the
// user gets a clear explanation instead of allauth's own generic form.
onMounted(() => {
  if (route.query.error === 'email_registered_manually') {
    $q.notify({
      type: 'warning',
      position: 'top',
      timeout: 0,
      multiLine: true,
      message: 'This email is already registered with a password.',
      caption: 'Log in below instead, or contact ruzivoflow@gmail.com if you need help.',
      actions: [{ label: 'Close', color: 'black', handler: () => {} }],
    });
    router.replace({ name: 'login' });
  }
});

const isPwd = ref(true);
const credentials = ref({
  username: '',
  password: '',
});

async function onLogin() {
  if (!credentials.value.username || !credentials.value.password) {
    $q.notify({
      type: 'negative',
      message: 'The provided data is invalid.',
      position: 'top',
    });
  } else if (credentials.value.password.length < 6) {
    $q.notify({
      type: 'negative',
      message: 'The password must have 6 or more characters.',
      position: 'top',
    });
  } else {
    try {
      // Call the doLogin action from the Pinia store with the provided credentials
      await authStore.doLogin({
        ...credentials.value,
        username: credentials.value.username.toLowerCase(),
      });

      $q.notify({
        type: 'positive',
        message: 'Authenticated',
        position: 'top',
      });

      // Only picks the landing route. A failure here must not block the
      // redirect - it used to strand the user on the login page, already
      // signed in, showing the fetch's error. App.vue reloads the rest of
      // the data when isAuthenticated flips.
      let hasWorkflows = false;
      try {
        await editorStore.fetchWorkflows();
        hasWorkflows = (editorStore.workflows?.length || 0) > 0;
      } catch {
        // fall through to the workflows page
      }
      router.push({ name: hasWorkflows ? 'editor-home' : 'workflows' });
    } catch (err) {
      $q.notify({
        type: 'negative',
        message: err?.response?.data?.detail || 'Could not sign you in. Please try again.',
        position: 'top',
      });
    }
  }
}

</script>

<style scoped>
.auth-card {
  border-radius: 18px;
  backdrop-filter: blur(10px);
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.12);
  max-height: 86vh;
  overflow-y: auto;
}

@media (max-width: 599px) {
  .auth-card {
    backdrop-filter: blur(8px);
    background: rgba(0, 0, 0, 0.62);
    border-color: rgba(255, 255, 255, 0.16);
  }
}

.wave {
  position: fixed;
  height: 100%;
  left: 0;
  bottom: 0;
  z-index: -1;
}

.oauth-divider {
  position: relative;
  text-align: center;
}

.oauth-divider::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 1px;
  background: rgba(255, 255, 255, 0.18);
  transform: translateY(-50%);
}

.oauth-divider__text {
  position: relative;
  display: inline-block;
  padding: 0 10px;
  font-size: 0.78rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.72);
  background: rgba(0, 0, 0, 0.15);
  border-radius: 999px;
}

.google-btn {
  background: #fff;
  color: #3c4043;
  font-weight: 500;
  border: 1px solid rgba(0, 0, 0, 0.1);
  transition: background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
}

.google-btn:hover {
  background: #f8f9fa;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
}

.google-btn:active {
  transform: scale(0.99);
}

.google-btn__icon {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
}

.google-btn__label {
  font-size: 0.95rem;
  letter-spacing: 0.01em;
}
</style>
