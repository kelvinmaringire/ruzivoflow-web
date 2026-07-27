<template>
  <div class="doc-file-picker">
    <div class="doc-file-picker__title">
      Select existing file
    </div>
    <div class="row items-center q-mb-sm doc-file-picker__toolbar">
      <q-input
        v-model="searchQuery"
        dense
        filled
        dark
        debounce="200"
        placeholder="Search files..."
        clearable
        class="doc-file-picker__search col"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>
      <div
        v-if="multiple && maxSelected"
        class="doc-file-picker__count q-ml-sm"
        :class="{ 'doc-file-picker__count--full': selectionCount >= maxSelected }"
      >
        {{ selectionCount }}/{{ maxSelected }}
      </div>
    </div>

    <q-list
      v-if="!loading && filteredFiles.length > 0"
      class="doc-file-picker__list"
      dark
    >
      <q-item
        v-for="file in filteredFiles"
        :key="file.id"
        v-ripple
        clickable
        class="doc-file-picker__item"
        :class="{
          'doc-file-picker__item--active': isSelected(file),
          'doc-file-picker__item--disabled': isRowDisabled(file),
        }"
        @click="onItemClick(file)"
      >
        <q-item-section avatar>
          <div class="doc-file-picker__icon-wrap">
            <q-icon
              :name="getFileIcon(file.file)"
              size="22px"
            />
          </div>
        </q-item-section>
        <q-item-section>
          <q-item-label class="doc-file-picker__name ellipsis">
            {{ file.title }}
          </q-item-label>
          <q-item-label
            caption
            class="doc-file-picker__meta"
          >
            <span class="doc-file-picker__ext">{{ fileExtension(file) }}</span>
            · {{ formatFileSize(file.file_size) }} · {{ formatDate(file.created_at) }}
          </q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-icon
            v-if="multiple"
            :name="isSelected(file) ? 'check_circle' : 'radio_button_unchecked'"
            :color="isSelected(file) ? 'positive' : 'grey-6'"
            size="22px"
            @click.stop="onItemClick(file)"
          />
          <q-btn
            v-else-if="isSelected(file)"
            dense
            unelevated
            no-caps
            label="Select"
            class="doc-file-picker__select-btn"
            @click.stop="emit('confirm', file)"
          />
        </q-item-section>
        <q-tooltip v-if="isRowDisabled(file)" class="bg-grey-10 text-grey-2">
          Maximum {{ maxSelected }} documents — remove one to add another.
        </q-tooltip>
      </q-item>
    </q-list>

    <div
      v-else-if="loading"
      class="doc-file-picker__empty"
    >
      <q-spinner
        color="primary"
        size="2.5em"
      />
      <div class="q-mt-md">Loading files…</div>
    </div>

    <div
      v-else-if="files.length > 0 && searchQuery.trim()"
      class="doc-file-picker__empty"
    >
      <q-icon
        name="search_off"
        size="2.5em"
      />
      <div class="q-mt-md">No files match your search.</div>
    </div>

    <div
      v-else
      class="doc-file-picker__empty"
    >
      <q-icon
        name="folder_off"
        size="2.5em"
      />
      <div class="q-mt-md">{{ emptyMessage }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  /** A single file object, or (when `multiple`) an array of file objects. */
  modelValue: {
    type: [Object, Array],
    default: null,
  },
  /** When true, clicking a row toggles it in/out of the `modelValue` array (multi-select). */
  multiple: {
    type: Boolean,
    default: false,
  },
  files: {
    type: Array,
    default: () => [],
  },
  loading: {
    type: Boolean,
    default: false,
  },
  emptyMessage: {
    type: String,
    default: 'No files found. Upload one to get started.',
  },
  visible: {
    type: Boolean,
    default: false,
  },
  getFileIcon: {
    type: Function,
    required: true,
  },
  formatDate: {
    type: Function,
    required: true,
  },
  formatFileSize: {
    type: Function,
    required: true,
  },
  /** When set, this file is forced to the top of the list (e.g. just uploaded). */
  promoteFileId: {
    type: [Number, String],
    default: null,
  },
  /** Multi-select only: blocks picking beyond this many files. */
  maxSelected: {
    type: Number,
    default: null,
  },
});

const emit = defineEmits(['update:modelValue', 'confirm']);

const searchQuery = ref('');

