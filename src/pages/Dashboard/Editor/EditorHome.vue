<template>
  <q-page class="editor-home-page">
    <NodeEditorMobileGate v-if="isMobile" />

    <div v-else class="editor-home">
      <div class="editor-home__canvas">
        <div class="editor-home__empty">
          <q-icon name="account_tree" size="56px" color="accent" />
          <h1 class="editor-home__title">Node editor</h1>
          <p class="editor-home__lead">
            Pick a workflow from the header switcher to open the canvas.
            Your latest workflow is highlighted for quick access.
          </p>

          <div class="editor-home__actions">
            <q-btn
              v-if="latestWorkflow"
              outline
              unelevated
              rounded
              no-caps
              color="accent"
              icon="play_arrow"
              :label="openLatestLabel"
              :to="{ name: 'editor', params: { id: latestWorkflow.id } }"
              class="editor-home__cta"
            />
            <q-btn
              outline
              rounded
              no-caps
              color="primary"
              icon="list_alt"
              label="Manage workflows"
              :to="{ name: 'workflows' }"
              class="editor-home__cta"
            />
          </div>

          <p class="editor-home__hint text-grey-6">
            Tip: use the workflow menu in the top bar — it stays out of the canvas.
          </p>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, useMeta } from 'quasar';
import { storeToRefs } from 'pinia';
import NodeEditorMobileGate from 'src/components/Editor/NodeEditor/NodeEditorMobileGate.vue';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'EditorHome' });

useMeta({ title: 'Node editor' });

const $q = useQuasar();
const router = useRouter();
const editorStore = useEditorStore();
const { workflows } = storeToRefs(editorStore);

const isMobile = computed(() => $q.screen.lt.md);

// Workflow.updated/.created are plain DateFields (day precision, no time component) —
// see node_editor/models.py. The API serializes the model fields verbatim (no _at
// suffix), so `updated` must come first: it's the actual "last touched" timestamp,
// while `created` never changes after the row is made.
function workflowRecency(workflow) {
  const timestamp = workflow.updated ?? workflow.created;
  if (timestamp) {
    const parsed = Date.parse(timestamp);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number(workflow.id) || 0;
}

const latestWorkflow = computed(() => {
  const list = workflows.value || [];
  if (!list.length) return null;
  return [...list].sort((a, b) => workflowRecency(b) - workflowRecency(a))[0];
});

const openLatestLabel = computed(() => {
  const name = latestWorkflow.value?.name;
  if (!name) return 'Open Workflow';
  return `Open "${name}" Workflow`;
});

async function redirectIfNoWorkflows() {
  if ((workflows.value?.length || 0) > 0) return false;
  await router.replace({ name: 'workflows' });
  return true;
}

onMounted(async () => {
  await editorStore.fetchWorkflows();
  if (await redirectIfNoWorkflows()) return;
  void editorStore.fetchNodes();
  void editorStore.fetchNodeCategories();
});
</script>

<style scoped>
.editor-home-page {
  padding: 0;
  min-height: 100%;
  background: radial-gradient(circle at top right, #1f2937 0%, #111827 40%, #0b1220 100%);
}

.editor-home {
  height: calc(100vh - 52px);
  min-height: 480px;
  padding: 0;
}

.editor-home__canvas {
  height: 100%;
  margin: 0;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 0;
  background:
    linear-gradient(rgba(148, 163, 184, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.04) 1px, transparent 1px),
    rgba(2, 6, 23, 0.35);
  background-size: 28px 28px, 28px 28px, auto;
  display: flex;
  align-items: center;
  justify-content: center;
}

.editor-home__empty {
  max-width: 440px;
  padding: 28px 24px;
  text-align: center;
  border-radius: 18px;
  background: rgba(11, 15, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.editor-home__title {
  margin: 12px 0 0;
  font-size: 1.6rem;
  font-weight: 850;
  color: rgba(255, 255, 255, 0.95);
}

.editor-home__lead {
  margin: 10px 0 0;
  color: rgba(255, 255, 255, 0.62);
  line-height: 1.55;
  font-size: 0.95rem;
}

.editor-home__actions {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.editor-home__cta {
  font-weight: 750;
}

.editor-home__hint {
  margin: 16px 0 0;
  font-size: 0.8rem;
}
</style>
