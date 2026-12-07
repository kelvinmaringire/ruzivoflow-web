<template>
  <q-btn-dropdown
    flat
    dense
    no-caps
    class="workflow-switcher"
    :class="{ 'workflow-switcher--active': !!currentWorkflow }"
    dropdown-icon="expand_more"
    content-class="workflow-switcher-menu"
    menu-anchor="bottom start"
    menu-self="top start"
  >
    <template #label>
      <div class="workflow-switcher__label">
        <q-icon
          name="account_tree"
          size="18px"
          class="q-mr-xs"
        />
        <span class="workflow-switcher__name ellipsis">
          {{ currentWorkflow?.name || 'Select workflow' }}
        </span>
      </div>
    </template>

    <div class="workflow-switcher-menu__inner">
      <div class="workflow-switcher-menu__header">
        <div
          class="workflow-switcher-menu__avatar"
          aria-hidden="true"
        >
          <q-icon
            name="account_tree"
            size="28px"
          />
        </div>
        <div class="workflow-switcher-menu__meta">
          <div class="workflow-switcher-menu__title">Workflows</div>
          <div class="workflow-switcher-menu__subtitle">
            {{ menuSubtitle }}
          </div>
        </div>
      </div>

      <q-list
        class="workflow-switcher-menu__list"
        dense
        padding
      >
        <q-item
          v-if="!visibleWorkflows.length"
          dense
          class="workflow-switcher-menu__empty"
        >
          <q-item-section>
            No workflows yet
          </q-item-section>
        </q-item>

        <q-item
          v-for="wf in visibleWorkflows"
          :key="wf.id"
          v-close-popup
          clickable
          class="workflow-switcher-menu__item"
          :class="{ 'workflow-switcher-menu__item--active': isCurrent(wf) }"
          @click="openWorkflow(wf)"
        >
          <q-item-section avatar>
            <q-icon :name="isCurrent(wf) ? 'check_circle' : 'account_tree'" />
          </q-item-section>
          <q-item-section>
            <q-item-label class="ellipsis">
              {{ wf.name }}
            </q-item-label>
          </q-item-section>
          <q-item-section
            v-if="isLatest(wf)"
            side
          >
            <q-badge
              outline
              color="orange-5"
              label="Latest"
            />
          </q-item-section>
        </q-item>
      </q-list>

      <div class="workflow-switcher-menu__footer">
        <q-item
          v-close-popup
          clickable
          class="workflow-switcher-menu__item"
          :to="{ name: 'workflows' }"
        >
          <q-item-section avatar>
            <q-icon name="list_alt" />
          </q-item-section>
          <q-item-section>Manage workflows</q-item-section>
        </q-item>
      </div>
    </div>
  </q-btn-dropdown>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'WorkflowSwitcher' });

const editorStore = useEditorStore();
const { workflows } = storeToRefs(editorStore);
const router = useRouter();
const route = useRoute();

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

const sortedWorkflows = computed(() => (
  [...(workflows.value || [])].sort((a, b) => workflowRecency(b) - workflowRecency(a))
));

const latestWorkflow = computed(() => sortedWorkflows.value[0] || null);

const currentWorkflowId = computed(() => {
  if (route.name !== 'editor' || route.params.id == null) return null;
  const raw = route.params.id;
  const n = Number(raw);
  return Number.isNaN(n) ? raw : n;
});

const currentWorkflow = computed(() => {
  if (currentWorkflowId.value == null) return null;
  return (workflows.value || []).find((wf) => wf.id === currentWorkflowId.value) || null;
});

/** Show the 3 most recent; if the open workflow is older, put it in the 3rd slot. */
const visibleWorkflows = computed(() => {
  const recent = sortedWorkflows.value.slice(0, 3);
  const selected = currentWorkflow.value;
  if (!selected) return recent;

  const alreadyShown = recent.some((wf) => wf.id === selected.id);
  if (alreadyShown) return recent;

  if (recent.length < 3) {
    return [...recent, selected];
  }

  return [recent[0], recent[1], selected];
});

