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
        {{ narrowLayoutMessage }}
        <template #action>
          <q-btn flat rounded no-caps label="OK" color="primary" />
        </template>
      </q-banner>

      <header class="workflows-header">
        <div class="workflows-header__copy">
          <h1 class="workflows-header__title">Workflows</h1>
          <p class="workflows-header__lead">
            {{ pageLead }}
          </p>
        </div>

        <div class="workflows-header__actions">
          <q-btn
            v-if="Platform.is.electron"
            flat
            dense
            rounded
            no-caps
            color="grey-4"
            icon="refresh"
            label="Reload"
            class="gt-xs"
            @click="reloadApp"
          />
          <q-btn
            v-if="Platform.is.electron"
            flat
            dense
            round
            color="grey-4"
            icon="refresh"
            class="lt-sm"
            aria-label="Reload app"
            @click="reloadApp"
          />

          <q-btn
            v-if="!showForm"
            unelevated
            dense
            rounded
            no-caps
            icon="add"
            label="New workflow"
            class="gt-xs workflows-btn-create"
            :disable="isMobile"
            @click="openCreateForm"
          />
          <q-btn
            v-if="!showForm"
            unelevated
            dense
            round
            icon="add"
            class="lt-sm workflows-btn-create"
            aria-label="New workflow"
            :disable="isMobile"
            @click="openCreateForm"
          />

          <q-btn
            v-if="showForm && hasWorkflows"
            flat
            dense
            rounded
            no-caps
            color="grey-4"
            icon="expand_less"
            label="Hide form"
            class="gt-xs"
            @click="closeCreateForm"
          />
          <q-btn
            v-if="showForm && hasWorkflows"
            flat
            dense
            round
            color="grey-4"
            icon="expand_less"
            class="lt-sm"
            aria-label="Hide form"
            @click="closeCreateForm"
          />
        </div>
      </header>

      <p v-if="hasWorkflows && !showForm" class="workflows-howto">
        Click <strong>Open</strong> to build on the canvas.
        Use View, Edit, or Delete to manage a workflow — or select several to delete at once.
      </p>

      <q-slide-transition>
        <section
          v-show="showForm && !isMobile"
          class="workflows-create"
          :class="{ 'workflows-create--focus': !hasWorkflows }"
        >
          <div class="workflows-create__title">
            {{ hasWorkflows ? 'Create a new workflow' : 'Start here — create your first workflow' }}
          </div>
          <div class="workflows-create__hint">
            Give it a short name, then you’ll go straight to the node editor
            to add nodes and connect them.
          </div>

          <q-form
            class="workflows-create__form"
            @submit.prevent="createWorkflow"
            @reset="onReset"
            toolname="create-workflow"
            tooldescription="Create a new, empty workflow and open it in the node editor."
            toolautosubmit
          >
            <div class="workflows-create__fields">
              <q-input
                v-model="newWorkflow.name"
                label="Name"
                name="name"
                toolparamdescription="Workflow name, up to 20 characters"
                outlined
                dense
                :maxlength="20"
                :counter="true"
                class="workflows-input"
                autofocus
              />
              <q-input
                v-model="newWorkflow.description"
                label="Description (optional)"
                name="description"
                toolparamdescription="Optional workflow description, up to 200 characters"
                outlined
                dense
                type="textarea"
                :maxlength="200"
                :counter="true"
                autogrow
                class="workflows-input"
              />
            </div>

            <div class="workflows-create__footer">
              <q-btn
                label="Create & open editor"
                type="submit"
                unelevated
                rounded
                no-caps
                icon="account_tree"
                class="workflows-btn-create"
              />
              <q-btn label="Reset" type="reset" color="grey-4" flat rounded no-caps />
            </div>
          </q-form>
        </section>
      </q-slide-transition>

      <section v-if="hasWorkflows" class="workflows-list">
        <div class="workflows-list__bar">
          <div class="workflows-list__label">
            <q-checkbox
              dense
              color="primary"
              class="workflows-select-page"
              :model-value="allPageSelected"
              :indeterminate="somePageSelected"
              :disable="isMobile || !pageWorkflows.length"
              aria-label="Select all workflows on this page"
              @update:model-value="toggleSelectPage"
            >
              <q-tooltip>Select all on this page</q-tooltip>
            </q-checkbox>
            Your workflows
            <span class="workflows-list__count">{{ workflows.length }}</span>
            <span v-if="selected.length" class="workflows-list__selected">
              • {{ selected.length }} selected
            </span>
          </div>
          <div class="workflows-list__toolbar">
            <q-btn
              flat
              outlined
              dense
              rounded
              no-caps
              icon="delete_outline"
              label="Delete selected"
              :disable="!selected.length || isMobile"
              :loading="bulkDeleting"
              class="gt-xs workflows-act workflows-act--delete"
              @click="confirmBulkDelete"
            />
            <q-btn
              flat
              outlined
              dense
              round
              icon="delete_outline"
              :disable="!selected.length || isMobile"
              :loading="bulkDeleting"
              class="lt-sm workflows-act workflows-act--delete"
              aria-label="Delete selected"
              @click="confirmBulkDelete"
            />
            <q-input
              v-model="filter"
              dense
              outlined
              debounce="250"
              placeholder="Search…"
              class="workflows-search"
            >
              <template #prepend>
                <q-icon name="search" size="18px" />
              </template>
              <template #append>
                <q-icon
                  v-if="filter"
                  name="close"
                  size="18px"
                  class="cursor-pointer"
                  @click="filter = ''"
                />
              </template>
            </q-input>
          </div>
        </div>

        <q-table
          class="workflows-table"
          :rows="editorStore.workflows"
          :columns="columns"
          :filter="filter"
          row-key="id"
          flat
          hide-header
          selection="multiple"
          v-model:selected="selected"
          v-model:pagination="pagination"
          :selected-rows-label="getSelectedString"
          :grid="$q.screen.lt.md"
          :rows-per-page-options="[5, 10, 15]"
        >
          <template #body="props">
            <q-tr
              :props="props"
              class="workflows-row"
              :class="props.rowIndex % 2 === 0 ? 'workflows-row--a' : 'workflows-row--b'"
            >
              <q-td key="name" :props="props" class="workflows-row__main">
                <div class="workflows-row__inner">
                  <q-checkbox
                    v-model="props.selected"
                    dense
                    color="primary"
                    class="workflows-row__check"
                    :disable="isMobile"
                    aria-label="Select workflow"
                  />
                  <div class="workflows-row__content">
                    <div class="workflows-row__name">{{ props.row.name }}</div>
                    <div
                      v-if="props.row.description"
                      class="workflows-row__desc"
                    >
                      {{ props.row.description }}
                    </div>
                  </div>
                </div>
              </q-td>

              <q-td key="actions" :props="props" class="workflows-row__actions-cell">
                <div class="workflows-actions">
                  <q-btn
                    :to="{ name: 'editor', params: { id: props.row.id } }"
                    flat
                    outlined
                    dense
                    no-caps
                    icon="play_arrow"
                    label="Open"
                    class="workflows-act workflows-act--open"
                    :disable="isMobile"
                  />
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="visibility"
                    class="workflows-act workflows-act--view gt-xs"
                    :disable="isMobile"
                    @click="viewWorkflow(props.row)"
                  >
                    <q-tooltip>View workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    round
                    icon="visibility"
                    class="workflows-act workflows-act--view lt-sm"
                    aria-label="View workflow"
                    :disable="isMobile"
                    @click="viewWorkflow(props.row)"
                  >
                    <q-tooltip>View workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="edit"
                    class="workflows-act workflows-act--edit gt-xs"
                    :disable="isMobile"
                    @click="editWorkflow(props.row)"
                  >
                    <q-tooltip>Edit workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    round
                    icon="edit"
                    class="workflows-act workflows-act--edit lt-sm"
                    aria-label="Edit workflow"
                    :disable="isMobile"
                    @click="editWorkflow(props.row)"
                  >
                    <q-tooltip>Edit workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="delete_outline"
                    class="workflows-act workflows-act--delete gt-xs"
                    :disable="isMobile"
                    @click="deleteWorkflow(props.row)"
                  >
                    <q-tooltip>Delete workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    round
                    icon="delete_outline"
                    class="workflows-act workflows-act--delete lt-sm"
                    aria-label="Delete workflow"
                    :disable="isMobile"
                    @click="deleteWorkflow(props.row)"
                  >
                    <q-tooltip>Delete workflow</q-tooltip>
                  </q-btn>
                </div>
              </q-td>
            </q-tr>
          </template>

          <template #item="props">
            <div class="col-12">
              <article
                class="workflows-card-item"
                :class="props.rowIndex % 2 === 0 ? 'workflows-row--a' : 'workflows-row--b'"
              >
                <div class="workflows-card-item__top">
                  <q-checkbox
                    :model-value="props.selected"
                    dense
                    color="primary"
                    :disable="isMobile"
                    aria-label="Select workflow"
                    @update:model-value="props.toggleSelection(props.row)"
                  />
                  <div class="workflows-row__content">
                    <div class="workflows-row__name">{{ props.row.name }}</div>
                    <div
                      v-if="props.row.description"
                      class="workflows-row__desc"
                    >
                      {{ props.row.description }}
                    </div>
                  </div>
                </div>

                <div class="workflows-actions workflows-actions--wrap">
                  <q-btn
                    :to="{ name: 'editor', params: { id: props.row.id } }"
                    flat
                    outlined
                    dense
                    rounded
                    no-caps
                    icon="play_arrow"
                    label="Open"
                    class="workflows-act workflows-act--open"
                    :disable="isMobile"
                  />
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="visibility"
                    class="workflows-act workflows-act--view"
                    aria-label="View workflow"
                    :disable="isMobile"
                    @click="viewWorkflow(props.row)"
                  >
                    <q-tooltip>View workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="edit"
                    class="workflows-act workflows-act--edit"
                    aria-label="Edit workflow"
                    :disable="isMobile"
                    @click="editWorkflow(props.row)"
                  >
                    <q-tooltip>Edit workflow</q-tooltip>
                  </q-btn>
                  <q-btn
                    flat
                    outlined
                    dense
                    icon="delete_outline"
                    class="workflows-act workflows-act--delete"
                    aria-label="Delete workflow"
                    :disable="isMobile"
                    @click="deleteWorkflow(props.row)"
                  >
                    <q-tooltip>Delete workflow</q-tooltip>
                  </q-btn>
                </div>
              </article>
            </div>
          </template>

          <template #no-data>
            <div class="workflows-empty-filter">
              No workflows match “{{ filter }}”.
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <q-dialog v-model="showViewWorkflow" backdrop-filter="blur(4px) saturate(150%)">
      <q-card class="workflows-dialog" flat>
        <q-card-section>
          <div class="text-h6 text-weight-bold">{{ currentWorkflow.name }}</div>
        </q-card-section>

        <q-card-section v-if="currentWorkflow.description" class="q-pt-none text-grey-4">
          {{ currentWorkflow.description }}
        </q-card-section>

        <q-card-actions align="right" class="q-gutter-sm">
          <q-btn
            flat
            outlined
            rounded
            no-caps
            icon="play_arrow"
            label="Open editor"
            class="workflows-act workflows-act--open"
            :to="{ name: 'editor', params: { id: currentWorkflow.id } }"
            v-close-popup
          />
          <q-btn flat rounded no-caps label="Close" color="grey-4" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showEditWorkflow" backdrop-filter="blur(4px) saturate(150%)" persistent>
      <q-card class="workflows-dialog" flat>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Edit workflow</div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <q-form>
            <div class="column q-gutter-md">
              <q-input
                v-model="currentWorkflow.name"
                label="Name"
                outlined
                dense
                :maxlength="20"
                :counter="true"
                class="workflows-input"
              />
              <q-input
                v-model="currentWorkflow.description"
                label="Description (optional)"
                outlined
                dense
                type="textarea"
                :maxlength="200"
                :counter="true"
                autogrow
                class="workflows-input"
              />
            </div>
          </q-form>
        </q-card-section>

        <q-card-actions align="right" class="q-gutter-sm">
          <q-btn
            label="Save"
            unelevated
            rounded
            no-caps
            class="workflows-act workflows-act--save"
            @click="editWorkflowFunction"
          />
          <q-btn flat rounded no-caps label="Close" color="grey-4" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showDeleteWorkflow" backdrop-filter="blur(4px) saturate(150%)">
      <q-card class="workflows-dialog" flat>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Delete workflow</div>
        </q-card-section>

        <q-card-section class="text-grey-4">
          <div>
            Are you sure you want to delete
            <span class="text-negative text-weight-bold">{{ currentWorkflow.name }}</span>?
          </div>
          <div class="q-mt-sm text-caption text-grey-5">
            This permanently removes associated nodes, data, and connections.
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-gutter-sm">
          <q-btn
            label="Delete"
            unelevated
            rounded
            no-caps
            class="workflows-act workflows-act--delete"
            @click="deleteWorkflowFunction"
          />
          <q-btn flat rounded no-caps label="Cancel" color="grey-4" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="showBulkDeleteDialog" backdrop-filter="blur(4px) saturate(150%)">
      <q-card class="workflows-dialog" flat>
        <q-card-section>
          <div class="text-h6 text-weight-bold">Confirm deletion</div>
        </q-card-section>
        <q-card-section class="text-grey-4">
          <div>
            Are you sure you want to delete
            <span class="text-negative text-weight-bold">{{ selected.length }}</span>
            workflow(s)?
          </div>
          <div class="q-mt-sm text-caption text-grey-5">
            This permanently removes associated nodes, data, and connections.
          </div>
        </q-card-section>
        <q-card-actions align="right" class="q-gutter-sm">
          <q-btn flat rounded no-caps label="Cancel" color="grey-4" v-close-popup />
          <q-btn
            unelevated
            rounded
            no-caps
            label="Delete"
            class="workflows-act workflows-act--delete"
            :loading="bulkDeleting"
            @click="deleteSelected"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import {
  ref, computed, watch, onMounted,
} from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar, Platform, useMeta } from 'quasar';
import { storeToRefs } from 'pinia';
import { useEditorStore } from '../../../stores/editor-store';
import { useAuthStore } from '../../../stores/auth-store';
import { extractErrorMessage } from '../../../utils/editorNodeUtils';