function fileRecency(file) {
  // Prefer created_at so freshly uploaded docs rank above older ones that may
  // have a newer updated_at from unrelated edits.
  const timestamp = file.created_at ?? file.uploaded_at ?? file.updated_at ?? file.modified_at;
  if (timestamp) {
    const parsed = Date.parse(timestamp);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function fileId(file) {
  return Number(file?.id) || 0;
}

function sameFileId(a, b) {
  if (a == null || b == null) return false;
  return a === b || String(a) === String(b);
}

function isSelected(file) {
  if (props.multiple) {
    return Array.isArray(props.modelValue)
      && props.modelValue.some((f) => sameFileId(f?.id, file.id));
  }
  return sameFileId(props.modelValue?.id, file.id);
}

const selectionCount = computed(() => (
  props.multiple && Array.isArray(props.modelValue) ? props.modelValue.length : 0
));

function isRowDisabled(file) {
  return props.multiple
    && !!props.maxSelected
    && !isSelected(file)
    && selectionCount.value >= props.maxSelected;
}

function onItemClick(file) {
  if (!props.multiple) {
    emit('update:modelValue', file);
    return;
  }
  if (isRowDisabled(file)) return;
  const current = Array.isArray(props.modelValue) ? props.modelValue : [];
  const exists = current.some((f) => sameFileId(f?.id, file.id));
  const next = exists
    ? current.filter((f) => !sameFileId(f?.id, file.id))
    : [...current, file];
  emit('update:modelValue', next);
}

function fileExtension(file) {
  const url = file?.file || '';
  const parts = url.split('.');
  return parts.length > 1 ? parts.pop().toUpperCase() : '';
}

const sortedFiles = computed(() => {
  const list = [...(props.files || [])].sort((a, b) => {
    const byTime = fileRecency(b) - fileRecency(a);
    if (byTime !== 0) return byTime;
    // Newest uploads usually have the highest id when timestamps tie or are missing.
    return fileId(b) - fileId(a);
  });

  if (props.promoteFileId == null) return list;

  const idx = list.findIndex((file) => sameFileId(file.id, props.promoteFileId));
  if (idx <= 0) return list;
  const next = [...list];
  const [promoted] = next.splice(idx, 1);
  next.unshift(promoted);
  return next;
});

const filteredFiles = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  if (!query) return sortedFiles.value;
  return sortedFiles.value.filter((file) => {
    const title = file.title?.toLowerCase() ?? '';
    const path = file.file?.toLowerCase() ?? '';
    return title.includes(query) || path.includes(query);
  });
});

watch(
  () => props.visible,
  (isVisible) => {
    if (isVisible) searchQuery.value = '';
  },
);
</script>

<style scoped lang="scss">
.doc-file-picker__title {
  margin-bottom: 8px;
  font-size: 0.9rem;
  font-weight: 650;
  color: rgba(226, 232, 240, 0.9);
}

.doc-file-picker__toolbar {
  flex-wrap: nowrap;
}

.doc-file-picker__count {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: rgba(226, 232, 240, 0.85);
  background: rgba(148, 163, 184, 0.14);
  border: 1px solid rgba(148, 163, 184, 0.22);
  white-space: nowrap;
}

.doc-file-picker__count--full {
  color: #fca5a5;
  background: rgba(248, 113, 113, 0.12);
  border-color: rgba(248, 113, 113, 0.32);
}

.doc-file-picker__ext {
  font-weight: 700;
  letter-spacing: 0.03em;
  color: rgba(125, 211, 252, 0.85);
}

.doc-file-picker__search :deep(.q-field__control) {
  border-radius: 10px;
}

.doc-file-picker__list {
  max-height: min(42vh, 420px);
  overflow: auto;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  background: rgba(15, 23, 42, 0.45);
}

.doc-file-picker__item {
  min-height: 56px;
  color: #e2e8f0;
  border-bottom: 1px solid rgba(148, 163, 184, 0.10);

  &:last-child {
    border-bottom: 0;
  }
}

.doc-file-picker__item:hover {
  background: rgba(56, 189, 248, 0.10) !important;
}

.doc-file-picker__item--active {
  background: rgba(56, 189, 248, 0.16) !important;
}

.doc-file-picker__item--disabled {
  opacity: 0.45;
}

.doc-file-picker__icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(125, 211, 252, 0.28);
}

.doc-file-picker__name {
  font-weight: 600;
  color: rgba(241, 245, 249, 0.96);
}

.doc-file-picker__meta {
  color: rgba(203, 213, 225, 0.62) !important;
}

.doc-file-picker__select-btn {
  min-height: 30px;
  padding: 0 14px;
  border-radius: 8px;
  font-weight: 700;
  letter-spacing: 0.01em;
  background: #f8fafc !important;
  color: #0f172a !important;
  box-shadow: 0 1px 2px rgba(2, 6, 23, 0.35);

  :deep(.q-btn__content) {
    color: #0f172a !important;
  }

  &:hover {
    background: #ffffff !important;
  }
}

.doc-file-picker__empty {
  text-align: center;
  padding: 28px 16px;
  color: rgba(203, 213, 225, 0.62);
  border-radius: 12px;
  border: 1px dashed rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.28);
}
</style>
