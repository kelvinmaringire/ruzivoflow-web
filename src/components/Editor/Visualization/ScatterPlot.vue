<template>
  <div class="editor-node-panel scatter-plot-node-container">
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
        Filter, Aggregation, or similar) so column names appear for the X and Y axes.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="scatter-plot-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="scatter_plot"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose X and Y columns from the upstream DataFrame. The backend builds a
          <a
            href="https://plotly.com/javascript/line-and-scatter/"
            target="_blank"
            rel="noopener noreferrer"
            class="scatter-plot-node-banner__link"
          >Plotly scatter plot</a>;
          this panel renders the returned figure with Plotly.js.
        </div>
      </q-banner>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Source table"
          :response-data="sourceNodeItem?.response_data"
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
            Run the connected upstream node to load its preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="row q-col-gutter-sm items-end q-mb-md">
        <div class="col-12 col-sm-4">
          <q-select
            v-model="xColumn"
            :options="columnOptions"
            label="X axis"
            emit-value
            map-options
            dense
            filled
            dark
            hint="Horizontal axis values."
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
            label="Y axis"
            emit-value
            map-options
            dense
            filled
            dark
            hint="Vertical axis values."
          >
            <template #prepend>
              <q-icon name="height" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="theme"
            :options="themeOptions"
            label="Chart theme"
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="palette" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="scatterMode"
            :options="modeOptions"
            label="Point mode"
            emit-value
            map-options
            dense
            filled
            dark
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
            hint="Color points by a third dimension."
          >
            <template #prepend>
              <q-icon name="gradient" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="textColumn"
            :options="optionalColumnOptions"
            label="Label column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hint="Hover text or on-plot labels."
          >
            <template #prepend>
              <q-icon name="label" />
            </template>
          </q-select>
        </div>
        <div
          v-if="showTextPosition"
          class="col-12 col-sm-4"
        >
          <q-select
            v-model="textPosition"
            :options="textPositionOptions"
            label="Label position"
            emit-value
            map-options
            dense
            filled
            dark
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
        <div class="col-12 row justify-end">
          <q-btn
            color="primary"
            label="Generate chart"
            icon="insights"
            dense
            unelevated
            :disable="!canGenerate"
            :loading="generating"
            @click="handleGenerate"
          />
        </div>
      </div>

      <div
        v-if="responseMessage && !hasPlotlyFigure"
        class="editor-node-placeholder q-mb-md"
      >
        <q-icon
          name="info"
          size="2em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          {{ responseMessage }}
        </div>
      </div>

      <section
        v-show="hasPlotlyFigure || generating"
        class="scatter-plot-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Scatter plot</span>
          <q-chip
            v-if="chartMetaLabel"
            dense
            outline
            color="primary"
            class="q-ml-sm"
          >
            {{ chartMetaLabel }}
          </q-chip>
        </div>
        <div
          ref="plotHostRef"
          class="scatter-plot-plot-host"
          :class="{ 'scatter-plot-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="scatter_plot"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Select X and Y columns, then click <strong>Generate chart</strong>.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'ScatterPlotNodePanel' });

const THEME_OPTIONS = [
  { label: 'Plotly dark', value: 'plotly_dark' },
  { label: 'Plotly', value: 'plotly' },
  { label: 'Plotly white', value: 'plotly_white' },
  { label: 'Simple white', value: 'simple_white' },
  { label: 'ggplot2', value: 'ggplot2' },
  { label: 'Seaborn', value: 'seaborn' },
  { label: 'Presentation', value: 'presentation' },
  { label: 'None (blank)', value: 'none' },
];

const MODE_OPTIONS = [
  { label: 'Markers', value: 'markers' },
  { label: 'Lines', value: 'lines' },
  { label: 'Lines + markers', value: 'lines+markers' },
  { label: 'Markers + text labels', value: 'markers+text' },
];

const TEXT_POSITION_OPTIONS = [
  { label: 'Top center', value: 'top center' },
  { label: 'Bottom center', value: 'bottom center' },
  { label: 'Middle center', value: 'middle center' },
  { label: 'Top left', value: 'top left' },
  { label: 'Top right', value: 'top right' },
  { label: 'Bottom left', value: 'bottom left' },
  { label: 'Bottom right', value: 'bottom right' },
];

const PLOTLY_CONFIG = {
  responsive: true,
  displayModeBar: true,
  displaylogo: false,
};

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const xColumn = ref(null);
const yColumn = ref(null);
const theme = ref('plotly_dark');
const scatterMode = ref('markers');
const markerSize = ref(12);
const colorColumn = ref(null);
const textColumn = ref(null);
const textPosition = ref('top center');
const groupColumn = ref(null);
const scatterGap = ref(null);
const generating = ref(false);
const plotHostRef = ref(null);
let resizeObserver = null;
let resizeRafId = null;
let lastObservedSize = { w: 0, h: 0 };
let renderInProgress = false;
let plotlyModule = null;

async function getPlotly() {
  if (!plotlyModule) {
    plotlyModule = (await import('plotly.js-dist-min')).default;
  }
  return plotlyModule;
}

