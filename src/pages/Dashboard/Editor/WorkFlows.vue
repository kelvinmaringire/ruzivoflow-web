<template>
  <q-page class="workflows-page">
    <div class="workflows-wrap">
      <q-banner
        v-if="isMobile"
        class="workflows-mobile-banner q-mb-md"
        rounded
        dense
        inline-actions
      >
        <template #avatar>
          <q-icon name="info" />
        </template>
        Workflow management and the node editor are desktop-only.
        <template #action>
          <q-btn
            flat
            rounded
            no-caps
            label="OK"
            color="primary"
          />
        </template>
      </q-banner>

      <q-card class="workflows-hero" flat bordered>
        <q-card-section class="row items-start q-col-gutter-md">
          <div class="col-12 col-sm">
            <div class="text-h5 text-weight-bold">Workflows</div>
            <div class="text-body2 text-grey-4 q-mt-xs">
              Create and manage your Ruzivoflow workflows.
            </div>
          </div>

          <div class="col-12 col-sm-auto">
            <div class="row items-center justify-start justify-sm-end q-gutter-sm">
              <q-btn
                v-if="Platform.is.electron"
                flat
                rounded
                no-caps
                color="grey-4"
                icon="refresh"
                label="Reload app"
                class="gt-xs"
                @click="reloadApp"
              />
              <q-btn
                v-if="Platform.is.electron"
                flat
                rounded
                color="grey-4"
                icon="refresh"
                class="lt-sm"
                aria-label="Reload app"
                @click="reloadApp"
              />
              <q-btn
                v-show="!showForm"
                unelevated
                rounded
                no-caps
                color="primary"
                icon="add"
                label="New workflow"
                class="gt-xs"
                :disable="isMobile"
                @click="showForm = true"
              />
              <q-btn
                v-show="!showForm"
                unelevated
                rounded
                color="primary"
                icon="add"
                class="lt-sm"
                aria-label="New workflow"
                :disable="isMobile"
                @click="showForm = true"
              />

              <q-btn
                v-show="showForm"
                unelevated
                rounded
                no-caps
                color="warning"
                icon="close"
                label="Close"
                class="gt-xs"
                @click="showForm = false"
              />
              <q-btn
                v-show="showForm"
                unelevated
                rounded
                color="warning"
                icon="close"
                class="lt-sm"
                aria-label="Close form"
                @click="showForm = false"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>

      <q-slide-transition>
        <div v-show="showForm && !isMobile" class="q-mt-md">
          <q-card class="workflows-card" flat bordered>
            <q-card-section class="row items-center q-col-gutter-sm">
              <div class="col">
                <div class="text-subtitle1 text-weight-bold">Create workflow</div>
                <div class="text-caption text-grey-5">Name max 20 chars, description max 200.</div>
              </div>
            </q-card-section>

            <q-separator class="workflows-sep" />

            <q-card-section>
              <q-form @submit.prevent="createWorkflow" @reset="onReset">
                <div class="row q-col-gutter-md">
                  <div class="col-12 col-md-5">
                    <q-input
                      v-model="newWorkflow.name"
                      label="Name"
                      outlined
                      dense
                      :maxlength="20"
                      :counter="true"
                      class="workflows-input"
                    />
                  </div>
                  <div class="col-12 col-md-7">
                    <q-input
                      v-model="newWorkflow.description"
                      label="Description"
                      outlined
                      dense
                      type="textarea"
                      :maxlength="200"
                      :counter="true"
                      autogrow
                      class="workflows-input"
                    />
                  </div>
                </div>

                <div class="row items-center q-gutter-sm q-mt-md">
                  <q-btn label="Create" type="submit" color="primary" unelevated rounded no-caps />
                  <q-btn label="Reset" type="reset" color="primary" flat rounded no-caps />
                </div>
              </q-form>
            </q-card-section>
          </q-card>
        </div>
      </q-slide-transition>

      <q-card class="workflows-card q-mt-md" flat bordered>
        <q-card-section class="row items-center q-col-gutter-sm">
          <div class="col-12 col-sm">
            <div class="text-subtitle1 text-weight-bold">Your workflows</div>
          </div>
          <div class="col-12 col-sm-auto">
            <q-input
              v-model="filter"
              dense
              outlined
              debounce="250"
              placeholder="Search…"
              class="workflows-search"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
              <template #append>
                <q-icon v-if="filter" name="close" class="cursor-pointer" @click="filter = ''" />
              </template>
            </q-input>
          </div>
        </q-card-section>

        <q-separator class="workflows-sep" />

        <q-table
          class="workflows-table"
          :rows="editorStore.workflows"
          :columns="columns"
          :filter="filter"
          row-key="id"
          flat
          :grid="$q.screen.lt.md"
          :rows-per-page-options="[5, 10, 20, 50]"
          :pagination="{ rowsPerPage: 10 }"
        >
          <template #body="props">
            <q-tr :props="props">
              <q-td key="name" :props="props" class="workflows-table__name">
                <div class="text-body1 text-weight-medium">{{ props.row.name }}</div>
                <div
                  v-if="props.row.description"
                  class="text-caption text-grey-5 ellipsis-2-lines q-mt-xs"
                >
                  {{ props.row.description }}
                </div>
              </q-td>
              <q-td key="view" :props="props">
                <q-btn
                  @click="viewWorkflow(props.row)"
                  color="secondary"
                  flat
                  round
                  icon="visibility"
                  :disable="isMobile"
                >
                  <q-tooltip class="bg-primary">View</q-tooltip>
                </q-btn>
              </q-td>
              <q-td key="edit" :props="props">
                <q-btn
                  @click="editWorkflow(props.row)"
                  color="accent"
                  flat
                  round
                  icon="edit"
                  :disable="isMobile"
                >
                  <q-tooltip class="bg-primary">Edit</q-tooltip>
                </q-btn>
              </q-td>
              <q-td key="delete" :props="props">
                <q-btn
                  @click="deleteWorkflow(props.row)"
                  color="negative"
                  flat
                  round
                  icon="delete"
                  :disable="isMobile"
                >
                  <q-tooltip class="bg-primary">Delete</q-tooltip>
                </q-btn>
              </q-td>
              <q-td key="editor" :props="props">
                <q-btn
                  :to="{ name: 'editor', params: { id: props.row.id } }"
                  color="primary"
                  flat
                  round
                  icon="insights"
                  :disable="isMobile"
                >
                  <q-tooltip class="bg-primary">Open editor</q-tooltip>
                </q-btn>
              </q-td>
            </q-tr>
          </template>

          <template #item="props">
            <div class="col-12 col-sm-6 col-md-4">
              <q-card class="workflows-item" flat bordered>
                <q-card-section class="q-pb-sm">
                  <div class="text-subtitle1 text-weight-bold ellipsis">
                    {{ props.row.name }}
                  </div>
                  <div
                    v-if="props.row.description"
                    class="text-caption text-grey-5 ellipsis-3-lines q-mt-xs"
                  >
                    {{ props.row.description }}
                  </div>
                </q-card-section>

                <q-separator class="workflows-sep" />

                <q-card-actions align="right" class="q-pa-sm">
                  <q-btn
                    flat
                    round
                    color="secondary"
                    icon="visibility"
                    aria-label="View"
                    @click="viewWorkflow(props.row)"
                    :disable="isMobile"
                  />
                  <q-btn
                    flat
                    round
                    color="accent"
                    icon="edit"
                    aria-label="Edit"
                    @click="editWorkflow(props.row)"
                    :disable="isMobile"
                  />
                  <q-btn
                    flat
                    round
                    color="negative"
                    icon="delete"
                    aria-label="Delete"
                    @click="deleteWorkflow(props.row)"
                    :disable="isMobile"
                  />
                  <q-btn
                    flat
                    round
                    color="primary"
                    icon="insights"
                    aria-label="Open editor"
                    :to="{ name: 'editor', params: { id: props.row.id } }"
                    :disable="isMobile"
                  />
                </q-card-actions>
              </q-card>
            </div>
          </template>
        </q-table>
      </q-card>
    </div>

    <q-dialog v-model="showViewWorkflow" backdrop-filter="blur(4px) saturate(150%)" >
      <q-card class="workflows-dialog" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">{{ currentWorkflow.name }}</div>
        </q-card-section>

        <q-card-section class="q-pt-none text-grey-4">
           {{ currentWorkflow.description || 'No description provided.' }}
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat rounded no-caps label="Close" color="primary" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showEditWorkflow" backdrop-filter="blur(4px) saturate(150%)" persistent>
      <q-card class="workflows-dialog" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Edit workflow</div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form>
            <div class="row q-col-gutter-md">
              <div class="col-12">
                <q-input
                  v-model="currentWorkflow.name"
                  label="Name"
                  outlined
                  dense
                  :maxlength="20"
                  :counter="true"
                  class="workflows-input"
                />
              </div>
              <div class="col-12">
                <q-input
                  v-model="currentWorkflow.description"
                  label="Description"
                  outlined
                  dense
                  type="textarea"
                  :maxlength="200"
                  :counter="true"
                  autogrow
                  class="workflows-input"
                />
              </div>
            </div>
          </q-form>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            label="Save"
            type="submit"
            color="primary"
            unelevated
            rounded
            no-caps
            @click="editWorkflowFunction"
          />
          <q-btn flat rounded no-caps label="Close" color="primary" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showDeleteWorkflow" backdrop-filter="blur(4px) saturate(150%)" >
      <q-card class="workflows-dialog" flat bordered>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Delete workflow</div>
        </q-card-section>

        <q-card-section class="text-grey-4">
          <div>
            Are you sure you want to delete
            <span class="text-negative text-weight-bold">{{ currentWorkflow.name }}</span>?
          </div>
          <div class="q-mt-sm text-caption text-grey-5">
            This will permanently remove all associated nodes, data, and connections.
            This action is irreversible.
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn
            label="Delete"
            color="negative"
            unelevated
            rounded
            no-caps
            @click="deleteWorkflowFunction"
          />
          <q-btn flat rounded no-caps label="Cancel" color="primary" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

  </q-page>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useQuasar, Platform, useMeta } from 'quasar';
