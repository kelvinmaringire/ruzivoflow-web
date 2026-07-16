<template>
  <PlotlyChartPanelShell
    css-prefix="line-chart"
    :connect-empty-text="CONNECT_EMPTY_XY"
    intro-icon="show_chart"
    :intro-text="PANEL_COPY.lineChart.introText"
    :settings-hint="PANEL_COPY.lineChart.settingsHint"
    chart-icon="show_chart"
    chart-title="Line chart"
    apply-label="Apply line chart"
    :apply-empty-hint="PANEL_COPY.lineChart.applyEmptyHint"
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
            v-model="xColumn"
            :options="columnOptions"
            label="X axis"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Horizontal axis (dates, categories, or numbers)."
          >
            <template #prepend>
              <q-icon name="horizontal_rule" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-6">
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
            hint="Numeric column plotted on the vertical axis."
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
        <div class="col-12 col-sm-4">
          <q-select
            v-model="lineMode"
            :options="LINE_MODE_OPTIONS"
            label="Line mode"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Markers, lines, or both."
          >
            <template #prepend>
              <q-icon name="timeline" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="lineShape"
            :options="LINE_SHAPE_OPTIONS"
            label="Line shape"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Interpolation between points."
          >
            <template #prepend>
              <q-icon name="ssid_chart" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="lineDash"
            :options="LINE_DASH_OPTIONS"
            label="Line dash"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="more_horiz" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="connectGaps"
            label="Connect gaps"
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
  LINE_MODE_OPTIONS,
  LINE_SHAPE_OPTIONS,
  LINE_DASH_OPTIONS,
  DEFAULT_LINE_MODE,
  DEFAULT_LINE_SHAPE,
  DEFAULT_LINE_DASH,
  parseLineChartFormFields,
  buildLineChartFormPayload,
  buildLineChartMetaLabel,
  lineChartCanApply,
  buildLineChartRenderKeyExtra,
  patchLineChartPlotLayout,
  patchLineChartPlotData,
} from './utils/lineChartConfig';
import { CONNECT_EMPTY_XY, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'LineChartNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const xColumn = ref(null);
const yColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const lineMode = ref(DEFAULT_LINE_MODE);
const lineShape = ref(DEFAULT_LINE_SHAPE);
const lineDash = ref(DEFAULT_LINE_DASH);
const connectGaps = ref(false);

function loadFromFormData(fd) {
  const parsed = parseLineChartFormFields(fd);
  xColumn.value = parsed.xColumn;
  yColumn.value = parsed.yColumn;
  lineMode.value = parsed.mode;
  lineShape.value = parsed.lineShape;
  lineDash.value = parsed.lineDash;
  connectGaps.value = parsed.connectGaps;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildLineChartFormPayload({
    item,
    sourceItem,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
    mode: lineMode.value,
    lineShape: lineShape.value,
    lineDash: lineDash.value,
    connectGaps: connectGaps.value,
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
  chartLogTag: 'LineChart',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildLineChartRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
    mode: lineMode.value,
    lineShape: lineShape.value,
    lineDash: lineDash.value,
    connectGaps: connectGaps.value,
  }),
  patchPlotLayout: (layout, fig) => patchLineChartPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchLineChartPlotData({ data, fig }),
  applySuccessMessage: 'Line chart applied successfully',
  applyErrorMessage: 'Failed to apply line chart',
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
  return buildLineChartMetaLabel({
    responseData: rd,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
  });
});

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return lineChartCanApply(xColumn.value, yColumn.value);
});

defineExpose({ clearConfiguration });
</script>