function isValidOptionalColumn(col, exclude = []) {
  if (col == null || col === '') return true;
  if (typeof col !== 'string' || !col.trim()) return false;
  const trimmed = col.trim();
  return !exclude.includes(trimmed);
}

function clampMarkerSize(size) {
  const n = Number(size);
  if (!Number.isFinite(n)) return 12;
  return Math.min(64, Math.max(1, Math.round(n)));
}

function clampScatterGap(gap) {
  if (gap == null || gap === '') return null;
  const n = Number(gap);
  if (!Number.isFinite(n)) return null;
  return Math.min(2, Math.max(0, n));
}

/** Log backend payload without dumping huge html_table / full trace arrays. */
function logBackendResponse(responseData) {
  const rd = responseData ?? {};
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly;
  const trace0 = fig?.data?.[0];
  const summary = {
    keys: Object.keys(rd),
    message: rd.message ?? null,
    error: rd.error ?? null,
    x_column: rd.x_column ?? null,
    y_column: rd.y_column ?? null,
    theme: rd.theme ?? null,
    mode: rd.mode ?? null,
    marker_size: rd.marker_size ?? null,
    color_column: rd.color_column ?? null,
    text_column: rd.text_column ?? null,
    text_position: rd.text_position ?? null,
    group_column: rd.group_column ?? null,
    scatter_gap: rd.scatter_gap ?? null,
    stats: rd.stats ?? null,
    plotly_figure: fig
      ? {
        traceCount: fig.data?.length ?? 0,
        layoutKeys: fig.layout ? Object.keys(fig.layout) : [],
        trace0Type: trace0?.type ?? null,
        trace0Mode: trace0?.mode ?? null,
        xLen: Array.isArray(trace0?.x) ? trace0.x.length : null,
        yLen: Array.isArray(trace0?.y) ? trace0.y.length : null,
      }
      : null,
  };
  console.log('[ScatterPlot] backend response_data (summary)', summary);
  console.log('[ScatterPlot] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const modeOptions = MODE_OPTIONS;
const textPositionOptions = TEXT_POSITION_OPTIONS;

const showTextPosition = computed(() => scatterMode.value === 'markers+text');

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

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

function buildColumnOptions(extraCols = []) {
  const opts = availableColumns.value.map((col) => ({ label: col, value: col }));
  const seen = new Set(availableColumns.value);
  extraCols.forEach((col) => {
    if (typeof col === 'string' && col.trim() && !seen.has(col)) {
      opts.push({ label: `${col} (saved)`, value: col });
      seen.add(col);
    }
  });
  return opts;
}

const columnOptions = computed(() => buildColumnOptions([
  xColumn.value,
  yColumn.value,
]));

const optionalColumnOptions = computed(() => [
  { label: 'None', value: null },
  ...buildColumnOptions([
    colorColumn.value,
    textColumn.value,
    groupColumn.value,
  ]),
]);

/** Backend returns `plotly_figure` or legacy `figure`. */
const plotlyFigure = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd || typeof rd !== 'object') return null;
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly ?? null;
  if (!fig || typeof fig !== 'object') return null;
  if (!Array.isArray(fig.data)) return null;
  return fig;
});

const hasPlotlyFigure = computed(() => plotlyFigure.value != null);

const responseMessage = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const chartMetaLabel = computed(() => {
  const rd = nodeItem.value?.response_data;
  if (!rd) return '';
  const x = rd.x_column || xColumn.value;
  const y = rd.y_column || yColumn.value;
  if (!x || !y) return '';
  return `${y} × ${x}`;
});

const canGenerate = computed(() => {
  if (!xColumn.value || !yColumn.value || xColumn.value === yColumn.value) {
    return false;
  }
  const used = new Set([xColumn.value, yColumn.value]);
  const optionalCols = [colorColumn.value, textColumn.value, groupColumn.value];
  return optionalCols.every((col) => isValidOptionalColumn(col, [...used])
    && (col == null || col === '' || !used.has(col)));
});

function loadOptionalColumn(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    xColumn.value = null;
    yColumn.value = null;
    theme.value = 'plotly_dark';
    scatterMode.value = 'markers';
    markerSize.value = 12;
    colorColumn.value = null;
    textColumn.value = null;
    textPosition.value = 'top center';
    groupColumn.value = null;
    scatterGap.value = null;
    return;
  }
  const x = fd.x_column ?? fd.xColumn;
  const y = fd.y_column ?? fd.yColumn;
  xColumn.value = typeof x === 'string' && x.trim() ? x.trim() : null;
  yColumn.value = typeof y === 'string' && y.trim() ? y.trim() : null;
  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const m = fd.mode ?? fd.scatter_mode ?? fd.scatterMode;
  scatterMode.value = MODE_OPTIONS.some((o) => o.value === m) ? m : 'markers';

  markerSize.value = clampMarkerSize(fd.marker_size ?? fd.markerSize ?? 12);

  colorColumn.value = loadOptionalColumn(fd.color_column ?? fd.colorColumn);
  textColumn.value = loadOptionalColumn(fd.text_column ?? fd.textColumn);
  groupColumn.value = loadOptionalColumn(fd.group_column ?? fd.groupColumn);

  const pos = fd.text_position ?? fd.textPosition;
  textPosition.value = TEXT_POSITION_OPTIONS.some((o) => o.value === pos)
    ? pos
    : 'top center';

  scatterGap.value = clampScatterGap(fd.scatter_gap ?? fd.scatterGap);
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

