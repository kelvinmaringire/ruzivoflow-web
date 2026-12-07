import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import Clustering from 'src/components/Editor/MachineLearning/Clustering.vue';
import { useEditorStore } from 'src/stores/editor-store';

/**
 * The Clustering panel. It drives four sklearn algorithms from one form, and
 * each takes a different set of parameters — so the payload has to carry only
 * the ones belonging to the chosen algorithm. Sending DBSCAN's eps to K-Means
 * is rejected by sklearn, and sending n_clusters alongside a distance
 * threshold to Agglomerative is a hard error rather than a warning.
 *
 * The n_clusters field is the subtle one: it means different things per
 * algorithm, is hidden entirely for BIRCH (which keeps its own copy), and
 * disappears for Agglomerative the moment a distance threshold is typed.
 */

const notify = vi.hoisted(() => vi.fn());
const plotly = vi.hoisted(() => ({
  purge: vi.fn(),
  react: vi.fn().mockResolvedValue(undefined),
  relayout: vi.fn().mockResolvedValue(undefined),
  Plots: { resize: vi.fn() },
}));

vi.mock('plotly.js-dist-min', () => ({ default: plotly }));

vi.mock('src/boot/axios', () => ({
  api: {
    defaults: { baseURL: 'http://127.0.0.1:8000/', headers: { common: {} } },
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('quasar', () => ({
  useQuasar: () => ({ notify, screen: { lt: {} } }),
  useMeta: () => {},
}));

const NODE_ITEM_ID = 42;
const COLUMNS = ['customer_id', 'revenue', 'seats', 'tenure'];

function sourceNode({ columns = COLUMNS, mlConfig = null, htmlId = 'clean1' } = {}) {
  return {
    id: 1,
    html_id: htmlId,
    name: 'Cleaning',
    workflow: 1,
    original_id: 'cleaning',
    response_data: {
      parquet_file_id: 11,
      stats: { rows: 500, columns: columns.length, column_names: columns },
      ...(mlConfig ? { ml_config: mlConfig } : {}),
    },
  };
}

function mountPanel({
  nodes = [sourceNode()],
  formData = {},
  responseData = null,
} = {}) {
  const store = useEditorStore();
  store.node_items = [
    {
      id: NODE_ITEM_ID,
      html_id: 'clustering1',
      workflow: 1,
      name: 'Clustering',
      original_id: 'clustering',
      formData,
      response_data: responseData,
    },
    ...nodes,
  ];
  store.connections = nodes.map((node, index) => ({
    id: index + 1,
    workflow: 1,
    sourceId: node.html_id,
    targetId: nodes[index + 1]?.html_id ?? 'clustering1',
  }));
  store.editNodeItemFormData = vi.fn().mockResolvedValue({});

  const wrapper = mount(Clustering, {
    props: { nodeItemId: NODE_ITEM_ID },
    shallow: true,
    global: { config: { warnHandler: () => {} } },
  });
  return { wrapper, store };
}

beforeEach(() => {
  setActivePinia(createPinia());
  notify.mockClear();
});

describe('panel defaults', () => {
  it('starts on K-Means with three clusters and scaling on', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.algorithm).toBe('kmeans');
    expect(wrapper.vm.nClusters).toBe(3);
    expect(wrapper.vm.scaleFeatures).toBe(true);
    expect(wrapper.vm.clusterLabelColumn).toBe('cluster');
  });

  it('starts with each algorithm on its own defaults', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.maxIter).toBe(300);
    expect(wrapper.vm.randomState).toBe(42);
    expect(wrapper.vm.kmeansAlgorithm).toBe('lloyd');
    expect(wrapper.vm.eps).toBe(0.5);
    expect(wrapper.vm.minSamples).toBe(5);
    expect(wrapper.vm.dbscanMetric).toBe('euclidean');
    expect(wrapper.vm.linkage).toBe('ward');
    expect(wrapper.vm.distanceThreshold).toBeNull();
    expect(wrapper.vm.birchThreshold).toBe(0.5);
    expect(wrapper.vm.branchingFactor).toBe(50);
    expect(wrapper.vm.birchNClusters).toBeNull();
  });
});

