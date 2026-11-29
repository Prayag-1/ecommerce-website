import React from 'react';
import { Link } from 'react-router-dom';
import SectionHeader from './SectionHeader';

// A row of square image tiles with a name underneath (categories, brands).
// Scrolls sideways on phones, wraps into a grid on larger screens.
const TileRow = ({ title, subtitle, items, isLoading, hrefFor, imageFor, actionTo, action }) => {
  if (!isLoading && (!Array.isArray(items) || items.length === 0)) return null;
  const list = isLoading ? Array.from({ length: 8 }, (_, i) => ({ _id: `s${i}`, skeleton: true })) : items;
  return (
    <section className="py-8 md:py-10">
      <div className="page-wrap">
        <SectionHeader title={title} subtitle={subtitle} actionTo={actionTo} action={action} />
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {list.map(item => item.skeleton ? (
            <div key={item._id} className="w-24 shrink-0 md:w-auto">
              <div className="aspect-square rounded-card bg-gray-100" />
              <div className="mx-auto mt-2 h-3 w-2/3 rounded bg-gray-100" />
            </div>
          ) : (
            <Link key={item._id} to={hrefFor(item)} className="group w-24 shrink-0 snap-start md:w-auto">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-card border border-gray-200 bg-gray-50 p-3 transition-colors group-hover:border-gray-900">
                {imageFor(item) ? (
                  <img src={imageFor(item)} alt="" loading="lazy" className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <span className="font-heading text-2xl font-bold text-secondary-600">
                    {(item.name || '?').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <p className="mt-2 truncate text-center text-xs font-medium text-gray-700 group-hover:text-gray-900 sm:text-sm">
                {item.name}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TileRow;
