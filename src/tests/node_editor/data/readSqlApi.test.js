import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { fetchReadSqlTables } from 'src/components/Editor/DataManipulation/utils/readSqlApi';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The Read SQL panel's table picker probes the connection before the user
 * hits Apply. It posts database credentials, so the two guards worth pinning
 * are that it refuses to send them without a signed-in bearer token, and that
 * a failed probe surfaces the server's reason rather than a generic message —
 * that reason is how the user finds out the host or password is wrong.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const CONNECTION = {
  engine: 'postgresql',
  host: 'db.test',
  port: 5432,
  database: 'analytics',
  username: 'reader',
  password: 'secret',
};

function signIn(access = 'access-token') {
  useAuthStore().token = { access, refresh: 'refresh-token' };
}

beforeEach(() => {
  window.localStorage.clear();
  api.post.mockReset();
  setActivePinia(createPinia());
});

describe('fetchReadSqlTables', () => {
  it('posts the connection to the node\'s probe endpoint', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { tables: [] } });

    await fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION });

    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe('api/node_editor/node_item/42/read_sql/tables/');
    expect(body).toEqual(CONNECTION);
  });

  it('sends the bearer token', async () => {
    signIn('fresh-access-token');
    api.post.mockResolvedValue({ data: { tables: [] } });

    await fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION });

    const config = api.post.mock.calls[0][2];
    expect(config.headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('returns the tables the server listed', async () => {
    signIn();
    const tables = [{ name: 'orders', columns: [{ name: 'id', type: 'integer' }] }];
    api.post.mockResolvedValue({ data: { tables } });

    expect(await fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .toEqual(tables);
  });

  it('returns an empty list when the response carries no tables', async () => {
    signIn();
    api.post.mockResolvedValue({ data: {} });

    expect(await fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION })).toEqual([]);
  });

  it('returns an empty list when tables is not a list', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { tables: 'orders' } });

    expect(await fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION })).toEqual([]);
  });

  it('refuses to probe before the node has been saved', async () => {
    /** There is no endpoint to post to until the node exists. */
    signIn();

    await expect(fetchReadSqlTables({ nodeItemId: null, connection: CONNECTION }))
      .rejects.toThrow('Save the node before loading tables.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('refuses to send credentials when signed out', async () => {
    await expect(fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('You must be logged in to load tables.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('surfaces the reason the server gave', async () => {
    signIn();
    api.post.mockRejectedValue({
      response: { status: 400, data: { detail: 'could not connect to server: host unreachable' } },
    });

    await expect(fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('could not connect to server: host unreachable');
  });

  it('falls back to the transport error when the server explained nothing', async () => {
    signIn();
    api.post.mockRejectedValue(new Error('Network Error'));

    await expect(fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('Network Error');
  });

  it('falls back to a generic message when there is nothing to go on', async () => {
    signIn();
    api.post.mockRejectedValue({});

    await expect(fetchReadSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('Failed to load tables');
  });
});
