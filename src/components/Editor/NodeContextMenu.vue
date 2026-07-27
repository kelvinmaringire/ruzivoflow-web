<template>
  <q-menu
    ref="menuRef"
    no-parent-event
    touch-position
    class="node-context-menu"
    @show="attachOutsideClose"
    @hide="detachOutsideClose"
  >
    <div class="node-context-header">
      <div class="node-context-kicker">Node actions</div>
      <div class="node-context-title">{{ displayName }}</div>
    </div>

    <q-separator class="node-context-sep" />

    <q-list class="node-context-list q-py-xs" separator>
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
      </q-item>

      <q-item
        v-close-popup
        clickable
        v-ripple
        class="node-context-item"
        @click="handleDuplicate"
      >
        <q-item-section avatar>
          <q-icon
            name="content_copy"
            class="node-context-icon node-context-icon--muted"
            size="sm"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="node-context-label">Duplicate</q-item-label>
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
      </q-item>
    </q-list>
  </q-menu>

  <q-dialog
    v-model="renameDialogOpen"
    class="node-rename-dialog"
    :style="canvasAnchorStyle"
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
      <q-card-section class="node-rename-body q-pt-none q-pb-sm">
        <q-input
          v-model="renameDraft"
          dense
          filled
          dark
          maxlength="15"
          counter
          :disable="renameSaving"
          class="node-rename-input"
          @keyup.enter="submitRename"
        />
      </q-card-section>
      <q-card-actions align="stretch" class="node-rename-actions q-px-sm q-pb-sm">
        <div class="row q-col-gutter-xs full-width">
          <div class="col-6">
            <q-btn
              dense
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
              dense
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
  computed, ref, nextTick, watch, onUnmounted,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

