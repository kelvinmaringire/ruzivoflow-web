<template>
  <q-page class="profile-page">
    <div class="profile-wrap">
      <q-card flat bordered class="profile-hero">
        <q-card-section class="row items-start q-col-gutter-md">
          <div class="col-12 col-md">
            <div class="text-overline text-grey-5">Profile</div>
            <div class="text-h5 text-weight-bold text-white">
              Your account
            </div>
            <div class="text-body2 text-grey-4 q-mt-xs">
              Update your profile details and manage your password.
            </div>
          </div>
          <div class="col-12 col-md-auto">
            <div class="row items-center q-gutter-sm">
              <q-btn
                outline
                rounded
                color="grey-4"
                icon="refresh"
                label="Refresh"
                :loading="loading"
                @click="loadAll"
              />
              <q-btn
                unelevated
                rounded
                color="primary"
                icon="save"
                label="Save changes"
                :disable="isDemoUser || !isDirty || saving"
                :loading="saving"
                @click="saveAll"
              />
            </div>
          </div>
        </q-card-section>
      </q-card>

      <div class="row q-col-gutter-md q-mt-md">
        <!-- Profile details -->
        <div class="col-12 col-lg-7">
          <q-card flat bordered class="profile-card">
            <q-card-section>
              <div class="text-subtitle1 text-weight-bold text-white">Profile details</div>
              <div class="text-caption text-grey-5 q-mt-xs">
                These details are tied to your Ruzivoflow account.
              </div>
            </q-card-section>
            <q-separator class="profile-sep" />
            <q-card-section>
              <q-form @submit.prevent="saveAll">
                <div class="row q-col-gutter-md">
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formUser.first_name"
                      label="First name"
                      outlined
                      dense
                      class="profile-input"
                      :disable="isDemoUser"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formUser.last_name"
                      label="Last name"
                      outlined
                      dense
                      class="profile-input"
                      :disable="isDemoUser"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formUser.username"
                      label="Username"
                      outlined
                      dense
                      class="profile-input"
                      disable
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formUser.email"
                      label="Email"
                      outlined
                      dense
                      class="profile-input"
                      type="email"
                      :disable="isDemoUser"
                    />
                  </div>
                </div>

                <q-separator class="profile-sep q-my-md" />

                <div class="text-subtitle2 text-weight-bold text-white">Extended profile</div>
                <div class="text-caption text-grey-5 q-mt-xs q-mb-md">
                  Optional details used for your dashboard experience.
                </div>

                <div class="row q-col-gutter-md">
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formExt.company_name"
                      label="Company"
                      outlined
                      dense
                      class="profile-input"
                      :disable="isDemoUser"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formExt.cell_no"
                      label="Phone"
                      outlined
                      dense
                      class="profile-input"
                      :disable="isDemoUser"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-select
                      v-model="formExt.sex"
                      :options="sexOptions"
                      label="Sex"
                      outlined
                      dense
                      class="profile-input"
                      clearable
                      :disable="isDemoUser"
                    />
                  </div>
                  <div class="col-12 col-sm-6">
                    <q-input
                      v-model="formExt.dob"
                      label="Date of birth"
                      outlined
                      dense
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
                      outlined
                      dense
                      type="textarea"
                      autogrow
                      class="profile-input"
                      :disable="isDemoUser"
                    />
                  </div>
                </div>
              </q-form>
            </q-card-section>
          </q-card>
        </div>

        <!-- Password -->
        <div class="col-12 col-lg-5">
          <q-card flat bordered class="profile-card">
            <q-card-section>
              <div class="text-subtitle1 text-weight-bold text-white">Change password</div>
              <div class="text-caption text-grey-5 q-mt-xs">
                You must be logged in. Your current password is required.
              </div>
            </q-card-section>
            <q-separator class="profile-sep" />
            <q-card-section>
              <q-form @submit.prevent="changePassword">
                <q-input
                  v-model="passwordForm.old_password"
                  label="Current password"
                  outlined
                  dense
                  class="profile-input"
                  :type="showOld ? 'text' : 'password'"
                  :disable="isDemoUser"
                  :rules="[val => !!val || 'Required']"
                >
                  <template #append>
                    <q-btn
                      flat
                      dense
                      round
                      :icon="showOld ? 'visibility_off' : 'visibility'"
                      :disable="isDemoUser"
                      @click="showOld = !showOld"
                      aria-label="Toggle password visibility"
                    />
                  </template>
                </q-input>

                <q-input
                  v-model="passwordForm.new_password"
                  label="New password"
                  outlined
                  dense
                  class="profile-input q-mt-sm"
                  :type="showNew ? 'text' : 'password'"
                  :disable="isDemoUser"
                  :rules="[val => (val && val.length >= 8) || 'Min 8 characters']"
                >
                  <template #append>
                    <q-btn
                      flat
                      dense
                      round
                      :icon="showNew ? 'visibility_off' : 'visibility'"
                      :disable="isDemoUser"
                      @click="showNew = !showNew"
                      aria-label="Toggle password visibility"
                    />
                  </template>
                </q-input>

                <q-input
                  v-model="passwordForm.confirm_password"
                  label="Confirm new password"
                  outlined
                  dense
                  class="profile-input q-mt-sm"
                  :type="showNew ? 'text' : 'password'"
                  :disable="isDemoUser"
                  :rules="[val => val === passwordForm.new_password || 'Passwords do not match']"
                />

                <div class="row items-center q-gutter-sm q-mt-md">
                  <q-btn
                    unelevated
                    rounded
                    color="primary"
                    icon="lock_reset"
                    label="Update password"
                    type="submit"
                    :disable="isDemoUser"
                    :loading="changingPassword"
                  />
                  <q-btn
                    flat
                    rounded
                    color="grey-4"
                    label="Clear"
                    :disable="isDemoUser"
                    @click="resetPasswordForm"
                  />
                </div>
              </q-form>
            </q-card-section>
          </q-card>

          <q-banner class="q-mt-md profile-note" rounded dense>
            <template #avatar>
              <q-icon name="info" color="primary" />
            </template>
            For forgotten passwords, use the reset flow on the login screen.
          </q-banner>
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
  const res = await api.get('accounts/extended/');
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

    // Load user identity from /accounts/ (source of truth).
    const usersRes = await api.get('accounts/');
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
  await api.patch(`accounts/${uid}/`, {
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
    await api.patch(`accounts/extended/${extRecordId.value}/`, payload);
  } else {
    const res = await api.post('accounts/extended/', payload);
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
      'accounts/change_password/',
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
  max-width: 1200px;
  margin: 0 auto;
}

.profile-hero,
.profile-card {
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
}

.profile-sep {
  opacity: 0.16;
}

.profile-input :deep(.q-field__native),
.profile-input :deep(textarea) {
  color: rgba(255, 255, 255, 0.9);
}

.profile-note {
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: rgba(226, 232, 240, 0.86);
  backdrop-filter: blur(10px);
}
</style>
