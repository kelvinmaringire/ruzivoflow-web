import { defineStore } from 'pinia';
import { api } from '../boot/axios.js';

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
      const response = await api.get('content_api/collections/');
      this.collections = response.data;
    },
    async fetchDocuments() {
      const response = await api.get('content_api/documents/');
      this.documents = response.data;
    },
    async deleteDocument(id) {
      await api.delete(`content_api/documents/${id}/`);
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
      const response = await api.get('content_api/images/');
      this.images = response.data;
    },

  },
});
