<template>
  <div class="doc-root">
    <!-- Mobile sidebar toggle -->
    <div class="doc-mobile-bar lt-md" :class="{ 'doc-mobile-bar--solid': headerSolid }">
      <q-btn
        flat
        dense
        round
        icon="menu"
        aria-label="Open documentation menu"
        @click="sidebarOpen = true"
      />
      <span class="doc-mobile-bar__title">{{ pageTitle }}</span>
    </div>

    <q-drawer
      v-model="sidebarOpen"
      side="left"
      bordered
      :width="260"
      overlay
      class="doc-drawer lt-md"
    >
      <DocumentationSidebar
        :active-path="activePath"
        :node-groups="nodeGroups"
        @navigate="onNavigate"
      />
    </q-drawer>

    <div ref="layoutRef" class="doc-layout">
      <div class="doc-sidebar-spacer gt-sm" aria-hidden="true" />
      <aside
        class="doc-sidebar gt-sm"
        :class="{ 'doc-sidebar--solid': headerSolid }"
        :style="sidebarFixedStyle"
      >
        <DocumentationSidebar
          :active-path="activePath"
          :node-groups="nodeGroups"
          @navigate="onNavigate"
        />
      </aside>

      <main ref="mainRef" class="doc-main">
        <header class="doc-main__header">
          <div class="text-overline text-grey-5">{{ sectionTitle }}</div>
          <h1 class="doc-main__title">{{ pageTitle }}</h1>
        </header>

        <!-- Guide / tutorial / API pages -->
        <DocumentationGuideContent
          v-if="currentGuidePage"
          :page="currentGuidePage"
          :path="activePath"
          @navigate="onNavigate"
        />

        <!-- Node reference overview -->
        <section v-else-if="activePath === 'node-reference/overview'" class="doc-node-overview">
          <p class="doc-guide__lead">
            Browse every node available in Ruzivoflow. Search by name or category, then open a
            page for when to use it, settings, and a simple example.
          </p>

          <q-input
            v-model="search"
            dense
            outlined
            debounce="200"
            placeholder="Search nodes…"
            class="doc-search q-mt-md"
            clearable
            aria-label="Search nodes"
          >
            <template #prepend>
              <q-icon name="search" />
            </template>
          </q-input>

          <div class="q-mt-md">
            <q-chip
              clickable
              :outline="selectedCategoryId !== null"
              :color="selectedCategoryId === null ? 'primary' : 'grey-8'"
              text-color="white"
              class="q-mr-xs q-mb-xs"
              @click="selectedCategoryId = null"
            >
              All
            </q-chip>
            <q-chip
              v-for="cat in categories"
              :key="cat.id"
              clickable
              :outline="selectedCategoryId !== cat.id"
              :color="selectedCategoryId === cat.id ? 'primary' : 'grey-8'"
              text-color="white"
              class="q-mr-xs q-mb-xs"
              @click="selectedCategoryId = cat.id"
            >
              {{ cat.name }}
            </q-chip>
          </div>

          <div v-if="catalogLoading" class="doc-empty q-mt-lg">
            <q-spinner size="2.5em" class="q-mb-sm" />
            <div>Loading the node library…</div>
          </div>
          <div v-else-if="catalogEmpty" class="doc-empty q-mt-lg">
            <q-icon name="extension_off" size="2.5em" class="q-mb-sm" />
            <div>The node library could not be loaded. Please refresh to try again.</div>
          </div>
          <div v-else-if="filteredNodes.length === 0" class="doc-empty q-mt-lg">
            <q-icon name="search_off" size="2.5em" class="q-mb-sm" />
            <div>No nodes match your search.</div>
          </div>
          <div v-else class="doc-node-grid q-mt-lg">
            <a
              v-for="n in filteredNodes"
              :key="n.id"
              href="#"
              class="doc-node-card"
              @click.prevent="openNode(n.name)"
            >
              <div class="doc-node-card__top">
                <div class="doc-node-card__icon-wrap">
                  <img
                    v-if="n.icon_url"
                    :src="n.icon_url"
                    alt=""
                    class="doc-node-card__icon"
                  />
                  <q-icon
                    v-else
                    name="widgets"
                    size="22px"
                    class="doc-node-card__icon-fallback"
                  />
                </div>
                <q-icon name="chevron_right" size="18px" class="doc-node-card__chevron" />
              </div>
              <span class="doc-node-card__name">{{ n.name }}</span>
              <span class="doc-node-card__category">{{ categoryName(n.category) }}</span>
              <span class="doc-node-card__meta">
                {{ n.doc?.tagline || n.description || '—' }}
              </span>
            </a>
          </div>

          <DocPager
            :prev="overviewAdjacent.prev"
            :next="overviewAdjacent.next"
            @navigate="onNavigate"
          />
        </section>

        <!-- Individual node page -->
        <section v-else-if="activeNodeDetail" class="doc-node-page">
          <NodeDetailPanel
            :detail="activeNodeDetail"
            @close="onNavigate('node-reference/overview')"
          />
          <DocPager
            :prev="nodeDetailAdjacent.prev"
            :next="nodeDetailAdjacent.next"
            @navigate="onNavigate"
          />
        </section>

        <section v-else class="doc-empty q-mt-xl">
          <div>Page not found.</div>
          <q-btn
            flat
            no-caps
            color="primary"
            label="Go to Introduction"
            class="q-mt-md"
            @click="onNavigate(DEFAULT_DOC_PATH)"
          />
        </section>
      </main>

      <aside v-if="tocSections.length" class="doc-toc gt-md">
        <div class="doc-toc__inner">
          <div class="doc-toc__label">On this page</div>
          <nav aria-label="Table of contents">
            <a
              v-for="section in tocSections"
              :key="section.id"
              :href="`#section-${section.id}`"
              class="doc-toc__link"
              :class="{ 'doc-toc__link--active': activeTocId === section.id }"
              @click.prevent="scrollToSection(section.id)"
            >
              {{ section.title }}
            </a>
          </nav>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { storeToRefs } from 'pinia';
