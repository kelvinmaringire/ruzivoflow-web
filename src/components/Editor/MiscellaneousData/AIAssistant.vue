<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card dark class="ai-assistant-dialog editor-node-dialog-card">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6 row items-center no-wrap">
          <q-icon name="auto_awesome" class="q-mr-sm" color="primary" />
          AI Assistant
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section v-if="summary" class="q-pt-sm q-pb-none">
        <q-banner dense rounded class="ai-assistant-dialog__summary bg-blue-grey-10 text-grey-3">
          {{ summary }}
        </q-banner>
      </q-card-section>

      <q-card-section class="ai-assistant-dialog__body">
        <div
          v-if="sanitizedHtml"
          class="ai-assistant-dialog__content"
          v-html="sanitizedHtml"
        />
        <div v-else class="text-grey-5 text-center q-pa-lg">
          No response from the assistant.
        </div>
      </q-card-section>

      <q-card-actions v-if="graphChanged" align="right" class="q-pt-none">
        <q-chip dense color="positive" text-color="white" icon="hub">
          Workflow updated on canvas
        </q-chip>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue';
import { sanitizeAssistantHtml } from 'src/utils/assistantMarkdown';

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  message: {
    type: String,
    default: '',
  },
  summary: {
    type: String,
    default: '',
  },
  graphChanged: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['update:modelValue']);

const sanitizedHtml = computed(() => sanitizeAssistantHtml(props.message));
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.ai-assistant-dialog {
  width: min(640px, 92vw);
  max-width: 640px;
}

.ai-assistant-dialog__summary {
  font-size: 13px;
  line-height: 1.45;
}

.ai-assistant-dialog__body {
  max-height: min(70vh, 520px);
  overflow-y: auto;
}

.ai-assistant-dialog__content {
  color: #e2e8f0;
  font-size: 14px;
  line-height: 1.55;

  :deep(h1),
  :deep(h2),
  :deep(h3) {
    color: #f8fafc;
    font-weight: 600;
    margin: 0 0 8px;
  }

  :deep(h2) {
    font-size: 1.05rem;
  }

  :deep(h3) {
    font-size: 0.98rem;
  }

  :deep(p) {
    margin: 0 0 10px;
  }

  :deep(ul) {
    margin: 0 0 12px;
    padding-left: 1.25rem;
  }

  :deep(li) {
    margin-bottom: 4px;
  }

  :deep(strong) {
    color: #f8fafc;
  }
}
</style>