import { useEditorStore } from '../../../stores/editor-store';
import { useAuthStore } from '../../../stores/auth-store';

const authStore = useAuthStore();
const editorStore = useEditorStore();
const $q = useQuasar();

useMeta({ title: 'Workflows' });
const isMobile = computed(() => $q.screen.lt.md);

function reloadApp() {
  window.location.reload();
}
const filter = ref('');
const newWorkflow = ref({
  name: '',
  description: '',
});
const showForm = ref(false);
const showViewWorkflow = ref(false);
const showEditWorkflow = ref(false);
const showDeleteWorkflow = ref(false);
const currentWorkflow = ref({
  id: null,
  name: '',
  description: '',
});

const columns = [
  {
    name: 'name', align: 'left', label: 'NAME', field: 'name', sortable: true,
  },
  { name: 'view', align: 'center', label: 'VIEW' },
  { name: 'edit', align: 'center', label: 'EDIT' },
  { name: 'delete', align: 'center', label: 'DELETE' },
  { name: 'editor', align: 'center', label: 'NODE EDITOR' },

];

function onReset() {
  newWorkflow.value.name = '';
  newWorkflow.value.description = '';
}
async function createWorkflow() {
  if (isMobile.value) {
    $q.notify({
      type: 'warning',
      message: 'Workflow management is desktop-only for now.',
      position: 'top',
    });
    return;
  }
  if (!newWorkflow.value.name) {
    $q.notify({
      type: 'negative',
      message: 'Workflow name is required.',
      position: 'top',
    });
  } else if (newWorkflow.value.name.length > 20) {
    $q.notify({
      type: 'negative',
      message: 'The workflow name must have less than 20 characters.',
      position: 'top',
    });
  } else if (newWorkflow.value.description.length > 200) {
    $q.notify({
      type: 'negative',
      message: 'The workflow description must have less than 200 characters.',
      position: 'top',
    });
  } else {
    try {
      const workflow = newWorkflow.value;
      workflow.user = authStore.userId;
      await editorStore.createWorkflow(newWorkflow.value);

      $q.notify({
        type: 'positive',
        message: 'Workflow created',
        position: 'top',
      });

      newWorkflow.value = { name: '', description: '' };
      showForm.value = false;
    } catch (err) {
      if (err.response.data.detail) {
        $q.notify({
          type: 'negative',
          message: err.response.data.detail,
          position: 'top',
        });
      }
    }
  }
}

