<template>
  <q-dialog
    :model-value="modelValue"
    class="node-context-dialog"
    transition-show="jump-down"
    transition-hide="jump-up"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="node-context-card">
      <q-card-section class="node-context-header q-pb-sm">
        <div class="node-context-kicker">Node actions</div>
        <div class="node-context-title">{{ displayName }}</div>
      </q-card-section>

      <q-separator class="node-context-sep" />

      <q-list class="node-context-list q-py-sm" separator>
        <q-item
          v-close-popup
          clickable
          v-ripple
          class="node-context-item"
          @click="$emit('rename', nodeItem)"
        >
          <q-item-section avatar>
            <q-icon
              name="edit"
              class="node-context-icon node-context-icon--muted"
              size="sm"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label class="node-context-label">Rename</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-icon
              name="chevron_right"
              size="xs"
              class="node-context-chevron"
            />
          </q-item-section>
        </q-item>

        <q-item
          v-close-popup
          clickable
          v-ripple
          class="node-context-item node-context-item--danger"
          @click="$emit('delete', nodeItem)"
        >
          <q-item-section avatar>
            <q-icon
              name="delete_outline"
              class="node-context-icon node-context-icon--danger"
              size="sm"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label class="node-context-label node-context-label--danger">
              Delete
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-icon
              name="chevron_right"
              size="xs"
              class="node-context-chevron"
            />
          </q-item-section>
        </q-item>
      </q-list>

      <q-separator class="node-context-sep" />

      <q-card-actions
        align="stretch"
        class="node-context-actions q-px-md q-pb-md q-pt-sm"
      >
        <q-btn
          v-close-popup
          unelevated
          no-caps
          class="node-context-cancel full-width"
          label="Cancel"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed, defineProps, defineEmits } from 'vue';

const props = defineProps({
  modelValue: Boolean,
  nodeItem: {
    type: Object,
    default: () => ({}),
  },
});

defineEmits(['update:modelValue', 'rename', 'delete']);

const displayName = computed(() => {
  const n = props.nodeItem?.name;
  return (typeof n === 'string' && n.trim()) ? n.trim() : 'Untitled node';
});
</script>

<style scoped>
.node-context-dialog :deep(.q-dialog__backdrop) {
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
}

.node-context-card {
  width: 100%;
  max-width: 200px;
  border-radius: 16px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.96) 0%, rgba(15, 23, 42, 0.88) 100%);
  box-shadow:
    0 24px 48px rgba(2, 6, 23, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

.node-context-header {
  padding-top: 20px;
}

.node-context-kicker {
  font-size: 11px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.6);
  margin-bottom: 6px;
}

.node-context-title {
  color: #e5e7eb;
  font-weight: 700;
  font-size: 17px;
  line-height: 1.25;
  letter-spacing: 0.01em;
  text-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
  word-break: break-word;
}

.node-context-sep {
  background: rgba(148, 163, 184, 0.14);
}

.node-context-list {
  background: transparent;
}

.node-context-list :deep(.q-separator) {
  background: rgba(148, 163, 184, 0.1);
}

.node-context-item {
  border-radius: 12px;
  margin: 4px 12px;
  padding: 10px 8px;
  min-height: 44px;
  color: #e2e8f0;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.12s ease;
}

.node-context-item:hover {
  background: rgba(56, 189, 248, 0.1);
}

.node-context-item:active {
  transform: scale(0.99);
}

.node-context-item--danger:hover {
  background: rgba(248, 113, 113, 0.12);
}

.node-context-icon--muted {
  color: rgba(148, 163, 184, 0.95);
}

.node-context-icon--danger {
  color: #f87171;
}

.node-context-label {
  color: #e2e8f0;
  font-weight: 600;
  font-size: 14px;
}

.node-context-label--danger {
  color: #fecaca;
}

.node-context-chevron {
  color: rgba(148, 163, 184, 0.55);
}

.node-context-actions {
  background: rgba(2, 6, 23, 0.35);
}

.node-context-cancel {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(2, 6, 23, 0.4);
  color: #e2e8f0;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 10px 16px;
}

.node-context-cancel:hover {
  border-color: rgba(56, 189, 248, 0.45);
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.08);
}
</style>
