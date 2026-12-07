import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import { useContentapiStore } from 'src/stores/contentapi-store';
// eslint-disable-next-line import/first
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The store behind the Documents page and the editor's file pickers. The
 * upload action is the interesting one: it builds the multipart body by hand
 * and has to normalise three different response shapes the API can return
 * (see content_api/views.py DocumentListCreate.create).
 */

const { api } = vi.hoisted(() => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('src/boot/axios', () => ({ api }));

const DOC = { id: 1, title: 'sales', collection: 4 };
const OTHER_DOC = { id: 2, title: 'costs', collection: 4 };

function file(name) {
  return new File(['a,b\n1,2\n'], name, { type: 'text/csv' });
}

/** Signs in with a token the upload action can read. */
function signIn(access = 'access-token') {
  useAuthStore().token = { access, refresh: 'refresh-token' };
}

beforeEach(() => {
  window.localStorage.clear();
  api.get.mockReset();
  api.post.mockReset();
  api.delete.mockReset();
  setActivePinia(createPinia());
});

describe('fetching', () => {
  it('loads documents', async () => {
    api.get.mockResolvedValue({ data: [DOC] });

    const store = useContentapiStore();
    await store.fetchDocuments();

    expect(api.get).toHaveBeenCalledWith('api/content_api/documents/');
    expect(store.documents).toEqual([DOC]);
  });

  it('loads collections', async () => {
    api.get.mockResolvedValue({ data: [{ id: 4, name: 'Editor' }] });

    const store = useContentapiStore();
    await store.fetchCollections();

    expect(api.get).toHaveBeenCalledWith('api/content_api/collections/');
    expect(store.collections).toEqual([{ id: 4, name: 'Editor' }]);
  });

  it('loads images', async () => {
    api.get.mockResolvedValue({ data: [{ id: 7, title: 'chart' }] });

    const store = useContentapiStore();
    await store.fetchImages();

    expect(api.get).toHaveBeenCalledWith('api/content_api/images/');
    expect(store.images).toEqual([{ id: 7, title: 'chart' }]);
  });

  it('lets a failed fetch reach the caller', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));

    await expect(useContentapiStore().fetchDocuments()).rejects.toThrow('Network Error');
  });
});

describe('prependDocument', () => {
  it('puts a freshly uploaded document at the top of the list', () => {
    const store = useContentapiStore();
    store.documents = [DOC];

    store.prependDocument(OTHER_DOC);

    expect(store.documents).toEqual([OTHER_DOC, DOC]);
  });

  it('moves an existing document to the top instead of duplicating it', () => {
    const store = useContentapiStore();
    store.documents = [DOC, OTHER_DOC];

    store.prependDocument({ ...OTHER_DOC, title: 'costs (updated)' });

    expect(store.documents.map((d) => d.id)).toEqual([2, 1]);
    expect(store.documents[0].title).toBe('costs (updated)');
  });

  it('ignores anything without an id', () => {
    const store = useContentapiStore();
    store.documents = [DOC];

    store.prependDocument(null);
    store.prependDocument({ title: 'no id' });

    expect(store.documents).toEqual([DOC]);
  });
});