describe('reading the upstream node', () => {
  it('takes its columns from the connected source', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.availableColumns).toEqual(COLUMNS);
    expect(wrapper.vm.hasUpstreamData).toBe(true);
  });

  it('counts a parquet-only response as usable input', () => {
    const node = sourceNode();
    node.response_data.stats = null;
    const { wrapper } = mountPanel({ nodes: [node] });

    expect(wrapper.vm.hasUpstreamData).toBe(true);
  });

  it('has nothing to work with when nothing is connected', () => {
    const { wrapper } = mountPanel({ nodes: [] });

    expect(wrapper.vm.availableColumns).toEqual([]);
    expect(wrapper.vm.hasUpstreamData).toBe(false);
  });

  it('summarises the upstream shape', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamStatsSummary).toBe('500 rows · 4 columns');
  });
});

describe('suggesting features from upstream', () => {
  it('reads a feature list off a nearby ml_config', () => {
    const { wrapper } = mountPanel({
      nodes: [sourceNode({ mlConfig: { selected_features: ['revenue', 'seats'] } })],
    });

    expect(wrapper.vm.upstreamFeatureHint).toEqual(['revenue', 'seats']);
  });

  it('walks past a node that has no feature list', () => {
    const far = sourceNode({
      htmlId: 'featureselect1',
      mlConfig: { selected_features: ['revenue'] },
    });
    const near = sourceNode({ htmlId: 'clean1' });
    near.id = 2;
    const { wrapper } = mountPanel({ nodes: [far, near] });

    expect(wrapper.vm.upstreamFeatureHint).toEqual(['revenue']);
  });

  it('ignores an ml_config with an empty feature list', () => {
    const { wrapper } = mountPanel({
      nodes: [sourceNode({ mlConfig: { selected_features: [] } })],
    });

    expect(wrapper.vm.upstreamFeatureConfig).toBeNull();
  });

  it('falls back to the features the last run used', () => {
    const { wrapper } = mountPanel({
      responseData: { cluster_config: { feature_columns: ['revenue', 'tenure'] } },
    });

    expect(wrapper.vm.upstreamFeatureHint).toEqual(['revenue', 'tenure']);
  });

  it('prefers a live upstream list over the last run', () => {
    const { wrapper } = mountPanel({
      nodes: [sourceNode({ mlConfig: { selected_features: ['seats'] } })],
      responseData: { cluster_config: { feature_columns: ['revenue'] } },
    });

    expect(wrapper.vm.upstreamFeatureHint).toEqual(['seats']);
  });

  it('suggests nothing when there is nothing to suggest', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.upstreamFeatureHint).toEqual([]);
  });

  it('does not loop forever on a cyclic graph', () => {
    const { wrapper, store } = mountPanel();
    store.connections.push({
      id: 9, workflow: 1, sourceId: 'clustering1', targetId: 'clean1',
    });

    expect(wrapper.vm.upstreamFeatureConfig).toBeNull();
  });
});

describe('keeping the column pickers exclusive', () => {
  it('will not offer the ID column as an ignored column', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.idColumn = 'customer_id';

    expect(wrapper.vm.excludeColumnOptions.map((o) => o.value))
      .toEqual(['revenue', 'seats', 'tenure']);
  });

  it('will not offer the ID or an ignored column as a feature', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.idColumn = 'customer_id';
    wrapper.vm.excludeColumns = ['tenure'];

    expect(wrapper.vm.featureColumnOptions.map((o) => o.value)).toEqual(['revenue', 'seats']);
  });

  it('offers every column as an ID', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.columnOptions.map((o) => o.value)).toEqual(COLUMNS);
  });
});

