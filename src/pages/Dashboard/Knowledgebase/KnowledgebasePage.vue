<template>
  <q-page class="knowledgebase-page q-pa-md">
    <KnowledgebaseComponent />
  </q-page>
</template>

<script setup>
import { useMeta } from 'quasar';
import KnowledgebaseComponent from 'src/components/Knowledgebase/KnowledgebaseComponent.vue';

useMeta({
  title: 'Knowledge base',
  meta: {
    description: {
      name: 'description',
      content: 'Documentation for Ruzivoflow node editor nodes: data sources, transforms, joins, inspection, bar charts, APIs, Python, and export.',
    },
  },
});
</script>

<style scoped>
.knowledgebase-page {
  background: transparent;
  min-height: 100%;
}
</style>
