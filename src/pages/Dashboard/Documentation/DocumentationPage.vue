<template>
  <q-page class="documentation-page">
    <DocumentationComponent />
  </q-page>
</template>

<script setup>
import { useMeta } from 'quasar';
import DocumentationComponent from 'src/components/Documentation/DocumentationComponent.vue';

useMeta({
  title: 'Documentation',
  meta: {
    description: {
      name: 'description',
      content: 'Documentation for Ruzivoflow: getting started, user guide, AI assistant, tutorials, and node reference.',
    },
    keywords: {
      name: 'keywords',
      content: 'Ruzivoflow documentation, getting started guide, node reference, tutorials, AI assistant docs',
    },
  },
});
</script>

<style scoped>
.documentation-page {
  background: transparent;
  min-height: 100%;
  padding: 8px 16px 32px;
}

@media (min-width: 1024px) {
  .documentation-page {
    padding: 12px 24px 48px;
  }
}
</style>
