<template>
  <q-page class="profile-page">
    <div class="profile-wrap">
      <header class="profile-hero">
        <div class="profile-hero__main">
          <div
            class="profile-hero__avatar"
            aria-hidden="true"
          >
            <q-icon
              name="account_circle"
              size="36px"
            />
          </div>
          <div class="profile-hero__copy">
            <div class="profile-hero__eyebrow">Profile</div>
            <h1 class="profile-hero__title">
              {{ displayName }}
            </h1>
            <p class="profile-hero__lead">
              {{ displayEmail }}
            </p>
          </div>
        </div>

        <div class="profile-hero__actions">
          <q-btn
            unelevated
            dense
            rounded
            no-caps
            class="profile-btn-primary"
            icon="save"
            label="Save changes"
            :disable="isDemoUser || !isDirty || saving"
            :loading="saving"
            @click="saveAll"
          />
        </div>
      </header>

      <q-banner
        v-if="isDemoUser"
        dense
        rounded
        class="profile-banner profile-banner--warn q-mb-md"
      >
        <template #avatar>
          <q-icon name="lock" />
        </template>
        Demo account is read-only. Sign in with your own account to edit profile details.
      </q-banner>

      <div class="row q-col-gutter-md">
        <div class="col-12 col-lg-7">
          <section class="profile-panel">
            <div class="profile-panel__header">
              <div class="profile-panel__icon" aria-hidden="true">
                <q-icon name="badge" size="22px" />
              </div>
              <div>
                <div class="profile-panel__title">Profile details</div>
                <div class="profile-panel__subtitle">
                  Name and contact for your Ruzivoflow account
                </div>
              </div>
            </div>

            <q-form
              class="profile-panel__body"
              @submit.prevent="saveAll"
              toolname="update-profile"
              tooldescription="Update the current user's profile. Blank fields keep prior value."
            >
              <div class="row q-col-gutter-md">
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formUser.first_name"
                    label="First name"
                    name="first_name"
                    toolparamdescription="First name"
                    filled
                    dense
                    dark
                    class="profile-input"
                    :disable="isDemoUser"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formUser.last_name"
                    label="Last name"
                    name="last_name"
                    toolparamdescription="Last name"
                    filled
                    dense
                    dark
                    class="profile-input"
                    :disable="isDemoUser"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formUser.username"
                    label="Username"
                    filled
                    dense
                    dark
                    class="profile-input"
                    disable
                    hint="Username cannot be changed"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formUser.email"
                    label="Email"
                    name="email"
                    toolparamdescription="Account email address"
                    filled
                    dense
                    dark
                    class="profile-input"
                    type="email"
                    :disable="isDemoUser"
                  />
                </div>
              </div>

              <div class="profile-panel__divider" />

              <div class="profile-panel__section-label">
                Extended profile
              </div>
              <div class="profile-panel__section-hint q-mb-md">
                Optional details for your dashboard experience
              </div>

              <div class="row q-col-gutter-md">
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formExt.company_name"
                    label="Company"
                    name="company_name"
                    toolparamdescription="Company name (optional)"
                    filled
                    dense
                    dark
                    class="profile-input"
                    :disable="isDemoUser"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formExt.cell_no"
                    label="Phone"
                    name="cell_no"
                    toolparamdescription="Phone number (optional)"
                    filled
                    dense
                    dark
                    class="profile-input"
                    :disable="isDemoUser"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-select
                    v-model="formExt.sex"
                    :options="sexOptions"
                    label="Sex"
                    name="sex"
                    toolparamdescription="Sex (optional)"
                    filled
                    dense
                    dark
                    class="profile-input"
                    clearable
                    :disable="isDemoUser"
                  />
                </div>
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="formExt.dob"
                    label="Date of birth"
                    name="dob"
                    toolparamdescription="Date of birth in YYYY-MM-DD format (optional)"
                    filled
                    dense
                    dark
                    class="profile-input"
                    placeholder="YYYY-MM-DD"
                    :disable="isDemoUser"
                    :rules="[
                      (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val) || 'Use YYYY-MM-DD',
                    ]"
                  />
                </div>
                <div class="col-12">
                  <q-input
                    v-model="formExt.address"
                    label="Address"
                    name="address"
                    toolparamdescription="Postal address (optional)"
                    filled
                    dense
                    dark
                    type="textarea"
                    autogrow
                    class="profile-input"
                    :disable="isDemoUser"
                  />
                </div>
              </div>
            </q-form>
          </section>
        </div>

        <div class="col-12 col-lg-5">
          <section class="profile-panel">
            <div class="profile-panel__header">
              <div class="profile-panel__icon" aria-hidden="true">
                <q-icon name="lock" size="22px" />
              </div>
              <div>
                <div class="profile-panel__title">Change password</div>
                <div class="profile-panel__subtitle">
                  Current password is required
                </div>
              </div>
            </div>

            <q-form
              class="profile-panel__body"
              @submit.prevent="changePassword"
              toolname="change-password"
              tooldescription="Change the current user's password. Requires the user to confirm."
            >
              <q-input
                v-model="passwordForm.old_password"
                label="Current password"
                name="old_password"
                toolparamdescription="Current account password"
                filled
                dense
                dark
                class="profile-input"
                :type="showOld ? 'text' : 'password'"
                :disable="isDemoUser"
                :rules="[(val) => !!val || 'Required']"
              >
                <template #append>
                  <q-btn
                    flat
                    dense
                    round
                    :icon="showOld ? 'visibility_off' : 'visibility'"
                    :disable="isDemoUser"
                    aria-label="Toggle password visibility"
                    @click="showOld = !showOld"
                  />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.new_password"
                label="New password"
                name="new_password"
                toolparamdescription="New password, at least 8 characters"
                filled
                dense
                dark
                class="profile-input q-mt-sm"
                :type="showNew ? 'text' : 'password'"
                :disable="isDemoUser"
                :rules="[(val) => (val && val.length >= 8) || 'Min 8 characters']"
              >
                <template #append>
                  <q-btn
                    flat
                    dense
                    round
                    :icon="showNew ? 'visibility_off' : 'visibility'"
                    :disable="isDemoUser"
                    aria-label="Toggle password visibility"
                    @click="showNew = !showNew"
                  />
                </template>
              </q-input>

              <q-input
                v-model="passwordForm.confirm_password"
                label="Confirm new password"
                name="confirm_password"
                toolparamdescription="Must match the new password field exactly"
                filled
                dense
                dark
                class="profile-input q-mt-sm"
                :type="showNew ? 'text' : 'password'"
                :disable="isDemoUser"
                :rules="[
                  (val) => val === passwordForm.new_password || 'Passwords do not match',
                ]"
              />

              <div class="row items-center q-gutter-sm q-mt-md">
                <q-btn
                  unelevated
                  dense
                  rounded
                  no-caps
                  class="profile-btn-primary"
                  icon="lock_reset"
                  label="Update password"
                  type="submit"
                  :disable="isDemoUser"
                  :loading="changingPassword"
                />
                <q-btn
                  flat
                  dense
                  rounded
                  no-caps
                  class="profile-btn-ghost"
                  label="Clear"
                  :disable="isDemoUser"
                  @click="resetPasswordForm"
                />
              </div>
            </q-form>
          </section>

          <div class="profile-note q-mt-md">
            <q-icon
              name="info"
              class="profile-note__icon"
            />
            <span>
              For forgotten passwords, use the reset flow on the login screen.
            </span>
          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import {
  computed, onMounted, ref, watch,
} from 'vue';
import { useQuasar, useMeta } from 'quasar';
import { api } from 'src/boot/axios';
import { useAuthStore } from 'src/stores/auth-store';

