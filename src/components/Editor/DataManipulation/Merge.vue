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
        Connect <strong>two</strong> table nodes to this node’s left port
        (Read JSON/CSV/Excel, Filter, Cleaning, Aggregation, Schema Editor, or similar).
      </div>
    </div>

    <div
      v-else-if="incomingCount === 1"
      class="merge-waiting"
    >
      <div class="editor-node-empty text-center q-pa-lg merge-waiting__callout">
        <q-icon
          name="hourglass_top"
          size="3em"
          class="q-mb-md"
        />
        <div class="text-body1">
          Waiting for a second dataset — connect another table node to the left port.
        </div>
      </div>
      <div
        v-if="leftSourceNode"
        class="upstream-preview merge-waiting__preview"
      >
        <PlotlyTablePreview
          v-if="hasLeftTablePreview"
          title="Connected dataset"
          :response-data="leftSourceNode?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <div class="text-body2">
            Run the connected input node to show a table preview.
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

    <div
      v-else-if="incomingCount > 2"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="warning"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        This node accepts <strong>two</strong> incoming connections only.
        Remove extra wires from the left port on the canvas.
      </div>
    </div>

    <template v-else>
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <PlotlyTablePreview
              v-if="hasLeftTablePreview"
              title="Left"
              :response-data="leftSourceNode?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
            >
              <template #heading-actions>
                <q-chip
                  v-if="leftSourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ leftSourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the left input node to show a preview.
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
            <PlotlyTablePreview
              v-if="hasRightTablePreview"
              title="Right"
              :response-data="rightSourceNode?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
            >
              <template #heading-actions>
                <q-chip
                  v-if="rightSourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ rightSourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the right input node to show a preview.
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
          :options="JOIN_TYPES"
          label="Join type"
          emit-value
          map-options
          dense
          filled
          dark
        >
          <template #append>
            <q-icon
              :name="currentJoinTypeIcon"
              class="merge-field-trail-icon"
            />
          </template>
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section>
                <q-item-label>{{ scope.opt.label }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-icon
                  :name="scope.opt.icon"
                  class="merge-field-trail-icon"
                />
              </q-item-section>
            </q-item>
          </template>
        </q-select>
        <div class="text-caption text-grey-5 q-mt-n-sm">
          pandas merge / SQL JOIN semantics.
        </div>

        <div>
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="vpn_key"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Join keys</span>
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
                    >
                      <template #append>
                        <q-icon
                          name="join_left"
                          class="merge-field-trail-icon"
                        />
                      </template>
                    </q-select>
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
                    >
                      <template #append>
                        <q-icon
                          name="join_right"
                          class="merge-field-trail-icon"
                        />
                      </template>
                    </q-select>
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
                <div
                  v-if="isPartialKeyPair(pair)"
                  class="editor-node-intro editor-node-intro--error q-mt-xs"
                >
                  <p class="text-body2 editor-node-intro__text q-mb-none">
                    Both left and right keys are required for each row.
                  </p>
                </div>
                <div
                  v-else-if="keyPairIssues[idx]"
                  class="editor-node-intro q-mt-xs"
                  :class="keyPairIssues[idx].blocking
                    ? 'editor-node-intro--error'
                    : 'editor-node-intro--warning'"
                >
                  <p class="text-body2 editor-node-intro__text q-mb-none">
                    {{ keyPairIssues[idx].message }}
                  </p>
                </div>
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

        <div>
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="view_column"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Column conflicts</span>
          </div>
          <q-list
            dense
            class="merge-option-list"
          >
            <q-item
              v-for="opt in CONFLICT_MODES"
              :key="opt.value"
              tag="label"
            >
              <q-item-section avatar>
                <q-radio
                  v-model="conflictResolution"
                  :val="opt.value"
                  dense
                  dark
                />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ opt.label }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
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
              >
                <template #append>
                  <q-icon
                    name="subdirectory_arrow_left"
                    class="merge-field-trail-icon"
                  />
                </template>
              </q-input>
            </div>
            <div class="col-6">
              <q-input
                v-model="rightSuffix"
                label="Right suffix"
                dense
                filled
                dark
              >
                <template #append>
                  <q-icon
                    name="subdirectory_arrow_right"
                    class="merge-field-trail-icon"
                  />
                </template>
              </q-input>
            </div>
          </div>
          <q-list
            v-if="conflictResolution === 'manual' && conflictingNonKeyColumns.length"
            bordered
            dense
            dark
            class="rounded-borders q-mt-sm"
          >
            <q-item
              v-for="col in conflictingNonKeyColumns"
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
            v-else-if="conflictResolution === 'manual' && !conflictingNonKeyColumns.length"
            class="text-caption text-grey-5 q-mt-xs"
          >
            No overlapping non-key column names detected in previews.
          </div>
        </div>

        <q-separator dark />

        <div>
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="shield"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Cardinality safeguards</span>
          </div>
          <div class="text-caption text-grey-5 q-mb-sm">
            Sent with Apply join — the server uses these when analyzing and executing the merge.
          </div>
          <q-toggle
            v-model="allowManyToMany"
            label="Allow many-to-many joins"
            color="primary"
            dark
          />
          <div class="text-caption text-grey-5 q-mt-xs q-mb-sm">
            When disabled, the server rejects joins where duplicate keys appear on both sides
            (<code>allow_many_to_many</code>).
          </div>
        </div>

        <q-card
          flat
          bordered
          dark
          class="merge-cardinality q-pa-sm"
          :class="{ 'merge-cardinality--stale': cardinalityIsStale }"
        >
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="hub"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Join cardinality analysis</span>
          </div>
          <div
            v-if="!cardinalitySteps.length"
            class="editor-node-intro q-mb-none"
          >
            <p class="text-body2 editor-node-intro__text q-mb-none">
              Configure join keys and click <strong>Apply join</strong> to see relationship
              (1:1, 1:N, N:1, M:N), row estimates, and per-side duplicate-key stats.
            </p>
          </div>
          <template v-else>
            <div
              v-if="cardinalityIsStale"
              class="editor-node-intro editor-node-intro--warning q-mb-sm"
            >
              <p class="text-body2 editor-node-intro__text q-mb-none">
                Join keys or type changed — re-apply to refresh cardinality analysis.
              </p>
            </div>
            <div
              v-for="(step, stepIdx) in cardinalitySteps"
              :key="'card-step-' + stepIdx"
              :class="{ 'q-mt-md': stepIdx > 0 }"
            >
              <div
                v-if="cardinalitySteps.length > 1"
                class="text-caption text-grey-5 q-mb-xs"
              >
                Step {{ stepIdx + 1 }}
                <span v-if="step.pair?.length">({{ step.pair.join(' + ') }})</span>
              </div>
              <div class="row items-center q-gutter-sm q-mb-sm">
                <q-badge
                  v-if="step.label"
                  :color="cardinalityBadgeColor(step)"
                  :label="step.label"
                />
                <span
                  v-if="step.estimated_output_rows != null"
                  class="text-body2"
                >
                  ~{{ formatCount(step.estimated_output_rows) }} rows estimated
                </span>
                <span
                  v-if="step.explosion_factor != null"
                  class="text-body2"
                  :class="{ 'merge-explosion-high': isHighExplosion(step.explosion_factor) }"
                >
                  {{ formatExplosionFactor(step.explosion_factor) }}× explosion
                </span>
              </div>
              <div class="row q-col-gutter-sm">
                <div
                  v-for="side in CARDINALITY_SIDES"
                  :key="'side-' + stepIdx + '-' + side.key"
                  class="col-12 col-sm-6"
                >
                  <div class="merge-side-stats q-pa-sm rounded-borders">
                    <div class="text-caption text-weight-medium q-mb-xs">
                      {{ side.key === 'left' ? leftSourceLabel : rightSourceLabel }}
                    </div>
                    <template v-if="step[side.key]">
                      <div class="text-caption">
                        Duplicate keys:
                        {{ formatCount(sideDuplicateKeyCount(step[side.key])) }}
                      </div>
                      <div class="text-caption">
                        Repeated rows:
                        {{ formatCount(sideRepeatedRowCount(step[side.key])) }}
                      </div>
                      <div class="text-caption">
                        Max key frequency:
                        {{ step[side.key].max_key_frequency ?? '—' }}
                      </div>
                      <div
                        v-if="step[side.key].join_keys?.length"
                        class="text-caption text-grey-5 q-mt-xs"
                      >
                        Key columns: {{ step[side.key].join_keys.join(', ') }}
                      </div>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </q-card>

        <q-expansion-item
          v-model="outputColumnsOpen"
          dense
          dark
        >
          <template #header>
            <q-item-section avatar>
              <q-icon
                name="view_column"
                class="merge-field-trail-icon"
              />
            </q-item-section>
            <q-item-section>Output columns (optional)</q-item-section>
          </template>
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

        <q-card
          v-if="joinConditionPairs.length && (cardinalitySteps.length || mergeWarnings.length)"
          flat
          bordered
          dark
          class="merge-join-condition-card q-pa-sm"
        >
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-sm"
          >
            <q-icon
              name="join_inner"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Join condition</span>
          </div>
          <div
            v-for="(pair, jci) in joinConditionPairs"
            :key="'join-cond-' + jci"
            class="merge-join-condition__pair"
          >
            <div class="merge-join-condition__col text-body2">
              {{ pair.leftLabel }}
            </div>
            <q-icon
              name="arrow_downward"
              size="xs"
              class="merge-join-condition__arrow text-grey-5"
            />
            <div class="merge-join-condition__col text-body2">
              {{ pair.rightLabel }}
            </div>
          </div>
        </q-card>

        <q-card
          v-if="mergeWarnings.length"
          flat
          bordered
          dark
          class="merge-warnings q-pa-sm"
        >
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="warning_amber"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Join warnings</span>
          </div>
          <q-list
            dense
            separator
            class="merge-warnings-list"
          >
            <q-item
              v-for="(w, wi) in mergeWarnings"
              :key="'warn-' + wi"
            >
              <q-item-section avatar>
                <q-icon
                  :name="severityIcon(w.severity)"
                  :color="severityColor(w.severity)"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-medium">
                  {{ w.message }}
                </q-item-label>
                <q-item-label
                  v-if="w.explanation"
                  caption
                  class="q-mt-xs"
                >
                  {{ w.explanation }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>

        <q-card
          v-if="diagnostics.length"
          flat
          bordered
          dark
          class="merge-diagnostics q-pa-sm"
        >
          <div
            class="merge-section-heading text-subtitle2 text-weight-medium
              row items-center q-gutter-xs q-mb-xs"
          >
            <q-icon
              name="fact_check"
              size="sm"
              class="merge-field-trail-icon"
            />
            <span>Join diagnostics</span>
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

        <div class="row justify-end q-gutter-sm">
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

      <q-card
        v-if="joinMatchStats"
        flat
        bordered
        dark
        class="merge-match-stats q-pa-sm q-mt-md"
      >
        <div
          class="merge-section-heading text-subtitle2 text-weight-medium
            row items-center q-gutter-xs q-mb-sm"
        >
          <q-icon
            name="join_inner"
            size="sm"
            class="merge-field-trail-icon"
          />
          <span>Join coverage</span>
        </div>
        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-4">
            <div class="merge-match-stat">
              <div class="text-caption text-grey-5">
                Matched rows
              </div>
              <div class="text-subtitle1 text-weight-medium">
                {{ formatCount(joinMatchStats.matched_rows) }}
              </div>
            </div>
          </div>
          <div class="col-12 col-sm-4">
            <div class="merge-match-stat">
              <div class="text-caption text-grey-5">
                Unmatched {{ leftSourceLabel }}
              </div>
              <div class="text-subtitle1 text-weight-medium">
                {{ formatCount(joinMatchStats.unmatched_left_rows) }}
              </div>
            </div>
          </div>
          <div class="col-12 col-sm-4">
            <div class="merge-match-stat">
              <div class="text-caption text-grey-5">
                Unmatched {{ rightSourceLabel }}
              </div>
              <div class="text-subtitle1 text-weight-medium">
                {{ formatCount(joinMatchStats.unmatched_right_rows) }}
              </div>
            </div>
          </div>
        </div>
      </q-card>

      <div class="merge-result-preview upstream-preview q-mt-md">
        <PlotlyTablePreview
          ref="resultTablePreviewRef"
          title="Joined result"
          :response-data="nodeItem?.response_data"
          :loading="applying"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
        />
        <div
          v-if="resultStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ resultStatsSummary }}
        </div>
        <div
          v-if="!hasResultTable && !applying"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="table_chart"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Apply join to preview the merged dataframe here.
          </div>
        </div>
      </div>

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
          <q-item v-if="resourceLimitsSummary">
            <q-item-section>
              <q-item-label caption>Resource limits applied</q-item-label>
              <q-item-label class="text-caption">{{ resourceLimitsSummary }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="nodeItem.response_data.execution_time_ms != null">
            <q-item-section>
              <q-item-label caption>Execution time</q-item-label>
              <q-item-label>{{ nodeItem.response_data.execution_time_ms }} ms</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage, normalizeBool } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'MergeNodePanel' });

