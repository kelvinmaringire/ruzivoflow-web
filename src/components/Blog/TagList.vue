<template>
  <div v-if="tags && tags.length > 0" class="tag-list">
    <q-chip
      v-for="tag in tags"
      :key="tag.id || tag.slug"
      :label="tag.name"
      size="sm"
      color="grey-7"
      text-color="white"
      clickable
      :to="{ name: 'blog-tag', params: { slug: tag.slug } }"
      class="q-mr-xs q-mb-xs"
    >
      <q-tooltip>{{ tag.name }}</q-tooltip>
    </q-chip>
  </div>
</template>

<script setup>
defineProps({
  tags: {
    type: Array,
    default: () => [],
  },
});
</script>

<style scoped>
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
</style>
