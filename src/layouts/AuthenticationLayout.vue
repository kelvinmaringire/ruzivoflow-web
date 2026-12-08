<template>
  <q-layout view="hhh lpR fff">

    <!--
      Way back to the public site. The sign-in pages are the one place in the
      app with no navigation at all, so without this a visitor who lands here
      from ruzivoflow.com has no way back except the browser's Back button.
      It floats over the page rather than sitting in a header so that it costs
      no vertical space on a phone, where the card already fills the screen.
    -->
    <a class="auth-home-link" :href="SITE_URL">
      <q-icon class="auth-home-link__icon" name="arrow_back" size="18px" />
      <span class="auth-home-link__label">Back to home</span>
      <span class="auth-home-link__label--short">Home</span>
    </a>

    <q-page-container>
      <router-view />
    </q-page-container>

  </q-layout>
</template>

<script setup>
import { SITE_URL } from '../utils/siteUrl';

defineOptions({
  name: 'AuthenticationLayout',
});
</script>

<style scoped>
.auth-home-link {
  position: fixed;
  top: 12px;
  left: 12px;
  z-index: 2000;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 152, 0, 0.45);
  background: rgba(11, 15, 23, 0.72);
  backdrop-filter: blur(8px);
  color: #ffb74d;
  font-size: 0.85rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.1;
  text-decoration: none;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.auth-home-link:hover,
.auth-home-link:focus-visible {
  background: rgba(255, 152, 0, 0.16);
  border-color: rgba(255, 152, 0, 0.75);
  color: #ffffff;
}

.auth-home-link__icon {
  flex-shrink: 0;
}

/* The full wording on a wide screen, just "Home" on a phone, where the pill
   sits beside the sign-in card. */
.auth-home-link__label--short {
  display: none;
}

@media (max-width: 599px) {
  .auth-home-link {
    top: 8px;
    left: 8px;
    padding: 5px 12px 5px 8px;
    font-size: 0.8rem;
  }

  .auth-home-link__label {
    display: none;
  }

  .auth-home-link__label--short {
    display: inline;
  }
}
</style>