describe('when the cluster count field applies', () => {
  it('shows for K-Means', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.showNClusters).toBe(true);
  });

  it('hides for DBSCAN, which finds its own', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'dbscan';

    expect(wrapper.vm.showNClusters).toBe(false);
  });

  it('hides for BIRCH, which keeps its own copy of the field', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'birch';

    expect(wrapper.vm.showNClusters).toBe(false);
    expect(wrapper.vm.nClustersHint).toContain('BIRCH options');
  });

  it('shows for Agglomerative until a distance threshold is typed', () => {
    /** sklearn takes one or the other, never both. */
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';

    expect(wrapper.vm.showNClusters).toBe(true);

    wrapper.vm.distanceThreshold = 1.5;
    expect(wrapper.vm.showNClusters).toBe(false);
  });

  it('comes back when the threshold is cleared', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';
    wrapper.vm.distanceThreshold = Number.NaN;

    expect(wrapper.vm.showNClusters).toBe(true);
  });
});

describe('the option hints', () => {
  it('describes each algorithm', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.algorithmHint).toContain('specify the number of clusters');

    wrapper.vm.algorithm = 'dbscan';
    expect(wrapper.vm.algorithmHint).toContain('noise/outlier detection');
  });

  it('only describes the K-Means variant while K-Means is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.kmeansAlgorithmHint).toContain('Lloyd');

    wrapper.vm.kmeansAlgorithm = 'elkan';
    expect(wrapper.vm.kmeansAlgorithmHint).toContain('Elkan');

    wrapper.vm.algorithm = 'dbscan';
    expect(wrapper.vm.kmeansAlgorithmHint).toBe('');
  });

  it('only describes the distance metric while DBSCAN is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.dbscanMetricHint).toBe('');

    wrapper.vm.algorithm = 'dbscan';
    expect(wrapper.vm.dbscanMetricHint).toContain('straight-line');

    wrapper.vm.dbscanMetric = 'cosine';
    expect(wrapper.vm.dbscanMetricHint).toContain('direction');
  });

  it('only describes the linkage while Agglomerative is chosen', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.agglomerativeLinkageHint).toBe('');

    wrapper.vm.algorithm = 'agglomerative';
    expect(wrapper.vm.agglomerativeLinkageHint).toContain('compact clusters');

    wrapper.vm.linkage = 'single';
    expect(wrapper.vm.agglomerativeLinkageHint).toContain('chain');
  });
});

describe('guards before a run is sent', () => {
  it('refuses a blank cluster label column', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.clusterLabelColumn = '   ';

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Enter a cluster label column name' }),
    );
  });

  it('refuses fewer than two clusters', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.nClusters = 1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Number of clusters must be at least 2' }),
    );
  });

  it('ignores the cluster count for an algorithm that does not use it', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.algorithm = 'dbscan';
    wrapper.vm.nClusters = 1;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });

  it('refuses ward linkage with a distance threshold', async () => {
    /** sklearn rejects the combination outright. */
    const { wrapper, store } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';
    wrapper.vm.linkage = 'ward';
    wrapper.vm.distanceThreshold = 1.5;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('ward linkage') }),
    );
  });

  it('allows another linkage with a distance threshold', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';
    wrapper.vm.linkage = 'average';
    wrapper.vm.distanceThreshold = 1.5;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });

  it('refuses a DBSCAN radius of zero or less', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.algorithm = 'dbscan';
    wrapper.vm.eps = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'DBSCAN eps must be greater than 0' }),
    );
  });

  it('does not check eps for another algorithm', async () => {
    const { wrapper, store } = mountPanel();
    wrapper.vm.eps = 0;

    await wrapper.vm.handleRun();

    expect(store.editNodeItemFormData).toHaveBeenCalledOnce();
  });
});

