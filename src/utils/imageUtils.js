import { api } from '../boot/axios';

/**
 * Get the full image URL from an image object or string
 * @param {Object|String} image - Image object with image property or image URL string
 * @returns {String} Full image URL
 */
export function getImageUrl(image) {
  if (!image) return '';

  // If it's already a string (full URL), return it
  if (typeof image === 'string') {
    // If it's already a full URL (starts with http:// or https://), return as is
    if (image.startsWith('http://') || image.startsWith('https://')) {
      return image;
    }
    // If it's a relative URL, prepend the API base URL
    return `${api.defaults.baseURL}${image.startsWith('/') ? image.slice(1) : image}`;
  }

  // If it's an object with an image property
  if (image && image.image) {
    const imageUrl = image.image;
    // If it's already a full URL, return it
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }
    // If it's a relative URL, prepend the API base URL
    return `${api.defaults.baseURL}${imageUrl.startsWith('/') ? imageUrl.slice(1) : imageUrl}`;
  }

  return '';
}
