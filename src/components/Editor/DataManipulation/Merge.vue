<template>
  <div class="editor-node-panel merge-node-container">
    <div
      v-if="incomingCount === 0"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect <strong>two or more</strong> upstream tabular nodes to this node’s left port
        (Read JSON/CSV/Excel, Filter, Cleaning, Aggregation, Schema Editor, or similar).
      </div>
    </div>

    <div
      v-else-if="incomingCount === 1"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="hourglass_top"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Waiting for a second dataset — connect another upstream node to the left port.
      </div>
      <div
        v-if="leftSourceNode"
        class="q-mt-lg text-left"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="table_chart"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Left dataset (connected)</span>
        </div>
        <div
          v-if="leftSourceNode.response_data?.html_table"
          class="table-container"
        >
          <div v-html="sanitizedLeftTable" />
        </div>
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <div class="text-body2">
            Run the connected upstream node to load its preview.
          </div>
        </div>
      </div>
    </div>

    <template v-else>
      <q-card
        v-if="incomingCount > 2"
        flat
        bordered
        dark
        class="merge-node-banner q-mb-md q-pa-sm"
      >
        <div class="text-subtitle2 text-weight-medium q-mb-xs">
          Multiple inputs ({{ incomingCount }})
        </div>
        <div class="text-caption text-grey-5 q-mb-sm">
          Choose how extra datasets (beyond left/right) are combined. Backend must implement the
          same strategy.
        </div>
        <q-option-group
          v-model="multiInputMode"
          :options="multiInputModeOptions"
          type="radio"
          color="primary"
          dark
          dense
        />
      </q-card>

      <!-- Upstream previews -->
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
              <q-icon
                name="west"
                size="sm"
                class="q-mr-xs"
              />
              <span class="text-subtitle2 text-weight-medium">Left</span>
              <q-chip
                v-if="leftSourceNode"
                dense
                size="sm"
                class="q-ml-sm"
              >
                {{ leftSourceNode.name }}
              </q-chip>
            </div>
            <div
              v-if="leftSourceNode?.response_data?.html_table"
              class="table-container merge-preview-table"
            >
              <div v-html="sanitizedLeftTable" />
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the left upstream node for a preview.
              </div>
            </div>
            <div
              v-if="leftStatsSummary"
              class="upstream-preview__meta text-caption q-mt-xs"
            >
              {{ leftStatsSummary }}
            </div>
          </div>
        </div>
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
              <q-icon
                name="east"
                size="sm"
                class="q-mr-xs"
              />
              <span class="text-subtitle2 text-weight-medium">Right</span>
              <q-chip
                v-if="rightSourceNode"
                dense
                size="sm"
                class="q-ml-sm"
              >
                {{ rightSourceNode.name }}
              </q-chip>
            </div>
            <div
              v-if="rightSourceNode?.response_data?.html_table"
              class="table-container merge-preview-table"
            >
              <div v-html="sanitizedRightTable" />
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the right upstream node for a preview.
              </div>
            </div>
            <div
              v-if="rightStatsSummary"
              class="upstream-preview__meta text-caption q-mt-xs"
            >
              {{ rightStatsSummary }}
            </div>
          </div>
        </div>
      </div>

      <div class="row q-mb-sm">
        <q-btn
          flat
          dense
          color="primary"
          icon="swap_horiz"
          label="Swap left ↔ right"
          @click="swapSides"
        />
        <q-btn
          flat
          dense
          color="secondary"
          icon="auto_fix_high"
          class="q-ml-sm"
          label="Auto-detect keys"
          :disable="!canAutoDetect"
          @click="autoDetectKeys"
        />
      </div>

      <div class="column q-gutter-md">
        <q-select
          v-model="joinType"
          :options="joinTypeOptions"
          label="Join type"
          emit-value
          map-options
          dense
          filled
          dark
          hint="pandas merge / SQL JOIN semantics."
        >
          <template #prepend>
            <q-icon name="join_inner" />
          </template>
        </q-select>

        <!-- Key mapping -->
        <div>
          <div class="text-subtitle2 text-weight-medium row items-center q-mb-xs">
            <q-icon
              name="vpn_key"
              size="sm"
              class="q-mr-xs"
            />
            Join keys
          </div>
          <div class="text-caption text-grey-5 q-mb-sm">
            Pair left and right columns (equal count required). Use different names when keys
            differ (e.g. user_id ↔ id).
          </div>
          <q-list
            bordered
            separator
            dense
            dark
            class="rounded-borders merge-keys-list"
          >
            <q-item
              v-for="(pair, idx) in keyPairs"
              :key="'key-' + idx"
            >
              <q-item-section>
                <div class="row q-col-gutter-xs items-center">
                  <div class="col-12 col-sm-5">
                    <q-select
                      v-model="pair.left"
                      :options="leftColumnOptions"
                      label="Left key"
                      emit-value
                      map-options
                      dense
                      filled
                      dark
                      clearable
                    />
                  </div>
                  <div class="col-auto flex flex-center text-grey-5">
                    <q-icon name="compare_arrows" />
                  </div>
                  <div class="col-12 col-sm-5">
                    <q-select
                      v-model="pair.right"
                      :options="rightColumnOptions"
                      label="Right key"
                      emit-value
                      map-options
                      dense
                      filled
                      dark
                      clearable
                    />
                  </div>
                  <div class="col-auto">
                    <q-btn
                      flat
                      round
                      dense
                      icon="delete"
                      color="negative"
                      :disable="keyPairs.length <= 1"
                      @click="removeKeyPair(idx)"
                    >
                      <q-tooltip>Remove key pair</q-tooltip>
                    </q-btn>
                  </div>
                </div>
                <q-banner
                  v-if="isPartialKeyPair(pair)"
                  dense
                  rounded
                  class="q-mt-xs merge-dtype-banner merge-dtype-banner--error"
                >
                  Both left and right keys are required for each row (aligned join_keys.left /
                  join_keys.right).
                </q-banner>
                <q-banner
                  v-else-if="dtypeIssueForPair(pair)"
                  dense
                  rounded
                  class="q-mt-xs merge-dtype-banner"
                  :class="dtypeIssueForPair(pair).blocking
                    ? 'merge-dtype-banner--error'
                    : ''"
                >
                  {{ dtypeIssueForPair(pair).message }}
                </q-banner>
              </q-item-section>
            </q-item>
          </q-list>
          <q-btn
            flat
            dense
            color="primary"
            icon="add"
            label="Add key pair"
            class="q-mt-xs"
            @click="addKeyPair"
          />
        </div>

        <q-separator dark />

        <!-- Conflict resolution -->
        <div>
          <div class="text-subtitle2 text-weight-medium q-mb-xs">
            Column conflicts
          </div>
          <q-option-group
            v-model="conflictResolution"
            :options="conflictOptions"
            type="radio"
            color="primary"
            dark
            dense
          />
          <div
            v-if="conflictResolution === 'suffix'"
            class="row q-col-gutter-sm q-mt-sm"
          >
            <div class="col-6">
              <q-input
                v-model="leftSuffix"
                label="Left suffix"
                dense
                filled
                dark
              />
            </div>
            <div class="col-6">
              <q-input
                v-model="rightSuffix"
                label="Right suffix"
                dense
                filled
                dark
              />
            </div>
          </div>
          <q-list
            v-if="conflictResolution === 'manual' && overlappingColumns.length"
            bordered
            dense
            dark
            class="rounded-borders q-mt-sm"
          >
            <q-item
              v-for="col in overlappingColumns"
              :key="'ov-' + col"
            >
              <q-item-section>
                <q-item-label caption>
                  {{ col }} (both sides)
                </q-item-label>
                <q-input
                  v-model="manualRenames[col]"
                  label="Output name"
                  dense
                  filled
                  dark
                  :placeholder="col"
                />
              </q-item-section>
            </q-item>
          </q-list>
          <div
            v-else-if="conflictResolution === 'manual' && !overlappingColumns.length"
            class="text-caption text-grey-5 q-mt-xs"
          >
            No overlapping non-key column names detected in previews.
          </div>
        </div>

        <q-expansion-item
          v-model="outputColumnsOpen"
          dense
          dark
          icon="view_column"
          label="Output columns (optional)"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-toggle
              v-model="keepAllColumns"
              label="Keep all columns"
              color="primary"
              dark
            />
            <q-select
              v-if="!keepAllColumns"
              v-model="selectedOutputColumns"
              :options="predictedOutputColumnOptions"
              label="Columns to keep"
              multiple
              use-chips
              emit-value
              map-options
              dense
              filled
              dark
              class="q-mt-sm"
              hint="Subset of predicted result columns after join."
            />
          </q-card>
        </q-expansion-item>

        <q-expansion-item
          v-model="advancedOpen"
          dense
          dark
          icon="tune"
          label="Advanced"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-select
              v-model="executionMode"
              :options="executionModeOptions"
              label="Execution mode"
              emit-value
              map-options
              dense
              filled
              dark
            />
          </q-card>
        </q-expansion-item>

        <!-- Diagnostics -->
        <q-card
          v-if="diagnostics.length"
          flat
          bordered
          dark
          class="merge-diagnostics q-pa-sm"
        >
          <div class="text-subtitle2 text-weight-medium q-mb-xs">
            Join diagnostics
          </div>
          <q-list dense>
            <q-item
              v-for="(d, i) in diagnostics"
              :key="'diag-' + i"
            >
              <q-item-section avatar>
                <q-icon
                  :name="d.icon"
                  :color="d.color"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ d.message }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>

        <q-card
          v-if="dryRunVisible && dryRunPreview"
          flat
          bordered
          dark
          class="merge-dry-run q-pa-sm q-mb-md"
        >
          <div class="text-subtitle2 text-weight-medium q-mb-xs">
            Dry-run preview
          </div>
          <q-list dense>
            <q-item
              v-for="(line, i) in dryRunPreview.lines"
              :key="'dry-' + i"
            >
              <q-item-section avatar>
                <q-icon
                  :name="line.icon"
                  :color="line.color"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ line.message }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>

        <div class="row justify-end q-gutter-sm">
          <q-btn
            flat
            color="secondary"
            label="Dry-run preview"
            icon="preview"
            dense
            :disable="!canDryRun"
            :loading="dryRunning"
            @click="handleDryRun"
          />
          <q-btn
            color="primary"
            label="Apply join"
            icon="merge_type"
            dense
            unelevated
            :disable="!canApply"
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <template v-if="nodeItem?.response_data?.html_table">
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs q-mt-md">
          <q-icon
            name="table_view"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Joined result</span>
        </div>
        <div class="table-container q-mt-xs">
          <div v-html="sanitizedResultTable" />
        </div>
      </template>

      <div
        v-if="nodeItem?.response_data?.stats"
        class="stats-container q-mt-sm"
      >
        <q-list
          dense
          bordered
          separator
          dark
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Result statistics
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="nodeItem.response_data.stats.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column names</q-item-label>
              <q-item-label class="text-caption">
                {{ nodeItem.response_data.stats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <div
        v-if="!nodeItem?.response_data?.html_table && !applying"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="merge_type"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply join to preview the merged dataframe here.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'MergeNodePanel' });

