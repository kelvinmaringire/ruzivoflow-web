<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :maximized="maximizedToggle"
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card
      class="node-info-dialog"
      :class="{ 'node-info-dialog--maximized': maximizedToggle }"
    >
      <q-bar class="node-info-dialog__bar">
        <q-space />
        <q-btn
          dense
          flat
          :icon="maximizedToggle ? 'filter_none' : 'crop_square'"
          @click="maximizedToggle = !maximizedToggle"
        >
          <q-tooltip class="bg-white text-primary">
            {{ maximizedToggle ? 'Restore down' : 'Maximize' }}
          </q-tooltip>
        </q-btn>
        <q-btn dense flat icon="close" v-close-popup>
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="node-info-dialog__head">
        <div class="row items-center no-wrap">
          <div class="col min-width-0">
            <div class="node-info-dialog__kicker">{{ kicker }}</div>
            <div class="text-subtitle2 node-info-dialog__title">{{ nodeItem.name }}</div>
          </div>
          <q-btn
            v-if="panelComponent"
            flat
            no-caps
            color="warning"
            icon="clear_all"
            :label="clearLabel"
            class="node-info-dialog__clear q-ml-sm"
            :loading="clearingPanel"
            @click="onClearPanelConfiguration"
          />
        </div>
      </q-card-section>

      <q-card-section class="node-info-dialog__body">
        <component
          v-if="panelComponent"
          ref="panelRef"
          :is="panelComponent"
          :nodeItemId="nodeItem.id"
          v-bind="panelProps"
        />
        <div
          v-else
          class="editor-node-panel node-info-dialog__unknown"
        >
          <div class="editor-node-empty text-center q-pa-lg">
            <q-icon
              name="extension_off"
              size="2em"
              class="q-mb-sm"
            />
            <div class="text-body2">
              No configuration panel is available for this node type
              ({{ nodeItem.original_name || nodeItem.original_id || 'unknown' }}).
            </div>
          </div>
        </div>
      </q-card-section>

    </q-card>
  </q-dialog>
</template>

<script setup>
import {
  ref, computed, h, defineAsyncComponent,
} from 'vue';
import { QSpinnerDots, QIcon } from 'quasar';
import { resolvePanelKey, panelLoaders } from 'src/components/Editor/nodePanels';

const props = defineProps({
  modelValue: Boolean,
  nodeItem: Object,
  /** Small heading above the title. */
  kicker: { type: String, default: 'Configuration' },
  /** Label of the button that calls the panel's `clearConfiguration`. */
  clearLabel: { type: String, default: 'Clear' },
  /** Extra props and listeners (onX) for the panel, beyond nodeItemId. */
  panelProps: { type: Object, default: () => ({}) },
});

const maximizedToggle = ref(false);
const panelRef = ref(null);
const clearingPanel = ref(false);

defineEmits(['update:modelValue']);

/** Placeholder shown while a panel chunk is still in flight. */
const PanelLoading = {
  name: 'NodePanelLoading',
  // `nodeItemId` is aimed at the real panel; don't leak it onto this placeholder.
  inheritAttrs: false,
  render: () => h('div', { class: 'editor-node-panel node-info-dialog__pending' }, [
    h('div', { class: 'editor-node-placeholder text-center q-pa-lg' }, [
      h(QSpinnerDots, { size: '2em' }),
      h('div', { class: 'text-body2 q-mt-sm' }, 'Loading configuration…'),
    ]),
  ]),
};

/** Shown when the panel chunk fails to download (offline, stale deploy, timeout). */
const PanelLoadFailed = {
  name: 'NodePanelLoadFailed',
  // `nodeItemId` is aimed at the real panel; don't leak it onto this placeholder.
  inheritAttrs: false,
  render: () => h('div', { class: 'editor-node-panel node-info-dialog__pending' }, [
    h('div', { class: 'editor-node-empty text-center q-pa-lg' }, [
      h(QIcon, { name: 'sync_problem', size: '2em', class: 'q-mb-sm' }),
      h('div', { class: 'text-body2' }, 'Could not load this node’s configuration panel. Check your connection and reopen the node.'),
    ]),
  ]),
};