function buildFormPayload() {
  const payload = {
    node_item_id: nodeItem.value.id,
    x_column: xColumn.value,
    y_column: yColumn.value,
    theme: theme.value,
    mode: scatterMode.value,
    marker_size: clampMarkerSize(markerSize.value),
    input_data: sourceNodeItem.value?.response_data || {},
  };

  if (colorColumn.value) payload.color_column = colorColumn.value;
  if (textColumn.value) payload.text_column = textColumn.value;
  if (scatterMode.value === 'markers+text') {
    payload.text_position = textPosition.value;
  }
  if (groupColumn.value) {
    payload.group_column = groupColumn.value;
    const gap = clampScatterGap(scatterGap.value);
    if (gap != null) payload.scatter_gap = gap;
  }

  return payload;
}

/** Stable key so we do not deep-watch huge Plotly JSON (was freezing the UI). */
const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      x: fig.data?.[0]?.x?.length ?? 0,
      y: fig.data?.[0]?.y?.length ?? 0,
    });
  } catch {
    return 'plot';
  }
});

function schedulePlotResize(el) {
  if (!el || resizeRafId != null) return;
  resizeRafId = requestAnimationFrame(async () => {
    resizeRafId = null;
    if (!plotHostRef.value || !hasPlotlyFigure.value) return;
    const { width, height } = el.getBoundingClientRect();
    const w = Math.round(width);
    const h = Math.round(height);
    if (w < 2 || h < 2) return;
    if (w === lastObservedSize.w && h === lastObservedSize.h) return;
    lastObservedSize = { w, h };
    try {
      const Plotly = await getPlotly();
      Plotly.Plots.resize(el);
    } catch (err) {
      console.warn('[ScatterPlot] resize skipped', err);
    }
  });
}

function setupResizeObserver() {
  if (typeof ResizeObserver === 'undefined' || !plotHostRef.value) return;
  resizeObserver?.disconnect();
  lastObservedSize = { w: 0, h: 0 };
  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry?.target || renderInProgress) return;
    schedulePlotResize(entry.target);
  });
  resizeObserver.observe(plotHostRef.value);
}

async function renderPlot() {
  const fig = plotlyFigure.value;
  const el = plotHostRef.value;
  if (!fig || !el || renderInProgress) return;

  renderInProgress = true;
  await nextTick();

  const layout = {
    ...fig.layout,
    autosize: true,
    paper_bgcolor: fig.layout?.paper_bgcolor ?? 'rgba(0,0,0,0)',
    plot_bgcolor: fig.layout?.plot_bgcolor ?? 'rgba(0,0,0,0)',
  };

  try {
    const Plotly = await getPlotly();
    await Plotly.react(el, fig.data, layout, PLOTLY_CONFIG);
    lastObservedSize = { w: 0, h: 0 };
    schedulePlotResize(el);
  } catch (err) {
    console.error('[ScatterPlot] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render chart in the browser' });
  } finally {
    renderInProgress = false;
  }
}

async function purgePlot() {
  if (!plotHostRef.value) return;
  try {
    const Plotly = await getPlotly();
    Plotly.purge(plotHostRef.value);
  } catch {
    // host may already be detached
  }
}

watch(plotFigureRenderKey, (key) => {
  if (key) {
    renderPlot();
  } else {
    purgePlot();
  }
});

watch(plotHostRef, (el) => {
  if (el && hasPlotlyFigure.value) {
    setupResizeObserver();
  }
});

onMounted(() => {
  if (hasPlotlyFigure.value) {
    renderPlot();
  }
  setupResizeObserver();
});

onBeforeUnmount(() => {
  if (resizeRafId != null) {
    cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  purgePlot();
});

async function handleGenerate() {
  if (!canGenerate.value) {
    $q.notify({
      type: 'warning',
      message: 'Choose distinct X and Y columns; optional columns must not duplicate axes.',
    });
    return;
  }
  if (!nodeItem.value || !sourceNodeItem.value?.response_data) {
    $q.notify({
      type: 'warning',
      message: 'Run the upstream node first so its data is available.',
    });
    return;
  }

  generating.value = true;
  try {
    nodeItem.value.formData = buildFormPayload();
    await editorStore.editNodeItemFormData(nodeItem.value);
    const refreshed = editorStore.node_items.find((n) => n.id === props.nodeItemId);
    logBackendResponse(refreshed?.response_data);
    if (hasPlotlyFigure.value) {
      await renderPlot();
      $q.notify({ type: 'positive', message: 'Scatter plot generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate scatter plot' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.scatter-plot-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.scatter-plot-node-banner__link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.upstream-preview__heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}

.scatter-plot-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.scatter-plot-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.scatter-plot-plot-host--loading {
  opacity: 0.65;
}
</style>
