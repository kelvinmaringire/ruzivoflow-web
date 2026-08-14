<template>
  <div class="editor-node-panel send-mail-node-container">
    <div class="editor-node-intro">
      <q-icon
        name="outgoing_mail"
        color="primary"
        class="editor-node-intro__icon"
      />
      <p class="text-body2 editor-node-intro__text q-mb-none">
        Email the previous node’s output. Write the message, then press
        <strong>Send email</strong> — saving this panel never sends.
      </p>
    </div>

    <!-- What gets attached -->
    <div class="send-mail-upstream q-mb-sm">
      <q-icon
        :name="upstreamIcon"
        size="18px"
      />
      <span>{{ upstreamSummary }}</span>
    </div>

    <!-- Recipients -->
    <div class="send-mail-section q-mb-sm">
      <div class="send-mail-section__label">Recipients</div>

      <q-input
        v-model="formData.to"
        label="To"
        filled
        dense
        hide-bottom-space
        class="q-mb-sm"
        placeholder="someone@example.com, another@example.com"
        :rules="[val => !!(val || '').trim() || 'At least one recipient is required']"
      />

      <div
        v-if="!showCopyFields"
        class="send-mail-copy-toggle"
      >
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          icon="add"
          label="Add Cc / Bcc"
          @click="showCopyFields = true"
        />
      </div>

      <template v-else>
        <q-input
          v-model="formData.cc"
          label="Cc"
          filled
          dense
          hide-bottom-space
          class="q-mb-sm"
        />
        <q-input
          v-model="formData.bcc"
          label="Bcc"
          filled
          dense
          hide-bottom-space
          hint="Blind recipients — they are not shown to anyone else on the email."
        />
      </template>
    </div>

    <!-- Message -->
    <div class="send-mail-section q-mb-sm">
      <div class="send-mail-section__label">Message</div>

      <q-input
        v-model="formData.subject"
        label="Subject"
        filled
        dense
        hide-bottom-space
        class="q-mb-sm"
        :rules="[val => !!(val || '').trim() || 'Subject is required']"
      />
      <q-input
        v-model="formData.body"
        label="Message"
        type="textarea"
        autogrow
        filled
        dense
        hide-bottom-space
        input-style="min-height: 96px"
        placeholder="Hi — here is this week’s summary."
      />
      <div class="send-mail-hint">
        The Ruzivoflow contact signature and a “do not reply” notice are added
        automatically — you don’t need to write one.
      </div>
    </div>

    <!-- Attachment -->
    <div class="send-mail-section q-mb-sm">
      <div class="send-mail-section__label">Attachment</div>

      <q-toggle
        v-model="formData.attach_output"
        dense
        size="sm"
        label="Attach the upstream output"
      />
      <div class="send-mail-hint q-mb-sm">
        {{ attachmentHint }}
      </div>

      <template v-if="formData.attach_output && !upstreamIsReport">
        <q-btn-toggle
          v-model="formData.attachment_format"
          :options="formatOptions"
          toggle-color="primary"
          unelevated
          dense
          spread
          class="send-mail-format-toggle q-mb-sm"
        />
        <q-input
          v-model="formData.attachment_name"
          label="File name"
          filled
          dense
          hide-bottom-space
          :hint="fileNameHint"
        />
      </template>
    </div>

    <div class="row items-center q-mb-sm">
      <div
        v-if="!hasUpstreamConnection && formData.attach_output"
        class="send-mail-warning"
      >
        <q-icon name="link_off" size="16px" />
        Connect a Report or a table to attach it.
      </div>
      <q-space />
      <q-btn
        color="primary"
        icon="send"
        label="Send email"
        :disable="sending || !canSend"
        :loading="sending"
        dense
        unelevated
        @click="handleSend"
      />
    </div>

    <q-banner
      v-if="pipelineError"
      dense
      class="bg-negative text-white q-mb-sm"
    >
      {{ pipelineError }}
    </q-banner>

    <q-banner
      v-if="senderWarning"
      dense
      class="send-mail-note-banner q-mb-sm"
    >
      <template #avatar>
        <q-icon name="warning" />
      </template>
      {{ senderWarning }}
    </q-banner>

    <!-- Result -->
    <div
      v-if="sentReceipt"
      class="send-mail-result q-mb-sm"
    >
      <div class="send-mail-result__head">
        <q-icon name="mark_email_read" size="22px" />
        <div class="send-mail-result__title">{{ sentReceipt.subject }}</div>
        <q-space />
        <div class="send-mail-result__size">{{ prettySize }}</div>
      </div>
      <div class="send-mail-result__meta">
        <div>
          <span class="send-mail-result__key">From</span> {{ sentReceipt.from }}
        </div>
        <div>
          <span class="send-mail-result__key">To</span> {{ sentReceipt.to.join(', ') }}
        </div>
        <div v-if="sentReceipt.cc?.length">
          <span class="send-mail-result__key">Cc</span> {{ sentReceipt.cc.join(', ') }}
        </div>
        <div v-if="sentReceipt.bcc?.length">
          <span class="send-mail-result__key">Bcc</span>
          {{ sentReceipt.bcc.length }} hidden recipient(s)
        </div>
        <div v-if="sentReceipt.attachment_name">
          <span class="send-mail-result__key">Attached</span>
          {{ sentReceipt.attachment_name }}
        </div>
        <div>
          <span class="send-mail-result__key">Sent</span> {{ sentAtLabel }}
        </div>
      </div>
    </div>

    <div
      v-else-if="!pipelineError"
      class="editor-node-placeholder q-mt-md"
    >
      <q-icon
        name="drafts"
        size="2.5em"
        class="q-mb-sm"
      />
      <div class="text-body2">
        Nothing sent yet. Fill in the recipient and subject, then press Send email.
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';

