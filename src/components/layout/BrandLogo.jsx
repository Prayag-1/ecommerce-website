import React from 'react';
import { Link } from 'react-router-dom';
import brand from '../../config/brand';

// The store's logo: the mark image from store.config.json (logo.header) next
// to the store name in the heading font. Swapping the store for a client only
// needs a new name and mark file in the config.
const BrandLogo = ({ to = '/', tone = 'dark', size = 'md', className = '' }) => {
  const mark = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const text = size === 'sm' ? 'text-lg' : 'text-[1.375rem]';
  const color = tone === 'light' ? 'text-white' : 'text-gray-900 dark:text-white';
  const content = (
    <>
      {brand.logo.header && <img src={brand.logo.header} alt="" className={`${mark} shrink-0`} />}
      <span className={`font-heading font-bold tracking-tight leading-none ${text} ${color}`}>
        {brand.logoText.primary || brand.name}
      </span>
      {brand.logoText.secondary && (
        <span className={`text-xs font-medium ${tone === 'light' ? 'text-white/70' : 'text-gray-500'}`}>
          {brand.logoText.secondary}
        </span>
      )}
    </>
  );
  if (!to) return <span className={`inline-flex items-center gap-2 ${className}`}>{content}</span>;
  return (
    <Link to={to} aria-label={`${brand.name} home`} className={`inline-flex items-center gap-2 ${className}`}>
      {content}
    </Link>
  );
};

export default BrandLogo;
