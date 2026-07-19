import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';
import { useAuthStore } from './auth-store.js';

export const useContentapiStore = defineStore('contentapi', {
  state: () => ({
    collections: [],
    documents: [],
    images: [],
  }),

  getters: {

  },

  actions: {
    async fetchCollections() {
      const response = await api.get('api/content_api/collections/');
      this.collections = response.data;
    },
    async fetchDocuments() {
      const response = await api.get('api/content_api/documents/');
      this.documents = response.data;
    },
    /** Put a document at the front of the list (e.g. right after upload). */
    prependDocument(doc) {
      if (!doc?.id) return;
      const rest = this.documents.filter((d) => d.id !== doc.id);
      this.documents = [doc, ...rest];
    },
    async uploadDocuments(files, collectionId) {
      const authStore = useAuthStore();
      const formData = new FormData();
      if (collectionId != null) {
        formData.append('collection', collectionId);
      }
      files.forEach((file) => {
        formData.append('file', file);
      });

      const response = await api.post('api/content_api/documents/', formData, {
        headers: {
          Authorization: `Bearer ${authStore.token.access}`,
          Accept: 'application/json',
        },
      });

      const { data } = response;
      if (Array.isArray(data)) {
        return { created: data, errors: [] };
      }
      if (data?.created) {
        return { created: data.created, errors: data.errors || [] };
      }
      return { created: [data], errors: [] };
    },
    async deleteDocument(id) {
      await api.delete(`api/content_api/documents/${id}/`);
      const index = this.documents.findIndex((doc) => doc.id === id);
      if (index !== -1) {
        this.documents.splice(index, 1);
      }
    },
    async deleteDocuments(ids) {
      ids.forEach(async (id) => {
        await this.deleteDocument(id); // Not awaited in sequence
      });
    },
    async fetchImages() {
      const response = await api.get('api/content_api/images/');
      this.images = response.data;
    },

  },
});
