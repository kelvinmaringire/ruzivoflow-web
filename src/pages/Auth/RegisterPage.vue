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
           <q-avatar :size="$q.screen.lt.sm ? '84px' : '96px'" class="shadow-10">
             <img src="~assets/auth/avatar.svg" alt="avatar">
           </q-avatar>
         </router-link>
       </q-card-section>
       <q-card-section class="q-pt-sm q-px-md q-pb-none">
         <div class="q-pt-sm">
           <div class="col text-h6 ellipsis flex justify-center">
             <h2 class="text-h4 text-uppercase q-my-none text-weight-regular">Register</h2>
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
         <q-form
           class="q-gutter-md"
           @submit.prevent="onRegister"
           toolname="register"
           tooldescription="Create a new Ruzivoflow account. User must confirm submission."
         >
           <q-input
             dark
             filled
             standout
             dense
             label="Username"
             name="username"
             toolparamdescription="Desired account username"
             v-model="form.username"
             autocomplete="username"
           />
           <q-input
             dark
             filled
             standout
             dense
             label="Email"
             type="email"
             name="email"
             toolparamdescription="Account email address"
             v-model="form.email"
             autocomplete="email"
           />
           <q-input
             dark
             filled
             standout
             dense
             label="Password"
             name="password"
             toolparamdescription="Desired account password"
             :type="isPwd ? 'password' : 'text'"
             v-model="form.password"
             autocomplete="new-password"
           >
             <template v-slot:append>
               <q-icon
                 :name="isPwd ? 'visibility_off' : 'visibility'"
                 class="cursor-pointer"
                 @click="isPwd = !isPwd"
               />
             </template>
           </q-input>
           <q-input
             dark
             filled
             standout
             dense
             label="Confirm Password"
             name="confirmPassword"
             toolparamdescription="Must match the password field exactly"
             :type="isPwdConfirm ? 'password' : 'text'"
             v-model="form.confirmPassword"
             autocomplete="new-password"
           >
             <template v-slot:append>
               <q-icon
                 :name="isPwdConfirm ? 'visibility_off' : 'visibility'"
                 class="cursor-pointer"
                 @click="isPwdConfirm = !isPwdConfirm"
               />
             </template>
           </q-input>
           <div>
             <q-btn
               class="full-width"
               color="primary"
               label="Register"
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
               <router-link class="text-white" :to="{ name: 'login'}">Login</router-link>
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
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, Platform, useMeta } from 'quasar';
import { useAuthStore } from '../../stores/auth-store';
import { startGoogleLogin } from '../../utils/socialAuth';
import GoogleIcon from '../../components/Auth/GoogleIcon.vue';

defineOptions({
  name: 'RegisterPage',
});

useMeta({ title: 'Register' });

const authStore = useAuthStore();
const router = useRouter();
const $q = useQuasar();

const showBackToHome = computed(
  () => !Platform.is.capacitor && !Platform.is.electron,
);

const form = ref({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
});

const isPwd = ref(true);
const isPwdConfirm = ref(true);

async function onRegister() {
  const {
    username, email, password, confirmPassword,
  } = form.value;

  if (!username || !email || !password || !confirmPassword) {
    $q.notify({
      type: 'negative',
      message: 'Please fill in all fields.',
      position: 'top',
    });
    return;
  }

  if (password.length < 6) {
    $q.notify({
      type: 'negative',
      message: 'The password must have 6 or more characters.',
      position: 'top',
    });
    return;
  }

  if (password !== confirmPassword) {
    $q.notify({
      type: 'negative',
      message: 'Passwords do not match.',
      position: 'top',
    });
    return;
  }

  try {
    await authStore.doRegister({ username: username.toLowerCase(), email, password });

    $q.notify({
      type: 'positive',
      message: 'Account created. You can now log in.',
      position: 'top',
    });

    router.push({ name: 'login' });
  } catch (err) {
    const data = err.response && err.response.data;
    const message = (data && (data.detail || Object.values(data)[0]?.[0])) || 'Registration failed.';
    $q.notify({
      type: 'negative',
      message,
      position: 'top',
    });
  }
}
</script>

<style scoped>
.auth-card {
  border-radius: 18px;
  backdrop-filter: blur(10px);
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.12);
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