defineOptions({ name: 'SendMailNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const formatOptions = [
  { label: 'CSV', value: 'csv' },
  { label: 'JSON', value: 'json' },
  { label: 'Excel', value: 'excel' },
];

const EXTENSIONS = { csv: '.csv', json: '.json', excel: '.xlsx' };

// original_id values that mean the upstream node emits a document, mirroring
// send_mail.REPORT_TYPES on the backend.
const REPORT_TYPES = new Set(['report', 'Report']);

const sending = ref(false);
const showCopyFields = ref(false);

function defaultFormData() {
  return {
    to: '',
    cc: '',
    bcc: '',
    subject: '',
    body: '',
    attach_output: true,
    attachment_format: 'csv',
    attachment_name: '',
  };
}

const formData = ref(defaultFormData());

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const hasUpstreamConnection = computed(() => Boolean(incomingConnection.value?.sourceId));

const upstreamNode = computed(() => {
  const sourceId = incomingConnection.value?.sourceId;
  if (!sourceId) return null;
  return editorStore.node_items.find(
    (item) => item.workflow === nodeItem.value?.workflow && item.html_id === sourceId,
  ) || null;
});

const upstreamIsReport = computed(() => REPORT_TYPES.has(upstreamNode.value?.original_id));

const upstreamReportFile = computed(() => (
  upstreamIsReport.value ? upstreamNode.value?.response_data?.file_name || '' : ''
));

const upstreamRows = computed(() => upstreamNode.value?.response_data?.stats?.rows ?? null);

const upstreamIcon = computed(() => {
  if (!hasUpstreamConnection.value) return 'link_off';
  return upstreamIsReport.value ? 'description' : 'table_rows';
});

const upstreamSummary = computed(() => {
  if (!hasUpstreamConnection.value) {
    return 'Connect a Report or a table to this node’s left port.';
  }
  if (upstreamIsReport.value) {
    return upstreamReportFile.value
      ? `Attaching the report ${upstreamReportFile.value}`
      : 'Connected to a Report — generate it before sending.';
  }
  if (upstreamRows.value == null) {
    return 'Connected to a table — run the upstream node before sending.';
  }
  return `Attaching ${upstreamRows.value.toLocaleString()} row(s) from the upstream table`;
});

const attachmentHint = computed(() => {
  if (!formData.value.attach_output) {
    return 'Off — a plain message goes out with no file attached.';
  }
  if (upstreamIsReport.value) {
    return 'The Report’s own PDF or Word file is attached exactly as generated.';
  }
  return 'The upstream table is attached in the format you pick below.';
});

const fileNameHint = computed(() => {
  const stem = (formData.value.attachment_name || '').trim();
  const ext = EXTENSIONS[formData.value.attachment_format] || '';
  return stem ? `Attached as ${stem}${ext}` : `Defaults to this node’s id${ext}`;
});

const canSend = computed(() => Boolean(
  (formData.value.to || '').trim() && (formData.value.subject || '').trim(),
));

const responseData = computed(() => nodeItem.value?.response_data || null);

const sentReceipt = computed(() => (responseData.value?.sent ? responseData.value : null));

const senderWarning = computed(() => responseData.value?.sender_warning || '');

const pipelineError = computed(() => {
  const data = responseData.value;
  if (!data || data.pipeline_status !== 'error') return '';
  return data.error || data.message || 'The email could not be sent.';
});

const sentAtLabel = computed(() => {
  const raw = sentReceipt.value?.sent_at;
  if (!raw) return '';
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleString();
});

const prettySize = computed(() => {
  const bytes = sentReceipt.value?.size_bytes;
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
});

function syncFormDataFromNode(fd) {
  if (!fd || typeof fd !== 'object') return;
  formData.value = { ...defaultFormData(), ...fd };
  delete formData.value.node_item_id;
  delete formData.value.execute_send;
  if (formData.value.cc || formData.value.bcc) {
    showCopyFields.value = true;
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => syncFormDataFromNode(fd),
  { immediate: true },
);

/**
 * execute_send is set ONLY by the Send button. Every other save runs the
 * backend handler too, and a delivered email cannot be recalled — so a config
 * save that carried this flag would mail the recipient every time someone
 * fixed a typo in the subject. See send_mail.py.
 */
function buildFormPayload({ executeSend = false } = {}) {
  const payload = {
    node_item_id: props.nodeItemId,
    to: formData.value.to,
    cc: formData.value.cc,
    bcc: formData.value.bcc,
    subject: formData.value.subject,
    body: formData.value.body,
    attach_output: formData.value.attach_output,
    attachment_format: formData.value.attachment_format,
    attachment_name: formData.value.attachment_name,
  };
  if (executeSend) {
    payload.execute_send = true;
  }
  return payload;
}

async function handleSend() {
  if (sending.value || !nodeItem.value || !canSend.value) return;

  // A send is irreversible and goes to a real person, so it is the one action
  // in this editor that asks before it happens. The dialog names the
  // recipients because getting those wrong is the mistake that actually
  // matters — a typo'd subject can be followed up, a misaddressed report
  // cannot be recalled.
  const recipients = [formData.value.to, formData.value.cc, formData.value.bcc]
    .filter((v) => (v || '').trim())
    .join(', ');

  const confirmed = await new Promise((resolve) => {
    $q.dialog({
      title: 'Send this email?',
      message: `“${formData.value.subject}” will be sent to ${recipients}. `
        + 'This cannot be undone.',
      cancel: true,
      persistent: true,
      ok: { label: 'Send', color: 'primary', unelevated: true },
    })
      .onOk(() => resolve(true))
      .onCancel(() => resolve(false));
  });
  if (!confirmed) return;

  sending.value = true;
  try {
    nodeItem.value.formData = buildFormPayload({ executeSend: true });
    await editorStore.editNodeItemFormData(nodeItem.value);
    const data = nodeItem.value?.response_data || {};
    if (data.pipeline_status === 'error') {
      $q.notify({ type: 'negative', message: pipelineError.value });
    } else {
      $q.notify({ type: 'positive', message: data.message || 'Email sent' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to send the email',
    });
  } finally {
    sending.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    formData.value = defaultFormData();
    showCopyFields.value = false;
  },
  buildFormPayload: () => buildFormPayload(),
  isBusy: sending,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.send-mail-upstream {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
  font-size: 12px;
  color: var(--enp-text-muted);
}

.send-mail-section {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid var(--enp-border-soft);
  background: rgba(2, 6, 23, 0.28);
}

.send-mail-section__label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--enp-text-muted);
  margin-bottom: 8px;
}

.send-mail-copy-toggle {
  display: flex;
  justify-content: flex-start;
  color: var(--enp-text-muted);
}

.send-mail-format-toggle {
  border: 1px solid var(--enp-border-soft);
  border-radius: var(--enp-radius-sm);
}

.send-mail-hint {
  font-size: 11px;
  color: var(--enp-text-muted);
  margin-top: 4px;
  line-height: 1.5;
}

.send-mail-warning {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #fcd34d;
}

.send-mail-note-banner {
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid rgba(252, 211, 77, 0.38);
  color: #fde68a;
  font-size: 11px;
}

.send-mail-result {
  padding: 10px 12px 12px;
  border-radius: var(--enp-radius-sm);
  border: 1px solid rgba(52, 211, 153, 0.32);
  background: linear-gradient(
    160deg,
    rgba(52, 211, 153, 0.12) 0%,
    rgba(15, 23, 42, 0.55) 100%
  );
}

.send-mail-result__head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--enp-text);
}

.send-mail-result__title {
  font-weight: 600;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.send-mail-result__size {
  font-size: 11px;
  color: var(--enp-text-muted);
  flex-shrink: 0;
}

.send-mail-result__meta {
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--enp-text-muted);
  word-break: break-word;
}

.send-mail-result__key {
  display: inline-block;
  min-width: 58px;
  color: var(--enp-text-muted);
  opacity: 0.75;
}
</style>
