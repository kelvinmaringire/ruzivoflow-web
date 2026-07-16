<template>
  <nav v-if="prev || next" class="doc-pager">
    <a
      v-if="prev"
      href="#"
      class="doc-pager__link doc-pager__link--prev"
      @click.prevent="emit('navigate', prev.path)"
    >
      <span class="doc-pager__label">← Previous</span>
      <span class="doc-pager__title">{{ prev.title }}</span>
    </a>
    <span v-else class="doc-pager__spacer" />

    <a
      v-if="next"
      href="#"
      class="doc-pager__link doc-pager__link--next"
      @click.prevent="emit('navigate', next.path)"
    >
      <span class="doc-pager__label">Next →</span>
      <span class="doc-pager__title">{{ next.title }}</span>
    </a>
  </nav>
</template>

<script setup>
defineProps({
  prev: { type: Object, default: null },
  next: { type: Object, default: null },
});

const emit = defineEmits(['navigate']);
</script>

<style scoped>
.doc-pager {
  display: flex;
  gap: 16px;
  margin-top: 40px;
  padding-top: 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.doc-pager__link,
.doc-pager__spacer {
  flex: 1 1 0;
}

.doc-pager__link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-decoration: none;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.doc-pager__link:hover {
  border-color: rgba(66, 184, 131, 0.35);
  background: rgba(66, 184, 131, 0.06);
}

.doc-pager__link--next {
  text-align: right;
  align-items: flex-end;
}

.doc-pager__label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.45);
}

.doc-pager__title {
  font-size: 0.95rem;
  font-weight: 600;
  color: #42b883;
}
</style>
