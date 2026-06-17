<template>
  <div class="col-md-3 col-12 library-column">
    <div
      v-if="workflowName"
      class="workflow-header q-px-sm q-pt-sm q-pb-xs"
    >
      <q-btn
        dense
        unelevated
        rounded
        size="md"
        icon="keyboard_backspace"
        class="workflow-back-btn"
        aria-label="Back to workflows"
        @click="router.push({ name: 'workflows' })"
      >
        <q-tooltip class="bg-grey-10 text-grey-2">Back to workflows</q-tooltip>
      </q-btn>
      <div class="workflow-header-text">
        <div class="workflow-header-kicker">Workflow</div>
        <div class="workflow-title">{{ workflowName }}</div>
      </div>
    </div>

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
              <q-card-section class="node-library-card__body q-pt-sm q-pb-md">
                <div
                  v-for="(chunk, chunkIndex) in cat.chunk_nodes"
                  :key="chunkIndex"
                  class="row q-mb-md"
                >
                  <div v-for="node in chunk" :key="node.id" class="col-3">
                    <div
                      v-if="node.show"
                      :id="node.html_id"
                      class="window jtk-node relative library-node"
                      draggable="true"
                      @dragstart="$emit('drag-start', $event)"
                    >
                      <img
                        ondragstart="event.preventDefault();"
                        draggable="false"
                        class="node-icon"
                        :src="node.icon_url"
                      />
                      <span class="node-title">{{ node.name }}</span>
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
              @assistant-response="$emit('assistant-response', $event)"
            />
          </q-expansion-item>
        </template>
      </q-list>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import WorkflowAiPrompt from 'src/components/Editor/WorkflowAiPrompt.vue';

defineProps({
  workflowName: {
    type: String,
    default: '',
  },
  workflowId: {
    type: Number,
    default: null,
  },
  categories: {
    type: Array,
    default: () => [],
  },
});

defineEmits(['drag-start', 'assistant-response']);

const router = useRouter();

function isMiscellaneousCategory(cat) {
  return /miscellaneous/i.test(String(cat?.name ?? ''));
}
</script>

<style scoped>
.library-column {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  max-height: calc(100vh - 100px);
}

.workflow-header {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  border-radius: 16px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: rgba(2, 6, 23, 0.42);
  backdrop-filter: blur(10px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.workflow-back-btn {
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.35);
}

.workflow-back-btn:hover {
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(56, 189, 248, 0.10);
}

.workflow-back-btn:active {
  transform: translateY(1px);
}

.workflow-header-text {
  min-width: 0;
  padding-right: 8px;
  flex: 1;
}

.workflow-header-kicker {
  font-size: 11px;
  line-height: 1.1;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.65);
}

.workflow-title {
  color: #e5e7eb;
  letter-spacing: 0.01em;
  text-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
  font-weight: 700;
  line-height: 1.2;
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-library-shell {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid rgba(147, 197, 253, 0.25);
  border-radius: 16px;
  background-color: #0f172a;
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.6), 0 10px 30px rgba(2, 6, 23, 0.35);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  -webkit-overflow-scrolling: touch;
}

.node-library {
  background: transparent;
  padding: 4px 6px 10px;
}

.node-library :deep(.q-item__label),
.node-library :deep(.q-expansion-item__toggle-icon),
.node-library :deep(.q-item__section--main) {
  color: #e2e8f0;
}

.node-library :deep(.q-expansion-item__container > .q-item) {
  border-radius: 12px;
  margin: 4px 2px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.12);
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
</style>
