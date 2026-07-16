<template>
  <PlotlyChartPanelShell
    css-prefix="pie-chart"
    :connect-empty-text="CONNECT_EMPTY_LABELS_VALUES"
    intro-icon="pie_chart"
    :intro-text="PANEL_COPY.pieChart.introText"
    :settings-hint="PANEL_COPY.pieChart.settingsHint"
    chart-icon="pie_chart"
    chart-title="Pie chart"
    apply-label="Apply pie chart"
    :apply-empty-hint="PANEL_COPY.pieChart.applyEmptyHint"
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
        <div class="col-12 col-sm-6">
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
            hint="Slice names (categories)."
          >
            <template #prepend>
              <q-icon name="label" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-6">
          <q-select
            v-model="valuesColumn"
            :options="columnOptions"
            label="Values column"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Numeric column for slice size."
          >
            <template #prepend>
              <q-icon name="donut_large" />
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
          <q-input
            v-model.number="hole"
            type="number"
            label="Donut hole"
            dense
            filled
            dark
            hide-bottom-space
            :min="0"
            :max="0.95"
            :step="0.05"
            hint="0 = pie; 0.4+ = donut."
          >
            <template #prepend>
              <q-icon name="trip_origin" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="textInfo"
            :options="PIE_TEXT_INFO_OPTIONS"
            label="Text on slices"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="What to show on or near slices."
          >
            <template #prepend>
              <q-icon name="text_fields" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="textPosition"
            :options="TEXT_POSITION_OPTIONS"
            label="Text position"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="format_align_center" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="insideTextOrientation"
            :options="INSIDE_TEXT_ORIENTATION_OPTIONS"
            label="Inside text orientation"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="How labels read inside slices."
          >
            <template #prepend>
              <q-icon name="rotate_right" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="hoverInfo"
            :options="HOVER_INFO_OPTIONS"
            label="Hover info"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="info" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="autoMargin"
            label="Auto margin"
            color="primary"
            dense
            hide-bottom-space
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
import {
  PIE_TEXT_INFO_OPTIONS,
  TEXT_POSITION_OPTIONS,
  INSIDE_TEXT_ORIENTATION_OPTIONS,
  HOVER_INFO_OPTIONS,
  DEFAULT_TEXT_INFO,
  DEFAULT_TEXT_POSITION,
  DEFAULT_INSIDE_TEXT_ORIENTATION,
  DEFAULT_HOVER_INFO,
  parsePieChartFormFields,
  buildPieChartFormPayload,
  buildPieChartMetaLabel,
  pieChartCanApply,
  buildPieChartRenderKeyExtra,
  patchPieChartPlotLayout,
  patchPieChartPlotData,
} from './utils/pieChartConfig';
import { CONNECT_EMPTY_LABELS_VALUES, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'PieChartNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const labelsColumn = ref(null);
const valuesColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const hole = ref(0);
const textInfo = ref(DEFAULT_TEXT_INFO);
const textPosition = ref(DEFAULT_TEXT_POSITION);
const insideTextOrientation = ref(DEFAULT_INSIDE_TEXT_ORIENTATION);
const hoverInfo = ref(DEFAULT_HOVER_INFO);
const autoMargin = ref(false);

function loadFromFormData(fd) {
  const parsed = parsePieChartFormFields(fd);
  labelsColumn.value = parsed.labelsColumn;
  valuesColumn.value = parsed.valuesColumn;
  hole.value = parsed.hole;
  textInfo.value = parsed.textInfo;
  textPosition.value = parsed.textPosition;
  insideTextOrientation.value = parsed.insideTextOrientation;
  hoverInfo.value = parsed.hoverInfo;
  autoMargin.value = parsed.autoMargin;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildPieChartFormPayload({
    item,
    sourceItem,
    labelsColumn: labelsColumn.value,
    valuesColumn: valuesColumn.value,
    theme: theme.value,
    hole: hole.value,
    textInfo: textInfo.value,
    textPosition: textPosition.value,
    insideTextOrientation: insideTextOrientation.value,
    hoverInfo: hoverInfo.value,
    autoMargin: autoMargin.value,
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
  chartLogTag: 'PieChart',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildPieChartRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    plotlyFigure: plotlyFigure.value,
    labelsColumn: labelsColumn.value,
    valuesColumn: valuesColumn.value,
    theme: theme.value,
    hole: hole.value,
    textInfo: textInfo.value,
    textPosition: textPosition.value,
    insideTextOrientation: insideTextOrientation.value,
    hoverInfo: hoverInfo.value,
    autoMargin: autoMargin.value,
  }),
  patchPlotLayout: (layout, fig) => patchPieChartPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchPieChartPlotData({ data, fig }),
  applySuccessMessage: 'Pie chart applied successfully',
  applyErrorMessage: 'Failed to apply pie chart',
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

const columnOptions = computed(() => columnOptionsFor(labelsColumn.value, valuesColumn.value));

const chartMetaLabel = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  return buildPieChartMetaLabel({
    responseData: rd,
    labelsColumn: labelsColumn.value,
    valuesColumn: valuesColumn.value,
  });
});

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return pieChartCanApply(labelsColumn.value, valuesColumn.value);
});

defineExpose({ clearConfiguration });
</script>