describe('uploadDocuments', () => {
  function lastUpload() {
    const [url, body, config] = api.post.mock.calls.at(-1);
    return { url, body, config };
  }

  it('posts every file under the same `file` key the API reads as a list', async () => {
    signIn();
    api.post.mockResolvedValue({ data: [DOC, OTHER_DOC] });

    await useContentapiStore().uploadDocuments([file('one.csv'), file('two.csv')], 4);

    const { url, body } = lastUpload();
    expect(url).toBe('api/content_api/documents/');
    expect(body.getAll('file').map((f) => f.name)).toEqual(['one.csv', 'two.csv']);
  });

  it('tags the upload with the target collection', async () => {
    signIn();
    api.post.mockResolvedValue({ data: [DOC] });

    await useContentapiStore().uploadDocuments([file('one.csv')], 4);

    expect(lastUpload().body.get('collection')).toBe('4');
  });

  it('omits the collection when none is given, letting the API default it', async () => {
    signIn();
    api.post.mockResolvedValue({ data: [DOC] });

    await useContentapiStore().uploadDocuments([file('one.csv')], null);

    expect(lastUpload().body.has('collection')).toBe(false);
  });

  it('sends the bearer token explicitly, since the multipart headers are overridden', async () => {
    signIn('fresh-access-token');
    api.post.mockResolvedValue({ data: [DOC] });

    await useContentapiStore().uploadDocuments([file('one.csv')], 4);

    expect(lastUpload().config.headers.Authorization).toBe('Bearer fresh-access-token');
  });

  it('normalises the multi-file success response', async () => {
    signIn();
    api.post.mockResolvedValue({ data: [DOC, OTHER_DOC] });

    const result = await useContentapiStore().uploadDocuments([file('a.csv'), file('b.csv')], 4);

    expect(result).toEqual({ created: [DOC, OTHER_DOC], errors: [] });
  });

  it('normalises the single-file success response into the same shape', async () => {
    signIn();
    api.post.mockResolvedValue({ data: DOC });

    const result = await useContentapiStore().uploadDocuments([file('a.csv')], 4);

    expect(result).toEqual({ created: [DOC], errors: [] });
  });

  it('surfaces the per-file errors of a partly failed batch', async () => {
    signIn();
    const errors = [{ file: 'bad.csv', errors: { file: ['Too long.'] } }];
    api.post.mockResolvedValue({ data: { created: [DOC], errors } });

    const result = await useContentapiStore().uploadDocuments([file('a.csv'), file('bad.csv')], 4);

    expect(result).toEqual({ created: [DOC], errors });
  });

  it('defaults the error list when the API sends created without errors', async () => {
    signIn();
    api.post.mockResolvedValue({ data: { created: [DOC] } });

    const result = await useContentapiStore().uploadDocuments([file('a.csv')], 4);

    expect(result).toEqual({ created: [DOC], errors: [] });
  });

  it('lets a rejected upload reach the page, which notifies', async () => {
    signIn();
    api.post.mockRejectedValue({ response: { status: 400 } });

    await expect(useContentapiStore().uploadDocuments([file('a.csv')], 4)).rejects.toBeTruthy();
  });
});

describe('deleteDocument', () => {
  it('deletes the document and drops it from the list', async () => {
    api.delete.mockResolvedValue({});
    const store = useContentapiStore();
    store.documents = [DOC, OTHER_DOC];

    await store.deleteDocument(1);

    expect(api.delete).toHaveBeenCalledWith('api/content_api/documents/1/');
    expect(store.documents).toEqual([OTHER_DOC]);
  });

  it('leaves the list alone when the id is not in it', async () => {
    api.delete.mockResolvedValue({});
    const store = useContentapiStore();
    store.documents = [DOC];

    await store.deleteDocument(99);

    expect(store.documents).toEqual([DOC]);
  });

  it('keeps the document listed when the request fails', async () => {
    api.delete.mockRejectedValue({ response: { status: 404 } });
    const store = useContentapiStore();
    store.documents = [DOC];

    await expect(store.deleteDocument(1)).rejects.toBeTruthy();
    expect(store.documents).toEqual([DOC]);
  });
});

describe('deleteDocuments', () => {
  it('resolves before any of the deletions have finished', async () => {
    /**
     * Known defect, pinned rather than hidden: the action iterates with
     * `ids.forEach(async (id) => ...)`, so awaiting it returns immediately and
     * neither the requests nor their failures are waited on. DocumentsPage.vue
     * (deleteSelected) awaits this call and then reports success, so a delete
     * that 404s or times out is still announced as "Documents deleted
     * successfully". Replacing forEach with `Promise.all(ids.map(...))` fixes
     * it, and should flip this expectation to an emptied list.
     */
    let releaseDeletes;
    const pending = new Promise((resolve) => { releaseDeletes = resolve; });
    api.delete.mockReturnValue(pending);

    const store = useContentapiStore();
    store.documents = [DOC, OTHER_DOC];

    await store.deleteDocuments([1, 2]);

    // Both documents are still listed: the DELETEs are still in flight.
    expect(store.documents).toEqual([DOC, OTHER_DOC]);

    releaseDeletes({});
  });

  it('does start a request per id', async () => {
    api.delete.mockResolvedValue({});

    const store = useContentapiStore();
    store.documents = [DOC, OTHER_DOC];

    await store.deleteDocuments([1, 2]);

    expect(api.delete).toHaveBeenCalledTimes(2);
    expect(api.delete).toHaveBeenCalledWith('api/content_api/documents/1/');
    expect(api.delete).toHaveBeenCalledWith('api/content_api/documents/2/');
  });
});