const JOIN_TYPES = [
  { label: 'Inner — matching rows only', value: 'inner' },
  { label: 'Left — all left + matches from right', value: 'left' },
  { label: 'Right — all right + matches from left', value: 'right' },
  { label: 'Outer — full union (nulls where missing)', value: 'outer' },
];

const CONFLICT_MODES = [
  { label: 'Suffix (_left / _right)', value: 'suffix' },
  { label: 'Drop right duplicates', value: 'drop_right' },
  { label: 'Drop left duplicates', value: 'drop_left' },
  { label: 'Manual rename', value: 'manual' },
];

const EXECUTION_MODES = [
  { label: 'pandas merge (default)', value: 'pandas' },
  { label: 'SQL-like strict mode', value: 'sql' },
  { label: 'Fast hash join', value: 'hash' },
  { label: 'Streaming join (memory-safe)', value: 'streaming' },
];

const MULTI_INPUT_MODES = [
  {
    label: 'Pairwise chain — merge left↔right, then fold each extra input in order',
    value: 'pairwise',
  },
  {
    label: 'Reduce — merge all inputs on the same join keys',
    value: 'reduce',
  },
];

const KEY_MATCH_THRESHOLD = 6;

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const joinType = ref('inner');
const keyPairs = ref([{ left: null, right: null }]);
const conflictResolution = ref('suffix');
const leftSuffix = ref('_left');
const rightSuffix = ref('_right');
const manualRenames = ref({});
const keepAllColumns = ref(true);
const selectedOutputColumns = ref([]);
const outputColumnsOpen = ref(false);
const advancedOpen = ref(false);
const executionMode = ref('pandas');
const multiInputMode = ref('pairwise');
const applying = ref(false);
const dryRunning = ref(false);
const dryRunVisible = ref(false);

