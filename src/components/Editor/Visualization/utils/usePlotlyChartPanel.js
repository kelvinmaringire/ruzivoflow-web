import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
  unref,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import { hasTablePreviewData } from 'src/components/Editor/PlotlyTable/plotlyTable';

const PLOTLY_CONFIG = {
  responsive: true,
  displayModeBar: true,
  displaylogo: false,
};

let plotlyModule = null;

async function getPlotly() {
  if (!plotlyModule) {
    plotlyModule = (await import('plotly.js-dist-min')).default;
  }
  return plotlyModule;
}

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

function resolveNodeItemId(idSource) {
  const value = unref(idSource);
  return typeof value === 'function' ? value() : value;
}

/**
 * Shared Plotly chart panel lifecycle (upstream preview, render, expand dialog, apply).
 */
export function usePlotlyChartPanel({
  nodeItemId,
  chartLogTag = 'Chart',
  buildFormPayload,
  resetLocalState,
  plotFigureRenderKeyExtra = () => ({}),
  patchPlotLayout,
  patchPlotData,
  filterResponseMessage = (message) => message,
  applySuccessMessage,
  applyErrorMessage,
}) {
  const $q = useQuasar();
  const editorStore = useEditorStore();
  const { previewMaxRows } = useNodeTablePreviewRows();

  const applying = ref(false);
  const chartPreviewOpen = ref(false);
  const chartPreviewMaximized = ref(false);
  const plotHostRef = ref(null);
  const plotDialogHostRef = ref(null);

  let resizeObserver = null;
  let dialogResizeObserver = null;
  let resizeRafId = null;
  let dialogResizeRafId = null;
  let lastObservedSize = { w: 0, h: 0 };
  let lastDialogObservedSize = { w: 0, h: 0 };
  let renderInProgress = false;
  let renderQueued = false;
  let dialogRenderInProgress = false;
  let dialogRenderQueued = false;
  let lastPatchedLayout = null;

  const nodeItem = computed(() => editorStore.node_items.find(
    (item) => item.id === resolveNodeItemId(nodeItemId),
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

  const upstreamStatsSummary = computed(() => statsSummary(sourceNodeItem.value));

  const plotlyFigure = computed(() => {
    const rd = nodeItem.value?.response_data;
    if (!rd || typeof rd !== 'object') return null;
    const fig = rd.plotly_figure ?? rd.figure ?? rd.plotly ?? null;
    if (!fig || typeof fig !== 'object') return null;
    if (!Array.isArray(fig.data)) return null;
    return fig;
  });

  const responseMessage = computed(() => {
    const rd = nodeItem.value?.response_data;
    const raw = !rd ? '' : (rd.message || rd.error || '');
    return filterResponseMessage(raw);
  });

  const plotFigureRenderKey = computed(() => {
    const fig = plotlyFigure.value;
    if (!fig) return '';
    try {
      const extra = typeof plotFigureRenderKeyExtra === 'function'
        ? plotFigureRenderKeyExtra()
        : unref(plotFigureRenderKeyExtra);
      return JSON.stringify({
        ...(extra && typeof extra === 'object' ? extra : {}),
        n: fig.data?.length ?? 0,
        xLen: fig.data?.[0]?.x?.length ?? 0,
        yLen: fig.data?.[0]?.y?.length ?? 0,
      });
    } catch {
      return 'plot';
    }
  });

  function buildPlotLayout(fig) {
    const layout = fig.layout ?? {};
    const base = {
      ...layout,
      autosize: true,
      paper_bgcolor: layout.paper_bgcolor ?? 'rgba(0,0,0,0)',
      plot_bgcolor: layout.plot_bgcolor ?? 'rgba(0,0,0,0)',
    };

    const showLegend = layout.showlegend !== false
      && fig.data?.some((trace) => trace.showlegend !== false);

    if (!showLegend) {
      if (typeof patchPlotLayout === 'function') {
        return patchPlotLayout(base, fig);
      }
      return base;
    }

    if (typeof patchPlotLayout !== 'function') {
      const margin = layout.margin ?? {};
      base.margin = {
        t: margin.t ?? 48,
        r: Math.max(Number(margin.r) || 0, 100),
        b: margin.b ?? 48,
        l: margin.l ?? 48,
      };
    }

    base.legend = {
      ...(layout.legend ?? {}),
      orientation: layout.legend?.orientation ?? 'v',
      traceorder: layout.legend?.traceorder ?? 'normal',
      x: layout.legend?.x ?? 1.02,
      xanchor: layout.legend?.xanchor ?? 'left',
      y: layout.legend?.y ?? 1,
      yanchor: layout.legend?.yanchor ?? 'top',
    };

    if (typeof patchPlotLayout === 'function') {
      return patchPlotLayout(base, fig);
    }

    return base;
  }

  function cleanupModebars(el) {
    const modebars = el.querySelectorAll('.modebar');
    for (let i = 1; i < modebars.length; i += 1) {
      modebars[i].remove();
    }
  }

  async function applyPatchedLayoutChrome(el, Plotly) {
    if (!lastPatchedLayout?.margin) return;
    try {
      await Plotly.relayout(el, {
        margin: lastPatchedLayout.margin,
        title: lastPatchedLayout.title,
        legend: lastPatchedLayout.legend,
        'xaxis.rangeselector': lastPatchedLayout.xaxis?.rangeselector,
      });
    } catch (err) {
      console.warn(`[${chartLogTag}] layout relayout skipped`, err);
    }
  }

  async function reactFigureToElement(el) {
    const fig = plotlyFigure.value;
    if (!fig || !el) return;

    const Plotly = await getPlotly();
    const layout = buildPlotLayout(fig);
    const data = typeof patchPlotData === 'function'
      ? patchPlotData(fig.data, fig)
      : fig.data;
    lastPatchedLayout = typeof patchPlotLayout === 'function' ? layout : null;
    Plotly.purge(el);
    await Plotly.react(el, data, layout, PLOTLY_CONFIG);
    cleanupModebars(el);
    await applyPatchedLayoutChrome(el, Plotly);
  }

  function schedulePlotResize(el, {
    hostRef,
    rafIdRef,
    lastSizeRef,
    setResizeRafId,
  }) {
    if (!el || rafIdRef != null) return;
    setResizeRafId(requestAnimationFrame(async () => {
      setResizeRafId(null);
      if (!hostRef.value || !plotlyFigure.value) return;
      const { width, height } = el.getBoundingClientRect();
      const w = Math.round(width);
      const h = Math.round(height);
      if (w < 2 || h < 2) return;
      if (w === lastSizeRef.w && h === lastSizeRef.h) return;
      lastSizeRef.w = w;
      lastSizeRef.h = h;
      try {
        const Plotly = await getPlotly();
        Plotly.Plots.resize(el);
        await applyPatchedLayoutChrome(el, Plotly);
      } catch (err) {
        console.warn(`[${chartLogTag}] resize skipped`, err);
      }
    }));
  }

  function scheduleMainPlotResize(el) {
    schedulePlotResize(el, {
      hostRef: plotHostRef,
      rafIdRef: resizeRafId,
      lastSizeRef: lastObservedSize,
      setResizeRafId: (id) => { resizeRafId = id; },
    });
  }

  function scheduleDialogPlotResize(el) {
    schedulePlotResize(el, {
      hostRef: plotDialogHostRef,
      rafIdRef: dialogResizeRafId,
      lastSizeRef: lastDialogObservedSize,
      setResizeRafId: (id) => { dialogResizeRafId = id; },
    });
  }

  function setupResizeObserver() {
    if (typeof ResizeObserver === 'undefined' || !plotHostRef.value) return;
    resizeObserver?.disconnect();
    lastObservedSize = { w: 0, h: 0 };
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry?.target || renderInProgress) return;
      scheduleMainPlotResize(entry.target);
    });
    resizeObserver.observe(plotHostRef.value);
  }

  function setupDialogResizeObserver() {
    if (typeof ResizeObserver === 'undefined' || !plotDialogHostRef.value) return;
    dialogResizeObserver?.disconnect();
    lastDialogObservedSize = { w: 0, h: 0 };
    dialogResizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry?.target || dialogRenderInProgress) return;
      scheduleDialogPlotResize(entry.target);
    });
    dialogResizeObserver.observe(plotDialogHostRef.value);
  }

  async function renderPlotToHost(el, {
    inProgressFlag,
    queuedFlag,
    setInProgress,
    setQueued,
  }) {
    if (!el) return;
    if (inProgressFlag()) {
      setQueued(true);
      return;
    }

    setInProgress(true);
    setQueued(false);
    await nextTick();

    try {
      await reactFigureToElement(el);
    } catch (err) {
      console.error(`[${chartLogTag}] Plotly render failed`, err);
      $q.notify({ type: 'negative', message: 'Failed to render chart in the browser' });
    } finally {
      setInProgress(false);
      if (queuedFlag()) {
        setQueued(false);
        await renderPlotToHost(el, {
          inProgressFlag,
          queuedFlag,
          setInProgress,
          setQueued,
        });
      }
    }
  }

  async function renderPlot() {
    await renderPlotToHost(plotHostRef.value, {
      inProgressFlag: () => renderInProgress,
      queuedFlag: () => renderQueued,
      setInProgress: (v) => { renderInProgress = v; },
      setQueued: (v) => { renderQueued = v; },
    });
  }

  async function renderDialogPlot() {
    await renderPlotToHost(plotDialogHostRef.value, {
      inProgressFlag: () => dialogRenderInProgress,
      queuedFlag: () => dialogRenderQueued,
      setInProgress: (v) => { dialogRenderInProgress = v; },
      setQueued: (v) => { dialogRenderQueued = v; },
    });
  }

  function openChartPreview() {
    chartPreviewOpen.value = true;
  }

  async function purgePlotHost(el) {
    if (!el) return;
    try {
      const Plotly = await getPlotly();
      Plotly.purge(el);
    } catch {
      // host may already be detached
    }
  }

  async function purgePlot() {
    await purgePlotHost(plotHostRef.value);
  }

  async function purgeDialogPlot() {
    await purgePlotHost(plotDialogHostRef.value);
  }

  watch(plotFigureRenderKey, (key) => {
    if (key) {
      renderPlot();
      if (chartPreviewOpen.value) {
        renderDialogPlot();
      }
    } else if (!applying.value) {
      purgePlot();
      if (!chartPreviewOpen.value) {
        purgeDialogPlot();
      }
    }
  }, { immediate: true });

  watch(plotHostRef, (el) => {
    if (el) {
      setupResizeObserver();
    }
  });

  watch(plotDialogHostRef, (el) => {
    if (el && chartPreviewOpen.value) {
      setupDialogResizeObserver();
      renderDialogPlot();
    }
  });

  watch(chartPreviewOpen, async (open) => {
    if (open) {
      await nextTick();
      await renderDialogPlot();
      setupDialogResizeObserver();
      return;
    }
    chartPreviewMaximized.value = false;
    dialogResizeObserver?.disconnect();
    dialogResizeObserver = null;
    if (dialogResizeRafId != null) {
      cancelAnimationFrame(dialogResizeRafId);
      dialogResizeRafId = null;
    }
    await purgeDialogPlot();
  });

  watch(chartPreviewMaximized, async () => {
    if (!chartPreviewOpen.value || !plotDialogHostRef.value) return;
    lastDialogObservedSize = { w: 0, h: 0 };
    await nextTick();
    scheduleDialogPlotResize(plotDialogHostRef.value);
  });

  onMounted(() => {
    setupResizeObserver();
    if (plotlyFigure.value) {
      renderPlot();
    }
  });

  onBeforeUnmount(() => {
    if (resizeRafId != null) {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
    }
    if (dialogResizeRafId != null) {
      cancelAnimationFrame(dialogResizeRafId);
      dialogResizeRafId = null;
    }
    resizeObserver?.disconnect();
    resizeObserver = null;
    dialogResizeObserver?.disconnect();
    dialogResizeObserver = null;
    purgePlot();
    purgeDialogPlot();
  });

  async function handleApply() {
    applying.value = true;
    try {
      nodeItem.value.formData = buildFormPayload(nodeItem.value, sourceNodeItem.value);
      await editorStore.editNodeItemFormData(nodeItem.value);
      if (plotlyFigure.value) {
        await nextTick();
        await renderPlot();
        if (chartPreviewOpen.value) {
          await renderDialogPlot();
        }
        $q.notify({ type: 'positive', message: applySuccessMessage });
      } else if (responseMessage.value) {
        $q.notify({ type: 'warning', message: responseMessage.value });
      } else {
        $q.notify({ type: 'warning', message: 'No chart data returned from the server' });
      }
    } catch (err) {
      const detail = extractErrorMessage(err);
      $q.notify({
        type: 'negative',
        message: detail ? `Failed: ${detail}` : applyErrorMessage,
        timeout: detail && detail.length > 80 ? 8000 : 4000,
      });
    } finally {
      applying.value = false;
    }
  }

  const { clearConfiguration } = useNodePanelClear({
    nodeItem,
    $q,
    resetLocalState,
    buildFormPayload: () => buildFormPayload(nodeItem.value, sourceNodeItem.value),
    isBusy: applying,
  });

  function columnOptionsFor(...columns) {
    const opts = availableColumns.value.map((col) => ({ label: col, value: col }));
    const seen = new Set(availableColumns.value);
    columns.forEach((col) => {
      if (typeof col === 'string' && col.trim() && !seen.has(col)) {
        opts.push({ label: `${col} (saved)`, value: col });
        seen.add(col);
      }
    });
    return opts;
  }

  return {
    previewMaxRows,
    nodeItem,
    sourceNodeItem,
    availableColumns,
    hasUpstreamData,
    hasUpstreamTable,
    upstreamStatsSummary,
    plotlyFigure,
    responseMessage,
    applying,
    chartPreviewOpen,
    chartPreviewMaximized,
    plotHostRef,
    plotDialogHostRef,
    openChartPreview,
    handleApply,
    clearConfiguration,
    columnOptionsFor,
  };
}
