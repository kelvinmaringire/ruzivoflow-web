/**
 * Shared inline formatting for documentation prose.
 * Supports **bold**, `code`, and [label](doc/path) internal links.
 */

export function bodyParagraphs(text) {
  return String(text || '')
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * @param {string} text
 */
export function formatInline(text) {
  if (!text) return '';
  let html = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-grey-2">$1</strong>');
  html = html.replace(/`([^`]+)`/g, '<code class="doc-code">$1</code>');
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, path) => {
    const safePath = String(path).replace(/"/g, '');
    return `<a href="#${safePath}" class="doc-link" data-doc-path="${safePath}">${label}</a>`;
  });

  return html;
}

export const CALLOUT_VARIANTS = {
  info: { icon: 'info', color: 'primary', className: 'doc-callout doc-callout--info' },
  tip: { icon: 'lightbulb', color: 'amber-7', className: 'doc-callout doc-callout--tip' },
  warning: { icon: 'warning', color: 'orange-7', className: 'doc-callout doc-callout--warning' },
};

export function resolveCalloutVariant(variant) {
  return CALLOUT_VARIANTS[variant] || CALLOUT_VARIANTS.info;
}

/** Plain-language action labels used on Running Workflows. */
export const NODE_ACTION_ROWS = [
  { action: 'Apply CSV / Excel / JSON', use: 'Load a file from Documents into the workflow.' },
  { action: 'Apply filter / cleaning / schema / …', use: 'Run a transform on the upstream table.' },
  { action: 'Apply aggregation / join / flatten', use: 'Summarize, join, or explode nested lists.' },
  { action: 'Apply bar chart / line chart / …', use: 'Build an interactive chart from table columns.' },
  { action: 'Apply (Python Code)', use: 'Run your Python script on the input table.' },
  { action: 'Apply training / evaluation / prediction', use: 'Train, score, or predict with ML nodes.' },
  { action: 'Apply save', use: 'Export results as CSV, Excel, or JSON.' },
  { action: 'Run (toolbar)', use: 'Run the whole connected workflow from the transport bar.' },
];
