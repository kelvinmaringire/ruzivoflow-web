/**
 * Swatch colours for the "Chart theme" and "Colour scale" dropdowns.
 *
 * A name like "Hot" or "Cividis" tells you nothing unless you already know
 * Plotly, so every option renders its actual colours next to the label and
 * you pick by eye instead of by trial and error.
 *
 * Every value here is lifted verbatim from Plotly itself — the theme entries
 * from `plotly.io.templates[name].layout` (plot_bgcolor + the first three
 * colorway entries) and the gradients from `plotly.colors.get_colorscale()`
 * stops — so the swatch is the real thing, not an approximation. Keep in sync
 * with VALID_CHART_THEMES in chartThemes.js and VALID_COLORSCALES in
 * heatmapChartConfig.js; those two remain the source of truth for which
 * options exist, this file only says what each one looks like.
 */

/**
 * Per theme: the plot-area background it paints, plus the first three series
 * colours it cycles through — enough to render a legible mini bar chart.
 * @type {Record<string, { background: string, border: string, bars: string[] }>}
 */
export const CHART_THEME_SWATCHES = {
  plotly_dark: {
    background: 'rgb(17,17,17)',
    border: 'rgba(255,255,255,0.28)',
    bars: ['#636efa', '#EF553B', '#00cc96'],
  },
  plotly: {
    background: '#E5ECF6',
    border: 'rgba(0,0,0,0.22)',
    bars: ['#636efa', '#EF553B', '#00cc96'],
  },
  plotly_white: {
    background: '#ffffff',
    border: 'rgba(0,0,0,0.22)',
    bars: ['#636efa', '#EF553B', '#00cc96'],
  },
  simple_white: {
    background: '#ffffff',
    border: 'rgba(0,0,0,0.22)',
    bars: ['#1F77B4', '#FF7F0E', '#2CA02C'],
  },
  ggplot2: {
    background: 'rgb(237,237,237)',
    border: 'rgba(0,0,0,0.22)',
    bars: ['#F8766D', '#A3A500', '#00BF7D'],
  },
  seaborn: {
    background: 'rgb(234,234,242)',
    border: 'rgba(0,0,0,0.22)',
    bars: ['rgb(76,114,176)', 'rgb(221,132,82)', 'rgb(85,168,104)'],
  },
  // Plotly ships "presentation" with no background or colorway of its own —
  // it only restyles type and sizing, then falls back to the default template.
  presentation: {
    background: '#ffffff',
    border: 'rgba(0,0,0,0.22)',
    bars: ['#636efa', '#EF553B', '#00cc96'],
  },
  // "None" applies no template at all, so the chart shows through to whatever
  // is behind it. A checkerboard is the usual way to draw "transparent".
  none: {
    background:
      'repeating-conic-gradient(rgba(255,255,255,0.22) 0% 25%, rgba(0,0,0,0.28) 0% 50%) 50% / 8px 8px',
    border: 'rgba(255,255,255,0.28)',
    bars: [],
  },
};

/**
 * CSS `linear-gradient` per colour scale, built from the scale's own stops so
 * the bar reads left-to-right exactly like the chart's colour bar does.
 * @type {Record<string, string>}
 */
