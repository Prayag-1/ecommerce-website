import React from 'react';
import ProductCard from '../ui/ProductCard';
import SectionHeader from '../ui/SectionHeader';

const NewArrivalsSection = ({ title, subtitle, products, isLoading }) => {
  const list = (products || []).filter(p => p && (p._id || p.id));
  if (!isLoading && list.length === 0) return null;
  return (
    <section className="py-8 md:py-10">
      <div className="page-wrap">
        <SectionHeader title={title || 'New arrivals'} subtitle={subtitle} actionTo="/products" action="See what's new" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="rounded-card border border-gray-200 bg-white">
                  <div className="aspect-square bg-gray-100" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-3/4 rounded bg-gray-100" />
                    <div className="h-3 w-1/3 rounded bg-gray-100" />
                    <div className="h-9 rounded-lg bg-gray-100" />
                  </div>
                </div>
              ))
            : list.map(p => <ProductCard key={p._id || p.id} product={p} />)}
        </div>
      </div>
    </section>
  );
};

export default NewArrivalsSection;
