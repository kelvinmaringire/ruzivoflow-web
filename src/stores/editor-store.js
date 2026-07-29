import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';
import { useAuthStore } from './auth-store.js';
import { usePricingStore } from './pricing-store.js';

/** Backend FK as `user`, `user_id`, or nested `{ id }`. */
function workflowOwnerUserId(workflow) {
  if (!workflow || typeof workflow !== 'object') return undefined;
  if (workflow.user_id != null) return workflow.user_id;
  const u = workflow.user;
  if (u == null) return undefined;
  if (typeof u === 'object') return u.id ?? u.pk;
  return u;
}

function indexById(items, id) {
  return items.findIndex((item) => item?.id === id);
}

function chunkArray(array, chunkSize) {
  const chunked = [];
  for (let i = 0; i < array.length; i += chunkSize) {
    chunked.push(array.slice(i, i + chunkSize));
  }
  return chunked;
}

function withPlanDisabledFlag(node, disabledHtmlIds) {
  const htmlId = String(node?.html_id || '').toLowerCase();
  if (!htmlId || !disabledHtmlIds?.size) {
    return { ...node, disabled: false };
  }
  return {
    ...node,
    disabled: disabledHtmlIds.has(htmlId),
  };
}

/** In-flight `ensureNodeCatalog()` request, shared by concurrent callers. */
let nodeCatalogRequest = null;

