<template>
  <div class="editor-node-panel fuzzy-join-node-container">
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
        Connect <strong>two</strong> upstream tabular nodes to this node’s left port
        (Read CSV/Excel/JSON, Filter, Cleaning, Merge, Schema Editor, or similar).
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
          <span class="text-subtitle2 text-weight-medium">Primary dataset (connected)</span>
        </div>
        <div
          v-if="leftSourceNode.response_data?.html_table"
          class="table-container fuzzy-preview-table"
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
        class="fuzzy-join-banner q-mb-md q-pa-sm"
      >
        <div class="text-subtitle2 text-weight-medium q-mb-xs">
          Extra inputs detected ({{ incomingCount }})
        </div>
        <div class="text-caption text-grey-5">
          Fuzzy Join uses the <strong>first two</strong> connections only (primary + lookup).
          Disconnect extras or reorder connections if needed.
        </div>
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
              <span class="text-subtitle2 text-weight-medium">Primary (left)</span>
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
              class="table-container fuzzy-preview-table"
            >
              <div v-html="sanitizedLeftTable" />
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the primary upstream node for a preview.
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
              <span class="text-subtitle2 text-weight-medium">Lookup (right)</span>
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
              class="table-container fuzzy-preview-table"
            >
              <div v-html="sanitizedRightTable" />
            </div>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the lookup upstream node for a preview.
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

      <q-card
        flat
        bordered
        dark
        class="fuzzy-section-card q-pa-sm q-mb-md"
      >
        <div class="text-subtitle2 text-weight-medium q-mb-sm">
          Source assignment
        </div>
        <q-option-group
          v-model="sourceSelectionMode"
          :options="sourceSelectionModeOptions"
          type="radio"
          color="primary"
          dark
          dense
          class="q-mb-sm"
        />
        <div
          v-if="sourceSelectionMode === 'manual'"
          class="row q-col-gutter-sm"
        >
          <div class="col-12 col-md-6">
            <q-select
              v-model="primarySourceHtmlId"
              :options="connectedSourceOptions"
              label="Primary dataset"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
            />
          </div>
          <div class="col-12 col-md-6">
            <q-select
              v-model="lookupSourceHtmlId"
              :options="connectedSourceOptions"
              label="Lookup dataset"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
            />
          </div>
        </div>
        <div
          v-else
          class="text-caption text-grey-5"
        >
          Auto mode uses the first two connections (by connection id) as primary, then lookup.
        </div>
      </q-card>

      <div class="row q-mb-sm">
        <q-btn
          flat
          dense
          color="primary"
          icon="swap_horiz"
          label="Swap primary ↔ lookup"
          @click="swapSides"
        />
        <q-btn
          flat
          dense
          color="secondary"
          icon="auto_fix_high"
          class="q-ml-sm"
          label="Auto-detect match columns"
          :disable="!canAutoDetect"
          @click="autoDetectMatchColumns"
        />
      </div>

      <div class="column q-gutter-md">
        <!-- Dataset metadata -->
        <q-card
          flat
          bordered
          dark
          class="fuzzy-section-card q-pa-sm"
        >
          <div class="text-subtitle2 text-weight-medium row items-center q-mb-sm">
            <q-icon
              name="dataset"
              size="sm"
              class="q-mr-xs"
            />
            Dataset metadata
          </div>
          <div class="row q-col-gutter-md">
            <div class="col-12 col-md-6">
              <q-input
                v-model="leftDatasetMeta.name"
                label="Primary dataset name"
                dense
                filled
                dark
                hint="Label for match_source / debugging."
              />
              <q-slider
                v-model="leftDatasetMeta.weight"
                :min="0"
                :max="2"
                :step="0.1"
                label
                label-always
                color="primary"
                class="q-mt-md"
              >
                <template #label="{ value }">
                  Weight {{ value.toFixed(1) }}
                </template>
              </q-slider>
              <q-toggle
                v-model="leftDatasetMeta.pre_cleaned"
                label="Pre-cleaned (skip most preprocessing)"
                color="primary"
                dark
                dense
              />
            </div>
            <div class="col-12 col-md-6">
              <q-input
                v-model="rightDatasetMeta.name"
                label="Lookup dataset name"
                dense
                filled
                dark
              />
              <q-slider
                v-model="rightDatasetMeta.weight"
                :min="0"
                :max="2"
                :step="0.1"
                label
                label-always
                color="secondary"
                class="q-mt-md"
              >
                <template #label="{ value }">
                  Weight {{ value.toFixed(1) }}
                </template>
              </q-slider>
              <q-toggle
                v-model="rightDatasetMeta.pre_cleaned"
                label="Pre-cleaned (skip most preprocessing)"
                color="secondary"
                dark
                dense
              />
            </div>
          </div>
        </q-card>

        <!-- Match columns -->
        <div>
          <div class="text-subtitle2 text-weight-medium row items-center q-mb-xs">
            <q-icon
              name="vpn_key"
              size="sm"
              class="q-mr-xs"
            />
            Match columns
          </div>
          <div class="text-caption text-grey-5 q-mb-sm">
            One or more text columns per side. Backend concatenates via
            <code>key_join</code> (space_concat) before <code>process.extract</code>.
          </div>
          <div class="row q-col-gutter-sm">
            <div class="col-12 col-md-6">
              <q-select
                v-model="leftMatchColumns"
                :options="leftColumnOptions"
                label="Primary match columns"
                multiple
                use-chips
                emit-value
                map-options
                dense
                filled
                dark
              />
            </div>
            <div class="col-12 col-md-6">
              <q-select
                v-model="rightMatchColumns"
                :options="rightColumnOptions"
                label="Lookup match columns"
                multiple
                use-chips
                emit-value
                map-options
                dense
                filled
                dark
              />
            </div>
          </div>
        </div>

        <q-separator dark />

        <!-- Scorer & threshold -->
        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-6">
            <q-select
              v-model="scorer"
              :options="scorerOptions"
              label="Similarity algorithm (RapidFuzz)"
              emit-value
              map-options
              dense
              filled
              dark
            >
              <template #prepend>
                <q-icon name="psychology" />
              </template>
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section>
                    <q-item-label>{{ scope.opt.label }}</q-item-label>
                    <q-item-label caption>
                      {{ scope.opt.hint }}
                    </q-item-label>
                  </q-item-section>
                  <q-item-section
                    v-if="scope.opt.recommended"
                    side
                  >
                    <q-badge color="primary">
                      recommended
                    </q-badge>
                  </q-item-section>
                </q-item>
              </template>
            </q-select>
          </div>
          <div class="col-12 col-md-6">
            <q-input
              v-model.number="matchingThreshold"
              type="number"
              label="Matching threshold (%)"
              dense
              filled
              dark
              :min="0"
              :max="100"
              hint="Minimum RapidFuzz score to accept a match (default 80)."
            />
            <q-slider
              v-model="matchingThreshold"
              :min="0"
              :max="100"
              :step="1"
              label
              color="primary"
              dark
              class="q-mt-sm"
            />
            <q-input
              v-model.number="minAcceptableScore"
              type="number"
              label="Minimum acceptable score"
              dense
              filled
              dark
              :min="0"
              :max="100"
              hint="Independent floor applied by backend after scoring."
              class="q-mt-sm"
            />
          </div>
        </div>

        <div class="row q-col-gutter-md items-center">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="maxMatchesPerRow"
              :options="maxMatchesOptions"
              label="Max matches per primary row"
              emit-value
              map-options
              dense
              filled
              dark
            />
          </div>
          <div class="col-12 col-sm-6">
            <q-toggle
              v-model="useRapidfuzzProcessor"
              label="Use RapidFuzz default_process (utils.default_process)"
              color="primary"
              dark
              dense
            />
          </div>
        </div>

        <!-- Preprocessing -->
        <q-expansion-item
          v-model="preprocessingOpen"
          dense
          dark
          icon="cleaning_services"
          label="Preprocessing"
          caption="Applied before scoring unless dataset is pre-cleaned."
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-option-group
              v-model="preprocessingMode"
              :options="preprocessingModeOptions"
              type="radio"
              color="primary"
              dark
              dense
              class="q-mb-md"
            />
            <div class="row q-col-gutter-sm">
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.lowercase"
                  :disable="preprocessingMode !== 'custom'"
                  label="Lowercase"
                  dark
                  dense
                />
              </div>
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.trim"
                  :disable="preprocessingMode !== 'custom'"
                  label="Trim whitespace"
                  dark
                  dense
                />
              </div>
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.remove_punctuation"
                  :disable="preprocessingMode !== 'custom'"
                  label="Remove punctuation"
                  dark
                  dense
                />
              </div>
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.remove_stopwords"
                  :disable="preprocessingMode !== 'custom'"
                  label="Remove stopwords"
                  dark
                  dense
                />
              </div>
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.unicode_normalize"
                  :disable="preprocessingMode !== 'custom'"
                  label="Unicode normalization (NFKC)"
                  dark
                  dense
                />
              </div>
              <div class="col-6 col-md-4">
                <q-toggle
                  v-model="preprocessing.transliterate"
                  :disable="preprocessingMode !== 'custom'"
                  label="Transliteration (ASCII fold)"
                  dark
                  dense
                />
              </div>
            </div>
            <q-input
              v-if="preprocessing.remove_stopwords || preprocessingMode === 'aggressive'"
              v-model="stopwordsText"
              label="Stopwords (comma-separated)"
              dense
              filled
              dark
              class="q-mt-sm"
              hint="e.g. FC, United, The — used when stopword removal is on."
            />
          </q-card>
        </q-expansion-item>

        <!-- Conflict resolution -->
        <q-expansion-item
          v-model="conflictOpen"
          dense
          dark
          icon="gavel"
          label="Conflict resolution"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-option-group
              v-model="conflictStrategy"
              :options="conflictStrategyOptions"
              type="radio"
              color="primary"
              dark
              dense
            />
            <q-input
              v-if="conflictStrategy === 'score_gap'"
              v-model.number="minScoreGap"
              type="number"
              label="Minimum score gap vs runner-up"
              dense
              filled
              dark
              class="q-mt-sm"
              :min="0"
              :max="100"
            />
            <q-select
              v-if="conflictStrategy === 'score_gap'"
              v-model="scoreGapType"
              :options="scoreGapTypeOptions"
              label="Score gap type"
              emit-value
              map-options
              dense
              filled
              dark
              class="q-mt-sm"
              hint="absolute = points; relative = % of winner score."
            />
            <q-toggle
              v-model="useDatasetWeightTiebreak"
              label="Tie-break using dataset weight when scores are equal"
              color="primary"
              dark
              dense
              class="q-mt-sm"
            />
          </q-card>
        </q-expansion-item>

        <!-- Output & unmatched -->
        <q-expansion-item
          v-model="outputOpen"
          dense
          dark
          icon="output"
          label="Output & unmatched rows"
          default-opened
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-select
              v-model="outputMode"
              :options="outputModeOptions"
              label="Output mode"
              emit-value
              map-options
              dense
              filled
              dark
            />
            <q-option-group
              v-model="unmatchedHandling"
              :options="unmatchedHandlingOptions"
              type="radio"
              color="primary"
              dark
              dense
              class="q-mt-md"
            />
            <div class="text-subtitle2 text-weight-medium q-mt-md q-mb-xs">
              Score columns in output
            </div>
            <div class="row q-col-gutter-sm">
              <div class="col-auto">
                <q-toggle
                  v-model="outputColumns.include_match_score"
                  label="match_score"
                  dark
                  dense
                />
              </div>
              <div class="col-auto">
                <q-toggle
                  v-model="outputColumns.include_match_method"
                  label="match_method"
                  dark
                  dense
                />
              </div>
              <div class="col-auto">
                <q-toggle
                  v-model="outputColumns.include_matched_source_df"
                  label="matched_source_df"
                  dark
                  dense
                />
              </div>
            </div>
            <q-input
              v-model="outputColumns.match_column_prefix"
              label="Matched value column prefix"
              dense
              filled
              dark
              class="q-mt-sm"
              hint="e.g. matched_ → matched_team_name"
            />
          </q-card>
        </q-expansion-item>

        <!-- Performance -->
        <q-expansion-item
          v-model="performanceOpen"
          dense
          dark
          icon="speed"
          label="Performance (blocking)"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-toggle
              v-model="blocking.enabled"
              label="Enable blocking (reduce O(n²) comparisons)"
              color="primary"
              dark
              dense
            />
            <template v-if="blocking.enabled">
              <q-select
                v-model="blocking.strategy"
                :options="blockingStrategyOptions"
                label="Blocking strategy"
                emit-value
                map-options
                dense
                filled
                dark
                class="q-mt-sm"
              />
              <q-select
                v-model="blocking.key_normalization"
                :options="blockingKeyNormalizationOptions"
                label="Blocking key normalization"
                emit-value
                map-options
                dense
                filled
                dark
                class="q-mt-sm"
              />
              <q-input
                v-if="blocking.strategy === 'length_bucket'"
                v-model.number="blocking.length_bucket_size"
                type="number"
                label="Length bucket size"
                dense
                filled
                dark
                class="q-mt-sm"
                :min="1"
                :max="20"
              />
            </template>
            <q-input
              v-model.number="maxCandidatePairs"
              type="number"
              label="Max candidate pairs"
              dense
              filled
              dark
              class="q-mt-sm"
              :min="1000"
              hint="Backend aborts if primary × lookup exceeds this cap."
            />
            <q-toggle
              v-model="cacheNormalizedStrings"
              label="Cache normalized strings"
              color="primary"
              dark
              dense
              class="q-mt-sm"
            />
          </q-card>
        </q-expansion-item>

        <!-- Diagnostics -->
        <q-card
          v-if="diagnostics.length"
          flat
          bordered
          dark
          class="fuzzy-diagnostics q-pa-sm"
        >
          <div class="text-subtitle2 text-weight-medium q-mb-xs">
            Matching diagnostics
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
          class="fuzzy-dry-run q-pa-sm"
        >
          <div class="text-subtitle2 text-weight-medium q-mb-xs">
            Dry-run summary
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
            label="Apply fuzzy join"
            icon="join_full"
            dense
            unelevated
            :disable="!canApply"
            :loading="applying"
            @click="handleApply"
          />
        </div>
      </div>

      <!-- Results -->
      <template v-if="hasAnyResult">
        <q-tabs
          v-model="resultTab"
          dense
          dark
          class="q-mt-lg"
          active-color="primary"
          indicator-color="primary"
        >
          <q-tab
            name="matched"
            label="Matched"
            icon="check_circle"
          />
          <q-tab
            v-if="showUnmatchedTab"
            name="unmatched"
            label="Unmatched"
            icon="highlight_off"
          />
          <q-tab
            v-if="showDebugTab"
            name="debug"
            label="Match table"
            icon="grid_on"
          />
        </q-tabs>
        <q-tab-panels
          v-model="resultTab"
          dark
          animated
          class="bg-transparent"
        >
          <q-tab-panel
            name="matched"
            class="q-pa-none q-pt-sm"
          >
            <div
              v-if="matchedResultHtml"
              class="table-container"
            >
              <div v-html="matchedResultHtml" />
            </div>
            <div
              v-else
              class="editor-node-placeholder"
            >
              <div class="text-body2">
                No matched preview yet — run the workflow after applying.
              </div>
            </div>
          </q-tab-panel>
          <q-tab-panel
            v-if="showUnmatchedTab"
            name="unmatched"
            class="q-pa-none q-pt-sm"
          >
            <div
              v-if="unmatchedResultHtml"
              class="table-container"
            >
              <div v-html="unmatchedResultHtml" />
            </div>
          </q-tab-panel>
          <q-tab-panel
            v-if="showDebugTab"
            name="debug"
            class="q-pa-none q-pt-sm"
          >
            <div
              v-if="debugResultHtml"
              class="table-container"
            >
              <div v-html="debugResultHtml" />
            </div>
          </q-tab-panel>
        </q-tab-panels>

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
            <q-item v-if="matchStatsSummary">
              <q-item-section>
                <q-item-label caption>Match summary</q-item-label>
                <q-item-label class="text-caption">
                  {{ matchStatsSummary }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
        </div>
      </template>

      <div
        v-else-if="!applying"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="join_full"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply fuzzy join to preview matched rows here.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, reactive,
} from 'vue';
import { useQuasar } from 'quasar';
import DOMPurify from 'dompurify';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'FuzzyJoinNodePanel' });

