import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, ref, nextTick } from 'vue';

/**
 * The Scheduler dialog is how a workflow gets set to run unattended, so the
 * payload it sends is the whole contract — an interval saved as a cron, or a
 * custom interval that silently reverts to an hour, means the workflow runs at
 * the wrong time with nobody watching. The status polling is covered too: it
 * must stop when the dialog closes rather than keep hitting the API for the
 * rest of the session.
 */

const notify = vi.hoisted(() => vi.fn());
const dialog = vi.hoisted(() => vi.fn(() => ({ onOk: vi.fn() })));
const store = vi.hoisted(() => ({
  fetchWorkflowScheduler: vi.fn(),
  saveWorkflowScheduler: vi.fn(),
  deleteWorkflowScheduler: vi.fn(),
}));

vi.mock('quasar', () => ({ useQuasar: () => ({ notify, dialog }) }));
vi.mock('src/stores/editor-store', () => ({ useEditorStore: () => store }));

// eslint-disable-next-line import/first -- the mocks above are hoisted past imports
import { useScheduler, INTERVAL_PRESET_OPTIONS } from 'src/composables/useScheduler';

const WORKFLOW_ID = 42;

const SCHEDULED_PAYLOAD = {
  status: 'scheduled',
  enabled: true,
  schedule_type: 'interval',
  interval_seconds: 900,
  cron: '',
  timezone_name: 'Africa/Harare',
  next_run_at: '2026-06-01T07:00:00Z',
  last_run_at: '2026-06-01T06:00:00Z',
  last_run_status: 'success',
  last_run_id: 7,
  last_error_message: '',
  form_data: {
    enabled: true,
    schedule_type: 'interval',
    interval_seconds: 900,
    timezone_name: 'Africa/Harare',
  },
  recent_runs: [{ id: 7, status: 'success' }],
};

function mountComposable(options = {}) {
  let composable;
  const wrapper = mount(defineComponent({
    setup() {
      composable = useScheduler({
        workflowId: WORKFLOW_ID,
        workflowName: 'Sales Report',
        ...options,
      });
      return () => null;
    },
  }));
  return { sch: composable, wrapper };
}

/** Let the open-watcher fire and its awaited fetch settle. */
async function settle() {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
  await nextTick();
}

beforeEach(() => {
  notify.mockClear();
  dialog.mockClear();
  store.fetchWorkflowScheduler.mockReset();
  store.saveWorkflowScheduler.mockReset();
  store.deleteWorkflowScheduler.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('defaults', () => {
  it('starts disabled on an hourly interval in UTC', () => {
    const { sch } = mountComposable();
    expect(sch.enabled.value).toBe(false);
    expect(sch.scheduleType.value).toBe('interval');
    expect(sch.intervalPreset.value).toBe(3600);
    expect(sch.timezoneName.value).toBe('UTC');
  });

  it('offers create rather than update before anything is saved', () => {
    const { sch } = mountComposable();
    expect(sch.hasPriorSchedule.value).toBe(false);
    expect(sch.saveButtonLabel.value).toBe('Create schedule');
    expect(sch.statusMeta.value.label).toBe('No schedule');
  });

  it('cannot save without a workflow', () => {
    const { sch } = mountComposable({ workflowId: null });
    expect(sch.canSave.value).toBe(false);
  });
});

describe('save payload', () => {
  it('sends the selected interval preset', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.enabled.value = true;
    sch.intervalPreset.value = 900;

    await sch.handleSave();

    expect(store.saveWorkflowScheduler).toHaveBeenCalledWith(WORKFLOW_ID, {
      enabled: true,
      schedule_type: 'interval',
      timezone_name: 'UTC',
      interval_seconds: 900,
      cron: '',
    });
  });

  it('sends a custom interval when the preset is Custom', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.intervalPreset.value = 'custom';
    sch.customIntervalSeconds.value = 450;

    await sch.handleSave();

    expect(store.saveWorkflowScheduler.mock.calls[0][1].interval_seconds).toBe(450);
  });

  it('refuses a sub-minute custom interval and falls back to an hour', async () => {
    /** The backend rejects anything under 60s; sending it would just error. */
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.intervalPreset.value = 'custom';
    sch.customIntervalSeconds.value = 30;

    await sch.handleSave();

    expect(store.saveWorkflowScheduler.mock.calls[0][1].interval_seconds).toBe(3600);
  });

  it('falls back to an hour when the custom interval is not a number', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.intervalPreset.value = 'custom';
    sch.customIntervalSeconds.value = 'soon';

    await sch.handleSave();

    expect(store.saveWorkflowScheduler.mock.calls[0][1].interval_seconds).toBe(3600);
  });

  it('sends a cron expression with no interval', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.scheduleType.value = 'cron';
    sch.cron.value = '  0 9 * * *  ';
    sch.timezoneName.value = 'Africa/Harare';

    await sch.handleSave();

    expect(store.saveWorkflowScheduler.mock.calls[0][1]).toMatchObject({
      schedule_type: 'cron',
      cron: '0 9 * * *',
      interval_seconds: null,
      timezone_name: 'Africa/Harare',
    });
  });

  it('falls back to UTC when the timezone is blanked', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();
    sch.timezoneName.value = '   ';

    await sch.handleSave();

    expect(store.saveWorkflowScheduler.mock.calls[0][1].timezone_name).toBe('UTC');
  });

  it('does nothing without a workflow', async () => {
    const { sch } = mountComposable({ workflowId: null });
    await sch.handleSave();
    expect(store.saveWorkflowScheduler).not.toHaveBeenCalled();
  });
});

