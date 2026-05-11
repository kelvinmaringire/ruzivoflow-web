<template>
  <q-page class="q-pa-md">
    <div class="container q-mx-auto">
      <div v-if="isLoading" class="flex flex-center q-pa-lg">
        <q-spinner color="primary" size="3em" />
      </div>

      <q-banner v-else-if="!termsHtml" class="bg-grey-2 text-grey-9" rounded>
        Terms of Service content is not available right now.
      </q-banner>

      <div v-else class="legal-content" v-html="termsHtml" />
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMeta } from 'quasar';
import { useHomePageStore } from '../stores/homepage-store';

defineOptions({
  name: 'TermsOfServicePage',
});

useMeta({ title: 'Terms of service' });

const homePageStore = useHomePageStore();
const { homepage } = storeToRefs(homePageStore);

const isLoading = ref(false);

const termsHtml = computed(() => homepage.value?.terms_of_service || '');

onMounted(async () => {
  if (termsHtml.value) return;
  isLoading.value = true;
  try {
    await homePageStore.fetchHomePageData();
  } finally {
    isLoading.value = false;
  }
});
</script>

<style>
.container {
  max-width: 980px;
}

.legal-content :is(h1, h2, h3) {
  margin: 18px 0 10px;
  font-weight: 900;
}

.legal-content p {
  margin: 10px 0;
  line-height: 1.7;
}

.legal-content a {
  color: var(--q-primary);
  text-decoration: underline;
}
</style>
