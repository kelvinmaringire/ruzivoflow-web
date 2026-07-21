/** Strip HTML tags and collapse whitespace, then truncate to a plain-text snippet. */
export function htmlToExcerpt(html, maxLength = 160) {
  const text = (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}
