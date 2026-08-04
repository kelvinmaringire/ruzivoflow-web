import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest';
// eslint-disable-next-line import/first -- vi.mock below is hoisted above imports
import {
  resolveDocumentUrl, getDocumentDownloadFilename, downloadDocument,
} from 'src/utils/documentDownload';

/**
 * Turning an API document row into an actual file on the user's disk. The
 * payload varies: `file_url` is absolute, `file` is a bare media path, and the
 * stored title has usually lost its extension (the API strips it on upload —
 * see content_api/serializers.py), so it has to be put back.
 */

const { api } = vi.hoisted(() => ({
  api: { defaults: { baseURL: 'http://127.0.0.1:8000/' }, get: vi.fn() },
}));

vi.mock('src/boot/axios', () => ({ api }));

beforeEach(() => {
  api.get.mockReset();
  api.defaults.baseURL = 'http://127.0.0.1:8000/';
});

describe('resolveDocumentUrl', () => {
  it('uses an absolute file_url as-is', () => {
    const url = resolveDocumentUrl({ file_url: 'http://api.test/media/documents/sales.csv' });

    expect(url).toBe('http://api.test/media/documents/sales.csv');
  });

  it('puts the API host in front of a bare media path', () => {
    const url = resolveDocumentUrl({ file: 'media/documents/sales.csv' });

    expect(url).toBe('http://127.0.0.1:8000/media/documents/sales.csv');
  });

  it('does not double the slash when the path already has a leading one', () => {
    const url = resolveDocumentUrl({ file: '/media/documents/sales.csv' });

    expect(url).toBe('http://127.0.0.1:8000/media/documents/sales.csv');
  });

  it('does not double the slash when the base URL has a trailing one', () => {
    api.defaults.baseURL = 'https://ruzivoflow.com/';

    expect(resolveDocumentUrl({ file: '/media/x.csv' })).toBe('https://ruzivoflow.com/media/x.csv');
  });

  it('prefers file_url over the raw file path', () => {
    const url = resolveDocumentUrl({
      file_url: 'http://api.test/media/real.csv',
      file: 'media/other.csv',
    });

    expect(url).toBe('http://api.test/media/real.csv');
  });

  it('returns null for a document with no file at all', () => {
    expect(resolveDocumentUrl({})).toBeNull();
    expect(resolveDocumentUrl(null)).toBeNull();
  });
});

describe('getDocumentDownloadFilename', () => {
  it('puts back the extension the API stripped from the title', () => {
    const name = getDocumentDownloadFilename({ title: 'sales', file: 'media/sales.csv' });

    expect(name).toBe('sales.csv');
  });

  it('does not append an extension the title already ends with', () => {
    const name = getDocumentDownloadFilename({ title: 'sales.csv', file: 'media/sales.csv' });

    expect(name).toBe('sales.csv');
  });

  it('matches the extension case-insensitively', () => {
    const name = getDocumentDownloadFilename({ title: 'REPORT.CSV', file: 'media/report.csv' });

    expect(name).toBe('REPORT.CSV');
  });

  it('lowercases the extension it appends', () => {
    const name = getDocumentDownloadFilename({ title: 'report', file: 'media/report.CSV' });

    expect(name).toBe('report.csv');
  });

  it('leaves the title alone when the file has no extension', () => {
    expect(getDocumentDownloadFilename({ title: 'notes', file: 'media/notes' })).toBe('notes');
  });

  it('falls back to a generic name for an untitled document', () => {
    expect(getDocumentDownloadFilename({})).toBe('document');
    expect(getDocumentDownloadFilename({ title: '   ' })).toBe('document');
  });
});

describe('downloadDocument', () => {
  let anchor;
  let createElement;

  beforeEach(() => {
    anchor = { href: '', download: '', click: vi.fn() };
    createElement = vi.spyOn(document, 'createElement').mockReturnValue(anchor);
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    createElement.mockRestore();
  });

  it('fetches the file as a blob and clicks a download link', async () => {
    const blob = new Blob(['a,b\n1,2\n']);
    api.get.mockResolvedValue({ data: blob });

    await downloadDocument({ title: 'sales', file: 'media/sales.csv' });

    expect(api.get).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/media/sales.csv',
      { responseType: 'blob' },
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(anchor.download).toBe('sales.csv');
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });

  it('releases the object URL afterwards', async () => {
    api.get.mockResolvedValue({ data: new Blob(['x']) });

    await downloadDocument({ title: 'sales', file: 'media/sales.csv' });

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('refuses a document with no file rather than requesting undefined', async () => {
    await expect(downloadDocument({ title: 'sales' }))
      .rejects.toThrow('File is not available for download.');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('lets a failed request reach the page, which notifies', async () => {
    api.get.mockRejectedValue({ response: { status: 403 } });

    await expect(downloadDocument({ title: 'sales', file: 'media/sales.csv' }))
      .rejects.toBeTruthy();
    expect(anchor.click).not.toHaveBeenCalled();
  });
});
