import { describe, it, expect } from 'vitest';
import {
  markdownToHtml,
  sanitizeAssistantHtml,
} from 'src/utils/assistantMarkdown';

/**
 * The AI assistant's replies are rendered with v-html, so this converter is the
 * boundary between model output and the DOM. Two things matter: the markdown a
 * model actually emits (headings, bullets, bold) has to render, and anything
 * that looks like markup must not survive as markup — the model is repeating
 * back user data and node names, so a reply is not trusted input.
 */

describe('markdownToHtml', () => {
  it('renders nothing for an empty reply', () => {
    expect(markdownToHtml('')).toBe('');
    expect(markdownToHtml(null)).toBe('');
    expect(markdownToHtml(undefined)).toBe('');
  });

  it('wraps plain text in a paragraph', () => {
    expect(markdownToHtml('Hello there')).toBe('<p>Hello there</p>');
  });

  it('renders the three heading levels', () => {
    expect(markdownToHtml('# Title')).toBe('<h1>Title</h1>');
    expect(markdownToHtml('## Section')).toBe('<h2>Section</h2>');
    expect(markdownToHtml('### Detail')).toBe('<h3>Detail</h3>');
  });

  it('treats deeper hashes as text, not a heading', () => {
    expect(markdownToHtml('#### Too deep')).toBe('<p>#### Too deep</p>');
  });

  it('renders a bullet list', () => {
    expect(markdownToHtml('- first\n- second'))
      .toBe('<ul><li>first</li><li>second</li></ul>');
  });

  it('accepts asterisk bullets too', () => {
    expect(markdownToHtml('* first\n* second'))
      .toBe('<ul><li>first</li><li>second</li></ul>');
  });

  it('renders bold inline', () => {
    expect(markdownToHtml('a **bold** word')).toBe('<p>a <strong>bold</strong> word</p>');
  });

  it('renders bold inside headings and list items', () => {
    expect(markdownToHtml('# A **B**')).toBe('<h1>A <strong>B</strong></h1>');
    expect(markdownToHtml('- A **B**')).toBe('<ul><li>A <strong>B</strong></li></ul>');
  });

  it('separates blocks split by a blank line', () => {
    expect(markdownToHtml('# Plan\n\nDo the thing'))
      .toBe('<h1>Plan</h1><p>Do the thing</p>');
  });

  it('drops blank lines inside a block', () => {
    expect(markdownToHtml('one\n   \ntwo')).toBe('<p>one</p><p>two</p>');
  });

  it('escapes markup so a reply cannot inject elements', () => {
    const html = markdownToHtml('<script>alert(1)</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapes ampersands', () => {
    expect(markdownToHtml('Tom & Jerry')).toBe('<p>Tom &amp; Jerry</p>');
  });

  it('leaves a list item bare when the block also holds a paragraph', () => {
    /**
     * A mixed block yields an <li> with no <ul> parent. Browsers still render
     * the text, but the markup is invalid — worth knowing if list styling
     * ever looks wrong on a reply that leads with a sentence.
     */
    expect(markdownToHtml('Steps:\n- first')).toBe('<p>Steps:</p><li>first</li>');
  });
});

describe('sanitizeAssistantHtml', () => {
  it('keeps the formatting tags the assistant is allowed to use', () => {
    const html = sanitizeAssistantHtml('# Plan\n\n- step **one**');
    expect(html).toContain('<h1>Plan</h1>');
    expect(html).toContain('<strong>one</strong>');
    expect(html).toContain('<li>');
  });

  it('produces no script element from a reply that contains one', () => {
    const html = sanitizeAssistantHtml('<script>alert(1)</script>');
    expect(html).not.toContain('<script');
  });

  it('produces no element or event handler from a reply that contains one', () => {
    /**
     * Asserted against the parsed DOM, not the string: escaping leaves the
     * literal text `onerror=` in the output, which is inert. What matters is
     * that no element and no attribute come out of it.
     */
    const container = document.createElement('div');
    container.innerHTML = sanitizeAssistantHtml('<img src=x onerror="alert(1)">');

    expect(container.querySelector('img')).toBeNull();
    expect([...container.querySelectorAll('*')].every((el) => el.attributes.length === 0))
      .toBe(true);
    expect(container.textContent).toContain('onerror');
  });

  it('renders nothing for an empty reply', () => {
    expect(sanitizeAssistantHtml('')).toBe('');
  });
});
