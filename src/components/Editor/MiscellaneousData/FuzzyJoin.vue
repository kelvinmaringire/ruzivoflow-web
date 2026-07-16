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
        Connect <strong>two</strong> table nodes to this node’s left port
        (Read CSV/Excel/JSON, Filter, Cleaning, Merge, Schema Editor, or similar).
      </div>
    </div>

    <div
      v-else-if="incomingCount === 1"
      class="fuzzy-waiting"
    >
      <div class="editor-node-empty text-center q-pa-lg fuzzy-waiting__callout">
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
        v-if="primarySourceNode"
        class="upstream-preview fuzzy-waiting__preview"
      >
        <PlotlyTablePreview
          v-show="hasLeftTablePreview"
          :key="primarySourceNode.html_id"
          title="Primary dataset (connected)"
          :response-data="primarySourceNode.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :loading="upstreamPreviewRefreshing"
          :toggle-disabled="upstreamPreviewRefreshing || applying"
        />
        <div
          v-show="!hasLeftTablePreview"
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
      <!-- Upstream previews -->
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <div class="upstream-preview">
            <PlotlyTablePreview
              v-if="hasLeftTablePreview"
              title="Primary (left)"
              :response-data="primarySourceNode?.response_data"
              show-row-toggle
              v-model:preview-max-rows="previewMaxRows"
              :loading="upstreamPreviewRefreshing"
              :toggle-disabled="upstreamPreviewRefreshing || applying"
            >
              <template #heading-actions>
                <q-chip
                  v-if="primarySourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ primarySourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the primary input node to show a preview.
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
              title="Lookup (right)"
              :response-data="lookupSourceNode?.response_data"
              show-row-toggle
              v-model:preview-max-rows="previewMaxRows"
              :loading="upstreamPreviewRefreshing"
              :toggle-disabled="upstreamPreviewRefreshing || applying"
            >
              <template #heading-actions>
                <q-chip
                  v-if="lookupSourceNode"
                  dense
                  size="sm"
                  class="q-ml-sm"
                >
                  {{ lookupSourceNode.name }}
                </q-chip>
              </template>
            </PlotlyTablePreview>
            <div
              v-else
              class="editor-node-placeholder upstream-preview__empty"
            >
              <div class="text-body2">
                Run the lookup input node to show a preview.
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

      <div class="row items-center q-mb-sm q-col-gutter-sm">
        <div class="col">
          <div class="text-caption text-grey-5">
            Primary and lookup follow the first two left-port connections
            (by connection id). Use Swap to reverse them.
          </div>
        </div>
        <div class="col-auto row no-wrap">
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
      </div>

      <div class="column q-gutter-md">
        <!-- Match columns -->
        <q-expansion-item
          v-model="matchColumnsOpen"
          dense
          dark
          icon="vpn_key"
          label="Match columns"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <div class="text-caption text-grey-5 q-mb-sm">
              One or more text columns per side. Match columns are combined into a single
              search key before fuzzy matching.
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

            <q-separator
              dark
              class="q-my-md"
            />

            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-select
                  v-model="scorer"
                  :options="SCORERS"
                  label="Similarity algorithm"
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
                  hint="Minimum similarity score to accept a match (default 80)."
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
              </div>
            </div>

            <div class="row q-col-gutter-md items-start q-mt-sm">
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
                  label="Apply default text normalization before matching"
                  color="primary"
                  dark
                  dense
                />
                <div class="text-caption text-grey-5 q-mt-xs">
                  {{ rapidfuzzProcessorHelp }}
                </div>
              </div>
            </div>
          </q-card>
        </q-expansion-item>

        <!-- Dataset metadata -->
        <q-expansion-item
          v-model="datasetMetaOpen"
          dense
          dark
          icon="dataset"
          label="Dataset metadata"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <div class="text-caption text-grey-5 q-mb-sm">
              Optional labels and cleaning flags. They do not choose match columns —
              only how keys are cleaned and (for lookup weight) how exact score ties break.
            </div>
            <div class="row q-col-gutter-md">
              <div class="col-12 col-md-6">
                <q-input
                  v-model="leftDatasetMeta.name"
                  label="Primary dataset name"
                  dense
                  filled
                  dark
                  hint="Optional label for this side (UI / form only)."
                />
                <q-toggle
                  v-model="leftDatasetMeta.pre_cleaned"
                  label="Pre-cleaned (skip most preprocessing)"
                  color="primary"
                  dark
                  dense
                  class="q-mt-sm"
                />
                <div class="text-caption text-grey-5 q-mt-xs">
                  {{ primaryPreCleanedHelp }}
                </div>
              </div>
              <div class="col-12 col-md-6">
                <q-input
                  v-model="rightDatasetMeta.name"
                  label="Lookup dataset name"
                  dense
                  filled
                  dark
                  hint="Written to matched_source_df when a row matches."
                />
                <div class="text-caption text-grey-5 q-mt-md q-mb-xs">
                  Dataset weight: {{ Number(rightDatasetMeta.weight).toFixed(1) }}
                </div>
                <q-slider
                  v-model="rightDatasetMeta.weight"
                  :min="0"
                  :max="2"
                  :step="0.1"
                  label
                  label-always
                  color="secondary"
                >
                  <template #label="{ value }">
                    Weight {{ value.toFixed(1) }}
                  </template>
                </q-slider>
                <div class="text-caption text-grey-5 q-mt-xs">
                  {{ lookupWeightHelp }}
                </div>
                <q-toggle
                  v-model="rightDatasetMeta.pre_cleaned"
                  label="Pre-cleaned (skip most preprocessing)"
                  color="secondary"
                  dark
                  dense
                  class="q-mt-sm"
                />
                <div class="text-caption text-grey-5 q-mt-xs">
                  {{ lookupPreCleanedHelp }}
                </div>
              </div>
            </div>
          </q-card>
        </q-expansion-item>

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
              :options="PREPROCESSING_MODES"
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
            <div class="text-caption text-grey-5 q-mb-sm">
              When one primary row has several lookup candidates above the matching
              threshold, these rules pick the winner (or reject the match).
              Candidates are always sorted by similarity score first.
            </div>

            <div class="column q-gutter-sm">
              <q-radio
                v-for="opt in CONFLICT_STRATEGIES"
                :key="opt.value"
                v-model="conflictStrategy"
                :val="opt.value"
                color="primary"
                dark
                dense
              >
                <div>
                  <div class="text-body2">
                    {{ opt.label }}
                  </div>
                  <div class="text-caption text-grey-5">
                    {{ opt.hint }}
                  </div>
                </div>
              </q-radio>
            </div>

            <div class="text-caption text-grey-5 q-mt-sm q-mb-xs">
              {{ conflictStrategyHelp }}
            </div>

            <template v-if="conflictStrategy === 'score_gap'">
              <q-input
                v-model.number="minScoreGap"
                type="number"
                label="Minimum score gap vs runner-up"
                dense
                filled
                dark
                class="q-mt-sm"
                :min="0"
                :max="100"
                :hint="scoreGapValueHint"
              />
              <q-select
                v-model="scoreGapType"
                :options="SCORE_GAP_TYPES"
                label="Score gap type"
                emit-value
                map-options
                dense
                filled
                dark
                class="q-mt-sm"
                :hint="scoreGapTypeHint"
              >
                <template #option="scope">
                  <q-item v-bind="scope.itemProps">
                    <q-item-section>
                      <q-item-label>{{ scope.opt.label }}</q-item-label>
                      <q-item-label caption>
                        {{ scope.opt.hint }}
                      </q-item-label>
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>
              <div class="text-caption text-grey-5 q-mt-sm">
                {{ scoreGapExampleHelp }}
              </div>
            </template>

            <q-toggle
              v-model="useDatasetWeightTiebreak"
              label="Tie-break using dataset weight when scores are equal"
              color="primary"
              dark
              dense
              class="q-mt-sm"
            />
            <div class="text-caption text-grey-5 q-mt-xs">
              Only matters when two candidates share the exact same score.
              Uses the lookup dataset weight from Dataset metadata (default 1).
              Higher weight wins the tie; if still tied, order is stable by sort.
              Leave off unless you intentionally weight one lookup source higher.
            </div>
          </q-card>
        </q-expansion-item>

        <!-- Output & unmatched -->
        <q-expansion-item
          v-model="outputOpen"
          dense
          dark
          icon="output"
          label="Output & unmatched rows"
        >
          <q-card
            flat
            dark
            class="q-pa-sm bg-grey-10"
          >
            <q-select
              v-model="outputMode"
              :options="OUTPUT_MODES"
              label="Output mode"
              emit-value
              map-options
              dense
              filled
              dark
            />
            <div class="column q-gutter-sm q-mt-md">
              <q-radio
                v-for="opt in UNMATCHED_HANDLING"
                :key="opt.value"
                v-model="unmatchedHandling"
                :val="opt.value"
                color="primary"
                dark
                dense
              >
                <div>
                  <div class="text-body2">
                    {{ opt.label }}
                  </div>
                  <div class="text-caption text-grey-5">
                    {{ opt.hint }}
                  </div>
                </div>
              </q-radio>
            </div>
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
            <div class="text-caption text-grey-5 q-mb-sm">
              Without blocking, every primary row is compared to every lookup row
              (primary × lookup). Blocking puts lookup keys into buckets and only
              compares rows that share a bucket — much faster on large tables,
              with a small risk of missing a true match that lands in different buckets.
            </div>

            <div
              v-if="blockingPairEstimate"
              class="text-caption text-grey-5 q-mb-sm"
            >
              {{ blockingPairEstimate }}
            </div>

            <q-toggle
              v-model="blocking.enabled"
              label="Enable blocking (reduce O(n²) comparisons)"
              color="primary"
              dark
              dense
            />
            <div class="text-caption text-grey-5 q-mt-xs q-mb-sm">
              Leave off for small datasets (accurate, simple). Turn on when
              primary × lookup gets large (roughly hundreds of thousands of pairs
              or more) so the join stays responsive.
            </div>

            <template v-if="blocking.enabled">
              <q-select
                v-model="blocking.strategy"
                :options="BLOCKING_STRATEGIES"
                label="Blocking strategy"
                emit-value
                map-options
                dense
                filled
                dark
                class="q-mt-sm"
                :hint="blockingStrategyHint"
              >
                <template #option="scope">
                  <q-item v-bind="scope.itemProps">
                    <q-item-section>
                      <q-item-label>{{ scope.opt.label }}</q-item-label>
                      <q-item-label caption>
                        {{ scope.opt.hint }}
                      </q-item-label>
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>
              <div class="text-caption text-grey-5 q-mt-xs">
                {{ blockingStrategyHelp }}
              </div>

              <q-select
                v-model="blocking.key_normalization"
                :options="BLOCKING_KEY_NORMALIZATION"
                label="Blocking key normalization"
                emit-value
                map-options
                dense
                filled
                dark
                class="q-mt-sm"
                :hint="blockingNormHint"
              >
                <template #option="scope">
                  <q-item v-bind="scope.itemProps">
                    <q-item-section>
                      <q-item-label>{{ scope.opt.label }}</q-item-label>
                      <q-item-label caption>
                        {{ scope.opt.hint }}
                      </q-item-label>
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>
              <div class="text-caption text-grey-5 q-mt-xs">
                Normalization only affects which bucket a key goes into, not the
                final similarity score. Prefer the same style of cleaning you use
                in preprocessing so "München" and "Munchen" can share a bucket.
              </div>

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
                :hint="lengthBucketSizeHint"
              />
              <div
                v-if="blocking.strategy === 'length_bucket'"
                class="text-caption text-grey-5 q-mt-xs"
              >
                {{ lengthBucketExampleHelp }}
              </div>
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
              :hint="maxCandidatePairsHint"
            />
            <div class="text-caption text-grey-5 q-mt-xs">
              Safety valve: if primary × lookup exceeds this number, the backend
              aborts before running (even with blocking off). Raise it for big
              intentional joins; lower it to fail fast on accidental cartesian
              explosions. Blocking does not change this check — it still uses
              full primary × lookup size.
            </div>

            <q-toggle
              v-model="cacheNormalizedStrings"
              label="Cache normalized strings"
              color="primary"
              dark
              dense
              class="q-mt-sm"
            />
            <div class="text-caption text-grey-5 q-mt-xs">
              Remembers cleaned match keys so the same string is not normalized
              twice. Keep on for typical runs (faster, a little more memory).
              Turn off only when debugging preprocessing or memory is tight.
            </div>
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
            :disable="!hasJoinInputsReady"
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

      <PlotlyTablePreview
        ref="tablePreviewRef"
        class="q-mt-sm"
        title="Result preview"
        :response-data="nodeItem?.response_data"
        :loading="previewRefreshing || applying"
        show-row-toggle
        v-model:preview-max-rows="resultPreviewMaxRows"
        :toggle-disabled="previewRefreshing || applying"
      />

      <!-- Response summary -->
      <q-card
        v-if="matchStatsSummary"
        flat
        bordered
        dark
        class="fuzzy-match-stats q-pa-sm q-mt-md"
      >
        <div class="text-subtitle2 text-weight-medium q-mb-xs">
          Match summary
        </div>
        <div class="text-body2">
          {{ matchStatsSummary }}
        </div>
      </q-card>

      <div
        v-if="nodeItem?.response_data?.stats || hasMatchedPreview || hasUnmatchedPreview"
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
          <q-item v-if="nodeItem?.response_data?.stats">
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ nodeItem.response_data.stats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="unmatchedRowCount != null">
            <q-item-section>
              <q-item-label caption>Unmatched rows</q-item-label>
              <q-item-label>{{ unmatchedRowCount }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <div class="q-mt-sm">
          <PlotlyTablePreview
            v-if="hasMatchedPreview"
            title="Matched rows"
            :response-data="matchedPreviewResponse"
            :loading="previewRefreshing || applying"
            show-row-toggle
            v-model:preview-max-rows="resultPreviewMaxRows"
            :toggle-disabled="previewRefreshing || applying"
          />
          <PlotlyTablePreview
            v-if="hasUnmatchedPreview"
            class="q-mt-sm"
            title="Unmatched rows"
            :response-data="unmatchedPreviewResponse"
            :loading="previewRefreshing || applying"
            show-row-toggle
            v-model:preview-max-rows="resultPreviewMaxRows"
            :toggle-disabled="previewRefreshing || applying"
          />
          <div
            v-else-if="unmatchedRowCount > 0"
            class="editor-node-placeholder upstream-preview__empty q-mt-sm"
          >
            <div class="text-body2">
              {{ unmatchedRowCount }} unmatched row(s) —
              re-apply fuzzy join to load the unmatched preview.
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="!hasTablePreview
          && !hasMatchedPreview
          && !hasUnmatchedPreview
          && !nodeItem?.response_data?.stats"
        class="editor-node-placeholder q-mt-md"
      >
        <q-icon
          name="table_rows"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Apply fuzzy join to load matched / unmatched previews and statistics here.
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
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  normalizePreviewRows,
  readPreviewMaxRowsFromFormData,
  extractPlotlyTableAsRecords,
  buildPlotlyTableFigureFromRecords,
} from '../PlotlyTable/plotlyTable';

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

