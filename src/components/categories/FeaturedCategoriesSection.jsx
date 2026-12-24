import React from 'react';
import TileRow from '../ui/TileRow';

const FeaturedCategoriesSection = ({ categories, isLoading }) => (
  <TileRow
    title="Shop by category"
    subtitle="Start with what you need"
    items={categories}
    isLoading={isLoading}
    hrefFor={c => `/category/${c.slug}`}
    imageFor={c => c.image}
    actionTo="/categories"
    action="All categories"
  />
);

export default FeaturedCategoriesSection;
