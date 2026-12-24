import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PackageCheck, Search, Truck } from 'lucide-react';
import brand, { formatMoney } from '../../config/brand';

const priceOf = (p) => {
  const regular = p.regularPrice || p.price || 0;
  return p.specialOfferPrice && p.specialOfferPrice < regular ? p.specialOfferPrice : regular;
};

// A real product from the catalogue, presented as a hero tile
const HeroProduct = ({ product, large }) => {
  const regular = product.regularPrice || product.price || 0;
  const price = priceOf(product);
  const off = regular > price ? Math.round(((regular - price) / regular) * 100) : 0;
  return (
    <Link
      to={`/product/${product.slug}`}
      className={`group relative flex flex-col overflow-hidden rounded-panel border border-primary-100 bg-white transition-shadow hover:shadow-card-hover ${large ? 'row-span-2' : ''}`}
    >
      <div className={`relative flex-1 bg-gray-50 ${large ? 'min-h-[240px]' : 'min-h-[120px]'}`}>
        <img
          src={product.images[0]}
          alt=""
          className="absolute inset-0 h-full w-full object-contain p-5 transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {off > 0 && <span className="badge-deal absolute left-3 top-3">-{off}%</span>}
      </div>
      <div className="flex items-end justify-between gap-3 border-t border-gray-100 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900">{product.name}</p>
          <p className="mt-0.5 text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{formatMoney(price)}</span>
            {off > 0 && <span className="ml-2 text-xs text-gray-500 line-through">{formatMoney(regular)}</span>}
          </p>
        </div>
        <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-500 group-hover:text-white sm:inline-flex">
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
};

const HowItWorks = () => (
  <ol className="grid gap-3">
    {[
      [Search, 'Find what you need', 'Browse by category or search the whole store.'],
      [PackageCheck, 'Order in a minute', 'Check out with your delivery address and phone number.'],
      [Truck, 'Pay when it arrives', 'Cash on delivery, and every order is tracked in your account.']
    ].map(([Icon, title, text], i) => (
      <li key={title} className="flex items-start gap-4 rounded-panel border border-primary-100 bg-white p-5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-500 text-white">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-primary-500">Step {i + 1}</p>
          <p className="font-heading text-base font-bold text-gray-900">{title}</p>
          <p className="mt-0.5 text-sm text-gray-600">{text}</p>
        </div>
      </li>
    ))}
  </ol>
);

// Homepage hero used until admins upload banner images (Admin > Settings >
// Homepage). Copy comes from store.config.json; the right side shows real
// products, else categories, else how ordering works.
const BrandHero = ({ products = [], categories = [] }) => {
  const shown = products.filter(p => p?.images?.length && p.slug).slice(0, 3);
  const cats = categories.slice(0, 4);

  return (
    <section className="border-b border-primary-100 bg-primary-50">
      <div className="page-wrap grid items-center gap-10 py-10 md:py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-16">
        <div className="max-w-xl">
          <p className="eyebrow">{brand.name}</p>
          <h1 className="mt-4 font-heading text-[2.125rem] font-extrabold leading-[1.08] tracking-tight text-gray-900 sm:text-5xl xl:text-6xl">
            {brand.hero.title}
          </h1>
          {brand.hero.subtitle && (
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-gray-600">{brand.hero.subtitle}</p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={brand.hero.ctaLink} className="btn-primary h-12 px-6 text-[15px]">
              {brand.hero.ctaLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/categories" className="btn-outline h-12 px-6 text-[15px]">Browse categories</Link>
          </div>
        </div>

        <div>
          {shown.length >= 3 ? (
            <div className="grid h-[420px] grid-cols-2 grid-rows-2 gap-4 sm:h-[460px]">
              <HeroProduct product={shown[0]} large />
              <HeroProduct product={shown[1]} />
              <HeroProduct product={shown[2]} />
            </div>
          ) : shown.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {shown.map(p => <div key={p._id} className="h-[300px]"><HeroProduct product={p} large /></div>)}
            </div>
          ) : cats.length > 0 ? (
            <div className="grid grid-cols-2 gap-4">
              {cats.map(cat => (
                <Link key={cat._id} to={`/category/${cat.slug}`} className="group flex aspect-[4/3] flex-col justify-between rounded-panel border border-primary-100 bg-white p-5 transition-shadow hover:shadow-card-hover">
                  <span className="font-heading text-base font-bold text-gray-900">{cat.name}</span>
                  {cat.image ? (
                    <img src={cat.image} alt="" className="ml-auto h-3/5 w-3/5 object-contain" />
                  ) : (
                    <span className="btn-link">Shop now <ArrowRight className="h-4 w-4" /></span>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <HowItWorks />
          )}
        </div>
      </div>
    </section>
  );
};

export default BrandHero;
