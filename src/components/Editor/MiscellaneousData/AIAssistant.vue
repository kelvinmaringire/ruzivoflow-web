<template>
  <div class="editor-node-panel ai-history">
    <div v-if="loading && !turns.length" class="ai-history__list" aria-busy="true">
      <div v-for="n in 3" :key="n" class="ai-history__turn">
        <q-skeleton type="rect" class="ai-history__skeleton ai-history__skeleton--you" />
        <q-skeleton type="rect" class="ai-history__skeleton" />
      </div>
    </div>

    <div v-else-if="error" class="editor-node-empty ai-history__state">
      <q-icon name="cloud_off" size="2em" class="q-mb-sm" />
      <div class="text-body2 q-mb-md">{{ error }}</div>
      <q-btn
        flat
        no-caps
        color="primary"
        icon="refresh"
        label="Try again"
        class="ai-history__retry"
        @click="load"
      />
    </div>

    <div v-else-if="!turns.length" class="editor-node-empty ai-history__state">
      <q-icon name="forum" size="2em" class="q-mb-sm" />
      <div class="text-body2 ai-history__empty-title">No conversation yet</div>
      <div class="text-caption ai-history__empty-text">
        Ask the assistant to build or explain something in this workflow,
        and your questions and its answers will show up here.
      </div>
    </div>

    <div v-else ref="listRef" class="ai-history__list">
      <template v-for="(turn, index) in turns" :key="index">
        <div v-if="dayLabel(index)" class="ai-history__day">
          <span>{{ dayLabel(index) }}</span>
        </div>

        <div class="ai-history__turn">
          <!-- The user's question -->
          <div class="ai-history__row ai-history__row--you">
            <div class="ai-history__bubble ai-history__bubble--you">
              <div class="ai-history__meta">
                You<span v-if="turn.asked_at"> · {{ timeOf(turn.asked_at) }}</span>
              </div>
              <div class="ai-history__question">{{ turn.question }}</div>
              <div v-if="turn.files.length" class="ai-history__files">
                <span v-for="file in turn.files" :key="file" class="ai-history__file">
                  <q-icon name="description" size="13px" />{{ file }}
                </span>
              </div>
              <div v-if="allowAskAgain" class="ai-history__actions">
                <q-btn
                  flat
                  dense
                  no-caps
                  size="sm"
                  icon="replay"
                  label="Ask again"
                  class="ai-history__action ai-history__ask-again"
                  @click="emit('ask-again', turn.question)"
                >
                  <q-tooltip class="bg-grey-10 text-grey-2">
                    Put this question back in the prompt box
                  </q-tooltip>
                </q-btn>
              </div>
            </div>
          </div>

          <!-- The assistant's answer -->
          <div class="ai-history__row">
            <div class="ai-history__bubble">
              <div class="ai-history__meta">
                <q-icon name="auto_awesome" size="13px" class="q-mr-xs" />Assistant<span
                  v-if="turn.answered_at"
                > · {{ timeOf(turn.answered_at) }}</span>
              </div>

              <div
                v-if="outcome(turn)"
                class="ai-history__outcome"
                :class="`ai-history__outcome--${outcome(turn).tone}`"
              >
                <q-icon :name="outcome(turn).icon" size="16px" />
                <span>{{ outcome(turn).text }}</span>
              </div>
              <div v-if="addedSteps(turn).length" class="ai-history__steps">
                <template v-for="(step, i) in addedSteps(turn)" :key="i">
                  <span class="ai-history__step">{{ step }}</span>
                  <q-icon
                    v-if="i < addedSteps(turn).length - 1"
                    name="arrow_forward"
                    size="12px"
                    class="ai-history__step-arrow"
                  />
                </template>
              </div>
              <ul v-if="otherChanges(turn).length" class="ai-history__changes">
                <li v-for="(change, i) in otherChanges(turn)" :key="i">{{ change }}</li>
              </ul>

              <!-- eslint-disable-next-line vue/no-v-html -- sanitised by markdownToHtml -->
              <div class="ai-history__answer" v-html="answerHtml(turn.answer)" />

              <div v-if="turn.warning" class="ai-history__warning">
                <q-icon name="warning_amber" size="15px" />
                <span>{{ turn.warning }}</span>
              </div>

              <div class="ai-history__actions">
                <q-btn
                  flat
                  dense
                  no-caps
                  size="sm"
                  icon="content_copy"
                  label="Copy"
                  class="ai-history__action ai-history__copy"
                  @click="copy(turn.answer)"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useRoute } from 'vue-router';
import { api } from 'src/boot/axios';
import { markdownToHtml } from 'src/utils/simpleMarkdown';

