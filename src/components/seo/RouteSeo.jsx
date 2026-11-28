import React from 'react';
import { useLocation } from 'react-router-dom';
import SEOHead from './SEOHead';
import brand from '../../config/brand';

// Page titles and descriptions for the storefront's fixed pages. Pages with
// their own data (home, product, category, brand) set their own SEOHead and
// are not listed here. Private pages are marked "noindex".
const PAGES = {
  '/products': { title: 'All products', description: `Browse all medical and surgical supplies from ${brand.name}.` },
  '/categories': { title: 'Product categories', description: `Shop ${brand.name} by category.` },
  '/brands': { title: 'Brands', description: `Medical and healthcare brands available at ${brand.name}.` },
  '/flash-deals': { title: 'Flash deals', description: `Limited-time offers from ${brand.name}.` },
  '/videos': { title: 'Videos', description: `Product videos from ${brand.name}.` },
  '/about': { title: 'About us', description: `About ${brand.name}.` },
  '/search': { title: 'Search', noIndex: true },
  '/cart': { title: 'Your cart', noIndex: true },
  '/checkout': { title: 'Checkout', noIndex: true },
  '/order-success': { title: 'Order placed', noIndex: true },
  '/login': { title: 'Sign in', noIndex: true },
  '/signup': { title: 'Create an account', noIndex: true },
  '/verify-email': { title: 'Verify your email', noIndex: true },
  '/forgot-password': { title: 'Forgot password', noIndex: true },
  '/reset-password': { title: 'Reset password', noIndex: true },
  '/setup': { title: 'Store setup', noIndex: true }
};

const RouteSeo = () => {
  const { pathname } = useLocation();
  const page = PAGES[pathname] || (pathname.startsWith('/account') ? { title: 'My account', noIndex: true } : null);
  if (!page) return null;
  return (
    <SEOHead
      title={`${page.title} | ${brand.seo.siteName}`}
      description={page.description}
      noIndex={!!page.noIndex}
    />
  );
};

export default RouteSeo;