const menuSubtitle = computed(() => {
  if (currentWorkflow.value?.name) return currentWorkflow.value.name;
  const count = workflows.value?.length || 0;
  if (!count) return 'Create one to start editing';
  return `${count} workflow${count === 1 ? '' : 's'} available`;
});

function isCurrent(wf) {
  return currentWorkflowId.value != null && wf.id === currentWorkflowId.value;
}

function isLatest(wf) {
  return latestWorkflow.value && wf.id === latestWorkflow.value.id;
}

function openWorkflow(wf) {
  if (!wf?.id) return;
  if (isCurrent(wf)) return;
  // Same path as WorkFlows "Open editor" — remount driven by DashboardLayout router-view key.
  void router.push({ name: 'editor', params: { id: wf.id } });
}

onMounted(() => {
  if (!workflows.value?.length) {
    void editorStore.fetchWorkflows();
  }
});
</script>

<style scoped>
.workflow-switcher {
  color: rgba(255, 255, 255, 0.9);
  font-weight: 650;
  max-width: min(320px, 42vw);
  /* Shrink before the toolbar overflows: a q-btn's intrinsic min-width would
     otherwise push the account menu off the right edge on phones. */
  flex: 0 1 auto;
  min-width: 0;
}

.workflow-switcher :deep(.q-btn__content) {
  min-width: 0;
}

.workflow-switcher__label {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: min(280px, 40vw);
}

@media (max-width: 599px) {
  .workflow-switcher {
    max-width: 34vw;
  }

  .workflow-switcher__label {
    max-width: 100%;
  }
}

.workflow-switcher__name {
  min-width: 0;
}

.workflow-switcher--active {
  background: rgba(255, 152, 0, 0.12);
}
</style>

<!-- Menu is teleported to body — keep styles global for content-class -->
<style>
.workflow-switcher-menu {
  background: transparent !important;
  box-shadow: none !important;
  border: 0 !important;
  padding: 0 !important;
}

.workflow-switcher-menu .q-menu__content,
.workflow-switcher-menu.q-menu {
  background: transparent !important;
  box-shadow: none !important;
}

.workflow-switcher-menu__inner {
  min-width: 280px;
  max-width: min(92vw, 360px);
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(420px 180px at 0% 0%, rgba(255, 152, 0, 0.14), transparent 60%),
    radial-gradient(360px 160px at 100% 100%, rgba(0, 188, 212, 0.10), transparent 55%),
    #121826;
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 152, 0, 0.06);
  color: rgba(255, 255, 255, 0.90);
}

.workflow-switcher-menu__header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 14px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.workflow-switcher-menu__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.22);
  flex-shrink: 0;
}

.workflow-switcher-menu__title {
  font-size: 0.92rem;
  font-weight: 650;
  letter-spacing: 0.2px;
  color: rgba(255, 255, 255, 0.94);
  line-height: 1.2;
}

.workflow-switcher-menu__subtitle {
  margin-top: 2px;
  font-size: 0.75rem;
  color: rgba(226, 232, 240, 0.62);
  line-height: 1.3;
  word-break: break-word;
}

.workflow-switcher-menu__list {
  padding: 6px !important;
}

.workflow-switcher-menu__footer {
  padding: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(0, 0, 0, 0.18);
}

.workflow-switcher-menu__empty {
  min-height: 44px;
  color: rgba(226, 232, 240, 0.55);
}

.workflow-switcher-menu__item {
  border-radius: 8px;
  min-height: 44px;
  color: rgba(255, 255, 255, 0.88);
}

.workflow-switcher-menu__item .q-icon {
  color: rgba(255, 255, 255, 0.72);
}

.workflow-switcher-menu__item:hover,
.workflow-switcher-menu__item:focus {
  background: rgba(255, 152, 0, 0.12) !important;
  color: #ffb74d;
}

.workflow-switcher-menu__item:hover .q-icon,
.workflow-switcher-menu__item:focus .q-icon {
  color: #ffb74d;
}

.workflow-switcher-menu__item--active {
  background: rgba(255, 152, 0, 0.14) !important;
  color: #ffb74d;
}

.workflow-switcher-menu__item--active .q-icon {
  color: #ffb74d;
}
</style>