const $q = useQuasar();

useMeta({ title: 'Profile' });

const authStore = useAuthStore();
const userId = computed(() => authStore.userId);
const profile = computed(() => authStore.profile);

const extRecordId = ref(null);

const formUser = ref({
  first_name: '',
  last_name: '',
  username: '',
  email: '',
});

/** Demo account: profile is read-only (case-insensitive username). */
const isDemoUser = computed(() => {
  const name = String(formUser.value.username || profile.value?.username || '').trim();
  return name.toLowerCase() === 'demo';
});

const loading = ref(false);
const saving = ref(false);
const changingPassword = ref(false);

const formExt = ref({
  company_name: '',
  cell_no: '',
  address: '',
  sex: null,
  dob: '',
});

const sexOptions = ['Male', 'Female', 'Other'];

const originalSnapshot = ref(null);
const isDirty = computed(() => {
  if (!originalSnapshot.value) return false;
  const snap = originalSnapshot.value;
  return JSON.stringify(snap.user) !== JSON.stringify(formUser.value)
    || JSON.stringify(snap.ext) !== JSON.stringify(formExt.value);
});

const displayName = computed(() => {
  const first = String(formUser.value.first_name || '').trim();
  const last = String(formUser.value.last_name || '').trim();
  const full = `${first} ${last}`.trim();
  if (full) return full;
  return formUser.value.username || 'Your account';
});