defineOptions({ name: 'WorkFlows' });

const authStore = useAuthStore();
const editorStore = useEditorStore();
const { workflows } = storeToRefs(editorStore);
const router = useRouter();
const $q = useQuasar();

useMeta({ title: 'Workflows' });

const isMobile = computed(() => $q.screen.lt.md);
const hasWorkflows = computed(() => (workflows.value?.length || 0) > 0);

// In the desktop app this banner can only mean the window was made narrower
// than the `md` breakpoint, so "desktop-only" would be nonsense there.
const narrowLayoutMessage = computed(() => (Platform.is.electron
  ? 'Widen or maximize the window to manage workflows and open the node editor.'
  : 'Workflow management and the node editor are desktop-only.'));
const pageLead = computed(() => {
  if (!hasWorkflows.value) {
    return 'A workflow is your project canvas. Create one below, '
      + 'then add and connect nodes in the editor.';
  }
  const count = workflows.value.length;
  const countText = count === 1 ? '1 workflow' : `${count} workflows`;
  return `${countText} ready. Open one to edit the canvas, or create another anytime.`;
});

function reloadApp() {
  window.location.reload();
}

const filter = ref('');
const selected = ref([]);
const bulkDeleting = ref(false);
const showBulkDeleteDialog = ref(false);
const pagination = ref({
  page: 1,
  rowsPerPage: 5,
  sortBy: null,
  descending: false,
});
const newWorkflow = ref({
  name: '',
  description: '',
});
const showForm = ref(true);
const formManuallyToggled = ref(false);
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
    name: 'name', align: 'left', label: 'Name', field: 'name', sortable: true,
  },
  { name: 'actions', align: 'right', label: 'Actions' },
];