describe('the payload sent to the backend', () => {
  it('always carries the shared settings', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({
      node_item_id: NODE_ITEM_ID,
      algorithm: 'kmeans',
      scale_features: true,
      cluster_label_column: 'cluster',
    });
    expect(payload.input_data.parquet_file_id).toBe(11);
  });

  it('trims the label column and falls back when it is blank', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.clusterLabelColumn = '  segment  ';

    expect(wrapper.vm.buildFormData().cluster_label_column).toBe('segment');

    wrapper.vm.clusterLabelColumn = '   ';
    expect(wrapper.vm.buildFormData().cluster_label_column).toBe('cluster');
  });

  it('sends only the K-Means parameters for K-Means', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({
      max_iter: 300, random_state: 42, kmeans_algorithm: 'lloyd', n_clusters: 3,
    });
    expect(payload).not.toHaveProperty('eps');
    expect(payload).not.toHaveProperty('linkage');
    expect(payload).not.toHaveProperty('branching_factor');
  });

  it('sends only the DBSCAN parameters for DBSCAN', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'dbscan';
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({ eps: 0.5, min_samples: 5, metric: 'euclidean' });
    expect(payload).not.toHaveProperty('n_clusters');
    expect(payload).not.toHaveProperty('max_iter');
    expect(payload).not.toHaveProperty('kmeans_algorithm');
  });

  it('sends only the Agglomerative parameters for Agglomerative', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';
    const payload = wrapper.vm.buildFormData();

    expect(payload.linkage).toBe('ward');
    expect(payload.n_clusters).toBe(3);
    expect(payload).not.toHaveProperty('distance_threshold');
    expect(payload).not.toHaveProperty('eps');
  });

  it('swaps the cluster count for a distance threshold when one is set', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'agglomerative';
    wrapper.vm.linkage = 'average';
    wrapper.vm.distanceThreshold = 1.5;
    const payload = wrapper.vm.buildFormData();

    expect(payload.distance_threshold).toBe(1.5);
    expect(payload).not.toHaveProperty('n_clusters');
  });

  it('sends only the BIRCH parameters for BIRCH', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'birch';
    const payload = wrapper.vm.buildFormData();

    expect(payload).toMatchObject({ threshold: 0.5, branching_factor: 50 });
    expect(payload).not.toHaveProperty('n_clusters');
    expect(payload).not.toHaveProperty('eps');
  });

  it('sends the BIRCH cluster count from its own field', () => {
    /** The shared n_clusters field is hidden for BIRCH, so its value must
     * not leak into the payload in place of the BIRCH one. */
    const { wrapper } = mountPanel();
    wrapper.vm.algorithm = 'birch';
    wrapper.vm.nClusters = 3;
    wrapper.vm.birchNClusters = 8;

    expect(wrapper.vm.buildFormData().n_clusters).toBe(8);
  });

  it('omits the optional column lists while they are empty', () => {
    const { wrapper } = mountPanel();
    const payload = wrapper.vm.buildFormData();

    expect(payload).not.toHaveProperty('id_column');
    expect(payload).not.toHaveProperty('exclude_columns');
    expect(payload).not.toHaveProperty('feature_columns');
  });

  it('includes the column lists once they are set', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.idColumn = 'customer_id';
    wrapper.vm.excludeColumns = ['tenure'];
    wrapper.vm.featureColumns = ['revenue', 'seats'];
    const payload = wrapper.vm.buildFormData();

    expect(payload.id_column).toBe('customer_id');
    expect(payload.exclude_columns).toEqual(['tenure']);
    expect(payload.feature_columns).toEqual(['revenue', 'seats']);
  });

  it('copies the arrays so later edits do not rewrite a saved payload', () => {
    const { wrapper } = mountPanel();
    wrapper.vm.featureColumns = ['revenue'];

    const payload = wrapper.vm.buildFormData();
    wrapper.vm.featureColumns.push('seats');

    expect(payload.feature_columns).toEqual(['revenue']);
  });
});

