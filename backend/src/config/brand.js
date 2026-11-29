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
  seo: {
    siteName: (config.seo && config.seo.siteName) || config.name || 'My Store',
    defaultTitle: (config.seo && config.seo.defaultTitle) || config.name || 'My Store'
  },
  // One-line description of the store (homepage text, default meta description)
  tagline: (config.hero && config.hero.subtitle) || '',
  contact: config.contact || {},
  currencySymbol: locale.currencySymbol || locale.currency || '',
  currencyCode: locale.currency || '',
  // Used to group dashboard figures by the store's local day/month
  timezone: locale.timezone || 'UTC',
  orderNumberPrefix: (config.orders && config.orders.numberPrefix) || '',
  flatShipping: Number((config.orders && config.orders.flatShipping) ?? 0),
  emailAccent: (config.email && config.email.accentColor) || '#333333',
  emailLogo: (config.email && config.email.logo) || (config.logo && config.logo.header) || ''
};

// Phone numbers: "98XXXXXXXX", "+97798XXXXXXXX" or "+977-98XXXXXXXX"
// (spaces and dashes ignored), from phone.countryCode / phone.nationalDigits
const cc = String((config.phone && config.phone.countryCode) || '');
const nationalDigits = Number((config.phone && config.phone.nationalDigits) || 10);
const phoneRegex = new RegExp(`^(\\+${cc}-?)?[0-9]{${nationalDigits}}$`);
brand.phone = {
  countryCode: cc,
  nationalDigits,
  isValid: (value) => phoneRegex.test(String(value || '').replace(/[\s-]/g, '')),
  hint: `${nationalDigits} digits, optionally starting with +${cc}-`
};

// Manual QR payments ("pay now"): customer pays by QR and uploads proof
const payNow = (config.payments && config.payments.payNow) || {};
brand.payNow = {
  enabled: payNow.enabled === true,
  referenceLabel: payNow.referenceLabel || 'Transaction ID',
  // A rejected payment not resubmitted within this many days cancels the
  // order (default 3; 0 turns this off)
  autoCancelAfterDays: payNow.autoCancelAfterDays === undefined ? 3 : Math.max(0, Number(payNow.autoCancelAfterDays) || 0)
};

// Readable name for a stored region value ("bagmati" -> "Bagmati Pradesh")
const regions = (config.address && config.address.regions) || [];
brand.regionName = (value) => (regions.find(r => r.value === value) || {}).label || value || '';

// Vendor tax ID (e.g. Nepal VAT number)
const vendorIdPattern = config.tax && config.tax.vendorIdPattern;
brand.tax = {
  vendorIdLabel: (config.tax && config.tax.vendorIdLabel) || 'Tax ID',
  vendorIdHint: (config.tax && config.tax.vendorIdHint) || '',
  isValidVendorId: (value) => !vendorIdPattern || new RegExp(vendorIdPattern).test(String(value || ''))
};

module.exports = brand;
