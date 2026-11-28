// robots.txt and sitemap.xml for search engines, built from the store's
// settings (Admin > Settings > SEO) and its live catalogue.
const Settings = require('../models/settings.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Brand = require('../models/brand.model');
const brand = require('../config/brand');

// Public site address used in the sitemap: store.config.json url, else CLIENT_URL
const siteUrl = (req) => (brand.url || process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

// The old default ("allow everything") is replaced by one that keeps private
// pages out of search results
const LEGACY_DEFAULT_ROBOTS = 'User-agent: *\nAllow: /';
const defaultRobots = () => [
  'User-agent: *',
  'Allow: /',
  'Disallow: /admin',
  'Disallow: /vendor',
  'Disallow: /account',
  'Disallow: /cart',
  'Disallow: /checkout',
  'Disallow: /order-success',
  'Disallow: /setup',
  'Disallow: /api/'
].join('\n');

const getSeoSettings = async () => (await Settings.findOne({ key: 'seo' }))?.data || {};

// @route GET /robots.txt
exports.robotsTxt = async (req, res) => {
  try {
    const seo = await getSeoSettings();
    const custom = typeof seo.robotsTxt === 'string' ? seo.robotsTxt.trim() : '';
    let body = !custom || custom === LEGACY_DEFAULT_ROBOTS ? defaultRobots() : custom;
    if (seo.sitemapEnabled !== false && !/^\s*sitemap:/im.test(body)) {
      body += `\n\nSitemap: ${siteUrl(req)}/sitemap.xml`;
    }
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(body + '\n');
  } catch (err) {
    console.error('robots.txt error:', err.message);
    res.type('text/plain').send(defaultRobots() + '\n');
  }
};

const xmlEscape = (s) => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const urlEntry = (loc, lastmod, priority) =>
  `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}${priority ? `<priority>${priority}</priority>` : ''}</url>`;

// @route GET /sitemap.xml
exports.sitemapXml = async (req, res) => {
  try {
    const seo = await getSeoSettings();
    if (seo.sitemapEnabled === false) {
      return res.status(404).type('text/plain').send('Sitemap is turned off in Admin > Settings > SEO\n');
    }
    const base = siteUrl(req);
    const [products, categories, brands] = await Promise.all([
      Product.find({ status: 'active', approvalStatus: 'approved', slug: { $exists: true, $ne: '' } }).select('slug updatedAt').lean(),
      Category.find({ status: 'active', slug: { $exists: true, $ne: '' } }).select('slug updatedAt').lean(),
      Brand.find({ status: 'active', slug: { $exists: true, $ne: '' } }).select('slug updatedAt').lean()
    ]);

    const entries = [
      urlEntry(`${base}/`, null, '1.0'),
      urlEntry(`${base}/products`, null, '0.8'),
      urlEntry(`${base}/categories`, null, '0.7'),
      urlEntry(`${base}/brands`, null, '0.7'),
      urlEntry(`${base}/flash-deals`, null, '0.6'),
      urlEntry(`${base}/videos`, null, '0.5'),
      urlEntry(`${base}/about`, null, '0.3'),
      ...categories.map(c => urlEntry(`${base}/category/${encodeURIComponent(c.slug)}`, c.updatedAt, '0.7')),
      ...brands.map(b => urlEntry(`${base}/brands/${encodeURIComponent(b.slug)}`, b.updatedAt, '0.6')),
      ...products.map(p => urlEntry(`${base}/product/${encodeURIComponent(p.slug)}`, p.updatedAt, '0.9'))
    ];

    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
    );
  } catch (err) {
    console.error('sitemap.xml error:', err.message);
    res.status(500).type('text/plain').send('Sitemap could not be generated\n');
  }
};
