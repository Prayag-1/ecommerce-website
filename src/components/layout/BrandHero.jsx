import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Truck, ShieldCheck, Store } from 'lucide-react';
import brand, { payNow } from '../../config/brand';

// Homepage banner used until admins add banner images in
// Admin > Settings > Homepage. Text comes from store.config.json (hero), and
// the tiles on the right are the store's own categories.
const BrandHero = ({ categories = [] }) => {
  const tiles = categories.slice(0, 4);
  return (
    <section className="border-b border-gray-200 bg-accent-50">
      <div className="page-wrap grid items-center gap-10 py-12 md:grid-cols-2 md:py-16 lg:py-20">
        <div>
          <p className="eyebrow">{brand.name}</p>
          <h1 className="mt-3 font-heading text-[2.25rem] font-bold leading-[1.08] tracking-tight text-gray-900 md:text-5xl">
            {brand.hero.title}
          </h1>
          {brand.hero.subtitle && (
            <p className="mt-4 max-w-md text-lg text-gray-600">{brand.hero.subtitle}</p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={brand.hero.ctaLink} className="btn-primary h-12 px-6 text-base">
              {brand.hero.ctaLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/categories" className="btn-outline h-12 px-6 text-base">Browse categories</Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
            <li className="inline-flex items-center gap-2"><Truck className="h-4 w-4 text-secondary-600" /> Pay on delivery</li>
            {payNow.enabled && <li className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-secondary-600" /> Pay by {payNow.provider} QR</li>}
            <li className="inline-flex items-center gap-2"><Store className="h-4 w-4 text-secondary-600" /> Trusted sellers</li>
          </ul>
        </div>

        {tiles.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {tiles.map((cat, i) => (
              <Link
                key={cat._id}
                to={`/category/${cat.slug}`}
                className={`group relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-card border border-gray-200 p-4 transition-colors hover:border-gray-900 ${
                  ['bg-white', 'bg-primary-50', 'bg-secondary-50', 'bg-white'][i]
                }`}
              >
                <span className="text-sm font-semibold text-gray-900">{cat.name}</span>
                {cat.image ? (
                  <img src={cat.image} alt="" className="ml-auto h-3/5 w-3/5 object-contain transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <ArrowRight className="ml-auto h-5 w-5 text-gray-400 transition-transform group-hover:translate-x-1 group-hover:text-gray-900" />
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default BrandHero;