const filteredWorkflows = computed(() => {
  const list = workflows.value || [];
  const query = filter.value?.trim().toLowerCase();
  if (!query) return list;
  return list.filter((wf) => {
    const name = String(wf.name || '').toLowerCase();
    const description = String(wf.description || '').toLowerCase();
    return name.includes(query) || description.includes(query);
  });
});

const pageWorkflows = computed(() => {
  const rows = filteredWorkflows.value;
  const { page, rowsPerPage } = pagination.value;
  if (!rowsPerPage) return rows;
  const start = (page - 1) * rowsPerPage;
  return rows.slice(start, start + rowsPerPage);
});

const allPageSelected = computed(() => {
  const pageRows = pageWorkflows.value;
  if (!pageRows.length) return false;
  const selectedIds = new Set(selected.value.map((wf) => wf.id));
  return pageRows.every((wf) => selectedIds.has(wf.id));
});

const somePageSelected = computed(() => {
  const pageRows = pageWorkflows.value;
  if (!pageRows.length) return false;
  const selectedIds = new Set(selected.value.map((wf) => wf.id));
  const selectedOnPage = pageRows.filter((wf) => selectedIds.has(wf.id)).length;
  return selectedOnPage > 0 && selectedOnPage < pageRows.length;
});

const getSelectedString = () => (
  selected.value.length > 0 ? `${selected.value.length} workflow(s) selected` : ''
);

