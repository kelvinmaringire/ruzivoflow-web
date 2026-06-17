<template>
  <div class="editor-node-panel heatmap-node-container">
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
        Filter, Aggregation, or similar) so column names appear for the X, Y, and value axes.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="heatmap-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="grid_on"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose X, Y, and value columns from the upstream DataFrame. The backend pivots them into
          a matrix and builds a
          <a
            href="https://plotly.com/javascript/heatmaps/"
            target="_blank"
            rel="noopener noreferrer"
            class="heatmap-node-banner__link"
          >Plotly heatmap</a>;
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
            label="X axis (columns)"
            emit-value
            map-options
            dense
            filled
            dark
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
            v-model="colorscale"
            :options="colorscaleOptions"
            label="Color scale"
            emit-value
            map-options
            dense
            filled
            dark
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
            class="q-mt-sm"
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="reverseScale"
            label="Reverse color scale"
            color="primary"
            dense
            class="q-mt-sm"
          />
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="hoverOnGaps"
            label="Hover on gaps"
            color="primary"
            dense
            class="q-mt-sm"
            hint="Show tooltips on missing cells."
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
        class="heatmap-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Heatmap</span>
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
          class="heatmap-plot-host"
          :class="{ 'heatmap-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="grid_on"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Select X, Y, and value columns, then click <strong>Generate chart</strong>.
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

defineOptions({ name: 'HeatMapNodePanel' });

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

const COLORSCALE_OPTIONS = [
  { label: 'Viridis', value: 'Viridis' },
  { label: 'Cividis', value: 'Cividis' },
  { label: 'Plasma', value: 'Plasma' },
  { label: 'Inferno', value: 'Inferno' },
  { label: 'Magma', value: 'Magma' },
  { label: 'Hot', value: 'Hot' },
  { label: 'YlOrRd', value: 'YlOrRd' },
  { label: 'YlGnBu', value: 'YlGnBu' },
  { label: 'Blues', value: 'Blues' },
  { label: 'Greens', value: 'Greens' },
  { label: 'Greys', value: 'Greys' },
  { label: 'Portland', value: 'Portland' },
  { label: 'Blackbody', value: 'Blackbody' },
  { label: 'Electric', value: 'Electric' },
  { label: 'Picnic', value: 'Picnic' },
  { label: 'Rainbow', value: 'Rainbow' },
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
const zColumn = ref(null);
const theme = ref('plotly_dark');
const colorscale = ref('Viridis');
const showScale = ref(true);
const reverseScale = ref(false);
const hoverOnGaps = ref(false);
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

function pickOption(value, options, fallback) {
  return options.some((o) => o.value === value) ? value : fallback;
}

function loadColumn(fd, ...keys) {
  for (let i = 0; i < keys.length; i += 1) {
    const val = fd[keys[i]];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

/** Log backend payload without dumping huge html_table / full trace arrays. */
function logBackendResponse(responseData) {
  const rd = responseData ?? {};
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly;
  const trace0 = fig?.data?.[0];
  const z = trace0?.z;
  const summary = {
    keys: Object.keys(rd),
    message: rd.message ?? null,
    error: rd.error ?? null,
    x_column: rd.x_column ?? null,
    y_column: rd.y_column ?? null,
    z_column: rd.z_column ?? rd.values_column ?? null,
    theme: rd.theme ?? null,
    colorscale: rd.colorscale ?? null,
    showscale: rd.showscale ?? rd.show_scale ?? null,
    reversescale: rd.reversescale ?? rd.reverse_scale ?? null,
    hoverongaps: rd.hoverongaps ?? rd.hover_on_gaps ?? null,
    stats: rd.stats ?? null,
    plotly_figure: fig
      ? {
        traceCount: fig.data?.length ?? 0,
        layoutKeys: fig.layout ? Object.keys(fig.layout) : [],
        trace0Type: trace0?.type ?? null,
        zRows: Array.isArray(z) ? z.length : null,
        zCols: Array.isArray(z?.[0]) ? z[0].length : null,
        xLen: Array.isArray(trace0?.x) ? trace0.x.length : null,
        yLen: Array.isArray(trace0?.y) ? trace0.y.length : null,
      }
      : null,
  };
  console.log('[HeatMap] backend response_data (summary)', summary);
  console.log('[HeatMap] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const colorscaleOptions = COLORSCALE_OPTIONS;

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
  [xColumn.value, yColumn.value, zColumn.value].forEach((col) => {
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
  const z = rd.z_column || rd.values_column || zColumn.value;
  if (!x || !y || !z) return '';
  return `${z} by ${y} × ${x}`;
});

const canGenerate = computed(() => {
  const cols = [xColumn.value, yColumn.value, zColumn.value];
  if (cols.some((c) => !c)) return false;
  return new Set(cols).size === 3;
});

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    xColumn.value = null;
    yColumn.value = null;
    zColumn.value = null;
    theme.value = 'plotly_dark';
    colorscale.value = 'Viridis';
    showScale.value = true;
    reverseScale.value = false;
    hoverOnGaps.value = false;
    return;
  }

  xColumn.value = loadColumn(fd, 'x_column', 'xColumn');
  yColumn.value = loadColumn(fd, 'y_column', 'yColumn');
  zColumn.value = loadColumn(fd, 'z_column', 'zColumn', 'values_column', 'valuesColumn');

  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const cs = fd.colorscale ?? fd.color_scale ?? fd.colorScale;
  colorscale.value = pickOption(cs, COLORSCALE_OPTIONS, 'Viridis');

  const ss = fd.showscale ?? fd.show_scale ?? fd.showScale;
  showScale.value = ss == null ? true : Boolean(ss);

  const rs = fd.reversescale ?? fd.reverse_scale ?? fd.reverseScale;
  reverseScale.value = Boolean(rs);

  const hog = fd.hoverongaps ?? fd.hover_on_gaps ?? fd.hoverOnGaps;
  hoverOnGaps.value = Boolean(hog);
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
    z_column: zColumn.value,
    values_column: zColumn.value,
    theme: theme.value,
    colorscale: colorscale.value,
    showscale: showScale.value,
    reversescale: reverseScale.value,
    hoverongaps: hoverOnGaps.value,
    input_data: sourceNodeItem.value?.response_data || {},
  };
}

/** Stable key so we do not deep-watch huge Plotly JSON (was freezing the UI). */
const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    const z = fig.data?.[0]?.z;
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      zRows: Array.isArray(z) ? z.length : 0,
      zCols: Array.isArray(z?.[0]) ? z[0].length : 0,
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
      console.warn('[HeatMap] resize skipped', err);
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
    console.error('[HeatMap] Plotly render failed', err);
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
      message: 'Choose three distinct columns for X, Y, and values.',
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
      $q.notify({ type: 'positive', message: 'Heatmap generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate heatmap' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.heatmap-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.heatmap-node-banner__link {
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

.heatmap-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.heatmap-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.heatmap-plot-host--loading {
  opacity: 0.65;
}
</style>