/** Backend reads this version when interpreting formData. */
const FORM_CONTRACT_VERSION = 1;
const DEFAULT_MATCHING_THRESHOLD = 80;
const DEFAULT_MAX_CANDIDATE_PAIRS = 1_000_000;

/** RapidFuzz fuzz scorers — backend maps method → rapidfuzz.fuzz.<method> */
const SCORERS = [
  {
    label: 'token_set_ratio',
    value: 'token_set_ratio',
    hint: 'Best for messy team/entity names with extra tokens.',
    recommended: true,
  },
  {
    label: 'WRatio',
    value: 'WRatio',
    hint: 'Weighted composite — strong all-around default.',
  },
  {
    label: 'token_sort_ratio',
    value: 'token_sort_ratio',
    hint: 'Order-independent token comparison.',
  },
  {
    label: 'partial_ratio',
    value: 'partial_ratio',
    hint: 'Substring / partial match friendly.',
  },
  {
    label: 'ratio',
    value: 'ratio',
    hint: 'Full-string Levenshtein ratio.',
  },
];

const SOURCE_SELECTION_MODES = [
  { label: 'Auto — first two connections (by id)', value: 'auto' },
  { label: 'Manual — pick primary and lookup', value: 'manual' },
];

const SCORE_GAP_TYPES = [
  { label: 'Absolute (points)', value: 'absolute' },
  { label: 'Relative (% of winner)', value: 'relative' },
];