import { useEditorStore } from 'src/stores/editor-store';
import NodeDetailPanel from './NodeDetailPanel.vue';
import DocumentationGuideContent from './DocumentationGuideContent.vue';
import DocumentationSidebar from './DocumentationSidebar.vue';
import DocPager from './DocPager.vue';
import { getNodeDoc } from './nodeDocs.js';
import {
  DEFAULT_DOC_PATH,
  GUIDE_PAGES,
  DOCUMENTATION_NAV,
  DOC_PAGE_SEQUENCE,
  parseDocPath,
  isNodeReferencePath,
  nodeNameFromPath,
  nodeReferencePath,
  getAdjacentInSequence,
} from './documentationGuide.js';

const editorStore = useEditorStore();
const { nodes, node_categories: categories } = storeToRefs(editorStore);

const sidebarOpen = ref(false);
const activePath = ref(DEFAULT_DOC_PATH);
const search = ref('');
const selectedCategoryId = ref(null);
const mainRef = ref(null);
const layoutRef = ref(null);
const activeTocId = ref('');
const catalogLoading = ref(false);
const docStickyTopPx = ref(72);
const sidebarLeftPx = ref(0);

/** Mirrors MainLayout's scroll threshold so the sidebar matches the header's dash/solid state. */
const HEADER_SOLID_AFTER_PX = 12;
const headerSolid = ref(false);

let tocObserver = null;
let headerResizeObserver = null;

function measureHeaderOffset() {
  const header = document.querySelector('.q-header');
  const height = header ? Math.ceil(header.getBoundingClientRect().height) : 64;
  return height + 16;
}

function applyStickyOffsets() {
  const offset = measureHeaderOffset();
  docStickyTopPx.value = offset;
  document.documentElement.style.setProperty('--doc-header-offset', `${offset}px`);
}

