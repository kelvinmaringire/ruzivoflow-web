<template>
  <div class="editor-node-panel inspect-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a table that has already run (Read CSV / Excel / JSON, Get API,
        Schema Editor, Filter, or similar) so this step can summarize the dataset.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-lg">
        <q-icon
          name="analytics"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          This step summarizes your data without changing it. Nodes connected after this one
          receive the same dataset and summary statistics as the input.
        </p>
      </div>

      <div class="row justify-end q-mb-md">
        <q-btn
          color="primary"
          label="Apply inspection"
          icon="check_circle"
          dense
          unelevated
          :loading="applying"
          @click="handleApply"
        />
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasDataframePreview"
          panel-key="inspect"
          title="Dataset preview"
          :response-data="dataframeResponseData"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div
        v-if="!hasProfile && !applying"
        class="editor-node-placeholder q-mb-md"
      >
        <q-icon
          name="fact_check"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Click <strong>Apply inspection</strong> to generate a data health summary.
        </div>
      </div>

      <template v-if="hasProfile">

        <div class="inspect-overview-wrap q-mb-md">
          <q-card
            flat
            bordered
            class="inspect-overview-shell"
          >
            <q-list class="inspect-overview-list">
          <!-- 1. Dataset overview -->
            <q-expansion-item
              v-model="overviewExpanded"
              dense
              expand-separator
              icon="dashboard"
              label="Dataset overview"
              :caption="overviewExpansionCaption"
              class="inspect-overview-expansion"
            >
              <q-card-section class="q-pa-sm">
                <div class="row q-col-gutter-sm">
                  <div
                    v-for="card in overviewCards"
                    :key="card.key"
                    class="col-6 col-sm-4 col-md-3"
                  >
                    <q-card
                      flat
                      bordered
                      class="inspect-metric-card"
                    >
                      <q-card-section class="q-pa-sm">
                        <div class="inspect-metric-card__label text-caption">
                          {{ card.label }}
                        </div>
                        <div class="inspect-metric-card__value text-subtitle1 text-weight-medium">
                          {{ card.value }}
                        </div>
                      </q-card-section>
                    </q-card>
                  </div>
                </div>
              </q-card-section>
            </q-expansion-item>

            <!-- 2. Data health -->
            <q-expansion-item
              v-model="healthExpanded"
              dense
              expand-separator
              icon="health_and_safety"
              label="Data health"
              :caption="healthExpansionCaption"
              class="inspect-health-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-health-card q-ma-sm"
              >
                <q-card-section class="q-pb-sm">
                  <div class="row items-center no-wrap q-mb-xs">
                    <span
                      class="inspect-health-card__emoji"
                      aria-hidden="true"
                    >{{ dataHealth.emoji }}</span>
                    <span
                      class="text-h6 text-weight-medium q-ml-sm"
                      :class="`text-${dataHealth.color}`"
                    >
                      {{ dataHealth.label }}
                    </span>
                  </div>
                  <div class="inspect-health-card__score text-body2 q-mb-sm">
                    Score: <span class="text-weight-medium">{{ dataHealth.score }}/100</span>
                  </div>
                  <q-linear-progress
                    :value="dataHealth.score / 100"
                    :color="dataHealth.color"
                    track-color="grey-9"
                    rounded
                    size="8px"
                    class="q-mb-md"
                  />
                  <ul class="inspect-health-insights q-ma-none q-pa-none">
                    <li
                      v-for="(item, pi) in dataHealth.positives"
                      :key="`ok-${pi}`"
                      class="inspect-health-insight inspect-health-insight--ok"
                    >
                      <q-icon
                        name="check_circle"
                        size="xs"
                        color="positive"
                        class="q-mr-xs"
                      />
                      {{ item }}
                    </li>
                    <li
                      v-for="(item, ci) in dataHealth.concerns"
                      :key="`warn-${ci}`"
                      class="inspect-health-insight inspect-health-insight--warn"
                    >
                      <q-icon
                        name="warning"
                        size="xs"
                        color="warning"
                        class="q-mr-xs"
                      />
                      {{ item }}
                    </li>
                  </ul>
                </q-card-section>
                <q-separator v-if="healthGroupedWarnings.length" />
                <q-list
                  v-if="healthGroupedWarnings.length"
                  dense
                  class="inspect-health-details-list"
                >
                <q-expansion-item
                  v-model="healthDetailsExpanded"
                  dense
                  expand-separator
                  icon="list_alt"
                  :label="healthGroupedWarningsExpansionLabel"
                  class="inspect-health-details"
                >
                  <q-list
                    dense
                    separator
                    class="inspect-warnings-list"
                  >
                    <q-item
                      v-for="g in healthGroupedWarnings"
                      :key="g.key"
                    >
                      <q-item-section avatar>
                        <q-icon
                          :name="severityIcon(g.severity)"
                          :color="severityColor(g.severity)"
                        />
                      </q-item-section>
                      <q-item-section>
                        <q-item-label class="text-weight-medium">
                          {{ g.title }}
                        </q-item-label>
                        <q-item-label
                          v-if="g.explanation"
                          caption
                          class="q-mt-xs"
                        >
                          {{ g.explanation }}
                        </q-item-label>
                        <q-item-label
                          v-if="g.columns.length"
                          caption
                          class="q-mt-xs"
                        >
                          Affected columns:
                          <span class="inspect-code-inline">
                            {{ formatAffectedColumnsPreview(g.columns) }}
                          </span>
                        </q-item-label>
                        <q-item-label
                          v-if="g.columnCount > 0"
                          caption
                          class="q-mt-xs text-grey-5"
                        >
                          {{ pluralize(g.columnCount, 'column') }} affected
                        </q-item-label>
                        <q-item-label
                          v-else-if="g.count > 1"
                          caption
                          class="q-mt-xs text-grey-5"
                        >
                          {{ pluralize(g.count, 'occurrence') }}
                        </q-item-label>
                      </q-item-section>
                      <q-item-section side>
                        <q-badge
                          :color="severityColor(g.severity)"
                          :label="formatSeverity(g.severity)"
                        />
                      </q-item-section>
                    </q-item>
                  </q-list>
                </q-expansion-item>
                </q-list>
              </q-card>
            </q-expansion-item>

            <!-- 3. Column inventory -->
            <q-expansion-item
              v-if="columnRows.length"
              v-model="inventoryExpanded"
              dense
              expand-separator
              icon="view_column"
              label="Column inventory"
              :caption="columnInventoryCaption"
              class="inspect-inventory-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-inventory-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <q-markup-table
                    dense
                    flat
                    class="inspect-table"
                  >
                    <thead>
                      <tr>
                        <th
                          v-for="col in columnTableColumns"
                          :key="col.name"
                          :class="`text-${col.align || 'left'}`"
                        >
                          {{ col.label }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="row in columnRows"
                        :key="row.name"
                      >
                        <td
                          v-for="col in columnTableColumns"
                          :key="col.name"
                          :class="`text-${col.align || 'left'}`"
                        >
                          <template v-if="col.name === 'inferred_type'">
                            <q-chip
                              dense
                              size="sm"
                              :class="typeChipClass(columnTypeVisual(row).inferredMeta)"
                            >
                              {{ columnTypeVisual(row).inferredMeta.label }}
                            </q-chip>
                          </template>
                          <template v-else-if="col.name === 'actual_type'">
                            <q-chip
                              dense
                              size="sm"
                              :class="typeChipClass(columnTypeVisual(row).actualMeta)"
                            >
                              {{ columnTypeVisual(row).actualMeta.label }}
                            </q-chip>
                          </template>
                          <template v-else>
                            {{ columnInventoryCell(row, col) }}
                          </template>
                        </td>
                      </tr>
                    </tbody>
                  </q-markup-table>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 4. Missing column priority -->
            <q-expansion-item
              v-if="rankedMissingRows.length"
              v-model="rankedMissingExpanded"
              dense
              expand-separator
              icon="low_priority"
              label="Missing column priority"
              :caption="rankedMissingExpansionCaption"
              class="inspect-ranked-missing-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-missing-overview-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <div class="inspect-missing-overview-list">
                    <div
                      v-for="(row, ri) in rankedMissingRows"
                      :key="row.column"
                      class="inspect-missing-row q-mb-sm"
                    >
                      <div class="row items-center no-wrap q-mb-xs">
                        <span class="text-caption text-grey-5 q-mr-sm">#{{ ri + 1 }}</span>
                        <span class="col inspect-missing-row__name">{{ row.column }}</span>
                        <span class="text-caption text-weight-medium inspect-missing-row__pct">
                          {{ formatPct(row.null_pct) }}
                        </span>
                      </div>
                      <q-linear-progress
                        :value="missingBarValue(row)"
                        :color="missingBarColor(row)"
                        track-color="grey-9"
                        rounded
                        size="8px"
                      />
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 5. Recommended actions -->
            <q-expansion-item
              v-if="missingActionGroups.length"
              v-model="actionsExpanded"
              dense
              expand-separator
              icon="task_alt"
              label="Recommended actions"
              :caption="missingActionsCaption"
              class="inspect-actions-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-actions-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <div
                    v-for="group in missingActionGroups"
                    :key="group.key"
                    class="inspect-action-group"
                  >
                    <div class="inspect-action-group__heading row items-center no-wrap">
                      <q-icon
                        :name="group.icon"
                        size="xs"
                        :color="group.iconColor"
                        class="q-mr-xs"
                      />
                      <span class="text-body2 text-weight-medium">{{ group.title }}</span>
                    </div>
                    <ul class="inspect-action-list inspect-action-list--grid">
                      <li
                        v-for="item in group.items"
                        :key="item.column"
                        class="inspect-action-list__item"
                      >
                        <span class="inspect-action-list__column">{{ item.column }}</span>
                        <span class="inspect-action-list__detail">
                          ({{ formatPct(item.nullPct) }} missing)
                        </span>
                      </li>
                    </ul>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 6. Completely empty columns -->
            <q-expansion-item
              v-if="missingLists.empty_columns.length"
              v-model="emptyColumnsExpanded"
              dense
              expand-separator
              icon="block"
              label="Completely empty columns"
              :caption="emptyColumnsExpansionCaption"
              class="inspect-empty-columns-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-inventory-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <div class="row q-gutter-xs">
                    <q-chip
                      v-for="col in missingLists.empty_columns"
                      :key="col"
                      dense
                      size="sm"
                      class="inspect-chip"
                    >
                      {{ col }}
                    </q-chip>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 7. Column types -->
            <q-expansion-item
              v-if="columnTypeSummary.length"
              v-model="typeSummaryExpanded"
              dense
              expand-separator
              icon="pie_chart"
              label="Column types"
              :caption="columnTypeSummaryExpansionCaption"
              class="inspect-type-summary-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-type-summary-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <div
                    v-for="row in columnTypeSummary"
                    :key="row.kind"
                    class="inspect-type-summary-row"
                  >
                    <span
                      class="inspect-type-summary-row__swatch"
                      :class="`inspect-type-summary-row__swatch--${row.kind}`"
                      aria-hidden="true"
                    />
                    <span class="inspect-type-summary-row__label">{{ row.label }}</span>
                    <span class="inspect-type-summary-row__count">{{ row.count }}</span>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 8. Outliers -->
            <q-expansion-item
              v-if="outlierSummaryItems.length"
              v-model="outliersExpanded"
              dense
              expand-separator
              icon="show_chart"
              label="Outliers"
              :caption="outlierSectionCaption"
              class="inspect-outliers-expansion"
            >
              <q-card
                flat
                bordered
                class="inspect-actions-card q-ma-sm"
              >
                <q-card-section class="q-pa-sm">
                  <p class="inspect-outlier-intro q-mb-md">
                    Outliers are values that sit far from most others in a column.
                    They are not always mistakes — sometimes they reflect real but
                    rare results worth a closer look.
                  </p>
                  <div class="inspect-outlier-grid">
                    <div
                      v-for="item in outlierSummaryItems"
                      :key="item.column"
                      class="inspect-outlier-item"
                    >
                      <div class="inspect-outlier-item__heading row items-center no-wrap">
                        <q-icon
                          name="scatter_plot"
                          size="xs"
                          color="warning"
                          class="q-mr-xs"
                        />
                        <span class="inspect-action-list__column">{{ item.column }}</span>
                      </div>
                      <p class="inspect-outlier-item__summary">
                        {{ item.summaryLine }}
                      </p>
                      <div class="inspect-outlier-values">
                        <q-chip
                          v-for="(val, vi) in item.samples"
                          :key="`${item.column}-${vi}`"
                          dense
                          size="sm"
                          class="inspect-chip inspect-outlier-chip"
                        >
                          {{ val }}
                        </q-chip>
                      </div>
                      <p
                        v-if="item.remainingCount"
                        class="inspect-outlier-item__more text-caption q-ma-none"
                      >
                        and {{ item.remainingCount }} more
                      </p>
                    </div>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>

            <!-- 9. Numeric column analysis -->
            <q-expansion-item
              v-if="numericProfiles.length"
              v-model="numericExpanded"
              dense
              expand-separator
              icon="numbers"
              label="Numeric column analysis"
              :caption="numericExpansionCaption"
              class="inspect-numeric-expansion"
            >
              <div class="inspect-numeric-grid q-ma-sm q-pa-xs">
                <q-card
                  v-for="num in numericProfiles"
                  :key="num.column || num.name"
                  flat
                  bordered
                  class="inspect-detail-card"
                >
                  <q-card-section class="q-pb-xs">
                    <div class="text-subtitle2 text-weight-medium">
                      {{ num.column || num.name }}
                    </div>
                  </q-card-section>
                  <q-separator />
                  <q-card-section class="q-pt-sm">
                    <div class="row q-col-gutter-sm">
                      <div
                        v-for="stat in numericStatEntries(num)"
                        :key="stat.label"
                        class="col-6 col-sm-4 col-md-3"
                      >
                        <div class="text-caption text-grey-5">
                          {{ stat.label }}
                        </div>
                        <div class="text-body2">
                          {{ stat.value }}
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="numericPercentiles(num).length"
                      class="q-mt-md"
                    >
                      <div class="text-caption text-grey-5 q-mb-xs">
                        Percentiles
                      </div>
                      <div class="row q-col-gutter-xs">
                        <div
                          v-for="p in numericPercentiles(num)"
                          :key="p.label"
                          class="col-auto"
                        >
                          <q-chip
                            dense
                            size="sm"
                            class="inspect-chip"
                          >
                            {{ p.label }}: {{ p.value }}
                          </q-chip>
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="(num.outliers || []).length"
                      class="q-mt-sm"
                    >
                      <div class="text-caption text-grey-5 q-mb-xs">
                        Outliers ({{ num.outliers.length }})
                      </div>
                      <div class="inspect-outliers text-caption">
                        {{ formatOutlierPreview(num.outliers) }}
                      </div>
                    </div>
                  </q-card-section>
                </q-card>
              </div>
            </q-expansion-item>

            <!-- 10. Categorical & text analysis -->
            <q-expansion-item
              v-if="categoricalProfiles.length"
              v-model="categoricalExpanded"
              dense
              expand-separator
              icon="text_fields"
              label="Categorical & text analysis"
              :caption="categoricalExpansionCaption"
              class="inspect-categorical-expansion"
            >
              <div class="inspect-numeric-grid q-ma-sm q-pa-xs">
                <q-card
                  v-for="cat in categoricalProfiles"
                  :key="cat.column || cat.name"
                  flat
                  bordered
                  class="inspect-detail-card"
                >
                  <q-card-section>
                    <div class="row items-center q-mb-sm">
                      <span class="text-subtitle2 text-weight-medium col">
                        {{ cat.column || cat.name }}
                      </span>
                      <q-badge
                        v-if="cat.cardinality"
                        :color="cardinalityColor(cat.cardinality)"
                        :label="cat.cardinality"
                        class="q-ml-sm"
                      />
                      <span
                        v-if="cat.unique_count != null"
                        class="text-caption q-ml-sm"
                      >
                        {{ cat.unique_count }} unique
                      </span>
                    </div>
                    <q-markup-table
                      v-if="(cat.top_values || []).length"
                      dense
                      flat
                      class="inspect-table"
                    >
                      <thead>
                        <tr>
                          <th class="text-left">Value</th>
                          <th class="text-right">Count</th>
                          <th class="text-right">%</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="(tv, tvi) in cat.top_values"
                          :key="`${cat.column || cat.name}-${tvi}`"
                        >
                          <td class="text-left">{{ tv.value }}</td>
                          <td class="text-right">{{ tv.count ?? '—' }}</td>
                          <td class="text-right">{{ formatPct(tv.pct ?? tv.percentage) }}</td>
                        </tr>
                      </tbody>
                    </q-markup-table>
                    <div
                      v-if="(cat.near_duplicates || []).length"
                      class="q-mt-sm text-caption"
                    >
                      Near-duplicate categories:
                      <span
                        v-for="(nd, ni) in cat.near_duplicates"
                        :key="ni"
                        class="inspect-code-inline q-ml-xs"
                      >
                        {{ formatNearDuplicate(nd) }}
                      </span>
                    </div>
                  </q-card-section>
                </q-card>
              </div>
            </q-expansion-item>

            <!-- 11. Date & time analysis -->
            <q-expansion-item
              v-if="datetimeProfiles.length"
              v-model="datetimeExpanded"
              dense
              expand-separator
              icon="event"
              label="Date & time analysis"
              :caption="datetimeExpansionCaption"
              class="inspect-datetime-expansion"
            >
              <div class="inspect-numeric-grid q-ma-sm q-pa-xs">
                <q-card
                  v-for="dt in datetimeProfiles"
                  :key="dt.column || dt.name"
                  flat
                  bordered
                  class="inspect-detail-card"
                >
                  <q-card-section>
                    <div class="text-subtitle2 text-weight-medium q-mb-sm">
                      {{ dt.column || dt.name }}
                    </div>
                    <div
                      v-if="datetimeStatEntries(dt).length"
                      class="row q-col-gutter-sm"
                    >
                      <div
                        v-for="entry in datetimeStatEntries(dt)"
                        :key="entry.label"
                        class="col-12 col-sm-6"
                      >
                        <div class="text-caption text-grey-5">
                          {{ entry.label }}
                        </div>
                        <div class="text-body2">
                          {{ entry.value }}
                        </div>
                      </div>
                    </div>
                    <div
                      v-else
                      class="text-caption text-grey-5"
                    >
                      No detailed date statistics available for this column yet.
                    </div>
                  </q-card-section>
                </q-card>
              </div>
            </q-expansion-item>
            </q-list>
          </q-card>
        </div>

      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'InspectNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const overviewExpanded = ref(false);
const healthExpanded = ref(false);
const inventoryExpanded = ref(false);
const rankedMissingExpanded = ref(false);
const actionsExpanded = ref(false);
const emptyColumnsExpanded = ref(false);
const typeSummaryExpanded = ref(false);
const outliersExpanded = ref(false);
const numericExpanded = ref(false);
const categoricalExpanded = ref(false);
const datetimeExpanded = ref(false);
const healthDetailsExpanded = ref(false);

function formatPct(v) {
  if (v == null || v === '') return '—';

  const n = Number(v);

  if (Number.isNaN(n)) return String(v);

  // Accept 0–1 fractions (e.g. 0.92) or 0–100 percentages (e.g. 92).
  const pct = n > 0 && n <= 1 ? n * 100 : n;
  return `${pct.toFixed(1)}%`;
}

function formatMemory(val) {
  if (val == null) return '—';

  const bytes = Number(val);
  if (Number.isNaN(bytes)) return String(val);

  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

function formatNumber(v) {
  if (v == null) return '—';
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  if (Math.abs(n) >= 1e6 || (Math.abs(n) < 0.001 && n !== 0)) return n.toExponential(3);
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/\.?0+$/, '');
}

function severityLevel(s) {
  return String(s || 'low').toLowerCase();
}

function normalizeMissingPct(pct) {
  if (pct == null) return 0;
  const n = Number(pct);
  if (Number.isNaN(n)) return 0;
  return n <= 1 ? n : n / 100;
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

/** Backend profile payload: `response_data.profile` (or legacy `data_profile`). */
const profile = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd || typeof rd !== 'object') return null;
  return rd.profile ?? rd.data_profile ?? null;
});

