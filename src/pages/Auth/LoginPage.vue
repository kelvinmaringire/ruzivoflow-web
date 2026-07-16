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
          <router-link to="/">
            <q-avatar :size="$q.screen.lt.sm ? '84px' : '96px'" class="shadow-10" to="/">
              <img src="~assets/auth/avatar.svg" alt="avatar">
            </q-avatar>
          </router-link>
        </q-card-section>
        <q-card-section class="q-pt-sm q-px-md q-pb-none">
          <div class="q-pt-sm">
            <div class="col text-h6 ellipsis flex justify-center">
              <h2 class="text-h4 text-uppercase q-my-none text-weight-regular">Login</h2>
            </div>
          </div>
        </q-card-section>
        <q-card-section v-if="showBackToHome" class="q-pt-none q-pb-sm">
          <q-btn
            outline
            color="info"
            icon="home"
            label="Back to homepage"
            no-caps
            rounded
            class="full-width"
            :to="{ name: 'homepage' }"
          />
        </q-card-section>
        <q-card-section class="q-px-md q-pb-md q-pt-sm">
          <q-form class="q-gutter-md" @submit.prevent="onLogin">
            <q-input
              dark
              filled
              standout
              dense
              label="Username"
              v-model="credentials.username"
              autocomplete="username"
            />
            <q-input
              dark
              filled
              standout
              dense
              label="Password"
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

              <div class="q-mt-sm" v-if="false">
                <div class="oauth-divider q-mb-sm">
                  <span class="oauth-divider__text">or continue with</span>
                </div>

                <q-btn
                  outline
                  color="blue-9"
                  class="full-width"
                  rounded
                  no-caps
                  size="md"
                >
                  <q-icon
                    left
                    size="18px"
                    name="img:https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                  />
                  Continue with Google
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
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, Platform, useMeta } from 'quasar';
import { useAuthStore } from '../../stores/auth-store';
import { useEditorStore } from '../../stores/editor-store';

defineOptions({
  name: 'LoginPage',
});

useMeta({ title: 'Login' });

const authStore = useAuthStore();
const editorStore = useEditorStore();
const router = useRouter();
const $q = useQuasar();

const showBackToHome = computed(
  () => !Platform.is.capacitor && !Platform.is.electron,
);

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

      await editorStore.fetchWorkflows();
      const hasWorkflows = (editorStore.workflows?.length || 0) > 0;
      router.push({ name: hasWorkflows ? 'editor-home' : 'workflows' });
    } catch (err) {
      if (err.response.data.detail) {
        $q.notify({
          type: 'negative',
          message: err.response.data.detail,
          position: 'top',
        });
      }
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
</style>