describe('restoring a saved configuration', () => {
  it('reads the shared settings back', () => {
    const { wrapper } = mountPanel({
      formData: {
        algorithm: 'dbscan',
        n_clusters: 5,
        scale_features: false,
        cluster_label_column: 'segment',
        id_column: 'customer_id',
        exclude_columns: ['tenure'],
        feature_columns: ['revenue'],
      },
    });

    expect(wrapper.vm.algorithm).toBe('dbscan');
    expect(wrapper.vm.nClusters).toBe(5);
    expect(wrapper.vm.scaleFeatures).toBe(false);
    expect(wrapper.vm.clusterLabelColumn).toBe('segment');
    expect(wrapper.vm.idColumn).toBe('customer_id');
    expect(wrapper.vm.excludeColumns).toEqual(['tenure']);
    expect(wrapper.vm.featureColumns).toEqual(['revenue']);
  });

  it('reads the per-algorithm settings back', () => {
    const { wrapper } = mountPanel({
      formData: {
        max_iter: 500,
        random_state: 7,
        kmeans_algorithm: 'elkan',
        eps: 0.9,
        min_samples: 12,
        metric: 'cosine',
        linkage: 'average',
        threshold: 0.8,
        branching_factor: 100,
      },
    });

    expect(wrapper.vm.maxIter).toBe(500);
    expect(wrapper.vm.randomState).toBe(7);
    expect(wrapper.vm.kmeansAlgorithm).toBe('elkan');
    expect(wrapper.vm.eps).toBe(0.9);
    expect(wrapper.vm.minSamples).toBe(12);
    expect(wrapper.vm.dbscanMetric).toBe('cosine');
    expect(wrapper.vm.linkage).toBe('average');
    expect(wrapper.vm.birchThreshold).toBe(0.8);
    expect(wrapper.vm.branchingFactor).toBe(100);
  });

  it('reads the camelCase keys too', () => {
    const { wrapper } = mountPanel({
      formData: {
        nClusters: 6, scaleFeatures: false, idColumn: 'customer_id', maxIter: 200, minSamples: 9,
      },
    });

    expect(wrapper.vm.nClusters).toBe(6);
    expect(wrapper.vm.scaleFeatures).toBe(false);
    expect(wrapper.vm.idColumn).toBe('customer_id');
    expect(wrapper.vm.maxIter).toBe(200);
    expect(wrapper.vm.minSamples).toBe(9);
  });

  it('accepts the alternative names for each algorithm', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeAlgorithm('k-means')).toBe('kmeans');
    expect(wrapper.vm.normalizeAlgorithm('k_means')).toBe('kmeans');
    expect(wrapper.vm.normalizeAlgorithm('hierarchical')).toBe('agglomerative');
    expect(wrapper.vm.normalizeAlgorithm('agg')).toBe('agglomerative');
    expect(wrapper.vm.normalizeAlgorithm(' BIRCH ')).toBe('birch');
  });

  it('falls back to K-Means for an algorithm it does not offer', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeAlgorithm('spectral')).toBe('kmeans');
    expect(wrapper.vm.normalizeAlgorithm(null)).toBe('kmeans');
  });

  it('falls back to a safe default for an unknown option', () => {
    const { wrapper } = mountPanel({
      formData: { kmeans_algorithm: 'hamerly', metric: 'jaccard', linkage: 'centroid' },
    });

    expect(wrapper.vm.kmeansAlgorithm).toBe('lloyd');
    expect(wrapper.vm.dbscanMetric).toBe('euclidean');
    expect(wrapper.vm.linkage).toBe('ward');
  });

  it('reads the BIRCH cluster count into its own field', () => {
    const { wrapper } = mountPanel({ formData: { algorithm: 'birch', n_clusters: 8 } });

    expect(wrapper.vm.birchNClusters).toBe(8);
    expect(wrapper.vm.nClusters).toBe(8);
  });

  it('leaves the BIRCH field alone for another algorithm', () => {
    const { wrapper } = mountPanel({ formData: { algorithm: 'kmeans', n_clusters: 8 } });

    expect(wrapper.vm.birchNClusters).toBeNull();
  });

  it('accepts ignored_columns as a spelling of exclude_columns', () => {
    const { wrapper } = mountPanel({ formData: { ignored_columns: ['tenure'] } });

    expect(wrapper.vm.excludeColumns).toEqual(['tenure']);
  });

  it('accepts a comma-separated string where a list was expected', () => {
    const { wrapper } = mountPanel({ formData: { exclude_columns: 'tenure, seats' } });

    expect(wrapper.vm.excludeColumns).toEqual(['tenure', 'seats']);
  });

  it('drops saved columns the upstream node no longer produces', () => {
    const { wrapper } = mountPanel({
      formData: {
        id_column: 'ghost',
        exclude_columns: ['tenure', 'ghost'],
        feature_columns: ['revenue', 'ghost'],
      },
    });

    expect(wrapper.vm.idColumn).toBeNull();
    expect(wrapper.vm.excludeColumns).toEqual(['tenure']);
    expect(wrapper.vm.featureColumns).toEqual(['revenue']);
  });

  it('treats an empty distance threshold as unset', () => {
    const { wrapper } = mountPanel({ formData: { distance_threshold: '' } });

    expect(wrapper.vm.distanceThreshold).toBeNull();
  });

  it('reads a distance threshold saved as a string', () => {
    const { wrapper } = mountPanel({ formData: { distance_threshold: '2.5' } });

    expect(wrapper.vm.distanceThreshold).toBe(2.5);
  });

  it('falls back to the default label column when none was saved', () => {
    const { wrapper } = mountPanel({ formData: { algorithm: 'kmeans' } });

    expect(wrapper.vm.clusterLabelColumn).toBe('cluster');
  });

  it('leaves the panel alone until the upstream node has columns', () => {
    const { wrapper } = mountPanel({ nodes: [], formData: { algorithm: 'dbscan' } });

    expect(wrapper.vm.algorithm).toBe('kmeans');
  });
});

