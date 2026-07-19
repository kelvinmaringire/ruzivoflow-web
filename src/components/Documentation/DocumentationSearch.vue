<template>
  <div class="doc-search-wrap">
    <q-input
      v-model="query"
      dense
      outlined
      debounce="150"
      placeholder="Search documentation…"
      class="doc-search-input"
      clearable
      aria-label="Search documentation"
      @focus="open = true"
      @blur="onBlur"
      @keydown.escape="close"
      @keydown.enter="onEnter"
    >
      <template #prepend>
        <q-icon name="search" size="18px" />
      </template>
    </q-input>

    <div v-if="open && query.trim()" class="doc-search-panel" @mousedown.prevent>
      <template v-if="results.length">
        <a
          v-for="r in results"
          :key="r.path"
          href="#"
          class="doc-search-result"
          @click.prevent="select(r.path)"
        >
          <div class="doc-search-result__top">
            <span class="doc-search-result__title">{{ r.title }}</span>
            <span class="doc-search-result__section">{{ r.sectionTitle }}</span>
          </div>
          <div v-if="r.excerpt" class="doc-search-result__excerpt">{{ r.excerpt }}</div>
        </a>
      </template>
      <div v-else class="doc-search-empty">No results for "{{ query }}"</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';

const props = defineProps({
  /** @type {import('./documentationGuide.js').DocSearchEntry[]} */
  index: { type: Array, default: () => [] },
});
const emit = defineEmits(['navigate']);

const query = ref('');
const open = ref(false);
const MAX_RESULTS = 8;

/** Lower score = better match; -1 means no match at all. */
function scoreEntry(entry, q) {
  const title = entry.title.toLowerCase();
  if (title === q) return 0;
  if (title.startsWith(q)) return 1;
  if (title.includes(q)) return 2;
  if (entry.searchText.includes(q)) return 3;
  return -1;
}

const results = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return [];
  return props.index
    .map((entry) => ({ entry, score: scoreEntry(entry, q) }))
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_RESULTS)
    .map((x) => x.entry);
});

function select(path) {
  emit('navigate', path);
  query.value = '';
  open.value = false;
}

function close() {
  open.value = false;
}

/** Delayed so a click on a result (mousedown-prevented above) still registers first. */
function onBlur() {
  window.setTimeout(() => {
    open.value = false;
  }, 150);
}

function onEnter() {
  if (results.value.length) select(results.value[0].path);
}
</script>

<style scoped>
.doc-search-wrap {
  position: relative;
}

.doc-search-input :deep(.q-field__control) {
  background: rgba(2, 6, 23, 0.5);
}

.doc-search-input :deep(.q-field__native),
.doc-search-input :deep(.q-field__native)::placeholder {
  color: rgba(255, 255, 255, 0.85);
}

.doc-search-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 20;
  max-height: 60vh;
  overflow-y: auto;
  background: #0b0f17;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  box-shadow: 0 12px 28px rgba(2, 6, 23, 0.55);
  padding: 6px;
}

.doc-search-result {
  display: block;
  padding: 8px 10px;
  border-radius: 8px;
  text-decoration: none;
  color: inherit;
}

.doc-search-result:hover,
.doc-search-result:focus-visible {
  background: rgba(66, 184, 131, 0.1);
  outline: none;
}

.doc-search-result__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.doc-search-result__title {
  font-size: 0.85rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.92);
}

.doc-search-result__section {
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #42b883;
  flex-shrink: 0;
}

.doc-search-result__excerpt {
  margin-top: 2px;
  font-size: 0.76rem;
  line-height: 1.4;
  color: rgba(255, 255, 255, 0.5);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.doc-search-empty {
  padding: 10px;
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.5);
  text-align: center;
}
</style>