const props = defineProps({
  nodeItem: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['open', 'delete', 'duplicate']);

const $q = useQuasar();
const editorStore = useEditorStore();

const menuRef = ref(null);

/**
 * Shown at the cursor via an imperative .show(evt) rather than nested inside a
 * small trigger element, so Quasar's built-in click-outside anchors to this
 * component's enclosing DOM node — effectively the whole editor page. Every
 * click lands "inside" that anchor, so the built-in close never fires. Track
 * outside clicks ourselves instead (mirrors CanvasContextMenu.vue).
 */
let outsideCloseHandler = null;

function detachOutsideClose() {
  if (outsideCloseHandler) {
    document.removeEventListener('pointerdown', outsideCloseHandler, true);
    outsideCloseHandler = null;
  }
}

function isInsideNodeContextMenu(target) {
  return Array.from(document.querySelectorAll('.node-context-menu'))
    .some((el) => el.contains(target));
}

function attachOutsideClose() {
  detachOutsideClose();
  outsideCloseHandler = (evt) => {
    if (!isInsideNodeContextMenu(evt.target)) {
      menuRef.value?.hide();
    }
  };
  document.addEventListener('pointerdown', outsideCloseHandler, true);
}

const renameDialogOpen = ref(false);
const renameDraft = ref('');
const renameSaving = ref(false);
/** Snapshot when opening rename so the PUT still targets the correct row after the menu closes. */
const pendingRenameItem = ref(null);
const canvasAnchorStyle = ref({});

let canvasAnchorListener = null;

function syncCanvasAnchor() {
  const canvas = document.getElementById('canvas');
  if (!canvas) {
    canvasAnchorStyle.value = {};
    return;
  }
  const rect = canvas.getBoundingClientRect();
  canvasAnchorStyle.value = {
    '--node-ctx-left': `${rect.left + rect.width / 2}px`,
    '--node-ctx-top': `${rect.top + rect.height / 2}px`,
    '--node-canvas-left': `${rect.left}px`,
    '--node-canvas-top': `${rect.top}px`,
    '--node-canvas-width': `${rect.width}px`,
    '--node-canvas-height': `${rect.height}px`,
  };
}

function startCanvasAnchorTracking() {
  syncCanvasAnchor();
  if (canvasAnchorListener) return;
  canvasAnchorListener = () => syncCanvasAnchor();
  window.addEventListener('resize', canvasAnchorListener, { passive: true });
  window.addEventListener('scroll', canvasAnchorListener, true);
}

function stopCanvasAnchorTracking() {
  if (!canvasAnchorListener) return;
  window.removeEventListener('resize', canvasAnchorListener);
  window.removeEventListener('scroll', canvasAnchorListener, true);
  canvasAnchorListener = null;
}

watch(
  () => renameDialogOpen.value,
  (active) => {
    if (!active) {
      stopCanvasAnchorTracking();
      return;
    }
    nextTick(() => startCanvasAnchorTracking());
  },
);

onUnmounted(() => {
  stopCanvasAnchorTracking();
  detachOutsideClose();
});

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

function handleDuplicate() {
  if (!props.nodeItem?.id) return;
  emit('duplicate', props.nodeItem);
}

function startRename() {
  if (!props.nodeItem?.id) return;
  pendingRenameItem.value = props.nodeItem;
  renameDraft.value = initialRenameDraft(props.nodeItem);
  menuRef.value?.hide();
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

function show(evt) {
  menuRef.value?.show(evt);
}

defineExpose({ show });
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-rename-dialog :deep(.q-dialog__backdrop) {
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(8px);
  position: fixed;
  left: var(--node-canvas-left, 0);
  top: var(--node-canvas-top, 0);
  width: var(--node-canvas-width, 100%);
  height: var(--node-canvas-height, 100%);
  right: auto;
  bottom: auto;
}

.node-rename-dialog :deep(.q-dialog__inner) {
  position: fixed;
  left: var(--node-ctx-left, 50%);
  top: var(--node-ctx-top, 50%);
  transform: translate(-50%, -50%);
  align-items: center;
  justify-content: center;
  padding: 0;
  width: auto;
  max-width: none;
  max-height: none;
  pointer-events: none;
}

.node-rename-dialog :deep(.q-dialog__inner > *) {
  pointer-events: auto;
}

%node-floating-card {
  flex: 0 0 auto;
  border-radius: $enp-radius-dialog;
  border: 1px solid $enp-border;
  background: linear-gradient(165deg, $enp-slate-98 0%, $enp-slate-92 100%);
  box-shadow: 0 24px 48px $enp-shadow-dialog;
  backdrop-filter: blur(12px);
  overflow: hidden;
  font-size: 12px;
  color: $enp-text;
}

.node-rename-card {
  @extend %node-floating-card;
  width: 248px;
  max-width: 248px;
}

.node-rename-header,
.node-context-header {
  padding: 10px 12px 6px;
}

.node-rename-body {
  padding-left: 12px;
  padding-right: 12px;
}

.node-rename-hint {
  font-size: 10px;
  line-height: 1.4;
  color: $enp-muted;
}

.node-rename-input {
  font-size: 12px;
}

.node-rename-input :deep(.q-field__control) {
  color: $enp-text;
  min-height: 32px;
}

.node-rename-input :deep(.q-field__native),
.node-rename-input :deep(.q-field__input) {
  font-size: 12px;
}

.node-rename-input :deep(.q-field__label) {
  font-size: 11px;
}

.node-rename-input :deep(.q-field__counter) {
  font-size: 10px;
}

.node-rename-actions {
  background: $enp-deep-35;
}

.node-rename-card :deep(.q-btn) {
  font-size: 11px;
  min-height: 30px;
}

.node-context-menu {
  @extend %node-floating-card;
}

.node-context-kicker {
  font-size: 9px;
  line-height: 1.2;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.6);
  margin-bottom: 4px;
}

.node-context-title {
  color: $enp-text-bright;
  font-weight: 700;
  font-size: 13px;
  line-height: 1.25;
  letter-spacing: 0.02em;
  word-break: break-word;
}

.node-context-sep {
  background: $enp-border-soft;
}

.node-context-list {
  background: transparent;
  padding-top: 4px;
  padding-bottom: 4px;
  min-width: 152px;
}

.node-context-list :deep(.q-separator) {
  background: rgba(148, 163, 184, 0.1);
}

.node-context-item {
  border-radius: $enp-radius-sm;
  margin: 2px 8px;
  padding: 6px 6px;
  min-height: 32px;
  color: $enp-text;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.12s ease;
}

.node-context-item :deep(.q-item__section--avatar) {
  min-width: 24px;
  padding-right: 6px;
}

.node-context-item:hover {
  background: $enp-accent-soft;
}

.node-context-item:active {
  transform: scale(0.99);
}

.node-context-item--danger:hover {
  background: rgba(248, 113, 113, 0.12);
}

.node-context-icon--muted {
  color: $enp-icon-muted;
  font-size: 16px;
}

.node-context-icon--danger {
  color: #f87171;
  font-size: 16px;
}

.node-context-label {
  color: $enp-text;
  font-weight: 600;
  font-size: 12px;
  line-height: 1.3;
}

.node-context-label--danger {
  color: #fecaca;
}

.node-context-cancel {
  border-radius: $enp-radius-sm;
  border: 1px solid $enp-border-chip;
  background: $enp-deep-40;
  color: $enp-text;
  font-weight: 600;
  font-size: 11px;
  letter-spacing: 0.02em;
  min-height: 30px;
  padding: 4px 12px;
}

.node-context-cancel:hover {
  border-color: rgba(56, 189, 248, 0.45);
  color: $enp-accent;
  background: $enp-accent-soft;
}
</style>