const JOIN_TYPES = [
  { label: 'Inner — matching rows only', value: 'inner', icon: 'join_inner' },
  { label: 'Left — all left + matches from right', value: 'left', icon: 'join_left' },
  { label: 'Right — all right + matches from left', value: 'right', icon: 'join_right' },
  { label: 'Outer — full union (nulls where missing)', value: 'outer', icon: 'join_full' },
];

const CONFLICT_MODES = [
  { label: 'Suffix (_left / _right)', value: 'suffix' },
  { label: 'Drop right duplicates', value: 'drop_right' },
  { label: 'Drop left duplicates', value: 'drop_left' },
  { label: 'Manual rename', value: 'manual' },
];

const KEY_MATCH_THRESHOLD = 6;

const CARDINALITY_SIDES = [
  { key: 'left', label: 'Left' },
  { key: 'right', label: 'Right' },
];

const EXPLOSION_HIGH_THRESHOLD = 10;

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
const allowManyToMany = ref(true);
const applying = ref(false);
const previewMaxRows = ref(5);
const resultTablePreviewRef = ref(null);

/** When set, overrides default connection-order left/right (html_id strings). */
const leftSourceHtmlId = ref(null);
const rightSourceHtmlId = ref(null);

const currentJoinTypeIcon = computed(
  () => JOIN_TYPES.find((o) => o.value === joinType.value)?.icon ?? 'join_inner',
);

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