export const useEditorStore = defineStore('editor', {
  state: () => ({
    node_categories: [],
    nodes: [],
    workflows: [],
    node_items: [],
    connections: [],
  }),

  getters: {
    node_categories_chunk(state) {
      const pricing = usePricingStore();
      const useClientGates = Boolean(pricing.featureGates);
      const disabledHtmlIds = new Set(
        (pricing.disabledNodeHtmlIds || []).map((id) => String(id).toLowerCase()),
      );
      return state.node_categories.map((cat) => ({
        ...cat,
        chunk_nodes: chunkArray(
          state.nodes
            .filter((node) => node.category === cat.id && node.show === true)
            .map((node) => (
              useClientGates
                ? withPlanDisabledFlag(node, disabledHtmlIds)
                : node
            )),
          4,
        ),
      }));
    },
    workflow_node_items(state) {
      const { workflows, connections, node_items: nodeItems } = state;

      workflows.forEach((workflow) => {
        workflow.node_items = nodeItems.filter((nod) => nod.workflow === workflow.id);
        workflow.connections = connections.filter((conn) => conn.workflow === workflow.id);
      });
      return workflows;
    },
  },

  actions: {
    async fetchNodeCategories() {
      const response = await api.get('api/node_editor/node_category/');
      this.node_categories = response.data;
    },
    async fetchNodes() {
      const response = await api.get('api/node_editor/node/');
      this.nodes = response.data;
    },
    /**
     * Node catalog for readers who aren't signed in — the public Documentation page
     * needs it, and `App.vue`'s prefetch deliberately skips anonymous visitors.
     * Both endpoints are read-open, so this works without a token. Idempotent and
     * de-duped: repeated calls (sidebar + overview + a node page) share one request.
     */
    async ensureNodeCatalog() {
      if (this.node_categories.length && this.nodes.length) return;
      if (!nodeCatalogRequest) {
        nodeCatalogRequest = Promise.all([
          this.node_categories.length ? null : this.fetchNodeCategories(),
          this.nodes.length ? null : this.fetchNodes(),
        ]).finally(() => {
          nodeCatalogRequest = null;
        });
      }
      await nodeCatalogRequest;
    },
    async fetchWorkflows() {
      const response = await api.get('api/node_editor/');
      const rows = Array.isArray(response.data) ? response.data : [];
      const uid = useAuthStore().userId;
      if (uid == null || uid === '') {
        this.workflows = [];
        return;
      }
      const uidKey = String(uid);
      this.workflows = rows.filter((wf) => {
        const owner = workflowOwnerUserId(wf);
        return owner !== undefined && owner !== null && String(owner) === uidKey;
      });
    },
    /**
     * Drop the signed-in user's rows on logout. Purely local: every one of these
     * endpoints is IsAuthenticated, so re-fetching them after the token is gone
     * only buys a 401 (and an unhandled rejection) instead of an empty list.
     * Nodes/categories stay put - that catalog is the same for everyone and is
     * still needed to paint the editor for whoever logs in next.
     */
    clearUserData() {
      this.workflows = [];
      this.node_items = [];
      this.connections = [];
    },
    async fetchNodeItems() {
      const response = await api.get('api/node_editor/node_item/');
      this.node_items = response.data;
    },
    async editNodeItemFormData(nodeItem) {
      const response = await api.put(`api/node_editor/node_item/form_data/${nodeItem.id}/`, nodeItem);
      const index = indexById(this.node_items, nodeItem.id);
      if (index >= 0) {
        this.node_items[index] = response.data;
      }
      console.log(response.data);
      return response.data;
    },
    async fetchNodeItem(nodeItemId) {
      const response = await api.get(`api/node_editor/node_item/${nodeItemId}/`);
      const index = indexById(this.node_items, nodeItemId);
      if (index >= 0) {
        this.node_items[index] = response.data;
      }
      return response.data;
    },
    addNodeItem(nodeItem) {
      this.node_items.push(nodeItem);
    },
    editNodeItem(nodeItem) {
      const index = indexById(this.node_items, nodeItem.id);
      if (index >= 0) {
        this.node_items[index] = nodeItem;
      }
    },
    async renameNodeItem(nodeItem, newName) {
      const name = String(newName ?? '').trim().slice(0, 15);
      const response = await api.put(
        `api/node_editor/node_item/${nodeItem.id}/`,
        { ...nodeItem, name },
      );
      const index = indexById(this.node_items, nodeItem.id);
      if (index >= 0) {
        this.node_items[index] = response.data;
      }
      return response.data;
    },
    async deleteNodeItem(nodeItem) {
      await api.delete(`api/node_editor/node_item/${nodeItem.id}/`);
      const index = indexById(this.node_items, nodeItem.id);
      if (index >= 0) {
        this.node_items.splice(index, 1);
      }
    },
    async fetchConnections() {
      const response = await api.get('api/node_editor/connection/');
      this.connections = response.data;
    },
    addConnection(conn) {
      this.connections.push(conn);
    },
    deleteConnection(conn) {
      const index = indexById(this.connections, conn.id);
      if (index >= 0) {
        this.connections.splice(index, 1);
      }
    },
    async createWorkflow(workflow) {
      const response = await api.post('api/node_editor/', workflow);
      this.workflows.unshift(response.data);
      return response.data;
    },
    async editWorkflow(workflow) {
      const response = await api.put(`api/node_editor/${workflow.id}/`, workflow);
      const index = indexById(this.workflows, workflow.id);
      if (index >= 0) {
        this.workflows[index] = response.data;
      }
    },
    async deleteWorkflow(workflow) {
      await api.delete(`api/node_editor/${workflow.id}/`);
      const index = indexById(this.workflows, workflow.id);
      if (index >= 0) {
        this.workflows.splice(index, 1);
      }
    },
    async deleteWorkflows(ids) {
      const idList = (ids || []).map((id) => Number(id)).filter((id) => !Number.isNaN(id));
      if (!idList.length) return { deleted: [] };

      const response = await api.post('api/node_editor/bulk_delete/', { ids: idList });
      const deleted = response.data?.deleted || idList;
      const deletedSet = new Set(deleted.map((id) => Number(id)));
      this.workflows = this.workflows.filter((wf) => !deletedSet.has(Number(wf.id)));
      return response.data;
    },
    async saveWorkflowCode(workflowId, formData) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to export workflow code.');
      }
      const response = await api.post(
        `api/node_editor/${workflowId}/save_code/`,
        formData,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSaveCodeNodeItem(data?.node_item_id);
      return data;
    },
    async fetchWorkflowSaveCode(workflowId) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to load workflow code.');
      }
      const response = await api.get(
        `api/node_editor/${workflowId}/save_code/`,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSaveCodeNodeItem(data?.node_item_id);
      return data;
    },
    async deleteWorkflowSaveCode(workflowId) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to delete workflow code.');
      }
      const response = await api.delete(
        `api/node_editor/${workflowId}/save_code/`,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSaveCodeNodeItem(data?.node_item_id);
      return data;
    },
    async syncSaveCodeNodeItem(nodeItemId) {
      const id = Number(nodeItemId);
      if (!id || Number.isNaN(id)) return;
      try {
        const data = await this.fetchNodeItem(id);
        const index = indexById(this.node_items, id);
        if (index < 0 && data) {
          this.node_items.push(data);
        }
      } catch {
        // Hidden node may not be available yet; ignore refresh failures.
      }
    },
    async saveWorkflowScheduler(workflowId, formData) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to save a workflow schedule.');
      }
      const response = await api.post(
        `api/node_editor/${workflowId}/scheduler/`,
        formData,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSchedulerNodeItem(data?.node_item_id);
      return data;
    },
    async fetchWorkflowScheduler(workflowId) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to load a workflow schedule.');
      }
      const response = await api.get(
        `api/node_editor/${workflowId}/scheduler/`,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSchedulerNodeItem(data?.node_item_id);
      return data;
    },
    async deleteWorkflowScheduler(workflowId) {
      const access = useAuthStore().token?.access;
      if (!access) {
        throw new Error('You must be logged in to delete a workflow schedule.');
      }
      const response = await api.delete(
        `api/node_editor/${workflowId}/scheduler/`,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const { data } = response;
      await this.syncSchedulerNodeItem(data?.node_item_id);
      return data;
    },
    async syncSchedulerNodeItem(nodeItemId) {
      const id = Number(nodeItemId);
      if (!id || Number.isNaN(id)) return;
      try {
        const data = await this.fetchNodeItem(id);
        const index = indexById(this.node_items, id);
        if (index < 0 && data) {
          this.node_items.push(data);
        }
      } catch {
        // Hidden node may not be available yet; ignore refresh failures.
      }
    },
  },
});
