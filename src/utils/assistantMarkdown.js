import DOMPurify from 'dompurify';

function inlineMarkdown(text) {
  return text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

/** Minimal markdown (headings/lists/bold) -> HTML, used for AI assistant messages. */
export function markdownToHtml(markdown) {
  if (!markdown) return '';

  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const blocks = escaped.split(/\n{2,}/);
  const htmlBlocks = blocks.map((block) => {
    const lines = block.split('\n');
    const parts = lines.map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';

      const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        return `<h${level}>${inlineMarkdown(heading[2])}</h${level}>`;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        return `<li>${inlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}</li>`;
      }

      return `<p>${inlineMarkdown(trimmed)}</p>`;
    }).filter(Boolean);

    const listItems = parts.filter((part) => part.startsWith('<li>'));
    if (listItems.length === parts.length && listItems.length > 0) {
      return `<ul>${listItems.join('')}</ul>`;
    }

    return parts.join('');
  });

  return htmlBlocks.join('');
}

export function sanitizeAssistantHtml(markdown) {
  return DOMPurify.sanitize(markdownToHtml(markdown), {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'p', 'ul', 'li', 'strong', 'em', 'br'],
  });
}
