/* eslint-env node */
/* eslint global-require: 0 */

// Generates public/sitemap.xml before each build, combining the static
// marketing pages with dynamic blog post/category/tag URLs fetched from the
// API. Quasar copies everything under public/ into the build output, so this
// must run before `quasar build` (wired up via the "prebuild" npm script).

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const SITE_URL = (process.env.SITEMAP_SITE_URL || 'https://ruzivoflow.com').replace(/\/$/, '');
const API_URL = (process.env.SITEMAP_API_URL || SITE_URL).replace(/\/$/, '');
const OUTPUT_PATH = path.resolve(__dirname, '../public/sitemap.xml');

const staticRoutes = [
  { loc: '/', changefreq: 'weekly', priority: '1.0' },
  { loc: '/pricing', changefreq: 'weekly', priority: '0.8' },
  { loc: '/documentation', changefreq: 'weekly', priority: '0.8' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
  { loc: '/privacy-policy', changefreq: 'yearly', priority: '0.3' },
  { loc: '/terms-of-service', changefreq: 'yearly', priority: '0.3' },
];

function xmlEscape(value) {
  return String(value).replace(/[<>&'"]/g, (char) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
  }[char]));
}

function toUrlEntry({
  loc, lastmod, changefreq, priority,
}) {
  const lines = [
    '  <url>',
    `    <loc>${xmlEscape(SITE_URL + loc)}</loc>`,
  ];
  if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
  if (changefreq) lines.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) lines.push(`    <priority>${priority}</priority>`);
  lines.push('  </url>');
  return lines.join('\n');
}

async function fetchList(endpoint) {
  try {
    const { data } = await axios.get(`${API_URL}/${endpoint}/`, { timeout: 15000 });
    return Array.isArray(data) ? data : (data.results || []);
  } catch (error) {
    console.warn(`[sitemap] Failed to fetch ${endpoint}/ (${error.message}) - skipping those URLs`);
    return [];
  }
}

async function main() {
  const [posts, categories, tags] = await Promise.all([
    fetchList('api/blog/posts'),
    fetchList('api/blog/categories'),
    fetchList('api/blog/tags'),
  ]);

  const entries = staticRoutes.map(toUrlEntry);

  posts
    .filter((post) => post.slug)
    .forEach((post) => {
      entries.push(toUrlEntry({
        loc: `/blog/post/${post.slug}`,
        lastmod: (post.updated_at || post.published_at || '').slice(0, 10) || undefined,
        changefreq: 'monthly',
        priority: '0.6',
      }));
    });

  categories
    .filter((category) => category.slug)
    .forEach((category) => {
      entries.push(toUrlEntry({
        loc: `/blog/category/${category.slug}`,
        changefreq: 'weekly',
        priority: '0.5',
      }));
    });

  tags
    .filter((tag) => tag.slug)
    .forEach((tag) => {
      entries.push(toUrlEntry({
        loc: `/blog/tag/${tag.slug}`,
        changefreq: 'weekly',
        priority: '0.4',
      }));
    });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(OUTPUT_PATH, xml, 'utf8');
  console.log(`[sitemap] Wrote ${entries.length} URLs (${posts.length} posts, ${categories.length} categories, ${tags.length} tags) to ${OUTPUT_PATH}`);
}

main().catch((error) => {
  console.error('[sitemap] Generation failed:', error);
  process.exit(1);
});
