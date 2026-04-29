<template>
  <q-page class="knowledgebase-page q-pa-md">
    <KnowledgebaseComponent />
  </q-page>
</template>

<script setup>
import KnowledgebaseComponent from 'src/components/Knowledgebase/KnowledgebaseComponent.vue';
</script>

<style scoped>
.knowledgebase-page {
  background: transparent;
  min-height: 100%;
}
</style>