const BLOCKING_KEY_NORMALIZATION = [
  { label: 'Lowercase', value: 'lowercase' },
  { label: 'ASCII fold', value: 'ascii' },
];

const PREPROCESSING_MODES = [
  { label: 'Strict — minimal cleaning (trim only)', value: 'strict' },
  { label: 'Default — lowercase, trim, strip punctuation', value: 'default' },
  { label: 'Aggressive — heavy normalization + stopwords', value: 'aggressive' },
  { label: 'Custom — manual toggles below', value: 'custom' },
];

const OUTPUT_MODES = [
  { label: 'Enriched — primary rows + match columns', value: 'enriched' },
  { label: 'Join — SQL-like merged dataset', value: 'join' },
  { label: 'Match table — full candidate matrix (debug)', value: 'match_table' },
];

const UNMATCHED_HANDLING = [
  { label: 'Keep unmatched rows (default)', value: 'keep' },
  { label: 'Drop unmatched rows', value: 'drop' },
  { label: 'Separate unmatched output port', value: 'separate_port' },
];

const CONFLICT_STRATEGIES = [
  { label: 'Highest score wins', value: 'highest_score' },
  { label: 'Score gap — winner must beat runner-up', value: 'score_gap' },
];

const BLOCKING_STRATEGIES = [
  { label: 'First letter grouping', value: 'first_letter' },
  { label: 'Length bucketing', value: 'length_bucket' },
];

