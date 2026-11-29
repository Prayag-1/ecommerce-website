import React from 'react';
import { Link } from 'react-router-dom';
import SectionHeader from './SectionHeader';

// Grid of category or brand tiles.
// variant "category": image cards with the name underneath.
// variant "brand": compact logo tiles.
const TileRow = ({ title, subtitle, items, isLoading, hrefFor, imageFor, actionTo, action, variant = 'category', tone = 'white' }) => {
  if (!isLoading && (!Array.isArray(items) || items.length === 0)) return null;
  const isBrand = variant === 'brand';
  const list = isLoading ? Array.from({ length: 6 }, (_, i) => ({ _id: `s${i}`, skeleton: true })) : items.slice(0, isBrand ? 12 : 12);

  const grid = isBrand
    ? 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6'
    : 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6';

  return (
    <section className={`py-10 md:py-14 ${tone === 'tint' ? 'bg-white border-y border-gray-200' : ''}`}>
      <div className="page-wrap">
        <SectionHeader title={title} subtitle={subtitle} actionTo={actionTo} action={action} />
        <div className={grid}>
          {list.map(item => item.skeleton ? (
            <div key={item._id}>
              <div className={`${isBrand ? 'aspect-[3/2]' : 'aspect-square'} rounded-card bg-gray-100`} />
              {!isBrand && <div className="mt-3 h-3 w-2/3 rounded bg-gray-100" />}
            </div>
          ) : isBrand ? (
            <Link key={item._id} to={hrefFor(item)} className="group flex aspect-[3/2] flex-col items-center justify-center gap-2 rounded-card border border-gray-200 bg-white p-3 transition-colors hover:border-primary-500">
              {imageFor(item) ? (
                <img src={imageFor(item)} alt={item.name} loading="lazy" className="max-h-[55%] w-auto max-w-[80%] object-contain grayscale transition duration-300 group-hover:grayscale-0" />
              ) : (
                <span className="font-heading text-base font-bold text-gray-700 group-hover:text-primary-600 text-center leading-tight">{item.name}</span>
              )}
              {imageFor(item) && <span className="sr-only">{item.name}</span>}
            </Link>
          ) : (
            <Link key={item._id} to={hrefFor(item)} className="group block">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-card border border-gray-200 bg-white p-4 transition-shadow group-hover:shadow-card-hover">
                {imageFor(item) ? (
                  <img src={imageFor(item)} alt="" loading="lazy" className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <span className="font-heading text-4xl font-extrabold text-primary-200">{(item.name || '?').charAt(0).toUpperCase()}</span>
                )}
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-900 group-hover:text-primary-600">{item.name}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TileRow;