function updateSidebarPosition() {
  applyStickyOffsets();
  headerSolid.value = window.scrollY > HEADER_SOLID_AFTER_PX;
  const layout = layoutRef.value;
  if (!layout || typeof window === 'undefined') return;
  if (window.matchMedia('(max-width: 599px)').matches) {
    sidebarLeftPx.value = 0;
    return;
  }
  sidebarLeftPx.value = Math.round(layout.getBoundingClientRect().left);
}

const sidebarFixedStyle = computed(() => ({
  top: `${docStickyTopPx.value}px`,
  left: `${sidebarLeftPx.value}px`,
  height: `calc(100vh - ${docStickyTopPx.value}px - 12px)`,
}));

const currentGuidePage = computed(() => GUIDE_PAGES[activePath.value] ?? null);

const sectionTitle = computed(() => {
  if (isNodeReferencePath(activePath.value)) return 'Node Reference';
  const section = DOCUMENTATION_NAV.find((s) => activePath.value.startsWith(`${s.id}/`));
  return section?.title || 'Documentation';
});

const pageTitle = computed(() => {
  if (activePath.value === 'node-reference/overview') return 'Overview';
  if (isNodeReferencePath(activePath.value)) {
    return nodeNameFromPath(activePath.value) || 'Node';
  }
  return currentGuidePage.value?.title || 'Documentation';
});

const NODE_TOC_SECTIONS = [
  { id: 'when', title: 'When to use' },
  { id: 'inputs', title: 'Inputs' },
  { id: 'outputs', title: 'Outputs' },
  { id: 'settings', title: 'Settings' },
  { id: 'steps', title: 'How to configure' },
  { id: 'example', title: 'Example workflow' },
];

function categoryName(categoryId) {
  const c = categories.value?.find((x) => x.id === categoryId);
  return c?.name || 'Uncategorized';
}

function enrichNode(node) {
  return {
    ...node,
    doc: getNodeDoc(node),
  };
}

/**
 * Same category grouping as NodeEditorLibrary (`node_categories_chunk`), but without its
 * `show === true` filter — that flag only controls the draggable canvas palette
 * (see WorkflowTransportBar.vue); docs should list every node, including toolbar-only
 * ones like Save Code and Scheduler.
 */
const nodeGroups = computed(() => (categories.value || [])
  .map((cat) => ({
    id: cat.id,
    label: cat.name,
    nodes: (nodes.value || [])
      .filter((n) => n.category === cat.id)
      .map(enrichNode),
  }))
  .filter((group) => group.nodes.length > 0));

const libraryOrderedNodes = computed(() => nodeGroups.value.flatMap((group) => group.nodes));

/** Full Previous/Next chain: guide pages → Overview → every node, in library order. */
const fullDocSequence = computed(() => [
  ...DOC_PAGE_SEQUENCE,
  ...libraryOrderedNodes.value.map((n) => ({ path: nodeReferencePath(n.name), title: n.name })),
]);

const overviewAdjacent = computed(
  () => getAdjacentInSequence('node-reference/overview', fullDocSequence.value),
);
const nodeDetailAdjacent = computed(
  () => getAdjacentInSequence(activePath.value, fullDocSequence.value),
);

const enrichedNodes = computed(() => (nodes.value || []).map(enrichNode));

const catalogEmpty = computed(() => Array.isArray(nodes.value) && nodes.value.length === 0);

const filteredNodes = computed(() => {
  let list = libraryOrderedNodes.value;
  if (selectedCategoryId.value !== null) {
    list = list.filter((n) => n.category === selectedCategoryId.value);
  }
  const q = search.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter((n) => {
    const cat = categoryName(n.category).toLowerCase();
    const name = (n.name || '').toLowerCase();
    const tag = (n.doc?.tagline || '').toLowerCase();
    return name.includes(q) || cat.includes(q) || tag.includes(q);
  });
});

