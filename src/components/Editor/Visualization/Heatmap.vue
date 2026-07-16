<template>
  <PlotlyChartPanelShell
    css-prefix="heatmap"
    :connect-empty-text="CONNECT_EMPTY_XYZ"
    intro-icon="grid_on"
    :intro-text="PANEL_COPY.heatmap.introText"
    :settings-hint="PANEL_COPY.heatmap.settingsHint"
    chart-icon="grid_on"
    chart-title="Heatmap"
    apply-label="Apply heatmap"
    :apply-empty-hint="PANEL_COPY.heatmap.applyEmptyHint"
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
            label="X axis (columns)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Categories along the horizontal axis."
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
            label="Y axis (rows)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Categories along the vertical axis."
          >
            <template #prepend>
              <q-icon name="height" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="zColumn"
            :options="columnOptions"
            label="Values (Z)"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Numeric column for cell color intensity."
          >
            <template #prepend>
              <q-icon name="gradient" />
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
            v-model="colorscale"
            :options="COLORSCALE_OPTIONS"
            label="Color scale"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="Gradient used for cell colors."
          >
            <template #prepend>
              <q-icon name="invert_colors" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="showScale"
            label="Show color bar"
            color="primary"
            dense
            hide-bottom-space
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="reverseScale"
            label="Reverse color scale"
            color="primary"
            dense
            hide-bottom-space
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="hoverOnGaps"
            label="Hover on gaps"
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
  COLORSCALE_OPTIONS,
  DEFAULT_COLORSCALE,
  parseHeatmapFormFields,
  buildHeatmapFormPayload,
  buildHeatmapMetaLabel,
  heatmapCanApply,
  buildHeatmapRenderKeyExtra,
  patchHeatmapPlotLayout,
  patchHeatmapPlotData,
} from './utils/heatmapChartConfig';
import { CONNECT_EMPTY_XYZ, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'HeatmapNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const xColumn = ref(null);
const yColumn = ref(null);
const zColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const colorscale = ref(DEFAULT_COLORSCALE);
const showScale = ref(true);
const reverseScale = ref(false);
const hoverOnGaps = ref(false);

function loadFromFormData(fd) {
  const parsed = parseHeatmapFormFields(fd);
  xColumn.value = parsed.xColumn;
  yColumn.value = parsed.yColumn;
  zColumn.value = parsed.zColumn;
  colorscale.value = parsed.colorscale;
  showScale.value = parsed.showScale;
  reverseScale.value = parsed.reverseScale;
  hoverOnGaps.value = parsed.hoverOnGaps;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildHeatmapFormPayload({
    item,
    sourceItem,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    zColumn: zColumn.value,
    theme: theme.value,
    colorscale: colorscale.value,
    showScale: showScale.value,
    reverseScale: reverseScale.value,
    hoverOnGaps: hoverOnGaps.value,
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
  chartLogTag: 'Heatmap',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildHeatmapRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    zColumn: zColumn.value,
    theme: theme.value,
    colorscale: colorscale.value,
    showScale: showScale.value,
    reverseScale: reverseScale.value,
    hoverOnGaps: hoverOnGaps.value,
  }),
  patchPlotLayout: (layout, fig) => patchHeatmapPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchHeatmapPlotData({ data, fig }),
  applySuccessMessage: 'Heatmap applied successfully',
  applyErrorMessage: 'Failed to apply heatmap',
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

const columnOptions = computed(() => columnOptionsFor(xColumn.value, yColumn.value, zColumn.value));

const chartMetaLabel = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  return buildHeatmapMetaLabel({
    responseData: rd,
    xColumn: xColumn.value,
    yColumn: yColumn.value,
    zColumn: zColumn.value,
  });
});

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return heatmapCanApply(xColumn.value, yColumn.value, zColumn.value);
});

defineExpose({ clearConfiguration });
</script>
