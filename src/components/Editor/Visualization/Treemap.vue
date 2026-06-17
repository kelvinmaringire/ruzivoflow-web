<template>
  <div class="editor-node-panel treemap-node-container">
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
        Filter, Aggregation, or similar) so column names appear for labels, parents, and values.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="treemap-node-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="account_tree"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Choose label and parent columns to define the hierarchy. The backend builds a
          <a
            href="https://plotly.com/javascript/treemaps/"
            target="_blank"
            rel="noopener noreferrer"
            class="treemap-node-banner__link"
          >Plotly treemap</a>;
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
            v-model="labelsColumn"
            :options="columnOptions"
            label="Labels column"
            emit-value
            map-options
            dense
            filled
            dark
            hint="Node names (sector labels)."
          >
            <template #prepend>
              <q-icon name="label" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="parentsColumn"
            :options="columnOptions"
            label="Parents column"
            emit-value
            map-options
            dense
            filled
            dark
            hint="Parent label per row; empty for roots."
          >
            <template #prepend>
              <q-icon name="account_tree" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="valuesColumn"
            :options="optionalColumnOptions"
            label="Values column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hint="Numeric size of each sector."
          >
            <template #prepend>
              <q-icon name="donut_large" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="idsColumn"
            :options="optionalColumnOptions"
            label="IDs column (optional)"
            emit-value
            map-options
            dense
            filled
            dark
            clearable
            hint="Unique ids for nested layers."
          >
            <template #prepend>
              <q-icon name="fingerprint" />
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
            v-model="textInfo"
            :options="textInfoOptions"
            label="Sector text"
            emit-value
            map-options
            dense
            filled
            dark
            hint="What to show on each tile."
          >
            <template #prepend>
              <q-icon name="text_fields" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-select
            v-model="branchValues"
            :options="branchValuesOptions"
            label="Branch values"
            emit-value
            map-options
            dense
            filled
            dark
            hint="How parent values relate to children."
          >
            <template #prepend>
              <q-icon name="call_split" />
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
            clearable
            hint="Colors sectors by value (optional)."
          >
            <template #prepend>
              <q-icon name="invert_colors" />
            </template>
          </q-select>
        </div>
        <div class="col-12 col-sm-4">
          <q-input
            v-model.number="maxDepth"
            type="number"
            label="Max depth (optional)"
            dense
            filled
            dark
            clearable
            :min="1"
            hint="Limit visible hierarchy levels."
          >
            <template #prepend>
              <q-icon name="layers" />
            </template>
          </q-input>
        </div>
        <div class="col-12 col-sm-4">
          <q-toggle
            v-model="pathBar"
            label="Path bar"
            color="primary"
            dense
            class="q-mt-sm"
            hint="Breadcrumb to zoom out."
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
        class="treemap-plot-section"
      >
        <div class="upstream-preview__heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Treemap</span>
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
          class="treemap-plot-host"
          :class="{ 'treemap-plot-host--loading': generating }"
        />
      </section>

      <div
        v-if="!hasPlotlyFigure && !generating && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="account_tree"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Select label and parent columns, then click <strong>Generate chart</strong>.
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

defineOptions({ name: 'TreemapNodePanel' });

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

const TEXT_INFO_OPTIONS = [
  { label: 'Label only', value: 'label' },
  { label: 'Label + value', value: 'label+value' },
  { label: 'Label + percent parent', value: 'label+percent parent' },
  { label: 'Label + percent entry', value: 'label+percent entry' },
  {
    label: 'Label + value + percents',
    value: 'label+value+percent parent+percent entry',
  },
  { label: 'Current path', value: 'current path' },
  { label: 'None', value: 'none' },
];

const BRANCH_VALUES_OPTIONS = [
  { label: 'Remainder', value: 'remainder' },
  { label: 'Total', value: 'total' },
];

const COLORSCALE_OPTIONS = [
  { label: 'Viridis', value: 'Viridis' },
  { label: 'Blues', value: 'Blues' },
  { label: 'Greens', value: 'Greens' },
  { label: 'YlOrRd', value: 'YlOrRd' },
  { label: 'Portland', value: 'Portland' },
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

const labelsColumn = ref(null);
const parentsColumn = ref(null);
const valuesColumn = ref(null);
const idsColumn = ref(null);
const theme = ref('plotly_dark');
const textInfo = ref('label+value');
const branchValues = ref('remainder');
const colorscale = ref(null);
const maxDepth = ref(null);
const pathBar = ref(true);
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

function loadOptionalColumn(val) {
  if (val == null || val === '') return null;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function pickOption(value, options, fallback) {
  return options.some((o) => o.value === value) ? value : fallback;
}

function clampMaxDepth(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.round(n);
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
    labels_column: rd.labels_column ?? null,
    parents_column: rd.parents_column ?? null,
    values_column: rd.values_column ?? null,
    ids_column: rd.ids_column ?? null,
    theme: rd.theme ?? null,
    textinfo: rd.textinfo ?? rd.text_info ?? null,
    branchvalues: rd.branchvalues ?? rd.branch_values ?? null,
    colorscale: rd.colorscale ?? null,
    maxdepth: rd.maxdepth ?? rd.max_depth ?? null,
    pathbar: rd.pathbar ?? rd.path_bar ?? null,
    stats: rd.stats ?? null,
    plotly_figure: fig
      ? {
        traceCount: fig.data?.length ?? 0,
        layoutKeys: fig.layout ? Object.keys(fig.layout) : [],
        trace0Type: trace0?.type ?? null,
        labelsLen: Array.isArray(trace0?.labels) ? trace0.labels.length : null,
        parentsLen: Array.isArray(trace0?.parents) ? trace0.parents.length : null,
      }
      : null,
  };
  console.log('[Treemap] backend response_data (summary)', summary);
  console.log('[Treemap] backend response_data (full)', rd);
}

const themeOptions = THEME_OPTIONS;
const textInfoOptions = TEXT_INFO_OPTIONS;
const branchValuesOptions = BRANCH_VALUES_OPTIONS;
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
  labelsColumn.value,
  parentsColumn.value,
]));

