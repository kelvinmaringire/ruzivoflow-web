<template>
  <div class="library-column">
    <div class="node-library-shell flowchart-demo">
      <q-list class="node-library" separator>
        <template
          v-for="(cat, index) in categories"
          :key="cat.id"
        >
          <q-expansion-item
            group="somegroup"
            :default-opened="index === 0"
            expand-separator
            :icon="cat.icon"
            :label="cat.name"
            :header-class="cat.header_class"
          >
            <q-card flat class="node-library-card">
              <q-card-section class="node-library-card__body q-pt-sm q-pb-sm">
                <div
                  v-for="(chunk, chunkIndex) in cat.chunk_nodes"
                  :key="chunkIndex"
                  class="row q-mb-md"
                >
                  <div v-for="node in chunk" :key="node.id" class="col-3">
                    <div
                      :id="node.html_id"
                      class="window jtk-node relative library-node"
                      :class="{ 'library-node--disabled': node.disabled }"
                      :draggable="!node.disabled"
                      :aria-disabled="node.disabled ? 'true' : undefined"
                      @dragstart="onLibraryDragStart(node, $event)"
                    >
                      <img
                        ondragstart="event.preventDefault();"
                        draggable="false"
                        class="node-icon"
                        :src="node.icon_url"
                      />
                      <span class="node-title">{{ node.name }}</span>
                      <q-tooltip
                        v-if="node.disabled"
                        class="bg-grey-10 text-grey-2"
                      >
                        Disabled — unavailable to add
                      </q-tooltip>
                    </div>
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </q-expansion-item>

          <q-expansion-item
            v-if="isMiscellaneousCategory(cat)"
            class="node-library-ai-expansion"
            group="somegroup"
            icon="auto_awesome"
            label="AI Assistant"
            header-class="bg-blue-grey-10"
          >
            <WorkflowAiPrompt
              v-if="workflowId"
              :workflow-id="workflowId"
              :node-items="nodeItems"
              @apply-change="emit('ai-apply-change', $event)"
            />
          </q-expansion-item>
        </template>
      </q-list>
    </div>
  </div>
</template>

<script setup>
import WorkflowAiPrompt from 'src/components/Editor/WorkflowAiPrompt.vue';

defineProps({
  workflowId: {
    type: Number,
    default: null,
  },
  categories: {
    type: Array,
    default: () => [],
  },
  /** The canvas's node items, so the AI prompt can use the data its read nodes load. */
  nodeItems: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['drag-start', 'ai-apply-change']);

function isMiscellaneousCategory(cat) {
  return /miscellaneous/i.test(String(cat?.name ?? ''));
}

function onLibraryDragStart(node, event) {
  if (node?.disabled) {
    event.preventDefault();
    return;
  }
  emit('drag-start', event);
}
</script>

<style scoped>
.library-column {
  display: flex;
  flex-direction: column;
  flex: 0 0 22%;
  width: 22%;
  max-width: 340px;
  min-width: 240px;
  min-height: 0;
}

.node-library-shell {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 68px);
  min-height: 0;
  overflow: hidden;
  border: 1px solid rgba(147, 197, 253, 0.25);
  border-radius: 16px;
  background-color: #0f172a;
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.6), 0 10px 30px rgba(2, 6, 23, 0.35);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.node-library {
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  background: transparent;
  padding: 4px 6px 10px;
  -webkit-overflow-scrolling: touch;
}

.node-library :deep(.q-item__label),
.node-library :deep(.q-expansion-item__toggle-icon),
.node-library :deep(.q-item__section--main) {
  color: #e2e8f0;
}

/*
 * Six headers now share the column (five categories plus AI Assistant), and
 * the shell is a fixed `100vh - 68px` - so every pixel a collapsed header
 * takes is a pixel the open category's node grid does not get. Quasar's stock
 * q-item is 48px tall with 4px margins, which spent 330px on headers alone.
 * Trimmed to 38px with 2px margins, that comes down to ~256px.
 */
.node-library :deep(.q-expansion-item__container > .q-item) {
  min-height: 38px;
  padding: 2px 10px;
  border-radius: 12px;
  margin: 2px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.12);
}

/*
 * The horizontal trim matters vertically too: the column can be as narrow as
 * 240px, and at Quasar's 56px avatar gutter "Machine Learning" wrapped onto a
 * second line, making that one header taller than the rest. Narrowing the
 * gutter and the label keeps every name on one line.
 */
.node-library :deep(.q-item__section--avatar) {
  min-width: 34px;
  padding-right: 8px;
}

.node-library :deep(.q-item__section--avatar > .q-icon),
.node-library :deep(.q-expansion-item__toggle-icon) {
  font-size: 20px;
}

.node-library :deep(.q-item__section--main ~ .q-item__section--side) {
  padding-left: 4px;
}

.node-library :deep(.q-item__label) {
  font-size: 13.5px;
}

.node-library :deep(.q-expansion-item__container > .q-item:hover) {
  background: rgba(56, 189, 248, 0.1);
  border-color: rgba(56, 189, 248, 0.28);
}

.node-library :deep(.q-expansion-item__container) {
  border-bottom: none;
}

.node-library :deep(.q-expansion-item__content) {
  background: transparent;
}

.node-library-card {
  background: rgba(2, 6, 23, 0.35) !important;
  border: 1px solid rgba(148, 163, 184, 0.1) !important;
  border-radius: 12px !important;
  margin: 0 4px 8px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
}

.node-library-card__body {
  background: transparent;
}

.node-library-card__body .row > .col-3 {
  padding-bottom: 6px;
}

.node-library :deep(.workflow-ai-card) {
  width: 100%;
  max-width: 100%;
  margin: 0 0 8px;
}

.node-library-ai-expansion :deep(.q-expansion-item__content) {
  padding: 4px 6px 8px;
}

.library-node {
  border-color: rgba(148, 163, 184, 0.35);
  box-shadow: 0 6px 16px rgba(2, 6, 23, 0.35);
}

.library-node:hover {
  border-color: rgba(56, 189, 248, 0.65);
}

.library-node--disabled {
  opacity: 0.42;
  filter: grayscale(0.85);
  cursor: not-allowed;
  border-color: rgba(100, 116, 139, 0.35);
  box-shadow: none;
  pointer-events: auto;
}

.library-node--disabled:hover {
  border-color: rgba(100, 116, 139, 0.45);
}

.library-node--disabled .node-icon {
  opacity: 0.7;
}

.library-node--disabled .node-title {
  color: rgba(148, 163, 184, 0.75);
}
</style>
