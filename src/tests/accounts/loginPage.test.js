import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import LoginPage from 'src/pages/Auth/LoginPage.vue';

/**
 * Client-side guards on the login form: what it refuses to send, what it
 * normalizes before sending, and where it lands afterwards.
 */

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const notify = vi.fn();
const platform = { is: {} };
vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
  get Platform() { return platform; },
}));

const router = { push: vi.fn(), replace: vi.fn() };
const route = { query: {} };
vi.mock('vue-router', () => ({
  useRouter: () => router,
  useRoute: () => route,
}));

const doLogin = vi.fn();
vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ doLogin }),
}));

const fetchWorkflows = vi.fn();
const editorState = { workflows: [] };
vi.mock('src/stores/editor-store', () => ({
  useEditorStore: () => ({
    fetchWorkflows,
    get workflows() { return editorState.workflows; },
  }),
}));

/** v-model-capable stand-in, so the test can type into the form. */
const QInputStub = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
};

const MOUNT_OPTIONS = {
  global: {
    stubs: {
      QPage: { template: '<div><slot /></div>' },
      QCard: { template: '<div><slot /></div>' },
      QCardSection: { template: '<div><slot /></div>' },
      // The page listens with `@submit.prevent`, so the event object has to
      // travel with the emit or the modifier has nothing to prevent.
      QForm: { emits: ['submit'], template: '<form @submit="$emit(\'submit\', $event)"><slot /></form>' },
      QInput: QInputStub,
      QBtn: { props: ['label'], template: '<button>{{ label }}<slot /></button>' },
      QAvatar: true,
      QIcon: true,
      GoogleIcon: true,
      RouterLink: { props: ['to'], template: '<a><slot /></a>' },
    },
    config: { warnHandler: () => {} },
  },
};

async function submitLogin({ username, password }) {
  const wrapper = mount(LoginPage, MOUNT_OPTIONS);
  await wrapper.find('input[name="username"]').setValue(username);
  await wrapper.find('input[name="password"]').setValue(password);
  await wrapper.find('form').trigger('submit');
  await flushPromises();
  return wrapper;
}

function lastNotification() {
  return notify.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  notify.mockReset();
  router.push.mockReset();
  router.replace.mockReset();
  doLogin.mockReset();
  doLogin.mockResolvedValue(undefined);
  fetchWorkflows.mockReset();
  fetchWorkflows.mockResolvedValue(undefined);
  editorState.workflows = [];
  route.query = {};
  platform.is = {};
  setActivePinia(createPinia());
});

describe('login form guards', () => {
  it('refuses to send an empty form', async () => {
    await submitLogin({ username: '', password: '' });

    expect(doLogin).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      type: 'negative',
      message: 'The provided data is invalid.',
    });
  });

  it('refuses to send a username with no password', async () => {
    await submitLogin({ username: 'jane', password: '' });

    expect(doLogin).not.toHaveBeenCalled();
  });

  it('refuses a password shorter than six characters', async () => {
    await submitLogin({ username: 'jane', password: 'short' });

    expect(doLogin).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      message: 'The password must have 6 or more characters.',
    });
  });
});

describe('successful login', () => {
  it('lowercases the username but sends the password untouched', async () => {
    await submitLogin({ username: 'JaneDoe', password: 'Secret123' });

    expect(doLogin).toHaveBeenCalledWith({ username: 'janedoe', password: 'Secret123' });
  });

  it('sends an email address in the same identifier field', async () => {
    // One field, either identifier - accounts/backends.py resolves an email
    // server-side, so the form just passes along what was typed.
    await submitLogin({ username: 'Jane.Doe@Example.com', password: 'Secret123' });

    expect(doLogin).toHaveBeenCalledWith({
      username: 'jane.doe@example.com',
      password: 'Secret123',
    });
  });

  it('lands on the workflow list when the account has no workflows', async () => {
    await submitLogin({ username: 'jane', password: 'secret123' });

    expect(fetchWorkflows).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ name: 'workflows' });
  });

  it('lands in the editor when the account already has workflows', async () => {
    editorState.workflows = [{ id: 1 }];

    await submitLogin({ username: 'jane', password: 'secret123' });

    expect(router.push).toHaveBeenCalledWith({ name: 'editor-home' });
  });

  it('confirms the sign-in to the user', async () => {
    await submitLogin({ username: 'jane', password: 'secret123' });

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }));
  });
});

describe('rejected login', () => {
  it('shows the server explanation and stays put', async () => {
    doLogin.mockRejectedValue({
      response: { status: 401, data: { detail: 'No active account found with the given credentials' } },
    });

    await submitLogin({ username: 'jane', password: 'wrongpass' });

    expect(lastNotification()).toMatchObject({
      type: 'negative',
      message: 'No active account found with the given credentials',
    });
    expect(router.push).not.toHaveBeenCalled();
    expect(fetchWorkflows).not.toHaveBeenCalled();
  });
});

describe('google sign-in collision notice', () => {
  it('explains the clash the backend adapter redirected here for', async () => {
    // accounts/adapters.py sends the user back with this flag when their email
    // already has a password account.
    route.query = { error: 'email_registered_manually' };

    mount(LoginPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'warning',
      message: 'This email is already registered with a password.',
    }));
    // The flag is cleared so a refresh doesn't show it again.
    expect(router.replace).toHaveBeenCalledWith({ name: 'login' });
  });

  it('stays quiet on a normal visit', async () => {
    mount(LoginPage, MOUNT_OPTIONS);
    await flushPromises();

    expect(notify).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('back-to-homepage button', () => {
  // The marketing site moved to the Django/Wagtail backend, so the SPA has no
  // homepage route to offer - on either platform.
  it('is not offered in the browser', () => {
    const wrapper = mount(LoginPage, MOUNT_OPTIONS);

    expect(wrapper.text()).not.toContain('Back to homepage');
  });

  it('is not offered in the desktop app either', () => {
    platform.is = { electron: true };

    const wrapper = mount(LoginPage, MOUNT_OPTIONS);

    expect(wrapper.text()).not.toContain('Back to homepage');
  });
});
