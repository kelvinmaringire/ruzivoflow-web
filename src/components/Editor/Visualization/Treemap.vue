<template>
  <PlotlyChartPanelShell
    css-prefix="treemap"
    :connect-empty-text="CONNECT_EMPTY_TREEMAP"
    intro-icon="account_tree"
    :intro-text="PANEL_COPY.treemap.introText"
    :settings-hint="PANEL_COPY.treemap.settingsHint"
    chart-icon="account_tree"
    chart-title="Treemap"
    apply-label="Apply treemap"
    :apply-empty-hint="PANEL_COPY.treemap.applyEmptyHint"
    :has-upstream-data="hasUpstreamData"
    :has-upstream-table="hasUpstreamTable"
    :upstream-stats-summary="upstreamStatsSummary"
    :source-response-data="sourceNodeItem?.response_data"
    :preview-max-rows="previewMaxRows"
    :plotly-figure="plotlyFigure"
    :applying="applying"
    :response-message="responseMessage"
    :chart-meta-label="chartMetaLabel"
    :can-apply="canApply"
    :chart-preview-open="chartPreviewOpen"
    :chart-preview-maximized="chartPreviewMaximized"
    :set-plot-host-ref="assignPlotHostRef"
    :set-plot-dialog-host-ref="assignPlotDialogHostRef"
    @apply="handleApply"
    @open-preview="openChartPreview"
    @update:preview-max-rows="previewMaxRows = $event"
    @update:chart-preview-open="chartPreviewOpen = $event"
    @update:chart-preview-maximized="chartPreviewMaximized = $event"
  >
    <template #controls>
      <div class="row q-col-gutter-sm">
        <div class="col-12 col-sm-4">
          <q-select
            v-model="labelsColumn"
            :options="columnOptions"
            label="Labels column"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Node names (sector labels)."
          >
            <template #prepend>
              <q-icon name="label" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="parentsColumn"
            :options="columnOptions"
            label="Parents column"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Parent label per row; empty for roots. With IDs, values are mapped to parent ids."
          >
            <template #prepend>
              <q-icon name="account_tree" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="valuesColumn"
            :options="optionalColumnOptions"
            label="Values column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Numeric size of each sector."
          >
            <template #prepend>
              <q-icon name="donut_large" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="idsColumn"
            :options="optionalColumnOptions"
            label="IDs column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Unique node ids; required when labels repeat. Parents stay as labels."
          >
            <template #prepend>
              <q-icon name="fingerprint" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="theme"
            :options="CHART_THEME_OPTIONS"
            label="Chart theme"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="palette" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="textInfo"
            :options="TREEMAP_TEXT_INFO_OPTIONS"
            label="Sector text"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="What to show on each tile."
          >
            <template #prepend>
              <q-icon name="text_fields" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="branchValues"
            :options="BRANCH_VALUES_OPTIONS"
            label="Branch values"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="How parent values relate to children."
          >
            <template #prepend>
              <q-icon name="call_split" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="colorscale"
            :options="COLORSCALE_OPTIONS"
            label="Color scale"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Colors sectors by value (optional)."
          >
            <template #prepend>
              <q-icon name="invert_colors" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="maxDepth"
            type="number"
            label="Max depth (optional)"
            dense
            filled
            dark
            clearable
            hide-bottom-space
            :min="1"
            hint="Limit visible hierarchy levels."
          >
            <template #prepend>
              <q-icon name="layers" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="pathBar"
            label="Path bar"
            color="primary"
            dense
            hide-bottom-space
            hint="Breadcrumb to zoom out."
          />
        </div>
      </div>
    </template>
  </PlotlyChartPanelShell>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { usePlotlyChartPanel } from './utils/usePlotlyChartPanel';