const activeNodeDetail = computed(() => {
  if (!isNodeReferencePath(activePath.value)) return null;
  const name = nodeNameFromPath(activePath.value);
  if (!name) return null;
  const n = enrichedNodes.value.find((x) => x.name === name)
    || enrichedNodes.value.find((x) => getNodeDoc(x).key === name);
  if (!n) {
    const doc = getNodeDoc({ name });
    return {
      id: name,
      name,
      icon_url: doc?.iconUrl || '',
      type: doc?.runtimeType || '',
      categoryLabel: 'Reference',
      description: doc?.backendDescription || '',
      doc,
    };
  }
  const doc = n.doc || getNodeDoc(n);
  return {
    id: n.id,
    name: n.name,
    icon_url: n.icon_url,
    type: n.type,
    categoryLabel: categoryName(n.category),
    description: n.description,
    doc,
  };
});

const tocSections = computed(() => {
  if (currentGuidePage.value?.sections) return currentGuidePage.value.sections;
  if (activeNodeDetail.value) {
    const doc = activeNodeDetail.value.doc || {};
    return NODE_TOC_SECTIONS.filter((s) => {
      if (s.id === 'settings') return !!doc.formData?.length;
      if (s.id === 'steps') return !!doc.configureSteps?.length;
      return true;
    });
  }
  return [];
});

function readHashPath() {
  const raw = window.location.hash.replace(/^#/, '').trim();
  return parseDocPath(raw || DEFAULT_DOC_PATH);
}

function syncFromHash() {
  activePath.value = readHashPath();
}

function onNavigate(path) {
  const normalized = parseDocPath(path);
  activePath.value = normalized;
  window.location.hash = normalized;
  sidebarOpen.value = false;
  nextTick(() => {
    mainRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function openNode(name) {
  onNavigate(nodeReferencePath(name));
}

function scrollToSection(id) {
  const el = document.getElementById(`section-${id}`);
  if (!el) return;
  applyStickyOffsets();
  const top = el.getBoundingClientRect().top + window.scrollY - docStickyTopPx.value;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  activeTocId.value = id;
}

function teardownTocObserver() {
  if (tocObserver) {
    tocObserver.disconnect();
    tocObserver = null;
  }
}

function setupTocObserver() {
  teardownTocObserver();
  activeTocId.value = '';
  if (!tocSections.value.length || typeof IntersectionObserver === 'undefined') return;

  applyStickyOffsets();
  const offset = docStickyTopPx.value;
  tocObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) {
        activeTocId.value = visible[0].target.id.replace(/^section-/, '');
      }
    },
    {
      root: null,
      rootMargin: `-${offset}px 0px -55% 0px`,
      threshold: [0, 0.1, 1],
    },
  );

  tocSections.value.forEach((section) => {
    const el = document.getElementById(`section-${section.id}`);
    if (el) tocObserver.observe(el);
  });
}

function onHashChange() {
  syncFromHash();
}

function onResize() {
  updateSidebarPosition();
  setupTocObserver();
}

onMounted(() => {
  // Documentation is public, but App.vue only prefetches the node catalog for
  // signed-in users — pull it here so anonymous readers get the full Node Reference.
  catalogLoading.value = true;
  editorStore.ensureNodeCatalog()
    .catch((error) => {
      console.error('[Documentation] node catalog load failed', error);
    })
    .finally(() => {
      catalogLoading.value = false;
    });

  if (!window.location.hash) {
    window.location.hash = DEFAULT_DOC_PATH;
  } else {
    syncFromHash();
  }
  updateSidebarPosition();
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('scroll', updateSidebarPosition, { passive: true });
  nextTick(() => {
    updateSidebarPosition();
    setupTocObserver();
  });

  const header = document.querySelector('.q-header');
  if (header && typeof ResizeObserver !== 'undefined') {
    headerResizeObserver = new ResizeObserver(() => updateSidebarPosition());
    headerResizeObserver.observe(header);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashChange);
  window.removeEventListener('resize', onResize);
  window.removeEventListener('scroll', updateSidebarPosition);
  teardownTocObserver();
  headerResizeObserver?.disconnect();
  document.documentElement.style.removeProperty('--doc-header-offset');
});

watch(activePath, () => {
  search.value = '';
  selectedCategoryId.value = null;
  nextTick(() => setupTocObserver());
});

watch(tocSections, () => {
  nextTick(() => setupTocObserver());
});
</script>

<style scoped>
.doc-root {
  min-height: 100%;
}

.doc-mobile-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0 12px;
  position: sticky;
  top: 0;
  z-index: 2;
  background: rgba(11, 15, 23, 0.25);
  backdrop-filter: blur(10px);
  transition: background-color 0.28s ease, backdrop-filter 0.28s ease;
}

