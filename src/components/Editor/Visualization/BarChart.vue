<template>
  <PlotlyChartPanelShell
    css-prefix="bar-chart"
    :connect-empty-text="CONNECT_EMPTY_XY"
    intro-icon="bar_chart"
    :intro-text="PANEL_COPY.barChart.introText"
    :settings-hint="PANEL_COPY.barChart.settingsHint"
    chart-icon="bar_chart"
    chart-title="Bar chart"
    apply-label="Apply bar chart"
    :apply-empty-hint="PANEL_COPY.barChart.applyEmptyHint"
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
            v-model="xColumn"
            :options="columnOptions"
            label="X axis (categories)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Column used for bar labels."
          >
            <template #prepend>
              <q-icon name="horizontal_rule" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="yColumn"
            :options="columnOptions"
            label="Y axis (values)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Numeric column for bar height."
          >
            <template #prepend>
              <q-icon name="height" />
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
  parseBarChartFormFields,
  buildBarChartFormPayload,
  buildBarChartMetaLabel,
  barChartCanApply,
  buildBarChartRenderKeyExtra,
  patchBarChartPlotLayout,
  patchBarChartPlotData,
} from './utils/barChartConfig';
import { CONNECT_EMPTY_XY, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'BarChartNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const xColumn = ref(null);
const yColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);

function loadFromFormData(fd) {
  const parsed = parseBarChartFormFields(fd);
  xColumn.value = parsed.xColumn;
  yColumn.value = parsed.yColumn;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildBarChartFormPayload({
    item,
    sourceItem,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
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
  chartLogTag: 'BarChart',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildBarChartRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
  }),
  patchPlotLayout: (layout, fig) => patchBarChartPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchBarChartPlotData({ data, fig }),
  applySuccessMessage: 'Bar chart applied successfully',
  applyErrorMessage: 'Failed to apply bar chart',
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

const columnOptions = computed(() => columnOptionsFor(xColumn.value, yColumn.value));

const chartMetaLabel = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  return buildBarChartMetaLabel({
    responseData: rd,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
  });
});

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return barChartCanApply(xColumn.value, yColumn.value);
});

defineExpose({ clearConfiguration });
</script>