/** When set, overrides default connection-order left/right (html_id strings). */
const leftSourceHtmlId = ref(null);
const rightSourceHtmlId = ref(null);

const joinTypeOptions = JOIN_TYPES;
const conflictOptions = CONFLICT_MODES;
const executionModeOptions = EXECUTION_MODES;
const multiInputModeOptions = MULTI_INPUT_MODES;

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnections = computed(() => {
  if (!nodeItem.value?.workflow || !nodeItem.value?.html_id) return [];
  return editorStore.connections
    .filter(
      (c) => c.workflow === nodeItem.value.workflow
        && c.targetId === nodeItem.value.html_id,
    )
    .sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
});

const incomingCount = computed(() => incomingConnections.value.length);

function nodeByHtmlId(htmlId) {
  if (!htmlId) return null;
  return editorStore.node_items.find((n) => n.html_id === htmlId) ?? null;
}

const orderedSourceNodes = computed(() => incomingConnections.value
  .map((c) => nodeByHtmlId(c.sourceId))
  .filter(Boolean));

const leftSourceNode = computed(() => {
  const explicit = nodeByHtmlId(leftSourceHtmlId.value);
  if (explicit) return explicit;
  return orderedSourceNodes.value[0] ?? null;
});

const rightSourceNode = computed(() => {
  const explicit = nodeByHtmlId(rightSourceHtmlId.value);
  if (explicit) return explicit;
  return orderedSourceNodes.value[1] ?? null;
});

