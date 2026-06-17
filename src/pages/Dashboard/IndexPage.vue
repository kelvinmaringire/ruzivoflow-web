<template>
  <q-page class="dash-home q-pa-md">
    <div class="dash-hero rounded-borders">
      <div class="row items-center justify-between q-col-gutter-md">
        <div class="col-12 col-md">
          <div class="text-overline text-grey-4">Dashboard</div>
          <div class="text-h4 text-weight-bold text-white">
            Welcome back<span v-if="displayName">, {{ displayName }}</span>.
          </div>
          <div class="text-body1 text-grey-4 q-mt-sm">
            Jump back into your workflows or manage your saved documents.
          </div>

          <div class="row q-col-gutter-sm q-mt-md">
            <div class="col-12 col-sm-auto">
              <q-btn
                unelevated
                rounded
                color="primary"
                icon-right="rocket_launch"
                :label="mostRecentWorkflow ? 'Resume latest workflow' : 'Open Workflow Editor'"
                :to="recentEditorRoute"
                class="dash-cta full-width"
              />
            </div>
            <div class="col-12 col-sm-auto">
              <q-btn
                outline
                rounded
                color="grey-4"
                icon="folder"
                label="Documents"
                :to="{ name: 'documents' }"
                class="full-width dash-ghost"
              />
            </div>
          </div>
        </div>

        <div class="col-12 col-md-5">
          <q-card class="dash-mini-card">
            <q-card-section class="q-pb-sm">
              <div class="row items-center justify-between">
                <div class="text-subtitle1 text-weight-bold">Workspace overview</div>
                <q-btn
                  flat
                  dense
                  round
                  icon="refresh"
                  class="dash-icon"
                  :loading="loading"
                  @click="refresh"
                />
              </div>
              <div class="text-caption text-grey-5 q-mt-xs">
                Counts are loaded from your existing editor data.
              </div>
            </q-card-section>

            <q-separator dark />

            <q-card-section>
              <div class="row q-col-gutter-md">
                <div class="col-4">
                  <div class="dash-kpi">
                    <div class="dash-kpi__value">
                      <q-skeleton v-if="loading" type="text" width="48px" />
                      <span v-else>{{ workflowsCount }}</span>
                    </div>
                    <div class="dash-kpi__label">Workflows</div>
                  </div>
                </div>
                <div class="col-4">
                  <div class="dash-kpi">
                    <div class="dash-kpi__value">
                      <q-skeleton v-if="loading" type="text" width="48px" />
                      <span v-else>{{ nodesCount }}</span>
                    </div>
                    <div class="dash-kpi__label">Nodes</div>
                  </div>
                </div>
                <div class="col-4">
                  <div class="dash-kpi">
                    <div class="dash-kpi__value">
                      <q-skeleton v-if="loading" type="text" width="48px" />
                      <span v-else>{{ categoriesCount }}</span>
                    </div>
                    <div class="dash-kpi__label">Categories</div>
                  </div>
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </div>

    <div class="row q-col-gutter-md q-mt-md">
      <div class="col-12 col-md-6">
        <q-card class="dash-card">
          <q-card-section>
            <div class="row items-center justify-between">
              <div class="text-subtitle1 text-weight-bold">Quick actions</div>
              <q-btn flat dense round icon="more_vert" class="dash-icon" />
            </div>
            <div class="text-caption text-grey-5 q-mt-xs">
              Shortcuts to areas that already exist in this dashboard.
            </div>
          </q-card-section>

          <q-separator dark />

          <q-card-section class="q-pt-md">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-btn
                  unelevated
                  rounded
                  icon="insights"
                  label="Ruzivoflow"
                  :to="{ name: 'workflows' }"
                  class="full-width dash-action"
                  color="primary"
                />
              </div>
              <div class="col-12 col-sm-6">
                <q-btn
                  outline
                  rounded
                  icon="folder"
                  label="Documents"
                  :to="{ name: 'documents' }"
                  class="full-width dash-action dash-action--outline"
                  color="grey-4"
                />
              </div>
            </div>
          </q-card-section>
        </q-card>
      </div>

      <div class="col-12 col-md-6">
        <q-card class="dash-card">
          <q-card-section>
            <div class="text-subtitle1 text-weight-bold">Getting started</div>
            <div class="text-caption text-grey-5 q-mt-xs">
              Use the editor to create and connect nodes, then save your results to documents.
            </div>
          </q-card-section>

          <q-separator dark />

          <q-card-section class="q-pt-md">
            <q-list dense class="dash-list">
              <q-item
                v-if="mostRecentWorkflow"
                clickable
                v-ripple
                :to="recentEditorRoute"
                class="dash-list__item"
              >
                <q-item-section avatar><q-icon name="play_arrow" /></q-item-section>
                <q-item-section>
                  <q-item-label>Resume {{ mostRecentWorkflow.name }}</q-item-label>
                  <q-item-label caption class="text-grey-5">
                    Open your most recent workflow editor
                  </q-item-label>
                </q-item-section>
                <q-item-section side><q-icon name="chevron_right" /></q-item-section>
              </q-item>

              <q-item clickable v-ripple :to="{ name: 'workflows' }" class="dash-list__item">
                <q-item-section avatar><q-icon name="edit_note" /></q-item-section>
                <q-item-section>
                  <q-item-label>Open the editor</q-item-label>
                    <q-item-label caption class="text-grey-5">
                      Build a workflow with nodes
                    </q-item-label>
                </q-item-section>
                <q-item-section side><q-icon name="chevron_right" /></q-item-section>
              </q-item>

              <q-item clickable v-ripple :to="{ name: 'documents' }" class="dash-list__item">
                <q-item-section avatar><q-icon name="description" /></q-item-section>
                <q-item-section>
                  <q-item-label>View documents</q-item-label>
                  <q-item-label caption class="text-grey-5">Manage saved files</q-item-label>
                </q-item-section>
                <q-item-section side><q-icon name="chevron_right" /></q-item-section>
              </q-item>
            </q-list>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useMeta } from 'quasar';