const optionalColumnOptions = computed(() => [
  { label: 'None', value: null },
  ...buildColumnOptions([valuesColumn.value, idsColumn.value]),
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
  const labels = rd?.labels_column || labelsColumn.value;
  const parents = rd?.parents_column || parentsColumn.value;
  if (!labels || !parents) return '';
  const values = rd?.values_column || valuesColumn.value;
  return values ? `${labels} → ${parents} · ${values}` : `${labels} → ${parents}`;
});

const canGenerate = computed(() => {
  if (!labelsColumn.value || !parentsColumn.value) return false;
  if (labelsColumn.value === parentsColumn.value) return false;
  const used = new Set([labelsColumn.value, parentsColumn.value]);
  if (valuesColumn.value && used.has(valuesColumn.value)) return false;
  if (idsColumn.value && used.has(idsColumn.value)) return false;
  return true;
});

function loadFromFormData(fd) {
  if (!fd || typeof fd !== 'object') {
    labelsColumn.value = null;
    parentsColumn.value = null;
    valuesColumn.value = null;
    idsColumn.value = null;
    theme.value = 'plotly_dark';
    textInfo.value = 'label+value';
    branchValues.value = 'remainder';
    colorscale.value = null;
    maxDepth.value = null;
    pathBar.value = true;
    return;
  }

  labelsColumn.value = loadColumn(fd, 'labels_column', 'labelsColumn');
  parentsColumn.value = loadColumn(fd, 'parents_column', 'parentsColumn');
  valuesColumn.value = loadOptionalColumn(fd.values_column ?? fd.valuesColumn);
  idsColumn.value = loadOptionalColumn(fd.ids_column ?? fd.idsColumn);

  const t = fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme;
  theme.value = typeof t === 'string' && t.trim() ? t.trim() : 'plotly_dark';

  const ti = fd.textinfo ?? fd.text_info ?? fd.textInfo;
  textInfo.value = pickOption(ti, TEXT_INFO_OPTIONS, 'label+value');

  const bv = fd.branchvalues ?? fd.branch_values ?? fd.branchValues;
  branchValues.value = pickOption(bv, BRANCH_VALUES_OPTIONS, 'remainder');

  const cs = fd.colorscale ?? fd.color_scale ?? fd.colorScale;
  colorscale.value = cs && COLORSCALE_OPTIONS.some((o) => o.value === cs) ? cs : null;

  maxDepth.value = clampMaxDepth(fd.maxdepth ?? fd.max_depth ?? fd.maxDepth);

  const pb = fd.pathbar ?? fd.path_bar ?? fd.pathBar;
  pathBar.value = pb == null ? true : Boolean(pb);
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
    labels_column: labelsColumn.value,
    parents_column: parentsColumn.value,
    theme: theme.value,
    textinfo: textInfo.value,
    branchvalues: branchValues.value,
    pathbar: pathBar.value,
    input_data: sourceNodeItem.value?.response_data || {},
  };

  if (valuesColumn.value) payload.values_column = valuesColumn.value;
  if (idsColumn.value) payload.ids_column = idsColumn.value;
  if (colorscale.value) payload.colorscale = colorscale.value;

  const depth = clampMaxDepth(maxDepth.value);
  if (depth != null) payload.maxdepth = depth;

  return payload;
}

/** Stable key so we do not deep-watch huge Plotly JSON (was freezing the UI). */
const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      labels: fig.data?.[0]?.labels?.length ?? 0,
      parents: fig.data?.[0]?.parents?.length ?? 0,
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
      console.warn('[Treemap] resize skipped', err);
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
    console.error('[Treemap] Plotly render failed', err);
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
      message: 'Choose distinct label and parent columns; optional columns must not duplicate them.',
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
      $q.notify({ type: 'positive', message: 'Treemap generated' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Failed to generate treemap' });
  } finally {
    generating.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.treemap-node-banner {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
}

.treemap-node-banner__link {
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

.treemap-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.treemap-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.treemap-plot-host--loading {
  opacity: 0.65;
}
</style>