const displayEmail = computed(() => (
  formUser.value.email
  || formUser.value.username
  || 'Update your profile details and manage your password.'
));

function takeSnapshot() {
  originalSnapshot.value = {
    user: JSON.parse(JSON.stringify(formUser.value)),
    ext: JSON.parse(JSON.stringify(formExt.value)),
  };
}

function hydrateFromStores() {
  const u = profile.value || {};
  formUser.value = {
    first_name: u.first_name || '',
    last_name: u.last_name || '',
    username: u.username || '',
    email: u.email || '',
  };
}

async function loadExtendedProfile() {
  const uid = Number(userId.value);
  if (!uid) return;
  const res = await api.get('api/accounts/extended/');
  const list = Array.isArray(res.data) ? res.data : [];
  const record = list.find((r) => Number(r.user) === uid) || null;
  extRecordId.value = record?.id ?? null;
  formExt.value = {
    company_name: record?.company_name || '',
    cell_no: record?.cell_no || '',
    address: record?.address || '',
    sex: record?.sex || null,
    dob: record?.dob || '',
  };
}

async function loadAll() {
  loading.value = true;
  try {
    // Ensure token is in memory and axios headers are set.
    await authStore.initAuth();

    // Load user identity from /api/accounts/ (source of truth).
    const usersRes = await api.get('api/accounts/');
    const usersList = Array.isArray(usersRes.data) ? usersRes.data : [];
    authStore.users = usersList;

    const uid = Number(userId.value);
    const me = usersList.find((u) => Number(u.id) === uid) || null;
    const u = me || profile.value || {};

    formUser.value = {
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      username: u.username || '',
      email: u.email || '',
    };

    await loadExtendedProfile();
    takeSnapshot();
  } catch (err) {
    $q.notify({ type: 'negative', message: 'Failed to load profile' });
  } finally {
    loading.value = false;
  }
}

async function saveUser() {
  const uid = Number(userId.value);
  if (!uid) return;

  // Backend likely supports PATCH on a standard ModelViewSet.
  await api.patch(`api/accounts/${uid}/`, {
    first_name: formUser.value.first_name,
    last_name: formUser.value.last_name,
    email: formUser.value.email,
  });
}

async function saveExtended() {
  const uid = Number(userId.value);
  if (!uid) return;

  const payload = {
    user: uid,
    company_name: formExt.value.company_name || null,
    cell_no: formExt.value.cell_no || null,
    address: formExt.value.address || null,
    sex: formExt.value.sex || null,
    dob: formExt.value.dob || null,
  };

  if (extRecordId.value) {
    await api.patch(`api/accounts/extended/${extRecordId.value}/`, payload);
  } else {
    const res = await api.post('api/accounts/extended/', payload);
    extRecordId.value = res.data?.id ?? null;
  }
}

async function saveAll() {
  if (isDemoUser.value) return;
  saving.value = true;
  try {
    await Promise.all([
      saveUser(),
      saveExtended(),
    ]);
    await loadAll();
    $q.notify({ type: 'positive', message: 'Profile updated' });
  } catch (err) {
    $q.notify({ type: 'negative', message: 'Failed to save profile' });
  } finally {
    saving.value = false;
  }
}

const passwordForm = ref({
  old_password: '',
  new_password: '',
  confirm_password: '',
});

const showOld = ref(false);
const showNew = ref(false);

function resetPasswordForm() {
  passwordForm.value = {
    old_password: '',
    new_password: '',
    confirm_password: '',
  };
  showOld.value = false;
  showNew.value = false;
}

async function changePassword() {
  if (isDemoUser.value) return;
  if (passwordForm.value.new_password !== passwordForm.value.confirm_password) {
    $q.notify({ type: 'warning', message: 'Passwords do not match' });
    return;
  }

  const access = authStore.token?.access;
  if (!access) {
    $q.notify({ type: 'negative', message: 'You must be logged in to change password' });
    return;
  }

  changingPassword.value = true;
  try {
    const payload = {
      old_password: passwordForm.value.old_password,
      new_password: passwordForm.value.new_password,
    };

    await api.post(
      'api/accounts/change_password/',
      payload,
      {
        headers: {
          Authorization: `Bearer ${access}`,
          'Content-Type': 'application/json',
        },
      },
    );
    $q.notify({ type: 'positive', message: 'Password updated successfully' });
    resetPasswordForm();
  } catch (err) {
    const detail = err?.response?.data?.detail;
    $q.notify({ type: 'negative', message: detail || 'Failed to update password' });
  } finally {
    changingPassword.value = false;
  }
}

