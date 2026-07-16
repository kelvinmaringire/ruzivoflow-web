import { api } from 'src/boot/axios';

function getFileExtension(fileUrl) {
  if (!fileUrl) return '';
  const parts = String(fileUrl).split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
}

export function resolveDocumentUrl(doc) {
  const raw = doc?.file_url || doc?.file;
  if (!raw) return null;
  if (raw.startsWith('http')) return raw;
  const base = api.defaults.baseURL.replace(/\/$/, '');
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return `${base}${path}`;
}

export function getDocumentDownloadFilename(doc) {
  const title = String(doc?.title || 'document').trim() || 'document';
  const ext = getFileExtension(doc?.file);
  if (ext && !title.toLowerCase().endsWith(`.${ext}`)) {
    return `${title}.${ext}`;
  }
  return title;
}

/** Blob download — same approach as Save File node export. */
export async function downloadDocument(doc) {
  const url = resolveDocumentUrl(doc);
  if (!url) {
    throw new Error('File is not available for download.');
  }

  const { data: blob } = await api.get(url, { responseType: 'blob' });
  const filename = getDocumentDownloadFilename(doc);
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}