export const COLORSCALE_GRADIENTS = {
  Viridis: 'linear-gradient(90deg, #440154 0%, #482878 11.1%, #3e4989 22.2%, #31688e 33.3%, #26828e 44.4%, #1f9e89 55.6%, #35b779 66.7%, #6ece58 77.8%, #b5de2b 88.9%, #fde725 100%)',
  Cividis: 'linear-gradient(90deg, #00224e 0%, #123570 11.1%, #3b496c 22.2%, #575d6d 33.3%, #707173 44.4%, #8a8678 55.6%, #a59c74 66.7%, #c3b369 77.8%, #e1cc55 88.9%, #fee838 100%)',
  Plasma: 'linear-gradient(90deg, #0d0887 0%, #46039f 11.1%, #7201a8 22.2%, #9c179e 33.3%, #bd3786 44.4%, #d8576b 55.6%, #ed7953 66.7%, #fb9f3a 77.8%, #fdca26 88.9%, #f0f921 100%)',
  Inferno: 'linear-gradient(90deg, #000004 0%, #1b0c41 11.1%, #4a0c6b 22.2%, #781c6d 33.3%, #a52c60 44.4%, #cf4446 55.6%, #ed6925 66.7%, #fb9b06 77.8%, #f7d13d 88.9%, #fcffa4 100%)',
  Magma: 'linear-gradient(90deg, #000004 0%, #180f3d 11.1%, #440f76 22.2%, #721f81 33.3%, #9e2f7f 44.4%, #cd4071 55.6%, #f1605d 66.7%, #fd9668 77.8%, #feca8d 88.9%, #fcfdbf 100%)',
  Hot: 'linear-gradient(90deg, rgb(0,0,0) 0%, rgb(230,0,0) 33.3%, rgb(255,210,0) 66.7%, rgb(255,255,255) 100%)',
  YlOrRd: 'linear-gradient(90deg, rgb(255,255,204) 0%, rgb(255,237,160) 12.5%, rgb(254,217,118) 25%, rgb(254,178,76) 37.5%, rgb(253,141,60) 50%, rgb(252,78,42) 62.5%, rgb(227,26,28) 75%, rgb(189,0,38) 87.5%, rgb(128,0,38) 100%)',
  YlGnBu: 'linear-gradient(90deg, rgb(255,255,217) 0%, rgb(237,248,177) 12.5%, rgb(199,233,180) 25%, rgb(127,205,187) 37.5%, rgb(65,182,196) 50%, rgb(29,145,192) 62.5%, rgb(34,94,168) 75%, rgb(37,52,148) 87.5%, rgb(8,29,88) 100%)',
  Blues: 'linear-gradient(90deg, rgb(247,251,255) 0%, rgb(222,235,247) 12.5%, rgb(198,219,239) 25%, rgb(158,202,225) 37.5%, rgb(107,174,214) 50%, rgb(66,146,198) 62.5%, rgb(33,113,181) 75%, rgb(8,81,156) 87.5%, rgb(8,48,107) 100%)',
  Greens: 'linear-gradient(90deg, rgb(247,252,245) 0%, rgb(229,245,224) 12.5%, rgb(199,233,192) 25%, rgb(161,217,155) 37.5%, rgb(116,196,118) 50%, rgb(65,171,93) 62.5%, rgb(35,139,69) 75%, rgb(0,109,44) 87.5%, rgb(0,68,27) 100%)',
  Greys: 'linear-gradient(90deg, rgb(255,255,255) 0%, rgb(240,240,240) 12.5%, rgb(217,217,217) 25%, rgb(189,189,189) 37.5%, rgb(150,150,150) 50%, rgb(115,115,115) 62.5%, rgb(82,82,82) 75%, rgb(37,37,37) 87.5%, rgb(0,0,0) 100%)',
  Portland: 'linear-gradient(90deg, rgb(12,51,131) 0%, rgb(10,136,186) 25%, rgb(242,211,56) 50%, rgb(242,143,56) 75%, rgb(217,30,30) 100%)',
  Blackbody: 'linear-gradient(90deg, rgb(0,0,0) 0%, rgb(230,0,0) 25%, rgb(230,210,0) 50%, rgb(255,255,255) 75%, rgb(160,200,255) 100%)',
  Electric: 'linear-gradient(90deg, rgb(0,0,0) 0%, rgb(30,0,100) 20%, rgb(120,0,100) 40%, rgb(160,90,0) 60%, rgb(230,200,0) 80%, rgb(255,250,220) 100%)',
  Picnic: 'linear-gradient(90deg, rgb(0,0,255) 0%, rgb(51,153,255) 10%, rgb(102,204,255) 20%, rgb(153,204,255) 30%, rgb(204,204,255) 40%, rgb(255,255,255) 50%, rgb(255,204,255) 60%, rgb(255,153,255) 70%, rgb(255,102,204) 80%, rgb(255,102,102) 90%, rgb(255,0,0) 100%)',
  Rainbow: 'linear-gradient(90deg, rgb(150,0,90) 0%, rgb(0,0,200) 12.5%, rgb(0,25,255) 25%, rgb(0,152,255) 37.5%, rgb(44,255,150) 50%, rgb(151,255,0) 62.5%, rgb(255,234,0) 75%, rgb(255,111,0) 87.5%, rgb(255,0,0) 100%)',
};

/**
 * @param {unknown} value
 * @returns {{ background: string, border: string, bars: string[] } | null}
 */
export function themeSwatch(value) {
  if (typeof value !== 'string') return null;
  return CHART_THEME_SWATCHES[value] ?? null;
}

/**
 * @param {unknown} value
 * @returns {string | null}
 */
export function colorscaleGradient(value) {
  if (typeof value !== 'string') return null;
  return COLORSCALE_GRADIENTS[value] ?? null;
}