.doc-mobile-bar--solid {
  background: #0b0f17;
  backdrop-filter: none;
}

.doc-mobile-bar__title {
  font-weight: 700;
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.95rem;
}

.doc-layout {
  display: flex;
  align-items: flex-start;
  gap: 0;
  width: 100%;
}

.doc-sidebar-spacer {
  width: 260px;
  flex-shrink: 0;
}

.doc-sidebar {
  width: 260px;
  position: fixed;
  z-index: 5;
  overflow-x: hidden;
  overflow-y: auto;
  background: rgba(11, 15, 23, 0.25);
  backdrop-filter: blur(10px);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  transition: background-color 0.28s ease, backdrop-filter 0.28s ease;
}

.doc-sidebar--solid {
  background: #0b0f17;
  backdrop-filter: none;
}

.doc-drawer {
  background: #0b0f17;
}

.doc-main {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 24px 48px;
}

.doc-main__header {
  margin-bottom: 8px;
}

.doc-main__title {
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: rgba(255, 255, 255, 0.96);
  margin: 4px 0 0;
  line-height: 1.2;
}

.doc-toc {
  width: 200px;
  flex-shrink: 0;
  position: sticky;
  top: var(--doc-header-offset, 72px);
  align-self: flex-start;
  max-height: calc(100vh - var(--doc-header-offset, 72px) - 16px);
  overflow-y: auto;
  padding-left: 16px;
  z-index: 1;
}

.doc-toc__inner {
  padding-bottom: 16px;
}

.doc-toc__label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.45);
  margin-bottom: 10px;
}

.doc-toc__link {
  display: block;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.55);
  text-decoration: none;
  padding: 4px 0 4px 10px;
  border-left: 2px solid transparent;
  margin-bottom: 2px;
}

.doc-toc__link:hover {
  color: #42b883;
}

.doc-toc__link--active {
  color: #42b883;
  border-left-color: #42b883;
  font-weight: 600;
}

.doc-search :deep(.q-field__control) {
  background: rgba(2, 6, 23, 0.5);
}

.doc-search :deep(.q-field__native) {
  color: rgba(255, 255, 255, 0.9);
}

.doc-guide__lead {
  font-size: 1.05rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.78);
  margin: 0;
}

.doc-node-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.doc-node-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 148px;
  padding: 14px 14px 16px;
  text-decoration: none;
  color: inherit;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.35);
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}

.doc-node-card:hover,
.doc-node-card:focus-visible {
  background: rgba(66, 184, 131, 0.08);
  border-color: rgba(66, 184, 131, 0.35);
  outline: none;
}

.doc-node-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.doc-node-card__icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.45);
  background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.doc-node-card__icon {
  width: 22px;
  height: 22px;
  object-fit: contain;
  display: block;
}

.doc-node-card__icon-fallback {
  color: #0f172a;
}

.doc-node-card__chevron {
  color: rgba(255, 255, 255, 0.35);
  flex-shrink: 0;
  margin-top: 4px;
}

.doc-node-card:hover .doc-node-card__chevron {
  color: #42b883;
}

.doc-node-card__name {
  font-weight: 700;
  font-size: 0.95rem;
  line-height: 1.3;
  color: rgba(255, 255, 255, 0.94);
}

.doc-node-card__category {
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(66, 184, 131, 0.9);
}

.doc-node-card__meta {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.5);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.doc-node-page :deep(.doc-node-detail) {
  padding: 0;
}

.doc-empty {
  text-align: center;
  color: rgba(255, 255, 255, 0.55);
  padding: 32px 16px;
}

@media (min-width: 560px) {
  .doc-node-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .doc-node-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1023px) {
  .doc-main {
    padding: 0 0 40px;
  }
}
</style>