describe('surviving an upstream change', () => {
  it('clears an ID column the source stopped producing', async () => {
    const { wrapper, store } = mountPanel({ formData: { id_column: 'customer_id' } });
    expect(wrapper.vm.idColumn).toBe('customer_id');

    store.node_items[1].response_data.stats.column_names = ['revenue', 'seats'];
    await nextTick();

    expect(wrapper.vm.idColumn).toBeNull();
  });

  it('prunes a saved selection down to what still exists', async () => {
    const { wrapper, store } = mountPanel({
      formData: { feature_columns: ['revenue', 'tenure'] },
    });

    store.node_items[1].response_data.stats.column_names = ['revenue', 'seats'];
    await nextTick();

    expect(wrapper.vm.featureColumns).toEqual(['revenue']);
  });
});

describe('running a clustering', () => {
  it('reports success when clusters came back', async () => {
    const { wrapper } = mountPanel({
      responseData: { cluster_config: { status: 'complete' } },
    });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'positive', message: 'Clustering completed' }),
    );
    expect(wrapper.vm.running).toBe(false);
  });

  it('surfaces a backend message instead of claiming success', async () => {
    const { wrapper } = mountPanel({ responseData: { message: 'All points were noise.' } });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warning', message: 'All points were noise.' }),
    );
  });

  it('warns when nothing came back and nothing was said', async () => {
    const { wrapper } = mountPanel({ responseData: {} });

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'warning', message: 'Clustering finished without a complete result',
      }),
    );
  });

  it('stops running when the request throws', async () => {
    const { wrapper, store } = mountPanel();
    store.editNodeItemFormData = vi.fn().mockRejectedValue(new Error('boom'));

    await wrapper.vm.handleRun();

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'negative' }));
    expect(wrapper.vm.running).toBe(false);
  });
});