const DEFAULT_STOPWORDS = ['fc', 'united', 'the', 'club', 'city'];

const COLUMN_MATCH_THRESHOLD = 5;

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const scorer = ref('token_set_ratio');
const matchingThreshold = ref(DEFAULT_MATCHING_THRESHOLD);
const minAcceptableScore = ref(0);
const maxCandidatePairs = ref(DEFAULT_MAX_CANDIDATE_PAIRS);
const maxMatchesPerRow = ref(1);
const useRapidfuzzProcessor = ref(false);

const leftMatchColumns = ref([]);
const rightMatchColumns = ref([]);

const leftDatasetMeta = reactive({
  name: 'primary',
  weight: 1,
  pre_cleaned: false,
});
const rightDatasetMeta = reactive({
  name: 'lookup',
  weight: 1,
  pre_cleaned: false,
});

const preprocessingMode = ref('default');
const preprocessing = reactive({
  lowercase: true,
  trim: true,
  remove_punctuation: true,
  remove_stopwords: false,
  unicode_normalize: false,
  transliterate: false,
});
const stopwordsText = ref(DEFAULT_STOPWORDS.join(', '));

const conflictStrategy = ref('highest_score');
const minScoreGap = ref(5);
const scoreGapType = ref('absolute');
const useDatasetWeightTiebreak = ref(false);
const sourceSelectionMode = ref('auto');

const outputMode = ref('enriched');
const unmatchedHandling = ref('keep');
const outputColumns = reactive({
  include_match_score: true,
  include_match_method: true,
  include_matched_source_df: true,
  match_column_prefix: 'matched_',
});

const blocking = reactive({
  enabled: false,
  strategy: 'first_letter',
  length_bucket_size: 3,
  key_normalization: 'lowercase',
});
const cacheNormalizedStrings = ref(true);

const preprocessingOpen = ref(false);
const conflictOpen = ref(false);
const outputOpen = ref(true);
const performanceOpen = ref(false);

const applying = ref(false);
const dryRunning = ref(false);
const dryRunVisible = ref(false);
const resultTab = ref('matched');

const primarySourceHtmlId = ref(null);
const lookupSourceHtmlId = ref(null);

const scorerOptions = SCORERS;
const sourceSelectionModeOptions = SOURCE_SELECTION_MODES;
const scoreGapTypeOptions = SCORE_GAP_TYPES;
const blockingKeyNormalizationOptions = BLOCKING_KEY_NORMALIZATION;
const preprocessingModeOptions = PREPROCESSING_MODES;
const outputModeOptions = OUTPUT_MODES;
const unmatchedHandlingOptions = UNMATCHED_HANDLING;
const conflictStrategyOptions = CONFLICT_STRATEGIES;
const blockingStrategyOptions = BLOCKING_STRATEGIES;

const maxMatchesOptions = [
  { label: '1 — best match only', value: 1 },
  { label: '3', value: 3 },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
];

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

const connectedSourceOptions = computed(() => orderedSourceNodes.value.map((n) => ({
  label: n.name || n.html_id,
  value: n.html_id,
})));

const primarySourceNode = computed(() => {
  if (sourceSelectionMode.value === 'manual' && primarySourceHtmlId.value) {
    return nodeByHtmlId(primarySourceHtmlId.value);
  }
  return orderedSourceNodes.value[0] ?? null;
});

const lookupSourceNode = computed(() => {
  if (sourceSelectionMode.value === 'manual' && lookupSourceHtmlId.value) {
    return nodeByHtmlId(lookupSourceHtmlId.value);
  }
  return orderedSourceNodes.value[1] ?? null;
});

/** @deprecated template alias — primary dataset */
const leftSourceNode = primarySourceNode;
/** @deprecated template alias — lookup dataset */
const rightSourceNode = lookupSourceNode;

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

const leftColumnOptions = computed(() => buildColumnOptions(
  leftColumns.value,
  leftMatchColumns.value,
));

