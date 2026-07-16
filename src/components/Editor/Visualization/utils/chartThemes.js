/**
 * Plotly layout templates for visualization nodes.
 * Keep in sync with backend VALID_THEMES in each visualization handler.
 */
export const DEFAULT_CHART_THEME = 'plotly_dark';

/** Themes treated as light backgrounds for range-control styling. */
export const LIGHT_CHART_THEMES = new Set([
  'plotly',
  'plotly_white',
  'simple_white',
  'ggplot2',
  'seaborn',
]);

/** @type {ReadonlySet<string>} */
export const VALID_CHART_THEMES = new Set([
  'plotly_dark',
  'plotly',
  'plotly_white',
  'simple_white',
  'ggplot2',
  'seaborn',
  'presentation',
  'none',
]);

/** @type {{ label: string, value: string }[]} */
export const CHART_THEME_OPTIONS = [
  {
    label: 'Plotly dark (dark background and light labels; fits dark dashboards)',
    value: 'plotly_dark',
  },
  {
    label: 'Plotly (classic white plot with soft gray surround)',
    value: 'plotly',
  },
  {
    label: 'Plotly white (all-white canvas; clean for reports and export)',
    value: 'plotly_white',
  },
  {
    label: 'Simple white (minimal axes on white; little extra chrome)',
    value: 'simple_white',
  },
  {
    label: 'ggplot2 (gray R-style theme with familiar ggplot look)',
    value: 'ggplot2',
  },
  {
    label: 'Seaborn (soft palette and spacing like Python seaborn)',
    value: 'seaborn',
  },
  {
    label: 'Presentation (bold type and high contrast for slides)',
    value: 'presentation',
  },
  {
    label: 'None (blank) (no Plotly template; transparent background only)',
    value: 'none',
  },
];

/**
 * @param {unknown} raw
 * @returns {string}
 */
export function resolveChartTheme(raw) {
  if (typeof raw !== 'string') return DEFAULT_CHART_THEME;
  const theme = raw.trim();
  return VALID_CHART_THEMES.has(theme) ? theme : DEFAULT_CHART_THEME;
}

/**
 * @param {Record<string, unknown> | null | undefined} fd
 * @returns {string}
 */
export function resolveChartThemeFromForm(fd) {
  if (!fd || typeof fd !== 'object') return DEFAULT_CHART_THEME;
  return resolveChartTheme(fd.theme ?? fd.plotly_theme ?? fd.plotlyTheme);
}
