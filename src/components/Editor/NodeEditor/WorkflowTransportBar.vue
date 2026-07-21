<template>
  <div
    class="workflow-transport"
    role="toolbar"
    aria-label="Workflow execution"
    @mousedown.stop
    @click.stop
  >
    <div
      class="workflow-transport__panel"
      :class="transportPanelClass"
    >
      <div
        v-if="isWorkflowRunActive"
        class="workflow-transport__status"
        role="status"
        aria-live="polite"
      >
        <span
          class="workflow-transport__indicator"
          :class="transportIndicatorClass"
          aria-hidden="true"
        >
          <span class="workflow-transport__indicator-ring" />
          <span class="workflow-transport__indicator-dot" />
        </span>
        <span class="workflow-transport__status-text">{{ workflowRunStatusLabel }}</span>
      </div>

      <div
        v-if="isWorkflowRunActive"
        class="workflow-transport__divider"
        aria-hidden="true"
      />

      <div class="workflow-transport__actions">
        <q-btn
          v-if="canClearCanvas"
          flat
          dense
          no-caps
          icon="clear_all"
          label="Clear"
          aria-label="Clear all nodes and connections"
          class="workflow-transport__action workflow-transport__action--clear"
          :disable="isWorkflowRunActive || clearing"
          :loading="clearing"
          @click="$emit('clear')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            {{
              isWorkflowRunActive
                ? 'Stop the run before clearing'
                : 'Clear all nodes and connections'
            }}
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="canSaveCode"
          flat
          dense
          no-caps
          icon="code"
          label="Code"
          aria-label="Save code"
          class="workflow-transport__action workflow-transport__action--code"
          :class="{ 'workflow-transport__action--code-locked': saveCodeDisabled }"
          :disable="isWorkflowRunActive || saveCodeDisabled"
          @click="$emit('save-code')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            {{ codeButtonTooltip }}
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="canClearCanvas"
          flat
          dense
          no-caps
          icon="schedule"
          label="Schedule"
          aria-label="Schedule workflow"
          class="workflow-transport__action workflow-transport__action--schedule"
          :class="{ 'workflow-transport__action--schedule-locked': schedulerDisabled }"
          :disable="isWorkflowRunActive || schedulerDisabled"
          @click="$emit('schedule')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            {{ scheduleButtonTooltip }}
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="isWorkflowRunActive"
          flat
          dense
          no-caps
          icon="stop"
          label="Stop"
          aria-label="Stop workflow run"
          class="workflow-transport__action workflow-transport__action--stop"
          @click="$emit('stop')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            Stop run
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="workflowRunStatus === 'running'"
          flat
          dense
          no-caps
          icon="pause"
          label="Pause"
          aria-label="Pause workflow run"
          class="workflow-transport__action workflow-transport__action--pause"
          :disable="pauseRequested"
          @click="$emit('pause')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            {{ pauseRequested ? 'Pause requested…' : 'Pause before next node' }}
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="showUpgradeToPro"
          unelevated
          dense
          no-caps
          icon="workspace_premium"
          label="Upgrade to Pro"
          aria-label="Upgrade to Pro"
          class="workflow-transport__upgrade"
          @click="$emit('upgrade-to-pro')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            Unlock unlimited workflows, every node, and the AI assistant
          </q-tooltip>
        </q-btn>

        <q-btn
          v-if="showTransportPlay && canClearCanvas"
          unelevated
          dense
          no-caps
          icon="play_arrow"
          :label="transportPlayLabel"
          :aria-label="transportPlayTooltip"
          class="workflow-transport__primary"
          :class="{ 'workflow-transport__primary--resume': workflowRunStatus === 'paused' }"
          :loading="workflowRunStatus === 'pending'"
          @click="$emit('play')"
        >
          <q-tooltip
            class="workflow-transport__tooltip"
            anchor="bottom middle"
            self="top middle"
          >
            {{ transportPlayTooltip }}
          </q-tooltip>
        </q-btn>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  workflowRunStatus: { type: String, required: true },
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
  clearing: { type: Boolean, default: false },
  showUpgradeToPro: { type: Boolean, default: false },
});

defineEmits(['play', 'pause', 'stop', 'clear', 'save-code', 'schedule', 'upgrade-to-pro']);

