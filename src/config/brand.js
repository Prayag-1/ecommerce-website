// Store branding, read from store.config.json at build time.
// Change the store's name, logos, colours, currency and contact details there,
// not in components.
import config from '../../store.config.json';

// Logo files live in src/assets/brand/ and are named in store.config.json
const brandImages = import.meta.glob('../assets/brand/*', { eager: true, import: 'default' });
const brandImage = (file) => (file && brandImages[`../assets/brand/${file}`]) || '';

export const brand = {
  name: config.name,
  shortName: config.shortName || config.name,
  logoText: config.logoText || { primary: config.name, secondary: '' },
  url: config.url || '',
  seo: {
    siteName: config.seo?.siteName || config.name,
    defaultTitle: config.seo?.defaultTitle || config.name
  },
  logo: {
    header: brandImage(config.logo?.header),
    light: brandImage(config.logo?.light) || brandImage(config.logo?.header)
  },
  // Homepage banner text used until admins add banner images
  hero: {
    title: config.hero?.title || config.name,
    subtitle: config.hero?.subtitle || '',
    ctaLabel: config.hero?.ctaLabel || 'Shop all products',
    ctaLink: config.hero?.ctaLink || '/products'
  },
  // About page text
  about: {
    title: config.about?.title || `About ${config.name}`,
    intro: config.about?.intro || '',
    story: config.about?.story || [],
    values: config.about?.values || []
  },
  contact: { ...config.contact },
  orders: { ...config.orders },
  locale: { ...config.locale }
};

// Emails and printed invoices: accent colour and logo
brand.email = {
  accentColor: config.email?.accentColor || '#333333',
  logo: brandImage(config.email?.logo) || brand.logo.header
};

// Phone numbers: country calling code and number of national digits
const cc = String(config.phone?.countryCode || '');
const nationalDigits = Number(config.phone?.nationalDigits || 10);
export const phone = {
  countryCode: cc,
  nationalDigits,
  example: config.phone?.example || '',
  prefix: cc ? `+${cc}` : '',
  // Accepts "98XXXXXXXX", "+97798XXXXXXXX" or "+977-98XXXXXXXX" (spaces and dashes ignored)
  pattern: `^(\\+${cc}-?)?[0-9]{${nationalDigits}}$`,
  isValid: (value) => new RegExp(`^(\\+${cc}-?)?[0-9]{${nationalDigits}}$`).test(String(value || '').replace(/[\s-]/g, '')),
  // Strict international form: "+<code><digits>"
  isValidInternational: (value) => new RegExp(`^\\+${cc}\\d{${nationalDigits}}$`).test(String(value || '')),
  // Turn whatever was typed into "+<code><digits>", capped at the right length.
  // The code is stripped when typed with "+", or without "+" when the number
  // is longer than a national number, so "+977" + "9" stays "+9779" while typing.
  toInternational: (value) => {
    const raw = String(value || '').trim();
    let digits = raw.replace(/\D/g, '');
    if (cc && digits.startsWith(cc) && (raw.startsWith('+') || digits.length > nationalDigits)) {
      digits = digits.slice(cc.length);
    }
    return `+${cc}${digits.slice(0, nationalDigits)}`;
  }
};

// Address: region (province/state) options and common cities
export const address = {
  regionLabel: config.address?.regionLabel || 'Region',
  regions: config.address?.regions || [],
  cities: config.address?.cities || [],
  // Readable name for a stored region value ("bagmati" -> "Bagmati Pradesh")
  regionName: (value) => (config.address?.regions || []).find(r => r.value === value)?.label || value || ''
};

// Tax identifiers
export const tax = {
  customerIdLabel: config.tax?.customerIdLabel || 'Tax ID',
  vendorIdLabel: config.tax?.vendorIdLabel || 'Tax ID',
  vendorIdHint: config.tax?.vendorIdHint || '',
  isValidVendorId: (value) => !config.tax?.vendorIdPattern || new RegExp(config.tax.vendorIdPattern).test(String(value || ''))
};

// Manual QR payments ("pay now"): only offered when enabled for this store
const payNowConfig = config.payments?.payNow || {};
export const payNow = {
  enabled: payNowConfig.enabled === true && !!brandImage(payNowConfig.qrImage),
  provider: payNowConfig.provider || 'QR',
  qrImage: brandImage(payNowConfig.qrImage),
  referenceLabel: payNowConfig.referenceLabel || 'Transaction ID',
  referenceHint: payNowConfig.referenceHint || '',
  autoCancelAfterDays: payNowConfig.autoCancelAfterDays === undefined ? 3 : Math.max(0, Number(payNowConfig.autoCancelAfterDays) || 0)
};

export const currencySymbol = config.locale.currencySymbol || config.locale.currency;
export const currencyCode = config.locale.currency;
export const flatShipping = Number(config.orders?.flatShipping ?? 0);

const numberLocale = config.locale.numberFormat || `${config.locale.language}-${config.locale.country}`;

// Format an amount as "<symbol> 1,234" (whole numbers) or "<symbol> 1,234.50".
// Pass { decimals: 2 } to always show two decimals.
export const formatMoney = (amount, { decimals } = {}) => {
  const value = Number(amount) || 0;
  const formatted = new Intl.NumberFormat(numberLocale, {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? 2
  }).format(value);
  return `${currencySymbol} ${formatted}`;
};

export default brand;