const rightColumnOptions = computed(() => buildColumnOptions(
  rightColumns.value,
  rightMatchColumns.value,
));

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

const resolvedLeftMatchColumns = computed(() => leftMatchColumns.value
  .map((c) => (typeof c === 'string' ? c.trim() : ''))
  .filter(Boolean));

const resolvedRightMatchColumns = computed(() => rightMatchColumns.value
  .map((c) => (typeof c === 'string' ? c.trim() : ''))
  .filter(Boolean));

const canAutoDetect = computed(
  () => leftColumns.value.length > 0 && rightColumns.value.length > 0,
);

const canApply = computed(() => incomingCount.value >= 2
  && resolvedLeftMatchColumns.value.length > 0
  && resolvedRightMatchColumns.value.length > 0
  && primarySourceNode.value
  && lookupSourceNode.value
  && primarySourceNode.value?.html_id !== lookupSourceNode.value?.html_id);

const canDryRun = computed(() => incomingCount.value >= 2
  && primarySourceNode.value
  && lookupSourceNode.value
  && resolvedLeftMatchColumns.value.length > 0
  && resolvedRightMatchColumns.value.length > 0);

const matchStatsSummary = computed(() => {
  const ms = nodeItem.value?.response_data?.match_stats;
  if (!ms || typeof ms !== 'object') return '';
  const parts = [];
  if (ms.matched_rows != null) parts.push(`${ms.matched_rows} matched`);
  if (ms.unmatched_rows != null) parts.push(`${ms.unmatched_rows} unmatched`);
  if (ms.avg_score != null) parts.push(`avg score ${Number(ms.avg_score).toFixed(1)}%`);
  return parts.join(' · ');
});

const matchedResultHtml = computed(() => {
  const rd = nodeItem.value?.response_data;
  const html = rd?.matched_html_table ?? rd?.html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

const unmatchedResultHtml = computed(() => {
  const html = nodeItem.value?.response_data?.unmatched_html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

const debugResultHtml = computed(() => {
  const html = nodeItem.value?.response_data?.debug_matches_html_table
    ?? nodeItem.value?.response_data?.match_table_html_table;
  return html ? DOMPurify.sanitize(html) : '';
});

const showUnmatchedTab = computed(() => unmatchedHandling.value === 'separate_port'
  || Boolean(unmatchedResultHtml.value));

const showDebugTab = computed(() => outputMode.value === 'match_table'
  || Boolean(debugResultHtml.value));

const hasAnyResult = computed(() => Boolean(
  matchedResultHtml.value || unmatchedResultHtml.value || debugResultHtml.value,
));

const diagnostics = computed(() => {
  const items = [];
  const lr = leftSourceNode.value?.response_data?.stats?.rows;
  const rr = rightSourceNode.value?.response_data?.stats?.rows;

  if (incomingCount.value > 2) {
    items.push({
      icon: 'warning',
      color: 'warning',
      message: `Only the first two of ${incomingCount.value} connections are used.`,
    });
  }
  if (resolvedLeftMatchColumns.value.length === 0) {
    items.push({
      icon: 'warning',
      color: 'warning',
      message: 'Select at least one primary match column.',
    });
  }
  if (resolvedRightMatchColumns.value.length === 0) {
    items.push({
      icon: 'warning',
      color: 'warning',
      message: 'Select at least one lookup match column.',
    });
  }
  if (sourceSelectionMode.value === 'manual'
    && primarySourceHtmlId.value
    && primarySourceHtmlId.value === lookupSourceHtmlId.value) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Primary and lookup must be different datasets.',
    });
  }
  if (lr === 0) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Primary dataset reports zero rows.',
    });
  }
  if (rr === 0) {
    items.push({
      icon: 'error',
      color: 'negative',
      message: 'Lookup dataset reports zero rows.',
    });
  }
  if (lr > 0 && rr > 0 && !blocking.enabled) {
    const comparisons = lr * rr;
    if (comparisons > 500_000) {
      items.push({
        icon: 'warning',
        color: 'orange',
        message: `~${comparisons.toLocaleString()} comparisons — enable blocking for large datasets.`,
      });
    }
  }
  if (scorer.value === 'token_set_ratio') {
    items.push({
      icon: 'info',
      color: 'info',
      message: 'token_set_ratio is recommended for messy entity/team names.',
    });
  }
  return items;
});

const dryRunPreview = computed(() => {
  if (!canDryRun.value) return null;
  const lr = Number(leftSourceNode.value?.response_data?.stats?.rows) || 0;
  const rr = Number(rightSourceNode.value?.response_data?.stats?.rows) || 0;
  const lines = [];
  lines.push({
    icon: 'psychology',
    color: 'primary',
    message: `Scorer: ${scorer.value} · matching threshold ${matchingThreshold.value}% · min score ${minAcceptableScore.value}% · max ${maxMatchesPerRow.value} match(es)/row (scores below threshold excluded).`,
  });
  if (conflictStrategy.value === 'score_gap') {
    lines.push({
      icon: 'gavel',
      color: 'info',
      message: `Score gap: ${minScoreGap.value} (${scoreGapType.value}) — winner must lead runner-up.`,
    });
  }
  lines.push({
    icon: 'vpn_key',
    color: 'info',
    message: `Keys: [${resolvedLeftMatchColumns.value.join(', ')}] ↔ [${resolvedRightMatchColumns.value.join(', ')}].`,
  });
  lines.push({
    icon: 'output',
    color: 'info',
    message: `Output: ${outputMode.value} · unmatched: ${unmatchedHandling.value}.`,
  });
  if (blocking.enabled) {
    lines.push({
      icon: 'speed',
      color: 'positive',
      message: `Blocking: ${blocking.strategy}${blocking.strategy === 'length_bucket' ? ` (bucket ${blocking.length_bucket_size})` : ''}.`,
    });
  } else {
    lines.push({
      icon: 'table_rows',
      color: 'grey',
      message: `Up to ${(lr * rr).toLocaleString()} candidate pairs (primary ${lr.toLocaleString()} × lookup ${rr.toLocaleString()}).`,
    });
  }
  lines.push({
    icon: 'memory',
    color: 'grey',
    message: 'Payload uses node IDs only — backend loads DataFrames and runs RapidFuzz.',
  });
  return { lines };
});

