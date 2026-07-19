<template>
  <div v-if="tags && tags.length > 0" class="tag-list">
    <router-link
      v-for="tag in visibleTags"
      :key="tag.id || tag.slug"
      class="tag-pill"
      :to="{ name: 'blog-tag', params: { slug: tag.slug } }"
    >
      <q-icon name="sell" size="11px" />
      {{ tag.name }}
    </router-link>
    <span v-if="overflowCount > 0" class="tag-pill tag-pill--more">+{{ overflowCount }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  tags: {
    type: Array,
    default: () => [],
  },
  /** Cap how many tags render before collapsing the rest into a "+N" pill. 0 = show all. */
  max: {
    type: Number,
    default: 0,
  },
});

const visibleTags = computed(() => (
  props.max > 0 ? props.tags.slice(0, props.max) : props.tags
));

const overflowCount = computed(() => props.tags.length - visibleTags.value.length);
</script>

<style scoped>
.tag-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(255, 255, 255, 0.66);
  text-decoration: none;
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.6;
  transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
}

a.tag-pill:hover {
  border-color: rgba(255, 255, 255, 0.32);
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.07);
}

.tag-pill:focus-visible {
  outline: 2px solid rgba(255, 152, 0, 0.9);
  outline-offset: 2px;
}

.tag-pill--more {
  border-style: dashed;
  color: rgba(255, 255, 255, 0.5);
}
</style>
