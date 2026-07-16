<template>
  <div class="editor-node-panel clustering-node-container">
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
        Connect this node after <strong>Cleaning</strong> (and optionally
        <strong>Preprocess</strong>) so numeric rows are available for clustering.
      </div>
    </div>

    <template v-else>
      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          title="Input dataset"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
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
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="editor-node-intro q-mb-md">
        <q-icon
          name="hub"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Group rows with unsupervised clustering (K-Means, DBSCAN, hierarchical, or BIRCH).
          Handle missing values upstream with <strong>Cleaning</strong>. Feature columns can
          be chosen here or inherited from upstream <strong>Preprocess</strong>.
        </p>
      </div>

      <q-list
        v-if="upstreamFeatureHint.length"
        dense
        bordered
        separator
        dark
        class="rounded-borders q-mb-md"
      >
        <q-item>
          <q-item-section>
            <q-item-label class="text-weight-bold">
              Upstream feature hint
            </q-item-label>
            <q-item-label caption>
              Used when feature columns are left empty
            </q-item-label>
          </q-item-section>
        </q-item>
        <q-item>
          <q-item-section>
            <q-item-label caption>Features</q-item-label>
            <q-item-label class="text-caption">
              {{ upstreamFeatureHint.join(', ') }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>

      <div class="column q-gutter-md q-mb-md">
        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="algorithm"
              :options="ALGORITHM_OPTIONS"
              label="Algorithm"
              emit-value
              map-options
              dense
              filled
              dark
              :hint="algorithmHint"
            >
              <template #prepend>
                <q-icon name="hub" />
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
              v-model="clusterLabelColumn"
              label="Cluster label column"
              dense
              filled
              dark
              hint="Output column name for cluster assignments (default cluster)."
            >
              <template #prepend>
                <q-icon name="label" />
              </template>
            </q-input>
          </div>
        </div>

        <div class="row q-col-gutter-sm">
          <div
            v-if="showNClusters"
            class="col-12 col-sm-4"
          >
            <q-input
              v-model.number="nClusters"
              type="number"
              label="Number of clusters"
              dense
              filled
              dark
              :min="2"
              :hint="nClustersHint"
            >
              <template #prepend>
                <q-icon name="looks_3" />
              </template>
            </q-input>
          </div>
          <div class="col-12 col-sm-4">
            <q-select
              v-model="idColumn"
              :options="columnOptions"
              label="ID column (optional)"
              emit-value
              map-options
              dense
              filled
              dark
              clearable
              hint="Passthrough — kept in output, not used as a feature."
            >
              <template #prepend>
                <q-icon name="badge" />
              </template>
            </q-select>
          </div>
          <div class="col-12 col-sm-4">
            <q-toggle
              v-model="scaleFeatures"
              label="Scale features"
              color="primary"
              dark
            />
            <div class="text-caption q-mt-xs q-pl-sm">
              Rescales numeric columns so one feature does not dominate clustering
              (e.g. monthly spend vs. support tickets). Leave on for most datasets.
            </div>
          </div>
        </div>

        <q-select
          :model-value="excludeColumns"
          :options="excludeColumnOptions"
          label="Ignored columns (optional)"
          multiple
          use-chips
          emit-value
          map-options
          dense
          filled
          dark
          clearable
          hint="Excluded from features — not clustered."
          @update:model-value="excludeColumns = normalizeMultiSelect($event)"
        >
          <template #prepend>
            <q-icon name="block" />
          </template>
        </q-select>

        <q-select
          :model-value="featureColumns"
          :options="featureColumnOptions"
          label="Feature columns (optional)"
          multiple
          use-chips
          emit-value
          map-options
          dense
          filled
          dark
          clearable
          hint="Numeric columns only. Empty = upstream features or all numeric columns."
          @update:model-value="featureColumns = normalizeMultiSelect($event)"
        >
          <template #prepend>
            <q-icon name="view_column" />
          </template>
        </q-select>

        <q-expansion-item
          v-if="algorithm === 'kmeans'"
          dense
          dark
          icon="tune"
          label="K-Means options"
          header-class="clustering-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="maxIter"
                  type="number"
                  label="Max iterations"
                  dense
                  filled
                  dark
                  :min="1"
                  hint="How many tries to improve centers (default 300). Higher may take longer."
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="randomState"
                  type="number"
                  label="Random state"
                  dense
                  filled
                  dark
                  hint="Default 42."
                >
                  <template #prepend>
                    <q-icon name="casino" />
                  </template>
                </q-input>
              </div>
              <div class="col-12 col-sm-4">
                <q-select
                  v-model="kmeansAlgorithm"
                  :options="KMEANS_ALGORITHM_OPTIONS"
                  label="K-Means algorithm"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
                <div
                  v-if="kmeansAlgorithmHint"
                  class="text-caption clustering-kmeans-algo-hint"
                >
                  {{ kmeansAlgorithmHint }}
                </div>
              </div>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          v-if="algorithm === 'dbscan'"
          dense
          dark
          icon="tune"
          label="DBSCAN options"
          header-class="clustering-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="eps"
                  type="number"
                  label="eps"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.01"
                />
                <div class="text-caption clustering-option-hint">
                  Max distance to count points as neighbors (default 0.5).
                  Smaller values make it harder for points to find neighbors.
                </div>
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="minSamples"
                  type="number"
                  label="min_samples"
                  dense
                  filled
                  dark
                  :min="1"
                />
                <div class="text-caption clustering-option-hint">
                  Minimum neighbors needed to form a dense area (default 5).
                  Higher values usually produce fewer clusters and more noise points.
                </div>
              </div>
              <div class="col-12 col-sm-4">
                <q-select
                  v-model="dbscanMetric"
                  :options="DBSCAN_METRIC_OPTIONS"
                  label="Metric"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
                <div
                  v-if="dbscanMetricHint"
                  class="text-caption clustering-option-hint"
                >
                  {{ dbscanMetricHint }}
                </div>
              </div>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          v-if="algorithm === 'agglomerative'"
          dense
          dark
          icon="tune"
          label="Agglomerative options"
          header-class="clustering-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-6">
                <q-select
                  v-model="linkage"
                  :options="LINKAGE_OPTIONS"
                  label="Linkage"
                  emit-value
                  map-options
                  dense
                  filled
                  dark
                />
                <div
                  v-if="agglomerativeLinkageHint"
                  class="text-caption clustering-option-hint"
                >
                  {{ agglomerativeLinkageHint }}
                </div>
              </div>
              <div class="col-12 col-sm-6">
                <q-input
                  v-model.number="distanceThreshold"
                  type="number"
                  label="Distance threshold (optional)"
                  dense
                  filled
                  dark
                  clearable
                  :min="0"
                  step="0.01"
                  hint="Set to choose clusters by distance (ignores 'Number of clusters')."
                />
              </div>
            </div>
            <div
              v-if="linkage === 'ward'
                && distanceThreshold != null
                && !Number.isNaN(distanceThreshold)"
              class="editor-node-intro editor-node-intro--warning"
            >
              <q-icon
                name="warning"
                color="warning"
                class="editor-node-intro__icon"
              />
              <p class="text-body2 editor-node-intro__text q-mb-none">
                <strong>ward</strong> linkage does not support distance threshold mode.
                Use complete, average, or single linkage instead.
              </p>
            </div>
          </div>
        </q-expansion-item>

        <q-expansion-item
          v-if="algorithm === 'birch'"
          dense
          dark
          icon="tune"
          label="BIRCH options"
          header-class="clustering-expansion-header"
        >
          <div class="column q-gutter-md q-pa-sm">
            <div class="row q-col-gutter-sm">
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="birchThreshold"
                  type="number"
                  label="Threshold"
                  dense
                  filled
                  dark
                  :min="0"
                  step="0.01"
                  hint="How tightly BIRCH groups points (default 0.5)."
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="branchingFactor"
                  type="number"
                  label="Branching factor"
                  dense
                  filled
                  dark
                  :min="2"
                  hint="How many sub-groups it keeps at once (default 50)."
                />
              </div>
              <div class="col-12 col-sm-4">
                <q-input
                  v-model.number="birchNClusters"
                  type="number"
                  label="n_clusters (optional)"
                  dense
                  filled
                  dark
                  clearable
                  :min="2"
                  hint="Leave empty to let BIRCH pick cluster count automatically."
                />
              </div>
            </div>
          </div>
        </q-expansion-item>

        <div class="row q-col-gutter-sm">
          <div class="col-12 col-sm-6">
            <q-select
              v-model="theme"
              :options="CHART_THEME_OPTIONS"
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
        </div>

        <div class="row justify-end">
          <q-btn
            color="primary"
            label="Apply clustering"
            icon="play_circle"
            dense
            unelevated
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
          Connected — input data is available, but clustering has not been run yet.
          Click <strong>Apply clustering</strong> to fit clusters and append labels.
        </p>
      </div>

      <template v-if="clusterConfig && hasRunResult">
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
                Cluster summary
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-badge :color="clusterStatusColor">
                {{ clusterConfig.status }}
              </q-badge>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Algorithm</q-item-label>
              <q-item-label>{{ clusterConfig.algorithm }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Label column</q-item-label>
              <q-item-label>{{ clusterConfig.cluster_label_column }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Scale features</q-item-label>
              <q-item-label>{{ clusterConfig.scale_features ? 'Yes' : 'No' }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="clusterConfig.feature_columns?.length">
            <q-item-section>
              <q-item-label caption>Feature columns</q-item-label>
              <q-item-label class="text-caption">
                {{ clusterConfig.feature_columns.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="clusterMetrics">
            <q-item-section>
              <q-item-label caption>Clusters found</q-item-label>
              <q-item-label>{{ clusterMetrics.n_clusters ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ clusterMetrics.n_samples ?? '—' }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Noise points</q-item-label>
              <q-item-label>{{ clusterMetrics.n_noise ?? 0 }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <q-list
          v-if="qualityMetrics.length"
          dense
          bordered
          separator
          dark
          class="rounded-borders q-mb-md"
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Quality metrics
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item
            v-for="metric in qualityMetrics"
            :key="metric.key"
          >
            <q-item-section>
              <q-item-label caption>{{ metric.label }}</q-item-label>
              <q-item-label>{{ metric.value }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="clusterMetrics?.metrics_note">
            <q-item-section>
              <q-item-label caption>Note</q-item-label>
              <q-item-label class="text-caption">
                {{ clusterMetrics.metrics_note }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>

        <q-table
          v-if="clusterSizeRows.length"
          title="Cluster sizes"
          :rows="clusterSizeRows"
          :columns="CLUSTER_SIZE_COLUMNS"
          row-key="cluster"
          dense
          flat
          bordered
          dark
          class="clustering-sizes-table q-mb-md"
          :pagination="{ rowsPerPage: 10 }"
        />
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
          class="clustering-plot-section"
        >
          <div class="text-subtitle2 text-weight-medium row items-center no-wrap q-mb-xs">
            <q-icon
              name="scatter_plot"
              size="sm"
              class="q-mr-xs"
            />
            <span>Cluster visualization</span>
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
              class="clustering-expand-btn"
              @click="openChartPreview"
            >
              <q-tooltip>Open chart in a larger view</q-tooltip>
            </q-btn>
          </div>
          <div class="text-caption q-mt-xs">
            PC 1 and PC 2 are the first two “principal components” used to show clusters in 2D.
            The clustering itself uses your selected feature columns.
          </div>
          <div
            ref="plotHostRef"
            class="clustering-plot-host"
            :class="{ 'clustering-plot-host--loading': running }"
          />
        </section>

        <div
          v-if="!hasPlotlyFigure && !running && !responseMessage && hasUpstreamData"
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="scatter_plot"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Configure options and click <strong>Apply clustering</strong> to generate the PCA
            scatter (or cluster-size chart) and labeled output.
          </div>
        </div>
      </div>

      <q-dialog
        v-model="chartPreviewOpen"
        :maximized="chartPreviewMaximized"
        transition-show="slide-up"
        transition-hide="slide-down"
        class="clustering-preview-dialog"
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
                name="scatter_plot"
                size="sm"
              />
              <span>Cluster visualization</span>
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
              class="clustering-plot-host clustering-plot-host--dialog"
            />
          </q-card-section>
        </q-card>
      </q-dialog>

      <div
        v-if="outputStats && hasRunResult"
        class="stats-container q-mt-md"
      >
        <q-list
          dense
          bordered
          separator
          dark
        >
          <q-item>
            <q-item-section>
              <q-item-label class="text-weight-bold">
                Output artifacts
              </q-item-label>
            </q-item-section>
          </q-item>
          <q-item>
            <q-item-section>
              <q-item-label caption>Rows</q-item-label>
              <q-item-label>{{ outputStats.rows }}</q-item-label>
            </q-item-section>
            <q-item-section>
              <q-item-label caption>Columns</q-item-label>
              <q-item-label>{{ outputStats.columns }}</q-item-label>
            </q-item-section>
          </q-item>
          <q-item v-if="outputStats?.column_names?.length">
            <q-item-section>
              <q-item-label caption>Column names</q-item-label>
              <q-item-label class="text-caption">
                {{ outputStats.column_names.join(', ') }}
              </q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </div>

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
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import { usePlotlyFigureHost } from 'src/components/Editor/Visualization/utils/usePlotlyFigureHost';
import {
  CHART_THEME_OPTIONS,
  DEFAULT_CHART_THEME,
  resolveChartTheme,
} from 'src/components/Editor/Visualization/utils/chartThemes';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import {
  hasTablePreviewData,
  resolveTablePreviewResponse,
} from '../PlotlyTable/plotlyTable';

defineOptions({ name: 'ClusteringNodePanel' });

const ALGORITHM_OPTIONS = [
  {
    label: 'K-Means',
    value: 'kmeans',
    description: 'General-purpose partitioning — specify the number of clusters upfront.',
  },
  {
    label: 'DBSCAN',
    value: 'dbscan',
    description: 'Density-based grouping with automatic noise/outlier detection (-1 labels).',
  },
  {
    label: 'Agglomerative',
    value: 'agglomerative',
    description: 'Hierarchical clustering — merge points bottom-up with linkage control.',
  },
  {
    label: 'BIRCH',
    value: 'birch',
    description: 'Scalable clustering for large datasets via a CF-tree summary.',
  },
];

const KMEANS_ALGORITHM_OPTIONS = [
  { label: 'Lloyd (default)', value: 'lloyd' },
  { label: 'Elkan', value: 'elkan' },
];

const DBSCAN_METRIC_OPTIONS = [
  { label: 'Euclidean', value: 'euclidean' },
  { label: 'Manhattan', value: 'manhattan' },
  { label: 'Cosine', value: 'cosine' },
  { label: 'Minkowski', value: 'minkowski' },
];

const LINKAGE_OPTIONS = [
  { label: 'Ward', value: 'ward' },
  { label: 'Complete', value: 'complete' },
  { label: 'Average', value: 'average' },
  { label: 'Single', value: 'single' },
];

const CLUSTER_SIZE_COLUMNS = [
  {
    name: 'cluster', label: 'Cluster', field: 'cluster', align: 'left', sortable: true,
  },
  {
    name: 'count', label: 'Rows', field: 'count', align: 'right', sortable: true,
  },
];

const ALLOWED_ALGORITHMS = new Set(ALGORITHM_OPTIONS.map((o) => o.value));
const ALLOWED_KMEANS_ALGORITHMS = new Set(KMEANS_ALGORITHM_OPTIONS.map((o) => o.value));
const ALLOWED_DBSCAN_METRICS = new Set(DBSCAN_METRIC_OPTIONS.map((o) => o.value));
const ALLOWED_LINKAGE = new Set(LINKAGE_OPTIONS.map((o) => o.value));

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const algorithm = ref('kmeans');
const nClusters = ref(3);
const scaleFeatures = ref(true);
const clusterLabelColumn = ref('cluster');
const idColumn = ref(null);
const excludeColumns = ref([]);
const featureColumns = ref([]);
const theme = ref(DEFAULT_CHART_THEME);

const maxIter = ref(300);
const randomState = ref(42);
const kmeansAlgorithm = ref('lloyd');

const eps = ref(0.5);
const minSamples = ref(5);
const dbscanMetric = ref('euclidean');

const linkage = ref('ward');
const distanceThreshold = ref(null);

const birchThreshold = ref(0.5);
const branchingFactor = ref(50);
const birchNClusters = ref(null);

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

function pickMlFeaturesConfig(responseData) {
  const rd = normalizeResponseData(responseData);
  const ml = rd?.ml_config;
  if (!ml || typeof ml !== 'object') return null;
  const features = ml.selected_features;
  if (Array.isArray(features) && features.length) return ml;
  return null;
}

function findUpstreamFeatureConfig(startNode, workflowId) {
  const visited = new Set();
  const { connections, node_items: nodeItems } = editorStore;

  const walk = (node) => {
    if (!node || visited.has(node.html_id)) return null;
    visited.add(node.html_id);

    const ml = pickMlFeaturesConfig(node.response_data);
    if (ml) return ml;

    const sourceId = connections.find(
      (c) => c.workflow === workflowId && c.targetId === node.html_id,
    )?.sourceId;
    if (!sourceId) return null;

    const parent = nodeItems.find((n) => n.html_id === sourceId) ?? null;
    return walk(parent);
  };

  return walk(startNode);
}

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const sourceNodeItem = computed(() => {
  const node = nodeItem.value;
  if (!node) return null;
  const connection = editorStore.connections.find(
    (c) => c.workflow === node.workflow && c.targetId === node.html_id,
  );
  if (!connection?.sourceId) return null;
  return editorStore.node_items.find((n) => n.html_id === connection.sourceId);
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const upstreamColumnsKey = computed(
  () => availableColumns.value.join('\0'),
);

const upstreamFeatureConfig = computed(() => {
  const start = sourceNodeItem.value;
  const workflowId = nodeItem.value?.workflow;
  if (!start || !workflowId) return null;
  return findUpstreamFeatureConfig(start, workflowId);
});

const hasUpstreamData = computed(() => {
  const rd = sourceNodeItem.value?.response_data;
  if (!rd) return false;
  if (rd.parquet_file_id != null) return true;
  return availableColumns.value.length > 0;
});

const resolvedUpstreamPreviewResponse = computed(
  () => resolveTablePreviewResponse(sourceNodeItem.value?.response_data)
    ?? sourceNodeItem.value?.response_data,
);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(resolvedUpstreamPreviewResponse.value),
);

const outputResponseData = computed(
  () => normalizeResponseData(nodeItem.value?.response_data),
);

const clusterConfig = computed(
  () => outputResponseData.value?.cluster_config
    ?? outputResponseData.value?.clusterConfig
    ?? null,
);

const upstreamFeatureHint = computed(() => {
  const fromUpstream = upstreamFeatureConfig.value?.selected_features;
  if (Array.isArray(fromUpstream) && fromUpstream.length) {
    return fromUpstream.map(String);
  }
  const cfg = clusterConfig.value?.feature_columns;
  if (Array.isArray(cfg) && cfg.length) return cfg.map(String);
  return [];
});

const clusterMetrics = computed(
  () => outputResponseData.value?.cluster_metrics
    ?? outputResponseData.value?.clusterMetrics
    ?? null,
);

const outputStats = computed(() => outputResponseData.value?.stats ?? null);

const hasRunResult = computed(
  () => clusterConfig.value?.status === 'complete',
);

const isPassThrough = computed(
  () => clusterConfig.value?.status === 'not_executed',
);

const clusterStatusColor = computed(() => {
  const status = clusterConfig.value?.status;
  if (status === 'complete') return 'positive';
  if (status === 'not_executed') return 'grey-7';
  return 'warning';
});

const upstreamStatsSummary = computed(() => {
  const stats = sourceNodeItem.value?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
});

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const excludeColumnOptions = computed(() => availableColumns.value
  .filter((col) => col !== idColumn.value)
  .map((col) => ({ label: col, value: col })));

const featureColumnOptions = computed(() => availableColumns.value
  .filter((col) => {
    if (col === idColumn.value) return false;
    if (excludeColumns.value.includes(col)) return false;
    return true;
  })
  .map((col) => ({ label: col, value: col })));

const showNClusters = computed(() => {
  if (algorithm.value === 'kmeans') return true;
  if (algorithm.value === 'agglomerative') {
    return distanceThreshold.value == null || Number.isNaN(distanceThreshold.value);
  }
  if (algorithm.value === 'birch') return false;
  return false;
});

const algorithmHint = computed(() => {
  const opt = ALGORITHM_OPTIONS.find((o) => o.value === algorithm.value);
  return opt?.description ?? '';
});

const kmeansAlgorithmHint = computed(() => {
  if (algorithm.value !== 'kmeans') return '';
  if (kmeansAlgorithm.value === 'elkan') {
    return 'Elkan is the same K-Means idea, but can converge faster by skipping some distance calculations (when it fits your data).';
  }
  return 'Lloyd is the classic K-Means method (safe default). It updates cluster centers using the standard assignment step.';
});

const dbscanMetricHint = computed(() => {
  if (algorithm.value !== 'dbscan') return '';
  if (dbscanMetric.value === 'euclidean') return 'Euclidean uses straight-line distance (good general default).';
  if (dbscanMetric.value === 'manhattan') return 'Manhattan uses city-block distance (taxicab geometry).';
  if (dbscanMetric.value === 'cosine') return 'Cosine compares direction (ignores the “size” of the numbers).';
  if (dbscanMetric.value === 'minkowski') {
    return 'Minkowski is a general distance family (covers several “shapes” of distance).';
  }
  return '';
});

const agglomerativeLinkageHint = computed(() => {
  if (algorithm.value !== 'agglomerative') return '';
  if (linkage.value === 'ward') {
    return 'Ward builds compact clusters (best with Euclidean distance).';
  }
  if (linkage.value === 'complete') {
    return 'Complete uses the farthest points to decide merges (tends to keep clusters tight).';
  }
  if (linkage.value === 'average') {
    return 'Average uses the typical distance between clusters (smoother merges).';
  }
  if (linkage.value === 'single') {
    return 'Single uses the closest points (can “chain” clusters together).';
  }
  return '';
});

const nClustersHint = computed(() => {
  if (algorithm.value === 'birch') return 'Optional for BIRCH — set in BIRCH options.';
  return 'Minimum 2 clusters.';
});

function formatMetricValue(value) {
  if (value == null || Number.isNaN(value)) return '—';
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
      return value.toExponential(3);
    }
    return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
  }
  return String(value);
}

const clusterSizeRows = computed(() => {
  const sizes = clusterMetrics.value?.cluster_sizes;
  if (!sizes || typeof sizes !== 'object') return [];
  return Object.entries(sizes).map(([key, count]) => ({
    cluster: key === 'noise' ? 'Noise (-1)' : key,
    count,
  }));
});

const qualityMetricDefs = [
  { key: 'silhouette_score', label: 'Silhouette score' },
  { key: 'davies_bouldin_score', label: 'Davies–Bouldin score' },
  { key: 'calinski_harabasz_score', label: 'Calinski–Harabasz score' },
  { key: 'inertia', label: 'Inertia (K-Means)' },
];

const qualityMetrics = computed(() => {
  const metrics = clusterMetrics.value;
  if (!metrics) return [];
  return qualityMetricDefs
    .map(({ key, label }) => ({
      key,
      label,
      value: formatMetricValue(metrics[key]),
    }))
    .filter((row) => row.value !== '—');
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
  const algo = clusterConfig.value?.algorithm ?? algorithm.value;
  const n = clusterMetrics.value?.n_clusters;
  if (!algo) return '';
  if (n != null) return `${algo} · ${n} clusters`;
  return algo;
});

const plotFigureRenderKey = computed(() => {
  const fig = plotlyFigure.value;
  if (!fig) return '';
  try {
    return JSON.stringify({
      n: fig.data?.length ?? 0,
      algo: clusterConfig.value?.algorithm ?? algorithm.value,
      status: clusterConfig.value?.status,
    });
  } catch {
    return 'plot';
  }
});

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
  chartLogTag: 'Clustering',
  busy: running,
});

function normalizeStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map((c) => String(c)).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(',').map((c) => c.trim()).filter(Boolean);
  }
  return [];
}

function normalizeMultiSelect(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  return [value];
}

function pickFormString(fd, ...keys) {
  if (!fd || typeof fd !== 'object') return null;
  const hit = keys.find((key) => {
    const val = fd[key];
    return val != null && String(val).trim() !== '';
  });
  return hit != null ? String(fd[hit]).trim() : null;
}

function normalizeAlgorithm(raw) {
  const aliases = {
    'k-means': 'kmeans',
    k_means: 'kmeans',
    hierarchical: 'agglomerative',
    agg: 'agglomerative',
  };
  const value = String(raw || 'kmeans').trim().toLowerCase();
  const normalized = aliases[value] ?? value;
  return ALLOWED_ALGORITHMS.has(normalized) ? normalized : 'kmeans';
}

function buildFormData() {
  const payload = {
    node_item_id: nodeItem.value.id,
    algorithm: algorithm.value,
    scale_features: scaleFeatures.value,
    cluster_label_column: clusterLabelColumn.value.trim() || 'cluster',
    theme: theme.value,
    preview_max_rows: previewMaxRows.value,
  };

  if (sourceNodeItem.value?.response_data) {
    payload.input_data = sourceNodeItem.value.response_data;
  }

  if (idColumn.value) payload.id_column = idColumn.value;
  if (excludeColumns.value.length) payload.exclude_columns = [...excludeColumns.value];
  if (featureColumns.value.length) payload.feature_columns = [...featureColumns.value];

  if (showNClusters.value && nClusters.value != null && !Number.isNaN(nClusters.value)) {
    payload.n_clusters = nClusters.value;
  }

  if (algorithm.value === 'kmeans') {
    payload.max_iter = maxIter.value;
    payload.random_state = randomState.value;
    payload.kmeans_algorithm = kmeansAlgorithm.value;
  }

  if (algorithm.value === 'dbscan') {
    payload.eps = eps.value;
    payload.min_samples = minSamples.value;
    payload.metric = dbscanMetric.value;
  }

  if (algorithm.value === 'agglomerative') {
    payload.linkage = linkage.value;
    if (distanceThreshold.value != null && !Number.isNaN(distanceThreshold.value)) {
      payload.distance_threshold = distanceThreshold.value;
    }
  }

  if (algorithm.value === 'birch') {
    payload.threshold = birchThreshold.value;
    payload.branching_factor = branchingFactor.value;
    if (birchNClusters.value != null && !Number.isNaN(birchNClusters.value)) {
      payload.n_clusters = birchNClusters.value;
    }
  }

  return payload;
}

function restoreFromFormData(fd) {
  if (!fd || typeof fd !== 'object') return;

  algorithm.value = normalizeAlgorithm(fd.algorithm);

  if (fd.n_clusters != null || fd.nClusters != null) {
    const n = Number(fd.n_clusters ?? fd.nClusters);
    if (!Number.isNaN(n)) nClusters.value = n;
  }

  scaleFeatures.value = normalizeBool(
    fd.scale_features ?? fd.scaleFeatures,
    true,
  );

  const labelCol = pickFormString(fd, 'cluster_label_column', 'clusterLabelColumn');
  clusterLabelColumn.value = labelCol || 'cluster';

  const idCol = pickFormString(fd, 'id_column', 'idColumn');
  idColumn.value = idCol && availableColumns.value.includes(idCol) ? idCol : null;

  excludeColumns.value = normalizeStringList(
    fd.exclude_columns ?? fd.excludeColumns ?? fd.ignored_columns ?? fd.ignoredColumns,
  ).filter((c) => availableColumns.value.includes(c));

  featureColumns.value = normalizeStringList(
    fd.feature_columns ?? fd.featureColumns,
  ).filter((c) => availableColumns.value.includes(c));

  theme.value = resolveChartTheme(fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme);

  if (fd.max_iter != null || fd.maxIter != null) {
    const n = Number(fd.max_iter ?? fd.maxIter);
    if (!Number.isNaN(n)) maxIter.value = n;
  }

  if (fd.random_state != null || fd.randomState != null) {
    const n = Number(fd.random_state ?? fd.randomState);
    if (!Number.isNaN(n)) randomState.value = n;
  }

  const kmAlgo = String(fd.kmeans_algorithm ?? fd.kmeansAlgorithm ?? 'lloyd').toLowerCase();
  kmeansAlgorithm.value = ALLOWED_KMEANS_ALGORITHMS.has(kmAlgo) ? kmAlgo : 'lloyd';

  if (fd.eps != null) {
    const n = Number(fd.eps);
    if (!Number.isNaN(n)) eps.value = n;
  }

  if (fd.min_samples != null || fd.minSamples != null) {
    const n = Number(fd.min_samples ?? fd.minSamples);
    if (!Number.isNaN(n)) minSamples.value = n;
  }

  const metric = String(fd.metric ?? 'euclidean').toLowerCase();
  dbscanMetric.value = ALLOWED_DBSCAN_METRICS.has(metric) ? metric : 'euclidean';

  const link = String(fd.linkage ?? 'ward').toLowerCase();
  linkage.value = ALLOWED_LINKAGE.has(link) ? link : 'ward';

  const distRaw = fd.distance_threshold ?? fd.distanceThreshold;
  if (distRaw != null && distRaw !== '') {
    const n = Number(distRaw);
    distanceThreshold.value = Number.isNaN(n) ? null : n;
  } else {
    distanceThreshold.value = null;
  }

  if (fd.threshold != null) {
    const n = Number(fd.threshold);
    if (!Number.isNaN(n)) birchThreshold.value = n;
  }

  if (fd.branching_factor != null || fd.branchingFactor != null) {
    const n = Number(fd.branching_factor ?? fd.branchingFactor);
    if (!Number.isNaN(n)) branchingFactor.value = n;
  }

  if (algorithm.value === 'birch') {
    const birchNc = fd.n_clusters ?? fd.nClusters;
    if (birchNc != null && birchNc !== '') {
      const n = Number(birchNc);
      birchNClusters.value = Number.isNaN(n) ? null : n;
    } else {
      birchNClusters.value = null;
    }
  }
}

watch(
  [() => nodeItem.value?.formData, upstreamColumnsKey],
  () => {
    if (!availableColumns.value.length) return;
    restoreFromFormData(nodeItem.value?.formData);
  },
  { immediate: true, deep: true },
);

watch(availableColumns, (cols) => {
  if (idColumn.value && !cols.includes(idColumn.value)) {
    idColumn.value = null;
  }
  excludeColumns.value = excludeColumns.value.filter((c) => cols.includes(c));
  featureColumns.value = featureColumns.value.filter((c) => cols.includes(c));
});

async function handleRun() {
  if (!clusterLabelColumn.value?.trim()) {
    $q.notify({ type: 'warning', message: 'Enter a cluster label column name' });
    return;
  }

  if (showNClusters.value && (nClusters.value == null || nClusters.value < 2)) {
    $q.notify({ type: 'warning', message: 'Number of clusters must be at least 2' });
    return;
  }

  if (algorithm.value === 'agglomerative'
    && linkage.value === 'ward'
    && distanceThreshold.value != null
    && !Number.isNaN(distanceThreshold.value)) {
    $q.notify({
      type: 'warning',
      message: 'ward linkage does not support distance threshold mode',
    });
    return;
  }

  if (algorithm.value === 'dbscan' && (eps.value == null || eps.value <= 0)) {
    $q.notify({ type: 'warning', message: 'DBSCAN eps must be greater than 0' });
    return;
  }

  running.value = true;
  try {
    nodeItem.value.formData = buildFormData();
    await editorStore.editNodeItemFormData(nodeItem.value);
    await renderPlot();
    if (hasRunResult.value) {
      $q.notify({ type: 'positive', message: 'Clustering completed' });
    } else if (responseMessage.value) {
      $q.notify({ type: 'warning', message: responseMessage.value });
    } else {
      $q.notify({ type: 'warning', message: 'Clustering finished without a complete result' });
    }
  } catch (err) {
    $q.notify({
      type: 'negative',
      message: extractErrorMessage(err) || 'Clustering failed',
    });
  } finally {
    running.value = false;
  }
}

function resetLocalState() {
  algorithm.value = 'kmeans';
  nClusters.value = 3;
  scaleFeatures.value = true;
  clusterLabelColumn.value = 'cluster';
  idColumn.value = null;
  excludeColumns.value = [];
  featureColumns.value = [];
  theme.value = DEFAULT_CHART_THEME;
  maxIter.value = 300;
  randomState.value = 42;
  kmeansAlgorithm.value = 'lloyd';
  eps.value = 0.5;
  minSamples.value = 5;
  dbscanMetric.value = 'euclidean';
  linkage.value = 'ward';
  distanceThreshold.value = null;
  birchThreshold.value = 0.5;
  branchingFactor.value = 50;
  birchNClusters.value = null;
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

.clustering-kmeans-algo-hint {
  margin-top: 4px;
  padding-left: 4px;
  padding-bottom: 12px;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.clustering-option-hint {
  margin-top: 4px;
  padding-left: 4px;
  padding-bottom: 12px;
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty {
  min-height: min(140px, 22vh);
  padding: 16px 12px;
}

.chart-result-section {
  flex-shrink: 0;
}

.clustering-expand-btn {
  flex-shrink: 0;
}

.clustering-plot-section {
  flex: 1 1 auto;
  min-height: min(360px, 45vh);
  display: flex;
  flex-direction: column;
}

.clustering-plot-host {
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

.clustering-plot-host--loading {
  opacity: 0.65;
}

.clustering-plot-host--dialog {
  flex: 1 1 auto;
  min-height: min(360px, 50vh);
  width: 100%;
}

.clustering-sizes-table {
  background: rgba(15, 23, 42, 0.45);
  border-radius: 8px;
}
</style>

<style lang="scss">
.clustering-preview-dialog .q-dialog__inner {
  z-index: 7000;
}
</style>
