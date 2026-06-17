import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';
import { useAuthStore } from './auth-store.js';

/** Backend FK as `user`, `user_id`, or nested `{ id }`. */
function workflowOwnerUserId(workflow) {
  if (!workflow || typeof workflow !== 'object') return undefined;
  if (workflow.user_id != null) return workflow.user_id;
  const u = workflow.user;
  if (u == null) return undefined;
  if (typeof u === 'object') return u.id ?? u.pk;
  return u;
}

export const useEditorStore = defineStore('editor', {
  state: () => ({
    node_categories: [],
    nodes: [],
    workflows: [],
    node_items: [],
    connections: [],
  }),

  getters: {
    node_cats(state) {
      return state.node_categories.map((cat) => ({
        ...cat, // Spread the original category properties
        chunk_nodes: state.nodes.filter((node) => node.category === cat.id),
      }));
    },
    node_categories_chunk(state) {
      // Helper function to chunk the array
      const chunkArray = (array, chunkSize) => {
        const chunked = [];
        for (let i = 0; i < array.length; i += chunkSize) {
          chunked.push(array.slice(i, i + chunkSize));
        }
        return chunked;
      };

      return state.node_categories.map((cat) => ({
        ...cat, // Spread the original category properties
        chunk_nodes: chunkArray(
          state.nodes.filter((node) => node.category === cat.id),
          4, // Chunk size of 4
        ),
      }));
    },
    workflow_node_items(state) {
      const { workflows } = state;
      const { connections } = state;
      const nodeItems = state.node_items;

      workflows.forEach((workflow) => {
        workflow.node_items = nodeItems.filter((nod) => nod.workflow === workflow.id);
        workflow.connections = connections.filter((conn) => conn.workflow === workflow.id);
      });
      return workflows;
    },

  },

  actions: {
    async fetchNodeCategories() {
      const response = await api.get('node_editor/node_category/');
      this.node_categories = response.data;
    },
    async fetchNodes() {
      const response = await api.get('node_editor/node/');
      this.nodes = response.data;
    },
    async fetchWorkflows() {
      const response = await api.get('node_editor/');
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
    async fetchNodeItems() {
      const response = await api.get('node_editor/node_item/');
      this.node_items = response.data;
    },
    async editNodeItemFormData(nodeItem) {
      const response = await api.put(`node_editor/node_item/form_data/${nodeItem.id}/`, nodeItem);
      const editedNodeItem = this.node_items.find((nd) => nd.id === nodeItem.id);
      const index = this.node_items.indexOf(editedNodeItem);
      this.node_items[index] = response.data;
      return response.data;
    },
    async fetchNodeItem(nodeItemId) {
      const response = await api.get(`node_editor/node_item/${nodeItemId}/`);
      const index = this.node_items.findIndex((nd) => nd.id === nodeItemId);
      if (index >= 0) {
        this.node_items[index] = response.data;
      }
      return response.data;
    },
    /** Save formData, execute the node on the server, and refresh response_data in the store. */
    async runNodeItem(nodeItem) {
      await api.put(`node_editor/node_item/form_data/${nodeItem.id}/`, nodeItem);
      return this.fetchNodeItem(nodeItem.id);
    },
    addNodeItem(nodeItem) {
      this.node_items.push(nodeItem);
    },
    editNodeItem(nodeItem) {
      const editedNodeItem = this.node_items.find((nd) => nd.id === nodeItem.id);
      const index = this.node_items.indexOf(editedNodeItem);
      this.node_items[index] = nodeItem;
    },
    async patchNodeItem(nodeItem, nodeObject) {
      const response = await api.patch(`node_editor/node_item/${nodeItem.id}/`, nodeObject);
      const editedNodeItem = this.node_items.find((nd) => nd.id === nodeItem.id);
      const index = this.node_items.indexOf(editedNodeItem);
      this.node_items[index] = response.data;
    },
    async renameNodeItem(nodeItem, newName) {
      const name = String(newName ?? '').trim().slice(0, 15);
      const response = await api.put(
        `node_editor/node_item/${nodeItem.id}/`,
        { ...nodeItem, name },
      );
      const editedNodeItem = this.node_items.find((nd) => nd.id === nodeItem.id);
      const index = this.node_items.indexOf(editedNodeItem);
      if (index >= 0) {
        this.node_items[index] = response.data;
      }
      return response.data;
    },
    async deleteNodeItem(nodeItem) {
      await api.delete(`node_editor/node_item/${nodeItem.id}/`);
      const deletedNodeItem = this.node_items.find((nd) => nd.id === nodeItem.id);
      const index = this.node_items.indexOf(deletedNodeItem);
      this.node_items.splice(index, 1);
    },
    async fetchConnections() {
      const response = await api.get('node_editor/connection/');
      this.connections = response.data;
    },
    addConnection(conn) {
      this.connections.push(conn);
    },
    deleteConnection(conn) {
      const deletedConnection = this.connections.find((con) => con.id === conn.id);
      const index = this.connections.indexOf(deletedConnection);
      this.connections.splice(index, 1);
    },
    async createWorkflow(workflow) {
      const response = await api.post('node_editor/', workflow);
      this.workflows.unshift(response.data);
    },
    async editWorkflow(workflow) {
      const response = await api.put(`node_editor/${workflow.id}/`, workflow);
      const editedWorkflow = this.workflows.find((wf) => wf.id === workflow.id);
      const index = this.workflows.indexOf(editedWorkflow);
      this.workflows[index] = response.data;
    },
    async deleteWorkflow(workflow) {
      await api.delete(`node_editor/${workflow.id}/`);
      const deletedWorkflow = this.workflows.find((wf) => wf.id === workflow.id);
      const index = this.workflows.indexOf(deletedWorkflow);
      this.workflows.splice(index, 1);
    },

  },
});
