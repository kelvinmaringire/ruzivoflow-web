/**
 * Python Code node — AI assistant API client.
 * Used by PythonCode.vue to request generated code from the backend.
 */
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';

function getBearerAuthHeaders() {
  const access = useAuthStore().token?.access;
  if (!access) return null;
  return { Authorization: `Bearer ${access}` };
}

/**
 * @param {{ nodeItemId: number, userPrompt: string, context?: object }} options
 * @returns {Promise<string>} Generated Python source
 */
export async function generatePythonCode({ nodeItemId, userPrompt, context = {} }) {
  if (!nodeItemId) {
    throw new Error('Save the node before generating code.');
  }

  const prompt = String(userPrompt || '').trim();
  if (!prompt) {
    throw new Error('Describe what you want the Python code to do.');
  }

  const authHeaders = getBearerAuthHeaders();
  if (!authHeaders) {
    throw new Error('You must be logged in to use the AI Code Assistant.');
  }

  try {
    const { data } = await api.post(
      `api/node_editor/node_item/${nodeItemId}/generate_python/`,
      { prompt, context },
      { headers: authHeaders },
    );
    const code = String(data?.code || '').trim();
    if (!code) {
      throw new Error('The model returned empty code.');
    }
    return code;
  } catch (err) {
    const detail = err.response?.data?.detail;
    throw new Error(detail || err.message || 'Failed to generate code');
  }
}