const codeButtonTooltip = computed(() => {
  if (props.saveCodeDisabled) {
    return 'Code export is not available on your plan. Upgrade to Pro to unlock it.';
  }
  if (props.isWorkflowRunActive) {
    return 'Stop the run before exporting code';
  }
  return 'Export workflow as Python or Jupyter notebook';
});

const scheduleButtonTooltip = computed(() => {
  if (props.schedulerDisabled) {
    return 'Scheduling is not available on your plan. Upgrade to Pro to unlock it.';
  }
  if (props.isWorkflowRunActive) {
    return 'Stop the run before scheduling';
  }
  return 'Schedule this workflow to run automatically';
});
</script>

<style scoped>
.workflow-transport {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 30;
  max-width: min(420px, calc(100% - 28px));
}

.workflow-transport__panel {
  display: flex;
  align-items: center;
  gap: 0;
  min-height: 40px;
  padding: 4px;
  border-radius: 14px;
  border: 1px solid rgba(147, 197, 253, 0.22);
  background: rgba(2, 6, 23, 0.82);
  backdrop-filter: blur(12px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.05),
    0 10px 28px rgba(2, 6, 23, 0.55),
    0 0 0 1px rgba(15, 23, 42, 0.4);
  transition:
    border-color 0.22s ease,
    box-shadow 0.22s ease,
    background 0.22s ease;
}

.workflow-transport__panel--idle {
  padding: 3px;
}

.workflow-transport__panel--active {
  border-color: rgba(56, 189, 248, 0.32);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.06),
    0 12px 32px rgba(2, 6, 23, 0.6),
    0 0 0 1px rgba(56, 189, 248, 0.12);
}

.workflow-transport__status {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 10px 0 8px;
}

.workflow-transport__indicator {
  position: relative;
  flex-shrink: 0;
  width: 10px;
  height: 10px;
}

.workflow-transport__indicator-ring {
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  opacity: 0;
  transform: scale(0.6);
}

.workflow-transport__indicator-dot {
  position: absolute;
  inset: 1px;
  border-radius: 50%;
  background: #94a3b8;
  box-shadow: 0 0 6px rgba(148, 163, 184, 0.45);
}

.workflow-transport__indicator--pending .workflow-transport__indicator-dot,
.workflow-transport__indicator--pausing .workflow-transport__indicator-dot {
  background: #fbbf24;
  box-shadow: 0 0 8px rgba(251, 191, 36, 0.55);
}

.workflow-transport__indicator--running .workflow-transport__indicator-dot {
  background: #4ade80;
  box-shadow: 0 0 8px rgba(74, 222, 128, 0.55);
}

.workflow-transport__indicator--paused .workflow-transport__indicator-dot {
  background: #fbbf24;
  box-shadow: 0 0 6px rgba(251, 191, 36, 0.45);
}

.workflow-transport__indicator--pending .workflow-transport__indicator-ring,
.workflow-transport__indicator--running .workflow-transport__indicator-ring,
.workflow-transport__indicator--pausing .workflow-transport__indicator-ring {
  opacity: 1;
  animation: workflow-transport-pulse 1.6s ease-out infinite;
}

.workflow-transport__indicator--pending .workflow-transport__indicator-ring {
  background: rgba(251, 191, 36, 0.28);
}

.workflow-transport__indicator--running .workflow-transport__indicator-ring {
  background: rgba(74, 222, 128, 0.28);
}

.workflow-transport__indicator--pausing .workflow-transport__indicator-ring {
  background: rgba(251, 191, 36, 0.28);
}

@keyframes workflow-transport-pulse {
  0% {
    opacity: 0.75;
    transform: scale(0.55);
  }
  70% {
    opacity: 0;
    transform: scale(1.45);
  }
  100% {
    opacity: 0;
    transform: scale(1.45);
  }
}

.workflow-transport__status-text {
  min-width: 0;
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.workflow-transport__divider {
  width: 1px;
  align-self: stretch;
  margin: 6px 2px;
  background: linear-gradient(
    180deg,
    transparent,
    rgba(148, 163, 184, 0.35) 20%,
    rgba(148, 163, 184, 0.35) 80%,
    transparent
  );
}

.workflow-transport__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  padding-right: 2px;
}

.workflow-transport__action {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  transition:
    color 0.16s ease,
    background 0.16s ease,
    transform 0.12s ease;
}

.workflow-transport__action :deep(.q-icon) {
  font-size: 17px;
}

