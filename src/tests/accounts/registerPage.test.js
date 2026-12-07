import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import RegisterPage from 'src/pages/Auth/RegisterPage.vue';

/**
 * Sign-up form: the confirm-password check and the field-error unwrapping
 * exist only here, so nothing else can catch them going wrong.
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

const router = { push: vi.fn() };
vi.mock('vue-router', () => ({ useRouter: () => router }));

const doRegister = vi.fn();
vi.mock('src/stores/auth-store', () => ({
  useAuthStore: () => ({ doRegister }),
}));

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

const VALID = {
  username: 'Jane',
  email: 'jane@example.com',
  password: 'secret123',
  confirmPassword: 'secret123',
};

async function submitRegister(overrides = {}) {
  const form = { ...VALID, ...overrides };
  const wrapper = mount(RegisterPage, MOUNT_OPTIONS);

  await wrapper.find('input[name="username"]').setValue(form.username);
  await wrapper.find('input[name="email"]').setValue(form.email);
  await wrapper.find('input[name="password"]').setValue(form.password);
  await wrapper.find('input[name="confirmPassword"]').setValue(form.confirmPassword);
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
  doRegister.mockReset();
  doRegister.mockResolvedValue(undefined);
  platform.is = {};
  setActivePinia(createPinia());
});

describe('register form guards', () => {
  it.each([
    ['username', { username: '' }],
    ['email', { email: '' }],
    ['password', { password: '' }],
    ['confirmation', { confirmPassword: '' }],
  ])('refuses to submit without a %s', async (_field, overrides) => {
    await submitRegister(overrides);

    expect(doRegister).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({ message: 'Please fill in all fields.' });
  });

  it('refuses a password shorter than six characters', async () => {
    await submitRegister({ password: 'short', confirmPassword: 'short' });

    expect(doRegister).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({
      message: 'The password must have 6 or more characters.',
    });
  });

  it('refuses a confirmation that does not match', async () => {
    await submitRegister({ confirmPassword: 'secret124' });

    expect(doRegister).not.toHaveBeenCalled();
    expect(lastNotification()).toMatchObject({ message: 'Passwords do not match.' });
  });
});

describe('successful registration', () => {
  it('lowercases the username and drops the confirmation field', async () => {
    await submitRegister();

    expect(doRegister).toHaveBeenCalledWith({
      username: 'jane',
      email: 'jane@example.com',
      password: 'secret123',
    });
  });

  it('sends the user to log in rather than signing them straight in', async () => {
    await submitRegister();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'positive' }));
    expect(router.push).toHaveBeenCalledWith({ name: 'login' });
  });
});

describe('rejected registration', () => {
  it('shows the first DRF field error, which is what a taken username looks like', async () => {
    doRegister.mockRejectedValue({
      response: { status: 400, data: { username: ['A user with that username already exists.'] } },
    });

    await submitRegister();

    expect(lastNotification()).toMatchObject({
      type: 'negative',
      message: 'A user with that username already exists.',
    });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('prefers a `detail` message when the server sends one', async () => {
    doRegister.mockRejectedValue({ response: { status: 403, data: { detail: 'Signups are closed.' } } });

    await submitRegister();

    expect(lastNotification()).toMatchObject({ message: 'Signups are closed.' });
  });

  it('falls back to a generic message when the error carries no body', async () => {
    doRegister.mockRejectedValue({ response: { status: 500, data: '' } });

    await submitRegister();

    expect(lastNotification()).toMatchObject({ message: 'Registration failed.' });
  });
});

describe('back-to-homepage button', () => {
  // The marketing site moved to the Django/Wagtail backend, so the SPA has no
  // homepage route to offer - on either platform.
  it('is not offered in the browser', () => {
    expect(mount(RegisterPage, MOUNT_OPTIONS).text()).not.toContain('Back to homepage');
  });

  it('is not offered in the desktop app either', () => {
    platform.is = { electron: true };

    expect(mount(RegisterPage, MOUNT_OPTIONS).text()).not.toContain('Back to homepage');
  });
});