const hasProfile = computed(() => profile.value != null && typeof profile.value === 'object');

const overviewCards = computed(() => {
  const o = profile.value?.overview ?? {};
  const fmt = (v, suffix = '') => (v == null || v === '' ? '—' : `${v}${suffix}`);
  return [
    { key: 'rows', label: 'Rows', value: fmt(o.row_count ?? o.rows) },
    { key: 'cols', label: 'Columns', value: fmt(o.column_count ?? o.columns) },
    { key: 'mem', label: 'Memory (approx.)', value: o.memory_mb != null ? `${o.memory_mb} MB` : '—' },
    { key: 'dup', label: 'Duplicate rows', value: fmt(o.duplicate_rows) },
    { key: 'miss', label: 'Missing values (total)', value: fmt(o.missing_values_total ?? o.missing_total) },
    {
      key: 'complete',
      label: 'Completeness',
      value: o.completeness_pct != null ? formatPct(o.completeness_pct) : '—',
    },
  ];
});

const overviewExpansionCaption = computed(() => {
  const o = profile.value?.overview ?? {};
  const parts = [];
  const rows = o.row_count ?? o.rows;
  const cols = o.column_count ?? o.columns;
  if (rows != null) parts.push(`${rows} rows`);
  if (cols != null) parts.push(`${cols} columns`);
  if (o.completeness_pct != null) parts.push(`${formatPct(o.completeness_pct)} complete`);
  return parts.join(' · ');
});