const SCORE_GAP_TYPES = [
  {
    label: 'Absolute (points)',
    value: 'absolute',
    hint: 'Gap is winner − runner-up in score points (0–100 scale).',
  },
  {
    label: 'Relative (% of winner)',
    value: 'relative',
    hint: 'Gap must be at least this % of the winner\'s score.',
  },
];

const BLOCKING_KEY_NORMALIZATION = [
  {
    label: 'Lowercase',
    value: 'lowercase',
    hint: 'Lowercase only — "Arsenal" and "arsenal" share a bucket.',
  },
  {
    label: 'ASCII fold',
    value: 'ascii',
    hint: 'Strip accents then lowercase — "München" ≈ "Munchen".',
  },
];

const PREPROCESSING_MODES = [
  { label: 'Strict — minimal cleaning (trim only)', value: 'strict' },
  { label: 'Default — lowercase, trim, strip punctuation', value: 'default' },
  { label: 'Aggressive — heavy normalization + stopwords', value: 'aggressive' },
  { label: 'Custom — manual toggles below', value: 'custom' },
];

const OUTPUT_MODES = [
  { label: 'Enriched — primary rows + match columns', value: 'enriched' },
  { label: 'Match table — full candidate matrix (debug)', value: 'match_table' },
];

const UNMATCHED_HANDLING = [
  {
    label: 'Keep unmatched rows (default)',
    value: 'keep',
    hint: 'Primary rows without a match stay in the result (lookup fields null).',
  },
  {
    label: 'Drop unmatched rows',
    value: 'drop',
    hint: 'Omit unmatched primary rows from the result parquet; still show them in the Unmatched preview.',
  },
];

