import { api } from '../boot/axios';

/**
 * When the app runs on HTTPS, upgrade http:// asset URLs so images load
 * (avoids mixed-content blocking for CMS fields like Wagtail absolute URLs).
 * @param {string} url
 * @returns {string}
 */
function upgradeHttpToHttpsIfPageIsSecure(url) {
  if (!url || typeof url !== 'string') return url;
  try {
    if (
      typeof window !== 'undefined'
      && window.location.protocol === 'https:'
      && url.startsWith('http://')
    ) {
      return `https://${url.slice(7)}`;
    }
  } catch {
    // ignore (e.g. non-browser environments)
  }
  return url;
}

/**
 * Get the full image URL from an image object or string
 * @param {Object|String} image - Image object with image property or image URL string
 * @returns {String} Full image URL
 */
function normalizeUrlString(raw) {
  if (raw == null) return '';
  const s = typeof raw === 'string' ? raw : String(raw);
  if (!s) return '';
  if (s.startsWith('//')) {
    try {
      if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
        return `https:${s}`;
      }
    } catch {
      // ignore
    }
    return `https:${s}`;
  }
  if (s.startsWith('http://') || s.startsWith('https://')) {
    return upgradeHttpToHttpsIfPageIsSecure(s);
  }
  const base = api.defaults.baseURL || '';
  const path = s.startsWith('/') ? s.slice(1) : s;
  const joined = `${base}${path}`;
  return upgradeHttpToHttpsIfPageIsSecure(joined);
}

/**
 * Resolve a non-image asset URL (e.g. a Wagtail document) with the same
 * absolute/relative and https handling images get.
 * @param {unknown} url
 * @returns {string}
 */
export function getFileUrl(url) {
  return normalizeUrlString(url);
}

/**
 * Resolve a URL from CMS image shapes (Wagtail custom blocks, strings, nested meta).
 * @param {unknown} image
 * @returns {string}
 */
export function getImageUrl(image) {
  if (image == null || image === '') return '';

  if (typeof image === 'string') {
    return normalizeUrlString(image);
  }

  if (Array.isArray(image)) {
    for (let i = 0; i < image.length; i += 1) {
      const u = getImageUrl(image[i]);
      if (u) return u;
    }
    return '';
  }

  if (typeof image === 'object') {
    const nested = image.value && typeof image.value === 'object' ? image.value : image;
    const fileField = nested.file;
    const fileUrl = fileField && typeof fileField === 'object' && 'url' in fileField
      ? fileField.url
      : fileField;
    const raw = nested.image
      ?? nested.url
      ?? nested.src
      ?? nested.download_url
      ?? fileUrl
      ?? (nested.meta && nested.meta.download_url);
    if (raw != null && raw !== '') {
      return normalizeUrlString(raw);
    }
  }

  return '';
}