const columnRows = computed(() => {
  const cols = profile.value?.columns;
  if (Array.isArray(cols) && cols.length) return cols;
  return (availableColumns.value || []).map((name) => ({ name }));
});

const columnInventoryCaption = computed(() => {
  const n = columnRows.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'}` : 'No columns';
});

const TYPE_KIND_RULES = [
  {
    kind: 'url',
    match: (t) => ['url', 'uri', 'link', 'hyperlink'].some((k) => t === k || t.includes(k)),
  },
  {
    kind: 'date',
    match: (t) => ['datetime64', 'datetime', 'timestamp', 'timedelta', 'date', 'time']
      .some((k) => t === k || t.startsWith(k)),
  },
  {
    kind: 'category',
    match: (t) => ['category', 'categorical', 'factor', 'bool', 'boolean']
      .some((k) => t === k || t.startsWith(k)),
  },
  {
    kind: 'number',
    match: (t) => [
      'int', 'integer', 'int8', 'int16', 'int32', 'int64',
      'uint', 'float', 'float16', 'float32', 'float64', 'double',
      'decimal', 'number', 'numeric',
    ].some((k) => t === k || t.startsWith(k)),
  },
  {
    kind: 'text',
    match: (t) => ['string', 'str', 'text', 'object', 'unicode', 'varchar', 'char']
      .some((k) => t === k || t.startsWith(k)),
  },
];

function normalizeRawType(rawType) {
  return String(rawType || '')
    .toLowerCase()
    .replace(/\[.*\]/, '')
    .trim();
}

function formatRawTypeLabel(rawType) {
  if (rawType == null || rawType === '') return '—';
  return String(rawType);
}

function resolveTypeKind(rawType) {
  const normalized = normalizeRawType(rawType);
  if (!normalized || normalized === '—') return 'unknown';
  const rule = TYPE_KIND_RULES.find((r) => r.match(normalized));
  return rule?.kind ?? 'unknown';
}

function isPandasDatetimeType(rawType) {
  const normalized = normalizeRawType(rawType);
  if (!normalized || normalized === '—') return false;

  if (normalized.startsWith('datetime64')) return true;
  if (normalized.startsWith('timedelta64')) return true;
  if (normalized.startsWith('period[')) return true;
  if (normalized.startsWith('datetime[')) return true;

  return false;
}

function isPandasDatetimeColumn(column) {
  const inferred = column.inferred_type ?? column.dtype_inferred;
  const actual = column.actual_type ?? column.dtype_actual ?? column.dtype;
  return isPandasDatetimeType(actual) || isPandasDatetimeType(inferred);
}

function normalizeDatetimeProfileList(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    return Object.entries(raw).map(([column, stats]) => ({
      column,
      ...(typeof stats === 'object' && stats != null ? stats : { value: stats }),
    }));
  }
  return [];
}

function deriveDatetimeProfilesFromColumns(columns) {
  return columns
    .filter(isPandasDatetimeColumn)
    .map((column) => ({
      column: column.name ?? column.column,
      min: column.min ?? column.earliest ?? null,
      max: column.max ?? column.latest ?? null,
      span: column.span ?? column.date_range_span ?? null,
      missing_invalid_count: column.missing_invalid_count ?? column.invalid_count ?? null,
      gap_detected: column.gap_detected ?? null,
      format_issues: column.format_issues ?? null,
      null_count: column.null_count ?? column.missing_count ?? null,
      null_pct: column.null_pct ?? column.missing_pct ?? null,
      unique_count: column.unique_count ?? column.nunique ?? null,
      inferred_type: column.inferred_type ?? column.dtype_inferred ?? null,
      actual_type: column.actual_type ?? column.dtype_actual ?? column.dtype ?? null,
      suggested_conversion: column.suggested_conversion ?? null,
    }));
}

function filterDatetimeProfilesByPandasDtype(profiles) {
  const byName = new Map(columnRows.value.map((c) => [c.name ?? c.column, c]));
  return profiles.filter((entry) => {
    const name = entry.column ?? entry.name;
    const column = byName.get(name);
    if (column) return isPandasDatetimeColumn(column);
    const dtype = entry.dtype ?? entry.actual_type ?? entry.inferred_type;
    return isPandasDatetimeType(dtype);
  });
}

function resolveTypeVisual(rawType) {
  return {
    kind: resolveTypeKind(rawType),
    label: formatRawTypeLabel(rawType),
    raw: rawType,
  };
}

function columnTypeVisual(column) {
  const inferredRaw = column.inferred_type ?? column.dtype_inferred ?? null;
  const actualRaw = column.actual_type ?? column.dtype_actual ?? column.dtype ?? null;
  const name = column.name ?? column.column ?? '—';

  return {
    name,
    inferredMeta: resolveTypeVisual(inferredRaw),
    actualMeta: resolveTypeVisual(actualRaw),
  };
}

const COLUMN_TYPE_SUMMARY_DEFS = [
  {
    kind: 'text',
    label: 'Text',
    keys: ['text', 'string', 'object', 'str', 'url'],
  },
  {
    kind: 'number',
    label: 'Numeric',
    keys: ['number', 'numeric', 'int', 'integer', 'float'],
  },
  {
    kind: 'date',
    label: 'Date',
    keys: ['date', 'datetime', 'time', 'timestamp'],
  },
  {
    kind: 'category',
    label: 'Category',
    keys: ['category', 'categorical', 'bool', 'boolean'],
  },
];