describe('reading the result back', () => {
  it('knows the run completed', () => {
    const { wrapper } = mountPanel({ responseData: { cluster_config: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
    expect(wrapper.vm.clusterStatusColor).toBe('positive');
  });

  it('accepts a camelCase cluster config', () => {
    const { wrapper } = mountPanel({ responseData: { clusterConfig: { status: 'complete' } } });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('distinguishes a node that has only been connected', () => {
    const { wrapper } = mountPanel({
      responseData: { cluster_config: { status: 'not_executed' } },
    });

    expect(wrapper.vm.isPassThrough).toBe(true);
    expect(wrapper.vm.hasRunResult).toBe(false);
    expect(wrapper.vm.clusterStatusColor).toBe('grey-7');
  });

  it('warns on any other status', () => {
    const { wrapper } = mountPanel({ responseData: { cluster_config: { status: 'failed' } } });

    expect(wrapper.vm.clusterStatusColor).toBe('warning');
  });

  it('parses a response that arrived as a JSON string', () => {
    const { wrapper } = mountPanel({
      responseData: JSON.stringify({ cluster_config: { status: 'complete' } }),
    });

    expect(wrapper.vm.hasRunResult).toBe(true);
  });

  it('does not blow up on a response that is not valid JSON', () => {
    const { wrapper } = mountPanel({ responseData: '{not json' });

    expect(wrapper.vm.outputResponseData).toBeNull();
    expect(wrapper.vm.clusterConfig).toBeNull();
    expect(wrapper.vm.outputStats).toBeNull();
  });

  it('prefers a message over an error, and reports either', () => {
    expect(mountPanel({ responseData: { message: 'a', error: 'b' } }).wrapper.vm.responseMessage)
      .toBe('a');
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { error: 'b' } }).wrapper.vm.responseMessage).toBe('b');
  });
});

describe('the cluster size table', () => {
  it('lists each cluster and its row count', () => {
    const { wrapper } = mountPanel({
      responseData: { cluster_metrics: { cluster_sizes: { 0: 120, 1: 80 } } },
    });

    expect(wrapper.vm.clusterSizeRows).toEqual([
      { cluster: '0', count: 120 },
      { cluster: '1', count: 80 },
    ]);
  });

  it('spells out the DBSCAN noise bucket', () => {
    /** DBSCAN labels outliers -1; "noise" on its own reads as a cluster
     * name rather than the points that were not assigned to one. */
    const { wrapper } = mountPanel({
      responseData: { cluster_metrics: { cluster_sizes: { 0: 100, noise: 12 } } },
    });

    expect(wrapper.vm.clusterSizeRows[1]).toEqual({ cluster: 'Noise (-1)', count: 12 });
  });

  it('accepts a camelCase metrics block', () => {
    const { wrapper } = mountPanel({
      responseData: { clusterMetrics: { cluster_sizes: { 0: 5 } } },
    });

    expect(wrapper.vm.clusterSizeRows).toHaveLength(1);
  });

  it('reports no rows before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.clusterSizeRows).toEqual([]);
  });
});

describe('the quality metrics', () => {
  it('lists the scores the backend returned', () => {
    const { wrapper } = mountPanel({
      responseData: {
        cluster_metrics: {
          silhouette_score: 0.62,
          davies_bouldin_score: 0.81,
          calinski_harabasz_score: 1450.2,
          inertia: 320.5,
        },
      },
    });
    const byKey = Object.fromEntries(wrapper.vm.qualityMetrics.map((m) => [m.key, m.value]));

    expect(byKey.silhouette_score).toMatch(/^0[.,]62$/);
    expect(byKey.calinski_harabasz_score).toBe('1.450e+3');
    expect(wrapper.vm.qualityMetrics[0].label).toBe('Silhouette score');
  });

  it('leaves out a score the algorithm does not produce', () => {
    /** Only K-Means reports inertia; a dash row would imply it failed. */
    const { wrapper } = mountPanel({
      responseData: { cluster_metrics: { silhouette_score: 0.62 } },
    });

    expect(wrapper.vm.qualityMetrics.map((m) => m.key)).toEqual(['silhouette_score']);
  });

  it('reports nothing before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.qualityMetrics).toEqual([]);
  });

  it('formats a value with its digits, or a dash when absent', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.formatMetricValue(0.62)).toMatch(/^0[.,]62$/);
    expect(wrapper.vm.formatMetricValue(1234567)).toBe('1.235e+6');
    expect(wrapper.vm.formatMetricValue(null)).toBe('—');
    expect(wrapper.vm.formatMetricValue(Number.NaN)).toBe('—');
  });
});

