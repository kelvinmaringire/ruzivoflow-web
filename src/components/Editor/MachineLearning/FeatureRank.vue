<template>
  <div class="editor-node-panel feature-rank-node-container">
    <div
      v-if="!hasUpstreamConnection"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a <strong>Train</strong> or <strong>Evaluation</strong> node,
        then run that upstream node so a completed model is available.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <div
          v-if="modelSourceContext?.modelReady"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="model_training"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Model ready from connected upstream node.
          </div>
          <q-chip
            dense
            size="sm"
            class="q-mt-sm"
          >
            {{ sourceNodeItem?.name }}
          </q-chip>
          <div
            v-if="modelSourceSummary"
            class="upstream-preview__meta text-caption q-mt-xs"
          >
            {{ modelSourceSummary }}
          </div>
        </div>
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
            Run the connected Train or Evaluation node so feature importance can be computed.
          </div>
          <q-chip
            v-if="sourceNodeItem"
            dense
            size="sm"
            class="q-mt-sm"
          >
            {{ sourceNodeItem.name }}
          </q-chip>
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="leaderboard"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Rank features by how useful they are to your trained model.
          <strong>Gain</strong> is the best starting point for most workflows.
        </p>
      </div>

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
        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="importanceType"
              :options="IMPORTANCE_TYPE_OPTIONS"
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
              <template #option="scope">
                <q-item v-bind="scope.itemProps">
                  <q-item-section>
                    <q-item-label>{{ scope.opt.label }}</q-item-label>
                    <q-item-label caption>{{ scope.opt.description }}</q-item-label>
                  </q-item-section>
                </q-item>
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
            label="Apply feature rank"
            icon="play_circle"
            dense
            unelevated
            :disable="!canRun"
            :loading="running"
            @click="handleRun"
          />
        </div>
      </div>

      <div
        v-if="isPassThrough"
        class="editor-node-intro editor-node-intro--info q-mb-md"
      >
        <q-icon
          name="info"
          color="grey-5"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Connected — model context is available, but feature importance has not been computed yet.
          Click <strong>Apply feature rank</strong>.
        </p>
      </div>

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

      <div class="chart-result-section upstream-preview q-mt-md">
        <div
          v-if="responseMessage && !hasPlotlyFigure && !running"
          class="editor-node-placeholder upstream-preview__empty q-mb-md"
        >
          <q-icon
            name="info"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            {{ responseMessage }}
          </div>
        </div>

        <section
          v-show="hasPlotlyFigure || running"
          class="feature-rank-plot-section"
        >
          <div class="text-subtitle2 text-weight-medium row items-center no-wrap q-mb-xs">
            <q-icon
              name="leaderboard"
              size="sm"
              class="q-mr-xs"
            />
            <span>Importance chart</span>
            <q-chip
              v-if="chartMetaLabel"
              dense
              outline
              color="primary"
              class="q-ml-sm"
            >
              {{ chartMetaLabel }}
            </q-chip>
            <q-space />
            <q-btn
              v-if="hasPlotlyFigure"
              flat
              dense
              no-caps
              color="primary"
              icon="open_in_new"
              label="Expand"
              class="feature-rank-expand-btn"
              @click="openChartPreview"
            >
              <q-tooltip>Open chart in a larger view</q-tooltip>
            </q-btn>
          </div>
          <div
            ref="plotHostRef"
            class="feature-rank-plot-host"
            :class="{ 'feature-rank-plot-host--loading': running }"
          />
        </section>

        <div
          v-if="!hasPlotlyFigure && !running && !responseMessage && hasUpstreamConnection"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="leaderboard"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Configure options and click <strong>Apply feature rank</strong> to generate the chart
            and ranked table.
          </div>
        </div>
      </div>

      <q-dialog
        v-model="chartPreviewOpen"
        :maximized="chartPreviewMaximized"
        transition-show="slide-up"
        transition-hide="slide-down"
        class="feature-rank-preview-dialog"
      >
        <q-card
          class="node-info-dialog"
          :class="{ 'node-info-dialog--maximized': chartPreviewMaximized }"
        >
          <q-bar class="node-info-dialog__bar">
            <q-space />
            <q-btn
              dense
              flat
              :icon="chartPreviewMaximized ? 'filter_none' : 'crop_square'"
              @click="chartPreviewMaximized = !chartPreviewMaximized"
            >
              <q-tooltip class="bg-white text-primary">
                {{ chartPreviewMaximized ? 'Restore down' : 'Maximize' }}
              </q-tooltip>
            </q-btn>
            <q-btn
              dense
              flat
              icon="close"
              @click="chartPreviewOpen = false"
            >
              <q-tooltip class="bg-white text-primary">Close</q-tooltip>
            </q-btn>
          </q-bar>

          <q-card-section class="node-info-dialog__head">
            <div class="node-info-dialog__kicker">Chart preview</div>
            <div class="node-info-dialog__title node-info-dialog__title-row">
              <q-icon
                name="leaderboard"
                size="sm"
              />
              <span>Importance chart</span>
              <q-chip
                v-if="chartMetaLabel"
                dense
                outline
                color="primary"
              >
                {{ chartMetaLabel }}
              </q-chip>
            </div>
          </q-card-section>

          <q-card-section class="node-info-dialog__body">
            <div
              ref="plotDialogHostRef"
              class="feature-rank-plot-host feature-rank-plot-host--dialog"
            />
          </q-card-section>
        </q-card>
      </q-dialog>

      <q-table
        v-if="scoreRows.length"
        title="Ranked features"
        :rows="scoreRows"
        :columns="SCORE_COLUMNS"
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
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { extractErrorMessage, normalizeBool } from 'src/utils/editorNodeUtils';
import { usePlotlyFigureHost } from 'src/components/Editor/Visualization/utils/usePlotlyFigureHost';
import { patchFeatureRankPlotLayout } from './utils/featureRankChartConfig';

