<template>
  <div class="post-meta">
    <div class="row items-center q-gutter-md">
      <div v-if="author" class="col-auto">
        <q-chip
          v-if="authorFullName"
          icon="person"
          :label="authorFullName"
          size="sm"
          color="primary"
          text-color="white"
        />
      </div>

      <div v-if="category" class="col-auto">
        <q-chip
          :icon="categoryIcon"
          :label="category.name"
          size="sm"
          color="secondary"
          text-color="white"
          clickable
          :to="{ name: 'blog-category', params: { slug: category.slug } }"
        />
      </div>

      <div v-if="publishedAt || createdAt" class="col-auto text-caption text-grey-7">
        <q-icon name="schedule" size="xs" class="q-mr-xs" />
        {{ formattedDate }}
      </div>

      <div v-if="views !== null && views !== undefined" class="col-auto text-caption text-grey-7">
        <q-icon name="visibility" size="xs" class="q-mr-xs" />
        {{ views }} {{ views === 1 ? 'view' : 'views' }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  author: {
    type: Object,
    default: null,
  },
  createdAt: {
    type: String,
    default: null,
  },
  publishedAt: {
    type: String,
    default: null,
  },
  category: {
    type: Object,
    default: null,
  },
  views: {
    type: Number,
    default: null,
  },
});

const categoryIcon = 'category';

const authorFullName = computed(() => {
  if (!props.author) return '';
  const { first_name, last_name, username } = props.author;
  if (first_name && last_name) {
    return `${first_name} ${last_name}`.trim();
  }
  if (first_name) return first_name;
  if (last_name) return last_name;
  return username || '';
});

const formattedDate = computed(() => {
  const dateStr = props.publishedAt || props.createdAt;
  if (!dateStr) return '';

  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch (error) {
    return dateStr;
  }
});
</script>

<style scoped>
.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
