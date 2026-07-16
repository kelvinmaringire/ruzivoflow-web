/*
import fs from 'fs';
import path from 'path';

const baseUrl = process.env.SITE_URL || 'https://ruzivoflow.com'

const staticRoutes = [
  '/',
  '/blog',
  '/documentation',
  '/pricing',
  '/auth/login',
  '/auth/register',
  '/privacy-policy',
  '/terms-of-service',
];

async function getBlogSlugs() {
  // 🔥 OPTION 1: API (recommended)
  // const res = await fetch('https://ruzivoflow.com/api/blog/slugs')
  // return await res.json()

  // 🔥 fallback
  return [
    'how-to-talk-to-ai-mastering-prompt-engineering-for-smarter-results',
  ];
}

const escapeXml = (str) => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function generateSitemap() {
  const blogPosts = await getBlogSlugs()

  const urls = []

  // STATIC ROUTES
  staticRoutes.forEach((route) => {
    const priority =
      route === '/'
        ? '1.0'
        : route.startsWith('/blog')
        ? '0.8'
        : route.startsWith('/auth')
        ? '0.5'
        : '0.7'

    urls.push(`
<url>
  <loc>${escapeXml(baseUrl + route)}</loc>
  <changefreq>weekly</changefreq>
  <priority>${priority}</priority>
</url>`)
  })

  // DYNAMIC BLOG ROUTES
  blogPosts.forEach((slug) => {
    urls.push(`
<url>
  <loc>${escapeXml(`${baseUrl}/blog/post/${slug}`)}</loc>
  <changefreq>monthly</changefreq>
  <priority>0.7</priority>
</url>`)
  })

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`

  const outputPath = path.resolve('public/sitemap.xml')

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, sitemap.trim())

  console.log('✅ sitemap.xml generated successfully')
}

generateSitemap()
*/