const CONFLICT_STRATEGIES = [
  {
    label: 'Highest score wins',
    value: 'highest_score',
    hint: 'Always take the best-scoring lookup row (simplest; default).',
  },
  {
    label: 'Score gap — winner must beat runner-up',
    value: 'score_gap',
    hint: 'Reject the match if 1st and 2nd place are too close (ambiguous).',
  },
];

const BLOCKING_STRATEGIES = [
  {
    label: 'First letter grouping',
    value: 'first_letter',
    hint: 'Bucket by first character (after normalization). Fast default.',
  },
  {
    label: 'Length bucketing',
    value: 'length_bucket',
    hint: 'Bucket by string length ranges. Useful when names vary a lot.',
  },
];

const DEFAULT_STOPWORDS = ['fc', 'united', 'the', 'club', 'city'];

const COLUMN_MATCH_THRESHOLD = 5;

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const scorer = ref('token_set_ratio');
const matchingThreshold = ref(DEFAULT_MATCHING_THRESHOLD);
const maxCandidatePairs = ref(DEFAULT_MAX_CANDIDATE_PAIRS);
const maxMatchesPerRow = ref(1);
const useRapidfuzzProcessor = ref(false);

const leftMatchColumns = ref([]);
const rightMatchColumns = ref([]);

const leftDatasetMeta = reactive({
  name: 'primary',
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
/** When true, connection order is reversed: 2nd wire = primary, 1st = lookup. */
const sourcesSwapped = ref(false);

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
const outputOpen = ref(false);
const performanceOpen = ref(false);
const datasetMetaOpen = ref(false);
const matchColumnsOpen = ref(true);

const applying = ref(false);
const previewRefreshing = ref(false);
const upstreamPreviewRefreshing = ref(false);
const dryRunVisible = ref(false);
const resultPreviewMaxRows = ref(5);
const tablePreviewRef = ref(null);
let skipPreviewRefresh = false;
let skipUpstreamPreviewRefresh = false;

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

const primarySourceNode = computed(() => {
  if (incomingCount.value < 1) return null;
  if (incomingCount.value === 1) return orderedSourceNodes.value[0] ?? null;
  const idx = sourcesSwapped.value ? 1 : 0;
  return orderedSourceNodes.value[idx] ?? null;
});

const lookupSourceNode = computed(() => {
  if (incomingCount.value < 2) return null;
  const idx = sourcesSwapped.value ? 0 : 1;
  return orderedSourceNodes.value[idx] ?? null;
});

const leftColumns = computed(
  () => primarySourceNode.value?.response_data?.stats?.column_names ?? [],
);

const rightColumns = computed(
  () => lookupSourceNode.value?.response_data?.stats?.column_names ?? [],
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

const leftStatsSummary = computed(() => statsSummary(primarySourceNode.value));
const rightStatsSummary = computed(() => statsSummary(lookupSourceNode.value));

const lookupWeightHelp = computed(() => {
  const w = Number(rightDatasetMeta.weight);
  const weightLabel = Number.isFinite(w) ? w.toFixed(1) : '1.0';
  if (!useDatasetWeightTiebreak.value) {
    return (
      `Lookup weight (${weightLabel}) only matters when Conflict resolution → `
      + 'Tie-break using dataset weight when scores are equal is on. '
      + 'With that off (default), this slider does nothing — leave at 1.0.'
    );
  }
  return (
    'Tie-break is on: when two lookup candidates have the exact same similarity '
    + `score, higher weight wins. Current lookup weight ${weightLabel} `
    + '(0 = never preferred on ties, 2 = strongly preferred). '
    + 'It does not change the similarity scores themselves.'
  );
});

const primaryPreCleanedHelp = computed(() => {
  if (leftDatasetMeta.pre_cleaned) {
    return (
      'On: primary match keys are only trimmed (no lowercase, punctuation, '
      + 'or stopword changes). Use when upstream data is already cleaned the '
      + 'way you want to compare it.'
    );
  }
  return (
    'Off (default): primary keys go through the Preprocessing profile '
    + '(lowercase, punctuation, stopwords, etc.) before scoring. '
    + 'Turn on only if this side is already normalized.'
  );
});

const lookupPreCleanedHelp = computed(() => {
  if (rightDatasetMeta.pre_cleaned) {
    return (
      'On: lookup match keys are only trimmed. Same idea as primary — skips '
      + 'most preprocessing for this side only.'
    );
  }
  return (
    'Off (default): lookup keys use the Preprocessing profile before scoring. '
    + 'You can mark one side pre-cleaned and still clean the other.'
  );
});

const rapidfuzzProcessorHelp = computed(() => {
  if (useRapidfuzzProcessor.value) {
    return (
      'On: RapidFuzz also runs its built-in cleaner (lowercase + strip '
      + 'non-alphanumeric) on keys right before scoring. This is an extra pass '
      + 'on top of Preprocessing / Pre-cleaned. Use only if you want that '
      + 'library default as well.'
    );
  }
  return (
    'Off (default): scoring uses keys after Fuzzy Join Preprocessing only. '
    + 'Prefer controlling cleaning in Preprocessing or Dataset metadata → '
    + 'Pre-cleaned instead of turning this on.'
  );
});

const conflictStrategyHelp = computed(() => {
  if (conflictStrategy.value === 'score_gap') {
    return (
      'Score gap mode: after ranking candidates, compare #1 and #2. '
      + 'If the lead is smaller than your minimum gap, treat the primary row '
      + 'as unmatched (too ambiguous). If the lead is large enough, keep #1.'
    );
  }
  return (
    'Highest score mode: keep the top-scoring candidate(s) up to '
    + '"Max matches per primary row". No ambiguity check — close scores still match.'
  );
});

const scoreGapValueHint = computed(() => {
  if (scoreGapType.value === 'relative') {
    return (
      `Require winner − runner-up to be at least ${minScoreGap.value}% of the `
      + 'winner\'s score.'
    );
  }
  return (
    `Require winner − runner-up to be at least ${minScoreGap.value} points `
    + '(on the 0–100 similarity scale).'
  );
});

const scoreGapTypeHint = computed(() => {
  if (scoreGapType.value === 'relative') {
    return 'Relative: gap ÷ winner × 100 must be ≥ the minimum above.';
  }
  return 'Absolute: gap in raw score points must be ≥ the minimum above.';
});

const scoreGapExampleHelp = computed(() => {
  const gap = Number(minScoreGap.value) || 0;
  if (scoreGapType.value === 'relative') {
    const closePct = (2 / 90) * 100;
    const clearPct = (10 / 90) * 100;
    const closeResult = gap <= closePct ? 'accepted' : 'rejected';
    const clearResult = gap <= clearPct ? 'accepted' : 'rejected';
    return (
      `Example (relative ${gap}%): scores 90 vs 88 → gap 2 → `
      + `${closePct.toFixed(1)}% of winner → ${closeResult}. `
      + `Scores 90 vs 80 → gap 10 → ${clearPct.toFixed(1)}% → ${clearResult}.`
    );
  }
  const closeResult = gap <= 2 ? 'accepted' : 'rejected';
  const clearResult = gap <= 10 ? 'accepted' : 'rejected';
  return (
    `Example (absolute ${gap}): scores 90 vs 88 → gap 2 → ${closeResult}. `
    + `Scores 90 vs 80 → gap 10 → ${clearResult}.`
  );
});

const blockingPairEstimate = computed(() => {
  const lr = Number(primarySourceNode.value?.response_data?.stats?.rows);
  const rr = Number(lookupSourceNode.value?.response_data?.stats?.rows);
  if (!Number.isFinite(lr) || !Number.isFinite(rr) || lr <= 0 || rr <= 0) {
    return '';
  }
  const pairs = lr * rr;
  let status = 'small enough that blocking is optional';
  if (pairs > maxCandidatePairs.value) {
    status = 'above the max candidate pairs cap (backend will abort)';
  } else if (pairs > 500_000) {
    status = 'large — blocking is recommended';
  }
  return (
    `Current inputs: ${lr.toLocaleString()} primary × ${rr.toLocaleString()} lookup `
    + `= ${pairs.toLocaleString()} candidate pairs (${status}).`
  );
});

const blockingStrategyHint = computed(() => {
  if (blocking.strategy === 'length_bucket') {
    return 'Groups keys by length ranges (see bucket size below).';
  }
  return 'Groups keys that start with the same letter after normalization.';
});

const blockingStrategyHelp = computed(() => {
  if (blocking.strategy === 'length_bucket') {
    return (
      'Length bucketing: keys are grouped by length bands '
      + '(floor(length ÷ bucket size)). "Man Utd" only compares to lookup names '
      + 'in the same band. Good when first letters differ but lengths are similar. '
      + 'Risk: a short nickname vs a long official name can land in different '
      + 'buckets and never get compared.'
    );
  }
  return (
    'First letter: each primary key only searches lookup keys that start with '
    + 'the same character after normalization (e.g. "arsenal" → "a" bucket). '
    + 'Fast default for names. Risk: abbreviations or reordered tokens that '
    + 'change the first letter never meet (e.g. "United Manchester" vs '
    + '"Manchester United").'
  );
});

const blockingNormHint = computed(() => {
  if (blocking.key_normalization === 'ascii') {
    return 'ASCII fold + lowercase before choosing the bucket key.';
  }
  return 'Lowercase only before choosing the bucket key.';
});

const lengthBucketSizeHint = computed(() => {
  const size = Math.max(1, Number(blocking.length_bucket_size) || 3);
  return (
    `Bucket id = floor(key_length ÷ ${size}). `
    + 'Larger size = wider bands = more comparisons, fewer missed matches.'
  );
});

const lengthBucketExampleHelp = computed(() => {
  const size = Math.max(1, Number(blocking.length_bucket_size) || 3);
  const shortLen = 7;
  const longLen = 18;
  const shortBucket = Math.floor(shortLen / size);
  const longBucket = Math.floor(longLen / size);
  const same = shortBucket === longBucket ? 'same bucket' : 'different buckets';
  return (
    `Example with size ${size}: "Man Utd" (${shortLen} chars) → bucket ${shortBucket}; `
    + `"Manchester United" (${longLen} chars) → bucket ${longBucket} (${same}). `
    + 'Only rows in the same bucket are compared.'
  );
});

const maxCandidatePairsHint = computed(() => {
  const cap = Number(maxCandidatePairs.value) || DEFAULT_MAX_CANDIDATE_PAIRS;
  return (
    `Abort if primary × lookup > ${cap.toLocaleString()} pairs `
    + '(checked before matching starts).'
  );
});

const hasLeftTablePreview = computed(
  () => hasTablePreviewData(primarySourceNode.value?.response_data),
);

const hasRightTablePreview = computed(
  () => hasTablePreviewData(lookupSourceNode.value?.response_data),
);

const resolvedLeftMatchColumns = computed(() => leftMatchColumns.value
  .map((c) => (typeof c === 'string' ? c.trim() : ''))
  .filter(Boolean));

const resolvedRightMatchColumns = computed(() => rightMatchColumns.value
  .map((c) => (typeof c === 'string' ? c.trim() : ''))
  .filter(Boolean));

const hasJoinInputsReady = computed(() => incomingCount.value === 2
  && resolvedLeftMatchColumns.value.length > 0
  && resolvedRightMatchColumns.value.length > 0
  && primarySourceNode.value
  && lookupSourceNode.value);

const canApply = computed(
  () => hasJoinInputsReady.value
    && primarySourceNode.value.html_id !== lookupSourceNode.value.html_id,
);

const canAutoDetect = computed(
  () => leftColumns.value.length > 0 && rightColumns.value.length > 0,
);

const matchStatsSummary = computed(() => {
  const ms = nodeItem.value?.response_data?.match_stats;
  if (!ms || typeof ms !== 'object') return '';
  const parts = [];
  if (ms.matched_rows != null) parts.push(`${ms.matched_rows} matched`);
  if (ms.unmatched_rows != null) parts.push(`${ms.unmatched_rows} unmatched`);
  if (ms.avg_score != null) parts.push(`avg score ${Number(ms.avg_score).toFixed(1)}%`);
  return parts.join(' · ');
});

/** Slice response_data into a PlotlyTablePreview-shaped object for one figure key. */
function previewFromFigureKey(responseData, figureKey, rowCountFallback = null) {
  if (!responseData || typeof responseData !== 'object') return null;
  const figure = responseData[figureKey];
  if (!figure) return null;
  const preview = {
    plotly_figure: figure,
    preview_max_rows: responseData.preview_max_rows,
  };
  if (rowCountFallback != null) {
    preview.stats = { ...(responseData.stats || {}), rows: rowCountFallback };
  } else if (responseData.stats) {
    preview.stats = responseData.stats;
  }
  return hasTablePreviewData(preview) ? preview : null;
}

function isBlankMatchScore(value) {
  if (value == null) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' || trimmed === 'none' || trimmed === 'null' || trimmed === 'nan';
  }
  const n = Number(value);
  return Number.isNaN(n);
}

/** Fallback when backend has not yet sent unmatched_plotly_figure (keep mode). */
function unmatchedPreviewFromResult(responseData) {
  if (!responseData) return null;
  const records = extractPlotlyTableAsRecords(responseData);
  if (!records?.length) return null;
  if (!Object.prototype.hasOwnProperty.call(records[0] || {}, 'match_score')
    && !records.some((row) => Object.prototype.hasOwnProperty.call(row || {}, 'match_score'))) {
    return null;
  }
  const unmatched = records.filter((row) => isBlankMatchScore(row?.match_score));
  if (!unmatched.length) return null;
  const figure = buildPlotlyTableFigureFromRecords(
    unmatched,
    responseData.stats?.column_names,
  );
  if (!figure) return null;
  return {
    plotly_figure: figure,
    preview_max_rows: responseData.preview_max_rows,
    stats: {
      ...(responseData.stats || {}),
      rows: unmatched.length,
    },
  };
}

const matchedPreviewResponse = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;
  return previewFromFigureKey(
    rd,
    'matched_plotly_figure',
    rd.match_stats?.matched_rows ?? rd.matched_stats?.rows ?? null,
  ) || (hasTablePreviewData(rd) ? rd : null);
});

