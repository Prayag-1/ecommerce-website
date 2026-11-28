// Store branding for emails, order numbers and shipping, read from the
// repository's store.config.json (or the file named by STORE_CONFIG).
const fs = require('fs');
const path = require('path');

const candidates = [
  process.env.STORE_CONFIG,
  path.join(__dirname, '../../../store.config.json'),
  path.join(__dirname, '../../store.config.json')
].filter(Boolean);

let config = {};
const configPath = candidates.find(p => fs.existsSync(p));
if (configPath) {
  config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
} else {
  console.warn('store.config.json not found; using built-in brand defaults. Set STORE_CONFIG to its path.');
}

const locale = config.locale || {};

const brand = {
  name: config.name || 'My Store',
  shortName: config.shortName || config.name || 'My Store',
  logoText: config.logoText || { primary: config.name || 'My Store', secondary: '' },
  url: (config.url || '').replace(/\/+$/, ''),
  contact: config.contact || {},
  currencySymbol: locale.currencySymbol || locale.currency || '',
  currencyCode: locale.currency || '',
  orderNumberPrefix: (config.orders && config.orders.numberPrefix) || '',
  flatShipping: Number((config.orders && config.orders.flatShipping) ?? 0)
};

module.exports = brand;
