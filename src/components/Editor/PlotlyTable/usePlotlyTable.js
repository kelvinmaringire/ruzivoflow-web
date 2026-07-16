import {
  ref,
  computed,
  watch,
  nextTick,
  onBeforeUnmount,
  unref,
} from 'vue';
import {
  getPlotly,
  prepareTableRenderPayload,
  buildPlotFigureRenderKey,
  buildPlotlyTableLayout,
} from './plotlyTable';

/**
 * Plotly table render lifecycle (react, resize observer, purge).
 *
 * @param {import('vue').MaybeRefOrGetter<object|null>} figureSource
 *   Plotly figure ref/computed, or getter returning the figure.
 * @param {Object} [options]
 * @param {(err: unknown) => void} [options.onRenderError]
 * @param {import('vue').MaybeRefOrGetter<object>} [options.renderKeyExtra]
 */
export function usePlotlyTable(figureSource, options = {}) {
  const {
    onRenderError = (err) => console.error('[PlotlyTable] render failed', err),
    renderKeyExtra = () => ({}),
  } = options;

  const plotHostRef = ref(null);
  const isRendering = ref(false);
  let resizeObserver = null;
  let resizeRafId = null;
  let lastObservedSize = { w: 0, h: 0 };
  let renderInProgress = false;
  let renderQueued = false;

  const plotlyFigure = computed(() => {
    const source = typeof figureSource === 'function'
      ? figureSource()
      : unref(figureSource);
    return source ?? null;
  });

  const hasPlotlyTable = computed(() => plotlyFigure.value != null);

  function yieldToBrowser() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  }

  const plotFigureRenderKey = computed(() => {
    const fig = plotlyFigure.value;
    if (!fig) return '';
    const extra = typeof renderKeyExtra === 'function'
      ? renderKeyExtra()
      : unref(renderKeyExtra);
    return buildPlotFigureRenderKey(fig, extra);
  });

  async function renderPlot() {
    const fig = plotlyFigure.value;
    const el = plotHostRef.value;
    if (!fig || !el) return;
    if (renderInProgress) {
      renderQueued = true;
      return;
    }

    renderInProgress = true;
    renderQueued = false;
    isRendering.value = true;
    await nextTick();
    await yieldToBrowser();

    try {
      const hostWidth = Math.max(el.getBoundingClientRect().width, 320);
      const extra = typeof renderKeyExtra === 'function'
        ? renderKeyExtra()
        : unref(renderKeyExtra);
      const maxRows = extra?.preview ?? extra?.previewMaxRows ?? null;
      const prepared = prepareTableRenderPayload(fig, hostWidth, maxRows);
      const layout = buildPlotlyTableLayout(fig, prepared.layout);
      const Plotly = await getPlotly();
      await Plotly.react(el, prepared.data, layout, prepared.config);
      const { width, height } = el.getBoundingClientRect();
      lastObservedSize = {
        w: Math.round(width),
        h: Math.round(height),
      };
    } catch (err) {
      onRenderError(err);
    } finally {
      renderInProgress = false;
      isRendering.value = false;
      if (renderQueued) {
        renderQueued = false;
        await renderPlot();
      }
    }
  }

  function schedulePlotResize(el) {
    if (!el || resizeRafId != null) return;
    resizeRafId = requestAnimationFrame(async () => {
      resizeRafId = null;
      if (!plotHostRef.value || !hasPlotlyTable.value) return;
      const { width, height } = el.getBoundingClientRect();
      const w = Math.round(width);
      const h = Math.round(height);
      if (w < 2 || h < 2) return;
      if (w === lastObservedSize.w && h === lastObservedSize.h) return;
      if (renderInProgress) return;
      await renderPlot();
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

  async function purgePlot() {
    if (!plotHostRef.value) return;
    try {
      const Plotly = await getPlotly();
      Plotly.purge(plotHostRef.value);
    } catch {
      // host may already be detached
    }
  }

  function teardown() {
    if (resizeRafId != null) {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
    }
    resizeObserver?.disconnect();
    resizeObserver = null;
    purgePlot();
  }

  watch(plotFigureRenderKey, (key) => {
    if (key) {
      renderPlot();
    } else {
      purgePlot();
    }
  });

  watch(plotlyFigure, (fig) => {
    if (fig) {
      renderPlot();
    } else {
      purgePlot();
    }
  }, { deep: true });

  watch(plotHostRef, (el) => {
    if (el && hasPlotlyTable.value) {
      setupResizeObserver();
    }
  });

  onBeforeUnmount(teardown);

  return {
    plotHostRef,
    plotlyFigure,
    hasPlotlyTable,
    isRendering,
    plotFigureRenderKey,
    renderPlot,
    purgePlot,
    setupResizeObserver,
    teardown,
  };
}
