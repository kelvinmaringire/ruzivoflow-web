import { describe, it, expect } from 'vitest';

import {
  CHART_THEME_OPTIONS,
  DEFAULT_CHART_THEME,
  LIGHT_CHART_THEMES,
  VALID_CHART_THEMES,
  resolveChartTheme,
  resolveChartThemeFromForm,
} from 'src/components/Editor/Visualization/utils/chartThemes';
import {
  pickRenderKeyTheme,
  pickRenderKeyValue,
} from 'src/components/Editor/Visualization/utils/plotFigureRenderKey';
import {
  identityPlotDataPatch,
  identityPlotLayoutPatch,
} from 'src/components/Editor/Visualization/utils/plotFigurePatch';
import {
  colorscaleGradient,
  themeSwatch,
} from 'src/components/Editor/Visualization/utils/chartSwatches';

/**
 * The pieces every visualization panel shares: the theme list, the render-key
 * helpers that decide when a chart is re-drawn, and the default figure patches.
 *
 * The theme set has to match VALID_THEMES in each backend handler
 * (node_editor/utils/visualization/*.py) — a theme the panel offers but the
 * backend rejects would silently fall back to plotly_dark on Generate.
 */

describe('chart themes', () => {
  it('offers exactly the themes the backend accepts', () => {
    expect([...VALID_CHART_THEMES].sort()).toEqual([
      'ggplot2',
      'none',
      'plotly',
      'plotly_dark',
      'plotly_white',
      'presentation',
      'seaborn',
      'simple_white',
    ]);
  });

  it('defaults to a theme that is on the list', () => {
    expect(VALID_CHART_THEMES.has(DEFAULT_CHART_THEME)).toBe(true);
  });

  it('offers every valid theme in the picker, and nothing else', () => {
    const offered = CHART_THEME_OPTIONS.map((o) => o.value);

    expect(offered.slice().sort()).toEqual([...VALID_CHART_THEMES].sort());
    expect(new Set(offered).size).toBe(offered.length);
  });

  it('describes every option it offers', () => {
    CHART_THEME_OPTIONS.forEach((option) => {
      expect(option.label).toBeTruthy();
    });
  });

  it('treats only the pale templates as light', () => {
    ['plotly', 'plotly_white', 'simple_white', 'ggplot2', 'seaborn'].forEach((theme) => {
      expect(LIGHT_CHART_THEMES.has(theme)).toBe(true);
    });
    ['plotly_dark', 'presentation', 'none'].forEach((theme) => {
      expect(LIGHT_CHART_THEMES.has(theme)).toBe(false);
    });
  });
});

describe('resolveChartTheme', () => {
  it('keeps a theme the backend will accept', () => {
    expect(resolveChartTheme('seaborn')).toBe('seaborn');
    expect(resolveChartTheme('none')).toBe('none');
  });

  it('trims the saved value', () => {
    expect(resolveChartTheme('  plotly  ')).toBe('plotly');
  });

  it('falls back for anything unusable', () => {
    expect(resolveChartTheme('midnight')).toBe(DEFAULT_CHART_THEME);
    expect(resolveChartTheme(null)).toBe(DEFAULT_CHART_THEME);
    expect(resolveChartTheme(7)).toBe(DEFAULT_CHART_THEME);
  });
});

describe('resolveChartThemeFromForm', () => {
  it('reads the saved key and its aliases', () => {
    expect(resolveChartThemeFromForm({ theme: 'plotly' })).toBe('plotly');
    expect(resolveChartThemeFromForm({ plotly_theme: 'plotly' })).toBe('plotly');
    expect(resolveChartThemeFromForm({ plotlyTheme: 'plotly' })).toBe('plotly');
  });

  it('prefers the plain key when several are present', () => {
    expect(resolveChartThemeFromForm({ theme: 'seaborn', plotly_theme: 'plotly' }))
      .toBe('seaborn');
  });

  it('starts a fresh node on the default', () => {
    expect(resolveChartThemeFromForm(null)).toBe(DEFAULT_CHART_THEME);
    expect(resolveChartThemeFromForm({})).toBe(DEFAULT_CHART_THEME);
  });
});

describe('pickRenderKeyValue', () => {
  /**
   * The render key decides when the panel calls Plotly.react again. It prefers
   * what the backend actually applied over what the form currently holds, so an
   * edit that has not been posted yet does not redraw the old figure.
   */

  it('prefers the applied value from the response', () => {
    expect(pickRenderKeyValue({ x_column: 'applied' }, 'local', 'x_column')).toBe('applied');
  });

  it('falls back to the local form value when the response has none', () => {
    expect(pickRenderKeyValue({}, 'local', 'x_column')).toBe('local');
    expect(pickRenderKeyValue(null, 'local', 'x_column')).toBe('local');
  });

  it('tries each alias in turn', () => {
    expect(pickRenderKeyValue({ xColumn: 'applied' }, 'local', 'x_column', 'xColumn'))
      .toBe('applied');
  });

  it('takes the first alias that actually carries a value', () => {
    expect(pickRenderKeyValue({ x_column: '', xColumn: 'applied' }, 'local', 'x_column', 'xColumn'))
      .toBe('applied');
  });

  it('skips a key present but empty', () => {
    expect(pickRenderKeyValue({ x_column: null }, 'local', 'x_column')).toBe('local');
    expect(pickRenderKeyValue({ x_column: '' }, 'local', 'x_column')).toBe('local');
  });

  it('keeps a meaningful false from the response', () => {
    /** Toggles such as showscale must not be mistaken for "not applied". */
    expect(pickRenderKeyValue({ showscale: false }, true, 'showscale')).toBe(false);
  });

  it('keeps a meaningful zero from the response', () => {
    expect(pickRenderKeyValue({ hole: 0 }, 0.4, 'hole')).toBe(0);
  });

  it('reports null rather than undefined when there is nothing at all', () => {
    expect(pickRenderKeyValue(null, undefined, 'x_column')).toBeNull();
  });
});

describe('pickRenderKeyTheme', () => {
  it('reads the theme the backend applied', () => {
    expect(pickRenderKeyTheme({ theme: 'applied' }, 'local')).toBe('applied');
    expect(pickRenderKeyTheme({ plotly_theme: 'applied' }, 'local')).toBe('applied');
    expect(pickRenderKeyTheme({ plotlyTheme: 'applied' }, 'local')).toBe('applied');
  });

  it('falls back to the theme the form holds', () => {
    expect(pickRenderKeyTheme({}, 'local')).toBe('local');
  });
});

describe('default figure patches', () => {
  it('pass the layout through untouched', () => {
    const layout = { title: 'x' };

    expect(identityPlotLayoutPatch({ layout })).toBe(layout);
  });

  it('pass the trace data through untouched', () => {
    const data = [{ type: 'bar' }];

    expect(identityPlotDataPatch({ data })).toBe(data);
  });

  it('do not invent data when there is none', () => {
    expect(identityPlotDataPatch({ data: null })).toBeNull();
  });
});

describe('picker swatches', () => {
  it('gives every offered theme a swatch to show', () => {
    [...VALID_CHART_THEMES].forEach((theme) => {
      expect(themeSwatch(theme)).toBeTruthy();
    });
  });

  it('reports nothing to draw for an unknown theme', () => {
    expect(themeSwatch('midnight')).toBeNull();
    expect(themeSwatch(null)).toBeNull();
  });

  it('gives a colorscale a gradient to preview', () => {
    expect(colorscaleGradient('Viridis')).toBeTruthy();
    expect(colorscaleGradient('nope')).toBeNull();
  });
});