const extraSourceNodes = computed(() => {
  const leftId = leftSourceNode.value?.html_id;
  const rightId = rightSourceNode.value?.html_id;
  return orderedSourceNodes.value.filter(
    (n) => n.html_id !== leftId && n.html_id !== rightId,
  );
});

const leftColumns = computed(
  () => leftSourceNode.value?.response_data?.stats?.column_names ?? [],
);

const rightColumns = computed(
  () => rightSourceNode.value?.response_data?.stats?.column_names ?? [],
);

function buildColumnOptions(cols, savedRefs) {
  const opts = cols.map((col) => ({ label: col, value: col }));
  const seen = new Set(cols);
  (savedRefs || []).forEach((col) => {
    if (typeof col === 'string' && col.trim() && !seen.has(col)) {
      opts.push({ label: `${col} (not in preview)`, value: col });
      seen.add(col);
    }
  });
  return opts;
}

const leftColumnOptions = computed(() => {
  const refs = keyPairs.value.map((p) => p.left).filter(Boolean);
  return buildColumnOptions(leftColumns.value, refs);
});

const rightColumnOptions = computed(() => {
  const refs = keyPairs.value.map((p) => p.right).filter(Boolean);
  return buildColumnOptions(rightColumns.value, refs);
});

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

const leftStatsSummary = computed(() => statsSummary(leftSourceNode.value));
const rightStatsSummary = computed(() => statsSummary(rightSourceNode.value));

