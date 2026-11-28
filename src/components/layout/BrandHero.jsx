import React from 'react';
import { Link } from 'react-router-dom';
import brand from '../../config/brand';

// Homepage banner shown until admins add banner images in
// Admin > Settings > Homepage. Uses only the store's own name, logo and
// colours (store.config.json), so no third-party images are needed.
const BrandHero = () => (
  <section className="relative overflow-hidden bg-gradient-to-br from-primary-500 via-primary-600 to-secondary-500 text-white">
    <div className="md:container mx-auto px-4 py-10 sm:py-14 md:py-20 flex flex-col md:flex-row items-center gap-8">
      <div className="flex-1 text-center md:text-left">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold leading-tight">
          {brand.hero.title}
        </h1>
        {brand.hero.subtitle && (
          <p className="mt-3 text-sm sm:text-base md:text-lg text-white/85 max-w-xl mx-auto md:mx-0">
            {brand.hero.subtitle}
          </p>
        )}
        <Link
          to={brand.hero.ctaLink}
          className="inline-block mt-6 bg-white text-primary-600 hover:bg-primary-50 font-semibold px-6 py-3 rounded-md transition-colors duration-300"
        >
          {brand.hero.ctaLabel}
        </Link>
      </div>
      {brand.logo.light && (
        <img
          src={brand.logo.light}
          alt={brand.name}
          className="hidden md:block w-56 lg:w-72 h-auto object-contain brightness-0 invert opacity-90"
        />
      )}
    </div>
  </section>
);

export default BrandHero;
