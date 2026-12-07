<template>
  <div class="canvas-column">
    <div
      v-if="nodeItems"
      id="canvas"
      class="jtk-demo-canvas canvas-wide flowchart-demo jtk-surface
        jtk-surface-nopan node-editor-canvas"
      :class="{ 'is-drag-over': isCanvasDragOver }"
      @dragover="onDragOver($event)"
      @dragenter="onDragEnter($event)"
      @dragleave="onDragLeave($event)"
      @drop="onDrop($event)"
      @contextmenu.self.prevent="$emit('canvas-contextmenu', $event)"
    >
      <WorkflowTransportBar
        :workflow-run-status="workflowRunStatus"
        :pause-requested="pauseRequested"
        :is-workflow-run-active="isWorkflowRunActive"
        :workflow-run-status-label="workflowRunStatusLabel"
        :transport-panel-class="transportPanelClass"
        :transport-indicator-class="transportIndicatorClass"
        :show-transport-play="showTransportPlay"
        :transport-play-label="transportPlayLabel"
        :transport-play-tooltip="transportPlayTooltip"
        :can-clear-canvas="canClearCanvas"
        :can-save-code="canSaveCode"
        :save-code-disabled="saveCodeDisabled"
        :scheduler-disabled="schedulerDisabled"
        :show-upgrade-to-pro="showUpgradeToPro"
        @play="$emit('play')"
        @pause="$emit('pause')"
        @stop="$emit('stop')"
        @save-code="$emit('save-code')"
        @schedule="$emit('schedule')"
        @upgrade-to-pro="$emit('upgrade-to-pro')"
      />

      <div v-if="!hasCanvasNodes" class="canvas-drop-hint">
        Drag and drop nodes here, or right-click to add one
      </div>

      <div
        v-for="(nodeItem, index) in visibleNodeItems"
        :key="nodeItem.id || index"
        :id="nodeItem.html_id"
        class="window jtk-node absolute"
        :style="nodeItem.style_object"
        @pointerenter="$emit('node-prefetch', nodeItem)"
        @dblclick="$emit('node-dblclick', nodeItem)"
        @contextmenu.prevent="$emit('node-contextmenu', $event, nodeItem)"
      >
        <img class="node-icon" :src="nodeItem.icon_url" />
        <span class="node-title">{{ nodeItem.name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import WorkflowTransportBar from './WorkflowTransportBar.vue';

const HIDDEN_CANVAS_ORIGINAL_IDS = new Set([
  'save_code',
  'savecode',
  'scheduler',
  'save_pipeline',
  'load_pipeline',
]);

function isHiddenCanvasNodeItem(nodeItem) {
  const originalId = String(nodeItem?.original_id || '').toLowerCase();
  return HIDDEN_CANVAS_ORIGINAL_IDS.has(originalId);
}

const props = defineProps({
  nodeItems: {
    type: Array,
    default: null,
  },
  isCanvasDragOver: {
    type: Boolean,
    default: false,
  },
  workflowRunStatus: { type: String, default: 'idle' },
  pauseRequested: { type: Boolean, default: false },
  isWorkflowRunActive: { type: Boolean, default: false },
  workflowRunStatusLabel: { type: String, default: '' },
  transportPanelClass: { type: Object, default: () => ({}) },
  transportIndicatorClass: { type: String, default: '' },
  showTransportPlay: { type: Boolean, default: false },
  transportPlayLabel: { type: String, default: 'Run' },
  transportPlayTooltip: { type: String, default: '' },
  canClearCanvas: { type: Boolean, default: false },
  canSaveCode: { type: Boolean, default: false },
  saveCodeDisabled: { type: Boolean, default: false },
  schedulerDisabled: { type: Boolean, default: false },
  showUpgradeToPro: { type: Boolean, default: false },
  onDragOver: {
    type: Function,
    required: true,
  },
  onDragEnter: {
    type: Function,
    required: true,
  },
  onDragLeave: {
    type: Function,
    required: true,
  },
  onDrop: {
    type: Function,
    required: true,
  },
});

defineEmits(['node-prefetch', 'node-dblclick', 'node-contextmenu', 'canvas-contextmenu', 'play', 'pause', 'stop', 'save-code', 'schedule', 'upgrade-to-pro']);

const visibleNodeItems = computed(() => {
  if (!Array.isArray(props.nodeItems)) return [];
  return props.nodeItems.filter((item) => !isHiddenCanvasNodeItem(item));
});

const hasCanvasNodes = computed(() => visibleNodeItems.value.length > 0);
</script>

<style scoped>
.canvas-column {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.node-editor-canvas {
  height: calc(100vh - 68px);
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(147, 197, 253, 0.25);
  border-radius: 16px;
  background-color: #0f172a;
  background-image:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px);
  background-size: 24px 24px;
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.6), 0 10px 30px rgba(2, 6, 23, 0.35);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

.node-editor-canvas.is-drag-over {
  border-color: #38bdf8;
  background-color: #0a192f;
  box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.45), 0 0 0 4px rgba(56, 189, 248, 0.15);
}

.canvas-drop-hint {
  position: absolute;
  left: 50%;
  top: 16px;
  transform: translateX(-50%);
  z-index: 5;
  pointer-events: none;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px dashed rgba(125, 211, 252, 0.65);
  background: rgba(2, 6, 23, 0.7);
  color: #cbd5e1;
  font-size: 12px;
  letter-spacing: 0.03em;
}
</style>
