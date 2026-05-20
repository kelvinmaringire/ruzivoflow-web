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
          @click="handleOpen"
        >
          <q-item-section avatar>
            <q-icon
              name="open_in_new"
              class="node-context-icon node-context-icon--muted"
              size="sm"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label class="node-context-label">Open</q-item-label>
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
          clickable
          v-ripple
          class="node-context-item"
          @click="startRename"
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

  <q-dialog
    v-model="renameDialogOpen"
    class="node-rename-dialog"
    transition-show="jump-down"
    transition-hide="jump-up"
    @hide="onRenameDialogHide"
  >
    <q-card class="node-rename-card">
      <q-card-section class="node-rename-header q-pb-sm">
        <div class="node-context-kicker">Rename node</div>
        <div class="node-context-title">New display name</div>
        <div class="node-rename-hint q-mt-xs">
          Up to 15 characters. The template label (original name) stays on the server.
        </div>
      </q-card-section>
      <q-separator class="node-context-sep" />
      <q-card-section>
        <q-input
          v-model="renameDraft"
          dense
          outlined
          dark
          maxlength="15"
          counter
          :disable="renameSaving"
          class="node-rename-input"
          @keyup.enter="submitRename"
        />
      </q-card-section>
      <q-card-actions align="stretch" class="node-rename-actions q-px-md q-pb-md">
        <div class="row q-col-gutter-sm full-width">
          <div class="col-6">
            <q-btn
              unelevated
              no-caps
              class="node-context-cancel full-width"
              label="Cancel"
              :disable="renameSaving"
              @click="renameDialogOpen = false"
            />
          </div>
          <div class="col-6">
            <q-btn
              unelevated
              no-caps
              color="primary"
              class="full-width"
              label="Save"
              :loading="renameSaving"
              @click="submitRename"
            />
          </div>
        </div>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import {
  computed, defineProps, defineEmits, ref, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

const props = defineProps({
  modelValue: Boolean,
  nodeItem: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['update:modelValue', 'open', 'delete']);

const $q = useQuasar();
const editorStore = useEditorStore();

const renameDialogOpen = ref(false);
const renameDraft = ref('');
const renameSaving = ref(false);
/** Snapshot when opening rename so the PUT still targets the correct row after the menu closes. */
const pendingRenameItem = ref(null);

const displayName = computed(() => {
  const n = props.nodeItem?.name;
  return (typeof n === 'string' && n.trim()) ? n.trim() : 'Untitled node';
});

function initialRenameDraft(item) {
  const raw = item?.name;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().slice(0, 15);
  }
  const orig = item?.original_name;
  if (typeof orig === 'string' && orig.trim()) {
    return orig.trim().slice(0, 15);
  }
  return '';
}

function handleOpen() {
  if (!props.nodeItem?.id) return;
  emit('open', props.nodeItem);
}

function startRename() {
  if (!props.nodeItem?.id) return;
  pendingRenameItem.value = props.nodeItem;
  renameDraft.value = initialRenameDraft(props.nodeItem);
  emit('update:modelValue', false);
  nextTick(() => {
    renameDialogOpen.value = true;
  });
}

async function submitRename() {
  const item = pendingRenameItem.value;
  const name = renameDraft.value.trim().slice(0, 15);
  if (!item?.id) return;
  if (!name) {
    $q.notify({
      type: 'warning',
      message: 'Enter a name (1–15 characters).',
      position: 'top',
    });
    return;
  }
  renameSaving.value = true;
  try {
    await editorStore.renameNodeItem(item, name);
    $q.notify({
      type: 'positive',
      message: 'Node renamed.',
      position: 'top',
    });
    renameDialogOpen.value = false;
  } catch (err) {
    const cap = err?.response?.data;
    const detail = typeof cap === 'string' ? cap : cap?.detail;
    const firstKey = cap && typeof cap === 'object' ? Object.keys(cap)[0] : null;
    const firstMsg = firstKey && Array.isArray(cap[firstKey]) ? cap[firstKey][0] : null;
    $q.notify({
      type: 'negative',
      message: 'Could not rename node.',
      caption: detail || firstMsg || err?.message || undefined,
      position: 'top',
    });
  } finally {
    renameSaving.value = false;
  }
}

function onRenameDialogHide() {
  pendingRenameItem.value = null;
}
</script>

<style scoped>
.node-context-dialog :deep(.q-dialog__backdrop) {
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
}

.node-rename-dialog :deep(.q-dialog__backdrop) {
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
}

.node-rename-card {
  width: 100%;
  min-width: 280px;
  max-width: 340px;
  border-radius: 16px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.96) 0%, rgba(15, 23, 42, 0.88) 100%);
  box-shadow:
    0 24px 48px rgba(2, 6, 23, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(12px);
  overflow: hidden;
}

.node-rename-header {
  padding-top: 20px;
}

.node-rename-hint {
  font-size: 12px;
  line-height: 1.45;
  color: rgba(148, 163, 184, 0.9);
}

.node-rename-input :deep(.q-field__control) {
  color: #e2e8f0;
}

.node-rename-actions {
  background: rgba(2, 6, 23, 0.35);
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
