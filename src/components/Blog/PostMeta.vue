<template>
  <div class="post-meta">
    <router-link
      v-if="category"
      class="post-meta__badge"
      :to="{ name: 'blog-category', params: { slug: category.slug } }"
    >
      <q-icon name="category" size="12px" />
      {{ category.name }}
    </router-link>

    <div v-if="hasInlineMeta" class="post-meta__row">
      <span v-if="authorFullName" class="post-meta__item">
        <q-icon name="person" size="14px" />
        {{ authorFullName }}
      </span>

      <span
        v-if="authorFullName && formattedPublishedDate"
        class="post-meta__dot"
        aria-hidden="true"
      >·</span>

      <span v-if="formattedPublishedDate" class="post-meta__item">
        <q-icon name="event" size="14px" />
        {{ formattedPublishedDate }}
      </span>

      <template v-if="formattedUpdatedDate && formattedUpdatedDate !== formattedPublishedDate">
        <span class="post-meta__dot" aria-hidden="true">·</span>
        <span class="post-meta__item post-meta__item--muted">
          Updated {{ formattedUpdatedDate }}
        </span>
      </template>

      <template v-if="views !== null && views !== undefined">
        <span class="post-meta__dot" aria-hidden="true">·</span>
        <span class="post-meta__item post-meta__item--muted">
          <q-icon name="visibility" size="14px" />
          {{ views }} {{ views === 1 ? 'view' : 'views' }}
        </span>
      </template>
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

const hasInlineMeta = computed(() => (
  Boolean(authorFullName.value)
  || Boolean(formattedPublishedDate.value)
  || (props.views !== null && props.views !== undefined)
));
</script>

<style scoped>
.post-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.post-meta__badge {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(38, 166, 154, 0.16);
  border: 1px solid rgba(38, 166, 154, 0.45);
  color: rgba(178, 235, 227, 0.95);
  text-decoration: none;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.15px;
  transition: border-color 160ms ease, background 160ms ease;
}

a.post-meta__badge:hover {
  border-color: rgba(38, 166, 154, 0.8);
  background: rgba(38, 166, 154, 0.26);
}

.post-meta__badge:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 2px;
}

.post-meta__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  color: rgba(255, 255, 255, 0.62);
}

.post-meta__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.post-meta__item--muted {
  color: rgba(255, 255, 255, 0.46);
}

.post-meta__dot {
  color: rgba(255, 255, 255, 0.32);
}
</style>