const connectedSourceHtmlIds = computed(() => new Set(
  incomingConnections.value.map((c) => c.sourceId).filter(Boolean),
));

function resolveSourceNode(explicitHtmlId, fallbackIndex) {
  const count = incomingCount.value;
  if (count === 0) return null;
  if (count === 1) return orderedSourceNodes.value[0] ?? null;

  const explicit = nodeByHtmlId(explicitHtmlId);
  if (explicit?.html_id && connectedSourceHtmlIds.value.has(explicit.html_id)) {
    return explicit;
  }
  return orderedSourceNodes.value[fallbackIndex] ?? null;
}

const leftSourceNode = computed(
  () => resolveSourceNode(leftSourceHtmlId.value, 0),
);

const rightSourceNode = computed(
  () => resolveSourceNode(rightSourceHtmlId.value, 1),
);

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

const hasLeftTablePreview = computed(
  () => hasTablePreviewData(leftSourceNode.value?.response_data),
);

const hasRightTablePreview = computed(
  () => hasTablePreviewData(rightSourceNode.value?.response_data),
);

const leftSourceLabel = computed(
  () => leftSourceNode.value?.name || 'Left',
);

const rightSourceLabel = computed(
  () => rightSourceNode.value?.name || 'Right',
);

const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const resultStatsSummary = computed(() => statsSummary(nodeItem.value));