describe('the chart', () => {
  const FIGURE = { data: [{ x: [1, 2], y: [3, 4], mode: 'markers' }] };

  it('reads a figure off the response', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: FIGURE } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(true);
  });

  it('accepts the alternative field names', () => {
    expect(mountPanel({ responseData: { figure: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
    setActivePinia(createPinia());
    expect(mountPanel({ responseData: { plotly: FIGURE } }).wrapper.vm.hasPlotlyFigure).toBe(true);
  });

  it('rejects a figure with no traces array', () => {
    const { wrapper } = mountPanel({ responseData: { plotly_figure: { layout: {} } } });

    expect(wrapper.vm.hasPlotlyFigure).toBe(false);
  });

  it('labels the chart with the algorithm and cluster count', () => {
    const { wrapper } = mountPanel({
      responseData: {
        cluster_config: { algorithm: 'dbscan', status: 'complete' },
        cluster_metrics: { n_clusters: 4 },
      },
    });

    expect(wrapper.vm.chartMetaLabel).toBe('dbscan · 4 clusters');
  });

  it('falls back to the algorithm the panel is set to', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.chartMetaLabel).toBe('kmeans');
  });

  it('changes its render key when the algorithm changes', () => {
    const kmeans = mountPanel({
      responseData: {
        plotly_figure: FIGURE, cluster_config: { algorithm: 'kmeans', status: 'complete' },
      },
    }).wrapper.vm.plotFigureRenderKey;
    setActivePinia(createPinia());
    const dbscan = mountPanel({
      responseData: {
        plotly_figure: FIGURE, cluster_config: { algorithm: 'dbscan', status: 'complete' },
      },
    }).wrapper.vm.plotFigureRenderKey;

    expect(kmeans).not.toBe(dbscan);
  });

  it('reports no figure before a run', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.plotlyFigure).toBeNull();
    expect(wrapper.vm.plotFigureRenderKey).toBe('');
  });
});

describe('normalising what the multi-selects hand back', () => {
  it('passes a list through and wraps a bare value', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeMultiSelect(['a', 'b'])).toEqual(['a', 'b']);
    expect(wrapper.vm.normalizeMultiSelect('a')).toEqual(['a']);
  });

  it('turns a cleared select into an empty list, not a null', () => {
    const { wrapper } = mountPanel();

    expect(wrapper.vm.normalizeMultiSelect(null)).toEqual([]);
    expect(wrapper.vm.normalizeMultiSelect(undefined)).toEqual([]);
  });
});

describe('clearing the panel', () => {
  it('puts every setting back to its default', () => {
    const { wrapper } = mountPanel({
      formData: {
        algorithm: 'dbscan',
        n_clusters: 9,
        scale_features: false,
        cluster_label_column: 'segment',
        id_column: 'customer_id',
        exclude_columns: ['tenure'],
        feature_columns: ['revenue'],
        max_iter: 500,
        eps: 0.9,
        linkage: 'average',
        branching_factor: 100,
      },
    });

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.algorithm).toBe('kmeans');
    expect(wrapper.vm.nClusters).toBe(3);
    expect(wrapper.vm.scaleFeatures).toBe(true);
    expect(wrapper.vm.clusterLabelColumn).toBe('cluster');
    expect(wrapper.vm.idColumn).toBeNull();
    expect(wrapper.vm.excludeColumns).toEqual([]);
    expect(wrapper.vm.featureColumns).toEqual([]);
    expect(wrapper.vm.maxIter).toBe(300);
    expect(wrapper.vm.eps).toBe(0.5);
    expect(wrapper.vm.linkage).toBe('ward');
    expect(wrapper.vm.branchingFactor).toBe(50);
  });

  it('does nothing while a run is in flight', () => {
    const { wrapper } = mountPanel({ formData: { algorithm: 'dbscan' } });
    wrapper.vm.running = true;

    wrapper.vm.clearConfiguration();

    expect(wrapper.vm.algorithm).toBe('dbscan');
  });
});