function parseStopwords(text) {
  return String(text ?? '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function effectivePreprocessing() {
  const mode = preprocessingMode.value;
  if (mode === 'strict') {
    return {
      mode,
      lowercase: false,
      trim: true,
      remove_punctuation: false,
      remove_stopwords: false,
      unicode_normalize: false,
      transliterate: false,
    };
  }
  if (mode === 'default') {
    return {
      mode,
      lowercase: true,
      trim: true,
      remove_punctuation: true,
      remove_stopwords: false,
      unicode_normalize: false,
      transliterate: false,
    };
  }
  if (mode === 'aggressive') {
    return {
      mode,
      lowercase: true,
      trim: true,
      remove_punctuation: true,
      remove_stopwords: true,
      unicode_normalize: true,
      transliterate: true,
    };
  }
  return {
    mode: 'custom',
    lowercase: preprocessing.lowercase,
    trim: preprocessing.trim,
    remove_punctuation: preprocessing.remove_punctuation,
    remove_stopwords: preprocessing.remove_stopwords,
    unicode_normalize: preprocessing.unicode_normalize,
    transliterate: preprocessing.transliterate,
  };
}

function swapSides() {
  sourceSelectionMode.value = 'manual';
  const pHtml = primarySourceHtmlId.value ?? primarySourceNode.value?.html_id;
  const lHtml = lookupSourceHtmlId.value ?? lookupSourceNode.value?.html_id;
  primarySourceHtmlId.value = lHtml;
  lookupSourceHtmlId.value = pHtml;
  const tmpCols = [...leftMatchColumns.value];
  leftMatchColumns.value = [...rightMatchColumns.value];
  rightMatchColumns.value = tmpCols;
  const pn = leftDatasetMeta.name;
  const pw = leftDatasetMeta.weight;
  const pp = leftDatasetMeta.pre_cleaned;
  leftDatasetMeta.name = rightDatasetMeta.name;
  leftDatasetMeta.weight = rightDatasetMeta.weight;
  leftDatasetMeta.pre_cleaned = rightDatasetMeta.pre_cleaned;
  rightDatasetMeta.name = pn;
  rightDatasetMeta.weight = pw;
  rightDatasetMeta.pre_cleaned = pp;
}

function scoreColumnMatch(leftCol, rightCol) {
  let score = 0;
  const a = leftCol;
  const b = rightCol;
  if (a === b) score += 10;
  if (a.toLowerCase() === b.toLowerCase()) score += 8;
  const na = a.replace(/[_\s-]/g, '').toLowerCase();
  const nb = b.replace(/[_\s-]/g, '').toLowerCase();
  if (na === nb) score += 6;
  const textHints = ['name', 'team', 'title', 'label', 'entity', 'key'];
  textHints.forEach((hint) => {
    if (a.toLowerCase().includes(hint) && b.toLowerCase().includes(hint)) score += 3;
  });
  if (na.includes(nb) || nb.includes(na)) score += 2;
  return score;
}

function normalizeColName(col) {
  return String(col).replace(/[_\s-]/g, '').toLowerCase();
}

function autoDetectMatchColumns() {
  const left = leftColumns.value;
  const right = rightColumns.value;
  const candidates = [];
  const leftNorm = new Map(left.map((c) => [normalizeColName(c), c]));
  right.forEach((rc) => {
    const nr = normalizeColName(rc);
    if (leftNorm.has(nr)) {
      candidates.push({
        left: leftNorm.get(nr),
        right: rc,
        score: COLUMN_MATCH_THRESHOLD + 10,
      });
    }
  });
  left.forEach((lc) => {
    right.forEach((rc) => {
      if (normalizeColName(lc) === normalizeColName(rc)) return;
      const lenDiff = Math.abs(lc.length - rc.length);
      if (lenDiff > Math.max(lc.length, rc.length) * 0.6) return;
      const score = scoreColumnMatch(lc, rc);
      if (score >= COLUMN_MATCH_THRESHOLD) {
        candidates.push({ left: lc, right: rc, score });
      }
    });
  });
  candidates.sort((a, b) => b.score - a.score);
  const leftPicked = [];
  const rightPicked = new Set();
  candidates.forEach((c) => {
    if (rightPicked.has(c.right) || leftPicked.includes(c.left)) return;
    leftPicked.push(c.left);
    rightPicked.add(c.right);
  });
  if (leftPicked.length > 0) {
    leftMatchColumns.value = leftPicked;
    rightMatchColumns.value = [...rightPicked];
    $q.notify({
      type: 'positive',
      message: `Matched ${leftPicked.length} column pair(s) for fuzzy keys.`,
    });
    return;
  }
  $q.notify({
    type: 'warning',
    message: 'No confident column matches — select match columns manually.',
  });
}

function normalizeScorer(v) {
  const raw = typeof v === 'object' && v?.method ? v.method : v;
  if (raw === 'QRatio') return 'token_set_ratio';
  const allowed = new Set(SCORERS.map((o) => o.value));
  return allowed.has(raw) ? raw : 'token_set_ratio';
}

function buildScorerPayload() {
  return {
    method: scorer.value,
    engine: 'rapidfuzz.fuzz',
    extraction: 'process.extract',
  };
}

function buildPreprocessingPayload() {
  const profile = preprocessingMode.value;
  const payload = {
    preprocessing_profile: profile,
    stopwords: [],
  };
  if (profile === 'custom') {
    const eff = effectivePreprocessing();
    payload.custom = {
      lowercase: eff.lowercase,
      trim: eff.trim,
      remove_punctuation: eff.remove_punctuation,
      remove_stopwords: eff.remove_stopwords,
      unicode_normalize: eff.unicode_normalize,
      transliterate: eff.transliterate,
      stopwords: eff.remove_stopwords ? parseStopwords(stopwordsText.value) : [],
    };
  }
  return payload;
}

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    scorer.value = 'token_set_ratio';
    matchingThreshold.value = DEFAULT_MATCHING_THRESHOLD;
    minAcceptableScore.value = 0;
    maxMatchesPerRow.value = 1;
    maxCandidatePairs.value = DEFAULT_MAX_CANDIDATE_PAIRS;
    useRapidfuzzProcessor.value = false;
    leftMatchColumns.value = [];
    rightMatchColumns.value = [];
    Object.assign(leftDatasetMeta, { name: 'primary', weight: 1, pre_cleaned: false });
    Object.assign(rightDatasetMeta, { name: 'lookup', weight: 1, pre_cleaned: false });
    preprocessingMode.value = 'default';
    conflictStrategy.value = 'highest_score';
    minScoreGap.value = 5;
    scoreGapType.value = 'absolute';
    useDatasetWeightTiebreak.value = false;
    outputMode.value = 'enriched';
    unmatchedHandling.value = 'keep';
    sourceSelectionMode.value = 'auto';
    primarySourceHtmlId.value = null;
    lookupSourceHtmlId.value = null;
    return;
  }

  scorer.value = normalizeScorer(fd.scorer ?? fd.algorithm);
  matchingThreshold.value = Number(
    fd.matching_threshold ?? fd.similarity_threshold ?? fd.threshold ?? DEFAULT_MATCHING_THRESHOLD,
  );
  minAcceptableScore.value = Number(fd.min_acceptable_score ?? fd.min_score ?? 0);
  maxMatchesPerRow.value = Number(fd.max_matches_per_row ?? 1) || 1;
  maxCandidatePairs.value = Number(fd.max_candidate_pairs ?? DEFAULT_MAX_CANDIDATE_PAIRS);
  useRapidfuzzProcessor.value = Boolean(fd.use_rapidfuzz_processor);

  const mk = fd.match_keys;
  if (mk?.left && mk?.right) {
    leftMatchColumns.value = Array.isArray(mk.left) ? [...mk.left] : [mk.left];
    rightMatchColumns.value = Array.isArray(mk.right) ? [...mk.right] : [mk.right];
  }

  const dsPrimary = fd.datasets?.primary ?? fd.datasets?.left ?? {};
  const dsLookup = fd.datasets?.lookup ?? fd.datasets?.right ?? {};
  leftDatasetMeta.name = dsPrimary.name ?? 'primary';
  leftDatasetMeta.weight = Number(dsPrimary.weight ?? 1);
  leftDatasetMeta.pre_cleaned = Boolean(dsPrimary.pre_cleaned);
  rightDatasetMeta.name = dsLookup.name ?? 'lookup';
  rightDatasetMeta.weight = Number(dsLookup.weight ?? 1);
  rightDatasetMeta.pre_cleaned = Boolean(dsLookup.pre_cleaned);

  preprocessingMode.value = fd.preprocessing_profile
    ?? fd.preprocessing?.preprocessing_profile
    ?? fd.preprocessing_mode
    ?? 'default';
  const customPrep = fd.preprocessing?.custom ?? fd.preprocessing;
  if (preprocessingMode.value === 'custom' && customPrep) {
    preprocessing.lowercase = customPrep.lowercase !== false;
    preprocessing.trim = customPrep.trim !== false;
    preprocessing.remove_punctuation = customPrep.remove_punctuation !== false;
    preprocessing.remove_stopwords = Boolean(customPrep.remove_stopwords);
    preprocessing.unicode_normalize = Boolean(customPrep.unicode_normalize);
    preprocessing.transliterate = Boolean(customPrep.transliterate);
    if (Array.isArray(customPrep.stopwords)) {
      stopwordsText.value = customPrep.stopwords.join(', ');
    }
  }

  const cr = fd.conflict_resolution ?? {};
  conflictStrategy.value = cr.strategy ?? 'highest_score';
  minScoreGap.value = Number(cr.min_score_gap ?? 5);
  scoreGapType.value = cr.score_gap_type === 'relative' ? 'relative' : 'absolute';
  useDatasetWeightTiebreak.value = Boolean(cr.use_dataset_weight_tiebreak);

  const out = fd.output ?? {};
  outputMode.value = out.mode ?? fd.output_mode ?? 'enriched';
  unmatchedHandling.value = out.unmatched_handling ?? fd.unmatched_handling ?? 'keep';
  const oc = out.columns ?? fd.output_columns ?? {};
  outputColumns.include_match_score = oc.include_match_score !== false;
  outputColumns.include_match_method = oc.include_match_method !== false;
  outputColumns.include_matched_source_df = (
    oc.include_matched_source_df ?? oc.include_matched_source
  ) !== false;
  outputColumns.match_column_prefix = oc.match_column_prefix ?? 'matched_';

  const blk = fd.blocking ?? {};
  blocking.enabled = Boolean(blk.enabled);
  blocking.strategy = blk.strategy === 'length_bucket' ? 'length_bucket' : 'first_letter';
  blocking.length_bucket_size = Number(blk.length_bucket_size ?? 3) || 3;
  blocking.key_normalization = blk.key_normalization === 'ascii' ? 'ascii' : 'lowercase';
  cacheNormalizedStrings.value = fd.cache_normalized_strings !== false;

  sourceSelectionMode.value = fd.source_selection_mode === 'manual' ? 'manual' : 'auto';
  const primary = fd.primary ?? {};
  const lookup = fd.lookup ?? {};
  primarySourceHtmlId.value = primary.source_html_id
    ?? fd.primary_source_html_id
    ?? fd.left_source_html_id
    ?? null;
  lookupSourceHtmlId.value = lookup.source_html_id
    ?? fd.lookup_source_html_id
    ?? fd.right_source_html_id
    ?? null;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

