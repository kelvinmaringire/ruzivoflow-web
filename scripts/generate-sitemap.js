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

// A generic axios User-Agent reads as a bot to some WAFs/anti-bot rules
// (notably Cloudflare), which can silently block the request from CI runners
// even though the same URL works fine from a browser. Presenting as an
// ordinary desktop browser avoids that class of false positive.
const BROWSER_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const MAX_ATTEMPTS = 3;

function sleep(ms) {
  return new Promise((resolve) => { setTimeout(resolve, ms); });
}

async function fetchList(endpoint) {
  const url = `${API_URL}/${endpoint}/`;
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const { data } = await axios.get(url, {
        timeout: 20000,
        headers: { 'User-Agent': BROWSER_USER_AGENT },
      });
      return Array.isArray(data) ? data : (data.results || []);
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        // eslint-disable-next-line no-await-in-loop
        await sleep(2 ** attempt * 1000);
      }
    }
  }

  console.error(
    `[sitemap] FAILED to fetch ${url} after ${MAX_ATTEMPTS} attempts (${lastError.message}) `
    + '- those URLs will be missing from sitemap.xml',
  );
  return [];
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