/**
 * The AI assistant's conversation on this workflow, opened from the clock
 * button of WorkflowAiPrompt.vue inside NodeInfoDialog.
 *
 * GET / DELETE api/node_editor/ai_assistant/history/?workflow_id=…
 * The dialog's Clear button calls `clearConfiguration` (exposed below).
 */
const props = defineProps({
  /** Passed by NodeInfoDialog to every panel; unused here. */
  nodeItemId: { type: [Number, String], default: null },
  /** Falls back to the editor route's id. */
  workflowId: { type: Number, default: null },
  /** Bumped by the prompt after each answer, so an open panel reloads. */
  refreshKey: { type: Number, default: 0 },
  /** False when the plan has the assistant disabled: nothing to ask it with. */
  allowAskAgain: { type: Boolean, default: true },
});

const emit = defineEmits(['ask-again', 'cleared']);

const $q = useQuasar();
const route = useRoute();

const HISTORY_URL = 'api/node_editor/ai_assistant/history/';

const turns = ref([]);
const loading = ref(false);
const error = ref('');
const listRef = ref(null);

const resolvedWorkflowId = computed(() => {
  const id = props.workflowId ?? Number(route?.params?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
});

function normalizeTurn(turn) {
  return {
    ...turn,
    files: Array.isArray(turn.files) ? turn.files : [],
    edits: Array.isArray(turn.edits) ? turn.edits : [],
  };
}

async function load() {
  if (!resolvedWorkflowId.value) {
    error.value = 'Open a workflow to see its conversation.';
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const params = { workflow_id: resolvedWorkflowId.value };
    const { data } = await api.get(HISTORY_URL, { params });
    turns.value = Array.isArray(data?.turns) ? data.turns.map(normalizeTurn) : [];
    await nextTick();
    if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight;
  } catch (err) {
    error.value = err?.response?.data?.detail || 'Could not load the conversation.';
  } finally {
    loading.value = false;
  }
}

/** Called by NodeInfoDialog's "Clear history" button. */
function clearConfiguration() {
  if (!resolvedWorkflowId.value || !turns.value.length) return Promise.resolve();
  return new Promise((resolve) => {
    $q.dialog({
      title: 'Clear conversation?',
      message: 'The assistant will forget this workflow’s conversation. '
        + 'Nodes it added stay on your canvas. This cannot be undone.',
      cancel: { flat: true, noCaps: true, label: 'Keep it' },
      ok: {
        color: 'negative', unelevated: true, noCaps: true, label: 'Clear',
      },
      dark: true,
      persistent: true,
    })
      .onOk(async () => {
        try {
          await api.delete(HISTORY_URL, { params: { workflow_id: resolvedWorkflowId.value } });
          turns.value = [];
          emit('cleared');
          $q.notify({ type: 'positive', message: 'Conversation cleared.' });
        } catch (err) {
          $q.notify({
            type: 'negative',
            message: err?.response?.data?.detail || 'Could not clear the conversation.',
          });
        }
        resolve();
      })
      .onCancel(resolve)
      .onDismiss(resolve);
  });
}

defineExpose({ clearConfiguration, reload: load });

// --- wording -----------------------------------------------------------------

const UPPER_WORDS = new Set(['csv', 'json', 'sql', 'api', 'ner', 'pdf']);

/** "bar_chart" -> "Bar Chart", for nodes the backend gave no name. */
function humanizeType(type) {
  return String(type || 'step')
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => (UPPER_WORDS.has(word.toLowerCase())
      ? word.toUpperCase()
      : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function nodeLabel(node) {
  return node?.name || humanizeType(node?.type);
}

function addedSteps(turn) {
  return turn.edits.filter((edit) => edit.action === 'create_node').map((edit) => nodeLabel(edit.node));
}

function otherChanges(turn) {
  return turn.edits.flatMap((edit) => {
    if (edit.action === 'update_node') return [`Changed the settings of ${nodeLabel(edit.node)}`];
    if (edit.action === 'delete_node') return [`Removed ${nodeLabel(edit.node)}`];
    if (edit.action === 'disconnect_nodes') {
      return [`Disconnected ${nodeLabel(edit.source)} from ${nodeLabel(edit.target)}`];
    }
    return []; // new nodes are listed as steps; their connections need no line of their own
  });
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** The one-line result of a build turn; null for a plain chat answer. */
function outcome(turn) {
  if (turn.kind !== 'build' || !turn.status) return null;
  if (turn.status === 'clarify') return { tone: 'info', icon: 'help_outline', text: 'Asked you a question' };
  if (turn.status === 'unsupported') return { tone: 'muted', icon: 'block', text: 'Couldn’t do this one' };
  const added = addedSteps(turn).length;
  return {
    tone: 'success',
    icon: 'check_circle',
    text: added ? `Added ${plural(added, 'step')} to your canvas` : 'Updated your canvas',
  };
}

function answerHtml(answer) {
  return markdownToHtml(answer);
}

// --- dates -------------------------------------------------------------------

function dayKey(iso) {
  if (!iso) return 'earlier';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'earlier' : d.toDateString();
}

function dayLabel(index) {
  const key = dayKey(turns.value[index].asked_at);
  if (index > 0 && dayKey(turns.value[index - 1].asked_at) === key) return '';
  if (key === 'earlier') return 'Earlier';
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (key === today.toDateString()) return 'Today';
  if (key === yesterday.toDateString()) return 'Yesterday';
  return new Date(turns.value[index].asked_at).toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

function timeOf(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    $q.notify({ type: 'positive', message: 'Answer copied.', timeout: 1500 });
  } catch {
    $q.notify({ type: 'negative', message: 'Could not copy. Select the text and copy it instead.' });
  }
}

watch(() => props.refreshKey, () => load());
watch(resolvedWorkflowId, () => load());
onMounted(load);
</script>

<style scoped lang="scss">
.ai-history {
  display: flex;
  flex-direction: column;
}

.ai-history__list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: min(64vh, 640px);
  overflow-y: auto;
  padding: 4px 6px 8px;
}

.node-info-dialog--maximized .ai-history__list {
  max-height: calc(100vh - 170px);
}

.ai-history__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: rgba(203, 213, 225, 0.85);
}

.ai-history__empty-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.ai-history__empty-text {
  max-width: 340px;
  color: rgba(148, 163, 184, 0.9);
}

.ai-history__day {
  display: flex;
  align-items: center;
  gap: 10px;
  color: rgba(148, 163, 184, 0.85);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: rgba(148, 163, 184, 0.18);
  }
}

.ai-history__turn {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ai-history__row {
  display: flex;
  justify-content: flex-start;
}

.ai-history__row--you {
  justify-content: flex-end;
}

.ai-history__bubble {
  max-width: min(640px, 88%);
  padding: 10px 12px 6px;
  border-radius: 14px 14px 14px 4px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #e2e8f0;
  font-size: 13px;
  line-height: 1.5;
}

.ai-history__bubble--you {
  border-radius: 14px 14px 4px 14px;
  background: rgba(14, 116, 144, 0.32);
  border-color: rgba(56, 189, 248, 0.3);
}

.ai-history__meta {
  display: flex;
  align-items: center;
  font-size: 11px;
  font-weight: 600;
  color: rgba(148, 163, 184, 0.95);
  margin-bottom: 4px;
}

.ai-history__question {
  white-space: pre-wrap;
  word-break: break-word;
}

.ai-history__files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.ai-history__file {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.ai-history__outcome {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  margin-bottom: 4px;
}

.ai-history__outcome--success { color: #4ade80; }
.ai-history__outcome--info { color: #38bdf8; }
.ai-history__outcome--muted { color: rgba(148, 163, 184, 0.95); }

.ai-history__steps {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-bottom: 6px;
}

.ai-history__step {
  padding: 1px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(255, 152, 0, 0.14);
  border: 1px solid rgba(255, 152, 0, 0.35);
  color: #fdba74;
}

.ai-history__step-arrow {
  color: rgba(148, 163, 184, 0.8);
}

.ai-history__changes {
  margin: 0 0 6px;
  padding-left: 18px;
  font-size: 12px;
  color: rgba(203, 213, 225, 0.95);
}

.ai-history__answer {
  word-break: break-word;

  :deep(p) { margin: 0 0 6px; }
  :deep(ul), :deep(ol) { margin: 0 0 6px; padding-left: 20px; }
  :deep(li) { margin-bottom: 2px; }
  :deep(code) {
    padding: 0 4px;
    border-radius: 4px;
    font-size: 12px;
    background: rgba(2, 6, 23, 0.55);
  }
  :deep(pre) {
    margin: 0 0 6px;
    padding: 8px 10px;
    overflow-x: auto;
    border-radius: 8px;
    background: rgba(2, 6, 23, 0.65);

    code { padding: 0; background: transparent; }
  }
  :deep(a) { color: #38bdf8; }
}

.ai-history__warning {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 2px 0 4px;
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12px;
  color: #fcd34d;
  background: rgba(251, 191, 36, 0.1);
  border: 1px solid rgba(251, 191, 36, 0.25);
}

.ai-history__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 2px;
}

.ai-history__action {
  color: rgba(148, 163, 184, 0.95) !important;

  &:hover {
    color: #38bdf8 !important;
  }
}

.ai-history__skeleton {
  height: 56px;
  width: 70%;
  border-radius: 14px;
  background: rgba(30, 41, 59, 0.8);
}

.ai-history__skeleton--you {
  align-self: flex-end;
  width: 50%;
  height: 40px;
}
</style>
