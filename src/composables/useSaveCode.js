/**
 * Save Code dialog — form state, export API, artifact downloads.
 * Used by the workflow toolbar SaveCode dialog (not a node panel).
 */
import {
  ref, computed, watch, toValue,
} from 'vue';
import { useQuasar } from 'quasar';
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';

export const EXPORT_FORMAT_OPTIONS = [
  { label: 'Python + Notebook', value: 'both' },
  { label: 'Python (.py)', value: 'py' },
  { label: 'Notebook (.ipynb)', value: 'ipynb' },
];

export const FILES_COLUMNS = [
  {
    name: 'kind', label: 'Artifact', field: 'kind', align: 'left',
  },
  {
    name: 'filename', label: 'Filename', field: 'filename', align: 'left',
  },
  {
    name: 'link', label: 'Download', field: 'link', align: 'left',
  },
];

const STATUS_META = {
  complete: { label: 'Complete', color: 'positive' },
  preview: { label: 'Preview', color: 'grey-7' },
  not_executed: { label: 'Not executed', color: 'grey-7' },
  empty: { label: 'Empty', color: 'grey-7' },
};

const ARTIFACT_SPECS = [
  {
    kind: 'Python (.py)',
    urlKey: 'python_file_url',
    nameKey: 'python',
    fallback: 'workflow.py',
  },
  {
    kind: 'Notebook (.ipynb)',
    urlKey: 'notebook_file_url',
    nameKey: 'notebook',
    fallback: 'workflow.ipynb',
  },
  {
    kind: 'Requirements (.txt)',
    urlKey: 'requirements_file_url',
    nameKey: 'requirements',
    fallback: 'requirements.txt',
  },
];

function slugExportName(workflowName, workflowId) {
  const raw = String(workflowName || `workflow_${workflowId}`).trim();
  const slug = raw.replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '');
  return slug || `workflow_${workflowId}`;
}

function getJwtAuthHeaders() {
  const access = useAuthStore().token?.access;
  if (!access) return null;
  return { Authorization: `Bearer ${access}` };
}

function resolveDownloadUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const base = String(api.defaults.baseURL || '').replace(/\/$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

function filenameFromRow(row) {
  const resolvedUrl = resolveDownloadUrl(row.url);
  if (resolvedUrl) {
    try {
      const name = new URL(resolvedUrl).pathname.split('/').filter(Boolean).pop();
      if (name) return decodeURIComponent(name);
    } catch {
      // fall through
    }
  }
  return row.filename || 'workflow-export';
}

function triggerBlobDownload(blob, filename) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function buildArtifactRows(responseData) {
  if (!responseData || responseData.status === 'empty') return [];
  const names = responseData.filenames ?? {};
  return ARTIFACT_SPECS
    .map((spec) => ({
      kind: spec.kind,
      url: responseData[spec.urlKey] ?? null,
      filename: names[spec.nameKey] ?? spec.fallback,
    }))
    .filter((row) => row.url);
}

function hasPersistedArtifacts(rd) {
  if (!rd || typeof rd !== 'object') return false;
  if (rd.status === 'empty') return false;
  // Treat any hydrated export payload as deletable (matches summary visibility).
  if (rd.status === 'complete' || rd.status === 'preview' || rd.status === 'not_executed') {
    return true;
  }
  return Boolean(
    rd.python_file_url
    || rd.notebook_file_url
    || rd.requirements_file_url
    || rd.python_file_id
    || rd.notebook_file_id
    || rd.requirements_file_id
    || (rd.generated_code && String(rd.generated_code).trim())
    || (Array.isArray(rd.execution_order) && rd.execution_order.length),
  );
}

/**
 * @param {{
 *   workflowId: import('vue').MaybeRefOrGetter<number>,
 *   workflowName?: import('vue').MaybeRefOrGetter<string>,
 *   open?: import('vue').MaybeRefOrGetter<boolean>,
 * }} options
 */
export function useSaveCode({ workflowId, workflowName = '', open } = {}) {
  const $q = useQuasar();
  const editorStore = useEditorStore();

  const maximized = ref(false);
  const exportName = ref('');
  const exportFormat = ref('both');
  const executeExport = ref(true);
  const running = ref(false);
  const loading = ref(false);
  const clearing = ref(false);
  const downloadingKind = ref(null);
  const responseData = ref(null);
  const lastAutoExportName = ref('');

  const canRun = computed(() => Boolean(toValue(workflowId)));
  const downloading = computed(() => Boolean(downloadingKind.value));
  const busy = computed(
    () => running.value || downloading.value || loading.value || clearing.value,
  );

  const hasPriorExport = computed(() => hasPersistedArtifacts(responseData.value));

  const runButtonLabel = computed(() => {
    if (hasPriorExport.value) {
      return executeExport.value ? 'Rerun export' : 'Rerun preview';
    }
    return executeExport.value ? 'Export code' : 'Generate preview';
  });

  const executionOrder = computed(() => responseData.value?.execution_order ?? []);
  const filesRows = computed(() => buildArtifactRows(responseData.value));

  const responseMessage = computed(() => {
    const rd = responseData.value;
    if (!rd || rd.status === 'empty') return '';
    return rd.message || rd.error || '';
  });

  const statusMeta = computed(() => {
    const key = responseData.value?.status ?? 'empty';
    return STATUS_META[key] ?? { label: key, color: 'warning' };
  });

  const graphStats = computed(() => {
    const graph = responseData.value?.graph;
    return {
      nodes: Array.isArray(graph?.nodes) ? graph.nodes.length : 0,
      edges: Array.isArray(graph?.edges) ? graph.edges.length : 0,
    };
  });

  const requirementsText = computed(() => {
    const list = responseData.value?.dependencies?.requirements;
    if (!Array.isArray(list) || !list.length) return '—';
    return list.join(', ');
  });

  const exportedAtLabel = computed(() => {
    const raw = responseData.value?.metadata?.exported_at;
    if (!raw) return '—';
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? String(raw) : date.toLocaleString();
  });

  const exportFormatLabel = computed(() => {
    const fmt = responseData.value?.export_format ?? exportFormat.value;
    return EXPORT_FORMAT_OPTIONS.find((opt) => opt.value === fmt)?.label ?? fmt;
  });

  function defaultExportName() {
    return slugExportName(toValue(workflowName), toValue(workflowId));
  }

  function syncExportName({ force = false } = {}) {
    const next = defaultExportName();
    if (
      force
      || !exportName.value.trim()
      || exportName.value === lastAutoExportName.value
    ) {
      exportName.value = next;
    }
    lastAutoExportName.value = next;
  }

  function notify(type, message) {
    $q.notify({ type, message });
  }

  function buildFormData() {
    return {
      export_format: exportFormat.value || 'both',
      execute_export: executeExport.value,
      export_name: exportName.value.trim() || defaultExportName(),
    };
  }

  function applyFormData(formData) {
    if (!formData || typeof formData !== 'object') return;
    if (formData.export_format) {
      exportFormat.value = formData.export_format;
    }
    if (typeof formData.execute_export === 'boolean') {
      executeExport.value = formData.execute_export;
    }
    if (formData.export_name != null && String(formData.export_name).trim()) {
      exportName.value = String(formData.export_name).trim();
      lastAutoExportName.value = exportName.value;
    }
  }

  function hydrateFromPayload(payload) {
    if (!payload || payload.status === 'empty') {
      responseData.value = null;
      syncExportName({ force: true });
      exportFormat.value = 'both';
      executeExport.value = true;
      return;
    }
    responseData.value = payload;
    applyFormData(payload.form_data);
    if (!exportName.value.trim()) {
      syncExportName({ force: true });
    }
  }

  function resetLocalState() {
    syncExportName({ force: true });
    exportFormat.value = 'both';
    executeExport.value = true;
    responseData.value = null;
    downloadingKind.value = null;
  }

  async function loadSavedState() {
    const id = toValue(workflowId);
    if (!id) return;

    loading.value = true;
    try {
      const payload = await editorStore.fetchWorkflowSaveCode(id);
      hydrateFromPayload(payload);
      if (!payload?.form_data?.export_name) {
        syncExportName();
      }
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Failed to load saved code');
      syncExportName();
    } finally {
      loading.value = false;
    }
  }

  async function handleDownload(row) {
    if (!row?.url || downloading.value) return;

    const authHeaders = getJwtAuthHeaders();
    if (!authHeaders) {
      notify('negative', 'You must be logged in to download exports');
      return;
    }

    downloadingKind.value = row.kind;
    try {
      const url = resolveDownloadUrl(row.url);
      if (!url) throw new Error('Download URL is missing.');
      const { data: blob } = await api.get(url, {
        responseType: 'blob',
        headers: authHeaders,
      });
      triggerBlobDownload(blob, filenameFromRow(row));
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Failed to download file');
    } finally {
      downloadingKind.value = null;
    }
  }

  async function handleRun() {
    const id = toValue(workflowId);
    if (!id || running.value) return;

    running.value = true;
    try {
      responseData.value = await editorStore.saveWorkflowCode(id, buildFormData());
      applyFormData(responseData.value?.form_data);

      const status = responseData.value?.status;
      if (status === 'complete') {
        notify('positive', 'Code export completed');
      } else if (status === 'preview') {
        notify('positive', 'Code preview generated');
      } else if (responseMessage.value) {
        notify('info', responseMessage.value);
      } else {
        notify('warning', 'No export response returned');
      }
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Save code failed');
    } finally {
      running.value = false;
    }
  }

  async function deleteArtifacts() {
    const id = toValue(workflowId);
    if (!id || clearing.value) return;

    clearing.value = true;
    try {
      await editorStore.deleteWorkflowSaveCode(id);
      resetLocalState();
      notify('positive', 'Save Code artifacts deleted');
    } catch (err) {
      notify('negative', extractErrorMessage(err) || 'Failed to delete artifacts');
    } finally {
      clearing.value = false;
    }
  }

  function handleClear() {
    if (busy.value) return;

    if (!hasPriorExport.value) {
      resetLocalState();
      return;
    }

    $q.dialog({
      title: 'Delete Save Code artifacts?',
      message: 'This removes exported files and clears stored IR. You can export again later.',
      cancel: { flat: true, label: 'Cancel', color: 'grey-5' },
      ok: { unelevated: true, label: 'Delete', color: 'negative' },
      dark: true,
    }).onOk(() => {
      void deleteArtifacts();
    });
  }

  watch(
    () => [toValue(workflowId), toValue(workflowName)],
    () => {
      if (!exportName.value.trim() || exportName.value === lastAutoExportName.value) {
        syncExportName({ force: true });
      }
    },
    { immediate: true },
  );

  if (open != null) {
    watch(() => toValue(open), (isOpen) => {
      if (isOpen) {
        void loadSavedState();
      }
    });
  }

  return {
    EXPORT_FORMAT_OPTIONS,
    FILES_COLUMNS,
    maximized,
    exportName,
    exportFormat,
    executeExport,
    running,
    loading,
    clearing,
    downloadingKind,
    responseData,
    canRun,
    downloading,
    busy,
    hasPriorExport,
    runButtonLabel,
    executionOrder,
    filesRows,
    statusMeta,
    graphStats,
    requirementsText,
    exportedAtLabel,
    exportFormatLabel,
    resetLocalState,
    handleClear,
    handleDownload,
    handleRun,
  };
}
