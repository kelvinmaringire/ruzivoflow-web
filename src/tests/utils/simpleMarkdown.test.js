import { describe, it, expect } from 'vitest';

import { markdownToHtml } from 'src/utils/simpleMarkdown';

describe('markdownToHtml', () => {
  it('formats the markdown the assistant writes', () => {
    const html = markdownToHtml([
      '## Steps',
      'Use **Filter** then *Bar Chart* with `age`.',
      '',
      '- one',
      '- two',
      '',
      '1. first',
      '2. second',
    ].join('\n'));
    expect(html).toBe(
      '<p class="md-heading"><strong>Steps</strong></p>'
      + '<p>Use <strong>Filter</strong> then <em>Bar Chart</em> with <code>age</code>.</p>'
      + '<ul><li>one</li><li>two</li></ul>'
      + '<ol><li>first</li><li>second</li></ol>',
    );
  });

  it('keeps code blocks as written', () => {
    expect(markdownToHtml('```\nx = a * b * c\n```')).toBe('<pre><code>x = a * b * c</code></pre>');
  });

  it('links only to http(s) addresses', () => {
    expect(markdownToHtml('[docs](https://example.com/a)')).toContain('href="https://example.com/a"');
    expect(markdownToHtml('[x](javascript:alert(1))')).not.toContain('href');
  });

  it('escapes HTML instead of rendering it', () => {
    const html = markdownToHtml('<script>alert(1)</script><b>hi</b>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;hi&lt;/b&gt;');
  });

  it('handles an empty answer', () => {
    expect(markdownToHtml('')).toBe('');
    expect(markdownToHtml(null)).toBe('');
  });
});