onMounted(() => {
  loadAll();
});

// If the user object arrives slightly later, hydrate once (don’t overwrite edits).
watch(
  () => profile.value?.id,
  (id) => {
    if (!id) return;
    if (!originalSnapshot.value) {
      hydrateFromStores();
      takeSnapshot();
    }
  },
);
</script>

<style scoped>
.profile-page {
  padding: 0;
}

.profile-wrap {
  max-width: 1120px;
  margin: 0 auto;
}

.profile-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 16px;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(520px 200px at 0% 0%, rgba(255, 152, 0, 0.16), transparent 58%),
    radial-gradient(420px 180px at 100% 100%, rgba(0, 188, 212, 0.10), transparent 55%),
    #121826;
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.28),
    0 0 0 1px rgba(255, 152, 0, 0.05);
}

.profile-hero__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.profile-hero__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.24);
  flex-shrink: 0;
}

.profile-hero__eyebrow {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(226, 232, 240, 0.55);
}

.profile-hero__title {
  margin: 2px 0 0;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: rgba(255, 255, 255, 0.96);
  line-height: 1.2;
}

.profile-hero__lead {
  margin: 4px 0 0;
  font-size: 0.86rem;
  color: rgba(226, 232, 240, 0.62);
  word-break: break-word;
}

.profile-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.profile-panel {
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background:
    radial-gradient(380px 160px at 0% 0%, rgba(255, 152, 0, 0.10), transparent 60%),
    #121826;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
}

.profile-panel__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.profile-panel__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 152, 0, 0.22);
  flex-shrink: 0;
}

.profile-panel__title {
  font-size: 0.98rem;
  font-weight: 650;
  color: rgba(255, 255, 255, 0.94);
  line-height: 1.2;
}

.profile-panel__subtitle {
  margin-top: 2px;
  font-size: 0.78rem;
  color: rgba(226, 232, 240, 0.58);
}

.profile-panel__body {
  padding: 16px;
}

.profile-panel__divider {
  height: 1px;
  margin: 18px 0 14px;
  background: rgba(255, 255, 255, 0.08);
}

.profile-panel__section-label {
  font-size: 0.9rem;
  font-weight: 650;
  color: rgba(255, 255, 255, 0.92);
}

.profile-panel__section-hint {
  margin-top: 2px;
  font-size: 0.78rem;
  color: rgba(226, 232, 240, 0.55);
}

.profile-btn-primary {
  background: #ff9800 !important;
  color: #0b0f17 !important;
  font-weight: 650;
}

.profile-btn-primary:disabled {
  opacity: 0.45;
}

.profile-btn-ghost {
  color: rgba(255, 255, 255, 0.82) !important;
}

.profile-btn-ghost:hover {
  color: #ffb74d !important;
}

.profile-banner {
  border: 1px solid rgba(255, 152, 0, 0.28);
  background: rgba(255, 152, 0, 0.10);
  color: rgba(255, 236, 210, 0.92);
}

.profile-banner--warn :deep(.q-icon) {
  color: #ffb74d;
}

.profile-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(0, 0, 0, 0.22);
  color: rgba(226, 232, 240, 0.78);
  font-size: 0.86rem;
  line-height: 1.4;
}

.profile-note__icon {
  color: #ffb74d;
  margin-top: 1px;
  flex-shrink: 0;
}

.profile-input :deep(.q-field__control) {
  border-radius: 10px;
}

.profile-input :deep(.q-field__native),
.profile-input :deep(textarea),
.profile-input :deep(.q-field__label) {
  color: rgba(255, 255, 255, 0.9);
}

.profile-input :deep(.q-field__marginal) {
  color: rgba(255, 255, 255, 0.65);
}

@media (max-width: 599px) {
  .profile-hero {
    padding: 14px;
  }

  .profile-hero__title {
    font-size: 1.15rem;
  }

  .profile-hero__actions {
    width: 100%;
  }

  .profile-hero__actions .q-btn {
    flex: 1 1 auto;
  }
}
</style>
