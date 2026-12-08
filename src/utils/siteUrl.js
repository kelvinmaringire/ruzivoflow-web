/**
 * Where the public Ruzivoflow site lives.
 *
 * The split is ours, not the user's: this SPA is the product, and the home
 * page, pricing, documentation and blog are served by the Django/Wagtail
 * backend. To anyone using it, it is one site - so links back to it never
 * name a host, and they have to land on the *same* deployment the user is
 * already on, never jump from a local one to production.
 *
 * That is why the origin is read at runtime rather than compiled in: one
 * build then behaves correctly wherever it is served.
 */
function resolveSiteUrl() {
  // The Quasar dev server is its own origin (:9000). The site is the backend
  // next to it, which `npm run dev` expects on :8000.
  if (process.env.DEV) return 'http://localhost:8000';

  // A built bundle is served by the backend itself, so the origin this page
  // came from IS the site: localhost:8000 when the build is copied into
  // ruzivoflow-api/www and served locally, https://ruzivoflow.com in
  // production, and any other host a deployment uses.
  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    return window.location.origin;
  }

  // The desktop app loads its pages from disk, so it has no origin worth
  // borrowing - for it, "the site" is always the public one.
  return 'https://ruzivoflow.com';
}

export const SITE_URL = resolveSiteUrl();

/** An absolute URL for a page on the public site, e.g. siteHref('/pricing'). */
export function siteHref(path = '/') {
  const suffix = String(path || '/');
  return `${SITE_URL}${suffix.startsWith('/') ? suffix : `/${suffix}`}`;
}