const sanitizedLeftTable = computed(() => {
  const html = leftSourceNode.value?.response_data?.html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

const sanitizedRightTable = computed(() => {
  const html = rightSourceNode.value?.response_data?.html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

const sanitizedResultTable = computed(() => {
  const html = nodeItem.value?.response_data?.html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

function buildDtypeMap(stats) {
  if (!stats || typeof stats !== 'object') return null;
  const names = stats.column_names;
  const raw = stats.dtypes ?? stats.column_dtypes ?? stats.dtype_map;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (Array.isArray(raw) && Array.isArray(names) && raw.length === names.length) {
    const m = {};
    names.forEach((n, i) => {
      m[n] = raw[i];
    });
    return m;
  }
  return null;
}

const leftDtypes = computed(() => buildDtypeMap(leftSourceNode.value?.response_data?.stats));
const rightDtypes = computed(() => buildDtypeMap(rightSourceNode.value?.response_data?.stats));

function trimKey(v) {
  return typeof v === 'string' ? v.trim() : '';
}

function isPartialKeyPair(pair) {
  const left = trimKey(pair?.left);
  const right = trimKey(pair?.right);
  return Boolean(left) !== Boolean(right);
}

function dtypeCategory(dtypeStr) {
  if (dtypeStr == null || typeof dtypeStr !== 'string') return 'unknown';
  const s = dtypeStr.toLowerCase();
  if (s.includes('timedelta')) return 'timedelta';
  if (s.includes('datetime') || s.includes('datetimetz') || s.includes('timestamp')) return 'datetime';
  if (/\bdate\b/.test(s) && !s.includes('datetime')) return 'date';
  if (s.includes('int') || s.includes('float') || s.includes('number') || s === 'numeric') {
    return 'numeric';
  }
  if (s.includes('bool')) return 'bool';
  if (s.includes('str') || s.includes('string') || s === 'object') return 'string';
  return 'other';
}

function dtypesIncompatibleForJoin(leftDtype, rightDtype) {
  const l = dtypeCategory(leftDtype);
  const r = dtypeCategory(rightDtype);
  if (l === 'unknown' || r === 'unknown') return false;
  if (l === r) return false;
  if (l === 'numeric' && r === 'numeric') return false;
  const dateLike = new Set(['date', 'datetime']);
  if (dateLike.has(l) && dateLike.has(r)) return false;
  if ((l === 'string' && r === 'numeric') || (l === 'numeric' && r === 'string')) return true;
  if ((l === 'string' && dateLike.has(r)) || (dateLike.has(l) && r === 'string')) return true;
  if ((l === 'numeric' && dateLike.has(r)) || (dateLike.has(l) && r === 'numeric')) return true;
  if (l !== r && l !== 'other' && r !== 'other') return true;
  return false;
}

/** @returns {{ message: string, blocking: boolean } | null} */
function dtypeIssueForPair(pair) {
  const left = trimKey(pair?.left);
  const right = trimKey(pair?.right);
  if (!left || !right) return null;
  const ld = leftDtypes.value?.[left];
  const rd = rightDtypes.value?.[right];
  if (ld == null || rd == null) return null;
  if (String(ld).toLowerCase() === String(rd).toLowerCase()) return null;
  if (dtypesIncompatibleForJoin(ld, rd)) {
    return {
      blocking: true,
      message: `Incompatible join key types: \`${left}\` (${ld}) vs \`${right}\` (${rd}) — may yield empty or incorrect joins.`,
    };
  }
  return {
    blocking: false,
    message: `Type mismatch: \`${left}\` (${ld}) vs \`${right}\` (${rd}) — backend may coerce.`,
  };
}

const hasPartialKeyRows = computed(() => keyPairs.value.some(isPartialKeyPair));

const resolvedKeyPairs = computed(() => {
  const pairs = keyPairs.value
    .map((p) => ({ left: trimKey(p.left), right: trimKey(p.right) }))
    .filter((p) => p.left && p.right);
  const valid = pairs.length > 0 && pairs.every((p) => p.left && p.right);
  return valid ? pairs : [];
});

const hasBlockingDtypeErrors = computed(() => resolvedKeyPairs.value.some((p) => {
  const issue = dtypeIssueForPair(p);
  return issue?.blocking;
}));

/** Non-key columns present on both sides (pandas suffix targets). */
const conflictingNonKeyColumns = computed(() => {
  const keysL = new Set(resolvedKeyPairs.value.map((p) => p.left));
  const keysR = new Set(resolvedKeyPairs.value.map((p) => p.right));
  return rightColumns.value.filter(
    (c) => leftColumns.value.includes(c) && !keysL.has(c) && !keysR.has(c),
  );
});

const overlappingColumns = conflictingNonKeyColumns;

const predictedOutputColumns = computed(() => {
  const keysL = new Set(resolvedKeyPairs.value.map((p) => p.left));
  const keysR = new Set(resolvedKeyPairs.value.map((p) => p.right));
  const conflict = new Set(conflictingNonKeyColumns.value);
  const out = [];

  leftColumns.value.forEach((c) => {
    if (!keysL.has(c)) out.push(c);
  });

  rightColumns.value.forEach((c) => {
    if (keysR.has(c)) return;
    if (conflict.has(c)) {
      if (conflictResolution.value === 'suffix') {
        out.push(`${c}${leftSuffix.value || '_left'}`);
        out.push(`${c}${rightSuffix.value || '_right'}`);
      } else if (conflictResolution.value === 'drop_left') {
        out.push(c);
      } else if (conflictResolution.value !== 'drop_right') {
        out.push(manualRenames.value[c] || c);
      }
    } else if (!leftColumns.value.includes(c)) {
      out.push(c);
    }
  });

  resolvedKeyPairs.value.forEach((p) => {
    if (!out.includes(p.left)) out.push(p.left);
  });

  return [...new Set(out)];
});

const predictedOutputColumnOptions = computed(() => predictedOutputColumns.value.map(
  (c) => ({ label: c, value: c }),
));

const canAutoDetect = computed(
  () => leftColumns.value.length > 0 && rightColumns.value.length > 0,
);

const canApply = computed(() => incomingCount.value >= 2
  && resolvedKeyPairs.value.length > 0
  && resolvedKeyPairs.value.every((p) => p.left && p.right)
  && !hasPartialKeyRows.value
  && !hasBlockingDtypeErrors.value
  && leftSourceNode.value
  && rightSourceNode.value);

const canDryRun = computed(() => incomingCount.value >= 2
  && leftSourceNode.value
  && rightSourceNode.value
  && !hasPartialKeyRows.value
  && resolvedKeyPairs.value.length > 0
  && !hasBlockingDtypeErrors.value);

const diagnostics = computed(() => {
  const items = [];
  const lr = leftSourceNode.value?.response_data?.stats?.rows;
  const rr = rightSourceNode.value?.response_data?.stats?.rows;
  if (hasPartialKeyRows.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Each join key row must have both left and right columns (aligned join_keys).',
    });
  }
  if (hasBlockingDtypeErrors.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Fix incompatible join key types before applying.',
    });
  }
  if (lr === 0 || rr === 0) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'One or both inputs report zero rows — join will be empty or mostly nulls.',
    });
  }
  if (resolvedKeyPairs.value.length === 0 && !hasPartialKeyRows.value) {
    items.push({
      icon: 'warning',
      color: 'warning',
      message: 'Select at least one complete left/right key pair.',
    });
  }
  const sharedNames = conflictingNonKeyColumns.value;
  if (sharedNames.length > 0 && conflictResolution.value === 'suffix') {
    items.push({
      icon: 'info',
      color: 'info',
      message: `${sharedNames.length} overlapping non-key column(s) will get suffixes: ${sharedNames.slice(0, 5).join(', ')}${sharedNames.length > 5 ? '…' : ''}.`,
    });
  }
  if (incomingCount.value > 2) {
    items.push({
      icon: 'info',
      color: 'info',
      message: `Multi-input mode: ${multiInputMode.value} (${extraSourceNodes.value.length} extra dataset(s)).`,
    });
  }
  resolvedKeyPairs.value.forEach((p) => {
    const issue = dtypeIssueForPair(p);
    if (issue && !issue.blocking) {
      items.push({ icon: 'warning', color: 'warning', message: issue.message });
    }
  });
  if (lr > 0 && rr > 0 && lr * rr > 1_000_000) {
    items.push({
      icon: 'warning',
      color: 'orange',
      message: 'Large row counts — many-to-many joins can explode result size.',
    });
  }
  return items;
});

