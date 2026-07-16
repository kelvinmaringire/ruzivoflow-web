<template>
  <PlotlyChartPanelShell
    css-prefix="box-plot"
    :connect-empty-text="CONNECT_EMPTY_VALUES_CATEGORIES"
    intro-icon="insights"
    :intro-text="PANEL_COPY.boxPlot.introText"
    :settings-hint="PANEL_COPY.boxPlot.settingsHint"
    chart-icon="insights"
    chart-title="Box plot"
    apply-label="Apply box plot"
    :apply-empty-hint="PANEL_COPY.boxPlot.applyEmptyHint"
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
            hint="Numeric columns; one box (or trace) per column."
          >
            <template #prepend>
              <q-icon name="height" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="categoryColumn"
            :options="optionalColumnOptions"
            label="Category column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hide-bottom-space
            hint="Split boxes along the category axis."
          >
            <template #prepend>
              <q-icon name="category" />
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
            hint="Second grouping dimension (grouped boxes)."
          >
            <template #prepend>
              <q-icon name="groups" />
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
            v-model="orientation"
            :options="ORIENTATION_OPTIONS"
            label="Orientation"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="swap_vert" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="boxPoints"
            :options="BOX_POINTS_OPTIONS"
            label="Underlying points"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="scatter_plot" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="boxMean"
            :options="BOX_MEAN_OPTIONS"
            label="Mean marker"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
          >
            <template #prepend>
              <q-icon name="show_chart" />
            </template>
          </q-select>
        </div>
        <div
          v-if="showBoxModeControl"
          class="col-12 col-sm-4"
        >
          <q-select
            v-model="boxMode"
            :options="BOX_MODE_OPTIONS"
            label="Box mode"
            emit-value
            map-options
            dense
            filled
            dark
            hide-bottom-space
            hint="How grouped boxes are laid out."
          >
            <template #prepend>
              <q-icon name="view_column" />
            </template>
          </q-select>
        </div>
        <div
          v-if="showPointJitterControls"
          class="col-12 col-sm-4"
        >
          <q-input
            v-model.number="jitter"
            type="number"
            label="Jitter"
            dense
            filled
            dark
            hide-bottom-space
            :min="0"
            :max="1"
            :step="0.05"
            hint="Spread of overlaid points (0–1)."
          >
            <template #prepend>
              <q-icon name="shuffle" />
            </template>
          </q-input>
        </div>
        <div
          v-if="showPointJitterControls"
          class="col-12 col-sm-4"
        >
          <q-input
            v-model.number="pointPos"
            type="number"
            label="Point position"
            dense
            filled
            dark
            hide-bottom-space
            :step="0.1"
            hint="Offset of points from box center."
          >
            <template #prepend>
              <q-icon name="open_with" />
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
  ORIENTATION_OPTIONS,
  BOX_POINTS_OPTIONS,
  BOX_MEAN_OPTIONS,
  BOX_MODE_OPTIONS,
  DEFAULT_ORIENTATION,
  DEFAULT_BOX_POINTS,
  DEFAULT_BOX_MEAN,
  DEFAULT_BOX_MODE,
  DEFAULT_JITTER,
  DEFAULT_POINT_POS,
  boxPointsShowsJitterControls,
  boxModeApplies,
  parseBoxPlotFormFields,
  buildBoxPlotFormPayload,
  buildBoxPlotMetaLabel,
  boxPlotCanApply,
  buildBoxPlotRenderKeyExtra,
  patchBoxPlotPlotLayout,
  patchBoxPlotPlotData,
} from './utils/boxChartConfig';
import { CONNECT_EMPTY_VALUES_CATEGORIES, PANEL_COPY } from './utils/visualizationPanelCopy';

defineOptions({ name: 'BoxPlotNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const yColumns = ref([]);
const categoryColumn = ref(null);
const groupColumn = ref(null);
const theme = ref(DEFAULT_CHART_THEME);
const orientation = ref(DEFAULT_ORIENTATION);
const boxPoints = ref(DEFAULT_BOX_POINTS);
const boxMean = ref(DEFAULT_BOX_MEAN);
const boxMode = ref(DEFAULT_BOX_MODE);
const jitter = ref(DEFAULT_JITTER);
const pointPos = ref(DEFAULT_POINT_POS);

function loadFromFormData(fd) {
  const parsed = parseBoxPlotFormFields(fd);
  yColumns.value = parsed.yColumns;
  categoryColumn.value = parsed.categoryColumn;
  groupColumn.value = parsed.groupColumn;
  orientation.value = parsed.orientation;
  boxPoints.value = parsed.boxPoints;
  boxMean.value = parsed.boxMean;
  boxMode.value = parsed.boxMode;
  jitter.value = parsed.jitter;
  pointPos.value = parsed.pointPos;
  theme.value = resolveChartThemeFromForm(fd);
}

function buildFormPayload(item, sourceItem) {
  return buildBoxPlotFormPayload({
    item,
    sourceItem,
    yColumns: yColumns.value,
    categoryColumn: categoryColumn.value,
    groupColumn: groupColumn.value,
    theme: theme.value,
    orientation: orientation.value,
    boxPoints: boxPoints.value,
    boxMean: boxMean.value,
    boxMode: boxMode.value,
    jitter: jitter.value,
    pointPos: pointPos.value,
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
  chartLogTag: 'BoxPlot',
  buildFormPayload,
  resetLocalState: () => loadFromFormData(null),
  plotFigureRenderKeyExtra: () => buildBoxPlotRenderKeyExtra({
    responseData: nodeItem.value?.response_data,
    yColumns: yColumns.value,
    categoryColumn: categoryColumn.value,
    groupColumn: groupColumn.value,
    theme: theme.value,
    orientation: orientation.value,
    boxPoints: boxPoints.value,
    boxMean: boxMean.value,
    boxMode: boxMode.value,
    jitter: jitter.value,
    pointPos: pointPos.value,
  }),
  patchPlotLayout: (layout, fig) => patchBoxPlotPlotLayout({
    layout,
    fig,
    responseData: nodeItem.value?.response_data,
    theme: theme.value,
  }),
  patchPlotData: (data, fig) => patchBoxPlotPlotData({ data, fig }),
  applySuccessMessage: 'Box plot applied successfully',
  applyErrorMessage: 'Failed to apply box plot',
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

const showPointJitterControls = computed(() => boxPointsShowsJitterControls(boxPoints.value));

const showBoxModeControl = computed(() => boxModeApplies(
  yColumns.value,
  categoryColumn.value,
  groupColumn.value,
));

const valueColumnOptions = computed(() => columnOptionsFor(...yColumns.value));

const optionalColumnOptions = computed(() => columnOptionsFor(
  categoryColumn.value,
  groupColumn.value,
));

const chartMetaLabel = computed(() => buildBoxPlotMetaLabel(
  nodeItem.value?.response_data,
  yColumns.value,
  categoryColumn.value,
  groupColumn.value,
));

const canApply = computed(() => {
  if (!hasUpstreamData.value || !nodeItem.value) return false;
  return boxPlotCanApply(
    yColumns.value,
    categoryColumn.value,
    groupColumn.value,
  );
});

defineExpose({ clearConfiguration });
</script>
