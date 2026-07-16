import {
  ref,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
  unref,
} from 'vue';
import { useQuasar } from 'quasar';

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

function buildDefaultPlotLayout(fig, patchPlotLayout) {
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

/**
 * Shared Plotly figure host lifecycle (inline panel + expand dialog).
 * Used by ML nodes and any panel that renders a single active figure.
 */
export function usePlotlyFigureHost({
  plotlyFigure,
  plotFigureRenderKey,
  chartLogTag = 'Chart',
  busy = ref(false),
  patchPlotLayout,
  patchPlotData,
}) {
  const $q = useQuasar();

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

  function buildPlotLayout(fig) {
    return buildDefaultPlotLayout(fig, patchPlotLayout);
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
    const fig = unref(plotlyFigure);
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
      if (!hostRef.value || !unref(plotlyFigure)) return;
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
    } else if (!unref(busy)) {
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
    if (unref(plotlyFigure)) {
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

  return {
    chartPreviewOpen,
    chartPreviewMaximized,
    plotHostRef,
    plotDialogHostRef,
    openChartPreview,
    renderPlot,
    renderDialogPlot,
  };
}