/**
 * Async wrappers are cached per panel key. `defineAsyncComponent` returns a new
 * component definition on every call, and handing `<component :is>` a fresh one
 * each render would remount the panel — discarding whatever the user had typed.
 */
const asyncPanels = new Map();

function getAsyncPanel(key) {
  if (!asyncPanels.has(key)) {
    asyncPanels.set(key, defineAsyncComponent({
      loader: panelLoaders[key],
      loadingComponent: PanelLoading,
      errorComponent: PanelLoadFailed,
      // Hovering a node prefetches its chunk, so most opens resolve immediately;
      // the delay keeps the spinner from flashing on those.
      delay: 150,
      timeout: 30000,
    }));
  }
  return asyncPanels.get(key);
}

const panelComponent = computed(() => {
  const key = resolvePanelKey(props.nodeItem);
  return key ? getAsyncPanel(key) : null;
});

/** A panel's clearConfiguration may return a promise (e.g. it asks first). */
async function onClearPanelConfiguration() {
  if (clearingPanel.value || !panelRef.value?.clearConfiguration) return;
  clearingPanel.value = true;
  try {
    await panelRef.value.clearConfiguration();
  } finally {
    clearingPanel.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-info-dialog__clear {
  flex-shrink: 0;
}

.node-info-dialog__clear:hover {
  background: rgba(251, 191, 36, 0.12);
}

// Compact typography and controls inside nested node panels
.node-info-dialog :deep(.text-h4) { font-size: 1.125rem; line-height: 1.3; }
.node-info-dialog :deep(.text-h5) { font-size: 1rem; line-height: 1.3; }
.node-info-dialog :deep(.text-h6) { font-size: 0.9375rem; line-height: 1.3; }
.node-info-dialog :deep(.text-subtitle1) { font-size: 0.875rem; line-height: 1.35; }
.node-info-dialog :deep(.text-subtitle2) { font-size: 0.8125rem; line-height: 1.35; }
.node-info-dialog :deep(.text-body1) { font-size: 0.8125rem; line-height: 1.4; }
.node-info-dialog :deep(.text-body2) { font-size: 0.75rem; line-height: 1.4; }
.node-info-dialog :deep(.text-caption) { font-size: 0.6875rem; line-height: 1.35; }

.node-info-dialog :deep(.editor-node-panel) {
  padding: 8px;
  min-height: min(360px, 50vh);
}

.node-info-dialog :deep(.q-field) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-field__label) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-field__native),
.node-info-dialog :deep(.q-field__input) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-btn) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-btn .q-icon) {
  font-size: 1.15em;
  color: inherit;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn) {
  min-height: 36px;
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 600;
}

.node-info-dialog :deep(.node-info-dialog__clear.q-btn .q-icon) {
  font-size: 1.35em;
}

.node-info-dialog :deep(.q-table) {
  font-size: 11px;
}

.node-info-dialog :deep(.q-table th),
.node-info-dialog :deep(.q-table td),
.node-info-dialog :deep(.editor-node-panel .table-container th),
.node-info-dialog :deep(.editor-node-panel .table-container td) {
  padding: 4px 8px;
  font-size: 11px;
}

.node-info-dialog :deep(.q-item__label) {
  font-size: 12px;
}

.node-info-dialog :deep(.q-item__label--caption) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-intro) {
  font-size: 11px;
}

.node-info-dialog :deep(.editor-node-intro__text) {
  font-size: 0.75rem;
}

.node-info-dialog :deep(.q-chip) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-panel .response-body-pretty),
.node-info-dialog :deep(.editor-node-panel .response-body-raw) {
  font-size: 10px;
}

.node-info-dialog :deep(.editor-node-placeholder),
.node-info-dialog :deep(.editor-node-empty) {
  padding: 12px;
  min-height: min(160px, 22vh);
}
</style>