describe('save outcome', () => {
  it('confirms with the message the server sent', async () => {
    store.saveWorkflowScheduler.mockResolvedValue({
      ...SCHEDULED_PAYLOAD, message: 'Schedule saved and enabled.',
    });
    const { sch } = mountComposable();

    await sch.handleSave();

    expect(notify).toHaveBeenCalledWith({
      type: 'positive', message: 'Schedule saved and enabled.',
    });
  });

  it('adopts the schedule the server stored', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();

    await sch.handleSave();

    expect(sch.enabled.value).toBe(true);
    expect(sch.intervalPreset.value).toBe(900);
    expect(sch.timezoneName.value).toBe('Africa/Harare');
  });

  it('surfaces a rejected schedule', async () => {
    store.saveWorkflowScheduler.mockRejectedValue({
      response: { data: { detail: 'Invalid cron expression: bad' } },
    });
    const { sch } = mountComposable();

    await sch.handleSave();

    expect(notify).toHaveBeenCalledWith({
      type: 'negative', message: 'Invalid cron expression: bad',
    });
    expect(sch.saving.value).toBe(false);
  });

  it('offers update once a schedule exists', async () => {
    store.saveWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const { sch } = mountComposable();

    await sch.handleSave();

    expect(sch.hasPriorSchedule.value).toBe(true);
    expect(sch.saveButtonLabel.value).toBe('Update schedule');
  });
});