const cardinalitySteps = computed(() => {
  const card = nodeItem.value?.response_data?.join_cardinality;
  if (!card || typeof card !== 'object') return [];
  if (Array.isArray(card.steps) && card.steps.length > 0) return card.steps;
  return [card];
});

const primaryCardinality = computed(
  () => cardinalitySteps.value[0] ?? null,
);

const mergeWarnings = computed(() => {
  const w = nodeItem.value?.response_data?.warnings;
  return Array.isArray(w) ? w : [];
});

function pickResponseField(obj, ...keys) {
  for (let i = 0; i < keys.length; i += 1) {
    const value = obj?.[keys[i]];
    if (value != null) return value;
  }
  return null;
}

function sideDuplicateKeyCount(sideStats) {
  if (!sideStats) return null;
  if (sideStats.duplicate_keys != null) return sideStats.duplicate_keys;

  const rowCount = Number(sideStats.row_count);
  const uniqueKeys = Number(sideStats.unique_keys);
  const repeatedRows = Number(sideStats.duplicate_key_rows);
  if (
    Number.isNaN(rowCount)
    || Number.isNaN(uniqueKeys)
    || Number.isNaN(repeatedRows)
  ) {
    return null;
  }

  return Math.max(0, uniqueKeys - (rowCount - repeatedRows));
}

