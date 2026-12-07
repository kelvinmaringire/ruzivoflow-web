import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { fetchWriteSqlTables } from 'src/components/Editor/MiscellaneousData/utils/writeSqlApi';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The Write SQL panel lists the database's tables so the user can pick a
 * destination. It shares Read SQL's probe endpoint (same connection fields,
 * same list), which is the first thing worth pinning here — if that URL ever
 * diverges, the write panel silently loses its picker.
 *
 * The rest mirrors readSqlApi.test.js for the same reasons: this call carries
 * database credentials, so it must refuse to send them without a signed-in
 * bearer token, and a failed probe must surface the server's own reason —
 * that reason is how the user learns the host or password is wrong.
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    post: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const CONNECTION = {
  db_type: 'postgresql',
  host: 'db.test',
  port: 5432,
  database: 'warehouse',
  username: 'loader',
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

describe('fetchWriteSqlTables', () => {
  it("posts the connection to the node's probe endpoint", async () => {
    signIn();
    api.post.mockResolvedValue({ data: { tables: [] } });

    await fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION });

    const [url, body] = api.post.mock.calls[0];
    // Deliberately read_sql's URL: the backend view serves both node types.
    expect(url).toBe('api/node_editor/node_item/42/read_sql/tables/');
    expect(body).toEqual(CONNECTION);
  });

  it('sends the bearer token', async () => {
    signIn('fresh-access-token');
    api.post.mockResolvedValue({ data: { tables: [] } });

    await fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION });

    const config = api.post.mock.calls[0][2];
    expect(config.headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('returns the tables with their columns', async () => {
    signIn();
    const tables = [{ name: 'orders', columns: [{ name: 'id', type: 'integer' }] }];
    api.post.mockResolvedValue({ data: { tables } });

    expect(await fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .toEqual(tables);
  });

  it('returns an empty list when the database has no tables yet', async () => {
    /** Normal for a write target — the node creates the table on first write. */
    signIn();
    api.post.mockResolvedValue({ data: {} });

    expect(await fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION })).toEqual([]);
  });

  it('returns an empty list when tables is not a list', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { tables: 'orders' } });

    expect(await fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION })).toEqual([]);
  });

  it('refuses to probe before the node has been saved', async () => {
    /** There is no endpoint to post to until the node exists. */
    signIn();

    await expect(fetchWriteSqlTables({ nodeItemId: null, connection: CONNECTION }))
      .rejects.toThrow('Save the node before loading tables.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('refuses to send credentials when signed out', async () => {
    await expect(fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('You must be logged in to load tables.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it("surfaces the server's reason for a failed probe", async () => {
    signIn();
    api.post.mockRejectedValue({
      response: { status: 400, data: { detail: 'permission denied for database warehouse' } },
    });

    await expect(fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('permission denied for database warehouse');
  });

  it('falls back to the transport error when the server sent no detail', async () => {
    signIn();
    api.post.mockRejectedValue(new Error('Network Error'));

    await expect(fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('Network Error');
  });

  it('falls back to a generic message when there is nothing to report', async () => {
    signIn();
    api.post.mockRejectedValue({});

    await expect(fetchWriteSqlTables({ nodeItemId: 42, connection: CONNECTION }))
      .rejects.toThrow('Failed to load tables');
  });
});