describe('status display', () => {
  it('summarizes a scheduled workflow', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = SCHEDULED_PAYLOAD;
    await nextTick();

    expect(sch.statusMeta.value).toEqual({ label: 'Scheduled', color: 'positive' });
    expect(sch.lastRunStatusMeta.value).toEqual({ label: 'Success', color: 'positive' });
    expect(sch.recentRuns.value).toHaveLength(1);
    expect(sch.lastErrorMessage.value).toBe('');
  });

  it('marks a disabled schedule', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = { ...SCHEDULED_PAYLOAD, status: 'disabled' };
    await nextTick();

    expect(sch.statusMeta.value).toEqual({ label: 'Disabled', color: 'grey-7' });
    expect(sch.hasPriorSchedule.value).toBe(true);
  });

  it('shows the reason the last run failed', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = {
      ...SCHEDULED_PAYLOAD,
      last_run_status: 'failed',
      last_error_message: '  Node read_csv failed  ',
    };
    await nextTick();

    expect(sch.lastRunStatusMeta.value.color).toBe('negative');
    expect(sch.lastErrorMessage.value).toBe('Node read_csv failed');
  });

  it('shows a dash when the workflow has never run on schedule', () => {
    const { sch } = mountComposable();
    expect(sch.lastRunStatus.value).toBe('—');
    expect(sch.lastRunLabel.value).toBe('—');
    expect(sch.nextRunLabel.value).toBe('—');
    expect(sch.recentRuns.value).toEqual([]);
  });

  it('labels an unrecognised run status rather than hiding it', () => {
    const { sch } = mountComposable();
    expect(sch.runStatusMeta('exploded')).toEqual({ label: 'exploded', color: 'grey-7' });
    expect(sch.runStatusMeta('')).toEqual({ label: '—', color: 'grey-7' });
  });

  it('the history row and the headline disagree on the colour of an unknown status', async () => {
    /**
     * runStatusMeta (history rows) falls back to grey-7; lastRunStatusMeta
     * (the headline) falls back to warning. Same input, two colours.
     */
    const { sch } = mountComposable();
    sch.responseData.value = { ...SCHEDULED_PAYLOAD, last_run_status: 'exploded' };
    await nextTick();

    expect(sch.lastRunStatusMeta.value.color).toBe('warning');
    expect(sch.runStatusMeta('exploded').color).toBe('grey-7');
  });

  it('formats run timestamps and tolerates unparseable ones', () => {
    const { sch } = mountComposable();
    expect(sch.formatDateTime('2026-06-01T07:00:00Z')).not.toBe('—');
    expect(sch.formatDateTime('not a date')).toBe('not a date');
    expect(sch.formatDateTime(null)).toBe('—');
  });

  it('reports an empty schedule as having none', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = { status: 'empty' };
    await nextTick();

    expect(sch.hasPriorSchedule.value).toBe(false);
  });
});

describe('loading saved state', () => {
  it('hydrates the form when the dialog opens', async () => {
    store.fetchWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const open = ref(false);
    const { sch } = mountComposable({ open });

    open.value = true;
    await settle();

    expect(store.fetchWorkflowScheduler).toHaveBeenCalledWith(WORKFLOW_ID);
    expect(sch.enabled.value).toBe(true);
    expect(sch.intervalPreset.value).toBe(900);
    expect(sch.timezoneName.value).toBe('Africa/Harare');
  });

  it('maps an interval with no preset onto Custom', async () => {
    store.fetchWorkflowScheduler.mockResolvedValue({
      ...SCHEDULED_PAYLOAD,
      form_data: { ...SCHEDULED_PAYLOAD.form_data, interval_seconds: 450 },
    });
    const open = ref(false);
    const { sch } = mountComposable({ open });

    open.value = true;
    await settle();

    expect(sch.intervalPreset.value).toBe('custom');
    expect(sch.customIntervalSeconds.value).toBe(450);
  });

  it('resets the form when nothing is scheduled', async () => {
    store.fetchWorkflowScheduler.mockResolvedValue({ status: 'empty' });
    const open = ref(false);
    const { sch } = mountComposable({ open });
    sch.enabled.value = true;

    open.value = true;
    await settle();

    expect(sch.enabled.value).toBe(false);
    expect(sch.responseData.value).toBeNull();
  });

  it('reports a failed load', async () => {
    store.fetchWorkflowScheduler.mockRejectedValue(new Error('Network Error'));
    const open = ref(false);
    mountComposable({ open });

    open.value = true;
    await settle();

    expect(notify).toHaveBeenCalledWith({ type: 'negative', message: 'Network Error' });
  });

  it('every preset value round-trips through the form', async () => {
    const presets = INTERVAL_PRESET_OPTIONS.filter((o) => o.value !== 'custom');

    await presets.reduce(async (previous, opt) => {
      await previous;
      store.fetchWorkflowScheduler.mockResolvedValue({
        ...SCHEDULED_PAYLOAD,
        form_data: { ...SCHEDULED_PAYLOAD.form_data, interval_seconds: opt.value },
      });
      const open = ref(false);
      const { sch } = mountComposable({ open });
      open.value = true;
      await settle();
      expect(sch.intervalPreset.value).toBe(opt.value);
    }, Promise.resolve());
  });
});

