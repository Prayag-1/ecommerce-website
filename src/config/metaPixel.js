import { currencyCode } from './brand';
/**
 * Meta Pixel Configuration
 * 
 * Replace 'YOUR_PIXEL_ID' with your actual Meta Pixel ID from Facebook Business Manager
 * 
 * To get your Pixel ID:
 * 1. Go to Facebook Business Manager (business.facebook.com)
 * 2. Navigate to Events Manager
 * 3. Select your Pixel
 * 4. Copy the Pixel ID from the settings
 */

export const META_PIXEL_CONFIG = {
  // Set VITE_META_PIXEL_ID in .env.production (empty = tracking off)
  PIXEL_ID: import.meta.env.VITE_META_PIXEL_ID || '',
  
  // Default currency for your store
  DEFAULT_CURRENCY: currencyCode,
  
  // Enable/disable tracking in different environments
  ENABLED: {
    development: false, // Set to true if you want tracking in development
    production: true,   // Always true for production
  },
  
  // Standard events configuration
  EVENTS: {
    PAGE_VIEW: 'PageView',
    VIEW_CONTENT: 'ViewContent',
    ADD_TO_CART: 'AddToCart',
    INITIATE_CHECKOUT: 'InitiateCheckout',
    PURCHASE: 'Purchase',
    ADD_TO_WISHLIST: 'AddToWishlist',
    SEARCH: 'Search',
    LEAD: 'Lead',
    COMPLETE_REGISTRATION: 'CompleteRegistration',
  },
  
  // Custom events (if you want to track additional events)
  CUSTOM_EVENTS: {
    NEWSLETTER_SIGNUP: 'Newsletter_Signup',
    PRODUCT_REVIEW: 'Product_Review',
    CONTACT_FORM: 'Contact_Form',
    LIVE_CHAT: 'Live_Chat_Started',
  }
};

/**
 * Check if Meta Pixel should be enabled in the current environment
 */
export const isPixelEnabled = () => {
  const env = import.meta.env.MODE || 'development';
  return Boolean(META_PIXEL_CONFIG.ENABLED[env] && META_PIXEL_CONFIG.PIXEL_ID);
};

/**
 * Get the current pixel ID
 */
export const getPixelId = () => {
  return META_PIXEL_CONFIG.PIXEL_ID;
};