function parseBackendColumnTypeSummary(p) {
  if (!p) return null;

  const raw = p.column_type_summary
    ?? p.type_summary
    ?? p.overview?.column_type_summary
    ?? p.overview?.column_types
    ?? p.column_types;
  if (!raw) return null;

  if (Array.isArray(raw)) {
    return raw
      .map((item) => ({
        kind: item.kind ?? item.type ?? item.category ?? 'unknown',
        label: item.label ?? item.name ?? 'Other',
        count: Number(item.count ?? item.total ?? 0),
      }))
      .filter((item) => item.count > 0);
  }

  if (typeof raw === 'object') {
    const counts = {};
    Object.entries(raw).forEach(([key, value]) => {
      counts[String(key).toLowerCase()] = Number(value) || 0;
    });

    const rows = COLUMN_TYPE_SUMMARY_DEFS.map((def) => ({
      kind: def.kind,
      label: def.label,
      count: def.keys.reduce((sum, key) => sum + (counts[key] ?? 0), 0),
    })).filter((row) => row.count > 0);

    const known = COLUMN_TYPE_SUMMARY_DEFS.flatMap((def) => def.keys);
    const other = Object.entries(counts).reduce((sum, [key, count]) => (
      known.includes(key) ? sum : sum + count
    ), 0);
    if (other > 0) rows.push({ kind: 'unknown', label: 'Other', count: other });

    return rows.length ? rows : null;
  }

  return null;
}

function buildColumnTypeSummaryFromColumns(columns) {
  const counts = {
    text: 0, number: 0, date: 0, category: 0, unknown: 0,
  };

  columns.forEach((column) => {
    const inferred = column.inferred_type ?? column.dtype_inferred ?? null;
    let kind = resolveTypeKind(inferred);
    if (kind === 'url') kind = 'text';
    if (Object.prototype.hasOwnProperty.call(counts, kind)) counts[kind] += 1;
    else counts.unknown += 1;
  });

  const rows = COLUMN_TYPE_SUMMARY_DEFS
    .map((def) => ({ kind: def.kind, label: def.label, count: counts[def.kind] }))
    .filter((row) => row.count > 0);

  if (counts.unknown > 0) {
    rows.push({ kind: 'unknown', label: 'Other', count: counts.unknown });
  }

  return rows;
}

const columnTypeSummary = computed(() => {
  const backend = parseBackendColumnTypeSummary(profile.value);
  if (backend?.length) return backend;
  return buildColumnTypeSummaryFromColumns(columnRows.value);
});

const columnTypeSummaryExpansionCaption = computed(() => {
  const rows = columnTypeSummary.value.filter((r) => r.count > 0);
  if (!rows.length) return '';
  return rows.map((r) => `${r.label} ${r.count}`).join(' · ');
});

function typeChipClass(meta) {
  const kind = meta?.kind ?? 'unknown';
  return `inspect-type-chip inspect-type-chip--${kind}`;
}

function columnInventoryCell(row, col) {
  if (typeof col.field === 'function') return col.field(row);
  return row[col.field] ?? '—';
}

const columnTableColumns = [
  {
    name: 'name', label: 'Column', field: 'name', align: 'left', sortable: true,
  },
  {
    name: 'inferred_type',
    label: 'Inferred type',
    field: (r) => r.inferred_type ?? r.dtype_inferred ?? '—',
    align: 'left',
  },
  {
    name: 'actual_type',
    label: 'Stored type',
    field: (r) => r.actual_type ?? r.dtype_actual ?? r.dtype ?? '—',
    align: 'left',
  },
  {
    name: 'null_count',
    label: 'Nulls',
    field: (r) => r.null_count ?? r.missing_count ?? '—',
    align: 'right',
  },
  {
    name: 'null_pct',
    label: 'Null %',
    field: (r) => formatPct(r.null_pct ?? r.missing_pct),
    align: 'right',
  },
  {
    name: 'unique_count',
    label: 'Unique',
    field: (r) => r.unique_count ?? r.nunique ?? '—',
    align: 'right',
  },
  {
    name: 'memory',
    label: 'Memory',
    field: (r) => formatMemory(r.memory_bytes ?? r.memory_mb),
    align: 'right',
  },
  {
    name: 'type_mismatch',
    label: 'Wrong type',
    field: (r) => (r.type_mismatch ? 'Yes' : '—'),
    align: 'center',
  },
  {
    name: 'mixed_types',
    label: 'Mixed values',
    field: (r) => (r.mixed_types ? 'Yes' : '—'),
    align: 'center',
  },
  {
    name: 'suggested_conversion',
    label: 'Suggested conversion',
    field: (r) => r.suggested_conversion ?? '—',
    align: 'left',
  },
];

const numericProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const list = p.numeric_columns ?? p.numeric ?? p.numeric_analysis;
  return Array.isArray(list) ? list : [];
});

const numericExpansionCaption = computed(() => {
  const n = numericProfiles.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'}` : '';
});

const categoricalProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const list = p.categorical_columns ?? p.categorical ?? p.text_columns;
  return Array.isArray(list) ? list : [];
});

const categoricalExpansionCaption = computed(() => {
  const n = categoricalProfiles.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'}` : '';
});

const datetimeProfiles = computed(() => {
  const p = profile.value;
  if (!p) return [];
  const explicit = filterDatetimeProfilesByPandasDtype(
    normalizeDatetimeProfileList(
      p.datetime_columns
      ?? p.datetime
      ?? p.date_columns
      ?? p.temporal_columns
      ?? p.date_time_columns,
    ),
  );
  if (explicit.length) return explicit;
  return deriveDatetimeProfilesFromColumns(columnRows.value);
});

const datetimeExpansionCaption = computed(() => {
  const n = datetimeProfiles.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'}` : '';
});

const warnings = computed(() => {
  const w = profile.value?.warnings;
  return Array.isArray(w) ? w : [];
});

function pluralize(count, singular, plural = `${singular}s`) {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`;
}

function healthRating(score) {
  if (score >= 80) {
    return { label: 'Good', emoji: '🟢', color: 'positive' };
  }
  if (score >= 50) {
    return { label: 'Fair', emoji: '🟡', color: 'warning' };
  }
  return { label: 'Poor', emoji: '🔴', color: 'negative' };
}

const missingSection = computed(() => profile.value?.missing ?? {});

function deriveCompletelyEmptyColumns(missing, columns, overview) {
  const explicit = missing?.empty_columns;
  if (Array.isArray(explicit) && explicit.length) return explicit;

  const rowCount = overview?.row_count ?? overview?.rows;
  return columns
    .filter((c) => {
      const pct = normalizeMissingPct(c.null_pct ?? c.missing_pct ?? 0);
      if (pct >= 0.999) return true;
      if (rowCount != null && c.null_count != null) {
        return Number(c.null_count) >= Number(rowCount);
      }
      return false;
    })
    .map((c) => c.name ?? c.column)
    .filter(Boolean);
}

const missingLists = computed(() => ({
  sparse_columns: missingSection.value.sparse_columns ?? [],
  empty_columns: deriveCompletelyEmptyColumns(
    missingSection.value,
    columnRows.value,
    profile.value?.overview,
  ),
}));

const emptyColumnsExpansionCaption = computed(() => {
  const n = missingLists.value.empty_columns.length;
  return `${n} column${n === 1 ? '' : 's'}`;
});

function mapMissingColumnRow(c) {
  return {
    column: c.column ?? c.name,
    null_count: c.null_count ?? c.missing_count ?? 0,
    null_pct: c.null_pct ?? c.missing_pct ?? 0,
  };
}

function sortMissingColumnRows(rows, ranked) {
  if (!Array.isArray(ranked) || !ranked.length) {
    return [...rows].sort((a, b) => (b.null_pct ?? 0) - (a.null_pct ?? 0));
  }
  const order = new Map(ranked.map((name, i) => [name, i]));
  return [...rows].sort((a, b) => {
    const ai = order.get(a.column) ?? 999;
    const bi = order.get(b.column) ?? 999;
    if (ai !== bi) return ai - bi;
    return (b.null_pct ?? 0) - (a.null_pct ?? 0);
  });
}

const columnMissingRows = computed(() => {
  const byCol = missingSection.value.by_column ?? missingSection.value.per_column;
  if (Array.isArray(byCol) && byCol.length) {
    return sortMissingColumnRows(
      byCol.map(mapMissingColumnRow),
      missingSection.value.ranked_columns,
    );
  }

  if (columnRows.value.length) {
    return sortMissingColumnRows(
      columnRows.value.map((c) => mapMissingColumnRow({ ...c, name: c.name ?? c.column })),
      missingSection.value.ranked_columns,
    );
  }

  return [];
});

const rankedMissingRows = computed(() => {
  const ranked = missingSection.value.ranked_columns;
  if (!Array.isArray(ranked) || !ranked.length) return [];
  const byName = new Map(columnMissingRows.value.map((r) => [r.column, r]));
  return ranked
    .map((name) => byName.get(name))
    .filter((row) => row && normalizeMissingPct(row.null_pct) > 0);
});

const rankedMissingExpansionCaption = computed(() => {
  const n = rankedMissingRows.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'} ranked by severity` : '';
});

