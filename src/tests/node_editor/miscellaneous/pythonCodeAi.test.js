import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { generatePythonCode } from 'src/components/Editor/MiscellaneousData/utils/pythonCodeAi';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The Python Code panel's AI assistant writes code that will then run in the
 * sandbox, so the guards worth pinning are the ones that stop a useless or
 * unauthenticated round trip: no node id means no endpoint to post to, and an
 * empty reply must not silently replace whatever the user already wrote in the
 * editor. When the request does fail, the server's reason is what tells the
 * user their prompt was rejected rather than the network being down.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const NODE_ITEM_ID = 42;
const PROMPT = 'add a total column';

function signIn(access = 'access-token') {
  useAuthStore().token = { access, refresh: 'refresh-token' };
}

beforeEach(() => {
  window.localStorage.clear();
  api.post.mockReset();
  setActivePinia(createPinia());
});

describe('generatePythonCode', () => {
  it('posts the prompt to the node\'s generate endpoint', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { code: 'output_df = input_df' } });

    await generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT });

    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe('api/node_editor/node_item/42/generate_python/');
    expect(body).toEqual({ prompt: PROMPT, context: {} });
  });

  it('sends the bearer token', async () => {
    signIn('fresh-access-token');
    api.post.mockResolvedValue({ data: { code: 'output_df = input_df' } });

    await generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT });

    const config = api.post.mock.calls[0][2];
    expect(config.headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('forwards the upstream data context so the model knows the columns', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { code: 'output_df = input_df' } });
    const context = { rows: 120, columns: 3, column_names: ['a', 'b', 'c'] };

    await generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT, context });

    expect(api.post.mock.calls[0][1].context).toEqual(context);
  });

  it('trims the prompt before sending it', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { code: 'output_df = input_df' } });

    await generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: `  ${PROMPT}  ` });

    expect(api.post.mock.calls[0][1].prompt).toBe(PROMPT);
  });

  it('returns the generated code', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { code: '  output_df = input_df.copy()  ' } });

    expect(await generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .toBe('output_df = input_df.copy()');
  });

  it('refuses to generate before the node has been saved', async () => {
    signIn();

    await expect(generatePythonCode({ nodeItemId: null, userPrompt: PROMPT }))
      .rejects.toThrow('Save the node before generating code.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('refuses an empty prompt', async () => {
    signIn();

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: '   ' }))
      .rejects.toThrow('Describe what you want the Python code to do.');
    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: undefined }))
      .rejects.toThrow('Describe what you want the Python code to do.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('refuses to call the assistant when signed out', async () => {
    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('You must be logged in to use the AI Code Assistant.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects an empty reply rather than blanking the editor', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { code: '   ' } });

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('The model returned empty code.');
  });

  it('rejects a reply with no code field', async () => {
    signIn();
    api.post.mockResolvedValue({ data: {} });

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('The model returned empty code.');
  });

  it('surfaces the reason the server gave', async () => {
    signIn();
    api.post.mockRejectedValue({
      response: { status: 400, data: { detail: 'Generated code must assign output_df = ...' } },
    });

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('Generated code must assign output_df = ...');
  });

  it('falls back to the transport error when the server explained nothing', async () => {
    signIn();
    api.post.mockRejectedValue(new Error('Network Error'));

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('Network Error');
  });

  it('falls back to a generic message when there is nothing to go on', async () => {
    signIn();
    api.post.mockRejectedValue({});

    await expect(generatePythonCode({ nodeItemId: NODE_ITEM_ID, userPrompt: PROMPT }))
      .rejects.toThrow('Failed to generate code');
  });
});