function toggleSelectPage(checked) {
  if (isMobile.value) return;
  const pageRows = pageWorkflows.value;
  const pageIds = new Set(pageRows.map((wf) => wf.id));

  if (checked) {
    const kept = selected.value.filter((wf) => !pageIds.has(wf.id));
    selected.value = [...kept, ...pageRows];
    return;
  }

  selected.value = selected.value.filter((wf) => !pageIds.has(wf.id));
}

function syncFormVisibility() {
  if (formManuallyToggled.value && hasWorkflows.value) return;
  showForm.value = !hasWorkflows.value;
}

function openCreateForm() {
  formManuallyToggled.value = true;
  showForm.value = true;
}

function closeCreateForm() {
  if (!hasWorkflows.value) return;
  formManuallyToggled.value = true;
  showForm.value = false;
}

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
      const payload = {
        ...newWorkflow.value,
        user: authStore.userId,
      };
      const created = await editorStore.createWorkflow(payload);

      $q.notify({
        type: 'positive',
        message: 'Workflow created',
        position: 'top',
      });

      newWorkflow.value = { name: '', description: '' };
      formManuallyToggled.value = false;
      showForm.value = false;

      if (created?.id != null) {
        await router.push({ name: 'editor', params: { id: created.id } });
      }
    } catch (err) {
      if (err.response?.data?.detail) {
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
    if (err.response?.data?.detail) {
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
      message: 'Workflow deleted',
      position: 'top',
    });

    selected.value = selected.value.filter((wf) => wf.id !== currentWorkflow.value.id);
    showDeleteWorkflow.value = false;
    formManuallyToggled.value = false;
    syncFormVisibility();
  } catch (err) {
    if (err.response?.data?.detail) {
      $q.notify({
        type: 'negative',
        message: err.response.data.detail,
        position: 'top',
      });
    }
  }
}

