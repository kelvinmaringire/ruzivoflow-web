/**
 * Scheduler dialog — form state and schedule API.
 * Used by the workflow toolbar Scheduler dialog (not a node panel).
 */
import {
  ref, computed, watch, toValue, onUnmounted,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';

export const SCHEDULE_TYPE_OPTIONS = [
  { label: 'Interval', value: 'interval' },
  { label: 'Cron', value: 'cron' },
];

export const INTERVAL_PRESET_OPTIONS = [
  { label: 'Every 5 minutes', value: 300 },
  { label: 'Every 15 minutes', value: 900 },
  { label: 'Every hour', value: 3600 },
  { label: 'Every 6 hours', value: 21600 },
  { label: 'Every day', value: 86400 },
  { label: 'Custom…', value: 'custom' },
];

const STATUS_META = {
  scheduled: { label: 'Scheduled', color: 'positive' },
  disabled: { label: 'Disabled', color: 'grey-7' },
  empty: { label: 'No schedule', color: 'grey-7' },
};

const LAST_RUN_STATUS_META = {
  success: { label: 'Success', color: 'positive' },
  failed: { label: 'Failed', color: 'negative' },
  partial: { label: 'Partial', color: 'warning' },
  pending: { label: 'Queued', color: 'info' },
  running: { label: 'Running', color: 'info' },
  paused: { label: 'Paused', color: 'warning' },
};

const POLL_INTERVAL_MS = 5000;

function formatDateTime(raw) {
  if (!raw) return '—';
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? String(raw) : date.toLocaleString();
}

/**
 * @param {{
 *   workflowId: import('vue').MaybeRefOrGetter<number>,
 *   workflowName?: import('vue').MaybeRefOrGetter<string>,
 *   open?: import('vue').MaybeRefOrGetter<boolean>,
 * }} options
 */
export function useScheduler({ workflowId, workflowName = '', open } = {}) {
  const $q = useQuasar();
  const editorStore = useEditorStore();

  const maximized = ref(false);
  const enabled = ref(false);
  const scheduleType = ref('interval');
  const intervalPreset = ref(3600);
  const customIntervalSeconds = ref(3600);
  const cron = ref('0 * * * *');
  const timezoneName = ref('UTC');
  const saving = ref(false);
  const loading = ref(false);
  const clearing = ref(false);
  const responseData = ref(null);
  const polling = ref(false);

  let pollTimer = null;

  const canSave = computed(() => Boolean(toValue(workflowId)));
  const busy = computed(() => saving.value || loading.value || clearing.value);
  const hasPriorSchedule = computed(() => {
    const rd = responseData.value;
    if (!rd || typeof rd !== 'object') return false;
    if (rd.status === 'empty') return false;
    return rd.status === 'scheduled' || rd.status === 'disabled' || Boolean(rd.form_data);
  });

  const saveButtonLabel = computed(() => (
    hasPriorSchedule.value ? 'Update schedule' : 'Create schedule'
  ));

  const statusMeta = computed(() => {
    const key = responseData.value?.status ?? 'empty';
    return STATUS_META[key] ?? { label: key, color: 'warning' };
  });

  const nextRunLabel = computed(() => formatDateTime(responseData.value?.next_run_at));
  const lastRunLabel = computed(() => formatDateTime(responseData.value?.last_run_at));

  const lastRunStatusMeta = computed(() => {
    const raw = String(responseData.value?.last_run_status || '').toLowerCase().trim();
    if (!raw) return { label: '—', color: 'grey-7' };
    return LAST_RUN_STATUS_META[raw] ?? { label: raw, color: 'warning' };
  });

  const lastRunStatus = computed(() => lastRunStatusMeta.value.label);

  const lastErrorMessage = computed(() => {
    const msg = responseData.value?.last_error_message;
    return typeof msg === 'string' && msg.trim() ? msg.trim() : '';
  });

  const recentRuns = computed(() => {
    const runs = responseData.value?.recent_runs;
    return Array.isArray(runs) ? runs : [];
  });

  const responseMessage = computed(() => {
    const rd = responseData.value;
    if (!rd || rd.status === 'empty') return '';
    return rd.message || rd.error || '';
  });

  const resolvedIntervalSeconds = computed(() => {
    if (intervalPreset.value === 'custom') {
      const n = Number(customIntervalSeconds.value);
      return Number.isFinite(n) && n >= 60 ? Math.floor(n) : 3600;
    }
    return Number(intervalPreset.value) || 3600;
  });

  function notify(type, message) {
    $q.notify({ type, message });
  }

  function resetLocalState() {
    enabled.value = false;
    scheduleType.value = 'interval';
    intervalPreset.value = 3600;
    customIntervalSeconds.value = 3600;
    cron.value = '0 * * * *';
    timezoneName.value = 'UTC';
    responseData.value = null;
  }

  function applyIntervalSeconds(seconds) {
    const n = Number(seconds);
    const match = INTERVAL_PRESET_OPTIONS.find(
      (opt) => opt.value !== 'custom' && Number(opt.value) === n,
    );
    if (match) {
      intervalPreset.value = match.value;
      customIntervalSeconds.value = n;
    } else {
      intervalPreset.value = 'custom';
      customIntervalSeconds.value = Number.isFinite(n) && n >= 60 ? n : 3600;
    }
  }

  function applyFormData(formData) {
    if (!formData || typeof formData !== 'object') return;
    if (typeof formData.enabled === 'boolean') {
      enabled.value = formData.enabled;
    }
    if (formData.schedule_type === 'interval' || formData.schedule_type === 'cron') {
      scheduleType.value = formData.schedule_type;
    }
    if (formData.interval_seconds != null) {
      applyIntervalSeconds(formData.interval_seconds);
    }
    if (formData.cron != null && String(formData.cron).trim()) {
      cron.value = String(formData.cron).trim();
    }
    if (formData.timezone_name != null && String(formData.timezone_name).trim()) {
      timezoneName.value = String(formData.timezone_name).trim();
    }
  }

  function hydrateFromPayload(payload, { mergeForm = true } = {}) {
    if (!payload || payload.status === 'empty') {
      if (mergeForm) resetLocalState();
      else responseData.value = payload;
      return;
    }
    responseData.value = payload;
    if (mergeForm) {
      applyFormData(payload.form_data || {
        enabled: payload.enabled,
        schedule_type: payload.schedule_type,
        interval_seconds: payload.interval_seconds,
        cron: payload.cron,
        timezone_name: payload.timezone_name,
      });
    }
  }

  function buildFormData() {
    const body = {
      enabled: enabled.value,
      schedule_type: scheduleType.value,
      timezone_name: timezoneName.value.trim() || 'UTC',
    };
    if (scheduleType.value === 'cron') {
      body.cron = cron.value.trim();
      body.interval_seconds = null;
    } else {
      body.interval_seconds = resolvedIntervalSeconds.value;
      body.cron = '';
    }
    return body;
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    polling.value = false;
  }

  async function refreshStatus({ silent = false, mergeForm = true } = {}) {
    const id = toValue(workflowId);
    if (!id) return;

    if (!silent) loading.value = true;
    try {
      const payload = await editorStore.fetchWorkflowScheduler(id);
      hydrateFromPayload(payload, { mergeForm });
    } catch (err) {
      if (!silent) {
        notify('negative', extractErrorMessage(err) || 'Failed to load schedule');
        resetLocalState();
      }
    } finally {
      if (!silent) loading.value = false;
    }
  }

  function startPolling() {
    stopPolling();
    if (!toValue(open) || !hasPriorSchedule.value) return;
    polling.value = true;
    pollTimer = setInterval(() => {
      if (!toValue(open)) {
        stopPolling();
        return;
      }
      void refreshStatus({ silent: true, mergeForm: false });
    }, POLL_INTERVAL_MS);
  }

  async function loadSavedState() {
    await refreshStatus({ silent: false, mergeForm: true });
    startPolling();
  }

  async function handleSave() {
    const id = toValue(workflowId);
    if (!id || saving.value) return;

    const isUpdate = hasPriorSchedule.value;
    saving.value = true;
    try {
      responseData.value = await editorStore.saveWorkflowScheduler(id, buildFormData());
      applyFormData(responseData.value?.form_data);
      notify(
        'positive',
        responseMessage.value || (isUpdate ? 'Schedule updated' : 'Schedule created'),
      );
      startPolling();
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Failed to save schedule');
    } finally {
      saving.value = false;
    }
  }

  async function deleteSchedule() {
    const id = toValue(workflowId);
    if (!id || clearing.value) return;

    clearing.value = true;
    try {
      await editorStore.deleteWorkflowScheduler(id);
      stopPolling();
      resetLocalState();
      notify('positive', 'Schedule deleted');
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Failed to delete schedule');
    } finally {
      clearing.value = false;
    }
  }

  function handleClear() {
    if (busy.value) return;

    if (!hasPriorSchedule.value) {
      resetLocalState();
      return;
    }

    $q.dialog({
      title: 'Delete schedule?',
      message: `This removes the automated schedule for ${toValue(workflowName) || 'this workflow'}. You can create a new one later.`,
      cancel: { flat: true, label: 'Cancel', color: 'grey-5' },
      ok: { unelevated: true, label: 'Delete', color: 'negative' },
      dark: true,
    }).onOk(() => {
      void deleteSchedule();
    });
  }

  function runStatusMeta(status) {
    const key = String(status || '').toLowerCase().trim();
    return LAST_RUN_STATUS_META[key] ?? { label: key || '—', color: 'grey-7' };
  }

  if (open != null) {
    watch(() => toValue(open), (isOpen) => {
      if (isOpen) {
        void loadSavedState();
      } else {
        stopPolling();
      }
    });
  }

  onUnmounted(() => {
    stopPolling();
  });

  return {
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
    lastRunStatus,
    lastRunStatusMeta,
    lastErrorMessage,
    recentRuns,
    runStatusMeta,
    formatDateTime,
    handleClear,
    handleSave,
  };
}