.workflow-transport__action--pause:hover:not(.disabled) {
  color: #fde68a;
  background: rgba(251, 191, 36, 0.12);
}

.workflow-transport__action--stop:hover:not(.disabled) {
  color: #fca5a5;
  background: rgba(248, 113, 113, 0.14);
}

.workflow-transport__action--clear:hover:not(.disabled) {
  color: #fdba74;
  background: rgba(251, 146, 60, 0.14);
}

.workflow-transport__action--code:hover:not(.disabled) {
  color: #93c5fd;
  background: rgba(96, 165, 250, 0.14);
}

.workflow-transport__action--schedule:hover:not(.disabled) {
  color: #c4b5fd;
  background: rgba(167, 139, 250, 0.14);
}

.workflow-transport__action--code-locked.disabled,
.workflow-transport__action--code.disabled {
  opacity: 0.42;
  filter: grayscale(0.55);
  color: rgba(148, 163, 184, 0.72) !important;
}

.workflow-transport__action--schedule-locked.disabled,
.workflow-transport__action--schedule.disabled {
  opacity: 0.42;
  filter: grayscale(0.55);
  color: rgba(148, 163, 184, 0.72) !important;
}

.workflow-transport__action:focus-visible,
.workflow-transport__primary:focus-visible {
  outline: 2px solid rgba(56, 189, 248, 0.75);
  outline-offset: 2px;
}

.workflow-transport__action:active:not(.disabled) {
  transform: translateY(1px);
}

.workflow-transport__upgrade {
  min-height: 32px;
  margin-right: 2px;
  padding: 0 12px;
  border-radius: 10px;
  color: #2b1600;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.01em;
  background: linear-gradient(135deg, #ffd54f 0%, #ff9800 55%, #f57c00 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.32),
    0 4px 14px rgba(245, 124, 0, 0.35);
  transition: filter 0.16s ease, transform 0.12s ease;
}

.workflow-transport__upgrade :deep(.q-icon) {
  font-size: 16px;
  color: #2b1600;
}

.workflow-transport__upgrade:hover {
  filter: brightness(1.06);
}

.workflow-transport__upgrade:active {
  transform: translateY(1px);
}

.workflow-transport__primary {
  min-height: 34px;
  padding: 0 14px;
  border-radius: 11px;
  color: #052e16;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: none;
  background: linear-gradient(135deg, #4ade80 0%, #22c55e 52%, #16a34a 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 4px 14px rgba(34, 197, 94, 0.35);
  transition:
    filter 0.16s ease,
    transform 0.12s ease,
    box-shadow 0.16s ease;
}

.workflow-transport__primary :deep(.q-icon) {
  font-size: 18px;
  color: #052e16;
}

.workflow-transport__primary:hover:not(.disabled) {
  filter: brightness(1.06);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.32),
    0 6px 18px rgba(34, 197, 94, 0.42);
}

.workflow-transport__primary--resume {
  color: #422006;
  background: linear-gradient(135deg, #fde68a 0%, #fbbf24 52%, #f59e0b 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    0 4px 14px rgba(245, 158, 11, 0.32);
}

.workflow-transport__primary--resume :deep(.q-icon) {
  color: #422006;
}

.workflow-transport__primary--resume:hover:not(.disabled) {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.34),
    0 6px 18px rgba(245, 158, 11, 0.4);
}

.workflow-transport__primary:active:not(.disabled) {
  transform: translateY(1px);
}

.workflow-transport__primary.disabled,
.workflow-transport__action.disabled {
  opacity: 0.45;
}

.workflow-transport__tooltip {
  background: #0f172a !important;
  color: #e2e8f0 !important;
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 11px;
  letter-spacing: 0.01em;
}

@media (max-width: 599px) {
  .workflow-transport {
    top: 10px;
    right: 10px;
    max-width: calc(100% - 20px);
  }

  .workflow-transport__status {
    padding-left: 6px;
    max-width: 38vw;
  }

  .workflow-transport__status-text {
    font-size: 11px;
  }

  .workflow-transport__action :deep(.q-btn__content span:not(.q-icon)) {
    display: none;
  }

  .workflow-transport__action {
    min-width: 34px;
    padding: 0 8px;
  }

  .workflow-transport__primary {
    padding: 0 12px;
  }
}
</style>
