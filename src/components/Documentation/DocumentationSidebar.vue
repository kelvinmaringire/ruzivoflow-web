<template>
  <nav class="doc-nav" aria-label="Documentation">
    <div class="doc-nav__brand">Documentation</div>

    <DocumentationSearch
      :index="searchIndex"
      class="doc-nav__search"
      @navigate="(path) => emit('navigate', path)"
    />

    <div v-for="section in DOCUMENTATION_NAV" :key="section.id" class="doc-nav__section">
      <div class="doc-nav__section-title">{{ section.title }}</div>
      <a
        v-for="page in section.pages"
        :key="page.id"
        href="#"
        class="doc-nav__link"
        :class="{ 'doc-nav__link--active': isPageActive(section.id, page.id) }"
        @click.prevent="emit('navigate', `${section.id}/${page.id}`)"
      >
        {{ page.title }}
      </a>

      <q-expansion-item
        v-if="section.id === 'node-reference' && nodeGroups.length"
        dense
        expand-icon-class="text-grey-5"
        header-class="doc-nav__expansion"
        label="By category"
        class="doc-nav__tree"
      >
        <q-expansion-item
          v-for="group in nodeGroups"
          :key="group.label"
          dense
          :label="group.label"
          header-class="doc-nav__expansion doc-nav__expansion--nested"
          expand-icon-class="text-grey-6"
        >
          <a
            v-for="node in group.nodes"
            :key="node.id"
            href="#"
            class="doc-nav__link doc-nav__link--nested"
            :class="{ 'doc-nav__link--active': isNodeActive(node.name) }"
            @click.prevent="emit('navigate', nodeReferencePath(node.name))"
          >
            {{ node.name }}
          </a>
        </q-expansion-item>
      </q-expansion-item>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import {
  DOCUMENTATION_NAV,
  isNodeReferencePath,
  nodeNameFromPath,
  nodeReferencePath,
  buildGuideSearchEntries,
} from './documentationGuide.js';
import DocumentationSearch from './DocumentationSearch.vue';

const props = defineProps({
  activePath: { type: String, required: true },
  nodeGroups: { type: Array, default: () => [] },
});

const emit = defineEmits(['navigate']);

function isPageActive(sectionId, pageId) {
  return `${sectionId}/${pageId}` === props.activePath;
}

function isNodeActive(name) {
  return isNodeReferencePath(props.activePath) && nodeNameFromPath(props.activePath) === name;
}

// Static guide/tutorial content never changes at runtime — build it once.
const guideSearchEntries = buildGuideSearchEntries();

const nodeSearchEntries = computed(() => props.nodeGroups.flatMap((group) => group.nodes.map(
  (node) => ({
    path: nodeReferencePath(node.name),
    title: node.name,
    sectionTitle: 'Node Reference',
    excerpt: node.doc?.tagline || '',
    searchText: [node.name, group.label, node.doc?.tagline, node.doc?.whenToUse]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }),
)));

const searchIndex = computed(() => [...guideSearchEntries, ...nodeSearchEntries.value]);
</script>

<style scoped>
.doc-nav {
  padding: 8px 12px 24px;
  height: 100%;
  box-sizing: border-box;
}

.doc-nav__search {
  padding: 0 10px 16px;
}

.doc-nav__brand {
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: rgba(255, 255, 255, 0.45);
  padding: 4px 10px 16px;
}

.doc-nav__section {
  margin-bottom: 20px;
}

.doc-nav__section-title {
  font-size: 0.8125rem;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.92);
  padding: 4px 10px 6px;
}

.doc-nav__link {
  display: block;
  font-size: 0.8125rem;
  line-height: 1.35;
  color: rgba(255, 255, 255, 0.58);
  text-decoration: none;
  padding: 5px 10px 5px 14px;
  border-radius: 8px;
  border-left: 2px solid transparent;
  margin: 1px 0;
}

.doc-nav__link--nested {
  padding-left: 28px;
  font-size: 0.78rem;
}

.doc-nav__link:hover {
  color: rgba(255, 255, 255, 0.88);
  background: rgba(255, 255, 255, 0.04);
}

.doc-nav__link--active {
  color: #42b883;
  border-left-color: #42b883;
  background: rgba(66, 184, 131, 0.08);
  font-weight: 600;
}

.doc-nav__tree {
  margin-top: 4px;
}

.doc-nav__tree :deep(.doc-nav__expansion) {
  min-height: 32px;
  padding-left: 4px;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.55);
}

.doc-nav__tree :deep(.doc-nav__expansion--nested) {
  padding-left: 12px;
}
</style>
