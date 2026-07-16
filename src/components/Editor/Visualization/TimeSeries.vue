<template>
  <PlotlyChartPanelShell
    css-prefix="time-series"
    :connect-empty-text="CONNECT_EMPTY_DATE_VALUE"
    intro-icon="date_range"
    :intro-text="PANEL_COPY.timeSeries.introText"
    :settings-hint="PANEL_COPY.timeSeries.settingsHint"
    chart-icon="date_range"
    chart-title="Time series"
    apply-label="Apply time series"
    :apply-empty-hint="PANEL_COPY.timeSeries.applyEmptyHint"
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
            v-model="dateColumn"
            :options="columnOptions"
            label="Date / time column"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Parsed as Plotly date axis (ISO strings or timestamps)."
          >
            <template #prepend>
              <q-icon name="event" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-6">
          <q-select
            v-model="yColumns"
            :options="valueColumnOptions"
            label="Value columns"
            emit-value
            map-options
            multiple
            use-chips
            dense
            filled
            dark
            hide-bottom-space
            hint="One trace per column (e.g. High and Low)."
          >
            <template #prepend>
              <q-icon name="show_chart" />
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
          <q-toggle
            v-model="rangeSlider"
            label="Range slider"
            color="primary"
            dense
            hide-bottom-space
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="rangeSelector"
            label="Range selector"
            color="primary"
            dense
            hide-bottom-space
            hint="Quick zoom buttons (1m, 6m, all)."
          />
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
        <div class="col-12 col-sm-6">
          <q-input
            v-model="xRangeStart"
            label="X range start (optional)"
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="ISO date, e.g. 2016-07-01"
          >
            <template #prepend>
              <q-icon name="first_page" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-6">
          <q-input
            v-model="xRangeEnd"
            label="X range end (optional)"
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="ISO date, e.g. 2016-12-31"
          >
            <template #prepend>
              <q-icon name="last_page" />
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
import { DEFAULT_LINE_MODE } from './utils/lineChartConfig';
import {
  LINE_MODE_OPTIONS,
  DEFAULT_RANGE_SLIDER,
  DEFAULT_RANGE_SELECTOR,
  parseTimeSeriesFormFields,
  buildTimeSeriesFormPayload,
  buildTimeSeriesMetaLabel,
  timeSeriesCanApply,
  buildTimeSeriesRenderKeyExtra,
  patchTimeSeriesPlotLayout,
  patchTimeSeriesPlotData,
} from './utils/timeSeriesChartConfig';
import { CONNECT_EMPTY_DATE_VALUE, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'TimeSeriesNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const dateColumn = ref(null);
const yColumns = ref([]);
const theme = ref(DEFAULT_CHART_THEME);
const lineMode = ref(DEFAULT_LINE_MODE);
const rangeSlider = ref(DEFAULT_RANGE_SLIDER);
const rangeSelector = ref(DEFAULT_RANGE_SELECTOR);
const connectGaps = ref(false);
const xRangeStart = ref(null);
const xRangeEnd = ref(null);

function loadFromFormData(fd) {
  const parsed = parseTimeSeriesFormFields(fd);
  dateColumn.value = parsed.dateColumn;
  yColumns.value = parsed.yColumns;
  lineMode.value = parsed.lineMode;
  rangeSlider.value = parsed.rangeSlider;
  rangeSelector.value = parsed.rangeSelector;
  connectGaps.value = parsed.connectGaps;
  xRangeStart.value = parsed.xRangeStart;
  xRangeEnd.value = parsed.xRangeEnd;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildTimeSeriesFormPayload({
    item,
    sourceItem,
    dateColumn: dateColumn.value,
    yColumns: yColumns.value,
    theme: theme.value,
    lineMode: lineMode.value,
    rangeSlider: rangeSlider.value,
    rangeSelector: rangeSelector.value,
    connectGaps: connectGaps.value,
    xRangeStart: xRangeStart.value,
    xRangeEnd: xRangeEnd.value,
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
  chartLogTag: 'TimeSeries',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildTimeSeriesRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    dateColumn: dateColumn.value,
    yColumns: yColumns.value,
    theme: theme.value,
    lineMode: lineMode.value,
    rangeSlider: rangeSlider.value,
    rangeSelector: rangeSelector.value,
    connectGaps: connectGaps.value,
    xRangeStart: xRangeStart.value,
    xRangeEnd: xRangeEnd.value,
  }),
  patchPlotLayout: (layout, fig) => patchTimeSeriesPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchTimeSeriesPlotData({ data, fig }),
  applySuccessMessage: 'Time series applied successfully',
  applyErrorMessage: 'Failed to apply time series',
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

const columnOptions = computed(() => columnOptionsFor(dateColumn.value));

const valueColumnOptions = computed(() => columnOptionsFor(...yColumns.value));

const chartMetaLabel = computed(() => buildTimeSeriesMetaLabel(
  nodeItem.value?.response_data,
  dateColumn.value,
  yColumns.value,
));

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return timeSeriesCanApply(dateColumn.value, yColumns.value);
});

defineExpose({ clearConfiguration });
</script>
