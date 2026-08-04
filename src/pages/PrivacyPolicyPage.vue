<template>
  <q-page>
    <div class="legal-page">
      <div v-if="isLoading" class="flex flex-center q-pa-lg">
        <q-spinner color="primary" size="3em" />
      </div>

      <q-banner v-else-if="!privacyHtml" class="bg-grey-9 text-grey-3" rounded>
        Privacy Policy content is not available right now.
      </q-banner>

      <!-- Rich text authored in Wagtail; nothing is hardcoded here. -->
      <div v-else class="legal-content" v-html="privacyHtml" />
    </div>
  </q-page>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMeta } from 'quasar';
import { useHomePageStore } from '../stores/homepage-store';

defineOptions({
  name: 'PrivacyPolicyPage',
});

useMeta({ title: 'Privacy policy' });

const homePageStore = useHomePageStore();
const { privacyPolicyHtml: privacyHtml } = storeToRefs(homePageStore);

const isLoading = ref(false);

onMounted(async () => {
  if (privacyHtml.value) return;
  isLoading.value = true;
  try {
    await homePageStore.fetchHomePageData();
  } catch (error) {
    // The store rethrows; the template already covers the empty case with its
    // "not available" banner, so swallow it rather than leaving an unhandled
    // rejection behind.
  } finally {
    isLoading.value = false;
  }
});
</script>

<!-- Typography lives in css/app.scss (.legal-page / .legal-content) so this page
     and the Terms of Service page cannot drift apart. -->
