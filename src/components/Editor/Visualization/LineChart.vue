<template>
  <div class="editor-node-panel line-chart-node-container">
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
        class="line-chart-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="show_chart"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose X and Y columns from the upstream DataFrame. The backend builds a
          <a
            href="https://plotly.com/javascript/line-charts/"
            target="_blank"
            rel="noopener noreferrer"
            class="line-chart-node-banner__link"
          >Plotly line chart</a>;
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
            hint="Horizontal axis (dates, categories, or numbers)."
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
            v-model="lineMode"
            :options="modeOptions"
            label="Line mode"
            emit-value
            map-options
            dense
            filled
            dark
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
            :options="shapeOptions"
            label="Line shape"
            emit-value
            map-options
            dense
            filled
            dark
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
            :options="dashOptions"
            label="Line dash"
            emit-value
            map-options
            dense
            filled
            dark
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
            class="q-mt-sm"
          />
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
        class="line-chart-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Line chart</span>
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
          class="line-chart-plot-host"
          :class="{ 'line-chart-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="show_chart"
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

defineOptions({ name: 'LineChartNodePanel' });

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
  { label: 'Lines', value: 'lines' },
  { label: 'Markers', value: 'markers' },
  { label: 'Lines + markers', value: 'lines+markers' },
];

const SHAPE_OPTIONS = [
  { label: 'Linear', value: 'linear' },
  { label: 'Spline (smooth)', value: 'spline' },
  { label: 'Step (vertical-horizontal-vertical)', value: 'vhv' },
  { label: 'Step (horizontal-vertical-horizontal)', value: 'hvh' },
  { label: 'Step (vertical-horizontal)', value: 'vh' },
  { label: 'Step (horizontal-vertical)', value: 'hv' },
];

const DASH_OPTIONS = [
  { label: 'Solid', value: 'solid' },
  { label: 'Dash', value: 'dash' },
  { label: 'Dot', value: 'dot' },
  { label: 'Dash dot', value: 'dashdot' },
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
const lineMode = ref('lines');
const lineShape = ref('linear');
const lineDash = ref('solid');
const connectGaps = ref(false);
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
    line_shape: rd.line_shape ?? null,
    line_dash: rd.line_dash ?? null,
    connect_gaps: rd.connect_gaps ?? null,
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
  console.log('[LineChart] backend response_data (summary)', summary);
  console.log('[LineChart] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const modeOptions = MODE_OPTIONS;
const shapeOptions = SHAPE_OPTIONS;
const dashOptions = DASH_OPTIONS;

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

const columnOptions = computed(() => {
  const opts = availableColumns.value.map((col) => ({ label: col, value: col }));
  const seen = new Set(availableColumns.value);
  [xColumn.value, yColumn.value].forEach((col) => {
    if (typeof col === 'string' && col.trim() && !seen.has(col)) {
      opts.push({ label: `${col} (saved)`, value: col });
      seen.add(col);
    }
  });
  return opts;
});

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

const canGenerate = computed(() => Boolean(
  xColumn.value
  && yColumn.value
  && xColumn.value !== yColumn.value,
));

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    xColumn.value = null;
    yColumn.value = null;
    theme.value = 'plotly_dark';
    lineMode.value = 'lines';
    lineShape.value = 'linear';
    lineDash.value = 'solid';
    connectGaps.value = false;
    return;
  }
  const x = fd.x_column ?? fd.xColumn;
  const y = fd.y_column ?? fd.yColumn;
  xColumn.value = typeof x === 'string' && x.trim() ? x.trim() : null;
  yColumn.value = typeof y === 'string' && y.trim() ? y.trim() : null;
  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const m = fd.mode ?? fd.line_mode ?? fd.lineMode;
  lineMode.value = MODE_OPTIONS.some((o) => o.value === m) ? m : 'lines';

  const shape = fd.line_shape ?? fd.lineShape;
  lineShape.value = SHAPE_OPTIONS.some((o) => o.value === shape) ? shape : 'linear';

  const dash = fd.line_dash ?? fd.lineDash;
  lineDash.value = DASH_OPTIONS.some((o) => o.value === dash) ? dash : 'solid';

  connectGaps.value = Boolean(fd.connect_gaps ?? fd.connectGaps);
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    loadFromFormData(fd);
  },
  { immediate: true },
);

function buildFormPayload() {
  return {
    node_item_id: nodeItem.value.id,
    x_column: xColumn.value,
    y_column: yColumn.value,
    theme: theme.value,
    mode: lineMode.value,
    line_shape: lineShape.value,
    line_dash: lineDash.value,
    connect_gaps: connectGaps.value,
    input_data: sourceNodeItem.value?.response_data || {},
  };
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
      console.warn('[LineChart] resize skipped', err);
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
    console.error('[LineChart] Plotly render failed', err);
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
      message: 'Choose distinct X and Y columns from the upstream table.',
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
      $q.notify({ type: 'positive', message: 'Line chart generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate line chart' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.line-chart-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.line-chart-node-banner__link {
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

.line-chart-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.line-chart-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.line-chart-plot-host--loading {
  opacity: 0.65;
}
</style>
