import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import SocialAuthCallback from 'src/pages/Auth/SocialAuthCallback.vue';
import { useAuthStore } from 'src/stores/auth-store';

/**
 * The landing page for Google sign-in. The API hands the token pair over in
 * the URL fragment (accounts/views.py social_jwt_redirect) and this page is
 * the only thing that reads it, so a silent failure here strands the user on
 * a spinner.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const notify = vi.fn();
vi.mock('quasar', () => ({
  useQuasar: () => ({ notify }),
  useMeta: () => {},
}));

const router = { replace: vi.fn() };
vi.mock('vue-router', () => ({ useRouter: () => router }));

const fetchWorkflows = vi.fn();
const editorState = { workflows: [] };
vi.mock('src/stores/editor-store', () => ({
  useEditorStore: () => ({
    fetchWorkflows,
    get workflows() { return editorState.workflows; },
  }),
}));

const DAY = 60 * 60 * 24;

function jwt(expOffsetSeconds = DAY) {
  const b64 = (obj) => btoa(JSON.stringify(obj))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const exp = Math.floor(Date.now() / 1000) + expOffsetSeconds;
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ user_id: '7', exp })}.sig`;
}

const MOUNT_OPTIONS = {
  global: {
    stubs: { QPage: { template: '<div><slot /></div>' }, QSpinner: true },
    config: { warnHandler: () => {} },
  },
};

async function landOn(fragment) {
  window.location.hash = fragment;
  const wrapper = mount(SocialAuthCallback, MOUNT_OPTIONS);
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
  notify.mockReset();
  router.replace.mockReset();
  fetchWorkflows.mockReset();
  fetchWorkflows.mockResolvedValue(undefined);
  editorState.workflows = [];
  setActivePinia(createPinia());
});

describe('SocialAuthCallback', () => {
  it('signs the user in from the tokens in the fragment', async () => {
    const access = jwt();
    const refresh = jwt(DAY * 7);
    await landOn(`#access=${access}&refresh=${refresh}`);

    const store = useAuthStore();
    expect(store.isAuthenticated).toBe(true);
    expect(JSON.parse(window.localStorage.getItem('token'))).toEqual({ access, refresh });
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }));
  });

  it('opens the workflow list for an account with nothing built yet', async () => {
    await landOn(`#access=${jwt()}&refresh=${jwt(DAY * 7)}`);

    expect(fetchWorkflows).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith({ name: 'workflows' });
  });

  it('opens the editor for a returning account that already has workflows', async () => {
    editorState.workflows = [{ id: 1, name: 'ETL' }];

    await landOn(`#access=${jwt()}&refresh=${jwt(DAY * 7)}`);

    expect(router.replace).toHaveBeenCalledWith({ name: 'editor-home' });
  });

  it('bounces back to login when the fragment carries no tokens', async () => {
    await landOn('');

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
    expect(router.replace).toHaveBeenCalledWith({ name: 'login' });
    expect(fetchWorkflows).not.toHaveBeenCalled();
  });

  it('bounces back to login when only half the pair arrived', async () => {
    await landOn(`#access=${jwt()}`);

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(router.replace).toHaveBeenCalledWith({ name: 'login' });
  });

  it('bounces back to login when the workflow prefetch fails', async () => {
    fetchWorkflows.mockRejectedValue(new Error('network down'));

    await landOn(`#access=${jwt()}&refresh=${jwt(DAY * 7)}`);

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
    expect(router.replace).toHaveBeenCalledWith({ name: 'login' });
  });
});
