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
  contact: { ...config.contact },
  orders: { ...config.orders },
  locale: { ...config.locale }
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