function confirmBulkDelete() {
  if (isMobile.value || !selected.value.length) return;
  showBulkDeleteDialog.value = true;
}

async function deleteSelected() {
  if (isMobile.value || !selected.value.length) return;

  bulkDeleting.value = true;
  const ids = selected.value.map((item) => item.id);

  try {
    await editorStore.deleteWorkflows(ids);
    $q.notify({
      type: 'positive',
      message: 'Workflows deleted successfully',
      position: 'top',
    });
    selected.value = [];
    showBulkDeleteDialog.value = false;
    formManuallyToggled.value = false;
    syncFormVisibility();
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Error deleting workflows',
      position: 'top',
    });
  } finally {
    bulkDeleting.value = false;
  }
}

watch(filter, () => {
  pagination.value = { ...pagination.value, page: 1 };
});

watch(hasWorkflows, () => {
  if (!hasWorkflows.value) {
    formManuallyToggled.value = false;
  }
  syncFormVisibility();
}, { immediate: true });

onMounted(() => {
  void editorStore.fetchWorkflows().then(() => {
    formManuallyToggled.value = false;
    syncFormVisibility();
  });
});
</script>

<style scoped>
.workflows-page {
  padding: 0;
  min-height: 100%;
  color: #e2e8f0;
}

.workflows-wrap {
  max-width: 1100px;
  margin: 0 auto;
  padding: 8px 4px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.workflows-mobile-banner {
  background: rgba(56, 189, 248, 0.1);
  border: none;
  color: #e2e8f0;
}

.workflows-mobile-banner .q-icon {
  color: #38bdf8;
}

.workflows-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 4px 2px 8px;
}