const imputationHints = computed(() => {
  const h = missingSection.value.imputation_hints ?? missingSection.value.imputation_suggestions;
  return Array.isArray(h) ? h : [];
});

const MISSING_ACTION_GROUP_DEFS = [
  {
    key: 'remove',
    title: 'Remove mostly-empty columns:',
    icon: 'delete_outline',
    iconColor: 'negative',
  },
  {
    key: 'review',
    title: 'Review columns with many missing values:',
    icon: 'visibility',
    iconColor: 'warning',
  },
  {
    key: 'fill',
    title: 'Fill small gaps:',
    icon: 'auto_fix_high',
    iconColor: 'primary',
  },
];

function normalizeImputationStrategy(strategy) {
  return String(strategy || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');
}

function classifyMissingAction(hint, nullPct) {
  const strategy = normalizeImputationStrategy(hint.strategy);

  if (['drop', 'drop_column', 'remove', 'delete', 'exclude'].some((s) => strategy.includes(s))) {
    return 'remove';
  }
  if (['review', 'flag', 'manual', 'investigate', 'warn'].some((s) => strategy.includes(s))) {
    return 'review';
  }
  if ([
    'mean', 'median', 'mode', 'ffill', 'bfill', 'forward_fill', 'backward_fill',
    'fill', 'impute', 'constant', 'zero', 'interpolate',
  ].some((s) => strategy.includes(s))) {
    return 'fill';
  }

  if (nullPct >= 0.5) return 'remove';
  if (nullPct >= 0.2) return 'review';
  if (nullPct > 0) return 'fill';
  return 'review';
}

function enrichImputationHint(hint) {
  const column = hint.column ?? hint.name;
  const byName = new Map(columnMissingRows.value.map((r) => [r.column, r]));
  const row = byName.get(column);
  const nullPct = normalizeMissingPct(
    hint.null_pct ?? hint.missing_pct ?? row?.null_pct ?? 0,
  );

  return {
    column,
    nullPct,
    actionKey: classifyMissingAction(hint, nullPct),
  };
}

const missingActionGroups = computed(() => {
  if (!imputationHints.value.length) return [];

  const buckets = new Map(MISSING_ACTION_GROUP_DEFS.map((def) => [def.key, []]));
  imputationHints.value.forEach((hint) => {
    const item = enrichImputationHint(hint);
    buckets.get(item.actionKey)?.push(item);
  });

  return MISSING_ACTION_GROUP_DEFS
    .map((def) => ({
      ...def,
      items: (buckets.get(def.key) || []).sort((a, b) => b.nullPct - a.nullPct),
    }))
    .filter((group) => group.items.length);
});

const missingActionsCaption = computed(() => {
  const groups = missingActionGroups.value.length;
  const cols = imputationHints.value.length;
  return `${groups} action${groups === 1 ? '' : 's'} · ${cols} column${cols === 1 ? '' : 's'}`;
});

function warningColumns(w) {
  if (Array.isArray(w.columns)) return w.columns;
  if (w.column) return [w.column];
  if (Array.isArray(w.affected_columns)) return w.affected_columns;
  return [];
}

const WARNING_CATALOG = {
  mixed_types: {
    title: 'Column contains inconsistent values',
    titlePlural: 'Columns contain inconsistent values',
    explanation: 'Contains both text and numeric-style values.',
  },
  mixed_type: {
    title: 'Column contains inconsistent values',
    titlePlural: 'Columns contain inconsistent values',
    explanation: 'Contains both text and numeric-style values.',
  },
  mixed_type_column: {
    title: 'Column contains inconsistent values',
    titlePlural: 'Columns contain inconsistent values',
    explanation: 'Contains both text and numeric-style values.',
  },
  type_mismatch: {
    title: 'Column may have wrong data type',
    titlePlural: 'Columns may have wrong data types',
    explanation: 'The stored type may not match how the values actually look.',
  },
  invalid_numeric: {
    title: 'Some values cannot be treated as numbers',
    titlePlural: 'Some values cannot be treated as numbers',
    explanation: 'Text or symbols appear where numbers are expected.',
  },
  invalid_numeric_parsing: {
    title: 'Some values cannot be treated as numbers',
    titlePlural: 'Some values cannot be treated as numbers',
    explanation: 'Text or symbols appear where numbers are expected.',
  },
  numeric_parse_failure: {
    title: 'Some values cannot be treated as numbers',
    titlePlural: 'Some values cannot be treated as numbers',
    explanation: 'Text or symbols appear where numbers are expected.',
  },
  excessive_missing: {
    title: 'Many values are missing',
    titlePlural: 'Many values are missing',
    explanation: 'A large share of cells in this column are empty.',
  },
  high_missing: {
    title: 'Many values are missing',
    titlePlural: 'Many values are missing',
    explanation: 'A large share of cells in this column are empty.',
  },
  high_null_pct: {
    title: 'Many values are missing',
    titlePlural: 'Many values are missing',
    explanation: 'A large share of cells in this column are empty.',
  },
  missing_values: {
    title: 'Some values are missing',
    titlePlural: 'Some values are missing',
    explanation: 'Empty cells were found in this column.',
  },
  duplicate_rows: {
    title: 'Duplicate rows found',
    titlePlural: 'Duplicate rows found',
    explanation: 'Some rows appear more than once in the dataset.',
  },
  duplicate_row: {
    title: 'Duplicate rows found',
    titlePlural: 'Duplicate rows found',
    explanation: 'Some rows appear more than once in the dataset.',
  },
  sparse_column: {
    title: 'Column is mostly empty',
    titlePlural: 'Columns are mostly empty',
    explanation: 'Most cells in this column have no value.',
  },
  empty_column: {
    title: 'Column is completely empty',
    titlePlural: 'Columns are completely empty',
    explanation: 'Every cell in this column is blank.',
  },
  constant_column: {
    title: 'Column has only one value',
    titlePlural: 'Columns have only one value',
    explanation: 'Every row contains the same value in this column.',
  },
  high_cardinality: {
    title: 'Column has too many unique values',
    titlePlural: 'Columns have too many unique values',
    explanation: 'Almost every row has a different value, which may be hard to analyze.',
  },
  near_duplicate_categories: {
    title: 'Similar category labels found',
    titlePlural: 'Similar category labels found',
    explanation: 'Some labels look almost the same and may need standardizing.',
  },
  invalid_date: {
    title: 'Some dates could not be read',
    titlePlural: 'Some dates could not be read',
    explanation: 'Date values use an unexpected or inconsistent format.',
  },
  invalid_datetime: {
    title: 'Some dates could not be read',
    titlePlural: 'Some dates could not be read',
    explanation: 'Date values use an unexpected or inconsistent format.',
  },
  future_date: {
    title: 'Some dates are in the future',
    titlePlural: 'Some dates are in the future',
    explanation: 'Dates were found that are later than today.',
  },
  date_gap: {
    title: 'Dates have irregular gaps',
    titlePlural: 'Dates have irregular gaps',
    explanation: 'Some expected dates or time periods appear to be missing.',
  },
  leading_whitespace: {
    title: 'Values have extra spaces at the start',
    titlePlural: 'Values have extra spaces at the start',
    explanation: 'Some text values begin with spaces that may cause mismatches.',
  },
  trailing_whitespace: {
    title: 'Values have extra spaces at the end',
    titlePlural: 'Values have extra spaces at the end',
    explanation: 'Some text values end with spaces that may cause mismatches.',
  },
  unexpected_negative: {
    title: 'Unexpected negative values found',
    titlePlural: 'Unexpected negative values found',
    explanation: 'Negative numbers appear where they may not make sense.',
  },
  zero_variance: {
    title: 'Column has no variation',
    titlePlural: 'Columns have no variation',
    explanation: 'All values are identical or nearly identical.',
  },
  imbalanced_category: {
    title: 'One category dominates this column',
    titlePlural: 'One category dominates these columns',
    explanation: 'A single category makes up most of the rows.',
  },
  encoding_issue: {
    title: 'Some characters may be garbled',
    titlePlural: 'Some characters may be garbled',
    explanation: 'Text may have been saved with the wrong character encoding.',
  },
  boolean_inconsistent: {
    title: 'Yes/no values are inconsistent',
    titlePlural: 'Yes/no values are inconsistent',
    explanation: 'True and false appear in several different formats.',
  },
  id_not_unique: {
    title: 'ID column has duplicate values',
    titlePlural: 'ID columns have duplicate values',
    explanation: 'Values that should be unique appear more than once.',
  },
  scientific_notation: {
    title: 'Numbers use scientific notation',
    titlePlural: 'Numbers use scientific notation',
    explanation: 'Some values are written in a format like 1.2e+05.',
  },
};

const MESSAGE_WARNING_PATTERNS = [
  {
    test: (m) => m.includes('mixed-type') || m.includes('mixed type'),
    entry: WARNING_CATALOG.mixed_types,
  },
  {
    test: (m) => m.includes('type mismatch'),
    entry: WARNING_CATALOG.type_mismatch,
  },
  {
    test: (m) => m.includes('invalid numeric') || m.includes('numeric parsing'),
    entry: WARNING_CATALOG.invalid_numeric_parsing,
  },
  {
    test: (m) => m.includes('excessive missing') || m.includes('high null'),
    entry: WARNING_CATALOG.excessive_missing,
  },
  {
    test: (m) => m.includes('missing value') || m.includes('null'),
    entry: WARNING_CATALOG.missing_values,
  },
  {
    test: (m) => m.includes('duplicate row'),
    entry: WARNING_CATALOG.duplicate_rows,
  },
  {
    test: (m) => m.includes('sparse'),
    entry: WARNING_CATALOG.sparse_column,
  },
  {
    test: (m) => m.includes('empty column') || m.includes('completely empty'),
    entry: WARNING_CATALOG.empty_column,
  },
  {
    test: (m) => m.includes('constant column') || m.includes('single value'),
    entry: WARNING_CATALOG.constant_column,
  },
  {
    test: (m) => m.includes('high cardinality'),
    entry: WARNING_CATALOG.high_cardinality,
  },
  {
    test: (m) => m.includes('near-duplicate') || m.includes('near duplicate'),
    entry: WARNING_CATALOG.near_duplicate_categories,
  },
  {
    test: (m) => m.includes('invalid date') || m.includes('date parsing'),
    entry: WARNING_CATALOG.invalid_date,
  },
  {
    test: (m) => m.includes('future date'),
    entry: WARNING_CATALOG.future_date,
  },
  {
    test: (m) => m.includes('whitespace'),
    entry: WARNING_CATALOG.leading_whitespace,
  },
  {
    test: (m) => m.includes('negative'),
    entry: WARNING_CATALOG.unexpected_negative,
  },
  {
    test: (m) => m.includes('zero variance') || m.includes('no variation'),
    entry: WARNING_CATALOG.zero_variance,
  },
  {
    test: (m) => m.includes('imbalanced'),
    entry: WARNING_CATALOG.imbalanced_category,
  },
  {
    test: (m) => m.includes('encoding'),
    entry: WARNING_CATALOG.encoding_issue,
  },
  {
    test: (m) => m.includes('not unique') || m.includes('duplicate id'),
    entry: WARNING_CATALOG.id_not_unique,
  },
];

function resolveWarningCatalogEntry(w) {
  const code = String(w.code || '').toLowerCase().replace(/-/g, '_');
  if (WARNING_CATALOG[code]) return WARNING_CATALOG[code];

  const msg = String(w.message || w.code || '').toLowerCase();
  const pattern = MESSAGE_WARNING_PATTERNS.find((p) => p.test(msg));
  if (pattern) return pattern.entry;

  return null;
}

function friendlyWarningTitle(w, columnCount = 1) {
  const entry = resolveWarningCatalogEntry(w);
  if (entry) {
    return columnCount > 1 ? entry.titlePlural : entry.title;
  }
  return w.message || w.code || 'Data quality issue';
}

function friendlyWarningExplanation(w) {
  const entry = resolveWarningCatalogEntry(w);
  if (entry?.explanation) return entry.explanation;

  const raw = String(w.explanation || '').trim();
  if (!raw) return '';

  const lower = raw.toLowerCase();
  const pattern = MESSAGE_WARNING_PATTERNS.find((p) => p.test(lower));
  if (pattern?.entry?.explanation) return pattern.entry.explanation;

  return raw;
}

function warningGroupKey(w) {
  if (w.code) return String(w.code).toLowerCase();
  const entry = resolveWarningCatalogEntry(w);
  if (entry) {
    const match = MESSAGE_WARNING_PATTERNS.find((p) => p.entry === entry);
    if (match) return match.entry.title;
  }
  return String(w.message || 'quality_issue').toLowerCase().trim();
}

function maxSeverity(a, b) {
  const rank = {
    low: 0, medium: 1, high: 2, critical: 3,
  };
  const av = rank[severityLevel(a)] ?? 0;
  const bv = rank[severityLevel(b)] ?? 0;
  return av >= bv ? a : b;
}

function isOutlierWarning(w) {
  const code = String(w.code || '').toLowerCase().replace(/-/g, '_');
  if (['suspicious_outliers', 'suspicious_outlier', 'numeric_outliers', 'outliers'].includes(code)) {
    return true;
  }
  const msg = String(w.message || '').toLowerCase();
  return msg.includes('outlier')
    || msg.includes('suspicious outlier')
    || (msg.includes('unusual') && (msg.includes('large') || msg.includes('small')));
}

function isOutlierHealthConcern(text) {
  const lower = String(text || '').toLowerCase();
  return lower.includes('unusually large or small')
    || lower.includes('large or small values')
    || (lower.includes('outlier') && lower.includes('values'));
}

function groupWarnings(list) {
  const groups = new Map();

  list.forEach((w) => {
    const key = warningGroupKey(w);
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title: '',
        code: w.code,
        severity: w.severity,
        explanation: '',
        columns: [],
        count: 0,
      });
    }

    const group = groups.get(key);
    group.count += 1;
    group.columns.push(...warningColumns(w));
    group.severity = maxSeverity(group.severity, w.severity);
    if (!group.explanation) {
      group.explanation = friendlyWarningExplanation(w);
    }
  });

  return [...groups.values()].map((group) => {
    const columns = [...new Set(group.columns.filter(Boolean))];
    const sample = warnings.value.find(
      (w) => warningGroupKey(w) === group.key,
    ) ?? { code: group.code, message: group.key };
    return {
      ...group,
      title: friendlyWarningTitle(sample, columns.length || group.count),
      explanation: group.explanation || friendlyWarningExplanation(sample),
      columns,
      columnCount: columns.length,
    };
  });
}

