<template>
  <div class="kb-root">
    <!-- Hero -->
    <section class="kb-hero rounded-borders" aria-labelledby="kb-hero-title">
      <div class="row items-start q-col-gutter-lg">
        <div class="col-12 col-md">
          <div class="text-overline text-grey-5">Knowledge</div>
          <h1 id="kb-hero-title" class="text-h4 text-weight-bold text-white q-mt-xs">
            Ruzivoflow Node Editor
          </h1>
          <p class="text-body1 text-grey-4 q-mt-sm q-mb-none">
            A visual, node-based workspace to load data, transform it, call APIs, run Python, and
            export results—without wiring code by hand. Workflows are saved; you connect
            <strong class="text-grey-3">nodes</strong> on a canvas and configure each by
            double-clicking.
          </p>
          <div class="row q-col-gutter-sm q-mt-md">
            <div class="col-12 col-sm-auto">
              <q-btn
                unelevated
                rounded
                color="primary"
                :icon="workflowsCta.icon"
                :label="workflowsCta.label"
                class="full-width"
                :to="workflowsCta.to"
              />
            </div>
            <div class="col-12 col-sm-auto">
              <q-btn
                outline
                rounded
                color="grey-4"
                icon="school"
                label="Node catalog"
                class="full-width kb-ghost"
                @click="scrollToCatalog"
              />
            </div>
          </div>
        </div>
        <div class="col-12 col-md-5">
          <q-card flat bordered class="kb-mini-card">
            <q-card-section>
              <div class="text-subtitle2 text-weight-bold text-white">At a glance</div>
              <q-list dense class="q-mt-sm text-grey-4">
                <q-item class="kb-list-item">
                  <q-item-section avatar>
                    <q-icon name="account_tree" color="primary" aria-hidden="true" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label>Workflow → nodes → connections</q-item-label>
                    <q-item-label caption class="text-grey-5">
                      Each workflow owns node instances and saved links between them.
                    </q-item-label>
                  </q-item-section>
                </q-item>
                <q-item class="kb-list-item">
                  <q-item-section avatar>
                    <q-icon name="touch_app" color="primary" aria-hidden="true" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label>Drag, connect, configure</q-item-label>
                    <q-item-label caption class="text-grey-5">
                      Double-click a node to open its panel; use Send, Apply, or Run as needed.
                    </q-item-label>
                  </q-item-section>
                </q-item>
                <q-item class="kb-list-item">
                  <q-item-section avatar>
                    <q-icon name="desktop_windows" color="warning" aria-hidden="true" />
                  </q-item-section>
                  <q-item-section>
                    <q-item-label>Editor is desktop-first</q-item-label>
                    <q-item-label caption class="text-grey-5">
                      Workflow list and canvas need a larger screen today—this page works on mobile.
                    </q-item-label>
                  </q-item-section>
                </q-item>
              </q-list>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </section>

    <!-- Getting started -->
    <section class="q-mt-lg" aria-labelledby="kb-start-title">
      <q-card flat bordered class="kb-card">
        <q-card-section>
          <h2 id="kb-start-title" class="text-h6 text-weight-bold text-white q-my-none">
            Getting started
          </h2>
          <p class="text-caption text-grey-5 q-mt-xs q-mb-none">
            End-to-end flow from an empty workflow to exported data.
          </p>
        </q-card-section>
        <q-separator class="kb-sep" />
        <q-card-section>
          <div class="row q-col-gutter-md">
            <div
              v-for="(step, idx) in startSteps"
              :key="idx"
              class="col-12 col-sm-6 col-md-4"
            >
              <div class="kb-step">
                <div class="kb-step-num" aria-hidden="true">{{ idx + 1 }}</div>
                <div class="text-subtitle2 text-weight-bold text-white">{{ step.title }}</div>
                <p class="text-body2 text-grey-4 q-mt-xs q-mb-none">{{ step.body }}</p>
              </div>
            </div>
          </div>
        </q-card-section>
      </q-card>
    </section>

    <!-- Anchors -->
    <section class="q-mt-lg" aria-labelledby="kb-anchors-title">
      <q-card flat bordered class="kb-card">
        <q-card-section>
          <h2 id="kb-anchors-title" class="text-h6 text-weight-bold text-white q-my-none">
            Connection ports (anchors)
          </h2>
          <p class="text-caption text-grey-5 q-mt-xs q-mb-none">
            Ruzivoflow uses <strong class="text-grey-3">jsPlumb</strong> endpoints: orange dots on
            the left and/or right of each node. Edges flow
            <strong class="text-grey-3">left → right</strong>.
          </p>
        </q-card-section>
        <q-separator class="kb-sep" />
        <q-card-section>
          <div class="row q-col-gutter-md">
            <div
              v-for="item in anchorLegend"
              :key="item.type"
              class="col-12 col-md-4"
            >
              <q-card flat bordered class="kb-anchor-card">
                <q-card-section>
                  <q-chip
                    dense
                    color="primary"
                    text-color="white"
                    class="q-mb-sm"
                    :aria-label="item.type"
                  >
                    {{ item.type }}
                  </q-chip>
                  <div class="text-subtitle2 text-weight-bold text-white">{{ item.title }}</div>
                  <div class="text-caption text-grey-5 q-mt-xs">{{ item.short }}</div>
                  <p class="text-body2 text-grey-4 q-mt-sm q-mb-none">{{ item.body }}</p>
                </q-card-section>
              </q-card>
            </div>
          </div>
          <div class="text-caption text-grey-6 q-mt-md q-mb-none">
            Tip: nodes like <strong>Select Columns</strong> read upstream via the left port. Max
            <strong>three</strong> connections per endpoint in the editor.
          </div>
        </q-card-section>
      </q-card>
    </section>

    <!-- Catalog -->
    <section
      id="kb-catalog"
      ref="catalogRef"
      class="q-mt-lg"
      aria-labelledby="kb-catalog-title"
    >
      <q-card flat bordered class="kb-card">
        <q-card-section class="row items-center q-col-gutter-md">
          <div class="col-12 col-md">
            <h2 id="kb-catalog-title" class="text-h6 text-weight-bold text-white q-my-none">
              Node catalog
            </h2>
            <p class="text-caption text-grey-5 q-mt-xs q-mb-none">
              {{ enrichedNodes.length }} nodes from your workspace library — open a card for
              full documentation.
            </p>
          </div>
          <div class="col-12 col-md-5">
            <q-input
              v-model="search"
              dense
              outlined
              debounce="200"
              placeholder="Search nodes or categories…"
              class="kb-search"
              clearable
              aria-label="Search node catalog"
            >
              <template #prepend>
                <q-icon name="search" aria-hidden="true" />
              </template>
            </q-input>
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-chip
            clickable
            :outline="selectedCategoryId !== null"
            :color="selectedCategoryId === null ? 'primary' : 'grey-8'"
            text-color="white"
            class="q-mr-xs q-mb-xs"
            tabindex="0"
            role="button"
            :aria-pressed="selectedCategoryId === null"
            aria-label="Show all categories"
            @click="selectedCategoryId = null"
            @keydown.enter.prevent="selectedCategoryId = null"
            @keydown.space.prevent="selectedCategoryId = null"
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
            tabindex="0"
            role="button"
            :aria-pressed="selectedCategoryId === cat.id"
            :aria-label="`Filter by category ${cat.name}`"
            @click="selectedCategoryId = cat.id"
            @keydown.enter.prevent="selectedCategoryId = cat.id"
            @keydown.space.prevent="selectedCategoryId = cat.id"
          >
            {{ cat.name }}
          </q-chip>
        </q-card-section>

        <q-separator class="kb-sep" />

        <q-card-section>
          <div
            v-if="catalogEmpty"
            class="text-grey-5 q-pa-lg text-center"
          >
            <q-icon name="extension_off" size="2.5em" class="q-mb-sm" aria-hidden="true" />
            <div>
              No nodes are available yet. Stay signed in so the node library can load from the
              server.
            </div>
          </div>
          <div
            v-else-if="filteredNodes.length === 0"
            class="text-grey-5 q-pa-lg text-center"
          >
            <q-icon name="search_off" size="2.5em" class="q-mb-sm" aria-hidden="true" />
            <div>No nodes match your filters.</div>
          </div>
          <div v-else class="row q-col-gutter-md">
            <div
              v-for="n in filteredNodes"
              :key="n.id"
              class="col-12 col-sm-6 col-lg-4"
            >
              <q-card
                flat
                bordered
                class="kb-node-card cursor-pointer"
                tabindex="0"
                role="button"
                :aria-label="`Open documentation for ${n.name}`"
                :class="{ 'kb-node-card--active': selectedId === n.id }"
                @click="selectNode(n)"
                @keydown.enter.prevent="selectNode(n)"
                @keydown.space.prevent="selectNode(n)"
              >
                <q-card-section class="row no-wrap items-center q-gutter-md">
                  <div class="kb-node-icon-wrap flex flex-center">
                    <img
                      v-if="n.icon_url"
                      :src="n.icon_url"
                      alt=""
                      class="kb-node-icon"
                      width="28"
                      height="28"
                    />
                    <q-icon v-else name="widgets" size="28px" color="grey-5" aria-hidden="true" />
                  </div>
                  <div class="col min-width-0">
                    <div class="text-subtitle1 text-weight-bold text-white ellipsis">
                      {{ n.name }}
                    </div>
                    <div class="text-caption text-grey-5 ellipsis">
                      {{ categoryName(n.category) }} · {{ n.type || '—' }}
                    </div>
                    <div class="text-body2 text-grey-4 q-mt-xs ellipsis-2-lines">
                      {{ n.doc?.tagline || n.description || 'Tap for details.' }}
                    </div>
                  </div>
                  <q-icon name="chevron_right" class="text-grey-6" aria-hidden="true" />
                </q-card-section>
              </q-card>
            </div>
          </div>
        </q-card-section>
      </q-card>
    </section>

    <!-- Desktop detail column -->
    <section v-if="selectedDetail && $q.screen.gt.sm" class="q-mt-lg" aria-live="polite">
      <q-card flat bordered class="kb-card kb-detail-card">
        <NodeDetailPanel :detail="selectedDetail" @close="clearSelection" />
      </q-card>
    </section>

    <!-- Mobile / small: dialog -->
    <q-dialog
      v-model="detailDialog"
      :position="$q.screen.gt.xs ? 'right' : 'bottom'"
      full-height
      transition-show="slide-left"
      transition-hide="slide-right"
      aria-label="Node documentation"
    >
      <q-card v-if="selectedDetail" class="kb-dialog-card">
        <NodeDetailPanel :detail="selectedDetail" @close="detailDialog = false" />
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { useEditorStore } from 'src/stores/editor-store';
import { useAuthStore } from 'src/stores/auth-store';
import NodeDetailPanel from './NodeDetailPanel.vue';
import { ANCHOR_LEGEND, getNodeDoc } from './nodeDocs.js';