const dryRunPreview = computed(() => {
  if (!canDryRun.value) return null;
  const lr = Number(leftSourceNode.value?.response_data?.stats?.rows) || 0;
  const rr = Number(rightSourceNode.value?.response_data?.stats?.rows) || 0;
  const lines = [];
  const how = joinType.value;
  let estHigh = lr + rr;
  if (how === 'inner') estHigh = Math.min(lr, rr);
  else if (how === 'left') estHigh = lr;
  else if (how === 'right') estHigh = rr;
  else if (how === 'outer') estHigh = lr + rr;
  if (lr > 0 && rr > 0 && estHigh < lr * rr) {
    estHigh = Math.min(lr * rr, estHigh * 10);
  }
  lines.push({
    icon: 'table_rows',
    color: 'primary',
    message: `Join type \`${how}\`: rough row ceiling ~${estHigh.toLocaleString()} (left ${lr.toLocaleString()} × right ${rr.toLocaleString()}); many-to-many can exceed this.`,
  });
  lines.push({
    icon: 'vpn_key',
    color: 'info',
    message: `Keys: left [${resolvedKeyPairs.value.map((p) => p.left).join(', ')}] ↔ right [${resolvedKeyPairs.value.map((p) => p.right).join(', ')}].`,
  });
  if (conflictingNonKeyColumns.value.length) {
    lines.push({
      icon: 'view_column',
      color: 'info',
      message: `${conflictingNonKeyColumns.value.length} overlapping non-key column(s); resolution: ${conflictResolution.value}.`,
    });
  }
  if (incomingCount.value > 2) {
    lines.push({
      icon: 'account_tree',
      color: 'warning',
      message: `${incomingCount.value} inputs — backend will use \`${multiInputMode.value}\` for additional datasets.`,
    });
  }
  lines.push({
    icon: 'memory',
    color: 'grey',
    message: `Execution: ${executionMode.value}. Payload uses node IDs only (no embedded tables).`,
  });
  return { lines };
});

function emptyKeyPair() {
  return { left: null, right: null };
}

function addKeyPair() {
  keyPairs.value.push(emptyKeyPair());
}

function removeKeyPair(idx) {
  if (keyPairs.value.length <= 1) return;
  keyPairs.value.splice(idx, 1);
}

function swapSides() {
  const l = leftSourceHtmlId.value ?? leftSourceNode.value?.html_id;
  const r = rightSourceHtmlId.value ?? rightSourceNode.value?.html_id;
  leftSourceHtmlId.value = r;
  rightSourceHtmlId.value = l;
  keyPairs.value = keyPairs.value.map((p) => ({ left: p.right, right: p.left }));
}