function viewWorkflow(workflow) {
  if (isMobile.value) return;
  currentWorkflow.value = workflow;
  showViewWorkflow.value = true;
}
function editWorkflow(workflow) {
  if (isMobile.value) return;
  currentWorkflow.value = JSON.parse(JSON.stringify(workflow));
  showEditWorkflow.value = true;
}
async function editWorkflowFunction() {
  if (isMobile.value) return;
  try {
    await editorStore.editWorkflow(currentWorkflow.value);

    $q.notify({
      type: 'positive',
      message: 'Workflow edited',
      position: 'top',
    });

    showEditWorkflow.value = false;
  } catch (err) {
    if (err.response.data.detail) {
      $q.notify({
        type: 'negative',
        message: err.response.data.detail,
        position: 'top',
      });
    }
  }
}
function deleteWorkflow(workflow) {
  if (isMobile.value) return;
  currentWorkflow.value = workflow;
  showDeleteWorkflow.value = true;
}

async function deleteWorkflowFunction() {
  if (isMobile.value) return;
  try {
    await editorStore.deleteWorkflow(currentWorkflow.value);

    $q.notify({
      type: 'positive',
      message: 'Workflow delete',
      position: 'top',
    });

    showDeleteWorkflow.value = false;
  } catch (err) {
    if (err.response.data.detail) {
      $q.notify({
        type: 'negative',
        message: err.response.data.detail,
        position: 'top',
      });
    }
  }
}