import { useAuthStore } from 'src/stores/auth-store';
import { useEditorStore } from 'src/stores/editor-store';

useMeta({ title: 'Dashboard' });

const authStore = useAuthStore();
const editorStore = useEditorStore();
const { profile } = storeToRefs(authStore);

const loading = ref(false);

const displayName = computed(() => profile.value?.username
  || profile.value?.email
  || profile.value?.first_name
  || '');

const workflowsCount = computed(() => editorStore.workflows?.length || 0);
const nodesCount = computed(() => editorStore.nodes?.length || 0);
const categoriesCount = computed(() => editorStore.node_categories?.length || 0);

function workflowRecency(workflow) {
  const timestamp = workflow.updated_at ?? workflow.modified_at ?? workflow.created_at;
  if (timestamp) {
    const parsed = Date.parse(timestamp);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Number(workflow.id) || 0;
}

const mostRecentWorkflow = computed(() => {
  const { workflows } = editorStore;
  if (!workflows?.length) return null;
  return [...workflows].sort((a, b) => workflowRecency(b) - workflowRecency(a))[0];
});

const recentEditorRoute = computed(() => {
  if (!mostRecentWorkflow.value) return { name: 'workflows' };
  return { name: 'editor', params: { id: mostRecentWorkflow.value.id } };
});

async function refresh() {
  loading.value = true;
  try {
    await Promise.all([
      editorStore.fetchWorkflows(),
      editorStore.fetchNodes(),
      editorStore.fetchNodeCategories(),
    ]);

    // Optional: only fetch users if not already loaded, to avoid extra requests.
    if (!authStore.users?.length) {
      await authStore.fetchUsers();
    }
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  refresh();
});
</script>

<style lang="scss" scoped>
.dash-home {
  max-width: 1200px;
  margin: 0 auto;
}

.dash-hero {
  padding: 18px 18px;
  background:
    radial-gradient(900px 420px at 12% 0%, rgba(255, 152, 0, 0.16), transparent 56%),
    radial-gradient(760px 440px at 88% 20%, rgba(0, 188, 212, 0.14), transparent 58%),
    rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.dash-cta {
  font-weight: 750;
  text-transform: none;
}

.dash-ghost {
  text-transform: none;
  border-color: rgba(255, 255, 255, 0.28);
}

.dash-mini-card,
.dash-card {
  background: rgba(11, 15, 23, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.88);
}

.dash-icon {
  color: rgba(255, 255, 255, 0.76);
}

.dash-kpi {
  text-align: center;
}

.dash-kpi__value {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 0.2px;
  color: #ff9800;
  line-height: 1.05;
}

.dash-kpi__label {
  margin-top: 6px;
  font-size: 12px;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.64);
}

.dash-action {
  text-transform: none;
  font-weight: 700;
}

.dash-action--outline {
  border-color: rgba(255, 255, 255, 0.28);
}

.dash-list {
  padding: 0;
}

.dash-list__item {
  border-radius: 14px;
  margin: 6px 0;
  color: rgba(255, 255, 255, 0.84);
}

.dash-list__item :deep(.q-icon) {
  color: rgba(255, 255, 255, 0.78);
}

.dash-list__item:hover {
  background: rgba(255, 255, 255, 0.06);
}

@media (max-width: 599px) {
  .dash-hero {
    padding: 14px 14px;
  }
}
</style>