const healthGroupedWarnings = computed(() => groupWarnings(
  warnings.value.filter((w) => !isOutlierWarning(w)),
));

const healthGroupedWarningsExpansionLabel = computed(() => {
  const grouped = healthGroupedWarnings.value.length;
  const total = warnings.value.filter((w) => !isOutlierWarning(w)).length;
  if (!grouped) return '';
  if (grouped === total) {
    return `View all ${total} technical detail${total === 1 ? '' : 's'}`;
  }
  return `View ${grouped} grouped issue${grouped === 1 ? '' : 's'} (${total} checks)`;
});

function formatAffectedColumnsPreview(columns, limit = 8) {
  if (!columns.length) return '';
  if (columns.length <= limit) return columns.join(', ');
  const shown = columns.slice(0, limit).join(', ');
  return `${shown}, … +${columns.length - limit} more`;
}

function buildDataHealthSummary() {
  const p = profile.value;
  if (!p) {
    return {
      score: 0, label: 'Poor', emoji: '🔴', color: 'negative', positives: [], concerns: [],
    };
  }

  const backendHealth = p.health ?? p.data_health;
  if (backendHealth && typeof backendHealth === 'object') {
    const score = Math.round(Number(backendHealth.score ?? backendHealth.health_score ?? 0));
    const rating = healthRating(score);
    return {
      score: Math.max(0, Math.min(100, score)),
      label: backendHealth.label ?? backendHealth.rating ?? rating.label,
      emoji: backendHealth.emoji ?? rating.emoji,
      color: rating.color,
      positives: Array.isArray(backendHealth.positives) ? backendHealth.positives : [],
      concerns: (Array.isArray(backendHealth.concerns ?? backendHealth.warnings_summary)
        ? (backendHealth.concerns ?? backendHealth.warnings_summary)
        : []
      ).filter((item) => !isOutlierHealthConcern(item)),
    };
  }

  const overview = p.overview ?? {};
  const positives = [];
  const concerns = [];
  let score = 100;

  const duplicateRows = Number(overview.duplicate_rows ?? 0);
  if (duplicateRows === 0) {
    positives.push('No duplicate rows');
  } else {
    concerns.push(`${pluralize(duplicateRows, 'duplicate row')} found`);
    score -= Math.min(20, 8 + Math.floor(duplicateRows / 10));
  }

  const totalColumns = columnRows.value.length
    || Number(overview.column_count ?? overview.columns ?? 0);
  const mixedTypeColumns = columnRows.value.filter((c) => c.mixed_types);
  const mismatchColumns = columnRows.value.filter((c) => c.type_mismatch);
  const typeIssueCount = new Set(
    [...mixedTypeColumns, ...mismatchColumns].map((c) => c.name ?? c.column),
  ).size;

  if (typeIssueCount === 0) {
    positives.push(totalColumns <= 1
      ? 'Column has a valid type'
      : 'All columns have consistent types');
  } else if (typeIssueCount <= Math.max(1, Math.floor(totalColumns * 0.25))) {
    positives.push('Most columns have valid types');
  }

  if (mixedTypeColumns.length) {
    concerns.push(`${pluralize(mixedTypeColumns.length, 'column')} contain inconsistent values`);
    score -= mixedTypeColumns.length * 3;
  }
  if (mismatchColumns.length) {
    concerns.push(`${pluralize(mismatchColumns.length, 'column')} may have wrong data types`);
    score -= mismatchColumns.length * 2;
  }

  const excessiveMissing = columnMissingRows.value.filter(
    (row) => normalizeMissingPct(row.null_pct ?? row.missing_pct) >= 0.2,
  );
  if (excessiveMissing.length) {
    concerns.push(`${pluralize(excessiveMissing.length, 'column')} are missing many values`);
    score -= excessiveMissing.length * 4;
  }

  const emptyColumns = missingLists.value.empty_columns?.length ?? 0;
  if (emptyColumns) {
    concerns.push(`${pluralize(emptyColumns, 'column')} ${emptyColumns === 1 ? 'is' : 'are'} completely empty`);
    score -= emptyColumns * 6;
  }

  const sparseColumns = missingLists.value.sparse_columns?.length ?? 0;
  if (sparseColumns && !excessiveMissing.length) {
    concerns.push(`${pluralize(sparseColumns, 'column')} are sparsely populated`);
    score -= sparseColumns * 2;
  }

  const completeness = overview.completeness_pct;
  const isMostlyComplete = completeness != null && excessiveMissing.length === 0;
  if (isMostlyComplete && completeness >= 95 && emptyColumns === 0) {
    positives.push('Data is highly complete');
  } else if (isMostlyComplete && completeness >= 80) {
    positives.push('Most values are present');
  }

  warnings.value.forEach((w) => {
    const cols = warningColumns(w);
    const code = String(w.code || '').toLowerCase();
    const msg = String(w.message || '').toLowerCase();
    const text = `${code} ${msg}`;
    const sev = severityLevel(w.severity);
    const plainTitle = friendlyWarningTitle(w, cols.length || 1);

    if (text.includes('duplicate') && duplicateRows === 0) {
      concerns.push(plainTitle);
      score -= sev === 'high' ? 8 : 4;
    } else if ((text.includes('mixed') || text.includes('inconsistent')) && !mixedTypeColumns.length) {
      const label = cols.length
        ? `${pluralize(cols.length, 'column')} contain inconsistent values`
        : plainTitle;
      if (!concerns.includes(label)) concerns.push(label);
      score -= sev === 'high' ? 4 : 2;
    } else if ((text.includes('mismatch') || text.includes('wrong data type'))
      && !mismatchColumns.length) {
      const label = cols.length
        ? `${pluralize(cols.length, 'column')} may have wrong data types`
        : plainTitle;
      if (!concerns.some((c) => c.includes('wrong data type'))) concerns.push(label);
      score -= sev === 'high' ? 4 : 2;
    } else if ((text.includes('invalid numeric') || text.includes('numeric parsing'))
      && !concerns.some((c) => c.includes('treated as numbers'))) {
      concerns.push(plainTitle);
      score -= sev === 'high' ? 4 : 2;
    } else if ((text.includes('missing') || text.includes('null') || text.includes('sparse'))
      && !excessiveMissing.length) {
      const label = cols.length
        ? `${pluralize(cols.length, 'column')} are missing values`
        : plainTitle;
      if (!concerns.some((c) => c.includes('missing'))) concerns.push(label);
      score -= sev === 'high' ? 4 : 2;
    } else if (isOutlierWarning(w)) {
      // Outliers are informational — see the Outliers section, not data health.
    } else if (!concerns.includes(plainTitle) && plainTitle !== 'Data quality issue') {
      concerns.push(plainTitle);
      score -= sev === 'high' ? 3 : sev === 'medium' ? 2 : 1;
    }
  });

  const filteredConcerns = concerns.filter((item) => !isOutlierHealthConcern(item));

  if (!positives.length && !filteredConcerns.length) {
    positives.push('No major issues detected');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const rating = healthRating(score);

  return {
    score,
    label: rating.label,
    emoji: rating.emoji,
    color: rating.color,
    positives,
    concerns: filteredConcerns,
  };
}

const dataHealth = computed(() => buildDataHealthSummary());

const healthExpansionCaption = computed(() => {
  const h = dataHealth.value;
  return `${h.emoji} ${h.label} · ${h.score}/100`;
});

const dataframeResponseData = computed(() => (
  nodeItem.value?.response_data ?? sourceNodeItem.value?.response_data
));

const hasDataframePreview = computed(
  () => hasTablePreviewData(dataframeResponseData.value),
);

function formatSeverity(s) {
  const v = severityLevel(s);
  return v.charAt(0).toUpperCase() + v.slice(1);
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

function cardinalityColor(card) {
  const v = String(card || '').toLowerCase();
  if (v === 'high') return 'negative';
  if (v === 'medium') return 'warning';
  return 'positive';
}

function numericStatEntries(num) {
  const keys = [
    ['mean', 'Mean'],
    ['median', 'Median'],
    ['std', 'Std dev'],
    ['min', 'Min'],
    ['max', 'Max'],
  ];
  return keys
    .filter(([k]) => num[k] != null)
    .map(([k, label]) => ({ label, value: formatNumber(num[k]) }));
}

function numericPercentiles(num) {
  const p = num.percentiles ?? num;
  const map = [
    ['p5', 'P5'], ['p25', 'P25'], ['p50', 'P50'], ['p75', 'P75'], ['p95', 'P95'],
  ];
  return map
    .filter(([k]) => p[k] != null)
    .map(([k, label]) => ({ label, value: formatNumber(p[k]) }));
}

function formatOutlierValuePlain(outlier) {
  if (typeof outlier === 'object' && outlier != null) {
    const raw = outlier.value ?? outlier.val;
    if (raw == null) return String(outlier);
    const n = Number(raw);
    return Number.isNaN(n) ? String(raw) : formatNumber(n);
  }
  const n = Number(outlier);
  return Number.isNaN(n) ? String(outlier) : formatNumber(n);
}

function formatOutlierPreview(outliers) {
  const slice = outliers.slice(0, 8);
  const parts = slice.map((o) => formatOutlierValuePlain(o));
  const tail = outliers.length > 8 ? ` … +${outliers.length - 8} more` : '';
  return parts.join(', ') + tail;
}

function buildOutlierSummaryItem(numericProfile) {
  const column = numericProfile.column || numericProfile.name;
  const outliers = numericProfile.outliers || [];
  const count = outliers.length;
  const sampleLimit = 6;
  const samples = outliers.slice(0, sampleLimit).map(formatOutlierValuePlain);

  return {
    column,
    count,
    samples,
    remainingCount: Math.max(0, count - samples.length),
    summaryLine: count === 1
      ? '1 outlier in this column — far from the typical range'
      : `${count} outliers in this column — far from the typical range`,
  };
}

const outlierSummaryItems = computed(() => numericProfiles.value
  .filter((n) => (n.outliers || []).length > 0)
  .map(buildOutlierSummaryItem));

const outlierSectionCaption = computed(() => {
  const n = outlierSummaryItems.value.length;
  return n ? `${n} column${n === 1 ? '' : 's'} with outliers` : '';
});

function datetimeStatEntries(dt) {
  const entries = [];
  if (dt.min != null) entries.push({ label: 'Earliest', value: dt.min });
  if (dt.max != null) entries.push({ label: 'Latest', value: dt.max });
  const span = dt.span ?? dt.date_range_span;
  if (span != null) entries.push({ label: 'Span', value: span });
  if (dt.missing_invalid_count != null) {
    entries.push({ label: 'Missing / invalid dates', value: dt.missing_invalid_count });
  }
  if (dt.gap_detected != null) {
    entries.push({
      label: 'Irregular intervals',
      value: dt.gap_detected ? 'Detected' : 'None detected',
    });
  }
  if (dt.format_issues) {
    entries.push({ label: 'Format issues', value: String(dt.format_issues) });
  }
  if (dt.unique_count != null) {
    entries.push({ label: 'Unique values', value: dt.unique_count });
  }
  const nullPct = dt.null_pct ?? dt.missing_pct;
  if (nullPct != null && normalizeMissingPct(nullPct) > 0) {
    entries.push({ label: 'Missing values', value: formatPct(nullPct) });
  }
  if (dt.suggested_conversion) {
    entries.push({ label: 'Suggested type', value: String(dt.suggested_conversion) });
  }
  if (dt.inferred_type) {
    entries.push({ label: 'Inferred type', value: formatRawTypeLabel(dt.inferred_type) });
  }
  if (dt.actual_type) {
    entries.push({ label: 'Stored type', value: formatRawTypeLabel(dt.actual_type) });
  }
  return entries;
}

function formatNearDuplicate(nd) {
  if (Array.isArray(nd)) return nd.join(' ≈ ');
  if (typeof nd === 'object' && nd != null) {
    return `${nd.a ?? nd[0]} ≈ ${nd.b ?? nd[1]}`;
  }
  return String(nd);
}

function missingBarValue(row) {
  return normalizeMissingPct(row.null_pct ?? row.missing_pct);
}

function missingBarColor(row) {
  const v = missingBarValue(row);
  if (v >= 0.5) return 'negative';
  if (v >= 0.2) return 'warning';
  return 'primary';
}

async function handleApply() {
  if (!nodeItem.value || !sourceNodeItem.value) return;

  applying.value = true;
  try {
    nodeItem.value.formData = {
      node_item_id: nodeItem.value.id,
      input_data: sourceNodeItem.value.response_data || {},
    };
    await editorStore.editNodeItemFormData(nodeItem.value);
    $q.notify({ type: 'positive', message: 'Inspection applied successfully' });
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply inspection',
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
  } finally {
    applying.value = false;
  }
}

function resetInspectLocalState() {
  overviewExpanded.value = false;
  healthExpanded.value = false;
  inventoryExpanded.value = false;
  rankedMissingExpanded.value = false;
  actionsExpanded.value = false;
  emptyColumnsExpanded.value = false;
  typeSummaryExpanded.value = false;
  outliersExpanded.value = false;
  numericExpanded.value = false;
  categoricalExpanded.value = false;
  datetimeExpanded.value = false;
  healthDetailsExpanded.value = false;

  const item = nodeItem.value;
  if (!item?.response_data) return;
  const rd = { ...item.response_data };
  delete rd.profile;
  delete rd.data_profile;
  item.response_data = rd;
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: resetInspectLocalState,
  buildFormPayload: () => ({ node_item_id: nodeItem.value.id }),
  isBusy: applying,
  successMessage: 'Inspection configuration cleared',
});

defineExpose({ clearConfiguration });
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}