function sideRepeatedRowCount(sideStats) {
  if (!sideStats) return null;
  if (sideStats.repeated_rows != null) return sideStats.repeated_rows;
  const repeatedRows = sideStats.duplicate_key_rows;
  return repeatedRows == null ? null : repeatedRows;
}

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
    message: `Type mismatch: \`${left}\` (${ld}) vs \`${right}\` (${rd}) — values may be converted automatically.`,
  };
}

const hasPartialKeyRows = computed(() => keyPairs.value.some(isPartialKeyPair));

const keyPairIssues = computed(() => keyPairs.value.map((pair) => dtypeIssueForPair(pair)));

const resolvedKeyPairs = computed(() => keyPairs.value
  .map((p) => ({ left: trimKey(p.left), right: trimKey(p.right) }))
  .filter((p) => p.left && p.right));

const hasBlockingDtypeErrors = computed(
  () => keyPairIssues.value.some((issue) => issue?.blocking),
);

/** Non-key columns present on both sides (pandas suffix targets). */
const conflictingNonKeyColumns = computed(() => {
  const keysL = new Set(resolvedKeyPairs.value.map((p) => p.left));
  const keysR = new Set(resolvedKeyPairs.value.map((p) => p.right));
  return rightColumns.value.filter(
    (c) => leftColumns.value.includes(c) && !keysL.has(c) && !keysR.has(c),
  );
});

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

const hasIdenticalSuffixes = computed(
  () => conflictResolution.value === 'suffix'
    && String(leftSuffix.value) === String(rightSuffix.value),
);

const hasIncompleteManualRenames = computed(() => {
  if (conflictResolution.value !== 'manual') return false;
  return conflictingNonKeyColumns.value.some((col) => {
    const v = manualRenames.value[col];
    const trimmed = v != null ? String(v).trim() : '';
    return !trimmed || trimmed === col;
  });
});

const canApply = computed(() => incomingCount.value === 2
  && resolvedKeyPairs.value.length > 0
  && !hasPartialKeyRows.value
  && !hasBlockingDtypeErrors.value
  && !hasIdenticalSuffixes.value
  && !hasIncompleteManualRenames.value
  && leftSourceNode.value
  && rightSourceNode.value);

function normalizeJoinType(v) {
  const allowed = new Set(JOIN_TYPES.map((o) => o.value));
  return allowed.has(v) ? v : 'inner';
}

function pickFormValue(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  for (let i = 0; i < keys.length; i += 1) {
    const v = fd[keys[i]];
    if (v != null && v !== '') return v;
  }
  return null;
}

const savedJoinConfigKey = computed(() => {
  const fd = nodeItem.value?.formData;
  if (!fd || typeof fd !== 'object') return '';
  const jk = fd.join_keys;
  return JSON.stringify({
    how: normalizeJoinType(pickFormValue(fd, 'how', 'join_type', 'joinType')),
    left: Array.isArray(jk?.left) ? jk.left : [],
    right: Array.isArray(jk?.right) ? jk.right : [],
  });
});

const currentJoinConfigKey = computed(() => JSON.stringify({
  how: joinType.value,
  left: resolvedKeyPairs.value.map((p) => p.left),
  right: resolvedKeyPairs.value.map((p) => p.right),
}));

const cardinalityIsStale = computed(
  () => cardinalitySteps.value.length > 0
    && savedJoinConfigKey.value !== currentJoinConfigKey.value,
);

const joinConditionPairs = computed(() => resolvedKeyPairs.value.map((pair) => ({
  leftLabel: `${leftSourceLabel.value}.${pair.left}`,
  rightLabel: `${rightSourceLabel.value}.${pair.right}`,
})));

const hasMergeExecuted = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return false;
  if (rd.parquet_file_id != null) return true;
  const rows = rd.stats?.rows;
  return rows != null && Number(rows) > 0;
});

