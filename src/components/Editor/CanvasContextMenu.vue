<template>
  <q-menu
    ref="menuRef"
    no-parent-event
    touch-position
    class="canvas-context-menu"
    @show="attachOutsideClose"
    @hide="detachOutsideClose"
  >
    <q-list class="canvas-context-list" separator>
      <q-item clickable v-ripple class="canvas-context-item">
        <q-item-section avatar>
          <q-icon name="add_circle_outline" class="canvas-context-icon" size="sm" />
        </q-item-section>
        <q-item-section>
          <q-item-label class="canvas-context-label">Add node</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-icon name="keyboard_arrow_right" size="xs" class="canvas-context-icon" />
        </q-item-section>

        <q-menu
          anchor="top end"
          self="top start"
          class="canvas-context-menu canvas-context-submenu"
        >
          <q-list class="canvas-context-list" separator>
            <q-item
              v-for="cat in categoriesWithNodes"
              :key="cat.id"
              clickable
              v-ripple
              class="canvas-context-item"
            >
              <q-item-section avatar>
                <q-icon :name="cat.icon" size="sm" class="canvas-context-icon" />
              </q-item-section>
              <q-item-section>
                <q-item-label class="canvas-context-label">{{ cat.name }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-icon name="keyboard_arrow_right" size="xs" class="canvas-context-icon" />
              </q-item-section>

              <q-menu
                anchor="top end"
                self="top start"
                class="canvas-context-menu canvas-context-submenu"
              >
                <q-list class="canvas-context-list" separator>
                  <q-item
                    v-for="node in cat.nodeList"
                    :key="node.id"
                    v-close-popup
                    clickable
                    v-ripple
                    :disable="node.disabled"
                    class="canvas-context-item"
                    @click="$emit('add-node', node)"
                  >
                    <q-item-section avatar>
                      <span class="canvas-context-node-icon-wrap">
                        <img class="canvas-context-node-icon" :src="node.icon_url" />
                      </span>
                    </q-item-section>
                    <q-item-section>
                      <q-item-label class="canvas-context-label">{{ node.name }}</q-item-label>
                    </q-item-section>
                    <q-tooltip v-if="node.disabled" class="bg-grey-10 text-grey-2">
                      Disabled — unavailable to add
                    </q-tooltip>
                  </q-item>
                </q-list>
              </q-menu>
            </q-item>
          </q-list>
        </q-menu>
      </q-item>

      <q-item
        v-close-popup
        clickable
        v-ripple
        class="canvas-context-item canvas-context-item--danger"
        :disable="!canClearCanvas || disableClear"
        @click="$emit('clear-canvas')"
      >
        <q-item-section avatar>
          <q-icon
            name="clear_all"
            class="canvas-context-icon canvas-context-icon--danger"
            size="sm"
          />
        </q-item-section>
        <q-item-section>
          <q-item-label class="canvas-context-label canvas-context-label--danger">
            Clear canvas
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </q-menu>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue';

const props = defineProps({
  categories: {
    type: Array,
    default: () => [],
  },
  canClearCanvas: Boolean,
  disableClear: Boolean,
});

defineEmits(['add-node', 'clear-canvas']);

const menuRef = ref(null);

const categoriesWithNodes = computed(() => (props.categories || [])
  .map((cat) => ({ ...cat, nodeList: (cat.chunk_nodes || []).flat() }))
  .filter((cat) => cat.nodeList.length > 0));

/**
 * This menu (and its nested "Add node" submenus) is shown at the cursor via
 * an imperative .show(evt) rather than being nested inside a small trigger
 * element, so Quasar's built-in click-outside anchors to this component's
 * enclosing DOM node — effectively the whole editor page. Every click lands
 * "inside" that anchor, so the built-in close never fires. Track outside
 * clicks ourselves instead, checking against every open menu/submenu (they
 * all share the .canvas-context-menu class).
 */
let outsideCloseHandler = null;

function isInsideAnyContextMenu(target) {
  return Array.from(document.querySelectorAll('.canvas-context-menu'))
    .some((el) => el.contains(target));
}

function detachOutsideClose() {
  if (outsideCloseHandler) {
    document.removeEventListener('pointerdown', outsideCloseHandler, true);
    outsideCloseHandler = null;
  }
}

function attachOutsideClose() {
  detachOutsideClose();
  outsideCloseHandler = (evt) => {
    if (!isInsideAnyContextMenu(evt.target)) {
      menuRef.value?.hide();
    }
  };
  document.addEventListener('pointerdown', outsideCloseHandler, true);
}

onBeforeUnmount(detachOutsideClose);

function show(evt) {
  menuRef.value?.show(evt);
}

defineExpose({ show });
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.canvas-context-menu {
  border-radius: $enp-radius-dialog;
  border: 1px solid $enp-border;
  background: linear-gradient(165deg, $enp-slate-98 0%, $enp-slate-92 100%);
  box-shadow: 0 24px 48px $enp-shadow-dialog;
  backdrop-filter: blur(12px);
  overflow: hidden;
  font-size: 12px;
  color: $enp-text;
}

.canvas-context-list {
  background: transparent;
  padding-top: 4px;
  padding-bottom: 4px;
  min-width: 172px;
}

.canvas-context-list :deep(.q-separator) {
  background: rgba(148, 163, 184, 0.1);
}

.canvas-context-item {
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

.canvas-context-item :deep(.q-item__section--avatar) {
  min-width: 24px;
  padding-right: 6px;
}

.canvas-context-item :deep(.q-item__section--side) {
  padding-left: 6px;
}

.canvas-context-item:hover {
  background: $enp-accent-soft;
}

.canvas-context-item:active {
  transform: scale(0.99);
}

.canvas-context-item--danger:hover {
  background: rgba(248, 113, 113, 0.12);
}

.canvas-context-icon {
  color: $enp-icon-muted;
  font-size: 16px;
}

.canvas-context-icon--danger {
  color: #f87171;
}

.canvas-context-node-icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
  box-shadow: 0 1px 3px rgba(2, 6, 23, 0.35);
}

.canvas-context-node-icon {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.canvas-context-label {
  color: $enp-text;
  font-weight: 600;
  font-size: 12px;
  line-height: 1.3;
}

.canvas-context-label--danger {
  color: #fecaca;
}
</style>
