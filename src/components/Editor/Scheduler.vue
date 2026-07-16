<template>
  <q-dialog
    v-model="open"
    :maximized="maximized"
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card
      class="node-info-dialog"
      :class="{ 'node-info-dialog--maximized': maximized }"
    >
      <q-bar class="node-info-dialog__bar">
        <q-space />
        <q-btn
          dense
          flat
          :icon="maximized ? 'filter_none' : 'crop_square'"
          @click="maximized = !maximized"
        >
          <q-tooltip class="bg-white text-primary">
            {{ maximized ? 'Restore down' : 'Maximize' }}
          </q-tooltip>
        </q-btn>
        <q-btn
          dense
          flat
          icon="close"
          v-close-popup
        >
          <q-tooltip class="bg-white text-primary">Close</q-tooltip>
        </q-btn>
      </q-bar>

      <q-card-section class="node-info-dialog__head">
        <div class="row items-center no-wrap">
          <div class="col min-width-0">
            <div class="node-info-dialog__kicker">Automate</div>
            <div class="text-subtitle2 node-info-dialog__title">
              {{ workflowName || 'Schedule workflow' }}
            </div>
          </div>
          <q-btn
            v-if="hasPriorSchedule"
            flat
            no-caps
            color="negative"
            icon="delete"
            label="Delete"
            class="node-info-dialog__clear q-ml-sm"
            :disable="busy"
            :loading="clearing"
            @click="handleClear"
          />
          <q-btn
            v-else
            flat
            no-caps
            color="warning"
            icon="clear_all"
            label="Clear"
            class="node-info-dialog__clear q-ml-sm"
            :disable="busy"
            @click="handleClear"
          />
        </div>
      </q-card-section>

      <q-card-section
        v-if="scheduleType === 'cron'"
        class="node-info-dialog__cron-help"
      >
        <q-expansion-item
          dense
          dark
          class="scheduler-cron-help"
          icon="help_outline"
          label="How to write a cron expression"
        >
          <div class="scheduler-cron-help__body">
            <div class="text-caption text-grey-4 q-mb-xs">
              A cron expression is five parts that say
              <strong>when</strong> the workflow should run (using the
              Timezone field below):
            </div>
            <ol
              class="scheduler-cron-help__fields text-caption text-grey-5 q-mb-sm"
            >
              <li><strong>Minute</strong> — 0–59</li>
              <li><strong>Hour</strong> — 0–23 (24-hour clock)</li>
              <li><strong>Day of month</strong> — 1–31</li>
              <li><strong>Month</strong> — 1–12</li>
              <li>
                <strong>Day of week</strong>
                — 0–6 (0 = Sunday, 1 = Monday … 6 = Saturday)
              </li>
            </ol>
            <div class="text-caption text-grey-5 q-mb-xs">
              Use <code>*</code> for “any”. Use a hyphen for a range
              (e.g. <code>1-5</code> = Mon–Fri). Use a comma for a list
              (e.g. <code>0,30</code> = on the hour and half hour).
              Use <code>/</code> for “every N”
              (e.g. <code>*/15</code> in minutes = every 15 minutes).
            </div>
            <div class="text-caption text-grey-4 q-mb-xs text-weight-medium">
              Common examples (copy into the field):
            </div>
            <ul
              class="scheduler-cron-help__examples text-caption text-grey-5"
            >
              <li>
                <code>0 9 * * 1-5</code>
                — weekdays at 09:00
              </li>
              <li>
                <code>0 8 * * *</code>
                — every day at 08:00
              </li>
              <li>
                <code>30 17 * * 5</code>
                — Fridays at 17:30
              </li>
              <li>
                <code>0 */6 * * *</code>
                — every 6 hours (00:00, 06:00, 12:00, 18:00)
              </li>
              <li>
                <code>0 0 1 * *</code>
                — first day of each month at midnight
              </li>
              <li>
                <code>*/15 * * * *</code>
                — every 15 minutes
              </li>
            </ul>
          </div>
        </q-expansion-item>
      </q-card-section>

      <q-card-section class="node-info-dialog__body">
        <div class="editor-node-panel">
          <div class="editor-node-intro q-mb-md">
            <q-icon
              name="schedule"
              color="primary"
              class="editor-node-intro__icon"
            />
            <p class="text-body2 editor-node-intro__text q-mb-none">
              Run
              <strong v-if="workflowName">{{ workflowName }}</strong>
              <span v-else>this workflow</span>
              automatically on an interval or cron timetable.
              {{
                hasPriorSchedule
                  ? 'Update the existing schedule below.'
                  : 'Create a schedule to get started.'
              }}
            </p>
          </div>

          <div class="column q-gutter-md q-mb-md">
            <div class="row items-center justify-between">
              <q-toggle
                v-model="enabled"
                label="Enable schedule"
                color="primary"
                dark
                :disable="saving || loading"
              />
              <q-btn
                color="primary"
                :label="saveButtonLabel"
                icon="save"
                dense
                unelevated
                :disable="!canSave || loading"
                :loading="saving"
                @click="handleSave"
              />
            </div>

            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="scheduleType"
                  :options="SCHEDULE_TYPE_OPTIONS"
                  label="Schedule type"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  :disable="saving || loading"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model="timezoneName"
                  label="Timezone"
                  dense
                  filled
                  dark
                  :disable="saving || loading"
                  hint="IANA timezone, e.g. UTC or Africa/Johannesburg"
                />
              </div>
            </div>

            <div
              v-if="scheduleType === 'interval'"
              class="row q-col-gutter-sm"
            >
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="intervalPreset"
                  :options="INTERVAL_PRESET_OPTIONS"
                  label="Interval"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                  :disable="saving || loading"
                />
              </div>
              <div
                v-if="intervalPreset === 'custom'"
                class="col-12 col-sm-6"
              >
                <q-input
                  v-model.number="customIntervalSeconds"
                  type="number"
                  label="Seconds"
                  dense
                  filled
                  dark
                  :min="60"
                  :disable="saving || loading"
                  hint="Minimum 60 seconds."
                />
              </div>
            </div>

            <div v-else>
              <q-input
                v-model="cron"
                label="Cron expression"
                dense
                filled
                dark
                :disable="saving || loading"
                placeholder="0 9 * * 1-5"
                hint="Five numbers or * values, separated by spaces."
              />
            </div>
          </div>

          <div
            v-if="loading"
            class="text-center q-pa-md text-grey-5"
          >
            <q-spinner color="primary" size="2em" />
            <div class="text-body2 q-mt-sm">Loading schedule…</div>
          </div>

          <q-list
            v-else-if="responseData && responseData.status !== 'empty'"
            dense
            bordered
            separator
            dark
            class="rounded-borders q-mb-md"
          >
            <q-item>
              <q-item-section>
                <q-item-label class="text-weight-bold">
                  Schedule status
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge :color="statusMeta.color">
                  {{ statusMeta.label }}
                </q-badge>
              </q-item-section>
            </q-item>
            <q-item>
              <q-item-section>
                <q-item-label caption>Next run</q-item-label>
                <q-item-label>{{ nextRunLabel }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Last run</q-item-label>
                <q-item-label>{{ lastRunLabel }}</q-item-label>
              </q-item-section>
              <q-item-section>
                <q-item-label caption>Last status</q-item-label>
                <q-item-label>
                  <q-badge :color="lastRunStatusMeta.color">
                    {{ lastRunStatusMeta.label }}
                  </q-badge>
                  <span
                    v-if="polling"
                    class="text-caption text-grey-6 q-ml-sm"
                  >Live</span>
                </q-item-label>
              </q-item-section>
            </q-item>
            <q-item v-if="lastErrorMessage">
              <q-item-section>
                <q-item-label caption>Last error</q-item-label>
                <q-item-label class="text-negative text-body2">
                  {{ lastErrorMessage }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>

          <div
            v-if="!loading && recentRuns.length"
            class="q-mb-md"
          >
            <div class="text-caption text-grey-5 q-mb-xs">
              Recent scheduled runs
            </div>
            <q-list
              dense
              bordered
              separator
              dark
              class="rounded-borders"
            >
              <q-item
                v-for="run in recentRuns"
                :key="run.id"
              >
                <q-item-section>
                  <q-item-label>
                    Run #{{ run.id }}
                    <span class="text-grey-6 q-ml-sm">
                      {{ formatDateTime(run.finished_at || run.started_at) }}
                    </span>
                  </q-item-label>
                  <q-item-label
                    v-if="run.error_message"
                    caption
                    class="text-negative"
                  >
                    {{ run.error_message }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <q-badge :color="runStatusMeta(run.status).color">
                    {{ runStatusMeta(run.status).label }}
                  </q-badge>
                </q-item-section>
              </q-item>
            </q-list>
          </div>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { toRef } from 'vue';
import { useScheduler } from 'src/composables/useScheduler';

defineOptions({ name: 'SchedulerDialog' });

const props = defineProps({
  workflowId: {
    type: Number,
    required: true,
  },
  workflowName: {
    type: String,
    default: '',
  },
});

const open = defineModel({ type: Boolean, default: false });

const {
  SCHEDULE_TYPE_OPTIONS,
  INTERVAL_PRESET_OPTIONS,
  maximized,
  enabled,
  scheduleType,
  intervalPreset,
  customIntervalSeconds,
  cron,
  timezoneName,
  saving,
  loading,
  clearing,
  polling,
  responseData,
  canSave,
  busy,
  hasPriorSchedule,
  saveButtonLabel,
  statusMeta,
  nextRunLabel,
  lastRunLabel,
  lastRunStatusMeta,
  lastErrorMessage,
  recentRuns,
  runStatusMeta,
  formatDateTime,
  handleClear,
  handleSave,
} = useScheduler({
  workflowId: toRef(props, 'workflowId'),
  workflowName: toRef(props, 'workflowName'),
  open,
});
</script>

<style scoped lang="scss">
@import '../../css/node-panel-shared.scss';

.node-info-dialog__clear {
  flex-shrink: 0;
}

.node-info-dialog__clear:hover {
  background: rgba(251, 191, 36, 0.12);
}

.node-info-dialog__body {
  overflow-y: auto;
}

.node-info-dialog :deep(.editor-node-panel) {
  padding: 8px;
  min-height: 0;
  flex: 1 1 auto;
  overflow: visible;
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

.node-info-dialog__cron-help {
  flex-shrink: 0;
  padding: 0 10px 8px;
}

.scheduler-cron-help {
  line-height: 1.45;
}

.scheduler-cron-help :deep(.q-expansion-item__container > .q-item) {
  min-height: 36px;
  padding: 4px 8px;
  border-radius: 6px;
}

.scheduler-cron-help :deep(.q-expansion-item__content) {
  background: transparent;
}

.scheduler-cron-help__body {
  padding: 2px 8px 8px 40px;
}

.scheduler-cron-help__fields,
.scheduler-cron-help__examples {
  margin: 0;
  padding-left: 1.25rem;
}

.scheduler-cron-help__fields li,
.scheduler-cron-help__examples li {
  margin-bottom: 0.2rem;
}

.scheduler-cron-help__examples {
  margin-bottom: 0;
}

.scheduler-cron-help code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.92em;
  color: #cbd5e1;
  background: rgba(30, 41, 59, 0.55);
  padding: 0.05em 0.35em;
  border-radius: 4px;
}
</style>