const $q = useQuasar();
const editorStore = useEditorStore();
const authStore = useAuthStore();
const { nodes, node_categories: categories } = storeToRefs(editorStore);
const { isAuthenticated } = storeToRefs(authStore);

const workflowsCta = computed(() => (isAuthenticated.value
  ? { to: { name: 'workflows' }, label: 'Open workflows', icon: 'insights' }
  : { to: { name: 'login' }, label: 'Log in to use the editor', icon: 'login' }));

const catalogRef = ref(null);
const search = ref('');
const selectedCategoryId = ref(null);
const selectedId = ref(null);
const detailDialog = ref(false);

const anchorLegend = ANCHOR_LEGEND;

function categoryName(categoryId) {
  const c = categories.value?.find((x) => x.id === categoryId);
  return c?.name || 'Uncategorized';
}

const startSteps = [
  {
    title: 'Create or open a workflow',
    body: 'From Workflows, add a name/description, then open the node editor for that workflow.',
  },
  {
    title: 'Drag nodes onto the canvas',
    body: 'Use the library on the left. Drop nodes, then drag from the right dot to the next node’s left dot.',
  },
  {
    title: 'Configure and run',
    body: 'Double-click each node: load files, apply columns, run Python, or call APIs. Finish with Save File when needed.',
  },
];