function scoreKeyMatch(leftCol, rightCol) {
  let score = 0;
  const a = leftCol;
  const b = rightCol;
  if (a === b) score += 10;
  if (a.toLowerCase() === b.toLowerCase()) score += 8;
  const na = a.replace(/[_\s-]/g, '').toLowerCase();
  const nb = b.replace(/[_\s-]/g, '').toLowerCase();
  if (na === nb) score += 6;
  if (a.toLowerCase().includes('id') && b.toLowerCase().includes('id')) score += 3;
  if (na.endsWith('id') && nb === 'id') score += 5;
  if (nb.endsWith('id') && na === 'id') score += 5;
  if (na.includes(nb) || nb.includes(na)) score += 2;
  return score;
}

function autoDetectKeyPairs(left, right) {
  const candidates = [];
  left.forEach((lc) => {
    right.forEach((rc) => {
      const score = scoreKeyMatch(lc, rc);
      if (score >= KEY_MATCH_THRESHOLD) {
        candidates.push({ left: lc, right: rc, score });
      }
    });
  });
  candidates.sort((a, b) => b.score - a.score);
  const usedRight = new Set();
  const pairs = [];
  candidates.forEach((c) => {
    if (usedRight.has(c.right)) return;
    if (pairs.some((p) => p.left === c.left)) return;
    pairs.push({ left: c.left, right: c.right });
    usedRight.add(c.right);
  });
  return pairs;
}

function autoDetectKeys() {
  const left = leftColumns.value;
  const right = rightColumns.value;
  const pairs = autoDetectKeyPairs(left, right);
  if (pairs.length > 0) {
    keyPairs.value = pairs;
    $q.notify({
      type: 'positive',
      message: `Matched ${pairs.length} key pair(s) (score ≥ ${KEY_MATCH_THRESHOLD}).`,
    });
    return;
  }
  $q.notify({
    type: 'warning',
    message: 'No confident key matches — add key pairs manually.',
  });
}

watch(overlappingColumns, (cols) => {
  const next = { ...manualRenames.value };
  cols.forEach((c) => {
    if (next[c] === undefined) next[c] = '';
  });
  manualRenames.value = next;
}, { immediate: true });

function normalizeJoinType(v) {
  const allowed = new Set(JOIN_TYPES.map((o) => o.value));
  return allowed.has(v) ? v : 'inner';
}

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    joinType.value = 'inner';
    keyPairs.value = [emptyKeyPair()];
    conflictResolution.value = 'suffix';
    leftSuffix.value = '_left';
    rightSuffix.value = '_right';
    manualRenames.value = {};
    keepAllColumns.value = true;
    selectedOutputColumns.value = [];
    executionMode.value = 'pandas';
    multiInputMode.value = 'pairwise';
    leftSourceHtmlId.value = null;
    rightSourceHtmlId.value = null;
    return;
  }
  joinType.value = normalizeJoinType(fd.how ?? fd.join_type);
  const jk = fd.join_keys;
  const jkAligned = jk
    && Array.isArray(jk.left)
    && Array.isArray(jk.right)
    && jk.left.length === jk.right.length;
  if (jkAligned) {
    keyPairs.value = jk.left.map((l, i) => ({ left: l, right: jk.right[i] }));
  } else if (Array.isArray(fd.key_mappings) && fd.key_mappings.length > 0) {
    keyPairs.value = fd.key_mappings.map((m) => ({
      left: m.left ?? m.left_on ?? null,
      right: m.right ?? m.right_on ?? null,
    }));
  } else if (Array.isArray(fd.left_on) && Array.isArray(fd.right_on)) {
    const len = Math.min(fd.left_on.length, fd.right_on.length);
    keyPairs.value = len > 0
      ? Array.from({ length: len }, (_, i) => ({
        left: fd.left_on[i],
        right: fd.right_on[i],
      }))
      : [emptyKeyPair()];
  } else {
    keyPairs.value = [emptyKeyPair()];
  }
  conflictResolution.value = fd.conflict_resolution ?? 'suffix';
  const suf = fd.suffixes;
  if (Array.isArray(suf) && suf.length >= 2) {
    leftSuffix.value = String(suf[0]);
    rightSuffix.value = String(suf[1]);
  } else {
    leftSuffix.value = fd.left_suffix != null ? String(fd.left_suffix) : '_left';
    rightSuffix.value = fd.right_suffix != null ? String(fd.right_suffix) : '_right';
  }
  if (fd.manual_renames && typeof fd.manual_renames === 'object') {
    manualRenames.value = { ...fd.manual_renames };
  }
  keepAllColumns.value = fd.keep_all_columns !== false;
  selectedOutputColumns.value = Array.isArray(fd.output_columns)
    ? fd.output_columns.filter((c) => typeof c === 'string')
    : [];
  executionMode.value = ['pandas', 'sql', 'hash', 'streaming'].includes(fd.execution_mode)
    ? fd.execution_mode
    : 'pandas';
  multiInputMode.value = fd.multi_input_mode === 'reduce' ? 'reduce' : 'pairwise';
  leftSourceHtmlId.value = fd.left_source_html_id ?? fd.left_source_id ?? null;
  rightSourceHtmlId.value = fd.right_source_html_id ?? fd.right_source_id ?? null;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

