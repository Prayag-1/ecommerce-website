import React, { useEffect } from 'react';
import { useSeoSettings } from '../../hooks/useHomepageQueries';
import brand from '../../config/brand';

const SEOHead = ({ 
  title, 
  description, 
  image, 
  url, 
  type = 'website',
  keywords = '',
  noIndex = false,
  jsonLd = null
}) => {
  const { data: seoSettings, isLoading } = useSeoSettings();

  useEffect(() => {
    if (isLoading) return;

    // Get default values from SEO settings
    const defaultTitle = seoSettings?.defaultMetaTitle || brand.seo.defaultTitle;
    const defaultDescription = seoSettings?.defaultMetaDescription || 'Your trusted source for medical devices and healthcare equipment in Nepal. Quality products from leading manufacturers.';
    const defaultImage = seoSettings?.defaultSocialImage || '';

    // Use provided values or fall back to defaults. Descriptions may contain
    // HTML (product descriptions); search engines want ~160 plain characters.
    const plain = (text) => String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const shorten = (text) => (text.length > 160 ? text.slice(0, 157).replace(/\s+\S*$/, '') + '…' : text);
    const finalTitle = title || defaultTitle;
    const finalDescription = shorten(plain(description) || plain(defaultDescription));
    const finalImage = image || defaultImage;
    // Canonical address: the store's public URL plus the path, without query
    // strings (filters, tracking) so one page isn't indexed many times
    const siteOrigin = brand.url || window.location.origin;
    const finalUrl = url || `${siteOrigin}${window.location.pathname}`;

    // Update document title
    document.title = finalTitle;

    // Update or create meta tags
    const updateMetaTag = (name, content) => {
      let meta = document.querySelector(`meta[name="${name}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = name;
        document.head.appendChild(meta);
      }
      meta.content = content;
    };

    const updatePropertyTag = (property, content) => {
      let meta = document.querySelector(`meta[property="${property}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('property', property);
        document.head.appendChild(meta);
      }
      meta.content = content;
    };

    // Basic SEO meta tags
    updateMetaTag('description', finalDescription);
    if (keywords) {
      updateMetaTag('keywords', keywords);
    }
    if (noIndex) {
      updateMetaTag('robots', 'noindex, nofollow');
    } else {
      updateMetaTag('robots', 'index, follow');
    }

    // Open Graph meta tags
    updatePropertyTag('og:title', finalTitle);
    updatePropertyTag('og:description', finalDescription);
    updatePropertyTag('og:image', finalImage);
    updatePropertyTag('og:url', finalUrl);
    updatePropertyTag('og:type', type);
    updatePropertyTag('og:site_name', brand.seo.siteName);

    // Twitter Card meta tags
    updateMetaTag('twitter:card', 'summary_large_image');
    updateMetaTag('twitter:title', finalTitle);
    updateMetaTag('twitter:description', finalDescription);
    updateMetaTag('twitter:image', finalImage);

    // Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = finalUrl;

    // Structured data (e.g. Product) for rich search results
    let ld = document.getElementById('seo-jsonld');
    if (jsonLd) {
      if (!ld) {
        ld = document.createElement('script');
        ld.type = 'application/ld+json';
        ld.id = 'seo-jsonld';
        document.head.appendChild(ld);
      }
      ld.textContent = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    } else if (ld) {
      ld.remove();
    }

    // Google Analytics (if configured)
    if (seoSettings?.googleAnalyticsId) {
      // Initialize Google Analytics
      if (typeof window !== 'undefined' && window.gtag) {
        window.gtag('config', seoSettings.googleAnalyticsId, {
          page_title: finalTitle,
          page_location: finalUrl
        });
      }
    }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- jsonLd is compared by content
  }, [title, description, image, url, type, keywords, noIndex, jsonLd ? JSON.stringify(jsonLd) : '', seoSettings, isLoading]);

  return null; // This component doesn't render anything
};

export default SEOHead; 