watch(preprocessingMode, (mode) => {
  if (mode === 'custom') return;
  const eff = effectivePreprocessing();
  preprocessing.lowercase = eff.lowercase;
  preprocessing.trim = eff.trim;
  preprocessing.remove_punctuation = eff.remove_punctuation;
  preprocessing.remove_stopwords = eff.remove_stopwords;
  preprocessing.unicode_normalize = eff.unicode_normalize;
  preprocessing.transliterate = eff.transliterate;
});

function buildFormPayload({ dryRun = false } = {}) {
  const leftKeys = resolvedLeftMatchColumns.value;
  const rightKeys = resolvedRightMatchColumns.value;
  if (leftKeys.length === 0 || rightKeys.length === 0) {
    throw new Error('At least one match column is required on each side.');
  }
  const primaryNode = primarySourceNode.value;
  const lookupNode = lookupSourceNode.value;
  if (!primaryNode || !lookupNode) {
    throw new Error('Primary and lookup datasets must be connected.');
  }
  if (primaryNode.html_id === lookupNode.html_id) {
    throw new Error('Primary and lookup must be different datasets.');
  }

  const emitUnmatchedPort = unmatchedHandling.value === 'separate_port';
  const emitDebugPort = outputMode.value === 'match_table';

  return {
    contract_version: FORM_CONTRACT_VERSION,
    node_item_id: nodeItem.value.id,
    dry_run: dryRun,
    engine: 'rapidfuzz',
    engine_version: '3.x',
    source_selection_mode: sourceSelectionMode.value,

    primary: {
      node_item_id: primaryNode.id ?? null,
      source_html_id: primaryNode.html_id ?? null,
    },
    lookup: {
      node_item_id: lookupNode.id ?? null,
      source_html_id: lookupNode.html_id ?? null,
    },

    match_keys: { left: leftKeys, right: rightKeys },
    key_join: {
      strategy: 'space_concat',
      separator: ' ',
    },

    datasets: {
      primary: {
        name: String(leftDatasetMeta.name || 'primary').trim() || 'primary',
        weight: Number(leftDatasetMeta.weight) || 1,
        pre_cleaned: Boolean(leftDatasetMeta.pre_cleaned),
      },
      lookup: {
        name: String(rightDatasetMeta.name || 'lookup').trim() || 'lookup',
        weight: Number(rightDatasetMeta.weight) || 1,
        pre_cleaned: Boolean(rightDatasetMeta.pre_cleaned),
      },
    },

    scorer: buildScorerPayload(),
    matching_threshold: matchingThreshold.value,
    min_acceptable_score: minAcceptableScore.value,
    max_matches_per_row: maxMatchesPerRow.value,
    use_rapidfuzz_processor: useRapidfuzzProcessor.value,

    ...buildPreprocessingPayload(),

    scoring_model: {
      type: 'rapidfuzz_native',
      tiebreak: useDatasetWeightTiebreak.value
        ? 'dataset_weight'
        : 'score_only',
      weight_formula: 'tiebreak_only_on_equal_scores',
    },

    conflict_resolution: {
      strategy: conflictStrategy.value,
      min_score_gap: minScoreGap.value,
      score_gap_type: scoreGapType.value,
      scope: 'per_row',
      use_dataset_weight_tiebreak: useDatasetWeightTiebreak.value,
    },

    output: {
      mode: outputMode.value,
      unmatched_handling: unmatchedHandling.value,
      columns: {
        include_match_score: outputColumns.include_match_score,
        include_match_method: outputColumns.include_match_method,
        include_matched_source_df: outputColumns.include_matched_source_df,
        match_column_prefix: outputColumns.match_column_prefix || 'matched_',
      },
      response_keys: {
        matched_html_table: 'matched_html_table',
        unmatched_html_table: 'unmatched_html_table',
        debug_matches_html_table: 'debug_matches_html_table',
        match_stats: 'match_stats',
      },
    },

    blocking: {
      enabled: blocking.enabled,
      strategy: blocking.strategy,
      length_bucket_size: blocking.length_bucket_size,
      key_normalization: blocking.key_normalization,
    },
    max_candidate_pairs: maxCandidatePairs.value,
    cache_normalized_strings: cacheNormalizedStrings.value,

    output_ports: {
      matched: true,
      unmatched: emitUnmatchedPort,
      debug_matches: emitDebugPort,
    },
  };
}