const joinMatchStats = computed(() => {
  if (!hasMergeExecuted.value || cardinalityIsStale.value) return null;
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;

  const card = primaryCardinality.value;
  const candidates = [
    rd.join_match_stats,
    rd.joinMatchStats,
    rd.match_stats,
    card?.join_match_stats,
    card?.match_stats,
    card,
  ].filter((x) => x && typeof x === 'object');

  for (let i = 0; i < candidates.length; i += 1) {
    const src = candidates[i];
    const matched = pickResponseField(
      src,
      'matched_rows',
      'matchedRows',
      'matched',
    );
    const unmatchedLeft = pickResponseField(
      src,
      'unmatched_left_rows',
      'unmatched_left',
      'unmatchedLeftRows',
      'left_unmatched_rows',
    );
    const unmatchedRight = pickResponseField(
      src,
      'unmatched_right_rows',
      'unmatched_right',
      'unmatchedRightRows',
      'right_unmatched_rows',
    );
    if (matched != null || unmatchedLeft != null || unmatchedRight != null) {
      return {
        matched_rows: matched,
        unmatched_left_rows: unmatchedLeft,
        unmatched_right_rows: unmatchedRight,
      };
    }
  }

  const resultRows = rd.stats?.rows;
  if (resultRows == null) return null;

  return {
    matched_rows: resultRows,
    unmatched_left_rows: null,
    unmatched_right_rows: null,
  };
});

const diagnostics = computed(() => {
  const items = [];
  const lr = leftSourceNode.value?.response_data?.stats?.rows;
  const rr = rightSourceNode.value?.response_data?.stats?.rows;
  if (hasPartialKeyRows.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Each join key row must have both left and right columns.',
    });
  }
  if (hasBlockingDtypeErrors.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Fix incompatible join key types before applying.',
    });
  }
  if (hasIdenticalSuffixes.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Left and right suffixes must differ when using suffix conflict resolution.',
    });
  }
  if (hasIncompleteManualRenames.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Manual rename mode requires a unique output name for every overlapping non-key column.',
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
  keyPairIssues.value.forEach((issue) => {
    if (issue && !issue.blocking) {
      items.push({
        icon: 'warning',
        color: 'warning',
        message: issue.message,
      });
    }
  });
  return items;
});

function formatCount(v) {
  if (v == null || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(n) >= 10_000) return `${Math.round(n / 1_000)}k`;
  return n.toLocaleString();
}

function formatExplosionFactor(v) {
  if (v == null || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  return n >= 100 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, '');
}

const resourceLimitsSummary = computed(() => {
  const limits = nodeItem.value?.response_data?.resource_limits;
  if (!limits || typeof limits !== 'object') return '';
  const parts = [];
  if (limits.max_input_rows != null) {
    parts.push(`input ≤ ${formatCount(limits.max_input_rows)}`);
  }
  if (limits.max_result_rows != null) {
    parts.push(`result ≤ ${formatCount(limits.max_result_rows)}`);
  }
  if (limits.max_memory_mb != null) parts.push(`memory ≤ ${limits.max_memory_mb} MB`);
  if (limits.timeout_seconds != null) parts.push(`timeout ${limits.timeout_seconds}s`);
  if (limits.result_memory_mb != null) {
    parts.push(`result memory ${limits.result_memory_mb} MB`);
  }
  return parts.join(' · ');
});

function isHighExplosion(factor) {
  const n = Number(factor);
  return !Number.isNaN(n) && n >= EXPLOSION_HIGH_THRESHOLD;
}

function severityLevel(s) {
  return String(s || 'low').toLowerCase();
}

function severityColor(s) {
  const v = severityLevel(s);
  if (v === 'high') return 'negative';
  if (v === 'medium') return 'warning';
  return 'info';
}

function severityIcon(s) {
  const v = severityLevel(s);
  if (v === 'high') return 'error';
  if (v === 'medium') return 'warning';
  return 'info_outline';
}

function cardinalityBadgeColor(card) {
  const rel = String(card?.relationship || '').toLowerCase();
  if (rel === 'many_to_many') return 'negative';
  if (rel === 'one_to_many' || rel === 'many_to_one') return 'warning';
  if (rel === 'one_to_one') return 'positive';
  return 'grey';
}

function isRiskyCardinality(card) {
  if (!card || typeof card !== 'object') return false;
  if (String(card.relationship || '').toLowerCase() === 'many_to_many') return true;
  return isHighExplosion(card.explosion_factor);
}