</script>

<style scoped>
.workflows-page {
  padding: 0;
}

.workflows-wrap {
  max-width: 1200px;
  margin: 0 auto;
  padding: 6px 0 18px;
}

.workflows-mobile-banner {
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
  backdrop-filter: blur(10px);
}

.workflows-mobile-banner .q-icon {
  color: #38bdf8;
}

.workflows-hero,
.workflows-card,
.workflows-item,
.workflows-dialog {
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.workflows-sep {
  opacity: 0.16;
}

.workflows-search {
  min-width: 260px;
}

.workflows-table :deep(.q-table__top),
.workflows-table :deep(.q-table__bottom) {
  background: transparent;
}

.workflows-table :deep(th),
.workflows-table :deep(td) {
  border-color: rgba(255, 255, 255, 0.08);
}

.workflows-table :deep(th) {
  color: rgba(255, 255, 255, 0.78);
  font-weight: 700;
  letter-spacing: 0.35px;
}

.workflows-table :deep(td) {
  color: rgba(255, 255, 255, 0.86);
}

.workflows-table :deep(th:first-child),
.workflows-table :deep(td.workflows-table__name) {
  text-align: left;
}

.workflows-table :deep(td.workflows-table__name > div) {
  text-align: left;
}

.workflows-input :deep(.q-field__native),
.workflows-input :deep(textarea) {
  color: rgba(255, 255, 255, 0.88);
}

.ellipsis-2-lines,
.ellipsis-3-lines {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ellipsis-2-lines {
  -webkit-line-clamp: 2;
}

.ellipsis-3-lines {
  -webkit-line-clamp: 3;
}

@media (max-width: 599px) {
  .workflows-wrap {
    padding-top: 2px;
  }

  .workflows-search {
    min-width: 100%;
  }
}
</style>
