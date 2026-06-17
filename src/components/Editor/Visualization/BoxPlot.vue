<template>
  <div class="editor-node-panel box-plot-node-container">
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
        Filter, Aggregation, or similar) so column names appear for values and categories.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="box-plot-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="insights"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose numeric value columns and optional category / group columns. The backend builds a
          <a
            href="https://plotly.com/javascript/box-plots/"
            target="_blank"
            rel="noopener noreferrer"
            class="box-plot-node-banner__link"
          >Plotly box plot</a>;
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
            v-model="orientation"
            :options="orientationOptions"
            label="Orientation"
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="swap_vert" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="boxPoints"
            :options="boxPointsOptions"
            label="Underlying points"
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="scatter_plot" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="boxMean"
            :options="boxMeanOptions"
            label="Mean marker"
            emit-value
            map-options
            dense
            filled
            dark
          >
            <template #prepend>
              <q-icon name="show_chart" />
            </template>
          </q-select>
        </div>
        <div
          v-if="groupColumn"
          class="col-12 col-sm-4"
        >
          <q-select
            v-model="boxMode"
            :options="boxModeOptions"
            label="Box mode"
            emit-value
            map-options
            dense
            filled
            dark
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
            :step="0.1"
            hint="Offset of points from box center."
          >
            <template #prepend>
              <q-icon name="open_with" />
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
        class="box-plot-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Box plot</span>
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
          class="box-plot-plot-host"
          :class="{ 'box-plot-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="insights"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Select at least one value column, then click <strong>Generate chart</strong>.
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

defineOptions({ name: 'BoxPlotNodePanel' });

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

const ORIENTATION_OPTIONS = [
  { label: 'Vertical', value: 'v' },
  { label: 'Horizontal', value: 'h' },
];

const BOX_POINTS_OPTIONS = [
  { label: 'Whiskers only', value: 'false' },
  { label: 'All points', value: 'all' },
  { label: 'Outliers only', value: 'outliers' },
  { label: 'Suspected outliers', value: 'suspectedoutliers' },
];

const BOX_MEAN_OPTIONS = [
  { label: 'None', value: 'false' },
  { label: 'Mean', value: 'true' },
  { label: 'Mean ± SD', value: 'sd' },
];

const BOX_MODE_OPTIONS = [
  { label: 'Group', value: 'group' },
  { label: 'Overlay', value: 'overlay' },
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

const yColumns = ref([]);
const categoryColumn = ref(null);
const groupColumn = ref(null);
const theme = ref('plotly_dark');
const orientation = ref('v');
const boxPoints = ref('false');
const boxMean = ref('false');
const boxMode = ref('group');
const jitter = ref(0.3);
const pointPos = ref(-1.8);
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

function loadStringArray(val) {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => item.trim());
}