.inspect-overview-wrap {
  width: 100%;
}

.inspect-overview-shell {
  width: 100%;
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.inspect-overview-list {
  padding: 0;
  background: transparent;
}

.inspect-overview-list :deep(.q-expansion-item__content) {
  overflow: visible;
}

.inspect-health-details-list {
  padding: 0;
  background: transparent;
}

.inspect-overview-expansion,
.inspect-health-expansion,
.inspect-inventory-expansion,
.inspect-ranked-missing-expansion,
.inspect-actions-expansion,
.inspect-empty-columns-expansion,
.inspect-type-summary-expansion,
.inspect-outliers-expansion,
.inspect-numeric-expansion,
.inspect-categorical-expansion,
.inspect-datetime-expansion {
  background: rgba(2, 6, 23, 0.22);
}

.inspect-numeric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 12px;
  width: 100%;
}

.inspect-metric-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  height: 100%;
}

.inspect-metric-card__label {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.65));
}

.inspect-metric-card__value {
  color: var(--enp-text-bright, #f1f5f9);
}

.inspect-detail-card {
  background: rgba(2, 6, 23, 0.28);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.inspect-table {
  background: transparent;
  color: var(--enp-text, #e2e8f0);

  :deep(.q-table__top),
  :deep(.q-table__bottom) {
    background: transparent;
    color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
  }

  :deep(.q-table__card) {
    background: transparent;
    box-shadow: none;
  }

  :deep(.q-table__middle),
  :deep(table) {
    background: #0f172a;
    color: var(--enp-text, #e2e8f0);
  }

  :deep(table) {
    border-collapse: collapse;
  }

  :deep(thead tr) {
    background: rgba(30, 41, 59, 0.95);
  }

  :deep(th) {
    font-weight: 600;
    color: #f1f5f9;
    border-color: rgba(148, 163, 184, 0.2);
    background: rgba(30, 41, 59, 0.95);
  }

  :deep(td) {
    color: var(--enp-text, #e2e8f0);
    border-color: rgba(148, 163, 184, 0.2);
  }

  :deep(tbody tr:nth-child(even)) {
    background: rgba(30, 41, 59, 0.32);
  }

  :deep(tbody tr:hover td) {
    background: rgba(56, 189, 248, 0.08);
  }
}

.inspect-chip {
  background: rgba(15, 23, 42, 0.8) !important;
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.inspect-code-inline {
  font-family: Consolas, 'Courier New', monospace;
  font-size: 0.9em;
  color: var(--enp-code, #cbd5e1);
}

.inspect-warnings-list {
  border-radius: var(--enp-radius-sm, 10px);
  background: rgba(2, 6, 23, 0.28);
}

.inspect-health-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.inspect-health-card__emoji {
  font-size: 1.5rem;
  line-height: 1;
}

.inspect-health-card__score {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.inspect-health-insights {
  list-style: none;
}

.inspect-health-insight {
  display: flex;
  align-items: flex-start;
  gap: 2px;
  padding: 4px 0;
  font-size: 0.9rem;
  line-height: 1.4;
}

.inspect-health-insight--ok {
  color: var(--enp-text, #e2e8f0);
}

.inspect-health-insight--warn {
  color: var(--enp-text, #e2e8f0);
}

.inspect-health-details {
  background: rgba(2, 6, 23, 0.22);
}

.inspect-type-summary-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
}

.inspect-inventory-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow-x: auto;
}

.inspect-type-summary-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  font-size: 0.95rem;
}

.inspect-type-summary-row__swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  flex-shrink: 0;
}

.inspect-type-summary-row__swatch--text {
  background: #3b82f6;
}

.inspect-type-summary-row__swatch--number {
  background: #22c55e;
}

.inspect-type-summary-row__swatch--date {
  background: #f97316;
}

.inspect-type-summary-row__swatch--category {
  background: #a855f7;
}

.inspect-type-summary-row__swatch--unknown {
  background: #64748b;
}

.inspect-type-summary-row__label {
  flex: 1;
  color: var(--enp-text, #e2e8f0);
}

.inspect-type-summary-row__count {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--enp-text-bright, #f1f5f9);
  min-width: 2ch;
  text-align: right;
}

.inspect-type-chip {
  font-weight: 500;
  border: 1px solid transparent;
}

.inspect-type-chip--text {
  background: rgba(59, 130, 246, 0.18) !important;
  color: #93c5fd !important;
  border-color: rgba(59, 130, 246, 0.35) !important;
}

.inspect-type-chip--number {
  background: rgba(34, 197, 94, 0.18) !important;
  color: #86efac !important;
  border-color: rgba(34, 197, 94, 0.35) !important;
}

.inspect-type-chip--date {
  background: rgba(249, 115, 22, 0.18) !important;
  color: #fdba74 !important;
  border-color: rgba(249, 115, 22, 0.35) !important;
}

.inspect-type-chip--category {
  background: rgba(168, 85, 247, 0.18) !important;
  color: #d8b4fe !important;
  border-color: rgba(168, 85, 247, 0.35) !important;
}

.inspect-type-chip--url {
  background: rgba(14, 165, 233, 0.18) !important;
  color: #7dd3fc !important;
  border-color: rgba(14, 165, 233, 0.35) !important;
}

.inspect-type-chip--unknown {
  background: rgba(100, 116, 139, 0.18) !important;
  color: #cbd5e1 !important;
  border-color: rgba(100, 116, 139, 0.35) !important;
}

.inspect-missing-row {
  max-width: 100%;
}

.inspect-missing-row__name {
  font-family: Consolas, 'Courier New', monospace;
  font-size: 0.85rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.inspect-missing-row__pct {
  flex-shrink: 0;
  padding-left: 8px;
}

.inspect-missing-overview-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
}

.inspect-missing-overview-list {
  max-height: min(420px, 50vh);
  overflow-y: auto;
  padding-right: 12px;
  scrollbar-gutter: stable;
}

.inspect-actions-expansion,
.inspect-outliers-expansion,
.inspect-numeric-expansion,
.inspect-categorical-expansion,
.inspect-datetime-expansion {
  :deep(.q-expansion-item__content) {
    width: 100%;
  }
}

.inspect-actions-card {
  width: 100%;
  background: rgba(2, 6, 23, 0.35);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
}

.inspect-outlier-intro {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
  font-size: 0.9rem;
  line-height: 1.45;
}

.inspect-outlier-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: 10px;
  width: 100%;
}

.inspect-outlier-item {
  margin-bottom: 0;
  padding: 10px 12px;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: var(--enp-radius-sm, 10px);
}

.inspect-outlier-item__heading {
  margin-bottom: 4px;
}

.inspect-outlier-item__summary {
  margin: 0 0 8px;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.inspect-outlier-values {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.inspect-outlier-chip {
  font-variant-numeric: tabular-nums;
}

.inspect-outlier-item__more {
  margin-top: 8px !important;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.55));
}

.inspect-outliers {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
  word-break: break-word;
}

.inspect-action-group:last-child .inspect-action-list {
  margin-bottom: 0;
}

.inspect-action-group__heading {
  color: var(--enp-text, #e2e8f0);
  margin-bottom: 6px;
}

.inspect-action-list {
  list-style: none;
  margin: 0 0 14px;
  padding: 0 0 0 4px;
}

.inspect-action-list--grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: 8px;
  width: 100%;
  padding: 0;
}

.inspect-action-list--grid .inspect-action-list__item {
  padding: 6px 10px;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 8px;
}

.inspect-action-list--grid .inspect-action-list__item::before {
  content: none;
}

.inspect-action-list__item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
  padding: 3px 0 3px 14px;
  position: relative;
  font-size: 0.9rem;
  line-height: 1.45;
  color: var(--enp-text, #e2e8f0);
}

.inspect-action-list__item::before {
  content: '•';
  position: absolute;
  left: 0;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.55));
}

.inspect-action-list__column {
  font-family: Consolas, 'Courier New', monospace;
  font-size: 0.85rem;
  color: var(--enp-code, #cbd5e1);
}

.inspect-action-list__detail {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}
</style>
