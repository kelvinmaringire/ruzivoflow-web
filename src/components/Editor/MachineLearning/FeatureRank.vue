<template>
  <div class="editor-node-panel feature-rank-node-container">
    <div
      v-if="!hasModelSource"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a trained model node (Train, Hyperparameter Tuning, or Load Model)
        and run training first so feature importance can be computed.
      </div>
    </div>

    <template v-else>
      <q-banner
        dense
        rounded
        class="feature-rank-banner q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="leaderboard"
            color="primary"
          />
        </template>
        <div class="text-body2">
          Rank features with LightGBM <code>booster.feature_importance()</code> — same data as
          <a
            href="https://lightgbm.readthedocs.io/en/latest/pythonapi/lightgbm.plot_importance.html"
            target="_blank"
            rel="noopener noreferrer"
            class="feature-rank-banner__link"
          >plot_importance</a>.
          Gain is recommended for model quality; split and cover are also supported.
        </div>
      </q-banner>

      <q-list
        v-if="activeTrainConfig"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Model context
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Target</q-item-label>
            <q-item-label>{{ activeTrainConfig.target_column ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Task</q-item-label>
            <q-item-label>{{ activeTrainConfig.task_type ?? '—' }}</q-item-label>
          </q-item-section>
          <q-item-section>
            <q-item-label caption>Features</q-item-label>
            <q-item-label>{{ modelFeatureCount ?? '—' }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div class="column q-gutter-md q-mb-md">
        <q-select
          v-model="modelNodeItemId"
          :options="modelNodeOptions"
          label="Model source node"
          emit-value
          map-options
          dense
          filled
          dark
          clearable
          :hint="modelNodeHint"
        >
          <template #prepend>
            <q-icon name="model_training" />
          </template>
        </q-select>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="importanceType"
              :options="importanceTypeOptions"
              label="Importance type"
              emit-value
              map-options
              dense
              filled
              dark
              :hint="importanceTypeHint"
            >
              <template #prepend>
                <q-icon name="sort" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-6">
            <q-input
              v-model.number="topN"
              type="number"
              label="Top N features"
              dense
              filled
              dark
              :min="1"
              hint="Maximum ranked features to return (default 25)."
            >
              <template #prepend>
                <q-icon name="filter_1" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row q-col-gutter-sm items-center">
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="ignoreZero"
              label="Ignore zero importance"
              color="primary"
              dark
            />
          </div>
          <div class="col-12 col-sm-4">
            <q-input
              v-model.number="precision"
              type="number"
              label="Decimal precision"
              dense
              filled
              dark
              :min="0"
              hint="Rounding for scores and percentages."
            />
          </div>
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Run feature rank"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <q-banner
        v-if="isPassThrough"
        dense
        rounded
        class="feature-rank-pass-through q-mb-md"
      >
        <template #avatar>
          <q-icon
            name="info"
            color="grey-5"
          />
        </template>
        <div class="text-body2">
          Connected — model context is available, but feature importance has not been computed yet.
          Click <strong>Run feature rank</strong>.
        </div>
      </q-banner>

      <template v-if="rankConfig && hasRunResult">
        <q-list
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Rank summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="rankStatusColor">
                {{ rankConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Importance type</q-item-label>
              <q-item-label>{{ rankConfig.importance_type }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Shown</q-item-label>
              <q-item-label>
                {{ rankConfig.n_features_shown ?? scoreRows.length }}
                / {{ rankConfig.n_features ?? '—' }}
              </q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Library</q-item-label>
              <q-item-label>
                {{ rankConfig.library ?? 'lightgbm' }}
                <span
                  v-if="rankConfig.lightgbm_version"
                  class="text-caption text-grey-5"
                >
                  v{{ rankConfig.lightgbm_version }}
                </span>
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="rankConfig.importance_description">
            <q-item-section>
              <q-item-label caption>Description</q-item-label>
              <q-item-label class="text-caption">
                {{ rankConfig.importance_description }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </template>

      <section
        v-show="hasPlotlyFigure || running"
        class="feature-rank-plot-section q-mb-md"
      >
        <div class="feature-rank-plot-heading row items-center no-wrap q-mb-xs">
          <q-icon
            name="insights"
            size="sm"
            class="q-mr-xs"
          />
          <span class="text-subtitle2 text-weight-medium">Importance chart</span>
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
          class="feature-rank-plot-host"
          :class="{ 'feature-rank-plot-host--loading': running }"
        />
      </section>

      <q-table
        v-if="scoreRows.length"
        title="Ranked features"
        :rows="scoreRows"
        :columns="scoreColumns"
        row-key="feature"
        dense
        flat
        bordered
        dark
        class="feature-rank-scores-table q-mb-md"
        :pagination="{ rowsPerPage: 15 }"
      >
        <template #body-cell-importance="props">
          <q-td :props="props">
            {{ formatScore(props.row.importance) }}
          </q-td>
        </template>
        <template #body-cell-importance_pct="props">
          <q-td :props="props">
            {{ formatScore(props.row.importance_pct) }}%
          </q-td>
        </template>
      </q-table>

      <div
        v-if="responseMessage && !hasRunResult && !running"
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

      <div
        v-if="!hasRunResult && !running && !responseMessage"
        class="editor-node-placeholder"
      >
        <q-icon
          name="leaderboard"
          size="2.5em"
          class="q-mb-sm"
        />
        <div class="text-body2">
          Configure options and click <strong>Run feature rank</strong> to generate the chart
          and ranked table.
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, onMounted, onBeforeUnmount, nextTick,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';

defineOptions({ name: 'FeatureRankNodePanel' });

const MODEL_SOURCE_IDS = new Set([
  'train',
  'hyper_tuning',
  'hyperparameter_tuning',
  'load_model',
]);

const IMPORTANCE_TYPE_OPTIONS = [
  {
    label: 'Gain (recommended)',
    value: 'gain',
    description: 'Total gain of splits using the feature',
  },
  {
    label: 'Split',
    value: 'split',
    description: 'Number of times the feature is used to split',
  },
  {
    label: 'Cover',
    value: 'cover',
    description: 'Average coverage of splits using the feature',
  },
  {
    label: 'Auto',
    value: 'auto',
    description: 'Uses split for native LightGBM boosters',
  },
];

const SCORE_COLUMNS = [
  {
    name: 'rank', label: 'Rank', field: 'rank', align: 'right', sortable: true,
  },
  {
    name: 'feature', label: 'Feature', field: 'feature', align: 'left', sortable: true,
  },
  {
    name: 'importance', label: 'Importance', field: 'importance', align: 'right', sortable: true,
  },
  {
    name: 'importance_pct', label: '% of total', field: 'importance_pct', align: 'right', sortable: true,
  },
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

const modelNodeItemId = ref(null);
const importanceType = ref('gain');
const topN = ref(25);
const ignoreZero = ref(true);
const precision = ref(3);
const running = ref(false);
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

function normalizeResponseData(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

function getModelContextFromNode(n) {
  if (!n) return null;
  const rd = normalizeResponseData(n.response_data);
  const modelFileId = rd?.model_file_id ?? rd?.modelFileId;
  if (modelFileId == null) return null;

  const trainConfig = rd.train_config ?? rd.trainConfig ?? {};
  if (trainConfig.status && trainConfig.status !== 'complete') return null;

  return {
    modelFileId: Number(modelFileId),
    trainConfig,
    nodeId: n.id,
    htmlId: n.html_id,
    originalId: n.original_id,
    isPreferred: MODEL_SOURCE_IDS.has(n.original_id),
  };
}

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

const parentModelContext = computed(
  () => getModelContextFromNode(sourceNodeItem.value),
);

const workflowModelNodes = computed(() => {
  const workflowId = nodeItem.value?.workflow;
  if (!workflowId) return [];

  return editorStore.node_items
    .filter((n) => n.workflow === workflowId && n.id !== nodeItem.value?.id)
    .map((n) => {
      const ctx = getModelContextFromNode(n);
      if (!ctx) return null;
      return {
        ...ctx,
        label: `${n.html_id} (#${ctx.modelFileId})`,
        value: n.id,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (Number(b.isPreferred) - Number(a.isPreferred))
      || a.htmlId.localeCompare(b.htmlId));
});

const modelNodeOptions = computed(() => workflowModelNodes.value);

const selectedModelContext = computed(() => {
  if (modelNodeItemId.value != null) {
    const n = editorStore.node_items.find((item) => item.id === modelNodeItemId.value);
    return getModelContextFromNode(n);
  }
  return parentModelContext.value ?? workflowModelNodes.value[0] ?? null;
});

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const rankConfig = computed(
  () => outputResponseData.value?.rank_config
    ?? outputResponseData.value?.rankConfig
    ?? null,
);

const activeTrainConfig = computed(
  () => selectedModelContext.value?.trainConfig
    ?? outputResponseData.value?.train_config
    ?? outputResponseData.value?.trainConfig
    ?? null,
);

const modelFeatureCount = computed(() => {
  const names = activeTrainConfig.value?.feature_names;
  if (Array.isArray(names) && names.length) return names.length;
  const n = rankConfig.value?.n_features;
  return n != null ? n : null;
});

const hasModelSource = computed(
  () => Boolean(
    parentModelContext.value
    || workflowModelNodes.value.length
    || outputResponseData.value?.model_file_id,
  ),
);

const scoreRows = computed(
  () => outputResponseData.value?.feature_importance?.scores
    ?? outputResponseData.value?.featureImportance?.scores
    ?? [],
);

const hasRunResult = computed(
  () => rankConfig.value?.status === 'complete' || scoreRows.value.length > 0,
);

const isPassThrough = computed(
  () => rankConfig.value?.status === 'not_executed',
);

const rankStatusColor = computed(() => {
  const status = rankConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const responseMessage = computed(() => {
  const rd = outputResponseData.value;
  if (!rd) return '';
  return rd.message || rd.error || '';
});

const plotlyFigure = computed(() => {
  const rd = outputResponseData.value;
  if (!rd || typeof rd !== 'object') return null;
  const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly ?? null;
  if (!fig || typeof fig !== 'object') return null;
  if (!Array.isArray(fig.data)) return null;
  return fig;
});

const hasPlotlyFigure = computed(() => plotlyFigure.value != null);

const chartMetaLabel = computed(() => {
  const imp = rankConfig.value?.importance_type ?? importanceType.value;
  const shown = rankConfig.value?.n_features_shown ?? scoreRows.value.length;
  if (!imp || !shown) return '';
  return `top ${shown} · ${imp}`;
});

const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      x: fig.data?.[0]?.x?.length ?? 0,
      y: fig.data?.[0]?.y?.length ?? 0,
      type: rankConfig.value?.importance_type,
    });
  } catch {
    return 'plot';
  }
});

const importanceTypeOptions = IMPORTANCE_TYPE_OPTIONS;
const scoreColumns = SCORE_COLUMNS;

const importanceTypeHint = computed(() => {
  const opt = IMPORTANCE_TYPE_OPTIONS.find((o) => o.value === importanceType.value);
  return opt?.description ?? '';
});

const modelNodeHint = computed(() => {
  if (modelNodeItemId.value) return 'Explicit model node for feature importance.';
  if (parentModelContext.value) {
    return `Leave empty to use connected parent "${parentModelContext.value.htmlId}".`;
  }
  if (workflowModelNodes.value.length) {
    return 'Leave empty to auto-resolve from the nearest trained model in this workflow.';
  }
  return 'Select a trained model node.';
});

const canRun = computed(() => Boolean(selectedModelContext.value || hasModelSource.value));

function normalizeImportanceType(raw) {
  const allowed = new Set(IMPORTANCE_TYPE_OPTIONS.map((o) => o.value));
  const value = String(raw || 'gain').trim().toLowerCase();
  return allowed.has(value) ? value : 'gain';
}

function normalizeBool(raw, defaultValue) {
  if (raw == null) return defaultValue;
  if (raw === true || raw === false) return raw;
  if (typeof raw === 'number') return raw === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}

function formatScore(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    importance_type: importanceType.value,
    top_n: topN.value,
    ignore_zero: ignoreZero.value,
    precision: precision.value,
  };

  if (modelNodeItemId.value != null) {
    payload.model_node_item_id = modelNodeItemId.value;
  } else if (selectedModelContext.value?.modelFileId != null) {
    payload.model_file_id = selectedModelContext.value.modelFileId;
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  const modelNodeId = fd.model_node_item_id ?? fd.modelNodeItemId
    ?? fd.train_node_item_id ?? fd.trainNodeItemId;
  modelNodeItemId.value = modelNodeId != null && modelNodeId !== ''
    ? Number(modelNodeId)
    : null;

  importanceType.value = normalizeImportanceType(
    fd.importance_type ?? fd.importanceType,
  );

  if (fd.top_n != null || fd.topN != null) {
    const n = Number(fd.top_n ?? fd.topN);
    topN.value = Number.isNaN(n) || n < 1 ? 25 : n;
  }

  if (fd.precision != null) {
    const p = Number(fd.precision);
    precision.value = Number.isNaN(p) || p < 0 ? 3 : p;
  }

  if (fd.ignore_zero != null || fd.ignoreZero != null) {
    ignoreZero.value = normalizeBool(fd.ignore_zero ?? fd.ignoreZero, true);
  } else if (fd.include_zero != null || fd.includeZero != null) {
    ignoreZero.value = !normalizeBool(fd.include_zero ?? fd.includeZero, false);
  }
}

watch(
  () => nodeItem.value?.formData,
  (fd) => {
    restoreFromFormData(fd);
  },
  { immediate: true, deep: true },
);

watch(parentModelContext, (ctx) => {
  if (!modelNodeItemId.value && ctx?.nodeId) {
    modelNodeItemId.value = ctx.nodeId;
  }
}, { immediate: true });

watch(workflowModelNodes, (nodes) => {
  if (modelNodeItemId.value != null) {
    const exists = nodes.some((n) => n.value === modelNodeItemId.value);
    if (!exists) modelNodeItemId.value = parentModelContext.value?.nodeId ?? null;
    return;
  }
  if (parentModelContext.value?.nodeId) {
    modelNodeItemId.value = parentModelContext.value.nodeId;
  } else if (nodes.length === 1) {
    modelNodeItemId.value = nodes[0].value;
  }
}, { immediate: true });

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
      console.warn('[FeatureRank] resize skipped', err);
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
    console.error('[FeatureRank] Plotly render failed', err);
    $q.notify({ type: 'negative', message: 'Failed to render importance chart' });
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

async function handleRun() {
  if (!canRun.value) {
    $q.notify({
      type: 'warning',
      message: 'Connect to a trained model node and run training first.',
    });
    return;
  }

  if (!topN.value || topN.value < 1) {
    $q.notify({ type: 'warning', message: 'Top N must be at least 1' });
    return;
  }

  if (precision.value == null || precision.value < 0 || Number.isNaN(precision.value)) {
    $q.notify({ type: 'warning', message: 'Precision must be a non-negative integer' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.runNodeItem(nodeItem.value);
    await nextTick();
    await renderPlot();
    if (hasRunResult.value || hasPlotlyFigure.value) {
      $q.notify({ type: 'positive', message: 'Feature rank completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No feature importance data returned' });
    }
  } catch {
    $q.notify({ type: 'negative', message: 'Feature rank failed' });
  } finally {
    running.value = false;
  }
}
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.feature-rank-banner,
.feature-rank-pass-through {
  background: rgba(56, 189, 248, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.2);
  color: #e2e8f0;
}

.feature-rank-pass-through {
  background: rgba(148, 163, 184, 0.08);
  border-color: rgba(148, 163, 184, 0.2);
}

.feature-rank-banner :deep(code) {
  font-size: 0.85em;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(2, 6, 23, 0.45);
}

.feature-rank-banner__link {
  color: var(--enp-accent, #38bdf8);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.feature-rank-plot-heading {
  color: var(--enp-text, #e2e8f0);
  opacity: 0.95;
}

.feature-rank-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.feature-rank-plot-host {
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;
}

.feature-rank-plot-host--loading {
  opacity: 0.65;
}

.feature-rank-scores-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>