const unmatchedPreviewResponse = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;
  return previewFromFigureKey(
    rd,
    'unmatched_plotly_figure',
    rd.match_stats?.unmatched_rows ?? rd.unmatched_stats?.rows ?? null,
  ) || unmatchedPreviewFromResult(rd);
});

const unmatchedRowCount = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return null;
  return rd.unmatched_stats?.rows ?? rd.match_stats?.unmatched_rows ?? null;
});

const hasMatchedPreview = computed(
  () => hasTablePreviewData(matchedPreviewResponse.value),
);

const hasUnmatchedPreview = computed(
  () => hasTablePreviewData(unmatchedPreviewResponse.value),
);

const hasTablePreview = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

const diagnostics = computed(() => {
  const items = [];
  const lr = primarySourceNode.value?.response_data?.stats?.rows;
  const rr = lookupSourceNode.value?.response_data?.stats?.rows;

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
  if (!hasJoinInputsReady.value) return null;
  const lr = Number(primarySourceNode.value?.response_data?.stats?.rows) || 0;
  const rr = Number(lookupSourceNode.value?.response_data?.stats?.rows) || 0;
  const lines = [];
  lines.push({
    icon: 'psychology',
    color: 'primary',
    message: `Scorer: ${scorer.value} · matching threshold ${matchingThreshold.value}% · max ${maxMatchesPerRow.value} match(es)/row (scores below threshold excluded).`,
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
    message: 'Configuration uses node references only — datasets are loaded and matched automatically.',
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
  sourcesSwapped.value = !sourcesSwapped.value;
  const tmpCols = [...leftMatchColumns.value];
  leftMatchColumns.value = [...rightMatchColumns.value];
  rightMatchColumns.value = tmpCols;
  const pn = leftDatasetMeta.name;
  const pp = leftDatasetMeta.pre_cleaned;
  leftDatasetMeta.name = rightDatasetMeta.name;
  leftDatasetMeta.pre_cleaned = rightDatasetMeta.pre_cleaned;
  rightDatasetMeta.name = pn;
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
  return { method: scorer.value };
}

function buildPreprocessingPayload() {
  const profile = preprocessingMode.value;
  const payload = {
    preprocessing_profile: profile,
  };
  if (profile === 'aggressive') {
    const words = parseStopwords(stopwordsText.value);
    // Omit when empty so backend applies its default stopword list.
    if (words.length) {
      payload.stopwords = words;
    }
  }
  if (profile === 'custom') {
    const eff = effectivePreprocessing();
    const custom = {
      lowercase: eff.lowercase,
      trim: eff.trim,
      remove_punctuation: eff.remove_punctuation,
      remove_stopwords: eff.remove_stopwords,
      unicode_normalize: eff.unicode_normalize,
      transliterate: eff.transliterate,
      stopwords: eff.remove_stopwords ? parseStopwords(stopwordsText.value) : [],
    };
    payload.custom = custom;
    payload.preprocessing = { custom };
  }
  return payload;
}

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    scorer.value = 'token_set_ratio';
    matchingThreshold.value = DEFAULT_MATCHING_THRESHOLD;
    maxMatchesPerRow.value = 1;
    maxCandidatePairs.value = DEFAULT_MAX_CANDIDATE_PAIRS;
    useRapidfuzzProcessor.value = false;
    leftMatchColumns.value = [];
    rightMatchColumns.value = [];
    Object.assign(leftDatasetMeta, { name: 'primary', pre_cleaned: false });
    Object.assign(rightDatasetMeta, { name: 'lookup', weight: 1, pre_cleaned: false });
    preprocessingMode.value = 'default';
    stopwordsText.value = DEFAULT_STOPWORDS.join(', ');
    conflictStrategy.value = 'highest_score';
    minScoreGap.value = 5;
    scoreGapType.value = 'absolute';
    useDatasetWeightTiebreak.value = false;
    outputMode.value = 'enriched';
    unmatchedHandling.value = 'keep';
    sourcesSwapped.value = false;
    skipPreviewRefresh = true;
    skipUpstreamPreviewRefresh = true;
    previewMaxRows.value = 5;
    resultPreviewMaxRows.value = 5;
    skipUpstreamPreviewRefresh = false;
    skipPreviewRefresh = false;
    return;
  }

  scorer.value = normalizeScorer(fd.scorer ?? fd.algorithm);
  matchingThreshold.value = Number(
    fd.matching_threshold ?? fd.similarity_threshold ?? fd.threshold ?? DEFAULT_MATCHING_THRESHOLD,
  );
  maxMatchesPerRow.value = Number(fd.max_matches_per_row ?? 1) || 1;
  maxCandidatePairs.value = Number(fd.max_candidate_pairs ?? DEFAULT_MAX_CANDIDATE_PAIRS);
  useRapidfuzzProcessor.value = Boolean(fd.use_rapidfuzz_processor);

  const mk = fd.match_keys ?? fd.matchKeys;
  if (mk?.left && mk?.right) {
    leftMatchColumns.value = Array.isArray(mk.left) ? [...mk.left] : [mk.left];
    rightMatchColumns.value = Array.isArray(mk.right) ? [...mk.right] : [mk.right];
  } else if (mk?.primary && mk?.lookup) {
    leftMatchColumns.value = Array.isArray(mk.primary) ? [...mk.primary] : [mk.primary];
    rightMatchColumns.value = Array.isArray(mk.lookup) ? [...mk.lookup] : [mk.lookup];
  } else {
    const legacyLeft = fd.match_columns_left ?? fd.left_match_columns;
    const legacyRight = fd.match_columns_right ?? fd.right_match_columns;
    if (legacyLeft && legacyRight) {
      leftMatchColumns.value = Array.isArray(legacyLeft) ? [...legacyLeft] : [legacyLeft];
      rightMatchColumns.value = Array.isArray(legacyRight) ? [...legacyRight] : [legacyRight];
    }
  }

  const dsPrimary = fd.datasets?.primary ?? fd.datasets?.left ?? {};
  const dsLookup = fd.datasets?.lookup ?? fd.datasets?.right ?? {};
  leftDatasetMeta.name = dsPrimary.name ?? 'primary';
  leftDatasetMeta.pre_cleaned = Boolean(dsPrimary.pre_cleaned);
  rightDatasetMeta.name = dsLookup.name ?? 'lookup';
  rightDatasetMeta.weight = Number(dsLookup.weight ?? 1);
  rightDatasetMeta.pre_cleaned = Boolean(dsLookup.pre_cleaned);

  preprocessingMode.value = fd.preprocessing_profile
    ?? fd.preprocessing?.preprocessing_profile
    ?? fd.preprocessing_mode
    ?? 'default';
  const customPrep = fd.preprocessing?.custom ?? fd.custom ?? fd.preprocessing;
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
  } else if (Array.isArray(fd.stopwords) && fd.stopwords.length) {
    stopwordsText.value = fd.stopwords.join(', ');
  }

  const cr = fd.conflict_resolution ?? {};
  conflictStrategy.value = cr.strategy ?? 'highest_score';
  minScoreGap.value = Number(cr.min_score_gap ?? 5);
  scoreGapType.value = cr.score_gap_type === 'relative' ? 'relative' : 'absolute';
  useDatasetWeightTiebreak.value = Boolean(
    cr.use_dataset_weight_tiebreak
    || fd.scoring_model?.tiebreak === 'dataset_weight',
  );

  const out = fd.output ?? {};
  outputMode.value = out.mode ?? fd.output_mode ?? 'enriched';
  if (outputMode.value === 'join') {
    outputMode.value = 'enriched';
  }
  unmatchedHandling.value = out.unmatched_handling ?? fd.unmatched_handling ?? 'keep';
  if (unmatchedHandling.value === 'separate_port') {
    unmatchedHandling.value = 'drop';
  }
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

  if (typeof fd.sources_swapped === 'boolean') {
    sourcesSwapped.value = fd.sources_swapped;
  } else {
    // Legacy: infer swap if saved primary/lookup reverse connection order.
    const primaryHtml = (fd.primary ?? {}).source_html_id
      ?? fd.primary_source_html_id
      ?? fd.left_source_html_id
      ?? null;
    const lookupHtml = (fd.lookup ?? {}).source_html_id
      ?? fd.lookup_source_html_id
      ?? fd.right_source_html_id
      ?? null;
    const firstHtml = orderedSourceNodes.value[0]?.html_id ?? null;
    const secondHtml = orderedSourceNodes.value[1]?.html_id ?? null;
    sourcesSwapped.value = Boolean(
      primaryHtml
      && lookupHtml
      && firstHtml
      && secondHtml
      && primaryHtml === secondHtml
      && lookupHtml === firstHtml,
    );
  }

  const previewRows = readPreviewMaxRowsFromFormData(fd);
  if (previewRows != null) {
    skipPreviewRefresh = true;
    skipUpstreamPreviewRefresh = true;
    previewMaxRows.value = previewRows;
    resultPreviewMaxRows.value = previewRows;
    skipUpstreamPreviewRefresh = false;
    skipPreviewRefresh = false;
  }
}