describe('status polling', () => {
  it('polls while the dialog is open on a saved schedule', async () => {
    vi.useFakeTimers();
    store.fetchWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const open = ref(false);
    const { sch } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await vi.advanceTimersByTimeAsync(0);
    expect(sch.polling.value).toBe(true);

    store.fetchWorkflowScheduler.mockClear();
    await vi.advanceTimersByTimeAsync(5000);

    expect(store.fetchWorkflowScheduler).toHaveBeenCalledTimes(1);
  });

  it('stops polling when the dialog closes', async () => {
    vi.useFakeTimers();
    store.fetchWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const open = ref(false);
    const { sch } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await vi.advanceTimersByTimeAsync(0);

    open.value = false;
    await nextTick();
    expect(sch.polling.value).toBe(false);

    store.fetchWorkflowScheduler.mockClear();
    await vi.advanceTimersByTimeAsync(15000);
    expect(store.fetchWorkflowScheduler).not.toHaveBeenCalled();
  });

  it('does not poll a workflow that has no schedule', async () => {
    vi.useFakeTimers();
    store.fetchWorkflowScheduler.mockResolvedValue({ status: 'empty' });
    const open = ref(false);
    const { sch } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await vi.advanceTimersByTimeAsync(0);

    expect(sch.polling.value).toBe(false);
  });

  it('stops polling when the dialog is torn down', async () => {
    vi.useFakeTimers();
    store.fetchWorkflowScheduler.mockResolvedValue(SCHEDULED_PAYLOAD);
    const open = ref(false);
    const { wrapper } = mountComposable({ open });

    open.value = true;
    await nextTick();
    await vi.advanceTimersByTimeAsync(0);

    wrapper.unmount();
    store.fetchWorkflowScheduler.mockClear();
    await vi.advanceTimersByTimeAsync(15000);

    expect(store.fetchWorkflowScheduler).not.toHaveBeenCalled();
  });
});

describe('handleClear', () => {
  it('just resets the form when nothing is scheduled', () => {
    const { sch } = mountComposable();
    sch.enabled.value = true;
    sch.cron.value = '0 9 * * *';

    sch.handleClear();

    expect(dialog).not.toHaveBeenCalled();
    expect(sch.enabled.value).toBe(false);
    expect(sch.cron.value).toBe('0 * * * *');
  });

  it('asks before deleting a real schedule', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = SCHEDULED_PAYLOAD;
    await nextTick();

    sch.handleClear();

    expect(dialog).toHaveBeenCalled();
    expect(store.deleteWorkflowScheduler).not.toHaveBeenCalled();
  });

  it('names the workflow in the confirmation', async () => {
    const { sch } = mountComposable();
    sch.responseData.value = SCHEDULED_PAYLOAD;
    await nextTick();

    sch.handleClear();

    expect(dialog.mock.calls[0][0].message).toContain('Sales Report');
  });

  it('deletes once the confirmation is accepted', async () => {
    store.deleteWorkflowScheduler.mockResolvedValue({ status: 'empty' });
    let confirm;
    dialog.mockImplementation(() => ({ onOk: (cb) => { confirm = cb; } }));

    const { sch } = mountComposable();
    sch.responseData.value = SCHEDULED_PAYLOAD;
    await nextTick();
    sch.handleClear();

    confirm();
    await settle();

    expect(store.deleteWorkflowScheduler).toHaveBeenCalledWith(WORKFLOW_ID);
    expect(sch.responseData.value).toBeNull();
    expect(notify).toHaveBeenCalledWith({ type: 'positive', message: 'Schedule deleted' });
  });

  it('does nothing while a save is in flight', async () => {
    store.saveWorkflowScheduler.mockReturnValue(new Promise(() => {}));
    const { sch } = mountComposable();
    void sch.handleSave();
    await nextTick();

    sch.handleClear();

    expect(dialog).not.toHaveBeenCalled();
  });
});