/** True when API returned no node definitions (distinct from filter-no-match). */
const catalogEmpty = computed(() => Array.isArray(nodes.value) && nodes.value.length === 0);

const enrichedNodes = computed(() => {
  const list = nodes.value || [];
  return list.map((node) => ({
    ...node,
    doc: getNodeDoc(node),
  }));
});

const filteredNodes = computed(() => {
  let list = enrichedNodes.value;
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

const selectedDetail = computed(() => {
  if (!selectedId.value) return null;
  const n = enrichedNodes.value.find((x) => x.id === selectedId.value);
  if (!n) return null;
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

function selectNode(n) {
  selectedId.value = n.id;
  if ($q.screen.lt.md) {
    detailDialog.value = true;
  }
}

function clearSelection() {
  selectedId.value = null;
}

function scrollToCatalog() {
  catalogRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

watch(detailDialog, (open) => {
  if (!open && $q.screen.lt.md) {
    selectedId.value = null;
  }
});
</script>

<style scoped>
.kb-root {
  max-width: 1200px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.kb-hero {
  padding: 20px 18px;
  background:
    radial-gradient(720px 360px at 10% 0%, rgba(255, 152, 0, 0.14), transparent 58%),
    radial-gradient(560px 320px at 90% 10%, rgba(0, 188, 212, 0.12), transparent 55%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.kb-mini-card,
.kb-card {
  background: rgba(11, 15, 23, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.88);
  border-radius: 18px;
}

.kb-list-item {
  border-radius: 12px;
  min-height: 48px;
}

.kb-ghost {
  border-color: rgba(255, 255, 255, 0.28);
}

.kb-sep {
  opacity: 0.14;
}

.kb-step {
  height: 100%;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(2, 6, 23, 0.35);
}

.kb-step-num {
  width: 28px;
  height: 28px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 13px;
  background: rgba(255, 152, 0, 0.2);
  color: #ff9800;
  margin-bottom: 10px;
}

.kb-anchor-card {
  height: 100%;
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.45);
  border-color: rgba(255, 255, 255, 0.1);
}

.kb-search :deep(.q-field__control) {
  background: rgba(2, 6, 23, 0.5);
}

.kb-search :deep(.q-field__native) {
  color: rgba(255, 255, 255, 0.9);
}

.kb-node-card {
  border-radius: 16px;
  background: rgba(2, 6, 23, 0.42);
  border-color: rgba(255, 255, 255, 0.1);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
}

.kb-node-card:hover,
.kb-node-card:focus-visible {
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.45);
  outline: none;
}

.kb-node-card--active {
  border-color: rgba(255, 152, 0, 0.55);
}

.kb-node-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
  border: 1px solid rgba(148, 163, 184, 0.35);
  flex-shrink: 0;
}

.kb-node-icon {
  object-fit: contain;
}

.min-width-0 {
  min-width: 0;
}

.ellipsis-2-lines {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.kb-detail-card {
  border-radius: 18px;
}

.kb-dialog-card {
  width: 100%;
  max-width: 440px;
  border-radius: 18px 0 0 18px;
  background: rgba(11, 15, 23, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

@media (max-width: 599px) {
  .kb-dialog-card {
    max-width: 100%;
    border-radius: 18px 18px 0 0;
    max-height: 92vh;
    overflow: auto;
  }
}

</style>
