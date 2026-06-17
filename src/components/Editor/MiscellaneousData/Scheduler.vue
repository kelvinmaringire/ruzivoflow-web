<template>
  <div class="editor-node-panel scheduler-container">
    <q-banner
      dense
      rounded
      class="scheduler-banner q-mb-md"
    >
      <template #avatar>
        <q-icon
          name="schedule"
          color="primary"
        />
      </template>
      <div class="text-body2">
        Register cron, interval, or one-time automated runs for this workflow.
        Save to update the schedule; optionally queue an immediate background run.
      </div>
    </q-banner>

    <div class="column q-gutter-md q-mb-md">
      <div class="row q-col-gutter-sm items-center">
        <div class="col-12 col-sm-6">
          <q-toggle
            v-model="enabled"
            label="Schedule enabled"
            color="primary"
            dark
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-toggle
            v-model="runNow"
            label="Run immediately after save"
            color="secondary"
            dark
          />
        </div>
      </div>

      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-6">
          <q-select
            v-model="scheduleType"
            :options="scheduleTypeOptions"
            label="schedule_type"
            dense
            filled
            dark
            emit-value
            map-options
          />
        </div>
        <div class="col-12 col-sm-6">
          <q-input
            v-model="timezone"
            label="timezone"
            dense
            filled
            dark
            hint="IANA timezone, e.g. UTC or America/New_York."
          />
        </div>
      </div>

      <q-input
        v-if="scheduleType === 'cron'"
        v-model="cron"
        label="cron"
        dense
        filled
        dark
        hint="Standard 5-field cron expression (minute hour dom month dow)."
      >
        <template #prepend>
          <q-icon name="event_repeat" />
        </template>
      </q-input>

      <div
        v-if="scheduleType === 'interval'"
        class="row q-col-gutter-sm"
      >
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="intervalValue"
            type="number"
            label="interval"
            dense
            filled
            dark
            :min="intervalUnit === 'seconds' ? 60 : 1"
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="intervalUnit"
            :options="intervalUnitOptions"
            label="interval unit"
            dense
            filled
            dark
            emit-value
            map-options
          />
        </div>
        <div class="col-12 col-sm-4 flex items-center">
          <div class="text-caption text-grey-5">
            Minimum 60 seconds when using seconds.
          </div>
        </div>
      </div>

      <q-input
        v-if="scheduleType === 'once'"
        v-model="runAt"
        label="run_at"
        dense
        filled
        dark
        hint="ISO-8601 datetime, e.g. 2026-06-16T14:30:00 or 2026-06-16T14:30:00Z."
      >
        <template #prepend>
          <q-icon name="event" />
        </template>
      </q-input>

      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-4">
          <q-select
            v-model="runMode"
            :options="runModeOptions"
            label="run_mode"
            dense
            filled
            dark
            emit-value
            map-options
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="onFailure"
            :options="onFailureOptions"
            label="on_failure"
            dense
            filled
            dark
            emit-value
            map-options
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="maxRetries"
            type="number"
            label="max_retries"
            dense
            filled
            dark
            :min="0"
          />
        </div>
      </div>

      <div class="row justify-end q-gutter-sm">
        <q-btn
          color="primary"
          label="Save schedule"
          icon="save"
          dense
          unelevated
          :disable="!canRun"
          :loading="running"
          @click="handleRun"
        />
      </div>
    </div>

    <q-list
      v-if="hasScheduleSummary"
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
          <q-badge :color="statusColor">
            {{ statusText }}
          </q-badge>
        </q-item-section>
      </q-item>
      <q-item>
        <q-item-section>
          <q-item-label caption>Schedule id</q-item-label>
          <q-item-label>{{ scheduleId ?? '—' }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Next run</q-item-label>
          <q-item-label>{{ formatTimestamp(nextRunAt) }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Last run</q-item-label>
          <q-item-label>{{ formatTimestamp(lastRunAt) }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item>
        <q-item-section>
          <q-item-label caption>Last run status</q-item-label>
          <q-item-label>{{ lastRunStatus ?? '—' }}</q-item-label>
        </q-item-section>
        <q-item-section>
          <q-item-label caption>Last run id</q-item-label>
          <q-item-label>{{ lastRunId ?? '—' }}</q-item-label>
        </q-item-section>
        <q-item-section v-if="queuedTaskId">
          <q-item-label caption>Queued task</q-item-label>
          <q-item-label>{{ queuedTaskId }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-item v-if="scheduleConfigSummary">
        <q-item-section>
          <q-item-label caption>Active config</q-item-label>
          <q-item-label class="text-caption">
            {{ scheduleConfigSummary }}
          </q-item-label>
        </q-item-section>
      </q-item>
    </q-list>

    <div
      v-if="responseMessage && !running"
      class="editor-node-placeholder q-mb-md"
    >
      <q-icon
        name="info"
        size="2em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        {{ responseMessage }}
      </div>
    </div>

    <div
      v-if="!hasScheduleSummary && !running && !responseMessage"
      class="editor-node-placeholder"
    >
      <q-icon
        name="schedule"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Configure schedule settings and click <strong>Save schedule</strong>.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'SchedulerNodePanel' });

const SCHEDULE_TYPE_OPTIONS = [
  { label: 'Cron', value: 'cron' },
  { label: 'Interval', value: 'interval' },
  { label: 'Once', value: 'once' },
];

const INTERVAL_UNIT_OPTIONS = [
  { label: 'Minutes', value: 'minutes' },
  { label: 'Hours', value: 'hours' },
  { label: 'Seconds', value: 'seconds' },
];

const RUN_MODE_OPTIONS = [
  { label: 'From scheduler node', value: 'from_scheduler' },
  { label: 'Full workflow', value: 'full_workflow' },
];

const ON_FAILURE_OPTIONS = [
  { label: 'Stop', value: 'stop' },
  { label: 'Continue', value: 'continue' },
];

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const enabled = ref(true);
const runNow = ref(false);
const scheduleType = ref('cron');
const cron = ref('0 6 * * *');
const intervalValue = ref(60);
const intervalUnit = ref('minutes');
const runAt = ref('');
const timezone = ref('UTC');
const runMode = ref('from_scheduler');
const onFailure = ref('stop');
const maxRetries = ref(0);
const running = ref(false);

const scheduleTypeOptions = SCHEDULE_TYPE_OPTIONS;
const intervalUnitOptions = INTERVAL_UNIT_OPTIONS;
const runModeOptions = RUN_MODE_OPTIONS;
const onFailureOptions = ON_FAILURE_OPTIONS;

function normalizeNumber(raw, fallback = null) {
  if (raw == null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isNaN(n) ? fallback : n;
}

function normalizeBool(value, fallback = true) {
  if (value == null) return fallback;
  if (value === true || value === false) return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function normalizeScheduleType(raw) {
  const value = String(raw || 'cron').toLowerCase();
  return ['cron', 'interval', 'once'].includes(value) ? value : 'cron';
}

function extractErrorMessage(err) {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (Array.isArray(data)) return data.join(' ');
  return data?.error
    ?? data?.detail
    ?? data?.message
    ?? err?.message
    ?? null;
}

function formatTimestamp(value) {
  if (!value) return '—';
  try {
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString();
  } catch {
    return String(value);
  }
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const outputResponseData = computed(() => nodeItem.value?.response_data ?? null);

const scheduleConfig = computed(
  () => outputResponseData.value?.schedule_config
    ?? outputResponseData.value?.scheduleConfig
    ?? null,
);

const statusText = computed(
  () => outputResponseData.value?.status ?? 'not_configured',
);

const nextRunAt = computed(
  () => outputResponseData.value?.next_run_at ?? null,
);

const lastRunAt = computed(
  () => outputResponseData.value?.last_run_at ?? null,
);

const lastRunStatus = computed(
  () => outputResponseData.value?.last_run_status ?? null,
);

const lastRunId = computed(
  () => outputResponseData.value?.last_run_id ?? null,
);

const scheduleId = computed(
  () => outputResponseData.value?.schedule_id ?? null,
);

const queuedTaskId = computed(
  () => outputResponseData.value?.queued_task_id ?? null,
);

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const hasScheduleSummary = computed(() => {
  const status = statusText.value;
  return status !== 'not_configured' || Boolean(scheduleId.value);
});

const statusColor = computed(() => {
  const status = statusText.value;
  if (status === 'scheduled') return 'positive';
  if (status === 'queued') return 'info';
  if (status === 'paused') return 'warning';
  if (status === 'not_configured') return 'grey-7';
  return 'primary';
});

const scheduleConfigSummary = computed(() => {
  const cfg = scheduleConfig.value;
  if (!cfg || typeof cfg !== 'object') return '';
  const type = cfg.schedule_type ?? cfg.scheduleType ?? scheduleType.value;
  if (type === 'cron') {
    return `cron "${cfg.cron ?? cron.value}" · ${cfg.timezone ?? timezone.value}`;
  }
  if (type === 'interval') {
    const seconds = cfg.interval_seconds ?? null;
    if (seconds != null) return `every ${seconds}s · ${cfg.timezone ?? timezone.value}`;
    return `interval · ${cfg.timezone ?? timezone.value}`;
  }
  if (type === 'once') {
    return `once at ${cfg.run_at ?? runAt.value ?? '—'} · ${cfg.timezone ?? timezone.value}`;
  }
  return '';
});

const canRun = computed(() => Boolean(nodeItem.value?.id));

function applyIntervalFromConfig(cfg) {
  const seconds = normalizeNumber(cfg.interval_seconds ?? cfg.intervalSeconds);
  const minutes = normalizeNumber(cfg.interval_minutes ?? cfg.intervalMinutes);
  const hours = normalizeNumber(cfg.interval_hours ?? cfg.intervalHours);
  if (seconds != null) {
    intervalValue.value = seconds;
    intervalUnit.value = 'seconds';
    return;
  }
  if (minutes != null) {
    intervalValue.value = minutes;
    intervalUnit.value = 'minutes';
    return;
  }
  if (hours != null) {
    intervalValue.value = hours;
    intervalUnit.value = 'hours';
  }
}

function applyScheduleConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return;
  enabled.value = normalizeBool(cfg.enabled, true);
  scheduleType.value = normalizeScheduleType(cfg.schedule_type ?? cfg.scheduleType);
  cron.value = String(cfg.cron ?? '0 6 * * *');
  runAt.value = String(cfg.run_at ?? cfg.runAt ?? '');
  timezone.value = String(cfg.timezone ?? cfg.timezone_name ?? cfg.timezoneName ?? 'UTC');
  runMode.value = String(cfg.run_mode ?? cfg.runMode ?? 'from_scheduler');
  onFailure.value = String(cfg.on_failure ?? cfg.onFailure ?? 'stop');
  maxRetries.value = normalizeNumber(cfg.max_retries ?? cfg.maxRetries, 0) ?? 0;
  applyIntervalFromConfig(cfg);
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;
  enabled.value = normalizeBool(fd.enabled, true);
  runNow.value = normalizeBool(
    fd.run_now ?? fd.runNow ?? fd.execute_now,
    false,
  );
  scheduleType.value = normalizeScheduleType(fd.schedule_type ?? fd.scheduleType);
  cron.value = String(fd.cron ?? cron.value);
  runAt.value = String(fd.run_at ?? fd.runAt ?? '');
  timezone.value = String(
    fd.timezone ?? fd.timezone_name ?? fd.timezoneName ?? timezone.value,
  );
  runMode.value = String(fd.run_mode ?? fd.runMode ?? runMode.value);
  onFailure.value = String(fd.on_failure ?? fd.onFailure ?? onFailure.value);
  maxRetries.value = normalizeNumber(fd.max_retries ?? fd.maxRetries, 0) ?? 0;
  applyIntervalFromConfig(fd);
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    enabled: enabled.value,
    schedule_type: scheduleType.value,
    timezone: timezone.value,
    run_mode: runMode.value,
    on_failure: onFailure.value,
    max_retries: maxRetries.value ?? 0,
    run_now: runNow.value,
  };

  if (scheduleType.value === 'cron') {
    payload.cron = cron.value.trim();
  } else if (scheduleType.value === 'interval') {
    if (intervalUnit.value === 'seconds') {
      payload.interval_seconds = intervalValue.value;
    } else if (intervalUnit.value === 'hours') {
      payload.interval_hours = intervalValue.value;
    } else {
      payload.interval_minutes = intervalValue.value;
    }
  } else if (scheduleType.value === 'once') {
    payload.run_at = runAt.value.trim();
  }

  return payload;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    if (fd && Object.keys(fd).length) {
      restoreFromFormData(fd);
    }
  },
  { immediate: true, deep: true },
);

watch(
  scheduleConfig,
  (cfg) => {
    const fd = nodeItem.value?.formData;
    if (cfg && (!fd || !Object.keys(fd).length)) {
      applyScheduleConfig(cfg);
    }
  },
  { immediate: true },
);

async function handleRun() {
  if (!canRun.value) {
    $q.notify({ type: 'warning', message: 'Node context is not ready yet' });
    return;
  }

  if (scheduleType.value === 'once' && !runAt.value.trim()) {
    $q.notify({ type: 'warning', message: 'run_at is required for schedule_type=once' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    const status = statusText.value;
    if (status === 'scheduled' || status === 'queued') {
      if (runNow.value) runNow.value = false;
      $q.notify({
        type: 'positive',
        message: status === 'queued'
          ? 'Schedule saved and workflow run queued'
          : 'Schedule saved',
      });
    } else if (status === 'paused') {
      $q.notify({ type: 'info', message: 'Schedule saved (paused)' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No schedule response returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Save schedule failed',
    });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.scheduler-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}
</style>
