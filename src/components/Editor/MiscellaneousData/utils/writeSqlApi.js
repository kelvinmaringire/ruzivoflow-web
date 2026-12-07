/**
 * Write SQL node — table-listing API client.
 *
 * Used by WriteSQL.vue's destination picker to probe the connection before
 * writing. It posts to the same endpoint Read SQL uses (the backend view
 * accepts both node types — same connection fields, same list of tables), so
 * the URL keeps its original read_sql path.
 */
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';

function getBearerAuthHeaders() {
  const access = useAuthStore().token?.access;
  if (!access) return null;
  return { Authorization: `Bearer ${access}` };
}

/**
 * @param {{ nodeItemId: number, connection: object }} options
 * @returns {Promise<Array<{ name: string, columns: Array<{name: string, type: string}> }>>}
 */
export async function fetchWriteSqlTables({ nodeItemId, connection }) {
  if (!nodeItemId) {
    throw new Error('Save the node before loading tables.');
  }

  const authHeaders = getBearerAuthHeaders();
  if (!authHeaders) {
    throw new Error('You must be logged in to load tables.');
  }

  try {
    const { data } = await api.post(
      `api/node_editor/node_item/${nodeItemId}/read_sql/tables/`,
      connection,
      { headers: authHeaders },
    );
    return Array.isArray(data?.tables) ? data.tables : [];
  } catch (err) {
    const detail = err.response?.data?.detail;
    throw new Error(detail || err.message || 'Failed to load tables');
  }
}