function loadOptionalColumn(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function pickOption(value, options, fallback) {
  return options.some((o) => o.value === value) ? value : fallback;
}

function clampJitter(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0.3;
  return Math.min(1, Math.max(0, n));
}

function clampPointPos(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return -1.8;
  return n;
}

function parseBoxPoints(value) {
  if (value === false || value === 'false' || value == null || value === '') return false;
  if (value === true || value === 'true') return 'all';
  return value;
}

function parseBoxMean(value) {
  if (value === false || value === 'false' || value == null || value === '') return false;
  if (value === true || value === 'true') return true;
  if (value === 'sd') return 'sd';
  return false;
}

function serializeBoxPoints(value) {
  const parsed = parseBoxPoints(value);
  if (parsed === false) return 'false';
  return parsed;
}

function serializeBoxMean(value) {
  const parsed = parseBoxMean(value);
  if (parsed === false) return 'false';
  if (parsed === true) return 'true';
  return 'sd';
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
    y_columns: rd.y_columns ?? rd.values_columns ?? null,
    y_column: rd.y_column ?? rd.values_column ?? null,
    x_column: rd.x_column ?? rd.category_column ?? null,
    group_column: rd.group_column ?? null,
    theme: rd.theme ?? null,
    orientation: rd.orientation ?? null,
    boxpoints: rd.boxpoints ?? rd.box_points ?? null,
    boxmean: rd.boxmean ?? rd.box_mean ?? null,
    boxmode: rd.boxmode ?? rd.box_mode ?? null,
    jitter: rd.jitter ?? null,
    pointpos: rd.pointpos ?? rd.point_pos ?? null,
    stats: rd.stats ?? null,
    plotly_figure: fig
      ? {
        traceCount: fig.data?.length ?? 0,
        layoutKeys: fig.layout ? Object.keys(fig.layout) : [],
        trace0Type: trace0?.type ?? null,
        yLen: Array.isArray(trace0?.y) ? trace0.y.length : null,
        xLen: Array.isArray(trace0?.x) ? trace0.x.length : null,
      }
      : null,
  };
  console.log('[BoxPlot] backend response_data (summary)', summary);
  console.log('[BoxPlot] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const orientationOptions = ORIENTATION_OPTIONS;
const boxPointsOptions = BOX_POINTS_OPTIONS;
const boxMeanOptions = BOX_MEAN_OPTIONS;
const boxModeOptions = BOX_MODE_OPTIONS;

const showPointJitterControls = computed(() => {
  const pts = parseBoxPoints(boxPoints.value);
  return pts === 'all' || pts === 'outliers' || pts === 'suspectedoutliers';
});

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

const valueColumnOptions = computed(() => buildColumnOptions(yColumns.value));

const optionalColumnOptions = computed(() => [
  { label: 'None', value: null },
  ...buildColumnOptions([categoryColumn.value, groupColumn.value]),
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
  const series = loadStringArray(rd?.y_columns ?? rd?.values_columns).length
    ? loadStringArray(rd.y_columns ?? rd.values_columns)
    : yColumns.value;
  const cat = rd?.x_column || rd?.category_column || categoryColumn.value;
  if (!series.length) return '';
  if (cat) return `${series.length} series by ${cat}`;
  if (series.length === 1) return series[0];
  return `${series.length} series`;
});

const canGenerate = computed(() => {
  if (!yColumns.value.length) return false;
  const used = new Set(yColumns.value);
  if (categoryColumn.value && used.has(categoryColumn.value)) return false;
  if (groupColumn.value) {
    const dupGroup = used.has(groupColumn.value)
      || groupColumn.value === categoryColumn.value;
    if (dupGroup) return false;
  }
  return true;
});

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    yColumns.value = [];
    categoryColumn.value = null;
    groupColumn.value = null;
    theme.value = 'plotly_dark';
    orientation.value = 'v';
    boxPoints.value = 'false';
    boxMean.value = 'false';
    boxMode.value = 'group';
    jitter.value = 0.3;
    pointPos.value = -1.8;
    return;
  }

  const multi = loadStringArray(
    fd.y_columns ?? fd.yColumns ?? fd.values_columns ?? fd.valuesColumns,
  );
  const single = loadOptionalColumn(
    fd.y_column ?? fd.yColumn ?? fd.values_column ?? fd.valuesColumn,
  );
  yColumns.value = multi.length ? multi : (single ? [single] : []);

  categoryColumn.value = loadOptionalColumn(
    fd.x_column ?? fd.xColumn ?? fd.category_column ?? fd.categoryColumn,
  );
  groupColumn.value = loadOptionalColumn(fd.group_column ?? fd.groupColumn);

  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const orient = fd.orientation ?? fd.box_orientation ?? fd.boxOrientation;
  orientation.value = pickOption(orient, ORIENTATION_OPTIONS, 'v');

  boxPoints.value = serializeBoxPoints(fd.boxpoints ?? fd.box_points ?? fd.boxPoints);
  boxMean.value = serializeBoxMean(fd.boxmean ?? fd.box_mean ?? fd.boxMean);

  const mode = fd.boxmode ?? fd.box_mode ?? fd.boxMode;
  boxMode.value = pickOption(mode, BOX_MODE_OPTIONS, 'group');

  jitter.value = clampJitter(fd.jitter ?? 0.3);
  pointPos.value = clampPointPos(fd.pointpos ?? fd.point_pos ?? fd.pointPos ?? -1.8);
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
    y_columns: [...yColumns.value],
    y_column: yColumns.value[0] ?? null,
    values_columns: [...yColumns.value],
    values_column: yColumns.value[0] ?? null,
    theme: theme.value,
    orientation: orientation.value,
    boxpoints: parseBoxPoints(boxPoints.value),
    boxmean: parseBoxMean(boxMean.value),
    jitter: clampJitter(jitter.value),
    pointpos: clampPointPos(pointPos.value),
    input_data: sourceNodeItem.value?.response_data || {},
  };

  if (categoryColumn.value) {
    payload.x_column = categoryColumn.value;
    payload.category_column = categoryColumn.value;
  }
  if (groupColumn.value) {
    payload.group_column = groupColumn.value;
    payload.boxmode = boxMode.value;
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
      y: fig.data?.[0]?.y?.length ?? 0,
      x: fig.data?.[0]?.x?.length ?? 0,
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
      console.warn('[BoxPlot] resize skipped', err);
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
    console.error('[BoxPlot] Plotly render failed', err);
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
      message: 'Choose at least one value column; category and group must not duplicate values.',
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
      $q.notify({ type: 'positive', message: 'Box plot generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate box plot' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.box-plot-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.box-plot-node-banner__link {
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

.box-plot-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.box-plot-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.box-plot-plot-host--loading {
  opacity: 0.65;
}
</style>