function confirmRiskyJoin(card) {
  const label = card?.label || 'M:N';
  const est = formatCount(card?.estimated_output_rows);
  const factor = formatExplosionFactor(card?.explosion_factor);
  const lines = [
    `Previous analysis detected a ${label} join.`,
    est !== '—' ? `Estimated output: ~${est} rows.` : null,
    factor !== '—' && isHighExplosion(card?.explosion_factor)
      ? `Explosion factor: ${factor}× (≥ ${EXPLOSION_HIGH_THRESHOLD}×).`
      : null,
    'Proceed with this join?',
  ].filter(Boolean);

  return new Promise((resolve) => {
    $q.dialog({
      title: 'Risky join detected',
      message: lines.join(' '),
      persistent: true,
      ok: { label: 'Proceed', color: 'negative', flat: true },
      cancel: { label: 'Cancel', color: 'primary', flat: true },
    }).onOk(() => resolve(true)).onCancel(() => resolve(false));
  });
}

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

function scoreKeyMatch(a, b) {
  let score = 0;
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

watch(
  () => (incomingCount.value === 2 ? conflictingNonKeyColumns.value : null),
  (cols) => {
    if (!cols) return;
    const next = { ...manualRenames.value };
    cols.forEach((c) => {
      if (next[c] === undefined) next[c] = '';
    });
    manualRenames.value = next;
  },
  { immediate: true },
);

function resetMergeForm() {
  joinType.value = 'inner';
  keyPairs.value = [emptyKeyPair()];
  conflictResolution.value = 'suffix';
  leftSuffix.value = '_left';
  rightSuffix.value = '_right';
  manualRenames.value = {};
  keepAllColumns.value = true;
  selectedOutputColumns.value = [];
  allowManyToMany.value = true;
  leftSourceHtmlId.value = null;
  rightSourceHtmlId.value = null;
}

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    resetMergeForm();
    return;
  }
  joinType.value = normalizeJoinType(pickFormValue(fd, 'how', 'join_type', 'joinType'));
  const jk = fd.join_keys ?? fd.joinKeys;
  const jkAligned = jk
    && Array.isArray(jk.left)
    && Array.isArray(jk.right)
    && jk.left.length === jk.right.length;
  if (jkAligned) {
    keyPairs.value = jk.left.map((l, i) => ({ left: l, right: jk.right[i] }));
  } else if (Array.isArray(fd.key_mappings) && fd.key_mappings.length > 0) {
    keyPairs.value = fd.key_mappings.map((m) => ({
      left: m.left ?? m.left_on ?? m.leftOn ?? null,
      right: m.right ?? m.right_on ?? m.rightOn ?? null,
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
  const crRaw = pickFormValue(fd, 'conflict_resolution', 'conflictResolution');
  if (crRaw && typeof crRaw === 'object') {
    conflictResolution.value = crRaw.mode ?? crRaw.type ?? crRaw.resolution ?? 'manual';
    const nestedRenames = crRaw.renames ?? crRaw.manual_renames ?? crRaw.manualRenames;
    if (nestedRenames && typeof nestedRenames === 'object') {
      manualRenames.value = { ...nestedRenames };
    }
  } else {
    conflictResolution.value = crRaw ?? 'suffix';
  }
  const suf = fd.suffixes;
  if (Array.isArray(suf) && suf.length >= 2) {
    leftSuffix.value = String(suf[0]);
    rightSuffix.value = String(suf[1]);
  } else {
    leftSuffix.value = pickFormValue(fd, 'left_suffix', 'leftSuffix') ?? '_left';
    rightSuffix.value = pickFormValue(fd, 'right_suffix', 'rightSuffix') ?? '_right';
    leftSuffix.value = String(leftSuffix.value);
    rightSuffix.value = String(rightSuffix.value);
  }
  const topRenames = pickFormValue(fd, 'manual_renames', 'manualRenames');
  if (topRenames && typeof topRenames === 'object' && !Array.isArray(topRenames)) {
    manualRenames.value = { ...topRenames };
  }
  keepAllColumns.value = normalizeBool(
    pickFormValue(fd, 'keep_all_columns', 'keepAllColumns'),
    true,
  );
  const outputCols = pickFormValue(fd, 'output_columns', 'outputColumns');
  selectedOutputColumns.value = Array.isArray(outputCols)
    ? outputCols.filter((c) => typeof c === 'string')
    : [];
  allowManyToMany.value = normalizeBool(
    pickFormValue(fd, 'allow_many_to_many', 'allowManyToMany'),
    true,
  );
  leftSourceHtmlId.value = pickFormValue(
    fd,
    'left_source_html_id',
    'leftSourceHtmlId',
    'left_source_id',
  );
  rightSourceHtmlId.value = pickFormValue(
    fd,
    'right_source_html_id',
    'rightSourceHtmlId',
    'right_source_id',
  );
  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows != null) {
    previewMaxRows.value = previewRows;
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

function buildManualRenames() {
  const renames = {};
  conflictingNonKeyColumns.value.forEach((col) => {
    const v = manualRenames.value[col];
    if (v != null && String(v).trim()) renames[col] = String(v).trim();
  });
  return renames;
}

function buildFormPayload() {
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
    how: joinType.value,
    join_keys: { left: leftKeys, right: rightKeys },
    conflict_resolution: conflictResolution.value,
    suffixes: [leftSuffix.value, rightSuffix.value],
    keep_all_columns: keepAllColumns.value,
    output_columns: keepAllColumns.value
      ? null
      : [...selectedOutputColumns.value],
    left_source_html_id: leftSourceNode.value?.html_id ?? null,
    right_source_html_id: rightSourceNode.value?.html_id ?? null,
    left_node_item_id: leftSourceNode.value?.id ?? null,
    right_node_item_id: rightSourceNode.value?.id ?? null,
    allow_many_to_many: allowManyToMany.value,
  };

  if (conflictResolution.value === 'manual') {
    payload.manual_renames = buildManualRenames();
  }

  return payload;
}

async function renderResultTablePreview() {
  await nextTick();
  await nextTick();
  const preview = resultTablePreviewRef.value;
  if (!preview?.hasTablePreview) return;
  if (preview.expanded === false) {
    preview.expanded = true;
  }
  await preview.renderPlot();
}

watch(
  () => hasResultTable.value,
  (visible) => {
    if (visible) void renderResultTablePreview();
  },
);

async function handleApply() {
  if (!canApply.value) return;

  const card = primaryCardinality.value;
  if (card && !cardinalityIsStale.value && isRiskyCardinality(card)) {
    const proceed = await confirmRiskyJoin(card);
    if (!proceed) return;
  }

  applying.value = true;
  try {
    nodeItem.value.formData = {
      ...buildFormPayload(),
      preview_max_rows: normalizePreviewRows(previewMaxRows.value),
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderResultTablePreview();
    $q.notify({
      type: 'positive',
      message: 'Join applied successfully',
    });
  } catch (err) {
    const msg = extractErrorMessage(err) || 'Failed to apply join';
    $q.notify({ type: 'negative', message: msg });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    resetMergeForm();
  },
  buildFormPayload: () => ({
    node_item_id: nodeItem.value.id,
    how: 'inner',
    join_keys: { left: [], right: [] },
    conflict_resolution: 'suffix',
    suffixes: ['_left', '_right'],
    keep_all_columns: true,
    output_columns: null,
    left_source_html_id: null,
    right_source_html_id: null,
    left_node_item_id: null,
    right_node_item_id: null,
    allow_many_to_many: true,
  }),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.merge-waiting {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 0 0 auto;
}

.merge-waiting__callout.editor-node-empty {
  flex: 0 0 auto;
  min-height: auto;
}

.merge-waiting__preview {
  flex: 0 0 auto;
}

.merge-keys-list :deep(.q-item) {
  padding-top: 10px;
  padding-bottom: 10px;
}

.merge-diagnostics,
.merge-cardinality,
.merge-warnings,
.merge-join-condition-card {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.merge-cardinality--stale {
  opacity: 0.72;
}

.merge-side-stats {
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(15, 23, 42, 0.45);
}

.merge-explosion-high {
  color: #f87171;
  font-weight: 600;
}

.merge-warnings-list :deep(.q-item) {
  align-items: flex-start;
}

.merge-join-condition__pair {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 6px 8px;
  margin-bottom: 4px;
  border-radius: 4px;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.merge-join-condition__col {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  word-break: break-all;
}

.merge-join-condition__arrow {
  margin: 2px 0;
}

.merge-match-stats {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.merge-match-stat {
  padding: 4px 0;
}

.merge-field-trail-icon {
  color: rgba(148, 163, 184, 0.9);
  flex-shrink: 0;
}

.merge-section-heading {
  min-width: 0;
}

.merge-option-list :deep(.q-item) {
  min-height: 36px;
  padding-left: 0;
}

.merge-result-preview {
  flex: 0 0 auto;
  min-width: 0;
}

.merge-result-preview :deep(.plotly-table-preview) {
  width: 100%;
}

.merge-result-preview :deep(.plotly-table-plot-host) {
  min-height: 120px;
  width: 100%;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}
</style>
