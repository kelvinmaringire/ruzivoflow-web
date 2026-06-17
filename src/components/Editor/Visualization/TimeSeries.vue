<template>
  <div class="editor-node-panel time-series-node-container">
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
        Filter, Aggregation, or similar) so column names appear for the date and value axes.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="time-series-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="date_range"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose a date/time column and one or more value columns. The backend builds a
          <a
            href="https://plotly.com/javascript/time-series/"
            target="_blank"
            rel="noopener noreferrer"
            class="time-series-node-banner__link"
          >Plotly time series</a>
          with a date axis; this panel renders the returned figure with Plotly.js.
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
            v-model="dateColumn"
            :options="columnOptions"
            label="Date / time column"
            emit-value
            map-options
            dense
            filled
            dark
            hint="Parsed as Plotly date axis (ISO strings or timestamps)."
          >
            <template #prepend>
              <q-icon name="event" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-8">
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
          <q-toggle
            v-model="rangeSlider"
            label="Range slider"
            color="primary"
            dense
            class="q-mt-sm"
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="rangeSelector"
            label="Range selector"
            color="primary"
            dense
            class="q-mt-sm"
            hint="Quick zoom buttons (1m, 6m, all)."
          />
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
        <div class="col-12 col-sm-4">
          <q-input
            v-model="xRangeStart"
            label="X range start (optional)"
            dense
            filled
            dark
            clearable
            hint="ISO date, e.g. 2016-07-01"
          >
            <template #prepend>
              <q-icon name="first_page" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model="xRangeEnd"
            label="X range end (optional)"
            dense
            filled
            dark
            clearable
            hint="ISO date, e.g. 2016-12-31"
          >
            <template #prepend>
              <q-icon name="last_page" />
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
        class="time-series-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Time series</span>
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
          class="time-series-plot-host"
          :class="{ 'time-series-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="date_range"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Select a date column and at least one value column, then click
          <strong>Generate chart</strong>.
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

defineOptions({ name: 'TimeSeriesNodePanel' });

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

const dateColumn = ref(null);
const yColumns = ref([]);
const theme = ref('plotly_dark');
const lineMode = ref('lines');
const rangeSlider = ref(true);
const rangeSelector = ref(true);
const connectGaps = ref(false);
const xRangeStart = ref(null);
const xRangeEnd = ref(null);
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

function loadColumn(fd, ...keys) {
  for (let i = 0; i < keys.length; i += 1) {
    const val = fd[keys[i]];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

function loadStringArray(val) {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim());
}

function loadOptionalDate(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function pickOption(value, options, fallback) {
  return options.some((o) => o.value === value) ? value : fallback;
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
    x_column: rd.x_column ?? rd.date_column ?? null,
    y_column: rd.y_column ?? null,
    y_columns: rd.y_columns ?? null,
    theme: rd.theme ?? null,
    mode: rd.mode ?? null,
    rangeslider: rd.rangeslider ?? rd.range_slider ?? null,
    rangeselector: rd.rangeselector ?? rd.range_selector ?? null,
    x_range_start: rd.x_range_start ?? null,
    x_range_end: rd.x_range_end ?? null,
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
        xaxisType: fig.layout?.xaxis?.type ?? null,
      }
      : null,
  };
  console.log('[TimeSeries] backend response_data (summary)', summary);
  console.log('[TimeSeries] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const modeOptions = MODE_OPTIONS;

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

const columnOptions = computed(() => buildColumnOptions([dateColumn.value]));

const valueColumnOptions = computed(() => buildColumnOptions(yColumns.value));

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
  const date = rd?.x_column || rd?.date_column || dateColumn.value;
  const series = loadStringArray(rd?.y_columns).length
    ? loadStringArray(rd.y_columns)
    : yColumns.value;
  if (!date || !series.length) return '';
  if (series.length === 1) return `${series[0]} over ${date}`;
  return `${series.length} series over ${date}`;
});

const canGenerate = computed(() => {
  if (!dateColumn.value || !yColumns.value.length) return false;
  const used = new Set([dateColumn.value]);
  return yColumns.value.every((col) => col && !used.has(col));
});

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    dateColumn.value = null;
    yColumns.value = [];
    theme.value = 'plotly_dark';
    lineMode.value = 'lines';
    rangeSlider.value = true;
    rangeSelector.value = true;
    connectGaps.value = false;
    xRangeStart.value = null;
    xRangeEnd.value = null;
    return;
  }

  dateColumn.value = loadColumn(fd, 'date_column', 'dateColumn', 'x_column', 'xColumn');

  const multi = loadStringArray(fd.y_columns ?? fd.yColumns);
  const single = loadColumn(fd, 'y_column', 'yColumn');
  yColumns.value = multi.length ? multi : (single ? [single] : []);

  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const m = fd.mode ?? fd.line_mode ?? fd.lineMode;
  lineMode.value = pickOption(m, MODE_OPTIONS, 'lines');

  const rs = fd.rangeslider ?? fd.range_slider ?? fd.rangeSlider;
  rangeSlider.value = rs == null ? true : Boolean(rs);

  const rsel = fd.rangeselector ?? fd.range_selector ?? fd.rangeSelector;
  rangeSelector.value = rsel == null ? true : Boolean(rsel);

  connectGaps.value = Boolean(fd.connect_gaps ?? fd.connectGaps);

  xRangeStart.value = loadOptionalDate(fd.x_range_start ?? fd.xRangeStart);
  xRangeEnd.value = loadOptionalDate(fd.x_range_end ?? fd.xRangeEnd);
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
    x_column: dateColumn.value,
    date_column: dateColumn.value,
    y_columns: [...yColumns.value],
    y_column: yColumns.value[0] ?? null,
    theme: theme.value,
    mode: lineMode.value,
    rangeslider: rangeSlider.value,
    rangeselector: rangeSelector.value,
    connect_gaps: connectGaps.value,
    input_data: sourceNodeItem.value?.response_data || {},
  };

  if (xRangeStart.value) payload.x_range_start = xRangeStart.value;
  if (xRangeEnd.value) payload.x_range_end = xRangeEnd.value;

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
      console.warn('[TimeSeries] resize skipped', err);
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
    console.error('[TimeSeries] Plotly render failed', err);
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
      message: 'Choose a date column and at least one value column that does not duplicate it.',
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
      $q.notify({ type: 'positive', message: 'Time series generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate time series' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.time-series-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.time-series-node-banner__link {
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

.time-series-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.time-series-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.time-series-plot-host--loading {
  opacity: 0.65;
}
</style>