defineOptions({ name: 'FeatureRankNodePanel' });

const MODEL_SOURCE_IDS = new Set([
  'train',
  'evaluation',
  'evaluate',
  'load_model',
]);

const IMPORTANCE_TYPE_OPTIONS = [
  {
    label: 'Gain (recommended)',
    value: 'gain',
    description: 'Shows how much each feature improves predictions — best for finding what matters most.',
  },
  {
    label: 'Split',
    value: 'split',
    description: 'Shows how often the model uses each feature when making decisions.',
  },
  {
    label: 'Cover',
    value: 'cover',
    description: 'Shows how many rows each feature influences across the whole dataset.',
  },
  {
    label: 'Auto',
    value: 'auto',
    description: 'Uses the model’s default method (usually the same as Split). Pick this if unsure.',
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

const props = defineProps({
  nodeItemId: Number,
});

const $q = useQuasar();
const editorStore = useEditorStore();

const importanceType = ref('gain');
const topN = ref(25);
const ignoreZero = ref(true);
const precision = ref(3);
const running = ref(false);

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

function nodeOriginalId(node) {
  return String(node?.original_id || '').trim().toLowerCase();
}

function isModelSourceNode(node) {
  if (!node) return false;
  return MODEL_SOURCE_IDS.has(nodeOriginalId(node));
}

function getModelContextFromNode(node) {
  if (!isModelSourceNode(node)) return null;
  const rd = normalizeResponseData(node.response_data);
  if (!rd) return null;

  const evalCfg = rd.eval_config ?? rd.evalConfig ?? {};
  const trainConfig = { ...(rd.train_config ?? rd.trainConfig ?? {}) };
  const modelFileId = rd.model_file_id ?? rd.modelFileId ?? evalCfg.model_file_id;
  if (modelFileId == null) return null;

  if (nodeOriginalId(node) === 'evaluation' || nodeOriginalId(node) === 'evaluate') {
    if (evalCfg.task_type) trainConfig.task_type = evalCfg.task_type;
    if (evalCfg.target_column) trainConfig.target_column = evalCfg.target_column;
    if (evalCfg.feature_names) trainConfig.feature_names = evalCfg.feature_names;
    if (evalCfg.status === 'complete') trainConfig.status = 'complete';
  }

  const featureNames = trainConfig.feature_names;
  const hasFeatures = Array.isArray(featureNames) && featureNames.length > 0;
  const modelReady = modelFileId != null && (
    trainConfig.status === 'complete'
    || evalCfg.status === 'complete'
    || hasFeatures
  );

  return {
    modelFileId: Number(modelFileId),
    trainConfig,
    nodeId: node.id,
    htmlId: node.html_id,
    name: node.name,
    modelReady,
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

const modelSourceContext = computed(
  () => getModelContextFromNode(sourceNodeItem.value),
);

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const rankConfig = computed(
  () => outputResponseData.value?.rank_config
    ?? outputResponseData.value?.rankConfig
    ?? null,
);

const activeTrainConfig = computed(
  () => modelSourceContext.value?.trainConfig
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

const hasUpstreamConnection = computed(
  () => Boolean(incomingConnection.value && isModelSourceNode(sourceNodeItem.value)),
);

const modelSourceSummary = computed(() => {
  const cfg = activeTrainConfig.value;
  if (!cfg) return '';
  const parts = [];
  if (cfg.task_type) parts.push(cfg.task_type);
  if (cfg.target_column) parts.push(`target: ${cfg.target_column}`);
  if (modelFeatureCount.value != null) parts.push(`${modelFeatureCount.value} features`);
  return parts.join(' · ');
});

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

const importanceTypeHint = computed(() => {
  const opt = IMPORTANCE_TYPE_OPTIONS.find((o) => o.value === importanceType.value);
  return opt?.description ?? '';
});

const canRun = computed(() => Boolean(modelSourceContext.value?.modelReady));

const {
  plotHostRef,
  renderPlot,
  chartPreviewOpen,
  chartPreviewMaximized,
  plotDialogHostRef,
  openChartPreview,
} = usePlotlyFigureHost({
  plotlyFigure,
  plotFigureRenderKey,
  chartLogTag: 'FeatureRank',
  busy: running,
  patchPlotLayout: patchFeatureRankPlotLayout,
});

function normalizeImportanceType(raw) {
  const allowed = new Set(IMPORTANCE_TYPE_OPTIONS.map((o) => o.value));
  const value = String(raw || 'gain').trim().toLowerCase();
  return allowed.has(value) ? value : 'gain';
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

  if (sourceNodeItem.value) {
    payload.model_source_html_id = sourceNodeItem.value.html_id;
    payload.model_node_item_id = sourceNodeItem.value.id;
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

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

watch(
  () => incomingConnection.value?.sourceId,
  (sourceId) => {
    if (sourceId && props.nodeItemId) {
      void editorStore.fetchNodeItem(props.nodeItemId);
    }
  },
  { immediate: true },
);

async function handleRun() {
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
    const src = sourceNodeItem.value;
    if (src?.id) {
      await editorStore.fetchNodeItem(src.id);
    }
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderPlot();
    if (hasRunResult.value || hasPlotlyFigure.value) {
      $q.notify({ type: 'positive', message: 'Feature rank completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'No feature importance data returned' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Feature rank failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  importanceType.value = 'gain';
  topN.value = 25;
  ignoreZero.value = true;
  precision.value = 3;
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState,
  buildFormPayload: () => buildFormData(),
  isBusy: running,
});

defineExpose({
  clearConfiguration,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.chart-result-section {
  flex-shrink: 0;
}

.feature-rank-expand-btn {
  flex-shrink: 0;
}

.feature-rank-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.feature-rank-plot-host {
  position: relative;
  flex: 1 1 auto;
  min-height: min(320px, 42vh);
  width: 100%;
  border-radius: var(--enp-radius-sm, 10px);
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  background: rgba(2, 6, 23, 0.35);
  overflow: hidden;

  :deep(.modebar) {
    position: absolute !important;
    top: 0 !important;
    right: 0 !important;
    left: auto !important;
    bottom: auto !important;
    transform: none !important;
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    background: transparent !important;
  }

  :deep(.modebar-group) {
    display: inline-flex !important;
    flex-direction: row !important;
    float: none !important;
    background: transparent !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  :deep(.modebar-btn) {
    background: transparent !important;
  }
}

.feature-rank-plot-host--loading {
  opacity: 0.65;
}

.feature-rank-plot-host--dialog {
  flex: 1 1 auto;
  min-height: min(360px, 50vh);
  width: 100%;
}

.feature-rank-scores-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

<style lang="scss">
.feature-rank-preview-dialog .q-dialog__inner {
  z-index: 7000;
}
</style>
