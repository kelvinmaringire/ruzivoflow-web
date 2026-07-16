<template>
  <PlotlyChartPanelShell
    css-prefix="scatter-plot"
    :connect-empty-text="CONNECT_EMPTY_XY"
    intro-icon="scatter_plot"
    :intro-text="PANEL_COPY.scatterPlot.introText"
    :settings-hint="PANEL_COPY.scatterPlot.settingsHint"
    chart-icon="scatter_plot"
    chart-title="Scatter plot"
    apply-label="Apply scatter plot"
    :apply-empty-hint="PANEL_COPY.scatterPlot.applyEmptyHint"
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
            label="X axis (categories)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Column used for horizontal coordinates."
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
            hint="Numeric column for vertical coordinates."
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
            v-model="scatterMode"
            :options="SCATTER_MODE_OPTIONS"
            label="Point mode"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Markers, lines, labels, or combinations."
          >
            <template #prepend>
              <q-icon name="bubble_chart" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="markerSize"
            type="number"
            label="Marker size"
            dense
            filled
            dark
            hide-bottom-space
            :min="1"
            :max="64"
            hint="Point diameter in pixels."
          >
            <template #prepend>
              <q-icon name="radio_button_unchecked" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="colorColumn"
            :options="optionalColumnOptions"
            label="Color column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Color points by a third dimension."
          >
            <template #prepend>
              <q-icon name="gradient" />
            </template>
          </q-select>
        </div>
        <div
          v-if="scatterMode === 'markers+text'"
          class="col-12 col-sm-4"
        >
          <q-select
            v-model="textColumn"
            :options="optionalColumnOptions"
            label="Label column"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Required for on-plot labels in Markers + text labels mode."
          >
            <template #prepend>
              <q-icon name="label" />
            </template>
          </q-select>
        </div>
        <div
          v-if="scatterMode === 'markers+text'"
          class="col-12 col-sm-4"
        >
          <q-select
            v-model="textPosition"
            :options="TEXT_POSITION_OPTIONS"
            label="Label position"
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
            v-model="groupColumn"
            :options="optionalColumnOptions"
            label="Group column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Split points into grouped traces."
          >
            <template #prepend>
              <q-icon name="category" />
            </template>
          </q-select>
        </div>
        <div
          v-if="groupColumn"
          class="col-12 col-sm-4"
        >
          <q-input
            v-model.number="scatterGap"
            type="number"
            label="Scatter gap"
            dense
            filled
            dark
            hide-bottom-space
            :min="0"
            :max="2"
            :step="0.1"
            hint="Spacing between grouped traces (0–2)."
          >
            <template #prepend>
              <q-icon name="space_bar" />
            </template>
          </q-input>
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
  SCATTER_MODE_OPTIONS,
  TEXT_POSITION_OPTIONS,
  DEFAULT_SCATTER_MODE,
  DEFAULT_TEXT_POSITION,
  parseScatterFormFields,
  buildScatterFormPayload,
  buildScatterMetaLabel,
  scatterCanApply,
  buildScatterRenderKeyExtra,
  patchScatterPlotLayout,
  patchScatterPlotData,
  pruneScatterDependentFields,
  filterScatterResponseMessage,
} from './utils/scatterChartConfig';
import { CONNECT_EMPTY_XY, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'ScatterPlotNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const xColumn = ref(null);
const yColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const scatterMode = ref(DEFAULT_SCATTER_MODE);
const markerSize = ref(12);
const colorColumn = ref(null);
const textColumn = ref(null);
const textPosition = ref(DEFAULT_TEXT_POSITION);
const groupColumn = ref(null);
const scatterGap = ref(null);

function loadFromFormData(fd) {
  const parsed = parseScatterFormFields(fd);
  xColumn.value = parsed.xColumn;
  yColumn.value = parsed.yColumn;
  scatterMode.value = parsed.mode;
  markerSize.value = parsed.markerSize;
  colorColumn.value = parsed.colorColumn;
  textColumn.value = parsed.textColumn;
  textPosition.value = parsed.textPosition;
  groupColumn.value = parsed.groupColumn;
  scatterGap.value = parsed.scatterGap;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildScatterFormPayload({
    item,
    sourceItem,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
    mode: scatterMode.value,
    markerSize: markerSize.value,
    colorColumn: colorColumn.value,
    textColumn: textColumn.value,
    textPosition: textPosition.value,
    groupColumn: groupColumn.value,
    scatterGap: scatterGap.value,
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
  chartLogTag: 'ScatterPlot',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildScatterRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    theme: theme.value,
    mode: scatterMode.value,
    markerSize: markerSize.value,
    colorColumn: colorColumn.value,
    textColumn: textColumn.value,
    textPosition: textPosition.value,
    groupColumn: groupColumn.value,
    scatterGap: scatterGap.value,
  }),
  patchPlotLayout: (layout, fig) => patchScatterPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchScatterPlotData({ data, fig }),
  filterResponseMessage: (message) => filterScatterResponseMessage(message, {
    responseData: nodeItem.value?.response_data,
    mode: scatterMode.value,
    groupColumn: groupColumn.value,
  }),
  applySuccessMessage: 'Scatter plot applied successfully',
  applyErrorMessage: 'Failed to apply scatter plot',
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

watch(
  [scatterMode, groupColumn],
  () => {
    const pruned = pruneScatterDependentFields({
      mode: scatterMode.value,
      groupColumn: groupColumn.value,
      textColumn: textColumn.value,
      textPosition: textPosition.value,
      scatterGap: scatterGap.value,
    });
    textColumn.value = pruned.textColumn;
    textPosition.value = pruned.textPosition;
    scatterGap.value = pruned.scatterGap;
  },
);

const columnOptions = computed(() => columnOptionsFor(xColumn.value, yColumn.value));

const optionalColumnOptions = computed(() => columnOptionsFor(
  colorColumn.value,
  textColumn.value,
  groupColumn.value,
));

const chartMetaLabel = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  return buildScatterMetaLabel({
    responseData: rd,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
  });
});

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return scatterCanApply(xColumn.value, yColumn.value);
});

defineExpose({ clearConfiguration });
</script>
