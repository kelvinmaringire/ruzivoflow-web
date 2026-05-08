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

      <div v-if="publishedAt || createdAt || updatedAt" class="col-auto text-caption text-grey-7">
        <q-icon name="schedule" size="xs" class="q-mr-xs" />
        <span v-if="formattedPublishedDate">Published: {{ formattedPublishedDate }}</span>
        <span
          v-if="formattedPublishedDate && formattedUpdatedDate"
          class="q-mx-xs"
          aria-hidden="true"
        >·</span>
        <span v-if="formattedUpdatedDate">Updated: {{ formattedUpdatedDate }}</span>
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
  updatedAt: {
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
  const { first_name: firstName, last_name: lastName, username } = props.author;
  if (firstName && lastName) {
    return `${firstName} ${lastName}`.trim();
  }
  if (firstName) return firstName;
  if (lastName) return lastName;
  return username || '';
});

const formatDate = (dateStr) => {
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
};

const formattedPublishedDate = computed(() => formatDate(props.publishedAt || props.createdAt));
const formattedUpdatedDate = computed(() => formatDate(props.updatedAt));
</script>

<style scoped>
.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