import PlotlyChartPanelShell from './utils/PlotlyChartPanelShell.vue';
import {
  CHART_THEME_OPTIONS,
  DEFAULT_CHART_THEME,
  resolveChartThemeFromForm,
} from './utils/chartThemes';
import { CONNECT_EMPTY_TREEMAP, PANEL_COPY } from './utils/visualizationPanelCopy';
import {
  BRANCH_VALUES_OPTIONS,
  COLORSCALE_OPTIONS,
  DEFAULT_BRANCH_VALUES,
  DEFAULT_TEXT_INFO,
  TREEMAP_TEXT_INFO_OPTIONS,
  buildTreemapFormPayload,
  buildTreemapMetaLabel,
  buildTreemapRenderKeyExtra,
  parseTreemapFormFields,
  patchTreemapPlotData,
  patchTreemapPlotLayout,
  treemapCanApply,
} from './utils/treemapChartConfig';

defineOptions({ name: 'TreemapNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const labelsColumn = ref(null);
const parentsColumn = ref(null);
const valuesColumn = ref(null);
const idsColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const textInfo = ref(DEFAULT_TEXT_INFO);
const branchValues = ref(DEFAULT_BRANCH_VALUES);
const colorscale = ref(null);
const maxDepth = ref(null);
const pathBar = ref(true);

function loadFromFormData(fd) {
  const parsed = parseTreemapFormFields(fd);
  labelsColumn.value = parsed.labelsColumn;
  parentsColumn.value = parsed.parentsColumn;
  valuesColumn.value = parsed.valuesColumn;
  idsColumn.value = parsed.idsColumn;
  textInfo.value = parsed.textInfo;
  branchValues.value = parsed.branchValues;
  colorscale.value = parsed.colorscale;
  maxDepth.value = parsed.maxDepth;
  pathBar.value = parsed.pathBar;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildTreemapFormPayload({
    item,
    sourceItem,
    labelsColumn: labelsColumn.value,
    parentsColumn: parentsColumn.value,
    valuesColumn: valuesColumn.value,
    idsColumn: idsColumn.value,
    theme: theme.value,
    textInfo: textInfo.value,
    branchValues: branchValues.value,
    colorscale: colorscale.value,
    maxDepth: maxDepth.value,
    pathBar: pathBar.value,
  });
}

const {
  previewMaxRows,
  nodeItem,
  sourceNodeItem,
  hasUpstreamData,
  hasUpstreamTable,
  upstreamStatsSummary,
  plotlyFigure,
  responseMessage,
  applying,
  chartPreviewOpen,
  chartPreviewMaximized,
  plotHostRef,
  plotDialogHostRef,
  openChartPreview,
  handleApply,
  clearConfiguration,
  columnOptionsFor,
} = usePlotlyChartPanel({
  nodeItemId: () => props.nodeItemId,
  chartLogTag: 'Treemap',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildTreemapRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    plotlyFigure: plotlyFigure.value,
    labelsColumn: labelsColumn.value,
    parentsColumn: parentsColumn.value,
    valuesColumn: valuesColumn.value,
    idsColumn: idsColumn.value,
    theme: theme.value,
    textInfo: textInfo.value,
    branchValues: branchValues.value,
    colorscale: colorscale.value,
    maxDepth: maxDepth.value,
    pathBar: pathBar.value,
  }),
  patchPlotLayout: (layout, fig) => patchTreemapPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchTreemapPlotData({ data, fig }),
  applySuccessMessage: 'Treemap applied successfully',
  applyErrorMessage: 'Failed to apply treemap',
});

function assignPlotHostRef(el) {
  plotHostRef.value = el;
}

function assignPlotDialogHostRef(el) {
  plotDialogHostRef.value = el;
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

const columnOptions = computed(() => columnOptionsFor(
  labelsColumn.value,
  parentsColumn.value,
));

const optionalColumnOptions = computed(() => columnOptionsFor(
  valuesColumn.value,
  idsColumn.value,
));

const chartMetaLabel = computed(() => buildTreemapMetaLabel({
  responseData: nodeItem.value?.response_data,
  labelsColumn: labelsColumn.value,
  parentsColumn: parentsColumn.value,
  valuesColumn: valuesColumn.value,
}));

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return treemapCanApply(
    labelsColumn.value,
    parentsColumn.value,
    valuesColumn.value,
    idsColumn.value,
  );
});

defineExpose({ clearConfiguration });
</script>