function serializedFormData(fd) {
  try {
    return JSON.stringify(fd ?? null);
  } catch {
    return '';
  }
}

let loadedFormDataSnapshot = '';

watch(
  () => serializedFormData(nodeItem.value?.formData),
  (snapshot) => {
    if (snapshot === loadedFormDataSnapshot) return;
    loadedFormDataSnapshot = snapshot;
    loadFromFormData(snapshot === 'null' ? null : JSON.parse(snapshot));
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

function buildFormPayload() {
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

  return {
    contract_version: FORM_CONTRACT_VERSION,
    node_item_id: nodeItem.value.id,
    sources_swapped: Boolean(sourcesSwapped.value),

    primary: {
      node_item_id: primaryNode.id ?? null,
      source_html_id: primaryNode.html_id ?? null,
    },
    lookup: {
      node_item_id: lookupNode.id ?? null,
      source_html_id: lookupNode.html_id ?? null,
    },

    match_keys: { left: leftKeys, right: rightKeys },
    key_join: { separator: ' ' },

    datasets: {
      primary: {
        name: String(leftDatasetMeta.name || 'primary').trim() || 'primary',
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
    max_matches_per_row: maxMatchesPerRow.value,
    use_rapidfuzz_processor: useRapidfuzzProcessor.value,

    ...buildPreprocessingPayload(),

    conflict_resolution: {
      strategy: conflictStrategy.value,
      min_score_gap: minScoreGap.value,
      score_gap_type: scoreGapType.value,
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
    },

    blocking: {
      enabled: blocking.enabled,
      strategy: blocking.strategy,
      length_bucket_size: blocking.length_bucket_size,
      key_normalization: blocking.key_normalization,
    },
    max_candidate_pairs: maxCandidatePairs.value,
    cache_normalized_strings: cacheNormalizedStrings.value,
  };
}

async function renderTablePreview() {
  if (tablePreviewRef.value?.hasPlotlyTable) {
    await tablePreviewRef.value.renderPlot();
  }
}

/** Upstream plotly figures are capped at last apply.
 * Re-apply source with preview_max_rows to expand 5→10. */
async function refreshOneUpstreamPreview(source) {
  if (!source?.id || !source.response_data) return;
  if (!hasTablePreviewData(source.response_data) && !source.response_data?.parquet_file_id) {
    return;
  }

  const preferred = normalizePreviewRows(previewMaxRows.value);
  const figureRows = extractPlotlyTableAsRecords(source.response_data)?.length ?? 0;
  const totalRows = Number(source.response_data?.stats?.rows);
  const hasMoreInDataset = !Number.isFinite(totalRows) || totalRows > figureRows;

  // Client can slice down; only hit the server when we need more rows than the figure has.
  if (preferred <= figureRows || !hasMoreInDataset) {
    return;
  }

  const prevForm = (source.formData && typeof source.formData === 'object')
    ? { ...source.formData }
    : {};
  source.formData = {
    ...prevForm,
    node_item_id: source.id,
    preview_max_rows: preferred,
  };
  await editorStore.editNodeItemFormData(source);
}

async function refreshUpstreamTablePreviews() {
  const unique = [];
  const seen = new Set();
  [primarySourceNode.value, lookupSourceNode.value].forEach((source) => {
    if (!source?.id || seen.has(source.id)) return;
    seen.add(source.id);
    unique.push(source);
  });
  if (!unique.length) return;

  upstreamPreviewRefreshing.value = true;
  try {
    await Promise.all(unique.map((source) => refreshOneUpstreamPreview(source)));
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Failed to refresh table preview',
    });
  } finally {
    upstreamPreviewRefreshing.value = false;
  }
}

async function refreshPreview() {
  if (!nodeItem.value?.response_data) return;

  previewRefreshing.value = true;
  try {
    nodeItem.value.formData = {
      ...buildFormPayload(),
      preview_max_rows: normalizePreviewRows(resultPreviewMaxRows.value),
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to refresh table preview' });
  } finally {
    previewRefreshing.value = false;
  }
}

watch(previewMaxRows, async () => {
  if (skipUpstreamPreviewRefresh) return;
  await refreshUpstreamTablePreviews();
});

watch(resultPreviewMaxRows, async () => {
  if (skipPreviewRefresh) return;
  if (!nodeItem.value?.response_data) return;
  await refreshPreview();
});

function handleDryRun() {
  dryRunVisible.value = true;
  $q.notify({
    type: 'info',
    message: 'Dry-run summary shown below (client-side). Backend executes on workflow run.',
    timeout: 2800,
  });
}

async function handleApply() {
  applying.value = true;
  try {
    nodeItem.value.formData = {
      ...buildFormPayload(),
      preview_max_rows: normalizePreviewRows(resultPreviewMaxRows.value),
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderTablePreview();
    dryRunVisible.value = false;
    $q.notify({
      type: 'positive',
      message: 'Fuzzy join configuration saved.',
    });
  } catch (err) {
    const msg = err?.message || 'Failed to apply fuzzy join';
    $q.notify({ type: 'negative', message: msg });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    loadedFormDataSnapshot = serializedFormData(null);
    loadFromFormData(null);
    dryRunVisible.value = false;
  },
  buildFormPayload: () => ({
    node_item_id: nodeItem.value.id,
    contract_version: FORM_CONTRACT_VERSION,
  }),
  isBusy: applying,
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.fuzzy-waiting {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 0 0 auto;
}

.fuzzy-waiting__callout.editor-node-empty {
  flex: 0 0 auto;
  min-height: auto;
}

.fuzzy-waiting__preview {
  flex: 0 0 auto;
}

.fuzzy-match-stats {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.fuzzy-section-card {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.28);
}

.fuzzy-diagnostics {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
}

.fuzzy-dry-run {
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(56, 189, 248, 0.06);
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}
</style>