function applyValidationNotify() {
  if (incomingCount.value < 2) {
    $q.notify({
      type: 'warning',
      message: 'Connect exactly two upstream datasets to this node.',
    });
    return false;
  }
  if (resolvedLeftMatchColumns.value.length === 0
    || resolvedRightMatchColumns.value.length === 0) {
    $q.notify({
      type: 'warning',
      message: 'Choose at least one match column on each side.',
    });
    return false;
  }
  if (primarySourceNode.value?.html_id === lookupSourceNode.value?.html_id) {
    $q.notify({
      type: 'negative',
      message: 'Primary and lookup must be different datasets.',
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
      message: 'Dry-run summary shown below (client-side). Backend executes on workflow run.',
      timeout: 2800,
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
      message: 'Fuzzy join configuration saved — backend resolves datasets via RapidFuzz.',
    });
  } catch (err) {
    const msg = err?.message || 'Failed to apply fuzzy join';
    $q.notify({ type: 'negative', message: msg });
  } finally {
    applying.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.fuzzy-join-banner {
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.fuzzy-section-card {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.28);
}

.fuzzy-preview-table {
  max-height: min(220px, 32vh);
  overflow: auto;
}

.fuzzy-diagnostics {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.fuzzy-dry-run {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(56, 189, 248, 0.06);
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