.workflows-header__title {
  margin: 0;
  font-size: 1.7rem;
  font-weight: 800;
  color: #f1f5f9;
  line-height: 1.15;
}

.workflows-header__lead {
  margin: 8px 0 0;
  max-width: 560px;
  color: rgba(226, 232, 240, 0.72);
  font-size: 0.95rem;
  line-height: 1.5;
}

.workflows-header__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.workflows-howto {
  margin: 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.1);
  color: rgba(226, 232, 240, 0.82);
  font-size: 0.88rem;
  line-height: 1.45;
}

.workflows-howto strong {
  color: #7dd3fc;
  font-weight: 700;
}

.workflows-btn-create {
  color: #0c4a6e !important;
  background: #38bdf8 !important;
  font-weight: 700;
}

.workflows-btn-create:hover {
  background: #7dd3fc !important;
}

.workflows-create {
  padding: 16px 0 8px;
}

.workflows-create--focus {
  padding: 18px 16px 20px;
  border-radius: 12px;
  background: rgba(56, 189, 248, 0.08);
}

.workflows-create__title {
  font-size: 1.05rem;
  font-weight: 750;
  color: #f1f5f9;
}

.workflows-create__hint {
  margin-top: 4px;
  color: rgba(226, 232, 240, 0.62);
  font-size: 0.86rem;
  line-height: 1.45;
}

.workflows-create__form {
  margin-top: 14px;
}

.workflows-create__fields {
  display: grid;
  grid-template-columns: minmax(180px, 280px) minmax(0, 1fr);
  gap: 14px;
}

.workflows-create__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.workflows-list {
  margin-top: 4px;
}

.workflows-list__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 4px 2px 12px;
}

.workflows-list__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.95rem;
  font-weight: 750;
  color: #e2e8f0;
}

.workflows-select-page {
  margin-right: 2px;
}

.workflows-list__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.14);
}

.workflows-list__selected {
  font-size: 0.8rem;
  font-weight: 600;
  color: rgba(226, 232, 240, 0.62);
}

.workflows-list__toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.workflows-search {
  min-width: 220px;
  max-width: 280px;
}

.workflows-table {
  background: transparent;
}

.workflows-table :deep(.q-table__top),
.workflows-table :deep(.q-table__bottom) {
  background: transparent;
  border: none;
  color: #94a3b8;
}

.workflows-table :deep(.q-table__bottom) {
  padding: 12px 4px;
}

.workflows-table :deep(tbody td) {
  border: none;
}

.workflows-table :deep(tbody tr + tr td) {
  border: none;
}