function buildFormPayload({ dryRun = false } = {}) {
  const pairs = resolvedKeyPairs.value;
  const leftKeys = pairs.map((p) => p.left);
  const rightKeys = pairs.map((p) => p.right);

  if (leftKeys.length !== rightKeys.length) {
    throw new Error('Join key mismatch: join_keys.left and join_keys.right must be the same length.');
  }
  if (leftKeys.length === 0) {
    throw new Error('At least one join key pair is required.');
  }

  const payload = {
    node_item_id: nodeItem.value.id,
    dry_run: dryRun,
    how: joinType.value,
    join_type: joinType.value,
    join_keys: { left: leftKeys, right: rightKeys },
    conflict_resolution: conflictResolution.value,
    suffixes: [leftSuffix.value, rightSuffix.value],
    left_suffix: leftSuffix.value,
    right_suffix: rightSuffix.value,
    keep_all_columns: keepAllColumns.value,
    output_columns: keepAllColumns.value
      ? null
      : [...selectedOutputColumns.value],
    execution_mode: executionMode.value,
    multi_input_mode: multiInputMode.value,
    left_source_html_id: leftSourceNode.value?.html_id ?? null,
    right_source_html_id: rightSourceNode.value?.html_id ?? null,
    left_node_item_id: leftSourceNode.value?.id ?? null,
    right_node_item_id: rightSourceNode.value?.id ?? null,
  };

  if (conflictResolution.value === 'manual') {
    const renames = {};
    conflictingNonKeyColumns.value.forEach((col) => {
      const v = manualRenames.value[col];
      if (v != null && String(v).trim()) renames[col] = String(v).trim();
    });
    payload.manual_renames = renames;
  }

  if (extraSourceNodes.value.length > 0) {
    payload.additional_node_item_ids = extraSourceNodes.value.map((n) => n.id);
    payload.additional_source_html_ids = extraSourceNodes.value.map((n) => n.html_id);
  }

  return payload;
}

function applyValidationNotify() {
  if (incomingCount.value < 2) {
    $q.notify({
      type: 'warning',
      message: 'Connect at least two upstream datasets to this node.',
    });
    return false;
  }
  if (hasPartialKeyRows.value) {
    $q.notify({
      type: 'negative',
      message: 'Complete every join key row (both left and right columns).',
    });
    return false;
  }
  if (hasBlockingDtypeErrors.value) {
    $q.notify({
      type: 'negative',
      message: 'Fix incompatible join key types before continuing.',
    });
    return false;
  }
  if (resolvedKeyPairs.value.length === 0) {
    $q.notify({
      type: 'warning',
      message: 'Choose at least one complete left/right join key pair.',
    });
    return false;
  }
  return true;
}

async function handleDryRun() {
  if (!applyValidationNotify()) return;

  dryRunning.value = true;
  try {
    dryRunVisible.value = true;
    $q.notify({
      type: 'info',
      message: 'Dry-run estimates shown below (client-side). Backend may refine on apply.',
      timeout: 2500,
    });
  } finally {
    dryRunning.value = false;
  }
}

async function handleApply() {
  if (!canApply.value) {
    applyValidationNotify();
    return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = buildFormPayload({ dryRun: false });
    await editorStore.editNodeItemFormData(nodeItem.value);
    dryRunVisible.value = false;
    $q.notify({
      type: 'positive',
      message: 'Join configuration saved — backend resolves datasets by node ID.',
    });
  } catch (err) {
    const msg = err?.message || 'Failed to apply join';
    $q.notify({ type: 'negative', message: msg });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.merge-node-banner {
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.merge-preview-table {
  max-height: min(220px, 32vh);
  overflow: auto;
}

.merge-keys-list :deep(.q-item) {
  padding-top: 10px;
  padding-bottom: 10px;
}

.merge-dtype-banner {
  background: rgba(251, 191, 36, 0.06);
  font-size: 12px;
}

.merge-dtype-banner--error {
  background: rgba(239, 68, 68, 0.1);
}

.merge-dry-run {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(56, 189, 248, 0.06);
}

.merge-diagnostics {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.upstream-preview__heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}
</style>
