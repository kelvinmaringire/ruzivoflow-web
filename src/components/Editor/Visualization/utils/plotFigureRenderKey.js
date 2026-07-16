/**
 * Shared helpers for plotFigureRenderKeyExtra — response_data keys with local fallbacks.
 */

/**
 * First matching response_data value (snake/camel aliases), else local form state.
 * @param {Record<string, unknown> | null | undefined} rd
 * @param {unknown} local
 * @param {...string} keys
 * @returns {unknown}
 */
export function pickRenderKeyValue(rd, local, ...keys) {
  if (rd && typeof rd === 'object') {
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      if (key in rd) {
        const val = rd[key];
        if (val !== undefined && val !== null && val !== '') return val;
      }
    }
  }
  return local ?? null;
}

/**
 * @param {Record<string, unknown> | null | undefined} rd
 * @param {unknown} local
 * @returns {unknown}
 */
export function pickRenderKeyTheme(rd, local) {
  return pickRenderKeyValue(rd, local, 'theme', 'plotly_theme', 'plotlyTheme');
}