.workflows-table :deep(.q-table__grid-content) {
  padding: 0;
  gap: 0;
}

.workflows-table :deep(table) {
  border-collapse: separate;
  border-spacing: 0 8px;
}

.workflows-row--a :deep(td),
.workflows-card-item.workflows-row--a {
  background: rgba(56, 189, 248, 0.12);
}

.workflows-row--b :deep(td),
.workflows-card-item.workflows-row--b {
  background: rgba(15, 23, 42, 0.72);
}

.workflows-row:hover :deep(td),
.workflows-card-item:hover {
  filter: brightness(1.1);
}

.workflows-row__main {
  width: 75%;
  max-width: 75%;
  padding: 16px 18px !important;
  vertical-align: middle;
  border-radius: 12px 0 0 12px;
}

.workflows-row__inner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
}

.workflows-row__check {
  flex-shrink: 0;
  margin-top: 2px;
}

.workflows-row__actions-cell {
  width: 25%;
  padding: 12px 14px !important;
  vertical-align: middle;
  border-radius: 0 12px 12px 0;
}

.workflows-row__content {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.workflows-row__name {
  font-size: 1rem;
  font-weight: 750;
  color: #f8fafc;
}

.workflows-row__desc {
  margin-top: 4px;
  width: 100%;
  max-width: 100%;
  color: rgba(226, 232, 240, 0.68);
  font-size: 0.86rem;
  line-height: 1.45;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.workflows-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}

.workflows-actions--wrap {
  justify-content: flex-start;
  margin-top: 12px;
}

.workflows-act {
  font-weight: 700;
  letter-spacing: 0.15px;
  min-height: 32px;
}

.workflows-act--open {
  color: #4ade80 !important;
  background: transparent !important;
  border-color: #4ade80 !important;
}

.workflows-act--open:hover {
  color: #86efac !important;
  background: rgba(74, 222, 128, 0.12) !important;
  border-color: #86efac !important;
}

.workflows-act--view {
  color: #38bdf8 !important;
  background: transparent !important;
  border-color: #38bdf8 !important;
}

.workflows-act--view:hover {
  color: #7dd3fc !important;
  background: rgba(56, 189, 248, 0.12) !important;
  border-color: #7dd3fc !important;
}

.workflows-act--edit {
  color: #fbbf24 !important;
  background: transparent !important;
  border-color: #fbbf24 !important;
}

.workflows-act--edit:hover {
  color: #fde68a !important;
  background: rgba(251, 191, 36, 0.12) !important;
  border-color: #fde68a !important;
}

.workflows-act--save {
  color: #422006 !important;
  background: #fbbf24 !important;
}

.workflows-act--save:hover {
  background: #fde68a !important;
}

.workflows-act--delete {
  color: #f87171 !important;
  background: transparent !important;
  border-color: #f87171 !important;
}

.workflows-act--delete:hover {
  color: #fca5a5 !important;
  background: rgba(248, 113, 113, 0.12) !important;
  border-color: #fca5a5 !important;
}

.workflows-card-item {
  padding: 16px;
  border-radius: 12px;
  margin-bottom: 8px;
}

.workflows-card-item__top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.workflows-empty-filter {
  padding: 28px 16px;
  text-align: center;
  color: rgba(226, 232, 240, 0.55);
}

.workflows-dialog {
  min-width: min(420px, 92vw);
  color: #e2e8f0;
  background: #1e293b;
  border-radius: 14px;
}

.workflows-input :deep(.q-field__native),
.workflows-input :deep(textarea) {
  color: #e2e8f0;
}

@media (max-width: 899px) {
  .workflows-create__fields {
    grid-template-columns: 1fr;
  }

  .workflows-row__main,
  .workflows-row__actions-cell {
    width: auto;
    max-width: none;
  }
}

@media (max-width: 599px) {
  .workflows-wrap {
    padding: 2px 0 16px;
  }

  .workflows-search {
    min-width: 100%;
    max-width: none;
  }
}
</style>
